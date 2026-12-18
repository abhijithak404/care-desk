'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Bell,
  CalendarPlus,
  CircleCheck,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FileText,
  Hourglass,
  LayoutGrid,
  Lock,
  MessageSquareReply,
  RotateCcw,
  Smartphone,
  Stethoscope,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { PageFrame } from '@/components/workspace/WorkspaceProvider';
import { Card, CardHeader, PageHeader, Pill, Toggle } from '@/components/ui/primitives';
import { TODAY } from '@/lib/seed';
import { getDoctorSlots } from '@/lib/scheduling';
import { minutesUntil } from '@/lib/dates';
import { PatientAppProvider, usePatientApp } from './core/PatientAppContext';
import { LiveRouter, useRouter } from './core/router';
import { PhoneFrame, PHONE_H } from './core/PhoneFrame';
import { ToastHost, cx } from './core/ui';
import { MODULES } from './core/registry';
import { ROUTES, SCREENS } from './screens';
import { LANGS } from './core/i18n';

const ONBOARDING_ROUTES = new Set(['splash', 'welcome', 'language', 'phone', 'otp', 'profile-setup', 'profile-setup-2', 'link-record', 'consent', 'permissions', 'app-lock-setup', 'onboarding-done', 'minor-blocked']);

/* ------------------------------------------------------------------ */
/* Phone runtime                                                       */
/* ------------------------------------------------------------------ */

function MissingRoute() {
  const router = useRouter();
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[var(--pa-bg)] p-8 text-center">
      <p className="text-[17px] font-bold">This screen isn’t built yet</p>
      <p className="text-[14px] text-[var(--pa-text-2)]">Route “{router.current.name}”</p>
      <button type="button" className="h-12 rounded-2xl bg-[var(--pa-primary)] px-5 font-semibold text-[var(--pa-on-primary)]" onClick={() => router.reset('home')}>
        Go home
      </button>
    </div>
  );
}

class ScreenBoundary extends React.Component<{ children: React.ReactNode; resetKey: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (this.state.error) {
      return (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[var(--pa-bg)] p-8 text-center">
          <p className="text-[17px] font-bold">Something went wrong on this screen</p>
          <p className="text-[13px] text-[var(--pa-text-2)]">{this.state.error.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

/** In-app push banner that slides in when the clinic does something. */
function PushBanner() {
  const { notifications, markNotificationRead, hydrated } = usePatientApp();
  const router = useRouter();
  const seen = useRef<Set<string> | null>(null);
  const [shown, setShown] = useState<(typeof notifications)[number] | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    if (!seen.current) {
      seen.current = new Set(notifications.map((n) => n.id));
      return;
    }
    const fresh = notifications.find((n) => !n.read && !seen.current!.has(n.id));
    notifications.forEach((n) => seen.current!.add(n.id));
    if (!fresh) return;
    const show = window.setTimeout(() => setShown(fresh), 0);
    const hide = window.setTimeout(() => setShown((s) => (s?.id === fresh.id ? null : s)), 5200);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [hydrated, notifications]);

  if (!shown) return null;
  return (
    <button
      type="button"
      onClick={() => {
        markNotificationRead(shown.id);
        if (shown.route) router.push(shown.route.name, shown.route.params);
        setShown(null);
      }}
      className="pa-anim-pop absolute inset-x-2.5 top-[52px] z-[65] rounded-[22px] bg-[var(--pa-surface)]/95 p-3 text-left shadow-[var(--pa-shadow-lg)] backdrop-blur"
      aria-live="polite"
    >
      <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--pa-text-3)]">
        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[var(--pa-primary)] text-[var(--pa-on-primary)]">
          <Bell className="h-3 w-3" />
        </span>
        CareDesk · now
      </span>
      <span className="mt-1 block text-[15px] font-bold text-[var(--pa-text)]">{shown.title}</span>
      <span className="block text-[13px] leading-snug text-[var(--pa-text-2)]">{shown.body}</span>
    </button>
  );
}

function PhoneRuntime() {
  const router = useRouter();
  const { session, hapticSignal } = { ...usePatientApp(), hapticSignal: router.hapticSignal };
  const Current = ROUTES[router.current.name] ?? MissingRoute;
  const LockScreen = ROUTES.lock;

  // Keep the phone consistent with the session: signed out → onboarding / sign in.
  useEffect(() => {
    if (!session.signedIn && !ONBOARDING_ROUTES.has(router.current.name)) {
      const target = session.onboarded ? 'phone' : ROUTES.splash ? 'splash' : 'welcome';
      const h = window.setTimeout(() => router.reset(target), 0);
      return () => window.clearTimeout(h);
    }
  }, [router, session.onboarded, session.signedIn]);

  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (!hapticSignal) return;
    const on = window.setTimeout(() => setFlash(true), 0);
    const off = window.setTimeout(() => setFlash(false), 220);
    return () => {
      window.clearTimeout(on);
      window.clearTimeout(off);
    };
  }, [hapticSignal]);

  return (
    <>
      <ScreenBoundary resetKey={router.current.key}>
        <Current key={router.current.key} />
      </ScreenBoundary>
      {session.locked && LockScreen && (
        <div className="absolute inset-0 z-[66]">
          <LockScreen />
        </div>
      )}
      <PushBanner />
      <ToastHost />
      {flash && <div className={cx('pointer-events-none absolute inset-0 z-[80] rounded-[48px] ring-4', hapticSignal?.kind === 'warning' ? 'ring-amber-400/60' : 'ring-teal-400/50')} aria-hidden="true" />}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Side panels                                                         */
/* ------------------------------------------------------------------ */

function ControlButton({ icon: Icon, label, hint, onClick, disabled, tone = 'default' }: { icon: React.ComponentType<{ className?: string }>; label: string; hint?: string; onClick: () => void; disabled?: boolean; tone?: 'default' | 'warn' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-left transition hover:border-[var(--brand-primary)] hover:bg-[var(--brand-soft)] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-[var(--border-subtle)] disabled:hover:bg-[var(--bg-surface)]"
    >
      <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', tone === 'warn' ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300' : 'bg-[var(--brand-soft)] text-[var(--brand-primary)]')}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-[var(--text-primary)]">{label}</span>
        {hint && <span className="mt-0.5 block text-xs leading-snug text-[var(--text-secondary)]">{hint}</span>}
      </span>
    </button>
  );
}

function ClinicControls() {
  const app = usePatientApp();
  const router = useRouter();
  const { patientApp, allDoctors, appointments, holidays, pushToast } = useClinic();
  const apt = app.nextAppointment;
  const q = app.activeQueue;
  // Act on the visit the phone is following (the live queue) first, else the next visit today.
  const todayApt = q?.appointment ?? (apt && apt.date === TODAY ? apt : null);

  const bookSoon = useCallback(() => {
    for (const d of allDoctors.filter((x) => x.acceptsOnlineBooking && x.onboardingStatus === 'active')) {
      const { slots } = getDoctorSlots(d, TODAY, { appointments, holidays, durationMin: 20 });
      const s = slots.find((x) => x.status === 'free' && minutesUntil(TODAY, x.time) >= 10 && minutesUntil(TODAY, x.time) <= 120);
      if (s) {
        const r = patientApp.book({ patientId: app.activeId, doctorId: d.id, date: TODAY, startTime: s.time, type: 'Consultation', reason: 'Cough and mild fever', bookedBy: app.me.fullName });
        if (r.ok && r.appointment) {
          router.reset('home');
          pushToast({ title: 'Demo visit booked from the app', description: `${d.name} today at ${s.time}. Check-in is open.`, variant: 'success' });
          return;
        }
      }
    }
    app.setDemoOpenCheckIn(true);
    pushToast({ title: 'No slot in the next 2 hours', description: 'Check-in was opened early for the next visit instead.', variant: 'info' });
  }, [allDoctors, app, appointments, holidays, patientApp, pushToast, router]);

  return (
    <Card>
      <CardHeader title="Act as the clinic" description="Do what the front desk or doctor would do. The phone updates live." icon={Stethoscope} />
      <div className="grid gap-2">
        <ControlButton icon={CalendarPlus} label="Give me a visit in the next hour" hint="Books a real slot today so check-in opens." onClick={bookSoon} />
        <ControlButton icon={Hourglass} label="Call me in" hint={q ? `Moves ${q.entry.tokenNo} to the front: “Please go to ${q.room}”.` : 'Check in first.'} disabled={!q || q.state !== 'waiting'} onClick={() => q && patientApp.demo.callPatient(q.appointment.id)} />
        <ControlButton
          icon={Clock}
          label={todayApt && (app.doctorById(todayApt.doctorId)?.delayMinutes ?? 0) > 0 ? 'Clear the delay' : 'Announce a 15-min delay'}
          hint={todayApt ? `For ${todayApt.doctorName}.` : 'Needs a visit today.'}
          tone="warn"
          disabled={!todayApt}
          onClick={() => todayApt && patientApp.demo.announceDelay(todayApt.doctorId, (app.doctorById(todayApt.doctorId)?.delayMinutes ?? 0) > 0 ? 0 : 15)}
        />
        <ControlButton icon={Stethoscope} label="Start the consultation" disabled={!q || q.state === 'in_consultation'} hint="Doctor calls the patient in." onClick={() => q && patientApp.demo.startVisit(q.appointment.id)} />
        <ControlButton
          icon={ClipboardCheck}
          label="Finish the visit"
          hint="Signs the note: summary and prescription go to the phone."
          disabled={!todayApt || !['waiting', 'checked_in', 'in_consultation'].includes(todayApt.status)}
          onClick={() => todayApt && patientApp.demo.completeVisit(todayApt.id)}
        />
        <ControlButton icon={FileText} label="Share a lab report" hint="“A new report is available.”" onClick={() => patientApp.demo.shareReport(app.activeId)} />
        <ControlButton icon={MessageSquareReply} label="Reply to the patient’s message" disabled={!app.conversations.length} onClick={() => patientApp.demo.replyToPatient(app.activeId)} />
        <ControlButton icon={XCircle} label="Cancel their next visit" hint="Doctor unavailable. Shows the apology and rebooking." tone="warn" disabled={!apt || !['scheduled', 'confirmed'].includes(apt.status)} onClick={() => apt && patientApp.demo.clinicCancel(apt.id)} />
      </div>
    </Card>
  );
}

function PhoneControls() {
  const app = usePatientApp();
  const router = useRouter();
  const { resetDemoData } = useClinic();
  return (
    <Card>
      <CardHeader title="Phone" description="Device conditions and shortcuts." icon={Smartphone} />
      <div className="space-y-3.5">
        <Toggle checked={app.offline} onChange={app.setOffline} label="Offline" description="Shows cached data and the offline banner." />
        <Toggle checked={app.prefs.theme === 'dark'} onChange={(v) => app.setPrefs({ theme: v ? 'dark' : 'light' })} label="Dark mode" />
        <Toggle checked={app.prefs.simpleMode} onChange={(v) => app.setPrefs({ simpleMode: v })} label="Simple mode" description="Bigger, fewer things on Home (for older adults)." />
        <Toggle checked={app.demoOpenCheckIn} onChange={app.setDemoOpenCheckIn} label="Open check-in early" description="Normally opens 60 minutes before." />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1.5" role="group" aria-label="Text size">
        {(['default', 'large', 'xl'] as const).map((s) => (
          <button key={s} type="button" onClick={() => app.setPrefs({ textSize: s })} aria-pressed={app.prefs.textSize === s} className={cx('h-9 rounded-xl border text-xs font-semibold', app.prefs.textSize === s ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]' : 'border-[var(--border-subtle)] text-[var(--text-secondary)]')}>
            {s === 'default' ? 'Text: Default' : s === 'large' ? 'Large' : 'Extra large'}
          </button>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-3 gap-1.5" role="group" aria-label="Language">
        {LANGS.map((l) => (
          <button key={l.code} type="button" onClick={() => app.setPrefs({ lang: l.code })} aria-pressed={app.prefs.lang === l.code} className={cx('h-9 rounded-xl border text-xs font-semibold', app.prefs.lang === l.code ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] text-[var(--brand-primary)]' : 'border-[var(--border-subtle)] text-[var(--text-secondary)]')}>
            {l.native}
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" className="btn-secondary h-9 gap-1.5 text-xs" onClick={() => app.lock()}>
          <Lock className="h-3.5 w-3.5" /> Lock app
        </button>
        <button type="button" className="btn-secondary h-9 gap-1.5 text-xs" onClick={() => { app.restartOnboarding(); router.reset(ROUTES.splash ? 'splash' : 'welcome'); }}>
          <UserPlus className="h-3.5 w-3.5" /> New user
        </button>
        <button type="button" className="btn-secondary h-9 gap-1.5 text-xs" onClick={() => router.reset('home')}>
          Go to Home
        </button>
        <button type="button" className="btn-secondary h-9 gap-1.5 text-xs" onClick={() => { resetDemoData(); router.reset('home'); }}>
          <RotateCcw className="h-3.5 w-3.5" /> Reset demo
        </button>
      </div>
    </Card>
  );
}

function JumpTo() {
  const router = useRouter();
  const groups = useMemo(
    () =>
      MODULES.map((m) => ({
        ...m,
        routes: Array.from(new Map(SCREENS.filter((s) => s.module === m.key && s.route && ROUTES[s.route]).map((s) => [s.route! + JSON.stringify(s.routeParams ?? {}), s])).values()),
      })).filter((g) => g.routes.length),
    []
  );
  return (
    <Card>
      <CardHeader title="Jump to a screen" description="Opens it in the phone with live data." icon={LayoutGrid} />
      <label className="sr-only" htmlFor="jump">Screen</label>
      <select
        id="jump"
        className="field"
        value=""
        onChange={(e) => {
          const [name, params] = e.target.value.split('|');
          if (name) router.push(name, params ? JSON.parse(params) : undefined);
        }}
      >
        <option value="">Choose a screen…</option>
        {groups.map((g) => (
          <optgroup key={g.key} label={g.title}>
            {g.routes.map((s) => (
              <option key={s.id} value={`${s.route}|${s.routeParams ? JSON.stringify(s.routeParams) : ''}`}>
                {s.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <p className="mt-2 text-xs text-[var(--text-muted)]">
        Current screen: <span className="font-mono">{router.current.name}</span>
      </p>
    </Card>
  );
}

const LINK_FOR: Record<string, { href: string; label: string }> = {
  booking: { href: '/calendar', label: 'Calendar' },
  arrival: { href: '/queue', label: 'Live Queue' },
  message: { href: '/messages', label: 'Messages' },
  cancellation: { href: '/calendar', label: 'Calendar' },
  delay: { href: '/queue', label: 'Live Queue' },
  report: { href: '/reports', label: 'Reports' },
};

function LiveFeed() {
  const { notifications } = useClinic();
  const recent = notifications.filter((n) => n.date === TODAY).slice(0, 7);
  return (
    <Card>
      <CardHeader title="What the clinic sees" description="Dashboard notifications, newest first. App actions land here instantly." icon={Bell} />
      {recent.length === 0 ? (
        <p className="text-sm text-[var(--text-secondary)]">Nothing yet today. Book or check in from the phone.</p>
      ) : (
        <ul className="space-y-2" aria-live="polite">
          {recent.map((n) => {
            const link = n.link ? { href: n.link, label: LINK_FOR[n.type]?.label ?? 'Open' } : LINK_FOR[n.type];
            return (
              <li key={n.id} className="rounded-2xl border border-[var(--border-subtle)] p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{n.title}</p>
                  <span className="shrink-0 text-[11px] text-[var(--text-muted)] tabular-nums">{n.timestamp}</span>
                </div>
                <p className="mt-0.5 text-xs leading-snug text-[var(--text-secondary)]">{n.body}</p>
                {link && (
                  <Link href={link.href} target="_blank" className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-primary)] hover:underline">
                    Open {link.label} <ExternalLink className="h-3 w-3" />
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

function useFitScale() {
  const [scale, setScale] = useState(0.86);
  useEffect(() => {
    const fit = () => setScale(Math.max(0.6, Math.min(1, (window.innerHeight - 150) / (PHONE_H + 24))));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return scale;
}

function PrototypeBody() {
  const scale = useFitScale();
  const app = usePatientApp();
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[auto_minmax(0,1fr)]">
      <div className="flex flex-col items-center gap-3 xl:sticky xl:top-20">
        <PhoneFrame scale={scale} label="CareDesk Patient prototype">
          <PhoneRuntime />
        </PhoneFrame>
        <p className="flex flex-wrap items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
          <Pill tone="brand">Synthetic demo data</Pill>
          Signed in as {app.me.fullName} ({app.me.patientCode})
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <ClinicControls />
          <JumpTo />
        </div>
        <div className="space-y-4">
          <LiveFeed />
          <PhoneControls />
          <Card>
            <CardHeader title="Try this" icon={CircleCheck} />
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-[var(--text-secondary)]">
              <li>Tap <b>Book</b> and finish the four steps. It appears on the web Calendar.</li>
              <li>Use <b>Give me a visit in the next hour</b>, then <b>Check in</b> on Home. It appears on the Live Queue.</li>
              <li>Announce a delay, then <b>Call me in</b>. Watch the queue screen change.</li>
              <li><b>Finish the visit</b>: the summary and prescription arrive. Set reminders.</li>
              <li>Turn on <b>Offline</b>, <b>Dark mode</b> or <b>Extra large</b> text.</li>
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Prototype() {
  const sp = useSearchParams();
  const initial = sp.get('route') ?? 'home';
  let initialParams: Record<string, string> | undefined;
  try {
    initialParams = sp.get('params') ? JSON.parse(sp.get('params')!) : undefined;
  } catch {
    initialParams = undefined;
  }
  return (
    <PageFrame>
      <PageHeader
        eyebrow={<Link href="/mobile-apps/patient" className="inline-flex items-center gap-1 hover:text-[var(--brand-primary)]"><ArrowLeft className="h-3 w-3" /> Patient app</Link>}
        title="Patient app prototype"
        description="A working CareDesk Patient app on the same data as this dashboard. Everything you do on the phone shows up in Calendar, Live Queue, Messages and Billing."
        actions={
          <>
            <Link href="/mobile-apps/patient" className="btn-secondary h-10 gap-2 px-4 text-sm">
              <LayoutGrid className="h-4 w-4" /> All screens
            </Link>
            <Link href="/queue" target="_blank" className="btn-secondary h-10 gap-2 px-4 text-sm">
              <ExternalLink className="h-4 w-4" /> Live Queue
            </Link>
          </>
        }
      />
      <PatientAppProvider>
        <LiveRouter initial={initial} initialParams={initialParams}>
          <PrototypeBody />
        </LiveRouter>
      </PatientAppProvider>
    </PageFrame>
  );
}

export default Prototype;
