'use client';

/**
 * Sample data for gallery frames. Prefers the live demo data (so frames
 * match the prototype) and falls back to synthesized records when the live
 * clinic has nothing in that state right now (e.g. no queue entry).
 * Never used to write anything.
 */

import { useMemo } from 'react';
import { useClinic } from '@/context/ClinicContext';
import type { Appointment, ClinicReport, Conversation, Doctor, QueueEntry } from '@/types/clinic';
import { TODAY } from '@/lib/seed';
import { addDaysISO, minutesToTime, timeToMinutes } from '@/lib/dates';
import { usePatientApp, type Prescription, type QueueInfo, type Visit } from './PatientAppContext';

export type QueueVariant = 'waiting' | 'delayed' | 'next' | 'called' | 'in_consultation' | 'away';

export function useSamples() {
  const app = usePatientApp();
  const { appointments, reports, conversations, allDoctors } = useClinic();
  return useMemo(() => {
    const me = app.me;
    const doctor = (id = 'doc-1'): Doctor => allDoctors.find((d) => d.id === id) ?? allDoctors[0];
    const base = (over: Partial<Appointment>): Appointment => {
      const d = doctor(over.doctorId ?? 'doc-1');
      return {
        id: 'sample-apt',
        date: addDaysISO(TODAY, 1),
        patientId: me.id,
        patientName: me.fullName,
        patientAge: me.age,
        patientPhone: me.phone,
        doctorId: d.id,
        doctorName: d.name,
        type: 'Consultation',
        startTime: '10:30',
        durationMin: 20,
        status: 'confirmed',
        source: 'app',
        reason: 'Dry cough for two weeks',
        tokenNo: 'CD-118',
        priority: 'normal',
        events: [{ at: `${addDaysISO(TODAY, -1)} 20:14`, label: 'Booked via patient app', actor: me.fullName }],
        ...over,
      };
    };
    const mine = appointments.filter((a) => a.patientId === me.id);
    const upcoming = (): Appointment => mine.find((a) => a.date > TODAY && ['confirmed', 'scheduled'].includes(a.status)) ?? base({});
    const today = (inMinutes = 40): Appointment => {
      const t = minutesToTime(Math.min(timeToMinutes(app.now) + inMinutes, 19 * 60));
      return base({ id: 'sample-today', date: TODAY, startTime: t.slice(0, 3) + (Number(t.slice(3)) < 30 ? '00' : '30') });
    };
    const past = (): Appointment => [...mine].reverse().find((a) => a.status === 'completed' && a.date < TODAY) ?? base({ id: 'sample-past', date: addDaysISO(TODAY, -27), status: 'completed', reason: 'Inhaler review' });
    const cancelledByClinic = (): Appointment =>
      base({ id: 'sample-cancelled', status: 'cancelled', cancelledReason: 'Doctor unavailable', date: addDaysISO(TODAY, 2), startTime: '11:00', events: [{ at: `${TODAY} 08:10`, label: 'Cancelled by clinic — Doctor unavailable', actor: 'Kavya Hegde' }] });
    const queue = (variant: QueueVariant = 'waiting'): QueueInfo => {
      const apt = base({ id: 'sample-queue', date: TODAY, startTime: '10:30', status: variant === 'in_consultation' ? 'in_consultation' : 'waiting', arrivedAt: '10:12' });
      const d = doctor(apt.doctorId);
      const entry: QueueEntry = {
        id: 'sample-q', appointmentId: apt.id, tokenNo: apt.tokenNo, patientId: me.id, patientName: me.fullName, patientAge: me.age, doctorId: d.id, doctorName: d.name,
        room: d.room, reason: apt.reason, appointmentTime: apt.startTime, arrivedAt: '10:12', waitMinutes: 6, priority: 'normal', source: 'app',
        state: variant === 'in_consultation' ? 'in_consultation' : 'waiting', calledAt: variant === 'called' ? '10:34' : undefined, away: variant === 'away', checkInMethod: 'button',
      };
      const ahead = variant === 'next' || variant === 'called' ? 0 : variant === 'delayed' ? 3 : 2;
      const delayMin = variant === 'delayed' ? 15 : 0;
      return {
        entry, appointment: apt, doctor: d, ahead, delayMin, delayReason: variant === 'delayed' ? 'An earlier consultation is taking longer' : undefined,
        estimateMin: variant === 'in_consultation' || variant === 'called' ? 0 : ahead * d.avgConsultMinutes + 6 + delayMin,
        state: variant === 'called' ? 'called' : variant === 'in_consultation' ? 'in_consultation' : 'waiting', room: d.room, away: variant === 'away',
      };
    };
    const visit = (): Visit | null => app.visitsFor(me.id)[0] ?? app.visitsFor('pat-fam-2')[0] ?? null;
    const prescription = (): Prescription | null => {
      const v = app.visitsFor('pat-fam-2')[0] ?? visit();
      return v ? app.prescriptionById(v.id) ?? null : null;
    };
    const report = (): ClinicReport =>
      reports.find((r) => r.patientId === me.id && r.visibleToPatient) ?? {
        id: 'sample-rpt', patientId: me.id, patientName: me.fullName, title: 'Complete blood count', type: 'Lab', reportDate: TODAY, fileName: 'cbc.pdf', fileType: 'pdf', sizeKb: 236,
        uploadedBy: 'Nisha Thomas, RN', uploadedAt: TODAY, orderedBy: 'Dr. Ananya Rao', visibleToPatient: true, status: 'shared', notes: 'All values within the normal range.',
      };
    const conversation = (): Conversation | null => {
      const c = conversations.find((x) => x.patientId === me.id);
      return c ? { ...c, messages: c.messages.filter((m) => !m.internal) } : null;
    };
    return { me, doctor, upcoming, today, past, cancelledByClinic, queue, visit, prescription, report, conversation };
  }, [allDoctors, app, appointments, conversations, reports]);
}
