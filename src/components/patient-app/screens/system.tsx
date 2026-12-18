'use client';

/**
 * Module A4 — System states: offline, force update, maintenance,
 * permission denied, 404 / broken link, session expired, biometric failed
 * and a generic error. Calm wording, one clear next step each.
 */

import React, { useState } from 'react';
import {
  BellOff, CalendarX, CameraOff, Check, CircleAlert, CloudOff, Clock, Link2Off, LogIn, MapPinOff, Phone, RefreshCw, Rocket, Settings, ShieldCheck,
  Wrench, X, WifiOff, CalendarCheck, Pill, FileText, MapPin, type LucideIcon,
} from 'lucide-react';
import type { RouteMap, ScreenSpec } from '../core/registry';
import { usePatientApp } from '../core/PatientAppContext';
import { useParams, useRouter } from '../core/router';
import { dayLabel, doctorPhoto, time12 } from '../core/format';
import { TODAY } from '@/lib/seed';
import { addDaysISO } from '@/lib/dates';
import { Avatar, Button, Card, Pill as PillTag, Screen, type Tint } from '../core/ui';
import { Bullets, StateArt, StateText, useLive } from './onboarding-shared';
import { LockView } from './onboarding';

/* ------------------------------------------------------------------ */
/* Offline                                                             */
/* ------------------------------------------------------------------ */

function OfflineView() {
  const router = useRouter();
  const live = useLive();
  const { setOffline, lastSynced } = usePatientApp();
  const [checking, setChecking] = useState(false);
  const works: [LucideIcon, string][] = [
    [CalendarCheck, 'Your upcoming visit and directions'],
    [Pill, 'Prescriptions and medicine reminders'],
    [FileText, 'Visit summaries and reports you’ve opened'],
  ];
  const needs = ['Booking, rescheduling or cancelling', 'Checking in and the live queue', 'Sending messages (we’ll keep them and send later)'];
  return (
    <Screen
      hideOffline
      footer={
        <Button
          full
          icon={RefreshCw}
          loading={checking}
          onClick={() => {
            setChecking(true);
            window.setTimeout(() => {
              setChecking(false);
              if (!live) return;
              setOffline(false);
              router.toast('You’re back online', 'success');
              if (router.canGoBack) router.back();
              else router.reset('home');
            }, 900);
          }}
        >
          Try again
        </Button>
      }
    >
      <StateArt icon={CloudOff} tint="sky" className="mt-8" />
      <StateText className="mt-3" title="You’re offline" body={`No internet right now. You can still see what was saved at ${lastSynced}.`} />
      <Card className="mt-8">
        <p className="mb-3 text-[15px] font-bold">Still works</p>
        <ul className="space-y-2.5">
          {works.map(([Icon, t]) => (
            <li key={t} className="flex items-center gap-3 text-[15px]">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--pa-success-bg)] text-[var(--pa-success)]" aria-hidden="true">
                <Icon className="h-4 w-4" />
              </span>
              {t}
            </li>
          ))}
        </ul>
        <div className="my-4 border-t border-[var(--pa-border)]" />
        <p className="mb-3 text-[15px] font-bold">Needs a connection</p>
        <ul className="space-y-2.5">
          {needs.map((t) => (
            <li key={t} className="flex items-center gap-3 text-[15px] text-[var(--pa-text-2)]">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--pa-surface-2)] text-[var(--pa-text-3)]" aria-hidden="true">
                <X className="h-4 w-4" />
              </span>
              {t}
            </li>
          ))}
        </ul>
      </Card>
    </Screen>
  );
}

/** How every screen looks offline: Screen's calm banner + cached data. */
function OfflineBannerView() {
  const { doctorById, t, lastSynced } = usePatientApp();
  const d = doctorById('doc-1');
  return (
    <Screen tab="appointments" large title="Visits" hideOffline>
      <div role="status" className="-mx-1 mb-4 flex items-center gap-2 rounded-2xl bg-[var(--pa-ocean)] px-3.5 py-2.5 text-[13px] text-[var(--pa-on-ocean)]">
        <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 leading-snug">{t('offline')}</span>
        <span className="shrink-0 text-[11px] opacity-75">Updated {lastSynced}</span>
      </div>
      <Card>
        <div className="flex items-center gap-3">
          <Avatar name={d?.name ?? 'Dr. Ananya Rao'} src={doctorPhoto(d)} size={48} />
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-bold">{d?.name ?? 'Dr. Ananya Rao'}</p>
            <p className="text-[14px] text-[var(--pa-text-2)]">
              {dayLabel(addDaysISO(TODAY, 1))} · {time12('10:30')}
            </p>
          </div>
          <PillTag tone="success" icon={Check}>Saved</PillTag>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button size="md" variant="soft" icon={MapPin}>Directions</Button>
          <Button size="md" variant="outline" disabled>Reschedule</Button>
        </div>
        <p className="mt-2.5 flex items-center gap-1.5 text-[13px] text-[var(--pa-text-3)]">
          <CircleAlert className="h-4 w-4" aria-hidden="true" /> Changing a visit needs a connection.
        </p>
      </Card>
      <Card className="mt-3 opacity-80">
        <p className="text-[15px] font-semibold">Spirometry report</p>
        <p className="text-[14px] text-[var(--pa-text-2)]">Not saved on this phone · Connect to download</p>
      </Card>
      <Card className="mt-3">
        <p className="text-[15px] font-semibold">Message to the clinic</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-[14px] text-[var(--pa-text-2)]">
          <Clock className="h-4 w-4" aria-hidden="true" /> Waiting for network · sends automatically
        </p>
      </Card>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Force update & maintenance                                          */
/* ------------------------------------------------------------------ */

function ForceUpdateView() {
  const router = useRouter();
  return (
    <Screen hideOffline footer={<Button full icon={Rocket} onClick={() => router.toast('Opening the App Store…')}>Update now</Button>}>
      <StateArt icon={Rocket} tint="lilac" className="mt-10" />
      <StateText className="mt-3" title="Time to update" body="This version of CareDesk is no longer supported. Update to keep your health information safe. It takes about a minute." />
      <Card className="mt-8">
        <div className="flex items-center justify-between text-[14px]">
          <span className="text-[var(--pa-text-2)]">Your version</span>
          <span className="font-semibold tabular-nums">1.0.0</span>
        </div>
        <div className="mt-2 flex items-center justify-between text-[14px]">
          <span className="text-[var(--pa-text-2)]">New version</span>
          <span className="font-semibold tabular-nums text-[var(--pa-primary-ink)]">1.2.0</span>
        </div>
        <div className="my-4 border-t border-[var(--pa-border)]" />
        <p className="mb-3 text-[15px] font-bold">What’s new</p>
        <Bullets icon={Check} items={['Faster booking with fewer taps', 'Security fixes', 'Tamil language']} />
      </Card>
      <p className="mt-5 text-center text-[13px] text-[var(--pa-text-3)]">Your data is safe and will be there after the update.</p>
    </Screen>
  );
}

function MaintenanceView() {
  const router = useRouter();
  const { clinic } = usePatientApp();
  return (
    <Screen
      hideOffline
      footer={
        <div className="space-y-2">
          <Button full icon={RefreshCw} onClick={() => router.toast('Still updating. Please try again soon.')}>
            Try again
          </Button>
          <a href={`tel:${clinic.phone.replace(/\s/g, '')}`} className="flex h-[54px] items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold text-[var(--pa-primary-ink)]">
            <Phone className="h-5 w-5" aria-hidden="true" /> Call the clinic
          </a>
        </div>
      }
    >
      <StateArt icon={Wrench} tint="lemon" className="mt-10" />
      <StateText className="mt-3" title="We’re making a few improvements" body="CareDesk is back by 1:00 AM. Your appointments are safe and the clinic can still see them." />
      <Card tone="neutral" className="mt-8 flex items-center gap-3">
        <Clock className="h-5 w-5 shrink-0 text-[var(--pa-text-2)]" aria-hidden="true" />
        <p className="text-[14px] leading-snug text-[var(--pa-text-2)]">
          Planned work: <strong className="text-[var(--pa-text)]">11:00 PM – 1:00 AM</strong>. Medicine reminders still work while we’re away.
        </p>
      </Card>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Permission denied                                                   */
/* ------------------------------------------------------------------ */

type PermKind = 'camera' | 'location' | 'notifications' | 'calendar';
const PERMS: Record<PermKind, { icon: LucideIcon; tint: Tint; title: string; why: string; setting: string; alt: string; altToast: string }> = {
  camera: { icon: CameraOff, tint: 'peach', title: 'Camera is turned off', why: 'To scan a report or the check-in QR code, CareDesk needs your camera. We only use it while you’re scanning.', setting: 'Camera', alt: 'Choose from photos instead', altToast: 'Opening your photos…' },
  location: { icon: MapPinOff, tint: 'sky', title: 'Location is turned off', why: 'We use your location only to check you in when you reach the clinic, and only while the app is open.', setting: 'Location › While using the app', alt: 'Check in with the QR code instead', altToast: 'Opening the QR scanner…' },
  notifications: { icon: BellOff, tint: 'mint', title: 'Notifications are off', why: 'You might miss medicine reminders, a change to your visit, or the moment it’s your turn.', setting: 'Notifications › Allow', alt: 'Keep them off', altToast: 'We’ll show updates inside the app' },
  calendar: { icon: CalendarX, tint: 'lilac', title: 'Calendar access is off', why: 'To add visits to your calendar with alerts, CareDesk needs permission to add events. We never read your other events.', setting: 'Calendars › Add events only', alt: 'Add it myself', altToast: 'Copied the visit details' },
};

function PermissionDeniedView({ kind: kindProp }: { kind?: PermKind }) {
  const router = useRouter();
  const params = useParams();
  const kind = (kindProp ?? (params.kind as PermKind)) in PERMS ? (kindProp ?? (params.kind as PermKind)) : 'camera';
  const p = PERMS[kind];
  return (
    <Screen
      back
      hideOffline
      footer={
        <div className="space-y-2">
          <Button full icon={Settings} onClick={() => router.toast('Opening iPhone Settings › CareDesk')}>
            Open Settings
          </Button>
          <Button
            full
            variant="ghost"
            onClick={() => {
              router.toast(p.altToast);
              router.back();
            }}
          >
            {p.alt}
          </Button>
        </div>
      }
    >
      <StateArt icon={p.icon} tint={p.tint} className="mt-8" />
      <StateText className="mt-3" title={p.title} body={p.why} />
      <Card className="mt-8">
        <p className="mb-3 text-[15px] font-bold">To turn it on</p>
        <Bullets
          items={[
            <>Tap <strong>Open Settings</strong></>,
            <>Tap <strong>CareDesk</strong></>,
            <>Choose <strong>{p.setting}</strong></>,
          ]}
        />
      </Card>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Not found / broken link                                             */
/* ------------------------------------------------------------------ */

function NotFoundView({ variant: v }: { variant?: 'missing' | 'expired' }) {
  const router = useRouter();
  const params = useParams();
  const variant = v ?? (params.variant === 'expired' ? 'expired' : 'missing');
  const expired = variant === 'expired';
  return (
    <Screen
      back
      hideOffline
      footer={
        <div className="space-y-2">
          <Button full onClick={() => router.reset('home')}>
            Go to Home
          </Button>
          <Button full variant="ghost" onClick={() => router.push(expired ? 'new-message' : 'help')}>
            {expired ? 'Ask the sender for a new link' : 'Get help'}
          </Button>
        </div>
      }
    >
      <StateArt icon={Link2Off} tint={expired ? 'lemon' : 'neutral'} className="mt-10" />
      <StateText
        className="mt-3"
        title={expired ? 'This link has expired' : 'We couldn’t find that page'}
        body={expired ? 'Shared record links stop working after 24 hours or 7 days, to keep your information private.' : 'The link may be old, or the page has moved. Nothing is wrong with your account.'}
      />
      {!expired && <p className="mt-6 text-center text-[13px] text-[var(--pa-text-3)]">Error 404</p>}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Session expired                                                     */
/* ------------------------------------------------------------------ */

function SessionExpiredView() {
  const router = useRouter();
  const live = useLive();
  const { clinic, me, signOut } = usePatientApp();
  return (
    <Screen
      hideOffline
      footer={
        <Button
          full
          icon={LogIn}
          onClick={() => {
            if (live) signOut();
            router.reset('phone');
          }}
        >
          Sign in again
        </Button>
      }
    >
      <StateArt icon={ShieldCheck} tint="mint" className="mt-12" />
      <StateText className="mt-3" title="Please sign in again" body={`For your safety, we signed you out after ${clinic.sessionTimeoutMin} minutes without use. It only takes a code.`} />
      <Card tone="neutral" className="mt-8 flex items-center gap-3">
        <Avatar name={me.fullName} size={44} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold">{me.fullName}</p>
          <p className="text-[13px] tabular-nums text-[var(--pa-text-2)]">{me.phone.replace(/(\d{5})$/, '•••••')}</p>
        </div>
      </Card>
      <p className="mt-4 text-center text-[13px] text-[var(--pa-text-3)]">Nothing was lost. Your bookings and records are safe.</p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Generic error                                                       */
/* ------------------------------------------------------------------ */

function ErrorView({ retrying: r = false }: { retrying?: boolean }) {
  const router = useRouter();
  const [retrying, setRetrying] = useState(r);
  return (
    <Screen
      back
      hideOffline
      footer={
        <div className="space-y-2">
          <Button
            full
            icon={RefreshCw}
            loading={retrying}
            onClick={() => {
              setRetrying(true);
              window.setTimeout(() => {
                setRetrying(false);
                if (router.canGoBack) router.back();
                else router.reset('home');
              }, 1000);
            }}
          >
            Try again
          </Button>
          <Button full variant="ghost" onClick={() => router.push('report-problem')}>
            Report this problem
          </Button>
        </div>
      }
    >
      <StateArt icon={CircleAlert} tint="peach" className="mt-10" />
      <StateText className="mt-3" title="Something went wrong" body="That’s on us, not you. Your information is safe. Please try again in a moment." />
      <p className="mt-6 text-center text-[13px] tabular-nums text-[var(--pa-text-3)]">Reference: E-5021 · CareDesk 1.0.0</p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Routes & gallery                                                    */
/* ------------------------------------------------------------------ */

export const systemRoutes: RouteMap = {
  offline: () => <OfflineView />,
  'force-update': () => <ForceUpdateView />,
  maintenance: () => <MaintenanceView />,
  'permission-denied': () => <PermissionDeniedView />,
  'not-found': () => <NotFoundView />,
  'session-expired': () => <SessionExpiredView />,
  error: () => <ErrorView />,
};

const m = 'system' as const;
export const systemScreens: ScreenSpec[] = [
  { id: 'sys-offline', module: m, name: 'Offline', note: 'Full-screen state that says what still works and what needs a connection.', route: 'offline', render: () => <OfflineView />, hero: true },
  { id: 'sys-offline-banner', module: m, name: 'Offline · banner', note: 'Every screen gets a calm banner with the last update time; saved data stays usable.', route: 'appointments', render: () => <OfflineBannerView /> },
  { id: 'sys-force-update', module: m, name: 'Force update', note: 'Only when a version is unsafe; explains why and what’s new.', route: 'force-update', render: () => <ForceUpdateView /> },
  { id: 'sys-maintenance', module: m, name: 'Maintenance', note: 'Says when it’s back, that bookings are safe, and offers a phone number.', route: 'maintenance', render: () => <MaintenanceView /> },
  { id: 'sys-perm-camera', module: m, name: 'Camera denied', note: 'Explains why, how to turn it on, and a way forward without it.', route: 'permission-denied', routeParams: { kind: 'camera' }, render: () => <PermissionDeniedView kind="camera" /> },
  { id: 'sys-perm-location', module: m, name: 'Location denied', note: 'Check-in still works with the QR code.', route: 'permission-denied', routeParams: { kind: 'location' }, render: () => <PermissionDeniedView kind="location" /> },
  { id: 'sys-perm-notifications', module: m, name: 'Notifications denied', note: 'Names what they might miss, without pressure.', route: 'permission-denied', routeParams: { kind: 'notifications' }, render: () => <PermissionDeniedView kind="notifications" /> },
  { id: 'sys-perm-calendar', module: m, name: 'Calendar denied', note: 'Add-only access; offers to copy the details instead.', route: 'permission-denied', routeParams: { kind: 'calendar' }, render: () => <PermissionDeniedView kind="calendar" /> },
  { id: 'sys-404', module: m, name: 'Page not found', note: 'Broken deep link: reassures the account is fine and goes Home.', route: 'not-found', render: () => <NotFoundView variant="missing" /> },
  { id: 'sys-link-expired', module: m, name: 'Shared link expired', note: 'Expired share links explain the privacy reason.', route: 'not-found', routeParams: { variant: 'expired' }, render: () => <NotFoundView variant="expired" /> },
  { id: 'sys-session-expired', module: m, name: 'Session expired', note: 'Signed out after inactivity; one button to sign in with a code.', route: 'session-expired', render: () => <SessionExpiredView /> },
  { id: 'sys-biometric-failed', module: m, name: 'Face ID failed', note: 'Lock screen after a failed scan: try again or use the PIN.', route: 'lock', render: () => <LockView variant="failed" /> },
  { id: 'sys-error', module: m, name: 'Something went wrong', note: 'Generic error with retry and a reference number.', route: 'error', render: () => <ErrorView /> },
];
