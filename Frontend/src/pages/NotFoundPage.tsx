import { Compass } from 'lucide-react';
import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 text-center">
      <div className="flex size-12 items-center justify-center rounded-xl bg-gradient-to-br from-blue-50 to-violet-50 text-blue-600 ring-1 ring-blue-100">
        <Compass aria-hidden className="size-6" />
      </div>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-slate-900">Page not found</h1>
      <p className="mt-2 text-sm text-slate-500">That page doesn't exist or has moved.</p>
      <Link to="/" className="mt-6 text-sm font-medium text-blue-600 hover:text-blue-500">
        Go to the home page
      </Link>
    </main>
  );
}
