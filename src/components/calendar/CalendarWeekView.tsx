'use client';

import React, { useMemo } from 'react';
import { Appointment, Doctor } from '@/types/clinic';
import { useClinic } from '@/context/ClinicContext';
import { addDaysISO, formatDateShort, parseISODate, startOfWeekISO, WEEKDAY_SHORT, weekdayOf } from '@/lib/dates';
import { findHoliday, getDoctorDayWindow, isActiveAppointment } from '@/lib/scheduling';
import { cx } from '@/components/ui/primitives';
import { GridColumn, TimeGrid } from './TimeGrid';
import { GridActions } from './CalendarDayView';
import { gridRangeFor } from './calendar-utils';

export function CalendarWeekView({
  date,
  doctor,
  appointments,
  actions,
  onPickDay,
}: {
  date: string;
  doctor: Doctor;
  appointments: Appointment[];
  actions: GridActions;
  onPickDay: (date: string) => void;
}) {
  const { today, holidays, appointmentTypes, permissions, appointments: allAppointments } = useClinic();
  const weekStart = startOfWeekISO(date);

  const columns = useMemo<GridColumn[]>(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const day = addDaysISO(weekStart, i);
        const w = getDoctorDayWindow(doctor, day, holidays);
        const holiday = findHoliday(day, holidays);
        const count = allAppointments.filter((a) => a.doctorId === doctor.id && a.date === day && isActiveAppointment(a)).length;
        const isToday = day === today;
        return {
          key: day,
          doctor,
          date: day,
          header: (
            <button
              type="button"
              onClick={() => onPickDay(day)}
              aria-label={`Open day view for ${formatDateShort(day)}`}
              className="flex w-full min-w-0 flex-col items-center gap-0.5 px-1 py-2 text-center transition hover:bg-[var(--bg-muted)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
            >
              <span className="text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                {WEEKDAY_SHORT[weekdayOf(day)]}
              </span>
              <span
                className={cx(
                  'inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold tabular-nums',
                  isToday ? 'bg-[var(--brand-primary)] text-white' : 'text-[var(--text-primary)]'
                )}
              >
                {parseISODate(day).getDate()}
              </span>
              <span className="max-w-full truncate text-[10px] text-[var(--text-secondary)]">
                {holiday ? holiday.name : w.working ? `${count} booked` : 'Off'}
              </span>
            </button>
          ),
        };
      }),
    [allAppointments, doctor, holidays, onPickDay, today, weekStart]
  );

  const { startMin, endMin } = useMemo(() => gridRangeFor(columns, appointments, holidays), [appointments, columns, holidays]);

  return (
    <TimeGrid
      label={`Week schedule for ${doctor.name}`}
      columns={columns}
      appointments={appointments}
      allAppointments={allAppointments}
      appointmentTypes={appointmentTypes}
      holidays={holidays}
      startMin={startMin}
      endMin={endMin}
      today={today}
      nowMin={actions.nowMin}
      canCreate={permissions.canCreateAppointments}
      minColumnWidth={118}
      scrollKey={`week-${weekStart}-${doctor.id}`}
      onSlotClick={actions.onSlotClick}
      onOpen={actions.onOpen}
      onMove={actions.onMove}
      onResize={actions.onResize}
    />
  );
}
