import { AlertCircle, ChevronDown, Eye, EyeOff } from 'lucide-react';
import { type ComponentProps, type ReactNode, useId, useState } from 'react';
import { cn } from '../../lib/cn.ts';

const controlBase =
  'w-full rounded-lg border border-line-strong bg-surface text-sm text-fg shadow-xs transition-[border-color,box-shadow] placeholder:text-fg-subtle hover:border-fg-faint focus:border-accent focus:ring-3 focus:ring-accent/15 focus:outline-none disabled:bg-surface-subtle disabled:text-fg-subtle aria-invalid:border-danger aria-invalid:focus:ring-danger/15';

/** A single-line control's classes; `compact` for toolbars and dense filter rows. */
const control = (compact?: boolean) => cn(controlBase, compact ? 'h-8' : 'h-9');

interface InputProps extends ComponentProps<'input'> {
  /** An icon shown inside the field on the left. */
  icon?: ReactNode;
  compact?: boolean;
}

export function Input({ icon, compact, className, ...props }: InputProps) {
  if (!icon) return <input className={cn(control(compact), 'px-3', className)} {...props} />;
  return (
    <div className={cn('relative', className)}>
      <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-fg-subtle">
        {icon}
      </span>
      <input className={cn(control(compact), 'pr-3 pl-8')} {...props} />
    </div>
  );
}

export function Select({
  className,
  compact,
  children,
  ...props
}: ComponentProps<'select'> & { compact?: boolean }) {
  return (
    <div className={cn('relative', className)}>
      <select className={cn(control(compact), 'appearance-none pr-8 pl-3')} {...props}>
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-fg-subtle"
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
        className={cn(control(), 'pr-11 pl-3')}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-fg-subtle hover:text-fg"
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
      className={cn(controlBase, 'min-h-24 resize-y px-3 py-2 leading-relaxed', className)}
      {...props}
    />
  );
}

/** A visible label stacked above a control. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-fg">{label}</span>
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
      <label htmlFor={id} className="text-sm font-medium text-fg">
        {label}
        {required ? (
          <span aria-hidden className="ml-0.5 text-danger">
            *
          </span>
        ) : (
          markOptional && (
            <span className="ml-1.5 text-xs font-normal text-fg-subtle">Optional</span>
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
        <p id={errorId} className="mt-1.5 flex items-start gap-1.5 text-xs text-danger">
          <AlertCircle aria-hidden className="mt-px size-3.5 shrink-0" />
          {error}
        </p>
      )}
      {hint && (
        <div id={hintId} className="mt-1.5 text-xs text-fg-muted">
          {hint}
        </div>
      )}
    </div>
  );
}
