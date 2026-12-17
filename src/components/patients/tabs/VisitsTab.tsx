'use client';

import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronRight, Lock, Pill as PillIcon } from 'lucide-react';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { Card, EmptyState, Pill, Segmented, cx } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useClinic } from '@/context/ClinicContext';
import { diffDaysISO, formatDateMedium, formatTime12, relativeDayLabel } from '@/lib/dates';
import { Appointment, Patient } from '@/types/clinic';
import { sortByDateTime } from '../patientUtils';

type View = 'all' | 'upcoming' | 'past';

export function VisitsTab({ patient, upcomingIds }: { patient: Patient; upcomingIds: Set<string> }) {
  const { appointments, consultations, permissions, today } = useClinic();
  const { openAppointment } = useWorkspace();
  const [view, setView] = useState<View>('all');

  const all = useMemo(
    () => appointments.filter((a) => a.patientId === patient.id).sort((a, b) => sortByDateTime(b, a)),
    [appointments, patient.id]
  );
  const consultByApt = useMemo(() => {
    const m = new Map<string, (typeof consultations)[number]>();
    consultations.forEach((c) => c.patientId === patient.id && m.set(c.appointmentId, c));
    return m;
  }, [consultations, patient.id]);

  const upcoming = all.filter((a) => upcomingIds.has(a.id));
  const past = all.filter((a) => !upcomingIds.has(a.id));
  const list = view === 'upcoming' ? upcoming : view === 'past' ? past : all;

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Visit history</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            {past.filter((a) => a.status === 'completed').length} completed · {past.filter((a) => a.status === 'no_show').length} no-show ·{' '}
            {past.filter((a) => a.status === 'cancelled').length} cancelled
          </p>
        </div>
        <Segmented<View>
          label="Visit filter"
          size="sm"
          value={view}
          onChange={setView}
          options={[
            { value: 'all', label: 'All', count: all.length },
            { value: 'upcoming', label: 'Upcoming', count: upcoming.length },
            { value: 'past', label: 'Past', count: past.length },
          ]}
        />
      </div>
      {list.length === 0 ? (
        <EmptyState compact icon={CalendarDays} title={view === 'upcoming' ? 'Nothing booked' : 'No visits yet'} />
      ) : (
        <ol className="relative space-y-2">
          {list.map((a) => (
            <VisitRow
              key={a.id}
              a={a}
              today={today}
              consult={consultByApt.get(a.id)}
              showClinical={permissions.canViewClinicalNotes}
              onOpen={() => openAppointment(a.id)}
            />
          ))}
        </ol>
      )}
    </Card>
  );
}

function VisitRow({
  a,
  today,
  consult,
  showClinical,
  onOpen,
}: {
  a: Appointment;
  today: string;
  consult?: ReturnType<typeof useClinic>['consultations'][number];
  showClinical: boolean;
  onOpen: () => void;
}) {
  const finalized = consult?.status === 'finalized';
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={cx(
          'w-full rounded-2xl border border-[var(--border-subtle)] p-3.5 text-left transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-muted)]',
          (a.status === 'cancelled' || a.status === 'rescheduled') && 'opacity-75'
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold">
              {Math.abs(diffDaysISO(a.date, today)) <= 1 ? relativeDayLabel(a.date, today) : formatDateMedium(a.date)}
              <span className="font-normal text-[var(--text-secondary)]"> · {formatTime12(a.startTime)}</span>
            </p>
            <p className="truncate text-xs text-[var(--text-secondary)]">
              {a.type} · {a.doctorName}
              {a.reason && ` · ${a.reason}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={a.status} compact />
            <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
          </div>
        </div>
        {a.status === 'completed' &&
          (showClinical ? (
            finalized ? (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-2.5">
                {consult.diagnoses.map((d) => (
                  <Pill key={d} tone="violet">
                    {d}
                  </Pill>
                ))}
                <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                  <PillIcon className="h-3 w-3" aria-hidden="true" />
                  {consult.prescription.length} medicine{consult.prescription.length === 1 ? '' : 's'}
                </span>
                {(consult.version ?? 1) > 1 && <Pill tone="amber">Amended v{consult.version}</Pill>}
              </div>
            ) : (
              <p className="mt-2 text-xs text-[var(--text-muted)]">No signed note for this visit.</p>
            )
          ) : (
            <p className="mt-2 inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
              <Lock className="h-3 w-3" aria-hidden="true" /> Clinical notes aren’t available for your role
            </p>
          ))}
      </button>
    </li>
  );
}
