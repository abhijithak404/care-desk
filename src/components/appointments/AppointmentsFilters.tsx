'use client';

import React from 'react';
import { Search, X } from 'lucide-react';
import { AppointmentStatus, AppointmentTypeConfig, BookingSource, Doctor } from '@/types/clinic';
import { SOURCE_META, STATUS_META } from '@/lib/permissions';
import { Segmented, cx } from '@/components/ui/primitives';
import { AppointmentFilters, FILTER_STATUSES, RANGE_PRESETS, RangePreset } from './appointment-filters';

export function AppointmentsFilters({
  filters,
  onChange,
  onReset,
  canReset,
  doctors,
  types,
  statusCounts,
}: {
  filters: AppointmentFilters;
  onChange: (patch: Partial<AppointmentFilters>) => void;
  onReset: () => void;
  canReset: boolean;
  doctors: Doctor[];
  types: AppointmentTypeConfig[];
  /** Count per status within the current date/doctor scope. */
  statusCounts: Record<AppointmentStatus, number>;
}) {
  const toggleStatus = (s: AppointmentStatus) =>
    onChange({ statuses: filters.statuses.includes(s) ? filters.statuses.filter((x) => x !== s) : [...filters.statuses, s] });

  return (
    <div className="space-y-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-xs sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented<RangePreset>
          label="Date range"
          size="sm"
          value={filters.preset}
          onChange={(preset) => onChange({ preset })}
          options={RANGE_PRESETS}
        />
        {filters.preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="apt-from" className="sr-only">
              From date
            </label>
            <input
              id="apt-from"
              type="date"
              className="field h-8 w-auto text-xs"
              value={filters.from}
              onChange={(e) => onChange({ from: e.target.value })}
            />
            <span className="text-xs text-[var(--text-muted)]" aria-hidden="true">
              to
            </span>
            <label htmlFor="apt-to" className="sr-only">
              To date
            </label>
            <input
              id="apt-to"
              type="date"
              className="field h-8 w-auto text-xs"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(e) => onChange({ to: e.target.value })}
            />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
        <div className="relative min-w-0">
          <label htmlFor="apt-search" className="sr-only">
            Search appointments
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
          <input
            id="apt-search"
            type="search"
            className="field pr-9 pl-9"
            placeholder="Search patient, token or phone"
            value={filters.search}
            onChange={(e) => onChange({ search: e.target.value })}
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => onChange({ search: '' })}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="min-w-0">
          <label htmlFor="apt-doctor" className="sr-only">
            Doctor
          </label>
          <select id="apt-doctor" className="field" value={filters.doctorId} onChange={(e) => onChange({ doctorId: e.target.value })}>
            <option value="all">All doctors</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <label htmlFor="apt-type" className="sr-only">
            Appointment type
          </label>
          <select id="apt-type" className="field" value={filters.type} onChange={(e) => onChange({ type: e.target.value })}>
            <option value="all">All types</option>
            {types.map((t) => (
              <option key={t.id} value={t.name}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <label htmlFor="apt-source" className="sr-only">
            Booking source
          </label>
          <select
            id="apt-source"
            className="field"
            value={filters.source}
            onChange={(e) => onChange({ source: e.target.value as BookingSource | 'all' })}
          >
            <option value="all">All sources</option>
            {(Object.keys(SOURCE_META) as BookingSource[]).map((s) => (
              <option key={s} value={s}>
                {SOURCE_META[s].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by status">
        {FILTER_STATUSES.map((s) => {
          const on = filters.statuses.includes(s);
          return (
            <button
              key={s}
              type="button"
              aria-pressed={on}
              onClick={() => toggleStatus(s)}
              className={cx('chip h-8 gap-1.5', on && 'chip-on')}
            >
              <span className={cx('h-2 w-2 rounded-full', STATUS_META[s].dotClass)} aria-hidden="true" />
              {STATUS_META[s].label}
              <span className="text-[10px] text-[var(--text-muted)] tabular-nums">{statusCounts[s] ?? 0}</span>
            </button>
          );
        })}
        {canReset && (
          <button
            type="button"
            onClick={onReset}
            className="ml-auto inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--brand-soft)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}
