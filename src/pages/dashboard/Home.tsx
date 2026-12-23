import { CalendarClock, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { formatPaise } from '@shared/money';
import type { Overview, Transaction } from '@shared/types';
import { Button, ButtonLink } from '@/components/common/Button';
import { AnimatedMoney } from '@/components/common/Money';
import { Section, TextLink } from '@/components/common/Page';
import { EmptyState, Resource, Skeleton } from '@/components/common/States';
import { TransactionRow } from '@/components/common/TransactionRow';
import { OfferCard } from '@/components/deals/OfferCard';
import { PaintedObject } from '@/components/objects/DreamObject';
import { TransactionSheet } from '@/components/payments/TransactionSheet';
import { AddMoneySheet, SaveSheet } from '@/components/pockets/MoneySheets';
import { PocketCard, UnallocatedPocket, Wall } from '@/components/pockets/PocketCard';
import { ChallengeCard } from '@/components/rewards/ChallengeCard';
import { useUser } from '@/context/AuthContext';
import { useData } from '@/context/DataContext';
import { useResource } from '@/hooks/useResource';
import { cn } from '@/lib/cn';
import { formatDue, formatNumber, plural } from '@/lib/format';
import { wallTones } from '@/lib/objects';

function greeting(): string {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }).format(new Date()));
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

export function Home() {
  const overview = useResource<Overview>('/overview');
  const user = useUser();
  return (
    <>
      <title>Home | DreamPocket</title>
      <h1 className="pt-4 text-title font-[650] lg:pt-6">{greeting()}, {user.fullName.split(' ')[0]}</h1>
      <Resource resource={overview} skeleton={<div className="mt-5 grid gap-8"><Skeleton className="h-52" /><Skeleton className="h-[430px]" /><Skeleton className="h-72" /></div>}>
        {(data) => <Dashboard data={data} />}
      </Resource>
    </>
  );
}

function Balance({ data, onAddMoney }: { data: Overview; onAddMoney: () => void }) {
  const { wallet, autoSave } = data;
  const inPockets = wallet.balancePaise - wallet.unallocatedPaise;
  return (
    <section aria-label="Wallet" className="pb-9 pt-7 lg:pb-12 lg:pt-8">
      <h2 className="flex flex-wrap items-center gap-3 text-body text-muted">
        Total wallet balance
        <span className="rounded-full bg-raised px-3 py-1 text-caption font-[650] leading-5 text-ink">Demo money</span>
      </h2>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-x-12 gap-y-7">
        <AnimatedMoney paise={wallet.balancePaise} className="loud block text-hero leading-[0.84]" />
        <div className="grid w-full max-w-[400px] gap-5 sm:w-auto">
          <p className="num text-muted">
            {wallet.balancePaise > 0 ? (
              <>
                {formatPaise(inPockets)} has a purpose. {formatPaise(wallet.unallocatedPaise)} is waiting for one.
                {autoSave.nextRunAt && <> Auto Save runs {formatDue(autoSave.nextRunAt)}.</>}
              </>
            ) : (
              'Your wallet is empty. Add some demo money, then move it into a pocket to see how saving works.'
            )}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button icon={Plus} onClick={onAddMoney}>Add Money</Button>
            <ButtonLink to="/pockets/auto-save" variant="secondary" icon={CalendarClock}>Auto Save</ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}

function Dashboard({ data }: { data: Overview }) {
  const { refresh } = useData();
  const [sheet, setSheet] = useState<'add' | 'save' | null>(null);
  const [open, setOpen] = useState<Transaction | null>(null);
  const { goals, wallet, streak } = data;
  const offerTones = wallTones(data.offers.map((o) => o.category));

  // Pending cashback confirms on its own, so look again while some is waiting.
  useEffect(() => {
    if (data.pendingCashback === 0) return;
    const timer = setInterval(() => document.visibilityState === 'visible' && refresh(), 30_000);
    return () => clearInterval(timer);
  }, [data.pendingCashback, refresh]);

  return (
    <>
      <Balance data={data} onAddMoney={() => setSheet('add')} />

      <section aria-label="Your pockets">
        <Wall>
          {goals.map((g) => <PocketCard key={g.id} goal={g} />)}
          <UnallocatedPocket paise={wallet.unallocatedPaise} onAssign={() => setSheet('save')} />
        </Wall>
        <p className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <span className="text-muted">{goals.length > 0 ? 'Each object fills with colour as you save for it.' : 'Your first pocket will stand here.'}</span>
          <ButtonLink to="/pockets/new" variant="secondary" size="sm" icon={Plus}>New pocket</ButtonLink>
        </p>
      </section>

      <div className="mt-20 grid gap-20 lg:mt-28 lg:grid-cols-[1.15fr_1fr] lg:gap-24">
        <Section title="Recent transactions" action={<TextLink to="/history">See all</TextLink>}>
          {data.recent.length > 0 ? (
            <div className="grid gap-1">{data.recent.map((t) => <TransactionRow key={t.id} t={t} onOpen={setOpen} />)}</div>
          ) : (
            <EmptyState object="coins" title="No transactions yet">Add money or save into a pocket and it will show up here.</EmptyState>
          )}
        </Section>

        <div className="grid content-start gap-14">
          <CoinsBlock data={data} />
          <Streak {...streak} />
          {data.weekly && (
            <Section title="Weekly saving challenge" action={<TextLink to="/rewards/challenges">See all</TextLink>}>
              <ChallengeCard challenge={data.weekly} isPlus={data.plan.id === 'plus'} />
            </Section>
          )}
        </div>
      </div>

      {data.offers.length > 0 && (
        <Section title="Deals for you" action={<TextLink to="/deals">See all</TextLink>} className="mt-20 lg:mt-28">
          <Wall>{data.offers.map((o, i) => <OfferCard key={o.id} offer={o} locked={false} tone={offerTones[i]} />)}</Wall>
          <p className="mt-6 text-muted">Illustrative offers. DreamPocket has no partnership with these brands.</p>
        </Section>
      )}

      <AddMoneySheet open={sheet === 'add'} onClose={() => setSheet(null)} />
      <SaveSheet open={sheet === 'save'} onClose={() => setSheet(null)} goals={goals} unallocatedPaise={wallet.unallocatedPaise} onAddMoney={() => setSheet('add')} />
      <TransactionSheet transaction={open} onClose={() => setOpen(null)} />
    </>
  );
}

function CoinsBlock({ data }: { data: Overview }) {
  return (
    <section aria-label="Rewards" data-tone="ink" className="field relative overflow-hidden rounded-sheet">
      <PaintedObject name="coins" className="absolute! -bottom-[16%] -right-[7%] w-[56%]" />
      <Link to="/rewards/coins" className="relative block w-fit rounded-sheet p-7 sm:p-9">
        <span className="loud num block text-[clamp(72px,8vw,104px)]">{formatNumber(data.coins.balance)}</span>
        <span className="mt-2 block text-title font-[650]">DreamCoins</span>
      </Link>
      <Link to="/rewards" className="relative mb-7 ml-7 inline-flex min-h-11 items-center rounded-full bg-(--button) px-5 text-label font-[650] transition-colors hover:bg-(--button-hover) sm:mb-9 sm:ml-9">
        {data.activeVouchers > 0 ? `${plural(data.activeVouchers, 'voucher')} ready` : `${plural(data.affordableRewards, 'voucher')} in reach`}
      </Link>
    </section>
  );
}

function Streak({ days, savedToday, bonusEvery, bonusCoins }: Overview['streak']) {
  const inRound = bonusEvery > 0 ? (days > 0 && days % bonusEvery === 0 ? bonusEvery : days % bonusEvery) : 0;
  return (
    <section>
      <h2 className="firm text-heading">{days === 0 ? 'No saving streak yet' : `${days}-day saving streak`}</h2>
      {bonusEvery > 0 && bonusEvery <= 14 && (
        <div aria-hidden className="mt-5 flex gap-2.5">
          {Array.from({ length: bonusEvery }, (_, i) => (
            <svg key={i} viewBox="3 5 34 31" className={cn('min-w-0 flex-1', i < inRound ? 'text-accent-bar' : 'text-raised')}><path fill="currentColor" d="M3 9.500A4.500 4.500 0 0 1 7.500 5h25A4.500 4.500 0 0 1 37 9.500V19a17 17 0 0 1-34 0Z" /></svg>
          ))}
        </div>
      )}
      <p className="mt-4 text-muted">
        {savedToday ? 'You have saved today. ' : days > 0 ? 'Save today to keep it going. ' : 'Save any amount today to start one. '}
        {bonusEvery > 0 && `Every ${bonusEvery} days in a row earns ${bonusCoins} DreamCoins.`}
      </p>
    </section>
  );
}
