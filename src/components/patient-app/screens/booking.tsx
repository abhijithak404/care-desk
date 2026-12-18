'use client';

/**
 * B3 · Booking (hero flow): who → doctor → date & time → details → review
 * → success. Four visible steps; the slot is held for 3 minutes.
 * Confirm writes to the clinic web app (the booking appears on the web
 * calendar at once). Reschedule reuses the slot step via draft.rescheduleOf.
 */

import React from 'react';
import {
  Accessibility,
  BellRing,
  CalendarClock,
  CalendarX,
  Languages,
  Paperclip,
  Phone,
  Sunrise,
  Sun,
  Sunset,
  TriangleAlert,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { TODAY } from '@/lib/seed';
import { addDaysISO, formatMonth, parseISODate, WEEKDAY_SHORT } from '@/lib/dates';
import { MAX_ACTIVE_PER_DOCTOR, usePatientApp, type BookingDraft } from '../core/PatientAppContext';
import { useRouter } from '../core/router';
import type { RouteMap, ScreenSpec } from '../core/registry';
import {
  Avatar, Banner, Button, Checkbox, Chip, cx, EmptyState, IconTile, Screen, SectionHeader, Segmented, Select, Stepper, TextArea,
} from '../core/ui';
import { dayLabel, doctorPhoto, time12 } from '../core/format';
import { bookableTypes, HoldBar, NextSlotChip, specialtyLabel, whenLabel } from './booking-shared';
import { DoctorLine, ExitButton, useFlow, useSampleDraft } from './booking-flow';
import { BookLimitView, BookReviewView, BookSuccessRoute, BookSuccessView, BookWaitlistRoute, BookWaitlistView, BookLimitRoute } from './booking-confirm';

/* ------------------------------------------------------------------ */
/* Step 1 · Who                                                        */
/* ------------------------------------------------------------------ */

function BookWhoView({ sample }: { sample?: Partial<BookingDraft> }) {
  const app = usePatientApp();
  const router = useRouter();
  const flow = useFlow(sample);
  const { draft, doctor } = flow;
  return (
    <Screen
      back
      title="Book a visit"
      actions={<ExitButton flow={flow} />}
      footer={
        <Button full onClick={() => (draft.doctorId ? flow.goSlot(draft.doctorId, draft.patientId) : router.push('book-doctor'))}>
          {app.t('next')}
        </Button>
      }
    >
      <Stepper step={1} total={4} label="Who" />
      <h1 className="mb-1 text-[26px] font-bold leading-tight tracking-tight">Who is this visit for?</h1>
      <p className="mb-5 text-[15px] text-[var(--pa-text-2)]">You can book for yourself or your family.</p>
      <DoctorLine doctor={doctor} />
      <div role="radiogroup" aria-label="Who is this visit for" className="space-y-2.5">
        {app.profiles.map((p) => {
          const on = draft.patientId === p.patient.id;
          const allowed = p.kind === 'self' || p.link?.permissions.book !== false;
          return (
            <button
              key={p.patient.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={!allowed}
              onClick={() => {
                flow.update({ patientId: p.patient.id });
                router.haptic('light');
              }}
              className={cx('flex min-h-[72px] w-full items-center gap-3.5 rounded-[20px] border-2 p-3.5 text-left transition disabled:opacity-50', on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary-soft)]' : 'border-[var(--pa-border)] bg-[var(--pa-surface)]')}
            >
              <Avatar name={p.patient.fullName} size={48} ring={p.color} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-semibold">{p.kind === 'self' ? 'Me' : p.patient.fullName}</span>
                <span className="block text-[14px] text-[var(--pa-text-2)]">
                  {p.kind === 'self' ? p.patient.fullName : `${p.relationship} · ${p.patient.age} yrs`}
                  {!allowed && ' · ask them to allow booking'}
                </span>
              </span>
              <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary)]' : 'border-[var(--pa-border-strong)]')} aria-hidden="true">
                {on && <span className="h-2.5 w-2.5 rounded-full bg-[var(--pa-on-primary)]" />}
              </span>
            </button>
          );
        })}
      </div>
      <button type="button" onClick={() => router.push('family-add')} className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--pa-border-strong)] text-[15px] font-semibold text-[var(--pa-primary-ink)]">
        <Users className="h-5 w-5" aria-hidden="true" /> Add a family member
      </button>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Step 1b · Doctor                                                    */
/* ------------------------------------------------------------------ */

function BookDoctorView({ sample }: { sample?: Partial<BookingDraft> }) {
  const app = usePatientApp();
  const router = useRouter();
  const flow = useFlow(sample);
  const child = flow.profile.kind === 'minor';
  // Earliest across doctors, skipping any this person is already at the booking limit with.
  const earliest = app.doctors
    .filter((d) => d.acceptsOnlineBooking && (child || d.specialty !== 'Pediatrics') && app.activeBookingsWith(flow.draft.patientId, d.id) < MAX_ACTIVE_PER_DOCTOR)
    .map((d) => ({ doctor: d, next: app.doctorOnLeave(d.id).onLeave ? null : app.nextAvailable(d.id) }))
    .filter((x): x is { doctor: typeof x.doctor; next: { date: string; time: string } } => Boolean(x.next))
    .map((x) => ({ doctor: x.doctor, ...x.next }))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))[0];
  const atLimit = app.doctors.some((d) => app.activeBookingsWith(flow.draft.patientId, d.id) >= MAX_ACTIVE_PER_DOCTOR);
  const [choice, setChoice] = React.useState<string>(() => flow.draft.doctorId ?? (earliest ? 'any' : ''));
  const list = [...app.doctors.filter((d) => d.acceptsOnlineBooking)].sort((a, b) => (child ? Number(b.specialty === 'Pediatrics') - Number(a.specialty === 'Pediatrics') : 0));

  const next = () => {
    if (!choice) {
      router.toast('Pick a doctor to continue');
      return;
    }
    if (choice === 'any') {
      if (!earliest) {
        router.toast('No online times right now. Please call the clinic.', 'warn');
        return;
      }
      flow.update({ doctorId: earliest.doctor.id, date: earliest.date, time: earliest.time });
      flow.holdSlot(earliest.doctor.id, earliest.date, earliest.time);
      flow.goSlot(earliest.doctor.id, flow.draft.patientId);
      return;
    }
    flow.update({ doctorId: choice, date: undefined, time: undefined });
    flow.release();
    flow.goSlot(choice, flow.draft.patientId);
  };

  return (
    <Screen back title="Book a visit" actions={<ExitButton flow={flow} />} footer={<Button full onClick={next}>{app.t('next')}</Button>}>
      <Stepper step={1} total={4} label="Doctor" />
      <h1 className="mb-1 text-[26px] font-bold leading-tight tracking-tight">Who would you like to see?</h1>
      <p className="mb-5 text-[15px] text-[var(--pa-text-2)]">
        {flow.profile.kind === 'self' ? 'Not sure? Pick the earliest available doctor.' : `Booking for ${flow.profile.patient.fullName.split(' ')[0]}.`}
      </p>
      <div role="radiogroup" aria-label="Doctor" className="space-y-2.5">
        <button
          type="button"
          role="radio"
          aria-checked={choice === 'any'}
          disabled={!earliest}
          onClick={() => setChoice('any')}
          className={cx('flex min-h-[76px] w-full items-center gap-3.5 rounded-[20px] border-2 p-3.5 text-left disabled:opacity-60', choice === 'any' ? 'border-[var(--pa-primary)] bg-[var(--pa-primary-soft)]' : 'border-[var(--pa-border)] bg-[var(--pa-surface)]')}
        >
          <IconTile icon={Zap} tint="mint" size={48} className="rounded-full" />
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-semibold">Any available doctor</span>
            <span className="block text-[14px] text-[var(--pa-text-2)]">{earliest ? `Earliest: ${whenLabel(earliest.date, earliest.time)} · ${earliest.doctor.name}` : atLimit ? 'You already have visits booked with the other doctors' : 'No online times right now'}</span>
          </span>
          <Radio on={choice === 'any'} />
        </button>
        <p className="pt-3 text-[13px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]">Or choose a doctor</p>
        {list.map((d) => {
          const on = choice === d.id;
          const leave = app.doctorOnLeave(d.id);
          return (
            <button
              key={d.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setChoice(d.id)}
              className={cx('flex w-full items-start gap-3.5 rounded-[20px] border-2 p-3.5 text-left', on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary-soft)]' : 'border-[var(--pa-border)] bg-[var(--pa-surface)]')}
            >
              <Avatar name={d.name} src={doctorPhoto(d)} size={52} square />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-semibold">{d.name}</span>
                <span className="block text-[14px] text-[var(--pa-text-2)]">
                  {specialtyLabel(d.specialty)}
                  {child && d.specialty === 'Pediatrics' && <span className="font-semibold text-[var(--pa-ink-sky)]"> · Best for children</span>}
                </span>
                <NextSlotChip className="mt-2" next={leave.onLeave ? null : app.nextAvailable(d.id)} leaveUntil={leave.onLeave ? leave.until : undefined} />
              </span>
              <Radio on={on} />
            </button>
          );
        })}
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Step 2 · Date & time (also reschedule)                              */
/* ------------------------------------------------------------------ */

function Radio({ on }: { on: boolean }) {
  return (
    <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary)]' : 'border-[var(--pa-border-strong)]')} aria-hidden="true">
      {on && <span className="h-2.5 w-2.5 rounded-full bg-[var(--pa-on-primary)]" />}
    </span>
  );
}

const PART_ICON = { Morning: Sunrise, Afternoon: Sun, Evening: Sunset } as const;

function BookSlotView({ sample, forceEmpty }: { sample?: Partial<BookingDraft>; forceEmpty?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const flow = useFlow(sample);
  const { draft, doctor, resched } = flow;
  const doctorId = draft.doctorId ?? '';
  const exclude = draft.rescheduleOf;
  const horizon = Math.min(14, app.clinic.bookingHorizonDays);
  const days = Array.from({ length: horizon }, (_, i) => {
    const date = addDaysISO(TODAY, i);
    const slots = doctorId && !forceEmpty ? app.freeSlots(doctorId, date, draft.type, exclude) : [];
    const leave = doctorId ? app.doctorOnLeave(doctorId, date).onLeave : false;
    const holiday = app.holidays.some((h) => h.date === date);
    const off = doctor ? !doctor.availability.find((a) => a.weekday === parseISODate(date).getDay())?.enabled : false;
    return { date, slots, why: holiday ? 'Closed' : leave ? 'Leave' : off ? 'Off' : slots.length ? '' : 'Full' };
  });
  const firstOpen = days.find((d) => d.slots.length);
  const date = draft.date && days.some((d) => d.date === draft.date && d.slots.length) ? draft.date : firstOpen?.date ?? TODAY;
  const day = days.find((d) => d.date === date) ?? days[0];
  const earliestKey = firstOpen ? `${firstOpen.date} ${firstOpen.slots[0]?.time}` : '';
  const dup = !exclude && doctorId ? app.duplicateFor(draft.patientId, doctorId, date) : undefined;
  const parts = (['Morning', 'Afternoon', 'Evening'] as const).map((p) => ({ part: p, slots: day.slots.filter((s) => s.part === p) })).filter((g) => g.slots.length);
  const chosen = draft.time && draft.date === date ? draft.time : undefined;

  const pick = (time: string) => {
    if (resched && resched.date === date && resched.startTime === time) return;
    const ok = flow.holdSlot(doctorId, date, time);
    if (!ok) {
      router.haptic('warning');
      router.toast('That time was just booked. Please pick another.', 'warn');
      return;
    }
    flow.update({ date, time });
    router.haptic('light');
  };

  const footer = (
    <div>
      {chosen && (
        <p className="mb-2 text-center text-[14px] text-[var(--pa-text-2)]">
          <span className="font-semibold text-[var(--pa-text)]">{whenLabel(date, chosen)}</span>
          {doctor && ` with ${doctor.name}`}
        </p>
      )}
      <Button full disabled={!chosen} onClick={() => router.push(exclude ? 'book-review' : 'book-details')}>
        {chosen ? (exclude ? 'Review new time' : app.t('next')) : 'Pick a time'}
      </Button>
    </div>
  );

  return (
    <Screen back title={exclude ? 'Change time' : 'Book a visit'} actions={<ExitButton flow={flow} />} footer={firstOpen ? footer : undefined}>
      {!exclude && <Stepper step={2} total={4} label="Date and time" />}
      <h1 className="mb-4 text-[26px] font-bold leading-tight tracking-tight">{exclude ? 'Pick a new time' : 'When suits you?'}</h1>
      <DoctorLine doctor={doctor} onChange={exclude ? undefined : () => router.push('book-doctor')} />

      {resched && (
        <div className="mb-4 flex items-center gap-3 rounded-2xl bg-[var(--pa-surface-2)] px-3.5 py-3">
          <CalendarClock className="h-5 w-5 shrink-0 text-[var(--pa-text-2)]" aria-hidden="true" />
          <p className="text-[14px] leading-snug">
            Now booked: <span className="font-semibold">{whenLabel(resched.date, resched.startTime)}</span>
            <span className="block text-[13px] text-[var(--pa-text-2)]">It stays yours until you confirm a new time.</span>
          </p>
        </div>
      )}

      {flow.hold && flow.draft.time && <HoldBar seconds={flow.seconds} time={flow.draft.time} extended={flow.hold.extended} onExtend={flow.extend} />}

      {!firstOpen ? (
        <EmptyState
          icon={CalendarX}
          tint="lemon"
          title="No online times in the next 2 weeks"
          body="Join the waitlist and we’ll tell you as soon as a time opens. Or call the front desk."
          action={
            <div className="flex flex-col gap-2">
              <Button full icon={BellRing} onClick={() => router.push('book-waitlist', { doctorId })}>
                Join the waitlist
              </Button>
              <a href={`tel:${app.clinic.phone.replace(/\s/g, '')}`} className="inline-flex min-h-[48px] items-center justify-center gap-2 text-[15px] font-semibold text-[var(--pa-primary-ink)]">
                <Phone className="h-4 w-4" aria-hidden="true" /> Call the clinic
              </a>
            </div>
          }
        />
      ) : (
        <>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-[16px] font-bold">{formatMonth(date)}</h2>
            <span className="text-[13px] text-[var(--pa-text-3)]">Next {horizon} days</span>
          </div>
          <div className="pa-scroll -mx-5 flex gap-2 overflow-x-auto px-5 pb-2" role="radiogroup" aria-label="Date">
            {days.map((d) => {
              const on = d.date === date;
              const dis = !d.slots.length;
              const wd = WEEKDAY_SHORT[parseISODate(d.date).getDay()];
              return (
                <button
                  key={d.date}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={dis}
                  aria-label={`${dayLabel(d.date)}${dis ? `, ${d.why === 'Full' ? 'fully booked' : d.why === 'Off' ? 'doctor not working' : d.why === 'Leave' ? 'doctor on leave' : 'clinic closed'}` : `, ${d.slots.length} times free`}`}
                  onClick={() => {
                    flow.update({ date: d.date, time: undefined });
                    flow.release();
                    router.haptic('light');
                  }}
                  className={cx(
                    'flex h-[84px] w-[58px] shrink-0 flex-col items-center justify-center rounded-[18px] border transition',
                    on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary)] text-[var(--pa-on-primary)] shadow-[var(--pa-shadow)]' : 'border-[var(--pa-border)] bg-[var(--pa-surface)]',
                    dis && 'border-dashed bg-transparent opacity-55'
                  )}
                >
                  <span className={cx('text-[12px] font-semibold', on ? 'opacity-90' : 'text-[var(--pa-text-3)]')}>{d.date === TODAY ? 'Today' : wd}</span>
                  <span className="text-[22px] font-bold leading-tight tabular-nums">{parseISODate(d.date).getDate()}</span>
                  {dis ? (
                    <span className="text-[12px] text-[var(--pa-text-3)]">{d.why}</span>
                  ) : (
                    <span className={cx('mt-1 h-1.5 w-1.5 rounded-full', on ? 'bg-[var(--pa-on-primary)]' : 'bg-[var(--pa-primary)]')} aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          {dup && (
            <Banner
              tone="warn"
              icon={TriangleAlert}
              className="mt-3"
              title={`${flow.profile.kind === 'self' ? 'You already have' : `${flow.profile.patient.fullName.split(' ')[0]} already has`} a visit this day`}
              action={
                <button type="button" onClick={() => router.push('appointment', { id: dup.id })} className="text-[14px] font-bold text-[var(--pa-primary-ink)]">
                  View that visit
                </button>
              }
            >
              {dup.doctorName} at {time12(dup.startTime)}. Book another only if you need a second visit.
            </Banner>
          )}

          {parts.map((g) => {
            const Icon = PART_ICON[g.part];
            return (
              <section key={g.part} aria-label={g.part}>
                <h3 className="mb-3.5 mt-5 flex items-center gap-2 text-[14px] font-bold text-[var(--pa-text-2)]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {g.part}
                  <span className="font-normal text-[var(--pa-text-3)]">· {g.slots.length} free</span>
                </h3>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={`${g.part} times`}>
                  {g.slots.map((s) => {
                    const on = chosen === s.time;
                    const isEarliest = `${date} ${s.time}` === earliestKey;
                    const isCurrent = resched && resched.date === date && resched.startTime === s.time;
                    return (
                      <button
                        key={s.time}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        disabled={isCurrent}
                        onClick={() => pick(s.time)}
                        className={cx(
                          'relative flex h-12 items-center justify-center rounded-[14px] border text-[15px] font-semibold tabular-nums transition active:scale-95',
                          on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary)] text-[var(--pa-on-primary)]' : isEarliest ? 'border-[var(--pa-primary)] bg-[var(--pa-primary-soft)] text-[var(--pa-primary-ink)]' : 'border-[var(--pa-border-strong)] bg-[var(--pa-surface)]',
                          isCurrent && 'border-dashed bg-[var(--pa-surface-2)] text-[var(--pa-text-3)]'
                        )}
                      >
                        {time12(s.time)}
                        {(isEarliest || isCurrent) && (
                          <span className={cx('absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-px text-[11px] font-bold leading-[16px]', isCurrent ? 'bg-[var(--pa-surface-2)] text-[var(--pa-text-2)] ring-1 ring-[var(--pa-border-strong)]' : 'bg-[var(--pa-primary)] text-[var(--pa-on-primary)]')}>
                            {isCurrent ? 'Current' : 'Earliest'}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {!exclude && (
            <button type="button" onClick={() => router.push('book-waitlist', { doctorId })} className="mt-6 flex w-full items-center gap-3 rounded-[20px] border border-dashed border-[var(--pa-border-strong)] p-3.5 text-left">
              <IconTile icon={BellRing} tint="lilac" size={40} className="rounded-full" />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">Want an earlier time?</span>
                <span className="block text-[13px] text-[var(--pa-text-2)]">Join the waitlist and we’ll tell you if one opens.</span>
              </span>
            </button>
          )}
        </>
      )}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Step 3 · Details                                                    */
/* ------------------------------------------------------------------ */

const REASONS: Record<string, string[]> = {
  'General Medicine': ['Fever', 'Cough or cold', 'BP check', 'Sugar check', 'Stomach upset', 'Body ache', 'Routine check-up'],
  Pediatrics: ['Fever', 'Cough or cold', 'Vaccination', 'Growth check', 'Rash', 'Not eating well'],
  Cardiology: ['BP review', 'Chest discomfort', 'Palpitations', 'ECG review', 'Breathless on walking'],
};
const SINCE = ['Today', '2–3 days', 'About a week', 'Longer'];
const LANGS = ['Hindi', 'Kannada', 'Tamil', 'Telugu', 'Malayalam', 'Marathi', 'Bengali'];

function BookDetailsView({ sample, holdSeconds }: { sample?: Partial<BookingDraft>; holdSeconds?: number }) {
  const app = usePatientApp();
  const router = useRouter();
  const flow = useFlow(sample, holdSeconds);
  const { draft, doctor } = flow;
  const types = bookableTypes(doctor);
  const reasons = REASONS[doctor?.specialty ?? 'General Medicine'] ?? REASONS['General Medicine'];
  const interp = draft.needs.find((n) => n.startsWith('Interpreter'));
  const toggleNeed = (n: string, on: boolean) => flow.update({ needs: on ? [...draft.needs.filter((x) => !x.startsWith(n.split(':')[0])), n] : draft.needs.filter((x) => !x.startsWith(n.split(':')[0])) });
  const who = flow.profile.kind === 'self' ? 'you' : flow.profile.patient.fullName.split(' ')[0];

  return (
    <Screen back title="Book a visit" actions={<ExitButton flow={flow} />} footer={<Button full onClick={() => router.push('book-review')}>{app.t('next')}</Button>}>
      <Stepper step={3} total={4} label="Details" />
      <h1 className="mb-1 text-[26px] font-bold leading-tight tracking-tight">What’s the visit for?</h1>
      <p className="mb-4 text-[15px] text-[var(--pa-text-2)]">All optional. It helps the doctor prepare.</p>
      {flow.hold && draft.time && <HoldBar seconds={flow.seconds} time={draft.time} extended={flow.hold.extended} onExtend={flow.extend} />}

      <h2 className="mb-2 text-[15px] font-bold">Type of visit</h2>
      <Segmented label="Type of visit" value={draft.type} onChange={(type) => flow.update({ type })} options={types.map((t) => ({ value: t, label: t }))} />

      <h2 className="mb-2 mt-5 text-[15px] font-bold">Reason</h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Common reasons">
        {reasons.map((r) => {
          const on = draft.reasonChips.includes(r);
          return (
            <Chip key={r} selected={on} onClick={() => flow.update({ reasonChips: on ? draft.reasonChips.filter((x) => x !== r) : [...draft.reasonChips, r] })}>
              {r}
            </Chip>
          );
        })}
      </div>
      <label htmlFor="bk-reason" className="sr-only">
        Tell the doctor more
      </label>
      <TextArea id="bk-reason" className="mt-3 min-h-[88px]" placeholder={`Tell the doctor more, in your words (optional)`} value={draft.reason} onChange={(e) => flow.update({ reason: e.target.value })} maxLength={300} />

      <h2 className="mb-2 mt-5 text-[15px] font-bold">Since when?</h2>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Since when">
        {SINCE.map((s) => (
          <Chip key={s} role="radio" aria-checked={draft.symptoms === s} selected={draft.symptoms === s} onClick={() => flow.update({ symptoms: draft.symptoms === s ? '' : s })}>
            {s}
          </Chip>
        ))}
      </div>

      <h2 className="mb-2 mt-5 text-[15px] font-bold">Photos or reports</h2>
      {draft.attachments.length > 0 && (
        <ul className="mb-2 space-y-2">
          {draft.attachments.map((a) => (
            <li key={a} className="flex items-center gap-3 rounded-2xl bg-[var(--pa-surface-2)] py-1.5 pl-3 pr-1">
              <Paperclip className="h-4 w-4 text-[var(--pa-text-2)]" aria-hidden="true" />
              <span className="flex-1 truncate text-[14px] font-semibold">{a}</span>
              <button type="button" aria-label={`Remove ${a}`} onClick={() => flow.update({ attachments: draft.attachments.filter((x) => x !== a) })} className="flex h-10 w-10 items-center justify-center rounded-full">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button
        variant="outline"
        size="md"
        full
        icon={Paperclip}
        onClick={() => {
          const name = draft.attachments.length % 2 ? `Old report ${draft.attachments.length + 1}.pdf` : `Photo ${draft.attachments.length + 1}.jpg`;
          flow.update({ attachments: [...draft.attachments, name] });
          router.toast('Attached. Only the clinic can see it.', 'success');
        }}
      >
        Add a photo or report
      </Button>

      <SectionHeader title={`Anything ${who === 'you' ? 'you' : who} need${who === 'you' ? '' : 's'}?`} className="mt-6" />
      <div className="rounded-[20px] border border-[var(--pa-border)] bg-[var(--pa-surface)] px-4 py-1">
        <Checkbox checked={draft.needs.includes('Wheelchair access')} onChange={(v) => toggleNeed('Wheelchair access', v)} label={<span className="inline-flex items-center gap-2"><Accessibility className="h-4 w-4 text-[var(--pa-ink-sky)]" aria-hidden="true" />Wheelchair access</span>} description="We’ll keep a wheelchair ready at the entrance." />
        <Checkbox checked={Boolean(interp)} onChange={(v) => toggleNeed('Interpreter: Hindi', v)} label={<span className="inline-flex items-center gap-2"><Languages className="h-4 w-4 text-[var(--pa-ink-lilac)]" aria-hidden="true" />An interpreter</span>} />
        {interp && (
          <div className="mb-3 ml-9">
            <label htmlFor="bk-lang" className="sr-only">
              Interpreter language
            </label>
            <Select id="bk-lang" value={interp.split(': ')[1]} onChange={(e) => toggleNeed(`Interpreter: ${e.target.value}`, true)}>
              {LANGS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </Select>
          </div>
        )}
        <Checkbox checked={draft.needs.includes('Bringing a child')} onChange={(v) => toggleNeed('Bringing a child', v)} label={<span className="inline-flex items-center gap-2"><Users className="h-4 w-4 text-[var(--pa-ink-peach)]" aria-hidden="true" />Bringing a child along</span>} />
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Routes & gallery                                                    */
/* ------------------------------------------------------------------ */

function Sampled({ view, over, holdSeconds, extra }: { view: 'who' | 'doctor' | 'slot' | 'details' | 'review'; over?: Partial<BookingDraft>; holdSeconds?: number; extra?: { state?: 'taken' | 'offline' | 'expired' } }) {
  const sample = useSampleDraft(over);
  if (view === 'who') return <BookWhoView sample={{ ...sample, date: undefined, time: undefined, ...over }} />;
  if (view === 'doctor') return <BookDoctorView sample={{ ...sample, doctorId: undefined, date: undefined, time: undefined, ...over }} />;
  if (view === 'slot') return <BookSlotView sample={sample} />;
  if (view === 'details') return <BookDetailsView sample={sample} holdSeconds={holdSeconds} />;
  return <BookReviewView sample={sample} holdSeconds={holdSeconds} state={extra?.state} />;
}

function DuplicateSample() {
  const app = usePatientApp();
  const s = useSamples2();
  const apt = s ?? app.upcoming[0];
  return <BookSlotView sample={{ patientId: app.me.id, doctorId: apt?.doctorId ?? 'doc-1', date: apt?.date }} />;
}
/** An upcoming visit of the account holder, if any (for the duplicate-guard frame). */
function useSamples2() {
  const app = usePatientApp();
  return app.appointmentsFor(app.me.id).find((a) => a.date > TODAY && ['scheduled', 'confirmed'].includes(a.status));
}

function RescheduleSample() {
  const app = usePatientApp();
  const apt = useSamples2();
  const n = app.nextAvailable(apt?.doctorId ?? 'doc-1');
  return <BookSlotView sample={{ patientId: app.me.id, doctorId: apt?.doctorId ?? 'doc-1', rescheduleOf: apt?.id, type: apt?.type ?? 'Consultation', date: apt?.date ?? n?.date }} />;
}

function NoSlotsSample() {
  const app = usePatientApp();
  return <BookSlotView sample={{ patientId: app.me.id, doctorId: 'doc-2' }} forceEmpty />;
}

export const bookingRoutes: RouteMap = {
  'book-who': () => <BookWhoView />,
  'book-doctor': () => <BookDoctorView />,
  'book-slot': () => <BookSlotView />,
  'book-details': () => <BookDetailsView />,
  'book-review': () => <BookReviewView />,
  'book-success': BookSuccessRoute,
  'book-waitlist': BookWaitlistRoute,
  'book-limit': BookLimitRoute,
};

export const bookingScreens: ScreenSpec[] = [
  { id: 'book-who', module: 'booking', name: 'Booking 1 · Who is it for', note: 'You or a family member; the person you are viewing is preselected.', route: 'book-who', render: () => <Sampled view="who" over={{ doctorId: 'doc-1' }} /> },
  { id: 'book-doctor', module: 'booking', name: 'Booking 1 · Choose a doctor', note: '“Any available doctor” jumps straight to the earliest time; each doctor shows their next free slot.', route: 'book-doctor', render: () => <Sampled view="doctor" over={{ patientId: 'pat-fam-1' }} /> },
  { id: 'book-slot', module: 'booking', name: 'Booking 2 · Date & time', note: '14-day strip (full/leave/closed days dimmed), times by part of day, “Earliest” highlighted, slot held for 3 minutes.', route: 'book-slot', render: () => <Sampled view="slot" over={{ patientId: 'pat-fam-2', doctorId: 'doc-1' }} />, hero: true },
  { id: 'book-slot-duplicate', module: 'booking', name: 'Booking 2 · Duplicate guard', note: 'Warns when the same person already has a visit with this doctor that day.', route: 'book-slot', render: () => <DuplicateSample /> },
  { id: 'book-slot-none', module: 'booking', name: 'Booking 2 · No times free', note: 'When nothing fits, offers the waitlist or a call to the front desk.', route: 'book-slot', render: () => <NoSlotsSample /> },
  { id: 'book-details', module: 'booking', name: 'Booking 3 · Details', note: 'Visit type, reason chips + own words, since when, attachments and access needs. All optional.', route: 'book-details', render: () => <Sampled view="details" over={{ reasonChips: ['Cough or cold'], symptoms: 'About a week', needs: ['Interpreter: Kannada'] }} /> },
  { id: 'book-review', module: 'booking', name: 'Booking 4 · Review & confirm', note: 'One summary with fee, cancellation rule and what the clinic will see; hold countdown on top.', route: 'book-review', render: () => <Sampled view="review" over={{ reasonChips: ['Cough or cold'], reason: 'Dry cough at night, inhaler helps a little.', symptoms: 'About a week' }} />, hero: true },
  { id: 'book-hold-low', module: 'booking', name: 'Booking · hold running out', note: 'Under a minute left: the bar turns amber and offers +3 minutes once.', route: 'book-details', render: () => <Sampled view="details" holdSeconds={42} /> },
  { id: 'book-expired', module: 'booking', name: 'Booking · hold expired', note: 'The held time was released; try to hold it again or pick another, details kept.', route: 'book-review', render: () => <Sampled view="review" holdSeconds={0} extra={{ state: 'expired' }} /> },
  { id: 'book-taken', module: 'booking', name: 'Booking · slot taken', note: '“That time was just booked.” Three nearest openings, without losing any details.', route: 'book-review', render: () => <Sampled view="review" over={{ reasonChips: ['Fever'] }} extra={{ state: 'taken' }} /> },
  { id: 'book-offline', module: 'booking', name: 'Booking · no network', note: 'Inputs are kept and retry is safe: one tap never creates two bookings.', route: 'book-review', render: () => <Sampled view="review" over={{ reasonChips: ['Fever'] }} extra={{ state: 'offline' }} /> },
  { id: 'book-success', module: 'booking', name: 'Booking · confirmed', note: 'Check animation, token, “The clinic can see your booking now”, calendar and directions.', route: 'book-success', render: () => <BookSuccessView />, hero: true },
  { id: 'book-reschedule', module: 'booking', name: 'Reschedule · pick a new time', note: 'Same slot picker; the current time is marked and stays booked until the new one is confirmed.', route: 'book-slot', render: () => <RescheduleSample /> },
  { id: 'book-reschedule-review', module: 'booking', name: 'Reschedule · confirm', note: 'Old and new time side by side; the old time is released on confirm.', route: 'book-review', render: () => <RescheduleReviewSample /> },
  { id: 'book-reschedule-done', module: 'booking', name: 'Reschedule · done', note: 'Moved; the web calendar shows the new time and the old one is free again.', route: 'book-success', render: () => <BookSuccessView mode="reschedule" /> },
  { id: 'book-waitlist', module: 'booking', name: 'Waitlist · join', note: '“Notify me if an earlier slot opens” with a date range and time of day.', route: 'book-waitlist', routeParams: { doctorId: 'doc-2' }, render: () => <BookWaitlistView doctorId="doc-2" /> },
  { id: 'book-waitlist-done', module: 'booking', name: 'Waitlist · joined', note: 'Explains the 10-minute hold on an offered slot.', route: 'book-waitlist', routeParams: { doctorId: 'doc-2' }, render: () => <BookWaitlistView doctorId="doc-2" done /> },
  { id: 'book-limit', module: 'booking', name: 'Booking limit reached', note: 'Three upcoming visits with one doctor is the limit; links to manage them.', route: 'book-limit', routeParams: { doctorId: 'doc-1' }, render: () => <BookLimitView doctorId="doc-1" sample /> },
];

function RescheduleReviewSample() {
  const app = usePatientApp();
  const apt = useSamples2();
  const doctorId = apt?.doctorId ?? 'doc-1';
  const n = app.nextAvailable(doctorId, addDaysISO(TODAY, 2));
  return <BookReviewView sample={{ patientId: app.me.id, doctorId, rescheduleOf: apt?.id, type: apt?.type ?? 'Consultation', date: n?.date, time: n?.time }} />;
}
