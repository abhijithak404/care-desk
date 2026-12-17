'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Ban, CalendarClock, FileCheck2, FileQuestion, History, Link2, Pencil, Printer, Trash2, Undo2, Wallet } from 'lucide-react';
import { PageFrame, useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, Avatar, Card, CardHeader, EmptyState, FieldError, FieldLabel, cx } from '@/components/ui/primitives';
import { useBilling, type InvoiceRow } from '@/context/BillingContext';
import { useClinic } from '@/context/ClinicContext';
import { PAYMENT_METHOD_META, round2 } from '@/lib/billing';
import { formatDateMedium, formatTime12 } from '@/lib/dates';
import { printElement } from '@/lib/print';
import type { PaymentMethod } from '@/types/billing';
import { InvoiceStatusPill, LinkPaymentTag, MethodLabel, isLinkPayment, parseAmount, splitStamp } from './billing-ui';
import { PaymentLinksPanel, SendPaymentLinkDialog, canSendLink } from '@/components/comms/PaymentLinks';
import { InvoiceDocument } from './InvoiceDocument';
import { ReceiptDocument } from './ReceiptDocument';
import { RecordPaymentDialog } from './RecordPaymentDialog';

export function InvoiceDetailPage() {
  return (
    <PageFrame access={(p) => p.canBill}>
      <InvoiceDetailContent />
    </PageFrame>
  );
}

function InvoiceDetailContent() {
  const params = useParams<{ id: string }>();
  const { rowById } = useBilling();
  const row = rowById(params.id);

  if (!row) {
    return (
      <Card>
        <EmptyState
          icon={FileQuestion}
          title="We couldn’t find that invoice"
          description="It may have been a draft that was deleted, or the link is wrong."
          action={
            <Link href="/billing" className="btn-primary h-9 gap-1.5 px-4 text-xs">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to billing
            </Link>
          }
        />
      </Card>
    );
  }
  return <InvoiceDetailView row={row} />;
}

function stampLabel(stamp: string) {
  const { date, time } = splitStamp(stamp);
  return `${formatDateMedium(date)}${time ? `, ${formatTime12(time)}` : ''}`;
}

function InvoiceDetailView({ row }: { row: InvoiceRow }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { openAppointment } = useWorkspace();
  const { permissions, appointments } = useClinic();
  const { money, issueInvoice, deleteDraft } = useBilling();
  const { invoice, totals, status, payments } = row;

  const wantsPay = searchParams.get('pay') === '1';
  const canPay = permissions.canBill && invoice.lifecycle === 'issued' && totals.balance > 0;
  const [payOpen, setPayOpen] = useState(wantsPay && canPay);
  const [voidOpen, setVoidOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const canLink = canSendLink(row, permissions.canBill);
  const [error, setError] = useState<string>();

  const closePay = () => {
    setPayOpen(false);
    if (wantsPay) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete('pay');
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }
  };

  const isDraft = invoice.lifecycle === 'draft';
  const isIssued = invoice.lifecycle === 'issued';
  const canEdit = (isDraft || isIssued) && payments.length === 0;
  const canVoid = isIssued && totals.netPaid <= 0.004;
  const canRefund = permissions.canManageBilling && totals.netPaid > 0.004;
  const apt = invoice.appointmentId ? appointments.find((a) => a.id === invoice.appointmentId) : undefined;
  const docId = `invoice-print-${invoice.id}`;

  const issue = () => {
    const res = issueInvoice(invoice.id);
    setError(res.ok ? undefined : res.error);
  };

  return (
    <div className="min-w-0">
      {/* Header */}
      <div className="mb-5 min-w-0">
        <Link href="/billing" className="mb-1 inline-flex items-center gap-1 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase hover:text-[var(--text-primary)]">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Billing
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">{invoice.number}</h1>
              <InvoiceStatusPill status={status} />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-[var(--text-secondary)]">
              <Link href={`/patients/${invoice.patientId}`} className="inline-flex min-w-0 items-center gap-2 font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline">
                <Avatar name={invoice.patientName} size={24} />
                <span className="truncate">{invoice.patientName}</span>
              </Link>
              {invoice.appointmentId && (
                <button
                  type="button"
                  onClick={() => openAppointment(invoice.appointmentId!)}
                  className="inline-flex items-center gap-1.5 font-medium text-[var(--brand-primary)] hover:underline"
                >
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  {apt ? `${apt.type} · ${formatDateMedium(apt.date)}` : 'Open visit'}
                </button>
              )}
              {invoice.doctorName && <span>{invoice.doctorName}</span>}
            </div>
            <p className="mt-1.5 text-xs text-[var(--text-muted)]">
              {invoice.issuedAt ? `Issued ${stampLabel(invoice.issuedAt)}` : `Draft created ${formatDateMedium(invoice.date)}`}
              {isIssued && ` · Due ${formatDateMedium(invoice.dueDate)}`}
              {` · By ${invoice.createdBy}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-secondary h-10 gap-1.5 px-4 text-sm" onClick={() => printElement(docId, `Invoice ${invoice.number}`)}>
              <Printer className="h-4 w-4" aria-hidden="true" /> Print
            </button>
            {isDraft && (
              <>
                <button type="button" className="btn-secondary h-10 gap-1.5 px-4 text-sm" onClick={() => setDeleteOpen(true)}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete draft
                </button>
                <Link href={`/billing/${invoice.id}/edit`} className="btn-secondary h-10 gap-1.5 px-4 text-sm">
                  <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
                </Link>
                <button type="button" className="btn-primary h-10 gap-1.5 px-4 text-sm" onClick={issue}>
                  <FileCheck2 className="h-4 w-4" aria-hidden="true" /> Issue invoice
                </button>
              </>
            )}
            {isIssued && (
              <>
                {canVoid && (
                  <button type="button" className="btn-secondary h-10 gap-1.5 px-4 text-sm" onClick={() => setVoidOpen(true)}>
                    <Ban className="h-4 w-4" aria-hidden="true" /> Void
                  </button>
                )}
                {canRefund && (
                  <button type="button" className="btn-secondary h-10 gap-1.5 px-4 text-sm" onClick={() => setRefundOpen(true)}>
                    <Undo2 className="h-4 w-4" aria-hidden="true" /> Refund
                  </button>
                )}
                {canEdit && (
                  <Link href={`/billing/${invoice.id}/edit`} className="btn-secondary h-10 gap-1.5 px-4 text-sm">
                    <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
                  </Link>
                )}
                {canLink && (
                  <button type="button" className="btn-secondary h-10 gap-1.5 px-4 text-sm" onClick={() => setLinkOpen(true)}>
                    <Link2 className="h-4 w-4" aria-hidden="true" /> Send payment link
                  </button>
                )}
                {canPay && (
                  <button type="button" className="btn-primary h-10 gap-1.5 px-4 text-sm" onClick={() => setPayOpen(true)}>
                    <Wallet className="h-4 w-4" aria-hidden="true" /> Record payment
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        {error && (
          <div className="mt-3">
            <Alert tone="rose">{error}</Alert>
          </div>
        )}
        {status === 'void' && (
          <div className="mt-3">
            <Alert tone="amber">
              Voided{invoice.voidedBy ? ` by ${invoice.voidedBy}` : ''}
              {invoice.voidReason ? `: ${invoice.voidReason}` : ''}. It no longer counts toward balances.
            </Alert>
          </div>
        )}
      </div>

      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          <InvoiceDocument row={row} printId={docId} />
        </div>

        <div className="min-w-0 space-y-5">
          {/* Summary */}
          <Card>
            <dl className="space-y-2 text-sm">
              <SummaryRow label="Total" value={money(totals.total)} />
              <SummaryRow label="Paid" value={money(totals.paid)} />
              {totals.refunded > 0 && <SummaryRow label="Refunded" value={money(-totals.refunded)} tone="rose" />}
              <div className="border-t border-[var(--border-subtle)] pt-2">
                <SummaryRow label="Balance" value={isIssued ? money(totals.balance) : '—'} strong />
              </div>
            </dl>
          </Card>

          <PaymentsPanel row={row} money={money} />

          <PaymentLinksPanel row={row} onSend={() => setLinkOpen(true)} />

          {/* History */}
          <Card>
            <CardHeader title="History" icon={History} />
            <ol className="relative space-y-3 border-l border-[var(--border-subtle)] pl-4">
              {[...invoice.history].reverse().map((h, i) => (
                <li key={`${h.at}-${i}`} className="relative">
                  <span className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-surface)] bg-[var(--brand-primary)]" aria-hidden="true" />
                  <p className="text-sm font-medium text-[var(--text-primary)]">{h.label}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {stampLabel(h.at)} · {h.by}
                  </p>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>

      {permissions.canBill && <RecordPaymentDialog invoiceId={invoice.id} open={payOpen} onClose={closePay} />}
      {canLink && <SendPaymentLinkDialog row={row} open={linkOpen} onClose={() => setLinkOpen(false)} />}
      <VoidDialog row={row} open={voidOpen} onClose={() => setVoidOpen(false)} />
      {canRefund && <RefundDialog row={row} open={refundOpen} onClose={() => setRefundOpen(false)} />}
      <NativeDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        titleId="delete-draft-title"
        title="Delete this draft?"
        subtitle={`${invoice.number} · ${invoice.patientName}`}
        maxWidthClass="max-w-md"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={() => setDeleteOpen(false)}>
              Keep draft
            </button>
            <button
              type="button"
              className="btn-primary h-10 bg-rose-600 px-4 text-sm hover:bg-rose-700"
              onClick={() => {
                const res = deleteDraft(invoice.id);
                if (res.ok) router.push('/billing');
                else {
                  setError(res.error);
                  setDeleteOpen(false);
                }
              }}
            >
              Delete draft
            </button>
          </div>
        }
      >
        <p className="text-sm text-[var(--text-secondary)]">The draft will be removed. This can’t be undone.</p>
      </NativeDialog>
    </div>
  );
}

function SummaryRow({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: 'rose' }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={strong ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}>{label}</dt>
      <dd
        className={cx(
          'tabular-nums',
          strong ? 'text-lg font-bold text-[var(--text-primary)]' : 'text-[var(--text-primary)]',
          tone === 'rose' && 'text-rose-600 dark:text-rose-400'
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function PaymentsPanel({ row, money }: { row: InvoiceRow; money: (n: number) => string }) {
  const { payments, invoice } = row;
  return (
    <Card>
      <CardHeader title="Payments" icon={Wallet} description={payments.length ? `${payments.length} transaction${payments.length === 1 ? '' : 's'}` : undefined} />
      {payments.length === 0 ? (
        <p className="text-sm text-[var(--text-secondary)]">{invoice.lifecycle === 'issued' ? 'No payments yet.' : 'Payments can be taken once the invoice is issued.'}</p>
      ) : (
        <ul className="space-y-2">
          {payments.map((p) => {
            const refund = p.kind === 'refund';
            const printId = `receipt-print-${p.id}`;
            return (
              <li
                key={p.id}
                className={cx(
                  'rounded-2xl border p-3',
                  refund ? 'border-rose-200 bg-rose-50/60 dark:border-rose-500/30 dark:bg-rose-500/5' : 'border-[var(--border-subtle)]'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                      {p.receiptNo}
                      {refund && <span className="ml-1.5 text-xs text-rose-600 dark:text-rose-400">Refund</span>}
                      {isLinkPayment(p) && <LinkPaymentTag className="ml-1.5 align-middle" />}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatDateMedium(p.date)}, {formatTime12(p.time)} · {p.receivedBy}
                    </p>
                  </div>
                  <span className={cx('shrink-0 text-sm font-semibold tabular-nums', refund ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--text-primary)]')}>
                    {money(p.amount)}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                  <span className="flex min-w-0 flex-wrap items-center gap-x-2">
                    <MethodLabel method={p.method} />
                    {p.reference && <span className="truncate">· {p.reference}</span>}
                  </span>
                  <button
                    type="button"
                    className="chip gap-1"
                    onClick={() => printElement(printId, `Receipt ${p.receiptNo}`)}
                    aria-label={`Print receipt ${p.receiptNo}`}
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" /> Receipt
                  </button>
                </div>
                {p.note && <p className="mt-1 text-xs text-[var(--text-secondary)]">{refund ? 'Reason: ' : 'Note: '}{p.note}</p>}
                <div className="hidden">
                  <ReceiptDocument payment={p} invoice={invoice} printId={printId} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Void                                                                */
/* ------------------------------------------------------------------ */

function VoidDialog({ row, open, onClose }: { row: InvoiceRow; open: boolean; onClose: () => void }) {
  const [session, setSession] = useState(0);
  const close = () => {
    onClose();
    setSession((s) => s + 1);
  };
  return (
    <NativeDialog open={open} onClose={close} titleId="void-invoice-title" title="Void invoice" subtitle={`${row.invoice.number} · ${row.invoice.patientName}`} maxWidthClass="max-w-md">
      <VoidForm key={session} row={row} onClose={close} />
    </NativeDialog>
  );
}

function VoidForm({ row, onClose }: { row: InvoiceRow; onClose: () => void }) {
  const { voidInvoice } = useBilling();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = voidInvoice(row.invoice.id, reason);
    if (res.ok) onClose();
    else setError(res.error);
  };
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <p className="text-sm text-[var(--text-secondary)]">The invoice stays on record but won’t count toward any balance. This can’t be undone.</p>
      <div>
        <FieldLabel htmlFor="void-reason" required>
          Reason
        </FieldLabel>
        <textarea
          id="void-reason"
          className="field h-auto py-2"
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Raised by mistake, duplicate of another invoice"
          aria-describedby={error ? 'void-error' : undefined}
        />
        <FieldError id="void-error">{error}</FieldError>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="btn-primary h-10 bg-rose-600 px-4 text-sm hover:bg-rose-700">
          Void invoice
        </button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Refund                                                              */
/* ------------------------------------------------------------------ */

function RefundDialog({ row, open, onClose }: { row: InvoiceRow; open: boolean; onClose: () => void }) {
  const [session, setSession] = useState(0);
  const close = () => {
    onClose();
    setSession((s) => s + 1);
  };
  return (
    <NativeDialog open={open} onClose={close} titleId="refund-title" title="Refund" subtitle={`${row.invoice.number} · ${row.invoice.patientName}`} maxWidthClass="max-w-md">
      <RefundForm key={session} row={row} onClose={close} />
    </NativeDialog>
  );
}

function RefundForm({ row, onClose }: { row: InvoiceRow; onClose: () => void }) {
  const { today } = useClinic();
  const { refundPayment, money, daySummary } = useBilling();

  const byMethod = new Map<PaymentMethod, number>();
  for (const p of row.payments) byMethod.set(p.method, round2((byMethod.get(p.method) ?? 0) + p.amount));
  const methods = [...byMethod.entries()].filter(([, v]) => v > 0.004).map(([m]) => m);

  const maxFor = (m: PaymentMethod) => round2(Math.min(byMethod.get(m) ?? 0, row.totals.netPaid));
  const [method, setMethod] = useState<PaymentMethod | undefined>(methods[0]);
  const [amount, setAmount] = useState(methods[0] ? maxFor(methods[0]).toFixed(2) : '');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const closed = Boolean(daySummary(today).closing);

  if (!method) return <Alert tone="sky">Nothing left to refund on this invoice.</Alert>;
  const max = maxFor(method);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseAmount(amount);
    if (!Number.isFinite(n) || n <= 0) {
      setError('Enter an amount above 0.');
      return;
    }
    if (n > max + 0.004) {
      setError(`You can refund up to ${money(max)} by ${PAYMENT_METHOD_META[method].label}.`);
      return;
    }
    const res = refundPayment({ invoiceId: row.invoice.id, amount: n, method, reason });
    if (res.ok) onClose();
    else setError(res.error);
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {closed && <Alert tone="amber">Today’s register is closed. Reopen it on the Day close tab to issue refunds.</Alert>}
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Refund to</legend>
        <div className="flex flex-wrap gap-1.5">
          {methods.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={method === m}
              className={cx('chip gap-1.5', method === m && 'chip-on')}
              onClick={() => {
                setMethod(m);
                setAmount(maxFor(m).toFixed(2));
                setError(undefined);
              }}
            >
              <MethodLabel method={m} /> <span className="tabular-nums opacity-80">{money(maxFor(m))}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <div>
        <FieldLabel htmlFor="refund-amount" required hint={`Up to ${money(max)}`}>
          Amount
        </FieldLabel>
        <input id="refund-amount" className="field tabular-nums" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </div>
      <div>
        <FieldLabel htmlFor="refund-reason" required>
          Reason
        </FieldLabel>
        <textarea id="refund-reason" className="field h-auto py-2" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <FieldError>{error}</FieldError>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="btn-primary h-10 px-4 text-sm" disabled={closed}>
          Refund {Number.isFinite(parseAmount(amount)) && parseAmount(amount) > 0 ? money(parseAmount(amount)) : ''}
        </button>
      </div>
    </form>
  );
}
