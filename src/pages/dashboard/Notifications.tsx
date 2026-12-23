import { CheckCheck, Coins, PiggyBank, Store, UserRound, type LucideIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import type { Notification } from '@shared/types';
import { Button } from '@/components/common/Button';
import { PageHeader } from '@/components/common/Page';
import { EmptyState, Resource, Skeleton } from '@/components/common/States';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { cn } from '@/lib/cn';
import { formatWhen } from '@/lib/format';
import { account } from '@/services/customer';

const ICONS: Record<Notification['kind'], LucideIcon> = { savings: PiggyBank, rewards: Coins, payments: Store, account: UserRound };
const markRead = (_key: string, id: string | null) => account.markRead(id);

export function Notifications() {
  const notifications = useResource<Notification[]>('/notifications');
  const navigate = useNavigate();
  const heading = useRef<HTMLDivElement>(null);
  const read = useAction(markRead);
  const unread = (notifications.data ?? []).some((n) => !n.readAt);
  useEffect(() => {
    heading.current?.focus();
  }, []);

  const open = (n: Notification) => {
    if (!n.readAt) void read.run(n.id);
    if (n.link) navigate(n.link);
  };
  return (
    <div ref={heading} tabIndex={-1} className="mx-auto max-w-[760px] outline-none">
      <PageHeader title="Notifications" back={{ to: '/home', label: 'Home' }} action={unread && <Button size="sm" variant="secondary" icon={CheckCheck} busy={read.busy} onClick={() => read.run(null)}>Mark all as read</Button>} />
      <Resource resource={notifications} skeleton={<div className="grid gap-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}</div>}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState object="gift" title="You are up to date">Milestones, payments and Auto Save results will appear here.</EmptyState>
          ) : (
            <ul className="grid gap-1">
              {list.map((n) => {
                const Icon = ICONS[n.kind];
                return (
                  <li key={n.id}>
                    <button type="button" onClick={() => open(n)} className="-mx-3 flex w-[calc(100%+24px)] items-start gap-4 rounded-[20px] px-3 py-4 text-left transition-colors duration-150 hover:bg-surface">
                      <span className={cn('grid size-14 shrink-0 place-items-center rounded-thumb', n.readAt ? 'bg-surface text-muted' : 'bg-accent text-on-accent')}><Icon size={24} aria-hidden />{!n.readAt && <span className="sr-only">Unread</span>}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-4"><span className="font-[650]">{n.title}</span><span className="shrink-0 text-label text-muted">{formatWhen(n.createdAt)}</span></span>
                        <span className="mt-0.5 block text-muted">{n.body}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )
        }
      </Resource>
    </div>
  );
}
