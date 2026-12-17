'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  ClipboardList,
  FlaskConical,
  HeartPulse,
  History,
  Lock,
  NotebookPen,
  MessageSquareText,
  Pill,
  Plus,
  Printer,
  RotateCcw,
  Save,
  ShieldCheck,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { MedicinePicker } from '@/components/consultation/MedicinePicker';
import { PrescriptionDocument } from '@/components/consultation/PrescriptionDocument';
import { useClinic } from '@/context/ClinicContext';
import { printElement } from '@/lib/print';
import {
  Appointment,
  ConsultationRecord,
  ConsultationVitals,
  FrequencyCode,
  Medicine,
  MedicineTiming,
  Patient,
  PrescriptionItem,
} from '@/types/clinic';
import {
  ADVICE_SNIPPETS,
  COMMON_DIAGNOSES,
  COMMON_LAB_TESTS,
  DURATION_PRESETS,
  FOLLOW_UP_PRESETS,
  FREQUENCY_OPTIONS,
  TIMING_OPTIONS,
  addDays,
  checkAllergyRisk,
  doseUnit,
  formatLongDate,
  parseDose,
  suggestQuantity,
} from '@/lib/formulary';

const PRINT_ID = 'rx-print-root';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function emptyRecord(apt: Appointment, patient?: Patient): ConsultationRecord {
  return {
    id: `cons-${apt.id}`,
    appointmentId: apt.id,
    patientId: apt.patientId,
    patientName: apt.patientName,
    doctorId: apt.doctorId,
    doctorName: apt.doctorName,
    tokenNo: apt.tokenNo,
    status: 'draft',
    chiefComplaint: apt.reason,
    examinationNotes: '',
    vitals: {
      bp: patient?.vitals?.bp ?? '',
      pulse: patient?.vitals ? String(patient.vitals.pulse) : '',
      tempC: patient?.vitals ? String(patient.vitals.tempC) : '',
      spo2: patient?.vitals ? String(patient.vitals.spo2) : '',
      weightKg: patient?.vitals ? String(patient.vitals.weightKg) : '',
    },
    diagnoses: [],
    prescription: [],
    labOrders: [],
    advice: '',
    privateRemarks: '',
    followUpDays: null,
    updatedAt: '',
  };
}

function itemFromMedicine(m: Medicine): PrescriptionItem {
  const base = m.defaultRx ?? {
    dose: '1',
    frequency: 'BD' as FrequencyCode,
    timing: 'After food' as MedicineTiming,
    durationDays: 5,
  };
  const draft = {
    form: m.form,
    dose: base.dose,
    frequency: base.frequency,
    durationDays: base.durationDays,
  };
  return {
    id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    medicineId: m.id,
    name: m.name,
    generic: m.generic,
    form: m.form,
    strength: m.strength,
    allergyClasses: m.allergyClasses,
    dose: base.dose,
    frequency: base.frequency,
    timing: base.timing,
    durationDays: base.durationDays,
    quantity: suggestQuantity(draft),
    instructions: base.instructions ?? '',
  };
}

type VitalKey = keyof ConsultationVitals;

function vitalFlag(key: VitalKey, raw: string): 'high' | 'low' | null {
  if (!raw) return null;
  if (key === 'bp') {
    const [sys, dia] = raw.split('/').map((n) => Number(n));
    if (!sys || !dia) return null;
    if (sys >= 140 || dia >= 90) return 'high';
    if (sys < 90 || dia < 60) return 'low';
    return null;
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  if (key === 'pulse') return n > 100 ? 'high' : n < 50 ? 'low' : null;
  if (key === 'tempC') return n >= 37.5 ? 'high' : n < 35.5 ? 'low' : null;
  if (key === 'spo2') return n < 95 ? 'low' : null;
  return null;
}

function validate(record: ConsultationRecord, allergies: string[]): string[] {
  const errors: string[] = [];
  if (!record.chiefComplaint.trim()) errors.push('Add the chief complaint.');
  if (record.diagnoses.length === 0) errors.push('Add at least one diagnosis.');
  record.prescription.forEach((item) => {
    if (parseDose(item.dose) <= 0) errors.push(`${item.name}: enter a valid dose.`);
    if (item.frequency !== 'STAT' && (!item.durationDays || item.durationDays < 1)) {
      errors.push(`${item.name}: enter the duration in days.`);
    }
    if (!item.quantity.trim()) errors.push(`${item.name}: enter the quantity to dispense.`);
    const risk = checkAllergyRisk(item, allergies);
    if (risk?.level === 'contraindicated' && !item.allergyOverride) {
      errors.push(`${item.name}: patient is allergic to ${risk.allergy}. Remove it or confirm the override.`);
    }
  });
  return errors;
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export function ConsultationWorkspace({
  appointmentId,
  onClose,
}: {
  appointmentId: string | null;
  onClose: () => void;
}) {
  const {
    appointments,
    user,
    patients,
    allDoctors: doctors,
    medicines,
    consultations,
    messages,
    permissions,
    addMedicine,
    saveConsultationDraft,
    finalizeConsultation,
    amendConsultation,
    pushToast,
  } = useClinic();

  const appointment = appointments.find((a) => a.id === appointmentId) ?? null;
  const patient = appointment ? patients.find((p) => p.id === appointment.patientId) : undefined;
  const doctor = appointment ? doctors.find((d) => d.id === appointment.doctorId) : undefined;
  const existing = appointment
    ? consultations.find((c) => c.appointmentId === appointment.id)
    : undefined;

  // Signed notes are locked; the signing doctor can amend them (original kept in history).
  const [amending, setAmending] = useState(false);
  const [amendReason, setAmendReason] = useState('');
  const canAmend =
    existing?.status === 'finalized' && permissions.canWriteConsultation && user?.doctorId === existing.doctorId;
  const readOnly = (existing?.status === 'finalized' && !amending) || !permissions.canWriteConsultation;

  // Form state is (re)initialised whenever a different appointment is opened.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [record, setRecord] = useState<ConsultationRecord | null>(null);
  const [step, setStep] = useState<'edit' | 'review'>('edit');
  const [dirty, setDirty] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [diagnosisQuery, setDiagnosisQuery] = useState('');
  const [labQuery, setLabQuery] = useState('');
  const [customFollowUp, setCustomFollowUp] = useState('');

  if (appointment && loadedFor !== appointment.id) {
    setLoadedFor(appointment.id);
    setAmending(false);
    setAmendReason('');
    setRecord(existing ? structuredClone(existing) : emptyRecord(appointment, patient));
    setStep(existing?.status === 'finalized' || !permissions.canWriteConsultation ? 'review' : 'edit');
    setDirty(false);
    setShowErrors(false);
    setDiagnosisQuery('');
    setLabQuery('');
    setCustomFollowUp('');
  } else if (!appointment && loadedFor !== null) {
    setLoadedFor(null);
    setRecord(null);
  }

  const allergies = useMemo(() => patient?.allergies ?? [], [patient]);
  const errors = record ? validate(record, allergies) : [];

  const history = useMemo(
    () =>
      appointment
        ? consultations.filter(
            (c) =>
              c.patientId === appointment.patientId &&
              c.appointmentId !== appointment.id &&
              c.status === 'finalized'
          )
        : [],
    [appointment, consultations]
  );

  const patientMessages = useMemo(
    () => (appointment ? messages.filter((m) => m.patientId === appointment.patientId) : []),
    [appointment, messages]
  );

  // Doctor's most-prescribed medicines first, then the formulary order.
  const suggestedIds = useMemo(() => {
    if (!appointment) return [];
    const counts = new Map<string, number>();
    consultations
      .filter((c) => c.doctorId === appointment.doctorId)
      .forEach((c) => c.prescription.forEach((p) => counts.set(p.medicineId, (counts.get(p.medicineId) ?? 0) + 1)));
    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
    const fallback = [
      'med-paracetamol-650',
      'med-cetirizine-10',
      'med-amoxicillin-500',
      'med-azithromycin-500',
      'med-pantoprazole-40',
      'med-salbutamol-inh',
      'med-dextromethorphan-syr',
      'med-amlodipine-5',
    ];
    return [...new Set([...ranked, ...fallback])];
  }, [appointment, consultations]);

  /* ---------------- state updaters ---------------- */

  const update = (patch: Partial<ConsultationRecord>) => {
    setRecord((r) => (r ? { ...r, ...patch } : r));
    setDirty(true);
  };

  const updateItem = (id: string, patch: Partial<PrescriptionItem>) => {
    setRecord((r) => {
      if (!r) return r;
      return {
        ...r,
        prescription: r.prescription.map((item) => {
          if (item.id !== id) return item;
          const next = { ...item, ...patch };
          if (!next.quantityEdited && !('quantity' in patch)) {
            next.quantity = suggestQuantity(next);
          }
          return next;
        }),
      };
    });
    setDirty(true);
  };

  const addItem = (m: Medicine) => {
    if (!record) return;
    if (record.prescription.some((p) => p.medicineId === m.id)) {
      pushToast({ title: `${m.name} is already on this prescription`, variant: 'info' });
      return;
    }
    const sameGeneric = record.prescription.find(
      (p) => p.generic.toLowerCase() === m.generic.toLowerCase()
    );
    if (sameGeneric) {
      pushToast({
        title: 'Duplicate therapy',
        description: `${m.name} has the same ingredient as ${sameGeneric.name}.`,
        variant: 'warning',
      });
    }
    update({ prescription: [...record.prescription, itemFromMedicine(m)] });
  };

  const removeItem = (id: string) => {
    if (!record) return;
    update({ prescription: record.prescription.filter((p) => p.id !== id) });
  };

  const repeatPrescription = (source: ConsultationRecord) => {
    if (!record) return;
    const existingIds = new Set(record.prescription.map((p) => p.medicineId));
    const copies = source.prescription
      .filter((p) => !existingIds.has(p.medicineId))
      .map((p) => ({
        ...p,
        id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        allergyOverride: false,
      }));
    update({ prescription: [...record.prescription, ...copies] });
    pushToast({
      title: copies.length ? `Copied ${copies.length} medicine(s)` : 'Nothing new to copy',
      description: copies.length ? 'Review doses and durations before signing.' : undefined,
      variant: 'info',
    });
  };

  const addDiagnosis = (value: string) => {
    const v = value.trim();
    if (!record || !v) return;
    if (!record.diagnoses.some((d) => d.toLowerCase() === v.toLowerCase())) {
      update({ diagnoses: [...record.diagnoses, v] });
    }
    setDiagnosisQuery('');
  };

  const toggleLab = (test: string) => {
    if (!record) return;
    const has = record.labOrders.includes(test);
    update({ labOrders: has ? record.labOrders.filter((t) => t !== test) : [...record.labOrders, test] });
  };

  const appendAdvice = (snippet: string) => {
    if (!record) return;
    if (record.advice.includes(snippet)) return;
    update({ advice: record.advice ? `${record.advice.trimEnd()}\n${snippet}` : snippet });
  };

  /* ---------------- lifecycle ---------------- */

  const handleClose = () => {
    if (record && dirty && !readOnly && !amending) {
      saveConsultationDraft(record);
    }
    onClose();
  };

  const handleSaveDraft = () => {
    if (!record) return;
    saveConsultationDraft(record);
    setDirty(false);
  };

  const goToReview = () => {
    setShowErrors(true);
    if (errors.length) return;
    if (record && dirty && !amending) {
      saveConsultationDraft(record, { silent: true });
      setDirty(false);
    }
    setStep('review');
  };

  const handleSign = () => {
    if (!record || errors.length) return;
    if (amending) {
      if (amendReason.trim().length < 5) {
        pushToast({ title: 'Reason required', description: 'Say briefly why the signed note is being amended.', variant: 'warning' });
        return;
      }
      amendConsultation(record, amendReason.trim());
      setAmending(false);
      setDirty(false);
      onClose();
      return;
    }
    finalizeConsultation(record);
    setDirty(false);
    onClose();
  };

  const startAmend = () => {
    if (existing) setRecord(structuredClone(existing));
    setAmending(true);
    setStep('edit');
  };

  const handlePrint = () => {
    if (record) printElement(PRINT_ID, `Prescription · ${record.patientName} · ${record.tokenNo}`);
  };

  /* ---------------- derived diagnosis suggestions ---------------- */

  const diagnosisSuggestions = useMemo(() => {
    const q = diagnosisQuery.trim().toLowerCase();
    const chosen = new Set(record?.diagnoses.map((d) => d.toLowerCase()));
    const conditionHints = patient?.chronicConditions ?? [];
    return [...new Set([...conditionHints, ...COMMON_DIAGNOSES])]
      .filter((d) => !chosen.has(d.toLowerCase()))
      .filter((d) => !q || d.toLowerCase().includes(q))
      .slice(0, q ? 8 : 6);
  }, [diagnosisQuery, patient, record?.diagnoses]);

  /* ---------------- render ---------------- */

  const title = appointment ? `Consultation · ${appointment.patientName}` : 'Consultation';

  const subtitle = appointment ? (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="font-mono text-xs font-bold text-[var(--brand-primary)]">{appointment.tokenNo}</span>
      <span>
        {appointment.type} · {appointment.startTime} · {appointment.doctorName}
      </span>
      {existing?.status === 'finalized' ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          <ShieldCheck className="h-3 w-3" aria-hidden="true" /> Signed {existing.finalizedAt}
        </span>
      ) : existing?.status === 'draft' ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
          Draft saved {existing.updatedAt}
        </span>
      ) : null}
    </span>
  ) : undefined;

  const footer = record ? (
    step === 'edit' ? (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--text-muted)]">
          {showErrors && errors.length > 0 ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              {errors.length} {errors.length === 1 ? 'item needs' : 'items need'} attention before signing
            </span>
          ) : dirty ? (
            'Unsaved changes — saved as a draft automatically when you close.'
          ) : (
            `${record.prescription.length} ${record.prescription.length === 1 ? 'medicine' : 'medicines'} · ${record.diagnoses.length} diagnosis`
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          {amending ? (
            <button
              type="button"
              onClick={() => {
                setAmending(false);
                if (existing) setRecord(structuredClone(existing));
                setDirty(false);
                setStep('review');
              }}
              className="btn-secondary h-10 px-4 text-xs"
            >
              Discard amendment
            </button>
          ) : (
          <button type="button" onClick={handleSaveDraft} className="btn-secondary h-10 px-4 text-xs">
            <Save className="h-4 w-4" aria-hidden="true" />
            Save draft
          </button>
          )}
          <button type="button" onClick={goToReview} className="btn-primary h-10 px-5 text-xs">
            Review prescription
          </button>
        </div>
      </div>
    ) : (
      <div className="flex flex-wrap items-center justify-between gap-3">
        {readOnly ? (
          <p className="text-xs text-[var(--text-muted)]">
            {existing?.status === 'finalized'
              ? 'This prescription is signed and has been sent to the patient app.'
              : 'Read-only view.'}
          </p>
        ) : (
          <button type="button" onClick={() => setStep('edit')} className="btn-secondary h-10 px-4 text-xs">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to edit
          </button>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handlePrint} className="btn-secondary h-10 px-4 text-xs">
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print
          </button>
          {readOnly && canAmend && (
            <button type="button" onClick={startAmend} className="btn-secondary h-10 px-4 text-xs">
              <NotebookPen className="h-4 w-4" aria-hidden="true" />
              Amend note
            </button>
          )}
          {readOnly ? (
            <button type="button" onClick={onClose} className="btn-primary h-10 px-5 text-xs">
              Done
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSign}
              disabled={errors.length > 0}
              className="btn-primary h-10 bg-emerald-600 px-5 text-xs hover:bg-emerald-700"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {amending ? 'Sign amendment' : <>Sign &amp; complete visit</>}
            </button>
          )}
        </div>
      </div>
    )
  ) : null;

  return (
    <NativeDialog
      open={Boolean(appointment)}
      onClose={handleClose}
      titleId="consultation-title"
      title={title}
      subtitle={subtitle}
      maxWidthClass="max-w-7xl"
      heightClass="h-[calc(100dvh-2rem)]"
      footer={footer}
    >
      {appointment && record && step === 'review' && (
        <div className="space-y-4">
          {!readOnly && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs text-[var(--text-secondary)]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
              <p>
                {amending
                  ? 'You are amending a signed note. The original version stays in the record history and the patient app gets the updated prescription.'
                  : 'Check the prescription below. Signing completes the visit, sends the prescription to the patient app, creates any test orders and books the first free follow-up slot. Private remarks are not included.'}
              </p>
            </div>
          )}
          {amending && (
            <div className="mx-auto max-w-3xl">
              <label htmlFor="amend-reason" className="mb-1.5 block text-sm font-semibold">
                Reason for amendment <span className="text-rose-500">*</span>
              </label>
              <input
                id="amend-reason"
                className="field"
                value={amendReason}
                onChange={(e) => setAmendReason(e.target.value)}
                placeholder="e.g. Corrected dose of paracetamol"
              />
            </div>
          )}
          {existing?.amendments && existing.amendments.length > 0 && (
            <div className="mx-auto max-w-3xl rounded-2xl border border-[var(--border-subtle)] p-4 text-xs">
              <p className="font-bold tracking-wider text-[var(--text-muted)] uppercase">Amendment history</p>
              <ul className="mt-2 space-y-1.5">
                {[...existing.amendments].reverse().map((a) => (
                  <li key={a.version + a.at} className="text-[var(--text-secondary)]">
                    v{a.version} replaced {a.at} by {a.by} — {a.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <PrescriptionDocument record={record} patient={patient} doctor={doctor} printId={PRINT_ID} />
          {permissions.canViewClinicalNotes && record.privateRemarks && (
            <div className="mx-auto max-w-3xl rounded-2xl border border-dashed border-[var(--border-strong)] p-4 text-sm">
              <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Private remarks (not printed)
              </p>
              <p className="mt-1 whitespace-pre-line text-[var(--text-secondary)]">{record.privateRemarks}</p>
            </div>
          )}
        </div>
      )}

      {appointment && record && step === 'edit' && (
        <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* ---------- Patient context rail ---------- */}
          <aside aria-label="Patient summary" className="space-y-4 lg:sticky lg:top-0 lg:self-start">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0f9d8a] to-[#1b3b4b] text-base font-bold text-white">
                  {appointment.patientName
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-bold">{appointment.patientName}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {patient ? `${patient.age}y · ${patient.sex} · ${patient.bloodGroup}` : `${appointment.patientAge}y`}
                  </p>
                </div>
              </div>
              <dl className="mt-3 space-y-1.5 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">Patient ID</dt>
                  <dd className="font-mono font-semibold">{patient?.patientCode ?? '—'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">Reason for visit</dt>
                  <dd className="text-right font-medium">{appointment.reason}</dd>
                </div>
                {patient && patient.chronicConditions.length > 0 && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-[var(--text-muted)]">Conditions</dt>
                    <dd className="text-right font-medium">{patient.chronicConditions.join(', ')}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">Last visit</dt>
                  <dd className="font-medium">{patient?.lastVisit ?? '—'}</dd>
                </div>
              </dl>
            </div>

            <div
              role="note"
              className={`rounded-2xl border p-3.5 text-xs ${
                allergies.length
                  ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <p className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                {allergies.length ? 'Allergies' : 'No known allergies'}
              </p>
              {allergies.length > 0 && <p className="mt-0.5">{allergies.join(', ')}</p>}
            </div>

            {patientMessages.length > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
                <p className="flex items-center gap-1.5 font-bold">
                  <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                  Patient message
                </p>
                {patientMessages.map((m) => (
                  <p key={m.id} className="mt-1">
                    <span className="font-semibold">{m.subject}:</span> {m.preview}
                  </p>
                ))}
              </div>
            )}

            <div className="rounded-2xl border border-[var(--border-subtle)] p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                <History className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                Previous prescriptions
              </p>
              {history.length === 0 ? (
                <p className="mt-1 text-xs text-[var(--text-muted)]">No earlier prescriptions in CareDesk.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {history.map((h) => (
                    <li key={h.id} className="rounded-xl bg-[var(--bg-canvas)] p-2.5 text-xs">
                      <p className="font-semibold">
                        {h.tokenNo} · {h.doctorName}
                      </p>
                      <p className="text-[var(--text-muted)]">{h.diagnoses.join(', ') || '—'}</p>
                      {h.prescription.length > 0 && (
                        <>
                          <p className="mt-1 text-[var(--text-secondary)]">
                            {h.prescription.map((p) => p.name).join(', ')}
                          </p>
                          <button
                            type="button"
                            onClick={() => repeatPrescription(h)}
                            className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--brand-primary)] hover:underline"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            Repeat medicines
                          </button>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>

          {/* ---------- Main clinical form ---------- */}
          <div className="min-w-0 space-y-6">
            {showErrors && errors.length > 0 && (
              <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200">
                <p className="font-bold">Before you can sign:</p>
                <ul className="mt-1 list-inside list-disc text-xs">
                  {errors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* 1. Complaint & examination */}
            <section aria-labelledby="sec-complaint" className="space-y-3">
              <SectionHeading id="sec-complaint" icon={<Stethoscope className="h-4 w-4" />} step={1}>
                Complaints &amp; examination
              </SectionHeading>
              <div className="grid gap-3 md:grid-cols-2">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Chief complaint <span className="text-rose-500">*</span>
                  <textarea
                    rows={3}
                    value={record.chiefComplaint}
                    onChange={(e) => update({ chiefComplaint: e.target.value })}
                    className="field mt-1 h-auto py-2.5"
                    placeholder="Symptoms, onset and duration"
                  />
                </label>
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Examination findings
                  <textarea
                    rows={3}
                    value={record.examinationNotes}
                    onChange={(e) => update({ examinationNotes: e.target.value })}
                    className="field mt-1 h-auto py-2.5"
                    placeholder="e.g. Chest: bilateral scattered wheeze, no crepitations"
                  />
                </label>
              </div>
            </section>

            {/* 2. Vitals */}
            <section aria-labelledby="sec-vitals" className="space-y-3">
              <SectionHeading
                id="sec-vitals"
                icon={<HeartPulse className="h-4 w-4" />}
                step={2}
                hint={patient?.vitals ? `Triage at ${patient.vitals.recordedAt}` : 'Not recorded at triage'}
              >
                Vitals
              </SectionHeading>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {(
                  [
                    { key: 'bp', label: 'BP', unit: 'mmHg', placeholder: '120/80', mode: 'text' },
                    { key: 'pulse', label: 'Pulse', unit: '/min', placeholder: '72', mode: 'numeric' },
                    { key: 'tempC', label: 'Temp', unit: '°C', placeholder: '36.8', mode: 'decimal' },
                    { key: 'spo2', label: 'SpO₂', unit: '%', placeholder: '98', mode: 'numeric' },
                    { key: 'weightKg', label: 'Weight', unit: 'kg', placeholder: '70', mode: 'decimal' },
                  ] as const
                ).map((f) => {
                  const flag = vitalFlag(f.key, record.vitals[f.key]);
                  return (
                    <label key={f.key} className="block text-xs font-semibold text-[var(--text-secondary)]">
                      <span className="flex items-center justify-between">
                        {f.label}
                        {flag && (
                          <span
                            className={`rounded-full px-1.5 text-[10px] font-bold ${
                              flag === 'high'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                                : 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300'
                            }`}
                          >
                            {flag === 'high' ? 'High' : 'Low'}
                          </span>
                        )}
                      </span>
                      <span className="relative mt-1 block">
                        <input
                          inputMode={f.mode}
                          value={record.vitals[f.key]}
                          onChange={(e) => update({ vitals: { ...record.vitals, [f.key]: e.target.value } })}
                          placeholder={f.placeholder}
                          className={`field pr-12 tabular-nums ${flag ? 'border-rose-300 dark:border-rose-700' : ''}`}
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-[var(--text-muted)]">
                          {f.unit}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </section>

            {/* 3. Diagnosis */}
            <section aria-labelledby="sec-diagnosis" className="space-y-3">
              <SectionHeading id="sec-diagnosis" icon={<ClipboardList className="h-4 w-4" />} step={3}>
                Diagnosis <span className="text-rose-500">*</span>
              </SectionHeading>
              {record.diagnoses.length > 0 && (
                <ul className="flex flex-wrap gap-2" aria-label="Selected diagnoses">
                  {record.diagnoses.map((d) => (
                    <li
                      key={d}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] py-1 pl-3 pr-1.5 text-xs font-semibold text-[var(--brand-primary)]"
                    >
                      {d}
                      <button
                        type="button"
                        onClick={() => update({ diagnoses: record.diagnoses.filter((x) => x !== d) })}
                        aria-label={`Remove diagnosis ${d}`}
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full hover:bg-[var(--brand-primary)]/15"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2">
                <input
                  value={diagnosisQuery}
                  onChange={(e) => setDiagnosisQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addDiagnosis(diagnosisQuery);
                    }
                  }}
                  aria-label="Add diagnosis"
                  placeholder="Type a diagnosis and press Enter, or pick a suggestion"
                  className="field"
                />
                <button
                  type="button"
                  onClick={() => addDiagnosis(diagnosisQuery)}
                  disabled={!diagnosisQuery.trim()}
                  className="btn-secondary h-10 shrink-0 px-3 text-xs"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add
                </button>
              </div>
              {diagnosisSuggestions.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {diagnosisSuggestions.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => addDiagnosis(d)}
                      className="chip"
                    >
                      + {d}
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* 4. Prescription */}
            <section aria-labelledby="sec-rx" className="space-y-3">
              <SectionHeading
                id="sec-rx"
                icon={<Pill className="h-4 w-4" />}
                step={4}
                hint={`${record.prescription.length} ${record.prescription.length === 1 ? 'medicine' : 'medicines'}`}
              >
                Prescription
              </SectionHeading>

              <MedicinePicker
                medicines={medicines}
                selectedIds={record.prescription.map((p) => p.medicineId)}
                suggestedIds={suggestedIds}
                allergies={allergies}
                onSelect={addItem}
                onCreate={(input) => {
                  const med = addMedicine(input);
                  addItem(med);
                }}
              />

              {record.prescription.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border-strong)] px-4 py-8 text-center">
                  <Pill className="mx-auto h-6 w-6 text-[var(--text-muted)]" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold">No medicines added yet</p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    Search the formulary above, add a new medicine, or repeat a previous prescription.
                    A visit can also be signed without medicines.
                  </p>
                </div>
              ) : (
                <ol className="space-y-3">
                  {record.prescription.map((item, idx) => (
                    <PrescriptionRow
                      key={item.id}
                      index={idx}
                      item={item}
                      allergies={allergies}
                      showErrors={showErrors}
                      onChange={(patch) => updateItem(item.id, patch)}
                      onRemove={() => removeItem(item.id)}
                    />
                  ))}
                </ol>
              )}
            </section>

            {/* 5. Investigations */}
            <section aria-labelledby="sec-labs" className="space-y-3">
              <SectionHeading id="sec-labs" icon={<FlaskConical className="h-4 w-4" />} step={5} hint="Optional">
                Investigations
              </SectionHeading>
              <div className="flex flex-wrap gap-1.5">
                {[...new Set([...COMMON_LAB_TESTS, ...record.labOrders])].map((t) => {
                  const on = record.labOrders.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleLab(t)}
                      className={`chip ${on ? 'chip-on' : ''}`}
                    >
                      {on ? '✓ ' : ''}
                      {t}
                    </button>
                  );
                })}
              </div>
              <div className="flex max-w-md gap-2">
                <input
                  value={labQuery}
                  onChange={(e) => setLabQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && labQuery.trim()) {
                      e.preventDefault();
                      if (!record.labOrders.includes(labQuery.trim())) toggleLab(labQuery.trim());
                      setLabQuery('');
                    }
                  }}
                  aria-label="Add another investigation"
                  placeholder="Other test — press Enter to add"
                  className="field"
                />
              </div>
            </section>

            {/* 6. Advice, remarks & follow-up */}
            <section aria-labelledby="sec-advice" className="space-y-3">
              <SectionHeading id="sec-advice" icon={<MessageSquareText className="h-4 w-4" />} step={6}>
                Advice, remarks &amp; follow-up
              </SectionHeading>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Advice &amp; remarks for the patient
                    <span className="ml-1 font-normal text-[var(--text-muted)]">(printed on the prescription)</span>
                    <textarea
                      rows={5}
                      value={record.advice}
                      onChange={(e) => update({ advice: e.target.value })}
                      className="field mt-1 h-auto py-2.5"
                      placeholder="Diet, rest, warning signs, how to take medicines…"
                    />
                  </label>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {ADVICE_SNIPPETS.map((s) => (
                      <button key={s} type="button" onClick={() => appendAdvice(s)} className="chip text-left">
                        + {s}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-4">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Private clinical remarks
                    </span>
                    <span className="ml-1 font-normal text-[var(--text-muted)]">(staff only, never shared)</span>
                    <textarea
                      rows={3}
                      value={record.privateRemarks}
                      onChange={(e) => update({ privateRemarks: e.target.value })}
                      className="field mt-1 h-auto py-2.5"
                      placeholder="Differentials, plan, notes for the next doctor"
                    />
                  </label>

                  <fieldset>
                    <legend className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                      <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                      Follow-up
                    </legend>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        aria-pressed={record.followUpDays === null}
                        onClick={() => {
                          update({ followUpDays: null });
                          setCustomFollowUp('');
                        }}
                        className={`chip ${record.followUpDays === null ? 'chip-on' : ''}`}
                      >
                        As needed
                      </button>
                      {FOLLOW_UP_PRESETS.map((f) => (
                        <button
                          key={f.days}
                          type="button"
                          aria-pressed={record.followUpDays === f.days}
                          onClick={() => {
                            update({ followUpDays: f.days });
                            setCustomFollowUp('');
                          }}
                          className={`chip ${record.followUpDays === f.days ? 'chip-on' : ''}`}
                        >
                          {f.label}
                        </button>
                      ))}
                      <span className="inline-flex items-center gap-1.5">
                        <input
                          inputMode="numeric"
                          value={customFollowUp}
                          onChange={(e) => {
                            const v = e.target.value.replace(/\D/g, '').slice(0, 3);
                            setCustomFollowUp(v);
                            if (v) update({ followUpDays: Number(v) });
                          }}
                          aria-label="Custom follow-up in days"
                          placeholder="Days"
                          className="field h-8 w-16 rounded-full px-3 text-xs"
                        />
                      </span>
                    </div>
                    {record.followUpDays ? (
                      <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                        Review on{' '}
                        <strong className="text-[var(--text-primary)]">
                          {formatLongDate(addDays(new Date(), record.followUpDays))}
                        </strong>
                      </p>
                    ) : null}
                  </fieldset>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </NativeDialog>
  );
}

/* ------------------------------------------------------------------ */
/* Sub-components                                                      */
/* ------------------------------------------------------------------ */

function SectionHeading({
  id,
  icon,
  step,
  hint,
  children,
}: {
  id: string;
  icon: React.ReactNode;
  step: number;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-2">
      <h2 id={id} className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand-primary)]" aria-hidden="true">
          {icon}
        </span>
        <span className="sr-only">Step {step}: </span>
        {children}
      </h2>
      {hint && <span className="text-[11px] text-[var(--text-muted)]">{hint}</span>}
    </div>
  );
}

function PrescriptionRow({
  index,
  item,
  allergies,
  showErrors,
  onChange,
  onRemove,
}: {
  index: number;
  item: PrescriptionItem;
  allergies: string[];
  showErrors: boolean;
  onChange: (patch: Partial<PrescriptionItem>) => void;
  onRemove: () => void;
}) {
  const risk = checkAllergyRisk(item, allergies);
  const doseInvalid = showErrors && parseDose(item.dose) <= 0;
  const durationInvalid = showErrors && item.frequency !== 'STAT' && (!item.durationDays || item.durationDays < 1);
  const fieldId = (name: string) => `rx-${item.id}-${name}`;

  return (
    <li
      className={`rounded-2xl border p-4 ${
        risk?.level === 'contraindicated'
          ? 'border-rose-300 bg-rose-50/60 dark:border-rose-800 dark:bg-rose-950/30'
          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-secondary)] ring-1 ring-[var(--border-subtle)]">
            {index + 1}
          </span>
          <div className="min-w-0">
            <p className="font-bold text-[var(--text-primary)]">
              {item.name}{' '}
              <span className="text-sm font-normal text-[var(--text-muted)]">
                {item.strength} · {item.form}
              </span>
            </p>
            <p className="text-xs text-[var(--text-muted)]">{item.generic}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${item.name}`}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-950/60"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {risk && (
        <div
          role="alert"
          className={`mt-3 rounded-xl px-3 py-2 text-xs ${
            risk.level === 'contraindicated'
              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-200'
              : 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
          }`}
        >
          <p className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            {risk.level === 'contraindicated'
              ? `Patient is allergic to ${risk.allergy}.`
              : `Possible cross-sensitivity with recorded ${risk.allergy} allergy.`}
          </p>
          {risk.level === 'contraindicated' && (
            <label className="mt-1.5 flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(item.allergyOverride)}
                onChange={(e) => onChange({ allergyOverride: e.target.checked })}
                className="h-3.5 w-3.5 accent-rose-600"
              />
              I have reviewed the risk and want to prescribe it anyway
            </label>
          )}
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-[110px_minmax(0,1.4fr)_minmax(0,1fr)_120px_minmax(0,1fr)]">
        <div>
          <label htmlFor={fieldId('dose')} className="block text-[11px] font-semibold text-[var(--text-muted)]">
            Dose
          </label>
          <div className="relative mt-1">
            <input
              id={fieldId('dose')}
              value={item.dose}
              onChange={(e) => onChange({ dose: e.target.value })}
              inputMode="decimal"
              aria-invalid={doseInvalid}
              className={`field pr-14 ${doseInvalid ? 'border-rose-400' : ''}`}
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-[var(--text-muted)]">
              {doseUnit(item.form, parseDose(item.dose))}
            </span>
          </div>
        </div>
        <div>
          <label htmlFor={fieldId('freq')} className="block text-[11px] font-semibold text-[var(--text-muted)]">
            Frequency
          </label>
          <select
            id={fieldId('freq')}
            value={item.frequency}
            onChange={(e) => onChange({ frequency: e.target.value as FrequencyCode })}
            className="field mt-1"
          >
            {FREQUENCY_OPTIONS.map((f) => (
              <option key={f.code} value={f.code}>
                {f.pattern} · {f.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={fieldId('timing')} className="block text-[11px] font-semibold text-[var(--text-muted)]">
            When
          </label>
          <select
            id={fieldId('timing')}
            value={item.timing}
            onChange={(e) => onChange({ timing: e.target.value as MedicineTiming })}
            className="field mt-1"
          >
            {TIMING_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={fieldId('days')} className="block text-[11px] font-semibold text-[var(--text-muted)]">
            Duration
          </label>
          <div className="relative mt-1">
            <input
              id={fieldId('days')}
              list={fieldId('days-presets')}
              inputMode="numeric"
              disabled={item.frequency === 'STAT'}
              value={item.frequency === 'STAT' ? '' : item.durationDays || ''}
              placeholder={item.frequency === 'STAT' ? 'Once' : ''}
              onChange={(e) => onChange({ durationDays: Number(e.target.value.replace(/\D/g, '').slice(0, 3)) })}
              aria-invalid={durationInvalid}
              className={`field pr-11 ${durationInvalid ? 'border-rose-400' : ''}`}
            />
            <datalist id={fieldId('days-presets')}>
              {DURATION_PRESETS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-[var(--text-muted)]">
              days
            </span>
          </div>
        </div>
        <div className="col-span-2 md:col-span-1">
          <label htmlFor={fieldId('qty')} className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
            Quantity
            {item.quantityEdited && (
              <button
                type="button"
                onClick={() => onChange({ quantityEdited: false })}
                className="font-semibold text-[var(--brand-primary)] hover:underline"
              >
                Auto
              </button>
            )}
          </label>
          <input
            id={fieldId('qty')}
            value={item.quantity}
            onChange={(e) => onChange({ quantity: e.target.value, quantityEdited: true })}
            className="field mt-1"
          />
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor={fieldId('instr')} className="block text-[11px] font-semibold text-[var(--text-muted)]">
          Instructions
        </label>
        <input
          id={fieldId('instr')}
          value={item.instructions}
          onChange={(e) => onChange({ instructions: e.target.value })}
          placeholder="e.g. Complete the full course · Stop if rash appears"
          className="field mt-1"
        />
      </div>
    </li>
  );
}
