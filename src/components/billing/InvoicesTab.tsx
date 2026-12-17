'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FileText, Search, SearchX } from 'lucide-react';
import { Avatar, EmptyState, TableWrap, tdClass, thClass } from '@/components/ui/primitives';
import { useBilling, type InvoiceRow } from '@/context/BillingContext';
import { useClinic } from '@/context/ClinicContext';
import { INVOICE_STATUS_META } from '@/lib/billing';
import { downloadCsv } from '@/lib/csv';
import { formatDateMedium } from '@/lib/dates';
import type { InvoiceStatus } from '@/types/billing';
import { ChipGroup, InvoiceStatusPill, RANGE_OPTIONS, ShowMore, rangeStart, type RangePreset } from './billing-ui';

const PAGE = 50;
const STATUS_FILTERS: (InvoiceStatus | 'all')[] = ['all', 'draft', 'unpaid', 'partially_paid', 'overdue', 'paid', 'refunded', 'void'];

export function exportInvoicesCsv(rows: InvoiceRow[], filename: string, currency: string) {
  downloadCsv(
    filename,
    rows.map((r) => ({
      Number: r.invoice.number,
      Date: r.invoice.date,
      Due: r.invoice.lifecycle === 'issued' ? r.invoice.dueDate : '',
      Patient: r.invoice.patientName,
      Doctor: r.invoice.doctorName ?? '',
      Status: INVOICE_STATUS_META[r.status].label,
      [`Subtotal (${currency})`]: r.totals.subtotal.toFixed(2),
      [`Discount (${currency})`]: r.totals.discount.toFixed(2),
      [`Tax (${currency})`]: r.totals.tax.toFixed(2),
      [`Total (${currency})`]: r.totals.total.toFixed(2),
      [`Paid (${currency})`]: r.totals.netPaid.toFixed(2),
      [`Balance (${currency})`]: r.totals.balance.toFixed(2),
    }))
  );
}

export function InvoicesTab() {
  const { today, allDoctors } = useClinic();
  const { rows, money, billingSettings } = useBilling();
  const router = useRouter();

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<InvoiceStatus | 'all'>('all');
  const [range, setRange] = useState<RangePreset>('all');
  const [doctorId, setDoctorId] = useState('all');
  const [limit, setLimit] = useState(PAGE);

  const doctorOptions = useMemo(() => {
    const ids = new Set(rows.map((r) => r.invoice.doctorId).filter(Boolean));
    return allDoctors.filter((d) => ids.has(d.id));
  }, [allDoctors, rows]);

  const baseFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const from = rangeStart(range, today);
    return rows.filter(
      (r) =>
        (!q || r.invoice.number.toLowerCase().includes(q) || r.invoice.patientName.toLowerCase().includes(q)) &&
        (!from || r.invoice.date >= from) &&
        (doctorId === 'all' || r.invoice.doctorId === doctorId)
    );
  }, [doctorId, query, range, rows, today]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: baseFiltered.length };
    for (const r of baseFiltered) c[r.status] = (c[r.status] ?? 0) + 1;
    return c;
  }, [baseFiltered]);

  const filtered = useMemo(() => (status === 'all' ? baseFiltered : baseFiltered.filter((r) => r.status === status)), [baseFiltered, status]);
  const visible = filtered.slice(0, limit);

  const anyFilter = Boolean(query.trim()) || status !== 'all' || range !== 'all' || doctorId !== 'all';
  const resetLimit = () => setLimit(PAGE);
  const clear = () => {
    setQuery('');
    setStatus('all');
    setRange('all');
    setDoctorId('all');
    resetLimit();
  };

  return (
    <div className="min-w-0 space-y-4">
      <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)]">
        <div className="relative min-w-0">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
          <input
            type="search"
            className="field pl-9"
            placeholder="Search invoice number or patient"
            aria-label="Search invoices"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              resetLimit();
            }}
          />
        </div>
        <select
          className="field"
          aria-label="Doctor"
          value={doctorId}
          onChange={(e) => {
            setDoctorId(e.target.value);
            resetLimit();
          }}
        >
          <option value="all">All doctors</option>
          {doctorOptions.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex min-w-0 flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <ChipGroup
          label="Invoice status"
          value={status}
          onChange={(v) => {
            setStatus(v);
            resetLimit();
          }}
          options={STATUS_FILTERS.map((s) => ({
            value: s,
            label: s === 'all' ? 'All' : INVOICE_STATUS_META[s].label,
            count: counts[s] ?? 0,
          }))}
        />
        <ChipGroup
          label="Date range"
          value={range}
          onChange={(v) => {
            setRange(v);
            resetLimit();
          }}
          options={RANGE_OPTIONS}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
        <span aria-live="polite">
          {filtered.length} of {rows.length} invoice{rows.length === 1 ? '' : 's'}
        </span>
        <div className="flex items-center gap-3">
          {anyFilter && (
            <button type="button" className="font-semibold text-[var(--brand-primary)] hover:underline" onClick={clear}>
              Clear filters
            </button>
          )}
          {filtered.length > 0 && anyFilter && (
            <button
              type="button"
              className="font-semibold text-[var(--brand-primary)] hover:underline"
              onClick={() => exportInvoicesCsv(filtered, `invoices-filtered-${today}`, billingSettings.currency)}
            >
              Export these
            </button>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No invoices yet"
          description="Invoices you create will show up here."
          action={
            <Link href="/billing/new" className="btn-primary h-9 px-4 text-xs">
              New invoice
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No invoices match"
          description="Try a different search or widen the date range."
          action={
            <button type="button" className="btn-secondary h-9 px-4 text-xs" onClick={clear}>
              Clear filters
            </button>
          }
        />
      ) : (
        <>
          <div className="hidden md:block">
            <TableWrap label="Invoices">
              <thead>
                <tr>
                  <th scope="col" className={thClass}>Invoice</th>
                  <th scope="col" className={thClass}>Date</th>
                  <th scope="col" className={thClass}>Patient</th>
                  <th scope="col" className={thClass}>Doctor</th>
                  <th scope="col" className={`${thClass} text-right`}>Total</th>
                  <th scope="col" className={`${thClass} text-right`}>Balance</th>
                  <th scope="col" className={thClass}>Status</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr
                    key={r.invoice.id}
                    className="cursor-pointer transition hover:bg-[var(--bg-muted)]"
                    onClick={() => router.push(`/billing/${r.invoice.id}`)}
                  >
                    <td className={tdClass}>
                      <Link
                        href={`/billing/${r.invoice.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-semibold whitespace-nowrap text-[var(--text-primary)] tabular-nums hover:text-[var(--brand-primary)] hover:underline"
                      >
                        {r.invoice.number}
                      </Link>
                    </td>
                    <td className={`${tdClass} whitespace-nowrap tabular-nums`}>{formatDateMedium(r.invoice.date)}</td>
                    <td className={tdClass}>
                      <div className="flex items-center gap-2">
                        <Avatar name={r.invoice.patientName} size={24} />
                        <span className="max-w-[11rem] truncate">{r.invoice.patientName}</span>
                      </div>
                    </td>
                    <td className={`${tdClass} text-[var(--text-secondary)]`}>
                      <span className="block max-w-[10rem] truncate">{r.invoice.doctorName ?? '—'}</span>
                    </td>
                    <td className={`${tdClass} text-right whitespace-nowrap tabular-nums`}>{money(r.totals.total)}</td>
                    <td
                      className={`${tdClass} text-right font-semibold whitespace-nowrap tabular-nums ${
                        r.totals.balance > 0 && r.invoice.lifecycle === 'issued' ? '' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {r.invoice.lifecycle === 'issued' ? money(r.totals.balance) : '—'}
                    </td>
                    <td className={tdClass}>
                      <InvoiceStatusPill status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </div>

          <ul className="space-y-2 md:hidden" aria-label="Invoices">
            {visible.map((r) => (
              <li key={r.invoice.id}>
                <Link
                  href={`/billing/${r.invoice.id}`}
                  className="block rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 transition hover:border-[var(--border-strong)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Avatar name={r.invoice.patientName} size={28} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{r.invoice.patientName}</p>
                        <p className="truncate text-xs text-[var(--text-muted)] tabular-nums">
                          {r.invoice.number} · {formatDateMedium(r.invoice.date)}
                        </p>
                      </div>
                    </div>
                    <InvoiceStatusPill status={r.status} />
                  </div>
                  <div className="mt-2 flex items-end justify-between gap-2 text-xs">
                    <span className="min-w-0 truncate text-[var(--text-secondary)]">{r.invoice.doctorName ?? 'No doctor'}</span>
                    <span className="shrink-0 text-right tabular-nums">
                      <span className="font-semibold text-[var(--text-primary)]">{money(r.totals.total)}</span>
                      {r.invoice.lifecycle === 'issued' && r.totals.balance > 0 && (
                        <span className="block text-[var(--text-secondary)]">{money(r.totals.balance)} due</span>
                      )}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          <ShowMore shown={visible.length} total={filtered.length} onMore={() => setLimit((l) => l + PAGE)} noun="invoices" />
        </>
      )}
    </div>
  );
}
