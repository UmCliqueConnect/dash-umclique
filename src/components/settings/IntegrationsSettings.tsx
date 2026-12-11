import { useState } from 'react';
import { Copy, KeyRound, Plus, Trash2, Webhook as WebhookIcon } from 'lucide-react';
import { format } from 'date-fns';
import { useSettings } from '@/stores/settingsStore';
import { Toggle } from '@/components/ui/Toggle';
import type { TicketEventType } from '@/types';

const ALL_EVENTS: { type: TicketEventType; label: string }[] = [
  { type: 'ticket.opened', label: 'Abertura' },
  { type: 'message.received', label: 'Mensagem recebida' },
  { type: 'message.sent', label: 'Resposta da equipe' },
  { type: 'status.changed', label: 'Troca de status' },
  { type: 'agent.changed', label: 'Troca de atendente' },
  { type: 'ticket.forwarded_dev', label: 'Encaminhado ao dev' },
  { type: 'ticket.closed', label: 'Finalização' },
];

/**
 * Cadastro local de webhooks e chaves de API usados para RECEBER eventos de atendimento.
 * Quando o backend existir, troque o armazenamento por chamadas à API (mesmo formato).
 */
export function IntegrationsSettings() {
  const webhooks = useSettings((s) => s.webhooks);
  const apiKeys = useSettings((s) => s.apiKeys);
  const set = useSettings((s) => s.set);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [keyName, setKeyName] = useState('');
  const [newSecret, setNewSecret] = useState<string | null>(null);

  const addWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    try { new URL(url); } catch { return; }
    set({ webhooks: [...webhooks, { id: crypto.randomUUID(), name: name || 'Webhook', url, events: ALL_EVENTS.map((x) => x.type), active: true, createdAt: new Date().toISOString() }] });
    setName(''); setUrl('');
  };

  const addKey = () => {
    const secret = `uc_live_${crypto.randomUUID().replace(/-/g, '')}`;
    set({ apiKeys: [...apiKeys, { id: crypto.randomUUID(), name: keyName || 'Chave de API', prefix: secret.slice(0, 14), createdAt: new Date().toISOString() }] });
    setNewSecret(secret);
    setKeyName('');
  };

  return (
    <div className="grid gap-6 py-2">
      <div>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><WebhookIcon size={16} /> Webhooks</h3>
        <form onSubmit={addWebhook} className="flex flex-wrap gap-2">
          <input className="input w-40" placeholder="Nome" value={name} onChange={(e) => setName(e.target.value)} />
          <input className="input min-w-[240px] flex-1" type="url" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} required />
          <button className="bg-brand-gradient inline-flex h-10 items-center gap-1 rounded-lg px-4 text-sm font-semibold text-white"><Plus size={16} /> Adicionar</button>
        </form>
        <ul className="mt-3 grid gap-2">
          {webhooks.map((w) => (
            <li key={w.id} className="rounded-xl border border-line p-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{w.name}</div>
                  <div className="truncate text-xs text-muted">{w.url}</div>
                </div>
                <Toggle checked={w.active} label="Ativo" onChange={(active) => set({ webhooks: webhooks.map((x) => (x.id === w.id ? { ...x, active } : x)) })} />
                <button onClick={() => set({ webhooks: webhooks.filter((x) => x.id !== w.id) })} className="rounded-lg p-2 text-muted hover:bg-surface hover:text-red-400" aria-label="Remover"><Trash2 size={16} /></button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ALL_EVENTS.map((ev) => {
                  const on = w.events.includes(ev.type);
                  return (
                    <button key={ev.type} type="button"
                      onClick={() => set({ webhooks: webhooks.map((x) => (x.id === w.id ? { ...x, events: on ? x.events.filter((t) => t !== ev.type) : [...x.events, ev.type] } : x)) })}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${on ? 'bg-primary/20 text-primary' : 'bg-surface text-muted'}`}>
                      {ev.label}
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
          {!webhooks.length && <li className="text-sm text-muted">Nenhum webhook cadastrado.</li>}
        </ul>
      </div>

      <div>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold"><KeyRound size={16} /> Chaves de API</h3>
        <div className="flex flex-wrap gap-2">
          <input className="input min-w-[200px] flex-1" placeholder="Nome da chave" value={keyName} onChange={(e) => setKeyName(e.target.value)} />
          <button onClick={addKey} className="bg-brand-gradient inline-flex h-10 items-center gap-1 rounded-lg px-4 text-sm font-semibold text-white"><Plus size={16} /> Gerar chave</button>
        </div>
        {newSecret && (
          <div className="mt-3 rounded-xl border border-primary/50 bg-primary/10 p-3 text-sm">
            Copie agora: a chave completa não será exibida de novo.
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 truncate rounded bg-surface px-2 py-1">{newSecret}</code>
              <button onClick={() => void navigator.clipboard?.writeText(newSecret)} className="rounded-lg p-2 hover:bg-surface" aria-label="Copiar"><Copy size={16} /></button>
            </div>
          </div>
        )}
        <ul className="mt-3 grid gap-2">
          {apiKeys.map((k) => (
            <li key={k.id} className="flex items-center gap-3 rounded-xl border border-line p-3 text-sm">
              <div className="flex-1">
                <div className="font-medium">{k.name}</div>
                <div className="text-xs text-muted">{k.prefix}•••• · criada em {format(new Date(k.createdAt), 'dd/MM/yyyy')}</div>
              </div>
              <button onClick={() => set({ apiKeys: apiKeys.filter((x) => x.id !== k.id) })} className="rounded-lg p-2 text-muted hover:bg-surface hover:text-red-400" aria-label="Revogar"><Trash2 size={16} /></button>
            </li>
          ))}
          {!apiKeys.length && <li className="text-sm text-muted">Nenhuma chave criada.</li>}
        </ul>
      </div>
    </div>
  );
}
