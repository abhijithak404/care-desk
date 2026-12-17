'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, CalendarPlus, ChevronLeft, ChevronRight, ListPlus, Repeat, Search, UserPlus } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, Avatar, FieldLabel, Pill, Toggle, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { Appointment } from '@/types/clinic';
import { addDaysISO, formatDateShort, formatTime12, relativeDayLabel } from '@/lib/dates';
import { getDoctorSlots } from '@/lib/scheduling';

export interface NewAppointmentPrefill {
  patientId?: string;
  doctorId?: string;
  date?: string;
  time?: string;
  type?: Appointment['type'];
  reason?: string;
}

/** Wrapper re-mounts the form for every opening so prefills apply cleanly. */
export function NewAppointmentDrawer({
  open,
  onClose,
  prefill,
}: {
  open: boolean;
  onClose: () => void;
  prefill?: NewAppointmentPrefill;
}) {
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setSession((s) => s + 1);
  }
  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      variant="drawer"
      titleId="new-apt-title"
      title="New appointment"
      subtitle="Slots follow each doctor's hours, breaks, leave and clinic holidays"
    >
      <BookingForm key={session} prefill={prefill} onDone={onClose} />
    </NativeDialog>
  );
}

function BookingForm({ prefill, onDone }: { prefill?: NewAppointmentPrefill; onDone: () => void }) {
  const {
    today,
    user,
    patients,
    doctors,
    appointments,
    appointmentTypes,
    holidays,
    createAppointment,
    addToWaitlist,
    registerPatient,
  } = useClinic();

  const defaultDoctor =
    prefill?.doctorId ?? (user?.role === 'doctor' ? user.doctorId : undefined) ?? doctors[0]?.id ?? '';
  const [patientId, setPatientId] = useState(prefill?.patientId ?? '');
  const [patientQuery, setPatientQuery] = useState('');
  const [doctorId, setDoctorId] = useState(defaultDoctor);
  const [type, setType] = useState<Appointment['type']>(prefill?.type ?? 'Consultation');
  const [date, setDate] = useState(prefill?.date ?? today);
  const [time, setTime] = useState(prefill?.time ?? '');
  const [source, setSource] = useState<Appointment['source']>('phone');
  const [reason, setReason] = useState(prefill?.reason ?? '');
  const [notes, setNotes] = useState('');
  const [firstVisit, setFirstVisit] = useState(false);
  const [recurring, setRecurring] = useState(false);
  const [interval, setIntervalDays] = useState(7);
  const [count, setCount] = useState(4);
  const [error, setError] = useState<string | null>(null);
  const [canOverbook, setCanOverbook] = useState(false);
  const [quickReg, setQuickReg] = useState(false);
  const [qrName, setQrName] = useState('');
  const [qrPhone, setQrPhone] = useState('');
  const [qrAge, setQrAge] = useState('');

  const doctor = doctors.find((d) => d.id === doctorId);
  const patient = patients.find((p) => p.id === patientId);
  const typeConfig = appointmentTypes.find((t) => t.name === type);
  const duration = typeConfig?.durationMin ?? 20;
  const offeredTypes = appointmentTypes.filter(
    (t) => t.isActive && (!doctor || doctor.appointmentTypeIds.includes(t.id))
  );

  const matches = useMemo(() => {
    const q = patientQuery.trim().toLowerCase();
    const active = patients.filter((p) => p.isActive);
    if (!q) return active.slice(0, 6);
    return active
      .filter(
        (p) =>
          p.fullName.toLowerCase().includes(q) ||
          p.patientCode.toLowerCase().includes(q) ||
          p.phone.replace(/\D/g, '').includes(q.replace(/\D/g, '') || '#')
      )
      .slice(0, 8);
  }, [patientQuery, patients]);

  const { window: dayWindow, slots } = doctor
    ? getDoctorSlots(doctor, date, { appointments, holidays, durationMin: duration })
    : { window: null, slots: [] };
  const freeCount = slots.filter((s) => s.status === 'free').length;

  const reset = () => {
    setError(null);
    setCanOverbook(false);
  };

  const submit = (allowOverbook = false) => {
    if (!patient) return setError('Choose a patient (or quick-register a new one).');
    if (!doctor) return setError('Choose a doctor.');
    if (!time) return setError('Pick a time slot.');
    if (!reason.trim()) return setError('Add a short reason for the visit.');
    const res = createAppointment({
      patientId: patient.id,
      doctorId: doctor.id,
      date,
      type,
      startTime: time,
      durationMin: duration,
      reason: reason.trim(),
      source,
      staffNotes: notes.trim() || undefined,
      isFirstVisit: firstVisit,
      allowOverbook,
      recurrence: recurring ? { intervalDays: interval, count } : undefined,
    });
    if (!res.ok) {
      setError(res.error ?? 'Could not book that slot.');
      setCanOverbook(Boolean(res.conflictWith) && !allowOverbook && (doctor.overbookingLimit ?? 0) > 0);
      return;
    }
    onDone();
  };

  const joinWaitlist = () => {
    if (!patient || !doctor) return setError('Choose a patient and doctor first.');
    addToWaitlist({
      patientId: patient.id,
      doctorId: doctor.id,
      preferredFrom: date,
      preferredTo: addDaysISO(date, 7),
      note: reason.trim() || undefined,
    });
    onDone();
  };

  const quickRegister = () => {
    if (qrName.trim().length < 2 || qrPhone.replace(/\D/g, '').length < 7) {
      return setError('Enter the patient’s name and a valid phone number.');
    }
    const p = registerPatient({
      fullName: qrName,
      phone: qrPhone,
      age: Number(qrAge) || 0,
      sex: 'Other',
      email: '',
      bloodGroup: '',
      allergies: [],
      chronicConditions: [],
      consentSms: true,
      consentPush: false,
    });
    setPatientId(p.id);
    setFirstVisit(true);
    setQuickReg(false);
    setError(null);
  };

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit(false);
      }}
    >
      {error && (
        <Alert icon={AlertTriangle} tone="amber">
          <p>{error}</p>
          {canOverbook && (
            <button type="button" onClick={() => submit(true)} className="mt-2 font-semibold underline">
              Overbook anyway (limit {doctor?.overbookingLimit}/day)
            </button>
          )}
        </Alert>
      )}

      {/* Patient */}
      <div>
        <FieldLabel htmlFor="apt-patient-search" required>
          Patient
        </FieldLabel>
        {patient ? (
          <div className="flex items-center gap-3 rounded-2xl border border-[var(--brand-primary)] bg-[var(--brand-soft)] p-3">
            <Avatar name={patient.fullName} size={36} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{patient.fullName}</p>
              <p className="truncate text-xs text-[var(--text-secondary)]">
                {patient.patientCode} · {patient.age}y · {patient.phone}
              </p>
              {patient.allergies.length > 0 && (
                <p className="mt-0.5 text-xs font-semibold text-rose-600 dark:text-rose-400">Allergies: {patient.allergies.join(', ')}</p>
              )}
              {patient.noShowCount >= 2 && (
                <p className="mt-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">{patient.noShowCount} past no-shows</p>
              )}
            </div>
            {!prefill?.patientId && (
              <button type="button" className="chip" onClick={() => setPatientId('')}>
                Change
              </button>
            )}
          </div>
        ) : quickReg ? (
          <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <p className="text-xs font-semibold text-[var(--text-secondary)]">Quick registration — complete the profile later</p>
            <input className="field" placeholder="Full name" value={qrName} onChange={(e) => setQrName(e.target.value)} aria-label="Full name" />
            <div className="grid grid-cols-2 gap-2">
              <input className="field" placeholder="Phone" inputMode="tel" value={qrPhone} onChange={(e) => setQrPhone(e.target.value)} aria-label="Phone" />
              <input className="field" placeholder="Age" inputMode="numeric" value={qrAge} onChange={(e) => setQrAge(e.target.value.replace(/\D/g, ''))} aria-label="Age" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary h-9 px-3 text-xs" onClick={() => setQuickReg(false)}>
                Back to search
              </button>
              <button type="button" className="btn-primary h-9 px-3 text-xs" onClick={quickRegister}>
                Register & select
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
              <input
                id="apt-patient-search"
                className="field pl-9"
                placeholder="Search name, phone or patient ID"
                value={patientQuery}
                onChange={(e) => setPatientQuery(e.target.value)}
                autoComplete="off"
              />
            </div>
            <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto" aria-label="Matching patients">
              {matches.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setPatientId(p.id);
                      reset();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left hover:bg-[var(--bg-muted)]"
                  >
                    <Avatar name={p.fullName} size={28} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{p.fullName}</span>
                      <span className="block truncate text-xs text-[var(--text-muted)]">
                        {p.patientCode} · {p.age}y · {p.phone}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
              {matches.length === 0 && <li className="px-2 py-3 text-xs text-[var(--text-muted)]">No patients match “{patientQuery}”.</li>}
            </ul>
            <button
              type="button"
              onClick={() => {
                setQuickReg(true);
                setQrName(patientQuery.replace(/[0-9+()-]/g, '').trim());
              }}
              className="mt-1 flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left text-sm font-semibold text-[var(--brand-primary)] hover:bg-[var(--bg-muted)]"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" /> New patient — quick register
            </button>
          </div>
        )}
      </div>

      {/* Doctor & type */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="apt-doctor" required>
            Doctor
          </FieldLabel>
          <select
            id="apt-doctor"
            className="field"
            value={doctorId}
            onChange={(e) => {
              setDoctorId(e.target.value);
              setTime('');
              reset();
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
          <FieldLabel htmlFor="apt-type" required hint={`${duration} min`}>
            Visit type
          </FieldLabel>
          <select
            id="apt-type"
            className="field"
            value={type}
            onChange={(e) => {
              setType(e.target.value as Appointment['type']);
              reset();
            }}
          >
            {offeredTypes.map((t) => (
              <option key={t.id} value={t.name}>
                {t.name} · {t.durationMin} min
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Date & slots */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold">Date & time</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous day"
              disabled={date <= today}
              onClick={() => {
                setDate(addDaysISO(date, -1));
                setTime('');
                reset();
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <input
              type="date"
              aria-label="Appointment date"
              className="field h-8 w-auto px-2 text-xs"
              value={date}
              min={today}
              onChange={(e) => {
                if (e.target.value) {
                  setDate(e.target.value);
                  setTime('');
                  reset();
                }
              }}
            />
            <button
              type="button"
              aria-label="Next day"
              onClick={() => {
                setDate(addDaysISO(date, 1));
                setTime('');
                reset();
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <p className="mb-2 text-xs text-[var(--text-secondary)]">
          {relativeDayLabel(date, today)} · {formatDateShort(date)}
          {dayWindow?.working ? ` · ${freeCount} free slot${freeCount === 1 ? '' : 's'}` : ''}
          {dayWindow?.modified ? ' · modified hours' : ''}
        </p>
        {!dayWindow?.working ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-4 text-center text-xs text-[var(--text-secondary)]">
            {dayWindow?.reason ?? 'Select a doctor'} — try another day.
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4" role="radiogroup" aria-label="Available time slots">
            {slots.map((s) => {
              const selected = time === s.time;
              const disabled = s.status !== 'free';
              return (
                <button
                  key={s.time}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled && s.status !== 'booked'}
                  title={s.status === 'booked' ? `Booked · ${s.bookedBy}` : s.status === 'break' ? 'Break' : s.status === 'past' ? 'Past' : 'Free'}
                  onClick={() => {
                    setTime(s.time);
                    reset();
                  }}
                  className={cx(
                    'rounded-xl border px-1.5 py-2 text-xs font-semibold tabular-nums transition',
                    selected
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white'
                      : s.status === 'free'
                        ? 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--brand-primary)]'
                        : s.status === 'booked'
                          ? 'border-dashed border-amber-300 bg-amber-50/60 text-amber-700 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300'
                          : 'cursor-not-allowed border-transparent bg-[var(--bg-muted)] text-[var(--text-muted)] line-through'
                  )}
                >
                  {formatTime12(s.time)}
                </button>
              );
            })}
          </div>
        )}
        {dayWindow?.working && freeCount === 0 && (
          <button type="button" onClick={joinWaitlist} className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-primary)]">
            <ListPlus className="h-3.5 w-3.5" aria-hidden="true" /> No free slots — add patient to the waitlist
          </button>
        )}
      </div>

      {/* Recurring */}
      <div className="rounded-2xl border border-[var(--border-subtle)] p-3.5">
        <Toggle
          checked={recurring}
          onChange={setRecurring}
          label={
            <span className="inline-flex items-center gap-1.5">
              <Repeat className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" /> Repeat this appointment
            </span>
          }
          description="For dressings, physiotherapy, injections and other series"
        />
        {recurring && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div>
              <FieldLabel htmlFor="apt-interval">Every</FieldLabel>
              <select id="apt-interval" className="field" value={interval} onChange={(e) => setIntervalDays(Number(e.target.value))}>
                <option value={1}>Day</option>
                <option value={7}>Week</option>
                <option value={14}>2 weeks</option>
                <option value={28}>4 weeks</option>
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="apt-count">Occurrences</FieldLabel>
              <input
                id="apt-count"
                className="field"
                type="number"
                min={2}
                max={26}
                value={count}
                onChange={(e) => setCount(Math.max(2, Math.min(26, Number(e.target.value) || 2)))}
              />
            </div>
            <p className="col-span-2 text-xs text-[var(--text-muted)]">
              Ends {formatDateShort(addDaysISO(date, interval * (count - 1)))}. Dates where the doctor is unavailable are skipped.
            </p>
          </div>
        )}
      </div>

      {/* Source */}
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Booked via</legend>
        <div className="flex flex-wrap gap-2">
          {(['phone', 'walkin', 'web', 'app'] as Appointment['source'][]).map((s) => (
            <label key={s} className={cx('chip cursor-pointer', source === s && 'chip-on')}>
              <input type="radio" name="apt-source" className="sr-only" checked={source === s} onChange={() => setSource(s)} />
              {s === 'app' ? 'Patient app' : s === 'walkin' ? 'In person' : s === 'web' ? 'Web' : 'Phone'}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <FieldLabel htmlFor="apt-reason" required>
          Reason for visit
        </FieldLabel>
        <input
          id="apt-reason"
          className="field"
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            if (error) setError(null);
          }}
          placeholder="e.g. Persistent headache, BP review"
        />
      </div>

      <div>
        <FieldLabel htmlFor="apt-notes" hint="Staff only">
          Notes
        </FieldLabel>
        <textarea
          id="apt-notes"
          className="field h-auto py-2"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Wheelchair assistance, fasting sample, interpreter…"
        />
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={firstVisit} onChange={(e) => setFirstVisit(e.target.checked)} className="h-4 w-4 accent-[var(--brand-primary)]" />
        First visit to this clinic
      </label>

      <div className="sticky -bottom-5 z-10 -mx-6 -mb-5 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-4">
        <div className="min-w-0 text-xs text-[var(--text-secondary)]">
          {time ? (
            <>
              <Pill tone="brand">{formatTime12(time)}</Pill> {relativeDayLabel(date, today)} · {duration} min
            </>
          ) : (
            'No slot selected'
          )}
        </div>
        <button type="submit" className="btn-primary h-11 shrink-0 px-5 text-sm">
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          {recurring ? `Book ${count}` : 'Confirm booking'}
        </button>
      </div>
    </form>
  );
}
