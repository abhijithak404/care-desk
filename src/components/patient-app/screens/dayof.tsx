'use client';

/**
 * C2 · Day of the visit: check-in (button, location, QR, show at desk),
 * pre-check-in questions, the token screen, the live queue (hero) and the
 * visit-complete card. Check-in writes to the web Live Queue board; the
 * queue screen re-renders whenever staff call, start or finish the visit.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  CalendarPlus,
  ChevronLeft,
  CircleCheck,
  ClipboardList,
  Coffee,
  DoorOpen,
  Droplets,
  FileText,
  Flashlight,
  Footprints,
  Info,
  MapPin,
  MapPinned,
  MessageCircle,
  Pill as PillIcon,
  QrCode,
  ReceiptText,
  Smartphone,
  Timer,
  TriangleAlert,
  VolumeX,
  X,
} from 'lucide-react';
import type { Appointment } from '@/types/clinic';
import { TODAY } from '@/lib/seed';
import { useBilling } from '@/context/BillingContext';
import type { RouteMap, ScreenSpec } from '../core/registry';
import { usePatientApp, type QueueInfo } from '../core/PatientAppContext';
import { useParams, useRouter } from '../core/router';
import { useSamples } from '../core/fixtures';
import {
  Avatar,
  Banner,
  Button,
  Card,
  Checkbox,
  Chip,
  EmptyState,
  Field,
  HomeIndicator,
  IconButton,
  IconTile,
  LinkButton,
  ListGroup,
  ListRow,
  Pill,
  PushPreview,
  Screen,
  SectionHeader,
  Segmented,
  Sheet,
  StatusBar,
  TextArea,
  TextInput,
  Toggle,
  cx,
} from '../core/ui';
import { dayLabel, doctorPhoto, firstName, longDate, time12 } from '../core/format';
import { DoctorLine, StarPicker, floorOf, minsUntil, splitToken, useAptParam } from './appointments-shared';

type Samples = ReturnType<typeof useSamples>;
function Sample({ children }: { children: (s: Samples) => React.ReactNode }) {
  const s = useSamples();
  return <>{children(s)}</>;
}

function Missing() {
  const router = useRouter();
  return (
    <Screen title="Check in" back>
      <EmptyState icon={TriangleAlert} tint="neutral" title="We couldn’t find this visit" body="Open it again from your list of visits." action={<Button full onClick={() => router.tab('appointments')}>Go to my visits</Button>} />
    </Screen>
  );
}

/* ================================================================== */
/* Check-in prompt                                                     */
/* ================================================================== */

type CheckSheet = 'location' | 'desk' | null;

function CheckInView({ apt, sheet: initialSheet = null, forceOpen, forceClosed }: { apt: Appointment; sheet?: CheckSheet; forceOpen?: boolean; forceClosed?: boolean }) {
  const router = useRouter();
  const { checkInWindow, doctorById, setDemoOpenCheckIn, clinic } = usePatientApp();
  const [sheet, setSheet] = useState<CheckSheet>(initialSheet);
  const doctor = doctorById(apt.doctorId);
  const win = checkInWindow(apt);
  const open = forceClosed ? false : forceOpen || win.open;

  const options = [
    { key: 'arrived', icon: MapPin, tint: 'mint' as const, title: 'I’ve arrived', body: 'Tap when you’re at the clinic', onPress: () => setSheet('location') },
    { key: 'qr', icon: QrCode, tint: 'sky' as const, title: 'Scan the QR at the entrance', body: 'Point your camera at the code by the door', onPress: () => router.push('qr-scan', { id: apt.id }) },
    { key: 'desk', icon: Smartphone, tint: 'lilac' as const, title: 'Show this screen at the desk', body: 'The front desk checks you in', onPress: () => setSheet('desk') },
  ];

  return (
    <Screen
      title="Check in"
      close
      overlay={
        <>
          <LocationSheet open={sheet === 'location'} onClose={() => setSheet(null)} onAllow={() => { setSheet(null); router.push('precheck', { id: apt.id, method: 'location' }); }} onSkip={() => { setSheet(null); router.push('precheck', { id: apt.id, method: 'button' }); }} />
          <DeskSheet open={sheet === 'desk'} apt={apt} onClose={() => setSheet(null)} />
        </>
      }
    >
      <Card className="mb-4">
        <DoctorLine doctor={doctor} name={apt.doctorName} sub={`${dayLabel(apt.date)} · ${time12(apt.startTime)} · ${doctor?.room ?? ''}`} />
      </Card>
      {!open && (
        <Banner tone="sky" icon={Timer} title={win.opensAt && apt.date === TODAY ? `Check-in opens at ${time12(win.opensAt)}` : 'Check-in isn’t open yet'} className="mb-4">
          {win.reason ?? 'You can check in from 1 hour before your visit.'}
          {router.mode === 'live' && apt.date === TODAY && (
            <span className="mt-1 block">
              <LinkButton onClick={() => setDemoOpenCheckIn(true)} className="text-[14px]">
                Demo: open check-in now
              </LinkButton>
            </span>
          )}
        </Banner>
      )}
      <h1 className="mb-3 text-[22px] font-bold leading-tight">How would you like to check in?</h1>
      <ul className="space-y-2.5">
        {options.map((o) => (
          <li key={o.key}>
            <button
              type="button"
              disabled={!open}
              onClick={o.onPress}
              className="flex min-h-[76px] w-full items-center gap-3 rounded-[22px] border border-[var(--pa-border)] bg-[var(--pa-surface)] p-4 text-left shadow-[var(--pa-shadow)] transition active:scale-[0.99] disabled:opacity-45"
            >
              <IconTile icon={o.icon} tint={o.tint} size={48} />
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold">{o.title}</span>
                <span className="block text-[14px] text-[var(--pa-text-2)]">{o.body}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex items-start gap-2 text-[14px] leading-snug text-[var(--pa-text-2)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        Checking in tells the front desk at {clinic.name} that you’re here. You’ll see your place in the queue right away.
      </p>
    </Screen>
  );
}

function LocationSheet({ open, onClose, onAllow, onSkip }: { open: boolean; onClose: () => void; onAllow: () => void; onSkip: () => void }) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      footer={
        <div className="space-y-2">
          <Button full icon={MapPinned} onClick={onAllow}>
            Allow while using the app
          </Button>
          <Button full variant="ghost" onClick={onSkip}>
            Not now — I’m at the clinic
          </Button>
        </div>
      }
    >
      <div className="flex flex-col items-center pt-2 text-center">
        <span className="relative flex h-24 w-24 items-center justify-center">
          <span className="absolute inset-0 rounded-full bg-[var(--pa-tint-mint)]" aria-hidden="true" />
          <span className="absolute inset-4 rounded-full bg-[var(--pa-surface)] opacity-70" aria-hidden="true" />
          <MapPinned className="relative h-10 w-10 text-[var(--pa-ink-mint)]" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-[21px] font-bold">Use your location to check in?</h2>
        <p className="mt-2 max-w-[300px] text-[15px] leading-relaxed text-[var(--pa-text-2)]">We only check that you’re near the clinic, and only while the app is open. We don’t keep your location.</p>
        <p className="mt-3 text-[13px] text-[var(--pa-text-3)]">You can change this later in your phone’s settings.</p>
      </div>
    </Sheet>
  );
}

/** Deterministic QR-looking grid for the "show at desk" pass. */
function PseudoQr({ value, size = 168 }: { value: string; size?: number }) {
  const n = 21;
  const cells = useMemo(() => {
    let h = 2166136261;
    for (const c of value) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    const out: boolean[] = [];
    for (let i = 0; i < n * n; i++) {
      h ^= h << 13;
      h ^= h >>> 17;
      h ^= h << 5;
      out.push((h & 3) === 0 || (h & 7) === 5);
    }
    return out;
  }, [value]);
  const finder = (x: number, y: number) => x < 7 && y < 7;
  const isFinder = (x: number, y: number) => finder(x, y) || finder(n - 1 - x, y) || finder(x, n - 1 - y);
  const finderOn = (x: number, y: number) => {
    const fx = x < 7 ? x : n - 1 - x;
    const fy = y < 7 ? y : n - 1 - y;
    const d = Math.max(Math.abs(fx - 3), Math.abs(fy - 3));
    return d !== 2;
  };
  return (
    <svg viewBox={`0 0 ${n} ${n}`} width={size} height={size} shapeRendering="crispEdges" role="img" aria-label="Check-in code for the front desk">
      <rect width={n} height={n} fill="#ffffff" />
      {cells.map((on, i) => {
        const x = i % n;
        const y = Math.floor(i / n);
        const fill = isFinder(x, y) ? finderOn(x, y) : on;
        return fill ? <rect key={i} x={x} y={y} width="1" height="1" fill="#102523" /> : null;
      })}
    </svg>
  );
}

function DeskSheet({ open, apt, onClose }: { open: boolean; apt: Appointment; onClose: () => void }) {
  const t = splitToken(apt.tokenNo);
  return (
    <Sheet open={open} onClose={onClose} title="Show this at the front desk" footer={<Button full variant="soft" onClick={onClose}>Done</Button>}>
      <div className="flex flex-col items-center text-center">
        <div className="rounded-[22px] bg-white p-3 shadow-[var(--pa-shadow)]">
          <PseudoQr value={apt.id + apt.tokenNo} />
        </div>
        <p className="mt-4 text-[13px] font-semibold uppercase tracking-wide text-[var(--pa-text-3)]">Token</p>
        <p className="text-[48px] font-bold leading-none tabular-nums">
          <span className="mr-1 text-[20px] text-[var(--pa-text-3)]">{t.prefix}</span>
          {t.num}
        </p>
        <p className="mt-2 text-[15px] text-[var(--pa-text-2)]">
          {apt.patientName} · {apt.doctorName} · {time12(apt.startTime)}
        </p>
        <p className="mt-3 text-[13px] text-[var(--pa-text-3)]">Tip: turn your screen brightness up.</p>
      </div>
    </Sheet>
  );
}

function CheckInRoute() {
  const { id } = useParams();
  const router = useRouter();
  const { queueInfo } = usePatientApp();
  const apt = useAptParam(id);
  const already = apt ? queueInfo(apt.id) : null;
  if (!apt) return <Missing />;
  if (already) {
    return (
      <Screen title="Check in" close>
        <EmptyState icon={CircleCheck} tint="success" title="You’re already checked in" body={`Token ${apt.tokenNo}. Your place in the queue is kept.`} action={<Button full onClick={() => router.replace('queue', { id: apt.id })}>See my place in the queue</Button>} />
      </Screen>
    );
  }
  return <CheckInView apt={apt} />;
}

/* ================================================================== */
/* QR scanner                                                          */
/* ================================================================== */

const SCAN_CSS = `@keyframes pac-scan{0%{transform:translateY(0)}50%{transform:translateY(212px)}100%{transform:translateY(0)}}.pac-scanline{animation:pac-scan 2.6s ease-in-out infinite}`;

function QrScanView({ apt, found: initialFound }: { apt: Appointment; found?: boolean }) {
  const router = useRouter();
  const { clinic } = usePatientApp();
  const [found, setFound] = useState(Boolean(initialFound));
  const [torch, setTorch] = useState(false);
  const { replace, haptic, mode } = router;
  useEffect(() => {
    if (!found || mode !== 'live') return;
    const h = window.setTimeout(() => replace('precheck', { id: apt.id, method: 'qr' }), 900);
    return () => window.clearTimeout(h);
  }, [apt.id, found, mode, replace]);

  return (
    <section className="absolute inset-0 flex flex-col overflow-hidden bg-[#071311] text-white" aria-label="Scan the entrance QR code">
      <style>{SCAN_CSS}</style>
      {/* camera scene (illustration) */}
      <div className={cx('absolute inset-0 transition-opacity', torch ? 'opacity-100' : 'opacity-80')} style={{ background: 'radial-gradient(120% 70% at 50% 38%, #2c4a45 0%, #13211f 55%, #060d0c 100%)' }} aria-hidden="true" />
      <StatusBar tone="light" />
      <div className="relative z-10 flex h-12 items-center justify-between px-3">
        <IconButton icon={X} label="Close scanner" tone="glass" onClick={() => router.back()} />
        <p className="text-[17px] font-semibold">Scan to check in</p>
        <IconButton icon={Flashlight} label={torch ? 'Turn torch off' : 'Turn torch on'} tone="glass" aria-pressed={torch} onClick={() => setTorch((t) => !t)} />
      </div>
      <div className="relative z-10 flex flex-1 flex-col items-center px-8 pt-10">
        <div className={cx('relative h-[240px] w-[240px] rounded-[28px]', found && 'bg-[var(--pa-primary)]/15')}>
          <span className={cx('absolute left-1/2 top-1/2 h-[150px] w-[150px] -translate-x-1/2 -translate-y-1/2 rotate-[-4deg] rounded-xl bg-white/90 p-2 transition-opacity', found ? 'opacity-30' : 'opacity-75')} aria-hidden="true">
            <span className="block h-full w-full rounded bg-[repeating-linear-gradient(90deg,#102523_0_6px,transparent_6px_12px),repeating-linear-gradient(0deg,#102523_0_6px,transparent_6px_14px)] opacity-60" />
          </span>
          {(['left-0 top-0 border-l-4 border-t-4 rounded-tl-[28px]', 'right-0 top-0 border-r-4 border-t-4 rounded-tr-[28px]', 'left-0 bottom-0 border-l-4 border-b-4 rounded-bl-[28px]', 'right-0 bottom-0 border-r-4 border-b-4 rounded-br-[28px]'] as const).map((c) => (
            <span key={c} className={cx('absolute h-12 w-12', c, found ? 'border-[#7fe0b0]' : 'border-white')} aria-hidden="true" />
          ))}
          {!found && <span className="pac-scanline absolute inset-x-4 top-3 h-0.5 rounded-full bg-[#5fe0cc] shadow-[0_0_14px_2px_rgba(95,224,204,0.7)]" aria-hidden="true" />}
          {found && (
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="pa-anim-pop flex h-20 w-20 items-center justify-center rounded-full bg-[#7fe0b0] text-[#05301f]">
                <CircleCheck className="h-11 w-11" aria-hidden="true" />
              </span>
            </span>
          )}
        </div>
        <p className="mt-8 text-center text-[17px] font-semibold" role="status" aria-live="polite">
          {found ? `${clinic.name} · Entrance` : 'Point your camera at the CareDesk code by the entrance'}
        </p>
        <p className="mt-1.5 text-center text-[14px] text-white/70">{found ? 'Code found. Checking you in…' : 'Hold steady. It scans on its own.'}</p>
      </div>
      <div className="relative z-10 space-y-2 px-5 pb-10">
        {!found && (
          <Button
            full
            variant="white"
            icon={QrCode}
            onClick={() => {
              haptic('success');
              setFound(true);
            }}
          >
            Simulate scan
          </Button>
        )}
        <button type="button" onClick={() => replace('checkin', { id: apt.id })} className="h-12 w-full rounded-2xl text-[15px] font-semibold text-white/85">
          Can’t scan? Check in another way
        </button>
      </div>
      <HomeIndicator light />
    </section>
  );
}

function QrRoute() {
  const { id } = useParams();
  const apt = useAptParam(id);
  return apt ? <QrScanView apt={apt} /> : <Missing />;
}

/* ================================================================== */
/* Pre-check-in questions                                              */
/* ================================================================== */

type Feeling = 'same' | 'better' | 'worse' | 'new';
const FEELINGS: { v: Feeling; label: string }[] = [
  { v: 'same', label: 'About the same' },
  { v: 'better', label: 'Better' },
  { v: 'worse', label: 'Worse' },
  { v: 'new', label: 'Something new' },
];

function PrecheckView({ apt, method, initial, error: initialError }: { apt: Appointment; method: 'button' | 'qr' | 'location'; initial?: { feeling?: Feeling; meds?: 'no' | 'yes'; medNames?: string; note?: string; consent?: boolean }; error?: string }) {
  const router = useRouter();
  const { checkIn, clinic, offline } = usePatientApp();
  const [feeling, setFeeling] = useState<Feeling | null>(initial?.feeling ?? null);
  const [note, setNote] = useState(initial?.note ?? '');
  const [meds, setMeds] = useState<'no' | 'yes'>(initial?.meds ?? 'no');
  const [medNames, setMedNames] = useState(initial?.medNames ?? '');
  const [consent, setConsent] = useState(Boolean(initial?.consent));
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [busy, setBusy] = useState(false);

  const submit = (skip: boolean) => {
    if (offline) {
      setError('You’re offline. Check in at the front desk, or try again when you have signal.');
      return;
    }
    const parts: string[] = [];
    if (!skip) {
      if (feeling) parts.push(`Feeling ${FEELINGS.find((f) => f.v === feeling)?.label.toLowerCase()}${note.trim() ? ` — ${note.trim()}` : ''}`);
      parts.push(meds === 'yes' ? `New medicines: ${medNames.trim() || 'yes (not listed)'}` : 'No new medicines');
      if (consent) parts.push('Consent for consultation given');
    }
    setBusy(true);
    const r = checkIn(apt.id, method, parts.join('; ') || undefined);
    setBusy(false);
    if (r.ok) {
      router.haptic('success');
      router.toast('You’re checked in', 'success');
      router.replace('queue', { id: apt.id, welcome: '1' });
    } else {
      router.haptic('warning');
      setError(r.error ?? 'Check-in didn’t work. Please tell the front desk.');
    }
  };

  return (
    <Screen
      title="Before you check in"
      back
      footer={
        <div className="space-y-1">
          <Button full loading={busy} onClick={() => submit(false)}>
            Check in now
          </Button>
          <Button full variant="ghost" size="md" onClick={() => submit(true)}>
            Skip questions and check in
          </Button>
        </div>
      }
    >
      <p className="mb-4 text-[15px] leading-relaxed text-[var(--pa-text-2)]">Three quick, optional questions. Your answers go to the desk so they can get you in faster.</p>
      {error && (
        <Banner tone="danger" icon={TriangleAlert} className="mb-4">
          {error}
        </Banner>
      )}
      <Card className="mb-3">
        <h2 className="text-[16px] font-bold">How are you feeling since you booked?</h2>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="How are you feeling">
          {FEELINGS.map((f) => (
            <Chip key={f.v} selected={feeling === f.v} onClick={() => setFeeling(f.v)}>
              {f.label}
            </Chip>
          ))}
        </div>
        {(feeling === 'worse' || feeling === 'new') && (
          <Field label="What has changed?" optional htmlFor="pc-note" className="mb-0 mt-3">
            <TextArea id="pc-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: the cough is worse at night" />
          </Field>
        )}
      </Card>
      <Card className="mb-3">
        <h2 className="text-[16px] font-bold">Started any new medicines?</h2>
        <Segmented<'no' | 'yes'> label="New medicines" value={meds} onChange={setMeds} className="mt-3" options={[{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes' }]} />
        {meds === 'yes' && (
          <Field label="Which ones?" optional htmlFor="pc-meds" className="mb-0 mt-3">
            <TextInput id="pc-meds" value={medNames} onChange={(e) => setMedNames(e.target.value)} placeholder="Name and strength, if you know it" />
          </Field>
        )}
      </Card>
      <Card>
        <h2 className="text-[16px] font-bold">Consent</h2>
        <Checkbox checked={consent} onChange={setConsent} label={`I agree to be examined and treated at ${clinic.name}`} description="You can ask the doctor anything before you agree to a test or procedure." />
      </Card>
    </Screen>
  );
}

function PrecheckRoute() {
  const { id, method } = useParams();
  const apt = useAptParam(id);
  if (!apt) return <Missing />;
  return <PrecheckView apt={apt} method={method === 'qr' || method === 'location' ? method : 'button'} />;
}

/* ================================================================== */
/* Token screen (just checked in)                                      */
/* ================================================================== */

function TokenView({ info, onContinue }: { info: QueueInfo; onContinue: () => void }) {
  const router = useRouter();
  const t = splitToken(info.entry.tokenNo);
  return (
    <Screen bg="ocean" statusTone="light" header={<OceanNav title="" onBack={() => router.back()} />} flush>
      <div className="flex min-h-full flex-col items-center px-6 pb-8 pt-4 text-center text-[var(--pa-on-ocean)]">
        <span className="pa-anim-pop flex h-20 w-20 items-center justify-center rounded-full bg-[#7fe0b0]/20 text-[#7fe0b0]">
          <CircleCheck className="h-11 w-11" strokeWidth={2.2} aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-[28px] font-bold tracking-tight">You’re checked in</h1>
        <p className="mt-1 text-[15px] opacity-80">The front desk can see you now.</p>
        <div className="mt-8 w-full rounded-[28px] bg-white/10 px-6 py-7 ring-1 ring-white/10">
          <p className="text-[13px] font-semibold uppercase tracking-[0.14em] opacity-70">Your token</p>
          <p className="mt-1 font-bold leading-none tabular-nums tracking-tight" style={{ fontSize: 104 }}>
            {t.num}
          </p>
          {t.prefix && <p className="mt-1 text-[15px] font-semibold opacity-70">{info.entry.tokenNo}</p>}
          <div className="mt-5 flex items-center justify-center gap-2 text-[15px]">
            <DoorOpen className="h-5 w-5 opacity-80" aria-hidden="true" />
            <span>
              {info.room} · {floorOf(info.room)}
            </span>
          </div>
        </div>
        <p className="mt-6 max-w-[290px] text-[15px] leading-relaxed opacity-85">Take a seat. We’ll send a notification when it’s your turn, even if the app is closed.</p>
        <div className="mt-auto w-full pt-8">
          <Button full variant="white" onClick={onContinue}>
            See my place in the queue
          </Button>
        </div>
      </div>
    </Screen>
  );
}

function OceanNav({ title, onBack, right }: { title: string; onBack: () => void; right?: React.ReactNode }) {
  return (
    <div className="relative z-20 flex h-12 shrink-0 items-center gap-1 px-3 text-[var(--pa-on-ocean)]">
      <div className="min-w-[48px]">
        <IconButton icon={ChevronLeft} label="Back" tone="glass" onClick={onBack} />
      </div>
      <p className="flex-1 truncate text-center text-[17px] font-semibold">{title}</p>
      <div className="flex min-w-[48px] justify-end">{right}</div>
    </div>
  );
}

/* ================================================================== */
/* Live queue (hero)                                                   */
/* ================================================================== */

type QVariant = 'waiting' | 'delayed' | 'next' | 'called' | 'away' | 'missed' | 'in_consultation' | 'done';

function variantOf(info: QueueInfo): QVariant {
  if (info.state === 'done') return 'done';
  if (info.state === 'in_consultation') return 'in_consultation';
  if (info.state === 'called') return info.away ? 'missed' : 'called';
  if (info.away) return 'away';
  if (info.ahead === 0) return 'next';
  if (info.delayMin > 0) return 'delayed';
  return 'waiting';
}

function LiveQueueView({ info, variant: forced }: { info: QueueInfo; variant?: QVariant }) {
  const router = useRouter();
  const { setAway, clinic } = usePatientApp();
  const variant = forced ?? variantOf(info);
  const t = splitToken(info.entry.tokenNo);
  const doc = info.doctor;
  const docName = info.appointment.doctorName;
  const { haptic, replace, mode } = router;
  const prev = useRef<QVariant | null>(null);

  // Gentle cues when the clinic acts on the web queue board.
  useEffect(() => {
    if (mode !== 'live') return;
    const was = prev.current;
    prev.current = variant;
    if (!was || was === variant) return;
    // The prototype shows the push banner itself; the phone just buzzes.
    if (variant === 'called') haptic('success');
    else if (variant === 'next' || variant === 'delayed') haptic('light');
  }, [haptic, mode, variant]);

  useEffect(() => {
    if (variant !== 'done' || mode !== 'live') return;
    const h = window.setTimeout(() => replace('visit-complete', { id: info.appointment.id }), 1200);
    return () => window.clearTimeout(h);
  }, [info.appointment.id, mode, replace, variant]);

  const statusLine =
    variant === 'called'
      ? `Please go to ${info.room}`
      : variant === 'missed'
        ? 'You missed your turn'
        : variant === 'in_consultation'
          ? `With ${docName}`
          : variant === 'done'
            ? 'Your visit is complete'
            : variant === 'next'
              ? 'You’re next'
              : `${info.ahead} ${info.ahead === 1 ? 'patient' : 'patients'} ahead of you`;
  const waitLine =
    variant === 'waiting' || variant === 'delayed' || variant === 'away'
      ? info.estimateMin <= 4
        ? 'Any minute now'
        : `About ${info.estimateMin} minutes`
      : variant === 'next'
        ? 'Please stay close to the waiting area'
        : variant === 'called'
          ? `${floorOf(info.room)} · the doctor is ready for you`
          : variant === 'missed'
            ? 'No problem — you can re-join the queue'
            : variant === 'in_consultation'
              ? 'Please keep your phone on silent'
              : 'Your summary will be ready soon';
  const progress = variant === 'next' || variant === 'called' || variant === 'missed' ? 96 : variant === 'in_consultation' || variant === 'done' ? 100 : Math.max(12, Math.round(100 / (info.ahead + 1)));
  const big = variant === 'called' || variant === 'missed' || variant === 'in_consultation' || variant === 'done';

  return (
    <Screen
      bg="ocean"
      statusTone="light"
      flush
      contentClassName="bg-[var(--pa-bg)]"
      header={
        <OceanNav
          title="Live queue"
          onBack={() => router.back()}
          right={
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white/12 px-2.5 text-[12px] font-bold text-[var(--pa-on-ocean)]">
              <span className="pa-anim-pulse h-2 w-2 rounded-full bg-[#5fe0cc]" aria-hidden="true" />
              Live
            </span>
          }
        />
      }
    >
      {/* Hero */}
      <div className="bg-[var(--pa-ocean)] px-5 pb-12 pt-2 text-[var(--pa-on-ocean)]">
        <div className="relative overflow-hidden rounded-[28px] bg-[var(--pa-ocean-2)] px-5 pb-5 pt-5">
          <span className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/5" aria-hidden="true" />
          <span className="pointer-events-none absolute -bottom-24 -left-10 h-48 w-48 rounded-full bg-white/[0.04]" aria-hidden="true" />
          <div className="relative flex items-start justify-between">
            <div>
              <p className="text-[13px] font-semibold uppercase tracking-[0.14em] opacity-70">Your token</p>
              <p className={cx('font-bold leading-[0.95] tabular-nums tracking-tight', big ? 'mt-1' : 'mt-0.5')} style={{ fontSize: big ? 64 : 96 }}>
                {t.num}
              </p>
            </div>
            <div className="flex flex-col items-end gap-2 pt-1">
              <Avatar name={docName} src={doctorPhoto(doc)} size={44} ring="rgba(255,255,255,0.35)" />
              <span className="text-[12px] font-semibold opacity-75">{info.room}</span>
            </div>
          </div>
          <div role="status" aria-live="polite" aria-atomic="true" className="relative mt-3">
            <p className={cx('font-bold leading-tight', big ? 'text-[28px]' : 'text-[22px]')}>
              {variant === 'called' && <DoorOpen className="mr-2 inline h-7 w-7 -translate-y-0.5" aria-hidden="true" />}
              {statusLine}
            </p>
            <p className="mt-1 text-[15px] opacity-80">{waitLine}</p>
          </div>
          {!big && (
            <div className="relative mt-4">
              <div className="h-2.5 overflow-hidden rounded-full bg-white/12" role="progressbar" aria-label="Your place in the queue" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                <div className="h-full rounded-full bg-[#5fe0cc] transition-all duration-700" style={{ width: `${progress}%` }} />
              </div>
              <div className="mt-3 flex items-center gap-1.5" aria-hidden="true">
                {Array.from({ length: Math.min(info.ahead, 6) }, (_, i) => (
                  <span key={i} className="h-7 w-7 rounded-full bg-white/15" />
                ))}
                {info.ahead > 6 && <span className="text-[13px] opacity-75">+{info.ahead - 6}</span>}
                <span className="pa-anim-pulse flex h-7 items-center rounded-full bg-[#5fe0cc] px-2.5 text-[12px] font-bold text-[#06302a]">You</span>
              </div>
            </div>
          )}
          {variant === 'called' && (
            <div className="relative mt-4 flex items-center gap-2 rounded-2xl bg-white/10 px-3 py-2.5 text-[14px]">
              <Footprints className="h-5 w-5 shrink-0" aria-hidden="true" />
              From reception, take the lift to the {floorOf(info.room).toLowerCase()} and turn right.
            </div>
          )}
          {variant === 'missed' && (
            <Button
              full
              variant="white"
              className="relative mt-4"
              onClick={() => {
                setAway(info.appointment.id, false);
                router.haptic('success');
                router.toast('You’re back in the queue', 'success');
              }}
            >
              Re-join queue
            </Button>
          )}
          {variant === 'in_consultation' && (
            <div className="relative mt-4 flex items-center gap-2 rounded-2xl bg-white/10 px-3 py-2.5 text-[14px]">
              <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" />
              Your summary and prescription will appear here after the visit.
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="-mt-6 rounded-t-[28px] bg-[var(--pa-bg)] px-5 pt-5">
        {variant !== 'in_consultation' && variant !== 'done' && (
          <DoctorStatus info={info} />
        )}
        {variant === 'away' && (
          <Banner tone="sky" icon={Coffee} title="You’re marked as stepped out" className="mt-3">
            Your place is kept. We’ll remind you to come back in 15 minutes, or sooner if you’re close to the front.
          </Banner>
        )}
        {(variant === 'waiting' || variant === 'delayed' || variant === 'away' || variant === 'next') && (
          <ListGroup className="mt-3">
            <Toggle
              icon={Coffee}
              tint="peach"
              label="I’m stepping out"
              description={variant === 'next' ? 'Not now, please — you’re next.' : 'You stay in the queue. The desk will see you’re away.'}
              checked={info.away}
              disabled={variant === 'next'}
              onChange={(v) => {
                setAway(info.appointment.id, v);
                router.haptic('light');
                router.toast(v ? 'Marked as stepped out. Your place is kept.' : 'Welcome back', 'default');
              }}
            />
          </ListGroup>
        )}
        {variant === 'in_consultation' && (
          <Card className="mt-1">
            <div className="flex items-start gap-3">
              <IconTile icon={VolumeX} tint="lilac" size={44} />
              <div className="flex-1">
                <p className="text-[16px] font-bold">You’re with the doctor</p>
                <p className="mt-0.5 text-[14px] leading-snug text-[var(--pa-text-2)]">Please keep your phone on silent. Ask anything you like — there’s no rush.</p>
              </div>
            </div>
          </Card>
        )}

        <SectionHeader title="Where to go" />
        <Card>
          <div className="flex items-center gap-3">
            <IconTile icon={DoorOpen} tint="mint" size={44} />
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-bold">
                {info.room} · {floorOf(info.room)}
              </p>
              <p className="text-[14px] leading-snug text-[var(--pa-text-2)]">Lift and stairs are next to reception. Washrooms are near the waiting area.</p>
            </div>
          </div>
        </Card>

        {variant !== 'in_consultation' && variant !== 'done' && (
          <>
            <SectionHeader title="While you wait" />
            <ListGroup>
              <ListRow icon={ClipboardList} tint="lemon" title="Check your pre-visit list" subtitle="What to tell the doctor" onPress={() => router.push('pre-visit', { id: info.appointment.id })} />
              <ListRow icon={PillIcon} tint="lilac" title="Keep your medicines list handy" subtitle="Or a photo of the labels" />
              <ListRow icon={Droplets} tint="sky" title="Have some water" subtitle="There’s a water point by the entrance" />
            </ListGroup>
          </>
        )}
        <ListGroup className="mt-3">
          <ListRow icon={MessageCircle} tint="mint" title="Message the front desk" onPress={() => router.push('new-message', { topic: 'Appointment', appointmentId: info.appointment.id })} />
        </ListGroup>
        <p className="mt-4 text-center text-[12px] text-[var(--pa-text-3)]">Updates come straight from the {clinic.name} queue board.</p>
      </div>
    </Screen>
  );
}

function DoctorStatus({ info }: { info: QueueInfo }) {
  const doc = info.doctor;
  const name = info.appointment.doctorName;
  const onBreak = doc?.status === 'on_break';
  const late = info.delayMin > 0;
  return (
    <Card>
      <div className="flex items-start gap-3">
        <Avatar name={name} src={doctorPhoto(doc)} size={44} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[16px] font-bold">{name}</p>
            {late ? <Pill tone="warn" icon={Timer}>Running {info.delayMin} min late</Pill> : onBreak ? <Pill tone="sky" icon={Coffee}>On a short break</Pill> : doc?.status === 'off_duty' ? <Pill tone="neutral">Not started yet</Pill> : <Pill tone="success">{doc?.status === 'available' ? 'Available' : 'With a patient'}</Pill>}
          </div>
          <p className="mt-1 text-[14px] leading-snug text-[var(--pa-text-2)]">
            {late
              ? `${name} is running ${info.delayMin} minutes behind${info.delayReason ? ` — ${info.delayReason.charAt(0).toLowerCase()}${info.delayReason.slice(1)}` : ''}. We’ll let you know when it’s your turn.`
              : onBreak
                ? 'The doctor will be back shortly. Your place is kept.'
                : 'Seeing patients on time. Your estimate updates as the queue moves.'}
          </p>
        </div>
      </div>
    </Card>
  );
}

function QueueRoute() {
  const { id, welcome } = useParams();
  const router = useRouter();
  const { queueInfo } = usePatientApp();
  const [showToken, setShowToken] = useState(welcome === '1');
  const apt = useAptParam(id, 'queue');
  const info = apt ? queueInfo(apt.id) : null;
  if (!apt) return <Missing />;
  if (!info) {
    if (apt.status === 'completed') return <VisitCompleteView apt={apt} />;
    return (
      <Screen title="Live queue" back>
        <EmptyState
          icon={Timer}
          tint="sky"
          title="You’re not in the queue yet"
          body={apt.date === TODAY ? 'Check in when you reach the clinic to see your place and wait time.' : `Your visit is ${dayLabel(apt.date).toLowerCase()}. The queue opens on the day.`}
          action={apt.date === TODAY && ['scheduled', 'confirmed'].includes(apt.status) ? <Button full onClick={() => router.replace('checkin', { id: apt.id })}>Check in</Button> : undefined}
        />
      </Screen>
    );
  }
  if (showToken) return <TokenView info={info} onContinue={() => setShowToken(false)} />;
  return <LiveQueueView info={info} />;
}

/* ================================================================== */
/* Visit complete                                                      */
/* ================================================================== */

function VisitCompleteView({ apt }: { apt: Appointment }) {
  const router = useRouter();
  const { visitByAppointment, doctorById, ratings, startDraft, now, recordSharingAllowed } = usePatientApp();
  const { rowForAppointment, money } = useBilling();
  const visit = visitByAppointment(apt.id);
  const shared = recordSharingAllowed(apt.patientId);
  const doctor = doctorById(apt.doctorId);
  const bill = rowForAppointment(apt.id);
  const rated = ratings[apt.id];
  const rx = visit?.consultation.prescription ?? [];
  const followIn = visit?.followUpDate ? Math.round(minsUntil(visit.followUpDate, '10:00', now) / 1440) : null;

  return (
    <Screen
      close={() => router.tab('home')}
      footer={
        <Button full onClick={() => router.tab('home')}>
          Done
        </Button>
      }
    >
      <div className="flex flex-col items-center pt-2 text-center">
        <span className="pa-anim-pop flex h-20 w-20 items-center justify-center rounded-full bg-[var(--pa-success-bg)]">
          <CircleCheck className="h-11 w-11 text-[var(--pa-success)]" strokeWidth={2.2} aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-[26px] font-bold tracking-tight">Your visit is complete</h1>
        <p className="mt-1 text-[15px] text-[var(--pa-text-2)]">Take care, {firstName(apt.patientName)}. Here’s what happens next.</p>
      </div>

      <Card className="mt-5">
        <DoctorLine doctor={doctor} name={apt.doctorName} sub={`${dayLabel(apt.date)} · ${longDate(apt.date)}`} size={44} />
        {visit && shared ? (
          <div className="mt-3 rounded-2xl bg-[var(--pa-surface-2)] p-3">
            <p className="text-[13px] font-semibold uppercase tracking-wide text-[var(--pa-text-3)]">What the doctor found</p>
            <p className="mt-0.5 text-[16px] font-semibold">{visit.consultation.diagnoses.join(', ') || 'See your visit summary'}</p>
            {visit.consultation.advice && <p className="mt-1 line-clamp-3 text-[14px] leading-snug text-[var(--pa-text-2)]">{visit.consultation.advice}</p>}
          </div>
        ) : (
          <p className="mt-3 rounded-2xl bg-[var(--pa-surface-2)] p-3 text-[14px] leading-snug text-[var(--pa-text-2)]">Your doctor is finishing your summary. We’ll let you know when it’s ready.</p>
        )}
      </Card>

      <ListGroup className="mt-3">
        <ListRow icon={FileText} tint="mint" title="Visit summary" subtitle="Advice and next steps in plain words" onPress={() => router.push('visit', { id: apt.id })} />
        {visit && rx.length > 0 && (
          <ListRow icon={PillIcon} tint="lilac" title="Prescription" subtitle={`${rx.length} ${rx.length === 1 ? 'medicine' : 'medicines'} · set reminders in one tap`} onPress={() => router.push('prescription', { id: visit.id })} />
        )}
        {bill && bill.totals.balance > 0 && <ListRow icon={ReceiptText} tint="peach" title={`Pay ${money(bill.totals.balance)}`} subtitle="UPI or card, or at the desk" onPress={() => router.push('pay', { id: bill.invoice.id })} />}
        {visit?.followUpDate && (
          <ListRow
            icon={CalendarPlus}
            tint="sky"
            title="Book your follow-up"
            subtitle={`Suggested around ${longDate(visit.followUpDate)}${followIn && followIn > 0 ? ` (in ${followIn} days)` : ''}`}
            onPress={() => {
              startDraft({ doctorId: apt.doctorId, patientId: apt.patientId, type: 'Follow-up', reason: `Follow-up: ${apt.reason}` });
              router.push('book-slot');
            }}
          />
        )}
      </ListGroup>

      <Card className="mt-3 text-center">
        {rated ? (
          <p className="text-[15px] text-[var(--pa-text-2)]">Thanks for rating your visit.</p>
        ) : (
          <>
            <p className="text-[16px] font-bold">How was your visit?</p>
            <StarPicker value={0} onChange={(n) => router.push('rate', { id: apt.id, stars: String(n) })} className="mt-1 justify-center" />
          </>
        )}
      </Card>
    </Screen>
  );
}

function VisitCompleteRoute() {
  const { id } = useParams();
  const apt = useAptParam(id, 'past');
  return apt ? <VisitCompleteView apt={apt} /> : <Missing />;
}

/* ================================================================== */
/* Lock-screen notifications (gallery)                                 */
/* ================================================================== */

function QueuePushFrame() {
  const { clinic, now } = usePatientApp();
  const [h, m] = now.split(':').map(Number);
  return (
    <section className="absolute inset-0 flex flex-col overflow-hidden text-white" style={{ background: 'linear-gradient(160deg, #1e5168 0%, #15394a 45%, #0b2230 100%)' }} aria-label="Lock screen notifications">
      <StatusBar tone="light" />
      <div className="mt-6 text-center">
        <p className="text-[17px] font-semibold opacity-85">{dayLabel(TODAY)}</p>
        <p className="text-[84px] font-semibold leading-none tracking-tight tabular-nums">
          {((h + 11) % 12) + 1}:{String(m).padStart(2, '0')}
        </p>
      </div>
      <div className="mt-auto space-y-2.5 px-3 pb-24">
        <PushPreview title="It’s your turn" body="Please go to Room 108. Show your token at the door." time="now" />
        <PushPreview title="You’re next" body={`Please stay close to the waiting area at ${clinic.name}.`} time="4m ago" />
        <PushPreview title="A short delay" body="Your doctor is running about 15 minutes late. Your place is kept." time="12m ago" />
        <PushPreview title="Check-in is open" body="Tap to check in when you arrive." time="58m ago" actions={['Check in', 'Directions']} />
      </div>
      <div className="absolute inset-x-0 bottom-8 flex justify-between px-12" aria-hidden="true">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15">
          <Flashlight className="h-5 w-5" />
        </span>
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15">
          <BellRing className="h-5 w-5" />
        </span>
      </div>
      <HomeIndicator light />
    </section>
  );
}

/* ================================================================== */
/* Exports                                                             */
/* ================================================================== */

export const dayofRoutes: RouteMap = {
  checkin: CheckInRoute,
  'qr-scan': QrRoute,
  precheck: PrecheckRoute,
  queue: QueueRoute,
  'visit-complete': VisitCompleteRoute,
};

const M = 'dayof' as const;
const today = (s: Samples) => s.today(30);

export const dayofScreens: ScreenSpec[] = [
  { id: 'dayof-checkin', module: M, name: 'Check in', note: 'Three ways in: “I’ve arrived”, scan the entrance QR, or show the screen at the desk.', route: 'checkin', hero: true, render: () => <Sample>{(s) => <CheckInView apt={today(s)} forceOpen />}</Sample> },
  { id: 'dayof-checkin-closed', module: M, name: 'Check in · not open yet', note: 'Options are visible but disabled until 1 hour before the visit.', render: () => <Sample>{(s) => <CheckInView apt={s.today(150)} forceClosed />}</Sample> },
  { id: 'dayof-location', module: M, name: 'Location permission prompt', note: 'Asks in context, “only while using the app”, with an easy way to skip.', render: () => <Sample>{(s) => <CheckInView apt={today(s)} forceOpen sheet="location" />}</Sample> },
  { id: 'dayof-desk', module: M, name: 'Show at the desk', note: 'Big token and a code the desk can scan; no typing needed.', render: () => <Sample>{(s) => <CheckInView apt={today(s)} forceOpen sheet="desk" />}</Sample> },
  { id: 'dayof-qr', module: M, name: 'QR scanner', note: 'Camera viewfinder with an animated frame; “Simulate scan” in the prototype.', route: 'qr-scan', render: () => <Sample>{(s) => <QrScanView apt={today(s)} />}</Sample> },
  { id: 'dayof-qr-found', module: M, name: 'QR scanner · code found', note: 'The frame turns green and names the clinic entrance before moving on.', render: () => <Sample>{(s) => <QrScanView apt={today(s)} found />}</Sample> },
  { id: 'dayof-precheck', module: M, name: 'Pre-check-in questions', note: 'Optional symptoms update, new medicines and consent — or skip and check in.', route: 'precheck', render: () => <Sample>{(s) => <PrecheckView apt={today(s)} method="button" initial={{ feeling: 'worse', note: 'Cough is worse at night', meds: 'no', consent: true }} />}</Sample> },
  { id: 'dayof-precheck-error', module: M, name: 'Pre-check-in · can’t check in', note: 'Plain error with the next step (tell the front desk).', render: () => <Sample>{(s) => <PrecheckView apt={today(s)} method="qr" error="Check-in is closed for this appointment. Please talk to the front desk." />}</Sample> },
  { id: 'dayof-token', module: M, name: 'Checked in · token', note: 'Huge token numeral, room and floor; the desk sees the patient on the web queue now.', hero: true, render: () => <Sample>{(s) => <TokenView info={s.queue('waiting')} onContinue={() => undefined} />}</Sample> },
  { id: 'dayof-queue', module: M, name: 'Live queue · waiting', note: 'Big token, “2 patients ahead”, about-N-minutes with a soft progress bar and a gentle live pulse.', route: 'queue', hero: true, render: () => <Sample>{(s) => <LiveQueueView info={s.queue('waiting')} />}</Sample> },
  { id: 'dayof-queue-delayed', module: M, name: 'Live queue · doctor running late', note: 'Delay amount and reason in calm words; the estimate includes the delay.', render: () => <Sample>{(s) => <LiveQueueView info={s.queue('delayed')} />}</Sample> },
  { id: 'dayof-queue-next', module: M, name: 'Live queue · you’re next', note: 'Asks the patient to stay close; stepping out is paused.', render: () => <Sample>{(s) => <LiveQueueView info={s.queue('next')} />}</Sample> },
  { id: 'dayof-queue-called', module: M, name: 'Live queue · called to room', note: '“Please go to Room 108” with floor and in-clinic directions.', render: () => <Sample>{(s) => <LiveQueueView info={s.queue('called')} />}</Sample> },
  { id: 'dayof-queue-away', module: M, name: 'Live queue · stepped out', note: 'The patient keeps their place; the web queue shows them as away.', render: () => <Sample>{(s) => <LiveQueueView info={s.queue('away')} />}</Sample> },
  { id: 'dayof-queue-missed', module: M, name: 'Live queue · missed your turn', note: 'Called while away: a one-tap “Re-join queue”.', render: () => <Sample>{(s) => <LiveQueueView info={{ ...s.queue('called'), away: true }} variant="missed" />}</Sample> },
  { id: 'dayof-in-consult', module: M, name: 'In consultation', note: '“With Dr. Rao” and a quiet reminder to keep the phone on silent.', render: () => <Sample>{(s) => <LiveQueueView info={s.queue('in_consultation')} />}</Sample> },
  { id: 'dayof-complete', module: M, name: 'Visit complete', note: 'Summary, prescription, bill, follow-up and a one-tap rating.', route: 'visit-complete', render: () => <Sample>{(s) => <VisitCompleteView apt={s.past()} />}</Sample> },
  { id: 'dayof-push', module: M, name: 'Queue notifications', note: 'Lock-screen alerts: check-in open, delay, you’re next, your turn — no medical details.', render: () => <QueuePushFrame /> },
];
