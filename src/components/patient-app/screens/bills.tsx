'use client';

/**
 * C4 · Bills & payments. Reads the clinic's web Billing module
 * (useBilling) and pays through it, so a payment in the phone shows up in
 * the web invoice, the day's collection and the receipt list at once.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { CircleCheck, CreditCard, Download, FileText, Info, Lock, ReceiptText, RotateCw, ShieldCheck, TriangleAlert, Wallet } from 'lucide-react';
import type { InvoiceRow } from '@/context/BillingContext';
import { useBilling } from '@/context/BillingContext';
import type { InvoiceStatus } from '@/types/billing';
import { TODAY } from '@/lib/seed';
import { addDaysISO } from '@/lib/dates';
import type { RouteMap, ScreenSpec } from '../core/registry';
import { usePatientApp } from '../core/PatientAppContext';
import { useParams, useRouter } from '../core/router';
import { ActiveProfileBanner, Banner, Button, Card, Divider, EmptyState, Hero, IconTile, KeyValue, ListGroup, Pill, ProfileSwitcher, Screen, SectionHeader, Sheet, SkeletonList, TextInput, cx, type Tint } from '../core/ui';
import { dayLabel, longDate, time12 } from '../core/format';

const STATUS: Record<InvoiceStatus, { label: string; tone: Tint }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  unpaid: { label: 'Due', tone: 'warn' },
  partially_paid: { label: 'Part paid', tone: 'lemon' },
  paid: { label: 'Paid', tone: 'success' },
  overdue: { label: 'Overdue', tone: 'peach' },
  refunded: { label: 'Refunded', tone: 'lilac' },
  void: { label: 'Cancelled', tone: 'neutral' },
};

function BillPill({ status }: { status: InvoiceStatus }) {
  const s = STATUS[status];
  return <Pill tone={s.tone} icon={status === 'paid' ? CircleCheck : undefined}>{s.label}</Pill>;
}

/** A bill for the gallery when the demo patient has none in that state. */
function useSampleRow(kind: 'due' | 'paid'): InvoiceRow | null {
  const { rowsForPatient } = useBilling();
  const { me } = usePatientApp();
  return useMemo(() => {
    const rows = rowsForPatient(me.id).filter((r) => r.invoice.lifecycle === 'issued');
    const found = kind === 'due' ? rows.find((r) => r.totals.balance > 0) : rows.find((r) => r.status === 'paid');
    if (found) return found;
    const total = kind === 'due' ? 900 : 1150;
    const paid = kind === 'due' ? 0 : total;
    return {
      invoice: {
        id: `sample-inv-${kind}`, number: kind === 'due' ? 'INV-00412' : 'INV-00377', patientId: me.id, patientName: me.fullName, doctorId: 'doc-1', doctorName: 'Dr. Ananya Rao',
        lines: [
          { id: 'l1', description: 'Consultation — Dr. Ananya Rao', category: 'consultation', qty: 1, unitPrice: 700, taxRate: 0, code: '999312' },
          { id: 'l2', description: kind === 'due' ? 'Nebulisation' : 'Complete blood count', category: kind === 'due' ? 'procedure' : 'lab', qty: 1, unitPrice: kind === 'due' ? 200 : 450, taxRate: 0 },
        ],
        discountType: 'percent', discountValue: 0, lifecycle: 'issued', date: addDaysISO(TODAY, kind === 'due' ? -1 : -27), dueDate: addDaysISO(TODAY, kind === 'due' ? 6 : -20), createdBy: 'Kavya Hegde', history: [],
      },
      totals: { subtotal: total, discount: 0, tax: 0, cgst: 0, sgst: 0, roundOff: 0, total, paid, refunded: 0, netPaid: paid, balance: total - paid },
      status: kind === 'due' ? 'unpaid' : 'paid',
      payments:
        kind === 'paid'
          ? [{ id: 'p1', invoiceId: 'sample-inv-paid', amount: total, method: 'upi', reference: '412233901827', date: addDaysISO(TODAY, -27), time: '11:42', receivedBy: 'Kavya Hegde', receivedById: 's1', kind: 'payment', receiptNo: 'RCT-00381' }]
          : [],
    };
  }, [kind, me.fullName, me.id, rowsForPatient]);
}

/* ================================================================== */
/* Bills list                                                          */
/* ================================================================== */

function BillsView({ loading, empty }: { loading?: boolean; empty?: boolean }) {
  const router = useRouter();
  const { active, hydrated } = usePatientApp();
  const { rowsForPatient, money } = useBilling();
  const rows = useMemo(
    () =>
      empty
        ? []
        : rowsForPatient(active.patient.id)
            .filter((r) => r.invoice.lifecycle !== 'draft')
            .sort((a, b) => Number(b.totals.balance > 0) - Number(a.totals.balance > 0) || b.invoice.date.localeCompare(a.invoice.date)),
    [active.patient.id, empty, rowsForPatient]
  );
  const due = rows.filter((r) => r.totals.balance > 0 && r.invoice.lifecycle === 'issued');
  const dueTotal = due.reduce((s, r) => s + r.totals.balance, 0);
  const settled = rows.filter((r) => !due.includes(r));

  return (
    <Screen title="Bills & payments" back headerExtra={<ProfileSwitcher />}>
      <ActiveProfileBanner />
      {loading || !hydrated ? (
        <SkeletonList rows={4} hero />
      ) : rows.length === 0 ? (
        <EmptyState icon={ReceiptText} tint="peach" title="No bills yet" body="Bills from your visits appear here. You can pay them by UPI or card." />
      ) : (
        <>
          <Card tone={dueTotal > 0 ? 'peach' : 'mint'} className="mb-2">
            <p className="text-[14px] font-semibold text-[var(--pa-text-2)]">{dueTotal > 0 ? 'To pay' : 'All settled'}</p>
            <p className="mt-0.5 text-[32px] font-bold tabular-nums leading-tight">{money(dueTotal)}</p>
            <p className="mt-1 text-[14px] text-[var(--pa-text-2)]">{dueTotal > 0 ? `${due.length} ${due.length === 1 ? 'bill' : 'bills'} waiting · pay in the app or at the desk` : 'You have nothing to pay right now.'}</p>
            {due.length === 1 && (
              <Button size="md" className="mt-3" icon={Wallet} onClick={() => router.push('pay', { id: due[0].invoice.id })}>
                Pay {money(due[0].totals.balance)}
              </Button>
            )}
          </Card>
          {due.length > 0 && <BillList title="Waiting to be paid" rows={due} />}
          {settled.length > 0 && <BillList title="Earlier bills" rows={settled} />}
          <p className="mt-4 flex items-start gap-1.5 text-[13px] leading-snug text-[var(--pa-text-3)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> Consultations are exempt from GST, so most clinic bills are issued as a bill of supply.
          </p>
        </>
      )}
    </Screen>
  );
}

function BillList({ title, rows }: { title: string; rows: InvoiceRow[] }) {
  const router = useRouter();
  const { money } = useBilling();
  return (
    <>
      <SectionHeader title={title} />
      <ListGroup>
        {rows.map((r) => (
          <button key={r.invoice.id} type="button" onClick={() => router.push('bill', { id: r.invoice.id })} className="flex min-h-[72px] w-full items-center gap-3 px-4 py-3 text-left active:bg-[var(--pa-surface-2)]">
            <IconTile icon={ReceiptText} tint={r.totals.balance > 0 ? 'peach' : 'neutral'} size={40} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-semibold">{r.invoice.doctorName ?? 'Clinic services'}</span>
              <span className="block text-[13px] text-[var(--pa-text-2)]">
                {dayLabel(r.invoice.date)} · {r.invoice.number}
              </span>
            </span>
            <span className="flex flex-col items-end gap-1">
              <span className="text-[16px] font-bold tabular-nums">{money(r.totals.balance > 0 ? r.totals.balance : r.totals.total)}</span>
              <BillPill status={r.totals.balance > 0 && r.status === 'refunded' ? 'unpaid' : r.status} />
            </span>
          </button>
        ))}
      </ListGroup>
    </>
  );
}

/* ================================================================== */
/* Bill detail                                                         */
/* ================================================================== */

function BillDetailView({ row, overlay }: { row: InvoiceRow; overlay?: React.ReactNode }) {
  const router = useRouter();
  const { money, billingSettings } = useBilling();
  const { invoice, totals } = row;
  const payable = invoice.lifecycle === 'issued' && totals.balance > 0;
  return (
    <Screen
      title="Bill"
      back
      overlay={overlay}
      footer={
        payable ? (
          <Button full icon={Wallet} onClick={() => router.push('pay', { id: invoice.id })}>
            Pay {money(totals.balance)}
          </Button>
        ) : (
          <Button full variant="soft" icon={Download} onClick={() => router.toast('Bill saved as PDF', 'success')}>
            Download PDF
          </Button>
        )
      }
    >
      <Card className="mb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-wide text-[var(--pa-text-3)]">{totals.tax > 0 ? 'Tax invoice' : 'Bill of supply'}</p>
            <h1 className="text-[20px] font-bold">{invoice.number}</h1>
            <p className="text-[14px] text-[var(--pa-text-2)]">{longDate(invoice.date)}{invoice.doctorName ? ` · ${invoice.doctorName}` : ''}</p>
          </div>
          <BillPill status={row.status} />
        </div>
        <div className="mt-4 rounded-2xl bg-[var(--pa-surface-2)] p-3">
          <p className="text-[13px] text-[var(--pa-text-2)]">{payable ? 'Amount due' : 'Total'}</p>
          <p className="text-[28px] font-bold tabular-nums leading-tight">{money(payable ? totals.balance : totals.total)}</p>
          {payable && invoice.dueDate && <p className="text-[13px] text-[var(--pa-text-2)]">{row.status === 'overdue' ? 'Was due' : 'Due by'} {longDate(invoice.dueDate)}</p>}
        </div>
      </Card>

      <SectionHeader title="Items" />
      <Card padded={false} className="px-4 py-1">
        {invoice.lines.map((l, i) => (
          <React.Fragment key={l.id}>
            {i > 0 && <Divider />}
            <div className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-[15px] font-semibold">{l.description}</p>
                <p className="text-[13px] text-[var(--pa-text-3)]">
                  {l.qty} × {money(l.unitPrice)}
                  {l.taxRate ? ` · GST ${l.taxRate}%` : ''}
                </p>
              </div>
              <p className="text-[15px] font-semibold tabular-nums">{money(l.qty * l.unitPrice)}</p>
            </div>
          </React.Fragment>
        ))}
      </Card>

      <Card padded={false} className="mt-3 px-4 py-1">
        <KeyValue label="Subtotal" value={money(totals.subtotal)} />
        {totals.discount > 0 && <KeyValue label={`Discount${invoice.discountReason ? ` (${invoice.discountReason})` : ''}`} value={`− ${money(totals.discount)}`} />}
        {totals.tax > 0 ? (
          <>
            <KeyValue label="CGST" value={money(totals.cgst)} />
            <KeyValue label="SGST" value={money(totals.sgst)} />
          </>
        ) : (
          <KeyValue label="GST" value={<span className="font-normal text-[var(--pa-text-2)]">Exempt</span>} />
        )}
        {totals.roundOff !== 0 && <KeyValue label="Round off" value={money(totals.roundOff)} />}
        <Divider />
        <KeyValue label="Total" value={<span className="text-[17px]">{money(totals.total)}</span>} />
        {totals.netPaid > 0 && <KeyValue label="Paid" value={<span className="text-[var(--pa-success)]">{money(totals.netPaid)}</span>} />}
        {invoice.insurance && <KeyValue label={`Insurance (${invoice.insurance.payer})`} value={money(invoice.insurance.coverAmount)} />}
      </Card>

      {row.payments.length > 0 && (
        <>
          <SectionHeader title="Payments" />
          <ListGroup>
            {row.payments.map((p) => (
              <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                <IconTile icon={p.kind === 'refund' ? RotateCw : CircleCheck} tint={p.kind === 'refund' ? 'lilac' : 'success'} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold">{p.kind === 'refund' ? 'Refund' : methodLabel(p.method)} · {money(Math.abs(p.amount))}</p>
                  <p className="text-[13px] text-[var(--pa-text-2)]">
                    {dayLabel(p.date)}, {time12(p.time)} · Receipt {p.receiptNo}
                  </p>
                </div>
              </div>
            ))}
          </ListGroup>
        </>
      )}

      <div className="mt-4 flex gap-2">
        {payable && (
          <Button size="md" variant="outline" icon={Download} className="flex-1" onClick={() => router.toast('Bill saved as PDF', 'success')}>
            Download PDF
          </Button>
        )}
        <Button size="md" variant="outline" icon={FileText} className="flex-1" onClick={() => router.push('new-message', { topic: 'Billing', about: `Question about bill ${invoice.number}` })}>
          Ask about this bill
        </Button>
      </div>
      <p className="mt-4 text-[12px] leading-snug text-[var(--pa-text-3)]">
        {billingSettings.taxLabel} {billingSettings.taxId} · {billingSettings.invoiceFooter}
      </p>
    </Screen>
  );
}

function methodLabel(m: string): string {
  return m === 'upi' ? 'UPI' : m === 'card' ? 'Card' : m === 'cash' ? 'Cash' : m === 'online' ? 'Paid in app' : m === 'insurance' ? 'Insurance' : 'Bank transfer';
}

function NoBill() {
  return (
    <Screen title="Bill" back>
      <EmptyState icon={ReceiptText} tint="neutral" title="We couldn’t find this bill" body="It may have been cancelled by the clinic." />
    </Screen>
  );
}

/** The bill a route shows: the `id` param, or the first one due (gallery links). */
function useBillParam(id: string | undefined, prefer: 'due' | 'paid' = 'due'): InvoiceRow | undefined {
  const { rowById, rowsForPatient } = useBilling();
  const { active } = usePatientApp();
  if (id) return rowById(id);
  const rows = rowsForPatient(active.patient.id).filter((r) => r.invoice.lifecycle === 'issued');
  return (prefer === 'due' ? rows.find((r) => r.totals.balance > 0) : rows.find((r) => r.status === 'paid')) ?? rows[0];
}

function BillRoute() {
  const { id } = useParams();
  const row = useBillParam(id);
  return row ? <BillDetailView row={row} /> : <NoBill />;
}

/* ================================================================== */
/* Pay sheet                                                           */
/* ================================================================== */

type Method = 'gpay' | 'phonepe' | 'paytm' | 'bhim' | 'card';
const UPI_APPS: { id: Method; name: string; bg: string; fg: string; mark: string }[] = [
  { id: 'gpay', name: 'Google Pay', bg: '#ffffff', fg: '#1a73e8', mark: 'G' },
  { id: 'phonepe', name: 'PhonePe', bg: '#5f259f', fg: '#ffffff', mark: 'पे' },
  { id: 'paytm', name: 'Paytm', bg: '#00baf2', fg: '#ffffff', mark: 'P' },
  { id: 'bhim', name: 'BHIM', bg: '#ffffff', fg: '#f47b20', mark: 'B' },
];

function PaySheet({ row, initial = null, stage: initialStage = 'choose', onClose }: { row: InvoiceRow; initial?: Method | null; stage?: 'choose' | 'paying' | 'failed'; onClose: () => void }) {
  const router = useRouter();
  const { payInApp, money, billingSettings } = useBilling();
  const { me, offline } = usePatientApp();
  const [method, setMethod] = useState<Method | null>(initial);
  const [stage, setStage] = useState(initialStage);
  const [card, setCard] = useState({ num: '', exp: '', cvv: '' });
  const amount = row.totals.balance;
  const cardOk = card.num.replace(/\D/g, '').length >= 15 && /^\d{2}\/\d{2}$/.test(card.exp) && card.cvv.length >= 3;
  const ready = method && (method !== 'card' || cardOk);

  const { replace, haptic, mode } = router;
  useEffect(() => {
    if (stage !== 'paying' || mode !== 'live') return;
    const h = window.setTimeout(() => {
      if (offline) {
        setStage('failed');
        return;
      }
      const r = payInApp(row.invoice.id, method === 'card' ? 'card' : 'upi', me.fullName);
      if (r.ok && r.payment) {
        haptic('success');
        replace('payment-success', { id: row.invoice.id, receipt: r.payment.receiptNo, method: method ?? 'upi' });
      } else {
        setStage('failed');
      }
    }, 1400);
    return () => window.clearTimeout(h);
  }, [haptic, me.fullName, method, mode, offline, payInApp, replace, row.invoice.id, stage]);

  if (stage === 'paying') {
    const app = UPI_APPS.find((a) => a.id === method);
    return (
      <Sheet open onClose={() => undefined} title="Waiting for payment">
        <div className="flex flex-col items-center py-6 text-center" role="status" aria-live="polite">
          <span className="h-14 w-14 animate-spin rounded-full border-4 border-[var(--pa-primary-soft)] border-t-[var(--pa-primary)]" aria-hidden="true" />
          <p className="mt-4 text-[17px] font-bold">{app ? `Approve ${money(amount)} in ${app.name}` : `Confirming ${money(amount)} with your bank`}</p>
          <p className="mt-1 max-w-[260px] text-[14px] text-[var(--pa-text-2)]">Please don’t close the app. This usually takes a few seconds.</p>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={stage === 'failed' ? 'Payment didn’t go through' : `Pay ${money(amount)}`}
      footer={
        <>
          <Button full disabled={!ready} icon={Lock} onClick={() => setStage('paying')}>
            {stage === 'failed' ? 'Try again' : `Pay ${money(amount)}`}
          </Button>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-[12px] font-semibold text-[var(--pa-text-3)]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Secured by {billingSettings.paymentGateway || 'Razorpay'}
          </p>
        </>
      }
    >
      {stage === 'failed' && (
        <Banner tone="warn" icon={TriangleAlert} className="mb-3">
          No money was taken. Check your connection and try again, or pay at the front desk.
        </Banner>
      )}
      <p className="text-[14px] text-[var(--pa-text-2)]">
        {row.invoice.number} · {row.invoice.doctorName ?? 'Clinic services'}
      </p>
      <h3 className="mb-2 mt-4 text-[15px] font-bold">Pay with UPI</h3>
      <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="UPI app">
        {UPI_APPS.map((a) => {
          const on = method === a.id;
          return (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setMethod(a.id)}
              className={cx('flex h-[88px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 transition', on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary-soft)]' : 'border-[var(--pa-border)] bg-[var(--pa-surface)]')}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl text-[17px] font-black shadow-sm ring-1 ring-black/5" style={{ background: a.bg, color: a.fg }} aria-hidden="true">
                {a.mark}
              </span>
              <span className="text-[12px] font-semibold">{a.name}</span>
            </button>
          );
        })}
      </div>
      <h3 className="mb-2 mt-5 text-[15px] font-bold">Or pay by card</h3>
      <button
        type="button"
        role="radio"
        aria-checked={method === 'card'}
        onClick={() => setMethod('card')}
        className={cx('flex min-h-[60px] w-full items-center gap-3 rounded-2xl border-2 p-3 text-left', method === 'card' ? 'border-[var(--pa-primary)] bg-[var(--pa-primary-soft)]' : 'border-[var(--pa-border)] bg-[var(--pa-surface)]')}
      >
        <IconTile icon={CreditCard} tint="sky" size={40} />
        <span className="flex-1">
          <span className="block text-[16px] font-semibold">Debit or credit card</span>
          <span className="block text-[13px] text-[var(--pa-text-2)]">Visa, Mastercard, RuPay</span>
        </span>
      </button>
      {method === 'card' && (
        <div className="mt-3 space-y-2">
          <TextInput aria-label="Card number" inputMode="numeric" autoComplete="cc-number" placeholder="Card number" value={card.num} onChange={(e) => setCard({ ...card, num: e.target.value.replace(/[^\d ]/g, '').slice(0, 19) })} />
          <div className="flex gap-2">
            <TextInput aria-label="Expiry MM/YY" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY" value={card.exp} onChange={(e) => setCard({ ...card, exp: e.target.value.replace(/[^\d/]/g, '').slice(0, 5) })} />
            <TextInput aria-label="CVV" inputMode="numeric" autoComplete="cc-csc" type="password" placeholder="CVV" value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) })} />
          </div>
          <p className="text-[12px] text-[var(--pa-text-3)]">Demo: any 16 digits, a future date and 3 digits work.</p>
        </div>
      )}
    </Sheet>
  );
}

function PayView({ row, method, stage }: { row: InvoiceRow; method?: Method; stage?: 'choose' | 'paying' | 'failed' }) {
  const router = useRouter();
  return <BillDetailView row={row} overlay={<PaySheet row={row} initial={method ?? null} stage={stage} onClose={() => router.back()} />} />;
}

function PayRoute() {
  const { id } = useParams();
  const router = useRouter();
  const row = useBillParam(id);
  if (!row) return <NoBill />;
  if (row.totals.balance <= 0) {
    return (
      <Screen title="Bill" back>
        <EmptyState icon={CircleCheck} tint="success" title="This bill is already paid" body="Nothing more to do." action={<Button full variant="soft" onClick={() => router.replace('bill', { id: row.invoice.id })}>View bill</Button>} />
      </Screen>
    );
  }
  return <PayView row={row} />;
}

/* ================================================================== */
/* Payment success                                                     */
/* ================================================================== */

function PaymentSuccessView({ row, receipt, method }: { row: InvoiceRow; receipt?: string; method?: string }) {
  const router = useRouter();
  const { money } = useBilling();
  const pay = row.payments.find((p) => p.receiptNo === receipt) ?? row.payments.find((p) => p.kind === 'payment');
  const amount = pay ? Math.abs(pay.amount) : row.totals.total;
  return (
    <Screen
      close={() => router.reset('bills')}
      footer={
        <div className="space-y-2">
          <Button full onClick={() => router.reset('bills')}>
            Done
          </Button>
          <Button full variant="ghost" icon={Download} onClick={() => router.toast('Receipt saved as PDF', 'success')}>
            Download receipt
          </Button>
        </div>
      }
    >
      <Hero icon={CircleCheck} title={`${money(amount)} paid`} body="Thank you. The clinic has it already — no need to show anything at the desk." />
      <Card padded={false} className="mt-6 px-4 py-1">
        <KeyValue label="Receipt" value={<span className="tabular-nums">{pay?.receiptNo ?? receipt ?? '—'}</span>} />
        <Divider />
        <KeyValue label="Bill" value={row.invoice.number} />
        <Divider />
        <KeyValue label="Paid with" value={method === 'card' ? 'Card' : method ? `UPI · ${UPI_APPS.find((a) => a.id === method)?.name ?? 'UPI'}` : 'UPI'} />
        <Divider />
        <KeyValue label="When" value={pay ? `${dayLabel(pay.date)}, ${time12(pay.time)}` : 'Just now'} />
        {pay?.reference && (
          <>
            <Divider />
            <KeyValue label="Reference" value={<span className="font-mono text-[13px]">{pay.reference}</span>} />
          </>
        )}
      </Card>
    </Screen>
  );
}

function PaymentSuccessRoute() {
  const { id, receipt, method } = useParams();
  const row = useBillParam(id, 'paid');
  return row ? <PaymentSuccessView row={row} receipt={receipt} method={method} /> : <NoBill />;
}

/* ================================================================== */
/* Gallery wrappers                                                    */
/* ================================================================== */

function SampleBill({ kind, children }: { kind: 'due' | 'paid'; children: (row: InvoiceRow) => React.ReactNode }) {
  const row = useSampleRow(kind);
  return row ? <>{children(row)}</> : null;
}

export const billsRoutes: RouteMap = {
  bills: () => <BillsView />,
  bill: BillRoute,
  pay: PayRoute,
  'payment-success': PaymentSuccessRoute,
};

const M = 'appointments' as const;

export const billsScreens: ScreenSpec[] = [
  { id: 'bills-list', module: M, name: 'Bills & payments', note: 'The web Billing module’s invoices for this person: what’s due first, then paid bills.', route: 'bills', hero: true, render: () => <BillsView /> },
  { id: 'bills-loading', module: M, name: 'Bills · loading', note: 'Skeleton while bills sync.', render: () => <BillsView loading /> },
  { id: 'bills-empty', module: M, name: 'Bills · none yet', note: 'Explains where bills will appear.', render: () => <BillsView empty /> },
  { id: 'bill-due', module: M, name: 'Bill · amount due', note: 'Items, GST or bill-of-supply note, totals and a Pay button.', route: 'bill', render: () => <SampleBill kind="due">{(r) => <BillDetailView row={r} />}</SampleBill> },
  { id: 'bill-paid', module: M, name: 'Bill · paid', note: 'Payments with receipt numbers and a PDF download.', render: () => <SampleBill kind="paid">{(r) => <BillDetailView row={r} />}</SampleBill> },
  { id: 'bill-pay-upi', module: M, name: 'Pay · UPI', note: 'UPI apps first, card second; “Secured by Razorpay”.', route: 'pay', render: () => <SampleBill kind="due">{(r) => <PayView row={r} method="gpay" />}</SampleBill> },
  { id: 'bill-pay-card', module: M, name: 'Pay · card', note: 'Card entry with the right keyboards and autofill hints.', render: () => <SampleBill kind="due">{(r) => <PayView row={r} method="card" />}</SampleBill> },
  { id: 'bill-paying', module: M, name: 'Pay · waiting for approval', note: 'Clear wait state while the UPI app confirms.', render: () => <SampleBill kind="due">{(r) => <PayView row={r} method="phonepe" stage="paying" />}</SampleBill> },
  { id: 'bill-pay-failed', module: M, name: 'Pay · didn’t go through', note: 'Says no money was taken and offers a retry.', render: () => <SampleBill kind="due">{(r) => <PayView row={r} method="gpay" stage="failed" />}</SampleBill> },
  { id: 'bill-paid-success', module: M, name: 'Payment successful', note: 'Receipt number from the web billing module; “the clinic has it already”.', route: 'payment-success', render: () => <SampleBill kind="paid">{(r) => <PaymentSuccessView row={r} method="gpay" />}</SampleBill> },
];
