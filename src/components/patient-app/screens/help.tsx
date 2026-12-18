'use client';

/**
 * Module A3 — Help, support and feedback.
 */

import React, { useMemo, useState } from 'react';
import {
  Ambulance, BookOpen, Bug, CalendarClock, ChevronDown, CircleHelp, Clock, CreditCard, FolderHeart, Hospital, ImagePlus, Lightbulb, ListChecks,
  Mail, MapPin, MessageCircle, MessageSquareText, Navigation, Phone, PhoneCall, Search, Send, ShieldCheck, Siren, Smartphone, Star, Users, X,
  type LucideIcon,
} from 'lucide-react';
import type { RouteMap, ScreenSpec } from '../core/registry';
import { usePatientApp } from '../core/PatientAppContext';
import { useParams, useRouter } from '../core/router';
import { time12 } from '../core/format';
import { WEEKDAY_SHORT } from '@/lib/dates';
import {
  Banner, Button, Card, Chip, ChipRow, EmptyState, Field, Hero, IconTile, ListGroup, ListRow, Pill as PillTag, Screen, SearchBar, TextArea, Toggle, TINT, cx,
} from '../core/ui';
import { GroupLabel, useLive } from './onboarding-shared';

/* ------------------------------------------------------------------ */
/* FAQ content                                                         */
/* ------------------------------------------------------------------ */

type FaqCat = 'Booking' | 'Records' | 'Privacy' | 'Family' | 'Payments';
interface Faq {
  id: string;
  cat: FaqCat;
  q: string;
  a: string;
}

function useFaqs(): Faq[] {
  const { clinic } = usePatientApp();
  const cutoff = clinic.cancellationCutoffMin >= 60 ? `${Math.round(clinic.cancellationCutoffMin / 60)} hours` : `${clinic.cancellationCutoffMin} minutes`;
  return useMemo(
    () => [
      { id: 'f1', cat: 'Booking', q: 'How do I book a visit?', a: 'Tap Book on Home. Choose who it’s for, pick a doctor and a time, add a reason, and confirm. You get a token number straight away, and the clinic sees your booking at once.' },
      { id: 'f2', cat: 'Booking', q: 'Can I change or cancel my visit?', a: `Yes. Open the visit in Visits and tap Reschedule or Cancel. Please do it at least ${cutoff} before, so someone else can take the time.` },
      { id: 'f3', cat: 'Booking', q: 'How does check-in work?', a: 'From one hour before your visit, a Check in button appears. Tap “I’ve arrived” at the clinic, or scan the QR code at the entrance. Then you can follow the queue on your phone.' },
      { id: 'f4', cat: 'Booking', q: 'What if the doctor is running late?', a: 'We tell you how late and why, and update your waiting time. Your place in the queue is kept, so you can step out and come back.' },
      { id: 'f5', cat: 'Records', q: 'Where are my prescriptions and reports?', a: 'In Records. New reports have a dot. You can download them, or share them with another doctor using a link that expires.' },
      { id: 'f6', cat: 'Records', q: 'Why can’t I see a test result yet?', a: 'The doctor reviews results before they’re shared with you. We’ll send a notification as soon as it’s ready.' },
      { id: 'f7', cat: 'Records', q: 'Can I add my old reports?', a: 'Yes. In Records, tap Upload to scan a paper report with your camera or pick a PDF or photo. Files up to 20 MB.' },
      { id: 'f8', cat: 'Privacy', q: 'Who can see my health information?', a: 'You, the clinic team looking after you, and family members you’ve allowed. Every time a record is shared or viewed by family, it’s logged.' },
      { id: 'f9', cat: 'Privacy', q: 'Why don’t notifications show details?', a: 'So nobody can read your health information on your lock screen. Open the app to see the full message.' },
      { id: 'f10', cat: 'Privacy', q: 'How do I delete my account?', a: 'Profile › Privacy and security › Delete my account. Your app data is deleted; the clinic keeps your medical records as the law requires.' },
      { id: 'f11', cat: 'Family', q: 'How do I add my child or parent?', a: 'Profile › Family members › Add. Children under 18 are added by you. Adults get an invitation and choose what you can do for them.' },
      { id: 'f12', cat: 'Family', q: 'Can my family see everything?', a: 'No. Adults choose what to share, and can keep some topics private. They can remove access at any time.' },
      { id: 'f13', cat: 'Payments', q: 'How do I pay my bill?', a: 'Open Profile › Bills and payments, choose the bill and pay by UPI or card. The receipt reaches the clinic instantly.' },
      { id: 'f14', cat: 'Payments', q: 'Do I pay when I book?', a: 'No. You pay at the clinic or in the app after your visit. The fee is shown before you confirm a booking.' },
    ],
    [cutoff]
  );
}

const CAT_ICON: Record<FaqCat, LucideIcon> = { Booking: CalendarClock, Records: FolderHeart, Privacy: ShieldCheck, Family: Users, Payments: CreditCard };

/* ------------------------------------------------------------------ */
/* Help home                                                           */
/* ------------------------------------------------------------------ */

function HelpHomeView() {
  const router = useRouter();
  const faqs = useFaqs();
  const [q, setQ] = useState('');
  const go = (r: string, p?: Record<string, string>) => () => router.push(r, p);
  return (
    <Screen back title="Help" large subtitle="We’re here for you.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          router.push('faq', q.trim() ? { q: q.trim() } : undefined);
        }}
      >
        <SearchBar value={q} onChange={setQ} placeholder="Search questions" />
      </form>

      <button type="button" onClick={go('emergency')} className="mt-4 flex w-full items-center gap-3 rounded-[22px] bg-[var(--pa-danger-bg)] p-4 text-left active:scale-[0.99]">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--pa-danger)] text-[var(--pa-surface)]" aria-hidden="true">
          <Siren className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-bold text-[var(--pa-text)]">Emergency?</span>
          <span className="block text-[14px] text-[var(--pa-text-2)]">Call 112, or 108 for an ambulance</span>
        </span>
        <span className="flex h-11 items-center rounded-full bg-[var(--pa-danger)] px-4 text-[14px] font-bold text-[var(--pa-surface)]">Help now</span>
      </button>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {[
          { icon: PhoneCall, tint: 'mint' as const, title: 'Contact clinic', sub: 'Call, message, email', go: go('contact') },
          { icon: BookOpen, tint: 'sky' as const, title: 'All questions', sub: `${faqs.length} answers`, go: go('faq') },
          { icon: Bug, tint: 'peach' as const, title: 'Report a problem', sub: 'Something not working', go: go('report-problem') },
          { icon: Lightbulb, tint: 'lemon' as const, title: 'Share an idea', sub: 'Tell us what to build', go: go('app-feedback') },
        ].map((t) => (
          <button key={t.title} type="button" onClick={t.go} className="flex min-h-[116px] flex-col items-start rounded-[22px] border border-[var(--pa-border)] bg-[var(--pa-surface)] p-4 text-left shadow-[var(--pa-shadow)] active:scale-[0.98]">
            <IconTile icon={t.icon} tint={t.tint} size={40} />
            <span className="mt-auto pt-3 text-[16px] font-bold">{t.title}</span>
            <span className="text-[13px] text-[var(--pa-text-2)]">{t.sub}</span>
          </button>
        ))}
      </div>

      <GroupLabel>Popular questions</GroupLabel>
      <ListGroup>
        {faqs.slice(0, 4).map((f) => (
          <ListRow key={f.id} icon={CircleHelp} tint="neutral" title={<span className="whitespace-normal">{f.q}</span>} onPress={go('faq', { open: f.id })} />
        ))}
      </ListGroup>

      <GroupLabel>Getting started</GroupLabel>
      <ListGroup>
        <ListRow icon={ListChecks} tint="mint" title="First-time checklist" subtitle="Add family, set reminders, upload a record" onPress={go('checklist')} />
      </ListGroup>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* FAQ                                                                 */
/* ------------------------------------------------------------------ */

function FaqItem({ f, open, onToggle }: { f: Faq; open: boolean; onToggle: () => void }) {
  return (
    <div>
      <button type="button" aria-expanded={open} aria-controls={`faq-${f.id}`} onClick={onToggle} className="flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-left active:bg-[var(--pa-surface-2)]">
        <span className="min-w-0 flex-1 text-[16px] font-semibold leading-snug">{f.q}</span>
        <ChevronDown className={cx('h-5 w-5 shrink-0 text-[var(--pa-text-3)] transition', open && 'rotate-180')} aria-hidden="true" />
      </button>
      {open && (
        <p id={`faq-${f.id}`} className="pa-anim-fade px-4 pb-4 text-[15px] leading-relaxed text-[var(--pa-text-2)]">
          {f.a}
        </p>
      )}
    </div>
  );
}

function FaqView({ query: queryProp, openId: openProp, cat: catProp }: { query?: string; openId?: string; cat?: FaqCat | 'All' }) {
  const router = useRouter();
  const params = useParams();
  const faqs = useFaqs();
  const [q, setQ] = useState(queryProp ?? params.q ?? '');
  const [cat, setCat] = useState<FaqCat | 'All'>(catProp ?? 'All');
  const [open, setOpen] = useState<string | null>(openProp ?? params.open ?? null);
  const term = q.trim().toLowerCase();
  const list = faqs.filter((f) => (cat === 'All' || f.cat === cat) && (!term || `${f.q} ${f.a} ${f.cat}`.toLowerCase().includes(term)));
  const cats: (FaqCat | 'All')[] = ['All', 'Booking', 'Records', 'Privacy', 'Family', 'Payments'];
  const grouped = cats.slice(1).map((c) => ({ c: c as FaqCat, items: list.filter((f) => f.cat === c) })).filter((g) => g.items.length);

  return (
    <Screen back title="Questions and answers">
      <SearchBar value={q} onChange={setQ} placeholder="Search questions" />
      <ChipRow className="mt-3" label="Topics">
        {cats.map((c) => (
          <Chip key={c} selected={cat === c} onClick={() => setCat(c)} icon={c === 'All' ? undefined : CAT_ICON[c]}>
            {c}
          </Chip>
        ))}
      </ChipRow>
      {list.length === 0 ? (
        <EmptyState
          icon={Search}
          tint="sky"
          title="No answers found"
          body={`We couldn’t find anything for “${q}”. Try other words, or ask the clinic.`}
          action={
            <Button full variant="soft" icon={MessageCircle} onClick={() => router.push('new-message', { topic: 'other' })}>
              Ask the clinic
            </Button>
          }
        />
      ) : (
        <div aria-live="polite">
          {term && <p className="mt-4 text-[14px] text-[var(--pa-text-2)]">{list.length} answer{list.length === 1 ? '' : 's'} for “{q}”</p>}
          {grouped.map((g) => (
            <section key={g.c} aria-labelledby={`faq-cat-${g.c}`}>
              <GroupLabel>
                <span id={`faq-cat-${g.c}`}>{g.c}</span>
              </GroupLabel>
              <ListGroup>
                {g.items.map((f) => (
                  <FaqItem key={f.id} f={f} open={open === f.id} onToggle={() => setOpen(open === f.id ? null : f.id)} />
                ))}
              </ListGroup>
            </section>
          ))}
          <Card tone="primary" className="mt-6 flex items-center gap-3">
            <MessageSquareText className="h-6 w-6 shrink-0 text-[var(--pa-primary-ink)]" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-[14px] font-semibold leading-snug">Didn’t find your answer?</p>
            <Button size="sm" onClick={() => router.push('contact')}>Contact us</Button>
          </Card>
        </div>
      )}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Contact clinic                                                      */
/* ------------------------------------------------------------------ */

function ContactView() {
  const router = useRouter();
  const { clinic, clinicOpenNow } = usePatientApp();
  const telHref = `tel:${clinic.phone.replace(/\s/g, '')}`;
  const days = [1, 2, 3, 4, 5, 6, 0];
  return (
    <Screen back title="Contact the clinic">
      <Card className="overflow-hidden" padded={false}>
        <div className="relative h-[120px] overflow-hidden bg-[var(--pa-tint-mint)]" aria-hidden="true">
          {/* Simple map sketch (illustration) */}
          <svg viewBox="0 0 350 120" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
            <path d="M-10 80 C 80 60, 140 110, 360 70" stroke="var(--pa-surface)" strokeWidth="14" fill="none" />
            <path d="M120 -10 L 160 130" stroke="var(--pa-surface)" strokeWidth="10" fill="none" />
            <path d="M260 -10 L 230 130" stroke="var(--pa-surface)" strokeWidth="8" fill="none" opacity="0.8" />
            <rect x="20" y="15" width="60" height="34" rx="6" fill="var(--pa-tint-sky)" />
            <rect x="275" y="88" width="64" height="26" rx="6" fill="var(--pa-tint-lemon)" />
          </svg>
          <span className="absolute left-1/2 top-[38%] flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--pa-primary)] text-[var(--pa-on-primary)] shadow-[var(--pa-shadow-lg)]">
            <MapPin className="h-5 w-5" />
          </span>
        </div>
        <div className="p-4">
          <div className="flex items-start gap-2">
            <h2 className="min-w-0 flex-1 text-[19px] font-bold leading-snug">{clinic.name}</h2>
            <PillTag tone={clinicOpenNow ? 'success' : 'neutral'} icon={Clock}>
              {clinicOpenNow ? 'Open now' : 'Closed now'}
            </PillTag>
          </div>
          <p className="mt-1 text-[14px] leading-snug text-[var(--pa-text-2)]">{clinic.address}</p>
          <Button size="md" variant="soft" icon={Navigation} className="mt-3" onClick={() => router.toast('Opening Google Maps…')}>
            Directions
          </Button>
        </div>
      </Card>

      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {[
          { icon: Phone, label: 'Call', href: telHref, tint: 'mint' as const },
          { icon: MessageCircle, label: 'Message', onClick: () => router.push('new-message'), tint: 'sky' as const },
          { icon: Mail, label: 'Email', href: `mailto:${clinic.email}`, tint: 'lilac' as const },
        ].map((a) => {
          const inner = (
            <>
              <span className={cx('flex h-12 w-12 items-center justify-center rounded-full', TINT[a.tint].bg, TINT[a.tint].fg)} aria-hidden="true">
                <a.icon className="h-6 w-6" />
              </span>
              <span className="mt-2 text-[15px] font-semibold">{a.label}</span>
            </>
          );
          const cls = 'flex min-h-[100px] flex-col items-center justify-center rounded-[22px] border border-[var(--pa-border)] bg-[var(--pa-surface)] shadow-[var(--pa-shadow)] active:scale-[0.98]';
          return a.href ? (
            <a key={a.label} href={a.href} className={cls}>
              {inner}
            </a>
          ) : (
            <button key={a.label} type="button" onClick={a.onClick} className={cls}>
              {inner}
            </button>
          );
        })}
      </div>

      <GroupLabel>Opening hours</GroupLabel>
      <Card>
        <ul className="divide-y divide-[var(--pa-border)]">
          {days.map((d) => {
            const open = clinic.workingDays.includes(d);
            return (
              <li key={d} className="flex items-center justify-between py-2.5 text-[15px]">
                <span className="font-semibold">{WEEKDAY_SHORT[d]}</span>
                <span className={open ? 'text-[var(--pa-text)]' : 'text-[var(--pa-text-3)]'}>{open ? `${time12(clinic.openTime)} – ${time12(clinic.closeTime)}` : 'Closed'}</span>
              </li>
            );
          })}
        </ul>
      </Card>

      <GroupLabel>Good to know</GroupLabel>
      <ListGroup>
        <ListRow icon={Phone} tint="neutral" title={clinic.phone} subtitle="Front desk" chevron={false} />
        <ListRow icon={Mail} tint="neutral" title={clinic.email} subtitle="Not for urgent questions" chevron={false} />
        <ListRow icon={MessageSquareText} tint="neutral" title="Messages" subtitle={clinic.responseTimeTarget} chevron={false} />
      </ListGroup>
      <Banner tone="danger" icon={Siren} className="mt-4" title="Not for emergencies" action={<Button size="sm" variant="danger" onClick={() => router.push('emergency')}>Emergency help</Button>}>
        Messages and email aren’t watched all the time. In an emergency, call 112.
      </Banner>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Emergency                                                           */
/* ------------------------------------------------------------------ */

function EmergencyView() {
  const router = useRouter();
  const { clinic } = usePatientApp();
  return (
    <Screen back title="Emergency">
      <section aria-labelledby="em-title" className="rounded-[26px] border-2 border-[var(--pa-danger)]/35 bg-[var(--pa-danger-bg)] p-5 shadow-[var(--pa-shadow)]">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--pa-danger)] text-[var(--pa-surface)]" aria-hidden="true">
          <Siren className="h-7 w-7" />
        </span>
        <h1 id="em-title" className="mt-3 text-[26px] font-bold leading-tight text-[var(--pa-text)]">In an emergency, call 112 now</h1>
        <p className="mt-1.5 text-[15px] leading-snug text-[var(--pa-text-2)]">Chest pain, trouble breathing, heavy bleeding, fainting, a seizure or signs of a stroke.</p>
        <a href="tel:112" className="mt-5 flex h-[58px] items-center justify-center gap-2 rounded-2xl bg-[var(--pa-danger)] text-[18px] font-bold text-[var(--pa-surface)] active:scale-[0.98]">
          <PhoneCall className="h-6 w-6" aria-hidden="true" /> Call 112
        </a>
        <a href="tel:108" className="mt-2.5 flex h-[54px] items-center justify-center gap-2 rounded-2xl border border-[var(--pa-danger)]/40 bg-[var(--pa-surface)] text-[17px] font-bold text-[var(--pa-danger)] active:scale-[0.98]">
          <Ambulance className="h-6 w-6" aria-hidden="true" /> Ambulance · 108
        </a>
      </section>

      <GroupLabel>Nearest hospital with an emergency room</GroupLabel>
      <Card>
        <div className="flex items-start gap-3">
          <IconTile icon={Hospital} tint="sky" size={48} />
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-bold">Banyan Tree Hospital, Old Airport Road</p>
            <p className="text-[14px] text-[var(--pa-text-2)]">Open 24 hours · about 3 km away</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button size="md" variant="soft" icon={Navigation} onClick={() => router.toast('Opening Google Maps…')}>Directions</Button>
          <a href="tel:+918000000000" className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-[var(--pa-border-strong)] text-[15px] font-semibold">
            <Phone className="h-5 w-5" aria-hidden="true" /> Call
          </a>
        </div>
      </Card>

      <GroupLabel>Not an emergency, but urgent?</GroupLabel>
      <ListGroup>
        <ListRow
          icon={PhoneCall}
          tint="mint"
          title="Call the clinic"
          subtitle={`${clinic.phone} · ${time12(clinic.openTime)} – ${time12(clinic.closeTime)}`}
          onPress={() => window.open(`tel:${clinic.phone.replace(/\s/g, '')}`)}
        />
        <ListRow icon={Clock} tint="lilac" title="After hours" subtitle="Doctor on call: +91 80 4123 7799" onPress={() => window.open('tel:+918041237799')} />
      </ListGroup>
      <p className="mt-5 text-center text-[13px] leading-relaxed text-[var(--pa-text-3)]">Messages in this app are not watched for emergencies. Please don’t wait for a reply.</p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Report a problem                                                    */
/* ------------------------------------------------------------------ */

const PROBLEM_CATS = ['Booking', 'Check-in or queue', 'Records', 'Payments', 'Notifications', 'Something else'];

function ReportProblemView({ sent: sentProp = false, sample = false }: { sent?: boolean; sample?: boolean }) {
  const router = useRouter();
  const live = useLive();
  const { offline } = usePatientApp();
  const [cat, setCat] = useState<string | null>(sample ? 'Notifications' : null);
  const [text, setText] = useState(sample ? 'I didn’t get a reminder for my visit yesterday, even though notifications are on.' : '');
  const [shot, setShot] = useState(sample);
  const [device, setDevice] = useState(true);
  const [sent, setSent] = useState(sentProp);
  const [sending, setSending] = useState(false);
  const ready = Boolean(cat) && text.trim().length >= 10;

  if (sent) {
    return (
      <Screen close title="" footer={<Button full onClick={() => (live ? router.back() : undefined)}>Done</Button>}>
        <Hero icon={Send} tint="success" title="Thanks, we’ve got it" body="Our team will look into it. If we need more details, we’ll message you in the app." className="pt-16" />
        <Card className="mt-8">
          <p className="text-[13px] font-semibold text-[var(--pa-text-3)]">Reference</p>
          <p className="text-[18px] font-bold tabular-nums">CD-2481</p>
          <p className="mt-1 text-[14px] text-[var(--pa-text-2)]">Usually sorted within 2 working days.</p>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen
      back
      title="Report a problem"
      footer={
        <Button
          full
          disabled={!ready || offline}
          loading={sending}
          onClick={() => {
            setSending(true);
            window.setTimeout(() => {
              setSending(false);
              setSent(true);
              router.haptic('success');
            }, 700);
          }}
        >
          {offline ? 'Connect to send' : 'Send report'}
        </Button>
      }
    >
      <p className="mb-5 text-[15px] leading-relaxed text-[var(--pa-text-2)]">Tell us what went wrong. Please don’t include medical questions here; message the clinic for those.</p>
      <Field label="What is it about?">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Problem area">
          {PROBLEM_CATS.map((c) => (
            <Chip key={c} role="radio" aria-checked={cat === c} selected={cat === c} onClick={() => setCat(c)}>
              {c}
            </Chip>
          ))}
        </div>
      </Field>
      <Field label="What happened?" htmlFor="rp-text" hint="What you tapped, what you expected, and what you saw.">
        <TextArea id="rp-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. The Pay button didn’t respond" rows={4} />
      </Field>
      <Field label="Screenshot" optional>
        {shot ? (
          <div className="flex items-center gap-3 rounded-2xl border border-[var(--pa-border)] bg-[var(--pa-surface)] p-2.5">
            <span className="flex h-16 w-11 shrink-0 flex-col gap-1 rounded-lg bg-[var(--pa-surface-2)] p-1.5" aria-hidden="true">
              <span className="h-2 rounded-sm bg-[var(--pa-ocean)]" />
              <span className="h-1.5 rounded-sm bg-[var(--pa-border-strong)]" />
              <span className="h-1.5 w-2/3 rounded-sm bg-[var(--pa-border-strong)]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">Screenshot.png</span>
              <span className="block text-[13px] text-[var(--pa-text-2)]">240 KB</span>
            </span>
            <button type="button" aria-label="Remove screenshot" onClick={() => setShot(false)} className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--pa-text-2)] active:bg-[var(--pa-surface-2)]">
              <X className="h-5 w-5" />
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setShot(true)} className="flex h-[60px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--pa-border-strong)] text-[15px] font-semibold text-[var(--pa-primary-ink)]">
            <ImagePlus className="h-5 w-5" aria-hidden="true" /> Add a screenshot
          </button>
        )}
      </Field>
      <ListGroup>
        <Toggle icon={Smartphone} tint="neutral" label="Include device details" description="iPhone 15 · iOS 18.2 · CareDesk 1.0.0 (42). No health information." checked={device} onChange={setDevice} />
      </ListGroup>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* App feedback                                                        */
/* ------------------------------------------------------------------ */

const FACES = ['😞', '🙁', '😐', '🙂', '😍'];
const FACE_LABEL = ['Very unhappy', 'Unhappy', 'Okay', 'Happy', 'Love it'];
const IDEAS = ['Video consultations', 'Order medicines', 'Lab test booking', 'Apple Health / Google Fit', 'Insurance claims', 'More languages'];

function AppFeedbackView({ sent: sentProp = false, sample = false }: { sent?: boolean; sample?: boolean }) {
  const router = useRouter();
  const live = useLive();
  const [score, setScore] = useState<number | null>(sample ? 3 : null);
  const [ideas, setIdeas] = useState<string[]>(sample ? ['Lab test booking', 'More languages'] : []);
  const [text, setText] = useState(sample ? 'Booking is so quick. Would love Tamil too, for my parents.' : '');
  const [sent, setSent] = useState(sentProp);

  if (sent) {
    return (
      <Screen close title="" footer={<Button full onClick={() => (live ? router.back() : undefined)}>Done</Button>}>
        <Hero icon={Star} tint="lemon" title="Thank you!" body="Every message is read by the people who build CareDesk. Your ideas help decide what comes next." className="pt-16" />
        <Card tone="neutral" className="mt-8 text-center">
          <p className="text-[15px] font-semibold">Enjoying CareDesk?</p>
          <p className="mt-1 text-[14px] text-[var(--pa-text-2)]">A rating in the App Store helps other families find us.</p>
          <Button size="md" variant="white" icon={Star} className="mt-3" onClick={() => router.toast('Opens the App Store rating sheet')}>
            Rate on the App Store
          </Button>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen
      back
      title="App feedback"
      footer={
        <Button
          full
          disabled={score === null}
          onClick={() => {
            setSent(true);
            router.haptic('success');
          }}
        >
          Send feedback
        </Button>
      }
    >
      <h1 className="text-[22px] font-bold leading-snug">How do you like the app?</h1>
      <p className="mt-1 text-[14px] text-[var(--pa-text-2)]">This is about the app. To rate a visit, open it in Visits.</p>
      <div className="mt-4 flex justify-between gap-1.5" role="radiogroup" aria-label="Your rating">
        {FACES.map((f, i) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={score === i}
            aria-label={FACE_LABEL[i]}
            onClick={() => setScore(i)}
            className={cx('flex h-[64px] flex-1 items-center justify-center rounded-2xl border-2 text-[30px] transition', score === i ? 'scale-105 border-[var(--pa-primary)] bg-[var(--pa-primary-soft)]' : 'border-[var(--pa-border)] bg-[var(--pa-surface)] grayscale-[40%]')}
          >
            {f}
          </button>
        ))}
      </div>
      <p className="mt-2 h-5 text-center text-[14px] font-semibold text-[var(--pa-text-2)]">{score !== null ? FACE_LABEL[score] : ''}</p>

      <h2 className="mb-1 mt-6 text-[17px] font-bold">What should we build next?</h2>
      <p className="mb-3 text-[14px] text-[var(--pa-text-2)]">Pick any that would help you.</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Feature ideas">
        {IDEAS.map((i) => (
          <Chip key={i} selected={ideas.includes(i)} onClick={() => setIdeas(ideas.includes(i) ? ideas.filter((x) => x !== i) : [...ideas, i])}>
            {i}
          </Chip>
        ))}
      </div>
      <Field label="Anything else?" optional htmlFor="fb-text" className="mt-6">
        <TextArea id="fb-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="What do you like? What gets in your way?" rows={3} />
      </Field>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Routes & gallery                                                    */
/* ------------------------------------------------------------------ */

export const helpRoutes: RouteMap = {
  help: () => <HelpHomeView />,
  faq: () => <FaqView />,
  contact: () => <ContactView />,
  emergency: () => <EmergencyView />,
  'report-problem': () => <ReportProblemView />,
  'app-feedback': () => <AppFeedbackView />,
};

const m = 'help' as const;
export const helpScreens: ScreenSpec[] = [
  { id: 'help-home', module: m, name: 'Help', note: 'Search first, emergency help always one tap away, then contact, questions and feedback.', route: 'help', render: () => <HelpHomeView />, hero: true },
  { id: 'help-faq', module: m, name: 'Questions and answers', note: 'Grouped by topic with an answer opened in place.', route: 'faq', routeParams: { open: 'f2' }, render: () => <FaqView openId="f2" /> },
  { id: 'help-faq-search', module: m, name: 'FAQ · search', note: 'Search filters as you type across questions and answers.', route: 'faq', routeParams: { q: 'family' }, render: () => <FaqView query="family" openId="f11" /> },
  { id: 'help-faq-empty', module: m, name: 'FAQ · no results', note: 'No dead end: the empty state offers to ask the clinic.', route: 'faq', routeParams: { q: 'insurance' }, render: () => <FaqView query="insurance claim" /> },
  { id: 'help-contact', module: m, name: 'Contact the clinic', note: 'Open-now status, tap to call, message or email, and the week’s hours.', route: 'contact', render: () => <ContactView /> },
  { id: 'help-emergency', module: m, name: 'Emergency', note: 'One clear red card: call 112 or 108, then the nearest hospital and after-hours line.', route: 'emergency', render: () => <EmergencyView />, hero: true },
  { id: 'help-report', module: m, name: 'Report a problem', note: 'Category, description, optional screenshot and device details (never health data).', route: 'report-problem', render: () => <ReportProblemView sample /> },
  { id: 'help-report-sent', module: m, name: 'Report · sent', note: 'Confirmation with a reference number.', route: 'report-problem', render: () => <ReportProblemView sent /> },
  { id: 'help-feedback', module: m, name: 'App feedback', note: 'Five faces, feature ideas to vote for, and a comment.', route: 'app-feedback', render: () => <AppFeedbackView sample /> },
  { id: 'help-feedback-sent', module: m, name: 'Feedback · thanks', note: 'Thanks, with a gentle App Store rating ask.', route: 'app-feedback', render: () => <AppFeedbackView sent /> },
];
