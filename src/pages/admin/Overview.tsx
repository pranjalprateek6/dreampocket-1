import { RotateCcw } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { GOAL_CATEGORY_LABELS } from '@shared/constants';
import { formatPaise } from '@shared/money';
import type { AdminOverview } from '@shared/types';
import { DayBars } from '@/components/admin/DayBars';
import { Button } from '@/components/common/Button';
import { PageHeader, Section, TextLink } from '@/components/common/Page';
import { ConfirmSheet } from '@/components/common/Sheet';
import { Resource, Skeleton } from '@/components/common/States';
import { useAdminAction } from '@/hooks/useAdminAction';
import { useResource } from '@/hooks/useResource';
import { formatNumber, formatWhen, plural } from '@/lib/format';
import { admin } from '@/services/admin';

export function AdminHome() {
  const overview = useResource<AdminOverview>('/admin/overview');
  const [confirming, setConfirming] = useState(false);
  const reset = useAdminAction(admin.resetDemo, () => {
    setConfirming(false);
    toast.success('The demo account is back to its sample data');
  });
  return (
    <>
      <PageHeader title="Overview" description="Every figure here is simulated." action={<Button variant="secondary" icon={RotateCcw} onClick={() => setConfirming(true)}>Reset demo account</Button>} />
      <Resource resource={overview} skeleton={<div className="grid gap-4"><Skeleton className="h-36" /><Skeleton className="h-64" /></div>}>{(data) => <Figures data={data} />}</Resource>
      <ConfirmSheet open={confirming} onClose={() => setConfirming(false)} title="Reset the demo account?" confirmLabel="Reset" danger busy={reset.busy} error={reset.error?.message} onConfirm={() => reset.run()}>
        This restores the shared demo customer to ₹10,000, three pockets and 750 DreamCoins, and removes everything done since. Other accounts are not touched.
      </ConfirmSheet>
    </>
  );
}

const Figure = ({ label, value, note }: { label: string; value: string; note?: ReactNode }) => (
  <div>
    <dt className="text-muted">{label}</dt>
    <dd className="num loud mt-2.5 text-figure">{value}</dd>
    {note && <dd className="mt-2 text-label text-muted">{note}</dd>}
  </div>
);

function Figures({ data }: { data: AdminOverview }) {
  const most = Math.max(1, ...data.categories.map((c) => c.savedPaise));
  return (
    <div className="grid gap-16">
      <dl className="grid grid-cols-2 gap-x-8 gap-y-9 border-y border-line py-8 max-lg:*:first:col-span-2 lg:grid-cols-[1.35fr_1fr_1fr_1.1fr_1.1fr]">
        <Figure label="In demo wallets" value={formatPaise(data.walletPaise)} note={`${formatPaise(data.savedPaise)} of it in pockets`} />
        <Figure label="Customers" value={formatNumber(data.users)} note={plural(data.plusMembers, 'Plus member')} />
        <Figure label="Active goals" value={formatNumber(data.activeGoals)} />
        <Figure label="Cashback waiting" value={formatPaise(data.pendingCashbackPaise)} note={<TextLink to="/admin/cashback">Review cashback</TextLink>} />
        <Figure label="DreamCoins held" value={formatNumber(data.coinsOutstanding)} />
      </dl>

      <div className="grid gap-x-16 gap-y-12 md:grid-cols-2">
        <DayBars title="Saved into pockets, last 30 days" data={data.daily.map((d) => ({ day: d.day, paise: d.savedPaise }))} />
        <DayBars title="Spent from pockets, last 30 days" data={data.daily.map((d) => ({ day: d.day, paise: d.spentPaise }))} />
      </div>

      <div className="grid gap-x-16 gap-y-14 lg:grid-cols-2">
        <Section title="Savings by category">
            {data.categories.length === 0 ? <p className="text-muted">No goals yet.</p> : (
              <ul className="grid gap-6">
                {data.categories.map((c) => (
                  <li key={c.category}>
                    <span className="flex justify-between gap-4 "><span>{GOAL_CATEGORY_LABELS[c.category]} <span className="text-muted">({plural(c.goals, 'goal')})</span></span><span className="num font-[650]">{formatPaise(c.savedPaise)}</span></span>
                    <span aria-hidden className="mt-2.5 block h-2.5 rounded-full bg-accent-bar" style={{ width: `${Math.max(0.5, (c.savedPaise * 100) / most)}%` }} />
                  </li>
                ))}
              </ul>
            )}
        </Section>
        <Section title="Recent admin changes">
            {data.audit.length === 0 ? <p className="text-muted">Changes made by administrators are recorded here.</p> : (
              <ul className="divide-y divide-line border-y border-line">
                {data.audit.map((a) => (
                  <li key={a.id} className="flex items-baseline justify-between gap-4 py-3.5">
                    <span className="min-w-0"><span className="font-[650]">{a.adminName ?? 'A former administrator'}</span> <span className="text-muted">{describe(a)}</span></span>
                    <span className="shrink-0 text-label text-muted">{formatWhen(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
        </Section>
      </div>
    </div>
  );
}

const PAST: Record<string, string> = { pause: 'paused', resume: 'resumed', archive: 'archived', restore: 'restored', complete: 'completed' };
function describe({ action, entity, entityId }: AdminOverview['audit'][number]): string {
  const readable = entityId && !/^[0-9a-f-]{36}$/.test(entityId) ? ` “${entityId.replace(/[-_]/g, ' ')}”` : '';
  if (action === 'granted Plus') return 'gave a user Plus';
  if (action === 'ended Plus') return 'ended a user’s Plus';
  if (action === 'adjusted coins') return 'adjusted a user’s DreamCoins';
  if (action === 'reset') return 'reset the demo account';
  return `${PAST[action] ?? action} ${/^[aeiou]/.test(entity) ? 'an' : 'a'} ${entity}${readable}`;
}
