'use client';

/**
 * Shared time grid used by the day view (one column per doctor) and the week
 * view (one column per day). Handles slot clicks, drag & drop rescheduling,
 * duration resize, working-hours shading and the "now" line.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { Appointment, AppointmentTypeConfig, ClinicHoliday, Doctor } from '@/types/clinic';
import { DoctorDayWindow, findConflict, getDoctorDayWindow } from '@/lib/scheduling';
import { formatTime12, minutesToTime, timeToMinutes } from '@/lib/dates';
import { cx } from '@/components/ui/primitives';
import { AppointmentBlock } from './AppointmentBlock';
import {
  DROP_SNAP_MIN,
  HATCH_STYLE,
  MIN_DURATION,
  PX_PER_MIN,
  RESIZE_SNAP_MIN,
  ROW_MIN,
  hourLabel,
  isMovable,
  layoutLanes,
} from './calendar-utils';

export interface GridColumn {
  key: string;
  doctor: Doctor;
  date: string;
  header: React.ReactNode;
}

interface TimeGridProps {
  label: string;
  columns: GridColumn[];
  appointments: Appointment[];
  /** Every appointment (used for conflict previews). */
  allAppointments: Appointment[];
  appointmentTypes: AppointmentTypeConfig[];
  holidays: ClinicHoliday[];
  startMin: number;
  endMin: number;
  today: string;
  nowMin: number;
  canCreate: boolean;
  minColumnWidth: number;
  /** Changing this re-runs the auto-scroll (e.g. view + date). */
  scrollKey: string;
  onSlotClick: (doctor: Doctor, date: string, time: string) => void;
  onOpen: (appointmentId: string) => void;
  onMove: (appointment: Appointment, next: { date: string; startTime: string; doctorId: string }) => void;
  onResize: (appointment: Appointment, durationMin: number) => void;
}

interface DragInfo {
  appointment: Appointment;
  offsetMin: number;
}

interface DropPreview {
  columnKey: string;
  startMin: number;
  duration: number;
  valid: boolean;
}

const snap = (value: number, step: number) => Math.round(value / step) * step;

export function TimeGrid({
  label,
  columns,
  appointments,
  allAppointments,
  appointmentTypes,
  holidays,
  startMin,
  endMin,
  today,
  nowMin,
  canCreate,
  minColumnWidth,
  scrollKey,
  onSlotClick,
  onOpen,
  onMove,
  onResize,
}: TimeGridProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragInfo | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [preview, setPreview] = useState<DropPreview | null>(null);

  const height = (endMin - startMin) * PX_PER_MIN;

  const rows = useMemo(() => {
    const list: number[] = [];
    for (let m = startMin; m < endMin; m += ROW_MIN) list.push(m);
    return list;
  }, [startMin, endMin]);

  const windows = useMemo(() => {
    const map = new Map<string, DoctorDayWindow>();
    columns.forEach((c) => map.set(c.key, getDoctorDayWindow(c.doctor, c.date, holidays)));
    return map;
  }, [columns, holidays]);

  const hasToday = columns.some((c) => c.date === today);

  // Auto-scroll to the current time (today) or to the start of working hours.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const workingStarts = [...windows.values()].filter((w) => w.working).map((w) => w.start);
    const target = hasToday ? nowMin - 60 : workingStarts.length ? Math.min(...workingStarts) - 15 : startMin;
    el.scrollTop = Math.max(0, (target - startMin) * PX_PER_MIN);
    // Only re-run when the visible range changes, not every minute tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollKey]);

  const isBookable = (w: DoctorDayWindow, date: string, m: number) => {
    if (!canCreate || !w.working) return false;
    if (m < w.start || m + ROW_MIN > w.end) return false;
    if (w.breaks.some(([bs, be]) => m < be && m + ROW_MIN > bs)) return false;
    if (date < today || (date === today && m + ROW_MIN <= nowMin)) return false;
    return true;
  };

  const computePreview = (column: GridColumn, clientY: number, rect: DOMRect): DropPreview | null => {
    const drag = dragRef.current;
    if (!drag) return null;
    const duration = drag.appointment.durationMin;
    const raw = (clientY - rect.top) / PX_PER_MIN + startMin - drag.offsetMin;
    const start = Math.min(Math.max(startMin, snap(raw, DROP_SNAP_MIN)), endMin - duration);
    const w = windows.get(column.key);
    const past = column.date < today || (column.date === today && start < nowMin - 5);
    const inHours =
      Boolean(w?.working) &&
      start >= (w?.start ?? 0) &&
      start + duration <= (w?.end ?? 0) &&
      !w?.breaks.some(([bs, be]) => start < be && start + duration > bs);
    const conflict = findConflict(allAppointments, {
      doctorId: column.doctor.id,
      date: column.date,
      startTime: minutesToTime(start),
      durationMin: duration,
      excludeId: drag.appointment.id,
    });
    return { columnKey: column.key, startMin: start, duration, valid: !past && inHours && !conflict };
  };

  const handleDragOver = (column: GridColumn) => (e: React.DragEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const next = computePreview(column, e.clientY, e.currentTarget.getBoundingClientRect());
    if (
      next &&
      (!preview || preview.columnKey !== next.columnKey || preview.startMin !== next.startMin || preview.valid !== next.valid)
    ) {
      setPreview(next);
    }
  };

  const handleDrop = (column: GridColumn) => (e: React.DragEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    e.preventDefault();
    const next = computePreview(column, e.clientY, e.currentTarget.getBoundingClientRect());
    dragRef.current = null;
    setDraggingId(null);
    setPreview(null);
    if (!next) return;
    onMove(drag.appointment, { date: column.date, startTime: minutesToTime(next.startMin), doctorId: column.doctor.id });
  };

  const endDrag = () => {
    dragRef.current = null;
    setDraggingId(null);
    setPreview(null);
  };

  return (
    <div
      ref={scrollRef}
      role="region"
      aria-label={label}
      tabIndex={0}
      className="relative max-h-[72vh] min-h-[420px] overflow-auto overscroll-contain rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] focus-visible:outline-none"
    >
      <div
        className="grid"
        style={{
          gridTemplateColumns: `3.5rem repeat(${columns.length}, minmax(${minColumnWidth}px, 1fr))`,
          minWidth: 56 + columns.length * minColumnWidth,
        }}
      >
        {/* Header row */}
        <div className="sticky top-0 left-0 z-30 border-r border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
        {columns.map((c) => (
          <div
            key={`h-${c.key}`}
            className="sticky top-0 z-20 min-w-0 border-b border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] first-of-type:border-l-0"
          >
            {c.header}
          </div>
        ))}

        {/* Time axis */}
        <div className="sticky left-0 z-10 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]" style={{ height }} aria-hidden="true">
          <div className="relative h-full">
            {rows
              .filter((m) => m % 60 === 0)
              .map((m) => (
                <span
                  key={m}
                  className="absolute right-2 -translate-y-1/2 text-[10px] font-semibold whitespace-nowrap text-[var(--text-muted)] tabular-nums first:translate-y-0"
                  style={{ top: (m - startMin) * PX_PER_MIN }}
                >
                  {hourLabel(m)}
                </span>
              ))}
            {hasToday && nowMin >= startMin && nowMin <= endMin && (
              <span
                className="absolute right-1 -translate-y-1/2 rounded-full bg-rose-500 px-1.5 py-px text-[9px] font-bold text-white tabular-nums"
                style={{ top: (nowMin - startMin) * PX_PER_MIN }}
              >
                {minutesToTime(nowMin)}
              </span>
            )}
          </div>
        </div>

        {/* Columns */}
        {columns.map((column) => {
          const w = windows.get(column.key)!;
          const colAppointments = appointments.filter((a) => a.doctorId === column.doctor.id && a.date === column.date);
          const laid = layoutLanes(colAppointments);
          const isToday = column.date === today;
          return (
            <div
              key={column.key}
              className="relative min-w-0 border-l border-[var(--border-subtle)]"
              style={{ height }}
              onDragOver={handleDragOver(column)}
              onDrop={handleDrop(column)}
            >
              {/* Rows / bookable slots */}
              {rows.map((m) => {
                const bookable = isBookable(w, column.date, m);
                const top = (m - startMin) * PX_PER_MIN;
                const line =
                  m % 60 === 0 ? 'border-t border-[var(--border-subtle)]' : 'border-t border-dashed border-[var(--border-subtle)]/60';
                const time = minutesToTime(m);
                return bookable ? (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onSlotClick(column.doctor, column.date, time)}
                    aria-label={`Book ${column.doctor.name} at ${formatTime12(time)}`}
                    className={cx(
                      'group absolute inset-x-0 flex items-center justify-center gap-1 text-[11px] font-semibold text-transparent transition hover:bg-[var(--brand-soft)] hover:text-[var(--brand-primary)] focus-visible:z-[5] focus-visible:bg-[var(--brand-soft)] focus-visible:text-[var(--brand-primary)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--brand-primary)]',
                      line
                    )}
                    style={{ top, height: ROW_MIN * PX_PER_MIN }}
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    {formatTime12(time)}
                  </button>
                ) : (
                  <div
                    key={m}
                    aria-hidden="true"
                    className={cx('absolute inset-x-0', line)}
                    style={{ top, height: ROW_MIN * PX_PER_MIN }}
                  />
                );
              })}

              {/* Unavailable shading */}
              {w.working ? (
                <>
                  {w.start > startMin && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0"
                      style={{ ...HATCH_STYLE, height: (Math.min(w.start, endMin) - startMin) * PX_PER_MIN }}
                    />
                  )}
                  {w.end < endMin && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0"
                      style={{ ...HATCH_STYLE, height: (endMin - Math.max(w.end, startMin)) * PX_PER_MIN }}
                    />
                  )}
                  {w.breaks.map(([bs, be]) => (
                    <div
                      key={bs}
                      className="pointer-events-none absolute inset-x-0 flex items-start justify-center pt-1"
                      style={{ ...HATCH_STYLE, top: (bs - startMin) * PX_PER_MIN, height: (be - bs) * PX_PER_MIN }}
                    >
                      <span className="rounded-full bg-[var(--bg-surface)] px-2 py-px text-[10px] font-semibold text-[var(--text-muted)] shadow-xs">
                        Break
                      </span>
                    </div>
                  ))}
                </>
              ) : (
                <div className="pointer-events-none absolute inset-0 flex justify-center pt-6" style={HATCH_STYLE}>
                  <span className="sticky top-20 h-fit max-w-[90%] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-center text-[11px] font-semibold text-[var(--text-secondary)] shadow-xs">
                    {w.reason ?? 'Unavailable'}
                  </span>
                </div>
              )}

              {/* Drop preview */}
              {preview?.columnKey === column.key && (
                <div
                  aria-hidden="true"
                  className={cx(
                    'pointer-events-none absolute inset-x-1 z-[4] flex items-start rounded-lg border-2 border-dashed px-1.5 py-0.5 text-[10px] font-bold',
                    preview.valid
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                      : 'border-rose-400 bg-rose-50/80 text-rose-700 dark:border-rose-500 dark:bg-rose-950/50 dark:text-rose-300'
                  )}
                  style={{ top: (preview.startMin - startMin) * PX_PER_MIN, height: preview.duration * PX_PER_MIN }}
                >
                  {formatTime12(minutesToTime(preview.startMin))}
                  {!preview.valid && ' · unavailable'}
                </div>
              )}

              {/* Appointment blocks */}
              {laid.map(({ appointment, lane, lanes }) => (
                <AppointmentBlock
                  key={appointment.id}
                  appointment={appointment}
                  color={appointmentTypes.find((t) => t.name === appointment.type)?.color ?? '#64748b'}
                  top={(timeToMinutes(appointment.startTime) - startMin) * PX_PER_MIN}
                  lane={lane}
                  lanes={lanes}
                  movable={isMovable(appointment, today, canCreate)}
                  dragging={draggingId === appointment.id}
                  maxDuration={endMin - timeToMinutes(appointment.startTime)}
                  minDuration={MIN_DURATION}
                  resizeSnap={RESIZE_SNAP_MIN}
                  onOpen={() => onOpen(appointment.id)}
                  onDragStart={(offsetMin) => {
                    dragRef.current = { appointment, offsetMin };
                    setDraggingId(appointment.id);
                  }}
                  onDragEnd={endDrag}
                  onResize={(duration) => onResize(appointment, duration)}
                />
              ))}

              {/* Now line */}
              {isToday && nowMin >= startMin && nowMin <= endMin && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 z-[6] h-0.5 bg-rose-500"
                  style={{ top: (nowMin - startMin) * PX_PER_MIN }}
                >
                  <span className="absolute -top-[3px] -left-1 h-2 w-2 rounded-full bg-rose-500" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
