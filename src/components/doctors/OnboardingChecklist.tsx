'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  ClipboardCheck,
  Copy,
  Mail,
  Power,
  Rocket,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { Alert, Card, CardHeader, Pill, cx } from '@/components/ui/primitives';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { useClinic } from '@/context/ClinicContext';
import { ChecklistItem, doctorChecklist, onboardingProgress } from '@/lib/onboarding';
import { formatDateMedium } from '@/lib/dates';
import { Doctor, StaffMember } from '@/types/clinic';
import { CopyField, OnboardingBadge, ProgressBar } from './DoctorFields';
import { absoluteLink } from './doctorUtils';

export type ProfileTab = 'overview' | 'availability' | 'schedule' | 'profile';

/** Which tab fixes a checklist item. */
const ITEM_TAB: Record<string, ProfileTab | undefined> = {
  profile: 'profile',
  signature: 'profile',
  photo: 'profile',
  availability: 'availability',
  types: 'profile',
};

/**
 * Onboarding checklist that gates activation, with the admin's actions
 * (verify registration, resend invite, activate, deactivate).
 */
export function OnboardingChecklist({
  doctor,
  member,
  isAdmin,
  isSelf,
  onGoTo,
}: {
  doctor: Doctor;
  member?: StaffMember;
  isAdmin: boolean;
  isSelf: boolean;
  onGoTo: (tab: ProfileTab) => void;
}) {
  const { verifyDoctorRegistration, activateDoctor, setDoctorInactive, resendInvite } = useClinic();
  const items = doctorChecklist(doctor, member);
  const progress = onboardingProgress(doctor, member);
  const missingRequired = items.filter((i) => i.required && !i.done);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [activateError, setActivateError] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const plainInvite = absoluteLink(`/accept-invite?email=${encodeURIComponent(doctor.email)}`);

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(plainInvite);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setInviteLink(plainInvite);
    }
  };

  const activate = () => {
    const result = activateDoctor(doctor.id);
    setActivateError(result.ok ? null : (result.error ?? 'Could not activate this doctor.'));
  };

  const itemAction = (item: ChecklistItem) => {
    if (item.done) return null;
    if (item.key === 'registration' && isAdmin) {
      return (
        <button type="button" className="btn-primary h-8 px-3 text-xs" onClick={() => setVerifyOpen(true)}>
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Verify
        </button>
      );
    }
    if (item.key === 'invite' && isAdmin && member) {
      return (
        <button type="button" className="btn-secondary h-8 px-3 text-xs" onClick={() => setInviteLink(absoluteLink(resendInvite(member.id)))}>
          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
          Resend
        </button>
      );
    }
    const tab = ITEM_TAB[item.key];
    const canFix = tab && (isAdmin || (isSelf && item.owner === 'doctor'));
    if (canFix) {
      return (
        <button type="button" className="btn-secondary h-8 px-3 text-xs" onClick={() => onGoTo(tab)}>
          {isSelf && item.owner === 'doctor' ? 'Complete' : 'Open'}
        </button>
      );
    }
    return null;
  };

  return (
    <Card aria-label="Onboarding checklist">
      <CardHeader
        icon={ClipboardCheck}
        title={doctor.onboardingStatus === 'inactive' ? 'Account status' : 'Onboarding checklist'}
        description={
          doctor.onboardingStatus === 'inactive'
            ? 'This doctor is deactivated and hidden from booking.'
            : isAdmin
              ? 'Every required step must be done before patients can book.'
              : 'The clinic activates your profile for bookings once these are done.'
        }
        actions={<OnboardingBadge status={doctor.onboardingStatus} />}
      />

      <div className="mb-4">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-semibold text-[var(--text-primary)]">
            {progress.done} of {progress.total} done
          </span>
          <span className="text-[var(--text-muted)] tabular-nums">{progress.pct}%</span>
        </div>
        <ProgressBar pct={progress.pct} label="Onboarding progress" />
      </div>

      <ol className="space-y-2">
        {items.map((item) => (
          <li
            key={item.key}
            className={cx(
              'flex items-start gap-3 rounded-2xl border px-3 py-2.5',
              item.done ? 'border-transparent bg-[var(--bg-canvas)]' : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
            )}
          >
            <span
              className={cx(
                'mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                item.done
                  ? 'border-emerald-500 bg-emerald-500 text-white'
                  : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-transparent'
              )}
              aria-hidden="true"
            >
              <Check className="h-3 w-3" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                <span className={cx(item.done && 'text-[var(--text-secondary)]')}>{item.label}</span>
                <span className="sr-only">{item.done ? '(done)' : '(to do)'}</span>
                <Pill tone={item.owner === 'admin' ? 'violet' : 'sky'}>
                  {item.owner === 'admin' ? <ShieldCheck className="h-3 w-3" aria-hidden="true" /> : <UserRound className="h-3 w-3" aria-hidden="true" />}
                  {item.owner === 'admin' ? 'Admin' : 'Doctor'}
                </Pill>
                {!item.required && <Pill>Optional</Pill>}
              </p>
              {!item.done && <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{item.hint}</p>}
            </div>
            <div className="shrink-0">{itemAction(item)}</div>
          </li>
        ))}
      </ol>

      {isAdmin && (
        <div className="mt-4 space-y-3 border-t border-[var(--border-subtle)] pt-4">
          {doctor.onboardingStatus === 'invited' && member && (
            <div className="space-y-2">
              <p className="text-xs text-[var(--text-secondary)]">
                Invite sent {member.invitedAt ? formatDateMedium(member.invitedAt) : ''} to{' '}
                <strong className="text-[var(--text-primary)]">{doctor.email}</strong>. Links stay valid for 72 hours.
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary h-9 px-3.5 text-xs" onClick={() => setInviteLink(absoluteLink(resendInvite(member.id)))}>
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  Resend invite
                </button>
                <button type="button" className="btn-secondary h-9 px-3.5 text-xs" onClick={copyInvite} aria-live="polite">
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  {copied ? 'Link copied' : 'Copy invite link'}
                </button>
              </div>
              {inviteLink && <CopyField value={inviteLink} label="New invite link" />}
            </div>
          )}

          {activateError && (
            <Alert tone="rose" icon={AlertTriangle}>
              {activateError}
            </Alert>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {doctor.onboardingStatus === 'inactive' ? (
              <button type="button" className="btn-primary h-10 px-4 text-sm" onClick={() => setDoctorInactive(doctor.id, false)}>
                <Power className="h-4 w-4" aria-hidden="true" />
                Reactivate
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn-primary h-10 px-4 text-sm"
                  onClick={activate}
                  aria-describedby={missingRequired.length ? 'activate-hint' : undefined}
                >
                  <Rocket className="h-4 w-4" aria-hidden="true" />
                  Activate for bookings
                </button>
                {missingRequired.length > 0 && (
                  <span id="activate-hint" className="text-xs text-[var(--text-muted)]">
                    {missingRequired.length} required {missingRequired.length === 1 ? 'step' : 'steps'} left
                  </span>
                )}
                <button
                  type="button"
                  className="btn-secondary ml-auto h-10 px-4 text-sm"
                  onClick={() => setDeactivateOpen(true)}
                >
                  Deactivate
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <VerifyRegistrationDialog doctor={doctor} open={verifyOpen} onClose={() => setVerifyOpen(false)} onConfirm={() => verifyDoctorRegistration(doctor.id, true)} />
      <DeactivateDoctorDialog doctor={doctor} open={deactivateOpen} onClose={() => setDeactivateOpen(false)} />
    </Card>
  );
}

export function VerifyRegistrationDialog({
  doctor,
  open,
  onClose,
  onConfirm,
}: {
  doctor: Doctor;
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId={`verify-${doctor.id}`}
      title="Verify registration"
      maxWidthClass="max-w-md"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary h-10 px-4 text-sm"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            <BadgeCheck className="h-4 w-4" aria-hidden="true" />
            Mark as verified
          </button>
        </div>
      }
    >
      <p className="text-sm text-[var(--text-secondary)]">
        Confirm you have checked registration number{' '}
        <strong className="font-mono text-[var(--text-primary)]">{doctor.registrationNo || '—'}</strong> for{' '}
        <strong className="text-[var(--text-primary)]">{doctor.name}</strong> with the{' '}
        <strong className="text-[var(--text-primary)]">{doctor.registrationCouncil || 'medical council'}</strong> and that it is current.
      </p>
      <p className="mt-3 text-xs text-[var(--text-muted)]">This is recorded in the audit log with your name.</p>
    </NativeDialog>
  );
}

export function DeactivateDoctorDialog({ doctor, open, onClose }: { doctor: Doctor; open: boolean; onClose: () => void }) {
  const { today, appointments, setDoctorInactive } = useClinic();
  const upcoming = appointments.filter(
    (a) => a.doctorId === doctor.id && a.date >= today && ['scheduled', 'confirmed'].includes(a.status)
  ).length;
  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId={`deactivate-${doctor.id}`}
      title={`Deactivate ${doctor.name}?`}
      maxWidthClass="max-w-md"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onClose}>
            Keep active
          </button>
          <button
            type="button"
            className="btn-primary h-10 bg-rose-600 px-4 text-sm hover:bg-rose-700"
            onClick={() => {
              setDoctorInactive(doctor.id, true);
              onClose();
            }}
          >
            Deactivate
          </button>
        </div>
      }
    >
      <p className="text-sm text-[var(--text-secondary)]">
        They will disappear from booking, the patient app and walk-ins. Their records and past visits stay intact, and you can reactivate them later.
      </p>
      {upcoming > 0 && (
        <div className="mt-3">
          <Alert tone="amber" icon={AlertTriangle}>
            {upcoming} upcoming {upcoming === 1 ? 'appointment is' : 'appointments are'} still booked with this doctor. Move or cancel them from the
            Schedule tab.
          </Alert>
        </div>
      )}
    </NativeDialog>
  );
}
