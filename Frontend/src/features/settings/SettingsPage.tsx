import { LogOut, Monitor, ShieldCheck, Smartphone } from 'lucide-react';
import { useId, useState } from 'react';
import { getErrorMessage } from '../../api/errors.ts';
import type { Session, User } from '../../api/types.ts';
import { ErrorState } from '../../components/feedback/ErrorState.tsx';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Card, CardHeader } from '../../components/ui/Card.tsx';
import { PageHeader } from '../../components/ui/PageHeader.tsx';
import { Skeleton } from '../../components/ui/Skeleton.tsx';
import { formatDate, formatRelativeTime } from '../../lib/format.ts';
import { describeUserAgent, isMobileUserAgent } from '../../lib/userAgent.ts';
import { useSession } from '../auth/hooks.ts';
import { useLogoutEverywhere, useRevokeSession, useSessions } from './hooks.ts';

export function SettingsPage() {
  const { data: user } = useSession();

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Your account and where you're signed in" />
      {user && <AccountCard user={user} />}
      <SessionsCard timeZone={user?.timezone} />
    </div>
  );
}

function AccountCard({ user }: { user: User }) {
  const titleId = useId();
  const rows: [string, string][] = [
    ['Name', user.name],
    ['Business', user.businessName],
    ['Email', user.email],
    ['Time zone', user.timezone],
    ['Member since', formatDate(user.createdAt, user.timezone)],
  ];

  return (
    <Card aria-labelledby={titleId}>
      <CardHeader
        titleId={titleId}
        title="Account"
        description="The details on your account. Dashboard dates and trends use your time zone."
      />
      <div className="flex flex-col gap-6 p-5 sm:flex-row sm:items-start">
        <div className="flex items-center gap-3 sm:w-56 sm:shrink-0">
          <Avatar name={user.name} />
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900">{user.name}</p>
            <p className="truncate text-sm text-slate-500">{user.businessName}</p>
          </div>
        </div>
        <dl className="grid flex-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">
                {label}
              </dt>
              <dd className="mt-1 truncate text-sm text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
}

function SessionsCard({ timeZone }: { timeZone?: string }) {
  const titleId = useId();
  const sessions = useSessions();
  const others = sessions.data?.filter((s) => !s.current).length ?? 0;

  return (
    <Card aria-labelledby={titleId}>
      <CardHeader
        titleId={titleId}
        title="Active sessions"
        description="Browsers and devices signed in to your account. Sign out any you don't recognise."
        action={sessions.data && <LogoutEverywhere />}
      />
      <div className="p-5 pt-4">
        {sessions.isPending ? (
          <div className="space-y-3" aria-hidden>
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : sessions.isError ? (
          <ErrorState
            error={sessions.error}
            title="Couldn't load your sessions"
            onRetry={() => void sessions.refetch()}
          />
        ) : (
          <>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {sessions.data.map((session) => (
                <SessionRow key={session.id} session={session} timeZone={timeZone} />
              ))}
            </ul>
            {others === 0 && (
              <p className="mt-3 flex items-center gap-2 text-sm text-slate-500">
                <ShieldCheck aria-hidden className="size-4 text-emerald-600" />
                You're only signed in on this device.
              </p>
            )}
          </>
        )}
      </div>
    </Card>
  );
}

function SessionRow({ session, timeZone }: { session: Session; timeZone?: string }) {
  const revoke = useRevokeSession();
  const device = describeUserAgent(session.userAgent);
  const Icon = isMobileUserAgent(session.userAgent) ? Smartphone : Monitor;

  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
          <Icon aria-hidden className="size-4.5" />
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900">
            {device}
            {session.current && (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20 ring-inset">
                This device
              </span>
            )}
          </p>
          <p className="mt-0.5 text-sm text-slate-500">
            {session.current
              ? 'Active now'
              : `Last active ${formatRelativeTime(session.lastUsedAt)}`}
            {session.ipAddress && <> · {session.ipAddress}</>}
            {' · '}Signed in {formatDate(session.createdAt, timeZone)}
          </p>
          {revoke.isError && (
            <p role="alert" className="mt-1 text-sm text-red-600">
              {getErrorMessage(revoke.error)}
            </p>
          )}
        </div>
      </div>
      {!session.current && (
        <Button
          size="sm"
          onClick={() => revoke.mutate(session.id)}
          disabled={revoke.isPending}
          aria-label={`Sign out ${device}`}
          className="self-start sm:self-center"
        >
          {revoke.isPending ? 'Signing out…' : 'Sign out'}
        </Button>
      )}
    </li>
  );
}

/** Signs out every session including this one, after an inline confirmation. */
function LogoutEverywhere() {
  const [confirming, setConfirming] = useState(false);
  const logoutAll = useLogoutEverywhere();

  if (!confirming) {
    return (
      <Button size="sm" variant="danger" onClick={() => setConfirming(true)}>
        <LogOut aria-hidden className="size-4" />
        Sign out everywhere
      </Button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Confirm signing out everywhere"
      className="flex flex-col items-end gap-2"
    >
      <p className="text-sm text-slate-600">This signs you out here too.</p>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setConfirming(false)}
          disabled={logoutAll.isPending}
        >
          Cancel
        </Button>
        <Button
          size="sm"
          variant="danger"
          onClick={() => logoutAll.mutate()}
          disabled={logoutAll.isPending}
        >
          {logoutAll.isPending ? 'Signing out…' : 'Yes, sign out everywhere'}
        </Button>
      </div>
      {logoutAll.isError && (
        <p role="alert" className="text-sm text-red-600">
          {getErrorMessage(logoutAll.error)}
        </p>
      )}
    </div>
  );
}
