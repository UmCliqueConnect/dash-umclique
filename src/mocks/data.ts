import type { Agent, Channel, HistoryPoint, KanbanStage, Plan, Ticket, TicketStatus } from '@/types';
import { PLANS } from '@/utils/constants';

/**
 * Nomes PROVISÓRIOS dos números de atendimento da umClique.
 * Em produção a lista vem da API (snapshot.channels).
 */
export const CHANNELS: Channel[] = ['Suporte 01', 'Suporte 02', 'Suporte VIP', 'Financeiro'];

/** Etapas PROVISÓRIAS do kanban. Em produção vêm de GET /public-kanban-stages. */
export const KANBAN_STAGES: KanbanStage[] = [
  { id: 'st1', name: 'Novo', color: '#3B82F6' },
  { id: 'st2', name: 'Onboarding', color: '#22C55E' },
  { id: 'st3', name: 'Suporte técnico', color: '#9861F5' },
  { id: 'st4', name: 'Financeiro', color: '#FACC15' },
  { id: 'st5', name: 'Retenção', color: '#F472B6' },
];

export const AGENTS: Agent[] = [
  { id: 'a1', name: 'Rayssa Lima', avatarColor: '#9861F5', online: true },
  { id: 'a2', name: 'Bruno Costa', avatarColor: '#D344ED', online: true },
  { id: 'a3', name: 'Camila Souza', avatarColor: '#FF5C00', online: true },
  { id: 'a4', name: 'Diego Martins', avatarColor: '#22C55E', online: false },
  { id: 'a5', name: 'Fernanda Rocha', avatarColor: '#38BDF8', online: true },
  { id: 'a6', name: 'Gustavo Alves', avatarColor: '#FACC15', online: false },
];

const FIRST = ['Ana', 'Beatriz', 'Carlos', 'Daniela', 'Eduardo', 'Fábio', 'Gabriela', 'Heitor', 'Isabela', 'João',
  'Karina', 'Lucas', 'Mariana', 'Nicolas', 'Olívia', 'Paulo', 'Quésia', 'Rafael', 'Sabrina', 'Tiago', 'Úrsula',
  'Vinícius', 'Wesley', 'Yasmin', 'Zeca', 'Letícia', 'Marcelo', 'Priscila', 'Renato', 'Sofia', 'Thalita', 'Vitor'];
const LAST = ['Silva', 'Santos', 'Oliveira', 'Pereira', 'Ferreira', 'Almeida', 'Ribeiro', 'Carvalho', 'Gomes', 'Barbosa'];
const DDD = ['27', '11', '21', '31', '41', '51', '61', '71', '81', '85'];
const COLORS = ['#9861F5', '#D344ED', '#FF5C00', '#22C55E', '#38BDF8', '#F472B6', '#FACC15', '#A78BFA'];

export const LEAD_MESSAGES = [
  'Oi, meu WhatsApp desconectou do painel, podem ajudar?',
  'O disparo em massa travou em 40%.',
  'Não estou conseguindo acessar a automação nova.',
  'Como faço para integrar com a Hotmart?',
  'Meu agente de IA está respondendo errado.',
  'Preciso de ajuda com o follow up.',
  'O QR code não aparece para conectar.',
  'Quero mudar de plano, como faço?',
  'As mensagens não estão chegando no chat.',
  'Alguém pode me ajudar? Ainda estou sem resposta.',
  'O calendário não sincronizou com o Google.',
  'Consegue verificar minha fatura?',
];
export const TEAM_MESSAGES = [
  'Olá! Já estou verificando para você.',
  'Pode me enviar um print da tela, por favor?',
  'Reconectei sua instância, pode testar agora?',
  'Encaminhei para o time de desenvolvimento.',
  'Prontinho! Qualquer coisa estou por aqui.',
];

let rngSeed = 42;
export function rand(): number {
  rngSeed = (rngSeed * 16807) % 2147483647;
  return (rngSeed - 1) / 2147483646;
}
export const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];

let nextId = 1;

export function makeTicket(now: number, status: TicketStatus, waitMin = 0): Ticket {
  const first = pick(FIRST);
  const phone = `${pick(DDD)}9${String(Math.floor(rand() * 1e8)).padStart(8, '0')}`;
  const openedAt = new Date(now - (waitMin + 5 + Math.floor(rand() * 120)) * 60_000).toISOString();
  const waitingSince = status === 'aguardando_equipe' ? new Date(now - waitMin * 60_000).toISOString() : null;
  const onlineAgents = AGENTS.filter((a) => a.online);
  const lead = status === 'aguardando_equipe';
  return {
    id: `tk_${nextId++}`,
    lead: { name: `${first} ${pick(LAST)}`, phone, avatarColor: pick(COLORS) },
    agentId: rand() < 0.15 && lead ? null : pick(onlineAgents).id,
    channel: pick(CHANNELS),
    plan: pick<Plan>(PLANS),
    kanbanStage: pick(KANBAN_STAGES),
    status,
    openedAt,
    // Finalizados: atendimento de 8 a 60 minutos após a abertura.
    closedAt: status === 'finalizado' ? new Date(Math.min(now, Date.parse(openedAt) + (8 + Math.floor(rand() * 52)) * 60_000)).toISOString() : null,
    waitingSince,
    lastMessage: {
      from: lead ? 'lead' : 'team',
      text: lead ? pick(LEAD_MESSAGES) : pick(TEAM_MESSAGES),
      at: waitingSince ?? new Date(now - Math.floor(rand() * 30) * 60_000).toISOString(),
    },
  };
}

/**
 * 36 chamados ativos + finalizados do dia.
 * As esperas fictícias ficam abaixo do limite de "Atenção" (Configurações → Fila):
 * a equipe simulada responde antes de o lead chegar nele.
 */
export function seedTickets(now: number, attentionMin = 5): Ticket[] {
  const count = 18;
  const maxWait = Math.max(0.2, attentionMin - 0.5);
  const waits = Array.from({ length: count }, (_, i) => (maxWait * (i + 1)) / count);
  const list: Ticket[] = [
    ...waits.map((w) => makeTicket(now, 'aguardando_equipe', w)),
    ...Array.from({ length: 11 }, () => makeTicket(now, 'em_atendimento')),
    ...Array.from({ length: 7 }, () => makeTicket(now, 'aguardando_dev')),
    ...Array.from({ length: 24 }, () => makeTicket(now, 'finalizado')),
  ];
  return list;
}

/** Histórico simulado a cada 5 minutos dos últimos 30 dias. */
export function seedHistory(now: number): HistoryPoint[] {
  const step = 5 * 60_000;
  const start = now - 30 * 24 * 60 * 60_000;
  const points: HistoryPoint[] = [];
  for (let t = Math.floor(start / step) * step; t <= now; t += step) {
    const d = new Date(t);
    const hour = d.getHours() + d.getMinutes() / 60;
    const weekday = d.getDay();
    const workload = weekday === 0 || weekday === 6 ? 0.35 : 1;
    const curve = Math.max(0.12, Math.sin(((hour - 7) / 13) * Math.PI)) * workload;
    const noise = () => (Math.sin(t / 7_200_000 + rand()) + 1) * 2;
    points.push({
      t,
      aguardando_equipe: Math.round(curve * 16 + noise()),
      em_atendimento: Math.round(curve * 12 + noise()),
      aguardando_dev: Math.round(5 + curve * 3 + noise() / 2),
    });
  }
  return points;
}
