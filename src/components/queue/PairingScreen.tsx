import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Smartphone } from 'lucide-react';
import { Logo } from '@/components/layout/Logo';
import { createPairingRequest, deviceSession, getPairingRequest } from '@/services/pairingService';
import { isMockMode } from '@/services/api';
import type { PairingRequest } from '@/types';

/** Mostrado na TV sem acesso: QR code + código curto, aguardando aprovação pelo celular. */
export function PairingScreen({ onPaired }: { onPaired: () => void }) {
  const [req, setReq] = useState<PairingRequest | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    let timer: number | undefined;
    const start = async () => {
      try {
        const r = await createPairingRequest();
        if (alive) { setReq(r); setError(false); }
        poll(r.code);
      } catch {
        setError(true);
        timer = window.setTimeout(start, 5000);
      }
    };
    const poll = (code: string) => {
      timer = window.setTimeout(async () => {
        const r = await getPairingRequest(code).catch(() => null);
        if (!alive) return;
        if (r?.status === 'approved' && r.deviceToken && r.deviceId) {
          deviceSession.save(r.deviceToken, r.deviceId);
          onPaired();
        } else if (!r || r.status === 'expired') {
          void start();
        } else poll(code);
      }, 2000);
    };
    void start();
    return () => { alive = false; window.clearTimeout(timer); };
  }, [onPaired]);

  const url = req ? `${window.location.origin}/parear?codigo=${req.code}` : '';

  return (
    <div className="flex h-full flex-col items-center justify-center gap-[5vh] p-[4vh] text-center">
      <Logo size="tv" />
      <div className="flex items-center gap-[6vh] rounded-[3vh] border border-line bg-card p-[5vh] text-left">
        <div className="rounded-[2vh] bg-white p-[2vh]">
          {req ? <QRCodeSVG value={url} size={Math.round(window.innerHeight * 0.32)} /> : <div style={{ width: window.innerHeight * 0.32, height: window.innerHeight * 0.32 }} />}
        </div>
        <div className="max-w-[60vh]">
          <h1 className="text-[4.5vh] font-bold leading-tight">Parear esta TV</h1>
          <p className="mt-[2vh] text-[2.4vh] text-muted">
            Leia o QR code com o celular ou acesse <b className="text-fg">/parear</b> e digite o código. A aprovação pede o login da equipe.
          </p>
          <div className="mt-[4vh] text-[2vh] uppercase tracking-widest text-muted">Código</div>
          <div className="font-mono text-[9vh] font-extrabold tracking-[0.2em] text-primary">{req?.code ?? '······'}</div>
          <p className="mt-[2vh] flex items-center gap-2 text-[2vh] text-muted"><Smartphone size={18} /> {error ? 'Sem conexão, tentando novamente…' : 'Aguardando aprovação…'}</p>
          {isMockMode && req && (
            <a href={url} target="_blank" rel="noreferrer" className="mt-[2vh] inline-block text-[1.8vh] text-primary underline">
              Modo demonstração: abrir a aprovação em outra aba
            </a>
          )}
        </div>
      </div>
      <p className="text-[1.8vh] text-muted">O acesso é só de leitura, restrito à Fila TV, e vale até ser revogado em Configurações › Dispositivos.</p>
    </div>
  );
}
