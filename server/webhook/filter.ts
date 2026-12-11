import type { AcceptedEvent, NormalizedMessage } from './types';

/**
 * Filtro do webhook split: define o que o painel recebe e o que é descartado.
 * Configurável em Configurações › Integrações (GET/PUT /api/webhook-filter).
 */
export interface WebhookFilter {
  /** Desligado: tudo é descartado (o endpoint continua respondendo 200 para o split não desligar). */
  enabled: boolean;
  /** Canais aceitos. 'all' = todos os canais com split; 'selected' = só os ids da lista. */
  channels: { mode: 'all' | 'selected'; ids: string[] };
  /** Eventos aceitos. */
  events: { 'message.received': boolean; 'message.sent': boolean };
  /** Descartar mensagens de grupos de WhatsApp. */
  ignoreGroups: boolean;
  /** Tipos de mensagem aceitos (vazio = todos). */
  messageTypes: string[];
  /** Telefones ignorados (números internos, testes). Só dígitos. */
  ignoredPhones: string[];
  /** Guardar uma prévia do texto (para o card do Kanban). Desligado = nenhum conteúdo é mantido. */
  keepPreview: boolean;
  /** Tamanho máximo da prévia. */
  previewMaxChars: number;
}

export const MESSAGE_TYPES = ['text', 'image', 'audio', 'video', 'document', 'sticker', 'location', 'contacts', 'interactive', 'button', 'reaction'] as const;

export const DEFAULT_FILTER: WebhookFilter = {
  enabled: true,
  channels: { mode: 'all', ids: [] },
  events: { 'message.received': true, 'message.sent': true },
  ignoreGroups: true,
  messageTypes: MESSAGE_TYPES.filter((t) => t !== 'reaction'),
  ignoredPhones: [],
  keepPreview: true,
  previewMaxChars: 120,
};

export type FilterDecision = { accepted: true; event: AcceptedEvent } | { accepted: false; reason: string };

const digits = (s: string) => s.replace(/\D/g, '');

/** Compara telefones ignorando o 9º dígito do celular brasileiro. */
export function samePhone(a: string, b: string): boolean {
  const norm = (p: string) => {
    let d = digits(p);
    if (d.length === 13 && d.startsWith('55') && d[4] === '9') d = d.slice(0, 4) + d.slice(5);
    if (d.length === 11 && d[2] === '9') d = d.slice(0, 2) + d.slice(3);
    return d.startsWith('55') ? d.slice(2) : d;
  };
  return norm(a) === norm(b);
}

export function applyFilter(msg: NormalizedMessage, f: WebhookFilter, receivedAt: Date): FilterDecision {
  if (!f.enabled) return { accepted: false, reason: 'filtro desligado' };
  if (!f.events[msg.event]) return { accepted: false, reason: `evento ${msg.event} desativado` };
  if (f.channels.mode === 'selected' && (!msg.channelId || !f.channels.ids.includes(msg.channelId))) {
    return { accepted: false, reason: 'canal fora da lista' };
  }
  if (f.ignoreGroups && msg.isGroup) return { accepted: false, reason: 'grupo' };
  if (f.messageTypes.length && !f.messageTypes.includes(msg.messageType)) {
    return { accepted: false, reason: `tipo ${msg.messageType} desativado` };
  }
  if (f.ignoredPhones.some((p) => samePhone(p, msg.phone))) return { accepted: false, reason: 'telefone ignorado' };

  const preview =
    f.keepPreview && msg.text ? (msg.text.length > f.previewMaxChars ? `${msg.text.slice(0, f.previewMaxChars - 1)}…` : msg.text) : null;

  return {
    accepted: true,
    event: {
      id: `${msg.provider}:${msg.messageId}:${msg.event}`,
      event: msg.event,
      provider: msg.provider,
      channelId: msg.channelId,
      phone: msg.phone,
      contactName: msg.contactName,
      messageType: msg.messageType,
      occurredAt: msg.occurredAt,
      receivedAt: receivedAt.toISOString(),
      preview,
    },
  };
}

/** Valida e normaliza o filtro vindo do PUT (ignora campos desconhecidos). */
export function sanitizeFilter(input: unknown): WebhookFilter {
  const i = (input ?? {}) as Partial<WebhookFilter>;
  const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
  const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map((x) => x.trim()).filter(Boolean) : []);
  return {
    enabled: bool(i.enabled, DEFAULT_FILTER.enabled),
    channels: {
      mode: i.channels?.mode === 'selected' ? 'selected' : 'all',
      ids: strs(i.channels?.ids).slice(0, 100),
    },
    events: {
      'message.received': bool(i.events?.['message.received'], true),
      'message.sent': bool(i.events?.['message.sent'], true),
    },
    ignoreGroups: bool(i.ignoreGroups, DEFAULT_FILTER.ignoreGroups),
    messageTypes: strs(i.messageTypes).filter((t) => (MESSAGE_TYPES as readonly string[]).includes(t)),
    ignoredPhones: strs(i.ignoredPhones).map(digits).filter((p) => p.length >= 10).slice(0, 500),
    keepPreview: bool(i.keepPreview, DEFAULT_FILTER.keepPreview),
    previewMaxChars: Math.min(500, Math.max(20, Number(i.previewMaxChars) || DEFAULT_FILTER.previewMaxChars)),
  };
}
