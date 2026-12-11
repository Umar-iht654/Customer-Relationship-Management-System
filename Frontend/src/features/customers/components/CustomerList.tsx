import { Pencil, RotateCcw, Trash2 } from 'lucide-react';
import type { Customer } from '../../../api/types.ts';
import { Avatar } from '../../../components/ui/Avatar.tsx';
import { Button, IconButton } from '../../../components/ui/Button.tsx';
import { EmptyValue } from '../../../components/ui/PropertyList.tsx';
import { Table, TD, TH, THead, TR } from '../../../components/ui/Table.tsx';
import { cn } from '../../../lib/cn.ts';
import { formatDate } from '../../../lib/format.ts';
import { CustomerLink } from '../CustomerLink.tsx';
import { SOURCE_LABELS } from '../labels.ts';
import { StatusBadge } from '../StatusBadge.tsx';
import { StatusSelect } from '../StatusSelect.tsx';
import type { CustomerView } from '../useCustomerFilters.ts';
import { stagger } from '../../../lib/motion.ts';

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

/** The customers as a table on wider screens and as a list on phones. */
export function CustomerList(props: CustomerListProps) {
  return (
    <>
      <CustomerTable {...props} />
      <CustomerCards {...props} />
    </>
  );
}

// The first and last columns line up with the page gutter.
const FIRST = 'pl-4 sm:pl-6';
const LAST = 'pr-4 sm:pr-6';

function CustomerTable({ customers, view, timeZone, ...actions }: CustomerListProps) {
  const isTrash = view === 'trash';
  return (
    <div className="scrollbar-thin hidden overflow-x-auto md:block">
      <Table>
        <THead>
          <tr>
            <TH className={cn(FIRST, 'min-w-56')}>Customer</TH>
            <TH>Email</TH>
            <TH>Company</TH>
            {!isTrash && <TH className="hidden xl:table-cell">Phone</TH>}
            <TH>Stage</TH>
            {!isTrash && <TH className="hidden lg:table-cell">Source</TH>}
            <TH numeric>{isTrash ? 'Deleted' : 'Added'}</TH>
            <TH className={cn(LAST, 'w-0')}>
              <span className="sr-only">Actions</span>
            </TH>
          </tr>
        </THead>
        <tbody>
          {customers.map((customer, index) => (
            // New rows (another page, a filter, a customer just added) fade in, cascading.
            <TR key={customer.id} style={stagger(index, 16)} className="animate-row-in">
              <TD className={FIRST}>
                <div className="flex items-center gap-2.5">
                  <Avatar name={fullName(customer)} size="sm" />
                  <span className="truncate font-medium text-fg">
                    <CustomerName customer={customer} view={view} />
                  </span>
                </div>
              </TD>
              <TD className="max-w-64 truncate text-fg-muted">
                {customer.email ?? <EmptyValue>—</EmptyValue>}
              </TD>
              <TD className="max-w-56">
                {customer.company ? (
                  <span className="flex min-w-0 items-center gap-2">
                    <Avatar name={customer.company} shape="square" size="xs" />
                    <span className="truncate">{customer.company}</span>
                  </span>
                ) : (
                  <EmptyValue>—</EmptyValue>
                )}
              </TD>
              {!isTrash && (
                <TD className="hidden whitespace-nowrap text-fg-muted tabular-nums xl:table-cell">
                  {customer.phone ?? <EmptyValue>—</EmptyValue>}
                </TD>
              )}
              <TD>
                {isTrash ? (
                  <StatusBadge status={customer.status} />
                ) : (
                  <StatusSelect customer={customer} />
                )}
              </TD>
              {!isTrash && (
                <TD className="hidden whitespace-nowrap text-fg-muted lg:table-cell">
                  {SOURCE_LABELS[customer.source]}
                </TD>
              )}
              <TD numeric className="whitespace-nowrap text-fg-muted">
                {formatDate((isTrash && customer.deletedAt) || customer.createdAt, timeZone)}
              </TD>
              <TD className={cn(LAST, 'pl-1')}>
                <RowActions customer={customer} view={view} {...actions} />
              </TD>
            </TR>
          ))}
        </tbody>
      </Table>
    </div>
  );
}

/** The same rows as a list, for narrow screens. */
function CustomerCards({ customers, view, timeZone, ...actions }: CustomerListProps) {
  const isTrash = view === 'trash';
  return (
    <ul className="divide-y divide-line md:hidden">
      {customers.map((customer, index) => (
        <li
          key={customer.id}
          style={stagger(index, 16)}
          className="animate-row-in flex gap-3 px-4 py-3.5"
        >
          <Avatar name={fullName(customer)} size="md" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium text-fg">
              <CustomerName customer={customer} view={view} />
            </p>
            <p className="truncate text-sm text-fg-muted">
              {[customer.company, customer.email].filter(Boolean).join(' · ') ||
                'No contact details'}
            </p>
            <p className="mt-0.5 text-xs text-fg-subtle">
              {isTrash
                ? `Deleted ${formatDate(customer.deletedAt ?? customer.updatedAt, timeZone)}`
                : `${SOURCE_LABELS[customer.source]} · Added ${formatDate(customer.createdAt, timeZone)}`}
            </p>
            <div className="mt-2.5 flex items-center justify-between gap-3">
              {isTrash ? (
                <StatusBadge status={customer.status} />
              ) : (
                <StatusSelect customer={customer} />
              )}
              <RowActions customer={customer} view={view} {...actions} alwaysVisible />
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
  alwaysVisible,
}: Omit<CustomerListProps, 'customers' | 'timeZone'> & {
  customer: Customer;
  alwaysVisible?: boolean;
}) {
  const name = fullName(customer);
  if (view === 'trash') {
    const restoring = restoringId === customer.id;
    return (
      <div className="flex justify-end">
        <Button
          size="xs"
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
    <div
      className={cn(
        'flex justify-end gap-0.5 transition-opacity',
        // With a mouse, the actions appear on row hover (or keyboard focus) to keep the
        // table quiet; on touch screens they're always shown.
        !alwaysVisible &&
          '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within/row:opacity-100 [@media(hover:hover)]:group-hover/row:opacity-100',
      )}
    >
      <IconButton size="sm" label={`Edit ${name}`} onClick={() => onEdit(customer)}>
        <Pencil aria-hidden className="size-3.5" />
      </IconButton>
      <IconButton
        size="sm"
        tone="danger"
        label={`Move ${name} to the trash`}
        onClick={() => onDelete(customer)}
      >
        <Trash2 aria-hidden className="size-3.5" />
      </IconButton>
    </div>
  );
}
