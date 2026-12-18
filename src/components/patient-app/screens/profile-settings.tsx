'use client';

/**
 * Module A2 — Profile & settings (part 2): language, accessibility,
 * appearance, meal & sleep times, devices, data export, delete account,
 * about. Settings apply instantly through setPrefs in the prototype.
 */

import React, { useEffect, useState } from 'react';
import {
  BedDouble, Bold, CalendarCheck, CalendarPlus, Check, Phone, Coffee, Contrast, Download, FileArchive, FileText, FolderHeart, HeartPulse, Laptop, MonitorSmartphone,
  Moon, Pill, RefreshCw, Rocket, ScrollText, ShieldCheck, Smartphone, Sparkles, Star, Sun, SunMoon, Sunrise, Tablet, Trash2, UserRound,
  Utensils, Volume2, Wind, type LucideIcon,
} from 'lucide-react';
import type { RouteMap, ScreenSpec } from '../core/registry';
import { usePatientApp, type PaPrefs } from '../core/PatientAppContext';
import { useRouter } from '../core/router';
import { suggestTimes, time12 } from '../core/format';
import type { MealTimes } from '../core/format';
import { TODAY } from '@/lib/seed';
import {
  Banner, Button, Card, Dialog, Field, Hero, IconTile, ListGroup, ListRow, Pill as PillTag, Screen, Segmented, Sheet, TextInput, Toggle, TINT, cx,
} from '../core/ui';
import { LanguagePicker, AppMark } from './onboarding';
import { Bullets, GroupLabel, StateArt, StateText, useLive, useLocalPrefs } from './onboarding-shared';

/* ------------------------------------------------------------------ */
/* Language                                                            */
/* ------------------------------------------------------------------ */

function LanguageSettingsView() {
  const router = useRouter();
  const [p, set] = useLocalPrefs();
  return (
    <Screen back title="Language">
      <p className="mb-5 text-[15px] leading-relaxed text-[var(--pa-text-2)]">Changes right away. Look at the tab bar after you choose.</p>
      <LanguagePicker
        value={p.lang}
        onChange={(l) => {
          set({ lang: l });
          router.haptic('light');
        }}
      />
      <Banner tone="sky" className="mt-5">
        Doctors’ notes and reports stay in the language they were written in. Ask the clinic if you need help reading them.
      </Banner>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Accessibility                                                       */
/* ------------------------------------------------------------------ */

const SIZE_SCALE: Record<PaPrefs['textSize'], number> = { default: 1, large: 1.12, xl: 1.24 };

function TextPreview({ size, bold, hc }: { size: PaPrefs['textSize']; bold: boolean; hc: boolean }) {
  // In the prototype the whole screen already zooms with the setting.
  const k = useLive() ? 1 : SIZE_SCALE[size];
  return (
    <Card className={cx('overflow-hidden', hc && 'border-2 border-[var(--pa-text)]')} aria-label="Preview">
      <p className="text-[12px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]">Preview</p>
      <div className="mt-2 flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--pa-tint-mint)] text-[var(--pa-ink-mint)]" aria-hidden="true">
          <CalendarCheck className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className={cx('leading-snug', bold ? 'font-extrabold' : 'font-bold', hc ? 'text-[var(--pa-text)]' : '')} style={{ fontSize: 17 * k }}>
            Dr. Ananya Rao
          </p>
          <p className={cx('leading-snug', bold ? 'font-semibold' : '', hc ? 'text-[var(--pa-text)]' : 'text-[var(--pa-text-2)]')} style={{ fontSize: 15 * k }}>
            Tomorrow at 10:30 AM · Room 101
          </p>
          <p className={cx('mt-1 leading-snug', bold ? 'font-semibold' : '', hc ? 'text-[var(--pa-text)]' : 'text-[var(--pa-text-3)]')} style={{ fontSize: 13 * k }}>
            Take one tablet after food, twice a day.
          </p>
        </div>
      </div>
    </Card>
  );
}

function AccessibilityView({ initial }: { initial?: Partial<PaPrefs> }) {
  const [p, set] = useLocalPrefs(initial);
  return (
    <Screen back title="Text size and accessibility">
      <TextPreview size={p.textSize} bold={p.boldText} hc={p.highContrast} />
      <GroupLabel>Text size</GroupLabel>
      <Segmented<PaPrefs['textSize']>
        label="Text size"
        value={p.textSize}
        onChange={(v) => set({ textSize: v })}
        options={[
          { value: 'default', label: 'Default' },
          { value: 'large', label: 'Large' },
          { value: 'xl', label: 'Extra large' },
        ]}
        className="[&>button]:h-12"
      />
      <p className="mt-2 px-1 text-[13px] text-[var(--pa-text-3)]">The whole app grows with it. Your phone’s own text size is also respected.</p>

      <GroupLabel>Simple mode</GroupLabel>
      <ListGroup>
        <Toggle icon={Sparkles} tint="mint" label="Simple mode" description="A calmer Home with four big buttons: next visit, book, medicines and call the clinic." checked={p.simpleMode} onChange={(v) => set({ simpleMode: v })} />
      </ListGroup>
      {p.simpleMode && (
        <div className="mt-3 grid grid-cols-2 gap-2" aria-hidden="true">
          {[
            [CalendarCheck, 'Next visit', 'mint'],
            [CalendarPlus, 'Book', 'sky'],
            [Pill, 'Medicines', 'lilac'],
            [Phone, 'Call clinic', 'peach'],
          ].map(([Icon, label, tint]) => {
            const I = Icon as LucideIcon;
            const t = tint as 'mint';
            return (
              <div key={label as string} className={cx('flex h-20 flex-col items-center justify-center gap-1 rounded-[20px] text-[15px] font-bold', TINT[t].bg, TINT[t].fg)}>
                <I className="h-6 w-6" />
                {label as string}
              </div>
            );
          })}
        </div>
      )}

      <GroupLabel>Seeing and reading</GroupLabel>
      <ListGroup>
        <Toggle icon={Contrast} tint="neutral" label="High contrast" description="Darker text and stronger borders" checked={p.highContrast} onChange={(v) => set({ highContrast: v })} />
        <Toggle icon={Bold} tint="neutral" label="Bold text" checked={p.boldText} onChange={(v) => set({ boldText: v })} />
        <Toggle icon={Wind} tint="neutral" label="Reduce motion" description="Fewer animations and no sliding screens" checked={p.reduceMotion} onChange={(v) => set({ reduceMotion: v })} />
        <Toggle icon={Volume2} tint="neutral" label="Screen reader hints" description="Extra spoken descriptions for VoiceOver and TalkBack" checked={p.screenReaderHints} onChange={(v) => set({ screenReaderHints: v })} />
      </ListGroup>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Appearance                                                          */
/* ------------------------------------------------------------------ */

/** Tiny phone illustration (illustration colours are fixed on purpose). */
function MiniPhone({ dark, split }: { dark?: boolean; split?: boolean }) {
  const pal = (d: boolean) => (d ? { bg: '#0a1513', card: '#111f1d', line: '#31504a', acc: '#35c2ad', ocean: '#0f2c38' } : { bg: '#f3f7f6', card: '#ffffff', line: '#c5d4d0', acc: '#0d7f71', ocean: '#15394a' });
  const body = (d: boolean) => {
    const c = pal(d);
    return (
      <div className="flex h-full flex-col gap-1.5 p-2" style={{ background: c.bg }}>
        <div className="h-8 rounded-lg" style={{ background: c.ocean }} />
        <div className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-5 flex-1 rounded-md" style={{ background: c.card, border: `1px solid ${c.line}` }} />
          ))}
        </div>
        <div className="h-4 rounded-md" style={{ background: c.card, border: `1px solid ${c.line}` }} />
        <div className="h-4 rounded-md" style={{ background: c.card, border: `1px solid ${c.line}` }} />
        <div className="mt-auto h-3 w-1/2 self-center rounded-full" style={{ background: c.acc }} />
      </div>
    );
  };
  return (
    <div className="relative mx-auto h-[118px] w-[66px] overflow-hidden rounded-[14px] border-[3px] border-[#1d2b29]" aria-hidden="true">
      {split ? (
        <div className="absolute inset-0 grid grid-cols-2">
          <div className="overflow-hidden">
            <div className="h-full w-[60px]">{body(false)}</div>
          </div>
          <div className="overflow-hidden">
            <div className="-ml-[30px] h-full w-[60px]">{body(true)}</div>
          </div>
        </div>
      ) : (
        body(Boolean(dark))
      )}
    </div>
  );
}

function AppearanceView() {
  const [p, set] = useLocalPrefs();
  const opts: { value: PaPrefs['theme']; label: string; icon: LucideIcon }[] = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'Automatic', icon: SunMoon },
  ];
  return (
    <Screen back title="Appearance">
      <p className="mb-5 text-[15px] leading-relaxed text-[var(--pa-text-2)]">Dark mode is easier on the eyes at night. Automatic follows your phone.</p>
      <div role="radiogroup" aria-label="Appearance" className="grid grid-cols-3 gap-2.5">
        {opts.map((o) => {
          const on = p.theme === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => set({ theme: o.value })}
              className={cx('rounded-[20px] border-2 px-2 pb-3 pt-4 transition', on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary-soft)]' : 'border-[var(--pa-border)] bg-[var(--pa-surface)]')}
            >
              <MiniPhone dark={o.value === 'dark'} split={o.value === 'system'} />
              <span className="mt-3 flex items-center justify-center gap-1.5 text-[15px] font-semibold">
                {o.label}
              </span>
              <span className={cx('mx-auto mt-2 flex h-6 w-6 items-center justify-center rounded-full border-2', on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary)]' : 'border-[var(--pa-border-strong)]')} aria-hidden="true">
                {on && <Check className="h-3.5 w-3.5 text-[var(--pa-on-primary)]" strokeWidth={3.5} />}
              </span>
            </button>
          );
        })}
      </div>
      <Card tone="neutral" className="mt-5 text-[14px] leading-relaxed text-[var(--pa-text-2)]">
        Need stronger contrast or bigger text? Go to <strong className="text-[var(--pa-text)]">Text size and accessibility</strong>.
      </Card>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Meal & sleep times                                                  */
/* ------------------------------------------------------------------ */

const MEALS: { key: keyof MealTimes; label: string; icon: LucideIcon; tint: 'lemon' | 'peach' | 'mint' | 'sky' | 'lilac' }[] = [
  { key: 'wake', label: 'Wake up', icon: Sunrise, tint: 'lemon' },
  { key: 'breakfast', label: 'Breakfast', icon: Coffee, tint: 'peach' },
  { key: 'lunch', label: 'Lunch', icon: Utensils, tint: 'mint' },
  { key: 'dinner', label: 'Dinner', icon: Utensils, tint: 'sky' },
  { key: 'sleep', label: 'Bedtime', icon: BedDouble, tint: 'lilac' },
];

function MealTimesView() {
  const router = useRouter();
  const live = useLive();
  const { prefs, setPrefs } = usePatientApp();
  const [meals, setMeals] = useState<MealTimes>(prefs.meals);
  const dirty = (Object.keys(meals) as (keyof MealTimes)[]).some((k) => meals[k] !== prefs.meals[k]);
  const sample = suggestTimes({ frequency: 'BD', timing: 'After food' }, meals);
  const save = () => {
    if (live) setPrefs({ meals });
    router.haptic('success');
    router.toast('Saved. New reminders will use these times.', 'success');
    if (live) router.back();
  };
  return (
    <Screen back title="Meal and sleep times" footer={<Button full onClick={save} disabled={!dirty}>{dirty ? 'Save times' : 'Saved'}</Button>}>
      <p className="mb-5 text-[15px] leading-relaxed text-[var(--pa-text-2)]">We use your day to suggest medicine reminder times, like “after breakfast”.</p>
      <ListGroup>
        {MEALS.map((mm) => (
          <label key={mm.key} className="flex min-h-[64px] items-center gap-3 px-4 py-2.5">
            <IconTile icon={mm.icon} tint={mm.tint} size={40} />
            <span className="flex-1 text-[16px] font-semibold">{mm.label}</span>
            <input
              type="time"
              value={meals[mm.key]}
              onChange={(e) => setMeals({ ...meals, [mm.key]: e.target.value })}
              aria-label={`${mm.label} time`}
              className="h-11 w-[124px] rounded-xl border border-[var(--pa-border-strong)] bg-[var(--pa-surface)] px-3 text-right text-[16px] font-semibold tabular-nums text-[var(--pa-text)] outline-none focus:border-[var(--pa-primary)]"
            />
          </label>
        ))}
      </ListGroup>
      <Card tone="mint" className="mt-5">
        <p className="text-[13px] font-bold uppercase tracking-wide text-[var(--pa-ink-mint)]">Example</p>
        <p className="mt-1 text-[15px] leading-snug text-[var(--pa-text)]">
          “Twice a day after food” would remind you at <strong>{time12(sample[0])}</strong> and <strong>{time12(sample[1])}</strong>.
        </p>
      </Card>
      <p className="mt-4 text-[13px] text-[var(--pa-text-3)]">Reminders you’ve already set keep their times. You can change each one in Medicines.</p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Active sessions                                                     */
/* ------------------------------------------------------------------ */

interface Device {
  id: string;
  name: string;
  detail: string;
  where: string;
  when: string;
  icon: LucideIcon;
  current?: boolean;
}
const DEVICES: Device[] = [
  { id: 'd1', name: 'iPhone 15', detail: 'iOS 18 · CareDesk 1.0.0', where: 'Bengaluru', when: 'Active now', icon: Smartphone, current: true },
  { id: 'd2', name: 'Pixel 7', detail: 'Android 15 · CareDesk 1.0.0', where: 'Mysuru', when: 'Last used 2 days ago', icon: Smartphone },
  { id: 'd3', name: 'iPad (9th gen)', detail: 'iPadOS 17 · CareDesk 0.9.4', where: 'Bengaluru', when: 'Last used 3 weeks ago', icon: Tablet },
];

function SessionsView({ confirmOpen = false }: { confirmOpen?: boolean }) {
  const router = useRouter();
  const [devices, setDevices] = useState(DEVICES);
  const [confirm, setConfirm] = useState(confirmOpen);
  const others = devices.filter((d) => !d.current);
  const signOutOne = (id: string) => {
    setDevices((ds) => ds.filter((d) => d.id !== id));
    router.toast('Signed out of that device', 'success');
  };
  return (
    <Screen
      back
      title="Devices signed in"
      footer={others.length ? <Button full variant="danger" onClick={() => setConfirm(true)}>Sign out of all other devices</Button> : undefined}
      overlay={
        <Dialog
          open={confirm}
          onClose={() => setConfirm(false)}
          icon={MonitorSmartphone}
          tone="warn"
          title={`Sign out of ${others.length} other device${others.length === 1 ? '' : 's'}?`}
          body="They’ll need a code sent to your number to sign in again. This phone stays signed in."
          actions={
            <>
              <Button
                full
                variant="danger"
                onClick={() => {
                  setDevices((ds) => ds.filter((d) => d.current));
                  setConfirm(false);
                  router.haptic('success');
                  router.toast('Other devices signed out', 'success');
                }}
              >
                Sign them out
              </Button>
              <Button full variant="ghost" onClick={() => setConfirm(false)}>
                Cancel
              </Button>
            </>
          }
        />
      }
    >
      <p className="mb-4 text-[15px] leading-relaxed text-[var(--pa-text-2)]">If you don’t recognise a device, sign it out and check your phone number is still yours.</p>
      <div className="space-y-3">
        {devices.map((d) => (
          <Card key={d.id} className={cx(d.current && 'border-[var(--pa-primary)]')}>
            <div className="flex items-start gap-3">
              <IconTile icon={d.icon} tint={d.current ? 'mint' : 'neutral'} size={44} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-[16px] font-bold">{d.name}</p>
                  {d.current && <PillTag tone="success" icon={Check}>This phone</PillTag>}
                </div>
                <p className="text-[14px] text-[var(--pa-text-2)]">{d.detail}</p>
                <p className="mt-0.5 text-[13px] text-[var(--pa-text-3)]">
                  {d.where} · {d.when}
                </p>
              </div>
            </div>
            {!d.current && (
              <Button size="sm" variant="outline" className="mt-3 w-full" onClick={() => signOutOne(d.id)}>
                Sign out
              </Button>
            )}
          </Card>
        ))}
      </div>
      {!others.length && (
        <p className="mt-5 flex items-center justify-center gap-2 text-[14px] text-[var(--pa-text-2)]">
          <ShieldCheck className="h-4 w-4 text-[var(--pa-success)]" aria-hidden="true" /> Only this phone is signed in.
        </p>
      )}
      <p className="mt-5 flex items-start gap-2 text-[13px] text-[var(--pa-text-3)]">
        <Laptop className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        The clinic’s own computers never appear here. Staff use separate accounts.
      </p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Data export                                                         */
/* ------------------------------------------------------------------ */

type ExportStage = 'intro' | 'preparing' | 'ready';

function DataExportView({ stage: initialStage = 'intro', progress: initialProgress = 0 }: { stage?: ExportStage; progress?: number }) {
  const router = useRouter();
  const { me, exportData, visitsFor, uploads, healthLogs, reports, offline } = usePatientApp();
  const [stage, setStage] = useState<ExportStage>(initialStage);
  const [progress, setProgress] = useState(initialProgress);
  const info = exportData();
  const visits = visitsFor(me.id).length;
  const myUploads = uploads.filter((u) => u.patientId === me.id).length;
  const myLogs = healthLogs.filter((h) => h.patientId === me.id).length;
  const myReports = reports.filter((r) => r.patientId === me.id).length;
  const sizeMb = (info.sizeKb / 1024).toFixed(1);

  useEffect(() => {
    if (stage !== 'preparing' || router.mode !== 'live') return;
    const h = window.setInterval(() => {
      setProgress((p) => {
        const n = Math.min(100, p + 9);
        if (n >= 100) {
          window.setTimeout(() => {
            setStage('ready');
            router.haptic('success');
          }, 250);
        }
        return n;
      });
    }, 220);
    return () => window.clearInterval(h);
  }, [router, stage]);

  if (stage === 'ready') {
    return (
      <Screen back title="Download my data" footer={<Button full icon={Download} onClick={() => router.toast('Saved to Files › Downloads', 'success')}>Download ZIP · {sizeMb} MB</Button>}>
        <Hero icon={FileArchive} tint="success" title="Your file is ready" body="It has everything we hold about you in the app, as PDFs and a spreadsheet." />
        <Card className="mt-8 flex items-center gap-3">
          <IconTile icon={FileArchive} tint="primary" size={48} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-bold">caredesk-{me.fullName.split(' ')[0].toLowerCase()}-{TODAY}.zip</p>
            <p className="text-[13px] text-[var(--pa-text-2)]">
              {info.files} files · {sizeMb} MB
            </p>
          </div>
        </Card>
        <Banner tone="warn" className="mt-4" title="The link works for 24 hours">
          The file isn’t locked once it’s on your phone. Keep it somewhere private.
        </Banner>
      </Screen>
    );
  }

  if (stage === 'preparing') {
    return (
      <Screen back title="Download my data">
        <StateArt icon={FileArchive} tint="sky" className="mt-6" />
        <StateText className="mt-3" title="Preparing your file…" body="This takes a moment. You can leave this screen; we’ll send a notification when it’s ready." />
        <div className="mt-8" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="Preparing your file">
          <div className="h-3 overflow-hidden rounded-full bg-[var(--pa-surface-2)]">
            <div className="h-full rounded-full bg-[var(--pa-primary)] transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-2 text-center text-[14px] font-semibold tabular-nums text-[var(--pa-text-2)]">{progress}%</p>
        </div>
      </Screen>
    );
  }

  const items: [LucideIcon, string, string][] = [
    [UserRound, 'Profile and consents', 'Your details and every consent with its date'],
    [FileText, 'Visit summaries and prescriptions', `${visits} visit${visits === 1 ? '' : 's'}`],
    [FolderHeart, 'Reports from the clinic', `${myReports} report${myReports === 1 ? '' : 's'}`],
    [ScrollText, 'Your uploads', `${myUploads} document${myUploads === 1 ? '' : 's'}`],
    [HeartPulse, 'Health log and medicine log', `${myLogs} reading${myLogs === 1 ? '' : 's'} and your dose history`],
  ];
  return (
    <Screen
      back
      title="Download my data"
      footer={
        <Button
          full
          disabled={offline}
          onClick={() => {
            setProgress(0);
            setStage('preparing');
          }}
        >
          Prepare my file
        </Button>
      }
    >
      <p className="mb-5 text-[15px] leading-relaxed text-[var(--pa-text-2)]">Get a copy of your information as one ZIP file. It’s yours to keep or share with another doctor.</p>
      <ListGroup label="What’s included">
        {items.map(([icon, title, sub]) => (
          <ListRow key={title} icon={icon} tint="primary" title={title} subtitle={sub} chevron={false} />
        ))}
      </ListGroup>
      <p className="mt-4 text-[13px] text-[var(--pa-text-3)]">
        About {sizeMb} MB. Family members’ records aren’t included; download them from their profile.
      </p>
      {offline && (
        <Banner tone="warn" className="mt-4">
          Connect to the internet to prepare your file.
        </Banner>
      )}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Delete account                                                      */
/* ------------------------------------------------------------------ */

function DeleteAccountView({ step: initialStep = 1, typed = '' }: { step?: 1 | 2; typed?: string }) {
  const router = useRouter();
  const live = useLive();
  const { deleteAccount, clinic } = usePatientApp();
  const [step, setStep] = useState(initialStep);
  const [text, setText] = useState(typed);
  const ok = text.trim().toUpperCase() === 'DELETE';

  if (step === 2) {
    return (
      <Screen
        back={() => setStep(1)}
        title="Delete account"
        footer={
          <Button
            full
            variant="danger"
            icon={Trash2}
            disabled={!ok}
            onClick={() => {
              if (!live) return;
              deleteAccount();
              router.reset('welcome');
              router.toast('Your account was deleted', 'success');
            }}
          >
            Delete my account
          </Button>
        }
      >
        <StateArt icon={Trash2} tint="danger" small className="mt-2" />
        <StateText className="mt-2" title="Are you sure?" body="This can’t be undone. You’ll be signed out on every device." />
        <Field label="Type DELETE to confirm" htmlFor="del-confirm" className="mt-8">
          <TextInput id="del-confirm" value={text} onChange={(e) => setText(e.target.value)} autoCapitalize="characters" autoComplete="off" placeholder="DELETE" className="text-center text-[20px] font-bold tracking-[0.2em]" />
        </Field>
      </Screen>
    );
  }

  return (
    <Screen
      back
      title="Delete account"
      footer={
        <div className="space-y-2">
          <Button full variant="danger" onClick={() => setStep(2)}>
            Continue
          </Button>
          <Button full variant="ghost" onClick={() => router.back()}>
            Keep my account
          </Button>
        </div>
      }
    >
      <h1 className="text-[24px] font-bold leading-tight">Before you delete your account</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-[var(--pa-text-2)]">Here’s exactly what happens.</p>

      <Card className="mt-5">
        <h2 className="mb-3 flex items-center gap-2 text-[16px] font-bold text-[var(--pa-danger)]">
          <Trash2 className="h-5 w-5" aria-hidden="true" /> Deleted from CareDesk
        </h2>
        <Bullets icon={Trash2} tint="danger" items={['Your app account and sign-in', 'Documents you uploaded and your health log', 'Medicine reminders and your dose history', 'Family links and anything shared by link']} />
      </Card>
      <Card className="mt-3">
        <h2 className="mb-3 flex items-center gap-2 text-[16px] font-bold">
          <ShieldCheck className="h-5 w-5 text-[var(--pa-primary)]" aria-hidden="true" /> Kept by {clinic.name}
        </h2>
        <p className="text-[15px] leading-relaxed text-[var(--pa-text-2)]">
          Your medical records: visits, prescriptions, reports and bills. Clinics must keep these for the time the law requires. You can still ask the front desk for copies.
        </p>
      </Card>
      <Card tone="sky" className="mt-3">
        <p className="text-[15px] font-bold">Just need a break?</p>
        <p className="mt-1 text-[14px] leading-snug text-[var(--pa-text-2)]">You can turn off notifications or log out instead. Or keep a copy of your data first.</p>
        <Button size="sm" variant="white" icon={Download} className="mt-3" onClick={() => router.push('data-export')}>
          Download my data first
        </Button>
      </Card>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* About                                                               */
/* ------------------------------------------------------------------ */

const LICENCES = ['React — MIT', 'Next.js — MIT', 'Tailwind CSS — MIT', 'Lucide icons — ISC', 'date helpers — MIT'];

function AboutView({ licences = false }: { licences?: boolean }) {
  const router = useRouter();
  const live = useLive();
  const { clinic, restartOnboarding, resetApp } = usePatientApp();
  const [sheet, setSheet] = useState(licences);
  const [reset, setReset] = useState(false);
  return (
    <Screen
      back
      title="About"
      overlay={
        <>
          <Sheet open={sheet} onClose={() => setSheet(false)} title="Open-source licences">
            <p className="mb-3 text-[14px] text-[var(--pa-text-2)]">CareDesk is built with these open-source projects. Thank you to their authors.</p>
            <ListGroup>
              {LICENCES.map((l) => (
                <ListRow key={l} title={l.split(' — ')[0]} subtitle={`${l.split(' — ')[1]} licence`} chevron={false} />
              ))}
            </ListGroup>
          </Sheet>
          <Dialog
            open={reset}
            onClose={() => setReset(false)}
            icon={RefreshCw}
            title="Reset the demo?"
            body="Reminders, uploads, settings and family links on this phone go back to the sample data."
            actions={
              <>
                <Button
                  full
                  onClick={() => {
                    setReset(false);
                    if (!live) return;
                    resetApp();
                    router.reset('home');
                    router.toast('Demo data reset', 'success');
                  }}
                >
                  Reset
                </Button>
                <Button full variant="ghost" onClick={() => setReset(false)}>
                  Cancel
                </Button>
              </>
            }
          />
        </>
      }
    >
      <div className="flex flex-col items-center pb-2 pt-4 text-center">
        <AppMark size={80} />
        <h1 className="mt-4 text-[24px] font-bold">CareDesk Patient</h1>
        <p className="text-[15px] text-[var(--pa-text-2)]">Version 1.0.0 (42)</p>
        <p className="mt-1 text-[14px] text-[var(--pa-text-3)]">For {clinic.name}, Bengaluru</p>
      </div>
      <Banner tone="lemon" icon={Sparkles} className="mt-5" title="Demo data: synthetic">
        Every name, number and record in this app is made up. No real patient information is used.
      </Banner>
      <ListGroup className="mt-5">
        <ListRow icon={ScrollText} tint="neutral" title="Terms of use" onPress={() => router.toast('Opens the terms in your browser')} />
        <ListRow icon={ShieldCheck} tint="neutral" title="Privacy policy" onPress={() => router.toast('Opens the privacy policy in your browser')} />
        <ListRow icon={FileText} tint="neutral" title="Open-source licences" onPress={() => setSheet(true)} />
        <ListRow icon={Star} tint="lemon" title="Rate the app" onPress={() => router.push('app-feedback')} />
      </ListGroup>
      <GroupLabel>Demo controls</GroupLabel>
      <ListGroup>
        <ListRow
          icon={Rocket}
          tint="mint"
          title="Replay onboarding"
          subtitle="See sign-up from the first screen"
          onPress={() => {
            if (!live) return;
            restartOnboarding();
            router.reset('splash');
          }}
        />
        <ListRow icon={RefreshCw} tint="sky" title="Reset demo data" subtitle="Settings and phone-only data" onPress={() => setReset(true)} />
      </ListGroup>
      <p className="mt-6 text-center text-[12px] leading-relaxed text-[var(--pa-text-3)]">
        Made for calm, simple care.
        <br />© 2026 CareDesk
      </p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Routes & gallery                                                    */
/* ------------------------------------------------------------------ */

export const profileSettingsRoutes: RouteMap = {
  'language-settings': () => <LanguageSettingsView />,
  accessibility: () => <AccessibilityView />,
  appearance: () => <AppearanceView />,
  'meal-times': () => <MealTimesView />,
  sessions: () => <SessionsView />,
  'data-export': () => <DataExportView />,
  'delete-account': () => <DeleteAccountView />,
  about: () => <AboutView />,
};

const m = 'profile' as const;
export const profileSettingsScreens: ScreenSpec[] = [
  { id: 'profile-language', module: m, name: 'Language', note: 'Switches instantly; reports stay in the language they were written in.', route: 'language-settings', render: () => <LanguageSettingsView /> },
  { id: 'profile-a11y', module: m, name: 'Text size and accessibility', note: 'Live preview, three text sizes, Simple mode and the usual accessibility switches.', route: 'accessibility', render: () => <AccessibilityView />, hero: true },
  { id: 'profile-a11y-simple', module: m, name: 'Accessibility · extra large + simple', note: 'Extra large text with Simple mode on, previewing the four big Home buttons.', route: 'accessibility', render: () => <AccessibilityView initial={{ textSize: 'xl', simpleMode: true, boldText: true }} /> },
  { id: 'profile-appearance', module: m, name: 'Appearance', note: 'Light, dark or automatic, with a small picture of each.', route: 'appearance', render: () => <AppearanceView /> },
  { id: 'profile-meals', module: m, name: 'Meal and sleep times', note: 'Your day drives reminder suggestions; the example updates as you edit.', route: 'meal-times', render: () => <MealTimesView /> },
  { id: 'profile-sessions', module: m, name: 'Devices signed in', note: 'This phone is marked; others can be signed out one by one or all at once.', route: 'sessions', render: () => <SessionsView /> },
  { id: 'profile-sessions-confirm', module: m, name: 'Devices · sign out others', note: 'Confirmation explains the other devices will need a code to come back.', route: 'sessions', render: () => <SessionsView confirmOpen /> },
  { id: 'profile-export', module: m, name: 'Download my data', note: 'Lists what’s included, with real counts from your account.', route: 'data-export', render: () => <DataExportView /> },
  { id: 'profile-export-preparing', module: m, name: 'Data export · preparing', note: 'Progress bar; you can leave and get a notification.', route: 'data-export', render: () => <DataExportView stage="preparing" progress={62} /> },
  { id: 'profile-export-ready', module: m, name: 'Data export · ready', note: 'One ZIP to download; the link works for 24 hours.', route: 'data-export', render: () => <DataExportView stage="ready" /> },
  { id: 'profile-delete', module: m, name: 'Delete account', note: 'Clear about what’s deleted and what the clinic must keep, with gentler options first.', route: 'delete-account', render: () => <DeleteAccountView /> },
  { id: 'profile-delete-confirm', module: m, name: 'Delete account · confirm', note: 'Typing DELETE makes the final step deliberate.', route: 'delete-account', render: () => <DeleteAccountView step={2} typed="DELETE" /> },
  { id: 'profile-about', module: m, name: 'About', note: 'Version, legal links, the synthetic-data notice and demo controls.', route: 'about', render: () => <AboutView /> },
];

