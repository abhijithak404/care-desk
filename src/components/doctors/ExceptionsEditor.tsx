'use client';

import React, { useId, useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock, CalendarOff, CalendarPlus, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { Alert, EmptyState, FieldError, FieldLabel, Pill, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { formatDateShort, formatTime12, relativeDayLabel } from '@/lib/dates';
import { findHoliday } from '@/lib/scheduling';
import { Doctor, DoctorException } from '@/types/clinic';

type ExceptionType = DoctorException['type'];

const TYPE_META: Record<ExceptionType, { label: string; tone: 'rose' | 'emerald' | 'amber'; icon: typeof CalendarOff; help: string }> = {
  leave: { label: 'Leave', tone: 'rose', icon: CalendarOff, help: 'No bookings on this day.' },
  extra: { label: 'Extra session', tone: 'emerald', icon: CalendarPlus, help: 'Opens hours on a normally closed day.' },
  modified: { label: 'Modified hours', tone: 'amber', icon: CalendarClock, help: 'Replaces the usual hours for one day.' },
};

/**
 * Date-specific overrides (leave, extra sessions, one-off hours). After adding,
 * lists the booked appointments that now fall outside the doctor's hours so
 * staff can reschedule them right away.
 */
export function ExceptionsEditor({
  doctor,
  allowedTypes,
  canRemove,
}: {
  doctor: Doctor;
  /** Types the current user may add; empty = read-only. */
  allowedTypes: ExceptionType[];
  canRemove: (exc: DoctorException) => boolean;
}) {
  const { today, appointments, holidays, addDoctorException, removeDoctorException, pushToast, permissions } = useClinic();
  const { openAppointment, openReschedule } = useWorkspace();
  const baseId = useId();
  const [formOpen, setFormOpen] = useState(false);
  const [type, setType] = useState<ExceptionType>(allowedTypes[0] ?? 'leave');
  const [date, setDate] = useState('');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('13:00');
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [affectedIds, setAffectedIds] = useState<{ date: string; ids: string[] } | null>(null);
  const [showPast, setShowPast] = useState(false);

  const sorted = useMemo(() => [...doctor.exceptions].sort((a, b) => a.date.localeCompare(b.date)), [doctor.exceptions]);
  const upcoming = sorted.filter((e) => e.date >= today);
  const past = sorted.filter((e) => e.date < today).reverse();

  const needsTimes = type !== 'leave';
  const errors = {
    date: !date ? 'Pick a date.' : date < today ? 'Pick today or a future date.' : undefined,
    times: needsTimes && (!start || !end || start >= end) ? 'End time must be after the start time.' : undefined,
    reason: !reason.trim() ? 'Add a short reason (visible to staff).' : undefined,
  };
  const valid = !errors.date && !errors.times && !errors.reason;
  const replacing = date ? doctor.exceptions.find((e) => e.date === date) : undefined;
  const holiday = date ? findHoliday(date, holidays) : undefined;

  const resetForm = () => {
    setDate('');
    setReason('');
    setStart('09:00');
    setEnd('13:00');
    setSubmitted(false);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!valid) return;
    const { affected } = addDoctorException(doctor.id, {
      date,
      type,
      start: needsTimes ? start : undefined,
      end: needsTimes ? end : undefined,
      reason: reason.trim(),
    });
    setAffectedIds(affected.length ? { date, ids: affected.map((a) => a.id) } : null);
    resetForm();
    setFormOpen(false);
  };

  const remove = (exc: DoctorException) => {
    removeDoctorException(doctor.id, exc.id);
    pushToast({
      title: `${TYPE_META[exc.type].label} removed`,
      description: `${formatDateShort(exc.date)} · usual hours apply again`,
      variant: 'info',
      undoLabel: 'Undo',
      onUndo: () => addDoctorException(doctor.id, { date: exc.date, type: exc.type, start: exc.start, end: exc.end, reason: exc.reason }),
    });
  };

  const affected = affectedIds
    ? appointments.filter(
        (a) => affectedIds.ids.includes(a.id) && a.date === affectedIds.date && ['scheduled', 'confirmed'].includes(a.status)
      )
    : [];

  const renderRow = (exc: DoctorException) => {
    const meta = TYPE_META[exc.type];
    const Icon = meta.icon;
    return (
      <li key={exc.id} className="flex items-start gap-3 px-4 py-3">
        <span
          className={cx(
            'mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
            meta.tone === 'rose' && 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300',
            meta.tone === 'emerald' && 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300',
            meta.tone === 'amber' && 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300'
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[var(--text-primary)]">{relativeDayLabel(exc.date, today)}</span>
            <span className="text-xs text-[var(--text-muted)]">{formatDateShort(exc.date)}</span>
            <Pill tone={meta.tone}>{meta.label}</Pill>
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {exc.start && exc.end && (
              <span className="font-medium tabular-nums">
                {formatTime12(exc.start)} – {formatTime12(exc.end)} ·{' '}
              </span>
            )}
            <span className="break-words">{exc.reason}</span>
          </p>
        </div>
        {canRemove(exc) && (
          <button
            type="button"
            onClick={() => remove(exc)}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)] dark:hover:bg-rose-950/40"
            aria-label={`Remove ${meta.label.toLowerCase()} on ${formatDateShort(exc.date)}`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-4">
      {affectedIds && (
        <div
          role="status"
          className={cx(
            'rounded-2xl border p-4',
            affected.length
              ? 'border-amber-200 bg-amber-50 dark:border-amber-800/60 dark:bg-amber-950/40'
              : 'border-emerald-200 bg-emerald-50 dark:border-emerald-800/60 dark:bg-emerald-950/40'
          )}
        >
          {affected.length ? (
            <>
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-800 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {affected.length} booked {affected.length === 1 ? 'appointment falls' : 'appointments fall'} outside the new hours
              </p>
              <ul className="mt-3 space-y-2">
                {affected.map((a) => (
                  <li
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface)] px-3 py-2 text-sm"
                  >
                    <button
                      type="button"
                      onClick={() => openAppointment(a.id)}
                      className="min-w-0 truncate text-left font-medium text-[var(--text-primary)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
                    >
                      <span className="tabular-nums">{formatTime12(a.startTime)}</span> · {a.patientName}
                      <span className="text-xs text-[var(--text-muted)]"> · {a.type}</span>
                    </button>
                    {permissions.canCreateAppointments && (
                      <button type="button" onClick={() => openReschedule(a.id)} className="btn-secondary h-8 px-3 text-xs">
                        Reschedule
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {!permissions.canCreateAppointments && (
                <p className="mt-2 text-xs text-amber-800 dark:text-amber-200">Ask the front desk to move these patients.</p>
              )}
            </>
          ) : (
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              All affected appointments have been moved.
            </p>
          )}
          <button
            type="button"
            onClick={() => setAffectedIds(null)}
            className="mt-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {allowedTypes.length > 0 && !formOpen && (
        <button type="button" onClick={() => setFormOpen(true)} className="btn-secondary h-9 px-3.5 text-xs">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {allowedTypes.length === 1 && allowedTypes[0] === 'leave' ? 'Add leave' : 'Add exception'}
        </button>
      )}

      {formOpen && (
        <form onSubmit={submit} noValidate className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
          {allowedTypes.length > 1 && (
            <fieldset className="mb-4">
              <legend className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Type</legend>
              <div className="flex flex-wrap gap-2">
                {allowedTypes.map((t) => (
                  <label key={t} className={cx('chip cursor-pointer gap-1.5', type === t && 'chip-on')}>
                    <input
                      type="radio"
                      name={`${baseId}-type`}
                      value={t}
                      checked={type === t}
                      onChange={() => setType(t)}
                      className="sr-only"
                    />
                    {TYPE_META[t].label}
                  </label>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-[var(--text-muted)]">{TYPE_META[type].help}</p>
            </fieldset>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor={`${baseId}-date`} required>
                Date
              </FieldLabel>
              <input
                id={`${baseId}-date`}
                type="date"
                min={today}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                aria-invalid={(submitted && Boolean(errors.date)) || undefined}
                className="field"
              />
              {submitted && <FieldError>{errors.date}</FieldError>}
            </div>
            {needsTimes && (
              <div>
                <span className="mb-1.5 block text-sm font-semibold text-[var(--text-primary)]">
                  Hours<span className="ml-0.5 text-rose-500">*</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <label htmlFor={`${baseId}-start`} className="sr-only">
                    Start time
                  </label>
                  <input id={`${baseId}-start`} type="time" value={start} onChange={(e) => setStart(e.target.value)} className="field tabular-nums" />
                  <span className="text-xs text-[var(--text-muted)]" aria-hidden="true">
                    to
                  </span>
                  <label htmlFor={`${baseId}-end`} className="sr-only">
                    End time
                  </label>
                  <input id={`${baseId}-end`} type="time" value={end} onChange={(e) => setEnd(e.target.value)} className="field tabular-nums" />
                </div>
                {submitted && <FieldError>{errors.times}</FieldError>}
              </div>
            )}
            <div className="sm:col-span-2">
              <FieldLabel htmlFor={`${baseId}-reason`} required>
                Reason
              </FieldLabel>
              <input
                id={`${baseId}-reason`}
                value={reason}
                maxLength={120}
                onChange={(e) => setReason(e.target.value)}
                placeholder={type === 'leave' ? 'e.g. Annual leave, conference' : 'e.g. Saturday clinic, hospital rounds'}
                aria-invalid={(submitted && Boolean(errors.reason)) || undefined}
                className="field"
              />
              {submitted && <FieldError>{errors.reason}</FieldError>}
            </div>
          </div>
          {(replacing || holiday) && (
            <div className="mt-3 space-y-2">
              {replacing && (
                <Alert tone="amber" icon={AlertTriangle}>
                  This replaces the existing {TYPE_META[replacing.type].label.toLowerCase()} on {formatDateShort(replacing.date)} ({replacing.reason}).
                </Alert>
              )}
              {holiday && (
                <Alert tone="sky" icon={CalendarOff}>
                  The clinic is closed that day ({holiday.name}).{' '}
                  {type === 'extra' ? 'An extra session will open it for this doctor only.' : ''}
                </Alert>
              )}
            </div>
          )}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              className="btn-secondary h-9 px-4 text-sm"
              onClick={() => {
                resetForm();
                setFormOpen(false);
              }}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary h-9 px-4 text-sm">
              Save {TYPE_META[type].label.toLowerCase()}
            </button>
          </div>
        </form>
      )}

      {upcoming.length === 0 ? (
        <EmptyState compact icon={CalendarOff} title="No upcoming exceptions" description="Usual weekly hours apply every day." />
      ) : (
        <ul className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)]" aria-label="Upcoming exceptions">
          {upcoming.map(renderRow)}
        </ul>
      )}

      {past.length > 0 && (
        <div>
          <button
            type="button"
            aria-expanded={showPast}
            onClick={() => setShowPast((v) => !v)}
            className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
          >
            {showPast ? 'Hide' : 'Show'} {past.length} past {past.length === 1 ? 'exception' : 'exceptions'}
          </button>
          {showPast && (
            <ul className="mt-2 divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] opacity-80" aria-label="Past exceptions">
              {past.map(renderRow)}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
