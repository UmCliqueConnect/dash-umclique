import { describe, expect, it } from 'vitest';
import type { Plan } from '@/types';
import { compareQueue, findOvertakes, formatPoints, queuePoints } from './queuePriority';

const entry = (id: string, plan: Plan | null, minutes: number) => ({
  t: { id, waitingSince: new Date(1e12 - minutes * 60_000).toISOString(), openedAt: new Date(0).toISOString() },
  points: queuePoints(minutes, plan),
});

describe('prioridade da fila', () => {
  it('calcula os pontos por plano e mostra só a parte inteira', () => {
    const at15 = ([null, 'Básico', 'Intermediário', 'Avançado', 'Ilimitado'] as const).map((p) => formatPoints(queuePoints(15, p)));
    expect(at15).toEqual(['15', '17', '35', '53', '133']);
  });

  it('ordena por pontos ou só pela espera', () => {
    const list = [entry('Heitor', null, 20), entry('Rafael', 'Avançado', 27), entry('Gabriela', 'Ilimitado', 19),
      entry('Lucas', 'Intermediário', 39), entry('Mariana', 'Ilimitado', 52)];
    expect(list.sort(compareQueue).map((e) => e.t.id)).toEqual(['Mariana', 'Gabriela', 'Rafael', 'Lucas', 'Heitor']);
    expect(list.sort((a, b) => compareQueue(a, b, 'wait')).map((e) => e.t.id)).toEqual(['Mariana', 'Lucas', 'Rafael', 'Heitor', 'Gabriela']);
  });

  it('identifica só quem ultrapassou alguém', () => {
    expect(findOvertakes(['a', 'b', 'c'], ['a', 'c', 'b'])).toEqual(['c']);
    expect(findOvertakes(['a', 'b', 'c'], ['b', 'c'])).toEqual([]); // "a" foi respondido
    expect(findOvertakes(['a', 'b'], ['novo', 'a', 'b'])).toEqual([]);
  });

  it('a espera compensa o plano: Básico passa o Avançado de 3 min depois de 9 min', () => {
    const first = (min: number) => [entry('a', 'Avançado', 3), entry('b', 'Básico', min)].sort(compareQueue)[0].t.id;
    expect(first(8)).toBe('a');
    expect(first(10)).toBe('b');
  });
});
