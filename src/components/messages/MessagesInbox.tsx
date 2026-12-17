'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { FileText, Megaphone, MessageCircle, MessageSquarePlus, MessagesSquare, Send, Sparkles } from 'lucide-react';
import { PageFrame } from '@/components/workspace/WorkspaceProvider';
import { Card, EmptyState, PageHeader, Segmented, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import type { Conversation } from '@/types/clinic';
import { ConversationList } from './ConversationList';
import { ConversationThread } from './ConversationThread';
import { NewConversationDialog } from './NewConversationDialog';
import { BroadcastDialog } from './BroadcastDialog';
import { TemplatesDialog } from './TemplatesDialog';
import { OutboxView } from './OutboxView';
import { SendWhatsAppDialog } from '@/components/comms/SendWhatsAppDialog';
import { InboxFilter, activityKey, matchesFilter, matchesSearch } from './inbox-utils';

export function MessagesInbox() {
  return (
    <PageFrame access={(p) => p.canReplyMessages}>
      <InboxContent />
    </PageFrame>
  );
}

function InboxContent() {
  const { user, conversations, today, permissions, simulateIncomingMessage } = useClinic();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const cParam = searchParams.get('c');
  const patientParam = searchParams.get('patient');
  const view: 'inbox' | 'outbox' = searchParams.get('view') === 'outbox' ? 'outbox' : 'inbox';
  const [sendOpen, setSendOpen] = useState(false);

  const myName = user?.fullName;
  const [filter, setFilter] = useState<InboxFilter>(user?.role === 'doctor' ? 'mine' : 'open');
  const [search, setSearch] = useState('');
  const [topic, setTopic] = useState<Conversation['topic'] | 'all'>('all');
  const [newOpen, setNewOpen] = useState(false);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);

  const setParams = useCallback(
    (patch: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(patch).forEach(([k, v]) => (v === null ? params.delete(k) : params.set(k, v)));
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  /* ?patient=<id> → that patient's open conversation, or the New dialog prefilled. */
  const patientConversation = useMemo(
    () =>
      patientParam
        ? conversations
            .filter((c) => c.patientId === patientParam && c.status === 'open')
            .sort((a, b) => activityKey(b).localeCompare(activityKey(a)))[0]
        : undefined,
    [conversations, patientParam]
  );
  const selectedId = cParam ?? patientConversation?.id ?? null;
  const selected = conversations.find((c) => c.id === selectedId) ?? null;
  const newDialogOpen = newOpen || Boolean(patientParam && !cParam && !patientConversation && permissions.canReplyMessages);

  const counts = useMemo(() => {
    const out = { open: 0, unassigned: 0, mine: 0, urgent: 0, resolved: 0 } as Record<InboxFilter, number>;
    (Object.keys(out) as InboxFilter[]).forEach((f) => {
      out[f] = conversations.filter((c) => matchesFilter(c, f, myName)).length;
    });
    return out;
  }, [conversations, myName]);

  const unreadCount = conversations.filter((c) => c.unread && c.status === 'open').length;

  const visible = useMemo(
    () =>
      conversations
        .filter((c) => matchesFilter(c, filter, myName) && matchesSearch(c, search) && (topic === 'all' || c.topic === topic))
        .sort((a, b) => activityKey(b).localeCompare(activityKey(a))),
    [conversations, filter, myName, search, topic]
  );

  const select = (id: string) => setParams({ c: id, patient: null });
  const back = () => setParams({ c: null, patient: null });

  const closeNew = () => {
    setNewOpen(false);
    if (patientParam) setParams({ patient: null });
  };

  return (
    <div>
      <PageHeader
        eyebrow="Communication"
        title="Messages"
        description={
          unreadCount > 0
            ? `${unreadCount} unread conversation${unreadCount === 1 ? '' : 's'} · messages aren’t for emergencies`
            : 'You’re all caught up · messages aren’t for emergencies'
        }
        actions={
          view === 'outbox' ? (
            permissions.canSendPatientMessages ? (
              <button type="button" className="btn-primary h-10 gap-1.5 px-4 text-sm" onClick={() => setSendOpen(true)}>
                <Send className="h-4 w-4" aria-hidden="true" /> Send WhatsApp
              </button>
            ) : undefined
          ) : (
          <>
            <button
              type="button"
              className="btn-secondary h-10 gap-1.5 px-3.5 text-sm"
              onClick={simulateIncomingMessage}
              title="Demo: receive a message from a patient"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Simulate incoming</span>
              <span className="sm:hidden">Simulate</span>
            </button>
            <button type="button" className="btn-secondary h-10 gap-1.5 px-3.5 text-sm" onClick={() => setTemplatesOpen(true)}>
              <FileText className="h-4 w-4" aria-hidden="true" /> Templates
            </button>
            {permissions.canBroadcast && (
              <button type="button" className="btn-secondary h-10 gap-1.5 px-3.5 text-sm" onClick={() => setBroadcastOpen(true)}>
                <Megaphone className="h-4 w-4" aria-hidden="true" /> Broadcast
              </button>
            )}
            {permissions.canReplyMessages && (
              <button type="button" className="btn-primary h-10 gap-1.5 px-4 text-sm" onClick={() => setNewOpen(true)}>
                <MessageSquarePlus className="h-4 w-4" aria-hidden="true" /> New message
              </button>
            )}
          </>
          )
        }
      />

      <div className="mb-4">
        <Segmented<'inbox' | 'outbox'>
          label="Messages view"
          value={view}
          onChange={(v) => setParams({ view: v === 'outbox' ? 'outbox' : null, c: null, patient: null })}
          options={[
            {
              value: 'inbox',
              label: (
                <>
                  <MessagesSquare className="h-3.5 w-3.5" aria-hidden="true" /> Conversations
                </>
              ),
              count: unreadCount || undefined,
            },
            {
              value: 'outbox',
              label: (
                <>
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> WhatsApp & SMS
                </>
              ),
            },
          ]}
        />
      </div>

      {view === 'outbox' ? (
        <OutboxView />
      ) : (
      <Card
        padded={false}
        className="grid h-[calc(100dvh-13.5rem)] min-h-[520px] grid-cols-1 overflow-hidden lg:h-[calc(100dvh-14rem)] lg:min-h-[600px] lg:grid-cols-[minmax(300px,360px)_1fr]"
      >
        <div
          className={cx(
            'min-h-0 border-[var(--border-subtle)] lg:block lg:border-r',
            selected ? 'hidden' : 'block'
          )}
        >
          <ConversationList
            conversations={visible}
            selectedId={selectedId}
            onSelect={select}
            filter={filter}
            onFilterChange={setFilter}
            counts={counts}
            search={search}
            onSearchChange={setSearch}
            topic={topic}
            onTopicChange={setTopic}
            today={today}
            myName={myName}
          />
        </div>
        <div className={cx('min-h-0 min-w-0 lg:block', selected ? 'block' : 'hidden')}>
          {selected ? (
            <ConversationThread key={selected.id} conversation={selected} onBack={back} />
          ) : (
            <div className="flex h-full items-center justify-center bg-[var(--bg-canvas)] p-6">
              {cParam ? (
                <EmptyState
                  icon={MessagesSquare}
                  title="Conversation not found"
                  description="It may have been removed. Pick another conversation from the list."
                  action={
                    <button type="button" className="btn-secondary h-9 px-3 text-xs" onClick={back}>
                      Back to inbox
                    </button>
                  }
                />
              ) : (
                <EmptyState
                  icon={MessagesSquare}
                  title="Select a conversation"
                  description="Choose a conversation on the left to read and reply. Internal notes stay visible to staff only."
                  action={
                    permissions.canReplyMessages ? (
                      <button type="button" className="btn-primary h-9 gap-1.5 px-3.5 text-xs" onClick={() => setNewOpen(true)}>
                        <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" /> New message
                      </button>
                    ) : undefined
                  }
                />
              )}
            </div>
          )}
        </div>
      </Card>
      )}

      {permissions.canSendPatientMessages && <SendWhatsAppDialog open={sendOpen} onClose={() => setSendOpen(false)} />}
      <NewConversationDialog
        open={newDialogOpen}
        onClose={closeNew}
        initialPatientId={patientParam ?? undefined}
        onStarted={(conv) => {
          setNewOpen(false);
          setFilter('open');
          setParams({ c: conv.id, patient: null });
        }}
      />
      {permissions.canBroadcast && <BroadcastDialog open={broadcastOpen} onClose={() => setBroadcastOpen(false)} />}
      <TemplatesDialog open={templatesOpen} onClose={() => setTemplatesOpen(false)} />
    </div>
  );
}
