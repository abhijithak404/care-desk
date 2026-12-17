'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, CalendarClock, ChevronLeft, ChevronRight } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, FieldLabel, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { addDaysISO, formatDateShort, formatTime12, relativeDayLabel } from '@/lib/dates';
import { getDoctorSlots } from '@/lib/scheduling';

export function RescheduleDrawer({ appointmentId, onClose }: { appointmentId: string | null; onClose: () => void }) {
  const { appointments } = useClinic();
  const apt = appointments.find((a) => a.id === appointmentId);
  return (
    <NativeDialog
      open={Boolean(appointmentId && apt)}
      onClose={onClose}
      variant="drawer"
      titleId="reschedule-title"
      title="Reschedule appointment"
      subtitle={apt ? `${apt.patientName} · ${apt.tokenNo}` : undefined}
    >
      {apt && <RescheduleForm key={apt.id} appointmentId={apt.id} onDone={onClose} />}
    </NativeDialog>
  );
}

function RescheduleForm({ appointmentId, onDone }: { appointmentId: string; onDone: () => void }) {
  const { today, appointments, doctors, holidays, rescheduleAppointment } = useClinic();
  const apt = appointments.find((a) => a.id === appointmentId)!;
  const [doctorId, setDoctorId] = useState(apt.doctorId);
  const [date, setDate] = useState(apt.date < today ? today : apt.date);
  const [time, setTime] = useState('');
  const [error, setError] = useState<string | null>(null);
  const doctor = doctors.find((d) => d.id === doctorId);

  const { window: win, slots } = useMemo(
    () =>
      doctor
        ? getDoctorSlots(doctor, date, { appointments, holidays, durationMin: apt.durationMin, excludeAppointmentId: apt.id })
        : { window: null, slots: [] },
    [appointments, apt.durationMin, apt.id, date, doctor, holidays]
  );

  const submit = () => {
    if (!time) return setError('Pick a new time.');
    const res = rescheduleAppointment(apt.id, { date, startTime: time, doctorId });
    if (!res.ok) return setError(res.error ?? 'Could not move the appointment.');
    onDone();
  };

  const free = slots.filter((s) => s.status === 'free');

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-sm">
        <p className="text-xs font-semibold text-[var(--text-muted)] uppercase">Currently</p>
        <p className="mt-1 font-semibold">
          {relativeDayLabel(apt.date, today)} · {formatTime12(apt.startTime)} with {apt.doctorName}
        </p>
        <p className="text-xs text-[var(--text-secondary)]">
          {apt.type} · {apt.durationMin} min · {apt.reason}
        </p>
      </div>

      {error && (
        <Alert icon={AlertTriangle}>
          <p>{error}</p>
        </Alert>
      )}

      <div>
        <FieldLabel htmlFor="rs-doctor">Doctor</FieldLabel>
        <select
          id="rs-doctor"
          className="field"
          value={doctorId}
          onChange={(e) => {
            setDoctorId(e.target.value);
            setTime('');
            setError(null);
          }}
        >
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} · {d.specialty}
            </option>
          ))}
        </select>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">New date</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous day"
              disabled={date <= today}
              onClick={() => {
                setDate(addDaysISO(date, -1));
                setTime('');
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <input
              type="date"
              aria-label="New date"
              className="field h-8 w-auto px-2 text-xs"
              value={date}
              min={today}
              onChange={(e) => {
                if (e.target.value) {
                  setDate(e.target.value);
                  setTime('');
                }
              }}
            />
            <button
              type="button"
              aria-label="Next day"
              onClick={() => {
                setDate(addDaysISO(date, 1));
                setTime('');
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        {!win?.working ? (
          <p className="rounded-2xl border border-dashed border-[var(--border-strong)] p-4 text-center text-xs text-[var(--text-secondary)]">
            {win?.reason ?? 'Unavailable'} — try another day.
          </p>
        ) : free.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--border-strong)] p-4 text-center text-xs text-[var(--text-secondary)]">
            Fully booked on {formatDateShort(date)}.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4" role="radiogroup" aria-label="Free slots">
            {free.map((s) => (
              <button
                key={s.time}
                type="button"
                role="radio"
                aria-checked={time === s.time}
                onClick={() => {
                  setTime(s.time);
                  setError(null);
                }}
                className={cx(
                  'rounded-xl border px-1.5 py-2 text-xs font-semibold tabular-nums',
                  time === s.time
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--brand-primary)]'
                )}
              >
                {formatTime12(s.time)}
              </button>
            ))}
          </div>
        )}
      </div>

      {time && (
        <div className="flex items-center gap-2 rounded-2xl bg-[var(--brand-soft)] p-3 text-xs font-semibold text-[var(--brand-primary)]">
          <span>
            {formatDateShort(apt.date)} {apt.startTime}
          </span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {formatDateShort(date)} {time} · {doctor?.name}
          </span>
        </div>
      )}

      <p className="text-xs text-[var(--text-muted)]">The patient gets a push/SMS with the new time. You can undo for 10 seconds.</p>

      <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
        <button type="button" className="btn-secondary h-11 px-4 text-sm" onClick={onDone}>
          Keep current time
        </button>
        <button type="button" className="btn-primary h-11 px-5 text-sm" onClick={submit}>
          <CalendarClock className="h-4 w-4" aria-hidden="true" /> Move appointment
        </button>
      </div>
    </div>
  );
}
