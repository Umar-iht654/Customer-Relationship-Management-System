import { Pencil, RotateCcw, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Customer } from '../../../api/types.ts';
import { Avatar } from '../../../components/ui/Avatar.tsx';
import { Button } from '../../../components/ui/Button.tsx';
import { cn } from '../../../lib/cn.ts';
import { formatDate } from '../../../lib/format.ts';
import { SOURCE_LABELS } from '../labels.ts';
import { StatusBadge } from '../StatusBadge.tsx';
import { StatusSelect } from '../StatusSelect.tsx';
import { CustomerLink } from '../CustomerLink.tsx';
import type { CustomerView } from '../useCustomerFilters.ts';

export interface CustomerListProps {
  customers: Customer[];
  view: CustomerView;
  timeZone?: string;
  onEdit: (customer: Customer) => void;
  onDelete: (customer: Customer) => void;
  onRestore: (customer: Customer) => void;
  /** The customer currently being restored, whose button shows progress. */
  restoringId?: string;
}

const fullName = (c: Customer) => `${c.firstName} ${c.lastName}`;

/** Links to the profile; customers in the trash have none, so there it's plain text. */
function CustomerName({ customer, view }: { customer: Customer; view: CustomerView }) {
  if (view === 'trash') return <>{fullName(customer)}</>;
  return <CustomerLink id={customer.id}>{fullName(customer)}</CustomerLink>;
}

/** The customers as a table on wider screens and as cards on phones. */
export function CustomerList(props: CustomerListProps) {
  return (
    <>
      <CustomerTable {...props} />
      <CustomerCards {...props} />
    </>
  );
}

function CustomerTable({ customers, view, timeZone, ...actions }: CustomerListProps) {
  const isTrash = view === 'trash';
  const th = 'px-4 py-3 text-left text-xs font-medium tracking-wide text-slate-500 uppercase';
  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full text-sm">
        <thead className="bg-slate-50/70">
          <tr>
            <th scope="col" className={cn(th, 'pl-5')}>
              Customer
            </th>
            <th scope="col" className={th}>
              Company
            </th>
            {!isTrash && (
              <th scope="col" className={cn(th, 'hidden xl:table-cell')}>
                Phone
              </th>
            )}
            <th scope="col" className={th}>
              Stage
            </th>
            {!isTrash && (
              <th scope="col" className={cn(th, 'hidden lg:table-cell')}>
                Source
              </th>
            )}
            <th scope="col" className={cn(th, 'text-right')}>
              {isTrash ? 'Deleted' : 'Added'}
            </th>
            <th scope="col" className={cn(th, 'pr-5')}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {customers.map((customer) => (
            <tr key={customer.id} className="hover:bg-slate-50/60">
              <td className="py-3 pr-4 pl-5">
                <div className="flex items-center gap-3">
                  <Avatar name={fullName(customer)} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">
                      <CustomerName customer={customer} view={view} />
                    </p>
                    <p className="truncate text-slate-500">{customer.email ?? 'No email'}</p>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3 text-slate-600">{customer.company ?? '—'}</td>
              {!isTrash && (
                <td className="hidden px-4 py-3 text-slate-600 tabular-nums xl:table-cell">
                  {customer.phone ?? '—'}
                </td>
              )}
              <td className="px-4 py-3">
                {isTrash ? (
                  <StatusBadge status={customer.status} />
                ) : (
                  <StatusSelect customer={customer} />
                )}
              </td>
              {!isTrash && (
                <td className="hidden px-4 py-3 text-slate-600 lg:table-cell">
                  {SOURCE_LABELS[customer.source]}
                </td>
              )}
              <td className="px-4 py-3 text-right whitespace-nowrap text-slate-500 tabular-nums">
                {formatDate((isTrash && customer.deletedAt) || customer.createdAt, timeZone)}
              </td>
              <td className="py-3 pr-5 pl-2">
                <RowActions customer={customer} view={view} {...actions} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The same rows as cards, for narrow screens. */
function CustomerCards({ customers, view, timeZone, ...actions }: CustomerListProps) {
  const isTrash = view === 'trash';
  return (
    <ul className="divide-y divide-slate-100 md:hidden">
      {customers.map((customer) => (
        <li key={customer.id} className="flex gap-3 px-4 py-4">
          <Avatar name={fullName(customer)} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium text-slate-900">
              <CustomerName customer={customer} view={view} />
            </p>
            <p className="truncate text-sm text-slate-500">
              {[customer.company, customer.email].filter(Boolean).join(' · ') ||
                'No contact details'}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {isTrash
                ? `Deleted ${formatDate(customer.deletedAt ?? customer.updatedAt, timeZone)}`
                : `${SOURCE_LABELS[customer.source]} · Added ${formatDate(customer.createdAt, timeZone)}`}
            </p>
            <div className="mt-3 flex items-center justify-between gap-3">
              {isTrash ? (
                <StatusBadge status={customer.status} />
              ) : (
                <StatusSelect customer={customer} />
              )}
              <RowActions customer={customer} view={view} {...actions} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function RowActions({
  customer,
  view,
  onEdit,
  onDelete,
  onRestore,
  restoringId,
}: Omit<CustomerListProps, 'customers' | 'timeZone'> & { customer: Customer }) {
  const name = fullName(customer);
  if (view === 'trash') {
    const restoring = restoringId === customer.id;
    return (
      <div className="flex justify-end">
        <Button
          size="sm"
          onClick={() => onRestore(customer)}
          disabled={restoring}
          aria-label={`Restore ${name}`}
        >
          <RotateCcw aria-hidden className="size-3.5" />
          {restoring ? 'Restoring…' : 'Restore'}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex justify-end gap-1">
      <IconButton label={`Edit ${name}`} onClick={() => onEdit(customer)}>
        <Pencil aria-hidden className="size-4" />
      </IconButton>
      <IconButton label={`Move ${name} to the trash`} onClick={() => onDelete(customer)} danger>
        <Trash2 aria-hidden className="size-4" />
      </IconButton>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        'flex size-8 items-center justify-center rounded-lg text-slate-400 transition-colors',
        danger ? 'hover:bg-red-50 hover:text-red-600' : 'hover:bg-slate-100 hover:text-slate-700',
      )}
    >
      {children}
    </button>
  );
}
