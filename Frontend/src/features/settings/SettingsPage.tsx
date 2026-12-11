import { LogOut, Monitor, Settings, ShieldCheck, Smartphone } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { getErrorMessage } from '../../api/errors.ts';
import type { Session, User } from '../../api/types.ts';
import { ErrorState } from '../../components/feedback/ErrorState.tsx';
import { PageBody, PageHeader } from '../../components/layout/Page.tsx';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { Badge } from '../../components/ui/Badge.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Card } from '../../components/ui/Card.tsx';
import { Property, PropertyList } from '../../components/ui/PropertyList.tsx';
import { Skeleton } from '../../components/ui/Skeleton.tsx';
import { formatDate, formatRelativeTime } from '../../lib/format.ts';
import { describeUserAgent, isMobileUserAgent } from '../../lib/userAgent.ts';
import { useLogout, useSession } from '../auth/hooks.ts';
import { useLogoutEverywhere, useRevokeSession, useSessions } from './hooks.ts';

export function SettingsPage() {
  const { data: user } = useSession();

  return (
    <>
      <PageHeader
        title="Settings"
        icon={<Settings aria-hidden />}
        description="Your account and where you're signed in"
      />
      <PageBody className="max-w-6xl">
        <div className="divide-y divide-line">
          {user && <AccountSection user={user} />}
          <SessionsSection timeZone={user?.timezone} />
        </div>
      </PageBody>
    </>
  );
}

/**
 * One settings topic: its name and explanation on the left, the content on the right
 * (stacked on narrow screens).
 */
function SettingsSection({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="grid gap-4 py-6 first:pt-0 last:pb-0 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-10"
    >
      <div>
        <h2 id={titleId} className="text-sm font-semibold text-fg">
          {title}
        </h2>
        <p className="mt-1 text-sm text-fg-muted">{description}</p>
        {action && <div className="mt-4">{action}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function AccountSection({ user }: { user: User }) {
  return (
    <SettingsSection
      title="Account"
      description="The details on your account. Dashboard dates and trends use your time zone."
    >
      <Card>
        <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
          <Avatar name={user.name} size="lg" />
          <div className="min-w-0">
            <p className="truncate font-medium text-fg">{user.name}</p>
            <p className="truncate text-sm text-fg-muted">{user.businessName}</p>
          </div>
        </div>
        <PropertyList className="px-4">
          <Property label="Name">{user.name}</Property>
          <Property label="Business">{user.businessName}</Property>
          <Property label="Email">{user.email}</Property>
          <Property label="Time zone">{user.timezone}</Property>
          <Property label="Member since">{formatDate(user.createdAt, user.timezone)}</Property>
        </PropertyList>
      </Card>
    </SettingsSection>
  );
}

function SessionsSection({ timeZone }: { timeZone?: string }) {
  const sessions = useSessions();
  const others = sessions.data?.filter((s) => !s.current).length ?? 0;

  return (
    <SettingsSection
      title="Active sessions"
      description="Browsers and devices signed in to your account. Sign out any you don't recognise."
      action={sessions.data && <LogoutEverywhere />}
    >
      {sessions.isPending ? (
        <div className="space-y-2" aria-hidden>
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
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
          <Card>
            <ul className="divide-y divide-line">
              {sessions.data.map((session) => (
                <SessionRow key={session.id} session={session} timeZone={timeZone} />
              ))}
            </ul>
          </Card>
          {others === 0 && (
            <p className="mt-3 flex items-center gap-2 text-sm text-fg-muted">
              <ShieldCheck aria-hidden className="size-4 text-success" />
              You're only signed in on this device.
            </p>
          )}
        </>
      )}
    </SettingsSection>
  );
}

function SessionRow({ session, timeZone }: { session: Session; timeZone?: string }) {
  const revoke = useRevokeSession();
  const device = describeUserAgent(session.userAgent);
  const Icon = isMobileUserAgent(session.userAgent) ? Smartphone : Monitor;

  return (
    <li className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-subtle text-fg-muted">
          <Icon aria-hidden className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-fg">
            {device}
            {session.current && <Badge tone="success">This device</Badge>}
          </p>
          <p className="mt-0.5 text-xs text-fg-subtle">
            {session.current
              ? 'Active now'
              : `Last active ${formatRelativeTime(session.lastUsedAt)}`}
            {session.ipAddress && <> · {session.ipAddress}</>}
            {' · '}Signed in {formatDate(session.createdAt, timeZone)}
          </p>
          {revoke.isError && (
            <p role="alert" className="mt-1 text-sm text-danger">
              {getErrorMessage(revoke.error)}
            </p>
          )}
        </div>
      </div>
      {session.current ? (
        <SignOutHere />
      ) : (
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

/** Signs out of this browser only (other devices stay signed in). */
function SignOutHere() {
  const logout = useLogout();
  return (
    <Button
      size="sm"
      onClick={() => logout.mutate()}
      disabled={logout.isPending}
      aria-label="Sign out of this device"
      className="self-start sm:self-center"
    >
      {logout.isPending ? 'Signing out…' : 'Sign out'}
    </Button>
  );
}

/** Signs out every session including this one, after an inline confirmation. */
function LogoutEverywhere() {
  const [confirming, setConfirming] = useState(false);
  const logoutAll = useLogoutEverywhere();

  if (!confirming) {
    return (
      <Button size="sm" variant="danger" onClick={() => setConfirming(true)}>
        <LogOut aria-hidden className="size-3.5" />
        Sign out everywhere
      </Button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Confirm signing out everywhere"
      className="flex flex-col items-start gap-2"
    >
      <p className="text-sm text-fg-muted">This signs you out here too.</p>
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
        <p role="alert" className="text-sm text-danger">
          {getErrorMessage(logoutAll.error)}
        </p>
      )}
    </div>
  );
}
