'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CalendarDays, CalendarOff, ChevronLeft, ChevronRight, History, ListTodo, Plus, Users } from 'lucide-react';
import { Appointment, Doctor } from '@/types/clinic';
import { useClinic } from '@/context/ClinicContext';
import { PageFrame, useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { Alert, Avatar, EmptyState, PageHeader, Segmented, cx } from '@/components/ui/primitives';
import {
  addDaysISO,
  formatDateLong,
  formatDateShort,
  formatMonth,
  minutesUntil,
  nowHHMM,
  startOfMonthISO,
  startOfWeekISO,
  timeToMinutes,
} from '@/lib/dates';
import { findHoliday } from '@/lib/scheduling';
import { CalendarDayView, GridActions } from './CalendarDayView';
import { CalendarWeekView } from './CalendarWeekView';
import { CalendarMonthView } from './CalendarMonthView';
import { CalendarLegend } from './CalendarLegend';
import { WaitlistPanel } from './WaitlistPanel';
import { CalendarView as ViewName, isCalendarVisible, isISODate } from './calendar-utils';

export function CalendarView() {
  return (
    <PageFrame>
      <CalendarWorkspace />
    </PageFrame>
  );
}

const VIEWS: ViewName[] = ['day', 'week', 'month'];

function useNowMinutes(): number {
  const [now, setNow] = useState(() => timeToMinutes(nowHHMM()));
  useEffect(() => {
    const id = window.setInterval(() => setNow(timeToMinutes(nowHHMM())), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
    Boolean(target.closest('dialog, [role="dialog"], [role="region"], [role="menu"]'))
  );
}

function CalendarWorkspace() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const {
    today,
    user,
    doctors,
    appointments,
    appointmentTypes,
    holidays,
    waitlist,
    permissions,
    rescheduleAppointment,
    pushToast,
  } = useClinic();
  const workspace = useWorkspace();
  const canCreate = permissions.canCreateAppointments;
  const nowMin = useNowMinutes();

  /* ---- URL state ---- */
  const rawView = searchParams.get('view');
  const view: ViewName = VIEWS.includes(rawView as ViewName) ? (rawView as ViewName) : 'day';
  const rawDate = searchParams.get('date');
  const date = isISODate(rawDate) ? rawDate : today;
  const waitlistOpen = searchParams.get('waitlist') === '1';

  const setParams = useCallback(
    (patch: { view?: ViewName; date?: string; waitlist?: boolean }) => {
      const next = new URLSearchParams(searchParams.toString());
      if (patch.view) next.set('view', patch.view);
      if (patch.date) next.set('date', patch.date);
      if (patch.waitlist !== undefined) {
        if (patch.waitlist) next.set('waitlist', '1');
        else next.delete('waitlist');
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  /* ---- Filters ---- */
  const ownDoctorId = user?.role === 'doctor' ? user.doctorId : undefined;
  const [selectedDoctorIds, setSelectedDoctorIds] = useState<string[]>(() =>
    ownDoctorId && doctors.some((d) => d.id === ownDoctorId) ? [ownDoctorId] : []
  );
  const [weekDoctorId, setWeekDoctorId] = useState<string>(() => ownDoctorId ?? doctors[0]?.id ?? '');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const shownDoctors = useMemo(
    () => (selectedDoctorIds.length ? doctors.filter((d) => selectedDoctorIds.includes(d.id)) : doctors),
    [doctors, selectedDoctorIds]
  );
  const weekDoctor: Doctor | undefined = doctors.find((d) => d.id === weekDoctorId) ?? shownDoctors[0] ?? doctors[0];

  const visibleAppointments = useMemo(
    () => appointments.filter((a) => isCalendarVisible(a) && (typeFilter === 'all' || a.type === typeFilter)),
    [appointments, typeFilter]
  );

  const toggleDoctor = (id: string) =>
    setSelectedDoctorIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  /* ---- Navigation ---- */
  const step = (dir: -1 | 1) => {
    if (view === 'day') setParams({ date: addDaysISO(date, dir) });
    else if (view === 'week') setParams({ date: addDaysISO(date, dir * 7) });
    else {
      const first = startOfMonthISO(date);
      const [y, m] = first.split('-').map(Number);
      const target = new Date(y, m - 1 + dir, 1);
      setParams({ date: `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-01` });
    }
  };

  useEffect(() => {
    const goToday = () => setParams({ date: today });
    window.addEventListener('caredesk:today', goToday);
    return () => window.removeEventListener('caredesk:today', goToday);
  }, [setParams, today]);

  // Arrow keys move between days / weeks / months (spec: keyboard navigation).
  const stepRef = useRef(step);
  useEffect(() => {
    stepRef.current = step;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (isTypingTarget(e.target)) return;
      e.preventDefault();
      stepRef.current(e.key === 'ArrowLeft' ? -1 : 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* ---- Grid actions ---- */
  const handleMove = useCallback(
    (appointment: Appointment, next: { date: string; startTime: string; doctorId: string }) => {
      if (next.date < today || minutesUntil(next.date, next.startTime) < -5) {
        pushToast({ title: 'Can’t move into the past', description: 'Choose a time later than now.', variant: 'warning' });
        return;
      }
      const res = rescheduleAppointment(appointment.id, next);
      if (!res.ok) {
        pushToast({ title: 'Couldn’t move the appointment', description: res.error, variant: 'warning' });
        return;
      }
      const until = minutesUntil(next.date, next.startTime);
      if (res.appointment !== appointment && until >= 0 && until < 120) {
        pushToast({
          title: 'Starts within 2 hours',
          description: `${appointment.patientName} is being notified right away about the new time.`,
          variant: 'info',
        });
      }
    },
    [pushToast, rescheduleAppointment, today]
  );

  const handleResize = useCallback(
    (appointment: Appointment, durationMin: number) => {
      const res = rescheduleAppointment(appointment.id, { date: appointment.date, startTime: appointment.startTime, durationMin });
      if (!res.ok) pushToast({ title: 'Couldn’t change the length', description: res.error, variant: 'warning' });
    },
    [pushToast, rescheduleAppointment]
  );

  const actions: GridActions = useMemo(
    () => ({
      nowMin,
      onSlotClick: (doctor, d, time) => {
        if (canCreate) workspace.openNewAppointment({ doctorId: doctor.id, date: d, time });
      },
      onOpen: workspace.openAppointment,
      onMove: handleMove,
      onResize: handleResize,
    }),
    [canCreate, handleMove, handleResize, nowMin, workspace]
  );

  const pickDay = useCallback((d: string) => setParams({ view: 'day', date: d }), [setParams]);

  /* ---- Labels ---- */
  const weekStart = startOfWeekISO(date);
  const title =
    view === 'day'
      ? formatDateLong(date)
      : view === 'week'
        ? `${formatDateShort(weekStart)} – ${formatDateShort(addDaysISO(weekStart, 6))}`
        : formatMonth(date);
  const holiday = findHoliday(date, holidays);
  const isPastDay = view === 'day' && date < today;
  const activeWaitlist = waitlist.filter(
    (w) => (w.status === 'active' || w.status === 'offered') && (!ownDoctorId || w.doctorId === ownDoctorId)
  ).length;
  const dayCount = visibleAppointments.filter(
    (a) => a.date === date && shownDoctors.some((d) => d.id === a.doctorId) && a.status !== 'no_show'
  ).length;

  return (
    <div className="min-w-0">
      <PageHeader
        eyebrow="Scheduling"
        title="Calendar"
        description={
          view === 'day'
            ? `${dayCount} appointment${dayCount === 1 ? '' : 's'} across ${shownDoctors.length} doctor${shownDoctors.length === 1 ? '' : 's'}`
            : view === 'week'
              ? weekDoctor
                ? `${weekDoctor.name}’s week`
                : 'Week view'
              : 'Monthly booking density'
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => setParams({ waitlist: !waitlistOpen })}
              aria-pressed={waitlistOpen}
              className={cx('btn-secondary h-10 px-4 text-sm', waitlistOpen && 'border-[var(--brand-primary)] text-[var(--brand-primary)]')}
            >
              <ListTodo className="h-4 w-4" aria-hidden="true" />
              Waitlist
              {activeWaitlist > 0 && (
                <span className="rounded-full bg-[var(--brand-soft)] px-1.5 text-[11px] font-bold text-[var(--brand-primary)] tabular-nums">
                  {activeWaitlist}
                </span>
              )}
            </button>
            {canCreate && (
              <button
                type="button"
                onClick={() => workspace.openNewAppointment({ date: date >= today ? date : today, doctorId: ownDoctorId })}
                className="btn-primary h-10 px-4 text-sm"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                New appointment
              </button>
            )}
          </>
        }
      />

      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-xs sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label={`Previous ${view}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setParams({ date: today })}
                disabled={date === today}
                className="btn-secondary h-9 px-3.5 text-xs"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label={`Next ${view}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <h2 className="min-w-0 text-base font-semibold text-[var(--text-primary)]" aria-live="polite">
              {title}
            </h2>
            <label className="sr-only" htmlFor="calendar-date">
              Go to date
            </label>
            <input
              id="calendar-date"
              type="date"
              className="field h-9 w-auto py-0 text-xs"
              value={date}
              onChange={(e) => isISODate(e.target.value) && setParams({ date: e.target.value })}
            />
          </div>
          <Segmented<ViewName>
            label="Calendar view"
            value={view}
            onChange={(v) => setParams({ view: v })}
            options={[
              { value: 'day', label: 'Day' },
              { value: 'week', label: 'Week' },
              { value: 'month', label: 'Month' },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
          {view === 'week' ? (
            <div className="flex min-w-0 items-center gap-2">
              <label htmlFor="week-doctor" className="text-xs font-semibold text-[var(--text-secondary)]">
                Doctor
              </label>
              <select
                id="week-doctor"
                className="field h-9 w-auto max-w-[240px] text-xs"
                value={weekDoctor?.id ?? ''}
                onChange={(e) => setWeekDoctorId(e.target.value)}
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} · {d.specialty}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5" role="group" aria-label="Filter by doctor">
              <button
                type="button"
                onClick={() => setSelectedDoctorIds([])}
                aria-pressed={selectedDoctorIds.length === 0}
                className={cx('chip h-8 gap-1.5', selectedDoctorIds.length === 0 && 'chip-on')}
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                All doctors
              </button>
              {doctors.map((d) => {
                const on = selectedDoctorIds.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDoctor(d.id)}
                    aria-pressed={on}
                    className={cx('chip h-8 max-w-[200px] gap-1.5 pl-1', on && 'chip-on')}
                  >
                    <Avatar name={d.name} src={d.avatarUrl} size={22} />
                    <span className="truncate">{d.name}</span>
                  </button>
                );
              })}
            </div>
          )}
          {view !== 'month' && (
            <div className="ml-auto flex items-center gap-2">
              <label htmlFor="calendar-type" className="sr-only">
                Appointment type
              </label>
              <select
                id="calendar-type"
                className="field h-9 w-auto text-xs"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="all">All types</option>
                {appointmentTypes
                  .filter((t) => t.isActive)
                  .map((t) => (
                    <option key={t.id} value={t.name}>
                      {t.name}
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>
      </div>

      <div className={cx('grid min-w-0 gap-4', waitlistOpen && 'lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start')}>
        <div className="min-w-0 space-y-3">
          {view !== 'month' && holiday && (
            <Alert tone="rose" icon={CalendarOff}>
              Clinic closed on {formatDateShort(date)} for <strong>{holiday.name}</strong>. Bookings are blocked unless a doctor has
              extra hours.
            </Alert>
          )}
          {isPastDay && (
            <Alert tone="sky" icon={History}>
              This day has passed. The schedule is read-only.
            </Alert>
          )}

          {doctors.length === 0 ? (
            <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <EmptyState
                icon={CalendarDays}
                title="No active doctors"
                description="Once a doctor is onboarded and activated, their schedule appears here."
              />
            </div>
          ) : view === 'day' ? (
            shownDoctors.length === 0 ? (
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <EmptyState
                  icon={Users}
                  title="No doctors selected"
                  description="Pick at least one doctor to see their day."
                  action={
                    <button type="button" className="btn-secondary h-9 px-4 text-sm" onClick={() => setSelectedDoctorIds([])}>
                      Show all doctors
                    </button>
                  }
                />
              </div>
            ) : (
              <CalendarDayView
                date={date}
                doctors={shownDoctors}
                appointments={visibleAppointments.filter((a) => a.date === date)}
                actions={actions}
              />
            )
          ) : view === 'week' && weekDoctor ? (
            <CalendarWeekView
              date={date}
              doctor={weekDoctor}
              appointments={visibleAppointments.filter((a) => a.doctorId === weekDoctor.id)}
              actions={actions}
              onPickDay={pickDay}
            />
          ) : (
            <CalendarMonthView date={date} doctorIds={shownDoctors.map((d) => d.id)} onPickDay={pickDay} />
          )}

          {view !== 'month' && <CalendarLegend types={appointmentTypes} canMove={canCreate} />}
        </div>

        {waitlistOpen && (
          <div className="order-first min-w-0 lg:order-none">
            <WaitlistPanel
              onClose={() => setParams({ waitlist: false })}
              onJumpTo={(d) => setParams({ view: 'day', date: d })}
            />
          </div>
        )}
      </div>
    </div>
  );
}
