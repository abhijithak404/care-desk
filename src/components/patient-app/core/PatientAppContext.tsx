'use client';

/**
 * CareDesk Patient — app state.
 *
 * The patient app reads the same clinic data as the web dashboard
 * (ClinicContext) and writes through `clinic.patientApp.*`, so a booking,
 * check-in, message or cancellation on the phone shows up live on the web
 * calendar, queue board and inbox. Things that only live on the phone
 * (reminders, dose log, uploads, family permissions, settings) are kept here
 * and persisted to localStorage.
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useClinic, type PatientAppActions, type PatientBookInput } from '@/context/ClinicContext';
import type { Appointment, ClinicReport, ConsultationRecord, Conversation, Doctor, Patient, PrescriptionItem, QueueEntry, TestOrder } from '@/types/clinic';
import { TODAY } from '@/lib/seed';
import { addDaysISO, diffDaysISO, minutesUntil, nowHHMM, timeToMinutes } from '@/lib/dates';
import { findFirstFreeSlot, getDoctorSlots, isActiveAppointment } from '@/lib/scheduling';
import { dateTimeLabel, plainInstruction, suggestTimes, type MealTimes } from './format';
import { translate, type Lang, type StringKey } from './i18n';

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type ProfileKind = 'self' | 'minor' | 'adult';

export interface FamilyPermissions {
  book: boolean;
  viewRecords: boolean;
  reminders: boolean;
  messages: boolean;
}

export interface FamilyLink {
  id: string;
  /** Patient id once linked; empty while an invitation is pending. */
  memberId: string;
  relationship: string;
  kind: 'minor' | 'adult';
  status: 'active' | 'pending' | 'revoked';
  permissions: FamilyPermissions;
  invitedName?: string;
  invitedPhone?: string;
  approvedAt?: string;
  /** Categories the adult keeps private from the caregiver (e.g. "Mental health"). */
  privateCategories: string[];
}

export interface Profile {
  patient: Patient;
  kind: ProfileKind;
  relationship: string;
  link?: FamilyLink;
  /** Ring colour that marks whose data is on screen. */
  color: string;
}

export interface MedReminder {
  id: string;
  patientId: string;
  consultationId: string;
  itemId: string;
  name: string;
  strength: string;
  instruction: string;
  times: string[];
  startDate: string;
  endDate: string;
  status: 'active' | 'paused' | 'ended';
  notifyCaregiver: boolean;
}

export type DoseAction = 'taken' | 'skipped' | 'snoozed' | 'missed';

export interface DoseLog {
  id: string;
  reminderId: string;
  date: string;
  time: string;
  action: DoseAction;
  at: string;
}

export interface DoseSlot {
  reminder: MedReminder;
  date: string;
  time: string;
  status: 'upcoming' | 'due' | 'taken' | 'skipped' | 'missed' | 'snoozed';
}

export type UploadCategory = 'Prescription' | 'Lab report' | 'Discharge summary' | 'Insurance' | 'Imaging' | 'Other';

export interface PatientUpload {
  id: string;
  patientId: string;
  title: string;
  category: UploadCategory;
  fileType: 'pdf' | 'image';
  sizeKb: number;
  pages: number;
  notes: string;
  uploadedAt: string;
}

export interface ShareItem {
  kind: 'report' | 'visit' | 'prescription' | 'upload';
  id: string;
  title: string;
}

export interface RecordShare {
  id: string;
  patientId: string;
  items: ShareItem[];
  recipient: 'clinic' | 'email' | 'link';
  recipientLabel: string;
  createdAt: string;
  expiresOn: string;
  expiryLabel: '24 hours' | '7 days';
  revoked: boolean;
  token: string;
  accessLog: { at: string; who: string }[];
}

export type HealthLogType = 'bp' | 'glucose' | 'weight' | 'temp' | 'symptom';

export interface HealthLog {
  id: string;
  patientId: string;
  type: HealthLogType;
  value: string;
  date: string;
  time: string;
  note?: string;
}

export type NotifCategory = 'appointments' | 'queue' | 'medicines' | 'records' | 'announcements';

export interface PaNotification {
  id: string;
  kind: 'appointment' | 'queue' | 'medicine' | 'report' | 'message' | 'announcement' | 'family';
  title: string;
  body: string;
  date: string;
  time: string;
  route?: { name: string; params?: Record<string, string> };
  read: boolean;
  critical?: boolean;
  patientId: string;
}

export interface PaPrefs {
  lang: Lang;
  textSize: 'default' | 'large' | 'xl';
  highContrast: boolean;
  boldText: boolean;
  reduceMotion: boolean;
  simpleMode: boolean;
  screenReaderHints: boolean;
  theme: 'light' | 'dark' | 'system';
  appLock: 'off' | 'biometric' | 'pin';
  hideInSwitcher: boolean;
  autoLockMin: number;
  meals: MealTimes;
  notif: Record<NotifCategory, { push: boolean; sms: boolean; email: boolean }>;
  reminderTiming: { dayBefore: boolean; twoHours: boolean };
  quietHours: { on: boolean; start: string; end: string; allowMedicines: boolean };
}

export interface Session {
  signedIn: boolean;
  onboarded: boolean;
  locked: boolean;
}

export interface BookingDraft {
  patientId: string;
  /** Doctor id, or 'any' for the earliest available doctor. */
  doctorId?: string;
  specialty?: string;
  date?: string;
  time?: string;
  type: Appointment['type'];
  reason: string;
  reasonChips: string[];
  symptoms: string;
  needs: string[];
  attachments: string[];
  /** Set when the flow is a reschedule. */
  rescheduleOf?: string;
}

export interface SlotHold {
  doctorId: string;
  date: string;
  time: string;
  expiresAt: number;
  extended: boolean;
}

export interface FreeSlot {
  time: string;
  part: 'Morning' | 'Afternoon' | 'Evening';
}

export interface QueueInfo {
  entry: QueueEntry;
  appointment: Appointment;
  doctor?: Doctor;
  ahead: number;
  estimateMin: number;
  delayMin: number;
  delayReason?: string;
  state: 'waiting' | 'called' | 'in_consultation' | 'done';
  room: string;
  away: boolean;
}

export interface Prescription {
  id: string;
  consultation: ConsultationRecord;
  appointment?: Appointment;
  doctor?: Doctor;
  patientId: string;
  date: string;
  items: PrescriptionItem[];
  endDate: string;
  active: boolean;
}

export interface Visit {
  id: string;
  consultation: ConsultationRecord;
  appointment?: Appointment;
  doctor?: Doctor;
  date: string;
  followUpDate?: string;
}

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

export const ACCOUNT_PATIENT_ID = 'pat-1';
const STORAGE_KEY = 'caredesk_patient_app_v1';
export const CHECKIN_OPENS_MIN = 60;
export const CHECKIN_GRACE_MIN = 15;
export const SLOT_HOLD_MS = 3 * 60 * 1000;
export const MAX_ACTIVE_PER_DOCTOR = 3;
export const PROFILE_COLORS = ['#0d7f71', '#7c5cd6', '#d97736', '#2f7fd1', '#c2417a'];

export const DEFAULT_MEALS: MealTimes = { wake: '06:30', breakfast: '08:00', lunch: '13:00', dinner: '20:00', sleep: '22:30' };

export const DEFAULT_PREFS: PaPrefs = {
  lang: 'en',
  textSize: 'default',
  highContrast: false,
  boldText: false,
  reduceMotion: false,
  simpleMode: false,
  screenReaderHints: true,
  theme: 'light',
  appLock: 'biometric',
  hideInSwitcher: true,
  autoLockMin: 5,
  meals: DEFAULT_MEALS,
  notif: {
    appointments: { push: true, sms: true, email: false },
    queue: { push: true, sms: false, email: false },
    medicines: { push: true, sms: false, email: false },
    records: { push: true, sms: false, email: true },
    announcements: { push: true, sms: false, email: false },
  },
  reminderTiming: { dayBefore: true, twoHours: true },
  quietHours: { on: true, start: '22:00', end: '07:00', allowMedicines: true },
};

const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/* ------------------------------------------------------------------ */
/* Persistence                                                         */
/* ------------------------------------------------------------------ */

interface Stored {
  session: Session;
  prefs: PaPrefs;
  activeId: string;
  family: FamilyLink[];
  favorites: string[];
  reminders: MedReminder[];
  doseLogs: DoseLog[];
  uploads: PatientUpload[];
  shares: RecordShare[];
  healthLogs: HealthLog[];
  readIds: string[];
  viewedReports: string[];
  seenMessages: Record<string, number>;
  ratings: Record<string, { rating: number; tags: string[]; comment: string }>;
  dismissed: string[];
}

let cache: Partial<Stored> | null | undefined;
function readStored(): Partial<Stored> | null {
  if (cache !== undefined) return cache;
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as { day: string; data: Partial<Stored> }) : null;
    cache = parsed && parsed.day === TODAY ? parsed.data : null;
  } catch {
    cache = null;
  }
  return cache;
}

/* ------------------------------------------------------------------ */
/* Seeds                                                               */
/* ------------------------------------------------------------------ */

const SEED_FAMILY: FamilyLink[] = [
  { id: 'fam-1', memberId: 'pat-fam-1', relationship: 'Daughter', kind: 'minor', status: 'active', permissions: { book: true, viewRecords: true, reminders: true, messages: true }, approvedAt: '2025-02-02', privateCategories: [] },
  { id: 'fam-2', memberId: 'pat-fam-2', relationship: 'Father', kind: 'adult', status: 'active', permissions: { book: true, viewRecords: true, reminders: true, messages: true }, approvedAt: '2025-02-03', privateCategories: [] },
  { id: 'fam-3', memberId: '', relationship: 'Wife', kind: 'adult', status: 'pending', permissions: { book: true, viewRecords: false, reminders: true, messages: false }, invitedName: 'Priya Patel', invitedPhone: '+91 98861 40213', privateCategories: [] },
];

function seedUploads(): PatientUpload[] {
  return [
    { id: 'up-1', patientId: ACCOUNT_PATIENT_ID, title: 'Old prescription — Sakra Hospital', category: 'Prescription', fileType: 'image', sizeKb: 640, pages: 1, notes: 'Inhaler dose from 2023', uploadedAt: addDaysISO(TODAY, -120) },
    { id: 'up-2', patientId: ACCOUNT_PATIENT_ID, title: 'Health insurance card', category: 'Insurance', fileType: 'image', sizeKb: 310, pages: 2, notes: 'Front and back', uploadedAt: addDaysISO(TODAY, -200) },
    { id: 'up-3', patientId: 'pat-fam-2', title: 'Discharge summary — cataract surgery', category: 'Discharge summary', fileType: 'pdf', sizeKb: 1210, pages: 3, notes: '', uploadedAt: addDaysISO(TODAY, -400) },
  ];
}

function seedShares(): RecordShare[] {
  return [
    {
      id: 'sh-1', patientId: ACCOUNT_PATIENT_ID, items: [{ kind: 'report', id: 'rpt-1', title: 'Spirometry' }], recipient: 'email', recipientLabel: 'dr.mehta@lungcare.example',
      createdAt: addDaysISO(TODAY, -20), expiresOn: addDaysISO(TODAY, -13), expiryLabel: '7 days', revoked: false, token: 'k3f9a2',
      accessLog: [{ at: `${addDaysISO(TODAY, -20)} 18:12`, who: 'Opened from email link' }, { at: `${addDaysISO(TODAY, -18)} 10:40`, who: 'Opened from email link' }],
    },
  ];
}

function seedHealthLogs(): HealthLog[] {
  const out: HealthLog[] = [];
  const bp = ['148/92', '142/88', '139/86', '144/90', '136/84', '134/84', '138/86'];
  const sugar = ['152', '141', '138', '146', '129', '133', '127'];
  bp.forEach((v, i) => out.push({ id: `hl-bp-${i}`, patientId: 'pat-fam-2', type: 'bp', value: v, date: addDaysISO(TODAY, -(13 - i * 2)), time: '07:30' }));
  sugar.forEach((v, i) => out.push({ id: `hl-gl-${i}`, patientId: 'pat-fam-2', type: 'glucose', value: v, date: addDaysISO(TODAY, -(13 - i * 2)), time: '07:20', note: 'Fasting' }));
  ['75.2', '74.8', '74.6', '74.1'].forEach((v, i) => out.push({ id: `hl-wt-${i}`, patientId: ACCOUNT_PATIENT_ID, type: 'weight', value: v, date: addDaysISO(TODAY, -(21 - i * 7)), time: '07:00' }));
  return out;
}

function remindersFrom(consultations: ConsultationRecord[], patientIds: string[], meals: MealTimes): MedReminder[] {
  const out: MedReminder[] = [];
  for (const c of consultations) {
    if (c.status !== 'finalized' || !patientIds.includes(c.patientId)) continue;
    const start = c.finalizedDate ?? TODAY;
    for (const item of c.prescription) {
      if (item.frequency === 'SOS' || item.frequency === 'STAT') continue;
      const end = addDaysISO(start, Math.max(1, item.durationDays) - 1);
      if (end < TODAY) continue;
      out.push({
        id: `rem-${item.id}`,
        patientId: c.patientId,
        consultationId: c.id,
        itemId: item.id,
        name: item.name,
        strength: item.strength,
        instruction: plainInstruction(item),
        times: suggestTimes(item, meals),
        startDate: start,
        endDate: end,
        status: 'active',
        notifyCaregiver: c.patientId !== ACCOUNT_PATIENT_ID,
      });
    }
  }
  return out;
}

function seedDoseLogs(reminders: MedReminder[]): DoseLog[] {
  const out: DoseLog[] = [];
  reminders.forEach((r, ri) => {
    for (let d = 6; d >= 1; d--) {
      const date = addDaysISO(TODAY, -d);
      if (date < r.startDate) continue;
      r.times.forEach((time, ti) => {
        const k = (d * 7 + ri * 3 + ti) % 11;
        const action: DoseAction = k === 4 ? 'missed' : k === 8 ? 'skipped' : 'taken';
        out.push({ id: `dl-${r.id}-${d}-${ti}`, reminderId: r.id, date, time, action, at: `${date} ${time}` });
      });
    }
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* Context shape                                                       */
/* ------------------------------------------------------------------ */

interface PatientAppValue {
  hydrated: boolean;
  /** "HH:mm", ticks every 30 s after hydration (09:41 before). */
  now: string;
  t: (key: StringKey) => string;

  /* session & settings */
  session: Session;
  signIn: () => void;
  signOut: (clearCache?: boolean) => void;
  finishOnboarding: () => void;
  restartOnboarding: () => void;
  lock: () => void;
  unlock: () => void;
  prefs: PaPrefs;
  setPrefs: (patch: Partial<PaPrefs>) => void;
  offline: boolean;
  setOffline: (v: boolean) => void;
  lastSynced: string;
  syncNow: () => void;

  /* people */
  me: Patient;
  profiles: Profile[];
  activeId: string;
  active: Profile;
  setActiveId: (id: string) => void;
  profileOf: (patientId: string) => Profile | undefined;
  family: FamilyLink[];
  addDependent: (input: { fullName: string; dob: string; sex: Patient['sex']; relationship: string; allergies: string[]; chronicConditions: string[]; bloodGroup?: string }) => Patient;
  inviteAdult: (input: { name: string; phone: string; relationship: string; permissions: FamilyPermissions }) => void;
  approveInvite: (linkId: string) => void;
  updateFamilyLink: (linkId: string, patch: Partial<FamilyLink>) => void;
  revokeFamily: (linkId: string) => void;
  familyAccessLog: { at: string; who: string; what: string }[];

  /* clinic & doctors */
  clinic: ReturnType<typeof useClinic>['settings'];
  holidays: ReturnType<typeof useClinic>['holidays'];
  doctors: Doctor[];
  doctorById: (id: string) => Doctor | undefined;
  specialties: string[];
  favorites: string[];
  toggleFavorite: (doctorId: string) => void;
  recentDoctors: Doctor[];
  doctorOnLeave: (doctorId: string, date?: string) => { onLeave: boolean; until?: string; reason?: string };
  nextAvailable: (doctorId: string, from?: string) => { date: string; time: string } | null;
  freeSlots: (doctorId: string, date: string, type?: Appointment['type'], excludeAppointmentId?: string) => FreeSlot[];
  dayHasSlots: (doctorId: string, date: string) => boolean;
  earliestAnyDoctor: (from?: string, patientId?: string) => { doctor: Doctor; date: string; time: string } | null;

  /* appointments */
  appointmentsFor: (patientId: string) => Appointment[];
  upcoming: Appointment[];
  past: Appointment[];
  /** Upcoming across every profile, for the family calendar. */
  familyUpcoming: Appointment[];
  nextAppointment: Appointment | null;
  appointmentById: (id: string) => Appointment | undefined;
  checkInWindow: (apt: Appointment) => { open: boolean; opensAt?: string; reason?: string };
  queueInfo: (appointmentId: string) => QueueInfo | null;
  activeQueue: QueueInfo | null;
  demoOpenCheckIn: boolean;
  setDemoOpenCheckIn: (v: boolean) => void;
  duplicateFor: (patientId: string, doctorId: string, date: string) => Appointment | undefined;
  activeBookingsWith: (patientId: string, doctorId: string) => number;
  lateChange: (apt: Appointment) => boolean;

  /* booking */
  draft: BookingDraft | null;
  startDraft: (patch?: Partial<BookingDraft>) => void;
  updateDraft: (patch: Partial<BookingDraft>) => void;
  clearDraft: () => void;
  hold: SlotHold | null;
  holdSlot: (doctorId: string, date: string, time: string) => boolean;
  extendHold: () => boolean;
  releaseHold: () => void;
  book: (input: Omit<PatientBookInput, 'bookedBy'>) => ReturnType<PatientAppActions['book']>;
  reschedule: (appointmentId: string, next: { date: string; startTime: string }) => ReturnType<PatientAppActions['reschedule']>;
  cancel: (appointmentId: string, reason: string) => ReturnType<PatientAppActions['cancel']>;
  checkIn: (appointmentId: string, method: 'button' | 'qr' | 'location', answers?: string) => ReturnType<PatientAppActions['checkIn']>;
  setAway: (appointmentId: string, away: boolean) => void;
  joinWaitlist: (doctorId: string, from: string, to: string, note?: string) => void;
  ratings: Stored['ratings'];
  rateVisit: (appointmentId: string, rating: number, tags: string[], comment: string) => void;

  /* records */
  visitsFor: (patientId: string) => Visit[];
  visits: Visit[];
  visitByAppointment: (appointmentId: string) => Visit | undefined;
  prescriptions: Prescription[];
  prescriptionById: (id: string) => Prescription | undefined;
  reports: ClinicReport[];
  reportById: (id: string) => ClinicReport | undefined;
  isNewReport: (id: string) => boolean;
  markReportViewed: (id: string) => void;
  pendingTests: TestOrder[];
  recordSharingAllowed: (patientId: string) => boolean;
  uploads: PatientUpload[];
  addUpload: (u: Omit<PatientUpload, 'id' | 'uploadedAt' | 'patientId'> & { patientId?: string }) => PatientUpload;
  updateUpload: (id: string, patch: Partial<PatientUpload>) => void;
  deleteUpload: (id: string) => void;
  shares: RecordShare[];
  createShare: (items: ShareItem[], recipient: RecordShare['recipient'], recipientLabel: string, expiry: RecordShare['expiryLabel']) => RecordShare;
  revokeShare: (id: string) => void;
  healthLogs: HealthLog[];
  addHealthLog: (l: Omit<HealthLog, 'id' | 'patientId' | 'date' | 'time'> & { date?: string; time?: string }) => void;

  /* medicines */
  reminders: MedReminder[];
  remindersFor: (patientId: string) => MedReminder[];
  createReminders: (prescriptionId: string, times: Record<string, string[]>) => number;
  updateReminder: (id: string, patch: Partial<MedReminder>) => void;
  doseSlots: (date?: string, patientId?: string) => DoseSlot[];
  nextDose: DoseSlot | null;
  logDose: (reminderId: string, date: string, time: string, action: DoseAction) => void;
  doseLogs: DoseLog[];
  adherence: (patientId: string, days?: number) => { date: string; taken: number; missed: number; skipped: number; total: number }[];

  /* messages */
  conversations: Conversation[];
  conversationById: (id: string) => Conversation | undefined;
  unreadConversation: (c: Conversation) => boolean;
  unreadMessages: number;
  sendMessage: (input: { conversationId?: string; subject?: string; topic?: Conversation['topic']; body: string; attachments?: { name: string; sizeKb: number }[]; appointmentId?: string }) => Conversation | null;
  markConversationSeen: (id: string) => void;
  clinicOpenNow: boolean;
  requestRefill: (prescriptionId: string) => Conversation | null;

  /* notifications */
  notifications: PaNotification[];
  unreadNotifications: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  dismissNotification: (id: string) => void;

  /* account */
  updateProfile: (patientId: string, patch: Parameters<PatientAppActions['updateProfile']>[1]) => void;
  setConsent: (patientId: string, type: Parameters<PatientAppActions['setConsent']>[1], granted: boolean) => void;
  exportData: () => { files: number; sizeKb: number };
  deleteAccount: () => void;
  resetApp: () => void;
}

const Ctx = createContext<PatientAppValue | null>(null);

export function usePatientApp(): PatientAppValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePatientApp must be used inside <PatientAppProvider>');
  return v;
}

/* ------------------------------------------------------------------ */
/* Provider                                                            */
/* ------------------------------------------------------------------ */

export function PatientAppProvider({ children }: { children: React.ReactNode }) {
  const clinic = useClinic();
  const { patients, allDoctors, appointments, queue, consultations, reports: allReports, testOrders, conversations: allConversations, settings, holidays, appointmentTypes, hydrated, patientApp } = clinic;

  const stored = readStored();
  const [session, setSession] = useState<Session>(() => stored?.session ?? { signedIn: true, onboarded: true, locked: false });
  const [prefs, setPrefsState] = useState<PaPrefs>(() => ({ ...DEFAULT_PREFS, ...(stored?.prefs ?? {}) }));
  const [activeId, setActiveIdState] = useState<string>(() => stored?.activeId ?? ACCOUNT_PATIENT_ID);
  const [family, setFamily] = useState<FamilyLink[]>(() => stored?.family ?? SEED_FAMILY);
  const [favorites, setFavorites] = useState<string[]>(() => stored?.favorites ?? ['doc-1']);
  const [reminders, setReminders] = useState<MedReminder[]>(
    () => stored?.reminders ?? remindersFrom(consultations, [ACCOUNT_PATIENT_ID, 'pat-fam-2'], DEFAULT_MEALS)
  );
  const [doseLogs, setDoseLogs] = useState<DoseLog[]>(() => stored?.doseLogs ?? seedDoseLogs(remindersFrom(consultations, [ACCOUNT_PATIENT_ID, 'pat-fam-2'], DEFAULT_MEALS)));
  const [uploads, setUploads] = useState<PatientUpload[]>(() => stored?.uploads ?? seedUploads());
  const [shares, setShares] = useState<RecordShare[]>(() => stored?.shares ?? seedShares());
  const [healthLogs, setHealthLogs] = useState<HealthLog[]>(() => stored?.healthLogs ?? seedHealthLogs());
  const [readIds, setReadIds] = useState<string[]>(() => stored?.readIds ?? []);
  const [viewedReports, setViewedReports] = useState<string[]>(() => stored?.viewedReports ?? ['rpt-1']);
  const [seenMessages, setSeenMessages] = useState<Record<string, number>>(() => stored?.seenMessages ?? {});
  const [ratings, setRatings] = useState<Stored['ratings']>(() => stored?.ratings ?? {});
  const [dismissed, setDismissed] = useState<string[]>(() => stored?.dismissed ?? []);

  const [offline, setOffline] = useState(false);
  const [demoOpenCheckIn, setDemoOpenCheckIn] = useState(false);
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const [hold, setHold] = useState<SlotHold | null>(null);
  const [lastSynced, setLastSynced] = useState('09:41');

  /* clock */
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const h = window.setInterval(() => setTick((x) => x + 1), 30_000);
    return () => window.clearInterval(h);
  }, []);
  const now = hydrated ? nowHHMM() + (tick < 0 ? '' : '') : '09:41';
  useEffect(() => {
    if (!hydrated || offline) return;
    const h = window.setTimeout(() => setLastSynced(nowHHMM()), 0);
    return () => window.clearTimeout(h);
  }, [hydrated, offline, appointments, queue, allConversations, allReports]);

  /* persistence */
  const pending = useRef<(() => void) | null>(null);
  useEffect(() => {
    const write = () => {
      pending.current = null;
      try {
        const data: Stored = { session, prefs, activeId, family, favorites, reminders, doseLogs, uploads, shares, healthLogs, readIds, viewedReports, seenMessages, ratings, dismissed };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ day: TODAY, data }));
      } catch {
        // storage unavailable: keep working in memory
      }
    };
    pending.current = write;
    const h = window.setTimeout(write, 400);
    return () => window.clearTimeout(h);
  }, [session, prefs, activeId, family, favorites, reminders, doseLogs, uploads, shares, healthLogs, readIds, viewedReports, seenMessages, ratings, dismissed]);
  useEffect(() => {
    const flush = () => pending.current?.();
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);

  const resetApp = useCallback(() => {
    pending.current = null;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    cache = null;
    const seedRem = remindersFrom(consultations, [ACCOUNT_PATIENT_ID, 'pat-fam-2'], DEFAULT_MEALS);
    setSession({ signedIn: true, onboarded: true, locked: false });
    setPrefsState(DEFAULT_PREFS);
    setActiveIdState(ACCOUNT_PATIENT_ID);
    setFamily(SEED_FAMILY);
    setFavorites(['doc-1']);
    setReminders(seedRem);
    setDoseLogs(seedDoseLogs(seedRem));
    setUploads(seedUploads());
    setShares(seedShares());
    setHealthLogs(seedHealthLogs());
    setReadIds([]);
    setViewedReports(['rpt-1']);
    setSeenMessages({});
    setRatings({});
    setDismissed([]);
    setDraft(null);
    setHold(null);
    setOffline(false);
    setDemoOpenCheckIn(false);
  }, [consultations]);

  useEffect(() => {
    window.addEventListener('caredesk:reset', resetApp);
    return () => window.removeEventListener('caredesk:reset', resetApp);
  }, [resetApp]);

  const t = useCallback((key: StringKey) => translate(prefs.lang, key), [prefs.lang]);
  const setPrefs = useCallback((patch: Partial<PaPrefs>) => setPrefsState((p) => ({ ...p, ...patch })), []);

  /* ---------------- people ---------------- */
  const me = useMemo(() => patients.find((p) => p.id === ACCOUNT_PATIENT_ID) ?? patients[0], [patients]);
  const profiles = useMemo<Profile[]>(() => {
    const list: Profile[] = [{ patient: me, kind: 'self', relationship: 'You', color: PROFILE_COLORS[0] }];
    family
      .filter((l) => l.status === 'active' && l.memberId)
      .forEach((l, i) => {
        const p = patients.find((x) => x.id === l.memberId);
        if (p) list.push({ patient: p, kind: l.kind, relationship: l.relationship, link: l, color: PROFILE_COLORS[(i + 1) % PROFILE_COLORS.length] });
      });
    return list;
  }, [family, me, patients]);
  const active = profiles.find((p) => p.patient.id === activeId) ?? profiles[0];
  const profileIds = useMemo(() => profiles.map((p) => p.patient.id), [profiles]);
  const setActiveId = useCallback((id: string) => setActiveIdState(id), []);
  const profileOf = useCallback((patientId: string) => profiles.find((p) => p.patient.id === patientId), [profiles]);

  const addDependent: PatientAppValue['addDependent'] = useCallback(
    (input) => {
      const dep = patientApp.addDependent({ guardianId: me.id, fullName: input.fullName, dob: input.dob, sex: input.sex, allergies: input.allergies, chronicConditions: input.chronicConditions, bloodGroup: input.bloodGroup });
      const age = Math.floor(diffDaysISO(TODAY, input.dob) / 365.25);
      setFamily((prev) => [
        ...prev,
        { id: uid('fam'), memberId: dep.id, relationship: input.relationship, kind: age < 18 ? 'minor' : 'adult', status: 'active', permissions: { book: true, viewRecords: true, reminders: true, messages: true }, approvedAt: TODAY, privateCategories: [] },
      ]);
      return dep;
    },
    [me.id, patientApp]
  );
  const inviteAdult: PatientAppValue['inviteAdult'] = useCallback((input) => {
    setFamily((prev) => [...prev, { id: uid('fam'), memberId: '', relationship: input.relationship, kind: 'adult', status: 'pending', permissions: input.permissions, invitedName: input.name, invitedPhone: input.phone, privateCategories: [] }]);
  }, []);
  const approveInvite = useCallback(
    (linkId: string) => {
      const link = family.find((l) => l.id === linkId);
      if (!link) return;
      // The invited adult accepts on their phone: they become a linked patient record.
      const rel = link.relationship.toLowerCase();
      const sex = /wife|mother|daughter|sister|grandmother|aunt/.test(rel) ? 'Female' : /husband|father|son|brother|grandfather|uncle/.test(rel) ? 'Male' : 'Other';
      // Demo: the invitee's own year of birth would come from their sign-up; estimate by relationship here.
      const ageGuess = /grand/.test(rel) ? 78 : /mother|father/.test(rel) ? 62 : /son|daughter/.test(rel) ? 20 : 33;
      const dep = patientApp.addDependent({ guardianId: me.id, fullName: link.invitedName ?? 'Family member', dob: `${Number(TODAY.slice(0, 4)) - ageGuess}-05-12`, sex, allergies: [], chronicConditions: [] });
      setFamily((prev) => prev.map((l) => (l.id === linkId ? { ...l, memberId: dep.id, status: 'active', approvedAt: TODAY } : l)));
    },
    [family, me.id, patientApp]
  );
  const updateFamilyLink = useCallback((linkId: string, patch: Partial<FamilyLink>) => setFamily((prev) => prev.map((l) => (l.id === linkId ? { ...l, ...patch } : l))), []);
  const revokeFamily = useCallback(
    (linkId: string) => {
      const link = family.find((l) => l.id === linkId);
      setFamily((prev) => prev.map((l) => (l.id === linkId ? { ...l, status: 'revoked' } : l)));
      if (link?.memberId === activeId) setActiveIdState(ACCOUNT_PATIENT_ID);
    },
    [activeId, family]
  );
  const familyAccessLog = useMemo(
    () => [
      { at: `${TODAY} 08:05`, who: 'You', what: 'Viewed Ramesh Patel’s prescriptions' },
      { at: `${addDaysISO(TODAY, -2)} 21:14`, who: 'You', what: 'Booked a visit for Anaya Patel' },
      { at: `${addDaysISO(TODAY, -9)} 12:02`, who: 'You', what: 'Viewed Ramesh Patel’s visit summary' },
    ],
    []
  );

  /* ---------------- doctors ---------------- */
  const doctors = useMemo(() => allDoctors.filter((d) => d.onboardingStatus === 'active'), [allDoctors]);
  const doctorById = useCallback((id: string) => allDoctors.find((d) => d.id === id), [allDoctors]);
  const specialties = useMemo(() => {
    const base = ['General physician', 'Pediatrics', 'Cardiology', 'Dermatology', 'Orthopedics', 'Gynecology', 'ENT'];
    const own = doctors.map((d) => d.specialty);
    return Array.from(new Set([...own, ...base]));
  }, [doctors]);
  const toggleFavorite = useCallback((id: string) => setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id])), []);

  const doctorOnLeave = useCallback(
    (doctorId: string, date = TODAY) => {
      const d = allDoctors.find((x) => x.id === doctorId);
      if (!d) return { onLeave: false };
      const leave = d.exceptions.filter((e) => e.type === 'leave' && e.date >= date).sort((a, b) => a.date.localeCompare(b.date));
      const today = leave.find((e) => e.date === date);
      if (!today) return { onLeave: false };
      let until = today.date;
      while (leave.some((e) => e.date === addDaysISO(until, 1))) until = addDaysISO(until, 1);
      return { onLeave: true, until: addDaysISO(until, 1), reason: today.reason };
    },
    [allDoctors]
  );

  const durationFor = useCallback((type?: Appointment['type'], doctor?: Doctor) => appointmentTypes.find((t) => t.name === type)?.durationMin ?? doctor?.slotMinutes ?? 20, [appointmentTypes]);

  const freeSlots = useCallback(
    (doctorId: string, date: string, type: Appointment['type'] = 'Consultation', excludeAppointmentId?: string): FreeSlot[] => {
      const d = allDoctors.find((x) => x.id === doctorId);
      if (!d) return [];
      const { slots } = getDoctorSlots(d, date, { appointments, holidays, durationMin: durationFor(type, d), excludeAppointmentId });
      return slots
        .filter((s) => s.status === 'free' && minutesUntil(date, s.time) >= settings.minBookingNoticeMin)
        .map((s) => ({ time: s.time, part: timeToMinutes(s.time) < 720 ? 'Morning' : timeToMinutes(s.time) < 1020 ? 'Afternoon' : 'Evening' }));
    },
    [allDoctors, appointments, durationFor, holidays, settings.minBookingNoticeMin]
  );
  const dayHasSlots = useCallback((doctorId: string, date: string) => freeSlots(doctorId, date).length > 0, [freeSlots]);
  const nextAvailable = useCallback(
    (doctorId: string, from = TODAY) => {
      const d = allDoctors.find((x) => x.id === doctorId);
      if (!d || !d.acceptsOnlineBooking) return null;
      for (let i = 0; i < 21; i++) {
        const date = addDaysISO(from, i);
        const s = freeSlots(doctorId, date)[0];
        if (s) return { date, time: s.time };
      }
      return findFirstFreeSlot(d, from, { appointments, holidays, days: 0 });
    },
    [allDoctors, appointments, freeSlots, holidays]
  );
  const earliestAnyDoctor = useCallback(
    (from = TODAY, patientId = activeId) => {
      const child = profiles.find((p) => p.patient.id === patientId)?.kind === 'minor';
      const atLimit = (doctorId: string) =>
        appointments.filter((a) => a.patientId === patientId && a.doctorId === doctorId && a.date >= TODAY && ['scheduled', 'confirmed'].includes(a.status)).length >= MAX_ACTIVE_PER_DOCTOR;
      let best: { doctor: Doctor; date: string; time: string } | null = null;
      for (const d of doctors.filter((x) => x.acceptsOnlineBooking && (child || x.specialty !== 'Pediatrics') && !atLimit(x.id))) {
        const n = nextAvailable(d.id, from);
        if (n && (!best || n.date < best.date || (n.date === best.date && n.time < best.time))) best = { doctor: d, ...n };
      }
      return best;
    },
    [activeId, appointments, doctors, nextAvailable, profiles]
  );

  /* ---------------- appointments ---------------- */
  const appointmentsFor = useCallback(
    (patientId: string) =>
      appointments
        .filter((a) => a.patientId === patientId && a.status !== 'rescheduled')
        .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)),
    [appointments]
  );
  const isUpcoming = useCallback((a: Appointment) => {
    if (['completed', 'cancelled', 'no_show', 'rescheduled'].includes(a.status)) return false;
    if (a.date > TODAY) return true;
    if (a.date < TODAY) return false;
    return ['waiting', 'checked_in', 'in_consultation'].includes(a.status) || minutesUntil(a.date, a.startTime) > -(CHECKIN_GRACE_MIN + 45);
  }, []);
  const mine = useMemo(() => appointmentsFor(active.patient.id), [active.patient.id, appointmentsFor]);
  const upcoming = useMemo(() => mine.filter(isUpcoming), [isUpcoming, mine]);
  const past = useMemo(() => mine.filter((a) => !isUpcoming(a)).reverse(), [isUpcoming, mine]);
  const familyUpcoming = useMemo(
    () => appointments.filter((a) => profileIds.includes(a.patientId) && isUpcoming(a)).sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)),
    [appointments, isUpcoming, profileIds]
  );
  const nextAppointment = upcoming[0] ?? null;
  const appointmentById = useCallback((id: string) => appointments.find((a) => a.id === id), [appointments]);

  const checkInWindow = useCallback(
    (apt: Appointment) => {
      if (apt.status === 'waiting' || apt.status === 'checked_in' || apt.status === 'in_consultation') return { open: false, reason: 'Already checked in' };
      if (!['scheduled', 'confirmed'].includes(apt.status)) return { open: false, reason: 'Check-in is closed' };
      if (apt.date !== TODAY) return { open: false, reason: 'Check-in opens on the day of your visit' };
      const until = hydrated ? minutesUntil(apt.date, apt.startTime) : 999;
      const opens = timeToMinutes(apt.startTime) - CHECKIN_OPENS_MIN;
      const opensAt = `${String(Math.floor(Math.max(0, opens) / 60)).padStart(2, '0')}:${String(Math.max(0, opens) % 60).padStart(2, '0')}`;
      if (demoOpenCheckIn) return { open: true, opensAt };
      if (until > CHECKIN_OPENS_MIN) return { open: false, opensAt, reason: 'Check-in opens 1 hour before your visit' };
      if (until < -CHECKIN_GRACE_MIN) return { open: false, reason: 'Check-in has closed. Please talk to the front desk.' };
      return { open: true, opensAt };
    },
    [demoOpenCheckIn, hydrated]
  );

  const queueInfo = useCallback(
    (appointmentId: string): QueueInfo | null => {
      const entry = queue.find((q) => q.appointmentId === appointmentId);
      const appointment = appointments.find((a) => a.id === appointmentId);
      if (!entry || !appointment) return null;
      const doctor = allDoctors.find((d) => d.id === entry.doctorId);
      const waiting = queue
        .map((q, i) => ({ q, i }))
        .filter(({ q }) => q.doctorId === entry.doctorId && q.state === 'waiting')
        .sort((a, b) => (a.q.position ?? a.i + 1000) - (b.q.position ?? b.i + 1000) || a.i - b.i)
        .map(({ q }) => q);
      const idx = waiting.findIndex((q) => q.id === entry.id);
      const ahead = Math.max(0, idx);
      const busy = queue.some((q) => q.doctorId === entry.doctorId && q.state === 'in_consultation' && q.id !== entry.id);
      const avg = doctor?.avgConsultMinutes ?? 15;
      const delayMin = doctor?.delayMinutes ?? 0;
      const estimateMin = entry.state === 'waiting' ? ahead * avg + (busy ? Math.ceil(avg / 2) : 0) + delayMin : 0;
      const state: QueueInfo['state'] = entry.state === 'in_consultation' ? 'in_consultation' : entry.state === 'done' ? 'done' : entry.calledAt ? 'called' : 'waiting';
      return { entry, appointment, doctor, ahead, estimateMin, delayMin, delayReason: doctor?.delayReason, state, room: entry.room, away: Boolean(entry.away) };
    },
    [allDoctors, appointments, queue]
  );
  const activeQueue = useMemo(() => {
    // A visit the patient has just checked in to (still waiting) takes priority over one already in the room,
    // so the live queue follows the newest check-in.
    const live = upcoming.filter((a) => a.date === TODAY && ['waiting', 'checked_in', 'in_consultation'].includes(a.status));
    const today = live.filter((a) => a.status !== 'in_consultation').at(-1) ?? live.at(-1);
    return today ? queueInfo(today.id) : null;
  }, [queueInfo, upcoming]);

  const duplicateFor = useCallback(
    (patientId: string, doctorId: string, date: string) => appointments.find((a) => a.patientId === patientId && a.doctorId === doctorId && a.date === date && isActiveAppointment(a)),
    [appointments]
  );
  const activeBookingsWith = useCallback(
    (patientId: string, doctorId: string) => appointments.filter((a) => a.patientId === patientId && a.doctorId === doctorId && a.date >= TODAY && ['scheduled', 'confirmed'].includes(a.status)).length,
    [appointments]
  );
  const lateChange = useCallback((apt: Appointment) => hydrated && minutesUntil(apt.date, apt.startTime) < settings.cancellationCutoffMin, [hydrated, settings.cancellationCutoffMin]);

  /* ---------------- booking ---------------- */
  const startDraft = useCallback(
    (patch?: Partial<BookingDraft>) => setDraft({ patientId: activeId, type: 'Consultation', reason: '', reasonChips: [], symptoms: '', needs: [], attachments: [], ...patch }),
    [activeId]
  );
  const updateDraft = useCallback((patch: Partial<BookingDraft>) => setDraft((d) => (d ? { ...d, ...patch } : { patientId: activeId, type: 'Consultation', reason: '', reasonChips: [], symptoms: '', needs: [], attachments: [], ...patch })), [activeId]);
  const clearDraft = useCallback(() => {
    setDraft(null);
    setHold(null);
  }, []);
  const holdSlot = useCallback(
    (doctorId: string, date: string, time: string) => {
      if (!freeSlots(doctorId, date, draft?.type, draft?.rescheduleOf).some((s) => s.time === time)) return false;
      setHold({ doctorId, date, time, expiresAt: Date.now() + SLOT_HOLD_MS, extended: false });
      return true;
    },
    [draft?.rescheduleOf, draft?.type, freeSlots]
  );
  const extendHold = useCallback(() => {
    if (!hold || hold.extended) return false;
    setHold({ ...hold, expiresAt: Date.now() + SLOT_HOLD_MS, extended: true });
    return true;
  }, [hold]);
  const releaseHold = useCallback(() => setHold(null), []);

  const by = me.fullName;
  const book: PatientAppValue['book'] = useCallback((input) => {
    const r = patientApp.book({ ...input, bookedBy: by });
    if (r.ok) setHold(null);
    return r;
  }, [by, patientApp]);
  const reschedule: PatientAppValue['reschedule'] = useCallback((id, next) => patientApp.reschedule(id, next, by), [by, patientApp]);
  const cancel: PatientAppValue['cancel'] = useCallback((id, reason) => patientApp.cancel(id, reason, by), [by, patientApp]);
  const checkIn: PatientAppValue['checkIn'] = useCallback((id, method, answers) => patientApp.checkIn(id, method, by, answers), [by, patientApp]);
  const setAway = useCallback((id: string, away: boolean) => patientApp.setAway(id, away, by), [by, patientApp]);
  const joinWaitlist = useCallback((doctorId: string, from: string, to: string, note?: string) => patientApp.joinWaitlist({ patientId: activeId, doctorId, from, to, note }), [activeId, patientApp]);
  const rateVisit = useCallback(
    (appointmentId: string, rating: number, tags: string[], comment: string) => {
      setRatings((r) => ({ ...r, [appointmentId]: { rating, tags, comment } }));
      patientApp.rate(appointmentId, rating, tags, comment, by);
    },
    [by, patientApp]
  );

  /* ---------------- records ---------------- */
  const recordSharingAllowed = useCallback(
    (patientId: string) => {
      const p = patients.find((x) => x.id === patientId);
      const c = p?.consents.find((x) => x.type === 'record_sharing');
      return c ? c.granted : true;
    },
    [patients]
  );
  const visitsFor = useCallback(
    (patientId: string): Visit[] =>
      consultations
        .filter((c) => c.patientId === patientId && c.status === 'finalized')
        .map((c) => {
          const appointment = appointments.find((a) => a.id === c.appointmentId);
          const date = c.finalizedDate ?? appointment?.date ?? TODAY;
          return { id: c.id, consultation: c, appointment, doctor: allDoctors.find((d) => d.id === c.doctorId), date, followUpDate: c.followUpDays ? addDaysISO(date, c.followUpDays) : undefined };
        })
        .sort((a, b) => b.date.localeCompare(a.date)),
    [allDoctors, appointments, consultations]
  );
  const visits = useMemo(() => (recordSharingAllowed(active.patient.id) ? visitsFor(active.patient.id) : []), [active.patient.id, recordSharingAllowed, visitsFor]);
  const visitByAppointment = useCallback((appointmentId: string) => {
    const c = consultations.find((x) => x.appointmentId === appointmentId && x.status === 'finalized');
    return c ? visitsFor(c.patientId).find((v) => v.id === c.id) : undefined;
  }, [consultations, visitsFor]);
  const prescriptions = useMemo<Prescription[]>(
    () =>
      visits
        .filter((v) => v.consultation.prescription.length)
        .map((v) => {
          const longest = Math.max(1, ...v.consultation.prescription.map((i) => i.durationDays || 1));
          const endDate = addDaysISO(v.date, longest - 1);
          return { id: v.id, consultation: v.consultation, appointment: v.appointment, doctor: v.doctor, patientId: v.consultation.patientId, date: v.date, items: v.consultation.prescription, endDate, active: endDate >= TODAY };
        }),
    [visits]
  );
  const prescriptionById = useCallback(
    (id: string) => {
      const own = prescriptions.find((p) => p.id === id);
      if (own) return own;
      const c = consultations.find((x) => x.id === id && x.status === 'finalized');
      if (!c) return undefined;
      const v = visitsFor(c.patientId).find((x) => x.id === id);
      if (!v) return undefined;
      const longest = Math.max(1, ...c.prescription.map((i) => i.durationDays || 1));
      const endDate = addDaysISO(v.date, longest - 1);
      return { id, consultation: c, appointment: v.appointment, doctor: v.doctor, patientId: c.patientId, date: v.date, items: c.prescription, endDate, active: endDate >= TODAY };
    },
    [consultations, prescriptions, visitsFor]
  );
  const reports = useMemo(
    () => allReports.filter((r) => r.patientId === active.patient.id && r.visibleToPatient).sort((a, b) => b.reportDate.localeCompare(a.reportDate)),
    [active.patient.id, allReports]
  );
  const reportById = useCallback((id: string) => allReports.find((r) => r.id === id && r.visibleToPatient), [allReports]);
  const isNewReport = useCallback((id: string) => !viewedReports.includes(id), [viewedReports]);
  const markReportViewed = useCallback((id: string) => setViewedReports((v) => (v.includes(id) ? v : [...v, id])), []);
  const pendingTests = useMemo(
    () =>
      testOrders.filter((o) => {
        if (o.patientId !== active.patient.id) return false;
        if (o.status === 'ordered') return true;
        const r = allReports.find((x) => x.id === o.reportId);
        return !r || !r.visibleToPatient;
      }),
    [active.patient.id, allReports, testOrders]
  );

  const addUpload: PatientAppValue['addUpload'] = useCallback(
    (u) => {
      const up: PatientUpload = { ...u, id: uid('up'), patientId: u.patientId ?? activeId, uploadedAt: TODAY };
      setUploads((prev) => [up, ...prev]);
      return up;
    },
    [activeId]
  );
  const updateUpload = useCallback((id: string, patch: Partial<PatientUpload>) => setUploads((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u))), []);
  const deleteUpload = useCallback((id: string) => setUploads((prev) => prev.filter((u) => u.id !== id)), []);
  const createShare: PatientAppValue['createShare'] = useCallback(
    (items, recipient, recipientLabel, expiry) => {
      const s: RecordShare = {
        id: uid('sh'), patientId: activeId, items, recipient, recipientLabel, createdAt: TODAY,
        expiresOn: addDaysISO(TODAY, expiry === '24 hours' ? 1 : 7), expiryLabel: expiry, revoked: false,
        token: Math.random().toString(36).slice(2, 8), accessLog: [],
      };
      setShares((prev) => [s, ...prev]);
      return s;
    },
    [activeId]
  );
  const revokeShare = useCallback((id: string) => setShares((prev) => prev.map((s) => (s.id === id ? { ...s, revoked: true } : s))), []);
  const addHealthLog: PatientAppValue['addHealthLog'] = useCallback(
    (l) => setHealthLogs((prev) => [...prev, { ...l, id: uid('hl'), patientId: activeId, date: l.date ?? TODAY, time: l.time ?? (hydrated ? nowHHMM() : '09:41') }]),
    [activeId, hydrated]
  );

  /* ---------------- medicines ---------------- */
  const remindersFor = useCallback((patientId: string) => reminders.filter((r) => r.patientId === patientId && r.status !== 'ended'), [reminders]);
  const createReminders = useCallback(
    (prescriptionId: string, times: Record<string, string[]>) => {
      const p = prescriptionById(prescriptionId);
      if (!p) return 0;
      const created: MedReminder[] = p.items
        .filter((i) => times[i.id]?.length)
        .map((item) => ({
          id: `rem-${item.id}`,
          patientId: p.patientId,
          consultationId: p.id,
          itemId: item.id,
          name: item.name,
          strength: item.strength,
          instruction: plainInstruction(item),
          times: [...times[item.id]].sort(),
          startDate: p.date > TODAY ? p.date : TODAY,
          endDate: addDaysISO(p.date, Math.max(1, item.durationDays) - 1),
          status: 'active',
          notifyCaregiver: p.patientId !== ACCOUNT_PATIENT_ID,
        }));
      setReminders((prev) => [...prev.filter((r) => !created.some((c) => c.id === r.id)), ...created]);
      return created.length;
    },
    [prescriptionById]
  );
  const updateReminder = useCallback((id: string, patch: Partial<MedReminder>) => setReminders((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r))), []);
  const logDose = useCallback((reminderId: string, date: string, time: string, action: DoseAction) => {
    setDoseLogs((prev) => [...prev.filter((l) => !(l.reminderId === reminderId && l.date === date && l.time === time)), { id: uid('dl'), reminderId, date, time, action, at: `${date} ${hydrated ? nowHHMM() : time}` }]);
  }, [hydrated]);
  const doseSlots = useCallback(
    (date = TODAY, patientId = activeId): DoseSlot[] => {
      const nowMin = hydrated ? timeToMinutes(nowHHMM()) : timeToMinutes('09:41');
      return reminders
        .filter((r) => r.patientId === patientId && r.status === 'active' && r.startDate <= date && r.endDate >= date)
        .flatMap((r) =>
          r.times.map((time) => {
            const log = doseLogs.find((l) => l.reminderId === r.id && l.date === date && l.time === time);
            let status: DoseSlot['status'];
            if (log) status = log.action;
            else if (date < TODAY) status = 'missed';
            else if (date > TODAY) status = 'upcoming';
            else {
              const diff = timeToMinutes(time) - nowMin;
              status = diff <= 0 && diff > -180 ? 'due' : diff <= -180 ? 'missed' : 'upcoming';
            }
            return { reminder: r, date, time, status };
          })
        )
        .sort((a, b) => a.time.localeCompare(b.time));
    },
    [activeId, doseLogs, hydrated, reminders]
  );
  const nextDose = useMemo(() => {
    const today = doseSlots(TODAY, activeId);
    return today.find((s) => s.status === 'due' || s.status === 'snoozed') ?? today.find((s) => s.status === 'upcoming') ?? null;
  }, [activeId, doseSlots]);
  const adherence = useCallback(
    (patientId: string, days = 7) =>
      Array.from({ length: days }, (_, i) => {
        const date = addDaysISO(TODAY, -(days - 1 - i));
        const slots = doseSlots(date, patientId).filter((s) => s.status !== 'upcoming' && s.status !== 'due');
        return { date, taken: slots.filter((s) => s.status === 'taken').length, missed: slots.filter((s) => s.status === 'missed').length, skipped: slots.filter((s) => s.status === 'skipped').length, total: doseSlots(date, patientId).length };
      }),
    [doseSlots]
  );

  /* ---------------- messages ---------------- */
  const conversations = useMemo(
    () =>
      allConversations
        .filter((c) => c.patientId === active.patient.id)
        .map((c) => ({ ...c, messages: c.messages.filter((m) => !m.internal) }))
        .filter((c) => c.messages.length)
        .sort((a, b) => {
          const la = a.messages[a.messages.length - 1];
          const lb = b.messages[b.messages.length - 1];
          return `${lb.date} ${lb.at}`.localeCompare(`${la.date} ${la.at}`);
        }),
    [active.patient.id, allConversations]
  );
  const conversationById = useCallback((id: string) => conversations.find((c) => c.id === id) ?? allConversations.filter((c) => c.id === id).map((c) => ({ ...c, messages: c.messages.filter((m) => !m.internal) }))[0], [allConversations, conversations]);
  const unreadConversation = useCallback(
    (c: Conversation) => {
      const staffCount = c.messages.filter((m) => m.sender === 'staff' && !m.internal).length;
      return staffCount > (seenMessages[c.id] ?? 0) && c.messages[c.messages.length - 1]?.sender === 'staff';
    },
    [seenMessages]
  );
  const unreadMessages = conversations.filter(unreadConversation).length;
  const markConversationSeen = useCallback(
    (id: string) => {
      const c = allConversations.find((x) => x.id === id);
      if (!c) return;
      const n = c.messages.filter((m) => m.sender === 'staff' && !m.internal).length;
      setSeenMessages((s) => (s[id] === n ? s : { ...s, [id]: n }));
    },
    [allConversations]
  );
  const sendMessage: PatientAppValue['sendMessage'] = useCallback((input) => patientApp.message({ ...input, patientId: activeId, by }), [activeId, by, patientApp]);
  const clinicOpenNow = useMemo(() => {
    if (!hydrated) return true;
    const d = new Date().getDay();
    const m = timeToMinutes(now);
    return settings.workingDays.includes(d) && m >= timeToMinutes(settings.openTime) && m < timeToMinutes(settings.closeTime);
  }, [hydrated, now, settings.closeTime, settings.openTime, settings.workingDays]);
  const requestRefill = useCallback(
    (prescriptionId: string) => {
      const p = prescriptionById(prescriptionId);
      if (!p) return null;
      return patientApp.requestRefill({ patientId: p.patientId, medicines: p.items.map((i) => i.name), doctorName: p.consultation.doctorName, by });
    },
    [by, patientApp, prescriptionById]
  );

  /* ---------------- notifications (derived) ---------------- */
  const notifications = useMemo<PaNotification[]>(() => {
    const out: PaNotification[] = [];
    const split = (at: string) => {
      const [date, time] = at.split(' ');
      return { date: date ?? TODAY, time: time ?? '09:00' };
    };
    for (const a of appointments) {
      if (!profileIds.includes(a.patientId)) continue;
      const who = a.patientId === me.id ? '' : ` for ${a.patientName.split(' ')[0]}`;
      for (const e of a.events ?? []) {
        const at = split(e.at);
        if (at.date < addDaysISO(TODAY, -14)) continue;
        if (e.label.startsWith('Booked via patient app')) {
          out.push({ id: `n-${a.id}-booked`, kind: 'appointment', title: `Booking confirmed${who}`, body: `${a.doctorName} · ${dateTimeLabel(a.date, a.startTime)}. Token ${a.tokenNo}.`, ...at, route: { name: 'appointment', params: { id: a.id } }, read: false, patientId: a.patientId });
        } else if (e.label.startsWith('Cancelled by clinic') || (e.label.startsWith('Cancelled —') && !a.cancelledReason?.startsWith('Patient'))) {
          out.push({ id: `n-${a.id}-ccancel`, kind: 'appointment', title: 'Your visit was cancelled by the clinic', body: `${a.doctorName}, ${dateTimeLabel(a.date, a.startTime)}. We’re sorry — tap to pick a new time.`, ...at, route: { name: 'appointment', params: { id: a.id } }, read: false, critical: true, patientId: a.patientId });
        } else if (e.label.startsWith('Rescheduled from') ) {
          out.push({ id: `n-${a.id}-cmove-${at.time}`, kind: 'appointment', title: 'The clinic moved your visit', body: `New time: ${dateTimeLabel(a.date, a.startTime)} with ${a.doctorName}.`, ...at, route: { name: 'appointment', params: { id: a.id } }, read: false, critical: true, patientId: a.patientId });
        } else if (e.label.startsWith('Called to')) {
          out.push({ id: `n-${a.id}-called`, kind: 'queue', title: 'It’s your turn', body: `Please go to ${e.label.replace('Called to ', '')}.`, ...at, route: { name: 'queue', params: { id: a.id } }, read: false, patientId: a.patientId });
        } else if (e.label.startsWith('Visit completed')) {
          out.push({ id: `n-${a.id}-summary`, kind: 'report', title: 'Your visit summary is ready', body: `From ${a.doctorName}. Your prescription is in Records.`, ...at, route: { name: 'visit', params: { id: a.id } }, read: false, patientId: a.patientId });
        }
      }
    }
    const delayed = allDoctors.filter((d) => d.delayMinutes > 0);
    for (const d of delayed) {
      const apt = appointments.find((a) => a.doctorId === d.id && a.date === TODAY && profileIds.includes(a.patientId) && ['scheduled', 'confirmed', 'waiting', 'checked_in'].includes(a.status));
      if (apt) out.push({ id: `n-delay-${d.id}-${d.delayMinutes}`, kind: 'queue', title: `${d.name} is running about ${d.delayMinutes} min late`, body: 'We’ll let you know when it’s your turn. Your place in the queue is kept.', date: TODAY, time: hydrated ? now : '09:41', route: { name: 'queue', params: { id: apt.id } }, read: false, critical: true, patientId: apt.patientId });
    }
    for (const r of allReports) {
      if (!profileIds.includes(r.patientId) || !r.visibleToPatient) continue;
      out.push({ id: `n-rpt-${r.id}`, kind: 'report', title: 'A new report is available', body: 'Open the app to view it securely.', date: r.uploadedAt, time: '12:00', route: { name: 'report', params: { id: r.id } }, read: viewedReports.includes(r.id), patientId: r.patientId });
    }
    for (const c of allConversations) {
      if (!profileIds.includes(c.patientId)) continue;
      const last = [...c.messages].reverse().find((m) => m.sender === 'staff' && !m.internal);
      if (last && c.messages[c.messages.length - 1]?.sender === 'staff') {
        out.push({ id: `n-msg-${c.id}-${last.id}`, kind: 'message', title: 'New reply from the clinic', body: c.subject, date: last.date, time: last.at, route: { name: 'thread', params: { id: c.id } }, read: !unreadConversation(c), patientId: c.patientId });
      }
    }
    const holiday = holidays.filter((h) => h.date >= TODAY).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (holiday) out.push({ id: `n-hol-${holiday.id}`, kind: 'announcement', title: `Clinic closed on ${holiday.date}`, body: `${holiday.name}. Plan your visit around it.`, date: addDaysISO(TODAY, -1), time: '10:00', route: { name: 'clinic' }, read: false, patientId: me.id });
    const pendingInvite = family.find((l) => l.status === 'pending');
    if (pendingInvite) out.push({ id: `n-fam-${pendingInvite.id}`, kind: 'family', title: 'Invitation sent', body: `${pendingInvite.invitedName} hasn’t accepted yet.`, date: addDaysISO(TODAY, -1), time: '19:30', route: { name: 'family' }, read: false, patientId: me.id });
    return out
      .filter((n) => !dismissed.includes(n.id))
      .map((n) => ({ ...n, read: n.read || readIds.includes(n.id) }))
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  }, [allConversations, allDoctors, allReports, appointments, dismissed, family, holidays, hydrated, me.id, now, profileIds, readIds, unreadConversation, viewedReports]);
  const unreadNotifications = notifications.filter((n) => !n.read).length;
  const markNotificationRead = useCallback((id: string) => setReadIds((r) => (r.includes(id) ? r : [...r, id])), []);
  const markAllNotificationsRead = useCallback(() => setReadIds((r) => Array.from(new Set([...r, ...notifications.map((n) => n.id)]))), [notifications]);
  const dismissNotification = useCallback((id: string) => setDismissed((d) => [...d, id]), []);

  /* ---------------- session & account ---------------- */
  const signIn = useCallback(() => setSession({ signedIn: true, onboarded: true, locked: false }), []);
  const signOut = useCallback((clearCache?: boolean) => {
    setSession({ signedIn: false, onboarded: true, locked: false });
    if (clearCache) setViewedReports([]);
  }, []);
  const finishOnboarding = useCallback(() => setSession({ signedIn: true, onboarded: true, locked: false }), []);
  const restartOnboarding = useCallback(() => setSession({ signedIn: false, onboarded: false, locked: false }), []);
  const lock = useCallback(() => setSession((s) => ({ ...s, locked: true })), []);
  const unlock = useCallback(() => setSession((s) => ({ ...s, locked: false })), []);
  const syncNow = useCallback(() => {
    if (!offline) setLastSynced(nowHHMM());
  }, [offline]);
  const updateProfile = useCallback((patientId: string, patch: Parameters<PatientAppActions['updateProfile']>[1]) => patientApp.updateProfile(patientId, patch, by), [by, patientApp]);
  const setConsent = useCallback((patientId: string, type: Parameters<PatientAppActions['setConsent']>[1], granted: boolean) => patientApp.setConsent(patientId, type, granted, by), [by, patientApp]);
  const exportData = useCallback(() => {
    const files = visitsFor(me.id).length + allReports.filter((r) => r.patientId === me.id && r.visibleToPatient).length + uploads.filter((u) => u.patientId === me.id).length + 1;
    return { files, sizeKb: files * 180 + 40 };
  }, [allReports, me.id, uploads, visitsFor]);
  const deleteAccount = useCallback(() => {
    setUploads((u) => u.filter((x) => x.patientId !== me.id));
    setHealthLogs((h) => h.filter((x) => x.patientId !== me.id));
    setSession({ signedIn: false, onboarded: false, locked: false });
  }, [me.id]);

  const recentDoctors = useMemo(() => {
    const ids = Array.from(new Set(past.filter((a) => a.status === 'completed').map((a) => a.doctorId)));
    return ids.map((id) => allDoctors.find((d) => d.id === id)).filter((d): d is Doctor => Boolean(d));
  }, [allDoctors, past]);

  const value: PatientAppValue = {
    hydrated, now, t,
    session, signIn, signOut, finishOnboarding, restartOnboarding, lock, unlock, prefs, setPrefs, offline, setOffline, lastSynced, syncNow,
    me, profiles, activeId: active.patient.id, active, setActiveId, profileOf, family, addDependent, inviteAdult, approveInvite, updateFamilyLink, revokeFamily, familyAccessLog,
    clinic: settings, holidays, doctors, doctorById, specialties, favorites, toggleFavorite, recentDoctors, doctorOnLeave, nextAvailable, freeSlots, dayHasSlots, earliestAnyDoctor,
    appointmentsFor, upcoming, past, familyUpcoming, nextAppointment, appointmentById, checkInWindow, queueInfo, activeQueue, demoOpenCheckIn, setDemoOpenCheckIn, duplicateFor, activeBookingsWith, lateChange,
    draft, startDraft, updateDraft, clearDraft, hold, holdSlot, extendHold, releaseHold, book, reschedule, cancel, checkIn, setAway, joinWaitlist, ratings, rateVisit,
    visitsFor, visits, visitByAppointment, prescriptions, prescriptionById, reports, reportById, isNewReport, markReportViewed, pendingTests, recordSharingAllowed,
    uploads, addUpload, updateUpload, deleteUpload, shares, createShare, revokeShare, healthLogs, addHealthLog,
    reminders, remindersFor, createReminders, updateReminder, doseSlots, nextDose, logDose, doseLogs, adherence,
    conversations, conversationById, unreadConversation, unreadMessages, sendMessage, markConversationSeen, clinicOpenNow, requestRefill,
    notifications, unreadNotifications, markNotificationRead, markAllNotificationsRead, dismissNotification,
    updateProfile, setConsent, exportData, deleteAccount, resetApp,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
