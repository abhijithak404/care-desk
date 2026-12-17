import { Appointment, Doctor, WeeklyAvailability } from '@/types/clinic';
import { isActiveAppointment } from '@/lib/scheduling';

export const COMMON_SPECIALTIES = [
  'General Medicine',
  'Family Medicine',
  'Internal Medicine',
  'Pediatrics',
  'Cardiology',
  'Dermatology',
  'Orthopedics',
  'Gynecology',
  'ENT',
  'Ophthalmology',
  'Psychiatry',
  'Endocrinology',
  'Neurology',
  'Pulmonology',
  'Gastroenterology',
  'Physiotherapy',
];

export const COMMON_LANGUAGES = ['English', 'Spanish', 'French', 'Hindi', 'Mandarin', 'Arabic', 'Portuguese', 'Tagalog'];

export const SLOT_LENGTHS = [10, 15, 20, 30];

export const LIVE_STATUS_META: Record<Doctor['status'], { label: string; dot: string; text: string }> = {
  available: { label: 'Available', dot: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-300' },
  in_consult: { label: 'In consult', dot: 'bg-violet-500', text: 'text-violet-700 dark:text-violet-300' },
  on_break: { label: 'On break', dot: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-300' },
  off_duty: { label: 'Off duty', dot: 'bg-slate-400', text: 'text-[var(--text-secondary)]' },
};

/** Seven rows (Sun … Sat) — always returns a complete, ordered week. */
export function normalizeWeek(rows: WeeklyAvailability[]): WeeklyAvailability[] {
  return [0, 1, 2, 3, 4, 5, 6].map(
    (weekday) => rows.find((r) => r.weekday === weekday) ?? { weekday, enabled: false, start: '09:00', end: '17:00' }
  );
}

export const AVAILABILITY_PRESETS: { id: string; label: string; build: () => WeeklyAvailability[] }[] = [
  {
    id: 'weekdays',
    label: 'Mon–Fri 9–5 with lunch',
    build: () =>
      [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
        weekday,
        enabled: weekday >= 1 && weekday <= 5,
        start: '09:00',
        end: '17:00',
        breakStart: '13:00',
        breakEnd: '14:00',
      })),
  },
  {
    id: 'mornings',
    label: 'Mornings only',
    build: () =>
      [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
        weekday,
        enabled: weekday >= 1 && weekday <= 6,
        start: '08:30',
        end: '12:30',
      })),
  },
];

export function defaultWeek(): WeeklyAvailability[] {
  return AVAILABILITY_PRESETS[0].build();
}

/** Per-weekday error messages for an availability draft. */
export function validateAvailability(rows: WeeklyAvailability[]): { days: Record<number, string>; general?: string } {
  const days: Record<number, string> = {};
  rows.forEach((r) => {
    if (!r.enabled) return;
    if (!r.start || !r.end || r.start >= r.end) {
      days[r.weekday] = 'End time must be after the start time.';
      return;
    }
    const hasBreak = Boolean(r.breakStart || r.breakEnd);
    if (hasBreak) {
      if (!r.breakStart || !r.breakEnd || r.breakStart >= r.breakEnd) {
        days[r.weekday] = 'Break end must be after break start.';
      } else if (r.breakStart <= r.start || r.breakEnd >= r.end) {
        days[r.weekday] = 'Break must fall inside working hours.';
      }
    }
  });
  const general = rows.some((r) => r.enabled) ? undefined : 'Turn on at least one working day.';
  return { days, general };
}

export function weeklyHours(rows: WeeklyAvailability[]): number {
  const toMin = (t?: string) => {
    if (!t) return 0;
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };
  const total = rows
    .filter((r) => r.enabled)
    .reduce((sum, r) => {
      const brk = r.breakStart && r.breakEnd ? Math.max(0, toMin(r.breakEnd) - toMin(r.breakStart)) : 0;
      return sum + Math.max(0, toMin(r.end) - toMin(r.start) - brk);
    }, 0);
  return Math.round((total / 60) * 10) / 10;
}

export function bookedToday(doctorId: string, todayAppointments: Appointment[]): number {
  return todayAppointments.filter((a) => a.doctorId === doctorId && isActiveAppointment(a)).length;
}

export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

/** Reads a jpg/png file as a data URL, rejecting anything larger than 2 MB. */
export function readPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      reject(new Error('Use a JPG or PNG image.'));
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      reject(new Error('Photo must be 2 MB or smaller.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read this file. Try another photo.'));
    reader.readAsDataURL(file);
  });
}

export function withDrPrefix(name: string): string {
  const n = name.trim();
  if (!n) return '';
  return /^dr\.?\s/i.test(n) ? n : `Dr. ${n}`;
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function absoluteLink(path: string): string {
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path}`;
}
