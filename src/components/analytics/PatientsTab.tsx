'use client';

import React from 'react';
import { ClipboardList, HeartPulse, Repeat, Stethoscope, UserPlus, Users } from 'lucide-react';
import { ChartPanel, ColumnChart, HBarList, ProportionBar, SERIES_COLORS, type DataTableSpec } from './charts';
import { InlineEmpty, KpiTile, RangeEmpty, type AnalyticsCtx, type TabData } from './shared';
import { fmtPct, patientMix, topDiagnoses, type PatientMix } from './metrics';

export interface PatientsData extends TabData {
  mix: PatientMix;
  prevMix: PatientMix;
  diagnoses: { label: string; value: number }[] | null;
}

const listTable = (name: string, first: string, rows: { label: string; value: number }[], valueLabel = 'Patients'): DataTableSpec => ({
  name,
  columns: [
    { key: 'label', label: first },
    { key: 'value', label: valueLabel, align: 'right' },
  ],
  rows: rows.map((r) => ({ label: r.label, value: r.value })),
});

export function buildPatients(ctx: AnalyticsCtx): PatientsData {
  const mix = patientMix(ctx.cur, ctx.patients, ctx.range);
  const prevMix = patientMix(ctx.prevApts, ctx.patients, ctx.prev);
  const showDx = ctx.scope === 'full' || ctx.scope === 'own';
  const diagnoses = showDx
    ? topDiagnoses(ctx.consultations, new Map(ctx.appointments.map((a) => [a.id, a])), ctx.range, ctx.doctorId)
    : null;
  const tables: DataTableSpec[] = [
    listTable('New vs returning', 'Group', [
      { label: 'New', value: mix.newCount },
      { label: 'Returning', value: mix.returningCount },
    ]),
    listTable('Age groups', 'Age', mix.ageGroups),
    listTable('Sex', 'Sex', mix.sex),
    listTable('Top chronic conditions', 'Condition', mix.chronic),
    listTable('Top reasons for visit', 'Reason', mix.reasons, 'Appointments'),
  ];
  if (diagnoses) tables.push(listTable('Top diagnoses', 'Diagnosis', diagnoses, 'Consultations'));
  return { tables, mix, prevMix, diagnoses };
}

export function PatientsTab({ data, ctx, onReset }: { data: PatientsData; ctx: AnalyticsCtx; onReset: () => void }) {
  const { mix, prevMix } = data;
  if (mix.seen.length === 0) return <RangeEmpty title="No patients in this range" onReset={onReset} />;
  const compare = `vs ${ctx.prevLabel}`;
  const rel = (c: number, p: number) => ({ change: p ? (c - p) / p : null, kind: 'relative' as const, upIsGood: true });
  const seen = mix.seen.length;
  const pctOfSeen = (v: number) => `${v} · ${fmtPct(v / seen, 0)}`;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        <KpiTile label="Patients" value={seen.toLocaleString('en-IN')} delta={rel(seen, prevMix.seen.length)} compareLabel={compare} icon={Users} hint="Seen or booked in range" />
        <KpiTile label="New patients" value={mix.newCount.toLocaleString('en-IN')} delta={rel(mix.newCount, prevMix.newCount)} compareLabel={compare} icon={UserPlus} />
        <KpiTile label="Returning patients" value={mix.returningCount.toLocaleString('en-IN')} delta={rel(mix.returningCount, prevMix.returningCount)} compareLabel={compare} icon={Repeat} />
        <KpiTile
          label="Repeat visit rate"
          value={fmtPct(mix.repeatVisitRate)}
          delta={{ change: mix.repeatVisitRate === null || prevMix.repeatVisitRate === null ? null : mix.repeatVisitRate - prevMix.repeatVisitRate, kind: 'points', upIsGood: null }}
          compareLabel={compare}
          icon={Repeat}
          hint="Patients with 2+ visits in range"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartPanel title="New vs returning" description="First visits or new registrations vs patients seen before" icon={UserPlus} table={data.tables[0]}>
          <ProportionBar
            ariaLabel="New vs returning patients"
            items={[
              { key: 'new', label: 'New', value: mix.newCount, color: SERIES_COLORS[0] },
              { key: 'returning', label: 'Returning', value: mix.returningCount, color: SERIES_COLORS[1] },
            ]}
          />
          <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
            <p className="mb-3 text-xs font-semibold text-[var(--text-secondary)]">Sex</p>
            <ProportionBar
              ariaLabel="Patients by sex"
              items={mix.sex.map((s, i) => ({ key: s.label, label: s.label, value: s.value, color: SERIES_COLORS[i] }))}
            />
          </div>
        </ChartPanel>

        <ChartPanel title="Age groups" description="Patients seen or booked in range" icon={Users} table={data.tables[1]}>
          <ColumnChart
            labels={mix.ageGroups.map((g) => g.label)}
            series={[{ key: 'value', label: 'Patients', color: SERIES_COLORS[0] }]}
            values={{ value: mix.ageGroups.map((g) => g.value) }}
            format={(v) => String(Math.round(v))}
            integer
            valueLabels
            height={220}
            extraTip={(i) => [{ label: 'Share', value: fmtPct(mix.ageGroups[i].value / seen, 0) }]}
            ariaLabel={`Patients by age group: ${mix.ageGroups.map((g) => `${g.label} ${g.value}`).join(', ')}`}
          />
        </ChartPanel>

        <ChartPanel title="Top chronic conditions" description="Among patients in range" icon={HeartPulse} table={data.tables[3]}>
          {mix.chronic.length ? (
            <HBarList
              ariaLabel="Top chronic conditions"
              rows={mix.chronic.map((c) => ({ key: c.label, label: c.label, value: c.value, display: pctOfSeen(c.value) }))}
            />
          ) : (
            <InlineEmpty title="No chronic conditions recorded" />
          )}
        </ChartPanel>

        {data.diagnoses ? (
          <ChartPanel
            title="Top diagnoses"
            description={ctx.scope === 'own' ? 'From your signed consultations' : 'From signed consultations'}
            icon={Stethoscope}
            table={data.tables[5]}
          >
            {data.diagnoses.length ? (
              <HBarList
                ariaLabel="Top diagnoses"
                color={SERIES_COLORS[1]}
                rows={data.diagnoses.map((d) => ({ key: d.label, label: d.label, value: d.value, display: String(d.value) }))}
              />
            ) : (
              <InlineEmpty title="No consultations signed in this range" />
            )}
          </ChartPanel>
        ) : null}

        <ChartPanel title="Top reasons for visit" description="As recorded at booking" icon={ClipboardList} table={data.tables[4]} className={data.diagnoses ? 'lg:col-span-2' : undefined}>
          <HBarList
            ariaLabel="Top reasons for visit"
            rows={mix.reasons.map((r) => ({ key: r.label, label: r.label, value: r.value, display: String(r.value) }))}
          />
        </ChartPanel>
      </div>
    </div>
  );
}
