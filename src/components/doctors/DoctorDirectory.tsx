'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BadgeCheck, Clock, Languages, MapPin, Search, Stethoscope, UserPlus, Users, X } from 'lucide-react';
import { Avatar, Card, CardHeader, EmptyState, PageHeader, cx } from '@/components/ui/primitives';
import { PageFrame } from '@/components/workspace/WorkspaceProvider';
import { useClinic } from '@/context/ClinicContext';
import { useBilling } from '@/context/BillingContext';
import { onboardingProgress } from '@/lib/onboarding';
import { formatDateShort, formatTime12 } from '@/lib/dates';
import { findFirstFreeSlot } from '@/lib/scheduling';
import { Doctor } from '@/types/clinic';
import { LiveStatus, OnboardingBadge, ProgressBar } from './DoctorFields';
import { bookedToday } from './doctorUtils';

type StatusFilter = 'all' | Doctor['status'] | Exclude<Doctor['onboardingStatus'], 'active'>;

const STATUS_FILTERS: { value: StatusFilter; label: string; adminOnly?: boolean }[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'available', label: 'Available' },
  { value: 'in_consult', label: 'In consult' },
  { value: 'on_break', label: 'On break' },
  { value: 'off_duty', label: 'Off duty' },
  { value: 'invited', label: 'Invite sent', adminOnly: true },
  { value: 'profile_pending', label: 'Setting up', adminOnly: true },
  { value: 'inactive', label: 'Inactive' },
];

export function DoctorDirectory() {
  return (
    <PageFrame>
      <DirectoryView />
    </PageFrame>
  );
}

function DirectoryView() {
  const { allDoctors, staff, permissions, user, todayAppointments, appointments, holidays, today } = useClinic();
  const isAdmin = permissions.canManageDoctors;
  const [query, setQuery] = useState('');
  const [specialty, setSpecialty] = useState('all');
  const [status, setStatus] = useState<StatusFilter>('all');

  // Doctors still being onboarded are an admin concern; everyone else sees bookable + inactive doctors (and themselves).
  const visible = useMemo(
    () =>
      allDoctors.filter(
        (d) => isAdmin || d.id === user?.doctorId || d.onboardingStatus === 'active' || d.onboardingStatus === 'inactive'
      ),
    [allDoctors, isAdmin, user?.doctorId]
  );
  const specialties = useMemo(() => [...new Set(visible.map((d) => d.specialty))].sort(), [visible]);
  const onboarding = useMemo(
    () => allDoctors.filter((d) => d.onboardingStatus === 'invited' || d.onboardingStatus === 'profile_pending'),
    [allDoctors]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visible
      .filter((d) => {
        if (specialty !== 'all' && d.specialty !== specialty) return false;
        if (status !== 'all') {
          if (status === 'invited' || status === 'profile_pending' || status === 'inactive') {
            if (d.onboardingStatus !== status) return false;
          } else if (d.onboardingStatus !== 'active' || d.status !== status) return false;
        }
        if (!q) return true;
        return [d.name, d.specialty, d.qualifications, d.room, ...d.languages].some((v) => v.toLowerCase().includes(q));
      })
      .sort((a, b) => {
        const rank = (d: Doctor) => (d.onboardingStatus === 'active' ? 0 : d.onboardingStatus === 'inactive' ? 2 : 1);
        return rank(a) - rank(b) || a.name.localeCompare(b.name);
      });
  }, [query, specialty, status, visible]);

  const activeCount = visible.filter((d) => d.onboardingStatus === 'active').length;
  const onDuty = visible.filter((d) => d.onboardingStatus === 'active' && d.status !== 'off_duty').length;
  const hasFilters = Boolean(query) || specialty !== 'all' || status !== 'all';

  return (
    <div className="mx-auto max-w-[1440px]">
      <PageHeader
        title="Doctors"
        description={`${activeCount} bookable ${activeCount === 1 ? 'doctor' : 'doctors'} · ${onDuty} in clinic right now`}
        actions={
          isAdmin && (
            <Link href="/doctors/onboard" className="btn-primary h-10 px-4 text-sm">
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Onboard doctor
            </Link>
          )
        }
      />

      {isAdmin && onboarding.length > 0 && (
        <Card className="mb-5">
          <CardHeader
            icon={UserPlus}
            title="Onboarding in progress"
            description="Doctors appear on the calendar and in the patient app once every required step is done."
          />
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {onboarding.map((d) => {
              const member = staff.find((s) => s.doctorId === d.id);
              const p = onboardingProgress(d, member);
              return (
                <li key={d.id}>
                  <Link
                    href={`/doctors/${d.id}`}
                    className="group flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 transition hover:border-[var(--brand-primary)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
                  >
                    <Avatar name={d.name} src={d.avatarUrl || undefined} size={40} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{d.name}</p>
                        <OnboardingBadge status={d.onboardingStatus} />
                      </div>
                      <p className="mb-1.5 truncate text-xs text-[var(--text-secondary)]">
                        {d.specialty} · {p.done}/{p.total} steps
                        {member?.invitedAt && ` · invited ${formatDateShort(member.invitedAt)}`}
                      </p>
                      <ProgressBar pct={p.pct} label={`${d.name} onboarding progress`} />
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--brand-primary)]"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
          <label htmlFor="doctor-search" className="sr-only">
            Search doctors
          </label>
          <input
            id="doctor-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, specialty, room or language"
            className="field pl-9"
          />
        </div>
        <label htmlFor="doctor-specialty" className="sr-only">
          Specialty
        </label>
        <select id="doctor-specialty" value={specialty} onChange={(e) => setSpecialty(e.target.value)} className="field w-auto min-w-0 flex-1 sm:flex-none">
          <option value="all">All specialties</option>
          {specialties.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <label htmlFor="doctor-status" className="sr-only">
          Status
        </label>
        <select
          id="doctor-status"
          value={status}
          onChange={(e) => setStatus(e.target.value as StatusFilter)}
          className="field w-auto min-w-0 flex-1 sm:flex-none"
        >
          {STATUS_FILTERS.filter((f) => isAdmin || !f.adminOnly).map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        {hasFilters && (
          <button
            type="button"
            className="btn-secondary h-10 px-3.5 text-xs"
            onClick={() => {
              setQuery('');
              setSpecialty('all');
              setStatus('all');
            }}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>
        )}
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {filtered.length} {filtered.length === 1 ? 'doctor' : 'doctors'} shown
      </p>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={hasFilters ? Search : Users}
            title={hasFilters ? 'No doctors match these filters' : 'No doctors yet'}
            description={hasFilters ? 'Try a different name or clear the filters.' : isAdmin ? 'Onboard your first doctor to start taking bookings.' : undefined}
            action={
              hasFilters ? undefined : isAdmin ? (
                <Link href="/doctors/onboard" className="btn-primary h-10 px-4 text-sm">
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Onboard doctor
                </Link>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((d) => (
            <li key={d.id} className="min-w-0">
              <DoctorCard
                doctor={d}
                isSelf={d.id === user?.doctorId}
                booked={bookedToday(d.id, todayAppointments)}
                nextFree={
                  d.onboardingStatus === 'active'
                    ? findFirstFreeSlot(d, today, { appointments, holidays, days: 1 })
                    : null
                }
                progress={d.onboardingStatus === 'active' ? null : onboardingProgress(d, staff.find((s) => s.doctorId === d.id)).pct}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DoctorCard({
  doctor: d,
  isSelf,
  booked,
  nextFree,
  progress,
}: {
  doctor: Doctor;
  isSelf: boolean;
  booked: number;
  nextFree: { date: string; time: string } | null;
  progress: number | null;
}) {
  const { money } = useBilling();
  const active = d.onboardingStatus === 'active';
  const loadPct = d.maxDailyAppointments ? Math.min(100, Math.round((booked / d.maxDailyAppointments) * 100)) : 0;
  return (
    <Link
      href={`/doctors/${d.id}`}
      className={cx(
        'group flex h-full flex-col rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs transition hover:border-[var(--brand-primary)] hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]',
        d.onboardingStatus === 'inactive' && 'opacity-75'
      )}
    >
      <div className="flex items-start gap-3.5">
        <Avatar name={d.name} src={d.avatarUrl || undefined} size={56} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="truncate text-base font-semibold text-[var(--text-primary)]">
              {d.name}
              {isSelf && <span className="ml-1.5 text-xs font-medium text-[var(--text-muted)]">(you)</span>}
            </h2>
            {!active && <OnboardingBadge status={d.onboardingStatus} />}
          </div>
          <p className="flex items-center gap-1 truncate text-sm text-[var(--text-secondary)]">
            <Stethoscope className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{d.specialty}</span>
            {d.registrationVerified && (
              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]" aria-label="Registration verified" />
            )}
          </p>
          <p className="truncate text-xs text-[var(--text-muted)]">{d.qualifications}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <LiveStatus doctor={d} />
        <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          {d.room || 'No room'}
        </span>
      </div>

      {active ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-[var(--bg-canvas)] px-3 py-2.5">
            <p className="text-[11px] font-medium text-[var(--text-muted)]">Today</p>
            <p className="text-sm font-semibold text-[var(--text-primary)] tabular-nums">
              {booked}
              <span className="font-normal text-[var(--text-muted)]"> / {d.maxDailyAppointments}</span>
            </p>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--bg-muted)]" aria-hidden="true">
              <div
                className={cx('h-full rounded-full', loadPct >= 90 ? 'bg-rose-500' : loadPct >= 70 ? 'bg-amber-500' : 'bg-[var(--brand-primary)]')}
                style={{ width: `${loadPct}%` }}
              />
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--bg-canvas)] px-3 py-2.5">
            <p className="text-[11px] font-medium text-[var(--text-muted)]">Next free today</p>
            <p className="flex items-center gap-1 text-sm font-semibold text-[var(--text-primary)] tabular-nums">
              <Clock className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              {nextFree ? formatTime12(nextFree.time) : <span className="font-medium text-[var(--text-muted)]">Fully booked</span>}
            </p>
          </div>
        </div>
      ) : progress !== null && d.onboardingStatus !== 'inactive' ? (
        <div className="mt-4 rounded-2xl bg-[var(--bg-canvas)] px-3 py-2.5">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Onboarding</span>
            <span className="font-semibold text-[var(--text-primary)] tabular-nums">{progress}%</span>
          </div>
          <ProgressBar pct={progress} label={`${d.name} onboarding progress`} />
        </div>
      ) : (
        <p className="mt-4 rounded-2xl bg-[var(--bg-canvas)] px-3 py-2.5 text-xs text-[var(--text-secondary)]">
          Not taking bookings. Past visits and records stay available.
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4 text-xs text-[var(--text-secondary)]">
        <span className="inline-flex min-w-0 items-center gap-1">
          <Languages className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{d.languages.join(', ') || 'Languages not set'}</span>
        </span>
        <span className="font-semibold text-[var(--text-primary)] tabular-nums">{money(d.consultationFee)} / visit</span>
      </div>
    </Link>
  );
}
