/**
 * Pure analytics helpers. No React, no context: every function takes plain
 * data and returns plain numbers so the maths can be checked in isolation.
 *
 * Definitions used across the module (kept in one place on purpose):
 * - "Booked"            every appointment in range except `rescheduled` (the
 *                       replacement booking is counted instead), cancellations included.
 * - "Attended / due"    completed + no_show — visits whose outcome is known.
 * - No-show rate        no_show ÷ (completed + no_show).
 * - Cancellation rate   cancelled ÷ booked. Late cancellation rate: late ÷ booked.
 * - Avg wait / consult  mean of waitedMinutes / consultMinutes on completed visits.
 * - New patient         first-visit booking (not cancelled) in range, or
 *                       registered in range and seen in range.
 * - App booking share   source === 'app' ÷ booked.
 * - Revenue estimate    Σ appointment-type fee over completed visits.
 */
import type {
  Appointment,
  AppointmentTypeConfig,
  BookingSource,
  ClinicHoliday,
  ConsentType,
  ConsultationRecord,
  Doctor,
  Patient,
} from '@/types/clinic';
import { addDaysISO, diffDaysISO, formatDateMedium, parseISODate, startOfMonthISO, timeToMinutes, weekdayOf } from '@/lib/dates';
import { getDoctorSlots, utilizationFor } from '@/lib/scheduling';
import { formatMoneyShort } from '@/lib/billing';

/* ------------------------------------------------------------------ */
/* Ranges                                                              */
/* ------------------------------------------------------------------ */

export type RangePreset = 'last7' | 'last30' | 'month' | 'next7' | 'custom';

export interface DateRange {
  from: string;
  to: string;
}

export function presetRange(preset: Exclude<RangePreset, 'custom'>, today: string): DateRange {
  switch (preset) {
    case 'last7':
      return { from: addDaysISO(today, -6), to: today };
    case 'last30':
      return { from: addDaysISO(today, -29), to: today };
    case 'month':
      return { from: startOfMonthISO(today), to: today };
    case 'next7':
      return { from: addDaysISO(today, 1), to: addDaysISO(today, 7) };
  }
}

/** Number of calendar days in an inclusive range (≥ 1). */
export function rangeLength(r: DateRange): number {
  return Math.max(1, diffDaysISO(r.to, r.from) + 1);
}

/** The equal-length period immediately before `r`. */
export function previousRange(r: DateRange): DateRange {
  const len = rangeLength(r);
  return { from: addDaysISO(r.from, -len), to: addDaysISO(r.from, -1) };
}

export function datesInRange(r: DateRange): string[] {
  const out: string[] = [];
  const len = rangeLength(r);
  for (let i = 0; i < len && i < 400; i++) out.push(addDaysISO(r.from, i));
  return out;
}

export function inRange(date: string | undefined, r: DateRange): boolean {
  return !!date && date >= r.from && date <= r.to;
}

/* ------------------------------------------------------------------ */
/* Small numeric helpers                                               */
/* ------------------------------------------------------------------ */

export function ratio(num: number, den: number): number | null {
  return den > 0 ? num / den : null;
}

export function mean(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((s, v) => s + v, 0) / values.length;
}

/** Nearest-rank percentile (p in 0–100). */
export function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length));
  return sorted[Math.min(rank, sorted.length) - 1];
}

/** Relative change; null when there is no baseline. */
export function pctChange(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous === 0) return null;
  return (current - previous) / previous;
}

export function hourOf(time: string): number {
  return Math.floor(timeToMinutes(time) / 60);
}

export function countBy<T>(items: T[], key: (item: T) => string | undefined): Map<string, number> {
  const map = new Map<string, number>();
  for (const it of items) {
    const k = key(it);
    if (k === undefined) continue;
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  return map;
}

export function topN(map: Map<string, number>, n: number): { label: string; value: number }[] {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([label, value]) => ({ label, value }));
}

/* ------------------------------------------------------------------ */
/* Appointment predicates                                              */
/* ------------------------------------------------------------------ */

export const isBooked = (a: Appointment) => a.status !== 'rescheduled';
export const isCompleted = (a: Appointment) => a.status === 'completed';
export const isNoShow = (a: Appointment) => a.status === 'no_show';
export const isCancelled = (a: Appointment) => a.status === 'cancelled';
/** Occupies the doctor's time (not cancelled / rescheduled). */
export const isKept = (a: Appointment) => a.status !== 'cancelled' && a.status !== 'rescheduled';

/** Appointments in range for the given doctor (or all doctors). */
export function scopeAppointments(all: Appointment[], r: DateRange, doctorId: string | null): Appointment[] {
  return all.filter((a) => inRange(a.date, r) && (!doctorId || a.doctorId === doctorId));
}

/* ------------------------------------------------------------------ */
/* Core summary                                                        */
/* ------------------------------------------------------------------ */

export interface Summary {
  booked: number;
  kept: number;
  completed: number;
  noShows: number;
  cancelled: number;
  lateCancelled: number;
  noShowRate: number | null;
  cancelRate: number | null;
  lateCancelRate: number | null;
  avgWait: number | null;
  p90Wait: number | null;
  avgConsult: number | null;
  appShare: number | null;
  newPatients: number;
  uniquePatients: number;
  revenue: number;
}

export function feeByType(types: AppointmentTypeConfig[]): Map<string, number> {
  return new Map(types.map((t) => [String(t.name), t.fee]));
}

/** Patients counted as new in the range (see module header). */
export function newPatientIds(apts: Appointment[], patients: Patient[], r: DateRange): Set<string> {
  const ids = new Set<string>();
  const seen = new Set(apts.filter(isKept).map((a) => a.patientId));
  for (const a of apts) if (a.isFirstVisit && isKept(a)) ids.add(a.patientId);
  for (const p of patients) if (inRange(p.registeredAt, r) && seen.has(p.id)) ids.add(p.id);
  return ids;
}

export function summarize(
  apts: Appointment[],
  opts: { patients: Patient[]; range: DateRange; fees: Map<string, number> }
): Summary {
  const booked = apts.filter(isBooked);
  const completed = booked.filter(isCompleted);
  const noShows = booked.filter(isNoShow).length;
  const cancelled = booked.filter(isCancelled);
  const lateCancelled = cancelled.filter((a) => a.isLateCancellation).length;
  const waits = completed.map((a) => a.waitedMinutes).filter((v): v is number => typeof v === 'number');
  const consults = completed.map((a) => a.consultMinutes).filter((v): v is number => typeof v === 'number');
  const kept = booked.filter(isKept);
  return {
    booked: booked.length,
    kept: kept.length,
    completed: completed.length,
    noShows,
    cancelled: cancelled.length,
    lateCancelled,
    noShowRate: ratio(noShows, completed.length + noShows),
    cancelRate: ratio(cancelled.length, booked.length),
    lateCancelRate: ratio(lateCancelled, booked.length),
    avgWait: mean(waits),
    p90Wait: percentile(waits, 90),
    avgConsult: mean(consults),
    appShare: ratio(booked.filter((a) => a.source === 'app').length, booked.length),
    newPatients: newPatientIds(booked, opts.patients, opts.range).size,
    uniquePatients: new Set(kept.map((a) => a.patientId)).size,
    revenue: completed.reduce((s, a) => s + (opts.fees.get(a.type) ?? 0), 0),
  };
}

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */

export interface DailyRow {
  date: string;
  booked: number;
  completed: number;
  noShows: number;
  cancelled: number;
}

export function dailyCounts(apts: Appointment[], r: DateRange): DailyRow[] {
  const byDate = new Map<string, DailyRow>();
  for (const d of datesInRange(r)) byDate.set(d, { date: d, booked: 0, completed: 0, noShows: 0, cancelled: 0 });
  for (const a of apts) {
    const row = byDate.get(a.date);
    if (!row || !isBooked(a)) continue;
    row.booked++;
    if (isCompleted(a)) row.completed++;
    if (isNoShow(a)) row.noShows++;
    if (isCancelled(a)) row.cancelled++;
  }
  return [...byDate.values()];
}

/** Kept appointments per start hour, spanning the clinic day and any data outside it. */
export function hourlyCounts(apts: Appointment[], openHour = 9, closeHour = 18): { hour: number; count: number }[] {
  const kept = apts.filter(isKept);
  const hours = kept.map((a) => hourOf(a.startTime));
  const lo = Math.min(openHour, ...hours);
  const hi = Math.max(closeHour - 1, ...hours);
  const out: { hour: number; count: number }[] = [];
  for (let h = lo; h <= hi; h++) out.push({ hour: h, count: 0 });
  for (const h of hours) out[h - lo].count++;
  return out;
}

/* ------------------------------------------------------------------ */
/* Attendance                                                          */
/* ------------------------------------------------------------------ */

export interface AttendanceRow {
  key: string;
  label: string;
  booked: number;
  completed: number;
  noShows: number;
  cancelled: number;
  lateCancelled: number;
  noShowRate: number | null;
  cancelRate: number | null;
}

export function attendanceRow(key: string, label: string, apts: Appointment[]): AttendanceRow {
  const booked = apts.filter(isBooked);
  const completed = booked.filter(isCompleted).length;
  const noShows = booked.filter(isNoShow).length;
  const cancelled = booked.filter(isCancelled);
  return {
    key,
    label,
    booked: booked.length,
    completed,
    noShows,
    cancelled: cancelled.length,
    lateCancelled: cancelled.filter((a) => a.isLateCancellation).length,
    noShowRate: ratio(noShows, completed + noShows),
    cancelRate: ratio(cancelled.length, booked.length),
  };
}

export function groupAttendance(
  apts: Appointment[],
  keys: { key: string; label: string }[],
  keyOf: (a: Appointment) => string
): AttendanceRow[] {
  return keys.map((k) => attendanceRow(k.key, k.label, apts.filter((a) => keyOf(a) === k.key)));
}

export interface RepeatNoShow {
  patient: Patient;
  inRange: number;
  lastNoShow?: string;
}

export function repeatNoShows(
  patients: Patient[],
  allApts: Appointment[],
  r: DateRange,
  threshold: number,
  doctorId: string | null
): RepeatNoShow[] {
  const mine = doctorId ? allApts.filter((a) => a.doctorId === doctorId) : allApts;
  const patientIds = doctorId ? new Set(mine.map((a) => a.patientId)) : null;
  return patients
    .filter((p) => p.noShowCount >= threshold && (!patientIds || patientIds.has(p.id)))
    .map((p) => {
      const ns = mine.filter((a) => a.patientId === p.id && isNoShow(a));
      return {
        patient: p,
        inRange: ns.filter((a) => inRange(a.date, r)).length,
        lastNoShow: ns.map((a) => a.date).sort().at(-1),
      };
    })
    .sort((a, b) => b.patient.noShowCount - a.patient.noShowCount || b.inRange - a.inRange);
}

/* ------------------------------------------------------------------ */
/* Wait times                                                          */
/* ------------------------------------------------------------------ */

export interface WaitStat {
  key: string;
  label: string;
  visits: number;
  avg: number | null;
  p90: number | null;
  avgConsult: number | null;
}

function waitsOf(apts: Appointment[]): number[] {
  return apts.filter(isCompleted).map((a) => a.waitedMinutes).filter((v): v is number => typeof v === 'number');
}

export function waitStat(key: string, label: string, apts: Appointment[]): WaitStat {
  const w = waitsOf(apts);
  const c = apts.filter(isCompleted).map((a) => a.consultMinutes).filter((v): v is number => typeof v === 'number');
  return { key, label, visits: w.length, avg: mean(w), p90: percentile(w, 90), avgConsult: mean(c) };
}

export function waitByHour(apts: Appointment[]): WaitStat[] {
  const hours = [...new Set(apts.filter(isCompleted).filter((a) => a.waitedMinutes !== undefined).map((a) => hourOf(a.startTime)))].sort(
    (a, b) => a - b
  );
  return hours.map((h) => waitStat(String(h), hourLabel(h), apts.filter((a) => hourOf(a.startTime) === h)));
}

export type WaitTone = 'good' | 'warning' | 'critical';

export interface WaitBucket {
  label: string;
  lo: number;
  hi: number | null;
  count: number;
  share: number | null;
  tone: WaitTone;
}

/** Fixed buckets 0–10, 10–20, 20–40, 40+, toned against the clinic's amber / red thresholds. */
export function waitBuckets(apts: Appointment[], amberMin: number, redMin: number): WaitBucket[] {
  const w = waitsOf(apts);
  const edges: [number, number | null][] = [
    [0, 10],
    [10, 20],
    [20, 40],
    [40, null],
  ];
  return edges.map(([lo, hi]) => {
    const count = w.filter((v) => v >= lo && (hi === null || v < hi)).length;
    // Any part of the bucket at/over the amber threshold → warning; fully past red → critical.
    const tone: WaitTone = lo >= redMin ? 'critical' : hi === null || hi > amberMin ? 'warning' : 'good';
    return { label: hi === null ? `${lo}+ min` : `${lo}–${hi} min`, lo, hi, count, share: ratio(count, w.length), tone };
  });
}

/* ------------------------------------------------------------------ */
/* Utilization                                                         */
/* ------------------------------------------------------------------ */

export interface UtilRow {
  doctorId: string;
  label: string;
  availableMin: number;
  bookedMin: number;
  utilization: number | null;
}

export function utilizationByDoctor(doctors: Doctor[], allApts: Appointment[], r: DateRange, holidays: ClinicHoliday[]): UtilRow[] {
  const dates = datesInRange(r);
  return doctors.map((d) => {
    const apts = allApts.filter((a) => a.doctorId === d.id && inRange(a.date, r));
    let availableMin = 0;
    let bookedMin = 0;
    for (const date of dates) {
      const u = utilizationFor(d, date, apts, holidays);
      availableMin += u.availableMin;
      bookedMin += u.bookedMin;
    }
    return { doctorId: d.id, label: d.name, availableMin, bookedMin, utilization: ratio(bookedMin, availableMin) };
  });
}

/** weekday (0–6) × hour grid of kept bookings. */
export function bookingHeatmap(apts: Appointment[]): { weekday: number; hour: number; count: number }[] {
  const map = new Map<string, number>();
  for (const a of apts.filter(isKept)) {
    const k = `${weekdayOf(a.date)}-${hourOf(a.startTime)}`;
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  return [...map.entries()].map(([k, count]) => {
    const [weekday, hour] = k.split('-').map(Number);
    return { weekday, hour, count };
  });
}

export interface CapacityDay {
  date: string;
  perDoctor: { doctorId: string; label: string; free: number; total: number; working: boolean }[];
  free: number;
}

/** Free slots per doctor for the next `days` days starting today (past slots today excluded). */
export function openCapacity(
  doctors: Doctor[],
  allApts: Appointment[],
  today: string,
  holidays: ClinicHoliday[],
  days = 7
): CapacityDay[] {
  const out: CapacityDay[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDaysISO(today, i);
    const perDoctor = doctors.map((d) => {
      const { window, slots } = getDoctorSlots(d, date, { appointments: allApts, holidays });
      return {
        doctorId: d.id,
        label: d.name,
        free: slots.filter((s) => s.status === 'free').length,
        total: slots.filter((s) => s.status !== 'break').length,
        working: window.working,
      };
    });
    out.push({ date, perDoctor, free: perDoctor.reduce((s, p) => s + p.free, 0) });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Patients                                                            */
/* ------------------------------------------------------------------ */

export const AGE_GROUPS: { label: string; lo: number; hi: number }[] = [
  { label: '0–17', lo: 0, hi: 17 },
  { label: '18–39', lo: 18, hi: 39 },
  { label: '40–64', lo: 40, hi: 64 },
  { label: '65+', lo: 65, hi: 200 },
];

export interface PatientMix {
  seen: Patient[];
  newCount: number;
  returningCount: number;
  repeatVisitRate: number | null;
  ageGroups: { label: string; value: number }[];
  sex: { label: string; value: number }[];
  chronic: { label: string; value: number }[];
  reasons: { label: string; value: number }[];
}

export function patientMix(apts: Appointment[], patients: Patient[], r: DateRange): PatientMix {
  const kept = apts.filter(isKept);
  const visitsByPatient = countBy(kept, (a) => a.patientId);
  const byId = new Map(patients.map((p) => [p.id, p]));
  const seen = [...visitsByPatient.keys()].map((id) => byId.get(id)).filter((p): p is Patient => !!p);
  const newIds = newPatientIds(apts, patients, r);
  const newCount = seen.filter((p) => newIds.has(p.id)).length;
  const repeat = [...visitsByPatient.values()].filter((n) => n >= 2).length;
  const chronic = new Map<string, number>();
  for (const p of seen) for (const c of p.chronicConditions) chronic.set(c, (chronic.get(c) ?? 0) + 1);
  return {
    seen,
    newCount,
    returningCount: seen.length - newCount,
    repeatVisitRate: ratio(repeat, visitsByPatient.size),
    ageGroups: AGE_GROUPS.map((g) => ({ label: g.label, value: seen.filter((p) => p.age >= g.lo && p.age <= g.hi).length })),
    sex: (['Female', 'Male', 'Other'] as const).map((s) => ({ label: s, value: seen.filter((p) => p.sex === s).length })),
    chronic: topN(chronic, 8),
    reasons: topN(countBy(kept, (a) => a.reason), 8),
  };
}

export function topDiagnoses(consultations: ConsultationRecord[], aptById: Map<string, Appointment>, r: DateRange, doctorId: string | null, n = 8) {
  const map = new Map<string, number>();
  for (const c of consultations) {
    if (doctorId && c.doctorId !== doctorId) continue;
    const date = c.finalizedDate ?? aptById.get(c.appointmentId)?.date;
    if (!inRange(date, r)) continue;
    for (const d of c.diagnoses) if (d.trim()) map.set(d, (map.get(d) ?? 0) + 1);
  }
  return topN(map, n);
}

/* ------------------------------------------------------------------ */
/* Mobile adoption                                                     */
/* ------------------------------------------------------------------ */

export const SOURCES: BookingSource[] = ['app', 'web', 'phone', 'walkin'];

export interface SourceBucket {
  key: string;
  label: string;
  counts: Record<BookingSource, number>;
  total: number;
}

/** Booking source mix per day, or per 7-day block when the range is longer than 31 days. */
export function sourceMixOverTime(apts: Appointment[], r: DateRange, labelFor: (from: string, to: string) => string): SourceBucket[] {
  const dates = datesInRange(r);
  const step = dates.length > 31 ? 7 : 1;
  const out: SourceBucket[] = [];
  for (let i = 0; i < dates.length; i += step) {
    const from = dates[i];
    const to = dates[Math.min(i + step, dates.length) - 1];
    const slice = apts.filter((a) => isBooked(a) && a.date >= from && a.date <= to);
    const counts = { app: 0, web: 0, phone: 0, walkin: 0 } as Record<BookingSource, number>;
    for (const a of slice) counts[a.source]++;
    out.push({ key: from, label: labelFor(from, to), counts, total: slice.length });
  }
  return out;
}

/** Latest consent record per type decides coverage. */
export function hasConsent(p: Patient, type: ConsentType): boolean {
  const recs = p.consents.filter((c) => c.type === type);
  if (!recs.length) return false;
  return [...recs].sort((a, b) => a.at.localeCompare(b.at)).at(-1)!.granted;
}

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

export function hourLabel(h: number): string {
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${suffix}`;
}

export function fmtPct(v: number | null, digits = 1): string {
  if (v === null || !Number.isFinite(v)) return '—';
  const pct = v * 100;
  return `${pct.toFixed(pct !== 0 && Math.abs(pct) < 10 ? digits : 0)}%`;
}

export function fmtMin(v: number | null): string {
  return v === null ? '—' : `${Math.round(v)} min`;
}

export function fmtInt(v: number): string {
  return v.toLocaleString('en-IN');
}

export function fmtMoney(v: number): string {
  return formatMoneyShort(v);
}

export function fmtHours(min: number): string {
  const h = min / 60;
  return `${h >= 10 ? Math.round(h) : h.toFixed(1)} h`;
}

export function dayLabel(iso: string): string {
  return parseISODate(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function rangeText(r: DateRange): string {
  if (r.from === r.to) return formatDateMedium(r.from);
  const sameYear = r.from.slice(0, 4) === r.to.slice(0, 4);
  return `${sameYear ? dayLabel(r.from) : formatDateMedium(r.from)} – ${formatDateMedium(r.to)}`;
}

export function shortDoctorName(name: string): string {
  const parts = name.replace(/^Dr\.?\s+/i, '').trim().split(/\s+/);
  return parts.length > 1 ? `Dr. ${parts[parts.length - 1]}` : name;
}
