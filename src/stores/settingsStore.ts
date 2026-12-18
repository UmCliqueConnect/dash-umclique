import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ApiKey, BusinessHoursMode, DaySchedule, QueueFilters, QueueOrder, Thresholds, Webhook } from '@/types';

export interface SettingsState {
  theme: 'dark' | 'light';
  hideMenuOnTv: boolean;
  showQueueFilters: boolean;
  showKanbanFilters: boolean;
  queuePageIntervalSec: number;
  queueRowsPerPage: number;
  queueOrder: QueueOrder;
  showQueuePoints: boolean;
  thresholds: Thresholds;
  defaultQueueFilters: QueueFilters;
  /** Filtros escolhidos na própria tela da Fila (null = usa os filtros padrão). */
  queueFilters: QueueFilters | null;
  schedule: DaySchedule[];
  businessHoursMode: BusinessHoursMode;
  soundEnabled: boolean;
  webhooks: Webhook[];
  apiKeys: ApiKey[];
  set: (patch: Partial<Omit<SettingsState, 'set' | 'reset'>>) => void;
  reset: () => void;
}

const weekday: DaySchedule = { enabled: true, start: '08:00', end: '19:00' };

export const DEFAULT_SETTINGS = {
  theme: 'dark' as const,
  hideMenuOnTv: true,
  showQueueFilters: false,
  showKanbanFilters: true,
  queuePageIntervalSec: 15,
  queueRowsPerPage: 4,
  queueOrder: 'points' as QueueOrder,
  showQueuePoints: true,
  thresholds: { attention: 15, high: 20, critical: 30 },
  defaultQueueFilters: { agentId: 'all', channel: 'all', plan: 'all', status: 'aguardando_equipe' } as QueueFilters,
  queueFilters: null as QueueFilters | null,
  schedule: [
    { enabled: false, start: '08:00', end: '12:00' },
    weekday, weekday, weekday, weekday, weekday,
    { enabled: true, start: '08:00', end: '12:00' },
  ],
  businessHoursMode: 'count' as BusinessHoursMode,
  soundEnabled: true,
  webhooks: [] as Webhook[],
  apiKeys: [] as ApiKey[],
};

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (patch) => set(patch),
      reset: () => set({ ...DEFAULT_SETTINGS, webhooks: [], apiKeys: [] }),
    }),
    {
      name: 'umclique:settings',
      version: 2,
      // v2: novos padrões da Fila (filtros ocultos, termômetro 15/20/30, expediente 8h às 19h)
      // aplicados também a quem já tinha configurações salvas.
      migrate: (persisted, version) => {
        const s = (persisted ?? {}) as Partial<SettingsState>;
        if (version < 2) {
          return {
            ...s,
            showQueueFilters: DEFAULT_SETTINGS.showQueueFilters,
            thresholds: DEFAULT_SETTINGS.thresholds,
            schedule: DEFAULT_SETTINGS.schedule,
          } as SettingsState;
        }
        return s as SettingsState;
      },
    },
  ),
);
