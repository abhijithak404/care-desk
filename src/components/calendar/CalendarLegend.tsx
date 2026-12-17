'use client';

import React from 'react';
import { Repeat, Sparkles } from 'lucide-react';
import { AppointmentStatus, AppointmentTypeConfig } from '@/types/clinic';
import { STATUS_META } from '@/lib/permissions';
import { HATCH_STYLE, StatusIcon } from './calendar-utils';

const LEGEND_STATUSES: AppointmentStatus[] = ['scheduled', 'confirmed', 'waiting', 'in_consultation', 'completed', 'no_show'];

export function CalendarLegend({ types, canMove }: { types: AppointmentTypeConfig[]; canMove: boolean }) {
  return (
    <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
      <h2 className="sr-only">Legend</h2>
      <div className="flex flex-col gap-3 text-[11px] text-[var(--text-secondary)] md:flex-row md:flex-wrap md:items-center md:gap-x-6">
        <ul className="flex flex-wrap items-center gap-x-3 gap-y-1.5" aria-label="Appointment types">
          {types
            .filter((t) => t.isActive)
            .map((t) => (
              <li key={t.id} className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-[4px] border-l-[3px]" style={{ borderLeftColor: t.color, backgroundColor: `color-mix(in srgb, ${t.color} 18%, var(--bg-surface))` }} />
                {t.name}
              </li>
            ))}
        </ul>
        <ul className="flex flex-wrap items-center gap-x-3 gap-y-1.5" aria-label="Statuses">
          {LEGEND_STATUSES.map((s) => (
            <li key={s} className="flex items-center gap-1">
              <StatusIcon status={s} className={`h-3.5 w-3.5 ${STATUS_META[s].textClass}`} />
              {STATUS_META[s].label}
            </li>
          ))}
        </ul>
        <ul className="flex flex-wrap items-center gap-x-3 gap-y-1.5" aria-label="Markers">
          <li className="flex items-center gap-1.5">
            <span className="h-3 w-5 rounded-[4px] border border-[var(--border-subtle)]" style={HATCH_STYLE} />
            Break / unavailable
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-0.5 w-5 rounded bg-rose-500" />
            Now
          </li>
          <li className="flex items-center gap-1">
            <Sparkles className="h-3.5 w-3.5 text-violet-600 dark:text-violet-300" aria-hidden="true" />
            First visit
          </li>
          <li className="flex items-center gap-1">
            <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
            Recurring
          </li>
        </ul>
        {canMove && (
          <p className="text-[var(--text-muted)] md:ml-auto">
            Drag a block to move it, drag its bottom edge to change length. Or open it and choose Reschedule.
          </p>
        )}
      </div>
    </div>
  );
}
