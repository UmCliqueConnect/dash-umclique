import { AnimatePresence, motion } from 'framer-motion';
import { format } from 'date-fns';
import { Code2, CheckCircle2, X } from 'lucide-react';
import type { Agent, BoardStatus, Ticket } from '@/types';
import { useTickets } from '@/stores/ticketsStore';
import { sendTicketAction } from '@/services/ticketsService';
import { Avatar } from '@/components/ui/Avatar';
import { Select } from '@/components/ui/Select';
import { BOARD_STATUSES, planLabel, STATUS_META } from '@/utils/constants';
import { formatPhone } from '@/utils/phone';
import { formatDuration } from '@/utils/waitTime';

const EVENT_LABEL: Record<string, string> = {
  'ticket.opened': 'Chamado aberto',
  'message.received': 'Mensagem do lead',
  'message.sent': 'Resposta da equipe',
  'status.changed': 'Status alterado',
  'agent.changed': 'Atendente alterado',
  'ticket.forwarded_dev': 'Encaminhado ao desenvolvimento',
  'ticket.closed': 'Finalizado',
  'kanban.stage_changed': 'Etapa do Kanban alterada',
};

export function TicketDetails({ ticket, agents, waitMs, onClose }: { ticket: Ticket | null; agents: Agent[]; waitMs: number; onClose: () => void }) {
  const log = useTickets((s) => s.eventLog);
  const events = ticket ? log.filter((e) => e.ticketId === ticket.id).slice(0, 15) : [];

  return (
    <AnimatePresence>
      {ticket && (
        <>
          <motion.div className="fixed inset-0 z-40 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            role="dialog"
            aria-label={`Chamado de ${ticket.lead.name}`}
            className="scroll-thin fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col overflow-y-auto border-l border-line bg-card"
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 30, stiffness: 300 }}
          >
            <header className="flex items-center justify-between border-b border-line p-5">
              <div className="flex items-center gap-3">
                <Avatar name={ticket.lead.name} color={ticket.lead.avatarColor} size={44} />
                <div>
                  <div className="font-semibold">{ticket.lead.name}</div>
                  <div className="text-sm text-muted">{formatPhone(ticket.lead.phone)}</div>
                </div>
              </div>
              <button onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-surface hover:text-fg" aria-label="Fechar"><X size={18} /></button>
            </header>

            <div className="flex flex-col gap-5 p-5">
              <dl className="grid grid-cols-2 gap-3 text-sm">
                {[
                  ['Status', STATUS_META[ticket.status].label],
                  ['Canal (número)', ticket.channel],
                  ['Plano', planLabel(ticket.plan)],
                  ['Etapa do Kanban', ticket.kanbanStage?.name ?? '—'],
                  ['Espera', ticket.waitingSince ? formatDuration(waitMs) : '—'],
                  ['Aberto em', format(new Date(ticket.openedAt), 'dd/MM HH:mm')],
                  ['Última interação', format(new Date(ticket.lastMessage.at), 'dd/MM HH:mm')],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-surface p-3">
                    <dt className="text-xs text-muted">{k}</dt>
                    <dd className="mt-0.5 font-medium">{v}</dd>
                  </div>
                ))}
              </dl>

              <div className="rounded-xl border border-line p-3 text-sm">
                <div className="mb-1 text-xs text-muted">Última mensagem · {ticket.lastMessage.from === 'lead' ? 'Lead' : 'Equipe'}</div>
                {ticket.lastMessage.text}
              </div>

              <div className="grid gap-3">
                <label className="text-xs font-medium text-muted">Atendente</label>
                <Select
                  label="Atendente"
                  value={ticket.agentId ?? ''}
                  onChange={(v) => void sendTicketAction({ type: 'agent.changed', ticketId: ticket.id, payload: { agentId: v || null } })}
                  options={[{ value: '', label: 'Sem atendente' }, ...agents.map((a) => ({ value: a.id, label: `${a.name}${a.online ? '' : ' (offline)'}` }))]}
                />
                <label className="text-xs font-medium text-muted">Mover para</label>
                <Select
                  label="Status"
                  value={ticket.status === 'finalizado' ? '' : ticket.status}
                  onChange={(v) => v && void sendTicketAction({ type: 'status.changed', ticketId: ticket.id, payload: { status: v as BoardStatus } })}
                  options={[...(ticket.status === 'finalizado' ? [{ value: '', label: 'Finalizado' }] : []), ...BOARD_STATUSES.map((s) => ({ value: s, label: STATUS_META[s].label }))]}
                />
                <p className="text-xs text-muted">As mudanças valem só para este painel. A etapa do chamado no CRM da umClique não é alterada.</p>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => void sendTicketAction({ type: 'ticket.forwarded_dev', ticketId: ticket.id, payload: {} })}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-line px-3 py-2.5 text-sm font-medium hover:bg-surface"
                >
                  <Code2 size={16} /> Encaminhar ao dev
                </button>
                <button
                  onClick={() => { void sendTicketAction({ type: 'ticket.closed', ticketId: ticket.id, payload: {} }); onClose(); }}
                  className="bg-brand-gradient inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-white"
                >
                  <CheckCircle2 size={16} /> Finalizar
                </button>
              </div>

              <div>
                <h3 className="mb-2 text-sm font-semibold">Eventos recentes</h3>
                {events.length ? (
                  <ol className="space-y-2 text-sm">
                    {events.map((e) => (
                      <li key={e.id} className="flex justify-between gap-3 border-b border-line pb-2">
                        <span>{EVENT_LABEL[e.type]}</span>
                        <span className="text-muted tabular-nums" title="Horário do servidor">{format(new Date(e.serverTime), 'HH:mm:ss')}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-sm text-muted">Nenhum evento desde a abertura do painel.</p>
                )}
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
