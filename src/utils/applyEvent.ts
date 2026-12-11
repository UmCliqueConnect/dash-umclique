import type { Ticket, TicketEvent } from '@/types';
import { STATUS_AFTER_TEAM_REPLY } from './constants';

/**
 * Aplica um evento a um mapa de chamados. Função pura: é a única fonte das regras
 * de fila, usada pelo store, pelos testes e por qualquer provedor de tempo real.
 *
 * Regras da fila:
 *  - Lead escreve e não havia mensagem pendente → entra na fila; contagem começa agora.
 *  - Lead escreve de novo antes da resposta → contagem preservada.
 *  - Equipe responde → sai da fila e zera a contagem.
 *  - Lead escreve depois da resposta → volta à fila com nova contagem.
 * O status aqui é só do painel: nada é alterado no CRM da umClique.
 */
export function applyEvent(tickets: Record<string, Ticket>, event: TicketEvent): Record<string, Ticket> {
  const now = event.serverTime;

  if (event.type === 'ticket.opened') {
    return { ...tickets, [event.ticketId]: { ...event.payload.ticket, id: event.ticketId } };
  }

  const current = tickets[event.ticketId];
  if (!current) return tickets;
  let next: Ticket = current;

  switch (event.type) {
    case 'message.received':
      next = {
        ...current,
        status: 'aguardando_equipe',
        closedAt: null,
        waitingSince: current.waitingSince ?? now,
        lastMessage: { from: 'lead', text: event.payload.text, at: now },
      };
      break;
    case 'message.sent':
      next = {
        ...current,
        agentId: event.payload.agentId ?? current.agentId,
        waitingSince: null,
        status: current.status === 'aguardando_equipe' ? STATUS_AFTER_TEAM_REPLY : current.status,
        lastMessage: { from: 'team', text: event.payload.text, at: now },
      };
      break;
    case 'status.changed': {
      const status = event.payload.status;
      next = {
        ...current,
        status,
        closedAt: status === 'finalizado' ? now : null,
        // Movido manualmente para a fila: passa a contar a partir de agora.
        waitingSince: status === 'aguardando_equipe' ? (current.waitingSince ?? now) : null,
      };
      break;
    }
    case 'agent.changed':
      next = { ...current, agentId: event.payload.agentId };
      break;
    case 'ticket.forwarded_dev':
      next = { ...current, status: 'aguardando_dev', waitingSince: null };
      break;
    case 'kanban.stage_changed':
      // Só reflete a etapa do CRM; o painel nunca altera essa etapa.
      next = { ...current, kanbanStage: event.payload.stage };
      break;
    case 'ticket.closed':
      next = { ...current, status: 'finalizado', closedAt: now, waitingSince: null };
      break;
  }
  return { ...tickets, [event.ticketId]: next };
}
