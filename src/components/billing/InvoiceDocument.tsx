'use client';

import React from 'react';
import { Activity } from 'lucide-react';
import type { InvoiceRow } from '@/context/BillingContext';
import { useBilling } from '@/context/BillingContext';
import { useClinic } from '@/context/ClinicContext';
import { PAYMENT_METHOD_META, amountInWords, lineAmount, round2 } from '@/lib/billing';
import { formatDateMedium, formatTime12 } from '@/lib/dates';
import { splitStamp } from './billing-ui';

/** CGST/SGST split per GST rate, after the invoice discount. Last row absorbs rounding. */
function gstBreakdown(row: InvoiceRow) {
  const { invoice, totals } = row;
  const factor = totals.subtotal > 0 ? (totals.subtotal - totals.discount) / totals.subtotal : 0;
  const byRate = new Map<number, number>();
  for (const l of invoice.lines) {
    if (l.taxRate > 0) byRate.set(l.taxRate, (byRate.get(l.taxRate) ?? 0) + lineAmount(l) * factor);
  }
  const rates = [...byRate.keys()].sort((a, b) => a - b);
  let cgstLeft = totals.cgst;
  let sgstLeft = totals.sgst;
  return rates.map((rate, i) => {
    const taxable = round2(byRate.get(rate)!);
    const last = i === rates.length - 1;
    const half = round2((taxable * rate) / 200);
    const cgst = last ? round2(cgstLeft) : half;
    const sgst = last ? round2(sgstLeft) : half;
    cgstLeft -= cgst;
    sgstLeft -= sgst;
    return { rate, taxable, cgst, sgst };
  });
}

const fmtRate = (r: number) => `${Number.isInteger(r) ? r : r.toFixed(1)}%`;

/** Printable GST tax invoice / bill of supply. */
export function InvoiceDocument({ row, printId }: { row: InvoiceRow; printId?: string }) {
  const { settings, patients } = useClinic();
  const { billingSettings, money } = useBilling();
  const { invoice, totals, status, payments } = row;
  const patient = patients.find((p) => p.id === invoice.patientId);
  const isTaxInvoice = totals.tax > 0;
  const docTitle = isTaxInvoice ? 'Tax Invoice' : 'Bill of Supply';
  const gst = gstBreakdown(row);
  const issued = invoice.issuedAt ? splitStamp(invoice.issuedAt).date : invoice.date;
  const stamp = status === 'paid' ? 'PAID' : status === 'void' ? 'VOID' : status === 'draft' ? 'DRAFT' : status === 'refunded' ? 'REFUNDED' : null;
  const stampTone =
    status === 'paid' ? 'border-emerald-600 text-emerald-700' : status === 'void' || status === 'refunded' ? 'border-rose-600 text-rose-700' : 'border-slate-400 text-slate-500';
  const coverAmount = invoice.insurance?.coverAmount ?? 0;

  return (
    <article
      id={printId}
      aria-label={`${docTitle} ${invoice.number}`}
      className="rx-document relative mx-auto max-w-3xl overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white p-5 text-slate-900 shadow-sm sm:p-8"
    >
      {stamp && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-24 right-6 rotate-[-12deg] rounded-lg border-4 px-3 py-1 text-2xl font-black tracking-widest opacity-60 sm:text-3xl ${stampTone}`}
        >
          {stamp}
        </span>
      )}

      {/* Letterhead */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-teal-700 pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-lg font-bold tracking-tight">{settings.name}</p>
            <p className="text-[11px] text-slate-500">{settings.address}</p>
            <p className="text-[11px] text-slate-500">
              {settings.phone}
              {settings.email ? ` · ${settings.email}` : ''}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-600">
              GSTIN {billingSettings.taxId || '—'} · PAN {billingSettings.pan || '—'}
            </p>
          </div>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-xl font-bold tracking-tight uppercase">{docTitle}</p>
          <p className="text-sm font-semibold tabular-nums">{invoice.number}</p>
          {status === 'void' && invoice.voidReason && <p className="mt-1 text-xs font-semibold text-rose-700">Void — {invoice.voidReason}</p>}
        </div>
      </header>

      {/* Parties & dates */}
      <section className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 rounded-xl bg-slate-50 px-4 py-3 text-xs sm:grid-cols-4">
        <div className="col-span-2">
          <p className="text-slate-500">Billed to</p>
          <p className="font-semibold">{invoice.patientName}</p>
          {patient && (
            <p className="text-slate-600">
              {patient.patientCode} · {patient.phone}
            </p>
          )}
          {patient?.address && <p className="text-slate-500">{patient.address}</p>}
        </div>
        <div>
          <p className="text-slate-500">{invoice.lifecycle === 'draft' ? 'Created' : 'Invoice date'}</p>
          <p className="font-semibold">{formatDateMedium(issued)}</p>
          {invoice.lifecycle === 'issued' && (
            <>
              <p className="mt-1 text-slate-500">Due</p>
              <p className="font-semibold">{formatDateMedium(invoice.dueDate)}</p>
            </>
          )}
        </div>
        <div>
          <p className="text-slate-500">Place of supply</p>
          <p className="font-semibold">
            {billingSettings.stateName} ({billingSettings.stateCode})
          </p>
          {invoice.doctorName && (
            <>
              <p className="mt-1 text-slate-500">Doctor</p>
              <p className="font-semibold">{invoice.doctorName}</p>
            </>
          )}
        </div>
      </section>

      {/* Lines */}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-300 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              <th scope="col" className="w-6 py-2 pr-2">#</th>
              <th scope="col" className="py-2 pr-3">Description</th>
              <th scope="col" className="py-2 pr-3">SAC/HSN</th>
              <th scope="col" className="py-2 pr-3 text-right">Qty</th>
              <th scope="col" className="py-2 pr-3 text-right">Rate</th>
              <th scope="col" className="py-2 pr-3 text-right">GST</th>
              <th scope="col" className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lines.map((l, i) => (
              <tr key={l.id} className="border-b border-slate-200 align-top">
                <td className="py-2 pr-2 text-slate-500">{i + 1}</td>
                <td className="py-2 pr-3 font-medium">{l.description}</td>
                <td className="py-2 pr-3 text-slate-600 tabular-nums">{l.code ?? '—'}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{l.qty}</td>
                <td className="py-2 pr-3 text-right whitespace-nowrap tabular-nums">{money(l.unitPrice)}</td>
                <td className="py-2 pr-3 text-right text-slate-600 tabular-nums">{l.taxRate > 0 ? fmtRate(l.taxRate) : 'Exempt'}</td>
                <td className="py-2 text-right whitespace-nowrap tabular-nums">{money(lineAmount(l))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totals */}
      <section className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-3 text-xs sm:max-w-[55%]">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Amount in words</p>
            <p className="mt-0.5 font-semibold">{amountInWords(totals.total)}</p>
          </div>
          {invoice.insurance && (
            <div>
              <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Insurance / TPA (cashless)</p>
              <p className="mt-0.5">
                {invoice.insurance.payer} · Policy {invoice.insurance.policyNo}
              </p>
              <p>
                Expected cover {money(coverAmount)} · Patient payable {money(Math.max(0, round2(totals.total - coverAmount)))}
              </p>
            </div>
          )}
          {invoice.discountReason && totals.discount > 0 && <p className="text-slate-600">Discount: {invoice.discountReason}</p>}
          {invoice.notes && (
            <div>
              <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Notes</p>
              <p className="mt-0.5 whitespace-pre-line">{invoice.notes}</p>
            </div>
          )}
          {!isTaxInvoice && <p className="text-slate-500">Healthcare services by a clinical establishment are exempt from GST.</p>}
        </div>
        <dl className="w-full space-y-1 text-sm sm:w-64">
          <DocRow label="Subtotal" value={money(totals.subtotal)} />
          {totals.discount > 0 && <DocRow label="Discount" value={`−${money(totals.discount)}`} />}
          {gst.map((g) => (
            <React.Fragment key={g.rate}>
              <DocRow label={`CGST @ ${fmtRate(g.rate / 2)}`} value={money(g.cgst)} />
              <DocRow label={`SGST @ ${fmtRate(g.rate / 2)}`} value={money(g.sgst)} />
            </React.Fragment>
          ))}
          {totals.roundOff !== 0 && <DocRow label="Round off" value={money(totals.roundOff)} />}
          <div className="border-t border-slate-300 pt-1">
            <DocRow label="Total" value={money(totals.total)} strong />
          </div>
          {invoice.lifecycle === 'issued' && (
            <>
              <DocRow label="Paid" value={money(totals.netPaid)} />
              <DocRow label="Balance due" value={money(totals.balance)} strong />
            </>
          )}
        </dl>
      </section>

      {payments.length > 0 && (
        <section className="mt-5">
          <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Payments</p>
          <table className="mt-1 w-full border-collapse text-left text-xs">
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="border-b border-slate-200">
                  <td className="py-1.5 pr-3 tabular-nums">{p.receiptNo}</td>
                  <td className="py-1.5 pr-3 whitespace-nowrap">
                    {formatDateMedium(p.date)}, {formatTime12(p.time)}
                  </td>
                  <td className="py-1.5 pr-3 break-all">
                    {p.kind === 'refund' ? 'Refund · ' : ''}
                    {PAYMENT_METHOD_META[p.method].label}
                    {p.reference ? ` · ${p.reference}` : ''}
                  </td>
                  <td className={`py-1.5 text-right whitespace-nowrap tabular-nums ${p.kind === 'refund' ? 'text-rose-700' : ''}`}>{money(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <footer className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-slate-200 pt-4 text-xs">
        <p className="max-w-sm text-slate-500">{billingSettings.invoiceFooter}</p>
        <div className="text-right">
          <p className="font-semibold">For {settings.name}</p>
          <p className="mt-6 text-slate-500">Authorised signatory</p>
        </div>
      </footer>
      <p className="mt-3 text-center text-[10px] text-slate-400">This is a computer-generated document.</p>
    </article>
  );
}

function DocRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={strong ? 'font-bold' : 'text-slate-600'}>{label}</dt>
      <dd className={`tabular-nums ${strong ? 'font-bold' : ''}`}>{value}</dd>
    </div>
  );
}
