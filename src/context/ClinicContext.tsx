'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  Appointment,
  AppointmentStatus,
  AppointmentTypeConfig,
  AuditLogEntry,
  Broadcast,
  ChatMessage,
  PrescriptionItem,
  ClinicHoliday,
  ClinicNotification,
  ClinicReport,
  ClinicSettings,
  ConsentType,
  ConsultationRecord,
  Conversation,
  Doctor,
  DoctorException,
  LeaveType,
  Medicine,
  MessageTemplate,
  NotificationTemplate,
  Patient,
  PatientMessage,
  PatientVitals,
  PendingReport,
  PriorityLevel,
  QueueEntry,
  StaffMember,
  StaffUser,
  TestOrder,
  ToastItem,
  UserPreferences,
  UserRole,
  WaitlistEntry,
} from '@/types/clinic';
import { INITIAL_AUDIT_LOGS, INITIAL_NOTIFICATIONS, INITIAL_QUEUE } from '@/lib/mock-data';
import {
  DEFAULT_PREFERENCES,
  INITIAL_APPOINTMENT_TYPES,
  INITIAL_APPOINTMENTS,
  FAMILY_APPOINTMENTS,
  FAMILY_CONSULTATIONS,
  FAMILY_PATIENTS,
  INITIAL_CONSULTATIONS,
  INITIAL_CONVERSATIONS,
  INITIAL_DOCTORS,
  INITIAL_HOLIDAYS,
  INITIAL_MESSAGE_TEMPLATES,
  INITIAL_NOTIFICATION_TEMPLATES,
  INITIAL_PATIENTS,
  INITIAL_REPORTS,
  INITIAL_SETTINGS,
  INITIAL_STAFF,
  INITIAL_TEST_ORDERS,
  INITIAL_WAITLIST,
  TODAY,
} from '@/lib/seed';
import { LOCKED_ADMIN_PERMISSIONS, ROLE_PERMISSIONS, RolePermissions } from '@/lib/permissions';
import { INITIAL_FORMULARY } from '@/lib/formulary';
import { addDaysISO, diffDaysISO, formatDateShort, minutesToTime, minutesUntil, nowHHMM, timeToMinutes, weekdayOf } from '@/lib/dates';
import {
  findConflict,
  findFirstFreeSlot,
  findPatientConflict,
  getDoctorDayWindow,
  isActiveAppointment,
} from '@/lib/scheduling';
import { doctorChecklist } from '@/lib/onboarding';

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export type NewMedicineInput = Omit<Medicine, 'id' | 'isCustom'>;

export interface NewAppointmentInput {
  patientId: string;
  doctorId: string;
  /** ISO date; defaults to today */
  date?: string;
  type: Appointment['type'];
  startTime: string;
  durationMin: number;
  reason: string;
  source: Appointment['source'];
  priority?: PriorityLevel;
  staffNotes?: string;
  isFirstVisit?: boolean;
  /** Book on top of an existing appointment (within the doctor's overbooking limit). */
  allowOverbook?: boolean;
  /** Repeat the booking every `intervalDays` for `count` occurrences in total. */
  recurrence?: { intervalDays: number; count: number };
  silent?: boolean;
}

export interface BookingResult {
  ok: boolean;
  error?: string;
  /** Existing appointment blocking the slot (lets the UI offer an overbook). */
  conflictWith?: Appointment;
  appointment?: Appointment;
  appointments?: Appointment[];
  skipped?: string[];
}

export interface NewWalkInInput {
  patientName: string;
  patientPhone: string;
  patientAge: number;
  existingPatientId?: string;
  doctorId: string;
  reason: string;
  priority: PriorityLevel;
  priorityTag?: QueueEntry['priorityTag'];
}

export interface RegisterPatientInput {
  fullName: string;
  age: number;
  sex: Patient['sex'];
  phone: string;
  email: string;
  bloodGroup: string;
  allergies: string[];
  chronicConditions: string[];
  consentSms: boolean;
  consentPush: boolean;
  consentEmail?: boolean;
  dob?: string;
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  preferredLanguage?: string;
  idNumber?: string;
  guardianPatientId?: string;
}

export interface DoctorOnboardingInput {
  name: string;
  email: string;
  phone: string;
  gender?: Doctor['gender'];
  specialty: string;
  qualifications: string;
  registrationNo: string;
  registrationCouncil: string;
  registrationVerified: boolean;
  experienceYears: number;
  languages: string[];
  consultationFee: number;
  bio: string;
  education: Doctor['education'];
  room: string;
  avatarUrl?: string;
  slotMinutes: number;
  avgConsultMinutes: number;
  maxDailyAppointments: number;
  overbookingLimit: number;
  acceptsWalkins: boolean;
  acceptsOnlineBooking: boolean;
  availability: Doctor['availability'];
  appointmentTypeIds: string[];
  title?: string;
}

export interface InviteStaffInput {
  fullName: string;
  email: string;
  role: UserRole;
  title: string;
  phone?: string;
}

export interface UploadReportInput {
  patientId: string;
  title: string;
  type: ClinicReport['type'];
  reportDate: string;
  fileName: string;
  fileType: ClinicReport['fileType'];
  sizeKb: number;
  fileUrl?: string;
  testOrderId?: string;
  notes?: string;
  visibleToPatient?: boolean;
}

export interface BroadcastInput {
  subject: string;
  body: string;
  channels: Broadcast['channels'];
  audience: 'all' | 'today' | { doctorId: string } | { tag: string };
}

type Result = { ok: boolean; error?: string };

export interface DoctorLeaveInput {
  doctorId: string;
  from: string;
  to: string;
  /** full = whole day; morning/afternoon = half day off */
  portion: 'full' | 'morning' | 'afternoon';
  leaveType: LeaveType;
  note?: string;
}

export const LEAVE_TYPE_LABEL: Record<LeaveType, string> = {
  personal: 'Personal leave',
  sick: 'Sick leave',
  conference: 'Conference / CME',
  emergency: 'Emergency',
  vacation: 'Vacation',
  other: 'Other',
};

/* ------------------------------------------------------------------ */
/* Context shape                                                       */
/* ------------------------------------------------------------------ */


/* ------------------------------------------------------------------ */
/* Patient app actions                                                 */
/* ------------------------------------------------------------------ */

export interface PatientBookInput {
  patientId: string;
  doctorId: string;
  date: string;
  startTime: string;
  type: Appointment['type'];
  reason: string;
  /** Symptoms, special needs, interpreter, wheelchair… shown to staff. */
  notes?: string;
  /** Name of the person who booked (a caregiver may book for a dependent). */
  bookedBy: string;
  rescheduledFromId?: string;
}

export interface PatientAppActions {
  book: (input: PatientBookInput) => BookingResult;
  reschedule: (appointmentId: string, next: { date: string; startTime: string }, by: string) => BookingResult;
  cancel: (appointmentId: string, reason: string, by: string) => Result & { late?: boolean };
  /** "I've arrived": puts the patient on the live queue board. */
  checkIn: (appointmentId: string, method: 'button' | 'qr' | 'location', by: string, answers?: string) => Result & { tokenNo?: string };
  /** Patient stepped out of the waiting room (or came back). */
  setAway: (appointmentId: string, away: boolean, by: string) => void;
  /** Starts a conversation, or replies in one, as the patient. */
  message: (input: { conversationId?: string; patientId: string; subject?: string; topic?: Conversation['topic']; body: string; attachments?: ChatMessage['attachments']; appointmentId?: string; by: string }) => Conversation | null;
  markConversationSeen: (conversationId: string) => void;
  rate: (appointmentId: string, rating: number, tags: string[], comment: string, by: string) => void;
  updateProfile: (patientId: string, patch: Partial<Pick<Patient, 'fullName' | 'email' | 'address' | 'bloodGroup' | 'allergies' | 'chronicConditions' | 'emergencyContactName' | 'emergencyContactPhone' | 'preferredLanguage' | 'phone' | 'dob' | 'sex'>>, by: string) => void;
  setConsent: (patientId: string, type: ConsentType, granted: boolean, by: string) => void;
  addDependent: (input: { guardianId: string; fullName: string; dob: string; sex: Patient['sex']; allergies: string[]; chronicConditions: string[]; bloodGroup?: string }) => Patient;
  joinWaitlist: (input: { patientId: string; doctorId: string; from: string; to: string; note?: string }) => void;
  requestRefill: (input: { patientId: string; medicines: string[]; doctorName: string; by: string }) => Conversation | null;
  /* Demo controls: what the clinic does next, so the phone reacts live. */
  demo: {
    callPatient: (appointmentId: string) => void;
    startVisit: (appointmentId: string) => void;
    completeVisit: (appointmentId: string) => ConsultationRecord | null;
    shareReport: (patientId: string) => ClinicReport | null;
    replyToPatient: (patientId: string) => void;
    announceDelay: (doctorId: string, minutes: number) => void;
    clinicCancel: (appointmentId: string) => void;
  };
}

interface ClinicContextValue {
  today: string;
  user: StaffUser | null;
  hydrated: boolean;
  permissions: RolePermissions;
  /** Effective permissions for every role (defaults + admin overrides). */
  rolePermissions: Record<UserRole, RolePermissions>;
  /** Admin only. Changes what a role can do, for everyone with that role. */
  updateRolePermissions: (role: UserRole, patch: Partial<RolePermissions>) => Result;
  resetRolePermissions: (role: UserRole) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  loginWithCredentials: (
    email: string,
    password: string,
    rememberDevice: boolean
  ) => { ok: boolean; error?: string; requires2fa?: boolean };
  loginAsDemoRole: (role: UserRole) => void;
  verifyTwoFactor: (code: string) => boolean;
  logout: (reason?: string) => void;

  /* Data */
  staff: StaffMember[];
  /** Active, bookable doctors. */
  doctors: Doctor[];
  /** Every doctor incl. invited / inactive (directory, onboarding). */
  allDoctors: Doctor[];
  patients: Patient[];
  appointments: Appointment[];
  /** Today's appointments only. */
  todayAppointments: Appointment[];
  queue: QueueEntry[];
  notifications: ClinicNotification[];
  conversations: Conversation[];
  /** Legacy inbox summary derived from conversations. */
  messages: PatientMessage[];
  broadcasts: Broadcast[];
  messageTemplates: MessageTemplate[];
  testOrders: TestOrder[];
  reports: ClinicReport[];
  /** Legacy pending list derived from test orders & reports. */
  pendingReports: PendingReport[];
  waitlist: WaitlistEntry[];
  auditLogs: AuditLogEntry[];
  medicines: Medicine[];
  consultations: ConsultationRecord[];
  settings: ClinicSettings;
  appointmentTypes: AppointmentTypeConfig[];
  holidays: ClinicHoliday[];
  notificationTemplates: NotificationTemplate[];
  preferences: UserPreferences;
  toasts: ToastItem[];
  failedLoginAttempts: number;
  lockedUntil: number | null;

  /* UI helpers */
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  /** Write an entry to the audit log as the signed-in user. */
  logAudit: (action: string, entity: string) => void;

  /* Appointments */
  createAppointment: (input: NewAppointmentInput) => BookingResult;
  rescheduleAppointment: (
    appointmentId: string,
    next: { date: string; startTime: string; doctorId?: string; durationMin?: number },
    options?: { silent?: boolean; allowOverbook?: boolean }
  ) => BookingResult;
  cancelAppointment: (appointmentId: string, reason: string, note?: string) => Result;
  updateAppointment: (appointmentId: string, patch: Partial<Pick<Appointment, 'reason' | 'staffNotes' | 'type' | 'durationMin' | 'priority'>>) => void;
  updateAppointmentStatus: (appointmentId: string, nextStatus: AppointmentStatus) => void;
  createWalkIn: (input: NewWalkInInput) => { appointment: Appointment; queueEntry: QueueEntry };

  /* Queue */
  callNextPatient: (doctorId?: string) => void;
  startQueueConsult: (queueId: string) => void;
  completeQueueConsult: (queueId: string) => void;
  moveQueueEntry: (queueId: string, direction: 'up' | 'down') => void;
  setQueuePriority: (queueId: string, priority: PriorityLevel, tag?: QueueEntry['priorityTag']) => void;
  announceDoctorDelay: (doctorId: string, minutes: number, reason: string) => void;
  clearDoctorDelay: (doctorId: string) => void;
  setDoctorStatus: (doctorId: string, status: Doctor['status']) => void;
  /** Start a short break today; blocks booking slots and shows "On break until…" everywhere. */
  startDoctorBreak: (doctorId: string, minutes: number, reason: string) => Result;
  endDoctorBreak: (doctorId: string) => void;
  simulateMobileArrival: () => void;
  simulateMobileBooking: () => void;

  /* Patient app (actions taken by a patient or caregiver on their phone) */
  patientApp: PatientAppActions;

  /* Patients */
  registerPatient: (input: RegisterPatientInput) => Patient;
  updatePatient: (patientId: string, patch: Partial<Patient>, changeNote?: string) => void;
  setPatientActive: (patientId: string, active: boolean) => void;
  mergePatients: (keepId: string, mergeId: string) => Result;
  recordConsent: (patientId: string, type: ConsentType, granted: boolean) => void;
  recordVitals: (patientId: string, vitals: PatientVitals) => void;

  /* Consultation */
  addMedicine: (input: NewMedicineInput) => Medicine;
  startConsultation: (appointmentId: string) => Result;
  saveConsultationDraft: (record: ConsultationRecord, options?: { silent?: boolean }) => void;
  finalizeConsultation: (
    record: ConsultationRecord,
    options?: { bookFollowUp?: boolean }
  ) => { followUp?: Appointment };
  amendConsultation: (record: ConsultationRecord, reason: string) => void;

  /* Messages */
  sendMessage: (conversationId: string, body: string, options?: { internal?: boolean; attachments?: ChatMessage['attachments'] }) => void;
  markConversationRead: (conversationId: string) => void;
  assignConversation: (conversationId: string, assignee: string | undefined) => void;
  setConversationStatus: (conversationId: string, status: Conversation['status']) => void;
  toggleConversationUrgent: (conversationId: string) => void;
  startConversation: (input: { patientId: string; subject: string; topic: Conversation['topic']; body: string }) => Conversation | null;
  sendBroadcast: (input: BroadcastInput) => Broadcast;
  upsertMessageTemplate: (template: MessageTemplate) => void;
  deleteMessageTemplate: (id: string) => void;
  simulateIncomingMessage: () => void;

  /* Reports */
  uploadReport: (input: UploadReportInput) => ClinicReport;
  updateReport: (reportId: string, patch: Partial<ClinicReport>) => void;
  reviewReport: (reportId: string, notes: string, share: boolean) => void;
  shareReport: (reportId: string, visible: boolean) => void;
  deleteReport: (reportId: string) => void;
  createTestOrder: (input: { patientId: string; testName: string; doctorId: string; consultationId?: string }) => TestOrder | null;
  cancelTestOrder: (orderId: string) => void;

  /* Waitlist */
  addToWaitlist: (input: Omit<WaitlistEntry, 'id' | 'status' | 'createdAt' | 'patientName'>) => void;
  offerWaitlistSlot: (entryId: string, date: string, time: string) => void;
  bookWaitlistOffer: (entryId: string) => BookingResult;
  removeWaitlistEntry: (entryId: string) => void;

  /* Doctors & staff */
  onboardDoctor: (input: DoctorOnboardingInput) => { ok: boolean; error?: string; doctor?: Doctor; inviteLink?: string };
  updateDoctor: (doctorId: string, patch: Partial<Doctor>, note?: string) => void;
  verifyDoctorRegistration: (doctorId: string, verified: boolean) => void;
  activateDoctor: (doctorId: string) => Result;
  setDoctorInactive: (doctorId: string, inactive: boolean) => void;
  addDoctorException: (doctorId: string, exception: Omit<DoctorException, 'id'>) => { affected: Appointment[] };
  removeDoctorException: (doctorId: string, exceptionId: string) => void;
  /** Mark leave for a date range (full or half days). Returns appointments that now need rescheduling. */
  markDoctorLeave: (input: DoctorLeaveInput) => Result & { affected: Appointment[]; days: number };
  /** Remove every day of one leave entry. */
  cancelDoctorLeave: (doctorId: string, groupId: string) => void;
  inviteStaff: (input: InviteStaffInput) => { ok: boolean; error?: string; member?: StaffMember; inviteLink?: string };
  updateStaff: (staffId: string, patch: Partial<StaffMember>) => void;
  setStaffStatus: (staffId: string, status: StaffMember['status']) => Result;
  resendInvite: (staffId: string) => string;
  acceptInvite: (email: string, fullName: string, password: string) => Result & { landing?: string };
  updateMyProfile: (patch: Partial<Pick<StaffMember, 'fullName' | 'phone' | 'title' | 'avatarUrl' | 'twoFactorEnabled'>>) => void;
  changePassword: (current: string, next: string) => Result;

  /* Settings */
  updateSettings: (patch: Partial<ClinicSettings>) => void;
  upsertAppointmentType: (type: AppointmentTypeConfig) => void;
  addHoliday: (holiday: Omit<ClinicHoliday, 'id'>) => { affected: Appointment[] };
  removeHoliday: (id: string) => void;
  updateNotificationTemplate: (id: string, patch: Partial<NotificationTemplate>) => void;
  updatePreferences: (patch: Partial<UserPreferences>) => void;

  /* Notifications & misc */
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoData: () => void;
}

const ClinicContext = createContext<ClinicContextValue | undefined>(undefined);

const STORAGE_KEY_USER = 'caredesk_demo_user_v2';
const STORAGE_KEY_THEME = 'caredesk_theme_v1';
const STORAGE_KEY_DATA = 'caredesk_clinic_v3';

const emptySubscribe = () => () => {};

/* ------------------------------------------------------------------ */
/* Persistence: the demo clinic survives reloads for the current day   */
/* ------------------------------------------------------------------ */

interface Snapshot {
  staff: StaffMember[];
  doctors: Doctor[];
  patients: Patient[];
  appointments: Appointment[];
  queue: QueueEntry[];
  notifications: ClinicNotification[];
  conversations: Conversation[];
  broadcasts: Broadcast[];
  messageTemplates: MessageTemplate[];
  testOrders: TestOrder[];
  reports: ClinicReport[];
  waitlist: WaitlistEntry[];
  auditLogs: AuditLogEntry[];
  medicines: Medicine[];
  consultations: ConsultationRecord[];
  settings: ClinicSettings;
  appointmentTypes: AppointmentTypeConfig[];
  holidays: ClinicHoliday[];
  notificationTemplates: NotificationTemplate[];
  preferences: Record<string, UserPreferences>;
  roleOverrides: Partial<Record<UserRole, Partial<RolePermissions>>>;
}

let snapshotCache: Partial<Snapshot> | null | undefined;

function readSnapshot(): Partial<Snapshot> | null {
  if (snapshotCache !== undefined) return snapshotCache;
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_DATA);
    const parsed = raw ? (JSON.parse(raw) as { day: string; data: Partial<Snapshot> }) : null;
    snapshotCache = parsed && parsed.day === TODAY ? parsed.data : null;
  } catch {
    snapshotCache = null;
  }
  return snapshotCache;
}

function initial<K extends keyof Snapshot>(key: K, fallback: Snapshot[K]): () => Snapshot[K] {
  return () => (readSnapshot()?.[key] as Snapshot[K] | undefined) ?? fallback;
}

/** Snapshot list plus any seed records it is missing (new demo records added after the snapshot was saved). */
function initialMerged<K extends 'patients' | 'appointments' | 'consultations'>(key: K, base: Snapshot[K], extra: Snapshot[K]): () => Snapshot[K] {
  return () => {
    const saved = readSnapshot()?.[key] as Snapshot[K] | undefined;
    const list = (saved ?? base) as { id: string }[];
    const ids = new Set(list.map((x) => x.id));
    return [...list, ...(extra as { id: string }[]).filter((x) => !ids.has(x.id))] as Snapshot[K];
  };
}

function readInitialUser(): StaffUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const savedUser = window.localStorage.getItem(STORAGE_KEY_USER);
    return savedUser ? (JSON.parse(savedUser) as StaffUser) : null;
  } catch {
    return null;
  }
}

function readInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  try {
    const savedTheme = window.localStorage.getItem(STORAGE_KEY_THEME);
    if (savedTheme === 'dark' || savedTheme === 'light') return savedTheme;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function nextToken(appointments: Appointment[]): string {
  const max = appointments.reduce((m, a) => {
    const n = Number(a.tokenNo.replace(/\D/g, ''));
    return Number.isFinite(n) && n > m ? n : m;
  }, 100);
  return `CD-${max + 1}`;
}

function stamp(): string {
  return `${TODAY} ${nowHHMM()}`;
}

function addEvent(apt: Appointment, label: string, actor: string): Appointment {
  return { ...apt, events: [...(apt.events ?? []), { at: stamp(), label, actor }] };
}

function ageFromDob(dob: string): number {
  const years = diffDaysISO(TODAY, dob) / 365.25;
  return Math.max(0, Math.floor(years));
}

const STATUS_LABEL: Record<AppointmentStatus, string> = {
  scheduled: 'Scheduled',
  confirmed: 'Confirmed',
  checked_in: 'Checked in',
  waiting: 'Arrived · waiting',
  in_consultation: 'Consultation started',
  completed: 'Visit completed',
  no_show: 'Marked no-show',
  cancelled: 'Cancelled',
  rescheduled: 'Rescheduled',
};

/* ------------------------------------------------------------------ */
/* Provider                                                            */
/* ------------------------------------------------------------------ */

export function ClinicProvider({ children }: { children: React.ReactNode }) {
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [user, setUser] = useState<StaffUser | null>(readInitialUser);
  const [pending2faUser, setPending2faUser] = useState<StaffUser | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(readInitialTheme);
  const [failedLoginAttempts, setFailedLoginAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);

  const [staff, setStaff] = useState<StaffMember[]>(initial('staff', INITIAL_STAFF));
  const [allDoctors, setDoctors] = useState<Doctor[]>(initial('doctors', INITIAL_DOCTORS));
  const [patients, setPatients] = useState<Patient[]>(initialMerged('patients', INITIAL_PATIENTS, FAMILY_PATIENTS));
  const [appointments, setAppointments] = useState<Appointment[]>(initialMerged('appointments', INITIAL_APPOINTMENTS, FAMILY_APPOINTMENTS));
  const [queue, setQueue] = useState<QueueEntry[]>(initial('queue', INITIAL_QUEUE));
  const [rawNotifications, setNotifications] = useState<ClinicNotification[]>(
    initial('notifications', INITIAL_NOTIFICATIONS.map((n) => ({ ...n, date: TODAY })))
  );
  const [conversations, setConversations] = useState<Conversation[]>(initial('conversations', INITIAL_CONVERSATIONS));
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>(initial('broadcasts', []));
  const [messageTemplates, setMessageTemplates] = useState<MessageTemplate[]>(
    initial('messageTemplates', INITIAL_MESSAGE_TEMPLATES)
  );
  const [testOrders, setTestOrders] = useState<TestOrder[]>(initial('testOrders', INITIAL_TEST_ORDERS));
  const [reports, setReports] = useState<ClinicReport[]>(initial('reports', INITIAL_REPORTS));
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>(initial('waitlist', INITIAL_WAITLIST));
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(
    initial('auditLogs', INITIAL_AUDIT_LOGS.map((l) => ({ ...l, date: TODAY })))
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>(initial('medicines', INITIAL_FORMULARY));
  const [consultations, setConsultations] = useState<ConsultationRecord[]>(
    initialMerged('consultations', INITIAL_CONSULTATIONS, FAMILY_CONSULTATIONS)
  );
  const [settings, setSettings] = useState<ClinicSettings>(initial('settings', INITIAL_SETTINGS));
  const [appointmentTypes, setAppointmentTypes] = useState<AppointmentTypeConfig[]>(
    initial('appointmentTypes', INITIAL_APPOINTMENT_TYPES)
  );
  const [holidays, setHolidays] = useState<ClinicHoliday[]>(initial('holidays', INITIAL_HOLIDAYS));
  const [notificationTemplates, setNotificationTemplates] = useState<NotificationTemplate[]>(
    initial('notificationTemplates', INITIAL_NOTIFICATION_TEMPLATES)
  );
  const [preferenceMap, setPreferenceMap] = useState<Record<string, UserPreferences>>(initial('preferences', {}));
  const [roleOverrides, setRoleOverrides] = useState<Partial<Record<UserRole, Partial<RolePermissions>>>>(initial('roleOverrides', {}));
  /** Re-renders every 30 s so time-based states (breaks) expire on their own. */
  const [clockTick, setClockTick] = useState(0);
  useEffect(() => {
    const h = window.setInterval(() => setClockTick((t) => t + 1), 30_000);
    return () => window.clearInterval(h);
  }, []);

  /* ---- persist clinic data (debounced) ---- */
  const skipPersist = useRef(false);
  const pendingSave = useRef<(() => void) | null>(null);
  // A reload right after a change would otherwise drop the debounced save.
  useEffect(() => {
    const flush = () => pendingSave.current?.();
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);
  useEffect(() => {
    if (skipPersist.current) {
      skipPersist.current = false;
      return;
    }
    const write = () => {
      pendingSave.current = null;
      const data: Snapshot = {
        staff,
        doctors: allDoctors,
        patients,
        appointments,
        queue,
        notifications: rawNotifications,
        conversations,
        broadcasts,
        messageTemplates,
        testOrders,
        // Object URLs do not survive a reload
        reports: reports.map((r) => ({ ...r, fileUrl: undefined })),
        waitlist,
        auditLogs: auditLogs.slice(0, 300),
        medicines,
        consultations,
        settings,
        appointmentTypes,
        holidays,
        notificationTemplates,
        preferences: preferenceMap,
        roleOverrides,
      };
      try {
        window.localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify({ day: TODAY, data }));
      } catch {
        // storage full or unavailable — the demo keeps working in memory
      }
    };
    pendingSave.current = write;
    const handle = window.setTimeout(write, 400);
    return () => window.clearTimeout(handle);
  }, [
    staff,
    allDoctors,
    patients,
    appointments,
    queue,
    rawNotifications,
    conversations,
    broadcasts,
    messageTemplates,
    testOrders,
    reports,
    waitlist,
    auditLogs,
    medicines,
    consultations,
    settings,
    appointmentTypes,
    holidays,
    notificationTemplates,
    preferenceMap,
    roleOverrides,
  ]);

  const preferences = useMemo(
    () => ({ ...DEFAULT_PREFERENCES, ...(user ? preferenceMap[user.id] : undefined) }),
    [preferenceMap, user]
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('text-large', preferences.textSize === 'large');
    root.classList.toggle('high-contrast', preferences.highContrast);
  }, [preferences.highContrast, preferences.textSize]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      document.documentElement.classList.toggle('dark', next === 'dark');
      try {
        window.localStorage.setItem(STORAGE_KEY_THEME, next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = uid('toast');
    setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, toast.onUndo ? 10_000 : 6500);
  }, []);

  const actorName = user?.fullName ?? 'System';

  const appendAudit = useCallback(
    (action: string, entity: string, actor?: StaffUser | null) => {
      const who = actor ?? user;
      if (!who) return;
      setAuditLogs((prev) => [
        {
          id: uid('aud'),
          actorName: who.fullName,
          actorRole: who.role,
          action,
          entity,
          timestamp: nowHHMM(),
          date: TODAY,
        },
        ...prev,
      ]);
    },
    [user]
  );

  const notify = useCallback((n: Omit<ClinicNotification, 'id' | 'timestamp' | 'read' | 'date'>) => {
    setNotifications((prev) => [
      { ...n, id: uid('notif'), timestamp: nowHHMM(), date: TODAY, read: false },
      ...prev,
    ]);
  }, []);

  /* ---------------------------------------------------------------- */
  /* Auth                                                             */
  /* ---------------------------------------------------------------- */

  const persistUser = useCallback((member: StaffUser | null) => {
    const clean: StaffUser | null = member
      ? {
          id: member.id,
          fullName: member.fullName,
          email: member.email,
          role: member.role,
          title: member.title,
          avatarUrl: member.avatarUrl,
          twoFactorEnabled: member.twoFactorEnabled,
          doctorId: member.doctorId,
        }
      : null;
    setUser(clean);
    try {
      if (clean) window.localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(clean));
      else window.localStorage.removeItem(STORAGE_KEY_USER);
    } catch {
      // ignore
    }
  }, []);

  const markLogin = useCallback((id: string) => {
    setStaff((prev) => prev.map((s) => (s.id === id ? { ...s, lastLoginAt: TODAY } : s)));
  }, []);

  const loginWithCredentials = useCallback(
    (email: string, password: string, rememberDevice: boolean) => {
      if (lockedUntil && Date.now() < lockedUntil) {
        const minsLeft = Math.ceil((lockedUntil - Date.now()) / 60000);
        return {
          ok: false,
          error: `Account temporarily locked after 5 failed attempts. Try again in ${minsLeft} min.`,
        };
      }

      const normalized = email.trim().toLowerCase();
      const matched = staff.find((u) => u.email.toLowerCase() === normalized);

      if (matched && matched.status === 'deactivated') {
        return { ok: false, error: 'This account has been deactivated. Contact your clinic administrator.' };
      }
      if (matched && matched.status === 'invited') {
        return { ok: false, error: 'This invite has not been accepted yet. Use the link in your invite email to set a password.' };
      }

      const passwordOk = matched ? (matched.password ? matched.password === password : password.length >= 10) : false;

      if (!matched || !passwordOk) {
        const nextAttempts = failedLoginAttempts + 1;
        setFailedLoginAttempts(nextAttempts);
        if (nextAttempts >= 5) {
          setLockedUntil(Date.now() + 15 * 60 * 1000);
          return {
            ok: false,
            error: 'Account locked for 15 minutes after 5 failed login attempts.',
          };
        }
        return {
          ok: false,
          error: `Invalid email or password (${5 - nextAttempts} attempts remaining).`,
        };
      }

      setFailedLoginAttempts(0);
      setLockedUntil(null);

      if (matched.twoFactorEnabled && !rememberDevice) {
        setPending2faUser(matched);
        return { ok: true, requires2fa: true };
      }

      persistUser(matched);
      markLogin(matched.id);
      appendAudit('Signed in to CareDesk Web', 'Auth', matched);
      return { ok: true };
    },
    [appendAudit, failedLoginAttempts, lockedUntil, markLogin, persistUser, staff]
  );

  const verifyTwoFactor = useCallback(
    (code: string) => {
      if (!/^\d{6}$/.test(code.trim())) return false;
      if (pending2faUser) {
        persistUser(pending2faUser);
        markLogin(pending2faUser.id);
        appendAudit('Verified 2FA sign-in', 'Auth', pending2faUser);
        setPending2faUser(null);
      }
      return true;
    },
    [appendAudit, markLogin, pending2faUser, persistUser]
  );

  const loginAsDemoRole = useCallback(
    (role: UserRole) => {
      const target = staff.find((u) => u.role === role && u.status === 'active') ?? staff[0];
      persistUser(target);
      markLogin(target.id);
      appendAudit(`Switched into ${role} demo workspace`, 'Auth', target);
    },
    [appendAudit, markLogin, persistUser, staff]
  );

  const logout = useCallback(
    (reason?: string) => {
      if (user) appendAudit(reason ? `Signed out (${reason})` : 'Signed out of CareDesk Web', 'Auth');
      setPending2faUser(null);
      persistUser(null);
    },
    [appendAudit, persistUser, user]
  );

  /* ---------------------------------------------------------------- */
  /* Derived collections                                              */
  /* ---------------------------------------------------------------- */

  const todayAppointments = useMemo(
    () =>
      appointments
        .filter((a) => a.date === TODAY)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [appointments]
  );

  const doctors = useMemo(() => {
    const counts = new Map<string, number>();
    todayAppointments.forEach((a) => {
      if (isActiveAppointment(a)) counts.set(a.doctorId, (counts.get(a.doctorId) ?? 0) + 1);
    });
    // Only read the clock in the browser (never while prerendering).
    const now = hydrated ? timeToMinutes(nowHHMM()) + clockTick * 0 : -1;
    return allDoctors
      .filter((d) => d.onboardingStatus === 'active')
      .map((d) => {
        const b = d.adhocBreak;
        const onBreak = b && b.date === TODAY && now >= timeToMinutes(b.start) && now < timeToMinutes(b.end);
        return {
          ...d,
          adhocBreak: onBreak ? b : undefined,
          status: onBreak ? ('on_break' as const) : d.status === 'on_break' && b ? ('available' as const) : d.status,
          bookedCountToday: counts.get(d.id) ?? 0,
        };
      });
  }, [allDoctors, clockTick, hydrated, todayAppointments]);

  /** Every doctor (any onboarding state) with breaks resolved against the clock. */
  const resolvedAllDoctors = useMemo(() => {
    // Only read the clock in the browser (never while prerendering).
    const now = hydrated ? timeToMinutes(nowHHMM()) + clockTick * 0 : -1;
    return allDoctors.map((d) => {
      const b = d.adhocBreak;
      if (!b) return d;
      const live = b.date === TODAY && now >= timeToMinutes(b.start) && now < timeToMinutes(b.end);
      return live ? { ...d, status: 'on_break' as const } : { ...d, adhocBreak: undefined, status: d.status === 'on_break' ? ('available' as const) : d.status };
    });
  }, [allDoctors, clockTick, hydrated]);

  const messages = useMemo<PatientMessage[]>(
    () =>
      conversations
        .filter((c) => c.status === 'open')
        .map((c) => {
          const visible = c.messages.filter((m) => !m.internal);
          const last = visible[visible.length - 1] ?? c.messages[c.messages.length - 1];
          return {
            id: c.id,
            patientId: c.patientId,
            patientName: c.patientName,
            subject: c.subject,
            preview: last?.body ?? '',
            timestamp: last ? (last.date === TODAY ? last.at : formatDateShort(last.date)) : '',
            unread: c.unread,
            assignedTo: c.assignedTo,
            isUrgent: c.isUrgent,
          };
        }),
    [conversations]
  );

  const pendingReports = useMemo<PendingReport[]>(() => {
    const awaitingUpload = testOrders
      .filter((o) => o.status === 'ordered')
      .map((o) => ({
        id: o.id,
        patientName: o.patientName,
        testName: o.testName,
        orderedBy: o.orderedBy,
        orderedDate: o.orderedDate === TODAY ? 'Today' : formatDateShort(o.orderedDate),
        status: 'pending_upload' as const,
        overdue: diffDaysISO(TODAY, o.orderedDate) > 3,
      }));
    const awaitingReview = reports
      .filter((r) => r.status === 'uploaded')
      .map((r) => ({
        id: r.id,
        patientName: r.patientName,
        testName: r.title,
        orderedBy: r.orderedBy ?? '—',
        orderedDate: r.uploadedAt === TODAY ? 'Today' : formatDateShort(r.uploadedAt),
        status: 'pending_review' as const,
        overdue: diffDaysISO(TODAY, r.uploadedAt) > 2,
      }));
    return [...awaitingReview, ...awaitingUpload];
  }, [reports, testOrders]);

  const notifications = useMemo(
    () =>
      rawNotifications.filter(
        (n) =>
          preferences.notifyEvents[n.type] !== false &&
          (user?.role !== 'doctor' || !n.doctorId || n.doctorId === user.doctorId)
      ),
    [preferences.notifyEvents, rawNotifications, user]
  );

  /* ---------------------------------------------------------------- */
  /* Appointments                                                     */
  /* ---------------------------------------------------------------- */

  /** Validate one proposed booking. Returns an error or the overbook flag. */
  const validateSlot = useCallback(
    (
      p: { patientId: string; doctorId: string; date: string; startTime: string; durationMin: number; excludeId?: string },
      allowOverbook?: boolean
    ): { error?: string; conflictWith?: Appointment; overbooked?: boolean } => {
      const doctor = allDoctors.find((d) => d.id === p.doctorId);
      if (!doctor) return { error: 'Please select a valid doctor.' };
      if (doctor.onboardingStatus !== 'active') return { error: `${doctor.name} is not yet active for bookings.` };
      if (minutesUntil(p.date, p.startTime) < -5) return { error: 'That time has already passed. Choose a future slot.' };
      const win = getDoctorDayWindow(doctor, p.date, holidays);
      if (!win.working) return { error: `${doctor.name} is unavailable on ${formatDateShort(p.date)} (${win.reason}).` };
      const s = timeToMinutes(p.startTime);
      if (s < win.start || s + p.durationMin > win.end) {
        return { error: `${p.startTime} is outside ${doctor.name}'s hours for that day.` };
      }
      if (win.breaks.some(([bs, be]) => s < be && s + p.durationMin > bs)) {
        return { error: `${p.startTime} falls in ${doctor.name}'s break.` };
      }
      const patientClash = findPatientConflict(appointments, p);
      if (patientClash) {
        return {
          error: `This patient already has ${patientClash.startTime} with ${patientClash.doctorName} on that day.`,
        };
      }
      const conflict = findConflict(appointments, p);
      if (conflict) {
        const overbooked = appointments.filter(
          (a) => a.doctorId === doctor.id && a.date === p.date && isActiveAppointment(a) && a.staffNotes?.includes('[Overbooked]')
        ).length;
        const type = appointmentTypes.find((t) => t.name === conflict.type);
        if (allowOverbook && overbooked < doctor.overbookingLimit && type?.allowOverbooking !== false) {
          return { overbooked: true };
        }
        return {
          conflictWith: conflict,
          error: allowOverbook
            ? `${doctor.name}'s overbooking limit (${doctor.overbookingLimit}) is reached for that day.`
            : `${conflict.startTime} is already booked for ${conflict.patientName}. Pick another slot.`,
        };
      }
      return {};
    },
    [allDoctors, appointmentTypes, appointments, holidays]
  );

  const createAppointment = useCallback(
    (input: NewAppointmentInput): BookingResult => {
      const patient = patients.find((p) => p.id === input.patientId);
      const doctor = allDoctors.find((d) => d.id === input.doctorId);
      if (!patient || !doctor) return { ok: false, error: 'Please select a valid patient and doctor.' };
      if (!patient.isActive) return { ok: false, error: `${patient.fullName}'s record is deactivated. Reactivate it first.` };

      const baseDate = input.date ?? TODAY;
      const occurrences = input.recurrence
        ? Array.from({ length: Math.max(1, Math.min(input.recurrence.count, 26)) }, (_, i) =>
            addDaysISO(baseDate, i * input.recurrence!.intervalDays)
          )
        : [baseDate];

      const first = validateSlot(
        { patientId: patient.id, doctorId: doctor.id, date: baseDate, startTime: input.startTime, durationMin: input.durationMin },
        input.allowOverbook
      );
      if (first.error) return { ok: false, error: first.error, conflictWith: first.conflictWith };

      const seriesId = occurrences.length > 1 ? uid('series') : undefined;
      const created: Appointment[] = [];
      const skipped: string[] = [];
      let pool = appointments;
      occurrences.forEach((date, i) => {
        const check =
          i === 0
            ? first
            : validateSlot({ patientId: patient.id, doctorId: doctor.id, date, startTime: input.startTime, durationMin: input.durationMin }, false);
        if (i > 0 && (check.error || findConflict(pool, { doctorId: doctor.id, date, startTime: input.startTime, durationMin: input.durationMin }))) {
          skipped.push(formatDateShort(date));
          return;
        }
        const apt: Appointment = {
          id: uid('apt'),
          date,
          patientId: patient.id,
          patientName: patient.fullName,
          patientAge: patient.age,
          patientPhone: patient.phone,
          doctorId: doctor.id,
          doctorName: doctor.name,
          type: input.type,
          startTime: input.startTime,
          durationMin: input.durationMin,
          status: 'confirmed',
          source: input.source,
          reason: input.reason,
          tokenNo: nextToken([...pool]),
          priority: input.priority ?? 'normal',
          isFirstVisit: input.isFirstVisit,
          staffNotes: check.overbooked ? `[Overbooked] ${input.staffNotes ?? ''}`.trim() : input.staffNotes,
          seriesId,
          events: [
            {
              at: stamp(),
              label: `Booked via ${input.source === 'app' ? 'patient app' : input.source}${seriesId ? ` (series ${i + 1}/${occurrences.length})` : ''}`,
              actor: actorName,
            },
          ],
        };
        created.push(apt);
        pool = [...pool, apt];
      });

      setAppointments((prev) => [...prev, ...created]);
      appendAudit(
        `Booked ${created.length > 1 ? `${created.length} recurring appointments` : `${formatDateShort(baseDate)} ${input.startTime} appointment`} for ${patient.fullName} with ${doctor.name}`,
        'Appointment'
      );
      if (!input.silent) {
        pushToast({
          title: created.length > 1 ? `${created.length} appointments booked` : `Appointment confirmed (${created[0].tokenNo})`,
          description: `${patient.fullName} with ${doctor.name} · ${baseDate === TODAY ? 'today' : formatDateShort(baseDate)} ${input.startTime}${
            skipped.length ? ` · skipped ${skipped.join(', ')} (unavailable)` : ''
          }. Confirmation sent.`,
          variant: skipped.length ? 'warning' : 'success',
        });
      }
      return { ok: true, appointment: created[0], appointments: created, skipped };
    },
    [actorName, allDoctors, appendAudit, appointments, patients, pushToast, validateSlot]
  );

  const rescheduleAppointment = useCallback(
    (
      appointmentId: string,
      next: { date: string; startTime: string; doctorId?: string; durationMin?: number },
      options?: { silent?: boolean; allowOverbook?: boolean }
    ): BookingResult => {
      const previous = appointments.find((a) => a.id === appointmentId);
      if (!previous) return { ok: false, error: 'Appointment not found.' };
      if (['completed', 'cancelled', 'no_show', 'in_consultation'].includes(previous.status)) {
        return { ok: false, error: `A ${STATUS_LABEL[previous.status].toLowerCase()} appointment cannot be moved.` };
      }
      const doctorId = next.doctorId ?? previous.doctorId;
      const durationMin = next.durationMin ?? previous.durationMin;
      if (
        doctorId === previous.doctorId &&
        next.date === previous.date &&
        next.startTime === previous.startTime &&
        durationMin === previous.durationMin
      ) {
        return { ok: true, appointment: previous };
      }
      const check = validateSlot(
        { patientId: previous.patientId, doctorId, date: next.date, startTime: next.startTime, durationMin, excludeId: previous.id },
        options?.allowOverbook
      );
      if (check.error) return { ok: false, error: check.error, conflictWith: check.conflictWith };

      const doctor = allDoctors.find((d) => d.id === doctorId)!;
      const moved: Appointment = addEvent(
        {
          ...previous,
          doctorId,
          doctorName: doctor.name,
          date: next.date,
          startTime: next.startTime,
          durationMin,
          status: previous.status === 'waiting' || previous.status === 'checked_in' ? previous.status : 'confirmed',
        },
        durationMin !== previous.durationMin && next.startTime === previous.startTime && next.date === previous.date
          ? `Duration changed ${previous.durationMin} → ${durationMin} min`
          : `Rescheduled from ${formatDateShort(previous.date)} ${previous.startTime}${doctorId !== previous.doctorId ? ` (${previous.doctorName})` : ''}`,
        actorName
      );
      const previousQueue = queue.find((q) => q.appointmentId === appointmentId);
      setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? moved : a)));
      if (previousQueue) {
        setQueue((prev) =>
          next.date !== TODAY
            ? prev.filter((q) => q.appointmentId !== appointmentId)
            : prev.map((q) =>
                q.appointmentId === appointmentId
                  ? { ...q, doctorId, doctorName: doctor.name, room: doctor.room, appointmentTime: next.startTime }
                  : q
              )
        );
      }
      appendAudit(
        `Rescheduled ${previous.patientName} (${previous.tokenNo}) to ${formatDateShort(next.date)} ${next.startTime} with ${doctor.name}`,
        'Appointment'
      );
      if (!options?.silent) {
        pushToast({
          title: `Moved · ${previous.patientName}`,
          description: `${formatDateShort(next.date)} ${next.startTime} with ${doctor.name}. Patient notified of the new time.`,
          variant: 'success',
          undoLabel: 'Undo',
          onUndo: () => {
            setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? previous : a)));
            setQueue((prev) => {
              const without = prev.filter((q) => q.appointmentId !== appointmentId);
              return previousQueue ? [...without, previousQueue] : without;
            });
          },
        });
      }
      return { ok: true, appointment: moved };
    },
    [actorName, allDoctors, appendAudit, appointments, pushToast, queue, validateSlot]
  );

  const cancelAppointment = useCallback(
    (appointmentId: string, reason: string, note?: string): Result => {
      const previous = appointments.find((a) => a.id === appointmentId);
      if (!previous) return { ok: false, error: 'Appointment not found.' };
      if (['completed', 'cancelled', 'no_show', 'in_consultation'].includes(previous.status)) {
        return { ok: false, error: 'This appointment can no longer be cancelled.' };
      }
      const late = minutesUntil(previous.date, previous.startTime) < settings.cancellationCutoffMin;
      const previousQueue = queue.find((q) => q.appointmentId === appointmentId);
      const updated = addEvent(
        {
          ...previous,
          status: 'cancelled',
          cancelledReason: reason,
          isLateCancellation: late,
          staffNotes: note ? [previous.staffNotes, `Cancel note: ${note}`].filter(Boolean).join('\n') : previous.staffNotes,
        },
        `Cancelled — ${reason}${late ? ' (late cancellation)' : ''}`,
        actorName
      );
      setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? updated : a)));
      setQueue((prev) => prev.filter((q) => q.appointmentId !== appointmentId));

      const match = waitlist.find(
        (w) =>
          w.status === 'active' &&
          w.doctorId === previous.doctorId &&
          w.preferredFrom <= previous.date &&
          w.preferredTo >= previous.date
      );
      if (match) {
        notify({
          type: 'cancellation',
          title: `Slot freed · ${previous.doctorName} ${previous.startTime}`,
          body: `${match.patientName} is on the waitlist for this doctor. Offer the slot from the calendar waitlist panel.`,
          link: `/calendar?date=${previous.date}&waitlist=1`,
        });
      }
      appendAudit(`Cancelled ${previous.patientName} (${previous.tokenNo}) — ${reason}`, 'Appointment');
      pushToast({
        title: `Cancelled · ${previous.patientName}`,
        description: `${formatDateShort(previous.date)} ${previous.startTime} with ${previous.doctorName}${late ? ' · late cancellation recorded' : ''}. Patient notified.`,
        variant: 'warning',
        undoLabel: 'Undo',
        onUndo: () => {
          setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? previous : a)));
          if (previousQueue) setQueue((prev) => [...prev, previousQueue]);
        },
      });
      return { ok: true };
    },
    [actorName, appendAudit, appointments, notify, pushToast, queue, settings.cancellationCutoffMin, waitlist]
  );

  const updateAppointment = useCallback(
    (appointmentId: string, patch: Partial<Pick<Appointment, 'reason' | 'staffNotes' | 'type' | 'durationMin' | 'priority'>>) => {
      setAppointments((prev) =>
        prev.map((a) => (a.id === appointmentId ? addEvent({ ...a, ...patch }, 'Details updated', actorName) : a))
      );
      appendAudit(`Edited appointment ${appointmentId}`, 'Appointment');
    },
    [actorName, appendAudit]
  );

  const queueEntryFor = useCallback(
    (apt: Appointment, arrived: string, state: QueueEntry['state'], late?: boolean): QueueEntry => {
      const doc = allDoctors.find((d) => d.id === apt.doctorId);
      return {
        id: uid('q'),
        appointmentId: apt.id,
        tokenNo: apt.tokenNo,
        patientId: apt.patientId,
        patientName: apt.patientName,
        patientAge: apt.patientAge,
        doctorId: apt.doctorId,
        doctorName: apt.doctorName,
        room: doc?.room ?? 'Room 101',
        reason: apt.reason,
        appointmentTime: apt.startTime,
        arrivedAt: arrived,
        waitMinutes: 0,
        priority: apt.priority,
        source: apt.source,
        state,
        arrivedLate: late,
      };
    },
    [allDoctors]
  );

  const updateAppointmentStatus = useCallback(
    (appointmentId: string, nextStatus: AppointmentStatus) => {
      const previous = appointments.find((a) => a.id === appointmentId);
      if (!previous || previous.status === nextStatus) return;
      const previousQueueEntry = queue.find((q) => q.appointmentId === appointmentId);
      const arrived = nowHHMM();
      const isArrival = nextStatus === 'waiting' || nextStatus === 'checked_in';
      const late =
        isArrival && previous.date === TODAY && timeToMinutes(arrived) > timeToMinutes(previous.startTime) + settings.lateArrivalMin;

      setAppointments((prev) =>
        prev.map((a) =>
          a.id === appointmentId
            ? addEvent(
                {
                  ...a,
                  status: nextStatus,
                  arrivedAt: isArrival ? a.arrivedAt ?? arrived : a.arrivedAt,
                  arrivedLate: isArrival ? late : a.arrivedLate,
                  consultStartedAt:
                    nextStatus === 'in_consultation' ? a.consultStartedAt ?? Date.now() : a.consultStartedAt,
                  consultMinutes:
                    nextStatus === 'completed' && a.consultStartedAt
                      ? Math.max(1, Math.round((Date.now() - a.consultStartedAt) / 60000))
                      : a.consultMinutes,
                },
                `${STATUS_LABEL[nextStatus]}${late ? ' (late arrival)' : ''}`,
                actorName
              )
            : a
        )
      );

      if (isArrival) {
        if (!previousQueueEntry) {
          setQueue((prev) => [...prev, queueEntryFor(previous, arrived, 'waiting', late)]);
        } else {
          setQueue((prev) => prev.map((q) => (q.appointmentId === appointmentId ? { ...q, state: 'waiting' } : q)));
        }
      } else if (nextStatus === 'in_consultation') {
        setQueue((prev) =>
          prev.some((q) => q.appointmentId === appointmentId)
            ? prev.map((q) => (q.appointmentId === appointmentId ? { ...q, state: 'in_consultation' } : q))
            : [...prev, queueEntryFor(previous, arrived, 'in_consultation')]
        );
      } else if (nextStatus === 'completed') {
        setQueue((prev) => prev.map((q) => (q.appointmentId === appointmentId ? { ...q, state: 'done' } : q)));
      } else {
        setQueue((prev) => prev.filter((q) => q.appointmentId !== appointmentId));
      }

      let noShowFlagged = false;
      if (nextStatus === 'no_show' || previous.status === 'no_show') {
        const delta = nextStatus === 'no_show' ? 1 : -1;
        const patient = patients.find((p) => p.id === previous.patientId);
        noShowFlagged = delta > 0 && (patient?.noShowCount ?? 0) + 1 >= settings.noShowFlagThreshold;
        setPatients((prev) =>
          prev.map((p) => (p.id === previous.patientId ? { ...p, noShowCount: Math.max(0, p.noShowCount + delta) } : p))
        );
      }

      appendAudit(`Updated ${previous.patientName} (${previous.tokenNo}) to ${STATUS_LABEL[nextStatus]}`, 'Appointment');
      pushToast({
        title: `${previous.patientName} · ${STATUS_LABEL[nextStatus]}`,
        description: noShowFlagged
          ? `${previous.tokenNo} · patient now has ${settings.noShowFlagThreshold}+ no-shows and is flagged on their profile.`
          : `${previous.tokenNo} · ${previous.doctorName}${late ? ' · flagged as late arrival' : ''}`,
        variant: nextStatus === 'cancelled' || nextStatus === 'no_show' ? 'warning' : 'success',
        undoLabel: 'Undo',
        onUndo: () => {
          setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? previous : a)));
          setQueue((prev) => {
            const without = prev.filter((q) => q.appointmentId !== appointmentId);
            return previousQueueEntry ? [...without, previousQueueEntry] : without;
          });
          if (nextStatus === 'no_show' || previous.status === 'no_show') {
            const delta = nextStatus === 'no_show' ? -1 : 1;
            setPatients((prev) =>
              prev.map((p) =>
                p.id === previous.patientId ? { ...p, noShowCount: Math.max(0, p.noShowCount + delta) } : p
              )
            );
          }
        },
      });
    },
    [actorName, appendAudit, appointments, patients, pushToast, queue, queueEntryFor, settings.lateArrivalMin, settings.noShowFlagThreshold]
  );

  const createWalkIn = useCallback(
    (input: NewWalkInInput) => {
      const doctor = doctors.find((d) => d.id === input.doctorId) ?? doctors[0];
      const timeStr = nowHHMM();
      const tokenNo = nextToken(appointments);

      let patientId = input.existingPatientId;
      if (!patientId) {
        patientId = uid('pat');
        const newPatient: Patient = {
          id: patientId,
          patientCode: `CD-P${1400 + patients.length}`,
          fullName: input.patientName,
          age: input.patientAge,
          sex: 'Other',
          phone: input.patientPhone,
          email: '',
          bloodGroup: 'Unknown',
          allergies: [],
          chronicConditions: [],
          lastVisit: TODAY,
          tags: ['Walk-in'],
          hasAppAccount: false,
          isActive: true,
          noShowCount: 0,
          registeredAt: TODAY,
          consents: [{ type: 'data_storage', granted: true, at: TODAY, recordedBy: actorName }],
          history: [{ at: stamp(), by: actorName, change: 'Registered as walk-in (quick registration)' }],
        };
        setPatients((prev) => [newPatient, ...prev]);
      }

      const newApt: Appointment = {
        id: uid('apt'),
        date: TODAY,
        patientId,
        patientName: input.patientName,
        patientAge: input.patientAge,
        patientPhone: input.patientPhone,
        doctorId: doctor.id,
        doctorName: doctor.name,
        type: 'Consultation',
        startTime: timeStr,
        durationMin: doctor.avgConsultMinutes,
        status: 'waiting',
        source: 'walkin',
        reason: input.reason,
        tokenNo,
        priority: input.priority,
        arrivedAt: timeStr,
        waitMinutes: 0,
        events: [{ at: stamp(), label: 'Walk-in registered & queued', actor: actorName }],
      };

      const newQueueEntry: QueueEntry = {
        ...queueEntryFor(newApt, timeStr, 'waiting'),
        room: doctor.room,
        priorityTag: input.priorityTag,
        source: 'walkin',
      };

      setAppointments((prev) => [...prev, newApt]);
      setQueue((prev) => {
        if (input.priority !== 'high') return [...prev, newQueueEntry];
        const idx = prev.findIndex((q) => q.doctorId === doctor.id && q.state === 'waiting' && q.priority !== 'high');
        if (idx === -1) return [...prev, newQueueEntry];
        return [...prev.slice(0, idx), newQueueEntry, ...prev.slice(idx)];
      });

      appendAudit(`Queued walk-in ${input.patientName} (${tokenNo}) for ${doctor.name}`, 'Queue');
      pushToast({
        title: `Walk-in queued · Token ${tokenNo}`,
        description: `${input.patientName} added to ${doctor.name} (${doctor.room}).`,
        variant: 'success',
      });

      return { appointment: newApt, queueEntry: newQueueEntry };
    },
    [actorName, appendAudit, appointments, doctors, patients.length, pushToast, queueEntryFor]
  );

  /* ---------------------------------------------------------------- */
  /* Queue                                                            */
  /* ---------------------------------------------------------------- */

  const callNextPatient = useCallback(
    (doctorId?: string) => {
      const busy = doctorId
        ? queue.find((q) => q.doctorId === doctorId && q.state === 'in_consultation')
        : undefined;
      if (busy) {
        pushToast({
          title: 'Consultation in progress',
          description: `Finish ${busy.patientName} (${busy.tokenNo}) before calling the next patient.`,
          variant: 'warning',
        });
        return;
      }
      const nextWaiting = queue.find((q) => q.state === 'waiting' && (!doctorId || q.doctorId === doctorId));
      if (!nextWaiting) {
        pushToast({
          title: 'No waiting patients',
          description: 'All checked-in patients for this queue are already being seen.',
          variant: 'info',
        });
        return;
      }
      setQueue((prev) => prev.map((q) => (q.id === nextWaiting.id ? { ...q, state: 'in_consultation' } : q)));
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === nextWaiting.appointmentId
            ? addEvent({ ...a, status: 'in_consultation', consultStartedAt: Date.now() }, 'Called in', actorName)
            : a
        )
      );
      setDoctors((prev) => prev.map((d) => (d.id === nextWaiting.doctorId ? { ...d, status: 'in_consult' } : d)));
      pushToast({
        title: `Called ${nextWaiting.tokenNo} · ${nextWaiting.patientName}`,
        description: `Push notification sent: "Proceed to ${nextWaiting.room} (${nextWaiting.doctorName})".`,
        variant: 'success',
      });
    },
    [actorName, pushToast, queue]
  );

  const startQueueConsult = useCallback(
    (queueId: string) => {
      const item = queue.find((q) => q.id === queueId);
      if (!item) return;
      updateAppointmentStatus(item.appointmentId, 'in_consultation');
      setDoctors((prev) => prev.map((d) => (d.id === item.doctorId ? { ...d, status: 'in_consult' } : d)));
    },
    [queue, updateAppointmentStatus]
  );

  const completeQueueConsult = useCallback(
    (queueId: string) => {
      const item = queue.find((q) => q.id === queueId);
      if (!item) return;
      updateAppointmentStatus(item.appointmentId, 'completed');
      setDoctors((prev) => prev.map((d) => (d.id === item.doctorId ? { ...d, status: 'available' } : d)));
    },
    [queue, updateAppointmentStatus]
  );

  const moveQueueEntry = useCallback(
    (queueId: string, direction: 'up' | 'down') => {
      setQueue((prev) => {
        const idx = prev.findIndex((q) => q.id === queueId);
        if (idx === -1) return prev;
        const item = prev[idx];
        const step = direction === 'up' ? -1 : 1;
        let j = idx + step;
        while (j >= 0 && j < prev.length && !(prev[j].doctorId === item.doctorId && prev[j].state === item.state)) j += step;
        if (j < 0 || j >= prev.length) return prev;
        const next = [...prev];
        [next[idx], next[j]] = [next[j], next[idx]];
        return next;
      });
      const item = queue.find((q) => q.id === queueId);
      if (item) appendAudit(`Moved ${item.patientName} (${item.tokenNo}) ${direction} in ${item.doctorName}'s queue`, 'Queue');
    },
    [appendAudit, queue]
  );

  const setQueuePriority = useCallback(
    (queueId: string, priority: PriorityLevel, tag?: QueueEntry['priorityTag']) => {
      const item = queue.find((q) => q.id === queueId);
      if (!item) return;
      setQueue((prev) => {
        const updated = { ...item, priority, priorityTag: priority === 'high' ? tag ?? item.priorityTag : undefined };
        const without = prev.filter((q) => q.id !== queueId);
        if (priority !== 'high') return prev.map((q) => (q.id === queueId ? updated : q));
        const idx = without.findIndex((q) => q.doctorId === item.doctorId && q.state === 'waiting' && q.priority !== 'high');
        if (idx === -1) return [...without, updated];
        return [...without.slice(0, idx), updated, ...without.slice(idx)];
      });
      setAppointments((prev) => prev.map((a) => (a.id === item.appointmentId ? { ...a, priority } : a)));
      appendAudit(`Set ${item.patientName} (${item.tokenNo}) priority to ${priority}${tag ? ` · ${tag}` : ''}`, 'Queue');
      pushToast({
        title: priority === 'high' ? `Prioritised · ${item.patientName}` : `Priority cleared · ${item.patientName}`,
        description: priority === 'high' ? `Moved ahead in ${item.doctorName}'s waiting list.` : 'Back to normal order.',
        variant: 'info',
      });
    },
    [appendAudit, pushToast, queue]
  );

  const announceDoctorDelay = useCallback(
    (doctorId: string, minutes: number, reason: string) => {
      const doc = allDoctors.find((d) => d.id === doctorId);
      if (!doc) return;
      setDoctors((prev) => prev.map((d) => (d.id === doctorId ? { ...d, delayMinutes: minutes, delayReason: reason } : d)));
      const affected = todayAppointments.filter(
        (a) => a.doctorId === doctorId && ['scheduled', 'confirmed', 'waiting', 'checked_in'].includes(a.status)
      ).length;
      notify({
        type: 'delay',
        title: `${doc.name} running ${minutes}m late`,
        body: `${reason}. ${affected} waiting & upcoming patients notified once.`,
        link: '/queue',
      });
      appendAudit(`Announced ${minutes}m delay for ${doc.name}: ${reason}`, 'Doctor Delay');
      pushToast({
        title: `Delay banner live (${minutes}m)`,
        description: `${affected} of ${doc.name}'s waiting and upcoming patients have been notified.`,
        variant: 'warning',
      });
    },
    [allDoctors, appendAudit, notify, pushToast, todayAppointments]
  );

  const clearDoctorDelay = useCallback(
    (doctorId: string) => {
      setDoctors((prev) => prev.map((d) => (d.id === doctorId ? { ...d, delayMinutes: 0, delayReason: undefined } : d)));
      pushToast({ title: 'Delay cleared', description: 'Doctor schedule status returned to on-time.', variant: 'success' });
    },
    [pushToast]
  );

  const setDoctorStatus = useCallback(
    (doctorId: string, status: Doctor['status']) => {
      setDoctors((prev) => prev.map((d) => (d.id === doctorId ? { ...d, status } : d)));
      appendAudit(`Set doctor ${doctorId} status to ${status}`, 'Doctor');
    },
    [appendAudit]
  );

  const simulateMobileArrival = useCallback(() => {
    const candidate = todayAppointments.find(
      (a) => (a.status === 'confirmed' || a.status === 'scheduled') && minutesUntil(a.date, a.startTime) < 90
    ) ?? todayAppointments.find((a) => a.status === 'confirmed' || a.status === 'scheduled');
    if (!candidate) {
      pushToast({
        title: 'All scheduled patients checked in',
        description: 'No pending expected patients left to simulate arrival.',
        variant: 'info',
      });
      return;
    }
    const arrived = nowHHMM();
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === candidate.id
          ? addEvent({ ...a, status: 'waiting', arrivedAt: arrived, waitMinutes: 0 }, 'Checked in via patient app', candidate.patientName)
          : a
      )
    );
    setQueue((prev) => [
      ...prev.filter((q) => q.appointmentId !== candidate.id),
      { ...queueEntryFor(candidate, arrived, 'waiting'), source: 'app' },
    ]);
    notify({
      type: 'arrival',
      title: `Mobile check-in: ${candidate.patientName}`,
      body: `Tapped "I've arrived" in CareDesk Patient App for ${candidate.doctorName}.`,
      link: '/queue',
      doctorId: candidate.doctorId,
    });
    pushToast({
      title: `Live mobile check-in · ${candidate.patientName}`,
      description: `Appeared in Waiting queue (${candidate.tokenNo}) for ${candidate.doctorName}.`,
      variant: 'info',
    });
  }, [notify, pushToast, queueEntryFor, todayAppointments]);

  const simulateMobileBooking = useCallback(() => {
    const activePatients = patients.filter((p) => p.isActive && p.hasAppAccount);
    const randomPatient = activePatients[Math.floor(Math.random() * activePatients.length)] ?? patients[0];
    const bookable = doctors.filter((d) => d.acceptsOnlineBooking);
    const doc = bookable[Math.floor(Math.random() * bookable.length)] ?? doctors[0];
    const type = appointmentTypes.find((t) => t.name === 'Consultation');
    const slot = findFirstFreeSlot(doc, TODAY, {
      appointments,
      holidays,
      durationMin: type?.durationMin ?? 20,
      days: 7,
    });
    if (!slot) {
      pushToast({ title: 'No online slots', description: `${doc.name} has no free slots this week.`, variant: 'info' });
      return;
    }
    const tokenNo = nextToken(appointments);
    const newApt: Appointment = {
      id: uid('apt'),
      date: slot.date,
      patientId: randomPatient.id,
      patientName: randomPatient.fullName,
      patientAge: randomPatient.age,
      patientPhone: randomPatient.phone,
      doctorId: doc.id,
      doctorName: doc.name,
      type: 'Consultation',
      startTime: slot.time,
      durationMin: type?.durationMin ?? 20,
      status: 'confirmed',
      source: 'app',
      reason: 'Mobile self-booked consultation',
      tokenNo,
      priority: 'normal',
      events: [{ at: stamp(), label: 'Booked via patient app', actor: randomPatient.fullName }],
    };
    setAppointments((prev) => [...prev, newApt]);
    notify({
      type: 'booking',
      title: `New app booking: ${randomPatient.fullName}`,
      body: `Booked ${slot.date === TODAY ? 'today' : formatDateShort(slot.date)} ${slot.time} with ${doc.name} via Patient Mobile App.`,
      link: `/calendar?date=${slot.date}`,
      doctorId: doc.id,
    });
    pushToast({
      title: `New mobile booking (${tokenNo})`,
      description: `${randomPatient.fullName} booked ${slot.date === TODAY ? 'today' : formatDateShort(slot.date)} ${slot.time} with ${doc.name}.`,
      variant: 'success',
    });
  }, [appointmentTypes, appointments, doctors, holidays, notify, patients, pushToast]);

  /* ---------------------------------------------------------------- */
  /* Patients                                                         */
  /* ---------------------------------------------------------------- */

  const registerPatient = useCallback(
    (input: RegisterPatientInput) => {
      const consentsList = [
        { type: 'data_storage' as const, granted: true },
        { type: 'sms' as const, granted: input.consentSms },
        { type: 'email' as const, granted: input.consentEmail ?? Boolean(input.email) },
        { type: 'push' as const, granted: input.consentPush },
        { type: 'record_sharing' as const, granted: input.consentPush },
      ].map((c) => ({ ...c, at: TODAY, recordedBy: actorName }));
      const newPatient: Patient = {
        id: uid('pat'),
        patientCode: `CD-P${1500 + patients.length}`,
        fullName: input.fullName.trim(),
        age: input.dob ? ageFromDob(input.dob) : input.age,
        sex: input.sex,
        phone: input.phone,
        email: input.email,
        bloodGroup: input.bloodGroup || 'Unknown',
        allergies: input.allergies,
        chronicConditions: input.chronicConditions,
        lastVisit: 'New registration',
        tags: [input.age < 18 ? 'Pediatric' : 'Registered'],
        hasAppAccount: input.consentPush,
        dob: input.dob,
        address: input.address,
        emergencyContactName: input.emergencyContactName,
        emergencyContactPhone: input.emergencyContactPhone,
        preferredLanguage: input.preferredLanguage ?? 'English',
        idNumber: input.idNumber,
        guardianPatientId: input.guardianPatientId,
        isActive: true,
        noShowCount: 0,
        consents: consentsList,
        registeredAt: TODAY,
        history: [{ at: stamp(), by: actorName, change: 'Patient registered' }],
      };
      setPatients((prev) => [newPatient, ...prev]);
      appendAudit(`Registered patient ${newPatient.fullName} (${newPatient.patientCode})`, 'Patient');
      pushToast({
        title: 'Patient registered',
        description: `${newPatient.fullName} (${newPatient.patientCode}) is ready for booking.`,
        variant: 'success',
      });
      return newPatient;
    },
    [actorName, appendAudit, patients.length, pushToast]
  );

  const updatePatient = useCallback(
    (patientId: string, patch: Partial<Patient>, changeNote?: string) => {
      const before = patients.find((p) => p.id === patientId);
      if (!before) return;
      const changed = (Object.keys(patch) as (keyof Patient)[]).filter(
        (k) => JSON.stringify(before[k]) !== JSON.stringify(patch[k])
      );
      if (!changed.length) return;
      const note = changeNote ?? `Updated ${changed.join(', ')}`;
      const nextAge = patch.dob ? ageFromDob(patch.dob) : patch.age;
      setPatients((prev) =>
        prev.map((p) =>
          p.id === patientId
            ? {
                ...p,
                ...patch,
                age: nextAge ?? p.age,
                history: [...(p.history ?? []), { at: stamp(), by: actorName, change: note }],
              }
            : p
        )
      );
      if (patch.fullName || patch.phone || nextAge !== undefined) {
        setAppointments((prev) =>
          prev.map((a) =>
            a.patientId === patientId
              ? {
                  ...a,
                  patientName: patch.fullName ?? a.patientName,
                  patientPhone: patch.phone ?? a.patientPhone,
                  patientAge: nextAge ?? a.patientAge,
                }
              : a
          )
        );
      }
      appendAudit(`${note} for ${before.fullName}`, 'Patient');
      pushToast({ title: 'Patient record updated', description: `${before.fullName} · ${note}`, variant: 'success' });
    },
    [actorName, appendAudit, patients, pushToast]
  );

  const setPatientActive = useCallback(
    (patientId: string, active: boolean) => {
      const p = patients.find((x) => x.id === patientId);
      if (!p) return;
      setPatients((prev) =>
        prev.map((x) =>
          x.id === patientId
            ? {
                ...x,
                isActive: active,
                history: [...(x.history ?? []), { at: stamp(), by: actorName, change: active ? 'Record reactivated' : 'Record deactivated' }],
              }
            : x
        )
      );
      appendAudit(`${active ? 'Reactivated' : 'Deactivated'} patient ${p.fullName}`, 'Patient');
      pushToast({
        title: active ? 'Patient reactivated' : 'Patient deactivated',
        description: active
          ? `${p.fullName} can be booked again.`
          : `${p.fullName} is hidden from booking. History is kept for records.`,
        variant: active ? 'success' : 'warning',
      });
    },
    [actorName, appendAudit, patients, pushToast]
  );

  const mergePatients = useCallback(
    (keepId: string, mergeId: string): Result => {
      const keep = patients.find((p) => p.id === keepId);
      const dup = patients.find((p) => p.id === mergeId);
      if (!keep || !dup || keepId === mergeId) return { ok: false, error: 'Pick two different patient records.' };
      const union = (a: string[], b: string[]) => Array.from(new Set([...a, ...b]));
      setPatients((prev) =>
        prev.map((p) => {
          if (p.id === keepId) {
            return {
              ...p,
              allergies: union(p.allergies, dup.allergies),
              chronicConditions: union(p.chronicConditions, dup.chronicConditions),
              email: p.email || dup.email,
              noShowCount: p.noShowCount + dup.noShowCount,
              vitalsHistory: [...(dup.vitalsHistory ?? []), ...(p.vitalsHistory ?? [])].sort((a, b) => a.date.localeCompare(b.date)),
              history: [...(p.history ?? []), { at: stamp(), by: actorName, change: `Merged duplicate record ${dup.patientCode}` }],
            };
          }
          if (p.id === mergeId) {
            return {
              ...p,
              isActive: false,
              tags: [...p.tags, 'Merged'],
              history: [...(p.history ?? []), { at: stamp(), by: actorName, change: `Merged into ${keep.patientCode}` }],
            };
          }
          return p;
        })
      );
      const reassign = <T extends { patientId: string; patientName: string }>(list: T[]) =>
        list.map((x) => (x.patientId === mergeId ? { ...x, patientId: keepId, patientName: keep.fullName } : x));
      setAppointments((prev) => reassign(prev));
      setConsultations((prev) => reassign(prev));
      setReports((prev) => reassign(prev));
      setTestOrders((prev) => reassign(prev));
      setConversations((prev) => reassign(prev));
      setQueue((prev) => reassign(prev));
      appendAudit(`Merged patient ${dup.patientCode} into ${keep.patientCode} (${keep.fullName})`, 'Patient');
      pushToast({
        title: 'Records merged',
        description: `${dup.fullName} (${dup.patientCode}) history now lives under ${keep.patientCode}.`,
        variant: 'success',
      });
      return { ok: true };
    },
    [actorName, appendAudit, patients, pushToast]
  );

  const recordConsent = useCallback(
    (patientId: string, type: ConsentType, granted: boolean) => {
      setPatients((prev) =>
        prev.map((p) =>
          p.id === patientId
            ? {
                ...p,
                consents: [
                  ...p.consents.filter((c) => c.type !== type),
                  { type, granted, at: TODAY, recordedBy: actorName },
                ],
                history: [...(p.history ?? []), { at: stamp(), by: actorName, change: `${granted ? 'Granted' : 'Withdrew'} ${type.replace('_', ' ')} consent` }],
              }
            : p
        )
      );
      appendAudit(`${granted ? 'Recorded' : 'Withdrew'} ${type} consent for patient ${patientId}`, 'Consent');
    },
    [actorName, appendAudit]
  );

  const recordVitals = useCallback(
    (patientId: string, vitals: PatientVitals) => {
      const patient = patients.find((p) => p.id === patientId);
      setPatients((prev) =>
        prev.map((p) =>
          p.id === patientId
            ? { ...p, vitals, vitalsHistory: [...(p.vitalsHistory ?? []).filter((v) => v.date !== TODAY), { ...vitals, date: TODAY }] }
            : p
        )
      );
      appendAudit(`Recorded vitals for ${patient?.fullName ?? patientId}`, 'Triage');
      pushToast({
        title: 'Vitals recorded',
        description: `${patient?.fullName ?? 'Patient'} · BP ${vitals.bp}, SpO2 ${vitals.spo2}%`,
        variant: 'success',
      });
    },
    [appendAudit, patients, pushToast]
  );

  /* ---------------------------------------------------------------- */
  /* Consultation & prescription                                      */
  /* ---------------------------------------------------------------- */

  const addMedicine = useCallback(
    (input: NewMedicineInput) => {
      const key = (m: Pick<Medicine, 'name' | 'strength' | 'form'>) =>
        `${m.name.trim().toLowerCase()}|${m.strength.trim().toLowerCase()}|${m.form}`;
      const existing = medicines.find((m) => key(m) === key(input));
      if (existing) return existing;
      const created: Medicine = {
        ...input,
        name: input.name.trim(),
        generic: input.generic.trim() || input.name.trim(),
        strength: input.strength.trim(),
        id: uid('med-custom'),
        isCustom: true,
      };
      setMedicines((prev) => [...prev, created]);
      appendAudit(`Added medicine "${created.name}" to formulary`, 'Formulary');
      return created;
    },
    [appendAudit, medicines]
  );

  const startConsultation = useCallback(
    (appointmentId: string): Result => {
      const apt = appointments.find((a) => a.id === appointmentId);
      if (!apt) return { ok: false, error: 'Appointment not found.' };
      if (apt.status === 'in_consultation') return { ok: true };
      if (['completed', 'cancelled', 'no_show'].includes(apt.status)) {
        const error = `This visit is already ${apt.status.replace('_', ' ')}.`;
        pushToast({ title: 'Cannot start consultation', description: error, variant: 'warning' });
        return { ok: false, error };
      }
      if (apt.date !== TODAY) {
        const error = `This visit is booked for ${formatDateShort(apt.date)}. Consultations can only start on the day.`;
        pushToast({ title: 'Not today’s visit', description: error, variant: 'warning' });
        return { ok: false, error };
      }
      const other = appointments.find(
        (a) => a.doctorId === apt.doctorId && a.status === 'in_consultation' && a.id !== apt.id
      );
      if (other) {
        const error = `Finish ${other.patientName} (${other.tokenNo}) before starting the next consultation.`;
        pushToast({ title: 'Another consultation is in progress', description: error, variant: 'warning' });
        return { ok: false, error };
      }

      const doc = allDoctors.find((d) => d.id === apt.doctorId);
      const arrived = nowHHMM();
      const waited = apt.arrivedAt ? Math.max(0, timeToMinutes(arrived) - timeToMinutes(apt.arrivedAt)) : 0;
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === appointmentId
            ? addEvent(
                { ...a, status: 'in_consultation', consultStartedAt: Date.now(), arrivedAt: a.arrivedAt ?? arrived, waitedMinutes: waited },
                'Consultation started',
                actorName
              )
            : a
        )
      );
      setQueue((prev) =>
        prev.some((q) => q.appointmentId === appointmentId)
          ? prev.map((q) => (q.appointmentId === appointmentId ? { ...q, state: 'in_consultation' } : q))
          : [...prev, queueEntryFor(apt, arrived, 'in_consultation')]
      );
      setDoctors((prev) => prev.map((d) => (d.id === apt.doctorId ? { ...d, status: 'in_consult' } : d)));
      appendAudit(`Started consultation ${apt.tokenNo} (${apt.patientName})`, 'Consultation');
      pushToast({
        title: `Consultation started · ${apt.patientName}`,
        description: `Patient notified: "Please proceed to ${doc?.room ?? 'the consultation room'}".`,
        variant: 'info',
      });
      return { ok: true };
    },
    [actorName, allDoctors, appendAudit, appointments, pushToast, queueEntryFor]
  );

  const upsertConsultation = useCallback((record: ConsultationRecord) => {
    setConsultations((prev) => {
      const exists = prev.some((c) => c.appointmentId === record.appointmentId);
      return exists ? prev.map((c) => (c.appointmentId === record.appointmentId ? record : c)) : [...prev, record];
    });
  }, []);

  const saveConsultationDraft = useCallback(
    (record: ConsultationRecord, options?: { silent?: boolean }) => {
      upsertConsultation({ ...record, status: 'draft', updatedAt: nowHHMM() });
      if (!options?.silent) {
        pushToast({
          title: 'Draft saved',
          description: `${record.patientName} · notes and prescription kept for later.`,
          variant: 'info',
        });
      }
    },
    [pushToast, upsertConsultation]
  );

  const finalizeConsultation = useCallback(
    (record: ConsultationRecord, options?: { bookFollowUp?: boolean }) => {
      const time = nowHHMM();
      const apt = appointments.find((a) => a.id === record.appointmentId);
      const doctor = allDoctors.find((d) => d.id === record.doctorId);

      // Follow-up scheduler: book the first free slot on/after the target date
      let followUp: Appointment | undefined;
      if (record.followUpDays && options?.bookFollowUp !== false && doctor && apt) {
        const fuType = appointmentTypes.find((t) => t.name === 'Follow-up');
        const slot = findFirstFreeSlot(doctor, addDaysISO(TODAY, record.followUpDays), {
          appointments,
          holidays,
          durationMin: fuType?.durationMin ?? 15,
          days: 10,
        });
        if (slot) {
          followUp = {
            id: uid('apt'),
            date: slot.date,
            patientId: record.patientId,
            patientName: record.patientName,
            patientAge: apt.patientAge,
            patientPhone: apt.patientPhone,
            doctorId: doctor.id,
            doctorName: doctor.name,
            type: 'Follow-up',
            startTime: slot.time,
            durationMin: fuType?.durationMin ?? 15,
            status: 'scheduled',
            source: 'web',
            reason: `Follow-up: ${record.diagnoses[0] ?? record.chiefComplaint ?? 'review'}`,
            tokenNo: nextToken(appointments),
            priority: 'normal',
            events: [{ at: stamp(), label: `Auto-booked from consultation ${record.tokenNo}`, actor: doctor.name }],
          };
        }
      }

      const newOrders: TestOrder[] = record.labOrders
        .filter((name) => !testOrders.some((o) => o.consultationId === record.id && o.testName === name))
        .map((testName) => ({
          id: uid('to'),
          patientId: record.patientId,
          patientName: record.patientName,
          testName,
          doctorId: record.doctorId,
          orderedBy: record.doctorName,
          orderedDate: TODAY,
          consultationId: record.id,
          status: 'ordered',
        }));

      upsertConsultation({
        ...record,
        status: 'finalized',
        updatedAt: time,
        finalizedAt: time,
        finalizedDate: TODAY,
        version: record.version ?? 1,
        followUpAppointmentId: followUp?.id ?? record.followUpAppointmentId,
      });
      setAppointments((prev) => [
        ...prev.map((a) =>
          a.id === record.appointmentId
            ? addEvent(
                {
                  ...a,
                  status: 'completed' as const,
                  consultMinutes: a.consultStartedAt ? Math.max(1, Math.round((Date.now() - a.consultStartedAt) / 60000)) : a.consultMinutes,
                },
                'Visit completed · prescription signed',
                record.doctorName
              )
            : a
        ),
        ...(followUp ? [followUp] : []),
      ]);
      if (newOrders.length) setTestOrders((prev) => [...newOrders, ...prev]);
      setQueue((prev) => prev.map((q) => (q.appointmentId === record.appointmentId ? { ...q, state: 'done' } : q)));
      setDoctors((prev) => prev.map((d) => (d.id === record.doctorId ? { ...d, status: 'available' } : d)));

      const v = record.vitals;
      setPatients((prev) =>
        prev.map((p) => {
          if (p.id !== record.patientId) return p;
          const hasVitals = v.bp || v.pulse || v.tempC || v.spo2 || v.weightKg;
          if (!hasVitals) return { ...p, lastVisit: TODAY };
          const vitals: PatientVitals = {
            bp: v.bp || p.vitals?.bp || '—',
            pulse: Number(v.pulse) || p.vitals?.pulse || 0,
            tempC: Number(v.tempC) || p.vitals?.tempC || 0,
            spo2: Number(v.spo2) || p.vitals?.spo2 || 0,
            weightKg: Number(v.weightKg) || p.vitals?.weightKg || 0,
            recordedAt: time,
          };
          return {
            ...p,
            lastVisit: TODAY,
            vitals,
            vitalsHistory: [...(p.vitalsHistory ?? []).filter((h) => h.date !== TODAY), { ...vitals, date: TODAY }],
          };
        })
      );

      const medCount = record.prescription.length;
      notify({
        type: 'report',
        title: `Prescription issued · ${record.patientName}`,
        body: `${medCount} ${medCount === 1 ? 'medicine' : 'medicines'}${
          newOrders.length ? `, ${newOrders.length} test order(s)` : ''
        }${followUp ? ` · follow-up booked ${formatDateShort(followUp.date)} ${followUp.startTime}` : ''}. Sent to patient app.`,
        link: `/patients/${record.patientId}?tab=prescriptions`,
      });
      appendAudit(`Signed prescription for ${record.patientName} (${record.tokenNo}) · ${medCount} item(s)`, 'Consultation');
      pushToast({
        title: `Visit completed · ${record.patientName}`,
        description: followUp
          ? `Prescription sent. Follow-up booked for ${formatDateShort(followUp.date)} at ${followUp.startTime}.`
          : record.followUpDays
            ? `Prescription sent. No free follow-up slot found — front desk asked to book in ${record.followUpDays} days.`
            : 'Prescription and visit summary sent to the patient app.',
        variant: 'success',
      });
      return { followUp };
    },
    [allDoctors, appendAudit, appointmentTypes, appointments, holidays, notify, pushToast, testOrders, upsertConsultation]
  );

  const amendConsultation = useCallback(
    (record: ConsultationRecord, reason: string) => {
      const previous = consultations.find((c) => c.appointmentId === record.appointmentId);
      if (!previous) return;
      const snapshot: Omit<ConsultationRecord, 'amendments'> = { ...previous };
      delete (snapshot as ConsultationRecord).amendments;
      const version = (previous.version ?? 1) + 1;
      upsertConsultation({
        ...record,
        status: 'finalized',
        version,
        updatedAt: nowHHMM(),
        amendments: [
          ...(previous.amendments ?? []),
          { version: previous.version ?? 1, at: stamp(), by: actorName, reason, snapshot },
        ],
      });
      appendAudit(`Amended consultation note ${record.tokenNo} (${record.patientName}) to v${version}: ${reason}`, 'Consultation');
      pushToast({
        title: `Note amended · v${version}`,
        description: 'The original signed version is preserved in the amendment history.',
        variant: 'success',
      });
    },
    [actorName, appendAudit, consultations, pushToast, upsertConsultation]
  );

  /* ---------------------------------------------------------------- */
  /* Messages                                                         */
  /* ---------------------------------------------------------------- */

  const sendMessage = useCallback(
    (conversationId: string, body: string, options?: { internal?: boolean; attachments?: ChatMessage['attachments'] }) => {
      const text = body.trim();
      if (!text && !options?.attachments?.length) return;
      const conv = conversations.find((c) => c.id === conversationId);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                unread: false,
                status: options?.internal ? c.status : 'open',
                assignedTo: c.assignedTo ?? (options?.internal ? c.assignedTo : actorName),
                messages: [
                  ...c.messages,
                  {
                    id: uid('m'),
                    sender: 'staff',
                    senderName: actorName,
                    body: text,
                    at: nowHHMM(),
                    date: TODAY,
                    internal: options?.internal,
                    attachments: options?.attachments,
                  },
                ],
              }
            : c
        )
      );
      appendAudit(`${options?.internal ? 'Added internal note to' : 'Replied to'} conversation with ${conv?.patientName ?? conversationId}`, 'Message');
      if (!options?.internal) {
        pushToast({ title: 'Reply sent', description: `${conv?.patientName ?? 'Patient'} will get a push notification.`, variant: 'success' });
      }
    },
    [actorName, appendAudit, conversations, pushToast]
  );

  const markConversationRead = useCallback((conversationId: string) => {
    setConversations((prev) => prev.map((c) => (c.id === conversationId && c.unread ? { ...c, unread: false } : c)));
  }, []);

  const assignConversation = useCallback(
    (conversationId: string, assignee: string | undefined) => {
      const conv = conversations.find((c) => c.id === conversationId);
      setConversations((prev) => prev.map((c) => (c.id === conversationId ? { ...c, assignedTo: assignee } : c)));
      const doc = allDoctors.find((d) => d.name === assignee);
      if (doc && conv) {
        notify({
          type: 'message',
          title: `Message assigned to you · ${conv.patientName}`,
          body: conv.subject,
          link: `/messages?c=${conv.id}`,
          doctorId: doc.id,
        });
      }
      appendAudit(`Assigned conversation with ${conv?.patientName ?? conversationId} to ${assignee ?? 'nobody'}`, 'Message');
    },
    [allDoctors, appendAudit, conversations, notify]
  );

  const setConversationStatus = useCallback(
    (conversationId: string, status: Conversation['status']) => {
      setConversations((prev) => prev.map((c) => (c.id === conversationId ? { ...c, status, unread: false } : c)));
      appendAudit(`${status === 'resolved' ? 'Resolved' : 'Reopened'} conversation ${conversationId}`, 'Message');
    },
    [appendAudit]
  );

  const toggleConversationUrgent = useCallback((conversationId: string) => {
    setConversations((prev) => prev.map((c) => (c.id === conversationId ? { ...c, isUrgent: !c.isUrgent } : c)));
  }, []);

  const startConversation = useCallback(
    (input: { patientId: string; subject: string; topic: Conversation['topic']; body: string }) => {
      const patient = patients.find((p) => p.id === input.patientId);
      if (!patient) return null;
      const conv: Conversation = {
        id: uid('conv'),
        patientId: patient.id,
        patientName: patient.fullName,
        subject: input.subject,
        topic: input.topic,
        status: 'open',
        assignedTo: actorName,
        isUrgent: false,
        unread: false,
        messages: [{ id: uid('m'), sender: 'staff', senderName: actorName, body: input.body, at: nowHHMM(), date: TODAY }],
      };
      setConversations((prev) => [conv, ...prev]);
      appendAudit(`Started conversation with ${patient.fullName}: ${input.subject}`, 'Message');
      pushToast({ title: 'Message sent', description: `${patient.fullName} · ${input.subject}`, variant: 'success' });
      return conv;
    },
    [actorName, appendAudit, patients, pushToast]
  );

  const sendBroadcast = useCallback(
    (input: BroadcastInput) => {
      let audience: Patient[];
      if (input.audience === 'all') audience = patients.filter((p) => p.isActive);
      else if (input.audience === 'today') {
        const ids = new Set(todayAppointments.filter(isActiveAppointment).map((a) => a.patientId));
        audience = patients.filter((p) => ids.has(p.id));
      } else if ('doctorId' in input.audience) {
        const docId = input.audience.doctorId;
        const ids = new Set(appointments.filter((a) => a.doctorId === docId && a.date >= TODAY && isActiveAppointment(a)).map((a) => a.patientId));
        audience = patients.filter((p) => ids.has(p.id));
      } else {
        const tag = input.audience.tag;
        audience = patients.filter((p) => p.isActive && (p.tags.includes(tag) || p.chronicConditions.includes(tag)));
      }
      const consentFor = (p: Patient) =>
        input.channels.some((ch) => p.consents.find((c) => c.type === ch)?.granted);
      const reachable = audience.filter(consentFor);
      const broadcast: Broadcast = {
        id: uid('bc'),
        subject: input.subject,
        body: input.body,
        channels: input.channels,
        recipientCount: reachable.length,
        skippedNoConsent: audience.length - reachable.length,
        sentAt: stamp(),
        sentBy: actorName,
      };
      setBroadcasts((prev) => [broadcast, ...prev]);
      appendAudit(`Sent broadcast "${input.subject}" to ${reachable.length} patients`, 'Broadcast');
      pushToast({
        title: `Broadcast sent to ${reachable.length} patients`,
        description: broadcast.skippedNoConsent
          ? `${broadcast.skippedNoConsent} skipped — no consent for the selected channels.`
          : 'All recipients had consent for the selected channels.',
        variant: 'success',
      });
      return broadcast;
    },
    [actorName, appendAudit, appointments, patients, pushToast, todayAppointments]
  );

  const upsertMessageTemplate = useCallback((template: MessageTemplate) => {
    setMessageTemplates((prev) =>
      prev.some((t) => t.id === template.id) ? prev.map((t) => (t.id === template.id ? template : t)) : [...prev, template]
    );
  }, []);

  const deleteMessageTemplate = useCallback((id: string) => {
    setMessageTemplates((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const simulateIncomingMessage = useCallback(() => {
    const samples: [Conversation['topic'], string, string][] = [
      ['Appointment', 'Running 10 minutes late', 'Hi, I am stuck in traffic and will be about 10 minutes late. Is that okay?'],
      ['Prescription', 'Side effects question', 'Since starting the new tablets I feel a little dizzy in the mornings. Should I continue?'],
      ['Report', 'Report not visible', 'The app says my report is ready but I cannot open it. Could you resend it?'],
      ['Billing', 'Receipt for insurance', 'Could you send me a receipt for my visit last week for my insurance claim?'],
    ];
    const [topic, subject, body] = samples[Math.floor(Math.random() * samples.length)];
    const pool = patients.filter((p) => p.isActive && p.hasAppAccount);
    const patient = pool[Math.floor(Math.random() * pool.length)];
    if (!patient) return;
    const existing = conversations.find((c) => c.patientId === patient.id && c.status === 'open');
    const msg: ChatMessage = { id: uid('m'), sender: 'patient', senderName: patient.fullName, body, at: nowHHMM(), date: TODAY };
    if (existing) {
      setConversations((prev) =>
        prev.map((c) => (c.id === existing.id ? { ...c, unread: true, messages: [...c.messages, msg] } : c))
      );
    } else {
      setConversations((prev) => [
        { id: uid('conv'), patientId: patient.id, patientName: patient.fullName, subject, topic, status: 'open', isUrgent: false, unread: true, messages: [msg] },
        ...prev,
      ]);
    }
    notify({ type: 'message', title: `New message · ${patient.fullName}`, body: subject, link: '/messages' });
    pushToast({ title: `New message from ${patient.fullName}`, description: subject, variant: 'info' });
  }, [conversations, notify, patients, pushToast]);

  /* ---------------------------------------------------------------- */
  /* Reports & test orders                                            */
  /* ---------------------------------------------------------------- */

  const uploadReport = useCallback(
    (input: UploadReportInput) => {
      const patient = patients.find((p) => p.id === input.patientId);
      const order = input.testOrderId ? testOrders.find((o) => o.id === input.testOrderId) : undefined;
      const report: ClinicReport = {
        id: uid('rpt'),
        patientId: input.patientId,
        patientName: patient?.fullName ?? 'Unknown',
        title: input.title,
        type: input.type,
        reportDate: input.reportDate,
        fileName: input.fileName,
        fileType: input.fileType,
        sizeKb: input.sizeKb,
        fileUrl: input.fileUrl,
        uploadedBy: actorName,
        uploadedAt: TODAY,
        orderedBy: order?.orderedBy,
        testOrderId: order?.id,
        visibleToPatient: input.visibleToPatient ?? false,
        status: input.visibleToPatient ? 'shared' : 'uploaded',
        notes: input.notes,
      };
      setReports((prev) => [report, ...prev]);
      if (order) {
        setTestOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: 'received', reportId: report.id } : o)));
        notify({
          type: 'report',
          title: `Report ready to review · ${report.patientName}`,
          body: `${report.title} uploaded by ${actorName}.`,
          link: `/reports?r=${report.id}`,
          doctorId: order.doctorId,
        });
      }
      appendAudit(`Uploaded report "${report.title}" for ${report.patientName}`, 'Report');
      pushToast({
        title: 'Report uploaded',
        description: `${report.title} · ${report.patientName}${order ? ` · ${order.orderedBy} notified` : ''}`,
        variant: 'success',
      });
      return report;
    },
    [actorName, appendAudit, notify, patients, pushToast, testOrders]
  );

  const updateReport = useCallback(
    (reportId: string, patch: Partial<ClinicReport>) => {
      setReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, ...patch } : r)));
      appendAudit(`Edited report ${reportId}`, 'Report');
    },
    [appendAudit]
  );

  const reviewReport = useCallback(
    (reportId: string, notes: string, share: boolean) => {
      const report = reports.find((r) => r.id === reportId);
      if (!report) return;
      setReports((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? { ...r, notes: notes || r.notes, status: share ? 'shared' : 'reviewed', visibleToPatient: share || r.visibleToPatient }
            : r
        )
      );
      if (report.testOrderId) {
        setTestOrders((prev) => prev.map((o) => (o.id === report.testOrderId ? { ...o, status: 'reviewed' } : o)));
      }
      appendAudit(`Reviewed report "${report.title}" for ${report.patientName}${share ? ' and shared with patient' : ''}`, 'Report');
      pushToast({
        title: share ? 'Reviewed & shared' : 'Marked reviewed',
        description: share ? `${report.patientName} can now see ${report.title} in the app.` : `${report.title} · kept internal.`,
        variant: 'success',
      });
    },
    [appendAudit, pushToast, reports]
  );

  const shareReport = useCallback(
    (reportId: string, visible: boolean) => {
      const report = reports.find((r) => r.id === reportId);
      if (!report) return;
      setReports((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? { ...r, visibleToPatient: visible, status: visible ? 'shared' : r.status === 'shared' ? 'reviewed' : r.status }
            : r
        )
      );
      appendAudit(`${visible ? 'Shared' : 'Hid'} report "${report.title}" ${visible ? 'with' : 'from'} ${report.patientName}`, 'Report');
      pushToast({
        title: visible ? 'Shared with patient' : 'Hidden from patient',
        description: `${report.title} · ${report.patientName}`,
        variant: 'info',
      });
    },
    [appendAudit, pushToast, reports]
  );

  const deleteReport = useCallback(
    (reportId: string) => {
      const report = reports.find((r) => r.id === reportId);
      if (!report) return;
      setReports((prev) => prev.filter((r) => r.id !== reportId));
      if (report.testOrderId) {
        setTestOrders((prev) => prev.map((o) => (o.id === report.testOrderId ? { ...o, status: 'ordered', reportId: undefined } : o)));
      }
      appendAudit(`Deleted report "${report.title}" for ${report.patientName}`, 'Report');
      pushToast({
        title: 'Report deleted',
        description: report.title,
        variant: 'warning',
        undoLabel: 'Undo',
        onUndo: () => {
          setReports((prev) => [report, ...prev]);
          if (report.testOrderId) {
            setTestOrders((prev) => prev.map((o) => (o.id === report.testOrderId ? { ...o, status: 'received', reportId: report.id } : o)));
          }
        },
      });
    },
    [appendAudit, pushToast, reports]
  );

  const createTestOrder = useCallback(
    (input: { patientId: string; testName: string; doctorId: string; consultationId?: string }) => {
      const patient = patients.find((p) => p.id === input.patientId);
      const doctor = allDoctors.find((d) => d.id === input.doctorId);
      if (!patient || !doctor) return null;
      const order: TestOrder = {
        id: uid('to'),
        patientId: patient.id,
        patientName: patient.fullName,
        testName: input.testName,
        doctorId: doctor.id,
        orderedBy: doctor.name,
        orderedDate: TODAY,
        consultationId: input.consultationId,
        status: 'ordered',
      };
      setTestOrders((prev) => [order, ...prev]);
      appendAudit(`Ordered ${input.testName} for ${patient.fullName}`, 'Test order');
      return order;
    },
    [allDoctors, appendAudit, patients]
  );

  const cancelTestOrder = useCallback(
    (orderId: string) => {
      setTestOrders((prev) => prev.filter((o) => o.id !== orderId));
      appendAudit(`Cancelled test order ${orderId}`, 'Test order');
    },
    [appendAudit]
  );

  /* ---------------------------------------------------------------- */
  /* Waitlist                                                         */
  /* ---------------------------------------------------------------- */

  const addToWaitlist = useCallback(
    (input: Omit<WaitlistEntry, 'id' | 'status' | 'createdAt' | 'patientName'>) => {
      const patient = patients.find((p) => p.id === input.patientId);
      if (!patient) return;
      setWaitlist((prev) => [
        { ...input, id: uid('wl'), patientName: patient.fullName, status: 'active', createdAt: TODAY },
        ...prev,
      ]);
      appendAudit(`Added ${patient.fullName} to the waitlist`, 'Waitlist');
      pushToast({ title: 'Added to waitlist', description: `${patient.fullName} will be offered the first freed slot.`, variant: 'success' });
    },
    [appendAudit, patients, pushToast]
  );

  const offerWaitlistSlot = useCallback(
    (entryId: string, date: string, time: string) => {
      const entry = waitlist.find((w) => w.id === entryId);
      if (!entry) return;
      setWaitlist((prev) =>
        prev.map((w) =>
          w.id === entryId
            ? { ...w, status: 'offered', offeredSlot: { date, time, expiresAt: Date.now() + settings.waitlistOfferMinutes * 60_000 } }
            : w
        )
      );
      appendAudit(`Offered ${formatDateShort(date)} ${time} to waitlisted ${entry.patientName}`, 'Waitlist');
      pushToast({
        title: `Slot offered to ${entry.patientName}`,
        description: `Exclusive for ${settings.waitlistOfferMinutes} minutes via push & SMS.`,
        variant: 'info',
      });
    },
    [appendAudit, pushToast, settings.waitlistOfferMinutes, waitlist]
  );

  const bookWaitlistOffer = useCallback(
    (entryId: string): BookingResult => {
      const entry = waitlist.find((w) => w.id === entryId);
      if (!entry?.offeredSlot) return { ok: false, error: 'No active offer for this entry.' };
      const type = appointmentTypes.find((t) => t.name === 'Consultation');
      const res = createAppointment({
        patientId: entry.patientId,
        doctorId: entry.doctorId,
        date: entry.offeredSlot.date,
        startTime: entry.offeredSlot.time,
        durationMin: type?.durationMin ?? 20,
        type: 'Consultation',
        reason: entry.note ? `Waitlist · ${entry.note}` : 'Booked from waitlist',
        source: 'app',
      });
      if (res.ok) setWaitlist((prev) => prev.map((w) => (w.id === entryId ? { ...w, status: 'booked' } : w)));
      return res;
    },
    [appointmentTypes, createAppointment, waitlist]
  );

  const removeWaitlistEntry = useCallback((entryId: string) => {
    setWaitlist((prev) => prev.filter((w) => w.id !== entryId));
  }, []);

  /* ---------------------------------------------------------------- */
  /* Doctors, onboarding & staff                                      */
  /* ---------------------------------------------------------------- */

  const inviteLinkFor = (email: string) =>
    `/accept-invite?email=${encodeURIComponent(email)}&token=${Math.random().toString(36).slice(2, 10)}`;

  const onboardDoctor = useCallback(
    (input: DoctorOnboardingInput) => {
      const email = input.email.trim().toLowerCase();
      if (staff.some((s) => s.email.toLowerCase() === email)) {
        return { ok: false, error: 'A staff account with this email already exists.' };
      }
      if (allDoctors.some((d) => d.registrationNo.trim().toLowerCase() === input.registrationNo.trim().toLowerCase())) {
        return { ok: false, error: 'Another doctor already uses this registration number.' };
      }
      const doctorId = uid('doc');
      const staffId = uid('staff');
      const doctor: Doctor = {
        id: doctorId,
        staffUserId: staffId,
        name: input.name.trim().startsWith('Dr') ? input.name.trim() : `Dr. ${input.name.trim()}`,
        specialty: input.specialty,
        qualifications: input.qualifications,
        room: input.room,
        avatarUrl: input.avatarUrl ?? '',
        status: 'off_duty',
        avgConsultMinutes: input.avgConsultMinutes,
        maxDailyAppointments: input.maxDailyAppointments,
        bookedCountToday: 0,
        acceptsWalkins: input.acceptsWalkins,
        delayMinutes: 0,
        email,
        phone: input.phone,
        gender: input.gender,
        registrationNo: input.registrationNo.trim(),
        registrationCouncil: input.registrationCouncil,
        registrationVerified: input.registrationVerified,
        experienceYears: input.experienceYears,
        languages: input.languages,
        consultationFee: input.consultationFee,
        bio: input.bio,
        education: input.education,
        acceptsOnlineBooking: input.acceptsOnlineBooking,
        slotMinutes: input.slotMinutes,
        availability: input.availability,
        exceptions: [],
        appointmentTypeIds: input.appointmentTypeIds,
        overbookingLimit: input.overbookingLimit,
        onboardingStatus: 'invited',
        joinedAt: TODAY,
      };
      const member: StaffMember = {
        id: staffId,
        fullName: doctor.name,
        email,
        role: 'doctor',
        title: input.title || input.specialty,
        avatarUrl: doctor.avatarUrl,
        twoFactorEnabled: false,
        doctorId,
        phone: input.phone,
        status: 'invited',
        invitedAt: TODAY,
      };
      setDoctors((prev) => [...prev, doctor]);
      setStaff((prev) => [...prev, member]);
      const inviteLink = inviteLinkFor(email);
      appendAudit(`Onboarded ${doctor.name} (${doctor.specialty}) and sent an invite to ${email}`, 'Doctor onboarding');
      pushToast({
        title: `Invite sent to ${doctor.name}`,
        description: `They will set a password and confirm their profile. Bookings open once activated.`,
        variant: 'success',
      });
      return { ok: true, doctor, inviteLink };
    },
    [allDoctors, appendAudit, pushToast, staff]
  );

  const updateDoctor = useCallback(
    (doctorId: string, patch: Partial<Doctor>, note?: string) => {
      const doc = allDoctors.find((d) => d.id === doctorId);
      if (!doc) return;
      setDoctors((prev) => prev.map((d) => (d.id === doctorId ? { ...d, ...patch } : d)));
      if (patch.name || patch.avatarUrl !== undefined || patch.email) {
        setStaff((prev) =>
          prev.map((s) =>
            s.doctorId === doctorId
              ? { ...s, fullName: patch.name ?? s.fullName, avatarUrl: patch.avatarUrl ?? s.avatarUrl, email: patch.email ?? s.email }
              : s
          )
        );
      }
      if (patch.name) {
        setAppointments((prev) => prev.map((a) => (a.doctorId === doctorId ? { ...a, doctorName: patch.name! } : a)));
      }
      appendAudit(note ?? `Updated profile for ${doc.name}`, 'Doctor');
      pushToast({ title: 'Doctor profile saved', description: note ?? doc.name, variant: 'success' });
    },
    [allDoctors, appendAudit, pushToast]
  );

  const verifyDoctorRegistration = useCallback(
    (doctorId: string, verified: boolean) => {
      const doc = allDoctors.find((d) => d.id === doctorId);
      if (!doc) return;
      setDoctors((prev) => prev.map((d) => (d.id === doctorId ? { ...d, registrationVerified: verified } : d)));
      appendAudit(`${verified ? 'Verified' : 'Revoked verification of'} registration ${doc.registrationNo} for ${doc.name}`, 'Doctor onboarding');
      pushToast({
        title: verified ? 'Registration verified' : 'Verification removed',
        description: `${doc.name} · ${doc.registrationNo}`,
        variant: verified ? 'success' : 'warning',
      });
    },
    [allDoctors, appendAudit, pushToast]
  );

  const activateDoctor = useCallback(
    (doctorId: string): Result => {
      const doc = allDoctors.find((d) => d.id === doctorId);
      if (!doc) return { ok: false, error: 'Doctor not found.' };
      const member = staff.find((s) => s.doctorId === doctorId);
      const missing = doctorChecklist(doc, member).filter((c) => !c.done && c.required);
      if (missing.length) {
        return { ok: false, error: `Complete first: ${missing.map((m) => m.label.toLowerCase()).join(', ')}.` };
      }
      setDoctors((prev) => prev.map((d) => (d.id === doctorId ? { ...d, onboardingStatus: 'active', status: 'available' } : d)));
      appendAudit(`Activated ${doc.name} for bookings`, 'Doctor onboarding');
      pushToast({
        title: `${doc.name} is live`,
        description: 'Now bookable on the calendar, the patient app and walk-ins.',
        variant: 'success',
      });
      return { ok: true };
    },
    [allDoctors, appendAudit, pushToast, staff]
  );

  const setDoctorInactive = useCallback(
    (doctorId: string, inactive: boolean) => {
      const doc = allDoctors.find((d) => d.id === doctorId);
      if (!doc) return;
      const future = appointments.filter((a) => a.doctorId === doctorId && a.date >= TODAY && ['scheduled', 'confirmed'].includes(a.status)).length;
      setDoctors((prev) =>
        prev.map((d) => (d.id === doctorId ? { ...d, onboardingStatus: inactive ? 'inactive' : 'active', status: inactive ? 'off_duty' : 'available' } : d))
      );
      appendAudit(`${inactive ? 'Deactivated' : 'Reactivated'} ${doc.name}`, 'Doctor');
      pushToast({
        title: inactive ? `${doc.name} deactivated` : `${doc.name} reactivated`,
        description: inactive && future ? `${future} upcoming appointments still need to be moved or cancelled.` : undefined,
        variant: inactive ? 'warning' : 'success',
      });
    },
    [allDoctors, appendAudit, appointments, pushToast]
  );

  const addDoctorException = useCallback(
    (doctorId: string, exception: Omit<DoctorException, 'id'>) => {
      const doc = allDoctors.find((d) => d.id === doctorId);
      const exc: DoctorException = { ...exception, id: uid('exc') };
      setDoctors((prev) =>
        prev.map((d) => (d.id === doctorId ? { ...d, exceptions: [...d.exceptions.filter((e) => e.date !== exc.date), exc] } : d))
      );
      const affected = appointments.filter((a) => {
        if (a.doctorId !== doctorId || a.date !== exc.date || !['scheduled', 'confirmed'].includes(a.status)) return false;
        if (exc.type === 'leave') return true;
        if (exc.type === 'modified' && exc.start && exc.end) {
          const s = timeToMinutes(a.startTime);
          return s < timeToMinutes(exc.start) || s + a.durationMin > timeToMinutes(exc.end);
        }
        return false;
      });
      appendAudit(`Added ${exc.type} exception on ${exc.date} for ${doc?.name ?? doctorId}`, 'Availability');
      pushToast({
        title: exc.type === 'leave' ? 'Leave added' : exc.type === 'extra' ? 'Extra session added' : 'Hours changed',
        description: affected.length
          ? `${affected.length} existing appointment(s) fall outside the new hours — reschedule them from the list.`
          : `${doc?.name} · ${formatDateShort(exc.date)}`,
        variant: affected.length ? 'warning' : 'success',
      });
      return { affected };
    },
    [allDoctors, appendAudit, appointments, pushToast]
  );

  const removeDoctorException = useCallback(
    (doctorId: string, exceptionId: string) => {
      setDoctors((prev) =>
        prev.map((d) => (d.id === doctorId ? { ...d, exceptions: d.exceptions.filter((e) => e.id !== exceptionId) } : d))
      );
      appendAudit(`Removed availability exception ${exceptionId}`, 'Availability');
    },
    [appendAudit]
  );

  const canEditDoctorTime = useCallback(
    (doctorId: string) => {
      if (!user) return false;
      const p = { ...ROLE_PERMISSIONS[user.role], ...(roleOverrides[user.role] ?? {}) };
      if (p.canManageDoctors) return true;
      return p.canMarkOwnLeave && user.doctorId === doctorId;
    },
    [roleOverrides, user]
  );

  const startDoctorBreak = useCallback(
    (doctorId: string, minutes: number, reason: string) => {
      const doc = allDoctors.find((d) => d.id === doctorId);
      if (!doc) return { ok: false, error: 'Doctor not found.' };
      if (!canEditDoctorTime(doctorId) && !(user && ROLE_PERMISSIONS[user.role].canManageQueue)) return { ok: false, error: 'You can’t change this doctor’s status.' };
      if (!(minutes >= 5 && minutes <= 240)) return { ok: false, error: 'Choose a break between 5 minutes and 4 hours.' };
      const start = nowHHMM();
      const end = minutesToTime(Math.min(timeToMinutes(start) + minutes, 23 * 60 + 59));
      setDoctors((prev) =>
        prev.map((d) =>
          d.id === doctorId ? { ...d, status: 'on_break', adhocBreak: { date: TODAY, start, end, reason: reason.trim() || 'Break', setBy: actorName } } : d
        )
      );
      const waiting = queue.filter((q) => q.doctorId === doctorId && q.state === 'waiting').length;
      appendAudit(`${doc.name} on break until ${end}${reason.trim() ? ` (${reason.trim()})` : ''}`, 'Doctor');
      pushToast({
        title: `${doc.name} is on break until ${end}`,
        description: waiting ? `${waiting} patient(s) waiting — consider announcing a delay.` : 'New bookings skip this time.',
        variant: 'info',
      });
      return { ok: true };
    },
    [actorName, allDoctors, appendAudit, canEditDoctorTime, pushToast, queue, user]
  );

  const endDoctorBreak = useCallback(
    (doctorId: string) => {
      const doc = allDoctors.find((d) => d.id === doctorId);
      setDoctors((prev) => prev.map((d) => (d.id === doctorId ? { ...d, status: 'available', adhocBreak: undefined } : d)));
      appendAudit(`${doc?.name ?? doctorId} back from break`, 'Doctor');
      pushToast({ title: `${doc?.name ?? 'Doctor'} is available again`, variant: 'success' });
    },
    [allDoctors, appendAudit, pushToast]
  );

  const markDoctorLeave = useCallback(
    (input: DoctorLeaveInput) => {
      const doc = allDoctors.find((d) => d.id === input.doctorId);
      if (!doc) return { ok: false, error: 'Doctor not found.', affected: [], days: 0 };
      if (!canEditDoctorTime(input.doctorId)) return { ok: false, error: 'You can only mark your own leave.', affected: [], days: 0 };
      if (!input.from || !input.to) return { ok: false, error: 'Choose the dates.', affected: [], days: 0 };
      if (input.to < input.from) return { ok: false, error: 'The end date is before the start date.', affected: [], days: 0 };
      if (input.from < TODAY) return { ok: false, error: 'Leave can’t start in the past.', affected: [], days: 0 };
      if (diffDaysISO(input.to, input.from) > 60) return { ok: false, error: 'Mark at most 60 days at a time.', affected: [], days: 0 };
      if (input.portion !== 'full' && input.from !== input.to) return { ok: false, error: 'Half-day leave is for a single day.', affected: [], days: 0 };
      const groupId = uid('leave');
      const label = LEAVE_TYPE_LABEL[input.leaveType];
      const reason = input.note?.trim() ? `${label} · ${input.note.trim()}` : label;
      const newExc: DoctorException[] = [];
      for (let d = input.from; d <= input.to; d = addDaysISO(d, 1)) {
        const rule = doc.availability.find((a) => a.weekday === weekdayOf(d));
        if (!rule?.enabled) continue;
        if (input.portion === 'full') {
          newExc.push({ id: uid('exc'), date: d, type: 'leave', reason, leaveType: input.leaveType, groupId, createdBy: actorName });
        } else {
          // Half day: keep the other half as modified working hours.
          const s = timeToMinutes(rule.start);
          const e = timeToMinutes(rule.end);
          const mid = rule.breakStart && rule.breakEnd ? null : minutesToTime(Math.round((s + e) / 2 / 5) * 5);
          const morningEnd = rule.breakStart ?? mid!;
          const afternoonStart = rule.breakEnd ?? mid!;
          newExc.push({
            id: uid('exc'),
            date: d,
            type: 'modified',
            start: input.portion === 'morning' ? afternoonStart : rule.start,
            end: input.portion === 'morning' ? rule.end : morningEnd,
            reason: `${reason} (${input.portion} off)`,
            leaveType: input.leaveType,
            halfDay: input.portion,
            groupId,
            createdBy: actorName,
          });
        }
      }
      if (newExc.length === 0) return { ok: false, error: `${doc.name} doesn’t work on those days, so there’s nothing to mark.`, affected: [], days: 0 };
      const dates = new Set(newExc.map((e) => e.date));
      setDoctors((prev) =>
        prev.map((d) => (d.id === doc.id ? { ...d, exceptions: [...d.exceptions.filter((e) => !dates.has(e.date)), ...newExc] } : d))
      );
      const affected = appointments.filter((a) => {
        if (a.doctorId !== doc.id || !dates.has(a.date) || !isActiveAppointment(a) || a.status === 'completed') return false;
        const exc = newExc.find((e) => e.date === a.date)!;
        if (exc.type === 'leave') return true;
        const st = timeToMinutes(a.startTime);
        return st < timeToMinutes(exc.start!) || st + a.durationMin > timeToMinutes(exc.end!);
      });
      appendAudit(`Marked ${label.toLowerCase()} for ${doc.name}: ${input.from}${input.to !== input.from ? ` to ${input.to}` : ''}${input.portion !== 'full' ? ` (${input.portion} off)` : ''}`, 'Availability');
      pushToast({
        title: `Leave marked for ${doc.name}`,
        description: affected.length
          ? `${affected.length} appointment(s) need rescheduling.`
          : `${newExc.length} working day(s) blocked. No appointments affected.`,
        variant: affected.length ? 'warning' : 'success',
      });
      return { ok: true, affected, days: newExc.length };
    },
    [actorName, allDoctors, appendAudit, appointments, canEditDoctorTime, pushToast]
  );

  const cancelDoctorLeave = useCallback(
    (doctorId: string, groupId: string) => {
      const doc = allDoctors.find((d) => d.id === doctorId);
      if (!canEditDoctorTime(doctorId)) return;
      setDoctors((prev) => prev.map((d) => (d.id === doctorId ? { ...d, exceptions: d.exceptions.filter((e) => e.groupId !== groupId) } : d)));
      appendAudit(`Cancelled leave for ${doc?.name ?? doctorId}`, 'Availability');
      pushToast({ title: 'Leave cancelled', description: `${doc?.name ?? 'Doctor'} is bookable again on those days.`, variant: 'info' });
    },
    [allDoctors, appendAudit, canEditDoctorTime, pushToast]
  );

  const inviteStaff = useCallback(
    (input: InviteStaffInput) => {
      const email = input.email.trim().toLowerCase();
      if (staff.some((s) => s.email.toLowerCase() === email)) {
        return { ok: false, error: 'Someone with this email is already on the team.' };
      }
      if (input.role === 'doctor') {
        return { ok: false, error: 'Use “Onboard doctor” to add doctors — it collects registration and availability.' };
      }
      const member: StaffMember = {
        id: uid('staff'),
        fullName: input.fullName.trim(),
        email,
        role: input.role,
        title: input.title,
        avatarUrl: '',
        twoFactorEnabled: false,
        phone: input.phone,
        status: 'invited',
        invitedAt: TODAY,
      };
      setStaff((prev) => [...prev, member]);
      const inviteLink = inviteLinkFor(email);
      appendAudit(`Invited ${member.fullName} as ${member.role}`, 'Staff');
      pushToast({ title: 'Invite sent', description: `${member.fullName} · ${email} (valid 72 hours)`, variant: 'success' });
      return { ok: true, member, inviteLink };
    },
    [appendAudit, pushToast, staff]
  );

  const updateStaff = useCallback(
    (staffId: string, patch: Partial<StaffMember>) => {
      setStaff((prev) => prev.map((s) => (s.id === staffId ? { ...s, ...patch } : s)));
      appendAudit(`Updated staff member ${staffId}${patch.role ? ` (role → ${patch.role})` : ''}`, 'Staff');
    },
    [appendAudit]
  );

  const setStaffStatus = useCallback(
    (staffId: string, status: StaffMember['status']): Result => {
      if (user?.id === staffId && status === 'deactivated') return { ok: false, error: 'You cannot deactivate your own account.' };
      const member = staff.find((s) => s.id === staffId);
      if (!member) return { ok: false, error: 'Staff member not found.' };
      const admins = staff.filter((s) => s.role === 'admin' && s.status === 'active');
      if (member.role === 'admin' && status === 'deactivated' && admins.length <= 1) {
        return { ok: false, error: 'At least one active admin is required.' };
      }
      setStaff((prev) => prev.map((s) => (s.id === staffId ? { ...s, status } : s)));
      appendAudit(`${status === 'deactivated' ? 'Deactivated' : 'Reactivated'} ${member.fullName}`, 'Staff');
      pushToast({
        title: status === 'deactivated' ? 'Access revoked' : 'Access restored',
        description: `${member.fullName} ${status === 'deactivated' ? 'can no longer sign in. Sessions ended.' : 'can sign in again.'}`,
        variant: status === 'deactivated' ? 'warning' : 'success',
      });
      return { ok: true };
    },
    [appendAudit, pushToast, staff, user?.id]
  );

  const resendInvite = useCallback(
    (staffId: string) => {
      const member = staff.find((s) => s.id === staffId);
      setStaff((prev) => prev.map((s) => (s.id === staffId ? { ...s, invitedAt: TODAY } : s)));
      pushToast({ title: 'Invite re-sent', description: member?.email, variant: 'info' });
      return inviteLinkFor(member?.email ?? '');
    },
    [pushToast, staff]
  );

  const acceptInvite = useCallback(
    (email: string, fullName: string, password: string): Result & { landing?: string } => {
      const normalized = email.trim().toLowerCase();
      const member = staff.find((s) => s.email.toLowerCase() === normalized);
      if (!member) return { ok: false, error: 'We could not find an invite for this email.' };
      if (member.status === 'deactivated') return { ok: false, error: 'This invite has been revoked.' };
      if (member.status === 'active') return { ok: false, error: 'This invite was already used. Sign in instead.' };
      const activated: StaffMember = { ...member, fullName: fullName.trim() || member.fullName, status: 'active', password, lastLoginAt: TODAY };
      setStaff((prev) => prev.map((s) => (s.id === member.id ? activated : s)));
      if (member.doctorId) {
        setDoctors((prev) =>
          prev.map((d) =>
            d.id === member.doctorId && d.onboardingStatus === 'invited'
              ? { ...d, onboardingStatus: 'profile_pending', name: activated.fullName }
              : d
          )
        );
      }
      persistUser(activated);
      appendAudit('Accepted invite and set a password', 'Auth', activated);
      return { ok: true, landing: member.doctorId ? `/doctors/${member.doctorId}?setup=1` : ({ ...ROLE_PERMISSIONS[member.role], ...(roleOverrides[member.role] ?? {}) }).landingRoute };
    },
    [appendAudit, persistUser, roleOverrides, staff]
  );

  const updateMyProfile = useCallback(
    (patch: Partial<Pick<StaffMember, 'fullName' | 'phone' | 'title' | 'avatarUrl' | 'twoFactorEnabled'>>) => {
      if (!user) return;
      setStaff((prev) => prev.map((s) => (s.id === user.id ? { ...s, ...patch } : s)));
      persistUser({ ...user, ...patch });
      if (user.doctorId && (patch.fullName || patch.avatarUrl !== undefined)) {
        setDoctors((prev) =>
          prev.map((d) =>
            d.id === user.doctorId ? { ...d, name: patch.fullName ?? d.name, avatarUrl: patch.avatarUrl ?? d.avatarUrl } : d
          )
        );
      }
      appendAudit('Updated own profile', 'Profile');
      pushToast({ title: 'Profile saved', variant: 'success' });
    },
    [appendAudit, persistUser, pushToast, user]
  );

  const changePassword = useCallback(
    (current: string, next: string): Result => {
      if (!user) return { ok: false, error: 'Not signed in.' };
      const member = staff.find((s) => s.id === user.id);
      if (member?.password ? member.password !== current : current.length < 10) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
      setStaff((prev) => prev.map((s) => (s.id === user.id ? { ...s, password: next } : s)));
      appendAudit('Changed password', 'Auth');
      pushToast({ title: 'Password updated', description: 'Other sessions were signed out.', variant: 'success' });
      return { ok: true };
    },
    [appendAudit, pushToast, staff, user]
  );

  /* ---------------------------------------------------------------- */
  /* Settings                                                         */
  /* ---------------------------------------------------------------- */

  const updateSettings = useCallback(
    (patch: Partial<ClinicSettings>) => {
      setSettings((prev) => ({ ...prev, ...patch }));
      appendAudit(`Updated clinic settings: ${Object.keys(patch).join(', ')}`, 'Settings');
      pushToast({ title: 'Settings saved', variant: 'success' });
    },
    [appendAudit, pushToast]
  );

  const upsertAppointmentType = useCallback(
    (type: AppointmentTypeConfig) => {
      setAppointmentTypes((prev) =>
        prev.some((t) => t.id === type.id) ? prev.map((t) => (t.id === type.id ? type : t)) : [...prev, type]
      );
      appendAudit(`Saved appointment type "${type.name}"`, 'Settings');
      pushToast({ title: 'Appointment type saved', description: type.name, variant: 'success' });
    },
    [appendAudit, pushToast]
  );

  const addHoliday = useCallback(
    (holiday: Omit<ClinicHoliday, 'id'>) => {
      setHolidays((prev) => [...prev, { ...holiday, id: uid('hol') }].sort((a, b) => a.date.localeCompare(b.date)));
      const affected = appointments.filter(
        (a) => a.date === holiday.date && ['scheduled', 'confirmed'].includes(a.status)
      );
      appendAudit(`Added holiday ${holiday.name} (${holiday.date})`, 'Settings');
      pushToast({
        title: 'Holiday added',
        description: affected.length
          ? `${affected.length} booked appointment(s) on that day need rescheduling.`
          : `${holiday.name} · ${formatDateShort(holiday.date)}`,
        variant: affected.length ? 'warning' : 'success',
      });
      return { affected };
    },
    [appendAudit, appointments, pushToast]
  );

  const removeHoliday = useCallback(
    (id: string) => {
      setHolidays((prev) => prev.filter((h) => h.id !== id));
      appendAudit(`Removed holiday ${id}`, 'Settings');
    },
    [appendAudit]
  );

  const updateNotificationTemplate = useCallback(
    (id: string, patch: Partial<NotificationTemplate>) => {
      setNotificationTemplates((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
      appendAudit(`Edited notification template ${id}`, 'Settings');
      pushToast({ title: 'Template saved', variant: 'success' });
    },
    [appendAudit, pushToast]
  );

  const updatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      if (!user) return;
      setPreferenceMap((prev) => ({ ...prev, [user.id]: { ...DEFAULT_PREFERENCES, ...prev[user.id], ...patch } }));
    },
    [user]
  );

  /* ---------------------------------------------------------------- */
  /* Notifications & reset                                            */
  /* ---------------------------------------------------------------- */

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const resetDemoData = useCallback(() => {
    skipPersist.current = true;
    pendingSave.current = null;
    try {
      window.localStorage.removeItem(STORAGE_KEY_DATA);
    } catch {
      // ignore
    }
    snapshotCache = null;
    setStaff(INITIAL_STAFF);
    setDoctors(INITIAL_DOCTORS);
    setPatients([...INITIAL_PATIENTS, ...FAMILY_PATIENTS]);
    setAppointments([...INITIAL_APPOINTMENTS, ...FAMILY_APPOINTMENTS]);
    setQueue(INITIAL_QUEUE);
    setNotifications(INITIAL_NOTIFICATIONS.map((n) => ({ ...n, date: TODAY })));
    setConversations(INITIAL_CONVERSATIONS);
    setBroadcasts([]);
    setMessageTemplates(INITIAL_MESSAGE_TEMPLATES);
    setTestOrders(INITIAL_TEST_ORDERS);
    setReports(INITIAL_REPORTS);
    setWaitlist(INITIAL_WAITLIST);
    setAuditLogs(INITIAL_AUDIT_LOGS.map((l) => ({ ...l, date: TODAY })));
    setMedicines(INITIAL_FORMULARY);
    setConsultations([...INITIAL_CONSULTATIONS, ...FAMILY_CONSULTATIONS]);
    setSettings(INITIAL_SETTINGS);
    setAppointmentTypes(INITIAL_APPOINTMENT_TYPES);
    setHolidays(INITIAL_HOLIDAYS);
    setNotificationTemplates(INITIAL_NOTIFICATION_TEMPLATES);
    setPreferenceMap({});
    setRoleOverrides({});
    window.dispatchEvent(new Event('caredesk:reset'));
    pushToast({
      title: 'Demo clinic data reset',
      description: 'Restored the synthetic baseline schedule, queue and records.',
      variant: 'info',
    });
  }, [pushToast]);

  const logAudit = useCallback((action: string, entity: string) => appendAudit(action, entity), [appendAudit]);

  const rolePermissions = useMemo(() => {
    const out = {} as Record<UserRole, RolePermissions>;
    (Object.keys(ROLE_PERMISSIONS) as UserRole[]).forEach((r) => {
      out[r] = { ...ROLE_PERMISSIONS[r], ...(roleOverrides[r] ?? {}) };
    });
    return out;
  }, [roleOverrides]);
  const permissions = rolePermissions[user?.role ?? 'receptionist'];

  const updateRolePermissions = useCallback(
    (role: UserRole, patch: Partial<RolePermissions>) => {
      if (!user || !rolePermissions[user.role].canManageStaff) return { ok: false, error: 'Only an admin can change roles.' };
      if (role === 'admin' && LOCKED_ADMIN_PERMISSIONS.some((k) => k in patch && patch[k] === false)) {
        return { ok: false, error: 'Admins always keep staff and settings management, so nobody gets locked out.' };
      }
      setRoleOverrides((prev) => ({ ...prev, [role]: { ...(prev[role] ?? {}), ...patch } }));
      const keys = Object.keys(patch).join(', ');
      appendAudit(`Changed ${role} permissions (${keys})`, 'Roles');
      return { ok: true };
    },
    [appendAudit, rolePermissions, user]
  );

  const resetRolePermissions = useCallback(
    (role: UserRole) => {
      if (!user || !rolePermissions[user.role].canManageStaff) return;
      setRoleOverrides((prev) => {
        const next = { ...prev };
        delete next[role];
        return next;
      });
      appendAudit(`Reset ${role} permissions to defaults`, 'Roles');
      pushToast({ title: 'Permissions reset', description: `${role} is back to the default permissions.`, variant: 'info' });
    },
    [appendAudit, pushToast, rolePermissions, user]
  );


  /* ---------------------------------------------------------------- */
  /* Patient app                                                      */
  /* Actions a patient (or caregiver) takes on their phone. They do   */
  /* not need a staff login, never raise staff toasts, and notify the */
  /* desk the same way a real app booking would.                      */
  /* ---------------------------------------------------------------- */

  const patientApp = useMemo<PatientAppActions>(() => {
    const isLate = (a: Appointment) => minutesUntil(a.date, a.startTime) < settings.cancellationCutoffMin;
    const book: PatientAppActions['book'] = (input) => {
      const patient = patients.find((p) => p.id === input.patientId);
      const doctor = allDoctors.find((d) => d.id === input.doctorId);
      if (!patient || !doctor) return { ok: false, error: 'Something went wrong. Please try again.' };
      if (!doctor.acceptsOnlineBooking) return { ok: false, error: `${doctor.name} doesn’t take app bookings. Call the clinic to book.` };
      const type = appointmentTypes.find((t) => t.name === input.type);
      const durationMin = type?.durationMin ?? doctor.slotMinutes ?? 20;
      const check = validateSlot({ patientId: patient.id, doctorId: doctor.id, date: input.date, startTime: input.startTime, durationMin }, false);
      if (check.error) return { ok: false, error: check.error, conflictWith: check.conflictWith };
      const apt: Appointment = {
        id: uid('apt'),
        date: input.date,
        patientId: patient.id,
        patientName: patient.fullName,
        patientAge: patient.age,
        patientPhone: patient.phone,
        doctorId: doctor.id,
        doctorName: doctor.name,
        type: input.type,
        startTime: input.startTime,
        durationMin,
        status: 'confirmed',
        source: 'app',
        reason: input.reason || input.type,
        tokenNo: nextToken(appointments),
        priority: 'normal',
        isFirstVisit: !appointments.some((a) => a.patientId === patient.id && a.status === 'completed'),
        staffNotes: input.notes || undefined,
        rescheduledFromId: input.rescheduledFromId,
        events: [{ at: stamp(), label: `Booked via patient app${input.bookedBy !== patient.fullName ? ` by ${input.bookedBy}` : ''}`, actor: input.bookedBy }],
      };
      setAppointments((prev) => [...prev, apt]);
      notify({
        type: 'booking',
        title: `New app booking: ${patient.fullName}`,
        body: `${input.date === TODAY ? 'Today' : formatDateShort(input.date)} ${input.startTime} with ${doctor.name} · ${apt.reason}`,
        link: `/calendar?date=${input.date}`,
        doctorId: doctor.id,
      });
      return { ok: true, appointment: apt };
    };

    const reschedule: PatientAppActions['reschedule'] = (appointmentId, next, by) => {
      const previous = appointments.find((a) => a.id === appointmentId);
      if (!previous) return { ok: false, error: 'Appointment not found.' };
      if (['completed', 'cancelled', 'no_show', 'in_consultation'].includes(previous.status)) {
        return { ok: false, error: 'This appointment can’t be moved any more.' };
      }
      const check = validateSlot(
        { patientId: previous.patientId, doctorId: previous.doctorId, date: next.date, startTime: next.startTime, durationMin: previous.durationMin, excludeId: previous.id },
        false
      );
      if (check.error) return { ok: false, error: check.error, conflictWith: check.conflictWith };
      const late = isLate(previous);
      const moved = addEvent(
        { ...previous, date: next.date, startTime: next.startTime, status: 'confirmed' },
        `Rescheduled in patient app from ${formatDateShort(previous.date)} ${previous.startTime}${late ? ' (inside the late-change window)' : ''}`,
        by
      );
      setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? moved : a)));
      setQueue((prev) => prev.filter((q) => q.appointmentId !== appointmentId));
      notify({
        type: 'booking',
        title: `Rescheduled in app: ${previous.patientName}`,
        body: `${formatDateShort(previous.date)} ${previous.startTime} → ${next.date === TODAY ? 'today' : formatDateShort(next.date)} ${next.startTime} with ${previous.doctorName}${late ? ' · late change' : ''}`,
        link: `/calendar?date=${next.date}`,
        doctorId: previous.doctorId,
      });
      return { ok: true, appointment: moved };
    };

    const cancel: PatientAppActions['cancel'] = (appointmentId, reason, by) => {
      const previous = appointments.find((a) => a.id === appointmentId);
      if (!previous) return { ok: false, error: 'Appointment not found.' };
      if (['completed', 'cancelled', 'no_show', 'in_consultation'].includes(previous.status)) {
        return { ok: false, error: 'This appointment can no longer be cancelled.' };
      }
      const late = isLate(previous);
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === appointmentId
            ? addEvent({ ...a, status: 'cancelled', cancelledReason: `Patient: ${reason}`, isLateCancellation: late }, `Cancelled in patient app — ${reason}${late ? ' (late cancellation)' : ''}`, by)
            : a
        )
      );
      setQueue((prev) => prev.filter((q) => q.appointmentId !== appointmentId));
      notify({
        type: 'cancellation',
        title: `Cancelled in app: ${previous.patientName}`,
        body: `${previous.date === TODAY ? 'Today' : formatDateShort(previous.date)} ${previous.startTime} with ${previous.doctorName} · ${reason}${late ? ' · late' : ''}. Slot is free again.`,
        link: `/calendar?date=${previous.date}`,
        doctorId: previous.doctorId,
      });
      return { ok: true, late };
    };

    const checkIn: PatientAppActions['checkIn'] = (appointmentId, method, by, answers) => {
      const apt = appointments.find((a) => a.id === appointmentId);
      if (!apt) return { ok: false, error: 'Appointment not found.' };
      if (apt.date !== TODAY) return { ok: false, error: 'You can check in on the day of your visit.' };
      if (!['scheduled', 'confirmed'].includes(apt.status)) {
        return apt.status === 'waiting' || apt.status === 'checked_in'
          ? { ok: true, tokenNo: apt.tokenNo }
          : { ok: false, error: 'Check-in is closed for this appointment.' };
      }
      const arrived = nowHHMM();
      const late = minutesUntil(apt.date, apt.startTime) < -settings.lateArrivalMin;
      const updated = addEvent(
        { ...apt, status: 'waiting', arrivedAt: arrived, waitMinutes: 0, arrivedLate: late || undefined, staffNotes: answers ? [apt.staffNotes, `Pre-check-in: ${answers}`].filter(Boolean).join('\n') : apt.staffNotes },
        `Checked in via patient app (${method === 'qr' ? 'QR at entrance' : method === 'location' ? 'near the clinic' : 'I’ve arrived'})`,
        by
      );
      setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? updated : a)));
      setQueue((prev) => [
        ...prev.filter((q) => q.appointmentId !== appointmentId),
        { ...queueEntryFor(updated, arrived, 'waiting', late), source: 'app', checkInMethod: method },
      ]);
      notify({
        type: 'arrival',
        title: `Mobile check-in: ${apt.patientName}`,
        body: `${apt.tokenNo} for ${apt.doctorName} · ${method === 'qr' ? 'scanned the entrance QR' : 'tapped “I’ve arrived”'}${answers ? ' · pre-visit form filled' : ''}.`,
        link: '/queue',
        doctorId: apt.doctorId,
      });
      return { ok: true, tokenNo: apt.tokenNo };
    };

    const setAway: PatientAppActions['setAway'] = (appointmentId, away, by) => {
      const q = queue.find((x) => x.appointmentId === appointmentId);
      if (!q) return;
      setQueue((prev) => prev.map((x) => (x.appointmentId === appointmentId ? { ...x, away } : x)));
      setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? addEvent(a, away ? 'Stepped out of the waiting room (app)' : 'Back in the waiting room (app)', by) : a)));
      notify({ type: 'arrival', title: `${q.patientName} ${away ? 'stepped out' : 'is back'}`, body: `${q.tokenNo} · ${away ? 'Still in the queue. They’ll be prompted to return.' : 'Ready when called.'}`, link: '/queue', doctorId: q.doctorId });
    };

    const message: PatientAppActions['message'] = (input) => {
      const patient = patients.find((p) => p.id === input.patientId);
      if (!patient) return null;
      const text = input.body.trim();
      if (!text && !input.attachments?.length) return null;
      const msg: ChatMessage = { id: uid('m'), sender: 'patient', senderName: input.by === patient.fullName ? patient.fullName : `${input.by} (for ${patient.fullName})`, body: text, at: nowHHMM(), date: TODAY, attachments: input.attachments };
      const existing = input.conversationId ? conversations.find((c) => c.id === input.conversationId) : undefined;
      let conv: Conversation;
      if (existing) {
        conv = { ...existing, status: 'open', unread: true, messages: [...existing.messages, msg] };
        setConversations((prev) => prev.map((c) => (c.id === existing.id ? conv : c)));
      } else {
        conv = {
          id: uid('conv'),
          patientId: patient.id,
          patientName: patient.fullName,
          subject: input.subject?.trim() || 'Question from the app',
          topic: input.topic ?? 'General',
          status: 'open',
          isUrgent: false,
          unread: true,
          appointmentId: input.appointmentId,
          messages: [msg],
        };
        setConversations((prev) => [conv, ...prev]);
      }
      notify({ type: 'message', title: `New message: ${patient.fullName}`, body: text.slice(0, 120) || 'Sent an attachment', link: `/messages?c=${conv.id}` });
      return conv;
    };

    const rate: PatientAppActions['rate'] = (appointmentId, rating, tags, comment, by) => {
      const apt = appointments.find((a) => a.id === appointmentId);
      if (!apt) return;
      setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? addEvent(a, `Rated ${rating}/5 in app${tags.length ? ` · ${tags.join(', ')}` : ''}${comment ? ` · “${comment}”` : ''}`, by) : a)));
      notify({ type: 'message', title: `Visit rated ${rating}/5 · ${apt.patientName}`, body: comment || tags.join(', ') || `${apt.doctorName}, ${formatDateShort(apt.date)}`, doctorId: apt.doctorId });
    };

    const updateProfile: PatientAppActions['updateProfile'] = (patientId, patch, by) => {
      setPatients((prev) =>
        prev.map((p) =>
          p.id === patientId
            ? { ...p, ...patch, age: patch.dob ? ageFromDob(patch.dob) : p.age, history: [...(p.history ?? []), { at: stamp(), by: `${by} (patient app)`, change: `Updated ${Object.keys(patch).join(', ')}` }] }
            : p
        )
      );
    };

    const setConsent: PatientAppActions['setConsent'] = (patientId, type, granted, by) => {
      setPatients((prev) =>
        prev.map((p) =>
          p.id === patientId
            ? {
                ...p,
                consents: [...p.consents.filter((c) => c.type !== type), { type, granted, at: TODAY, recordedBy: `${by} (patient app)` }],
                history: [...(p.history ?? []), { at: stamp(), by: `${by} (patient app)`, change: `${granted ? 'Gave' : 'Withdrew'} ${type.replace('_', ' ')} consent` }],
              }
            : p
        )
      );
    };

    const addDependent: PatientAppActions['addDependent'] = (input) => {
      const guardian = patients.find((p) => p.id === input.guardianId);
      const dep: Patient = {
        id: uid('pat'),
        patientCode: `CD-P${1500 + patients.length}`,
        fullName: input.fullName.trim(),
        age: ageFromDob(input.dob),
        sex: input.sex,
        phone: guardian?.phone ?? '',
        email: '',
        bloodGroup: input.bloodGroup || 'Unknown',
        allergies: input.allergies,
        chronicConditions: input.chronicConditions,
        lastVisit: 'New registration',
        tags: [ageFromDob(input.dob) < 18 ? 'Pediatric' : 'Registered'],
        hasAppAccount: false,
        dob: input.dob,
        address: guardian?.address,
        emergencyContactName: guardian ? `${guardian.fullName} (guardian)` : undefined,
        emergencyContactPhone: guardian?.phone,
        preferredLanguage: guardian?.preferredLanguage ?? 'English',
        guardianPatientId: input.guardianId,
        isActive: true,
        noShowCount: 0,
        consents: (['data_storage', 'push', 'record_sharing'] as const).map((type) => ({ type, granted: true, at: TODAY, recordedBy: `${guardian?.fullName ?? 'Guardian'} (patient app)` })),
        registeredAt: TODAY,
        history: [{ at: stamp(), by: `${guardian?.fullName ?? 'Guardian'} (patient app)`, change: 'Added as a family member in the patient app' }],
      };
      setPatients((prev) => [dep, ...prev]);
      notify({ type: 'booking', title: `New family member: ${dep.fullName}`, body: `Added by ${guardian?.fullName ?? 'a guardian'} in the patient app (${dep.patientCode}).`, link: `/patients/${dep.id}` });
      return dep;
    };

    const joinWaitlist: PatientAppActions['joinWaitlist'] = (input) => {
      const patient = patients.find((p) => p.id === input.patientId);
      if (!patient) return;
      setWaitlist((prev) => [
        ...prev,
        { id: uid('wl'), patientId: patient.id, patientName: patient.fullName, doctorId: input.doctorId, preferredFrom: input.from, preferredTo: input.to, note: input.note ? `${input.note} (from app)` : 'Joined from the patient app', status: 'active', createdAt: TODAY },
      ]);
      notify({ type: 'booking', title: `Waitlist: ${patient.fullName}`, body: `Wants an earlier slot ${formatDateShort(input.from)}–${formatDateShort(input.to)}.`, link: `/calendar?date=${input.from}&waitlist=1`, doctorId: input.doctorId });
    };

    const requestRefill: PatientAppActions['requestRefill'] = (input) =>
      message({
        patientId: input.patientId,
        subject: 'Refill request',
        topic: 'Prescription',
        body: `Please renew my prescription for ${input.medicines.join(', ')} (from ${input.doctorName}).`,
        by: input.by,
      });

    /* ---- demo controls ---- */
    const queueOf = (appointmentId: string) => queue.find((q) => q.appointmentId === appointmentId);
    const demo: PatientAppActions['demo'] = {
      callPatient: (appointmentId) => {
        const q = queueOf(appointmentId);
        if (!q) return;
        setQueue((prev) => {
          const me = prev.find((x) => x.id === q.id)!;
          const rest = prev.filter((x) => x.id !== q.id);
          const firstIdx = rest.findIndex((x) => x.doctorId === q.doctorId && x.state === 'waiting');
          const called = { ...me, calledAt: nowHHMM(), away: false, position: 0 };
          if (firstIdx === -1) return [...rest, called];
          return [...rest.slice(0, firstIdx), called, ...rest.slice(firstIdx)];
        });
        setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? addEvent(a, `Called to ${q.room}`, actorName) : a)));
      },
      startVisit: (appointmentId) => {
        const q = queueOf(appointmentId);
        const doc = allDoctors.find((d) => d.id === (q?.doctorId ?? appointments.find((a) => a.id === appointmentId)?.doctorId));
        setQueue((prev) => prev.map((x) => (x.appointmentId === appointmentId ? { ...x, state: 'in_consultation' } : x)));
        setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? addEvent({ ...a, status: 'in_consultation', consultStartedAt: Date.now() }, 'Called in', actorName) : a)));
        if (doc) setDoctors((prev) => prev.map((d) => (d.id === doc.id ? { ...d, status: 'in_consult' } : d)));
      },
      completeVisit: (appointmentId) => {
        const apt = appointments.find((a) => a.id === appointmentId);
        if (!apt) return null;
        const existing = consultations.find((c) => c.appointmentId === appointmentId);
        const sample: PrescriptionItem[] = [
          { id: uid('rx'), medicineId: 'med-montelukast-10', name: 'Montelukast 10', generic: 'Montelukast', form: 'Tablet', strength: '10 mg', dose: '1', frequency: 'HS', timing: 'At bedtime', durationDays: 14, quantity: '14 tablets', instructions: 'Every night before sleep' },
          { id: uid('rx'), medicineId: 'med-cetirizine-10', name: 'Cetirizine 10', generic: 'Cetirizine', form: 'Tablet', strength: '10 mg', dose: '1', frequency: 'OD', timing: 'After food', durationDays: 5, quantity: '5 tablets', instructions: 'After dinner. May cause drowsiness.' },
        ];
        const record: ConsultationRecord = {
          ...(existing ?? {
            id: uid('cons'),
            appointmentId,
            patientId: apt.patientId,
            patientName: apt.patientName,
            doctorId: apt.doctorId,
            doctorName: apt.doctorName,
            tokenNo: apt.tokenNo,
            chiefComplaint: apt.reason,
            examinationNotes: 'Chest: mild wheeze on forced expiry. Throat: mild congestion.',
            vitals: { bp: '118/76', pulse: '76', tempC: '36.8', spo2: '98', weightKg: '74' },
            labOrders: ['Complete blood count'],
            privateRemarks: '',
            version: 1,
          }),
          diagnoses: existing?.diagnoses.length ? existing.diagnoses : ['Allergic cough'],
          prescription: existing?.prescription.length ? existing.prescription : sample,
          advice: existing?.advice || 'Avoid dust and cold drinks for a week. Use the inhaler only when you feel breathless. Message us if the cough gets worse.',
          followUpDays: existing?.followUpDays ?? 14,
          status: 'finalized',
          updatedAt: nowHHMM(),
          finalizedAt: nowHHMM(),
          finalizedDate: TODAY,
        };
        setConsultations((prev) => [...prev.filter((c) => c.id !== record.id), record]);
        setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? addEvent({ ...a, status: 'completed', consultMinutes: a.consultStartedAt ? Math.max(1, Math.round((Date.now() - a.consultStartedAt) / 60000)) : a.durationMin }, 'Visit completed · summary shared to app', apt.doctorName) : a)));
        setQueue((prev) => prev.map((x) => (x.appointmentId === appointmentId ? { ...x, state: 'done' } : x)));
        setDoctors((prev) => prev.map((d) => (d.id === apt.doctorId ? { ...d, status: 'available' } : d)));
        return record;
      },
      shareReport: (patientId) => {
        const patient = patients.find((p) => p.id === patientId);
        if (!patient) return null;
        const pending = reports.find((r) => r.patientId === patientId && !r.visibleToPatient);
        if (pending) {
          const shared = { ...pending, visibleToPatient: true, status: 'shared' as const, notes: pending.notes || 'Results are within the normal range.' };
          setReports((prev) => prev.map((r) => (r.id === pending.id ? shared : r)));
          return shared;
        }
        const report: ClinicReport = {
          id: uid('rpt'), patientId, patientName: patient.fullName, title: 'Complete blood count', type: 'Lab', reportDate: TODAY,
          fileName: 'cbc-report.pdf', fileType: 'pdf', sizeKb: 236, uploadedBy: 'Nisha Thomas, RN', uploadedAt: TODAY, orderedBy: 'Dr. Ananya Rao',
          visibleToPatient: true, status: 'shared', notes: 'All values within the normal range. No action needed.',
        };
        setReports((prev) => [report, ...prev]);
        return report;
      },
      replyToPatient: (patientId) => {
        const conv = conversations.find((c) => c.patientId === patientId && c.status === 'open') ?? conversations.find((c) => c.patientId === patientId);
        if (!conv) return;
        setConversations((prev) =>
          prev.map((c) =>
            c.id === conv.id
              ? { ...c, unread: false, assignedTo: c.assignedTo ?? 'Kavya Hegde', messages: [...c.messages, { id: uid('m'), sender: 'staff', senderName: 'Kavya Hegde', body: 'Thanks for your message. The doctor has seen it — yes, that’s fine. We’ll see you at your visit.', at: nowHHMM(), date: TODAY }] }
              : c
          )
        );
      },
      announceDelay: (doctorId, minutes) => {
        setDoctors((prev) => prev.map((d) => (d.id === doctorId ? { ...d, delayMinutes: minutes, delayReason: minutes ? 'An earlier consultation is taking longer' : undefined } : d)));
        if (minutes) notify({ type: 'delay', title: `Delay announced · ${minutes}m`, body: 'Waiting patients were told in the app.', link: '/queue', doctorId });
      },
      clinicCancel: (appointmentId) => {
        const apt = appointments.find((a) => a.id === appointmentId);
        if (!apt) return;
        setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? addEvent({ ...a, status: 'cancelled', cancelledReason: 'Doctor unavailable' }, 'Cancelled by clinic — Doctor unavailable', actorName) : a)));
        setQueue((prev) => prev.filter((q) => q.appointmentId !== appointmentId));
      },
    };

    return { book, reschedule, cancel, checkIn, setAway, message, markConversationSeen: () => {}, rate, updateProfile, setConsent, addDependent, joinWaitlist, requestRefill, demo };
  }, [actorName, allDoctors, appointmentTypes, appointments, consultations, conversations, notify, patients, queue, queueEntryFor, reports, settings.cancellationCutoffMin, settings.lateArrivalMin, validateSlot]);

  const value: ClinicContextValue = {
    today: TODAY,
    user,
    hydrated,
    permissions,
    rolePermissions,
    updateRolePermissions,
    resetRolePermissions,
    theme,
    toggleTheme,
    loginWithCredentials,
    loginAsDemoRole,
    verifyTwoFactor,
    logout,
    staff,
    doctors,
    allDoctors: resolvedAllDoctors,
    patients,
    appointments,
    todayAppointments,
    queue,
    notifications,
    conversations,
    messages,
    broadcasts,
    messageTemplates,
    testOrders,
    reports,
    pendingReports,
    waitlist,
    auditLogs,
    medicines,
    consultations,
    settings,
    appointmentTypes,
    holidays,
    notificationTemplates,
    preferences,
    toasts,
    failedLoginAttempts,
    lockedUntil,
    dismissToast,
    pushToast,
    logAudit,
    createAppointment,
    rescheduleAppointment,
    cancelAppointment,
    updateAppointment,
    updateAppointmentStatus,
    createWalkIn,
    callNextPatient,
    startQueueConsult,
    completeQueueConsult,
    moveQueueEntry,
    setQueuePriority,
    announceDoctorDelay,
    clearDoctorDelay,
    setDoctorStatus,
    startDoctorBreak,
    endDoctorBreak,
    simulateMobileArrival,
    simulateMobileBooking,
    patientApp,
    registerPatient,
    updatePatient,
    setPatientActive,
    mergePatients,
    recordConsent,
    recordVitals,
    addMedicine,
    startConsultation,
    saveConsultationDraft,
    finalizeConsultation,
    amendConsultation,
    sendMessage,
    markConversationRead,
    assignConversation,
    setConversationStatus,
    toggleConversationUrgent,
    startConversation,
    sendBroadcast,
    upsertMessageTemplate,
    deleteMessageTemplate,
    simulateIncomingMessage,
    uploadReport,
    updateReport,
    reviewReport,
    shareReport,
    deleteReport,
    createTestOrder,
    cancelTestOrder,
    addToWaitlist,
    offerWaitlistSlot,
    bookWaitlistOffer,
    removeWaitlistEntry,
    onboardDoctor,
    updateDoctor,
    verifyDoctorRegistration,
    activateDoctor,
    setDoctorInactive,
    addDoctorException,
    removeDoctorException,
    markDoctorLeave,
    cancelDoctorLeave,
    inviteStaff,
    updateStaff,
    setStaffStatus,
    resendInvite,
    acceptInvite,
    updateMyProfile,
    changePassword,
    updateSettings,
    upsertAppointmentType,
    addHoliday,
    removeHoliday,
    updateNotificationTemplate,
    updatePreferences,
    markNotificationRead,
    markAllNotificationsRead,
    resetDemoData,
  };

  return <ClinicContext.Provider value={value}>{children}</ClinicContext.Provider>;
}

export function useClinic() {
  const ctx = useContext(ClinicContext);
  if (!ctx) {
    throw new Error('useClinic must be used within ClinicProvider');
  }
  return ctx;
}
