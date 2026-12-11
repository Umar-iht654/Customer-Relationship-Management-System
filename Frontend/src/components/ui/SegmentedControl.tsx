import { cn } from '../../lib/cn.ts';

interface SegmentedControlProps<T extends string> {
  label: string;
  value: T;
  options: readonly {
    value: T;
    label: string;
    title?: string;
    /** A count shown after the label (e.g. how many items the option holds). */
    count?: number;
    /** `danger` colours the count, for something needing attention (e.g. overdue). */
    tone?: 'danger';
  }[];
  onChange: (value: T) => void;
  className?: string;
}

/** A row of mutually exclusive options, as toggle buttons (the pressed one is selected). */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('inline-flex h-8 rounded-lg bg-surface-muted p-0.5', className)}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            title={option.title}
            onClick={() => onChange(option.value)}
            className={cn(
              'rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors',
              selected
                ? 'bg-surface text-fg shadow-xs ring-1 ring-line'
                : 'text-fg-muted hover:text-fg',
            )}
          >
            {option.label}
            {option.count !== undefined && (
              <>
                {' '}
                <span
                  className={cn(
                    'ml-0.5 rounded px-1 text-2xs tabular-nums',
                    option.tone === 'danger'
                      ? 'bg-danger-soft text-danger'
                      : selected
                        ? 'bg-surface-muted text-fg-muted'
                        : 'text-fg-subtle',
                  )}
                >
                  {option.count}
                </span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
