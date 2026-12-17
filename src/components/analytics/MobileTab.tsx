'use client';

import React from 'react';
import { BellRing, MessageSquare, Smartphone, SmartphoneNfc, UserCheck } from 'lucide-react';
import { ChartPanel, ColumnChart, HBarList, ProportionBar, SERIES_COLORS, type DataTableSpec } from './charts';
import { KpiTile, RangeEmpty, type AnalyticsCtx, type TabData } from './shared';
import { dayLabel, fmtPct, hasConsent, inRange, isBooked, isKept, ratio, sourceMixOverTime, SOURCES, type SourceBucket } from './metrics';
import { SOURCE_META } from '@/lib/permissions';
import { formatDateShort } from '@/lib/dates';
import type { BookingSource, ConsentType } from '@/types/clinic';

/** Fixed colour per source — colour follows the entity, never its rank. */
export const SOURCE_COLORS: Record<BookingSource, string> = {
  app: SERIES_COLORS[0],
  web: SERIES_COLORS[1],
  phone: SERIES_COLORS[2],
  walkin: SERIES_COLORS[3],
};

const CONSENTS: { type: ConsentType; label: string }[] = [
  { type: 'push', label: 'Push notifications' },
  { type: 'sms', label: 'SMS' },
  { type: 'email', label: 'Email' },
];

export interface MobileData extends TabData {
  buckets: SourceBucket[];
  totals: Record<BookingSource, number>;
  booked: number;
  appShare: number | null;
  prevAppShare: number | null;
  activePatients: number;
  withApp: number;
  prevAppAccountShare: number | null;
  consent: { type: ConsentType; label: string; count: number; share: number | null }[];
  patientMessages: number | null;
  prevPatientMessages: number | null;
}

function activePatientIds(apts: AnalyticsCtx['cur']): Set<string> {
  return new Set(apts.filter(isKept).map((a) => a.patientId));
}

export function buildMobile(ctx: AnalyticsCtx): MobileData {
  const booked = ctx.cur.filter(isBooked);
  const prevBooked = ctx.prevApts.filter(isBooked);
  const totals = { app: 0, web: 0, phone: 0, walkin: 0 } as Record<BookingSource, number>;
  for (const a of booked) totals[a.source]++;
  const buckets = sourceMixOverTime(ctx.cur, ctx.range, (from, to) => (from === to ? dayLabel(from) : `${dayLabel(from)}–${dayLabel(to)}`));

  const ids = activePatientIds(ctx.cur);
  const active = ctx.patients.filter((p) => ids.has(p.id));
  const prevIds = activePatientIds(ctx.prevApts);
  const prevActive = ctx.patients.filter((p) => prevIds.has(p.id));
  const withApp = active.filter((p) => p.hasAppAccount).length;
  const consent = CONSENTS.map((c) => {
    const count = active.filter((p) => hasConsent(p, c.type)).length;
    return { ...c, count, share: ratio(count, active.length) };
  });

  // Message volume is clinic-wide; it is not attributable to a single doctor.
  const countMessages = (r: AnalyticsCtx['range']) =>
    ctx.conversations.reduce((s, c) => s + c.messages.filter((m) => m.sender === 'patient' && inRange(m.date, r)).length, 0);
  const patientMessages = ctx.doctorId ? null : countMessages(ctx.range);
  const prevPatientMessages = ctx.doctorId ? null : countMessages(ctx.prev);

  const tables: DataTableSpec[] = [
    {
      name: 'Booking source mix over time',
      columns: [
        { key: 'period', label: 'Period' },
        ...SOURCES.map((s) => ({ key: s, label: SOURCE_META[s].short, align: 'right' as const })),
        { key: 'total', label: 'Total', align: 'right' },
        { key: 'appShare', label: 'App share', align: 'right' },
      ],
      rows: buckets.map((b) => ({ period: b.label, ...b.counts, total: b.total, appShare: fmtPct(ratio(b.counts.app, b.total)) })),
    },
    {
      name: 'Booking source totals',
      columns: [
        { key: 'source', label: 'Source' },
        { key: 'count', label: 'Bookings', align: 'right' },
        { key: 'share', label: 'Share', align: 'right' },
      ],
      rows: SOURCES.map((s) => ({ source: SOURCE_META[s].label, count: totals[s], share: fmtPct(ratio(totals[s], booked.length)) })),
    },
    {
      name: 'App accounts and consent coverage',
      columns: [
        { key: 'metric', label: 'Measure' },
        { key: 'count', label: 'Patients', align: 'right' },
        { key: 'share', label: 'Share of active patients', align: 'right' },
      ],
      rows: [
        { metric: 'Has app account', count: withApp, share: fmtPct(ratio(withApp, active.length)) },
        ...consent.map((c) => ({ metric: `Consent: ${c.label}`, count: c.count, share: fmtPct(c.share) })),
      ],
    },
  ];

  return {
    tables,
    buckets,
    totals,
    booked: booked.length,
    appShare: ratio(totals.app, booked.length),
    prevAppShare: ratio(prevBooked.filter((a) => a.source === 'app').length, prevBooked.length),
    activePatients: active.length,
    withApp,
    prevAppAccountShare: ratio(prevActive.filter((p) => p.hasAppAccount).length, prevActive.length),
    consent,
    patientMessages,
    prevPatientMessages,
  };
}

export function MobileTab({ data, ctx, onReset }: { data: MobileData; ctx: AnalyticsCtx; onReset: () => void }) {
  if (data.booked === 0) return <RangeEmpty onReset={onReset} />;
  const compare = `vs ${ctx.prevLabel}`;
  const appAccountShare = ratio(data.withApp, data.activePatients);
  const series = SOURCES.map((s) => ({ key: s, label: SOURCE_META[s].short, color: SOURCE_COLORS[s] }));
  const isDaily = data.buckets.length > 0 && !data.buckets[0].label.includes('–');

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        <KpiTile
          label="App booking share"
          value={fmtPct(data.appShare)}
          delta={{ change: data.appShare === null || data.prevAppShare === null ? null : data.appShare - data.prevAppShare, kind: 'points', upIsGood: true }}
          compareLabel={compare}
          icon={Smartphone}
          hint={`${data.totals.app} of ${data.booked} bookings`}
          spark={data.buckets.length > 1 ? data.buckets.map((b) => ratio(b.counts.app, b.total)) : undefined}
        />
        <KpiTile
          label="Patients with the app"
          value={fmtPct(appAccountShare)}
          delta={{ change: appAccountShare === null || data.prevAppAccountShare === null ? null : appAccountShare - data.prevAppAccountShare, kind: 'points', upIsGood: true }}
          compareLabel={compare}
          icon={SmartphoneNfc}
          hint={`${data.withApp} of ${data.activePatients} active patients`}
        />
        <KpiTile
          label="Push consent"
          value={fmtPct(data.consent[0].share)}
          icon={BellRing}
          hint={`${data.consent[0].count} active patients reachable`}
        />
        {data.patientMessages !== null ? (
          <KpiTile
            label="Patient messages"
            value={data.patientMessages.toLocaleString('en-IN')}
            delta={{
              change: data.prevPatientMessages ? (data.patientMessages - data.prevPatientMessages) / data.prevPatientMessages : null,
              kind: 'relative',
              upIsGood: null,
            }}
            compareLabel={compare}
            icon={MessageSquare}
            hint="Inbound, clinic-wide"
          />
        ) : (
          <KpiTile label="Active patients" value={data.activePatients.toLocaleString('en-IN')} icon={UserCheck} hint="Booked with you in range" />
        )}
      </div>

      <ChartPanel
        title="Booking source over time"
        description={isDaily ? 'Bookings per day by channel' : 'Bookings per week by channel'}
        icon={Smartphone}
        table={data.tables[0]}
        legend={series.map((s) => ({ label: s.label, color: s.color }))}
      >
        <ColumnChart
          labels={data.buckets.map((b) => (isDaily ? dayLabel(b.key) : b.label))}
          titles={data.buckets.map((b) => (isDaily ? formatDateShort(b.key) : b.label))}
          series={series}
          values={Object.fromEntries(SOURCES.map((s) => [s, data.buckets.map((b) => b.counts[s])]))}
          stacked
          integer
          format={(v) => String(Math.round(v))}
          extraTip={(i) => [{ label: 'App share', value: fmtPct(ratio(data.buckets[i].counts.app, data.buckets[i].total)) }]}
          ariaLabel={`Booking source mix over ${ctx.rangeLabel}: ${SOURCES.map((s) => `${SOURCE_META[s].label} ${data.totals[s]}`).join(', ')}`}
        />
      </ChartPanel>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartPanel title="Source mix" description="Share of all bookings in range" icon={Smartphone} table={data.tables[1]}>
          <ProportionBar
            ariaLabel="Bookings by source"
            items={SOURCES.map((s) => ({ key: s, label: SOURCE_META[s].label, value: data.totals[s], color: SOURCE_COLORS[s] }))}
          />
        </ChartPanel>
        <ChartPanel
          title="App accounts & consent coverage"
          description={`Of ${data.activePatients} active patients (seen or booked in range)`}
          icon={BellRing}
          table={data.tables[2]}
        >
          <HBarList
            ariaLabel="App accounts and consent coverage"
            max={1}
            rows={[
              { key: 'app', label: 'Has app account', value: appAccountShare ?? 0, display: fmtPct(appAccountShare), sub: `${data.withApp} patients` },
              ...data.consent.map((c) => ({ key: c.type, label: `${c.label} consent`, value: c.share ?? 0, display: fmtPct(c.share), sub: `${c.count} patients` })),
            ]}
          />
        </ChartPanel>
      </div>
    </div>
  );
}
