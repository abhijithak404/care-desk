'use client';

import React from 'react';
import Link from 'next/link';
import { CalendarRange, Clock3, Flag, Smartphone, Stethoscope, TrendingDown, UserX, XCircle } from 'lucide-react';
import { Avatar, Card, CardHeader, EmptyState, Pill } from '@/components/ui/primitives';
import { ChartPanel, ColumnChart, LineChart, SERIES_COLORS, type DataTableSpec } from './charts';
import { KpiTile, type AnalyticsCtx, type TabData } from './shared';
import {
  attendanceRow,
  datesInRange,
  dayLabel,
  fmtInt,
  fmtPct,
  groupAttendance,
  hourLabel,
  hourOf,
  isBooked,
  repeatNoShows,
  shortDoctorName,
  SOURCES,
  type AttendanceRow,
  type RepeatNoShow,
} from './metrics';
import { formatDateMedium, formatDateShort, WEEKDAY_NAMES, WEEKDAY_SHORT, weekdayOf } from '@/lib/dates';
import { SOURCE_META } from '@/lib/permissions';

export interface AttendanceData extends TabData {
  total: AttendanceRow;
  prevTotal: AttendanceRow;
  byDay: AttendanceRow[];
  byDoctor: AttendanceRow[];
  bySource: AttendanceRow[];
  byWeekday: AttendanceRow[];
  byHour: AttendanceRow[];
  repeat: RepeatNoShow[];
}

const COLUMNS = [
  { key: 'label', label: 'Group' },
  { key: 'booked', label: 'Booked', align: 'right' as const },
  { key: 'completed', label: 'Completed', align: 'right' as const },
  { key: 'noShows', label: 'No-shows', align: 'right' as const },
  { key: 'noShowRate', label: 'No-show rate', align: 'right' as const },
  { key: 'cancelled', label: 'Cancelled', align: 'right' as const },
  { key: 'lateCancelled', label: 'Late cancelled', align: 'right' as const },
  { key: 'cancelRate', label: 'Cancellation rate', align: 'right' as const },
];

function toTable(name: string, firstLabel: string, rows: AttendanceRow[]): DataTableSpec {
  return {
    name,
    columns: [{ key: 'label', label: firstLabel }, ...COLUMNS.slice(1)],
    rows: rows.map((r) => ({
      label: r.label,
      booked: r.booked,
      completed: r.completed,
      noShows: r.noShows,
      noShowRate: fmtPct(r.noShowRate),
      cancelled: r.cancelled,
      lateCancelled: r.lateCancelled,
      cancelRate: fmtPct(r.cancelRate),
    })),
  };
}

export function buildAttendance(ctx: AnalyticsCtx): AttendanceData {
  const apts = ctx.cur;
  const byDay = datesInRange(ctx.range).map((d) =>
    attendanceRow(
      d,
      d,
      apts.filter((a) => a.date === d)
    )
  );
  const byDoctor = groupAttendance(
    apts,
    ctx.doctors.map((d) => ({ key: d.id, label: d.name })),
    (a) => a.doctorId
  ).filter((r) => r.booked > 0);
  const bySource = groupAttendance(
    apts,
    SOURCES.map((s) => ({ key: s, label: SOURCE_META[s].short })),
    (a) => a.source
  );
  const weekdays = [1, 2, 3, 4, 5, 6, 0].filter((w) => w !== 0 || apts.some((a) => weekdayOf(a.date) === 0));
  const byWeekday = groupAttendance(
    apts,
    weekdays.map((w) => ({ key: String(w), label: WEEKDAY_SHORT[w] })),
    (a) => String(weekdayOf(a.date))
  );
  const hours = [...new Set(apts.filter(isBooked).map((a) => hourOf(a.startTime)))].sort((a, b) => a - b);
  const byHour = groupAttendance(
    apts,
    hours.map((h) => ({ key: String(h), label: hourLabel(h) })),
    (a) => String(hourOf(a.startTime))
  );
  const repeat = repeatNoShows(ctx.patients, ctx.appointments, ctx.range, ctx.settings.noShowFlagThreshold, ctx.doctorId);

  const tables: DataTableSpec[] = [
    toTable('Attendance by day', 'Date', byDay),
    toTable('Attendance by doctor', 'Doctor', byDoctor),
    toTable('Attendance by source', 'Source', bySource),
    toTable(
      'Attendance by weekday',
      'Weekday',
      byWeekday.map((r) => ({ ...r, label: WEEKDAY_NAMES[Number(r.key)] }))
    ),
    toTable('Attendance by time slot', 'Hour', byHour),
    {
      name: 'Repeat no-show patients',
      columns: [
        { key: 'patient', label: 'Patient' },
        { key: 'code', label: 'Patient ID' },
        { key: 'total', label: 'No-shows (all time)', align: 'right' },
        { key: 'inRange', label: 'No-shows in range', align: 'right' },
        { key: 'last', label: 'Last no-show' },
      ],
      rows: repeat.map((r) => ({
        patient: r.patient.fullName,
        code: r.patient.patientCode,
        total: r.patient.noShowCount,
        inRange: r.inRange,
        last: r.lastNoShow ?? '—',
      })),
    },
  ];

  return {
    tables,
    total: attendanceRow('all', 'All', apts),
    prevTotal: attendanceRow('prev', 'Previous', ctx.prevApts),
    byDay,
    byDoctor,
    bySource,
    byWeekday,
    byHour,
    repeat,
  };
}

const RATE_SERIES = [
  { key: 'noShowRate', label: 'No-show rate', color: SERIES_COLORS[0] },
  { key: 'cancelRate', label: 'Cancellation rate', color: SERIES_COLORS[1] },
];

function RateColumns({
  rows,
  title,
  description,
  icon,
  table,
  labelOf = (r) => r.label,
  titleOf = (r) => r.label,
}: {
  rows: AttendanceRow[];
  title: string;
  description: string;
  icon: typeof UserX;
  table: DataTableSpec;
  labelOf?: (r: AttendanceRow) => string;
  titleOf?: (r: AttendanceRow) => string;
}) {
  const worst = rows.reduce<AttendanceRow | null>((w, r) => ((r.noShowRate ?? -1) > (w?.noShowRate ?? -1) ? r : w), null);
  return (
    <ChartPanel
      title={title}
      description={description}
      icon={icon}
      table={table}
      legend={RATE_SERIES.map((s) => ({ label: s.label, color: s.color }))}
      empty={rows.every((r) => r.booked === 0) ? <EmptyState compact title="No bookings to compare" /> : undefined}
    >
      <ColumnChart
        labels={rows.map(labelOf)}
        titles={rows.map(titleOf)}
        series={RATE_SERIES}
        values={{
          noShowRate: rows.map((r) => r.noShowRate ?? 0),
          cancelRate: rows.map((r) => r.cancelRate ?? 0),
        }}
        format={(v) => fmtPct(v, 0)}
        extraTip={(i) => [
          { label: 'No-shows', value: `${rows[i].noShows} of ${rows[i].completed + rows[i].noShows}` },
          { label: 'Cancelled (late)', value: `${rows[i].cancelled} (${rows[i].lateCancelled})` },
        ]}
        ariaLabel={`${title}. ${worst && worst.noShowRate !== null ? `Highest no-show rate: ${titleOf(worst)} at ${fmtPct(worst.noShowRate)}.` : ''}`}
      />
    </ChartPanel>
  );
}

export function AttendanceTab({ data, ctx }: { data: AttendanceData; ctx: AnalyticsCtx }) {
  const { total, prevTotal } = data;
  const compare = `vs ${ctx.prevLabel}`;
  const pointDelta = (c: number | null, p: number | null) => ({
    change: c === null || p === null ? null : c - p,
    kind: 'points' as const,
    upIsGood: false,
  });
  const dayRows = data.byDay;
  const threshold = ctx.settings.noShowFlagThreshold;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        <KpiTile label="No-show rate" value={fmtPct(total.noShowRate)} delta={pointDelta(total.noShowRate, prevTotal.noShowRate)} compareLabel={compare} icon={UserX} hint={`${total.noShows} no-shows`} />
        <KpiTile label="Cancellation rate" value={fmtPct(total.cancelRate)} delta={pointDelta(total.cancelRate, prevTotal.cancelRate)} compareLabel={compare} icon={XCircle} hint={`${total.cancelled} cancelled`} />
        <KpiTile
          label="Late cancellation rate"
          value={fmtPct(total.booked ? total.lateCancelled / total.booked : null)}
          delta={pointDelta(total.booked ? total.lateCancelled / total.booked : null, prevTotal.booked ? prevTotal.lateCancelled / prevTotal.booked : null)}
          compareLabel={compare}
          icon={TrendingDown}
          hint={`${total.lateCancelled} inside the ${ctx.settings.cancellationCutoffMin / 60}h cutoff`}
        />
        <KpiTile label="Flagged patients" value={fmtInt(data.repeat.length)} icon={Flag} hint={`${threshold}+ no-shows on record`} />
      </div>

      <ChartPanel
        title="No-shows and cancellations by day"
        description="Daily rates; days without due visits are left blank"
        icon={CalendarRange}
        table={toTable('Attendance by day', 'Date', dayRows)}
        legend={RATE_SERIES.map((s) => ({ label: s.label, color: s.color }))}
        legendVariant="line"
      >
        <LineChart
          labels={dayRows.map((r) => dayLabel(r.key))}
          titles={dayRows.map((r) => formatDateShort(r.key))}
          series={RATE_SERIES}
          values={{
            noShowRate: dayRows.map((r) => r.noShowRate),
            cancelRate: dayRows.map((r) => r.cancelRate),
          }}
          format={(v) => fmtPct(v, 0)}
          ariaLabel={`No-show rate ${fmtPct(total.noShowRate)} and cancellation rate ${fmtPct(total.cancelRate)} across ${ctx.rangeLabel}`}
        />
      </ChartPanel>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {ctx.scope !== 'own' && !ctx.doctorId && (
          <RateColumns
            rows={data.byDoctor}
            title="By doctor"
            description="Which schedules lose the most visits"
            icon={Stethoscope}
            table={toTable('Attendance by doctor', 'Doctor', data.byDoctor)}
            labelOf={(r) => shortDoctorName(r.label)}
          />
        )}
        <RateColumns rows={data.bySource} title="By booking source" description="App, web, phone and walk-in bookings" icon={Smartphone} table={toTable('Attendance by source', 'Source', data.bySource)} />
        <RateColumns
          rows={data.byWeekday}
          title="By weekday"
          description="Patterns across the working week"
          icon={CalendarRange}
          table={toTable(
            'Attendance by weekday',
            'Weekday',
            data.byWeekday.map((r) => ({ ...r, label: WEEKDAY_NAMES[Number(r.key)] }))
          )}
          titleOf={(r) => WEEKDAY_NAMES[Number(r.key)]}
        />
        <RateColumns
          rows={data.byHour}
          title="By time slot"
          description="Appointment start hour"
          icon={Clock3}
          table={toTable('Attendance by time slot', 'Hour', data.byHour)}
          labelOf={(r) => r.label.replace(' ', '')}
        />
      </div>

      <Card>
        <CardHeader
          title="Repeat no-show patients"
          description={`Patients with ${threshold} or more missed visits on record. Consider a reminder call before their next booking.`}
          icon={Flag}
        />
        {data.repeat.length === 0 ? (
          <EmptyState compact icon={Flag} title="No flagged patients" description={`Nobody in this view has reached ${threshold} no-shows.`} />
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {data.repeat.map((r) => (
              <li key={r.patient.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                <Avatar name={r.patient.fullName} size={36} />
                <div className="min-w-0 flex-1">
                  <Link href={`/patients/${r.patient.id}`} className="block truncate text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline">
                    {r.patient.fullName}
                  </Link>
                  <p className="truncate text-xs text-[var(--text-muted)]">
                    {r.patient.patientCode} · {r.patient.phone}
                    {r.lastNoShow && <> · last missed {formatDateMedium(r.lastNoShow)}</>}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {r.inRange > 0 && <Pill tone="amber">{r.inRange} in range</Pill>}
                  <Pill tone="rose">
                    <UserX className="h-3 w-3" aria-hidden="true" />
                    {r.patient.noShowCount} no-shows
                  </Pill>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
