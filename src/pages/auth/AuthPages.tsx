import { zodResolver } from '@hookform/resolvers/zod';
import { Check } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { loginSchema, signupSchema, type LoginInput, type SignupInput } from '@shared/schemas';
import type { CurrentUser } from '@shared/types';
import { SimulationNote } from '@/components/common/AppShell';
import { Button } from '@/components/common/Button';
import { FormError, PasswordField, TextField } from '@/components/common/Field';
import { Logo } from '@/components/common/Logo';
import { DreamObject } from '@/components/objects/DreamObject';
import { useAuth } from '@/context/AuthContext';
import { useDemoLogin } from '@/hooks/useDemoLogin';
import { cn } from '@/lib/cn';
import { OBJECT_TONE, type ObjectName } from '@/lib/objects';
import { auth } from '@/services/customer';
import type { ApiError } from '@/services/http';

/** A form beside a dream. The dream fills with colour as the form does. */
function AuthLayout({ title, object, fill, children, footer }: { title: string; object: ObjectName; fill: number; children: ReactNode; footer: ReactNode }) {
  const demo = useDemoLogin();
  return (
    <div className="flex min-h-dvh flex-col lg:grid lg:grid-cols-2">
      <title>{`${title} | DreamPocket`}</title>
      <aside data-tone={OBJECT_TONE[object]} className="field relative h-[260px] shrink-0 overflow-hidden lg:order-2 lg:h-auto lg:overflow-visible">
        <Link to="/welcome" className="absolute left-5 top-5 z-10 rounded-full sm:left-8 lg:hidden"><Logo /></Link>
        <div className="absolute inset-x-0 -bottom-10 grid place-items-center lg:sticky lg:top-0 lg:h-dvh">
          <DreamObject name={object} fill={fill} eager className="w-[290px] lg:w-[min(86%,88vh,780px)]" />
        </div>
      </aside>
      <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col px-5 pb-10 pt-9 sm:px-8 lg:pt-9">
        <Link to="/welcome" className="hidden w-fit rounded-full lg:block"><Logo /></Link>
        <div className="my-auto grid gap-8 lg:py-12">
          <h1 className="loud text-page">{title}</h1>
          {children}
          <div className="grid gap-5">
            <Button variant="secondary" busy={demo.busy} onClick={demo.enter}>Explore Demo</Button>
            <p className="text-center text-muted">{footer}</p>
          </div>
        </div>
        <SimulationNote className="mt-10 text-center" />
      </main>
    </div>
  );
}

function useAuthSubmit<T>(send: (input: T) => Promise<CurrentUser>) {
  const { signedIn } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const submit = async (input: T) => {
    setError(null);
    try {
      const user = await send(input);
      signedIn(user);
      navigate(user.role === 'admin' ? '/admin' : '/home', { replace: true });
    } catch (e) {
      setError((e as ApiError).message);
    }
  };
  return { submit, error };
}

const swap = 'font-[650] text-ink underline decoration-field-line hover:decoration-ink';

export function Login() {
  const { submit, error } = useAuthSubmit(auth.login);
  const { register, handleSubmit, formState, control } = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });
  const { email, password } = useWatch({ control });
  return (
    <AuthLayout title="Login" object="suitcase" fill={(/\S+@\S+\.\S+/.test(email ?? '') ? 0.5 : 0) + (password ? 0.5 : 0)} footer={<>New here? <Link to="/signup" className={swap}>Create an account</Link></>}>
      <form noValidate onSubmit={handleSubmit(submit)} className="grid gap-5">
        <TextField label="Email" type="email" autoComplete="email" error={formState.errors.email?.message} {...register('email')} />
        <PasswordField label="Password" autoComplete="current-password" error={formState.errors.password?.message} {...register('password')} />
        <FormError message={error} />
        <Button type="submit" busy={formState.isSubmitting}>Login</Button>
      </form>
    </AuthLayout>
  );
}

const RULES: [string, (v: string) => boolean][] = [
  ['8 characters or more', (v) => v.length >= 8],
  ['An uppercase letter', (v) => /[A-Z]/.test(v)],
  ['A lowercase letter', (v) => /[a-z]/.test(v)],
  ['A number', (v) => /\d/.test(v)],
];

export function PasswordRules({ value }: { value: string }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-label max-[359px]:grid-cols-1" aria-label="Password rules">
      {RULES.map(([label, test]) => {
        const met = test(value);
        return (
          <li key={label} className={cn('flex items-center gap-2', met ? 'font-[550] text-accent-ink' : 'text-muted')}>
            <Check size={16} aria-hidden className={met ? '' : 'opacity-30'} /> {label}
            <span className="sr-only">{met ? 'met' : 'not met yet'}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function Signup() {
  const { submit, error } = useAuthSubmit(auth.signup);
  const { register, handleSubmit, formState, control } = useForm<SignupInput>({ resolver: zodResolver(signupSchema), defaultValues: { fullName: '', email: '', password: '' } });
  const { fullName, email, password = '' } = useWatch({ control });
  const done = (fullName?.trim() ? 2 : 0) + (/\S+@\S+\.\S+/.test(email ?? '') ? 2 : 0) + RULES.filter(([, test]) => test(password)).length;
  return (
    <AuthLayout title="Create your account" object="controller" fill={done / 8} footer={<>Already have one? <Link to="/login" className={swap}>Login</Link></>}>
      <form noValidate onSubmit={handleSubmit(submit)} className="grid gap-5">
        <TextField label="Name" autoComplete="name" error={formState.errors.fullName?.message} {...register('fullName')} />
        <TextField label="Email" type="email" autoComplete="email" error={formState.errors.email?.message} {...register('email')} />
        <div className="grid gap-3.5">
          <PasswordField label="Password" autoComplete="new-password" error={formState.errors.password?.message} {...register('password')} />
          <PasswordRules value={password} />
        </div>
        <FormError message={error} />
        <Button type="submit" busy={formState.isSubmitting}>Create account</Button>
        <p className="text-label text-muted">No bank account, PAN or Aadhaar needed. Use a password you do not use anywhere else.</p>
      </form>
    </AuthLayout>
  );
}
