/* ------------------------------------------------------------------ */
/* Billing & payments                                                  */
/* ------------------------------------------------------------------ */

export type ServiceCategory = 'consultation' | 'procedure' | 'lab' | 'imaging' | 'vaccination' | 'medicine' | 'other';

/** A priced item in the clinic's price list. */
export interface BillingService {
  id: string;
  name: string;
  category: ServiceCategory;
  price: number;
  /** Tax percentage applied to this item (0 for exempt medical services). */
  taxRate: number;
  /** SAC (services) or HSN (goods) code shown on the GST invoice. */
  code?: string;
  isActive: boolean;
}

export interface InvoiceLine {
  id: string;
  serviceId?: string;
  description: string;
  category: ServiceCategory;
  code?: string;
  qty: number;
  unitPrice: number;
  taxRate: number;
}

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'online' | 'insurance';

export interface Payment {
  id: string;
  invoiceId: string;
  /** Positive for a payment, negative for a refund. */
  amount: number;
  method: PaymentMethod;
  /** UPI UTR / card last 4 / transaction id / claim number. */
  reference?: string;
  /** Cash handed over by the patient (cash payments only). */
  tendered?: number;
  date: string;
  time: string;
  receivedBy: string;
  receivedById: string;
  kind: 'payment' | 'refund';
  /** Refund reason, or a note on the payment. */
  note?: string;
  /** Sequential receipt number, e.g. RCT-00042. */
  receiptNo: string;
}

/** Stored lifecycle; the displayed status is derived from payments. */
export type InvoiceLifecycle = 'draft' | 'issued' | 'void';

export type InvoiceStatus = 'draft' | 'unpaid' | 'partially_paid' | 'paid' | 'overdue' | 'refunded' | 'void';

export interface InvoiceInsurance {
  payer: string;
  policyNo: string;
  /** Amount the insurer is expected to cover. */
  coverAmount: number;
}

export interface Invoice {
  id: string;
  number: string;
  patientId: string;
  patientName: string;
  doctorId?: string;
  doctorName?: string;
  appointmentId?: string;
  lines: InvoiceLine[];
  discountType: 'amount' | 'percent';
  discountValue: number;
  discountReason?: string;
  insurance?: InvoiceInsurance;
  notes?: string;
  lifecycle: InvoiceLifecycle;
  /** Date the invoice was created (YYYY-MM-DD). */
  date: string;
  issuedAt?: string;
  dueDate: string;
  createdBy: string;
  voidReason?: string;
  voidedBy?: string;
  history: { at: string; by: string; label: string }[];
}

export interface InvoiceTotals {
  subtotal: number;
  discount: number;
  /** Total GST; for an intra-state supply it splits equally into CGST + SGST. */
  tax: number;
  cgst: number;
  sgst: number;
  /** Rounding to the nearest rupee (−0.49 … +0.50). */
  roundOff: number;
  total: number;
  paid: number;
  refunded: number;
  /** paid − refunded */
  netPaid: number;
  balance: number;
}

export interface DayClosing {
  id: string;
  date: string;
  closedAt: string;
  closedBy: string;
  expectedCash: number;
  countedCash: number;
  variance: number;
  totals: Record<PaymentMethod, number>;
  refunds: number;
  note?: string;
}

export interface BillingSettings {
  currency: string;
  currencySymbol: string;
  invoicePrefix: string;
  receiptPrefix: string;
  /** Days until an issued invoice is overdue. 0 = due on receipt. */
  paymentTermsDays: number;
  enabledMethods: PaymentMethod[];
  /** Discounts above this percentage need an admin. */
  maxStaffDiscountPercent: number;
  invoiceFooter: string;
  taxLabel: string;
  /** Clinic GSTIN (15 characters). */
  taxId: string;
  /** Clinic PAN, printed on invoices. */
  pan: string;
  /** State of supply for GST (place of supply). */
  stateName: string;
  stateCode: string;
  /** Clinic UPI ID (VPA) shown on the payment QR. */
  upiVpa: string;
  /** Hours a payment link stays valid. */
  paymentLinkExpiryHours: number;
  /** Gateway shown on payment links (demo). */
  paymentGateway: string;
  /** Round invoice totals to the nearest rupee. */
  roundToRupee: boolean;
}

export interface PaymentLink {
  id: string;
  invoiceId: string;
  amount: number;
  /** Short public URL sent to the patient (demo). */
  url: string;
  channel: 'whatsapp' | 'sms';
  status: 'active' | 'paid' | 'expired' | 'cancelled';
  createdAt: string;
  createdBy: string;
  /** Epoch ms after which the link no longer works. */
  expiresAt: number;
  paidAt?: string;
  paymentId?: string;
  /** Outbound message that carried the link. */
  messageId?: string;
}
