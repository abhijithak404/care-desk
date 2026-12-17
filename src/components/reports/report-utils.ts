import { CheckCircle2, Eye, Hourglass, LucideIcon } from 'lucide-react';
import type { ClinicReport, StaffUser, TestOrder } from '@/types/clinic';
import { diffDaysISO } from '@/lib/dates';

export const REPORT_TYPES: ClinicReport['type'][] = ['Lab', 'Imaging', 'ECG', 'Discharge summary', 'Prescription', 'Other'];

export const REPORT_STATUS_META: Record<
  ClinicReport['status'],
  { label: string; tone: 'amber' | 'sky' | 'emerald'; icon: LucideIcon }
> = {
  uploaded: { label: 'Awaiting review', tone: 'amber', icon: Hourglass },
  reviewed: { label: 'Reviewed', tone: 'sky', icon: Eye },
  shared: { label: 'Shared', tone: 'emerald', icon: CheckCircle2 },
};

export const OVERDUE_AFTER_DAYS = 3;
export const MAX_REPORT_BYTES = 10 * 1024 * 1024;
export const REPORT_ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';

export function orderAgeDays(order: TestOrder, today: string): number {
  return diffDaysISO(today, order.orderedDate);
}

export function isOverdue(order: TestOrder, today: string): boolean {
  return order.status === 'ordered' && orderAgeDays(order, today) > OVERDUE_AFTER_DAYS;
}

/** True when the report belongs to the signed-in doctor (ordered by them). */
export function isDoctorsReport(report: ClinicReport, orders: TestOrder[], user: StaffUser | null): boolean {
  if (!user) return false;
  const order = report.testOrderId ? orders.find((o) => o.id === report.testOrderId) : undefined;
  if (order) return order.doctorId === user.doctorId || order.orderedBy === user.fullName;
  return report.orderedBy === user.fullName;
}

export function isDoctorsOrder(order: TestOrder, user: StaffUser | null): boolean {
  return Boolean(user) && (order.doctorId === user?.doctorId || order.orderedBy === user?.fullName);
}

export function guessReportType(testName: string): ClinicReport['type'] {
  const t = testName.toLowerCase();
  if (/x-ray|xray|ultrasound|ct |mri|scan|imaging/.test(t)) return 'Imaging';
  if (/ecg|ekg|holter/.test(t)) return 'ECG';
  return 'Lab';
}

export function formatKb(sizeKb: number): string {
  if (sizeKb >= 1024) return `${(sizeKb / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(sizeKb))} KB`;
}
