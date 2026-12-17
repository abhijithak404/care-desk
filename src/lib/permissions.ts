import { AppointmentStatus, BookingSource, UserRole } from '@/types/clinic';

export interface RolePermissions {
  canViewAllDoctors: boolean;
  canManageQueue: boolean;
  canCreateAppointments: boolean;
  canViewClinicalNotes: boolean;
  canWriteConsultation: boolean;
  canViewFullAnalytics: boolean;
  canManageSettings: boolean;
  canViewAuditLog: boolean;
  /** Invite / deactivate staff, change roles */
  canManageStaff: boolean;
  /** Onboard doctors, verify registrations, edit any doctor's profile & availability */
  canManageDoctors: boolean;
  /** Upload reports & documents */
  canUploadReports: boolean;
  /** Review / share reports with patients */
  canReviewReports: boolean;
  /** Reply to patient messages */
  canReplyMessages: boolean;
  /** Send broadcast announcements */
  canBroadcast: boolean;
  /** Edit patient demographics & consents */
  canEditPatients: boolean;
  /** Merge / deactivate patient records */
  canMergePatients: boolean;
  /** Record vitals */
  canRecordVitals: boolean;
  /** Create invoices and take payments */
  canBill: boolean;
  /** Refund payments, void paid invoices, give discounts above the staff limit, edit the price list */
  canManageBilling: boolean;
  /** Roles this role can start a direct chat with in Team chat. */
  messageRoles: UserRole[];
  /** Post in announcement channels (All staff). */
  canAnnounce: boolean;
  /** Mark own leave and breaks (doctors) — admins can always mark for any doctor. */
  canMarkOwnLeave: boolean;
  /** Send WhatsApp/SMS reminders and payment links to patients. */
  canSendPatientMessages: boolean;
  /** Analytics scope */
  analyticsScope: 'full' | 'operational' | 'own' | 'none';
  landingRoute: string;
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  admin: {
    canViewAllDoctors: true,
    canManageQueue: true,
    canCreateAppointments: true,
    canViewClinicalNotes: true,
    canWriteConsultation: false,
    canViewFullAnalytics: true,
    canManageSettings: true,
    canViewAuditLog: true,
    canManageStaff: true,
    canManageDoctors: true,
    canUploadReports: true,
    canReviewReports: true,
    canReplyMessages: true,
    canBroadcast: true,
    canEditPatients: true,
    canMergePatients: true,
    canRecordVitals: true,
    canBill: true,
    canManageBilling: true,
    messageRoles: ['admin', 'receptionist', 'doctor', 'nurse'],
    canAnnounce: true,
    canMarkOwnLeave: true,
    canSendPatientMessages: true,
    analyticsScope: 'full',
    landingRoute: '/dashboard',
  },
  receptionist: {
    canViewAllDoctors: true,
    canManageQueue: true,
    canCreateAppointments: true,
    canViewClinicalNotes: false,
    canWriteConsultation: false,
    canViewFullAnalytics: false,
    canManageSettings: false,
    canViewAuditLog: false,
    canManageStaff: false,
    canManageDoctors: false,
    canUploadReports: true,
    canReviewReports: false,
    canReplyMessages: true,
    canBroadcast: true,
    canEditPatients: true,
    canMergePatients: false,
    canRecordVitals: false,
    canBill: true,
    canManageBilling: false,
    messageRoles: ['admin', 'doctor', 'nurse', 'receptionist'],
    canAnnounce: false,
    canMarkOwnLeave: false,
    canSendPatientMessages: true,
    analyticsScope: 'operational',
    landingRoute: '/calendar',
  },
  doctor: {
    canViewAllDoctors: false,
    canManageQueue: true,
    canCreateAppointments: true,
    canViewClinicalNotes: true,
    canWriteConsultation: true,
    canViewFullAnalytics: false,
    canManageSettings: false,
    canViewAuditLog: false,
    canManageStaff: false,
    canManageDoctors: false,
    canUploadReports: true,
    canReviewReports: true,
    canReplyMessages: true,
    canBroadcast: false,
    canEditPatients: true,
    canMergePatients: false,
    canRecordVitals: true,
    canBill: false,
    canManageBilling: false,
    messageRoles: ['admin', 'nurse'],
    canAnnounce: false,
    canMarkOwnLeave: true,
    canSendPatientMessages: false,
    analyticsScope: 'own',
    landingRoute: '/dashboard',
  },
  nurse: {
    canViewAllDoctors: true,
    canManageQueue: true,
    canCreateAppointments: false,
    canViewClinicalNotes: false,
    canWriteConsultation: false,
    canViewFullAnalytics: false,
    canManageSettings: false,
    canViewAuditLog: false,
    canManageStaff: false,
    canManageDoctors: false,
    canUploadReports: true,
    canReviewReports: false,
    canReplyMessages: false,
    canBroadcast: false,
    canEditPatients: false,
    canMergePatients: false,
    canRecordVitals: true,
    canBill: false,
    canManageBilling: false,
    messageRoles: ['admin', 'doctor', 'receptionist', 'nurse'],
    canAnnounce: false,
    canMarkOwnLeave: false,
    canSendPatientMessages: false,
    analyticsScope: 'none',
    landingRoute: '/queue',
  },
};

export interface StatusVisualConfig {
  label: string;
  iconName:
    | 'clock'
    | 'check-circle'
    | 'hourglass'
    | 'stethoscope'
    | 'check'
    | 'user-x'
    | 'x-circle'
    | 'calendar-sync';
  bgClass: string;
  textClass: string;
  borderClass: string;
  dotClass: string;
}

export const STATUS_META: Record<AppointmentStatus, StatusVisualConfig> = {
  scheduled: {
    label: 'Scheduled',
    iconName: 'clock',
    bgClass: 'bg-sky-50 dark:bg-sky-950/50',
    textClass: 'text-sky-700 dark:text-sky-300',
    borderClass: 'border-sky-200 dark:border-sky-800/60',
    dotClass: 'bg-sky-500',
  },
  confirmed: {
    label: 'Confirmed',
    iconName: 'check-circle',
    bgClass: 'bg-teal-50 dark:bg-teal-950/50',
    textClass: 'text-teal-700 dark:text-teal-300',
    borderClass: 'border-teal-200 dark:border-teal-800/60',
    dotClass: 'bg-teal-500',
  },
  checked_in: {
    label: 'Checked in',
    iconName: 'hourglass',
    bgClass: 'bg-amber-50 dark:bg-amber-950/50',
    textClass: 'text-amber-700 dark:text-amber-300',
    borderClass: 'border-amber-200 dark:border-amber-800/60',
    dotClass: 'bg-amber-500',
  },
  waiting: {
    label: 'Waiting',
    iconName: 'hourglass',
    bgClass: 'bg-amber-50 dark:bg-amber-950/50',
    textClass: 'text-amber-700 dark:text-amber-300',
    borderClass: 'border-amber-200 dark:border-amber-800/60',
    dotClass: 'bg-amber-500',
  },
  in_consultation: {
    label: 'In consultation',
    iconName: 'stethoscope',
    bgClass: 'bg-violet-50 dark:bg-violet-950/50',
    textClass: 'text-violet-700 dark:text-violet-300',
    borderClass: 'border-violet-200 dark:border-violet-800/60',
    dotClass: 'bg-violet-500',
  },
  completed: {
    label: 'Completed',
    iconName: 'check',
    bgClass: 'bg-emerald-50 dark:bg-emerald-950/50',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    borderClass: 'border-emerald-200 dark:border-emerald-800/60',
    dotClass: 'bg-emerald-500',
  },
  no_show: {
    label: 'No-show',
    iconName: 'user-x',
    bgClass: 'bg-slate-100 dark:bg-slate-800/70',
    textClass: 'text-slate-600 dark:text-slate-300',
    borderClass: 'border-slate-200 dark:border-slate-700',
    dotClass: 'bg-slate-400',
  },
  cancelled: {
    label: 'Cancelled',
    iconName: 'x-circle',
    bgClass: 'bg-rose-50 dark:bg-rose-950/40',
    textClass: 'text-rose-700 dark:text-rose-300',
    borderClass: 'border-rose-200 dark:border-rose-800/60',
    dotClass: 'bg-rose-500',
  },
  rescheduled: {
    label: 'Rescheduled',
    iconName: 'calendar-sync',
    bgClass: 'bg-indigo-50 dark:bg-indigo-950/50',
    textClass: 'text-indigo-700 dark:text-indigo-300',
    borderClass: 'border-indigo-200 dark:border-indigo-800/60',
    dotClass: 'bg-indigo-500',
  },
};

export const SOURCE_META: Record<BookingSource, { label: string; short: string }> = {
  app: { label: 'Patient App', short: 'App' },
  walkin: { label: 'Walk-in', short: 'Walk-in' },
  phone: { label: 'Phone Call', short: 'Phone' },
  web: { label: 'Web Portal', short: 'Web' },
};

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 10) {
    return 'Password must be at least 10 characters long.';
  }
  if (!/[a-zA-Z]/.test(password)) {
    return 'Password must include at least one letter.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must include at least one number.';
  }
  return null;
}

/** Labels for the roles & permissions screen, grouped. Order is display order. */
export const PERMISSION_GROUPS: { title: string; items: { key: keyof RolePermissions; label: string; hint: string }[] }[] = [
  {
    title: 'Scheduling & front desk',
    items: [
      { key: 'canCreateAppointments', label: 'Book & change appointments', hint: 'Create, reschedule and cancel appointments.' },
      { key: 'canManageQueue', label: 'Run the live queue', hint: 'Check in, call next and reorder patients.' },
      { key: 'canViewAllDoctors', label: 'See every doctor’s schedule', hint: 'Off = only their own schedule.' },
    ],
  },
  {
    title: 'Patients & clinical',
    items: [
      { key: 'canEditPatients', label: 'Edit patient details', hint: 'Demographics, contacts and consents.' },
      { key: 'canMergePatients', label: 'Merge & deactivate patients', hint: 'Combine duplicate records.' },
      { key: 'canRecordVitals', label: 'Record vitals', hint: 'BP, pulse, temperature, SpO₂, weight.' },
      { key: 'canViewClinicalNotes', label: 'Read clinical notes', hint: 'Consultation notes and prescriptions.' },
      { key: 'canWriteConsultation', label: 'Write consultations & prescriptions', hint: 'Doctors only in most clinics.' },
      { key: 'canUploadReports', label: 'Upload reports', hint: 'Lab and imaging files.' },
      { key: 'canReviewReports', label: 'Review & share reports', hint: 'Mark reviewed and share with patients.' },
    ],
  },
  {
    title: 'Messaging',
    items: [
      { key: 'canReplyMessages', label: 'Reply to patient messages', hint: 'Patient inbox in Messages.' },
      { key: 'canSendPatientMessages', label: 'Send WhatsApp / SMS', hint: 'Reminders and payment links to patients.' },
      { key: 'canBroadcast', label: 'Send patient broadcasts', hint: 'Announcements to many patients at once.' },
      { key: 'canAnnounce', label: 'Post staff announcements', hint: 'Write in the All staff channel.' },
    ],
  },
  {
    title: 'Billing',
    items: [
      { key: 'canBill', label: 'Create invoices & take payments', hint: 'Also void unpaid invoices and close the day.' },
      { key: 'canManageBilling', label: 'Refunds, big discounts & price list', hint: 'Usually admins only.' },
    ],
  },
  {
    title: 'Doctors & administration',
    items: [
      { key: 'canMarkOwnLeave', label: 'Mark own leave & breaks', hint: 'Doctors set their own time off.' },
      { key: 'canManageDoctors', label: 'Onboard & manage doctors', hint: 'Profiles, availability, leave for any doctor.' },
      { key: 'canManageStaff', label: 'Manage staff & roles', hint: 'Invite, deactivate, change roles and permissions.' },
      { key: 'canManageSettings', label: 'Clinic settings', hint: 'Clinic profile, policies, templates, integrations.' },
      { key: 'canViewAuditLog', label: 'View audit log', hint: 'Who did what, and when.' },
      { key: 'canViewFullAnalytics', label: 'Full analytics', hint: 'All doctors and revenue.' },
    ],
  },
];

/** Permissions an admin can never lose (prevents locking everyone out). */
export const LOCKED_ADMIN_PERMISSIONS: (keyof RolePermissions)[] = ['canManageStaff', 'canManageSettings'];

export const ROLE_LABEL: Record<UserRole, string> = {
  admin: 'Admin',
  receptionist: 'Receptionist',
  doctor: 'Doctor',
  nurse: 'Nurse',
};
