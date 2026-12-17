'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Save } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, FieldError, FieldLabel, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { Patient } from '@/types/clinic';
import { ChipInput } from './ChipInput';
import {
  ALLERGY_SUGGESTIONS,
  BLOOD_GROUPS,
  CONDITION_SUGGESTIONS,
  LANGUAGES,
  SEX_OPTIONS,
  ageFromDob,
  validateDob,
  validateEmail,
  validatePhone,
} from './patientUtils';

const FIELD_LABELS: Partial<Record<keyof Patient, string>> = {
  fullName: 'name',
  dob: 'date of birth',
  age: 'age',
  sex: 'sex',
  phone: 'phone',
  email: 'email',
  address: 'address',
  emergencyContactName: 'emergency contact',
  emergencyContactPhone: 'emergency contact phone',
  preferredLanguage: 'preferred language',
  idNumber: 'ABHA number',
  bloodGroup: 'blood group',
  tags: 'tags',
  allergies: 'allergies',
  chronicConditions: 'chronic conditions',
  familyHistory: 'family history',
  surgicalHistory: 'surgical history',
  guardianPatientId: 'guardian link',
};

export function EditPatientDrawer({ patient, open, onClose }: { patient: Patient; open: boolean; onClose: () => void }) {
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
      titleId="edit-patient-title"
      title="Edit patient details"
      subtitle={`${patient.fullName} · ${patient.patientCode}`}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="edit-patient-form" className="btn-primary h-10 px-5 text-sm">
            <Save className="h-4 w-4" aria-hidden="true" /> Save changes
          </button>
        </div>
      }
    >
      <EditForm key={session} patient={patient} onDone={onClose} />
    </NativeDialog>
  );
}

function EditForm({ patient, onDone }: { patient: Patient; onDone: () => void }) {
  const { today, patients, updatePatient } = useClinic();
  const [fullName, setFullName] = useState(patient.fullName);
  const [dob, setDob] = useState(patient.dob ?? '');
  const [age, setAge] = useState(String(patient.age));
  const [sex, setSex] = useState<Patient['sex']>(patient.sex);
  const [phone, setPhone] = useState(patient.phone);
  const [email, setEmail] = useState(patient.email);
  const [address, setAddress] = useState(patient.address ?? '');
  const [ecName, setEcName] = useState(patient.emergencyContactName ?? '');
  const [ecPhone, setEcPhone] = useState(patient.emergencyContactPhone ?? '');
  const [language, setLanguage] = useState(patient.preferredLanguage ?? 'English');
  const [idNumber, setIdNumber] = useState(patient.idNumber ?? '');
  const [bloodGroup, setBloodGroup] = useState(patient.bloodGroup || 'Unknown');
  const [tags, setTags] = useState(patient.tags);
  const [allergies, setAllergies] = useState(patient.allergies);
  const [conditions, setConditions] = useState(patient.chronicConditions);
  const [familyHistory, setFamilyHistory] = useState(patient.familyHistory ?? '');
  const [surgicalHistory, setSurgicalHistory] = useState(patient.surgicalHistory ?? '');
  const [guardianId, setGuardianId] = useState(patient.guardianPatientId ?? '');
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const guardians = useMemo(
    () => patients.filter((p) => p.id !== patient.id && p.isActive && p.age >= 18).sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [patient.id, patients]
  );

  const errors = {
    fullName: fullName.trim().length < 2 ? 'Enter the patient’s full name.' : null,
    dob: validateDob(dob, today),
    age: !dob && (!age || Number(age) > 125) ? 'Enter an age between 0 and 125.' : null,
    phone: validatePhone(phone),
    email: validateEmail(email),
    ecPhone: validatePhone(ecPhone, false),
  };
  const hasErrors = Object.values(errors).some(Boolean);
  const show = (k: keyof typeof errors) => (submitted ? errors[k] : null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (hasErrors) return;
    const patch: Partial<Patient> = {
      fullName: fullName.trim(),
      dob: dob || undefined,
      sex,
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim() || undefined,
      emergencyContactName: ecName.trim() || undefined,
      emergencyContactPhone: ecPhone.trim() || undefined,
      preferredLanguage: language,
      idNumber: idNumber.trim() || undefined,
      bloodGroup,
      tags,
      allergies,
      chronicConditions: conditions,
      familyHistory: familyHistory.trim() || undefined,
      surgicalHistory: surgicalHistory.trim() || undefined,
      guardianPatientId: guardianId || undefined,
    };
    if (!dob) patch.age = Number(age);
    const changed = (Object.keys(patch) as (keyof Patient)[]).filter(
      (k) => JSON.stringify(patient[k] ?? null) !== JSON.stringify(patch[k] ?? null)
    );
    if (!changed.length) {
      onDone();
      return;
    }
    const onlyChanged = Object.fromEntries(changed.map((k) => [k, patch[k]])) as Partial<Patient>;
    const auto = `Updated ${changed.map((k) => FIELD_LABELS[k] ?? k).join(', ')}`;
    updatePatient(patient.id, onlyChanged, note.trim() ? `${auto} — ${note.trim()}` : auto);
    onDone();
  };

  return (
    <form id="edit-patient-form" onSubmit={submit} noValidate className="space-y-6">
      {submitted && hasErrors && (
        <Alert tone="rose" icon={AlertTriangle}>
          Fix the highlighted fields to save.
        </Alert>
      )}

      <Section title="Personal details">
        <div>
          <FieldLabel htmlFor="ep-name" required>
            Full name
          </FieldLabel>
          <input id="ep-name" className="field" value={fullName} onChange={(e) => setFullName(e.target.value)} aria-invalid={!!show('fullName')} autoComplete="off" />
          <FieldError>{show('fullName')}</FieldError>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="ep-dob" hint={dob && !errors.dob ? `${ageFromDob(dob, today)} years` : undefined}>
              Date of birth
            </FieldLabel>
            <input id="ep-dob" type="date" max={today} className="field" value={dob} onChange={(e) => setDob(e.target.value)} aria-invalid={!!show('dob')} />
            <FieldError>{show('dob')}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="ep-age" hint={dob ? 'From date of birth' : undefined}>
              Age
            </FieldLabel>
            <input
              id="ep-age"
              className="field tabular-nums"
              inputMode="numeric"
              disabled={!!dob}
              value={dob && !errors.dob ? String(ageFromDob(dob, today)) : age}
              onChange={(e) => setAge(e.target.value.replace(/\D/g, '').slice(0, 3))}
              aria-invalid={!!show('age')}
            />
            <FieldError>{show('age')}</FieldError>
          </div>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">Sex</legend>
          <div className="flex gap-2">
            {SEX_OPTIONS.map((opt) => (
              <button key={opt} type="button" aria-pressed={sex === opt} onClick={() => setSex(opt)} className={cx('chip h-9 flex-1 justify-center', sex === opt && 'chip-on')}>
                {opt}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="ep-blood">Blood group</FieldLabel>
            <select id="ep-blood" className="field" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
              {BLOOD_GROUPS.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="ep-lang">Preferred language</FieldLabel>
            <select id="ep-lang" className="field" value={language} onChange={(e) => setLanguage(e.target.value)}>
              {(LANGUAGES.includes(language) ? LANGUAGES : [language, ...LANGUAGES]).map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <FieldLabel htmlFor="ep-id">ID document number</FieldLabel>
          <input id="ep-id" className="field" placeholder="91-XXXX-XXXX-XXXX" inputMode="numeric" value={idNumber} onChange={(e) => setIdNumber(e.target.value)} autoComplete="off" />
        </div>
      </Section>

      <Section title="Contact">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="ep-phone" required>
              Mobile phone
            </FieldLabel>
            <input id="ep-phone" type="tel" className="field" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={!!show('phone')} />
            <FieldError>{show('phone')}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="ep-email">Email</FieldLabel>
            <input id="ep-email" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!show('email')} />
            <FieldError>{show('email')}</FieldError>
          </div>
        </div>
        <div>
          <FieldLabel htmlFor="ep-address">Address</FieldLabel>
          <textarea id="ep-address" rows={2} className="field h-auto py-2" value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="ep-ec-name">Emergency contact</FieldLabel>
            <input id="ep-ec-name" className="field" value={ecName} onChange={(e) => setEcName(e.target.value)} />
          </div>
          <div>
            <FieldLabel htmlFor="ep-ec-phone">Emergency phone</FieldLabel>
            <input id="ep-ec-phone" type="tel" className="field" value={ecPhone} onChange={(e) => setEcPhone(e.target.value)} aria-invalid={!!show('ecPhone')} />
            <FieldError>{show('ecPhone')}</FieldError>
          </div>
        </div>
        <div>
          <FieldLabel htmlFor="ep-guardian" hint="For children and dependents">
            Guardian
          </FieldLabel>
          <select id="ep-guardian" className="field" value={guardianId} onChange={(e) => setGuardianId(e.target.value)}>
            <option value="">No guardian linked</option>
            {guardians.map((g) => (
              <option key={g.id} value={g.id}>
                {g.fullName} · {g.patientCode}
              </option>
            ))}
          </select>
        </div>
      </Section>

      <Section title="Clinical background">
        <ChipInput label="Allergies" tone="rose" values={allergies} onChange={setAllergies} placeholder="Type an allergy and press Enter" suggestions={ALLERGY_SUGGESTIONS} />
        <ChipInput label="Chronic conditions" values={conditions} onChange={setConditions} placeholder="Type a condition and press Enter" suggestions={CONDITION_SUGGESTIONS} />
        <ChipInput label="Tags" values={tags} onChange={setTags} placeholder="e.g. Pediatric, Elderly, Chronic Care" suggestions={['Pediatric', 'Elderly', 'Chronic Care', 'VIP', 'Pregnant']} />
        <div>
          <FieldLabel htmlFor="ep-family">Family history</FieldLabel>
          <textarea id="ep-family" rows={2} className="field h-auto py-2" value={familyHistory} onChange={(e) => setFamilyHistory(e.target.value)} />
        </div>
        <div>
          <FieldLabel htmlFor="ep-surgical">Surgical history</FieldLabel>
          <textarea id="ep-surgical" rows={2} className="field h-auto py-2" value={surgicalHistory} onChange={(e) => setSurgicalHistory(e.target.value)} />
        </div>
      </Section>

      <div>
        <FieldLabel htmlFor="ep-note" hint="Saved to change history">
          Reason for change
        </FieldLabel>
        <input id="ep-note" className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Patient updated phone at front desk" />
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
