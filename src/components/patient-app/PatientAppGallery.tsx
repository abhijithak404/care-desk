'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter as useNextRouter, useSearchParams } from 'next/navigation';
import {
  Accessibility,
  ArrowRight,
  BellRing,
  CalendarCheck2,
  ClipboardList,
  CreditCard,
  ExternalLink,
  FileHeart,
  HeartHandshake,
  Hourglass,
  Languages,
  LayoutGrid,
  Lock,
  MessageSquare,
  MonitorSmartphone,
  Moon,
  Play,
  ShieldCheck,
  Smartphone,
  Sun,
  Users,
  WifiOff,
} from 'lucide-react';
import { PageFrame } from '@/components/workspace/WorkspaceProvider';
import { Card, CardHeader, PageHeader, Pill, Segmented } from '@/components/ui/primitives';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { PatientAppProvider } from './core/PatientAppContext';
import { StaticRouter } from './core/router';
import { PhoneFrame } from './core/PhoneFrame';
import { MODULES, type ModuleKey, type ScreenSpec } from './core/registry';
import { SCREENS, ROUTES } from './screens';
import { DesignSystem } from './DesignSystem';
import { cx } from './core/ui';

type Tab = 'overview' | 'screens' | 'design' | 'connection';

/* ------------------------------------------------------------------ */
/* Frames                                                              */
/* ------------------------------------------------------------------ */

class FrameBoundary extends React.Component<{ children: React.ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: Error) {
    return { error: e.message };
  }
  render() {
    if (this.state.error)
      return (
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--pa-bg)] p-6 text-center text-[13px] text-[var(--pa-danger)]">
          Couldn’t render this screen: {this.state.error}
        </div>
      );
    return this.props.children;
  }
}

/** Mounts its phone only once it scrolls near the viewport (100+ phones on one page). */
function LazyFrame({ spec, scale, theme, onOpen }: { spec: ScreenSpec; scale: number; theme: 'light' | 'dark'; onOpen?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setVisible(true), { rootMargin: '800px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const w = (390 + 24) * scale;
  const h = (844 + 24) * scale;
  return (
    <figure className="flex flex-col items-center">
      <div ref={ref} style={{ width: w, height: h }} className="relative">
        {visible ? (
          <>
            <div className="pointer-events-none" inert>
              <PhoneFrame scale={scale} theme={theme} label={spec.name}>
                <StaticRouter name={spec.route ?? spec.id} params={spec.routeParams}>
                  <FrameBoundary>{spec.render()}</FrameBoundary>
                </StaticRouter>
              </PhoneFrame>
            </div>
            <button
              type="button"
              onClick={onOpen}
              className="absolute inset-0 rounded-[60px] focus-visible:outline-offset-4"
              aria-label={`Open ${spec.name} larger`}
            />
          </>
        ) : (
          <div className="h-full w-full animate-pulse rounded-[40px] bg-[var(--bg-muted)]" aria-hidden="true" />
        )}
      </div>
      <figcaption className="mt-3 w-full px-1" style={{ maxWidth: w }}>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
          {spec.name}
          {spec.hero && <Pill tone="brand">Hero</Pill>}
        </p>
        {spec.note && <p className="mt-0.5 text-xs leading-snug text-[var(--text-secondary)]">{spec.note}</p>}
      </figcaption>
    </figure>
  );
}

function protoHref(spec: ScreenSpec) {
  const p = new URLSearchParams({ route: spec.route ?? 'home' });
  if (spec.routeParams) p.set('params', JSON.stringify(spec.routeParams));
  return `/mobile-apps/patient/prototype?${p.toString()}`;
}

function FrameDialog({ spec, theme, onClose }: { spec: ScreenSpec | null; theme: 'light' | 'dark'; onClose: () => void }) {
  return (
    <NativeDialog
      open={Boolean(spec)}
      onClose={onClose}
      titleId="frame-title"
      title={spec?.name ?? ''}
      subtitle={spec ? MODULES.find((m) => m.key === spec.module)?.title : undefined}
      maxWidthClass="max-w-3xl"
      footer={
        spec?.route && ROUTES[spec.route] ? (
          <div className="flex justify-end">
            <Link href={protoHref(spec)} className="btn-primary h-10 gap-2 px-4 text-sm">
              <Play className="h-4 w-4" /> Open in prototype
            </Link>
          </div>
        ) : undefined
      }
    >
      {spec && (
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
          <PhoneFrame scale={0.78} theme={theme} label={spec.name}>
            <StaticRouter name={spec.route ?? spec.id} params={spec.routeParams}>
              <FrameBoundary>{spec.render()}</FrameBoundary>
            </StaticRouter>
          </PhoneFrame>
          <div className="min-w-0 flex-1 space-y-3 text-sm text-[var(--text-secondary)]">
            {spec.note && <p className="text-base text-[var(--text-primary)]">{spec.note}</p>}
            <p>
              Screen id <code className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5 text-xs">{spec.id}</code>
              {spec.route && (
                <>
                  {' '}· route <code className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5 text-xs">{spec.route}</code>
                </>
              )}
            </p>
            <p>Frames show the live demo data, so they match the prototype. States that depend on timing (queue, delays, slot taken) use sample data.</p>
          </div>
        </div>
      )}
    </NativeDialog>
  );
}

/* ------------------------------------------------------------------ */
/* Tabs                                                                */
/* ------------------------------------------------------------------ */

function ScreensTab({ theme, moduleFilter, setModuleFilter }: { theme: 'light' | 'dark'; moduleFilter: ModuleKey | 'all'; setModuleFilter: (m: ModuleKey | 'all') => void }) {
  const [open, setOpen] = useState<ScreenSpec | null>(null);
  const [scale, setScale] = useState(0.56);
  const groups = MODULES.map((m) => ({ ...m, screens: SCREENS.filter((s) => s.module === m.key) })).filter((g) => g.screens.length && (moduleFilter === 'all' || g.key === moduleFilter));
  return (
    <>
      <div className="sticky top-16 z-20 -mx-4 mb-6 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 px-4 py-3 backdrop-blur lg:-mx-7 lg:px-7">
        <div className="flex flex-wrap items-center gap-2">
          <div className="pa-scroll flex min-w-0 flex-1 gap-1.5 overflow-x-auto" role="group" aria-label="Filter by module">
            <button type="button" onClick={() => setModuleFilter('all')} className={cx('chip shrink-0', moduleFilter === 'all' && 'chip-on')}>
              All · {SCREENS.length}
            </button>
            {MODULES.map((m) => {
              const n = SCREENS.filter((s) => s.module === m.key).length;
              return (
                <button key={m.key} type="button" onClick={() => setModuleFilter(m.key)} className={cx('chip shrink-0', moduleFilter === m.key && 'chip-on')} disabled={!n}>
                  {m.title} · {n}
                </button>
              );
            })}
          </div>
          <Segmented
            value={String(scale)}
            onChange={(v) => setScale(Number(v))}
            options={[
              { value: '0.42', label: 'S' },
              { value: '0.56', label: 'M' },
              { value: '0.72', label: 'L' },
            ]}
            label="Frame size"
          />
        </div>
      </div>
      {groups.length === 0 && <p className="py-20 text-center text-sm text-[var(--text-secondary)]">Screens are being built. Refresh in a moment.</p>}
      <div className="space-y-14">
        {groups.map((g) => (
          <section key={g.key} aria-labelledby={`mod-${g.key}`} id={`m-${g.key}`}>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id={`mod-${g.key}`} className="text-lg font-bold text-[var(--text-primary)]">
                  {g.title} <span className="text-sm font-medium text-[var(--text-muted)]">· {g.screens.length} screens</span>
                </h2>
                <p className="mt-0.5 max-w-2xl text-sm text-[var(--text-secondary)]">{g.blurb}</p>
              </div>
            </div>
            <div className="grid justify-items-center gap-x-6 gap-y-10" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${Math.round(414 * scale)}px, 1fr))` }}>
              {g.screens.map((s) => (
                <LazyFrame key={s.id} spec={s} scale={scale} theme={theme} onOpen={() => setOpen(s)} />
              ))}
            </div>
          </section>
        ))}
      </div>
      <FrameDialog spec={open} theme={theme} onClose={() => setOpen(null)} />
    </>
  );
}

const PRINCIPLES = [
  { icon: HeartHandshake, title: 'Calm and reassuring', body: 'Soft teal, plain words, red only for real safety issues.' },
  { icon: CalendarCheck2, title: 'One-minute booking', body: 'Four steps, smart defaults, the earliest slot highlighted.' },
  { icon: Smartphone, title: 'Thumb-friendly', body: 'Main actions in the lower half; every target 48 px or more.' },
  { icon: Hourglass, title: 'Honest about waiting', body: 'Real queue position and estimate, delays explained.' },
  { icon: Users, title: 'Family-ready', body: 'Switch between yourself, children and parents in one tap.' },
  { icon: Lock, title: 'Private by default', body: 'App lock, no health details on the lock screen, consent for sharing.' },
  { icon: Accessibility, title: 'Works for everyone', body: 'Large text, high contrast, simple mode, Hindi and Kannada.' },
];

const PERSONAS = [
  { name: 'Meera, 34', role: 'Working parent', need: 'Books for herself and two children, one-handed, on the move.' },
  { name: 'Rajan, 68', role: 'Diabetes and blood pressure', need: 'Large text, simple mode, medicine reminders, Kannada.' },
  { name: 'Anita, 41', role: 'Caregiver for her mother', need: 'Shared access to appointments and reports in another city.' },
  { name: 'Arjun, 22', role: 'Student', need: 'Fast first sign-up, no paperwork, digital prescriptions.' },
];

function OverviewTab({ theme, goScreens }: { theme: 'light' | 'dark'; goScreens: (m?: ModuleKey) => void }) {
  const heroes = SCREENS.filter((s) => s.hero);
  const [open, setOpen] = useState<ScreenSpec | null>(null);
  return (
    <div className="space-y-8">
      <section aria-labelledby="hero-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="hero-title" className="text-lg font-bold">Key screens</h2>
            <p className="text-sm text-[var(--text-secondary)]">The screens patients use most. Scroll sideways; click one to see it larger.</p>
          </div>
          <button type="button" className="btn-secondary h-9 gap-1.5 px-3 text-sm" onClick={() => goScreens()}>
            All {SCREENS.length} screens <ArrowRight className="h-4 w-4" />
          </button>
        </div>
        {heroes.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--border-strong)] p-10 text-center text-sm text-[var(--text-secondary)]">Screens are being built. Refresh in a moment.</p>
        ) : (
          <div className="pa-scroll -mx-4 flex gap-8 overflow-x-auto px-4 pb-4 lg:-mx-7 lg:px-7">
            {heroes.map((s) => (
              <LazyFrame key={s.id} spec={s} scale={0.62} theme={theme} onOpen={() => setOpen(s)} />
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="What it is" icon={MonitorSmartphone} />
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            CareDesk Patient lets people book visits, check in on arrival, see how long they will wait, and keep prescriptions and reports in one safe place, for
            themselves and their family. It is the patient half of this dashboard: every action on the phone shows up here instantly, and every clinic action (a delay, a
            finished consultation, a shared report, a bill) reaches the patient as a calm notification. iOS and Android, one React Native codebase.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { k: `${SCREENS.length}`, v: 'screens & states' },
              { k: '13', v: 'modules' },
              { k: '< 60 s', v: 'to book' },
              { k: '3', v: 'languages' },
            ].map((x) => (
              <div key={x.v} className="rounded-2xl bg-[var(--bg-muted)] p-3">
                <p className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">{x.k}</p>
                <p className="text-xs text-[var(--text-secondary)]">{x.v}</p>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Navigation" icon={LayoutGrid} />
          <ol className="space-y-2 text-sm">
            {[
              ['Home', 'Today at a glance, next visit, medicines'],
              ['Visits', 'Upcoming and past, booking'],
              ['Records', 'Prescriptions, reports, summaries'],
              ['Messages', 'Questions to the clinic'],
              ['Profile', 'Family, settings, help'],
            ].map(([a, b], i) => (
              <li key={a} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-xs font-bold text-[var(--brand-primary)]">{i + 1}</span>
                <span>
                  <b className="text-[var(--text-primary)]">{a}</b> <span className="text-[var(--text-secondary)]">· {b}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-[var(--text-muted)]">A floating Book button sits above Home and Visits. The person switcher is on Home, Visits and Records.</p>
        </Card>
      </div>

      <section aria-labelledby="principles">
        <h2 id="principles" className="mb-3 text-lg font-bold">Design principles</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {PRINCIPLES.map((p) => (
            <Card key={p.title}>
              <p.icon className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
              <p className="mt-2 text-sm font-bold text-[var(--text-primary)]">{p.title}</p>
              <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{p.body}</p>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="personas">
        <h2 id="personas" className="mb-3 text-lg font-bold">Who it’s for</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {PERSONAS.map((p) => (
            <Card key={p.name}>
              <p className="text-sm font-bold text-[var(--text-primary)]">{p.name}</p>
              <p className="text-xs font-semibold text-[var(--brand-primary)]">{p.role}</p>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{p.need}</p>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="modules">
        <h2 id="modules" className="mb-3 text-lg font-bold">Modules</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {MODULES.map((m) => {
            const n = SCREENS.filter((s) => s.module === m.key).length;
            return (
              <button key={m.key} type="button" onClick={() => goScreens(m.key)} className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-left transition hover:border-[var(--brand-primary)]">
                <p className="flex items-center justify-between text-sm font-bold text-[var(--text-primary)]">
                  {m.title}
                  <span className="text-xs font-medium text-[var(--text-muted)]">{n} screens</span>
                </p>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">{m.blurb}</p>
              </button>
            );
          })}
        </div>
      </section>
      <FrameDialog spec={open} theme={theme} onClose={() => setOpen(null)} />
    </div>
  );
}

const CONNECTIONS: { icon: React.ComponentType<{ className?: string }>; phone: string; web: string; href: string; page: string }[] = [
  { icon: CalendarCheck2, phone: 'Patient books, reschedules or cancels', web: 'Appears on the Calendar and Appointments list at once; the desk gets a notification; a freed slot is offered to the waitlist.', href: '/calendar', page: 'Calendar' },
  { icon: Hourglass, phone: 'Patient taps “I’ve arrived” or scans the entrance QR', web: 'Card appears in Waiting on the Live Queue board with an “App” badge and any pre-visit answers.', href: '/queue', page: 'Live Queue' },
  { icon: BellRing, phone: 'Queue position, estimate, “your turn”, delay banner', web: 'Driven by the queue board: Call next, reorder, Announce delay, doctor breaks and leave.', href: '/queue', page: 'Live Queue' },
  { icon: ClipboardList, phone: 'Visit summary, prescription, medicine reminders', web: 'Created when the doctor signs the consultation note. Private remarks and exam notes never leave the clinic.', href: '/dashboard', page: 'Doctor workspace' },
  { icon: FileHeart, phone: '“A new report is available”', web: 'Sent when staff share a reviewed report with the patient on the Reports page.', href: '/reports', page: 'Reports' },
  { icon: MessageSquare, phone: 'Patient messages and refill requests', web: 'Land in the Messages inbox with topic, assignee and urgency; staff replies come back to the phone.', href: '/messages', page: 'Messages' },
  { icon: CreditCard, phone: 'Bills and UPI / card payments', web: 'Invoices from Billing; a payment made in the app records an online payment and a receipt.', href: '/billing', page: 'Billing' },
  { icon: Users, phone: 'Adding a child or parent', web: 'Creates a linked patient record (guardian set) on the Patients list.', href: '/patients', page: 'Patients' },
  { icon: ShieldCheck, phone: 'Consents (WhatsApp, SMS, email, push, record sharing)', web: 'Same consent records as the patient profile; WhatsApp reminders and payment links respect them.', href: '/patients/pat-1', page: 'Patient profile' },
];

function ConnectionTab() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="One backend, two apps" description="The phone and this dashboard read and write the same records. In the prototype they share this browser’s demo data, so you can watch changes cross over." icon={MonitorSmartphone} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-xs uppercase tracking-wider text-[var(--text-muted)]">
                <th className="py-2 pr-4 font-semibold">On the phone</th>
                <th className="py-2 pr-4 font-semibold">In the dashboard</th>
                <th className="py-2 font-semibold"><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {CONNECTIONS.map((c) => (
                <tr key={c.phone} className="border-b border-[var(--border-subtle)] last:border-0">
                  <td className="py-3 pr-4 align-top">
                    <span className="flex items-start gap-2 font-semibold text-[var(--text-primary)]">
                      <c.icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-primary)]" />
                      {c.phone}
                    </span>
                  </td>
                  <td className="py-3 pr-4 align-top text-[var(--text-secondary)]">{c.web}</td>
                  <td className="py-3 align-top">
                    <Link href={c.href} className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-[var(--brand-primary)] hover:underline">
                      {c.page} <ExternalLink className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Rules the app follows" icon={ShieldCheck} />
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-[var(--text-secondary)]">
            <li>Slot held for 3 minutes while confirming (extend once).</li>
            <li>Book up to 60 days ahead, at least 1 hour before.</li>
            <li>Up to 3 upcoming visits with the same doctor.</li>
            <li>Check-in opens 60 minutes before, closes 15 minutes after.</li>
            <li>Cancellations inside 2 hours are marked late, gently.</li>
            <li>Wait = patients ahead × doctor’s average + any delay.</li>
            <li>Summaries only after the doctor signs, with record-sharing consent.</li>
          </ul>
        </Card>
        <Card>
          <CardHeader title="Privacy" icon={Lock} />
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-[var(--text-secondary)]">
            <li>Lock-screen text never names a diagnosis, medicine or report.</li>
            <li>App lock with Face ID / fingerprint / PIN; hidden in the app switcher.</li>
            <li>Share links expire (24 hours or 7 days), can be revoked, every open is logged.</li>
            <li>Adults approve caregiver access and can keep categories private.</li>
            <li>Built for the DPDP Act: consent records, export and deletion.</li>
          </ul>
        </Card>
        <Card>
          <CardHeader title="Built for India" icon={Languages} />
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-[var(--text-secondary)]">
            <li>+91 phone OTP sign-in; ABHA number on the profile.</li>
            <li>English, हिन्दी and ಕನ್ನಡ, switched instantly.</li>
            <li>₹ bills with GST, UPI (GPay, PhonePe, Paytm, BHIM) and cards.</li>
            <li>WhatsApp and SMS reminders with consent.</li>
            <li>Emergency numbers 112 and 108.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function PatientAppGallery() {
  const sp = useSearchParams();
  const pathname = usePathname();
  const nav = useNextRouter();
  const moduleParam = sp.get('module') as ModuleKey | null;
  const tabParam = sp.get('tab') as Tab | null;
  const tab: Tab = tabParam ?? (moduleParam ? 'screens' : 'overview');
  const moduleFilter: ModuleKey | 'all' = moduleParam && MODULES.some((m) => m.key === moduleParam) ? moduleParam : 'all';
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const setQuery = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(sp.toString());
    Object.entries(patch).forEach(([k, v]) => (v === null ? p.delete(k) : p.set(k, v)));
    nav.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };

  const counts = useMemo(() => ({ screens: SCREENS.length }), []);

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Mobile apps"
        title="CareDesk Patient"
        description={<>The patient app for iOS and Android. Book, check in, follow the live queue, keep prescriptions and reports, and manage family care, connected to this dashboard.</>}
        actions={
          <>
            <Segmented
              value={theme}
              onChange={setTheme}
              options={[
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
              label="Frame theme"
            />
            <Link href="/mobile-apps/patient/prototype" className="btn-primary h-10 gap-2 px-4 text-sm">
              <Play className="h-4 w-4" /> Open prototype
            </Link>
          </>
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-2" role="tablist" aria-label="Patient app sections">
        {(
          [
            { key: 'overview', label: 'Overview', icon: MonitorSmartphone },
            { key: 'screens', label: `Screens · ${counts.screens}`, icon: LayoutGrid },
            { key: 'design', label: 'Design system', icon: theme === 'dark' ? Moon : Sun },
            { key: 'connection', label: 'Connection to the dashboard', icon: WifiOff },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setQuery({ tab: t.key, module: t.key === 'screens' ? moduleParam : null })}
            className={cx(
              'inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition',
              tab === t.key ? 'border-[var(--brand-deep)] bg-[var(--brand-deep)] text-white' : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            )}
          >
            <t.icon className={cx('h-4 w-4', t.key === 'connection' && 'hidden')} aria-hidden="true" />
            {t.label}
          </button>
        ))}
      </div>
      <PatientAppProvider>
        {tab === 'overview' && <OverviewTab theme={theme} goScreens={(m) => setQuery({ tab: 'screens', module: m ?? null })} />}
        {tab === 'screens' && <ScreensTab theme={theme} moduleFilter={moduleFilter} setModuleFilter={(m) => setQuery({ tab: 'screens', module: m === 'all' ? null : m })} />}
        {tab === 'design' && <DesignSystem theme={theme} />}
        {tab === 'connection' && <ConnectionTab />}
      </PatientAppProvider>
    </PageFrame>
  );
}
