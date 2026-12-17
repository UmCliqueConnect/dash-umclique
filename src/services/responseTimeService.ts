import { api, isMockMode } from './api';
import responseTimeExample from '@/mocks/api/response-time.json';

/** Resumo da equipe no formato de GET /public-support/response-time (campo `team`). */
export interface TeamResponseTime {
  responses_count: number;
  avg_response_seconds: number | null;
  median_response_seconds: number | null;
  within_target_count: number;
  within_target_percent: number | null;
}

export interface ResponseTime {
  checked_at: string;
  target_minutes: number;
  team: TeamResponseTime;
}

/** Hoje, do início ao fim do dia no fuso do navegador, em ISO com fuso. */
function todayPeriod() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setHours(23, 59, 59, 999);
  return { from: start.toISOString(), to: end.toISOString() };
}

/**
 * Tempo médio de resposta da equipe no dia.
 * Demonstração: devolve `src/mocks/api/response-time.json`.
 * Produção: o backend do painel consulta a API umClique (a chave fica só no servidor).
 */
export async function fetchResponseTime(targetMinutes: number): Promise<ResponseTime> {
  if (isMockMode) return structuredClone(responseTimeExample) as ResponseTime;
  const { data } = await api.get<ResponseTime>('/support/response-time', {
    params: { ...todayPeriod(), target_minutes: targetMinutes },
  });
  return data;
}
