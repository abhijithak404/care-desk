'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileQuestion,
  FileText,
  ImageIcon,
  Lock,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, Avatar, EmptyState, FieldLabel, Pill, Toggle } from '@/components/ui/primitives';
import { hasConsent } from '@/components/messages/inbox-utils';
import { useClinic } from '@/context/ClinicContext';
import { formatDateMedium } from '@/lib/dates';
import type { ClinicReport } from '@/types/clinic';
import { REPORT_STATUS_META, formatKb } from './report-utils';

/** Keeps the last shown report mounted while the dialog animates closed. */
export function ReportViewer({ reportId, onClose }: { reportId: string | null; onClose: () => void }) {
  const [shownId, setShownId] = useState(reportId);
  if (reportId && reportId !== shownId) setShownId(reportId);
  return <ViewerInner key={shownId ?? 'none'} reportId={shownId} open={Boolean(reportId)} onClose={onClose} />;
}

function ViewerInner({ reportId, open, onClose }: { reportId: string | null; open: boolean; onClose: () => void }) {
  const { reports, patients, testOrders, user, permissions, reviewReport, shareReport, deleteReport } = useClinic();
  /* Keep showing a just-deleted report while the dialog closes. */
  const [deleted, setDeleted] = useState<ClinicReport | null>(null);
  const report = reports.find((r) => r.id === reportId) ?? deleted ?? undefined;
  const patient = report ? patients.find((p) => p.id === report.patientId) : undefined;
  const order = report?.testOrderId ? testOrders.find((o) => o.id === report.testOrderId) : undefined;
  const [reviewNotes, setReviewNotes] = useState(report?.notes ?? '');
  const sharingConsent = hasConsent(patient, 'record_sharing');
  const [shareOnReview, setShareOnReview] = useState(sharingConsent);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const canReview = permissions.canReviewReports;
  const isAdmin = user?.role === 'admin';

  if (!report) {
    return (
      <NativeDialog open={open} onClose={onClose} titleId="report-viewer-title" title="Report" maxWidthClass="max-w-md">
        <EmptyState
          icon={FileQuestion}
          title="Report not found"
          description="It may have been deleted, or the link is out of date."
          action={
            <button type="button" className="btn-secondary h-9 px-4 text-xs" onClick={onClose}>
              Close
            </button>
          }
        />
      </NativeDialog>
    );
  }

  const status = REPORT_STATUS_META[report.status];
  const StatusIcon = status.icon;

  const footer = (
    <div className="flex flex-wrap items-center gap-2">
      {isAdmin &&
        (confirmDelete ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-rose-700 dark:text-rose-300">Delete this report?</span>
            <button type="button" className="btn-secondary h-9 px-3 text-xs" onClick={() => setConfirmDelete(false)}>
              Keep
            </button>
            <button
              type="button"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-rose-600 px-3 text-xs font-semibold text-white transition hover:bg-rose-700"
              onClick={() => {
                setDeleted(report);
                deleteReport(report.id);
                onClose();
              }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
          </button>
        ))}
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {canReview && report.status !== 'uploaded' && (
          <button
            type="button"
            className="btn-secondary h-10 gap-1.5 px-4 text-sm"
            disabled={!report.visibleToPatient && !sharingConsent}
            title={!report.visibleToPatient && !sharingConsent ? 'No record-sharing consent' : undefined}
            onClick={() => shareReport(report.id, !report.visibleToPatient)}
          >
            {report.visibleToPatient ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            {report.visibleToPatient ? 'Hide from patient' : 'Share with patient'}
          </button>
        )}
        {report.fileUrl ? (
          <a href={report.fileUrl} download={report.fileName} className="btn-primary h-10 gap-1.5 px-4 text-sm">
            <Download className="h-4 w-4" aria-hidden="true" /> Download
          </a>
        ) : (
          <button type="button" className="btn-primary h-10 gap-1.5 px-4 text-sm" disabled title="Demo files can’t be downloaded">
            <Download className="h-4 w-4" aria-hidden="true" /> Download
          </button>
        )}
      </div>
    </div>
  );

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId="report-viewer-title"
      title={report.title}
      subtitle={
        <span className="inline-flex flex-wrap items-center gap-1.5">
          {report.patientName} · {report.type} · {formatDateMedium(report.reportDate)}
        </span>
      }
      maxWidthClass="max-w-6xl"
      heightClass="h-[calc(100dvh-2rem)]"
      footer={footer}
    >
      <div className="grid h-full grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
        <Preview report={report} />

        <aside className="min-w-0 space-y-4 lg:overflow-y-auto lg:pr-1" aria-label="Report details">
          <div className="flex flex-wrap items-center gap-1.5">
            <Pill tone={status.tone}>
              <StatusIcon className="h-3 w-3" aria-hidden="true" /> {status.label}
            </Pill>
            {report.visibleToPatient ? (
              <Pill tone="brand">
                <Eye className="h-3 w-3" aria-hidden="true" /> Visible to patient
              </Pill>
            ) : (
              <Pill>
                <Lock className="h-3 w-3" aria-hidden="true" /> Clinic only
              </Pill>
            )}
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <Avatar name={report.patientName} size={40} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{report.patientName}</p>
              <p className="truncate text-xs text-[var(--text-muted)]">
                {patient ? `${patient.patientCode} · ${patient.age}y · ${patient.sex}` : 'Patient record unavailable'}
              </p>
            </div>
            {patient && (
              <Link
                href={`/patients/${patient.id}`}
                className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
              >
                Profile <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            )}
          </div>

          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <Meta label="Type">{report.type}</Meta>
            <Meta label="Report date">{formatDateMedium(report.reportDate)}</Meta>
            <Meta label="Ordered by">{order?.orderedBy ?? report.orderedBy ?? '—'}</Meta>
            {order && <Meta label="Test order">{order.testName}</Meta>}
            <Meta label="Uploaded">
              {report.uploadedBy} · {formatDateMedium(report.uploadedAt)}
            </Meta>
            <Meta label="File">
              <span className="break-all">{report.fileName}</span> · {formatKb(report.sizeKb)}
            </Meta>
          </dl>

          {report.notes && (
            <div>
              <p className="mb-1 text-xs font-semibold text-[var(--text-secondary)]">Notes</p>
              <p className="rounded-2xl bg-[var(--bg-muted)] px-3 py-2.5 text-sm whitespace-pre-wrap text-[var(--text-primary)]">
                {report.notes}
              </p>
            </div>
          )}

          {!sharingConsent && patient && (
            <Alert tone="amber" icon={ShieldAlert}>
              {patient.fullName.split(' ')[0]} hasn’t given record-sharing consent. This report can’t be shared to the app.
            </Alert>
          )}

          {canReview && report.status === 'uploaded' && (
            <section className="space-y-3 rounded-2xl border border-[var(--brand-primary)]/40 bg-[var(--brand-soft)] p-3.5" aria-label="Review">
              <p className="text-sm font-semibold text-[var(--text-primary)]">Review this report</p>
              <div>
                <FieldLabel htmlFor="rv-notes" hint="Shown to staff">
                  Clinical notes
                </FieldLabel>
                <textarea
                  id="rv-notes"
                  rows={3}
                  className="field h-auto py-2"
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="e.g. Within normal limits. Continue current dose."
                />
              </div>
              <Toggle
                checked={shareOnReview && sharingConsent}
                onChange={setShareOnReview}
                disabled={!sharingConsent}
                label="Share with patient"
                description={sharingConsent ? 'The patient gets a “report ready” notification.' : 'Not available without consent.'}
              />
              <button
                type="button"
                className="btn-primary h-10 w-full gap-1.5 px-4 text-sm"
                onClick={() => reviewReport(report.id, reviewNotes.trim(), shareOnReview && sharingConsent)}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {shareOnReview && sharingConsent ? 'Mark reviewed & share' : 'Mark reviewed'}
              </button>
            </section>
          )}
          {!canReview && report.status === 'uploaded' && (
            <p className="text-xs text-[var(--text-muted)]">Waiting for {report.orderedBy ?? 'a doctor'} to review.</p>
          )}
        </aside>
      </div>
    </NativeDialog>
  );
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-xs font-medium whitespace-nowrap text-[var(--text-muted)]">{label}</dt>
      <dd className="min-w-0 text-sm text-[var(--text-primary)]">{children}</dd>
    </>
  );
}

function Preview({ report }: { report: ClinicReport }) {
  const box = 'flex min-h-[320px] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] lg:h-full';
  if (report.fileUrl && report.fileType === 'image') {
    return (
      <div className={`${box} items-center justify-center p-3`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- session object URL */}
        <img src={report.fileUrl} alt={`${report.title} for ${report.patientName}`} className="max-h-full max-w-full rounded-xl object-contain" />
      </div>
    );
  }
  if (report.fileUrl && report.fileType === 'pdf') {
    return (
      <div className={box}>
        <iframe src={report.fileUrl} title={`${report.title} (PDF)`} className="h-full min-h-[420px] w-full border-0 bg-white" />
      </div>
    );
  }
  const Icon = report.fileType === 'pdf' ? FileText : ImageIcon;
  return (
    <div className={`${box} flex-col items-center justify-center p-8 text-center`}>
      <div className="relative mb-4">
        <div className="flex h-28 w-22 flex-col gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-sm">
          <span className="h-1.5 w-3/4 rounded-full bg-[var(--border-strong)]" />
          <span className="h-1.5 w-full rounded-full bg-[var(--border-subtle)]" />
          <span className="h-1.5 w-5/6 rounded-full bg-[var(--border-subtle)]" />
          <span className="h-1.5 w-2/3 rounded-full bg-[var(--border-subtle)]" />
          <span className="mt-auto h-6 w-full rounded-md bg-[var(--bg-muted)]" />
        </div>
        <span className="absolute -right-3 -bottom-3 inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--brand-primary)] text-white shadow-md">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      <p className="text-sm font-semibold text-[var(--text-primary)]">Preview not available in demo</p>
      <p className="mt-1 max-w-xs text-xs break-all text-[var(--text-secondary)]">
        File: {report.fileName}, {formatKb(report.sizeKb)}
      </p>
      <p className="mt-3 max-w-xs text-[11px] text-[var(--text-muted)]">
        In production, files open from private storage via short-lived signed links.
      </p>
    </div>
  );
}
