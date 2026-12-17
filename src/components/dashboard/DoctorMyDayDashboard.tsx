'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Calendar,
  CheckCircle2,
  Clock,
  FilePen,
  FileText,
  MessageSquare,
  NotebookPen,
  Pill,
  Stethoscope,
  UserRoundCheck,
} from 'lucide-react';
import { formatTime12 } from '@/lib/dates';
import { DoctorTimeOffActions } from '@/components/doctors/TimeOffControls';
import { useClinic } from '@/context/ClinicContext';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Appointment } from '@/types/clinic';
import { greetingFor, greetingName, shortDate } from '@/lib/greeting';

const ARRIVED: Appointment['status'][] = ['waiting', 'checked_in'];
const UPCOMING: Appointment['status'][] = ['confirmed', 'scheduled'];
const CLOSED: Appointment['status'][] = ['completed', 'cancelled', 'no_show'];

function formatElapsed(totalSec: number) {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function DoctorMyDayDashboard({
  onSelectAppointment,
  onOpenDelayDialog,
  onOpenConsultation,
}: {
  onSelectAppointment: (apt: Appointment) => void;
  onOpenDelayDialog: (doctorId?: string) => void;
  onOpenConsultation: (apt: Appointment) => void;
}) {
  const { user, doctors, todayAppointments: appointments, patients, messages, pendingReports, consultations, settings } = useClinic();

  const doctorId = user?.doctorId ?? 'doc-1';
  const myDoctor = doctors.find((d) => d.id === doctorId) ?? doctors[0];

  const myAppointments = useMemo(
    () =>
      appointments
        .filter((a) => a.doctorId === myDoctor.id)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [appointments, myDoctor.id]
  );

  const recordFor = (aptId: string) => consultations.find((c) => c.appointmentId === aptId);

  const activeConsult = myAppointments.find((a) => a.status === 'in_consultation');
  const nextArrived = myAppointments.find((a) => ARRIVED.includes(a.status));
  const nextUpcoming = myAppointments.find((a) => UPCOMING.includes(a.status));
  const focusAppointment = activeConsult ?? nextArrived ?? nextUpcoming;
  const focusPatient = focusAppointment
    ? patients.find((p) => p.id === focusAppointment.patientId)
    : undefined;
  const focusRecord = focusAppointment ? recordFor(focusAppointment.id) : undefined;

  const counts = useMemo(
    () => ({
      done: myAppointments.filter((a) => a.status === 'completed').length,
      waiting: myAppointments.filter((a) => ARRIVED.includes(a.status)).length,
      remaining: myAppointments.filter((a) => !CLOSED.includes(a.status)).length,
    }),
    [myAppointments]
  );

  // Live visit timer driven by when the consultation actually started.
  const [now, setNow] = useState(() => Date.now());
  const [fallbackStart] = useState(() => Date.now() - 528_000);
  useEffect(() => {
    if (!activeConsult) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeConsult]);
  const elapsedSec = activeConsult
    ? (now - (activeConsult.consultStartedAt ?? fallbackStart)) / 1000
    : 0;
  const overAverage = activeConsult && elapsedSec > myDoctor.avgConsultMinutes * 60;

  const myReports = pendingReports.filter((r) => r.orderedBy === myDoctor.name);
  const myMessages = messages.filter((m) => m.assignedTo === myDoctor.name);
  const myDrafts = consultations.filter(
    (c) =>
      c.doctorId === myDoctor.id &&
      c.status === 'draft' &&
      appointments.some((a) => a.id === c.appointmentId && !CLOSED.includes(a.status))
  );

  const primaryActionLabel = (apt: Appointment) => {
    const rec = recordFor(apt.id);
    if (apt.status === 'completed') return rec ? 'View prescription' : 'View visit';
    if (apt.status === 'in_consultation') return rec ? 'Continue notes' : 'Write notes & Rx';
    if (rec?.status === 'draft') return 'Resume draft';
    return 'Start consultation';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {settings.name} <span className="mx-1">&gt;</span>{' '}
            <span className="text-[var(--text-primary)]">My Day</span>
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            {greetingFor()}, {greetingName(myDoctor.name)}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {myDoctor.specialty} · {myDoctor.room} · {counts.done} seen · {counts.waiting} waiting ·{' '}
            {counts.remaining} remaining
          </p>
          {myDoctor.adhocBreak && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
              On break until {formatTime12(myDoctor.adhocBreak.end)} · {myDoctor.adhocBreak.reason}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-secondary)]">
            <Calendar className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
            <span>{shortDate()}</span>
          </div>
          <button
            type="button"
            onClick={() => onOpenDelayDialog(myDoctor.id)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-4 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950"
          >
            <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{myDoctor.delayMinutes > 0 ? `+${myDoctor.delayMinutes}m delay` : 'Announce delay'}</span>
          </button>
          <DoctorTimeOffActions doctorId={myDoctor.id} size="sm" />
        </div>
      </div>

      {/* Top Row: Current / Next Patient + Visit Timer */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section
          aria-label="Current or next patient summary"
          className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xs lg:col-span-8"
        >
          {focusAppointment ? (
            <div className="space-y-5">
              <p className="text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                {activeConsult
                  ? 'In your room now'
                  : nextArrived
                    ? 'Next patient · arrived'
                    : 'Next patient · not arrived yet'}
              </p>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0f9d8a] to-[#1b3b4b] text-xl font-bold text-white">
                    {focusAppointment.patientName
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .slice(0, 2)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[var(--brand-primary)]">
                        {focusAppointment.tokenNo}
                      </span>
                      <StatusBadge status={focusAppointment.status} compact />
                      {focusRecord?.status === 'draft' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          <FilePen className="h-3 w-3" aria-hidden="true" /> Draft notes
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 text-xl font-bold text-[var(--text-primary)]">
                      {focusAppointment.patientName}{' '}
                      <span className="text-sm font-normal text-[var(--text-muted)]">
                        · {focusAppointment.patientAge}y {focusPatient?.sex ?? ''}
                      </span>
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)]">
                      {focusAppointment.type} at {focusAppointment.startTime} ·{' '}
                      <strong className="text-[var(--text-primary)]">{focusAppointment.reason}</strong>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectAppointment(focusAppointment)}
                    className="btn-secondary h-10 px-4 text-xs"
                  >
                    Patient summary
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenConsultation(focusAppointment)}
                    className="btn-primary h-10 px-4 text-xs"
                  >
                    {activeConsult ? (
                      <NotebookPen className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Stethoscope className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{primaryActionLabel(focusAppointment)}</span>
                  </button>
                </div>
              </div>

              {/* Persistent Allergy Banner */}
              {focusPatient && (focusPatient.allergies.length > 0 || focusPatient.chronicConditions.length > 0) && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200">
                  <span className="inline-flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {focusPatient.allergies.length
                      ? `Allergy: ${focusPatient.allergies.join(', ')}`
                      : 'No known allergies'}
                  </span>
                  {focusPatient.chronicConditions.length > 0 && (
                    <span className="font-medium text-rose-700/90 sm:ml-auto dark:text-rose-300">
                      Conditions: {focusPatient.chronicConditions.join(', ')}
                    </span>
                  )}
                </div>
              )}

              {/* Triage Vitals Strip */}
              {focusPatient?.vitals ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: 'Blood pressure', value: focusPatient.vitals.bp },
                    { label: 'Heart rate', value: `${focusPatient.vitals.pulse} bpm` },
                    { label: 'Temperature', value: `${focusPatient.vitals.tempC} °C` },
                    { label: 'SpO₂', value: `${focusPatient.vitals.spo2}%` },
                  ].map((v) => (
                    <div
                      key={v.label}
                      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                    >
                      <p className="text-[11px] text-[var(--text-muted)]">{v.label}</p>
                      <p className="mt-0.5 text-lg font-bold tabular-nums">{v.value}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl border border-dashed border-[var(--border-strong)] px-4 py-3 text-xs text-[var(--text-muted)]">
                  Vitals not recorded at triage yet — you can enter them in the consultation.
                </p>
              )}
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 py-10 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-500" aria-hidden="true" />
              <p className="text-base font-bold">All caught up</p>
              <p className="text-sm text-[var(--text-muted)]">
                No patients waiting or scheduled for the rest of today.
              </p>
            </div>
          )}
        </section>

        {/* Visit Timer */}
        <section
          aria-label="Consultation timer"
          className="flex flex-col justify-between rounded-3xl bg-gradient-to-br from-[#132b38] via-[#1b3b4b] to-[#0f222d] p-6 text-white shadow-md lg:col-span-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-teal-200">Visit timer</span>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              {activeConsult ? activeConsult.tokenNo : 'Standby'}
            </span>
          </div>
          <div className="my-4">
            <p
              className={`font-mono text-4xl font-bold tracking-wider tabular-nums ${
                overAverage ? 'text-amber-300' : ''
              }`}
              aria-live="off"
            >
              {formatElapsed(elapsedSec)}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              {activeConsult
                ? `${activeConsult.patientName} · your average is ${myDoctor.avgConsultMinutes} min`
                : `No active visit · average ${myDoctor.avgConsultMinutes} min per patient`}
            </p>
          </div>
          {activeConsult ? (
            <button
              type="button"
              onClick={() => onOpenConsultation(activeConsult)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-4 text-xs font-bold text-[#132b38] transition hover:bg-teal-50"
            >
              <Pill className="h-4 w-4" aria-hidden="true" />
              <span>Finish visit &amp; prescribe</span>
            </button>
          ) : nextArrived ? (
            <button
              type="button"
              onClick={() => onOpenConsultation(nextArrived)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-teal-400 px-4 text-xs font-bold text-slate-950 transition hover:bg-teal-300"
            >
              <UserRoundCheck className="h-4 w-4" aria-hidden="true" />
              <span>Call in {nextArrived.patientName.split(' ')[0]} ({nextArrived.tokenNo})</span>
            </button>
          ) : (
            <p className="rounded-full bg-white/10 px-4 py-3 text-center text-xs text-slate-300">
              Waiting for the next patient to arrive
            </p>
          )}
        </section>
      </div>

      {/* Bottom Row: Day List + Pending Tasks */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section
          aria-label="Today's patient schedule"
          className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs lg:col-span-8"
        >
          <h2 className="mb-4 text-base font-bold text-[var(--text-primary)]">
            Today&apos;s patient list ({myAppointments.length})
          </h2>
          <ul className="space-y-2.5">
            {myAppointments.map((apt) => {
              const rec = recordFor(apt.id);
              const canConsult = !['cancelled', 'no_show'].includes(apt.status);
              const isFocus = apt.id === focusAppointment?.id;
              return (
                <li
                  key={apt.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 sm:flex-nowrap ${
                    isFocus
                      ? 'border-[var(--brand-primary)]/50 bg-[var(--brand-soft)]/60'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-bold tabular-nums text-[var(--text-primary)]">
                      <Clock className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                      {apt.startTime}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {apt.patientName}{' '}
                        <span className="text-xs font-normal text-[var(--text-muted)]">({apt.tokenNo})</span>
                      </p>
                      <p className="truncate text-xs text-[var(--text-muted)]">
                        {apt.type} · {apt.reason}
                        {rec?.status === 'finalized' && rec.diagnoses.length > 0 && (
                          <> · <span className="text-[var(--text-secondary)]">Dx: {rec.diagnoses[0]}</span></>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge status={apt.status} compact />
                    {rec?.status === 'draft' && !CLOSED.includes(apt.status) && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        Draft
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectAppointment(apt)}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--bg-muted)]"
                    >
                      Details
                    </button>
                    {canConsult && (apt.status !== 'completed' || rec) && (
                      <button
                        type="button"
                        onClick={() => onOpenConsultation(apt)}
                        className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                          apt.status === 'completed'
                            ? 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--brand-primary)] hover:bg-[var(--bg-muted)]'
                            : 'bg-[var(--brand-primary)] text-white hover:bg-[var(--brand-primary-hover)]'
                        }`}
                      >
                        {apt.status === 'completed'
                          ? 'View Rx'
                          : apt.status === 'in_consultation'
                            ? 'Continue'
                            : rec?.status === 'draft'
                              ? 'Resume'
                              : 'Start'}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          aria-label="Pending clinical tasks"
          className="space-y-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs lg:col-span-4"
        >
          <h2 className="text-base font-bold text-[var(--text-primary)]">Pending clinical tasks</h2>

          {myDrafts.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                Unsigned notes ({myDrafts.length})
              </p>
              {myDrafts.map((d) => {
                const apt = appointments.find((a) => a.id === d.appointmentId);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => apt && onOpenConsultation(apt)}
                    className="flex w-full items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-left transition hover:border-amber-300 dark:border-amber-800/60 dark:bg-amber-950/40"
                  >
                    <FilePen className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[var(--text-primary)]">
                        {d.patientName} · {d.tokenNo}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Saved {d.updatedAt} · {d.prescription.length} medicine(s)
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="space-y-2.5">
            <p className="text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Reports to review ({myReports.length})
            </p>
            {myReports.length === 0 && <p className="text-xs text-[var(--text-muted)]">Nothing to review.</p>}
            {myReports.map((rep) => (
              <div
                key={rep.id}
                className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
              >
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[var(--text-primary)]">{rep.testName}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {rep.patientName} · {rep.orderedDate}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2.5">
            <p className="text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Assigned messages ({myMessages.length})
            </p>
            {myMessages.length === 0 && <p className="text-xs text-[var(--text-muted)]">No messages.</p>}
            {myMessages.map((msg) => (
              <div
                key={msg.id}
                className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
              >
                <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[var(--text-primary)]">{msg.patientName}</p>
                  <p className="line-clamp-2 text-[11px] text-[var(--text-secondary)]">{msg.preview}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
