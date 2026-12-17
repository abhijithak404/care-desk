import type { Appointment, AppointmentTypeConfig, Doctor, TestOrder } from '@/types/clinic';
import type {
  BillingService,
  Invoice,
  InvoiceLine,
  InvoiceStatus,
  InvoiceTotals,
  Payment,
  PaymentMethod,
  ServiceCategory,
} from '@/types/billing';

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** ₹1,23,456.00 — Indian digit grouping. */
export function formatMoney(amount: number, symbol = '₹'): string {
  const sign = amount < 0 ? '−' : '';
  return `${sign}${symbol}${Math.abs(amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Compact money for tiles/charts: ₹12.5K, ₹3.2L, ₹1.1Cr */
export function formatMoneyShort(amount: number, symbol = '₹'): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '−' : '';
  const fmt = (v: number) => (v >= 100 ? v.toFixed(0) : v.toFixed(1).replace(/\.0$/, ''));
  if (abs >= 1e7) return `${sign}${symbol}${fmt(abs / 1e7)}Cr`;
  if (abs >= 1e5) return `${sign}${symbol}${fmt(abs / 1e5)}L`;
  if (abs >= 1e3) return `${sign}${symbol}${fmt(abs / 1e3)}K`;
  return formatMoney(amount, symbol).replace(/\.00$/, '');
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
function twoDigits(n: number): string {
  return n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
}
function threeDigits(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} Hundred` : '', r ? twoDigits(r) : ''].filter(Boolean).join(' ');
}
/** "Rupees One Lakh Twenty Thousand Five Hundred and Paise Fifty Only" (Indian numbering). */
export function amountInWords(amount: number): string {
  const rupees = Math.floor(Math.abs(amount));
  const paise = Math.round((Math.abs(amount) - rupees) * 100);
  const parts: string[] = [];
  let n = rupees;
  const crore = Math.floor(n / 1e7);
  n %= 1e7;
  const lakh = Math.floor(n / 1e5);
  n %= 1e5;
  const thousand = Math.floor(n / 1e3);
  n %= 1e3;
  if (crore) parts.push(`${crore >= 100 ? threeDigits(crore) : twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (n) parts.push(threeDigits(n));
  const words = parts.join(' ') || 'Zero';
  return `Rupees ${words}${paise ? ` and Paise ${twoDigits(paise)}` : ''} Only`;
}

export function lineAmount(line: Pick<InvoiceLine, 'qty' | 'unitPrice'>): number {
  return round2(line.qty * line.unitPrice);
}

export function computeTotals(
  invoice: Pick<Invoice, 'lines' | 'discountType' | 'discountValue'>,
  payments: Payment[],
  roundToRupee = true
): InvoiceTotals {
  const subtotal = round2(invoice.lines.reduce((s, l) => s + lineAmount(l), 0));
  const rawDiscount =
    invoice.discountType === 'percent'
      ? (subtotal * Math.min(100, Math.max(0, invoice.discountValue))) / 100
      : Math.min(subtotal, Math.max(0, invoice.discountValue));
  const discount = round2(rawDiscount);
  const factor = subtotal > 0 ? (subtotal - discount) / subtotal : 0;
  const tax = round2(invoice.lines.reduce((s, l) => s + (lineAmount(l) * l.taxRate) / 100, 0) * factor);
  const cgst = round2(tax / 2);
  const sgst = round2(tax - cgst);
  const exact = round2(subtotal - discount + tax);
  const total = roundToRupee ? Math.round(exact) : exact;
  const roundOff = round2(total - exact);
  const paid = round2(payments.filter((p) => p.kind === 'payment').reduce((s, p) => s + p.amount, 0));
  const refunded = round2(-payments.filter((p) => p.kind === 'refund').reduce((s, p) => s + p.amount, 0));
  const netPaid = round2(paid - refunded);
  return { subtotal, discount, tax, cgst, sgst, roundOff, total, paid, refunded, netPaid, balance: round2(Math.max(0, total - netPaid)) };
}

export function invoiceStatus(invoice: Invoice, totals: InvoiceTotals, today: string): InvoiceStatus {
  if (invoice.lifecycle === 'void') return 'void';
  if (invoice.lifecycle === 'draft') return 'draft';
  if (totals.refunded > 0 && totals.netPaid <= 0.004) return 'refunded';
  if (totals.balance <= 0.004) return 'paid';
  if (totals.netPaid > 0) return 'partially_paid';
  return invoice.dueDate < today ? 'overdue' : 'unpaid';
}

export const INVOICE_STATUS_META: Record<InvoiceStatus, { label: string; className: string }> = {
  draft: { label: 'Draft', className: 'bg-[var(--bg-muted)] text-[var(--text-secondary)] ring-[var(--border-subtle)]' },
  unpaid: { label: 'Unpaid', className: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30' },
  partially_paid: { label: 'Part paid', className: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30' },
  paid: { label: 'Paid', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30' },
  overdue: { label: 'Overdue', className: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30' },
  refunded: { label: 'Refunded', className: 'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/30' },
  void: { label: 'Void', className: 'bg-[var(--bg-muted)] text-[var(--text-muted)] ring-[var(--border-subtle)] line-through' },
};

export const PAYMENT_METHOD_META: Record<PaymentMethod, { label: string; needsReference: boolean; referenceLabel: string }> = {
  cash: { label: 'Cash', needsReference: false, referenceLabel: 'Note' },
  upi: { label: 'UPI', needsReference: true, referenceLabel: 'UPI reference (UTR)' },
  card: { label: 'Card', needsReference: true, referenceLabel: 'Card last 4 digits' },
  bank_transfer: { label: 'Bank transfer (NEFT/IMPS)', needsReference: true, referenceLabel: 'UTR / transfer reference' },
  online: { label: 'Payment link', needsReference: true, referenceLabel: 'Transaction ID' },
  insurance: { label: 'Insurance / TPA', needsReference: true, referenceLabel: 'Claim / pre-auth number' },
};

export const ALL_PAYMENT_METHODS: PaymentMethod[] = ['cash', 'upi', 'card', 'bank_transfer', 'online', 'insurance'];

export const SERVICE_CATEGORY_META: Record<ServiceCategory, { label: string }> = {
  consultation: { label: 'Consultation' },
  procedure: { label: 'Procedure' },
  lab: { label: 'Lab test' },
  imaging: { label: 'Imaging' },
  vaccination: { label: 'Vaccination' },
  medicine: { label: 'Medicine' },
  other: { label: 'Other' },
};

export const lineId = () => `line-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Best match in the price list for a free-text test name. */
export function matchService(services: BillingService[], name: string): BillingService | undefined {
  const n = name.toLowerCase();
  return (
    services.find((s) => s.isActive && s.name.toLowerCase() === n) ??
    services.find((s) => s.isActive && (s.category === 'lab' || s.category === 'imaging') && (n.includes(s.name.toLowerCase()) || s.name.toLowerCase().includes(n)))
  );
}

/**
 * Suggested invoice lines for a visit: the visit fee (doctor's consultation fee
 * for new consultations, otherwise the appointment type's fee) plus any tests
 * the doctor ordered for this patient on the visit date.
 */
export function linesForAppointment(
  apt: Appointment,
  opts: { doctor?: Doctor; types: AppointmentTypeConfig[]; services: BillingService[]; testOrders: TestOrder[] }
): InvoiceLine[] {
  const type = opts.types.find((t) => t.name === apt.type);
  const fee = apt.type === 'Consultation' && opts.doctor ? opts.doctor.consultationFee : (type?.fee ?? opts.doctor?.consultationFee ?? 0);
  const visitService = opts.services.find((s) => s.isActive && s.category !== 'lab' && s.name.toLowerCase() === apt.type.toLowerCase());
  const lines: InvoiceLine[] = [
    {
      id: lineId(),
      serviceId: visitService?.id,
      description: `${apt.type}${apt.doctorName ? ` — ${apt.doctorName}` : ''}`,
      category: apt.type === 'Procedure' ? 'procedure' : apt.type === 'Vaccination' ? 'vaccination' : 'consultation',
      code: visitService?.code,
      qty: 1,
      unitPrice: fee,
      taxRate: 0,
    },
  ];
  for (const order of opts.testOrders) {
    if (order.patientId !== apt.patientId || order.orderedDate !== apt.date || order.doctorId !== apt.doctorId) continue;
    const svc = matchService(opts.services, order.testName);
    lines.push({
      id: lineId(),
      serviceId: svc?.id,
      description: order.testName,
      category: svc?.category ?? 'lab',
      code: svc?.code,
      qty: 1,
      unitPrice: svc?.price ?? 0,
      taxRate: svc?.taxRate ?? 0,
    });
  }
  return lines;
}

export function paymentsFor(invoiceId: string, payments: Payment[]): Payment[] {
  return payments.filter((p) => p.invoiceId === invoiceId);
}

export function nextNumber(prefix: string, existing: string[], pad = 5): string {
  const max = existing.reduce((m, n) => {
    const v = Number(n.replace(/\D/g, '').slice(-pad));
    return Number.isFinite(v) && v > m ? v : m;
  }, 0);
  return `${prefix}${String(max + 1).padStart(pad, '0')}`;
}
