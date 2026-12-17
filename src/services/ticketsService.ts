import type { Agent, HistoryPoint, KanbanStage, Ticket, TicketStatus } from '@/types';
import { api, isJsonMock, isMockMode } from './api';
import { ticketsFromUnanswered } from '@/mocks/apiSupport';
import { AGENTS, CHANNELS, KANBAN_STAGES, seedHistory, seedTickets } from '@/mocks/data';
import { serverNow } from './serverClock';
import { useSettings } from '@/stores/settingsStore';
import { realtime } from './realtime';
import type { LocalEvent } from './realtime/types';

export interface Snapshot {
  tickets: Ticket[];
  agents: Agent[];
  /** Números de atendimento (nome exibido como canal). */
  channels: string[];
  /** Etapas do kanban do CRM (GET /public-kanban-stages). */
  kanbanStages: KanbanStage[];
  history: HistoryPoint[];
  serverTime: string;
}

let mockSnapshot: Snapshot | null = null;

/** Estado atual completo. Chamado na abertura e a cada reconexão. */
export async function fetchSnapshot(): Promise<Snapshot> {
  if (isMockMode) {
    if (!mockSnapshot) {
      const now = serverNow();
      if (isJsonMock) {
        const { tickets, agents, channels } = ticketsFromUnanswered(now);
        mockSnapshot = { tickets, agents, channels, kanbanStages: KANBAN_STAGES, history: seedHistory(now), serverTime: new Date(now).toISOString() };
      } else {
        mockSnapshot = { tickets: seedTickets(now, useSettings.getState().thresholds.attention), agents: AGENTS, channels: CHANNELS, kanbanStages: KANBAN_STAGES, history: seedHistory(now), serverTime: new Date(now).toISOString() };
      }
    }
    return structuredClone({ ...mockSnapshot, serverTime: new Date(serverNow()).toISOString() });
  }
  const { data } = await api.get<Snapshot>('/support/snapshot');
  return data;
}

/** Mantém o snapshot simulado em dia para que a reconexão devolva o estado atual. */
export function updateMockSnapshot(tickets: Ticket[], history: HistoryPoint[]): void {
  if (mockSnapshot) mockSnapshot = { ...mockSnapshot, tickets, history };
}

/**
 * Ação feita no painel (mover, trocar atendente, encaminhar, finalizar).
 * Muda apenas o status do painel: a etapa do chamado no CRM da umClique não é alterada.
 * Em produção o backend confirma e retransmite o evento a todas as telas.
 */
export async function sendTicketAction(e: LocalEvent): Promise<void> {
  if (isMockMode) {
    realtime.emitLocal(e);
    return;
  }
  await api.post(`/support/tickets/${e.ticketId}/events`, { type: e.type, payload: e.payload });
}

export const moveTicket = (ticketId: string, status: TicketStatus) =>
  sendTicketAction({ type: 'status.changed', ticketId, payload: { status } });
