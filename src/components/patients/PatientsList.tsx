'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowDownUp,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { PageFrame, useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { Avatar, Card, EmptyState, PageHeader, Segmented, TableWrap, cx, tdClass, thClass } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { downloadCsv } from '@/lib/csv';
import { formatTime12, nowHHMM, relativeDayLabel, timeToMinutes } from '@/lib/dates';
import { Appointment, Patient } from '@/types/clinic';
import { PatientBadges } from './PatientBadges';
import {
  ageSexLabel,
  isNoShowFlagged,
  lastVisitFor,
  lastVisitLabel,
  nextAppointmentFor,
  normalizePhone,
} from './patientUtils';

type StatusFilter = 'active' | 'inactive' | 'all';
type SortKey = 'name' | 'last_visit' | 'registered';
type Flag = 'app' | 'allergies' | 'no_show';

const PAGE_SIZE = 12;

interface Row {
  patient: Patient;
  lastVisit: string | null;
  next: Appointment | null;
}

export function PatientsList() {
  return (
    <PageFrame>
      <PatientsListView />
    </PageFrame>
  );
}

function PatientsListView() {
  const router = useRouter();
  const { patients, appointments, today, settings, permissions, user } = useClinic();
  const { openRegisterPatient } = useWorkspace();
  const canSeeInactive = user?.role === 'admin' || user?.role === 'receptionist';
  const threshold = settings.noShowFlagThreshold;

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('active');
  const [tags, setTags] = useState<string[]>([]);
  const [flags, setFlags] = useState<Flag[]>([]);
  const [sort, setSort] = useState<SortKey>('name');
  const [page, setPage] = useState(1);
  const [nowMinutes] = useState(() => timeToMinutes(nowHHMM()));

  const rows = useMemo<Row[]>(
    () =>
      patients.map((patient) => ({
        patient,
        lastVisit: lastVisitFor(patient, appointments, today),
        next: nextAppointmentFor(patient.id, appointments, today, nowMinutes),
      })),
    [appointments, nowMinutes, patients, today]
  );

  const allTags = useMemo(() => {
    const set = new Set<string>();
    patients.forEach((p) => p.tags.forEach((t) => t !== 'Merged' && set.add(t)));
    const preferred = ['Pediatric', 'Elderly', 'Chronic Care'];
    return Array.from(set).sort((a, b) => {
      const ia = preferred.indexOf(a);
      const ib = preferred.indexOf(b);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      return a.localeCompare(b);
    });
  }, [patients]);

  const effectiveStatus: StatusFilter = canSeeInactive ? status : 'active';

  const statusCounts = useMemo(() => {
    const active = patients.filter((p) => p.isActive).length;
    return { active, inactive: patients.length - active, all: patients.length };
  }, [patients]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    const list = rows.filter(({ patient: p }) => {
      if (effectiveStatus === 'active' && !p.isActive) return false;
      if (effectiveStatus === 'inactive' && p.isActive) return false;
      if (tags.length && !tags.some((t) => p.tags.includes(t))) return false;
      if (flags.includes('app') && !p.hasAppAccount) return false;
      if (flags.includes('allergies') && p.allergies.length === 0) return false;
      if (flags.includes('no_show') && !isNoShowFlagged(p, threshold)) return false;
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.patientCode.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        (qDigits.length >= 3 && normalizePhone(p.phone).includes(qDigits.slice(-10)))
      );
    });
    const sorted = [...list];
    if (sort === 'name') sorted.sort((a, b) => a.patient.fullName.localeCompare(b.patient.fullName));
    if (sort === 'last_visit') sorted.sort((a, b) => (b.lastVisit ?? '').localeCompare(a.lastVisit ?? ''));
    if (sort === 'registered') sorted.sort((a, b) => (b.patient.registeredAt ?? '').localeCompare(a.patient.registeredAt ?? ''));
    return sorted;
  }, [effectiveStatus, flags, query, rows, sort, tags, threshold]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const activeFilterCount = tags.length + flags.length + (query.trim() ? 1 : 0);

  const toggleTag = (t: string) => {
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
    setPage(1);
  };
  const toggleFlag = (f: Flag) => {
    setFlags((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]));
    setPage(1);
  };
  const clearFilters = () => {
    setQuery('');
    setTags([]);
    setFlags([]);
    setPage(1);
  };

  const exportCsv = () => {
    downloadCsv(
      `patients-${today}`,
      filtered.map(({ patient: p, lastVisit, next }) => ({
        'Patient ID': p.patientCode,
        Name: p.fullName,
        Age: p.age,
        Sex: p.sex,
        'Date of birth': p.dob ?? '',
        Phone: p.phone,
        Email: p.email,
        'Preferred language': p.preferredLanguage ?? '',
        'Last visit': lastVisit ?? '',
        'Next appointment': next ? `${next.date} ${next.startTime}` : '',
        Tags: p.tags.join('; '),
        'App account': p.hasAppAccount ? 'Yes' : 'No',
        Status: p.isActive ? 'Active' : 'Inactive',
        Registered: p.registeredAt ?? '',
      }))
    );
  };

  const nextLabel = (a: Appointment | null) =>
    a ? `${relativeDayLabel(a.date, today)}, ${formatTime12(a.startTime)}` : null;

  return (
    <div className="mx-auto max-w-[1440px]">
      <PageHeader
        title="Patients"
        description="Find a patient, check their next visit, or register someone new."
        actions={
          <>
            <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={exportCsv} disabled={!filtered.length}>
              <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
            </button>
            {permissions.canEditPatients && (
              <button type="button" className="btn-primary h-10 px-4 text-sm" onClick={openRegisterPatient}>
                <UserPlus className="h-4 w-4" aria-hidden="true" /> Register patient
              </button>
            )}
          </>
        }
      />

      <Card className="mb-4 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
            <input
              type="search"
              className="field h-11 pl-9"
              placeholder="Search name, phone, patient ID or email"
              aria-label="Search patients"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canSeeInactive && (
              <Segmented<StatusFilter>
                label="Record status"
                value={status}
                onChange={(v) => {
                  setStatus(v);
                  setPage(1);
                }}
                options={[
                  { value: 'active', label: 'Active', count: statusCounts.active },
                  { value: 'inactive', label: 'Inactive', count: statusCounts.inactive },
                  { value: 'all', label: 'All', count: statusCounts.all },
                ]}
              />
            )}
            <label className="relative inline-flex items-center">
              <span className="sr-only">Sort patients</span>
              <ArrowDownUp className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              <select className="field h-10 w-auto rounded-full pr-8 pl-8 text-xs font-semibold" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
                <option value="name">Name A–Z</option>
                <option value="last_visit">Last visit (recent first)</option>
                <option value="registered">Registered (newest first)</option>
              </select>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filters">
          <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)]">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" /> Filter
          </span>
          {allTags.map((t) => (
            <button key={t} type="button" aria-pressed={tags.includes(t)} onClick={() => toggleTag(t)} className={cx('chip', tags.includes(t) && 'chip-on')}>
              {t}
            </button>
          ))}
          <span className="mx-1 hidden h-4 w-px bg-[var(--border-subtle)] sm:inline-block" aria-hidden="true" />
          {(
            [
              ['app', 'Has app account'],
              ['allergies', 'Allergies'],
              ['no_show', `No-show flagged (${threshold}+)`],
            ] as [Flag, string][]
          ).map(([f, label]) => (
            <button key={f} type="button" aria-pressed={flags.includes(f)} onClick={() => toggleFlag(f)} className={cx('chip', flags.includes(f) && 'chip-on')}>
              {label}
            </button>
          ))}
          {activeFilterCount > 0 && (
            <button type="button" onClick={clearFilters} className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-[var(--brand-primary)] hover:underline">
              <X className="h-3.5 w-3.5" aria-hidden="true" /> Clear all
            </button>
          )}
        </div>
      </Card>

      <div className="mb-2 flex items-center justify-between px-1">
        <p className="text-xs font-medium text-[var(--text-secondary)]" aria-live="polite">
          {filtered.length === 0
            ? 'No patients found'
            : `Showing ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, filtered.length)} of ${filtered.length} patient${filtered.length === 1 ? '' : 's'}`}
        </p>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title={patients.length === 0 ? 'No patients yet' : 'No patients match'}
            description={
              patients.length === 0
                ? 'Register your first patient to start booking.'
                : 'Try a different name, phone number or patient ID, or clear the filters.'
            }
            action={
              activeFilterCount > 0 ? (
                <button type="button" className="btn-secondary h-9 px-4 text-sm" onClick={clearFilters}>
                  Clear filters
                </button>
              ) : permissions.canEditPatients ? (
                <button type="button" className="btn-primary h-9 px-4 text-sm" onClick={openRegisterPatient}>
                  <UserPlus className="h-4 w-4" aria-hidden="true" /> Register patient
                </button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block">
            <Card padded={false} className="overflow-hidden">
              <TableWrap label="Patients">
                <thead>
                  <tr>
                    <th scope="col" className={thClass}>Patient</th>
                    <th scope="col" className={thClass}>Age / sex</th>
                    <th scope="col" className={thClass}>Phone</th>
                    <th scope="col" className={thClass}>Last visit</th>
                    <th scope="col" className={thClass}>Next appointment</th>
                    <th scope="col" className={thClass}>Flags</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map(({ patient: p, lastVisit, next }) => (
                    <tr
                      key={p.id}
                      onClick={() => router.push(`/patients/${p.id}`)}
                      className={cx('cursor-pointer transition hover:bg-[var(--bg-muted)]', !p.isActive && 'opacity-70')}
                    >
                      <td className={tdClass}>
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar name={p.fullName} size={36} />
                          <div className="min-w-0">
                            <Link
                              href={`/patients/${p.id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="block truncate font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] focus-visible:underline"
                            >
                              {p.fullName}
                            </Link>
                            <span className="block font-mono text-xs text-[var(--text-muted)]">{p.patientCode}</span>
                          </div>
                        </div>
                      </td>
                      <td className={cx(tdClass, 'whitespace-nowrap text-[var(--text-secondary)]')}>{ageSexLabel(p)}</td>
                      <td className={cx(tdClass, 'whitespace-nowrap tabular-nums text-[var(--text-secondary)]')}>{p.phone}</td>
                      <td className={cx(tdClass, 'whitespace-nowrap text-[var(--text-secondary)]')}>{lastVisitLabel(lastVisit, today, p.lastVisit)}</td>
                      <td className={cx(tdClass, 'whitespace-nowrap')}>
                        {next ? (
                          <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
                            <CalendarClock className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                            {nextLabel(next)}
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">—</span>
                        )}
                      </td>
                      <td className={tdClass}>
                        <div className="flex flex-wrap gap-1">
                          <PatientBadges patient={p} noShowThreshold={threshold} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            </Card>
          </div>

          {/* Mobile cards */}
          <ul className="space-y-2.5 md:hidden" aria-label="Patients">
            {pageRows.map(({ patient: p, lastVisit, next }) => (
              <li key={p.id}>
                <Link
                  href={`/patients/${p.id}`}
                  className={cx(
                    'block rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs transition hover:border-[var(--border-strong)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]',
                    !p.isActive && 'opacity-75'
                  )}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <Avatar name={p.fullName} size={40} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{p.fullName}</p>
                        <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]">{p.patientCode}</span>
                      </div>
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {ageSexLabel(p)} · {p.phone}
                      </p>
                      <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                        <div className="min-w-0">
                          <dt className="text-[var(--text-muted)]">Last visit</dt>
                          <dd className="truncate font-medium text-[var(--text-primary)]">{lastVisitLabel(lastVisit, today, p.lastVisit)}</dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-[var(--text-muted)]">Next</dt>
                          <dd className="truncate font-medium text-[var(--text-primary)]">{nextLabel(next) ?? '—'}</dd>
                        </div>
                      </dl>
                      <div className="mt-2 flex flex-wrap gap-1">
                        <PatientBadges patient={p} noShowThreshold={threshold} />
                      </div>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {totalPages > 1 && (
            <nav className="mt-4 flex items-center justify-between gap-3" aria-label="Pagination">
              <button
                type="button"
                className="btn-secondary h-9 px-3 text-sm"
                onClick={() => setPage(currentPage - 1)}
                disabled={currentPage === 1}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous
              </button>
              <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                className="btn-secondary h-9 px-3 text-sm"
                onClick={() => setPage(currentPage + 1)}
                disabled={currentPage === totalPages}
              >
                Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
