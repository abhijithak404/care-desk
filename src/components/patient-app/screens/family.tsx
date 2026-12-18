'use client';

/** D3 · Family & caregivers — list, add dependent, invite adult, approval, permissions, calendar, access log, age-up. */

import React, { useState } from 'react';
import {
  Baby,
  Bell,
  CalendarDays,
  CalendarPlus,
  Cake,
  ChevronRight,
  Eye,
  EyeOff,
  HeartHandshake,
  History,
  Info,
  MessageCircle,
  Pencil,
  Send,
  ShieldCheck,
  UserMinus,
  UserPlus,
  Users,
  FolderHeart,
  type LucideIcon,
} from 'lucide-react';
import type { Appointment, Patient } from '@/types/clinic';
import { TODAY } from '@/lib/seed';
import { addDaysISO, diffDaysISO } from '@/lib/dates';
import type { RouteMap, ScreenSpec } from '../core/registry';
import { usePatientApp, type FamilyLink, type FamilyPermissions, type Profile } from '../core/PatientAppContext';
import { useParams, useRouter } from '../core/router';
import { dayLabel, firstName, longDate, time12 } from '../core/format';
import {
  Avatar,
  Banner,
  Button,
  Card,
  Checkbox,
  Chip,
  ChipRow,
  Dialog,
  EmptyState,
  Field,
  Hero,
  IconTile,
  ListGroup,
  ListRow,
  PhoneInput,
  Pill,
  Screen,
  SectionHeader,
  Segmented,
  Select,
  Sheet,
  StatusPill,
  TextInput,
  Toggle,
  cx,
  type Tint,
} from '../core/ui';
import { dayParts } from './visits-shared';

const PERMS: { key: keyof FamilyPermissions; short: string; label: string; desc: string; icon: LucideIcon; tint: Tint }[] = [
  { key: 'book', short: 'Book', label: 'Book and change visits', desc: 'Book, reschedule or cancel appointments', icon: CalendarPlus, tint: 'mint' },
  { key: 'viewRecords', short: 'Records', label: 'See health records', desc: 'Reports, visit summaries and prescriptions', icon: FolderHeart, tint: 'sky' },
  { key: 'reminders', short: 'Reminders', label: 'Get reminders', desc: 'Visit reminders and missed-dose alerts', icon: Bell, tint: 'lemon' },
  { key: 'messages', short: 'Messages', label: 'Message the clinic', desc: 'Ask questions on their behalf', icon: MessageCircle, tint: 'lilac' },
];
const PRIVATE_CATS = ['Mental health', 'Sexual & reproductive health', 'HIV & STI tests', 'Addiction care'];

const ageFromDob = (dob: string) => Math.floor(diffDaysISO(TODAY, dob) / 365.25);
const eighteenth = (dob: string) => `${Number(dob.slice(0, 4)) + 18}${dob.slice(4)}`;

/* ------------------------------------------------------------------ */
/* Family list                                                         */
/* ------------------------------------------------------------------ */

function permSummary(p: Profile) {
  if (p.kind === 'minor') return 'You manage their care';
  if (!p.link) return '';
  const on = PERMS.filter((x) => p.link!.permissions[x.key]).map((x) => x.short);
  return on.length ? `Can: ${on.join(' · ')}` : 'No access';
}

function AgeUpSheet({ open, onClose, person, date }: { open: boolean; onClose: () => void; person?: Patient; date: string }) {
  const router = useRouter();
  if (!person) return null;
  const first = firstName(person.fullName);
  return (
    <Sheet open={open} onClose={onClose} title={`${first} turns 18 soon`}>
      <div className="flex items-center gap-3 rounded-2xl bg-[var(--pa-tint-peach)] p-3">
        <IconTile icon={Cake} tint="peach" size={48} className="bg-[var(--pa-surface)]" />
        <div>
          <p className="text-[16px] font-bold">{longDate(date)}</p>
          <p className="text-[14px] text-[var(--pa-text-2)]">{first}’s 18th birthday</p>
        </div>
      </div>
      <ul className="mt-4 space-y-3 text-[15px] leading-relaxed">
        <li className="flex gap-3">
          <UserPlus className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pa-primary-ink)]" aria-hidden="true" />
          {first} can then have their own CareDesk account with their own phone number.
        </li>
        <li className="flex gap-3">
          <FolderHeart className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pa-primary-ink)]" aria-hidden="true" />
          Their records move to their account. Nothing is deleted.
        </li>
        <li className="flex gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pa-primary-ink)]" aria-hidden="true" />
          To keep helping, you’ll need {first}’s approval — like any adult in your family.
        </li>
      </ul>
      <div className="mt-5 space-y-2">
        <Button
          full
          icon={Send}
          onClick={() => {
            onClose();
            router.haptic('success');
            router.toast(`We’ll send ${first} an invite on their birthday`, 'success');
          }}
        >
          Invite {first} to their own account
        </Button>
        <Button full variant="ghost" onClick={onClose}>
          Remind me later
        </Button>
      </div>
    </Sheet>
  );
}

export function FamilyListView({ ageUp }: { ageUp?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const pending = app.family.filter((l) => l.status === 'pending');
  const others = app.profiles.filter((p) => p.kind !== 'self');
  const minors = others.filter((p) => p.kind === 'minor');
  const turning = minors.find((p) => p.patient.dob && diffDaysISO(eighteenth(p.patient.dob), TODAY) <= 90 && diffDaysISO(eighteenth(p.patient.dob), TODAY) >= 0);
  const agePerson = ageUp ? turning ?? minors[0] : turning;
  const ageDate = agePerson?.patient.dob && turning ? eighteenth(agePerson.patient.dob) : addDaysISO(TODAY, 41);
  const [sheet, setSheet] = useState(Boolean(ageUp));
  const [cancel, setCancel] = useState<FamilyLink | null>(null);
  const upcoming = app.familyUpcoming.length;

  return (
    <Screen
      title="Family"
      large
      back
      subtitle="Look after everyone’s health in one place. Each person’s records stay separate."
      overlay={
        <>
          <AgeUpSheet open={sheet} onClose={() => setSheet(false)} person={agePerson?.patient} date={ageDate} />
          <Dialog
            open={Boolean(cancel)}
            onClose={() => setCancel(null)}
            icon={UserMinus}
            tone="danger"
            title="Cancel this invitation?"
            body={cancel ? `${cancel.invitedName} won’t be able to accept it. You can invite them again later.` : ''}
            actions={
              <>
                <Button
                  variant="danger"
                  full
                  onClick={() => {
                    if (cancel) app.revokeFamily(cancel.id);
                    router.haptic('warning');
                    router.toast('Invitation cancelled');
                    setCancel(null);
                  }}
                >
                  Cancel invitation
                </Button>
                <Button variant="ghost" full onClick={() => setCancel(null)}>
                  Keep it
                </Button>
              </>
            }
          />
        </>
      }
    >
      {agePerson && (
        <Banner
          tone="peach"
          icon={Cake}
          title={`${firstName(agePerson.patient.fullName)} turns 18 on ${dayParts(ageDate).day} ${dayParts(ageDate).month}`}
          action={
            <button type="button" onClick={() => setSheet(true)} className="min-h-[44px] font-bold text-[var(--pa-primary-ink)]">
              What changes
            </button>
          }
          className="mb-3"
        >
          They can then have their own account.
        </Banner>
      )}

      <ListGroup label="Family members">
        {app.profiles.map((p) => (
          <ListRow
            key={p.patient.id}
            leading={<Avatar name={p.patient.fullName} size={48} ring={p.color} />}
            title={p.kind === 'self' ? `${p.patient.fullName} (you)` : p.patient.fullName}
            subtitle={p.kind === 'self' ? 'Account holder' : `${p.relationship} · ${p.patient.age} yrs`}
            meta={p.kind === 'self' ? `Patient code ${p.patient.patientCode}` : permSummary(p)}
            onPress={() => (p.kind === 'self' ? router.push('personal-details') : router.push('family-permissions', { id: p.link!.id }))}
          />
        ))}
      </ListGroup>

      {pending.length > 0 && (
        <>
          <SectionHeader title="Waiting to accept" />
          <div className="space-y-3">
            {pending.map((l) => (
              <Card key={l.id} padded={false}>
                <div className="flex items-center gap-3 p-4 pb-3">
                  <Avatar name={l.invitedName ?? 'Invite'} size={48} className="opacity-70" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px] font-bold">{l.invitedName}</p>
                    <p className="text-[14px] text-[var(--pa-text-2)]">
                      {l.relationship} · {l.invitedPhone}
                    </p>
                  </div>
                  <Pill tone="lemon">Invited</Pill>
                </div>
                <div className="flex border-t border-[var(--pa-border)]">
                  <button type="button" onClick={() => router.push('family-approve', { id: l.id })} className="min-h-[48px] flex-1 text-[14px] font-semibold text-[var(--pa-primary-ink)]">
                    Preview their screen
                  </button>
                  <span className="w-px bg-[var(--pa-border)]" aria-hidden="true" />
                  <button type="button" onClick={() => setCancel(l)} className="min-h-[48px] flex-1 text-[14px] font-semibold text-[var(--pa-text-2)]">
                    Cancel invite
                  </button>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      <SectionHeader title="Add someone" />
      <div className="grid grid-cols-2 gap-3">
        {[
          { icon: Baby, tint: 'mint' as Tint, title: 'Add a child or dependent', body: 'You manage their care', route: 'family-add' },
          { icon: UserPlus, tint: 'sky' as Tint, title: 'Invite an adult', body: 'They approve what you see', route: 'family-invite' },
        ].map((o) => (
          <button key={o.route} type="button" onClick={() => router.push(o.route)} className="flex min-h-[132px] flex-col justify-between rounded-[22px] border border-[var(--pa-border)] bg-[var(--pa-surface)] p-3.5 text-left shadow-[var(--pa-shadow)] active:scale-[0.98]">
            <IconTile icon={o.icon} tint={o.tint} size={44} />
            <span>
              <span className="block text-[15px] font-bold leading-tight">{o.title}</span>
              <span className="mt-0.5 block text-[13px] text-[var(--pa-text-2)]">{o.body}</span>
            </span>
          </button>
        ))}
      </div>

      <SectionHeader title="Together" />
      <ListGroup>
        <ListRow icon={CalendarDays} tint="lilac" title="Family calendar" subtitle={upcoming ? `${upcoming} upcoming visit${upcoming === 1 ? '' : 's'}` : 'No upcoming visits'} onPress={() => router.push('family-calendar')} />
        <ListRow icon={History} tint="neutral" title="Access log" subtitle="Who viewed or changed records" onPress={() => router.push('family-access-log')} />
      </ListGroup>
      <p className="mt-4 flex gap-2 px-1 text-[13px] leading-relaxed text-[var(--pa-text-3)]">
        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        Adults always approve access themselves and can keep some topics private. Clinic messages for children come to you.
      </p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Add dependent                                                       */
/* ------------------------------------------------------------------ */

const RELATIONS_DEP = ['Son', 'Daughter', 'Father', 'Mother', 'Grandparent', 'Other'];

export function FamilyAddView({ done }: { done?: Patient }) {
  const app = usePatientApp();
  const router = useRouter();
  const [name, setName] = useState('');
  const [rel, setRel] = useState('');
  const [dob, setDob] = useState('');
  const [sex, setSex] = useState<Patient['sex']>('Female');
  const [blood, setBlood] = useState('');
  const [allergies, setAllergies] = useState('');
  const [conditions, setConditions] = useState('');
  const [photo, setPhoto] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [added, setAdded] = useState<Patient | null>(done ?? null);

  if (added) {
    const first = firstName(added.fullName);
    return (
      <Screen
        close
        footer={
          <div className="space-y-2">
            <Button
              full
              icon={CalendarPlus}
              onClick={() => {
                app.setActiveId(added.id);
                app.startDraft({ patientId: added.id });
                router.replace('book-doctor');
              }}
            >
              Book a visit for {first}
            </Button>
            <Button full variant="ghost" onClick={() => router.back()}>
              Done
            </Button>
          </div>
        }
      >
        <Hero icon={Users} title={`${first} is in your family`} body={<>The clinic can see {first} on their patient list now. Switch to {first} any time from the name chip at the top.</>} />
        <Card className="mt-6 flex items-center gap-3">
          <Avatar name={added.fullName} size={52} ring="#d97736" />
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-bold">{added.fullName}</p>
            <p className="text-[14px] text-[var(--pa-text-2)]">
              {added.age} yrs · {added.sex}
              {added.bloodGroup ? ` · ${added.bloodGroup}` : ''}
            </p>
            <p className="text-[13px] text-[var(--pa-text-3)]">Patient code {added.patientCode}</p>
          </div>
        </Card>
      </Screen>
    );
  }

  const age = dob ? ageFromDob(dob) : null;
  const submit = () => {
    const e: Record<string, string> = {};
    if (name.trim().split(/\s+/).length < 1 || name.trim().length < 2) e.name = 'Enter their full name.';
    if (!rel) e.rel = 'Choose how they’re related to you.';
    if (!dob) e.dob = 'Enter their date of birth.';
    else if (dob > TODAY) e.dob = 'Date of birth can’t be in the future.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);
    const p = app.addDependent({ fullName: name.trim(), dob, sex, relationship: rel, allergies: list(allergies), chronicConditions: list(conditions), bloodGroup: blood || undefined });
    router.haptic('success');
    setAdded(p);
  };

  return (
    <Screen
      title="Add a family member"
      close
      footer={
        <Button full icon={UserPlus} onClick={submit}>
          Add to family
        </Button>
      }
    >
      <div className="mb-5 flex flex-col items-center">
        <button type="button" onClick={() => setPhoto((p) => !p)} className="relative" aria-label={photo ? 'Remove photo' : 'Add a photo (optional)'}>
          {photo ? <Avatar name={name || 'New member'} size={84} ring="#d97736" /> : <span className="flex h-[84px] w-[84px] items-center justify-center rounded-full border-2 border-dashed border-[var(--pa-border-strong)] text-[var(--pa-text-3)]"><Baby className="h-9 w-9" aria-hidden="true" /></span>}
          <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--pa-primary)] text-[var(--pa-on-primary)]">
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </span>
        </button>
        <span className="mt-2 text-[13px] text-[var(--pa-text-3)]">Photo (optional)</span>
      </div>

      <Field label="Full name" htmlFor="dep-name" error={errors.name}>
        <TextInput id="dep-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Kabir Patel" autoComplete="off" aria-invalid={Boolean(errors.name)} />
      </Field>
      <div className="mb-4">
        <p className="mb-1.5 text-[14px] font-semibold" id="dep-rel">
          They are your…
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="dep-rel">
          {RELATIONS_DEP.map((r) => (
            <Chip key={r} selected={rel === r} onClick={() => setRel(r)}>
              {r}
            </Chip>
          ))}
        </div>
        {errors.rel && (
          <p className="mt-1.5 text-[13px] font-semibold text-[var(--pa-danger)]" role="alert">
            {errors.rel}
          </p>
        )}
      </div>
      <Field label="Date of birth" htmlFor="dep-dob" error={errors.dob} hint={age !== null && age >= 0 ? `${age} years old` : undefined}>
        <TextInput id="dep-dob" type="date" max={TODAY} value={dob} onChange={(e) => setDob(e.target.value)} aria-invalid={Boolean(errors.dob)} />
      </Field>
      <div className="mb-4">
        <p className="mb-1.5 text-[14px] font-semibold">Sex</p>
        <Segmented label="Sex" value={sex} onChange={setSex} options={[{ value: 'Female', label: 'Female' }, { value: 'Male', label: 'Male' }, { value: 'Other', label: 'Other' }]} />
      </div>
      {age !== null && age >= 18 && (
        <Banner tone="sky" icon={Info} className="mb-4" title="Adding an adult?">
          If they have their own phone, it’s better to invite them — they’ll choose what you can see.{' '}
          <button type="button" onClick={() => router.replace('family-invite')} className="font-bold text-[var(--pa-primary-ink)] underline">
            Invite instead
          </button>
        </Banner>
      )}

      <SectionHeader title="Health details" className="mt-2" />
      <p className="mb-3 text-[14px] text-[var(--pa-text-2)]">Optional, but it helps the doctor. You can add these later.</p>
      <Field label="Blood group" optional htmlFor="dep-blood">
        <Select id="dep-blood" value={blood} onChange={(e) => setBlood(e.target.value)}>
          <option value="">Don’t know</option>
          {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((b) => (
            <option key={b}>{b}</option>
          ))}
        </Select>
      </Field>
      <Field label="Allergies" optional htmlFor="dep-all" hint="Separate with commas, e.g. Peanuts, Penicillin">
        <TextInput id="dep-all" value={allergies} onChange={(e) => setAllergies(e.target.value)} placeholder="None" />
      </Field>
      <Field label="Long-term conditions" optional htmlFor="dep-cond" hint="E.g. Asthma, Diabetes">
        <TextInput id="dep-cond" value={conditions} onChange={(e) => setConditions(e.target.value)} placeholder="None" />
      </Field>
      <p className="flex gap-2 px-1 text-[13px] leading-relaxed text-[var(--pa-text-3)]">
        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        They’ll be added to the clinic’s patient list with you as guardian.
      </p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Invite adult                                                        */
/* ------------------------------------------------------------------ */

const RELATIONS_ADULT = ['Spouse', 'Father', 'Mother', 'Son', 'Daughter', 'Sibling', 'Other'];

export function FamilyInviteView({ sent }: { sent?: { name: string; phone: string; linkId?: string } }) {
  const app = usePatientApp();
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [rel, setRel] = useState('');
  const [perms, setPerms] = useState<FamilyPermissions>({ book: true, viewRecords: true, reminders: true, messages: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ name: string; phone: string } | null>(sent ?? null);

  if (done) {
    const first = firstName(done.name);
    const link = sent?.linkId ? app.family.find((l) => l.id === sent.linkId) : [...app.family].reverse().find((l) => l.status === 'pending' && l.invitedPhone === done.phone);
    return (
      <Screen
        close
        footer={
          <div className="space-y-2">
            <Button full icon={Eye} disabled={!link} onClick={() => link && router.replace('family-approve', { id: link.id })}>
              Preview what {first} sees
            </Button>
            <Button full variant="ghost" onClick={() => router.back()}>
              Done
            </Button>
          </div>
        }
      >
        <Hero icon={Send} title={`Invitation sent to ${first}`} body={<>We sent a text to {done.phone}. Nothing is shared until {first} approves and chooses what you can see.</>} />
        <Card className="mt-6">
          <p className="text-[13px] font-semibold text-[var(--pa-text-3)]">What happens next</p>
          <ol className="mt-2 space-y-2.5 text-[15px]">
            {[`${first} opens the link and signs in.`, `${first} chooses what you can do — and what stays private.`, 'You’ll get a notification when they accept.'].map((s, i) => (
              <li key={s} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--pa-primary-soft)] text-[12px] font-bold text-[var(--pa-primary-ink)]">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </Card>
      </Screen>
    );
  }

  const submit = () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = 'Enter their name.';
    if (phone.length !== 10) e.phone = 'Enter a 10-digit mobile number.';
    if (!rel) e.rel = 'Choose how they’re related to you.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const formatted = `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`;
    app.inviteAdult({ name: name.trim(), phone: formatted, relationship: rel, permissions: perms });
    router.haptic('success');
    setDone({ name: name.trim(), phone: formatted });
  };

  return (
    <Screen
      title="Invite an adult"
      close
      footer={
        <Button full icon={Send} onClick={submit}>
          Send invitation
        </Button>
      }
    >
      <p className="mb-4 text-[15px] leading-relaxed text-[var(--pa-text-2)]">For a parent, partner or grown-up child who has their own phone. They’ll approve access themselves.</p>
      <Field label="Their name" htmlFor="inv-name" error={errors.name}>
        <TextInput id="inv-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Priya Patel" aria-invalid={Boolean(errors.name)} />
      </Field>
      <Field label="Their mobile number" htmlFor="inv-phone" error={errors.phone} hint="We’ll send them a text with a link.">
        <PhoneInput id="inv-phone" value={phone} onChange={setPhone} invalid={Boolean(errors.phone)} />
      </Field>
      <div className="mb-2">
        <p className="mb-1.5 text-[14px] font-semibold" id="inv-rel">
          They are your…
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="inv-rel">
          {RELATIONS_ADULT.map((r) => (
            <Chip key={r} selected={rel === r} onClick={() => setRel(r)}>
              {r}
            </Chip>
          ))}
        </div>
        {errors.rel && (
          <p className="mt-1.5 text-[13px] font-semibold text-[var(--pa-danger)]" role="alert">
            {errors.rel}
          </p>
        )}
      </div>
      <SectionHeader title="What you’d like to help with" />
      <p className="mb-2 text-[14px] text-[var(--pa-text-2)]">They can change any of these before approving.</p>
      <Card className="py-1">
        {PERMS.map((p) => (
          <Checkbox key={p.key} checked={perms[p.key]} onChange={(v) => setPerms((s) => ({ ...s, [p.key]: v }))} label={p.label} description={p.desc} />
        ))}
      </Card>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Approval (what the invited adult sees)                              */
/* ------------------------------------------------------------------ */

export function FamilyApproveView({ link, approved: forcedApproved }: { link?: FamilyLink; approved?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const [perms, setPerms] = useState<FamilyPermissions>(link?.permissions ?? { book: true, viewRecords: false, reminders: true, messages: false });
  const [priv, setPriv] = useState<string[]>(link?.privateCategories.length ? link.privateCategories : ['Mental health']);
  const [approved, setApproved] = useState(Boolean(forcedApproved));
  const [declineOpen, setDeclineOpen] = useState(false);
  const me = app.me;
  const meFirst = firstName(me.fullName);

  if (!link) {
    return (
      <Screen title="Invitation" back>
        <EmptyState icon={UserPlus} tint="neutral" title="This invitation isn’t available" body="It may have been cancelled or already answered." />
      </Screen>
    );
  }
  const invited = link.invitedName ?? 'Family member';

  if (approved || (link.status === 'active' && !forcedApproved && link.approvedAt === TODAY)) {
    return (
      <Screen
        close
        footer={
          <Button full onClick={() => router.back()}>
            Done
          </Button>
        }
      >
        <Hero icon={HeartHandshake} title={`You’ve approved ${meFirst}`} body={<>{meFirst} can now help with what you chose. You can change or remove this any time in Settings → Family.</>} />
        <Card className="mt-6">
          <p className="text-[13px] font-semibold text-[var(--pa-text-3)]">{meFirst} can</p>
          <ul className="mt-2 space-y-1.5">
            {PERMS.filter((p) => perms[p.key]).map((p) => (
              <li key={p.key} className="flex items-center gap-2 text-[15px] font-semibold">
                <p.icon className="h-4 w-4 text-[var(--pa-primary-ink)]" aria-hidden="true" />
                {p.label}
              </li>
            ))}
          </ul>
          {priv.length > 0 && (
            <p className="mt-3 flex items-start gap-2 text-[14px] text-[var(--pa-text-2)]">
              <EyeOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              Kept private: {priv.join(', ')}
            </p>
          )}
        </Card>
        <p className="mt-4 px-1 text-center text-[13px] text-[var(--pa-text-3)]">You’re now linked on the clinic’s patient list.</p>
      </Screen>
    );
  }

  return (
    <Screen
      title="Invitation"
      close
      footer={
        <div className="space-y-2">
          <Button
            full
            icon={ShieldCheck}
            onClick={() => {
              app.updateFamilyLink(link.id, { permissions: perms, privateCategories: priv });
              if (link.status === 'pending') app.approveInvite(link.id);
              router.haptic('success');
              setApproved(true);
            }}
          >
            Approve
          </Button>
          <Button full variant="ghost" onClick={() => setDeclineOpen(true)}>
            Decline
          </Button>
        </div>
      }
      overlay={
        <Dialog
          open={declineOpen}
          onClose={() => setDeclineOpen(false)}
          icon={UserMinus}
          tone="neutral"
          title="Decline this invitation?"
          body={`${meFirst} won’t be able to see or manage anything for you. They’ll be told you declined.`}
          actions={
            <>
              <Button
                variant="outline"
                full
                onClick={() => {
                  app.revokeFamily(link.id);
                  router.toast('Invitation declined');
                  setDeclineOpen(false);
                  router.back();
                }}
              >
                Decline
              </Button>
              <Button variant="ghost" full onClick={() => setDeclineOpen(false)}>
                Go back
              </Button>
            </>
          }
        />
      }
    >
      <Banner tone="lilac" icon={Eye} className="mb-4">
        Demo: this is the screen {invited} sees on their own phone.
      </Banner>
      <div className="flex flex-col items-center text-center">
        <Avatar name={me.fullName} size={72} ring="#0d7f71" />
        <h1 className="mt-3 text-[22px] font-bold leading-tight">{me.fullName} wants to help manage your care</h1>
        <p className="mt-1 text-[15px] text-[var(--pa-text-2)]">
          Invited you as their {link.relationship.toLowerCase()} · {me.phone}
        </p>
      </div>

      <SectionHeader title={`What ${meFirst} can do`} />
      <ListGroup>
        {PERMS.map((p) => (
          <Toggle key={p.key} checked={perms[p.key]} onChange={(v) => setPerms((s) => ({ ...s, [p.key]: v }))} icon={p.icon} tint={p.tint} label={p.label} description={p.desc} />
        ))}
      </ListGroup>

      <SectionHeader title={`Keep private from ${meFirst}`} />
      <p className="mb-2 text-[14px] text-[var(--pa-text-2)]">Records in these areas stay hidden, even if you share your records.</p>
      <Card className="py-1">
        {PRIVATE_CATS.map((c) => (
          <Checkbox key={c} checked={priv.includes(c)} onChange={(v) => setPriv((s) => (v ? [...s, c] : s.filter((x) => x !== c)))} label={c} />
        ))}
      </Card>
      <p className="mt-4 flex gap-2 px-1 text-[13px] leading-relaxed text-[var(--pa-text-3)]">
        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        You can change or remove access at any time. Every time {meFirst} views your records, it’s logged.
      </p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Permissions per member                                              */
/* ------------------------------------------------------------------ */

export function FamilyPermissionsView({ link: forcedLink, revoke }: { link?: FamilyLink; revoke?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const [confirm, setConfirm] = useState(Boolean(revoke));
  const link = forcedLink;
  const profile = link ? app.profiles.find((p) => p.link?.id === link.id) : undefined;
  if (!link || !profile) {
    return (
      <Screen title="Family member" back>
        <EmptyState icon={Users} tint="neutral" title="This person isn’t linked any more" body="Access may have been removed." />
      </Screen>
    );
  }
  const p = profile.patient;
  const first = firstName(p.fullName);
  const minor = link.kind === 'minor';
  const reminders = app.remindersFor(p.id);
  const alertsOn = reminders.length > 0 && reminders.every((r) => r.notifyCaregiver);

  return (
    <Screen
      title={first}
      back
      overlay={
        <Dialog
          open={confirm}
          onClose={() => setConfirm(false)}
          icon={UserMinus}
          tone="danger"
          title={minor ? `Remove ${first} from your family?` : `Stop helping ${first}?`}
          body={`You won’t see ${first}’s appointments, records or reminders any more. Their records stay safely with the clinic.`}
          actions={
            <>
              <Button
                variant="danger"
                full
                onClick={() => {
                  app.revokeFamily(link.id);
                  router.haptic('warning');
                  router.toast(minor ? `${first} removed` : `Access to ${first}’s care removed`);
                  setConfirm(false);
                  router.back();
                }}
              >
                {minor ? 'Remove' : 'Remove access'}
              </Button>
              <Button variant="ghost" full onClick={() => setConfirm(false)}>
                Keep
              </Button>
            </>
          }
        />
      }
    >
      <div className="flex items-center gap-4 pt-1">
        <Avatar name={p.fullName} size={64} ring={profile.color} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] font-bold leading-tight">{p.fullName}</h1>
          <p className="text-[15px] text-[var(--pa-text-2)]">
            {link.relationship} · {p.age} yrs
          </p>
          <p className="text-[13px] text-[var(--pa-text-3)]">Patient code {p.patientCode}</p>
        </div>
      </div>
      {p.allergies.length > 0 && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--pa-danger-bg)] px-3 py-1.5 text-[13px] font-bold text-[var(--pa-danger)]">
          Allergy: {p.allergies.join(', ')}
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button
          variant="soft"
          size="md"
          onClick={() => {
            app.setActiveId(p.id);
            router.toast(`Now showing ${first}’s health`);
            router.tab('home');
          }}
        >
          Switch to {first}
        </Button>
        <Button
          variant="outline"
          size="md"
          onClick={() => {
            app.startDraft({ patientId: p.id });
            router.push('book-doctor');
          }}
        >
          Book for {first}
        </Button>
      </div>

      {minor ? (
        <>
          <SectionHeader title="Access" />
          <Card tone="mint">
            <p className="text-[16px] font-bold">You manage {first}’s care</p>
            <p className="mt-1 text-[14px] leading-relaxed text-[var(--pa-text-2)]">
              As guardian you can book visits, see records, get reminders and message the clinic for {first}
              {p.dob ? ` until ${longDate(eighteenth(p.dob))}, when they turn 18.` : '.'}
            </p>
          </Card>
        </>
      ) : (
        <>
          <SectionHeader title={`What ${first} lets you do`} />
          <ListGroup>
            {PERMS.map((x) => (
              <Toggle
                key={x.key}
                checked={link.permissions[x.key]}
                onChange={(v) => {
                  app.updateFamilyLink(link.id, { permissions: { ...link.permissions, [x.key]: v } });
                  router.toast(v ? 'Access updated' : `${first} will be told you turned this off`);
                }}
                icon={x.icon}
                tint={x.tint}
                label={x.label}
                description={x.desc}
              />
            ))}
          </ListGroup>
          <p className="mt-2 px-1 text-[13px] text-[var(--pa-text-3)]">
            {first} approved these on {link.approvedAt ? longDate(link.approvedAt) : '—'}. Only {first} can give you more access.
          </p>
          <SectionHeader title="Kept private by them" />
          <Card>
            {link.privateCategories.length ? (
              <div className="flex flex-wrap gap-2">
                {link.privateCategories.map((c) => (
                  <Pill key={c} tone="lilac" icon={EyeOff}>
                    {c}
                  </Pill>
                ))}
              </div>
            ) : (
              <p className="text-[15px] text-[var(--pa-text-2)]">Nothing is kept private from you.</p>
            )}
            <p className="mt-2 text-[13px] text-[var(--pa-text-3)]">Records in these areas never appear for you. Only {first} can change this.</p>
          </Card>
        </>
      )}

      {reminders.length > 0 && (
        <>
          <SectionHeader title="Medicines" />
          <Card padded={false}>
            <Toggle
              checked={alertsOn}
              onChange={(v) => {
                reminders.forEach((r) => app.updateReminder(r.id, { notifyCaregiver: v }));
                router.toast(v ? `You’ll be told if ${first} misses a dose` : 'Missed-dose alerts off');
              }}
              icon={HeartHandshake}
              tint="peach"
              label="Missed-dose alerts to me"
              description={`${reminders.length} medicine${reminders.length === 1 ? '' : 's'} with reminders`}
            />
          </Card>
        </>
      )}

      <SectionHeader title="More" />
      <ListGroup>
        <ListRow icon={History} tint="neutral" title="Access log" subtitle={`When records for ${first} were viewed`} onPress={() => router.push('family-access-log')} />
      </ListGroup>
      <Button variant="danger" full size="md" icon={UserMinus} className="mt-5" onClick={() => setConfirm(true)}>
        {minor ? `Remove ${first} from family` : 'Remove my access'}
      </Button>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Family calendar                                                     */
/* ------------------------------------------------------------------ */

export function FamilyCalendarView({ state }: { state?: 'empty' }) {
  const app = usePatientApp();
  const router = useRouter();
  const [hidden, setHidden] = useState<string[]>([]);
  const all = state === 'empty' ? [] : app.familyUpcoming;
  const list = all.filter((a) => !hidden.includes(a.patientId));
  const strip = Array.from({ length: 14 }, (_, i) => addDaysISO(TODAY, i));
  const groups: { date: string; items: Appointment[] }[] = [];
  for (const a of list) {
    const g = groups.find((x) => x.date === a.date);
    if (g) g.items.push(a);
    else groups.push({ date: a.date, items: [a] });
  }
  const colorOf = (pid: string) => app.profileOf(pid)?.color ?? 'var(--pa-text-3)';

  return (
    <Screen title="Family calendar" large back>
      {all.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          tint="lilac"
          title="No upcoming visits"
          body="Visits for everyone in your family show up here together."
          action={
            <Button
              full
              variant="soft"
              icon={CalendarPlus}
              onClick={() => {
                app.startDraft();
                router.push('book-who');
              }}
            >
              Book a visit
            </Button>
          }
        />
      ) : (
        <>
          <ChipRow label="Show people">
            {app.profiles.map((p) => {
              const on = !hidden.includes(p.patient.id);
              return (
                <button
                  key={p.patient.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setHidden((h) => (on ? [...h, p.patient.id] : h.filter((x) => x !== p.patient.id)))}
                  className={cx('inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-3 text-[14px] font-semibold transition', on ? 'border-[var(--pa-border-strong)] bg-[var(--pa-surface)]' : 'border-dashed border-[var(--pa-border)] text-[var(--pa-text-3)]')}
                >
                  <span className="h-3 w-3 rounded-full" style={{ background: on ? p.color : 'transparent', boxShadow: on ? undefined : `inset 0 0 0 2px ${p.color}` }} aria-hidden="true" />
                  {p.kind === 'self' ? 'You' : firstName(p.patient.fullName)}
                </button>
              );
            })}
          </ChipRow>

          <Card className="mt-3" padded={false}>
            <p className="px-4 pt-3 text-[13px] font-bold text-[var(--pa-text-2)]">Next 2 weeks</p>
            <div className="pa-scroll flex gap-1 overflow-x-auto px-3 pb-3 pt-2">
              {strip.map((d) => {
                const dp = dayParts(d);
                const day = list.filter((a) => a.date === d);
                return (
                  <span key={d} className={cx('flex w-10 shrink-0 flex-col items-center gap-1 rounded-xl py-1.5', d === TODAY && 'bg-[var(--pa-primary-soft)]')} aria-label={`${dayLabel(d)}: ${day.length} visit${day.length === 1 ? '' : 's'}`}>
                    <span className="text-[11px] font-bold text-[var(--pa-text-3)]">{dp.wd.slice(0, 2)}</span>
                    <span className="text-[15px] font-bold tabular-nums">{dp.day}</span>
                    <span className="flex h-2 gap-0.5" aria-hidden="true">
                      {day.slice(0, 3).map((a) => (
                        <span key={a.id} className="h-2 w-2 rounded-full" style={{ background: colorOf(a.patientId) }} />
                      ))}
                    </span>
                  </span>
                );
              })}
            </div>
          </Card>

          {groups.length === 0 && <p className="mt-6 text-center text-[15px] text-[var(--pa-text-2)]">No visits for the people selected.</p>}
          {groups.map((g) => (
            <section key={g.date} aria-label={dayLabel(g.date)}>
              <SectionHeader title={dayLabel(g.date) === 'Today' || dayLabel(g.date) === 'Tomorrow' ? `${dayLabel(g.date)} · ${dayParts(g.date).day} ${dayParts(g.date).month}` : dayLabel(g.date)} />
              <div className="space-y-2.5">
                {g.items.map((a) => {
                  const prof = app.profileOf(a.patientId);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => router.push('appointment', { id: a.id })}
                      className="relative flex w-full items-center gap-3 overflow-hidden rounded-[22px] border border-[var(--pa-border)] bg-[var(--pa-surface)] py-3.5 pl-5 pr-3 text-left shadow-[var(--pa-shadow)] active:scale-[0.99]"
                    >
                      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: colorOf(a.patientId) }} aria-hidden="true" />
                      <span className="w-[58px] shrink-0">
                        <span className="block text-[16px] font-bold tabular-nums">{time12(a.startTime).replace(/ (AM|PM)/, '')}</span>
                        <span className="block text-[12px] font-semibold text-[var(--pa-text-3)]">{time12(a.startTime).slice(-2)}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-[16px] font-bold">
                          {prof?.kind === 'self' ? 'You' : firstName(a.patientName)}
                          <span className="font-normal text-[var(--pa-text-3)]">·</span>
                          <span className="truncate text-[15px] font-semibold text-[var(--pa-text-2)]">{a.type}</span>
                        </span>
                        <span className="block truncate text-[14px] text-[var(--pa-text-2)]">{a.doctorName}</span>
                        <span className="mt-1.5 block">
                          <StatusPill status={a.status} />
                        </span>
                      </span>
                      <ChevronRight className="h-5 w-5 shrink-0 text-[var(--pa-text-3)]" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      )}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Access log                                                          */
/* ------------------------------------------------------------------ */

export function FamilyAccessLogView({ state }: { state?: 'empty' }) {
  const app = usePatientApp();
  const shareViews = app.shares.flatMap((s) => s.accessLog.map((a) => ({ at: a.at, who: s.recipientLabel, what: `Opened shared ${s.items.map((i) => i.title).join(', ')}` })));
  const entries = state === 'empty' ? [] : [...app.familyAccessLog, ...shareViews].sort((a, b) => b.at.localeCompare(a.at));
  const groups: { date: string; items: typeof entries }[] = [];
  for (const e of entries) {
    const d = e.at.split(' ')[0];
    const g = groups.find((x) => x.date === d);
    if (g) g.items.push(e);
    else groups.push({ date: d, items: [e] });
  }
  return (
    <Screen title="Access log" large back subtitle="Every time someone viewed or changed health records in your family.">
      {entries.length === 0 ? (
        <EmptyState icon={History} tint="neutral" title="Nothing yet" body="When a caregiver or a shared link opens records, it’s listed here." />
      ) : (
        groups.map((g) => (
          <section key={g.date} aria-label={dayLabel(g.date)}>
            <SectionHeader title={dayLabel(g.date) === 'Today' || dayLabel(g.date) === 'Yesterday' ? dayLabel(g.date) : longDate(g.date)} />
            <ListGroup>
              {g.items.map((e, i) => (
                <ListRow
                  key={i}
                  icon={e.what.startsWith('Booked') ? CalendarPlus : Eye}
                  tint={e.who === 'You' ? 'primary' : 'lilac'}
                  title={e.what}
                  subtitle={`${e.who} · ${time12(e.at.split(' ')[1] ?? '09:00')}`}
                />
              ))}
            </ListGroup>
          </section>
        ))
      )}
      <p className="mt-4 flex gap-2 px-1 text-[13px] leading-relaxed text-[var(--pa-text-3)]">
        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        Adults you help can see the same log for their own records.
      </p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Routes & gallery                                                    */
/* ------------------------------------------------------------------ */

function ApproveRoute() {
  const { id } = useParams();
  const app = usePatientApp();
  const link = app.family.find((l) => l.id === id);
  return <FamilyApproveView key={id} link={link} />;
}
function PermissionsRoute() {
  const { id } = useParams();
  const app = usePatientApp();
  return <FamilyPermissionsView link={app.family.find((l) => l.id === id && l.status === 'active')} />;
}

export const familyRoutes: RouteMap = {
  family: () => <FamilyListView />,
  'family-add': () => <FamilyAddView />,
  'family-invite': () => <FamilyInviteView />,
  'family-approve': ApproveRoute,
  'family-permissions': PermissionsRoute,
  'family-calendar': () => <FamilyCalendarView />,
  'family-access-log': () => <FamilyAccessLogView />,
};

const SAMPLE_INVITE: FamilyLink = {
  id: 'sample-invite', memberId: '', relationship: 'Wife', kind: 'adult', status: 'pending', permissions: { book: true, viewRecords: true, reminders: true, messages: false }, invitedName: 'Priya Patel', invitedPhone: '+91 98861 40213', privateCategories: [],
};

function SampleApprove({ approved }: { approved?: boolean }) {
  const app = usePatientApp();
  const link = app.family.find((l) => l.status === 'pending') ?? SAMPLE_INVITE;
  return <FamilyApproveView link={link} approved={approved} />;
}
function SamplePermissions({ kind, revoke }: { kind: 'adult' | 'minor'; revoke?: boolean }) {
  const app = usePatientApp();
  const link = app.family.find((l) => l.kind === kind && l.status === 'active');
  const shown = link && kind === 'adult' ? { ...link, privateCategories: link.privateCategories.length ? link.privateCategories : ['Mental health'] } : link;
  return <FamilyPermissionsView link={shown} revoke={revoke} />;
}
function SampleAdded() {
  const app = usePatientApp();
  const p = app.profiles.find((x) => x.kind === 'minor')?.patient;
  return <FamilyAddView done={p} />;
}

export const familyScreens: ScreenSpec[] = [
  { id: 'family-list', module: 'family', name: 'Family', note: 'Everyone with coloured rings, what each person allows, a pending invite, and quick links.', route: 'family', render: () => <FamilyListView /> },
  { id: 'family-age-up', module: 'family', name: 'Family · turning 18', note: 'Age-up notice: the minor can get their own account; records move with them and approval is needed to keep helping.', route: 'family', render: () => <FamilyListView ageUp /> },
  { id: 'family-add', module: 'family', name: 'Add a child or dependent', note: 'Name, relationship, birth date, sex and optional health details.', route: 'family-add', render: () => <FamilyAddView /> },
  { id: 'family-add-done', module: 'family', name: 'Dependent added', note: 'Confirms the clinic now sees them on the web patient list; offers booking for them.', route: 'family-add', render: () => <SampleAdded /> },
  { id: 'family-invite', module: 'family', name: 'Invite an adult', note: 'Name, +91 number, relationship and what you’d like to help with.', route: 'family-invite', render: () => <FamilyInviteView /> },
  { id: 'family-invite-sent', module: 'family', name: 'Invitation sent', note: 'Nothing is shared until they approve.', route: 'family-invite', render: () => <FamilyInviteView sent={{ name: 'Priya Patel', phone: '+91 98861 40213', linkId: 'fam-3' }} /> },
  { id: 'family-approve', module: 'family', name: 'Approval (invited adult)', note: 'What the invited adult sees: choose permissions and private categories, then approve or decline.', route: 'family-approve', routeParams: { id: 'fam-3' }, render: () => <SampleApprove /> },
  { id: 'family-approved', module: 'family', name: 'Approval · done', note: 'Summary of what the caregiver can do and what stays private.', route: 'family-approve', routeParams: { id: 'fam-3' }, render: () => <SampleApprove approved /> },
  { id: 'family-permissions-adult', module: 'family', name: 'Permissions · adult', note: 'What a parent allows, topics kept private, missed-dose alerts and remove access.', route: 'family-permissions', routeParams: { id: 'fam-2' }, render: () => <SamplePermissions kind="adult" /> },
  { id: 'family-permissions-minor', module: 'family', name: 'Permissions · child', note: 'Guardian manages everything until the child turns 18.', route: 'family-permissions', routeParams: { id: 'fam-1' }, render: () => <SamplePermissions kind="minor" /> },
  { id: 'family-revoke', module: 'family', name: 'Remove access', note: 'States the consequence; records stay with the clinic.', route: 'family-permissions', routeParams: { id: 'fam-2' }, render: () => <SamplePermissions kind="adult" revoke /> },
  { id: 'family-calendar', module: 'family', name: 'Family calendar', note: 'Everyone’s upcoming visits together, coloured per person, with filters.', route: 'family-calendar', render: () => <FamilyCalendarView /> },
  { id: 'family-calendar-empty', module: 'family', name: 'Family calendar · empty', note: 'No upcoming visits for anyone.', route: 'family-calendar', render: () => <FamilyCalendarView state="empty" /> },
  { id: 'family-access-log', module: 'family', name: 'Access log', note: 'Who viewed or changed records, including shared-link opens.', route: 'family-access-log', render: () => <FamilyAccessLogView /> },
];
