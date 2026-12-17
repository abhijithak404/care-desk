'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Lock, MessagesSquare, RotateCcw, ShieldCheck, Users } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { Alert, Card, CardHeader, Pill, Segmented, Toggle, cx, tdClass, thClass } from '@/components/ui/primitives';
import { LOCKED_ADMIN_PERMISSIONS, PERMISSION_GROUPS, ROLE_LABEL, ROLE_PERMISSIONS, RolePermissions } from '@/lib/permissions';
import type { UserRole } from '@/types/clinic';
import { ConfirmDialog, SectionIntro } from './shared';

const ROLES: UserRole[] = ['admin', 'receptionist', 'doctor', 'nurse'];

const SCOPE_OPTIONS: { value: RolePermissions['analyticsScope']; label: string }[] = [
  { value: 'full', label: 'Full — all doctors & revenue' },
  { value: 'operational', label: 'Operational — visits & queue' },
  { value: 'own', label: 'Own patients only' },
  { value: 'none', label: 'No analytics' },
];

const LANDING_OPTIONS: { value: string; label: string }[] = [
  { value: '/dashboard', label: 'Dashboard' },
  { value: '/calendar', label: 'Calendar' },
  { value: '/appointments', label: 'Appointments' },
  { value: '/queue', label: 'Live queue' },
  { value: '/patients', label: 'Patients' },
  { value: '/messages', label: 'Messages' },
  { value: '/team', label: 'Team chat' },
];

const LOCK_HINT = 'Admins always keep this, so nobody gets locked out.';

type BoolKey = {
  [K in keyof RolePermissions]: RolePermissions[K] extends boolean ? K : never;
}[keyof RolePermissions];

function isLocked(role: UserRole, key: keyof RolePermissions) {
  return role === 'admin' && LOCKED_ADMIN_PERMISSIONS.includes(key);
}

function plural(role: UserRole) {
  return `${ROLE_LABEL[role].toLowerCase()}s`;
}

/** Number of settings that differ from the built-in defaults for a role. */
function changeCount(role: UserRole, p: RolePermissions) {
  const d = ROLE_PERMISSIONS[role];
  let n = 0;
  PERMISSION_GROUPS.forEach((g) => g.items.forEach((i) => (p[i.key] !== d[i.key] ? n++ : null)));
  if (p.analyticsScope !== d.analyticsScope) n++;
  if (p.landingRoute !== d.landingRoute) n++;
  ROLES.forEach((r) => (p.messageRoles.includes(r) !== d.messageRoles.includes(r) ? n++ : null));
  return n;
}

export function RolesSection() {
  const { rolePermissions, updateRolePermissions, resetRolePermissions, permissions, staff, user } = useClinic();
  const [mobileRole, setMobileRole] = useState<UserRole>('receptionist');
  const [error, setError] = useState<string | null>(null);
  const [resetRole, setResetRole] = useState<UserRole | null>(null);
  const canEdit = permissions.canManageStaff;

  const staffCount = useMemo(() => {
    const out = { admin: 0, receptionist: 0, doctor: 0, nurse: 0 } as Record<UserRole, number>;
    staff.filter((s) => s.status === 'active').forEach((s) => (out[s.role] += 1));
    return out;
  }, [staff]);

  const changes = useMemo(() => {
    const out = {} as Record<UserRole, number>;
    ROLES.forEach((r) => (out[r] = changeCount(r, rolePermissions[r])));
    return out;
  }, [rolePermissions]);

  const apply = (role: UserRole, patch: Partial<RolePermissions>) => {
    const res = updateRolePermissions(role, patch);
    setError(res.ok ? null : (res.error ?? 'That change couldn’t be saved. Try again.'));
  };

  const setBool = (role: UserRole, key: BoolKey, value: boolean) => apply(role, { [key]: value } as Partial<RolePermissions>);

  const toggleMessageRole = (role: UserRole, target: UserRole, on: boolean) => {
    const current = rolePermissions[role].messageRoles;
    const next = ROLES.filter((r) => (r === target ? on : current.includes(r)));
    apply(role, { messageRoles: next });
  };

  const confirmReset = () => {
    if (!resetRole) return;
    resetRolePermissions(resetRole);
    setError(null);
    setResetRole(null);
  };

  return (
    <div className="space-y-5">
      <SectionIntro
        title="Roles & permissions"
        description="Each staff member has one role, and the role decides what they can do. Changes save right away and apply to everyone in that role."
      />

      {!canEdit && (
        <Alert tone="sky" icon={Lock}>
          Only people who can manage staff can change roles. You can still see what each role can do.
        </Alert>
      )}

      <div aria-live="polite">{error && <Alert tone="rose">{error}</Alert>}</div>

      <Legend />

      {/* Desktop / tablet: full matrix */}
      <Card padded={false} className="hidden overflow-hidden md:block">
        <div className="overflow-x-auto" role="region" aria-label="Permissions by role" tabIndex={0}>
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <caption className="sr-only">What each role can do. Each switch saves immediately.</caption>
            <thead>
              <tr>
                <th scope="col" className={cx(thClass, 'w-[40%]')}>
                  Permission
                </th>
                {ROLES.map((r) => (
                  <th key={r} scope="col" className={cx(thClass, 'text-center')}>
                    <span className="block">{ROLE_LABEL[r]}</span>
                    <Link
                      href="/settings?tab=staff"
                      className="mt-0.5 inline-flex items-center gap-1 rounded-full text-[11px] font-medium tracking-normal text-[var(--brand-primary)] normal-case hover:underline"
                    >
                      <Users className="h-3 w-3" aria-hidden="true" />
                      {staffCount[r]} {staffCount[r] === 1 ? 'person' : 'people'}
                      <span className="sr-only"> with the {ROLE_LABEL[r]} role — open Staff</span>
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            {PERMISSION_GROUPS.map((g) => (
              <tbody key={g.title}>
                <tr>
                  <th scope="rowgroup" colSpan={ROLES.length + 1} className="bg-[var(--bg-canvas)] px-3 pt-4 pb-1.5 text-left text-xs font-semibold text-[var(--text-secondary)]">
                    {g.title}
                  </th>
                </tr>
                {g.items.map((item) => (
                  <tr key={item.key}>
                    <th scope="row" className={cx(tdClass, 'text-left font-normal')}>
                      <span className="block text-sm font-medium text-[var(--text-primary)]">{item.label}</span>
                      <span className="block text-xs text-[var(--text-muted)]">{item.hint}</span>
                    </th>
                    {ROLES.map((r) => (
                      <td key={r} className={cx(tdClass, 'text-center')}>
                        <PermissionSwitch
                          role={r}
                          label={item.label}
                          value={Boolean(rolePermissions[r][item.key])}
                          changed={rolePermissions[r][item.key] !== ROLE_PERMISSIONS[r][item.key]}
                          locked={isLocked(r, item.key)}
                          disabled={!canEdit}
                          onChange={(v) => setBool(r, item.key as BoolKey, v)}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
            <tbody>
              <tr>
                <th scope="rowgroup" colSpan={ROLES.length + 1} className="bg-[var(--bg-canvas)] px-3 pt-4 pb-1.5 text-left text-xs font-semibold text-[var(--text-secondary)]">
                  Pages
                </th>
              </tr>
              <tr>
                <th scope="row" className={cx(tdClass, 'text-left font-normal')}>
                  <span className="block text-sm font-medium text-[var(--text-primary)]">Analytics</span>
                  <span className="block text-xs text-[var(--text-muted)]">How much of Analytics they see.</span>
                </th>
                {ROLES.map((r) => (
                  <td key={r} className={tdClass}>
                    <ScopeSelect role={r} value={rolePermissions[r].analyticsScope} disabled={!canEdit} onChange={(v) => apply(r, { analyticsScope: v })} />
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className={cx(tdClass, 'text-left font-normal')}>
                  <span className="block text-sm font-medium text-[var(--text-primary)]">Opens on</span>
                  <span className="block text-xs text-[var(--text-muted)]">The first page after signing in.</span>
                </th>
                {ROLES.map((r) => (
                  <td key={r} className={tdClass}>
                    <LandingSelect role={r} value={rolePermissions[r].landingRoute} disabled={!canEdit} onChange={(v) => apply(r, { landingRoute: v })} />
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className={cx(tdClass, 'border-b-0 text-left font-normal')}>
                  <span className="block text-sm font-medium text-[var(--text-primary)]">Defaults</span>
                  <span className="block text-xs text-[var(--text-muted)]">Undo every change for a role.</span>
                </th>
                {ROLES.map((r) => (
                  <td key={r} className={cx(tdClass, 'border-b-0 text-center')}>
                    <ResetButton role={r} changes={changes[r]} disabled={!canEdit} onClick={() => setResetRole(r)} />
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      {/* Mobile: one role at a time */}
      <div className="space-y-4 md:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented<UserRole>
            label="Choose a role"
            size="sm"
            value={mobileRole}
            onChange={setMobileRole}
            options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
          />
          <Link href="/settings?tab=staff" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-primary)] hover:underline">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {staffCount[mobileRole]} {staffCount[mobileRole] === 1 ? 'person' : 'people'} in this role
          </Link>
        </div>
        {PERMISSION_GROUPS.map((g) => (
          <Card key={g.title}>
            <h3 className="mb-3 text-sm font-semibold text-[var(--text-primary)]">{g.title}</h3>
            <ul className="space-y-4">
              {g.items.map((item) => {
                const locked = isLocked(mobileRole, item.key);
                const changed = rolePermissions[mobileRole][item.key] !== ROLE_PERMISSIONS[mobileRole][item.key];
                return (
                  <li key={item.key}>
                    <Toggle
                      checked={Boolean(rolePermissions[mobileRole][item.key])}
                      disabled={!canEdit || locked}
                      onChange={(v) => setBool(mobileRole, item.key as BoolKey, v)}
                      label={
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          {item.label}
                          {locked && (
                            <Pill>
                              <Lock className="h-3 w-3" aria-hidden="true" /> Always on
                            </Pill>
                          )}
                          {changed && <Pill tone="amber">Changed</Pill>}
                        </span>
                      }
                      description={locked ? LOCK_HINT : item.hint}
                    />
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
        <Card>
          <h3 className="mb-3 text-sm font-semibold text-[var(--text-primary)]">Pages</h3>
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-[var(--text-primary)]">Analytics</span>
              <ScopeSelect role={mobileRole} value={rolePermissions[mobileRole].analyticsScope} disabled={!canEdit} onChange={(v) => apply(mobileRole, { analyticsScope: v })} labelled />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-[var(--text-primary)]">Opens on</span>
              <LandingSelect role={mobileRole} value={rolePermissions[mobileRole].landingRoute} disabled={!canEdit} onChange={(v) => apply(mobileRole, { landingRoute: v })} labelled />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs text-[var(--text-secondary)]">
                {changes[mobileRole] === 0 ? 'Using the default permissions.' : `${changes[mobileRole]} change${changes[mobileRole] === 1 ? '' : 's'} from the defaults.`}
              </span>
              <ResetButton role={mobileRole} changes={changes[mobileRole]} disabled={!canEdit} onClick={() => setResetRole(mobileRole)} />
            </div>
          </div>
        </Card>
      </div>

      <MessagingMatrix
        rolePermissions={rolePermissions}
        disabled={!canEdit}
        mobileRole={mobileRole}
        onToggle={toggleMessageRole}
      />

      <ConfirmDialog
        open={resetRole !== null}
        onClose={() => setResetRole(null)}
        titleId="reset-role-title"
        title={resetRole ? `Reset ${ROLE_LABEL[resetRole].toLowerCase()} permissions?` : 'Reset permissions?'}
        confirmLabel="Reset to defaults"
        onConfirm={confirmReset}
      >
        {resetRole && (
          <p>
            {changes[resetRole]} change{changes[resetRole] === 1 ? '' : 's'} will be undone for{' '}
            <strong className="text-[var(--text-primary)]">
              {staffCount[resetRole]} {staffCount[resetRole] === 1 ? 'person' : 'people'}
            </strong>{' '}
            with the {ROLE_LABEL[resetRole].toLowerCase()} role
            {user?.role === resetRole ? ', including you' : ''}. This includes who they can message.
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

function Legend() {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-amber-500 dark:bg-amber-400" aria-hidden="true" />
        Changed from the default
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Lock className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
        Always on for admins
      </span>
    </p>
  );
}

function PermissionSwitch({
  role,
  label,
  value,
  changed,
  locked,
  disabled,
  onChange,
}: {
  role: UserRole;
  label: string;
  value: boolean;
  changed: boolean;
  locked: boolean;
  disabled: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="relative mx-auto inline-flex items-center" title={locked ? LOCK_HINT : changed ? 'Changed from the default' : undefined}>
      <Toggle
        checked={value}
        disabled={disabled || locked}
        onChange={onChange}
        label={
          <span className="sr-only">
            {label} — {ROLE_LABEL[role]}
            {locked ? `. ${LOCK_HINT}` : ''}
            {changed ? '. Changed from the default.' : ''}
          </span>
        }
      />
      {locked && <Lock className="absolute top-1/2 -right-5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />}
      {changed && !locked && (
        <span className="absolute top-1/2 -right-3.5 h-2 w-2 -translate-y-1/2 rounded-full bg-amber-500 dark:bg-amber-400" aria-hidden="true" />
      )}
    </div>
  );
}

function ScopeSelect({
  role,
  value,
  disabled,
  onChange,
  labelled,
}: {
  role: UserRole;
  value: RolePermissions['analyticsScope'];
  disabled: boolean;
  onChange: (v: RolePermissions['analyticsScope']) => void;
  labelled?: boolean;
}) {
  const changed = value !== ROLE_PERMISSIONS[role].analyticsScope;
  return (
    <select
      aria-label={labelled ? undefined : `Analytics for ${ROLE_LABEL[role]}`}
      className={cx('field h-9 py-0 text-xs', changed && 'border-amber-400 dark:border-amber-600')}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as RolePermissions['analyticsScope'])}
    >
      {SCOPE_OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function LandingSelect({
  role,
  value,
  disabled,
  onChange,
  labelled,
}: {
  role: UserRole;
  value: string;
  disabled: boolean;
  onChange: (v: string) => void;
  labelled?: boolean;
}) {
  const changed = value !== ROLE_PERMISSIONS[role].landingRoute;
  const known = LANDING_OPTIONS.some((o) => o.value === value);
  return (
    <select
      aria-label={labelled ? undefined : `First page for ${ROLE_LABEL[role]}`}
      className={cx('field h-9 py-0 text-xs', changed && 'border-amber-400 dark:border-amber-600')}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    >
      {!known && <option value={value}>{value}</option>}
      {LANDING_OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function ResetButton({ role, changes, disabled, onClick }: { role: UserRole; changes: number; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || changes === 0}
      aria-label={`Reset ${ROLE_LABEL[role]} to defaults`}
      title={changes === 0 ? 'Already using the defaults' : undefined}
      className="btn-secondary h-8 px-3 text-xs whitespace-nowrap"
    >
      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
      {changes === 0 ? 'Defaults' : `Reset (${changes})`}
    </button>
  );
}

function MessagingMatrix({
  rolePermissions,
  disabled,
  mobileRole,
  onToggle,
}: {
  rolePermissions: Record<UserRole, RolePermissions>;
  disabled: boolean;
  mobileRole: UserRole;
  onToggle: (role: UserRole, target: UserRole, on: boolean) => void;
}) {
  const summary = (r: UserRole) => {
    const list = rolePermissions[r].messageRoles;
    if (list.length === 0) return `${ROLE_LABEL[r]}s can’t start direct chats.`;
    if (list.length === ROLES.length) return `${ROLE_LABEL[r]}s can message everyone.`;
    const names = list.map(plural);
    const text = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
    return `${ROLE_LABEL[r]}s can message ${text}.`;
  };

  return (
    <Card>
      <CardHeader
        icon={MessagesSquare}
        title="Who can message whom"
        description="Who each role can start a direct chat with in Team chat. Channels follow their own visibility."
      />

      {/* Desktop grid */}
      <div className="hidden overflow-x-auto rounded-2xl border border-[var(--border-subtle)] md:block" role="region" aria-label="Messaging permissions" tabIndex={0}>
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">Rows are the sender’s role, columns are who they can message.</caption>
          <thead>
            <tr>
              <th scope="col" className={thClass}>
                Sender
              </th>
              {ROLES.map((r) => (
                <th key={r} scope="col" className={cx(thClass, 'text-center')}>
                  {plural(r)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROLES.map((from, i) => (
              <tr key={from}>
                <th scope="row" className={cx(tdClass, 'text-left font-normal', i === ROLES.length - 1 && 'border-b-0')}>
                  <span className="block text-sm font-medium text-[var(--text-primary)]">{ROLE_LABEL[from]}s</span>
                  <span className="block text-xs text-[var(--text-muted)]">{summary(from)}</span>
                </th>
                {ROLES.map((to) => {
                  const on = rolePermissions[from].messageRoles.includes(to);
                  const changed = on !== ROLE_PERMISSIONS[from].messageRoles.includes(to);
                  return (
                    <td key={to} className={cx(tdClass, 'text-center', i === ROLES.length - 1 && 'border-b-0')}>
                      <span className="relative inline-flex items-center" title={changed ? 'Changed from the default' : undefined}>
                        <input
                          type="checkbox"
                          className="h-4 w-4 cursor-pointer accent-[var(--brand-primary)] disabled:cursor-not-allowed"
                          checked={on}
                          disabled={disabled}
                          aria-label={`${ROLE_LABEL[from]}s can message ${plural(to)}${changed ? ' (changed from the default)' : ''}`}
                          onChange={(e) => onToggle(from, to, e.target.checked)}
                        />
                        {changed && <span className="absolute top-1/2 -right-3.5 h-2 w-2 -translate-y-1/2 rounded-full bg-amber-500 dark:bg-amber-400" aria-hidden="true" />}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: the selected role only */}
      <fieldset className="md:hidden">
        <legend className="mb-2 text-sm font-semibold text-[var(--text-primary)]">{ROLE_LABEL[mobileRole]}s can message</legend>
        <div className="grid grid-cols-2 gap-2">
          {ROLES.map((to) => {
            const on = rolePermissions[mobileRole].messageRoles.includes(to);
            const changed = on !== ROLE_PERMISSIONS[mobileRole].messageRoles.includes(to);
            return (
              <label
                key={to}
                className={cx(
                  'flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition',
                  disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
                  on ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--text-primary)]' : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                )}
              >
                <input
                  type="checkbox"
                  className="h-4 w-4 shrink-0 accent-[var(--brand-primary)]"
                  checked={on}
                  disabled={disabled}
                  onChange={(e) => onToggle(mobileRole, to, e.target.checked)}
                />
                <span className="truncate capitalize">{plural(to)}</span>
                {changed && (
                  <span className="ml-auto h-2 w-2 shrink-0 rounded-full bg-amber-500 dark:bg-amber-400" aria-label="Changed from the default" role="img" />
                )}
              </label>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-[var(--text-muted)]">{summary(mobileRole)}</p>
      </fieldset>

      <p className="mt-3 flex items-start gap-1.5 text-xs text-[var(--text-muted)]">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Existing chats stay open after a change; this only controls starting new ones.
      </p>
    </Card>
  );
}
