import { NavLink } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Columns3, LayoutDashboard, LogOut, Moon, MonitorPlay, PanelLeftClose, Settings, Sun } from 'lucide-react';
import { leave } from '@/services/accessService';
import { useUi } from '@/stores/uiStore';
import { useSettings } from '@/stores/settingsStore';
import { cn } from '@/utils/cn';
import { Logo } from './Logo';

export const NAV_ITEMS = [
  { to: '/visao-geral', label: 'Visão geral', icon: LayoutDashboard },
  { to: '/atendimento', label: 'Atendimento', icon: Columns3 },
  { to: '/fila', label: 'Fila de atendimento', icon: MonitorPlay },
  { to: '/configuracoes', label: 'Configurações', icon: Settings },
];

export function Sidebar() {
  const open = useUi((s) => s.sidebarOpen);
  const setOpen = useUi((s) => s.setSidebarOpen);
  const theme = useSettings((s) => s.theme);
  const setSettings = useSettings((s) => s.set);

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-20 bg-black/50 lg:hidden"
        />
      )}
      {open && (
        <motion.aside
          key="sidebar"
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 264, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="relative z-30 flex h-full shrink-0 flex-col overflow-hidden border-r border-line bg-sidebar max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:shadow-2xl"
        >
          <div className="flex w-[264px] items-center justify-between border-b border-line px-5 py-5">
            <Logo />
            <button
              onClick={() => setOpen(false)}
              className="rounded-lg p-1.5 text-muted transition hover:bg-surface hover:text-fg"
              title="Ocultar menu"
            >
              <PanelLeftClose size={18} />
            </button>
          </div>

          <nav className="flex w-[264px] flex-1 flex-col gap-1 px-3 py-5">
            <div className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted">Menu principal</div>
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => window.innerWidth < 1024 && setOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition-colors',
                    isActive ? 'bg-active text-primary' : 'text-fg/90 hover:bg-surface',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={19} className={isActive ? 'text-primary' : 'text-fg/80'} />
                    {label}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="flex w-[264px] items-center justify-center gap-2 border-t border-line py-4">
            <button
              onClick={() => setSettings({ theme: theme === 'dark' ? 'light' : 'dark' })}
              className="rounded-lg p-2 text-muted transition hover:bg-surface hover:text-fg"
              title={theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
            >
              {theme === 'dark' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <button
              onClick={() => void leave().then(() => window.dispatchEvent(new Event('umclique:access-expired')))}
              className="rounded-lg p-2 text-muted transition hover:bg-surface hover:text-fg"
              title="Sair"
              aria-label="Sair"
            >
              <LogOut size={18} />
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
