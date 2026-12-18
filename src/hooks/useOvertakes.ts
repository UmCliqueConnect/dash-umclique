import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { findOvertakes } from '@/utils/queuePriority';

/** Por quanto tempo a linha que ultrapassou fica destacada. */
const HIGHLIGHT_MS = 4000;

/** Ids dos leads que acabaram de ultrapassar outro na fila (`ids` em ordem de posição). */
export function useOvertakes(ids: string[]): ReadonlySet<string> {
  const [active, setActive] = useState<ReadonlySet<string>>(() => new Set());
  const previous = useRef<string[]>(ids);
  const timers = useRef(new Map<string, number>());
  const orderKey = ids.join('|');

  // Antes da pintura, para o destaque começar junto com o movimento da linha.
  useLayoutEffect(() => {
    const passed = findOvertakes(previous.current, ids);
    previous.current = ids;
    if (!passed.length) return;
    setActive((s) => new Set([...s, ...passed]));
    for (const id of passed) {
      window.clearTimeout(timers.current.get(id));
      timers.current.set(id, window.setTimeout(() => {
        timers.current.delete(id);
        setActive((s) => new Set([...s].filter((x) => x !== id)));
      }, HIGHLIGHT_MS));
    }
    // `ids` é recriado a cada segundo; só a mudança de ordem interessa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderKey]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((t) => window.clearTimeout(t));
  }, []);

  return active;
}
