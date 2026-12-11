import { format } from 'date-fns';
import { PERIODS, type PeriodKey } from '@/utils/periods';
import { cn } from '@/utils/cn';

export function PeriodFilter({ value, onChange, custom, onCustom }: {
  value: PeriodKey;
  onChange: (k: PeriodKey) => void;
  custom: { from: number; to: number };
  onCustom: (c: { from: number; to: number }) => void;
}) {
  const toInput = (t: number) => format(t, "yyyy-MM-dd'T'HH:mm");
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1 rounded-xl border border-line bg-surface/50 p-1">
        {PERIODS.map((p) => (
          <button
            key={p.key}
            onClick={() => onChange(p.key)}
            className={cn(
              'rounded-lg px-3 py-1.5 text-sm font-medium transition',
              value === p.key ? 'bg-brand-gradient text-white shadow' : 'text-muted hover:text-fg',
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      {value === 'custom' && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          De
          <input type="datetime-local" className="input" value={toInput(custom.from)} onChange={(e) => e.target.value && onCustom({ ...custom, from: new Date(e.target.value).getTime() })} />
          até
          <input type="datetime-local" className="input" value={toInput(custom.to)} onChange={(e) => e.target.value && onCustom({ ...custom, to: new Date(e.target.value).getTime() })} />
        </div>
      )}
    </div>
  );
}
