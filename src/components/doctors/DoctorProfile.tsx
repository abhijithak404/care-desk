'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  CalendarPlus,
  ChevronRight,
  Languages,
  Mail,
  MapPin,
  Phone,
  Power,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  UserSearch,
  Wallet,
  MessageSquare,
} from 'lucide-react';
import { Avatar, Card, EmptyState, Pill, Segmented, cx } from '@/components/ui/primitives';
import { PageFrame, useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { useBilling } from '@/context/BillingContext';
import { useTeam } from '@/context/TeamContext';
import { DoctorTimeOffActions } from './TimeOffControls';
import { useClinic } from '@/context/ClinicContext';
import { doctorChecklist } from '@/lib/onboarding';
import { Doctor, StaffMember } from '@/types/clinic';
import { LiveStatus, OnboardingBadge } from './DoctorFields';
import { DeactivateDoctorDialog, OnboardingChecklist, ProfileTab } from './OnboardingChecklist';
import { DoctorOverviewTab } from './DoctorOverviewTab';
import { DoctorAvailabilityTab } from './DoctorAvailabilityTab';
import { DoctorScheduleTab } from './DoctorScheduleTab';
import { DoctorProfileForm } from './DoctorProfileForm';

const TABS: { value: ProfileTab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'availability', label: 'Availability' },
  { value: 'schedule', label: 'Schedule' },
  { value: 'profile', label: 'Profile & settings' },
];

export function DoctorProfile() {
  return (
    <PageFrame>
      <DoctorProfileView />
    </PageFrame>
  );
}

function DoctorProfileView() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { allDoctors, staff, user, permissions } = useClinic();
  const doctor = allDoctors.find((d) => d.id === id);

  if (!doctor) {
    return (
      <div className="mx-auto max-w-[1440px]">
        <BackLink />
        <Card>
          <EmptyState
            icon={UserSearch}
            title="We couldn’t find this doctor"
            description="The link may be out of date, or the profile was removed. Check the directory for the right person."
            action={
              <Link href="/doctors" className="btn-primary h-10 px-4 text-sm">
                Back to doctors
              </Link>
            }
          />
        </Card>
      </div>
    );
  }

  const member = staff.find((s) => s.doctorId === doctor.id);
  return (
    <ProfileBody
      doctor={doctor}
      member={member}
      isAdmin={permissions.canManageDoctors}
      isSelf={user?.doctorId === doctor.id}
      canBook={permissions.canCreateAppointments}
    />
  );
}

function BackLink() {
  return (
    <Link
      href="/doctors"
      className="mb-4 inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      Doctors
    </Link>
  );
}

function ProfileBody({
  doctor,
  member,
  isAdmin,
  isSelf,
  canBook,
}: {
  doctor: Doctor;
  member?: StaffMember;
  isAdmin: boolean;
  isSelf: boolean;
  canBook: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rawTab = searchParams.get('tab');
  const notActive = doctor.onboardingStatus !== 'active';
  // A doctor landing from the invite (?setup=1) starts on the profile form.
  const setupMode = searchParams.get('setup') === '1' && isSelf && notActive;
  const tab: ProfileTab = TABS.some((t) => t.value === rawTab) ? (rawTab as ProfileTab) : setupMode ? 'profile' : 'overview';
  const showChecklist = (isAdmin || isSelf) && notActive;
  const showWelcome = isSelf && notActive && doctor.onboardingStatus !== 'inactive';

  const setTab = (next: ProfileTab) => {
    const sp = new URLSearchParams(searchParams.toString());
    sp.set('tab', next);
    router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
  };
  const goTo = (next: ProfileTab) => {
    setTab(next);
    window.setTimeout(() => document.getElementById('doctor-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  return (
    <div className="mx-auto max-w-[1440px]">
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1 text-sm text-[var(--text-secondary)]">
        <Link href="/doctors" className="font-semibold hover:text-[var(--text-primary)] hover:underline">
          Doctors
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="truncate text-[var(--text-primary)]" aria-current="page">
          {doctor.name}
        </span>
      </nav>

      {showWelcome && <WelcomeBanner doctor={doctor} member={member} onGoTo={goTo} />}

      <ProfileHeader doctor={doctor} isAdmin={isAdmin} isSelf={isSelf} canBook={canBook} />

      <div className={cx('mt-5 grid grid-cols-1 gap-5', showChecklist && 'xl:grid-cols-[minmax(0,1fr)_380px]')}>
        <div className="min-w-0" id="doctor-tabs">
          <div className="mb-4">
            <Segmented label="Doctor profile sections" value={tab} onChange={setTab} options={TABS} />
          </div>
          <div role="tabpanel" aria-label={TABS.find((t) => t.value === tab)?.label}>
            {tab === 'overview' && <DoctorOverviewTab doctor={doctor} />}
            {tab === 'availability' && <DoctorAvailabilityTab key={doctor.id} doctor={doctor} isAdmin={isAdmin} isSelf={isSelf} />}
            {tab === 'schedule' && <DoctorScheduleTab doctor={doctor} />}
            {tab === 'profile' && <DoctorProfileForm key={doctor.id} doctor={doctor} isAdmin={isAdmin} isSelf={isSelf} />}
          </div>
        </div>
        {showChecklist && (
          <aside className="min-w-0 xl:sticky xl:top-20 xl:self-start">
            <OnboardingChecklist doctor={doctor} member={member} isAdmin={isAdmin} isSelf={isSelf} onGoTo={goTo} />
          </aside>
        )}
      </div>
    </div>
  );
}

function WelcomeBanner({ doctor, member, onGoTo }: { doctor: Doctor; member?: StaffMember; onGoTo: (tab: ProfileTab) => void }) {
  const items = doctorChecklist(doctor, member);
  const mine = items.filter((i) => i.owner === 'doctor' && !i.done && i.key !== 'invite');
  const clinicLeft = items.filter((i) => i.owner === 'admin' && !i.done && i.required);
  const firstName = doctor.name.replace(/^Dr\.?\s+/i, '').split(' ')[0];
  return (
    <section
      aria-labelledby="welcome-title"
      className="mb-5 overflow-hidden rounded-3xl border border-teal-200 bg-gradient-to-br from-[var(--brand-soft)] to-[var(--bg-surface)] p-5 dark:border-teal-800/60"
    >
      <div className="flex flex-wrap items-start gap-4">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-primary)] text-white">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="welcome-title" className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
            {mine.length ? 'Finish setting up your profile' : `You’re all set, Dr. ${firstName}`}
          </h2>
          {mine.length ? (
            <>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Welcome to the clinic, Dr. {firstName}. Patients see this profile in the app, so a few details are needed before you can take bookings.
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {mine.map((i) => (
                  <li key={i.key}>
                    <button
                      type="button"
                      onClick={() => onGoTo('profile')}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
                    >
                      {i.label}
                      {!i.required && <span className="font-normal text-[var(--text-muted)]">(optional)</span>}
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {clinicLeft.length
                ? `Your part is done. The clinic still needs to: ${clinicLeft.map((i) => i.label.toLowerCase()).join(', ')}. You’ll be able to take bookings once they activate you.`
                : 'Your part is done. The clinic admin will activate you for bookings shortly.'}
            </p>
          )}
        </div>
        {mine.length > 0 && (
          <button type="button" onClick={() => onGoTo('profile')} className="btn-primary h-10 px-4 text-sm">
            Complete profile
          </button>
        )}
      </div>
    </section>
  );
}

function ProfileHeader({ doctor, isAdmin, isSelf, canBook }: { doctor: Doctor; isAdmin: boolean; isSelf: boolean; canBook: boolean }) {
  const { canMessage } = useTeam();
  const { money } = useBilling();
  const { openNewAppointment } = useWorkspace();
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const active = doctor.onboardingStatus === 'active';

  return (
    <Card className="relative overflow-hidden">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <Avatar name={doctor.name} src={doctor.avatarUrl || undefined} size={88} className="hidden sm:inline-flex" />
          <Avatar name={doctor.name} src={doctor.avatarUrl || undefined} size={64} className="sm:hidden" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">{doctor.name}</h1>
              {isSelf && <Pill tone="brand">You</Pill>}
              <OnboardingBadge status={doctor.onboardingStatus} />
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)]">
                <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
                {doctor.specialty}
              </span>
              <span aria-hidden="true">·</span>
              <span>{doctor.qualifications || 'Qualifications not set'}</span>
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
              <span className="font-mono">{doctor.registrationNo || 'No registration no.'}</span>
              {doctor.registrationCouncil && <span className="text-[var(--text-muted)]">· {doctor.registrationCouncil}</span>}
              {doctor.registrationVerified ? (
                <Pill tone="emerald">
                  <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                  Verified
                </Pill>
              ) : (
                <Pill tone="amber">
                  <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                  Unverified
                </Pill>
              )}
            </div>
            <div className="mt-3">
              <LiveStatus doctor={doctor} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          {canBook && active && (
            <button type="button" className="btn-primary h-10 px-4 text-sm" onClick={() => openNewAppointment({ doctorId: doctor.id })}>
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              {isSelf ? 'Book a patient' : 'Book appointment'}
            </button>
          )}
          <DoctorTimeOffActions doctorId={doctor.id} />
          {!isSelf && canMessage(doctor.staffUserId) && (
            <Link href={`/team?to=${doctor.staffUserId}`} className="btn-secondary h-10 px-4 text-sm">
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              Message
            </Link>
          )}
          {isAdmin && active && (
            <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={() => setDeactivateOpen(true)}>
              <Power className="h-4 w-4" aria-hidden="true" />
              Deactivate
            </button>
          )}
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-3 xl:grid-cols-6">
        <Fact icon={Briefcase} label="Experience" value={`${doctor.experienceYears} ${doctor.experienceYears === 1 ? 'year' : 'years'}`} />
        <Fact icon={Wallet} label="Consultation fee" value={money(doctor.consultationFee)} />
        <Fact icon={MapPin} label="Room" value={doctor.room || '—'} />
        <Fact icon={Languages} label="Languages" value={doctor.languages.join(', ') || '—'} />
        <Fact
          icon={Mail}
          label="Email"
          value={
            <a href={`mailto:${doctor.email}`} className="hover:text-[var(--brand-primary)] hover:underline">
              {doctor.email}
            </a>
          }
        />
        <Fact
          icon={Phone}
          label="Phone"
          value={
            doctor.phone ? (
              <a href={`tel:${doctor.phone.replace(/[^\d+]/g, '')}`} className="hover:text-[var(--brand-primary)] hover:underline">
                {doctor.phone}
              </a>
            ) : (
              '—'
            )
          }
        />
      </dl>
      {isAdmin && <DeactivateDoctorDialog doctor={doctor} open={deactivateOpen} onClose={() => setDeactivateOpen(false)} />}
    </Card>
  );
}

function Fact({ icon: Icon, label, value }: { icon: typeof Mail; label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)]">
        <Icon className="h-3 w-3" aria-hidden="true" />
        {label}
      </dt>
      <dd className="mt-0.5 truncate text-sm font-semibold text-[var(--text-primary)]">{value}</dd>
    </div>
  );
}
