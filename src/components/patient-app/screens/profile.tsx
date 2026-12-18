'use client';

/**
 * Module A2 — Profile & settings (part 1: profile home, personal details,
 * health basics, notifications, privacy, app lock, consents). Part 2 lives
 * in profile-settings.tsx. Edits write through to the clinic's patient
 * record via updateProfile / setConsent, so staff see them on the web app.
 */

import React, { useState } from 'react';
import {
  Accessibility, BadgeCheck, Bell, BellRing, CalendarClock, ChevronRight, CircleAlert, Clock, Download, FileHeart, HandHeart,
  HeartPulse, Info, KeyRound, Languages, LifeBuoy, Lock, LogOut, Mail, Megaphone, MessageSquareText, MonitorSmartphone, Moon, Pill,
  Receipt, RefreshCw, ScanFace, ShieldCheck, Smartphone, Stethoscope, Trash2, TriangleAlert, UserRound, Users, Utensils, EyeOff, Camera, Droplet,
  type LucideIcon,
} from 'lucide-react';
import type { RouteMap, ScreenSpec } from '../core/registry';
import { usePatientApp, type NotifCategory, type PaPrefs } from '../core/PatientAppContext';
import { useRouter } from '../core/router';
import { LANGS } from '../core/i18n';
import { longDate } from '../core/format';
import type { ConsentType, Patient, PatientConsent } from '@/types/clinic';
import { TODAY } from '@/lib/seed';
import {
  Avatar, Banner, Button, Card, Checkbox, ChoiceList, Chip, Dialog, Field, IconTile, ListGroup, ListRow, OtpInput, PhoneInput, Pill as PillTag,
  Screen, Segmented, Select, Sheet, TextArea, TextInput, Toggle, cx,
} from '../core/ui';
import { DemoNote, GroupLabel, TagEditor, Trail, fmtPhone, useLive, useLocalPrefs } from './onboarding-shared';
import { profileSettingsRoutes, profileSettingsScreens } from './profile-settings';


/* ------------------------------------------------------------------ */
/* Profile home                                                        */
/* ------------------------------------------------------------------ */

function ProfileHomeView({ logoutOpen = false }: { logoutOpen?: boolean }) {
  const router = useRouter();
  const live = useLive();
  const { me, prefs, profiles, family, lastSynced, syncNow, offline, signOut, clinic } = usePatientApp();
  const [logout, setLogout] = useState(logoutOpen);
  const [wipe, setWipe] = useState(true);
  const lang = LANGS.find((l) => l.code === prefs.lang)?.native ?? 'English';
  const lockLabel = prefs.appLock === 'biometric' ? 'Face ID' : prefs.appLock === 'pin' ? 'PIN' : 'Off';
  const pendingInvites = family.filter((f) => f.status === 'pending').length;
  const go = (r: string) => () => router.push(r);

  return (
    <Screen
      tab="profile"
      large
      title="Profile"
      overlay={
        <Sheet
          open={logout}
          onClose={() => setLogout(false)}
          title="Log out of CareDesk?"
          footer={
            <div className="space-y-2">
              <Button
                full
                variant="danger"
                icon={LogOut}
                onClick={() => {
                  setLogout(false);
                  if (!live) return;
                  signOut(wipe);
                  router.reset('welcome');
                  router.toast(wipe ? 'Logged out. Saved files were removed from this phone.' : 'Logged out', 'success');
                }}
              >
                Log out
              </Button>
              <Button full variant="ghost" onClick={() => setLogout(false)}>
                Stay signed in
              </Button>
            </div>
          }
        >
          <p className="text-[15px] leading-relaxed text-[var(--pa-text-2)]">To sign in again you’ll need your mobile number and a code. Your records stay safe with the clinic.</p>
          <div className="mt-3 rounded-2xl bg-[var(--pa-surface-2)] px-3.5">
            <Checkbox checked={wipe} onChange={setWipe} label="Remove saved files from this phone" description="Reports and summaries you kept for offline use." />
          </div>
        </Sheet>
      }
    >
      {/* Identity card */}
      <Card className="relative overflow-hidden">
        <span className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-[var(--pa-tint-mint)] opacity-70" aria-hidden="true" />
        <div className="relative flex items-center gap-4">
          <Avatar name={me.fullName} size={68} ring={profiles[0]?.color} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[21px] font-bold leading-tight">{me.fullName}</p>
            <p className="mt-0.5 text-[14px] text-[var(--pa-text-2)]">
              {me.age} yrs · {me.sex} · {me.bloodGroup || 'Blood group not added'}
            </p>
            <p className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--pa-primary-ink)]">
              <BadgeCheck className="h-4 w-4" aria-hidden="true" /> Linked to {clinic.name}
            </p>
          </div>
        </div>
        <div className="relative mt-4 grid grid-cols-[2fr_3fr] gap-2">
          <div className="rounded-2xl bg-[var(--pa-surface-2)] px-3 py-2.5">
            <p className="text-[12px] font-semibold text-[var(--pa-text-3)]">Patient ID</p>
            <p className="text-[15px] font-bold tabular-nums">{me.patientCode}</p>
          </div>
          <div className="rounded-2xl bg-[var(--pa-surface-2)] px-3 py-2.5">
            <p className="text-[12px] font-semibold text-[var(--pa-text-3)]">ABHA number</p>
            <p className="whitespace-nowrap text-[14px] font-bold tabular-nums tracking-tight">{me.idNumber ?? 'Not added'}</p>
          </div>
        </div>
        <Button variant="soft" size="md" full className="relative mt-3" icon={UserRound} onClick={go('personal-details')}>
          Edit personal details
        </Button>
      </Card>

      {/* Safety: allergies first */}
      <button type="button" onClick={go('health-basics')} className="mt-3 flex w-full items-center gap-3 rounded-[22px] bg-[var(--pa-danger-bg)] p-4 text-left active:scale-[0.99]">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--pa-surface)] text-[var(--pa-danger)]" aria-hidden="true">
          <TriangleAlert className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-bold uppercase tracking-wide text-[var(--pa-danger)]">Allergies</span>
          <span className="block truncate text-[16px] font-bold text-[var(--pa-text)]">{me.allergies.length ? me.allergies.join(', ') : 'No known allergies'}</span>
          <span className="block truncate text-[13px] text-[var(--pa-text-2)]">{me.chronicConditions.length ? `Conditions: ${me.chronicConditions.join(', ')}` : 'No long-term conditions added'}</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-[var(--pa-text-3)]" aria-hidden="true" />
      </button>

      <GroupLabel>My account</GroupLabel>
      <ListGroup>
        <ListRow icon={UserRound} tint="mint" title="Personal details" subtitle="Name, contact, address, emergency contact" onPress={go('personal-details')} />
        <ListRow icon={HeartPulse} tint="peach" title="Health basics" subtitle="Allergies, conditions, blood group" onPress={go('health-basics')} />
        <ListRow icon={Users} tint="lilac" title="Family members" subtitle={`${profiles.length - 1} linked${pendingInvites ? ` · ${pendingInvites} invite pending` : ''}`} onPress={go('family')} />
        <ListRow icon={Receipt} tint="sky" title="Bills and payments" subtitle="Invoices and receipts from the clinic" onPress={go('bills')} />
      </ListGroup>

      <GroupLabel>Preferences</GroupLabel>
      <ListGroup>
        <ListRow icon={Bell} tint="mint" title="Notifications" onPress={go('notification-settings')} trailing={<Trail>{prefs.quietHours.on ? 'Quiet hours on' : 'On'}</Trail>} />
        <ListRow icon={Languages} tint="sky" title="Language" onPress={go('language-settings')} trailing={<Trail>{lang}</Trail>} />
        <ListRow icon={Accessibility} tint="lilac" title="Text size and accessibility" onPress={go('accessibility')} trailing={<Trail>{prefs.simpleMode ? 'Simple mode' : prefs.textSize === 'default' ? 'Default' : prefs.textSize === 'large' ? 'Large' : 'Extra large'}</Trail>} />
        <ListRow icon={Moon} tint="neutral" title="Appearance" onPress={go('appearance')} trailing={<Trail>{prefs.theme === 'system' ? 'Automatic' : prefs.theme === 'dark' ? 'Dark' : 'Light'}</Trail>} />
        <ListRow icon={Utensils} tint="lemon" title="Meal and sleep times" subtitle="For medicine reminders" onPress={go('meal-times')} />
      </ListGroup>

      <GroupLabel>Privacy and security</GroupLabel>
      <ListGroup>
        <ListRow icon={ShieldCheck} tint="primary" title="Privacy and security" onPress={go('privacy')} trailing={<Trail>App lock: {lockLabel}</Trail>} />
        <ListRow icon={HandHeart} tint="peach" title="Consents" subtitle="What you’ve agreed to, and when" onPress={go('consents')} />
      </ListGroup>

      <GroupLabel>Support</GroupLabel>
      <ListGroup>
        <ListRow icon={LifeBuoy} tint="sky" title="Help and support" onPress={go('help')} />
        <ListRow icon={Info} tint="neutral" title="About CareDesk" onPress={go('about')} trailing={<Trail>1.0.0</Trail>} />
      </ListGroup>

      <div className="mt-6 flex items-center gap-3 rounded-2xl bg-[var(--pa-surface-2)] px-4 py-3">
        <RefreshCw className="h-5 w-5 shrink-0 text-[var(--pa-text-2)]" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-[14px] text-[var(--pa-text-2)]">{offline ? `Offline · last synced ${lastSynced}` : `Synced with the clinic at ${lastSynced}`}</p>
        <button
          type="button"
          disabled={offline}
          onClick={() => {
            syncNow();
            router.toast('Up to date', 'success');
          }}
          className="min-h-[44px] text-[14px] font-semibold text-[var(--pa-primary-ink)] disabled:opacity-40"
        >
          Sync now
        </button>
      </div>

      <Button full variant="outline" icon={LogOut} className="mt-4 !text-[var(--pa-danger)]" onClick={() => setLogout(true)}>
        Log out
      </Button>
      <p className="mt-4 text-center text-[12px] text-[var(--pa-text-3)]">CareDesk Patient 1.0.0 (42) · Demo with synthetic data</p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Personal details                                                    */
/* ------------------------------------------------------------------ */

type Editable = Pick<Patient, 'fullName' | 'dob' | 'sex' | 'email' | 'address' | 'emergencyContactName' | 'emergencyContactPhone' | 'preferredLanguage'>;
const LANG_OPTIONS = ['English', 'Hindi', 'Kannada', 'Tamil', 'Telugu', 'Malayalam', 'Marathi'];

function PersonalDetailsView({ phoneSheet = false, dirtySample = false }: { phoneSheet?: boolean; dirtySample?: boolean }) {
  const router = useRouter();
  const live = useLive();
  const { me, updateProfile } = usePatientApp();
  const initial: Editable = {
    fullName: me.fullName,
    dob: me.dob ?? '',
    sex: me.sex,
    email: me.email,
    address: me.address ?? '',
    emergencyContactName: me.emergencyContactName ?? '',
    emergencyContactPhone: me.emergencyContactPhone ?? '',
    preferredLanguage: me.preferredLanguage ?? 'English',
  };
  const [form, setForm] = useState<Editable>(dirtySample ? { ...initial, address: 'Flat 4B, Prestige Lakeside, Whitefield, Bengaluru 560066' } : initial);
  const [sheet, setSheet] = useState(phoneSheet);
  const [newPhone, setNewPhone] = useState(phoneSheet ? '9886140213' : '');
  const [otpStage, setOtpStage] = useState(false);
  const [otp, setOtp] = useState('');
  const set = <K extends keyof Editable>(k: K, v: Editable[K]) => setForm((f) => ({ ...f, [k]: v }));
  const changed = (Object.keys(form) as (keyof Editable)[]).filter((k) => (form[k] ?? '') !== (initial[k] ?? ''));
  const emailBad = Boolean(form.email) && !/^\S+@\S+\.\S+$/.test(form.email);
  const nameBad = form.fullName.trim().length < 2;

  const save = () => {
    if (!changed.length || emailBad || nameBad) return;
    const patch: Partial<Editable> = {};
    changed.forEach((k) => Object.assign(patch, { [k]: typeof form[k] === 'string' ? (form[k] as string).trim() : form[k] }));
    if (live) updateProfile(me.id, patch);
    router.haptic('success');
    router.toast('Saved. The clinic sees your update now.', 'success');
    if (live) router.back();
  };

  const verifyPhone = (code: string) => {
    setOtp(code);
    if (code.length < 6) return;
    if (live) updateProfile(me.id, { phone: fmtPhone(newPhone) });
    setSheet(false);
    setOtpStage(false);
    setOtp('');
    router.haptic('success');
    router.toast('Mobile number changed', 'success');
  };

  return (
    <Screen
      back
      title="Personal details"
      footer={
        <Button full onClick={save} disabled={!changed.length || emailBad || nameBad}>
          {changed.length ? 'Save changes' : 'No changes yet'}
        </Button>
      }
      overlay={
        <Sheet open={sheet} onClose={() => setSheet(false)} title={otpStage ? 'Enter the code' : 'Change mobile number'}>
          {!otpStage ? (
            <>
              <p className="mb-4 text-[15px] leading-relaxed text-[var(--pa-text-2)]">We’ll send a code to the new number to make sure it’s yours. You’ll sign in with it from now on.</p>
              <Field label="New mobile number" htmlFor="pd-newphone">
                <PhoneInput id="pd-newphone" value={newPhone} onChange={setNewPhone} />
              </Field>
              <Button full disabled={!/^[6-9]\d{9}$/.test(newPhone)} onClick={() => setOtpStage(true)}>
                Send code
              </Button>
            </>
          ) : (
            <>
              <p className="mb-4 text-[15px] text-[var(--pa-text-2)]">
                Sent to <strong className="text-[var(--pa-text)]">{fmtPhone(newPhone)}</strong>
              </p>
              <OtpInput value={otp} onChange={verifyPhone} />
              <DemoNote className="mt-4">Any 6 digits work.</DemoNote>
            </>
          )}
        </Sheet>
      }
    >
      <div className="mb-6 flex flex-col items-center">
        <Avatar name={form.fullName || me.fullName} size={88} />
        <button type="button" onClick={() => router.toast('Your photo library opens here')} className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-semibold text-[var(--pa-primary-ink)]">
          <Camera className="h-4 w-4" aria-hidden="true" /> Change photo
        </button>
      </div>

      <Field label="Full name" htmlFor="pd-name" error={nameBad ? 'Enter your full name.' : undefined}>
        <TextInput id="pd-name" value={form.fullName} onChange={(e) => set('fullName', e.target.value)} autoComplete="name" />
      </Field>
      <Field label="Date of birth" htmlFor="pd-dob">
        <TextInput id="pd-dob" type="date" max={TODAY} value={form.dob} onChange={(e) => set('dob', e.target.value)} />
      </Field>
      <Field label="Sex">
        <Segmented<'Female' | 'Male' | 'Other'>
          label="Sex"
          value={form.sex}
          onChange={(v) => set('sex', v)}
          options={[
            { value: 'Female', label: 'Female' },
            { value: 'Male', label: 'Male' },
            { value: 'Other', label: 'Other' },
          ]}
        />
      </Field>

      <Field label="Mobile number" hint="Used to sign in. Changing it needs a code.">
        <div className="flex h-[52px] items-center gap-3 rounded-2xl border border-[var(--pa-border)] bg-[var(--pa-surface-2)] pl-4 pr-1.5">
          <Smartphone className="h-5 w-5 text-[var(--pa-text-3)]" aria-hidden="true" />
          <span className="min-w-0 flex-1 text-[16px] font-semibold tabular-nums">{me.phone}</span>
          <Button size="sm" variant="soft" onClick={() => setSheet(true)}>
            Change
          </Button>
        </div>
      </Field>
      <Field label="Email" optional htmlFor="pd-email" error={emailBad ? 'Check the email address.' : undefined}>
        <TextInput id="pd-email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" />
      </Field>
      <Field label="Home address" optional htmlFor="pd-address">
        <TextArea id="pd-address" value={form.address} onChange={(e) => set('address', e.target.value)} rows={2} className="min-h-[84px]" />
      </Field>

      <h2 className="mb-3 mt-2 text-[17px] font-bold">Emergency contact</h2>
      <Field label="Name and relationship" htmlFor="pd-ecn">
        <TextInput id="pd-ecn" value={form.emergencyContactName} onChange={(e) => set('emergencyContactName', e.target.value)} placeholder="e.g. Priya Patel (wife)" />
      </Field>
      <Field label="Their phone" htmlFor="pd-ecp">
        <TextInput id="pd-ecp" type="tel" inputMode="tel" value={form.emergencyContactPhone} onChange={(e) => set('emergencyContactPhone', e.target.value)} placeholder="+91 98450 12345" />
      </Field>

      <Field label="Language you’d like the doctor to speak" htmlFor="pd-lang" hint="The clinic sees this on your record.">
        <Select id="pd-lang" value={form.preferredLanguage} onChange={(e) => set('preferredLanguage', e.target.value)}>
          {LANG_OPTIONS.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </Select>
      </Field>
      {changed.length > 0 && (
        <p className="mt-1 text-[13px] text-[var(--pa-text-3)]" aria-live="polite">
          {changed.length} change{changed.length > 1 ? 's' : ''} not saved yet
        </p>
      )}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Health basics                                                       */
/* ------------------------------------------------------------------ */

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-', 'Unknown'];

function HealthBasicsView({ editing: startEditing = false, sample }: { editing?: boolean; sample?: { allergies: string[]; conditions: string[] } }) {
  const router = useRouter();
  const live = useLive();
  const { me, updateProfile } = usePatientApp();
  const base = sample ?? { allergies: me.allergies, conditions: me.chronicConditions };
  const [editing, setEditing] = useState(startEditing);
  const [allergies, setAllergies] = useState<string[]>(base.allergies);
  const [conditions, setConditions] = useState<string[]>(base.conditions);
  const [blood, setBlood] = useState(me.bloodGroup || 'Unknown');
  const lastChange = [...(me.history ?? [])].reverse().find((h) => /allerg|chronic|blood/i.test(h.change));

  const save = () => {
    if (live) updateProfile(me.id, { allergies, chronicConditions: conditions, bloodGroup: blood === 'Unknown' ? '' : blood });
    setEditing(false);
    router.haptic('success');
    router.toast('Saved. Staff will see this on your record.', 'success');
  };

  return (
    <Screen
      back
      title="Health basics"
      actions={!editing ? <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>Edit</Button> : undefined}
      footer={editing ? (
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <Button variant="outline" onClick={() => { setAllergies(base.allergies); setConditions(base.conditions); setEditing(false); }}>Cancel</Button>
          <Button onClick={save}>Save</Button>
        </div>
      ) : undefined}
    >
      <section aria-labelledby="hb-allergy" className="rounded-[22px] border-2 border-[var(--pa-danger)]/30 bg-[var(--pa-danger-bg)] p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--pa-surface)] text-[var(--pa-danger)]" aria-hidden="true">
            <TriangleAlert className="h-5 w-5" />
          </span>
          <h2 id="hb-allergy" className="text-[18px] font-bold text-[var(--pa-text)]">Allergies</h2>
          {!editing && allergies.length > 0 && <PillTag tone="danger" className="ml-auto">{allergies.length} known</PillTag>}
        </div>
        {editing ? (
          <div className="mt-3">
            <TagEditor value={allergies} onChange={setAllergies} tone="danger" label="Your allergies" placeholder="Add a medicine or food" suggestions={['Penicillin', 'Sulfa drugs', 'Aspirin', 'Ibuprofen', 'Peanuts', 'Latex']} />
          </div>
        ) : allergies.length ? (
          <ul className="mt-3 space-y-2">
            {allergies.map((a) => (
              <li key={a} className="flex items-center gap-2 rounded-2xl bg-[var(--pa-surface)] px-3.5 py-3 text-[16px] font-bold text-[var(--pa-danger)]">
                <CircleAlert className="h-5 w-5 shrink-0" aria-hidden="true" /> {a}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-[15px] text-[var(--pa-text-2)]">No known allergies. If you find out you’re allergic to something, add it here.</p>
        )}
      </section>

      <Card className="mt-3">
        <div className="flex items-center gap-2.5">
          <IconTile icon={Stethoscope} tint="lilac" size={40} />
          <h2 className="text-[18px] font-bold">Long-term conditions</h2>
        </div>
        {editing ? (
          <div className="mt-3">
            <TagEditor value={conditions} onChange={setConditions} label="Your conditions" placeholder="Add a condition" suggestions={['Diabetes', 'High blood pressure', 'Asthma', 'Thyroid', 'Heart disease']} />
          </div>
        ) : conditions.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {conditions.map((c) => (
              <PillTag key={c} tone="lilac" className="h-9 px-3.5 text-[14px]">{c}</PillTag>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-[15px] text-[var(--pa-text-2)]">None added.</p>
        )}
      </Card>

      <Card className="mt-3">
        <div className="flex items-center gap-2.5">
          <IconTile icon={Droplet} tint="peach" size={40} />
          <h2 className="flex-1 text-[18px] font-bold">Blood group</h2>
          {!editing && <span className="text-[20px] font-bold">{blood === 'Unknown' || !blood ? 'Not sure' : blood}</span>}
        </div>
        {editing && (
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Blood group">
            {BLOOD_GROUPS.map((b) => (
              <Chip key={b} selected={blood === b} onClick={() => setBlood(b)} className="min-w-[56px] justify-center">
                {b === 'Unknown' ? 'Not sure' : b}
              </Chip>
            ))}
          </div>
        )}
      </Card>

      <Banner tone="sky" icon={ShieldCheck} className="mt-4" title="Shared with the clinic when you book">
        Doctors and nurses see your allergies on your patient banner, so they can keep you safe.
      </Banner>
      {lastChange && <p className="mt-3 text-center text-[12px] text-[var(--pa-text-3)]">Last changed {lastChange.at} by {lastChange.by}</p>}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Notification settings                                               */
/* ------------------------------------------------------------------ */

const CATS: { key: NotifCategory; icon: LucideIcon; tint: 'mint' | 'sky' | 'lilac' | 'peach' | 'lemon'; title: string; sub: string }[] = [
  { key: 'appointments', icon: CalendarClock, tint: 'mint', title: 'Appointments', sub: 'Confirmations, reminders and changes' },
  { key: 'queue', icon: Clock, tint: 'sky', title: 'Queue and check-in', sub: 'Your place in line and delays' },
  { key: 'medicines', icon: Pill, tint: 'lilac', title: 'Medicine reminders', sub: 'When it’s time for a dose' },
  { key: 'records', icon: FileHeart, tint: 'peach', title: 'Reports and summaries', sub: 'When something new is ready' },
  { key: 'announcements', icon: Megaphone, tint: 'lemon', title: 'Clinic news', sub: 'Holidays and timing changes' },
];

function ChannelChip({ on, label, icon, onToggle }: { on: boolean; label: string; icon: LucideIcon; onToggle: () => void }) {
  const Icon = icon;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onToggle}
      className={cx(
        'flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border text-[14px] font-semibold transition',
        on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary-soft)] text-[var(--pa-primary-ink)]' : 'border-[var(--pa-border-strong)] text-[var(--pa-text-3)]'
      )}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {label.split(' ')[0]}
    </button>
  );
}

function NotificationSettingsView() {
  const [p, set] = useLocalPrefs();
  const setCat = (k: NotifCategory, ch: 'push' | 'sms' | 'email') => set({ notif: { ...p.notif, [k]: { ...p.notif[k], [ch]: !p.notif[k][ch] } } });
  return (
    <Screen back title="Notifications">
      <p className="mb-4 text-[15px] leading-relaxed text-[var(--pa-text-2)]">Choose how we reach you for each kind of update.</p>
      <div className="space-y-3">
        {CATS.map((c) => (
          <Card key={c.key}>
            <div className="flex items-center gap-3">
              <IconTile icon={c.icon} tint={c.tint} size={40} />
              <div className="min-w-0 flex-1">
                <h2 className="text-[16px] font-bold">{c.title}</h2>
                <p className="text-[13px] text-[var(--pa-text-2)]">{c.sub}</p>
              </div>
            </div>
            <div className="mt-3 flex gap-2" role="group" aria-label={`${c.title} channels`}>
              <ChannelChip on={p.notif[c.key].push} label="Push notifications" icon={BellRing} onToggle={() => setCat(c.key, 'push')} />
              <ChannelChip on={p.notif[c.key].sms} label="SMS messages" icon={MessageSquareText} onToggle={() => setCat(c.key, 'sms')} />
              <ChannelChip on={p.notif[c.key].email} label="Email" icon={Mail} onToggle={() => setCat(c.key, 'email')} />
            </div>
          </Card>
        ))}
      </div>

      <GroupLabel>Visit reminders</GroupLabel>
      <ListGroup>
        <Toggle label="1 day before" description="With the time, doctor and what to bring" checked={p.reminderTiming.dayBefore} onChange={(v) => set({ reminderTiming: { ...p.reminderTiming, dayBefore: v } })} />
        <Toggle label="2 hours before" description="With directions and the check-in button" checked={p.reminderTiming.twoHours} onChange={(v) => set({ reminderTiming: { ...p.reminderTiming, twoHours: v } })} />
      </ListGroup>

      <GroupLabel>Quiet hours</GroupLabel>
      <ListGroup>
        <Toggle icon={Moon} tint="lilac" label="Quiet hours" description="No sounds overnight" checked={p.quietHours.on} onChange={(v) => set({ quietHours: { ...p.quietHours, on: v } })} />
        {p.quietHours.on && (
          <div className="grid grid-cols-2 gap-3 px-4 py-3">
            <label className="block">
              <span className="mb-1 block text-[13px] font-semibold text-[var(--pa-text-2)]">From</span>
              <TextInput type="time" value={p.quietHours.start} onChange={(e) => set({ quietHours: { ...p.quietHours, start: e.target.value } })} className="h-12" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[13px] font-semibold text-[var(--pa-text-2)]">Until</span>
              <TextInput type="time" value={p.quietHours.end} onChange={(e) => set({ quietHours: { ...p.quietHours, end: e.target.value } })} className="h-12" />
            </label>
          </div>
        )}
        {p.quietHours.on && <Toggle label="Still allow medicine reminders" description="Bedtime doses still alert you" checked={p.quietHours.allowMedicines} onChange={(v) => set({ quietHours: { ...p.quietHours, allowMedicines: v } })} />}
      </ListGroup>

      <GroupLabel>Important alerts</GroupLabel>
      <ListGroup>
        <Toggle icon={TriangleAlert} tint="warn" label="Critical alerts" description="Always on. Clinic cancellations, time changes and “it’s your turn” can’t be turned off, so you never miss them." checked onChange={() => undefined} disabled />
      </ListGroup>
      <p className="mt-4 flex items-start gap-2 text-[13px] leading-snug text-[var(--pa-text-3)]">
        <EyeOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        Notifications on your lock screen never show medicine names, results or diagnoses.
      </p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Privacy & security                                                  */
/* ------------------------------------------------------------------ */

const AUTO_LOCK = [
  { value: '1', label: '1 min' },
  { value: '5', label: '5 min' },
  { value: '15', label: '15 min' },
  { value: '30', label: '30 min' },
];

function PrivacyView() {
  const router = useRouter();
  const live = useLive();
  const { lock } = usePatientApp();
  const [p, set] = useLocalPrefs();
  const go = (r: string) => () => router.push(r);
  const lockLabel = p.appLock === 'biometric' ? 'Face ID' : p.appLock === 'pin' ? 'PIN' : 'Off';
  return (
    <Screen back title="Privacy and security">
      <GroupLabel className="mt-1">Lock</GroupLabel>
      <ListGroup>
        <ListRow icon={ScanFace} tint="mint" title="App lock" onPress={go('app-lock')} trailing={<Trail>{lockLabel}</Trail>} />
        <Toggle icon={EyeOff} tint="lilac" label="Hide content in app switcher" description="Shows a blank screen when you switch apps" checked={p.hideInSwitcher} onChange={(v) => set({ hideInSwitcher: v })} />
        {p.appLock !== 'off' && (
          <div className="px-4 py-3">
            <p className="mb-2 text-[15px] font-semibold">Lock after I’m away for</p>
            <Segmented label="Auto-lock time" value={String(p.autoLockMin)} onChange={(v) => set({ autoLockMin: Number(v) })} options={AUTO_LOCK} />
          </div>
        )}
      </ListGroup>
      {p.appLock !== 'off' && (
        <Button
          full
          variant="soft"
          icon={Lock}
          className="mt-3"
          onClick={() => {
            if (!live) return;
            lock();
            router.push('lock');
          }}
        >
          Lock the app now
        </Button>
      )}

      <GroupLabel>Your data</GroupLabel>
      <ListGroup>
        <ListRow icon={MonitorSmartphone} tint="sky" title="Devices signed in" subtitle="See and sign out other devices" onPress={go('sessions')} />
        <ListRow icon={HandHeart} tint="peach" title="Consents" subtitle="Storage, messages and record sharing" onPress={go('consents')} />
        <ListRow icon={Download} tint="primary" title="Download my data" subtitle="A copy of everything in the app" onPress={go('data-export')} />
        <ListRow icon={Trash2} danger title="Delete my account" onPress={go('delete-account')} />
      </ListGroup>

      <Card tone="neutral" className="mt-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pa-primary-ink)]" aria-hidden="true" />
          <div className="text-[14px] leading-relaxed text-[var(--pa-text-2)]">
            <p className="font-bold text-[var(--pa-text)]">How we protect you</p>
            Your data is encrypted on this phone and on our servers. We never put health details in notifications, analytics or crash reports.
          </div>
        </div>
      </Card>
    </Screen>
  );
}

function AppLockView() {
  const router = useRouter();
  const [p, set] = useLocalPrefs();
  return (
    <Screen back title="App lock">
      <p className="mb-5 text-[15px] leading-relaxed text-[var(--pa-text-2)]">Ask for Face ID or a PIN when you open CareDesk, so your health information stays private.</p>
      <ChoiceList<PaPrefs['appLock']>
        label="App lock"
        value={p.appLock}
        onChange={(v) => {
          set({ appLock: v });
          router.toast(v === 'off' ? 'App lock is off' : v === 'pin' ? 'PIN lock is on' : 'Face ID lock is on', v === 'off' ? 'default' : 'success');
        }}
        options={[
          { value: 'biometric', title: 'Face ID', description: 'Or fingerprint on Android. Falls back to your PIN.', icon: ScanFace, tint: 'mint' },
          { value: 'pin', title: '4-digit PIN', description: 'Type a PIN each time.', icon: KeyRound, tint: 'lilac' },
          { value: 'off', title: 'Off', description: 'Anyone with your phone can open the app.', icon: Lock, tint: 'neutral' },
        ]}
      />
      {p.appLock !== 'off' && (
        <ListGroup className="mt-5">
          <ListRow icon={KeyRound} tint="neutral" title="Change PIN" onPress={() => router.toast('Enter your current PIN, then a new one')} />
          <div className="px-4 py-3">
            <p className="mb-2 text-[15px] font-semibold">Lock after I’m away for</p>
            <Segmented label="Auto-lock time" value={String(p.autoLockMin)} onChange={(v) => set({ autoLockMin: Number(v) })} options={AUTO_LOCK} />
          </div>
        </ListGroup>
      )}
      {p.appLock === 'off' && (
        <Banner tone="warn" icon={TriangleAlert} className="mt-5">
          Your prescriptions and reports are visible to anyone who opens the app on this phone.
        </Banner>
      )}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Consents                                                            */
/* ------------------------------------------------------------------ */

const CONSENTS: { type: ConsentType; icon: LucideIcon; tint: 'mint' | 'sky' | 'lilac' | 'peach' | 'lemon' | 'success'; title: string; sub: string }[] = [
  { type: 'data_storage', icon: ShieldCheck, tint: 'mint', title: 'Store my health information', sub: 'Needed to use the app' },
  { type: 'record_sharing', icon: FileHeart, tint: 'peach', title: 'Get my records in the app', sub: 'Visit summaries and reports from the clinic' },
  { type: 'push', icon: BellRing, tint: 'sky', title: 'App notifications', sub: 'Reminders and queue updates' },
  { type: 'sms', icon: MessageSquareText, tint: 'lilac', title: 'SMS', sub: 'Booking confirmations and reminders' },
  { type: 'whatsapp', icon: Smartphone, tint: 'success', title: 'WhatsApp', sub: 'Reminders and receipts' },
  { type: 'email', icon: Mail, tint: 'lemon', title: 'Email', sub: 'Receipts and reports' },
];

function ConsentsView({ confirm: initialConfirm = null }: { confirm?: ConsentType | null }) {
  const router = useRouter();
  const live = useLive();
  const { me, setConsent, now } = usePatientApp();
  const [local, setLocal] = useState<Partial<Record<ConsentType, PatientConsent>>>({});
  const [confirm, setConfirm] = useState<ConsentType | null>(initialConfirm);
  const record = (t: ConsentType): PatientConsent | undefined => (live ? undefined : local[t]) ?? me.consents.find((c) => c.type === t);

  const apply = (t: ConsentType, granted: boolean) => {
    if (live) setConsent(me.id, t, granted);
    else setLocal((l) => ({ ...l, [t]: { type: t, granted, at: TODAY, recordedBy: `${me.fullName} (patient app)` } }));
    router.haptic('light');
    router.toast(`${granted ? 'Turned on' : 'Withdrawn'} · recorded today at ${now}`, 'success');
  };
  const change = (t: ConsentType, granted: boolean) => {
    if (!granted && (t === 'record_sharing' || t === 'data_storage')) setConfirm(t);
    else apply(t, granted);
  };

  return (
    <Screen
      back
      title="Consents"
      overlay={
        <Dialog
          open={confirm !== null}
          onClose={() => setConfirm(null)}
          icon={confirm === 'data_storage' ? ShieldCheck : FileHeart}
          tone={confirm === 'data_storage' ? 'warn' : 'peach'}
          title={confirm === 'data_storage' ? 'This is needed for your account' : 'Stop getting records in the app?'}
          body={
            confirm === 'data_storage'
              ? 'Without it we can’t keep your information in the app. If you want us to stop storing it, delete your account instead.'
              : 'New visit summaries and reports won’t appear here, and saved ones will be hidden. The clinic still keeps your records, and you can ask the front desk for copies.'
          }
          actions={
            confirm === 'data_storage' ? (
              <>
                <Button full variant="danger" onClick={() => { setConfirm(null); router.push('delete-account'); }}>Go to delete account</Button>
                <Button full variant="ghost" onClick={() => setConfirm(null)}>Keep it on</Button>
              </>
            ) : (
              <>
                <Button full variant="danger" onClick={() => { apply('record_sharing', false); setConfirm(null); }}>Stop sharing</Button>
                <Button full variant="ghost" onClick={() => setConfirm(null)}>Keep sharing</Button>
              </>
            )
          }
        />
      }
    >
      <p className="mb-4 text-[15px] leading-relaxed text-[var(--pa-text-2)]">Each choice is saved with the date and shows on your record at the clinic. Change them any time.</p>
      <ListGroup>
        {CONSENTS.map((c) => {
          const r = record(c.type);
          const granted = r ? r.granted : false;
          return (
            <div key={c.type}>
              <Toggle icon={c.icon} tint={c.tint} label={c.title} description={c.sub} checked={granted} onChange={(v) => change(c.type, v)} />
              <p className="-mt-1.5 pb-3 pl-[68px] pr-4 text-[12px] text-[var(--pa-text-3)]">
                {r ? `${r.granted ? 'Given' : 'Withdrawn'} ${longDate(r.at)} · ${r.recordedBy}` : 'Not given yet'}
              </p>
            </div>
          );
        })}
      </ListGroup>
      <p className="mt-4 text-[13px] leading-relaxed text-[var(--pa-text-3)]">We follow India’s Digital Personal Data Protection Act, 2023. You can withdraw any consent as easily as you gave it.</p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Routes & gallery                                                    */
/* ------------------------------------------------------------------ */

export const profileRoutes: RouteMap = {
  profile: () => <ProfileHomeView />,
  'personal-details': () => <PersonalDetailsView />,
  'health-basics': () => <HealthBasicsView />,
  'notification-settings': () => <NotificationSettingsView />,
  privacy: () => <PrivacyView />,
  'app-lock': () => <AppLockView />,
  consents: () => <ConsentsView />,
  ...profileSettingsRoutes,
};

const m = 'profile' as const;
export const profileScreens: ScreenSpec[] = [
  { id: 'profile-home', module: m, name: 'Profile', note: 'Who you are at the clinic (patient ID, ABHA), allergies up front, then settings in plain groups.', route: 'profile', render: () => <ProfileHomeView />, hero: true },
  { id: 'profile-logout', module: m, name: 'Profile · log out', note: 'Logging out can also remove saved offline files from the phone.', route: 'profile', render: () => <ProfileHomeView logoutOpen /> },
  { id: 'profile-personal', module: m, name: 'Personal details', note: 'Edits save to the clinic’s patient record, so the front desk sees them right away.', route: 'personal-details', render: () => <PersonalDetailsView dirtySample /> },
  { id: 'profile-phone-change', module: m, name: 'Personal details · change number', note: 'A new mobile number is confirmed with a code before it’s used to sign in.', route: 'personal-details', render: () => <PersonalDetailsView phoneSheet /> },
  { id: 'profile-health', module: m, name: 'Health basics', note: 'Allergies sit in a red card at the top, because they matter for safety.', route: 'health-basics', render: () => <HealthBasicsView />, hero: true },
  { id: 'profile-health-edit', module: m, name: 'Health basics · editing', note: 'Add or remove allergies and conditions with quick picks.', route: 'health-basics', render: () => <HealthBasicsView editing /> },
  { id: 'profile-health-empty', module: m, name: 'Health basics · none added', note: 'Empty state explains why it’s worth adding allergies.', route: 'health-basics', render: () => <HealthBasicsView sample={{ allergies: [], conditions: [] }} /> },
  { id: 'profile-notifications', module: m, name: 'Notification settings', note: 'Push, SMS or email per kind of update, quiet hours, and critical alerts that stay on.', route: 'notification-settings', render: () => <NotificationSettingsView /> },
  { id: 'profile-privacy', module: m, name: 'Privacy and security', note: 'App lock, app-switcher privacy, auto-lock time, devices, consents, export and delete.', route: 'privacy', render: () => <PrivacyView /> },
  { id: 'profile-applock', module: m, name: 'App lock', note: 'Face ID, PIN or off, with a plain warning when it’s off.', route: 'app-lock', render: () => <AppLockView /> },
  { id: 'profile-consents', module: m, name: 'Consents', note: 'Each consent shows when it was given and by whom, the same as on the web patient record.', route: 'consents', render: () => <ConsentsView /> },
  { id: 'profile-consents-withdraw', module: m, name: 'Consents · stop record sharing', note: 'Withdrawing record sharing explains what stops and what the clinic keeps.', route: 'consents', render: () => <ConsentsView confirm="record_sharing" /> },
  ...profileSettingsScreens,
];
