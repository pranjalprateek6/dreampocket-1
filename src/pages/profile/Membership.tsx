import { Check, Minus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { formatPaise } from '@shared/money';
import type { MembershipView } from '@shared/types';
import { Button } from '@/components/common/Button';
import { PageHeader, Section, Tag } from '@/components/common/Page';
import { ConfirmSheet } from '@/components/common/Sheet';
import { Resource, Skeleton } from '@/components/common/States';
import { PaintedObject } from '@/components/objects/DreamObject';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { formatDate, plural } from '@/lib/format';
import { OBJECT_TONE, OBJECTS } from '@/lib/objects';
import { account } from '@/services/customer';

export function Membership() {
  const membership = useResource<MembershipView>('/membership');
  return (
    <>
      <PageHeader title="Membership" back={{ to: '/profile', label: 'Profile' }} description="Plan changes are simulated. No card is asked for and nothing is charged." />
      <Resource resource={membership} skeleton={<Skeleton className="h-96" />}>{(view) => <Plans view={view} />}</Resource>
    </>
  );
}

function Plans({ view }: { view: MembershipView }) {
  const { plan, plans, current, history } = view;
  const [sheet, setSheet] = useState<'upgrade' | 'cancel' | 'end' | null>(null);
  const done = (message: string) => () => {
    setSheet(null);
    toast.success(message);
  };
  const upgrade = useAction(account.upgrade, done(current ? 'Plus will renew as before' : 'Welcome to DreamPocket Plus'));
  const cancel = useAction(account.cancel, done('Plus will end when this period does'));
  const end = useAction(account.endNow, done('Plus has ended. All your goals are still here.'));

  const free = plans.find((p) => p.id === 'free')!;
  const plus = plans.find((p) => p.id === 'plus')!;
  const isPlus = plan.id === 'plus';
  const goals = (n: number | null) => (n === null ? 'Unlimited' : String(n));
  const rows: [string, string | boolean, string | boolean][] = [
    ['Active goals', goals(free.maxActiveGoals), goals(plus.maxActiveGoals)],
    ['DreamCoins earned', 'Standard', `${view.coinMultiplierPercent / 100} times as many`],
    ['Auto Save and Pay', true, true],
    ['Deals and rewards', true, true],
    ['Member-only offers', false, true],
  ];
  const cell = (v: string | boolean, name: string) =>
    typeof v === 'string' ? v : v ? <Check size={22} className="text-accent-ink" aria-label={`Included in ${name}`} /> : <Minus size={22} className="text-muted" aria-label={`Not in ${name}`} />;

  return (
    <div className="grid gap-16">
      <div>
        {/* One dream or many: the picture makes the argument before the table does. */}
        <div aria-hidden className="bleed grid grid-cols-2">
          <div data-tone="sky" className="field grid h-[clamp(190px,38cqw,520px)] place-items-center overflow-hidden"><PaintedObject name="laptop" eager className="w-[min(88%,470px)]" /></div>
          <ul className="grid h-[clamp(190px,38cqw,520px)] grid-cols-4 grid-rows-3">
            {OBJECTS.filter((o) => o !== 'coins' && o !== 'tiffin').slice(0, 12).map((o) => <li key={o} data-tone={OBJECT_TONE[o]} className="field grid min-h-0 place-items-center overflow-hidden"><PaintedObject name={o} small className="h-[94%]" /></li>)}
          </ul>
        </div>
        <table className="mt-8 w-full table-fixed text-left lg:mt-10">
          <thead>
            <tr className="align-bottom">
              <th scope="col" className="w-[30%] pb-7 max-sm:w-[27%]"><span className="sr-only">Feature</span></th>
              <th scope="col" className="pb-7 pl-4 font-[400] sm:pl-8">
                <span className="firm block text-title sm:text-heading">Free</span>
                <span className="loud num mt-2 block text-figure sm:text-page">{formatPaise(free.pricePaise)}</span>
                <span className="mt-1 block text-label text-muted">per month</span>
              </th>
              <th scope="col" className="pb-7 pl-4 font-[400] sm:pl-8">
                <span className="firm block text-title sm:text-heading"><span className="max-sm:sr-only">DreamPocket </span>{plus.name.replace(/^DreamPocket /, '')}</span>
                <span className="loud num mt-2 block text-figure sm:text-page">{formatPaise(plus.pricePaise)}</span>
                <span className="mt-1 block text-label text-muted">per month</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, a, b]) => (
              <tr key={label} className="align-top">
                <th scope="row" className="border-t border-line py-4 font-[400] text-muted">{label}</th>
                <td className="border-t border-line py-4 pl-4 sm:pl-8">{cell(a, 'Free')}</td>
                <td className="border-t border-line py-4 pl-4 font-[650] sm:pl-8">{cell(b, 'Plus')}</td>
              </tr>
            ))}
            <tr>
              <td className="border-t border-line" />
              <td className="border-t border-line py-6 pl-4 align-middle sm:pl-8">{!isPlus && <Tag>Your plan</Tag>}</td>
              <td className="border-t border-line py-6 pl-4 align-middle sm:pl-8">
                {!isPlus && <Button className="max-sm:px-5!" onClick={() => setSheet('upgrade')}>Upgrade</Button>}
                {isPlus && current?.status === 'cancelled' && <Button className="max-sm:px-5!" busy={upgrade.busy} onClick={() => upgrade.run()}>Keep Plus</Button>}
                {isPlus && current?.status === 'active' && <Tag tint="good">Your plan</Tag>}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {!isPlus && plan.maxActiveGoals !== null && view.activeGoals > plan.maxActiveGoals && (
        <p className="max-w-[62ch] text-title leading-snug text-muted">You have {plural(view.activeGoals, 'active goal')}, more than Free includes, because your earlier Plus membership ended. We keep every one of them, and you can go on saving. You need Plus only to add more.</p>
      )}

      {current && (
        <Section title="Your Plus membership">
          <div>
            <p className="max-w-[62ch] text-title leading-snug text-muted">
              {current.status === 'active' ? <>Renews on {formatDate(current.currentPeriodEnd)} at the price on that day. You joined at {formatPaise(current.pricePaise)} a month.</> : <>Cancelled. You keep Plus until {formatDate(current.currentPeriodEnd)}, and your goals after that.</>}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
              {current.status === 'active' && <Button variant="secondary" size="sm" onClick={() => setSheet('cancel')}>Cancel membership</Button>}
              <Button variant="quiet" size="sm" onClick={() => setSheet('end')}>Demo: end Plus now</Button>
            </div>
          </div>
        </Section>
      )}

      {history.length > 0 && (
        <Section title="Membership history">
          <ul className="divide-y divide-line border-y border-line">
            {history.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 py-4">
                <span><span className="block font-[650]">DreamPocket Plus, {formatPaise(s.pricePaise)} a month</span><span className="text-label text-muted">{formatDate(s.startedAt)} to {formatDate(s.currentPeriodEnd)}</span></span>
                <Tag tint={s.status === 'active' ? 'good' : 'neutral'}>{{ active: 'Active', cancelled: 'Cancelled', expired: 'Ended' }[s.status]}</Tag>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <ConfirmSheet open={sheet === 'upgrade'} onClose={() => setSheet(null)} title="Upgrade to Plus?" confirmLabel="Upgrade" busy={upgrade.busy} error={upgrade.error?.message} onConfirm={() => upgrade.run()}>
        This simulates a subscription at {formatPaise(plus.pricePaise)} a month. Nothing is charged, and your demo wallet is not touched.
      </ConfirmSheet>
      <ConfirmSheet open={sheet === 'cancel'} onClose={() => setSheet(null)} title="Cancel Plus?" confirmLabel="Cancel membership" danger busy={cancel.busy} error={cancel.error?.message} onConfirm={() => cancel.run()}>
        {current && `You keep Plus until ${formatDate(current.currentPeriodEnd)}. `}Every goal you have stays active afterwards. You just cannot add more than the Free plan includes.
      </ConfirmSheet>
      <ConfirmSheet open={sheet === 'end'} onClose={() => setSheet(null)} title="End Plus now?" confirmLabel="End now" danger busy={end.busy} error={end.error?.message} onConfirm={() => end.run()}>
        This skips to the end of the paid period, so you can see what happens to your goals when Plus runs out.
      </ConfirmSheet>
    </div>
  );
}
