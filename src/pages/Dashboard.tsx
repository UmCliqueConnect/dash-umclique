import { useMemo, useState } from 'react';
import { isSameDay } from 'date-fns';
import { Topbar } from '@/components/layout/Topbar';
import { Card } from '@/components/ui/Card';
import { StatCards } from '@/components/dashboard/StatCards';
import { StatusChart } from '@/components/dashboard/StatusChart';
import { PeriodFilter } from '@/components/dashboard/PeriodFilter';
import { MetricsRow } from '@/components/dashboard/MetricsRow';
import { useTickets } from '@/stores/ticketsStore';
import { useServerNow } from '@/hooks/useServerNow';
import { useWaitCalculator } from '@/hooks/useWait';
import { bucketHistory, PERIODS, pointAt, rangeFor, type PeriodKey } from '@/utils/periods';
import { formatDuration } from '@/utils/waitTime';
import type { BoardStatus, HistoryPoint } from '@/types';

export default function Dashboard() {
  const tickets = useTickets((s) => s.tickets);
  const agents = useTickets((s) => s.agents);
  const history = useTickets((s) => s.history);
  const now = useServerNow(5000);
  const waitOf = useWaitCalculator();
  const [period, setPeriod] = useState<PeriodKey>('hoje');
  const [custom, setCustom] = useState(() => ({ from: Date.now() - 24 * 3600_000, to: Date.now() }));

  const list = useMemo(() => Object.values(tickets), [tickets]);
  const counts = useMemo(() => {
    const c: Record<BoardStatus, number> = { aguardando_equipe: 0, em_atendimento: 0, aguardando_dev: 0 };
    for (const t of list) if (t.status !== 'finalizado') c[t.status]++;
    return c;
  }, [list]);

  const range = rangeFor(period, now, custom);
  const chartData = useMemo(() => {
    const data = bucketHistory(history, range);
    // Ponto ao vivo no fim do gráfico quando o período termina agora.
    if (period !== 'custom' && data.length) {
      const live: HistoryPoint = { t: now, ...counts };
      data.push({ ...live, label: 'Agora' });
    }
    return data;
  }, [history, range.from, range.to, counts, period]);

  const previous = useMemo(() => pointAt(history, range.to - range.shift), [history, range.to, range.shift]);

  const metrics = useMemo(() => {
    const waits = list.filter((t) => t.status === 'aguardando_equipe').map((t) => waitOf(t, now).ms);
    const closedToday = list.filter((t) => t.closedAt && isSameDay(new Date(t.closedAt), now));
    const handle = closedToday.map((t) => new Date(t.closedAt!).getTime() - new Date(t.openedAt).getTime());
    const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
    return {
      avgWait: formatDuration(avg(waits)),
      maxWait: formatDuration(waits.length ? Math.max(...waits) : 0),
      avgHandle: formatDuration(avg(handle)),
      closedToday: closedToday.length,
      agentsOnline: agents.filter((a) => a.online).length,
    };
  }, [list, agents, now, waitOf]);

  const periodLabel = PERIODS.find((p) => p.key === period)!.label;

  return (
    <>
      <Topbar title="Visão geral" subtitle="Acompanhe a equipe de suporte em tempo real" />
      <div className="flex flex-col gap-6 p-4 sm:p-6">
        <StatCards counts={counts} previous={previous} periodLabel={periodLabel} />
        <Card className="p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">Chamados por status</h2>
              <p className="text-sm text-muted">Quantidade de chamados ao longo do tempo · {periodLabel}</p>
            </div>
            <PeriodFilter value={period} onChange={setPeriod} custom={custom} onCustom={setCustom} />
          </div>
          {chartData.length ? <StatusChart data={chartData} /> : <p className="py-20 text-center text-muted">Sem dados para o período selecionado.</p>}
        </Card>
        <MetricsRow m={metrics} />
      </div>
    </>
  );
}
