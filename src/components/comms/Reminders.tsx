'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { BellRing, CalendarCheck2, ChevronDown, Moon, Send, Settings2 } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { useComms } from '@/context/CommsContext';
import { Avatar, Card, CardHeader, EmptyState, cx } from '@/components/ui/primitives';
import { formatDateMedium, formatTime12 } from '@/lib/dates';
import type { DueReminder } from '@/types/comms';
import { ChannelBadge } from './comms-ui';

const VISIBLE = 4;

function useReminderState() {
  const { permissions } = useClinic();
  const { dueReminders, sendReminders, commsSettings, inQuietHours } = useComms();
  const reachable = dueReminders.filter((r) => r.channel);
  const canSend = permissions.canSendPatientMessages;
  return { dueReminders, reachable, sendReminders, commsSettings, inQuietHours, canSend, canManageSettings: permissions.canManageSettings };
}

function quietLabel(start: string, end: string) {
  return `${formatTime12(start)}–${formatTime12(end)}`;
}

/** Auto-send on/off state; links to Settings → WhatsApp & reminders for admins. */
function AutoSendState({ on, canManage }: { on: boolean; canManage: boolean }) {
  const inner = (
    <>
      <span className={cx('h-1.5 w-1.5 rounded-full', on ? 'bg-green-500 dark:bg-green-400' : 'bg-[var(--border-strong)]')} aria-hidden="true" />
      Auto-send {on ? 'on' : 'off'}
      {canManage && <Settings2 className="h-3 w-3" aria-hidden="true" />}
    </>
  );
  const cls = 'inline-flex h-7 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2.5 text-xs font-semibold text-[var(--text-secondary)]';
  return canManage ? (
    <Link href="/settings?tab=messaging" className={cx(cls, 'hover:text-[var(--text-primary)]')} aria-label={`Auto-send is ${on ? 'on' : 'off'}. Change in Settings, WhatsApp and reminders`}>
      {inner}
    </Link>
  ) : (
    <span className={cls} title="An administrator can change this in Settings">
      {inner}
    </span>
  );
}

/** Full panel for the Appointments page. */
export function RemindersPanel() {
  const { dueReminders, reachable, sendReminders, commsSettings, inQuietHours, canSend, canManageSettings } = useReminderState();
  const [expanded, setExpanded] = useState(false);
  const [open, setOpen] = useState(true);

  if (!canSend) return null;

  const soon = dueReminders.filter((r) => r.kind === '2h');
  const tomorrow = dueReminders.filter((r) => r.kind === '24h');
  const unreachable = dueReminders.length - reachable.length;
  const ordered = [...soon, ...tomorrow];
  const shown = expanded ? ordered : ordered.slice(0, VISIBLE);
  const remindersOff = !commsSettings.reminder24h && !commsSettings.reminder2h;

  return (
    <Card aria-labelledby="reminders-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="reminders-body"
          className="flex min-w-0 items-start gap-2.5 rounded-xl text-left"
        >
          <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)]">
            <BellRing className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span id="reminders-title" className="flex items-center gap-1.5 text-base font-semibold text-[var(--text-primary)]">
              WhatsApp reminders
              <ChevronDown className={cx('h-4 w-4 text-[var(--text-muted)] transition', !open && '-rotate-90')} aria-hidden="true" />
            </span>
            <span aria-live="polite" className="mt-0.5 block text-xs text-[var(--text-secondary)]">
              {dueReminders.length === 0
                ? 'Nothing due right now'
                : `${dueReminders.length} due · ${soon.length} starting soon · ${tomorrow.length} for tomorrow${unreachable ? ` · ${unreachable} without consent` : ''}`}
            </span>
          </span>
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <AutoSendState on={commsSettings.autoSend} canManage={canManageSettings} />
          <button
            type="button"
            className="btn-primary h-9 gap-1.5 px-3.5 text-xs"
            disabled={reachable.length === 0}
            onClick={() => sendReminders(reachable)}
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Send all due{reachable.length ? ` (${reachable.length})` : ''}
          </button>
        </div>
      </div>

      {open && (
        <div id="reminders-body" className="mt-4">
          {ordered.length === 0 ? (
            <EmptyState
              compact
              icon={CalendarCheck2}
              title={remindersOff ? 'Reminders are turned off' : 'All reminders sent'}
              description={
                remindersOff
                  ? 'Turn on 24-hour or 2-hour reminders in Settings → WhatsApp & reminders.'
                  : 'Tomorrow’s patients and visits in the next 2 hours have been reminded.'
              }
            />
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)]" aria-label="Due reminders">
              {shown.map((r) => (
                <ReminderRow key={`${r.appointmentId}:${r.kind}`} reminder={r} onSend={() => sendReminders([r])} />
              ))}
            </ul>
          )}
          {ordered.length > VISIBLE && (
            <button type="button" className="mt-2 text-xs font-semibold text-[var(--brand-primary)] hover:underline" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
              {expanded ? 'Show fewer' : `Show all ${ordered.length}`}
            </button>
          )}
          <p className="mt-3 flex items-start gap-1.5 text-xs text-[var(--text-muted)]">
            <Moon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Quiet hours {quietLabel(commsSettings.quietStart, commsSettings.quietEnd)}: automatic reminders wait until morning.
              {inQuietHours ? ' It’s quiet hours now — messages you send by hand still go out.' : ''}
            </span>
          </p>
        </div>
      )}
    </Card>
  );
}

function ReminderRow({ reminder: r, onSend }: { reminder: DueReminder; onSend: () => void }) {
  const { today } = useClinic();
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5">
      <Avatar name={r.patientName} size={32} />
      <div className="min-w-0 flex-1">
        <Link href={`/patients/${r.patientId}`} className="block truncate text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline">
          {r.patientName}
        </Link>
        <p className="truncate text-xs text-[var(--text-secondary)]">
          {r.doctorName} · {r.date === today ? 'Today' : formatDateMedium(r.date)} {formatTime12(r.time)}
          <span className="text-[var(--text-muted)]"> · {r.kind === '2h' ? 'Starting soon' : '24h reminder'}</span>
        </p>
      </div>
      <ChannelBadge channel={r.channel} />
      {r.channel ? (
        <button type="button" className="btn-secondary h-8 gap-1 px-3 text-xs" onClick={onSend} aria-label={`Send reminder to ${r.patientName}`}>
          <Send className="h-3.5 w-3.5" aria-hidden="true" /> Send
        </button>
      ) : (
        <Link href={`/patients/${r.patientId}?tab=documents`} className="text-xs font-semibold text-[var(--brand-primary)] hover:underline">
          Record consent
        </Link>
      )}
    </li>
  );
}

/** Compact card for the reception / admin dashboard. */
export function RemindersDueCard() {
  const { dueReminders, reachable, sendReminders, commsSettings, canSend, canManageSettings } = useReminderState();
  if (!canSend) return null;
  const soon = dueReminders.filter((r) => r.kind === '2h').length;
  const tomorrow = dueReminders.length - soon;
  const unreachable = dueReminders.length - reachable.length;

  return (
    <Card>
      <CardHeader
        title="Reminders due"
        icon={BellRing}
        description={<span aria-live="polite">{dueReminders.length ? `${soon} starting soon · ${tomorrow} for tomorrow` : 'Nothing due right now'}</span>}
        actions={<AutoSendState on={commsSettings.autoSend} canManage={canManageSettings} />}
      />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-2xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">{reachable.length}</p>
          <p className="text-xs text-[var(--text-secondary)]">
            ready to send{unreachable ? ` · ${unreachable} without consent` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/appointments" className="btn-secondary h-9 px-3.5 text-xs">
            Review
          </Link>
          <button type="button" className="btn-primary h-9 gap-1.5 px-3.5 text-xs" disabled={reachable.length === 0} onClick={() => sendReminders(reachable)}>
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Send {reachable.length || ''}
          </button>
        </div>
      </div>
    </Card>
  );
}
