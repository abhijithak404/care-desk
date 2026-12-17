'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CalendarCheck2, CalendarClock, CornerDownRight, MessageCircle, Receipt } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { useComms } from '@/context/CommsContext';
import { EmptyState, cx } from '@/components/ui/primitives';
import type { OutboundMessage } from '@/types/comms';
import { CHANNEL_LABEL, ChannelIcon, DemoTag, StatusTicks, demoBtn, templateLabel, whenLabel } from './comms-ui';

const PAGE = 30;

export function MessageLog({
  messages,
  showPatient = true,
  emptyTitle = 'No messages yet',
  emptyDescription = 'WhatsApp and SMS messages sent to patients appear here.',
  label = 'Message log',
  pageSize = PAGE,
}: {
  messages: OutboundMessage[];
  showPatient?: boolean;
  emptyTitle?: string;
  emptyDescription?: React.ReactNode;
  label?: string;
  pageSize?: number;
}) {
  const [limit, setLimit] = useState(pageSize);

  if (messages.length === 0) {
    return <EmptyState icon={MessageCircle} title={emptyTitle} description={emptyDescription} compact />;
  }

  const shown = messages.slice(0, limit);
  return (
    <div className="min-w-0">
      <ul aria-label={label} className="space-y-2">
        {shown.map((m) => (
          <MessageItem key={m.id} message={m} showPatient={showPatient} />
        ))}
      </ul>
      {messages.length > shown.length && (
        <div className="mt-3 flex flex-col items-center gap-2 text-xs text-[var(--text-secondary)]">
          <span>
            Showing {shown.length} of {messages.length}
          </span>
          <button type="button" className="btn-secondary h-9 px-4 text-xs" onClick={() => setLimit((l) => l + pageSize)}>
            Show more
          </button>
        </div>
      )}
    </div>
  );
}

function MessageItem({ message: m, showPatient }: { message: OutboundMessage; showPatient: boolean }) {
  const { notificationTemplates, today } = useClinic();
  const { simulateReply } = useComms();
  const [expanded, setExpanded] = useState(false);
  const long = m.body.length > 120;
  const bodyId = `msg-body-${m.id}`;
  const canSimulate = m.channel === 'whatsapp' && Boolean(m.reminderKind) && !m.reply && m.status !== 'failed' && m.status !== 'skipped';
  const [replyDate, replyTime] = m.reply?.at.split(' ') ?? [];

  return (
    <li className="rounded-2xl border border-[var(--border-subtle)] p-3">
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-muted)]">
          <ChannelIcon channel={m.channel} />
          <span className="sr-only">{CHANNEL_LABEL[m.channel]}</span>
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <p className="min-w-0 text-sm font-semibold text-[var(--text-primary)]">
              {showPatient ? (
                <>
                  <Link href={`/patients/${m.patientId}`} className="hover:text-[var(--brand-primary)] hover:underline">
                    {m.patientName}
                  </Link>
                  <span className="font-normal text-[var(--text-muted)]"> · </span>
                </>
              ) : null}
              <span className={cx(showPatient && 'font-medium text-[var(--text-secondary)]')}>{templateLabel(m.templateKey, notificationTemplates)}</span>
              {m.reminderKind && <span className="ml-1.5 text-xs font-medium text-[var(--text-muted)]">({m.reminderKind})</span>}
            </p>
            <time className="shrink-0 text-xs text-[var(--text-muted)] tabular-nums" dateTime={`${m.date}T${m.time}`}>
              {whenLabel(m.date, m.time, today)}
            </time>
          </div>

          <p id={bodyId} className={cx('mt-1 text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-[var(--text-secondary)]', !expanded && 'line-clamp-2')}>
            {m.body}
          </p>
          {long && (
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={bodyId}
              onClick={() => setExpanded((v) => !v)}
              className="mt-0.5 text-xs font-semibold text-[var(--brand-primary)] hover:underline"
            >
              {expanded ? 'Show less' : 'Show full message'}
            </button>
          )}

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span aria-live="polite" className="min-w-0">
              <StatusTicks status={m.status} note={m.statusNote} />
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              {m.sentBy} · {m.phone}
            </span>
            {m.invoiceId && (
              <Link href={`/billing/${m.invoiceId}`} className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand-primary)] hover:underline">
                <Receipt className="h-3 w-3" aria-hidden="true" />
                Invoice
              </Link>
            )}
          </div>

          {m.reply && (
            <div className="mt-2 flex items-start gap-1.5 rounded-xl bg-[var(--bg-muted)] px-2.5 py-1.5 text-xs">
              <CornerDownRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              <span className="min-w-0 text-[var(--text-primary)]">
                <span className="font-semibold">Patient replied “{m.reply.body}”</span>
                {m.reply.action === 'confirmed' && (
                  <span className="ml-1 inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                    <CalendarCheck2 className="h-3 w-3" aria-hidden="true" /> Confirmed
                  </span>
                )}
                {m.reply.action === 'reschedule_requested' && (
                  <span className="ml-1 inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                    <CalendarClock className="h-3 w-3" aria-hidden="true" /> Wants to reschedule
                  </span>
                )}
                {replyDate && <span className="ml-1 text-[var(--text-muted)]">· {whenLabel(replyDate, replyTime ?? '00:00', today)}</span>}
              </span>
            </div>
          )}

          {canSimulate && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl border border-dashed border-violet-200 p-1.5 dark:border-violet-800/60" role="group" aria-label="Simulate patient reply (demo)">
              <DemoTag />
              <button type="button" className={demoBtn} onClick={() => simulateReply(m.id, 'confirm')}>
                Simulate reply: 1 Confirm
              </button>
              <button type="button" className={demoBtn} onClick={() => simulateReply(m.id, 'reschedule')}>
                2 Reschedule
              </button>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
