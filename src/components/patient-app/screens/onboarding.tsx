'use client';

/**
 * Module A1 — Onboarding & sign-in.
 * Splash → welcome → language → phone → OTP → (link record) → profile 1–2 →
 * consent → permissions → app lock → done. Plus the lock screen and the
 * under-18 stop.
 */

import React, { useEffect, useState } from 'react';
import {
  Bell, CalendarCheck, CalendarPlus, Camera, Check, CircleAlert, ClipboardList, FileHeart, FolderLock, KeyRound, Languages,
  Lock, MessageSquareText, PhoneCall, Pill, Plus, ScanFace, ShieldCheck, Smartphone, Sparkles, Timer, Users, Mail, BellRing,
  type LucideIcon,
} from 'lucide-react';
import type { RouteMap, ScreenSpec } from '../core/registry';
import { usePatientApp } from '../core/PatientAppContext';
import { useParams, useRouter } from '../core/router';
import { LANGS, type Lang } from '../core/i18n';
import { doctorPhoto, firstName } from '../core/format';
import { TODAY } from '@/lib/seed';
import { diffDaysISO } from '@/lib/dates';
import type { ConsentType } from '@/types/clinic';
import {
  Avatar, Banner, Button, Card, Checkbox, ChoiceList, Chip, Field, LinkButton, ListGroup, OtpInput, PhoneInput, Pill as PillTag,
  Screen, Segmented, Stepper, TextInput, Toggle, TINT, cx, type Tint,
} from '../core/ui';
import {
  Bullets, DEMO_NEW, DEMO_RETURNING, DemoNote, PinDots, PinPad, StateArt, StateText, StepTitle, TagEditor, fmtPhone, mmss,
  resetOnboarding, setOnboarding, useLive, useOnboarding, type OnboardingDraft,
} from './onboarding-shared';

/* ------------------------------------------------------------------ */
/* Brand mark                                                          */
/* ------------------------------------------------------------------ */

export function AppMark({ size = 72 }: { size?: number }) {
  return (
    <span
      className="relative flex items-center justify-center rounded-[30%] bg-[var(--pa-primary)] shadow-[var(--pa-shadow-lg)]"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <span className="absolute inset-[18%] rounded-[30%] bg-white/15" />
      <Plus className="relative text-[var(--pa-on-primary)]" style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={3} />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Splash                                                              */
/* ------------------------------------------------------------------ */

function SplashView() {
  const router = useRouter();
  const { clinic, session } = usePatientApp();
  useEffect(() => {
    if (router.mode !== 'live') return;
    const h = window.setTimeout(() => {
      if (session.signedIn && session.onboarded) router.reset(session.locked ? 'lock' : 'home');
      else router.replace('welcome');
    }, 1500);
    return () => window.clearTimeout(h);
  }, [router, session]);
  return (
    <Screen bg="ocean" statusTone="light" hideOffline label="CareDesk is starting">
      <div className="flex h-full flex-col items-center justify-center pb-10 text-[var(--pa-on-ocean)]">
        <div className="pa-anim-pop">
          <AppMark size={96} />
        </div>
        <p className="mt-6 text-[32px] font-bold tracking-tight">CareDesk</p>
        <p className="mt-1 text-[15px] opacity-80">Your clinic, in your pocket</p>
        <div className="mt-10 flex gap-1.5" role="status" aria-label="Loading">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-2 w-2 animate-pulse rounded-full bg-[var(--pa-on-ocean)]/70" style={{ animationDelay: `${i * 160}ms` }} />
          ))}
        </div>
      </div>
      <p className="absolute inset-x-0 bottom-10 text-center text-[13px] text-[var(--pa-on-ocean)]/70">
        {clinic.name} · Bengaluru
      </p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Welcome carousel                                                    */
/* ------------------------------------------------------------------ */

function SlideBook() {
  const { doctorById } = usePatientApp();
  const d = doctorById('doc-1');
  return (
    <div className="relative mx-auto h-[250px] w-[290px]" aria-hidden="true">
      <span className="absolute left-4 top-2 h-[220px] w-[220px] rounded-full bg-[var(--pa-tint-mint)]" />
      <span className="absolute bottom-0 right-0 h-24 w-24 rounded-full bg-[var(--pa-tint-lemon)]" />
      <div className="absolute left-6 top-8 w-[240px] rounded-[22px] border border-[var(--pa-border)] bg-[var(--pa-surface)] p-4 shadow-[var(--pa-shadow-lg)]">
        <div className="flex items-center gap-3">
          <Avatar name={d?.name ?? 'Dr. Ananya Rao'} src={doctorPhoto(d)} size={44} />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold">{d?.name ?? 'Dr. Ananya Rao'}</p>
            <p className="text-[12px] text-[var(--pa-text-2)]">{d?.specialty ?? 'General physician'}</p>
          </div>
        </div>
        <p className="mt-4 text-[12px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]">Tomorrow</p>
        <div className="mt-2 flex gap-2">
          {['9:30', '10:00', '10:30'].map((t, i) => (
            <span key={t} className={cx('flex h-9 flex-1 items-center justify-center rounded-xl text-[13px] font-bold', i === 1 ? 'bg-[var(--pa-primary)] text-[var(--pa-on-primary)]' : 'border border-[var(--pa-border-strong)] text-[var(--pa-text)]')}>
              {t}
            </span>
          ))}
        </div>
      </div>
      <span className="absolute bottom-6 right-6 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--pa-success-bg)] text-[var(--pa-success)] shadow-[var(--pa-shadow)]">
        <Check className="h-7 w-7" strokeWidth={3} />
      </span>
    </div>
  );
}

function SlideQueue() {
  return (
    <div className="relative mx-auto h-[250px] w-[290px]" aria-hidden="true">
      <span className="absolute right-2 top-0 h-[220px] w-[220px] rounded-full bg-[var(--pa-tint-sky)]" />
      <span className="absolute bottom-2 left-0 h-20 w-20 rounded-full bg-[var(--pa-tint-peach)]" />
      <div className="absolute left-5 top-8 w-[250px] rounded-[24px] bg-[var(--pa-ocean)] p-5 text-[var(--pa-on-ocean)] shadow-[var(--pa-shadow-lg)]">
        <p className="text-[12px] font-semibold uppercase tracking-wide opacity-75">Your token</p>
        <p className="mt-1 text-[40px] font-bold leading-none tracking-tight">CD-118</p>
        <p className="mt-3 text-[15px] font-semibold">2 patients ahead of you</p>
        <p className="text-[13px] opacity-75">About 18 minutes</p>
        <div className="mt-3 h-2 rounded-full bg-white/15">
          <div className="h-2 w-2/3 rounded-full bg-[var(--pa-primary)]" />
        </div>
      </div>
      <span className="absolute bottom-4 right-8 flex h-12 items-center gap-1.5 rounded-full bg-[var(--pa-surface)] px-4 text-[13px] font-bold text-[var(--pa-text)] shadow-[var(--pa-shadow)]">
        <Timer className="h-4 w-4 text-[var(--pa-primary)]" /> Wait from anywhere
      </span>
    </div>
  );
}

function SlideRecords() {
  const rows: [LucideIcon, string, string, Tint][] = [
    [FileHeart, 'Blood test report', 'New', 'mint'],
    [Pill, 'Prescription', '2 medicines', 'lilac'],
    [ClipboardList, 'Visit summary', 'Dr. Rao', 'sky'],
  ];
  return (
    <div className="relative mx-auto h-[250px] w-[290px]" aria-hidden="true">
      <span className="absolute left-8 top-4 h-[210px] w-[210px] rounded-full bg-[var(--pa-tint-lilac)]" />
      <div className="absolute left-4 top-6 w-[256px] space-y-2.5">
        {rows.map(([Icon, title, meta, tint], i) => (
          <div key={title} className="flex items-center gap-3 rounded-[18px] border border-[var(--pa-border)] bg-[var(--pa-surface)] p-3 shadow-[var(--pa-shadow)]" style={{ marginLeft: i * 10 }}>
            <span className={cx('flex h-10 w-10 items-center justify-center rounded-xl', TINT[tint].bg, TINT[tint].fg)}>
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-bold">{title}</span>
              <span className="block text-[12px] text-[var(--pa-text-2)]">{meta}</span>
            </span>
          </div>
        ))}
      </div>
      <span className="absolute bottom-3 right-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--pa-ocean)] text-[var(--pa-on-ocean)] shadow-[var(--pa-shadow-lg)]">
        <FolderLock className="h-7 w-7" />
      </span>
    </div>
  );
}

const SLIDES = [
  { art: SlideBook, title: 'Book a visit in a minute', body: 'See who is free, pick a time that suits you, and get a confirmed token straight away.' },
  { art: SlideQueue, title: 'Skip the waiting room', body: 'Check in from your phone and follow the live queue. We’ll tell you when it’s your turn.' },
  { art: SlideRecords, title: 'Your records, kept safe', body: 'Prescriptions, reports and visit notes for your whole family, in one private place.' },
];

function WelcomeView({ initial = 0 }: { initial?: number }) {
  const router = useRouter();
  const [i, setI] = useState(initial);
  const slide = SLIDES[i];
  const Art = slide.art;
  const last = i === SLIDES.length - 1;
  return (
    <Screen
      hideOffline
      label="Welcome"
      actions={!last ? <LinkButton onClick={() => router.push('language')} className="px-3">Skip</LinkButton> : undefined}
      title=" "
      footer={
        <div className="space-y-2">
          <Button full onClick={() => (last ? router.push('language') : setI(i + 1))}>
            {last ? 'Get started' : 'Next'}
          </Button>
          <Button full variant="ghost" onClick={() => router.push('phone')}>
            I already have an account
          </Button>
        </div>
      }
    >
      <div key={i} className="pa-anim-fade flex flex-col items-center pt-6">
        <Art />
        <div className="mt-8 text-center">
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">{slide.title}</h1>
          <p className="mx-auto mt-3 max-w-[310px] text-[16px] leading-relaxed text-[var(--pa-text-2)]">{slide.body}</p>
        </div>
        <div className="mt-8 flex gap-2" role="tablist" aria-label="Welcome slides">
          {SLIDES.map((s, n) => (
            <button
              key={s.title}
              type="button"
              role="tab"
              aria-selected={n === i}
              aria-label={`Slide ${n + 1} of ${SLIDES.length}`}
              onClick={() => setI(n)}
              className="flex h-6 items-center"
            >
              <span className={cx('block h-2 rounded-full transition-all', n === i ? 'w-7 bg-[var(--pa-primary)]' : 'w-2 bg-[var(--pa-border-strong)]')} />
            </button>
          ))}
        </div>
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Language                                                            */
/* ------------------------------------------------------------------ */

const LANG_SAMPLE: Record<Lang, string> = { en: 'Book a visit', hi: 'अपॉइंटमेंट बुक करें', kn: 'ಭೇಟಿ ಬುಕ್ ಮಾಡಿ' };

export function LanguagePicker({ value, onChange }: { value: Lang; onChange: (l: Lang) => void }) {
  return (
    <div role="radiogroup" aria-label="App language" className="space-y-2.5">
      {LANGS.map((l) => {
        const on = l.code === value;
        return (
          <button
            key={l.code}
            type="button"
            role="radio"
            aria-checked={on}
            lang={l.code}
            onClick={() => onChange(l.code)}
            className={cx('flex min-h-[72px] w-full items-center gap-4 rounded-2xl border-2 p-4 text-left transition', on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary-soft)]' : 'border-[var(--pa-border)] bg-[var(--pa-surface)]')}
          >
            <span className={cx('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[20px] font-bold', on ? 'bg-[var(--pa-primary)] text-[var(--pa-on-primary)]' : 'bg-[var(--pa-surface-2)] text-[var(--pa-text)]')} aria-hidden="true">
              {l.native.slice(0, 1)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[18px] font-bold">{l.native}</span>
              <span className="block text-[14px] text-[var(--pa-text-2)]">{l.code === 'en' ? LANG_SAMPLE.en : `${l.label} · ${LANG_SAMPLE[l.code]}`}</span>
            </span>
            <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary)]' : 'border-[var(--pa-border-strong)]')} aria-hidden="true">
              {on && <Check className="h-3.5 w-3.5 text-[var(--pa-on-primary)]" strokeWidth={3.5} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function LanguageView() {
  const router = useRouter();
  const live = useLive();
  const { prefs, setPrefs } = usePatientApp();
  const [lang, setLang] = useState<Lang>(prefs.lang);
  return (
    <Screen back hideOffline label="Choose your language" footer={<Button full onClick={() => router.push('phone')}>Continue</Button>}>
      <StateArt icon={Languages} tint="sky" small className="mb-2" />
      <StateText title="Choose your language" body="You can change this any time in Profile › Language." className="mb-7" />
      <LanguagePicker
        value={lang}
        onChange={(l) => {
          setLang(l);
          if (live) setPrefs({ lang: l });
        }}
      />
      <p className="mt-5 text-center text-[13px] text-[var(--pa-text-3)]">Menus and main buttons change right away. More translations are on the way.</p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Phone                                                               */
/* ------------------------------------------------------------------ */

const validPhone = (d: string) => /^[6-9]\d{9}$/.test(d);

function PhoneView({ initial = '', showError = false }: { initial?: string; showError?: boolean }) {
  const router = useRouter();
  const live = useLive();
  const { offline } = usePatientApp();
  const [phone, setPhone] = useState(initial);
  const [touched, setTouched] = useState(showError);
  const [sending, setSending] = useState(false);
  const ok = validPhone(phone);
  const error = touched && !ok ? (phone.length < 10 ? 'Enter all 10 digits of your mobile number.' : 'Indian mobile numbers start with 6, 7, 8 or 9.') : undefined;
  const send = () => {
    setTouched(true);
    if (!ok) return;
    if (offline) {
      router.toast('You’re offline. Connect to the internet to get your code.', 'warn');
      return;
    }
    setSending(true);
    setOnboarding({ phone });
    window.setTimeout(() => {
      setSending(false);
      if (live) router.push('otp', { phone });
    }, 700);
  };
  return (
    <Screen
      back
      label="Mobile number"
      footer={
        <>
          <Button full onClick={send} loading={sending} disabled={offline || (touched && !ok)}>
            Send code
          </Button>
          <p className="mt-2.5 text-center text-[12px] leading-snug text-[var(--pa-text-3)]">We’ll send a 6-digit code by SMS. Standard SMS rates may apply.</p>
        </>
      }
    >
      <StepTitle title="What’s your mobile number?" body="We use it to sign you in and to find your record at the clinic." />
      <Field label="Mobile number" htmlFor="ob-phone" error={error}>
        <PhoneInput id="ob-phone" value={phone} onChange={(v) => setPhone(v)} invalid={Boolean(error)} />
      </Field>
      {offline && (
        <Banner tone="warn" icon={CircleAlert} title="No internet connection" className="mb-4">
          We’ll keep your number here. Connect to Wi-Fi or mobile data to get your code.
        </Banner>
      )}
      <Card tone="primary" className="mt-2 flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pa-primary-ink)]" aria-hidden="true" />
        <p className="text-[14px] leading-snug text-[var(--pa-text)]">Your number is never shown to other patients. The clinic uses it only for your visits.</p>
      </Card>
      <DemoNote className="mt-4">
        <button type="button" className="font-semibold text-[var(--pa-primary-ink)] underline" onClick={() => setPhone(DEMO_NEW)}>98765 43210</button> is a new user with a clinic record.{' '}
        <button type="button" className="font-semibold text-[var(--pa-primary-ink)] underline" onClick={() => setPhone(DEMO_RETURNING)}>92340 88123</button> signs straight in as Aarav.
      </DemoNote>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* OTP                                                                 */
/* ------------------------------------------------------------------ */

type OtpVariant = 'default' | 'wrong' | 'expired' | 'locked' | 'delayed' | 'verifying';
const MAX_ATTEMPTS = 5;

function OtpView({ phone: phoneProp, variant = 'default' }: { phone?: string; variant?: OtpVariant }) {
  const router = useRouter();
  const live = useLive();
  const params = useParams();
  const ob = useOnboarding();
  const { offline, finishOnboarding, me } = usePatientApp();
  const phone = phoneProp ?? params.phone ?? ob.phone ?? DEMO_NEW;
  const [code, setCode] = useState(variant === 'wrong' ? '482913' : variant === 'verifying' ? '123456' : variant === 'expired' ? '771204' : '');
  const [error, setError] = useState<null | 'wrong' | 'expired'>(variant === 'wrong' ? 'wrong' : variant === 'expired' ? 'expired' : null);
  const [left, setLeft] = useState(variant === 'wrong' ? 3 : variant === 'locked' ? 0 : MAX_ATTEMPTS);
  const [resendIn, setResendIn] = useState(variant === 'delayed' || variant === 'expired' ? 0 : 24);
  const [lockedFor, setLockedFor] = useState(variant === 'locked' ? 598 : 0);
  const [verifying, setVerifying] = useState(variant === 'verifying');

  useEffect(() => {
    if (router.mode !== 'live') return;
    const h = window.setInterval(() => {
      setResendIn((s) => (s > 0 ? s - 1 : 0));
      setLockedFor((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(h);
  }, [router.mode]);

  const locked = lockedFor > 0;

  const verify = (value: string) => {
    if (!live) return;
    if (offline) {
      router.toast('You’re offline. We’ll check the code when you’re back online.', 'warn');
      return;
    }
    if (value === '000000') {
      const n = left - 1;
      setLeft(n);
      router.haptic('warning');
      if (n <= 0) {
        setLockedFor(600);
        setError(null);
      } else setError('wrong');
      return;
    }
    if (value === '111111') {
      setError('expired');
      return;
    }
    setError(null);
    setVerifying(true);
    window.setTimeout(() => {
      setVerifying(false);
      const digits = phone.replace(/\D/g, '').slice(-10);
      if (digits === DEMO_RETURNING || digits === me.phone.replace(/\D/g, '').slice(-10)) {
        finishOnboarding();
        resetOnboarding();
        router.haptic('success');
        router.toast(`Welcome back, ${firstName(me.fullName)}`, 'success');
        router.reset('home');
      } else if (digits === DEMO_NEW) {
        router.replace('link-record');
      } else {
        router.replace('profile-setup');
      }
    }, 800);
  };

  const onChange = (v: string) => {
    setCode(v);
    if (error) setError(null);
    if (v.length === 6) verify(v);
  };

  const resend = () => {
    setResendIn(30);
    setCode('');
    setError(null);
    router.toast('New code sent', 'success');
  };

  if (locked) {
    return (
      <Screen back hideOffline label="Too many tries" footer={<Button full variant="outline" onClick={() => router.back()}>Use a different number</Button>}>
        <StateArt icon={Lock} tint="warn" className="mt-6" />
        <StateText
          className="mt-4"
          title="Too many tries"
          body={<>For your safety, sign-in is paused for this number. You can try again in <strong className="tabular-nums text-[var(--pa-text)]">{mmss(lockedFor)}</strong>.</>}
        />
        <Card className="mt-8">
          <p className="text-[15px] font-semibold">Need help now?</p>
          <p className="mt-1 text-[14px] leading-snug text-[var(--pa-text-2)]">The clinic front desk can help you sign in or book by phone.</p>
          <a href="tel:+918041237700" className="mt-3 inline-flex h-12 items-center gap-2 rounded-2xl bg-[var(--pa-primary-soft)] px-4 text-[15px] font-semibold text-[var(--pa-primary-ink)]">
            <PhoneCall className="h-5 w-5" aria-hidden="true" /> Call the clinic
          </a>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen back label="Enter the code">
      <StepTitle
        title="Enter the 6-digit code"
        body={
          <>
            Sent by SMS to <strong className="text-[var(--pa-text)]">{fmtPhone(phone)}</strong>.{' '}
            <button type="button" onClick={() => router.back()} className="font-semibold text-[var(--pa-primary-ink)]">
              Change
            </button>
          </>
        }
      />
      <OtpInput value={code} onChange={onChange} invalid={Boolean(error)} />
      <div className="mt-3 min-h-[44px]" aria-live="polite">
        {verifying ? (
          <p className="flex items-center gap-2 text-[14px] font-semibold text-[var(--pa-primary-ink)]">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" /> Checking your code…
          </p>
        ) : error === 'wrong' ? (
          <p className="flex items-start gap-1.5 text-[14px] font-semibold text-[var(--pa-danger)]" role="alert">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            That code didn’t match. {left} {left === 1 ? 'try' : 'tries'} left.
          </p>
        ) : error === 'expired' ? (
          <p className="flex items-start gap-1.5 text-[14px] font-semibold text-[var(--pa-danger)]" role="alert">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            This code has expired. Codes work for 10 minutes. Send a new one below.
          </p>
        ) : (
          <p className="text-[14px] text-[var(--pa-text-3)]">We’ll fill it in for you if your phone reads the SMS.</p>
        )}
      </div>

      {resendIn > 0 ? (
        <p className="mt-4 text-[15px] text-[var(--pa-text-2)]">
          Resend code in <span className="font-semibold tabular-nums text-[var(--pa-text)]">{mmss(resendIn)}</span>
        </p>
      ) : (
        <Card className="mt-4">
          <p className="text-[16px] font-bold">Didn’t get the code?</p>
          <p className="mt-1 text-[14px] leading-snug text-[var(--pa-text-2)]">SMS can be slow at busy times. Check the number above, or get the code another way.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button variant="soft" size="md" icon={MessageSquareText} onClick={resend}>
              Resend SMS
            </Button>
            <Button variant="outline" size="md" icon={PhoneCall} onClick={() => router.toast(`Calling ${fmtPhone(phone)}. The code will be read out twice.`)}>
              Call me
            </Button>
          </div>
        </Card>
      )}
      <DemoNote className="mt-6">Use 123456 (any 6 digits work). 000000 shows a wrong code, 111111 an expired one.</DemoNote>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Link existing record                                                */
/* ------------------------------------------------------------------ */

function LinkRecordView({ mismatch = false }: { mismatch?: boolean }) {
  const router = useRouter();
  const live = useLive();
  const { me, clinic } = usePatientApp();
  const yearOfBirth = (me.dob ?? '1992-01-01').slice(0, 4);
  const [year, setYear] = useState(mismatch ? '1990' : '');
  const [error, setError] = useState(mismatch);
  const masked = `${firstName(me.fullName)} ${me.fullName.split(' ').slice(-1)[0]?.[0] ?? ''}.`;

  const confirm = () => {
    if (year !== yearOfBirth) {
      setError(true);
      router.haptic('warning');
      return;
    }
    setOnboarding({
      linked: true,
      name: me.fullName,
      dob: me.dob ?? '',
      sex: me.sex,
      email: me.email,
      bloodGroup: me.bloodGroup,
      allergies: me.allergies,
      conditions: me.chronicConditions,
    });
    router.haptic('success');
    router.toast('Record linked', 'success');
    if (live) router.replace('profile-setup');
  };

  return (
    <Screen label="Is this you?"
      back
      footer={
        <div className="space-y-2">
          <Button full onClick={confirm} disabled={year.length !== 4}>
            Yes, link my record
          </Button>
          <Button
            full
            variant="ghost"
            onClick={() => {
              setOnboarding({ linked: false });
              router.replace('profile-setup');
            }}
          >
            This isn’t me
          </Button>
        </div>
      }
    >
      <StepTitle title="Is this you?" body={`${clinic.name} already has a record with this mobile number.`} />
      <Card className="flex items-center gap-4">
        <Avatar name={me.fullName} size={56} />
        <div className="min-w-0 flex-1">
          <p className="text-[20px] font-bold">{masked}</p>
          <p className="text-[14px] text-[var(--pa-text-2)]">Registered at the front desk</p>
          <p className="mt-1 text-[13px] text-[var(--pa-text-3)]">Born 19•• · Bengaluru</p>
        </div>
      </Card>
      <div className="mt-6">
        <Field label="To confirm, enter your year of birth" htmlFor="ob-yob" error={error ? 'That doesn’t match the clinic’s record. Check the year, or tap “This isn’t me”.' : undefined} hint="This keeps your record safe if someone else has your old number.">
          <TextInput
            id="ob-yob"
            value={year}
            inputMode="numeric"
            placeholder="YYYY"
            aria-invalid={error}
            onChange={(e) => {
              setYear(e.target.value.replace(/\D/g, '').slice(0, 4));
              setError(false);
            }}
            className="text-[20px] font-semibold tracking-[0.3em]"
          />
        </Field>
      </div>
      <Bullets
        icon={Check}
        items={['Your past visits, prescriptions and reports appear in the app', 'Your allergies stay on your clinic record', 'Nothing is shared with other patients']}
      />
      <DemoNote className="mt-6">The year is {yearOfBirth}.</DemoNote>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Profile setup                                                       */
/* ------------------------------------------------------------------ */

const ageOf = (dob: string) => Math.floor(diffDaysISO(TODAY, dob) / 365.25);

function ProfileSetupView({ showErrors = false, sample }: { showErrors?: boolean; sample?: Partial<OnboardingDraft> }) {
  const router = useRouter();
  const ob = useOnboarding();
  const src = sample ?? ob;
  const [name, setName] = useState(src.name ?? '');
  const [dob, setDob] = useState(src.dob ?? '');
  const [sex, setSex] = useState<OnboardingDraft['sex']>(src.sex ?? '');
  const [touched, setTouched] = useState(showErrors);
  const errs = {
    name: name.trim().split(/\s+/).filter(Boolean).length < 1 || name.trim().length < 2 ? 'Enter your full name as on your ID.' : undefined,
    dob: !dob ? 'Enter your date of birth.' : dob > TODAY ? 'That date is in the future.' : undefined,
    sex: !sex ? 'Choose one. This helps the doctor.' : undefined,
  };
  const valid = !errs.name && !errs.dob && !errs.sex;
  const next = () => {
    setTouched(true);
    if (!valid) return;
    setOnboarding({ name: name.trim(), dob, sex });
    if (ageOf(dob) < 18) router.push('minor-blocked');
    else router.push('profile-setup-2');
  };
  return (
    <Screen back label="About you" footer={<Button full onClick={next}>Continue</Button>}>
      <Stepper step={1} total={2} label="About you" />
      <StepTitle title="Tell us about you" body="The doctor sees this before your visit." />
      {src.linked && (
        <Banner tone="success" icon={Check} className="mb-5">
          Filled in from your clinic record. Check it and fix anything that’s wrong.
        </Banner>
      )}
      <Field label="Full name" htmlFor="ob-name" error={touched ? errs.name : undefined}>
        <TextInput id="ob-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Meera Krishnan" autoComplete="name" aria-invalid={touched && Boolean(errs.name)} />
      </Field>
      <Field label="Date of birth" htmlFor="ob-dob" error={touched ? errs.dob : undefined} hint="You must be 18 or older to have your own account.">
        <TextInput id="ob-dob" type="date" value={dob} max={TODAY} onChange={(e) => setDob(e.target.value)} aria-invalid={touched && Boolean(errs.dob)} />
      </Field>
      <Field label="Sex" error={touched ? errs.sex : undefined}>
        <Segmented<'Female' | 'Male' | 'Other'>
          label="Sex"
          value={sex as 'Female' | 'Male' | 'Other'}
          onChange={(v) => setSex(v)}
          options={[
            { value: 'Female', label: 'Female' },
            { value: 'Male', label: 'Male' },
            { value: 'Other', label: 'Other' },
          ]}
          className="h-[52px] [&>button]:h-11"
        />
      </Field>
    </Screen>
  );
}

const BLOOD = ['A+', 'A−', 'B+', 'B−', 'O+', 'O−', 'AB+', 'AB−'];
const toAscii = (b: string) => b.replace('−', '-');

function ProfileSetup2View({ sample }: { sample?: Partial<OnboardingDraft> }) {
  const router = useRouter();
  const ob = useOnboarding();
  const src = sample ?? ob;
  const [email, setEmail] = useState(src.email ?? '');
  const [blood, setBlood] = useState(src.bloodGroup ?? '');
  const [allergies, setAllergies] = useState<string[]>(src.allergies ?? []);
  const [conditions, setConditions] = useState<string[]>(src.conditions ?? []);
  const emailBad = email.trim() !== '' && !/^\S+@\S+\.\S+$/.test(email.trim());
  const next = (skip?: boolean) => {
    if (!skip && emailBad) return;
    if (!skip) setOnboarding({ email: email.trim(), bloodGroup: blood, allergies, conditions });
    router.push('consent');
  };
  return (
    <Screen label="Health basics"
      back
      actions={<LinkButton onClick={() => next(true)} className="px-3">Skip</LinkButton>}
      footer={<Button full onClick={() => next()} disabled={emailBad}>Continue</Button>}
    >
      <Stepper step={2} total={2} label="Health basics" />
      <StepTitle title="A few health basics" body="All optional. Allergies help keep you safe, so add any you know about." />
      <Field label="Email" optional htmlFor="ob-email" error={emailBad ? 'Check the email address.' : undefined} hint="For receipts and reports, if you want them by email.">
        <TextInput id="ob-email" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email" />
      </Field>
      <Field label="Blood group" optional>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Blood group">
          {BLOOD.map((b) => (
            <Chip key={b} selected={toAscii(blood) === toAscii(b)} onClick={() => setBlood(toAscii(blood) === toAscii(b) ? '' : toAscii(b))} className="min-w-[60px] justify-center">
              {b}
            </Chip>
          ))}
          <Chip selected={blood === 'Unknown'} onClick={() => setBlood(blood === 'Unknown' ? '' : 'Unknown')}>
            Not sure
          </Chip>
        </div>
      </Field>
      <div className="mb-5">
        <p className="mb-1.5 text-[14px] font-semibold">
          Allergies <span className="font-normal text-[var(--pa-text-3)]">(optional)</span>
        </p>
        <TagEditor value={allergies} onChange={setAllergies} tone="danger" label="Your allergies" placeholder="Add a medicine or food" suggestions={['Penicillin', 'Sulfa drugs', 'Aspirin', 'Peanuts', 'Latex', 'Dust']} />
      </div>
      <div className="mb-2">
        <p className="mb-1.5 text-[14px] font-semibold">
          Long-term conditions <span className="font-normal text-[var(--pa-text-3)]">(optional)</span>
        </p>
        <TagEditor value={conditions} onChange={setConditions} label="Your conditions" placeholder="Add a condition" suggestions={['Diabetes', 'High blood pressure', 'Asthma', 'Thyroid', 'Heart disease']} />
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Under 18                                                            */
/* ------------------------------------------------------------------ */

function MinorBlockedView() {
  const router = useRouter();
  return (
    <Screen label="A parent needs to add you"
      back
      footer={
        <div className="space-y-2">
          <Button full onClick={() => router.toast('Steps copied. Send them to your parent or guardian.', 'success')}>
            Share these steps with a parent
          </Button>
          <Button full variant="ghost" onClick={() => router.back()}>
            I entered the wrong date
          </Button>
        </div>
      }
    >
      <StateArt icon={Users} tint="lemon" className="mt-2" />
      <StateText className="mt-3" title="A parent or guardian needs to add you" body="You’re under 18, so your parent or guardian manages your care in their CareDesk app. They can book visits and see records with you." />
      <Card className="mt-7">
        <p className="mb-4 text-[16px] font-bold">How they add you</p>
        <Bullets
          tint="lemon"
          items={[
            'They download CareDesk and sign in with their own number.',
            <>
              They go to <strong>Profile › Family › Add a family member</strong>.
            </>,
            'You appear in their app, and the clinic links your visits.',
          ]}
        />
      </Card>
      <p className="mt-5 text-center text-[13px] leading-snug text-[var(--pa-text-3)]">When you turn 18, you can move to your own account and keep your records.</p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Consent                                                             */
/* ------------------------------------------------------------------ */

function ConsentView() {
  const router = useRouter();
  const live = useLive();
  const { me, setConsent, now } = usePatientApp();
  const [terms, setTerms] = useState(false);
  const [storage, setStorage] = useState(false);
  const [comm, setComm] = useState({ push: true, sms: true, whatsapp: false, email: false });
  const [sharing, setSharing] = useState(true);
  const ready = terms && storage;
  const agree = () => {
    if (!ready) return;
    if (live) {
      const all: [ConsentType, boolean][] = [
        ['data_storage', storage],
        ['push', comm.push],
        ['sms', comm.sms],
        ['whatsapp', comm.whatsapp],
        ['email', comm.email],
        ['record_sharing', sharing],
      ];
      all.forEach(([t, g]) => setConsent(me.id, t, g));
    }
    router.toast(`Your choices were saved at ${now}`, 'success');
    router.push('permissions');
  };
  return (
    <Screen back label="Consent" footer={<Button full onClick={agree} disabled={!ready}>Agree and continue</Button>}>
      <StepTitle title="Your data, your choice" body="Please read and choose. You can change any of this later in Profile › Consents." />
      <p className="mb-1 text-[13px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]">Needed to use the app</p>
      <Card padded={false} className="px-4 py-1">
        <Checkbox
          checked={terms}
          onChange={setTerms}
          label={
            <>
              I agree to the <span className="text-[var(--pa-primary-ink)] underline">Terms of use</span> and <span className="text-[var(--pa-primary-ink)] underline">Privacy policy</span>
            </>
          }
        />
        <div className="border-t border-[var(--pa-border)]" />
        <Checkbox checked={storage} onChange={setStorage} label="Store my health information" description="So you can see your visits, prescriptions and reports in the app. It’s encrypted and kept in India." />
      </Card>

      <p className="mb-1 mt-6 text-[13px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]">How the clinic can reach you</p>
      <ListGroup>
        <Toggle icon={BellRing} tint="mint" label="App notifications" description="Reminders and queue updates" checked={comm.push} onChange={(v) => setComm({ ...comm, push: v })} />
        <Toggle icon={MessageSquareText} tint="sky" label="SMS" description="Booking confirmations" checked={comm.sms} onChange={(v) => setComm({ ...comm, sms: v })} />
        <Toggle icon={Smartphone} tint="success" label="WhatsApp" description="Reminders and receipts" checked={comm.whatsapp} onChange={(v) => setComm({ ...comm, whatsapp: v })} />
        <Toggle icon={Mail} tint="lilac" label="Email" description="Receipts and reports" checked={comm.email} onChange={(v) => setComm({ ...comm, email: v })} />
      </ListGroup>

      <p className="mb-1 mt-6 text-[13px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]">Records</p>
      <ListGroup>
        <Toggle icon={FileHeart} tint="peach" label="Get my records in the app" description="Visit summaries and reports from the clinic" checked={sharing} onChange={setSharing} />
      </ListGroup>

      <div className="mt-5 flex items-start gap-3 rounded-2xl bg-[var(--pa-surface-2)] p-3.5">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pa-primary-ink)]" aria-hidden="true" />
        <p className="text-[13px] leading-relaxed text-[var(--pa-text-2)]">
          Each choice is saved with the date and time, and shows on your clinic record. We handle your data under India’s Digital Personal Data Protection Act, 2023.
        </p>
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Permissions                                                         */
/* ------------------------------------------------------------------ */

type PermKey = 'notifications' | 'calendar';
type PermState = 'ask' | 'allowed' | 'denied';

/** iOS-style system permission alert (mock). */
export function SystemAlert({ open, title, body, allow = 'Allow', deny = 'Don’t Allow', onAllow, onDeny }: { open: boolean; title: string; body: string; allow?: string; deny?: string; onAllow: () => void; onDeny: () => void }) {
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center px-14">
      <div className="pa-anim-fade absolute inset-0 bg-black/40" aria-hidden="true" />
      <div role="alertdialog" aria-modal="true" aria-label={title} className="pa-anim-pop relative w-full overflow-hidden rounded-[16px] bg-[var(--pa-surface)]/95 text-center shadow-[var(--pa-shadow-lg)] backdrop-blur-xl">
        <div className="px-4 pb-4 pt-5">
          <p className="text-[16px] font-bold leading-snug">{title}</p>
          <p className="mt-1.5 text-[13px] leading-snug text-[var(--pa-text-2)]">{body}</p>
        </div>
        <div className="grid grid-cols-2 border-t border-[var(--pa-border)]">
          <button type="button" onClick={onDeny} className="h-12 border-r border-[var(--pa-border)] text-[16px] text-[var(--pa-primary-ink)]">
            {deny}
          </button>
          <button type="button" onClick={onAllow} className="h-12 text-[16px] font-bold text-[var(--pa-primary-ink)]">
            {allow}
          </button>
        </div>
      </div>
    </div>
  );
}

function PermissionCard({ icon, tint, title, why, state, onAllow, later }: { icon: LucideIcon; tint: 'mint' | 'sky' | 'peach'; title: string; why: string; state?: PermState; onAllow?: () => void; later?: boolean }) {
  const Icon = icon;
  return (
    <Card className="flex items-start gap-3.5">
      <span className={cx('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl', TINT[tint].bg, TINT[tint].fg)} aria-hidden="true">
        <Icon className="h-6 w-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-bold">{title}</p>
        <p className="mt-0.5 text-[14px] leading-snug text-[var(--pa-text-2)]">{why}</p>
        <div className="mt-3">
          {later ? (
            <PillTag tone="neutral">We’ll ask when you need it</PillTag>
          ) : state === 'allowed' ? (
            <PillTag tone="success" icon={Check}>Allowed</PillTag>
          ) : state === 'denied' ? (
            <PillTag tone="neutral">Not now · change in Settings</PillTag>
          ) : (
            <Button size="sm" variant="soft" onClick={onAllow}>
              Turn on
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

function PermissionsView({ prompt: initialPrompt = null }: { prompt?: PermKey | null }) {
  const router = useRouter();
  const [state, setState] = useState<Record<PermKey, PermState>>({ notifications: 'ask', calendar: 'ask' });
  const [prompt, setPrompt] = useState<PermKey | null>(initialPrompt);
  const answer = (v: PermState) => {
    if (!prompt) return;
    setState((s) => ({ ...s, [prompt]: v }));
    if (v === 'allowed') router.haptic('light');
    setPrompt(null);
  };
  return (
    <Screen label="Permissions"
      back
      footer={<Button full onClick={() => router.push('app-lock-setup')}>Continue</Button>}
      overlay={
        <SystemAlert
          open={prompt !== null}
          title={prompt === 'calendar' ? '“CareDesk” Would Like to Access Your Calendar' : '“CareDesk” Would Like to Send You Notifications'}
          body={prompt === 'calendar' ? 'So you can add visits to your calendar with one tap.' : 'Notifications may include alerts, sounds and icon badges.'}
          onAllow={() => answer('allowed')}
          onDeny={() => answer('denied')}
        />
      }
    >
      <StepTitle title="Stay on top of your care" body="Turn these on now or later. We only ask for what helps you." />
      <div className="space-y-3">
        <PermissionCard icon={Bell} tint="mint" title="Notifications" why="So we can remind you about visits and medicines, and tell you when it’s your turn." state={state.notifications} onAllow={() => setPrompt('notifications')} />
        <PermissionCard icon={CalendarPlus} tint="sky" title="Calendar" why="Add your visits to your phone’s calendar, with alerts." state={state.calendar} onAllow={() => setPrompt('calendar')} />
        <PermissionCard icon={Camera} tint="peach" title="Camera and photos" why="Only to scan a document or attach a photo for the doctor." later />
      </div>
      <p className="mt-5 text-center text-[13px] leading-snug text-[var(--pa-text-3)]">Lock-screen notifications never show medicine names or results. They just say you have an update.</p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* App lock setup                                                      */
/* ------------------------------------------------------------------ */

type LockStage = 'choose' | 'pin' | 'confirm' | 'mismatch';

function AppLockSetupView({ stage: initialStage = 'choose', sampleDigits = 0 }: { stage?: LockStage; sampleDigits?: number }) {
  const router = useRouter();
  const live = useLive();
  const { setPrefs } = usePatientApp();
  const [choice, setChoice] = useState<'biometric' | 'pin' | null>(initialStage === 'choose' ? 'biometric' : 'pin');
  const [stage, setStage] = useState<LockStage>(initialStage);
  const [pin, setPin] = useState(initialStage === 'confirm' || initialStage === 'mismatch' ? '2580' : '');
  const [entry, setEntry] = useState('1234'.slice(0, sampleDigits));

  const done = (mode: 'biometric' | 'pin' | 'off') => {
    if (live) setPrefs({ appLock: mode });
    if (mode !== 'off') {
      router.haptic('success');
      router.toast(mode === 'pin' ? 'PIN set' : 'Face ID is on', 'success');
    }
    router.push('onboarding-done');
  };

  const key = (k: string) => {
    if (k === 'del') {
      setEntry((e) => e.slice(0, -1));
      if (stage === 'mismatch') setStage('confirm');
      return;
    }
    const next = (entry + k).slice(0, 4);
    setEntry(next);
    if (next.length < 4) return;
    window.setTimeout(() => {
      if (stage === 'pin') {
        setPin(next);
        setEntry('');
        setStage('confirm');
      } else if (next === pin) {
        done('pin');
      } else {
        setStage('mismatch');
        setEntry('');
        router.haptic('warning');
      }
    }, 180);
  };

  if (stage !== 'choose') {
    return (
      <Screen label="Create a PIN" back={() => { setStage('choose'); setEntry(''); }} hideOffline>
        <div className="flex h-full flex-col">
          <div className="pt-4 text-center">
            <KeyRound className="mx-auto h-9 w-9 text-[var(--pa-primary)]" aria-hidden="true" />
            <h1 className="mt-3 text-[24px] font-bold">{stage === 'pin' ? 'Create a 4-digit PIN' : 'Enter your PIN again'}</h1>
            <p className="mt-1.5 text-[15px] text-[var(--pa-text-2)]" aria-live="polite">
              {stage === 'mismatch' ? <span className="font-semibold text-[var(--pa-danger)]">Those PINs didn’t match. Try again.</span> : stage === 'pin' ? 'Avoid easy ones like 1234 or your birth year.' : 'Just to be sure.'}
            </p>
          </div>
          <div className="my-8">
            <PinDots filled={entry.length} error={stage === 'mismatch'} />
          </div>
          <div className="mt-auto pb-8">
            <PinPad onKey={key} />
          </div>
        </div>
      </Screen>
    );
  }

  return (
    <Screen
      label="Lock the app"
      back
      footer={
        <div className="space-y-2">
          <Button full onClick={() => (choice === 'pin' ? setStage('pin') : done('biometric'))} disabled={!choice}>
            {choice === 'pin' ? 'Create PIN' : 'Turn on Face ID'}
          </Button>
          <Button full variant="ghost" onClick={() => done('off')}>
            Not now
          </Button>
        </div>
      }
    >
      <StateArt icon={ScanFace} tint="mint" small className="mb-2" />
      <StateText title="Lock the app" body="Keep your health information private if someone else uses your phone." className="mb-7" />
      <ChoiceList
        label="How to unlock"
        value={choice}
        onChange={setChoice}
        options={[
          { value: 'biometric', title: 'Face ID', description: 'Unlock with a glance. Fingerprint on Android.', icon: ScanFace, tint: 'mint' },
          { value: 'pin', title: '4-digit PIN', description: 'Works on any phone.', icon: KeyRound, tint: 'lilac' },
        ]}
      />
      <p className="mt-5 text-center text-[13px] text-[var(--pa-text-3)]">The app locks after 5 minutes away. Change it in Profile › Privacy.</p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Done                                                                */
/* ------------------------------------------------------------------ */

function DoneView() {
  const router = useRouter();
  const ob = useOnboarding();
  const { me, finishOnboarding, startDraft } = usePatientApp();
  const name = firstName(ob.name || me.fullName);
  const finish = (then?: () => void) => {
    finishOnboarding();
    resetOnboarding();
    router.haptic('success');
    router.reset('home');
    then?.();
  };
  return (
    <Screen label="You’re all set"
      hideOffline
      footer={<Button full onClick={() => finish()}>Go to Home</Button>}
    >
      <div className="relative pt-8">
        <span className="absolute left-8 top-10 h-3 w-3 rounded-full bg-[var(--pa-tint-peach)]" aria-hidden="true" />
        <span className="absolute right-10 top-6 h-4 w-4 rotate-12 rounded-md bg-[var(--pa-tint-lilac)]" aria-hidden="true" />
        <span className="absolute right-16 top-36 h-2.5 w-2.5 rounded-full bg-[var(--pa-tint-lemon)]" aria-hidden="true" />
        <span className="absolute left-14 top-40 h-3 w-3 rotate-45 rounded-sm bg-[var(--pa-tint-sky)]" aria-hidden="true" />
        <StateArt icon={Sparkles} tint="success" />
        <StateText className="mt-3" title={`You’re all set, ${name}`} body={ob.linked ? 'Your clinic record is linked. Past visits and reports are ready to see.' : 'Your account is ready. Here’s what you can do first.'} />
      </div>
      <ListGroup className="mt-8">
        {[
          { icon: CalendarCheck, tint: 'mint' as const, title: 'Book your next visit', sub: 'Pick a doctor and a time', go: () => finish(() => { startDraft(); router.push('book-who'); }) },
          { icon: Users, tint: 'lilac' as const, title: 'Add your family', sub: 'Children and parents in one app', go: () => finish(() => router.push('family-add')) },
          { icon: Pill, tint: 'peach' as const, title: 'Set medicine reminders', sub: 'From your prescriptions', go: () => finish(() => router.push('prescriptions')) },
        ].map((r) => (
          <button key={r.title} type="button" onClick={r.go} className="flex min-h-[64px] w-full items-center gap-3 px-4 py-3 text-left active:bg-[var(--pa-surface-2)]">
            <span className={cx('flex h-10 w-10 items-center justify-center rounded-2xl', TINT[r.tint].bg, TINT[r.tint].fg)} aria-hidden="true">
              <r.icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-semibold">{r.title}</span>
              <span className="block text-[13px] text-[var(--pa-text-2)]">{r.sub}</span>
            </span>
          </button>
        ))}
      </ListGroup>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Lock screen (also: biometric failed)                                */
/* ------------------------------------------------------------------ */

export type LockVariant = 'face' | 'scanning' | 'failed' | 'pin' | 'pin-wrong';

export function LockView({ variant = 'face' }: { variant?: LockVariant }) {
  const router = useRouter();
  const live = useLive();
  const { me, unlock, signOut, prefs } = usePatientApp();
  const [mode, setMode] = useState<'face' | 'pin'>(variant === 'pin' || variant === 'pin-wrong' || (live && prefs.appLock === 'pin') ? 'pin' : 'face');
  const [scanning, setScanning] = useState(variant === 'scanning');
  const [fails, setFails] = useState(variant === 'failed' ? 1 : 0);
  const [entry, setEntry] = useState(variant === 'pin-wrong' ? '' : variant === 'pin' ? '12' : '');
  const [wrong, setWrong] = useState(variant === 'pin-wrong');

  const open = () => {
    if (!live) return;
    unlock();
    router.haptic('success');
    if (router.canGoBack) router.back();
    else router.reset('home');
  };

  const scan = (fail = false) => {
    if (!live) return;
    setScanning(true);
    window.setTimeout(() => {
      setScanning(false);
      if (fail) {
        const n = fails + 1;
        setFails(n);
        router.haptic('warning');
        if (n >= 3) setMode('pin');
      } else open();
    }, 1100);
  };

  const key = (k: string) => {
    if (k === 'del') {
      setEntry((e) => e.slice(0, -1));
      return;
    }
    setWrong(false);
    const next = (entry + k).slice(0, 4);
    setEntry(next);
    if (next.length === 4) {
      window.setTimeout(() => {
        if (next === '0000') {
          setWrong(true);
          setEntry('');
          router.haptic('warning');
        } else open();
      }, 160);
    }
  };

  const forgot = (
    <button
      type="button"
      onClick={() => {
        signOut();
        router.reset('phone');
      }}
      className="text-[13px] font-semibold text-[var(--pa-on-ocean)]/85"
    >
      Forgot?
    </button>
  );

  return (
    <Screen bg="ocean" statusTone="light" hideOffline label="CareDesk is locked">
      <div className="flex h-full flex-col text-[var(--pa-on-ocean)]">
        <div className="pt-10 text-center">
          <span className="mx-auto mb-4 flex w-fit rounded-full p-1 ring-2 ring-white/20">
            <Avatar name={me.fullName} size={64} />
          </span>
          <p className="text-[15px] opacity-80">CareDesk is locked</p>
          <h1 className="mt-1 text-[26px] font-bold">Welcome back, {firstName(me.fullName)}</h1>
        </div>

        {mode === 'face' ? (
          <div className="flex flex-1 flex-col items-center justify-center pb-6">
            <button
              type="button"
              onClick={() => scan()}
              aria-label="Unlock with Face ID"
              className={cx('relative flex h-28 w-28 items-center justify-center rounded-[34px] bg-white/10 transition active:scale-95', scanning && 'pa-anim-pulse')}
            >
              <ScanFace className={cx('h-14 w-14', fails > 0 && !scanning ? 'text-[var(--pa-danger)]' : 'text-[var(--pa-on-ocean)]')} strokeWidth={1.6} aria-hidden="true" />
            </button>
            <div className="mt-6 min-h-[64px] px-6 text-center" aria-live="polite">
              {scanning ? (
                <p className="text-[16px] font-semibold">Looking for your face…</p>
              ) : fails > 0 ? (
                <>
                  <p className="text-[17px] font-bold">Face ID didn’t recognise you</p>
                  <p className="mt-1 text-[14px] opacity-80">Hold your phone at eye level and try again, or use your PIN.</p>
                </>
              ) : (
                <p className="text-[16px] opacity-85">Tap to unlock with Face ID</p>
              )}
            </div>
            <div className="mt-6 w-full space-y-2">
              <Button full variant="white" icon={ScanFace} onClick={() => scan()} disabled={scanning}>
                {fails > 0 ? 'Try Face ID again' : 'Unlock with Face ID'}
              </Button>
              <Button full variant="ghost" className="!text-[var(--pa-on-ocean)]" onClick={() => setMode('pin')}>
                Use PIN instead
              </Button>
            </div>
            {live && (
              <button type="button" onClick={() => scan(true)} className="mt-3 min-h-[44px] text-[12px] font-semibold uppercase tracking-wide text-[var(--pa-on-ocean)]/60">
                Demo: try a failed scan
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-1 flex-col pb-8 pt-8">
            <p className="text-center text-[16px] font-semibold" aria-live="polite">
              {wrong ? <span className="text-[var(--pa-danger)]">Wrong PIN. Try again.</span> : 'Enter your PIN'}
            </p>
            <div className="my-6">
              <PinDots filled={entry.length} error={wrong} onDark />
            </div>
            <div className="mt-auto">
              <PinPad onKey={key} onDark extra={forgot} />
            </div>
            {fails > 0 || prefs.appLock !== 'pin' ? (
              <button type="button" onClick={() => setMode('face')} className="mx-auto mt-3 min-h-[44px] text-[14px] font-semibold text-[var(--pa-on-ocean)]">
                Use Face ID
              </button>
            ) : null}
            {live && <p className="mt-1 text-center text-[12px] text-[var(--pa-on-ocean)]/60">Demo: any 4 digits unlock. 0000 is wrong.</p>}
          </div>
        )}
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */

export const onboardingRoutes: RouteMap = {
  splash: () => <SplashView />,
  welcome: () => <WelcomeView />,
  language: () => <LanguageView />,
  phone: () => <PhoneView />,
  otp: () => <OtpView />,
  'link-record': () => <LinkRecordView />,
  'profile-setup': () => <ProfileSetupView />,
  'profile-setup-2': () => <ProfileSetup2View />,
  consent: () => <ConsentView />,
  permissions: () => <PermissionsView />,
  'app-lock-setup': () => <AppLockSetupView />,
  'onboarding-done': () => <DoneView />,
  lock: () => <LockView />,
  'minor-blocked': () => <MinorBlockedView />,
};

/* ------------------------------------------------------------------ */
/* Gallery                                                             */
/* ------------------------------------------------------------------ */

const SAMPLE_LINKED: Partial<OnboardingDraft> = { linked: true, name: 'Aarav Patel', dob: '1992-03-14', sex: 'Male' };
const SAMPLE_STEP2: Partial<OnboardingDraft> = { email: 'aarav.patel@example.com', bloodGroup: 'O+', allergies: ['Penicillin'], conditions: ['Asthma'] };

const m = 'onboarding' as const;
export const onboardingScreens: ScreenSpec[] = [
  { id: 'onb-splash', module: m, name: 'Splash', note: 'Brand moment while the app checks the session; signed-in users go straight to Home.', route: 'splash', render: () => <SplashView /> },
  { id: 'onb-welcome-1', module: m, name: 'Welcome · book', note: 'First of three skippable slides, with a real-looking slot picker as the picture.', route: 'welcome', render: () => <WelcomeView initial={0} />, hero: true },
  { id: 'onb-welcome-2', module: m, name: 'Welcome · skip the wait', note: 'Second slide shows the live token card patients will see on the day.', route: 'welcome', render: () => <WelcomeView initial={1} /> },
  { id: 'onb-welcome-3', module: m, name: 'Welcome · records', note: 'Last slide; the button changes to “Get started”.', route: 'welcome', render: () => <WelcomeView initial={2} /> },
  { id: 'onb-language', module: m, name: 'Language', note: 'English, Hindi or Kannada in their own script; menus switch instantly.', route: 'language', render: () => <LanguageView /> },
  { id: 'onb-phone', module: m, name: 'Phone number', note: '+91 is fixed and the number spaces itself as you type.', route: 'phone', render: () => <PhoneView initial={DEMO_NEW} />, hero: true },
  { id: 'onb-phone-invalid', module: m, name: 'Phone · invalid number', note: 'Inline error in plain words; the button waits until the number is valid.', route: 'phone', render: () => <PhoneView initial="45678" showError /> },
  { id: 'onb-otp', module: m, name: 'OTP code', note: 'Six boxes, SMS auto-fill hint, and a resend timer.', route: 'otp', routeParams: { phone: DEMO_NEW }, render: () => <OtpView phone={DEMO_NEW} /> },
  { id: 'onb-otp-verifying', module: m, name: 'OTP · checking', note: 'The code checks itself as soon as the sixth digit lands.', route: 'otp', routeParams: { phone: DEMO_NEW }, render: () => <OtpView phone={DEMO_NEW} variant="verifying" /> },
  { id: 'onb-otp-wrong', module: m, name: 'OTP · wrong code', note: 'Shows how many tries are left (5 in total).', route: 'otp', routeParams: { phone: DEMO_NEW }, render: () => <OtpView phone={DEMO_NEW} variant="wrong" /> },
  { id: 'onb-otp-expired', module: m, name: 'OTP · code expired', note: 'Explains codes last 10 minutes and offers a new one.', route: 'otp', routeParams: { phone: DEMO_NEW }, render: () => <OtpView phone={DEMO_NEW} variant="expired" /> },
  { id: 'onb-otp-delayed', module: m, name: 'OTP · SMS delayed', note: 'After 30 seconds: resend by SMS or get a phone call with the code.', route: 'otp', routeParams: { phone: DEMO_NEW }, render: () => <OtpView phone={DEMO_NEW} variant="delayed" /> },
  { id: 'onb-otp-locked', module: m, name: 'OTP · too many tries', note: 'After 5 wrong codes, sign-in pauses for 10 minutes with a clinic call option.', route: 'otp', routeParams: { phone: DEMO_NEW }, render: () => <OtpView phone={DEMO_NEW} variant="locked" /> },
  { id: 'onb-link', module: m, name: 'Link clinic record', note: '“Is this you?” shows only a first name and asks for the birth year before linking.', route: 'link-record', render: () => <LinkRecordView />, hero: true },
  { id: 'onb-link-mismatch', module: m, name: 'Link record · year mismatch', note: 'A wrong year never reveals the record; the patient can carry on without linking.', route: 'link-record', render: () => <LinkRecordView mismatch /> },
  { id: 'onb-profile-1', module: m, name: 'Profile setup · step 1', note: 'Name, date of birth and sex, prefilled from the linked clinic record.', route: 'profile-setup', render: () => <ProfileSetupView sample={SAMPLE_LINKED} /> },
  { id: 'onb-profile-1-errors', module: m, name: 'Profile setup · missing fields', note: 'Each field says what is missing in one short line.', route: 'profile-setup', render: () => <ProfileSetupView sample={{}} showErrors /> },
  { id: 'onb-profile-2', module: m, name: 'Profile setup · step 2', note: 'Optional email, blood group, allergies (in red) and conditions with quick picks.', route: 'profile-setup-2', render: () => <ProfileSetup2View sample={SAMPLE_STEP2} /> },
  { id: 'onb-minor', module: m, name: 'Under 18', note: 'A date of birth under 18 stops sign-up and explains how a parent adds them.', route: 'minor-blocked', render: () => <MinorBlockedView /> },
  { id: 'onb-consent', module: m, name: 'Consent', note: 'Required and optional choices kept apart; each is saved with a timestamp on the clinic record.', route: 'consent', render: () => <ConsentView />, hero: true },
  { id: 'onb-permissions', module: m, name: 'Permissions', note: 'Each permission says why. Camera is asked for only when it is needed.', route: 'permissions', render: () => <PermissionsView /> },
  { id: 'onb-permissions-prompt', module: m, name: 'Permissions · system prompt', note: 'The phone’s own prompt appears only after the patient taps “Turn on”.', route: 'permissions', render: () => <PermissionsView prompt="notifications" /> },
  { id: 'onb-applock', module: m, name: 'App lock setup', note: 'Face ID or a 4-digit PIN, and an easy “Not now”.', route: 'app-lock-setup', render: () => <AppLockSetupView /> },
  { id: 'onb-applock-pin', module: m, name: 'App lock · create PIN', note: 'Big phone-style keypad with dots for progress.', route: 'app-lock-setup', render: () => <AppLockSetupView stage="pin" sampleDigits={2} /> },
  { id: 'onb-applock-mismatch', module: m, name: 'App lock · PINs don’t match', note: 'Gentle retry when the second entry is different.', route: 'app-lock-setup', render: () => <AppLockSetupView stage="mismatch" /> },
  { id: 'onb-done', module: m, name: 'All set', note: 'Celebrates briefly, then offers three useful first steps.', route: 'onboarding-done', render: () => <DoneView /> },
  { id: 'onb-lock', module: m, name: 'App locked', note: 'Shown after 5 minutes away; Face ID first, PIN as backup.', route: 'lock', render: () => <LockView variant="face" /> },
  { id: 'onb-lock-pin', module: m, name: 'App locked · PIN', note: 'PIN entry on the same calm ocean background, with “Forgot?” to sign in again by OTP.', route: 'lock', render: () => <LockView variant="pin" /> },
];
