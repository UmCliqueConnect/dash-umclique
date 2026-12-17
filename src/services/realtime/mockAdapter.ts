import type { Ticket, TicketEvent } from '@/types';
import { AGENTS, KANBAN_STAGES, LEAD_MESSAGES, TEAM_MESSAGES, makeTicket, pick, rand } from '@/mocks/data';
import { serverNow } from '../serverClock';
import { useSettings } from '@/stores/settingsStore';
import { Emitter } from './emitter';
import type { LocalEvent, RealtimeAdapter } from './types';

let seq = 0;

/**
 * Simula o backend: gera aberturas, mensagens, respostas, mudanças de status,
 * encaminhamentos e finalizações. Reage a queda de internet (eventos online/offline).
 */
export class MockRealtimeAdapter extends Emitter implements RealtimeAdapter {
  private timer: number | undefined;
  private scriptTimers: number[] = [];
  private scriptPlayed = false;
  private readTickets: () => Ticket[] = () => [];

  /**
   * `simulate: false` desliga os acontecimentos aleatórios (modo JSON de exemplo).
   * `script` são eventos fixos, disparados uma vez depois do atraso de cada um.
   */
  constructor(private opts: { simulate?: boolean; script?: () => { delayMs: number; event: LocalEvent }[] } = {}) {
    super();
  }

  setStateReader(fn: () => Ticket[]) {
    this.readTickets = fn;
  }

  connect() {
    this.setStatus('connecting');
    window.addEventListener('online', this.handleOnline);
    window.addEventListener('offline', this.handleOffline);
    if (!navigator.onLine) return this.setStatus('offline');
    window.setTimeout(() => this.start(), 400);
  }

  disconnect() {
    window.clearTimeout(this.timer);
    this.scriptTimers.forEach((id) => window.clearTimeout(id));
    window.removeEventListener('online', this.handleOnline);
    window.removeEventListener('offline', this.handleOffline);
  }

  emitLocal(e: LocalEvent) {
    this.emit({ ...e, id: `mock-${seq++}`, serverTime: new Date(serverNow()).toISOString() } as TicketEvent);
  }

  private handleOnline = () => {
    this.setStatus('connecting');
    window.setTimeout(() => this.start(), 800);
  };
  private handleOffline = () => {
    window.clearTimeout(this.timer);
    this.setStatus('offline');
  };

  private start() {
    this.setStatus('live');
    if (this.opts.script && !this.scriptPlayed) {
      this.scriptPlayed = true;
      this.scriptTimers = this.opts.script().map(({ delayMs, event }) => window.setTimeout(() => this.emitLocal(event), delayMs));
    }
    if (this.opts.simulate !== false) this.schedule();
  }

  private schedule() {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.tick();
      this.schedule();
    }, 2500 + rand() * 4000);
  }

  private tick() {
    const active = this.readTickets().filter((t) => t.status !== 'finalizado');
    const by = (s: Ticket['status']) => active.filter((t) => t.status === s);
    const waiting = by('aguardando_equipe');
    const inService = by('em_atendimento');
    const dev = by('aguardando_dev');
    const r = rand();

    // A lista fictícia respeita Configurações → Fila: nenhum lead passa do limite de "Atenção".
    // Quem está perto dele é respondido pela equipe simulada neste mesmo ciclo.
    const limitMs = useSettings.getState().thresholds.attention * 60_000 - 15_000;
    const now = serverNow();
    const due = waiting.filter((t) => t.waitingSince && now - Date.parse(t.waitingSince) >= limitMs);
    for (const t of due) {
      const agentId = t.agentId ?? pick(AGENTS.filter((a) => a.online)).id;
      this.emitLocal({ type: 'message.sent', ticketId: t.id, payload: { text: pick(TEAM_MESSAGES), agentId } });
    }
    if (due.length) return;

    if (r < 0.18 || active.length < 20) {
      const t = makeTicket(serverNow(), 'aguardando_equipe', 0);
      this.emitLocal({ type: 'ticket.opened', ticketId: t.id, payload: { ticket: t } });
    } else if (r < 0.45 && waiting.length) {
      // Equipe responde, priorizando os mais antigos.
      const sorted = [...waiting].sort((a, b) => (a.waitingSince ?? '').localeCompare(b.waitingSince ?? ''));
      const t = rand() < 0.6 ? sorted[0] : pick(sorted);
      const agentId = t.agentId ?? pick(AGENTS.filter((a) => a.online)).id;
      this.emitLocal({ type: 'message.sent', ticketId: t.id, payload: { text: pick(TEAM_MESSAGES), agentId } });
    } else if (r < 0.65 && (inService.length || waiting.length)) {
      const t = pick(inService.length ? inService : waiting);
      this.emitLocal({ type: 'message.received', ticketId: t.id, payload: { text: pick(LEAD_MESSAGES) } });
    } else if (r < 0.75 && inService.length) {
      this.emitLocal({ type: 'ticket.forwarded_dev', ticketId: pick(inService).id, payload: {} });
    } else if (r < 0.88 && (inService.length || dev.length)) {
      const t = pick(rand() < 0.7 && inService.length ? inService : dev.length ? dev : inService);
      this.emitLocal({ type: 'ticket.closed', ticketId: t.id, payload: {} });
    } else if (r < 0.94 && active.length) {
      this.emitLocal({ type: 'kanban.stage_changed', ticketId: pick(active).id, payload: { stage: pick(KANBAN_STAGES) } });
    } else if (active.length) {
      const t = pick(active);
      this.emitLocal({ type: 'agent.changed', ticketId: t.id, payload: { agentId: pick(AGENTS.filter((a) => a.online)).id } });
    }
  }
}
