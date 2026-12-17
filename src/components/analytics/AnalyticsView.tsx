'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Download, Info, Lock } from 'lucide-react';
import { PageFrame } from '@/components/workspace/WorkspaceProvider';
import { useClinic } from '@/context/ClinicContext';
import { useBilling } from '@/context/BillingContext';
import { formatMoneyShort } from '@/lib/billing';
import { Alert, FieldError, PageHeader, Segmented, cx } from '@/components/ui/primitives';
import { downloadCsv } from '@/lib/csv';
import { addDaysISO } from '@/lib/dates';
import { VIZ_ROOT_CLASS, type DataTableSpec } from './charts';
import { RangeEmpty, type AnalyticsCtx, type AnalyticsScope, type TabKey } from './shared';
import { presetRange, previousRange, rangeLength, rangeText, scopeAppointments, type DateRange, type RangePreset } from './metrics';
import { OverviewTab, buildOverview, hasOverviewData } from './OverviewTab';
import { AttendanceTab, buildAttendance } from './AttendanceTab';
import { WaitTab, buildWait } from './WaitTab';
import { UtilizationTab, buildUtilization } from './UtilizationTab';
import { PatientsTab, buildPatients } from './PatientsTab';
import { MobileTab, buildMobile } from './MobileTab';
import { RevenueTab, buildRevenue, type RevenueSource } from './RevenueTab';

const TAB_LABELS: Record<TabKey, string> = {
  overview: 'Overview',
  attendance: 'Attendance',
  wait: 'Wait times',
  utilization: 'Utilization',
  patients: 'Patients',
  mobile: 'Mobile adoption',
  revenue: 'Revenue',
};

const TABS_BY_SCOPE: Record<AnalyticsScope, TabKey[]> = {
  full: ['overview', 'attendance', 'wait', 'utilization', 'patients', 'mobile'],
  operational: ['overview', 'attendance', 'wait', 'utilization', 'mobile'],
  own: ['overview', 'attendance', 'wait', 'utilization', 'patients', 'mobile'],
};

const PRESETS: { value: RangePreset; label: string }[] = [
  { value: 'last7', label: 'Last 7 days' },
  { value: 'last30', label: 'Last 30 days' },
  { value: 'month', label: 'This month' },
  { value: 'next7', label: 'Next 7 days' },
  { value: 'custom', label: 'Custom' },
];

const SCOPE_LABEL: Record<AnalyticsScope, string> = {
  full: 'Clinic-wide',
  operational: 'Operational view',
  own: 'Your patients only',
};

const MAX_RANGE_DAYS = 366;

export function AnalyticsView() {
  return (
    <PageFrame access={(p) => p.analyticsScope !== 'none'}>
      <AnalyticsContent />
    </PageFrame>
  );
}

/** Flattens several tables into one CSV with a leading "Section" column. */
function exportTables(filename: string, tables: DataTableSpec[]) {
  const columns = ['Section'];
  const rows: Record<string, unknown>[] = [];
  for (const t of tables) {
    for (const c of t.columns) if (!columns.includes(c.label)) columns.push(c.label);
    for (const r of t.rows) {
      const row: Record<string, unknown> = { Section: t.name };
      for (const c of t.columns) row[c.label] = r[c.key];
      rows.push(row);
    }
  }
  downloadCsv(filename, rows, columns);
}

function AnalyticsContent() {
  const clinic = useClinic();
  const { user, permissions, today, appointments, allDoctors } = clinic;
  const scope = permissions.analyticsScope as AnalyticsScope;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { rows: invoiceRows, payments: billingPayments, money, billingSettings } = useBilling();
  const currencySymbol = billingSettings.currencySymbol;
  const baseTabs = TABS_BY_SCOPE[scope] ?? TABS_BY_SCOPE.operational;
  const tabs = useMemo<TabKey[]>(() => (permissions.canManageBilling ? [...baseTabs, 'revenue'] : baseTabs), [baseTabs, permissions.canManageBilling]);
  const revenueSrc: RevenueSource = useMemo(
    () => ({
      rows: invoiceRows,
      payments: billingPayments,
      money,
      moneyShort: (v: number) => formatMoneyShort(v, currencySymbol),
    }),
    [invoiceRows, billingPayments, money, currencySymbol]
  );
  const rawTab = searchParams.get('tab') as TabKey | null;
  const tab: TabKey = rawTab && tabs.includes(rawTab) ? rawTab : 'overview';
  const setTab = useCallback(
    (next: TabKey) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next === 'overview') params.delete('tab');
      else params.set('tab', next);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const [preset, setPreset] = useState<RangePreset>('last30');
  const [customFrom, setCustomFrom] = useState(() => addDaysISO(today, -13));
  const [customTo, setCustomTo] = useState(today);
  const [doctorFilter, setDoctorFilter] = useState<string>('all');

  const lockedDoctorId = scope === 'own' ? user?.doctorId ?? '__none__' : null;
  const doctorId = lockedDoctorId ?? (doctorFilter === 'all' ? null : doctorFilter);

  let customError: string | null = null;
  if (preset === 'custom') {
    if (!customFrom || !customTo) customError = 'Pick both a start and an end date.';
    else if (customFrom > customTo) customError = 'The start date must be on or before the end date.';
    else if (rangeLength({ from: customFrom, to: customTo }) > MAX_RANGE_DAYS) customError = 'Pick a range of one year or less.';
  }
  const range: DateRange = useMemo(() => {
    if (preset !== 'custom') return presetRange(preset, today);
    if (customError) return presetRange('last30', today);
    return { from: customFrom, to: customTo };
  }, [preset, today, customFrom, customTo, customError]);
  const prev = useMemo(() => previousRange(range), [range]);

  /** Doctors with analytics data: active ones plus anyone who has appointments on record. */
  const analyticsDoctors = useMemo(() => {
    const withApts = new Set(appointments.map((a) => a.doctorId));
    return allDoctors.filter((d) => d.onboardingStatus === 'active' || withApts.has(d.id));
  }, [allDoctors, appointments]);

  const ctx: AnalyticsCtx = useMemo(
    () => ({
      scope,
      today,
      range,
      prev,
      rangeLabel: rangeText(range),
      prevLabel: rangeText(prev),
      forward: range.from > today,
      doctorId,
      doctors: doctorId ? analyticsDoctors.filter((d) => d.id === doctorId) : analyticsDoctors,
      allDoctors: analyticsDoctors,
      appointments,
      cur: scopeAppointments(appointments, range, doctorId),
      prevApts: scopeAppointments(appointments, prev, doctorId),
      patients: clinic.patients,
      consultations: clinic.consultations,
      appointmentTypes: clinic.appointmentTypes,
      holidays: clinic.holidays,
      settings: clinic.settings,
      conversations: clinic.conversations,
    }),
    [
      scope,
      today,
      range,
      prev,
      doctorId,
      analyticsDoctors,
      appointments,
      clinic.patients,
      clinic.consultations,
      clinic.appointmentTypes,
      clinic.holidays,
      clinic.settings,
      clinic.conversations,
    ]
  );

  const revenue = useMemo(() => (tab === 'revenue' ? buildRevenue(ctx, revenueSrc) : null), [tab, ctx, revenueSrc]);

  // Only the active tab is computed.
  const view = useMemo(() => {
    switch (tab) {
      case 'overview':
        return { tab, data: buildOverview(ctx) } as const;
      case 'attendance':
        return { tab, data: buildAttendance(ctx) } as const;
      case 'wait':
        return { tab, data: buildWait(ctx) } as const;
      case 'utilization':
        return { tab, data: buildUtilization(ctx) } as const;
      case 'patients':
        return { tab, data: buildPatients(ctx) } as const;
      case 'mobile':
        return { tab, data: buildMobile(ctx) } as const;
      case 'revenue':
        return { tab, data: revenue! } as const;
    }
  }, [tab, ctx, revenue]);

  const resetRange = () => setPreset('last30');
  const hasData = view.tab === 'revenue' ? view.data.hasActivity || view.data.outstanding > 0 : hasOverviewData(ctx);
  const exportable = view.data.tables.some((t) => t.rows.length > 0) && (hasData || tab === 'utilization');
  const onExport = () =>
    exportTables(`caredesk-analytics-${tab}-${range.from}-to-${range.to}`, view.data.tables.filter((t) => t.rows.length > 0));

  const lockedDoctor = lockedDoctorId ? allDoctors.find((d) => d.id === lockedDoctorId) : null;

  const renderTab = () => {
    // Utilization still shows the forward-looking capacity card on an empty range.
    if (!hasData && view.tab === 'revenue')
      return (
        <RangeEmpty
          title="No billing activity in this range"
          description="No invoices were issued and no payments were taken. Try a wider range or a different doctor."
          onReset={preset === 'last30' ? undefined : resetRange}
        />
      );
    if (!hasData && view.tab !== 'utilization') return <RangeEmpty onReset={preset === 'last30' ? undefined : resetRange} />;
    switch (view.tab) {
      case 'overview':
        return <OverviewTab data={view.data} ctx={ctx} />;
      case 'attendance':
        return <AttendanceTab data={view.data} ctx={ctx} />;
      case 'wait':
        return <WaitTab data={view.data} ctx={ctx} onReset={resetRange} />;
      case 'utilization':
        return <UtilizationTab data={view.data} ctx={ctx} />;
      case 'patients':
        return <PatientsTab data={view.data} ctx={ctx} onReset={resetRange} />;
      case 'mobile':
        return <MobileTab data={view.data} ctx={ctx} onReset={resetRange} />;
      case 'revenue':
        return <RevenueTab data={view.data} ctx={ctx} src={revenueSrc} />;
    }
  };

  return (
    <div className={cx('mx-auto w-full max-w-[1440px] min-w-0', VIZ_ROOT_CLASS)}>
      <PageHeader
        eyebrow={SCOPE_LABEL[scope]}
        title="Analytics"
        description={
          <>
            {ctx.rangeLabel}
            <span className="text-[var(--text-muted)]"> · compared with {ctx.prevLabel}</span>
          </>
        }
        actions={
          <button type="button" onClick={onExport} disabled={!exportable} className="btn-secondary h-10 px-4 text-sm">
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>
        }
      />

      {/* Filters: one row above every chart */}
      <div className="mb-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <fieldset className="min-w-0">
            <legend className="mb-1.5 text-xs font-semibold text-[var(--text-secondary)]">Date range</legend>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  aria-pressed={preset === p.value}
                  onClick={() => setPreset(p.value)}
                  className={cx('chip h-8', preset === p.value && 'chip-on font-semibold')}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </fieldset>

          {preset === 'custom' && (
            <div className="flex min-w-0 flex-wrap items-end gap-2">
              <div>
                <label htmlFor="an-from" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                  From
                </label>
                <input
                  id="an-from"
                  type="date"
                  className="field h-9 w-[10.5rem]"
                  value={customFrom}
                  max={customTo || undefined}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  aria-invalid={!!customError}
                  aria-describedby={customError ? 'an-range-error' : undefined}
                />
              </div>
              <div>
                <label htmlFor="an-to" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                  To
                </label>
                <input
                  id="an-to"
                  type="date"
                  className="field h-9 w-[10.5rem]"
                  value={customTo}
                  min={customFrom || undefined}
                  onChange={(e) => setCustomTo(e.target.value)}
                  aria-invalid={!!customError}
                  aria-describedby={customError ? 'an-range-error' : undefined}
                />
              </div>
            </div>
          )}

          <div className="min-w-0 sm:ml-auto">
            <label htmlFor="an-doctor" className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)]">
              Doctor
              {lockedDoctorId && <Lock className="h-3 w-3" aria-hidden="true" />}
            </label>
            {lockedDoctorId ? (
              <select id="an-doctor" className="field h-9 w-full sm:w-56" disabled value={lockedDoctorId} aria-describedby="an-doctor-locked">
                <option value={lockedDoctorId}>{lockedDoctor?.name ?? 'You'}</option>
              </select>
            ) : (
              <select id="an-doctor" className="field h-9 w-full sm:w-56" value={doctorFilter} onChange={(e) => setDoctorFilter(e.target.value)}>
                <option value="all">All doctors</option>
                {analyticsDoctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                    {d.onboardingStatus !== 'active' ? ' (inactive)' : ''}
                  </option>
                ))}
              </select>
            )}
            {lockedDoctorId && (
              <span id="an-doctor-locked" className="sr-only">
                Doctors can only see their own analytics.
              </span>
            )}
          </div>
        </div>
        <FieldError id="an-range-error">{customError ? `${customError} Showing the last 30 days instead.` : null}</FieldError>
      </div>

      {ctx.forward && (
        <div className="mb-4">
          <Alert tone="sky" icon={Info}>
            You’re looking at forward bookings. Outcomes like completed visits, no-shows and wait times appear once these visits happen.
          </Alert>
        </div>
      )}

      <div className="mb-4 max-w-full min-w-0">
        <Segmented label="Analytics sections" value={tab} onChange={setTab} options={tabs.map((t) => ({ value: t, label: TAB_LABELS[t] }))} />
      </div>

      <div role="tabpanel" aria-label={TAB_LABELS[tab]} className="min-w-0">
        {renderTab()}
      </div>
    </div>
  );
}
