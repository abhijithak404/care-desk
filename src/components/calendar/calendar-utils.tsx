'use client';

/**
 * Shared constants and helpers for the calendar views (day, week, month).
 */
import React from 'react';
import {
  CalendarSync,
  Check,
  CheckCircle2,
  Clock,
  Footprints,
  Globe,
  Hourglass,
  Phone,
  Smartphone,
  Stethoscope,
  UserX,
  XCircle,
} from 'lucide-react';
import { Appointment, AppointmentStatus, AppointmentTypeConfig, BookingSource, ClinicHoliday, Doctor } from '@/types/clinic';
import { STATUS_META } from '@/lib/permissions';
import { getDoctorDayWindow, isActiveAppointment } from '@/lib/scheduling';
import { timeToMinutes } from '@/lib/dates';

export type CalendarView = 'day' | 'week' | 'month';

/** Height of one minute in the time grid, in px (15-min row = 30px). */
export const PX_PER_MIN = 2;
export const ROW_MIN = 15;
export const DROP_SNAP_MIN = 15;
export const RESIZE_SNAP_MIN = 5;
export const MIN_DURATION = 5;

export const DEFAULT_GRID_START = 8 * 60;
export const DEFAULT_GRID_END = 19 * 60;

/** Statuses a user may drag / resize on the calendar. */
export const MOVABLE_STATUSES: AppointmentStatus[] = ['scheduled', 'confirmed', 'checked_in', 'waiting'];

/** Appointments shown as blocks on the calendar (active ones + no-shows, faded). */
export function isCalendarVisible(a: Appointment): boolean {
  return isActiveAppointment(a) || a.status === 'no_show';
}

export function isMovable(a: Appointment, today: string, canCreate: boolean): boolean {
  return canCreate && MOVABLE_STATUSES.includes(a.status) && a.date >= today;
}

const FALLBACK_TYPE_COLOR = '#64748b';

export function typeColorFor(type: string, types: AppointmentTypeConfig[]): string {
  return types.find((t) => t.name === type)?.color ?? FALLBACK_TYPE_COLOR;
}

/** Tinted block background that works on both light and dark surfaces. */
export function tintFor(color: string, amount = 16): string {
  return `color-mix(in srgb, ${color} ${amount}%, var(--bg-surface))`;
}

export const HATCH_STYLE: React.CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(135deg, color-mix(in srgb, var(--border-strong) 55%, transparent) 0 1px, transparent 1px 8px)',
  backgroundColor: 'color-mix(in srgb, var(--bg-muted) 70%, transparent)',
};

const STATUS_ICONS = {
  clock: Clock,
  'check-circle': CheckCircle2,
  hourglass: Hourglass,
  stethoscope: Stethoscope,
  check: Check,
  'user-x': UserX,
  'x-circle': XCircle,
  'calendar-sync': CalendarSync,
};

export function StatusIcon({ status, className }: { status: AppointmentStatus; className?: string }) {
  const meta = STATUS_META[status];
  const Icon = STATUS_ICONS[meta.iconName];
  return <Icon className={className ?? `h-3 w-3 shrink-0 ${meta.textClass}`} aria-hidden="true" />;
}

const SOURCE_ICONS: Record<BookingSource, typeof Smartphone> = {
  app: Smartphone,
  walkin: Footprints,
  phone: Phone,
  web: Globe,
};

export function SourceIcon({ source, className = 'h-3 w-3 shrink-0' }: { source: BookingSource; className?: string }) {
  const Icon = SOURCE_ICONS[source];
  return <Icon className={className} aria-hidden="true" />;
}

export function endMinutesOf(a: Pick<Appointment, 'startTime' | 'durationMin'>): number {
  return timeToMinutes(a.startTime) + a.durationMin;
}

export interface LaidOutAppointment {
  appointment: Appointment;
  lane: number;
  lanes: number;
}

/** Side-by-side lanes for overlapping appointments (overbooking). */
export function layoutLanes(items: Appointment[]): LaidOutAppointment[] {
  const sorted = [...items].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime) || b.durationMin - a.durationMin);
  const result: LaidOutAppointment[] = [];
  let cluster: LaidOutAppointment[] = [];
  let clusterEnd = -1;
  let laneEnds: number[] = [];

  const flush = () => {
    const lanes = Math.max(1, laneEnds.length);
    cluster.forEach((c) => result.push({ ...c, lanes }));
    cluster = [];
    laneEnds = [];
  };

  for (const a of sorted) {
    const start = timeToMinutes(a.startTime);
    const end = start + a.durationMin;
    if (start >= clusterEnd && cluster.length) flush();
    let lane = laneEnds.findIndex((e) => e <= start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(end);
    } else {
      laneEnds[lane] = end;
    }
    cluster.push({ appointment: a, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, end);
  }
  if (cluster.length) flush();
  return result;
}

export function isISODate(value: string | null | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)));
}

/** Short hour label for dense grids, e.g. "9 AM". */
export function hourLabel(min: number): string {
  const h = Math.floor(min / 60);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${suffix}`;
}

/** Visible minute range for a set of doctor/date columns (at least 08:00–19:00). */
export function gridRangeFor(
  columns: { doctor: Doctor; date: string }[],
  appointments: Appointment[],
  holidays: ClinicHoliday[]
): { startMin: number; endMin: number } {
  let start = DEFAULT_GRID_START;
  let end = DEFAULT_GRID_END;
  columns.forEach(({ doctor, date }) => {
    const w = getDoctorDayWindow(doctor, date, holidays);
    if (w.working) {
      start = Math.min(start, w.start);
      end = Math.max(end, w.end);
    }
  });
  appointments.forEach((a) => {
    if (!columns.some((c) => c.doctor.id === a.doctorId && c.date === a.date)) return;
    start = Math.min(start, timeToMinutes(a.startTime));
    end = Math.max(end, timeToMinutes(a.startTime) + a.durationMin);
  });
  return { startMin: Math.max(0, Math.floor(start / 60) * 60), endMin: Math.min(24 * 60, Math.ceil(end / 60) * 60) };
}
