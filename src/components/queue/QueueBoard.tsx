import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { AnimatePresence, motion } from 'framer-motion';
import { PanelLeftOpen } from 'lucide-react';
import { Logo } from '@/components/layout/Logo';
import { ConnectionBadge } from '@/components/layout/ConnectionBadge';
import { Select } from '@/components/ui/Select';
import { useTickets } from '@/stores/ticketsStore';
import { useSettings } from '@/stores/settingsStore';
import { useUi } from '@/stores/uiStore';
import { useServerNow } from '@/hooks/useServerNow';
import { useWaitCalculator } from '@/hooks/useWait';
import { useOvertakes } from '@/hooks/useOvertakes';
import { useIdle } from '@/hooks/useIdle';
import { useWakeLock } from '@/hooks/useWakeLock';
import { FullscreenButton } from '@/components/layout/FullscreenButton';
import { useCriticalAlerts } from '@/hooks/useCriticalAlerts';
import { useElementHeight } from '@/hooks/useElementHeight';
import { BOARD_STATUSES, PLANS, planLabel, PRIORITY_META, STATUS_META } from '@/utils/constants';
import { useQuery } from '@tanstack/react-query';
import { fetchResponseTime } from '@/services/responseTimeService';
import { priorityFor } from '@/utils/waitTime';
import { compareQueue, queuePoints } from '@/utils/queuePriority';
import { cn } from '@/utils/cn';
import type { QueueFilters } from '@/types';
import { QUEUE_GRID, QueueRow } from './QueueRow';

/** Painel da fila, pensado para leitura a distância (Full HD e 4K). */
export function QueueBoard({ kiosk = false }: { kiosk?: boolean }) {
  const tickets = useTickets((s) => s.tickets);
  const agents = useTickets((s) => s.agents);
  const channels = useTickets((s) => s.channels);
  const perPage = useSettings((s) => s.queueRowsPerPage);
  const defaults = useSettings((s) => s.defaultQueueFilters);
  const intervalSec = useSettings((s) => s.queuePageIntervalSec);
  const showFilters = useSettings((s) => s.showQueueFilters);
  const sidebarOpen = useUi((s) => s.sidebarOpen);
  const setSidebarOpen = useUi((s) => s.setSidebarOpen);
  // Filtros escolhidos na tela ficam salvos no localStorage (umclique:settings).
  const chosen = useSettings((s) => s.queueFilters);
  const setSettings = useSettings((s) => s.set);
  const picked = showFilters ? chosen ?? defaults : defaults;
  // Filtro salvo com um atendente ou canal que não existe nesta fonte de dados: vale "Todos".
  const filters = useMemo<QueueFilters>(() => ({
    ...picked,
    agentId: picked.agentId === 'all' || picked.agentId === 'none' || agents.some((a) => a.id === picked.agentId) ? picked.agentId : 'all',
    channel: picked.channel === 'all' || channels.includes(picked.channel) ? picked.channel : 'all',
  }), [picked, agents, channels]);
  const now = useServerNow(1000);
  const waitOf = useWaitCalculator();
  const idle = useIdle(4000);
  useWakeLock(true);

  const agentName = useMemo(() => Object.fromEntries(agents.map((a) => [a.id, a.name])), [agents]);

  const queue = useMemo(() => Object.values(tickets).filter(
      (t) =>
        t.status !== 'finalizado' &&
        (filters.status === 'all' || t.status === filters.status) &&
        (filters.agentId === 'all' || (t.agentId ?? 'none') === filters.agentId) &&
        (filters.channel === 'all' || t.channel === filters.channel) &&
        (filters.plan === 'all' || t.plan === filters.plan),
    ), [tickets, filters]);

  // Entra na fila quem completou o limite de "Atenção" (15 min por padrão). Ordem por pontos
  // (espera × peso do plano) ou só pela espera, conforme Configurações.
  const thresholds = useSettings((s) => s.thresholds);
  const order = useSettings((s) => s.queueOrder);
  const showPoints = useSettings((s) => s.showQueuePoints);
  const rowsWithWait = useMemo(() => queue
    .map((t) => {
      const wait = waitOf(t, now);
      return { t, ...wait, points: queuePoints(wait.minutes, t.plan) };
    })
    .filter((r) => !r.t.waitingSince || r.minutes >= thresholds.attention)
    .sort((a, b) => compareQueue(a, b, order)), [queue, waitOf, now, thresholds.attention, order]);
  const overtaking = useOvertakes(useMemo(() => rowsWithWait.map((r) => r.t.id), [rowsWithWait]));
  useCriticalAlerts(useMemo(() => rowsWithWait.filter((r) => r.t.waitingSince).map((r) => ({ key: `${r.t.id}:${r.t.waitingSince}`, priority: r.priority })), [rowsWithWait]));

  // Tempo médio de resposta da equipe hoje (GET /public-support/response-time), a cada 5 minutos.
  // A meta é o limite de "Atenção" das Configurações; a cor segue o termômetro.
  const responseTime = useQuery({
    queryKey: ['response-time', thresholds.attention],
    queryFn: () => fetchResponseTime(thresholds.attention),
    refetchInterval: 5 * 60_000,
    staleTime: 5 * 60_000,
  });
  const avgSeconds = responseTime.data?.team.avg_response_seconds ?? null;
  const avgMinutes = avgSeconds == null ? null : Math.round(avgSeconds / 60);
  const avgColor = avgMinutes == null ? 'var(--muted)' : PRIORITY_META[priorityFor(avgMinutes, thresholds)].color;

  // Quantidade fixa de chamados por tela (Configurações, padrão 4): cada linha ocupa
  // uma fração igual da altura disponível, sem barra de rolagem.
  const [listRef, listHeight] = useElementHeight<HTMLDivElement>();
  const ROW_GAP = Math.round(window.innerHeight * 0.015);
  const rowHeight = Math.max(80, Math.floor((listHeight - ROW_GAP * (perPage - 1)) / perPage));
  const pages = Math.max(1, Math.ceil(rowsWithWait.length / perPage));
  const [page, setPage] = useState(0);
  useEffect(() => {
    if (pages <= 1) return setPage(0);
    const id = window.setInterval(() => setPage((p) => (p + 1) % pages), intervalSec * 1000);
    return () => window.clearInterval(id);
  }, [pages, intervalSec]);
  const current = Math.min(page, pages - 1);
  const visible = rowsWithWait.slice(current * perPage, current * perPage + perPage);

  const setF = (k: keyof QueueFilters) => (v: string) => setSettings({ queueFilters: { ...filters, [k]: v } });

  return (
    <div className={cn('flex h-full flex-col gap-[2vh] overflow-hidden p-[2.5vh]', idle && 'cursor-none')}>
      <header className="flex items-center gap-[3vh]">
        {!kiosk && !sidebarOpen && !idle && (
          <button onClick={() => setSidebarOpen(true)} className="rounded-lg p-2 text-muted hover:bg-surface hover:text-fg" title="Mostrar menu">
            <PanelLeftOpen size={22} />
          </button>
        )}
        <Logo size="tv" />
        <div className="ml-auto flex items-center gap-[3vh]">
          <ConnectionBadge large />
          <FullscreenButton className={cn('transition-opacity', idle && 'pointer-events-none opacity-0')} />
          <div className="rounded-[1.6vh] border border-line bg-card px-[3vh] py-[1.2vh] text-center">
            <div className="text-[1.8vh] font-semibold uppercase tracking-wider text-muted">Tempo médio de resposta</div>
            <motion.div key={avgMinutes ?? 'none'} initial={{ scale: 1.15 }} animate={{ scale: 1 }} className="leading-none tabular-nums" style={{ color: avgColor }}>
              <span className="text-[6vh] font-extrabold">{avgMinutes ?? '—'}</span>
              {avgMinutes != null && <span className="ml-[0.5vh] text-[2.4vh] font-bold">min</span>}
            </motion.div>
            {responseTime.data?.team.within_target_percent != null && (
              <div className="mt-[0.4vh] text-[1.5vh] text-muted">
                {Math.round(responseTime.data.team.within_target_percent)}% em até {responseTime.data.target_minutes} min
              </div>
            )}
          </div>
          <div className="text-right">
            <div className="text-[7vh] font-extrabold leading-none tabular-nums tracking-tight">{format(now, 'HH:mm')}<span className="text-[3.5vh] text-muted">:{format(now, 'ss')}</span></div>
            <div className="text-[2vh] text-muted first-letter:uppercase">{new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' }).format(now)}</div>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {showFilters && !idle && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="flex flex-wrap items-center gap-3 overflow-hidden">
            <Select label="Status" value={filters.status} onChange={setF('status')} options={[{ value: 'all', label: 'Todos os status' }, ...BOARD_STATUSES.map((s) => ({ value: s, label: STATUS_META[s].label }))]} />
            <Select label="Atendente" value={filters.agentId} onChange={setF('agentId')} options={[{ value: 'all', label: 'Todos os atendentes' }, { value: 'none', label: 'Sem atendente' }, ...agents.map((a) => ({ value: a.id, label: a.name }))]} />
            <Select label="Canal" value={filters.channel} onChange={setF('channel')} options={[{ value: 'all', label: 'Todos os canais' }, ...channels.map((c) => ({ value: c, label: c }))]} />
            <Select label="Plano" value={filters.plan} onChange={setF('plan')} options={[{ value: 'all', label: 'Todos os planos' }, ...PLANS.map((p) => ({ value: p, label: planLabel(p) }))]} />
          </motion.div>
        )}
      </AnimatePresence>

      <div className={cn(QUEUE_GRID, 'gap-[2vh] px-[2.6vh] text-[2.1vh] font-bold uppercase tracking-wider text-muted')}>
        <span>Pos.</span><span>Lead</span><span>Canal</span><span>Etapa do Kanban</span><span>Atendente</span><span>Plano</span><span className="text-right">Espera</span>
      </div>

      <div ref={listRef} className="relative flex min-h-0 flex-1 flex-col overflow-hidden" style={{ gap: ROW_GAP }}>
        {visible.length ? (
          <AnimatePresence mode="popLayout" initial={false}>
            {visible.map((r, i) => (
              <motion.div key={r.t.id} layout initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.3, layout: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } }} style={{ height: rowHeight, flexShrink: 0, position: 'relative', zIndex: overtaking.has(r.t.id) ? 10 : 0 }}>
                <QueueRow
                  position={current * perPage + i + 1}
                  ticket={r.t}
                  agentName={r.t.agentId ? agentName[r.t.agentId] ?? '—' : 'Sem atendente'}
                  minutes={r.minutes}
                  points={showPoints ? r.points : null}
                  priority={r.priority}
                  overtaking={overtaking.has(r.t.id)}
                  height={rowHeight}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        ) : (
          <div className="flex h-full items-center justify-center text-[4vh] font-semibold text-muted">Nenhum chamado aguardando 🎉</div>
        )}
      </div>

      {pages > 1 && (
        <footer className="flex items-center justify-center gap-[1vh]">
          {Array.from({ length: pages }, (_, i) => (
            <span key={i} className={cn('h-[1vh] rounded-full transition-all', i === current ? 'w-[5vh] bg-primary' : 'w-[1vh] bg-line')} />
          ))}
          <span className="ml-[1.5vh] text-[1.9vh] text-muted">Página {current + 1} de {pages} · {rowsWithWait.length} chamados</span>
        </footer>
      )}
    </div>
  );
}
