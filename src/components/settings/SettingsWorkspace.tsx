'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Bell,
  Building2,
  CalendarOff,
  CalendarRange,
  DatabaseBackup,
  History,
  LucideIcon,
  MessageCircle,
  Palette,
  Plug,
  Receipt,
  ShieldCheck,
  Stethoscope,
  UserCircle2,
  Users,
} from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { PageFrame } from '@/components/workspace/WorkspaceProvider';
import { PageHeader, cx } from '@/components/ui/primitives';
import { RolePermissions } from '@/lib/permissions';
import { UserRole } from '@/types/clinic';
import { ClinicProfileSection } from './ClinicProfileSection';
import { DoctorsSection } from './DoctorsSection';
import { AppointmentTypesSection } from './AppointmentTypesSection';
import { HolidaysSection } from './HolidaysSection';
import { StaffSection } from './StaffSection';
import { NotificationTemplatesSection } from './NotificationTemplatesSection';
import { IntegrationsSection } from './IntegrationsSection';
import { ProfileSection } from './ProfileSection';
import { PreferencesSection } from './PreferencesSection';
import { AuditLogSection } from './AuditLogSection';
import { DemoDataSection } from './DemoDataSection';
import { BillingSection } from './BillingSection';
import { RolesSection } from './RolesSection';
import { MessagingSection } from '@/components/settings/MessagingSection';

type SectionId =
  | 'clinic'
  | 'doctors'
  | 'types'
  | 'holidays'
  | 'templates'
  | 'messaging'
  | 'billing'
  | 'staff'
  | 'roles'
  | 'audit'
  | 'integrations'
  | 'demo'
  | 'profile'
  | 'preferences';

interface SectionDef {
  id: SectionId;
  label: string;
  group: 'Clinic' | 'Team & security' | 'System' | 'Personal';
  icon: LucideIcon;
  visible: (p: RolePermissions, role: UserRole) => boolean;
}

const SECTIONS: SectionDef[] = [
  { id: 'clinic', label: 'Clinic profile & policies', group: 'Clinic', icon: Building2, visible: () => true },
  { id: 'doctors', label: 'Doctors & availability', group: 'Clinic', icon: Stethoscope, visible: () => true },
  { id: 'types', label: 'Appointment types', group: 'Clinic', icon: CalendarRange, visible: (p) => p.canManageSettings },
  { id: 'holidays', label: 'Holidays & closures', group: 'Clinic', icon: CalendarOff, visible: (p) => p.canManageSettings },
  { id: 'templates', label: 'Notification templates', group: 'Clinic', icon: Bell, visible: (p) => p.canManageSettings },
  { id: 'messaging', label: 'WhatsApp & reminders', group: 'Clinic', icon: MessageCircle, visible: (p, role) => role === 'admin' || p.canManageSettings },
  { id: 'billing', label: 'Billing', group: 'Clinic', icon: Receipt, visible: (p) => p.canManageBilling },
  { id: 'staff', label: 'Staff & roles', group: 'Team & security', icon: Users, visible: (p) => p.canManageStaff },
  { id: 'roles', label: 'Roles & permissions', group: 'Team & security', icon: ShieldCheck, visible: (p) => p.canManageStaff },
  { id: 'audit', label: 'Audit log', group: 'Team & security', icon: History, visible: (p) => p.canViewAuditLog },
  { id: 'integrations', label: 'Integrations & API', group: 'System', icon: Plug, visible: (_p, role) => role === 'admin' },
  { id: 'demo', label: 'Demo data', group: 'System', icon: DatabaseBackup, visible: (_p, role) => role === 'admin' },
  { id: 'profile', label: 'My profile', group: 'Personal', icon: UserCircle2, visible: () => true },
  { id: 'preferences', label: 'Preferences', group: 'Personal', icon: Palette, visible: () => true },
];

const GROUP_ORDER: SectionDef['group'][] = ['Personal', 'Clinic', 'Team & security', 'System'];

export function SettingsWorkspace() {
  return (
    <PageFrame>
      <SettingsView />
    </PageFrame>
  );
}

function SettingsView() {
  const { permissions, user } = useClinic();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const role = user?.role ?? 'receptionist';
  const [dirty, setDirty] = useState(false);

  const visible = useMemo(() => SECTIONS.filter((s) => s.visible(permissions, role)), [permissions, role]);
  const fallback: SectionId = permissions.canManageSettings ? 'clinic' : 'profile';
  const requested = searchParams.get('tab') as SectionId | null;
  const active: SectionId = requested && visible.some((s) => s.id === requested) ? requested : fallback;
  const activeDef = visible.find((s) => s.id === active) ?? visible[0];

  // Warn before leaving the page with unsaved clinic settings.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const selectSection = useCallback(
    (id: SectionId) => {
      if (id === active) return;
      if (dirty && !window.confirm('You have unsaved changes. Leave without saving?')) return;
      setDirty(false);
      const params = new URLSearchParams(searchParams.toString());
      params.set('tab', id);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [active, dirty, pathname, router, searchParams]
  );

  const grouped = GROUP_ORDER.map((g) => ({ group: g, items: visible.filter((s) => s.group === g) })).filter((g) => g.items.length);

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <PageHeader
        eyebrow="Administration"
        title="Settings"
        description={
          permissions.canManageSettings
            ? 'Clinic profile, policies, team access and your own preferences.'
            : 'Your profile and preferences. Clinic-wide settings are managed by an administrator.'
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* Mobile / tablet: select */}
        <div className="lg:hidden">
          <label htmlFor="settings-section" className="mb-1.5 block text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
            Section
          </label>
          <select
            id="settings-section"
            className="field"
            value={active}
            onChange={(e) => selectSection(e.target.value as SectionId)}
          >
            {grouped.map((g) => (
              <optgroup key={g.group} label={g.group}>
                {g.items.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        {/* Desktop: vertical nav */}
        <nav aria-label="Settings sections" className="hidden lg:block">
          <div className="sticky top-20 space-y-5 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-xs">
            {grouped.map((g) => (
              <div key={g.group}>
                <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">{g.group}</p>
                <ul className="space-y-0.5">
                  {g.items.map((s) => {
                    const on = s.id === active;
                    const Icon = s.icon;
                    return (
                      <li key={s.id}>
                        <button
                          type="button"
                          onClick={() => selectSection(s.id)}
                          aria-current={on ? 'page' : undefined}
                          className={cx(
                            'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium transition',
                            on
                              ? 'bg-[var(--brand-soft)] font-semibold text-[var(--brand-primary)]'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]'
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="min-w-0 truncate">{s.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </nav>

        <section className="min-w-0" aria-label={activeDef?.label}>
          {active === 'clinic' && <ClinicProfileSection onDirtyChange={setDirty} />}
          {active === 'doctors' && <DoctorsSection />}
          {active === 'types' && <AppointmentTypesSection />}
          {active === 'holidays' && <HolidaysSection />}
          {active === 'templates' && <NotificationTemplatesSection />}
          {active === 'messaging' && <MessagingSection />}
          {active === 'billing' && <BillingSection onDirtyChange={setDirty} />}
          {active === 'staff' && <StaffSection />}
          {active === 'roles' && <RolesSection />}
          {active === 'audit' && <AuditLogSection />}
          {active === 'integrations' && <IntegrationsSection />}
          {active === 'demo' && <DemoDataSection />}
          {active === 'profile' && <ProfileSection />}
          {active === 'preferences' && <PreferencesSection />}
        </section>
      </div>
    </div>
  );
}
