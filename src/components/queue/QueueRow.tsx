import { memo } from 'react';
import { Phone } from 'lucide-react';
import type { Priority, Ticket } from '@/types';
import { formatPlanPrice, PRIORITY_META, STATUS_META } from '@/utils/constants';
import { maskPhone } from '@/utils/phone';
import { cn } from '@/utils/cn';

/** Colunas: posição · lead · canal (número) · etapa do kanban · atendente · plano · espera */
export const QUEUE_GRID = 'grid grid-cols-[0.5fr_2.6fr_1.5fr_1.6fr_1.4fr_1.4fr_1.9fr] items-center';

/**
 * Linha da fila para leitura a distância. Todas as fontes são proporcionais
 * à altura da linha, então 4 chamados por tela ficam grandes em Full HD e em 4K.
 */
export const QueueRow = memo(function QueueRow({ position, ticket, agentName, minutes, priority, height }: {
  position: number;
  ticket: Ticket;
  agentName: string;
  minutes: number;
  priority: Priority;
  height: number;
}) {
  const h = height;
  const px = (f: number) => Math.round(h * f);
  const p = PRIORITY_META[priority];
  const waiting = !!ticket.waitingSince;
  const critical = waiting && priority === 'critica';
  const accent = waiting ? p.color : STATUS_META[ticket.status].color;

  return (
    <div
      className={cn(QUEUE_GRID, 'h-full rounded-[2vh] border border-line bg-card', critical && 'animate-critical')}
      style={{ borderLeft: `${px(0.06)}px solid ${accent}`, gap: px(0.12), paddingInline: px(0.14) }}
    >
      <span className="font-extrabold tabular-nums text-muted" style={{ fontSize: px(0.34) }}>{position}</span>

      <div className="min-w-0">
        <div className="flex min-w-0 items-center leading-tight" style={{ gap: px(0.06) }}>
          <span className="truncate font-extrabold" style={{ fontSize: px(0.27) }}>{ticket.lead.name}</span>
          {ticket.archived && (
            <span className="shrink-0 rounded-[0.8vh] bg-line font-bold uppercase text-muted" style={{ fontSize: px(0.11), padding: `${px(0.02)}px ${px(0.05)}px` }}>
              Arquivada
            </span>
          )}
        </div>
        <div className="truncate tabular-nums text-muted" style={{ fontSize: px(0.15), marginTop: px(0.03) }}>{maskPhone(ticket.lead.phone)}</div>
      </div>

      <div className="flex min-w-0 items-center font-semibold" style={{ fontSize: px(0.17), gap: px(0.05) }}>
        <Phone className="shrink-0 text-primary" style={{ width: px(0.16), height: px(0.16) }} />
        <span className="truncate">{ticket.channel}</span>
      </div>

      <div className="flex min-w-0 items-center font-semibold" style={{ fontSize: px(0.16), gap: px(0.06) }}>
        {ticket.kanbanStage ? (
          <>
            <span className="shrink-0 rounded-full" style={{ width: px(0.09), height: px(0.09), background: ticket.kanbanStage.color ?? 'var(--muted)' }} />
            <span className="truncate">{ticket.kanbanStage.name}</span>
          </>
        ) : (
          <span className="text-muted">—</span>
        )}
      </div>

      <div className="truncate text-fg/85" style={{ fontSize: px(0.16) }}>{agentName}</div>

      <div className="min-w-0 leading-tight">
        {ticket.plan ? (
          <>
            <div className="truncate font-bold text-primary" style={{ fontSize: px(0.17) }}>{ticket.plan}</div>
            <div className="truncate font-semibold text-fg/80" style={{ fontSize: px(0.14) }}>{formatPlanPrice(ticket.plan)}/mês</div>
          </>
        ) : (
          <div className="truncate font-semibold text-muted" style={{ fontSize: px(0.16) }}>Sem plano</div>
        )}
      </div>

      {waiting ? (
        <div className="flex items-center justify-end" style={{ color: p.color, gap: px(0.08) }}>
          <span className="whitespace-nowrap">
            <span className="font-extrabold leading-none tabular-nums" style={{ fontSize: px(0.5) }}>{minutes}</span>
            <span className="font-bold" style={{ fontSize: px(0.15), marginLeft: px(0.03) }}>min</span>
          </span>
          <span className="rounded-[1vh] text-center font-extrabold uppercase" style={{ background: `${p.color}26`, fontSize: px(0.12), padding: `${px(0.04)}px ${px(0.07)}px` }}>
            {p.label}
          </span>
        </div>
      ) : (
        <div className="text-right font-bold" style={{ color: accent, fontSize: px(0.16) }}>{STATUS_META[ticket.status].short}</div>
      )}
    </div>
  );
});
