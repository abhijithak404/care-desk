'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Eye,
  Flag,
  GripVertical,
  LogIn,
  Phone,
  Play,
  Smartphone,
  Stethoscope,
  Timer,
  UserRoundPlus,
  UserX,
  X,
} from 'lucide-react';
import { cx } from '@/components/ui/primitives';
import { formatTime12 } from '@/lib/dates';
import { SOURCE_META } from '@/lib/permissions';
import { ClinicSettings } from '@/types/clinic';
import {
  BoardItem,
  formatMinutes,
  noShowAvailableIn,
  PRIORITY_TAGS,
  PriorityTag,
  waitedSince,
  waitTone,
} from './queue-model';

export interface QueueCardActions {
  checkIn: (item: BoardItem) => void;
  noShow: (item: BoardItem) => void;
  start: (item: BoardItem) => void;
  complete: (item: BoardItem) => void;
  move: (item: BoardItem, direction: 'up' | 'down') => void;
  prioritise: (item: BoardItem, tag: PriorityTag | null) => void;
  open: (item: BoardItem) => void;
  tooEarlyForNoShow: (item: BoardItem, inMinutes: number) => void;
}

export interface QueueCardProps {
  item: BoardItem;
  now: number;
  settings: ClinicSettings;
  allergies: string[];
  canManage: boolean;
  isDoctorRole: boolean;
  /** Position within the doctor's waiting list (1-based) — waiting only. */
  position?: number;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  estimatedWait?: number;
  actions: QueueCardActions;
  dragging: boolean;
  onDragStart: (item: BoardItem, e: React.DragEvent) => void;
  onDragEnd: () => void;
  /** Waiting cards accept drops from other waiting cards (reorder). */
  onDropOnCard?: (target: BoardItem, e: React.DragEvent) => void;
}

const TAG_TONE: Record<PriorityTag, string> = {
  Urgent: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300',
  Elderly: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-800/60 dark:bg-violet-950/50 dark:text-violet-300',
  Child: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300',
  Pregnant: 'border-pink-200 bg-pink-50 text-pink-700 dark:border-pink-800/60 dark:bg-pink-950/40 dark:text-pink-300',
};

const SOURCE_ICON = { app: Smartphone, walkin: UserRoundPlus, phone: Phone, web: Smartphone } as const;

const smallBtn = 'h-8 px-3 text-xs';
const iconBtn =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40';

export function QueueCard({
  item,
  now,
  settings,
  allergies,
  canManage,
  isDoctorRole,
  position,
  canMoveUp,
  canMoveDown,
  estimatedWait,
  actions,
  dragging,
  onDragStart,
  onDragEnd,
  onDropOnCard,
}: QueueCardProps) {
  const [priorityOpen, setPriorityOpen] = useState(false);
  const [dropHover, setDropHover] = useState(false);

  const waited = item.column === 'waiting' ? waitedSince(item.arrivedAt, now) : null;
  const tone = waitTone(waited, settings);
  const consultMin =
    item.column === 'consult' && item.appointment?.consultStartedAt
      ? Math.max(0, Math.round((now - item.appointment.consultStartedAt) / 60_000))
      : null;
  const noShowIn = item.column === 'expected' ? noShowAvailableIn(item.appointmentTime, settings.noShowGraceMin, now) : 0;
  const draggable = canManage && item.column !== 'done';
  const SourceIcon = SOURCE_ICON[item.source];
  const titleId = `qc-${item.key}-title`;

  const summary = [
    `Token ${item.tokenNo}`,
    `${item.patientName}, ${item.patientAge}`,
    item.doctorName,
    waited !== null ? `waiting ${formatMinutes(waited)}` : null,
    item.priority === 'high' ? `priority ${item.priorityTag ?? 'high'}` : null,
    item.arrivedLate ? 'arrived late' : null,
    allergies.length ? 'has allergies' : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <article
      tabIndex={0}
      aria-labelledby={titleId}
      aria-describedby={`qc-${item.key}-summary`}
      draggable={draggable}
      onDragStart={draggable ? (e) => onDragStart(item, e) : undefined}
      onDragEnd={draggable ? onDragEnd : undefined}
      onDragOver={
        onDropOnCard
          ? (e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!dropHover) setDropHover(true);
            }
          : undefined
      }
      onDragLeave={onDropOnCard ? () => setDropHover(false) : undefined}
      onDrop={
        onDropOnCard
          ? (e) => {
              e.preventDefault();
              e.stopPropagation();
              setDropHover(false);
              onDropOnCard(item, e);
            }
          : undefined
      }
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && e.key === 'Enter') {
          e.preventDefault();
          actions.open(item);
        }
      }}
      className={cx(
        'group relative rounded-2xl border bg-[var(--bg-surface)] p-3.5 shadow-xs transition outline-none',
        'focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-muted)]',
        tone === 'red'
          ? 'border-rose-300 dark:border-rose-800/70'
          : tone === 'amber'
            ? 'border-amber-300 dark:border-amber-800/70'
            : 'border-[var(--border-subtle)]',
        item.column === 'done' && 'opacity-80',
        dragging && 'opacity-40',
        dropHover && 'ring-2 ring-[var(--brand-primary)]',
        draggable && 'cursor-grab active:cursor-grabbing'
      )}
    >
      <span id={`qc-${item.key}-summary`} className="sr-only">
        {summary}
      </span>
      {(tone === 'amber' || tone === 'red') && (
        <span
          aria-hidden="true"
          className={cx('absolute inset-y-3 left-0 w-1 rounded-r-full', tone === 'red' ? 'bg-rose-500' : 'bg-amber-500')}
        />
      )}

      {/* Top row: token, priority, source */}
      <div className="flex items-center gap-1.5">
        {draggable && <GripVertical className="-ml-1 h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />}
        <span className="rounded-lg bg-[var(--brand-soft)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--brand-primary)] tabular-nums">
          {item.tokenNo}
        </span>
        {position !== undefined && (
          <span className="text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">#{position}</span>
        )}
        <div className="ml-auto flex min-w-0 items-center gap-1">
          {item.priority === 'high' && (
            <span
              className={cx(
                'inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap',
                item.priorityTag ? TAG_TONE[item.priorityTag] : TAG_TONE.Urgent
              )}
            >
              <Flag className="h-3 w-3" aria-hidden="true" />
              {item.priorityTag ?? 'Priority'}
            </span>
          )}
          <span
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap text-[var(--text-secondary)]"
            title={SOURCE_META[item.source].label}
          >
            <SourceIcon className="h-3 w-3" aria-hidden="true" />
            {SOURCE_META[item.source].short}
          </span>
        </div>
      </div>

      {/* Patient */}
      <div className="mt-2 flex min-w-0 items-center gap-1.5">
        <h3 id={titleId} className="truncate text-sm font-semibold text-[var(--text-primary)]">
          {item.patientName}
          <span className="font-normal text-[var(--text-muted)]">, {item.patientAge}</span>
        </h3>
        {allergies.length > 0 && (
          <span
            className="inline-flex h-2.5 w-2.5 shrink-0 rounded-full bg-rose-500 ring-2 ring-rose-100 dark:ring-rose-950"
            title={`Allergies: ${allergies.join(', ')}`}
          >
            <span className="sr-only">Allergies: {allergies.join(', ')}</span>
          </span>
        )}
        {item.arrivedLate && (
          <span className="ml-auto shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 uppercase dark:bg-amber-900/50 dark:text-amber-200">
            Late
          </span>
        )}
      </div>
      <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
        {item.doctorName} · {item.room}
      </p>
      {item.reason && <p className="mt-1 line-clamp-1 text-xs text-[var(--text-muted)]">{item.reason}</p>}

      {/* Times */}
      <dl className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[var(--text-secondary)]">
        <div className="flex gap-1">
          <dt className="text-[var(--text-muted)]">Appt</dt>
          <dd className="font-medium tabular-nums">{formatTime12(item.appointmentTime)}</dd>
        </div>
        {item.arrivedAt && (
          <div className="flex gap-1">
            <dt className="text-[var(--text-muted)]">Arrived</dt>
            <dd className="font-medium tabular-nums">{formatTime12(item.arrivedAt)}</dd>
          </div>
        )}
      </dl>

      {/* Live timers */}
      {waited !== null && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span
            className={cx(
              'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
              tone === 'red'
                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                : tone === 'amber'
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
                  : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
            )}
          >
            {tone === 'red' ? (
              <AlertCircle className="h-3 w-3" aria-hidden="true" />
            ) : tone === 'amber' ? (
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Clock className="h-3 w-3" aria-hidden="true" />
            )}
            Waiting {formatMinutes(waited)}
            {tone === 'red' ? ' · long wait' : tone === 'amber' ? ' · getting long' : ''}
          </span>
          {estimatedWait !== undefined && (
            <span className="text-[11px] text-[var(--text-muted)]">Est. ~{formatMinutes(estimatedWait)}</span>
          )}
        </div>
      )}
      {consultMin !== null && (
        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-800 tabular-nums dark:bg-violet-950/60 dark:text-violet-200">
          <Timer className="h-3 w-3" aria-hidden="true" />
          In room {formatMinutes(consultMin)}
        </span>
      )}
      {item.column === 'done' && (item.appointment?.waitedMinutes !== undefined || item.appointment?.consultMinutes) && (
        <p className="mt-2 text-[11px] text-[var(--text-muted)]">
          {item.appointment?.waitedMinutes !== undefined && <>Waited {formatMinutes(item.appointment.waitedMinutes)}</>}
          {item.appointment?.waitedMinutes !== undefined && item.appointment?.consultMinutes ? ' · ' : ''}
          {item.appointment?.consultMinutes ? <>Seen {formatMinutes(item.appointment.consultMinutes)}</> : null}
        </p>
      )}

      {/* Actions */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-3">
        {canManage && item.column === 'expected' && (
          <>
            <button type="button" className={cx('btn-primary', smallBtn)} onClick={() => actions.checkIn(item)}>
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Check in
            </button>
            <button
              type="button"
              className={cx('btn-secondary', smallBtn, noShowIn > 0 && 'cursor-not-allowed opacity-50')}
              aria-disabled={noShowIn > 0}
              title={
                noShowIn > 0
                  ? `Available ${settings.noShowGraceMin} min after the appointment starts (in ${formatMinutes(noShowIn)})`
                  : 'Mark as no-show'
              }
              onClick={() => (noShowIn > 0 ? actions.tooEarlyForNoShow(item, noShowIn) : actions.noShow(item))}
            >
              <UserX className="h-3.5 w-3.5" aria-hidden="true" />
              No-show
            </button>
          </>
        )}

        {canManage && item.column === 'waiting' && (
          <>
            <button type="button" className={cx('btn-primary', smallBtn)} onClick={() => actions.start(item)}>
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {isDoctorRole ? 'Start' : 'Call in'}
            </button>
            <button
              type="button"
              className={iconBtn}
              aria-label={`Move ${item.patientName} up`}
              title="Move up"
              disabled={!canMoveUp || !item.entry}
              onClick={() => actions.move(item, 'up')}
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={iconBtn}
              aria-label={`Move ${item.patientName} down`}
              title="Move down"
              disabled={!canMoveDown || !item.entry}
              onClick={() => actions.move(item, 'down')}
            >
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={cx(iconBtn, priorityOpen && 'border-[var(--brand-primary)] text-[var(--brand-primary)]')}
              aria-label={`Set priority for ${item.patientName}`}
              aria-expanded={priorityOpen}
              aria-controls={`qc-${item.key}-priority`}
              title="Prioritise"
              disabled={!item.entry}
              onClick={() => setPriorityOpen((o) => !o)}
            >
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </>
        )}

        {canManage && item.column === 'consult' && (
          <button type="button" className={cx('btn-primary', smallBtn)} onClick={() => actions.complete(item)}>
            {isDoctorRole ? (
              <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {isDoctorRole ? 'Open & sign' : 'Complete'}
          </button>
        )}

        <button
          type="button"
          className={cx(iconBtn, 'ml-auto')}
          aria-label={`Open details for ${item.patientName}`}
          title="Details"
          onClick={() => actions.open(item)}
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {priorityOpen && item.column === 'waiting' && (
        <div
          id={`qc-${item.key}-priority`}
          role="group"
          aria-label="Priority"
          className="mt-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-2"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setPriorityOpen(false);
          }}
        >
          <p className="mb-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">Prioritise as</p>
          <div className="flex flex-wrap gap-1.5">
            {PRIORITY_TAGS.map((tag) => {
              const on = item.priority === 'high' && item.priorityTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={on}
                  className={cx('chip', on && 'chip-on')}
                  onClick={() => {
                    actions.prioritise(item, tag);
                    setPriorityOpen(false);
                  }}
                >
                  {tag}
                </button>
              );
            })}
            {item.priority === 'high' && (
              <button
                type="button"
                className="chip"
                onClick={() => {
                  actions.prioritise(item, null);
                  setPriorityOpen(false);
                }}
              >
                <X className="mr-1 h-3 w-3" aria-hidden="true" />
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
