'use client';

import React, { useId, useMemo, useState } from 'react';
import { CalendarOff, CalendarX2, Coffee, MessageSquareText, Play, Trash2, Undo2 } from 'lucide-react';
import { LEAVE_TYPE_LABEL, useClinic } from '@/context/ClinicContext';
import { useComms } from '@/context/CommsContext';
import { useTeam } from '@/context/TeamContext';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, Card, CardHeader, EmptyState, FieldError, FieldLabel, Pill, Segmented, cx } from '@/components/ui/primitives';
import { addDaysISO, diffDaysISO, formatDateMedium, formatDateShort, formatTime12, nowHHMM, timeToMinutes } from '@/lib/dates';
import type { Appointment, DoctorException, LeaveType } from '@/types/clinic';

/* ------------------------------------------------------------------ */
/* Who may change a doctor's time                                      */
/* ------------------------------------------------------------------ */

export function useCanEditDoctorTime(doctorId: string) {
  const { user, permissions } = useClinic();
  if (!user) return { canLeave: false, canBreak: false };
  const own = user.doctorId === doctorId;
  const canLeave = permissions.canManageDoctors || (own && permissions.canMarkOwnLeave);
  // Front desk can put a doctor on break (e.g. called away), but not mark leave.
  const canBreak = canLeave || permissions.canManageQueue;
  return { canLeave, canBreak };
}

/** The doctor's live state, with an ad-hoc break resolved against the clock. */
function useLiveDoctor(doctorId: string) {
  const { doctors, allDoctors } = useClinic();
  return doctors.find((d) => d.id === doctorId) ?? allDoctors.find((d) => d.id === doctorId);
}

/* ------------------------------------------------------------------ */
/* Buttons (profile header, My day)                                    */
/* ------------------------------------------------------------------ */

export function DoctorTimeOffActions({ doctorId, size = 'md' }: { doctorId: string; size?: 'sm' | 'md' }) {
  const doctor = useLiveDoctor(doctorId);
  const { endDoctorBreak } = useClinic();
  const { canLeave, canBreak } = useCanEditDoctorTime(doctorId);
  const [breakOpen, setBreakOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveKey, setLeaveKey] = useState(0);
  if (!doctor || doctor.onboardingStatus !== 'active' || (!canLeave && !canBreak)) return null;
  const onBreak = Boolean(doctor.adhocBreak);
  const h = size === 'sm' ? 'h-9 px-3 text-xs' : 'h-10 px-4 text-sm';

  return (
    <>
      {canBreak &&
        (onBreak ? (
          <button type="button" className={cx('btn-secondary', h)} onClick={() => endDoctorBreak(doctorId)}>
            <Play className="h-4 w-4" aria-hidden="true" />
            End break
            <span className="text-[var(--text-muted)]">· till {formatTime12(doctor.adhocBreak!.end)}</span>
          </button>
        ) : (
          <button type="button" className={cx('btn-secondary', h)} onClick={() => setBreakOpen(true)}>
            <Coffee className="h-4 w-4" aria-hidden="true" />
            Take a break
          </button>
        ))}
      {canLeave && (
        <button
          type="button"
          className={cx('btn-secondary', h)}
          onClick={() => {
            setLeaveKey((k) => k + 1);
            setLeaveOpen(true);
          }}
        >
          <CalendarOff className="h-4 w-4" aria-hidden="true" />
          Mark leave
        </button>
      )}
      {breakOpen && <BreakDialog doctorId={doctorId} open={breakOpen} onClose={() => setBreakOpen(false)} />}
      {leaveOpen && <LeaveDialog key={leaveKey} doctorId={doctorId} open={leaveOpen} onClose={() => setLeaveOpen(false)} />}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Break                                                               */
/* ------------------------------------------------------------------ */

const BREAK_MINUTES = [10, 15, 30, 45, 60];
const BREAK_REASONS = ['Lunch', 'Tea break', 'Emergency call', 'Ward round', 'Personal'];

export function BreakDialog({ doctorId, open, onClose }: { doctorId: string; open: boolean; onClose: () => void }) {
  const doctor = useLiveDoctor(doctorId);
  const { queue, startDoctorBreak, announceDoctorDelay } = useClinic();
  const id = useId();
  const [minutes, setMinutes] = useState(15);
  const [reason, setReason] = useState('Lunch');
  const [custom, setCustom] = useState('');
  const [announce, setAnnounce] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const waiting = queue.filter((q) => q.doctorId === doctorId && q.state === 'waiting').length;
  const end = (() => {
    const t = timeToMinutes(nowHHMM()) + minutes;
    return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  })();
  if (!doctor) return null;

  const submit = () => {
    const why = reason === 'Other' ? custom.trim() : reason;
    if (reason === 'Other' && !why) {
      setError('Add a short reason.');
      return;
    }
    const res = startDoctorBreak(doctorId, minutes, why);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    if (announce && waiting > 0) announceDoctorDelay(doctorId, minutes, why || 'Short break');
    onClose();
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId={`${id}-title`}
      title="Take a break"
      subtitle={`${doctor.name} · new bookings skip this time`}
      maxWidthClass="max-w-md"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn-primary h-10 px-4 text-sm" onClick={submit}>
            <Coffee className="h-4 w-4" aria-hidden="true" />
            Start break till {formatTime12(end)}
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-[var(--text-primary)]">How long?</legend>
          <div className="flex flex-wrap gap-2">
            {BREAK_MINUTES.map((m) => (
              <button key={m} type="button" aria-pressed={minutes === m} className={cx('chip', minutes === m && 'chip-on')} onClick={() => setMinutes(m)}>
                {m < 60 ? `${m} min` : '1 hour'}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-[var(--text-primary)]">Reason</legend>
          <div className="flex flex-wrap gap-2">
            {[...BREAK_REASONS, 'Other'].map((r) => (
              <button key={r} type="button" aria-pressed={reason === r} className={cx('chip', reason === r && 'chip-on')} onClick={() => setReason(r)}>
                {r}
              </button>
            ))}
          </div>
          {reason === 'Other' && (
            <input
              aria-label="Reason"
              className="field mt-2"
              value={custom}
              maxLength={60}
              placeholder="e.g. Called to the lab"
              onChange={(e) => setCustom(e.target.value)}
            />
          )}
        </fieldset>
        {waiting > 0 ? (
          <label className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] p-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--brand-primary)]" checked={announce} onChange={(e) => setAnnounce(e.target.checked)} />
            <span>
              <span className="font-semibold text-[var(--text-primary)]">Tell the {waiting} waiting patient{waiting === 1 ? '' : 's'}</span>
              <span className="block text-xs text-[var(--text-secondary)]">Shows a {minutes}-minute delay on the lobby screen and in the patient app.</span>
            </span>
          </label>
        ) : (
          <p className="text-xs text-[var(--text-muted)]">Nobody is waiting for {doctor.name} right now.</p>
        )}
        <p className="text-xs text-[var(--text-secondary)]">Your status switches back to available at {formatTime12(end)}, or when you tap End break.</p>
        {error && <FieldError>{error}</FieldError>}
      </div>
    </NativeDialog>
  );
}

/* ------------------------------------------------------------------ */
/* Leave                                                               */
/* ------------------------------------------------------------------ */

type Portion = 'full' | 'morning' | 'afternoon';

export function LeaveDialog({ doctorId, open, onClose }: { doctorId: string; open: boolean; onClose: () => void }) {
  const doctor = useLiveDoctor(doctorId);
  const { today, user, appointments, permissions, markDoctorLeave } = useClinic();
  const { sendToPatient } = useComms();
  const { threads, sendTeamMessage } = useTeam();
  const { openReschedule } = useWorkspace();
  const id = useId();
  const [leaveType, setLeaveType] = useState<LeaveType>('personal');
  const [from, setFrom] = useState(addDaysISO(today, 1));
  const [to, setTo] = useState(addDaysISO(today, 1));
  const [portion, setPortion] = useState<Portion>('full');
  const [note, setNote] = useState('');
  const [tellTeam, setTellTeam] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [result, setResult] = useState<{ affected: Appointment[]; days: number } | null>(null);
  const [notified, setNotified] = useState<Set<string>>(new Set());

  const singleDay = from === to;
  const effectivePortion: Portion = singleDay ? portion : 'full';

  const preview = useMemo(() => {
    if (!doctor || !from || !to || to < from) return { days: 0, count: 0 };
    let days = 0;
    for (let d = from; d <= to && days < 62; d = addDaysISO(d, 1)) {
      const w = new Date(`${d}T00:00:00`).getDay();
      if (doctor.availability.find((a) => a.weekday === w)?.enabled) days += 1;
    }
    const count = appointments.filter(
      (a) => a.doctorId === doctorId && a.date >= from && a.date <= to && (a.status === 'scheduled' || a.status === 'confirmed' || a.status === 'checked_in')
    ).length;
    return { days, count };
  }, [appointments, doctor, doctorId, from, to]);

  if (!doctor) return null;
  const own = user?.doctorId === doctorId;
  const teamThread = threads.find((t) => t.thread.id === 'ch-clinical' && t.canPost);

  const submit = () => {
    setError(undefined);
    const res = markDoctorLeave({ doctorId, from, to, portion: effectivePortion, leaveType, note });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    if (tellTeam && teamThread) {
      const range = from === to ? formatDateMedium(from) : `${formatDateShort(from)} – ${formatDateMedium(to)}`;
      sendTeamMessage(
        teamThread.thread.id,
        `${own ? 'I’m' : `${doctor.name} is`} on ${LEAVE_TYPE_LABEL[leaveType].toLowerCase()} ${range}${effectivePortion !== 'full' ? ` (${effectivePortion} off)` : ''}.${
          res.affected.length ? ` ${res.affected.length} appointment(s) need rescheduling — front desk, please call or message the patients.` : ''
        }`
      );
    }
    setResult({ affected: res.affected, days: res.days });
  };

  const notifyOne = (a: Appointment) => {
    const r = sendToPatient({
      patientId: a.patientId,
      templateKey: 'custom',
      appointmentId: a.id,
      body: `Hi ${a.patientName}, ${doctor.name} is unavailable on ${formatDateMedium(a.date)}, so your ${formatTime12(a.startTime)} appointment needs a new time. Reply here or call us to pick another slot. We’re sorry for the trouble.`,
      silent: true,
    });
    if (r.ok) setNotified((prev) => new Set(prev).add(a.id));
    return r.ok;
  };

  if (result) {
    const pending = result.affected.filter((a) => !notified.has(a.id));
    return (
      <NativeDialog
        open={open}
        onClose={onClose}
        titleId={`${id}-title`}
        title="Leave marked"
        subtitle={`${doctor.name} · ${result.days} working day${result.days === 1 ? '' : 's'} blocked`}
        maxWidthClass="max-w-lg"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            {permissions.canSendPatientMessages && pending.length > 0 && (
              <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={() => pending.forEach(notifyOne)}>
                <MessageSquareText className="h-4 w-4" aria-hidden="true" />
                Message all {pending.length} on WhatsApp
              </button>
            )}
            <button type="button" className="btn-primary h-10 px-4 text-sm" onClick={onClose}>
              Done
            </button>
          </div>
        }
      >
        {result.affected.length === 0 ? (
          <EmptyState icon={CalendarX2} title="No appointments affected" description="Nobody was booked in that time. New bookings will skip it." compact />
        ) : (
          <div className="space-y-3">
            <Alert tone="amber">
              {result.affected.length} appointment{result.affected.length === 1 ? ' is' : 's are'} booked during this leave. Reschedule them or let the patients know.
              {!permissions.canSendPatientMessages && ' The front desk can message patients from here too.'}
            </Alert>
            <ul className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)]">
              {result.affected.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{a.patientName}</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {formatDateShort(a.date)} · {formatTime12(a.startTime)} · {a.type}
                    </p>
                  </div>
                  {notified.has(a.id) && <Pill tone="emerald">Messaged</Pill>}
                  {permissions.canSendPatientMessages && !notified.has(a.id) && (
                    <button type="button" className="chip" onClick={() => notifyOne(a)}>
                      WhatsApp
                    </button>
                  )}
                  {permissions.canCreateAppointments && (
                    <button
                      type="button"
                      className="chip"
                      onClick={() => {
                        onClose();
                        openReschedule(a.id);
                      }}
                    >
                      Reschedule
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </NativeDialog>
    );
  }

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId={`${id}-title`}
      title={own ? 'Mark my leave' : `Mark leave · ${doctor.name}`}
      subtitle="Blocks booking on those days. Existing appointments are listed so you can move them."
      maxWidthClass="max-w-lg"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn-primary h-10 px-4 text-sm" onClick={submit}>
            <CalendarOff className="h-4 w-4" aria-hidden="true" />
            Mark leave
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-[var(--text-primary)]">Type</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(LEAVE_TYPE_LABEL) as LeaveType[]).map((t) => (
              <button key={t} type="button" aria-pressed={leaveType === t} className={cx('chip', leaveType === t && 'chip-on')} onClick={() => setLeaveType(t)}>
                {LEAVE_TYPE_LABEL[t]}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <FieldLabel htmlFor={`${id}-from`} required>
              From
            </FieldLabel>
            <input
              id={`${id}-from`}
              type="date"
              className="field"
              min={today}
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                if (to < e.target.value) setTo(e.target.value);
              }}
            />
          </div>
          <div className="min-w-0">
            <FieldLabel htmlFor={`${id}-to`} required>
              To
            </FieldLabel>
            <input id={`${id}-to`} type="date" className="field" min={from || today} value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            ['Today', today, today],
            ['Tomorrow', addDaysISO(today, 1), addDaysISO(today, 1)],
            ['Next 3 days', addDaysISO(today, 1), addDaysISO(today, 3)],
            ['Next week', addDaysISO(today, 7 - new Date(`${today}T00:00:00`).getDay() + 1), addDaysISO(today, 7 - new Date(`${today}T00:00:00`).getDay() + 6)],
          ].map(([label, f, t]) => (
            <button
              key={label}
              type="button"
              className={cx('chip', from === f && to === t && 'chip-on')}
              onClick={() => {
                setFrom(f);
                setTo(t);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {singleDay && (
          <div>
            <p className="mb-2 text-sm font-semibold text-[var(--text-primary)]">How much of the day?</p>
            <Segmented<Portion>
              label="Portion of the day"
              value={portion}
              onChange={setPortion}
              options={[
                { value: 'full', label: 'Full day' },
                { value: 'morning', label: 'Morning off' },
                { value: 'afternoon', label: 'Afternoon off' },
              ]}
            />
          </div>
        )}

        <div>
          <FieldLabel htmlFor={`${id}-note`}>Note</FieldLabel>
          <input
            id={`${id}-note`}
            className="field"
            maxLength={80}
            placeholder={leaveType === 'conference' ? 'e.g. Cardiology CME, Chennai' : 'Optional, shown to staff'}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div className="rounded-2xl bg-[var(--bg-muted)] p-3 text-xs text-[var(--text-secondary)]" aria-live="polite">
          {from && to && to >= from ? (
            <>
              <span className="font-semibold text-[var(--text-primary)]">
                {preview.days} working day{preview.days === 1 ? '' : 's'}
              </span>{' '}
              between {formatDateShort(from)} and {formatDateShort(to)}
              {diffDaysISO(to, from) >= 0 && preview.count > 0 ? (
                <>
                  {' · '}
                  <span className="font-semibold text-amber-700 dark:text-amber-300">{preview.count} booked appointment{preview.count === 1 ? '' : 's'}</span> to move
                </>
              ) : (
                ' · no appointments booked'
              )}
              .
            </>
          ) : (
            'Pick the dates.'
          )}
        </div>

        {teamThread && (
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--brand-primary)]" checked={tellTeam} onChange={(e) => setTellTeam(e.target.checked)} />
            <span>
              <span className="font-semibold text-[var(--text-primary)]">Post in Team chat</span>
              <span className="block text-xs text-[var(--text-secondary)]">Lets the clinical team and admin know, including how many patients need a new time.</span>
            </span>
          </label>
        )}
        {error && <FieldError>{error}</FieldError>}
      </div>
    </NativeDialog>
  );
}

/* ------------------------------------------------------------------ */
/* Upcoming leave list                                                 */
/* ------------------------------------------------------------------ */

interface LeaveGroup {
  key: string;
  groupId?: string;
  from: string;
  to: string;
  days: number;
  reason: string;
  half?: DoctorException['halfDay'];
  exceptionIds: string[];
}

export function UpcomingLeave({ doctorId }: { doctorId: string }) {
  const doctor = useLiveDoctor(doctorId);
  const { today, cancelDoctorLeave, removeDoctorException } = useClinic();
  const { canLeave } = useCanEditDoctorTime(doctorId);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveKey, setLeaveKey] = useState(0);

  const groups = useMemo<LeaveGroup[]>(() => {
    if (!doctor) return [];
    const list = doctor.exceptions
      .filter((e) => e.date >= today && (e.type === 'leave' || e.leaveType))
      .sort((a, b) => a.date.localeCompare(b.date));
    const map = new Map<string, LeaveGroup>();
    for (const e of list) {
      const key = e.groupId ?? e.id;
      const g = map.get(key);
      if (g) {
        g.to = e.date;
        g.days += 1;
        g.exceptionIds.push(e.id);
      } else {
        map.set(key, { key, groupId: e.groupId, from: e.date, to: e.date, days: 1, reason: e.reason, half: e.halfDay, exceptionIds: [e.id] });
      }
    }
    return [...map.values()];
  }, [doctor, today]);

  if (!doctor) return null;
  const breakNow = doctor.adhocBreak;

  return (
    <Card>
      <CardHeader
        icon={CalendarOff}
        title="Leave & breaks"
        description={canLeave ? 'Mark time off here. Booking skips it automatically.' : 'Upcoming time off for this doctor.'}
        actions={
          canLeave ? (
            <button
              type="button"
              className="btn-secondary h-9 px-3 text-xs"
              onClick={() => {
                setLeaveKey((k) => k + 1);
                setLeaveOpen(true);
              }}
            >
              <CalendarOff className="h-4 w-4" aria-hidden="true" />
              Mark leave
            </button>
          ) : undefined
        }
      />
      {breakNow && (
        <div className="mb-3 flex items-center gap-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <Coffee className="h-4 w-4 shrink-0" aria-hidden="true" />
          On break until {formatTime12(breakNow.end)} · {breakNow.reason}
        </div>
      )}
      {groups.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">No leave coming up.</p>
      ) : (
        <ul className="-my-3 divide-y divide-[var(--border-subtle)]">
          {groups.map((g) => (
            <li key={g.key} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {g.from === g.to ? formatDateMedium(g.from) : `${formatDateShort(g.from)} – ${formatDateMedium(g.to)}`}
                  {g.half && <span className="font-normal text-[var(--text-secondary)]"> · {g.half} off</span>}
                </p>
                <p className="truncate text-xs text-[var(--text-secondary)]">
                  {g.reason}
                  {g.days > 1 ? ` · ${g.days} working days` : ''}
                </p>
              </div>
              {canLeave && (
                <button
                  type="button"
                  className="chip"
                  aria-label={`Cancel leave from ${formatDateShort(g.from)}`}
                  onClick={() => (g.groupId ? cancelDoctorLeave(doctorId, g.groupId) : g.exceptionIds.forEach((x) => removeDoctorException(doctorId, x)))}
                >
                  {g.from <= today ? <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  Cancel leave
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {leaveOpen && <LeaveDialog key={leaveKey} doctorId={doctorId} open={leaveOpen} onClose={() => setLeaveOpen(false)} />}
    </Card>
  );
}
