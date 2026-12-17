'use client';

import React from 'react';
import { CheckCircle2, ChevronRight, FileText, ImageIcon, Paperclip } from 'lucide-react';
import { Avatar, EmptyState, Pill } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { relativeDayLabel } from '@/lib/dates';
import type { ClinicReport } from '@/types/clinic';
import { formatKb } from './report-utils';

export function ReviewQueue({ reports, onOpen }: { reports: ClinicReport[]; onOpen: (id: string) => void }) {
  const { today, permissions, user } = useClinic();

  if (reports.length === 0) {
    return (
      <EmptyState
        icon={CheckCircle2}
        title="Nothing waiting for review"
        description={
          user?.role === 'doctor'
            ? 'Reports for tests you ordered will appear here once they’re uploaded.'
            : 'Newly uploaded reports appear here until a doctor reviews them.'
        }
      />
    );
  }

  return (
    <ul className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl border border-[var(--border-subtle)]" aria-label="Reports to review">
      {reports.map((r) => {
        const Icon = r.fileType === 'pdf' ? FileText : ImageIcon;
        return (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => onOpen(r.id)}
              className="flex w-full items-center gap-3 px-3 py-3 text-left transition hover:bg-[var(--bg-muted)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--brand-primary)] sm:px-4"
            >
              <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 sm:inline-flex dark:bg-amber-950/50 dark:text-amber-300">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="truncate text-sm font-semibold text-[var(--text-primary)]">{r.title}</span>
                  <Pill>{r.type}</Pill>
                  {r.uploadedAt === today && <Pill tone="brand">New today</Pill>}
                </span>
                <span className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                  <Avatar name={r.patientName} size={18} />
                  <span className="truncate font-medium">{r.patientName}</span>
                  {r.orderedBy && <span className="hidden truncate sm:inline">· ordered by {r.orderedBy}</span>}
                </span>
                <span className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                  <Paperclip className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    Uploaded {relativeDayLabel(r.uploadedAt, today).toLowerCase()} by {r.uploadedBy} · {formatKb(r.sizeKb)}
                  </span>
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--brand-primary)]">
                {permissions.canReviewReports ? 'Review' : 'View'}
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
