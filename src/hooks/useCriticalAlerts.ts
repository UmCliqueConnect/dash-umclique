import { useEffect, useRef } from 'react';
import { useSettings } from '@/stores/settingsStore';
import type { Priority } from '@/types';
import { playCriticalAlert } from './useAlertSound';

/** Toca o alerta quando um chamado passa a ser crítico (uma vez por período de espera). */
export function useCriticalAlerts(items: Array<{ key: string; priority: Priority }>) {
  const enabled = useSettings((s) => s.soundEnabled);
  const known = useRef<Set<string> | null>(null);

  useEffect(() => {
    const critical = new Set(items.filter((i) => i.priority === 'critica').map((i) => i.key));
    if (known.current === null) {
      known.current = critical; // não toca para os que já estavam críticos ao abrir a tela
      return;
    }
    const isNew = [...critical].some((k) => !known.current!.has(k));
    known.current = critical;
    if (isNew && enabled) playCriticalAlert();
  }, [items, enabled]);
}
