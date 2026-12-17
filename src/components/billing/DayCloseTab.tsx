'use client';

import React, { useState } from 'react';
import { CheckCircle2, Lock, LockOpen, Scale } from 'lucide-react';
import { Alert, FieldError, FieldLabel, TableWrap, cx, tdClass, thClass } from '@/components/ui/primitives';
import { useBilling, type DaySummary } from '@/context/BillingContext';
import { useClinic } from '@/context/ClinicContext';
import { ALL_PAYMENT_METHODS, round2 } from '@/lib/billing';
import { addDaysISO, formatDateLong, formatDateShort, formatTime12 } from '@/lib/dates';
import { MethodLabel, parseAmount } from './billing-ui';

export function DayCloseTab() {
  const { today, permissions } = useClinic();
  const { daySummary, money, billingSettings, reopenDay } = useBilling();
  const s = daySummary(today);
  const [reopenError, setReopenError] = useState<string>();

  const methods = ALL_PAYMENT_METHODS.filter((m) => billingSettings.enabledMethods.includes(m) || s.byMethod[m] > 0 || s.refundsByMethod[m] > 0);
  const lastWeek = Array.from({ length: 7 }, (_, i) => daySummary(addDaysISO(today, -(i + 1))));

  return (
    <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">{formatDateLong(today)}</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            {s.invoicesIssued} invoice{s.invoicesIssued === 1 ? '' : 's'} issued · {money(s.billed)} billed
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)]">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Today’s takings by payment method</caption>
            <thead>
              <tr>
                <th scope="col" className={thClass}>Method</th>
                <th scope="col" className={`${thClass} text-right`}>Received</th>
                <th scope="col" className={`${thClass} text-right`}>Refunded</th>
              </tr>
            </thead>
            <tbody>
              {methods.map((m) => (
                <tr key={m}>
                  <td className={tdClass}>
                    <MethodLabel method={m} />
                  </td>
                  <td className={`${tdClass} text-right tabular-nums`}>{money(s.byMethod[m])}</td>
                  <td className={cx(tdClass, 'text-right tabular-nums', s.refundsByMethod[m] > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--text-muted)]')}>
                    {s.refundsByMethod[m] > 0 ? money(-s.refundsByMethod[m]) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[var(--bg-muted)] font-semibold">
                <th scope="row" className="px-3 py-2.5 text-[var(--text-primary)]">Total</th>
                <td className="px-3 py-2.5 text-right tabular-nums">{money(s.collected)}</td>
                <td className="px-3 py-2.5 text-right text-rose-600 tabular-nums dark:text-rose-400">{s.refunds > 0 ? money(-s.refunds) : '—'}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[var(--brand-soft)] p-3.5">
            <dt className="text-xs font-medium text-[var(--text-secondary)]">Net collected</dt>
            <dd className="mt-1 text-xl font-bold text-[var(--text-primary)] tabular-nums">{money(s.net)}</dd>
          </div>
          <div className="rounded-2xl bg-[var(--bg-muted)] p-3.5">
            <dt className="text-xs font-medium text-[var(--text-secondary)]">Expected cash in drawer</dt>
            <dd className="mt-1 text-xl font-bold text-[var(--text-primary)] tabular-nums">{money(s.expectedCash)}</dd>
          </div>
        </dl>

        {s.closing ? (
          <ClosedRecord summary={s} money={money} />
        ) : (
          <CloseForm expectedCash={s.expectedCash} />
        )}

        {s.closing && permissions.canManageBilling && (
          <div>
            <button
              type="button"
              className="btn-secondary h-10 gap-1.5 px-4 text-sm"
              onClick={() => {
                const res = reopenDay(today);
                setReopenError(res.ok ? undefined : res.error);
              }}
            >
              <LockOpen className="h-4 w-4" aria-hidden="true" /> Reopen register
            </button>
            <FieldError>{reopenError}</FieldError>
          </div>
        )}
      </div>

      <div className="min-w-0">
        <h3 className="mb-2 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">Last 7 days</h3>
        <TableWrap label="Takings for the last 7 days">
          <thead>
            <tr>
              <th scope="col" className={thClass}>Day</th>
              <th scope="col" className={`${thClass} text-right`}>Collected</th>
              <th scope="col" className={`${thClass} text-right`}>Refunds</th>
              <th scope="col" className={`${thClass} text-right`}>Net</th>
              <th scope="col" className={thClass}>Register</th>
            </tr>
          </thead>
          <tbody>
            {lastWeek.map((d) => (
              <tr key={d.date}>
                <td className={`${tdClass} whitespace-nowrap`}>{formatDateShort(d.date)}</td>
                <td className={`${tdClass} text-right tabular-nums`}>{money(d.collected)}</td>
                <td className={cx(tdClass, 'text-right tabular-nums', d.refunds > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--text-muted)]')}>
                  {d.refunds > 0 ? money(-d.refunds) : '—'}
                </td>
                <td className={`${tdClass} text-right font-semibold tabular-nums`}>{money(d.net)}</td>
                <td className={`${tdClass} text-xs whitespace-nowrap`}>
                  {d.closing ? (
                    <span className={Math.abs(d.closing.variance) > 0.004 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'}>
                      {Math.abs(d.closing.variance) > 0.004 ? `Off by ${money(d.closing.variance)}` : 'Balanced'}
                    </span>
                  ) : (
                    <span className="text-[var(--text-muted)]">Not closed</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      </div>
    </div>
  );
}

function CloseForm({ expectedCash }: { expectedCash: number }) {
  const { closeDay, money } = useBilling();
  const [counted, setCounted] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string>();

  const countedNum = parseAmount(counted);
  const hasCount = Number.isFinite(countedNum);
  const variance = hasCount ? round2(countedNum - expectedCash) : 0;
  const off = hasCount && Math.abs(variance) > 0.004;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasCount || countedNum < 0) {
      setError('Enter the cash counted in the drawer.');
      return;
    }
    if (off && !note.trim()) {
      setError('The count doesn’t match. Add a note explaining the difference.');
      return;
    }
    const res = closeDay(countedNum, note);
    setError(res.ok ? undefined : res.error);
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-[var(--border-subtle)] p-4" aria-labelledby="close-register-title">
      <div className="flex items-center gap-2">
        <Scale className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
        <h4 id="close-register-title" className="text-sm font-semibold text-[var(--text-primary)]">
          Close today’s register
        </h4>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="counted-cash" required>
            Counted cash
          </FieldLabel>
          <input
            id="counted-cash"
            className="field tabular-nums"
            inputMode="decimal"
            placeholder="0.00"
            value={counted}
            onChange={(e) => setCounted(e.target.value)}
            aria-describedby="variance-line"
          />
        </div>
        <div id="variance-line" aria-live="polite" className="flex items-end pb-2 text-sm">
          {!hasCount ? (
            <span className="text-[var(--text-muted)]">Count the drawer and enter the total.</span>
          ) : off ? (
            <span className="font-semibold text-amber-700 dark:text-amber-300">
              {variance > 0 ? 'Over' : 'Short'} by {money(Math.abs(variance))}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Matches expected cash
            </span>
          )}
        </div>
      </div>
      <div>
        <FieldLabel htmlFor="close-note" required={off} hint={off ? 'Required when the count is off' : 'Optional'}>
          Note
        </FieldLabel>
        <textarea
          id="close-note"
          className="field h-auto py-2"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={off ? 'What explains the difference?' : 'Anything the next shift should know'}
        />
      </div>
      {error && <Alert tone="rose">{error}</Alert>}
      <p className="text-xs text-[var(--text-secondary)]">Once closed, no more payments or refunds can be taken today unless an admin reopens it.</p>
      <button type="submit" className="btn-primary h-10 gap-1.5 px-4 text-sm">
        <Lock className="h-4 w-4" aria-hidden="true" /> Close register
      </button>
    </form>
  );
}

function ClosedRecord({ summary, money }: { summary: DaySummary; money: (n: number) => string }) {
  const c = summary.closing!;
  const off = Math.abs(c.variance) > 0.004;
  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
      <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
        <Lock className="h-4 w-4" aria-hidden="true" /> Register closed at {formatTime12(c.closedAt)} by {c.closedBy}
      </p>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
        <div>
          <dt className="text-[var(--text-secondary)]">Expected</dt>
          <dd className="font-semibold text-[var(--text-primary)] tabular-nums">{money(c.expectedCash)}</dd>
        </div>
        <div>
          <dt className="text-[var(--text-secondary)]">Counted</dt>
          <dd className="font-semibold text-[var(--text-primary)] tabular-nums">{money(c.countedCash)}</dd>
        </div>
        <div>
          <dt className="text-[var(--text-secondary)]">Variance</dt>
          <dd className={cx('font-semibold tabular-nums', off ? 'text-amber-700 dark:text-amber-300' : 'text-[var(--text-primary)]')}>
            {money(c.variance)}
          </dd>
        </div>
      </dl>
      {c.note && <p className="mt-2 text-xs text-[var(--text-secondary)]">Note: {c.note}</p>}
    </div>
  );
}
