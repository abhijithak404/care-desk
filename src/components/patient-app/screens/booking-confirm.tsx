'use client';

/**
 * B3 · Booking, part 2: review & confirm (with slot-taken, offline and
 * hold-expired states), success, waitlist and booking limit.
 */

import React, { useState } from 'react';
import {
  ArrowRight,
  BellRing,
  CalendarCheck2,
  CalendarClock,
  CalendarPlus,
  CalendarX,
  CircleCheck,
  Clock,
  HeartPulse,
  Hourglass,
  MapPin,
  Navigation,
  Paperclip,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  Ticket,
  UserRound,
  WifiOff,
} from 'lucide-react';
import type { Appointment } from '@/types/clinic';
import { TODAY } from '@/lib/seed';
import { addDaysISO } from '@/lib/dates';
import { MAX_ACTIVE_PER_DOCTOR, usePatientApp, type BookingDraft } from '../core/PatientAppContext';
import { useParams, useRouter } from '../core/router';
import { useSamples } from '../core/fixtures';
import {
  Avatar, Banner, Button, Card, Chip, ChipRow, cx, Dialog, Hero, IconTile, ListGroup, ListRow, Screen, SectionHeader, Segmented, Sheet, StatusPill, Stepper, TextArea,
} from '../core/ui';
import { dayLabel, doctorPhoto, inr, longDate, time12 } from '../core/format';
import { HoldBar, nearestSlots, specialtyLabel, whenLabel } from './booking-shared';
import { DoctorLine, ExitButton, useFlow } from './booking-flow';

/* ------------------------------------------------------------------ */
/* Step 4 · Review & confirm                                           */
/* ------------------------------------------------------------------ */

type ReviewState = 'taken' | 'offline' | 'expired';

function SummaryRow({ icon: Icon, label, children, onEdit }: { icon: typeof Clock; label: string; children: React.ReactNode; onEdit?: () => void }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pa-primary-ink)]" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]">{label}</p>
        <div className="mt-0.5 text-[15px] leading-snug text-[var(--pa-text)]">{children}</div>
      </div>
      {onEdit && (
        <button type="button" onClick={onEdit} className="-my-1 h-10 shrink-0 rounded-xl px-2.5 text-[14px] font-semibold text-[var(--pa-primary-ink)] active:bg-[var(--pa-primary-soft)]" aria-label={`Change ${label.toLowerCase()}`}>
          Change
        </button>
      )}
    </div>
  );
}

export function BookReviewView({ sample, holdSeconds, state: forced }: { sample?: Partial<BookingDraft>; holdSeconds?: number; state?: ReviewState }) {
  const app = usePatientApp();
  const router = useRouter();
  const flow = useFlow(sample, holdSeconds);
  const { draft, doctor, profile, resched } = flow;
  const [state, setState] = useState<ReviewState | null>(forced ?? null);
  const [busy, setBusy] = useState(false);
  const [alt, setAlt] = useState<string | null>(null);
  const expired = state === 'expired' || (!flow.sample && flow.hold !== null && flow.seconds === 0);
  const reason = [...draft.reasonChips, draft.reason.trim()].filter(Boolean).join(' · ');
  const cutoffH = Math.round(app.clinic.cancellationCutoffMin / 60);
  const self = profile.kind === 'self';

  const alternatives = draft.doctorId && draft.date && draft.time && state === 'taken' ? nearestSlots(app.freeSlots, draft.doctorId, draft.date, draft.time, draft.type, { date: draft.date, time: draft.time }) : [];
  const altPick = alt ?? (alternatives[0] ? `${alternatives[0].date} ${alternatives[0].time}` : null);

  const submit = () => {
    if (busy || !draft.doctorId || !draft.date || !draft.time) return;
    if (flow.sample) {
      router.toast('Booked', 'success');
      return;
    }
    if (app.offline) {
      setState('offline');
      router.haptic('warning');
      return;
    }
    setBusy(true);
    const notes = [draft.symptoms && `Since: ${draft.symptoms}`, draft.needs.length && `Needs: ${draft.needs.join(', ')}`, draft.attachments.length && `Attached in app: ${draft.attachments.join(', ')}`].filter(Boolean).join(' · ');
    const r = draft.rescheduleOf
      ? app.reschedule(draft.rescheduleOf, { date: draft.date, startTime: draft.time })
      : app.book({ patientId: draft.patientId, doctorId: draft.doctorId, date: draft.date, startTime: draft.time, type: draft.type, reason: reason || draft.type, notes: notes || undefined });
    setBusy(false);
    if (r.ok) {
      app.releaseHold();
      router.haptic('success');
      router.toast(draft.rescheduleOf ? 'Visit moved' : 'Booked', 'success');
      router.replace('book-success', { id: r.appointment?.id ?? draft.rescheduleOf ?? '', ...(draft.rescheduleOf ? { mode: 'reschedule' } : {}) });
    } else {
      router.haptic('warning');
      setAlt(null);
      setState('taken');
    }
  };

  const retry = () => {
    if (app.offline && !flow.sample) {
      router.toast('Still offline. Your details are safe here.', 'warn');
      return;
    }
    setState(null);
    submit();
  };

  const useAlternative = () => {
    if (!altPick || !draft.doctorId) return;
    const [date, time] = altPick.split(' ');
    if (!flow.holdSlot(draft.doctorId, date, time)) {
      router.toast('That one just went too. Here are fresh times.', 'warn');
      setAlt(null);
      return;
    }
    flow.update({ date, time });
    setState(null);
    router.haptic('light');
    router.toast(`${time12(time)} is held for you`, 'success');
  };

  const rehold = () => {
    if (!draft.doctorId || !draft.date || !draft.time) return;
    if (flow.holdSlot(draft.doctorId, draft.date, draft.time)) {
      setState(null);
      router.toast(`${time12(draft.time)} is held again`, 'success');
    } else {
      setState('taken');
    }
  };

  const overlay = (
    <>
      <Sheet open={state === 'taken'} onClose={() => setState(null)} title="That time was just booked">
        <p className="-mt-1 mb-4 text-[15px] leading-relaxed text-[var(--pa-text-2)]">Someone booked {draft.time ? time12(draft.time) : 'it'} a moment ago. Here are the next openings. Your details are kept.</p>
        {alternatives.length ? (
          <div role="radiogroup" aria-label="Next openings" className="space-y-2.5">
            {alternatives.map((a) => {
              const k = `${a.date} ${a.time}`;
              const on = altPick === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setAlt(k)}
                  className={cx('flex min-h-[64px] w-full items-center gap-3 rounded-2xl border-2 p-3.5 text-left', on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary-soft)]' : 'border-[var(--pa-border)] bg-[var(--pa-surface)]')}
                >
                  <IconTile icon={Clock} tint={on ? 'primary' : 'neutral'} size={40} className="rounded-full" />
                  <span className="flex-1">
                    <span className="block text-[17px] font-bold">{time12(a.time)}</span>
                    <span className="block text-[14px] text-[var(--pa-text-2)]">{dayLabel(a.date)}</span>
                  </span>
                  <span className={cx('flex h-6 w-6 items-center justify-center rounded-full border-2', on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary)]' : 'border-[var(--pa-border-strong)]')} aria-hidden="true">
                    {on && <span className="h-2.5 w-2.5 rounded-full bg-[var(--pa-on-primary)]" />}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <Banner tone="lemon" icon={CalendarX} title="No openings in the next 2 weeks">
            Join the waitlist and we’ll tell you when a time frees up.
          </Banner>
        )}
        <div className="mt-4 flex flex-col gap-2">
          {alternatives.length ? (
            <Button full onClick={useAlternative}>
              Use {altPick ? time12(altPick.split(' ')[1]) : 'this time'}
            </Button>
          ) : (
            <Button full icon={BellRing} onClick={() => router.push('book-waitlist', { doctorId: draft.doctorId ?? '' })}>
              Join the waitlist
            </Button>
          )}
          <Button variant="ghost" full onClick={() => router.replace('book-slot')}>
            See all times
          </Button>
        </div>
      </Sheet>
      <Dialog
        open={expired && state !== 'taken'}
        icon={Hourglass}
        tone="warn"
        title="Your held time was released"
        body={`We held ${draft.time ? time12(draft.time) : 'your time'} for 3 minutes. It may still be free. Your details are kept.`}
        onClose={() => setState(null)}
        actions={
          <>
            <Button full onClick={rehold}>
              Hold {draft.time ? time12(draft.time) : 'it'} again
            </Button>
            <Button variant="ghost" full onClick={() => router.replace('book-slot')}>
              Choose another time
            </Button>
          </>
        }
      />
    </>
  );

  const resLabel = draft.rescheduleOf ? 'Move my visit' : 'Confirm booking';

  return (
    <Screen
      back
      title={draft.rescheduleOf ? 'Change time' : 'Book a visit'}
      actions={<ExitButton flow={flow} />}
      overlay={overlay}
      footer={
        <div>
          {state === 'offline' ? (
            <Button full icon={RefreshCw} loading={busy} onClick={retry}>
              Try again
            </Button>
          ) : (
            <Button full loading={busy} onClick={submit} disabled={!draft.time}>
              {resLabel}
            </Button>
          )}
          <p className="mt-2 text-center text-[12px] text-[var(--pa-text-3)]">{draft.rescheduleOf ? 'Your old time is released when you confirm.' : 'Free to change or cancel up to ' + cutoffH + ' hours before.'}</p>
        </div>
      }
    >
      {!draft.rescheduleOf && <Stepper step={4} total={4} label="Review" />}
      <h1 className="mb-4 text-[26px] font-bold leading-tight tracking-tight">{draft.rescheduleOf ? 'Move your visit?' : 'Check and confirm'}</h1>
      {flow.hold && draft.time && <HoldBar seconds={flow.seconds} time={draft.time} extended={flow.hold.extended} onExtend={flow.extend} />}

      {state === 'offline' && (
        <Banner tone="warn" icon={WifiOff} className="mb-4" title="No internet connection">
          Nothing was booked yet. Your details are saved on this phone. Tap Try again when you’re back online. It won’t book twice.
        </Banner>
      )}

      {resched && draft.date && draft.time ? (
        <Card className="mb-4">
          <DoctorLine doctor={doctor} />
          <div className="flex items-stretch gap-2">
            <div className="flex-1 rounded-2xl bg-[var(--pa-surface-2)] p-3">
              <p className="text-[12px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]">From</p>
              <p className="mt-1 text-[15px] font-semibold text-[var(--pa-text-2)] line-through decoration-1">{dayLabel(resched.date)}</p>
              <p className="text-[15px] text-[var(--pa-text-2)] line-through decoration-1">{time12(resched.startTime)}</p>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 self-center text-[var(--pa-text-3)]" aria-hidden="true" />
            <div className="flex-1 rounded-2xl bg-[var(--pa-primary-soft)] p-3">
              <p className="text-[12px] font-bold uppercase tracking-wide text-[var(--pa-primary-ink)]">To</p>
              <p className="mt-1 text-[15px] font-bold">{dayLabel(draft.date)}</p>
              <p className="text-[15px] font-bold">{time12(draft.time)}</p>
            </div>
          </div>
          {app.lateChange(resched) && (
            <Banner tone="lemon" icon={Clock} className="mt-3">
              This is within {cutoffH} hours of your visit, so it’s noted as a late change. That’s okay. It just helps the clinic plan.
            </Banner>
          )}
        </Card>
      ) : (
        <Card padded={false} className="mb-4 overflow-hidden">
          <div className="flex items-center gap-3.5 bg-[var(--pa-primary-soft)] p-4">
            {doctor && <Avatar name={doctor.name} src={doctorPhoto(doctor)} size={56} square />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[17px] font-bold">{doctor?.name ?? 'Doctor'}</p>
              <p className="text-[14px] text-[var(--pa-text-2)]">{doctor ? specialtyLabel(doctor.specialty) : ''}</p>
            </div>
            <button type="button" onClick={() => router.push('book-doctor')} className="h-10 shrink-0 rounded-xl px-2.5 text-[14px] font-semibold text-[var(--pa-primary-ink)]" aria-label="Change doctor">
              Change
            </button>
          </div>
          <div className="divide-y divide-[var(--pa-border)] px-4">
            <SummaryRow icon={CalendarCheck2} label="When" onEdit={() => router.push('book-slot')}>
              <span className="font-semibold">{draft.date && draft.time ? whenLabel(draft.date, draft.time) : 'Pick a time'}</span>
              {draft.date && draft.date !== TODAY && <span className="text-[var(--pa-text-2)]"> · {longDate(draft.date)}</span>}
            </SummaryRow>
            <SummaryRow icon={UserRound} label="For" onEdit={app.profiles.length > 1 ? () => router.push('book-who') : undefined}>
              <span className="inline-flex items-center gap-2">
                <Avatar name={profile.patient.fullName} size={24} ring={profile.color} />
                <span className="font-semibold">{profile.patient.fullName}</span>
                {!self && <span className="text-[var(--pa-text-2)]">({profile.relationship.toLowerCase()})</span>}
              </span>
            </SummaryRow>
            <SummaryRow icon={Stethoscope} label="Visit" onEdit={() => router.push('book-details')}>
              <span className="font-semibold">{draft.type}</span>
              {reason && <span className="text-[var(--pa-text-2)]"> · {reason}</span>}
              {draft.symptoms && <span className="block text-[14px] text-[var(--pa-text-2)]">Since: {draft.symptoms.toLowerCase()}</span>}
              {draft.needs.length > 0 && <span className="block text-[14px] text-[var(--pa-text-2)]">{draft.needs.join(' · ')}</span>}
              {draft.attachments.length > 0 && (
                <span className="mt-1 flex items-center gap-1 text-[14px] text-[var(--pa-text-2)]">
                  <Paperclip className="h-3.5 w-3.5" aria-hidden="true" /> {draft.attachments.length} attachment{draft.attachments.length === 1 ? '' : 's'}
                </span>
              )}
            </SummaryRow>
            <SummaryRow icon={MapPin} label="Where">
              <span className="font-semibold">
                {doctor?.room}, {app.clinic.name}
              </span>
              <span className="block text-[14px] text-[var(--pa-text-2)]">{app.clinic.address}</span>
            </SummaryRow>
          </div>
        </Card>
      )}

      {!draft.rescheduleOf && doctor && (
        <div className="mb-3 flex items-center justify-between rounded-[20px] border border-[var(--pa-border)] bg-[var(--pa-surface)] px-4 py-3.5">
          <div>
            <p className="text-[15px] font-semibold">Consultation fee</p>
            <p className="text-[13px] text-[var(--pa-text-2)]">Pay at the clinic, or in the app after your visit</p>
          </div>
          <p className="text-[20px] font-bold">{inr(doctor.consultationFee)}</p>
        </div>
      )}

      <div className="flex items-start gap-2.5 px-1 text-[13px] leading-snug text-[var(--pa-text-2)]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pa-primary-ink)]" aria-hidden="true" />
        <p>
          {self ? 'Your' : `${profile.patient.fullName.split(' ')[0]}’s`} allergies and health basics are shared with {doctor?.name ?? 'the doctor'}
          {profile.patient.allergies.length ? ` (${profile.patient.allergies.join(', ')})` : ''}.
        </p>
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Success                                                             */
/* ------------------------------------------------------------------ */

export function BookSuccessView({ appointment, mode }: { appointment?: Appointment; mode?: 'reschedule' }) {
  const app = usePatientApp();
  const router = useRouter();
  const samples = useSamples();
  const apt = appointment ?? samples.upcoming();
  const d = app.doctorById(apt.doctorId);
  const moved = mode === 'reschedule';
  const forOther = apt.patientId !== app.me.id;
  const done = () => {
    app.clearDraft();
    router.reset('home');
  };
  return (
    <Screen
      bg="surface"
      footer={
        <Button full onClick={done}>
          {app.t('done')}
        </Button>
      }
    >
      <Hero icon={CircleCheck} tint="success" title={moved ? 'Your visit is moved' : 'You’re booked!'} body={moved ? 'Your old time is free again for someone else.' : forOther ? `${apt.patientName.split(' ')[0]}’s visit is confirmed. We’ll send reminders to you.` : 'We’ll remind you a day before and 2 hours before.'} />

      <div className="mx-auto mt-5 flex w-fit items-center gap-2 rounded-full bg-[var(--pa-success-bg)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--pa-success)]" role="status">
        <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
          <span className="pa-anim-pulse absolute inset-0 rounded-full bg-[var(--pa-success)]" />
          <span className="relative h-2.5 w-2.5 rounded-full bg-[var(--pa-success)]" />
        </span>
        The clinic can see your booking now
      </div>

      <div className="mt-5 overflow-hidden rounded-[24px] border border-[var(--pa-border)] bg-[var(--pa-bg)]">
        <div className="flex items-center gap-3.5 p-4">
          {d && <Avatar name={d.name} src={doctorPhoto(d)} size={56} square />}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[17px] font-bold">{apt.doctorName}</p>
            <p className="text-[14px] text-[var(--pa-text-2)]">{d ? specialtyLabel(d.specialty) : apt.type}</p>
          </div>
          <StatusPill status={apt.status} />
        </div>
        <div className="relative border-t border-dashed border-[var(--pa-border-strong)]">
          <span className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-[var(--pa-surface)]" aria-hidden="true" />
          <span className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-[var(--pa-surface)]" aria-hidden="true" />
        </div>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-3 p-4">
          <div>
            <dt className="text-[12px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]">Date</dt>
            <dd className="text-[16px] font-bold">{dayLabel(apt.date)}</dd>
          </div>
          <div>
            <dt className="text-[12px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]">Time</dt>
            <dd className="text-[16px] font-bold">{time12(apt.startTime)}</dd>
          </div>
          <div>
            <dt className="text-[12px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]">Where</dt>
            <dd className="text-[16px] font-bold">{d?.room ?? 'Front desk'}</dd>
          </div>
          <div>
            <dt className="text-[12px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]">Token</dt>
            <dd className="flex items-center gap-1.5 text-[16px] font-bold">
              <Ticket className="h-4 w-4 text-[var(--pa-primary-ink)]" aria-hidden="true" />
              {apt.tokenNo}
            </dd>
          </div>
          {forOther && (
            <div className="col-span-2">
              <dt className="text-[12px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]">For</dt>
              <dd className="text-[16px] font-bold">{apt.patientName}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Button variant="soft" size="md" icon={CalendarPlus} onClick={() => router.toast('Added to your calendar with 1-day and 1-hour alerts', 'success')}>
          Add to calendar
        </Button>
        <Button variant="soft" size="md" icon={Navigation} onClick={() => router.toast('Opening Google Maps…')}>
          Directions
        </Button>
      </div>
      <button type="button" onClick={() => router.push('appointment', { id: apt.id })} className="mx-auto mt-3 flex min-h-[44px] items-center gap-1 text-[15px] font-semibold text-[var(--pa-primary-ink)]">
        View visit details <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
      <p className="mt-2 text-center text-[13px] text-[var(--pa-text-3)]">Check in from the app when you arrive. It opens 1 hour before.</p>
    </Screen>
  );
}

export function BookSuccessRoute() {
  const p = useParams();
  const app = usePatientApp();
  const apt = p.id ? app.appointmentById(p.id) : undefined;
  return <BookSuccessView appointment={apt} mode={p.mode === 'reschedule' ? 'reschedule' : undefined} />;
}

/* ------------------------------------------------------------------ */
/* Waitlist                                                            */
/* ------------------------------------------------------------------ */

export function BookWaitlistView({ doctorId, done: forcedDone }: { doctorId: string; done?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const d = app.doctorById(doctorId);
  const [range, setRange] = useState<'3' | '7' | '14'>('7');
  const [part, setPart] = useState<'Any time' | 'Morning' | 'Afternoon' | 'Evening'>('Any time');
  const [note, setNote] = useState('');
  const [done, setDone] = useState(Boolean(forcedDone));
  const offer = app.clinic.waitlistOfferMinutes;
  const name = d?.name ?? 'the doctor';

  if (done) {
    return (
      <Screen bg="surface" footer={<Button full onClick={() => { app.clearDraft(); router.reset('home'); }}>{app.t('done')}</Button>}>
        <Hero icon={BellRing} tint="lilac" title="You’re on the waitlist" body={`If a time opens with ${name} in the next ${range} days, we’ll send you a notification right away.`} />
        <Card tone="lilac" className="mt-6">
          <ul className="space-y-3 text-[15px] leading-snug">
            <li className="flex gap-3">
              <Hourglass className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pa-ink-lilac)]" aria-hidden="true" />
              The time is held just for you for {offer} minutes. Tap the notification to book it.
            </li>
            <li className="flex gap-3">
              <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pa-ink-lilac)]" aria-hidden="true" />
              {part === 'Any time' ? 'Any time of day.' : `${part}s only.`} You can leave the waitlist from Visits.
            </li>
            <li className="flex gap-3">
              <HeartPulse className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pa-ink-lilac)]" aria-hidden="true" />
              The front desk can see your request too.
            </li>
          </ul>
        </Card>
        <Button variant="ghost" full className="mt-3" onClick={() => router.replace('book-slot')}>
          Book a later time meanwhile
        </Button>
      </Screen>
    );
  }

  return (
    <Screen
      back
      title="Waitlist"
      footer={
        <Button
          full
          icon={BellRing}
          onClick={() => {
            const to = addDaysISO(TODAY, Number(range));
            if (!app.offline) app.joinWaitlist(doctorId, TODAY, to, [part !== 'Any time' ? `Prefers ${part.toLowerCase()}` : '', note.trim()].filter(Boolean).join('. ') || undefined);
            router.haptic('success');
            setDone(true);
          }}
        >
          Notify me
        </Button>
      }
    >
      <h1 className="mb-1 text-[26px] font-bold leading-tight tracking-tight">Get an earlier time</h1>
      <p className="mb-4 text-[15px] leading-relaxed text-[var(--pa-text-2)]">People cancel every day. We’ll tell you the moment a time opens.</p>
      <DoctorLine doctor={d} />
      <h2 className="mb-2 text-[15px] font-bold">Within</h2>
      <Segmented label="Within" value={range} onChange={setRange} options={[{ value: '3', label: '3 days' }, { value: '7', label: '1 week' }, { value: '14', label: '2 weeks' }]} />
      <h2 className="mb-2 mt-5 text-[15px] font-bold">Best time of day</h2>
      <ChipRow label="Best time of day">
        {(['Any time', 'Morning', 'Afternoon', 'Evening'] as const).map((p) => (
          <Chip key={p} selected={part === p} onClick={() => setPart(p)}>
            {p}
          </Chip>
        ))}
      </ChipRow>
      <label htmlFor="wl-note" className="mb-2 mt-5 block text-[15px] font-bold">
        Note for the front desk <span className="font-normal text-[var(--pa-text-3)]">(optional)</span>
      </label>
      <TextArea id="wl-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: after 4 PM, school pickup before that" maxLength={200} />
      <Banner tone="sky" icon={Hourglass} className="mt-4">
        When a time opens, it’s held for you for {offer} minutes.
      </Banner>
    </Screen>
  );
}

export function BookWaitlistRoute() {
  const p = useParams();
  const app = usePatientApp();
  return <BookWaitlistView doctorId={p.doctorId ?? app.draft?.doctorId ?? 'doc-1'} />;
}

/* ------------------------------------------------------------------ */
/* Booking limit                                                       */
/* ------------------------------------------------------------------ */

export function BookLimitView({ doctorId, sample }: { doctorId: string; sample?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const samples = useSamples();
  const d = app.doctorById(doctorId);
  const patientId = app.draft?.patientId ?? app.activeId;
  const live = app.appointmentsFor(patientId).filter((a) => a.doctorId === doctorId && a.date >= TODAY && ['scheduled', 'confirmed'].includes(a.status));
  const list: Appointment[] = sample
    ? [0, 1, 2].map((i) => ({ ...samples.upcoming(), id: `sample-limit-${i}`, doctorId, doctorName: d?.name ?? '', date: addDaysISO(TODAY, 3 + i * 9), startTime: ['10:30', '11:15', '09:45'][i], reason: ['Asthma review', 'Spirometry follow-up', 'BP check'][i] }))
    : live;
  return (
    <Screen back title="" footer={<Button full onClick={() => router.tab('appointments')}>Manage my visits</Button>}>
      <Hero icon={CalendarX} tint="lemon" title={`You already have ${Math.max(list.length, MAX_ACTIVE_PER_DOCTOR)} visits booked`} body={`With ${d?.name ?? 'this doctor'}, you can hold up to ${MAX_ACTIVE_PER_DOCTOR} upcoming visits at a time. This keeps times fair for everyone. Change or cancel one to book another.`} />
      <SectionHeader title="Your upcoming visits" />
      <ListGroup>
        {list.map((a) => (
          <ListRow key={a.id} icon={CalendarCheck2} tint="mint" title={whenLabel(a.date, a.startTime)} subtitle={a.reason} onPress={() => router.push('appointment', { id: a.id })} />
        ))}
      </ListGroup>
      <Button variant="ghost" full className="mt-3" onClick={() => router.replace('book-doctor')}>
        See another doctor instead
      </Button>
    </Screen>
  );
}

export function BookLimitRoute() {
  const p = useParams();
  return <BookLimitView doctorId={p.doctorId ?? 'doc-1'} />;
}
