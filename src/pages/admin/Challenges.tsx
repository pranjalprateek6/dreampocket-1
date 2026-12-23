import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { CHALLENGE_KINDS, type ChallengeKind } from '@shared/constants';
import { formatPaise, parseRupees } from '@shared/money';
import { adminSchemas } from '@shared/schemas';
import type { Challenge } from '@shared/types';
import { DataTable, Stacked, type Column } from '@/components/admin/DataTable';
import { EditForm, ToggleField } from '@/components/admin/formParts';
import { Button } from '@/components/common/Button';
import { AmountField, SelectField, TextArea, TextField } from '@/components/common/Field';
import { CoinMark } from '@/components/common/Icons';
import { PageHeader, Tag } from '@/components/common/Page';
import { Sheet } from '@/components/common/Sheet';
import { Resource, Skeleton } from '@/components/common/States';
import { useAdminAction } from '@/hooks/useAdminAction';
import { useLast } from '@/hooks/useLast';
import { useResource } from '@/hooks/useResource';
import { paiseToInput, rupeeOrZeroField, wholeField } from '@/lib/forms';
import { formatNumber, plural } from '@/lib/format';
import { admin, type AdminConfig } from '@/services/admin';

const KINDS: Record<ChallengeKind, { label: string; target: string; goal: (c: Challenge) => string }> = {
  daily_amount: { label: 'Save an amount each day', target: 'Days to save on', goal: (c) => `${formatPaise(c.amountPaise)} on ${plural(c.target, 'day')}` },
  weekly_amount: { label: 'Save an amount each week', target: 'Weeks to save in', goal: (c) => `${formatPaise(c.amountPaise)} in ${plural(c.target, 'week')}` },
  streak: { label: 'Save on days in a row', target: 'Days in a row', goal: (c) => `${plural(c.target, 'day')} in a row` },
  goal_percent: { label: 'Bring a goal to a percentage', target: 'Percentage', goal: (c) => `One goal at ${c.target}%` },
  goal_complete: { label: 'Complete goals', target: 'Goals to complete', goal: (c) => `${plural(c.target, 'goal')} completed` },
  total_saved: { label: 'Save a total amount', target: 'Total to save', goal: (c) => `${formatPaise(c.target)} in total` },
};
const perPeriod = (kind: ChallengeKind) => kind === 'daily_amount' || kind === 'weekly_amount';

export function AdminChallenges() {
  const config = useResource<AdminConfig>('/admin/config');
  const [editing, setEditing] = useState<Challenge | 'new' | null>(null);
  const shown = useLast(editing);
  const columns: Column<Challenge>[] = [
    { header: 'Challenge', cell: (c) => <Stacked title={<>{c.title} {c.plusOnly && <Tag>Plus</Tag>}</>} detail={KINDS[c.kind].label} /> },
    { header: 'To finish', cell: (c) => KINDS[c.kind].goal(c) },
    { header: 'Time allowed', align: 'right', cell: (c) => plural(c.durationDays, 'day') },
    { header: 'Reward', align: 'right', cell: (c) => <span className="inline-flex items-center gap-1.5"><CoinMark size={18} />{formatNumber(c.rewardCoins)}</span> },
    { header: 'Status', cell: (c) => <Tag tint={c.active ? 'good' : 'neutral'}>{c.active ? 'Live' : 'Hidden'}</Tag> },
    { header: 'Edit', quiet: true, cell: (c) => <Button size="sm" variant="secondary" icon={Pencil} aria-label={`Edit ${c.title}`} onClick={() => setEditing(c)}>Edit</Button> },
  ];
  return (
    <>
      <PageHeader title="Challenges" description="Progress is worked out from each user’s savings, so an edit also changes challenges already under way." action={<Button icon={Plus} onClick={() => setEditing('new')}>New challenge</Button>} />
      <Resource resource={config} skeleton={<Skeleton className="h-96" />}>
        {({ challenges }) => <DataTable caption="Challenges" noun="challenge" rows={challenges} columns={columns} rowKey={(c) => c.id} searchText={(c) => `${c.title} ${KINDS[c.kind].label}`} />}
      </Resource>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={shown === 'new' ? 'New challenge' : 'Edit challenge'}>
        <ChallengeForm key={shown === 'new' ? 'new' : shown?.id} challenge={shown === 'new' ? null : shown} onDone={() => setEditing(null)} />
      </Sheet>
    </>
  );
}

const challengeForm = z
  .object({
    title: z.string(), description: z.string(), kind: z.enum(CHALLENGE_KINDS), amountPaise: rupeeOrZeroField, target: z.string(), durationDays: wholeField, rewardCoins: wholeField,
    plusOnly: z.boolean(), active: z.boolean(),
  })
  .transform((v, ctx) => {
    // The target counts days, weeks, goals or percent, except for a total, which is money.
    const target = v.kind === 'total_saved' ? parseRupees(v.target) : /^\d{1,6}$/.test(v.target.trim()) ? Number(v.target) : null;
    if (target === null || target < 1) {
      ctx.addIssue({ code: 'custom', path: ['target'], message: v.kind === 'total_saved' ? 'Enter an amount above ₹0.' : 'Enter a whole number above 0.' });
      return z.NEVER;
    }
    return { ...v, target };
  })
  .pipe(adminSchemas.challenge);

function ChallengeForm({ challenge: c, onDone }: { challenge: Challenge | null; onDone: () => void }) {
  const save = useAdminAction(admin.saveChallenge, () => {
    toast.success(c ? 'Challenge saved' : 'Challenge created');
    onDone();
  });
  const { register, handleSubmit, control, setValue, formState: { errors } } = useForm<z.input<typeof challengeForm>, unknown, z.output<typeof challengeForm>>({
    resolver: zodResolver(challengeForm),
    defaultValues: {
      title: c?.title ?? '', description: c?.description ?? '', kind: c?.kind ?? 'daily_amount', amountPaise: paiseToInput(c?.amountPaise ?? 0),
      target: c ? (c.kind === 'total_saved' ? paiseToInput(c.target) : String(c.target)) : '', durationDays: String(c?.durationDays ?? 30), rewardCoins: String(c?.rewardCoins ?? 100),
      plusOnly: c?.plusOnly ?? false, active: c?.active ?? true,
    },
  });
  const kind = useWatch({ control, name: 'kind' });
  const TargetField = kind === 'total_saved' ? AmountField : TextField;
  return (
    <EditForm onSubmit={handleSubmit((v) => save.run(v, c?.id ?? null))} busy={save.busy} error={save.error?.message} submitLabel={c ? 'Save challenge' : 'Create challenge'}>
      <TextField label="Title" placeholder="Save ₹50 daily for 30 days" maxLength={80} error={errors.title?.message} {...register('title')} />
      <SelectField label="Type" {...register('kind', { onChange: () => { setValue('amountPaise', '0'); setValue('target', ''); } })}>
        {CHALLENGE_KINDS.map((k) => <option key={k} value={k}>{KINDS[k].label}</option>)}
      </SelectField>
      <div className="grid items-start gap-5 sm:grid-cols-2">
        {perPeriod(kind) && <AmountField label={kind === 'daily_amount' ? 'Amount each day' : 'Amount each week'} error={errors.amountPaise?.message} {...register('amountPaise')} />}
        <TargetField label={KINDS[kind].target} inputMode="numeric" error={errors.target?.message} {...register('target')} />
        <TextField label="Time allowed, days" inputMode="numeric" error={errors.durationDays?.message} {...register('durationDays')} />
        <TextField label="Reward, DreamCoins" inputMode="numeric" error={errors.rewardCoins?.message} {...register('rewardCoins')} />
      </div>
      <TextArea label="Description" rows={2} maxLength={300} error={errors.description?.message} {...register('description')} />
      <div className="divide-y divide-line">
        <ToggleField control={control} name="plusOnly" label="Plus members only" />
        <ToggleField control={control} name="active" label="Show to users" />
      </div>
    </EditForm>
  );
}
