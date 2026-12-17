'use client';

import React, { useState } from 'react';
import { CalendarClock, CheckCircle2, Hourglass, LucideIcon, Stethoscope } from 'lucide-react';
import { cx } from '@/components/ui/primitives';
import { ColumnId, COLUMN_LABEL } from './queue-model';

const META: Record<ColumnId, { icon: LucideIcon; dot: string; empty: string; hint: string }> = {
  expected: {
    icon: CalendarClock,
    dot: 'bg-sky-500',
    empty: 'No one else expected today',
    hint: 'Booked for today, not arrived yet',
  },
  waiting: {
    icon: Hourglass,
    dot: 'bg-amber-500',
    empty: 'No patients waiting',
    hint: 'Checked in, in queue order',
  },
  consult: {
    icon: Stethoscope,
    dot: 'bg-violet-500',
    empty: 'No consultations in progress',
    hint: 'With the doctor now',
  },
  done: {
    icon: CheckCircle2,
    dot: 'bg-emerald-500',
    empty: 'No completed visits yet',
    hint: 'Seen today',
  },
};

export function QueueColumn({
  id,
  count,
  children,
  isEmpty,
  dropState,
  onDrop,
  footer,
}: {
  id: ColumnId;
  count: number;
  children: React.ReactNode;
  isEmpty: boolean;
  /** While dragging: whether this column accepts the dragged card. */
  dropState: 'idle' | 'valid' | 'invalid' | 'self';
  onDrop: (column: ColumnId, e: React.DragEvent) => void;
  footer?: React.ReactNode;
}) {
  const [over, setOver] = useState(false);
  const meta = META[id];
  const Icon = meta.icon;
  const headingId = `queue-col-${id}`;

  return (
    <section
      aria-labelledby={headingId}
      onDragOver={(e) => {
        if (dropState === 'idle') return;
        e.preventDefault();
        e.dataTransfer.dropEffect = dropState === 'valid' ? 'move' : 'none';
        if (!over) setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        onDrop(id, e);
      }}
      className={cx(
        'flex min-w-0 snap-start flex-col rounded-3xl border bg-[var(--bg-muted)] p-3 transition',
        dropState === 'valid'
          ? cx('border-dashed border-[var(--brand-primary)]', over && 'bg-[var(--brand-soft)]')
          : 'border-[var(--border-subtle)]',
        dropState === 'invalid' && 'opacity-60'
      )}
    >
      <header className="mb-3 flex items-center gap-2 px-1">
        <span className={cx('h-2 w-2 shrink-0 rounded-full', meta.dot)} aria-hidden="true" />
        <h2 id={headingId} className="text-sm font-semibold text-[var(--text-primary)]">
          {COLUMN_LABEL[id]}
        </h2>
        <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)] tabular-nums">
          {count}
        </span>
        <span className="ml-auto hidden truncate text-[11px] text-[var(--text-muted)] 2xl:inline">{meta.hint}</span>
      </header>

      {dropState === 'valid' && (
        <p className="mb-2 rounded-xl border border-dashed border-[var(--brand-primary)] px-3 py-2 text-center text-[11px] font-semibold text-[var(--brand-primary)]">
          Drop here
        </p>
      )}

      {isEmpty ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] px-3 py-8 text-center">
          <Icon className="mb-2 h-5 w-5 text-[var(--text-muted)]" aria-hidden="true" />
          <p className="text-xs font-semibold text-[var(--text-secondary)]">{meta.empty}</p>
        </div>
      ) : (
        <ol className="flex flex-col gap-2.5" aria-label={`${COLUMN_LABEL[id]} patients`}>
          {children}
        </ol>
      )}
      {footer}
    </section>
  );
}
