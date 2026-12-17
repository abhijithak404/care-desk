'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Activity, AlertTriangle, ArrowRight, Check, CheckCircle2, Clock, Eye, EyeOff, Mail, ShieldX, UserPlus, X } from 'lucide-react';
import { validatePasswordStrength } from '@/lib/permissions';
import { diffDaysISO, formatDateMedium } from '@/lib/dates';
import { useClinic } from '@/context/ClinicContext';
import { cx } from '@/components/ui/primitives';
import { StaffMember } from '@/types/clinic';

const INVITE_VALID_DAYS = 3;

const ROLE_LABEL: Record<StaffMember['role'], string> = {
  admin: 'Administrator',
  receptionist: 'Front desk',
  doctor: 'Doctor',
  nurse: 'Nurse',
};

const inputClass =
  'h-12 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:outline-none focus:ring-3 focus:ring-[color-mix(in_srgb,var(--brand-primary)_22%,transparent)]';

export function AcceptInviteView() {
  const { hydrated } = useClinic();
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4 sm:p-6">
      <main className="w-full max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--brand-primary)] text-white">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-lg font-bold text-[var(--text-primary)]">CareDesk</span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-3 py-1 text-xs font-semibold text-[var(--brand-primary)]">
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Staff invite
          </span>
        </div>
        {hydrated ? <InviteFlow /> : <div className="h-80 animate-pulse rounded-2xl bg-[var(--bg-muted)]" aria-busy="true" aria-label="Loading invite" />}
      </main>
    </div>
  );
}

function InviteFlow() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { staff, today } = useClinic();
  const email = (searchParams.get('email') ?? '').trim().toLowerCase();
  const [accepted, setAccepted] = useState(false);

  const setEmail = (next: string) => {
    router.replace(next ? `${pathname}?email=${encodeURIComponent(next)}` : pathname, { scroll: false });
  };

  if (accepted) {
    return (
      <div className="space-y-3 py-8 text-center" role="status">
        <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300">
          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">You’re in</h1>
        <p className="text-sm text-[var(--text-secondary)]">Opening your workspace…</p>
      </div>
    );
  }

  if (!email) return <FindInvite onFind={setEmail} pending={staff.filter((s) => s.status === 'invited')} />;

  const member = staff.find((s) => s.email.toLowerCase() === email);
  if (!member) {
    return (
      <StateMessage
        icon={Mail}
        tone="amber"
        title="We couldn’t find this invite"
        body={
          <>
            There’s no pending invite for <strong className="text-[var(--text-primary)]">{email}</strong>. Check the address in your invite
            email, or ask your clinic admin to send a new one.
          </>
        }
        action={
          <button type="button" onClick={() => setEmail('')} className={primaryBtn}>
            Try another email
          </button>
        }
      />
    );
  }
  if (member.status === 'deactivated') {
    return (
      <StateMessage
        icon={ShieldX}
        tone="rose"
        title="This invite has been revoked"
        body="Your clinic admin has cancelled this invite. Contact them if you think this is a mistake."
      />
    );
  }
  if (member.status === 'active') {
    return (
      <StateMessage
        icon={CheckCircle2}
        tone="emerald"
        title="This invite was already used"
        body={
          <>
            The account for <strong className="text-[var(--text-primary)]">{member.email}</strong> is set up. Sign in with your password instead.
          </>
        }
        action={
          <Link href="/login" className={primaryBtn}>
            Go to sign in
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        }
      />
    );
  }
  if (member.invitedAt && diffDaysISO(today, member.invitedAt) > INVITE_VALID_DAYS) {
    return (
      <StateMessage
        icon={Clock}
        tone="amber"
        title="This invite has expired"
        body={`Invites are valid for 72 hours. This one was sent on ${formatDateMedium(member.invitedAt)} — ask your clinic admin to resend it.`}
      />
    );
  }
  return <AcceptForm key={member.id} member={member} onAccepted={() => setAccepted(true)} />;
}

const primaryBtn =
  'flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand-primary)] text-sm font-semibold text-white transition hover:bg-[var(--brand-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)] disabled:opacity-60';

function FindInvite({ onFind, pending }: { onFind: (email: string) => void; pending: StaffMember[] }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">Accept your invite</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">Enter the email address your invite was sent to.</p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())) {
            setError('Enter a valid email address.');
            return;
          }
          onFind(value.trim().toLowerCase());
        }}
        noValidate
        className="space-y-4"
      >
        <div>
          <label htmlFor="invite-email" className="mb-1.5 block text-sm font-semibold text-[var(--text-primary)]">
            Work email
          </label>
          <input
            id="invite-email"
            type="email"
            autoComplete="email"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? 'invite-email-error' : undefined}
            placeholder="name@clinic.com"
            className={inputClass}
          />
          {error && (
            <p id="invite-email-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}
        </div>
        <button type="submit" className={primaryBtn}>
          Find my invite
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      {pending.length > 0 && (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-3.5">
          <p className="mb-2 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">Demo · pending invites</p>
          <ul className="space-y-1.5">
            {pending.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => onFind(m.email)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--bg-muted)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">{m.fullName}</span>
                    <span className="block truncate text-xs text-[var(--text-secondary)]">{m.email}</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-[var(--bg-muted)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                    {ROLE_LABEL[m.role]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-center text-xs text-[var(--text-muted)]">
        Already activated?{' '}
        <Link href="/login" className="font-semibold text-[var(--brand-primary)] hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}

function AcceptForm({ member, onAccepted }: { member: StaffMember; onAccepted: () => void }) {
  const router = useRouter();
  const { settings, staff, acceptInvite } = useClinic();
  const [fullName, setFullName] = useState(member.fullName);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inviter = staff.find((s) => s.role === 'admin' && s.status === 'active');

  const rules = [
    { label: 'At least 10 characters', ok: password.length >= 10 },
    { label: 'Contains a letter', ok: /[a-zA-Z]/.test(password) },
    { label: 'Contains a number', ok: /[0-9]/.test(password) },
  ];
  const nameError = fullName.trim().length < 2 ? 'Enter your full name.' : null;
  const passwordError = validatePasswordStrength(password);
  const confirmError = confirm !== password ? 'Passwords don’t match.' : null;

  const handleAccept = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setError(null);
    if (nameError || passwordError || confirmError) return;
    setBusy(true);
    const result = acceptInvite(member.email, fullName, password);
    if (!result.ok) {
      setBusy(false);
      setError(result.error ?? 'Could not accept the invite.');
      return;
    }
    onAccepted();
    router.push(result.landing ?? '/dashboard');
  };

  return (
    <form onSubmit={handleAccept} noValidate className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">Join {settings.name}</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          You’ve been invited as <strong className="text-[var(--text-primary)]">{member.title || ROLE_LABEL[member.role]}</strong>
          {member.role === 'doctor' ? ' (doctor)' : ''}
          {inviter ? (
            <>
              {' '}
              by <strong className="text-[var(--text-primary)]">{inviter.fullName}</strong>
            </>
          ) : null}
          {member.invitedAt ? ` on ${formatDateMedium(member.invitedAt)}` : ''}.
        </p>
        <p className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full bg-[var(--bg-muted)] px-3 py-1 text-xs text-[var(--text-secondary)]">
          <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{member.email}</span>
        </p>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {error}{' '}
            <Link href="/login" className="font-semibold underline">
              Go to sign in
            </Link>
          </span>
        </div>
      )}

      <div>
        <label htmlFor="invite-name" className="mb-1.5 block text-sm font-semibold text-[var(--text-primary)]">
          Full name
        </label>
        <input
          id="invite-name"
          name="fullName"
          type="text"
          required
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          aria-invalid={(submitted && Boolean(nameError)) || undefined}
          className={inputClass}
        />
        {submitted && nameError && <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{nameError}</p>}
      </div>

      <div>
        <label htmlFor="invite-pwd" className="mb-1.5 block text-sm font-semibold text-[var(--text-primary)]">
          Set a password
        </label>
        <div className="relative">
          <input
            id="invite-pwd"
            name="password"
            type={show ? 'text' : 'password'}
            required
            minLength={10}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={(submitted && Boolean(passwordError)) || undefined}
            aria-describedby="invite-pwd-rules"
            placeholder="At least 10 characters with a letter & number"
            className={cx(inputClass, 'pr-12')}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? 'Hide password' : 'Show password'}
            aria-pressed={show}
            className="absolute top-1/2 right-2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
          >
            {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
        <ul id="invite-pwd-rules" className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-3" aria-label="Password rules">
          {rules.map((r) => (
            <li
              key={r.label}
              className={cx(
                'flex items-center gap-1.5 text-xs',
                r.ok ? 'text-emerald-700 dark:text-emerald-300' : submitted ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--text-muted)]'
              )}
            >
              {r.ok ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              {r.label}
              <span className="sr-only">{r.ok ? '(met)' : '(not met)'}</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <label htmlFor="invite-pwd2" className="mb-1.5 block text-sm font-semibold text-[var(--text-primary)]">
          Confirm password
        </label>
        <input
          id="invite-pwd2"
          name="confirm"
          type={show ? 'text' : 'password'}
          required
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          aria-invalid={(submitted && Boolean(confirmError)) || undefined}
          className={inputClass}
        />
        {submitted && confirmError && <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{confirmError}</p>}
      </div>

      <button type="submit" disabled={busy} className={primaryBtn}>
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        <span>{member.role === 'doctor' ? 'Activate account & set up profile' : 'Activate account'}</span>
      </button>

      <p className="text-center text-xs text-[var(--text-muted)]">
        Not {member.fullName}?{' '}
        <Link href="/accept-invite" className="font-semibold text-[var(--brand-primary)] hover:underline">
          Use another email
        </Link>
        {' · '}
        <Link href="/login" className="font-semibold text-[var(--brand-primary)] hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}

function StateMessage({
  icon: Icon,
  tone,
  title,
  body,
  action,
}: {
  icon: typeof Mail;
  tone: 'amber' | 'rose' | 'emerald';
  title: string;
  body: React.ReactNode;
  action?: React.ReactNode;
}) {
  const tones = {
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300',
    rose: 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300',
    emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300',
  };
  return (
    <div className="space-y-4 text-center" role="status">
      <span className={cx('mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl', tones[tone])}>
        <Icon className="h-7 w-7" aria-hidden="true" />
      </span>
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">{title}</h1>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{body}</p>
      </div>
      {action}
      <p className="text-xs text-[var(--text-muted)]">
        <Link href="/login" className="font-semibold text-[var(--brand-primary)] hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
