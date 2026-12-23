import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { formatPaise } from '@shared/money';
import { adminSchemas } from '@shared/schemas';
import type { AdminUser } from '@shared/types';
import { DataTable, Stacked, type Column } from '@/components/admin/DataTable';
import { Button } from '@/components/common/Button';
import { FormError, TextField } from '@/components/common/Field';
import { PageHeader, Tag } from '@/components/common/Page';
import { Sheet } from '@/components/common/Sheet';
import { Resource, Skeleton } from '@/components/common/States';
import { useAdminAction } from '@/hooks/useAdminAction';
import { useLast } from '@/hooks/useLast';
import { useResource } from '@/hooks/useResource';
import { formatDate, formatNumber, formatWhen } from '@/lib/format';
import { admin } from '@/services/admin';

export function AdminUsers() {
  const users = useResource<AdminUser[]>('/admin/users');
  const [managing, setManaging] = useState<string | null>(null);
  const columns: Column<AdminUser>[] = [
    { header: 'Name', cell: (u) => <Stacked title={<>{u.fullName} {u.role === 'admin' && <Tag>Admin</Tag>} {u.isDemo && <Tag>Demo</Tag>}</>} detail={u.email} /> },
    { header: 'Plan', cell: (u) => (u.planId === 'plus' ? <Tag tint="good">Plus</Tag> : 'Free') },
    { header: 'Wallet', align: 'right', cell: (u) => formatPaise(u.balancePaise) },
    { header: 'Goals', align: 'right', cell: (u) => u.goals },
    { header: 'DreamCoins', align: 'right', cell: (u) => formatNumber(u.coins) },
    { header: 'Last login', cell: (u) => (u.lastLoginAt ? formatWhen(u.lastLoginAt) : 'Never') },
    { header: 'Manage', quiet: true, cell: (u) => <Button size="sm" variant="secondary" aria-label={`Manage ${u.fullName}`} onClick={() => setManaging(u.id)}>Manage</Button> },
  ];
  return (
    <>
      <PageHeader title="Users" description="Demo accounts and people who signed up on this copy of DreamPocket." />
      <Resource resource={users} skeleton={<Skeleton className="h-96" />}>
        {(rows) => (
          <>
            <DataTable caption="Users" noun="user" rows={rows} columns={columns} rowKey={(u) => u.id} searchText={(u) => `${u.fullName} ${u.email} ${u.planId}`} />
            <ManageUser user={rows.find((u) => u.id === managing) ?? null} onClose={() => setManaging(null)} />
          </>
        )}
      </Resource>
    </>
  );
}

const signedWhole = z.string().transform((text, ctx) => {
  const clean = text.trim().replace(/,/g, '').replace('−', '-');
  if (!/^[+-]?\d{1,7}$/.test(clean)) {
    ctx.addIssue({ code: 'custom', message: 'Enter a whole number like 100 or -50.' });
    return z.NEVER;
  }
  return Number(clean);
});
const coinsForm = z.object({ delta: signedWhole, reason: z.string() }).pipe(adminSchemas.coins);

function ManageUser({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  const u = useLast(user);
  const plan = useAdminAction(admin.subscription, (_result, _id, action) => toast.success(action === 'grant' ? 'Plus is active for this user' : 'Plus has ended. Their goals are unchanged.'));
  const form = useForm<z.input<typeof coinsForm>, unknown, z.output<typeof coinsForm>>({ resolver: zodResolver(coinsForm), defaultValues: { delta: '', reason: '' } });
  const coins = useAdminAction(admin.adjustCoins, (_result, _id, { delta }) => {
    toast.success(`${delta > 0 ? 'Added' : 'Removed'} ${formatNumber(Math.abs(delta))} DreamCoins`);
    form.reset();
  });
  const close = () => {
    onClose();
    form.reset();
    plan.clearError();
    coins.clearError();
  };
  return (
    <Sheet open={user !== null} onClose={close} title={u?.fullName ?? 'User'}>
      {u && (
        <div className="grid gap-8">
          <p className="text-muted [overflow-wrap:anywhere]">{u.email}, joined {formatDate(u.createdAt)}</p>
          <section className="grid gap-3">
            <h3 className="firm text-title">Membership</h3>
            <div className="flex items-center justify-between gap-4 rounded-[20px] bg-surface py-3 pl-5 pr-3">
              <span>{u.planId === 'plus' ? 'DreamPocket Plus' : 'Free'}</span>
              {u.planId === 'plus' ? (
                <Button size="sm" variant="danger" busy={plan.busy} onClick={() => plan.run(u.id, 'expire')}>End Plus</Button>
              ) : (
                <Button size="sm" variant="secondary" busy={plan.busy} onClick={() => plan.run(u.id, 'grant')}>Give Plus</Button>
              )}
            </div>
            <FormError message={plan.error?.message} />
          </section>
          <form noValidate onSubmit={form.handleSubmit((v) => coins.run(u.id, v))} className="grid gap-3">
            <h3 className="firm text-title">DreamCoins: {formatNumber(u.coins)}</h3>
            <TextField label="Add or remove" inputMode="text" placeholder="100 or -50" error={form.formState.errors.delta?.message} {...form.register('delta')} />
            <TextField label="Reason, shown to the user" maxLength={100} error={form.formState.errors.reason?.message} {...form.register('reason')} />
            <FormError message={coins.error?.message} />
            <Button type="submit" busy={coins.busy}>Update DreamCoins</Button>
          </form>
        </div>
      )}
    </Sheet>
  );
}
