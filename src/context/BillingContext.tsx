'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useClinic } from '@/context/ClinicContext';
import { useComms } from '@/context/CommsContext';
import type { Appointment } from '@/types/clinic';
import type {
  BillingService,
  BillingSettings,
  DayClosing,
  Invoice,
  InvoiceInsurance,
  InvoiceLine,
  InvoiceStatus,
  InvoiceTotals,
  Payment,
  PaymentLink,
  PaymentMethod,
} from '@/types/billing';
import { INITIAL_BILLING_SETTINGS, INITIAL_CLOSINGS, INITIAL_INVOICES, INITIAL_PAYMENTS, INITIAL_SERVICES } from '@/lib/billing-seed';
import {
  ALL_PAYMENT_METHODS,
  PAYMENT_METHOD_META,
  computeTotals,
  formatMoney,
  invoiceStatus,
  linesForAppointment,
  nextNumber,
  round2,
} from '@/lib/billing';
import { addDaysISO, nowHHMM } from '@/lib/dates';
import { TODAY } from '@/lib/seed';

/* ------------------------------------------------------------------ */
/* Public shape                                                        */
/* ------------------------------------------------------------------ */

export interface InvoiceRow {
  invoice: Invoice;
  totals: InvoiceTotals;
  status: InvoiceStatus;
  payments: Payment[];
}

export interface InvoiceInput {
  patientId: string;
  doctorId?: string;
  appointmentId?: string;
  lines: InvoiceLine[];
  discountType: Invoice['discountType'];
  discountValue: number;
  discountReason?: string;
  insurance?: InvoiceInsurance;
  notes?: string;
}

export interface PaymentInput {
  invoiceId: string;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  tendered?: number;
  note?: string;
}

export interface RefundInput {
  invoiceId: string;
  amount: number;
  method: PaymentMethod;
  reason: string;
}

type Result = { ok: boolean; error?: string };

export interface DaySummary {
  date: string;
  byMethod: Record<PaymentMethod, number>;
  refundsByMethod: Record<PaymentMethod, number>;
  collected: number;
  refunds: number;
  net: number;
  expectedCash: number;
  invoicesIssued: number;
  billed: number;
  payments: Payment[];
  closing?: DayClosing;
}

interface BillingContextValue {
  billingSettings: BillingSettings;
  services: BillingService[];
  invoices: Invoice[];
  payments: Payment[];
  closings: DayClosing[];
  /** Every invoice with totals and derived status, newest first. */
  rows: InvoiceRow[];
  rowById: (invoiceId: string) => InvoiceRow | undefined;
  rowsForPatient: (patientId: string) => InvoiceRow[];
  /** The live (non-void) invoice for an appointment, if any. */
  rowForAppointment: (appointmentId: string) => InvoiceRow | undefined;
  /** Completed visits with no live invoice, newest first. */
  unbilledAppointments: Appointment[];
  /** Outstanding balance across a patient's issued invoices. */
  patientBalance: (patientId: string) => number;
  suggestLinesForAppointment: (appointmentId: string) => InvoiceLine[];
  daySummary: (date: string) => DaySummary;
  money: (amount: number) => string;

  createInvoice: (input: InvoiceInput, opts: { issue: boolean }) => Result & { invoice?: Invoice };
  updateInvoice: (invoiceId: string, input: InvoiceInput) => Result;
  issueInvoice: (invoiceId: string) => Result;
  deleteDraft: (invoiceId: string) => Result;
  voidInvoice: (invoiceId: string, reason: string) => Result;
  recordPayment: (input: PaymentInput) => Result & { payment?: Payment; change?: number };
  refundPayment: (input: RefundInput) => Result & { payment?: Payment };
  closeDay: (countedCash: number, note?: string) => Result;
  reopenDay: (date: string) => Result;

  upsertService: (service: BillingService) => void;

  /** Payment links (status derived: active links past expiry read as expired). */
  paymentLinks: PaymentLink[];
  linksForInvoice: (invoiceId: string) => PaymentLink[];
  /** Create a link for the balance (or part of it) and send it on WhatsApp / SMS. */
  sendPaymentLink: (invoiceId: string, opts?: { amount?: number; channel?: 'whatsapp' | 'sms' }) => Result & { link?: PaymentLink };
  cancelPaymentLink: (linkId: string) => void;
  /** Demo: the patient pays through the gateway. Records an online payment and sends a receipt. */
  simulateLinkPayment: (linkId: string) => Result;
  /** Patient app: the patient pays the balance in the app (UPI or card through the gateway). */
  payInApp: (invoiceId: string, method: 'upi' | 'card', payer: string) => Result & { payment?: Payment };
  updateBillingSettings: (patch: Partial<BillingSettings>) => void;
}

const BillingContext = createContext<BillingContextValue | undefined>(undefined);

/* ------------------------------------------------------------------ */
/* Persistence (same day-scoped rule as the clinic data)               */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = 'caredesk_billing_v2';

interface BillingSnapshot {
  settings: BillingSettings;
  services: BillingService[];
  invoices: Invoice[];
  payments: Payment[];
  closings: DayClosing[];
  links: PaymentLink[];
}

let cache: Partial<BillingSnapshot> | null | undefined;

function readSnapshot(): Partial<BillingSnapshot> | null {
  if (cache !== undefined) return cache;
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as { day: string; data: Partial<BillingSnapshot> }) : null;
    cache = parsed && parsed.day === TODAY ? parsed.data : null;
  } catch {
    cache = null;
  }
  return cache;
}

function initial<K extends keyof BillingSnapshot>(key: K, fallback: BillingSnapshot[K]): () => BillingSnapshot[K] {
  return () => (readSnapshot()?.[key] as BillingSnapshot[K] | undefined) ?? fallback;
}

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const stamp = () => `${TODAY} ${nowHHMM()}`;
const emptyByMethod = (): Record<PaymentMethod, number> => ({ cash: 0, upi: 0, card: 0, bank_transfer: 0, online: 0, insurance: 0 });

/* ------------------------------------------------------------------ */
/* Provider                                                            */
/* ------------------------------------------------------------------ */

export function BillingProvider({ children }: { children: React.ReactNode }) {
  const { user, permissions, patients, allDoctors, appointments, appointmentTypes, testOrders, pushToast, logAudit, settings } = useClinic();
  const { sendToPatient } = useComms();

  const [billingSettings, setBillingSettings] = useState<BillingSettings>(initial('settings', INITIAL_BILLING_SETTINGS));
  const [services, setServices] = useState<BillingService[]>(initial('services', INITIAL_SERVICES));
  const [invoices, setInvoices] = useState<Invoice[]>(initial('invoices', INITIAL_INVOICES));
  const [payments, setPayments] = useState<Payment[]>(initial('payments', INITIAL_PAYMENTS));
  const [closings, setClosings] = useState<DayClosing[]>(initial('closings', INITIAL_CLOSINGS));
  const [links, setLinks] = useState<PaymentLink[]>(initial('links', []));
  /** 0 until the first client tick, so nothing reads the clock while prerendering. */
  const [nowMs, setNowMs] = useState(0);
  useEffect(() => {
    const first = window.setTimeout(() => setNowMs(Date.now()), 0);
    const h = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(h);
    };
  }, []);

  /* persist (debounced) */
  const skipPersist = useRef(false);
  const pendingSave = useRef<(() => void) | null>(null);
  useEffect(() => {
    const flush = () => pendingSave.current?.();
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);
  useEffect(() => {
    if (skipPersist.current) {
      skipPersist.current = false;
      return;
    }
    const write = () => {
      pendingSave.current = null;
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ day: TODAY, data: { settings: billingSettings, services, invoices, payments, closings, links } })
        );
      } catch {
        // storage unavailable — keep working in memory
      }
    };
    pendingSave.current = write;
    const handle = window.setTimeout(write, 400);
    return () => window.clearTimeout(handle);
  }, [billingSettings, services, invoices, payments, closings, links]);

  /* demo reset from Settings */
  useEffect(() => {
    const onReset = () => {
      skipPersist.current = true;
      pendingSave.current = null;
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
      cache = null;
      setBillingSettings(INITIAL_BILLING_SETTINGS);
      setServices(INITIAL_SERVICES);
      setInvoices(INITIAL_INVOICES);
      setPayments(INITIAL_PAYMENTS);
      setClosings(INITIAL_CLOSINGS);
      setLinks([]);
    };
    window.addEventListener('caredesk:reset', onReset);
    return () => window.removeEventListener('caredesk:reset', onReset);
  }, []);

  const money = useCallback((amount: number) => formatMoney(amount, billingSettings.currencySymbol), [billingSettings.currencySymbol]);

  /* ---- derived ---- */
  const paymentsByInvoice = useMemo(() => {
    const map = new Map<string, Payment[]>();
    for (const p of payments) {
      const list = map.get(p.invoiceId);
      if (list) list.push(p);
      else map.set(p.invoiceId, [p]);
    }
    return map;
  }, [payments]);

  const rows = useMemo<InvoiceRow[]>(
    () =>
      invoices
        .map((invoice) => {
          const ps = paymentsByInvoice.get(invoice.id) ?? [];
          const totals = computeTotals(invoice, ps, billingSettings.roundToRupee);
          return { invoice, totals, payments: ps, status: invoiceStatus(invoice, totals, TODAY) };
        })
        .sort((a, b) => (b.invoice.date === a.invoice.date ? b.invoice.number.localeCompare(a.invoice.number) : b.invoice.date.localeCompare(a.invoice.date))),
    [billingSettings.roundToRupee, invoices, paymentsByInvoice]
  );

  const rowMap = useMemo(() => new Map(rows.map((r) => [r.invoice.id, r])), [rows]);
  const rowById = useCallback((id: string) => rowMap.get(id), [rowMap]);
  const rowsForPatient = useCallback((patientId: string) => rows.filter((r) => r.invoice.patientId === patientId), [rows]);

  const liveByAppointment = useMemo(() => {
    const map = new Map<string, InvoiceRow>();
    for (const r of rows) if (r.invoice.appointmentId && r.status !== 'void') map.set(r.invoice.appointmentId, r);
    return map;
  }, [rows]);
  const rowForAppointment = useCallback((id: string) => liveByAppointment.get(id), [liveByAppointment]);

  const unbilledAppointments = useMemo(
    () =>
      appointments
        .filter((a) => a.status === 'completed' && !liveByAppointment.has(a.id))
        .sort((a, b) => (a.date === b.date ? b.startTime.localeCompare(a.startTime) : b.date.localeCompare(a.date))),
    [appointments, liveByAppointment]
  );

  const patientBalance = useCallback(
    (patientId: string) =>
      round2(rows.filter((r) => r.invoice.patientId === patientId && r.invoice.lifecycle === 'issued').reduce((s, r) => s + r.totals.balance, 0)),
    [rows]
  );

  const suggestLinesForAppointment = useCallback(
    (appointmentId: string) => {
      const apt = appointments.find((a) => a.id === appointmentId);
      if (!apt) return [];
      return linesForAppointment(apt, {
        doctor: allDoctors.find((d) => d.id === apt.doctorId),
        types: appointmentTypes,
        services,
        testOrders,
      });
    },
    [allDoctors, appointmentTypes, appointments, services, testOrders]
  );

  const daySummary = useCallback(
    (date: string): DaySummary => {
      const dayPayments = payments.filter((p) => p.date === date);
      const byMethod = emptyByMethod();
      const refundsByMethod = emptyByMethod();
      for (const p of dayPayments) {
        if (p.kind === 'payment') byMethod[p.method] = round2(byMethod[p.method] + p.amount);
        else refundsByMethod[p.method] = round2(refundsByMethod[p.method] - p.amount);
      }
      const collected = round2(Object.values(byMethod).reduce((s, v) => s + v, 0));
      const refunds = round2(Object.values(refundsByMethod).reduce((s, v) => s + v, 0));
      const issued = rows.filter((r) => r.invoice.lifecycle === 'issued' && (r.invoice.issuedAt ?? r.invoice.date).slice(0, 10) === date);
      return {
        date,
        byMethod,
        refundsByMethod,
        collected,
        refunds,
        net: round2(collected - refunds),
        expectedCash: round2(byMethod.cash - refundsByMethod.cash),
        invoicesIssued: issued.length,
        billed: round2(issued.reduce((s, r) => s + r.totals.total, 0)),
        payments: dayPayments.sort((a, b) => b.time.localeCompare(a.time)),
        closing: closings.find((c) => c.date === date),
      };
    },
    [closings, payments, rows]
  );

  /* ---- validation helpers ---- */
  const validateInput = useCallback(
    (input: InvoiceInput): string | undefined => {
      if (!patients.some((p) => p.id === input.patientId)) return 'Choose a patient.';
      const lines = input.lines.filter((l) => l.description.trim());
      if (lines.length === 0) return 'Add at least one item.';
      if (lines.some((l) => !(l.qty > 0) || !(l.unitPrice >= 0) || !(l.taxRate >= 0))) return 'Each item needs a quantity above 0 and a price of 0 or more.';
      const subtotal = lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
      if (input.discountValue < 0) return 'Discount can’t be negative.';
      if (input.discountType === 'percent' && input.discountValue > 100) return 'Discount can’t be more than 100%.';
      if (input.discountType === 'amount' && input.discountValue > subtotal) return 'Discount can’t be more than the subtotal.';
      const pct = input.discountType === 'percent' ? input.discountValue : subtotal > 0 ? (input.discountValue / subtotal) * 100 : 0;
      if (pct > 0 && !input.discountReason?.trim()) return 'Add a reason for the discount.';
      if (pct > billingSettings.maxStaffDiscountPercent + 0.001 && !permissions.canManageBilling)
        return `Discounts above ${billingSettings.maxStaffDiscountPercent}% need an admin.`;
      if (input.insurance && (!input.insurance.payer.trim() || !input.insurance.policyNo.trim())) return 'Add the insurer and policy number, or remove insurance.';
      return undefined;
    },
    [billingSettings.maxStaffDiscountPercent, patients, permissions.canManageBilling]
  );

  const buildInvoiceFields = useCallback(
    (input: InvoiceInput) => {
      const patient = patients.find((p) => p.id === input.patientId)!;
      const apt = input.appointmentId ? appointments.find((a) => a.id === input.appointmentId) : undefined;
      const doctorId = input.doctorId ?? apt?.doctorId;
      const doctor = doctorId ? allDoctors.find((d) => d.id === doctorId) : undefined;
      return {
        patientId: patient.id,
        patientName: patient.fullName,
        doctorId: doctor?.id,
        doctorName: doctor?.name,
        appointmentId: apt?.id,
        lines: input.lines.filter((l) => l.description.trim()).map((l) => ({ ...l, description: l.description.trim(), unitPrice: round2(l.unitPrice) })),
        discountType: input.discountType,
        discountValue: input.discountValue,
        discountReason: input.discountValue > 0 ? input.discountReason?.trim() : undefined,
        insurance: input.insurance,
        notes: input.notes?.trim() || undefined,
      };
    },
    [allDoctors, appointments, patients]
  );

  const guard = useCallback((): string | undefined => {
    if (!user) return 'Sign in first.';
    if (!permissions.canBill) return 'Your role can’t change billing.';
    return undefined;
  }, [permissions.canBill, user]);

  /* ---- invoice actions ---- */
  const createInvoice = useCallback(
    (input: InvoiceInput, opts: { issue: boolean }) => {
      const denied = guard();
      if (denied) return { ok: false, error: denied };
      const error = validateInput(input);
      if (error) return { ok: false, error };
      if (input.appointmentId && liveByAppointment.has(input.appointmentId)) {
        return { ok: false, error: `This visit already has invoice ${liveByAppointment.get(input.appointmentId)!.invoice.number}.` };
      }
      const at = stamp();
      const invoice: Invoice = {
        id: uid('inv'),
        number: nextNumber(billingSettings.invoicePrefix, invoices.map((i) => i.number)),
        ...buildInvoiceFields(input),
        lifecycle: opts.issue ? 'issued' : 'draft',
        date: TODAY,
        issuedAt: opts.issue ? at : undefined,
        dueDate: addDaysISO(TODAY, billingSettings.paymentTermsDays),
        createdBy: user!.fullName,
        history: [{ at, by: user!.fullName, label: opts.issue ? 'Invoice issued' : 'Draft created' }],
      };
      setInvoices((prev) => [invoice, ...prev]);
      const total = computeTotals(invoice, [], billingSettings.roundToRupee).total;
      logAudit(`${opts.issue ? 'Issued' : 'Drafted'} invoice ${invoice.number} for ${invoice.patientName} (${money(total)})`, 'Billing');
      pushToast({
        title: opts.issue ? `Invoice ${invoice.number} issued` : 'Draft invoice saved',
        description: `${invoice.patientName} · ${money(total)}`,
        variant: 'success',
      });
      return { ok: true, invoice };
    },
    [billingSettings.invoicePrefix, billingSettings.paymentTermsDays, billingSettings.roundToRupee, buildInvoiceFields, guard, invoices, liveByAppointment, logAudit, money, pushToast, user, validateInput]
  );

  const updateInvoice = useCallback(
    (invoiceId: string, input: InvoiceInput) => {
      const denied = guard();
      if (denied) return { ok: false, error: denied };
      const row = rowMap.get(invoiceId);
      if (!row) return { ok: false, error: 'Invoice not found.' };
      if (row.status === 'void') return { ok: false, error: 'Void invoices can’t be edited.' };
      if (row.payments.length > 0) return { ok: false, error: 'This invoice has payments. Void it and raise a new one, or refund first.' };
      const error = validateInput(input);
      if (error) return { ok: false, error };
      const fields = buildInvoiceFields(input);
      setInvoices((prev) =>
        prev.map((i) =>
          i.id === invoiceId ? { ...i, ...fields, history: [...i.history, { at: stamp(), by: user!.fullName, label: 'Items edited' }] } : i
        )
      );
      logAudit(`Edited invoice ${row.invoice.number}`, 'Billing');
      pushToast({ title: 'Invoice updated', description: row.invoice.number, variant: 'success' });
      return { ok: true };
    },
    [buildInvoiceFields, guard, logAudit, pushToast, rowMap, user, validateInput]
  );

  const issueInvoice = useCallback(
    (invoiceId: string) => {
      const denied = guard();
      if (denied) return { ok: false, error: denied };
      const row = rowMap.get(invoiceId);
      if (!row || row.invoice.lifecycle !== 'draft') return { ok: false, error: 'Only drafts can be issued.' };
      const at = stamp();
      setInvoices((prev) =>
        prev.map((i) =>
          i.id === invoiceId
            ? { ...i, lifecycle: 'issued', issuedAt: at, dueDate: addDaysISO(TODAY, billingSettings.paymentTermsDays), history: [...i.history, { at, by: user!.fullName, label: 'Invoice issued' }] }
            : i
        )
      );
      logAudit(`Issued invoice ${row.invoice.number}`, 'Billing');
      pushToast({ title: `Invoice ${row.invoice.number} issued`, description: `${row.invoice.patientName} · ${money(row.totals.total)}`, variant: 'success' });
      return { ok: true };
    },
    [billingSettings.paymentTermsDays, guard, logAudit, money, pushToast, rowMap, user]
  );

  const deleteDraft = useCallback(
    (invoiceId: string) => {
      const denied = guard();
      if (denied) return { ok: false, error: denied };
      const row = rowMap.get(invoiceId);
      if (!row || row.invoice.lifecycle !== 'draft') return { ok: false, error: 'Only drafts can be deleted. Void issued invoices instead.' };
      setInvoices((prev) => prev.filter((i) => i.id !== invoiceId));
      logAudit(`Deleted draft invoice ${row.invoice.number}`, 'Billing');
      pushToast({ title: 'Draft deleted', description: row.invoice.number, variant: 'info' });
      return { ok: true };
    },
    [guard, logAudit, pushToast, rowMap]
  );

  const voidInvoice = useCallback(
    (invoiceId: string, reason: string) => {
      const denied = guard();
      if (denied) return { ok: false, error: denied };
      const row = rowMap.get(invoiceId);
      if (!row) return { ok: false, error: 'Invoice not found.' };
      if (row.status === 'void') return { ok: false, error: 'Already void.' };
      if (row.totals.netPaid > 0.004) return { ok: false, error: `Refund the ${money(row.totals.netPaid)} paid before voiding.` };
      if (!reason.trim()) return { ok: false, error: 'Add a reason.' };
      const at = stamp();
      setInvoices((prev) =>
        prev.map((i) =>
          i.id === invoiceId
            ? { ...i, lifecycle: 'void', voidReason: reason.trim(), voidedBy: user!.fullName, history: [...i.history, { at, by: user!.fullName, label: `Voided — ${reason.trim()}` }] }
            : i
        )
      );
      logAudit(`Voided invoice ${row.invoice.number}: ${reason.trim()}`, 'Billing');
      pushToast({ title: `Invoice ${row.invoice.number} voided`, description: reason.trim(), variant: 'warning' });
      return { ok: true };
    },
    [guard, logAudit, money, pushToast, rowMap, user]
  );

  /* ---- payments ---- */
  const isClosed = useCallback((date: string) => closings.some((c) => c.date === date), [closings]);

  const recordPayment = useCallback(
    (input: PaymentInput) => {
      const denied = guard();
      if (denied) return { ok: false, error: denied };
      const row = rowMap.get(input.invoiceId);
      if (!row) return { ok: false, error: 'Invoice not found.' };
      if (row.invoice.lifecycle !== 'issued') return { ok: false, error: row.status === 'void' ? 'This invoice is void.' : 'Issue the invoice before taking payment.' };
      if (isClosed(TODAY)) return { ok: false, error: 'Today’s register is closed. Reopen it to take payments.' };
      if (!billingSettings.enabledMethods.includes(input.method)) return { ok: false, error: 'That payment method is turned off in billing settings.' };
      const amount = round2(input.amount);
      if (!(amount > 0)) return { ok: false, error: 'Enter an amount above 0.' };
      if (amount > row.totals.balance + 0.004) return { ok: false, error: `The balance is ${money(row.totals.balance)}. Enter that or less.` };
      const meta = PAYMENT_METHOD_META[input.method];
      if (meta.needsReference && !input.reference?.trim()) return { ok: false, error: `Enter the ${meta.referenceLabel}.` };
      if (input.method === 'card' && !/^\d{4}$/.test(input.reference?.trim() ?? '')) return { ok: false, error: 'Enter the last 4 digits of the card.' };
      if (input.method === 'cash' && input.tendered !== undefined && input.tendered < amount) return { ok: false, error: 'Cash received is less than the amount.' };
      const payment: Payment = {
        id: uid('pay'),
        invoiceId: row.invoice.id,
        amount,
        method: input.method,
        reference: input.reference?.trim() || undefined,
        tendered: input.method === 'cash' ? input.tendered : undefined,
        date: TODAY,
        time: nowHHMM(),
        receivedBy: user!.fullName,
        receivedById: user!.id,
        kind: 'payment',
        note: input.note?.trim() || undefined,
        receiptNo: nextNumber(billingSettings.receiptPrefix, payments.map((p) => p.receiptNo)),
      };
      setPayments((prev) => [payment, ...prev]);
      const remaining = round2(row.totals.balance - amount);
      setInvoices((prev) =>
        prev.map((i) =>
          i.id === row.invoice.id
            ? { ...i, history: [...i.history, { at: stamp(), by: user!.fullName, label: `${money(amount)} received (${meta.label}) · ${payment.receiptNo}` }] }
            : i
        )
      );
      logAudit(`Recorded ${money(amount)} ${meta.label.toLowerCase()} payment on ${row.invoice.number} (${payment.receiptNo})`, 'Billing');
      const change = input.method === 'cash' && input.tendered !== undefined ? round2(input.tendered - amount) : undefined;
      pushToast({
        title: remaining <= 0 ? `${row.invoice.number} paid in full` : `${money(amount)} received`,
        description: `${row.invoice.patientName}${remaining > 0 ? ` · ${money(remaining)} still due` : ''}${change ? ` · give ${money(change)} change` : ''}`,
        variant: 'success',
      });
      return { ok: true, payment, change };
    },
    [billingSettings.enabledMethods, billingSettings.receiptPrefix, guard, isClosed, logAudit, money, payments, pushToast, rowMap, user]
  );

  const refundPayment = useCallback(
    (input: RefundInput) => {
      if (!user) return { ok: false, error: 'Sign in first.' };
      if (!permissions.canManageBilling) return { ok: false, error: 'Only an admin can issue refunds.' };
      const row = rowMap.get(input.invoiceId);
      if (!row) return { ok: false, error: 'Invoice not found.' };
      if (isClosed(TODAY)) return { ok: false, error: 'Today’s register is closed. Reopen it to refund.' };
      const amount = round2(input.amount);
      if (!(amount > 0)) return { ok: false, error: 'Enter an amount above 0.' };
      const paidByMethod = round2(row.payments.filter((p) => p.method === input.method).reduce((s, p) => s + p.amount, 0));
      if (amount > row.totals.netPaid + 0.004) return { ok: false, error: `Only ${money(row.totals.netPaid)} has been paid on this invoice.` };
      if (amount > paidByMethod + 0.004) return { ok: false, error: `Only ${money(paidByMethod)} was paid by ${PAYMENT_METHOD_META[input.method].label.toLowerCase()}.` };
      if (!input.reason.trim()) return { ok: false, error: 'Add a reason for the refund.' };
      const payment: Payment = {
        id: uid('ref'),
        invoiceId: row.invoice.id,
        amount: -amount,
        method: input.method,
        date: TODAY,
        time: nowHHMM(),
        receivedBy: user.fullName,
        receivedById: user.id,
        kind: 'refund',
        note: input.reason.trim(),
        receiptNo: nextNumber(billingSettings.receiptPrefix, payments.map((p) => p.receiptNo)),
      };
      setPayments((prev) => [payment, ...prev]);
      setInvoices((prev) =>
        prev.map((i) =>
          i.id === row.invoice.id ? { ...i, history: [...i.history, { at: stamp(), by: user.fullName, label: `${money(amount)} refunded — ${input.reason.trim()}` }] } : i
        )
      );
      logAudit(`Refunded ${money(amount)} on ${row.invoice.number}: ${input.reason.trim()}`, 'Billing');
      pushToast({ title: `${money(amount)} refunded`, description: `${row.invoice.number} · ${row.invoice.patientName}`, variant: 'warning' });
      return { ok: true, payment };
    },
    [billingSettings.receiptPrefix, isClosed, logAudit, money, payments, permissions.canManageBilling, pushToast, rowMap, user]
  );

  /* ---- register close ---- */
  const closeDay = useCallback(
    (countedCash: number, note?: string) => {
      const denied = guard();
      if (denied) return { ok: false, error: denied };
      if (isClosed(TODAY)) return { ok: false, error: 'Today is already closed.' };
      if (!(countedCash >= 0)) return { ok: false, error: 'Enter the cash counted in the drawer.' };
      const s = daySummary(TODAY);
      const variance = round2(countedCash - s.expectedCash);
      if (Math.abs(variance) > 0.004 && !note?.trim()) return { ok: false, error: 'The count doesn’t match. Add a note explaining the difference.' };
      const closing: DayClosing = {
        id: uid('close'),
        date: TODAY,
        closedAt: nowHHMM(),
        closedBy: user!.fullName,
        expectedCash: s.expectedCash,
        countedCash: round2(countedCash),
        variance,
        totals: s.byMethod,
        refunds: s.refunds,
        note: note?.trim() || undefined,
      };
      setClosings((prev) => [closing, ...prev]);
      logAudit(`Closed register for ${TODAY} (net ${money(s.net)}, cash variance ${money(variance)})`, 'Billing');
      pushToast({
        title: 'Register closed for today',
        description: variance === 0 ? `Cash matches: ${money(countedCash)}` : `Cash ${variance > 0 ? 'over' : 'short'} by ${money(Math.abs(variance))}`,
        variant: variance === 0 ? 'success' : 'warning',
      });
      return { ok: true };
    },
    [daySummary, guard, isClosed, logAudit, money, pushToast, user]
  );

  const reopenDay = useCallback(
    (date: string) => {
      if (!permissions.canManageBilling) return { ok: false, error: 'Only an admin can reopen a closed day.' };
      if (!isClosed(date)) return { ok: false, error: 'That day isn’t closed.' };
      setClosings((prev) => prev.filter((c) => c.date !== date));
      logAudit(`Reopened register for ${date}`, 'Billing');
      pushToast({ title: 'Register reopened', description: 'You can take payments and refunds again.', variant: 'info' });
      return { ok: true };
    },
    [isClosed, logAudit, permissions.canManageBilling, pushToast]
  );

  /* ---- settings ---- */
  const upsertService = useCallback(
    (service: BillingService) => {
      if (!permissions.canManageBilling) return;
      setServices((prev) => {
        const exists = prev.some((s) => s.id === service.id);
        return exists ? prev.map((s) => (s.id === service.id ? service : s)) : [...prev, { ...service, id: service.id || uid('svc') }];
      });
      logAudit(`Saved price list item “${service.name}” (${money(service.price)})`, 'Billing');
      pushToast({ title: 'Price list updated', description: service.name, variant: 'success' });
    },
    [logAudit, money, permissions.canManageBilling, pushToast]
  );

  const updateBillingSettings = useCallback(
    (patch: Partial<BillingSettings>) => {
      if (!permissions.canManageBilling) return;
      const next = { ...patch };
      if (next.enabledMethods) next.enabledMethods = ALL_PAYMENT_METHODS.filter((m) => next.enabledMethods!.includes(m));
      setBillingSettings((prev) => ({ ...prev, ...next }));
      logAudit('Updated billing settings', 'Billing');
      pushToast({ title: 'Billing settings saved', variant: 'success' });
    },
    [logAudit, permissions.canManageBilling, pushToast]
  );

  /* ---- payment links ---- */
  const paymentLinks = useMemo(() => {
    return links.map((l) => (l.status === 'active' && nowMs > 0 && l.expiresAt < nowMs ? { ...l, status: 'expired' as const } : l));
  }, [links, nowMs]);
  const linksForInvoice = useCallback((id: string) => paymentLinks.filter((l) => l.invoiceId === id), [paymentLinks]);

  const sendPaymentLink = useCallback(
    (invoiceId: string, opts: { amount?: number; channel?: 'whatsapp' | 'sms' } = {}) => {
      const denied = guard();
      if (denied) return { ok: false, error: denied };
      const row = rowMap.get(invoiceId);
      if (!row) return { ok: false, error: 'Invoice not found.' };
      if (row.invoice.lifecycle !== 'issued') return { ok: false, error: row.status === 'void' ? 'This invoice is void.' : 'Issue the invoice first.' };
      if (!billingSettings.enabledMethods.includes('online')) return { ok: false, error: 'Payment links are turned off in billing settings.' };
      const amount = round2(opts.amount ?? row.totals.balance);
      if (!(amount > 0)) return { ok: false, error: 'Nothing is due on this invoice.' };
      if (amount > row.totals.balance + 0.004) return { ok: false, error: `The balance is ${money(row.totals.balance)}.` };
      const code = Math.random().toString(36).slice(2, 10);
      const expiresAt = Date.now() + billingSettings.paymentLinkExpiryHours * 3_600_000;
      const expiry = new Date(expiresAt);
      const expiryText = `${expiry.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${expiry.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
      const link: PaymentLink = {
        id: uid('plink'),
        invoiceId,
        amount,
        url: `https://pay.${settings.website || 'clinic.example'}/l/${code}`,
        channel: opts.channel ?? 'whatsapp',
        status: 'active',
        createdAt: stamp(),
        createdBy: user!.fullName,
        expiresAt,
      };
      const res = sendToPatient({
        patientId: row.invoice.patientId,
        templateKey: 'payment_link',
        channel: opts.channel,
        invoiceId,
        paymentLinkId: link.id,
        vars: { invoiceNo: row.invoice.number, amount: money(amount), link: link.url, expiry: expiryText },
        silent: true,
      });
      if (res.message) {
        link.channel = res.message.channel;
        if (res.ok) link.messageId = res.message.id;
      }
      // Keep the link even when the message couldn't go out: staff can copy and share it another way.
      setLinks((prev) => [link, ...prev]);
      if (!res.ok) {
        setInvoices((prev) =>
          prev.map((i) => (i.id === invoiceId ? { ...i, history: [...i.history, { at: stamp(), by: user!.fullName, label: `Payment link for ${money(amount)} created (not sent: ${res.error ?? 'no channel'})` }] } : i))
        );
        logAudit(`Created ${money(amount)} payment link for ${row.invoice.number} (not sent)`, 'Billing');
        return { ok: false, error: `Link created but not sent: ${res.error ?? 'no channel'} Copy it and share it another way.`, link };
      }
      setInvoices((prev) =>
        prev.map((i) => (i.id === invoiceId ? { ...i, history: [...i.history, { at: stamp(), by: user!.fullName, label: `Payment link for ${money(amount)} sent on ${link.channel === 'whatsapp' ? 'WhatsApp' : 'SMS'}` }] } : i))
      );
      logAudit(`Sent ${money(amount)} payment link for ${row.invoice.number}`, 'Billing');
      pushToast({
        title: `Payment link sent on ${link.channel === 'whatsapp' ? 'WhatsApp' : 'SMS'}`,
        description: `${row.invoice.patientName} · ${money(amount)} · valid ${billingSettings.paymentLinkExpiryHours}h`,
        variant: 'success',
      });
      return { ok: true, link };
    },
    [billingSettings.enabledMethods, billingSettings.paymentLinkExpiryHours, guard, logAudit, money, pushToast, rowMap, sendToPatient, settings.website, user]
  );

  const cancelPaymentLink = useCallback(
    (linkId: string) => {
      const l = links.find((x) => x.id === linkId);
      if (!l || l.status !== 'active') return;
      setLinks((prev) => prev.map((x) => (x.id === linkId ? { ...x, status: 'cancelled' } : x)));
      logAudit(`Cancelled payment link ${l.url}`, 'Billing');
      pushToast({ title: 'Payment link cancelled', description: 'The patient can no longer pay with it.', variant: 'info' });
    },
    [links, logAudit, pushToast]
  );

  const simulateLinkPayment = useCallback(
    (linkId: string) => {
      const l = paymentLinks.find((x) => x.id === linkId);
      if (!l) return { ok: false, error: 'Link not found.' };
      if (l.status !== 'active') return { ok: false, error: `This link is ${l.status}.` };
      const row = rowMap.get(l.invoiceId);
      if (!row) return { ok: false, error: 'Invoice not found.' };
      const amount = round2(Math.min(l.amount, row.totals.balance));
      if (!(amount > 0)) return { ok: false, error: 'The invoice is already paid.' };
      const payment: Payment = {
        id: uid('pay'),
        invoiceId: row.invoice.id,
        amount,
        method: 'online',
        reference: `pay_${Math.random().toString(36).slice(2, 12)}`,
        date: TODAY,
        time: nowHHMM(),
        receivedBy: `${billingSettings.paymentGateway} (payment link)`,
        receivedById: 'gateway',
        kind: 'payment',
        note: `Paid by patient via link (UPI)`,
        receiptNo: nextNumber(billingSettings.receiptPrefix, payments.map((p) => p.receiptNo)),
      };
      setPayments((prev) => [payment, ...prev]);
      setLinks((prev) => prev.map((x) => (x.id === linkId ? { ...x, status: 'paid', paidAt: stamp(), paymentId: payment.id } : x)));
      setInvoices((prev) =>
        prev.map((i) => (i.id === row.invoice.id ? { ...i, history: [...i.history, { at: stamp(), by: billingSettings.paymentGateway, label: `${money(amount)} paid online via payment link · ${payment.receiptNo}` }] } : i))
      );
      logAudit(`${row.invoice.patientName} paid ${money(amount)} online for ${row.invoice.number}`, 'Billing');
      sendToPatient({
        patientId: row.invoice.patientId,
        templateKey: 'payment_receipt',
        channel: l.channel,
        invoiceId: row.invoice.id,
        vars: { invoiceNo: row.invoice.number, amount: money(amount), receiptNo: payment.receiptNo },
        silent: true,
      });
      pushToast({ title: `${money(amount)} received online`, description: `${row.invoice.patientName} paid ${row.invoice.number} by payment link. Receipt sent.`, variant: 'success' });
      return { ok: true };
    },
    [billingSettings.paymentGateway, billingSettings.receiptPrefix, logAudit, money, paymentLinks, payments, pushToast, rowMap, sendToPatient]
  );


  const payInApp = useCallback(
    (invoiceId: string, method: 'upi' | 'card', payer: string): Result & { payment?: Payment } => {
      const row = rowMap.get(invoiceId);
      if (!row) return { ok: false, error: 'Bill not found.' };
      if (row.invoice.lifecycle !== 'issued') return { ok: false, error: 'This bill can’t be paid in the app.' };
      const amount = round2(row.totals.balance);
      if (!(amount > 0)) return { ok: false, error: 'This bill is already paid.' };
      const payment: Payment = {
        id: uid('pay'),
        invoiceId,
        amount,
        method: 'online',
        reference: `pay_${Math.random().toString(36).slice(2, 12)}`,
        date: TODAY,
        time: nowHHMM(),
        receivedBy: `${billingSettings.paymentGateway} (patient app)`,
        receivedById: 'gateway',
        kind: 'payment',
        note: `Paid in the patient app by ${method === 'upi' ? 'UPI' : 'card'}${payer !== row.invoice.patientName ? ` (by ${payer})` : ''}`,
        receiptNo: nextNumber(billingSettings.receiptPrefix, payments.map((p) => p.receiptNo)),
      };
      setPayments((prev) => [payment, ...prev]);
      setLinks((prev) => prev.map((x) => (x.invoiceId === invoiceId && x.status === 'active' ? { ...x, status: 'paid', paidAt: stamp(), paymentId: payment.id } : x)));
      setInvoices((prev) =>
        prev.map((i) => (i.id === invoiceId ? { ...i, history: [...i.history, { at: stamp(), by: payer, label: `${money(amount)} paid in the patient app (${method === 'upi' ? 'UPI' : 'card'}) · ${payment.receiptNo}` }] } : i))
      );
      pushToast({ title: `${money(amount)} paid in the patient app`, description: `${row.invoice.patientName} · ${row.invoice.number} · ${payment.receiptNo}`, variant: 'success' });
      return { ok: true, payment };
    },
    [billingSettings.paymentGateway, billingSettings.receiptPrefix, money, payments, pushToast, rowMap]
  );

  const value: BillingContextValue = {
    billingSettings,
    services,
    invoices,
    payments,
    closings,
    rows,
    rowById,
    rowsForPatient,
    rowForAppointment,
    unbilledAppointments,
    patientBalance,
    suggestLinesForAppointment,
    daySummary,
    money,
    createInvoice,
    updateInvoice,
    issueInvoice,
    deleteDraft,
    voidInvoice,
    recordPayment,
    refundPayment,
    closeDay,
    reopenDay,
    upsertService,
    updateBillingSettings,
    paymentLinks,
    linksForInvoice,
    sendPaymentLink,
    cancelPaymentLink,
    simulateLinkPayment,
    payInApp,
  };

  return <BillingContext.Provider value={value}>{children}</BillingContext.Provider>;
}

export function useBilling(): BillingContextValue {
  const ctx = useContext(BillingContext);
  if (!ctx) throw new Error('useBilling must be used within BillingProvider');
  return ctx;
}
