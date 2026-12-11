import {
  ArrowRight,
  BellRing,
  History,
  LineChart,
  Search,
  ShieldCheck,
  Users,
  Workflow,
} from 'lucide-react';
import { Link } from 'react-router';
import type { CustomerStatus } from '../../api/types.ts';
import { BrandMark } from '../../components/layout/BrandMark.tsx';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { cn } from '../../lib/cn.ts';
import { StatusBadge } from '../customers/StatusBadge.tsx';
import { STATUS_DOT, STATUS_LABELS, STATUSES } from '../customers/labels.ts';
import { stagger } from '../../lib/motion.ts';

/** What the product does today. */
const FEATURES = [
  {
    icon: Users,
    title: 'Every customer in one place',
    text: 'Contact details, company, lead source and stage on one record, searchable in an instant.',
  },
  {
    icon: Workflow,
    title: 'A pipeline you can see',
    text: 'Move customers from new lead to won in a click, and jump straight to any stage.',
  },
  {
    icon: History,
    title: 'Full contact history',
    text: 'Log calls, emails, meetings and messages with outcomes, on a timeline you can filter.',
  },
  {
    icon: BellRing,
    title: 'Never lose a lead',
    text: 'See which open-pipeline customers have gone quiet, longest first.',
  },
  {
    icon: LineChart,
    title: 'Know how you’re doing',
    text: 'Win rate, new customers and interactions over time, compared with the period before.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure by default',
    text: 'Private to your business, with every signed-in device listed and revocable.',
  },
];

const cta =
  'inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors';

/** Public home page. */
export function LandingPage() {
  return (
    <div className="min-h-screen bg-surface">
      <header className="sticky top-0 z-20 border-b border-line bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <BrandMark />
          <nav aria-label="Account" className="flex items-center gap-2">
            <Link
              to="/login"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-fg-muted hover:bg-surface-muted hover:text-fg"
            >
              Log in
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-ink px-3 py-1.5 text-sm font-medium text-white shadow-xs hover:bg-ink-hover"
            >
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,var(--color-line-strong)_1px,transparent_0)] [background-size:22px_22px] opacity-70 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]"
          />
          <div className="relative mx-auto max-w-6xl px-6 pt-20 pb-16 text-center sm:pt-28">
            <p
              style={stagger(0, 70)}
              className="animate-hero-in mx-auto inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-fg-muted shadow-xs"
            >
              <span className="size-1.5 rounded-full bg-success" />
              The CRM for small businesses
            </p>
            <h1
              style={stagger(1, 70)}
              className="animate-hero-in mx-auto mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-balance text-fg sm:text-5xl"
            >
              Customer relationships, without the clutter
            </h1>
            <p
              style={stagger(2, 70)}
              className="animate-hero-in mx-auto mt-5 max-w-xl text-base leading-7 text-fg-muted"
            >
              Track every customer from first contact to closed deal, log every conversation, and
              know exactly who needs a follow-up — all in one fast, focused workspace.
            </p>
            <div
              style={stagger(3, 70)}
              className="animate-hero-in mt-8 flex flex-wrap justify-center gap-3"
            >
              <Link
                to="/register"
                className={cn(cta, 'bg-ink text-white shadow-xs hover:bg-ink-hover')}
              >
                Create an account
                <ArrowRight aria-hidden className="size-4" />
              </Link>
              <Link
                to="/login"
                className={cn(
                  cta,
                  'border border-line-strong bg-surface text-fg shadow-xs hover:bg-surface-subtle',
                )}
              >
                Log in
              </Link>
            </div>
          </div>

          <div
            style={{ animationDelay: '320ms' }}
            className="animate-hero-in relative mx-auto max-w-5xl px-6 pb-20"
          >
            <ProductPreview />
          </div>
        </section>

        <section aria-labelledby="features" className="border-t border-line bg-surface-subtle">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <h2 id="features" className="text-2xl font-semibold tracking-tight text-fg">
              Everything you need. Nothing you don’t.
            </h2>
            <p className="mt-2 max-w-xl text-sm text-fg-muted">
              Built for owners and small teams who want a clear view of their customers, not another
              system to manage.
            </p>
            <ul className="mt-10 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="reveal-on-scroll bg-surface p-6">
                  <span className="flex size-8 items-center justify-center rounded-lg border border-line bg-surface-subtle text-fg-muted">
                    <Icon aria-hidden className="size-4" />
                  </span>
                  <h3 className="mt-4 text-sm font-semibold text-fg">{title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-fg-muted">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 py-16 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-fg">
                Bring your customers together today.
              </h2>
              <p className="mt-1 text-sm text-fg-muted">Set up your workspace in under a minute.</p>
            </div>
            <Link
              to="/register"
              className={cn(cta, 'bg-ink text-white shadow-xs hover:bg-ink-hover')}
            >
              Get started
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 text-xs text-fg-subtle">
          <BrandMark compact />
          <span>© {new Date().getFullYear()} KithbookCRM</span>
        </div>
      </footer>
    </div>
  );
}

/** Illustrative rows for the preview (not real data). */
const PREVIEW_ROWS: { name: string; email: string; company: string; status: CustomerStatus }[] = [
  {
    name: 'Priya Shah',
    email: 'priya@northwind.co',
    company: 'Northwind Bakery',
    status: 'PROPOSAL_SENT',
  },
  { name: 'Tom Okafor', email: 'tom@okafor.io', company: 'Okafor Joinery', status: 'INTERESTED' },
  { name: 'Lena Fischer', email: 'lena@fischer.studio', company: 'Studio Fischer', status: 'WON' },
  { name: 'Marcus Reid', email: 'marcus@reidco.com', company: 'Reid & Co', status: 'CONTACTED' },
  { name: 'Aiko Tanaka', email: 'aiko@tanaka.jp', company: 'Tanaka Florists', status: 'NEW_LEAD' },
];

/** A static picture of the app (sidebar + customer table), built from the real components. */
function ProductPreview() {
  return (
    <div
      aria-hidden
      className="overflow-hidden rounded-xl border border-line bg-surface text-left shadow-popover"
    >
      <div className="flex h-9 items-center gap-1.5 border-b border-line bg-surface-subtle px-3">
        {['bg-[#ff5f57]', 'bg-[#febc2e]', 'bg-[#28c840]'].map((c) => (
          <span key={c} className={cn('size-2.5 rounded-full opacity-80', c)} />
        ))}
      </div>
      <div className="flex">
        <div className="hidden w-48 shrink-0 border-r border-line bg-surface-subtle p-2.5 sm:block">
          <div className="flex items-center gap-2 px-1.5 py-1">
            <Avatar name="Acme Studio" shape="square" size="sm" />
            <span className="text-sm font-semibold text-fg">Acme Studio</span>
          </div>
          <div className="mt-2 flex h-7 items-center gap-2 rounded-md border border-line bg-surface px-2 text-xs text-fg-subtle">
            <Search className="size-3" /> Search
          </div>
          <p className="mt-4 px-1.5 text-2xs font-medium tracking-wide text-fg-subtle uppercase">
            Pipeline
          </p>
          <ul className="mt-1 space-y-0.5">
            {STATUSES.map((status) => (
              <li key={status} className="flex h-7 items-center gap-2 px-1.5 text-xs text-fg-muted">
                <span className={cn('size-2 rounded-full', STATUS_DOT[status])} />
                {STATUS_LABELS[status]}
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span className="text-sm font-semibold text-fg">Customers</span>
            <span className="rounded-md bg-ink px-2 py-1 text-xs font-medium text-white">
              Add customer
            </span>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface-subtle text-left text-xs text-fg-muted">
                <th className="h-8 px-4 font-medium">Customer</th>
                <th className="hidden h-8 px-3 font-medium md:table-cell">Email</th>
                <th className="hidden h-8 px-3 font-medium sm:table-cell">Company</th>
                <th className="h-8 px-3 font-medium">Stage</th>
              </tr>
            </thead>
            <tbody>
              {PREVIEW_ROWS.map((row) => (
                <tr key={row.name} className="border-t border-line">
                  <td className="h-10 px-4">
                    <span className="flex items-center gap-2 font-medium text-fg">
                      <Avatar name={row.name} size="sm" />
                      {row.name}
                    </span>
                  </td>
                  <td className="hidden px-3 text-fg-muted md:table-cell">{row.email}</td>
                  <td className="hidden px-3 text-fg-muted sm:table-cell">{row.company}</td>
                  <td className="px-3">
                    <StatusBadge status={row.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
