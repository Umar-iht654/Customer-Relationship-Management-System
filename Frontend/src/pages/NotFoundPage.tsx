import { Compass } from 'lucide-react';
import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-surface-subtle px-6 text-center">
      <div className="flex size-12 items-center justify-center rounded-xl border border-line bg-surface text-fg-muted shadow-xs">
        <Compass aria-hidden className="size-6" />
      </div>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-fg">Page not found</h1>
      <p className="mt-2 text-sm text-fg-muted">That page doesn't exist or has moved.</p>
      <Link to="/" className="mt-6 text-sm font-medium text-accent-fg hover:text-accent-hover">
        Go to the home page
      </Link>
    </main>
  );
}
