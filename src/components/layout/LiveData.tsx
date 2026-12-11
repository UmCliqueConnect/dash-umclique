import type { ReactNode } from 'react';
import { useRealtimeSync } from '@/hooks/useRealtimeSync';
import { useTickets } from '@/stores/ticketsStore';
import { LogoMark } from './Logo';

/** Carrega o estado atual e mantém a conexão em tempo real enquanto montado. */
export function LiveData({ children }: { children: ReactNode }) {
  const snapshot = useRealtimeSync();
  const loaded = useTickets((s) => s.loaded);
  if (!loaded) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-muted">
        <LogoMark className="h-12 w-12 animate-pulse" />
        {snapshot.isError ? 'Não foi possível carregar os chamados. Tentando novamente…' : 'Carregando a Fila de Atendimentos…'}
      </div>
    );
  }
  return <>{children}</>;
}
