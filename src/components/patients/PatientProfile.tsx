'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CalendarClock,
  CalendarPlus,
  ChevronDown,
  Droplet,
  Footprints,
  GitMerge,
  Mail,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Phone,
  RotateCcw,
  SearchX,
  UserX,
  Wallet,
} from 'lucide-react';
import { PageFrame, useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, Avatar, Card, EmptyState, Pill, Segmented, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { useBilling } from '@/context/BillingContext';
import { formatDateMedium, formatTime12, nowHHMM, relativeDayLabel, timeToMinutes } from '@/lib/dates';
import { isActiveAppointment } from '@/lib/scheduling';
import { Patient } from '@/types/clinic';
import { EditPatientDrawer } from './EditPatientDrawer';
import { MergePatientsDialog } from './MergePatientsDialog';
import { PatientBadges } from './PatientBadges';
import { isNoShowFlagged, sortByDateTime } from './patientUtils';
import { OverviewTab } from './tabs/OverviewTab';
import { VisitsTab } from './tabs/VisitsTab';
import { PrescriptionsTab } from './tabs/PrescriptionsTab';
import { ReportsTab } from './tabs/ReportsTab';
import { MessagesTab } from './tabs/MessagesTab';
import { MessagesSentTab } from './tabs/MessagesSentTab';
import { useComms } from '@/context/CommsContext';
import { DocumentsTab } from './tabs/DocumentsTab';
import { PatientBillingTab } from './PatientBillingTab';

const TABS = ['overview', 'visits', 'prescriptions', 'reports', 'messages', 'sent', 'documents', 'billing'] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = {
  overview: 'Overview',
  visits: 'Visits',
  prescriptions: 'Prescriptions',
  reports: 'Reports',
  messages: 'Messages',
  sent: 'Messages sent',
  documents: 'Documents & consent',
  billing: 'Billing',
};

export function PatientProfile() {
  return (
    <PageFrame>
      <ProfileRoute />
    </PageFrame>
  );
}

function ProfileRoute() {
  const params = useParams<{ id: string }>();
  const { patients } = useClinic();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const patient = patients.find((p) => p.id === id);

  if (!patient) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <Card>
          <EmptyState
            icon={SearchX}
            title="We couldn’t find that patient"
            description="The link may be out of date, or the record was merged into another one. Search the patient list instead."
            action={
              <Link href="/patients" className="btn-primary h-10 px-4 text-sm">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to patients
              </Link>
            }
          />
        </Card>
      </div>
    );
  }
  return <ProfileView key={patient.id} patient={patient} />;
}

function ProfileView({ patient }: { patient: Patient }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { appointments, consultations, reports, testOrders, conversations, permissions, settings, today, user, setPatientActive } = useClinic();
  const { openNewAppointment, openWalkIn } = useWorkspace();
  const { patientBalance, rowsForPatient, money } = useBilling();
  const { outboxForPatient } = useComms();
  const canBill = permissions.canBill;
  const visibleTabs = TABS.filter((t) => t !== 'billing' || canBill);
  const balanceDue = canBill ? patientBalance(patient.id) : 0;

  const rawTab = searchParams.get('tab');
  const tab: Tab = (visibleTabs as readonly string[]).includes(rawTab ?? '') ? (rawTab as Tab) : 'overview';
  const setTab = (next: Tab) => {
    const qs = new URLSearchParams(searchParams.toString());
    if (next === 'overview') qs.delete('tab');
    else qs.set('tab', next);
    const s = qs.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  };

  // `?book=1` (e.g. from the registration success screen) opens the booking drawer once.
  const bookRequested = searchParams.get('book') === '1';
  const bookHandled = useRef(false);
  useEffect(() => {
    if (!bookRequested || bookHandled.current) return;
    bookHandled.current = true;
    if (permissions.canCreateAppointments && patient.isActive) openNewAppointment({ patientId: patient.id });
    const qs = new URLSearchParams(searchParams.toString());
    qs.delete('book');
    const s = qs.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  }, [bookRequested, openNewAppointment, pathname, patient.id, patient.isActive, permissions.canCreateAppointments, router, searchParams]);

  const [editOpen, setEditOpen] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [nowMinutes] = useState(() => timeToMinutes(nowHHMM()));

  const upcoming = useMemo(
    () =>
      appointments
        .filter((a) => {
          if (a.patientId !== patient.id || !isActiveAppointment(a)) return false;
          if (a.date > today) return true;
          if (a.date < today) return false;
          return a.status !== 'scheduled' && a.status !== 'confirmed' ? true : timeToMinutes(a.startTime) + a.durationMin >= nowMinutes;
        })
        .sort(sortByDateTime),
    [appointments, nowMinutes, patient.id, today]
  );
  const upcomingIds = useMemo(() => new Set(upcoming.map((a) => a.id)), [upcoming]);
  const next = upcoming.find((a) => a.status !== 'in_consultation') ?? null;

  const counts: Record<Tab, number | undefined> = {
    overview: undefined,
    visits: appointments.filter((a) => a.patientId === patient.id).length,
    prescriptions: consultations.filter((c) => c.patientId === patient.id && c.status === 'finalized').length,
    reports: reports.filter((r) => r.patientId === patient.id).length + testOrders.filter((o) => o.patientId === patient.id && o.status === 'ordered').length,
    messages: conversations.filter((c) => c.patientId === patient.id).length,
    sent: outboxForPatient(patient.id).length,
    documents: undefined,
    billing: canBill ? rowsForPatient(patient.id).length : undefined,
  };

  const canBook = permissions.canCreateAppointments && patient.isActive;
  const canToggleActive = user?.role === 'admin' || user?.role === 'receptionist';
  const flagged = isNoShowFlagged(patient, settings.noShowFlagThreshold);
  const merged = patient.tags.includes('Merged');

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <Link href="/patients" className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Patients
      </Link>

      {!patient.isActive && (
        <Alert tone="sky" icon={Ban}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {merged ? 'This record was merged into another and is read-only. ' : 'This record is inactive. '}
              It can’t be booked, but its history is kept.
            </span>
            {canToggleActive && !merged && (
              <button type="button" className="btn-secondary h-8 px-3 text-xs" onClick={() => setPatientActive(patient.id, true)}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Reactivate
              </button>
            )}
          </div>
        </Alert>
      )}

      {/* Header */}
      <Card>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <Avatar name={patient.fullName} size={64} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">{patient.fullName}</h1>
                <span className="font-mono text-xs text-[var(--text-muted)]">{patient.patientCode}</span>
              </div>
              <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                {patient.age} years · {patient.sex}
                {patient.dob && ` · Born ${formatDateMedium(patient.dob)}`}
              </p>
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--text-secondary)]">
                <li className="inline-flex min-w-0 items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <a href={`tel:${patient.phone.replace(/[^\d+]/g, '')}`} className="tabular-nums hover:underline">
                    {patient.phone}
                  </a>
                </li>
                {patient.email && (
                  <li className="inline-flex min-w-0 items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <a href={`mailto:${patient.email}`} className="truncate hover:underline">
                      {patient.email}
                    </a>
                  </li>
                )}
                <li className="inline-flex items-center gap-1.5">
                  <Droplet className="h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
                  <span>
                    <span className="sr-only">Blood group </span>
                    {patient.bloodGroup || 'Unknown'}
                  </span>
                </li>
              </ul>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {patient.tags
                  .filter((t) => t !== 'Merged')
                  .map((t) => (
                    <Pill key={t} tone="violet">
                      {t}
                    </Pill>
                  ))}
                <PatientBadges patient={patient} noShowThreshold={settings.noShowFlagThreshold} showAllergy={false} />
                {balanceDue > 0 && (
                  <button
                    type="button"
                    onClick={() => setTab('billing')}
                    className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
                    aria-label={`Balance due ${money(balanceDue)}. Open billing`}
                  >
                    <Pill tone="amber">
                      <Wallet className="h-3 w-3" aria-hidden="true" />
                      Balance due {money(balanceDue)}
                    </Pill>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 lg:items-end">
            <div className="flex flex-wrap gap-2">
              {canBook && (
                <button type="button" className="btn-primary h-10 px-4 text-sm" onClick={() => openNewAppointment({ patientId: patient.id })}>
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" /> Book appointment
                </button>
              )}
              {canBook && (
                <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={() => openWalkIn({ patientId: patient.id })}>
                  <Footprints className="h-4 w-4" aria-hidden="true" /> Walk-in
                </button>
              )}
              {permissions.canReplyMessages && (
                <Link href={`/messages?patient=${patient.id}`} className="btn-secondary h-10 px-4 text-sm">
                  <MessageSquare className="h-4 w-4" aria-hidden="true" /> Message
                </Link>
              )}
              {permissions.canEditPatients && !merged && (
                <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={() => setEditOpen(true)}>
                  <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
                </button>
              )}
              {((permissions.canMergePatients && patient.isActive) || (canToggleActive && patient.isActive)) && (
                <MoreMenu
                  items={[
                    ...(permissions.canMergePatients && patient.isActive
                      ? [{ label: 'Merge duplicate…', icon: GitMerge, onSelect: () => setMergeOpen(true) }]
                      : []),
                    ...(canToggleActive && patient.isActive
                      ? [{ label: 'Deactivate record…', icon: UserX, onSelect: () => setDeactivateOpen(true), danger: true }]
                      : []),
                  ]}
                />
              )}
            </div>
            <div className="flex items-center gap-2 rounded-2xl bg-[var(--bg-muted)] px-3 py-2 text-sm">
              <CalendarClock className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
              {next ? (
                <span className="min-w-0">
                  <span className="text-[var(--text-secondary)]">Next: </span>
                  <span className="font-semibold">
                    {relativeDayLabel(next.date, today)}, {formatTime12(next.startTime)}
                  </span>
                  <span className="text-[var(--text-secondary)]"> · {next.doctorName}</span>
                </span>
              ) : (
                <span className="text-[var(--text-secondary)]">No upcoming appointment</span>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Persistent clinical alerts */}
      {patient.allergies.length > 0 ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p className="text-sm">
            <span className="font-bold">Allergies: </span>
            {patient.allergies.join(', ')}
          </p>
        </div>
      ) : (
        <p className="px-1 text-xs font-medium text-[var(--text-muted)]">No known allergies recorded.</p>
      )}
      {flagged && (
        <Alert tone="amber" icon={UserX}>
          Missed {patient.noShowCount} appointment{patient.noShowCount === 1 ? '' : 's'}. Consider a reminder call before the next visit.
        </Alert>
      )}

      <div className="overflow-x-auto">
        <Segmented<Tab>
          label="Patient record sections"
          value={tab}
          onChange={setTab}
          options={visibleTabs.map((t) => ({ value: t, label: TAB_LABEL[t], count: counts[t] }))}
        />
      </div>

      <div role="tabpanel" aria-label={TAB_LABEL[tab]}>
        {tab === 'overview' && <OverviewTab patient={patient} upcoming={upcoming} />}
        {tab === 'visits' && <VisitsTab patient={patient} upcomingIds={upcomingIds} />}
        {tab === 'prescriptions' && <PrescriptionsTab patient={patient} />}
        {tab === 'reports' && <ReportsTab patient={patient} />}
        {tab === 'messages' && <MessagesTab patient={patient} />}
        {tab === 'sent' && <MessagesSentTab patient={patient} />}
        {tab === 'documents' && <DocumentsTab patient={patient} />}
        {tab === 'billing' && canBill && <PatientBillingTab patient={patient} />}
      </div>

      {permissions.canEditPatients && <EditPatientDrawer patient={patient} open={editOpen} onClose={() => setEditOpen(false)} />}
      {permissions.canMergePatients && (
        <MergePatientsDialog
          patient={patient}
          open={mergeOpen}
          onClose={() => setMergeOpen(false)}
          onMerged={(keepId) => {
            if (keepId !== patient.id) router.push(`/patients/${keepId}`);
          }}
        />
      )}
      <NativeDialog
        open={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        titleId="deactivate-patient-title"
        title="Deactivate this record?"
        subtitle={`${patient.fullName} · ${patient.patientCode}`}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={() => setDeactivateOpen(false)}>
              Keep active
            </button>
            <button
              type="button"
              className="btn-primary h-10 bg-rose-600 px-4 text-sm hover:bg-rose-700"
              onClick={() => {
                setPatientActive(patient.id, false);
                setDeactivateOpen(false);
              }}
            >
              <UserX className="h-4 w-4" aria-hidden="true" /> Deactivate
            </button>
          </div>
        }
      >
        <div className="space-y-3 text-sm text-[var(--text-secondary)]">
          <p>The patient won’t appear in booking or search for most staff. Nothing is deleted — visits, prescriptions and reports stay on file.</p>
          {upcoming.length > 0 && (
            <Alert tone="amber" icon={AlertTriangle}>
              {upcoming.length} upcoming appointment{upcoming.length === 1 ? ' is' : 's are'} still booked. Cancel {upcoming.length === 1 ? 'it' : 'them'} separately if needed.
            </Alert>
          )}
          <p>You can reactivate the record at any time.</p>
        </div>
      </NativeDialog>
    </div>
  );
}

interface MenuItem {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
  danger?: boolean;
}

function MoreMenu({ items }: { items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(true);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    ref.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const onMenuKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const els = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
    const i = els.indexOf(document.activeElement as HTMLButtonElement);
    const nextIdx = (i + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length;
    els[nextIdx]?.focus();
  };

  return (
    <div ref={ref} className="relative">
      <button
        ref={buttonRef}
        type="button"
        className="btn-secondary h-10 px-3 text-sm"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          const rect = buttonRef.current?.getBoundingClientRect();
          if (rect) setAlignRight(rect.right - 224 >= 8);
          setOpen((o) => !o);
        }}
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
        <span>More</span>
        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <div
          role="menu"
          onKeyDown={onMenuKey}
          className={cx(
            'absolute z-30 mt-2 w-56 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 shadow-lg',
            alignRight ? 'right-0' : 'left-0'
          )}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={cx(
                'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium transition hover:bg-[var(--bg-muted)] focus-visible:bg-[var(--bg-muted)] focus-visible:outline-none',
                item.danger ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--text-primary)]'
              )}
            >
              <item.icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
