import { Doctor, StaffMember } from '@/types/clinic';

export interface ChecklistItem {
  key: string;
  label: string;
  done: boolean;
  /** Required before the doctor can be activated for bookings. */
  required: boolean;
  hint: string;
  /** Who completes this step. */
  owner: 'admin' | 'doctor';
}

/** Onboarding checklist that gates activating a doctor for bookings. */
export function doctorChecklist(doctor: Doctor, member?: StaffMember): ChecklistItem[] {
  return [
    {
      key: 'invite',
      label: 'Invite accepted',
      done: member?.status === 'active' || (!member && doctor.onboardingStatus !== 'invited'),
      required: true,
      hint: 'The doctor sets a password from the invite email.',
      owner: 'doctor',
    },
    {
      key: 'registration',
      label: 'Registration verified',
      done: doctor.registrationVerified,
      required: true,
      hint: `Check ${doctor.registrationNo || 'the registration number'} with ${doctor.registrationCouncil || 'the medical council'}.`,
      owner: 'admin',
    },
    {
      key: 'profile',
      label: 'Profile completed',
      done: doctor.bio.trim().length >= 30 && doctor.languages.length > 0 && doctor.education.length > 0,
      required: true,
      hint: 'Bio (30+ characters), languages and education — shown to patients in the app.',
      owner: 'doctor',
    },
    {
      key: 'signature',
      label: 'Prescription signature set',
      done: Boolean(doctor.signatureName?.trim()),
      required: true,
      hint: 'Name printed under the signature line of prescriptions.',
      owner: 'doctor',
    },
    {
      key: 'availability',
      label: 'Weekly availability',
      done: doctor.availability.some((a) => a.enabled),
      required: true,
      hint: 'At least one working day so slots can be generated.',
      owner: 'admin',
    },
    {
      key: 'types',
      label: 'Appointment types',
      done: doctor.appointmentTypeIds.length > 0,
      required: true,
      hint: 'Which visit types this doctor offers.',
      owner: 'admin',
    },
    {
      key: 'photo',
      label: 'Profile photo',
      done: Boolean(doctor.avatarUrl),
      required: false,
      hint: 'Optional — initials are shown until a photo is uploaded.',
      owner: 'doctor',
    },
  ];
}

export function onboardingProgress(doctor: Doctor, member?: StaffMember): { done: number; total: number; pct: number } {
  const items = doctorChecklist(doctor, member);
  const done = items.filter((i) => i.done).length;
  return { done, total: items.length, pct: Math.round((done / items.length) * 100) };
}

export const ONBOARDING_STATUS_META: Record<Doctor['onboardingStatus'], { label: string; className: string }> = {
  invited: {
    label: 'Invite sent',
    className: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
  },
  profile_pending: {
    label: 'Setting up',
    className: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
  },
  active: {
    label: 'Active',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
  },
  inactive: {
    label: 'Inactive',
    className: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700',
  },
};
