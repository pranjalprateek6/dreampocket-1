import { ArrowDownToLine, ArrowLeftRight, BadgePercent, Layers, RotateCcw, Store, Ticket, type LucideIcon } from 'lucide-react';
import { formatPaise } from '@shared/money';
import type { Transaction, TransactionStatus, TransactionType } from '@shared/types';
import { ObjectThumb } from '@/components/objects/DreamObject';
import { cn } from '@/lib/cn';
import { formatNumber, formatTime, formatWhen } from '@/lib/format';
import { goalObject } from '@/lib/objects';
import { Tag } from './Page';

export const TYPE_LABELS: Record<TransactionType, string> = {
  deposit: 'Deposit', allocation: 'Savings', reallocation: 'Reallocation', payment: 'Payment', refund: 'Refund', cashback: 'Cashback', redemption: 'Reward redemption',
};
const ICONS: Record<TransactionType, LucideIcon> = {
  deposit: ArrowDownToLine, allocation: Layers, reallocation: ArrowLeftRight, payment: Store, refund: RotateCcw, cashback: BadgePercent, redemption: Ticket,
};
const STATUS: Record<TransactionStatus, { label: string; tint: 'neutral' | 'good' | 'warn' | 'bad' }> = {
  success: { label: 'Successful', tint: 'good' }, pending: { label: 'Pending', tint: 'warn' }, failed: { label: 'Failed', tint: 'bad' }, refunded: { label: 'Refunded', tint: 'neutral' },
};
export const StatusTag = ({ status }: { status: TransactionStatus }) => <Tag tint={STATUS[status].tint}>{STATUS[status].label}</Tag>;

/** The amount with a sign only when the wallet total moved. */
export function TransactionAmount({ t, className }: { t: Transaction; className?: string }) {
  if (t.type === 'redemption') return <span className={cn('num', className)}>{formatNumber(Math.abs(t.coins))} coins</span>;
  const sign = t.walletDeltaPaise > 0 ? '+' : t.walletDeltaPaise < 0 ? '−' : '';
  return (
    <span className={cn('num', t.walletDeltaPaise > 0 && 'text-accent-ink', t.status === 'failed' && 'text-muted line-through', className)}>{sign}{formatPaise(t.amountPaise)}</span>
  );
}

export const pocketLabel = (t: Transaction) =>
  t.type === 'reallocation' ? `${t.fromGoalName ?? 'Unallocated'} to ${t.goalName ?? 'unallocated'}` : (t.goalName ?? null);

/** `timeOnly` suits lists that already sit under a date. */
export function TransactionRow({ t, onOpen, timeOnly }: { t: Transaction; onOpen: (t: Transaction) => void; timeOnly?: boolean }) {
  const Icon = ICONS[t.type];
  const pocket = t.type === 'payment' || t.type === 'refund' ? t.goalName : null;
  return (
    <button type="button" onClick={() => onOpen(t)} className="-mx-3 flex w-[calc(100%+24px)] items-center gap-4 rounded-[20px] px-3 py-2.5 text-left transition-colors duration-150 hover:bg-surface">
      {t.goalIcon ? <ObjectThumb name={goalObject(t.goalIcon)} tone={t.goalTone ?? undefined} /> : <span className="grid size-14 shrink-0 place-items-center rounded-thumb bg-surface text-muted"><Icon size={24} aria-hidden /></span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-[650]">{t.description}</span>
        <span className="block truncate text-label text-muted">{timeOnly ? formatTime(t.createdAt) : formatWhen(t.createdAt)}{pocket && `, ${t.type === 'refund' ? 'to' : 'from'} ${pocket}`}</span>
      </span>
      <span className="grid shrink-0 justify-items-end gap-1">
        <TransactionAmount t={t} className="text-[18px] font-[650]" />
        {t.status !== 'success' && <StatusTag status={t.status} />}
      </span>
    </button>
  );
}
