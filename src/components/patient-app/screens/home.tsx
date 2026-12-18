'use client';

/**
 * B1 · Home — the calm "today" screen. The ocean hero card changes with
 * the visit: upcoming, check-in open, checked in (live queue), your turn,
 * with the doctor, or nothing booked. Plus quick actions, today's medicine,
 * recent updates and a dismissible tip / clinic notice.
 * Also: notification center, first-time checklist, announcement detail.
 */

import React, { useState } from 'react';
import {
  Bell,
  BellRing,
  CalendarCheck2,
  CalendarPlus,
  CalendarX,
  Check,
  ChevronRight,
  CircleCheck,
  Clock,
  FileText,
  FolderUp,
  Lightbulb,
  MapPin,
  Megaphone,
  MessageCircle,
  Navigation,
  Phone,
  Pill as PillIcon,
  Search,
  Stethoscope,
  Ticket,
  TriangleAlert,
  Users,
  CalendarSync,
  BellOff,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { Appointment } from '@/types/clinic';
import { TODAY } from '@/lib/seed';
import { addDaysISO, diffDaysISO } from '@/lib/dates';
import { usePatientApp, type DoseSlot, type PaNotification, type QueueInfo } from '../core/PatientAppContext';
import { useParams, useRouter } from '../core/router';
import { useSamples } from '../core/fixtures';
import type { RouteMap, ScreenSpec } from '../core/registry';
import {
  ActiveProfileBanner, Avatar, Button, Card, cx, EmptyState, IconButton, IconTile, ListGroup, ListRow, ProfileChip, ProfileSheet, Screen, SectionHeader, Segmented, Sheet, Skeleton, TINT, type Tint,
} from '../core/ui';
import { countdown, dayLabel, doctorPhoto, firstName, greeting, longDate, time12 } from '../core/format';
import { MiniMap } from './doctors';
import { minutesFrom, specialtyLabel, whenLabel } from './booking-shared';

/* ------------------------------------------------------------------ */
/* Hero card                                                           */
/* ------------------------------------------------------------------ */

type HeroVariant = 'upcoming' | 'queue' | 'consult' | 'none' | 'first';

function GlassButton({ icon: Icon, children, onClick, label }: { icon: LucideIcon; children?: React.ReactNode; onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className={cx('inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-white/[0.14] text-[15px] font-semibold text-white transition active:bg-white/25', children ? 'flex-1 px-3' : 'w-12 shrink-0')}>
      <Icon className="h-5 w-5" aria-hidden="true" />
      {children}
    </button>
  );
}

function OceanCard({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <section aria-label={label} className="relative overflow-hidden rounded-[26px] bg-[var(--pa-ocean)] text-[var(--pa-on-ocean)] shadow-[0_18px_40px_-18px_rgba(10,40,52,0.55)]">
      {/* soft light shapes */}
      <span className="pointer-events-none absolute -right-14 -top-16 h-52 w-52 rounded-full bg-white/[0.06]" aria-hidden="true" />
      <span className="pointer-events-none absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-[var(--pa-primary)]/25 blur-2xl" aria-hidden="true" />
      <span className="pointer-events-none absolute right-6 top-24 h-20 w-20 rounded-full bg-[var(--pa-ocean-2)]/70 blur-xl" aria-hidden="true" />
      <div className="relative">{children}</div>
    </section>
  );
}

function HeroUpcoming({ apt, checkInOpen, onDirections }: { apt: Appointment; checkInOpen: boolean; onDirections: () => void }) {
  const app = usePatientApp();
  const router = useRouter();
  const d = app.doctorById(apt.doctorId);
  const mins = minutesFrom(app.now, apt.date, apt.startTime);
  const forOther = apt.patientId !== app.me.id;
  return (
    <OceanCard label="Your next visit">
      <button type="button" onClick={() => router.push('appointment', { id: apt.id })} className="block w-full p-5 pb-4 text-left" aria-label={`Next visit: ${apt.doctorName}, ${whenLabel(apt.date, apt.startTime)}. Open details`}>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white/[0.14] px-2.5 text-[12px] font-bold uppercase tracking-wide">
            <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
            {forOther ? `${firstName(apt.patientName)}’s visit` : 'Next visit'}
          </span>
          <span className="inline-flex h-7 items-center gap-1 rounded-full bg-[#7fe0c3]/20 px-2.5 text-[13px] font-semibold text-[#a9f0da]">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {countdown(mins)}
          </span>
        </div>
        <div className="mt-4 flex items-center gap-3.5">
          <Avatar name={apt.doctorName} src={doctorPhoto(d)} size={60} square className="ring-2 ring-white/25" />
          <div className="min-w-0">
            <p className="truncate text-[19px] font-bold leading-snug text-white">{apt.doctorName}</p>
            <p className="truncate text-[14px] text-white/75">{d ? specialtyLabel(d.specialty) : apt.type} · {apt.type}</p>
          </div>
        </div>
        <p className="mt-4 text-[28px] font-bold leading-tight tracking-tight text-white">
          {dayLabel(apt.date)}, {time12(apt.startTime)}
        </p>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-white/80">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            {d?.room ?? 'Clinic'}, {app.clinic.name.split(' ')[0]}
          </span>
          <span className="inline-flex items-center gap-1">
            <Ticket className="h-4 w-4" aria-hidden="true" />
            {apt.tokenNo}
          </span>
        </p>
      </button>
      <div className="flex gap-2 px-5 pb-5">
        {checkInOpen ? (
          <>
            <Button variant="white" size="md" icon={CircleCheck} className="flex-1" onClick={() => router.push('checkin', { id: apt.id })}>
              {app.t('checkIn')}
            </Button>
            <GlassButton icon={Navigation} onClick={onDirections} label={app.t('directions')} />
            <GlassButton
              icon={CalendarSync}
              label={app.t('reschedule')}
              onClick={() => {
                app.startDraft({ rescheduleOf: apt.id, doctorId: apt.doctorId, patientId: apt.patientId, type: apt.type, reason: apt.reason });
                router.push('book-slot');
              }}
            />
          </>
        ) : (
          <>
            <GlassButton icon={Navigation} onClick={onDirections}>
              {app.t('directions')}
            </GlassButton>
            <GlassButton
              icon={CalendarSync}
              onClick={() => {
                app.startDraft({ rescheduleOf: apt.id, doctorId: apt.doctorId, patientId: apt.patientId, type: apt.type, reason: apt.reason });
                router.push('book-slot');
              }}
            >
              {app.t('reschedule')}
            </GlassButton>
          </>
        )}
      </div>
      {!checkInOpen && apt.date === TODAY && (
        <p className="border-t border-white/10 px-5 py-3 text-[13px] text-white/75">Check-in opens 1 hour before your visit.</p>
      )}
    </OceanCard>
  );
}

function HeroQueue({ q }: { q: QueueInfo }) {
  const router = useRouter();
  const called = q.state === 'called';
  const doctor = q.doctor?.name ?? q.appointment.doctorName;
  const progress = called ? 100 : Math.max(12, 100 - q.ahead * 22);
  return (
    <OceanCard label="Live queue">
      <button type="button" onClick={() => router.push('queue', { id: q.appointment.id })} className="block w-full p-5 text-left" aria-label="Open live queue">
        <div className="flex items-center justify-between">
          <span className="inline-flex h-7 items-center gap-2 rounded-full bg-white/[0.14] px-2.5 text-[12px] font-bold uppercase tracking-wide">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="pa-anim-pulse absolute inset-0 rounded-full bg-[#7fe0c3]" />
              <span className="relative h-2 w-2 rounded-full bg-[#7fe0c3]" />
            </span>
            Live · checked in
          </span>
          <ChevronRight className="h-5 w-5 text-white/60" aria-hidden="true" />
        </div>
        <div role="status" aria-live="polite">
          {called ? (
            <>
              <p className="mt-4 text-[15px] font-semibold text-[#a9f0da]">It’s your turn</p>
              <p className="text-[30px] font-bold leading-tight tracking-tight text-white">Please go to {q.room}</p>
              <p className="mt-1 text-[15px] text-white/80">{doctor} is ready for you · token {q.entry.tokenNo}</p>
            </>
          ) : (
            <div className="mt-4 flex items-end justify-between gap-3">
              <div>
                <p className="text-[13px] font-semibold uppercase tracking-wide text-white/65">Your token</p>
                <p className="text-[44px] font-bold leading-none tracking-tight text-white tabular-nums">{q.entry.tokenNo.replace(/^CD-/, '')}</p>
              </div>
              <div className="text-right">
                <p className="text-[30px] font-bold leading-none text-white tabular-nums">{q.ahead}</p>
                <p className="mt-1 text-[14px] text-white/80">{q.ahead === 1 ? 'patient' : 'patients'} ahead</p>
              </div>
            </div>
          )}
          {!called && (
            <>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
                <div className="h-full rounded-full bg-[#7fe0c3] transition-[width] duration-700" style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-2.5 text-[15px] text-white/90">
                {q.ahead === 0 ? 'You’re next. Please stay close.' : `About ${q.estimateMin} min · ${doctor}, ${q.room}`}
              </p>
              {q.delayMin > 0 && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#f3c969]/20 px-2.5 py-1.5 text-[13px] font-semibold text-[#f8dc94]">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  Running about {q.delayMin} min late. Your place is kept.
                </p>
              )}
            </>
          )}
        </div>
      </button>
    </OceanCard>
  );
}

function HeroConsult({ q }: { q: QueueInfo }) {
  const router = useRouter();
  const d = q.doctor;
  return (
    <OceanCard label="In consultation">
      <button type="button" onClick={() => router.push('queue', { id: q.appointment.id })} className="block w-full p-5 text-left">
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white/[0.14] px-2.5 text-[12px] font-bold uppercase tracking-wide">
          <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" /> In consultation
        </span>
        <div className="mt-4 flex items-center gap-3.5">
          <Avatar name={q.appointment.doctorName} src={doctorPhoto(d)} size={60} square className="ring-2 ring-white/25" />
          <div>
            <p className="text-[24px] font-bold leading-tight text-white">With Dr. {q.appointment.doctorName.split(' ').slice(-1)[0]} now</p>
            <p className="text-[14px] text-white/75">{q.room}</p>
          </div>
        </div>
        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-white/10 px-3.5 py-3 text-[14px] text-white/90">
          <BellOff className="h-5 w-5 shrink-0" aria-hidden="true" />
          Please keep your phone on silent. Your summary will appear here after the visit.
        </p>
      </button>
    </OceanCard>
  );
}

function HeroNone({ first }: { first?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const e = app.earliestAnyDoctor();
  return (
    <OceanCard label={first ? 'Welcome' : 'Book a visit'}>
      <div className="p-5">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/[0.14]" aria-hidden="true">
          {first ? <Users className="h-6 w-6" /> : <Stethoscope className="h-6 w-6" />}
        </span>
        <p className="mt-4 text-[26px] font-bold leading-tight tracking-tight text-white">{first ? 'Book your first visit' : 'Need to see a doctor?'}</p>
        <p className="mt-1.5 text-[15px] leading-snug text-white/80">
          {first ? 'It takes about a minute. Pick a doctor and a time that suits you.' : e ? `Earliest: ${e.doctor.name}, ${whenLabel(e.date, e.time).replace(' · ', ' at ')}.` : 'Book a time that suits you.'}
        </p>
        <div className="mt-5 flex gap-2">
          <Button
            variant="white"
            size="md"
            icon={CalendarPlus}
            className="flex-1"
            onClick={() => {
              app.startDraft();
              router.push('book-who');
            }}
          >
            {app.t('bookVisit')}
          </Button>
          <GlassButton icon={Search} onClick={() => router.push('doctors')} label="Find a doctor" />
        </div>
      </div>
    </OceanCard>
  );
}

/* ------------------------------------------------------------------ */
/* Medicine card                                                       */
/* ------------------------------------------------------------------ */

function useSampleDose(): DoseSlot {
  return {
    reminder: { id: 'sample-rem', patientId: 'pat-1', consultationId: 'sample', itemId: 'sample', name: 'Montelukast', strength: '10 mg', instruction: 'Take one tablet after food, at bedtime, for 14 days.', times: ['08:15', '21:00'], startDate: TODAY, endDate: addDaysISO(TODAY, 9), status: 'active', notifyCaregiver: false },
    date: TODAY,
    time: '08:15',
    status: 'due',
  };
}

function MedicineCard({ dose, todayCount }: { dose: DoseSlot | null; todayCount: { done: number; total: number } }) {
  const app = usePatientApp();
  const router = useRouter();
  if (!dose) {
    return (
      <Card onClick={() => router.push('medicines')}>
        <div className="flex items-center gap-3">
          <IconTile icon={PillIcon} tint="lemon" size={44} className="rounded-full" />
          <div className="flex-1">
            <p className="text-[16px] font-semibold">{todayCount.total ? 'All done for today' : 'No medicines today'}</p>
            <p className="text-[14px] text-[var(--pa-text-2)]">{todayCount.total ? `${todayCount.done} of ${todayCount.total} doses taken` : 'Reminders appear here when your doctor prescribes something.'}</p>
          </div>
          <ChevronRight className="h-5 w-5 text-[var(--pa-text-3)]" aria-hidden="true" />
        </div>
      </Card>
    );
  }
  const due = dose.status === 'due' || dose.status === 'snoozed';
  const act = (action: 'taken' | 'snoozed') => {
    if (router.mode === 'live') app.logDose(dose.reminder.id, dose.date, dose.time, action);
    router.haptic(action === 'taken' ? 'success' : 'light');
    router.toast(action === 'taken' ? `${dose.reminder.name} marked as taken` : 'We’ll remind you again in 10 minutes', action === 'taken' ? 'success' : 'default');
  };
  return (
    <Card>
      <div className="flex items-start gap-3">
        <IconTile icon={PillIcon} tint="lemon" size={48} className="rounded-full" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className={cx('text-[13px] font-bold uppercase tracking-wide', due ? 'text-[var(--pa-warn)]' : 'text-[var(--pa-text-3)]')}>
              {dose.status === 'snoozed' ? 'Snoozed' : due ? 'Due now' : 'Next dose'} · {time12(dose.time)}
            </p>
            {todayCount.total > 0 && (
              <span className="text-[13px] text-[var(--pa-text-3)]" aria-label={`${todayCount.done} of ${todayCount.total} doses taken today`}>
                {todayCount.done}/{todayCount.total} today
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[17px] font-bold leading-snug">
            {dose.reminder.name.replace(new RegExp(`\\s*${dose.reminder.strength.replace(/\s*mg$/i, '')}\\s*(mg)?$`, 'i'), '')} <span className="font-semibold text-[var(--pa-text-2)]">{dose.reminder.strength}</span>
          </p>
          <p className="mt-0.5 text-[14px] leading-snug text-[var(--pa-text-2)]">{dose.reminder.instruction}</p>
        </div>
      </div>
      {todayCount.total > 1 && (
        <div className="mt-3 flex gap-1" aria-hidden="true">
          {Array.from({ length: todayCount.total }, (_, i) => (
            <span key={i} className={cx('h-1.5 flex-1 rounded-full', i < todayCount.done ? 'bg-[var(--pa-success)]' : 'bg-[var(--pa-border)]')} />
          ))}
        </div>
      )}
      <div className="mt-3.5 flex gap-2">
        <Button size="md" icon={Check} className="flex-1" onClick={() => act('taken')}>
          {app.t('taken')}
        </Button>
        <Button size="md" variant="outline" className="flex-1" onClick={() => act('snoozed')}>
          {app.t('snooze')} 10 min
        </Button>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Notifications helpers                                               */
/* ------------------------------------------------------------------ */

const KIND_META: Record<PaNotification['kind'], { icon: LucideIcon; tint: Tint }> = {
  appointment: { icon: CalendarCheck2, tint: 'mint' },
  queue: { icon: Users, tint: 'sky' },
  medicine: { icon: PillIcon, tint: 'lemon' },
  report: { icon: FileText, tint: 'lilac' },
  message: { icon: MessageCircle, tint: 'peach' },
  announcement: { icon: Megaphone, tint: 'sky' },
  family: { icon: Users, tint: 'lilac' },
};
/** Core bodies carry raw "2026-12-24 at 16:45" — show them the patient way. */
const friendly = (s: string) => s.replace(/(\d{4}-\d{2}-\d{2})( at |\s)?(\d{2}:\d{2})?/g, (_, d: string, sep?: string, t?: string) => `${dayLabel(d)}${t ? `${sep === ' at ' ? ' at ' : ', '}${time12(t)}` : ''}`);
const notifMeta = (n: PaNotification) => (n.critical ? { icon: n.title.toLowerCase().includes('cancel') ? CalendarX : TriangleAlert, tint: (n.title.toLowerCase().includes('cancel') ? 'danger' : 'warn') as Tint } : KIND_META[n.kind]);

function openNotification(n: PaNotification, markRead: (id: string) => void, push: (name: string, params?: Record<string, string>) => void) {
  markRead(n.id);
  if (n.route) push(n.route.name, n.route.params);
}

/* ------------------------------------------------------------------ */
/* Home                                                                */
/* ------------------------------------------------------------------ */

type HomeVariant = 'auto' | 'upcoming' | 'checkin' | 'queue' | 'called' | 'consult' | 'none' | 'first';

function HomeHeader({ onSwitch }: { onSwitch: () => void }) {
  const app = usePatientApp();
  const router = useRouter();
  return (
    <div className="flex shrink-0 items-center justify-between px-5 pb-1 pt-1">
      <ProfileChip onPress={onSwitch} />
      <IconButton icon={app.unreadNotifications ? BellRing : Bell} label="Notifications" tone="surface" badge={app.unreadNotifications} onClick={() => router.push('notifications')} />
    </div>
  );
}

function Greeting() {
  const app = usePatientApp();
  const g = greeting(app.now);
  const key = g === 'Good morning' ? 'goodMorning' : g === 'Good afternoon' ? 'goodAfternoon' : 'goodEvening';
  return (
    <div className="pb-4 pt-3">
      <p className="text-[14px] font-semibold text-[var(--pa-text-3)]">{longDate(TODAY)}</p>
      <h1 className="text-[28px] font-bold leading-tight tracking-tight">
        {app.t(key)}, {firstName(app.me.fullName)}
      </h1>
    </div>
  );
}

function HomeView({ variant = 'auto', simple: forceSimple, switcherOpen = false, loading = false }: { variant?: HomeVariant; simple?: boolean; switcherOpen?: boolean; loading?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const samples = useSamples();
  const sampleDose = useSampleDose();
  const [switcher, setSwitcher] = useState(switcherOpen);
  const [directions, setDirections] = useState(false);
  const [hiddenCards, setHiddenCards] = useState<string[]>([]);
  const simple = forceSimple ?? app.prefs.simpleMode;

  /* Which hero? */
  let hero: HeroVariant = 'none';
  let apt: Appointment | null = null;
  let q: QueueInfo | null = null;
  let checkInOpen = false;
  if (variant === 'auto') {
    const firstTime = !app.upcoming.length && !app.past.length && app.active.kind === 'self';
    if (app.activeQueue && app.activeQueue.state !== 'done') {
      q = app.activeQueue;
      hero = q.state === 'in_consultation' ? 'consult' : 'queue';
    } else if (app.nextAppointment) {
      apt = app.nextAppointment;
      hero = 'upcoming';
      checkInOpen = app.checkInWindow(apt).open;
    } else hero = firstTime ? 'first' : 'none';
  } else if (variant === 'upcoming' || variant === 'checkin') {
    apt = variant === 'checkin' ? samples.today(35) : samples.upcoming();
    hero = 'upcoming';
    checkInOpen = variant === 'checkin';
  } else if (variant === 'queue' || variant === 'called') {
    q = samples.queue(variant === 'called' ? 'called' : 'waiting');
    hero = 'queue';
  } else if (variant === 'consult') {
    q = samples.queue('in_consultation');
    hero = 'consult';
  } else hero = variant;
  const first = hero === 'first';

  const slots = app.doseSlots(TODAY);
  const todayCount = { done: slots.filter((s) => s.status === 'taken').length, total: slots.length };
  const dose = variant === 'auto' ? app.nextDose : app.nextDose ?? sampleDose;
  const doseCount = variant === 'auto' || app.nextDose ? todayCount : { done: 1, total: 3 };

  const updates = app.notifications.filter((n) => n.kind !== 'medicine').slice(0, 3);
  const holiday = app.holidays.filter((h) => h.date >= TODAY && diffDaysISO(h.date, TODAY) <= 30).sort((a, b) => a.date.localeCompare(b.date))[0];
  const tel = `tel:${app.clinic.phone.replace(/\s/g, '')}`;

  const overlay = (
    <>
      <ProfileSheet open={switcher} onClose={() => setSwitcher(false)} />
      <Sheet open={directions} onClose={() => setDirections(false)} title="Get directions">
        <MiniMap label={app.clinic.name} className="h-32" />
        <p className="mt-3 text-[15px] leading-snug text-[var(--pa-text-2)]">{app.clinic.address}</p>
        <div className="mt-4 flex flex-col gap-2">
          {['Google Maps', 'Apple Maps'].map((m) => (
            <Button
              key={m}
              variant={m === 'Google Maps' ? 'primary' : 'outline'}
              full
              icon={Navigation}
              onClick={() => {
                setDirections(false);
                router.toast(`Opening ${m}…`);
              }}
            >
              Open in {m}
            </Button>
          ))}
        </div>
      </Sheet>
    </>
  );

  const heroNode =
    hero === 'upcoming' && apt ? <HeroUpcoming apt={apt} checkInOpen={checkInOpen} onDirections={() => setDirections(true)} /> : hero === 'queue' && q ? <HeroQueue q={q} /> : hero === 'consult' && q ? <HeroConsult q={q} /> : <HeroNone first={first} />;

  if (loading) {
    return (
      <Screen tab="home" header={<HomeHeader onSwitch={() => undefined} />} label="Home, loading">
        <div role="status" aria-label="Loading your home screen">
          <div className="pb-4 pt-3">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="mt-2.5 h-7 w-56" />
          </div>
          <Skeleton className="h-[236px] w-full" rounded="rounded-[26px]" />
          <div className="mt-6 grid grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                <Skeleton className="h-[60px] w-[60px]" rounded="rounded-full" />
                <Skeleton className="h-3 w-12" />
              </div>
            ))}
          </div>
          <Skeleton className="mt-7 h-4 w-36" />
          <Skeleton className="mt-3 h-36 w-full" rounded="rounded-[22px]" />
        </div>
      </Screen>
    );
  }

  if (simple) {
    return (
      <Screen tab="home" header={<HomeHeader onSwitch={() => setSwitcher(true)} />} overlay={overlay} label="Home, simple mode">
        <Greeting />
        <ActiveProfileBanner />
        {heroNode}
        <div className="mt-5 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => {
              app.startDraft();
              router.push('book-who');
            }}
            className="flex min-h-[76px] items-center gap-4 rounded-[22px] bg-[var(--pa-primary)] px-5 text-left text-[var(--pa-on-primary)] active:bg-[var(--pa-primary-press)]"
          >
            <CalendarPlus className="h-8 w-8" aria-hidden="true" />
            <span className="text-[20px] font-bold">{app.t('bookVisit')}</span>
          </button>
          <button type="button" onClick={() => router.push('medicines')} className="flex min-h-[76px] items-center gap-4 rounded-[22px] bg-[var(--pa-tint-lemon)] px-5 text-left active:brightness-95">
            <PillIcon className="h-8 w-8 text-[var(--pa-ink-lemon)]" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-[20px] font-bold">{app.t('medicines')}</span>
              {dose && <span className="block truncate text-[15px] text-[var(--pa-text-2)]">Next: {dose.reminder.name} at {time12(dose.time)}</span>}
            </span>
          </button>
          <a href={tel} className="flex min-h-[76px] items-center gap-4 rounded-[22px] border-2 border-[var(--pa-border-strong)] bg-[var(--pa-surface)] px-5 active:bg-[var(--pa-surface-2)]">
            <Phone className="h-8 w-8 text-[var(--pa-primary-ink)]" aria-hidden="true" />
            <span>
              <span className="block text-[20px] font-bold">{app.t('callClinic')}</span>
              <span className="block text-[15px] text-[var(--pa-text-2)]">{app.clinic.phone}</span>
            </span>
          </a>
        </div>
        <p className="mt-5 text-center text-[14px] text-[var(--pa-text-3)]">
          Simple mode is on.{' '}
          <button type="button" onClick={() => router.push('accessibility')} className="min-h-[44px] font-semibold text-[var(--pa-primary-ink)] underline">
            Change
          </button>
        </p>
      </Screen>
    );
  }

  const tiles: { label: string; icon: LucideIcon; tint: Tint; go: () => void }[] = [
    {
      label: app.t('book'),
      icon: CalendarPlus,
      tint: 'mint',
      go: () => {
        app.startDraft();
        router.push('book-who');
      },
    },
    { label: app.t('prescriptions'), icon: PillIcon, tint: 'lilac', go: () => router.push('prescriptions') },
    { label: app.t('reports'), icon: FileText, tint: 'sky', go: () => router.push('reports') },
    { label: app.t('messageClinic'), icon: MessageCircle, tint: 'peach', go: () => router.push('new-message') },
  ];

  return (
    <Screen tab="home" fab header={<HomeHeader onSwitch={() => setSwitcher(true)} />} overlay={overlay} label="Home">
      <Greeting />
      <ActiveProfileBanner />
      {heroNode}

      <nav aria-label="Quick actions" className="mt-6">
        <ul className="grid grid-cols-4 gap-2">
          {tiles.map((t) => (
            <li key={t.label}>
              <button type="button" onClick={t.go} className="flex w-full flex-col items-center gap-2 rounded-2xl py-1 active:scale-95">
                <span className={cx('flex h-[60px] w-[60px] items-center justify-center rounded-full', TINT[t.tint].bg, TINT[t.tint].fg)}>
                  <t.icon className="h-[26px] w-[26px]" aria-hidden="true" />
                </span>
                <span className="text-center text-[13px] font-semibold leading-tight">{t.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <button type="button" onClick={() => router.push('doctors')} className="mt-5 flex h-[52px] w-full items-center gap-3 rounded-full border border-[var(--pa-border)] bg-[var(--pa-surface)] px-4 text-left shadow-[var(--pa-shadow)]">
        <Search className="h-5 w-5 text-[var(--pa-text-3)]" aria-hidden="true" />
        <span className="flex-1 text-[15px] text-[var(--pa-text-3)]">Find a doctor, specialty or symptom</span>
      </button>

      {first ? (
        <>
          <SectionHeader title="Get set up" action="Open" onAction={() => router.push('checklist')} />
          <ChecklistCard compact />
        </>
      ) : (
        <>
          <SectionHeader title="Today’s medicines" action="All" onAction={() => router.push('medicines')} />
          <MedicineCard dose={dose} todayCount={doseCount} />

          {updates.length > 0 && (
            <>
              <SectionHeader title="Recent updates" action="See all" onAction={() => router.push('notifications')} />
              <ListGroup>
                {updates.map((n) => {
                  const m = notifMeta(n);
                  return (
                    <ListRow
                      key={n.id}
                      icon={m.icon}
                      tint={m.tint}
                      title={n.title}
                      subtitle={friendly(n.body)}
                      meta={`${dayLabel(n.date)} · ${time12(n.time)}`}
                      badge={!n.read}
                      onPress={() => openNotification(n, app.markNotificationRead, router.push)}
                    />
                  );
                })}
              </ListGroup>
            </>
          )}
        </>
      )}

      {holiday && !hiddenCards.includes('holiday') && (
        <NoticeCard
          tint="sky"
          icon={Megaphone}
          title={`Clinic closed ${dayLabel(holiday.date).replace(/^(Today|Tomorrow)$/, (x) => x.toLowerCase())}`}
          body={`${holiday.name}. Plan your visit around it.`}
          onOpen={() => router.push('announcement', { id: holiday.id })}
          onDismiss={() => setHiddenCards((h) => [...h, 'holiday'])}
        />
      )}
      {!hiddenCards.includes('tip') && (
        <NoticeCard
          tint="mint"
          icon={Lightbulb}
          title="Health tip"
          body="Bengaluru winters feel mild but dry. Keep sipping water through the day, even if you don’t feel thirsty."
          onDismiss={() => setHiddenCards((h) => [...h, 'tip'])}
        />
      )}
    </Screen>
  );
}

function NoticeCard({ tint, icon, title, body, onOpen, onDismiss }: { tint: Tint; icon: LucideIcon; title: string; body: string; onOpen?: () => void; onDismiss: () => void }) {
  const Icon = icon;
  return (
    <div className={cx('relative mt-4 rounded-[22px]', TINT[tint].bg)}>
      <button type="button" onClick={onOpen} disabled={!onOpen} className="flex w-full items-start gap-3 rounded-[22px] p-4 pr-14 text-left disabled:cursor-default">
        <Icon className={cx('mt-0.5 h-6 w-6 shrink-0', TINT[tint].fg)} aria-hidden="true" />
        <span>
          <span className="block text-[15px] font-bold">{title}</span>
          <span className="mt-0.5 block text-[14px] leading-snug text-[var(--pa-text-2)]">{body}</span>
          {onOpen && <span className={cx('mt-1.5 inline-flex items-center gap-0.5 text-[14px] font-semibold', TINT[tint].fg)}>Read more <ChevronRight className="h-4 w-4" aria-hidden="true" /></span>}
        </span>
      </button>
      <button type="button" onClick={onDismiss} aria-label={`Dismiss ${title.toLowerCase()}`} className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full text-[var(--pa-text-2)] active:bg-black/5">
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* First-time checklist                                                */
/* ------------------------------------------------------------------ */

function useChecklist(fresh?: boolean) {
  const app = usePatientApp();
  const router = useRouter();
  const pushOn = Object.values(app.prefs.notif).some((c) => c.push);
  return [
    { key: 'family', icon: Users, tint: 'lilac' as Tint, title: 'Add your family', body: 'Book and keep records for children or parents.', done: !fresh && app.profiles.length > 1, go: () => router.push('family-add') },
    { key: 'reminders', icon: PillIcon, tint: 'lemon' as Tint, title: 'Set medicine reminders', body: 'Get a gentle nudge at the right time.', done: !fresh && app.reminders.some((r) => r.patientId === app.me.id), go: () => router.push('prescriptions') },
    { key: 'upload', icon: FolderUp, tint: 'sky' as Tint, title: 'Upload an old record', body: 'Keep past reports in one safe place.', done: !fresh && app.uploads.some((u) => u.patientId === app.me.id), go: () => router.push('add-document') },
    { key: 'notifications', icon: BellRing, tint: 'mint' as Tint, title: 'Turn on notifications', body: 'For reminders and “your turn” alerts.', done: fresh ? false : pushOn, go: () => router.push('notification-settings') },
  ];
}

function ProgressRing({ value, total, size = 56 }: { value: number; total: number; size?: number }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} aria-hidden="true">
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--pa-border)" strokeWidth="6" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--pa-primary)" strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / total)} />
      </svg>
      <span className="absolute text-[14px] font-bold">
        {value}/{total}
      </span>
    </span>
  );
}

function ChecklistCard({ compact }: { compact?: boolean }) {
  const items = useChecklist(compact);
  const done = items.filter((i) => i.done).length;
  return (
    <ListGroup>
      {items.map((i) => (
        <ListRow
          key={i.key}
          leading={i.done ? <IconTile icon={CircleCheck} tint="success" size={40} /> : <IconTile icon={i.icon} tint={i.tint} size={40} />}
          title={<span className={i.done ? 'text-[var(--pa-text-2)] line-through decoration-1' : ''}>{i.title}</span>}
          subtitle={compact ? undefined : i.body}
          onPress={i.done ? undefined : i.go}
          trailing={i.done ? <span className="text-[13px] font-semibold text-[var(--pa-success)]">Done</span> : undefined}
        />
      ))}
      {compact && done === 0 && <p className="px-4 py-3 text-[13px] text-[var(--pa-text-3)]">Four small steps. Do them any time.</p>}
    </ListGroup>
  );
}

function ChecklistView({ fresh }: { fresh?: boolean }) {
  const items = useChecklist(fresh);
  const done = items.filter((i) => i.done).length;
  const router = useRouter();
  const app = usePatientApp();
  return (
    <Screen back title="Get set up">
      <div className="mb-5 flex items-center gap-4 rounded-[22px] bg-[var(--pa-primary-soft)] p-4">
        <ProgressRing value={done} total={items.length} size={64} />
        <div>
          <h1 className="text-[20px] font-bold leading-tight">{done === items.length ? 'You’re all set' : 'Make CareDesk yours'}</h1>
          <p className="mt-0.5 text-[14px] leading-snug text-[var(--pa-text-2)]">{done === items.length ? 'Everything is ready for your next visit.' : `${items.length - done} quick step${items.length - done === 1 ? '' : 's'} left. Each takes under a minute.`}</p>
        </div>
      </div>
      <ul className="space-y-2.5">
        {items.map((i) => (
          <li key={i.key}>
            <button type="button" onClick={i.go} disabled={i.done} className={cx('flex w-full items-center gap-3.5 rounded-[20px] border p-4 text-left', i.done ? 'border-transparent bg-[var(--pa-surface-2)]' : 'border-[var(--pa-border)] bg-[var(--pa-surface)] shadow-[var(--pa-shadow)] active:scale-[0.99]')}>
              {i.done ? <IconTile icon={CircleCheck} tint="success" size={44} className="rounded-full" /> : <IconTile icon={i.icon} tint={i.tint} size={44} className="rounded-full" />}
              <span className="min-w-0 flex-1">
                <span className={cx('block text-[16px] font-semibold', i.done && 'text-[var(--pa-text-2)]')}>{i.title}</span>
                <span className="block text-[14px] text-[var(--pa-text-2)]">{i.done ? 'Done' : i.body}</span>
              </span>
              {!i.done && <ChevronRight className="h-5 w-5 text-[var(--pa-text-3)]" aria-hidden="true" />}
            </button>
          </li>
        ))}
      </ul>
      <Card tone="mint" className="mt-5">
        <p className="text-[15px] font-bold">Then book your first visit</p>
        <p className="mt-0.5 text-[14px] text-[var(--pa-text-2)]">It takes about a minute.</p>
        <Button
          size="md"
          icon={CalendarPlus}
          className="mt-3"
          onClick={() => {
            app.startDraft();
            router.push('book-who');
          }}
        >
          {app.t('bookVisit')}
        </Button>
      </Card>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Notification center                                                 */
/* ------------------------------------------------------------------ */

function NotificationsView({ empty }: { empty?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const all = empty ? [] : app.notifications;
  const list = filter === 'unread' ? all.filter((n) => !n.read) : all;
  const groups: { label: string; items: PaNotification[] }[] = [];
  for (const n of list) {
    const label = n.date === TODAY ? 'Today' : n.date === addDaysISO(TODAY, -1) ? 'Yesterday' : diffDaysISO(TODAY, n.date) < 7 ? 'This week' : 'Earlier';
    const g = groups.find((x) => x.label === label);
    if (g) g.items.push(n);
    else groups.push({ label, items: [n] });
  }
  const unread = all.filter((n) => !n.read).length;

  return (
    <Screen
      back
      title="Notifications"
      large
      actions={
        unread > 0 ? (
          <button type="button" onClick={() => { app.markAllNotificationsRead(); router.toast('All marked as read', 'success'); }} className="h-11 rounded-xl px-2 text-[15px] font-semibold text-[var(--pa-primary-ink)]">
            Mark all read
          </button>
        ) : undefined
      }
    >
      {all.length > 0 && <Segmented className="mb-4" label="Show" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'unread', label: 'Unread', badge: unread }]} />}
      {list.length === 0 ? (
        <EmptyState
          icon={Bell}
          tint="mint"
          title={filter === 'unread' && all.length ? 'Nothing unread' : 'You’re all caught up'}
          body="Visit reminders, queue updates, new reports and clinic replies show up here."
          action={
            <Button variant="soft" full onClick={() => router.push('notification-settings')}>
              Notification settings
            </Button>
          }
        />
      ) : (
        groups.map((g) => (
          <section key={g.label} aria-label={g.label} className="mb-5">
            <h2 className="mb-2 text-[13px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]">{g.label}</h2>
            <ul className="space-y-2">
              {g.items.map((n) => {
                const m = notifMeta(n);
                return (
                  <li key={n.id} className={cx('relative overflow-hidden rounded-[20px] border', n.read ? 'border-[var(--pa-border)] bg-[var(--pa-surface)]' : 'border-[var(--pa-primary)]/25 bg-[var(--pa-primary-soft)]', n.critical && (m.tint === 'danger' ? 'border-l-4 border-l-[var(--pa-danger)]' : 'border-l-4 border-l-[var(--pa-warn)]'))}>
                    <button type="button" onClick={() => openNotification(n, app.markNotificationRead, router.push)} className="flex w-full items-start gap-3 p-3.5 pr-12 text-left">
                      <IconTile icon={m.icon} tint={m.tint} size={40} className="rounded-full" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className={cx('text-[15px] leading-snug', n.read ? 'font-semibold' : 'font-bold')}>{n.title}</span>
                          {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--pa-primary)]" aria-label="Unread" />}
                        </span>
                        <span className="mt-0.5 block text-[14px] leading-snug text-[var(--pa-text-2)]">{friendly(n.body)}</span>
                        <span className="mt-1 block text-[12px] text-[var(--pa-text-3)]">
                          {g.label === 'Today' || g.label === 'Yesterday' ? time12(n.time) : `${dayLabel(n.date)} · ${time12(n.time)}`}
                          {app.profiles.length > 1 && n.patientId !== app.me.id && ` · ${firstName(app.profileOf(n.patientId)?.patient.fullName ?? '')}`}
                        </span>
                      </span>
                    </button>
                    <button type="button" onClick={() => app.dismissNotification(n.id)} aria-label={`Dismiss: ${n.title}`} className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full text-[var(--pa-text-3)] active:bg-black/5">
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
      {list.length > 0 && <p className="text-center text-[13px] text-[var(--pa-text-3)]">Lock-screen alerts never show medicine names or results.</p>}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Announcement                                                        */
/* ------------------------------------------------------------------ */

function AnnouncementView({ id }: { id?: string }) {
  const app = usePatientApp();
  const router = useRouter();
  const h = app.holidays.find((x) => x.id === id) ?? app.holidays.filter((x) => x.date >= TODAY).sort((a, b) => a.date.localeCompare(b.date))[0];
  const reopen = h ? addDaysISO(h.date, 1) : TODAY;
  const affected = h ? app.familyUpcoming.filter((a) => a.date === h.date) : [];
  return (
    <Screen
      back
      title="Clinic notice"
      footer={
        <Button
          full
          icon={CalendarPlus}
          onClick={() => {
            app.startDraft();
            router.push('book-who');
          }}
        >
          {app.t('bookVisit')}
        </Button>
      }
    >
      <div className="relative overflow-hidden rounded-[24px] bg-[var(--pa-tint-sky)] p-5">
        <span className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[var(--pa-surface)]/40" aria-hidden="true" />
        <Megaphone className="relative h-10 w-10 text-[var(--pa-ink-sky)]" aria-hidden="true" />
        <p className="relative mt-3 text-[13px] font-bold uppercase tracking-wide text-[var(--pa-ink-sky)]">{app.clinic.name}</p>
        <h1 className="relative mt-1 text-[26px] font-bold leading-tight tracking-tight">{h ? `Closed on ${dayLabel(h.date)} for ${h.name}` : 'Clinic news'}</h1>
      </div>
      <p className="mt-3 text-[13px] text-[var(--pa-text-3)]">Posted by the front desk · {longDate(addDaysISO(TODAY, -1))}</p>
      {h ? (
        <div className="mt-4 space-y-3 text-[16px] leading-relaxed text-[var(--pa-text)]">
          <p>
            The clinic will be closed on <strong>{longDate(h.date)}</strong> for {h.name}. We open again on {dayLabel(reopen)} at {time12(app.clinic.openTime)}.
          </p>
          <p className="text-[var(--pa-text-2)]">Already booked for that day? The front desk will call you to choose a new time. You can also change it yourself in the app.</p>
          <p className="text-[var(--pa-text-2)]">For an emergency, call 112 or go to the nearest hospital.</p>
        </div>
      ) : (
        <p className="mt-4 text-[16px] leading-relaxed">No notices right now.</p>
      )}
      {affected.length > 0 && (
        <Card tone="warn" className="mt-4">
          <p className="text-[15px] font-bold">This affects {affected.length === 1 ? 'a visit' : `${affected.length} visits`}</p>
          {affected.map((a) => (
            <button key={a.id} type="button" onClick={() => router.push('appointment', { id: a.id })} className="mt-2 flex min-h-[44px] w-full items-center justify-between text-left text-[14px] font-semibold">
              {a.patientName.split(' ')[0]} · {a.doctorName} · {time12(a.startTime)}
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ))}
        </Card>
      )}
      <ListGroup className="mt-5">
        <ListRow icon={Clock} tint="mint" title="Clinic hours" subtitle={`${time12(app.clinic.openTime)} – ${time12(app.clinic.closeTime)}, Mon–Sat`} onPress={() => router.push('clinic')} />
      </ListGroup>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Exports                                                             */
/* ------------------------------------------------------------------ */

function HomeRoute() {
  const app = usePatientApp();
  return <HomeView loading={!app.hydrated} />;
}

export const homeRoutes: RouteMap = {
  home: HomeRoute,
  notifications: () => <NotificationsView />,
  checklist: () => <ChecklistView />,
  announcement: function AnnouncementRoute() {
    const p = useParams();
    return <AnnouncementView id={p.id} />;
  },
};

export const homeScreens: ScreenSpec[] = [
  { id: 'home-upcoming', module: 'home', name: 'Home · upcoming visit', note: 'Ocean hero with doctor photo, date and time, room, token and a countdown; Directions and Reschedule one tap away.', route: 'home', render: () => <HomeView variant="upcoming" />, hero: true },
  { id: 'home-checkin', module: 'home', name: 'Home · check-in open', note: 'Within an hour of the visit the hero gains a Check in button.', route: 'home', render: () => <HomeView variant="checkin" /> },
  { id: 'home-queue', module: 'home', name: 'Home · checked in (live queue)', note: 'The hero turns into the live queue: token, patients ahead, estimate and any delay, updated from the web queue board.', route: 'home', render: () => <HomeView variant="queue" />, hero: true },
  { id: 'home-called', module: 'home', name: 'Home · your turn', note: '“It’s your turn. Please go to Room 102.” Announced politely to screen readers.', route: 'home', render: () => <HomeView variant="called" /> },
  { id: 'home-consult', module: 'home', name: 'Home · with the doctor', note: '“With Dr. Ananya now” and a gentle reminder to keep the phone on silent.', route: 'home', render: () => <HomeView variant="consult" /> },
  { id: 'home-none', module: 'home', name: 'Home · nothing booked', note: '“Need to see a doctor?” with the earliest free time and a Book button.', route: 'home', render: () => <HomeView variant="none" /> },
  { id: 'home-first', module: 'home', name: 'Home · first time', note: 'Guided “Book your first visit” card and a four-step setup checklist.', route: 'home', render: () => <HomeView variant="first" /> },
  { id: 'home-simple', module: 'home', name: 'Home · simple mode', note: 'For older users: next visit, Book, Medicines and Call clinic, nothing else, in large type.', route: 'home', render: () => <HomeView variant="upcoming" simple /> },
  { id: 'home-switcher', module: 'home', name: 'Profile switcher', note: 'Whose health is on screen; each person has a coloured ring used across the app.', route: 'home', render: () => <HomeView variant="upcoming" switcherOpen /> },
  { id: 'home-loading', module: 'home', name: 'Home · loading', note: 'Skeletons in the shape of the hero, tiles and medicine card.', route: 'home', render: () => <HomeView loading /> },
  { id: 'home-notifications', module: 'home', name: 'Notification center', note: 'Grouped by day, unread highlighted, critical items marked, tap to open, × to dismiss, mark all read.', route: 'notifications', render: () => <NotificationsView />, hero: true },
  { id: 'home-notifications-empty', module: 'home', name: 'Notifications · empty', note: 'All caught up, with a link to notification settings.', route: 'notifications', render: () => <NotificationsView empty /> },
  { id: 'home-checklist', module: 'home', name: 'First-time checklist', note: 'Add family, set reminders, upload a record, turn on notifications, then book.', route: 'checklist', render: () => <ChecklistView fresh /> },
  { id: 'home-announcement', module: 'home', name: 'Announcement', note: 'A clinic notice (holiday closure) with when it reopens and which of your visits it affects.', route: 'announcement', render: () => <AnnouncementView /> },
];
