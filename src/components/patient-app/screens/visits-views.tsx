'use client';

/** D1 · Visit summaries, prescriptions, medicine detail and refill. */

import React, { useState } from 'react';
import {
  Bell,
  CalendarCheck,
  CalendarPlus,
  ChevronRight,
  ClipboardList,
  Download,
  FileText,
  FlaskConical,
  Lock,
  MessageCircle,
  Pill as PillIcon,
  RefreshCw,
  Share2,
  ShieldCheck,
  Stethoscope,
  TriangleAlert,
} from 'lucide-react';
import type { PrescriptionItem } from '@/types/clinic';
import { TODAY } from '@/lib/seed';
import { usePatientApp, type MedReminder, type Prescription, type Visit } from '../core/PatientAppContext';
import { useRouter } from '../core/router';
import { dayLabel, doctorPhoto, frequencyText, longDate, plainInstruction, time12 } from '../core/format';
import {
  ActiveProfileBanner,
  Avatar,
  Banner,
  Button,
  Card,
  Checkbox,
  Chip,
  ChipRow,
  EmptyState,
  Field,
  Hero,
  IconButton,
  IconTile,
  KeyValue,
  ListGroup,
  ListRow,
  Pill,
  ProfileSwitcher,
  Screen,
  SearchBar,
  SectionHeader,
  Segmented,
  SkeletonList,
  TextArea,
  cx,
} from '../core/ui';
import { DateBlock, daysLeft, Eyebrow, formIcon, isoEnd, monthYear, plainDiagnosis, SAFETY_COPY, tintFor } from './visits-shared';

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

function useDownload() {
  const router = useRouter();
  return (what: string) => {
    router.haptic('success');
    router.toast(`${what} saved to your phone as a PDF`, 'success');
  };
}

function LockedRecords({ who }: { who?: string }) {
  const router = useRouter();
  return (
    <EmptyState
      icon={Lock}
      tint="lilac"
      title="Visit summaries are switched off"
      body={`${who ? `${who} chose` : 'You chose'} not to receive health records in the app. Turn on record sharing to see summaries and prescriptions after each visit.`}
      action={
        <Button full variant="soft" icon={ShieldCheck} onClick={() => router.push('consents')}>
          Review record sharing
        </Button>
      }
    />
  );
}

function NotFound({ what }: { what: string }) {
  const router = useRouter();
  return (
    <EmptyState
      icon={FileText}
      tint="neutral"
      title={`We couldn’t find this ${what}`}
      body="It may have been removed or belongs to another profile."
      action={
        <Button full variant="soft" onClick={() => router.back()}>
          Go back
        </Button>
      }
    />
  );
}

/* ------------------------------------------------------------------ */
/* Visit list                                                          */
/* ------------------------------------------------------------------ */

export function VisitsListView({ state, list }: { state?: 'loading' | 'locked' | 'empty'; list?: Visit[] }) {
  const app = usePatientApp();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [doc, setDoc] = useState<string>('all');
  const locked = state === 'locked' || (!state && !list && !app.recordSharingAllowed(app.active.patient.id));
  const all = state === 'empty' ? [] : list ?? app.visits;
  const doctors = Array.from(new Map(all.filter((v) => v.doctor).map((v) => [v.doctor!.id, v.doctor!])).values());
  const filtered = all.filter((v) => {
    if (doc !== 'all' && v.doctor?.id !== doc) return false;
    if (!q.trim()) return true;
    const hay = [v.doctor?.name, v.doctor?.specialty, v.appointment?.reason, v.consultation.chiefComplaint, ...v.consultation.diagnoses, ...v.consultation.diagnoses.map((d) => plainDiagnosis(d).plain), ...v.consultation.prescription.map((i) => i.name)]
      .join(' ')
      .toLowerCase();
    return hay.includes(q.trim().toLowerCase());
  });
  const groups: { month: string; items: Visit[] }[] = [];
  for (const v of filtered) {
    const m = monthYear(v.date);
    const g = groups.find((x) => x.month === m);
    if (g) g.items.push(v);
    else groups.push({ month: m, items: [v] });
  }

  return (
    <Screen title="Visit summaries" large back headerExtra={<ProfileSwitcher />}>
      <ActiveProfileBanner />
      {state === 'loading' ? (
        <SkeletonList rows={4} />
      ) : locked ? (
        <LockedRecords who={app.active.kind === 'self' ? undefined : app.active.patient.fullName.split(' ')[0]} />
      ) : all.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          tint="mint"
          title="No visit summaries yet"
          body="After your doctor finishes a visit, a simple summary of what they found and what to do next appears here."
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
          <SearchBar value={q} onChange={setQ} placeholder="Search doctor, condition or medicine" />
          {doctors.length > 1 && (
            <ChipRow className="mt-3" label="Filter by doctor">
              <Chip selected={doc === 'all'} onClick={() => setDoc('all')}>
                All doctors
              </Chip>
              {doctors.map((d) => (
                <Chip key={d.id} selected={doc === d.id} onClick={() => setDoc(d.id)}>
                  {d.name.replace('Dr. ', 'Dr ')}
                </Chip>
              ))}
            </ChipRow>
          )}
          {filtered.length === 0 && <EmptyState icon={ClipboardList} tint="neutral" title="No matching visits" body="Try a different word, or clear the doctor filter." />}
          {groups.map((g) => (
            <section key={g.month} aria-label={g.month}>
              <SectionHeader title={g.month} />
              <ol className="relative space-y-3 before:absolute before:bottom-6 before:left-[23px] before:top-6 before:w-0.5 before:bg-[var(--pa-border)]">
                {g.items.map((v) => {
                  const dx = v.consultation.diagnoses[0];
                  const meds = v.consultation.prescription.length;
                  return (
                    <li key={v.id} className="relative">
                      <button
                        type="button"
                        onClick={() => router.push('visit', { id: v.consultation.appointmentId })}
                        className="flex w-full items-start gap-3 rounded-[22px] border border-[var(--pa-border)] bg-[var(--pa-surface)] p-3.5 text-left shadow-[var(--pa-shadow)] active:scale-[0.99]"
                      >
                        <DateBlock iso={v.date} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[16px] font-bold leading-snug">{dx ? plainDiagnosis(dx).plain.split(' — ')[0] : v.appointment?.reason ?? 'Consultation'}</span>
                          <span className="mt-0.5 block text-[14px] text-[var(--pa-text-2)]">
                            {v.doctor?.name ?? v.consultation.doctorName}
                            {v.doctor ? ` · ${v.doctor.specialty}` : ''}
                          </span>
                          <span className="mt-2 flex flex-wrap gap-1.5">
                            {meds > 0 && <Pill tone="mint" icon={PillIcon}>{meds} medicine{meds > 1 ? 's' : ''}</Pill>}
                            {v.consultation.labOrders.length > 0 && <Pill tone="sky" icon={FlaskConical}>{v.consultation.labOrders.length} test{v.consultation.labOrders.length > 1 ? 's' : ''}</Pill>}
                            {v.followUpDate && v.followUpDate >= TODAY && <Pill tone="lilac" icon={CalendarCheck}>Follow-up {dayLabel(v.followUpDate)}</Pill>}
                          </span>
                        </span>
                        <ChevronRight className="mt-4 h-5 w-5 shrink-0 text-[var(--pa-text-3)]" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </>
      )}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Visit summary                                                       */
/* ------------------------------------------------------------------ */

export function VisitSummaryView({ visit, locked }: { visit?: Visit; locked?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const download = useDownload();
  if (locked) {
    return (
      <Screen title="Visit summary" back>
        <LockedRecords />
      </Screen>
    );
  }
  if (!visit) {
    return (
      <Screen title="Visit summary" back>
        <NotFound what="visit summary" />
      </Screen>
    );
  }
  const c = visit.consultation;
  const d = visit.doctor;
  const profile = app.profileOf(c.patientId);
  const forOther = c.patientId !== app.me.id;
  const vitals = [
    { label: 'Blood pressure', value: c.vitals.bp, unit: 'mmHg' },
    { label: 'Pulse', value: c.vitals.pulse, unit: 'per min' },
    { label: 'Temperature', value: c.vitals.tempC, unit: '°C' },
    { label: 'Oxygen', value: c.vitals.spo2, unit: '%' },
    { label: 'Weight', value: c.vitals.weightKg, unit: 'kg' },
  ].filter((v) => v.value && v.value !== '—');
  const hasMeds = c.prescription.some((i) => i.frequency !== 'SOS' && i.frequency !== 'STAT');
  const remindersOn = app.reminders.some((r) => r.consultationId === c.id && r.status === 'active');
  const bookFollowUp = () => {
    app.startDraft({ doctorId: c.doctorId, patientId: c.patientId, type: 'Follow-up', reason: `Follow-up: ${visit.appointment?.reason ?? c.chiefComplaint}` });
    router.push('book-slot');
  };
  const share = () => router.push('share', { items: `visit:${c.id}` });

  return (
    <Screen
      title="Visit summary"
      back
      actions={
        <>
          <IconButton icon={Share2} label="Share summary" onClick={share} />
          <IconButton icon={Download} label="Download PDF" onClick={() => download('Visit summary')} />
        </>
      }
      footer={
        visit.followUpDate && visit.followUpDate >= TODAY ? (
          <Button full icon={CalendarPlus} onClick={bookFollowUp}>
            Book follow-up
          </Button>
        ) : hasMeds && !remindersOn ? (
          <Button full icon={Bell} onClick={() => router.push('set-reminders', { id: c.id })}>
            Set medicine reminders
          </Button>
        ) : (
          <Button full variant="soft" icon={Download} onClick={() => download('Visit summary')}>
            Download PDF
          </Button>
        )
      }
    >
      {/* header */}
      <Card className="mt-1">
        <div className="flex items-center gap-3">
          <Avatar name={d?.name ?? c.doctorName} src={doctorPhoto(d)} size={56} />
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-bold leading-snug">{d?.name ?? c.doctorName}</p>
            <p className="text-[14px] text-[var(--pa-text-2)]">{d ? `${d.specialty} · ${d.qualifications}` : 'Doctor'}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Pill tone="primary" icon={CalendarCheck}>{longDate(visit.date)}</Pill>
          {visit.appointment && <Pill tone="neutral">{visit.appointment.type}</Pill>}
          {forOther && profile && (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-bold" style={{ background: `${profile.color}1f` }}>
              <span className="h-2 w-2 rounded-full" style={{ background: profile.color }} aria-hidden="true" />
              For {profile.patient.fullName.split(' ')[0]}
            </span>
          )}
        </div>
      </Card>

      {/* diagnosis */}
      <SectionHeader title="What the doctor found" />
      <Card tone="mint" className="space-y-3">
        {c.diagnoses.length === 0 && <p className="text-[16px] font-semibold">No diagnosis recorded</p>}
        {c.diagnoses.map((dx) => {
          const p = plainDiagnosis(dx);
          return (
            <div key={dx} className="flex gap-3">
              <Stethoscope className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pa-ink-mint)]" aria-hidden="true" />
              <div>
                <p className="text-[16px] font-bold leading-snug">{p.plain}</p>
                {p.medical && <p className="mt-0.5 text-[13px] text-[var(--pa-text-2)]">Medical term: {p.medical}</p>}
              </div>
            </div>
          );
        })}
      </Card>
      {c.chiefComplaint && (
        <p className="mt-3 px-1 text-[14px] leading-relaxed text-[var(--pa-text-2)]">
          <span className="font-semibold text-[var(--pa-text)]">Why you came: </span>
          {c.chiefComplaint}
        </p>
      )}

      {/* advice */}
      {c.advice && (
        <>
          <SectionHeader title="What to do next" />
          <Card>
            <ul className="space-y-2.5">
              {c.advice
                .split(/(?<=\.)\s+/)
                .filter(Boolean)
                .map((s) => (
                  <li key={s} className="flex gap-2.5 text-[15px] leading-relaxed">
                    <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[var(--pa-primary)]" aria-hidden="true" />
                    {s}
                  </li>
                ))}
            </ul>
          </Card>
        </>
      )}

      {/* medicines */}
      {c.prescription.length > 0 && (
        <>
          <SectionHeader title="Medicines" action="Prescription" onAction={() => router.push('prescription', { id: c.id })} />
          <ListGroup label="Medicines">
            {c.prescription.map((item, i) => (
              <ListRow
                key={item.id}
                icon={formIcon(item.form)}
                tint={tintFor(i)}
                title={`${item.name}`}
                subtitle={plainInstruction(item)}
                onPress={() => router.push('medicine', { rx: c.id, item: item.id })}
              />
            ))}
          </ListGroup>
          {hasMeds && (
            <Button variant={remindersOn ? 'ghost' : 'soft'} full size="md" icon={Bell} className="mt-3" onClick={() => router.push('set-reminders', { id: c.id })}>
              {remindersOn ? 'Reminders are on · Edit times' : 'Set reminders for these medicines'}
            </Button>
          )}
        </>
      )}

      {/* tests */}
      {c.labOrders.length > 0 && (
        <>
          <SectionHeader title="Tests ordered" />
          <ListGroup label="Tests ordered">
            {c.labOrders.map((t) => (
              <ListRow key={t} icon={FlaskConical} tint="sky" title={t} subtitle="We’ll tell you when the result is ready." />
            ))}
          </ListGroup>
        </>
      )}

      {/* follow-up */}
      {visit.followUpDate && (
        <>
          <SectionHeader title="Follow-up" />
          <Card tone="lilac" className="flex items-center gap-3">
            <IconTile icon={CalendarCheck} tint="lilac" size={44} className="bg-[var(--pa-surface)]" />
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-bold">{visit.followUpDate >= TODAY ? `Come back around ${dayLabel(visit.followUpDate)}` : `Follow-up was due ${longDate(visit.followUpDate)}`}</p>
              <p className="text-[14px] text-[var(--pa-text-2)]">{d?.name ?? c.doctorName} asked to see {forOther ? 'them' : 'you'} again in {c.followUpDays} days.</p>
            </div>
          </Card>
        </>
      )}

      {/* vitals */}
      {vitals.length > 0 && (
        <>
          <SectionHeader title="Measured at this visit" />
          <div className="grid grid-cols-2 gap-2.5">
            {vitals.map((v) => (
              <div key={v.label} className="rounded-2xl border border-[var(--pa-border)] bg-[var(--pa-surface)] p-3">
                <p className="text-[13px] text-[var(--pa-text-2)]">{v.label}</p>
                <p className="mt-0.5 text-[18px] font-bold tabular-nums">
                  {v.value} <span className="text-[13px] font-semibold text-[var(--pa-text-3)]">{v.unit}</span>
                </p>
              </div>
            ))}
          </div>
        </>
      )}

      {/* more actions */}
      <SectionHeader title="More" />
      <ListGroup>
        <ListRow icon={Share2} tint="primary" title="Share this summary" subtitle="Send a secure link that expires" onPress={share} />
        <ListRow icon={Download} tint="primary" title="Download PDF" subtitle="With the clinic letterhead" onPress={() => download('Visit summary')} />
        <ListRow
          icon={MessageCircle}
          tint="primary"
          title="Ask the clinic a question"
          onPress={() => router.push('new-message', { topic: 'appointment', appointmentId: c.appointmentId, about: `Visit on ${longDate(visit.date)}` })}
        />
      </ListGroup>
      <p className="mt-4 flex gap-2 px-1 text-[13px] leading-relaxed text-[var(--pa-text-3)]">
        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        This summary shows what {d?.name ?? c.doctorName} shared with you. Signed on {longDate(visit.date)}.
      </p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Prescriptions list                                                  */
/* ------------------------------------------------------------------ */

export function PrescriptionsView({ state, tab: initialTab = 'active' }: { state?: 'loading' | 'empty' | 'locked'; tab?: 'active' | 'past' }) {
  const app = usePatientApp();
  const router = useRouter();
  const download = useDownload();
  const [tab, setTab] = useState<'active' | 'past'>(initialTab);
  const list = state === 'empty' ? [] : app.prescriptions;
  const activeList = list.filter((p) => p.active);
  const pastList = list.filter((p) => !p.active);
  const shown = tab === 'active' ? activeList : pastList;
  const locked = state === 'locked' || (!state && !app.recordSharingAllowed(app.active.patient.id));

  return (
    <Screen title="Prescriptions" large back headerExtra={<ProfileSwitcher />}>
      <ActiveProfileBanner />
      {locked ? (
        <LockedRecords />
      ) : (
        <>
          <Segmented
            label="Prescriptions"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'active', label: 'Active', badge: activeList.length || undefined },
              { value: 'past', label: 'Past' },
            ]}
          />
          <div className="mt-4 space-y-3">
            {state === 'loading' ? (
              <SkeletonList rows={3} />
            ) : shown.length === 0 ? (
              <EmptyState
                icon={PillIcon}
                tint="mint"
                title={tab === 'active' ? 'No active prescriptions' : 'No past prescriptions'}
                body={tab === 'active' ? 'When a doctor prescribes medicines, they appear here with simple instructions and reminders.' : 'Finished courses are kept here so you can look back.'}
              />
            ) : (
              shown.map((p) => <PrescriptionCard key={p.id} rx={p} onOpen={() => router.push('prescription', { id: p.id })} onDownload={() => download('Prescription')} />)
            )}
          </div>
        </>
      )}
    </Screen>
  );
}

function PrescriptionCard({ rx, onOpen, onDownload }: { rx: Prescription; onOpen: () => void; onDownload: () => void }) {
  const left = Math.max(0, ...rx.items.map((i) => daysLeft(rx.date, i)));
  return (
    <article className="rounded-[22px] border border-[var(--pa-border)] bg-[var(--pa-surface)] shadow-[var(--pa-shadow)]">
      <button type="button" onClick={onOpen} className="block w-full rounded-t-[22px] p-4 pb-3 text-left active:bg-[var(--pa-surface-2)]">
        <span className="flex items-center gap-3">
          <Avatar name={rx.doctor?.name ?? rx.consultation.doctorName} src={doctorPhoto(rx.doctor)} size={40} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[16px] font-bold">{rx.doctor?.name ?? rx.consultation.doctorName}</span>
            <span className="block text-[13px] text-[var(--pa-text-2)]">{longDate(rx.date)}</span>
          </span>
          <ChevronRight className="h-5 w-5 text-[var(--pa-text-3)]" aria-hidden="true" />
        </span>
        <span className="mt-3 block space-y-1.5">
          {rx.items.map((i) => {
            const Icon = formIcon(i.form);
            return (
              <span key={i.id} className="flex items-center gap-2 text-[15px]">
                <Icon className="h-4 w-4 shrink-0 text-[var(--pa-primary-ink)]" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate font-semibold">{i.name}</span>
                <span className="shrink-0 text-[13px] text-[var(--pa-text-2)]">{i.frequency === 'SOS' ? 'When needed' : frequencyText(i.frequency)}</span>
              </span>
            );
          })}
        </span>
      </button>
      <div className="flex items-center justify-between border-t border-[var(--pa-border)] py-1 pl-4 pr-1.5">
        {rx.active ? (
          <Pill tone="success" icon={CalendarCheck}>{left <= 1 ? 'Last day today' : `${left} days left`}</Pill>
        ) : (
          <Pill tone="neutral">Finished {longDate(rx.endDate)}</Pill>
        )}
        <IconButton icon={Download} label={`Download prescription from ${longDate(rx.date)}`} onClick={onDownload} />
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Prescription detail                                                 */
/* ------------------------------------------------------------------ */

export function PrescriptionDetailView({ rx, reminders: forced }: { rx?: Prescription; reminders?: MedReminder[] }) {
  const app = usePatientApp();
  const router = useRouter();
  const download = useDownload();
  if (!rx) {
    return (
      <Screen title="Prescription" back>
        <NotFound what="prescription" />
      </Screen>
    );
  }
  const patient = app.profileOf(rx.patientId)?.patient ?? (rx.patientId === app.me.id ? app.me : undefined);
  const reminders = forced ?? app.reminders.filter((r) => r.consultationId === rx.id && r.status !== 'ended');
  const remindable = rx.items.filter((i) => i.frequency !== 'SOS' && i.frequency !== 'STAT');
  const needsReminders = rx.active && remindable.length > 0 && reminders.length === 0;
  const ask = () => router.push('new-message', { topic: 'prescription', about: `Prescription from ${rx.consultation.doctorName}, ${longDate(rx.date)}` });

  return (
    <Screen
      title="Prescription"
      back
      actions={<IconButton icon={Share2} label="Share prescription" onClick={() => router.push('share', { items: `prescription:${rx.id}` })} />}
      footer={
        needsReminders ? (
          <Button full icon={Bell} onClick={() => router.push('set-reminders', { id: rx.id })}>
            Set reminders
          </Button>
        ) : (
          <Button full icon={RefreshCw} onClick={() => router.push('refill', { id: rx.id })}>
            Request a refill
          </Button>
        )
      }
    >
      {/* letterhead */}
      <article className="mt-1 overflow-hidden rounded-[22px] border border-[var(--pa-border)] bg-[var(--pa-surface)] shadow-[var(--pa-shadow)]" aria-label="Prescription">
        <header className="flex items-start gap-3 bg-[var(--pa-primary-soft)] px-4 py-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--pa-primary)] text-[18px] font-black text-[var(--pa-on-primary)]" aria-hidden="true">
            +
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-bold text-[var(--pa-primary-ink)]">{app.clinic.name}</p>
            <p className="text-[12px] leading-snug text-[var(--pa-text-2)]">{app.clinic.address}</p>
            <p className="text-[12px] text-[var(--pa-text-2)]">{app.clinic.phone}</p>
          </div>
        </header>
        <div className="grid grid-cols-2 gap-3 border-b border-dashed border-[var(--pa-border-strong)] px-4 py-3 text-[13px]">
          <div>
            <Eyebrow>Doctor</Eyebrow>
            <p className="mt-0.5 font-semibold">{rx.consultation.doctorName}</p>
            {rx.doctor && <p className="text-[12px] text-[var(--pa-text-2)]">{rx.doctor.qualifications}</p>}
          </div>
          <div>
            <Eyebrow>Patient</Eyebrow>
            <p className="mt-0.5 font-semibold">{patient?.fullName ?? rx.consultation.patientName}</p>
            {patient && <p className="text-[12px] text-[var(--pa-text-2)]">{patient.age} yrs · {patient.sex}</p>}
          </div>
          <div>
            <Eyebrow>Date</Eyebrow>
            <p className="mt-0.5 font-semibold">{longDate(rx.date)}</p>
          </div>
          <div>
            <Eyebrow>Status</Eyebrow>
            <p className={cx('mt-0.5 font-semibold', rx.active ? 'text-[var(--pa-success)]' : 'text-[var(--pa-text-2)]')}>{rx.active ? `Active until ${dayLabel(rx.endDate)}` : 'Finished'}</p>
          </div>
        </div>
        {patient && patient.allergies.length > 0 && (
          <p className="flex items-center gap-2 bg-[var(--pa-danger-bg)] px-4 py-2 text-[13px] font-semibold text-[var(--pa-danger)]">
            <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            Allergies: {patient.allergies.join(', ')}
          </p>
        )}
        <ol className="px-4 py-2">
          <li className="pb-1 pt-2 font-serif text-[26px] font-bold italic leading-none text-[var(--pa-primary-ink)]" aria-hidden="true">
            Rx
          </li>
          {rx.items.map((item, i) => (
            <li key={item.id} className={cx(i > 0 && 'border-t border-[var(--pa-border)]')}>
              <button type="button" onClick={() => router.push('medicine', { rx: rx.id, item: item.id })} className="flex w-full items-start gap-3 py-3 text-left">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--pa-surface-2)] text-[12px] font-bold">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-bold">
                    {item.name} <span className="font-semibold text-[var(--pa-text-2)]">· {item.strength}</span>
                  </span>
                  <span className="mt-0.5 block text-[15px] leading-snug">{plainInstruction(item)}</span>
                  <span className="mt-1 block text-[13px] text-[var(--pa-text-3)]">
                    {item.quantity}
                    {item.instructions ? ` · ${item.instructions}` : ''}
                  </span>
                </span>
                <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-[var(--pa-text-3)]" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
        {rx.consultation.advice && (
          <div className="mx-4 mb-3 rounded-2xl bg-[var(--pa-surface-2)] p-3 text-[14px] leading-relaxed">
            <Eyebrow className="mb-1">Advice</Eyebrow>
            {rx.consultation.advice}
          </div>
        )}
        <footer className="flex items-center justify-between border-t border-[var(--pa-border)] px-4 py-3 text-[12px] text-[var(--pa-text-3)]">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[var(--pa-success)]" aria-hidden="true" />
            Digitally signed by {rx.consultation.doctorName}
          </span>
        </footer>
      </article>

      {/* reminders */}
      <SectionHeader title="Reminders" />
      {reminders.length > 0 ? (
        <ListGroup label="Reminders">
          {reminders.map((r) => (
            <ListRow
              key={r.id}
              icon={Bell}
              tint={r.status === 'paused' ? 'neutral' : 'mint'}
              title={r.name}
              subtitle={r.status === 'paused' ? 'Paused' : r.times.map(time12).join(' · ')}
              meta={`Until ${dayLabel(r.endDate)}`}
              onPress={() => router.push('reminder-edit', { id: r.id })}
            />
          ))}
        </ListGroup>
      ) : remindable.length > 0 && rx.active ? (
        <Card tone="mint">
          <div className="flex items-start gap-3">
            <IconTile icon={Bell} tint="mint" size={44} className="bg-[var(--pa-surface)]" />
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-bold">Set reminders for these medicines?</p>
              <p className="mt-0.5 text-[14px] leading-snug text-[var(--pa-text-2)]">We’ll suggest times from your meal times. You can change them.</p>
            </div>
          </div>
        </Card>
      ) : (
        <p className="px-1 text-[14px] text-[var(--pa-text-2)]">{rx.active ? 'These medicines are taken only when needed, so there are no reminders.' : 'This course has finished, so reminders are off.'}</p>
      )}

      <SectionHeader title="Need help?" />
      <ListGroup>
        <ListRow icon={RefreshCw} tint="primary" title="Request a refill" subtitle="The clinic replies in Messages" onPress={() => router.push('refill', { id: rx.id })} />
        <ListRow icon={MessageCircle} tint="primary" title="Ask about this medicine" subtitle="Your prescription is attached" onPress={ask} />
        <ListRow icon={Download} tint="primary" title="Download PDF" subtitle="With clinic letterhead, for your pharmacy" onPress={() => download('Prescription')} />
      </ListGroup>
      <Banner tone="sky" icon={ShieldCheck} className="mt-4">
        {SAFETY_COPY}
      </Banner>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Medicine detail                                                     */
/* ------------------------------------------------------------------ */

export function MedicineView({ rx, item }: { rx?: Prescription; item?: PrescriptionItem }) {
  const app = usePatientApp();
  const router = useRouter();
  if (!rx || !item) {
    return (
      <Screen title="Medicine" back>
        <NotFound what="medicine" />
      </Screen>
    );
  }
  const Icon = formIcon(item.form);
  const left = daysLeft(rx.date, item);
  const end = isoEnd(rx.date, item.durationDays);
  const reminder = app.reminders.find((r) => r.consultationId === rx.id && r.itemId === item.id && r.status !== 'ended');
  const sos = item.frequency === 'SOS' || item.frequency === 'STAT';
  const ask = () => router.push('new-message', { topic: 'prescription', about: `${item.name} ${item.strength}` });

  return (
    <Screen
      title="Medicine"
      back
      footer={
        <Button full variant="soft" icon={MessageCircle} onClick={ask}>
          Ask the clinic about this medicine
        </Button>
      }
    >
      <div className="flex items-center gap-4 pt-1">
        <IconTile icon={Icon} tint="mint" size={64} className="rounded-[22px]" />
        <div className="min-w-0 flex-1">
          <h1 className="text-[24px] font-bold leading-tight">{item.name}</h1>
          <p className="text-[15px] text-[var(--pa-text-2)]">
            {item.generic} · {item.strength} · {item.form}
          </p>
        </div>
      </div>

      <Card tone="primary" className="mt-5">
        <Eyebrow className="text-[var(--pa-primary-ink)]">How to take it</Eyebrow>
        <p className="mt-1.5 text-[19px] font-bold leading-snug text-[var(--pa-text)]">{plainInstruction(item)}</p>
        {item.instructions && <p className="mt-2 text-[15px] leading-snug text-[var(--pa-text-2)]">Doctor’s note: {item.instructions}</p>}
      </Card>

      <Card className="mt-3" padded={false}>
        <div className="divide-y divide-[var(--pa-border)] px-4">
          <KeyValue label="Dose" value={`${item.dose} ${item.form === 'Syrup' || item.form === 'Suspension' ? 'ml' : item.form.toLowerCase()}`} />
          <KeyValue label="How often" value={sos ? 'Only when needed' : frequencyText(item.frequency)} />
          <KeyValue label="When" value={item.timing} />
          <KeyValue label="For how long" value={`${item.durationDays} day${item.durationDays === 1 ? '' : 's'}`} />
          <KeyValue label="Days left" value={left > 0 ? `${left} day${left === 1 ? '' : 's'} (until ${dayLabel(end)})` : 'Course finished'} />
          <KeyValue label="Quantity" value={item.quantity} />
          <KeyValue label="Prescribed by" value={rx.consultation.doctorName} />
        </div>
      </Card>

      {!sos && left > 0 && (
        <>
          <SectionHeader title="Reminder" />
          {reminder ? (
            <ListGroup>
              <ListRow icon={Bell} tint="mint" title={reminder.status === 'paused' ? 'Paused' : reminder.times.map(time12).join(' · ')} subtitle="Tap to change times" onPress={() => router.push('reminder-edit', { id: reminder.id })} />
            </ListGroup>
          ) : (
            <Button full variant="outline" size="md" icon={Bell} onClick={() => router.push('set-reminders', { id: rx.id })}>
              Set a reminder
            </Button>
          )}
        </>
      )}

      <Banner tone="sky" icon={ShieldCheck} className="mt-5" title="Stay safe">
        {SAFETY_COPY} Don’t change the dose on your own — ask {rx.consultation.doctorName} first.
      </Banner>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Refill request                                                      */
/* ------------------------------------------------------------------ */

export function RefillView({ rx, sent: forcedSent }: { rx?: Prescription; sent?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>(() => rx?.items.map((i) => i.id) ?? []);
  const [note, setNote] = useState('');
  const [sentId, setSentId] = useState<string | null>(forcedSent ? 'sample' : null);
  if (!rx) {
    return (
      <Screen title="Request a refill" back>
        <NotFound what="prescription" />
      </Screen>
    );
  }

  if (sentId) {
    return (
      <Screen
        close
        footer={
          <div className="space-y-2">
            <Button full icon={MessageCircle} onClick={() => (sentId === 'sample' ? router.back() : router.replace('thread', { id: sentId }))}>
              Open the conversation
            </Button>
            <Button full variant="ghost" onClick={() => router.back()}>
              Done
            </Button>
          </div>
        }
      >
        <Hero
          icon={RefreshCw}
          title="Refill request sent"
          body={
            <>
              The clinic can see your request in their inbox now. They usually reply within {app.clinic.responseTimeTarget}.
            </>
          }
        />
        <Card className="mt-6">
          <Eyebrow>You asked for</Eyebrow>
          <ul className="mt-2 space-y-1.5">
            {rx.items
              .filter((i) => picked.includes(i.id))
              .map((i) => (
                <li key={i.id} className="flex items-center gap-2 text-[15px] font-semibold">
                  <PillIcon className="h-4 w-4 text-[var(--pa-primary-ink)]" aria-hidden="true" />
                  {i.name}
                </li>
              ))}
          </ul>
          <p className="mt-3 text-[13px] text-[var(--pa-text-3)]">Prescribed by {rx.consultation.doctorName} on {longDate(rx.date)}</p>
        </Card>
      </Screen>
    );
  }

  const send = () => {
    const chosen = rx.items.filter((i) => picked.includes(i.id));
    let conv = null;
    if (chosen.length === rx.items.length) conv = app.requestRefill(rx.id);
    else
      conv = app.sendMessage({
        subject: 'Refill request',
        topic: 'Prescription',
        body: `Please renew my prescription for ${chosen.map((i) => i.name).join(', ')} (from ${rx.consultation.doctorName}).`,
      });
    if (!conv) {
      router.toast('Couldn’t send. Check your connection and try again.', 'danger');
      return;
    }
    if (note.trim()) app.sendMessage({ conversationId: conv.id, body: note.trim() });
    router.haptic('success');
    setSentId(conv.id);
  };

  return (
    <Screen
      title="Request a refill"
      back
      footer={
        <Button full icon={RefreshCw} disabled={picked.length === 0} onClick={send}>
          Send request
        </Button>
      }
    >
      <p className="text-[15px] leading-relaxed text-[var(--pa-text-2)]">Choose the medicines you need more of. The clinic will check with {rx.consultation.doctorName} and reply in Messages.</p>
      <SectionHeader title="Medicines" />
      <Card>
        {rx.items.map((i) => (
          <Checkbox
            key={i.id}
            checked={picked.includes(i.id)}
            onChange={(v) => setPicked((p) => (v ? [...p, i.id] : p.filter((x) => x !== i.id)))}
            label={`${i.name} · ${i.strength}`}
            description={plainInstruction(i)}
          />
        ))}
      </Card>
      {picked.length === 0 && <p className="mt-2 px-1 text-[13px] font-semibold text-[var(--pa-warn)]">Choose at least one medicine.</p>}
      <div className="mt-5">
        <Field label="Anything to add?" optional htmlFor="refill-note" hint="For example: “I have 3 tablets left.”">
          <TextArea id="refill-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Write a short note" />
        </Field>
      </div>
      <Banner tone="sky" icon={ShieldCheck}>
        A refill is only given if your doctor agrees it’s still right for you.
      </Banner>
    </Screen>
  );
}
