import { zodResolver } from '@hookform/resolvers/zod';
import { Play, Plus, Trash2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { formatPaise } from '@shared/money';
import { autoSaveSchema } from '@shared/schemas';
import type { AutoSaveRule, Goal } from '@shared/types';
import { Button, ButtonLink, IconButton } from '@/components/common/Button';
import { AmountField, FormError, SelectField, Toggle } from '@/components/common/Field';
import { PageHeader } from '@/components/common/Page';
import { ConfirmSheet, Sheet } from '@/components/common/Sheet';
import { EmptyState, Resource, Skeleton } from '@/components/common/States';
import { ObjectThumb } from '@/components/objects/DreamObject';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { rupeeField } from '@/lib/forms';
import { formatDue, formatWhen } from '@/lib/format';
import { goalObject } from '@/lib/objects';
import { savings } from '@/services/customer';

const form = autoSaveSchema.extend({ amountPaise: rupeeField });
const EVERY = { daily: 'every day', weekly: 'every week', monthly: 'every month' } as const;

export function AutoSave() {
  const rules = useResource<AutoSaveRule[]>('/autosave');
  const goals = useResource<Goal[]>('/goals');
  const [creating, setCreating] = useState(false);
  const active = (goals.data ?? []).filter((g) => g.status === 'active');
  return (
    <>
      <PageHeader
        title="Auto Save"
        back={{ to: '/pockets', label: 'Pockets' }}
        description="Move a set amount of demo money into a pocket on a schedule."
        action={active.length > 0 && !!rules.data?.length && <Button icon={Plus} onClick={() => setCreating(true)}>New Auto Save</Button>}
      />
      <Resource resource={rules} skeleton={<div className="grid gap-4"><Skeleton className="h-32" /><Skeleton className="h-32" /></div>}>
        {(list) =>
          list.length > 0 ? (
            <ul className="grid gap-x-24 lg:grid-cols-2">{list.map((r) => <li key={r.id} className="border-t border-line py-8"><RuleCard rule={r} goal={goals.data?.find((g) => g.id === r.goalId)} /></li>)}</ul>
          ) : (
            <EmptyState
              object="target"
              title="No Auto Save yet"
              action={active.length > 0 ? <Button icon={Plus} onClick={() => setCreating(true)}>New Auto Save</Button> : <ButtonLink to="/pockets/new">Create a pocket</ButtonLink>}
            >
              {active.length > 0 ? 'Small amounts on a schedule fill a pocket faster than occasional large ones.' : 'You need an active pocket for Auto Save to fill.'}
            </EmptyState>
          )
        }
      </Resource>
      <Sheet open={creating} onClose={() => setCreating(false)} title="New Auto Save">
        <RuleForm goals={active} onDone={() => setCreating(false)} />
      </Sheet>
    </>
  );
}

function RuleCard({ rule, goal }: { rule: AutoSaveRule; goal?: Goal }) {
  const [removing, setRemoving] = useState(false);
  const toggle = useAction(useCallback((_key: string, on: boolean) => savings.setAutoSave(rule.id, on), [rule.id]));
  const remove = useAction(useCallback(() => savings.deleteAutoSave(rule.id), [rule.id]), () => toast.success('Auto Save deleted'));
  const run = useAction(savings.runAutoSave, (r) => (r.saved ? toast.success(r.message) : toast.warning(r.message)));
  return (
    <article>
      <div className="flex items-start gap-5">
        {goal && <ObjectThumb name={goalObject(goal.icon)} tone={goal.tone} size={84} className="rounded-[20px]!" />}
        <div className="min-w-0 flex-1">
          <h2 className="num firm text-heading">{formatPaise(rule.amountPaise)} {EVERY[rule.frequency]}</h2>
          <p className="mt-1 text-muted">To {rule.goalName}, {rule.source === 'topup' ? 'topping up the wallet first' : 'from unallocated money'}</p>
        </div>
        <IconButton icon={Trash2} label="Delete this Auto Save" onClick={() => setRemoving(true)} className="-mr-2 -mt-1" />
      </div>
      <Toggle label={rule.active ? `Next save ${formatDue(rule.nextRunAt)}` : 'Paused'} description={rule.lastResult && rule.lastRunAt ? `${formatWhen(rule.lastRunAt)}: ${rule.lastResult}` : undefined} checked={rule.active} disabled={toggle.busy} onChange={(on) => toggle.run(on)} />
      <Button variant="secondary" size="sm" icon={Play} busy={run.busy} onClick={() => run.run(rule.id)} className="mt-2">Run it now</Button>
      {(run.error ?? toggle.error) && <p role="alert" className="mt-3 text-label text-danger">{(run.error ?? toggle.error)!.message}</p>}
      <ConfirmSheet open={removing} onClose={() => setRemoving(false)} title="Delete this Auto Save?" confirmLabel="Delete" danger busy={remove.busy} error={remove.error?.message} onConfirm={() => remove.run()}>
        Money already saved stays in {rule.goalName}.
      </ConfirmSheet>
    </article>
  );
}

function RuleForm({ goals, onDone }: { goals: Goal[]; onDone: () => void }) {
  const create = useAction(savings.createAutoSave, (rule) => {
    toast.success(`${formatPaise(rule.amountPaise)} will be saved ${EVERY[rule.frequency]}`);
    onDone();
  });
  const { register, handleSubmit, formState, control } = useForm<z.input<typeof form>, unknown, z.output<typeof form>>({
    resolver: zodResolver(form),
    defaultValues: { goalId: goals[0]?.id, amountPaise: '', frequency: 'weekly', source: 'unallocated' },
  });
  const source = useWatch({ control, name: 'source' });
  return (
    <form noValidate onSubmit={handleSubmit((v) => create.run(v))} className="grid gap-5">
      <SelectField label="Pocket" error={formState.errors.goalId?.message} {...register('goalId')}>
        {goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
      </SelectField>
      <AmountField label="Amount each time" error={formState.errors.amountPaise?.message} {...register('amountPaise')} />
      <SelectField label="How often" {...register('frequency')}>
        <option value="daily">Every day</option>
        <option value="weekly">Every week</option>
        <option value="monthly">Every month</option>
      </SelectField>
      <SelectField label="Where the money comes from" hint={source === 'topup' ? 'Demo money is added to your wallet, then saved.' : 'Skipped, with a notification, when you do not have enough.'} {...register('source')}>
        <option value="unallocated">My unallocated balance</option>
        <option value="topup">A simulated bank top-up</option>
      </SelectField>
      <FormError message={create.error?.message} />
      <Button type="submit" busy={create.busy}>Start Auto Save</Button>
    </form>
  );
}
