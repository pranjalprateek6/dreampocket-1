import { Archive, ArrowLeftRight, Check, CircleCheckBig, IndianRupee, Pause, Pencil, Play, Plus, RotateCcw } from 'lucide-react';
import { useLayoutEffect, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { GOAL_CATEGORY_LABELS } from '@shared/constants';
import { formatPaise, percentOf } from '@shared/money';
import type { Goal, GoalDetail, Overview } from '@shared/types';
import { Button, ButtonLink } from '@/components/common/Button';
import { FormError } from '@/components/common/Field';
import { CoinMark } from '@/components/common/Icons';
import { AnimatedMoney } from '@/components/common/Money';
import { BackLink, DetailRow, Section, Tag, TextLink } from '@/components/common/Page';
import { ConfirmSheet } from '@/components/common/Sheet';
import { EmptyState, Resource, Skeleton } from '@/components/common/States';
import { DreamObject } from '@/components/objects/DreamObject';
import { MilestoneRuler } from '@/components/objects/MilestoneRuler';
import { AddMoneySheet, MoveSheet, SaveSheet } from '@/components/pockets/MoneySheets';
import { Progress } from '@/components/pockets/PocketCard';
import { useShellTone } from '@/context/ShellTone';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { readCache } from '@/lib/cache';
import { cn } from '@/lib/cn';
import { formatDate, formatDue, formatNumber, formatWhen } from '@/lib/format';
import { morphArrived } from '@/lib/morph';
import { goalObject } from '@/lib/objects';
import { savings } from '@/services/customer';

type Action = 'pause' | 'resume' | 'archive' | 'restore' | 'complete';
const DONE: Record<Action, (g: Goal) => string> = {
  pause: (g) => `${g.name} is paused`,
  resume: (g) => `${g.name} is active again`,
  archive: (g) => `${g.name} is archived`,
  restore: (g) => (g.status === 'paused' ? `${g.name} is restored as paused, because your plan has no room for another active goal` : `${g.name} is restored`),
  complete: (g) => `${g.name} is complete. Well done.`,
};
/** Small actions beside a heading: no underline, because the icon already says they can be pressed. */
const tool = 'px-3 no-underline! hover:bg-surface rounded-full';
const STATUS_TAG = { active: null, paused: ['Paused', 'warn'], completed: ['Complete', 'good'], archived: ['Archived', 'neutral'] } as const;

export function PocketDetail() {
  const { id = '' } = useParams();
  const detail = useResource<GoalDetail>(`/goals/${id}`);
  // A pocket opened from a wall is already known, so its colour and object are on screen before the details load.
  const known = detail.data?.goal ?? (readCache<Overview>('/overview')?.goals ?? readCache<Goal[]>('/goals') ?? []).find((g) => g.id === id);
  if (!detail.data && known && !detail.error) {
    return (
      <div aria-busy="true" aria-label="Loading">
        <Poster goal={known} />
        <Skeleton className="mt-12 h-80" />
      </div>
    );
  }
  return (
    <Resource resource={detail} skeleton={<div className="grid gap-10 pt-6"><Skeleton className="h-[520px]" /><Skeleton className="h-80" /></div>}>
      {(data) => <Detail key={data.goal.id} data={data} />}
    </Resource>
  );
}

/** The pocket at full size: its colour runs to the edges and behind the navigation. */
function Poster({ goal, reached, children }: { goal: Goal; reached?: (percent: number) => boolean; children?: ReactNode }) {
  useShellTone(goal.tone);
  useLayoutEffect(() => {
    morphArrived();
  }, []);
  const percent = percentOf(goal.savedPaise, goal.targetPaise);
  const tag = STATUS_TAG[goal.status];
  const object = goalObject(goal.icon);
  return (
    <section data-tone={goal.tone} className="field bleed" style={{ viewTransitionName: 'pocket-field' }}>
      <title>{`${goal.name} | DreamPocket`}</title>
      <div className="mx-auto grid max-w-[1320px] items-center gap-x-10 px-5 pb-10 pt-2 sm:px-8 lg:min-h-[calc(100dvh-84px)] lg:grid-cols-[0.85fr_1.15fr] lg:px-12 lg:pb-10">
        <div className="min-w-0 lg:self-stretch lg:grid lg:grid-rows-[auto_1fr]">
          <BackLink to="/pockets" label="Pockets" className="text-ink!" />
          <div className="mt-3 lg:my-auto">
            <h1 className="loud text-page [overflow-wrap:anywhere] lg:text-[clamp(56px,6cqw,96px)]">{goal.name}</h1>
            {tag && <p className="mt-4"><Tag className="text-ink!">{tag[0]}</Tag></p>}
            {goal.description && <p className="mt-4 max-w-[42ch] text-body text-muted lg:text-title">{goal.description}</p>}
            <p className="num mt-6 lg:mt-9">
              <AnimatedMoney paise={goal.savedPaise} className="loud block text-[clamp(56px,7cqw,112px)]" />
              <span className="mt-2 block text-title text-muted">of {formatPaise(goal.targetPaise)}, <b className="font-[700] text-ink">{percent}% saved</b></span>
            </p>
            <Progress percent={percent} label={`${percent}% saved`} />
            {children}
          </div>
        </div>
        <div className="mx-auto flex w-full max-w-[min(100%,560px)] justify-center max-lg:mt-2 lg:max-w-[min(100%,calc(100dvh-60px))]">
          <span className="min-w-0 flex-1" style={{ viewTransitionName: 'pocket-object' }}><DreamObject name={object} fill={goal.savedPaise / goal.targetPaise} eager className="w-full" /></span>
          <MilestoneRuler name={object} percent={percent} reached={reached} className="h-auto! -ml-3 max-lg:w-[60px]" />
        </div>
      </div>
    </section>
  );
}

/** When the goal would fill at the recent pace, or null when there is no pace to go by. */
function estimate(data: GoalDetail): Date | null {
  const left = data.goal.targetPaise - data.goal.savedPaise;
  if (left <= 0 || data.weeklyPacePaise <= 0) return null;
  const weeks = left / data.weeklyPacePaise;
  return weeks > 520 ? null : new Date(Date.now() + weeks * 7 * 86_400_000);
}

function Detail({ data }: { data: GoalDetail }) {
  const { goal, milestones, activity, autoSave } = data;
  const navigate = useNavigate();
  const overview = useResource<Overview>('/overview');
  const goals = useResource<Goal[]>('/goals');
  const [sheet, setSheet] = useState<'save' | 'move' | 'add' | 'pause' | 'archive' | null>(null);
  const status = useAction(savings.setStatus, (result, _id, action) => {
    setSheet(null);
    toast.success(DONE[action](result.goal));
    if (action === 'archive') navigate('/pockets');
  });

  const remaining = Math.max(0, goal.targetPaise - goal.savedPaise);
  const finish = estimate(data);
  const canComplete = (goal.status === 'active' || goal.status === 'paused') && (remaining === 0 || milestones.some((m) => m.percent === 100 && m.claimedAt));
  const plan = overview.data?.plan;
  const activeCount = (goals.data ?? []).filter((g) => g.status === 'active').length;
  const resumeBlocked = plan?.maxActiveGoals != null && activeCount - 1 >= plan.maxActiveGoals;

  return (
    <>
      <Poster goal={goal} reached={(p) => milestones.some((m) => m.percent === p && m.claimedAt)}>
        <div className="mt-8 flex flex-wrap gap-3">
          {goal.status === 'archived' ? (
            <Button icon={RotateCcw} busy={status.busy} onClick={() => status.run(goal.id, 'restore')}>Restore pocket</Button>
          ) : (
            <>
              {canComplete ? (
                <Button icon={CircleCheckBig} className="max-sm:w-full" busy={status.busy} onClick={() => status.run(goal.id, 'complete')}>Mark complete</Button>
              ) : (
                goal.status === 'active' && remaining > 0 && <Button icon={Plus} className="max-sm:w-full" onClick={() => setSheet('save')}>Save to this pocket</Button>
              )}
              {goal.status === 'paused' && !canComplete && <Button icon={Play} className="max-sm:w-full" busy={status.busy} onClick={() => status.run(goal.id, 'resume')}>Resume saving</Button>}
              {goal.savedPaise > 0 && <ButtonLink to={`/pay?pocket=${goal.id}`} variant="secondary" icon={IndianRupee} className="max-sm:flex-1">Pay</ButtonLink>}
              {goal.savedPaise > 0 && <Button variant="secondary" icon={ArrowLeftRight} className="max-sm:flex-1" onClick={() => setSheet('move')}>Move</Button>}
            </>
          )}
        </div>
        {!sheet && status.error && (
          <div className="mt-5 grid max-w-md gap-2">
            <FormError message={status.error.message} />
            {status.error.code === 'PLAN_LIMIT' && <span><TextLink to="/profile/membership">See DreamPocket Plus</TextLink></span>}
          </div>
        )}
      </Poster>

      <div className="mt-14 grid gap-x-24 gap-y-16 lg:mt-20 lg:grid-cols-2">
        <div className="grid content-start gap-16">
          <Section title="Milestones">
            <ol className="divide-y divide-line border-y border-line">
              {milestones.map((m) => (
                <li key={m.percent} className="flex items-center gap-5 py-3.5">
                  <span className={cn('num firm w-[72px] shrink-0 text-heading', !m.claimedAt && 'text-muted')}>{m.percent}%</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 font-[650]">{m.claimedAt ? <><Check size={18} className="text-accent-ink" aria-hidden /> Reached {formatDate(m.claimedAt)}</> : `${formatPaise(Math.max(0, Math.ceil((goal.targetPaise * m.percent) / 100) - goal.savedPaise))} to go`}</span>
                    {m.rewardTitle && <span className="block text-label text-muted">With a voucher: {m.rewardTitle}</span>}
                  </span>
                  <span className="num flex items-center gap-2 font-[650]"><CoinMark size={20} />{formatNumber(m.coins)}</span>
                </li>
              ))}
            </ol>
          </Section>

          <Section
            title="Details"
            action={
              goal.status !== 'archived' && (
                <span className="-mx-3 flex">
                  <ButtonLink to={`/pockets/${goal.id}/edit`} variant="quiet" size="sm" icon={Pencil} className={tool}>Edit</ButtonLink>
                  {goal.status === 'active' && <Button variant="quiet" size="sm" icon={Pause} className={tool} onClick={() => setSheet('pause')}>Pause</Button>}
                  <Button variant="quiet" size="sm" icon={Archive} className={tool} onClick={() => setSheet('archive')}>Archive</Button>
                </span>
              )
            }
          >
            <dl className="divide-y divide-line border-y border-line">
              <DetailRow label="Saved">{formatPaise(goal.savedPaise)}</DetailRow>
              <DetailRow label="Remaining">{formatPaise(remaining)}</DetailRow>
              <DetailRow label="Target">{formatPaise(goal.targetPaise)}</DetailRow>
              <DetailRow label="Target date">{goal.targetDate ? formatDate(`${goal.targetDate}T12:00:00+05:30`) : 'Not set'}</DetailRow>
              {finish && goal.status === 'active' && <DetailRow label="At your recent pace">{formatPaise(data.weeklyPacePaise)} a week, full by {formatDate(finish)}</DetailRow>}
              <DetailRow label="Category">{GOAL_CATEGORY_LABELS[goal.category]}</DetailRow>
              <DetailRow label="Created">{formatDate(goal.createdAt)}</DetailRow>
              {goal.completedAt && <DetailRow label="Completed">{formatDate(goal.completedAt)}</DetailRow>}
            </dl>
          </Section>

          <Section title="Auto Save" action={<TextLink to="/pockets/auto-save">{autoSave.length ? 'Manage' : 'Set up'}</TextLink>}>
            {autoSave.length > 0 ? (
              <ul className="divide-y divide-line border-y border-line">
                {autoSave.map((r) => (
                  <li key={r.id} className="flex items-baseline justify-between gap-5 py-3.5"><span className="num"><b className="font-[650]">{formatPaise(r.amountPaise)}</b> {r.frequency}</span><span className="text-muted">{r.active ? `Next ${formatDue(r.nextRunAt)}` : 'Paused'}</span></li>
                ))}
              </ul>
            ) : (
              <p className="max-w-[46ch] text-muted">Nothing is set up for this pocket. Auto Save can fill it a little at a time.</p>
            )}
          </Section>
        </div>

        <Section title="Activity">
          {activity.length > 0 ? (
            <ul className="divide-y divide-line border-y border-line">
              {activity.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-5 py-3.5">
                  <span className="min-w-0"><span className="block truncate font-[650]">{a.description}</span><span className="block text-label text-muted">{formatWhen(a.createdAt)}</span></span>
                  <span className="num text-right">
                    <span className={cn('block font-[650]', a.deltaPaise > 0 && 'text-accent-ink')}>{a.deltaPaise > 0 ? '+' : ''}{formatPaise(a.deltaPaise)}</span>
                    <span className="block text-label text-muted">{formatPaise(a.balanceAfterPaise)}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState object={goalObject(goal.icon)} title="Nothing saved yet">Your first save will appear here.</EmptyState>
          )}
        </Section>
      </div>

      <SaveSheet open={sheet === 'save'} onClose={() => setSheet(null)} goals={[goal]} goalId={goal.id} unallocatedPaise={overview.data?.wallet.unallocatedPaise ?? 0} onAddMoney={() => setSheet('add')} />
      <AddMoneySheet open={sheet === 'add'} onClose={() => setSheet('save')} />
      <MoveSheet open={sheet === 'move'} onClose={() => setSheet(null)} goals={goals.data ?? []} from={goal} />
      <ConfirmSheet open={sheet === 'pause'} onClose={() => setSheet(null)} title={`Pause ${goal.name}?`} confirmLabel="Pause" busy={status.busy} error={status.error?.message} onConfirm={() => status.run(goal.id, 'pause')}>
        The money stays in the pocket and you can still pay from it. New savings and Auto Save stop until you resume.
        {resumeBlocked && <span className="mt-3 block text-warn">You have more active goals than the Free plan includes. If you pause this one, you will need Plus, or fewer active goals, to resume it.</span>}
      </ConfirmSheet>
      <ConfirmSheet open={sheet === 'archive'} onClose={() => setSheet(null)} title={`Archive ${goal.name}?`} confirmLabel="Archive" danger busy={status.busy} error={status.error?.message} onConfirm={() => status.run(goal.id, 'archive')}>
        {goal.savedPaise > 0 ? `${formatPaise(goal.savedPaise)} moves to your unallocated balance.` : 'This pocket is empty, so no money moves.'} The pocket and its history are kept, and you can restore it later.
      </ConfirmSheet>
    </>
  );
}
