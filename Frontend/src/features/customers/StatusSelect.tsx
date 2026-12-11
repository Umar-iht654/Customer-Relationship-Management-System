import { ChevronDown } from 'lucide-react';
import { getErrorMessage } from '../../api/errors.ts';
import type { Customer } from '../../api/types.ts';
import { useToast } from '../../components/feedback/toast.ts';
import { cn } from '../../lib/cn.ts';
import { useChangeCustomerStatus } from './hooks.ts';
import { isStatus, STATUS_LABELS, STATUS_STYLES, STATUS_TEXT, STATUSES } from './labels.ts';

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
          'cursor-pointer appearance-none rounded-full py-0.5 pr-6 pl-2.5 text-xs font-medium ring-1 ring-inset transition-shadow hover:ring-2 focus:ring-2 focus:outline-none',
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
        className={cn(
          'pointer-events-none absolute top-1/2 right-1.5 size-3.5 -translate-y-1/2',
          STATUS_TEXT[customer.status],
        )}
      />
    </div>
  );
}
