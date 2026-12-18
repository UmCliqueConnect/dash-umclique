import { useState } from 'react';
import { Bell, Monitor, ListOrdered, Plug, Tv, Volume2 } from 'lucide-react';
import { Topbar } from '@/components/layout/Topbar';
import { Section, Row } from '@/components/settings/Section';
import { IntegrationsSettings } from '@/components/settings/IntegrationsSettings';
import { DevicesSettings } from '@/components/settings/DevicesSettings';
import { Toggle } from '@/components/ui/Toggle';
import { Select } from '@/components/ui/Select';
import { useSettings } from '@/stores/settingsStore';
import { useTickets } from '@/stores/ticketsStore';
import { playCriticalAlert } from '@/hooks/useAlertSound';
import { BOARD_STATUSES, PLANS, planLabel, PRIORITY_META, STATUS_META, WEEKDAY_LABELS } from '@/utils/constants';
import type { QueueFilters, QueueOrder, Thresholds } from '@/types';

const NAV = [
  { id: 'exibicao', label: 'Exibição' },
  { id: 'fila', label: 'Fila' },
  { id: 'alertas', label: 'Alertas' },
  { id: 'integracoes', label: 'Integrações' },
  { id: 'dispositivos', label: 'Dispositivos' },
];

export default function Configuracoes() {
  const s = useSettings();
  const agents = useTickets((st) => st.agents);
  const channels = useTickets((st) => st.channels);

  const setFilter = (k: keyof QueueFilters) => (v: string) => s.set({ defaultQueueFilters: { ...s.defaultQueueFilters, [k]: v }, queueFilters: null });

  return (
    <>
      <Topbar title="Configurações" subtitle="Ajustes gerais da Central de Suporte" />
      <div className="flex flex-col gap-6 p-4 sm:p-6">
        <nav className="flex flex-wrap gap-2">
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} className="rounded-lg border border-line px-3 py-1.5 text-sm text-muted transition hover:border-primary hover:text-fg">{n.label}</a>
          ))}
        </nav>

        <Section id="exibicao" icon={Monitor} title="Exibição" description="Aparência e comportamento das telas.">
          <Row label="Tema" hint="Escuro é o padrão.">
            <Select label="Tema" value={s.theme} onChange={(v) => s.set({ theme: v as 'dark' | 'light' })} options={[{ value: 'dark', label: 'Escuro' }, { value: 'light', label: 'Claro' }]} />
          </Row>
          <Row label="Menu oculto ao abrir na TV" hint="A Fila de atendimento abre sem o menu lateral, que volta ao sair dela.">
            <Toggle label="Menu oculto na TV" checked={s.hideMenuOnTv} onChange={(v) => s.set({ hideMenuOnTv: v })} />
          </Row>
          <Row label="Mostrar filtros na Fila de atendimento" hint="Desligado, a fila usa os filtros padrão definidos em Fila, com a tela mais limpa.">
            <Toggle label="Filtros na Fila" checked={s.showQueueFilters} onChange={(v) => s.set({ showQueueFilters: v })} />
          </Row>
          <Row label="Mostrar busca e filtros no Atendimento" hint="Desligado, o Kanban mostra todos os chamados, com maior espera primeiro.">
            <Toggle label="Filtros no Atendimento" checked={s.showKanbanFilters} onChange={(v) => s.set({ showKanbanFilters: v })} />
          </Row>
          <Row label="Chamados por tela na Fila" hint="Quantos chamados aparecem de cada vez na TV. Padrão: 4.">
            <input type="number" min={2} max={10} className="input w-24" value={s.queueRowsPerPage} onChange={(e) => s.set({ queueRowsPerPage: Math.min(10, Math.max(2, Number(e.target.value) || 4)) })} />
            <span className="text-sm text-muted">chamados</span>
          </Row>
          <Row label="Troca de páginas da fila" hint="Intervalo quando há mais chamados do que linhas.">
            <input type="number" min={5} max={120} className="input w-24" value={s.queuePageIntervalSec} onChange={(e) => s.set({ queuePageIntervalSec: Math.min(120, Math.max(5, Number(e.target.value) || 15)) })} />
            <span className="text-sm text-muted">segundos</span>
          </Row>
        </Section>

        <Section id="fila" icon={ListOrdered} title="Fila" description="Ordem dos leads, termômetro de atendimento, filtros padrão e horário comercial.">
          <Row label="Ordem da fila" hint="Por pontos: minutos de espera × peso do plano. Por espera: quem aguarda há mais tempo vem primeiro, sem olhar o plano.">
            <Select label="Ordem da fila" value={s.queueOrder} onChange={(v) => s.set({ queueOrder: v as QueueOrder })} options={[{ value: 'points', label: 'Pontos (espera e plano)' }, { value: 'wait', label: 'Só tempo de espera' }]} />
          </Row>
          <Row label="Mostrar pontos na Fila" hint="Desligado, a linha mostra só os minutos. A ordem da fila não muda.">
            <Toggle label="Pontos na Fila" checked={s.showQueuePoints} onChange={(v) => s.set({ showQueuePoints: v })} />
          </Row>
          <Row label="Limites do termômetro" hint="Em minutos de espera. Padrão: 15, 20 e 30.">
            {([['attention', 'atencao'], ['high', 'alta'], ['critical', 'critica']] as const).map(([k, p]) => (
              <label key={k} className="flex items-center gap-2 text-sm">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: PRIORITY_META[p].color }} />
                {PRIORITY_META[p].label} a partir de
                <ThresholdInput value={s.thresholds[k]} onCommit={(v) => {
                  const t: Thresholds = { ...s.thresholds, [k]: v };
                  if (t.attention < t.high && t.high < t.critical) { s.set({ thresholds: t }); return true; }
                  return false;
                }} />
              </label>
            ))}
          </Row>
          <Row label="Filtros padrão da fila">
            <Select label="Status" value={s.defaultQueueFilters.status} onChange={setFilter('status')} options={[{ value: 'all', label: 'Todos os status' }, ...BOARD_STATUSES.map((x) => ({ value: x, label: STATUS_META[x].label }))]} />
            <Select label="Atendente" value={s.defaultQueueFilters.agentId} onChange={setFilter('agentId')} options={[{ value: 'all', label: 'Todos os atendentes' }, ...agents.map((a) => ({ value: a.id, label: a.name }))]} />
            <Select label="Canal" value={s.defaultQueueFilters.channel} onChange={setFilter('channel')} options={[{ value: 'all', label: 'Todos os canais' }, ...channels.map((c) => ({ value: c, label: c }))]} />
            <Select label="Plano" value={s.defaultQueueFilters.plan} onChange={setFilter('plan')} options={[{ value: 'all', label: 'Todos os planos' }, ...PLANS.map((p) => ({ value: p, label: planLabel(p) }))]} />
          </Row>
          <Row label="Fora do expediente" hint="Como a espera é contada fora do horário comercial.">
            <Select label="Regra" value={s.businessHoursMode} onChange={(v) => s.set({ businessHoursMode: v as 'pause' | 'count' })} options={[{ value: 'count', label: 'Contar normalmente' }, { value: 'pause', label: 'Pausar a contagem' }]} />
          </Row>
          <div className="py-4">
            <div className="mb-3 text-sm font-medium">Horário comercial</div>
            <div className="grid gap-2">
              {s.schedule.map((d, i) => {
                const update = (patch: Partial<typeof d>) => s.set({ schedule: s.schedule.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
                return (
                  <div key={i} className="flex flex-wrap items-center gap-3 rounded-xl bg-surface/60 px-3 py-2">
                    <Toggle label={WEEKDAY_LABELS[i]} checked={d.enabled} onChange={(enabled) => update({ enabled })} />
                    <span className="w-20 text-sm font-medium">{WEEKDAY_LABELS[i]}</span>
                    {d.enabled ? (
                      <>
                        <input type="time" className="input" value={d.start} onChange={(e) => update({ start: e.target.value })} />
                        <span className="text-sm text-muted">às</span>
                        <input type="time" className="input" value={d.end} onChange={(e) => update({ end: e.target.value })} />
                      </>
                    ) : (
                      <span className="text-sm text-muted">Fechado</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </Section>

        <Section id="alertas" icon={Bell} title="Alertas" description="Aviso sonoro quando um chamado se torna crítico.">
          <Row label="Alerta sonoro para chamados críticos" hint="Ligado por padrão.">
            <Toggle label="Alerta sonoro" checked={s.soundEnabled} onChange={(v) => s.set({ soundEnabled: v })} />
            <button onClick={playCriticalAlert} className="input inline-flex items-center gap-2 hover:border-primary"><Volume2 size={16} /> Testar som</button>
          </Row>
        </Section>

        <Section id="integracoes" icon={Plug} title="Integrações" description="Webhooks e chaves de API usados para receber os eventos de atendimento.">
          <IntegrationsSettings />
        </Section>

        <Section id="dispositivos" icon={Tv} title="Dispositivos" description="TVs pareadas com acesso só de leitura à Fila TV.">
          <DevicesSettings />
        </Section>

        <div className="flex justify-end">
          <button onClick={() => confirm('Restaurar todas as configurações padrão?') && s.reset()} className="text-sm text-muted underline hover:text-fg">Restaurar padrões</button>
        </div>
      </div>
    </>
  );
}

/** Edita livremente e valida ao sair do campo (Atenção < Alta < Crítica). */
function ThresholdInput({ value, onCommit }: { value: number; onCommit: (v: number) => boolean }) {
  const [draft, setDraft] = useState(String(value));
  const [invalid, setInvalid] = useState(false);
  const commit = () => {
    const n = Math.round(Number(draft));
    const ok = n >= 1 && onCommit(n);
    setInvalid(!ok);
    if (!ok) window.setTimeout(() => { setDraft(String(value)); setInvalid(false); }, 1200);
  };
  return (
    <input
      type="number" min={1}
      className={`input w-20 ${invalid ? 'border-red-500' : ''}`}
      value={draft}
      title="Os limites precisam ser crescentes: Atenção < Alta < Crítica"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );
}
