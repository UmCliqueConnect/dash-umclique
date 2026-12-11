import { describe, expect, it } from 'vitest';
import { parseSplitPayload } from './parsers';
import { applyFilter, DEFAULT_FILTER, sanitizeFilter, samePhone, type WebhookFilter } from './filter';

const now = new Date('2026-12-11T12:00:00Z');

const metaInbound = {
  object: 'whatsapp_business_account',
  entry: [{ id: 'WABA', changes: [{ field: 'messages', value: {
    messaging_product: 'whatsapp',
    metadata: { phone_number_id: '123' },
    contacts: [{ wa_id: '5527999993886', profile: { name: 'Ana' } }],
    messages: [{ from: '5527999993886', id: 'wamid.IN1', timestamp: '1796990400', type: 'text', text: { body: 'Oi, meu WhatsApp desconectou' } }],
  } }] }],
};
const metaStatuses = {
  object: 'whatsapp_business_account',
  entry: [{ id: 'WABA', changes: [{ field: 'messages', value: {
    statuses: [
      { id: 'wamid.OUT1', status: 'sent', timestamp: '1796990500', recipient_id: '5527999993886' },
      { id: 'wamid.OUT1', status: 'delivered', timestamp: '1796990501', recipient_id: '5527999993886' },
      { id: 'wamid.OUT1', status: 'read', timestamp: '1796990502', recipient_id: '5527999993886' },
    ],
  } }] }],
};
const uazapiIn = { EventType: 'messages', message: { id: 'U1', chatid: '5527999993886@s.whatsapp.net', sender: '5527999993886@s.whatsapp.net', senderName: 'Ana', fromMe: false, isGroup: false, messageType: 'Conversation', text: 'Olá', messageTimestamp: 1796990400000 } };
const uazapiOut = { EventType: 'messages', message: { id: 'U2', chatid: '5527999993886@s.whatsapp.net', fromMe: true, isGroup: false, messageType: 'ExtendedTextMessage', text: 'Já verifico', messageTimestamp: 1796990500000 } };
const uazapiGroup = { EventType: 'messages', message: { id: 'U3', chatid: '1203630@g.us', sender: '5527999993886@s.whatsapp.net', fromMe: false, isGroup: true, messageType: 'Conversation', text: 'oi grupo' } };

describe('leitura do payload do split', () => {
  it('Meta: mensagem do cliente vira message.received', () => {
    const [m] = parseSplitPayload(metaInbound, 'ch1', now);
    expect(m).toMatchObject({ event: 'message.received', provider: 'meta', channelId: 'ch1', phone: '5527999993886', contactName: 'Ana', messageType: 'text' });
    expect(m.occurredAt).toBe(new Date(1796990400 * 1000).toISOString());
  });
  it('Meta: só status "sent" vira message.sent (delivered/read são ignorados)', () => {
    const list = parseSplitPayload(metaStatuses, 'ch1', now);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ event: 'message.sent', phone: '5527999993886' });
  });
  it('Uazapi: fromMe define a direção e o tipo é normalizado', () => {
    expect(parseSplitPayload(uazapiIn, 'ch2', now)[0]).toMatchObject({ event: 'message.received', provider: 'uazapi', messageType: 'text', contactName: 'Ana' });
    expect(parseSplitPayload(uazapiOut, 'ch2', now)[0]).toMatchObject({ event: 'message.sent', phone: '5527999993886', messageType: 'text' });
    expect(parseSplitPayload(uazapiGroup, 'ch2', now)[0].isGroup).toBe(true);
  });
  it('formato desconhecido não quebra', () => {
    expect(parseSplitPayload({ foo: 1 }, null, now)).toEqual([]);
    expect(parseSplitPayload(null, null, now)).toEqual([]);
  });
});

describe('filtro', () => {
  const inbound = () => parseSplitPayload(metaInbound, 'ch1', now)[0];
  const f = (patch: Partial<WebhookFilter>): WebhookFilter => ({ ...DEFAULT_FILTER, ...patch });

  it('aceita por padrão e corta a prévia', () => {
    const d = applyFilter(inbound(), f({ previewMaxChars: 20 }), now);
    expect(d.accepted).toBe(true);
    if (d.accepted) expect(d.event.preview).toBe('Oi, meu WhatsApp de…');
  });
  it('sem prévia não guarda conteúdo', () => {
    const d = applyFilter(inbound(), f({ keepPreview: false }), now);
    expect(d.accepted && d.event.preview).toBe(null);
  });
  it('descarta por evento, canal, grupo, tipo e telefone', () => {
    expect(applyFilter(inbound(), f({ enabled: false }), now).accepted).toBe(false);
    expect(applyFilter(inbound(), f({ events: { 'message.received': false, 'message.sent': true } }), now).accepted).toBe(false);
    expect(applyFilter(inbound(), f({ channels: { mode: 'selected', ids: ['outro'] } }), now).accepted).toBe(false);
    expect(applyFilter(inbound(), f({ channels: { mode: 'selected', ids: ['ch1'] } }), now).accepted).toBe(true);
    expect(applyFilter(parseSplitPayload(uazapiGroup, 'ch2', now)[0], f({}), now).accepted).toBe(false);
    expect(applyFilter(inbound(), f({ messageTypes: ['image'] }), now).accepted).toBe(false);
    // telefone cadastrado sem o 9º dígito também é reconhecido
    expect(applyFilter(inbound(), f({ ignoredPhones: ['552799993886'] }), now).accepted).toBe(false);
  });
  it('samePhone ignora 55 e o 9º dígito', () => {
    expect(samePhone('27999993886', '5527999993886')).toBe(true);
    expect(samePhone('552799993886', '5527999993886')).toBe(true);
    expect(samePhone('5527999993886', '5527999993887')).toBe(false);
  });
  it('sanitizeFilter limpa entradas inválidas', () => {
    const s = sanitizeFilter({ enabled: 'x', messageTypes: ['text', 'virus'], ignoredPhones: ['(27) 99999-3886', '12'], previewMaxChars: 9999 });
    expect(s.enabled).toBe(true);
    expect(s.messageTypes).toEqual(['text']);
    expect(s.ignoredPhones).toEqual(['27999993886']);
    expect(s.previewMaxChars).toBe(500);
  });
});
