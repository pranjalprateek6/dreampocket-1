import { zodResolver } from '@hookform/resolvers/zod';
import { Trash2, Upload } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { changePasswordSchema, signupSchema, type ProfileInput } from '@shared/schemas';
import type { Theme } from '@shared/types';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/common/Button';
import { Choices, FormError, PasswordField, TextField, Toggle } from '@/components/common/Field';
import { PageHeader, Section } from '@/components/common/Page';
import { useAuth, useUser } from '@/context/AuthContext';
import { useAction } from '@/hooks/useAction';
import { toAvatar } from '@/lib/image';
import { PasswordRules } from '@/pages/auth/AuthPages';
import { account, auth } from '@/services/customer';

const update = (_key: string, input: ProfileInput) => account.updateProfile(input);
const nameForm = signupSchema.pick({ fullName: true });

export function SettingsPage() {
  const user = useUser();
  const { setUser } = useAuth();
  const save = useAction(update, setUser);
  return (
    <div className="mx-auto max-w-[760px]">
      <PageHeader title="Settings" back={{ to: '/profile', label: 'Profile' }} />
      <div className="grid gap-16">
        <PersonalDetails />
        <Section title="Theme">
          <Choices<Theme> label="Theme" value={user.theme} onChange={(theme) => save.run({ theme })} options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'system', label: 'Match my device' }]} />
        </Section>
        <Section title="Notifications">
          <div className="divide-y divide-line border-y border-line">
            <Toggle label="Savings" description="Milestones, completed goals and Auto Save" checked={user.notifySavings} disabled={save.busy} onChange={(notifySavings) => save.run({ notifySavings })} />
            <Toggle label="Rewards" description="Challenges, streaks, vouchers and cashback" checked={user.notifyRewards} disabled={save.busy} onChange={(notifyRewards) => save.run({ notifyRewards })} />
            <Toggle label="Payments" description="Successful, failed and refunded payments" checked={user.notifyPayments} disabled={save.busy} onChange={(notifyPayments) => save.run({ notifyPayments })} />
          </div>
          <p className="mt-4 text-label text-muted">These appear inside DreamPocket. The prototype sends no email or SMS.</p>
        </Section>
        <FormError message={save.error?.message} />
        {!user.isDemo && <PasswordForm />}
      </div>
    </div>
  );
}

function PersonalDetails() {
  const user = useUser();
  const { setUser } = useAuth();
  const file = useRef<HTMLInputElement>(null);
  const [pictureError, setPictureError] = useState<string | null>(null);
  const save = useAction(update, (next) => {
    setUser(next);
    toast.success('Profile saved');
  });
  const { register, handleSubmit, formState } = useForm<z.infer<typeof nameForm>>({ resolver: zodResolver(nameForm), values: { fullName: user.fullName } });

  const choosePicture = async (picked: File | undefined) => {
    if (!picked) return;
    setPictureError(null);
    try {
      await save.run({ avatarUrl: await toAvatar(picked) });
    } catch (error) {
      setPictureError((error as Error).message);
    }
  };

  return (
    <Section title="Your details">
      <div className="grid gap-8">
        <div className="flex flex-wrap items-center gap-5">
          <Avatar name={user.fullName} url={user.avatarUrl} size={96} />
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" aria-label="Choose a profile picture" onChange={(e) => { void choosePicture(e.target.files?.[0]); e.target.value = ''; }} />
          <Button variant="secondary" size="sm" icon={Upload} onClick={() => file.current?.click()}>{user.avatarUrl ? 'Change picture' : 'Add a picture'}</Button>
          {user.avatarUrl && <Button variant="quiet" size="sm" icon={Trash2} className="px-3 no-underline!" onClick={() => save.run({ avatarUrl: null })}>Remove</Button>}
        </div>
        <form noValidate onSubmit={handleSubmit((v) => save.run(v))} className="grid gap-5">
          <TextField label="Name" autoComplete="name" error={formState.errors.fullName?.message} {...register('fullName')} />
          <TextField label="Email" value={user.email} disabled hint="Your email is your login, so it cannot be changed here." readOnly />
          <FormError message={pictureError ?? save.error?.message} />
          <Button type="submit" className="justify-self-start" busy={save.busy} disabled={!formState.isDirty}>Save changes</Button>
        </form>
      </div>
    </Section>
  );
}

function PasswordForm() {
  const { register, handleSubmit, formState, control, reset } = useForm({ resolver: zodResolver(changePasswordSchema), defaultValues: { current: '', next: '' } });
  const next = useWatch({ control, name: 'next' });
  const change = useAction(useCallback((_key: string, v: { current: string; next: string }) => auth.changePassword(v), []), () => {
    toast.success('Password changed. Other devices have been signed out.');
    reset();
  });
  return (
    <Section title="Password">
        <form noValidate onSubmit={handleSubmit((v) => change.run(v))} className="grid gap-5">
          <PasswordField label="Current password" autoComplete="current-password" error={formState.errors.current?.message} {...register('current')} />
          <PasswordField label="New password" autoComplete="new-password" error={formState.errors.next?.message} {...register('next')} />
          <PasswordRules value={next} />
          <FormError message={change.error?.message} />
          <Button type="submit" className="justify-self-start" busy={change.busy}>Change password</Button>
        </form>
    </Section>
  );
}
