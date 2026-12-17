'use client';

import React from 'react';
import { CalendarClock, Gauge, Grid3x3, Stethoscope } from 'lucide-react';
import { ChartPanel, ColumnChart, HBarList, Heatmap, SERIES_COLORS, type DataTableSpec } from './charts';
import { InlineEmpty, KpiTile, type AnalyticsCtx, type TabData } from './shared';
import {
  bookingHeatmap,
  fmtHours,
  fmtPct,
  hourLabel,
  isKept,
  openCapacity,
  ratio,
  shortDoctorName,
  utilizationByDoctor,
  type CapacityDay,
  type UtilRow,
} from './metrics';
import { formatDateShort, timeToMinutes, WEEKDAY_NAMES, WEEKDAY_SHORT, weekdayOf } from '@/lib/dates';

export interface UtilizationData extends TabData {
  util: UtilRow[];
  overall: number | null;
  prevOverall: number | null;
  booked: number;
  available: number;
  heat: { weekday: number; hour: number; count: number }[];
  weekdays: number[];
  hours: number[];
  capacity: CapacityDay[];
}

export function buildUtilization(ctx: AnalyticsCtx): UtilizationData {
  const util = utilizationByDoctor(ctx.doctors, ctx.appointments, ctx.range, ctx.holidays).filter((r) => r.availableMin > 0 || r.bookedMin > 0);
  const prevUtil = utilizationByDoctor(ctx.doctors, ctx.appointments, ctx.prev, ctx.holidays);
  const booked = util.reduce((s, r) => s + r.bookedMin, 0);
  const available = util.reduce((s, r) => s + r.availableMin, 0);
  const prevOverall = ratio(
    prevUtil.reduce((s, r) => s + r.bookedMin, 0),
    prevUtil.reduce((s, r) => s + r.availableMin, 0)
  );
  const heat = bookingHeatmap(ctx.cur);
  const weekdays = [1, 2, 3, 4, 5, 6, 0].filter((w) => w !== 0 || heat.some((h) => h.weekday === 0 && h.count > 0));
  const open = Math.floor(timeToMinutes(ctx.settings.openTime) / 60);
  const close = Math.ceil(timeToMinutes(ctx.settings.closeTime) / 60) - 1;
  const lo = Math.min(open, ...heat.map((h) => h.hour));
  const hi = Math.max(close, ...heat.map((h) => h.hour));
  const hours = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const capacity = openCapacity(ctx.doctors, ctx.appointments, ctx.today, ctx.holidays, 7);

  const tables: DataTableSpec[] = [
    {
      name: 'Utilization by doctor',
      columns: [
        { key: 'doctor', label: 'Doctor' },
        { key: 'booked', label: 'Booked hours', align: 'right' },
        { key: 'available', label: 'Available hours', align: 'right' },
        { key: 'util', label: 'Utilization', align: 'right' },
      ],
      rows: util.map((r) => ({ doctor: r.label, booked: (r.bookedMin / 60).toFixed(1), available: (r.availableMin / 60).toFixed(1), util: fmtPct(r.utilization) })),
    },
    {
      name: 'Bookings by weekday and hour',
      columns: [{ key: 'weekday', label: 'Weekday' }, ...hours.map((h) => ({ key: String(h), label: hourLabel(h), align: 'right' as const }))],
      rows: weekdays.map((w) => ({
        weekday: WEEKDAY_NAMES[w],
        ...Object.fromEntries(hours.map((h) => [String(h), heat.find((c) => c.weekday === w && c.hour === h)?.count ?? 0])),
      })),
    },
    {
      name: 'Open capacity next 7 days',
      columns: [
        { key: 'date', label: 'Date' },
        ...ctx.doctors.map((d) => ({ key: d.id, label: d.name, align: 'right' as const })),
        { key: 'total', label: 'Free slots', align: 'right' },
      ],
      rows: capacity.map((c) => ({
        date: c.date,
        ...Object.fromEntries(c.perDoctor.map((p) => [p.doctorId, p.working ? p.free : 'Off'])),
        total: c.free,
      })),
    },
  ];

  return { tables, util, overall: ratio(booked, available), prevOverall, booked, available, heat, weekdays, hours, capacity };
}

export function UtilizationTab({ data, ctx }: { data: UtilizationData; ctx: AnalyticsCtx }) {
  const compare = `vs ${ctx.prevLabel}`;
  const hasBookings = ctx.cur.some(isKept);
  const freeNext7 = data.capacity.reduce((s, c) => s + c.free, 0);
  const busiest = data.heat.reduce((b, c) => (c.count > b.count ? c : b), { weekday: 0, hour: 0, count: 0 });
  // Colour follows the doctor: index in the stable full list, not the filtered one.
  const doctorColor = (id: string) => SERIES_COLORS[Math.max(0, ctx.allDoctors.findIndex((d) => d.id === id)) % SERIES_COLORS.length];
  const stackByDoctor = ctx.doctors.length > 1 && ctx.allDoctors.length <= SERIES_COLORS.length;
  const capSeries = stackByDoctor
    ? ctx.doctors.map((d) => ({ key: d.id, label: shortDoctorName(d.name), color: doctorColor(d.id) }))
    : [{ key: 'free', label: 'Free slots', color: SERIES_COLORS[0] }];
  const capValues = stackByDoctor
    ? Object.fromEntries(ctx.doctors.map((d) => [d.id, data.capacity.map((c) => c.perDoctor.find((p) => p.doctorId === d.id)?.free ?? 0)]))
    : { free: data.capacity.map((c) => c.free) };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        <KpiTile
          label="Utilization"
          value={fmtPct(data.overall)}
          delta={{ change: data.overall === null || data.prevOverall === null ? null : data.overall - data.prevOverall, kind: 'points', upIsGood: true }}
          compareLabel={compare}
          icon={Gauge}
          hint="Booked ÷ available doctor time"
        />
        <KpiTile label="Booked time" value={fmtHours(data.booked)} icon={CalendarClock} hint={`of ${fmtHours(data.available)} available`} />
        <KpiTile label="Idle time" value={fmtHours(Math.max(0, data.available - data.booked))} icon={Grid3x3} hint="Unbooked working time in range" />
        <KpiTile label="Free slots next 7 days" value={freeNext7.toLocaleString('en-IN')} icon={CalendarClock} hint="Bookable from now" />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ChartPanel
          title="Booked vs available time"
          description="Per doctor for the selected range. Includes upcoming bookings; excludes no-shows and cancellations."
          icon={Stethoscope}
          table={data.tables[0]}
          empty={data.util.length === 0 ? <InlineEmpty title="No working time in this range" description="No doctor was scheduled to work on these dates." /> : undefined}
        >
          <HBarList
            ariaLabel="Utilization by doctor"
            rows={data.util.map((r) => ({
              key: r.doctorId,
              label: r.label,
              value: r.utilization ?? 0,
              display: fmtPct(r.utilization),
              sub: `${fmtHours(r.bookedMin)} booked of ${fmtHours(r.availableMin)} available`,
              color: doctorColor(r.doctorId),
            }))}
            max={1}
            reference={{ value: 1, label: 'Fully booked (100%)' }}
          />
        </ChartPanel>

        <ChartPanel
          title="Busiest times"
          description={busiest.count ? `Busiest: ${WEEKDAY_NAMES[busiest.weekday]}s at ${hourLabel(busiest.hour)}` : 'Bookings by weekday and start hour'}
          icon={Grid3x3}
          table={data.tables[1]}
          empty={!hasBookings ? <InlineEmpty title="No bookings in this range" /> : undefined}
        >
          <Heatmap
            rows={data.weekdays.map((w) => ({ key: String(w), label: WEEKDAY_SHORT[w], title: WEEKDAY_NAMES[w] }))}
            cols={data.hours.map((h) => ({ key: String(h), label: hourLabel(h).replace(' AM', 'a').replace(' PM', 'p'), title: `${hourLabel(h)} – ${hourLabel(h + 1)}` }))}
            value={(w, h) => data.heat.find((c) => c.weekday === Number(w) && c.hour === Number(h))?.count ?? 0}
            format={(v) => String(v)}
            ariaLabel={`Bookings heatmap by weekday and hour. ${busiest.count ? `Busiest ${WEEKDAY_NAMES[busiest.weekday]} ${hourLabel(busiest.hour)} with ${busiest.count} bookings.` : ''}`}
          />
        </ChartPanel>
      </div>

      <ChartPanel
        title="Open capacity, next 7 days"
        description="Free bookable slots per day from now — independent of the date range above"
        icon={CalendarClock}
        table={data.tables[2]}
        legend={capSeries.map((s) => ({ label: s.label, color: s.color }))}
        empty={data.capacity.every((c) => c.perDoctor.every((p) => !p.working)) ? <InlineEmpty title="No working days in the next week" /> : undefined}
      >
        <ColumnChart
          labels={data.capacity.map((c) => WEEKDAY_SHORT[weekdayOf(c.date)])}
          titles={data.capacity.map((c) => formatDateShort(c.date))}
          series={capSeries}
          values={capValues}
          stacked={stackByDoctor}
          valueLabels={!stackByDoctor}
          format={(v) => String(Math.round(v))}
          integer
          ariaLabel={`Free slots over the next 7 days: ${data.capacity.map((c) => `${formatDateShort(c.date)} ${c.free}`).join(', ')}`}
        />
      </ChartPanel>
    </div>
  );
}
