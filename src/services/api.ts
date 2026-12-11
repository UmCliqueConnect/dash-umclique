import axios from 'axios';

export const realtimeProvider = (import.meta.env.VITE_REALTIME_PROVIDER ?? 'mock') as 'mock' | 'supabase' | 'reverb';
export const isMockMode = realtimeProvider === 'mock';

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
