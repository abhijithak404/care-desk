'use client';

import React from 'react';
import { AlertTriangle, Inbox, Lock, Paperclip, Search, SearchX, UserRound } from 'lucide-react';
import { Avatar, EmptyState, Pill, cx } from '@/components/ui/primitives';
import type { Conversation } from '@/types/clinic';
import { InboxFilter, TOPICS, TOPIC_TONE, formatListTime, lastMessageOf } from './inbox-utils';

const FILTER_LABELS: Record<InboxFilter, string> = {
  open: 'Open',
  unassigned: 'Unassigned',
  mine: 'Mine',
  urgent: 'Urgent',
  resolved: 'Resolved',
};

export function ConversationList({
  conversations,
  selectedId,
  onSelect,
  filter,
  onFilterChange,
  counts,
  search,
  onSearchChange,
  topic,
  onTopicChange,
  today,
  myName,
}: {
  conversations: Conversation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  filter: InboxFilter;
  onFilterChange: (f: InboxFilter) => void;
  counts: Record<InboxFilter, number>;
  search: string;
  onSearchChange: (q: string) => void;
  topic: Conversation['topic'] | 'all';
  onTopicChange: (t: Conversation['topic'] | 'all') => void;
  today: string;
  myName?: string;
}) {
  const filtered = Boolean(search.trim()) || topic !== 'all';

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 space-y-2.5 border-b border-[var(--border-subtle)] p-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            className="field pl-9"
            placeholder="Search patient, subject or message"
            aria-label="Search conversations"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Conversation filter"
            className="flex min-w-0 flex-1 gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none]"
          >
            {(Object.keys(FILTER_LABELS) as InboxFilter[]).map((f) => {
              const active = f === filter;
              return (
                <button
                  key={f}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onFilterChange(f)}
                  className={cx('chip shrink-0 gap-1.5', active && 'chip-on')}
                >
                  {f === 'urgent' && <AlertTriangle className="h-3 w-3" aria-hidden="true" />}
                  {FILTER_LABELS[f]}
                  <span className="tabular-nums opacity-70">{counts[f]}</span>
                </button>
              );
            })}
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <span className="shrink-0 font-medium">Topic</span>
          <select
            className="field h-8 py-0 text-xs"
            value={topic}
            onChange={(e) => onTopicChange(e.target.value as Conversation['topic'] | 'all')}
          >
            <option value="all">All topics</option>
            {TOPICS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {conversations.length === 0 ? (
          filtered ? (
            <EmptyState
              compact
              icon={SearchX}
              title="No conversations match"
              description="Try another name or keyword, or clear the topic filter."
              action={
                <button
                  type="button"
                  className="btn-secondary h-9 px-3 text-xs"
                  onClick={() => {
                    onSearchChange('');
                    onTopicChange('all');
                  }}
                >
                  Clear search
                </button>
              }
            />
          ) : (
            <EmptyState
              compact
              icon={Inbox}
              title={filter === 'mine' ? 'Nothing assigned to you' : filter === 'urgent' ? 'No urgent conversations' : 'All caught up'}
              description={
                filter === 'resolved' ? 'Resolved conversations will show up here.' : 'New patient messages will appear here as they arrive.'
              }
            />
          )
        ) : (
          <ul aria-label="Conversations" className="divide-y divide-[var(--border-subtle)]">
            {conversations.map((c) => {
              const last = lastMessageOf(c);
              const active = c.id === selectedId;
              const prefix = last?.internal ? 'Note: ' : last?.sender === 'staff' ? 'You: ' : '';
              const mine = Boolean(myName) && c.assignedTo === myName;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(c.id)}
                    aria-current={active ? 'true' : undefined}
                    className={cx(
                      'relative flex w-full gap-3 px-3 py-3 text-left transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--brand-primary)]',
                      active ? 'bg-[var(--brand-soft)]' : 'hover:bg-[var(--bg-muted)]'
                    )}
                  >
                    {active && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-[var(--brand-primary)]" />}
                    <span className="relative shrink-0">
                      <Avatar name={c.patientName} size={40} />
                      {c.unread && (
                        <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-[var(--brand-primary)] ring-2 ring-[var(--bg-surface)]">
                          <span className="sr-only">Unread</span>
                        </span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span
                          className={cx(
                            'truncate text-sm text-[var(--text-primary)]',
                            c.unread ? 'font-bold' : 'font-semibold'
                          )}
                        >
                          {c.patientName}
                        </span>
                        <span
                          className={cx(
                            'shrink-0 text-[11px] tabular-nums',
                            c.unread ? 'font-semibold text-[var(--brand-primary)]' : 'text-[var(--text-muted)]'
                          )}
                        >
                          {formatListTime(last, today)}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5">
                        {c.isUrgent && (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" aria-label="Urgent" />
                        )}
                        <span
                          className={cx(
                            'truncate text-xs',
                            c.unread ? 'font-semibold text-[var(--text-primary)]' : 'font-medium text-[var(--text-secondary)]'
                          )}
                        >
                          {c.subject}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-1 text-xs text-[var(--text-muted)]">
                        {last?.internal && <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />}
                        {last?.attachments?.length ? <Paperclip className="h-3 w-3 shrink-0" aria-hidden="true" /> : null}
                        <span className="truncate">
                          {prefix}
                          {last?.body || (last?.attachments?.length ? 'Attachment' : '')}
                        </span>
                      </span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <Pill tone={TOPIC_TONE[c.topic]}>{c.topic}</Pill>
                        {c.status === 'resolved' && <Pill tone="emerald">Resolved</Pill>}
                        <span
                          className={cx(
                            'inline-flex min-w-0 items-center gap-1 text-[11px]',
                            mine ? 'font-semibold text-[var(--brand-primary)]' : 'text-[var(--text-muted)]'
                          )}
                        >
                          <UserRound className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{c.assignedTo ? (mine ? 'You' : c.assignedTo) : 'Unassigned'}</span>
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
