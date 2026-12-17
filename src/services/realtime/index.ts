import type { Ticket } from '@/types';
import { realtimeProvider } from '../api';
import { MockRealtimeAdapter } from './mockAdapter';
import { scriptedAnswers } from '@/mocks/apiSupport';
import { ReverbAdapter } from './reverbAdapter';
import { SupabaseAdapter } from './supabaseAdapter';
import type { LocalEvent, RealtimeAdapter } from './types';

function create(): RealtimeAdapter {
  switch (realtimeProvider) {
    case 'supabase':
      return new SupabaseAdapter();
    case 'reverb':
      return new ReverbAdapter();
    case 'json':
      return new MockRealtimeAdapter({ simulate: false, script: scriptedAnswers });
    default:
      return new MockRealtimeAdapter();
  }
}

const adapter = create();

export const realtime = {
  connect: () => adapter.connect(),
  disconnect: () => adapter.disconnect(),
  onEvent: adapter.onEvent.bind(adapter),
  onStatus: adapter.onStatus.bind(adapter),
  /** Somente no modo simulado: injeta um evento como se viesse do servidor. */
  emitLocal(e: LocalEvent) {
    if (adapter instanceof MockRealtimeAdapter) adapter.emitLocal(e);
  },
  setStateReader(fn: () => Ticket[]) {
    if (adapter instanceof MockRealtimeAdapter) adapter.setStateReader(fn);
  },
};
