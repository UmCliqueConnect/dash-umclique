import { api, isMockMode } from './api';

/**
 * Relógio do servidor. A espera é sempre calculada com `serverNow()`,
 * nunca com o relógio do aparelho (que pode estar errado na TV).
 */
let offsetMs = 0;

export function serverNow(): number {
  return Date.now() + offsetMs;
}

export function adjustFromServerTime(serverIso: string, roundTripMs = 0): void {
  offsetMs = new Date(serverIso).getTime() + roundTripMs / 2 - Date.now();
}

/** Sincroniza com `GET /time` → `{ serverTime: ISO }`. */
export async function syncServerClock(): Promise<void> {
  if (isMockMode) return; // no modo simulado o "servidor" é o próprio navegador
  const started = Date.now();
  const { data } = await api.get<{ serverTime: string }>('/time');
  adjustFromServerTime(data.serverTime, Date.now() - started);
}
