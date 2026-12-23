import { useId } from 'react';
import { cn } from '@/lib/cn';

/**
 * The D of DreamPocket turned on its side makes a pocket, part filled.
 * `animated` fills it once, for the splash screen.
 */
export function LogoMark({ size = 32, animated = false }: { size?: number; animated?: boolean }) {
  const clip = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="shrink-0">
      <defs>
        <clipPath id={clip}><path d="M3 9.5A4.5 4.5 0 0 1 7.500 5h25A4.500 4.500 0 0 1 37 9.500V19a17 17 0 0 1-34 0Z" /></clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <path d="M0 0h40v40H0z" fill="var(--logo-top, var(--ink))" />
        <path d="M0 19h40v21H0z" fill="var(--logo-fill, var(--accent))" style={animated ? { animation: 'fill-up 1.1s 0.15s cubic-bezier(.3,.8,.2,1) both' } : undefined} />
      </g>
    </svg>
  );
}

export function Logo({ className, size = 30 }: { className?: string; size?: number }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 text-title font-[700] leading-none tracking-[-0.03em] [font-stretch:106%]', className)}>
      <LogoMark size={size} />
      DreamPocket
    </span>
  );
}
