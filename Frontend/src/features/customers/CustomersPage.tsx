import type { CustomerStatus } from '../../api/types.ts';
import { ErrorState } from '../../components/feedback/ErrorState.tsx';
import { LoadingState } from '../../components/feedback/LoadingState.tsx';
import { useCustomers } from './hooks.ts';

const STATUS_LABELS: Record<CustomerStatus, string> = {
  NEW_LEAD: 'New lead',
  CONTACTED: 'Contacted',
  INTERESTED: 'Interested',
  PROPOSAL_SENT: 'Proposal sent',
  WON: 'Won',
  LOST: 'Lost',
};

export function CustomersPage() {
  const customers = useCustomers({ sort: 'name', order: 'asc' });

  return (
    <section>
      <h1 className="text-2xl font-bold">Customers</h1>

      <div className="mt-6">
        {customers.isPending ? (
          <LoadingState label="Loading customers…" />
        ) : customers.isError ? (
          <ErrorState error={customers.error} onRetry={() => void customers.refetch()} />
        ) : customers.data.data.length === 0 ? (
          <p className="text-slate-400">No customers yet.</p>
        ) : (
          <>
            <ul className="divide-y divide-slate-800 rounded-2xl border border-slate-800 bg-slate-900">
              {customers.data.data.map((customer) => (
                <li key={customer.id} className="flex items-center justify-between px-5 py-4">
                  <div>
                    <p className="font-medium">
                      {customer.firstName} {customer.lastName}
                    </p>
                    <p className="text-sm text-slate-400">
                      {customer.company ?? customer.email ?? '—'}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
                    {STATUS_LABELS[customer.status]}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-slate-500">
              {customers.data.meta.total} customer{customers.data.meta.total === 1 ? '' : 's'}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
