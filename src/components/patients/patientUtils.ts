import { Appointment, ConsentType, Patient, PatientVitals } from '@/types/clinic';
import { diffDaysISO, formatDateMedium, formatTime12, timeToMinutes } from '@/lib/dates';
import { isActiveAppointment } from '@/lib/scheduling';

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'];
export const LANGUAGES = ['English', 'Spanish', 'French', 'Hindi', 'Mandarin', 'Arabic', 'Portuguese', 'Other'];
export const SEX_OPTIONS: Patient['sex'][] = ['Female', 'Male', 'Other'];

export const ALLERGY_SUGGESTIONS = ['Penicillin', 'Sulfa drugs', 'NSAIDs', 'Aspirin', 'Peanuts', 'Shellfish', 'Latex', 'Dust mites', 'Pollen'];
export const CONDITION_SUGGESTIONS = ['Hypertension', 'Type 2 diabetes', 'Asthma', 'Hypothyroidism', 'COPD', 'Dyslipidaemia', 'Arthritis', 'Migraine'];

export const CONSENT_META: Record<ConsentType, { label: string; description: string }> = {
  data_storage: { label: 'Data storage', description: 'Consent under the DPDP Act, 2023 to keep a digital health record at this clinic. Required for care.' },
  sms: { label: 'SMS', description: 'Appointment reminders and delay alerts by text.' },
  whatsapp: { label: 'WhatsApp', description: 'Reminders, payment links and report alerts on WhatsApp.' },
  email: { label: 'Email', description: 'Visit summaries, receipts and reminders by email.' },
  push: { label: 'App notifications', description: 'Push notifications in the CareDesk mobile app.' },
  record_sharing: { label: 'Record sharing', description: 'Share prescriptions, reports and visit summaries to the patient app.' },
};
export const CONSENT_ORDER: ConsentType[] = ['data_storage', 'whatsapp', 'sms', 'email', 'push', 'record_sharing'];

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
export const isISODate = (s: string | undefined): s is string => !!s && ISO_RE.test(s);

/** Latest completed visit on or before today, falling back to the stored lastVisit. */
export function lastVisitFor(patient: Patient, appointments: Appointment[], today: string): string | null {
  let latest: string | null = isISODate(patient.lastVisit) ? patient.lastVisit : null;
  for (const a of appointments) {
    if (a.patientId !== patient.id || a.status !== 'completed' || a.date > today) continue;
    if (!latest || a.date > latest) latest = a.date;
  }
  return latest;
}

/** Earliest active appointment from now on. */
export function nextAppointmentFor(patientId: string, appointments: Appointment[], today: string, nowMinutes: number): Appointment | null {
  let best: Appointment | null = null;
  for (const a of appointments) {
    if (a.patientId !== patientId || !isActiveAppointment(a) || a.status === 'in_consultation') continue;
    if (a.date < today) continue;
    if (a.date === today && timeToMinutes(a.startTime) + a.durationMin < nowMinutes && a.status !== 'checked_in' && a.status !== 'waiting') continue;
    if (!best || a.date < best.date || (a.date === best.date && a.startTime < best.startTime)) best = a;
  }
  return best;
}

export function sortByDateTime(a: Appointment, b: Appointment): number {
  return a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date);
}

export function lastVisitLabel(iso: string | null, today: string, fallback?: string): string {
  if (!iso) return fallback && !isISODate(fallback) ? fallback : 'No visits yet';
  const d = diffDaysISO(today, iso);
  if (d === 0) return 'Today';
  if (d === 1) return 'Yesterday';
  if (d < 30) return `${d} days ago`;
  return formatDateMedium(iso);
}

export function ageSexLabel(p: Pick<Patient, 'age' | 'sex'>): string {
  return `${p.age}y · ${p.sex}`;
}

export function isNoShowFlagged(p: Patient, threshold: number): boolean {
  return p.noShowCount >= Math.max(1, threshold);
}

export function ageFromDob(dob: string, today: string): number {
  return Math.max(0, Math.floor(diffDaysISO(today, dob) / 365.25));
}

/* ---------------- Validation ---------------- */

export function validatePhone(v: string, required = true): string | null {
  const digits = v.replace(/\D/g, '');
  if (!v.trim()) return required ? 'Phone number is required.' : null;
  if (!/^[+\d\s().-]+$/.test(v.trim())) return 'Use digits, spaces, +, ( ) or - only.';
  if (digits.length < 7 || digits.length > 15) return 'Enter a phone number with 7–15 digits.';
  return null;
}

export function validateEmail(v: string): string | null {
  if (!v.trim()) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? null : 'Enter a valid email address, like name@example.com.';
}

export function validateDob(v: string, today: string): string | null {
  if (!v) return null;
  if (!ISO_RE.test(v)) return 'Enter a valid date.';
  if (v > today) return 'Date of birth can’t be in the future.';
  if (diffDaysISO(today, v) / 365.25 > 125) return 'Check the year — that’s over 125 years ago.';
  return null;
}

export const normalizePhone = (v: string) => v.replace(/\D/g, '').slice(-10);
export const normalizeName = (v: string) => v.toLowerCase().replace(/[^a-z]/g, '');

/* ---------------- Vitals ---------------- */

export interface VitalsDraft {
  bp: string;
  pulse: string;
  tempC: string;
  spo2: string;
  weightKg: string;
}

export function validateVitals(d: VitalsDraft): { errors: Partial<Record<keyof VitalsDraft, string>>; value?: Omit<PatientVitals, 'recordedAt'> } {
  const errors: Partial<Record<keyof VitalsDraft, string>> = {};
  const m = d.bp.trim().match(/^(\d{2,3})\s*\/\s*(\d{2,3})$/);
  if (!m) errors.bp = 'Enter BP like 120/80.';
  else {
    const sys = Number(m[1]);
    const dia = Number(m[2]);
    if (sys < 60 || sys > 260 || dia < 30 || dia > 160) errors.bp = 'BP looks out of range (60–260 / 30–160).';
    else if (dia >= sys) errors.bp = 'Systolic must be higher than diastolic.';
  }
  const num = (key: keyof VitalsDraft, min: number, max: number, label: string) => {
    const raw = d[key].trim();
    const n = Number(raw);
    if (!raw || Number.isNaN(n)) errors[key] = `Enter ${label}.`;
    else if (n < min || n > max) errors[key] = `${label[0].toUpperCase()}${label.slice(1)} must be ${min}–${max}.`;
    return n;
  };
  const pulse = num('pulse', 30, 220, 'pulse');
  const tempC = num('tempC', 34, 42, 'temperature');
  const spo2 = num('spo2', 50, 100, 'SpO₂');
  const weightKg = num('weightKg', 0.5, 300, 'weight');
  if (Object.keys(errors).length) return { errors };
  return {
    errors,
    value: { bp: `${Number(m![1])}/${Number(m![2])}`, pulse: Math.round(pulse), tempC: Math.round(tempC * 10) / 10, spo2: Math.round(spo2), weightKg: Math.round(weightKg * 10) / 10 },
  };
}

export type VitalFlag = 'high' | 'low' | null;

export function vitalFlags(v: PatientVitals): Record<'bp' | 'pulse' | 'tempC' | 'spo2', VitalFlag> {
  const [sys, dia] = v.bp.split('/').map(Number);
  return {
    bp: sys >= 140 || dia >= 90 ? 'high' : sys < 90 || dia < 60 ? 'low' : null,
    pulse: v.pulse > 100 ? 'high' : v.pulse < 60 ? 'low' : null,
    tempC: v.tempC >= 37.8 ? 'high' : v.tempC < 35.5 ? 'low' : null,
    spo2: v.spo2 < 95 ? 'low' : null,
  };
}

export const systolicOf = (bp: string) => Number(bp.split('/')[0]) || 0;

/** "2026-12-15 09:30" → "15 Dec 2026, 9:30 AM" */
export function formatStamp(s: string): string {
  const [d, t] = s.split(' ');
  if (!isISODate(d)) return s;
  return t && /^\d{1,2}:\d{2}$/.test(t) ? `${formatDateMedium(d)}, ${formatTime12(t)}` : formatDateMedium(d);
}
