import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 text-white">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <Link to="/" className="text-blue-300 hover:text-blue-200">
        Go to the home page
      </Link>
    </main>
  );
}
