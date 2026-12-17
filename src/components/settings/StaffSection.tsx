'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  KeyRound,
  Mail,
  MessageSquare,
  Search,
  ShieldCheck,
  ShieldOff,
  Stethoscope,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { useTeam } from '@/context/TeamContext';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, Avatar, Card, EmptyState, FieldError, Pill, Segmented, TableWrap, cx, tdClass, thClass } from '@/components/ui/primitives';
import { PERMISSION_GROUPS, RolePermissions } from '@/lib/permissions';
import { formatDateShort, relativeDayLabel } from '@/lib/dates';
import { StaffMember, UserRole } from '@/types/clinic';
import { ConfirmDialog, CopyField, SectionIntro, TextField, absoluteUrl, destructiveBtn } from './shared';

const ROLE_LABEL: Record<UserRole, string> = { admin: 'Admin', receptionist: 'Receptionist', doctor: 'Doctor', nurse: 'Nurse' };
const ROLE_TONE: Record<UserRole, 'violet' | 'sky' | 'brand' | 'amber'> = { admin: 'violet', receptionist: 'sky', doctor: 'brand', nurse: 'amber' };
const INVITABLE: UserRole[] = ['receptionist', 'nurse', 'admin'];
const DEFAULT_TITLE: Record<UserRole, string> = { admin: 'Clinic Administrator', receptionist: 'Front Desk', nurse: 'Staff Nurse', doctor: '' };

type StatusFilter = 'all' | StaffMember['status'];

const STATUS_PILL: Record<StaffMember['status'], { label: string; tone: 'emerald' | 'sky' | 'slate' }> = {
  active: { label: 'Active', tone: 'emerald' },
  invited: { label: 'Invited', tone: 'sky' },
  deactivated: { label: 'Deactivated', tone: 'slate' },
};

type PendingAction =
  | { kind: 'deactivate' | 'reactivate'; member: StaffMember }
  | { kind: 'role'; member: StaffMember; role: UserRole }
  | { kind: 'reset2fa'; member: StaffMember };

export function StaffSection() {
  const { staff, user, setStaffStatus, updateStaff, resendInvite, pushToast } = useClinic();
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [resentLink, setResentLink] = useState<{ name: string; link: string } | null>(null);

  const activeAdmins = staff.filter((s) => s.role === 'admin' && s.status === 'active').length;

  const counts = useMemo(
    () => ({
      all: staff.length,
      active: staff.filter((s) => s.status === 'active').length,
      invited: staff.filter((s) => s.status === 'invited').length,
      deactivated: staff.filter((s) => s.status === 'deactivated').length,
    }),
    [staff]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return staff
      .filter((s) => filter === 'all' || s.status === filter)
      .filter((s) => !q || `${s.fullName} ${s.email} ${s.title} ${s.role}`.toLowerCase().includes(q))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [filter, query, staff]);

  const closePending = () => {
    setPending(null);
    setActionError(null);
  };

  const confirmPending = () => {
    if (!pending) return;
    const { member } = pending;
    if (pending.kind === 'deactivate' || pending.kind === 'reactivate') {
      const res = setStaffStatus(member.id, pending.kind === 'deactivate' ? 'deactivated' : 'active');
      if (!res.ok) {
        setActionError(res.error ?? 'Something went wrong. Try again.');
        return;
      }
    } else if (pending.kind === 'role') {
      updateStaff(member.id, { role: pending.role, title: member.title || DEFAULT_TITLE[pending.role] });
      pushToast({ title: 'Role updated', description: `${member.fullName} is now ${ROLE_LABEL[pending.role].toLowerCase()}.`, variant: 'success' });
    } else if (pending.kind === 'reset2fa') {
      updateStaff(member.id, { twoFactorEnabled: false });
      pushToast({ title: 'Two-factor reset', description: `${member.fullName} will set it up again at next sign-in.`, variant: 'info' });
    }
    closePending();
  };

  const onResend = (m: StaffMember) => {
    const link = resendInvite(m.id);
    setResentLink({ name: m.fullName, link: absoluteUrl(link) });
  };

  return (
    <div className="space-y-5">
      <SectionIntro
        title="Staff & roles"
        description="Invite people, change what they can do and remove access when they leave."
        actions={
          <button type="button" onClick={() => setInviteOpen(true)} className="btn-primary h-10 px-4 text-sm">
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Invite staff
          </button>
        }
      />

      {resentLink && (
        <Card className="border-sky-200 dark:border-sky-800/60">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-semibold text-[var(--text-primary)]">New invite link for {resentLink.name}</p>
            <button type="button" onClick={() => setResentLink(null)} aria-label="Dismiss invite link" className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-muted)]">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="mb-3 text-xs text-[var(--text-secondary)]">The email was re-sent. You can also share this link directly; it is valid for 72 hours.</p>
          <CopyField id="resent-invite-link" label="Invite link" value={resentLink.link} />
        </Card>
      )}

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Segmented<StatusFilter>
            label="Filter staff by status"
            size="sm"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All', count: counts.all },
              { value: 'active', label: 'Active', count: counts.active },
              { value: 'invited', label: 'Invited', count: counts.invited },
              { value: 'deactivated', label: 'Deactivated', count: counts.deactivated },
            ]}
          />
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
            <input type="search" className="field pl-9" placeholder="Search name, email or role" aria-label="Search staff" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>

        <p className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-secondary)]">
          <span>Each person has one role. The role decides what they can do.</span>
          <Link
            href="/settings?tab=roles"
            className="inline-flex items-center gap-1 rounded-full font-semibold text-[var(--brand-primary)] hover:underline"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Roles &amp; permissions
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </p>

        {rows.length === 0 ? (
          <EmptyState icon={Users} compact title="No staff match" description="Try another filter or search term." />
        ) : (
          <TableWrap label="Staff members">
            <thead>
              <tr>
                <th scope="col" className={thClass}>Name</th>
                <th scope="col" className={thClass}>Role</th>
                <th scope="col" className={thClass}>Status</th>
                <th scope="col" className={thClass}>Last sign-in</th>
                <th scope="col" className={thClass}>2FA</th>
                <th scope="col" className={cx(thClass, 'text-right')}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => {
                const isSelf = m.id === user?.id;
                const isLastAdmin = m.role === 'admin' && m.status === 'active' && activeAdmins <= 1;
                const roleLocked = isSelf || m.role === 'doctor' || isLastAdmin || m.status === 'deactivated';
                const roleHint = isSelf ? 'You can’t change your own role' : m.role === 'doctor' ? 'Doctor roles are managed from the doctor profile' : isLastAdmin ? 'The clinic needs at least one active admin' : undefined;
                return (
                  <tr key={m.id} className={cx(m.status === 'deactivated' && 'opacity-60')}>
                    <td className={tdClass}>
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={m.fullName} src={m.avatarUrl} size={36} />
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
                            {m.fullName}
                            {isSelf && <Pill tone="brand">You</Pill>}
                          </p>
                          <p className="truncate text-xs text-[var(--text-secondary)]">{m.email}</p>
                          {m.title && <p className="truncate text-[11px] text-[var(--text-muted)]">{m.title}</p>}
                        </div>
                      </div>
                    </td>
                    <td className={tdClass}>
                      {roleLocked ? (
                        <span title={roleHint}>
                          <Pill tone={ROLE_TONE[m.role]}>{ROLE_LABEL[m.role]}</Pill>
                          {roleHint && <span className="sr-only"> ({roleHint})</span>}
                        </span>
                      ) : (
                        <select
                          aria-label={`Role for ${m.fullName}`}
                          className="field h-8 w-36 py-0 text-xs"
                          value={m.role}
                          onChange={(e) => setPending({ kind: 'role', member: m, role: e.target.value as UserRole })}
                        >
                          {INVITABLE.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABEL[r]}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className={tdClass}>
                      <Pill tone={STATUS_PILL[m.status].tone}>{STATUS_PILL[m.status].label}</Pill>
                      {m.status === 'invited' && m.invitedAt && (
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">Sent {formatDateShort(m.invitedAt)}</p>
                      )}
                    </td>
                    <td className={cx(tdClass, 'text-xs whitespace-nowrap text-[var(--text-secondary)]')}>
                      {m.lastLoginAt ? relativeDayLabel(m.lastLoginAt) : 'Never'}
                    </td>
                    <td className={tdClass}>
                      {m.twoFactorEnabled ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          On
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                          <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                          Off
                        </span>
                      )}
                    </td>
                    <td className={cx(tdClass, 'text-right')}>
                      <RowActions
                        member={m}
                        isSelf={isSelf}
                        onResend={() => onResend(m)}
                        onDeactivate={() => setPending({ kind: 'deactivate', member: m })}
                        onReactivate={() => setPending({ kind: 'reactivate', member: m })}
                        onReset2fa={() => setPending({ kind: 'reset2fa', member: m })}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}
      </Card>

      <InviteDialog open={inviteOpen} onClose={() => setInviteOpen(false)} />

      <ConfirmDialog
        open={pending !== null}
        onClose={closePending}
        titleId="staff-confirm-title"
        title={
          pending?.kind === 'deactivate'
            ? 'Deactivate this account?'
            : pending?.kind === 'reactivate'
              ? 'Restore access?'
              : pending?.kind === 'reset2fa'
                ? 'Reset two-factor sign-in?'
                : 'Change role?'
        }
        confirmLabel={
          pending?.kind === 'deactivate' ? 'Deactivate' : pending?.kind === 'reactivate' ? 'Reactivate' : pending?.kind === 'reset2fa' ? 'Reset 2FA' : 'Change role'
        }
        destructive={pending?.kind === 'deactivate'}
        error={actionError}
        onConfirm={confirmPending}
      >
        {pending?.kind === 'deactivate' && (
          <p>
            <strong className="text-[var(--text-primary)]">{pending.member.fullName}</strong> will be signed out everywhere and can’t sign in again. Their past work stays in the records and audit log. You can reactivate them later.
          </p>
        )}
        {pending?.kind === 'reactivate' && (
          <p>
            <strong className="text-[var(--text-primary)]">{pending.member.fullName}</strong> will be able to sign in again with their existing role ({ROLE_LABEL[pending.member.role].toLowerCase()}).
          </p>
        )}
        {pending?.kind === 'reset2fa' && (
          <p>
            <strong className="text-[var(--text-primary)]">{pending.member.fullName}</strong> lost their authenticator? Two-factor sign-in will be turned off so they can sign in and set it up again.
          </p>
        )}
        {pending?.kind === 'role' && (
          <>
            <p>
              <strong className="text-[var(--text-primary)]">{pending.member.fullName}</strong> will change from {ROLE_LABEL[pending.member.role].toLowerCase()} to{' '}
              <strong className="text-[var(--text-primary)]">{ROLE_LABEL[pending.role].toLowerCase()}</strong>. Their access updates the next time a page loads.
            </p>
            <RoleDiff from={pending.member.role} to={pending.role} />
          </>
        )}
      </ConfirmDialog>
    </div>
  );
}

function RowActions({
  member,
  isSelf,
  onResend,
  onDeactivate,
  onReactivate,
  onReset2fa,
}: {
  member: StaffMember;
  isSelf: boolean;
  onResend: () => void;
  onDeactivate: () => void;
  onReactivate: () => void;
  onReset2fa: () => void;
}) {
  const { canMessage } = useTeam();
  const showMessage = member.status === 'active' && !isSelf;
  const messageAllowed = showMessage && canMessage(member.id);
  const messageBlockedHint = `Your role can’t message ${ROLE_LABEL[member.role].toLowerCase()}s. Change this in Roles & permissions.`;
  const actions: { label: string; icon: typeof Mail; onClick: () => void; danger?: boolean }[] = [];
  if (member.status === 'invited') actions.push({ label: 'Resend invite', icon: Mail, onClick: onResend });
  if (member.status === 'active' && member.twoFactorEnabled && !isSelf) actions.push({ label: 'Reset 2FA', icon: KeyRound, onClick: onReset2fa });
  if (member.status === 'deactivated') actions.push({ label: 'Reactivate', icon: UserCheck, onClick: onReactivate });
  else if (!isSelf) actions.push({ label: member.status === 'invited' ? 'Revoke invite' : 'Deactivate', icon: UserX, onClick: onDeactivate, danger: true });

  if (actions.length === 0 && !showMessage) return <span className="text-xs text-[var(--text-muted)]">—</span>;
  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      {showMessage &&
        (messageAllowed ? (
          <Link
            href={`/team?to=${encodeURIComponent(member.id)}`}
            aria-label={`Message ${member.fullName}`}
            className="btn-secondary h-8 px-3 text-xs whitespace-nowrap"
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            Message
          </Link>
        ) : (
          <span title={messageBlockedHint} className="inline-flex">
            <button
              type="button"
              disabled
              aria-label={`Message ${member.fullName}. ${messageBlockedHint}`}
              className="btn-secondary h-8 cursor-not-allowed px-3 text-xs whitespace-nowrap opacity-50"
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              Message
            </button>
          </span>
        ))}
      {actions.map((a) => (
        <button
          key={a.label}
          type="button"
          onClick={a.onClick}
          aria-label={`${a.label}: ${member.fullName}`}
          className={cx('h-8 px-3 text-xs whitespace-nowrap', a.danger ? destructiveBtn : 'btn-secondary')}
        >
          <a.icon className="h-3.5 w-3.5" aria-hidden="true" />
          {a.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Invite                                                              */
/* ------------------------------------------------------------------ */

function InviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [session, setSession] = useState(0);
  const close = () => {
    onClose();
    setSession((s) => s + 1);
  };
  return (
    <NativeDialog open={open} onClose={close} titleId="invite-staff-title" title="Invite staff" subtitle="They’ll get an email to set their own password." maxWidthClass="max-w-lg">
      <InviteForm key={session} onClose={close} />
    </NativeDialog>
  );
}

function InviteForm({ onClose }: { onClose: () => void }) {
  const { inviteStaff, permissions, rolePermissions } = useClinic();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('receptionist');
  const [title, setTitle] = useState(DEFAULT_TITLE.receptionist);
  const [phone, setPhone] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [link, setLink] = useState<{ name: string; email: string; url: string } | null>(null);

  const errors: { fullName?: string; email?: string; title?: string; phone?: string } = {};
  if (!fullName.trim()) errors.fullName = 'Enter their full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = 'Enter a valid work email.';
  if (!title.trim()) errors.title = 'Enter a job title.';
  if (phone && !/^[+()\d\s-]{7,}$/.test(phone.trim())) errors.phone = 'Use digits, spaces, +, ( ) or - only.';
  const hasErrors = Object.keys(errors).length > 0;

  if (link) {
    return (
      <div className="space-y-4">
        <Alert tone="brand" icon={Check}>
          Invite sent to <strong>{link.email}</strong>. It is valid for 72 hours.
        </Alert>
        <CopyField id="invite-link" label="Invite link" value={link.url} />
        <p className="text-xs text-[var(--text-secondary)]">Share the link directly if the email doesn’t arrive. {link.name} will appear as “Invited” until they accept.</p>
        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="btn-primary h-10 px-4 text-sm">
            Done
          </button>
        </div>
      </div>
    );
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setServerError(null);
    if (hasErrors) return;
    const res = inviteStaff({ fullName: fullName.trim(), email: email.trim(), role, title: title.trim(), phone: phone.trim() || undefined });
    if (!res.ok || !res.inviteLink) {
      setServerError(res.error ?? 'The invite could not be sent. Try again.');
      return;
    }
    setLink({ name: fullName.trim(), email: email.trim().toLowerCase(), url: absoluteUrl(res.inviteLink) });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <TextField id="inv-name" label="Full name" required value={fullName} onChange={setFullName} error={submitted ? errors.fullName : undefined} autoComplete="off" />
      <TextField id="inv-email" label="Work email" type="email" required value={email} onChange={setEmail} error={submitted ? errors.email : undefined} autoComplete="off" />
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Role</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(['receptionist', 'nurse', 'admin', 'doctor'] as UserRole[]).map((r) => (
            <label
              key={r}
              className={cx(
                'flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition',
                role === r ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]' : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
                r === 'doctor' && 'sm:col-span-3'
              )}
            >
              <input
                type="radio"
                name="inv-role"
                value={r}
                checked={role === r}
                onChange={() => {
                  if (!title.trim() || Object.values(DEFAULT_TITLE).includes(title)) setTitle(DEFAULT_TITLE[r]);
                  setRole(r);
                }}
                className="accent-[var(--brand-primary)]"
              />
              {r === 'doctor' ? 'Doctor (use doctor onboarding)' : ROLE_LABEL[r]}
            </label>
          ))}
        </div>
      </fieldset>

      {role === 'doctor' ? (
        <Alert tone="sky" icon={Stethoscope}>
          <p>Doctors need a registration number, availability and fees before patients can book them, so they’re added through doctor onboarding.</p>
          {permissions.canManageDoctors && (
            <Link href="/doctors/onboard" className="mt-2 inline-block font-semibold underline underline-offset-2">
              Go to doctor onboarding
            </Link>
          )}
        </Alert>
      ) : (
        <>
          <p className="text-xs text-[var(--text-secondary)]">{roleSummary(rolePermissions[role])}</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField id="inv-title" label="Job title" required value={title} onChange={setTitle} error={submitted ? errors.title : undefined} />
            <TextField id="inv-phone" label="Phone" hint="Optional" type="tel" value={phone} onChange={setPhone} error={submitted ? errors.phone : undefined} />
          </div>
        </>
      )}

      {serverError && <Alert tone="rose">{serverError}</Alert>}
      {submitted && hasErrors && role !== 'doctor' && <FieldError>Check the highlighted fields.</FieldError>}

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onClose} className="btn-secondary h-10 px-4 text-sm">
          Cancel
        </button>
        <button type="submit" disabled={role === 'doctor'} className="btn-primary h-10 px-4 text-sm">
          <Mail className="h-4 w-4" aria-hidden="true" />
          Send invite
        </button>
      </div>
    </form>
  );
}

function roleSummary(p: RolePermissions): string {
  const can: string[] = [];
  if (p.canCreateAppointments) can.push('book appointments');
  if (p.canManageQueue) can.push('run the queue');
  if (p.canRecordVitals) can.push('record vitals');
  if (p.canViewClinicalNotes) can.push('read clinical notes');
  if (p.canManageSettings) can.push('change clinic settings');
  if (p.canManageStaff) can.push('manage staff');
  return `Can ${can.join(', ')}.`;
}

/* ------------------------------------------------------------------ */
/* Role change preview                                                 */
/* ------------------------------------------------------------------ */

const PERMISSION_ROWS = PERMISSION_GROUPS.flatMap((g) => g.items);

function RoleDiff({ from, to }: { from: UserRole; to: UserRole }) {
  const { rolePermissions } = useClinic();
  const gained = PERMISSION_ROWS.filter((r) => !rolePermissions[from][r.key] && rolePermissions[to][r.key]);
  const lost = PERMISSION_ROWS.filter((r) => rolePermissions[from][r.key] && !rolePermissions[to][r.key]);
  if (!gained.length && !lost.length) return null;
  return (
    <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] p-3 text-xs">
      {gained.length > 0 && (
        <div>
          <p className="mb-1 font-semibold text-[var(--text-primary)]">Gains</p>
          <ul className="space-y-0.5">
            {gained.map((g) => (
              <li key={g.key} className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {g.label}
              </li>
            ))}
          </ul>
        </div>
      )}
      {lost.length > 0 && (
        <div>
          <p className="mb-1 font-semibold text-[var(--text-primary)]">Loses</p>
          <ul className="space-y-0.5">
            {lost.map((g) => (
              <li key={g.key} className="flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                {g.label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
