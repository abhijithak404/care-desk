'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Phone, UserCheck, UserX } from 'lucide-react';
import { Appointment } from '@/types/clinic';
import { useClinic } from '@/context/ClinicContext';
import { formatTime12, minutesUntil } from '@/lib/dates';
import { Avatar, Pill } from '@/components/ui/primitives';

const VISIBLE = 4;

/** Re-render every 30s so "minutes late" stays current. */
function useTick(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return tick;
}

/**
 * Today's no-show suggestions (spec: suggested after the grace period for
 * patients who have not checked in; staff must confirm) and late cancellations.
 */
export function NeedsAttention({ doctorId, onOpen }: { doctorId: string; onOpen: (id: string) => void }) {
  const { todayAppointments, settings, permissions, updateAppointmentStatus } = useClinic();
  const tick = useTick();
  const [expanded, setExpanded] = useState(false);
  const canAct = permissions.canManageQueue;

  const scoped = useMemo(
    () => (doctorId === 'all' ? todayAppointments : todayAppointments.filter((a) => a.doctorId === doctorId)),
    [doctorId, todayAppointments]
  );

  const overdue = useMemo(() => {
    void tick;
    return scoped
      .filter((a) => (a.status === 'scheduled' || a.status === 'confirmed') && !a.arrivedAt)
      .map((a) => ({ a, late: -minutesUntil(a.date, a.startTime) }))
      .filter((x) => x.late > settings.noShowGraceMin)
      .sort((x, y) => y.late - x.late);
  }, [scoped, settings.noShowGraceMin, tick]);

  const lateCancellations = scoped.filter((a) => a.status === 'cancelled' && a.isLateCancellation).length;

  if (overdue.length === 0 && lateCancellations === 0) return null;

  const shown = expanded ? overdue : overdue.slice(0, VISIBLE);

  return (
    <section
      aria-labelledby="attention-title"
      className="rounded-3xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-800/60 dark:bg-amber-950/30"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="attention-title" className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-100">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          Needs attention today
        </h2>
        <div className="flex flex-wrap items-center gap-1.5">
          {overdue.length > 0 && (
            <Pill tone="amber">
              {overdue.length} not arrived · {settings.noShowGraceMin}+ min late
            </Pill>
          )}
          {lateCancellations > 0 && (
            <Pill tone="rose">
              {lateCancellations} late cancellation{lateCancellations === 1 ? '' : 's'}
            </Pill>
          )}
        </div>
      </div>

      {overdue.length > 0 && (
        <>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {shown.map(({ a, late }) => (
              <OverdueItem key={a.id} a={a} late={late} canAct={canAct} onOpen={onOpen} onStatus={updateAppointmentStatus} />
            ))}
          </ul>
          {overdue.length > VISIBLE && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="mt-2 text-xs font-semibold text-amber-800 hover:underline dark:text-amber-200"
            >
              {expanded ? 'Show fewer' : `Show all ${overdue.length}`}
            </button>
          )}
        </>
      )}
    </section>
  );
}

function OverdueItem({
  a,
  late,
  canAct,
  onOpen,
  onStatus,
}: {
  a: Appointment;
  late: number;
  canAct: boolean;
  onOpen: (id: string) => void;
  onStatus: (id: string, status: Appointment['status']) => void;
}) {
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-2xl border border-amber-200/80 bg-[var(--bg-surface)] p-3 dark:border-amber-800/50">
      <div className="flex min-w-0 items-center gap-2.5">
        <Avatar name={a.patientName} size={32} />
        <button type="button" onClick={() => onOpen(a.id)} className="min-w-0 flex-1 text-left">
          <span className="block truncate text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)]">
            {a.patientName}
          </span>
          <span className="block truncate text-xs text-[var(--text-muted)]">
            {formatTime12(a.startTime)} · {a.doctorName}
          </span>
        </button>
        <span className="shrink-0 text-xs font-bold text-amber-700 tabular-nums dark:text-amber-300">{late} min late</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <a href={`tel:${a.patientPhone.replace(/[^\d+]/g, '')}`} className="btn-secondary h-8 px-3 text-xs">
          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
          Call patient
        </a>
        {canAct && (
          <>
            <button type="button" onClick={() => onStatus(a.id, 'waiting')} className="btn-secondary h-8 px-3 text-xs">
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Check in
            </button>
            <button
              type="button"
              onClick={() => onStatus(a.id, 'no_show')}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
            >
              <UserX className="h-3.5 w-3.5" aria-hidden="true" />
              Mark no-show
            </button>
          </>
        )}
      </div>
    </li>
  );
}
