export type UserRole = 'admin' | 'receptionist' | 'doctor' | 'nurse';

export type AppointmentStatus =
  | 'scheduled'
  | 'confirmed'
  | 'checked_in'
  | 'waiting'
  | 'in_consultation'
  | 'completed'
  | 'no_show'
  | 'cancelled'
  | 'rescheduled';

export type BookingSource = 'app' | 'walkin' | 'phone' | 'web';

export type PriorityLevel = 'normal' | 'high';

export interface StaffUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  title: string;
  avatarUrl: string;
  twoFactorEnabled: boolean;
  doctorId?: string;
}

/** Staff directory entry (Settings → Staff & roles). */
export interface StaffMember extends StaffUser {
  phone?: string;
  status: 'active' | 'invited' | 'deactivated';
  invitedAt?: string;
  lastLoginAt?: string;
  /** Demo password set when the invite is accepted. */
  password?: string;
}

export interface WeeklyAvailability {
  /** 0 = Sunday … 6 = Saturday */
  weekday: number;
  enabled: boolean;
  start: string;
  end: string;
  breakStart?: string;
  breakEnd?: string;
}

export interface DoctorException {
  id: string;
  date: string;
  type: 'leave' | 'extra' | 'modified';
  start?: string;
  end?: string;
  reason: string;
  /** Set when the exception is (part of) a leave entry. */
  leaveType?: LeaveType;
  /** Half-day leave: which half is off. */
  halfDay?: 'morning' | 'afternoon';
  /** Days marked together in one leave entry share a group id. */
  groupId?: string;
  createdBy?: string;
}

export type LeaveType = 'personal' | 'sick' | 'conference' | 'emergency' | 'vacation' | 'other';

/** A short unplanned break today (lunch running over, emergency call…). Blocks slots while it lasts. */
export interface DoctorBreak {
  date: string;
  start: string;
  end: string;
  reason: string;
  setBy: string;
}

export type DoctorOnboardingStatus = 'invited' | 'profile_pending' | 'active' | 'inactive';

export interface Doctor {
  id: string;
  staffUserId: string;
  name: string;
  specialty: string;
  qualifications: string;
  room: string;
  avatarUrl: string;
  status: 'in_consult' | 'available' | 'on_break' | 'off_duty';
  avgConsultMinutes: number;
  maxDailyAppointments: number;
  bookedCountToday: number;
  acceptsWalkins: boolean;
  delayMinutes: number;
  delayReason?: string;
  /** Ad-hoc break today; the doctor counts as on break while now is inside it. */
  adhocBreak?: DoctorBreak;
  /* ---- Profile ---- */
  email: string;
  phone: string;
  gender?: 'Female' | 'Male' | 'Other';
  registrationNo: string;
  registrationCouncil: string;
  /** Admin has checked the registration number against the medical council. */
  registrationVerified: boolean;
  experienceYears: number;
  languages: string[];
  consultationFee: number;
  bio: string;
  education: { degree: string; institution: string; year: string }[];
  acceptsOnlineBooking: boolean;
  /* ---- Scheduling ---- */
  slotMinutes: number;
  availability: WeeklyAvailability[];
  exceptions: DoctorException[];
  /** Appointment type ids this doctor offers */
  appointmentTypeIds: string[];
  overbookingLimit: number;
  /* ---- Onboarding ---- */
  onboardingStatus: DoctorOnboardingStatus;
  joinedAt: string;
  signatureName?: string;
}

export interface PatientVitals {
  bp: string;
  pulse: number;
  tempC: number;
  spo2: number;
  weightKg: number;
  recordedAt: string;
}

export interface Patient {
  id: string;
  patientCode: string;
  fullName: string;
  age: number;
  sex: 'Female' | 'Male' | 'Other';
  phone: string;
  email: string;
  bloodGroup: string;
  allergies: string[];
  chronicConditions: string[];
  lastVisit: string;
  tags: string[];
  hasAppAccount: boolean;
  vitals?: PatientVitals;
  /** Previous vitals readings, oldest first, for trend charts. */
  vitalsHistory?: (PatientVitals & { date: string })[];
  dob?: string;
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  preferredLanguage?: string;
  idNumber?: string;
  familyHistory?: string;
  surgicalHistory?: string;
  immunizations?: { name: string; date: string }[];
  guardianPatientId?: string;
  isActive: boolean;
  noShowCount: number;
  consents: PatientConsent[];
  registeredAt?: string;
  /** Change history for demographic/clinical edits */
  history?: { at: string; by: string; change: string }[];
}

export type ConsentType = 'data_storage' | 'sms' | 'whatsapp' | 'email' | 'push' | 'record_sharing';

export interface PatientConsent {
  type: ConsentType;
  granted: boolean;
  at: string;
  recordedBy: string;
}

export interface AppointmentEvent {
  at: string;
  label: string;
  actor: string;
}

export interface Appointment {
  id: string;
  /** YYYY-MM-DD (clinic local date) */
  date: string;
  patientId: string;
  patientName: string;
  patientAge: number;
  patientPhone: string;
  doctorId: string;
  doctorName: string;
  type: 'Consultation' | 'Follow-up' | 'Procedure' | 'Vaccination';
  startTime: string; // HH:mm 24h format for today's demo schedule
  durationMin: number;
  status: AppointmentStatus;
  source: BookingSource;
  reason: string;
  tokenNo: string;
  priority: PriorityLevel;
  isFirstVisit?: boolean;
  staffNotes?: string;
  arrivedAt?: string;
  waitMinutes?: number;
  /** Epoch ms when the doctor started the consultation (drives the visit timer). */
  consultStartedAt?: number;
  cancelledReason?: string;
  isLateCancellation?: boolean;
  rescheduledFromId?: string;
  /** Recurring series id */
  seriesId?: string;
  /** Status & change history, newest last */
  events?: AppointmentEvent[];
  /** Patient flagged as arriving late */
  arrivedLate?: boolean;
  /** Minutes the patient waited before consultation (for analytics) */
  waitedMinutes?: number;
  /** Actual consultation length in minutes (for analytics) */
  consultMinutes?: number;
}

export interface QueueEntry {
  id: string;
  appointmentId: string;
  tokenNo: string;
  patientId: string;
  patientName: string;
  patientAge: number;
  doctorId: string;
  doctorName: string;
  room: string;
  reason: string;
  appointmentTime: string;
  arrivedAt: string;
  waitMinutes: number;
  priority: PriorityLevel;
  priorityTag?: 'Elderly' | 'Urgent' | 'Child' | 'Pregnant';
  source: BookingSource;
  state: 'expected' | 'waiting' | 'in_consultation' | 'done';
  /** Manual position override within the doctor's waiting list (lower first) */
  position?: number;
  arrivedLate?: boolean;
  /** Patient app: the desk asked the patient to go in ("Please proceed to Room 2"). */
  calledAt?: string;
  /** Patient app: the patient stepped out of the waiting room and stays in the queue. */
  away?: boolean;
  /** How the patient checked in from the app. */
  checkInMethod?: 'button' | 'qr' | 'location';
}

export interface ClinicNotification {
  id: string;
  type: 'arrival' | 'booking' | 'message' | 'report' | 'delay' | 'cancellation';
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
  /** Route to open when the notification is clicked */
  link?: string;
  /** ISO date the notification was raised */
  date?: string;
  /** Limit visibility to one doctor's workspace */
  doctorId?: string;
}

export interface PatientMessage {
  id: string;
  patientId: string;
  patientName: string;
  subject: string;
  preview: string;
  timestamp: string;
  unread: boolean;
  assignedTo?: string;
  isUrgent?: boolean;
}

export interface PendingReport {
  id: string;
  patientName: string;
  testName: string;
  orderedBy: string;
  orderedDate: string;
  status: 'pending_upload' | 'pending_review';
  overdue: boolean;
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entity: string;
  timestamp: string;
  /** ISO date of the event */
  date?: string;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: 'info' | 'success' | 'warning' | 'danger';
  undoLabel?: string;
  onUndo?: () => void;
}

/* ------------------------------------------------------------------ */
/* Consultation & prescription                                         */
/* ------------------------------------------------------------------ */

export type MedicineForm =
  | 'Tablet'
  | 'Capsule'
  | 'Syrup'
  | 'Suspension'
  | 'Injection'
  | 'Inhaler'
  | 'Drops'
  | 'Ointment'
  | 'Cream'
  | 'Sachet'
  | 'Spray';

export interface Medicine {
  id: string;
  /** Brand / display name, e.g. "Augmentin 625" */
  name: string;
  /** Generic / active ingredient, e.g. "Amoxicillin + Clavulanate" */
  generic: string;
  form: MedicineForm;
  strength: string;
  category: string;
  /** Allergy classes this drug belongs to, matched against patient allergies. */
  allergyClasses?: string[];
  /** Added by a doctor during a consultation rather than from the clinic formulary. */
  isCustom?: boolean;
  /** Sensible starting regimen pre-filled when the medicine is added. */
  defaultRx?: {
    dose: string;
    frequency: FrequencyCode;
    timing: MedicineTiming;
    durationDays: number;
    instructions?: string;
  };
}

export type FrequencyCode = 'OD' | 'BD' | 'TDS' | 'QID' | 'HS' | 'SOS' | 'STAT' | 'WEEKLY';

export type MedicineTiming =
  | 'After food'
  | 'Before food'
  | 'With food'
  | 'Empty stomach'
  | 'At bedtime'
  | 'Any time';

export interface PrescriptionItem {
  id: string;
  medicineId: string;
  name: string;
  generic: string;
  form: MedicineForm;
  strength: string;
  /** Amount per dose, e.g. "1", "½", "5" (unit derived from form) */
  dose: string;
  frequency: FrequencyCode;
  timing: MedicineTiming;
  durationDays: number;
  /** Total quantity to dispense, e.g. "10 tablets" */
  quantity: string;
  /** True once the doctor has typed a quantity manually (stop auto-calculating). */
  quantityEdited?: boolean;
  instructions: string;
  /** Copied from the medicine so allergy checks work on saved prescriptions. */
  allergyClasses?: string[];
  /** Doctor explicitly accepted an allergy-conflict warning for this item. */
  allergyOverride?: boolean;
}

export interface ConsultationVitals {
  bp: string;
  pulse: string;
  tempC: string;
  spo2: string;
  weightKg: string;
}

export interface ConsultationRecord {
  id: string;
  appointmentId: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  tokenNo: string;
  status: 'draft' | 'finalized';
  chiefComplaint: string;
  examinationNotes: string;
  vitals: ConsultationVitals;
  diagnoses: string[];
  prescription: PrescriptionItem[];
  labOrders: string[];
  /** Patient-facing advice & remarks, printed on the prescription. */
  advice: string;
  /** Internal clinical remarks, never shown to the patient. */
  privateRemarks: string;
  followUpDays: number | null;
  updatedAt: string;
  finalizedAt?: string;
  /** ISO date the note was signed */
  finalizedDate?: string;
  /** Incremented on every amendment of a signed note */
  version?: number;
  /** Previous signed versions (most recent last) */
  amendments?: { version: number; at: string; by: string; reason: string; snapshot: Omit<ConsultationRecord, 'amendments'> }[];
  /** Appointment created by the follow-up scheduler */
  followUpAppointmentId?: string;
}

/* ------------------------------------------------------------------ */
/* Messaging                                                           */
/* ------------------------------------------------------------------ */

export interface ChatMessage {
  id: string;
  sender: 'patient' | 'staff';
  senderName: string;
  body: string;
  at: string;
  /** ISO date of the message */
  date: string;
  /** Internal staff note, never visible to the patient */
  internal?: boolean;
  attachments?: { name: string; sizeKb: number }[];
}

export interface Conversation {
  id: string;
  patientId: string;
  patientName: string;
  subject: string;
  topic: 'Appointment' | 'Prescription' | 'Report' | 'Billing' | 'General';
  status: 'open' | 'resolved';
  /** Staff name or "Front Desk"; undefined = unassigned */
  assignedTo?: string;
  isUrgent: boolean;
  unread: boolean;
  appointmentId?: string;
  messages: ChatMessage[];
}

export interface MessageTemplate {
  id: string;
  name: string;
  body: string;
}

export interface Broadcast {
  id: string;
  subject: string;
  body: string;
  channels: ('push' | 'sms' | 'email')[];
  recipientCount: number;
  skippedNoConsent: number;
  sentAt: string;
  sentBy: string;
}

/* ------------------------------------------------------------------ */
/* Reports & test orders                                               */
/* ------------------------------------------------------------------ */

export interface TestOrder {
  id: string;
  patientId: string;
  patientName: string;
  testName: string;
  doctorId: string;
  orderedBy: string;
  orderedDate: string;
  consultationId?: string;
  status: 'ordered' | 'received' | 'reviewed';
  reportId?: string;
}

export interface ClinicReport {
  id: string;
  patientId: string;
  patientName: string;
  title: string;
  type: 'Lab' | 'Imaging' | 'ECG' | 'Discharge summary' | 'Prescription' | 'Other';
  reportDate: string;
  fileName: string;
  fileType: 'pdf' | 'image';
  sizeKb: number;
  /** Object URL for files uploaded in this session (demo storage) */
  fileUrl?: string;
  uploadedBy: string;
  uploadedAt: string;
  orderedBy?: string;
  testOrderId?: string;
  visibleToPatient: boolean;
  status: 'uploaded' | 'reviewed' | 'shared';
  notes?: string;
}

/* ------------------------------------------------------------------ */
/* Waitlist                                                            */
/* ------------------------------------------------------------------ */

export interface WaitlistEntry {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  preferredFrom: string;
  preferredTo: string;
  note?: string;
  status: 'active' | 'offered' | 'booked' | 'expired';
  offeredSlot?: { date: string; time: string; expiresAt: number };
  createdAt: string;
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export interface ClinicSettings {
  name: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  timezone: string;
  language: string;
  workingDays: number[];
  openTime: string;
  closeTime: string;
  cancellationCutoffMin: number;
  noShowGraceMin: number;
  lateArrivalMin: number;
  waitAmberMin: number;
  waitRedMin: number;
  noShowFlagThreshold: number;
  bookingHorizonDays: number;
  minBookingNoticeMin: number;
  waitlistOfferMinutes: number;
  prescriptionHeader: string;
  prescriptionFooter: string;
  sessionTimeoutMin: number;
  timeFormat: '12h' | '24h';
  nameFormat: 'first_last' | 'last_first';
  outOfHoursAutoReply: string;
  responseTimeTarget: string;
}

export interface AppointmentTypeConfig {
  id: string;
  name: Appointment['type'] | string;
  durationMin: number;
  color: string;
  fee: number;
  bookableOnline: boolean;
  allowOverbooking: boolean;
  isActive: boolean;
}

export interface ClinicHoliday {
  id: string;
  date: string;
  name: string;
  recurring: boolean;
}

export type NotificationChannel = 'push' | 'whatsapp' | 'sms' | 'email';

export interface NotificationTemplate {
  id: string;
  key: string;
  label: string;
  channels: NotificationChannel[];
  subject: string;
  body: string;
  isActive: boolean;
}

export interface UserPreferences {
  textSize: 'normal' | 'large';
  highContrast: boolean;
  defaultLanding: string;
  soundOnArrival: boolean;
  notifyChannels: { inApp: boolean; email: boolean; sound: boolean };
  notifyEvents: Record<ClinicNotification['type'], boolean>;
}
