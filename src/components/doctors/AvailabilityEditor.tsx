'use client';

import React, { useId } from 'react';
import { Coffee, CopyCheck, Plus, X } from 'lucide-react';
import { FieldError, Toggle, cx } from '@/components/ui/primitives';
import { WEEKDAY_NAMES, WEEKDAY_SHORT, formatTime12 } from '@/lib/dates';
import { WeeklyAvailability } from '@/types/clinic';
import { normalizeWeek, validateAvailability, weeklyHours } from './doctorUtils';

/** Monday first, Sunday last — how clinics read a week. */
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

/**
 * Weekly working-hours editor: one row per weekday with an on/off switch,
 * start/end and an optional break. Controlled; validation is shown when
 * `showErrors` is set (use validateAvailability() to gate saving).
 */
export function AvailabilityEditor({
  value,
  onChange,
  readOnly,
  showErrors,
}: {
  value: WeeklyAvailability[];
  onChange?: (next: WeeklyAvailability[]) => void;
  readOnly?: boolean;
  showErrors?: boolean;
}) {
  const baseId = useId();
  const week = normalizeWeek(value);
  const { days: errors, general } = validateAvailability(week);
  const update = (weekday: number, patch: Partial<WeeklyAvailability>) =>
    onChange?.(week.map((r) => (r.weekday === weekday ? { ...r, ...patch } : r)));

  const copyMondayToWeekdays = () => {
    const mon = week.find((r) => r.weekday === 1);
    if (!mon) return;
    onChange?.(
      week.map((r) =>
        r.weekday >= 2 && r.weekday <= 5
          ? { ...r, enabled: true, start: mon.start, end: mon.end, breakStart: mon.breakStart, breakEnd: mon.breakEnd }
          : r
      )
    );
  };

  if (readOnly) {
    return (
      <ul className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)]">
        {DISPLAY_ORDER.map((wd) => {
          const r = week.find((x) => x.weekday === wd)!;
          return (
            <li key={wd} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
              <span className="w-24 font-semibold text-[var(--text-primary)]">{WEEKDAY_NAMES[wd]}</span>
              {r.enabled ? (
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[var(--text-secondary)] tabular-nums">
                  <span>
                    {formatTime12(r.start)} – {formatTime12(r.end)}
                  </span>
                  {r.breakStart && r.breakEnd && (
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                      <Coffee className="h-3 w-3" aria-hidden="true" />
                      Break {formatTime12(r.breakStart)} – {formatTime12(r.breakEnd)}
                    </span>
                  )}
                </span>
              ) : (
                <span className="text-xs font-medium text-[var(--text-muted)]">Not working</span>
              )}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--text-secondary)]">
          <strong className="text-[var(--text-primary)] tabular-nums">{weeklyHours(week)} h</strong> bookable per week across{' '}
          {week.filter((r) => r.enabled).length} days
        </p>
        <button type="button" onClick={copyMondayToWeekdays} className="btn-secondary h-8 px-3 text-xs">
          <CopyCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Copy Monday to Tue–Fri
        </button>
      </div>
      <ul className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)]">
        {DISPLAY_ORDER.map((wd) => {
          const r = week.find((x) => x.weekday === wd)!;
          const hasBreak = r.breakStart !== undefined || r.breakEnd !== undefined;
          const err = showErrors ? errors[wd] : undefined;
          const rowId = `${baseId}-${wd}`;
          return (
            <li key={wd} className={cx('px-3 py-3 sm:px-4', !r.enabled && 'bg-[var(--bg-canvas)]')}>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
                <div className="w-36 shrink-0">
                  <Toggle
                    id={`${rowId}-on`}
                    checked={r.enabled}
                    onChange={(on) => update(wd, { enabled: on })}
                    label={
                      <>
                        <span className="sm:hidden">{WEEKDAY_SHORT[wd]}</span>
                        <span className="hidden sm:inline">{WEEKDAY_NAMES[wd]}</span>
                      </>
                    }
                  />
                </div>
                {r.enabled ? (
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <label htmlFor={`${rowId}-start`} className="sr-only">
                        {WEEKDAY_NAMES[wd]} start time
                      </label>
                      <input
                        id={`${rowId}-start`}
                        type="time"
                        step={300}
                        value={r.start}
                        onChange={(e) => update(wd, { start: e.target.value })}
                        aria-invalid={Boolean(err) || undefined}
                        className="field w-[7.5rem] tabular-nums"
                      />
                      <span className="text-xs text-[var(--text-muted)]" aria-hidden="true">
                        to
                      </span>
                      <label htmlFor={`${rowId}-end`} className="sr-only">
                        {WEEKDAY_NAMES[wd]} end time
                      </label>
                      <input
                        id={`${rowId}-end`}
                        type="time"
                        step={300}
                        value={r.end}
                        onChange={(e) => update(wd, { end: e.target.value })}
                        aria-invalid={Boolean(err) || undefined}
                        className="field w-[7.5rem] tabular-nums"
                      />
                    </div>
                    {hasBreak ? (
                      <div className="flex items-center gap-1.5 rounded-xl bg-amber-50/70 py-1 pr-1 pl-2.5 dark:bg-amber-950/30">
                        <Coffee className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300" aria-hidden="true" />
                        <label htmlFor={`${rowId}-bs`} className="sr-only">
                          {WEEKDAY_NAMES[wd]} break start
                        </label>
                        <input
                          id={`${rowId}-bs`}
                          type="time"
                          step={300}
                          value={r.breakStart ?? ''}
                          onChange={(e) => update(wd, { breakStart: e.target.value })}
                          className="field h-8 w-[7rem] tabular-nums"
                        />
                        <span className="text-xs text-[var(--text-muted)]" aria-hidden="true">
                          –
                        </span>
                        <label htmlFor={`${rowId}-be`} className="sr-only">
                          {WEEKDAY_NAMES[wd]} break end
                        </label>
                        <input
                          id={`${rowId}-be`}
                          type="time"
                          step={300}
                          value={r.breakEnd ?? ''}
                          onChange={(e) => update(wd, { breakEnd: e.target.value })}
                          className="field h-8 w-[7rem] tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => update(wd, { breakStart: undefined, breakEnd: undefined })}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
                          aria-label={`Remove ${WEEKDAY_NAMES[wd]} break`}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => update(wd, { breakStart: '13:00', breakEnd: '14:00' })}
                        className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--brand-soft)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add break
                      </button>
                    )}
                  </div>
                ) : (
                  <span className="text-xs font-medium text-[var(--text-muted)]">Not working</span>
                )}
              </div>
              <FieldError>{err}</FieldError>
            </li>
          );
        })}
      </ul>
      {showErrors && general && <FieldError>{general}</FieldError>}
    </div>
  );
}
