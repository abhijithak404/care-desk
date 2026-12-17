'use client';

import React, { useMemo, useState } from 'react';
import { Eye, FileText, FolderOpen, ImageIcon, Lock, Search, SearchX } from 'lucide-react';
import { Avatar, EmptyState, Pill, TableWrap, tdClass, thClass } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { formatDateMedium } from '@/lib/dates';
import type { ClinicReport } from '@/types/clinic';
import { REPORT_STATUS_META, REPORT_TYPES, formatKb } from './report-utils';

type Visibility = 'all' | 'visible' | 'clinic';

export function ReportsLibrary({ onOpen, onUpload }: { onOpen: (id: string) => void; onUpload?: () => void }) {
  const { reports } = useClinic();
  const [query, setQuery] = useState('');
  const [type, setType] = useState<ClinicReport['type'] | 'all'>('all');
  const [status, setStatus] = useState<ClinicReport['status'] | 'all'>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reports
      .filter(
        (r) =>
          (!q ||
            r.patientName.toLowerCase().includes(q) ||
            r.title.toLowerCase().includes(q) ||
            r.fileName.toLowerCase().includes(q)) &&
          (type === 'all' || r.type === type) &&
          (status === 'all' || r.status === status) &&
          (!from || r.reportDate >= from) &&
          (!to || r.reportDate <= to) &&
          (visibility === 'all' || (visibility === 'visible' ? r.visibleToPatient : !r.visibleToPatient))
      )
      .sort((a, b) => b.reportDate.localeCompare(a.reportDate) || b.uploadedAt.localeCompare(a.uploadedAt));
  }, [from, query, reports, status, to, type, visibility]);

  const anyFilter = Boolean(query.trim()) || type !== 'all' || status !== 'all' || Boolean(from) || Boolean(to) || visibility !== 'all';
  const clear = () => {
    setQuery('');
    setType('all');
    setStatus('all');
    setFrom('');
    setTo('');
    setVisibility('all');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-[minmax(200px,1.6fr)_repeat(5,minmax(0,1fr))]">
        <div className="relative col-span-2 md:col-span-3 xl:col-span-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
          <input
            type="search"
            className="field pl-9"
            placeholder="Search patient, title or file"
            aria-label="Search reports"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select className="field" aria-label="Report type" value={type} onChange={(e) => setType(e.target.value as ClinicReport['type'] | 'all')}>
          <option value="all">All types</option>
          {REPORT_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select className="field" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as ClinicReport['status'] | 'all')}>
          <option value="all">Any status</option>
          {(Object.keys(REPORT_STATUS_META) as ClinicReport['status'][]).map((s) => (
            <option key={s} value={s}>
              {REPORT_STATUS_META[s].label}
            </option>
          ))}
        </select>
        <select className="field" aria-label="Visibility" value={visibility} onChange={(e) => setVisibility(e.target.value as Visibility)}>
          <option value="all">Any visibility</option>
          <option value="visible">Visible to patient</option>
          <option value="clinic">Clinic only</option>
        </select>
        <input type="date" className="field" aria-label="From date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" className="field" aria-label="To date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
        <span aria-live="polite">
          {filtered.length} of {reports.length} report{reports.length === 1 ? '' : 's'}
        </span>
        {anyFilter && (
          <button type="button" className="font-semibold text-[var(--brand-primary)] hover:underline" onClick={clear}>
            Clear filters
          </button>
        )}
      </div>

      {reports.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No reports yet"
          description="Uploaded lab results, scans and documents will be kept here."
          action={
            onUpload ? (
              <button type="button" className="btn-primary h-9 px-4 text-xs" onClick={onUpload}>
                Upload a report
              </button>
            ) : undefined
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No reports match"
          description="Try a different search or widen the date range."
          action={
            <button type="button" className="btn-secondary h-9 px-4 text-xs" onClick={clear}>
              Clear filters
            </button>
          }
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block">
            <TableWrap label="Report library">
              <thead>
                <tr>
                  <th className={thClass}>Report</th>
                  <th className={thClass}>Patient</th>
                  <th className={thClass}>Type</th>
                  <th className={thClass}>Date</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>Visibility</th>
                  <th className={thClass}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const st = REPORT_STATUS_META[r.status];
                  const Icon = r.fileType === 'pdf' ? FileText : ImageIcon;
                  return (
                    <tr key={r.id} className="cursor-pointer transition hover:bg-[var(--bg-muted)]" onClick={() => onOpen(r.id)}>
                      <td className={tdClass}>
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="max-w-[16rem] truncate font-semibold">{r.title}</p>
                            <p className="max-w-[16rem] truncate text-xs text-[var(--text-muted)]">
                              {r.fileName} · {formatKb(r.sizeKb)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className={tdClass}>
                        <div className="flex items-center gap-2">
                          <Avatar name={r.patientName} size={24} />
                          <span className="max-w-[10rem] truncate">{r.patientName}</span>
                        </div>
                      </td>
                      <td className={tdClass}>{r.type}</td>
                      <td className={`${tdClass} whitespace-nowrap tabular-nums`}>{formatDateMedium(r.reportDate)}</td>
                      <td className={tdClass}>
                        <Pill tone={st.tone}>
                          <st.icon className="h-3 w-3" aria-hidden="true" /> {st.label}
                        </Pill>
                      </td>
                      <td className={tdClass}>
                        <VisibilityLabel visible={r.visibleToPatient} />
                      </td>
                      <td className={`${tdClass} text-right`}>
                        <button
                          type="button"
                          className="chip"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpen(r.id);
                          }}
                          aria-label={`Open ${r.title} for ${r.patientName}`}
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </TableWrap>
          </div>

          {/* Mobile cards */}
          <ul className="space-y-2 md:hidden" aria-label="Report library">
            {filtered.map((r) => {
              const st = REPORT_STATUS_META[r.status];
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(r.id)}
                    className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-left transition hover:border-[var(--border-strong)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 truncate text-sm font-semibold text-[var(--text-primary)]">{r.title}</p>
                      <span className="shrink-0 text-xs text-[var(--text-muted)] tabular-nums">{formatDateMedium(r.reportDate)}</span>
                    </div>
                    <div className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                      <Avatar name={r.patientName} size={18} />
                      <span className="truncate">{r.patientName}</span>
                      <span className="shrink-0">· {r.type}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Pill tone={st.tone}>
                        <st.icon className="h-3 w-3" aria-hidden="true" /> {st.label}
                      </Pill>
                      <VisibilityLabel visible={r.visibleToPatient} />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

function VisibilityLabel({ visible }: { visible: boolean }) {
  return visible ? (
    <span className="inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap text-teal-700 dark:text-teal-300">
      <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Patient can see
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-xs whitespace-nowrap text-[var(--text-muted)]">
      <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Clinic only
    </span>
  );
}
