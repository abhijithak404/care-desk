'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useClinic } from '@/context/ClinicContext';
import type { StaffMember, UserRole } from '@/types/clinic';
import type { TeamMessage, TeamThread } from '@/types/comms';
import { ROLE_LABEL } from '@/lib/permissions';
import { addDaysISO, nowHHMM } from '@/lib/dates';
import { TODAY } from '@/lib/seed';

/* ------------------------------------------------------------------ */
/* Shape                                                               */
/* ------------------------------------------------------------------ */

export interface ThreadView {
  thread: TeamThread;
  /** Display name: channel name, or the other person in a direct chat. */
  title: string;
  /** The other member of a direct chat. */
  other?: StaffMember;
  messages: TeamMessage[];
  last?: TeamMessage;
  unread: number;
  /** Whether the signed-in user may post here. */
  canPost: boolean;
  /** Why posting is blocked, for the composer hint. */
  postBlockedReason?: string;
}

type Result = { ok: boolean; error?: string };

interface TeamContextValue {
  threads: ThreadView[];
  threadById: (id: string) => ThreadView | undefined;
  unreadTotal: number;
  /** Active staff the signed-in user may start a direct chat with (role matrix). */
  messageableStaff: StaffMember[];
  canMessage: (staffId: string) => boolean;
  /** Opens (or creates) the direct chat with a colleague. Returns the thread id. */
  startDirect: (staffId: string) => Result & { threadId?: string };
  sendTeamMessage: (threadId: string, body: string, opts?: { urgent?: boolean; patientId?: string }) => Result;
  /** Admins / announcers: create a channel for some roles. */
  createChannel: (input: { name: string; description?: string; roles: UserRole[]; announcementOnly: boolean }) => Result & { threadId?: string };
  markThreadRead: (threadId: string) => void;
}

const TeamContext = createContext<TeamContextValue | undefined>(undefined);

/* ------------------------------------------------------------------ */
/* Seed & persistence                                                  */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = 'caredesk_team_v1';
const ALL_ROLES: UserRole[] = ['admin', 'receptionist', 'doctor', 'nurse'];
const y = addDaysISO(TODAY, -1);

const SEED_THREADS: TeamThread[] = [
  { id: 'ch-all', kind: 'channel', name: 'All staff', description: 'Clinic-wide announcements. Only admins post here.', memberIds: [], roles: ALL_ROLES, announcementOnly: true, createdBy: 'staff-adm-1', createdAt: `${y} 09:00` },
  { id: 'ch-clinical', kind: 'channel', name: 'Clinical team', description: 'Doctors, nurses and admin — patient flow and clinical updates.', memberIds: [], roles: ['doctor', 'nurse', 'admin'], createdBy: 'staff-adm-1', createdAt: `${y} 09:00` },
  { id: 'ch-frontdesk', kind: 'channel', name: 'Front desk', description: 'Reception, nursing and admin — arrivals, billing and phones.', memberIds: [], roles: ['receptionist', 'nurse', 'admin'], createdBy: 'staff-adm-1', createdAt: `${y} 09:00` },
  { id: 'dm-doc1-nurse1', kind: 'direct', memberIds: ['staff-doc-1', 'staff-nurse-1'], createdBy: 'staff-doc-1', createdAt: `${TODAY} 08:50` },
  { id: 'dm-adm1-rec1', kind: 'direct', memberIds: ['staff-adm-1', 'staff-rec-1'], createdBy: 'staff-adm-1', createdAt: `${y} 17:10` },
];

const m = (id: string, threadId: string, senderId: string, senderName: string, senderRole: UserRole, body: string, date: string, time: string, extra: Partial<TeamMessage> = {}): TeamMessage => ({
  id,
  threadId,
  senderId,
  senderName,
  senderRole,
  body,
  date,
  time,
  readBy: [senderId],
  ...extra,
});

const SEED_MESSAGES: TeamMessage[] = [
  m('tm-1', 'ch-all', 'staff-adm-1', 'Dr. Vikram Menon', 'admin', 'Good morning, team. The clinic is closed on 25 Dec for Christmas — please move any bookings for that day this week.', y, '09:05'),
  m('tm-2', 'ch-all', 'staff-adm-1', 'Dr. Vikram Menon', 'admin', 'Reminder: WhatsApp reminders now go out automatically the day before. Ask patients for WhatsApp consent at registration.', TODAY, '08:30'),
  m('tm-3', 'ch-clinical', 'staff-doc-1', 'Dr. Ananya Rao', 'doctor', 'Nebuliser in Room 2 is back from service. Please log any wheeze cases for me first.', TODAY, '08:55'),
  m('tm-4', 'ch-clinical', 'staff-nurse-1', 'Nisha Thomas, RN', 'nurse', 'Noted. Vitals for the 9:00 and 9:15 patients are in.', TODAY, '09:02'),
  m('tm-5', 'ch-frontdesk', 'staff-rec-2', 'Rohan Shetty', 'receptionist', 'Card machine is slow today — offer UPI first.', TODAY, '09:10'),
  m('tm-6', 'dm-doc1-nurse1', 'staff-doc-1', 'Dr. Ananya Rao', 'doctor', 'Can you recheck BP for the next patient before they come in?', TODAY, '09:12', { patientId: 'pat-1', patientName: 'Aarav Patel' }),
  m('tm-7', 'dm-doc1-nurse1', 'staff-nurse-1', 'Nisha Thomas, RN', 'nurse', 'Done — 142/90 sitting, repeated after 5 min: 138/88.', TODAY, '09:16'),
  m('tm-8', 'dm-adm1-rec1', 'staff-adm-1', 'Dr. Vikram Menon', 'admin', 'Please send payment links for yesterday’s unpaid bills before noon.', y, '17:12', { urgent: true }),
];

let cache: { threads?: TeamThread[]; messages?: TeamMessage[] } | null | undefined;
function readSnapshot() {
  if (cache !== undefined) return cache;
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as { day: string; data: typeof cache }) : null;
    cache = parsed && parsed.day === TODAY ? parsed.data : null;
  } catch {
    cache = null;
  }
  return cache;
}

const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const DEMO_REPLIES: Record<UserRole, string[]> = {
  doctor: ['Thanks, I’ll take a look between patients.', 'Okay — send them in after the current consult.', 'Noted 👍'],
  nurse: ['On it.', 'Will do — I’ll update vitals in the chart.', 'Done, patient is ready in Room 1.'],
  receptionist: ['Sure, I’ll handle it at the desk.', 'Done. I’ve messaged the patient.', 'Got it.'],
  admin: ['Thanks for flagging.', 'Approved.', 'Let’s discuss at the end of the day.'],
};

/* ------------------------------------------------------------------ */
/* Provider                                                            */
/* ------------------------------------------------------------------ */

export function TeamProvider({ children }: { children: React.ReactNode }) {
  const { user, staff, permissions, patients, pushToast, logAudit } = useClinic();
  const [threads, setThreads] = useState<TeamThread[]>(() => readSnapshot()?.threads ?? SEED_THREADS);
  const [messages, setMessages] = useState<TeamMessage[]>(() => readSnapshot()?.messages ?? SEED_MESSAGES);

  const skip = useRef(false);
  const pendingSave = useRef<(() => void) | null>(null);
  useEffect(() => {
    const flush = () => pendingSave.current?.();
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);
  useEffect(() => {
    if (skip.current) {
      skip.current = false;
      return;
    }
    const write = () => {
      pendingSave.current = null;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ day: TODAY, data: { threads, messages: messages.slice(-800) } }));
      } catch {
        // ignore
      }
    };
    pendingSave.current = write;
    const h = window.setTimeout(write, 400);
    return () => window.clearTimeout(h);
  }, [threads, messages]);

  useEffect(() => {
    const onReset = () => {
      skip.current = true;
      pendingSave.current = null;
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
      cache = null;
      setThreads(SEED_THREADS);
      setMessages(SEED_MESSAGES);
    };
    window.addEventListener('caredesk:reset', onReset);
    return () => window.removeEventListener('caredesk:reset', onReset);
  }, []);

  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const me = user?.id ?? '';
  const activeStaff = useMemo(() => staff.filter((s) => s.status === 'active'), [staff]);

  const canMessage = useCallback(
    (staffId: string) => {
      if (!user || staffId === user.id) return false;
      const target = activeStaff.find((s) => s.id === staffId);
      return Boolean(target && permissions.messageRoles.includes(target.role));
    },
    [activeStaff, permissions.messageRoles, user]
  );

  const messageableStaff = useMemo(() => activeStaff.filter((s) => canMessage(s.id)), [activeStaff, canMessage]);

  const threadViews = useMemo<ThreadView[]>(() => {
    if (!user) return [];
    return threads
      .filter((t) => (t.kind === 'direct' ? t.memberIds.includes(me) : t.roles?.includes(user.role)))
      .map((t) => {
        const msgs = messages.filter((x) => x.threadId === t.id);
        const otherId = t.kind === 'direct' ? t.memberIds.find((id) => id !== me) : undefined;
        const other = otherId ? staff.find((s) => s.id === otherId) : undefined;
        let canPost = true;
        let postBlockedReason: string | undefined;
        if (t.kind === 'channel' && t.announcementOnly && !permissions.canAnnounce) {
          canPost = false;
          postBlockedReason = 'Only people who can post announcements write here.';
        } else if (t.kind === 'direct' && other && other.status !== 'active') {
          canPost = false;
          postBlockedReason = `${other.fullName} is no longer active.`;
        }
        return {
          thread: t,
          title: t.kind === 'channel' ? (t.name ?? 'Channel') : (other?.fullName ?? 'Unknown'),
          other,
          messages: msgs,
          last: msgs[msgs.length - 1],
          unread: msgs.filter((x) => !x.readBy.includes(me)).length,
          canPost,
          postBlockedReason,
        };
      })
      .sort((a, b) => {
        const ka = a.last ? `${a.last.date} ${a.last.time}` : a.thread.createdAt;
        const kb = b.last ? `${b.last.date} ${b.last.time}` : b.thread.createdAt;
        return kb.localeCompare(ka);
      });
  }, [me, messages, permissions.canAnnounce, staff, threads, user]);

  const threadById = useCallback((id: string) => threadViews.find((t) => t.thread.id === id), [threadViews]);
  const unreadTotal = useMemo(() => threadViews.reduce((s, t) => s + t.unread, 0), [threadViews]);

  const startDirect = useCallback(
    (staffId: string) => {
      if (!user) return { ok: false, error: 'Sign in first.' };
      const existing = threads.find((t) => t.kind === 'direct' && t.memberIds.includes(me) && t.memberIds.includes(staffId));
      if (existing) return { ok: true, threadId: existing.id };
      if (!canMessage(staffId)) {
        const target = staff.find((s) => s.id === staffId);
        return { ok: false, error: target ? `Your role can’t start chats with ${ROLE_LABEL[target.role].toLowerCase()}s. An admin can change this in Roles & permissions.` : 'Colleague not found.' };
      }
      const t: TeamThread = { id: uid('dm'), kind: 'direct', memberIds: [me, staffId], createdBy: me, createdAt: `${TODAY} ${nowHHMM()}` };
      setThreads((prev) => [t, ...prev]);
      return { ok: true, threadId: t.id };
    },
    [canMessage, me, staff, threads, user]
  );

  const sendTeamMessage = useCallback(
    (threadId: string, body: string, opts: { urgent?: boolean; patientId?: string } = {}) => {
      if (!user) return { ok: false, error: 'Sign in first.' };
      const view = threadViews.find((t) => t.thread.id === threadId);
      if (!view) return { ok: false, error: 'Chat not found.' };
      if (!view.canPost) return { ok: false, error: view.postBlockedReason ?? 'You can’t post here.' };
      const text = body.trim();
      if (!text) return { ok: false, error: 'Write a message first.' };
      if (text.length > 2000) return { ok: false, error: 'Keep messages under 2,000 characters.' };
      const patient = opts.patientId ? patients.find((p) => p.id === opts.patientId) : undefined;
      const msg: TeamMessage = {
        id: uid('tm'),
        threadId,
        senderId: user.id,
        senderName: user.fullName,
        senderRole: user.role,
        body: text,
        date: TODAY,
        time: nowHHMM(),
        urgent: opts.urgent || undefined,
        patientId: patient?.id,
        patientName: patient?.fullName,
        readBy: [user.id],
      };
      setMessages((prev) => [...prev, msg]);
      if (view.thread.kind === 'channel' && view.thread.announcementOnly) logAudit(`Posted announcement in ${view.title}`, 'Team chat');
      // Demo: the colleague answers a few seconds later.
      if (view.thread.kind === 'direct' && view.other) {
        const other = view.other;
        const pool = DEMO_REPLIES[other.role];
        const reply = pool[(text.length + messages.length) % pool.length];
        timers.current.push(
          window.setTimeout(() => {
            setMessages((prev) => [
              ...prev.map((x) => (x.threadId === threadId && !x.readBy.includes(other.id) ? { ...x, readBy: [...x.readBy, other.id] } : x)),
              { id: uid('tm'), threadId, senderId: other.id, senderName: other.fullName, senderRole: other.role, body: reply, date: TODAY, time: nowHHMM(), readBy: [other.id] },
            ]);
          }, 3500)
        );
      }
      return { ok: true };
    },
    [logAudit, messages.length, patients, threadViews, user]
  );

  const createChannel = useCallback(
    (input: { name: string; description?: string; roles: UserRole[]; announcementOnly: boolean }) => {
      if (!user) return { ok: false, error: 'Sign in first.' };
      if (!permissions.canAnnounce) return { ok: false, error: 'Only people who can post announcements create channels.' };
      const name = input.name.trim();
      if (!name) return { ok: false, error: 'Name the channel.' };
      if (threads.some((t) => t.kind === 'channel' && t.name?.toLowerCase() === name.toLowerCase())) return { ok: false, error: 'A channel with that name exists.' };
      if (input.roles.length === 0) return { ok: false, error: 'Choose who can see it.' };
      const roles = input.roles.includes(user.role) ? input.roles : [...input.roles, user.role];
      const t: TeamThread = { id: uid('ch'), kind: 'channel', name, description: input.description?.trim() || undefined, memberIds: [], roles, announcementOnly: input.announcementOnly, createdBy: user.id, createdAt: `${TODAY} ${nowHHMM()}` };
      setThreads((prev) => [t, ...prev]);
      logAudit(`Created team channel “${name}” for ${roles.join(', ')}`, 'Team chat');
      pushToast({ title: `#${name} created`, description: `Visible to ${roles.map((r) => ROLE_LABEL[r]).join(', ')}`, variant: 'success' });
      return { ok: true, threadId: t.id };
    },
    [logAudit, permissions.canAnnounce, pushToast, threads, user]
  );

  const markThreadRead = useCallback(
    (threadId: string) => {
      if (!me) return;
      setMessages((prev) => {
        if (!prev.some((x) => x.threadId === threadId && !x.readBy.includes(me))) return prev;
        return prev.map((x) => (x.threadId === threadId && !x.readBy.includes(me) ? { ...x, readBy: [...x.readBy, me] } : x));
      });
    },
    [me]
  );

  const value: TeamContextValue = {
    threads: threadViews,
    threadById,
    unreadTotal,
    messageableStaff,
    canMessage,
    startDirect,
    sendTeamMessage,
    createChannel,
    markThreadRead,
  };
  return <TeamContext.Provider value={value}>{children}</TeamContext.Provider>;
}

export function useTeam(): TeamContextValue {
  const ctx = useContext(TeamContext);
  if (!ctx) throw new Error('useTeam must be used within TeamProvider');
  return ctx;
}
