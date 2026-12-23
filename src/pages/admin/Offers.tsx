import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { DEAL_CATEGORIES, DEAL_CATEGORY_LABELS, OFFER_KINDS, type OfferKind } from '@shared/constants';
import { formatPaise } from '@shared/money';
import { adminSchemas } from '@shared/schemas';
import type { Merchant, Offer } from '@shared/types';
import { DataTable, Stacked, type Column } from '@/components/admin/DataTable';
import { CategoryOptions, EditForm, ToggleField } from '@/components/admin/formParts';
import { Button } from '@/components/common/Button';
import { AmountField, Choices, SelectField, TextArea, TextField } from '@/components/common/Field';
import { PageHeader, Tag } from '@/components/common/Page';
import { Sheet } from '@/components/common/Sheet';
import { Resource, Skeleton } from '@/components/common/States';
import { useAdminAction } from '@/hooks/useAdminAction';
import { useLast } from '@/hooks/useLast';
import { useResource } from '@/hooks/useResource';
import { bpsToInput, paiseToInput, percentField, rupeeOrZeroField, wholeField } from '@/lib/forms';
import { formatBps } from '@/lib/format';
import { admin, type AdminConfig } from '@/services/admin';

const KIND_LABELS: Record<OfferKind, string> = { cashback_percent: 'Percentage cashback', cashback_flat: 'Fixed cashback', discount_percent: 'Percentage discount', voucher: 'Voucher' };

function benefit(o: Offer): string {
  switch (o.kind) {
    case 'cashback_percent': return `${formatBps(o.rateBps)} cashback`;
    case 'discount_percent': return `${formatBps(o.rateBps)} off`;
    case 'cashback_flat': return `${formatPaise(o.flatPaise)} cashback`;
    case 'voucher': return o.rewardTitle ?? 'Voucher';
  }
}

const Live = ({ on }: { on: boolean }) => <Tag tint={on ? 'good' : 'neutral'}>{on ? 'Live' : 'Hidden'}</Tag>;

export function AdminOffers() {
  const config = useResource<AdminConfig>('/admin/config');
  const [tab, setTab] = useState<'offers' | 'merchants'>('offers');
  const [offer, setOffer] = useState<Offer | 'new' | null>(null);
  const [merchant, setMerchant] = useState<Merchant | 'new' | null>(null);
  const shownOffer = useLast(offer);
  const shownMerchant = useLast(merchant);

  const offerColumns: Column<Offer>[] = [
    { header: 'Offer', cell: (o) => <Stacked title={<>{o.title} {o.plusOnly && <Tag>Plus</Tag>}</>} detail={o.merchantName} /> },
    { header: 'Gives', cell: benefit },
    { header: 'Category', cell: (o) => DEAL_CATEGORY_LABELS[o.category] },
    { header: 'Minimum spend', align: 'right', cell: (o) => formatPaise(o.minSpendPaise) },
    { header: 'Used', align: 'right', cell: (o) => o.timesUsed },
    { header: 'Status', cell: (o) => <Live on={o.active} /> },
    { header: 'Edit', quiet: true, cell: (o) => <Button size="sm" variant="secondary" icon={Pencil} aria-label={`Edit ${o.title}`} onClick={() => setOffer(o)}>Edit</Button> },
  ];
  const merchantColumns: Column<Merchant>[] = [
    { header: 'Merchant', cell: (m) => <Stacked title={m.name} detail={DEAL_CATEGORY_LABELS[m.category]} /> },
    { header: 'Usual cashback', align: 'right', cell: (m) => formatBps(m.cashbackBps) },
    { header: 'Most per purchase', align: 'right', cell: (m) => formatPaise(m.cashbackCapPaise) },
    { header: 'Status', cell: (m) => <Live on={m.active} /> },
    { header: 'Edit', quiet: true, cell: (m) => <Button size="sm" variant="secondary" icon={Pencil} aria-label={`Edit ${m.name}`} onClick={() => setMerchant(m)}>Edit</Button> },
  ];

  return (
    <>
      <PageHeader
        title="Offers and cashback"
        description="Offers are illustrative. An activated offer competes with the merchant’s usual cashback, and the larger one applies."
        action={tab === 'offers' ? <Button icon={Plus} onClick={() => setOffer('new')}>New offer</Button> : <Button icon={Plus} onClick={() => setMerchant('new')}>New merchant</Button>}
      />
      <Choices label="Show" className="mb-4" value={tab} onChange={setTab} options={[{ value: 'offers', label: 'Offers' }, { value: 'merchants', label: 'Merchants and cashback rates' }]} />
      <Resource resource={config} skeleton={<Skeleton className="h-96" />}>
        {(data) => (
          <>
            {tab === 'offers' ? (
              <DataTable key="offers" caption="Offers" noun="offer" rows={data.offers} columns={offerColumns} rowKey={(o) => o.id} searchText={(o) => `${o.title} ${o.merchantName} ${o.category}`} />
            ) : (
              <DataTable key="merchants" caption="Merchants" noun="merchant" rows={data.merchants} columns={merchantColumns} rowKey={(m) => m.id} searchText={(m) => `${m.name} ${m.category}`} />
            )}
            <Sheet open={offer !== null} onClose={() => setOffer(null)} title={shownOffer === 'new' ? 'New offer' : 'Edit offer'}>
              <OfferForm key={shownOffer === 'new' ? 'new' : shownOffer?.id} offer={shownOffer === 'new' ? null : shownOffer} config={data} onDone={() => setOffer(null)} />
            </Sheet>
            <Sheet open={merchant !== null} onClose={() => setMerchant(null)} title={shownMerchant === 'new' ? 'New merchant' : 'Edit merchant'}>
              <MerchantForm key={shownMerchant === 'new' ? 'new' : shownMerchant?.id} merchant={shownMerchant === 'new' ? null : shownMerchant} onDone={() => setMerchant(null)} />
            </Sheet>
          </>
        )}
      </Resource>
    </>
  );
}

const offerForm = z
  .object({
    merchantId: z.string(), title: z.string(), description: z.string(), terms: z.string(), category: z.enum(DEAL_CATEGORIES), kind: z.enum(OFFER_KINDS),
    rateBps: percentField, flatPaise: rupeeOrZeroField, maxBenefitPaise: rupeeOrZeroField, minSpendPaise: rupeeOrZeroField,
    rewardId: z.string().transform((v) => v || null), usesPerUser: wholeField, plusOnly: z.boolean(), active: z.boolean(),
  })
  .pipe(adminSchemas.offer);

function OfferForm({ offer: o, config, onDone }: { offer: Offer | null; config: AdminConfig; onDone: () => void }) {
  const save = useAdminAction(admin.saveOffer, () => {
    toast.success(o ? 'Offer saved' : 'Offer created');
    onDone();
  });
  const { register, handleSubmit, control, setValue, formState: { errors } } = useForm<z.input<typeof offerForm>, unknown, z.output<typeof offerForm>>({
    resolver: zodResolver(offerForm),
    defaultValues: {
      merchantId: o?.merchantId ?? '', title: o?.title ?? '', description: o?.description ?? '', terms: o?.terms ?? '', category: o?.category ?? 'electronics', kind: o?.kind ?? 'cashback_percent',
      rateBps: bpsToInput(o?.rateBps ?? 0), flatPaise: paiseToInput(o?.flatPaise ?? 0), maxBenefitPaise: paiseToInput(o?.maxBenefitPaise ?? 0), minSpendPaise: paiseToInput(o?.minSpendPaise ?? 0),
      rewardId: o?.rewardId ?? '', usesPerUser: String(o?.usesPerUser ?? 1), plusOnly: o?.plusOnly ?? false, active: o?.active ?? true,
    },
  });
  const kind = useWatch({ control, name: 'kind' });
  const percentage = kind === 'cashback_percent' || kind === 'discount_percent';
  return (
    <EditForm onSubmit={handleSubmit((v) => save.run(v, o?.id ?? null))} busy={save.busy} error={save.error?.message} submitLabel={o ? 'Save offer' : 'Create offer'}>
      <TextField label="Title" placeholder="Up to 5% demo cashback" maxLength={80} error={errors.title?.message} {...register('title')} />
      <div className="grid items-start gap-5 sm:grid-cols-2">
        <SelectField label="Merchant" error={errors.merchantId?.message} {...register('merchantId')}>
          <option value="">Choose one</option>
          {config.merchants.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </SelectField>
        <SelectField label="Category" {...register('category')}><CategoryOptions /></SelectField>
      </div>
      <SelectField
        label="What it gives"
        {...register('kind', {
          // Clear the fields that no longer apply, so a hidden mistake can never block saving.
          onChange: () => (['rateBps', 'flatPaise', 'maxBenefitPaise'] as const).forEach((name) => setValue(name, '0')),
        })}
      >
        {OFFER_KINDS.map((k) => <option key={k} value={k}>{KIND_LABELS[k]}</option>)}
      </SelectField>
      <div className="grid items-start gap-5 sm:grid-cols-2">
        {percentage && <TextField label="Percentage" inputMode="decimal" error={errors.rateBps?.message} {...register('rateBps')} />}
        {percentage && <AmountField label="Most it can give" hint="₹0 means no limit" error={errors.maxBenefitPaise?.message} {...register('maxBenefitPaise')} />}
        {kind === 'cashback_flat' && <AmountField label="Cashback" error={errors.flatPaise?.message} {...register('flatPaise')} />}
        {kind === 'voucher' && (
          <SelectField label="Voucher" error={errors.rewardId?.message} {...register('rewardId')}>
            <option value="">Choose one</option>
            {config.rewards.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
          </SelectField>
        )}
        <AmountField label="Minimum spend" error={errors.minSpendPaise?.message} {...register('minSpendPaise')} />
        <TextField label="Uses per user" inputMode="numeric" error={errors.usesPerUser?.message} {...register('usesPerUser')} />
      </div>
      <TextArea label="Description" rows={2} maxLength={300} error={errors.description?.message} {...register('description')} />
      <TextArea label="Terms" rows={2} maxLength={300} error={errors.terms?.message} {...register('terms')} />
      <div className="divide-y divide-line">
        <ToggleField control={control} name="plusOnly" label="Plus members only" />
        <ToggleField control={control} name="active" label="Show to users" />
      </div>
    </EditForm>
  );
}

const merchantForm = z
  .object({ name: z.string(), category: z.enum(DEAL_CATEGORIES), cashbackBps: percentField, cashbackCapPaise: rupeeOrZeroField, active: z.boolean() })
  .pipe(adminSchemas.merchant);

function MerchantForm({ merchant: m, onDone }: { merchant: Merchant | null; onDone: () => void }) {
  const save = useAdminAction(admin.saveMerchant, () => {
    toast.success(m ? 'Merchant saved' : 'Merchant created');
    onDone();
  });
  const { register, handleSubmit, control, formState: { errors } } = useForm<z.input<typeof merchantForm>, unknown, z.output<typeof merchantForm>>({
    resolver: zodResolver(merchantForm),
    defaultValues: { name: m?.name ?? '', category: m?.category ?? 'shopping', cashbackBps: bpsToInput(m?.cashbackBps ?? 100), cashbackCapPaise: paiseToInput(m?.cashbackCapPaise ?? 10000), active: m?.active ?? true },
  });
  return (
    <EditForm onSubmit={handleSubmit((v) => save.run(v, m?.id ?? null))} busy={save.busy} error={save.error?.message} submitLabel={m ? 'Save merchant' : 'Create merchant'}>
      <TextField label="Name" maxLength={60} error={errors.name?.message} {...register('name')} />
      <SelectField label="Category" {...register('category')}><CategoryOptions /></SelectField>
      <div className="grid items-start gap-5 sm:grid-cols-2">
        <TextField label="Usual cashback, %" inputMode="decimal" error={errors.cashbackBps?.message} {...register('cashbackBps')} />
        <AmountField label="Most per purchase" error={errors.cashbackCapPaise?.message} {...register('cashbackCapPaise')} />
      </div>
      <ToggleField control={control} name="active" label="Show in Pay" />
    </EditForm>
  );
}
