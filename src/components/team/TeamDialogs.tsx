'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Lock, Megaphone, Search, ShieldCheck } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, Avatar, FieldError, FieldLabel, Pill, Toggle, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { useTeam } from '@/context/TeamContext';
import { ROLE_LABEL } from '@/lib/permissions';
import type { UserRole } from '@/types/clinic';
import { ROLE_TONE, TEAM_ROLES, messagingRuleText, rolePlural } from './team-utils';

/* ------------------------------------------------------------------ */
/* New direct message                                                  */
/* ------------------------------------------------------------------ */

export function NewMessageDialog({ open, onClose, onStarted }: { open: boolean; onClose: () => void; onStarted: (threadId: string) => void }) {
  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId="team-new-message-title"
      title="New message"
      subtitle="Start a direct chat with a colleague."
      maxWidthClass="max-w-lg"
    >
      {open && <StaffPicker onStarted={onStarted} />}
    </NativeDialog>
  );
}

function StaffPicker({ onStarted }: { onStarted: (threadId: string) => void }) {
  const { staff, user, permissions } = useClinic();
  const { canMessage, startDirect } = useTeam();
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const myRole: UserRole = user?.role ?? 'receptionist';
  const rule = messagingRuleText(myRole, permissions.messageRoles);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const people = staff
      .filter((s) => s.status === 'active' && s.id !== user?.id)
      .filter((s) => !q || `${s.fullName} ${s.title} ${ROLE_LABEL[s.role]}`.toLowerCase().includes(q))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
    return TEAM_ROLES.map((role) => ({ role, people: people.filter((p) => p.role === role) })).filter((g) => g.people.length > 0);
  }, [query, staff, user?.id]);

  const start = (staffId: string) => {
    const res = startDirect(staffId);
    if (!res.ok || !res.threadId) {
      setError(res.error ?? 'That chat couldn’t be opened. Try again.');
      return;
    }
    onStarted(res.threadId);
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
        <input
          type="search"
          autoFocus
          className="field pl-9"
          placeholder="Search name or role"
          aria-label="Search colleagues"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <p className="flex items-start gap-1.5 text-xs text-[var(--text-secondary)]">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
        <span>
          {rule}
          {permissions.canManageStaff && (
            <>
              {' '}
              <Link href="/settings?tab=roles" className="font-semibold text-[var(--brand-primary)] hover:underline">
                Change in Roles &amp; permissions
              </Link>
            </>
          )}
        </span>
      </p>
      {error && <Alert tone="rose">{error}</Alert>}

      {groups.length === 0 ? (
        <p className="py-6 text-center text-sm text-[var(--text-muted)]">{query ? `No colleagues match “${query}”.` : 'No other active staff yet.'}</p>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => {
            const allowedRole = permissions.messageRoles.includes(g.role);
            const reason = allowedRole
              ? undefined
              : `${rule} ${permissions.canManageStaff ? 'You can change this in Roles & permissions.' : 'Ask an admin to change this in Roles & permissions.'}`;
            return (
              <section key={g.role} aria-labelledby={`team-pick-${g.role}`}>
                <h3 id={`team-pick-${g.role}`} className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                  {rolePlural(g.role)}
                  {!allowedRole && <Lock className="h-3 w-3" aria-hidden="true" />}
                </h3>
                {reason && <p className="mb-1.5 text-xs text-[var(--text-muted)]">{reason}</p>}
                <ul className="space-y-1">
                  {g.people.map((p) => {
                    const ok = canMessage(p.id);
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          disabled={!ok}
                          onClick={() => start(p.id)}
                          title={ok ? undefined : reason}
                          aria-label={ok ? `Message ${p.fullName}` : `${p.fullName} — you can’t message ${rolePlural(p.role)}`}
                          className={cx(
                            'flex w-full items-center gap-3 rounded-2xl border px-3 py-2 text-left transition',
                            ok
                              ? 'border-[var(--border-subtle)] hover:border-[var(--brand-primary)] hover:bg-[var(--bg-muted)]'
                              : 'cursor-not-allowed border-dashed border-[var(--border-subtle)] opacity-55'
                          )}
                        >
                          <Avatar name={p.fullName} src={p.avatarUrl} size={36} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">{p.fullName}</span>
                            <span className="block truncate text-xs text-[var(--text-muted)]">{p.title || ROLE_LABEL[p.role]}</span>
                          </span>
                          {ok ? <Pill tone={ROLE_TONE[p.role]}>{ROLE_LABEL[p.role]}</Pill> : <Lock className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* New channel (announcers only)                                       */
/* ------------------------------------------------------------------ */

export function NewChannelDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (threadId: string) => void }) {
  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId="team-new-channel-title"
      title="New channel"
      subtitle="A shared room for a team or topic."
      maxWidthClass="max-w-lg"
    >
      {open && <ChannelForm onCancel={onClose} onCreated={onCreated} />}
    </NativeDialog>
  );
}

function ChannelForm({ onCancel, onCreated }: { onCancel: () => void; onCreated: (threadId: string) => void }) {
  const { user } = useClinic();
  const { createChannel } = useTeam();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [roles, setRoles] = useState<UserRole[]>([...TEAM_ROLES]);
  const [announcementOnly, setAnnouncementOnly] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameError = !name.trim() ? 'Name the channel.' : undefined;
  const rolesError = roles.length === 0 ? 'Choose who can see it.' : undefined;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (nameError || rolesError) return;
    const res = createChannel({ name, description, roles, announcementOnly });
    if (!res.ok || !res.threadId) {
      setError(res.error ?? 'The channel couldn’t be created. Try again.');
      return;
    }
    onCreated(res.threadId);
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div>
        <FieldLabel htmlFor="team-ch-name" required>
          Name
        </FieldLabel>
        <input
          id="team-ch-name"
          className="field"
          value={name}
          maxLength={40}
          autoFocus
          placeholder="e.g. Pharmacy"
          onChange={(e) => setName(e.target.value)}
          aria-invalid={submitted && nameError ? true : undefined}
          aria-describedby={submitted && nameError ? 'team-ch-name-error' : undefined}
        />
        <FieldError id="team-ch-name-error">{submitted ? nameError : undefined}</FieldError>
      </div>
      <div>
        <FieldLabel htmlFor="team-ch-desc" hint="Optional">
          Description
        </FieldLabel>
        <input
          id="team-ch-desc"
          className="field"
          value={description}
          maxLength={120}
          placeholder="What is this channel for?"
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <fieldset aria-describedby={submitted && rolesError ? 'team-ch-roles-error' : undefined}>
        <legend className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Who can see it</legend>
        <div className="grid grid-cols-2 gap-2">
          {TEAM_ROLES.map((r) => {
            const on = roles.includes(r);
            const mine = r === user?.role;
            return (
              <label
                key={r}
                className={cx(
                  'flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition',
                  mine ? 'cursor-not-allowed' : 'cursor-pointer',
                  on ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--text-primary)]' : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                )}
              >
                <input
                  type="checkbox"
                  className="h-4 w-4 shrink-0 accent-[var(--brand-primary)]"
                  checked={on || mine}
                  disabled={mine}
                  onChange={(e) => setRoles((prev) => (e.target.checked ? TEAM_ROLES.filter((x) => x === r || prev.includes(x)) : prev.filter((x) => x !== r)))}
                />
                <span className="truncate capitalize">{rolePlural(r)}</span>
                {mine && <span className="ml-auto shrink-0 text-[11px] text-[var(--text-muted)]">You</span>}
              </label>
            );
          })}
        </div>
        <FieldError id="team-ch-roles-error">{submitted ? rolesError : undefined}</FieldError>
      </fieldset>
      <div className="rounded-2xl border border-[var(--border-subtle)] p-3">
        <Toggle
          checked={announcementOnly}
          onChange={setAnnouncementOnly}
          label={
            <span className="inline-flex items-center gap-1.5">
              <Megaphone className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" /> Announcements only
            </span>
          }
          description="Everyone who can see it can read. Only people allowed to post staff announcements can write."
        />
      </div>
      {error && <Alert tone="rose">{error}</Alert>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onCancel} className="btn-secondary h-10 px-4 text-sm">
          Cancel
        </button>
        <button type="submit" className="btn-primary h-10 px-4 text-sm">
          Create channel
        </button>
      </div>
    </form>
  );
}
