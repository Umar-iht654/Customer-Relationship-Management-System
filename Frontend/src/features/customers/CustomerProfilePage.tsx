import { ArrowLeft, Building2, Mail, Pencil, Phone, Trash2, UserX } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { Link, type Location, useLocation, useNavigate, useParams } from 'react-router';
import { ApiError } from '../../api/errors.ts';
import type { Customer } from '../../api/types.ts';
import { ErrorState } from '../../components/feedback/ErrorState.tsx';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Card, CardHeader } from '../../components/ui/Card.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { Skeleton } from '../../components/ui/Skeleton.tsx';
import { formatDate, formatRelativeTime } from '../../lib/format.ts';
import { useSession } from '../auth/hooks.ts';
import { ContactTimeline } from '../contact-history/ContactTimeline.tsx';
import { CustomerFormDialog } from './CustomerFormDialog.tsx';
import { DeleteCustomerDialog } from './DeleteCustomerDialog.tsx';
import { useCustomer } from './hooks.ts';
import { SOURCE_LABELS } from './labels.ts';
import { StatusSelect } from './StatusSelect.tsx';

const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Where "Back" goes: the page that linked here (keeping the list's filters), or the list. */
function useBackLink() {
  const from = (useLocation().state as { from?: Location } | null)?.from;
  if (from?.pathname === '/dashboard') return { to: from, label: 'Dashboard' };
  if (from?.pathname === '/customers') return { to: from, label: 'Customers' };
  return { to: { pathname: '/customers' }, label: 'Customers' };
}

export function CustomerProfilePage() {
  const { customerId = '' } = useParams();
  const customer = useCustomer(customerId);
  const timeZone = useSession().data?.timezone ?? browserTimeZone;
  const back = useBackLink();

  const backLink = (
    <Link
      to={back.to}
      className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
    >
      <ArrowLeft aria-hidden className="size-4" />
      {back.label}
    </Link>
  );

  if (customer.isError) {
    const gone = customer.error instanceof ApiError && [400, 404].includes(customer.error.status);
    return (
      <div className="space-y-6">
        {backLink}
        {gone ? (
          <Card>
            <EmptyState
              icon={UserX}
              title="Customer not found"
              description="They may have been moved to the trash, or the link is wrong."
              action={
                <Link
                  to="/customers?view=trash"
                  className="text-sm font-medium text-blue-600 hover:text-blue-500"
                >
                  Look in the trash
                </Link>
              }
            />
          </Card>
        ) : (
          <ErrorState
            error={customer.error}
            title="Couldn't load this customer"
            onRetry={() => void customer.refetch()}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {backLink}
      {customer.data ? <ProfileHeader customer={customer.data} /> : <HeaderSkeleton />}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div>
          {customer.data ? (
            <DetailsCard customer={customer.data} timeZone={timeZone} />
          ) : (
            <Skeleton className="h-72 rounded-2xl" />
          )}
        </div>
        {customer.data ? (
          <ContactTimeline
            customerId={customer.data.id}
            customerName={`${customer.data.firstName} ${customer.data.lastName}`}
            timeZone={timeZone}
          />
        ) : (
          <Skeleton className="h-96 rounded-2xl" />
        )}
      </div>
    </div>
  );
}

function ProfileHeader({ customer }: { customer: Customer }) {
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  const name = `${customer.firstName} ${customer.lastName}`;

  return (
    <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-4">
        <Avatar name={name} size="lg" />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight text-slate-900">{name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-slate-500">
            <StatusSelect customer={customer} />
            {customer.company && <span className="truncate">{customer.company}</span>}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button onClick={() => setDialog('edit')}>
          <Pencil aria-hidden className="size-4" />
          Edit
        </Button>
        <Button variant="danger" onClick={() => setDialog('delete')}>
          <Trash2 aria-hidden className="size-4" />
          Move to trash
        </Button>
      </div>

      {dialog === 'edit' && (
        <CustomerFormDialog customer={customer} onClose={() => setDialog(null)} />
      )}
      {dialog === 'delete' && (
        <DeleteCustomerDialog
          customer={customer}
          onClose={() => setDialog(null)}
          onDeleted={() => void navigate('/customers', { replace: true })}
        />
      )}
    </header>
  );
}

function DetailsCard({ customer, timeZone }: { customer: Customer; timeZone: string }) {
  const titleId = useId();
  return (
    <Card aria-labelledby={titleId}>
      <CardHeader titleId={titleId} title="Details" />
      <dl className="space-y-4 p-5">
        <Detail icon={<Mail aria-hidden className="size-4" />} label="Email">
          {customer.email ? (
            <a
              href={`mailto:${customer.email}`}
              className="break-all text-blue-600 hover:text-blue-500"
            >
              {customer.email}
            </a>
          ) : (
            <span className="text-slate-400">Not added</span>
          )}
        </Detail>
        <Detail icon={<Phone aria-hidden className="size-4" />} label="Phone">
          {customer.phone ? (
            <a
              href={`tel:${customer.phone.replace(/[^\d+]/g, '')}`}
              className="text-blue-600 tabular-nums hover:text-blue-500"
            >
              {customer.phone}
            </a>
          ) : (
            <span className="text-slate-400">Not added</span>
          )}
        </Detail>
        <Detail icon={<Building2 aria-hidden className="size-4" />} label="Company">
          {customer.company ?? <span className="text-slate-400">Not added</span>}
        </Detail>
      </dl>
      <dl className="grid grid-cols-2 gap-4 border-t border-slate-100 p-5 text-sm">
        <div>
          <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">Source</dt>
          <dd className="mt-1 text-slate-900">{SOURCE_LABELS[customer.source]}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">Added</dt>
          <dd className="mt-1 text-slate-900">{formatDate(customer.createdAt, timeZone)}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">
            Last updated
          </dt>
          <dd className="mt-1 text-slate-900" title={formatDate(customer.updatedAt, timeZone)}>
            {formatRelativeTime(customer.updatedAt)}
          </dd>
        </div>
      </dl>
    </Card>
  );
}

function Detail({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    // dl > div > (dt, dd): the icon lives inside the dt so the pairing stays valid HTML.
    <div className="relative min-w-0 pl-11 text-sm">
      <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">
        <span className="absolute top-0.5 left-0 flex size-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
          {icon}
        </span>
        {label}
      </dt>
      <dd className="mt-0.5 text-slate-900">{children}</dd>
    </div>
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
