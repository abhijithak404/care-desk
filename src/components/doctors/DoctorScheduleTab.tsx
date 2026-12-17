'use client';

import React, { useMemo, useState } from 'react';
import { CalendarDays, CalendarOff, Coffee } from 'lucide-react';
import { Card, CardHeader, EmptyState, Toggle, cx } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { useClinic } from '@/context/ClinicContext';
import { addDaysISO, formatDateShort, formatTime12, minutesToTime, relativeDayLabel, timeToMinutes } from '@/lib/dates';
import { getDoctorDayWindow, isActiveAppointment } from '@/lib/scheduling';
import { Doctor } from '@/types/clinic';

const DAYS = 14;

export function DoctorScheduleTab({ doctor }: { doctor: Doctor }) {
  const { appointments, today, holidays } = useClinic();
  const { openAppointment } = useWorkspace();
  const [hideClosed, setHideClosed] = useState(true);

  const days = useMemo(() => {
    const end = addDaysISO(today, DAYS - 1);
    const mine = appointments.filter((a) => a.doctorId === doctor.id && a.date >= today && a.date <= end);
    return Array.from({ length: DAYS }, (_, i) => {
      const date = addDaysISO(today, i);
      const list = mine
        .filter((a) => a.date === date && (!hideClosed || !['cancelled', 'rescheduled'].includes(a.status)))
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
      return { date, list, window: getDoctorDayWindow(doctor, date, holidays) };
    });
  }, [appointments, doctor, hideClosed, holidays, today]);

  const total = days.reduce((s, d) => s + d.list.filter((a) => isActiveAppointment(a)).length, 0);

  return (
    <Card>
      <CardHeader
        icon={CalendarDays}
        title="Next 14 days"
        description={`${total} booked ${total === 1 ? 'appointment' : 'appointments'}`}
        actions={
          <div className="w-52">
            <Toggle checked={hideClosed} onChange={setHideClosed} label={<span className="text-xs">Hide cancelled</span>} />
          </div>
        }
      />
      {total === 0 && days.every((d) => d.list.length === 0) && (
        <EmptyState compact icon={CalendarDays} title="Nothing booked in the next two weeks" />
      )}
      <ol className="space-y-3">
        {days.map(({ date, list, window: dw }) => (
          <li key={date} className="rounded-2xl border border-[var(--border-subtle)]">
            <div
              className={cx(
                'flex flex-wrap items-center justify-between gap-2 rounded-t-2xl px-4 py-2.5',
                dw.working ? 'bg-[var(--bg-muted)]' : 'bg-[var(--bg-canvas)]',
                list.length === 0 && 'rounded-b-2xl'
              )}
            >
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {relativeDayLabel(date, today)}
                {relativeDayLabel(date, today) !== formatDateShort(date) && (
                  <span className="ml-1.5 font-normal text-[var(--text-muted)]">{formatDateShort(date)}</span>
                )}
              </h3>
              <span className="flex items-center gap-2 text-xs text-[var(--text-secondary)] tabular-nums">
                {dw.working ? (
                  <>
                    {formatTime12(minutesToTime(dw.start))} – {formatTime12(minutesToTime(dw.end))}
                    {dw.breaks.length > 0 && <Coffee className="h-3 w-3 text-[var(--text-muted)]" aria-label="Includes a break" />}
                    {dw.modified && <span className="font-semibold text-amber-700 dark:text-amber-300">Changed</span>}
                    <span className="text-[var(--text-muted)]">· {list.filter((a) => isActiveAppointment(a)).length} booked</span>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                    <CalendarOff className="h-3 w-3" aria-hidden="true" />
                    {dw.reason}
                  </span>
                )}
              </span>
            </div>
            {list.length > 0 && (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {list.map((a) => (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() => openAppointment(a.id)}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-[var(--bg-muted)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
                    >
                      <span className="w-16 shrink-0 text-xs font-semibold text-[var(--text-primary)] tabular-nums">{formatTime12(a.startTime)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-[var(--text-primary)]">
                          {a.patientName}
                          <span className="ml-1.5 text-xs font-normal text-[var(--text-muted)]">{a.tokenNo}</span>
                        </span>
                        <span className="block truncate text-xs text-[var(--text-muted)]">
                          {a.type} · {a.durationMin} min · {a.reason}
                        </span>
                      </span>
                      <StatusBadge status={a.status} compact />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
