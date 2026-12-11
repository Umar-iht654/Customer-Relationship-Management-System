import {
  Building2,
  CalendarPlus,
  Clock,
  Mail,
  Megaphone,
  Pencil,
  Phone,
  Trash2,
  UserX,
} from 'lucide-react';
import { useId, useState } from 'react';
import { Link, type Location, useLocation, useNavigate, useParams } from 'react-router';
import { ApiError } from '../../api/errors.ts';
import type { Customer } from '../../api/types.ts';
import { ErrorState } from '../../components/feedback/ErrorState.tsx';
import { type Crumb, PageHeader } from '../../components/layout/Page.tsx';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { EmptyValue, Property, PropertyList } from '../../components/ui/PropertyList.tsx';
import { Skeleton } from '../../components/ui/Skeleton.tsx';
import { formatDate, formatRelativeTime } from '../../lib/format.ts';
import { useSession } from '../auth/hooks.ts';
import { ContactTimeline } from '../contact-history/ContactTimeline.tsx';
import { NotesPanel } from '../notes/NotesPanel.tsx';
import { CustomerReminders } from '../reminders/CustomerReminders.tsx';
import { CustomerFormDialog } from './CustomerFormDialog.tsx';
import { DeleteCustomerDialog } from './DeleteCustomerDialog.tsx';
import { useCustomer } from './hooks.ts';
import { SOURCE_LABELS } from './labels.ts';
import { StatusSelect } from './StatusSelect.tsx';

const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Where "Back" goes: the page that linked here (keeping the list's filters), or the list. */
function useBackLink(): Crumb {
  const from = (useLocation().state as { from?: Location } | null)?.from;
  if (from?.pathname === '/dashboard') return { to: from, label: 'Dashboard' };
  if (from?.pathname === '/customers') return { to: from, label: 'Customers' };
  return { to: { pathname: '/customers' }, label: 'Customers' };
}

/**
 * A customer's record page: who they are at the top, their contact history as the main
 * column, and their attributes in a panel on the right (above the history on phones).
 */
export function CustomerProfilePage() {
  const { customerId = '' } = useParams();
  const customer = useCustomer(customerId);
  const timeZone = useSession().data?.timezone ?? browserTimeZone;
  const back = useBackLink();
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  const navigate = useNavigate();
  const data = customer.data;
  const name = data ? `${data.firstName} ${data.lastName}` : undefined;

  if (customer.isError) {
    const gone = customer.error instanceof ApiError && [400, 404].includes(customer.error.status);
    return (
      <>
        <PageHeader titleAs="span" title="Customer" breadcrumbs={[back]} />
        <div className="p-4 sm:p-6">
          {gone ? (
            <EmptyState
              icon={UserX}
              title="Customer not found"
              description="They may have been moved to the trash, or the link is wrong."
              action={
                <Link
                  to="/customers?view=trash"
                  className="text-sm font-medium text-accent-fg hover:underline hover:underline-offset-2"
                >
                  Look in the trash
                </Link>
              }
            />
          ) : (
            <ErrorState
              error={customer.error}
              title="Couldn't load this customer"
              onRetry={() => void customer.refetch()}
            />
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        titleAs="span"
        title={name ?? <Skeleton className="h-4 w-28" />}
        breadcrumbs={[back]}
        actions={
          data && (
            <>
              <Button size="sm" onClick={() => setDialog('edit')}>
                <Pencil aria-hidden className="size-3.5" />
                Edit
              </Button>
              <Button size="sm" variant="danger" onClick={() => setDialog('delete')}>
                <Trash2 aria-hidden className="size-3.5" />
                Move to trash
              </Button>
            </>
          )
        }
      />

      <div className="grid lg:min-h-[calc(100vh-3.3rem)] lg:grid-cols-[minmax(0,1fr)_23rem] 2xl:grid-cols-[minmax(0,1fr)_26rem]">
        {/* Attributes: a right-hand panel on desktop, first on phones. */}
        <aside className="border-line bg-surface-subtle px-4 py-5 sm:px-6 lg:order-2 lg:border-l lg:px-5">
          {data ? (
            <div className="space-y-8">
              <DetailsPanel customer={data} timeZone={timeZone} />
              <CustomerReminders
                customer={{ id: data.id, name: name!, company: data.company }}
                timeZone={timeZone}
              />
              <NotesPanel customerId={data.id} customerName={name!} timeZone={timeZone} />
            </div>
          ) : (
            <Skeleton className="h-64 rounded-xl" />
          )}
        </aside>

        <div className="min-w-0 px-4 py-5 sm:px-6 lg:py-6">
          {data ? <RecordHeader customer={data} /> : <HeaderSkeleton />}
          <div className="mt-6">
            {data ? (
              <ContactTimeline customerId={data.id} customerName={name!} timeZone={timeZone} />
            ) : (
              <Skeleton className="h-96 rounded-xl" />
            )}
          </div>
        </div>
      </div>

      {data && dialog === 'edit' && (
        <CustomerFormDialog customer={data} onClose={() => setDialog(null)} />
      )}
      {data && dialog === 'delete' && (
        <DeleteCustomerDialog
          customer={data}
          onClose={() => setDialog(null)}
          onDeleted={() => void navigate('/customers', { replace: true })}
        />
      )}
    </>
  );
}

function RecordHeader({ customer }: { customer: Customer }) {
  const name = `${customer.firstName} ${customer.lastName}`;
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-4">
        <Avatar name={name} size="xl" />
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold tracking-tight text-fg">{name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-fg-muted">
            <StatusSelect customer={customer} />
            {customer.company && (
              <span className="flex min-w-0 items-center gap-1.5">
                <Building2 aria-hidden className="size-3.5 shrink-0 text-fg-subtle" />
                <span className="truncate">{customer.company}</span>
              </span>
            )}
          </div>
        </div>
      </div>
      {(customer.email || customer.phone) && (
        // Quick ways to get in touch; the same links are in the details panel.
        <div className="flex shrink-0 gap-2" aria-label="Get in touch" role="group">
          {customer.email && (
            <a
              href={`mailto:${customer.email}`}
              aria-label={`Email ${name}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 text-sm font-medium text-fg shadow-xs transition-colors hover:bg-surface-subtle"
            >
              <Mail aria-hidden className="size-3.5 text-fg-subtle" />
              Email
            </a>
          )}
          {customer.phone && (
            <a
              href={`tel:${customer.phone.replace(/[^\d+]/g, '')}`}
              aria-label={`Call ${name}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 text-sm font-medium text-fg shadow-xs transition-colors hover:bg-surface-subtle"
            >
              <Phone aria-hidden className="size-3.5 text-fg-subtle" />
              Call
            </a>
          )}
        </div>
      )}
    </header>
  );
}

/** The customer's attributes, flat in the side panel (Attio-style), not boxed in a card. */
function DetailsPanel({ customer, timeZone }: { customer: Customer; timeZone: string }) {
  const titleId = useId();
  const link = 'text-accent-fg hover:underline hover:underline-offset-2';
  return (
    <section aria-labelledby={titleId}>
      <h2
        id={titleId}
        className="mb-1 text-xs font-semibold tracking-wide text-fg-subtle uppercase"
      >
        Details
      </h2>
      <PropertyList>
        <Property label="Email" icon={<Mail aria-hidden />}>
          {customer.email ? (
            <a href={`mailto:${customer.email}`} className={`[overflow-wrap:anywhere] ${link}`}>
              {customer.email}
            </a>
          ) : (
            <EmptyValue />
          )}
        </Property>
        <Property label="Phone" icon={<Phone aria-hidden />}>
          {customer.phone ? (
            <a
              href={`tel:${customer.phone.replace(/[^\d+]/g, '')}`}
              className={`tabular-nums ${link}`}
            >
              {customer.phone}
            </a>
          ) : (
            <EmptyValue />
          )}
        </Property>
        <Property label="Company" icon={<Building2 aria-hidden />}>
          {customer.company ?? <EmptyValue />}
        </Property>
        <Property label="Source" icon={<Megaphone aria-hidden />}>
          {SOURCE_LABELS[customer.source]}
        </Property>
        <Property label="Added" icon={<CalendarPlus aria-hidden />}>
          {formatDate(customer.createdAt, timeZone)}
        </Property>
        <Property label="Last updated" icon={<Clock aria-hidden />}>
          <span title={formatDate(customer.updatedAt, timeZone)}>
            {formatRelativeTime(customer.updatedAt)}
          </span>
        </Property>
      </PropertyList>
    </section>
  );
}

function HeaderSkeleton() {
  return (
    <div className="flex items-center gap-4" aria-hidden>
      <Skeleton className="size-14 rounded-full" />
      <div className="space-y-2">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-32" />
      </div>
    </div>
  );
}
