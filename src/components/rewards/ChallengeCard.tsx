import { Check, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { formatPaise } from '@shared/money';
import type { ChallengeView } from '@shared/types';
import { Button, ButtonLink } from '@/components/common/Button';
import { CoinMark } from '@/components/common/Icons';
import { ProgressBar } from '@/components/common/Money';
import { Tag } from '@/components/common/Page';
import { useAction } from '@/hooks/useAction';
import { formatDate, formatNumber } from '@/lib/format';
import { rewards } from '@/services/customer';

function progressText(c: ChallengeView): string {
  const { progress, currentPaise } = c.enrolment!;
  switch (c.kind) {
    case 'daily_amount': return `${progress} of ${c.target} days. ${currentPaise! >= c.amountPaise ? 'Done for today.' : `${formatPaise(c.amountPaise - currentPaise!)} to go today.`}`;
    case 'weekly_amount': return `${progress} of ${c.target} weeks. ${currentPaise! >= c.amountPaise ? 'Done for this week.' : `${formatPaise(c.amountPaise - currentPaise!)} to go this week.`}`;
    case 'streak': return `${progress} of ${c.target} days in a row`;
    case 'goal_percent': return `Your best pocket is at ${progress}%`;
    case 'goal_complete': return `${progress} of ${c.target} goals completed`;
    case 'total_saved': return `${formatPaise(progress)} of ${formatPaise(c.target)} saved`;
  }
}

/** One challenge as a row: what to do, how far along, and what it pays. */
export function ChallengeCard({ challenge: c, isPlus }: { challenge: ChallengeView; isPlus: boolean }) {
  const join = useAction(rewards.joinChallenge, ({ completed }) => {
    if (completed.length) toast.success(`Challenge complete. You earned ${completed[0].coins} DreamCoins.`);
    else toast.success(`You joined “${c.title}”`);
  });
  const e = c.enrolment;
  const live = e?.status === 'active';
  const done = e?.status === 'completed';
  const percent = done ? 100 : e ? Math.min(100, Math.floor((e.progress * 100) / c.target)) : 0;
  return (
    <article className="grid gap-4">
      <div className="flex items-start justify-between gap-5">
        <div className="min-w-0">
          <h3 className="firm text-title">{c.title}</h3>
          <p className="mt-1 text-muted">{c.description}</p>
        </div>
        {c.plusOnly && <Tag>Plus</Tag>}
        {done && <Tag tint="good"><Check size={15} aria-hidden /> Complete</Tag>}
        {e?.status === 'expired' && <Tag tint="warn">Ended</Tag>}
      </div>
      {live && (
        <div>
          <ProgressBar percent={percent} label={`${c.title}: ${percent}%`} />
          <p className="num mt-2.5 text-label font-[650]">{progressText(c)}</p>
        </div>
      )}
      <div className="flex min-h-11 items-center justify-between gap-4">
        <p className="flex items-center gap-2 text-label">
          <CoinMark size={22} /><span className="num text-body font-[650]">{formatNumber(c.rewardCoins)}</span>
          <span className="text-muted">{live ? `Ends ${formatDate(e.deadline)}` : done && e.completedAt ? `Finished ${formatDate(e.completedAt)}` : `${c.durationDays} days`}</span>
        </p>
        {!live && !done &&
          (c.plusOnly && !isPlus ? (
            <ButtonLink size="sm" variant="secondary" icon={Lock} to="/profile/membership">See Plus</ButtonLink>
          ) : (
            <Button size="sm" variant="secondary" busy={join.busy} onClick={() => join.run(c.id)}>{e ? 'Try again' : 'Join'}</Button>
          ))}
      </div>
      {join.error && <p role="alert" className="text-label text-danger">{join.error.message}</p>}
    </article>
  );
}
