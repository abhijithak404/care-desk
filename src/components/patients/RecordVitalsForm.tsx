'use client';

import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { FieldError, FieldLabel } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { nowHHMM } from '@/lib/dates';
import { Patient } from '@/types/clinic';
import { VitalsDraft, validateVitals } from './patientUtils';

const FIELDS: { key: keyof VitalsDraft; label: string; unit: string; placeholder: string; mode: 'text' | 'decimal' | 'numeric' }[] = [
  { key: 'bp', label: 'Blood pressure', unit: 'mmHg', placeholder: '120/80', mode: 'text' },
  { key: 'pulse', label: 'Pulse', unit: '/min', placeholder: '72', mode: 'numeric' },
  { key: 'tempC', label: 'Temperature', unit: '°C', placeholder: '36.8', mode: 'decimal' },
  { key: 'spo2', label: 'SpO₂', unit: '%', placeholder: '98', mode: 'numeric' },
  { key: 'weightKg', label: 'Weight', unit: 'kg', placeholder: '70', mode: 'decimal' },
];

export function RecordVitalsForm({ patient, onDone }: { patient: Patient; onDone: () => void }) {
  const { recordVitals } = useClinic();
  const [draft, setDraft] = useState<VitalsDraft>({
    bp: '',
    pulse: '',
    tempC: '',
    spo2: '',
    weightKg: patient.vitals ? String(patient.vitals.weightKg) : '',
  });
  const [submitted, setSubmitted] = useState(false);
  const { errors, value } = validateVitals(draft);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!value) return;
    recordVitals(patient.id, { ...value, recordedAt: nowHHMM() });
    onDone();
  };

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4" aria-label="Record vitals">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {FIELDS.map((f) => {
          const err = submitted ? errors[f.key] : undefined;
          return (
            <div key={f.key} className="min-w-0">
              <FieldLabel htmlFor={`vitals-${f.key}`} hint={f.unit}>
                {f.label}
              </FieldLabel>
              <input
                id={`vitals-${f.key}`}
                className="field tabular-nums"
                inputMode={f.mode}
                placeholder={f.placeholder}
                value={draft[f.key]}
                aria-invalid={!!err}
                aria-describedby={err ? `vitals-${f.key}-err` : undefined}
                onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
              />
              <FieldError id={`vitals-${f.key}-err`}>{err}</FieldError>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn-secondary h-9 px-4 text-sm" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="btn-primary h-9 px-4 text-sm">
          <Save className="h-4 w-4" aria-hidden="true" /> Save vitals
        </button>
      </div>
    </form>
  );
}
