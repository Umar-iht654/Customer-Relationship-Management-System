import { ChevronLeft, ChevronRight, Search, SearchX, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Customer } from '../../api/types.ts';
import { ErrorState } from '../../components/feedback/ErrorState.tsx';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Card } from '../../components/ui/Card.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { Input, Select } from '../../components/ui/fields.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { Skeleton } from '../../components/ui/Skeleton.tsx';
import { cn } from '../../lib/cn.ts';
import { formatDate, formatNumber } from '../../lib/format.ts';
import { useSession } from '../auth/hooks.ts';
import { useCustomers } from './hooks.ts';
import { isSource, isStatus, SOURCE_LABELS, SOURCES, STATUS_LABELS, STATUSES } from './labels.ts';
import { StatusBadge } from './StatusBadge.tsx';
import {
  type CustomerFilters,
  SORT_OPTIONS,
  type SortKey,
  useCustomerFilters,
} from './useCustomerFilters.ts';

const SEARCH_DELAY_MS = 300;

export function CustomersPage() {
  const { filters, params, isFiltered, update, clear } = useCustomerFilters();
  const customers = useCustomers(params);
  const timeZone = useSession().data?.timezone;
  const total = customers.data?.meta.total;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description={
          total === undefined
            ? 'Everyone in your pipeline'
            : `${formatNumber(total)} ${isFiltered ? 'matching' : 'in total'}`
        }
      />

      <Card>
        <Toolbar filters={filters} onChange={update} />

        {customers.isPending ? (
          <TableSkeleton />
        ) : customers.isError ? (
          <div className="p-5">
            <ErrorState
              error={customers.error}
              title="Couldn't load customers"
              onRetry={() => void customers.refetch()}
            />
          </div>
        ) : customers.data.data.length === 0 ? (
          isFiltered ? (
            <EmptyState
              icon={SearchX}
              title="No customers match your filters"
              description="Try a different search, or clear the filters to see everyone."
              action={<Button onClick={clear}>Clear filters</Button>}
            />
          ) : (
            <EmptyState
              icon={Users}
              title="No customers yet"
              description="Customers in your account will be listed here."
            />
          )
        ) : (
          <div
            className={cn('transition-opacity', customers.isPlaceholderData && 'opacity-60')}
            aria-busy={customers.isFetching}
          >
            <CustomerTable customers={customers.data.data} timeZone={timeZone} />
            <CustomerCards customers={customers.data.data} timeZone={timeZone} />
            <Pagination
              page={customers.data.meta.page}
              pageSize={customers.data.meta.pageSize}
              total={customers.data.meta.total}
              totalPages={customers.data.meta.totalPages}
              onPageChange={(page) => update({ page })}
            />
          </div>
        )}
      </Card>
    </div>
  );
}

function Toolbar({
  filters,
  onChange,
}: {
  filters: CustomerFilters;
  onChange: (changes: Partial<CustomerFilters>) => void;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-200/80 p-4 lg:flex-row lg:items-center">
      <SearchField value={filters.q} onSearch={(q) => onChange({ q })} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex">
        <Select
          aria-label="Pipeline stage"
          value={filters.status ?? ''}
          onChange={(e) => onChange({ status: isStatus(e.target.value) ? e.target.value : null })}
          className="lg:w-44"
        >
          <option value="">All stages</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Source"
          value={filters.source ?? ''}
          onChange={(e) => onChange({ source: isSource(e.target.value) ? e.target.value : null })}
          className="lg:w-40"
        >
          <option value="">All sources</option>
          {SOURCES.map((source) => (
            <option key={source} value={source}>
              {SOURCE_LABELS[source]}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Sort by"
          value={filters.sort}
          onChange={(e) => onChange({ sort: e.target.value as SortKey })}
          className="lg:w-44"
        >
          {Object.entries(SORT_OPTIONS).map(([key, option]) => (
            <option key={key} value={key}>
              {option.label}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}

/** Search box that updates the list once typing pauses. */
function SearchField({ value, onSearch }: { value: string; onSearch: (q: string) => void }) {
  const [text, setText] = useState(value);

  // Follow outside changes (e.g. "Clear filters", back button).
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setText(value);
  }

  // The latest callback, without restarting the timer when the parent re-renders.
  const onSearchRef = useRef(onSearch);
  useEffect(() => {
    onSearchRef.current = onSearch;
  });

  useEffect(() => {
    if (text === value) return;
    const timer = setTimeout(() => onSearchRef.current(text), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, value]);

  return (
    <Input
      type="search"
      aria-label="Search customers"
      placeholder="Search name, company, email or phone…"
      value={text}
      onChange={(e) => setText(e.target.value)}
      icon={<Search aria-hidden className="size-4" />}
      className="flex-1"
    />
  );
}

const fullName = (c: Customer) => `${c.firstName} ${c.lastName}`;

function CustomerTable({ customers, timeZone }: { customers: Customer[]; timeZone?: string }) {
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
            <th scope="col" className={cn(th, 'hidden xl:table-cell')}>
              Phone
            </th>
            <th scope="col" className={th}>
              Stage
            </th>
            <th scope="col" className={cn(th, 'hidden lg:table-cell')}>
              Source
            </th>
            <th scope="col" className={cn(th, 'pr-5 text-right')}>
              Added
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
                    <p className="truncate font-medium text-slate-900">{fullName(customer)}</p>
                    <p className="truncate text-slate-500">{customer.email ?? 'No email'}</p>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3 text-slate-600">{customer.company ?? '—'}</td>
              <td className="hidden px-4 py-3 text-slate-600 tabular-nums xl:table-cell">
                {customer.phone ?? '—'}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={customer.status} />
              </td>
              <td className="hidden px-4 py-3 text-slate-600 lg:table-cell">
                {SOURCE_LABELS[customer.source]}
              </td>
              <td className="py-3 pr-5 pl-4 text-right whitespace-nowrap text-slate-500 tabular-nums">
                {formatDate(customer.createdAt, timeZone)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The same rows as cards, for narrow screens. */
function CustomerCards({ customers, timeZone }: { customers: Customer[]; timeZone?: string }) {
  return (
    <ul className="divide-y divide-slate-100 md:hidden">
      {customers.map((customer) => (
        <li key={customer.id} className="flex gap-3 px-4 py-4">
          <Avatar name={fullName(customer)} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <p className="truncate font-medium text-slate-900">{fullName(customer)}</p>
              <StatusBadge status={customer.status} />
            </div>
            <p className="truncate text-sm text-slate-500">
              {[customer.company, customer.email].filter(Boolean).join(' · ') ||
                'No contact details'}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {SOURCE_LABELS[customer.source]} · Added {formatDate(customer.createdAt, timeZone)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

function Pagination({ page, pageSize, total, totalPages, onPageChange }: PaginationProps) {
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between gap-4 border-t border-slate-200/80 px-4 py-3 sm:px-5"
    >
      <p className="text-sm text-slate-500">
        Showing <span className="font-medium text-slate-700">{formatNumber(first)}</span>–
        <span className="font-medium text-slate-700">{formatNumber(last)}</span> of{' '}
        <span className="font-medium text-slate-700">{formatNumber(total)}</span>
      </p>
      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <span className="hidden text-sm text-slate-500 sm:inline">
            Page {page} of {totalPages}
          </span>
          <Button
            size="sm"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft aria-hidden className="size-4" />
          </Button>
          <Button
            size="sm"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            aria-label="Next page"
          >
            <ChevronRight aria-hidden className="size-4" />
          </Button>
        </div>
      )}
    </nav>
  );
}

function TableSkeleton() {
  return (
    <div role="status" aria-label="Loading customers" className="divide-y divide-slate-100">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-5 py-4">
          <Skeleton className="size-8 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-56" />
          </div>
          <Skeleton className="hidden h-5 w-20 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
}
