import { Maximize, Minimize } from 'lucide-react';
import { useFullscreen } from '@/hooks/useFullscreen';
import { cn } from '@/utils/cn';

/** Botão padrão de tela cheia (só ícone), usado em todas as telas. */
export function FullscreenButton({ className }: { className?: string }) {
  const fs = useFullscreen();
  return (
    <button
      onClick={fs.toggle}
      className={cn('rounded-lg p-2 text-muted transition hover:bg-surface hover:text-fg', className)}
      title={fs.active ? 'Sair da tela cheia' : 'Tela cheia'}
      aria-label={fs.active ? 'Sair da tela cheia' : 'Tela cheia'}
    >
      {fs.active ? <Minimize size={18} /> : <Maximize size={18} />}
    </button>
  );
}
