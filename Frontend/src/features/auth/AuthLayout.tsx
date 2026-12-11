import { BellRing, LineChart, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { BrandMark } from '../../components/layout/BrandMark.tsx';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { StatusBadge } from '../customers/StatusBadge.tsx';
import type { CustomerStatus } from '../../api/types.ts';

interface AuthLayoutProps {
  title: string;
  description: string;
  children: ReactNode;
  /** Links under the form (switch between log in and sign up, back home). */
  footer: ReactNode;
}

/** The shared look of the log in and sign up pages: the form beside a product preview. */
export function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  return (
    <main className="grid min-h-screen bg-surface lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <Link to="/" className="self-start rounded-lg" aria-label="KithbookCRM home">
          <BrandMark />
        </Link>
        <div className="flex flex-1 items-center justify-center py-12">
          <div className="animate-hero-in w-full max-w-sm">
            <h1 className="text-2xl font-semibold tracking-tight text-fg">{title}</h1>
            <p className="mt-1.5 text-sm text-fg-muted">{description}</p>
            <div className="mt-8">{children}</div>
            <div className="mt-8 space-y-3 text-center text-sm text-fg-muted">{footer}</div>
          </div>
        </div>
      </div>

      <ProductPanel />
    </main>
  );
}

/** What the app does today, beside the form on wide screens. */
const HIGHLIGHTS = [
  { icon: Users, text: 'Every customer in one place, from new lead to won' },
  { icon: LineChart, text: 'New customers and interactions over time' },
  { icon: BellRing, text: 'See which open-pipeline customers have gone quiet' },
];

/** Illustrative rows for the preview (not real data). */
const PREVIEW_ROWS: { name: string; company: string; status: CustomerStatus }[] = [
  { name: 'Priya Shah', company: 'Northwind Bakery', status: 'PROPOSAL_SENT' },
  { name: 'Tom Okafor', company: 'Okafor Joinery', status: 'INTERESTED' },
  { name: 'Lena Fischer', company: 'Studio Fischer', status: 'WON' },
  { name: 'Marcus Reid', company: 'Reid & Co', status: 'CONTACTED' },
];

function ProductPanel() {
  return (
    <div className="relative hidden overflow-hidden border-l border-line bg-surface-subtle lg:flex lg:flex-col lg:justify-center lg:px-14 xl:px-20">
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,var(--color-line-strong)_1px,transparent_0)] [background-size:20px_20px] opacity-60 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"
      />
      <div style={{ animationDelay: '120ms' }} className="animate-hero-in relative max-w-lg">
        <h2 className="text-2xl font-semibold tracking-tight text-fg">
          Keep every customer relationship moving.
        </h2>
        <ul className="mt-6 space-y-3">
          {HIGHLIGHTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-sm text-fg-muted">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-fg-muted shadow-xs">
                <Icon aria-hidden className="size-3.5" />
              </span>
              {text}
            </li>
          ))}
        </ul>

        {/* A glimpse of the product, built from the real components. */}
        <div
          aria-hidden
          className="mt-10 overflow-hidden rounded-xl border border-line bg-surface shadow-popover"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span className="text-sm font-semibold text-fg">Customers</span>
            <span className="text-xs text-fg-subtle">4 in total</span>
          </div>
          <ul className="divide-y divide-line">
            {PREVIEW_ROWS.map((row) => (
              <li key={row.name} className="flex items-center gap-3 px-4 py-2.5">
                <Avatar name={row.name} size="sm" />
                <span className="w-28 truncate text-sm font-medium text-fg">{row.name}</span>
                <span className="flex-1 truncate text-sm text-fg-subtle">{row.company}</span>
                <StatusBadge status={row.status} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
