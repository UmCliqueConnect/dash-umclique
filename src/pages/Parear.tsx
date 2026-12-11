import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Logo } from '@/components/layout/Logo';
import { AccessGate } from '@/components/layout/AccessGate';
import { approvePairing } from '@/services/pairingService';

/** Aprovação da TV no celular. Exige o login da equipe (o mesmo do painel). */
export default function Parear() {
  return (
    <AccessGate title="Aprovar TV">
      <ApproveForm />
    </AccessGate>
  );
}

function ApproveForm() {
  const [params] = useSearchParams();
  const [code, setCode] = useState(params.get('codigo') ?? '');
  const [deviceName, setDeviceName] = useState('TV do suporte');
  const [member, setMember] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setState('loading');
    try {
      await approvePairing(code.trim().toUpperCase(), deviceName, member || 'Equipe de suporte');
      setState('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível aprovar.');
      setState('idle');
    }
  };

  return (
    <div className="flex min-h-full items-center justify-center p-5">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-card p-6">
        <Logo />
        {state === 'done' ? (
          <div className="mt-8 text-center">
            <CheckCircle2 className="mx-auto text-green-400" size={48} />
            <h1 className="mt-3 text-xl font-bold">TV aprovada</h1>
            <p className="mt-1 text-sm text-muted">A Fila TV vai abrir sozinha na tela em alguns segundos.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
            <div>
              <h1 className="text-xl font-bold">Aprovar dispositivo</h1>
              <p className="text-sm text-muted">A TV terá acesso só de leitura à Fila TV até ser revogada.</p>
            </div>
            <label className="grid gap-1 text-sm">Código exibido na TV
              <input className="input font-mono uppercase tracking-widest" value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} required />
            </label>
            <label className="grid gap-1 text-sm">Nome do dispositivo
              <input className="input" value={deviceName} onChange={(e) => setDeviceName(e.target.value)} />
            </label>
            <label className="grid gap-1 text-sm">Quem está aprovando (opcional)
              <input className="input" value={member} onChange={(e) => setMember(e.target.value)} placeholder="Seu nome" />
            </label>
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button disabled={state === 'loading'} className="bg-brand-gradient h-11 rounded-xl font-semibold text-white disabled:opacity-60">
              {state === 'loading' ? 'Aprovando…' : 'Aprovar TV'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
