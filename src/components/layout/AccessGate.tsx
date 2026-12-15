import { useEffect, useState, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { accessSession, DEMO_LOGIN, isDemoLoginAvailable, login, verifySession } from '@/services/accessService';
import { Logo } from './Logo';

/** Entrada do painel com o login único da equipe. */
export function AccessGate({ children, title = 'Fila de Atendimentos' }: { children: ReactNode; title?: string }) {
  const [allowed, setAllowed] = useState(() => !!accessSession.get());

  // Sessão salva: confere no servidor se ainda vale (senha trocada, token inválido…).
  useEffect(() => {
    if (!accessSession.get()) return;
    void verifySession().then((ok) => {
      if (!ok) {
        accessSession.clear();
        setAllowed(false);
      }
    });
  }, []);

  useEffect(() => {
    const check = () => setAllowed(!!accessSession.get());
    window.addEventListener('umclique:access-expired', check);
    window.addEventListener('storage', check); // sair em uma aba sai em todas
    return () => {
      window.removeEventListener('umclique:access-expired', check);
      window.removeEventListener('storage', check);
    };
  }, []);

  return allowed ? <>{children}</> : <LoginScreen title={title} onEnter={() => setAllowed(true)} />;
}

function LoginScreen({ title, onEnter }: { title: string; onEnter: () => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username, password);
      onEnter();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-full items-center justify-center p-5">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-line bg-card p-7">
        <Logo />
        <h1 className="mt-7 text-xl font-bold">{title}</h1>
        <p className="mt-1 text-sm text-muted">Entre com o acesso da equipe de suporte.</p>

        <label className="mt-6 grid gap-1.5 text-sm font-medium">
          E-mail
          <input autoFocus className="input" type="text" inputMode="email" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
        </label>
        <label className="mt-4 grid gap-1.5 text-sm font-medium">
          Senha
          <span className="relative">
            <input
              className="input w-full pr-10"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-fg"
              aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}
            >
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </span>
        </label>

        {error && <p className="mt-3 text-sm text-red-400" role="alert">{error}</p>}
        {isDemoLoginAvailable && (
          <p className="mt-3 rounded-lg bg-surface p-2 text-xs text-muted">
            Desenvolvimento local: usuário <b className="text-fg">{DEMO_LOGIN.username}</b> e senha <b className="text-fg">{DEMO_LOGIN.password}</b>. Na Vercel vale o acesso admin configurado no servidor.
          </p>
        )}

        <button disabled={loading} className="bg-brand-gradient mt-5 h-11 w-full rounded-xl font-semibold text-white transition disabled:opacity-50">
          {loading ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
