import { useCallback, useEffect, useState } from 'react';
import { QueueBoard } from '@/components/queue/QueueBoard';
import { LiveData } from '@/components/layout/LiveData';
import { PairingScreen } from '@/components/queue/PairingScreen';
import { deviceSession, heartbeat } from '@/services/pairingService';
import { useSettings } from '@/stores/settingsStore';
import { useUi } from '@/stores/uiStore';

/** Fila dentro do painel (equipe). Na TV o menu começa oculto, conforme Configurações. */
export default function FilaTV() {
  const hideMenuOnTv = useSettings((s) => s.hideMenuOnTv);
  useEffect(() => {
    const looksLikeTv = window.innerWidth >= 1900 || new URLSearchParams(window.location.search).has('tv');
    if (hideMenuOnTv && looksLikeTv) useUi.getState().setSidebarOpen(false);
  }, [hideMenuOnTv]);
  return <QueueBoard />;
}

/** Rota /tv: quiosque da TV pareada. Só leitura, sem menu, sem acesso às outras páginas. */
export function FilaTVKiosk() {
  const [paired, setPaired] = useState(() => !!deviceSession.token());
  const onPaired = useCallback(() => setPaired(true), []);

  useEffect(() => {
    if (!paired) return;
    const check = async () => {
      if (!(await heartbeat())) {
        deviceSession.clear();
        setPaired(false); // revogado em Configurações
      }
    };
    void check();
    const id = window.setInterval(check, 30_000);
    return () => window.clearInterval(id);
  }, [paired]);

  return <div className="h-full">{paired ? <LiveData><QueueBoard kiosk /></LiveData> : <PairingScreen onPaired={onPaired} />}</div>;
}
