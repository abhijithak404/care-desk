'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CalendarOff, CalendarPlus, Repeat, Trash2 } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { Alert, Card, CardHeader, EmptyState, FieldError, Pill, Segmented, cx } from '@/components/ui/primitives';
import { diffDaysISO, formatDateLong, relativeDayLabel, weekdayOf, WEEKDAY_NAMES } from '@/lib/dates';
import { ClinicHoliday } from '@/types/clinic';
import { ReadOnlyNotice, SectionIntro, TextField } from './shared';

/** Next date a holiday falls on (recurring ones roll forward a year). */
function nextOccurrence(h: ClinicHoliday, today: string): string {
  if (!h.recurring || h.date >= today) return h.date;
  const [, m, d] = h.date.split('-');
  const year = Number(today.slice(0, 4));
  const thisYear = `${year}-${m}-${d}`;
  return thisYear >= today ? thisYear : `${year + 1}-${m}-${d}`;
}

export function HolidaysSection() {
  const { holidays, today, permissions, addHoliday, removeHoliday, pushToast } = useClinic();
  const canEdit = permissions.canManageSettings;
  const [view, setView] = useState<'upcoming' | 'past'>('upcoming');
  const [date, setDate] = useState('');
  const [name, setName] = useState('');
  const [recurring, setRecurring] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<{ name: string; date: string; count: number } | null>(null);

  const { upcoming, past } = useMemo(() => {
    const withNext = holidays.map((h) => ({ h, next: nextOccurrence(h, today) }));
    return {
      upcoming: withNext.filter((x) => x.next >= today).sort((a, b) => a.next.localeCompare(b.next)),
      past: withNext.filter((x) => x.next < today).sort((a, b) => b.next.localeCompare(a.next)),
    };
  }, [holidays, today]);

  const errors: { date?: string; name?: string } = {};
  if (!date) errors.date = 'Pick a date.';
  else if (date < today) errors.date = 'Pick today or a future date.';
  else if (holidays.some((h) => h.date === date)) errors.date = 'There is already a closure on this date.';
  if (!name.trim()) errors.name = 'Give the closure a name, e.g. “Staff training day”.';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (errors.date || errors.name) return;
    const { affected } = addHoliday({ date, name: name.trim(), recurring });
    setResult({ name: name.trim(), date, count: affected.length });
    setDate('');
    setName('');
    setRecurring(false);
    setSubmitted(false);
  };

  const remove = (h: ClinicHoliday) => {
    removeHoliday(h.id);
    if (result?.date === h.date) setResult(null);
    pushToast({
      title: 'Closure removed',
      description: `${h.name} · the clinic is bookable that day again.`,
      variant: 'info',
      undoLabel: 'Undo',
      onUndo: () => addHoliday({ date: h.date, name: h.name, recurring: h.recurring }),
    });
  };

  const rows = view === 'upcoming' ? upcoming : past;

  return (
    <div className="space-y-5">
      <SectionIntro title="Holidays & closures" description="Clinic-wide closed days. No slots are offered on these dates." />
      {!canEdit && <ReadOnlyNotice>Only an administrator can add or remove closures.</ReadOnlyNotice>}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">Closures</h3>
            <Segmented
              label="Show closures"
              size="sm"
              value={view}
              onChange={setView}
              options={[
                { value: 'upcoming', label: 'Upcoming', count: upcoming.length },
                { value: 'past', label: 'Past', count: past.length },
              ]}
            />
          </div>
          {rows.length === 0 ? (
            <EmptyState
              icon={CalendarOff}
              compact
              title={view === 'upcoming' ? 'No upcoming closures' : 'No past closures'}
              description={view === 'upcoming' ? 'Add public holidays and planned closures so patients cannot book them.' : undefined}
            />
          ) : (
            <ul className="space-y-2">
              {rows.map(({ h, next }) => {
                const days = diffDaysISO(next, today);
                return (
                  <li
                    key={h.id}
                    className={cx(
                      'flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] px-4 py-3',
                      view === 'past' && 'opacity-75'
                    )}
                  >
                    <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-[var(--bg-muted)] text-center">
                      <span className="text-[10px] font-semibold text-[var(--text-muted)] uppercase">
                        {new Date(`${next}T00:00:00`).toLocaleString('en-IN', { month: 'short' })}
                      </span>
                      <span className="text-base leading-none font-bold text-[var(--text-primary)] tabular-nums">{Number(next.slice(8))}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{h.name}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-secondary)]">
                        <span>{WEEKDAY_NAMES[weekdayOf(next)]}, {formatDateLong(next)}</span>
                        {view === 'upcoming' && days >= 0 && days <= 30 && <Pill tone="amber">{relativeDayLabel(next, today)}</Pill>}
                        {h.recurring && (
                          <Pill tone="sky">
                            <Repeat className="h-3 w-3" aria-hidden="true" />
                            Every year
                          </Pill>
                        )}
                      </p>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => remove(h)}
                        aria-label={`Remove ${h.name}`}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {canEdit && (
          <Card className="self-start">
            <CardHeader icon={CalendarPlus} title="Add closure" description="Booked patients on that day are listed for rescheduling." />
            <form onSubmit={submit} noValidate className="space-y-4">
              <TextField id="hol-date" label="Date" type="date" required value={date} onChange={setDate} error={submitted ? errors.date : undefined} />
              <TextField id="hol-name" label="Name" required value={name} onChange={setName} error={submitted ? errors.name : undefined} placeholder="e.g. Thanksgiving" maxLength={60} />
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--text-primary)]">
                <input type="checkbox" className="h-4 w-4 accent-[var(--brand-primary)]" checked={recurring} onChange={(e) => setRecurring(e.target.checked)} />
                Repeats every year
              </label>
              {submitted && (errors.date || errors.name) && <FieldError>Check the fields above.</FieldError>}
              <button type="submit" className="btn-primary h-10 w-full px-4 text-sm">
                Add closure
              </button>
            </form>
            {result && (
              <div className="mt-4" aria-live="polite">
                {result.count > 0 ? (
                  <Alert tone="amber" icon={AlertTriangle}>
                    <p className="font-semibold">
                      {result.count} booked appointment{result.count === 1 ? '' : 's'} on {formatDateLong(result.date)} need{result.count === 1 ? 's' : ''} rescheduling.
                    </p>
                    <Link href={`/appointments?date=${result.date}`} className="mt-1 inline-block underline underline-offset-2">
                      Open appointments for that day
                    </Link>
                  </Alert>
                ) : (
                  <Alert tone="brand">
                    {result.name} added. No booked appointments were affected.
                  </Alert>
                )}
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
