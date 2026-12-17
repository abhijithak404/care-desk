'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileText,
  Flag,
  Lock,
  RotateCcw,
} from 'lucide-react';
import { Avatar, Pill, cx } from '@/components/ui/primitives';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { useClinic } from '@/context/ClinicContext';
import { formatTime12 } from '@/lib/dates';
import type { ChatMessage, Conversation } from '@/types/clinic';
import { Composer } from './Composer';
import { TOPIC_TONE, appointmentLabel, dayLabel, formatSize, nextAppointmentFor } from './inbox-utils';

export function ConversationThread({ conversation, onBack }: { conversation: Conversation; onBack: () => void }) {
  const {
    today,
    patients,
    appointments,
    staff,
    allDoctors,
    permissions,
    markConversationRead,
    assignConversation,
    toggleConversationUrgent,
    setConversationStatus,
  } = useClinic();
  const { openAppointment } = useWorkspace();
  const scrollRef = useRef<HTMLDivElement>(null);

  const patient = patients.find((p) => p.id === conversation.patientId);
  const nextApt = useMemo(
    () => nextAppointmentFor(conversation.patientId, appointments, today),
    [appointments, conversation.patientId, today]
  );
  const linkedApt = conversation.appointmentId ? appointments.find((a) => a.id === conversation.appointmentId) : undefined;
  const headerApt = linkedApt ?? nextApt;

  /* Mark read when opened (and when new patient messages land while open). */
  useEffect(() => {
    if (conversation.unread) markConversationRead(conversation.id);
  }, [conversation.id, conversation.unread, markConversationRead]);

  /* Keep the latest message in view. */
  const messageCount = conversation.messages.length;
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [conversation.id, messageCount]);

  const assignees = useMemo(() => {
    const team = staff
      .filter((s) => s.status === 'active' && s.role !== 'doctor' && !s.doctorId)
      .map((s) => s.fullName);
    const doctors = allDoctors.filter((d) => d.onboardingStatus === 'active').map((d) => d.name);
    const teamUnique = Array.from(new Set(['Front Desk', ...team])).filter((n) => !doctors.includes(n));
    const known = new Set([...teamUnique, ...doctors]);
    return { team: teamUnique, doctors, extra: conversation.assignedTo && !known.has(conversation.assignedTo) ? conversation.assignedTo : null };
  }, [allDoctors, conversation.assignedTo, staff]);

  const groups = useMemo(() => {
    const out: { date: string; items: ChatMessage[] }[] = [];
    for (const m of conversation.messages) {
      const g = out[out.length - 1];
      if (g && g.date === m.date) g.items.push(m);
      else out.push({ date: m.date, items: [m] });
    }
    return out;
  }, [conversation.messages]);

  const canAct = permissions.canReplyMessages;
  const resolved = conversation.status === 'resolved';

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Patient header */}
      <header className="shrink-0 border-b border-[var(--border-subtle)] px-3 py-3 sm:px-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to conversations"
            className="-ml-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] lg:hidden"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <Avatar name={conversation.patientName} size={44} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2 className="truncate text-base font-semibold text-[var(--text-primary)]">{conversation.patientName}</h2>
              {patient && <span className="text-xs text-[var(--text-muted)] tabular-nums">{patient.patientCode}</span>}
              {patient && (
                <Link
                  href={`/patients/${patient.id}`}
                  className="inline-flex items-center gap-1 rounded-full text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                >
                  Profile <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </Link>
              )}
            </div>
            <p className="mt-0.5 truncate text-sm font-medium text-[var(--text-secondary)]">{conversation.subject}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Pill tone={TOPIC_TONE[conversation.topic]}>{conversation.topic}</Pill>
              {resolved ? (
                <Pill tone="emerald">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Resolved
                </Pill>
              ) : (
                <Pill tone="sky">Open</Pill>
              )}
              {patient && patient.allergies.length > 0 && (
                <Pill tone="rose">
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" /> Allergies: {patient.allergies.join(', ')}
                </Pill>
              )}
              {headerApt ? (
                <button
                  type="button"
                  onClick={() => openAppointment(headerApt.id)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)] transition hover:border-[var(--brand-primary)] hover:text-[var(--text-primary)]"
                >
                  <CalendarClock className="h-3 w-3" aria-hidden="true" />
                  {linkedApt ? 'Linked visit' : 'Next visit'}: {appointmentLabel(headerApt, today)} · {headerApt.doctorName}
                </button>
              ) : (
                <span className="text-[11px] text-[var(--text-muted)]">No upcoming visit</span>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-3 flex flex-wrap items-center gap-2 lg:pl-14">
          <label className="flex min-w-0 items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
            <span className="shrink-0">Assigned to</span>
            <select
              className="field h-8 w-auto max-w-[12rem] py-0 text-xs"
              value={conversation.assignedTo ?? ''}
              disabled={!canAct}
              onChange={(e) => assignConversation(conversation.id, e.target.value || undefined)}
            >
              <option value="">Unassigned</option>
              {assignees.extra && <option value={assignees.extra}>{assignees.extra}</option>}
              <optgroup label="Team">
                {assignees.team.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Doctors">
                {assignees.doctors.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={conversation.isUrgent}
              disabled={!canAct}
              onClick={() => toggleConversationUrgent(conversation.id)}
              className={cx(
                'chip gap-1.5 disabled:cursor-not-allowed disabled:opacity-60',
                conversation.isUrgent &&
                  'border-rose-300 bg-rose-50 font-semibold text-rose-700 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
              )}
            >
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              {conversation.isUrgent ? 'Urgent' : 'Mark urgent'}
            </button>
            <button
              type="button"
              disabled={!canAct}
              onClick={() => setConversationStatus(conversation.id, resolved ? 'open' : 'resolved')}
              className="btn-secondary h-8 gap-1.5 px-3 text-xs"
            >
              {resolved ? (
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {resolved ? 'Reopen' : 'Resolve'}
            </button>
          </div>
        </div>
      </header>

      {conversation.isUrgent && !resolved && (
        <div
          role="status"
          className="flex shrink-0 items-start gap-2 border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Needs urgent attention. Messages aren’t for emergencies — if this sounds like one, call the patient now.
        </div>
      )}

      {/* Messages */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto bg-[var(--bg-canvas)] px-3 py-4 sm:px-5"
        role="log"
        aria-live="polite"
        aria-label={`Messages with ${conversation.patientName}`}
      >
        {groups.map((g) => (
          <section key={g.date} aria-label={dayLabel(g.date, today)} className="space-y-3">
            <div className="my-3 flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-[var(--border-subtle)]" />
              <span className="rounded-full bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] shadow-xs">
                {dayLabel(g.date, today)}
              </span>
              <span className="h-px flex-1 bg-[var(--border-subtle)]" />
            </div>
            {g.items.map((m) => (
              <MessageBubble key={m.id} message={m} />
            ))}
          </section>
        ))}
      </div>

      <Composer key={conversation.id} conversation={conversation} patient={patient} nextAppointment={nextApt} />
    </div>
  );
}

function Attachments({ items, onBrand }: { items: NonNullable<ChatMessage['attachments']>; onBrand?: boolean }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Attachments">
      {items.map((a, i) => (
        <li
          key={`${a.name}-${i}`}
          className={cx(
            'inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium',
            onBrand ? 'bg-white/20 text-white' : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
          )}
        >
          <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{a.name}</span>
          <span className="shrink-0 opacity-75">{formatSize(a.sizeKb)}</span>
        </li>
      ))}
    </ul>
  );
}

function MessageBubble({ message: m }: { message: ChatMessage }) {
  if (m.internal) {
    return (
      <article className="rounded-2xl border border-dashed border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-700/70 dark:bg-amber-950/40">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3 w-3" aria-hidden="true" /> Internal note — not visible to patient
          </span>
          <span className="font-normal text-amber-700/80 dark:text-amber-300/80">
            {m.senderName} · {formatTime12(m.at)}
          </span>
        </p>
        {m.body && <p className="mt-1 text-sm whitespace-pre-wrap text-amber-950 dark:text-amber-50">{m.body}</p>}
        {m.attachments?.length ? <Attachments items={m.attachments} /> : null}
      </article>
    );
  }
  const staff = m.sender === 'staff';
  return (
    <article className={cx('flex', staff ? 'justify-end' : 'justify-start')}>
      <div className={cx('max-w-[85%] sm:max-w-[72%]', staff && 'text-right')}>
        <div
          className={cx(
            'inline-block rounded-2xl px-3.5 py-2.5 text-left text-sm shadow-xs',
            staff
              ? 'rounded-br-md bg-[var(--brand-primary)] text-white'
              : 'rounded-bl-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
          )}
        >
          {m.body && <p className="break-words whitespace-pre-wrap">{m.body}</p>}
          {m.attachments?.length ? <Attachments items={m.attachments} onBrand={staff} /> : null}
        </div>
        <p className="mt-1 px-1 text-[11px] text-[var(--text-muted)]">
          {staff ? m.senderName : m.senderName.split(' (')[0]} · <span className="tabular-nums">{formatTime12(m.at)}</span>
        </p>
      </div>
    </article>
  );
}
