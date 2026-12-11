import { motion } from 'framer-motion';
import { Clock3, Code2, Headset, TrendingDown, TrendingUp } from 'lucide-react';
import type { BoardStatus, HistoryPoint } from '@/types';
import { BOARD_STATUSES, STATUS_META } from '@/utils/constants';
import { Card } from '@/components/ui/Card';

const ICONS = { aguardando_equipe: Clock3, em_atendimento: Headset, aguardando_dev: Code2 };

export function StatCards({ counts, previous, periodLabel }: {
  counts: Record<BoardStatus, number>;
  previous: HistoryPoint | null;
  periodLabel: string;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {BOARD_STATUSES.map((s) => {
        const Icon = ICONS[s];
        const meta = STATUS_META[s];
        const prev = previous?.[s];
        const delta = prev ? ((counts[s] - prev) / prev) * 100 : null;
        const up = (delta ?? 0) >= 0;
        return (
          <Card key={s} className="relative overflow-hidden p-5">
            <div className="absolute inset-x-0 top-0 h-1" style={{ background: meta.color }} />
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: `${meta.color}1F`, color: meta.color }}>
                  <Icon size={22} />
                </span>
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-muted">
                    <span className="h-2 w-2 rounded-full" style={{ background: meta.color }} />
                    {meta.label}
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-end justify-between">
              <motion.span key={counts[s]} initial={{ opacity: 0.4, y: -4 }} animate={{ opacity: 1, y: 0 }} className="text-5xl font-bold tabular-nums tracking-tight">
                {counts[s]}
              </motion.span>
              {delta !== null ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${up ? 'bg-red-500/10 text-red-400' : 'bg-green-500/10 text-green-400'}`}
                  title={`Comparado ao mesmo momento do período anterior (${periodLabel.toLowerCase()})`}
                >
                  {up ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                  {up ? '+' : ''}{delta.toFixed(1)}%
                </span>
              ) : (
                <span className="text-xs text-muted">sem comparação</span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted">vs. período anterior equivalente</p>
          </Card>
        );
      })}
    </div>
  );
}
