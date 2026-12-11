import { describe, expect, it } from 'vitest';
import type { DaySchedule, Ticket, TicketEvent } from '@/types';
import { applyEvent } from './applyEvent';
import { computeWaitMs, priorityFor, waitMinutes } from './waitTime';
import { maskPhone, formatPhone } from './phone';

const at = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(2026, 11, 9, h, m).toISOString(); // quarta-feira
};
const allDay: DaySchedule[] = Array.from({ length: 7 }, () => ({ enabled: true, start: '00:00', end: '23:59' }));
const count = { mode: 'count' as const, schedule: allDay };

const base: Ticket = {
  id: 't1', lead: { name: 'Ana', phone: '27999993886', avatarColor: '#000' },
  agentId: null, channel: 'Suporte 01', plan: 'Intermediário', kanbanStage: null, status: 'em_atendimento',
  openedAt: at('08:00'), closedAt: null, waitingSince: null,
  lastMessage: { from: 'team', text: 'oi', at: at('08:00') },
};

let seq = 0;
const ev = (type: TicketEvent['type'], time: string, payload: object = { text: 'x' }) =>
  ({ id: String(seq++), type, ticketId: 't1', serverTime: at(time), payload }) as TicketEvent;

describe('contador da fila (exemplo do documento)', () => {
  it('segue 9h → 9h08 → 9h15 → 9h20 → 9h40 → 9h50', () => {
    let s: Record<string, Ticket> = { t1: base };
    s = applyEvent(s, ev('message.received', '09:00'));
    s = applyEvent(s, ev('message.received', '09:08'));
    expect(waitMinutes(computeWaitMs(s.t1.waitingSince, Date.parse(at('09:15')), count))).toBe(15);
    expect(s.t1.status).toBe('aguardando_equipe');

    s = applyEvent(s, ev('message.sent', '09:20'));
    expect(s.t1.waitingSince).toBeNull();
    expect(s.t1.status).not.toBe('aguardando_equipe');

    s = applyEvent(s, ev('message.received', '09:40'));
    expect(waitMinutes(computeWaitMs(s.t1.waitingSince, Date.parse(at('09:50')), count))).toBe(10);
  });

  it('pausa fora do expediente', () => {
    const schedule: DaySchedule[] = Array.from({ length: 7 }, () => ({ enabled: true, start: '08:00', end: '18:00' }));
    const since = new Date(2026, 11, 9, 17, 50).toISOString();
    const now = new Date(2026, 11, 10, 8, 5).getTime();
    expect(waitMinutes(computeWaitMs(since, now, { mode: 'pause', schedule }))).toBe(15);
  });
});

describe('termômetro e telefone', () => {
  it('classifica pelos limites padrão', () => {
    const t = { attention: 5, high: 15, critical: 30 };
    expect(priorityFor(4, t)).toBe('normal');
    expect(priorityFor(5, t)).toBe('atencao');
    expect(priorityFor(15, t)).toBe('alta');
    expect(priorityFor(30, t)).toBe('critica');
  });
  it('mascara o telefone na TV', () => {
    expect(maskPhone('27999993886')).toBe('(27) 9••••-3886');
    expect(formatPhone('27999993886')).toBe('(27) 99999-3886');
  });
});
