'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Lock, Save } from 'lucide-react';
import { Alert, Card, CardHeader, FieldError, FieldLabel, Toggle, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { Doctor } from '@/types/clinic';
import {
  AppointmentTypePicker,
  EducationEditor,
  LanguageChips,
  NumberInput,
  PhotoUpload,
  SpecialtyField,
  cleanEducation,
  educationRowErrors,
  rangeError,
} from './DoctorFields';
import { EMAIL_RE } from './doctorUtils';

const BIO_MAX = 600;
const BIO_MIN = 30;

/** Fields only a clinic admin may change. */
const ADMIN_FIELDS = [
  'email',
  'specialty',
  'registrationNo',
  'registrationCouncil',
  'consultationFee',
  'room',
  'avgConsultMinutes',
  'maxDailyAppointments',
  'overbookingLimit',
  'appointmentTypeIds',
] as const;

type Draft = Pick<
  Doctor,
  | 'name'
  | 'avatarUrl'
  | 'gender'
  | 'phone'
  | 'email'
  | 'specialty'
  | 'qualifications'
  | 'registrationNo'
  | 'registrationCouncil'
  | 'experienceYears'
  | 'languages'
  | 'consultationFee'
  | 'bio'
  | 'education'
  | 'signatureName'
  | 'room'
  | 'avgConsultMinutes'
  | 'maxDailyAppointments'
  | 'overbookingLimit'
  | 'acceptsWalkins'
  | 'acceptsOnlineBooking'
  | 'appointmentTypeIds'
>;

function draftOf(d: Doctor): Draft {
  return {
    name: d.name,
    avatarUrl: d.avatarUrl,
    gender: d.gender,
    phone: d.phone,
    email: d.email,
    specialty: d.specialty,
    qualifications: d.qualifications,
    registrationNo: d.registrationNo,
    registrationCouncil: d.registrationCouncil,
    experienceYears: d.experienceYears,
    languages: d.languages,
    consultationFee: d.consultationFee,
    bio: d.bio,
    education: d.education,
    signatureName: d.signatureName ?? '',
    room: d.room,
    avgConsultMinutes: d.avgConsultMinutes,
    maxDailyAppointments: d.maxDailyAppointments,
    overbookingLimit: d.overbookingLimit,
    acceptsWalkins: d.acceptsWalkins,
    acceptsOnlineBooking: d.acceptsOnlineBooking,
    appointmentTypeIds: d.appointmentTypeIds,
  };
}

/**
 * Edit form for a doctor. Admins edit everything; a doctor edits their own
 * personal and patient-facing details; everyone else sees it read-only.
 */
export function DoctorProfileForm({ doctor, isAdmin, isSelf }: { doctor: Doctor; isAdmin: boolean; isSelf: boolean }) {
  const { updateDoctor, staff, allDoctors, appointmentTypes } = useClinic();
  const [draft, setDraft] = useState<Draft>(() => draftOf(doctor));
  const [submitted, setSubmitted] = useState(false);
  const canEditPersonal = isAdmin || isSelf;
  const canEditAdmin = isAdmin;
  const readOnly = !canEditPersonal;

  const saved = useMemo(() => JSON.stringify(draftOf(doctor)), [doctor]);
  const dirty = JSON.stringify(draft) !== saved;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const errors = useMemo(() => {
    const e: Partial<Record<keyof Draft | 'educationRows', string>> = {};
    if (draft.name.trim().replace(/^Dr\.?\s*/i, '').length < 2) e.name = 'Enter the doctor’s full name.';
    const email = draft.email.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) e.email = 'Enter a valid email address.';
    else if (staff.some((s) => s.email.toLowerCase() === email && s.doctorId !== doctor.id)) e.email = 'Another staff account uses this email.';
    if (draft.phone.replace(/\D/g, '').length < 7) e.phone = 'Enter a phone number with at least 7 digits.';
    if (!draft.specialty.trim()) e.specialty = 'Choose a specialty.';
    if (!draft.qualifications.trim()) e.qualifications = 'Add qualifications, e.g. MBBS, MD.';
    if (!draft.registrationNo.trim()) e.registrationNo = 'Registration number is required.';
    else if (
      allDoctors.some(
        (d) => d.id !== doctor.id && d.registrationNo.trim().toLowerCase() === draft.registrationNo.trim().toLowerCase()
      )
    )
      e.registrationNo = 'Another doctor already uses this registration number.';
    if (!draft.registrationCouncil.trim()) e.registrationCouncil = 'Registration council is required.';
    e.experienceYears = rangeError(draft.experienceYears, 0, 70, 'years of experience');
    if (!draft.languages.length) e.languages = 'Add at least one language.';
    e.consultationFee = rangeError(draft.consultationFee, 0, 10000, 'a fee');
    if (draft.bio.length > BIO_MAX) e.bio = `Keep the bio under ${BIO_MAX} characters.`;
    if (Object.keys(educationRowErrors(draft.education)).length) e.educationRows = 'Fix the highlighted education rows.';
    if (!draft.room.trim()) e.room = 'Add a room so patients know where to go.';
    e.avgConsultMinutes = rangeError(draft.avgConsultMinutes, 5, 120, 'minutes');
    e.maxDailyAppointments = rangeError(draft.maxDailyAppointments, 1, 100, 'a number');
    e.overbookingLimit = rangeError(draft.overbookingLimit, 0, 10, 'a number');
    if (!draft.appointmentTypeIds.length) e.appointmentTypeIds = 'Choose at least one appointment type.';
    if (!isAdmin) ADMIN_FIELDS.forEach((k) => delete e[k]);
    (Object.keys(e) as (keyof typeof e)[]).forEach((k) => e[k] === undefined && delete e[k]);
    return e;
  }, [allDoctors, doctor.id, draft, isAdmin, staff]);

  const hasErrors = Object.keys(errors).length > 0;
  const err = (k: keyof typeof errors) => (submitted ? errors[k] : undefined);
  const regChanged = draft.registrationNo.trim() !== doctor.registrationNo || draft.registrationCouncil.trim() !== doctor.registrationCouncil;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (hasErrors) {
      window.setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }
    const personal: Partial<Doctor> = {
      name: draft.name.trim(),
      avatarUrl: draft.avatarUrl,
      gender: draft.gender,
      phone: draft.phone.trim(),
      qualifications: draft.qualifications.trim(),
      experienceYears: draft.experienceYears,
      languages: draft.languages,
      bio: draft.bio.trim(),
      education: cleanEducation(draft.education),
      signatureName: draft.signatureName?.trim() || undefined,
    };
    const admin: Partial<Doctor> = canEditAdmin
      ? {
          email: draft.email.trim().toLowerCase(),
          specialty: draft.specialty.trim(),
          registrationNo: draft.registrationNo.trim(),
          registrationCouncil: draft.registrationCouncil.trim(),
          ...(regChanged ? { registrationVerified: false } : {}),
          consultationFee: draft.consultationFee,
          room: draft.room.trim(),
          avgConsultMinutes: draft.avgConsultMinutes,
          maxDailyAppointments: draft.maxDailyAppointments,
          overbookingLimit: draft.overbookingLimit,
          acceptsWalkins: draft.acceptsWalkins,
          acceptsOnlineBooking: draft.acceptsOnlineBooking,
          appointmentTypeIds: draft.appointmentTypeIds,
        }
      : {};
    updateDoctor(
      doctor.id,
      { ...personal, ...admin },
      isSelf && !isAdmin ? `${doctor.name} updated their profile` : `Updated profile for ${draft.name.trim()}`
    );
    setDraft(draftOf({ ...doctor, ...personal, ...admin }));
    setSubmitted(false);
  };

  const lockNote = (
    <span className="inline-flex items-center gap-1 text-xs font-normal text-[var(--text-muted)]">
      <Lock className="h-3 w-3" aria-hidden="true" />
      Admin only
    </span>
  );

  return (
    <form onSubmit={save} noValidate className="space-y-5">
      {readOnly && (
        <Alert tone="sky" icon={Lock}>
          You can view this profile. Only the doctor and clinic admins can change it.
        </Alert>
      )}
      {submitted && hasErrors && (
        <Alert tone="rose" icon={AlertTriangle}>
          Some details need attention before saving.
        </Alert>
      )}

      <Card>
        <CardHeader title="Personal details" description="Name and photo appear on prescriptions and in the patient app." />
        <div className="mb-5">
          <PhotoUpload name={draft.name} value={draft.avatarUrl} onChange={(v) => set('avatarUrl', v)} disabled={readOnly} />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="pf-name" required>
              Full name
            </FieldLabel>
            <input
              id="pf-name"
              className="field"
              value={draft.name}
              disabled={readOnly}
              autoComplete="name"
              aria-invalid={Boolean(err('name')) || undefined}
              onChange={(e) => set('name', e.target.value)}
            />
            <FieldError>{err('name')}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="pf-gender">Gender</FieldLabel>
            <select
              id="pf-gender"
              className="field"
              value={draft.gender ?? ''}
              disabled={readOnly}
              onChange={(e) => set('gender', (e.target.value || undefined) as Doctor['gender'])}
            >
              <option value="">Prefer not to say</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="pf-email" required hint={!canEditAdmin && !readOnly ? lockNote : undefined}>
              Work email
            </FieldLabel>
            <input
              id="pf-email"
              type="email"
              className="field"
              value={draft.email}
              disabled={!canEditAdmin}
              autoComplete="email"
              aria-invalid={Boolean(err('email')) || undefined}
              onChange={(e) => set('email', e.target.value)}
            />
            <FieldError>{err('email')}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="pf-phone" required>
              Phone
            </FieldLabel>
            <input
              id="pf-phone"
              type="tel"
              className="field"
              value={draft.phone}
              disabled={readOnly}
              autoComplete="tel"
              aria-invalid={Boolean(err('phone')) || undefined}
              onChange={(e) => set('phone', e.target.value)}
            />
            <FieldError>{err('phone')}</FieldError>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Professional" description="Registration details are checked by the clinic before activation." />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="pf-specialty" required hint={!canEditAdmin && !readOnly ? lockNote : undefined}>
              Specialty
            </FieldLabel>
            <SpecialtyField
              id="pf-specialty"
              value={draft.specialty}
              onChange={(v) => set('specialty', v)}
              disabled={!canEditAdmin}
              invalid={Boolean(err('specialty'))}
            />
            <FieldError>{err('specialty')}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="pf-qual" required>
              Qualifications
            </FieldLabel>
            <input
              id="pf-qual"
              className="field"
              value={draft.qualifications}
              disabled={readOnly}
              placeholder="e.g. MBBS, MD (Pediatrics)"
              aria-invalid={Boolean(err('qualifications')) || undefined}
              onChange={(e) => set('qualifications', e.target.value)}
            />
            <FieldError>{err('qualifications')}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="pf-reg" required hint={!canEditAdmin && !readOnly ? lockNote : undefined}>
              Registration number
            </FieldLabel>
            <input
              id="pf-reg"
              className="field font-mono"
              value={draft.registrationNo}
              disabled={!canEditAdmin}
              aria-invalid={Boolean(err('registrationNo')) || undefined}
              onChange={(e) => set('registrationNo', e.target.value)}
            />
            <FieldError>{err('registrationNo')}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="pf-council" required hint={!canEditAdmin && !readOnly ? lockNote : undefined}>
              Registration council
            </FieldLabel>
            <input
              id="pf-council"
              className="field"
              value={draft.registrationCouncil}
              disabled={!canEditAdmin}
              aria-invalid={Boolean(err('registrationCouncil')) || undefined}
              onChange={(e) => set('registrationCouncil', e.target.value)}
            />
            <FieldError>{err('registrationCouncil')}</FieldError>
          </div>
          {canEditAdmin && regChanged && doctor.registrationVerified && (
            <div className="sm:col-span-2">
              <Alert tone="amber" icon={AlertTriangle}>
                Changing the registration details removes the “Verified” status until you check them again.
              </Alert>
            </div>
          )}
          <div>
            <FieldLabel htmlFor="pf-exp" required>
              Years of experience
            </FieldLabel>
            <NumberInput
              id="pf-exp"
              value={draft.experienceYears}
              onChange={(v) => set('experienceYears', v)}
              min={0}
              max={70}
              suffix="years"
              disabled={readOnly}
              invalid={Boolean(err('experienceYears'))}
            />
            <FieldError>{err('experienceYears')}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="pf-sign" hint="Printed under the signature line">
              Signature name
            </FieldLabel>
            <input
              id="pf-sign"
              className="field"
              value={draft.signatureName ?? ''}
              disabled={readOnly}
              placeholder="e.g. S. Okafor"
              onChange={(e) => set('signatureName', e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <FieldLabel htmlFor="pf-lang" required>
              Languages spoken
            </FieldLabel>
            <LanguageChips
              id="pf-lang"
              value={draft.languages}
              onChange={(v) => set('languages', v)}
              disabled={readOnly}
              invalid={Boolean(err('languages'))}
            />
            <FieldError>{err('languages')}</FieldError>
          </div>
          <div className="sm:col-span-2">
            <FieldLabel
              htmlFor="pf-bio"
              hint={
                <span className={cx('tabular-nums', draft.bio.length > BIO_MAX && 'text-rose-600 dark:text-rose-400')}>
                  {draft.bio.length}/{BIO_MAX}
                </span>
              }
            >
              Bio (shown to patients)
            </FieldLabel>
            <textarea
              id="pf-bio"
              rows={4}
              className="field h-auto py-2"
              value={draft.bio}
              disabled={readOnly}
              placeholder="A few friendly sentences about your focus and approach."
              aria-invalid={Boolean(err('bio')) || undefined}
              aria-describedby="pf-bio-help"
              onChange={(e) => set('bio', e.target.value)}
            />
            <FieldError>{err('bio')}</FieldError>
            {!err('bio') && draft.bio.trim().length < BIO_MIN && !readOnly && (
              <p id="pf-bio-help" className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                At least {BIO_MIN} characters are needed to complete onboarding.
              </p>
            )}
          </div>
          <div className="sm:col-span-2">
            <span className="mb-1.5 block text-sm font-semibold text-[var(--text-primary)]">Education</span>
            <EducationEditor value={draft.education} onChange={(v) => set('education', v)} disabled={readOnly} showErrors={submitted} />
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Practice settings"
          description="How the doctor is booked at the front desk and in the patient app."
          actions={!canEditAdmin ? lockNote : undefined}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <FieldLabel htmlFor="pf-room" required>
              Room
            </FieldLabel>
            <input
              id="pf-room"
              className="field"
              value={draft.room}
              disabled={!canEditAdmin}
              aria-invalid={Boolean(err('room')) || undefined}
              onChange={(e) => set('room', e.target.value)}
            />
            <FieldError>{err('room')}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="pf-fee" required>
              Consultation fee
            </FieldLabel>
            <NumberInput
              id="pf-fee"
              value={draft.consultationFee}
              onChange={(v) => set('consultationFee', v)}
              min={0}
              prefix="$"
              disabled={!canEditAdmin}
              invalid={Boolean(err('consultationFee'))}
            />
            <FieldError>{err('consultationFee')}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="pf-avg" required>
              Average consult
            </FieldLabel>
            <NumberInput
              id="pf-avg"
              value={draft.avgConsultMinutes}
              onChange={(v) => set('avgConsultMinutes', v)}
              min={5}
              max={120}
              suffix="min"
              disabled={!canEditAdmin}
              invalid={Boolean(err('avgConsultMinutes'))}
            />
            <FieldError>{err('avgConsultMinutes')}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="pf-max" required>
              Max appointments / day
            </FieldLabel>
            <NumberInput
              id="pf-max"
              value={draft.maxDailyAppointments}
              onChange={(v) => set('maxDailyAppointments', v)}
              min={1}
              max={100}
              disabled={!canEditAdmin}
              invalid={Boolean(err('maxDailyAppointments'))}
            />
            <FieldError>{err('maxDailyAppointments')}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="pf-over" hint="Extra bookings per slot">
              Overbooking limit
            </FieldLabel>
            <NumberInput
              id="pf-over"
              value={draft.overbookingLimit}
              onChange={(v) => set('overbookingLimit', v)}
              min={0}
              max={10}
              disabled={!canEditAdmin}
              invalid={Boolean(err('overbookingLimit'))}
            />
            <FieldError>{err('overbookingLimit')}</FieldError>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border-subtle)] p-4 sm:grid-cols-2">
          <Toggle
            checked={draft.acceptsWalkins}
            onChange={(v) => set('acceptsWalkins', v)}
            disabled={!canEditAdmin}
            label="Accepts walk-ins"
            description="Front desk can add same-day walk-ins to the queue."
          />
          <Toggle
            checked={draft.acceptsOnlineBooking}
            onChange={(v) => set('acceptsOnlineBooking', v)}
            disabled={!canEditAdmin}
            label="Online booking"
            description="Patients can book this doctor in the app."
          />
        </div>
        <div className="mt-5">
          <AppointmentTypePicker
            legend="Appointment types offered"
            types={appointmentTypes}
            value={draft.appointmentTypeIds}
            onChange={(v) => set('appointmentTypeIds', v)}
            disabled={!canEditAdmin}
            invalid={Boolean(err('appointmentTypeIds'))}
          />
          <FieldError>{err('appointmentTypeIds')}</FieldError>
        </div>
      </Card>

      {!readOnly && (
        <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-end gap-2 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-3 shadow-sm backdrop-blur">
          <span className={cx('mr-auto pl-2 text-xs font-medium', dirty ? 'text-amber-700 dark:text-amber-300' : 'text-[var(--text-muted)]')}>
            {dirty ? 'Unsaved changes' : 'All changes saved'}
          </span>
          <button
            type="button"
            className="btn-secondary h-10 px-4 text-sm"
            disabled={!dirty}
            onClick={() => {
              setDraft(draftOf(doctor));
              setSubmitted(false);
            }}
          >
            Discard
          </button>
          <button type="submit" className="btn-primary h-10 px-4 text-sm" disabled={!dirty}>
            <Save className="h-4 w-4" aria-hidden="true" />
            Save profile
          </button>
        </div>
      )}
    </form>
  );
}
