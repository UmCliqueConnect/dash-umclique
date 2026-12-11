import { cn } from '@/utils/cn';

export function Avatar({ name, color, size = 36, className }: { name: string; color: string; size?: number; className?: string }) {
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white', className)}
      style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(135deg, ${color}, ${color}AA)` }}
      aria-hidden
    >
      {initials}
    </span>
  );
}
