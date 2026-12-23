import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Check, Clock3, Lock, RotateCcw, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { z } from 'zod';
import { formatPaise } from '@shared/money';
import type { Goal, Merchant, Offer, PaymentQuote, PaymentResult } from '@shared/types';
import { Button, ButtonLink } from '@/components/common/Button';
import { AmountField, Choices, FormError } from '@/components/common/Field';
import { CoinMark } from '@/components/common/Icons';
import { DetailRow, PageHeader } from '@/components/common/Page';
import { EmptyState, Resource, Skeleton } from '@/components/common/States';
import { DreamObject, ObjectThumb, PaintedObject } from '@/components/objects/DreamObject';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { cn } from '@/lib/cn';
import { paiseToInput, rupeeField } from '@/lib/forms';
import { formatBps, formatNumber } from '@/lib/format';
import { dealObject, goalObject, OBJECT_TONE, type FieldTone } from '@/lib/objects';
import { payments } from '@/services/customer';
import type { ApiError } from '@/services/http';

type Step = 'merchant' | 'amount' | 'pocket' | 'review';
const STEPS: { id: Step; label: string }[] = [
  { id: 'merchant', label: 'Merchant' },
  { id: 'amount', label: 'Amount' },
  { id: 'pocket', label: 'Pocket' },
  { id: 'review', label: 'Review' },
];
type Outcome = 'success' | 'pending' | 'failed';
const ABOUT = 'Buy from a demo merchant with the pocket you saved for it.';

export function Pay() {
  const merchants = useResource<Merchant[]>('/merchants');
  const offers = useResource<Offer[]>('/offers');
  const goals = useResource<Goal[]>('/goals');
  const [params] = useSearchParams();
  const ready = merchants.data && offers.data && goals.data;
  const error = merchants.error ?? offers.error ?? goals.error;
  return (
    <Resource
      resource={{ data: ready ? { merchants: merchants.data!, offers: offers.data!, goals: goals.data! } : undefined, error, retry: () => [merchants, offers, goals].forEach((r) => r.retry()) }}
      skeleton={<><PageHeader title="Pay" description={ABOUT} /><Skeleton className="h-96" /></>}
    >
      {(data) => <PayFlow key={params.toString()} {...data} merchantId={params.get('merchant')} offerId={params.get('offer')} pocketId={params.get('pocket')} />}
    </Resource>
  );
}

function PayFlow({ merchants, offers, goals, merchantId, offerId, pocketId }: { merchants: Merchant[]; offers: Offer[]; goals: Goal[]; merchantId: string | null; offerId: string | null; pocketId: string | null }) {
  const [step, setStep] = useState<Step>(merchants.some((m) => m.id === merchantId) ? 'amount' : 'merchant');
  const [merchant, setMerchant] = useState<Merchant | null>(merchants.find((m) => m.id === merchantId) ?? null);
  const [amountPaise, setAmount] = useState(0);
  const [offer, setOffer] = useState<string | null>(offerId);
  const [goalId, setGoalId] = useState<string | null>(pocketId);
  const [outcome, setOutcome] = useState<Outcome>('success');
  const [result, setResult] = useState<PaymentResult | null>(null);
  const spendable = goals.filter((g) => g.status !== 'archived' && g.savedPaise > 0);
  const goal = spendable.find((g) => g.id === goalId) ?? null;
  const activated = offers.filter((o) => o.activated && o.merchantId === merchant?.id);
  const usedOffer = result ? offer : (activated.find((o) => o.id === offer)?.id ?? null);

  const [quote, setQuote] = useState<{ data?: PaymentQuote; error?: ApiError } | null>(null);
  const quoteFor = async (m: Merchant, amount: number, selected: string | null) => {
    setQuote(null);
    await payments.quote({ merchantId: m.id, amountPaise: amount, offerId: selected }).then((data) => setQuote({ data }), (error: ApiError) => setQuote({ error }));
  };
  const pay = useAction(payments.pay, setResult);

  // A failure for one set of details says nothing about the next.
  const { clearError } = pay;
  useEffect(() => {
    clearError();
  }, [step, goalId, outcome, clearError]);

  // Each step is a screen of its own, so it starts at its top.
  const outcomeShown = result?.transaction.status;
  useEffect(() => {
    void window.scrollTo(0, 0);
  }, [step, outcomeShown]);

  if (result) {
    return (
      <Result
        result={result}
        onSettled={setResult}
        onAgain={() => {
          setResult(null);
          setOffer(null);
          setStep('merchant');
        }}
        onRetry={() => {
          setResult(null);
          setOutcome('success');
          setStep('review');
        }}
      />
    );
  }
  if (spendable.length === 0) {
    return <EmptyState object="bag" title="No money in your pockets yet" action={<ButtonLink to="/pockets">Go to pockets</ButtonLink>}>Payments come out of a pocket, so save something first.</EmptyState>;
  }

  const index = STEPS.findIndex((s) => s.id === step);
  return (
    <>
      <PageHeader title="Pay" description={step === 'merchant' && ABOUT} className={cn(step !== 'merchant' && 'mb-4! [&_h1]:text-figure')} />
      <div className="grid gap-9">
        <nav aria-label="Payment steps">
          <ol className="flex gap-x-4 text-label xs:gap-x-6 xs:text-body sm:gap-x-9 lg:text-title">
            {STEPS.map((s, i) => (
              <li key={s.id}>
                <button type="button" disabled={i >= index} aria-current={i === index ? 'step' : undefined} onClick={() => setStep(s.id)} className={cn('min-h-11 border-b-3 transition-colors duration-200', i === index ? 'border-accent font-[700]' : 'border-transparent', i > index && 'text-muted', i < index && 'font-[550] underline decoration-field-line hover:decoration-ink')}>{s.label}</button>
              </li>
            ))}
          </ol>
        </nav>

        <motion.div key={step} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
          {step === 'merchant' && (
            <>
              <div role="group" aria-label="Choose a merchant" className="grid gap-x-16 gap-y-1 sm:grid-cols-2">
                {merchants.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMerchant(m);
                      setOffer(offers.find((o) => o.activated && o.merchantId === m.id)?.id ?? null);
                      setStep('amount');
                    }}
                    className="-mx-3 flex items-center gap-5 rounded-[26px] p-3 text-left transition-[background-color,scale] duration-150 hover:bg-surface active:scale-[0.98]"
                  >
                    <ObjectThumb name={dealObject(m.category)} tone={OBJECT_TONE[dealObject(m.category)]} size={88} className="rounded-[20px]!" />
                    <span className="min-w-0 flex-1">
                      <span className="firm block text-title">{m.name}</span>
                      <span className="num mt-0.5 block text-muted">
                        {offers.some((o) => o.activated && o.merchantId === m.id) ? <span className="font-[650] text-accent-ink">Your offer is active here</span> : m.cashbackBps > 0 ? `${formatBps(m.cashbackBps)} demo cashback` : 'Demo merchant'}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-9 text-muted">Names are illustrative. DreamPocket has no partnership with these brands.</p>
          </>
        )}

        {step === 'amount' && merchant && (
          <Stage aside tone={OBJECT_TONE[dealObject(merchant.category)]} heading={<><Big>{merchant.name}</Big><p className="num mt-3 text-title">{merchant.cashbackBps > 0 ? `${formatBps(merchant.cashbackBps)} demo cashback` : 'Demo merchant'}</p></>} picture={<PaintedObject name={dealObject(merchant.category)} eager className={PICTURE} />}>
            <AmountStep
              merchant={merchant}
              initial={amountPaise}
              offers={activated}
              offerId={usedOffer}
              onOffer={setOffer}
              maxPaise={Math.max(...spendable.map((g) => g.savedPaise))}
              onNext={(amount) => {
                setAmount(amount);
                void quoteFor(merchant, amount, usedOffer);
                setStep('pocket');
              }}
            />
          </Stage>
        )}

        {step === 'pocket' && merchant && (
          <Stage
            aside
            tone={goal?.tone ?? OBJECT_TONE[dealObject(merchant.category)]}
            heading={<><Big>{formatPaise(quote?.data?.payablePaise ?? amountPaise)}</Big><p className="mt-3 text-title">to {merchant.name}{goal && ` from ${goal.name}`}</p></>}
            picture={goal ? <DreamObject key={goal.id} name={goalObject(goal.icon)} fill={goal.savedPaise / goal.targetPaise} eager className={PICTURE} /> : <PaintedObject name={dealObject(merchant.category)} eager className={PICTURE} />}
          >
            <PocketStep
              goals={spendable}
              selected={goalId}
              quote={quote}
              onSelect={setGoalId}
              onRetry={() => quoteFor(merchant, amountPaise, usedOffer)}
              onNext={() => setStep('review')}
            />
          </Stage>
        )}

        {step === 'review' && merchant && goal && quote?.data && (
          <Slip goal={goal} from={goal.savedPaise} to={goal.savedPaise - quote.data.payablePaise} heading={<><p className="mb-3 text-title font-[650]">{goal.name} pays {merchant.name}</p><Big>{formatPaise(quote.data.payablePaise)}</Big></>}>
            <dl className="divide-y divide-line border-y border-line">
              {quote.data.discountPaise > 0 && <DetailRow label="Price">{formatPaise(quote.data.listPaise)}</DetailRow>}
              {quote.data.discountPaise > 0 && <DetailRow label="Demo discount"><span className="text-accent-ink">−{formatPaise(quote.data.discountPaise)}</span></DetailRow>}
              <DetailRow label="Available balance">{formatPaise(goal.savedPaise)}</DetailRow>
              <DetailRow label="Remaining balance">{formatPaise(goal.savedPaise - quote.data.payablePaise)}</DetailRow>
              {quote.data.cashbackPaise > 0 && <DetailRow label="Demo cashback"><span className="text-accent-ink">{formatPaise(quote.data.cashbackPaise)}</span></DetailRow>}
              {quote.data.givesVoucher && <DetailRow label="Demo voucher">{offers.find((o) => o.id === usedOffer)?.rewardTitle}</DetailRow>}
              {quote.data.coins > 0 && <DetailRow label="DreamCoins"><span className="inline-flex items-center gap-2"><CoinMark size={20} />+{formatNumber(quote.data.coins)}</span></DetailRow>}
            </dl>
            <fieldset className="grid gap-1">
              <legend className="font-[650]">There is no real bank. Choose how the pretend one answers.</legend>
              <Choices label="Payment outcome" value={outcome} onChange={setOutcome} options={[{ value: 'success', label: 'Approve' }, { value: 'pending', label: 'Keep pending' }, { value: 'failed', label: 'Decline' }]} className="mt-2" />
            </fieldset>
            <FormError message={pay.error?.message} />
            <div className="grid gap-3">
              <Button icon={Lock} busy={pay.busy} onClick={() => pay.run({ merchantId: merchant.id, amountPaise, offerId: usedOffer, goalId: goal.id, outcome })}>
                Pay {formatPaise(quote.data.payablePaise)}
              </Button>
              <p className="text-center text-label text-muted">This is a simulation. No real payment is made.</p>
            </div>
          </Slip>
        )}
      </motion.div>
      {index > 0 && <Button variant="quiet" size="sm" icon={ArrowLeft} className="justify-self-start no-underline! text-muted hover:text-ink" onClick={() => setStep(STEPS[index - 1].id)}>Back</Button>}
    </div>
    </>
  );
}

function AmountStep({ merchant, initial, offers, offerId, onOffer, maxPaise, onNext }: { merchant: Merchant; initial: number; offers: Offer[]; offerId: string | null; onOffer: (id: string | null) => void; maxPaise: number; onNext: (paise: number) => void }) {
  const schema = useMemo(() => z.object({ amount: rupeeField }), []);
  const { register, handleSubmit, formState, watch } = useForm<{ amount: string }, unknown, { amount: number }>({ resolver: zodResolver(schema), defaultValues: { amount: initial ? paiseToInput(initial) : '' } });
  const parsed = rupeeField.safeParse(watch('amount'));
  const chosen = offers.find((o) => o.id === offerId);
  return (
    <form noValidate onSubmit={handleSubmit(({ amount }) => onNext(amount))} className="grid gap-8">
      <AmountField large autoFocus label={`Amount to pay ${merchant.name}`} error={formState.errors.amount?.message} hint={`Your fullest pocket holds ${formatPaise(maxPaise)}`} {...register('amount')} />
      {offers.length > 0 && (
        <fieldset className="grid gap-2.5">
          <legend className="mb-3 text-label font-[650]">Your active offers</legend>
          {[...offers, null].map((o) => (
            <label key={o?.id ?? 'none'} className={cn('flex min-h-[60px] cursor-pointer items-center gap-4 rounded-[20px] px-5 py-3 transition-[background-color,box-shadow] duration-150', (o?.id ?? null) === offerId ? 'bg-surface shadow-[inset_0_0_0_2.5px_var(--accent-bar)]' : 'shadow-[inset_0_0_0_1.5px_var(--line)] hover:bg-surface')}>
              <input type="radio" name="offer" className="size-5 accent-(--accent-bar)" checked={(o?.id ?? null) === offerId} onChange={() => onOffer(o?.id ?? null)} />
              <span><span className="block font-[650]">{o?.title ?? 'Pay without an offer'}</span>{o && <span className="text-label text-muted">{o.terms}</span>}</span>
            </label>
          ))}
          {chosen && parsed.success && parsed.data < chosen.minSpendPaise && <p className="text-label font-[550] text-warn">Spend {formatPaise(chosen.minSpendPaise - parsed.data)} more to use this offer.</p>}
        </fieldset>
      )}
      <Button type="submit">Choose a pocket</Button>
    </form>
  );
}

function PocketStep({ goals, selected, quote, onSelect, onNext, onRetry }: { goals: Goal[]; selected: string | null; quote: { data?: PaymentQuote; error?: ApiError } | null; onSelect: (id: string) => void; onNext: () => void; onRetry: () => void }) {
  if (quote?.error) return <div className="grid gap-3"><FormError message={quote.error.message} /><Button variant="secondary" onClick={onRetry}>Try again</Button></div>;
  const due = quote?.data?.payablePaise;
  const affordable = due === undefined ? [] : goals.filter((g) => g.savedPaise >= due);
  const valid = affordable.some((g) => g.id === selected);
  return (
    <div className="grid gap-7">
      <div role="radiogroup" aria-label="Pay from" className="grid gap-2.5">
        {goals.map((g) => {
          const enough = due === undefined || g.savedPaise >= due;
          const active = g.id === selected && enough;
          return (
            <button key={g.id} type="button" role="radio" aria-checked={active} disabled={!enough} onClick={() => onSelect(g.id)} className={cn('flex items-center gap-5 rounded-[28px] p-3 pr-6 text-left transition-[background-color,box-shadow] duration-150', active ? 'bg-surface shadow-[inset_0_0_0_2.5px_var(--accent-bar)]' : 'shadow-[inset_0_0_0_1.5px_var(--line)] hover:bg-surface', !enough && 'opacity-50')}>
              <ObjectThumb name={goalObject(g.icon)} tone={g.tone} size={84} className="rounded-[18px]!" />
              <span className="min-w-0 flex-1">
                <span className="firm -mb-1 block truncate pb-1 text-title">{g.name}</span>
                <span className="num mt-0.5 block text-muted">{enough ? `${formatPaise(g.savedPaise)} available` : `${formatPaise(g.savedPaise)} available, ${formatPaise(due! - g.savedPaise)} short`}</span>
              </span>
              <span aria-hidden className={cn('grid size-7 shrink-0 place-items-center rounded-full', active ? 'bg-accent text-on-accent' : 'shadow-[inset_0_0_0_1.5px_var(--field-line)]')}>{active && <Check size={17} strokeWidth={3} />}</span>
            </button>
          );
        })}
      </div>
      {due !== undefined && affordable.length === 0 && <p className="font-[550] text-warn">No pocket holds {formatPaise(due)}. Enter a smaller amount, or move money into one pocket first.</p>}
      <Button disabled={!valid} busy={due === undefined} onClick={onNext}>Review payment</Button>
    </div>
  );
}

const PICTURE = 'mx-auto -mt-8 -mb-3 w-[min(76%,300px)] lg:mb-0 lg:w-[min(86%,52dvh)]';
const Big = ({ children }: { children: ReactNode }) => <p className="loud num text-[clamp(52px,6.6cqw,96px)]">{children}</p>;

/** One field of colour with what the step is about, and the step beside it. An `aside` field gives phones their space back. */
function Stage({ tone, heading, picture, aside, children }: { tone: FieldTone; heading: ReactNode; picture: ReactNode; aside?: boolean; children: ReactNode }) {
  return (
    <div className="grid items-start gap-9 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
      <div data-tone={tone} className={cn('field flex-col justify-between overflow-hidden transition-colors duration-300 max-lg:-mx-5 sm:max-lg:mx-0 sm:rounded-sheet lg:flex lg:min-h-[min(640px,calc(100dvh-276px))]', aside ? 'hidden' : 'flex')}>
        <div className="p-6 sm:p-9">{heading}</div>
        {picture}
      </div>
      {children}
    </div>
  );
}

/** The paying pocket beside the details. Its colour drops from one balance to the other. */
function Slip({ goal, from, to, heading, children }: { goal: Goal; from: number; to: number; heading: ReactNode; children: ReactNode }) {
  const [paise, setPaise] = useState(from);
  useEffect(() => {
    const timer = setTimeout(() => setPaise(to), 500);
    return () => clearTimeout(timer);
  }, [to]);
  return (
    <Stage tone={goal.tone} heading={heading} picture={<DreamObject name={goalObject(goal.icon)} fill={paise / goal.targetPaise} motion="settle" eager className={PICTURE} />}>
      <div className="grid gap-8">{children}</div>
    </Stage>
  );
}

const LOOK = {
  success: { icon: Check, title: 'Payment successful' },
  pending: { icon: Clock3, title: 'Payment pending' },
  failed: { icon: X, title: 'Payment failed' },
  refunded: { icon: RotateCcw, title: 'Payment refunded' },
} as const;

function Result({ result, onSettled, onAgain, onRetry }: { result: PaymentResult; onSettled: (r: PaymentResult) => void; onAgain: () => void; onRetry: () => void }) {
  const { transaction: t, goal } = result;
  const settle = useAction(payments.settle, onSettled);
  const { icon: Icon, title } = LOOK[t.status];
  return (
    <div aria-live="polite" className="pt-2 lg:pt-6">
      <title>{`${title} | DreamPocket`}</title>
      <h1 className="sr-only">Pay</h1>
      <Slip
        goal={goal}
        from={goal.savedPaise}
        to={goal.savedPaise}
        heading={
          <>
            <motion.span key={t.status} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', duration: 0.5, bounce: 0.25 }} className="mb-5 grid size-[60px] place-items-center rounded-full lg:size-[72px] bg-accent text-on-accent">
              <Icon className="size-8 lg:size-[38px]" strokeWidth={2.6} aria-hidden />
            </motion.span>
            <h2 className="loud text-[clamp(44px,5.4cqw,76px)]">{title}</h2>
            <p className="num mt-4 text-title">{formatPaise(t.amountPaise)} to {t.metadata.merchantName}</p>
          </>
        }
      >
        <dl className="divide-y divide-line border-y border-line">
          {t.status === 'failed' && <DetailRow label="Reason">{t.metadata.failureReason}</DetailRow>}
          <DetailRow label={`${goal.name} balance`}>{formatPaise(goal.savedPaise)}</DetailRow>
          {t.status === 'success' && (t.metadata.cashbackPaise ?? 0) > 0 && <DetailRow label="Demo cashback, pending">{formatPaise(t.metadata.cashbackPaise!)}</DetailRow>}
          {result.voucherTitle && <DetailRow label="Demo voucher">{result.voucherTitle}</DetailRow>}
          {result.coinsEarned > 0 && <DetailRow label="DreamCoins"><span className="inline-flex items-center gap-2"><CoinMark size={20} />+{formatNumber(result.coinsEarned)}</span></DetailRow>}
        </dl>
        {t.status === 'pending' && (
          <div className="grid gap-3">
            <p className="text-muted">Nothing has left {goal.name}. Decide now, or later from History.</p>
            <div className="grid grid-cols-2 gap-3">
              <Button busy={settle.busy} onClick={() => settle.run(t.id, 'success')}>Approve</Button>
              <Button variant="secondary" disabled={settle.busy} onClick={() => settle.run(t.id, 'failed')}>Decline</Button>
            </div>
          </div>
        )}
        {t.status === 'failed' && <p className="text-muted">No money left your pocket.</p>}
        <FormError message={settle.error?.message} />
        <div className="grid gap-3 sm:grid-cols-2">
          {t.status === 'failed' ? <Button onClick={onRetry}>Try again</Button> : <Button variant={t.status === 'pending' ? 'quiet' : 'secondary'} onClick={onAgain}>Pay someone else</Button>}
          <ButtonLink to="/history" variant={t.status === 'pending' ? 'quiet' : 'secondary'}>View history</ButtonLink>
        </div>
      </Slip>
    </div>
  );
}
