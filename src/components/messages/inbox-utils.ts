import type { Appointment, ChatMessage, ClinicSettings, Conversation, Patient } from '@/types/clinic';
import { formatDateShort, formatTime12, nowHHMM, relativeDayLabel, timeToMinutes, weekdayOf } from '@/lib/dates';
import { isActiveAppointment } from '@/lib/scheduling';

export type InboxFilter = 'open' | 'unassigned' | 'mine' | 'urgent' | 'resolved';

export const TOPICS: Conversation['topic'][] = ['Appointment', 'Prescription', 'Report', 'Billing', 'General'];

export const TOPIC_TONE: Record<Conversation['topic'], 'sky' | 'violet' | 'emerald' | 'amber' | 'slate'> = {
  Appointment: 'sky',
  Prescription: 'violet',
  Report: 'emerald',
  Billing: 'amber',
  General: 'slate',
};

export const TEMPLATE_VARIABLES = [
  { token: '{patientName}', label: 'Patient name' },
  { token: '{appointmentTime}', label: 'Appointment time' },
] as const;

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const ATTACHMENT_ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';

export function isAllowedAttachment(file: File): boolean {
  const okMime = ['application/pdf', 'image/jpeg', 'image/png'].includes(file.type);
  const okExt = /\.(pdf|jpe?g|png)$/i.test(file.name);
  return okMime || okExt;
}

export function formatSize(sizeKb: number): string {
  if (sizeKb >= 1024) return `${(sizeKb / 1024).toFixed(sizeKb >= 10 * 1024 ? 0 : 1)} MB`;
  return `${Math.max(1, Math.round(sizeKb))} KB`;
}

export function lastMessageOf(c: Conversation): ChatMessage | undefined {
  return c.messages[c.messages.length - 1];
}

/** Sort key: date + time of the latest message. */
export function activityKey(c: Conversation): string {
  const m = lastMessageOf(c);
  return m ? `${m.date}T${m.at}` : '';
}

/** Today → "2:30 PM", otherwise a short date. */
export function formatListTime(m: ChatMessage | undefined, today: string): string {
  if (!m) return '';
  if (m.date === today) return formatTime12(m.at);
  return formatDateShort(m.date);
}

export function dayLabel(date: string, today: string): string {
  return relativeDayLabel(date, today);
}

export function isMine(c: Conversation, myName: string | undefined): boolean {
  return Boolean(myName) && c.assignedTo === myName;
}

export function matchesFilter(c: Conversation, filter: InboxFilter, myName: string | undefined): boolean {
  switch (filter) {
    case 'open':
      return c.status === 'open';
    case 'unassigned':
      return c.status === 'open' && !c.assignedTo;
    case 'mine':
      return c.status === 'open' && isMine(c, myName);
    case 'urgent':
      return c.status === 'open' && c.isUrgent;
    case 'resolved':
      return c.status === 'resolved';
  }
}

export function matchesSearch(c: Conversation, q: string): boolean {
  const query = q.trim().toLowerCase();
  if (!query) return true;
  return (
    c.patientName.toLowerCase().includes(query) ||
    c.subject.toLowerCase().includes(query) ||
    c.messages.some((m) => m.body.toLowerCase().includes(query))
  );
}

/** The patient's next active appointment from today onwards. */
export function nextAppointmentFor(patientId: string, appointments: Appointment[], today: string): Appointment | undefined {
  const now = nowHHMM();
  return appointments
    .filter(
      (a) =>
        a.patientId === patientId &&
        isActiveAppointment(a) &&
        a.status !== 'in_consultation' &&
        (a.date > today || (a.date === today && timeToMinutes(a.startTime) + a.durationMin >= timeToMinutes(now)))
    )
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))[0];
}

export function appointmentLabel(a: Appointment, today: string): string {
  return `${relativeDayLabel(a.date, today)} at ${formatTime12(a.startTime)}`;
}

export function fillTemplate(body: string, patient: Patient | undefined, next: Appointment | undefined, today: string): string {
  const firstName = patient?.fullName.replace(/\s*\(.*\)\s*$/, '').split(/\s+/)[0];
  return body
    .replaceAll('{patientName}', firstName || 'there')
    .replaceAll('{appointmentTime}', next ? appointmentLabel(next, today) : 'your next visit');
}

/** True when the clinic is closed right now (outside working days or hours). */
export function isOutOfHours(settings: ClinicSettings, today: string): boolean {
  if (!settings.workingDays.includes(weekdayOf(today))) return true;
  const now = timeToMinutes(nowHHMM());
  return now < timeToMinutes(settings.openTime) || now >= timeToMinutes(settings.closeTime);
}

/** Mirrors the context's broadcast consent rule: reachable on at least one chosen channel. */
export function hasChannelConsent(p: Patient, channels: ('push' | 'sms' | 'email')[]): boolean {
  return channels.some((ch) => p.consents.find((c) => c.type === ch)?.granted);
}

export function hasConsent(p: Patient | undefined, type: Patient['consents'][number]['type']): boolean {
  return Boolean(p?.consents.find((c) => c.type === type)?.granted);
}

/** "2026-12-15 14:30" → "Today, 2:30 PM" */
export function formatStamp(stamp: string, today: string): string {
  const [date, time] = stamp.split(' ');
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return stamp;
  return time ? `${relativeDayLabel(date, today)}, ${formatTime12(time)}` : relativeDayLabel(date, today);
}
