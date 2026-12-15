import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ApiKey, BusinessHoursMode, DaySchedule, QueueFilters, Thresholds, Webhook } from '@/types';

export interface SettingsState {
  theme: 'dark' | 'light';
  hideMenuOnTv: boolean;
  showQueueFilters: boolean;
  showKanbanFilters: boolean;
  queuePageIntervalSec: number;
  queueRowsPerPage: number;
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

const weekday: DaySchedule = { enabled: true, start: '08:00', end: '18:00' };

export const DEFAULT_SETTINGS = {
  theme: 'dark' as const,
  hideMenuOnTv: true,
  showQueueFilters: true,
  showKanbanFilters: true,
  queuePageIntervalSec: 15,
  queueRowsPerPage: 4,
  thresholds: { attention: 5, high: 15, critical: 30 },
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
    { name: 'umclique:settings', version: 1 },
  ),
);
