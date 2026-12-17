'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Building2, Clock, FileText, MessageSquare, Save, ShieldCheck, Undo2 } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { Alert, Card, CardHeader, FieldError, FieldLabel, Segmented, cx } from '@/components/ui/primitives';
import { WEEKDAY_SHORT, WEEKDAY_NAMES, formatTime12 } from '@/lib/dates';
import { ClinicSettings } from '@/types/clinic';
import { NumberField, ReadOnlyNotice, SectionIntro, TextField, formatMinutes } from './shared';

type Errors = Partial<Record<keyof ClinicSettings, string>>;

const TIMEZONES = [
  'Asia/Kolkata',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Singapore',
  'Australia/Sydney',
];
const LANGUAGES = ['English', 'Spanish', 'French', 'German', 'Hindi', 'Arabic', 'Portuguese'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function inRange(v: number, min: number, max: number) {
  return Number.isFinite(v) && Number.isInteger(v) && v >= min && v <= max;
}

function validate(s: ClinicSettings): Errors {
  const e: Errors = {};
  if (!s.name.trim()) e.name = 'Enter the clinic name.';
  if (!s.address.trim()) e.address = 'Enter the clinic address.';
  if (!s.phone.trim()) e.phone = 'Enter a phone number patients can call.';
  else if (!/^[+()\d\s-]{7,}$/.test(s.phone.trim())) e.phone = 'Use digits, spaces, +, ( ) or - only.';
  if (!EMAIL_RE.test(s.email.trim())) e.email = 'Enter a valid email address.';
  if (s.workingDays.length === 0) e.workingDays = 'Pick at least one working day.';
  if (!s.openTime) e.openTime = 'Set an opening time.';
  if (!s.closeTime) e.closeTime = 'Set a closing time.';
  else if (s.openTime && s.openTime >= s.closeTime) e.closeTime = 'Closing time must be after opening time.';
  if (!inRange(s.cancellationCutoffMin, 0, 2880)) e.cancellationCutoffMin = 'Between 0 and 2880 minutes.';
  if (!inRange(s.noShowGraceMin, 0, 120)) e.noShowGraceMin = 'Between 0 and 120 minutes.';
  if (!inRange(s.lateArrivalMin, 0, 120)) e.lateArrivalMin = 'Between 0 and 120 minutes.';
  if (!inRange(s.waitAmberMin, 1, 240)) e.waitAmberMin = 'Between 1 and 240 minutes.';
  if (!inRange(s.waitRedMin, 1, 480)) e.waitRedMin = 'Between 1 and 480 minutes.';
  else if (Number.isFinite(s.waitAmberMin) && s.waitRedMin <= s.waitAmberMin) e.waitRedMin = 'Red must be later than amber.';
  if (!inRange(s.noShowFlagThreshold, 1, 20)) e.noShowFlagThreshold = 'Between 1 and 20 no-shows.';
  if (!inRange(s.bookingHorizonDays, 1, 365)) e.bookingHorizonDays = 'Between 1 and 365 days.';
  if (!inRange(s.minBookingNoticeMin, 0, 2880)) e.minBookingNoticeMin = 'Between 0 and 2880 minutes.';
  if (!inRange(s.waitlistOfferMinutes, 1, 120)) e.waitlistOfferMinutes = 'Between 1 and 120 minutes.';
  if (!inRange(s.sessionTimeoutMin, 5, 240)) e.sessionTimeoutMin = 'Between 5 and 240 minutes.';
  if (s.prescriptionHeader.length > 120) e.prescriptionHeader = 'Keep the header under 120 characters.';
  if (s.prescriptionFooter.length > 240) e.prescriptionFooter = 'Keep the footer under 240 characters.';
  if (s.outOfHoursAutoReply.length > 500) e.outOfHoursAutoReply = 'Keep the auto-reply under 500 characters.';
  return e;
}

function changedKeys(a: ClinicSettings, b: ClinicSettings): (keyof ClinicSettings)[] {
  return (Object.keys(a) as (keyof ClinicSettings)[]).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
}

export function ClinicProfileSection({ onDirtyChange }: { onDirtyChange?: (dirty: boolean) => void }) {
  const { settings, permissions, updateSettings } = useClinic();
  const canEdit = permissions.canManageSettings;
  const [draft, setDraft] = useState<ClinicSettings>(settings);
  const [base, setBase] = useState<ClinicSettings>(settings);
  const [touched, setTouched] = useState<Set<keyof ClinicSettings>>(new Set());
  const [submitted, setSubmitted] = useState(false);

  const changes = useMemo(() => changedKeys(draft, settings), [draft, settings]);
  const dirty = changes.length > 0;

  // Pick up outside changes (e.g. demo reset) when the user has nothing pending.
  if (settings !== base) {
    setBase(settings);
    if (changedKeys(draft, base).length === 0) setDraft(settings);
  }

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const errors = useMemo(() => validate(draft), [draft]);
  const errorList = Object.entries(errors) as [keyof ClinicSettings, string][];
  const show = (k: keyof ClinicSettings) => (submitted || touched.has(k) ? errors[k] : undefined);
  const touch = (k: keyof ClinicSettings) => () => setTouched((prev) => new Set(prev).add(k));
  const set = <K extends keyof ClinicSettings>(k: K, v: ClinicSettings[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const save = () => {
    setSubmitted(true);
    if (errorList.length) {
      document.getElementById(`cs-${errorList[0][0]}`)?.focus();
      return;
    }
    const patch: Partial<ClinicSettings> = {};
    changes.forEach((k) => {
      (patch as Record<string, unknown>)[k] = draft[k];
    });
    updateSettings(patch);
    setSubmitted(false);
    setTouched(new Set());
  };

  const discard = () => {
    setDraft(settings);
    setSubmitted(false);
    setTouched(new Set());
  };

  const disabled = !canEdit;

  return (
    <div className="space-y-5 pb-24">
      <SectionIntro
        title="Clinic profile & policies"
        description="How the clinic appears to patients, when it is open and the rules the schedule follows."
      />
      {!canEdit && <ReadOnlyNotice>You can view these settings. Only an administrator can change them.</ReadOnlyNotice>}

      {submitted && errorList.length > 0 && (
        <Alert tone="rose" icon={AlertTriangle}>
          <p className="font-semibold">Fix {errorList.length === 1 ? 'this field' : `these ${errorList.length} fields`} before saving:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {errorList.map(([k, msg]) => (
              <li key={k}>
                <a href={`#cs-${k}`} className="underline underline-offset-2">
                  {msg}
                </a>
              </li>
            ))}
          </ul>
        </Alert>
      )}

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="space-y-5"
      >
        <Card>
          <CardHeader icon={Building2} title="Clinic details" description="Shown on prescriptions, messages and the patient app." />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <TextField id="cs-name" label="Clinic name" required value={draft.name} onChange={(v) => set('name', v)} onBlur={touch('name')} error={show('name')} disabled={disabled} />
            <TextField id="cs-tagline" label="Tagline" value={draft.tagline} onChange={(v) => set('tagline', v)} disabled={disabled} />
            <TextField id="cs-address" label="Address" required className="md:col-span-2" value={draft.address} onChange={(v) => set('address', v)} onBlur={touch('address')} error={show('address')} disabled={disabled} />
            <TextField id="cs-phone" label="Phone" type="tel" required value={draft.phone} onChange={(v) => set('phone', v)} onBlur={touch('phone')} error={show('phone')} disabled={disabled} />
            <TextField id="cs-email" label="Email" type="email" required value={draft.email} onChange={(v) => set('email', v)} onBlur={touch('email')} error={show('email')} disabled={disabled} />
            <TextField id="cs-website" label="Website" value={draft.website} onChange={(v) => set('website', v)} disabled={disabled} placeholder="example.clinic" />
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <FieldLabel htmlFor="cs-timezone">Time zone</FieldLabel>
                <select id="cs-timezone" className="field" value={draft.timezone} disabled={disabled} onChange={(e) => set('timezone', e.target.value)}>
                  {(TIMEZONES.includes(draft.timezone) ? TIMEZONES : [draft.timezone, ...TIMEZONES]).map((tz) => (
                    <option key={tz} value={tz}>
                      {tz.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <FieldLabel htmlFor="cs-language">Language</FieldLabel>
                <select id="cs-language" className="field" value={draft.language} disabled={disabled} onChange={(e) => set('language', e.target.value)}>
                  {(LANGUAGES.includes(draft.language) ? LANGUAGES : [draft.language, ...LANGUAGES]).map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader icon={Clock} title="Working days & hours" description="Clinic-wide opening hours. Each doctor’s own availability sits inside these." />
          <fieldset aria-describedby={show('workingDays') ? 'cs-workingDays-error' : undefined}>
            <legend className="mb-2 text-sm font-semibold text-[var(--text-primary)]">Working days</legend>
            <div className="flex flex-wrap gap-2" id="cs-workingDays" tabIndex={-1}>
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const on = draft.workingDays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={disabled}
                    aria-pressed={on}
                    aria-label={WEEKDAY_NAMES[d]}
                    onClick={() => {
                      set('workingDays', on ? draft.workingDays.filter((x) => x !== d) : [...draft.workingDays, d].sort());
                      touch('workingDays')();
                    }}
                    className={cx('chip h-9 min-w-[3.25rem] justify-center', on && 'chip-on', disabled && 'cursor-not-allowed opacity-70')}
                  >
                    {WEEKDAY_SHORT[d]}
                  </button>
                );
              })}
            </div>
            <FieldError id="cs-workingDays-error">{show('workingDays')}</FieldError>
          </fieldset>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:max-w-md">
            <TextField id="cs-openTime" label="Opens" type="time" value={draft.openTime} onChange={(v) => set('openTime', v)} onBlur={touch('openTime')} error={show('openTime')} disabled={disabled} />
            <TextField id="cs-closeTime" label="Closes" type="time" value={draft.closeTime} onChange={(v) => set('closeTime', v)} onBlur={touch('closeTime')} error={show('closeTime')} disabled={disabled} />
          </div>
          {!errors.closeTime && !errors.workingDays && (
            <p className="mt-3 text-xs text-[var(--text-muted)]">
              Open {draft.workingDays.length} day{draft.workingDays.length === 1 ? '' : 's'} a week, {formatTime12(draft.openTime)} – {formatTime12(draft.closeTime)}.
            </p>
          )}
        </Card>

        <Card>
          <CardHeader icon={FileText} title="Letterhead & prescription" description="Printed at the top and bottom of every prescription and visit summary." />
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <div className="space-y-4">
              <TextField
                id="cs-prescriptionHeader"
                label="Prescription header"
                hint={`${draft.prescriptionHeader.length}/120`}
                value={draft.prescriptionHeader}
                onChange={(v) => set('prescriptionHeader', v)}
                onBlur={touch('prescriptionHeader')}
                error={show('prescriptionHeader')}
                disabled={disabled}
              />
              <div>
                <FieldLabel htmlFor="cs-prescriptionFooter" hint={`${draft.prescriptionFooter.length}/240`}>
                  Prescription footer
                </FieldLabel>
                <textarea
                  id="cs-prescriptionFooter"
                  rows={3}
                  className="field h-auto py-2"
                  value={draft.prescriptionFooter}
                  disabled={disabled}
                  aria-invalid={show('prescriptionFooter') ? true : undefined}
                  aria-describedby={show('prescriptionFooter') ? 'cs-prescriptionFooter-error' : undefined}
                  onChange={(e) => set('prescriptionFooter', e.target.value)}
                  onBlur={touch('prescriptionFooter')}
                />
                <FieldError id="cs-prescriptionFooter-error">{show('prescriptionFooter')}</FieldError>
              </div>
            </div>
            <LetterheadPreview s={draft} />
          </div>
        </Card>

        <Card>
          <CardHeader icon={ShieldCheck} title="Operating policies" description="Used by booking, the live queue and no-show handling." />
          <h3 className="mb-3 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">Appointments</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <NumberField id="cs-cancellationCutoffMin" label="Cancellation cutoff" suffix="min" min={0} value={draft.cancellationCutoffMin} onChange={(v) => set('cancellationCutoffMin', v)} onBlur={touch('cancellationCutoffMin')} error={show('cancellationCutoffMin')} disabled={disabled} help={`Cancellations within ${formatMinutes(draft.cancellationCutoffMin)} of start are tagged late.`} />
            <NumberField id="cs-noShowGraceMin" label="No-show grace period" suffix="min" min={0} value={draft.noShowGraceMin} onChange={(v) => set('noShowGraceMin', v)} onBlur={touch('noShowGraceMin')} error={show('noShowGraceMin')} disabled={disabled} help="After this, staff are prompted to mark a no-show." />
            <NumberField id="cs-lateArrivalMin" label="Late arrival threshold" suffix="min" min={0} value={draft.lateArrivalMin} onChange={(v) => set('lateArrivalMin', v)} onBlur={touch('lateArrivalMin')} error={show('lateArrivalMin')} disabled={disabled} help="Arrivals later than this are flagged late." />
            <NumberField id="cs-noShowFlagThreshold" label="Flag patient after" suffix="no-shows" min={1} value={draft.noShowFlagThreshold} onChange={(v) => set('noShowFlagThreshold', v)} onBlur={touch('noShowFlagThreshold')} error={show('noShowFlagThreshold')} disabled={disabled} help="Shows a warning when booking repeat no-shows." />
            <NumberField id="cs-bookingHorizonDays" label="Online booking horizon" suffix="days" min={1} value={draft.bookingHorizonDays} onChange={(v) => set('bookingHorizonDays', v)} onBlur={touch('bookingHorizonDays')} error={show('bookingHorizonDays')} disabled={disabled} help="How far ahead patients can book in the app." />
            <NumberField id="cs-minBookingNoticeMin" label="Minimum booking notice" suffix="min" min={0} value={draft.minBookingNoticeMin} onChange={(v) => set('minBookingNoticeMin', v)} onBlur={touch('minBookingNoticeMin')} error={show('minBookingNoticeMin')} disabled={disabled} help="Online bookings close this long before the start." />
            <NumberField id="cs-waitlistOfferMinutes" label="Waitlist offer window" suffix="min" min={1} value={draft.waitlistOfferMinutes} onChange={(v) => set('waitlistOfferMinutes', v)} onBlur={touch('waitlistOfferMinutes')} error={show('waitlistOfferMinutes')} disabled={disabled} help="A freed slot is held for the first waitlisted patient." />
          </div>

          <h3 className="mt-6 mb-3 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">Queue wait alerts</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <NumberField id="cs-waitAmberMin" label={<span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" aria-hidden="true" />Amber after</span>} suffix="min" min={1} value={draft.waitAmberMin} onChange={(v) => set('waitAmberMin', v)} onBlur={touch('waitAmberMin')} error={show('waitAmberMin')} disabled={disabled} />
            <NumberField id="cs-waitRedMin" label={<span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" aria-hidden="true" />Red after</span>} suffix="min" min={1} value={draft.waitRedMin} onChange={(v) => set('waitRedMin', v)} onBlur={touch('waitRedMin')} error={show('waitRedMin')} disabled={disabled} />
          </div>

          <h3 className="mt-6 mb-3 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">Security & display</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <NumberField id="cs-sessionTimeoutMin" label="Session timeout" suffix="min" min={5} value={draft.sessionTimeoutMin} onChange={(v) => set('sessionTimeoutMin', v)} onBlur={touch('sessionTimeoutMin')} error={show('sessionTimeoutMin')} disabled={disabled} help="Signs staff out after this much inactivity, with a warning first." />
            <div className="min-w-0">
              <p className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]" id="cs-timeFormat-label">Time format</p>
              <fieldset disabled={disabled} aria-labelledby="cs-timeFormat-label" className={cx(disabled && 'opacity-70')}>
                <Segmented
                  label="Time format"
                  value={draft.timeFormat}
                  onChange={(v) => set('timeFormat', v)}
                  options={[
                    { value: '12h', label: '12-hour (2:30 PM)' },
                    { value: '24h', label: '24-hour (14:30)' },
                  ]}
                />
              </fieldset>
            </div>
            <div className="min-w-0">
              <p className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]" id="cs-nameFormat-label">Patient name format</p>
              <fieldset disabled={disabled} aria-labelledby="cs-nameFormat-label" className={cx(disabled && 'opacity-70')}>
                <Segmented
                  label="Patient name format"
                  value={draft.nameFormat}
                  onChange={(v) => set('nameFormat', v)}
                  options={[
                    { value: 'first_last', label: 'First Last' },
                    { value: 'last_first', label: 'Last, First' },
                  ]}
                />
              </fieldset>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader icon={MessageSquare} title="Patient messaging" description="What patients see when they message outside working hours." />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="min-w-0">
              <FieldLabel htmlFor="cs-outOfHoursAutoReply" hint={`${draft.outOfHoursAutoReply.length}/500`}>
                Out-of-hours auto-reply
              </FieldLabel>
              <textarea
                id="cs-outOfHoursAutoReply"
                rows={3}
                className="field h-auto py-2"
                value={draft.outOfHoursAutoReply}
                disabled={disabled}
                aria-invalid={show('outOfHoursAutoReply') ? true : undefined}
                aria-describedby={show('outOfHoursAutoReply') ? 'cs-outOfHoursAutoReply-error' : undefined}
                onChange={(e) => set('outOfHoursAutoReply', e.target.value)}
                onBlur={touch('outOfHoursAutoReply')}
              />
              <FieldError id="cs-outOfHoursAutoReply-error">{show('outOfHoursAutoReply')}</FieldError>
            </div>
            <TextField id="cs-responseTimeTarget" label="Response time target" value={draft.responseTimeTarget} onChange={(v) => set('responseTimeTarget', v)} disabled={disabled} placeholder="Reply within 1 business day" />
          </div>
        </Card>

        {canEdit && dirty && (
          <div className="sticky bottom-4 z-10">
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 shadow-lg"
            >
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {changes.length} unsaved change{changes.length === 1 ? '' : 's'}
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={discard} className="btn-secondary h-10 px-4 text-sm">
                  <Undo2 className="h-4 w-4" aria-hidden="true" />
                  Discard
                </button>
                <button type="submit" className="btn-primary h-10 px-4 text-sm">
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Save changes
                </button>
              </div>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}

function LetterheadPreview({ s }: { s: ClinicSettings }) {
  return (
    <figure className="min-w-0">
      <figcaption className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Live preview</figcaption>
      <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-white text-slate-800 shadow-xs" aria-hidden="true">
        <div className="border-b-2 border-teal-600 px-5 py-4">
          <p className="truncate text-base font-bold text-teal-700">{s.name || 'Clinic name'}</p>
          {s.tagline && <p className="truncate text-[11px] text-slate-500">{s.tagline}</p>}
          <p className="mt-1 text-[10px] break-words text-slate-500">
            {[s.address, s.phone, s.email, s.website].filter(Boolean).join(' · ')}
          </p>
          {s.prescriptionHeader && <p className="mt-2 text-[11px] font-semibold tracking-wide text-slate-600 uppercase">{s.prescriptionHeader}</p>}
        </div>
        <div className="space-y-2 px-5 py-4">
          <p className="font-serif text-xl font-bold text-teal-700 italic">℞</p>
          {[80, 64, 72].map((w, i) => (
            <div key={i} className="h-2 rounded bg-slate-200" style={{ width: `${w}%` }} />
          ))}
        </div>
        <div className="border-t border-slate-200 px-5 py-3 text-[10px] break-words text-slate-500">{s.prescriptionFooter || 'Footer text'}</div>
      </div>
    </figure>
  );
}
