'use client';

import React, { useEffect, useId, useMemo, useState } from 'react';
import { CalendarCheck2, CalendarSearch, Check, ListPlus, Search, Send, Trash2, X } from 'lucide-react';
import { WaitlistEntry } from '@/types/clinic';
import { useClinic } from '@/context/ClinicContext';
import { addDaysISO, diffDaysISO, formatDateShort, formatTime12 } from '@/lib/dates';
import { findFirstFreeSlot } from '@/lib/scheduling';
import { Avatar, EmptyState, FieldError, FieldLabel, Pill, cx } from '@/components/ui/primitives';

const STATUS_ORDER: Record<WaitlistEntry['status'], number> = { offered: 0, active: 1, expired: 2, booked: 3 };

/** Ticks every second while mounted so offer countdowns stay live. */
function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function WaitlistPanel({ onClose, onJumpTo }: { onClose: () => void; onJumpTo: (date: string) => void }) {
  const {
    waitlist,
    doctors,
    allDoctors,
    appointments,
    holidays,
    appointmentTypes,
    today,
    permissions,
    user,
    offerWaitlistSlot,
    bookWaitlistOffer,
    removeWaitlistEntry,
    pushToast,
  } = useClinic();
  const canManage = permissions.canCreateAppointments;
  const [adding, setAdding] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const entries = useMemo(() => {
    const list = user?.role === 'doctor' && user.doctorId ? waitlist.filter((w) => w.doctorId === user.doctorId) : waitlist;
    return [...list].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.preferredFrom.localeCompare(b.preferredFrom));
  }, [user, waitlist]);

  const hasOffers = entries.some((e) => e.status === 'offered');
  const now = useNow(hasOffers);
  const consultDuration = appointmentTypes.find((t) => t.name === 'Consultation')?.durationMin ?? 20;

  const offerNext = (entry: WaitlistEntry) => {
    const doctor = doctors.find((d) => d.id === entry.doctorId);
    if (!doctor) {
      pushToast({ title: 'Doctor unavailable', description: 'This doctor is not taking bookings right now.', variant: 'warning' });
      return;
    }
    const from = entry.preferredFrom > today ? entry.preferredFrom : today;
    const days = diffDaysISO(entry.preferredTo, from) + 1;
    if (days <= 0) {
      pushToast({
        title: 'Preferred dates have passed',
        description: `${entry.patientName}'s range ended ${formatDateShort(entry.preferredTo)}. Update or remove the entry.`,
        variant: 'warning',
      });
      return;
    }
    const slot = findFirstFreeSlot(doctor, from, { appointments, holidays, durationMin: consultDuration, days });
    if (!slot) {
      pushToast({
        title: 'No free slot in range',
        description: `${doctor.name} is fully booked ${formatDateShort(from)} – ${formatDateShort(entry.preferredTo)}.`,
        variant: 'warning',
      });
      return;
    }
    offerWaitlistSlot(entry.id, slot.date, slot.time);
  };

  const accept = (entry: WaitlistEntry) => {
    const res = bookWaitlistOffer(entry.id);
    if (!res.ok) {
      pushToast({ title: 'Could not book the offered slot', description: res.error, variant: 'warning' });
    }
  };

  const remove = (entry: WaitlistEntry) => {
    removeWaitlistEntry(entry.id);
    pushToast({ title: 'Removed from waitlist', description: entry.patientName, variant: 'info' });
  };

  const activeCount = entries.filter((e) => e.status === 'active' || e.status === 'offered').length;

  return (
    <aside
      aria-labelledby="waitlist-title"
      className="flex min-w-0 flex-col rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs lg:sticky lg:top-4 lg:max-h-[calc(100dvh-6rem)]"
    >
      <div className="flex items-start justify-between gap-2 border-b border-[var(--border-subtle)] p-4">
        <div className="min-w-0">
          <h2 id="waitlist-title" className="text-base font-semibold text-[var(--text-primary)]">
            Waitlist
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {activeCount} waiting for an earlier slot
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {canManage && (
            <button
              type="button"
              onClick={() => {
                setAdding((v) => !v);
                setFormKey((k) => k + 1);
              }}
              aria-expanded={adding}
              className="btn-secondary h-8 px-3 text-xs"
            >
              <ListPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Add
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close waitlist"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {adding && canManage && <AddWaitlistForm key={formKey} onDone={() => setAdding(false)} />}

        {entries.length === 0 ? (
          <EmptyState
            compact
            icon={CalendarSearch}
            title="No one on the waitlist"
            description="Add patients who want an earlier slot. You can offer them a freed slot in one click."
          />
        ) : (
          <ul className="space-y-2.5">
            {entries.map((entry) => {
              const doctor = allDoctors.find((d) => d.id === entry.doctorId);
              const remaining = entry.offeredSlot ? entry.offeredSlot.expiresAt - now : 0;
              const offerLive = entry.status === 'offered' && remaining > 0;
              const offerExpired = entry.status === 'expired' || (entry.status === 'offered' && remaining <= 0);
              return (
                <li
                  key={entry.id}
                  className={cx(
                    'rounded-2xl border p-3',
                    offerLive
                      ? 'border-sky-200 bg-sky-50/60 dark:border-sky-800/60 dark:bg-sky-950/30'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]',
                    entry.status === 'booked' && 'opacity-70'
                  )}
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <Avatar name={entry.patientName} size={32} />
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{entry.patientName}</p>
                        {entry.status === 'booked' ? (
                          <Pill tone="emerald">Booked</Pill>
                        ) : offerLive ? (
                          <Pill tone="sky">Offered</Pill>
                        ) : offerExpired ? (
                          <Pill tone="amber">Offer expired</Pill>
                        ) : (
                          <Pill tone="slate">Waiting</Pill>
                        )}
                      </div>
                      <p className="truncate text-xs text-[var(--text-secondary)]">{doctor?.name ?? 'Any doctor'}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        Prefers {formatDateShort(entry.preferredFrom)} – {formatDateShort(entry.preferredTo)}
                      </p>
                      {entry.note && <p className="mt-1 text-xs text-[var(--text-secondary)] italic">“{entry.note}”</p>}
                    </div>
                  </div>

                  {entry.offeredSlot && entry.status !== 'booked' && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface)] px-2.5 py-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onJumpTo(entry.offeredSlot!.date)}
                        className="min-w-0 truncate font-semibold text-[var(--brand-primary)] hover:underline"
                      >
                        {formatDateShort(entry.offeredSlot.date)} · {formatTime12(entry.offeredSlot.time)}
                      </button>
                      {offerLive ? (
                        <span className="font-semibold text-sky-700 tabular-nums dark:text-sky-300" aria-live="off">
                          Expires in {formatCountdown(remaining)}
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">No reply in time</span>
                      )}
                    </div>
                  )}

                  {canManage && entry.status !== 'booked' && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {offerLive ? (
                        <button type="button" onClick={() => accept(entry)} className="btn-primary h-8 px-3 text-xs">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Patient accepted
                        </button>
                      ) : (
                        <button type="button" onClick={() => offerNext(entry)} className="btn-primary h-8 px-3 text-xs">
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          {offerExpired ? 'Offer again' : 'Offer next free slot'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => remove(entry)}
                        className="btn-secondary h-8 px-3 text-xs"
                        aria-label={`Remove ${entry.patientName} from the waitlist`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                  )}
                  {entry.status === 'booked' && entry.offeredSlot && (
                    <p className="mt-2 flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                      <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Booked {formatDateShort(entry.offeredSlot.date)} at {formatTime12(entry.offeredSlot.time)}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}

function AddWaitlistForm({ onDone }: { onDone: () => void }) {
  const { patients, doctors, today, user, addToWaitlist } = useClinic();
  const uid = useId();
  const [query, setQuery] = useState('');
  const [patientId, setPatientId] = useState('');
  const [doctorId, setDoctorId] = useState(user?.role === 'doctor' && user.doctorId ? user.doctorId : doctors[0]?.id ?? '');
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(addDaysISO(today, 7));
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const patient = patients.find((p) => p.id === patientId);
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || patient) return [];
    return patients
      .filter((p) => p.isActive && (p.fullName.toLowerCase().includes(q) || p.phone.includes(q) || p.patientCode.toLowerCase().includes(q)))
      .slice(0, 6);
  }, [patient, patients, query]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) return setError('Choose a patient.');
    if (!doctorId) return setError('Choose a doctor.');
    if (from < today) return setError('The preferred range can’t start in the past.');
    if (to < from) return setError('The end date must be on or after the start date.');
    addToWaitlist({ patientId, doctorId, preferredFrom: from, preferredTo: to, note: note.trim() || undefined });
    onDone();
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      className="mb-3 space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
      aria-label="Add to waitlist"
    >
      <div>
        <FieldLabel htmlFor={`${uid}-patient`} required>
          Patient
        </FieldLabel>
        {patient ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5">
            <span className="flex min-w-0 items-center gap-2">
              <Avatar name={patient.fullName} size={24} />
              <span className="truncate text-sm font-medium">{patient.fullName}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setPatientId('');
                setQuery('');
              }}
              className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
            >
              Change
            </button>
          </div>
        ) : (
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
            <input
              id={`${uid}-patient`}
              className="field pl-9"
              placeholder="Name, phone or ID"
              value={query}
              autoComplete="off"
              onChange={(e) => setQuery(e.target.value)}
              aria-controls={`${uid}-matches`}
            />
            {matches.length > 0 && (
              <ul
                id={`${uid}-matches`}
                className="mt-1 max-h-48 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-md"
              >
                {matches.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setPatientId(p.id);
                        setError(null);
                      }}
                      className="flex w-full min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-[var(--bg-muted)]"
                    >
                      <Avatar name={p.fullName} size={22} />
                      <span className="min-w-0 flex-1 truncate">{p.fullName}</span>
                      <span className="shrink-0 text-[11px] text-[var(--text-muted)]">{p.patientCode}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {query.trim() && matches.length === 0 && (
              <p className="mt-1 text-xs text-[var(--text-muted)]">No matching patients.</p>
            )}
          </div>
        )}
      </div>
      <div>
        <FieldLabel htmlFor={`${uid}-doctor`} required>
          Doctor
        </FieldLabel>
        <select id={`${uid}-doctor`} className="field" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="min-w-0">
          <FieldLabel htmlFor={`${uid}-from`}>From</FieldLabel>
          <input id={`${uid}-from`} type="date" className="field" min={today} value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="min-w-0">
          <FieldLabel htmlFor={`${uid}-to`}>To</FieldLabel>
          <input id={`${uid}-to`} type="date" className="field" min={from} value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>
      <div>
        <FieldLabel htmlFor={`${uid}-note`} hint="Optional">
          Note
        </FieldLabel>
        <input
          id={`${uid}-note`}
          className="field"
          placeholder="e.g. Mornings only"
          maxLength={120}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
      <FieldError>{error}</FieldError>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onDone} className="btn-secondary h-9 px-3.5 text-xs">
          Cancel
        </button>
        <button type="submit" className="btn-primary h-9 px-3.5 text-xs">
          Add to waitlist
        </button>
      </div>
    </form>
  );
}
