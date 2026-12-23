import { CalendarClock, Plus } from 'lucide-react';
import { useState } from 'react';
import { formatPaise } from '@shared/money';
import type { Goal, Overview } from '@shared/types';
import { ButtonLink } from '@/components/common/Button';
import { Choices } from '@/components/common/Field';
import { PageHeader } from '@/components/common/Page';
import { EmptyState, Resource, Skeleton } from '@/components/common/States';
import { AddMoneySheet, SaveSheet } from '@/components/pockets/MoneySheets';
import { PocketCard, UnallocatedPocket, Wall } from '@/components/pockets/PocketCard';
import { useResource } from '@/hooks/useResource';

const VIEWS = [
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'completed', label: 'Complete' },
  { value: 'archived', label: 'Archived' },
] as const;
type View = (typeof VIEWS)[number]['value'];

const EMPTY: Record<View, string> = {
  active: 'Name something you want, set a target, and start filling the pocket.',
  paused: 'Pause a pocket when you want to stop saving into it for a while.',
  completed: 'Goals you have filled and marked complete will be kept here.',
  archived: 'Archived pockets rest here. You can restore them at any time.',
};

export function Pockets() {
  const goals = useResource<Goal[]>('/goals');
  const overview = useResource<Overview>('/overview');
  const [view, setView] = useState<View>('active');
  const [sheet, setSheet] = useState<'add' | 'save' | null>(null);
  const unallocated = overview.data?.wallet.unallocatedPaise ?? 0;

  return (
    <>
      <PageHeader
        title="Pockets"
        description={overview.data && `${formatPaise(overview.data.wallet.balancePaise - unallocated)} saved across your pockets`}
        action={
          <div className="flex flex-wrap gap-3">
            <ButtonLink to="/pockets/auto-save" variant="secondary" icon={CalendarClock}>Auto Save</ButtonLink>
            <ButtonLink to="/pockets/new" icon={Plus}>New pocket</ButtonLink>
          </div>
        }
      />
      <Resource resource={goals} skeleton={<Skeleton className="h-[480px]" />}>
        {(list) => {
          const shown = list.filter((g) => g.status === view);
          return (
            <>
              <Choices label="Show pockets" value={view} onChange={setView} options={VIEWS.map((v) => ({ ...v, label: `${v.label} ${list.filter((g) => g.status === v.value).length}` }))} />
              {shown.length === 0 ? (
                <EmptyState
                  object={view === 'archived' ? 'gift' : 'target'}
                  title={`No ${VIEWS.find((v) => v.value === view)!.label.toLowerCase()} pockets`}
                  action={view === 'active' && <ButtonLink to="/pockets/new" icon={Plus}>Create a pocket</ButtonLink>}
                  className="mt-8"
                >
                  {EMPTY[view]}
                </EmptyState>
              ) : (
                <Wall className="mt-6">
                  {shown.map((g) => <PocketCard key={g.id} goal={g} />)}
                  {view === 'active' && overview.data && <UnallocatedPocket paise={unallocated} onAssign={() => setSheet('save')} />}
                </Wall>
              )}
              <SaveSheet open={sheet === 'save'} onClose={() => setSheet(null)} goals={list} unallocatedPaise={unallocated} onAddMoney={() => setSheet('add')} />
            </>
          );
        }}
      </Resource>
      <AddMoneySheet open={sheet === 'add'} onClose={() => setSheet(null)} />
    </>
  );
}
