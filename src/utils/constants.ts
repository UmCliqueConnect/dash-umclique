import type { BoardStatus, Plan, Priority, TicketStatus } from '@/types';

export const BOARD_STATUSES: BoardStatus[] = ['aguardando_equipe', 'em_atendimento', 'aguardando_dev'];

export const STATUS_META: Record<TicketStatus, { label: string; short: string; color: string }> = {
  aguardando_equipe: { label: 'Aguardando resposta da equipe', short: 'Aguardando equipe', color: '#FF8A1F' },
  em_atendimento: { label: 'Em atendimento agora', short: 'Em atendimento', color: '#22C55E' },
  aguardando_dev: { label: 'Aguardando desenvolvimento', short: 'Aguardando dev', color: '#9861F5' },
  finalizado: { label: 'Finalizado', short: 'Finalizado', color: '#9495B8' },
};

/** Valores mensais da página de vendas (cobrança mensal). */
export const PLAN_PRICES: Record<Plan, number> = {
  Básico: 119,
  Intermediário: 238,
  Avançado: 357,
  Ilimitado: 890,
};
export const PLANS = Object.keys(PLAN_PRICES) as Plan[];

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
export const formatPlanPrice = (plan: Plan | null) => (plan && PLAN_PRICES[plan] != null ? brl.format(PLAN_PRICES[plan]) : '');
/** Ex.: "Intermediário · R$ 238" */
export const planLabel = (plan: Plan | null) => {
  if (!plan) return 'Sem plano';
  const price = formatPlanPrice(plan);
  return price ? `${plan} · ${price}` : plan;
};

export const PRIORITY_META: Record<Priority, { label: string; color: string }> = {
  normal: { label: 'Normal', color: '#22C55E' },
  atencao: { label: 'Atenção', color: '#FACC15' },
  alta: { label: 'Alta', color: '#FF8A1F' },
  critica: { label: 'Crítica', color: '#EF4444' },
};

/**
 * PONTO A CONFIRMAR: para qual coluna o chamado vai quando a equipe responde.
 * Por enquanto ele passa para "Em atendimento agora". Troque aqui quando definido.
 */
export const STATUS_AFTER_TEAM_REPLY: BoardStatus = 'em_atendimento';

export const WEEKDAY_LABELS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
