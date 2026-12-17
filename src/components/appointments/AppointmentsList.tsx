'use client';

import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Repeat, Sparkles } from 'lucide-react';
import { Appointment, AppointmentTypeConfig } from '@/types/clinic';
import { SOURCE_META } from '@/lib/permissions';
import { formatDateShort, formatTime12, relativeDayLabel } from '@/lib/dates';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Avatar, Pill, TableWrap, cx, tdClass, thClass } from '@/components/ui/primitives';
import { SourceIcon } from '@/components/calendar/calendar-utils';
import { RowAction, RowActionsMenu } from './RowActionsMenu';
import { PAGE_SIZE, SortKey, SortState } from './appointment-filters';

interface AppointmentsListProps {
  rows: Appointment[];
  total: number;
  page: number;
  pageCount: number;
  onPage: (page: number) => void;
  sort: SortState;
  onSort: (key: SortKey) => void;
  today: string;
  types: AppointmentTypeConfig[];
  actionsFor: (a: Appointment) => RowAction[];
  onOpen: (id: string) => void;
}

function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
}: {
  label: string;
  sortKey: SortKey;
  sort: SortState;
  onSort: (key: SortKey) => void;
}) {
  const active = sort.key === sortKey;
  const Icon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th scope="col" className={thClass} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={cx(
          'inline-flex items-center gap-1 rounded uppercase hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]',
          active && 'text-[var(--text-primary)]'
        )}
      >
        {label}
        <Icon className="h-3 w-3" aria-hidden="true" />
      </button>
    </th>
  );
}

function Badges({ a }: { a: Appointment }) {
  return (
    <>
      {a.isFirstVisit && (
        <Pill tone="violet" className="px-1.5 py-0 text-[10px]">
          <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
          First visit
        </Pill>
      )}
      {a.seriesId && (
        <span title="Part of a recurring series" className="inline-flex items-center text-[var(--text-muted)]">
          <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="sr-only">Recurring series</span>
        </span>
      )}
    </>
  );
}

export function AppointmentsList({
  rows,
  total,
  page,
  pageCount,
  onPage,
  sort,
  onSort,
  today,
  types,
  actionsFor,
  onOpen,
}: AppointmentsListProps) {
  const typeColor = (name: string) => types.find((t) => t.name === name)?.color ?? '#64748b';
  const first = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const last = Math.min(total, page * PAGE_SIZE);

  return (
    <div className="space-y-3">
      {/* Desktop table */}
      <div className="hidden md:block">
        <TableWrap label="Appointments">
          <thead>
            <tr>
              <SortHeader label="Date & time" sortKey="datetime" sort={sort} onSort={onSort} />
              <SortHeader label="Patient" sortKey="patient" sort={sort} onSort={onSort} />
              <SortHeader label="Doctor" sortKey="doctor" sort={sort} onSort={onSort} />
              <th scope="col" className={thClass}>
                Type
              </th>
              <SortHeader label="Status" sortKey="status" sort={sort} onSort={onSort} />
              <th scope="col" className={thClass}>
                Source
              </th>
              <th scope="col" className={cx(thClass, 'w-12')}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr
                key={a.id}
                onClick={() => onOpen(a.id)}
                className="cursor-pointer transition hover:bg-[var(--bg-muted)]/60"
              >
                <td className={cx(tdClass, 'whitespace-nowrap')}>
                  <div className="font-semibold tabular-nums">{formatTime12(a.startTime)}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {relativeDayLabel(a.date, today)} · {a.durationMin} min
                  </div>
                </td>
                <td className={tdClass}>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={a.patientName} size={32} />
                    <div className="min-w-0">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpen(a.id);
                          }}
                          className="max-w-[220px] truncate text-left font-semibold hover:text-[var(--brand-primary)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
                        >
                          {a.patientName}
                        </button>
                        <Badges a={a} />
                      </div>
                      <div className="text-xs text-[var(--text-muted)] tabular-nums">
                        {a.tokenNo} · {a.patientPhone}
                      </div>
                    </div>
                  </div>
                </td>
                <td className={cx(tdClass, 'max-w-[180px]')}>
                  <div className="truncate">{a.doctorName}</div>
                </td>
                <td className={cx(tdClass, 'whitespace-nowrap')}>
                  <span className="inline-flex items-center gap-1.5 text-xs">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: typeColor(a.type) }} aria-hidden="true" />
                    {a.type}
                  </span>
                </td>
                <td className={tdClass}>
                  <div className="flex flex-wrap items-center gap-1">
                    <StatusBadge status={a.status} compact />
                    {a.isLateCancellation && (
                      <Pill tone="amber" className="text-[10px]">
                        Late
                      </Pill>
                    )}
                  </div>
                </td>
                <td className={cx(tdClass, 'whitespace-nowrap text-xs text-[var(--text-secondary)]')}>
                  <span className="inline-flex items-center gap-1.5">
                    <SourceIcon source={a.source} className="h-3.5 w-3.5" />
                    {SOURCE_META[a.source].short}
                  </span>
                </td>
                <td className={cx(tdClass, 'text-right')} onClick={(e) => e.stopPropagation()}>
                  <RowActionsMenu label={`Actions for ${a.patientName}`} actions={actionsFor(a)} />
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      </div>

      {/* Mobile cards */}
      <ul className="space-y-2 md:hidden" aria-label="Appointments">
        {rows.map((a) => (
          <li
            key={a.id}
            className="relative rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-xs"
            style={{ borderLeft: `3px solid ${typeColor(a.type)}` }}
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <Avatar name={a.patientName} size={36} />
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => onOpen(a.id)}
                  className="block max-w-full truncate text-left text-sm font-semibold text-[var(--text-primary)] after:absolute after:inset-0 after:content-['']"
                >
                  {a.patientName}
                </button>
                <p className="truncate text-xs text-[var(--text-muted)]">
                  {formatDateShort(a.date)} · {formatTime12(a.startTime)} · {a.doctorName}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={a.status} compact />
                  <Badges a={a} />
                  {a.isLateCancellation && (
                    <Pill tone="amber" className="text-[10px]">
                      Late
                    </Pill>
                  )}
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                    <SourceIcon source={a.source} />
                    {SOURCE_META[a.source].short}
                  </span>
                </div>
              </div>
              <div className="relative z-[1] shrink-0">
                <RowActionsMenu label={`Actions for ${a.patientName}`} actions={actionsFor(a)} />
              </div>
            </div>
          </li>
        ))}
      </ul>

      {/* Pagination */}
      <nav className="flex flex-wrap items-center justify-between gap-2 px-1" aria-label="Pagination">
        <p className="text-xs text-[var(--text-secondary)]" aria-live="polite">
          Showing <span className="font-semibold text-[var(--text-primary)] tabular-nums">{first}–{last}</span> of{' '}
          <span className="font-semibold text-[var(--text-primary)] tabular-nums">{total}</span>
        </p>
        {pageCount > 1 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onPage(page - 1)}
              disabled={page <= 1}
              className="btn-secondary h-8 px-3 text-xs"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>
            <span className="px-1 text-xs text-[var(--text-secondary)] tabular-nums">
              Page {page} of {pageCount}
            </span>
            <button
              type="button"
              onClick={() => onPage(page + 1)}
              disabled={page >= pageCount}
              className="btn-secondary h-8 px-3 text-xs"
              aria-label="Next page"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </nav>
    </div>
  );
}
