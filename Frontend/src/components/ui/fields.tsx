import { AlertCircle, ChevronDown, Eye, EyeOff } from 'lucide-react';
import { type ComponentProps, type ReactNode, useId, useState } from 'react';
import { cn } from '../../lib/cn.ts';

const control =
  'h-10 w-full rounded-lg border border-slate-200 bg-white text-sm text-slate-900 shadow-xs transition-colors placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-3 focus:ring-blue-500/15 focus:outline-none aria-invalid:border-red-400 aria-invalid:focus:border-red-500 aria-invalid:focus:ring-red-500/15';

interface InputProps extends ComponentProps<'input'> {
  /** An icon shown inside the field on the left. */
  icon?: ReactNode;
}

export function Input({ icon, className, ...props }: InputProps) {
  if (!icon) return <input className={cn(control, 'px-3', className)} {...props} />;
  return (
    <div className={cn('relative', className)}>
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
        {icon}
      </span>
      <input className={cn(control, 'pr-3 pl-9')} {...props} />
    </div>
  );
}

export function Select({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <div className={cn('relative', className)}>
      <select className={cn(control, 'appearance-none pr-9 pl-3')} {...props}>
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-400"
      />
    </div>
  );
}

/** A password input with a show/hide toggle, so people can check a long passphrase. */
export function PasswordInput({ className, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={cn('relative', className)}>
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        className={cn(control, 'pr-11 pl-3')}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-slate-400 hover:text-slate-600"
      >
        {visible ? (
          <EyeOff aria-hidden className="size-4" />
        ) : (
          <Eye aria-hidden className="size-4" />
        )}
      </button>
    </div>
  );
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(control, 'h-auto min-h-24 resize-y px-3 py-2 leading-relaxed', className)}
      {...props}
    />
  );
}

/** A visible label stacked above a control. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

/** Props to spread on the control inside a FormField. */
export interface ControlProps {
  id: string;
  required?: boolean;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
}

interface FormFieldProps {
  label: string;
  required?: boolean;
  /** Tag fields that aren't required as "Optional" (on by default; off for filters). */
  markOptional?: boolean;
  /** Shown in red and announced with the field; marks the control invalid. */
  error?: string;
  /** Help text, or a non-blocking notice, under the control. */
  hint?: ReactNode;
  children: (control: ControlProps) => ReactNode;
}

/**
 * A labelled form control with its error and hint wired up for assistive tech:
 * `<FormField label="Email" error={e}>{(props) => <Input {...props} />}</FormField>`
 */
export function FormField({
  label,
  required,
  markOptional = true,
  error,
  hint,
  children,
}: FormFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
        {required ? (
          <span aria-hidden className="ml-0.5 text-red-500">
            *
          </span>
        ) : (
          markOptional && (
            <span className="ml-1.5 text-xs font-normal text-slate-400">Optional</span>
          )
        )}
      </label>
      <div className="mt-1.5">
        {children({
          id,
          required,
          'aria-invalid': error ? true : undefined,
          'aria-describedby': describedBy,
        })}
      </div>
      {error && (
        <p id={errorId} className="mt-1.5 flex items-start gap-1.5 text-sm text-red-600">
          <AlertCircle aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          {error}
        </p>
      )}
      {hint && (
        <div id={hintId} className="mt-1.5 text-sm text-slate-500">
          {hint}
        </div>
      )}
    </div>
  );
}
