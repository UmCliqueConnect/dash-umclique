import type { Plan, QueueOrder } from '@/types';
import { PLAN_PRICES } from './constants';

/** Teste ou sem plano pesa 1 por minuto; os demais, o preço de tabela ÷ 100. */
const NO_PLAN_PRICE = 100;

/** Pontos = minutos de espera × (preço do plano ÷ 100). */
export function queuePoints(minutes: number, plan: Plan | null): number {
  return (minutes * (plan ? PLAN_PRICES[plan] ?? NO_PLAN_PRICE : NO_PLAN_PRICE)) / 100;
}

/** Na tela só aparece a parte inteira, sem arredondar: 133,5 → 133. */
export const formatPoints = (points: number) => String(Math.trunc(points));

export interface QueueEntry {
  t: { id: string; waitingSince: string | null; openedAt: string };
  points: number;
}

/**
 * Ordem da fila:
 *  1. quem aguarda resposta: mais pontos primeiro (empate: mais antigo) ou, com `order`
 *     em 'wait', só do mais antigo ao mais recente;
 *  2. quem não aguarda resposta, pela abertura.
 */
export function compareQueue(a: QueueEntry, b: QueueEntry, order: QueueOrder = 'points'): number {
  if (!a.t.waitingSince !== !b.t.waitingSince) return a.t.waitingSince ? -1 : 1;
  if (order === 'points' && a.t.waitingSince && a.points !== b.points) return b.points - a.points;
  const since = (e: QueueEntry) => Date.parse(e.t.waitingSince ?? e.t.openedAt);
  return since(a) - since(b) || a.t.id.localeCompare(b.t.id);
}

/**
 * Quem ultrapassou alguém entre duas ordens da fila. Subir porque outro lead saiu
 * (respondido ou filtrado) não conta, nem entrar na fila agora.
 */
export function findOvertakes(previous: string[], next: string[]): string[] {
  const before = new Map(previous.map((id, i) => [id, i]));
  return next.filter((id, i) => {
    const old = before.get(id);
    return old !== undefined && next.slice(i + 1).some((other) => (before.get(other) ?? Infinity) < old);
  });
}
