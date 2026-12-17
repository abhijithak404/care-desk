'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeft, GitMerge, Search } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, Avatar, Pill, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { formatDateMedium } from '@/lib/dates';
import { Patient } from '@/types/clinic';
import { normalizeName, normalizePhone } from './patientUtils';

export function MergePatientsDialog({
  patient,
  open,
  onClose,
  onMerged,
}: {
  patient: Patient;
  open: boolean;
  onClose: () => void;
  onMerged: (keepId: string) => void;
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
      titleId="merge-patient-title"
      title="Merge duplicate record"
      subtitle="Move visits, prescriptions, reports and messages into one record"
      maxWidthClass="max-w-3xl"
    >
      <MergeFlow key={session} patient={patient} onClose={onClose} onMerged={onMerged} />
    </NativeDialog>
  );
}

function similarity(a: Patient, b: Patient): string[] {
  const reasons: string[] = [];
  if (normalizePhone(a.phone) && normalizePhone(a.phone) === normalizePhone(b.phone)) reasons.push('Same phone');
  if (a.dob && a.dob === b.dob) reasons.push('Same date of birth');
  const na = normalizeName(a.fullName);
  const nb = normalizeName(b.fullName);
  if (na === nb) reasons.push('Same name');
  else {
    const [fa] = a.fullName.toLowerCase().split(/\s+/);
    const [fb] = b.fullName.toLowerCase().split(/\s+/);
    const la = a.fullName.toLowerCase().split(/\s+/).pop();
    const lb = b.fullName.toLowerCase().split(/\s+/).pop();
    if (fa === fb && la === lb) reasons.push('Similar name');
    else if (la === lb && la && la.length > 2) reasons.push('Same surname');
  }
  if (a.email && a.email.toLowerCase() === b.email.toLowerCase()) reasons.push('Same email');
  return reasons;
}

function MergeFlow({ patient, onClose, onMerged }: { patient: Patient; onClose: () => void; onMerged: (keepId: string) => void }) {
  const { patients, appointments, consultations, reports, conversations, mergePatients } = useClinic();
  const [query, setQuery] = useState('');
  const [otherId, setOtherId] = useState<string | null>(null);
  const [keepId, setKeepId] = useState(patient.id);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    return patients
      .filter((p) => p.id !== patient.id && !p.tags.includes('Merged'))
      .map((p) => ({ p, reasons: similarity(patient, p) }))
      .filter(({ p, reasons }) => {
        if (!q) return reasons.length > 0 && !(reasons.length === 1 && reasons[0] === 'Same surname');
        return (
          p.fullName.toLowerCase().includes(q) ||
          p.patientCode.toLowerCase().includes(q) ||
          (qDigits.length >= 3 && normalizePhone(p.phone).includes(qDigits))
        );
      })
      .sort((a, b) => b.reasons.length - a.reasons.length || a.p.fullName.localeCompare(b.p.fullName))
      .slice(0, 8);
  }, [patient, patients, query]);

  const other = patients.find((p) => p.id === otherId) ?? null;

  if (!other) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-[var(--text-secondary)]">
          Find the duplicate of <strong className="text-[var(--text-primary)]">{patient.fullName}</strong>. Likely matches show first.
        </p>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
          <input
            className="field h-11 pl-9"
            placeholder="Search name, phone or patient ID"
            aria-label="Search for the duplicate record"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        </div>
        <p className="text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">{query.trim() ? 'Search results' : 'Possible duplicates'}</p>
        {candidates.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-sm text-[var(--text-muted)]">
            {query.trim() ? `No patients match “${query.trim()}”.` : 'No likely duplicates found. Search by name, phone or ID.'}
          </p>
        ) : (
          <ul className="space-y-1.5">
            {candidates.map(({ p, reasons }) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setOtherId(p.id)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-[var(--border-subtle)] p-3 text-left transition hover:border-[var(--brand-primary)] hover:bg-[var(--bg-muted)]"
                >
                  <Avatar name={p.fullName} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{p.fullName}</span>
                    <span className="block truncate text-xs text-[var(--text-muted)]">
                      {p.patientCode} · {p.age}y · {p.phone}
                      {!p.isActive && ' · Inactive'}
                    </span>
                  </span>
                  <span className="hidden flex-wrap justify-end gap-1 sm:flex">
                    {reasons.map((r) => (
                      <Pill key={r} tone="amber">
                        {r}
                      </Pill>
                    ))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  const keep = keepId === patient.id ? patient : other;
  const drop = keepId === patient.id ? other : patient;
  const counts = (id: string) => ({
    visits: appointments.filter((a) => a.patientId === id).length,
    rx: consultations.filter((c) => c.patientId === id && c.status === 'finalized').length,
    reports: reports.filter((r) => r.patientId === id).length,
    threads: conversations.filter((c) => c.patientId === id).length,
  });
  const cA = counts(patient.id);
  const cB = counts(other.id);

  const rows: { label: string; a: React.ReactNode; b: React.ReactNode; differs?: boolean }[] = [
    { label: 'Patient ID', a: patient.patientCode, b: other.patientCode },
    { label: 'Name', a: patient.fullName, b: other.fullName },
    { label: 'Date of birth', a: patient.dob ? formatDateMedium(patient.dob) : '—', b: other.dob ? formatDateMedium(other.dob) : '—' },
    { label: 'Age / sex', a: `${patient.age}y · ${patient.sex}`, b: `${other.age}y · ${other.sex}` },
    { label: 'Phone', a: patient.phone, b: other.phone },
    { label: 'Email', a: patient.email || '—', b: other.email || '—' },
    { label: 'Blood group', a: patient.bloodGroup, b: other.bloodGroup },
    { label: 'Allergies', a: patient.allergies.join(', ') || 'None', b: other.allergies.join(', ') || 'None' },
    { label: 'Conditions', a: patient.chronicConditions.join(', ') || 'None', b: other.chronicConditions.join(', ') || 'None' },
    { label: 'App account', a: patient.hasAppAccount ? 'Yes' : 'No', b: other.hasAppAccount ? 'Yes' : 'No' },
    { label: 'Registered', a: patient.registeredAt ? formatDateMedium(patient.registeredAt) : '—', b: other.registeredAt ? formatDateMedium(other.registeredAt) : '—' },
    { label: 'Appointments', a: cA.visits, b: cB.visits },
    { label: 'Prescriptions', a: cA.rx, b: cB.rx },
    { label: 'Reports', a: cA.reports, b: cB.reports },
    { label: 'Message threads', a: cA.threads, b: cB.threads },
  ].map((r) => ({ ...r, differs: String(r.a) !== String(r.b) }));

  const doMerge = () => {
    const res = mergePatients(keep.id, drop.id);
    if (!res.ok) {
      setError(res.error ?? 'Couldn’t merge these records.');
      return;
    }
    onMerged(keep.id);
    onClose();
  };

  const column = (p: Patient) => (
    <label
      className={cx(
        'flex min-w-0 cursor-pointer items-center gap-2.5 rounded-2xl border p-3 transition',
        keepId === p.id ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)]' : 'border-[var(--border-subtle)] hover:bg-[var(--bg-muted)]'
      )}
    >
      <input type="radio" name="merge-keep" className="accent-[var(--brand-primary)]" checked={keepId === p.id} onChange={() => setKeepId(p.id)} />
      <Avatar name={p.fullName} size={32} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{p.fullName}</span>
        <span className="block text-xs text-[var(--text-secondary)]">{keepId === p.id ? 'Keep this record' : 'Merge into the other'}</span>
      </span>
    </label>
  );

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => setOtherId(null)} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-primary)] hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Choose a different record
      </button>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Which record should stay?</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {column(patient)}
          {column(other)}
        </div>
      </fieldset>

      <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)]" role="region" aria-label="Side-by-side comparison" tabIndex={0}>
        <table className="w-full min-w-[520px] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-[var(--bg-muted)] text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              <th scope="col" className="px-3 py-2">Field</th>
              <th scope="col" className="px-3 py-2">{patient.patientCode}{keepId === patient.id && ' (keep)'}</th>
              <th scope="col" className="px-3 py-2">{other.patientCode}{keepId === other.id && ' (keep)'}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-t border-[var(--border-subtle)]">
                <th scope="row" className="px-3 py-2 text-xs font-medium whitespace-nowrap text-[var(--text-secondary)]">
                  {r.label}
                </th>
                <td className={cx('px-3 py-2', r.differs && 'bg-amber-50/60 dark:bg-amber-950/20')}>{r.a}</td>
                <td className={cx('px-3 py-2', r.differs && 'bg-amber-50/60 dark:bg-amber-950/20')}>{r.b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Alert tone="amber" icon={AlertTriangle}>
        <p>
          All appointments, prescriptions, reports and messages from <strong>{drop.fullName} ({drop.patientCode})</strong> move to{' '}
          <strong>{keep.patientCode}</strong>. Allergies and conditions are combined. {drop.patientCode} is deactivated and tagged “Merged”.
          Demographics of {keep.patientCode} are kept.
        </p>
      </Alert>

      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--brand-primary)]" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
        <span>I’ve checked these are the same person.</span>
      </label>

      {error && <Alert tone="rose">{error}</Alert>}

      <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
        <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn-primary h-10 px-5 text-sm" disabled={!confirmed} onClick={doMerge}>
          <GitMerge className="h-4 w-4" aria-hidden="true" /> Merge records
        </button>
      </div>
    </div>
  );
}
