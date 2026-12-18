'use client';

/** D1 · Medicine reminders: set, edit, today's doses, adherence log, course end, push previews. */

import React, { useState } from 'react';
import {
  AlarmClock,
  Bell,
  BellRing,
  CalendarPlus,
  Check,
  CircleCheck,
  CircleMinus,
  Clock,
  HeartHandshake,
  History,
  Info,
  MessageCircle,
  Moon,
  Pill as PillIcon,
  Plus,
  ShieldCheck,
  Sun,
  Sunrise,
  Sunset,
  Trash2,
  TriangleAlert,
  Utensils,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { PrescriptionItem } from '@/types/clinic';
import { TODAY } from '@/lib/seed';
import { addDaysISO, diffDaysISO } from '@/lib/dates';
import { usePatientApp, type DoseAction, type DoseSlot, type MedReminder, type Prescription } from '../core/PatientAppContext';
import { useRouter } from '../core/router';
import { dayLabel, firstName, longDate, plainInstruction, suggestTimes, time12 } from '../core/format';
import {
  Avatar,
  Banner,
  Button,
  Card,
  Chip,
  ChipRow,
  Dialog,
  EmptyState,
  IconButton,
  IconTile,
  KeyValue,
  ListGroup,
  ListRow,
  Pill,
  PushPreview,
  Screen,
  SectionHeader,
  Segmented,
  Sheet,
  Toggle,
  cx,
  type Tint,
} from '../core/ui';
import { dayParts, doseBucket, Eyebrow, formIcon, SAFETY_COPY, tintFor } from './visits-shared';

const noReminder = (i: PrescriptionItem) => i.frequency === 'SOS' || i.frequency === 'STAT';

const BUCKET_ICON: Record<ReturnType<typeof doseBucket>, LucideIcon> = { Morning: Sunrise, Afternoon: Sun, Evening: Sunset, Night: Moon };

/* ------------------------------------------------------------------ */
/* Time list editor (shared by set-reminders and reminder-edit)        */
/* ------------------------------------------------------------------ */

function TimesEditor({ times, onChange, label }: { times: string[]; onChange: (t: string[]) => void; label: string }) {
  return (
    <div className="space-y-2">
      {times.map((t, i) => (
        <div key={i} className="flex items-center gap-2">
          <label className="flex h-[52px] flex-1 items-center gap-3 rounded-2xl border border-[var(--pa-border-strong)] bg-[var(--pa-surface)] px-4 focus-within:border-[var(--pa-primary)]">
            <Clock className="h-5 w-5 text-[var(--pa-text-3)]" aria-hidden="true" />
            <span className="sr-only">
              {label} time {i + 1}
            </span>
            <input
              type="time"
              value={t}
              onChange={(e) => onChange(times.map((x, j) => (j === i ? e.target.value : x)))}
              className="h-full min-w-0 flex-1 bg-transparent text-[17px] font-semibold tabular-nums outline-none"
            />
            <span className="text-[13px] font-semibold text-[var(--pa-text-3)]">{doseBucket(t)}</span>
          </label>
          <IconButton icon={X} label={`Remove ${time12(t)}`} tone="surface" disabled={times.length <= 1} onClick={() => onChange(times.filter((_, j) => j !== i))} className="disabled:opacity-40" />
        </div>
      ))}
      <Button variant="ghost" size="sm" icon={Plus} onClick={() => onChange([...times, '12:00'])}>
        Add a time
      </Button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Set reminders                                                       */
/* ------------------------------------------------------------------ */

export function SetRemindersView({ rx, editing: editingInit }: { rx?: Prescription; editing?: string }) {
  const app = usePatientApp();
  const router = useRouter();
  const items = rx?.items ?? [];
  const [times, setTimes] = useState<Record<string, string[]>>(() => {
    const out: Record<string, string[]> = {};
    for (const i of items) {
      if (noReminder(i)) continue;
      const existing = app.reminders.find((r) => r.consultationId === rx?.id && r.itemId === i.id && r.status !== 'ended');
      out[i.id] = existing?.times ?? suggestTimes(i, app.prefs.meals);
    }
    return out;
  });
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(items.filter((i) => !noReminder(i)).map((i) => [i.id, true])));
  const [caregiver, setCaregiver] = useState(true);
  const [editing, setEditing] = useState<string | null>(editingInit ?? null);

  if (!rx) {
    return (
      <Screen title="Set reminders" back>
        <EmptyState icon={Bell} tint="neutral" title="Prescription not found" />
      </Screen>
    );
  }
  const forOther = rx.patientId !== app.me.id;
  const who = app.profileOf(rx.patientId)?.patient.fullName ?? rx.consultation.patientName;
  const remindable = items.filter((i) => !noReminder(i));
  const sosItems = items.filter(noReminder);
  const count = remindable.filter((i) => on[i.id]).length;
  const m = app.prefs.meals;
  const editItem = items.find((i) => i.id === editing);

  const save = () => {
    const chosen: Record<string, string[]> = {};
    for (const i of remindable) if (on[i.id] && times[i.id]?.length) chosen[i.id] = times[i.id];
    const n = app.createReminders(rx.id, chosen);
    if (forOther) for (const id of Object.keys(chosen)) app.updateReminder(`rem-${id}`, { notifyCaregiver: caregiver });
    router.haptic('success');
    router.toast(`Reminders set for ${n} medicine${n === 1 ? '' : 's'}`, 'success');
    router.replace('medicines', { patient: rx.patientId });
  };

  return (
    <Screen
      title="Set reminders"
      back
      footer={
        <Button full icon={BellRing} disabled={count === 0} onClick={save}>
          {count ? `Turn on ${count} reminder${count === 1 ? '' : 's'}` : 'Choose a medicine'}
        </Button>
      }
      overlay={
        <Sheet
          open={Boolean(editItem)}
          onClose={() => setEditing(null)}
          title={editItem ? `Times for ${editItem.name}` : ''}
          footer={
            <Button full onClick={() => setEditing(null)}>
              Done
            </Button>
          }
        >
          {editItem && (
            <>
              <p className="mb-3 text-[14px] text-[var(--pa-text-2)]">{plainInstruction(editItem)}</p>
              <TimesEditor label={editItem.name} times={times[editItem.id] ?? []} onChange={(t) => setTimes((s) => ({ ...s, [editItem.id]: t }))} />
              <p className="mt-3 text-[13px] text-[var(--pa-text-3)]">Changing the time doesn’t change the dose.</p>
            </>
          )}
        </Sheet>
      }
    >
      <h1 className="text-[24px] font-bold leading-tight">{forOther ? `Remind ${firstName(who)} to take these?` : 'Set reminders for these medicines?'}</h1>
      <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--pa-text-2)]">We picked times that fit {forOther ? 'their' : 'your'} meals. Tap a time to change it.</p>

      <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[var(--pa-surface-2)] px-3 py-2.5 text-[13px] text-[var(--pa-text-2)]">
        <Utensils className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          Breakfast {time12(m.breakfast)} · Lunch {time12(m.lunch)} · Dinner {time12(m.dinner)}
        </span>
        <button type="button" onClick={() => router.push('meal-times')} className="min-h-[44px] shrink-0 px-1 font-bold text-[var(--pa-primary-ink)]">
          Change
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {remindable.map((i, idx) => {
          const Icon = formIcon(i.form);
          const enabled = on[i.id];
          return (
            <Card key={i.id} className={cx(!enabled && 'opacity-70')} padded={false}>
              <Toggle
                checked={enabled}
                onChange={(v) => setOn((s) => ({ ...s, [i.id]: v }))}
                icon={Icon}
                tint={tintFor(idx)}
                label={i.name}
                description={plainInstruction(i)}
              />
              {enabled && (
                <div className="flex flex-wrap items-center gap-2 border-t border-[var(--pa-border)] px-4 py-3">
                  {(times[i.id] ?? []).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setEditing(i.id)}
                      className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[var(--pa-primary-soft)] px-3.5 text-[15px] font-bold text-[var(--pa-primary-ink)]"
                      aria-label={`Reminder at ${time12(t)}. Change`}
                    >
                      <AlarmClock className="h-4 w-4" aria-hidden="true" />
                      {time12(t)}
                    </button>
                  ))}
                  <button type="button" onClick={() => setEditing(i.id)} className="min-h-[44px] px-2 text-[14px] font-semibold text-[var(--pa-primary-ink)]">
                    Edit
                  </button>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {sosItems.length > 0 && (
        <>
          <SectionHeader title="No reminder needed" />
          <ListGroup>
            {sosItems.map((i) => (
              <ListRow key={i.id} icon={formIcon(i.form)} title={i.name} subtitle={i.frequency === 'SOS' ? 'Only when needed' : 'One dose only'} />
            ))}
          </ListGroup>
        </>
      )}

      {forOther && (
        <>
          <SectionHeader title="Caregiver alert" />
          <Card padded={false}>
            <Toggle
              checked={caregiver}
              onChange={setCaregiver}
              icon={HeartHandshake}
              tint="peach"
              label={`Tell me if ${firstName(who)} misses a dose`}
              description="You’ll get a gentle alert 1 hour after a dose isn’t marked as taken."
            />
          </Card>
        </>
      )}

      <p className="mt-5 flex gap-2 px-1 text-[13px] leading-relaxed text-[var(--pa-text-3)]">
        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        Reminders stop on their own when the course ends. Lock-screen alerts never show medicine names.
      </p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Reminder editor                                                     */
/* ------------------------------------------------------------------ */

export function ReminderEditView({ reminder, confirmStop }: { reminder?: MedReminder; confirmStop?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const [times, setTimes] = useState<string[]>(reminder?.times ?? []);
  const [paused, setPaused] = useState(reminder?.status === 'paused');
  const [caregiver, setCaregiver] = useState(Boolean(reminder?.notifyCaregiver));
  const [stopOpen, setStopOpen] = useState(Boolean(confirmStop));
  if (!reminder) {
    return (
      <Screen title="Reminder" back>
        <EmptyState icon={Bell} tint="neutral" title="Reminder not found" body="It may have ended with the course." />
      </Screen>
    );
  }
  const forOther = reminder.patientId !== app.me.id;
  const who = app.profileOf(reminder.patientId)?.patient.fullName ?? '';
  const save = () => {
    app.updateReminder(reminder.id, { times: [...new Set(times)].sort(), status: paused ? 'paused' : 'active', notifyCaregiver: caregiver });
    router.haptic('success');
    router.toast(paused ? 'Reminder paused' : 'Reminder times saved', 'success');
    router.back();
  };

  return (
    <Screen
      title="Edit reminder"
      back
      footer={
        <Button full onClick={save}>
          Save changes
        </Button>
      }
      overlay={
        <Dialog
          open={stopOpen}
          onClose={() => setStopOpen(false)}
          icon={Trash2}
          tone="danger"
          title="Stop these reminders?"
          body={`You won’t be reminded to take ${reminder.name} any more. This doesn’t change your prescription.`}
          actions={
            <>
              <Button
                variant="danger"
                full
                onClick={() => {
                  app.updateReminder(reminder.id, { status: 'ended' });
                  router.haptic('warning');
                  router.toast('Reminders stopped');
                  setStopOpen(false);
                  router.back();
                }}
              >
                Stop reminders
              </Button>
              <Button variant="ghost" full onClick={() => setStopOpen(false)}>
                Keep them
              </Button>
            </>
          }
        />
      }
    >
      <div className="flex items-center gap-3 pt-1">
        <IconTile icon={PillIcon} tint="mint" size={52} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] font-bold leading-tight">{reminder.name}</h1>
          <p className="text-[14px] text-[var(--pa-text-2)]">{reminder.instruction}</p>
        </div>
      </div>

      <SectionHeader title="Remind me at" />
      <TimesEditor label={reminder.name} times={times} onChange={setTimes} />

      <SectionHeader title="Settings" />
      <ListGroup>
        <Toggle checked={paused} onChange={setPaused} icon={AlarmClock} tint="lemon" label="Pause reminders" description="Turn back on any time. The course end date stays the same." />
        {forOther && (
          <Toggle checked={caregiver} onChange={setCaregiver} icon={HeartHandshake} tint="peach" label="Missed-dose alerts to me" description={`If ${firstName(who)} doesn’t mark a dose within 1 hour.`} />
        )}
      </ListGroup>
      <Card className="mt-3" padded={false}>
        <div className="divide-y divide-[var(--pa-border)] px-4">
          <KeyValue label="Started" value={longDate(reminder.startDate)} />
          <KeyValue label="Ends" value={`${dayLabel(reminder.endDate)} (stops on its own)`} />
        </div>
      </Card>
      <Banner tone="sky" icon={Info} className="mt-4">
        Changing a reminder doesn’t change your dose. To change a dose, talk to your doctor.
      </Banner>
      <Button variant="danger" full size="md" icon={Trash2} className="mt-5" onClick={() => setStopOpen(true)}>
        Stop these reminders
      </Button>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Dose status visuals                                                 */
/* ------------------------------------------------------------------ */

const STATUS_VIS: Record<DoseSlot['status'], { label: string; tone: Tint; icon: LucideIcon }> = {
  taken: { label: 'Taken', tone: 'success', icon: CircleCheck },
  skipped: { label: 'Skipped', tone: 'neutral', icon: CircleMinus },
  missed: { label: 'Missed', tone: 'warn', icon: TriangleAlert },
  snoozed: { label: 'Snoozed 10 min', tone: 'lemon', icon: AlarmClock },
  due: { label: 'Due now', tone: 'primary', icon: BellRing },
  upcoming: { label: 'Later', tone: 'neutral', icon: Clock },
};

/** Taken / missed / skipped summary for one day → a single dot. */
function dayState(d: { taken: number; missed: number; skipped: number; total: number }, isToday: boolean): 'all' | 'some-missed' | 'skipped' | 'pending' | 'none' {
  if (d.total === 0) return 'none';
  if (d.missed > 0) return 'some-missed';
  if (d.taken + d.skipped < d.total) return isToday ? 'pending' : d.taken ? 'some-missed' : 'pending';
  if (d.skipped > 0) return 'skipped';
  return 'all';
}

function DayDot({ state, size = 30 }: { state: ReturnType<typeof dayState>; size?: number }) {
  const s = { width: size, height: size };
  if (state === 'all')
    return (
      <span style={s} className="flex items-center justify-center rounded-full bg-[var(--pa-success)] text-white">
        <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
      </span>
    );
  if (state === 'some-missed')
    return (
      <span style={s} className="flex items-center justify-center rounded-full bg-[var(--pa-warn-bg)] text-[var(--pa-warn)] ring-2 ring-inset ring-[var(--pa-warn)]">
        <span className="text-[14px] font-black leading-none">!</span>
      </span>
    );
  if (state === 'skipped')
    return (
      <span style={s} className="flex items-center justify-center rounded-full bg-[var(--pa-surface-2)] text-[var(--pa-text-2)] ring-2 ring-inset ring-[var(--pa-border-strong)]">
        <CircleMinus className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  if (state === 'pending') return <span style={s} className="rounded-full border-2 border-dashed border-[var(--pa-primary)]" />;
  return <span style={s} className="rounded-full border-2 border-[var(--pa-border)]" />;
}

const DOT_TEXT: Record<ReturnType<typeof dayState>, string> = { all: 'all doses taken', 'some-missed': 'a dose was missed', skipped: 'a dose was skipped', pending: 'doses still to take', none: 'no doses' };

function WeekStrip({ patientId, onPress }: { patientId: string; onPress?: () => void }) {
  const app = usePatientApp();
  const week = app.adherence(patientId, 7);
  const done = week.filter((d) => d.total > 0 && d.missed === 0 && d.taken + d.skipped === d.total).length;
  const withDoses = week.filter((d) => d.total > 0).length;
  const body = (
    <>
      <span className="flex items-center justify-between">
        <span className="text-[15px] font-bold">This week</span>
        <span className="text-[13px] font-semibold text-[var(--pa-text-2)]">
          {done} of {withDoses} days complete
        </span>
      </span>
      <span className="mt-3 flex justify-between">
        {week.map((d) => {
          const p = dayParts(d.date);
          const isToday = d.date === TODAY;
          const st = dayState(d, isToday);
          return (
            <span key={d.date} className="flex flex-col items-center gap-1.5" aria-label={`${dayLabel(d.date)}: ${DOT_TEXT[st]}`}>
              <span className={cx('text-[12px] font-bold', isToday ? 'text-[var(--pa-primary-ink)]' : 'text-[var(--pa-text-3)]')}>{isToday ? 'Today' : p.wd}</span>
              <DayDot state={st} />
            </span>
          );
        })}
      </span>
    </>
  );
  return onPress ? (
    <Card onClick={onPress} className="mt-1">
      {body}
    </Card>
  ) : (
    <Card className="mt-1">{body}</Card>
  );
}

/* ------------------------------------------------------------------ */
/* Today's medicines                                                   */
/* ------------------------------------------------------------------ */

export function MedicinesView({ patientId: forced, state, sheet }: { patientId?: string; state?: 'empty'; sheet?: 'dose' | 'course-end' }) {
  const app = usePatientApp();
  const router = useRouter();
  const withReminders = app.profiles.filter((p) => app.remindersFor(p.patient.id).length > 0);
  const [pid, setPid] = useState<string>(forced ?? (withReminders.some((p) => p.patient.id === app.activeId) ? app.activeId : withReminders[0]?.patient.id ?? app.activeId));
  const slots = state === 'empty' ? [] : app.doseSlots(TODAY, pid);
  const [doseSheet, setDoseSheet] = useState<DoseSlot | null>(sheet === 'dose' ? slots.find((s) => s.status === 'due' || s.status === 'upcoming') ?? slots[0] ?? null : null);
  const ending = state === 'empty' ? [] : app.remindersFor(pid).filter((r) => r.status === 'active' && diffDaysISO(r.endDate, TODAY) >= 0 && diffDaysISO(r.endDate, TODAY) <= 2);
  const [courseSheet, setCourseSheet] = useState<MedReminder | null>(sheet === 'course-end' ? ending[0] ?? app.remindersFor(pid)[0] ?? null : null);
  const profile = app.profileOf(pid);
  const forOther = pid !== app.me.id;
  const next = slots.find((s) => s.status === 'due' || s.status === 'snoozed') ?? slots.find((s) => s.status === 'upcoming');
  const reminders = app.remindersFor(pid);
  const caregiverOn = reminders.length > 0 && reminders.every((r) => r.notifyCaregiver);

  const act = (s: DoseSlot, a: DoseAction) => {
    app.logDose(s.reminder.id, s.date, s.time, a);
    router.haptic(a === 'taken' ? 'success' : 'light');
    router.toast(a === 'taken' ? `${s.reminder.name} marked as taken` : a === 'snoozed' ? 'We’ll remind you again in 10 minutes' : 'Dose skipped', a === 'taken' ? 'success' : 'default');
    setDoseSheet(null);
  };

  const buckets = (['Morning', 'Afternoon', 'Evening', 'Night'] as const).map((b) => ({ b, list: slots.filter((s) => doseBucket(s.time) === b) })).filter((x) => x.list.length);

  return (
    <Screen
      title="Medicines"
      large
      back
      actions={<IconButton icon={History} label="Adherence log" onClick={() => router.push('adherence', { patient: pid })} />}
      overlay={
        <>
          <Sheet open={Boolean(doseSheet)} onClose={() => setDoseSheet(null)} title={doseSheet ? `${doseSheet.reminder.name} · ${time12(doseSheet.time)}` : ''}>
            {doseSheet && (
              <>
                <p className="text-[15px] text-[var(--pa-text-2)]">{doseSheet.reminder.instruction}</p>
                <div className="mt-4 space-y-2">
                  <Button full icon={Check} onClick={() => act(doseSheet, 'taken')}>
                    I’ve taken it
                  </Button>
                  <Button full variant="outline" icon={AlarmClock} onClick={() => act(doseSheet, 'snoozed')}>
                    Remind me in 10 minutes
                  </Button>
                  <Button full variant="ghost" icon={CircleMinus} onClick={() => act(doseSheet, 'skipped')}>
                    Skip this dose
                  </Button>
                </div>
                <p className="mt-3 text-center text-[13px] text-[var(--pa-text-3)]">Missed a dose? Ask your clinic before taking extra.</p>
              </>
            )}
          </Sheet>
          <Sheet open={Boolean(courseSheet)} onClose={() => setCourseSheet(null)} title="This course is ending">
            {courseSheet && <CourseEndBody reminder={courseSheet} onDone={() => setCourseSheet(null)} />}
          </Sheet>
        </>
      }
    >
      {withReminders.length > 1 && (
        <ChipRow className="mb-3" label="Whose medicines">
          {withReminders.map((p) => (
            <Chip key={p.patient.id} selected={p.patient.id === pid} onClick={() => setPid(p.patient.id)}>
              {p.kind === 'self' ? 'You' : firstName(p.patient.fullName)}
            </Chip>
          ))}
        </ChipRow>
      )}
      {forOther && profile && (
        <div className="mb-3 flex items-center gap-2 rounded-2xl px-3 py-2 text-[13px] font-semibold" style={{ background: `${profile.color}1f` }}>
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: profile.color }} aria-hidden="true" />
          {profile.patient.fullName}’s medicines ({profile.relationship.toLowerCase()})
        </div>
      )}

      {slots.length === 0 && reminders.length === 0 ? (
        <EmptyState
          icon={PillIcon}
          tint="mint"
          title="No medicines today"
          body="When a doctor prescribes medicines, you can set reminders and they’ll show up here."
          action={
            <Button full variant="soft" onClick={() => router.push('prescriptions')}>
              See prescriptions
            </Button>
          }
        />
      ) : (
        <>
          <WeekStrip patientId={pid} onPress={() => router.push('adherence', { patient: pid })} />

          {next && (
            <Card tone="mint" className="mt-3">
              <Eyebrow className="text-[var(--pa-ink-mint)]">{next.status === 'due' ? 'Time for this dose' : next.status === 'snoozed' ? 'Snoozed — due again soon' : 'Next dose'}</Eyebrow>
              <div className="mt-2 flex items-center gap-3">
                <span className="text-[30px] font-bold leading-none tabular-nums">{time12(next.time)}</span>
              </div>
              <p className="mt-2 text-[17px] font-bold">
                {next.reminder.name} <span className="font-semibold text-[var(--pa-text-2)]">{next.reminder.strength}</span>
              </p>
              <p className="text-[15px] text-[var(--pa-text-2)]">{next.reminder.instruction}</p>
              <div className="mt-3 flex gap-2">
                <Button className="flex-1" size="md" icon={Check} onClick={() => act(next, 'taken')}>
                  Taken
                </Button>
                <Button className="flex-1" size="md" variant="outline" icon={AlarmClock} onClick={() => act(next, 'snoozed')}>
                  Snooze
                </Button>
              </div>
            </Card>
          )}

          {ending.length > 0 && (
            <Banner
              tone="lemon"
              icon={CalendarPlus}
              className="mt-3"
              title={`${ending[0].name} course ends ${dayLabel(ending[0].endDate).toLowerCase()}`}
              action={
                <button type="button" onClick={() => setCourseSheet(ending[0])} className="min-h-[44px] font-bold text-[var(--pa-primary-ink)]">
                  What happens next
                </button>
              }
            >
              Reminders stop on their own after the last dose.
            </Banner>
          )}

          <SectionHeader title="Today" />
          {slots.length === 0 && <p className="px-1 text-[15px] text-[var(--pa-text-2)]">No doses today.</p>}
          {buckets.map(({ b, list }) => {
            const BI = BUCKET_ICON[b];
            return (
              <section key={b} className="mb-3" aria-label={b}>
                <p className="mb-1.5 flex items-center gap-1.5 px-1 text-[13px] font-bold text-[var(--pa-text-2)]">
                  <BI className="h-4 w-4" aria-hidden="true" />
                  {b}
                </p>
                <ListGroup>
                  {list.map((s) => {
                    const v = STATUS_VIS[s.status];
                    const done = s.status === 'taken' || s.status === 'skipped';
                    return (
                      <ListRow
                        key={`${s.reminder.id}-${s.time}`}
                        leading={
                          <span className="flex w-14 shrink-0 flex-col items-start">
                            <span className={cx('text-[15px] font-bold tabular-nums', done && 'text-[var(--pa-text-3)]')}>{time12(s.time).replace(/ (AM|PM)/, '')}</span>
                            <span className="text-[12px] font-semibold text-[var(--pa-text-3)]">{time12(s.time).slice(-2)}</span>
                          </span>
                        }
                        title={<span className={cx(done && 'text-[var(--pa-text-2)]')}>{s.reminder.name}</span>}
                        subtitle={s.reminder.instruction.replace(/, for \d+ days?\./, '.')}
                        trailing={
                          <Pill tone={v.tone} icon={v.icon}>
                            {v.label === 'Snoozed 10 min' ? 'Snoozed' : v.label}
                          </Pill>
                        }
                        chevron={false}
                        onPress={() => setDoseSheet(s)}
                      />
                    );
                  })}
                </ListGroup>
              </section>
            );
          })}

          {forOther && reminders.length > 0 && (
            <>
              <SectionHeader title="Caregiver alert" />
              <Card padded={false}>
                <Toggle
                  checked={caregiverOn}
                  onChange={(v) => {
                    reminders.forEach((r) => app.updateReminder(r.id, { notifyCaregiver: v }));
                    router.toast(v ? `You’ll be told if ${firstName(profile?.patient.fullName ?? '')} misses a dose` : 'Missed-dose alerts off');
                  }}
                  icon={HeartHandshake}
                  tint="peach"
                  label="Missed-dose alerts to me"
                  description={`A gentle alert if ${firstName(profile?.patient.fullName ?? '')} doesn’t mark a dose within 1 hour.`}
                />
              </Card>
            </>
          )}

          <SectionHeader title="Reminders" />
          <ListGroup>
            {reminders.map((r, i) => (
              <ListRow
                key={r.id}
                icon={Bell}
                tint={r.status === 'paused' ? 'neutral' : tintFor(i)}
                title={r.name}
                subtitle={r.status === 'paused' ? 'Paused' : r.times.map(time12).join(' · ')}
                meta={`Until ${dayLabel(r.endDate)}`}
                onPress={() => router.push('reminder-edit', { id: r.id })}
              />
            ))}
          </ListGroup>
          <p className="mt-4 flex gap-2 px-1 text-[13px] leading-relaxed text-[var(--pa-text-3)]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            {SAFETY_COPY}
          </p>
        </>
      )}
    </Screen>
  );
}

function CourseEndBody({ reminder, onDone }: { reminder: MedReminder; onDone: () => void }) {
  const app = usePatientApp();
  const router = useRouter();
  const rx = app.prescriptionById(reminder.consultationId);
  return (
    <>
      <div className="flex items-center gap-3 rounded-2xl bg-[var(--pa-tint-lemon)] p-3">
        <IconTile icon={CalendarPlus} tint="lemon" size={44} className="bg-[var(--pa-surface)]" />
        <div>
          <p className="text-[16px] font-bold">{reminder.name}</p>
          <p className="text-[14px] text-[var(--pa-text-2)]">Last dose {dayLabel(reminder.endDate).toLowerCase()}</p>
        </div>
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-[var(--pa-text-2)]">
        Reminders will stop on their own after the last dose. If {rx?.consultation.doctorName ?? 'your doctor'} asked to see you again, book a follow-up now. Don’t stop or continue a medicine on your own — ask the clinic if you’re unsure.
      </p>
      <div className="mt-4 space-y-2">
        <Button
          full
          icon={CalendarPlus}
          onClick={() => {
            onDone();
            app.startDraft({ doctorId: rx?.consultation.doctorId, patientId: reminder.patientId, type: 'Follow-up', reason: `Follow-up after ${reminder.name} course` });
            router.push('book-slot');
          }}
        >
          Book a follow-up
        </Button>
        <Button
          full
          variant="outline"
          icon={MessageCircle}
          onClick={() => {
            onDone();
            router.push('new-message', { topic: 'prescription', about: `${reminder.name} course ending` });
          }}
        >
          Ask the clinic
        </Button>
        <Button full variant="ghost" onClick={onDone}>
          Not now
        </Button>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Adherence log                                                       */
/* ------------------------------------------------------------------ */

export function AdherenceView({ patientId: forced, range: initialRange = 'week' }: { patientId?: string; range?: 'week' | 'month' }) {
  const app = usePatientApp();
  const [range, setRange] = useState<'week' | 'month'>(initialRange);
  const pid = forced ?? app.activeId;
  const days = app.adherence(pid, range === 'week' ? 7 : 28);
  const counted = days.filter((d) => d.date < TODAY);
  const taken = counted.reduce((s, d) => s + d.taken, 0);
  const total = counted.reduce((s, d) => s + d.total, 0);
  const missed = counted.reduce((s, d) => s + d.missed, 0);
  const skipped = counted.reduce((s, d) => s + d.skipped, 0);
  const pct = total ? Math.round((taken / total) * 100) : 0;
  const reminders = app.reminders.filter((r) => r.patientId === pid && r.status !== 'ended');
  const profile = app.profileOf(pid);
  const weekDates = Array.from({ length: 7 }, (_, i) => addDaysISO(TODAY, i - 6));

  const perMed = (r: MedReminder, date: string): ReturnType<typeof dayState> => {
    const s = app.doseSlots(date, pid).filter((x) => x.reminder.id === r.id);
    if (!s.length) return 'none';
    return dayState({ taken: s.filter((x) => x.status === 'taken').length, missed: s.filter((x) => x.status === 'missed').length, skipped: s.filter((x) => x.status === 'skipped').length, total: s.length }, date === TODAY);
  };

  return (
    <Screen title="Adherence log" back subtitle={profile && profile.kind !== 'self' ? `${profile.patient.fullName}’s doses` : undefined}>
      <Segmented
        label="Range"
        value={range}
        onChange={setRange}
        options={[
          { value: 'week', label: 'This week' },
          { value: 'month', label: 'Last 4 weeks' },
        ]}
      />
      <Card className="mt-4">
        <div className="flex items-center gap-4">
          <div className="relative h-20 w-20 shrink-0" aria-hidden="true">
            <svg viewBox="0 0 36 36" className="h-20 w-20 -rotate-90">
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--pa-surface-2)" strokeWidth="4" />
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--pa-success)" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(pct / 100) * 97.4} 97.4`} />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-[18px] font-bold tabular-nums">{pct}%</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-bold">{total ? `${taken} of ${total} doses taken` : 'No doses yet'}</p>
            <p className="mt-0.5 text-[14px] leading-snug text-[var(--pa-text-2)]">{pct >= 90 ? 'Steady work. Keep going.' : pct >= 70 ? 'Most doses taken. Reminders can help with the rest.' : 'Some doses were missed. Reminders can help.'}</p>
            <p className="mt-1 text-[13px] text-[var(--pa-text-3)]">
              {missed} missed · {skipped} skipped
            </p>
          </div>
        </div>
      </Card>

      {range === 'week' ? (
        <>
          <SectionHeader title="By medicine" />
          <Card padded={false} className="overflow-x-auto">
            <table className="w-full text-left">
              <caption className="sr-only">Doses by medicine for the last 7 days</caption>
              <thead>
                <tr>
                  <th scope="col" className="px-4 pb-2 pt-3 text-[12px] font-bold text-[var(--pa-text-3)]">
                    Medicine
                  </th>
                  {weekDates.map((d) => (
                    <th key={d} scope="col" className="pb-2 pt-3 text-center text-[12px] font-bold text-[var(--pa-text-3)]">
                      {d === TODAY ? 'Tod' : dayParts(d).wd.slice(0, 2)}
                    </th>
                  ))}
                  <th aria-hidden="true" className="w-3" />
                </tr>
              </thead>
              <tbody>
                {reminders.map((r) => (
                  <tr key={r.id} className="border-t border-[var(--pa-border)]">
                    <th scope="row" className="max-w-[96px] px-4 py-3 text-[14px] font-semibold leading-tight">
                      {r.name}
                    </th>
                    {weekDates.map((d) => {
                      const st = perMed(r, d);
                      return (
                        <td key={d} className="py-3 text-center" aria-label={`${dayLabel(d)}: ${DOT_TEXT[st]}`}>
                          <span className="inline-flex">
                            <DayDot state={st} size={24} />
                          </span>
                        </td>
                      );
                    })}
                    <td aria-hidden="true" />
                  </tr>
                ))}
              </tbody>
            </table>
            {reminders.length === 0 && <p className="px-4 pb-4 text-[14px] text-[var(--pa-text-2)]">No reminders set.</p>}
          </Card>
        </>
      ) : (
        <>
          <SectionHeader title="Calendar" />
          <Card>
            <div className="grid grid-cols-7 gap-y-3 text-center">
              {days.slice(0, 7).map((d) => (
                <span key={d.date} className="text-[12px] font-bold text-[var(--pa-text-3)]">
                  {dayParts(d.date).wd.slice(0, 2)}
                </span>
              ))}
              {days.map((d) => {
                const st = dayState(d, d.date === TODAY);
                return (
                  <span key={d.date} className="flex flex-col items-center gap-1" aria-label={`${dayLabel(d.date)}: ${DOT_TEXT[st]}`}>
                    <DayDot state={st} size={28} />
                    <span className={cx('text-[12px] tabular-nums', d.date === TODAY ? 'font-bold text-[var(--pa-primary-ink)]' : 'text-[var(--pa-text-3)]')}>{dayParts(d.date).day}</span>
                  </span>
                );
              })}
            </div>
          </Card>
        </>
      )}

      <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2.5 px-1" aria-label="Legend">
        {(
          [
            ['all', 'All taken'],
            ['some-missed', 'Missed a dose'],
            ['skipped', 'Skipped'],
            ['pending', 'Still to take'],
          ] as const
        ).map(([st, label]) => (
          <span key={st} className="flex items-center gap-2 text-[13px] text-[var(--pa-text-2)]">
            <DayDot state={st} size={20} />
            {label}
          </span>
        ))}
      </div>
      <Banner tone="sky" icon={Info} className="mt-5">
        If you miss a dose, don’t take two at once. Ask your clinic what to do.
      </Banner>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Lock-screen notification previews                                   */
/* ------------------------------------------------------------------ */

export function DosePushView({ kind = 'dose' }: { kind?: 'dose' | 'caregiver' }) {
  const app = usePatientApp();
  const [h, mm] = app.now.split(':').map(Number);
  const clock = `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')}`;
  const ramesh = app.profiles.find((p) => p.kind === 'adult')?.patient.fullName ?? 'Ramesh Patel';
  return (
    <Screen bg="ocean" statusTone="light" hideOffline label="Lock screen">
      <div className="pt-6 text-center text-[var(--pa-on-ocean)]">
        <p className="text-[15px] font-semibold opacity-80">{longDate(TODAY)}</p>
        <p className="text-[76px] font-bold leading-none tracking-tight tabular-nums">{clock}</p>
      </div>
      <div className="mt-8 space-y-2.5">
        {kind === 'dose' ? (
          <>
            <PushPreview title="Time for your medicine" body="Tap to see which one. Mark it as taken when you’re done." actions={['Taken', 'Snooze 10 min', 'Skip']} />
            <PushPreview title="Reminder" body="You have a new update from your clinic." time="8:02 AM" />
          </>
        ) : (
          <>
            <PushPreview title={`${firstName(ramesh)} may have missed a dose`} body="Their 8:15 AM dose hasn’t been marked yet. Give them a call?" actions={['Call', 'Mark as taken']} />
            <PushPreview title="Family" body={`${firstName(ramesh)} took all doses yesterday.`} time="Yesterday" />
          </>
        )}
      </div>
      <div className="mt-6 rounded-[22px] bg-white/10 p-4 text-[14px] leading-relaxed text-[var(--pa-on-ocean)]">
        <p className="flex items-center gap-2 font-bold">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          Private on the lock screen
        </p>
        <p className="mt-1 opacity-85">Medicine names, doses and conditions are never shown here — only inside the app after you unlock.</p>
      </div>
      <div className="mt-6 flex justify-center">
        <Avatar name={app.me.fullName} size={36} />
      </div>
    </Screen>
  );
}
