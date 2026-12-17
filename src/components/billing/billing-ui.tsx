'use client';

import React from 'react';
import { Banknote, CreditCard, Landmark, Link2, QrCode, ShieldCheck, Smartphone, type LucideIcon } from 'lucide-react';
import { cx } from '@/components/ui/primitives';
import { INVOICE_STATUS_META, PAYMENT_METHOD_META } from '@/lib/billing';
import { addDaysISO } from '@/lib/dates';
import type { InvoiceStatus, Payment, PaymentMethod } from '@/types/billing';

export function InvoiceStatusPill({ status, className }: { status: InvoiceStatus; className?: string }) {
  const meta = INVOICE_STATUS_META[status];
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ring-1 ring-inset',
        meta.className,
        className
      )}
    >
      {meta.label}
    </span>
  );
}

export const METHOD_ICON: Record<PaymentMethod, LucideIcon> = {
  cash: Banknote,
  upi: QrCode,
  card: CreditCard,
  bank_transfer: Landmark,
  online: Smartphone,
  insurance: ShieldCheck,
};

export function MethodLabel({ method, className }: { method: PaymentMethod; className?: string }) {
  const Icon = METHOD_ICON[method];
  return (
    <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap', className)}>
      <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
      {PAYMENT_METHOD_META[method].label}
    </span>
  );
}

export type RangePreset = 'today' | '7d' | '30d' | 'all';

export const RANGE_OPTIONS: { value: RangePreset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: 'all', label: 'All' },
];

/** Earliest date (inclusive) for a preset, or '' for no limit. */
export function rangeStart(preset: RangePreset, today: string): string {
  if (preset === 'today') return today;
  if (preset === '7d') return addDaysISO(today, -6);
  if (preset === '30d') return addDaysISO(today, -29);
  return '';
}

/** Parses a money input; empty or invalid → NaN. */
export function parseAmount(value: string): number {
  if (!value.trim()) return NaN;
  const n = Number(value.replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : NaN;
}

/** "2026-12-16 14:05" → { date, time } */
export function splitStamp(stamp: string): { date: string; time?: string } {
  const [date, time] = stamp.split(' ');
  return { date, time };
}

export function ChipGroup<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode; count?: number }[];
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={cx('chip gap-1.5', on && 'chip-on')}
          >
            {o.label}
            {o.count !== undefined && <span className="text-[10px] tabular-nums opacity-80">{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** "Showing x of y" + Show more button. */
export function ShowMore({ shown, total, onMore, noun }: { shown: number; total: number; onMore: () => void; noun: string }) {
  if (total === 0) return null;
  return (
    <div className="mt-4 flex flex-col items-center gap-2 text-xs text-[var(--text-secondary)]">
      <span aria-live="polite">
        Showing {Math.min(shown, total)} of {total} {noun}
      </span>
      {shown < total && (
        <button type="button" className="btn-secondary h-9 px-4 text-xs" onClick={onMore}>
          Show {Math.min(50, total - shown)} more
        </button>
      )}
    </div>
  );
}

/** Online payments the patient made through a payment link (recorded by the gateway). */
export function isLinkPayment(p: Pick<Payment, 'receivedBy' | 'receivedById' | 'method'>): boolean {
  return p.method === 'online' && (p.receivedById === 'gateway' || /payment link/i.test(p.receivedBy));
}

export function LinkPaymentTag({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-1.5 py-px text-[10px] font-semibold whitespace-nowrap text-sky-700 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300',
        className
      )}
    >
      <Link2 className="h-3 w-3" aria-hidden="true" />
      Payment link
    </span>
  );
}
