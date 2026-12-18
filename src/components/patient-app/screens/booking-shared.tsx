'use client';

/**
 * Shared pieces for Home, Find a doctor and Booking (owner B):
 * specialty metadata, symptom → specialty mapping, the doctor card,
 * next-slot chip and the slot-hold countdown.
 */

import React, { useEffect, useState } from 'react';
import {
  Baby,
  Bone,
  Ear,
  HandHeart,
  Heart,
  HeartPulse,
  Languages,
  Sparkles,
  Stethoscope,
  Timer,
  CalendarX,
  type LucideIcon,
} from 'lucide-react';
import type { Appointment, Doctor } from '@/types/clinic';
import { TODAY } from '@/lib/seed';
import { addDaysISO, diffDaysISO, timeToMinutes, WEEKDAY_SHORT } from '@/lib/dates';
import { usePatientApp, type SlotHold, type FreeSlot } from '../core/PatientAppContext';
import { Avatar, cx, type Tint, TINT } from '../core/ui';
import { dayLabel, doctorPhoto, inr, time12 } from '../core/format';

/* ------------------------------------------------------------------ */
/* Time                                                                */
/* ------------------------------------------------------------------ */

/** Minutes from the context clock ("HH:mm") to a date + time. Pure. */
export function minutesFrom(now: string, date: string, time: string): number {
  return diffDaysISO(date, TODAY) * 1440 + timeToMinutes(time) - timeToMinutes(now);
}

/** "Fri, 19 Dec" style, but with Today/Tomorrow. */
export const whenLabel = (date: string, time: string) => `${dayLabel(date)} · ${time12(time)}`;

/* ------------------------------------------------------------------ */
/* Specialties                                                         */
/* ------------------------------------------------------------------ */

export interface SpecialtyMeta {
  key: string;
  label: string;
  icon: LucideIcon;
  tint: Tint;
}

/** Known specialties, in display order. `key` matches Doctor.specialty. */
export const SPECIALTIES: SpecialtyMeta[] = [
  { key: 'General Medicine', label: 'General physician', icon: Stethoscope, tint: 'mint' },
  { key: 'Pediatrics', label: 'Child specialist', icon: Baby, tint: 'sky' },
  { key: 'Cardiology', label: 'Heart', icon: HeartPulse, tint: 'peach' },
  { key: 'Dermatology', label: 'Skin', icon: Sparkles, tint: 'lilac' },
  { key: 'Orthopedics', label: 'Bones & joints', icon: Bone, tint: 'lemon' },
  { key: 'Gynecology', label: 'Women’s health', icon: HandHeart, tint: 'lilac' },
  { key: 'ENT', label: 'Ear, nose, throat', icon: Ear, tint: 'sky' },
];

export function specialtyMeta(key: string): SpecialtyMeta {
  return SPECIALTIES.find((s) => s.key === key) ?? { key, label: key, icon: Stethoscope, tint: 'neutral' };
}

/** "General physician" instead of the web app's "General Medicine". */
export const specialtyLabel = (key: string) => (key === 'General Medicine' ? 'General physician' : key);

/* ------------------------------------------------------------------ */
/* Symptom search                                                      */
/* ------------------------------------------------------------------ */

const SYMPTOMS: { words: string[]; specialty: string }[] = [
  { words: ['chest pain', 'palpitation', 'heart', 'breathless on walking'], specialty: 'Cardiology' },
  { words: ['child', 'baby', 'kid', 'infant', 'vaccin', 'my son', 'my daughter'], specialty: 'Pediatrics' },
  { words: ['rash', 'skin', 'acne', 'itch', 'hair fall', 'pimple', 'eczema'], specialty: 'Dermatology' },
  { words: ['back pain', 'knee', 'joint', 'fracture', 'sprain', 'neck pain', 'shoulder'], specialty: 'Orthopedics' },
  { words: ['ear', 'throat', 'nose', 'sinus', 'tonsil'], specialty: 'ENT' },
  { words: ['period', 'pregnan', 'pcos'], specialty: 'Gynecology' },
  { words: ['fever', 'cold', 'cough', 'headache', 'bp', 'blood pressure', 'sugar', 'diabetes', 'asthma', 'stomach', 'vomit', 'loose motion', 'body ache', 'tired', 'thyroid', 'checkup', 'check-up'], specialty: 'General Medicine' },
];

/** Maps a free-text query to a specialty, if it looks like a symptom. */
export function matchSymptom(q: string): { word: string; specialty: string } | null {
  const s = q.trim().toLowerCase();
  if (s.length < 2) return null;
  for (const row of SYMPTOMS) {
    const word = row.words.find((w) => s.includes(w) || (s.length >= 3 && w.startsWith(s)));
    if (word) return { word, specialty: row.specialty };
  }
  return null;
}

export const COMMON_SEARCHES = ['Fever', 'Cough', 'Child', 'Rash', 'Chest pain', 'Back pain'];

/* ------------------------------------------------------------------ */
/* Doctor helpers                                                      */
/* ------------------------------------------------------------------ */

const TYPE_NAMES: Record<string, Appointment['type']> = {
  'type-consult': 'Consultation',
  'type-followup': 'Follow-up',
  'type-procedure': 'Procedure',
  'type-vaccination': 'Vaccination',
};

/** Appointment types a doctor offers that can be booked in the app. */
export function bookableTypes(d?: Doctor): Appointment['type'][] {
  if (!d) return ['Consultation', 'Follow-up'];
  const t = d.appointmentTypeIds.map((id) => TYPE_NAMES[id]).filter((x): x is Appointment['type'] => Boolean(x) && x !== 'Procedure');
  return t.length ? t : ['Consultation'];
}
export function serviceNames(d: Doctor): string[] {
  return d.appointmentTypeIds.map((id) => TYPE_NAMES[id]).filter(Boolean);
}

/** Working hours per weekday, Monday first. */
export function workingWeek(d: Doctor): { day: string; text: string; off: boolean }[] {
  return [1, 2, 3, 4, 5, 6, 0].map((w) => {
    const a = d.availability.find((x) => x.weekday === w);
    if (!a || !a.enabled) return { day: WEEKDAY_SHORT[w], text: 'Off', off: true };
    return { day: WEEKDAY_SHORT[w], text: `${time12(a.start)} – ${time12(a.end)}`, off: false };
  });
}

/** Next leave day within the next 30 days (for "Away on …" notices). */
export function upcomingLeave(d: Doctor): { date: string; until: string; reason: string } | null {
  const days = d.exceptions.filter((e) => e.type === 'leave' && e.date >= TODAY && e.date <= addDaysISO(TODAY, 30)).sort((a, b) => a.date.localeCompare(b.date));
  if (!days.length) return null;
  let until = days[0].date;
  while (days.some((e) => e.date === addDaysISO(until, 1))) until = addDaysISO(until, 1);
  return { date: days[0].date, until: addDaysISO(until, 1), reason: days[0].reason };
}

/* ------------------------------------------------------------------ */
/* Chips                                                               */
/* ------------------------------------------------------------------ */

export function NextSlotChip({ next, leaveUntil, className }: { next: { date: string; time: string } | null; leaveUntil?: string; className?: string }) {
  if (leaveUntil) {
    return (
      <span className={cx('inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold', TINT.warn.bg, TINT.warn.fg, className)}>
        <CalendarX className="h-4 w-4" aria-hidden="true" />
        On leave · back {dayLabel(leaveUntil)}
      </span>
    );
  }
  if (!next) {
    return <span className={cx('inline-flex h-8 items-center rounded-full bg-[var(--pa-surface-2)] px-3 text-[13px] font-semibold text-[var(--pa-text-2)]', className)}>No online slots</span>;
  }
  const soon = next.date === TODAY;
  return (
    <span className={cx('inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold', soon ? 'bg-[var(--pa-success-bg)] text-[var(--pa-success)]' : 'bg-[var(--pa-primary-soft)] text-[var(--pa-primary-ink)]', className)}>
      <span className={cx('h-2 w-2 rounded-full', soon ? 'bg-[var(--pa-success)]' : 'bg-[var(--pa-primary)]')} aria-hidden="true" />
      Next: {whenLabel(next.date, next.time)}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Doctor card                                                         */
/* ------------------------------------------------------------------ */

export function DoctorCard({
  doctor, onPress, onBook, compact, showFav = true, note,
}: {
  doctor: Doctor;
  onPress: () => void;
  onBook?: () => void;
  compact?: boolean;
  showFav?: boolean;
  note?: string;
}) {
  const { favorites, toggleFavorite, nextAvailable, doctorOnLeave } = usePatientApp();
  const fav = favorites.includes(doctor.id);
  const leave = doctorOnLeave(doctor.id);
  const next = leave.onLeave ? null : nextAvailable(doctor.id);
  return (
    <article className="relative rounded-[22px] border border-[var(--pa-border)] bg-[var(--pa-surface)] shadow-[var(--pa-shadow)]">
      <button type="button" onClick={onPress} className="flex w-full items-start gap-3.5 rounded-[22px] p-4 pr-14 text-left active:bg-[var(--pa-surface-2)]" aria-label={`${doctor.name}, ${specialtyLabel(doctor.specialty)}. Open profile`}>
        <Avatar name={doctor.name} src={doctorPhoto(doctor)} size={compact ? 52 : 64} square />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-bold leading-snug">{doctor.name}</span>
          <span className="block text-[14px] font-semibold text-[var(--pa-primary-ink)]">{specialtyLabel(doctor.specialty)}</span>
          {!compact && <span className="mt-0.5 block truncate text-[13px] text-[var(--pa-text-2)]">{doctor.qualifications}</span>}
          <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[13px] text-[var(--pa-text-2)]">
            <span>{doctor.experienceYears} yrs exp.</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[var(--pa-text)]">{inr(doctor.consultationFee)}</span>
            {!compact && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                  {doctor.languages.slice(0, 3).join(', ')}
                </span>
              </>
            )}
          </span>
          {note && <span className="mt-1 block text-[13px] font-semibold text-[var(--pa-ink-sky)]">{note}</span>}
        </span>
      </button>
      {showFav && (
        <button
          type="button"
          onClick={() => toggleFavorite(doctor.id)}
          aria-pressed={fav}
          aria-label={fav ? `Remove ${doctor.name} from favourites` : `Save ${doctor.name} to favourites`}
          className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full active:bg-[var(--pa-surface-2)]"
        >
          <Heart className={cx('h-[22px] w-[22px]', fav ? 'fill-[var(--pa-ink-peach)] text-[var(--pa-ink-peach)]' : 'text-[var(--pa-text-3)]')} aria-hidden="true" />
        </button>
      )}
      <div className="flex items-center justify-between gap-2 border-t border-[var(--pa-border)] px-4 py-2.5">
        <NextSlotChip next={next} leaveUntil={leave.onLeave ? leave.until : undefined} />
        {onBook && doctor.acceptsOnlineBooking && (
          <button type="button" onClick={onBook} className="h-10 shrink-0 rounded-xl bg-[var(--pa-primary-soft)] px-4 text-[14px] font-semibold text-[var(--pa-primary-ink)] active:brightness-95">
            Book
          </button>
        )}
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Slot hold countdown                                                 */
/* ------------------------------------------------------------------ */

/** Seconds left on the hold. Ticks every second; `override` pins it (gallery). */
export function useHoldSeconds(hold: SlotHold | null, override?: number): number | null {
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    if (!hold || override !== undefined) return;
    const tick = () => setNowMs(Date.now());
    const first = window.setTimeout(tick, 0);
    const h = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(h);
    };
  }, [hold, override]);
  if (override !== undefined) return override;
  if (!hold) return null;
  if (nowMs === null) return 180;
  return Math.max(0, Math.round((hold.expiresAt - nowMs) / 1000));
}

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** "We're holding 10:30 AM for you · 2:41" bar, with a one-time extend. */
export function HoldBar({ seconds, time, extended, onExtend, className }: { seconds: number | null; time?: string; extended?: boolean; onExtend?: () => void; className?: string }) {
  if (seconds === null || !time) return null;
  const low = seconds <= 60;
  const pct = Math.max(0, Math.min(100, (seconds / 180) * 100));
  return (
    <div className={cx('mb-4 overflow-hidden rounded-2xl', low ? 'bg-[var(--pa-warn-bg)]' : 'bg-[var(--pa-primary-soft)]', className)} role="timer" aria-live="off" aria-label={`${time12(time)} is held for you for ${mmss(seconds)} more`}>
      <div className="flex items-center gap-2.5 px-3.5 py-2.5">
        <Timer className={cx('h-5 w-5 shrink-0', low ? 'text-[var(--pa-warn)]' : 'text-[var(--pa-primary-ink)]')} aria-hidden="true" />
        <p className="min-w-0 flex-1 text-[14px] leading-snug text-[var(--pa-text)]">
          {seconds > 0 ? (
            <>
              <span className="font-semibold">{time12(time)}</span> is held for you
            </>
          ) : (
            <span className="font-semibold">Hold released</span>
          )}
        </p>
        <span className={cx('text-[16px] font-bold tabular-nums', low ? 'text-[var(--pa-warn)]' : 'text-[var(--pa-primary-ink)]')}>{mmss(seconds)}</span>
        {low && seconds > 0 && !extended && onExtend && (
          <button type="button" onClick={onExtend} className="ml-1 h-9 rounded-lg bg-[var(--pa-surface)] px-2.5 text-[13px] font-bold text-[var(--pa-warn)]">
            +3 min
          </button>
        )}
      </div>
      <div className="h-1 bg-black/5" aria-hidden="true">
        <div className={cx('h-full transition-[width] duration-1000 ease-linear', low ? 'bg-[var(--pa-warn)]' : 'bg-[var(--pa-primary)]')} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Slot alternatives                                                   */
/* ------------------------------------------------------------------ */

/** The three free slots nearest to a wanted time (same day first, then later days). */
export function nearestSlots(
  freeSlots: (doctorId: string, date: string, type?: Appointment['type'], exclude?: string) => FreeSlot[],
  doctorId: string,
  date: string,
  time: string,
  type?: Appointment['type'],
  exclude?: { date: string; time: string }
): { date: string; time: string }[] {
  const want = timeToMinutes(time);
  const out: { date: string; time: string }[] = [];
  for (let i = 0; i < 14 && out.length < 3; i++) {
    const d = addDaysISO(date, i);
    const slots = freeSlots(doctorId, d, type)
      .filter((s) => !(exclude && exclude.date === d && exclude.time === s.time))
      .map((s) => ({ date: d, time: s.time, dist: i === 0 ? Math.abs(timeToMinutes(s.time) - want) : 10_000 * i + timeToMinutes(s.time) }))
      .sort((a, b) => a.dist - b.dist);
    for (const s of slots) {
      if (out.length >= 3) break;
      out.push({ date: s.date, time: s.time });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
}
