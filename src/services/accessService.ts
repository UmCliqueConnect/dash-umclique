import { api, isMockMode } from './api';

/**
 * Login único da equipe: um usuário e uma senha compartilhados para entrar no painel.
 * O backend valida as credenciais (que ficam só no servidor) e devolve uma sessão.
 * Uma vez conectado, o acesso se mantém até clicar em "Sair" (ou o servidor revogar a sessão).
 */
const KEY = 'umclique:access-session';
/** Credenciais do MODO DEMONSTRAÇÃO apenas. Em produção nada disso fica no navegador. */
export const DEMO_LOGIN = { username: 'suporte', password: 'umclique' };

interface Session {
  token: string;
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

/** POST /auth/login { username, password } → { token } (sessão sem expiração) */
export async function login(username: string, password: string): Promise<void> {
  if (!username.trim() || !password) throw new Error('Preencha usuário e senha.');
  if (isMockMode) {
    if (username.trim().toLowerCase() !== DEMO_LOGIN.username || password !== DEMO_LOGIN.password) {
      throw new Error('Usuário ou senha incorretos.');
    }
    localStorage.setItem(KEY, JSON.stringify({ token: `mock_${crypto.randomUUID()}` }));
    return;
  }
  try {
    const { data } = await api.post<{ token: string }>('/auth/login', { username: username.trim(), password });
    localStorage.setItem(KEY, JSON.stringify({ token: data.token }));
  } catch (err) {
    const status = (err as { response?: { status?: number } }).response?.status;
    if (status === 401 || status === 403) throw new Error('Usuário ou senha incorretos.');
    if (status === 429) throw new Error('Muitas tentativas. Aguarde um minuto e tente de novo.');
    throw new Error('Não foi possível entrar agora. Verifique a conexão.');
  }
}

/** POST /auth/logout */
export async function leave(): Promise<void> {
  if (!isMockMode) await api.post('/auth/logout').catch(() => undefined);
  accessSession.clear();
}
