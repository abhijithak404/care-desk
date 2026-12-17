'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, FileImage, FileText, FlaskConical, Upload } from 'lucide-react';
import { Card, CardHeader, EmptyState, Pill } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { diffDaysISO, formatDateMedium } from '@/lib/dates';
import { ClinicReport, Patient } from '@/types/clinic';

const STATUS_TONE: Record<ClinicReport['status'], { label: string; tone: 'amber' | 'sky' | 'emerald' }> = {
  uploaded: { label: 'Awaiting review', tone: 'amber' },
  reviewed: { label: 'Reviewed', tone: 'sky' },
  shared: { label: 'Shared', tone: 'emerald' },
};

export function ReportsTab({ patient }: { patient: Patient }) {
  const { reports, testOrders, permissions, today } = useClinic();

  const list = useMemo(
    () => reports.filter((r) => r.patientId === patient.id).sort((a, b) => b.reportDate.localeCompare(a.reportDate)),
    [patient.id, reports]
  );
  const pending = useMemo(
    () => testOrders.filter((o) => o.patientId === patient.id && o.status === 'ordered').sort((a, b) => a.orderedDate.localeCompare(b.orderedDate)),
    [patient.id, testOrders]
  );

  return (
    <div className="space-y-4">
      {pending.length > 0 && (
        <Card>
          <CardHeader icon={FlaskConical} title="Pending test results" description="Ordered tests still waiting for a report" />
          <ul className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)]">
            {pending.map((o) => {
              const age = diffDaysISO(today, o.orderedDate);
              return (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{o.testName}</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Ordered by {o.orderedBy} · {formatDateMedium(o.orderedDate)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {age > 3 ? <Pill tone="rose">Overdue · {age} days</Pill> : <Pill tone="amber">Waiting</Pill>}
                    {permissions.canUploadReports && (
                      <Link href={`/reports?patient=${patient.id}&upload=1`} className="chip gap-1">
                        <Upload className="h-3 w-3" aria-hidden="true" /> Upload
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card>
        <CardHeader
          icon={FileText}
          title="Reports & documents"
          description={`${list.length} on file`}
          actions={
            permissions.canUploadReports ? (
              <Link href={`/reports?patient=${patient.id}&upload=1`} className="btn-primary h-9 px-4 text-xs">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" /> Upload report
              </Link>
            ) : undefined
          }
        />
        {list.length === 0 ? (
          <EmptyState compact icon={FileText} title="No reports yet" description="Lab results, scans and other documents for this patient appear here." />
        ) : (
          <ul className="space-y-2">
            {list.map((r) => (
              <ReportRow key={r.id} r={r} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export function ReportRow({ r }: { r: ClinicReport }) {
  const s = STATUS_TONE[r.status];
  const Icon = r.fileType === 'image' ? FileImage : FileText;
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border-subtle)] p-3">
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-muted)] text-[var(--text-secondary)]">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{r.title}</p>
        <p className="truncate text-xs text-[var(--text-secondary)]">
          {r.type} · {formatDateMedium(r.reportDate)} · {r.fileName}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Pill tone={s.tone}>{s.label}</Pill>
        <Pill tone={r.visibleToPatient ? 'sky' : 'slate'}>
          {r.visibleToPatient ? <Eye className="h-3 w-3" aria-hidden="true" /> : <EyeOff className="h-3 w-3" aria-hidden="true" />}
          {r.visibleToPatient ? 'Patient can see' : 'Staff only'}
        </Pill>
        <Link href={`/reports?r=${r.id}`} className="chip" aria-label={`Open ${r.title}`}>
          Open
        </Link>
      </div>
    </li>
  );
}
