import type { BusinessHoursMode, DaySchedule, Priority, Thresholds } from '@/types';

const MINUTE = 60_000;

function parseHHmm(value: string): number {
  const [h, m] = value.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Milissegundos de expediente entre `from` e `to` (fuso do navegador). */
export function businessMsBetween(from: number, to: number, schedule: DaySchedule[]): number {
  if (to <= from) return 0;
  let total = 0;
  const cursor = new Date(from);
  cursor.setHours(0, 0, 0, 0);
  // Limite de segurança: 400 dias.
  for (let i = 0; i < 400 && cursor.getTime() < to; i++) {
    const day = schedule[cursor.getDay()];
    if (day?.enabled) {
      const dayStart = cursor.getTime();
      const open = dayStart + parseHHmm(day.start) * MINUTE;
      const close = dayStart + parseHHmm(day.end) * MINUTE;
      const s = Math.max(open, from);
      const e = Math.min(close, to);
      if (e > s) total += e - s;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return total;
}

export interface WaitOptions {
  mode: BusinessHoursMode;
  schedule: DaySchedule[];
}

/**
 * Tempo de espera de um chamado, sempre com o horário do servidor (`serverNow`).
 * A contagem começa na primeira mensagem pendente do lead (`waitingSince`).
 */
export function computeWaitMs(waitingSince: string | null, serverNow: number, opts: WaitOptions): number {
  if (!waitingSince) return 0;
  const from = new Date(waitingSince).getTime();
  if (opts.mode === 'pause') return businessMsBetween(from, serverNow, opts.schedule);
  return Math.max(0, serverNow - from);
}

export function waitMinutes(ms: number): number {
  return Math.floor(ms / MINUTE);
}

export function priorityFor(minutes: number, t: Thresholds): Priority {
  if (minutes >= t.critical) return 'critica';
  if (minutes >= t.high) return 'alta';
  if (minutes >= t.attention) return 'atencao';
  return 'normal';
}

export function formatDuration(ms: number): string {
  const totalMin = Math.round(ms / MINUTE);
  if (totalMin < 60) return `${totalMin} min`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h < 24) return m ? `${h}h ${m}min` : `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
}
