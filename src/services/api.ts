import axios from 'axios';

type Provider = 'mock' | 'json' | 'supabase' | 'reverb';
const DATA_KEY = 'umclique:data-source';

/**
 * Fonte dos dados. Vem do env (VITE_REALTIME_PROVIDER; vazio ou "mock" = JSON de exemplo), mas dá para trocar entre os
 * dois modos de demonstração pelo endereço, sem novo deploy (fica salvo neste navegador):
 *   ?dados=json      → leads do JSON de exemplo da API (src/mocks/api/unanswered.json)
 *   ?dados=simulado  → simulação aleatória
 *   ?dados=padrao    → volta ao que o env define
 */
function resolveProvider(): Provider {
  // Sem fonte real configurada, o padrão é o JSON de exemplo da API.
  const env = import.meta.env.VITE_REALTIME_PROVIDER as Provider | undefined;
  const fromEnv: Provider = !env || env === 'mock' ? 'json' : env;
  try {
    const param = new URLSearchParams(window.location.search).get('dados');
    if (param === 'json') localStorage.setItem(DATA_KEY, 'json');
    else if (param === 'simulado') localStorage.setItem(DATA_KEY, 'mock');
    else if (param === 'padrao') localStorage.removeItem(DATA_KEY);
    const chosen = localStorage.getItem(DATA_KEY) as Provider | null;
    if (chosen === 'json' || chosen === 'mock') return chosen;
  } catch {
    /* sem localStorage: segue o env */
  }
  return fromEnv;
}

export const realtimeProvider = resolveProvider();
/** Dados de demonstração (simulados ou JSON de exemplo): nada é pedido à API. */
export const isMockMode = realtimeProvider === 'mock' || realtimeProvider === 'json';
export const isJsonMock = realtimeProvider === 'json';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  timeout: 15_000,
});

api.interceptors.request.use((config) => {
  // TV pareada: token só de leitura da Fila TV.
  const deviceToken = localStorage.getItem('umclique:device-token');
  if (deviceToken) config.headers.set('X-Device-Token', deviceToken);
  // Sessão do login da equipe.
  try {
    const session = JSON.parse(localStorage.getItem('umclique:access-session') ?? 'null') as { token?: string } | null;
    if (session?.token) config.headers.set('Authorization', `Bearer ${session.token}`);
  } catch {
    /* sessão inválida: segue sem token */
  }
  return config;
});

// Sessão expirada ou revogada no servidor: volta para a tela de entrada.
api.interceptors.response.use(undefined, (error) => {
  const status = error?.response?.status;
  const url: string = error?.config?.url ?? '';
  if (status === 401 && !url.startsWith('/auth/') && !url.startsWith('/devices')) {
    localStorage.removeItem('umclique:access-session');
    window.dispatchEvent(new Event('umclique:access-expired'));
  }
  return Promise.reject(error);
});
