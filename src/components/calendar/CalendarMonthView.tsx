'use client';

import React, { useMemo } from 'react';
import { PartyPopper } from 'lucide-react';
import { Appointment } from '@/types/clinic';
import { useClinic } from '@/context/ClinicContext';
import { addDaysISO, daysInMonth, diffDaysISO, formatDateLong, parseISODate, startOfMonthISO, startOfWeekISO, WEEKDAY_SHORT } from '@/lib/dates';
import { findHoliday, isActiveAppointment } from '@/lib/scheduling';
import { cx } from '@/components/ui/primitives';

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function CalendarMonthView({
  date,
  doctorIds,
  onPickDay,
}: {
  date: string;
  /** Doctors to count (already filtered). */
  doctorIds: string[];
  onPickDay: (date: string) => void;
}) {
  const { today, holidays, appointments } = useClinic();
  const monthStart = startOfMonthISO(date);
  const monthKey = monthStart.slice(0, 7);
  const gridStart = startOfWeekISO(monthStart);
  const lastDay = addDaysISO(monthStart, daysInMonth(monthStart) - 1);
  const totalDays = Math.ceil((diffDaysISO(lastDay, gridStart) + 1) / 7) * 7;

  const counts = useMemo(() => {
    const map = new Map<string, { total: number; firstVisits: number }>();
    const ids = new Set(doctorIds);
    appointments.forEach((a: Appointment) => {
      if (!ids.has(a.doctorId) || !isActiveAppointment(a)) return;
      const entry = map.get(a.date) ?? { total: 0, firstVisits: 0 };
      entry.total += 1;
      if (a.isFirstVisit) entry.firstVisits += 1;
      map.set(a.date, entry);
    });
    return map;
  }, [appointments, doctorIds]);

  const days = Array.from({ length: totalDays }, (_, i) => addDaysISO(gridStart, i));
  const max = Math.max(1, ...days.filter((d) => d.startsWith(monthKey)).map((d) => counts.get(d)?.total ?? 0));
  const monthTotal = days.filter((d) => d.startsWith(monthKey)).reduce((s, d) => s + (counts.get(d)?.total ?? 0), 0);

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 sm:p-3">
      <p className="sr-only" aria-live="polite">
        {monthTotal} appointments this month
      </p>
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="grid" aria-label="Month overview">
        <div role="row" className="contents">
          {WEEK_ORDER.map((wd) => (
            <div
              key={wd}
              role="columnheader"
              className="pb-1 text-center text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase sm:text-[11px]"
            >
              {WEEKDAY_SHORT[wd]}
            </div>
          ))}
        </div>
        {Array.from({ length: totalDays / 7 }, (_, week) => (
          <div role="row" className="contents" key={week}>
            {days.slice(week * 7, week * 7 + 7).map((day) => {
              const inMonth = day.startsWith(monthKey);
              const holiday = findHoliday(day, holidays);
              const c = counts.get(day)?.total ?? 0;
              const isToday = day === today;
              const heat = inMonth && c > 0 ? Math.round(8 + (c / max) * 34) : 0;
              return (
                <div role="gridcell" key={day} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onPickDay(day)}
                    aria-label={`${formatDateLong(day)}: ${c} appointment${c === 1 ? '' : 's'}${holiday ? `, ${holiday.name} (clinic closed)` : ''}`}
                    aria-current={isToday ? 'date' : undefined}
                    className={cx(
                      'flex h-full min-h-[58px] w-full min-w-0 flex-col items-stretch gap-1 rounded-xl border p-1.5 text-left transition hover:border-[var(--brand-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-primary)] sm:min-h-[92px] sm:p-2',
                      isToday ? 'border-[var(--brand-primary)]' : 'border-[var(--border-subtle)]',
                      !inMonth && 'opacity-45'
                    )}
                    style={{
                      backgroundColor: heat ? `color-mix(in srgb, var(--brand-primary) ${heat}%, var(--bg-surface))` : undefined,
                    }}
                  >
                    <span className="flex items-center justify-between gap-1">
                      <span
                        className={cx(
                          'inline-flex h-6 min-w-6 items-center justify-center rounded-full text-xs font-bold tabular-nums',
                          isToday ? 'bg-[var(--brand-primary)] px-1 text-white' : 'text-[var(--text-primary)]'
                        )}
                      >
                        {parseISODate(day).getDate()}
                      </span>
                      {holiday && (
                        <PartyPopper className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-300" aria-hidden="true" />
                      )}
                    </span>
                    {holiday && (
                      <span className="hidden truncate rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 sm:block dark:bg-rose-950/50 dark:text-rose-300">
                        {holiday.name}
                      </span>
                    )}
                    {c > 0 && (
                      <span className="mt-auto text-[11px] font-semibold text-[var(--text-primary)] tabular-nums">
                        {c}
                        <span className="hidden font-medium text-[var(--text-secondary)] sm:inline"> appt{c === 1 ? '' : 's'}</span>
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[var(--text-secondary)]">
        <span>
          <span className="font-semibold text-[var(--text-primary)] tabular-nums">{monthTotal}</span> appointments this month
        </span>
        <span className="flex items-center gap-1.5" aria-hidden="true">
          Fewer
          {[8, 18, 28, 42].map((h) => (
            <span
              key={h}
              className="h-3 w-5 rounded border border-[var(--border-subtle)]"
              style={{ backgroundColor: `color-mix(in srgb, var(--brand-primary) ${h}%, var(--bg-surface))` }}
            />
          ))}
          More
        </span>
      </div>
    </div>
  );
}
