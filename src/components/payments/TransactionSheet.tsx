import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { formatPaise } from '@shared/money';
import type { Transaction } from '@shared/types';
import { Button } from '@/components/common/Button';
import { FormError } from '@/components/common/Field';
import { DetailRow, Tag } from '@/components/common/Page';
import { Sheet } from '@/components/common/Sheet';
import { pocketLabel, StatusTag, TransactionAmount, TYPE_LABELS } from '@/components/common/TransactionRow';
import { useAction } from '@/hooks/useAction';
import { formatDateTime, formatNumber } from '@/lib/format';
import { payments } from '@/services/customer';

const CASHBACK_TINT = { pending: 'warn', confirmed: 'good', rejected: 'bad' } as const;
export const CashbackTag = ({ status }: { status: keyof typeof CASHBACK_TINT }) => <Tag tint={CASHBACK_TINT[status]}>{status[0].toUpperCase() + status.slice(1)}</Tag>;

/** Everything about one transaction, with the refund and pending-payment controls. */
export function TransactionSheet({ transaction, onClose }: { transaction: Transaction | null; onClose: () => void }) {
  // Keep showing the last one while the sheet slides away.
  const [shown, setShown] = useState(transaction);
  if (transaction && transaction !== shown) setShown(transaction);
  return (
    <Sheet open={transaction !== null} onClose={onClose} title={shown?.description ?? 'Transaction'}>
      {shown && <Details t={shown} onChange={setShown} onClose={onClose} />}
    </Sheet>
  );
}

function Details({ t, onChange, onClose }: { t: Transaction; onChange: (t: Transaction) => void; onClose: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const refund = useAction(payments.refund, (result) => {
    toast.success(`${formatPaise(result.transaction.amountPaise)} returned to ${result.goal.name}`);
    onClose();
  });
  const settle = useAction(payments.settle, ({ transaction }) => {
    if (transaction.status === 'success') toast.success('Payment successful');
    else toast.error(transaction.metadata.failureReason ?? 'Payment failed');
    onChange(transaction);
  });
  const { listPaise = 0, discountPaise = 0, cashbackPaise = 0, failureReason } = t.metadata;
  const pocket = pocketLabel(t);

  return (
    <div className="grid gap-6">
      <div className="flex items-center justify-between gap-3">
        <TransactionAmount t={t} className="loud text-[clamp(48px,12vw,68px)]" />
        <StatusTag status={t.status} />
      </div>
      <dl className="divide-y divide-line border-y border-line">
        <DetailRow label="Type">{TYPE_LABELS[t.type]}</DetailRow>
        <DetailRow label="Date">{formatDateTime(t.createdAt)}</DetailRow>
        {pocket && <DetailRow label="Pocket">{pocket}</DetailRow>}
        {discountPaise > 0 && <DetailRow label="Price before discount">{formatPaise(listPaise)}</DetailRow>}
        {discountPaise > 0 && <DetailRow label="Demo discount">{formatPaise(discountPaise)}</DetailRow>}
        {t.cashbackStatus && cashbackPaise > 0 && <DetailRow label="Demo cashback">{formatPaise(cashbackPaise)} <CashbackTag status={t.cashbackStatus} /></DetailRow>}
        {t.type === 'redemption' && <DetailRow label="DreamCoins used">{formatNumber(Math.abs(t.coins))}</DetailRow>}
        <DetailRow label="Reference"><span className="font-normal text-muted">{t.id.slice(0, 13)}</span></DetailRow>
      </dl>
      {failureReason && t.status === 'failed' && <p className="text-muted">{failureReason} No money left your pocket.</p>}
      <FormError message={refund.error?.message ?? settle.error?.message} />

      {t.type === 'payment' && t.status === 'pending' && (
        <div className="grid gap-3">
          <p className="text-muted">Nothing has been deducted yet. In this demo, you decide what the bank says.</p>
          <div className="grid grid-cols-2 gap-3">
            <Button busy={settle.busy} onClick={() => settle.run(t.id, 'success')}>Approve</Button>
            <Button variant="secondary" disabled={settle.busy} onClick={() => settle.run(t.id, 'failed')}>Decline</Button>
          </div>
        </div>
      )}
      {t.type === 'payment' && t.status === 'success' &&
        (confirming ? (
          <div className="grid gap-3">
            <p className="text-muted">{formatPaise(t.amountPaise)} goes back to {t.goalName}. Cashback, DreamCoins and vouchers from this purchase are reversed.</p>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={() => setConfirming(false)}>Keep purchase</Button>
              <Button busy={refund.busy} onClick={() => refund.run(t.id)}>Refund</Button>
            </div>
          </div>
        ) : (
          <Button variant="secondary" onClick={() => setConfirming(true)}>Refund this payment</Button>
        ))}
      {t.goalId && <Link to={`/pockets/${t.goalId}`} onClick={onClose} className="justify-self-center font-[650] text-ink underline decoration-field-line hover:decoration-ink">Open {t.goalName}</Link>}
    </div>
  );
}
