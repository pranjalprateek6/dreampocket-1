import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { DEAL_CATEGORIES, DEAL_CATEGORY_LABELS } from '@shared/constants';
import { adminSchemas } from '@shared/schemas';
import type { AppSetting, MilestoneConfig, Reward } from '@shared/types';
import { DataTable, Stacked, type Column } from '@/components/admin/DataTable';
import { CategoryOptions, EditForm, ToggleField } from '@/components/admin/formParts';
import { Button } from '@/components/common/Button';
import { SelectField, TextArea, TextField } from '@/components/common/Field';
import { CoinMark } from '@/components/common/Icons';
import { PageHeader, Section, Tag } from '@/components/common/Page';
import { Sheet } from '@/components/common/Sheet';
import { Resource, Skeleton } from '@/components/common/States';
import { useAdminAction } from '@/hooks/useAdminAction';
import { useLast } from '@/hooks/useLast';
import { useResource } from '@/hooks/useResource';
import { optionalWholeField, wholeField } from '@/lib/forms';
import { formatNumber, plural } from '@/lib/format';
import { admin, type AdminConfig } from '@/services/admin';

export function AdminRewards() {
  const config = useResource<AdminConfig>('/admin/config');
  return (
    <>
      <PageHeader title="Rewards" description="What saving earns. Changes apply from now on and never take back what was already earned." />
      <Resource resource={config} skeleton={<Skeleton className="h-96" />}>
        {(data) => (
          <div className="grid gap-10">
            <Milestones config={data} />
            <Settings settings={data.settings} />
            <Vouchers rewards={data.rewards} />
          </div>
        )}
      </Resource>
    </>
  );
}

const EditButton = ({ label, onClick }: { label: string; onClick: () => void }) => <Button size="sm" variant="secondary" icon={Pencil} aria-label={label} onClick={onClick}>Edit</Button>;

function Milestones({ config }: { config: AdminConfig }) {
  const [editing, setEditing] = useState<MilestoneConfig | null>(null);
  const shown = useLast(editing);
  const title = (id: string | null) => config.rewards.find((r) => r.id === id)?.title ?? 'None';
  const columns: Column<MilestoneConfig>[] = [
    { header: 'Goal reaches', cell: (m) => <span className="num text-body font-[650]">{m.percent}%</span> },
    { header: 'DreamCoins', align: 'right', cell: (m) => formatNumber(m.coins) },
    { header: 'Voucher', cell: (m) => title(m.rewardId) },
    { header: 'Status', cell: (m) => <Tag tint={m.active ? 'good' : 'neutral'}>{m.active ? 'On' : 'Off'}</Tag> },
    { header: 'Edit', quiet: true, cell: (m) => <span className="flex justify-end"><EditButton label={`Edit the ${m.percent}% milestone`} onClick={() => setEditing(m)} /></span> },
  ];
  return (
    <Section title="Milestones">
      <DataTable caption="Milestones" noun="milestone" rows={config.milestones} columns={columns} rowKey={(m) => String(m.percent)} />
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={shown ? `${shown.percent}% milestone` : ''}>
        {shown && <MilestoneForm key={shown.percent} milestone={shown} rewards={config.rewards} onDone={() => setEditing(null)} />}
      </Sheet>
    </Section>
  );
}

const milestoneForm = z.object({ coins: wholeField, rewardId: z.string().transform((v) => v || null), active: z.boolean() }).pipe(adminSchemas.milestone);

function MilestoneForm({ milestone: m, rewards, onDone }: { milestone: MilestoneConfig; rewards: Reward[]; onDone: () => void }) {
  const save = useAdminAction(admin.saveMilestone, () => {
    toast.success('Milestone saved');
    onDone();
  });
  const { register, handleSubmit, control, formState: { errors } } = useForm<z.input<typeof milestoneForm>, unknown, z.output<typeof milestoneForm>>({
    resolver: zodResolver(milestoneForm),
    defaultValues: { coins: String(m.coins), rewardId: m.rewardId ?? '', active: m.active },
  });
  return (
    <EditForm onSubmit={handleSubmit((v) => save.run(m.percent, v))} busy={save.busy} error={save.error?.message} submitLabel="Save milestone">
      <TextField label="DreamCoins" inputMode="numeric" error={errors.coins?.message} {...register('coins')} />
      <SelectField label="Voucher" {...register('rewardId')}>
        <option value="">None</option>
        {rewards.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
      </SelectField>
      <ToggleField control={control} name="active" label="Give this reward" description="When off, goals pass this point without earning anything." />
    </EditForm>
  );
}

function Settings({ settings }: { settings: AppSetting[] }) {
  return (
    <Section title="DreamCoins and cashback rules">
      <ul className="divide-y divide-line border-y border-line">{settings.map((s) => <SettingRow key={`${s.key}:${s.value}`} setting={s} />)}</ul>
    </Section>
  );
}

const settingForm = z.object({ value: wholeField }).pipe(adminSchemas.setting);

function SettingRow({ setting: s }: { setting: AppSetting }) {
  const save = useAdminAction(admin.saveSetting, () => toast.success(`${s.label} saved`));
  const { register, handleSubmit, formState: { errors, isDirty } } = useForm<z.input<typeof settingForm>, unknown, z.output<typeof settingForm>>({
    resolver: zodResolver(settingForm),
    defaultValues: { value: String(s.value) },
  });
  const problem = errors.value?.message ?? save.error?.message;
  return (
    <li className="py-4">
      <form noValidate onSubmit={handleSubmit((v) => save.run(s.key, v.value))} className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <label htmlFor={`setting-${s.key}`} className="min-w-[220px] flex-1"><span className="block font-[650]">{s.label}</span><span className="block text-muted">{s.description}</span></label>
        <div className="flex items-center gap-2.5">
          <input id={`setting-${s.key}`} inputMode="numeric" autoComplete="off" aria-invalid={problem ? true : undefined} aria-describedby={problem ? `setting-${s.key}-error` : undefined} className="control num text-right" style={{ width: 120 }} {...register('value')} />
          <Button type="submit" variant="secondary" disabled={!isDirty} busy={save.busy}>Save</Button>
        </div>
        {problem && <p id={`setting-${s.key}-error`} role="alert" className="w-full text-label text-danger">{problem}</p>}
      </form>
    </li>
  );
}

function Vouchers({ rewards }: { rewards: Reward[] }) {
  const [editing, setEditing] = useState<Reward | 'new' | null>(null);
  const shown = useLast(editing);
  const columns: Column<Reward>[] = [
    { header: 'Voucher', cell: (r) => <Stacked title={<>{r.title} {r.plusOnly && <Tag>Plus</Tag>}</>} detail={r.brand} /> },
    { header: 'Category', cell: (r) => DEAL_CATEGORY_LABELS[r.category] },
    { header: 'Cost', align: 'right', cell: (r) => <span className="inline-flex items-center gap-1.5"><CoinMark size={18} />{formatNumber(r.coinCost)}</span> },
    { header: 'Stock', align: 'right', cell: (r) => (r.stock === null ? 'No limit' : formatNumber(r.stock)) },
    { header: 'Valid for', align: 'right', cell: (r) => plural(r.validDays, 'day') },
    { header: 'Status', cell: (r) => <Tag tint={r.active ? 'good' : 'neutral'}>{r.active ? 'Live' : 'Hidden'}</Tag> },
    { header: 'Edit', quiet: true, cell: (r) => <EditButton label={`Edit ${r.title}`} onClick={() => setEditing(r)} /> },
  ];
  return (
    <Section title="Vouchers" action={<Button size="sm" icon={Plus} onClick={() => setEditing('new')}>New voucher</Button>}>
      <DataTable caption="Vouchers" noun="voucher" rows={rewards} columns={columns} rowKey={(r) => r.id} searchText={(r) => `${r.title} ${r.brand} ${r.category}`} />
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={shown === 'new' ? 'New voucher' : 'Edit voucher'}>
        <VoucherForm key={shown === 'new' ? 'new' : shown?.id} reward={shown === 'new' ? null : shown} onDone={() => setEditing(null)} />
      </Sheet>
    </Section>
  );
}

const voucherForm = z
  .object({
    title: z.string(), brand: z.string(), category: z.enum(DEAL_CATEGORIES), description: z.string(), coinCost: wholeField, stock: optionalWholeField, validDays: wholeField,
    plusOnly: z.boolean(), active: z.boolean(),
  })
  .pipe(adminSchemas.reward);

function VoucherForm({ reward: r, onDone }: { reward: Reward | null; onDone: () => void }) {
  const save = useAdminAction(admin.saveReward, () => {
    toast.success(r ? 'Voucher saved' : 'Voucher created');
    onDone();
  });
  const { register, handleSubmit, control, formState: { errors } } = useForm<z.input<typeof voucherForm>, unknown, z.output<typeof voucherForm>>({
    resolver: zodResolver(voucherForm),
    defaultValues: {
      title: r?.title ?? '', brand: r?.brand ?? '', category: r?.category ?? 'shopping', description: r?.description ?? '', coinCost: r ? String(r.coinCost) : '', stock: r?.stock == null ? '' : String(r.stock),
      validDays: String(r?.validDays ?? 30), plusOnly: r?.plusOnly ?? false, active: r?.active ?? true,
    },
  });
  return (
    <EditForm onSubmit={handleSubmit((v) => save.run(v, r?.id ?? null))} busy={save.busy} error={save.error?.message} submitLabel={r ? 'Save voucher' : 'Create voucher'}>
      <TextField label="Title" placeholder="₹100 off dinner" maxLength={80} error={errors.title?.message} {...register('title')} />
      <div className="grid items-start gap-5 sm:grid-cols-2">
        <TextField label="Fictional brand" maxLength={60} error={errors.brand?.message} {...register('brand')} />
        <SelectField label="Category" {...register('category')}><CategoryOptions /></SelectField>
      </div>
      <div className="grid grid-cols-2 items-start gap-4 sm:grid-cols-3">
        <TextField label="DreamCoins" inputMode="numeric" error={errors.coinCost?.message} {...register('coinCost')} />
        <TextField label="Valid for, days" inputMode="numeric" error={errors.validDays?.message} {...register('validDays')} />
        <TextField label="Stock" inputMode="numeric" placeholder="No limit" error={errors.stock?.message} {...register('stock')} />
      </div>
      <TextArea label="Description" rows={2} maxLength={300} error={errors.description?.message} {...register('description')} />
      <div className="divide-y divide-line">
        <ToggleField control={control} name="plusOnly" label="Plus members only" />
        <ToggleField control={control} name="active" label="Show to users" />
      </div>
    </EditForm>
  );
}
