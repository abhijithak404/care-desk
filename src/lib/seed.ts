/**
 * Synthetic demo clinic. Everything here is generated, deterministic data —
 * no real patients. Builds on the hand-written base records in ./mock-data.
 */
import {
  Appointment,
  AppointmentTypeConfig,
  ClinicHoliday,
  ClinicReport,
  ClinicSettings,
  ConsultationRecord,
  Conversation,
  Doctor,
  MessageTemplate,
  NotificationTemplate,
  Patient,
  PatientConsent,
  PatientVitals,
  PrescriptionItem,
  StaffMember,
  TestOrder,
  UserPreferences,
  WaitlistEntry,
  WeeklyAvailability,
} from '@/types/clinic';
import {
  BASE_APPOINTMENTS,
  BASE_DOCTORS,
  BASE_PATIENTS,
  DEMO_STAFF_USERS,
  INITIAL_CONSULTATIONS as TODAY_CONSULTATIONS,
} from '@/lib/mock-data';
import { INITIAL_FORMULARY, suggestQuantity } from '@/lib/formulary';
import { addDaysISO, minutesToTime, timeToMinutes, todayISO, weekdayOf } from '@/lib/dates';

/* ------------------------------------------------------------------ */
/* Deterministic PRNG                                                  */
/* ------------------------------------------------------------------ */

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261215);
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
const between = (min: number, max: number) => Math.floor(min + rand() * (max - min + 1));

export const TODAY = todayISO();

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export const INITIAL_SETTINGS: ClinicSettings = {
  name: 'Kaveri Family Clinic',
  tagline: 'Family & Specialist Outpatient Care',
  address: '2nd Floor, 14 CMH Road, Indiranagar, Bengaluru, Karnataka 560038',
  phone: '+91 80 4123 7700',
  email: 'frontdesk@kaveri.clinic',
  website: 'kaveri.clinic',
  timezone: 'Asia/Kolkata',
  language: 'English',
  workingDays: [1, 2, 3, 4, 5, 6],
  openTime: '09:00',
  closeTime: '18:00',
  cancellationCutoffMin: 120,
  noShowGraceMin: 15,
  lateArrivalMin: 10,
  waitAmberMin: 20,
  waitRedMin: 40,
  noShowFlagThreshold: 3,
  bookingHorizonDays: 60,
  minBookingNoticeMin: 60,
  waitlistOfferMinutes: 10,
  prescriptionHeader: 'Kaveri Family Clinic · Outpatient Department',
  prescriptionFooter: 'In an emergency call 112, or 108 for an ambulance. This prescription is valid for 30 days.',
  sessionTimeoutMin: 30,
  timeFormat: '12h',
  nameFormat: 'first_last',
  outOfHoursAutoReply:
    'Thanks for your message. The clinic is closed right now — we will reply on the next working day. For emergencies call 112, or 108 for an ambulance.',
  responseTimeTarget: 'Reply within 1 business day',
};

export const INITIAL_APPOINTMENT_TYPES: AppointmentTypeConfig[] = [
  { id: 'type-consult', name: 'Consultation', durationMin: 20, color: '#0f9d8a', fee: 600, bookableOnline: true, allowOverbooking: false, isActive: true },
  { id: 'type-followup', name: 'Follow-up', durationMin: 15, color: '#6366f1', fee: 400, bookableOnline: true, allowOverbooking: true, isActive: true },
  { id: 'type-procedure', name: 'Procedure', durationMin: 30, color: '#f59e0b', fee: 1500, bookableOnline: false, allowOverbooking: false, isActive: true },
  { id: 'type-vaccination', name: 'Vaccination', durationMin: 10, color: '#0ea5e9', fee: 300, bookableOnline: true, allowOverbooking: true, isActive: true },
];

export const DURATION_BY_TYPE: Record<string, number> = Object.fromEntries(
  INITIAL_APPOINTMENT_TYPES.map((t) => [t.name, t.durationMin])
);

const year = TODAY.slice(0, 4);
const nextYear = String(Number(year) + 1);

export const INITIAL_HOLIDAYS: ClinicHoliday[] = [
  { id: 'hol-xmas', date: `${year}-12-25`, name: 'Christmas', recurring: true },
  { id: 'hol-sankranti', date: `${nextYear}-01-14`, name: 'Makara Sankranti', recurring: false },
  { id: 'hol-republic', date: `${nextYear}-01-26`, name: 'Republic Day', recurring: true },
  { id: 'hol-independence', date: `${nextYear}-08-15`, name: 'Independence Day', recurring: true },
  { id: 'hol-gandhi', date: `${nextYear}-10-02`, name: 'Gandhi Jayanti', recurring: true },
  { id: 'hol-rajyotsava', date: `${nextYear}-11-01`, name: 'Kannada Rajyotsava', recurring: true },
  { id: 'hol-staff', date: addDaysISO(TODAY, 18), name: 'Staff training day', recurring: false },
];

/* ------------------------------------------------------------------ */
/* Doctors                                                             */
/* ------------------------------------------------------------------ */

function weekly(
  days: number[],
  start: string,
  end: string,
  breakStart?: string,
  breakEnd?: string,
  overrides: Partial<Record<number, Partial<WeeklyAvailability>>> = {}
): WeeklyAvailability[] {
  return [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    weekday,
    enabled: days.includes(weekday),
    start,
    end,
    breakStart,
    breakEnd,
    ...(overrides[weekday] ?? {}),
  }));
}

const ALL_TYPE_IDS = INITIAL_APPOINTMENT_TYPES.map((t) => t.id);

const DOCTOR_PROFILES: Record<string, Omit<Doctor, keyof (typeof BASE_DOCTORS)[number]>> = {
  'doc-1': {
    email: 'ananya.rao@caredesk.clinic',
    phone: '+91 80 4123 7711',
    gender: 'Female',
    registrationNo: 'KMC-104118',
    registrationCouncil: 'Karnataka Medical Council',
    registrationVerified: true,
    experienceYears: 14,
    languages: ['English', 'Kannada', 'Telugu'],
    consultationFee: 600,
    bio: 'Senior general physician focused on preventive care, asthma and chronic disease management. Believes in clear explanations and shared decisions.',
    education: [
      { degree: 'MBBS', institution: 'Bangalore Medical College and Research Institute', year: '2010' },
      { degree: 'MD, General Medicine', institution: 'St. John’s Medical College, Bengaluru', year: '2013' },
    ],
    acceptsOnlineBooking: true,
    slotMinutes: 15,
    availability: weekly([1, 2, 3, 4, 5, 6], '09:00', '17:00', '13:00', '14:00', { 6: { end: '13:00', breakStart: undefined, breakEnd: undefined } }),
    exceptions: [],
    appointmentTypeIds: ALL_TYPE_IDS,
    overbookingLimit: 2,
    onboardingStatus: 'active',
    joinedAt: '2019-03-04',
    signatureName: 'E. Rao',
  },
  'doc-2': {
    email: 'admin@caredesk.clinic',
    phone: '+91 80 4123 7712',
    gender: 'Male',
    registrationNo: 'KMC-088730',
    registrationCouncil: 'Karnataka Medical Council',
    registrationVerified: true,
    experienceYears: 21,
    languages: ['English', 'Malayalam', 'Hindi'],
    consultationFee: 1000,
    bio: 'Cardiologist and clinic director. Special interest in arrhythmia, hypertension and preventive cardiology.',
    education: [
      { degree: 'MBBS', institution: 'Government Medical College, Thiruvananthapuram', year: '2003' },
      { degree: 'MD, General Medicine', institution: 'Kasturba Medical College, Manipal', year: '2006' },
      { degree: 'DM, Cardiology', institution: 'Sri Jayadeva Institute of Cardiovascular Sciences', year: '2009' },
    ],
    acceptsOnlineBooking: true,
    slotMinutes: 30,
    availability: weekly([1, 2, 3, 4, 5], '09:00', '16:00', '12:30', '13:30'),
    exceptions: [
      { id: 'exc-2-1', date: addDaysISO(TODAY, 3), type: 'modified', start: '09:00', end: '12:30', reason: 'Hospital rounds in the afternoon' },
    ],
    appointmentTypeIds: ['type-consult', 'type-followup', 'type-procedure'],
    overbookingLimit: 1,
    onboardingStatus: 'active',
    joinedAt: '2016-09-12',
    signatureName: 'M. Menon',
  },
  'doc-3': {
    email: 'priya.nair@caredesk.clinic',
    phone: '+91 80 4123 7713',
    gender: 'Female',
    registrationNo: 'KMC-131904',
    registrationCouncil: 'Karnataka Medical Council',
    registrationVerified: true,
    experienceYears: 9,
    languages: ['English', 'Hindi', 'Malayalam'],
    consultationFee: 500,
    bio: 'Pediatrician caring for newborns to teens — growth, vaccinations, allergies and common childhood illness.',
    education: [
      { degree: 'MBBS', institution: 'JIPMER, Puducherry', year: '2015' },
      { degree: 'MD, Paediatrics', institution: 'Indira Gandhi Institute of Child Health, Bengaluru', year: '2018' },
    ],
    acceptsOnlineBooking: true,
    slotMinutes: 15,
    availability: weekly([1, 2, 3, 4, 5, 6], '09:30', '17:30', '13:00', '14:00', { 6: { end: '13:00', breakStart: undefined, breakEnd: undefined } }),
    exceptions: [
      { id: 'exc-3-1', date: addDaysISO(TODAY, 5), type: 'leave', reason: 'Annual leave' },
    ],
    appointmentTypeIds: ALL_TYPE_IDS,
    overbookingLimit: 2,
    onboardingStatus: 'active',
    joinedAt: '2021-06-01',
    signatureName: 'P. Nair',
  },
};

export const INITIAL_DOCTORS: Doctor[] = [
  ...BASE_DOCTORS.map((d) => ({ ...d, ...DOCTOR_PROFILES[d.id] }) as Doctor),
  {
    id: 'doc-4',
    staffUserId: 'staff-doc-4',
    name: 'Dr. Sameer Kulkarni',
    specialty: 'Orthopedics',
    qualifications: 'MBBS, MS (Ortho)',
    room: 'Room 108',
    avatarUrl: '',
    status: 'off_duty',
    avgConsultMinutes: 20,
    maxDailyAppointments: 14,
    bookedCountToday: 0,
    acceptsWalkins: false,
    delayMinutes: 0,
    email: 'sameer.kulkarni@caredesk.clinic',
    phone: '+91 80 4123 7719',
    gender: 'Male',
    registrationNo: 'KMC-145561',
    registrationCouncil: 'Karnataka Medical Council',
    registrationVerified: false,
    experienceYears: 7,
    languages: ['English', 'Marathi', 'Hindi'],
    consultationFee: 800,
    bio: '',
    education: [{ degree: 'MS Orthopaedics', institution: 'B. J. Government Medical College, Pune', year: '2018' }],
    acceptsOnlineBooking: false,
    slotMinutes: 20,
    availability: weekly([1, 3, 5], '10:00', '16:00', '13:00', '13:30'),
    exceptions: [],
    appointmentTypeIds: ['type-consult', 'type-followup', 'type-procedure'],
    overbookingLimit: 0,
    onboardingStatus: 'invited',
    joinedAt: addDaysISO(TODAY, -2),
  },
];

/* ------------------------------------------------------------------ */
/* Staff                                                               */
/* ------------------------------------------------------------------ */

export const INITIAL_STAFF: StaffMember[] = [
  ...DEMO_STAFF_USERS.map((u) => ({ ...u, status: 'active' as const, lastLoginAt: TODAY })),
  {
    id: 'staff-nurse-1',
    fullName: 'Nisha Thomas, RN',
    email: 'nisha.thomas@caredesk.clinic',
    role: 'nurse',
    title: 'Triage Nurse',
    avatarUrl: '',
    twoFactorEnabled: false,
    status: 'active',
    lastLoginAt: TODAY,
  },
  {
    id: 'staff-doc-3',
    fullName: 'Dr. Priya Nair',
    email: 'priya.nair@caredesk.clinic',
    role: 'doctor',
    title: 'Pediatrician',
    avatarUrl: '',
    twoFactorEnabled: true,
    doctorId: 'doc-3',
    status: 'active',
    lastLoginAt: addDaysISO(TODAY, -1),
  },
  {
    id: 'staff-rec-2',
    fullName: 'Rohan Shetty',
    email: 'rohan.shetty@caredesk.clinic',
    role: 'receptionist',
    title: 'Front Desk Associate',
    avatarUrl: '',
    twoFactorEnabled: false,
    status: 'active',
    lastLoginAt: addDaysISO(TODAY, -3),
  },
  {
    id: 'staff-doc-4',
    fullName: 'Dr. Sameer Kulkarni',
    email: 'sameer.kulkarni@caredesk.clinic',
    role: 'doctor',
    title: 'Orthopedic Surgeon',
    avatarUrl: '',
    twoFactorEnabled: false,
    doctorId: 'doc-4',
    status: 'invited',
    invitedAt: addDaysISO(TODAY, -2),
  },
];

/* ------------------------------------------------------------------ */
/* Patients                                                            */
/* ------------------------------------------------------------------ */

function consents(hasApp: boolean, at: string): PatientConsent[] {
  return [
    { type: 'data_storage', granted: true, at, recordedBy: 'Kavya Hegde' },
    { type: 'sms', granted: true, at, recordedBy: 'Kavya Hegde' },
    { type: 'whatsapp', granted: rand() > 0.12, at, recordedBy: 'Kavya Hegde' },
    { type: 'email', granted: rand() > 0.3, at, recordedBy: 'Kavya Hegde' },
    { type: 'push', granted: hasApp, at, recordedBy: 'Kavya Hegde' },
    { type: 'record_sharing', granted: hasApp, at, recordedBy: 'Kavya Hegde' },
  ];
}

function vitalsHistory(base: Patient['vitals'], count: number): (PatientVitals & { date: string })[] {
  if (!base) return [];
  const [sys, dia] = base.bp.split('/').map(Number);
  return Array.from({ length: count }, (_, i) => {
    const monthsAgo = count - i;
    return {
      bp: `${sys + between(-8, 10)}/${dia + between(-6, 6)}`,
      pulse: base.pulse + between(-6, 6),
      tempC: Math.round((36.4 + rand() * 0.6) * 10) / 10,
      spo2: Math.min(100, base.spo2 + between(-1, 1)),
      weightKg: Math.round((base.weightKg + between(-3, 2)) * 10) / 10,
      recordedAt: '10:00',
      date: addDaysISO(TODAY, -monthsAgo * 30 - between(0, 10)),
    };
  });
}

const EXTRA_PATIENTS: [string, number, Patient['sex'], string[], string[]][] = [
  ['Rajesh Kumar', 45, 'Male', [], ['Hypertension']],
  ['Pooja Agarwal', 29, 'Female', [], []],
  ['Aditya Hegde', 8, 'Male', ['Eggs'], ['Eczema']],
  ['Anjali Nair', 36, 'Female', ['Penicillin'], []],
  ['Mahesh Gowda', 62, 'Male', [], ['Type 2 Diabetes', 'Hyperlipidemia']],
  ['Ishita Banerjee', 24, 'Female', [], ['Migraine']],
  ['Joseph D’Souza', 71, 'Male', ['Sulfa drugs'], ['COPD', 'Hypertension']],
  ['Myra Desai', 4, 'Female', [], []],
  ['Farhan Qureshi', 39, 'Male', [], ['GERD']],
  ['Shobha Pillai', 55, 'Female', ['Codeine'], ['Osteoarthritis']],
  ['Harish Chandra', 47, 'Male', [], []],
  ['Neha Gupta', 33, 'Female', [], ['Hypothyroidism']],
  ['Ishaan Malhotra', 12, 'Male', [], ['Asthma']],
  ['Kamala Sundaram', 68, 'Female', ['Ibuprofen'], ['Atrial Fibrillation']],
  ['Anil Bhatt', 51, 'Male', [], ['Hyperlipidemia']],
  ['Fatima Ansari', 42, 'Female', [], []],
  ['Dhruv Saxena', 2, 'Male', [], []],
  ['Sneha Patil', 30, 'Female', [], ['PCOS']],
  ['Venkatesh Iyengar', 58, 'Male', ['Aspirin'], ['Coronary artery disease']],
  ['Zoya Siddiqui', 19, 'Female', [], []],
  ['Vihaan Chopra', 10, 'Male', ['Peanuts'], ['Allergic rhinitis']],
  ['Rekha Menon', 38, 'Female', [], ['Iron deficiency anaemia']],
];

const BLOOD = ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-'];

function dobFromAge(age: number): string {
  const y = Number(TODAY.slice(0, 4)) - age;
  return `${y}-${String(between(1, 12)).padStart(2, '0')}-${String(between(1, 28)).padStart(2, '0')}`;
}

const AREAS = ['3rd Cross, Indiranagar', '5th Main, Jayanagar 4th Block', '12th Main, HSR Layout', 'Koramangala 6th Block', 'Malleshwaram 8th Cross', 'BTM Layout 2nd Stage', 'Whitefield Main Road', 'Basavanagudi'];

/** Synthetic 14-digit ABHA (Ayushman Bharat Health Account) number. */
function abha(i: number): string {
  const d = String(91000000000000 + i * 7_351_234_567).slice(0, 14);
  return `${d.slice(0, 2)}-${d.slice(2, 6)}-${d.slice(6, 10)}-${d.slice(10, 14)}`;
}

export const INITIAL_PATIENTS: Patient[] = [
  ...BASE_PATIENTS.map((p, i) => ({
    ...p,
    dob: dobFromAge(p.age),
    address: `#${12 + i * 17}, ${AREAS[i % AREAS.length]}, Bengaluru 5600${String(10 + i * 3).padStart(2, '0')}`,
    emergencyContactName: p.age < 18 ? 'Parent / guardian' : 'Spouse',
    emergencyContactPhone: `+91 98450 ${String(10000 + i * 3737).slice(0, 5)}`,
    preferredLanguage: ['English', 'Kannada', 'Hindi', 'Tamil'][i % 4],
    idNumber: abha(i),
    isActive: true,
    noShowCount: p.id === 'pat-6' ? 1 : 0,
    consents: consents(p.hasAppAccount, '2025-01-10'),
    registeredAt: '2025-01-10',
    vitalsHistory: vitalsHistory(p.vitals, 5),
    immunizations: p.age < 18 ? [{ name: 'MMR', date: '2024-04-10' }, { name: 'Influenza', date: `${year}-10-02` }] : [{ name: 'Influenza', date: `${year}-10-15` }],
  })),
  ...EXTRA_PATIENTS.map(([fullName, age, sex, allergies, conditions], i) => {
    const hasApp = rand() > 0.35;
    const vitals = {
      bp: `${between(108, 138)}/${between(68, 88)}`,
      pulse: between(62, 92),
      tempC: 36.6,
      spo2: between(96, 99),
      weightKg: age < 12 ? between(12, 38) : between(52, 92),
      recordedAt: '09:30',
    };
    return {
      id: `pat-${9 + i}`,
      patientCode: `CD-P${1300 + i * 7}`,
      fullName,
      age,
      sex,
      phone: `+91 ${between(70000, 99999)} ${between(10000, 99999)}`,
      email: `${fullName.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`,
      bloodGroup: pick(BLOOD),
      allergies,
      chronicConditions: conditions,
      lastVisit: addDaysISO(TODAY, -between(8, 120)),
      tags: [age < 18 ? 'Pediatric' : age >= 65 ? 'Elderly' : 'General', ...(conditions.length ? ['Chronic Care'] : [])],
      hasAppAccount: hasApp,
      vitals,
      vitalsHistory: vitalsHistory(vitals, 4),
      dob: dobFromAge(age),
      address: `#${40 + i * 11}, ${AREAS[(i + 3) % AREAS.length]}, Bengaluru 5600${String(20 + i).padStart(2, '0')}`,
      emergencyContactName: age < 18 ? 'Parent / guardian' : 'Next of kin',
      emergencyContactPhone: `+91 99001 ${String(20000 + i * 4141).slice(0, 5)}`,
      preferredLanguage: pick(['English', 'English', 'Kannada', 'Hindi', 'Tamil', 'Telugu', 'Malayalam']),
      idNumber: i % 3 === 2 ? undefined : abha(i + 20),
      isActive: true,
      noShowCount: i === 6 ? 3 : i % 7 === 0 ? 1 : 0,
      consents: consents(hasApp, '2025-06-01'),
      registeredAt: addDaysISO(TODAY, -between(60, 700)),
      immunizations: [{ name: 'Influenza', date: `${year}-10-20` }],
    } satisfies Patient;
  }),
];

/* ------------------------------------------------------------------ */
/* Appointments: today (hand-written) + generated history & future     */
/* ------------------------------------------------------------------ */

const REASONS: Record<string, string[]> = {
  'doc-1': ['Fever & body ache', 'Persistent cough', 'Diabetes review', 'BP check', 'Annual physical', 'Acid reflux', 'Back pain', 'Fatigue & tiredness', 'Medication refill', 'Sore throat'],
  'doc-2': ['Chest discomfort', 'Palpitations', 'ECG review', 'Hypertension follow-up', 'Lipid profile review', 'Post-procedure review', 'Shortness of breath'],
  'doc-3': ['Routine vaccination', 'Ear pain', 'Growth check', 'Fever in child', 'Rash', 'Cough & cold', 'School physical', 'Allergy review'],
};
const TYPE_WEIGHTS: Appointment['type'][] = ['Consultation', 'Consultation', 'Consultation', 'Follow-up', 'Follow-up', 'Procedure', 'Vaccination'];
const SOURCE_WEIGHTS: Appointment['source'][] = ['app', 'app', 'app', 'app', 'phone', 'phone', 'walkin', 'walkin', 'web'];

function isHoliday(date: string) {
  return INITIAL_HOLIDAYS.some((h) => h.date === date || (h.recurring && h.date.slice(5) === date.slice(5)));
}

function doctorWindow(doc: Doctor, date: string): { start: number; end: number; breaks: [number, number][] } | null {
  const exc = doc.exceptions.find((e) => e.date === date);
  if (exc?.type === 'leave') return null;
  const rule = doc.availability.find((a) => a.weekday === weekdayOf(date));
  if (!rule?.enabled && exc?.type !== 'extra') return null;
  const start = timeToMinutes(exc?.start ?? rule?.start ?? '09:00');
  const end = timeToMinutes(exc?.end ?? rule?.end ?? '17:00');
  const breaks: [number, number][] = rule?.breakStart && rule.breakEnd ? [[timeToMinutes(rule.breakStart), timeToMinutes(rule.breakEnd)]] : [];
  return { start, end, breaks };
}

const todayAppointments: Appointment[] = BASE_APPOINTMENTS.map((a) => ({
  ...a,
  date: TODAY,
  events: [
    { at: addDaysISO(TODAY, -3) + ' 18:20', label: `Booked via ${a.source === 'app' ? 'patient app' : a.source}`, actor: a.source === 'app' ? a.patientName : 'Kavya Hegde' },
    ...(a.status === 'completed' ? [{ at: `${TODAY} ${a.startTime}`, label: 'Visit completed', actor: a.doctorName }] : []),
  ],
  waitedMinutes: a.status === 'completed' ? between(6, 22) : undefined,
  consultMinutes: a.status === 'completed' ? between(10, 22) : undefined,
}));

const generated: Appointment[] = [];
const genConsultations: ConsultationRecord[] = [];
const activeDocs = INITIAL_DOCTORS.filter((d) => d.onboardingStatus === 'active');
const corePatients = INITIAL_PATIENTS.slice(0, 8).map((p) => p.id);

const MEDS_BY_DOC: Record<string, string[]> = {
  'doc-1': ['med-paracetamol-650', 'med-cetirizine-10', 'med-pantoprazole-40', 'med-metformin-500', 'med-amlodipine-5', 'med-azithromycin-500', 'med-dextromethorphan-syr'],
  'doc-2': ['med-atorvastatin-10', 'med-telmisartan-40', 'med-amlodipine-5', 'med-aspirin-75'],
  'doc-3': ['med-paracetamol-syr', 'med-levocetirizine-syr', 'med-ors', 'med-saline-nasal'],
};
const DX_BY_DOC: Record<string, string[]> = {
  'doc-1': ['Viral fever', 'Acute pharyngitis', 'Gastritis / dyspepsia', 'Type 2 diabetes mellitus', 'Essential hypertension', 'Low back pain'],
  'doc-2': ['Essential hypertension', 'Dyslipidaemia', 'Palpitations – benign', 'Atrial fibrillation – rate controlled'],
  'doc-3': ['Viral fever', 'Acute otitis media', 'Allergic rhinitis', 'Routine health check – no abnormality'],
};

let tokenCounter = 200;
for (let offset = -56; offset <= 21; offset++) {
  if (offset === 0) continue;
  const date = addDaysISO(TODAY, offset);
  if (isHoliday(date)) continue;
  for (const doc of activeDocs) {
    const win = doctorWindow(doc, date);
    if (!win) continue;
    const distance = Math.abs(offset);
    const target = offset < 0 ? between(5, 9) : Math.max(1, between(6, 9) - Math.floor(distance / 3));
    const slots: number[] = [];
    for (let m = win.start; m + doc.slotMinutes <= win.end; m += doc.slotMinutes) {
      if (win.breaks.some(([bs, be]) => m < be && m + doc.slotMinutes > bs)) continue;
      slots.push(m);
    }
    const chosen = new Set<number>();
    while (chosen.size < Math.min(target, slots.length)) chosen.add(pick(slots));
    [...chosen].sort((a, b) => a - b).forEach((m, idx) => {
      const patient = doc.id === 'doc-3'
        ? pick(INITIAL_PATIENTS.filter((p) => p.age < 18))
        : pick(INITIAL_PATIENTS.filter((p) => p.age >= 16));
      const type = doc.id === 'doc-3' && rand() < 0.3 ? 'Vaccination' : pick(TYPE_WEIGHTS);
      const source = pick(SOURCE_WEIGHTS);
      let status: Appointment['status'];
      const r = rand();
      if (offset < 0) status = r < 0.82 ? 'completed' : r < 0.9 ? 'no_show' : 'cancelled';
      else status = r < 0.6 ? 'confirmed' : r < 0.95 ? 'scheduled' : 'cancelled';
      const startTime = minutesToTime(m);
      const id = `apt-g${generated.length + 1}`;
      const durationMin = DURATION_BY_TYPE[type] ?? 20;
      const apt: Appointment = {
        id,
        date,
        patientId: patient.id,
        patientName: patient.fullName,
        patientAge: patient.age,
        patientPhone: patient.phone,
        doctorId: doc.id,
        doctorName: doc.name,
        type,
        startTime,
        durationMin,
        status,
        source,
        reason: pick(REASONS[doc.id] ?? ['Consultation']),
        tokenNo: `CD-${++tokenCounter}`,
        priority: patient.age >= 65 ? 'high' : 'normal',
        isFirstVisit: rand() < 0.15,
        events: [{ at: `${addDaysISO(date, -between(1, 6))} 1${between(0, 8)}:${between(10, 59)}`, label: `Booked via ${source === 'app' ? 'patient app' : source}`, actor: source === 'app' ? patient.fullName : 'Kavya Hegde' }],
      };
      if (status === 'completed') {
        apt.waitedMinutes = between(3, 45);
        apt.consultMinutes = Math.max(6, doc.avgConsultMinutes + between(-6, 8));
        apt.events!.push({ at: `${date} ${startTime}`, label: 'Visit completed', actor: doc.name });
        if (corePatients.includes(patient.id) || idx % 3 === 0) {
          const medIds = MEDS_BY_DOC[doc.id] ?? [];
          const items: PrescriptionItem[] = Array.from({ length: between(0, 2) }, (_, k) => {
            const wanted = pick(medIds);
            const med = INITIAL_FORMULARY.find((f) => f.id === wanted)!;
            const base = med.defaultRx ?? { dose: '1', frequency: 'BD' as const, timing: 'After food' as const, durationDays: 5 };
            return {
              id: `rx-${id}-${k}`,
              medicineId: med.id,
              name: med.name,
              generic: med.generic,
              form: med.form,
              strength: med.strength,
              allergyClasses: med.allergyClasses,
              dose: base.dose,
              frequency: base.frequency,
              timing: base.timing,
              durationDays: base.durationDays,
              quantity: suggestQuantity({ form: med.form, dose: base.dose, frequency: base.frequency, durationDays: base.durationDays }),
              instructions: base.instructions ?? '',
            };
          }).filter((it, i2, arr) => arr.findIndex((x) => x.medicineId === it.medicineId) === i2);
          genConsultations.push({
            id: `cons-${id}`,
            appointmentId: id,
            patientId: patient.id,
            patientName: patient.fullName,
            doctorId: doc.id,
            doctorName: doc.name,
            tokenNo: apt.tokenNo,
            status: 'finalized',
            chiefComplaint: apt.reason,
            examinationNotes: 'General examination unremarkable.',
            vitals: patient.vitals
              ? { bp: patient.vitals.bp, pulse: String(patient.vitals.pulse), tempC: String(patient.vitals.tempC), spo2: String(patient.vitals.spo2), weightKg: String(patient.vitals.weightKg) }
              : { bp: '', pulse: '', tempC: '', spo2: '', weightKg: '' },
            diagnoses: [pick(DX_BY_DOC[doc.id] ?? ['Viral fever'])],
            prescription: items,
            labOrders: [],
            advice: 'Plenty of fluids and rest. Return if symptoms worsen.',
            privateRemarks: '',
            followUpDays: rand() < 0.4 ? 14 : null,
            updatedAt: startTime,
            finalizedAt: startTime,
            finalizedDate: date,
          });
        }
      } else if (status === 'no_show') {
        apt.events!.push({ at: `${date} ${minutesToTime(m + 15)}`, label: 'Marked no-show', actor: 'Kavya Hegde' });
      } else if (status === 'cancelled') {
        apt.cancelledReason = pick(['Patient request', 'Patient request', 'Doctor unavailable', 'Other']);
        apt.isLateCancellation = rand() < 0.35;
        apt.events!.push({ at: `${addDaysISO(date, apt.isLateCancellation ? 0 : -1)} 08:${between(10, 59)}`, label: `Cancelled — ${apt.cancelledReason}`, actor: apt.cancelledReason === 'Patient request' ? patient.fullName : 'Kavya Hegde' });
      }
      generated.push(apt);
    });
  }
}

export const INITIAL_APPOINTMENTS: Appointment[] = [...generated, ...todayAppointments].sort(
  (a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)
);

export const INITIAL_CONSULTATIONS: ConsultationRecord[] = [
  ...genConsultations,
  ...TODAY_CONSULTATIONS.map((c) => ({ ...c, finalizedDate: TODAY })),
];

/* ------------------------------------------------------------------ */
/* Waitlist                                                            */
/* ------------------------------------------------------------------ */

export const INITIAL_WAITLIST: WaitlistEntry[] = [
  { id: 'wl-1', patientId: 'pat-13', patientName: 'Rajesh Kumar', doctorId: 'doc-1', preferredFrom: TODAY, preferredTo: addDaysISO(TODAY, 3), note: 'Prefers mornings', status: 'active', createdAt: addDaysISO(TODAY, -1) },
  { id: 'wl-2', patientId: 'pat-20', patientName: 'Myra Desai', doctorId: 'doc-3', preferredFrom: TODAY, preferredTo: addDaysISO(TODAY, 7), note: 'Any slot after school (3 PM+)', status: 'active', createdAt: addDaysISO(TODAY, -2) },
  { id: 'wl-3', patientId: 'pat-17', patientName: 'Mahesh Gowda', doctorId: 'doc-2', preferredFrom: addDaysISO(TODAY, 1), preferredTo: addDaysISO(TODAY, 10), status: 'active', createdAt: TODAY },
];

/* ------------------------------------------------------------------ */
/* Messaging                                                           */
/* ------------------------------------------------------------------ */

export const INITIAL_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-1', patientId: 'pat-8', patientName: 'Lakshmi Iyer', subject: 'Pre-ECG medication question', topic: 'Prescription',
    status: 'open', assignedTo: 'Dr. Vikram Menon', isUrgent: true, unread: true,
    messages: [
      { id: 'm-1-1', sender: 'patient', senderName: 'Lakshmi Iyer', body: 'Hello, I have my ECG follow-up today.', at: '10:02', date: TODAY },
      { id: 'm-1-2', sender: 'patient', senderName: 'Lakshmi Iyer', body: 'Should I pause my morning beta-blocker before today’s follow-up?', at: '10:04', date: TODAY },
      { id: 'm-1-3', sender: 'staff', senderName: 'Kavya Hegde', body: 'Flagged for Dr. Menon — he usually wants it continued, but checking.', at: '10:06', date: TODAY, internal: true },
    ],
  },
  {
    id: 'conv-2', patientId: 'pat-1', patientName: 'Aarav Patel', subject: 'Prescription refill request', topic: 'Prescription',
    status: 'open', assignedTo: 'Dr. Ananya Rao', isUrgent: false, unread: true,
    messages: [
      { id: 'm-2-1', sender: 'patient', senderName: 'Aarav Patel', body: 'My salbutamol inhaler is running low — can I renew during today’s visit?', at: '09:38', date: TODAY },
    ],
  },
  {
    id: 'conv-3', patientId: 'pat-3', patientName: 'Rahul Desai (Guardian)', subject: 'Parking instructions', topic: 'Appointment',
    status: 'open', assignedTo: 'Front Desk', isUrgent: false, unread: false,
    messages: [
      { id: 'm-3-1', sender: 'patient', senderName: 'Rahul Desai (Guardian)', body: 'Is the south clinic entrance open for stroller access today?', at: '09:12', date: TODAY },
    ],
  },
  {
    id: 'conv-4', patientId: 'pat-2', patientName: 'Sunita Sharma', subject: 'Blood test results', topic: 'Report',
    status: 'open', isUrgent: false, unread: true,
    messages: [
      { id: 'm-4-1', sender: 'patient', senderName: 'Sunita Sharma', body: 'Have my HbA1c results come in yet? I did the test two days ago.', at: '08:51', date: TODAY },
    ],
  },
  {
    id: 'conv-5', patientId: 'pat-5', patientName: 'Deepak Joshi', subject: 'Reschedule next week', topic: 'Appointment',
    status: 'resolved', assignedTo: 'Front Desk', isUrgent: false, unread: false,
    messages: [
      { id: 'm-5-1', sender: 'patient', senderName: 'Deepak Joshi', body: 'Can I move my follow-up to Thursday afternoon?', at: '16:40', date: addDaysISO(TODAY, -1) },
      { id: 'm-5-2', sender: 'staff', senderName: 'Kavya Hegde', body: 'Done — you are booked Thursday at 2:30 PM with Dr. Menon. See you then!', at: '16:52', date: addDaysISO(TODAY, -1) },
    ],
  },
  {
    id: 'conv-6', patientId: 'pat-14', patientName: 'Pooja Agarwal', subject: 'Travel vaccination question', topic: 'General',
    status: 'open', isUrgent: false, unread: false,
    messages: [
      { id: 'm-6-1', sender: 'patient', senderName: 'Pooja Agarwal', body: 'I am travelling to Kenya next month. Which vaccines do I need and can I get them here?', at: '18:22', date: addDaysISO(TODAY, -2) },
    ],
  },
];

export const INITIAL_MESSAGE_TEMPLATES: MessageTemplate[] = [
  { id: 'tpl-m-1', name: 'Appointment confirmed', body: 'Hi {patientName}, your appointment is confirmed for {appointmentTime}. Reply here if anything changes.' },
  { id: 'tpl-m-2', name: 'Results under review', body: 'Hi {patientName}, your results have arrived and the doctor is reviewing them. We will message you once they are shared.' },
  { id: 'tpl-m-3', name: 'Refill at visit', body: 'Hi {patientName}, the doctor will review your refill during your visit today.' },
  { id: 'tpl-m-4', name: 'Not for emergencies', body: 'Hi {patientName}, messages are not monitored for emergencies. If this is urgent please call 112 (or 108 for an ambulance) or go to the nearest emergency department.' },
];

/* ------------------------------------------------------------------ */
/* Reports & test orders                                               */
/* ------------------------------------------------------------------ */

export const INITIAL_TEST_ORDERS: TestOrder[] = [
  { id: 'to-1', patientId: 'pat-2', patientName: 'Sunita Sharma', testName: 'HbA1c & Renal Function Panel', doctorId: 'doc-1', orderedBy: 'Dr. Ananya Rao', orderedDate: addDaysISO(TODAY, -2), status: 'ordered' },
  { id: 'to-2', patientId: 'pat-8', patientName: 'Lakshmi Iyer', testName: '48h Holter Monitor Summary', doctorId: 'doc-2', orderedBy: 'Dr. Vikram Menon', orderedDate: addDaysISO(TODAY, -1), status: 'received', reportId: 'rpt-2' },
  { id: 'to-3', patientId: 'pat-4', patientName: 'Meera Krishnan', testName: 'TSH & Free T4 Lab', doctorId: 'doc-1', orderedBy: 'Dr. Ananya Rao', orderedDate: TODAY, status: 'received', reportId: 'rpt-3' },
  { id: 'to-4', patientId: 'pat-17', patientName: 'Mahesh Gowda', testName: 'Lipid profile', doctorId: 'doc-2', orderedBy: 'Dr. Vikram Menon', orderedDate: addDaysISO(TODAY, -6), status: 'ordered' },
];

export const INITIAL_REPORTS: ClinicReport[] = [
  { id: 'rpt-1', patientId: 'pat-1', patientName: 'Aarav Patel', title: 'Spirometry', type: 'Lab', reportDate: addDaysISO(TODAY, -27), fileName: 'spirometry-aarav.pdf', fileType: 'pdf', sizeKb: 412, uploadedBy: 'Nisha Thomas, RN', uploadedAt: addDaysISO(TODAY, -27), orderedBy: 'Dr. Ananya Rao', visibleToPatient: true, status: 'shared', notes: 'Mild obstructive pattern, reversible.' },
  { id: 'rpt-2', patientId: 'pat-8', patientName: 'Lakshmi Iyer', title: '48h Holter Monitor Summary', type: 'ECG', reportDate: TODAY, fileName: 'holter-grace-chen.pdf', fileType: 'pdf', sizeKb: 1840, uploadedBy: 'Kavya Hegde', uploadedAt: TODAY, orderedBy: 'Dr. Vikram Menon', testOrderId: 'to-2', visibleToPatient: false, status: 'uploaded' },
  { id: 'rpt-3', patientId: 'pat-4', patientName: 'Meera Krishnan', title: 'TSH & Free T4 Lab', type: 'Lab', reportDate: TODAY, fileName: 'tsh-meera.pdf', fileType: 'pdf', sizeKb: 220, uploadedBy: 'Kavya Hegde', uploadedAt: TODAY, orderedBy: 'Dr. Ananya Rao', testOrderId: 'to-3', visibleToPatient: false, status: 'uploaded' },
  { id: 'rpt-4', patientId: 'pat-5', patientName: 'Deepak Joshi', title: 'Lipid profile', type: 'Lab', reportDate: addDaysISO(TODAY, -12), fileName: 'lipids-daniel.pdf', fileType: 'pdf', sizeKb: 198, uploadedBy: 'Kavya Hegde', uploadedAt: addDaysISO(TODAY, -12), orderedBy: 'Dr. Vikram Menon', visibleToPatient: true, status: 'shared' },
  { id: 'rpt-5', patientId: 'pat-7', patientName: 'Nikhil Verma', title: 'Vaccination card', type: 'Other', reportDate: addDaysISO(TODAY, -40), fileName: 'vaccine-card-noah.jpg', fileType: 'image', sizeKb: 860, uploadedBy: 'Nisha Thomas, RN', uploadedAt: addDaysISO(TODAY, -40), visibleToPatient: true, status: 'shared' },
  { id: 'rpt-6', patientId: 'pat-2', patientName: 'Sunita Sharma', title: 'Chest X-ray (PA view)', type: 'Imaging', reportDate: addDaysISO(TODAY, -64), fileName: 'cxr-sofia.jpg', fileType: 'image', sizeKb: 2310, uploadedBy: 'Kavya Hegde', uploadedAt: addDaysISO(TODAY, -64), orderedBy: 'Dr. Ananya Rao', visibleToPatient: true, status: 'shared', notes: 'No active lung lesion.' },
  { id: 'rpt-7', patientId: 'pat-19', patientName: 'Joseph D’Souza', title: 'Pulmonary function test', type: 'Lab', reportDate: addDaysISO(TODAY, -3), fileName: 'pft-james.pdf', fileType: 'pdf', sizeKb: 530, uploadedBy: 'Nisha Thomas, RN', uploadedAt: addDaysISO(TODAY, -3), orderedBy: 'Dr. Ananya Rao', visibleToPatient: false, status: 'reviewed' },
];

/* ------------------------------------------------------------------ */
/* Notification templates                                              */
/* ------------------------------------------------------------------ */

export const INITIAL_NOTIFICATION_TEMPLATES: NotificationTemplate[] = [
  { id: 'nt-confirm', key: 'booking_confirmation', label: 'Booking confirmation', channels: ['push', 'whatsapp', 'sms', 'email'], subject: 'Appointment confirmed', body: 'Hi {patientName}, your {appointmentType} with {doctorName} is confirmed for {date} at {time}. Token {token}.', isActive: true },
  { id: 'nt-rem24', key: 'reminder_24h', label: 'Reminder · 24 hours before', channels: ['push', 'whatsapp', 'sms'], subject: 'Appointment tomorrow', body: 'Hi {patientName}, a reminder that you see {doctorName} at {clinicName} tomorrow, {date} at {time}. Reply 1 to confirm or 2 to reschedule.', isActive: true },
  { id: 'nt-rem2', key: 'reminder_2h', label: 'Reminder · 2 hours before', channels: ['push', 'whatsapp'], subject: 'See you soon', body: 'Your appointment with {doctorName} is at {time}. Tap "I\'ve arrived" when you reach the clinic.', isActive: true },
  { id: 'nt-resched', key: 'reschedule', label: 'Rescheduled by clinic', channels: ['push', 'sms'], subject: 'Appointment moved', body: 'Your appointment has moved to {date} at {time} with {doctorName}. Need a different time? Reply or use the app.', isActive: true },
  { id: 'nt-cancel', key: 'cancellation', label: 'Cancelled by clinic', channels: ['push', 'sms'], subject: 'Appointment cancelled', body: 'We are sorry — your appointment on {date} at {time} was cancelled ({reason}). Book a new time in the app.', isActive: true },
  { id: 'nt-delay', key: 'delay_notice', label: 'Doctor delay notice', channels: ['push'], subject: 'Running late', body: '{doctorName} is running about {delayMinutes} minutes late. Your updated estimated time is {time}.', isActive: true },
  { id: 'nt-report', key: 'report_ready', label: 'Report ready', channels: ['push', 'whatsapp', 'email'], subject: 'New report available', body: 'Your {reportTitle} report is ready to view in the CareDesk app.', isActive: true },
  { id: 'nt-summary', key: 'visit_summary', label: 'Visit summary & prescription', channels: ['push', 'email'], subject: 'Your visit summary', body: 'Thanks for visiting {clinicName}. Your visit summary and prescription from {doctorName} are in the app.', isActive: true },
  { id: 'nt-followup', key: 'followup_reminder', label: 'Follow-up reminder', channels: ['push', 'whatsapp', 'sms'], subject: 'Follow-up due', body: 'Hi {patientName}, {doctorName} asked to see you again around {date}. Book your follow-up in the app.', isActive: true },
  { id: 'nt-paylink', key: 'payment_link', label: 'Payment link', channels: ['whatsapp', 'sms'], subject: 'Pay your bill', body: 'Hi {patientName}, your bill {invoiceNo} of {amount} at {clinicName} is ready. Pay securely by UPI or card: {link} (valid till {expiry}).', isActive: true },
  { id: 'nt-receipt', key: 'payment_receipt', label: 'Payment receipt', channels: ['whatsapp', 'sms', 'email'], subject: 'Payment received', body: 'Thank you, {patientName}. We received {amount} for {invoiceNo}. Receipt {receiptNo}.', isActive: true },
];

export const DEFAULT_PREFERENCES: UserPreferences = {
  textSize: 'normal',
  highContrast: false,
  defaultLanding: '/dashboard',
  soundOnArrival: true,
  notifyChannels: { inApp: true, email: false, sound: true },
  notifyEvents: { arrival: true, booking: true, message: true, report: true, delay: true, cancellation: true },
};

/* ------------------------------------------------------------------ */
/* Patient app demo family                                             */
/* Kept out of INITIAL_PATIENTS so the generated history above stays   */
/* identical; ClinicContext merges these in by id.                     */
/* ------------------------------------------------------------------ */

export const FAMILY_PATIENTS: Patient[] = [
  {
    id: 'pat-fam-1',
    patientCode: 'CD-P1611',
    fullName: 'Anaya Patel',
    age: 6,
    sex: 'Female',
    phone: '+91 92340 88123',
    email: '',
    bloodGroup: 'O+',
    allergies: ['Peanuts'],
    chronicConditions: [],
    lastVisit: addDaysISO(TODAY, -34),
    tags: ['Pediatric'],
    hasAppAccount: false,
    dob: `${Number(TODAY.slice(0, 4)) - 6}-03-14`,
    address: '#12, 3rd Cross, Indiranagar, Bengaluru 560010',
    emergencyContactName: 'Aarav Patel (father)',
    emergencyContactPhone: '+91 92340 88123',
    preferredLanguage: 'English',
    guardianPatientId: 'pat-1',
    isActive: true,
    noShowCount: 0,
    consents: (['data_storage', 'sms', 'whatsapp', 'push', 'record_sharing'] as const).map((type) => ({ type, granted: true, at: '2025-02-02', recordedBy: 'Aarav Patel (patient app)' })),
    registeredAt: '2025-02-02',
    immunizations: [{ name: 'MMR (2nd dose)', date: '2024-03-20' }, { name: 'Influenza', date: `${Number(TODAY.slice(0, 4))}-10-08` }],
    vitals: { bp: '—', pulse: 96, tempC: 36.7, spo2: 99, weightKg: 20, recordedAt: '10:30' },
  },
  {
    id: 'pat-fam-2',
    patientCode: 'CD-P1612',
    fullName: 'Ramesh Patel',
    age: 66,
    sex: 'Male',
    phone: '+91 98450 22761',
    email: 'ramesh.patel@example.com',
    bloodGroup: 'B+',
    allergies: ['Sulfa drugs'],
    chronicConditions: ['Type 2 Diabetes', 'Hypertension'],
    lastVisit: addDaysISO(TODAY, -9),
    tags: ['Elderly', 'Chronic Care'],
    hasAppAccount: false,
    dob: `${Number(TODAY.slice(0, 4)) - 66}-08-02`,
    address: '#12, 3rd Cross, Indiranagar, Bengaluru 560010',
    emergencyContactName: 'Aarav Patel (son)',
    emergencyContactPhone: '+91 92340 88123',
    preferredLanguage: 'Kannada',
    isActive: true,
    noShowCount: 0,
    consents: (['data_storage', 'sms', 'whatsapp', 'push', 'record_sharing'] as const).map((type) => ({ type, granted: true, at: '2025-02-02', recordedBy: 'Ramesh Patel' })),
    registeredAt: '2025-02-02',
    vitals: { bp: '138/86', pulse: 78, tempC: 36.6, spo2: 97, weightKg: 72, recordedAt: '11:05' },
    vitalsHistory: [
      { bp: '146/90', pulse: 80, tempC: 36.6, spo2: 97, weightKg: 74, recordedAt: '11:00', date: addDaysISO(TODAY, -120) },
      { bp: '142/88', pulse: 79, tempC: 36.5, spo2: 97, weightKg: 73, recordedAt: '11:00', date: addDaysISO(TODAY, -60) },
      { bp: '138/86', pulse: 78, tempC: 36.6, spo2: 97, weightKg: 72, recordedAt: '11:05', date: addDaysISO(TODAY, -9) },
    ],
  },
];

const famApt = (a: Partial<Appointment> & Pick<Appointment, 'id' | 'date' | 'patientId' | 'doctorId' | 'startTime' | 'status' | 'reason' | 'type' | 'tokenNo'>): Appointment => {
  const p = [...FAMILY_PATIENTS, ...INITIAL_PATIENTS].find((x) => x.id === a.patientId)!;
  const d = INITIAL_DOCTORS.find((x) => x.id === a.doctorId)!;
  return {
    patientName: p.fullName,
    patientAge: p.age,
    patientPhone: p.phone,
    doctorName: d.name,
    durationMin: 20,
    source: 'app',
    priority: 'normal',
    events: [{ at: `${addDaysISO(a.date, -3)} 19:42`, label: 'Booked via patient app', actor: 'Aarav Patel' }],
    ...a,
  };
};

export const FAMILY_APPOINTMENTS: Appointment[] = [
  famApt({ id: 'apt-fam-1', date: addDaysISO(TODAY, -9), patientId: 'pat-fam-2', doctorId: 'doc-1', startTime: '11:00', status: 'completed', type: 'Follow-up', reason: 'Diabetes and BP review', tokenNo: 'CD-071' }),
  famApt({ id: 'apt-fam-2', date: addDaysISO(TODAY, -34), patientId: 'pat-fam-1', doctorId: 'doc-3', startTime: '10:30', status: 'completed', type: 'Consultation', reason: 'Fever and cough', tokenNo: 'CD-044' }),
  famApt({ id: 'apt-fam-3', date: addDaysISO(TODAY, 3), patientId: 'pat-fam-1', doctorId: 'doc-3', startTime: '16:00', status: 'confirmed', type: 'Vaccination', reason: 'Booster dose (DTaP)', tokenNo: 'CD-090', durationMin: 15 }),
  famApt({ id: 'apt-fam-4', date: addDaysISO(TODAY, 12), patientId: 'pat-fam-2', doctorId: 'doc-2', startTime: '11:30', status: 'scheduled', type: 'Consultation', reason: 'ECG and heart check', tokenNo: 'CD-091', durationMin: 30 }),
];

const rxItem = (id: string, name: string, generic: string, strength: string, frequency: PrescriptionItem['frequency'], timing: PrescriptionItem['timing'], durationDays: number, quantity: string, instructions: string): PrescriptionItem => ({
  id, medicineId: `med-${generic.toLowerCase()}`, name, generic, form: 'Tablet', strength, dose: '1', frequency, timing, durationDays, quantity, instructions,
});

export const FAMILY_CONSULTATIONS: ConsultationRecord[] = [
  {
    id: 'cons-apt-fam-1', appointmentId: 'apt-fam-1', patientId: 'pat-fam-2', patientName: 'Ramesh Patel', doctorId: 'doc-1', doctorName: 'Dr. Ananya Rao', tokenNo: 'CD-071',
    status: 'finalized', chiefComplaint: 'Routine diabetes and blood pressure review.', examinationNotes: 'Feet: no ulcers. Mild pedal oedema absent.',
    vitals: { bp: '138/86', pulse: '78', tempC: '36.6', spo2: '97', weightKg: '72' },
    diagnoses: ['Type 2 diabetes mellitus', 'Essential hypertension'],
    prescription: [
      rxItem('rx-fam-1-1', 'Metformin', 'Metformin', '500 mg', 'BD', 'After food', 30, '60 tablets', 'After breakfast and after dinner'),
      rxItem('rx-fam-1-2', 'Amlodipine', 'Amlodipine', '5 mg', 'OD', 'After food', 30, '30 tablets', 'Every morning'),
    ],
    labOrders: ['HbA1c', 'Kidney function test'],
    advice: 'Walk for 30 minutes every day. Cut down on sweets and white rice. Check your sugar before breakfast twice a week and note it in the app.',
    privateRemarks: 'HbA1c 7.6 last quarter. Consider SGLT2i if not at target.',
    followUpDays: 30, updatedAt: '11:22', finalizedAt: '11:22', finalizedDate: addDaysISO(TODAY, -9), version: 1,
  },
  {
    id: 'cons-apt-fam-2', appointmentId: 'apt-fam-2', patientId: 'pat-fam-1', patientName: 'Anaya Patel', doctorId: 'doc-3', doctorName: 'Dr. Priya Nair', tokenNo: 'CD-044',
    status: 'finalized', chiefComplaint: 'Fever for 2 days with a mild cough.', examinationNotes: 'Throat congested. Chest clear.',
    vitals: { bp: '', pulse: '104', tempC: '38.2', spo2: '98', weightKg: '20' },
    diagnoses: ['Viral upper respiratory infection'],
    prescription: [
      { ...rxItem('rx-fam-2-1', 'Paracetamol syrup', 'Paracetamol', '250 mg/5 ml', 'SOS', 'After food', 3, '1 bottle', '5 ml only if temperature is above 38.5°C, at least 6 hours apart'), form: 'Syrup', dose: '5' },
    ],
    labOrders: [],
    advice: 'Plenty of fluids and rest. Come back if the fever lasts more than 3 days or she has trouble breathing.',
    privateRemarks: '',
    followUpDays: null, updatedAt: '10:48', finalizedAt: '10:48', finalizedDate: addDaysISO(TODAY, -34), version: 1,
  },
];
