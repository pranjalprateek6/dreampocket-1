import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { GOAL_CATEGORIES, GOAL_CATEGORY_LABELS, GOAL_TONES, type GoalCategory, type GoalIcon as GoalIconName, type GoalTone } from '@shared/constants';
import { istDay } from '@shared/dates';
import { formatPaise, parseRupees } from '@shared/money';
import { goalEditSchema, goalSchema } from '@shared/schemas';
import type { Goal, GoalDetail, MembershipView } from '@shared/types';
import { Button, ButtonLink } from '@/components/common/Button';
import { AmountField, FormError, SelectField, TextArea, TextField } from '@/components/common/Field';
import { PageHeader } from '@/components/common/Page';
import { Resource, Skeleton } from '@/components/common/States';
import { DreamObject, ObjectThumb, PaintedObject } from '@/components/objects/DreamObject';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { cn } from '@/lib/cn';
import { paiseToInput, rupeeField } from '@/lib/forms';
import { plural } from '@/lib/format';
import { GOAL_CHOICES, goalObject, OBJECT_TONE, OBJECTS, type FieldTone } from '@/lib/objects';
import { savings } from '@/services/customer';

const DEFAULT_ICON: Record<GoalCategory, GoalIconName> = {
  technology: 'laptop', gaming: 'gamepad', travel: 'plane', shopping: 'shopping-bag', education: 'graduation', emergency: 'shield', vehicle: 'car', other: 'target',
};
const TONE_NAMES: Record<GoalTone, string> = {
  ultramarine: 'Ultramarine', sea: 'Sea', plum: 'Plum', forest: 'Forest', coral: 'Coral', marigold: 'Marigold', blush: 'Blush', lilac: 'Lilac', sky: 'Sky', pista: 'Pista',
};
/** Every object has a colour of its own, except the coins, which no pocket uses. */
const ownTone = (icon: GoalIconName): GoalTone => {
  const tone: FieldTone = OBJECT_TONE[goalObject(icon)];
  return tone === 'ink' ? 'lilac' : tone;
};

const dateField = z.string().transform((v) => v || null);
const newForm = goalSchema.omit({ targetPaise: true }).extend({ targetPaise: rupeeField, targetDate: dateField.pipe(goalSchema.shape.targetDate) });
const editForm = goalEditSchema.omit({ targetPaise: true }).extend({ targetPaise: rupeeField, targetDate: dateField.pipe(goalEditSchema.shape.targetDate) });
type FormIn = z.input<typeof newForm>;
type FormOut = z.output<typeof newForm>;

export function NewGoal() {
  const membership = useResource<MembershipView>('/membership');
  return (
    <>
      <PageHeader title="New pocket" back={{ to: '/pockets', label: 'Pockets' }} description="Choose something worth saving for." />
      <Resource resource={membership} skeleton={<Skeleton className="h-96" />}>
        {({ plan, activeGoals }) =>
          plan.maxActiveGoals !== null && activeGoals >= plan.maxActiveGoals ? (
            <div className="grid items-center gap-x-16 gap-y-8 lg:grid-cols-[1fr_1.1fr]">
              <div className="grid gap-4">
                <h2 className="firm text-figure">Your Free plan is full</h2>
                <p className="max-w-[52ch] text-title leading-snug text-muted">
                  Free includes {plural(plan.maxActiveGoals, 'active goal')} and you have {activeGoals}. Existing goals stay as they are. To add another, upgrade to Plus or {activeGoals === 1 ? 'complete, pause or archive this one' : 'bring your active goals below the limit'}.
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <ButtonLink to="/profile/membership">See DreamPocket Plus</ButtonLink>
                  <ButtonLink to="/pockets" variant="secondary">Back to pockets</ButtonLink>
                </div>
              </div>
              <ul aria-hidden className="grid grid-cols-4 overflow-hidden rounded-sheet max-lg:order-first">
                {OBJECTS.filter((o) => o !== 'coins' && o !== 'tiffin').slice(0, 12).map((o) => <li key={o} data-tone={OBJECT_TONE[o]} className="field grid aspect-square place-items-center"><PaintedObject name={o} small className="w-[88%]" /></li>)}
              </ul>
            </div>
          ) : (
            <GoalForm />
          )
        }
      </Resource>
    </>
  );
}

export function EditGoal() {
  const { id = '' } = useParams();
  const detail = useResource<GoalDetail>(`/goals/${id}`);
  return (
    <>
      <PageHeader title="Edit pocket" back={{ to: `/pockets/${id}`, label: detail.data?.goal.name ?? 'Pocket' }} />
      <Resource resource={detail} skeleton={<Skeleton className="h-96" />}>{({ goal }) => <GoalForm key={goal.id} goal={goal} />}</Resource>
    </>
  );
}

function GoalForm({ goal }: { goal?: Goal }) {
  const navigate = useNavigate();
  const create = useAction(savings.createGoal, (created) => {
    toast.success(`${created.name} pocket created`);
    navigate(`/pockets/${created.id}`, { replace: true });
  });
  const editAction = useCallback((_key: string, id: string, input: FormOut) => savings.editGoal(id, input), []);
  const edit = useAction(editAction, (result) => {
    toast.success(result.milestones.length ? `Changes saved. ${result.goal.name} reached ${result.milestones.at(-1)!.percent}%.` : 'Changes saved');
    navigate(`/pockets/${result.goal.id}`, { replace: true });
  });
  const { register, handleSubmit, control, formState, setValue } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(goal ? editForm : newForm),
    defaultValues: goal
      ? { name: goal.name, description: goal.description, category: goal.category, icon: goal.icon, tone: goal.tone, targetPaise: paiseToInput(goal.targetPaise), targetDate: goal.targetDate ?? '' }
      : { name: '', description: '', category: 'technology', icon: 'laptop', tone: 'sky', targetPaise: '', targetDate: '' },
  });
  const live = useWatch({ control });
  const { errors } = formState;
  const busy = create.busy || edit.busy;
  const target = parseRupees(live.targetPaise ?? '') ?? 0;
  /** An object brings its own colour, unless one was already picked by hand. */
  const choose = (icon: GoalIconName, picked = false) => {
    if (!picked) setValue('icon', icon);
    if (!formState.dirtyFields.tone) setValue('tone', ownTone(icon));
  };
  const tomorrow = istDay(new Date(Date.now() + 86_400_000));

  return (
    <form noValidate onSubmit={handleSubmit((v) => (goal ? edit.run(goal.id, v) : create.run(v)))} className="grid items-start gap-10 lg:grid-cols-[1fr_1fr] lg:gap-20">
      <div data-tone={live.tone} aria-hidden className="field relative overflow-hidden transition-colors duration-300 max-lg:-mx-5 max-lg:flex max-lg:items-center max-lg:justify-between sm:max-lg:mx-0 lg:sticky lg:top-[100px] lg:order-2 lg:rounded-sheet">
        <div className="min-w-0 p-6 max-lg:flex-1 lg:p-9">
          <p className="firm -mb-1.5 truncate pb-1.5 text-heading lg:text-figure">{live.name || 'Your pocket'}</p>
          <p className="num mt-1 text-muted lg:text-title">{formatPaise(goal?.savedPaise ?? 0)} of {formatPaise(target)}</p>
        </div>
        <DreamObject key={live.icon} name={goalObject(live.icon ?? 'target')} fill={goal && target > 0 ? goal.savedPaise / target : 0} eager className="max-lg:w-[190px] max-lg:shrink-0 lg:mx-auto lg:-mt-4 lg:w-[min(92%,58dvh)]" />
      </div>
      <div className="grid gap-7">
        <TextField label="What are you saving for?" placeholder="Goa trip" maxLength={60} error={errors.name?.message} {...register('name')} />
        <div className="grid gap-7 sm:grid-cols-2 sm:gap-5">
          <AmountField label="Target amount" disabled={goal?.status === 'completed'} error={errors.targetPaise?.message} {...register('targetPaise')} />
          <TextField label="Target date (optional)" type="date" min={goal ? undefined : tomorrow} error={errors.targetDate?.message} {...register('targetDate')} />
        </div>
        <SelectField
          label="Category"
          {...register('category', {
            onChange: (e) => {
              // Suggest a matching object until the person picks their own.
              if (!formState.dirtyFields.icon) choose(DEFAULT_ICON[e.target.value as GoalCategory]);
            },
          })}
        >
          {GOAL_CATEGORIES.map((c) => <option key={c} value={c}>{GOAL_CATEGORY_LABELS[c]}</option>)}
        </SelectField>
        <Controller
          control={control}
          name="icon"
          render={({ field }) => (
            <Swatches legend="What it looks like">
              {GOAL_CHOICES.map(({ icon, label }) => {
                const selected = goalObject(field.value) === goalObject(icon);
                return (
                  <SwatchButton key={icon} label={label} selected={selected} onClick={() => { setValue('icon', icon, { shouldDirty: true }); choose(icon, true); }}>
                    <ObjectThumb name={goalObject(icon)} tone={selected ? live.tone : undefined} size={72} />
                  </SwatchButton>
                );
              })}
            </Swatches>
          )}
        />
        <Controller
          control={control}
          name="tone"
          render={({ field }) => (
            <Swatches legend="Colour" round>
              {GOAL_TONES.map((tone) => <SwatchButton key={tone} tone={tone} label={TONE_NAMES[tone]} selected={field.value === tone} onClick={() => field.onChange(tone)}><span className="block size-12 rounded-full bg-tone" /></SwatchButton>)}
            </Swatches>
          )}
        />
        <TextArea label="Note to yourself (optional)" maxLength={300} error={errors.description?.message} {...register('description')} />
        <FormError message={create.error?.message ?? edit.error?.message} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" busy={busy}>{goal ? 'Save changes' : 'Create pocket'}</Button>
          <Button variant="secondary" onClick={() => navigate(goal ? `/pockets/${goal.id}` : '/pockets')}>Cancel</Button>
        </div>
      </div>
    </form>
  );
}

function Swatches({ legend, children, round }: { legend: string; children: ReactNode; round?: boolean }) {
  return (
    <fieldset>
      <legend className="mb-3 text-label font-[650]">{legend}</legend>
      <div className={round ? 'grid w-fit grid-cols-5 gap-3.5' : 'flex flex-wrap gap-2.5'}>{children}</div>
    </fieldset>
  );
}

function SwatchButton({ label, selected, tone, children, onClick }: { label: string; selected: boolean; tone?: GoalTone; children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={selected} data-tone={tone} onClick={onClick} className={cn('outline-offset-3 transition-[scale] duration-150 active:scale-[0.96]', tone ? 'rounded-full' : 'rounded-thumb', selected && 'outline-3 outline-ink')}>
      {children}
    </button>
  );
}
