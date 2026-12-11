import type { ConnectionStatus, TicketEvent } from '@/types';
import type { EventHandler, StatusHandler } from './types';

export class Emitter {
  private events = new Set<EventHandler>();
  private statuses = new Set<StatusHandler>();
  status: ConnectionStatus = 'connecting';

  onEvent(h: EventHandler) {
    this.events.add(h);
    return () => void this.events.delete(h);
  }
  onStatus(h: StatusHandler) {
    this.statuses.add(h);
    h(this.status);
    return () => void this.statuses.delete(h);
  }
  emit(e: TicketEvent) {
    this.events.forEach((h) => h(e));
  }
  setStatus(s: ConnectionStatus) {
    if (s === this.status) return;
    this.status = s;
    this.statuses.forEach((h) => h(s));
  }
}

/** Aceita o evento no formato do contrato (camelCase) ou snake_case vindo do Laravel. */
export function normalizeEvent(raw: unknown): TicketEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const type = r.type ?? r.event_type;
  const ticketId = r.ticketId ?? r.ticket_id;
  const serverTime = r.serverTime ?? r.server_time ?? r.created_at;
  if (typeof type !== 'string' || ticketId == null || typeof serverTime !== 'string') return null;
  return {
    id: String(r.id ?? `${ticketId}-${serverTime}-${type}`),
    type,
    ticketId: String(ticketId),
    serverTime,
    payload: (r.payload ?? {}) as never,
  } as TicketEvent;
}
