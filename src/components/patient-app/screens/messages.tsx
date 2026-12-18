'use client';

/**
 * C3 · Messages. Conversations live in the clinic's web inbox: a message
 * sent here appears there at once, and staff replies show up here live.
 * Always-visible emergency notice, response-time and out-of-hours banners,
 * offline queueing ("Waiting for network"), attachments, report / block.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  CalendarDays,
  Check,
  CheckCheck,
  CircleAlert,
  Clock,
  Download,
  EllipsisVertical,
  FileText,
  Flag,
  Image as ImageIcon,
  Mail,
  MessageCircle,
  MessagesSquare,
  Moon,
  Paperclip,
  Phone,
  Pill as PillIcon,
  ReceiptText,
  RotateCw,
  SendHorizontal,
  Share2,
  Siren,
  SquarePen,
  WifiOff,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { ChatMessage, Conversation } from '@/types/clinic';
import { useClinic } from '@/context/ClinicContext';
import { TODAY } from '@/lib/seed';
import { addDaysISO } from '@/lib/dates';
import type { RouteMap, ScreenSpec } from '../core/registry';
import { usePatientApp } from '../core/PatientAppContext';
import { useParams, useRouter } from '../core/router';
import {
  ActiveProfileBanner,
  Avatar,
  Banner,
  Button,
  ChoiceList,
  Dialog,
  EmptyState,
  Field,
  HomeIndicator,
  IconButton,
  IconTile,
  ListGroup,
  ListRow,
  Pill,
  ProfileSwitcher,
  Screen,
  Select,
  Sheet,
  SkeletonList,
  StatusBar,
  TextArea,
  TextInput,
  cx,
  type Tint,
} from '../core/ui';
import { dayLabel, firstName, time12 } from '../core/format';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

type Topic = Conversation['topic'];
const TOPICS: { value: Topic; label: string; icon: LucideIcon; tint: Tint }[] = [
  { value: 'Appointment', label: 'A visit', icon: CalendarDays, tint: 'sky' },
  { value: 'Prescription', label: 'Medicines', icon: PillIcon, tint: 'lilac' },
  { value: 'Report', label: 'A report', icon: FileText, tint: 'mint' },
  { value: 'Billing', label: 'A bill', icon: ReceiptText, tint: 'peach' },
  { value: 'General', label: 'Something else', icon: MessageCircle, tint: 'lemon' },
];
const topicMeta = (t: Topic) => TOPICS.find((x) => x.value === t) ?? TOPICS[4];

function useStaffRole() {
  const { staff } = useClinic();
  const { doctors } = usePatientApp();
  return (name: string): string => {
    if (doctors.some((d) => d.name === name) || /^Dr\.?\s/.test(name)) return 'Doctor';
    const s = staff.find((x) => x.fullName === name);
    if (s) return s.title || (s.role === 'receptionist' ? 'Front desk' : s.role === 'nurse' ? 'Nurse' : s.role === 'doctor' ? 'Doctor' : 'Clinic team');
    return 'Clinic team';
  };
}

function replyTarget(target: string): string {
  const t = target.replace(/^reply\s+/i, '').trim();
  return /^within/i.test(t) ? t : `within ${t}`;
}

function lastOf(c: Conversation): ChatMessage | undefined {
  return c.messages[c.messages.length - 1];
}

function whenLabel(m?: ChatMessage): string {
  if (!m) return '';
  return m.date === TODAY ? time12(m.at) : dayLabel(m.date);
}

function EmergencyBanner({ className }: { className?: string }) {
  const router = useRouter();
  const { clinic } = usePatientApp();
  return (
    <div role="note" className={cx('flex items-start gap-3 rounded-2xl border border-[var(--pa-danger)]/25 bg-[var(--pa-danger-bg)] p-3.5', className)}>
      <Siren className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pa-danger)]" aria-hidden="true" />
      <div className="min-w-0 flex-1 text-[14px] leading-snug">
        <p className="font-bold">Not for emergencies</p>
        <p className="mt-0.5 text-[var(--pa-text-2)]">Messages are not monitored for emergencies. If this is urgent, call the clinic or 112.</p>
        <div className="mt-1.5 flex gap-4">
          <button type="button" className="inline-flex min-h-[40px] items-center gap-1.5 font-semibold text-[var(--pa-danger)]" onClick={() => router.toast('Calling 112…')}>
            <Phone className="h-4 w-4" aria-hidden="true" /> Call 112
          </button>
          <button type="button" className="inline-flex min-h-[40px] items-center gap-1.5 font-semibold text-[var(--pa-text)]" onClick={() => router.toast(`Calling ${clinic.phone}…`)}>
            <Phone className="h-4 w-4" aria-hidden="true" /> Call clinic
          </button>
        </div>
      </div>
    </div>
  );
}

/** Synthetic thread for gallery frames (the demo patient's real inbox is short). */
function useSampleThread(): Conversation {
  const { me } = usePatientApp();
  return useMemo(
    () => ({
      id: 'sample-conv',
      patientId: me.id,
      patientName: me.fullName,
      subject: 'Inhaler running low',
      topic: 'Prescription',
      status: 'open',
      isUrgent: false,
      unread: false,
      assignedTo: 'Dr. Ananya Rao',
      messages: [
        { id: 's1', sender: 'patient', senderName: me.fullName, body: 'My salbutamol inhaler is almost empty. Can I get a new prescription before my visit?', at: '19:42', date: addDaysISO(TODAY, -1) },
        { id: 's2', sender: 'staff', senderName: 'Kavya Hegde', body: 'Hi Aarav, I’ve passed this to Dr. Rao. You’ll hear back by tomorrow morning.', at: '19:55', date: addDaysISO(TODAY, -1) },
        { id: 's3', sender: 'staff', senderName: 'Dr. Ananya Rao', body: 'I’ve renewed it for one month. Please bring the inhaler to your visit so I can check your technique.', at: '09:10', date: TODAY },
        { id: 's4', sender: 'patient', senderName: me.fullName, body: 'Thank you! Here’s the label so you can see which one I use.', at: '09:14', date: TODAY, attachments: [{ name: 'inhaler-label.jpg', sizeKb: 840 }] },
      ],
    }),
    [me.fullName, me.id]
  );
}

function useSampleList(): Conversation[] {
  const { me, conversations } = usePatientApp();
  const thread = useSampleThread();
  return useMemo(() => {
    const billing: Conversation = {
      id: 'sample-bill', patientId: me.id, patientName: me.fullName, subject: 'Receipt for insurance', topic: 'Billing', status: 'resolved', isUrgent: false, unread: false,
      messages: [
        { id: 'b1', sender: 'patient', senderName: me.fullName, body: 'Could you send an itemised receipt for my insurance claim?', at: '11:02', date: addDaysISO(TODAY, -12) },
        { id: 'b2', sender: 'staff', senderName: 'Kavya Hegde', body: 'Done — it’s in your Bills section as a PDF.', at: '11:40', date: addDaysISO(TODAY, -12) },
        { id: 'b3', sender: 'patient', senderName: me.fullName, body: 'Got it, thank you!', at: '11:52', date: addDaysISO(TODAY, -12) },
      ],
    };
    const report: Conversation = {
      id: 'sample-rpt', patientId: me.id, patientName: me.fullName, subject: 'Spirometry result question', topic: 'Report', status: 'open', isUrgent: false, unread: true,
      messages: [
        { id: 'r1', sender: 'patient', senderName: me.fullName, body: 'What does “reversible” mean in my report?', at: '18:20', date: addDaysISO(TODAY, -3) },
        { id: 'r2', sender: 'staff', senderName: 'Nisha Thomas, RN', body: 'It means your airways opened up well with the inhaler. Dr. Rao will explain more at your visit.', at: '10:05', date: addDaysISO(TODAY, -2) },
      ],
    };
    return [thread, ...conversations.filter((c) => c.id !== 'sample-conv').slice(0, 2), report, billing];
  }, [conversations, me.fullName, me.id, thread]);
}

/* ================================================================== */
/* Conversation list                                                   */
/* ================================================================== */

function MessagesTab({ list, loading, empty, forceOffline }: { list?: Conversation[]; loading?: boolean; empty?: boolean; forceOffline?: boolean }) {
  const router = useRouter();
  const app = usePatientApp();
  const { t, active, hydrated, unreadConversation, lastSynced } = app;
  const items = empty ? [] : list ?? app.conversations;

  return (
    <Screen title={t('messages')} large tab="messages" actions={<IconButton icon={SquarePen} label="New message" onClick={() => router.push('new-message')} />} headerExtra={<ProfileSwitcher />}>
      {forceOffline && (
        <div role="status" className="mb-3 flex items-center gap-2 rounded-2xl bg-[var(--pa-ocean)] px-3.5 py-2.5 text-[13px] text-[var(--pa-on-ocean)]">
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">You’re offline. New messages will send when you’re back.</span>
          <span className="text-[11px] opacity-75">Updated {lastSynced}</span>
        </div>
      )}
      <ActiveProfileBanner />
      <EmergencyBanner className="mb-4" />
      {loading || !hydrated ? (
        <SkeletonList rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={MessagesSquare}
          title="No messages yet"
          body={`Ask ${active.kind === 'self' ? 'your' : `${firstName(active.patient.fullName)}’s`} doctor or the front desk a question. The clinic usually replies ${replyTarget(app.clinic.responseTimeTarget)}.`}
          action={
            <Button full icon={SquarePen} onClick={() => router.push('new-message')}>
              Write to the clinic
            </Button>
          }
        />
      ) : (
        <>
          <ListGroup label="Conversations">
            {items.map((c) => {
              const last = lastOf(c);
              const unread = unreadConversation(c);
              const meta = topicMeta(c.topic);
              return (
                <button key={c.id} type="button" onClick={() => router.push('thread', { id: c.id })} className="flex min-h-[80px] w-full items-start gap-3 px-4 py-3.5 text-left active:bg-[var(--pa-surface-2)]" aria-label={`${c.subject}${unread ? ', unread' : ''}`}>
                  <IconTile icon={meta.icon} tint={meta.tint} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className={cx('min-w-0 flex-1 truncate text-[16px]', unread ? 'font-bold' : 'font-semibold')}>{c.subject}</span>
                      <span className={cx('shrink-0 text-[12px]', unread ? 'font-bold text-[var(--pa-primary-ink)]' : 'text-[var(--pa-text-3)]')}>{whenLabel(last)}</span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-2">
                      <span className={cx('line-clamp-2 flex-1 text-[14px] leading-snug', unread ? 'text-[var(--pa-text)]' : 'text-[var(--pa-text-2)]')}>
                        {last?.sender === 'patient' ? 'You: ' : last ? `${firstName(last.senderName)}: ` : ''}
                        {last?.body || (last?.attachments?.length ? 'Sent an attachment' : '')}
                      </span>
                      {unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--pa-primary)]" aria-hidden="true" />}
                    </span>
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      {active.kind !== 'self' && <Pill tone="neutral">About {firstName(c.patientName)}</Pill>}
                      {c.status === 'resolved' && <Pill tone="neutral" icon={Check}>Closed</Pill>}
                    </span>
                  </span>
                </button>
              );
            })}
          </ListGroup>
          <Button full variant="soft" icon={SquarePen} className="mt-4" onClick={() => router.push('new-message')}>
            New message
          </Button>
        </>
      )}
    </Screen>
  );
}

/* ================================================================== */
/* New message                                                         */
/* ================================================================== */

function NewMessageView({ topic: initialTopic, appointmentId: initialApt, about, firstTime, body: initialBody, attachments: initialAtt, error: initialError }: { topic?: Topic; appointmentId?: string; about?: string; firstTime?: boolean; body?: string; attachments?: { name: string; sizeKb: number }[]; error?: string }) {
  const router = useRouter();
  const app = usePatientApp();
  const { conversations, upcoming, past, reports, sendMessage, offline, clinic, active } = app;
  const [topic, setTopic] = useState<Topic | null>(initialTopic ?? null);
  const [link, setLink] = useState(initialApt ? `apt:${initialApt}` : '');
  const [subject, setSubject] = useState(about ?? '');
  const [body, setBody] = useState(initialBody ?? '');
  const [atts, setAtts] = useState<{ name: string; sizeKb: number }[]>(initialAtt ?? []);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const first = firstTime ?? conversations.length === 0;
  const linkable = [...upcoming.slice(0, 4), ...past.slice(0, 4)];

  const send = () => {
    if (!topic || !body.trim()) return;
    if (offline) {
      setError('You’re offline. Your message is kept here — tap Send again when you’re back online.');
      router.haptic('warning');
      return;
    }
    const apt = link.startsWith('apt:') ? link.slice(4) : undefined;
    const rpt = link.startsWith('rpt:') ? reports.find((r) => r.id === link.slice(4)) : undefined;
    const SUBJ: Record<Topic, string> = { Appointment: 'Question about my visit', Prescription: 'Question about my medicines', Report: 'Question about my report', Billing: 'Question about my bill', General: 'Question from the app' };
    const subj = subject.trim() || SUBJ[topic];
    const r = sendMessage({ subject: subj, topic, body: rpt ? `About my report “${rpt.title}”: ${body.trim()}` : body.trim(), attachments: atts.length ? atts : undefined, appointmentId: apt });
    if (r) {
      router.haptic('success');
      router.toast('Sent. The clinic can see it now.', 'success');
      router.replace('thread', { id: r.id });
    } else setError('Your message didn’t send. Please try again.');
  };

  const attach = (kind: 'photo' | 'file') => {
    const n = atts.length + 1;
    setAtts([...atts, kind === 'photo' ? { name: `photo-${n}.jpg`, sizeKb: 620 + n * 37 } : { name: `document-${n}.pdf`, sizeKb: 210 + n * 18 }]);
    router.haptic('light');
  };

  return (
    <Screen
      title="New message"
      close
      footer={
        <Button full icon={SendHorizontal} disabled={!topic || !body.trim()} onClick={send}>
          Send message
        </Button>
      }
    >
      {active.kind !== 'self' && <ActiveProfileBanner />}
      {first ? (
        <EmergencyBanner className="mb-4" />
      ) : (
        <p className="mb-4 flex items-center gap-2 text-[13px] text-[var(--pa-text-2)]">
          <Siren className="h-4 w-4 text-[var(--pa-danger)]" aria-hidden="true" /> Not for emergencies — call the clinic or 112.
        </p>
      )}
      {error && (
        <Banner tone="warn" icon={WifiOff} className="mb-4">
          {error}
        </Banner>
      )}
      <h2 className="mb-2 text-[16px] font-bold">What’s it about?</h2>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Topic">
        {TOPICS.map((t) => {
          const on = topic === t.value;
          return (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setTopic(t.value)}
              className={cx('flex h-14 items-center gap-2.5 rounded-2xl border-2 px-3 text-left text-[15px] font-semibold transition', on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary-soft)]' : 'border-[var(--pa-border)] bg-[var(--pa-surface)]', t.value === 'General' && 'col-span-2')}
            >
              <IconTile icon={t.icon} tint={t.tint} size={32} className="rounded-xl" />
              {t.label}
            </button>
          );
        })}
      </div>

      <Field label="Link a visit or report" optional htmlFor="nm-link" className="mt-5">
        <Select id="nm-link" value={link} onChange={(e) => setLink(e.target.value)}>
          <option value="">Nothing linked</option>
          {linkable.length > 0 && (
            <optgroup label="Visits">
              {linkable.map((a) => (
                <option key={a.id} value={`apt:${a.id}`}>
                  {dayLabel(a.date)} · {a.doctorName}
                </option>
              ))}
            </optgroup>
          )}
          {reports.length > 0 && (
            <optgroup label="Reports">
              {reports.slice(0, 5).map((r) => (
                <option key={r.id} value={`rpt:${r.id}`}>
                  {r.title}
                </option>
              ))}
            </optgroup>
          )}
        </Select>
      </Field>
      <Field label="Subject" optional htmlFor="nm-subject">
        <TextInput id="nm-subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="A few words, e.g. “Inhaler running low”" maxLength={80} />
      </Field>
      <Field label="Your message" htmlFor="nm-body" hint={`The clinic usually replies ${replyTarget(clinic.responseTimeTarget)}.`}>
        <TextArea id="nm-body" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write your question in your own words" className="min-h-[132px]" maxLength={2000} />
      </Field>
      {atts.length > 0 && (
        <ul className="mb-3 space-y-2" aria-label="Attachments">
          {atts.map((a) => (
            <li key={a.name} className="flex items-center gap-3 rounded-2xl border border-[var(--pa-border)] bg-[var(--pa-surface)] p-2.5 pr-1">
              <IconTile icon={a.name.endsWith('.pdf') ? FileText : ImageIcon} tint="sky" size={36} className="rounded-xl" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold">{a.name}</span>
                <span className="block text-[12px] text-[var(--pa-text-3)]">{a.sizeKb} KB</span>
              </span>
              <IconButton icon={X} label={`Remove ${a.name}`} onClick={() => setAtts(atts.filter((x) => x.name !== a.name))} />
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <Button size="md" variant="outline" icon={ImageIcon} className="flex-1" onClick={() => attach('photo')}>
          Add photo
        </Button>
        <Button size="md" variant="outline" icon={Paperclip} className="flex-1" onClick={() => attach('file')}>
          Add file
        </Button>
      </div>
      <p className="mt-2 text-[12px] text-[var(--pa-text-3)]">PDF, JPG or PNG, up to 20 MB each.</p>
    </Screen>
  );
}

function NewMessageRoute() {
  const { topic, appointmentId, about } = useParams();
  const valid = TOPICS.some((t) => t.value === topic) ? (topic as Topic) : undefined;
  return <NewMessageView topic={valid} appointmentId={appointmentId} about={about} />;
}

/* ================================================================== */
/* Thread                                                              */
/* ================================================================== */

interface Pending {
  id: string;
  body: string;
  attachments?: { name: string; sizeKb: number }[];
  state: 'queued' | 'failed';
}

type ThreadSheet = 'menu' | 'report' | 'block' | null;

const QUICK = [
  { label: 'I need to reschedule', body: 'Hi, I need to reschedule my visit. Could you suggest another time?' },
  { label: 'Please renew my prescription', body: 'Hi, could you please renew my prescription? I’m running low.' },
  { label: 'Question about my report', body: 'Hi, I have a question about my latest report.' },
];

function ThreadView({ conv, pending: initialPending = [], closed, sheet: initialSheet = null, draft: initialDraft = '' }: { conv: Conversation; pending?: Pending[]; closed?: boolean; sheet?: ThreadSheet; draft?: string }) {
  const router = useRouter();
  const app = usePatientApp();
  const { sendMessage, offline, clinic, clinicOpenNow, markConversationSeen, active } = app;
  const roleOf = useStaffRole();
  const [draft, setDraft] = useState(initialDraft);
  const [atts, setAtts] = useState<{ name: string; sizeKb: number }[]>([]);
  const [pending, setPending] = useState<Pending[]>(initialPending);
  const [sheet, setSheet] = useState<ThreadSheet>(initialSheet);
  const [reportReason, setReportReason] = useState<'abuse' | 'spam' | 'other' | null>(null);
  const isClosed = closed ?? !clinicOpenNow;
  const { mode, toast, haptic } = router;
  const isLive = mode === 'live';
  const endRef = useRef<HTMLDivElement>(null);

  // Chats open at the latest message.
  useEffect(() => {
    const box = endRef.current?.closest('.pa-scroll');
    if (box) box.scrollTop = box.scrollHeight;
  }, [conv.messages.length, pending.length]);

  useEffect(() => {
    if (isLive) markConversationSeen(conv.id);
  }, [conv.id, conv.messages.length, isLive, markConversationSeen]);

  // Send queued messages when the connection comes back.
  useEffect(() => {
    if (!isLive || offline || !pending.some((p) => p.state === 'queued')) return;
    const h = window.setTimeout(() => {
      const queued = pending.filter((p) => p.state === 'queued');
      queued.forEach((p) => sendMessage({ conversationId: conv.id, body: p.body, attachments: p.attachments }));
      setPending((list) => list.filter((p) => p.state !== 'queued'));
      toast(queued.length === 1 ? 'Your message was sent' : `${queued.length} messages sent`, 'success');
    }, 700);
    return () => window.clearTimeout(h);
  }, [conv.id, isLive, offline, pending, sendMessage, toast]);

  const send = (text = draft) => {
    const body = text.trim();
    if (!body && !atts.length) return;
    if (offline) {
      setPending((p) => [...p, { id: `q-${p.length}-${body.length}`, body, attachments: atts.length ? atts : undefined, state: 'queued' }]);
    } else {
      sendMessage({ conversationId: conv.id, body, attachments: atts.length ? atts : undefined });
      haptic('light');
    }
    setDraft('');
    setAtts([]);
  };

  const retry = (p: Pending) => {
    if (offline) return;
    sendMessage({ conversationId: conv.id, body: p.body, attachments: p.attachments });
    setPending((list) => list.filter((x) => x.id !== p.id));
  };

  const groups = useMemo(() => {
    const out: { date: string; items: ChatMessage[] }[] = [];
    for (const m of conv.messages) {
      const g = out[out.length - 1];
      if (g && g.date === m.date) g.items.push(m);
      else out.push({ date: m.date, items: [m] });
    }
    return out;
  }, [conv.messages]);
  const lastStaffIdx = conv.messages.map((m) => m.sender).lastIndexOf('staff');
  const staffNames = Array.from(new Set(conv.messages.filter((m) => m.sender === 'staff').map((m) => m.senderName)));

  return (
    <Screen
      title={conv.subject}
      back
      bg="canvas"
      actions={<IconButton icon={EllipsisVertical} label="More options" onClick={() => setSheet('menu')} />}
      footer={
        <div>
          {!draft && !atts.length && (
            <div className="pa-scroll -mx-5 mb-2.5 flex gap-2 overflow-x-auto px-5" role="group" aria-label="Quick replies">
              {QUICK.map((q) => (
                <button key={q.label} type="button" onClick={() => setDraft(q.body)} className="h-9 shrink-0 rounded-full border border-[var(--pa-border-strong)] bg-[var(--pa-surface)] px-3.5 text-[13px] font-semibold text-[var(--pa-primary-ink)]">
                  {q.label}
                </button>
              ))}
            </div>
          )}
          {atts.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {atts.map((a) => (
                <span key={a.name} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--pa-surface-2)] pl-3 pr-1 text-[13px] font-semibold">
                  <ImageIcon className="h-4 w-4" aria-hidden="true" /> {a.name}
                  <button type="button" aria-label={`Remove ${a.name}`} className="flex h-7 w-7 items-center justify-center rounded-full" onClick={() => setAtts(atts.filter((x) => x.name !== a.name))}>
                    <X className="h-4 w-4" />
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="flex items-end gap-2">
            <IconButton icon={Paperclip} label="Attach a photo or file" tone="surface" onClick={() => setAtts([...atts, { name: `photo-${atts.length + 1}.jpg`, sizeKb: 712 }])} />
            <label className="sr-only" htmlFor="thread-input">
              Message
            </label>
            <textarea
              id="thread-input"
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={conv.status === 'resolved' ? 'Write to reopen this conversation' : 'Write a message'}
              className="max-h-28 min-h-[44px] flex-1 resize-none rounded-[22px] border border-[var(--pa-border-strong)] bg-[var(--pa-surface)] px-4 py-2.5 text-[16px] leading-snug outline-none placeholder:text-[var(--pa-text-3)] focus:border-[var(--pa-primary)]"
            />
            <button
              type="button"
              aria-label="Send"
              disabled={!draft.trim() && !atts.length}
              onClick={() => send()}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--pa-primary)] text-[var(--pa-on-primary)] transition active:scale-95 disabled:opacity-40"
            >
              <SendHorizontal className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      }
      overlay={
        <>
          <Sheet open={sheet === 'menu'} onClose={() => setSheet(null)} title="Conversation">
            <ListGroup>
              <ListRow icon={Mail} tint="sky" title="Email me a copy" chevron={false} onPress={() => { setSheet(null); toast('A copy is on its way to your email', 'success'); }} />
              <ListRow icon={Flag} tint="lemon" title="Report a message" subtitle="Rude, abusive or not right" onPress={() => setSheet('report')} />
              <ListRow icon={Ban} danger title="Block this sender" chevron={false} onPress={() => setSheet('block')} />
            </ListGroup>
          </Sheet>
          <Sheet
            open={sheet === 'report'}
            onClose={() => setSheet(null)}
            title="Report a message"
            footer={
              <Button
                full
                disabled={!reportReason}
                onClick={() => {
                  setSheet(null);
                  setReportReason(null);
                  toast('Thanks for telling us. The clinic manager will review this.', 'success');
                }}
              >
                Send report
              </Button>
            }
          >
            <p className="mb-3 text-[14px] leading-snug text-[var(--pa-text-2)]">Your report goes to the clinic manager, not to the person who wrote the message.</p>
            <ChoiceList<'abuse' | 'spam' | 'other'>
              label="Reason"
              value={reportReason}
              onChange={setReportReason}
              options={[
                { value: 'abuse', title: 'Rude or abusive' },
                { value: 'spam', title: 'Spam or not meant for me' },
                { value: 'other', title: 'Something else' },
              ]}
            />
          </Sheet>
          <Dialog
            open={sheet === 'block'}
            icon={Ban}
            tone="danger"
            title="Block this sender?"
            onClose={() => setSheet(null)}
            body={`You won’t get messages from ${staffNames[staffNames.length - 1] ?? 'this sender'}. You’ll still get updates about your visits from the clinic.`}
            actions={
              <>
                <Button full variant="danger" onClick={() => { setSheet(null); toast('Blocked. The clinic manager has been told.', 'default'); }}>
                  Block
                </Button>
                <Button full variant="ghost" onClick={() => setSheet(null)}>
                  Cancel
                </Button>
              </>
            }
          />
        </>
      }
    >
      <div className="mb-3 flex items-center justify-center gap-1.5 text-[12px] font-semibold text-[var(--pa-text-3)]">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        The clinic usually replies {replyTarget(clinic.responseTimeTarget)}
        {active.kind !== 'self' && <> · about {firstName(conv.patientName)}</>}
      </div>
      {isClosed && (
        <Banner tone="sky" icon={Moon} title="The clinic is closed right now" className="mb-3">
          We’ll reply after {time12(clinic.openTime)} on the next working day. If it’s urgent, call the clinic or 112.
        </Banner>
      )}
      {conv.status === 'resolved' && (
        <p className="mb-3 rounded-2xl bg-[var(--pa-surface-2)] px-3 py-2 text-center text-[13px] text-[var(--pa-text-2)]">This conversation was closed by the clinic. Writing again reopens it.</p>
      )}

      <div className="space-y-1" aria-live="polite" aria-relevant="additions">
        {groups.map((g) => (
          <div key={g.date}>
            <p className="my-3 text-center text-[12px] font-semibold text-[var(--pa-text-3)]">{dayLabel(g.date)}</p>
            <div className="space-y-2">
              {g.items.map((m) => {
                const idx = conv.messages.indexOf(m);
                const mine = m.sender === 'patient';
                const prev = conv.messages[idx - 1];
                const showName = !mine && (!prev || prev.senderName !== m.senderName || prev.date !== m.date);
                const read = mine && idx < lastStaffIdx;
                return (
                  <div key={m.id} className={cx('flex', mine ? 'justify-end' : 'justify-start gap-2')}>
                    {!mine && (
                      <span className="w-8 shrink-0 self-end">{showName && <Avatar name={m.senderName} size={32} />}</span>
                    )}
                    <div className={cx('max-w-[78%]', mine && 'flex flex-col items-end')}>
                      {showName && (
                        <p className="mb-1 ml-1 text-[12px] font-semibold text-[var(--pa-text-2)]">
                          {m.senderName} · <span className="font-normal">{roleOf(m.senderName)}</span>
                        </p>
                      )}
                      <Bubble mine={mine} body={m.body} attachments={m.attachments} onOpen={(n) => router.push('attachment', { name: n })} />
                      <p className={cx('mt-0.5 flex items-center gap-1 px-1 text-[11px] text-[var(--pa-text-3)]', mine && 'justify-end')}>
                        {time12(m.at)}
                        {mine &&
                          (read ? (
                            <span className="inline-flex items-center gap-0.5 text-[var(--pa-primary-ink)]">
                              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" /> Read
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5">
                              <Check className="h-3.5 w-3.5" aria-hidden="true" /> Delivered
                            </span>
                          ))}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {pending.map((p) => (
          <div key={p.id} className="flex justify-end">
            <div className="flex max-w-[78%] flex-col items-end">
              <div className="opacity-70">
                <Bubble mine body={p.body} attachments={p.attachments} />
              </div>
              {p.state === 'queued' ? (
                <p className="mt-0.5 flex items-center gap-1 px-1 text-[11px] font-semibold text-[var(--pa-text-2)]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Waiting for network
                </p>
              ) : (
                <button type="button" onClick={() => retry(p)} className="mt-0.5 flex min-h-[32px] items-center gap-1 px-1 text-[12px] font-semibold text-[var(--pa-danger)]">
                  <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" /> Not sent · Tap to retry <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        ))}
        {isClosed && conv.messages[conv.messages.length - 1]?.sender === 'patient' && pending.length === 0 && (
          <div className="flex justify-start gap-2 pt-1">
            <span className="w-8 shrink-0" />
            <div className="max-w-[78%] rounded-[20px] rounded-bl-md border border-dashed border-[var(--pa-border-strong)] px-3.5 py-2.5 text-[14px] leading-snug text-[var(--pa-text-2)]">
              <p className="mb-0.5 text-[12px] font-semibold">Automatic reply</p>
              {clinic.outOfHoursAutoReply || `Thanks for your message. We’re closed now and will reply after ${time12(clinic.openTime)}. If this is urgent, call 112.`}
            </div>
          </div>
        )}
      </div>
      <div ref={endRef} aria-hidden="true" />
    </Screen>
  );
}

function Bubble({ mine, body, attachments, onOpen }: { mine?: boolean; body: string; attachments?: { name: string; sizeKb: number }[]; onOpen?: (name: string) => void }) {
  return (
    <div className={cx('rounded-[20px] px-3.5 py-2.5 text-[15px] leading-snug', mine ? 'rounded-br-md bg-[var(--pa-primary)] text-[var(--pa-on-primary)]' : 'rounded-bl-md border border-[var(--pa-border)] bg-[var(--pa-surface)] text-[var(--pa-text)]')}>
      {attachments?.map((a) => (
        <button
          key={a.name}
          type="button"
          onClick={() => onOpen?.(a.name)}
          className={cx('mb-1.5 flex w-full items-center gap-2.5 rounded-2xl p-2 text-left', mine ? 'bg-black/15' : 'bg-[var(--pa-surface-2)]')}
          aria-label={`Open ${a.name}`}
        >
          <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', mine ? 'bg-white/20' : 'bg-[var(--pa-tint-sky)] text-[var(--pa-ink-sky)]')}>
            {a.name.endsWith('.pdf') ? <FileText className="h-5 w-5" aria-hidden="true" /> : <ImageIcon className="h-5 w-5" aria-hidden="true" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold">{a.name}</span>
            <span className="block text-[12px] opacity-75">{a.sizeKb} KB</span>
          </span>
        </button>
      ))}
      {body && <p className="whitespace-pre-wrap">{body}</p>}
    </div>
  );
}

function ThreadRoute() {
  const { id } = useParams();
  const router = useRouter();
  const { conversationById, conversations } = usePatientApp();
  const conv = id ? conversationById(id) : conversations[0];
  if (!conv) {
    return (
      <Screen title="Message" back>
        <EmptyState icon={MessagesSquare} tint="neutral" title="This conversation isn’t available" body="It may belong to another family member’s profile." action={<Button full onClick={() => router.tab('messages')}>Go to messages</Button>} />
      </Screen>
    );
  }
  return <ThreadView conv={conv} />;
}

/* ================================================================== */
/* Attachment preview                                                  */
/* ================================================================== */

function AttachmentView({ name }: { name: string }) {
  const router = useRouter();
  const pdf = name.toLowerCase().endsWith('.pdf');
  return (
    <section className="absolute inset-0 flex flex-col overflow-hidden bg-[#0b1513] text-white" aria-label={`Attachment ${name}`}>
      <StatusBar tone="light" />
      <div className="flex h-12 items-center gap-1 px-3">
        <IconButton icon={X} label="Close" tone="glass" onClick={() => router.back()} />
        <p className="flex-1 truncate text-center text-[16px] font-semibold">{name}</p>
        <IconButton icon={Share2} label="Share" tone="glass" onClick={() => router.toast('Share sheet opened')} />
      </div>
      <div className="flex flex-1 items-center justify-center px-6">
        {pdf ? (
          <div className="aspect-[1/1.414] w-full max-w-[300px] rounded-md bg-white p-6 shadow-2xl" role="img" aria-label="Document preview">
            <div className="h-3 w-2/3 rounded bg-[#cfd8d6]" />
            <div className="mt-2 h-2 w-1/3 rounded bg-[#e2e8e6]" />
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} className="mt-3 h-2 rounded bg-[#e2e8e6]" style={{ width: `${92 - ((i * 17) % 35)}%` }} />
            ))}
            <div className="mt-6 h-16 rounded bg-[#eef3f2]" />
          </div>
        ) : (
          <div className="relative aspect-[3/4] w-full max-w-[320px] overflow-hidden rounded-2xl shadow-2xl" role="img" aria-label="Photo preview">
            <div className="absolute inset-0" style={{ background: 'linear-gradient(160deg,#d9e7e3,#b8cfc9 60%,#9fb9b2)' }} />
            <div className="absolute left-1/2 top-1/2 h-[62%] w-[34%] -translate-x-1/2 -translate-y-1/2 rounded-[28px] bg-[#f5f7f6] shadow-lg">
              <div className="mx-auto mt-6 h-[38%] w-[70%] rounded-xl bg-[#3d7fb8]" />
              <div className="mx-auto mt-3 h-2 w-1/2 rounded bg-[#9fb0ad]" />
              <div className="mx-auto mt-1.5 h-2 w-2/3 rounded bg-[#c6d1cf]" />
            </div>
          </div>
        )}
      </div>
      <p className="text-center text-[13px] text-white/60">Pinch to zoom</p>
      <div className="flex gap-2 px-5 pb-10 pt-4">
        <Button variant="white" icon={Download} className="flex-1" onClick={() => router.toast('Saved to your phone', 'success')}>
          Save to phone
        </Button>
      </div>
      <HomeIndicator light />
    </section>
  );
}

function AttachmentRoute() {
  const { name } = useParams();
  return <AttachmentView name={name || 'attachment.jpg'} />;
}

/* ================================================================== */
/* Exports                                                             */
/* ================================================================== */

function SampleThread(props: Omit<React.ComponentProps<typeof ThreadView>, 'conv'> & { lastFromPatient?: boolean }) {
  const thread = useSampleThread();
  const conv = props.lastFromPatient ? { ...thread, messages: [...thread.messages, { id: 's5', sender: 'patient' as const, senderName: thread.patientName, body: 'Also, can I bring my father along to the visit?', at: '21:48', date: TODAY }] } : thread;
  return <ThreadView conv={conv} {...props} />;
}

function SampleList(props: Omit<React.ComponentProps<typeof MessagesTab>, 'list'>) {
  const list = useSampleList();
  return <MessagesTab list={list} {...props} />;
}

export const messagesRoutes: RouteMap = {
  messages: () => <MessagesTab />,
  'new-message': NewMessageRoute,
  thread: ThreadRoute,
  attachment: AttachmentRoute,
};

const M = 'messages' as const;

export const messagesScreens: ScreenSpec[] = [
  { id: 'msg-list', module: M, name: 'Messages', note: 'Topic icon, last message, unread dot and an always-visible emergency notice.', route: 'messages', hero: true, render: () => <SampleList /> },
  { id: 'msg-empty', module: M, name: 'Messages · none yet', note: 'Empty state with the response time and one action.', render: () => <MessagesTab empty /> },
  { id: 'msg-loading', module: M, name: 'Messages · loading', note: 'Skeleton rows while the inbox syncs.', render: () => <MessagesTab loading /> },
  { id: 'msg-offline', module: M, name: 'Messages · offline', note: 'Cached conversations stay readable; new messages queue until the phone is back online.', render: () => <SampleList forceOffline /> },
  { id: 'msg-new', module: M, name: 'New message', note: 'Topic, optional linked visit or report, message and attachments. Lands in the web inbox.', route: 'new-message', hero: true, render: () => <NewMessageView topic="Prescription" body="My inhaler is running low. Can I get a refill before my visit?" attachments={[{ name: 'photo-1.jpg', sizeKb: 657 }]} /> },
  { id: 'msg-new-first', module: M, name: 'New message · first time', note: 'The first message shows the full emergency reminder.', render: () => <NewMessageView firstTime /> },
  { id: 'msg-new-offline', module: M, name: 'New message · offline', note: 'Keeps everything typed and explains what to do.', render: () => <NewMessageView topic="Appointment" body="Can I come 15 minutes late tomorrow?" error="You’re offline. Your message is kept here — tap Send again when you’re back online." /> },
  { id: 'msg-thread', module: M, name: 'Conversation', note: 'Staff name and role, read ticks, attachment, response-time line and quick replies.', route: 'thread', hero: true, render: () => <SampleThread closed={false} /> },
  { id: 'msg-thread-closed', module: M, name: 'Conversation · clinic closed', note: 'Out-of-hours banner and an automatic reply under the last message.', render: () => <SampleThread closed lastFromPatient /> },
  {
    id: 'msg-thread-queued', module: M, name: 'Conversation · waiting for network', note: 'Messages written offline show “Waiting for network” and send on reconnect.',
    render: () => <SampleThread closed={false} pending={[{ id: 'p1', body: 'I’ll be there at 10:30. Is parking available?', state: 'queued' }]} />,
  },
  {
    id: 'msg-thread-failed', module: M, name: 'Conversation · sending failed', note: 'A clear retry under the message that didn’t go.',
    render: () => <SampleThread closed={false} pending={[{ id: 'p2', body: 'Can I get my report printed at the desk?', state: 'failed' }]} />,
  },
  { id: 'msg-thread-report', module: M, name: 'Report a message', note: 'Report goes to the clinic manager; block is in the same menu.', render: () => <SampleThread closed={false} sheet="report" /> },
  { id: 'msg-attachment', module: M, name: 'Attachment preview', note: 'Full-screen photo with save and share.', route: 'attachment', render: () => <AttachmentView name="inhaler-label.jpg" /> },
  { id: 'msg-attachment-pdf', module: M, name: 'Attachment preview · PDF', note: 'Documents open in the same viewer.', render: () => <AttachmentView name="discharge-summary.pdf" /> },
];
