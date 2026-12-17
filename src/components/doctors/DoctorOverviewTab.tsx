'use client';

import React, { useMemo } from 'react';
import { CalendarCheck, CalendarDays, GraduationCap, Mail, Phone, Timer, UserCheck, UserX } from 'lucide-react';
import { Card, CardHeader, EmptyState, StatTile } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { useClinic } from '@/context/ClinicContext';
import { addDaysISO, formatDateMedium, formatTime12, minutesToTime, timeToMinutes } from '@/lib/dates';
import { getDoctorDayWindow } from '@/lib/scheduling';
import { Doctor } from '@/types/clinic';

export function DoctorOverviewTab({ doctor }: { doctor: Doctor }) {
  const { appointments, today, holidays } = useClinic();
  const { openAppointment } = useWorkspace();

  const stats = useMemo(() => {
    const from = addDaysISO(today, -30);
    const recent = appointments.filter((a) => a.doctorId === doctor.id && a.date >= from && a.date < today);
    const completed = recent.filter((a) => a.status === 'completed');
    const noShows = recent.filter((a) => a.status === 'no_show').length;
    const timed = completed.filter((a) => typeof a.consultMinutes === 'number');
    const avg = timed.length ? Math.round(timed.reduce((s, a) => s + (a.consultMinutes ?? 0), 0) / timed.length) : null;
    const attended = completed.length + noShows;
    return {
      completed: completed.length,
      avg,
      noShowRate: attended ? Math.round((noShows / attended) * 100) : null,
      noShows,
      patients: new Set(completed.map((a) => a.patientId)).size,
    };
  }, [appointments, doctor.id, today]);

  const todayList = useMemo(
    () =>
      appointments
        .filter((a) => a.doctorId === doctor.id && a.date === today && a.status !== 'rescheduled')
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)),
    [appointments, doctor.id, today]
  );
  const dayWindow = getDoctorDayWindow(doctor, today, holidays);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Visits completed" value={stats.completed} hint="Last 30 days" icon={CalendarCheck} />
        <StatTile
          label="Avg consult"
          value={stats.avg !== null ? `${stats.avg} min` : '—'}
          hint={`Target ${doctor.avgConsultMinutes} min`}
          icon={Timer}
          tone="violet"
        />
        <StatTile
          label="No-show rate"
          value={stats.noShowRate !== null ? `${stats.noShowRate}%` : '—'}
          hint={`${stats.noShows} missed`}
          icon={UserX}
          tone={stats.noShowRate !== null && stats.noShowRate >= 15 ? 'rose' : 'amber'}
        />
        <StatTile label="Patients seen" value={stats.patients} hint="Unique, last 30 days" icon={UserCheck} tone="sky" />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="About" description="Shown to patients in the app" />
          {doctor.bio.trim() ? (
            <p className="text-sm leading-relaxed whitespace-pre-line text-[var(--text-secondary)]">{doctor.bio}</p>
          ) : (
            <p className="text-sm text-[var(--text-muted)] italic">No bio yet.</p>
          )}
          <div className="mt-5">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              Education
            </h3>
            {doctor.education.length ? (
              <ol className="space-y-2.5 border-l-2 border-[var(--border-subtle)] pl-4">
                {doctor.education.map((e, i) => (
                  <li key={i} className="relative">
                    <span className="absolute top-1.5 -left-[21px] h-2 w-2 rounded-full bg-[var(--brand-primary)]" aria-hidden="true" />
                    <p className="text-sm font-semibold text-[var(--text-primary)]">{e.degree}</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {e.institution}
                      {e.year && <span className="tabular-nums"> · {e.year}</span>}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-[var(--text-muted)] italic">No education added.</p>
            )}
          </div>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <h3 className="mb-1.5 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">Languages</h3>
              <div className="flex flex-wrap gap-1.5">
                {doctor.languages.length ? (
                  doctor.languages.map((l) => (
                    <span key={l} className="chip">
                      {l}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-[var(--text-muted)]">—</span>
                )}
              </div>
            </div>
            <div className="min-w-0">
              <h3 className="mb-1.5 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">Contact</h3>
              <p className="flex min-w-0 items-center gap-1.5 text-sm text-[var(--text-secondary)]">
                <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <a href={`mailto:${doctor.email}`} className="truncate hover:text-[var(--brand-primary)] hover:underline">
                  {doctor.email}
                </a>
              </p>
              {doctor.phone && (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--text-secondary)]">
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {doctor.phone}
                </p>
              )}
              <p className="mt-1 text-xs text-[var(--text-muted)]">Joined {formatDateMedium(doctor.joinedAt)}</p>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            icon={CalendarDays}
            title="Today"
            description={
              dayWindow.working
                ? `${formatTime12(minutesToTime(dayWindow.start))} – ${formatTime12(minutesToTime(dayWindow.end))}${dayWindow.modified ? ' · changed hours' : ''}`
                : dayWindow.reason
            }
          />
          {todayList.length === 0 ? (
            <EmptyState compact icon={CalendarDays} title="No appointments today" />
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {todayList.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => openAppointment(a.id)}
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-[var(--bg-muted)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
                  >
                    <span className="w-16 shrink-0 text-xs font-semibold text-[var(--text-primary)] tabular-nums">{formatTime12(a.startTime)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-[var(--text-primary)]">{a.patientName}</span>
                      <span className="block truncate text-xs text-[var(--text-muted)]">
                        {a.type} · {a.reason}
                      </span>
                    </span>
                    <StatusBadge status={a.status} compact />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
