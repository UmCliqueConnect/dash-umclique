/**
 * Login único da equipe. As credenciais são validadas no servidor (função da Vercel em
 * `api/auth/[action].ts`, que lê o acesso admin das variáveis de ambiente; no futuro, Supabase/Postgres).
 * O navegador guarda só o token da sessão no localStorage: o acesso se mantém até clicar em "Sair"
 * ou até o servidor deixar de reconhecer a sessão (ex.: troca de senha).
 */
const KEY = 'umclique:access-session';
const AUTH_URL = '/api/auth';

/** Só para `npm run dev` sem as funções da Vercel. Em produção nada disso é aceito. */
export const DEMO_LOGIN = { username: 'suporte', password: 'umclique' };
export const isDemoLoginAvailable = import.meta.env.DEV;

interface Session {
  token: string;
  email?: string;
}

function read(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '') as Session;
    return s?.token ? s : null;
  } catch {
    return null;
  }
}

export const accessSession = {
  get: read,
  token: () => read()?.token ?? null,
  clear: () => localStorage.removeItem(KEY),
};

/** POST /api/auth/login { username, password } → { token } */
export async function login(username: string, password: string): Promise<void> {
  if (!username.trim() || !password) throw new Error('Preencha e-mail e senha.');
  let res: Response;
  try {
    res = await fetch(`${AUTH_URL}/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: username.trim(), password }),
    });
  } catch {
    throw new Error('Não foi possível entrar agora. Verifique a conexão.');
  }

  // Desenvolvimento local (vite sem as funções da Vercel): aceita o login de demonstração.
  if (isDemoLoginAvailable && (res.status === 404 || !res.headers.get('content-type')?.includes('json'))) {
    if (username.trim().toLowerCase() !== DEMO_LOGIN.username || password !== DEMO_LOGIN.password) {
      throw new Error('Usuário ou senha incorretos.');
    }
    localStorage.setItem(KEY, JSON.stringify({ token: `dev_${crypto.randomUUID()}` }));
    return;
  }

  if (res.status === 401 || res.status === 403) throw new Error('E-mail ou senha incorretos.');
  if (res.status === 429) throw new Error('Muitas tentativas. Aguarde um minuto e tente de novo.');
  if (!res.ok) throw new Error('Não foi possível entrar agora. Tente de novo em instantes.');
  const data = (await res.json()) as { token: string; user?: { email: string } };
  localStorage.setItem(KEY, JSON.stringify({ token: data.token, email: data.user?.email }));
}

/**
 * GET /api/auth/session: confere se o token salvo ainda vale.
 * Retorna false só quando o servidor recusa a sessão (401); sem rede, mantém o acesso.
 */
export async function verifySession(): Promise<boolean> {
  const token = accessSession.token();
  if (!token) return false;
  if (isDemoLoginAvailable && token.startsWith('dev_')) return true;
  try {
    const res = await fetch(`${AUTH_URL}/session`, { headers: { authorization: `Bearer ${token}` } });
    return res.status !== 401;
  } catch {
    return true;
  }
}

/** POST /api/auth/logout */
export async function leave(): Promise<void> {
  await fetch(`${AUTH_URL}/logout`, { method: 'POST' }).catch(() => undefined);
  accessSession.clear();
}
