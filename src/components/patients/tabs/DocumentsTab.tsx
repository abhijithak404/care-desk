'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { FileText, History, ShieldCheck, Upload } from 'lucide-react';
import { Card, CardHeader, EmptyState, Toggle } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { formatDateMedium } from '@/lib/dates';
import { Patient } from '@/types/clinic';
import { CONSENT_META, CONSENT_ORDER, formatStamp, isISODate } from '../patientUtils';
import { ReportRow } from './ReportsTab';

export function DocumentsTab({ patient }: { patient: Patient }) {
  const { reports, permissions, recordConsent } = useClinic();
  const canEdit = permissions.canEditPatients && patient.isActive;

  const documents = useMemo(
    () => reports.filter((r) => r.patientId === patient.id && r.type === 'Other').sort((a, b) => b.reportDate.localeCompare(a.reportDate)),
    [patient.id, reports]
  );
  const history = useMemo(() => [...(patient.history ?? [])].reverse(), [patient.history]);

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader
          icon={ShieldCheck}
          title="Consent"
          description={canEdit ? 'Changes are logged with your name and today’s date.' : 'Only reception, doctors and admins can change consent.'}
        />
        <ul className="divide-y divide-[var(--border-subtle)]">
          {CONSENT_ORDER.map((type) => {
            const c = patient.consents.find((x) => x.type === type);
            const meta = CONSENT_META[type];
            const locked = type === 'data_storage' && !!c?.granted;
            return (
              <li key={type} className="py-3 first:pt-0 last:pb-0">
                <Toggle
                  checked={!!c?.granted}
                  disabled={!canEdit || locked}
                  onChange={(next) => recordConsent(patient.id, type, next)}
                  label={meta.label}
                  description={
                    <>
                      {meta.description}
                      <span className="mt-1 block text-[11px] text-[var(--text-muted)]">
                        {c
                          ? `${c.granted ? 'Granted' : 'Withdrawn'} ${isISODate(c.at) ? formatDateMedium(c.at) : c.at} · recorded by ${c.recordedBy}`
                          : 'Not recorded yet'}
                        {locked && ' · required while the record is active'}
                      </span>
                    </>
                  }
                />
              </li>
            );
          })}
        </ul>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader
            icon={FileText}
            title="Documents"
            description="Signed forms, ID copies and other files"
            actions={
              permissions.canUploadReports ? (
                <Link href={`/reports?patient=${patient.id}&upload=1`} className="chip gap-1">
                  <Upload className="h-3 w-3" aria-hidden="true" /> Upload
                </Link>
              ) : undefined
            }
          />
          {documents.length === 0 ? (
            <EmptyState compact icon={FileText} title="No documents" description="Upload consent forms or ID copies as type “Other”." />
          ) : (
            <ul className="space-y-2">
              {documents.map((r) => (
                <ReportRow key={r.id} r={r} />
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader icon={History} title="Change history" description="Every edit to this record, newest first" />
          {history.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No changes recorded.</p>
          ) : (
            <ol className="relative space-y-3 border-l border-[var(--border-subtle)] pl-4">
              {history.map((h, i) => (
                <li key={`${h.at}-${i}`} className="relative">
                  <span className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-surface)] bg-[var(--brand-primary)]" aria-hidden="true" />
                  <p className="text-sm text-[var(--text-primary)]">{h.change}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {h.by} · {formatStamp(h.at)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </div>
  );
}
