'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, CalendarClock, FileCheck2, ListPlus, Plus, Search, Trash2, Wallet, X } from 'lucide-react';
import { PageFrame, useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { Alert, Card, CardHeader, EmptyState, FieldError, FieldLabel, PageHeader, Segmented, Toggle, cx } from '@/components/ui/primitives';
import { PatientPicker } from '@/components/messages/PatientPicker';
import { useBilling, type InvoiceInput } from '@/context/BillingContext';
import { useClinic } from '@/context/ClinicContext';
import { SERVICE_CATEGORY_META, computeTotals, lineAmount, lineId, round2 } from '@/lib/billing';
import { formatDateMedium, formatTime12 } from '@/lib/dates';
import type { BillingService, Invoice, InvoiceLine, ServiceCategory } from '@/types/billing';
import { parseAmount } from './billing-ui';

/* ------------------------------------------------------------------ */
/* Page entry points                                                   */
/* ------------------------------------------------------------------ */

export function NewInvoicePage() {
  return (
    <PageFrame access={(p) => p.canBill}>
      <NewInvoiceContent />
    </PageFrame>
  );
}

export function EditInvoicePage() {
  return (
    <PageFrame access={(p) => p.canBill}>
      <EditInvoiceContent />
    </PageFrame>
  );
}

function NewInvoiceContent() {
  const searchParams = useSearchParams();
  const appointmentId = searchParams.get('appointment') ?? undefined;
  const patientId = searchParams.get('patient') ?? undefined;
  // Remount the editor if the prefill changes (e.g. navigating between "Create invoice" links).
  return <InvoiceEditor key={`${appointmentId ?? ''}|${patientId ?? ''}`} prefillAppointmentId={appointmentId} prefillPatientId={patientId} />;
}

function EditInvoiceContent() {
  const params = useParams<{ id: string }>();
  const { rowById } = useBilling();
  const row = rowById(params.id);

  if (!row) {
    return (
      <Card>
        <EmptyState
          title="We couldn’t find that invoice"
          description="It may have been deleted, or the link is wrong."
          action={
            <Link href="/billing" className="btn-primary h-9 px-4 text-xs">
              Back to billing
            </Link>
          }
        />
      </Card>
    );
  }

  const blocked =
    row.status === 'void'
      ? 'Void invoices can’t be edited.'
      : row.payments.length > 0
        ? 'This invoice already has payments, so its items are locked. Refund and void it, then raise a new invoice.'
        : undefined;

  if (blocked) {
    return (
      <div>
        <PageHeader eyebrow="Billing" title={`Edit ${row.invoice.number}`} />
        <Card>
          <Alert tone="amber">{blocked}</Alert>
          <Link href={`/billing/${row.invoice.id}`} className="btn-secondary mt-4 h-10 gap-1.5 px-4 text-sm">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to invoice
          </Link>
        </Card>
      </div>
    );
  }

  return <InvoiceEditor key={row.invoice.id} existing={row.invoice} />;
}

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */

interface EditorLine {
  id: string;
  serviceId?: string;
  description: string;
  category: ServiceCategory;
  code?: string;
  qty: string;
  unitPrice: string;
  taxRate: string;
}

const toEditorLine = (l: InvoiceLine): EditorLine => ({
  id: l.id,
  serviceId: l.serviceId,
  description: l.description,
  category: l.category,
  code: l.code,
  qty: String(l.qty),
  unitPrice: String(l.unitPrice),
  taxRate: String(l.taxRate),
});

const toInvoiceLine = (l: EditorLine): InvoiceLine => ({
  id: l.id,
  serviceId: l.serviceId,
  description: l.description,
  category: l.category,
  code: l.code,
  qty: parseAmount(l.qty),
  unitPrice: parseAmount(l.unitPrice),
  taxRate: l.taxRate.trim() === '' ? 0 : parseAmount(l.taxRate),
});

const safe = (n: number) => (Number.isFinite(n) ? n : 0);

function InvoiceEditor({
  existing,
  prefillAppointmentId,
  prefillPatientId,
}: {
  existing?: Invoice;
  prefillAppointmentId?: string;
  prefillPatientId?: string;
}) {
  const router = useRouter();
  const { openAppointment } = useWorkspace();
  const { patients, appointments, allDoctors, doctors, permissions } = useClinic();
  const {
    services,
    billingSettings,
    money,
    patientBalance,
    suggestLinesForAppointment,
    rowForAppointment,
    unbilledAppointments,
    createInvoice,
    updateInvoice,
    issueInvoice,
  } = useBilling();

  const prefillApt = prefillAppointmentId ? appointments.find((a) => a.id === prefillAppointmentId) : undefined;
  const existingForApt = prefillApt ? rowForAppointment(prefillApt.id) : undefined;
  const prefillPatient = prefillPatientId && patients.some((p) => p.id === prefillPatientId) ? prefillPatientId : '';

  const [patientId, setPatientId] = useState(existing?.patientId ?? prefillApt?.patientId ?? prefillPatient);
  const [appointmentId, setAppointmentId] = useState(existing?.appointmentId ?? (prefillApt && !existingForApt ? prefillApt.id : ''));
  const [doctorId, setDoctorId] = useState(existing?.doctorId ?? prefillApt?.doctorId ?? '');
  const [lines, setLines] = useState<EditorLine[]>(() => {
    if (existing) return existing.lines.map(toEditorLine);
    if (prefillApt && !existingForApt) return suggestLinesForAppointment(prefillApt.id).map(toEditorLine);
    return [];
  });
  const [discountType, setDiscountType] = useState<Invoice['discountType']>(existing?.discountType ?? 'amount');
  const [discountValue, setDiscountValue] = useState(existing && existing.discountValue > 0 ? String(existing.discountValue) : '');
  const [discountReason, setDiscountReason] = useState(existing?.discountReason ?? '');
  const [insuranceOn, setInsuranceOn] = useState(Boolean(existing?.insurance));
  const [payer, setPayer] = useState(existing?.insurance?.payer ?? '');
  const [policyNo, setPolicyNo] = useState(existing?.insurance?.policyNo ?? '');
  const [cover, setCover] = useState(existing?.insurance ? String(existing.insurance.coverAmount) : '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState<string>();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const descRefs = useRef(new Map<string, HTMLInputElement>());
  const focusLineId = useRef<string | null>(null);

  const isEdit = Boolean(existing);
  const isDraft = !existing || existing.lifecycle === 'draft';
  const linkedApt = appointmentId ? appointments.find((a) => a.id === appointmentId) : undefined;
  const visitLocked = (Boolean(prefillApt) && !existingForApt) || Boolean(existing?.appointmentId);
  const balance = patientId ? patientBalance(patientId) : 0;

  /* visits the user can link to (completed, unbilled, for this patient) */
  const visitOptions = useMemo(
    () => (patientId ? unbilledAppointments.filter((a) => a.patientId === patientId).slice(0, 20) : []),
    [patientId, unbilledAppointments]
  );

  /* ---- totals ---- */
  const parsedLines = lines.map(toInvoiceLine);
  const discountNum = safe(parseAmount(discountValue));
  const totals = computeTotals(
    { lines: parsedLines.map((l) => ({ ...l, qty: safe(l.qty), unitPrice: safe(l.unitPrice), taxRate: safe(l.taxRate) })), discountType, discountValue: discountNum },
    [],
    billingSettings.roundToRupee
  );
  const discountPct = discountType === 'percent' ? discountNum : totals.subtotal > 0 ? (discountNum / totals.subtotal) * 100 : 0;
  const overLimit = !permissions.canManageBilling && discountPct > billingSettings.maxStaffDiscountPercent + 0.001;
  const coverNum = insuranceOn ? Math.max(0, safe(parseAmount(cover))) : 0;
  const patientPays = round2(Math.max(0, totals.total - coverNum));

  /* ---- line actions ---- */
  const updateLine = (id: string, patch: Partial<EditorLine>) => setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  const removeLine = (id: string) => setLines((prev) => prev.filter((l) => l.id !== id));
  const addService = (s: BillingService) => {
    setLines((prev) => {
      const same = prev.find((l) => l.serviceId === s.id);
      if (same) return prev.map((l) => (l === same ? { ...l, qty: String(safe(parseAmount(l.qty)) + 1) } : l));
      return [
        ...prev,
        { id: lineId(), serviceId: s.id, description: s.name, category: s.category, code: s.code, qty: '1', unitPrice: String(s.price), taxRate: String(s.taxRate) },
      ];
    });
  };
  const addCustom = () => {
    const id = lineId();
    focusLineId.current = id;
    setLines((prev) => [...prev, { id, description: '', category: 'other', qty: '1', unitPrice: '', taxRate: '0' }]);
  };
  const lineRef = (id: string) => (el: HTMLInputElement | null) => {
    if (el) {
      descRefs.current.set(id, el);
      if (focusLineId.current === id) {
        focusLineId.current = null;
        el.focus();
      }
    } else descRefs.current.delete(id);
  };

  const linkVisit = (id: string) => {
    setAppointmentId(id);
    const apt = appointments.find((a) => a.id === id);
    if (apt) {
      setDoctorId(apt.doctorId);
      if (!lines.some((l) => l.description.trim())) setLines(suggestLinesForAppointment(apt.id).map(toEditorLine));
    }
  };

  const changePatient = (id: string) => {
    setPatientId(id);
    if (!visitLocked) setAppointmentId('');
  };

  /* ---- submit ---- */
  const buildInput = (): InvoiceInput => ({
    patientId,
    doctorId: doctorId || undefined,
    appointmentId: appointmentId || undefined,
    lines: parsedLines,
    discountType,
    discountValue: discountNum,
    discountReason: discountReason.trim() || undefined,
    insurance: insuranceOn ? { payer: payer.trim(), policyNo: policyNo.trim(), coverAmount: round2(coverNum) } : undefined,
    notes: notes.trim() || undefined,
  });

  const localCheck = (): string | undefined => {
    if (!patientId) return 'Choose a patient.';
    if (lines.some((l) => !l.description.trim() && (l.unitPrice.trim() || l.qty !== '1')))
      return 'Every item needs a description. Remove empty rows you don’t need.';
    if (insuranceOn && coverNum > totals.total + 0.004) return 'Insurance cover can’t be more than the invoice total.';
    return undefined;
  };

  const submit = (action: 'draft' | 'issue' | 'pay') => {
    if (busy) return;
    setError(undefined);
    const local = localCheck();
    if (local) {
      setError(local);
      return;
    }
    const input = buildInput();
    setBusy(true);
    if (existing) {
      const res = updateInvoice(existing.id, input);
      if (!res.ok) {
        setError(res.error);
        setBusy(false);
        return;
      }
      if (existing.lifecycle === 'draft' && action !== 'draft') {
        const issued = issueInvoice(existing.id);
        if (!issued.ok) {
          setError(issued.error);
          setBusy(false);
          return;
        }
      }
      router.push(`/billing/${existing.id}${action === 'pay' ? '?pay=1' : ''}`);
      return;
    }
    const res = createInvoice(input, { issue: action !== 'draft' });
    if (!res.ok || !res.invoice) {
      setError(res.error ?? 'Something went wrong. Please try again.');
      setBusy(false);
      return;
    }
    router.push(`/billing/${res.invoice.id}${action === 'pay' ? '?pay=1' : ''}`);
  };

  const title = isEdit ? `Edit ${existing!.number}` : 'New invoice';
  const backHref = existing ? `/billing/${existing.id}` : '/billing';

  return (
    <div className="min-w-0">
      <PageHeader
        eyebrow={
          <Link href={backHref} className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> {existing ? existing.number : 'Billing'}
          </Link>
        }
        title={title}
        description={isEdit && !isDraft ? 'This invoice is issued but unpaid, so you can still change it.' : 'Add the items, check the totals, then issue it.'}
      />

      {existingForApt && (
        <div className="mb-4">
          <Alert tone="sky">
            This visit already has invoice{' '}
            <Link href={`/billing/${existingForApt.invoice.id}`} className="font-semibold underline">
              {existingForApt.invoice.number}
            </Link>
            . You can open it, or create a separate invoice without linking the visit.
          </Alert>
        </div>
      )}

      <form
        className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]"
        onSubmit={(e) => {
          e.preventDefault();
          submit('issue');
        }}
        noValidate
      >
        <div className="min-w-0 space-y-5">
          {/* Patient & visit */}
          <Card className="min-w-0">
            <CardHeader title="Patient & visit" />
            <div className="space-y-4">
              <div>
                <FieldLabel htmlFor="invoice-patient" required>
                  Patient
                </FieldLabel>
                <PatientPicker id="invoice-patient" value={patientId} onChange={changePatient} locked={visitLocked && Boolean(appointmentId)} />
                {balance > 0 && (
                  <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">
                    Already owes {money(balance)} on earlier invoices.
                  </p>
                )}
              </div>

              {linkedApt ? (
                <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3">
                  <CalendarClock className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-semibold text-[var(--text-primary)]">
                      {linkedApt.type} · {formatDateMedium(linkedApt.date)}, {formatTime12(linkedApt.startTime)}
                    </p>
                    <p className="truncate text-xs text-[var(--text-secondary)]">{linkedApt.doctorName}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" className="chip" onClick={() => openAppointment(linkedApt.id)}>
                      Open visit
                    </button>
                    {!visitLocked && (
                      <button type="button" className="chip" onClick={() => setAppointmentId('')} aria-label="Unlink visit">
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="min-w-0">
                    <FieldLabel htmlFor="invoice-visit" hint="Optional">
                      Visit
                    </FieldLabel>
                    <select
                      id="invoice-visit"
                      className="field"
                      value=""
                      disabled={!patientId || visitOptions.length === 0}
                      onChange={(e) => e.target.value && linkVisit(e.target.value)}
                    >
                      <option value="">
                        {!patientId ? 'Choose a patient first' : visitOptions.length === 0 ? 'No unbilled visits' : 'Link a completed visit'}
                      </option>
                      {visitOptions.map((a) => (
                        <option key={a.id} value={a.id}>
                          {formatDateMedium(a.date)} · {a.type} · {a.doctorName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="min-w-0">
                    <FieldLabel htmlFor="invoice-doctor" hint="Optional">
                      Doctor
                    </FieldLabel>
                    <select id="invoice-doctor" className="field" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                      <option value="">No doctor</option>
                      {(doctors.some((d) => d.id === doctorId) || !doctorId ? doctors : [...doctors, ...allDoctors.filter((d) => d.id === doctorId)]).map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Items */}
          <Card className="min-w-0">
            <CardHeader
              title="Items"
              description="Prices come from the price list. You can change them for this invoice."
              actions={
                <>
                  <button
                    type="button"
                    className={cx('btn-secondary h-9 gap-1.5 px-3.5 text-xs', pickerOpen && 'border-[var(--brand-primary)]')}
                    aria-expanded={pickerOpen}
                    aria-controls="price-list-panel"
                    onClick={() => setPickerOpen((o) => !o)}
                  >
                    <ListPlus className="h-4 w-4" aria-hidden="true" /> Price list
                  </button>
                  <button type="button" className="btn-secondary h-9 gap-1.5 px-3.5 text-xs" onClick={addCustom}>
                    <Plus className="h-4 w-4" aria-hidden="true" /> Custom line
                  </button>
                </>
              }
            />

            {pickerOpen && <PriceListPanel services={services} money={money} onAdd={addService} onClose={() => setPickerOpen(false)} />}

            {lines.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] px-4 py-8 text-center">
                <p className="text-sm font-semibold text-[var(--text-primary)]">No items yet</p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">Add something from the price list or type a custom line.</p>
                {!pickerOpen && (
                  <button type="button" className="btn-primary mt-3 h-9 gap-1.5 px-4 text-xs" onClick={() => setPickerOpen(true)}>
                    <ListPlus className="h-4 w-4" aria-hidden="true" /> Open price list
                  </button>
                )}
              </div>
            ) : (
              <div className="min-w-0">
                <div
                  aria-hidden="true"
                  className="hidden grid-cols-[minmax(0,1fr)_4.5rem_6.5rem_4.5rem_6.5rem_2.25rem] gap-2 px-1 pb-1.5 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase md:grid"
                >
                  <span>Description</span>
                  <span>Qty</span>
                  <span>Unit price</span>
                  <span>GST %</span>
                  <span className="text-right">Amount</span>
                  <span />
                </div>
                <ul className="space-y-2">
                  {lines.map((l, i) => {
                    const parsed = parsedLines[i];
                    const amount = lineAmount({ qty: safe(parsed.qty), unitPrice: safe(parsed.unitPrice) });
                    const n = i + 1;
                    return (
                      <li
                        key={l.id}
                        className="grid grid-cols-3 gap-2 rounded-2xl border border-[var(--border-subtle)] p-2.5 md:grid-cols-[minmax(0,1fr)_4.5rem_6.5rem_4.5rem_6.5rem_2.25rem] md:items-center md:rounded-xl md:border-0 md:p-1"
                      >
                        <div className="col-span-3 flex min-w-0 items-center gap-2 md:col-span-1">
                          <input
                            ref={lineRef(l.id)}
                            className="field min-w-0"
                            value={l.description}
                            placeholder="Description"
                            aria-label={`Item ${n} description`}
                            onChange={(e) => updateLine(l.id, { description: e.target.value })}
                          />
                          {l.code && <span className="hidden shrink-0 text-[11px] text-[var(--text-muted)] tabular-nums lg:inline">{l.code}</span>}
                        </div>
                        <NumberCell label={`Item ${n} quantity`} short="Qty" value={l.qty} onChange={(v) => updateLine(l.id, { qty: v })} invalid={!(safe(parsed.qty) > 0)} />
                        <NumberCell
                          label={`Item ${n} unit price`}
                          short="Price"
                          value={l.unitPrice}
                          onChange={(v) => updateLine(l.id, { unitPrice: v })}
                          invalid={!(parsed.unitPrice >= 0)}
                          placeholder="0.00"
                        />
                        <NumberCell label={`Item ${n} GST percent`} short="GST %" value={l.taxRate} onChange={(v) => updateLine(l.id, { taxRate: v })} invalid={!(parsed.taxRate >= 0)} />
                        <div className="col-span-2 flex items-center text-sm font-semibold text-[var(--text-primary)] tabular-nums md:col-span-1 md:justify-end">
                          <span className="mr-1 text-xs font-normal text-[var(--text-muted)] md:hidden">Amount</span>
                          {money(amount)}
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => removeLine(l.id)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-muted)] transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                            aria-label={`Remove item ${n}${l.description ? `, ${l.description}` : ''}`}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </Card>

          {/* Discount & insurance */}
          <Card className="min-w-0">
            <CardHeader title="Discount & insurance" />
            <div className="space-y-5">
              <fieldset className="space-y-3">
                <legend className="sr-only">Discount</legend>
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <p className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Discount</p>
                    <Segmented
                      label="Discount type"
                      size="sm"
                      value={discountType}
                      onChange={setDiscountType}
                      options={[
                        { value: 'amount', label: billingSettings.currencySymbol },
                        { value: 'percent', label: '%' },
                      ]}
                    />
                  </div>
                  <div className="w-32">
                    <label htmlFor="discount-value" className="sr-only">
                      Discount {discountType === 'percent' ? 'percent' : 'amount'}
                    </label>
                    <input
                      id="discount-value"
                      className="field tabular-nums"
                      inputMode="decimal"
                      placeholder={discountType === 'percent' ? '0 %' : '0.00'}
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                    />
                  </div>
                  {totals.discount > 0 && <span className="pb-2.5 text-xs text-[var(--text-secondary)] tabular-nums">−{money(totals.discount)}</span>}
                </div>
                {!permissions.canManageBilling && (
                  <p className={cx('text-xs', overLimit ? 'font-semibold text-rose-600 dark:text-rose-400' : 'text-[var(--text-muted)]')}>
                    You can give up to {billingSettings.maxStaffDiscountPercent}% off. Bigger discounts need an admin.
                  </p>
                )}
                {discountNum > 0 && (
                  <div>
                    <FieldLabel htmlFor="discount-reason" required>
                      Reason for discount
                    </FieldLabel>
                    <input
                      id="discount-reason"
                      className="field"
                      value={discountReason}
                      onChange={(e) => setDiscountReason(e.target.value)}
                      placeholder="e.g. Senior citizen, staff family, goodwill"
                    />
                  </div>
                )}
              </fieldset>

              <div className="border-t border-[var(--border-subtle)] pt-4">
                <Toggle checked={insuranceOn} onChange={setInsuranceOn} label="Insurance / TPA (cashless)" description="The insurer or TPA settles part of this bill directly." />
                {insuranceOn && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <div className="min-w-0">
                      <FieldLabel htmlFor="ins-payer" required>
                        Insurer / TPA
                      </FieldLabel>
                      <input id="ins-payer" className="field" value={payer} onChange={(e) => setPayer(e.target.value)} />
                    </div>
                    <div className="min-w-0">
                      <FieldLabel htmlFor="ins-policy" required>
                        Policy number
                      </FieldLabel>
                      <input id="ins-policy" className="field" value={policyNo} onChange={(e) => setPolicyNo(e.target.value)} />
                    </div>
                    <div className="min-w-0">
                      <FieldLabel htmlFor="ins-cover">Expected cover</FieldLabel>
                      <input
                        id="ins-cover"
                        className="field tabular-nums"
                        inputMode="decimal"
                        placeholder="0.00"
                        value={cover}
                        onChange={(e) => setCover(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </Card>

          <Card className="min-w-0">
            <FieldLabel htmlFor="invoice-notes" hint="Printed on the invoice">
              Notes
            </FieldLabel>
            <textarea id="invoice-notes" className="field h-auto py-2" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Card>
        </div>

        {/* Totals */}
        <div className="min-w-0">
          <Card className="space-y-4 xl:sticky xl:top-20">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Totals</h2>
            <dl className="space-y-2 text-sm">
              <TotalRow label="Subtotal" value={money(totals.subtotal)} />
              {totals.discount > 0 && <TotalRow label="Discount" value={`−${money(totals.discount)}`} />}
              {totals.tax > 0 ? (
                <>
                  <TotalRow label="CGST" value={money(totals.cgst)} />
                  <TotalRow label="SGST" value={money(totals.sgst)} />
                </>
              ) : (
                <TotalRow label="GST" value={money(0)} />
              )}
              {totals.roundOff !== 0 && <TotalRow label="Round off" value={money(totals.roundOff)} />}
              <div className="border-t border-[var(--border-subtle)] pt-2">
                <TotalRow label="Total" value={money(totals.total)} strong />
              </div>
              {insuranceOn && (
                <>
                  <TotalRow label="Insurance cover" value={`−${money(coverNum)}`} />
                  <TotalRow label="Patient payable" value={money(patientPays)} strong />
                </>
              )}
            </dl>

            <div aria-live="assertive">{error && <Alert tone="rose">{error}</Alert>}</div>
            <FieldError>{overLimit ? `Discount is over ${billingSettings.maxStaffDiscountPercent}%.` : undefined}</FieldError>

            <div className="flex flex-col gap-2">
              {isDraft ? (
                <>
                  <button type="button" className="btn-primary h-10 gap-1.5 px-4 text-sm" onClick={() => submit('pay')} disabled={busy}>
                    <Wallet className="h-4 w-4" aria-hidden="true" /> Issue &amp; take payment
                  </button>
                  <button type="submit" className="btn-secondary h-10 gap-1.5 px-4 text-sm" disabled={busy}>
                    <FileCheck2 className="h-4 w-4" aria-hidden="true" /> Issue invoice
                  </button>
                  <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={() => submit('draft')} disabled={busy}>
                    Save draft
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="btn-primary h-10 gap-1.5 px-4 text-sm" onClick={() => submit('draft')} disabled={busy}>
                    Save changes
                  </button>
                  <button type="button" className="btn-secondary h-10 gap-1.5 px-4 text-sm" onClick={() => submit('pay')} disabled={busy}>
                    <Wallet className="h-4 w-4" aria-hidden="true" /> Save &amp; take payment
                  </button>
                </>
              )}
              <Link href={backHref} className="py-1 text-center text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                Cancel
              </Link>
            </div>
          </Card>
        </div>
      </form>
    </div>
  );
}

function TotalRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={strong ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}>{label}</dt>
      <dd className={cx('tabular-nums', strong ? 'text-lg font-bold text-[var(--text-primary)]' : 'text-[var(--text-primary)]')}>{value}</dd>
    </div>
  );
}

function NumberCell({
  label,
  short,
  value,
  onChange,
  invalid,
  placeholder,
}: {
  label: string;
  short: string;
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[11px] font-semibold text-[var(--text-muted)] md:hidden" aria-hidden="true">
        {short}
      </span>
      <input
        className={cx('field px-2 tabular-nums', invalid && 'border-rose-400 dark:border-rose-500')}
        inputMode="decimal"
        aria-label={label}
        aria-invalid={invalid || undefined}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function PriceListPanel({
  services,
  money,
  onAdd,
  onClose,
}: {
  services: BillingService[];
  money: (n: number) => string;
  onAdd: (s: BillingService) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [added, setAdded] = useState<string>();
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = services.filter((s) => s.isActive && (!q || s.name.toLowerCase().includes(q) || s.code?.toLowerCase().includes(q)));
    return (Object.keys(SERVICE_CATEGORY_META) as ServiceCategory[])
      .map((c) => ({ category: c, items: list.filter((s) => s.category === c) }))
      .filter((g) => g.items.length > 0);
  }, [query, services]);

  return (
    <div id="price-list-panel" className="mb-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
          <input
            type="search"
            className="field pl-9"
            placeholder="Search services or codes"
            aria-label="Search price list"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
            }}
          />
        </div>
        <button type="button" className="chip" onClick={onClose}>
          Done
        </button>
      </div>
      <p className="sr-only" aria-live="polite">
        {added ? `Added ${added}` : ''}
      </p>
      <div className="mt-2 max-h-72 space-y-3 overflow-y-auto pr-1">
        {groups.length === 0 ? (
          <p className="px-2 py-4 text-center text-xs text-[var(--text-muted)]">Nothing matches “{query}”. Try a custom line instead.</p>
        ) : (
          groups.map((g) => (
            <div key={g.category}>
              <p className="px-2 pb-1 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">{SERVICE_CATEGORY_META[g.category].label}</p>
              <ul>
                {g.items.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onAdd(s);
                        setAdded(s.name);
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm hover:bg-[var(--bg-muted)] focus-visible:bg-[var(--bg-muted)]"
                    >
                      <Plus className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]">{s.name}</span>
                      {s.code && <span className="hidden shrink-0 text-xs text-[var(--text-muted)] tabular-nums sm:inline">{s.code}</span>}
                      <span className="shrink-0 font-semibold text-[var(--text-primary)] tabular-nums">{money(s.price)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
