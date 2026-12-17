/**
 * Synthetic billing history for the demo clinic: a price list, invoices for
 * past completed visits, and their payments. Deterministic, no real data.
 */
import type { BillingService, BillingSettings, DayClosing, Invoice, Payment, PaymentMethod } from '@/types/billing';
import { INITIAL_APPOINTMENT_TYPES, INITIAL_APPOINTMENTS, INITIAL_DOCTORS, INITIAL_STAFF, TODAY } from '@/lib/seed';
import { addDaysISO, minutesToTime, timeToMinutes } from '@/lib/dates';
import { computeTotals, round2 } from '@/lib/billing';

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261216);
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];

/** Indian financial year (April–March), e.g. "26-27". */
function financialYear(date: string): string {
  const y = Number(date.slice(0, 4));
  const start = Number(date.slice(5, 7)) >= 4 ? y : y - 1;
  return `${String(start).slice(2)}-${String(start + 1).slice(2)}`;
}

export const INITIAL_BILLING_SETTINGS: BillingSettings = {
  currency: 'INR',
  currencySymbol: '₹',
  invoicePrefix: `INV/${financialYear(TODAY)}/`,
  receiptPrefix: 'RCT/',
  paymentTermsDays: 7,
  enabledMethods: ['cash', 'upi', 'card', 'bank_transfer', 'online', 'insurance'],
  maxStaffDiscountPercent: 20,
  invoiceFooter: 'Healthcare services by a clinical establishment are exempt from GST. This is a computer-generated invoice.',
  taxLabel: 'GST',
  // Synthetic identifiers in the valid format — not a real registration.
  taxId: '29AACCS1234K1Z6',
  pan: 'AACCS1234K',
  stateName: 'Karnataka',
  stateCode: '29',
  upiVpa: 'kavericlinic@upi',
  paymentLinkExpiryHours: 24,
  paymentGateway: 'Razorpay',
  roundToRupee: true,
};

const typeFee = (name: string) => INITIAL_APPOINTMENT_TYPES.find((t) => t.name === name)?.fee ?? 0;

/** SAC 999312 = medical services by clinics; HSN 3004 = medicaments. Clinical services are GST-exempt. */
export const INITIAL_SERVICES: BillingService[] = [
  { id: 'svc-consult', name: 'Consultation', category: 'consultation', price: typeFee('Consultation'), taxRate: 0, code: '999312', isActive: true },
  { id: 'svc-followup', name: 'Follow-up', category: 'consultation', price: typeFee('Follow-up'), taxRate: 0, code: '999312', isActive: true },
  { id: 'svc-procedure', name: 'Procedure', category: 'procedure', price: typeFee('Procedure'), taxRate: 0, code: '999312', isActive: true },
  { id: 'svc-vaccination', name: 'Vaccination', category: 'vaccination', price: typeFee('Vaccination'), taxRate: 0, code: '999312', isActive: true },
  { id: 'svc-ecg', name: 'ECG (12-lead)', category: 'procedure', price: 300, taxRate: 0, code: '999316', isActive: true },
  { id: 'svc-dressing', name: 'Wound dressing', category: 'procedure', price: 250, taxRate: 0, code: '999312', isActive: true },
  { id: 'svc-nebul', name: 'Nebulisation', category: 'procedure', price: 200, taxRate: 0, code: '999312', isActive: true },
  { id: 'svc-cbc', name: 'Complete blood count (CBC)', category: 'lab', price: 350, taxRate: 0, code: '999316', isActive: true },
  { id: 'svc-hba1c', name: 'HbA1c', category: 'lab', price: 550, taxRate: 0, code: '999316', isActive: true },
  { id: 'svc-hba1c-renal', name: 'HbA1c & Renal Function Panel', category: 'lab', price: 1100, taxRate: 0, code: '999316', isActive: true },
  { id: 'svc-lipid', name: 'Lipid profile', category: 'lab', price: 600, taxRate: 0, code: '999316', isActive: true },
  { id: 'svc-tsh', name: 'TSH & Free T4 Lab', category: 'lab', price: 650, taxRate: 0, code: '999316', isActive: true },
  { id: 'svc-urine', name: 'Urine routine', category: 'lab', price: 200, taxRate: 0, code: '999316', isActive: true },
  { id: 'svc-fbs', name: 'Fasting blood sugar', category: 'lab', price: 120, taxRate: 0, code: '999316', isActive: true },
  { id: 'svc-dengue', name: 'Dengue NS1 antigen', category: 'lab', price: 700, taxRate: 0, code: '999316', isActive: true },
  { id: 'svc-holter', name: '48h Holter Monitor Summary', category: 'procedure', price: 2500, taxRate: 0, code: '999316', isActive: true },
  { id: 'svc-xray', name: 'Chest X-ray (PA view)', category: 'imaging', price: 500, taxRate: 0, code: '999316', isActive: true },
  { id: 'svc-flu', name: 'Influenza vaccine (dose)', category: 'vaccination', price: 1800, taxRate: 0, code: '999312', isActive: true },
  { id: 'svc-med-otc', name: 'Dispensed medicines', category: 'medicine', price: 120, taxRate: 12, code: '3004', isActive: true },
  { id: 'svc-consumables', name: 'Medical consumables', category: 'medicine', price: 80, taxRate: 12, code: '9018', isActive: true },
  { id: 'svc-cert', name: 'Medical fitness certificate', category: 'other', price: 200, taxRate: 18, code: '999312', isActive: true },
  { id: 'svc-records', name: 'Records copy fee', category: 'other', price: 100, taxRate: 18, code: '998599', isActive: true },
];

const EXTRAS = ['svc-ecg', 'svc-cbc', 'svc-urine', 'svc-lipid', 'svc-hba1c', 'svc-fbs', 'svc-dressing', 'svc-nebul', 'svc-xray', 'svc-med-otc', 'svc-med-otc', 'svc-consumables', 'svc-cert'];
const PAYERS = ['Suraksha Health TPA', 'Navjeevan General Insurance', 'Arogya Cover TPA', 'CGHS (Central Govt. Health Scheme)'];

const cashiers = INITIAL_STAFF.filter((s) => s.role === 'receptionist' || s.role === 'admin');

function buildHistory(): { invoices: Invoice[]; payments: Payment[] } {
  const invoices: Invoice[] = [];
  const payments: Payment[] = [];
  let invNo = 0;
  let rctNo = 0;

  const completed = INITIAL_APPOINTMENTS.filter((a) => a.status === 'completed' && a.date < TODAY).sort((a, b) =>
    a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date)
  );

  for (const apt of completed) {
    // ~6% of older visits were never billed (shows up in "Ready to bill")
    if (rand() < 0.04) continue;
    const doctor = INITIAL_DOCTORS.find((d) => d.id === apt.doctorId);
    const fee = apt.type === 'Consultation' && doctor ? doctor.consultationFee : typeFee(apt.type);
    const lines: Invoice['lines'] = [
      {
        id: `line-${apt.id}-1`,
        serviceId: INITIAL_SERVICES.find((s) => s.name === apt.type)?.id,
        description: `${apt.type} — ${apt.doctorName}`,
        category: apt.type === 'Procedure' ? 'procedure' : apt.type === 'Vaccination' ? 'vaccination' : 'consultation',
        code: INITIAL_SERVICES.find((s) => s.name === apt.type)?.code,
        qty: 1,
        unitPrice: fee,
        taxRate: 0,
      },
    ];
    if (rand() < 0.35) {
      const wanted = pick(EXTRAS);
      const svc = INITIAL_SERVICES.find((s) => s.id === wanted)!;
      const qty = svc.category === 'medicine' ? 1 + Math.floor(rand() * 3) : 1;
      lines.push({ id: `line-${apt.id}-2`, serviceId: svc.id, description: svc.name, category: svc.category, code: svc.code, qty, unitPrice: svc.price, taxRate: svc.taxRate });
    }
    const discounted = rand() < 0.08;
    const insured = rand() < 0.12;
    const cashier = pick(cashiers);
    const issuedTime = minutesToTime(timeToMinutes(apt.startTime) + apt.durationMin + 5);
    invNo += 1;
    const invoice: Invoice = {
      id: `inv-${apt.id}`,
      number: `${INITIAL_BILLING_SETTINGS.invoicePrefix}${String(invNo).padStart(5, '0')}`,
      patientId: apt.patientId,
      patientName: apt.patientName,
      doctorId: apt.doctorId,
      doctorName: apt.doctorName,
      appointmentId: apt.id,
      lines,
      discountType: 'percent',
      discountValue: discounted ? pick([10, 15]) : 0,
      discountReason: discounted ? pick(['Senior citizen', 'Staff family', 'Repeat visit courtesy', 'Doctor’s discretion']) : undefined,
      insurance: insured ? { payer: pick(PAYERS), policyNo: `POL/${100000 + Math.floor(rand() * 899999)}`, coverAmount: 0 } : undefined,
      lifecycle: 'issued',
      date: apt.date,
      issuedAt: `${apt.date} ${issuedTime}`,
      dueDate: addDaysISO(apt.date, INITIAL_BILLING_SETTINGS.paymentTermsDays),
      createdBy: cashier.fullName,
      history: [{ at: `${apt.date} ${issuedTime}`, by: cashier.fullName, label: 'Invoice issued' }],
    };
    const totals = computeTotals(invoice, [], INITIAL_BILLING_SETTINGS.roundToRupee);
    if (invoice.insurance) invoice.insurance.coverAmount = Math.round(totals.total * 0.7);

    const pay = (amount: number, method: PaymentMethod, date: string, kind: Payment['kind'] = 'payment', note?: string) => {
      rctNo += 1;
      payments.push({
        id: `pay-${apt.id}-${rctNo}`,
        invoiceId: invoice.id,
        amount: kind === 'refund' ? -amount : amount,
        method,
        reference:
          method === 'card'
            ? String(1000 + Math.floor(rand() * 8999))
            : method === 'upi' || method === 'bank_transfer'
              ? String(Math.floor(rand() * 9e11 + 1e11))
              : method === 'insurance'
                ? `CL-${Math.floor(rand() * 900000 + 100000)}`
                : method === 'online'
                  ? `pay_${Math.floor(rand() * 36 ** 8).toString(36)}`
                  : undefined,
        date,
        time: issuedTime,
        receivedBy: cashier.fullName,
        receivedById: cashier.id,
        kind,
        note,
        receiptNo: `${INITIAL_BILLING_SETTINGS.receiptPrefix}${String(rctNo).padStart(5, '0')}`,
      });
    };

    const roll = rand();
    const ageDays = Math.round((Date.parse(TODAY) - Date.parse(apt.date)) / 86_400_000);
    if (roll < 0.015) {
      invoice.lifecycle = 'void';
      invoice.voidReason = 'Duplicate invoice';
      invoice.voidedBy = cashier.fullName;
      invoice.history.push({ at: `${apt.date} ${issuedTime}`, by: cashier.fullName, label: 'Voided — Duplicate invoice' });
    } else if (roll < 0.06 && ageDays < 30) {
      // still unpaid (some overdue)
    } else if (roll < 0.11) {
      pay(Math.round(totals.total / 2), pick(['cash', 'upi'] as const), apt.date);
    } else {
      const patientShare = invoice.insurance ? round2(totals.total - invoice.insurance.coverAmount) : totals.total;
      const method: PaymentMethod = pick(['upi', 'upi', 'upi', 'upi', 'cash', 'cash', 'cash', 'card', 'card', 'online', 'bank_transfer']);
      if (patientShare > 0) pay(patientShare, method, apt.date);
      // TPA settlements arrive a few days later; recent claims are still pending
      if (invoice.insurance && ageDays > 3) pay(invoice.insurance.coverAmount, 'insurance', addDaysISO(apt.date, Math.min(ageDays - 1, 3 + Math.floor(rand() * 5))));
      if (roll > 0.985) {
        pay(patientShare, method, apt.date, 'refund', 'Visit cancelled by doctor — full refund');
        invoice.history.push({ at: `${apt.date} ${issuedTime}`, by: 'Admin', label: 'Refunded' });
      }
    }
    invoices.push(invoice);
  }
  return { invoices: invoices.reverse(), payments: payments.reverse() };
}

const history = buildHistory();
export const INITIAL_INVOICES: Invoice[] = history.invoices;
export const INITIAL_PAYMENTS: Payment[] = history.payments;

/** Past days were counted and closed at the end of each day. */
function buildClosings(): DayClosing[] {
  const byDay = new Map<string, Payment[]>();
  for (const p of INITIAL_PAYMENTS) {
    if (p.date >= TODAY) continue;
    const list = byDay.get(p.date);
    if (list) list.push(p);
    else byDay.set(p.date, [p]);
  }
  return [...byDay.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, list], i) => {
      const totals: Record<PaymentMethod, number> = { cash: 0, upi: 0, card: 0, bank_transfer: 0, online: 0, insurance: 0 };
      let refunds = 0;
      let expectedCash = 0;
      for (const p of list) {
        if (p.kind === 'payment') totals[p.method] = round2(totals[p.method] + p.amount);
        else refunds = round2(refunds - p.amount);
        if (p.method === 'cash') expectedCash = round2(expectedCash + p.amount);
      }
      const variance = i % 9 === 4 ? -50 : 0;
      return {
        id: `close-${date}`,
        date,
        closedAt: '19:05',
        closedBy: cashiers[i % cashiers.length].fullName,
        expectedCash,
        countedCash: round2(expectedCash + variance),
        variance,
        totals,
        refunds,
        note: variance ? 'Short by ₹50 — change given twice, noted with the patient.' : undefined,
      };
    });
}

export const INITIAL_CLOSINGS: DayClosing[] = buildClosings();
