import type { WebhookFilter, WebhookRecentEntry } from '@/types';
import { api, isMockMode } from './api';

export const MESSAGE_TYPE_LABELS: Record<string, string> = {
  text: 'Texto',
  image: 'Imagem',
  audio: 'Áudio',
  video: 'Vídeo',
  document: 'Documento',
  sticker: 'Figurinha',
  location: 'Localização',
  contacts: 'Contato',
  interactive: 'Botões/listas',
  button: 'Resposta de botão',
  reaction: 'Reação',
};

export const DEFAULT_WEBHOOK_FILTER: WebhookFilter = {
  enabled: true,
  channels: { mode: 'all', ids: [] },
  events: { 'message.received': true, 'message.sent': true },
  ignoreGroups: true,
  messageTypes: Object.keys(MESSAGE_TYPE_LABELS).filter((t) => t !== 'reaction'),
  ignoredPhones: [],
  keepPreview: true,
  previewMaxChars: 120,
};

export interface WebhookConfig {
  filter: WebhookFilter;
  messageTypes: string[];
  webhookUrl: string | null;
  tokenConfigured: boolean;
  knownChannels: string[];
}

export interface WebhookRecent {
  stats: { received: number; accepted: number; discarded: number; unparsed: number; since: string };
  events: WebhookRecentEntry[];
}

const MOCK_KEY = 'umclique:mock-webhook-filter';

/** GET /api/webhook-filter */
export async function getWebhookConfig(): Promise<WebhookConfig> {
  if (isMockMode) {
    let filter = DEFAULT_WEBHOOK_FILTER;
    try {
      filter = { ...DEFAULT_WEBHOOK_FILTER, ...(JSON.parse(localStorage.getItem(MOCK_KEY) ?? '{}') as Partial<WebhookFilter>) };
    } catch {
      /* usa o padrão */
    }
    return {
      filter,
      messageTypes: Object.keys(MESSAGE_TYPE_LABELS),
      webhookUrl: `${window.location.origin}/webhooks/split`,
      tokenConfigured: false,
      knownChannels: ['Suporte 01', 'Suporte 02', 'Suporte VIP', 'Financeiro'],
    };
  }
  return (await api.get<WebhookConfig>('/webhook-filter')).data;
}

/** PUT /api/webhook-filter */
export async function saveWebhookFilter(filter: WebhookFilter): Promise<WebhookFilter> {
  if (isMockMode) {
    localStorage.setItem(MOCK_KEY, JSON.stringify(filter));
    return filter;
  }
  return (await api.put<{ filter: WebhookFilter }>('/webhook-filter', filter)).data.filter;
}

/** GET /api/webhook-filter/recent */
export async function getWebhookRecent(): Promise<WebhookRecent> {
  if (isMockMode) return { stats: { received: 0, accepted: 0, discarded: 0, unparsed: 0, since: new Date().toISOString() }, events: [] };
  return (await api.get<WebhookRecent>('/webhook-filter/recent')).data;
}
