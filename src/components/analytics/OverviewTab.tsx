'use client';

import React from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  CircleDollarSign,
  Clock,
  Hourglass,
  LineChart as LineIcon,
  Smartphone,
  Stethoscope,
  UserPlus,
  UserX,
  Users,
  XCircle,
} from 'lucide-react';
import { ChartPanel, ColumnChart, DataTable, LineChart, SERIES_COLORS, type DataTableSpec } from './charts';
import { KpiTile, deltaText, type AnalyticsCtx, type KpiDelta, type TabData } from './shared';
import {
  dailyCounts,
  datesInRange,
  dayLabel,
  feeByType,
  fmtInt,
  fmtMin,
  fmtMoney,
  fmtPct,
  hourLabel,
  hourlyCounts,
  isBooked,
  pctChange,
  summarize,
  utilizationByDoctor,
  type DailyRow,
  type Summary,
} from './metrics';
import { formatDateShort, timeToMinutes } from '@/lib/dates';
import type { LucideIcon } from 'lucide-react';

interface Kpi {
  key: string;
  label: string;
  value: string;
  prevValue: string;
  delta: KpiDelta;
  icon: LucideIcon;
  hint?: string;
  spark?: (number | null)[];
}

export interface OverviewData extends TabData {
  cur: Summary;
  kpis: Kpi[];
  daily: DailyRow[];
  hourly: { hour: number; count: number }[];
  doctorTable: DataTableSpec | null;
}

const rel = (c: number | null, p: number | null, upIsGood: boolean | null): KpiDelta => ({
  change: pctChange(c, p),
  kind: 'relative',
  upIsGood,
});
const pts = (c: number | null, p: number | null, upIsGood: boolean): KpiDelta => ({
  change: c === null || p === null ? null : c - p,
  kind: 'points',
  upIsGood,
});

export function buildOverview(ctx: AnalyticsCtx): OverviewData {
  const fees = feeByType(ctx.appointmentTypes);
  const cur = summarize(ctx.cur, { patients: ctx.patients, range: ctx.range, fees });
  const prev = summarize(ctx.prevApts, { patients: ctx.patients, range: ctx.prev, fees });
  const daily = dailyCounts(ctx.cur, ctx.range);

  // Per-day summaries feed the KPI sparklines.
  const perDay = datesInRange(ctx.range).map((d) =>
    summarize(
      ctx.cur.filter((a) => a.date === d),
      { patients: ctx.patients, range: { from: d, to: d }, fees }
    )
  );
  const spark = (pick: (s: Summary) => number | null) => (perDay.length > 1 ? perDay.map(pick) : undefined);

  const kpis: Kpi[] = [
    {
      key: 'appointments',
      label: 'Appointments',
      value: fmtInt(cur.booked),
      prevValue: fmtInt(prev.booked),
      delta: rel(cur.booked, prev.booked, true),
      icon: CalendarDays,
      hint: cur.cancelled ? `Includes ${fmtInt(cur.cancelled)} cancelled` : undefined,
      spark: spark((s) => s.booked),
    },
    {
      key: 'completed',
      label: 'Completed visits',
      value: fmtInt(cur.completed),
      prevValue: fmtInt(prev.completed),
      delta: rel(cur.completed, prev.completed, true),
      icon: CalendarCheck2,
      spark: spark((s) => s.completed),
    },
    {
      key: 'noshow',
      label: 'No-show rate',
      value: fmtPct(cur.noShowRate),
      prevValue: fmtPct(prev.noShowRate),
      delta: pts(cur.noShowRate, prev.noShowRate, false),
      icon: UserX,
      hint: `${fmtInt(cur.noShows)} of ${fmtInt(cur.completed + cur.noShows)} due visits`,
    },
    {
      key: 'cancel',
      label: 'Cancellation rate',
      value: fmtPct(cur.cancelRate),
      prevValue: fmtPct(prev.cancelRate),
      delta: pts(cur.cancelRate, prev.cancelRate, false),
      icon: XCircle,
      hint: `Late cancellations ${fmtPct(cur.lateCancelRate)} (${fmtInt(cur.lateCancelled)})`,
    },
    {
      key: 'wait',
      label: 'Avg wait',
      value: fmtMin(cur.avgWait),
      prevValue: fmtMin(prev.avgWait),
      delta: rel(cur.avgWait, prev.avgWait, false),
      icon: Hourglass,
      spark: spark((s) => s.avgWait),
    },
    {
      key: 'consult',
      label: 'Avg consult time',
      value: fmtMin(cur.avgConsult),
      prevValue: fmtMin(prev.avgConsult),
      delta: rel(cur.avgConsult, prev.avgConsult, null),
      icon: Clock,
    },
    {
      key: 'new',
      label: 'New patients',
      value: fmtInt(cur.newPatients),
      prevValue: fmtInt(prev.newPatients),
      delta: rel(cur.newPatients, prev.newPatients, true),
      icon: UserPlus,
      hint: `${fmtInt(cur.uniquePatients)} patients seen or booked`,
    },
    {
      key: 'app',
      label: 'App booking share',
      value: fmtPct(cur.appShare),
      prevValue: fmtPct(prev.appShare),
      delta: pts(cur.appShare, prev.appShare, true),
      icon: Smartphone,
    },
  ];
  if (ctx.scope === 'full') {
    kpis.push({
      key: 'revenue',
      label: 'Revenue estimate',
      value: fmtMoney(cur.revenue),
      prevValue: fmtMoney(prev.revenue),
      delta: rel(cur.revenue, prev.revenue, true),
      icon: CircleDollarSign,
      hint: 'Visit-type fees × completed visits',
      spark: spark((s) => s.revenue),
    });
  }

  const open = Math.floor(timeToMinutes(ctx.settings.openTime) / 60);
  const close = Math.ceil(timeToMinutes(ctx.settings.closeTime) / 60);
  const hourly = hourlyCounts(ctx.cur, open, close);

  let doctorTable: DataTableSpec | null = null;
  if (ctx.scope === 'full' && !ctx.doctorId) {
    const util = utilizationByDoctor(ctx.doctors, ctx.appointments, ctx.range, ctx.holidays);
    doctorTable = {
      name: 'Doctor comparison',
      columns: [
        { key: 'doctor', label: 'Doctor' },
        { key: 'booked', label: 'Appointments', align: 'right' },
        { key: 'completed', label: 'Completed', align: 'right' },
        { key: 'noshow', label: 'No-show rate', align: 'right' },
        { key: 'wait', label: 'Avg wait', align: 'right' },
        { key: 'consult', label: 'Avg consult', align: 'right' },
        { key: 'util', label: 'Utilization', align: 'right' },
        { key: 'revenue', label: 'Revenue est.', align: 'right' },
      ],
      rows: ctx.doctors
        .map((d) => {
          const s = summarize(
            ctx.cur.filter((a) => a.doctorId === d.id),
            { patients: ctx.patients, range: ctx.range, fees }
          );
          const u = util.find((r) => r.doctorId === d.id);
          return {
            doctor: d.name,
            booked: s.booked,
            completed: s.completed,
            noshow: fmtPct(s.noShowRate),
            wait: fmtMin(s.avgWait),
            consult: fmtMin(s.avgConsult),
            util: fmtPct(u?.utilization ?? null),
            revenue: fmtMoney(s.revenue),
          };
        })
        .filter((r) => r.booked > 0 || r.util !== '—'),
    };
  }

  const tables: DataTableSpec[] = [
    {
      name: 'Key metrics',
      columns: [
        { key: 'metric', label: 'Metric' },
        { key: 'current', label: ctx.rangeLabel, align: 'right' },
        { key: 'previous', label: ctx.prevLabel, align: 'right' },
        { key: 'change', label: 'Change', align: 'right' },
      ],
      rows: kpis.map((k) => ({ metric: k.label, current: k.value, previous: k.prevValue, change: deltaText(k.delta) })),
    },
    dailyTable(daily),
    {
      name: 'Busiest hours',
      columns: [
        { key: 'hour', label: 'Hour' },
        { key: 'count', label: 'Appointments', align: 'right' },
      ],
      rows: hourly.map((h) => ({ hour: hourLabel(h.hour), count: h.count })),
    },
  ];
  if (doctorTable) tables.push(doctorTable);
  return { tables, cur, kpis, daily, hourly, doctorTable };
}

function dailyTable(daily: DailyRow[]): DataTableSpec {
  return {
    name: 'Daily trend',
    columns: [
      { key: 'date', label: 'Date' },
      { key: 'booked', label: 'Booked', align: 'right' },
      { key: 'completed', label: 'Completed', align: 'right' },
      { key: 'noShows', label: 'No-shows', align: 'right' },
      { key: 'cancelled', label: 'Cancelled', align: 'right' },
    ],
    rows: daily.map((d) => ({ date: d.date, booked: d.booked, completed: d.completed, noShows: d.noShows, cancelled: d.cancelled })),
  };
}

const TREND_SERIES = [
  { key: 'booked', label: 'Booked', color: SERIES_COLORS[0] },
  { key: 'completed', label: 'Completed', color: SERIES_COLORS[1] },
  { key: 'noShows', label: 'No-shows', color: SERIES_COLORS[2] },
] as const;

export function OverviewTab({ data, ctx }: { data: OverviewData; ctx: AnalyticsCtx }) {
  const { daily, hourly, kpis } = data;
  // Hide outcome series that are all zero (e.g. forward bookings); colours stay fixed per series.
  const trendSeries = TREND_SERIES.filter((s) => s.key === 'booked' || daily.some((d) => d[s.key] > 0)).map((s) => ({ ...s }));
  const totalBooked = daily.reduce((s, d) => s + d.booked, 0);
  const peak = hourly.reduce((best, h) => (h.count > best.count ? h : best), { hour: -1, count: 0 });
  const compare = `vs ${ctx.prevLabel}`;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <KpiTile key={k.key} label={k.label} value={k.value} delta={k.delta} compareLabel={compare} hint={k.hint} icon={k.icon} spark={k.spark} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        <ChartPanel
          className="xl:col-span-3"
          title="Daily trend"
          description="Booked appointments against completed visits and no-shows"
          icon={LineIcon}
          table={dailyTable(daily)}
          legend={trendSeries.map((s) => ({ label: s.label, color: s.color }))}
          legendVariant="line"
        >
          <LineChart
            labels={daily.map((d) => dayLabel(d.date))}
            titles={daily.map((d) => formatDateShort(d.date))}
            series={trendSeries}
            values={Object.fromEntries(trendSeries.map((s) => [s.key, daily.map((d) => d[s.key as keyof DailyRow] as number)]))}
            format={(v) => fmtInt(Math.round(v))}
            integer
            area={trendSeries.length === 1}
            ariaLabel={`Daily trend, ${ctx.rangeLabel}: ${totalBooked} booked, ${data.cur.completed} completed, ${data.cur.noShows} no-shows`}
          />
        </ChartPanel>
        <ChartPanel
          className="xl:col-span-2"
          title="Busiest hours"
          description={peak.count ? `Peak at ${hourLabel(peak.hour)} with ${peak.count} appointments` : 'Appointments by start time'}
          icon={Users}
          table={{
            name: 'Busiest hours',
            columns: [
              { key: 'hour', label: 'Hour' },
              { key: 'count', label: 'Appointments', align: 'right' },
            ],
            rows: hourly.map((h) => ({ hour: hourLabel(h.hour), count: h.count })),
          }}
        >
          <ColumnChart
            labels={hourly.map((h) => hourLabel(h.hour).replace(' ', ''))}
            titles={hourly.map((h) => `${hourLabel(h.hour)} – ${hourLabel(h.hour + 1)}`)}
            series={[{ key: 'count', label: 'Appointments', color: SERIES_COLORS[0] }]}
            values={{ count: hourly.map((h) => h.count) }}
            format={(v) => fmtInt(Math.round(v))}
            integer
            valueLabels
            ariaLabel={`Appointments by start hour. ${peak.count ? `Busiest hour ${hourLabel(peak.hour)} with ${peak.count}.` : ''}`}
          />
        </ChartPanel>
      </div>

      {data.doctorTable && (
        <ChartPanel
          title="Doctor comparison"
          description="Side-by-side performance for the selected range"
          icon={Stethoscope}
        >
          <DataTable table={data.doctorTable} />
        </ChartPanel>
      )}
    </div>
  );
}

export const hasOverviewData = (ctx: AnalyticsCtx) => ctx.cur.some(isBooked);
