'use client';

import React from 'react';
import { ArrowDownRight, ArrowUpRight, CalendarSearch, LucideIcon, Minus } from 'lucide-react';
import type {
  Appointment,
  AppointmentTypeConfig,
  ClinicHoliday,
  ClinicSettings,
  ConsultationRecord,
  Conversation,
  Doctor,
  Patient,
} from '@/types/clinic';
import { Card, EmptyState, cx } from '@/components/ui/primitives';
import { Sparkline, type DataTableSpec } from './charts';
import type { DateRange } from './metrics';

export type AnalyticsScope = 'full' | 'operational' | 'own';

export type TabKey = 'overview' | 'attendance' | 'wait' | 'utilization' | 'patients' | 'mobile' | 'revenue';

export interface AnalyticsCtx {
  scope: AnalyticsScope;
  today: string;
  range: DateRange;
  prev: DateRange;
  rangeLabel: string;
  prevLabel: string;
  /** Range lies entirely after today (forward bookings). */
  forward: boolean;
  doctorId: string | null;
  /** Doctors in the current filter, in stable directory order. */
  doctors: Doctor[];
  /** Every doctor with analytics data (stable order → colour follows the entity). */
  allDoctors: Doctor[];
  /** Every appointment, unfiltered (capacity look-ahead, no-show history). */
  appointments: Appointment[];
  /** In range + doctor filter. */
  cur: Appointment[];
  /** Previous equal period + doctor filter. */
  prevApts: Appointment[];
  patients: Patient[];
  consultations: ConsultationRecord[];
  appointmentTypes: AppointmentTypeConfig[];
  holidays: ClinicHoliday[];
  settings: ClinicSettings;
  conversations: Conversation[];
}

export interface TabData {
  tables: DataTableSpec[];
}

/* ------------------------------------------------------------------ */
/* KPI tile with period comparison                                     */
/* ------------------------------------------------------------------ */

export interface KpiDelta {
  /** Signed change: relative (0.12 = +12%) or absolute points for rates. */
  change: number | null;
  kind: 'relative' | 'points';
  /** true = up is good, false = up is bad, null = neutral. */
  upIsGood: boolean | null;
}

export function deltaText(d: KpiDelta): string {
  if (d.change === null || !Number.isFinite(d.change)) return 'No prior data';
  const v = d.change * 100;
  if (Math.abs(v) < 0.05) return d.kind === 'points' ? '0 pts' : '0%';
  const sign = v > 0 ? '+' : '−';
  const abs = Math.abs(v);
  const num = abs >= 10 ? Math.round(abs).toString() : abs.toFixed(1);
  return d.kind === 'points' ? `${sign}${num} pts` : `${sign}${num}%`;
}

export function KpiTile({
  label,
  value,
  delta,
  compareLabel,
  spark,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string;
  delta?: KpiDelta;
  compareLabel?: string;
  spark?: (number | null)[];
  hint?: string;
  icon?: LucideIcon;
}) {
  const ch = delta?.change ?? null;
  const flat = ch === null || Math.abs(ch * 100) < 0.05;
  const up = !flat && ch! > 0;
  const good = flat || delta?.upIsGood === null || delta?.upIsGood === undefined ? null : up === delta.upIsGood;
  const tone =
    good === null
      ? 'text-[var(--text-secondary)]'
      : good
        ? 'text-emerald-700 dark:text-emerald-400'
        : 'text-rose-600 dark:text-rose-400';
  const ArrowIcon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  const deltaLabel = delta ? deltaText(delta) : '';
  const srTrend = delta
    ? ch === null
      ? 'no data for the previous period'
      : `${deltaLabel} ${compareLabel ?? ''}${good === null ? '' : good ? ', an improvement' : ', worse'}`
    : '';
  return (
    <Card padded={false} className="flex min-w-0 flex-col gap-2 p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-xs font-medium text-[var(--text-secondary)]">{label}</p>
        {Icon && (
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand-primary)]">
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        )}
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">{value}</p>
        {delta && (
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs">
            <span className={cx('inline-flex items-center gap-0.5 font-semibold tabular-nums', ch === null ? 'text-[var(--text-muted)]' : tone)} aria-hidden="true">
              {ch !== null && <ArrowIcon className="h-3.5 w-3.5" />}
              {deltaLabel}
            </span>
            {ch !== null && compareLabel && (
              <span className="text-[var(--text-muted)]" aria-hidden="true">
                {compareLabel}
              </span>
            )}
            <span className="sr-only">{srTrend}</span>
          </p>
        )}
        {hint && <p className="mt-0.5 text-xs text-[var(--text-muted)]">{hint}</p>}
      </div>
      {spark && <Sparkline values={spark} />}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Empty state for a range with no data                                */
/* ------------------------------------------------------------------ */

export function RangeEmpty({
  title = 'No appointments in this range',
  description = 'Try a wider date range or a different doctor.',
  onReset,
  icon = CalendarSearch,
}: {
  title?: string;
  description?: string;
  onReset?: () => void;
  icon?: LucideIcon;
}) {
  return (
    <Card>
      <EmptyState
        icon={icon}
        title={title}
        description={description}
        action={
          onReset && (
            <button type="button" onClick={onReset} className="btn-secondary h-9 px-4 text-sm">
              Show last 30 days
            </button>
          )
        }
      />
    </Card>
  );
}

export function InlineEmpty({ title, description }: { title: string; description?: string }) {
  return <EmptyState compact icon={CalendarSearch} title={title} description={description} />;
}
