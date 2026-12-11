import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { Emitter, normalizeEvent } from './emitter';
import type { RealtimeAdapter } from './types';

/**
 * Supabase Realtime. Escuta inserts na tabela `support_events`
 * e também broadcasts `ticket_event` no canal configurado.
 */
export class SupabaseAdapter extends Emitter implements RealtimeAdapter {
  private client: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;

  async connect() {
    this.setStatus('connecting');
    const { createClient } = await import('@supabase/supabase-js');
    this.client ??= createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
    const name = import.meta.env.VITE_SUPABASE_CHANNEL ?? 'support-events';
    this.channel = this.client
      .channel(name)
      .on('broadcast', { event: 'ticket_event' }, ({ payload }) => {
        const e = normalizeEvent(payload);
        if (e) this.emit(e);
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_events' }, ({ new: row }) => {
        const e = normalizeEvent(row);
        if (e) this.emit(e);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') this.setStatus('live');
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') this.setStatus('offline');
      });
  }

  disconnect() {
    if (this.channel) void this.client?.removeChannel(this.channel);
  }
}
