import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/cn';

export function BackLink({ to, label, className }: { to: string; label: string; className?: string }) {
  return (
    <Link to={to} className={cn('-ml-1 inline-flex min-h-11 w-fit items-center gap-2 rounded-full pl-1 pr-3 text-label font-[650] text-muted transition-colors duration-150 hover:text-ink', className)}>
      <ArrowLeft size={18} aria-hidden /> {label}
    </Link>
  );
}

/** Title block for a screen. Also sets the browser tab title. */
export function PageHeader({ title, description, back, action, className }: { title: string; description?: ReactNode; back?: { to: string; label: string }; action?: ReactNode; className?: string }) {
  return (
    <header className={cn('mb-10 lg:mb-14', !back && 'pt-3 lg:pt-6', className)}>
      <title>{`${title} | DreamPocket`}</title>
      {back && <BackLink {...back} className="mb-3" />}
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <div>
          <h1 className="loud text-page">{title}</h1>
          {description && <p className="mt-4 max-w-[52ch] text-body text-muted lg:text-title lg:leading-snug">{description}</p>}
        </div>
        {action}
      </div>
    </header>
  );
}

export function Section({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-5 flex min-h-11 flex-wrap items-center justify-between gap-x-6 has-[>a]:flex-nowrap">
        <h2 className="firm min-w-0 text-heading">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export const TextLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="relative shrink-0 rounded text-label font-[650] text-ink underline decoration-field-line after:absolute after:-inset-x-2 after:-inset-y-3 hover:decoration-ink">{children}</Link>
);

export const Panel = ({ className, children }: { className?: string; children: ReactNode }) => <div className={cn('rounded-[28px] bg-surface p-6 sm:p-8', className)}>{children}</div>;

type Tint = 'neutral' | 'good' | 'warn' | 'bad';
const tints: Record<Tint, string> = { neutral: 'text-muted', good: 'text-accent-ink', warn: 'text-warn', bad: 'text-danger' };
export const Tag = ({ tint = 'neutral', children, className }: { tint?: Tint; children: ReactNode; className?: string }) => (
  <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-raised px-3 py-1 text-caption font-[650] leading-5', tints[tint], className)}>{children}</span>
);

/** A label and its value. Used inside a <dl>. */
export function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-3.5">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="num text-right font-[650] [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}
