'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  FileText,
  HeartPulse,
  NotebookPen,
  Pill,
  Check,
  CalendarClock,
  Clock,
  History,
  Phone,
  Stethoscope,
  UserCheck,
  UserX,
  XCircle,
  Receipt,
  FilePlus2,
  CreditCard,
} from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useClinic } from '@/context/ClinicContext';
import { useBilling } from '@/context/BillingContext';
import { INVOICE_STATUS_META, lineAmount } from '@/lib/billing';
import { Appointment, AppointmentStatus, Patient } from '@/types/clinic';
import { formatDoseLine } from '@/lib/formulary';
import { SOURCE_META } from '@/lib/permissions';
import { formatTime12, relativeDayLabel } from '@/lib/dates';
import { AppointmentMessages } from '@/components/comms/AppointmentMessages';

const LIFECYCLE_ACTIONS: {
  status: AppointmentStatus;
  label: string;
  Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>;
  className: string;
}[] = [
  {
    status: 'waiting',
    label: 'Check In / Queue',
    Icon: UserCheck,
    className: 'bg-amber-500/15 text-amber-700 enabled:hover:bg-amber-500/25 dark:text-amber-300',
  },
  {
    status: 'in_consultation',
    label: 'Start Consult',
    Icon: Stethoscope,
    className: 'bg-violet-500/15 text-violet-700 enabled:hover:bg-violet-500/25 dark:text-violet-300',
  },
  {
    status: 'completed',
    label: 'Mark Completed',
    Icon: Check,
    className: 'bg-emerald-500/15 text-emerald-700 enabled:hover:bg-emerald-500/25 dark:text-emerald-300',
  },
  {
    status: 'no_show',
    label: 'Mark No-Show',
    Icon: UserX,
    className: 'bg-[var(--bg-muted)] text-[var(--text-secondary)] enabled:hover:bg-[var(--border-subtle)]',
  },
];

const CLOSED_STATUSES: AppointmentStatus[] = ['completed', 'cancelled', 'no_show'];

export function AppointmentDetailDrawer({
  appointment,
  onClose,
  onOpenConsultation,
  onReschedule,
  onCancel,
}: {
  appointment: Appointment | null;
  onClose: () => void;
  onOpenConsultation?: (apt: Appointment) => void;
  onReschedule?: (appointmentId: string) => void;
  onCancel?: (appointmentId: string) => void;
}) {
  const { today, user, patients, consultations, permissions, updateAppointmentStatus } = useClinic();
  const [showHistory, setShowHistory] = useState(false);
  const record = appointment
    ? consultations.find((c) => c.appointmentId === appointment.id)
    : undefined;
  const isDoctor = permissions.canWriteConsultation;
  const canRecordVitals = user?.role === 'nurse' || user?.role === 'admin';
  // Doctors complete visits by signing the consultation, not via a raw status change.
  const actions = isDoctor
    ? LIFECYCLE_ACTIONS.filter((a) => a.status !== 'in_consultation' && a.status !== 'completed')
    : LIFECYCLE_ACTIONS;
  const patient = appointment
    ? patients.find((p) => p.id === appointment.patientId)
    : undefined;
  const isClosed = appointment ? CLOSED_STATUSES.includes(appointment.status) : false;
  const isToday = appointment?.date === today;
  const canEditBooking = permissions.canCreateAppointments;

  return (
    <NativeDialog
      open={Boolean(appointment)}
      onClose={onClose}
      variant="drawer"
      titleId="apt-detail-title"
      title={appointment ? `${appointment.patientName}` : 'Appointment Details'}
      subtitle={
        appointment
          ? `Token ${appointment.tokenNo} · ${relativeDayLabel(appointment.date, today)} ${formatTime12(appointment.startTime)} (${appointment.durationMin}m)`
          : undefined
      }
    >
      {appointment && (
        <div className="space-y-5">
          <div className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <div>
              <p className="text-xs text-[var(--text-muted)]">Current Status</p>
              <div className="mt-1">
                <StatusBadge status={appointment.status} />
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-[var(--text-muted)]">Booked via</p>
              <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                {SOURCE_META[appointment.source].label}
              </p>
            </div>
          </div>

          {patient && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Link
                href={`/patients/${patient.id}`}
                onClick={onClose}
                className="chip font-semibold text-[var(--brand-primary)]"
              >
                Open patient profile · {patient.patientCode}
              </Link>
              {appointment.isFirstVisit && <span className="chip">First visit</span>}
              {appointment.arrivedLate && <span className="chip border-amber-300 text-amber-700 dark:text-amber-300">Arrived late</span>}
              {patient.noShowCount >= 2 && (
                <span className="chip border-amber-300 text-amber-700 dark:text-amber-300">{patient.noShowCount} past no-shows</span>
              )}
              {appointment.seriesId && <span className="chip">Recurring series</span>}
            </div>
          )}

          {appointment.status === 'cancelled' && appointment.cancelledReason && (
            <p className="rounded-xl bg-[var(--bg-muted)] px-3 py-2.5 text-xs text-[var(--text-secondary)]">
              Cancelled — {appointment.cancelledReason}
              {appointment.isLateCancellation ? ' · late cancellation' : ''}
            </p>
          )}

          {/* Persistent Allergy Warning per Spec Rule */}
          {patient && patient.allergies.length > 0 && (
            <div
              role="note"
              className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="text-xs">
                <p className="font-bold">Allergy Alert</p>
                <p className="mt-0.5">{patient.allergies.join(', ')}</p>
              </div>
            </div>
          )}

          {/* Clinical & Visit Metadata */}
          <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] p-4 text-sm">
            <div className="flex justify-between gap-4">
              <span className="shrink-0 text-[var(--text-muted)]">Doctor</span>
              <span className="font-semibold">{appointment.doctorName}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="shrink-0 text-[var(--text-muted)]">Visit Type</span>
              <span className="font-semibold">{appointment.type}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="shrink-0 text-[var(--text-muted)]">Reason</span>
              <span className="min-w-0 text-right font-medium break-words">{appointment.reason}</span>
            </div>
            {appointment.staffNotes && (
              <div className="flex justify-between gap-4">
                <span className="shrink-0 text-[var(--text-muted)]">Staff notes</span>
                <span className="min-w-0 text-right text-xs whitespace-pre-line break-words">{appointment.staffNotes}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-muted)]">Phone</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold">
                <Phone className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                {appointment.patientPhone}
              </span>
            </div>
          </div>

          {/* Vitals Snapshot if available */}
          {patient?.vitals && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <p className="mb-2.5 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                Latest Triage Vitals ({patient.vitals.recordedAt})
              </p>
              <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
                <div className="rounded-xl bg-[var(--bg-surface)] p-2">
                  <p className="text-[11px] text-[var(--text-muted)]">BP</p>
                  <p className="mt-0.5 text-xs font-bold tabular-nums">{patient.vitals.bp}</p>
                </div>
                <div className="rounded-xl bg-[var(--bg-surface)] p-2">
                  <p className="text-[11px] text-[var(--text-muted)]">Pulse</p>
                  <p className="mt-0.5 text-xs font-bold tabular-nums">{patient.vitals.pulse}</p>
                </div>
                <div className="rounded-xl bg-[var(--bg-surface)] p-2">
                  <p className="text-[11px] text-[var(--text-muted)]">Temp</p>
                  <p className="mt-0.5 text-xs font-bold tabular-nums">{patient.vitals.tempC}°C</p>
                </div>
                <div className="rounded-xl bg-[var(--bg-surface)] p-2">
                  <p className="text-[11px] text-[var(--text-muted)]">SpO2</p>
                  <p className="mt-0.5 text-xs font-bold tabular-nums">{patient.vitals.spo2}%</p>
                </div>
              </div>
            </div>
          )}

          {patient && canRecordVitals && !isClosed && (
            <VitalsRecorder key={patient.id} patient={patient} />
          )}

          {/* Visit summary once notes exist */}
          {record && (
            <div className="rounded-2xl border border-[var(--border-subtle)] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  {record.status === 'finalized' ? `Prescription · signed ${record.finalizedAt}` : 'Draft notes'}
                </p>
                {record.followUpDays ? (
                  <span className="rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-primary)]">
                    Follow-up in {record.followUpDays}d
                  </span>
                ) : null}
              </div>
              {record.diagnoses.length > 0 && (
                <p className="mt-2 text-sm font-semibold">{record.diagnoses.join('; ')}</p>
              )}
              {record.prescription.length > 0 ? (
                <ul className="mt-2 space-y-1.5">
                  {record.prescription.map((item) => (
                    <li key={item.id} className="flex items-start gap-2 text-xs">
                      <Pill className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
                      <span>
                        <strong>{item.name}</strong>{' '}
                        <span className="text-[var(--text-muted)]">{formatDoseLine(item)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-xs text-[var(--text-muted)]">No medicines prescribed.</p>
              )}
              {record.status === 'finalized' && onOpenConsultation && (
                <button
                  type="button"
                  onClick={() => onOpenConsultation(appointment)}
                  className="btn-secondary mt-3 h-9 w-full text-xs"
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  View &amp; print prescription
                </button>
              )}
            </div>
          )}

          {permissions.canBill && <BillingBlock appointment={appointment} onNavigate={onClose} />}

          <AppointmentMessages appointment={appointment} />

          {/* Doctor: consultation entry point */}
          {isDoctor && onOpenConsultation && !isClosed && isToday && (
            <button
              type="button"
              onClick={() => onOpenConsultation(appointment)}
              className="btn-primary h-11 w-full text-sm"
            >
              {appointment.status === 'in_consultation' ? (
                <NotebookPen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Stethoscope className="h-4 w-4" aria-hidden="true" />
              )}
              {appointment.status === 'in_consultation'
                ? 'Continue notes & prescription'
                : record?.status === 'draft'
                  ? 'Resume consultation'
                  : 'Start consultation'}
            </button>
          )}

          {/* Reschedule */}
          {canEditBooking && !isClosed && appointment.status !== 'in_consultation' && onReschedule && (
            <button
              type="button"
              onClick={() => onReschedule(appointment.id)}
              className="btn-secondary h-10 w-full text-xs"
            >
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              Reschedule or change doctor
            </button>
          )}

          {/* Quick Lifecycle Actions */}
          <div className="space-y-2 pt-2">
            <p className="text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Update Lifecycle
            </p>
            <div className="grid grid-cols-2 gap-2">
              {actions.map(({ status, label, Icon, className }) => {
                const isCurrent = appointment.status === status;
                return (
                  <button
                    key={status}
                    type="button"
                    title={!isToday ? 'Only available on the day of the visit' : undefined}
                    disabled={isCurrent || isClosed || !isToday}
                    aria-pressed={isCurrent}
                    onClick={() => {
                      updateAppointmentStatus(appointment.id, status);
                      onClose();
                    }}
                    className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${className}`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isCurrent ? `${label} ✓` : label}</span>
                  </button>
                );
              })}
            </div>
            {!isClosed && canEditBooking && appointment.status !== 'in_consultation' && (
              <button
                type="button"
                onClick={() => {
                  if (onCancel) onCancel(appointment.id);
                  else updateAppointmentStatus(appointment.id, 'cancelled');
                  onClose();
                }}
                className="mt-1 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-800/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
              >
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cancel appointment…</span>
              </button>
            )}
            {isClosed && (
              <p className="rounded-xl bg-[var(--bg-muted)] px-3 py-2.5 text-xs text-[var(--text-secondary)]">
                This visit is {appointment.status === 'completed' ? 'completed' : 'closed'}. No further status changes are available.
              </p>
            )}
          </div>

          {appointment.events && appointment.events.length > 0 && (
            <div className="rounded-2xl border border-[var(--border-subtle)] p-3.5">
              <button
                type="button"
                aria-expanded={showHistory}
                onClick={() => setShowHistory((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase"
              >
                <span className="inline-flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5" aria-hidden="true" /> History ({appointment.events.length})
                </span>
                <span className="normal-case tracking-normal text-[var(--brand-primary)]">{showHistory ? 'Hide' : 'Show'}</span>
              </button>
              {showHistory && (
                <ol className="mt-3 space-y-2 border-l border-[var(--border-subtle)] pl-3">
                  {[...appointment.events].reverse().map((ev, i) => (
                    <li key={i} className="text-xs">
                      <p className="font-medium text-[var(--text-primary)]">{ev.label}</p>
                      <p className="text-[var(--text-muted)]">
                        {ev.at} · {ev.actor}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}

          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Status changes sync to the patient mobile app in under 1 second.</span>
          </div>
        </div>
      )}
    </NativeDialog>
  );
}

/** Compact billing status for front-desk roles (canBill). */
function BillingBlock({ appointment, onNavigate }: { appointment: Appointment; onNavigate: () => void }) {
  const { rowForAppointment, suggestLinesForAppointment, money } = useBilling();
  const row = rowForAppointment(appointment.id);
  const closedWithoutVisit = appointment.status === 'cancelled' || appointment.status === 'no_show' || appointment.status === 'rescheduled';
  if (!row && closedWithoutVisit) return null;

  const heading = (
    <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
      <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
      Billing
    </p>
  );

  if (row) {
    const meta = INVOICE_STATUS_META[row.status];
    const live = row.invoice.lifecycle === 'issued';
    return (
      <div className="rounded-2xl border border-[var(--border-subtle)] p-4">
        <div className="flex items-center justify-between gap-2">
          {heading}
          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ring-1 ring-inset ${meta.className}`}>
            {meta.label}
          </span>
        </div>
        <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
          <span className="font-mono font-semibold">{row.invoice.number}</span>
          <span className="tabular-nums">
            <span className="text-[var(--text-muted)]">Total </span>
            <span className="font-semibold">{money(row.totals.total)}</span>
            {live && (
              <>
                <span className="text-[var(--text-muted)]"> · Due </span>
                <span className={row.totals.balance > 0 ? 'font-semibold text-rose-700 dark:text-rose-300' : 'font-semibold'}>
                  {money(row.totals.balance)}
                </span>
              </>
            )}
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Link
            href={`/billing/${row.invoice.id}`}
            onClick={onNavigate}
            className={`btn-secondary h-9 text-xs ${live && row.totals.balance > 0 ? '' : 'col-span-2'}`}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            View invoice
          </Link>
          {live && row.totals.balance > 0 && (
            <Link href={`/billing/${row.invoice.id}?pay=1`} onClick={onNavigate} className="btn-primary h-9 text-xs">
              <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
              Take payment
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (appointment.status === 'completed') {
    return (
      <div className="rounded-2xl border border-[var(--border-subtle)] p-4">
        {heading}
        <p className="mt-1.5 text-xs text-[var(--text-secondary)]">This visit hasn’t been billed yet.</p>
        <Link href={`/billing/new?appointment=${appointment.id}`} onClick={onNavigate} className="btn-primary mt-3 h-9 w-full text-xs">
          <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
          Create invoice
        </Link>
      </div>
    );
  }

  const expected = suggestLinesForAppointment(appointment.id).reduce((sum, l) => sum + lineAmount(l), 0);
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-[var(--border-subtle)] px-4 py-3">
      {heading}
      <p className="text-xs text-[var(--text-secondary)]">
        Expected fee <span className="font-semibold text-[var(--text-primary)] tabular-nums">{money(expected)}</span>
      </p>
    </div>
  );
}

/** Inline triage form for nurses: records vitals onto the patient chart. */
function VitalsRecorder({ patient }: { patient: Patient }) {
  const { recordVitals } = useClinic();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    bp: patient.vitals?.bp ?? '',
    pulse: patient.vitals ? String(patient.vitals.pulse) : '',
    tempC: patient.vitals ? String(patient.vitals.tempC) : '',
    spo2: patient.vitals ? String(patient.vitals.spo2) : '',
    weightKg: patient.vitals ? String(patient.vitals.weightKg) : '',
  });

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-secondary h-10 w-full text-xs">
        <HeartPulse className="h-4 w-4 text-rose-500" aria-hidden="true" />
        {patient.vitals ? 'Update triage vitals' : 'Record triage vitals'}
      </button>
    );
  }

  const save = () => {
    if (!/^\d{2,3}\/\d{2,3}$/.test(form.bp.trim())) {
      setError('Enter blood pressure as systolic/diastolic, e.g. 120/80.');
      return;
    }
    const pulse = Number(form.pulse);
    const tempC = Number(form.tempC);
    const spo2 = Number(form.spo2);
    if (!pulse || !tempC || !spo2) {
      setError('Pulse, temperature and SpO₂ are required.');
      return;
    }
    const now = new Date();
    recordVitals(patient.id, {
      bp: form.bp.trim(),
      pulse,
      tempC,
      spo2,
      weightKg: Number(form.weightKg) || patient.vitals?.weightKg || 0,
      recordedAt: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    });
    setError('');
    setOpen(false);
  };

  const fields = [
    { key: 'bp', label: 'BP (mmHg)', placeholder: '120/80' },
    { key: 'pulse', label: 'Pulse (/min)', placeholder: '72' },
    { key: 'tempC', label: 'Temp (°C)', placeholder: '36.8' },
    { key: 'spo2', label: 'SpO₂ (%)', placeholder: '98' },
    { key: 'weightKg', label: 'Weight (kg)', placeholder: '70' },
  ] as const;

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] p-4">
      <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
        <HeartPulse className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
        Record triage vitals
      </p>
      <div className="grid grid-cols-2 gap-2.5">
        {fields.map((f) => (
          <label key={f.key} className="block text-[11px] font-semibold text-[var(--text-secondary)]">
            {f.label}
            <input
              inputMode={f.key === 'bp' ? 'text' : 'decimal'}
              value={form[f.key]}
              placeholder={f.placeholder}
              onChange={(e) => {
                setForm({ ...form, [f.key]: e.target.value });
                setError('');
              }}
              className="field mt-1 h-9"
            />
          </label>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={() => setOpen(false)} className="btn-secondary h-9 px-4 text-xs">
          Cancel
        </button>
        <button type="button" onClick={save} className="btn-primary h-9 px-4 text-xs">
          Save vitals
        </button>
      </div>
    </div>
  );
}
