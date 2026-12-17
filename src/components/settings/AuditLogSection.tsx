'use client';

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, History, Lock, Search, X } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { Avatar, Card, EmptyState, Pill, TableWrap, cx, tdClass, thClass } from '@/components/ui/primitives';
import { downloadCsv } from '@/lib/csv';
import { formatDateMedium, relativeDayLabel } from '@/lib/dates';
import { UserRole } from '@/types/clinic';
import { SectionIntro } from './shared';

const PAGE_SIZE = 15;
const ROLE_TONE: Record<UserRole, 'violet' | 'sky' | 'brand' | 'amber'> = { admin: 'violet', receptionist: 'sky', doctor: 'brand', nurse: 'amber' };

export function AuditLogSection() {
  const { auditLogs, today } = useClinic();
  const [query, setQuery] = useState('');
  const [actor, setActor] = useState('');
  const [entity, setEntity] = useState('');
  const [date, setDate] = useState('');
  const [page, setPage] = useState(0);

  const rows = useMemo(() => auditLogs.map((l) => ({ ...l, date: l.date ?? today })), [auditLogs, today]);
  const actors = useMemo(() => [...new Set(rows.map((r) => r.actorName))].sort(), [rows]);
  const entities = useMemo(() => [...new Set(rows.map((r) => r.entity))].sort(), [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows
      .filter((r) => (!actor || r.actorName === actor) && (!entity || r.entity === entity) && (!date || r.date === date))
      .filter((r) => !q || `${r.action} ${r.actorName} ${r.entity}`.toLowerCase().includes(q))
      .sort((a, b) => (a.date === b.date ? b.timestamp.localeCompare(a.timestamp) : b.date.localeCompare(a.date)));
  }, [actor, date, entity, query, rows]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount - 1);
  const visible = filtered.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);
  const hasFilters = Boolean(query || actor || entity || date);

  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(0);
  };

  const exportCsv = () => {
    downloadCsv(
      `audit-log-${today}`,
      filtered.map((r) => ({ Date: r.date, Time: r.timestamp, Actor: r.actorName, Role: r.actorRole, Entity: r.entity, Action: r.action })),
      ['Date', 'Time', 'Actor', 'Role', 'Entity', 'Action']
    );
  };

  return (
    <div className="space-y-5">
      <SectionIntro
        title="Audit log"
        description={
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Read-only record of who did what. Entries can’t be edited or deleted.
          </span>
        }
        actions={
          <button type="button" onClick={exportCsv} disabled={filtered.length === 0} className="btn-secondary h-10 px-4 text-sm">
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>
        }
      />

      <Card>
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
            <input type="search" className="field pl-9" placeholder="Search actions" aria-label="Search audit log" value={query} onChange={(e) => resetPage(setQuery)(e.target.value)} />
          </div>
          <select className="field" aria-label="Filter by person" value={actor} onChange={(e) => resetPage(setActor)(e.target.value)}>
            <option value="">Everyone</option>
            {actors.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <select className="field" aria-label="Filter by area" value={entity} onChange={(e) => resetPage(setEntity)(e.target.value)}>
            <option value="">All areas</option>
            {entities.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
          <input type="date" className="field" aria-label="Filter by date" value={date} max={today} onChange={(e) => resetPage(setDate)(e.target.value)} />
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setActor('');
                setEntity('');
                setDate('');
                setPage(0);
              }}
              className="btn-secondary h-10 px-3.5 text-sm"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>

        <p className="mb-3 text-xs text-[var(--text-secondary)]" aria-live="polite">
          {filtered.length} entr{filtered.length === 1 ? 'y' : 'ies'}
          {hasFilters ? ' match your filters' : ''}
        </p>

        {filtered.length === 0 ? (
          <EmptyState
            icon={History}
            compact
            title={hasFilters ? 'No entries match' : 'No activity yet'}
            description={hasFilters ? 'Try clearing a filter or picking another date.' : 'Actions taken by staff will appear here.'}
          />
        ) : (
          <>
            <TableWrap label="Audit log entries">
              <thead>
                <tr>
                  <th scope="col" className={thClass}>When</th>
                  <th scope="col" className={thClass}>Who</th>
                  <th scope="col" className={thClass}>Area</th>
                  <th scope="col" className={thClass}>Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.id}>
                    <td className={cx(tdClass, 'whitespace-nowrap')}>
                      <p className="text-sm font-medium tabular-nums">{r.timestamp}</p>
                      <p className="text-[11px] text-[var(--text-muted)]" title={formatDateMedium(r.date)}>
                        {relativeDayLabel(r.date, today)}
                      </p>
                    </td>
                    <td className={tdClass}>
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar name={r.actorName} size={28} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{r.actorName}</p>
                          <Pill tone={ROLE_TONE[r.actorRole]} className="mt-0.5 capitalize">
                            {r.actorRole}
                          </Pill>
                        </div>
                      </div>
                    </td>
                    <td className={tdClass}>
                      <Pill>{r.entity}</Pill>
                    </td>
                    <td className={cx(tdClass, 'min-w-[260px] text-sm')}>{r.action}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>

            {pageCount > 1 && (
              <nav aria-label="Audit log pages" className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                  Showing {current * PAGE_SIZE + 1}–{Math.min(filtered.length, (current + 1) * PAGE_SIZE)} of {filtered.length}
                </p>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setPage(current - 1)} disabled={current === 0} className="btn-secondary h-9 px-3 text-sm" aria-label="Previous page">
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Prev
                  </button>
                  <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums">
                    Page {current + 1} of {pageCount}
                  </span>
                  <button type="button" onClick={() => setPage(current + 1)} disabled={current >= pageCount - 1} className="btn-secondary h-9 px-3 text-sm" aria-label="Next page">
                    Next
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </nav>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
