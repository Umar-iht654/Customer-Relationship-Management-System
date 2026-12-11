import { Plus, SearchX, SquareKanban, Trash2, Users } from 'lucide-react';
import { Link } from 'react-router';
import { useState } from 'react';
import type { Customer } from '../../api/types.ts';
import { ErrorState } from '../../components/feedback/ErrorState.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { EmptyState } from '../../components/ui/EmptyState.tsx';
import { PageHeader } from '../../components/layout/Page.tsx';
import { SegmentedControl } from '../../components/ui/SegmentedControl.tsx';
import { Skeleton } from '../../components/ui/Skeleton.tsx';
import { cn } from '../../lib/cn.ts';
import { formatNumber } from '../../lib/format.ts';
import { useSession } from '../auth/hooks.ts';
import { CustomerList } from './components/CustomerList.tsx';
import { CustomerToolbar } from './components/CustomerToolbar.tsx';
import { Pagination } from './components/Pagination.tsx';
import { CustomerFormDialog } from './CustomerFormDialog.tsx';
import { DeleteCustomerDialog } from './DeleteCustomerDialog.tsx';
import { useCustomers } from './hooks.ts';
import { type CustomerView, useCustomerFilters } from './useCustomerFilters.ts';
import { useRestoreWithFeedback } from './useRestoreWithFeedback.ts';

const VIEWS = [
  { value: 'active', label: 'Customers' },
  { value: 'trash', label: 'Trash' },
] as const satisfies readonly { value: CustomerView; label: string }[];

type OpenDialog =
  | { type: 'create' }
  | { type: 'edit'; customer: Customer }
  | { type: 'delete'; customer: Customer }
  | null;

export function CustomersPage() {
  const { filters, params, isFiltered, update, clear } = useCustomerFilters();
  const customers = useCustomers(params);
  const timeZone = useSession().data?.timezone;
  const { restore, restoringId } = useRestoreWithFeedback();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const closeDialog = () => setDialog(null);

  const isTrash = filters.view === 'trash';
  const openCreate = () => setDialog({ type: 'create' });

  const addButton = (
    <Button size="sm" variant="primary" onClick={openCreate}>
      <Plus aria-hidden className="size-3.5" />
      Add customer
    </Button>
  );

  return (
    <div className="flex min-h-[calc(100vh-3.25rem)] flex-col lg:min-h-screen">
      <PageHeader
        title="Customers"
        icon={<Users aria-hidden />}
        description={describe(customers.data?.meta.total, isTrash, isFiltered)}
        actions={
          !isTrash && (
            <>
              <Link
                to="/pipeline"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-fg-muted transition-colors hover:bg-surface-muted hover:text-fg"
              >
                <SquareKanban aria-hidden className="size-3.5" />
                Board view
              </Link>
              {addButton}
            </>
          )
        }
      />

      <CustomerToolbar
        filters={filters}
        onChange={update}
        leading={
          <SegmentedControl
            label="View"
            value={filters.view}
            options={VIEWS}
            onChange={(view) => update({ view })}
            className="shrink-0 self-start sm:self-auto"
          />
        }
      />

      <div className="flex flex-1 flex-col">
        {customers.isPending ? (
          <TableSkeleton />
        ) : customers.isError ? (
          <div className="p-4 sm:p-6">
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
              description={
                isTrash
                  ? 'Try a different search, or clear the filters to see the whole trash.'
                  : 'Try a different search, or clear the filters to see everyone.'
              }
              action={<Button onClick={clear}>Clear filters</Button>}
            />
          ) : isTrash ? (
            <EmptyState
              icon={Trash2}
              title="The trash is empty"
              description="Customers you move to the trash appear here, and can be restored at any time."
            />
          ) : (
            <EmptyState
              icon={Users}
              title="No customers yet"
              description="Add your first customer to start tracking your pipeline."
              action={addButton}
            />
          )
        ) : (
          <div
            className={cn(
              'flex flex-1 flex-col justify-between transition-opacity',
              customers.isPlaceholderData && 'opacity-60',
            )}
            aria-busy={customers.isFetching}
          >
            <CustomerList
              customers={customers.data.data}
              view={filters.view}
              timeZone={timeZone}
              onEdit={(customer) => setDialog({ type: 'edit', customer })}
              onDelete={(customer) => setDialog({ type: 'delete', customer })}
              onRestore={restore}
              restoringId={restoringId}
            />
            <div className="sticky bottom-0 border-t border-line bg-surface/90 backdrop-blur-md">
              <Pagination
                page={customers.data.meta.page}
                pageSize={customers.data.meta.pageSize}
                total={customers.data.meta.total}
                totalPages={customers.data.meta.totalPages}
                onPageChange={(page) => update({ page })}
              />
            </div>
          </div>
        )}
      </div>

      {dialog?.type === 'create' && <CustomerFormDialog onClose={closeDialog} />}
      {dialog?.type === 'edit' && (
        <CustomerFormDialog customer={dialog.customer} onClose={closeDialog} />
      )}
      {dialog?.type === 'delete' && (
        <DeleteCustomerDialog customer={dialog.customer} onClose={closeDialog} />
      )}
    </div>
  );
}

function describe(total: number | undefined, isTrash: boolean, isFiltered: boolean): string {
  if (total === undefined)
    return isTrash ? 'Deleted customers you can restore' : 'Everyone in your pipeline';
  const count = formatNumber(total);
  if (isTrash) return isFiltered ? `${count} matching in the trash` : `${count} in the trash`;
  return `${count} ${isFiltered ? 'matching' : 'in total'}`;
}

function TableSkeleton() {
  return (
    <div role="status" aria-label="Loading customers" className="divide-y divide-line">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="flex h-11 items-center gap-3 px-4 sm:px-6">
          <Skeleton className="size-6 rounded-full" />
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="ml-auto hidden h-3.5 w-48 md:block" />
          <Skeleton className="hidden h-5 w-20 sm:block" />
        </div>
      ))}
    </div>
  );
}
