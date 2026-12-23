import { cn } from '@/lib/cn';
import { measure, type Milestone, type ObjectName } from '@/lib/objects';

const STEPS: Milestone[] = [10, 25, 50, 75, 100];
/** Labels keep at least this much room, as a share of the object's height. */
const GAP = 0.066;

/**
 * Marks beside an object at the heights the paint reaches at each milestone. The leader lines start at the
 * true height, and labels that would touch are moved apart.
 */
export function MilestoneRuler({ name, percent, reached, className }: { name: ObjectName; percent: number; reached?: (step: Milestone) => boolean; className?: string }) {
  const { marks } = measure(name);
  const exact = STEPS.map((s) => marks[s] ?? 1 - s / 100);
  const label = [...exact];
  for (let i = 1; i < label.length; i++) label[i] = Math.min(label[i]!, label[i - 1]! - GAP);
  return (
    <div aria-hidden className={cn('relative h-full w-[68px]', className)}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-y-0 left-0 h-full w-7 overflow-visible">
        {STEPS.map((s, i) => (
          <path key={s} d={`M0 ${exact[i]! * 100}H40L100 ${label[i]! * 100}`} fill="none" stroke="currentColor" strokeWidth={percent >= s ? 2.5 : 1.5} vectorEffect="non-scaling-stroke" className={percent >= s ? '' : 'opacity-45'} />
        ))}
      </svg>
      {STEPS.map((s, i) => {
        const done = reached ? reached(s) : percent >= s;
        return (
          <span key={s} className={cn('num absolute left-8 -translate-y-1/2 text-label leading-none transition-opacity duration-300', done ? 'font-[700]' : 'text-muted')} style={{ top: `${label[i]! * 100}%` }}>{s}%</span>
        );
      })}
    </div>
  );
}
