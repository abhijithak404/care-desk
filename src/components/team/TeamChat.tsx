'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Hash, MessageSquarePlus, MessagesSquare, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { PageFrame } from '@/components/workspace/WorkspaceProvider';
import { Alert, Card, EmptyState, PageHeader, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { useTeam } from '@/context/TeamContext';
import { ROLE_LABEL } from '@/lib/permissions';
import { TeamThreadList } from './TeamThreadList';
import { TeamConversation } from './TeamConversation';
import { NewChannelDialog, NewMessageDialog } from './TeamDialogs';
import { joinAnd, messagingRuleText, rolePlural } from './team-utils';

export function TeamChat() {
  return (
    <PageFrame>
      <TeamChatContent />
    </PageFrame>
  );
}

function TeamChatContent() {
  const { user, staff, today, permissions } = useClinic();
  const { threads, threadById, unreadTotal, canMessage, startDirect } = useTeam();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const threadParam = searchParams.get('thread');
  const toParam = searchParams.get('to');
  const meId = user?.id ?? '';

  const [search, setSearch] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const [channelOpen, setChannelOpen] = useState(false);

  const setParams = useCallback(
    (patch: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(patch).forEach(([k, v]) => (v === null ? params.delete(k) : params.set(k, v)));
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  /* ?to=<staffId> → open the existing direct chat, or start one when allowed. */
  const toTarget = toParam ? staff.find((s) => s.id === toParam) : undefined;
  const existingDirect = toParam
    ? threads.find((t) => t.thread.kind === 'direct' && t.thread.memberIds.includes(toParam) && t.thread.memberIds.includes(meId))
    : undefined;
  const toAllowed = Boolean(toParam && (existingDirect || canMessage(toParam)));
  const handledTo = useRef<string | null>(null);
  useEffect(() => {
    if (!toParam || !toAllowed || handledTo.current === toParam) return;
    handledTo.current = toParam;
    const res = startDirect(toParam);
    if (res.ok && res.threadId) setParams({ thread: res.threadId, to: null });
  }, [setParams, startDirect, toAllowed, toParam]);

  const toError = (() => {
    if (!toParam || toAllowed) return null;
    if (!toTarget) return 'That colleague wasn’t found.';
    if (toTarget.id === meId) return 'That’s you — pick a colleague to message.';
    if (toTarget.status !== 'active') return `${toTarget.fullName} isn’t active, so you can’t message them.`;
    return `You can’t message ${toTarget.fullName}. ${messagingRuleText(user?.role ?? 'receptionist', permissions.messageRoles)} ${
      permissions.canManageStaff ? 'You can change this in Roles & permissions.' : 'Ask an admin to change this in Roles & permissions.'
    }`;
  })();

  const selected = threadParam ? threadById(threadParam) : existingDirect;
  const selectedId = selected?.thread.id ?? null;
  const showConversation = Boolean(selected || threadParam);

  const select = (id: string) => setParams({ thread: id, to: null });
  const back = () => setParams({ thread: null, to: null });

  const channelCount = threads.filter((t) => t.thread.kind === 'channel').length;

  return (
    <div>
      <PageHeader
        eyebrow="Communication"
        title="Team chat"
        description={
          unreadTotal > 0
            ? `${unreadTotal} unread message${unreadTotal === 1 ? '' : 's'} · for staff only, never shown to patients`
            : 'You’re all caught up · for staff only, never shown to patients'
        }
        actions={
          <>
            {permissions.canAnnounce && (
              <button type="button" className="btn-secondary h-10 gap-1.5 px-3.5 text-sm" onClick={() => setChannelOpen(true)}>
                <Hash className="h-4 w-4" aria-hidden="true" /> New channel
              </button>
            )}
            <button type="button" className="btn-primary h-10 gap-1.5 px-4 text-sm" onClick={() => setNewOpen(true)}>
              <MessageSquarePlus className="h-4 w-4" aria-hidden="true" /> New message
            </button>
          </>
        }
      />

      {toError && (
        <div className="mb-4">
          <Alert tone="amber" icon={ShieldCheck}>
            <span>{toError}</span>{' '}
            {permissions.canManageStaff ? (
              <Link href="/settings?tab=roles" className="font-semibold underline underline-offset-2">
                Open Roles &amp; permissions
              </Link>
            ) : (
              <button type="button" className="font-semibold underline underline-offset-2" onClick={back}>
                Dismiss
              </button>
            )}
          </Alert>
        </div>
      )}

      <Card
        padded={false}
        className="grid h-[calc(100dvh-13.5rem)] min-h-[520px] grid-cols-1 overflow-hidden lg:h-[calc(100dvh-14rem)] lg:min-h-[600px] lg:grid-cols-[minmax(280px,340px)_1fr]"
      >
        <div className={cx('min-h-0 border-[var(--border-subtle)] lg:block lg:border-r', showConversation ? 'hidden' : 'block')}>
          <TeamThreadList
            threads={threads}
            selectedId={selectedId}
            onSelect={select}
            search={search}
            onSearchChange={setSearch}
            today={today}
            meId={meId}
            onNewMessage={() => setNewOpen(true)}
          />
        </div>
        <div className={cx('min-h-0 min-w-0 lg:block', showConversation ? 'block' : 'hidden')}>
          {selected ? (
            <TeamConversation key={selected.thread.id} view={selected} onBack={back} />
          ) : (
            <div className="flex h-full items-center justify-center bg-[var(--bg-canvas)] p-6">
              {threadParam ? (
                <EmptyState
                  icon={MessagesSquare}
                  title="Chat not found"
                  description="It may be a channel your role can’t see. Pick another chat from the list."
                  action={
                    <button type="button" className="btn-secondary h-9 px-3 text-xs" onClick={back}>
                      Back to chats
                    </button>
                  }
                />
              ) : (
                <EmptyState
                  icon={MessagesSquare}
                  title="Pick a chat"
                  description={
                    <>
                      You’re in {channelCount} channel{channelCount === 1 ? '' : 's'} as {user ? `${ROLE_LABEL[user.role].toLowerCase()}` : 'staff'}.{' '}
                      {permissions.messageRoles.length > 0
                        ? `You can message ${permissions.messageRoles.length === 4 ? 'everyone' : joinAnd(permissions.messageRoles.map(rolePlural))} directly.`
                        : 'Direct chats are turned off for your role.'}
                    </>
                  }
                  action={
                    <button type="button" className="btn-primary h-9 gap-1.5 px-3.5 text-xs" onClick={() => setNewOpen(true)}>
                      <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" /> New message
                    </button>
                  }
                />
              )}
            </div>
          )}
        </div>
      </Card>

      <NewMessageDialog
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onStarted={(id) => {
          setNewOpen(false);
          setSearch('');
          select(id);
        }}
      />
      {permissions.canAnnounce && (
        <NewChannelDialog
          open={channelOpen}
          onClose={() => setChannelOpen(false)}
          onCreated={(id) => {
            setChannelOpen(false);
            setSearch('');
            select(id);
          }}
        />
      )}
    </div>
  );
}
