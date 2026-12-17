/**
 * Pure helpers for the live queue board and lobby display: turning the
 * clinic's appointments + queue entries into board columns, wait maths and
 * privacy masking. No React here.
 */
import { Appointment, ClinicSettings, Doctor, QueueEntry } from '@/types/clinic';
import { timeToMinutes } from '@/lib/dates';

export type ColumnId = 'expected' | 'waiting' | 'consult' | 'done';

export const COLUMN_ORDER: ColumnId[] = ['expected', 'waiting', 'consult', 'done'];

export const COLUMN_LABEL: Record<ColumnId, string> = {
  expected: 'Expected',
  waiting: 'Waiting',
  consult: 'In consultation',
  done: 'Done',
};

/** The only moves the board accepts (drag and drop or buttons). */
export const NEXT_COLUMN: Partial<Record<ColumnId, ColumnId>> = {
  expected: 'waiting',
  waiting: 'consult',
  consult: 'done',
};

export type PriorityTag = NonNullable<QueueEntry['priorityTag']>;
export const PRIORITY_TAGS: PriorityTag[] = ['Elderly', 'Urgent', 'Child', 'Pregnant'];

export interface BoardItem {
  /** Stable key: the appointment id. */
  key: string;
  column: ColumnId;
  appointment?: Appointment;
  entry?: QueueEntry;
  tokenNo: string;
  patientId: string;
  patientName: string;
  patientAge: number;
  doctorId: string;
  doctorName: string;
  room: string;
  reason: string;
  appointmentTime: string;
  /** HH:mm, only when the patient has actually arrived. */
  arrivedAt?: string;
  priority: QueueEntry['priority'];
  priorityTag?: QueueEntry['priorityTag'];
  source: QueueEntry['source'];
  arrivedLate?: boolean;
}

export interface BoardColumns {
  expected: BoardItem[];
  waiting: BoardItem[];
  consult: BoardItem[];
  done: BoardItem[];
}

const HHMM = /^\d{1,2}:\d{2}$/;

export function validTime(t?: string): string | undefined {
  return t && HHMM.test(t) ? t : undefined;
}

function fromEntry(entry: QueueEntry, column: ColumnId, apt?: Appointment): BoardItem {
  return {
    key: entry.appointmentId,
    column,
    appointment: apt,
    entry,
    tokenNo: entry.tokenNo,
    patientId: entry.patientId,
    patientName: entry.patientName,
    patientAge: entry.patientAge,
    doctorId: entry.doctorId,
    doctorName: entry.doctorName,
    room: entry.room,
    reason: entry.reason,
    appointmentTime: entry.appointmentTime,
    arrivedAt: validTime(entry.arrivedAt) ?? validTime(apt?.arrivedAt),
    priority: entry.priority,
    priorityTag: entry.priorityTag,
    source: entry.source,
    arrivedLate: entry.arrivedLate ?? apt?.arrivedLate,
  };
}

function fromAppointment(apt: Appointment, column: ColumnId, rooms: Map<string, string>, entry?: QueueEntry): BoardItem {
  return {
    key: apt.id,
    column,
    appointment: apt,
    entry,
    tokenNo: apt.tokenNo,
    patientId: apt.patientId,
    patientName: apt.patientName,
    patientAge: apt.patientAge,
    doctorId: apt.doctorId,
    doctorName: apt.doctorName,
    room: entry?.room ?? rooms.get(apt.doctorId) ?? '—',
    reason: apt.reason,
    appointmentTime: apt.startTime,
    arrivedAt: validTime(entry?.arrivedAt) ?? validTime(apt.arrivedAt),
    priority: entry?.priority ?? apt.priority,
    priorityTag: entry?.priorityTag,
    source: apt.source,
    arrivedLate: entry?.arrivedLate ?? apt.arrivedLate,
  };
}

/**
 * Builds the four board columns. Waiting keeps the queue array order (that IS
 * the queue order); appointments that somehow lack a queue entry are appended.
 */
export function buildColumns(
  todayAppointments: Appointment[],
  queue: QueueEntry[],
  doctors: Doctor[]
): BoardColumns {
  const rooms = new Map(doctors.map((d) => [d.id, d.room]));
  const aptById = new Map(todayAppointments.map((a) => [a.id, a]));
  const entryByApt = new Map(queue.map((q) => [q.appointmentId, q]));

  const waiting: BoardItem[] = [];
  const consult: BoardItem[] = [];
  const seen = new Set<string>();

  for (const entry of queue) {
    const apt = aptById.get(entry.appointmentId);
    // Appointment state wins if the two ever disagree (e.g. cancelled after check-in).
    if (apt && !['waiting', 'checked_in', 'in_consultation'].includes(apt.status)) continue;
    if (entry.state === 'waiting') {
      waiting.push(fromEntry(entry, 'waiting', apt));
      seen.add(entry.appointmentId);
    } else if (entry.state === 'in_consultation') {
      consult.push(fromEntry(entry, 'consult', apt));
      seen.add(entry.appointmentId);
    }
  }

  const expected: BoardItem[] = [];
  const done: BoardItem[] = [];
  for (const apt of todayAppointments) {
    if (seen.has(apt.id)) continue;
    const entry = entryByApt.get(apt.id);
    if (apt.status === 'scheduled' || apt.status === 'confirmed') {
      expected.push(fromAppointment(apt, 'expected', rooms, entry));
    } else if (apt.status === 'waiting' || apt.status === 'checked_in') {
      waiting.push(fromAppointment(apt, 'waiting', rooms, entry));
    } else if (apt.status === 'in_consultation') {
      consult.push(fromAppointment(apt, 'consult', rooms, entry));
    } else if (apt.status === 'completed') {
      done.push(fromAppointment(apt, 'done', rooms, entry));
    }
  }

  expected.sort((a, b) => timeToMinutes(a.appointmentTime) - timeToMinutes(b.appointmentTime));
  // Most recently finished first.
  done.sort(
    (a, b) =>
      (b.appointment?.consultStartedAt ?? 0) - (a.appointment?.consultStartedAt ?? 0) ||
      timeToMinutes(b.appointmentTime) - timeToMinutes(a.appointmentTime)
  );

  return { expected, waiting, consult, done };
}

export function filterColumns(cols: BoardColumns, doctorId: string | null): BoardColumns {
  if (!doctorId) return cols;
  const f = (items: BoardItem[]) => items.filter((i) => i.doctorId === doctorId);
  return { expected: f(cols.expected), waiting: f(cols.waiting), consult: f(cols.consult), done: f(cols.done) };
}

/* ------------------------------------------------------------------ */
/* Time maths                                                          */
/* ------------------------------------------------------------------ */

export function minutesOfDay(now: number): number {
  const d = new Date(now);
  return d.getHours() * 60 + d.getMinutes();
}

/** Minutes since the patient arrived (null if they haven't). */
export function waitedSince(arrivedAt: string | undefined, now: number): number | null {
  const t = validTime(arrivedAt);
  if (!t) return null;
  return Math.max(0, minutesOfDay(now) - timeToMinutes(t));
}

export type WaitTone = 'neutral' | 'amber' | 'red';

export function waitTone(minutes: number | null, settings: Pick<ClinicSettings, 'waitAmberMin' | 'waitRedMin'>): WaitTone {
  if (minutes === null) return 'neutral';
  if (minutes >= settings.waitRedMin) return 'red';
  if (minutes >= settings.waitAmberMin) return 'amber';
  return 'neutral';
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Minutes past start after which a no-show may be recorded (negative = not yet). */
export function noShowAvailableIn(startTime: string, graceMin: number, now: number): number {
  return timeToMinutes(startTime) + graceMin - minutesOfDay(now);
}

/**
 * Estimated wait for a waiting patient: patients ahead of them for the same
 * doctor (plus anyone in the room) × the doctor's average consult time, plus
 * any announced delay (business rule 7).
 */
export function estimateWait(item: BoardItem, waiting: BoardItem[], consult: BoardItem[], doctor?: Doctor): number {
  const avg = doctor?.avgConsultMinutes ?? 15;
  const sameDoc = waiting.filter((w) => w.doctorId === item.doctorId);
  const ahead = sameDoc.findIndex((w) => w.key === item.key);
  const inRoom = consult.some((c) => c.doctorId === item.doctorId) ? 1 : 0;
  return Math.max(0, ahead) * avg + (inRoom ? Math.round(avg / 2) : 0) + (doctor?.delayMinutes ?? 0);
}

/* ------------------------------------------------------------------ */
/* Privacy                                                             */
/* ------------------------------------------------------------------ */

/** "Aarav Patel" → "Aarav P." — first name and last initial only. */
export function maskName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}
