import type { ConnectionStatus, TicketEvent } from '@/types';

export type EventHandler = (event: TicketEvent) => void;
export type StatusHandler = (status: ConnectionStatus) => void;

/** Contrato que qualquer fonte de tempo real (Supabase, Reverb, RabbitMQ via gateway…) implementa. */
export interface RealtimeAdapter {
  connect(): void;
  disconnect(): void;
  onEvent(handler: EventHandler): () => void;
  onStatus(handler: StatusHandler): () => void;
}

/** Evento sem id/horário: o adaptador carimba com o horário do servidor. */
export type LocalEvent = Omit<TicketEvent, 'id' | 'serverTime'>;
