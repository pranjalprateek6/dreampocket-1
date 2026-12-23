import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { formatPaise } from '@shared/money';
import { adminSchemas } from '@shared/schemas';
import type { AdminSubscription, Plan } from '@shared/types';
import { DataTable, type Column } from '@/components/admin/DataTable';
import { EditForm } from '@/components/admin/formParts';
import { Button } from '@/components/common/Button';
import { AmountField, TextField } from '@/components/common/Field';
import { PageHeader, Panel, Section, Tag } from '@/components/common/Page';
import { ConfirmSheet } from '@/components/common/Sheet';
import { Resource, Skeleton } from '@/components/common/States';
import { useAdminAction } from '@/hooks/useAdminAction';
import { useLast } from '@/hooks/useLast';
import { useResource } from '@/hooks/useResource';
import { optionalWholeField, paiseToInput, rupeeOrZeroField } from '@/lib/forms';
import { formatDate } from '@/lib/format';
import { admin, type AdminConfig } from '@/services/admin';

const STATUS = { active: ['Active', 'good'], cancelled: ['Cancelled', 'warn'], expired: ['Ended', 'neutral'] } as const;

export function AdminMembership() {
  const config = useResource<AdminConfig>('/admin/config');
  const subscriptions = useResource<AdminSubscription[]>('/admin/subscriptions');
  const [ending, setEnding] = useState<AdminSubscription | null>(null);
  const shown = useLast(ending);
  const end = useAdminAction(admin.subscription, () => {
    toast.success('Plus has ended. The user keeps every goal.');
    setEnding(null);
  });
  const columns: Column<AdminSubscription>[] = [
    { header: 'User', cell: (s) => <span className="text-body font-[650]">{s.userName}</span> },
    { header: 'Price', align: 'right', cell: (s) => `${formatPaise(s.pricePaise)} a month` },
    { header: 'Started', cell: (s) => formatDate(s.startedAt) },
    { header: 'Period ends', cell: (s) => formatDate(s.currentPeriodEnd) },
    { header: 'Status', cell: (s) => <Tag tint={STATUS[s.status][1]}>{STATUS[s.status][0]}</Tag> },
    { header: 'Change', quiet: true, cell: (s) => s.status !== 'expired' && <Button size="sm" variant="danger" aria-label={`End Plus for ${s.userName}`} onClick={() => { end.clearError(); setEnding(s); }}>End now</Button> },
  ];
  return (
    <>
      <PageHeader title="Membership" description="Subscriptions are simulated. A new price applies to new members at once and to existing members when they renew." />
      <div className="grid gap-16">
        <Section title="Plans">
          <Resource resource={config} skeleton={<Skeleton className="h-64" />}>
            {({ plans }) => <div className="grid items-start gap-6 md:grid-cols-2">{plans.map((p) => <PlanForm key={`${p.id}:${p.pricePaise}:${p.maxActiveGoals}`} plan={p} />)}</div>}
          </Resource>
        </Section>
        <Section title="Subscriptions">
          <Resource resource={subscriptions} skeleton={<Skeleton className="h-64" />}>
            {(rows) => <DataTable caption="Subscriptions" noun="subscription" rows={rows} columns={columns} rowKey={(s) => s.id} searchText={(s) => `${s.userName} ${STATUS[s.status][0]}`} empty="Plus memberships appear here. You can give someone Plus from Users." />}
          </Resource>
        </Section>
      </div>
      <ConfirmSheet open={ending !== null} onClose={() => setEnding(null)} title={`End Plus for ${shown?.userName ?? 'this user'}?`} confirmLabel="End now" danger busy={end.busy} error={end.error?.message} onConfirm={() => ending && end.run(ending.userId, 'expire')}>
        They go back to Free at once. Every goal they have is kept, and they can go on saving into each one.
      </ConfirmSheet>
    </>
  );
}

const planForm = z.object({ pricePaise: rupeeOrZeroField, maxActiveGoals: optionalWholeField }).pipe(adminSchemas.plan);

function PlanForm({ plan: p }: { plan: Plan }) {
  const save = useAdminAction(admin.savePlan, () => toast.success(`${p.name} saved`));
  const { register, handleSubmit, formState: { errors } } = useForm<z.input<typeof planForm>, unknown, z.output<typeof planForm>>({
    resolver: zodResolver(planForm),
    defaultValues: { pricePaise: paiseToInput(p.pricePaise), maxActiveGoals: p.maxActiveGoals === null ? '' : String(p.maxActiveGoals) },
  });
  return (
    <Panel>
      <h3 className="firm mb-5 text-heading">{p.name}</h3>
      <EditForm onSubmit={handleSubmit((v) => save.run(p.id, v))} busy={save.busy} error={save.error?.message} submitLabel={`Save ${p.name}`}>
        <AmountField label="Price per month" readOnly={p.id === 'free'} hint={p.id === 'free' ? 'The Free plan always costs ₹0.' : undefined} error={errors.pricePaise?.message} {...register('pricePaise')} />
        <TextField label="Active goals allowed" inputMode="numeric" placeholder="No limit" hint="Leave empty for no limit" error={errors.maxActiveGoals?.message} {...register('maxActiveGoals')} />
      </EditForm>
    </Panel>
  );
}
