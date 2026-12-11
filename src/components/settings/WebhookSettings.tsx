import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Check, Copy, Plus, X } from 'lucide-react';
import { Toggle } from '@/components/ui/Toggle';
import { isMockMode } from '@/services/api';
import { getWebhookConfig, getWebhookRecent, MESSAGE_TYPE_LABELS, saveWebhookFilter } from '@/services/webhookService';
import type { WebhookFilter } from '@/types';
import { cn } from '@/utils/cn';

const EVENT_LABELS: Record<string, string> = {
  'message.received': 'Cliente escreveu',
  'message.sent': 'Equipe respondeu',
};

/** Recebimento do webhook split da umClique e filtro do que entra no painel. */
export function WebhookSettings() {
  const qc = useQueryClient();
  const config = useQuery({ queryKey: ['webhook-config'], queryFn: getWebhookConfig });
  const recent = useQuery({ queryKey: ['webhook-recent'], queryFn: getWebhookRecent, refetchInterval: 5000 });
  const [draft, setDraft] = useState<WebhookFilter | null>(null);
  const [newChannel, setNewChannel] = useState('');
  const [phonesText, setPhonesText] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (config.data && !draft) {
      setDraft(config.data.filter);
      setPhonesText(config.data.filter.ignoredPhones.join('\n'));
    }
  }, [config.data, draft]);

  const save = useMutation({
    mutationFn: saveWebhookFilter,
    onSuccess: (filter) => {
      setDraft(filter);
      setPhonesText(filter.ignoredPhones.join('\n'));
      qc.setQueryData(['webhook-config'], (old: typeof config.data) => (old ? { ...old, filter } : old));
    },
  });

  const channelOptions = useMemo(() => {
    const ids = new Set([...(config.data?.knownChannels ?? []), ...(draft?.channels.ids ?? [])]);
    return [...ids];
  }, [config.data, draft]);

  if (config.isLoading || !draft) return <p className="py-2 text-sm text-muted">Carregando…</p>;
  if (config.isError) return <p className="py-2 text-sm text-red-400">Não foi possível carregar a configuração do webhook.</p>;

  const set = (patch: Partial<WebhookFilter>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const phones = phonesText.split(/[\n,;]+/).map((p) => p.replace(/\D/g, '')).filter((p) => p.length >= 10);
  const next: WebhookFilter = { ...draft, ignoredPhones: phones };
  const dirty = JSON.stringify(next) !== JSON.stringify(config.data!.filter);
  const noTypes = draft.messageTypes.length === 0;
  const noEvents = !draft.events['message.received'] && !draft.events['message.sent'];
  const url = config.data!.webhookUrl;

  const toggleIn = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <div className="grid gap-6 py-2">
      {/* Endereço */}
      <div className="rounded-xl border border-line p-4">
        <h3 className="text-sm font-semibold">Endereço do webhook</h3>
        <p className="mt-1 text-xs text-muted">
          Cadastre na umClique um webhook split por canal de suporte (<code>POST /public-create-webhook-split</code>) com esta URL e o
          header <code>Authorization: Bearer &lt;WEBHOOK_SPLIT_TOKEN&gt;</code>. Acrescente <code>?channel_id=&lt;id do canal&gt;</code> para
          identificar o canal.
        </p>
        {url ? (
          <div className="mt-3 flex items-center gap-2">
            <code className="flex-1 truncate rounded-lg bg-surface px-3 py-2 text-sm">{url}?channel_id=&lt;id&gt;</code>
            <button
              onClick={() => { void navigator.clipboard?.writeText(`${url}?channel_id=`); setCopied(true); window.setTimeout(() => setCopied(false), 1500); }}
              className="rounded-lg p-2 text-muted hover:bg-surface hover:text-fg"
              aria-label="Copiar URL"
            >
              {copied ? <Check size={16} className="text-green-400" /> : <Copy size={16} />}
            </button>
          </div>
        ) : (
          <p className="mt-3 text-sm text-yellow-400">Defina PUBLIC_URL no .env.server para exibir a URL pública.</p>
        )}
        <p className={cn('mt-2 text-xs', config.data!.tokenConfigured ? 'text-green-400' : 'text-yellow-400')}>
          {config.data!.tokenConfigured ? 'Token do webhook configurado no servidor.' : isMockMode ? 'Modo demonstração: o servidor não está conectado.' : 'WEBHOOK_SPLIT_TOKEN não definido: o webhook recusa todas as chamadas.'}
        </p>
      </div>

      {/* Filtro */}
      <div className="grid gap-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">Recebimento ligado</h3>
            <p className="text-xs text-muted">Desligado, tudo é descartado (o endpoint continua respondendo para o split não ser desativado).</p>
          </div>
          <Toggle label="Recebimento ligado" checked={draft.enabled} onChange={(enabled) => set({ enabled })} />
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Eventos</legend>
          <div className="flex flex-wrap gap-2">
            {(['message.received', 'message.sent'] as const).map((ev) => (
              <Chip key={ev} on={draft.events[ev]} onClick={() => set({ events: { ...draft.events, [ev]: !draft.events[ev] } })}>
                {EVENT_LABELS[ev]}
              </Chip>
            ))}
          </div>
          {noEvents && <p className="mt-2 text-xs text-yellow-400">Nenhum evento marcado: nada será recebido.</p>}
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Canais (números de atendimento)</legend>
          <div className="mb-2 flex gap-2">
            <Chip on={draft.channels.mode === 'all'} onClick={() => set({ channels: { ...draft.channels, mode: 'all' } })}>Todos com split</Chip>
            <Chip on={draft.channels.mode === 'selected'} onClick={() => set({ channels: { ...draft.channels, mode: 'selected' } })}>Só os selecionados</Chip>
          </div>
          {draft.channels.mode === 'selected' && (
            <div className="grid gap-2 rounded-xl bg-surface/60 p-3">
              <div className="flex flex-wrap gap-2">
                {channelOptions.map((id) => (
                  <Chip key={id} on={draft.channels.ids.includes(id)} onClick={() => set({ channels: { ...draft.channels, ids: toggleIn(draft.channels.ids, id) } })}>
                    {id}
                  </Chip>
                ))}
                {!channelOptions.length && <span className="text-xs text-muted">Nenhum canal enviou eventos ainda. Adicione o id abaixo.</span>}
              </div>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const id = newChannel.trim();
                  if (id && !draft.channels.ids.includes(id)) set({ channels: { ...draft.channels, ids: [...draft.channels.ids, id] } });
                  setNewChannel('');
                }}
              >
                <input className="input flex-1" placeholder="id do canal (GET /public-channels)" value={newChannel} onChange={(e) => setNewChannel(e.target.value)} />
                <button className="input inline-flex items-center gap-1 hover:border-primary"><Plus size={14} /> Adicionar</button>
              </form>
              {draft.channels.ids.length === 0 && <p className="text-xs text-yellow-400">Nenhum canal selecionado: nada será recebido.</p>}
            </div>
          )}
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Tipos de mensagem</legend>
          <div className="flex flex-wrap gap-2">
            {config.data!.messageTypes.map((t) => (
              <Chip key={t} on={draft.messageTypes.includes(t)} onClick={() => set({ messageTypes: toggleIn(draft.messageTypes, t) })}>
                {MESSAGE_TYPE_LABELS[t] ?? t}
              </Chip>
            ))}
          </div>
          {noTypes && <p className="mt-2 text-xs text-muted">Nenhum tipo marcado = todos os tipos são aceitos.</p>}
        </fieldset>

        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">Ignorar grupos de WhatsApp</h3>
            <p className="text-xs text-muted">Mensagens de grupos não entram na fila.</p>
          </div>
          <Toggle label="Ignorar grupos" checked={draft.ignoreGroups} onChange={(ignoreGroups) => set({ ignoreGroups })} />
        </div>

        <label className="grid gap-1.5">
          <span className="text-sm font-semibold">Telefones ignorados</span>
          <span className="text-xs text-muted">Números internos ou de teste, um por linha. O 9º dígito e o 55 são considerados automaticamente.</span>
          <textarea className="input h-24 resize-y py-2 font-mono" value={phonesText} onChange={(e) => setPhonesText(e.target.value)} placeholder="5527999990000" />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">Guardar prévia da mensagem</h3>
            <p className="text-xs text-muted">Usada no card do Kanban. Desligado, nenhum conteúdo de mensagem é mantido.</p>
          </div>
          <div className="flex items-center gap-2">
            {draft.keepPreview && (
              <>
                <input type="number" min={20} max={500} className="input w-20" value={draft.previewMaxChars} onChange={(e) => set({ previewMaxChars: Number(e.target.value) || 120 })} />
                <span className="text-xs text-muted">caracteres</span>
              </>
            )}
            <Toggle label="Guardar prévia" checked={draft.keepPreview} onChange={(keepPreview) => set({ keepPreview })} />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          {save.isError && <span className="text-sm text-red-400">Não foi possível salvar.</span>}
          {save.isSuccess && !dirty && <span className="text-sm text-green-400">Filtro salvo.</span>}
          {dirty && (
            <button onClick={() => { setDraft(config.data!.filter); setPhonesText(config.data!.filter.ignoredPhones.join('\n')); }} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
              <X size={14} /> Descartar
            </button>
          )}
          <button
            disabled={!dirty || save.isPending}
            onClick={() => save.mutate(next)}
            className="bg-brand-gradient h-10 rounded-lg px-5 text-sm font-semibold text-white disabled:opacity-40"
          >
            {save.isPending ? 'Salvando…' : 'Salvar filtro'}
          </button>
        </div>
      </div>

      {/* Últimos eventos */}
      <div>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold">Últimos eventos recebidos</h3>
          {recent.data && (
            <span className="text-xs text-muted">
              {recent.data.stats.received} recebidos · {recent.data.stats.accepted} aceitos · {recent.data.stats.discarded} descartados
              {recent.data.stats.unparsed ? ` · ${recent.data.stats.unparsed} sem formato reconhecido` : ''}
            </span>
          )}
        </div>
        <p className="mb-2 text-xs text-muted">Só metadados, com o telefone mascarado. O conteúdo das mensagens não aparece aqui nem fica em log.</p>
        {recent.data?.events.length ? (
          <div className="max-h-72 overflow-auto rounded-xl border border-line">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-card text-muted">
                <tr><th className="p-2 font-medium">Hora</th><th className="font-medium">Canal</th><th className="font-medium">Evento</th><th className="font-medium">Telefone</th><th className="font-medium">Tipo</th><th className="font-medium">Resultado</th></tr>
              </thead>
              <tbody>
                {recent.data.events.map((e, i) => (
                  <tr key={i} className="border-t border-line">
                    <td className="p-2 tabular-nums">{format(new Date(e.at), 'HH:mm:ss')}</td>
                    <td>{e.channelId ?? '—'}</td>
                    <td>{EVENT_LABELS[e.event] ?? e.event}</td>
                    <td className="tabular-nums">{e.phone}</td>
                    <td>{MESSAGE_TYPE_LABELS[e.messageType] ?? e.messageType}</td>
                    <td className={e.accepted ? 'text-green-400' : 'text-muted'}>{e.accepted ? 'Aceito' : `Descartado: ${e.reason}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-muted">
            {isMockMode ? 'Modo demonstração: conecte o servidor do painel para ver os eventos reais.' : 'Nenhum evento recebido ainda.'}
          </p>
        )}
      </div>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn('inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm transition', on ? 'border-primary bg-primary/15 text-fg' : 'border-line text-muted hover:text-fg')}
    >
      {on && <Check size={14} className="text-primary" />}
      {children}
    </button>
  );
}
