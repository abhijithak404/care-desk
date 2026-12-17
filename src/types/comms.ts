/* ------------------------------------------------------------------ */
/* Patient messaging (WhatsApp / SMS) — outbound log & reminders       */
/* ------------------------------------------------------------------ */

export type OutboundChannel = 'whatsapp' | 'sms';

export type OutboundStatus = 'queued' | 'sent' | 'delivered' | 'read' | 'failed' | 'skipped';

export type ReminderKind = '24h' | '2h';

export interface OutboundMessage {
  id: string;
  patientId: string;
  patientName: string;
  phone: string;
  channel: OutboundChannel;
  /** Notification template key, e.g. reminder_24h, payment_link, or "custom". */
  templateKey: string;
  body: string;
  status: OutboundStatus;
  /** Why it failed or was skipped (no consent, invalid number…). */
  statusNote?: string;
  date: string;
  time: string;
  sentBy: string;
  appointmentId?: string;
  invoiceId?: string;
  paymentLinkId?: string;
  reminderKind?: ReminderKind;
  /** Patient's reply to an interactive template. */
  reply?: { body: string; at: string; action?: 'confirmed' | 'reschedule_requested' | 'cancel_requested' };
}

export interface CommsSettings {
  whatsappEnabled: boolean;
  /** WhatsApp Business display number. */
  businessNumber: string;
  /** Use SMS when the patient has no WhatsApp consent or WhatsApp fails. */
  smsFallback: boolean;
  reminder24h: boolean;
  reminder2h: boolean;
  /** Send due reminders automatically (checked every minute while the app is open). */
  autoSend: boolean;
  /** No automatic messages between these times (HH:mm). */
  quietStart: string;
  quietEnd: string;
}

export interface DueReminder {
  appointmentId: string;
  patientId: string;
  patientName: string;
  doctorName: string;
  date: string;
  time: string;
  kind: ReminderKind;
  /** Channel that would be used, or null when the patient can't be reached. */
  channel: OutboundChannel | null;
}

/* ------------------------------------------------------------------ */
/* Team chat (staff ↔ staff)                                           */
/* ------------------------------------------------------------------ */

import type { UserRole } from './clinic';

export interface TeamThread {
  id: string;
  kind: 'direct' | 'channel';
  /** Channel name; direct threads derive their name from the other member. */
  name?: string;
  description?: string;
  /** Staff ids for direct threads. */
  memberIds: string[];
  /** Channels: roles that can read. */
  roles?: UserRole[];
  /** Channels: only roles with canAnnounce may post. */
  announcementOnly?: boolean;
  createdBy: string;
  createdAt: string;
}

export interface TeamMessage {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  body: string;
  date: string;
  time: string;
  urgent?: boolean;
  /** Optional patient this message is about (links to the profile). */
  patientId?: string;
  patientName?: string;
  /** Staff ids who have read it (sender included). */
  readBy: string[];
}
