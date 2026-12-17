'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FileText, ImageIcon, Info, UploadCloud, X } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, FieldError, FieldLabel, Toggle, cx } from '@/components/ui/primitives';
import { PatientPicker } from '@/components/messages/PatientPicker';
import { useSessionKey } from '@/components/messages/useSessionKey';
import { hasConsent } from '@/components/messages/inbox-utils';
import { useClinic } from '@/context/ClinicContext';
import { formatDateShort } from '@/lib/dates';
import type { ClinicReport } from '@/types/clinic';
import { MAX_REPORT_BYTES, REPORT_ACCEPT, REPORT_TYPES, formatKb, guessReportType } from './report-utils';

export interface UploadPrefill {
  patientId?: string;
  orderId?: string;
}

export function UploadReportDialog({
  open,
  onClose,
  prefill,
}: {
  open: boolean;
  onClose: () => void;
  prefill?: UploadPrefill;
}) {
  const session = useSessionKey(open);
  return <UploadInner key={session} open={open} onClose={onClose} prefill={prefill} />;
}

interface PickedFile {
  name: string;
  sizeKb: number;
  fileType: ClinicReport['fileType'];
  url: string;
}

function UploadInner({ open, onClose, prefill }: { open: boolean; onClose: () => void; prefill?: UploadPrefill }) {
  const { today, testOrders, patients, permissions, uploadReport } = useClinic();
  const prefOrder = prefill?.orderId ? testOrders.find((o) => o.id === prefill.orderId) : undefined;

  const [patientId, setPatientId] = useState(prefOrder?.patientId ?? prefill?.patientId ?? '');
  const [orderId, setOrderId] = useState(prefOrder?.id ?? '');
  const [title, setTitle] = useState(prefOrder?.testName ?? '');
  const [type, setType] = useState<ClinicReport['type']>(prefOrder ? guessReportType(prefOrder.testName) : 'Lab');
  const [reportDate, setReportDate] = useState(today);
  const [notes, setNotes] = useState('');
  const [visible, setVisible] = useState(false);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const urlRef = useRef<string | null>(null);
  const keepUrlRef = useRef(false);

  /* Release an unused object URL when the dialog content unmounts. */
  useEffect(
    () => () => {
      if (urlRef.current && !keepUrlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    []
  );

  const patient = patients.find((p) => p.id === patientId);
  const openOrders = testOrders.filter((o) => o.patientId === patientId && o.status === 'ordered');
  const canShare = permissions.canReviewReports;
  const sharingConsent = hasConsent(patient, 'record_sharing');

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    const isImage = ['image/jpeg', 'image/png'].includes(f.type) || /\.(jpe?g|png)$/i.test(f.name);
    if (!isPdf && !isImage) {
      setFileError(`“${f.name}” isn’t a supported file. Upload a PDF, JPG or PNG.`);
      return;
    }
    if (f.size > MAX_REPORT_BYTES) {
      setFileError(`“${f.name}” is ${formatKb(f.size / 1024)}. Files can be up to 10 MB.`);
      return;
    }
    if (f.size === 0) {
      setFileError(`“${f.name}” is empty. Choose another file.`);
      return;
    }
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    const url = URL.createObjectURL(f);
    urlRef.current = url;
    setFileError(null);
    setFile({ name: f.name, sizeKb: Math.max(1, Math.round(f.size / 1024)), fileType: isPdf ? 'pdf' : 'image', url });
    if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
  };

  const clearFile = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setFile(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const chooseOrder = (id: string) => {
    const prevOrder = testOrders.find((o) => o.id === orderId);
    const order = testOrders.find((o) => o.id === id);
    setOrderId(id);
    if (order && (!title.trim() || title === prevOrder?.testName)) {
      setTitle(order.testName);
      setType(guessReportType(order.testName));
    }
  };

  const errors = {
    patient: !patientId ? 'Choose the patient this report belongs to.' : undefined,
    title: !title.trim() ? 'Add a title.' : undefined,
    date: !reportDate ? 'Pick the report date.' : reportDate > today ? 'The report date can’t be in the future.' : undefined,
    file: !file ? 'Attach the report file.' : undefined,
  };
  const hasErrors = Object.values(errors).some(Boolean);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (hasErrors || !file) return;
    uploadReport({
      patientId,
      title: title.trim(),
      type,
      reportDate,
      fileName: file.name,
      fileType: file.fileType,
      sizeKb: file.sizeKb,
      fileUrl: file.url,
      testOrderId: orderId || undefined,
      notes: notes.trim() || undefined,
      visibleToPatient: canShare && sharingConsent ? visible : false,
    });
    keepUrlRef.current = true;
    onClose();
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      variant="drawer"
      titleId="upload-report-title"
      title="Upload report"
      subtitle="PDF, JPG or PNG · up to 10 MB · stored privately"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="upload-report-form" className="btn-primary h-10 gap-1.5 px-4 text-sm">
            <UploadCloud className="h-4 w-4" aria-hidden="true" /> Upload
          </button>
        </div>
      }
    >
      <form id="upload-report-form" className="space-y-4" onSubmit={submit} noValidate>
        {submitted && hasErrors && (
          <Alert tone="rose" icon={Info}>
            Please fix the highlighted fields.
          </Alert>
        )}

        <div>
          <FieldLabel htmlFor="up-patient" required>
            Patient
          </FieldLabel>
          <PatientPicker
            id="up-patient"
            value={patientId}
            onChange={(id) => {
              setPatientId(id);
              setOrderId('');
            }}
            locked={Boolean(prefOrder)}
            invalid={submitted && Boolean(errors.patient)}
            describedBy="up-patient-error"
          />
          <FieldError id="up-patient-error">{submitted && errors.patient}</FieldError>
        </div>

        {patientId && (
          <div>
            <FieldLabel htmlFor="up-order" hint="Optional">
              Linked test order
            </FieldLabel>
            <select
              id="up-order"
              className="field"
              value={orderId}
              onChange={(e) => chooseOrder(e.target.value)}
              disabled={openOrders.length === 0 && !orderId}
            >
              <option value="">{openOrders.length ? 'Not linked to an order' : 'No open orders for this patient'}</option>
              {openOrders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.testName} · {o.orderedBy} · {formatDateShort(o.orderedDate)}
                </option>
              ))}
            </select>
            {orderId && (
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {testOrders.find((o) => o.id === orderId)?.orderedBy} will be notified to review it.
              </p>
            )}
          </div>
        )}

        <div>
          <FieldLabel htmlFor="up-title" required>
            Title
          </FieldLabel>
          <input
            id="up-title"
            className="field"
            value={title}
            maxLength={100}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Lipid profile"
            aria-invalid={(submitted && Boolean(errors.title)) || undefined}
            aria-describedby="up-title-error"
          />
          <FieldError id="up-title-error">{submitted && errors.title}</FieldError>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="up-type" required>
              Type
            </FieldLabel>
            <select id="up-type" className="field" value={type} onChange={(e) => setType(e.target.value as ClinicReport['type'])}>
              {REPORT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="up-date" required>
              Report date
            </FieldLabel>
            <input
              id="up-date"
              type="date"
              className="field"
              value={reportDate}
              max={today}
              onChange={(e) => setReportDate(e.target.value)}
              aria-invalid={(submitted && Boolean(errors.date)) || undefined}
              aria-describedby="up-date-error"
            />
            <FieldError id="up-date-error">{submitted && errors.date}</FieldError>
          </div>
        </div>

        <div>
          <FieldLabel htmlFor="up-file" required>
            File
          </FieldLabel>
          {file ? (
            <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
              {file.fileType === 'image' ? (
                // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
                <img src={file.url} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
              ) : (
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{file.name}</p>
                <p className="text-xs text-[var(--text-muted)]">
                  {file.fileType === 'pdf' ? 'PDF' : 'Image'} · {formatKb(file.sizeKb)}
                </p>
              </div>
              <button
                type="button"
                onClick={clearFile}
                aria-label={`Remove ${file.name}`}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                pickFile(e.dataTransfer.files?.[0]);
              }}
              className={cx(
                'flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition',
                dragging
                  ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)]'
                  : submitted && errors.file
                    ? 'border-rose-300 bg-rose-50/50 dark:border-rose-700 dark:bg-rose-950/20'
                    : 'border-[var(--border-strong)] bg-[var(--bg-canvas)]'
              )}
            >
              <span className="mb-2 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-primary)]">
                <UploadCloud className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Drag a file here</p>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--text-muted)]">
                <FileText className="h-3 w-3" aria-hidden="true" /> PDF
                <ImageIcon className="ml-1 h-3 w-3" aria-hidden="true" /> JPG or PNG · max 10 MB
              </p>
              <button
                type="button"
                className="btn-secondary mt-3 h-9 px-4 text-xs"
                onClick={() => inputRef.current?.click()}
                aria-describedby="up-file-error"
              >
                Choose file
              </button>
            </div>
          )}
          <input
            id="up-file"
            ref={inputRef}
            type="file"
            accept={REPORT_ACCEPT}
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
          <FieldError id="up-file-error">{fileError ?? (submitted && errors.file)}</FieldError>
        </div>

        <div>
          <FieldLabel htmlFor="up-notes" hint="Optional">
            Notes
          </FieldLabel>
          <textarea
            id="up-notes"
            rows={3}
            className="field h-auto py-2"
            value={notes}
            maxLength={500}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Anything the reviewing doctor should know"
          />
        </div>

        {canShare ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] p-3.5">
            <Toggle
              checked={visible && sharingConsent}
              onChange={setVisible}
              disabled={!patient || !sharingConsent}
              label="Visible to patient"
              description={
                !patient
                  ? 'Choose a patient first.'
                  : !sharingConsent
                    ? `${patient.fullName.split(' ')[0]} hasn’t consented to record sharing, so this stays clinic-only.`
                    : 'Shares it in the patient app now and sends a “report ready” notification.'
              }
            />
          </div>
        ) : (
          <p className="flex items-start gap-2 text-xs text-[var(--text-muted)]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Reports stay clinic-only until a doctor reviews and shares them.
          </p>
        )}
      </form>
    </NativeDialog>
  );
}
