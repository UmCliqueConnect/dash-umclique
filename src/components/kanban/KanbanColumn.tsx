import { useDroppable } from '@dnd-kit/core';
import { AnimatePresence, motion } from 'framer-motion';
import type { ReactElement } from 'react';
import type { BoardStatus } from '@/types';
import { STATUS_META } from '@/utils/constants';
import { cn } from '@/utils/cn';

export function KanbanColumn({ status, count, children }: { status: BoardStatus; count: number; children: ReactElement[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const meta = STATUS_META[status];
  return (
    <section
      ref={setNodeRef}
      className={cn('flex min-h-[200px] min-w-[300px] flex-1 flex-col rounded-2xl border bg-sidebar/60 transition-colors', isOver ? 'border-primary bg-active/40' : 'border-line')}
    >
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: meta.color }} />
          {meta.label}
        </h2>
        <motion.span key={count} initial={{ scale: 1.3 }} animate={{ scale: 1 }} className="rounded-full px-2.5 py-0.5 text-sm font-bold tabular-nums" style={{ background: `${meta.color}22`, color: meta.color }}>
          {count}
        </motion.span>
      </header>
      <div className="scroll-thin flex flex-1 flex-col gap-3 overflow-y-auto p-3">
        <AnimatePresence initial={false}>
          {children.map((child, i) => (
            <motion.div key={child.key ?? i} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.18 }}>
              {child}
            </motion.div>
          ))}
        </AnimatePresence>
        {!children.length && <p className="py-8 text-center text-sm text-muted">Nenhum chamado</p>}
      </div>
    </section>
  );
}
