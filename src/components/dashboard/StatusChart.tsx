import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { BoardStatus } from '@/types';
import { BOARD_STATUSES, STATUS_META } from '@/utils/constants';
import type { ChartPoint } from '@/utils/periods';
import { cn } from '@/utils/cn';

export function StatusChart({ data }: { data: ChartPoint[] }) {
  const [hidden, setHidden] = useState<Set<BoardStatus>>(new Set());
  const [hover, setHover] = useState<BoardStatus | null>(null);
  const toggle = (s: BoardStatus) =>
    setHidden((h) => {
      const n = new Set(h);
      if (n.has(s)) n.delete(s);
      else n.add(s);
      return n;
    });

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Legenda">
        {BOARD_STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => toggle(s)}
            onMouseEnter={() => setHover(s)}
            onMouseLeave={() => setHover(null)}
            aria-pressed={!hidden.has(s)}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs font-medium transition',
              hidden.has(s) ? 'text-muted line-through opacity-60' : 'text-fg hover:bg-surface',
            )}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_META[s].color }} />
            {STATUS_META[s].label}
          </button>
        ))}
      </div>
      <div className="h-[320px] w-full">
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <defs>
              {BOARD_STATUSES.map((s) => (
                <linearGradient key={s} id={`grad-${s}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={STATUS_META[s].color} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={STATUS_META[s].color} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: 'var(--muted)', fontSize: 12 }} tickLine={false} axisLine={false} minTickGap={28} />
            <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} tickLine={false} axisLine={false} />
            <Tooltip
              cursor={{ stroke: 'var(--line)' }}
              contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 12, color: 'var(--fg)' }}
              labelStyle={{ color: 'var(--muted)', marginBottom: 4 }}
              labelFormatter={(l) => `Horário: ${l}`}
              formatter={(v, name) => [v, STATUS_META[name as BoardStatus]?.short ?? name]}
            />
            {BOARD_STATUSES.map((s) => (
              <Area
                key={s}
                type="monotone"
                dataKey={s}
                hide={hidden.has(s)}
                stroke={STATUS_META[s].color}
                strokeWidth={hover === s ? 3 : 2}
                strokeOpacity={hover && hover !== s ? 0.35 : 1}
                fill={`url(#grad-${s})`}
                dot={false}
                activeDot={{ r: 4 }}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
