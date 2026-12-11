import { create } from 'zustand';
import type { Agent, ConnectionStatus, HistoryPoint, Ticket, TicketEvent } from '@/types';
import { applyEvent } from '@/utils/applyEvent';
import type { Snapshot } from '@/services/ticketsService';

export interface LoggedEvent {
  id: string;
  type: TicketEvent['type'];
  ticketId: string;
  serverTime: string;
}

interface TicketsState {
  loaded: boolean;
  tickets: Record<string, Ticket>;
  agents: Agent[];
  channels: string[];
  history: HistoryPoint[];
  connection: ConnectionStatus;
  /** Últimos eventos, cada um com o horário do servidor. */
  eventLog: LoggedEvent[];
  loadSnapshot: (s: Snapshot) => void;
  receive: (e: TicketEvent) => void;
  pushHistoryPoint: (t: number) => void;
  setConnection: (c: ConnectionStatus) => void;
}

const seen = new Set<string>();

export const useTickets = create<TicketsState>()((set, get) => ({
  loaded: false,
  tickets: {},
  agents: [],
  channels: [],
  history: [],
  connection: 'connecting',
  eventLog: [],
  loadSnapshot: (s) =>
    set({
      loaded: true,
      tickets: Object.fromEntries(s.tickets.map((t) => [t.id, t])),
      agents: s.agents,
      // Une a lista da API com os canais presentes nos chamados.
      channels: [...new Set([...(s.channels ?? []), ...s.tickets.map((t) => t.channel)])].sort((a, b) => a.localeCompare(b, 'pt-BR')),
      history: s.history,
    }),
  receive: (e) => {
    if (seen.has(e.id)) return; // eventos duplicados após reconexão
    seen.add(e.id);
    set((s) => ({
      tickets: applyEvent(s.tickets, e),
      eventLog: [{ id: e.id, type: e.type, ticketId: e.ticketId, serverTime: e.serverTime }, ...s.eventLog].slice(0, 200),
    }));
  },
  pushHistoryPoint: (t) => {
    const active = Object.values(get().tickets);
    const count = (st: Ticket['status']) => active.filter((x) => x.status === st).length;
    const point: HistoryPoint = {
      t,
      aguardando_equipe: count('aguardando_equipe'),
      em_atendimento: count('em_atendimento'),
      aguardando_dev: count('aguardando_dev'),
    };
    set((s) => {
      const cutoff = t - 31 * 24 * 3600_000;
      const history = s.history.filter((p) => p.t >= cutoff);
      return { history: [...history, point] };
    });
  },
  setConnection: (connection) => set({ connection }),
}));

export const selectTicketList = (s: TicketsState) => s.tickets;
