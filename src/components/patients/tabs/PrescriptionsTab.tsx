'use client';

import React, { useMemo, useState } from 'react';
import { FileText, Pill as PillIcon, Printer } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Avatar, Card, EmptyState, Pill } from '@/components/ui/primitives';
import { PrescriptionDocument } from '@/components/consultation/PrescriptionDocument';
import { useClinic } from '@/context/ClinicContext';
import { formatDateMedium } from '@/lib/dates';
import { formatDoseLine } from '@/lib/formulary';
import { printElement } from '@/lib/print';
import { ConsultationRecord, Patient } from '@/types/clinic';

const PRINT_ID = 'patient-rx-print';

const signedDate = (c: ConsultationRecord) => c.finalizedDate ?? (c.finalizedAt ?? c.updatedAt).slice(0, 10);

export function PrescriptionsTab({ patient }: { patient: Patient }) {
  const { consultations, allDoctors } = useClinic();
  const [viewId, setViewId] = useState<string | null>(null);

  const list = useMemo(
    () =>
      consultations
        .filter((c) => c.patientId === patient.id && c.status === 'finalized')
        .sort((a, b) => signedDate(b).localeCompare(signedDate(a)) || (b.finalizedAt ?? b.updatedAt).localeCompare(a.finalizedAt ?? a.updatedAt)),
    [consultations, patient.id]
  );
  const viewing = list.find((c) => c.id === viewId) ?? null;
  const doctorOf = (id: string) => allDoctors.find((d) => d.id === id);

  if (list.length === 0) {
    return (
      <Card>
        <EmptyState icon={PillIcon} title="No prescriptions yet" description="Prescriptions appear here once a doctor signs a consultation." />
      </Card>
    );
  }

  return (
    <>
      <ul className="space-y-3">
        {list.map((c, idx) => {
          const doctor = doctorOf(c.doctorId);
          return (
            <li key={c.id}>
              <Card as="article" aria-label={`Prescription from ${formatDateMedium(signedDate(c))}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={c.doctorName} src={doctor?.avatarUrl} size={36} />
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
                        {formatDateMedium(signedDate(c))}
                        {idx === 0 && <Pill tone="brand">Latest</Pill>}
                        {(c.version ?? 1) > 1 && <Pill tone="amber">Amended · v{c.version}</Pill>}
                      </p>
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {c.doctorName}
                        {doctor && ` · ${doctor.specialty}`}
                      </p>
                    </div>
                  </div>
                  <button type="button" className="btn-secondary h-9 px-3 text-xs" onClick={() => setViewId(c.id)}>
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" /> View / print
                  </button>
                </div>

                {c.diagnoses.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Diagnoses">
                    {c.diagnoses.map((d) => (
                      <Pill key={d} tone="violet">
                        {d}
                      </Pill>
                    ))}
                  </div>
                )}

                {c.prescription.length > 0 ? (
                  <ol className="mt-3 divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)]">
                    {c.prescription.map((item, i) => (
                      <li key={item.id} className="flex gap-3 px-3 py-2.5">
                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--bg-muted)] text-[11px] font-semibold text-[var(--text-secondary)]">
                          {i + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">
                            {item.name} <span className="font-normal text-[var(--text-secondary)]">{item.strength}</span>
                          </p>
                          <p className="text-xs text-[var(--text-secondary)]">{formatDoseLine(item)}</p>
                          {(item.instructions || item.quantity) && (
                            <p className="text-xs text-[var(--text-muted)]">{[item.quantity && `Qty ${item.quantity}`, item.instructions].filter(Boolean).join(' · ')}</p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-3 text-sm text-[var(--text-muted)]">No medicines prescribed at this visit.</p>
                )}

                {c.advice && (
                  <p className="mt-3 rounded-2xl bg-[var(--bg-muted)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">Advice: </span>
                    {c.advice}
                  </p>
                )}
              </Card>
            </li>
          );
        })}
      </ul>

      <NativeDialog
        open={!!viewing}
        onClose={() => setViewId(null)}
        titleId="patient-rx-title"
        title="Prescription"
        subtitle={viewing ? `${viewing.doctorName} · ${formatDateMedium(signedDate(viewing))}` : undefined}
        maxWidthClass="max-w-4xl"
        heightClass="max-h-[calc(100dvh-2rem)]"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={() => setViewId(null)}>
              Close
            </button>
            <button
              type="button"
              className="btn-primary h-10 px-5 text-sm"
              onClick={() => printElement(PRINT_ID, `Prescription – ${patient.fullName}`)}
            >
              <Printer className="h-4 w-4" aria-hidden="true" /> Print
            </button>
          </div>
        }
      >
        {viewing && <PrescriptionDocument record={viewing} patient={patient} doctor={doctorOf(viewing.doctorId)} printId={PRINT_ID} />}
      </NativeDialog>
    </>
  );
}
