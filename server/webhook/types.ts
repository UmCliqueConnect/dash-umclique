/** Mensagem normalizada extraída do payload bruto do webhook split (Meta ou Uazapi). */
export type MessageDirection = 'received' | 'sent';

export interface NormalizedMessage {
  /** message.received = cliente escreveu · message.sent = equipe respondeu */
  event: 'message.received' | 'message.sent';
  provider: 'meta' | 'uazapi';
  /** id do canal na umClique (vem do split: ?channel_id= na target_url ou header X-Channel-Id) */
  channelId: string | null;
  /** Telefone do cliente, só dígitos (E.164 sem +). */
  phone: string;
  contactName: string | null;
  messageId: string;
  /** Tipo da mensagem no provedor: text, image, audio, video, document, sticker, reaction... */
  messageType: string;
  isGroup: boolean;
  /** Horário do evento informado pelo provedor (ISO). */
  occurredAt: string;
  /** Texto da mensagem (só para gerar a prévia; nunca é logado nem persistido inteiro). */
  text: string | null;
}

/** Evento que sai do filtro: só metadados + prévia opcional. */
export interface AcceptedEvent {
  id: string;
  event: NormalizedMessage['event'];
  provider: NormalizedMessage['provider'];
  channelId: string | null;
  phone: string;
  contactName: string | null;
  messageType: string;
  occurredAt: string;
  receivedAt: string;
  preview: string | null;
}
