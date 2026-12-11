import path from 'node:path';
import { config } from '../config';
import { jsonFile } from '../store/jsonFile';
import { applyFilter, DEFAULT_FILTER, type WebhookFilter } from './filter';
import { parseSplitPayload } from './parsers';
import type { AcceptedEvent } from './types';

const filterFile = jsonFile<WebhookFilter>(path.join(config.dataDir, 'webhook-filter.json'), DEFAULT_FILTER);

export const filterStore = {
  get: (): WebhookFilter => ({ ...DEFAULT_FILTER, ...filterFile.read() }),
  set: (f: WebhookFilter) => filterFile.write(f),
};

/** Últimos eventos (aceitos e descartados), só metadados, para conferir o filtro na tela. */
export interface RecentEntry {
  at: string;
  provider: string;
  event: string;
  channelId: string | null;
  /** Telefone mascarado: nunca guardamos o número inteiro neste histórico. */
  phone: string;
  messageType: string;
  accepted: boolean;
  reason: string | null;
}
const RECENT_MAX = 100;
const recent: RecentEntry[] = [];
/** Canais que já enviaram eventos (para a lista do filtro). */
const knownChannels = new Set<string>();
const stats = { received: 0, accepted: 0, discarded: 0, unparsed: 0, since: new Date().toISOString() };

/** Ids já processados (o split pode reenviar). */
const seen = new Map<string, number>();
function isDuplicate(id: string): boolean {
  const now = Date.now();
  if (seen.size > 5000) for (const [k, t] of seen) if (now - t > 3600_000) seen.delete(k);
  if (seen.has(id)) return true;
  seen.set(id, now);
  return false;
}

const listeners = new Set<(e: AcceptedEvent) => void>();
export const onAccepted = (fn: (e: AcceptedEvent) => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

const mask = (p: string) => (p.length > 6 ? `${p.slice(0, 4)}••••${p.slice(-4)}` : '••••');

/**
 * Processa um disparo do webhook split. Nunca loga o corpo (contém dados pessoais).
 * Retorna só contadores, para a resposta HTTP.
 */
export function handleSplit(body: unknown, channelId: string | null): { accepted: number; discarded: number } {
  const now = new Date();
  const messages = parseSplitPayload(body, channelId, now);
  if (!messages.length) stats.unparsed++;
  const filter = filterStore.get();
  let accepted = 0;
  let discarded = 0;

  for (const msg of messages) {
    stats.received++;
    if (msg.channelId) knownChannels.add(msg.channelId);
    const decision = applyFilter(msg, filter, now);
    const duplicate = decision.accepted && isDuplicate(decision.event.id);
    const ok = decision.accepted && !duplicate;
    recent.unshift({
      at: now.toISOString(),
      provider: msg.provider,
      event: msg.event,
      channelId: msg.channelId,
      phone: mask(msg.phone),
      messageType: msg.messageType,
      accepted: ok,
      reason: decision.accepted ? (duplicate ? 'duplicado' : null) : decision.reason,
    });
    if (recent.length > RECENT_MAX) recent.length = RECENT_MAX;

    if (ok) {
      accepted++;
      stats.accepted++;
      listeners.forEach((fn) => fn(decision.event));
    } else {
      discarded++;
      stats.discarded++;
    }
  }
  return { accepted, discarded };
}

export const getRecent = () => ({ stats, events: recent });
export const getKnownChannels = () => [...knownChannels];
