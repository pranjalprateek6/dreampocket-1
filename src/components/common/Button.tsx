import { LoaderCircle, type LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router';
import { cn } from '@/lib/cn';

/** One `primary` per view. On a coloured field it takes the field's own ink, so it always stands out. */
type Variant = 'primary' | 'secondary' | 'quiet' | 'danger';
type Size = 'md' | 'sm';

const base =
  'inline-flex items-center justify-center rounded-full font-[650] whitespace-nowrap select-none transition-[background-color,color,scale,opacity] duration-150 ease-out active:scale-[0.96] disabled:pointer-events-none disabled:opacity-40';
const variants: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover',
  secondary: 'bg-(--button) text-ink hover:bg-(--button-hover)',
  quiet: 'text-ink underline decoration-field-line hover:decoration-ink',
  danger: 'bg-danger-solid text-on-danger hover:brightness-110',
};
/* The icon side gets less padding, because an icon looks lighter than a letter. */
const sizes: Record<Size, [text: string, withIcon: string]> = {
  md: ['min-h-[54px] gap-2.5 px-7 text-body', 'min-h-[54px] gap-2.5 pl-6 pr-7 text-body'],
  sm: ['min-h-11 gap-2 px-5 text-label', 'min-h-11 gap-2 pl-4 pr-5 text-label'],
};
const iconSize: Record<Size, number> = { md: 20, sm: 18 };

interface Look {
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  wide?: boolean;
}
const look = ({ variant = 'primary', size = 'md', wide, icon }: Look, className?: string) => cn(base, variants[variant], variant === 'quiet' ? 'min-h-11 gap-2 text-label' : sizes[size][icon ? 1 : 0], wide && 'w-full', className);

export function Button({ variant, size = 'md', icon: Icon, wide, busy, className, children, disabled, ...rest }: Look & { busy?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} disabled={disabled || busy} aria-busy={busy || undefined} className={look({ variant, size, wide, icon: Icon }, className)}>
      {busy ? <LoaderCircle size={iconSize[size]} className="animate-spin" aria-hidden /> : Icon && <Icon size={iconSize[size]} aria-hidden />}
      {children}
    </button>
  );
}

export function ButtonLink({ variant, size = 'md', icon: Icon, wide, className, children, ...rest }: Look & LinkProps) {
  return (
    <Link {...rest} className={look({ variant, size, wide, icon: Icon }, className)}>
      {Icon && <Icon size={iconSize[size]} aria-hidden />}
      {children}
    </Link>
  );
}

export function IconButton({ icon: Icon, label, className, ...rest }: { icon: LucideIcon; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cn('grid size-11 shrink-0 place-items-center rounded-full text-ink transition-[background-color,scale] duration-150 hover:bg-raised active:scale-[0.96] disabled:opacity-40', className)}
    >
      <Icon size={22} aria-hidden />
    </button>
  );
}
