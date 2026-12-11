import { useCallback } from 'react';
import { useSettings } from '@/stores/settingsStore';
import { computeWaitMs, priorityFor, waitMinutes } from '@/utils/waitTime';
import type { Priority, Ticket } from '@/types';

/** Calcula espera e prioridade de um chamado com as regras de Configurações. */
export function useWaitCalculator() {
  const mode = useSettings((s) => s.businessHoursMode);
  const schedule = useSettings((s) => s.schedule);
  const thresholds = useSettings((s) => s.thresholds);
  return useCallback(
    (t: Ticket, now: number): { ms: number; minutes: number; priority: Priority } => {
      const ms = computeWaitMs(t.waitingSince, now, { mode, schedule });
      const minutes = waitMinutes(ms);
      return { ms, minutes, priority: priorityFor(minutes, thresholds) };
    },
    [mode, schedule, thresholds],
  );
}
