import { Eye, EyeOff } from 'lucide-react';
import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface Shared {
  label: string;
  error?: string;
  hint?: ReactNode;
}

function useField({ error, hint }: Shared) {
  const id = useId();
  const note = error ?? hint;
  return { id, note, control: { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': note ? `${id}-note` : undefined } as const };
}

function Shell({ id, label, error, note, children }: { id: string; label: string; error?: string; note: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-label font-[650]">{label}</label>
      {children}
      {note && (
        <p id={`${id}-note`} role={error ? 'alert' : undefined} className={cn('text-label', error ? 'text-danger' : 'text-muted')}>{note}</p>
      )}
    </div>
  );
}

export function TextField({ label, error, hint, className, ...rest }: Shared & InputHTMLAttributes<HTMLInputElement>) {
  const f = useField({ label, error, hint });
  return (
    <Shell id={f.id} label={label} error={error} note={f.note}>
      <input {...rest} {...f.control} className={cn('control', className)} />
    </Shell>
  );
}

export function PasswordField({ label, error, hint, className, ...rest }: Shared & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const f = useField({ label, error, hint });
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <Shell id={f.id} label={label} error={error} note={f.note}>
      <div className="relative">
        <input {...rest} {...f.control} type={visible ? 'text' : 'password'} className={cn('control pr-12', className)} />
        <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)} className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-control text-muted hover:text-ink">
          <Icon size={20} aria-hidden />
        </button>
      </div>
    </Shell>
  );
}

export function TextArea({ label, error, hint, className, ...rest }: Shared & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const f = useField({ label, error, hint });
  return (
    <Shell id={f.id} label={label} error={error} note={f.note}>
      <textarea rows={3} {...rest} {...f.control} className={cn('control resize-none py-3', className)} />
    </Shell>
  );
}

export function SelectField({ label, error, hint, className, children, ...rest }: Shared & SelectHTMLAttributes<HTMLSelectElement>) {
  const f = useField({ label, error, hint });
  return (
    <Shell id={f.id} label={label} error={error} note={f.note}>
      <select {...rest} {...f.control} className={cn('control', className)}>{children}</select>
    </Shell>
  );
}

/** Rupee entry. `large` is for screens where the amount is the main decision: the figure is typed at headline size. */
export function AmountField({ label, error, hint, large, className, ...rest }: Shared & { large?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  const f = useField({ label, error, hint });
  const input = { inputMode: 'decimal', autoComplete: 'off', placeholder: '0', ...rest, ...f.control } as const;
  if (!large) {
    return (
      <Shell id={f.id} label={label} error={error} note={f.note}>
        <div className="relative">
          <span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">₹</span>
          <input {...input} className={cn('control num pl-9', className)} />
        </div>
      </Shell>
    );
  }
  return (
    <Shell id={f.id} label={label} error={error} note={f.note}>
      <div className="flex items-baseline gap-[0.06em] border-b-2 border-field-line text-[clamp(56px,15vw,84px)] transition-colors duration-150 focus-within:border-accent-ink has-aria-invalid:border-danger">
        <span aria-hidden className="loud text-muted">₹</span>
        <input {...input} className={cn('amount-input', className)} />
      </div>
    </Shell>
  );
}

export function Toggle({ label, description, checked, onChange, disabled }: { label: string; description?: string; checked: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <label className={cn('flex cursor-pointer items-center justify-between gap-6 py-4', disabled && 'cursor-default opacity-50')}>
      <span>
        <span className="block font-[650]">{label}</span>
        {description && <span className="block text-label text-muted">{description}</span>}
      </span>
      <span className="relative shrink-0">
        <input type="checkbox" role="switch" className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span className="block h-8 w-14 rounded-full bg-field-line transition-colors duration-150 peer-checked:bg-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-accent-ink" />
        <span className="absolute left-1 top-1 size-6 rounded-full bg-white transition-transform duration-150 ease-out peer-checked:translate-x-6" />
      </span>
    </label>
  );
}

export interface Choice<T extends string> {
  value: T;
  label: string;
}

/** A single choice from a short list, scrolling sideways when it does not fit. */
export function Choices<T extends string>({ label, options, value, onChange, className }: { label: string; options: readonly Choice<T>[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('-mx-5 flex gap-1 overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-11 shrink-0 rounded-full px-5 text-label font-[650] transition-[background-color,color,scale] duration-150 active:scale-[0.96]',
            o.value === value ? 'bg-ink text-ground' : 'text-muted hover:bg-raised hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function FormError({ message }: { message?: string | null }) {
  return message ? <p role="alert" className="rounded-control border-[1.5px] border-danger px-4 py-3 text-label font-[550] text-danger">{message}</p> : null;
}
