'use client';

import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Avatar } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';

/** Searchable patient select used by the inbox and reports dialogs. */
export function PatientPicker({
  id,
  value,
  onChange,
  locked,
  invalid,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (patientId: string) => void;
  /** Hide the "Change" button (patient fixed by context). */
  locked?: boolean;
  invalid?: boolean;
  describedBy?: string;
}) {
  const { patients } = useClinic();
  const [query, setQuery] = useState('');
  const patient = patients.find((p) => p.id === value);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const active = patients.filter((p) => p.isActive);
    if (!q) return active.slice(0, 6);
    const digits = q.replace(/\D/g, '');
    return active
      .filter(
        (p) =>
          p.fullName.toLowerCase().includes(q) ||
          p.patientCode.toLowerCase().includes(q) ||
          (digits.length > 2 && p.phone.replace(/\D/g, '').includes(digits))
      )
      .slice(0, 8);
  }, [patients, query]);

  if (patient) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-[var(--brand-primary)] bg-[var(--brand-soft)] p-3">
        <Avatar name={patient.fullName} size={36} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{patient.fullName}</p>
          <p className="truncate text-xs text-[var(--text-secondary)]">
            {patient.patientCode} · {patient.age}y · {patient.phone}
          </p>
          {patient.allergies.length > 0 && (
            <p className="mt-0.5 truncate text-xs font-semibold text-rose-600 dark:text-rose-400">
              Allergies: {patient.allergies.join(', ')}
            </p>
          )}
        </div>
        {!locked && (
          <button type="button" className="chip" onClick={() => onChange('')}>
            Change
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={
        'rounded-2xl border bg-[var(--bg-canvas)] p-2 ' +
        (invalid ? 'border-rose-400 dark:border-rose-500' : 'border-[var(--border-subtle)]')
      }
    >
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
        <input
          id={id}
          className="field pl-9"
          placeholder="Search name, phone or patient ID"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
        />
      </div>
      <ul className="mt-2 max-h-52 space-y-1 overflow-y-auto" aria-label="Matching patients">
        {matches.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => onChange(p.id)}
              className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left hover:bg-[var(--bg-muted)] focus-visible:bg-[var(--bg-muted)]"
            >
              <Avatar name={p.fullName} size={28} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-[var(--text-primary)]">{p.fullName}</span>
                <span className="block truncate text-xs text-[var(--text-muted)]">
                  {p.patientCode} · {p.age}y · {p.phone}
                </span>
              </span>
            </button>
          </li>
        ))}
        {matches.length === 0 && (
          <li className="px-2 py-3 text-xs text-[var(--text-muted)]">No patients match “{query}”.</li>
        )}
      </ul>
    </div>
  );
}
