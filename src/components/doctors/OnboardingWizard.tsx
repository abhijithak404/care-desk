'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Briefcase,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardList,
  Mail,
  Pencil,
  Send,
  ShieldAlert,
  UserRound,
  UserPlus,
} from 'lucide-react';
import { Alert, Avatar, Card, FieldError, FieldLabel, PageHeader, Pill, Toggle, cx } from '@/components/ui/primitives';
import { PageFrame } from '@/components/workspace/WorkspaceProvider';
import { useBilling } from '@/context/BillingContext';
import { DoctorOnboardingInput, useClinic } from '@/context/ClinicContext';
import { WEEKDAY_SHORT, formatTime12 } from '@/lib/dates';
import { Doctor, WeeklyAvailability } from '@/types/clinic';
import { AvailabilityEditor } from './AvailabilityEditor';
import {
  AppointmentTypePicker,
  CopyField,
  EducationEditor,
  EducationRow,
  LanguageChips,
  NumberInput,
  PhotoUpload,
  ProgressBar,
  SpecialtyField,
  cleanEducation,
  educationRowErrors,
  rangeError,
} from './DoctorFields';
import { AVAILABILITY_PRESETS, EMAIL_RE, SLOT_LENGTHS, absoluteLink, defaultWeek, validateAvailability, weeklyHours, withDrPrefix } from './doctorUtils';

const STEPS = [
  { key: 'personal', label: 'Personal', icon: UserRound },
  { key: 'professional', label: 'Professional', icon: BadgeCheck },
  { key: 'practice', label: 'Practice', icon: Briefcase },
  { key: 'availability', label: 'Availability', icon: CalendarClock },
  { key: 'review', label: 'Review & invite', icon: Send },
] as const;

const BIO_MIN = 30;
const BIO_MAX = 600;

interface WizardForm {
  name: string;
  email: string;
  phone: string;
  gender: Doctor['gender'] | '';
  avatarUrl: string;
  specialty: string;
  qualifications: string;
  registrationNo: string;
  registrationCouncil: string;
  registrationVerified: boolean;
  experienceYears: number;
  languages: string[];
  education: EducationRow[];
  bio: string;
  room: string;
  consultationFee: number;
  appointmentTypeIds: string[];
  slotMinutes: number;
  avgConsultMinutes: number;
  maxDailyAppointments: number;
  overbookingLimit: number;
  acceptsWalkins: boolean;
  acceptsOnlineBooking: boolean;
  availability: WeeklyAvailability[];
}

function blankForm(typeIds: string[]): WizardForm {
  return {
    name: '',
    email: '',
    phone: '',
    gender: '',
    avatarUrl: '',
    specialty: '',
    qualifications: '',
    registrationNo: '',
    registrationCouncil: '',
    registrationVerified: false,
    experienceYears: NaN,
    languages: ['English'],
    education: [{ degree: '', institution: '', year: '' }],
    bio: '',
    room: '',
    consultationFee: NaN,
    appointmentTypeIds: typeIds,
    slotMinutes: 15,
    avgConsultMinutes: 15,
    maxDailyAppointments: 20,
    overbookingLimit: 1,
    acceptsWalkins: true,
    acceptsOnlineBooking: true,
    availability: defaultWeek(),
  };
}

type Errors = Partial<Record<string, string>>;

export function OnboardingWizard() {
  return (
    <PageFrame access={(p) => p.canManageDoctors}>
      <WizardView />
    </PageFrame>
  );
}

function WizardView() {
  const router = useRouter();
  const { staff, allDoctors, appointmentTypes, settings, onboardDoctor } = useClinic();
  const defaultTypes = useMemo(
    () => appointmentTypes.filter((t) => t.isActive && ['Consultation', 'Follow-up'].includes(String(t.name))).map((t) => t.id),
    [appointmentTypes]
  );
  const [initial, setInitial] = useState(() => blankForm(defaultTypes));
  const [form, setForm] = useState<WizardForm>(initial);
  const [step, setStep] = useState(0);
  const [maxReached, setMaxReached] = useState(0);
  const [showErrors, setShowErrors] = useState<Record<number, boolean>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<{ doctor: Doctor; inviteLink: string } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const dirty = !result && JSON.stringify(form) !== JSON.stringify(initial);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = <K extends keyof WizardForm>(key: K, value: WizardForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  const validate = (i: number): Errors => {
    const e: Errors = {};
    if (i === 0) {
      if (form.name.trim().replace(/^Dr\.?\s*/i, '').length < 3) e.name = 'Enter the doctor’s full name.';
      const email = form.email.trim().toLowerCase();
      if (!EMAIL_RE.test(email)) e.email = 'Enter a valid email address — the invite is sent here.';
      else if (staff.some((s) => s.email.toLowerCase() === email)) e.email = 'A staff account with this email already exists.';
      if (form.phone.replace(/\D/g, '').length < 7) e.phone = 'Enter a phone number with at least 7 digits.';
    }
    if (i === 1) {
      if (!form.specialty.trim()) e.specialty = 'Choose a specialty.';
      if (!form.qualifications.trim()) e.qualifications = 'Add qualifications, e.g. MBBS, MD.';
      if (!form.registrationNo.trim()) e.registrationNo = 'Registration number is required.';
      else if (allDoctors.some((d) => d.registrationNo.trim().toLowerCase() === form.registrationNo.trim().toLowerCase()))
        e.registrationNo = 'Another doctor already uses this registration number.';
      if (!form.registrationCouncil.trim()) e.registrationCouncil = 'Registration council is required.';
      const exp = rangeError(form.experienceYears, 0, 70, 'years of experience');
      if (exp) e.experienceYears = exp;
      if (!form.languages.length) e.languages = 'Add at least one language.';
      if (Object.keys(educationRowErrors(form.education)).length) e.education = 'Fix the highlighted education rows.';
      if (form.bio.length > BIO_MAX) e.bio = `Keep the bio under ${BIO_MAX} characters.`;
    }
    if (i === 2) {
      if (!form.room.trim()) e.room = 'Add a room so patients know where to go.';
      const fee = rangeError(form.consultationFee, 0, 10000, 'a fee');
      if (fee) e.consultationFee = fee;
      if (!form.appointmentTypeIds.length) e.appointmentTypeIds = 'Choose at least one appointment type.';
      const avg = rangeError(form.avgConsultMinutes, 5, 120, 'minutes');
      if (avg) e.avgConsultMinutes = avg;
      const max = rangeError(form.maxDailyAppointments, 1, 100);
      if (max) e.maxDailyAppointments = max;
      const over = rangeError(form.overbookingLimit, 0, 10);
      if (over) e.overbookingLimit = over;
    }
    if (i === 3) {
      const v = validateAvailability(form.availability);
      if (v.general) e.availability = v.general;
      else if (Object.keys(v.days).length) e.availability = 'Fix the highlighted days.';
    }
    return e;
  };

  const errors = validate(step);
  const err = (k: string) => (showErrors[step] ? errors[k] : undefined);
  const stepValid = (i: number) => Object.keys(validate(i)).length === 0;

  const focusHeading = () => window.setTimeout(() => headingRef.current?.focus(), 0);

  const goTo = (i: number) => {
    setStep(i);
    setMaxReached((m) => Math.max(m, i));
    focusHeading();
  };

  const next = () => {
    if (Object.keys(errors).length) {
      setShowErrors((s) => ({ ...s, [step]: true }));
      window.setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }
    goTo(step + 1);
  };

  const canJumpTo = (i: number) => i <= maxReached && Array.from({ length: i }, (_, k) => k).every(stepValid);

  const submit = () => {
    for (let i = 0; i < 4; i++) {
      if (!stepValid(i)) {
        setShowErrors((s) => ({ ...s, [i]: true }));
        goTo(i);
        return;
      }
    }
    const input: DoctorOnboardingInput = {
      name: withDrPrefix(form.name),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      gender: form.gender || undefined,
      specialty: form.specialty.trim(),
      qualifications: form.qualifications.trim(),
      registrationNo: form.registrationNo.trim(),
      registrationCouncil: form.registrationCouncil.trim(),
      registrationVerified: form.registrationVerified,
      experienceYears: form.experienceYears,
      languages: form.languages,
      consultationFee: form.consultationFee,
      bio: form.bio.trim(),
      education: cleanEducation(form.education),
      room: form.room.trim(),
      avatarUrl: form.avatarUrl || undefined,
      slotMinutes: form.slotMinutes,
      avgConsultMinutes: form.avgConsultMinutes,
      maxDailyAppointments: form.maxDailyAppointments,
      overbookingLimit: form.overbookingLimit,
      acceptsWalkins: form.acceptsWalkins,
      acceptsOnlineBooking: form.acceptsOnlineBooking,
      availability: form.availability.map((r) =>
        r.breakStart && r.breakEnd ? r : { weekday: r.weekday, enabled: r.enabled, start: r.start, end: r.end }
      ),
      appointmentTypeIds: form.appointmentTypeIds,
      title: form.specialty.trim(),
    };
    const res = onboardDoctor(input);
    if (!res.ok || !res.doctor) {
      const message = res.error ?? 'Could not send the invite. Try again.';
      setSubmitError(message);
      if (/email/i.test(message)) {
        setShowErrors((s) => ({ ...s, 0: true }));
        goTo(0);
      } else if (/registration/i.test(message)) {
        setShowErrors((s) => ({ ...s, 1: true }));
        goTo(1);
      }
      return;
    }
    setSubmitError(null);
    setResult({ doctor: res.doctor, inviteLink: absoluteLink(res.inviteLink ?? `/accept-invite?email=${encodeURIComponent(input.email)}`) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const reset = () => {
    const fresh = blankForm(defaultTypes);
    setInitial(fresh);
    setForm(fresh);
    setStep(0);
    setMaxReached(0);
    setShowErrors({});
    setSubmitError(null);
    setResult(null);
  };

  const cancel = () => {
    if (dirty && !window.confirm('Discard this doctor’s details? Nothing has been sent yet.')) return;
    router.push('/doctors');
  };

  if (result) return <SuccessScreen doctor={result.doctor} inviteLink={result.inviteLink} onAnother={reset} />;

  const pct = Math.round((step / (STEPS.length - 1)) * 100);
  const current = STEPS[step];

  return (
    <div className="mx-auto max-w-4xl">
      <Link
        href="/doctors"
        onClick={(e) => {
          if (dirty && !window.confirm('Leave without sending the invite? Your entries will be lost.')) e.preventDefault();
        }}
        className="mb-4 inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Doctors
      </Link>
      <PageHeader
        eyebrow="Onboard doctor"
        title={form.name.trim() ? withDrPrefix(form.name) : 'New doctor'}
        description={`Add a doctor to ${settings.name}. They get an invite to set a password and finish their profile.`}
      />

      <Card className="mb-5" padded={false}>
        <div className="px-5 pt-4 pb-3">
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--text-primary)]">
              Step {step + 1} of {STEPS.length}
              <span className="font-normal text-[var(--text-secondary)]"> · {current.label}</span>
            </span>
            <span className="text-[var(--text-muted)] tabular-nums">{pct}%</span>
          </div>
          <ProgressBar pct={pct} label="Onboarding form progress" />
        </div>
        <ol className="flex gap-1 overflow-x-auto border-t border-[var(--border-subtle)] px-3 py-2" aria-label="Steps">
          {STEPS.map((s, i) => {
            const done = i < step || (i <= maxReached && i !== step && stepValid(i));
            const isCurrent = i === step;
            const reachable = canJumpTo(i);
            const Icon = s.icon;
            return (
              <li key={s.key} className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => reachable && goTo(i)}
                  disabled={!reachable && !isCurrent}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={cx(
                    'flex w-full items-center justify-center gap-2 rounded-2xl px-2 py-2 text-xs font-semibold transition sm:justify-start',
                    isCurrent
                      ? 'bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                      : reachable
                        ? 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]'
                        : 'cursor-not-allowed text-[var(--text-muted)]',
                    'focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]'
                  )}
                >
                  <span
                    className={cx(
                      'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px]',
                      done && !isCurrent
                        ? 'border-emerald-500 bg-emerald-500 text-white'
                        : isCurrent
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white'
                          : 'border-[var(--border-strong)]'
                    )}
                    aria-hidden="true"
                  >
                    {done && !isCurrent ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3 w-3" />}
                  </span>
                  <span className="hidden truncate md:inline">{s.label}</span>
                  <span className="sr-only md:hidden">{s.label}</span>
                  {done && !isCurrent && <span className="sr-only">(complete)</span>}
                </button>
              </li>
            );
          })}
        </ol>
      </Card>

      {submitError && (
        <div className="mb-4">
          <Alert tone="rose" icon={AlertTriangle}>
            {submitError}
          </Alert>
        </div>
      )}

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (step < STEPS.length - 1) next();
          else submit();
        }}
      >
        <Card>
          <h2 ref={headingRef} tabIndex={-1} className="mb-1 text-lg font-bold tracking-tight text-[var(--text-primary)] outline-none">
            {STEP_TITLES[step]}
          </h2>
          <p className="mb-5 text-sm text-[var(--text-secondary)]">{STEP_HELP[step]}</p>

          {step === 0 && <PersonalStep form={form} set={set} err={err} />}
          {step === 1 && <ProfessionalStep form={form} set={set} err={err} showErrors={Boolean(showErrors[1])} />}
          {step === 2 && <PracticeStep form={form} set={set} err={err} />}
          {step === 3 && <AvailabilityStep form={form} set={set} err={err} showErrors={Boolean(showErrors[3])} />}
          {step === 4 && <ReviewStep form={form} onEdit={goTo} />}
        </Card>

        <div className="sticky bottom-3 z-10 mt-5 flex flex-wrap items-center gap-2 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-3 shadow-sm backdrop-blur">
          <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={cancel}>
            Cancel
          </button>
          <div className="ml-auto flex items-center gap-2">
            {step > 0 && (
              <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={() => goTo(step - 1)}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </button>
            )}
            {step < STEPS.length - 1 ? (
              <button type="submit" className="btn-primary h-10 px-5 text-sm">
                Next
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button type="submit" className="btn-primary h-10 px-5 text-sm">
                <Send className="h-4 w-4" aria-hidden="true" />
                Send invite
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}

const STEP_TITLES = ['Personal details', 'Professional details', 'Practice settings', 'Weekly availability', 'Review & send invite'];
const STEP_HELP = [
  'Who is joining? The invite goes to this email address.',
  'Registration and qualifications. The doctor can refine the bio and education after accepting.',
  'How this doctor is booked at the front desk and in the patient app.',
  'Regular working hours. Slots are generated from these, minus breaks, holidays and leave.',
  'Check everything once more. Nothing is sent until you press “Send invite”.',
];

type StepProps = {
  form: WizardForm;
  set: <K extends keyof WizardForm>(key: K, value: WizardForm[K]) => void;
  err: (k: string) => string | undefined;
};

function PersonalStep({ form, set, err }: StepProps) {
  const preview = withDrPrefix(form.name);
  return (
    <div className="space-y-5">
      <div>
        <span className="mb-1.5 block text-sm font-semibold text-[var(--text-primary)]">
          Photo <span className="font-normal text-[var(--text-muted)]">(optional)</span>
        </span>
        <PhotoUpload name={preview || 'New doctor'} value={form.avatarUrl} onChange={(v) => set('avatarUrl', v)} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="wz-name" required hint={preview ? `Shown as “${preview}”` : 'We add “Dr.” for you'}>
            Full name
          </FieldLabel>
          <input
            id="wz-name"
            className="field"
            value={form.name}
            autoComplete="off"
            placeholder="e.g. Amara Okafor"
            aria-invalid={Boolean(err('name')) || undefined}
            onChange={(e) => set('name', e.target.value)}
          />
          <FieldError>{err('name')}</FieldError>
        </div>
        <div>
          <FieldLabel htmlFor="wz-email" required>
            Work email
          </FieldLabel>
          <input
            id="wz-email"
            type="email"
            className="field"
            value={form.email}
            autoComplete="off"
            placeholder="name@clinic.com"
            aria-invalid={Boolean(err('email')) || undefined}
            onChange={(e) => set('email', e.target.value)}
          />
          <FieldError>{err('email')}</FieldError>
        </div>
        <div>
          <FieldLabel htmlFor="wz-phone" required>
            Phone
          </FieldLabel>
          <input
            id="wz-phone"
            type="tel"
            className="field"
            value={form.phone}
            autoComplete="off"
            placeholder="+91 98765 43210"
            aria-invalid={Boolean(err('phone')) || undefined}
            onChange={(e) => set('phone', e.target.value)}
          />
          <FieldError>{err('phone')}</FieldError>
        </div>
        <div>
          <FieldLabel htmlFor="wz-gender">Gender</FieldLabel>
          <select id="wz-gender" className="field" value={form.gender} onChange={(e) => set('gender', e.target.value as WizardForm['gender'])}>
            <option value="">Prefer not to say</option>
            <option value="Female">Female</option>
            <option value="Male">Male</option>
            <option value="Other">Other</option>
          </select>
        </div>
      </div>
    </div>
  );
}

function ProfessionalStep({ form, set, err, showErrors }: StepProps & { showErrors: boolean }) {
  const bioShort = form.bio.trim().length > 0 && form.bio.trim().length < BIO_MIN;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <FieldLabel htmlFor="wz-specialty" required>
          Specialty
        </FieldLabel>
        <SpecialtyField id="wz-specialty" value={form.specialty} onChange={(v) => set('specialty', v)} invalid={Boolean(err('specialty'))} />
        <FieldError>{err('specialty')}</FieldError>
      </div>
      <div>
        <FieldLabel htmlFor="wz-qual" required>
          Qualifications
        </FieldLabel>
        <input
          id="wz-qual"
          className="field"
          value={form.qualifications}
          placeholder="e.g. MBBS, MS (Ortho)"
          aria-invalid={Boolean(err('qualifications')) || undefined}
          onChange={(e) => set('qualifications', e.target.value)}
        />
        <FieldError>{err('qualifications')}</FieldError>
      </div>
      <div>
        <FieldLabel htmlFor="wz-reg" required>
          Registration number
        </FieldLabel>
        <input
          id="wz-reg"
          className="field font-mono"
          value={form.registrationNo}
          placeholder="e.g. MD-NY-245561"
          aria-invalid={Boolean(err('registrationNo')) || undefined}
          onChange={(e) => set('registrationNo', e.target.value)}
        />
        <FieldError>{err('registrationNo')}</FieldError>
      </div>
      <div>
        <FieldLabel htmlFor="wz-council" required>
          Registration council
        </FieldLabel>
        <input
          id="wz-council"
          className="field"
          value={form.registrationCouncil}
          placeholder="e.g. Karnataka Medical Council / NMC"
          aria-invalid={Boolean(err('registrationCouncil')) || undefined}
          onChange={(e) => set('registrationCouncil', e.target.value)}
        />
        <FieldError>{err('registrationCouncil')}</FieldError>
      </div>
      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 sm:col-span-2">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--brand-primary)]"
          checked={form.registrationVerified}
          onChange={(e) => set('registrationVerified', e.target.checked)}
        />
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-[var(--text-primary)]">I have verified this registration</span>
          <span className="block text-xs text-[var(--text-secondary)]">
            Tick only if you checked {form.registrationNo.trim() || 'the number'} with {form.registrationCouncil.trim() || 'the council'}. You can
            also verify later from the doctor’s profile.
          </span>
        </span>
      </label>
      <div>
        <FieldLabel htmlFor="wz-exp" required>
          Years of experience
        </FieldLabel>
        <NumberInput
          id="wz-exp"
          value={form.experienceYears}
          onChange={(v) => set('experienceYears', v)}
          min={0}
          max={70}
          suffix="years"
          invalid={Boolean(err('experienceYears'))}
        />
        <FieldError>{err('experienceYears')}</FieldError>
      </div>
      <div className="sm:col-span-2">
        <FieldLabel htmlFor="wz-lang" required>
          Languages spoken
        </FieldLabel>
        <LanguageChips id="wz-lang" value={form.languages} onChange={(v) => set('languages', v)} invalid={Boolean(err('languages'))} />
        <FieldError>{err('languages')}</FieldError>
      </div>
      <div className="sm:col-span-2">
        <span className="mb-1.5 block text-sm font-semibold text-[var(--text-primary)]">Education</span>
        <EducationEditor value={form.education} onChange={(v) => set('education', v)} showErrors={showErrors} />
      </div>
      <div className="sm:col-span-2">
        <FieldLabel
          htmlFor="wz-bio"
          hint={
            <span className={cx('tabular-nums', form.bio.length > BIO_MAX && 'text-rose-600 dark:text-rose-400')}>
              {form.bio.length}/{BIO_MAX}
            </span>
          }
        >
          Bio (shown to patients)
        </FieldLabel>
        <textarea
          id="wz-bio"
          rows={4}
          className="field h-auto py-2"
          value={form.bio}
          placeholder="Optional — the doctor can write this after accepting the invite."
          aria-invalid={Boolean(err('bio')) || undefined}
          onChange={(e) => set('bio', e.target.value)}
        />
        <FieldError>{err('bio')}</FieldError>
        {bioShort && !err('bio') && (
          <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
            Bios of {BIO_MIN}+ characters help patients choose. The doctor must complete it before activation.
          </p>
        )}
      </div>
    </div>
  );
}

function PracticeStep({ form, set, err }: StepProps) {
  const { allDoctors, appointmentTypes } = useClinic();
  const rooms = [...new Set(allDoctors.map((d) => d.room).filter(Boolean))].sort();
  const sharing = allDoctors.filter((d) => d.onboardingStatus === 'active' && d.room.trim().toLowerCase() === form.room.trim().toLowerCase() && form.room.trim());
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="wz-room" required>
            Room
          </FieldLabel>
          <input
            id="wz-room"
            className="field"
            list="wz-room-list"
            value={form.room}
            placeholder="e.g. Room 108"
            aria-invalid={Boolean(err('room')) || undefined}
            onChange={(e) => set('room', e.target.value)}
          />
          <datalist id="wz-room-list">
            {rooms.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
          <FieldError>{err('room')}</FieldError>
          {sharing.length > 0 && !err('room') && (
            <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
              Shared with {sharing.map((d) => d.name).join(', ')} — fine if their hours don’t overlap.
            </p>
          )}
        </div>
        <div>
          <FieldLabel htmlFor="wz-fee" required>
            Consultation fee
          </FieldLabel>
          <NumberInput
            id="wz-fee"
            value={form.consultationFee}
            onChange={(v) => set('consultationFee', v)}
            min={0}
            prefix="$"
            invalid={Boolean(err('consultationFee'))}
          />
          <FieldError>{err('consultationFee')}</FieldError>
        </div>
      </div>

      <div>
        <AppointmentTypePicker
          legend="Appointment types offered"
          types={appointmentTypes}
          value={form.appointmentTypeIds}
          onChange={(v) => set('appointmentTypeIds', v)}
          invalid={Boolean(err('appointmentTypeIds'))}
        />
        <FieldError>{err('appointmentTypeIds')}</FieldError>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="wz-slot" required>
            Slot length
          </FieldLabel>
          <select id="wz-slot" className="field" value={form.slotMinutes} onChange={(e) => set('slotMinutes', Number(e.target.value))}>
            {SLOT_LENGTHS.map((m) => (
              <option key={m} value={m}>
                {m} minutes
              </option>
            ))}
          </select>
        </div>
        <div>
          <FieldLabel htmlFor="wz-avg" required hint="Used for wait estimates">
            Average consult
          </FieldLabel>
          <NumberInput
            id="wz-avg"
            value={form.avgConsultMinutes}
            onChange={(v) => set('avgConsultMinutes', v)}
            min={5}
            max={120}
            suffix="min"
            invalid={Boolean(err('avgConsultMinutes'))}
          />
          <FieldError>{err('avgConsultMinutes')}</FieldError>
        </div>
        <div>
          <FieldLabel htmlFor="wz-max" required>
            Max appointments / day
          </FieldLabel>
          <NumberInput
            id="wz-max"
            value={form.maxDailyAppointments}
            onChange={(v) => set('maxDailyAppointments', v)}
            min={1}
            max={100}
            invalid={Boolean(err('maxDailyAppointments'))}
          />
          <FieldError>{err('maxDailyAppointments')}</FieldError>
        </div>
        <div>
          <FieldLabel htmlFor="wz-over" hint="Extra bookings per slot">
            Overbooking limit
          </FieldLabel>
          <NumberInput
            id="wz-over"
            value={form.overbookingLimit}
            onChange={(v) => set('overbookingLimit', v)}
            min={0}
            max={10}
            invalid={Boolean(err('overbookingLimit'))}
          />
          <FieldError>{err('overbookingLimit')}</FieldError>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border-subtle)] p-4 sm:grid-cols-2">
        <Toggle
          checked={form.acceptsWalkins}
          onChange={(v) => set('acceptsWalkins', v)}
          label="Accepts walk-ins"
          description="Front desk can add same-day walk-ins to the queue."
        />
        <Toggle
          checked={form.acceptsOnlineBooking}
          onChange={(v) => set('acceptsOnlineBooking', v)}
          label="Online booking (patient app)"
          description="Patients can book once the doctor is active."
        />
      </div>
    </div>
  );
}

function AvailabilityStep({ form, set, showErrors }: StepProps & { showErrors: boolean }) {
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-[var(--text-secondary)]">Quick presets:</span>
        {AVAILABILITY_PRESETS.map((p) => (
          <button key={p.id} type="button" className="chip" onClick={() => set('availability', p.build())}>
            {p.label}
          </button>
        ))}
        <button
          type="button"
          className="chip"
          onClick={() => set('availability', form.availability.map((r) => ({ ...r, enabled: false })))}
        >
          Clear all
        </button>
      </div>
      <AvailabilityEditor value={form.availability} onChange={(v) => set('availability', v)} showErrors={showErrors} />
      <p className="mt-3 text-xs text-[var(--text-muted)]">Leave and one-off changes can be added from the doctor’s profile after onboarding.</p>
    </div>
  );
}

function ReviewStep({ form, onEdit }: { form: WizardForm; onEdit: (step: number) => void }) {
  const { appointmentTypes, settings } = useClinic();
  const { money } = useBilling();
  const types = appointmentTypes.filter((t) => form.appointmentTypeIds.includes(t.id)).map((t) => t.name);
  const days = form.availability.filter((r) => r.enabled);
  const edu = cleanEducation(form.education);
  const name = withDrPrefix(form.name);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 rounded-2xl bg-[var(--bg-canvas)] p-4">
        <Avatar name={name} src={form.avatarUrl || undefined} size={56} />
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-[var(--text-primary)]">{name}</p>
          <p className="truncate text-sm text-[var(--text-secondary)]">
            {form.specialty} · {form.qualifications}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Summary title="Personal" onEdit={() => onEdit(0)}>
          <Row label="Email" value={form.email.trim().toLowerCase()} />
          <Row label="Phone" value={form.phone} />
          <Row label="Gender" value={form.gender || 'Not specified'} />
          <Row label="Photo" value={form.avatarUrl ? 'Uploaded' : 'Initials for now'} />
        </Summary>
        <Summary title="Professional" onEdit={() => onEdit(1)}>
          <Row
            label="Registration"
            value={
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span className="font-mono">{form.registrationNo}</span>
                {form.registrationVerified ? (
                  <Pill tone="emerald">
                    <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                    Verified
                  </Pill>
                ) : (
                  <Pill tone="amber">
                    <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                    To verify
                  </Pill>
                )}
              </span>
            }
          />
          <Row label="Council" value={form.registrationCouncil} />
          <Row label="Experience" value={`${form.experienceYears} years`} />
          <Row label="Languages" value={form.languages.join(', ')} />
          <Row label="Education" value={edu.length ? edu.map((e) => e.degree).join(', ') : 'Doctor will add'} />
          <Row label="Bio" value={form.bio.trim() ? `${form.bio.trim().length} characters` : 'Doctor will add'} />
        </Summary>
        <Summary title="Practice" onEdit={() => onEdit(2)}>
          <Row label="Room" value={form.room} />
          <Row label="Fee" value={money(form.consultationFee)} />
          <Row label="Types" value={types.join(', ')} />
          <Row label="Slots" value={`${form.slotMinutes} min · avg consult ${form.avgConsultMinutes} min`} />
          <Row label="Daily cap" value={`${form.maxDailyAppointments} appointments · +${form.overbookingLimit} overbook`} />
          <Row
            label="Channels"
            value={[form.acceptsWalkins && 'Walk-ins', form.acceptsOnlineBooking && 'Patient app'].filter(Boolean).join(', ') || 'Front desk only'}
          />
        </Summary>
        <Summary title="Availability" onEdit={() => onEdit(3)}>
          <Row label="Per week" value={`${weeklyHours(form.availability)} h across ${days.length} days`} />
          {[1, 2, 3, 4, 5, 6, 0]
            .map((wd) => form.availability.find((r) => r.weekday === wd))
            .filter((r): r is WeeklyAvailability => Boolean(r?.enabled))
            .map((r) => (
              <Row
                key={r.weekday}
                label={WEEKDAY_SHORT[r.weekday]}
                value={`${formatTime12(r.start)} – ${formatTime12(r.end)}${r.breakStart && r.breakEnd ? ' · break' : ''}`}
              />
            ))}
        </Summary>
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] p-4">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <ClipboardList className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
          What happens next
        </h3>
        <ol className="space-y-2.5 text-sm text-[var(--text-secondary)]">
          {[
            <>
              <strong className="text-[var(--text-primary)]">{form.email.trim().toLowerCase()}</strong> gets an invite to join {settings.name}. The
              link is valid for 72 hours.
            </>,
            <>The doctor sets a password, then adds their bio, education, signature and photo.</>,
            form.registrationVerified ? (
              <>Registration is already marked as verified.</>
            ) : (
              <>You verify the registration number with the council from their profile.</>
            ),
            <>
              You activate the doctor. Only then do they appear on the calendar
              {form.acceptsOnlineBooking ? ', in the patient app' : ''}
              {form.acceptsWalkins ? ' and for walk-ins' : ''}.
            </>,
          ].map((line, i) => (
            <li key={i} className="flex gap-3">
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[11px] font-bold text-[var(--brand-primary)]">
                {i + 1}
              </span>
              <span className="min-w-0">{line}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Summary({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] p-4" aria-label={title}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--brand-soft)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
          aria-label={`Edit ${title.toLowerCase()} details`}
        >
          <Pencil className="h-3 w-3" aria-hidden="true" />
          Edit
        </button>
      </div>
      <dl className="space-y-1.5">{children}</dl>
    </section>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-3 text-sm">
      <dt className="w-24 shrink-0 text-xs leading-5 text-[var(--text-muted)]">{label}</dt>
      <dd className="min-w-0 flex-1 break-words text-[var(--text-primary)]">{value}</dd>
    </div>
  );
}

function SuccessScreen({ doctor, inviteLink, onAnother }: { doctor: Doctor; inviteLink: string; onAnother: () => void }) {
  return (
    <div className="mx-auto max-w-xl py-6">
      <Card className="text-center">
        <span className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300">
          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]" tabIndex={-1}>
          Invite sent to {doctor.name}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-secondary)]">
          We emailed <strong className="text-[var(--text-primary)]">{doctor.email}</strong>. You can also share the link below directly. It stays
          valid for 72 hours.
        </p>
        <div className="mt-5 text-left">
          <CopyField value={inviteLink} label="Invite link" />
        </div>
        <div className="mt-4 flex items-start gap-2 rounded-2xl bg-[var(--bg-canvas)] p-3 text-left text-xs text-[var(--text-secondary)]">
          <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
          Track their progress in the onboarding checklist on their profile. You’ll activate them for bookings once every required step is done.
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href={`/doctors/${doctor.id}`} className="btn-primary h-10 px-5 text-sm">
            Open profile
          </Link>
          <button type="button" className="btn-secondary h-10 px-5 text-sm" onClick={onAnother}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Onboard another
          </button>
        </div>
      </Card>
    </div>
  );
}
