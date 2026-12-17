'use client';

import React from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, Clock, Hourglass, Stethoscope, Timer, TimerReset } from 'lucide-react';
import { ChartPanel, ColumnChart, SERIES_COLORS, STATUS_COLORS, type DataTableSpec } from './charts';
import { KpiTile, RangeEmpty, type AnalyticsCtx, type TabData } from './shared';
import {
  fmtMin,
  fmtPct,
  pctChange,
  shortDoctorName,
  waitBuckets,
  waitByHour,
  waitStat,
  type WaitBucket,
  type WaitStat,
} from './metrics';

export interface WaitData extends TabData {
  total: WaitStat;
  prevTotal: WaitStat;
  overAmber: number | null;
  prevOverAmber: number | null;
  byDoctor: WaitStat[];
  byHour: WaitStat[];
  buckets: WaitBucket[];
}

function statTable(name: string, first: string, rows: WaitStat[]): DataTableSpec {
  return {
    name,
    columns: [
      { key: 'label', label: first },
      { key: 'visits', label: 'Visits', align: 'right' },
      { key: 'avg', label: 'Avg wait', align: 'right' },
      { key: 'p90', label: 'P90 wait', align: 'right' },
      { key: 'consult', label: 'Avg consult', align: 'right' },
    ],
    rows: rows.map((r) => ({ label: r.label, visits: r.visits, avg: fmtMin(r.avg), p90: fmtMin(r.p90), consult: fmtMin(r.avgConsult) })),
  };
}

function shareOver(apts: AnalyticsCtx['cur'], min: number): number | null {
  const w = apts.filter((a) => a.status === 'completed' && typeof a.waitedMinutes === 'number').map((a) => a.waitedMinutes!);
  return w.length ? w.filter((v) => v >= min).length / w.length : null;
}

export function buildWait(ctx: AnalyticsCtx): WaitData {
  const { waitAmberMin, waitRedMin } = ctx.settings;
  const byDoctor = ctx.doctors.map((d) => waitStat(d.id, d.name, ctx.cur.filter((a) => a.doctorId === d.id))).filter((r) => r.visits > 0);
  const byHour = waitByHour(ctx.cur);
  const buckets = waitBuckets(ctx.cur, waitAmberMin, waitRedMin);
  const tables: DataTableSpec[] = [
    statTable('Wait by doctor', 'Doctor', byDoctor),
    statTable('Wait by hour', 'Hour', byHour),
    {
      name: 'Wait distribution',
      columns: [
        { key: 'label', label: 'Wait' },
        { key: 'count', label: 'Visits', align: 'right' },
        { key: 'share', label: 'Share', align: 'right' },
        { key: 'status', label: 'Status' },
      ],
      rows: buckets.map((b) => ({ label: b.label, count: b.count, share: fmtPct(b.share), status: TONE_META[b.tone].label(waitAmberMin, waitRedMin) })),
    },
  ];
  return {
    tables,
    total: waitStat('all', 'All', ctx.cur),
    prevTotal: waitStat('prev', 'Previous', ctx.prevApts),
    overAmber: shareOver(ctx.cur, waitAmberMin),
    prevOverAmber: shareOver(ctx.prevApts, waitAmberMin),
    byDoctor,
    byHour,
    buckets,
  };
}

const TONE_META = {
  good: { icon: CheckCircle2, label: (amber: number) => `Under ${amber} min` },
  warning: { icon: AlertTriangle, label: (amber: number) => `${amber} min or more` },
  critical: { icon: AlertOctagon, label: (_amber: number, red: number) => `${red} min or more` },
} as const;

const WAIT_SERIES = [
  { key: 'avg', label: 'Average', color: SERIES_COLORS[0] },
  { key: 'p90', label: '90th percentile', color: SERIES_COLORS[1] },
];

export function WaitTab({ data, ctx, onReset }: { data: WaitData; ctx: AnalyticsCtx; onReset: () => void }) {
  const { total, prevTotal } = data;
  const { waitAmberMin, waitRedMin } = ctx.settings;
  if (total.visits === 0) {
    return (
      <RangeEmpty
        icon={Hourglass}
        title="No completed visits with wait data"
        description={ctx.forward ? 'Wait times are recorded once patients are seen. Pick a past range to see them.' : 'Try a wider date range or a different doctor.'}
        onReset={onReset}
      />
    );
  }
  const compare = `vs ${ctx.prevLabel}`;
  const target = { value: waitAmberMin, label: `Target ${waitAmberMin} min` };
  const worstHour = data.byHour.reduce<WaitStat | null>((w, r) => ((r.avg ?? 0) > (w?.avg ?? -1) ? r : w), null);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        <KpiTile label="Avg wait" value={fmtMin(total.avg)} delta={{ change: pctChange(total.avg, prevTotal.avg), kind: 'relative', upIsGood: false }} compareLabel={compare} icon={Hourglass} hint={`${total.visits} completed visits`} />
        <KpiTile label="90th percentile wait" value={fmtMin(total.p90)} delta={{ change: pctChange(total.p90, prevTotal.p90), kind: 'relative', upIsGood: false }} compareLabel={compare} icon={Timer} hint="9 in 10 patients waited less" />
        <KpiTile
          label={`Waited ${waitAmberMin}+ min`}
          value={fmtPct(data.overAmber)}
          delta={{ change: data.overAmber === null || data.prevOverAmber === null ? null : data.overAmber - data.prevOverAmber, kind: 'points', upIsGood: false }}
          compareLabel={compare}
          icon={AlertTriangle}
        />
        <KpiTile label="Avg consult time" value={fmtMin(total.avgConsult)} delta={{ change: pctChange(total.avgConsult, prevTotal.avgConsult), kind: 'relative', upIsGood: null }} compareLabel={compare} icon={Clock} />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ChartPanel
          title="Wait distribution"
          description={`Coloured against your ${waitAmberMin} / ${waitRedMin} min alert thresholds`}
          icon={TimerReset}
          table={data.tables[2]}
        >
          <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[var(--text-secondary)]" aria-label="Status legend">
            {(['good', 'warning', 'critical'] as const).map((t) => {
              const Icon = TONE_META[t].icon;
              return (
                <li key={t} className="inline-flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5" style={{ color: STATUS_COLORS[t] }} aria-hidden="true" />
                  {TONE_META[t].label(waitAmberMin, waitRedMin)}
                </li>
              );
            })}
          </ul>
          <ColumnChart
            labels={data.buckets.map((b) => b.label)}
            series={[{ key: 'count', label: 'Visits', color: SERIES_COLORS[0] }]}
            values={{ count: data.buckets.map((b) => b.count) }}
            colorAt={(_, i) => STATUS_COLORS[data.buckets[i].tone]}
            format={(v) => String(Math.round(v))}
            integer
            valueLabels
            extraTip={(i) => [
              { label: 'Share', value: fmtPct(data.buckets[i].share) },
              { label: 'Status', value: TONE_META[data.buckets[i].tone].label(waitAmberMin, waitRedMin) },
            ]}
            ariaLabel={`Wait distribution: ${data.buckets.map((b) => `${b.label} ${b.count} visits`).join(', ')}`}
          />
        </ChartPanel>

        <ChartPanel
          title="By hour of day"
          description={worstHour?.avg ? `Longest average wait at ${worstHour.label} (${fmtMin(worstHour.avg)})` : 'Average and P90 wait by appointment hour'}
          icon={Clock}
          table={data.tables[1]}
          legend={WAIT_SERIES.map((s) => ({ label: s.label, color: s.color }))}
        >
          <ColumnChart
            labels={data.byHour.map((r) => r.label.replace(' ', ''))}
            titles={data.byHour.map((r) => r.label)}
            series={WAIT_SERIES}
            values={{ avg: data.byHour.map((r) => r.avg ?? 0), p90: data.byHour.map((r) => r.p90 ?? 0) }}
            format={(v) => `${Math.round(v)}m`}
            reference={target}
            extraTip={(i) => [{ label: 'Visits', value: String(data.byHour[i].visits) }]}
            ariaLabel={`Average and 90th percentile wait by hour, against a ${waitAmberMin} minute target`}
          />
        </ChartPanel>
      </div>

      <ChartPanel
        title="By doctor"
        description="Average and P90 wait, with consultation length in the table"
        icon={Stethoscope}
        table={data.tables[0]}
        legend={WAIT_SERIES.map((s) => ({ label: s.label, color: s.color }))}
      >
        <ColumnChart
          labels={data.byDoctor.map((r) => shortDoctorName(r.label))}
          titles={data.byDoctor.map((r) => r.label)}
          series={WAIT_SERIES}
          values={{ avg: data.byDoctor.map((r) => r.avg ?? 0), p90: data.byDoctor.map((r) => r.p90 ?? 0) }}
          format={(v) => `${Math.round(v)}m`}
          reference={target}
          extraTip={(i) => [
            { label: 'Avg consult', value: fmtMin(data.byDoctor[i].avgConsult) },
            { label: 'Visits', value: String(data.byDoctor[i].visits) },
          ]}
          ariaLabel={`Wait by doctor: ${data.byDoctor.map((r) => `${r.label} average ${fmtMin(r.avg)}, P90 ${fmtMin(r.p90)}`).join('; ')}`}
        />
      </ChartPanel>
    </div>
  );
}
