'use client';

/**
 * Booking flow state. Live screens read/write the shared `draft` and slot
 * `hold` in PatientAppContext; gallery frames pass a `sample` draft and get
 * a local, interactive copy so every step renders on its own.
 */

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Appointment, Doctor } from '@/types/clinic';
import { MAX_ACTIVE_PER_DOCTOR, usePatientApp, type BookingDraft, type Profile, type SlotHold } from '../core/PatientAppContext';
import { useRouter } from '../core/router';
import { Avatar, IconButton } from '../core/ui';
import { doctorPhoto } from '../core/format';
import { specialtyLabel, useHoldSeconds } from './booking-shared';

const EMPTY: Omit<BookingDraft, 'patientId'> = { type: 'Consultation', reason: '', reasonChips: [], symptoms: '', needs: [], attachments: [] };

export interface Flow {
  draft: BookingDraft;
  update: (patch: Partial<BookingDraft>) => void;
  hold: SlotHold | null;
  seconds: number | null;
  holdSlot: (doctorId: string, date: string, time: string) => boolean;
  extend: () => void;
  release: () => void;
  sample: boolean;
  doctor?: Doctor;
  profile: Profile;
  resched?: Appointment;
  /** Go to the next step, applying the booking-limit rule when the doctor is known. */
  goSlot: (doctorId: string, patientId: string) => void;
  exit: () => void;
}

export function useFlow(sample?: Partial<BookingDraft>, holdOverride?: number): Flow {
  const app = usePatientApp();
  const router = useRouter();
  const [local, setLocal] = useState<BookingDraft>(() => ({ patientId: app.activeId, ...EMPTY, ...(sample ?? {}) }));
  const live = !sample;

  // Deep link into a booking step without a draft: start one.
  useEffect(() => {
    if (!live || app.draft || router.mode !== 'live') return;
    const h = window.setTimeout(() => app.startDraft(), 0);
    return () => window.clearTimeout(h);
  }, [app, live, router.mode]);

  const draft = live ? app.draft ?? { patientId: app.activeId, ...EMPTY } : local;
  const sampleHold: SlotHold | null = !live && local.doctorId && local.date && local.time ? { doctorId: local.doctorId, date: local.date, time: local.time, expiresAt: 0, extended: false } : null;
  const hold = live ? app.hold : sampleHold;
  const seconds = useHoldSeconds(hold, live ? undefined : sampleHold ? holdOverride ?? 167 : undefined);
  const doctor = draft.doctorId ? app.doctorById(draft.doctorId) : undefined;
  const profile = app.profiles.find((p) => p.patient.id === draft.patientId) ?? app.active;
  const resched = draft.rescheduleOf ? app.appointmentById(draft.rescheduleOf) : undefined;

  const update = live ? app.updateDraft : (patch: Partial<BookingDraft>) => setLocal((d) => ({ ...d, ...patch }));
  const holdSlot = (doctorId: string, date: string, time: string) => {
    if (!live) {
      setLocal((d) => ({ ...d, doctorId, date, time }));
      return true;
    }
    return app.holdSlot(doctorId, date, time);
  };
  const extend = () => {
    if (live && app.extendHold()) router.toast('Held for 3 more minutes', 'success');
  };
  const release = () => {
    if (live) app.releaseHold();
  };
  const goSlot = (doctorId: string, patientId: string) => {
    if (!draft.rescheduleOf && app.activeBookingsWith(patientId, doctorId) >= MAX_ACTIVE_PER_DOCTOR) {
      router.push('book-limit', { doctorId });
      return;
    }
    router.push('book-slot');
  };
  const exit = () => {
    if (live) app.clearDraft();
    router.toast(draft.rescheduleOf ? 'No changes made. Your visit is as it was.' : 'Booking stopped. Nothing was booked.');
    router.reset(draft.rescheduleOf ? 'appointments' : 'home');
  };

  return { draft, update, hold, seconds, holdSlot, extend, release, sample: !live, doctor, profile, resched, goSlot, exit };
}

export function ExitButton({ flow }: { flow: Flow }) {
  return <IconButton icon={X} label={flow.draft.rescheduleOf ? 'Stop rescheduling' : 'Stop booking'} onClick={flow.exit} />;
}

/** Small "with Dr. Rao · General physician" line at the top of a step. */
export function DoctorLine({ doctor, onChange, extra }: { doctor?: Doctor; onChange?: () => void; extra?: React.ReactNode }) {
  if (!doctor) return null;
  return (
    <div className="mb-4 flex items-center gap-3 rounded-[20px] border border-[var(--pa-border)] bg-[var(--pa-surface)] p-3 shadow-[var(--pa-shadow)]">
      <Avatar name={doctor.name} src={doctorPhoto(doctor)} size={44} square />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[16px] font-bold leading-snug">{doctor.name}</p>
        <p className="truncate text-[13px] text-[var(--pa-text-2)]">
          {specialtyLabel(doctor.specialty)} · {doctor.room}
          {extra}
        </p>
      </div>
      {onChange && (
        <button type="button" onClick={onChange} className="h-10 shrink-0 rounded-xl px-3 text-[14px] font-semibold text-[var(--pa-primary-ink)] active:bg-[var(--pa-primary-soft)]">
          Change
        </button>
      )}
    </div>
  );
}

/** Earliest bookable slot for doctor 1 — used to build gallery drafts. */
export function useSampleDraft(over?: Partial<BookingDraft>): Partial<BookingDraft> {
  const app = usePatientApp();
  const n = app.nextAvailable(over?.doctorId ?? 'doc-1');
  return { patientId: app.me.id, doctorId: 'doc-1', date: n?.date, time: n?.time, ...over };
}
