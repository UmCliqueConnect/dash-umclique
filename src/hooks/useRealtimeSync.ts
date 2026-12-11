import { useEffect } from 'react';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { realtime } from '@/services/realtime';
import { fetchSnapshot, updateMockSnapshot } from '@/services/ticketsService';
import { serverNow, syncServerClock } from '@/services/serverClock';
import { useTickets } from '@/stores/ticketsStore';

/** Montado uma vez em App: estado inicial, eventos ao vivo, reconexão e histórico do gráfico. */
export function useRealtimeSync() {
  const qc = useQueryClient();
  const snapshot = useQuery({
    queryKey: ['snapshot'],
    queryFn: async () => {
      await syncServerClock().catch(() => undefined);
      return fetchSnapshot();
    },
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (snapshot.data) useTickets.getState().loadSnapshot(snapshot.data);
  }, [snapshot.data]);

  useEffect(() => {
    realtime.setStateReader(() => Object.values(useTickets.getState().tickets));
    const offEvent = realtime.onEvent((e) => useTickets.getState().receive(e));
    let wasOffline = false;
    const offStatus = realtime.onStatus((status) => {
      useTickets.getState().setConnection(status);
      if (status === 'offline') wasOffline = true;
      if (status === 'live' && wasOffline) {
        wasOffline = false;
        // Ao reconectar, recarrega o estado atual da fila.
        void qc.invalidateQueries({ queryKey: ['snapshot'] });
      }
    });
    const offStore = useTickets.subscribe((s) => updateMockSnapshot(Object.values(s.tickets), s.history));
    realtime.connect();

    const historyTimer = window.setInterval(() => useTickets.getState().pushHistoryPoint(serverNow()), 60_000);
    const clockTimer = window.setInterval(() => void syncServerClock().catch(() => undefined), 5 * 60_000);
    return () => {
      offEvent();
      offStatus();
      offStore();
      realtime.disconnect();
      window.clearInterval(historyTimer);
      window.clearInterval(clockTimer);
    };
  }, [qc]);

  return snapshot;
}
