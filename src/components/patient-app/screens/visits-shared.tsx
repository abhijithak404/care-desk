'use client';

/** Small helpers shared by the visit, medicine, records and family screens (owner D). */

import React from 'react';
import { Droplet, Pill, SprayCan, Syringe, Tablets, Wind, type LucideIcon } from 'lucide-react';
import type { MedicineForm, PrescriptionItem } from '@/types/clinic';
import { TODAY } from '@/lib/seed';
import { addDaysISO, diffDaysISO, parseISODate, timeToMinutes, WEEKDAY_SHORT } from '@/lib/dates';
import { cx, type Tint } from '../core/ui';

/** Patient-friendly wording for common diagnoses. Falls back to the doctor's words. */
const PLAIN_DX: Record<string, string> = {
  'Type 2 diabetes mellitus': 'Type 2 diabetes — your body has trouble keeping blood sugar steady',
  'Essential hypertension': 'High blood pressure',
  'Viral upper respiratory infection': 'A viral cold — an infection of the nose and throat',
  'Viral fever': 'Fever caused by a virus',
  'Acute pharyngitis': 'Sore throat (throat infection)',
  'Gastritis / dyspepsia': 'Acidity and an upset stomach',
  'Low back pain': 'Lower back pain',
  Dyslipidaemia: 'High cholesterol',
  'Palpitations – benign': 'A fast or uneven heartbeat that is not dangerous',
  'Atrial fibrillation – rate controlled': 'An irregular heartbeat, now under control',
  'Acute otitis media': 'Middle ear infection',
  'Allergic rhinitis': 'Nose allergy (sneezing and a runny nose)',
  'Routine health check – no abnormality': 'Routine check-up — everything looked normal',
  Hypothyroidism: 'Underactive thyroid',
  'Mild persistent asthma': 'Mild asthma',
  Asthma: 'Asthma — the airways in the lungs get narrow at times',
};

export function plainDiagnosis(dx: string): { plain: string; medical?: string } {
  const plain = PLAIN_DX[dx];
  return plain ? { plain, medical: dx } : { plain: dx };
}

export const FORM_ICON: Partial<Record<MedicineForm, LucideIcon>> = {
  Tablet: Tablets,
  Capsule: Pill,
  Syrup: Droplet,
  Suspension: Droplet,
  Drops: Droplet,
  Inhaler: Wind,
  Spray: SprayCan,
  Injection: Syringe,
};
export const formIcon = (form: MedicineForm): LucideIcon => FORM_ICON[form] ?? Pill;

const TINTS: Tint[] = ['mint', 'sky', 'lilac', 'peach', 'lemon'];
export const tintFor = (i: number): Tint => TINTS[i % TINTS.length];

/** Days left in a course (including today). 0 = finished. */
export function daysLeft(startDate: string, item: Pick<PrescriptionItem, 'durationDays'>): number {
  const end = addDaysISO(startDate, Math.max(1, item.durationDays) - 1);
  return Math.max(0, diffDaysISO(end, TODAY) + 1);
}

export const isoEnd = (startDate: string, durationDays: number) => addDaysISO(startDate, Math.max(1, durationDays) - 1);

/** "Fri" / "18" for date blocks and week strips. */
export function dayParts(iso: string) {
  const d = parseISODate(iso);
  return { wd: WEEKDAY_SHORT[d.getDay()], day: d.getDate(), month: d.toLocaleString('en-IN', { month: 'short' }), year: d.getFullYear() };
}

export function monthYear(iso: string) {
  const d = parseISODate(iso);
  return d.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
}

/** Morning / Afternoon / Evening / Night for medicine times. */
export function doseBucket(time: string): 'Morning' | 'Afternoon' | 'Evening' | 'Night' {
  const m = timeToMinutes(time);
  if (m < 12 * 60) return 'Morning';
  if (m < 17 * 60) return 'Afternoon';
  if (m < 21 * 60) return 'Evening';
  return 'Night';
}

/** Calendar-style date block used on visit and record cards. */
export function DateBlock({ iso, tone = 'primary', className }: { iso: string; tone?: 'primary' | 'neutral'; className?: string }) {
  const p = dayParts(iso);
  return (
    <span
      className={cx(
        'flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-2xl leading-none',
        tone === 'primary' ? 'bg-[var(--pa-primary-soft)] text-[var(--pa-primary-ink)]' : 'bg-[var(--pa-surface-2)] text-[var(--pa-text-2)]',
        className
      )}
      aria-hidden="true"
    >
      <span className="text-[12px] font-bold uppercase">{p.month}</span>
      <span className="mt-1 text-[20px] font-bold tabular-nums">{p.day}</span>
    </span>
  );
}

/** Small heading inside cards. */
export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cx('text-[12px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]', className)}>{children}</p>;
}

export const SAFETY_COPY = 'Follow your doctor’s instructions. If you feel unwell after taking a medicine, contact your clinic.';

export function sizeLabel(kb: number) {
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
}
