'use client';

/**
 * B2 · Find a doctor — search by name, specialty or symptom, filters,
 * doctor profile (incl. on leave), clinic info, favourites & recent.
 */

import React, { useState } from 'react';
import {
  Accessibility,
  BadgeCheck,
  Baby,
  Building2,
  CalendarClock,
  CalendarX,
  Car,
  ChevronRight,
  Clock,
  FlaskConical,
  GraduationCap,
  Heart,
  Info,
  Languages,
  Mail,
  MapPin,
  Navigation,
  Phone,
  Search,
  Share2,
  SlidersHorizontal,
  Store,
  TriangleAlert,
  Globe,
  History,
  SearchX,
} from 'lucide-react';
import type { Doctor } from '@/types/clinic';
import { TODAY } from '@/lib/seed';
import { addDaysISO } from '@/lib/dates';
import { usePatientApp } from '../core/PatientAppContext';
import { useParams, useRouter } from '../core/router';
import type { RouteMap, ScreenSpec } from '../core/registry';
import {
  Avatar, Banner, Button, Card, Chip, ChipRow, cx, EmptyState, IconButton, IconTile, ListGroup, ListRow, Pill, Screen, SearchBar, SectionHeader, Segmented, Sheet, Skeleton, SkeletonList,
} from '../core/ui';
import { dayLabel, doctorPhoto, inr, longDate, time12 } from '../core/format';
import {
  COMMON_SEARCHES, DoctorCard, matchSymptom, serviceNames, SPECIALTIES, specialtyLabel, specialtyMeta, upcomingLeave, workingWeek,
} from './booking-shared';

/* ------------------------------------------------------------------ */
/* Shared navigation helpers                                           */
/* ------------------------------------------------------------------ */

/** Start a booking with this doctor (skips "who" when there is only one profile). */
export function useBookWith() {
  const { startDraft, profiles, holdSlot } = usePatientApp();
  const router = useRouter();
  return (doctorId: string, slot?: { date: string; time: string }) => {
    startDraft({ doctorId, date: slot?.date, time: slot?.time });
    if (slot) holdSlot(doctorId, slot.date, slot.time);
    router.push(profiles.length > 1 ? 'book-who' : 'book-slot');
  };
}

/* ------------------------------------------------------------------ */
/* Filters                                                             */
/* ------------------------------------------------------------------ */

interface DoctorFilters {
  avail: 'any' | 'today' | 'tomorrow';
  langs: string[];
  gender: 'any' | 'Female' | 'Male';
  fee: 'any' | 'upto500' | '500to800' | 'over800';
  sort: 'earliest' | 'experience' | 'fee';
}
const SPECIALIST: Record<string, string> = { 'General Medicine': 'general physician', Pediatrics: 'child specialist', Cardiology: 'heart specialist' };
const NO_FILTERS: DoctorFilters = { avail: 'any', langs: [], gender: 'any', fee: 'any', sort: 'earliest' };
const filterCount = (f: DoctorFilters) => (f.avail !== 'any' ? 1 : 0) + f.langs.length + (f.gender !== 'any' ? 1 : 0) + (f.fee !== 'any' ? 1 : 0);

type SearchDeps = Pick<ReturnType<typeof usePatientApp>, 'doctors' | 'nextAvailable' | 'doctorOnLeave'>;

/** Pure search: query/symptom → specialty, then filters and sort. */
function searchDoctors(app: SearchDeps, query: string, specialty: string, filters: DoctorFilters) {
  const symptom = matchSymptom(query);
  const active = new Set(app.doctors.map((d) => d.specialty));
  // A symptom that maps to a specialty we don't have yet goes to a general physician first.
  const target = specialty || (symptom ? (active.has(symptom.specialty) ? symptom.specialty : 'General Medicine') : '');
  const q = query.trim().toLowerCase();
  const tomorrow = addDaysISO(TODAY, 1);
  const rows = app.doctors
    .filter((d) => (target ? d.specialty === target : !q || [d.name, d.specialty, specialtyLabel(d.specialty), d.qualifications, ...d.languages].some((s) => s.toLowerCase().includes(q))))
    .map((d) => ({ d, next: app.doctorOnLeave(d.id).onLeave ? null : app.nextAvailable(d.id) }))
    .filter(({ d, next }) => {
      if (filters.avail === 'today' && next?.date !== TODAY) return false;
      if (filters.avail === 'tomorrow' && !(next && next.date <= tomorrow)) return false;
      if (filters.langs.length && !filters.langs.some((l) => d.languages.includes(l))) return false;
      if (filters.gender !== 'any' && d.gender !== filters.gender) return false;
      if (filters.fee === 'upto500' && d.consultationFee > 500) return false;
      if (filters.fee === '500to800' && (d.consultationFee < 500 || d.consultationFee > 800)) return false;
      if (filters.fee === 'over800' && d.consultationFee <= 800) return false;
      return true;
    });
  const key = (n: { date: string; time: string } | null) => (n ? `${n.date} ${n.time}` : '9999');
  rows.sort((a, b) =>
    filters.sort === 'experience' ? b.d.experienceYears - a.d.experienceYears : filters.sort === 'fee' ? a.d.consultationFee - b.d.consultationFee : key(a.next).localeCompare(key(b.next))
  );
  return { list: rows.map((r) => r.d), symptom, target, unavailable: symptom && !active.has(symptom.specialty) ? symptom.specialty : null };
}

function FiltersSheet({ open, onClose, value, onApply, resultCount }: { open: boolean; onClose: () => void; value: DoctorFilters; onApply: (f: DoctorFilters) => void; resultCount: (f: DoctorFilters) => number }) {
  const { doctors } = usePatientApp();
  const [f, setF] = useState<DoctorFilters>(value);
  const langs = Array.from(new Set(doctors.flatMap((d) => d.languages))).sort();
  const n = resultCount(f);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Filter and sort"
      tall
      footer={
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="lg" onClick={() => setF(NO_FILTERS)}>
            Reset
          </Button>
          <Button className="min-w-0 flex-1" onClick={() => onApply(f)} disabled={n === 0}>
            {n === 0 ? 'No doctors match' : `Show ${n} doctor${n === 1 ? '' : 's'}`}
          </Button>
        </div>
      }
    >
      <FilterGroup title="Sort by">
        <Segmented
          label="Sort by"
          value={f.sort}
          onChange={(sort) => setF({ ...f, sort })}
          options={[
            { value: 'earliest', label: 'Earliest' },
            { value: 'experience', label: 'Experience' },
            { value: 'fee', label: 'Lowest fee' },
          ]}
        />
      </FilterGroup>
      <FilterGroup title="Available">
        <ChipRow label="Available">
          {(['any', 'today', 'tomorrow'] as const).map((a) => (
            <Chip key={a} selected={f.avail === a} onClick={() => setF({ ...f, avail: a })}>
              {a === 'any' ? 'Any day' : a === 'today' ? 'Today' : 'By tomorrow'}
            </Chip>
          ))}
        </ChipRow>
      </FilterGroup>
      <FilterGroup title="Speaks">
        <div className="flex flex-wrap gap-2">
          {langs.map((l) => (
            <Chip key={l} selected={f.langs.includes(l)} onClick={() => setF({ ...f, langs: f.langs.includes(l) ? f.langs.filter((x) => x !== l) : [...f.langs, l] })}>
              {l}
            </Chip>
          ))}
        </div>
      </FilterGroup>
      <FilterGroup title="Doctor">
        <ChipRow label="Doctor gender">
          {(['any', 'Female', 'Male'] as const).map((g) => (
            <Chip key={g} selected={f.gender === g} onClick={() => setF({ ...f, gender: g })}>
              {g === 'any' ? 'Any' : g === 'Female' ? 'Woman doctor' : 'Man doctor'}
            </Chip>
          ))}
        </ChipRow>
      </FilterGroup>
      <FilterGroup title="Consultation fee">
        <div className="flex flex-wrap gap-2">
          {([
            ['any', 'Any'],
            ['upto500', 'Up to ₹500'],
            ['500to800', '₹500 – ₹800'],
            ['over800', 'Above ₹800'],
          ] as const).map(([k, l]) => (
            <Chip key={k} selected={f.fee === k} onClick={() => setF({ ...f, fee: k })}>
              {l}
            </Chip>
          ))}
        </div>
      </FilterGroup>
      <p className="mt-1 flex items-center gap-2 text-[13px] text-[var(--pa-text-3)]">
        <Building2 className="h-4 w-4" aria-hidden="true" /> All visits are in person at the clinic.
      </p>
    </Sheet>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="mb-5">
      <legend className="mb-2 text-[14px] font-bold text-[var(--pa-text)]">{title}</legend>
      {children}
    </fieldset>
  );
}

/* ------------------------------------------------------------------ */
/* Search & results                                                    */
/* ------------------------------------------------------------------ */

function DoctorsView({ initialQuery = '', initialSpecialty = '', initialFilters = NO_FILTERS, filtersOpen = false, loading = false }: { initialQuery?: string; initialSpecialty?: string; initialFilters?: DoctorFilters; filtersOpen?: boolean; loading?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const bookWith = useBookWith();
  const [query, setQuery] = useState(initialQuery);
  const [specialty, setSpecialty] = useState(initialSpecialty);
  const [filters, setFilters] = useState<DoctorFilters>(initialFilters);
  const [sheet, setSheet] = useState(filtersOpen);
  const { list, symptom, target, unavailable } = searchDoctors(app, query, specialty, filters);
  const allForCount = (f: DoctorFilters) => searchDoctors(app, query, specialty, f).list.length;
  const browsing = !query.trim() && !specialty && filterCount(filters) === 0;
  const activeSpecs = new Set(app.doctors.map((d) => d.specialty));
  const mine = Array.from(new Set([...app.favorites, ...app.recentDoctors.map((d) => d.id)])).map((id) => app.doctorById(id)).filter((d): d is Doctor => Boolean(d));
  const nF = filterCount(filters);

  return (
    <Screen
      title="Find a doctor"
      large
      back
      overlay={
        <FiltersSheet
          key={sheet ? 'open' : 'closed'}
          open={sheet}
          onClose={() => setSheet(false)}
          value={filters}
          resultCount={allForCount}
          onApply={(f) => {
            setFilters(f);
            setSheet(false);
          }}
        />
      }
    >
      <div className="sticky top-0 z-10 -mx-5 bg-[var(--pa-bg)] px-5 pb-3">
        <div className="flex items-center gap-2">
          <SearchBar value={query} onChange={setQuery} placeholder="Doctor, specialty or symptom" className="flex-1" />
          <span className="relative">
            <IconButton icon={SlidersHorizontal} label={nF ? `Filters, ${nF} on` : 'Filter and sort'} tone="surface" onClick={() => setSheet(true)} className="h-12 w-12" />
            {nF > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--pa-primary)] px-1 text-[11px] font-bold text-[var(--pa-on-primary)]" aria-hidden="true">{nF}</span>}
          </span>
        </div>
        {!browsing && (
          <ChipRow className="mt-3" label="Specialty">
            <Chip selected={!specialty && !target} onClick={() => { setSpecialty(''); if (target) setQuery(''); }}>
              All
            </Chip>
            {SPECIALTIES.filter((s) => activeSpecs.has(s.key)).map((s) => (
              <Chip key={s.key} selected={(specialty || target) === s.key} onClick={() => setSpecialty(specialty === s.key ? '' : s.key)}>
                {specialtyLabel(s.key)}
              </Chip>
            ))}
          </ChipRow>
        )}
      </div>

      {loading ? (
        <SkeletonList rows={4} />
      ) : browsing ? (
        <>
          <h2 className="mb-3 text-[17px] font-bold">Specialties</h2>
          <ul className="grid grid-cols-3 gap-2.5">
            {SPECIALTIES.map((s) => {
              const on = activeSpecs.has(s.key);
              const count = app.doctors.filter((d) => d.specialty === s.key).length;
              return (
                <li key={s.key}>
                  <button
                    type="button"
                    disabled={!on}
                    onClick={() => setSpecialty(s.key)}
                    className={cx('flex h-[112px] w-full flex-col items-center justify-center gap-2 rounded-[20px] border px-1.5 text-center transition active:scale-[0.97]', on ? 'border-[var(--pa-border)] bg-[var(--pa-surface)] shadow-[var(--pa-shadow)]' : 'border-dashed border-[var(--pa-border-strong)] bg-transparent')}
                    aria-label={on ? `${s.label}, ${count} doctor${count === 1 ? '' : 's'}` : `${s.label}, coming soon`}
                  >
                    <IconTile icon={s.icon} tint={on ? s.tint : 'neutral'} size={42} className="rounded-full" />
                    <span className={cx('text-[13px] font-semibold leading-tight', !on && 'text-[var(--pa-text-3)]')}>{s.label}</span>
                    <span className={cx('text-[12px]', on ? 'text-[var(--pa-text-2)]' : 'text-[var(--pa-text-3)]')}>{on ? `${count} doctor${count === 1 ? '' : 's'}` : 'Coming soon'}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <h2 className="mb-2 mt-6 text-[17px] font-bold">Search by what you feel</h2>
          <ChipRow label="Common searches">
            {COMMON_SEARCHES.map((c) => (
              <Chip key={c} icon={Search} onClick={() => setQuery(c.toLowerCase())}>
                {c}
              </Chip>
            ))}
          </ChipRow>

          {mine.length > 0 && (
            <>
              <SectionHeader title="Your doctors" action="See all" onAction={() => router.push('favorites')} />
              <div className="pa-scroll -mx-5 flex gap-3 overflow-x-auto px-5 pb-1">
                {mine.map((d) => (
                  <button key={d.id} type="button" onClick={() => router.push('doctor', { id: d.id })} className="flex w-[92px] shrink-0 flex-col items-center gap-1.5 rounded-2xl py-2 text-center active:bg-[var(--pa-surface-2)]">
                    <span className="relative">
                      <Avatar name={d.name} src={doctorPhoto(d)} size={64} />
                      {app.favorites.includes(d.id) && (
                        <span className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--pa-surface)] shadow" aria-label="Favourite">
                          <Heart className="h-3.5 w-3.5 fill-[var(--pa-ink-peach)] text-[var(--pa-ink-peach)]" aria-hidden="true" />
                        </span>
                      )}
                    </span>
                    <span className="w-full truncate text-[13px] font-semibold">{d.name.replace('Dr. ', 'Dr ')}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          <SectionHeader title="All doctors" />
          <ul className="space-y-3">
            {list.map((d) => (
              <li key={d.id}>
                <DoctorCard doctor={d} onPress={() => router.push('doctor', { id: d.id })} onBook={() => bookWith(d.id)} />
              </li>
            ))}
          </ul>
          <ListGroup className="mt-5">
            <ListRow icon={Building2} tint="sky" title={app.clinic.name} subtitle="Hours, address, facilities" onPress={() => router.push('clinic')} />
          </ListGroup>
        </>
      ) : (
        <>
          {symptom && query.trim() && (
            <Banner tone="sky" icon={Info} className="mb-3" title={`For “${query.trim()}”, see a ${SPECIALIST[target] ?? 'doctor'}`}>
              {unavailable ? `${specialtyMeta(unavailable).label} doctors are coming soon. A general physician can check you first and refer you if needed.` : 'We matched your search to the right kind of doctor.'}
            </Banner>
          )}
          {symptom?.specialty === 'Cardiology' && (
            <Banner tone="danger" icon={TriangleAlert} className="mb-3" title="Sudden or severe chest pain?" action={<a href="tel:112" className="inline-flex h-10 items-center rounded-xl bg-[var(--pa-danger)] px-4 text-[14px] font-bold text-white">Call 112 now</a>}>
              Don’t wait for an appointment. Call an ambulance.
            </Banner>
          )}
          <p className="mb-3 text-[14px] text-[var(--pa-text-2)]" aria-live="polite">
            {list.length} doctor{list.length === 1 ? '' : 's'} · sorted by {filters.sort === 'earliest' ? 'earliest available' : filters.sort === 'experience' ? 'experience' : 'lowest fee'}
          </p>
          {list.length ? (
            <ul className="space-y-3">
              {list.map((d) => (
                <li key={d.id}>
                  <DoctorCard doctor={d} onPress={() => router.push('doctor', { id: d.id })} onBook={() => bookWith(d.id)} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={SearchX}
              tint="sky"
              title="No doctors match"
              body={nF ? 'Try removing a filter or two. More doctors are free later in the week.' : 'Try a doctor’s name, a specialty or how you feel, like “fever”.'}
              action={
                <div className="flex flex-col gap-2">
                  {nF > 0 && (
                    <Button full onClick={() => setFilters(NO_FILTERS)}>
                      Clear filters
                    </Button>
                  )}
                  <Button
                    full
                    variant={nF ? 'outline' : 'primary'}
                    onClick={() => {
                      setQuery('');
                      setSpecialty('');
                    }}
                  >
                    See all doctors
                  </Button>
                  <a href={`tel:${app.clinic.phone.replace(/\s/g, '')}`} className="mt-1 inline-flex min-h-[44px] items-center justify-center gap-1.5 text-[15px] font-semibold text-[var(--pa-primary-ink)]">
                    <Phone className="h-4 w-4" aria-hidden="true" /> Ask the clinic
                  </a>
                </div>
              }
            />
          )}
        </>
      )}
    </Screen>
  );
}

function DoctorsRoute() {
  const p = useParams();
  return <DoctorsView initialQuery={p.q ?? ''} initialSpecialty={p.specialty ?? ''} />;
}

/* ------------------------------------------------------------------ */
/* Doctor profile                                                      */
/* ------------------------------------------------------------------ */

function DoctorProfileView({ doctorId, forceLeave }: { doctorId: string; forceLeave?: { until: string; reason: string } }) {
  const app = usePatientApp();
  const router = useRouter();
  const bookWith = useBookWith();
  const d = app.doctorById(doctorId);
  if (!d) {
    return (
      <Screen back title="Doctor">
        <EmptyState icon={SearchX} title="We couldn’t find this doctor" body="They may no longer see patients here." action={<Button full onClick={() => router.replace('doctors')}>See all doctors</Button>} />
      </Screen>
    );
  }
  const live = app.doctorOnLeave(d.id);
  const leave = forceLeave ? { onLeave: true, ...forceLeave } : live;
  const soon = !leave.onLeave ? upcomingLeave(d) : null;
  const next = leave.onLeave ? app.nextAvailable(d.id, leave.until) : app.nextAvailable(d.id);
  const slots = next ? app.freeSlots(d.id, next.date).slice(0, 4) : [];
  const fav = app.favorites.includes(d.id);
  const alternatives = app.doctors.filter((x) => x.id !== d.id && x.acceptsOnlineBooking).slice(0, 2);
  const meta = specialtyMeta(d.specialty);

  return (
    <Screen
      back
      title={d.name}
      actions={
        <>
          <IconButton icon={Share2} label="Share doctor profile" onClick={() => router.toast('Profile link copied', 'success')} />
          <IconButton
            icon={Heart}
            label={fav ? 'Remove from favourites' : 'Save to favourites'}
            aria-pressed={fav}
            onClick={() => {
              app.toggleFavorite(d.id);
              router.haptic('light');
              router.toast(fav ? 'Removed from favourites' : 'Saved to your doctors', 'success');
            }}
            className={fav ? '[&>svg]:fill-[var(--pa-ink-peach)] [&>svg]:text-[var(--pa-ink-peach)]' : ''}
          />
        </>
      }
      footer={
        d.acceptsOnlineBooking ? (
          <div className="flex items-center gap-4">
            <div className="shrink-0">
              <p className="text-[20px] font-bold leading-none">{inr(d.consultationFee)}</p>
              <p className="mt-1 text-[12px] text-[var(--pa-text-3)]">Pay at the clinic</p>
            </div>
            <Button className="min-w-0 flex-1" onClick={() => bookWith(d.id)}>
              {leave.onLeave && leave.until ? `Book from ${dayLabel(leave.until).replace(/^\w+, /, '')}` : 'Book appointment'}
            </Button>
          </div>
        ) : (
          <a href={`tel:${app.clinic.phone.replace(/\s/g, '')}`} className="flex h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--pa-primary)] text-[16px] font-semibold text-[var(--pa-on-primary)]">
            <Phone className="h-5 w-5" aria-hidden="true" /> Call the clinic to book
          </a>
        )
      }
    >
      <div className="flex flex-col items-center pb-2 pt-1 text-center">
        <div className="relative">
          <Avatar name={d.name} src={doctorPhoto(d)} size={112} square className={leave.onLeave ? 'grayscale-[40%]' : ''} />
          <span className="absolute -bottom-2 left-1/2 -translate-x-1/2">
            <IconTile icon={meta.icon} tint={meta.tint} size={34} className="rounded-full ring-4 ring-[var(--pa-bg)]" />
          </span>
        </div>
        <h1 className="mt-5 text-[24px] font-bold leading-tight tracking-tight">{d.name}</h1>
        <p className="mt-0.5 text-[15px] font-semibold text-[var(--pa-primary-ink)]">{specialtyLabel(d.specialty)}</p>
        <p className="mt-0.5 text-[14px] text-[var(--pa-text-2)]">{d.qualifications}</p>
        {d.registrationVerified && (
          <Pill tone="success" icon={BadgeCheck} className="mt-2">
            Registration verified
          </Pill>
        )}
      </div>

      {leave.onLeave && (
        <Banner tone="warn" icon={CalendarX} className="mt-3" title={`On leave until ${leave.until ? dayLabel(leave.until) : 'further notice'}`}>
          {d.name.split(' ').slice(0, 2).join(' ')} is away ({(leave.reason ?? 'leave').toLowerCase()}). You can book from the day they’re back, or see another doctor sooner.
        </Banner>
      )}

      <dl className="mt-4 grid grid-cols-3 gap-2.5">
        {[
          ['Experience', `${d.experienceYears} yrs`],
          ['Fee', inr(d.consultationFee)],
          ['Room', d.room.replace('Room ', '')],
        ].map(([k, v]) => (
          <div key={k} className="rounded-[18px] border border-[var(--pa-border)] bg-[var(--pa-surface)] px-2 py-3 text-center">
            <dd className="text-[18px] font-bold">{v}</dd>
            <dt className="text-[12px] text-[var(--pa-text-3)]">{k}</dt>
          </div>
        ))}
      </dl>

      {d.acceptsOnlineBooking && next && (
        <Card className="mt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-bold">{leave.onLeave ? 'First times after leave' : 'Next available'}</h2>
            <span className="text-[14px] font-semibold text-[var(--pa-text-2)]">{dayLabel(next.date)}</span>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {slots.map((s) => (
              <button key={s.time} type="button" onClick={() => bookWith(d.id, { date: next.date, time: s.time })} className="h-12 rounded-xl border border-[var(--pa-border-strong)] text-[14px] font-semibold active:bg-[var(--pa-primary-soft)]" aria-label={`Book ${dayLabel(next.date)} at ${time12(s.time)}`}>
                {time12(s.time).replace(' ', '\u00a0')}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => bookWith(d.id)} className="mt-2 inline-flex min-h-[44px] items-center gap-1 text-[14px] font-semibold text-[var(--pa-primary-ink)]">
            See all times <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </Card>
      )}

      {soon && (
        <Banner tone="lemon" icon={CalendarClock} className="mt-3">
          Away on {dayLabel(soon.date)} ({soon.reason.toLowerCase()}).
        </Banner>
      )}

      {leave.onLeave && alternatives.length > 0 && (
        <>
          <SectionHeader title="Can see you sooner" />
          <ul className="space-y-3">
            {alternatives.map((a) => (
              <li key={a.id}>
                <DoctorCard doctor={a} compact onPress={() => router.push('doctor', { id: a.id })} onBook={() => bookWith(a.id)} />
              </li>
            ))}
          </ul>
        </>
      )}

      <SectionHeader title="About" />
      <p className="text-[15px] leading-relaxed text-[var(--pa-text-2)]">{d.bio}</p>

      <SectionHeader title="Languages" />
      <div className="flex flex-wrap gap-2">
        {d.languages.map((l) => (
          <Pill key={l} tone="sky" icon={Languages} className="h-8 px-3 text-[13px]">
            {l}
          </Pill>
        ))}
      </div>

      <SectionHeader title="Visits offered" />
      <div className="flex flex-wrap gap-2">
        {serviceNames(d).map((s) => (
          <Pill key={s} tone="mint" className="h-8 px-3 text-[13px]">
            {s}
            {s === 'Procedure' && ' (call to book)'}
          </Pill>
        ))}
      </div>

      <SectionHeader title="Education" />
      <ListGroup>
        {d.education.map((e) => (
          <ListRow key={e.degree} icon={GraduationCap} tint="lilac" title={e.degree} subtitle={e.institution} meta={e.year} />
        ))}
      </ListGroup>

      <SectionHeader title="Working hours" />
      <Card padded={false} className="px-4 py-1">
        <ul>
          {workingWeek(d).map((w) => (
            <li key={w.day} className="flex items-center justify-between border-b border-[var(--pa-border)] py-2.5 last:border-0">
              <span className="text-[15px] font-semibold">{w.day}</span>
              <span className={cx('text-[15px]', w.off ? 'text-[var(--pa-text-3)]' : 'text-[var(--pa-text)]')}>{w.text}</span>
            </li>
          ))}
        </ul>
      </Card>

      <SectionHeader title="Where" />
      <ListGroup>
        <ListRow icon={MapPin} tint="peach" title={`${d.room}, ${app.clinic.name}`} subtitle={app.clinic.address} onPress={() => router.push('clinic')} />
      </ListGroup>
      <p className="mt-3 text-[12px] text-[var(--pa-text-3)]">
        Reg. no. {d.registrationNo} · {d.registrationCouncil}
      </p>
    </Screen>
  );
}

function DoctorRoute() {
  const p = useParams();
  return <DoctorProfileView doctorId={p.id ?? 'doc-1'} />;
}

/* ------------------------------------------------------------------ */
/* Clinic info                                                         */
/* ------------------------------------------------------------------ */

/** Simple illustrated map (no external tiles). */
export function MiniMap({ label, className }: { label: string; className?: string }) {
  return (
    <div className={cx('relative h-40 overflow-hidden rounded-[22px] border border-[var(--pa-border)] bg-[var(--pa-surface-2)]', className)} role="img" aria-label={`Map showing ${label}`}>
      <svg viewBox="0 0 350 160" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect x="18" y="16" width="86" height="54" rx="10" fill="var(--pa-tint-mint)" />
        <rect x="250" y="96" width="92" height="50" rx="10" fill="var(--pa-tint-mint)" />
        <rect x="128" y="104" width="58" height="40" rx="8" fill="var(--pa-tint-sky)" />
        <path d="M-10 92 H360" stroke="var(--pa-surface)" strokeWidth="16" />
        <path d="M206 -10 V170" stroke="var(--pa-surface)" strokeWidth="14" />
        <path d="M-10 30 C80 40 120 60 206 92" stroke="var(--pa-surface)" strokeWidth="9" fill="none" />
        <path d="M206 92 L360 40" stroke="var(--pa-surface)" strokeWidth="9" />
        <text x="22" y="86" fontSize="10" fill="var(--pa-text-3)" fontWeight="600">CMH ROAD</text>
        <text x="214" y="20" fontSize="10" fill="var(--pa-text-3)" fontWeight="600">100 FT RD</text>
      </svg>
      <div className="absolute left-[56%] top-[34%] flex -translate-x-1/2 -translate-y-full flex-col items-center">
        <span className="rounded-full bg-[var(--pa-surface)] px-2.5 py-1 text-[12px] font-bold shadow-[var(--pa-shadow)]">{label}</span>
        <MapPin className="mt-0.5 h-8 w-8 fill-[var(--pa-primary)] text-[var(--pa-surface)]" aria-hidden="true" />
      </div>
    </div>
  );
}

const FACILITIES = [
  { icon: Accessibility, tint: 'sky' as const, label: 'Wheelchair access & lift' },
  { icon: FlaskConical, tint: 'lilac' as const, label: 'Blood tests on site' },
  { icon: Store, tint: 'mint' as const, label: 'Pharmacy next door' },
  { icon: Car, tint: 'lemon' as const, label: 'Parking for cars & bikes' },
  { icon: Baby, tint: 'peach' as const, label: 'Baby feeding room' },
  { icon: Languages, tint: 'sky' as const, label: 'Kannada, Hindi, Tamil spoken' },
];

function ClinicView() {
  const app = usePatientApp();
  const router = useRouter();
  const c = app.clinic;
  const days = [1, 2, 3, 4, 5, 6, 0];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const open = days.filter((d) => c.workingDays.includes(d)).map((d) => dayNames[d]);
  const holidays = app.holidays.filter((h) => h.date >= TODAY).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  const tel = `tel:${c.phone.replace(/\s/g, '')}`;
  return (
    <Screen back title="Clinic info">
      <MiniMap label={c.name} />
      <h1 className="mt-4 text-[24px] font-bold leading-tight tracking-tight">{c.name}</h1>
      <p className="text-[15px] text-[var(--pa-text-2)]">{c.tagline}</p>
      <p className="mt-2 flex items-start gap-2 text-[15px] leading-snug">
        <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[var(--pa-primary-ink)]" aria-hidden="true" />
        {c.address}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Button icon={Navigation} onClick={() => router.toast('Opening Google Maps…')}>
          Directions
        </Button>
        <a href={tel} className="inline-flex h-[54px] items-center justify-center gap-2 rounded-2xl border border-[var(--pa-border-strong)] bg-[var(--pa-surface)] text-[16px] font-semibold">
          <Phone className="h-5 w-5" aria-hidden="true" /> Call
        </a>
      </div>

      <SectionHeader title="Opening hours" />
      <Card>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <IconTile icon={Clock} tint="mint" size={40} />
            <div>
              <p className="text-[16px] font-semibold">
                {open[0]} – {open[open.length - 1]}
              </p>
              <p className="text-[14px] text-[var(--pa-text-2)]">
                {time12(c.openTime)} – {time12(c.closeTime)}
              </p>
            </div>
          </div>
          <Pill tone={app.clinicOpenNow ? 'success' : 'neutral'}>{app.clinicOpenNow ? 'Open now' : 'Closed now'}</Pill>
        </div>
        <p className="mt-3 border-t border-[var(--pa-border)] pt-3 text-[14px] text-[var(--pa-text-2)]">Sunday closed. In an emergency, call 112.</p>
      </Card>

      {holidays.length > 0 && (
        <>
          <SectionHeader title="Holiday notices" />
          <ListGroup>
            {holidays.map((h) => (
              <ListRow key={h.id} icon={CalendarX} tint="lemon" title={h.name} subtitle={`Closed on ${longDate(h.date)}`} onPress={() => router.push('announcement', { id: h.id })} />
            ))}
          </ListGroup>
        </>
      )}

      <SectionHeader title="Facilities" />
      <ul className="grid grid-cols-2 gap-2.5">
        {FACILITIES.map((f) => (
          <li key={f.label} className="flex items-center gap-2.5 rounded-[18px] border border-[var(--pa-border)] bg-[var(--pa-surface)] p-3">
            <IconTile icon={f.icon} tint={f.tint} size={36} className="rounded-xl" />
            <span className="text-[13px] font-semibold leading-tight">{f.label}</span>
          </li>
        ))}
      </ul>

      <SectionHeader title="Contact" />
      <ListGroup>
        <ListRow icon={Phone} tint="mint" title={c.phone} subtitle="Front desk" chevron={false} onPress={() => router.toast('Calling the clinic…')} />
        <ListRow icon={Mail} tint="sky" title={c.email} subtitle="Replies within a working day" chevron={false} onPress={() => router.toast('Opening mail…')} />
        <ListRow icon={Globe} tint="lilac" title={c.website} chevron={false} onPress={() => router.toast('Opening website…')} />
      </ListGroup>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Favourites & recently visited                                       */
/* ------------------------------------------------------------------ */

function FavoritesView({ empty }: { empty?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const bookWith = useBookWith();
  const favs = empty ? [] : app.favorites.map((id) => app.doctorById(id)).filter((d): d is Doctor => Boolean(d));
  const recent = empty ? [] : app.recentDoctors;
  const lastVisit = (id: string) => app.past.find((a) => a.doctorId === id && a.status === 'completed')?.date;
  return (
    <Screen back title="My doctors" large subtitle="Saved and recently seen, for quick rebooking.">
      <h2 className="mb-2 text-[17px] font-bold">Favourites</h2>
      {favs.length ? (
        <ul className="space-y-3">
          {favs.map((d) => (
            <li key={d.id}>
              <DoctorCard doctor={d} compact onPress={() => router.push('doctor', { id: d.id })} onBook={() => bookWith(d.id)} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex items-center gap-3 rounded-[22px] border border-dashed border-[var(--pa-border-strong)] p-4">
          <IconTile icon={Heart} tint="peach" size={44} className="rounded-full" />
          <p className="text-[14px] leading-snug text-[var(--pa-text-2)]">Tap the heart on any doctor to keep them here.</p>
        </div>
      )}

      <SectionHeader title="Recently visited" />
      {recent.length ? (
        <ListGroup>
          {recent.map((d) => {
            const lv = lastVisit(d.id);
            return (
              <ListRow
                key={d.id}
                leading={<Avatar name={d.name} src={doctorPhoto(d)} size={48} />}
                title={d.name}
                subtitle={specialtyLabel(d.specialty)}
                meta={lv ? `Last visit ${longDate(lv)}` : undefined}
                chevron={false}
                trailing={
                  <Button size="sm" variant="soft" icon={History} onClick={() => { app.startDraft({ doctorId: d.id, type: 'Follow-up' }); router.push(app.profiles.length > 1 ? 'book-who' : 'book-slot'); }}>
                    Book again
                  </Button>
                }
              />
            );
          })}
        </ListGroup>
      ) : (
        <EmptyState icon={History} tint="mint" title="No visits yet" body="Doctors you see will show here so you can book again in two taps." action={<Button full onClick={() => router.push('doctors')}>Find a doctor</Button>} className="py-6" />
      )}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Loading                                                             */
/* ------------------------------------------------------------------ */

function DoctorProfileSkeleton() {
  return (
    <Screen back title="">
      <div className="flex flex-col items-center gap-3 pt-2" role="status" aria-label="Loading">
        <Skeleton className="h-28 w-28" rounded="rounded-[30%]" />
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-32" />
      </div>
      <div className="mt-6 grid grid-cols-3 gap-2.5">
        <Skeleton className="h-16" rounded="rounded-[18px]" />
        <Skeleton className="h-16" rounded="rounded-[18px]" />
        <Skeleton className="h-16" rounded="rounded-[18px]" />
      </div>
      <Skeleton className="mt-4 h-36 w-full" rounded="rounded-[22px]" />
      <Skeleton className="mt-6 h-4 w-24" />
      <Skeleton className="mt-3 h-4 w-full" />
      <Skeleton className="mt-2 h-4 w-5/6" />
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Exports                                                             */
/* ------------------------------------------------------------------ */

export const doctorsRoutes: RouteMap = {
  doctors: DoctorsRoute,
  doctor: DoctorRoute,
  clinic: ClinicView,
  favorites: () => <FavoritesView />,
};

function LeaveSample() {
  const app = usePatientApp();
  const d = app.doctorById('doc-3');
  const leave = d ? upcomingLeave(d) : null;
  return <DoctorProfileView doctorId="doc-3" forceLeave={{ until: leave?.until ?? TODAY, reason: leave?.reason ?? 'Annual leave' }} />;
}

export const doctorsScreens: ScreenSpec[] = [
  { id: 'doc-search', module: 'doctors', name: 'Find a doctor', note: 'Search by name, specialty or symptom; specialties we don’t offer yet are greyed “Coming soon”.', route: 'doctors', render: () => <DoctorsView />, hero: true },
  { id: 'doc-results-symptom', module: 'doctors', name: 'Results · symptom search', note: '“fever” maps to a general physician; cards show fee, languages and the next free slot.', route: 'doctors', routeParams: { q: 'fever' }, render: () => <DoctorsView initialQuery="fever" /> },
  { id: 'doc-results-chest', module: 'doctors', name: 'Results · safety note', note: 'A “chest pain” search maps to Cardiology and shows a call-112 safety banner first.', route: 'doctors', routeParams: { q: 'chest pain' }, render: () => <DoctorsView initialQuery="chest pain" /> },
  { id: 'doc-filters', module: 'doctors', name: 'Filters sheet', note: 'Availability, language, doctor gender, fee range and sort, with a live result count.', route: 'doctors', render: () => <DoctorsView initialSpecialty="Pediatrics" filtersOpen /> },
  { id: 'doc-loading', module: 'doctors', name: 'Results · loading', note: 'Skeleton cards while doctors and slots load.', route: 'doctors', render: () => <DoctorsView initialQuery="doctor" loading /> },
  { id: 'doc-no-results', module: 'doctors', name: 'No results', note: 'Filters too narrow: suggests clearing them, seeing everyone or asking the clinic.', route: 'doctors', render: () => <DoctorsView initialQuery="rao" initialFilters={{ ...NO_FILTERS, gender: 'Male', fee: 'upto500' }} /> },
  { id: 'doc-profile', module: 'doctors', name: 'Doctor profile', note: 'About, languages, visits offered, education, hours and room, with next free times one tap from booking.', route: 'doctor', routeParams: { id: 'doc-1' }, render: () => <DoctorProfileView doctorId="doc-1" />, hero: true },
  { id: 'doc-profile-leave', module: 'doctors', name: 'Doctor profile · on leave', note: 'Shows the return date, the first times after leave and doctors who can see you sooner.', route: 'doctor', routeParams: { id: 'doc-3' }, render: () => <LeaveSample /> },
  { id: 'doc-profile-loading', module: 'doctors', name: 'Doctor profile · loading', note: 'Skeleton while the profile loads.', route: 'doctor', routeParams: { id: 'doc-1' }, render: () => <DoctorProfileSkeleton /> },
  { id: 'doc-clinic', module: 'doctors', name: 'Clinic info', note: 'Map, address, hours with open-now, holiday notices, facilities and contacts.', route: 'clinic', render: () => <ClinicView /> },
  { id: 'doc-favorites', module: 'doctors', name: 'Favourites & recently visited', note: 'Saved doctors and “Book again” for doctors you’ve seen.', route: 'favorites', render: () => <FavoritesView /> },
  { id: 'doc-favorites-empty', module: 'doctors', name: 'Favourites · empty', note: 'First-time state explains the heart and links to search.', route: 'favorites', render: () => <FavoritesView empty /> },
];
