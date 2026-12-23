import { Check, Pause, Plus } from 'lucide-react';
import { Children, type MouseEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { formatPaise, percentOf } from '@shared/money';
import type { Goal } from '@shared/types';
import { AnimatedMoney } from '@/components/common/Money';
import { DreamObject } from '@/components/objects/DreamObject';
import { cn } from '@/lib/cn';
import { morph } from '@/lib/morph';
import { goalObject, objectImage } from '@/lib/objects';

/**
 * A wall of colour, edge to edge. Each pocket is one field, and a row always fills its width,
 * so any number of pockets makes a whole wall. On phones the fields stack as bands.
 * Four to a row would leave the fifth, ninth… alone on the last one, so those walls go three to a row.
 */
export function Wall({ as: As = 'div', children, className }: { as?: 'div' | 'ul'; children: ReactNode; className?: string }) {
  const count = Children.toArray(children).length;
  return <As className={cn('bleed flex flex-wrap', count > 4 && count % 4 === 1 && 'lg:*:basis-[30%]!', className)}>{children}</As>;
}

const field = 'field group relative flex min-h-[208px] w-full overflow-hidden text-left sm:min-h-[clamp(430px,60vh,600px)] sm:w-auto sm:flex-[1_1_280px] sm:flex-col';

/** Progress for screen readers. Everyone else sees how much of the object is painted. */
export const Progress = ({ percent, label }: { percent: number; label: string }) => <span role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} />;

export function PocketCard({ goal, className }: { goal: Goal; className?: string }) {
  const navigate = useNavigate();
  const { name, savedPaise, targetPaise, status } = goal;
  const percent = percentOf(savedPaise, targetPaise);
  const to = `/pockets/${goal.id}`;
  const open = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (morph(e.currentTarget, () => navigate(to))) e.preventDefault();
  };
  return (
    <Link to={to} onClick={open} data-tone={goal.tone} className={cn(field, className)}>
      <span className="relative z-10 flex min-w-0 flex-1 flex-col p-6 sm:flex-none sm:p-8">
        <span className="flex items-center gap-2 text-title font-[650] leading-tight">
          <span className="truncate">{name}</span>
          {status === 'paused' && <Pause size={18} className="shrink-0" aria-label="Paused" />}
          {status === 'completed' && <Check size={20} className="shrink-0" aria-label="Complete" />}
        </span>
        <AnimatedMoney paise={savedPaise} className="loud mt-auto block pt-4 text-[44px] sm:mt-0 sm:pt-3 sm:text-[clamp(44px,4.4vw,64px)]" />
        <span className="num mt-1.5 flex justify-between gap-3 text-body text-muted"><span>of {formatPaise(targetPaise)}</span><span className="font-[650] text-ink max-sm:hidden">{percent}%</span></span>
        <Progress percent={percent} label={`${name}: ${percent}% saved`} />
      </span>
      <span data-object className="relative -my-2 mr-1 grid w-[210px] shrink-0 place-items-center sm:m-0 sm:mt-auto sm:w-full sm:pb-2">
        <DreamObject name={goalObject(goal.icon)} fill={savedPaise / targetPaise} className="lifts w-full sm:w-[min(100%,460px)]" />
      </span>
    </Link>
  );
}

/** Money without a purpose yet: bare plaster coins on bare wall. */
export function UnallocatedPocket({ paise, onAssign }: { paise: number; onAssign: () => void }) {
  return (
    <button type="button" onClick={onAssign} className={cn(field.replace('field ', ''), 'bg-surface sm:flex-[0.72_1_240px]')}>
      <span className="relative z-10 flex min-w-0 flex-1 flex-col p-6 sm:flex-none sm:p-8">
        <span className="text-title font-[650] leading-tight">Unallocated</span>
        <AnimatedMoney paise={paise} className="loud mt-auto block pt-4 text-[44px] sm:mt-0 sm:pt-3 sm:text-[clamp(44px,4.4vw,64px)]" />
        <span className="mt-1.5 flex items-center gap-1 whitespace-nowrap text-label font-[650] text-accent-ink sm:text-body">{paise > 0 ? <><Plus size={18} aria-hidden /> Give it a purpose</> : 'All of it has a purpose'}</span>
      </span>
      <span className="relative -my-2 mr-1 grid w-[210px] shrink-0 place-items-center sm:m-0 sm:mt-auto sm:w-full sm:pb-2">
        <img src={objectImage('coins', 'blank')} alt="" className="lifts dark-plaster w-full sm:w-[min(100%,380px)]" />
      </span>
    </button>
  );
}
