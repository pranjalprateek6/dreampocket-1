import { useState } from 'react';
import { toast } from 'sonner';
import { GOAL_CATEGORY_LABELS } from '@shared/constants';
import { formatPaise, percentOf } from '@shared/money';
import type { AdminGoal, Goal } from '@shared/types';
import { DataTable, Stacked, type Column } from '@/components/admin/DataTable';
import { Button } from '@/components/common/Button';
import { Choices } from '@/components/common/Field';
import { PageHeader, Tag } from '@/components/common/Page';
import { ConfirmSheet } from '@/components/common/Sheet';
import { Resource, Skeleton } from '@/components/common/States';
import { useAdminAction } from '@/hooks/useAdminAction';
import { useLast } from '@/hooks/useLast';
import { useResource } from '@/hooks/useResource';
import { formatDate } from '@/lib/format';
import { admin } from '@/services/admin';

type Action = 'pause' | 'resume' | 'archive' | 'restore';
const STATUS: Record<Goal['status'], { label: string; tint: 'good' | 'warn' | 'neutral'; actions: Action[] }> = {
  active: { label: 'Active', tint: 'good', actions: ['pause', 'archive'] },
  paused: { label: 'Paused', tint: 'warn', actions: ['resume', 'archive'] },
  completed: { label: 'Complete', tint: 'neutral', actions: ['archive'] },
  archived: { label: 'Archived', tint: 'neutral', actions: ['restore'] },
};
const LABELS: Record<Action, string> = { pause: 'Pause', resume: 'Resume', archive: 'Archive', restore: 'Restore' };
const EXPLAIN: Record<Action, (g: AdminGoal) => string> = {
  pause: () => 'Saving into this goal and its Auto Save stop until it is resumed. The money stays in the pocket.',
  resume: () => 'The goal becomes active again. This is refused if the user has already reached the goal limit of their plan.',
  archive: (g) => (g.savedPaise > 0 ? `The ${formatPaise(g.savedPaise)} in this pocket goes back to the user’s unallocated balance.` : 'The goal moves to the user’s archive. They can restore it.'),
  restore: () => 'The goal comes back without money in it. It is paused if the user has already reached the goal limit of their plan.',
};
const VIEWS = [{ value: 'all', label: 'All' }, ...Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label }))] as { value: Goal['status'] | 'all'; label: string }[];

export function AdminGoals() {
  const goals = useResource<AdminGoal[]>('/admin/goals');
  const [view, setView] = useState<Goal['status'] | 'all'>('all');
  const [asking, setAsking] = useState<{ goal: AdminGoal; action: Action } | null>(null);
  const ask = useLast(asking);
  const change = useAdminAction(admin.goalAction, () => {
    toast.success('Goal updated');
    setAsking(null);
  });
  const columns: Column<AdminGoal>[] = [
    { header: 'Goal', cell: (g) => <Stacked title={g.name} detail={GOAL_CATEGORY_LABELS[g.category]} /> },
    { header: 'User', cell: (g) => <span className="whitespace-nowrap">{g.userName}</span> },
    { header: 'Saved', align: 'right', cell: (g) => formatPaise(g.savedPaise) },
    { header: 'Target', align: 'right', cell: (g) => formatPaise(g.targetPaise) },
    { header: 'Progress', align: 'right', cell: (g) => `${percentOf(g.savedPaise, g.targetPaise)}%` },
    { header: 'Target date', cell: (g) => <span className="whitespace-nowrap">{g.targetDate ? formatDate(g.targetDate) : 'None'}</span> },
    { header: 'Status', cell: (g) => <Tag tint={STATUS[g.status].tint}>{STATUS[g.status].label}</Tag> },
    {
      header: 'Change', quiet: true,
      cell: (g) => (
        <span className="flex justify-end gap-2">
          {STATUS[g.status].actions.map((action) => <Button key={action} size="sm" variant="secondary" aria-label={`${LABELS[action]} ${g.name} for ${g.userName}`} onClick={() => { change.clearError(); setAsking({ goal: g, action }); }}>{LABELS[action]}</Button>)}
        </span>
      ),
    },
  ];
  return (
    <>
      <PageHeader title="Savings goals" description="Goals across all users. Changes here follow the same rules as in the customer app." />
      <Resource resource={goals} skeleton={<Skeleton className="h-96" />}>
        {(rows) => (
          <DataTable
            key={view}
            caption="Savings goals"
            noun="goal"
            rows={view === 'all' ? rows : rows.filter((g) => g.status === view)}
            columns={columns}
            rowKey={(g) => g.id}
            searchText={(g) => `${g.name} ${g.userName} ${GOAL_CATEGORY_LABELS[g.category]}`}
            filters={<Choices label="Status" options={VIEWS} value={view} onChange={setView} />}
          />
        )}
      </Resource>
      <ConfirmSheet open={asking !== null} onClose={() => setAsking(null)} title={ask ? `${LABELS[ask.action]} ${ask.goal.name}?` : ''} confirmLabel={ask ? LABELS[ask.action] : ''} busy={change.busy} error={change.error?.message} onConfirm={() => asking && change.run(asking.goal.id, asking.action)}>
        {ask && <>This goal belongs to {ask.goal.userName}. {EXPLAIN[ask.action](ask.goal)}</>}
      </ConfirmSheet>
    </>
  );
}
