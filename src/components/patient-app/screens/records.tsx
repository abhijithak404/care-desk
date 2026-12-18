'use client';

/** D2 · Records vault — live routes and gallery frames. */

import React from 'react';
import { TODAY } from '@/lib/seed';
import { addDaysISO } from '@/lib/dates';
import type { RouteMap, ScreenSpec } from '../core/registry';
import { usePatientApp } from '../core/PatientAppContext';
import { useParams } from '../core/router';
import { useSamples } from '../core/fixtures';
import { RecordsSearchView, ReportsView, ReportView, VaultView, useAnyReport } from './records-views';
import { AddDocumentView, ScannerView, UploadEditView, UploadsView } from './records-files';
import { HealthLogView, ShareView, SharesView } from './records-share';

/* ---------------- live routes ---------------- */

function ReportRoute() {
  const { id } = useParams();
  const app = usePatientApp();
  return <ReportView report={app.reportById(id ?? '')} />;
}
function UploadEditRoute() {
  const { id } = useParams();
  const app = usePatientApp();
  return <UploadEditView key={id} upload={app.uploads.find((u) => u.id === id)} />;
}
function ShareRoute() {
  const { items } = useParams();
  return <ShareView items={items} />;
}
function SearchRoute() {
  const { q } = useParams();
  return <RecordsSearchView initialQuery={q} />;
}

export const recordsRoutes: RouteMap = {
  records: () => <VaultView />,
  reports: () => <ReportsView />,
  report: ReportRoute,
  'records-search': SearchRoute,
  uploads: () => <UploadsView />,
  'add-document': () => <AddDocumentView />,
  scanner: () => <ScannerView />,
  'upload-edit': UploadEditRoute,
  share: ShareRoute,
  shares: () => <SharesView />,
  'health-log': () => <HealthLogView />,
};

/* ---------------- gallery samples ---------------- */

function SampleReport({ fresh }: { fresh?: boolean }) {
  const s = useSamples();
  const r = useAnyReport('rpt-1') ?? s.report();
  return <ReportView report={r} markNew={fresh} />;
}
function SampleUploadEdit({ del }: { del?: boolean }) {
  const app = usePatientApp();
  return <UploadEditView upload={app.uploads.find((u) => u.patientId === app.me.id) ?? app.uploads[0]} confirmDelete={del} />;
}
function SampleShareDone() {
  const app = usePatientApp();
  const s = app.shares[0];
  const sample = s ? { ...s, recipient: 'link' as const, recipientLabel: 'Anyone with the link', revoked: false, createdAt: TODAY, expiresOn: addDaysISO(TODAY, 7), expiryLabel: '7 days' as const } : undefined;
  return <ShareView stage="done" sample={sample} />;
}

export const recordsScreens: ScreenSpec[] = [
  { id: 'records-vault', module: 'records', name: 'Records vault', hero: true, note: 'Tab root: new report, pending test, six sections, recent records, share and download all.', route: 'records', render: () => <VaultView /> },
  { id: 'records-vault-empty', module: 'records', name: 'Records · empty vault', note: 'First run: prompts to upload the first document.', route: 'records', render: () => <VaultView state="empty" /> },
  { id: 'records-vault-loading', module: 'records', name: 'Records · loading', note: 'Skeleton tiles while records load.', route: 'records', render: () => <VaultView state="loading" /> },
  { id: 'records-zip', module: 'records', name: 'Download all records', note: 'Prepare a ZIP of every record for data portability.', route: 'records', render: () => <VaultView zip="ready" /> },
  { id: 'records-reports', module: 'records', name: 'Reports', note: 'Pending tests first, then reports with New / Viewed status and type filter.', route: 'reports', render: () => <ReportsView withPending /> },
  { id: 'records-reports-empty', module: 'records', name: 'Reports · empty', note: 'No reports shared yet.', route: 'reports', render: () => <ReportsView state="empty" /> },
  { id: 'records-report', module: 'records', name: 'Report viewer', note: 'Document preview with zoom, a readable values table, the doctor’s note, download and secure share. Opening marks it viewed.', route: 'report', routeParams: { id: 'rpt-1' }, render: () => <SampleReport fresh /> },
  { id: 'records-search', module: 'records', name: 'Search records', note: 'One search across reports, prescriptions, visits and uploads.', route: 'records-search', render: () => <RecordsSearchView /> },
  { id: 'records-search-results', module: 'records', name: 'Search · results', note: 'Searching a medicine name finds the prescription and visit.', route: 'records-search', render: () => <RecordsSearchView initialQuery="Metformin" patientId="pat-fam-2" /> },
  { id: 'records-search-none', module: 'records', name: 'Search · no results', note: 'Helpful hint when nothing matches.', route: 'records-search', render: () => <RecordsSearchView initialQuery="MRI" /> },
  { id: 'records-uploads', module: 'records', name: 'My uploads', note: 'Patient documents: editable and deletable; clinic records stay read-only.', route: 'uploads', render: () => <UploadsView /> },
  { id: 'records-uploads-empty', module: 'records', name: 'My uploads · empty', note: 'Explains what to keep here.', route: 'uploads', render: () => <UploadsView state="empty" /> },
  { id: 'records-add', module: 'records', name: 'Add document', note: 'Scan, photo or file, with the limits stated up front: PDF, JPG, PNG up to 20 MB.', route: 'add-document', render: () => <AddDocumentView /> },
  { id: 'records-add-picker', module: 'records', name: 'Add document · file picker', note: 'Choosing a file; unsupported or oversized files are flagged.', route: 'add-document', render: () => <AddDocumentView picker="files" /> },
  { id: 'records-add-uploading', module: 'records', name: 'Add document · uploading', note: 'Upload progress with cancel.', route: 'add-document', render: () => <AddDocumentView stage="uploading" /> },
  { id: 'records-add-details', module: 'records', name: 'Add document · details', note: 'Name, type and notes before saving.', route: 'add-document', render: () => <AddDocumentView stage="details" /> },
  { id: 'records-add-too-large', module: 'records', name: 'Add document · too large', note: 'Clear limit and what to do instead.', route: 'add-document', render: () => <AddDocumentView stage="too-large" /> },
  { id: 'records-add-unsupported', module: 'records', name: 'Add document · unsupported', note: 'Word file: explains the accepted types.', route: 'add-document', render: () => <AddDocumentView stage="unsupported" /> },
  { id: 'records-add-failed', module: 'records', name: 'Add document · upload failed', note: 'Connection dropped; nothing lost, retry.', route: 'add-document', render: () => <AddDocumentView stage="failed" /> },
  { id: 'records-scanner', module: 'records', name: 'Scanner', note: 'Auto-crop corners, enhance, multi-page counter and save as PDF.', route: 'scanner', render: () => <ScannerView pages={2} /> },
  { id: 'records-upload-edit', module: 'records', name: 'Edit document details', note: 'Rename, re-categorise, add notes, share or delete.', route: 'upload-edit', routeParams: { id: 'up-1' }, render: () => <SampleUploadEdit /> },
  { id: 'records-upload-delete', module: 'records', name: 'Delete document', note: 'Deletion states the consequence; Undo is offered after.', route: 'upload-edit', routeParams: { id: 'up-1' }, render: () => <SampleUploadEdit del /> },
  { id: 'records-share', module: 'records', name: 'Share records', note: 'Choose items, recipient (clinic, email, link) and expiry (24 hours or 7 days).', route: 'share', routeParams: { items: 'report:rpt-1' }, render: () => <ShareView items="report:rpt-1" /> },
  { id: 'records-share-verify', module: 'records', name: 'Share · Face ID', note: 'Sharing health records requires biometric confirmation.', route: 'share', routeParams: { items: 'report:rpt-1' }, render: () => <ShareView items="report:rpt-1" stage="verify" /> },
  { id: 'records-share-done', module: 'records', name: 'Share · link ready', note: 'Copyable link with expiry; every view is logged.', route: 'share', render: () => <SampleShareDone /> },
  { id: 'records-shares', module: 'records', name: 'Shared links & access log', note: 'Each share with status and who opened it; turn off any time.', route: 'shares', render: () => <SharesView /> },
  { id: 'records-shares-revoke', module: 'records', name: 'Turn off a link', note: 'Confirms what revoking does.', route: 'shares', render: () => <SharesView revokeId="sh-1" /> },
  { id: 'records-health-log', module: 'records', name: 'Health log', note: 'Blood pressure trend with a typical-range band, readings table and the “not medical advice” label.', route: 'health-log', render: () => <HealthLogView patientId="pat-fam-2" type="bp" /> },
  { id: 'records-health-log-sugar', module: 'records', name: 'Health log · blood sugar', note: 'Fasting sugar readings with tap-to-read values.', route: 'health-log', render: () => <HealthLogView patientId="pat-fam-2" type="glucose" /> },
  { id: 'records-health-add', module: 'records', name: 'Health log · add reading', note: 'Simple two-number entry for blood pressure.', route: 'health-log', render: () => <HealthLogView type="bp" addOpen /> },
];
