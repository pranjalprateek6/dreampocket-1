import { Search } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import type { HistoryFilter } from '@shared/constants';
import type { Transaction, TransactionPage } from '@shared/types';
import { Button } from '@/components/common/Button';
import { Choices } from '@/components/common/Field';
import { PageHeader } from '@/components/common/Page';
import { EmptyState, Resource, Skeleton } from '@/components/common/States';
import { TransactionRow } from '@/components/common/TransactionRow';
import { TransactionSheet } from '@/components/payments/TransactionSheet';
import { useResource } from '@/hooks/useResource';
import { formatDay, plural } from '@/lib/format';

const FILTERS: { value: HistoryFilter; label: string }[] = [
  { value: 'all', label: 'All' }, { value: 'deposits', label: 'Deposits' }, { value: 'payments', label: 'Payments' }, { value: 'savings', label: 'Savings' },
  { value: 'cashback', label: 'Cashback' }, { value: 'refunds', label: 'Refunds' }, { value: 'rewards', label: 'Rewards' },
];

function byDay(items: Transaction[]): [string, Transaction[]][] {
  const days = new Map<string, Transaction[]>();
  for (const t of items) {
    const day = formatDay(t.createdAt);
    days.set(day, [...(days.get(day) ?? []), t]);
  }
  return [...days];
}

export function History() {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDeferredValue(search.trim());
  const [open, setOpen] = useState<Transaction | null>(null);
  const transactions = useResource<TransactionPage>(`/transactions?${new URLSearchParams({ filter, q, page: String(page) })}`);
  return (
    <>
      <PageHeader title="History" description="Every simulated movement of money and DreamCoins." />
      <div className="mb-9 grid gap-4 lg:grid-cols-[1fr_320px] lg:items-center">
        <Choices label="Show" options={FILTERS} value={filter} onChange={(v) => { setFilter(v); setPage(1); }} />
        <label className="relative block">
          <span className="sr-only">Search transactions</span>
          <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" placeholder="Search by name or pocket" maxLength={80} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="control pl-12" />
        </label>
      </div>
      <Resource resource={transactions} skeleton={<div className="grid gap-3">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16" />)}</div>}>
        {({ items, pages, total }) =>
          items.length === 0 ? (
            <EmptyState object="coins" title={q ? `Nothing matches “${q}”` : 'Nothing here yet'}>
              {q ? 'Try a merchant or pocket name, or choose a different filter.' : 'Transactions of this kind will appear here once you make one.'}
            </EmptyState>
          ) : (
            <div className="grid gap-7 lg:gap-10">
              {byDay(items).map(([day, list]) => (
                <section key={day} className="grid gap-x-12 gap-y-3 lg:grid-cols-[200px_1fr]">
                  <h2 className="firm text-title lg:sticky lg:text-heading lg:top-[100px] lg:self-start lg:pt-4">{day}</h2>
                  <div className="grid gap-1">{list.map((t) => <TransactionRow key={t.id} t={t} onOpen={setOpen} timeOnly />)}</div>
                </section>
              ))}
              <div className="flex items-center justify-between gap-4 text-muted lg:pl-[248px]">
                <span>{plural(total, 'transaction')}</span>
                {pages > 1 && (
                  <span className="flex items-center gap-3">
                    <Button size="sm" variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Newer</Button>
                    <span className="num">{page} of {pages}</span>
                    <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Older</Button>
                  </span>
                )}
              </div>
            </div>
          )
        }
      </Resource>
      <TransactionSheet transaction={open} onClose={() => setOpen(null)} />
    </>
  );
}
