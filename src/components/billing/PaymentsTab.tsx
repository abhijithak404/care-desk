'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, SearchX, Wallet } from 'lucide-react';
import { Avatar, EmptyState, TableWrap, cx, tdClass, thClass } from '@/components/ui/primitives';
import { useBilling } from '@/context/BillingContext';
import { useClinic } from '@/context/ClinicContext';
import { ALL_PAYMENT_METHODS, PAYMENT_METHOD_META, round2 } from '@/lib/billing';
import { downloadCsv } from '@/lib/csv';
import { formatDateMedium, formatTime12 } from '@/lib/dates';
import type { PaymentMethod } from '@/types/billing';
import { ChipGroup, LinkPaymentTag, MethodLabel, isLinkPayment, RANGE_OPTIONS, ShowMore, rangeStart, type RangePreset } from './billing-ui';

const PAGE = 50;
const refundTone = 'text-rose-600 dark:text-rose-400';

export function PaymentsTab() {
  const { today } = useClinic();
  const { payments, rowById, money, billingSettings } = useBilling();
  const [range, setRange] = useState<RangePreset>('7d');
  const [method, setMethod] = useState<PaymentMethod | 'all'>('all');
  const [limit, setLimit] = useState(PAGE);

  const list = useMemo(() => {
    const from = rangeStart(range, today);
    return payments
      .filter((p) => (!from || p.date >= from) && (method === 'all' || p.method === method))
      .map((p) => ({ p, row: rowById(p.invoiceId) }))
      .sort((a, b) => (a.p.date === b.p.date ? b.p.time.localeCompare(a.p.time) : b.p.date.localeCompare(a.p.date)));
  }, [method, payments, range, rowById, today]);

  const net = round2(list.reduce((s, x) => s + x.p.amount, 0));
  const visible = list.slice(0, limit);

  const exportCsv = () =>
    downloadCsv(
      `payments-${range}-${today}`,
      list.map(({ p, row }) => ({
        Receipt: p.receiptNo,
        Date: p.date,
        Time: p.time,
        Type: p.kind === 'refund' ? 'Refund' : 'Payment',
        Invoice: row?.invoice.number ?? '',
        Patient: row?.invoice.patientName ?? '',
        Method: PAYMENT_METHOD_META[p.method].label,
        'Paid via': isLinkPayment(p) ? 'Payment link' : 'At clinic',
        Reference: p.reference ?? '',
        'Received by': p.receivedBy,
        [`Amount (${billingSettings.currency})`]: p.amount.toFixed(2),
        Note: p.note ?? '',
      }))
    );

  const methodsInUse = ALL_PAYMENT_METHODS.filter((m) => billingSettings.enabledMethods.includes(m) || payments.some((p) => p.method === m));

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex min-w-0 flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <ChipGroup
          label="Date range"
          value={range}
          onChange={(v) => {
            setRange(v);
            setLimit(PAGE);
          }}
          options={RANGE_OPTIONS}
        />
        <div className="flex min-w-0 items-center gap-2">
          <select
            className="field min-w-0 sm:w-52"
            aria-label="Payment method"
            value={method}
            onChange={(e) => {
              setMethod(e.target.value as PaymentMethod | 'all');
              setLimit(PAGE);
            }}
          >
            <option value="all">All methods</option>
            {methodsInUse.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_METHOD_META[m].label}
              </option>
            ))}
          </select>
          <button type="button" className="btn-secondary h-10 shrink-0 gap-1.5 px-4 text-sm" onClick={exportCsv} disabled={list.length === 0}>
            <Download className="h-4 w-4" aria-hidden="true" /> CSV
            <span className="sr-only"> export of these payments</span>
          </button>
        </div>
      </div>

      <p className="text-xs text-[var(--text-secondary)]" aria-live="polite">
        {list.length} transaction{list.length === 1 ? '' : 's'} · net <span className="font-semibold text-[var(--text-primary)] tabular-nums">{money(net)}</span>
      </p>

      {payments.length === 0 ? (
        <EmptyState icon={Wallet} title="No payments yet" description="Payments and refunds will be listed here with their receipt numbers." />
      ) : list.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No payments in this range"
          description="Try a longer date range or another method."
          action={
            <button
              type="button"
              className="btn-secondary h-9 px-4 text-xs"
              onClick={() => {
                setRange('all');
                setMethod('all');
              }}
            >
              Show all payments
            </button>
          }
        />
      ) : (
        <>
          <div className="hidden md:block">
            <TableWrap label="Payments and refunds">
              <thead>
                <tr>
                  <th scope="col" className={thClass}>Receipt</th>
                  <th scope="col" className={thClass}>Date</th>
                  <th scope="col" className={thClass}>Invoice</th>
                  <th scope="col" className={thClass}>Patient</th>
                  <th scope="col" className={thClass}>Method</th>
                  <th scope="col" className={thClass}>Reference</th>
                  <th scope="col" className={thClass}>Received by</th>
                  <th scope="col" className={`${thClass} text-right`}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(({ p, row }) => {
                  const refund = p.kind === 'refund';
                  return (
                    <tr key={p.id} className={refund ? 'bg-rose-50/60 dark:bg-rose-500/5' : undefined}>
                      <td className={`${tdClass} whitespace-nowrap tabular-nums`}>
                        <span className="font-semibold">{p.receiptNo}</span>
                        {refund && <span className={cx('ml-1.5 text-[11px] font-semibold', refundTone)}>Refund</span>}
                      </td>
                      <td className={`${tdClass} whitespace-nowrap tabular-nums`}>
                        {formatDateMedium(p.date)}
                        <span className="block text-xs text-[var(--text-muted)]">{formatTime12(p.time)}</span>
                      </td>
                      <td className={`${tdClass} whitespace-nowrap`}>
                        {row ? (
                          <Link href={`/billing/${row.invoice.id}`} className="font-medium text-[var(--brand-primary)] tabular-nums hover:underline">
                            {row.invoice.number}
                          </Link>
                        ) : (
                          <span className="text-[var(--text-muted)]">Deleted</span>
                        )}
                      </td>
                      <td className={tdClass}>
                        {row && (
                          <div className="flex items-center gap-2">
                            <Avatar name={row.invoice.patientName} size={24} />
                            <span className="max-w-[10rem] truncate">{row.invoice.patientName}</span>
                          </div>
                        )}
                      </td>
                      <td className={tdClass}>
                        <MethodLabel method={p.method} />
                        {isLinkPayment(p) && <LinkPaymentTag className="mt-1 flex w-fit" />}
                      </td>
                      <td className={`${tdClass} text-[var(--text-secondary)]`}>
                        <span className="block max-w-[9rem] truncate" title={p.reference ?? p.note}>
                          {p.reference ?? (refund ? p.note : '—')}
                        </span>
                      </td>
                      <td className={`${tdClass} text-[var(--text-secondary)]`}>
                        <span className="block max-w-[9rem] truncate">{p.receivedBy}</span>
                      </td>
                      <td className={cx(tdClass, 'text-right font-semibold whitespace-nowrap tabular-nums', refund && refundTone)}>{money(p.amount)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </TableWrap>
          </div>

          <ul className="space-y-2 md:hidden" aria-label="Payments and refunds">
            {visible.map(({ p, row }) => {
              const refund = p.kind === 'refund';
              return (
                <li
                  key={p.id}
                  className={cx(
                    'rounded-2xl border p-3.5',
                    refund
                      ? 'border-rose-200 bg-rose-50/60 dark:border-rose-500/30 dark:bg-rose-500/5'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{row?.invoice.patientName ?? 'Unknown invoice'}</p>
                      <p className="truncate text-xs text-[var(--text-muted)] tabular-nums">
                        {p.receiptNo} · {formatDateMedium(p.date)}, {formatTime12(p.time)}
                      </p>
                    </div>
                    <span className={cx('shrink-0 text-sm font-semibold tabular-nums', refund ? refundTone : 'text-[var(--text-primary)]')}>
                      {money(p.amount)}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                    <MethodLabel method={p.method} />
                    {isLinkPayment(p) && <LinkPaymentTag />}
                    {p.reference && <span className="truncate">Ref {p.reference}</span>}
                    {refund && <span className={cx('font-semibold', refundTone)}>Refund</span>}
                    {row && (
                      <Link href={`/billing/${row.invoice.id}`} className="font-medium text-[var(--brand-primary)] hover:underline">
                        {row.invoice.number}
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <ShowMore shown={visible.length} total={list.length} onMore={() => setLimit((l) => l + PAGE)} noun="transactions" />
        </>
      )}
    </div>
  );
}
