import type { CoinEntry, RewardsView } from '@shared/types';
import { PageHeader } from '@/components/common/Page';
import { EmptyState, Resource, Skeleton } from '@/components/common/States';
import { useResource } from '@/hooks/useResource';
import { cn } from '@/lib/cn';
import { formatNumber, formatWhen } from '@/lib/format';

export function CoinHistory() {
  const history = useResource<CoinEntry[]>('/coins');
  const view = useResource<RewardsView>('/rewards');
  const coins = view.data?.coins;
  return (
    <div className="mx-auto max-w-[760px]">
      <PageHeader title="DreamCoins history" back={{ to: '/rewards', label: 'Rewards' }} description={coins && `${formatNumber(coins.earned)} earned and ${formatNumber(coins.redeemed)} redeemed, leaving ${formatNumber(coins.balance)}.`} />
      <Resource resource={history} skeleton={<Skeleton className="h-96" />}>
        {(entries) =>
          entries.length === 0 ? (
            <EmptyState object="coins" title="No DreamCoins yet">Save into a pocket, join a challenge or make a demo purchase to earn some.</EmptyState>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {entries.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-4 py-4">
                  <span className="min-w-0"><span className="block font-[650]">{e.description}</span><span className="text-label text-muted">{formatWhen(e.createdAt)}</span></span>
                  <span className="num shrink-0 text-right">
                    <span className={cn('block text-title font-[650]', e.delta > 0 && 'text-accent-ink')}>{e.delta > 0 ? '+' : '−'}{formatNumber(Math.abs(e.delta))}</span>
                    <span className="block text-label text-muted">{formatNumber(e.balanceAfter)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )
        }
      </Resource>
    </div>
  );
}
