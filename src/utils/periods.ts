import { format, startOfDay } from 'date-fns';
import type { HistoryPoint } from '@/types';

export type PeriodKey = '1h' | '6h' | 'hoje' | '7d' | '30d' | 'custom';

export const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: '1h', label: 'Última hora' },
  { key: '6h', label: 'Últimas 6 horas' },
  { key: 'hoje', label: 'Hoje' },
  { key: '7d', label: 'Últimos 7 dias' },
  { key: '30d', label: 'Últimos 30 dias' },
  { key: 'custom', label: 'Período personalizado' },
];

const H = 3600_000;

export interface Range { from: number; to: number; /** deslocamento até o período anterior equivalente */ shift: number }

export function rangeFor(key: PeriodKey, now: number, custom?: { from: number; to: number }): Range {
  switch (key) {
    case '1h': return { from: now - H, to: now, shift: H };
    case '6h': return { from: now - 6 * H, to: now, shift: 6 * H };
    case 'hoje': return { from: startOfDay(now).getTime(), to: now, shift: 24 * H };
    case '7d': return { from: now - 7 * 24 * H, to: now, shift: 7 * 24 * H };
    case '30d': return { from: now - 30 * 24 * H, to: now, shift: 30 * 24 * H };
    case 'custom': {
      const from = custom?.from ?? now - 24 * H;
      const to = Math.min(custom?.to ?? now, now);
      return { from, to, shift: Math.max(to - from, H) };
    }
  }
}

function bucketSize(span: number): number {
  if (span <= 1.5 * H) return 60_000;
  if (span <= 8 * H) return 5 * 60_000;
  if (span <= 26 * H) return 15 * 60_000;
  if (span <= 8 * 24 * H) return 2 * H;
  return 6 * H;
}

export interface ChartPoint extends HistoryPoint { label: string }

/** Agrupa o histórico em intervalos (média de cada intervalo). */
export function bucketHistory(history: HistoryPoint[], range: Range): ChartPoint[] {
  const span = range.to - range.from;
  const size = bucketSize(span);
  const buckets = new Map<number, { n: number; a: number; b: number; c: number }>();
  for (const p of history) {
    if (p.t < range.from || p.t > range.to) continue;
    const k = Math.floor(p.t / size) * size;
    const acc = buckets.get(k) ?? { n: 0, a: 0, b: 0, c: 0 };
    acc.n++; acc.a += p.aguardando_equipe; acc.b += p.em_atendimento; acc.c += p.aguardando_dev;
    buckets.set(k, acc);
  }
  const fmt = span > 26 * H ? 'dd/MM HH:mm' : 'HH:mm';
  return [...buckets.entries()].sort((x, y) => x[0] - y[0]).map(([t, v]) => ({
    t,
    label: format(t, fmt),
    aguardando_equipe: Math.round(v.a / v.n),
    em_atendimento: Math.round(v.b / v.n),
    aguardando_dev: Math.round(v.c / v.n),
  }));
}

/** Ponto do histórico mais próximo de `t`. */
export function pointAt(history: HistoryPoint[], t: number): HistoryPoint | null {
  let best: HistoryPoint | null = null;
  for (const p of history) if (!best || Math.abs(p.t - t) < Math.abs(best.t - t)) best = p;
  return best && Math.abs(best.t - t) < 2 * H ? best : null;
}
