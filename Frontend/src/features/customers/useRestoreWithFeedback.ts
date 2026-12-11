import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '../../api/errors.ts';
import type { Customer } from '../../api/types.ts';
import { useToast } from '../../components/feedback/toast.ts';
import { restoreCustomer } from './api.ts';
import { invalidateCustomerData } from './hooks.ts';
import { describeWarnings } from './warnings.ts';

type Restorable = Pick<Customer, 'id' | 'firstName' | 'lastName'>;

/**
 * Restores a customer from the trash and reports the outcome, including the API's warning
 * when another active customer has taken their email in the meantime.
 *
 * The feedback is on the mutation itself, not on `mutate()`: an "Undo" in a notification
 * can outlive the component that started it, and `mutate()` callbacks don't run after
 * their component unmounts.
 */
export function useRestoreWithFeedback() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const name = (c: Restorable) => `${c.firstName} ${c.lastName}`;

  const restore = useMutation({
    mutationFn: (customer: Restorable) => restoreCustomer(customer.id),
    onSuccess: ({ warnings }, customer) => {
      toast({ title: `${name(customer)} restored` });
      const warning = describeWarnings(warnings);
      if (warning) toast({ tone: 'warning', title: 'Duplicate email', description: warning });
      return invalidateCustomerData(queryClient);
    },
    onError: (error, customer) =>
      toast({
        tone: 'error',
        title: `Couldn't restore ${name(customer)}`,
        description: getErrorMessage(error),
      }),
  });

  return {
    restore: (customer: Restorable) => restore.mutate(customer),
    /** The customer being restored right now, if any. */
    restoringId: restore.isPending ? restore.variables.id : undefined,
  };
}
