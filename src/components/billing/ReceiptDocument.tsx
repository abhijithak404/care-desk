'use client';

import React from 'react';
import { Activity } from 'lucide-react';
import { useBilling } from '@/context/BillingContext';
import { useClinic } from '@/context/ClinicContext';
import { PAYMENT_METHOD_META, amountInWords } from '@/lib/billing';
import { formatDateMedium, formatTime12 } from '@/lib/dates';
import type { Invoice, Payment } from '@/types/billing';

/** Compact payment / refund receipt, used on screen and for printing. */
export function ReceiptDocument({
  payment,
  invoice,
  balanceAfter,
  printId,
}: {
  payment: Payment;
  invoice: Invoice;
  /** Balance remaining on the invoice (shown when known). */
  balanceAfter?: number;
  printId?: string;
}) {
  const { settings } = useClinic();
  const { billingSettings, money } = useBilling();
  const refund = payment.kind === 'refund';
  const change = payment.method === 'cash' && payment.tendered !== undefined ? payment.tendered - payment.amount : 0;

  return (
    <article
      id={printId}
      aria-label={`${refund ? 'Refund' : 'Payment'} receipt ${payment.receiptNo}`}
      className="rx-document mx-auto max-w-sm rounded-2xl border border-[var(--border-subtle)] bg-white p-5 text-slate-900 shadow-sm"
    >
      <header className="flex items-center gap-2.5 border-b-2 border-teal-700 pb-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white">
          <Activity className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="font-bold">{settings.name}</p>
          <p className="text-[10px] text-slate-500">{settings.address}</p>
          <p className="text-[10px] text-slate-500">
            {settings.phone} · GSTIN {billingSettings.taxId}
          </p>
        </div>
      </header>
      <p className="mt-3 text-center text-sm font-bold tracking-wider uppercase">{refund ? 'Refund receipt' : 'Payment receipt'}</p>
      <dl className="mt-3 space-y-1 text-xs">
        <Row label="Receipt no." value={payment.receiptNo} />
        <Row label="Date" value={`${formatDateMedium(payment.date)}, ${formatTime12(payment.time)}`} />
        <Row label="Invoice" value={invoice.number} />
        <Row label="Patient" value={invoice.patientName} />
        <Row label="Method" value={PAYMENT_METHOD_META[payment.method].label} />
        {payment.reference && <Row label={PAYMENT_METHOD_META[payment.method].referenceLabel} value={payment.reference} />}
        {payment.tendered !== undefined && payment.method === 'cash' && <Row label="Cash received" value={money(payment.tendered)} />}
        {change > 0 && <Row label="Change given" value={money(change)} />}
        {payment.note && <Row label={refund ? 'Reason' : 'Note'} value={payment.note} />}
        <Row label={refund ? 'Refunded by' : 'Received by'} value={payment.receivedBy} />
      </dl>
      <div className="mt-3 flex items-baseline justify-between border-t border-dashed border-slate-300 pt-3">
        <span className="text-sm font-semibold">{refund ? 'Amount refunded' : 'Amount received'}</span>
        <span className="text-lg font-bold tabular-nums">{money(Math.abs(payment.amount))}</span>
      </div>
      <p className="mt-1 text-[11px] text-slate-600">{amountInWords(Math.abs(payment.amount))}</p>
      {balanceAfter !== undefined && !refund && (
        <p className="mt-2 text-xs text-slate-600">{balanceAfter > 0 ? `Balance still due: ${money(balanceAfter)}` : 'Invoice paid in full.'}</p>
      )}
      <p className="mt-4 text-center text-[10px] text-slate-400">{billingSettings.invoiceFooter}</p>
    </article>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="shrink-0 text-slate-500">{label}</dt>
      <dd className="min-w-0 text-right font-medium break-words">{value}</dd>
    </div>
  );
}
