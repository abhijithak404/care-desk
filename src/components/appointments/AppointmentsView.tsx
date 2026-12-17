'use client';

import React, { useMemo, useState } from 'react';
import { CalendarClock, CalendarSearch, CalendarX2, Download, Eye, Plus, SearchX, UserCheck, UserX } from 'lucide-react';
import { Appointment, AppointmentStatus } from '@/types/clinic';
import { useClinic } from '@/context/ClinicContext';
import { PageFrame, useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { EmptyState, PageHeader } from '@/components/ui/primitives';
import { downloadCsv } from '@/lib/csv';
import { minutesUntil } from '@/lib/dates';
import { SOURCE_META, STATUS_META } from '@/lib/permissions';
import { MOVABLE_STATUSES } from '@/components/calendar/calendar-utils';
import { AppointmentsFilters } from './AppointmentsFilters';
import { AppointmentsList } from './AppointmentsList';
import { NeedsAttention } from './NeedsAttention';
import { RemindersPanel } from '@/components/comms/Reminders';
import { RowAction } from './RowActionsMenu';
import {
  AppointmentFilters,
  FILTER_STATUSES,
  PAGE_SIZE,
  SortKey,
  SortState,
  applyFilters,
  defaultFilters,
  hasActiveFilters,
  rangeFor,
  sortAppointments,
} from './appointment-filters';

export function AppointmentsView() {
  return (
    <PageFrame>
      <AppointmentsWorkspace />
    </PageFrame>
  );
}

function AppointmentsWorkspace() {
  const { today, user, doctors, appointments, appointmentTypes, permissions, updateAppointmentStatus } = useClinic();
  const workspace = useWorkspace();
  const ownDoctorId = user?.role === 'doctor' && user.doctorId ? user.doctorId : 'all';
  const baseFilters = useMemo(() => defaultFilters(today, ownDoctorId), [ownDoctorId, today]);

  const [filters, setFilters] = useState<AppointmentFilters>(baseFilters);
  const [sort, setSort] = useState<SortState>({ key: 'datetime', dir: 'asc' });
  const [page, setPage] = useState(1);

  const updateFilters = (patch: Partial<AppointmentFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
    if (patch.preset === 'past7') setSort({ key: 'datetime', dir: 'desc' });
    else if (patch.preset) setSort((s) => (s.key === 'datetime' ? { key: 'datetime', dir: 'asc' } : s));
  };

  const onSort = (key: SortKey) => {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));
    setPage(1);
  };

  const filtered = useMemo(() => sortAppointments(applyFilters(appointments, filters, today), sort), [appointments, filters, sort, today]);

  // Status counts within date/doctor/source/type/search scope (ignoring the status filter itself).
  const statusCounts = useMemo(() => {
    const scope = applyFilters(appointments, { ...filters, statuses: [] }, today);
    const counts = Object.fromEntries(FILTER_STATUSES.map((s) => [s, 0])) as Record<AppointmentStatus, number>;
    scope.forEach((a) => (counts[a.status] += 1));
    return counts;
  }, [appointments, filters, today]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const rows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const canCreate = permissions.canCreateAppointments;
  const canQueue = permissions.canManageQueue;

  const actionsFor = (a: Appointment): RowAction[] => {
    const list: RowAction[] = [{ key: 'open', label: 'View details', icon: Eye, onSelect: () => workspace.openAppointment(a.id) }];
    const open = a.status === 'scheduled' || a.status === 'confirmed';
    if (canQueue && open && a.date === today) {
      list.push({ key: 'checkin', label: 'Check in', icon: UserCheck, onSelect: () => updateAppointmentStatus(a.id, 'waiting') });
    }
    if (canCreate && MOVABLE_STATUSES.includes(a.status) && a.date >= today) {
      list.push({ key: 'reschedule', label: 'Reschedule', icon: CalendarClock, onSelect: () => workspace.openReschedule(a.id) });
    }
    if (canQueue && open && (a.date < today || (a.date === today && minutesUntil(a.date, a.startTime) < 0))) {
      list.push({
        key: 'noshow',
        label: 'Mark no-show',
        icon: UserX,
        tone: 'danger',
        onSelect: () => updateAppointmentStatus(a.id, 'no_show'),
      });
    }
    if (canCreate && MOVABLE_STATUSES.includes(a.status) && a.date >= today) {
      list.push({ key: 'cancel', label: 'Cancel', icon: CalendarX2, tone: 'danger', onSelect: () => workspace.openCancel(a.id) });
    }
    return list;
  };

  const exportCsv = () => {
    const range = rangeFor(filters, today);
    const name = range ? `appointments-${range[0]}${range[1] !== range[0] ? `_to_${range[1]}` : ''}` : 'appointments-all';
    downloadCsv(
      name,
      filtered.map((a) => ({
        Date: a.date,
        Time: a.startTime,
        'Duration (min)': a.durationMin,
        Token: a.tokenNo,
        Patient: a.patientName,
        Phone: a.patientPhone,
        Doctor: a.doctorName,
        Type: a.type,
        Status: STATUS_META[a.status].label,
        Source: SOURCE_META[a.source].label,
        Reason: a.reason,
        'First visit': a.isFirstVisit ? 'Yes' : 'No',
        Recurring: a.seriesId ? 'Yes' : 'No',
        'Late cancellation': a.isLateCancellation ? 'Yes' : 'No',
      }))
    );
  };

  const filtersActive = hasActiveFilters(filters, baseFilters);
  const resetFilters = () => {
    setFilters({ ...baseFilters, preset: filters.preset, from: filters.from, to: filters.to });
    setPage(1);
  };

  const rangeLabel = (() => {
    switch (filters.preset) {
      case 'today':
        return 'today';
      case 'tomorrow':
        return 'tomorrow';
      case 'next7':
        return 'in the next 7 days';
      case 'past7':
        return 'in the past 7 days';
      case 'all':
        return 'across all dates';
      default:
        return 'in this date range';
    }
  })();

  return (
    <div className="min-w-0 space-y-4">
      <PageHeader
        eyebrow="Scheduling"
        title="Appointments"
        description={
          <>
            <span className="font-semibold text-[var(--text-primary)] tabular-nums">{filtered.length}</span> appointment
            {filtered.length === 1 ? '' : 's'} {rangeLabel}
          </>
        }
        actions={
          <>
            <button type="button" onClick={exportCsv} disabled={filtered.length === 0} className="btn-secondary h-10 px-4 text-sm">
              <Download className="h-4 w-4" aria-hidden="true" />
              Export CSV
            </button>
            {canCreate && (
              <button
                type="button"
                onClick={() => workspace.openNewAppointment(ownDoctorId !== 'all' ? { doctorId: ownDoctorId } : undefined)}
                className="btn-primary h-10 px-4 text-sm"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                New appointment
              </button>
            )}
          </>
        }
      />

      <NeedsAttention doctorId={filters.doctorId} onOpen={workspace.openAppointment} />

      <RemindersPanel />

      <AppointmentsFilters
        filters={filters}
        onChange={updateFilters}
        onReset={resetFilters}
        canReset={filtersActive}
        doctors={doctors}
        types={appointmentTypes.filter((t) => t.isActive)}
        statusCounts={statusCounts}
      />

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs">
          {filtersActive ? (
            <EmptyState
              icon={SearchX}
              title="No matching appointments"
              description="Try a different search or clear the filters."
              action={
                <button type="button" onClick={resetFilters} className="btn-secondary h-9 px-4 text-sm">
                  Clear filters
                </button>
              }
            />
          ) : (
            <EmptyState
              icon={CalendarSearch}
              title={`No appointments ${rangeLabel}`}
              description="Pick another date range, or book a new appointment."
              action={
                canCreate ? (
                  <button
                    type="button"
                    onClick={() => workspace.openNewAppointment(ownDoctorId !== 'all' ? { doctorId: ownDoctorId } : undefined)}
                    className="btn-primary h-9 px-4 text-sm"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    New appointment
                  </button>
                ) : undefined
              }
            />
          )}
        </div>
      ) : (
        <AppointmentsList
          rows={rows}
          total={filtered.length}
          page={currentPage}
          pageCount={pageCount}
          onPage={(p) => {
            setPage(p);
            document.getElementById('main-content')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
          }}
          sort={sort}
          onSort={onSort}
          today={today}
          types={appointmentTypes}
          actionsFor={actionsFor}
          onOpen={workspace.openAppointment}
        />
      )}
    </div>
  );
}
