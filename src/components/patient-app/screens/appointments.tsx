'use client';

/**
 * C1 · Appointments: tab, detail (timeline + map), reschedule, cancel,
 * pre-visit info, rating, calendar and directions sheets, and the
 * cancelled-by-clinic / doctor-changed states. Bills (C4) live in
 * ./bills and are merged into this module's exports.
 */

import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CalendarX2,
  Car,
  CircleCheck,
  ClipboardList,
  Copy,
  FileText,
  HeartPulse,
  IdCard,
  Info,
  Map as MapIcon,
  MessageCircle,
  Navigation,
  Phone,
  Pill as PillIcon,
  ReceiptText,
  RefreshCw,
  Share2,
  TriangleAlert,
  UserRoundCog,
  Utensils,
} from 'lucide-react';
import type { Appointment } from '@/types/clinic';
import { TODAY } from '@/lib/seed';
import { addDaysISO, formatMonth } from '@/lib/dates';
import type { RouteMap, ScreenSpec } from '../core/registry';
import { usePatientApp } from '../core/PatientAppContext';
import { useParams, useRouter } from '../core/router';
import { useSamples } from '../core/fixtures';
import {
  Avatar,
  Banner,
  Button,
  Card,
  Chip,
  ChipRow,
  ChoiceList,
  Dialog,
  Divider,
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
  SectionHeader,
  Segmented,
  Sheet,
  SkeletonList,
  StatusPill,
  TextArea,
  cx,
} from '../core/ui';
import { countdown, dayLabel, doctorPhoto, firstName, longDate, time12 } from '../core/format';
import {
  AppointmentCard,
  DateBlock,
  DoctorLine,
  MapPreview,
  StatusTimeline,
  addMinutes,
  cancelledByClinic,
  doctorChangeOf,
  floorOf,
  isUpcomingAt,
  minsUntil,
  splitToken,
  useAptParam,
  weekdayShort,
  Stars,
  StarPicker,
  STAR_WORDS,
} from './appointments-shared';
import { billsRoutes, billsScreens } from './bills';
import { useBilling } from '@/context/BillingContext';

type Samples = ReturnType<typeof useSamples>;
/** Render-prop helper so gallery frames can use live-looking sample data. */
function Sample({ children }: { children: (s: Samples) => React.ReactNode }) {
  const s = useSamples();
  return <>{children(s)}</>;
}

function NotFound({ what = 'visit' }: { what?: string }) {
  const router = useRouter();
  return (
    <Screen title="Not found" back>
      <EmptyState icon={CalendarX2} tint="neutral" title={`We couldn’t find this ${what}`} body="It may have been moved or removed. Check your list of visits." action={<Button full onClick={() => router.tab('appointments')}>Go to my visits</Button>} />
    </Screen>
  );
}

/* ================================================================== */
/* Appointments tab                                                    */
/* ================================================================== */

type Seg = 'upcoming' | 'past';

function AppointmentsTab({ initialSeg = 'upcoming', loading, forceEmpty, initialWho }: { initialSeg?: Seg; loading?: boolean; forceEmpty?: boolean; initialWho?: string }) {
  const app = usePatientApp();
  const router = useRouter();
  const { profiles, appointmentsFor, activeId, now, hydrated, queueInfo, t, startDraft } = app;
  const [seg, setSeg] = useState<Seg>(initialSeg);
  const [whoState, setWho] = useState<string | null>(initialWho ?? null);
  const who = whoState ?? activeId;

  const { upcoming, past } = useMemo(() => {
    const ids = who === 'all' ? profiles.map((p) => p.patient.id) : [who];
    const all = ids.flatMap((id) => appointmentsFor(id));
    const up = all.filter((a) => isUpcomingAt(a, now)).sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
    const pa = all.filter((a) => !isUpcomingAt(a, now)).sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime));
    return forceEmpty ? { upcoming: [], past: [] } : { upcoming: up, past: pa };
  }, [appointmentsFor, forceEmpty, now, profiles, who]);

  const list = seg === 'upcoming' ? upcoming : past;
  const today = seg === 'upcoming' ? list.filter((a) => a.date === TODAY) : [];
  const rest = seg === 'upcoming' ? list.filter((a) => a.date !== TODAY) : list;
  const groups = useMemo(() => {
    const m = new Map<string, Appointment[]>();
    for (const a of rest) {
      const k = a.date.slice(0, 7);
      m.set(k, [...(m.get(k) ?? []), a]);
    }
    return [...m.entries()];
  }, [rest]);
  const showPerson = who === 'all';
  const open = (a: Appointment) => router.push('appointment', { id: a.id });

  return (
    <Screen
      title={t('appointments')}
      large
      tab="appointments"
      fab
      actions={<IconButton icon={CalendarDays} label="Family calendar" onClick={() => router.push('family-calendar')} />}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <Segmented<Seg>
          label="Show"
          value={seg}
          onChange={setSeg}
          className="flex-1"
          options={[
            { value: 'upcoming', label: 'Upcoming', badge: upcoming.length || undefined },
            { value: 'past', label: 'Past' },
          ]}
        />
        <ProfileSwitcher compact />
      </div>
      {profiles.length > 1 && (
        <ChipRow label="Whose visits" className="mb-4">
          <Chip selected={who === 'all'} onClick={() => setWho('all')}>
            Everyone
          </Chip>
          {profiles.map((p) => (
            <Chip key={p.patient.id} selected={who === p.patient.id} onClick={() => setWho(p.patient.id)}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} aria-hidden="true" />
              {p.kind === 'self' ? 'You' : firstName(p.patient.fullName)}
            </Chip>
          ))}
        </ChipRow>
      )}

      {loading || !hydrated ? (
        <SkeletonList rows={4} />
      ) : list.length === 0 ? (
        seg === 'upcoming' ? (
          <EmptyState
            icon={CalendarPlus}
            title="No upcoming visits"
            body="When you book a visit, it shows up here with reminders and check-in."
            action={
              <Button
                full
                onClick={() => {
                  startDraft();
                  router.push('book-who');
                }}
              >
                Book a visit
              </Button>
            }
          />
        ) : (
          <EmptyState icon={CalendarCheck} tint="sky" title="No past visits yet" body="After your first visit, the summary, prescription and bill appear here." />
        )
      ) : (
        <>
          {today.length > 0 && (
            <section aria-labelledby="apt-today">
              <h2 id="apt-today" className="mb-2 flex items-center gap-2 text-[17px] font-bold">
                <span className="h-2 w-2 rounded-full bg-[var(--pa-primary)]" aria-hidden="true" />
                Today
              </h2>
              <ul className="space-y-3">
                {today.map((a) => {
                  const q = queueInfo(a.id);
                  const until = minsUntil(a.date, a.startTime, now);
                  return (
                    <li key={a.id}>
                      <AppointmentCard
                        apt={a}
                        showPerson={showPerson}
                        onPress={() => (q ? router.push('queue', { id: a.id }) : open(a))}
                        extra={
                          <span className="mt-3 flex items-center gap-2 rounded-2xl bg-[var(--pa-primary-soft)] px-3 py-2 text-[14px] font-semibold text-[var(--pa-primary-ink)]">
                            {q ? (
                              <>
                                <span className="pa-anim-pulse h-2.5 w-2.5 rounded-full bg-[var(--pa-primary)]" aria-hidden="true" />
                                {q.state === 'called' ? `Please go to ${q.room}` : q.state === 'in_consultation' ? 'With the doctor now' : `Token ${q.entry.tokenNo} · ${q.ahead === 0 ? 'You’re next' : `${q.ahead} ahead of you`}`}
                              </>
                            ) : (
                              <>
                                <CalendarClock className="h-4 w-4" aria-hidden="true" />
                                {until > 0 ? `${countdown(until)} · check-in opens 1 hour before` : 'Check-in is open'}
                              </>
                            )}
                          </span>
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {groups.map(([month, items]) => (
            <section key={month} aria-labelledby={`apt-${month}`}>
              <h2 id={`apt-${month}`} className="mb-2 mt-6 text-[14px] font-bold uppercase tracking-wide text-[var(--pa-text-3)] first:mt-0">
                {formatMonth(`${month}-01`)}
              </h2>
              <ul className="space-y-3">
                {items.map((a) => (
                  <li key={a.id}>
                    <AppointmentCard apt={a} showPerson={showPerson} onPress={() => open(a)} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </Screen>
  );
}

/* ================================================================== */
/* Detail                                                              */
/* ================================================================== */

type DetailSheet = 'calendar' | 'calendar-added' | 'directions' | null;

function AppointmentDetailView({ apt, sheet: initialSheet = null, forceCheckIn, changedFrom }: { apt: Appointment; sheet?: DetailSheet; forceCheckIn?: boolean; changedFrom?: string }) {
  const app = usePatientApp();
  const router = useRouter();
  const { doctorById, clinic, checkInWindow, now, profileOf, visitByAppointment, ratings, startDraft, queueInfo } = app;
  const { rowForAppointment, money } = useBilling();
  const [sheet, setSheet] = useState<DetailSheet>(initialSheet);
  const doctor = doctorById(apt.doctorId);
  const profile = profileOf(apt.patientId);
  const win = checkInWindow(apt);
  const canCheckIn = forceCheckIn || win.open;
  const until = minsUntil(apt.date, apt.startTime, now);
  const isActive = ['scheduled', 'confirmed'].includes(apt.status);
  const inQueue = ['waiting', 'checked_in', 'in_consultation'].includes(apt.status);
  const byClinic = cancelledByClinic(apt);
  const changed = changedFrom ?? doctorChangeOf(apt);
  const visit = apt.status === 'completed' ? visitByAppointment(apt.id) : undefined;
  const bill = rowForAppointment(apt.id);
  const rated = ratings[apt.id];
  const q = inQueue ? queueInfo(apt.id) : null;

  const rebook = () => {
    startDraft({ doctorId: apt.doctorId, patientId: apt.patientId, type: apt.type, reason: apt.reason });
    router.push('book-slot');
  };
  const followUp = () => {
    startDraft({ doctorId: apt.doctorId, patientId: apt.patientId, type: 'Follow-up', reason: `Follow-up: ${apt.reason}` });
    router.push('book-slot');
  };

  let footer: React.ReactNode;
  if (isActive) {
    footer = (
      <div className="flex gap-2">
        <Button variant="soft" icon={RefreshCw} className="flex-1" onClick={() => router.push('reschedule', { id: apt.id })}>
          Reschedule
        </Button>
        <Button variant="outline" className="flex-1" onClick={() => router.push('cancel', { id: apt.id })}>
          Cancel visit
        </Button>
      </div>
    );
  } else if (inQueue) {
    footer = (
      <Button full onClick={() => router.push('queue', { id: apt.id })}>
        See my place in the queue
      </Button>
    );
  } else if (apt.status === 'completed') {
    footer = (
      <Button full icon={CalendarPlus} onClick={followUp}>
        Book a follow-up
      </Button>
    );
  } else {
    footer = (
      <Button full icon={CalendarPlus} onClick={rebook}>
        {byClinic ? 'Pick a new time' : 'Book again'}
      </Button>
    );
  }

  return (
    <Screen
      title="Visit details"
      back
      actions={<IconButton icon={Share2} label="Share visit details" onClick={() => router.toast('Visit details ready to share', 'success')} />}
      footer={footer}
      overlay={
        <>
          <CalendarSheet apt={apt} open={sheet === 'calendar' || sheet === 'calendar-added'} added={sheet === 'calendar-added'} onAdded={() => setSheet('calendar-added')} onClose={() => setSheet(null)} />
          <DirectionsSheet open={sheet === 'directions'} onClose={() => setSheet(null)} />
        </>
      }
    >
      {/* Who & status */}
      <Card className="mb-3">
        <div className="flex items-start gap-3">
          <Avatar name={apt.doctorName} src={doctorPhoto(doctor)} size={60} square />
          <div className="min-w-0 flex-1">
            <h1 className="text-[20px] font-bold leading-tight">{apt.doctorName}</h1>
            <p className="mt-0.5 text-[14px] text-[var(--pa-text-2)]">{doctor?.specialty ?? 'Doctor'} · {apt.type}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <StatusPill status={apt.status} />
              {profile && profile.kind !== 'self' && (
                <Pill tone="neutral">
                  <span className="h-2 w-2 rounded-full" style={{ background: profile.color }} aria-hidden="true" />
                  For {firstName(apt.patientName)}
                </Pill>
              )}
            </div>
          </div>
        </div>
        <Divider className="my-3" />
        <div className="flex items-center gap-3">
          <DateBlock date={apt.date} tone={isActive || inQueue ? 'primary' : 'muted'} />
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-bold">{dayLabel(apt.date)} · {time12(apt.startTime)}</p>
            <p className="text-[14px] text-[var(--pa-text-2)]">
              {longDate(apt.date)} · {apt.durationMin} min
            </p>
            {isActive && until > 0 && <p className="mt-0.5 text-[13px] font-semibold text-[var(--pa-primary-ink)]">{countdown(until)}</p>}
          </div>
        </div>
      </Card>

      {/* State notices */}
      {byClinic && (
        <Banner tone="danger" icon={CalendarX2} title="The clinic had to cancel this visit" className="mb-3">
          {apt.cancelledReason ? `Reason: ${apt.cancelledReason}. ` : ''}We’re sorry for the trouble. There’s no charge, and you can pick a new time with the same doctor or the earliest available one.
        </Banner>
      )}
      {apt.status === 'cancelled' && !byClinic && (
        <Banner tone="neutral" icon={CalendarX2} title="You cancelled this visit" className="mb-3">
          The time was released for other patients. You can book again whenever you’re ready.
        </Banner>
      )}
      {apt.status === 'no_show' && (
        <Banner tone="warn" icon={Info} title="We missed you at this visit" className="mb-3">
          If something came up, that’s okay. Book a new time when it suits you.
        </Banner>
      )}
      {changed && isActive && (
        <Card tone="sky" className="mb-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--pa-surface)] text-[var(--pa-ink-sky)]" aria-hidden="true">
              <UserRoundCog className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-bold">Your doctor has changed</p>
              <p className="mt-0.5 text-[14px] leading-snug text-[var(--pa-text-2)]">
                {changed} isn’t available, so {apt.doctorName} will see you at the same time. If you’d rather not, you can reschedule or cancel with no penalty.
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-[var(--pa-surface)] p-3">
            <DoctorLine doctor={doctor} name={apt.doctorName} sub={`${doctor?.specialty ?? ''}${doctor?.experienceYears ? ` · ${doctor.experienceYears} yrs` : ''}`} size={44} />
          </div>
          <div className="mt-3 flex gap-2">
            <Button size="md" className="flex-1" onClick={() => router.toast('Thanks, see you then', 'success')}>
              That’s fine
            </Button>
            <Button size="md" variant="outline" className="flex-1" onClick={() => router.push('doctor', { id: apt.doctorId })}>
              View profile
            </Button>
          </div>
        </Card>
      )}

      {/* Check-in / queue */}
      {isActive && apt.date === TODAY && (
        <Card tone="ocean" className="mb-3">
          {canCheckIn ? (
            <>
              <p className="text-[17px] font-bold">Check-in is open</p>
              <p className="mt-1 text-[14px] leading-snug opacity-85">Tell the clinic you’re here. You’ll see your place in the queue right away.</p>
              <Button variant="white" full className="mt-3" onClick={() => router.push('checkin', { id: apt.id })}>
                Check in
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <CalendarClock className="h-6 w-6 shrink-0 opacity-85" aria-hidden="true" />
              <p className="text-[15px] leading-snug">{win.opensAt && until > 60 ? `Check-in opens at ${time12(win.opensAt)}, 1 hour before your visit.` : win.reason}</p>
            </div>
          )}
        </Card>
      )}
      {q && (
        <Card tone="ocean" className="mb-3" onClick={() => router.push('queue', { id: apt.id })}>
          <div className="flex items-center gap-3">
            <span className="pa-anim-pulse h-3 w-3 shrink-0 rounded-full bg-[var(--pa-primary)]" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold uppercase tracking-wide opacity-75">Token {splitToken(q.entry.tokenNo).num}</p>
              <p className="text-[17px] font-bold">{q.state === 'called' ? `Please go to ${q.room}` : q.state === 'in_consultation' ? `With ${apt.doctorName}` : q.ahead === 0 ? 'You’re next' : `${q.ahead} ${q.ahead === 1 ? 'patient' : 'patients'} ahead of you`}</p>
            </div>
          </div>
        </Card>
      )}

      {/* After the visit */}
      {apt.status === 'completed' && (
        <>
          <SectionHeader title="From this visit" />
          <ListGroup>
            <ListRow icon={FileText} tint="mint" title="Visit summary" subtitle={visit ? 'Diagnosis, advice and next steps' : 'Not shared yet'} onPress={() => router.push('visit', { id: apt.id })} />
            {visit && visit.consultation.prescription.length > 0 && (
              <ListRow icon={PillIcon} tint="lilac" title="Prescription" subtitle={`${visit.consultation.prescription.length} ${visit.consultation.prescription.length === 1 ? 'medicine' : 'medicines'}`} onPress={() => router.push('prescription', { id: visit.id })} />
            )}
            {bill && (
              <ListRow
                icon={ReceiptText}
                tint="peach"
                title={bill.totals.balance > 0 ? `Bill · ${money(bill.totals.balance)} due` : 'Bill · paid'}
                subtitle={bill.invoice.number}
                onPress={() => router.push('bill', { id: bill.invoice.id })}
              />
            )}
          </ListGroup>
          <Card className="mt-3">
            {rated ? (
              <div className="flex items-center gap-3">
                <Stars value={rated.rating} size={20} />
                <p className="text-[14px] text-[var(--pa-text-2)]">Thanks for rating this visit.</p>
              </div>
            ) : (
              <>
                <p className="text-[16px] font-bold">How was your visit?</p>
                <p className="text-[14px] text-[var(--pa-text-2)]">One tap helps the clinic improve.</p>
                <StarPicker value={0} onChange={(n) => router.push('rate', { id: apt.id, stars: String(n) })} className="mt-2" />
              </>
            )}
          </Card>
        </>
      )}

      {/* Timeline */}
      {apt.status !== 'cancelled' && apt.status !== 'no_show' && (
        <>
          <SectionHeader title="Progress" />
          <Card>
            <StatusTimeline apt={apt} />
          </Card>
        </>
      )}

      {/* Details */}
      <SectionHeader title="Details" />
      <Card padded={false} className="px-4 py-1">
        <KeyValue label="Reason" value={apt.reason || apt.type} />
        <Divider />
        <KeyValue label="Token" value={<span className="tabular-nums">{apt.tokenNo}</span>} />
        <Divider />
        <KeyValue label="Room" value={`${doctor?.room ?? '—'} · ${floorOf(doctor?.room ?? '')}`} />
        {apt.staffNotes && !apt.staffNotes.startsWith('Pre-check-in') && (
          <>
            <Divider />
            <KeyValue label="Your notes" value={<span className="font-normal">{apt.staffNotes.split('\n')[0]}</span>} />
          </>
        )}
      </Card>

      {/* Location */}
      <SectionHeader title="Location" />
      <Card padded={false} className="overflow-hidden p-2">
        <MapPreview label={clinic.name} onPress={() => setSheet('directions')} />
        <div className="px-2 pb-1 pt-3">
          <p className="text-[16px] font-semibold">{clinic.name}</p>
          <p className="mt-0.5 text-[14px] leading-snug text-[var(--pa-text-2)]">{clinic.address}</p>
          <div className="mt-3 flex gap-2">
            <Button size="md" variant="soft" icon={Navigation} className="flex-1" onClick={() => setSheet('directions')}>
              Directions
            </Button>
            <Button size="md" variant="outline" icon={Phone} className="flex-1" onClick={() => router.toast(`Calling ${clinic.phone}…`)}>
              Call clinic
            </Button>
          </div>
        </div>
      </Card>

      {/* More */}
      {(isActive || inQueue) && (
        <>
          <SectionHeader title="Before you go" />
          <ListGroup>
            <ListRow icon={ClipboardList} tint="lemon" title="What to bring" subtitle="ID, old reports, medicines list" onPress={() => router.push('pre-visit', { id: apt.id })} />
            {isActive && <ListRow icon={CalendarPlus} tint="sky" title="Add to calendar" subtitle="With 1-day and 1-hour alerts" onPress={() => setSheet('calendar')} />}
            <ListRow icon={MessageCircle} tint="mint" title="Message the clinic" subtitle="About this visit" onPress={() => router.push('new-message', { topic: 'Appointment', appointmentId: apt.id })} />
          </ListGroup>
        </>
      )}
      {apt.status === 'completed' && (
        <ListGroup className="mt-3">
          <ListRow icon={MessageCircle} tint="mint" title="Ask a question about this visit" onPress={() => router.push('new-message', { topic: 'Appointment', appointmentId: apt.id })} />
        </ListGroup>
      )}
    </Screen>
  );
}

function CalendarSheet({ apt, open, added, onAdded, onClose }: { apt: Appointment; open: boolean; added: boolean; onAdded: () => void; onClose: () => void }) {
  const router = useRouter();
  const { clinic } = usePatientApp();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={added ? 'Added to your calendar' : 'Add to calendar'}
      footer={
        added ? (
          <Button full variant="soft" onClick={onClose}>
            Done
          </Button>
        ) : (
          <Button
            full
            icon={CalendarPlus}
            onClick={() => {
              router.haptic('success');
              router.toast('Added with 1-day and 1-hour alerts', 'success');
              onAdded();
            }}
          >
            Add to calendar
          </Button>
        )
      }
    >
      {added && (
        <div className="mb-3 flex items-center gap-2 rounded-2xl bg-[var(--pa-success-bg)] p-3 text-[14px] font-semibold text-[var(--pa-success)]" role="status">
          <CircleCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
          Added with 1-day and 1-hour alerts.
        </div>
      )}
      <div className="flex gap-3 rounded-2xl border border-[var(--pa-border)] p-3">
        <span className="w-1 shrink-0 rounded-full bg-[var(--pa-primary)]" aria-hidden="true" />
        <div className="min-w-0 flex-1 text-[14px]">
          <p className="text-[16px] font-bold">Visit with {apt.doctorName}</p>
          <p className="mt-1 text-[var(--pa-text-2)]">
            {weekdayShort(apt.date)}, {longDate(apt.date)} · {time12(apt.startTime)}–{time12(addMinutes(apt.startTime, apt.durationMin))}
          </p>
          <p className="mt-1 text-[var(--pa-text-2)]">{clinic.name}, {clinic.address}</p>
          <p className="mt-2 flex items-center gap-1.5 font-semibold text-[var(--pa-text)]">
            <CalendarClock className="h-4 w-4" aria-hidden="true" /> Alerts: 1 day before, 1 hour before
          </p>
        </div>
      </div>
      <p className="mt-3 text-[13px] text-[var(--pa-text-3)]">If the time changes, we’ll update the event for you.</p>
    </Sheet>
  );
}

function DirectionsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { clinic } = usePatientApp();
  const go = (app: string) => {
    router.toast(`Opening ${app}…`);
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Get directions">
      <p className="mb-3 text-[14px] leading-snug text-[var(--pa-text-2)]">{clinic.address}</p>
      <ListGroup>
        <ListRow icon={MapIcon} tint="mint" title="Google Maps" subtitle="Driving, transit or walking" onPress={() => go('Google Maps')} />
        <ListRow icon={Navigation} tint="sky" title="Apple Maps" onPress={() => go('Apple Maps')} />
        <ListRow
          icon={Copy}
          tint="neutral"
          title="Copy address"
          chevron={false}
          onPress={() => {
            router.toast('Address copied', 'success');
            onClose();
          }}
        />
      </ListGroup>
      <p className="mt-3 flex items-center gap-1.5 text-[13px] text-[var(--pa-text-3)]">
        <Car className="h-4 w-4" aria-hidden="true" /> Paid parking in the basement. Lift to the 2nd floor.
      </p>
    </Sheet>
  );
}

function AppointmentRoute() {
  const { id } = useParams();
  const apt = useAptParam(id);
  if (!apt) return <NotFound />;
  return <AppointmentDetailView apt={apt} />;
}

/* ================================================================== */
/* Reschedule                                                          */
/* ================================================================== */

function RescheduleView({ apt, preset, confirm: initialConfirm, taken: initialTaken, done: initialDone, forceLate }: { apt: Appointment; preset?: { date: string; time: string }; confirm?: boolean; taken?: boolean; done?: Appointment; forceLate?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const { freeSlots, lateChange, clinic, reschedule, doctorById } = app;
  const doctor = doctorById(apt.doctorId);
  const horizon = Math.min(14, clinic.bookingHorizonDays || 14);
  const days = useMemo(() => Array.from({ length: horizon }, (_, i) => addDaysISO(TODAY, i)), [horizon]);
  const slotsByDay = useMemo(() => Object.fromEntries(days.map((d) => [d, freeSlots(apt.doctorId, d, apt.type, apt.id).filter((s) => !(d === apt.date && s.time === apt.startTime))])), [apt.date, apt.doctorId, apt.id, apt.startTime, apt.type, days, freeSlots]);
  const firstDay = days.find((d) => slotsByDay[d].length) ?? days[0];
  const [dateState, setDate] = useState<string | null>(preset?.date ?? null);
  const [time, setTime] = useState<string | null>(preset?.time ?? null);
  const [confirm, setConfirm] = useState(Boolean(initialConfirm));
  const [taken, setTaken] = useState(Boolean(initialTaken));
  const [done, setDone] = useState<Appointment | null>(initialDone ?? null);
  const date = dateState ?? firstDay;
  const slots = slotsByDay[date] ?? [];
  const late = forceLate || lateChange(apt);
  const nextOpenings = useMemo(() => days.flatMap((d) => (slotsByDay[d] ?? []).map((s) => ({ date: d, time: s.time }))).slice(0, 3), [days, slotsByDay]);

  if (done) {
    return (
      <Screen
        close={() => router.replace('appointment', { id: done.id })}
        footer={
          <Button full onClick={() => router.replace('appointment', { id: done.id })}>
            Done
          </Button>
        }
      >
        <Hero icon={CalendarCheck} title="Your visit is moved" body="The clinic can see the new time now. Your old time was released for other patients." />
        <Card className="mt-6">
          <p className="text-[13px] font-semibold uppercase tracking-wide text-[var(--pa-text-3)]">Was</p>
          <p className="text-[15px] text-[var(--pa-text-2)] line-through">{dayLabel(apt.date)} · {time12(apt.startTime)}</p>
          <p className="mt-3 text-[13px] font-semibold uppercase tracking-wide text-[var(--pa-primary-ink)]">Now</p>
          <p className="text-[19px] font-bold">{dayLabel(done.date)} · {time12(done.startTime)}</p>
          <p className="mt-1 text-[14px] text-[var(--pa-text-2)]">{done.doctorName} · Token {done.tokenNo}</p>
        </Card>
      </Screen>
    );
  }

  const doIt = () => {
    if (!time) return;
    const r = reschedule(apt.id, { date, startTime: time });
    setConfirm(false);
    if (r.ok && r.appointment) {
      router.haptic('success');
      router.toast('Visit moved', 'success');
      setDone(r.appointment);
    } else {
      router.haptic('warning');
      setTaken(true);
      setTime(null);
    }
  };

  const groups = (['Morning', 'Afternoon', 'Evening'] as const).map((part) => ({ part, items: slots.filter((s) => s.part === part) })).filter((g) => g.items.length);

  return (
    <Screen
      title="Reschedule"
      close
      footer={
        <Button full disabled={!time} onClick={() => setConfirm(true)}>
          {time ? `Move to ${dayLabel(date)}, ${time12(time)}` : 'Choose a new time'}
        </Button>
      }
      overlay={
        <Dialog
          open={confirm && Boolean(time)}
          icon={CalendarClock}
          title="Move your visit?"
          onClose={() => setConfirm(false)}
          body={
            <>
              From {dayLabel(apt.date)}, {time12(apt.startTime)} to <b className="text-[var(--pa-text)]">{time ? `${dayLabel(date)}, ${time12(time)}` : ''}</b>. Your old time will be released for other patients.
            </>
          }
          actions={
            <>
              <Button full onClick={doIt}>
                Yes, move it
              </Button>
              <Button full variant="ghost" onClick={() => setConfirm(false)}>
                Keep current time
              </Button>
            </>
          }
        />
      }
    >
      <Card className="mb-3">
        <div className="flex items-center gap-3">
          <Avatar name={apt.doctorName} src={doctorPhoto(doctor)} size={44} />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold uppercase tracking-wide text-[var(--pa-text-3)]">Current time</p>
            <p className="text-[16px] font-bold">{dayLabel(apt.date)} · {time12(apt.startTime)}</p>
            <p className="truncate text-[14px] text-[var(--pa-text-2)]">{apt.doctorName}</p>
          </div>
        </div>
      </Card>
      {late && (
        <Banner tone="warn" icon={Info} title="This is a late change" className="mb-3">
          Your visit is less than {Math.round(clinic.cancellationCutoffMin / 60)} hours away, so we’ll tell the clinic right away. That’s okay — it just helps them plan.
        </Banner>
      )}
      {taken && (
        <Banner tone="warn" icon={TriangleAlert} title="That time was just booked" className="mb-3">
          Here are the next openings.
          {nextOpenings.length > 0 && (
            <span className="mt-2 flex flex-wrap gap-2">
              {nextOpenings.map((o) => (
                <Chip
                  key={`${o.date}-${o.time}`}
                  onClick={() => {
                    setDate(o.date);
                    setTime(o.time);
                    setTaken(false);
                  }}
                >
                  {dayLabel(o.date)}, {time12(o.time)}
                </Chip>
              ))}
            </span>
          )}
        </Banner>
      )}

      <h2 className="mb-2 mt-4 text-[17px] font-bold">Pick a day</h2>
      <div className="pa-scroll -mx-5 flex gap-2 overflow-x-auto px-5 pb-1" role="radiogroup" aria-label="Day">
        {days.map((d) => {
          const n = slotsByDay[d].length;
          const on = d === date;
          return (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${dayLabel(d)}, ${n ? `${n} times free` : 'no times free'}`}
              disabled={!n}
              onClick={() => {
                setDate(d);
                setTime(null);
              }}
              className={cx(
                'flex h-[76px] w-[60px] shrink-0 flex-col items-center justify-center rounded-2xl border transition',
                on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary)] text-[var(--pa-on-primary)]' : 'border-[var(--pa-border)] bg-[var(--pa-surface)]',
                !n && 'opacity-40'
              )}
            >
              <span className="text-[12px] font-semibold uppercase">{d === TODAY ? 'Today' : weekdayShort(d)}</span>
              <span className="text-[22px] font-bold tabular-nums leading-tight">{Number(d.slice(8))}</span>
              <span className={cx('mt-0.5 h-1.5 w-1.5 rounded-full', n ? (on ? 'bg-[var(--pa-on-primary)]' : 'bg-[var(--pa-primary)]') : 'bg-transparent')} aria-hidden="true" />
            </button>
          );
        })}
      </div>

      {groups.length === 0 ? (
        <EmptyState icon={CalendarX2} tint="neutral" title="No free times this day" body="Try another day, or message the clinic and they’ll help." className="py-6" />
      ) : (
        groups.map((g) => (
          <section key={g.part} aria-label={g.part}>
            <h3 className="mb-2 mt-5 text-[14px] font-semibold text-[var(--pa-text-2)]">{g.part}</h3>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={`${g.part} times`}>
              {g.items.map((s) => {
                const on = s.time === time;
                return (
                  <button
                    key={s.time}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      setTime(s.time);
                      router.haptic('light');
                    }}
                    className={cx(
                      'h-12 rounded-2xl border text-[15px] font-semibold tabular-nums transition active:scale-95',
                      on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary)] text-[var(--pa-on-primary)]' : 'border-[var(--pa-border-strong)] bg-[var(--pa-surface)]'
                    )}
                  >
                    {time12(s.time)}
                  </button>
                );
              })}
            </div>
          </section>
        ))
      )}
      <p className="mt-5 text-[13px] text-[var(--pa-text-3)]">Same doctor, same visit type. Once you confirm, your old time is released.</p>
    </Screen>
  );
}

function RescheduleRoute() {
  const { id } = useParams();
  const apt = useAptParam(id);
  if (!apt) return <NotFound />;
  return <RescheduleView apt={apt} />;
}

/* ================================================================== */
/* Cancel                                                              */
/* ================================================================== */

type CancelReason = 'cant' | 'better' | 'elsewhere' | 'other';
const CANCEL_REASONS: { value: CancelReason; title: string }[] = [
  { value: 'cant', title: 'I can’t make it' },
  { value: 'better', title: 'I’m feeling better' },
  { value: 'elsewhere', title: 'I booked somewhere else' },
  { value: 'other', title: 'Another reason' },
];

function CancelView({ apt, reason: initialReason = null, confirm: initialConfirm, done: initialDone, forceLate }: { apt: Appointment; reason?: CancelReason | null; confirm?: boolean; done?: { late: boolean }; forceLate?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const { cancel, lateChange, clinic, startDraft, doctorById } = app;
  const doctor = doctorById(apt.doctorId);
  const [reason, setReason] = useState<CancelReason | null>(initialReason);
  const [other, setOther] = useState('');
  const [confirm, setConfirm] = useState(Boolean(initialConfirm));
  const [done, setDone] = useState<{ late: boolean } | null>(initialDone ?? null);
  const [error, setError] = useState<string | null>(null);
  const late = forceLate || lateChange(apt);
  const hours = Math.round(clinic.cancellationCutoffMin / 60);

  if (done) {
    return (
      <Screen
        close={() => router.tab('appointments')}
        footer={
          <div className="space-y-2">
            <Button
              full
              icon={CalendarPlus}
              onClick={() => {
                startDraft({ doctorId: apt.doctorId, patientId: apt.patientId, type: apt.type, reason: apt.reason });
                router.push('book-slot');
              }}
            >
              Book a new time
            </Button>
            <Button full variant="ghost" onClick={() => router.tab('appointments')}>
              Back to my visits
            </Button>
          </div>
        }
      >
        <Hero icon={CalendarX2} tint="neutral" title="Your visit is cancelled" body="Your slot has been released for other patients. The clinic can see this now." />
        <Card className="mt-6">
          <DoctorLine doctor={doctor} name={apt.doctorName} sub={`${dayLabel(apt.date)} · ${time12(apt.startTime)}`} size={44} />
        </Card>
        {done.late && (
          <Banner tone="neutral" icon={Info} className="mt-3">
            This was within {hours} hours of the visit, so it’s noted as a late cancellation. It happens — no need to do anything.
          </Banner>
        )}
        <p className="mt-4 text-center text-[14px] text-[var(--pa-text-2)]">Still need to see a doctor? You can book again right away.</p>
      </Screen>
    );
  }

  const reasonText = reason === 'other' ? other.trim() || 'Other' : CANCEL_REASONS.find((r) => r.value === reason)?.title ?? '';
  const doIt = () => {
    const r = cancel(apt.id, reasonText);
    setConfirm(false);
    if (r.ok) {
      router.haptic('warning');
      router.toast('Visit cancelled', 'default');
      setDone({ late: Boolean(r.late) });
    } else setError(r.error ?? 'Something went wrong. Please try again.');
  };

  return (
    <Screen
      title="Cancel visit"
      close
      footer={
        <Button full variant="danger" disabled={!reason} onClick={() => setConfirm(true)}>
          Cancel this visit
        </Button>
      }
      overlay={
        <Dialog
          open={confirm && Boolean(reason)}
          icon={CalendarX2}
          tone="danger"
          title="Cancel this visit?"
          onClose={() => setConfirm(false)}
          body={`${apt.doctorName}, ${dayLabel(apt.date)} at ${time12(apt.startTime)}. Your slot will be released for other patients.`}
          actions={
            <>
              <Button full variant="danger" onClick={doIt}>
                Yes, cancel it
              </Button>
              <Button full variant="ghost" onClick={() => setConfirm(false)}>
                Keep my visit
              </Button>
            </>
          }
        />
      }
    >
      <Card className="mb-4">
        <DoctorLine doctor={doctor} name={apt.doctorName} sub={`${dayLabel(apt.date)} · ${time12(apt.startTime)}`} size={44} />
      </Card>
      {error && (
        <Banner tone="danger" className="mb-3">
          {error}
        </Banner>
      )}
      <h2 className="mb-3 text-[17px] font-bold">Why are you cancelling?</h2>
      <ChoiceList<CancelReason> label="Reason" value={reason} onChange={setReason} options={CANCEL_REASONS} />
      {reason === 'other' && (
        <Field label="Tell us a little more" optional htmlFor="cancel-other" className="mt-3">
          <TextArea id="cancel-other" value={other} onChange={(e) => setOther(e.target.value)} placeholder="This helps the clinic plan better" />
        </Field>
      )}
      <div className="mt-4 space-y-3">
        <Banner tone="neutral" icon={Info}>
          Your slot will be released for other patients. There’s no fee to cancel.
        </Banner>
        {late && (
          <Banner tone="warn" icon={CalendarClock} title="Short notice">
            Your visit is less than {hours} hours away, so this counts as a late cancellation. We understand plans change.
          </Banner>
        )}
      </div>
      <Card tone="mint" className="mt-4">
        <p className="text-[15px] font-semibold">Would another time work better?</p>
        <p className="mt-0.5 text-[14px] text-[var(--pa-text-2)]">You can move your visit instead and keep your place with {apt.doctorName}.</p>
        <Button size="md" variant="outline" icon={RefreshCw} className="mt-3" onClick={() => router.replace('reschedule', { id: apt.id })}>
          Reschedule instead
        </Button>
      </Card>
    </Screen>
  );
}

function CancelRoute() {
  const { id } = useParams();
  const apt = useAptParam(id);
  if (!apt) return <NotFound />;
  return <CancelView apt={apt} />;
}

/* ================================================================== */
/* Pre-visit info                                                      */
/* ================================================================== */

function PreVisitView({ apt }: { apt: Appointment }) {
  const router = useRouter();
  const { doctorById, clinic } = usePatientApp();
  const doctor = doctorById(apt.doctorId);
  const fasting = /blood|sugar|glucose|lipid|fasting|hba1c|thyroid|cholesterol/i.test(apt.reason);
  const child = apt.patientAge < 18;
  const bring = [
    { icon: IdCard, text: 'A photo ID (Aadhaar, PAN or driving licence)' },
    { icon: FileText, text: 'Old reports and prescriptions — or keep them in Records' },
    { icon: PillIcon, text: 'The medicines you take now, or a photo of their labels' },
    ...(child ? [{ icon: HeartPulse, text: 'Your child’s vaccination card' }] : []),
    { icon: ReceiptText, text: 'Health insurance card, if you have one' },
  ];
  return (
    <Screen title="Before your visit" back footer={apt.date === TODAY ? <Button full onClick={() => router.push('precheck', { id: apt.id, method: 'button' })}>Fill the pre-visit form</Button> : undefined}>
      <p className="mb-4 text-[15px] leading-relaxed text-[var(--pa-text-2)]">
        {apt.doctorName}, {dayLabel(apt.date)} at {time12(apt.startTime)}. Please arrive 10 minutes early.
      </p>
      <h2 className="mb-2 text-[17px] font-bold">What to bring</h2>
      <ListGroup>
        {bring.map((b) => (
          <ListRow key={b.text} icon={b.icon} tint="mint" title={<span className="whitespace-normal text-[15px] font-medium">{b.text}</span>} />
        ))}
      </ListGroup>

      <SectionHeader title="Food and fasting" />
      <Card tone={fasting ? 'lemon' : 'surface'}>
        <div className="flex items-start gap-3">
          {fasting ? (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--pa-surface)] text-[var(--pa-ink-lemon)]" aria-hidden="true">
              <Utensils className="h-5 w-5" />
            </span>
          ) : (
            <IconTile icon={Utensils} tint="sky" size={40} />
          )}
          <p className="flex-1 text-[15px] leading-relaxed">
            {fasting
              ? 'Your visit may include a blood test. Please don’t eat for 8–10 hours before. Water is fine. Take your usual medicines unless your doctor said otherwise.'
              : 'No fasting needed for this visit. Eat as you normally would.'}
          </p>
        </div>
      </Card>

      <SectionHeader title="Forms" />
      <ListGroup>
        <ListRow
          icon={ClipboardList}
          tint="lilac"
          title="Pre-visit questions"
          subtitle={apt.date === TODAY ? 'Takes 1 minute · speeds up the desk' : 'Opens on the day of your visit'}
          onPress={apt.date === TODAY ? () => router.push('precheck', { id: apt.id, method: 'button' }) : undefined}
          trailing={apt.date !== TODAY ? <Pill tone="neutral">Later</Pill> : undefined}
        />
        <ListRow icon={FileText} tint="sky" title="Consent for consultation" subtitle="You can agree in the app when you check in" />
      </ListGroup>

      <SectionHeader title="Getting there" />
      <Card>
        <p className="text-[15px] font-semibold">{clinic.name}</p>
        <p className="mt-0.5 text-[14px] leading-snug text-[var(--pa-text-2)]">{clinic.address}</p>
        <p className="mt-2 text-[14px] text-[var(--pa-text-2)]">
          {doctor?.room ?? 'Your room'} · {floorOf(doctor?.room ?? '')}. Wheelchair access and a lift are available.
        </p>
      </Card>
    </Screen>
  );
}

function PreVisitRoute() {
  const { id } = useParams();
  const apt = useAptParam(id);
  if (!apt) return <NotFound />;
  return <PreVisitView apt={apt} />;
}

/* ================================================================== */
/* Rate                                                                */
/* ================================================================== */

const RATE_TAGS = ['Wait time', 'Doctor', 'Cleanliness', 'Staff', 'Clear advice', 'Easy booking'];

function RateView({ apt, stars = 0, tags: initialTags = [], done: initialDone }: { apt: Appointment; stars?: number; tags?: string[]; done?: boolean }) {
  const router = useRouter();
  const { rateVisit, doctorById } = usePatientApp();
  const doctor = doctorById(apt.doctorId);
  const [value, setValue] = useState(stars);
  const [tags, setTags] = useState<string[]>(initialTags);
  const [comment, setComment] = useState('');
  const [done, setDone] = useState(Boolean(initialDone));

  if (done) {
    return (
      <Screen close footer={<Button full onClick={() => router.back()}>Done</Button>}>
        <Hero icon={HeartPulse} tint="primary" title="Thank you" body="Your feedback went to the clinic team. It helps them make every visit a little better." />
        <div className="mt-6 flex justify-center">
          <Stars value={value || 5} size={28} />
        </div>
      </Screen>
    );
  }

  return (
    <Screen
      title="Rate your visit"
      close
      footer={
        <Button
          full
          disabled={!value}
          onClick={() => {
            rateVisit(apt.id, value, tags, comment.trim());
            router.haptic('success');
            setDone(true);
          }}
        >
          Send feedback
        </Button>
      }
    >
      <div className="flex flex-col items-center pt-2 text-center">
        <Avatar name={apt.doctorName} src={doctorPhoto(doctor)} size={72} />
        <p className="mt-3 text-[19px] font-bold">How was your visit with {apt.doctorName}?</p>
        <p className="mt-0.5 text-[14px] text-[var(--pa-text-2)]">{dayLabel(apt.date)} · {time12(apt.startTime)}</p>
        <StarPicker big value={value} onChange={(n) => { setValue(n); router.haptic('light'); }} className="mt-4" />
        <p className="mt-1 h-6 text-[15px] font-semibold text-[var(--pa-text-2)]" aria-live="polite">
          {STAR_WORDS[value]}
        </p>
      </div>
      <h2 className="mb-2 mt-5 text-[16px] font-bold">{value >= 4 || !value ? 'What went well?' : 'What could be better?'}</h2>
      <div className="flex flex-wrap gap-2">
        {RATE_TAGS.map((t) => (
          <Chip key={t} selected={tags.includes(t)} onClick={() => setTags((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))}>
            {t}
          </Chip>
        ))}
      </div>
      <Field label="Anything else?" optional htmlFor="rate-comment" className="mt-5">
        <TextArea id="rate-comment" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Tell the clinic in your own words" maxLength={500} />
      </Field>
      <p className="flex items-center gap-1.5 text-[13px] text-[var(--pa-text-3)]">
        <Info className="h-4 w-4" aria-hidden="true" /> Shown to the clinic only. Never posted publicly.
      </p>
    </Screen>
  );
}

function RateRoute() {
  const { id, stars } = useParams();
  const apt = useAptParam(id, 'past');
  if (!apt) return <NotFound />;
  return <RateView apt={apt} stars={Number(stars) || 0} />;
}

/* ================================================================== */
/* Exports                                                             */
/* ================================================================== */

export const appointmentsRoutes: RouteMap = {
  appointments: () => <AppointmentsTab />,
  appointment: AppointmentRoute,
  reschedule: RescheduleRoute,
  cancel: CancelRoute,
  'pre-visit': PreVisitRoute,
  rate: RateRoute,
  ...billsRoutes,
};

const M = 'appointments' as const;

export const appointmentsScreens: ScreenSpec[] = [
  { id: 'appts-upcoming', module: M, name: 'Visits · upcoming', note: 'Today pinned first, then visits grouped by month, with status pills that match the web calendar.', route: 'appointments', hero: true, render: () => <AppointmentsTab /> },
  { id: 'appts-family', module: M, name: 'Visits · whole family', note: 'The “Everyone” chip shows each person’s visits with their colour dot.', route: 'appointments', render: () => <AppointmentsTab initialWho="all" /> },
  { id: 'appts-past', module: M, name: 'Visits · past', note: 'Completed, cancelled and missed visits, newest first.', route: 'appointments', render: () => <AppointmentsTab initialSeg="past" /> },
  { id: 'appts-loading', module: M, name: 'Visits · loading', note: 'Skeleton cards while the list syncs.', render: () => <AppointmentsTab loading /> },
  { id: 'appts-empty', module: M, name: 'Visits · no upcoming', note: 'Empty state with one clear action: book a visit.', render: () => <AppointmentsTab forceEmpty /> },
  { id: 'appts-empty-past', module: M, name: 'Visits · no past visits', note: 'Explains what will appear here after a first visit.', render: () => <AppointmentsTab forceEmpty initialSeg="past" /> },
  {
    id: 'appt-detail', module: M, name: 'Visit details', note: 'Status timeline, details, map preview, directions and the actions people need most.', route: 'appointment', hero: true,
    render: () => <Sample>{(s) => <AppointmentDetailView apt={s.upcoming()} />}</Sample>,
  },
  {
    id: 'appt-detail-today', module: M, name: 'Visit details · check-in open', note: 'On the day, an ocean card offers check-in once the window opens (1 hour before).',
    render: () => <Sample>{(s) => <AppointmentDetailView apt={s.today(35)} forceCheckIn />}</Sample>,
  },
  {
    id: 'appt-detail-past', module: M, name: 'Visit details · after the visit', note: 'Summary, prescription and bill links, one-tap rating and Book a follow-up.',
    render: () => <Sample>{(s) => <AppointmentDetailView apt={s.past()} />}</Sample>,
  },
  {
    id: 'appt-cancelled-clinic', module: M, name: 'Cancelled by the clinic', note: 'Apology, reason and a no-penalty path to a new time. Red is used because the visit is off.',
    render: () => <Sample>{(s) => <AppointmentDetailView apt={s.cancelledByClinic()} />}</Sample>,
  },
  {
    id: 'appt-doctor-changed', module: M, name: 'Doctor changed notice', note: 'New doctor’s details with options to accept, view the profile, reschedule or cancel without penalty.',
    render: () => <Sample>{(s) => <AppointmentDetailView apt={{ ...s.upcoming(), doctorId: s.doctor('doc-2').id, doctorName: s.doctor('doc-2').name }} changedFrom={s.doctor('doc-1').name} />}</Sample>,
  },
  {
    id: 'appt-calendar', module: M, name: 'Add to calendar', note: 'Event preview with clinic address and 1-day / 1-hour alerts.',
    render: () => <Sample>{(s) => <AppointmentDetailView apt={s.upcoming()} sheet="calendar" />}</Sample>,
  },
  {
    id: 'appt-calendar-added', module: M, name: 'Add to calendar · added', note: 'Confirmation inside the sheet, plus a success toast and haptic in the prototype.',
    render: () => <Sample>{(s) => <AppointmentDetailView apt={s.upcoming()} sheet="calendar-added" />}</Sample>,
  },
  {
    id: 'appt-directions', module: M, name: 'Directions handoff', note: 'Hands off to Google Maps or Apple Maps, or copies the address.',
    render: () => <Sample>{(s) => <AppointmentDetailView apt={s.upcoming()} sheet="directions" />}</Sample>,
  },
  { id: 'appt-reschedule', module: M, name: 'Reschedule', note: 'Current time labelled at the top; days without openings are dimmed.', route: 'reschedule', render: () => <Sample>{(s) => <RescheduleView apt={s.upcoming()} />}</Sample> },
  {
    id: 'appt-reschedule-late', module: M, name: 'Reschedule · late change', note: 'A gentle note when the change is inside the clinic’s late-change window.',
    render: () => <Sample>{(s) => <RescheduleView apt={s.today(90)} forceLate />}</Sample>,
  },
  {
    id: 'appt-reschedule-confirm', module: M, name: 'Reschedule · confirm', note: 'Says plainly that the old time is released.',
    render: () => <Sample>{(s) => <RescheduleConfirmSample apt={s.upcoming()} />}</Sample>,
  },
  { id: 'appt-reschedule-taken', module: M, name: 'Reschedule · time just taken', note: 'Calm copy and the three nearest openings, one tap each.', render: () => <Sample>{(s) => <RescheduleView apt={s.upcoming()} taken />}</Sample> },
  {
    id: 'appt-reschedule-done', module: M, name: 'Reschedule · done', note: 'Old time struck through, new time and token, “the clinic can see the new time now”.',
    render: () => <Sample>{(s) => <RescheduleView apt={s.upcoming()} done={{ ...s.upcoming(), date: addDaysISO(s.upcoming().date, 2), startTime: '11:30' }} />}</Sample>,
  },
  { id: 'appt-cancel', module: M, name: 'Cancel visit', note: 'Reasons, plain consequence and an offer to reschedule instead.', route: 'cancel', render: () => <Sample>{(s) => <CancelView apt={s.upcoming()} reason="cant" />}</Sample> },
  { id: 'appt-cancel-confirm', module: M, name: 'Cancel · confirm (late)', note: 'Confirmation dialog over a short-notice cancellation note.', render: () => <Sample>{(s) => <CancelView apt={s.today(80)} reason="better" forceLate confirm />}</Sample> },
  { id: 'appt-cancel-done', module: M, name: 'Cancel · done', note: 'Slot released, late note without blame, and Book a new time.', render: () => <Sample>{(s) => <CancelView apt={s.today(80)} done={{ late: true }} />}</Sample> },
  { id: 'appt-previsit', module: M, name: 'Pre-visit info', note: 'What to bring, fasting guidance, forms and getting there.', route: 'pre-visit', render: () => <Sample>{(s) => <PreVisitView apt={{ ...s.upcoming(), reason: 'Fasting blood sugar and BP review' }} />}</Sample> },
  { id: 'appt-rate', module: M, name: 'Rate this visit', note: 'Stars, tags and a comment that only the clinic sees.', route: 'rate', render: () => <Sample>{(s) => <RateView apt={s.past()} stars={4} tags={['Doctor', 'Clear advice']} />}</Sample> },
  { id: 'appt-rate-done', module: M, name: 'Rate · thank you', note: 'Short thanks after the rating is sent to the web app.', render: () => <Sample>{(s) => <RateView apt={s.past()} stars={5} done />}</Sample> },
  ...billsScreens,
];

function RescheduleConfirmSample({ apt }: { apt: Appointment }) {
  const { freeSlots } = usePatientApp();
  let preset = { date: addDaysISO(TODAY, 2), time: '11:30' };
  for (let i = 1; i < 14; i++) {
    const d = addDaysISO(TODAY, i);
    const s = freeSlots(apt.doctorId, d, apt.type, apt.id)[1];
    if (s) {
      preset = { date: d, time: s.time };
      break;
    }
  }
  return <RescheduleView apt={apt} preset={preset} confirm />;
}
