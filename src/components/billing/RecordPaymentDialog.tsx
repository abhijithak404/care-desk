'use client';

import React, { useState } from 'react';
import { CheckCircle2, Printer, QrCode } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, FieldError, FieldLabel, cx } from '@/components/ui/primitives';
import { useBilling } from '@/context/BillingContext';
import { useClinic } from '@/context/ClinicContext';
import { PAYMENT_METHOD_META, round2 } from '@/lib/billing';
import { printElement } from '@/lib/print';
import type { Payment, PaymentMethod } from '@/types/billing';
import { METHOD_ICON, parseAmount } from './billing-ui';
import { ReceiptDocument } from './ReceiptDocument';

/** Demo placeholder VPA shown with the UPI QR panel. */
const FEATURED: PaymentMethod[] = ['cash', 'upi'];

export function RecordPaymentDialog({ invoiceId, open, onClose }: { invoiceId: string; open: boolean; onClose: () => void }) {
  const { rowById } = useBilling();
  const row = rowById(invoiceId);
  const [session, setSession] = useState(0);
  const [done, setDone] = useState<{ payment: Payment; change?: number } | null>(null);

  const close = () => {
    onClose();
    setDone(null);
    setSession((s) => s + 1);
  };

  const title = done ? 'Payment recorded' : 'Record payment';
  const subtitle = row ? `${row.invoice.number} · ${row.invoice.patientName}` : undefined;

  return (
    <NativeDialog open={open} onClose={close} titleId="record-payment-title" title={title} subtitle={subtitle} maxWidthClass="max-w-lg">
      {!row ? (
        <Alert tone="rose">This invoice can’t be found.</Alert>
      ) : done ? (
        <PaymentSuccess payment={done.payment} change={done.change} invoiceId={invoiceId} onClose={close} />
      ) : (
        <PaymentForm key={session} invoiceId={invoiceId} onCancel={close} onDone={setDone} />
      )}
    </NativeDialog>
  );
}

function PaymentForm({
  invoiceId,
  onCancel,
  onDone,
}: {
  invoiceId: string;
  onCancel: () => void;
  onDone: (r: { payment: Payment; change?: number }) => void;
}) {
  const { today } = useClinic();
  const { rowById, billingSettings, money, recordPayment, daySummary } = useBilling();
  const row = rowById(invoiceId)!;
  const balance = row.totals.balance;
  const methods = billingSettings.enabledMethods;

  const [amount, setAmount] = useState(balance > 0 ? balance.toFixed(2) : '');
  const [method, setMethod] = useState<PaymentMethod>(methods[0] ?? 'cash');
  const [reference, setReference] = useState('');
  const [tendered, setTendered] = useState('');
  const [note, setNote] = useState('');
  const [showQr, setShowQr] = useState(false);
  const [error, setError] = useState<string>();

  const closed = Boolean(daySummary(today).closing);
  const amountNum = parseAmount(amount);
  const tenderedNum = parseAmount(tendered);
  const change = method === 'cash' && Number.isFinite(tenderedNum) && Number.isFinite(amountNum) ? round2(tenderedNum - amountNum) : undefined;
  const meta = PAYMENT_METHOD_META[method];

  if (row.invoice.lifecycle !== 'issued') {
    return <Alert tone="amber">{row.status === 'void' ? 'This invoice is void.' : 'Issue the invoice before taking payment.'}</Alert>;
  }
  if (balance <= 0) {
    return <Alert tone="brand">This invoice is already paid in full.</Alert>;
  }
  if (methods.length === 0) {
    return <Alert tone="amber">No payment methods are turned on. An admin can enable them in billing settings.</Alert>;
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setError('Enter an amount above 0.');
      return;
    }
    const res = recordPayment({
      invoiceId,
      amount: amountNum,
      method,
      reference: meta.needsReference ? reference : undefined,
      tendered: method === 'cash' && Number.isFinite(tenderedNum) ? tenderedNum : undefined,
      note,
    });
    if (!res.ok || !res.payment) {
      setError(res.error ?? 'Something went wrong. Please try again.');
      return;
    }
    onDone({ payment: res.payment, change: res.change });
  };

  const featured = methods.filter((m) => FEATURED.includes(m));
  const others = methods.filter((m) => !FEATURED.includes(m));

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {closed && <Alert tone="amber">Today’s register is closed. An admin needs to reopen it before you can take payments.</Alert>}

      <div className="flex items-baseline justify-between rounded-2xl bg-[var(--bg-muted)] px-4 py-3">
        <span className="text-sm text-[var(--text-secondary)]">Balance due</span>
        <span className="text-xl font-bold text-[var(--text-primary)] tabular-nums">{money(balance)}</span>
      </div>

      <div>
        <FieldLabel htmlFor="pay-amount" required>
          Amount
        </FieldLabel>
        <input
          id="pay-amount"
          className="field text-base tabular-nums"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-describedby="pay-amount-hint"
        />
        <div id="pay-amount-hint" className="mt-2 flex flex-wrap gap-1.5">
          <button type="button" className={cx('chip', amountNum === balance && 'chip-on')} onClick={() => setAmount(balance.toFixed(2))}>
            Full balance
          </button>
          <button
            type="button"
            className={cx('chip', amountNum === round2(balance / 2) && 'chip-on')}
            onClick={() => setAmount(round2(balance / 2).toFixed(2))}
          >
            Half · {money(round2(balance / 2))}
          </button>
        </div>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Method</legend>
        {featured.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            {featured.map((m) => {
              const Icon = METHOD_ICON[m];
              const on = method === m;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setMethod(m);
                    setError(undefined);
                  }}
                  className={cx(
                    'flex h-12 items-center justify-center gap-2 rounded-2xl border text-sm font-semibold transition',
                    on
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" /> {PAYMENT_METHOD_META[m].label}
                </button>
              );
            })}
          </div>
        )}
        {others.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {others.map((m) => {
              const Icon = METHOD_ICON[m];
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={method === m}
                  onClick={() => {
                    setMethod(m);
                    setError(undefined);
                  }}
                  className={cx('chip gap-1.5', method === m && 'chip-on')}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {PAYMENT_METHOD_META[m].label}
                </button>
              );
            })}
          </div>
        )}
      </fieldset>

      {method === 'upi' && (
        <div className="rounded-2xl border border-[var(--border-subtle)] p-3">
          <button
            type="button"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
            aria-expanded={showQr}
            aria-controls="upi-qr-panel"
            onClick={() => setShowQr((s) => !s)}
          >
            <QrCode className="h-4 w-4" aria-hidden="true" /> {showQr ? 'Hide UPI QR' : 'Show UPI QR'}
          </button>
          {showQr && (
            <div id="upi-qr-panel" className="mt-3 flex flex-wrap items-center gap-4">
              <div
                role="img"
                aria-label="Placeholder QR code (demo)"
                className="grid h-28 w-28 shrink-0 grid-cols-7 gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-white p-2"
              >
                {Array.from({ length: 49 }, (_, i) => (
                  <span key={i} className={(i * 7 + (i % 5) * 3) % 4 < 2 ? 'bg-slate-900' : 'bg-white'} />
                ))}
              </div>
              <div className="min-w-0 text-xs text-[var(--text-secondary)]">
                <p>
                  Pay to <span className="font-semibold text-[var(--text-primary)]">{billingSettings.upiVpa || 'Set a UPI ID in Settings → Billing'}</span>
                </p>
                <p className="mt-0.5 font-semibold text-[var(--text-primary)] tabular-nums">{Number.isFinite(amountNum) ? money(amountNum) : '—'}</p>
                <p className="mt-1 text-[var(--text-muted)]">Demo placeholder, not a real payment QR.</p>
              </div>
            </div>
          )}
        </div>
      )}

      {meta.needsReference && (
        <div>
          <FieldLabel htmlFor="pay-ref" required>
            {meta.referenceLabel}
          </FieldLabel>
          <input
            id="pay-ref"
            className="field tabular-nums"
            value={reference}
            onChange={(e) => setReference(method === 'card' ? e.target.value.replace(/\D/g, '').slice(0, 4) : e.target.value)}
            inputMode={method === 'card' ? 'numeric' : undefined}
            maxLength={method === 'card' ? 4 : undefined}
            placeholder={method === 'card' ? '1234' : undefined}
            autoComplete="off"
          />
        </div>
      )}

      {method === 'cash' && (
        <div>
          <FieldLabel htmlFor="pay-tendered" hint="Optional">
            Cash received
          </FieldLabel>
          <input
            id="pay-tendered"
            className="field tabular-nums"
            inputMode="decimal"
            value={tendered}
            onChange={(e) => setTendered(e.target.value)}
            aria-describedby="pay-change"
          />
          <p id="pay-change" aria-live="polite" className="mt-1 text-xs">
            {change !== undefined &&
              (change >= 0 ? (
                <span className="font-semibold text-emerald-700 dark:text-emerald-300">Change to give: {money(change)}</span>
              ) : (
                <span className="font-semibold text-rose-600 dark:text-rose-400">That’s {money(-change)} short of the amount.</span>
              ))}
          </p>
        </div>
      )}

      <div>
        <FieldLabel htmlFor="pay-note" hint="Optional">
          Note
        </FieldLabel>
        <input id="pay-note" className="field" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>

      <FieldError>{error}</FieldError>

      <div className="flex flex-wrap justify-end gap-2 pt-1">
        <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn-primary h-10 px-5 text-sm" disabled={closed}>
          Record {Number.isFinite(amountNum) && amountNum > 0 ? money(amountNum) : 'payment'}
        </button>
      </div>
    </form>
  );
}

function PaymentSuccess({ payment, change, invoiceId, onClose }: { payment: Payment; change?: number; invoiceId: string; onClose: () => void }) {
  const { rowById, money } = useBilling();
  const row = rowById(invoiceId);
  const printId = `receipt-dialog-${payment.id}`;
  return (
    <div className="space-y-4 text-center">
      <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300">
        <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
      </span>
      <div role="status">
        <p className="text-lg font-bold text-[var(--text-primary)] tabular-nums">{money(payment.amount)} received</p>
        <p className="text-sm text-[var(--text-secondary)]">
          Receipt <span className="font-semibold text-[var(--text-primary)]">{payment.receiptNo}</span>
        </p>
      </div>
      {change !== undefined && change > 0 && (
        <div className="rounded-2xl bg-amber-50 px-4 py-3 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
          <p className="text-xs font-medium">Change due</p>
          <p className="text-2xl font-bold tabular-nums">{money(change)}</p>
        </div>
      )}
      {row && (
        <p className="text-sm text-[var(--text-secondary)]">
          {row.totals.balance > 0 ? `${money(row.totals.balance)} still due on ${row.invoice.number}.` : `${row.invoice.number} is paid in full.`}
        </p>
      )}
      {row && (
        <div className="hidden">
          <ReceiptDocument payment={payment} invoice={row.invoice} balanceAfter={row.totals.balance} printId={printId} />
        </div>
      )}
      <div className="flex flex-wrap justify-center gap-2 pt-1">
        <button type="button" className="btn-secondary h-10 gap-1.5 px-4 text-sm" onClick={() => printElement(printId, `Receipt ${payment.receiptNo}`)}>
          <Printer className="h-4 w-4" aria-hidden="true" /> Print receipt
        </button>
        <button type="button" className="btn-primary h-10 px-5 text-sm" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}
