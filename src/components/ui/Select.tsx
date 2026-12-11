import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

interface Option { value: string; label: string }

export function Select({ value, onChange, options, label, className }: {
  value: string;
  onChange: (v: string) => void;
  options: Option[];
  label: string;
  className?: string;
}) {
  return (
    <label className={cn('relative inline-flex', className)}>
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="input w-full cursor-pointer appearance-none pr-9"
        aria-label={label}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
    </label>
  );
}
