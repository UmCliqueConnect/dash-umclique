/** Status exibidos no Kanban e na Visão geral. `finalizado` não tem coluna. */
export type TicketStatus = 'aguardando_equipe' | 'em_atendimento' | 'aguardando_dev' | 'finalizado';
export type BoardStatus = Exclude<TicketStatus, 'finalizado'>;

/** Nome do número de atendimento da umClique em que o lead está aguardando (vem da API). */
export type Channel = string;
/** Planos da página de vendas da umClique. */
export type Plan = 'Básico' | 'Intermediário' | 'Avançado' | 'Ilimitado';

export interface Agent {
  id: string;
  name: string;
  avatarColor: string;
  online: boolean;
}

/** Etapa do kanban do CRM da umClique (GET /public-kanban-stages). Somente leitura no painel. */
export interface KanbanStage {
  id: string;
  name: string;
  color?: string | null;
}

export interface Lead {
  name: string;
  /** Somente dígitos, com DDD. Ex.: 27999993886 */
  phone: string;
  avatarColor: string;
}

export interface Ticket {
  id: string;
  lead: Lead;
  agentId: string | null;
  channel: Channel;
  plan: Plan;
  /** Etapa do kanban do CRM (kanban_stage da conversa). */
  kanbanStage: KanbanStage | null;
  status: TicketStatus;
  /** ISO (horário do servidor) da abertura do chamado. */
  openedAt: string;
  /** ISO (horário do servidor) da finalização. */
  closedAt: string | null;
  /**
   * ISO (horário do servidor) da primeira mensagem do lead ainda sem resposta.
   * `null` quando a última mensagem da conversa é da equipe.
   */
  waitingSince: string | null;
  lastMessage: {
    from: 'lead' | 'team';
    text: string;
    at: string;
  };
}

/** Eventos normalizados vindos do backend (qualquer provedor). */
export type TicketEventType =
  | 'ticket.opened'
  | 'message.received'
  | 'message.sent'
  | 'status.changed'
  | 'agent.changed'
  | 'ticket.forwarded_dev'
  | 'ticket.closed'
  | 'kanban.stage_changed';

export interface TicketEventBase<T extends TicketEventType, P> {
  id: string;
  type: T;
  ticketId: string;
  /** Horário do servidor (ISO). Toda regra de tempo usa este valor. */
  serverTime: string;
  payload: P;
}

export type TicketEvent =
  | TicketEventBase<'ticket.opened', { ticket: Ticket }>
  | TicketEventBase<'message.received', { text: string }>
  | TicketEventBase<'message.sent', { text: string; agentId?: string | null }>
  | TicketEventBase<'status.changed', { status: TicketStatus }>
  | TicketEventBase<'agent.changed', { agentId: string | null }>
  | TicketEventBase<'ticket.forwarded_dev', { note?: string }>
  | TicketEventBase<'ticket.closed', Record<string, never>>
  | TicketEventBase<'kanban.stage_changed', { stage: KanbanStage | null }>;

export type ConnectionStatus = 'connecting' | 'live' | 'offline';

export interface HistoryPoint {
  /** epoch ms */
  t: number;
  aguardando_equipe: number;
  em_atendimento: number;
  aguardando_dev: number;
}

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface DaySchedule {
  enabled: boolean;
  /** "HH:mm" */
  start: string;
  end: string;
}

export type BusinessHoursMode = 'pause' | 'count';

export interface Thresholds {
  /** Em minutos. Abaixo de `attention` = Normal. */
  attention: number;
  high: number;
  critical: number;
}

export type Priority = 'normal' | 'atencao' | 'alta' | 'critica';

export interface QueueFilters {
  agentId: string | 'all';
  channel: Channel | 'all';
  plan: Plan | 'all';
  status: BoardStatus | 'all';
}

/** Filtro do webhook split (espelha server/webhook/filter.ts). */
export interface WebhookFilter {
  enabled: boolean;
  channels: { mode: 'all' | 'selected'; ids: string[] };
  events: { 'message.received': boolean; 'message.sent': boolean };
  ignoreGroups: boolean;
  messageTypes: string[];
  ignoredPhones: string[];
  keepPreview: boolean;
  previewMaxChars: number;
}

export interface WebhookRecentEntry {
  at: string;
  provider: string;
  event: string;
  channelId: string | null;
  phone: string;
  messageType: string;
  accepted: boolean;
  reason: string | null;
}

export interface PairedDevice {
  id: string;
  name: string;
  pairedAt: string;
  lastSeenAt: string;
  approvedBy: string;
  scope: 'fila-tv:read';
}

export interface PairingRequest {
  code: string;
  createdAt: string;
  status: 'pending' | 'approved' | 'expired';
  deviceToken?: string;
  deviceId?: string;
}
