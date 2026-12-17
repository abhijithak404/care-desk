'use client';

import React, { useMemo } from 'react';
import { CalendarOff, Timer } from 'lucide-react';
import { Appointment, Doctor } from '@/types/clinic';
import { useClinic } from '@/context/ClinicContext';
import { getDoctorSlots, isActiveAppointment } from '@/lib/scheduling';
import { Avatar, Pill } from '@/components/ui/primitives';
import { GridColumn, TimeGrid } from './TimeGrid';
import { gridRangeFor } from './calendar-utils';

export interface GridActions {
  nowMin: number;
  onSlotClick: (doctor: Doctor, date: string, time: string) => void;
  onOpen: (appointmentId: string) => void;
  onMove: (appointment: Appointment, next: { date: string; startTime: string; doctorId: string }) => void;
  onResize: (appointment: Appointment, durationMin: number) => void;
}

export function CalendarDayView({
  date,
  doctors,
  appointments,
  actions,
}: {
  date: string;
  doctors: Doctor[];
  /** Calendar-visible appointments (already filtered). */
  appointments: Appointment[];
  actions: GridActions;
}) {
  const { today, holidays, appointmentTypes, permissions, appointments: allAppointments } = useClinic();

  const columns = useMemo<GridColumn[]>(
    () =>
      doctors.map((doctor) => {
        const mine = allAppointments.filter((a) => a.doctorId === doctor.id && a.date === date && isActiveAppointment(a));
        const { window, slots } = getDoctorSlots(doctor, date, { appointments: allAppointments, holidays });
        const free = slots.filter((s) => s.status === 'free').length;
        const delayed = date === today && doctor.delayMinutes > 0;
        return {
          key: doctor.id,
          doctor,
          date,
          header: (
            <div className="flex min-w-0 flex-col gap-1.5 px-2.5 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <Avatar name={doctor.name} src={doctor.avatarUrl} size={28} />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[var(--text-primary)]">{doctor.name}</p>
                  <p className="truncate text-[10px] text-[var(--text-muted)]">
                    {doctor.specialty} · {doctor.room}
                  </p>
                </div>
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-1 text-[10px]">
                {window.working ? (
                  <>
                    <span className="rounded-full bg-[var(--bg-muted)] px-1.5 py-px font-semibold text-[var(--text-secondary)] tabular-nums">
                      {mine.length} booked
                    </span>
                    <span className="rounded-full bg-[var(--brand-soft)] px-1.5 py-px font-semibold text-[var(--brand-primary)] tabular-nums">
                      {free} free
                    </span>
                  </>
                ) : (
                  <Pill tone="slate" className="text-[10px]!">
                    <CalendarOff className="h-3 w-3" aria-hidden="true" />
                    Off
                  </Pill>
                )}
                {delayed && (
                  <Pill tone="amber" className="text-[10px]!">
                    <Timer className="h-3 w-3" aria-hidden="true" />
                    {doctor.delayMinutes} min late
                  </Pill>
                )}
              </div>
            </div>
          ),
        };
      }),
    [allAppointments, date, doctors, holidays, today]
  );

  const { startMin, endMin } = useMemo(() => gridRangeFor(columns, appointments, holidays), [appointments, columns, holidays]);

  return (
    <TimeGrid
      label={`Day schedule, ${doctors.length} doctors`}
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
      minColumnWidth={176}
      scrollKey={`day-${date}`}
      onSlotClick={actions.onSlotClick}
      onOpen={actions.onOpen}
      onMove={actions.onMove}
      onResize={actions.onResize}
    />
  );
}
