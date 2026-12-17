import type { Agent, Plan, Ticket } from '@/types';
import type { LocalEvent } from '@/services/realtime/types';
import { PLANS } from '@/utils/constants';
import { KANBAN_STAGES } from './data';
import unanswered from './api/unanswered.json';
import answered from './api/answered.json';

/**
 * Modo "JSON de exemplo" (`?dados=json`): mostra na fila os leads de `api/unanswered.json`,
 * no formato da API umClique (public-support), enquanto o endpoint não existe.
 *
 * Os horários do arquivo são deslocados para agora: quem esperava 52 minutos no `checked_at`
 * aparece com 52 minutos e continua contando. As respostas de `api/answered.json` acontecem
 * nos segundos seguintes, no mesmo intervalo do arquivo, e tiram o lead da fila.
 */

type UnansweredLead = (typeof unanswered.leads)[number];

const COLORS = ['#9861F5', '#D344ED', '#FF5C00', '#22C55E', '#38BDF8', '#F472B6', '#FACC15', '#A78BFA'];
const colorFor = (key: string) => COLORS[[...key].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORS.length];

const stageColor = (name: string) => KANBAN_STAGES.find((s) => s.name === name)?.color ?? null;
const asPlan = (plan: string | null): Plan | null => (plan && (PLANS as string[]).includes(plan) ? (plan as Plan) : null);

/** Regra da página 12: "ok" ou 👍 como única mensagem pendente não reabre o atendimento. */
function isOnlyAcknowledgement(l: UnansweredLead): boolean {
  if (l.pending_messages_count !== 1) return false;
  if (l.last_message_type === 'emoji') return true;
  return l.last_message_type === 'text' && /^\s*ok\.?\s*$/i.test(l.last_message_preview);
}

let offset = 0;
const shift = (iso: string) => new Date(Date.parse(iso) + offset).toISOString();

export function ticketsFromUnanswered(now: number): { tickets: Ticket[]; agents: Agent[]; channels: string[] } {
  offset = now - Date.parse(unanswered.checked_at);
  // Conversas arquivadas não entram no painel; "ok"/👍 sozinho também não.
  const leads = unanswered.leads.filter((l) => !l.archived && !isOnlyAcknowledgement(l));

  const agents = new Map<string, Agent>();
  for (const a of [...unanswered.leads.map((l) => l.assigned_agent), ...answered.leads.map((l) => l.replied_by)]) {
    if (a && !agents.has(a.id)) agents.set(a.id, { id: a.id, name: a.name, avatarColor: colorFor(a.id), online: true });
  }

  const tickets: Ticket[] = leads.map((l) => ({
    id: l.conversation_id,
    lead: { name: l.contact.name, phone: l.contact.phone, avatarColor: colorFor(l.conversation_id) },
    agentId: l.assigned_agent?.id ?? null,
    channel: l.channel.name,
    plan: asPlan(l.plan),
    kanbanStage: { id: l.kanban_stage.id, name: l.kanban_stage.name, color: stageColor(l.kanban_stage.name) },
    status: 'aguardando_equipe',
    openedAt: shift(l.waiting_since),
    closedAt: null,
    waitingSince: shift(l.waiting_since),
    lastMessage: { from: 'lead', text: l.last_message_preview, at: shift(l.last_client_message_at) },
  }));

  const channels = [...new Set(unanswered.leads.map((l) => l.channel.name))];
  return { tickets, agents: [...agents.values()], channels };
}

/** Respostas de `answered.json`, com o atraso (em ms, a partir de agora) em que cada uma acontece. */
export function scriptedAnswers(): { delayMs: number; event: LocalEvent }[] {
  const checked = Date.parse(unanswered.checked_at);
  return answered.leads.map((l) => ({
    delayMs: Math.max(0, Date.parse(l.replied_at) - checked),
    event: {
      type: 'message.sent',
      ticketId: l.conversation_id,
      payload: { text: 'Resposta da equipe', agentId: l.replied_by?.id ?? null },
    } as LocalEvent,
  }));
}
