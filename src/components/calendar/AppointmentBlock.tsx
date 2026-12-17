'use client';

import React, { useRef, useState } from 'react';
import { Repeat, Sparkles } from 'lucide-react';
import { Appointment } from '@/types/clinic';
import { STATUS_META, SOURCE_META } from '@/lib/permissions';
import { formatTime12, minutesToTime, timeToMinutes } from '@/lib/dates';
import { cx } from '@/components/ui/primitives';
import { PX_PER_MIN, SourceIcon, StatusIcon, tintFor } from './calendar-utils';

interface AppointmentBlockProps {
  appointment: Appointment;
  color: string;
  top: number;
  lane: number;
  lanes: number;
  movable: boolean;
  dragging: boolean;
  maxDuration: number;
  minDuration: number;
  resizeSnap: number;
  onOpen: () => void;
  onDragStart: (offsetMin: number) => void;
  onDragEnd: () => void;
  onResize: (durationMin: number) => void;
}

export function AppointmentBlock({
  appointment: a,
  color,
  top,
  lane,
  lanes,
  movable,
  dragging,
  maxDuration,
  minDuration,
  resizeSnap,
  onOpen,
  onDragStart,
  onDragEnd,
  onResize,
}: AppointmentBlockProps) {
  const resizeRef = useRef<{ startY: number; startDuration: number } | null>(null);
  const [resizeDuration, setResizeDuration] = useState<number | null>(null);

  const duration = resizeDuration ?? a.durationMin;
  const height = Math.max(18, duration * PX_PER_MIN - 2);
  const meta = STATUS_META[a.status];
  const faded = a.status === 'no_show' || a.status === 'completed';
  const endTime = minutesToTime(timeToMinutes(a.startTime) + duration);
  const compact = height < 44;
  const roomy = height >= 74;

  const description = [
    `${formatTime12(a.startTime)} to ${formatTime12(endTime)}`,
    a.patientName,
    `token ${a.tokenNo}`,
    a.type,
    meta.label,
    a.reason,
    a.isFirstVisit ? 'first visit' : '',
    movable ? 'drag to move' : '',
  ]
    .filter(Boolean)
    .join(', ');

  const handlePointerDown = (e: React.PointerEvent<HTMLSpanElement>) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    resizeRef.current = { startY: e.clientY, startDuration: a.durationMin };
    setResizeDuration(a.durationMin);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    const r = resizeRef.current;
    if (!r) return;
    const raw = r.startDuration + (e.clientY - r.startY) / PX_PER_MIN;
    const next = Math.min(maxDuration, Math.max(minDuration, Math.round(raw / resizeSnap) * resizeSnap));
    if (next !== resizeDuration) setResizeDuration(next);
  };

  const finishResize = (e: React.PointerEvent<HTMLSpanElement>) => {
    const r = resizeRef.current;
    if (!r) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    resizeRef.current = null;
    const next = resizeDuration;
    setResizeDuration(null);
    if (next !== null && next !== r.startDuration) onResize(next);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={description}
      title={`${formatTime12(a.startTime)}–${formatTime12(endTime)} · ${a.patientName} · ${a.reason}`}
      draggable={movable && resizeDuration === null}
      onDragStart={(e) => {
        if (!movable || resizeRef.current) {
          e.preventDefault();
          return;
        }
        const rect = e.currentTarget.getBoundingClientRect();
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', a.id);
        onDragStart((e.clientY - rect.top) / PX_PER_MIN);
      }}
      onDragEnd={onDragEnd}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className={cx(
        'group absolute z-[2] flex flex-col overflow-hidden rounded-lg border border-l-[3px] px-1.5 text-left text-[var(--text-primary)] shadow-xs transition-[box-shadow,opacity] select-none hover:z-[7] hover:shadow-md focus-visible:z-[7] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-primary)]',
        compact ? 'justify-center py-0' : 'py-1',
        movable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
        dragging && 'opacity-40',
        faded && 'opacity-60',
        resizeDuration !== null && 'z-[7] ring-2 ring-[var(--brand-primary)]'
      )}
      style={{
        top: top + 1,
        height,
        left: `calc(${(lane / lanes) * 100}% + 3px)`,
        width: `calc(${100 / lanes}% - 6px)`,
        borderColor: `color-mix(in srgb, ${color} 35%, var(--border-subtle))`,
        borderLeftColor: color,
        backgroundColor: tintFor(color, a.status === 'no_show' ? 6 : 14),
      }}
    >
      {compact ? (
        <span className="flex min-w-0 items-center gap-1 text-[11px] leading-tight">
          <StatusIcon status={a.status} />
          <span className={cx('truncate font-semibold', a.status === 'no_show' && 'line-through')}>{a.patientName}</span>
          <span className="shrink-0 text-[10px] text-[var(--text-muted)] tabular-nums">{a.tokenNo}</span>
        </span>
      ) : (
        <>
          <span className="flex min-w-0 items-center gap-1 text-[10px] font-semibold text-[var(--text-secondary)] tabular-nums">
            <StatusIcon status={a.status} />
            <span className="truncate">
              {formatTime12(a.startTime)}
              {resizeDuration !== null && ` – ${formatTime12(endTime)} (${duration} min)`}
            </span>
            <span className="ml-auto shrink-0 rounded bg-[var(--bg-surface)]/70 px-1 text-[var(--text-muted)]">{a.tokenNo}</span>
          </span>
          <span
            className={cx(
              'mt-0.5 flex min-w-0 items-center gap-1 text-xs leading-tight font-semibold',
              a.status === 'no_show' && 'line-through'
            )}
          >
            <span className="truncate">{a.patientName}</span>
            {a.isFirstVisit && (
              <Sparkles className="h-3 w-3 shrink-0 text-violet-600 dark:text-violet-300" aria-hidden="true" />
            )}
            {a.seriesId && <Repeat className="h-3 w-3 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />}
          </span>
          {!compact && height >= 56 && (
            <span className="mt-0.5 truncate text-[11px] leading-tight text-[var(--text-secondary)]">{a.reason}</span>
          )}
          {roomy && (
            <span className="mt-auto flex min-w-0 items-center gap-1 pb-1 text-[10px] text-[var(--text-muted)]">
              <SourceIcon source={a.source} />
              <span className="truncate">
                {SOURCE_META[a.source].short} · {meta.label}
              </span>
            </span>
          )}
        </>
      )}

      {movable && (
        <span
          aria-hidden="true"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishResize}
          onPointerCancel={finishResize}
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-x-0 bottom-0 flex h-2 cursor-ns-resize touch-none items-center justify-center opacity-0 transition group-hover:opacity-100"
        >
          <span className="h-0.5 w-6 rounded-full" style={{ backgroundColor: color }} />
        </span>
      )}
    </div>
  );
}
