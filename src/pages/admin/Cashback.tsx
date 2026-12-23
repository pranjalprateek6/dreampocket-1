import { toast } from 'sonner';
import { formatPaise } from '@shared/money';
import type { AdminCashback } from '@shared/types';
import { DataTable, Stacked, type Column } from '@/components/admin/DataTable';
import { Button } from '@/components/common/Button';
import { FormError } from '@/components/common/Field';
import { PageHeader, TextLink } from '@/components/common/Page';
import { Resource, Skeleton } from '@/components/common/States';
import { CashbackTag } from '@/components/payments/TransactionSheet';
import { useAdminAction } from '@/hooks/useAdminAction';
import { useResource } from '@/hooks/useResource';
import { formatDateTime } from '@/lib/format';
import { admin } from '@/services/admin';

export function AdminCashbackPage() {
  const cashback = useResource<AdminCashback[]>('/admin/cashback');
  const decide = useAdminAction(admin.resolveCashback, (_result, _id, decision) => toast.success(decision === 'confirmed' ? 'Cashback confirmed and added to the user’s wallet' : 'Cashback rejected'));
  const columns: Column<AdminCashback>[] = [
    { header: 'Merchant', cell: (c) => <Stacked title={c.merchantName} detail={c.userName} /> },
    { header: 'Amount', align: 'right', cell: (c) => formatPaise(c.amountPaise) },
    { header: 'Purchased', cell: (c) => <span className="whitespace-nowrap">{formatDateTime(c.createdAt)}</span> },
    { header: 'Status', cell: (c) => <CashbackTag status={c.status} /> },
    { header: 'Note', cell: (c) => c.reason ?? (c.status === 'pending' ? 'Confirms by itself soon' : 'None') },
    {
      header: 'Decide', quiet: true,
      cell: (c) => c.status === 'pending' && (
        <span className="flex justify-end gap-2">
          <Button size="sm" disabled={decide.busy} aria-label={`Confirm ${formatPaise(c.amountPaise)} for ${c.userName}`} onClick={() => decide.run(c.id, 'confirmed')}>Confirm</Button>
          <Button size="sm" variant="danger" disabled={decide.busy} aria-label={`Reject ${formatPaise(c.amountPaise)} for ${c.userName}`} onClick={() => decide.run(c.id, 'rejected')}>Reject</Button>
        </span>
      ),
    },
  ];
  return (
    <>
      <PageHeader title="Cashback" description={<>Decide pending demo cashback early, or let the waiting time run out. Set percentages in <TextLink to="/admin/offers">Offers</TextLink> and the waiting time in <TextLink to="/admin/rewards">Rewards</TextLink>.</>} />
      <div className="mb-3"><FormError message={decide.error?.message} /></div>
      <Resource resource={cashback} skeleton={<Skeleton className="h-96" />}>
        {(rows) => <DataTable caption="Cashback" noun="record" rows={rows} columns={columns} rowKey={(c) => c.id} searchText={(c) => `${c.merchantName} ${c.userName} ${c.status}`} empty="Cashback from demo purchases appears here." />}
      </Resource>
    </>
  );
}
