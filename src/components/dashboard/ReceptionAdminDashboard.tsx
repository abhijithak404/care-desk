'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  BellRing,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileWarning,
  Hourglass,
  MessageSquare,
  Play,
  Plus,
  Smartphone,
  Sparkles,
  Stethoscope,
  Tv,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { useBilling } from '@/context/BillingContext';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Avatar } from '@/components/ui/primitives';
import { RemindersDueCard } from '@/components/comms/Reminders';
import { addDaysISO, WEEKDAY_SHORT, weekdayOf } from '@/lib/dates';
import { isActiveAppointment } from '@/lib/scheduling';
import { SOURCE_META } from '@/lib/permissions';
import { greetingFor, greetingName, shiftFor, shortDate } from '@/lib/greeting';
import { Appointment } from '@/types/clinic';

interface ReceptionAdminDashboardProps {
  onNewAppointment: () => void;
  onNewWalkIn: () => void;
  onRegisterPatient: () => void;
  onSelectAppointment: (apt: Appointment) => void;
  onOpenDelayDialog: (doctorId?: string) => void;
  onOpenWaitingRoom: () => void;
}

export function ReceptionAdminDashboard({
  onNewAppointment,
  onNewWalkIn,
  onRegisterPatient,
  onSelectAppointment,
  onOpenDelayDialog,
  onOpenWaitingRoom,
}: ReceptionAdminDashboardProps) {
  const {
    user,
    doctors,
    today,
    appointments: allAppointments,
    todayAppointments: appointments,
    queue,
    messages,
    pendingReports,
    callNextPatient,
    startQueueConsult,
    completeQueueConsult,
    updateAppointmentStatus,
    simulateMobileArrival,
    permissions,
    settings,
  } = useClinic();
  const canCreate = permissions.canCreateAppointments;

  const [chartMode, setChartMode] = useState<'hourly' | 'weekly'>('hourly');
  const [aptFilter, setAptFilter] = useState<'next' | 'all' | 'waiting' | 'completed'>('next');
  const [queueFilter, setQueueFilter] = useState<'waiting' | 'in_consultation' | 'all'>('waiting');
  const [hoveredBar, setHoveredBar] = useState<string | null>(null);

  const HOURLY_FLOW_DATA = useMemo(() => {
    const capacity = Math.max(4, doctors.length * 3);
    return [9, 10, 11, 12, 13, 14, 15, 16].map((h) => {
      const inHour = appointments.filter((a) => Number(a.startTime.slice(0, 2)) === h && isActiveAppointment(a));
      const label = `${h % 12 === 0 ? 12 : h % 12}${h >= 12 ? 'PM' : 'AM'}`;
      return {
        hour: label,
        scheduled: inHour.length,
        completed: inHour.filter((a) => a.status === 'completed').length,
        capacity: Math.max(capacity, inHour.length),
      };
    });
  }, [appointments, doctors.length]);

  const SEVEN_DAY_TREND_DATA = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const date = addDaysISO(today, i - 6);
        const dayApts = allAppointments.filter((a) => a.date === date);
        return {
          day: i === 6 ? 'Today' : WEEKDAY_SHORT[weekdayOf(date)],
          total: dayApts.filter(isActiveAppointment).length,
          noShowRate: dayApts.length ? Math.round((dayApts.filter((a) => a.status === 'no_show').length / dayApts.length) * 100) : 0,
        };
      }),
    [allAppointments, today]
  );
  const lastWeekSameDay = allAppointments.filter((a) => a.date === addDaysISO(today, -7) && isActiveAppointment(a)).length;
  const weekDelta = lastWeekSameDay ? Math.round(((appointments.filter(isActiveAppointment).length - lastWeekSameDay) / lastWeekSameDay) * 100) : null;
  const weeklyMax = Math.max(1, ...SEVEN_DAY_TREND_DATA.map((d) => d.total));
  const peakHour = HOURLY_FLOW_DATA.reduce((best, d) => (d.scheduled > best.scheduled ? d : best), HOURLY_FLOW_DATA[0]);

  const stats = useMemo(() => {
    const total = appointments.length;
    const waiting = appointments.filter(
      (a) => a.status === 'waiting' || a.status === 'checked_in'
    ).length;
    const inConsult = appointments.filter((a) => a.status === 'in_consultation').length;
    const completed = appointments.filter((a) => a.status === 'completed').length;
    const noShowOrCancelled = appointments.filter(
      (a) => a.status === 'no_show' || a.status === 'cancelled'
    ).length;
    const unconfirmed = appointments.filter((a) => a.status === 'scheduled').length;
    const longestWait = Math.max(0, ...queue.filter((q) => q.state === 'waiting').map((q) => q.waitMinutes));
    const totalCapacity = doctors.reduce((acc, d) => acc + d.maxDailyAppointments, 0);
    const totalBooked = doctors.reduce((acc, d) => acc + d.bookedCountToday, 0);
    const utilizationPct = Math.min(100, Math.round((totalBooked / Math.max(1, totalCapacity)) * 100));

    return {
      total,
      waiting,
      inConsult,
      completed,
      noShowOrCancelled,
      unconfirmed,
      longestWait,
      utilizationPct,
    };
  }, [appointments, doctors, queue]);

  const displayedAppointments = useMemo(() => {
    if (aptFilter === 'next') {
      return appointments
        .filter((a) =>
          ['scheduled', 'confirmed', 'checked_in', 'waiting', 'in_consultation'].includes(a.status)
        )
        .slice(0, 6);
    }
    if (aptFilter === 'waiting') {
      return appointments.filter((a) => a.status === 'waiting' || a.status === 'checked_in');
    }
    if (aptFilter === 'completed') {
      return appointments.filter((a) => a.status === 'completed');
    }
    return appointments;
  }, [appointments, aptFilter]);

  const displayedQueue = useMemo(() => {
    if (queueFilter === 'all') return queue.filter((q) => q.state !== 'done');
    return queue.filter((q) => q.state === queueFilter);
  }, [queue, queueFilter]);

  const unreadMsgCount = messages.filter((m) => m.unread).length;
  const pendingRepCount = pendingReports.length;

  const firstName = greetingName(user?.fullName);

  // Gauge arc calculation (180-deg semi-circle, radius = 64)
  const gaugeRadius = 64;
  const gaugeCircumference = Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCircumference * (1 - stats.utilizationPct / 100);

  return (
    <div className="space-y-6">
      {/* Top Greeting & Action Bar (inspired by Images 1 & 2) */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {settings.name} <span className="mx-1">&gt;</span>{' '}
            <span className="text-[var(--text-primary)]">Dashboard</span>
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            {greetingFor()}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Live clinic flow across {doctors.length} active physicians · {stats.waiting} patients waiting
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-secondary)]">
            <Calendar className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
            <span>
              {shortDate()} · {shiftFor()}
            </span>
          </div>
          {canCreate && (
          <>
          <button
            type="button"
            onClick={onNewWalkIn}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-muted)]"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
            <span>+ Walk-in</span>
          </button>
          <button
            type="button"
            onClick={onNewAppointment}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[var(--brand-primary-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Appointment</span>
          </button>
          </>
          )}
        </div>
      </div>

      {/* Top 4 KPI Bento Cards (inspired by Image 2) */}
      <section aria-label="Today's appointment summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Featured Accent Gradient Card */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0f9d8a] via-[#0d8878] to-[#154c57] p-5 text-white shadow-md">
          <div className="flex items-start justify-between">
            <span className="text-sm font-medium text-teal-50/90">Total Appointments</span>
            <button
              type="button"
              onClick={() => setAptFilter('all')}
              aria-label="View all appointments"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#0d8878] transition hover:scale-105"
            >
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-3 text-4xl font-bold tracking-tight tabular-nums">{stats.total}</p>
          <div className="mt-3 flex items-center gap-2 text-xs text-teal-50/90">
            {weekDelta !== null && (
              <span className="rounded-full bg-white/20 px-2 py-0.5 font-semibold">
                {weekDelta >= 0 ? '+' : ''}
                {weekDelta}%
              </span>
            )}
            <span>
              {weekDelta !== null ? `vs last ${WEEKDAY_SHORT[weekdayOf(today)]} · ` : ''}
              {stats.unconfirmed} unconfirmed
            </span>
          </div>
        </div>

        {/* Checked In & Waiting */}
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs">
          <div className="flex items-start justify-between">
            <span className="text-sm font-medium text-[var(--text-secondary)]">
              Checked In &amp; Waiting
            </span>
            <button
              type="button"
              onClick={() => setAptFilter('waiting')}
              aria-label="Filter waiting appointments"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-muted)]"
            >
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-3 text-4xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
            {stats.waiting}
          </p>
          <div className="mt-3 flex items-center gap-1.5 text-xs">
            <Hourglass
              className={`h-3.5 w-3.5 ${stats.longestWait >= 40 ? 'text-rose-500' : 'text-amber-500'}`}
              aria-hidden="true"
            />
            <span
              className={`font-semibold tabular-nums ${
                stats.longestWait >= 40
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              Longest wait: {stats.longestWait}m
            </span>
          </div>
        </div>

        {/* In Consultation */}
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs">
          <div className="flex items-start justify-between">
            <span className="text-sm font-medium text-[var(--text-secondary)]">In Consultation</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-300">
              <Stethoscope className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-4xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
            {stats.inConsult}
          </p>
          <div className="mt-3 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <span className="rounded-full bg-violet-50 px-2 py-0.5 font-semibold text-violet-700 dark:bg-violet-950/50 dark:text-violet-300">
              {stats.inConsult} {stats.inConsult === 1 ? 'room' : 'rooms'} active
            </span>
            <span>Avg ~{Math.round(doctors.reduce((s, d) => s + d.avgConsultMinutes, 0) / Math.max(1, doctors.length))}m consult</span>
          </div>
        </div>

        {/* Completed & No-shows */}
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs">
          <div className="flex items-start justify-between">
            <span className="text-sm font-medium text-[var(--text-secondary)]">
              Completed Visits
            </span>
            <button
              type="button"
              onClick={() => setAptFilter('completed')}
              aria-label="Filter completed visits"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-muted)]"
            >
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-3 text-4xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
            {stats.completed}
          </p>
          <div className="mt-3 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              On track
            </span>
            <span className="tabular-nums">{stats.noShowOrCancelled} no-show / cancelled</span>
          </div>
        </div>
      </section>

      {/* Main 12-Column Bento Workspace */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left & Center 8 Columns */}
        <div className="space-y-5 xl:col-span-8">
          {/* Doctor Availability & Delay Strip (inspired by Image 1 portrait card + Image 3 agent strip) */}
          <section
            aria-label="On-duty physicians"
            className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Doctor Availability Strip
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Live room status, daily capacity, and delay broadcasts
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenDelayDialog()}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300"
              >
                <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Announce Delay</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
              {doctors.map((doc) => {
                const pct = Math.min(100, Math.round((doc.bookedCountToday / Math.max(1, doc.maxDailyAppointments)) * 100));
                return (
                  <div
                    key={doc.id}
                    className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 transition hover:border-[var(--border-strong)]"
                  >
                    <div className="flex items-start gap-3">
                      <Avatar name={doc.name} src={doc.avatarUrl} size={48} className="rounded-2xl border border-[var(--border-subtle)]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                          {doc.name}
                        </p>
                        <p className="truncate text-xs text-[var(--text-secondary)]">
                          {doc.specialty} · {doc.room}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              doc.status === 'available'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                doc.status === 'available' ? 'bg-emerald-500' : 'bg-violet-500'
                              }`}
                            />
                            {doc.status === 'available' ? 'Available' : 'In Consult'}
                          </span>
                          {doc.delayMinutes > 0 && (
                            <button
                              type="button"
                              onClick={() => onOpenDelayDialog(doc.id)}
                              className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                            >
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                              +{doc.delayMinutes}m late
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3.5 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--text-muted)]">Today&apos;s load</span>
                        <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                          {doc.bookedCountToday}/{doc.maxDailyAppointments} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                        <div
                          className="h-full rounded-full bg-[var(--brand-primary)] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Two-up Visualization & Pastel Alerts Bento (inspired by Images 1, 2 & 3) */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
            {/* Capsule Bar Chart Card (Image 2 signature visual!) */}
            <section
              aria-label="Patient flow chart"
              className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs md:col-span-7"
            >
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    {chartMode === 'hourly' ? 'Hourly Patient Flow' : '7-Day Appointment Volume'}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    {chartMode === 'hourly'
                      ? 'Completed vs scheduled slots across today'
                      : 'Clinic attendance & low no-show trend'}
                  </p>
                </div>
                <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setChartMode('hourly')}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      chartMode === 'hourly'
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode('weekly')}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      chartMode === 'weekly'
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    7 Days
                  </button>
                </div>
              </div>

              {chartMode === 'hourly' ? (
                <div className="grid grid-cols-8 items-end gap-2.5 pt-4">
                  {HOURLY_FLOW_DATA.map((d) => {
                    const scheduledPct = Math.round((d.scheduled / d.capacity) * 100);
                    const completedPct = Math.round((d.completed / d.capacity) * 100);
                    const isHovered = hoveredBar === d.hour;
                    return (
                      <div
                        key={d.hour}
                        onMouseEnter={() => setHoveredBar(d.hour)}
                        onMouseLeave={() => setHoveredBar(null)}
                        className="relative flex flex-col items-center gap-2"
                      >
                        {isHovered && (
                          <div className="absolute -top-9 z-10 whitespace-nowrap rounded-xl bg-[var(--brand-deep)] px-2.5 py-1 text-[11px] font-semibold text-white shadow-md tabular-nums">
                            {d.completed}/{d.scheduled} done
                          </div>
                        )}
                        <div className="capsule-track-stripe relative flex h-36 w-full max-w-[38px] items-end overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                          <div
                            className="relative w-full rounded-full bg-teal-500/20 transition-all"
                            style={{ height: `${scheduledPct}%` }}
                          >
                            {completedPct > 0 && (
                              <div
                                className="absolute inset-x-0 bottom-0 rounded-full bg-gradient-to-t from-[#0f9d8a] to-[#2dd4bf]"
                                style={{ height: `${d.scheduled ? Math.round((d.completed / d.scheduled) * 100) : 0}%` }}
                              />
                            )}
                          </div>
                        </div>
                        <span className="text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
                          {d.hour}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-7 items-end gap-3 pt-4">
                  {SEVEN_DAY_TREND_DATA.map((d) => {
                    const pct = Math.round((d.total / weeklyMax) * 100);
                    return (
                      <div key={d.day} className="flex flex-col items-center gap-2">
                        <span className="text-[11px] font-bold tabular-nums text-[var(--text-secondary)]">
                          {d.total}
                        </span>
                        <div className="capsule-track-stripe flex h-32 w-full max-w-[40px] items-end overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                          <div
                            className="w-full rounded-full bg-gradient-to-t from-[#1b3b4b] to-[#0f9d8a]"
                            style={{ height: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                          {d.day}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)]">
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#0f9d8a]" />
                    Completed
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-teal-500/25" />
                    Scheduled
                  </span>
                </div>
                <span className="tabular-nums font-medium">{peakHour?.scheduled ? `Peak hour: ${peakHour.hour}` : 'No visits booked'}</span>
              </div>
            </section>

            {/* Semi-Circle Utilization Gauge + Pastel Summary Alerts (Image 2 gauge + Image 3 pastel tiles!) */}
            <section
              aria-label="Clinic utilization and operational alerts"
              className="flex flex-col justify-between rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs md:col-span-5"
            >
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Clinic Utilization &amp; Alerts
                </h2>
                <div className="mt-3 flex flex-col items-center">
                  <svg
                    viewBox="0 0 160 95"
                    className="h-28 w-44 overflow-visible"
                    role="img"
                    aria-label={`Clinic slot utilization is ${stats.utilizationPct} percent`}
                  >
                    <path
                      d="M 16 80 A 64 64 0 0 1 144 80"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="14"
                      strokeLinecap="round"
                      className="text-[var(--bg-muted)]"
                    />
                    <path
                      d="M 16 80 A 64 64 0 0 1 144 80"
                      fill="none"
                      stroke="#0f9d8a"
                      strokeWidth="14"
                      strokeLinecap="round"
                      strokeDasharray={gaugeCircumference}
                      strokeDashoffset={gaugeOffset}
                    />
                  </svg>
                  <div className="-mt-11 text-center">
                    <p className="text-3xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
                      {stats.utilizationPct}%
                    </p>
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">
                      Daily capacity booked
                    </p>
                  </div>
                </div>
              </div>

              {/* Pastel Summary Action Tiles (inspired by Image 3's "My Summary" bento cards) */}
              <div className="mt-5 grid grid-cols-1 gap-2">
                <div className="flex items-center justify-between rounded-2xl bg-[var(--accent-lime)] px-3.5 py-2.5 text-slate-900 dark:text-lime-100">
                  <div className="flex items-center gap-2.5">
                    <Clock className="h-4 w-4 shrink-0 text-lime-800 dark:text-lime-300" aria-hidden="true" />
                    <span className="text-xs font-semibold">Unconfirmed Slots</span>
                  </div>
                  <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white/80 px-2 text-xs font-bold tabular-nums text-slate-900">
                    {stats.unconfirmed}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-2xl bg-[var(--accent-mint)] px-3.5 py-2.5 text-slate-900 dark:text-teal-100">
                  <div className="flex items-center gap-2.5">
                    <FileWarning className="h-4 w-4 shrink-0 text-teal-800 dark:text-teal-300" aria-hidden="true" />
                    <span className="text-xs font-semibold">Pending Lab Reports</span>
                  </div>
                  <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white/80 px-2 text-xs font-bold tabular-nums text-slate-900">
                    {pendingRepCount}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-2xl bg-[var(--accent-rose)] px-3.5 py-2.5 text-slate-900 dark:text-rose-100">
                  <div className="flex items-center gap-2.5">
                    <MessageSquare className="h-4 w-4 shrink-0 text-rose-800 dark:text-rose-300" aria-hidden="true" />
                    <span className="text-xs font-semibold">Unread Patient Messages</span>
                  </div>
                  <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white/80 px-2 text-xs font-bold tabular-nums text-slate-900">
                    {unreadMsgCount}
                  </span>
                </div>
              </div>
            </section>
          </div>

          {/* Next Up Appointments Table */}
          <section
            aria-label="Next up appointments"
            className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Next Up Appointments
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Click any visit to inspect vitals, allergies, or update status
                </p>
              </div>
              <div className="flex flex-wrap gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1">
                {(
                  [
                    { key: 'next', label: 'Next Up' },
                    { key: 'waiting', label: 'Waiting' },
                    { key: 'completed', label: 'Completed' },
                    { key: 'all', label: 'All Today' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setAptFilter(tab.key)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      aptFilter === tab.key
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {displayedAppointments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-strong)] py-10 text-center">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  No appointments in this filter
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Create a new booking or register a walk-in patient.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                      <th scope="col" className="pb-2.5 pr-3">Time &amp; Token</th>
                      <th scope="col" className="pb-2.5 pr-3">Patient</th>
                      <th scope="col" className="pb-2.5 pr-3">Doctor</th>
                      <th scope="col" className="pb-2.5 pr-3">Source</th>
                      <th scope="col" className="pb-2.5 pr-3">Status</th>
                      <th scope="col" className="pb-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {displayedAppointments.map((apt) => (
                      <tr
                        key={apt.id}
                        className="group transition hover:bg-[var(--bg-canvas)]/70"
                      >
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <span className="block font-semibold tabular-nums text-[var(--text-primary)]">
                            {apt.startTime}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--text-muted)]">
                            {apt.tokenNo}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          <button
                            type="button"
                            onClick={() => onSelectAppointment(apt)}
                            className="text-left hover:underline"
                          >
                            <span className="block font-semibold text-[var(--text-primary)]">
                              {apt.patientName}{' '}
                              <span className="text-xs font-normal text-[var(--text-muted)]">
                                ({apt.patientAge}y)
                              </span>
                            </span>
                            <span className="block max-w-[200px] truncate text-xs text-[var(--text-muted)]">
                              {apt.reason}
                            </span>
                          </button>
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap text-xs font-medium text-[var(--text-secondary)]">
                          {apt.doctorName}
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                            {apt.source === 'app' && (
                              <Smartphone className="h-3 w-3 text-[var(--brand-primary)]" aria-hidden="true" />
                            )}
                            {SOURCE_META[apt.source].short}
                          </span>
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <StatusBadge status={apt.status} compact />
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          {apt.status === 'scheduled' || apt.status === 'confirmed' ? (
                            <button
                              type="button"
                              onClick={() => updateAppointmentStatus(apt.id, 'waiting')}
                              className="rounded-xl bg-[var(--brand-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--brand-primary)] transition hover:opacity-85"
                            >
                              Check in
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onSelectAppointment(apt)}
                              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                            >
                              <span>Inspect</span>
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Right Live Queue & Clinic Pulse Rail (4 Columns — inspired by Images 1 & 3) */}
        <aside aria-label="Live patient queue" className="space-y-5 xl:col-span-4">
          <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    Live Queue Board
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    LIVE
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Synced with patient &ldquo;I&apos;ve arrived&rdquo; taps
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenWaitingRoom}
                title="Open privacy-safe lobby TV display"
                className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
              >
                <Tv className="h-3.5 w-3.5" aria-hidden="true" />
                <span>TV</span>
              </button>
            </div>

            {/* Call Next + Filter Row */}
            <div className="mt-4 flex items-center justify-between gap-2">
              <div className="flex gap-1 rounded-full bg-[var(--bg-canvas)] p-1 border border-[var(--border-subtle)]">
                {(
                  [
                    { key: 'waiting', label: 'Waiting' },
                    { key: 'in_consultation', label: 'In Room' },
                    { key: 'all', label: 'All' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setQueueFilter(f.key)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      queueFilter === f.key
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => callNextPatient()}
                className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--brand-deep)] px-3 text-xs font-semibold text-white transition hover:opacity-90"
              >
                <Play className="h-3 w-3" aria-hidden="true" />
                <span>Call Next</span>
              </button>
            </div>

            {/* Queue Cards */}
            <div className="mt-4 space-y-2.5 max-h-[430px] overflow-y-auto pr-0.5">
              {displayedQueue.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border-strong)] py-8 text-center">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">
                    No patients in this queue state
                  </p>
                </div>
              ) : (
                displayedQueue.map((item) => {
                  const isCriticalWait = item.state === 'waiting' && item.waitMinutes >= 40;
                  const isAmberWait =
                    item.state === 'waiting' && item.waitMinutes >= 20 && item.waitMinutes < 40;

                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-3.5 transition ${
                        isCriticalWait
                          ? 'border-rose-200 bg-rose-50/60 dark:border-rose-900/60 dark:bg-rose-950/30'
                          : isAmberWait
                            ? 'border-amber-200 bg-amber-50/50 dark:border-amber-900/60 dark:bg-amber-950/25'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded-lg bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--brand-primary)] border border-[var(--border-subtle)]">
                            {item.tokenNo}
                          </span>
                          {item.priorityTag && (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                              {item.priorityTag}
                            </span>
                          )}
                        </div>
                        {item.state === 'waiting' ? (
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-bold tabular-nums ${
                              isCriticalWait
                                ? 'text-rose-700 dark:text-rose-300'
                                : isAmberWait
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            {isCriticalWait ? (
                              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : isAmberWait ? (
                              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {item.waitMinutes}m wait
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                            <Stethoscope className="h-3 w-3" aria-hidden="true" />
                            In {item.room}
                          </span>
                        )}
                      </div>

                      <div className="mt-2">
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          {item.patientName}{' '}
                          <span className="text-xs font-normal text-[var(--text-muted)]">
                            ({item.patientAge}y)
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                          {item.doctorName} · {item.reason}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          Arrived {item.arrivedAt} · Slot {item.appointmentTime}
                        </span>
                        {item.state === 'waiting' ? (
                          <button
                            type="button"
                            onClick={() => startQueueConsult(item.id)}
                            className="rounded-xl bg-[var(--brand-primary)] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
                          >
                            Start Consult
                          </button>
                        ) : item.state === 'in_consultation' ? (
                          <button
                            type="button"
                            onClick={() => completeQueueConsult(item.id)}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            Complete
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {permissions.canBill && <BillingTodayCard today={today} />}

          <RemindersDueCard />

          {/* Deep Slate-Teal Bottom Summary Card (inspired by Image 1 bottom-right & Image 2 dark tracker) */}
          <div className="rounded-3xl bg-gradient-to-br from-[#1b3b4b] via-[#193544] to-[#0f232e] p-5 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-teal-200/80">Live Clinic Telemetry</p>
                <p className="mt-0.5 text-lg font-bold">Morning Flow Health</p>
              </div>
              <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-bold text-emerald-300 tabular-nums">
                91% On-Time
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-white/10 p-3">
                <p className="text-[11px] text-slate-300">Avg Wait</p>
                <p className="mt-1 text-lg font-bold tabular-nums">16m</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3">
                <p className="text-[11px] text-slate-300">App Sync</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-teal-300">64%</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3">
                <p className="text-[11px] text-slate-300">Active</p>
                <p className="mt-1 text-lg font-bold tabular-nums">{stats.inConsult} rms</p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={simulateMobileArrival}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-2xl bg-teal-500 px-3 text-xs font-bold text-slate-950 transition hover:bg-teal-400"
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sim. Arrival</span>
              </button>
              <button
                type="button"
                onClick={onRegisterPatient}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-2xl bg-white/12 px-3 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>New Patient</span>
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

/** Front-desk money snapshot for today (canBill roles). */
function BillingTodayCard({ today }: { today: string }) {
  const { rows, unbilledAppointments, daySummary, money } = useBilling();
  const summary = daySummary(today);
  const readyToBill = unbilledAppointments.filter((a) => a.date === today).length;
  const outstanding = rows.reduce((sum, r) => sum + (r.invoice.lifecycle === 'issued' ? r.totals.balance : 0), 0);
  const overdue = rows.filter((r) => r.status === 'overdue').length;

  const tile =
    'group flex min-w-0 flex-col rounded-2xl bg-[var(--bg-canvas)] p-3 transition hover:bg-[var(--bg-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]';

  return (
    <section aria-labelledby="billing-today-title" className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 id="billing-today-title" className="text-base font-bold text-[var(--text-primary)]">
            Billing today
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {summary.closing ? 'Register closed for today' : `${summary.payments.length} payment${summary.payments.length === 1 ? '' : 's'} so far`}
          </p>
        </div>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand-primary)]">
          <Wallet className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2 min-[400px]:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
        <Link href="/billing?tab=payments" className={tile}>
          <span className="text-[11px] font-medium text-[var(--text-muted)]">Collected</span>
          <span className="mt-1 truncate text-lg font-bold text-[var(--text-primary)] tabular-nums">{money(summary.net)}</span>
        </Link>
        <Link href="/billing?tab=unbilled" className={tile}>
          <span className="text-[11px] font-medium text-[var(--text-muted)]">Ready to bill</span>
          <span className="mt-1 flex items-center gap-1.5 text-lg font-bold text-[var(--text-primary)] tabular-nums">
            {readyToBill}
            {readyToBill > 0 && <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />}
          </span>
        </Link>
        <Link href="/billing" className={tile}>
          <span className="text-[11px] font-medium text-[var(--text-muted)]">Outstanding</span>
          <span className="mt-1 truncate text-lg font-bold text-[var(--text-primary)] tabular-nums">{money(outstanding)}</span>
          {overdue > 0 && <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{overdue} overdue</span>}
        </Link>
      </div>
    </section>
  );
}
