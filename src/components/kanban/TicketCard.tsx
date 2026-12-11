import { memo } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { format } from 'date-fns';
import { Clock, MessageSquare, Phone, UserRound } from 'lucide-react';
import type { Agent, Priority, Ticket } from '@/types';
import { Avatar } from '@/components/ui/Avatar';
import { formatPhone } from '@/utils/phone';
import { planLabel, PRIORITY_META } from '@/utils/constants';
import { formatDuration } from '@/utils/waitTime';
import { cn } from '@/utils/cn';

interface Props {
  ticket: Ticket;
  agent?: Agent;
  waitMs: number;
  priority: Priority;
  onOpen?: (id: string) => void;
  overlay?: boolean;
}

export const TicketCardView = memo(function TicketCardView({ ticket, agent, waitMs, priority, overlay }: Props) {
  const waiting = ticket.status === 'aguardando_equipe';
  const p = PRIORITY_META[priority];
  return (
    <div className={cn('rounded-xl border border-line bg-card p-3.5 text-left transition', overlay ? 'rotate-2 shadow-2xl ring-2 ring-primary' : 'hover:border-primary/60')}>
      <div className="flex items-start gap-3">
        <Avatar name={ticket.lead.name} color={ticket.lead.avatarColor} size={38} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{ticket.lead.name}</div>
          <div className="text-sm text-muted tabular-nums">{formatPhone(ticket.lead.phone)}</div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-medium">
        <span className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-0.5 text-fg/80" title="Número de atendimento">
          <Phone size={11} />{ticket.channel}
        </span>
        <span className="rounded-md bg-primary/15 px-2 py-0.5 text-primary">{planLabel(ticket.plan)}</span>
        <span className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-0.5 text-fg/80">
          <UserRound size={11} />{agent?.name.split(' ')[0] ?? 'Sem atendente'}
        </span>
      </div>

      <p className="mt-3 line-clamp-2 flex gap-1.5 text-sm text-muted">
        <MessageSquare size={14} className="mt-0.5 shrink-0" />
        <span><span className="font-medium text-fg/80">{ticket.lastMessage.from === 'lead' ? 'Lead' : 'Equipe'}:</span> {ticket.lastMessage.text}</span>
      </p>

      <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-xs">
        {waiting ? (
          <span className="inline-flex items-center gap-1 font-semibold" style={{ color: p.color }}>
            <Clock size={13} /> {formatDuration(waitMs)} · {p.label}
          </span>
        ) : (
          <span className="text-muted">Sem espera</span>
        )}
        <span className="text-muted" title="Última interação">{format(new Date(ticket.lastMessage.at), 'HH:mm')}</span>
      </div>
    </div>
  );
});

export function TicketCard(props: Props) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: props.ticket.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={cn('cursor-grab touch-none active:cursor-grabbing', isDragging && 'opacity-30')}
      onClick={() => props.onOpen?.(props.ticket.id)}
      {...listeners}
      {...attributes}
    >
      <TicketCardView {...props} />
    </div>
  );
}
