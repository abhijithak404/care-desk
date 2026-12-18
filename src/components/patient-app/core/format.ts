import type { Doctor, FrequencyCode, PrescriptionItem } from '@/types/clinic';
import { addDaysISO, diffDaysISO, formatDateMedium, formatTime12, parseISODate, timeToMinutes, WEEKDAY_SHORT } from '@/lib/dates';
import { TODAY } from '@/lib/seed';

/** Synthetic stock portraits for the demo doctors (initials are the fallback). */
export const DOCTOR_PHOTOS: Record<string, string> = {
  'doc-1': '/images/doctor-elena.jpg',
  'doc-2': '/images/doctor-marcus.jpg',
  'doc-3': '/images/doctor-priya.jpg',
};
export const doctorPhoto = (d?: Pick<Doctor, 'id' | 'avatarUrl'> | null) => (d ? d.avatarUrl || DOCTOR_PHOTOS[d.id] || '' : '');

export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export const firstName = (full: string) => full.replace(/^(Dr\.?|Mr\.?|Mrs\.?|Ms\.?)\s+/i, '').split(/\s+/)[0] ?? full;

export const initialsOf = (name: string) =>
  name
    .replace(/^(Dr\.?)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

/** "Today", "Tomorrow", "Yesterday", or "Fri, 18 Dec". */
export function dayLabel(iso: string, today = TODAY): string {
  const d = diffDaysISO(iso, today);
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d === -1) return 'Yesterday';
  const date = parseISODate(iso);
  return `${WEEKDAY_SHORT[date.getDay()]}, ${date.getDate()} ${date.toLocaleString('en-IN', { month: 'short' })}`;
}

export const dateTimeLabel = (date: string, time: string) => `${dayLabel(date)} · ${formatTime12(time)}`;
export const longDate = (iso: string) => formatDateMedium(iso);
export const time12 = formatTime12;

/** Morning < 12:00 ≤ Afternoon < 17:00 ≤ Evening */
export function dayPart(time: string): 'Morning' | 'Afternoon' | 'Evening' {
  const m = timeToMinutes(time);
  return m < 720 ? 'Morning' : m < 1020 ? 'Afternoon' : 'Evening';
}

/** "In 2 h 10 min", "In 25 min", "Now", "3 days away". */
export function countdown(minutes: number): string {
  if (minutes <= 0) return 'Now';
  if (minutes < 60) return `In ${minutes} min`;
  if (minutes < 60 * 24) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `In ${h} h${m ? ` ${m} min` : ''}`;
  }
  const days = Math.round(minutes / (60 * 24));
  return days === 1 ? 'Tomorrow' : `In ${days} days`;
}

export function greeting(hhmm: string): string {
  const m = timeToMinutes(hhmm);
  if (m < 12 * 60) return 'Good morning';
  if (m < 17 * 60) return 'Good afternoon';
  return 'Good evening';
}

const FREQ_TEXT: Record<FrequencyCode, string> = {
  OD: 'once a day',
  BD: 'twice a day',
  TDS: 'three times a day',
  QID: 'four times a day',
  HS: 'at bedtime',
  SOS: 'only when needed',
  STAT: 'once, right away',
  WEEKLY: 'once a week',
};
export const frequencyText = (f: FrequencyCode) => FREQ_TEXT[f];

const NUM_WORD: Record<string, string> = { '1': 'one', '2': 'two', '3': 'three', '½': 'half a', '0.5': 'half a' };
function doseText(item: PrescriptionItem): string {
  const n = NUM_WORD[item.dose] ?? item.dose;
  switch (item.form) {
    case 'Tablet':
      return `${n} tablet${item.dose === '1' || n.startsWith('half') ? '' : 's'}`;
    case 'Capsule':
      return `${n} capsule${item.dose === '1' ? '' : 's'}`;
    case 'Syrup':
    case 'Suspension':
      return `${item.dose} ml`;
    case 'Inhaler':
    case 'Spray':
      return `${n} puff${item.dose === '1' ? '' : 's'}`;
    case 'Drops':
      return `${n} drop${item.dose === '1' ? '' : 's'}`;
    case 'Ointment':
    case 'Cream':
      return 'a thin layer';
    case 'Sachet':
      return `${n} sachet`;
    default:
      return item.dose;
  }
}

/** Plain-language instruction: "Take one tablet after food, twice a day, for 5 days." */
export function plainInstruction(item: PrescriptionItem): string {
  const verb = item.form === 'Ointment' || item.form === 'Cream' ? 'Apply' : item.form === 'Inhaler' || item.form === 'Spray' ? 'Use' : 'Take';
  const timing = item.timing === 'Any time' ? '' : ` ${item.timing.toLowerCase()}`;
  const dur = item.frequency === 'STAT' ? '' : item.durationDays ? `, for ${item.durationDays} day${item.durationDays === 1 ? '' : 's'}` : '';
  return `${verb} ${doseText(item)}${timing}, ${frequencyText(item.frequency)}${dur}.`;
}

export interface MealTimes {
  wake: string;
  breakfast: string;
  lunch: string;
  dinner: string;
  sleep: string;
}

/** Suggested reminder times for a frequency, built from the patient's meal and sleep times. */
export function suggestTimes(item: Pick<PrescriptionItem, 'frequency' | 'timing'>, meals: MealTimes): string[] {
  const shift = (t: string, min: number) => {
    const m = Math.max(0, Math.min(23 * 60 + 59, timeToMinutes(t) + min));
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  };
  const near = (meal: string) =>
    item.timing === 'Before food' || item.timing === 'Empty stomach' ? shift(meal, -30) : item.timing === 'After food' ? shift(meal, 15) : meal;
  switch (item.frequency) {
    case 'OD':
      return [item.timing === 'At bedtime' ? meals.sleep : near(meals.breakfast)];
    case 'BD':
      return [near(meals.breakfast), near(meals.dinner)];
    case 'TDS':
      return [near(meals.breakfast), near(meals.lunch), near(meals.dinner)];
    case 'QID':
      return [near(meals.breakfast), near(meals.lunch), shift(meals.lunch, 210), near(meals.dinner)];
    case 'HS':
      return [shift(meals.sleep, -15)];
    case 'WEEKLY':
      return [near(meals.breakfast)];
    default:
      return [];
  }
}

export const isoPlus = addDaysISO;
