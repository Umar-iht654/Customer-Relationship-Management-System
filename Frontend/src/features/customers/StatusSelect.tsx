import { ChevronDown } from 'lucide-react';
import { getErrorMessage } from '../../api/errors.ts';
import type { Customer } from '../../api/types.ts';
import { useToast } from '../../components/feedback/toast.ts';
import { cn } from '../../lib/cn.ts';
import { useChangeCustomerStatus } from './hooks.ts';
import { isStatus, STATUS_DOT, STATUS_LABELS, STATUS_STYLES, STATUSES } from './labels.ts';

/**
 * The customer's pipeline stage as a badge you can change in place. A native select, so
 * it works with the keyboard and screen readers like any other form control.
 */
export function StatusSelect({ customer }: { customer: Customer }) {
  const changeStatus = useChangeCustomerStatus();
  const toast = useToast();
  const name = `${customer.firstName} ${customer.lastName}`;

  return (
    <div className="relative inline-flex">
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute top-1/2 left-2 size-1.5 -translate-y-1/2 rounded-full transition-colors duration-300',
          STATUS_DOT[customer.status],
        )}
      />
      <select
        aria-label={`Stage for ${name}`}
        value={customer.status}
        onChange={(event) => {
          const status = event.target.value;
          if (!isStatus(status) || status === customer.status) return;
          changeStatus.mutate(
            { customer, status },
            {
              onSuccess: () => toast({ title: `${name} moved to ${STATUS_LABELS[status]}` }),
              onError: (error) =>
                toast({
                  tone: 'error',
                  title: `Couldn't change ${name}'s stage`,
                  description: getErrorMessage(error),
                }),
            },
          );
        }}
        className={cn(
          'h-6 cursor-pointer appearance-none rounded-md pr-6 pl-5 text-xs font-medium transition-[background-color,color,box-shadow] duration-300 hover:ring-1 hover:ring-current/20 focus:ring-2 focus:ring-accent/40 focus:outline-none',
          STATUS_STYLES[customer.status],
        )}
      >
        {STATUSES.map((status) => (
          <option key={status} value={status}>
            {STATUS_LABELS[status]}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-1.5 size-3 -translate-y-1/2 opacity-60"
      />
    </div>
  );
}
