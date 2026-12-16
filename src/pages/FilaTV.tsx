import { useCallback, useEffect, useState } from 'react';
import { QueueBoard } from '@/components/queue/QueueBoard';
import { LiveData } from '@/components/layout/LiveData';
import { PairingScreen } from '@/components/queue/PairingScreen';
import { deviceSession, heartbeat } from '@/services/pairingService';
import { useSettings } from '@/stores/settingsStore';
import { useUi } from '@/stores/uiStore';

/**
 * Fila dentro do painel (equipe). Com "Menu oculto ao abrir na TV" ligado, o menu lateral
 * se esconde ao entrar na Fila e volta como estava ao sair dela.
 */
export default function FilaTV() {
  const hideMenuOnTv = useSettings((s) => s.hideMenuOnTv);
  useEffect(() => {
    if (!hideMenuOnTv) return;
    const ui = useUi.getState();
    const wasOpen = ui.sidebarOpen;
    ui.setSidebarOpen(false);
    return () => {
      if (wasOpen) useUi.getState().setSidebarOpen(true);
    };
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
