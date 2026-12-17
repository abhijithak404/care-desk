'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { Camera, ExternalLink, KeyRound, ShieldCheck, Trash2, UserCircle2 } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { Alert, Avatar, Card, CardHeader, FieldError, Pill, Toggle, cx } from '@/components/ui/primitives';
import { validatePasswordStrength } from '@/lib/permissions';
import { SectionIntro, TextField } from './shared';

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const ROLE_LABEL = { admin: 'Admin', receptionist: 'Receptionist', doctor: 'Doctor', nurse: 'Nurse' } as const;

export function ProfileSection() {
  const { user, staff } = useClinic();
  if (!user) return null;
  const member = staff.find((s) => s.id === user.id);
  return (
    <div className="space-y-5">
      <SectionIntro title="My profile" description="How you appear to colleagues, and how you sign in." />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ProfileCard key={`${user.fullName}|${user.title}|${member?.phone ?? ''}`} />
        <div className="space-y-5">
          <TwoFactorCard />
          <PasswordCard />
        </div>
      </div>
    </div>
  );
}

function ProfileCard() {
  const { user, staff, updateMyProfile } = useClinic();
  const member = staff.find((s) => s.id === user?.id);
  const fileRef = useRef<HTMLInputElement>(null);
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [title, setTitle] = useState(user?.title ?? '');
  const [phone, setPhone] = useState(member?.phone ?? '');
  const [submitted, setSubmitted] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  if (!user) return null;

  const errors: { fullName?: string; title?: string; phone?: string } = {};
  if (fullName.trim().length < 2) errors.fullName = 'Enter your full name.';
  if (!title.trim()) errors.title = 'Enter your job title.';
  if (phone && !/^[+()\d\s-]{7,}$/.test(phone.trim())) errors.phone = 'Use digits, spaces, +, ( ) or - only.';
  const hasErrors = Object.keys(errors).length > 0;
  const dirty = fullName !== user.fullName || title !== user.title || phone !== (member?.phone ?? '');

  const onPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setPhotoError(null);
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Choose an image file (JPG, PNG or WebP).');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError(`That photo is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 2 MB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') updateMyProfile({ avatarUrl: reader.result });
    };
    reader.onerror = () => setPhotoError('We couldn’t read that file. Try another photo.');
    reader.readAsDataURL(file);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (hasErrors) return;
    updateMyProfile({ fullName: fullName.trim(), title: title.trim(), phone: phone.trim() || undefined });
    setSubmitted(false);
  };

  return (
    <Card>
      <CardHeader icon={UserCircle2} title="Personal details" />
      <div className="mb-5 flex flex-wrap items-center gap-4">
        <Avatar name={user.fullName} src={user.avatarUrl} size={72} />
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone="brand">{ROLE_LABEL[user.role]}</Pill>
            {member?.status === 'active' && <Pill tone="emerald">Active</Pill>}
          </div>
          <div className="flex flex-wrap gap-2">
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" id="profile-photo" onChange={onPhoto} aria-describedby={photoError ? 'profile-photo-error' : 'profile-photo-hint'} />
            <button type="button" onClick={() => fileRef.current?.click()} className="btn-secondary h-9 px-3.5 text-sm">
              <Camera className="h-4 w-4" aria-hidden="true" />
              {user.avatarUrl ? 'Change photo' : 'Upload photo'}
            </button>
            {user.avatarUrl && (
              <button type="button" onClick={() => updateMyProfile({ avatarUrl: '' })} className="btn-secondary h-9 px-3.5 text-sm">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Remove
              </button>
            )}
          </div>
          <p id="profile-photo-hint" className="text-xs text-[var(--text-muted)]">
            Square image, up to 2 MB.
          </p>
          <FieldError id="profile-photo-error">{photoError}</FieldError>
        </div>
      </div>

      <form onSubmit={submit} noValidate className="space-y-4">
        <TextField id="pf-name" label="Full name" required value={fullName} onChange={setFullName} error={submitted ? errors.fullName : undefined} autoComplete="name" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField id="pf-title" label="Job title" required value={title} onChange={setTitle} error={submitted ? errors.title : undefined} autoComplete="organization-title" />
          <TextField id="pf-phone" label="Phone" type="tel" value={phone} onChange={setPhone} error={submitted ? errors.phone : undefined} autoComplete="tel" />
        </div>
        <TextField id="pf-email" label="Email" value={user.email} onChange={() => {}} disabled hint="Ask an admin to change" />
        {user.doctorId && (
          <Link href={`/doctors/${user.doctorId}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-primary)] hover:underline">
            Edit my doctor profile, availability and signature
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
        <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
          <button
            type="button"
            disabled={!dirty}
            onClick={() => {
              setFullName(user.fullName);
              setTitle(user.title);
              setPhone(member?.phone ?? '');
              setSubmitted(false);
            }}
            className="btn-secondary h-10 px-4 text-sm"
          >
            Discard
          </button>
          <button type="submit" disabled={!dirty} className="btn-primary h-10 px-4 text-sm">
            Save profile
          </button>
        </div>
      </form>
    </Card>
  );
}

function TwoFactorCard() {
  const { user, updateMyProfile } = useClinic();
  if (!user) return null;
  const recommended = user.role === 'admin' || user.role === 'doctor';
  return (
    <Card>
      <CardHeader icon={ShieldCheck} title="Two-factor authentication" description="A 6-digit code from an authenticator app at each sign-in." />
      <Toggle
        checked={user.twoFactorEnabled}
        onChange={(v) => updateMyProfile({ twoFactorEnabled: v })}
        label={user.twoFactorEnabled ? 'Two-factor is on' : 'Two-factor is off'}
        description={user.twoFactorEnabled ? 'You’ll be asked for a code when signing in on a new device.' : 'Turn on to protect patient data if your password leaks.'}
      />
      {recommended && !user.twoFactorEnabled && (
        <div className="mt-4">
          <Alert tone="amber">Recommended for {user.role === 'admin' ? 'administrators' : 'doctors'}, who can see clinical data.</Alert>
        </div>
      )}
    </Card>
  );
}

function PasswordCard() {
  const { changePassword } = useClinic();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const errors: { current?: string; next?: string; confirm?: string } = {};
  if (!current) errors.current = 'Enter your current password.';
  const strength = validatePasswordStrength(next);
  if (!next) errors.next = 'Enter a new password.';
  else if (strength) errors.next = strength;
  else if (next === current) errors.next = 'Choose a password you haven’t used here.';
  if (confirm !== next) errors.confirm = 'Passwords don’t match.';
  const hasErrors = Object.keys(errors).length > 0;

  const checks = [
    { ok: next.length >= 10, label: '10+ characters' },
    { ok: /[a-zA-Z]/.test(next), label: 'A letter' },
    { ok: /\d/.test(next), label: 'A number' },
  ];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setServerError(null);
    if (hasErrors) return;
    const res = changePassword(current, next);
    if (!res.ok) {
      setServerError(res.error ?? 'Password could not be changed.');
      return;
    }
    setCurrent('');
    setNext('');
    setConfirm('');
    setSubmitted(false);
  };

  return (
    <Card>
      <CardHeader icon={KeyRound} title="Change password" description="Other sessions are signed out after a change." />
      <form onSubmit={submit} noValidate className="space-y-4">
        <TextField id="pw-current" label="Current password" type="password" autoComplete="current-password" value={current} onChange={setCurrent} error={submitted ? errors.current : undefined} />
        <div>
          <TextField id="pw-new" label="New password" type="password" autoComplete="new-password" value={next} onChange={setNext} error={submitted ? errors.next : undefined} />
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1" aria-label="Password requirements">
            {checks.map((c) => (
              <li key={c.label} className={cx('flex items-center gap-1.5 text-xs', c.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-[var(--text-muted)]')}>
                <span className={cx('h-1.5 w-1.5 rounded-full', c.ok ? 'bg-emerald-500' : 'bg-[var(--border-strong)]')} aria-hidden="true" />
                {c.label}
                <span className="sr-only">{c.ok ? '(met)' : '(not met)'}</span>
              </li>
            ))}
          </ul>
        </div>
        <TextField id="pw-confirm" label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={setConfirm} error={submitted ? errors.confirm : undefined} />
        {serverError && <Alert tone="rose">{serverError}</Alert>}
        <div className="flex justify-end">
          <button type="submit" className="btn-primary h-10 px-4 text-sm">
            Update password
          </button>
        </div>
      </form>
    </Card>
  );
}
