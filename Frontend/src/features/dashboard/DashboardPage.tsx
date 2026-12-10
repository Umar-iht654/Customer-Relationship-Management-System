import { useSession } from '../auth/hooks.ts';

export function DashboardPage() {
  const { data: user } = useSession();

  return (
    <section>
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <p className="mt-2 text-slate-400">
        Welcome back{user ? `, ${user.name}` : ''}. CRM statistics will appear here.
      </p>
    </section>
  );
}
