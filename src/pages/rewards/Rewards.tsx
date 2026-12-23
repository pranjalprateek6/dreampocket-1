import { Lock, Trophy } from 'lucide-react';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { DEAL_CATEGORIES, DEAL_CATEGORY_LABELS, type DealCategory } from '@shared/constants';
import type { MembershipView, Reward, RewardsView, Voucher } from '@shared/types';
import { Button, ButtonLink } from '@/components/common/Button';
import { Choices } from '@/components/common/Field';
import { CoinMark } from '@/components/common/Icons';
import { Section, Tag } from '@/components/common/Page';
import { ConfirmSheet, Sheet } from '@/components/common/Sheet';
import { EmptyState, Resource, Skeleton } from '@/components/common/States';
import { PaintedObject } from '@/components/objects/DreamObject';
import { Wall } from '@/components/pockets/PocketCard';
import { useShellTone } from '@/context/ShellTone';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { formatDate, formatNumber } from '@/lib/format';
import { dealObject, OBJECT_TONE, wallTones } from '@/lib/objects';
import { rewards } from '@/services/customer';

const CATEGORY_OPTIONS = [{ value: 'all', label: 'All' }, ...DEAL_CATEGORIES.map((c) => ({ value: c, label: DEAL_CATEGORY_LABELS[c] }))] as { value: DealCategory | 'all'; label: string }[];

export function Rewards() {
  const view = useResource<RewardsView>('/rewards');
  const membership = useResource<MembershipView>('/membership');
  const coins = view.data?.coins;
  useShellTone('ink');
  return (
    <>
      <title>Rewards | DreamPocket</title>
      <section aria-label="DreamCoins" data-tone="ink" className="field bleed overflow-hidden">
        <div className="mx-auto grid max-w-[1320px] items-center gap-x-6 px-5 pt-8 sm:px-8 lg:min-h-[600px] lg:grid-cols-[1fr_1.05fr] lg:px-12">
          <div>
            <h1 className="loud text-page">Rewards</h1>
            <p className="num mt-7"><span className="loud block text-[clamp(88px,13cqw,190px)] leading-[0.82]">{coins ? formatNumber(coins.balance) : '\u00a0'}</span><span className="mt-4 block text-heading font-[650]">DreamCoins to spend</span></p>
            {coins && <p className="num mt-3 max-w-[44ch] text-muted">{formatNumber(coins.earned)} earned and {formatNumber(coins.redeemed)} redeemed so far. They are promotional points, not money.</p>}
            <div className="mt-8 flex flex-wrap gap-3 lg:pb-12">
              <ButtonLink to="/rewards/challenges" icon={Trophy}>Challenges</ButtonLink>
              <ButtonLink to="/rewards/coins" variant="secondary">Points history</ButtonLink>
            </div>
          </div>
          <PaintedObject name="coins" eager className="mx-auto -mb-[8%] -mt-[16%] w-[min(100%,440px)] lg:my-[-10%] lg:w-full" />
        </div>
      </section>
      <div className="mt-14 lg:mt-20">
        <Resource resource={view} skeleton={<div className="grid gap-5"><Skeleton className="h-40" /><Skeleton className="h-64" /></div>}>
          {(data) => <Catalogue data={data} isPlus={membership.data?.plan.id === 'plus'} />}
        </Resource>
      </div>
    </>
  );
}

function Catalogue({ data, isPlus }: { data: RewardsView; isPlus: boolean }) {
  const { coins, vouchers, milestones } = data;
  const [category, setCategory] = useState<DealCategory | 'all'>('all');
  const [choosing, setChoosing] = useState<Reward | null>(null);
  const [voucher, setVoucher] = useState<Voucher | null>(null);
  const redeem = useAction(rewards.redeem, ({ title }) => {
    toast.success(`${title} is in your vouchers`);
    setChoosing(null);
  });
  const shown = data.rewards.filter((r) => category === 'all' || r.category === category);
  const tones = wallTones(shown.map((r) => r.category));
  const ready = vouchers.filter((v) => v.status === 'active');
  const past = vouchers.filter((v) => v.status !== 'active');

  return (
    <div className="grid gap-20 lg:gap-28">
      <Section title="Your vouchers">
        {ready.length === 0 ? (
          <EmptyState object="gift" title="No vouchers yet">Redeem DreamCoins below, or reach the 50% and 100% milestones on a goal.</EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{ready.map((v) => <li key={v.id}><VoucherPoster voucher={v} onOpen={() => setVoucher(v)} /></li>)}</ul>
        )}
        {past.length > 0 && (
          <details className="mt-6">
            <summary className="w-fit rounded font-[650] underline decoration-field-line hover:decoration-ink">Used and expired vouchers ({past.length})</summary>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {past.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-4 py-4">
                  <span><span className="block font-[650]">{v.title}</span><span className="text-label text-muted">{v.brand}, issued {formatDate(v.issuedAt)}</span></span>
                  <Tag>{{ used: 'Used', expired: 'Expired', void: 'Cancelled', active: 'Ready' }[v.status]}</Tag>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Section>

      <Section title="Redeem DreamCoins">
        <Choices label="Category" options={CATEGORY_OPTIONS} value={category} onChange={setCategory} />
        {shown.length === 0 ? (
          <EmptyState object="gift" title="Nothing in this category right now" className="mt-6">Choose another category to see what is available.</EmptyState>
        ) : (
          <Wall as="ul" className="mt-6">
            {shown.map((r, i) => {
              const short = r.coinCost - coins.balance;
              const locked = r.plusOnly && !isPlus;
              return (
                <li key={r.id} data-tone={tones[i]} className="field flex min-h-[230px] w-full overflow-hidden sm:min-h-[460px] sm:w-auto sm:flex-[1_1_280px] sm:flex-col">
                  <div className="flex min-w-0 flex-1 flex-col items-start p-6 sm:flex-none sm:p-7">
                    <p className="flex w-full items-center gap-3 font-[550]"><span className="truncate">{r.brand}</span>{r.plusOnly && <Tag className="ml-auto text-ink!">Plus</Tag>}</p>
                    <h3 className="firm mt-2 text-heading">{r.title}</h3>
                    <p className="mt-1.5 text-label text-muted">{r.description}</p>
                    <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-5">
                      <span className="num flex items-center gap-2 text-title font-[700]"><CoinMark size={24} />{formatNumber(r.coinCost)}</span>
                      {locked ? (
                        <ButtonLink size="sm" icon={Lock} to="/profile/membership">See Plus</ButtonLink>
                      ) : r.stock === 0 ? (
                        <span className="min-h-11 content-center">Out of stock</span>
                      ) : short > 0 ? (
                        <span className="num min-h-11 content-center text-label">{formatNumber(short)} more to go</span>
                      ) : (
                        <Button size="sm" onClick={() => setChoosing(r)}>Redeem</Button>
                      )}
                    </div>
                  </div>
                  <PaintedObject name={dealObject(r.category)} className="w-[150px] shrink-0 self-end sm:mx-auto sm:mt-auto sm:w-[min(88%,280px)]" />
                </li>
              );
            })}
          </Wall>
        )}
      </Section>

      <Section title="What milestones earn">
        <ul className="grid divide-y divide-line border-y border-line sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          {milestones.map((m) => (
            <li key={m.percent} className="flex items-center justify-between gap-4 py-5 sm:block sm:px-6 sm:py-8 sm:first:pl-0 sm:last:pr-0">
              <span className="num loud text-figure">{m.percent}%</span>
              <span className="max-sm:text-right sm:mt-4 sm:block"><span className="num flex items-center gap-2 text-title font-[650] max-sm:justify-end"><CoinMark size={22} />{m.coins}</span>{m.rewardTitle && <span className="mt-1 block text-label text-muted">{m.rewardTitle}</span>}</span>
            </li>
          ))}
        </ul>
        <p className="mt-5 max-w-[70ch] text-muted">Each milestone pays once per goal. You also earn DreamCoins from challenges, saving streaks and demo purchases.</p>
      </Section>

      <ConfirmSheet open={choosing !== null} onClose={() => setChoosing(null)} title="Redeem this voucher?" confirmLabel="Redeem" busy={redeem.busy} error={redeem.error?.message} onConfirm={() => choosing && redeem.run(choosing.id)}>
        {choosing && <>{choosing.title} from {choosing.brand} costs {formatNumber(choosing.coinCost)} DreamCoins and is valid for {choosing.validDays} days. You will have {formatNumber(coins.balance - choosing.coinCost)} left.</>}
      </ConfirmSheet>
      <VoucherSheet voucher={voucher} onClose={() => setVoucher(null)} />
    </div>
  );
}

function VoucherPoster({ voucher: v, onOpen }: { voucher: Voucher; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} data-tone={OBJECT_TONE[dealObject(v.category)]} className="field flex h-[190px] w-full items-stretch overflow-hidden rounded-sheet text-left transition-[scale] duration-150 active:scale-[0.98]">
      <span className="flex min-w-0 flex-1 flex-col p-6 pr-0"><span className="firm text-heading">{v.title}</span><span className="mt-auto text-label">{v.brand}<span className="block text-muted">Until {formatDate(v.expiresAt)}</span></span></span>
      <PaintedObject name={dealObject(v.category)} className="lifts w-[180px] shrink-0 self-center" />
    </button>
  );
}

function VoucherSheet({ voucher, onClose }: { voucher: Voucher | null; onClose: () => void }) {
  const [shown, setShown] = useState(voucher);
  if (voucher && voucher !== shown) setShown(voucher);
  const use = useAction(rewards.useVoucher, () => {
    toast.success('Voucher marked as used');
    onClose();
  });
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(shown!.code);
      toast.success('Code copied');
    } catch {
      toast.error('Your browser blocked copying. Select the code instead.');
    }
  }, [shown]);
  return (
    <Sheet open={voucher !== null} onClose={onClose} title={shown?.title ?? 'Voucher'}>
      {shown && (
        <div className="grid gap-6">
          <p className="text-muted">{shown.description} From {shown.brand}, valid until {formatDate(shown.expiresAt)}.</p>
          <button type="button" onClick={copy} data-tone={OBJECT_TONE[dealObject(shown.category)]} className="field -mx-6 px-6 pb-7 pt-1 text-center sm:-mx-8">
            <PaintedObject name={dealObject(shown.category)} className="mx-auto w-[230px]" />
            <span className="num block select-all text-figure font-[700] tracking-[0.02em]">{shown.code}</span>
            <span className="mt-2 block text-label">Tap to copy</span>
          </button>
          <p className="text-label text-muted">This is a demonstration code. It has no value in any real store.</p>
          {use.error && <p role="alert" className="text-danger">{use.error.message}</p>}
          <Button busy={use.busy} onClick={() => use.run(shown.id)}>Mark as used</Button>
        </div>
      )}
    </Sheet>
  );
}
