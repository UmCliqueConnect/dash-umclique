import type { LucideIcon } from 'lucide-react';
import { CheckCircle2, Hourglass, Timer, TimerReset, Users } from 'lucide-react';
import { Card } from '@/components/ui/Card';

export interface Metrics {
  avgWait: string;
  maxWait: string;
  avgHandle: string;
  closedToday: number;
  agentsOnline: number;
}

export function MetricsRow({ m }: { m: Metrics }) {
  const items: { icon: LucideIcon; label: string; value: string | number; hint?: string }[] = [
    { icon: Hourglass, label: 'Espera média', value: m.avgWait },
    { icon: TimerReset, label: 'Maior espera', value: m.maxWait },
    { icon: Timer, label: 'Tempo médio de atendimento', value: m.avgHandle },
    { icon: CheckCircle2, label: 'Finalizados hoje', value: m.closedToday },
    { icon: Users, label: 'Atendentes online', value: m.agentsOnline, hint: 'Dado simulado até a API da umClique fornecer' },
  ];
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
      {items.map(({ icon: Icon, label, value, hint }) => (
        <Card key={label} className="p-4" title={hint}>
          <div className="flex items-center gap-2 text-sm text-muted">
            <Icon size={16} className="text-primary" />
            {label}
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{value}</div>
        </Card>
      ))}
    </div>
  );
}
