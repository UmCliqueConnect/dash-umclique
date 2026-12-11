import type { NormalizedMessage } from './types';

/**
 * Lê o payload BRUTO que o webhook split repassa do provedor.
 * - Meta (WhatsApp Cloud API): entry[].changes[].value.{messages[], statuses[]}
 *     messages[]            → message.received (cliente escreveu)
 *     statuses[] status=sent → message.sent (equipe respondeu; recipient_id = cliente)
 *     delivered/read/failed → ignorados
 * - Uazapi (QR Code): { EventType: "messages", message: { fromMe, isGroup, chatid, ... } }
 *     fromMe=false → message.received · fromMe=true → message.sent
 * Qualquer outro formato devolve [] (o split continua recebendo 200).
 */
type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : typeof v === 'number' ? String(v) : null);
const digits = (v: unknown) => (str(v) ?? '').replace(/\D/g, '');

/** Timestamp do provedor (segundos ou milissegundos) → ISO. */
function toIso(ts: unknown, fallback: Date): string {
  const n = Number(ts);
  if (!Number.isFinite(n) || n <= 0) return fallback.toISOString();
  return new Date(n < 1e12 ? n * 1000 : n).toISOString();
}

export function parseMeta(body: unknown, channelId: string | null, now: Date): NormalizedMessage[] {
  if (!isObj(body) || !Array.isArray(body.entry)) return [];
  const out: NormalizedMessage[] = [];
  for (const entry of body.entry) {
    if (!isObj(entry) || !Array.isArray(entry.changes)) continue;
    for (const change of entry.changes) {
      if (!isObj(change) || !isObj(change.value)) continue;
      const value = change.value;
      const contacts = Array.isArray(value.contacts) ? value.contacts.filter(isObj) : [];
      const nameOf = (waId: string) => {
        const c = contacts.find((x) => digits(x.wa_id) === waId);
        return isObj(c?.profile) ? str(c.profile.name) : null;
      };

      for (const m of Array.isArray(value.messages) ? value.messages : []) {
        if (!isObj(m)) continue;
        const phone = digits(m.from);
        const type = str(m.type) ?? 'unknown';
        if (!phone || !str(m.id)) continue;
        const text = isObj(m.text) ? str(m.text.body) : isObj(m[type]) ? str((m[type] as Json).caption) : null;
        out.push({
          event: 'message.received',
          provider: 'meta',
          channelId,
          phone,
          contactName: nameOf(phone),
          messageId: str(m.id)!,
          messageType: type,
          isGroup: false,
          occurredAt: toIso(m.timestamp, now),
          text,
        });
      }

      for (const s of Array.isArray(value.statuses) ? value.statuses : []) {
        if (!isObj(s) || s.status !== 'sent') continue;
        const phone = digits(s.recipient_id);
        if (!phone || !str(s.id)) continue;
        out.push({
          event: 'message.sent',
          provider: 'meta',
          channelId,
          phone,
          contactName: null,
          messageId: str(s.id)!,
          messageType: 'text', // o status não informa o tipo
          isGroup: false,
          occurredAt: toIso(s.timestamp, now),
          text: null,
        });
      }
    }
  }
  return out;
}

export function parseUazapi(body: unknown, channelId: string | null, now: Date): NormalizedMessage[] {
  if (!isObj(body)) return [];
  const eventType = str(body.EventType ?? body.event ?? body.type);
  if (eventType && !/^messages?(\.upsert)?$/i.test(eventType)) return [];
  const m = isObj(body.message) ? body.message : isObj(body.data) ? body.data : null;
  if (!m) return [];

  const chatId = str(m.chatid ?? m.chatId ?? m.remoteJid) ?? '';
  const isGroup = m.isGroup === true || chatId.endsWith('@g.us');
  const fromMe = m.fromMe === true;
  const phone = digits(fromMe ? chatId.split('@')[0] : (str(m.sender) ?? chatId).split('@')[0]);
  const id = str(m.id ?? m.messageid ?? m.messageId);
  if (!phone || !id) return [];

  const rawType = (str(m.messageType ?? m.type) ?? 'text').toLowerCase();
  const messageType = rawType.replace(/message$/, '').replace('extendedtext', 'text').replace('conversation', 'text') || 'text';

  return [{
    event: fromMe ? 'message.sent' : 'message.received',
    provider: 'uazapi',
    channelId,
    phone,
    contactName: fromMe ? null : str(m.senderName ?? m.pushName),
    messageId: id,
    messageType,
    isGroup,
    occurredAt: toIso(m.messageTimestamp ?? m.timestamp, now),
    text: str(m.text ?? m.content ?? m.body),
  }];
}

/** Detecta o provedor pelo formato do corpo. */
export function parseSplitPayload(body: unknown, channelId: string | null, now = new Date()): NormalizedMessage[] {
  if (isObj(body) && Array.isArray(body.entry)) return parseMeta(body, channelId, now);
  return parseUazapi(body, channelId, now);
}
