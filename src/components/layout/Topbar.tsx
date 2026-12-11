import type { ReactNode } from 'react';
import { PanelLeftOpen } from 'lucide-react';
import { useUi } from '@/stores/uiStore';
import { FullscreenButton } from './FullscreenButton';
import { ConnectionBadge } from './ConnectionBadge';

export function Topbar({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  const open = useUi((s) => s.sidebarOpen);
  const setOpen = useUi((s) => s.setSidebarOpen);
  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-4 sm:px-6">
      {!open && (
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 text-muted transition hover:bg-surface hover:text-fg" title="Mostrar menu">
          <PanelLeftOpen size={20} />
        </button>
      )}
      <div className="mr-auto">
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      {actions}
      <ConnectionBadge />
      <FullscreenButton />
    </header>
  );
}
