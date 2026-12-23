import { BadgePercent, Search } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { DEAL_CATEGORIES, DEAL_CATEGORY_LABELS, type DealCategory } from '@shared/constants';
import { formatPaise } from '@shared/money';
import type { CashbackRecord, MembershipView, Offer } from '@shared/types';
import { Button, ButtonLink } from '@/components/common/Button';
import { Choices, FormError } from '@/components/common/Field';
import { BackLink, DetailRow, PageHeader, Tag } from '@/components/common/Page';
import { EmptyState, Resource, Skeleton } from '@/components/common/States';
import { OfferCard, offerValue } from '@/components/deals/OfferCard';
import { PaintedObject } from '@/components/objects/DreamObject';
import { CashbackTag } from '@/components/payments/TransactionSheet';
import { Wall } from '@/components/pockets/PocketCard';
import { useShellTone } from '@/context/ShellTone';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { formatWhen, plural } from '@/lib/format';
import { dealObject, OBJECT_TONE, wallTones } from '@/lib/objects';
import { rewards } from '@/services/customer';

const NOTICE = 'Offers are illustrative. DreamPocket has no partnership with any brand shown here.';
const OPTIONS = [{ value: 'all', label: 'All' }, ...DEAL_CATEGORIES.map((c) => ({ value: c, label: DEAL_CATEGORY_LABELS[c] }))] as { value: DealCategory | 'all'; label: string }[];

export function Deals() {
  const offers = useResource<Offer[]>('/offers');
  const membership = useResource<MembershipView>('/membership');
  const [category, setCategory] = useState<DealCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const isPlus = membership.data?.plan.id === 'plus';
  const q = search.trim().toLowerCase();
  return (
    <>
      <PageHeader title="DreamDeals" description={NOTICE} action={<ButtonLink to="/deals/cashback" variant="secondary" icon={BadgePercent}>Your cashback</ButtonLink>} />
      <div className="mb-8 grid gap-4 lg:grid-cols-[1fr_320px] lg:items-center">
        <Choices label="Category" options={OPTIONS} value={category} onChange={setCategory} />
        <label className="relative block">
          <span className="sr-only">Search deals</span>
          <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" placeholder="Search deals" value={search} onChange={(e) => setSearch(e.target.value)} className="control pl-12" />
        </label>
      </div>
      <Resource resource={offers} skeleton={<Skeleton className="h-[480px]" />}>
        {(list) => {
          const shown = list.filter((o) => (category === 'all' || o.category === category) && (!q || `${o.merchantName} ${o.title} ${o.description}`.toLowerCase().includes(q)));
          const tones = wallTones(shown.map((o) => o.category));
          return shown.length > 0 ? (
            <Wall>{shown.map((o, i) => <OfferCard key={o.id} offer={o} locked={o.plusOnly && !isPlus} tone={tones[i]} />)}</Wall>
          ) : (
            <EmptyState object="bag" title="No deals match" action={<Button variant="secondary" onClick={() => { setSearch(''); setCategory('all'); }}>Show all deals</Button>}>Try a different word or category.</EmptyState>
          );
        }}
      </Resource>
    </>
  );
}

export function OfferDetail() {
  const { id = '' } = useParams();
  const offer = useResource<Offer>(`/offers/${encodeURIComponent(id)}`);
  const membership = useResource<MembershipView>('/membership');
  return (
    <Resource resource={offer} skeleton={<Skeleton className="mt-6 h-[560px]" />}>{(o) => <OfferBody offer={o} isPlus={membership.data?.plan.id === 'plus'} />}</Resource>
  );
}

const activate = (_key: string, id: string) => rewards.activateOffer(id);

function OfferBody({ offer: o, isPlus }: { offer: Offer; isPlus: boolean }) {
  const navigate = useNavigate();
  const { figure, unit } = offerValue(o);
  const activation = useAction(activate, () => toast.success(`Offer activated. Pay ${o.merchantName} to use it.`));
  const left = o.usesPerUser - o.timesUsed;
  const object = dealObject(o.category);
  const tone = OBJECT_TONE[object];
  useShellTone(tone);
  return (
    <>
      <title>{`${o.title} | DreamPocket`}</title>
      <section data-tone={tone} className="field bleed overflow-hidden">
        <div className="mx-auto grid max-w-[1320px] items-center gap-x-10 px-5 pb-10 pt-2 sm:px-8 lg:min-h-[calc(100dvh-84px)] lg:grid-cols-[1fr_1.05fr] lg:px-12 lg:pb-14">
          <div className="lg:grid lg:self-stretch lg:grid-rows-[auto_1fr]">
            <BackLink to="/deals" label="DreamDeals" className="text-ink!" />
            <div className="mt-3 lg:my-auto">
              <p className="flex flex-wrap items-center gap-3 text-title font-[650]">{o.merchantName}{o.plusOnly && <Tag className="text-ink!">Plus</Tag>}{o.activated && <Tag className="text-ink!">Activated</Tag>}</p>
              <p className="mt-3"><span className="loud num block text-[clamp(76px,11cqw,168px)] leading-[0.86]">{figure}</span><span className="mt-3 block text-heading font-[650]">{unit}</span></p>
              <h1 className="mt-7 max-w-[34ch] text-title font-[650]">{o.title}</h1>
              <p className="mt-2 max-w-[46ch] text-muted">{o.description}</p>
              <div className="mt-8 grid max-w-md justify-items-start gap-4">
                <FormError message={activation.error?.message} />
                {o.plusOnly && !isPlus ? (
                  <ButtonLink to="/profile/membership">See DreamPocket Plus</ButtonLink>
                ) : o.activated ? (
                  <Button onClick={() => navigate(`/pay?merchant=${encodeURIComponent(o.merchantId)}&offer=${encodeURIComponent(o.id)}`)}>Shop at {o.merchantName}</Button>
                ) : (
                  <Button busy={activation.busy} disabled={left <= 0} onClick={() => activation.run(o.id)}>{left > 0 ? 'Activate offer' : 'You have used this offer up'}</Button>
                )}
              </div>
            </div>
          </div>
          <PaintedObject name={object} eager className="mx-auto w-[min(100%,460px)] lg:w-[min(100%,calc(100dvh-90px))]" />
        </div>
      </section>
      <div className="mt-14 grid gap-x-24 gap-y-8 lg:grid-cols-2">
        <dl className="divide-y divide-line border-y border-line">
          <DetailRow label="Minimum spend">{o.minSpendPaise > 0 ? formatPaise(o.minSpendPaise) : 'None'}</DetailRow>
          {o.maxBenefitPaise > 0 && o.kind !== 'cashback_flat' && <DetailRow label={o.kind === 'discount_percent' ? 'Most you can save' : 'Most cashback'}>{formatPaise(o.maxBenefitPaise)} per purchase</DetailRow>}
          <DetailRow label="Uses left">{left > 0 ? `${left} of ${o.usesPerUser}` : 'None'}</DetailRow>
        </dl>
        <div className="grid max-w-[56ch] content-start gap-3 text-muted">
          {o.terms && <p>{o.terms}</p>}
          <p>{NOTICE} Purchases and cashback are simulated.</p>
        </div>
      </div>
    </>
  );
}

export function Cashback() {
  const records = useResource<CashbackRecord[]>('/cashback');
  return (
    <>
      <PageHeader title="Your cashback" back={{ to: '/deals', label: 'DreamDeals' }} description="Demo cashback waits a short while, then lands in your unallocated balance." />
      <Resource resource={records} skeleton={<Skeleton className="h-72" />}>
        {(list) => {
          if (list.length === 0) return <EmptyState object="coins" title="No cashback yet" action={<ButtonLink to="/deals">Browse deals</ButtonLink>}>Make a demo purchase and its cashback will be tracked here.</EmptyState>;
          const total = (status: CashbackRecord['status']) => list.filter((c) => c.status === status);
          return (
            <div className="grid gap-12">
              <dl className="grid gap-x-10 gap-y-7 sm:grid-cols-3">
                {(['pending', 'confirmed', 'rejected'] as const).map((status) => (
                  <div key={status} className="flex flex-wrap items-center justify-between gap-x-6 sm:block">
                    <dt className="mb-3"><CashbackTag status={status} /></dt>
                    <dd className="loud num text-page sm:mb-2">{formatPaise(total(status).reduce((s, c) => s + c.amountPaise, 0))}</dd>
                    <dd className="w-full text-muted">{plural(total(status).length, 'purchase')}</dd>
                  </div>
                ))}
              </dl>
              <ul className="divide-y divide-line border-y border-line">
                {list.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-5 py-4">
                    <span className="min-w-0"><span className="block text-title font-[650]">{c.merchantName}</span><span className="block text-muted">{c.reason ?? (c.status === 'pending' ? `Expected ${formatWhen(c.confirmAfter).toLowerCase()}` : formatWhen(c.createdAt))}</span></span>
                    <span className="grid shrink-0 justify-items-end gap-1.5"><span className="num text-title font-[650]">{formatPaise(c.amountPaise)}</span><CashbackTag status={c.status} /></span>
                  </li>
                ))}
              </ul>
            </div>
          );
        }}
      </Resource>
    </>
  );
}
