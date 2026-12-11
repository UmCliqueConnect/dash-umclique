import { Emitter, normalizeEvent } from './emitter';
import type { RealtimeAdapter } from './types';

/**
 * Laravel Reverb (protocolo Pusher sobre WebSocket), sem dependências extras.
 * O backend deve transmitir no canal `VITE_REVERB_CHANNEL` o evento `ticket.event`
 * com o corpo no formato de `TicketEvent` (ver src/types).
 */
export class ReverbAdapter extends Emitter implements RealtimeAdapter {
  private ws: WebSocket | null = null;
  private retry = 0;
  private retryTimer: number | undefined;
  private closedByUser = false;

  connect() {
    this.closedByUser = false;
    const env = import.meta.env;
    const scheme = env.VITE_REVERB_SCHEME ?? 'ws';
    const url = `${scheme}://${env.VITE_REVERB_HOST}:${env.VITE_REVERB_PORT}/app/${env.VITE_REVERB_APP_KEY}?protocol=7&client=js&version=8.4.0`;
    const channel = env.VITE_REVERB_CHANNEL ?? 'support';
    this.setStatus('connecting');
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onmessage = (msg) => {
      const frame = JSON.parse(msg.data as string) as { event: string; data?: string | object };
      const data = typeof frame.data === 'string' ? safeParse(frame.data) : frame.data;
      if (frame.event === 'pusher:connection_established') {
        ws.send(JSON.stringify({ event: 'pusher:subscribe', data: { channel } }));
      } else if (frame.event === 'pusher_internal:subscription_succeeded') {
        this.retry = 0;
        this.setStatus('live');
      } else if (frame.event === 'pusher:ping') {
        ws.send(JSON.stringify({ event: 'pusher:pong', data: {} }));
      } else if (!frame.event.startsWith('pusher')) {
        const e = normalizeEvent(data);
        if (e) this.emit(e);
      }
    };
    ws.onclose = () => {
      this.setStatus('offline');
      if (!this.closedByUser) this.scheduleReconnect();
    };
    ws.onerror = () => ws.close();
  }

  disconnect() {
    this.closedByUser = true;
    window.clearTimeout(this.retryTimer);
    this.ws?.close();
  }

  private scheduleReconnect() {
    const delay = Math.min(30_000, 1000 * 2 ** this.retry++);
    this.retryTimer = window.setTimeout(() => this.connect(), delay);
  }
}

function safeParse(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
