'use client';

import React, { useState } from 'react';
import { AlertTriangle, XCircle } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, FieldLabel, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { formatDateShort, formatTime12, minutesUntil } from '@/lib/dates';

export const CANCEL_REASONS = ['Patient request', 'Doctor unavailable', 'Clinic closed', 'Duplicate booking', 'Other'] as const;

export function CancelAppointmentDialog({ appointmentId, onClose }: { appointmentId: string | null; onClose: () => void }) {
  const { appointments } = useClinic();
  const apt = appointments.find((a) => a.id === appointmentId);
  return (
    <NativeDialog
      open={Boolean(appointmentId && apt)}
      onClose={onClose}
      titleId="cancel-apt-title"
      title="Cancel appointment"
      maxWidthClass="max-w-md"
    >
      {apt && <CancelForm key={apt.id} appointmentId={apt.id} onDone={onClose} />}
    </NativeDialog>
  );
}

function CancelForm({ appointmentId, onDone }: { appointmentId: string; onDone: () => void }) {
  const { appointments, settings, cancelAppointment } = useClinic();
  const apt = appointments.find((a) => a.id === appointmentId)!;
  const [reason, setReason] = useState<string>('Patient request');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const late = minutesUntil(apt.date, apt.startTime) < settings.cancellationCutoffMin;

  const submit = () => {
    if (reason === 'Other' && !note.trim()) return setError('Add a short note explaining the reason.');
    const res = cancelAppointment(apt.id, reason, note.trim() || undefined);
    if (!res.ok) return setError(res.error ?? 'Could not cancel.');
    onDone();
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--text-secondary)]">
        <strong className="text-[var(--text-primary)]">{apt.patientName}</strong> · {formatDateShort(apt.date)} at {formatTime12(apt.startTime)} with{' '}
        {apt.doctorName}
      </p>
      {late && (
        <Alert icon={AlertTriangle}>
          Inside the {Math.round(settings.cancellationCutoffMin / 60)}-hour cancellation window — this will be recorded as a late cancellation.
        </Alert>
      )}
      {error && <Alert tone="rose">{error}</Alert>}
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Reason</legend>
        <div className="flex flex-wrap gap-2">
          {CANCEL_REASONS.map((r) => (
            <label key={r} className={cx('chip cursor-pointer', reason === r && 'chip-on')}>
              <input type="radio" className="sr-only" name="cancel-reason" checked={reason === r} onChange={() => setReason(r)} />
              {r}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <FieldLabel htmlFor="cancel-note" required={reason === 'Other'}>
          Note
        </FieldLabel>
        <textarea id="cancel-note" rows={2} className="field h-auto py-2" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <p className="text-xs text-[var(--text-muted)]">The patient is notified and the slot opens for the waitlist.</p>
      <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
        <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onDone}>
          Keep appointment
        </button>
        <button
          type="button"
          onClick={submit}
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700"
        >
          <XCircle className="h-4 w-4" aria-hidden="true" /> Cancel appointment
        </button>
      </div>
    </div>
  );
}
