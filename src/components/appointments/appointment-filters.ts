import { Appointment, AppointmentStatus, BookingSource } from '@/types/clinic';
import { addDaysISO, timeToMinutes } from '@/lib/dates';

export type RangePreset = 'today' | 'tomorrow' | 'next7' | 'past7' | 'all' | 'custom';

export interface AppointmentFilters {
  preset: RangePreset;
  from: string;
  to: string;
  doctorId: string;
  statuses: AppointmentStatus[];
  source: BookingSource | 'all';
  type: string;
  search: string;
}

export type SortKey = 'datetime' | 'patient' | 'doctor' | 'status';
export interface SortState {
  key: SortKey;
  dir: 'asc' | 'desc';
}

export const PAGE_SIZE = 25;

export const RANGE_PRESETS: { value: RangePreset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'tomorrow', label: 'Tomorrow' },
  { value: 'next7', label: 'Next 7 days' },
  { value: 'past7', label: 'Past 7 days' },
  { value: 'all', label: 'All dates' },
  { value: 'custom', label: 'Custom' },
];

export const FILTER_STATUSES: AppointmentStatus[] = [
  'scheduled',
  'confirmed',
  'checked_in',
  'waiting',
  'in_consultation',
  'completed',
  'no_show',
  'cancelled',
  'rescheduled',
];

export function defaultFilters(today: string, doctorId = 'all'): AppointmentFilters {
  return {
    preset: 'today',
    from: today,
    to: addDaysISO(today, 6),
    doctorId,
    statuses: [],
    source: 'all',
    type: 'all',
    search: '',
  };
}

/** Inclusive [from, to] range for the filters, or null for all dates. */
export function rangeFor(f: AppointmentFilters, today: string): [string, string] | null {
  switch (f.preset) {
    case 'today':
      return [today, today];
    case 'tomorrow':
      return [addDaysISO(today, 1), addDaysISO(today, 1)];
    case 'next7':
      return [today, addDaysISO(today, 6)];
    case 'past7':
      return [addDaysISO(today, -7), addDaysISO(today, -1)];
    case 'custom': {
      const from = f.from || '0000-01-01';
      const to = f.to || '9999-12-31';
      return from <= to ? [from, to] : [to, from];
    }
    default:
      return null;
  }
}

export function applyFilters(list: Appointment[], f: AppointmentFilters, today: string): Appointment[] {
  const range = rangeFor(f, today);
  const q = f.search.trim().toLowerCase();
  const digits = q.replace(/\D/g, '');
  return list.filter((a) => {
    if (range && (a.date < range[0] || a.date > range[1])) return false;
    if (f.doctorId !== 'all' && a.doctorId !== f.doctorId) return false;
    if (f.statuses.length && !f.statuses.includes(a.status)) return false;
    if (f.source !== 'all' && a.source !== f.source) return false;
    if (f.type !== 'all' && a.type !== f.type) return false;
    if (q) {
      const hit =
        a.patientName.toLowerCase().includes(q) ||
        a.tokenNo.toLowerCase().includes(q) ||
        (digits.length >= 3 && a.patientPhone.replace(/\D/g, '').includes(digits));
      if (!hit) return false;
    }
    return true;
  });
}

const STATUS_RANK: Record<AppointmentStatus, number> = Object.fromEntries(
  FILTER_STATUSES.map((s, i) => [s, i])
) as Record<AppointmentStatus, number>;

export function sortAppointments(list: Appointment[], sort: SortState): Appointment[] {
  const dir = sort.dir === 'asc' ? 1 : -1;
  const byTime = (a: Appointment, b: Appointment) =>
    a.date.localeCompare(b.date) || timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
  return [...list].sort((a, b) => {
    let cmp = 0;
    if (sort.key === 'patient') cmp = a.patientName.localeCompare(b.patientName);
    else if (sort.key === 'doctor') cmp = a.doctorName.localeCompare(b.doctorName);
    else if (sort.key === 'status') cmp = STATUS_RANK[a.status] - STATUS_RANK[b.status];
    return (cmp || byTime(a, b)) * dir;
  });
}

export function hasActiveFilters(f: AppointmentFilters, base: AppointmentFilters): boolean {
  return (
    f.statuses.length > 0 ||
    f.source !== 'all' ||
    f.type !== 'all' ||
    f.search.trim() !== '' ||
    f.doctorId !== base.doctorId
  );
}
