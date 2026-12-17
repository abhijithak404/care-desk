'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useClinic } from '@/context/ClinicContext';
import type { Appointment, Patient } from '@/types/clinic';
import type { CommsSettings, DueReminder, OutboundChannel, OutboundMessage, ReminderKind } from '@/types/comms';
import { INITIAL_APPOINTMENTS, INITIAL_PATIENTS, TODAY } from '@/lib/seed';
import { addDaysISO, formatDateMedium, formatTime12, minutesToTime, nowHHMM, timeToMinutes } from '@/lib/dates';

/* ------------------------------------------------------------------ */
/* Shape                                                               */
/* ------------------------------------------------------------------ */

export interface SendInput {
  patientId: string;
  /** Notification template key; its WhatsApp/SMS body is used when `body` is omitted. */
  templateKey: string;
  body?: string;
  vars?: Record<string, string>;
  /** Force a channel; otherwise WhatsApp first, SMS fallback. */
  channel?: OutboundChannel;
  appointmentId?: string;
  invoiceId?: string;
  paymentLinkId?: string;
  reminderKind?: ReminderKind;
  /** Skip the toast (bulk sends show one summary toast). */
  silent?: boolean;
}

export type SendResult = { ok: boolean; error?: string; message?: OutboundMessage };

interface CommsContextValue {
  commsSettings: CommsSettings;
  outbox: OutboundMessage[];
  /** Reminders that are due now and haven't been sent. */
  dueReminders: DueReminder[];
  outboxForPatient: (patientId: string) => OutboundMessage[];
  outboxForAppointment: (appointmentId: string) => OutboundMessage[];
  /** WhatsApp → SMS → null, honouring consent and settings. */
  channelFor: (patient: Patient) => OutboundChannel | null;
  /** Fills a template's placeholders for a patient (and optional appointment). */
  renderTemplate: (templateKey: string, patientId: string, vars?: Record<string, string>, appointmentId?: string) => string;
  sendToPatient: (input: SendInput) => SendResult;
  sendReminders: (reminders: DueReminder[]) => { sent: number; skipped: number };
  /** Demo: the patient replies 1 (confirm) or 2 (reschedule) to an interactive reminder. */
  simulateReply: (messageId: string, choice: 'confirm' | 'reschedule') => void;
  updateCommsSettings: (patch: Partial<CommsSettings>) => void;
  inQuietHours: boolean;
}

const CommsContext = createContext<CommsContextValue | undefined>(undefined);

/* ------------------------------------------------------------------ */
/* Seed & persistence                                                  */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = 'caredesk_comms_v1';

export const INITIAL_COMMS_SETTINGS: CommsSettings = {
  whatsappEnabled: true,
  businessNumber: '+91 80 4123 7700',
  smsFallback: true,
  reminder24h: true,
  reminder2h: true,
  autoSend: false,
  quietStart: '21:00',
  quietEnd: '08:00',
};

function hasConsent(p: Patient, type: 'whatsapp' | 'sms'): boolean {
  return p.consents?.some((c) => c.type === type && c.granted) ?? false;
}

function validPhone(phone: string): boolean {
  return phone.replace(/\D/g, '').length >= 10;
}

/** Yesterday's 24h reminders for today's visits, so the log isn't empty on first load. */
function seedOutbox(): OutboundMessage[] {
  const yesterday = addDaysISO(TODAY, -1);
  const list: OutboundMessage[] = [];
  INITIAL_APPOINTMENTS.filter((a) => a.date === TODAY && a.status !== 'cancelled').forEach((a, i) => {
    const p = INITIAL_PATIENTS.find((x) => x.id === a.patientId);
    if (!p) return;
    const channel: OutboundChannel | null = hasConsent(p, 'whatsapp') ? 'whatsapp' : hasConsent(p, 'sms') ? 'sms' : null;
    if (!channel) return;
    const replied = channel === 'whatsapp' && i % 3 === 0;
    list.push({
      id: `out-seed-${a.id}`,
      patientId: p.id,
      patientName: p.fullName,
      phone: p.phone,
      channel,
      templateKey: 'reminder_24h',
      body: `Hi ${p.fullName}, a reminder that you see ${a.doctorName} at Kaveri Family Clinic tomorrow, ${formatDateMedium(a.date)} at ${formatTime12(a.startTime)}. Reply 1 to confirm or 2 to reschedule.`,
      status: channel === 'whatsapp' ? (i % 4 === 1 ? 'delivered' : 'read') : 'delivered',
      date: yesterday,
      time: minutesToTime(10 * 60 + i * 2),
      sentBy: 'Automatic reminder',
      appointmentId: a.id,
      reminderKind: '24h',
      reply: replied ? { body: '1', at: `${yesterday} ${minutesToTime(11 * 60 + i * 3)}`, action: 'confirmed' } : undefined,
    });
  });
  return list.reverse();
}

let cache: { settings?: CommsSettings; outbox?: OutboundMessage[] } | null | undefined;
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

const uid = () => `out-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function isQuiet(now: string, start: string, end: string): boolean {
  const n = timeToMinutes(now);
  const s = timeToMinutes(start);
  const e = timeToMinutes(end);
  return s <= e ? n >= s && n < e : n >= s || n < e;
}

/* ------------------------------------------------------------------ */
/* Provider                                                            */
/* ------------------------------------------------------------------ */

export function CommsProvider({ children }: { children: React.ReactNode }) {
  const {
    user,
    hydrated,
    permissions,
    patients,
    appointments,
    settings,
    notificationTemplates,
    updateAppointmentStatus,
    startConversation,
    pushToast,
    logAudit,
  } = useClinic();

  const [commsSettings, setCommsSettings] = useState<CommsSettings>(() => readSnapshot()?.settings ?? INITIAL_COMMS_SETTINGS);
  const [outbox, setOutbox] = useState<OutboundMessage[]>(() => readSnapshot()?.outbox ?? seedOutbox());
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const h = window.setInterval(() => setTick((t) => t + 1), 60_000);
    return () => window.clearInterval(h);
  }, []);

  /* persist */
  const skip = useRef(false);
  useEffect(() => {
    if (skip.current) {
      skip.current = false;
      return;
    }
    const h = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ day: TODAY, data: { settings: commsSettings, outbox: outbox.slice(0, 500) } }));
      } catch {
        // ignore
      }
    }, 400);
    return () => window.clearTimeout(h);
  }, [commsSettings, outbox]);

  /* flush on unload so a reload right after sending never loses messages */
  const latest = useRef({ commsSettings, outbox });
  useEffect(() => {
    latest.current = { commsSettings, outbox };
  }, [commsSettings, outbox]);
  useEffect(() => {
    const flush = () => {
      try {
        const { commsSettings: s, outbox: o } = latest.current;
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ day: TODAY, data: { settings: s, outbox: o.slice(0, 500) } }));
      } catch {
        // ignore
      }
    };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);

  useEffect(() => {
    const onReset = () => {
      skip.current = true;
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
      cache = null;
      setCommsSettings(INITIAL_COMMS_SETTINGS);
      setOutbox(seedOutbox());
    };
    window.addEventListener('caredesk:reset', onReset);
    return () => window.removeEventListener('caredesk:reset', onReset);
  }, []);

  /* timers that move a message through sent → delivered → read */
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const progress = useCallback((id: string, readsIt: boolean) => {
    const step = (status: OutboundMessage['status'], delay: number) =>
      timers.current.push(
        window.setTimeout(() => setOutbox((prev) => prev.map((m) => (m.id === id && m.status !== 'failed' ? { ...m, status } : m))), delay)
      );
    step('delivered', 1500);
    if (readsIt) step('read', 4500);
  }, []);

  const channelFor = useCallback(
    (p: Patient): OutboundChannel | null => {
      if (commsSettings.whatsappEnabled && hasConsent(p, 'whatsapp')) return 'whatsapp';
      if ((commsSettings.smsFallback || !commsSettings.whatsappEnabled) && hasConsent(p, 'sms')) return 'sms';
      return null;
    },
    [commsSettings.smsFallback, commsSettings.whatsappEnabled]
  );

  const renderTemplate = useCallback(
    (templateKey: string, patientId: string, vars: Record<string, string> = {}, appointmentId?: string) => {
      const tpl = notificationTemplates.find((t) => t.key === templateKey);
      const p = patients.find((x) => x.id === patientId);
      const a = appointmentId ? appointments.find((x) => x.id === appointmentId) : undefined;
      const base: Record<string, string> = {
        patientName: p?.fullName ?? 'there',
        clinicName: settings.name,
        clinicPhone: settings.phone,
        doctorName: a?.doctorName ?? '',
        date: a ? formatDateMedium(a.date) : '',
        time: a ? formatTime12(a.startTime) : '',
        appointmentType: a?.type ?? '',
        token: a?.tokenNo ?? '',
        ...vars,
      };
      return (tpl?.body ?? vars.body ?? '').replace(/\{(\w+)\}/g, (m, k: string) => base[k] ?? m);
    },
    [appointments, notificationTemplates, patients, settings.name, settings.phone]
  );

  const sendToPatient = useCallback(
    (input: SendInput): SendResult => {
      if (!user) return { ok: false, error: 'Sign in first.' };
      if (!permissions.canSendPatientMessages && input.templateKey !== 'payment_receipt') return { ok: false, error: 'Your role can’t message patients.' };
      const p = patients.find((x) => x.id === input.patientId);
      if (!p) return { ok: false, error: 'Patient not found.' };
      let channel: OutboundChannel | null = input.channel ?? channelFor(p);
      if (input.channel === 'whatsapp' && (!commsSettings.whatsappEnabled || !hasConsent(p, 'whatsapp'))) channel = null;
      if (input.channel === 'sms' && !hasConsent(p, 'sms')) channel = null;
      const tpl = notificationTemplates.find((t) => t.key === input.templateKey);
      if (tpl && !tpl.isActive && !input.body) return { ok: false, error: `The “${tpl.label}” template is turned off in Settings.` };
      const body = input.body ?? renderTemplate(input.templateKey, p.id, input.vars, input.appointmentId);
      const base = {
        id: uid(),
        patientId: p.id,
        patientName: p.fullName,
        phone: p.phone,
        templateKey: input.templateKey,
        body,
        date: TODAY,
        time: nowHHMM(),
        sentBy: user.fullName,
        appointmentId: input.appointmentId,
        invoiceId: input.invoiceId,
        paymentLinkId: input.paymentLinkId,
        reminderKind: input.reminderKind,
      };
      if (!channel) {
        const msg: OutboundMessage = { ...base, channel: input.channel ?? 'whatsapp', status: 'skipped', statusNote: 'No WhatsApp or SMS consent on file' };
        setOutbox((prev) => [msg, ...prev]);
        if (!input.silent) pushToast({ title: `Not sent to ${p.fullName}`, description: 'No WhatsApp or SMS consent on file. Record consent on the patient profile.', variant: 'warning' });
        return { ok: false, error: 'No WhatsApp or SMS consent on file.', message: msg };
      }
      if (!validPhone(p.phone)) {
        const msg: OutboundMessage = { ...base, channel, status: 'failed', statusNote: 'Invalid mobile number' };
        setOutbox((prev) => [msg, ...prev]);
        if (!input.silent) pushToast({ title: 'Message failed', description: `${p.fullName}’s mobile number looks invalid.`, variant: 'danger' });
        return { ok: false, error: 'Invalid mobile number.', message: msg };
      }
      const msg: OutboundMessage = { ...base, channel, status: 'sent' };
      setOutbox((prev) => [msg, ...prev]);
      progress(msg.id, channel === 'whatsapp' && msg.id.charCodeAt(msg.id.length - 1) % 4 !== 0);
      logAudit(`Sent ${channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} (${tpl?.label ?? input.templateKey}) to ${p.fullName}`, 'Messaging');
      if (!input.silent)
        pushToast({
          title: `${channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} sent to ${p.fullName}`,
          description: channel === 'sms' && input.channel !== 'sms' ? 'No WhatsApp consent, so it went by SMS.' : tpl?.label,
          variant: 'success',
        });
      return { ok: true, message: msg };
    },
    [channelFor, commsSettings.whatsappEnabled, logAudit, notificationTemplates, patients, permissions.canSendPatientMessages, progress, pushToast, renderTemplate, user]
  );

  /* ---- reminders ---- */
  const sentKeys = useMemo(() => {
    const set = new Set<string>();
    for (const m of outbox) if (m.appointmentId && m.reminderKind && m.status !== 'failed') set.add(`${m.appointmentId}:${m.reminderKind}`);
    return set;
  }, [outbox]);

  const dueReminders = useMemo<DueReminder[]>(() => {
    if (!hydrated) return [];
    void tick;
    const tomorrow = addDaysISO(TODAY, 1);
    const now = timeToMinutes(nowHHMM());
    const eligible = (a: Appointment) => a.status === 'scheduled' || a.status === 'confirmed';
    const out: DueReminder[] = [];
    const push = (a: Appointment, kind: ReminderKind) => {
      if (sentKeys.has(`${a.id}:${kind}`)) return;
      const p = patients.find((x) => x.id === a.patientId);
      if (!p) return;
      out.push({ appointmentId: a.id, patientId: p.id, patientName: p.fullName, doctorName: a.doctorName, date: a.date, time: a.startTime, kind, channel: channelFor(p) });
    };
    for (const a of appointments) {
      if (!eligible(a)) continue;
      if (commsSettings.reminder24h && a.date === tomorrow) push(a, '24h');
      if (commsSettings.reminder2h && a.date === TODAY) {
        const until = timeToMinutes(a.startTime) - now;
        if (until > 0 && until <= 120) push(a, '2h');
      }
    }
    return out.sort((x, y) => (x.date === y.date ? x.time.localeCompare(y.time) : x.date.localeCompare(y.date)));
  }, [appointments, channelFor, commsSettings.reminder24h, commsSettings.reminder2h, hydrated, patients, sentKeys, tick]);

  const sendReminders = useCallback(
    (reminders: DueReminder[]) => {
      let sent = 0;
      let skipped = 0;
      for (const r of reminders) {
        const res = sendToPatient({
          patientId: r.patientId,
          templateKey: r.kind === '24h' ? 'reminder_24h' : 'reminder_2h',
          appointmentId: r.appointmentId,
          reminderKind: r.kind,
          silent: true,
        });
        if (res.ok) sent += 1;
        else skipped += 1;
      }
      if (reminders.length)
        pushToast({
          title: `${sent} reminder${sent === 1 ? '' : 's'} sent`,
          description: skipped ? `${skipped} skipped — no consent or invalid number. See the message log.` : 'Delivery updates appear in the message log.',
          variant: skipped ? 'warning' : 'success',
        });
      return { sent, skipped };
    },
    [pushToast, sendToPatient]
  );

  const inQuietHours = useMemo(() => {
    if (!hydrated) return false;
    void tick;
    return isQuiet(nowHHMM(), commsSettings.quietStart, commsSettings.quietEnd);
  }, [commsSettings.quietEnd, commsSettings.quietStart, hydrated, tick]);

  /* automatic sending */
  const sendRef = useRef(sendReminders);
  useEffect(() => {
    sendRef.current = sendReminders;
  }, [sendReminders]);
  useEffect(() => {
    if (!commsSettings.autoSend || !permissions.canSendPatientMessages || inQuietHours) return;
    const reachable = dueReminders.filter((r) => r.channel);
    if (reachable.length === 0) return;
    const h = window.setTimeout(() => sendRef.current(reachable), 1500);
    return () => window.clearTimeout(h);
  }, [commsSettings.autoSend, dueReminders, inQuietHours, permissions.canSendPatientMessages]);

  const simulateReply = useCallback(
    (messageId: string, choice: 'confirm' | 'reschedule') => {
      const msg = outbox.find((m) => m.id === messageId);
      if (!msg) return;
      const at = `${TODAY} ${nowHHMM()}`;
      setOutbox((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, status: 'read', reply: { body: choice === 'confirm' ? '1' : '2', at, action: choice === 'confirm' ? 'confirmed' : 'reschedule_requested' } }
            : m
        )
      );
      const apt = msg.appointmentId ? appointments.find((a) => a.id === msg.appointmentId) : undefined;
      if (choice === 'confirm') {
        if (apt && apt.status === 'scheduled') updateAppointmentStatus(apt.id, 'confirmed');
        pushToast({ title: `${msg.patientName} confirmed on WhatsApp`, description: apt ? `${apt.doctorName} · ${formatDateMedium(apt.date)} ${formatTime12(apt.startTime)}` : undefined, variant: 'success' });
      } else {
        startConversation({
          patientId: msg.patientId,
          subject: 'Wants to reschedule',
          topic: 'Appointment',
          body: apt
            ? `Replied 2 on WhatsApp: wants to reschedule ${apt.type.toLowerCase()} with ${apt.doctorName} on ${formatDateMedium(apt.date)} at ${formatTime12(apt.startTime)}.`
            : 'Replied 2 on WhatsApp: wants to reschedule.',
        });
        pushToast({ title: `${msg.patientName} wants to reschedule`, description: 'Added to the Messages inbox for the front desk.', variant: 'warning' });
      }
    },
    [appointments, outbox, pushToast, startConversation, updateAppointmentStatus]
  );

  const updateCommsSettings = useCallback(
    (patch: Partial<CommsSettings>) => {
      if (!permissions.canManageSettings) return;
      setCommsSettings((prev) => ({ ...prev, ...patch }));
      logAudit('Updated WhatsApp & reminder settings', 'Messaging');
      pushToast({ title: 'Messaging settings saved', variant: 'success' });
    },
    [logAudit, permissions.canManageSettings, pushToast]
  );

  const outboxForPatient = useCallback((id: string) => outbox.filter((m) => m.patientId === id), [outbox]);
  const outboxForAppointment = useCallback((id: string) => outbox.filter((m) => m.appointmentId === id), [outbox]);

  const value: CommsContextValue = {
    commsSettings,
    outbox,
    dueReminders,
    outboxForPatient,
    outboxForAppointment,
    channelFor,
    renderTemplate,
    sendToPatient,
    sendReminders,
    simulateReply,
    updateCommsSettings,
    inQuietHours,
  };
  return <CommsContext.Provider value={value}>{children}</CommsContext.Provider>;
}

export function useComms(): CommsContextValue {
  const ctx = useContext(CommsContext);
  if (!ctx) throw new Error('useComms must be used within CommsProvider');
  return ctx;
}
