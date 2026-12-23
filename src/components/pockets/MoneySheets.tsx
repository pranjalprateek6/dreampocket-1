import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Flame, Ticket } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { formatPaise, percentOf } from '@shared/money';
import type { Goal, SaveResult } from '@shared/types';
import { Button } from '@/components/common/Button';
import { AmountField, FormError, SelectField } from '@/components/common/Field';
import { CoinMark } from '@/components/common/Icons';
import { Sheet } from '@/components/common/Sheet';
import { useAction } from '@/hooks/useAction';
import { rupeeField, rupeeFieldUpTo } from '@/lib/forms';
import { formatNumber } from '@/lib/format';
import { savings } from '@/services/customer';
import { DreamObject } from '@/components/objects/DreamObject';
import { goalObject } from '@/lib/objects';

/** They share the row evenly, so the set lines up with the field above it. */
function QuickAmounts({ rupees, onPick, className }: { rupees: number[]; onPick: (value: string) => void; className?: string }) {
  return (
    <div className={className ?? 'flex flex-wrap gap-2'} role="group" aria-label="Quick amounts">
      {rupees.map((r) => (
        <Button key={r} size="sm" variant="secondary" onClick={() => onPick(String(r))} className="num flex-1 px-3!">{formatPaise(r * 100)}</Button>
      ))}
    </div>
  );
}

const depositForm = z.object({ amount: rupeeField });

export function AddMoneySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Add money">
      <AddMoneyForm onDone={onClose} />
    </Sheet>
  );
}

function AddMoneyForm({ onDone }: { onDone: () => void }) {
  const { run, busy, error } = useAction(savings.deposit, (_wallet, amount) => {
    toast.success(`${formatPaise(amount)} of demo money added`);
    onDone();
  });
  const { register, handleSubmit, setValue, formState } = useForm<z.input<typeof depositForm>, unknown, z.output<typeof depositForm>>({ resolver: zodResolver(depositForm), defaultValues: { amount: '' } });
  return (
    <form noValidate onSubmit={handleSubmit(({ amount }) => run(amount))} className="grid gap-5">
      <AmountField large autoFocus label="Amount" error={formState.errors.amount?.message} hint="It lands in your unallocated balance, ready for a pocket." {...register('amount')} />
      <QuickAmounts rupees={[500, 1000, 2500, 5000]} onPick={(v) => setValue('amount', v, { shouldValidate: true })} />
      <FormError message={error?.message} />
      <Button type="submit" busy={busy}>Add money</Button>
      <p className="text-center text-label text-muted">This is demo money. No bank account is charged.</p>
    </form>
  );
}

const hasNews = (r: SaveResult) => r.milestones.length + r.challenges.length + r.streakBonus > 0;

/** What the save just set off. Shown only when something actually happened. */
export function SaveCelebration({ result, onDone }: { result: SaveResult; onDone: () => void }) {
  const coins = result.streakBonus + [...result.milestones, ...result.challenges].reduce((sum, r) => sum + r.coins, 0);
  const vouchers = result.milestones.flatMap((m) => m.voucherTitle ?? []);
  const { goal } = result;
  const full = percentOf(goal.savedPaise, goal.targetPaise) === 100;
  return (
    <div className="grid gap-6" aria-live="polite">
      <div data-tone={goal.tone} className="field -mx-6 grid justify-items-center px-6 pt-7 sm:-mx-8">
        <p className="firm text-center text-heading">
          {full ? `${goal.name} is fully saved` : result.milestones.length ? `${goal.name} reached ${result.milestones.at(-1)!.percent}%` : 'Saved, and rewarded'}
        </p>
        <DreamObject name={goalObject(goal.icon)} fill={goal.savedPaise / goal.targetPaise} eager className="-mt-4 w-full max-w-[330px]" />
      </div>
      <ul className="grid gap-3.5">
        <li className="flex items-center gap-3 font-[650]"><CoinMark size={24} /> {formatNumber(coins)} DreamCoins earned</li>
        {vouchers.map((title) => <li key={title} className="flex items-center gap-3"><Ticket size={22} className="text-accent-ink" aria-hidden /> Demo voucher: {title}</li>)}
        {result.challenges.map((c) => <li key={c.title} className="flex items-center gap-3"><Check size={22} className="text-accent-ink" aria-hidden /> Challenge complete: {c.title}</li>)}
        {result.streakBonus > 0 && <li className="flex items-center gap-3"><Flame size={22} className="text-accent-ink" aria-hidden /> Saving streak bonus</li>}
      </ul>
      {full && goal.status === 'active' && <p className="text-muted">Open the pocket to mark this goal complete and collect its bonus.</p>}
      <Button onClick={onDone}>Done</Button>
    </div>
  );
}

function useSaveOutcome(onClose: () => void) {
  const [news, setNews] = useState<SaveResult | null>(null);
  return {
    news,
    settle: (result: SaveResult, message: string) => {
      if (hasNews(result)) setNews(result);
      else {
        toast.success(message);
        onClose();
      }
    },
    close: () => {
      onClose();
      setTimeout(() => setNews(null), 300);
    },
  };
}

const room = (goal: Goal) => Math.max(0, goal.targetPaise - goal.savedPaise);

/** Moves unallocated money into a pocket. Without `goalId` the person picks one. */
export function SaveSheet({ open, onClose, goals, goalId, unallocatedPaise, onAddMoney }: { open: boolean; onClose: () => void; goals: Goal[]; goalId?: string; unallocatedPaise: number; onAddMoney: () => void }) {
  const outcome = useSaveOutcome(onClose);
  const choices = goals.filter((g) => g.status === 'active' && room(g) > 0);
  const title = outcome.news ? 'Nicely done' : goalId ? `Save to ${goals.find((g) => g.id === goalId)?.name ?? 'pocket'}` : 'Save to a pocket';
  return (
    <Sheet open={open} onClose={outcome.close} title={title}>
      {outcome.news ? (
        <SaveCelebration result={outcome.news} onDone={outcome.close} />
      ) : unallocatedPaise === 0 ? (
        <div className="grid gap-5">
          <p className="text-muted">Every rupee in your wallet is already in a pocket. Add demo money first, or move some from another pocket.</p>
          <Button onClick={onAddMoney}>Add money</Button>
        </div>
      ) : choices.length === 0 ? (
        <div className="grid gap-5">
          <p className="text-muted">You have no active pocket with room. Create one to give this money a purpose.</p>
          <Link to="/pockets/new" className="font-[650] text-accent-ink underline">Create a pocket</Link>
        </div>
      ) : (
        <SaveForm choices={choices} fixed={goalId} unallocatedPaise={unallocatedPaise} onSaved={outcome.settle} />
      )}
    </Sheet>
  );
}

function SaveForm({ choices, fixed, unallocatedPaise, onSaved }: { choices: Goal[]; fixed?: string; unallocatedPaise: number; onSaved: (r: SaveResult, message: string) => void }) {
  const [goalId, setGoalId] = useState(fixed ?? choices[0].id);
  const goal = choices.find((g) => g.id === goalId) ?? choices[0];
  const max = Math.min(unallocatedPaise, room(goal));
  const schema = useMemo(
    () => z.object({ amount: rupeeFieldUpTo(max, (m) => (max === unallocatedPaise ? `You have ${m} unallocated.` : `${goal.name} needs only ${m} more.`)) }),
    [max, unallocatedPaise, goal.name],
  );
  const { run, busy, error } = useAction(savings.allocate, (result, _id, amount) => onSaved(result, `${formatPaise(amount)} saved to ${result.goal.name}`));
  const { register, handleSubmit, setValue, formState } = useForm<{ amount: string }, unknown, { amount: number }>({ resolver: zodResolver(schema), defaultValues: { amount: '' } });
  const quick = [100, 250, 500, 1000].filter((r) => r * 100 < max);
  return (
    <form noValidate onSubmit={handleSubmit(({ amount }) => run(goal.id, amount))} className="grid gap-5">
      {!fixed && (
        <SelectField label="Pocket" value={goal.id} onChange={(e) => setGoalId(e.target.value)}>
          {choices.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </SelectField>
      )}
      <AmountField large autoFocus label="Amount" error={formState.errors.amount?.message} hint={`${formatPaise(unallocatedPaise)} unallocated`} {...register('amount')} />
      <div className="flex flex-wrap gap-2">
        <QuickAmounts className="contents" rupees={quick} onPick={(v) => setValue('amount', v, { shouldValidate: true })} />
        <Button size="sm" variant="secondary" className="flex-1 px-3!" onClick={() => setValue('amount', (max / 100).toFixed(max % 100 ? 2 : 0), { shouldValidate: true })}>
          {max === room(goal) ? 'Fill the pocket' : 'All of it'}
        </Button>
      </div>
      <FormError message={error?.message} />
      <Button type="submit" busy={busy}>Save to {goal.name}</Button>
    </form>
  );
}

/** Moves money out of a pocket, into another one or back to unallocated. */
export function MoveSheet({ open, onClose, goals, from }: { open: boolean; onClose: () => void; goals: Goal[]; from: Goal }) {
  const outcome = useSaveOutcome(onClose);
  return (
    <Sheet open={open} onClose={outcome.close} title={outcome.news ? 'Nicely done' : `Move money from ${from.name}`}>
      {outcome.news ? <SaveCelebration result={outcome.news} onDone={outcome.close} /> : <MoveForm goals={goals} from={from} onSaved={outcome.settle} />}
    </Sheet>
  );
}

function MoveForm({ goals, from, onSaved }: { goals: Goal[]; from: Goal; onSaved: (r: SaveResult, message: string) => void }) {
  const targets = goals.filter((g) => g.id !== from.id && g.status === 'active' && room(g) > 0);
  const [to, setTo] = useState('');
  const target = targets.find((g) => g.id === to);
  const max = Math.min(from.savedPaise, target ? room(target) : Infinity);
  const schema = useMemo(
    () => z.object({ amount: rupeeFieldUpTo(max, (m) => (max === from.savedPaise ? `${from.name} has ${m}.` : `${target?.name} needs only ${m} more.`)) }),
    [max, from, target?.name],
  );
  const { run, busy, error } = useAction(savings.move, (result, input) => onSaved(result, `${formatPaise(input.amountPaise)} moved to ${target?.name ?? 'unallocated'}`));
  const { register, handleSubmit, formState } = useForm<{ amount: string }, unknown, { amount: number }>({ resolver: zodResolver(schema), defaultValues: { amount: '' } });
  return (
    <form noValidate onSubmit={handleSubmit(({ amount }) => run({ fromGoalId: from.id, toGoalId: target?.id ?? null, amountPaise: amount }))} className="grid gap-5">
      <SelectField label="Move to" value={to} onChange={(e) => setTo(e.target.value)}>
        <option value="">Unallocated</option>
        {targets.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
      </SelectField>
      <AmountField large autoFocus label="Amount" error={formState.errors.amount?.message} hint={`${formatPaise(from.savedPaise)} in ${from.name}`} {...register('amount')} />
      <FormError message={error?.message} />
      <Button type="submit" busy={busy}>Move money</Button>
    </form>
  );
}
