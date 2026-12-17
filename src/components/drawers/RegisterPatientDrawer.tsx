'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CalendarPlus, CheckCircle2, ShieldCheck, UserPlus, UserRound } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, Avatar, FieldError, FieldLabel, Pill, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { formatDateMedium } from '@/lib/dates';
import { Patient } from '@/types/clinic';
import { ChipInput } from '@/components/patients/ChipInput';
import {
  ALLERGY_SUGGESTIONS,
  BLOOD_GROUPS,
  CONDITION_SUGGESTIONS,
  LANGUAGES,
  SEX_OPTIONS,
  ageFromDob,
  normalizeName,
  normalizePhone,
  validateDob,
  validateEmail,
  validatePhone,
} from '@/components/patients/patientUtils';

/** Re-mounts the form on every opening so each registration starts clean. */
export function RegisterPatientDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setSession((s) => s + 1);
  }
  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      variant="drawer"
      titleId="register-patient-title"
      title="Register new patient"
      subtitle="Creates a patient record with consent captured"
    >
      <RegisterForm key={session} onClose={onClose} />
    </NativeDialog>
  );
}

type Stage = 'form' | 'duplicates' | 'done';

function RegisterForm({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { today, patients, permissions, registerPatient } = useClinic();

  const [stage, setStage] = useState<Stage>('form');
  const [created, setCreated] = useState<Patient | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
  const [dobUnknown, setDobUnknown] = useState(false);
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<Patient['sex'] | ''>('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [ecName, setEcName] = useState('');
  const [ecPhone, setEcPhone] = useState('');
  const [language, setLanguage] = useState('English');
  const [bloodGroup, setBloodGroup] = useState('Unknown');
  const [idNumber, setIdNumber] = useState('');
  const [guardianId, setGuardianId] = useState('');
  const [allergies, setAllergies] = useState<string[]>([]);
  const [conditions, setConditions] = useState<string[]>([]);
  const [consentData, setConsentData] = useState(false);
  const [consentSms, setConsentSms] = useState(true);
  const [consentEmail, setConsentEmail] = useState(false);
  const [consentPush, setConsentPush] = useState(false);

  const dobError = dobUnknown ? null : dob ? validateDob(dob, today) : 'Enter the date of birth, or tick “Date of birth unknown”.';
  const computedAge = !dobUnknown && dob && !dobError ? ageFromDob(dob, today) : dobUnknown && age ? Number(age) : null;

  const errors = {
    fullName: fullName.trim().length < 2 ? 'Enter the patient’s full name.' : null,
    dob: dobError,
    age: dobUnknown && (!age || Number(age) > 125) ? 'Enter an approximate age (0–125).' : null,
    sex: sex ? null : 'Choose the patient’s sex.',
    phone: validatePhone(phone),
    email: validateEmail(email),
    ecPhone: validatePhone(ecPhone, false),
    consent: consentData ? null : 'Data storage consent is needed to keep a record.',
  };
  const errorCount = Object.values(errors).filter(Boolean).length;
  const show = (k: keyof typeof errors) => (submitted ? errors[k] : null);

  const guardians = useMemo(
    () => patients.filter((p) => p.isActive && p.age >= 18).sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [patients]
  );

  const duplicates = useMemo(() => {
    const ph = normalizePhone(phone);
    const nm = normalizeName(fullName);
    if (!nm && ph.length < 7) return [];
    return patients
      .map((p) => {
        const reasons: string[] = [];
        if (ph.length >= 7 && normalizePhone(p.phone) === ph) reasons.push('Same phone');
        if (nm && normalizeName(p.fullName) === nm && !dobUnknown && dob && p.dob === dob) reasons.push('Same name & date of birth');
        return { p, reasons };
      })
      .filter((d) => d.reasons.length > 0);
  }, [dob, dobUnknown, fullName, patients, phone]);

  const save = () => {
    const p = registerPatient({
      fullName: fullName.trim(),
      age: computedAge ?? 0,
      dob: dobUnknown ? undefined : dob,
      sex: sex as Patient['sex'],
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim() || undefined,
      emergencyContactName: ecName.trim() || undefined,
      emergencyContactPhone: ecPhone.trim() || undefined,
      preferredLanguage: language,
      bloodGroup,
      idNumber: idNumber.trim() || undefined,
      guardianPatientId: guardianId || undefined,
      allergies,
      chronicConditions: conditions,
      consentSms,
      consentEmail: Boolean(email.trim()) && consentEmail,
      consentPush,
    });
    setCreated(p);
    setStage('done');
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (errorCount) {
      const first = (e.currentTarget as HTMLFormElement).querySelector<HTMLElement>('[aria-invalid="true"]');
      first?.focus();
      return;
    }
    if (duplicates.length) {
      setStage('duplicates');
      return;
    }
    save();
  };

  /* ---------------- Success ---------------- */
  if (stage === 'done' && created) {
    return (
      <div className="flex flex-col items-center py-6 text-center">
        <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300">
          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
        </span>
        <h2 className="text-lg font-semibold" role="status">
          {created.fullName} is registered
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Patient ID <span className="font-mono font-semibold text-[var(--text-primary)]">{created.patientCode}</span> · {created.age}y · {created.sex}
        </p>
        {created.allergies.length > 0 && (
          <p className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">Allergies: {created.allergies.join(', ')}</p>
        )}
        <div className="mt-6 flex w-full flex-col gap-2 sm:w-auto">
          {permissions.canCreateAppointments && (
            <button
              type="button"
              className="btn-primary h-11 px-5 text-sm"
              onClick={() => {
                onClose();
                router.push(`/patients/${created.id}?book=1`);
              }}
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" /> Book appointment
            </button>
          )}
          <Link href={`/patients/${created.id}`} onClick={onClose} className="btn-secondary h-11 px-5 text-sm">
            <UserRound className="h-4 w-4" aria-hidden="true" /> Open profile
          </Link>
          <button type="button" className="h-10 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    );
  }

  /* ---------------- Duplicate warning ---------------- */
  if (stage === 'duplicates') {
    return (
      <div className="space-y-4">
        <Alert tone="amber" icon={AlertTriangle}>
          <p className="font-semibold">This patient may already be registered</p>
          <p className="mt-0.5 font-normal">
            {duplicates.length === 1 ? 'A record matches' : `${duplicates.length} records match`} the details you entered. Using the existing record keeps history in one place.
          </p>
        </Alert>
        <ul className="space-y-2">
          {duplicates.map(({ p, reasons }) => (
            <li key={p.id} className="rounded-2xl border border-[var(--border-subtle)] p-3">
              <div className="flex items-start gap-3">
                <Avatar name={p.fullName} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{p.fullName}</p>
                  <p className="truncate text-xs text-[var(--text-secondary)]">
                    {p.patientCode} · {p.age}y · {p.sex} · {p.phone}
                  </p>
                  {p.dob && <p className="text-xs text-[var(--text-muted)]">Born {formatDateMedium(p.dob)}</p>}
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {reasons.map((r) => (
                      <Pill key={r} tone="amber">
                        {r}
                      </Pill>
                    ))}
                    {!p.isActive && <Pill>Inactive</Pill>}
                  </div>
                </div>
              </div>
              <Link href={`/patients/${p.id}`} onClick={onClose} className="btn-secondary mt-3 h-9 w-full px-3 text-xs">
                Use existing record
              </Link>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
          <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={() => setStage('form')}>
            Back to form
          </button>
          <button type="button" className="btn-primary h-10 px-4 text-sm" onClick={save}>
            Create anyway
          </button>
        </div>
      </div>
    );
  }

  /* ---------------- Form ---------------- */
  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {submitted && errorCount > 0 && (
        <Alert tone="rose" icon={AlertTriangle}>
          {errorCount === 1 ? 'One field needs attention.' : `${errorCount} fields need attention.`}
        </Alert>
      )}

      <Section title="Identity">
        <div>
          <FieldLabel htmlFor="reg-name" required>
            Full name
          </FieldLabel>
          <input
            id="reg-name"
            className="field"
            autoComplete="off"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Maya Lin"
            aria-invalid={!!show('fullName')}
          />
          <FieldError>{show('fullName')}</FieldError>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {dobUnknown ? (
            <div>
              <FieldLabel htmlFor="reg-age" required>
                Approximate age
              </FieldLabel>
              <input
                id="reg-age"
                className="field tabular-nums"
                inputMode="numeric"
                value={age}
                onChange={(e) => setAge(e.target.value.replace(/\D/g, '').slice(0, 3))}
                aria-invalid={!!show('age')}
              />
              <FieldError>{show('age')}</FieldError>
            </div>
          ) : (
            <div>
              <FieldLabel htmlFor="reg-dob" required hint={computedAge !== null ? `${computedAge} years` : undefined}>
                Date of birth
              </FieldLabel>
              <input id="reg-dob" type="date" max={today} className="field" value={dob} onChange={(e) => setDob(e.target.value)} aria-invalid={!!show('dob')} />
              <FieldError>{show('dob')}</FieldError>
            </div>
          )}
          <div>
            <FieldLabel htmlFor="reg-blood">Blood group</FieldLabel>
            <select id="reg-blood" className="field" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
              {BLOOD_GROUPS.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </div>
        </div>
        <label className="-mt-1 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <input type="checkbox" className="h-4 w-4 accent-[var(--brand-primary)]" checked={dobUnknown} onChange={(e) => setDobUnknown(e.target.checked)} />
          Date of birth unknown — enter age instead
        </label>

        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">
            Sex <span className="text-rose-500">*</span>
          </legend>
          <div className="flex gap-2">
            {SEX_OPTIONS.map((opt) => (
              <label key={opt} className={cx(
                  'chip h-10 flex-1 cursor-pointer justify-center gap-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--brand-primary)]',
                  sex === opt && 'chip-on'
                )}>
                <input type="radio" name="reg-sex" value={opt} checked={sex === opt} onChange={() => setSex(opt)} className="sr-only" />
                {opt}
              </label>
            ))}
          </div>
          <FieldError>{show('sex')}</FieldError>
        </fieldset>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="reg-lang">Preferred language</FieldLabel>
            <select id="reg-lang" className="field" value={language} onChange={(e) => setLanguage(e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="reg-id">ABHA number (optional)</FieldLabel>
            <input id="reg-id" className="field" autoComplete="off" placeholder="91-XXXX-XXXX-XXXX" inputMode="numeric" value={idNumber} onChange={(e) => setIdNumber(e.target.value)} />
          </div>
        </div>
      </Section>

      <Section title="Contact">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="reg-phone" required hint="Links the app account">
              Mobile phone
            </FieldLabel>
            <input
              id="reg-phone"
              type="tel"
              autoComplete="off"
              className="field"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              aria-invalid={!!show('phone')}
            />
            <FieldError>{show('phone')}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="reg-email">Email</FieldLabel>
            <input
              id="reg-email"
              type="email"
              autoComplete="off"
              className="field"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (!email && e.target.value) setConsentEmail(true);
              }}
              placeholder="patient@example.com"
              aria-invalid={!!show('email')}
            />
            <FieldError>{show('email')}</FieldError>
          </div>
        </div>
        <div>
          <FieldLabel htmlFor="reg-address">Address</FieldLabel>
          <textarea id="reg-address" rows={2} className="field h-auto py-2" value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="reg-ec-name">Emergency contact</FieldLabel>
            <input id="reg-ec-name" className="field" value={ecName} onChange={(e) => setEcName(e.target.value)} placeholder="Name & relation" />
          </div>
          <div>
            <FieldLabel htmlFor="reg-ec-phone">Emergency phone</FieldLabel>
            <input id="reg-ec-phone" type="tel" className="field" value={ecPhone} onChange={(e) => setEcPhone(e.target.value)} aria-invalid={!!show('ecPhone')} />
            <FieldError>{show('ecPhone')}</FieldError>
          </div>
        </div>
        {computedAge !== null && computedAge < 18 && (
          <div>
            <FieldLabel htmlFor="reg-guardian" hint="Parent managing this record">
              Guardian
            </FieldLabel>
            <select id="reg-guardian" className="field" value={guardianId} onChange={(e) => setGuardianId(e.target.value)}>
              <option value="">No guardian linked</option>
              {guardians.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.fullName} · {g.patientCode}
                </option>
              ))}
            </select>
          </div>
        )}
      </Section>

      <Section title="Medical">
        <ChipInput label="Known allergies" tone="rose" values={allergies} onChange={setAllergies} placeholder="Type and press Enter" suggestions={ALLERGY_SUGGESTIONS} />
        <ChipInput label="Chronic conditions" values={conditions} onChange={setConditions} placeholder="Type and press Enter" suggestions={CONDITION_SUGGESTIONS} />
      </Section>

      <Section title="Consent">
        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
          <ConsentCheck
            id="consent-data"
            checked={consentData}
            onChange={setConsentData}
            label="Store health records"
            description="Required. The patient agrees the clinic keeps their record digitally."
            required
            invalid={!!show('consent')}
          />
          <FieldError>{show('consent')}</FieldError>
          <ConsentCheck id="consent-sms" checked={consentSms} onChange={setConsentSms} label="SMS" description="Appointment reminders and delay alerts by text." />
          <ConsentCheck
            id="consent-email"
            checked={consentEmail && !!email.trim()}
            onChange={setConsentEmail}
            disabled={!email.trim()}
            label="Email"
            description={email.trim() ? 'Visit summaries and reminders by email.' : 'Add an email address to enable.'}
          />
          <ConsentCheck
            id="consent-push"
            checked={consentPush}
            onChange={setConsentPush}
            label="Mobile app"
            description="Push notifications, prescriptions and visit summaries in the CareDesk app."
          />
          <p className="flex items-center gap-1.5 pt-1 text-[11px] text-[var(--text-muted)]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Recorded with your name and today’s date.
          </p>
        </div>
      </Section>

      <div className="sticky bottom-0 -mx-6 -mb-5 flex justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-4">
        <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="btn-primary h-10 px-5 text-sm">
          <UserPlus className="h-4 w-4" aria-hidden="true" /> Register patient
        </button>
      </div>
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">{title}</h2>
      {children}
    </section>
  );
}

function ConsentCheck({
  id,
  checked,
  onChange,
  label,
  description,
  required,
  disabled,
  invalid,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description: string;
  required?: boolean;
  disabled?: boolean;
  invalid?: boolean;
}) {
  return (
    <div className={cx('flex items-start gap-2.5', disabled && 'opacity-60')}>
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--brand-primary)]"
        checked={checked}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={`${id}-desc`}
        onChange={(e) => onChange(e.target.checked)}
      />
      <label htmlFor={id} className="min-w-0 text-sm">
        <span className="font-semibold text-[var(--text-primary)]">
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </span>
        <span id={`${id}-desc`} className="block text-xs text-[var(--text-secondary)]">
          {description}
        </span>
      </label>
    </div>
  );
}
