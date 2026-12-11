import { BellRing, LineChart, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { BrandMark } from '../../components/layout/BrandMark.tsx';

interface AuthLayoutProps {
  title: string;
  description: string;
  children: ReactNode;
  /** Links under the form (switch between log in and sign up, back home). */
  footer: ReactNode;
}

/** The shared look of the log in and sign up pages: brand panel beside the form. */
export function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  return (
    <main className="grid min-h-screen bg-canvas lg:grid-cols-2">
      <BrandPanel />

      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="lg:hidden">
            <BrandMark />
          </div>
          <h1 className="mt-8 text-2xl font-semibold tracking-tight text-slate-900 lg:mt-0">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">{description}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-8 space-y-3 text-center text-sm text-slate-500">{footer}</div>
        </div>
      </div>
    </main>
  );
}

/** What the app does today, beside the form on wide screens. */
const HIGHLIGHTS = [
  { icon: Users, text: 'Every customer in one place, from new lead to won' },
  { icon: LineChart, text: 'New customers and interactions over time' },
  { icon: BellRing, text: 'See which open-pipeline customers have gone quiet' },
];

function BrandPanel() {
  return (
    <div className="relative hidden overflow-hidden bg-slate-950 p-12 lg:flex lg:flex-col lg:justify-between">
      <div
        aria-hidden
        className="absolute -top-40 -left-40 size-[32rem] rounded-full bg-blue-600/30 blur-3xl"
      />
      <div
        aria-hidden
        className="absolute -right-32 -bottom-40 size-[30rem] rounded-full bg-violet-600/30 blur-3xl"
      />
      <div className="relative">
        <BrandMark inverted />
      </div>
      <div className="relative max-w-md">
        <h2 className="text-3xl font-semibold tracking-tight text-white">
          Keep every customer relationship moving.
        </h2>
        <ul className="mt-8 space-y-4">
          {HIGHLIGHTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-slate-300">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-blue-200 ring-1 ring-white/10">
                <Icon aria-hidden className="size-4" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>
      <p className="relative text-sm text-slate-500">A CRM for small businesses.</p>
    </div>
  );
}
