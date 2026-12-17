'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { AlertCircle, ChevronRight, MessageSquare, Plus } from 'lucide-react';
import { Card, CardHeader, EmptyState, Pill, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { formatDateMedium, formatTime12 } from '@/lib/dates';
import { Conversation, Patient } from '@/types/clinic';

const lastOf = (c: Conversation) => c.messages[c.messages.length - 1];
const sortKey = (c: Conversation) => {
  const m = lastOf(c);
  return m ? `${m.date} ${m.at}` : '';
};

export function MessagesTab({ patient }: { patient: Patient }) {
  const { conversations, permissions, today } = useClinic();
  const list = useMemo(
    () => conversations.filter((c) => c.patientId === patient.id).sort((a, b) => sortKey(b).localeCompare(sortKey(a))),
    [conversations, patient.id]
  );
  const canMessage = permissions.canReplyMessages;

  return (
    <Card>
      <CardHeader
        icon={MessageSquare}
        title="Conversations"
        description={patient.hasAppAccount ? 'Messages with the patient through the CareDesk app' : 'This patient doesn’t use the app yet — new messages go by SMS or email if they’ve agreed to it.'}
        actions={
          canMessage ? (
            <Link href={`/messages?patient=${patient.id}`} className="btn-primary h-9 px-4 text-xs">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> New message
            </Link>
          ) : undefined
        }
      />
      {list.length === 0 ? (
        <EmptyState compact icon={MessageSquare} title="No conversations yet" />
      ) : (
        <ul className="space-y-2">
          {list.map((c) => {
            const last = lastOf(c);
            const visible = [...c.messages].reverse().find((m) => !m.internal) ?? last;
            return (
              <li key={c.id}>
                <Link
                  href={`/messages?c=${c.id}`}
                  className={cx(
                    'flex items-center gap-3 rounded-2xl border p-3 transition hover:bg-[var(--bg-muted)]',
                    c.unread ? 'border-[var(--brand-primary)]' : 'border-[var(--border-subtle)]'
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className={cx('truncate text-sm', c.unread ? 'font-bold' : 'font-semibold')}>{c.subject}</p>
                      {c.isUrgent && (
                        <Pill tone="rose">
                          <AlertCircle className="h-3 w-3" aria-hidden="true" /> Urgent
                        </Pill>
                      )}
                      <Pill tone={c.status === 'open' ? 'amber' : 'slate'}>{c.status === 'open' ? 'Open' : 'Resolved'}</Pill>
                      {c.unread && <Pill tone="brand">Unread</Pill>}
                    </div>
                    {visible && (
                      <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                        <span className="font-medium">{visible.sender === 'patient' ? patient.fullName.split(' ')[0] : visible.senderName}:</span> {visible.body}
                      </p>
                    )}
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      {c.topic}
                      {c.assignedTo && ` · ${c.assignedTo}`}
                      {last && ` · ${last.date === today ? formatTime12(last.at) : formatDateMedium(last.date)}`}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
