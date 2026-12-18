'use client';

/** D1 · Visit summaries & medicines — live routes and gallery frames. */

import React from 'react';
import type { RouteMap, ScreenSpec } from '../core/registry';
import { usePatientApp } from '../core/PatientAppContext';
import { useParams } from '../core/router';
import { useSamples } from '../core/fixtures';
import { MedicineView, PrescriptionDetailView, PrescriptionsView, RefillView, VisitsListView, VisitSummaryView } from './visits-views';
import { AdherenceView, DosePushView, MedicinesView, ReminderEditView, SetRemindersView } from './visits-meds';

/* ---------------- live routes ---------------- */

function VisitRoute() {
  const { id } = useParams();
  const app = usePatientApp();
  const v = app.visitByAppointment(id ?? '');
  const locked = v ? !app.recordSharingAllowed(v.consultation.patientId) : false;
  return <VisitSummaryView visit={v} locked={locked} />;
}
function PrescriptionRoute() {
  const { id } = useParams();
  const app = usePatientApp();
  return <PrescriptionDetailView rx={app.prescriptionById(id ?? '')} />;
}
function MedicineRoute() {
  const { rx: rxId, item: itemId } = useParams();
  const app = usePatientApp();
  const rx = app.prescriptionById(rxId ?? '');
  return <MedicineView rx={rx} item={rx?.items.find((i) => i.id === itemId)} />;
}
function SetRemindersRoute() {
  const { id } = useParams();
  const app = usePatientApp();
  return <SetRemindersView rx={app.prescriptionById(id ?? '')} />;
}
function ReminderEditRoute() {
  const { id } = useParams();
  const app = usePatientApp();
  return <ReminderEditView reminder={app.reminders.find((r) => r.id === id)} />;
}
function MedicinesRoute() {
  const { patient } = useParams();
  return <MedicinesView patientId={patient} />;
}
function AdherenceRoute() {
  const { patient } = useParams();
  return <AdherenceView patientId={patient} />;
}
function RefillRoute() {
  const { id } = useParams();
  const app = usePatientApp();
  return <RefillView rx={app.prescriptionById(id ?? '')} />;
}

export const visitsRoutes: RouteMap = {
  visits: () => <VisitsListView />,
  visit: VisitRoute,
  prescriptions: () => <PrescriptionsView />,
  prescription: PrescriptionRoute,
  medicine: MedicineRoute,
  'set-reminders': SetRemindersRoute,
  'reminder-edit': ReminderEditRoute,
  medicines: MedicinesRoute,
  adherence: AdherenceRoute,
  refill: RefillRoute,
};

/* ---------------- gallery samples ---------------- */

/** The richest sample: Ramesh's diabetes & BP visit (two daily medicines, tests, follow-up). */
function useRx() {
  const s = useSamples();
  return s.prescription();
}

function SampleVisit({ locked }: { locked?: boolean }) {
  const s = useSamples();
  const app = usePatientApp();
  const v = app.visitsFor('pat-fam-2')[0] ?? s.visit() ?? undefined;
  return <VisitSummaryView visit={v} locked={locked} />;
}
function SampleRx({ noReminders }: { noReminders?: boolean }) {
  const rx = useRx();
  return <PrescriptionDetailView rx={rx ?? undefined} reminders={noReminders ? [] : undefined} />;
}
function SampleMedicine() {
  const rx = useRx();
  return <MedicineView rx={rx ?? undefined} item={rx?.items[0]} />;
}
function SampleSetReminders({ editing }: { editing?: boolean }) {
  const rx = useRx();
  return <SetRemindersView rx={rx ?? undefined} editing={editing ? rx?.items[0]?.id : undefined} />;
}
function SampleSetRemindersSelf() {
  const app = usePatientApp();
  const own = app.visitsFor(app.me.id).find((v) => v.consultation.prescription.some((i) => i.frequency !== 'SOS'));
  const rx = own ? app.prescriptionById(own.id) : rxFallback(app);
  return <SetRemindersView rx={rx ?? undefined} />;
}
function rxFallback(app: ReturnType<typeof usePatientApp>) {
  const v = app.visitsFor('pat-fam-2')[0];
  return v ? app.prescriptionById(v.id) : undefined;
}
function SampleReminderEdit({ stop }: { stop?: boolean }) {
  const app = usePatientApp();
  const r = app.reminders.find((x) => x.patientId === 'pat-fam-2') ?? app.reminders[0];
  return <ReminderEditView reminder={r} confirmStop={stop} />;
}
function SampleRefill({ sent }: { sent?: boolean }) {
  const rx = useRx();
  return <RefillView rx={rx ?? undefined} sent={sent} />;
}

export const visitsScreens: ScreenSpec[] = [
  { id: 'visits-list', module: 'visits', name: 'Visit summaries', note: 'Timeline of visits grouped by month, with search and a doctor filter.', route: 'visits', render: () => <VisitsListView /> },
  { id: 'visits-list-empty', module: 'visits', name: 'Visit summaries · empty', note: 'Before the first visit: explains what will appear and offers booking.', route: 'visits', render: () => <VisitsListView state="empty" /> },
  { id: 'visits-list-loading', module: 'visits', name: 'Visit summaries · loading', note: 'Skeleton cards while summaries load.', route: 'visits', render: () => <VisitsListView state="loading" /> },
  { id: 'visits-list-locked', module: 'visits', name: 'Visit summaries · sharing off', note: 'Record-sharing consent withdrawn: summaries are locked, with a way to review consent.', route: 'visits', render: () => <VisitsListView state="locked" /> },
  {
    id: 'visits-summary', module: 'visits', name: 'Visit summary', hero: true, note: 'Plain-language diagnosis, advice, medicines, tests and follow-up. Private doctor remarks never appear.',
    route: 'visit', routeParams: { id: 'apt-fam-1' }, render: () => <SampleVisit />,
  },
  { id: 'visits-summary-locked', module: 'visits', name: 'Visit summary · locked', note: 'Shown when record sharing is turned off for this person.', route: 'visit', routeParams: { id: 'apt-fam-1' }, render: () => <SampleVisit locked /> },
  { id: 'visits-rx-active', module: 'visits', name: 'Prescriptions · active', note: 'Active courses with days left and a download button.', route: 'prescriptions', render: () => <PrescriptionsView /> },
  { id: 'visits-rx-past', module: 'visits', name: 'Prescriptions · past', note: 'Finished courses kept for reference.', route: 'prescriptions', render: () => <PrescriptionsView tab="past" /> },
  { id: 'visits-rx-empty', module: 'visits', name: 'Prescriptions · empty', note: 'Nothing prescribed yet.', route: 'prescriptions', render: () => <PrescriptionsView state="empty" /> },
  {
    id: 'visits-rx-detail', module: 'visits', name: 'Prescription detail', hero: true, note: 'Letterhead-style prescription with plain instructions, reminders, refill and “ask about this medicine”.',
    route: 'prescription', routeParams: { id: 'cons-apt-fam-1' }, render: () => <SampleRx />,
  },
  { id: 'visits-rx-detail-new', module: 'visits', name: 'Prescription · reminders not set', note: 'A new prescription offers one-tap reminder setup as the main action.', route: 'prescription', routeParams: { id: 'cons-apt-fam-1' }, render: () => <SampleRx noReminders /> },
  { id: 'visits-medicine', module: 'visits', name: 'Medicine detail', note: 'One plain sentence on how to take it, the details, days left and safety copy. Never advises changing a dose.', route: 'medicine', routeParams: { rx: 'cons-apt-fam-1', item: 'rx-fam-1-1' }, render: () => <SampleMedicine /> },
  { id: 'visits-set-reminders', module: 'visits', name: 'Set reminders', note: 'Times suggested from meal times; tap a time to edit, one tap to accept.', route: 'set-reminders', routeParams: { id: 'cons-apt-fam-1' }, render: () => <SampleSetRemindersSelf /> },
  { id: 'visits-set-reminders-caregiver', module: 'visits', name: 'Set reminders · for a parent', note: 'Setting reminders for a dependent adds a missed-dose alert opt-in for the caregiver.', route: 'set-reminders', routeParams: { id: 'cons-apt-fam-1' }, render: () => <SampleSetReminders /> },
  { id: 'visits-set-reminders-time', module: 'visits', name: 'Set reminders · edit times', note: 'Bottom sheet to change or add reminder times.', route: 'set-reminders', routeParams: { id: 'cons-apt-fam-1' }, render: () => <SampleSetReminders editing /> },
  { id: 'visits-reminder-edit', module: 'visits', name: 'Reminder editor', note: 'Change times, pause, caregiver alerts; the course end date stays fixed.', route: 'reminder-edit', routeParams: { id: 'rem-rx-fam-1-1' }, render: () => <SampleReminderEdit /> },
  { id: 'visits-reminder-stop', module: 'visits', name: 'Reminder · stop confirm', note: 'Stopping reminders states that the prescription itself doesn’t change.', route: 'reminder-edit', routeParams: { id: 'rem-rx-fam-1-1' }, render: () => <SampleReminderEdit stop /> },
  { id: 'visits-medicines', module: 'visits', name: 'Today’s medicines', note: 'Week dots, the next dose with Taken / Snooze, and today’s doses by time of day.', route: 'medicines', render: () => <MedicinesView patientId="pat-fam-2" /> },
  { id: 'visits-medicines-dose', module: 'visits', name: 'Medicines · dose actions', note: 'Tap a dose: Taken, Snooze 10 minutes or Skip.', route: 'medicines', render: () => <MedicinesView patientId="pat-fam-2" sheet="dose" /> },
  { id: 'visits-medicines-course-end', module: 'visits', name: 'Course end notice', note: 'When a course ends, reminders stop and a follow-up is offered.', route: 'medicines', render: () => <MedicinesView patientId="pat-fam-2" sheet="course-end" /> },
  { id: 'visits-medicines-empty', module: 'visits', name: 'Medicines · empty', note: 'No reminders yet.', route: 'medicines', render: () => <MedicinesView state="empty" /> },
  { id: 'visits-adherence', module: 'visits', name: 'Adherence log · week', note: 'Calendar dots per medicine: taken, missed, skipped — colour plus icon plus text.', route: 'adherence', render: () => <AdherenceView patientId="pat-fam-2" /> },
  { id: 'visits-adherence-month', module: 'visits', name: 'Adherence log · 4 weeks', note: 'Month view of daily dose completion.', route: 'adherence', render: () => <AdherenceView patientId="pat-fam-2" range="month" /> },
  { id: 'visits-refill', module: 'visits', name: 'Refill request', note: 'Pick medicines and add a note; goes to the clinic inbox on the web.', route: 'refill', routeParams: { id: 'cons-apt-fam-1' }, render: () => <SampleRefill /> },
  { id: 'visits-refill-sent', module: 'visits', name: 'Refill · sent', note: 'Confirms the clinic can see the request now.', route: 'refill', routeParams: { id: 'cons-apt-fam-1' }, render: () => <SampleRefill sent /> },
  { id: 'visits-push-dose', module: 'visits', name: 'Dose reminder · lock screen', note: 'Notification actions Taken / Snooze 10 min / Skip; no medicine names on the lock screen.', route: 'medicines', render: () => <DosePushView /> },
  { id: 'visits-push-caregiver', module: 'visits', name: 'Missed dose · caregiver alert', note: 'Opt-in alert to the caregiver when a dependent misses a dose.', route: 'medicines', render: () => <DosePushView kind="caregiver" /> },
];
