'use client';

import React from 'react';
import { BellRing, Megaphone, Users } from 'lucide-react';
import { Avatar, cx } from '@/components/ui/primitives';
import { Doctor } from '@/types/clinic';
import { BoardColumns } from './queue-model';

const STATUS_LABEL: Record<Doctor['status'], { label: string; dot: string }> = {
  in_consult: { label: 'In consult', dot: 'bg-violet-500' },
  available: { label: 'Available', dot: 'bg-emerald-500' },
  on_break: { label: 'On break', dot: 'bg-amber-500' },
  off_duty: { label: 'Off duty', dot: 'bg-slate-400' },
};

/** Doctor filter chips with per-doctor waiting counts and delay badges. */
export function DoctorFilter({
  doctors,
  columns,
  selected,
  onSelect,
}: {
  doctors: Doctor[];
  columns: BoardColumns;
  selected: string | null;
  onSelect: (doctorId: string | null) => void;
}) {
  const waitingFor = (id: string) => columns.waiting.filter((w) => w.doctorId === id).length;
  return (
    <div role="group" aria-label="Filter by doctor" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      <button
        type="button"
        aria-pressed={selected === null}
        onClick={() => onSelect(null)}
        className={cx('chip h-9 shrink-0 gap-1.5 px-3.5', selected === null && 'chip-on')}
      >
        <Users className="h-3.5 w-3.5" aria-hidden="true" />
        All doctors
        <span className="rounded-full bg-[var(--bg-muted)] px-1.5 text-[10px] font-semibold tabular-nums">
          {columns.waiting.length}
        </span>
      </button>
      {doctors.map((d) => {
        const on = selected === d.id;
        const n = waitingFor(d.id);
        return (
          <button
            key={d.id}
            type="button"
            aria-pressed={on}
            onClick={() => onSelect(d.id)}
            className={cx('chip h-9 shrink-0 gap-1.5 pr-3 pl-1', on && 'chip-on')}
          >
            <Avatar name={d.name} src={d.avatarUrl} size={26} />
            <span className="whitespace-nowrap">{d.name}</span>
            <span className="rounded-full bg-[var(--bg-muted)] px-1.5 text-[10px] font-semibold tabular-nums" aria-label={`${n} waiting`}>
              {n}
            </span>
            {d.delayMinutes > 0 && (
              <span className="rounded-full bg-amber-100 px-1.5 text-[10px] font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                +{d.delayMinutes}m<span className="sr-only"> delay</span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** One lane per doctor in view: now serving, waiting count, call next and delay controls. */
export function DoctorLanes({
  doctors,
  columns,
  canManage,
  callNextLabel,
  onCallNext,
  onAnnounceDelay,
  onClearDelay,
}: {
  doctors: Doctor[];
  columns: BoardColumns;
  canManage: boolean;
  callNextLabel: string;
  onCallNext: (doctorId: string) => void;
  onAnnounceDelay: (doctorId: string) => void;
  onClearDelay: (doctorId: string) => void;
}) {
  if (doctors.length === 0) return null;
  const single = doctors.length === 1;
  return (
    <div
      className={cx(
        'mb-5 grid gap-3',
        single ? 'grid-cols-1' : 'auto-cols-[minmax(16.5rem,1fr)] grid-flow-col overflow-x-auto pb-1'
      )}
      aria-label="Doctors"
      role="list"
    >
      {doctors.map((d) => {
        const serving = columns.consult.find((c) => c.doctorId === d.id);
        const waiting = columns.waiting.filter((w) => w.doctorId === d.id).length;
        const status = STATUS_LABEL[d.status];
        return (
          <div
            key={d.id}
            role="listitem"
            className={cx(
              'flex min-w-0 flex-col gap-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs',
              single && 'lg:flex-row lg:items-center'
            )}
          >
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar name={d.name} src={d.avatarUrl} size={40} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{d.name}</p>
                <p className="flex items-center gap-1.5 truncate text-xs text-[var(--text-secondary)]">
                  <span className={cx('h-1.5 w-1.5 shrink-0 rounded-full', status.dot)} aria-hidden="true" />
                  {status.label} · {d.room}
                </p>
                <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                  {serving ? (
                    <>
                      Now serving <span className="font-mono font-semibold text-[var(--text-primary)]">{serving.tokenNo}</span>
                    </>
                  ) : (
                    'Room free'
                  )}{' '}
                  · {waiting} waiting
                </p>
              </div>
            </div>

            {d.delayMinutes > 0 && (
              <div
                role="status"
                className="flex min-w-0 items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200"
              >
                <Megaphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">
                  Running {d.delayMinutes} min late{d.delayReason ? ` · ${d.delayReason}` : ''}
                </span>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => onClearDelay(d.id)}
                    className="shrink-0 rounded-full px-2 py-0.5 font-semibold underline-offset-2 hover:underline"
                  >
                    Clear<span className="sr-only"> delay for {d.name}</span>
                  </button>
                )}
              </div>
            )}

            {canManage && (
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button type="button" className="btn-primary h-9 px-3.5 text-xs" onClick={() => onCallNext(d.id)}>
                  <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                  {callNextLabel}
                  <span className="sr-only"> for {d.name}</span>
                </button>
                {d.delayMinutes === 0 && (
                  <button type="button" className="btn-secondary h-9 px-3.5 text-xs" onClick={() => onAnnounceDelay(d.id)}>
                    <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
                    Delay
                    <span className="sr-only"> for {d.name}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
