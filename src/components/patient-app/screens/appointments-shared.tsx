'use client';

/**
 * Shared pieces for the Appointments, Day-of and Bills screens (owner C):
 * time helpers that never read the clock in render, the appointment card,
 * the status timeline and a hand-drawn map preview.
 */

import React from 'react';
import { Check, ChevronRight, MapPin, Star } from 'lucide-react';
import type { Appointment, AppointmentStatus, Doctor } from '@/types/clinic';
import { TODAY } from '@/lib/seed';
import { diffDaysISO, parseISODate, timeToMinutes } from '@/lib/dates';
import { usePatientApp } from '../core/PatientAppContext';
import { Avatar, StatusPill, cx } from '../core/ui';
import { doctorPhoto, firstName, time12 } from '../core/format';

/* ------------------------------------------------------------------ */
/* Time                                                                */
/* ------------------------------------------------------------------ */

/** Minutes from `now` (context clock, "HH:mm") until date/time. Pure. */
export function minsUntil(date: string, time: string, now: string): number {
  return diffDaysISO(date, TODAY) * 1440 + timeToMinutes(time) - timeToMinutes(now);
}

const ACTIVE_TODAY: AppointmentStatus[] = ['waiting', 'checked_in', 'in_consultation'];

/** Same rule as the app context, but driven by the context clock. */
export function isUpcomingAt(a: Appointment, now: string): boolean {
  if (['completed', 'cancelled', 'no_show', 'rescheduled'].includes(a.status)) return false;
  if (a.date > TODAY) return true;
  if (a.date < TODAY) return false;
  return ACTIVE_TODAY.includes(a.status) || minsUntil(a.date, a.startTime, now) > -60;
}

export function addMinutes(time: string, min: number): string {
  const m = Math.max(0, Math.min(23 * 60 + 59, timeToMinutes(time) + min));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function monthShort(iso: string): string {
  return parseISODate(iso).toLocaleString('en-IN', { month: 'short' });
}
export function weekdayShort(iso: string): string {
  return parseISODate(iso).toLocaleString('en-IN', { weekday: 'short' });
}

/** "Room 108" → "First floor". */
export function floorOf(room: string): string {
  const n = Number(room.replace(/\D/g, ''));
  if (!n || n < 100) return 'Ground floor';
  const f = Math.floor(n / 100);
  return ['Ground floor', 'First floor', 'Second floor', 'Third floor'][f] ?? `Floor ${f}`;
}

/** "CD-118" → { prefix: "CD", num: "118" } */
export function splitToken(token: string) {
  const i = token.lastIndexOf('-');
  return i > 0 ? { prefix: token.slice(0, i), num: token.slice(i + 1) } : { prefix: '', num: token };
}

/* ------------------------------------------------------------------ */
/* Appointment card                                                    */
/* ------------------------------------------------------------------ */

export function DateBlock({ date, tone = 'primary' }: { date: string; tone?: 'primary' | 'muted' | 'ocean' }) {
  const d = parseISODate(date);
  return (
    <span
      className={cx(
        'flex h-[60px] w-[54px] shrink-0 flex-col items-center justify-center rounded-2xl',
        tone === 'primary' && 'bg-[var(--pa-primary-soft)] text-[var(--pa-primary-ink)]',
        tone === 'muted' && 'bg-[var(--pa-surface-2)] text-[var(--pa-text-2)]',
        tone === 'ocean' && 'bg-white/12 text-[var(--pa-on-ocean)]'
      )}
      aria-hidden="true"
    >
      <span className="text-[11px] font-bold uppercase tracking-wide opacity-80">{weekdayShort(date)}</span>
      <span className="text-[22px] font-bold leading-none tabular-nums">{d.getDate()}</span>
      <span className="text-[11px] font-semibold uppercase opacity-80">{monthShort(date)}</span>
    </span>
  );
}

export function AppointmentCard({ apt, onPress, extra, showPerson }: { apt: Appointment; onPress?: () => void; extra?: React.ReactNode; showPerson?: boolean }) {
  const { doctorById, profileOf } = usePatientApp();
  const doctor = doctorById(apt.doctorId);
  const profile = profileOf(apt.patientId);
  const past = ['completed', 'cancelled', 'no_show'].includes(apt.status);
  const label = `${apt.doctorName}, ${apt.date === TODAY ? 'today' : apt.date} at ${time12(apt.startTime)}`;
  const body = (
    <>
      <span className="flex items-start gap-3">
        <DateBlock date={apt.date} tone={past ? 'muted' : 'primary'} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <Avatar name={apt.doctorName} src={doctorPhoto(doctor)} size={28} />
            <span className="truncate text-[16px] font-semibold text-[var(--pa-text)]">{apt.doctorName}</span>
          </span>
          <span className="mt-1 block text-[14px] text-[var(--pa-text-2)]">
            {time12(apt.startTime)} · {doctor?.specialty ?? apt.type}
          </span>
          <span className="mt-2 flex flex-wrap items-center gap-1.5">
            <StatusPill status={apt.status} />
            {showPerson && profile && profile.kind !== 'self' && (
              <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[var(--pa-surface-2)] px-2.5 text-[12px] font-bold text-[var(--pa-text-2)]">
                <span className="h-2 w-2 rounded-full" style={{ background: profile.color }} aria-hidden="true" />
                {firstName(apt.patientName)}
              </span>
            )}
          </span>
        </span>
        {onPress && <ChevronRight className="mt-5 h-5 w-5 shrink-0 text-[var(--pa-text-3)]" aria-hidden="true" />}
      </span>
      {extra}
    </>
  );
  const cls = 'block w-full rounded-[22px] border border-[var(--pa-border)] bg-[var(--pa-surface)] p-4 text-left shadow-[var(--pa-shadow)]';
  return onPress ? (
    <button type="button" onClick={onPress} aria-label={label} className={cx(cls, 'transition active:scale-[0.99]')}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/* ------------------------------------------------------------------ */
/* Status timeline                                                     */
/* ------------------------------------------------------------------ */

const STEPS = ['Booked', 'Confirmed', 'Checked in', 'With the doctor', 'Completed'] as const;

function stepIndex(status: AppointmentStatus): number {
  switch (status) {
    case 'scheduled':
      return 0;
    case 'confirmed':
      return 1;
    case 'waiting':
    case 'checked_in':
      return 2;
    case 'in_consultation':
      return 3;
    case 'completed':
      return 4;
    default:
      return 1;
  }
}

function stepTime(apt: Appointment, i: number): string | undefined {
  const ev = apt.events ?? [];
  const find = (re: RegExp) => ev.filter((e) => re.test(e.label)).pop()?.at.split(' ')[1];
  if (i === 0) return find(/^Booked|^Rescheduled/);
  if (i === 2) return apt.arrivedAt ?? find(/^Checked in/);
  if (i === 3) return find(/^Called in/);
  if (i === 4) return find(/^Visit completed|^Completed/);
  return undefined;
}

export function StatusTimeline({ apt }: { apt: Appointment }) {
  const cur = stepIndex(apt.status);
  return (
    <ol className="space-y-0" aria-label="Visit progress">
      {STEPS.map((label, i) => {
        const done = i < cur || (i === cur && apt.status === 'completed');
        const current = i === cur && apt.status !== 'completed';
        const t = stepTime(apt, i);
        return (
          <li key={label} className="relative flex gap-3 pb-4 last:pb-0" aria-current={current ? 'step' : undefined}>
            {i < STEPS.length - 1 && (
              <span className={cx('absolute left-[11px] top-6 h-[calc(100%-20px)] w-0.5 rounded-full', i < cur ? 'bg-[var(--pa-primary)]' : 'bg-[var(--pa-border)]')} aria-hidden="true" />
            )}
            <span
              className={cx(
                'relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
                done && 'bg-[var(--pa-primary)] text-[var(--pa-on-primary)]',
                current && 'border-2 border-[var(--pa-primary)] bg-[var(--pa-surface)]',
                !done && !current && 'border-2 border-[var(--pa-border-strong)] bg-[var(--pa-surface)]'
              )}
              aria-hidden="true"
            >
              {done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              {current && <span className="h-2.5 w-2.5 rounded-full bg-[var(--pa-primary)]" />}
            </span>
            <span className="flex min-w-0 flex-1 items-baseline justify-between gap-2">
              <span className={cx('text-[15px]', done || current ? 'font-semibold text-[var(--pa-text)]' : 'text-[var(--pa-text-3)]')}>
                {label}
                <span className="sr-only">{done ? ' (done)' : current ? ' (now)' : ''}</span>
              </span>
              {t && (done || current) && <span className="text-[13px] tabular-nums text-[var(--pa-text-3)]">{time12(t)}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* Map preview (static illustration, no external tiles)                */
/* ------------------------------------------------------------------ */

export function MapPreview({ label, height = 132, onPress }: { label: string; height?: number; onPress?: () => void }) {
  const svg = (
    <svg viewBox="0 0 350 132" preserveAspectRatio="xMidYMid slice" className="block h-full w-full" aria-hidden="true">
      <rect width="350" height="132" fill="var(--pa-surface-2)" />
      {/* park and lake */}
      <rect x="226" y="-8" width="132" height="58" rx="14" fill="var(--pa-tint-mint)" />
      <path d="M-10 108 C 40 88, 90 124, 150 104 S 250 92, 360 118 L 360 140 L -10 140 Z" fill="var(--pa-tint-sky)" />
      {/* blocks */}
      {[[18, 14, 64, 34], [96, 14, 46, 34], [18, 62, 40, 26], [72, 62, 70, 26], [160, 62, 52, 26], [226, 64, 52, 24]].map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} rx="6" fill="var(--pa-border)" opacity="0.7" />
      ))}
      {/* roads */}
      <path d="M0 54 H350" stroke="var(--pa-surface)" strokeWidth="9" />
      <path d="M152 0 V132" stroke="var(--pa-surface)" strokeWidth="9" />
      <path d="M0 96 C 80 92, 120 70, 214 56" stroke="var(--pa-surface)" strokeWidth="6" fill="none" />
      <path d="M218 0 V132" stroke="var(--pa-surface)" strokeWidth="5" />
      {/* route */}
      <path d="M30 122 C 60 100, 110 92, 152 76 L 186 58" stroke="var(--pa-primary)" strokeWidth="3" strokeDasharray="2 6" strokeLinecap="round" fill="none" />
      <circle cx="30" cy="122" r="5" fill="var(--pa-surface)" stroke="var(--pa-ocean)" strokeWidth="3" />
    </svg>
  );
  const inner = (
    <>
      {svg}
      <span className="absolute left-[186px] top-[58px] -translate-x-1/2 -translate-y-full" aria-hidden="true">
        <span className="flex flex-col items-center">
          <span className="mb-1 whitespace-nowrap rounded-full bg-[var(--pa-surface)] px-2.5 py-1 text-[12px] font-bold text-[var(--pa-text)] shadow-[var(--pa-shadow)]">{label}</span>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--pa-primary)] text-[var(--pa-on-primary)] shadow-[var(--pa-shadow-lg)]">
            <MapPin className="h-4 w-4" />
          </span>
        </span>
      </span>
    </>
  );
  const cls = 'relative block w-full overflow-hidden rounded-[18px]';
  return onPress ? (
    <button type="button" onClick={onPress} className={cls} style={{ height }} aria-label={`Map: ${label}. Get directions`}>
      {inner}
    </button>
  ) : (
    <div className={cls} style={{ height }} role="img" aria-label={`Map showing ${label}`}>
      {inner}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Misc                                                                */
/* ------------------------------------------------------------------ */

export function DoctorLine({ doctor, name, sub, size = 52 }: { doctor?: Doctor; name: string; sub?: React.ReactNode; size?: number }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar name={name} src={doctorPhoto(doctor)} size={size} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[17px] font-bold">{name}</p>
        <p className="truncate text-[14px] text-[var(--pa-text-2)]">{sub ?? doctor?.specialty}</p>
      </div>
    </div>
  );
}

/** Find a doctor-change event: "Doctor changed from X" / "Reassigned to Y". */
export function doctorChangeOf(apt: Appointment): string | null {
  const e = (apt.events ?? []).filter((x) => /doctor changed|reassigned/i.test(x.label)).pop();
  if (!e) return null;
  const m = e.label.match(/from (Dr\.? [A-Za-z .]+)/i);
  return m ? m[1].trim() : 'another doctor';
}

export function cancelledByClinic(apt: Appointment): boolean {
  return apt.status === 'cancelled' && !(apt.cancelledReason ?? '').startsWith('Patient');
}

/* ================================================================== */
/* Stars                                                               */
/* ================================================================== */

export function Stars({ value, size = 18 }: { value: number; size?: number }) {
  return (
    <span className="flex gap-0.5" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} style={{ width: size, height: size }} className={n <= value ? 'fill-[var(--pa-ink-lemon)] text-[var(--pa-ink-lemon)]' : 'text-[var(--pa-border-strong)]'} aria-hidden="true" />
      ))}
    </span>
  );
}

export const STAR_WORDS = ['', 'Poor', 'Could be better', 'Okay', 'Good', 'Excellent'];

export function StarPicker({ value, onChange, className, big }: { value: number; onChange: (n: number) => void; className?: string; big?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Rating" className={cx('flex', big ? 'justify-center gap-2' : 'gap-1', className)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} ${n === 1 ? 'star' : 'stars'}, ${STAR_WORDS[n]}`}
          onClick={() => onChange(n)}
          className={cx('flex items-center justify-center rounded-full transition active:scale-90', big ? 'h-14 w-14' : 'h-12 w-12')}
        >
          <Star className={cx(big ? 'h-10 w-10' : 'h-8 w-8', n <= value ? 'fill-[var(--pa-ink-lemon)] text-[var(--pa-ink-lemon)]' : 'text-[var(--pa-border-strong)]')} strokeWidth={1.6} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}


/* ------------------------------------------------------------------ */
/* Route param fallback                                                */
/* ------------------------------------------------------------------ */

/**
 * The appointment a route should show: the `id` param, or (when a screen is
 * opened from the gallery without one) the next visit / the latest finished one.
 */
export function useAptParam(id: string | undefined, prefer: 'next' | 'past' | 'queue' = 'next'): Appointment | undefined {
  const { appointmentById, nextAppointment, past, activeQueue } = usePatientApp();
  if (id) return appointmentById(id);
  const done = past.find((a) => a.status === 'completed');
  if (prefer === 'past') return done ?? past[0];
  if (prefer === 'queue') return activeQueue?.appointment ?? nextAppointment ?? undefined;
  return nextAppointment ?? done ?? undefined;
}
