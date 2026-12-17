'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { CheckCircle2, ChevronRight, ClipboardList, FilePlus2, Receipt, Wallet } from 'lucide-react';
import { Card, EmptyState, StatTile, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { useBilling } from '@/context/BillingContext';
import { INVOICE_STATUS_META } from '@/lib/billing';
import { formatDateMedium } from '@/lib/dates';
import type { InvoiceStatus } from '@/types/billing';
import type { Patient } from '@/types/clinic';

export function InvoiceStatusPill({ status, className }: { status: InvoiceStatus; className?: string }) {
  const meta = INVOICE_STATUS_META[status];
  return (
    <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ring-1 ring-inset', meta.className, className)}>
      {meta.label}
    </span>
  );
}

export function PatientBillingTab({ patient }: { patient: Patient }) {
  const { today } = useClinic();
  const { rowsForPatient, patientBalance, unbilledAppointments, money } = useBilling();

  const rows = rowsForPatient(patient.id);
  const balance = patientBalance(patient.id);
  const paidLifetime = rows.reduce((s, r) => s + (r.invoice.lifecycle === 'issued' ? r.totals.netPaid : 0), 0);
  const overdue = rows.filter((r) => r.status === 'overdue').length;
  const unbilled = useMemo(() => unbilledAppointments.filter((a) => a.patientId === patient.id), [patient.id, unbilledAppointments]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile
          label="Balance due"
          icon={Wallet}
          value={money(balance)}
          hint={balance > 0 ? (overdue ? `${overdue} overdue invoice${overdue === 1 ? '' : 's'}` : 'Across unpaid invoices') : 'All settled'}
          tone={balance > 0 ? (overdue ? 'rose' : 'amber') : 'brand'}
        />
        <StatTile label="Paid to date" icon={CheckCircle2} value={money(paidLifetime)} hint="Net of refunds" tone="brand" />
        <StatTile
          label="Ready to bill"
          icon={ClipboardList}
          value={String(unbilled.length)}
          hint={unbilled.length ? 'Completed visits without an invoice' : 'Every visit is billed'}
          tone={unbilled.length ? 'sky' : 'brand'}
        />
      </div>

      {unbilled.length > 0 && (
        <Card>
          <h2 className="mb-3 text-base font-semibold">Visits ready to bill</h2>
          <ul className="space-y-2">
            {unbilled.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] p-3.5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{a.date === today ? 'Today' : formatDateMedium(a.date)}</p>
                  <p className="truncate text-xs text-[var(--text-secondary)]">
                    {a.type} · {a.doctorName}
                  </p>
                </div>
                <Link href={`/billing/new?appointment=${a.id}`} className="btn-secondary h-8 px-3 text-xs">
                  <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Create invoice
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Invoices</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {rows.length} invoice{rows.length === 1 ? '' : 's'}
            </p>
          </div>
          <Link href={`/billing/new?patient=${patient.id}`} className="btn-primary h-10 px-4 text-sm">
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            New invoice
          </Link>
        </div>

        {rows.length === 0 ? (
          <EmptyState compact icon={Receipt} title="No invoices yet" description="Invoices for this patient will show here." />
        ) : (
          <ul className="space-y-2">
            {rows.map((r) => {
              const live = r.invoice.lifecycle === 'issued';
              return (
                <li key={r.invoice.id}>
                  <Link
                    href={`/billing/${r.invoice.id}`}
                    className={cx(
                      'flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] p-3.5 transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]',
                      r.status === 'void' && 'opacity-70'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-mono text-sm font-semibold">{r.invoice.number}</span>
                        <InvoiceStatusPill status={r.status} />
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                        {formatDateMedium(r.invoice.date)}
                        {r.invoice.doctorName && ` · ${r.invoice.doctorName}`}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums">{money(r.totals.total)}</p>
                      <p
                        className={cx(
                          'text-xs tabular-nums',
                          live && r.totals.balance > 0 ? 'font-semibold text-rose-700 dark:text-rose-300' : 'text-[var(--text-muted)]'
                        )}
                      >
                        {live ? (r.totals.balance > 0 ? `${money(r.totals.balance)} due` : 'Settled') : '—'}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
