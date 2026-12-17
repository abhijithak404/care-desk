'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, Flag, Hash, Lock, Megaphone, Send, UserRound, X } from 'lucide-react';
import { Alert, Avatar, Pill, cx } from '@/components/ui/primitives';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { PatientPicker } from '@/components/messages/PatientPicker';
import { useClinic } from '@/context/ClinicContext';
import { useTeam, type ThreadView } from '@/context/TeamContext';
import { ROLE_LABEL } from '@/lib/permissions';
import { formatTime12, relativeDayLabel } from '@/lib/dates';
import type { TeamMessage } from '@/types/comms';
import { ROLE_TONE, TEAM_ROLES, rolePlural, joinAnd } from './team-utils';

export function TeamConversation({ view, onBack }: { view: ThreadView; onBack: () => void }) {
  const { today, user } = useClinic();
  const { markThreadRead } = useTeam();
  const scrollRef = useRef<HTMLDivElement>(null);
  const t = view.thread;
  const isChannel = t.kind === 'channel';
  const meId = user?.id ?? '';

  /* Mark read while open (also when new messages arrive). */
  useEffect(() => {
    if (view.unread > 0) markThreadRead(t.id);
  }, [markThreadRead, t.id, view.unread]);

  const count = view.messages.length;
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [t.id, count]);

  const groups = useMemo(() => {
    const out: { date: string; items: TeamMessage[] }[] = [];
    for (const m of view.messages) {
      const g = out[out.length - 1];
      if (g && g.date === m.date) g.items.push(m);
      else out.push({ date: m.date, items: [m] });
    }
    return out;
  }, [view.messages]);

  const visibleTo = (t.roles ?? []).length === TEAM_ROLES.length ? 'Everyone' : joinAnd((t.roles ?? []).map(rolePlural));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-start gap-3 border-b border-[var(--border-subtle)] px-3 py-3 sm:px-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to chats"
          className="-ml-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] lg:hidden"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        {isChannel ? (
          <span
            className={cx(
              'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl',
              t.announcementOnly ? 'bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-300' : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
            )}
          >
            {t.announcementOnly ? <Megaphone className="h-5 w-5" aria-hidden="true" /> : <Hash className="h-5 w-5" aria-hidden="true" />}
          </span>
        ) : (
          <Avatar name={view.title} src={view.other?.avatarUrl} size={44} />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h2 className="truncate text-base font-semibold text-[var(--text-primary)]">{view.title}</h2>
            {isChannel && t.announcementOnly && (
              <Pill tone="violet">
                <Megaphone className="h-3 w-3" aria-hidden="true" /> Announcements
              </Pill>
            )}
            {view.other && <Pill tone={ROLE_TONE[view.other.role]}>{ROLE_LABEL[view.other.role]}</Pill>}
            {view.other && view.other.status !== 'active' && <Pill>Inactive</Pill>}
          </div>
          <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
            {isChannel ? (t.description ?? 'Team channel') : (view.other?.title ?? '')}
          </p>
          {isChannel && (
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              Visible to {visibleTo.toLowerCase()}
              {t.announcementOnly ? ' · announcements only' : ''}
            </p>
          )}
        </div>
      </header>

      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto bg-[var(--bg-canvas)] px-3 py-3 sm:px-5"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label={`Messages in ${view.title}`}
      >
        {groups.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-10 text-center">
            <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--bg-surface)] text-[var(--text-muted)]">
              {isChannel ? <Hash className="h-5 w-5" aria-hidden="true" /> : <Avatar name={view.title} src={view.other?.avatarUrl} size={44} />}
            </span>
            <p className="text-sm font-semibold text-[var(--text-primary)]">{isChannel ? `This is the start of ${view.title}` : `Start your chat with ${view.title}`}</p>
            <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
              Keep it about clinic work. Link a patient so colleagues can open their record in one tap.
            </p>
          </div>
        ) : (
          groups.map((g) => (
            <section key={g.date} aria-label={relativeDayLabel(g.date, today)}>
              <div className="my-3 flex items-center gap-3" aria-hidden="true">
                <span className="h-px flex-1 bg-[var(--border-subtle)]" />
                <span className="rounded-full bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] shadow-xs">
                  {relativeDayLabel(g.date, today)}
                </span>
                <span className="h-px flex-1 bg-[var(--border-subtle)]" />
              </div>
              <ul className="space-y-1">
                {g.items.map((m) => (
                  <MessageRow key={m.id} m={m} mine={m.senderId === meId} />
                ))}
              </ul>
            </section>
          ))
        )}
      </div>

      <TeamComposer key={t.id} view={view} />
    </div>
  );
}

function MessageRow({ m, mine }: { m: TeamMessage; mine: boolean }) {
  return (
    <li
      className={cx(
        'flex gap-3 rounded-2xl px-2.5 py-2',
        m.urgent ? 'border border-rose-200 bg-rose-50 dark:border-rose-800/60 dark:bg-rose-950/40' : mine ? 'bg-[var(--brand-soft)]/40' : ''
      )}
    >
      <Avatar name={m.senderName} size={36} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-sm font-semibold text-[var(--text-primary)]">{mine ? 'You' : m.senderName}</span>
          <Pill tone={ROLE_TONE[m.senderRole]}>{ROLE_LABEL[m.senderRole]}</Pill>
          <time className="text-[11px] text-[var(--text-muted)] tabular-nums" dateTime={`${m.date}T${m.time}`}>
            {formatTime12(m.time)}
          </time>
          {m.urgent && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" /> Urgent
            </span>
          )}
        </p>
        <p className="mt-0.5 text-sm break-words whitespace-pre-wrap text-[var(--text-primary)]">{m.body}</p>
        {m.patientId && (
          <Link
            href={`/patients/${m.patientId}`}
            className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] transition hover:border-[var(--brand-primary)] hover:text-[var(--text-primary)]"
          >
            <UserRound className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">About {m.patientName ?? 'patient'}</span>
          </Link>
        )}
      </div>
    </li>
  );
}

function TeamComposer({ view }: { view: ThreadView }) {
  const { patients } = useClinic();
  const { sendTeamMessage } = useTeam();
  const [body, setBody] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [patientId, setPatientId] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSession, setPickerSession] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const patient = patients.find((p) => p.id === patientId);

  if (!view.canPost) {
    return (
      <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
        <Alert tone="sky" icon={Lock}>
          {view.postBlockedReason ?? 'You can read this chat but can’t post here.'}
        </Alert>
      </div>
    );
  }

  const send = () => {
    if (!body.trim()) return;
    const res = sendTeamMessage(view.thread.id, body, { urgent, patientId: patientId || undefined });
    if (!res.ok) {
      setError(res.error ?? 'Your message wasn’t sent. Try again.');
      return;
    }
    setBody('');
    setUrgent(false);
    setPatientId('');
    setError(null);
    textRef.current?.focus();
  };

  const closePicker = () => {
    setPickerOpen(false);
    setPickerSession((s) => s + 1);
  };

  return (
    <div
      className={cx(
        'shrink-0 border-t p-3 transition-colors',
        urgent ? 'border-rose-200 bg-rose-50/60 dark:border-rose-800/60 dark:bg-rose-950/20' : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
      )}
    >
      {patient && (
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-muted)] py-1 pr-1 pl-2.5 text-xs">
            <UserRound className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            <span className="truncate font-medium text-[var(--text-primary)]">About {patient.fullName}</span>
            <span className="shrink-0 text-[var(--text-muted)]">{patient.patientCode}</span>
            <button
              type="button"
              onClick={() => setPatientId('')}
              aria-label={`Remove patient ${patient.fullName}`}
              className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </span>
        </div>
      )}
      {error && (
        <p role="alert" className="mb-2 text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      <label htmlFor={`${id}-text`} className="sr-only">
        Message {view.title}
      </label>
      <textarea
        id={`${id}-text`}
        ref={textRef}
        rows={2}
        value={body}
        maxLength={2000}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }}
        aria-describedby={`${id}-hint`}
        placeholder={view.thread.kind === 'channel' ? `Message #${view.title}…` : `Message ${view.title}…`}
        className={cx('field h-auto max-h-40 min-h-[60px] py-2', urgent && 'border-rose-300 dark:border-rose-700')}
      />

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          aria-pressed={urgent}
          onClick={() => setUrgent((v) => !v)}
          className={cx(
            'chip gap-1.5',
            urgent && 'border-rose-300 bg-rose-50 font-semibold text-rose-700 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
          )}
        >
          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
          {urgent ? 'Urgent' : 'Mark urgent'}
        </button>
        <button type="button" className="chip gap-1.5" onClick={() => setPickerOpen(true)} aria-haspopup="dialog">
          <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
          {patient ? 'Change patient' : 'About patient'}
        </button>
        <button type="button" onClick={send} disabled={!body.trim()} className="btn-primary ml-auto h-9 gap-1.5 px-4 text-sm">
          <Send className="h-4 w-4" aria-hidden="true" />
          Send
        </button>
      </div>
      <p id={`${id}-hint`} className="mt-2 hidden text-[11px] text-[var(--text-muted)] sm:block">
        Enter to send · Shift + Enter for a new line{urgent ? ' · Urgent messages are highlighted for everyone' : ''}
      </p>

      <NativeDialog
        open={pickerOpen}
        onClose={closePicker}
        titleId={`${id}-picker-title`}
        title="Which patient is this about?"
        subtitle="Colleagues can open the patient’s record from the message."
        maxWidthClass="max-w-md"
      >
        {pickerOpen && (
          <PatientPicker
            key={pickerSession}
            id={`${id}-patient`}
            value=""
            onChange={(pid) => {
              if (!pid) return;
              setPatientId(pid);
              closePicker();
              requestAnimationFrame(() => textRef.current?.focus());
            }}
          />
        )}
      </NativeDialog>
    </div>
  );
}
