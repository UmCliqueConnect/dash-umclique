import logoOnDark from '@/assets/umclique-logo-dark-bg.png';
import logoOnLight from '@/assets/umclique-logo-light-bg.png';
import symbol from '@/assets/umclique-simbolo.png';
import { useSettings } from '@/stores/settingsStore';
import { cn } from '@/utils/cn';

/** Símbolo oficial (laranja), igual nos dois temas. */
export function LogoMark({ className }: { className?: string }) {
  return <img src={symbol} alt="" aria-hidden className={cn('shrink-0 object-contain', className)} />;
}

const SIZES = {
  md: 'h-8',
  xl: 'h-12',
  /** Escala com a altura da tela (Full HD e 4K). */
  tv: 'h-[6.5vh]',
};

/** Logotipo oficial por extenso: texto branco no tema escuro, texto escuro no tema claro. */
export function Logo({ size = 'md' }: { size?: keyof typeof SIZES }) {
  const theme = useSettings((s) => s.theme);
  return <img src={theme === 'light' ? logoOnLight : logoOnDark} alt="umClique" className={cn('w-auto shrink-0', SIZES[size])} />;
}
