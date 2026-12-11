import { useTickets } from '@/stores/ticketsStore';
import { cn } from '@/utils/cn';

export function ConnectionBadge({ large = false }: { large?: boolean }) {
  const status = useTickets((s) => s.connection);
  const live = status === 'live';
  const label = live ? 'Ao vivo' : status === 'connecting' ? 'Conectando…' : 'Sem conexão, reconectando…';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full font-medium',
        large ? 'px-4 py-2 text-lg' : 'px-2.5 py-1 text-xs',
        live ? 'bg-green-500/10 text-green-400' : status === 'connecting' ? 'bg-yellow-500/10 text-yellow-400' : 'bg-red-500/10 text-red-400',
      )}
      role="status"
    >
      <span className={cn('relative flex', large ? 'h-3 w-3' : 'h-2 w-2')}>
        {live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-60" />}
        <span className={cn('relative inline-flex h-full w-full rounded-full', live ? 'bg-green-400' : status === 'connecting' ? 'bg-yellow-400' : 'bg-red-500')} />
      </span>
      {label}
    </span>
  );
}
