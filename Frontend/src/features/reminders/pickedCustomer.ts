import type { Customer } from '../../api/types.ts';

/** A customer chosen for a reminder: just what the form shows. */
export interface PickedCustomer {
  id: string;
  name: string;
  company: string | null;
}

export const toPicked = (c: Pick<Customer, 'id' | 'firstName' | 'lastName' | 'company'>) => ({
  id: c.id,
  name: `${c.firstName} ${c.lastName}`,
  company: c.company,
});
