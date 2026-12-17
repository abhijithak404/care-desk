/**
 * Pure scheduling helpers: doctor working windows, slot generation and
 * conflict detection. Used by the booking drawer, calendar drag & drop,
 * follow-up scheduler and the waitlist.
 */
import { Appointment, ClinicHoliday, Doctor } from '@/types/clinic';
import { addDaysISO, isPastDateTime, minutesToTime, timeToMinutes, weekdayOf } from '@/lib/dates';

/** Statuses that occupy a slot on the calendar. */
export const ACTIVE_STATUSES: Appointment['status'][] = [
  'scheduled',
  'confirmed',
  'checked_in',
  'waiting',
  'in_consultation',
  'completed',
];

export function isActiveAppointment(a: Pick<Appointment, 'status'>): boolean {
  return ACTIVE_STATUSES.includes(a.status);
}

export function findHoliday(date: string, holidays: ClinicHoliday[]): ClinicHoliday | undefined {
  return holidays.find((h) => h.date === date || (h.recurring && h.date.slice(5) === date.slice(5)));
}

export interface DoctorDayWindow {
  working: boolean;
  /** Why the doctor is not working (holiday, leave, day off). */
  reason?: string;
  start: number;
  end: number;
  breaks: [number, number][];
  /** True when an exception changed the normal hours. */
  modified?: boolean;
}

/** Working hours for one doctor on one date, honouring holidays and exceptions. */
export function getDoctorDayWindow(
  doctor: Doctor,
  date: string,
  holidays: ClinicHoliday[] = []
): DoctorDayWindow {
  const holiday = findHoliday(date, holidays);
  const exc = doctor.exceptions.find((e) => e.date === date);
  if (holiday && exc?.type !== 'extra') {
    return { working: false, reason: `Clinic closed · ${holiday.name}`, start: 0, end: 0, breaks: [] };
  }
  if (exc?.type === 'leave') {
    return { working: false, reason: `On leave · ${exc.reason}`, start: 0, end: 0, breaks: [] };
  }
  const rule = doctor.availability.find((a) => a.weekday === weekdayOf(date));
  if (!rule?.enabled && exc?.type !== 'extra') {
    return { working: false, reason: 'Not scheduled this day', start: 0, end: 0, breaks: [] };
  }
  const start = timeToMinutes(exc?.start ?? rule?.start ?? '09:00');
  const end = timeToMinutes(exc?.end ?? rule?.end ?? '17:00');
  const breaks: [number, number][] =
    rule?.breakStart && rule.breakEnd && !exc
      ? [[timeToMinutes(rule.breakStart), timeToMinutes(rule.breakEnd)]]
      : [];
  // An ad-hoc break today blocks its window too.
  if (doctor.adhocBreak && doctor.adhocBreak.date === date) {
    breaks.push([timeToMinutes(doctor.adhocBreak.start), timeToMinutes(doctor.adhocBreak.end)]);
  }
  return { working: true, start, end, breaks, modified: Boolean(exc) };
}

export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** First active appointment that overlaps the proposed time, if any. */
export function findConflict(
  appointments: Appointment[],
  proposal: { doctorId: string; date: string; startTime: string; durationMin: number; excludeId?: string }
): Appointment | undefined {
  const s = timeToMinutes(proposal.startTime);
  const e = s + proposal.durationMin;
  return appointments.find(
    (a) =>
      a.id !== proposal.excludeId &&
      a.doctorId === proposal.doctorId &&
      a.date === proposal.date &&
      isActiveAppointment(a) &&
      overlaps(s, e, timeToMinutes(a.startTime), timeToMinutes(a.startTime) + a.durationMin)
  );
}

/** Same patient already booked at an overlapping time with any doctor. */
export function findPatientConflict(
  appointments: Appointment[],
  proposal: { patientId: string; date: string; startTime: string; durationMin: number; excludeId?: string }
): Appointment | undefined {
  const s = timeToMinutes(proposal.startTime);
  const e = s + proposal.durationMin;
  return appointments.find(
    (a) =>
      a.id !== proposal.excludeId &&
      a.patientId === proposal.patientId &&
      a.date === proposal.date &&
      isActiveAppointment(a) &&
      a.status !== 'completed' &&
      overlaps(s, e, timeToMinutes(a.startTime), timeToMinutes(a.startTime) + a.durationMin)
  );
}

export type SlotStatus = 'free' | 'booked' | 'break' | 'past';

export interface Slot {
  time: string;
  status: SlotStatus;
  /** Patient name when booked */
  bookedBy?: string;
}

/** All slots for a doctor on a date, stepping by the doctor's slot length. */
export function getDoctorSlots(
  doctor: Doctor,
  date: string,
  options: {
    appointments: Appointment[];
    holidays?: ClinicHoliday[];
    durationMin?: number;
    excludeAppointmentId?: string;
  }
): { window: DoctorDayWindow; slots: Slot[] } {
  const window = getDoctorDayWindow(doctor, date, options.holidays);
  if (!window.working) return { window, slots: [] };
  const step = doctor.slotMinutes || 15;
  const duration = options.durationMin ?? step;
  const slots: Slot[] = [];
  for (let m = window.start; m + Math.min(duration, step) <= window.end; m += step) {
    const time = minutesToTime(m);
    if (window.breaks.some(([bs, be]) => overlaps(m, m + duration, bs, be))) {
      slots.push({ time, status: 'break' });
      continue;
    }
    if (isPastDateTime(date, time)) {
      slots.push({ time, status: 'past' });
      continue;
    }
    const conflict = findConflict(options.appointments, {
      doctorId: doctor.id,
      date,
      startTime: time,
      durationMin: duration,
      excludeId: options.excludeAppointmentId,
    });
    slots.push(conflict ? { time, status: 'booked', bookedBy: conflict.patientName } : { time, status: 'free' });
  }
  return { window, slots };
}

/** Earliest free slot for the doctor on or after `fromDate` (searches `days` days). */
export function findFirstFreeSlot(
  doctor: Doctor,
  fromDate: string,
  options: {
    appointments: Appointment[];
    holidays?: ClinicHoliday[];
    durationMin?: number;
    days?: number;
    preferAfter?: string;
  }
): { date: string; time: string } | null {
  const days = options.days ?? 14;
  for (let i = 0; i < days; i++) {
    const date = addDaysISO(fromDate, i);
    const { slots } = getDoctorSlots(doctor, date, options);
    const free = slots.find(
      (s) =>
        s.status === 'free' &&
        (!options.preferAfter || i > 0 || timeToMinutes(s.time) >= timeToMinutes(options.preferAfter))
    );
    if (free) return { date, time: free.time };
  }
  return null;
}

/** Booked minutes ÷ available minutes for a doctor on a date (0–1+). */
export function utilizationFor(
  doctor: Doctor,
  date: string,
  appointments: Appointment[],
  holidays: ClinicHoliday[] = []
): { availableMin: number; bookedMin: number } {
  const w = getDoctorDayWindow(doctor, date, holidays);
  if (!w.working) return { availableMin: 0, bookedMin: 0 };
  const breakMin = w.breaks.reduce((sum, [s, e]) => sum + (e - s), 0);
  const availableMin = Math.max(0, w.end - w.start - breakMin);
  const bookedMin = appointments
    .filter((a) => a.doctorId === doctor.id && a.date === date && isActiveAppointment(a))
    .reduce((sum, a) => sum + a.durationMin, 0);
  return { availableMin, bookedMin };
}
