'use client';

import React from 'react';
import { AlertTriangle, Hash, Megaphone, MessagesSquare, Search, SearchX } from 'lucide-react';
import { Avatar, EmptyState, cx } from '@/components/ui/primitives';
import type { ThreadView } from '@/context/TeamContext';
import { listTime, shortName } from './team-utils';

export function TeamThreadList({
  threads,
  selectedId,
  onSelect,
  search,
  onSearchChange,
  today,
  meId,
  onNewMessage,
}: {
  threads: ThreadView[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  search: string;
  onSearchChange: (q: string) => void;
  today: string;
  meId: string;
  onNewMessage: () => void;
}) {
  const q = search.trim().toLowerCase();
  const visible = q
    ? threads.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.thread.description ?? '').toLowerCase().includes(q) ||
          t.messages.some((m) => m.body.toLowerCase().includes(q) || (m.patientName ?? '').toLowerCase().includes(q))
      )
    : threads;
  const channels = visible.filter((t) => t.thread.kind === 'channel');
  const directs = visible.filter((t) => t.thread.kind === 'direct');

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b border-[var(--border-subtle)] p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
          <input
            type="search"
            className="field pl-9"
            placeholder="Search people, channels or messages"
            aria-label="Search team chats"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pb-2">
        {visible.length === 0 ? (
          q ? (
            <EmptyState
              compact
              icon={SearchX}
              title="No chats match"
              description="Try another name or word."
              action={
                <button type="button" className="btn-secondary h-9 px-3 text-xs" onClick={() => onSearchChange('')}>
                  Clear search
                </button>
              }
            />
          ) : (
            <EmptyState compact icon={MessagesSquare} title="No chats yet" description="Start a conversation with a colleague." />
          )
        ) : (
          <>
            <Section title="Channels" count={channels.length}>
              {channels.map((t) => (
                <ThreadRow key={t.thread.id} t={t} active={t.thread.id === selectedId} onSelect={onSelect} today={today} meId={meId} />
              ))}
            </Section>
            <Section
              title="Direct messages"
              count={directs.length}
              empty={
                q ? null : (
                  <div className="px-4 py-3 text-xs text-[var(--text-muted)]">
                    No direct chats yet.{' '}
                    <button type="button" onClick={onNewMessage} className="font-semibold text-[var(--brand-primary)] hover:underline">
                      Message a colleague
                    </button>
                  </div>
                )
              }
            >
              {directs.map((t) => (
                <ThreadRow key={t.thread.id} t={t} active={t.thread.id === selectedId} onSelect={onSelect} today={today} meId={meId} />
              ))}
            </Section>
          </>
        )}
      </div>
    </div>
  );
}

function Section({ title, count, children, empty }: { title: string; count: number; children: React.ReactNode; empty?: React.ReactNode }) {
  const id = `team-section-${title.replace(/\s+/g, '-').toLowerCase()}`;
  if (count === 0 && !empty) return null;
  return (
    <div className="pt-3">
      <h3 id={id} className="px-4 pb-1 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
        {title}
      </h3>
      {count === 0 ? (
        empty
      ) : (
        <ul aria-labelledby={id} className="space-y-0.5 px-2">
          {children}
        </ul>
      )}
    </div>
  );
}

function ThreadRow({ t, active, onSelect, today, meId }: { t: ThreadView; active: boolean; onSelect: (id: string) => void; today: string; meId: string }) {
  const last = t.last;
  const isChannel = t.thread.kind === 'channel';
  const announce = isChannel && t.thread.announcementOnly;
  const prefix = last ? (last.senderId === meId ? 'You: ' : isChannel ? `${shortName(last.senderName)}: ` : '') : '';
  const urgentUnread = t.unread > 0 && t.messages.some((m) => m.urgent && m.senderId !== meId && !m.readBy.includes(meId));
  const preview = last ? `${prefix}${last.body}` : isChannel ? (t.thread.description ?? 'No messages yet') : 'No messages yet';

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(t.thread.id)}
        aria-current={active ? 'true' : undefined}
        aria-label={`${t.title}${t.unread ? `, ${t.unread} unread` : ''}${urgentUnread ? ', urgent' : ''}`}
        className={cx(
          'relative flex w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--brand-primary)]',
          active ? 'bg-[var(--brand-soft)]' : 'hover:bg-[var(--bg-muted)]'
        )}
      >
        {isChannel ? (
          <span
            className={cx(
              'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
              announce ? 'bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-300' : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
            )}
          >
            {announce ? <Megaphone className="h-4 w-4" aria-hidden="true" /> : <Hash className="h-4 w-4" aria-hidden="true" />}
          </span>
        ) : (
          <Avatar name={t.title} src={t.other?.avatarUrl} size={40} />
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className={cx('truncate text-sm text-[var(--text-primary)]', t.unread ? 'font-bold' : 'font-semibold')}>{t.title}</span>
            <span className={cx('shrink-0 text-[11px] tabular-nums', t.unread ? 'font-semibold text-[var(--brand-primary)]' : 'text-[var(--text-muted)]')}>
              {listTime(last, today)}
            </span>
          </span>
          <span className="mt-0.5 flex items-center gap-1.5">
            {urgentUnread && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />}
            <span className={cx('min-w-0 flex-1 truncate text-xs', t.unread ? 'font-medium text-[var(--text-primary)]' : 'text-[var(--text-muted)]')}>
              {announce && !last ? 'Announcements' : preview}
            </span>
            {t.unread > 0 && (
              <span
                aria-hidden="true"
                className={cx(
                  'inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-bold text-white tabular-nums',
                  urgentUnread ? 'bg-rose-600 dark:bg-rose-500' : 'bg-[var(--brand-primary)]'
                )}
              >
                {t.unread}
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}
