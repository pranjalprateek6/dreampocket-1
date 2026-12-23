import { useState } from 'react';
import type { AdminTransaction, TransactionType } from '@shared/types';
import { DataTable, Stacked, type Column } from '@/components/admin/DataTable';
import { Choices } from '@/components/common/Field';
import { PageHeader } from '@/components/common/Page';
import { Resource, Skeleton } from '@/components/common/States';
import { pocketLabel, StatusTag, TransactionAmount, TYPE_LABELS } from '@/components/common/TransactionRow';
import { useResource } from '@/hooks/useResource';
import { formatDateTime } from '@/lib/format';

const TYPES = [{ value: 'all', label: 'All' }, ...Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }))] as { value: TransactionType | 'all'; label: string }[];

export function AdminTransactions() {
  const transactions = useResource<AdminTransaction[]>('/admin/transactions');
  const [type, setType] = useState<TransactionType | 'all'>('all');
  const columns: Column<AdminTransaction>[] = [
    { header: 'Transaction', cell: (t) => <Stacked title={t.description} detail={t.userName} /> },
    { header: 'Type', cell: (t) => TYPE_LABELS[t.type] },
    { header: 'Pocket', cell: (t) => pocketLabel(t) ?? 'Unallocated' },
    { header: 'Date', cell: (t) => <span className="whitespace-nowrap">{formatDateTime(t.createdAt)}</span> },
    { header: 'Status', cell: (t) => <StatusTag status={t.status} /> },
    { header: 'Amount', align: 'right', cell: (t) => <TransactionAmount t={t} className="text-body font-[650]" /> },
  ];
  return (
    <>
      <PageHeader title="Transactions" description="The latest 300 simulated transactions. They are a record, so they cannot be edited." />
      <Resource resource={transactions} skeleton={<Skeleton className="h-96" />}>
        {(rows) => (
          <DataTable
            key={type}
            caption="Transactions"
            noun="transaction"
            rows={type === 'all' ? rows : rows.filter((t) => t.type === type)}
            columns={columns}
            rowKey={(t) => t.id}
            searchText={(t) => `${t.description} ${t.userName} ${t.userEmail} ${pocketLabel(t) ?? ''} ${t.status}`}
            filters={<Choices label="Type" options={TYPES} value={type} onChange={setType} />}
          />
        )}
      </Resource>
    </>
  );
}
