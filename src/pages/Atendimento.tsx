import { useMemo, useState } from 'react';
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Search } from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { KanbanColumn } from '@/components/kanban/KanbanColumn';
import { TicketCard, TicketCardView } from '@/components/kanban/TicketCard';
import { TicketDetails } from '@/components/kanban/TicketDetails';
import { Select } from '@/components/ui/Select';
import { useTickets } from '@/stores/ticketsStore';
import { useSettings } from '@/stores/settingsStore';
import { useServerNow } from '@/hooks/useServerNow';
import { useWaitCalculator } from '@/hooks/useWait';
import { moveTicket } from '@/services/ticketsService';
import { BOARD_STATUSES, PLANS, planLabel } from '@/utils/constants';
import type { BoardStatus, Ticket } from '@/types';

export default function Atendimento() {
  const tickets = useTickets((s) => s.tickets);
  const agents = useTickets((s) => s.agents);
  const channels = useTickets((s) => s.channels);
  const showFilters = useSettings((s) => s.showKanbanFilters);
  const now = useServerNow(1000);
  const waitOf = useWaitCalculator();

  const [query, setQuery] = useState('');
  const [agent, setAgent] = useState('all');
  const [channel, setChannel] = useState('all');
  const [plan, setPlan] = useState('all');
  const [sort, setSort] = useState<'desc' | 'asc'>('desc');
  const [openId, setOpenId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor));
  const agentById = useMemo(() => Object.fromEntries(agents.map((a) => [a.id, a])), [agents]);

  const columns = useMemo(() => {
    if (!showFilters) return groupAndSort(Object.values(tickets).filter((t) => t.status !== 'finalizado'), 'desc');
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    const filtered = Object.values(tickets).filter((t) => {
      if (t.status === 'finalizado') return false;
      if (agent !== 'all' && (t.agentId ?? 'none') !== agent) return false;
      if (channel !== 'all' && t.channel !== channel) return false;
      if (plan !== 'all' && t.plan !== plan) return false;
      if (!q) return true;
      return t.lead.name.toLowerCase().includes(q) || (digits && t.lead.phone.includes(digits));
    });
    return groupAndSort(filtered, sort);
  }, [tickets, query, agent, channel, plan, sort, showFilters]);

  const onDragEnd = (e: DragEndEvent) => {
    setDragId(null);
    const to = e.over?.id as BoardStatus | undefined;
    const t = tickets[String(e.active.id)];
    if (to && t && t.status !== to) void moveTicket(t.id, to);
  };

  const card = (t: Ticket, overlay = false) => {
    const w = waitOf(t, now);
    const props = { ticket: t, agent: t.agentId ? agentById[t.agentId] : undefined, waitMs: w.ms, priority: w.priority };
    return overlay ? <TicketCardView {...props} overlay /> : <TicketCard key={t.id} {...props} onOpen={setOpenId} />;
  };

  const open = openId ? tickets[openId] ?? null : null;

  return (
    <>
      <Topbar title="Atendimento" subtitle="Kanban dos chamados em tempo real" />
      {showFilters && <div className="flex flex-wrap items-center gap-3 px-4 pt-4 sm:px-6">
        <label className="relative min-w-[240px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input w-full pl-9" placeholder="Buscar por nome ou telefone" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <Select label="Atendente" value={agent} onChange={setAgent} options={[{ value: 'all', label: 'Todos os atendentes' }, { value: 'none', label: 'Sem atendente' }, ...agents.map((a) => ({ value: a.id, label: a.name }))]} />
        <Select label="Canal" value={channel} onChange={setChannel} options={[{ value: 'all', label: 'Todos os canais' }, ...channels.map((c) => ({ value: c, label: c }))]} />
        <Select label="Plano" value={plan} onChange={setPlan} options={[{ value: 'all', label: 'Todos os planos' }, ...PLANS.map((p) => ({ value: p, label: planLabel(p) }))]} />
        <button onClick={() => setSort((s) => (s === 'desc' ? 'asc' : 'desc'))} className="input inline-flex items-center gap-2 hover:border-primary" title="Ordenar pelo tempo de espera">
          {sort === 'desc' ? <ArrowDownWideNarrow size={16} /> : <ArrowUpNarrowWide size={16} />}
          {sort === 'desc' ? 'Maior espera primeiro' : 'Menor espera primeiro'}
        </button>
      </div>}

      <DndContext sensors={sensors} onDragStart={(e) => setDragId(String(e.active.id))} onDragEnd={onDragEnd} onDragCancel={() => setDragId(null)}>
        <div className="scroll-thin flex flex-1 gap-4 overflow-x-auto p-4 sm:p-6">
          {BOARD_STATUSES.map((s) => (
            <KanbanColumn key={s} status={s} count={columns[s].length}>
              {columns[s].map((t) => card(t))}
            </KanbanColumn>
          ))}
        </div>
        <DragOverlay>{dragId && tickets[dragId] ? card(tickets[dragId], true) : null}</DragOverlay>
      </DndContext>

      <TicketDetails ticket={open} agents={agents} waitMs={open ? waitOf(open, now).ms : 0} onClose={() => setOpenId(null)} />
    </>
  );
}

/** Ordena pelo tempo de espera (sem espera vai para o fim, por última interação) e agrupa por coluna. */
function groupAndSort(list: Ticket[], sort: 'desc' | 'asc'): Record<BoardStatus, Ticket[]> {
  const key = (t: Ticket) => (t.waitingSince ? new Date(t.waitingSince).getTime() : Infinity);
  const sorted = [...list].sort((a, b) => {
    const d = key(a) - key(b);
    if (Number.isNaN(d) || d === 0) return b.lastMessage.at.localeCompare(a.lastMessage.at);
    return sort === 'desc' ? d : -d;
  });
  const by: Record<BoardStatus, Ticket[]> = { aguardando_equipe: [], em_atendimento: [], aguardando_dev: [] };
  for (const t of sorted) by[t.status as BoardStatus].push(t);
  return by;
}
