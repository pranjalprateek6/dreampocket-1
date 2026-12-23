import type { ReactNode } from 'react';
import { Controller, type Control, type FieldPathByValue, type FieldValues } from 'react-hook-form';
import { DEAL_CATEGORIES, DEAL_CATEGORY_LABELS } from '@shared/constants';
import { Button } from '@/components/common/Button';
import { FormError, Toggle } from '@/components/common/Field';

export function ToggleField<In extends FieldValues, Out>({ control, name, label, description }: { control: Control<In, unknown, Out>; name: FieldPathByValue<In, boolean>; label: string; description?: string }) {
  return <Controller control={control} name={name} render={({ field }) => <Toggle label={label} description={description} checked={field.value} onChange={field.onChange} />} />;
}

export const CategoryOptions = () => DEAL_CATEGORIES.map((c) => <option key={c} value={c}>{DEAL_CATEGORY_LABELS[c]}</option>);

export function EditForm({ onSubmit, busy, error, submitLabel, children }: { onSubmit: () => void; busy: boolean; error?: string; submitLabel: string; children: ReactNode }) {
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="grid gap-5">
      {children}
      <FormError message={error} />
      <Button type="submit" busy={busy}>{submitLabel}</Button>
    </form>
  );
}
