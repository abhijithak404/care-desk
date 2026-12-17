'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  CalendarClock,
  ChevronRight,
  ClipboardList,
  HeartPulse,
  IdCard,
  Plus,
  Stethoscope,
  Syringe,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { Card, CardHeader, EmptyState, Pill, cx } from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useClinic } from '@/context/ClinicContext';
import { formatDateMedium, formatTime12, relativeDayLabel } from '@/lib/dates';
import { Appointment, Patient } from '@/types/clinic';
import { RecordVitalsForm } from '../RecordVitalsForm';
import { VitalsSparkline } from '../VitalsSparkline';
import { VitalFlag, systolicOf, vitalFlags } from '../patientUtils';

export function OverviewTab({ patient, upcoming }: { patient: Patient; upcoming: Appointment[] }) {
  const { patients, consultations, permissions, today } = useClinic();
  const { openAppointment, openNewAppointment } = useWorkspace();
  const [recording, setRecording] = useState(false);

  const guardian = patient.guardianPatientId ? patients.find((p) => p.id === patient.guardianPatientId) : undefined;
  const dependents = patients.filter((p) => p.guardianPatientId === patient.id);

  const lastConsult = useMemo(
    () =>
      consultations
        .filter((c) => c.patientId === patient.id && c.status === 'finalized')
        .sort((a, b) => (b.finalizedDate ?? b.updatedAt).localeCompare(a.finalizedDate ?? a.updatedAt))[0],
    [consultations, patient.id]
  );

  const history = patient.vitalsHistory ?? [];
  const v = patient.vitals;
  const flags = v ? vitalFlags(v) : null;

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
      <div className="space-y-4 xl:col-span-2">
        {/* Vitals */}
        <Card>
          <CardHeader
            icon={HeartPulse}
            title="Vitals"
            description={v ? `Last recorded ${history.length ? formatDateMedium(history[history.length - 1].date) : ''} at ${formatTime12(v.recordedAt)}` : 'No vitals on file yet'}
            actions={
              permissions.canRecordVitals && !recording && patient.isActive ? (
                <button type="button" className="btn-secondary h-9 px-3 text-xs" onClick={() => setRecording(true)}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Record vitals
                </button>
              ) : undefined
            }
          />
          {recording && (
            <div className="mb-4">
              <RecordVitalsForm patient={patient} onDone={() => setRecording(false)} />
            </div>
          )}
          {v && flags ? (
            <>
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                <VitalTile label="BP" value={v.bp} unit="mmHg" flag={flags.bp} />
                <VitalTile label="Pulse" value={String(v.pulse)} unit="/min" flag={flags.pulse} />
                <VitalTile label="Temp" value={v.tempC.toFixed(1)} unit="°C" flag={flags.tempC} />
                <VitalTile label="SpO₂" value={String(v.spo2)} unit="%" flag={flags.spo2} />
                <VitalTile label="Weight" value={String(v.weightKg)} unit="kg" flag={null} />
              </dl>
              {history.length > 1 && (
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <VitalsSparkline label="BP systolic" unit="mmHg" points={history.map((h) => ({ date: h.date, value: systolicOf(h.bp) }))} />
                  <VitalsSparkline label="Pulse" unit="/min" points={history.map((h) => ({ date: h.date, value: h.pulse }))} />
                  <VitalsSparkline label="Weight" unit="kg" digits={1} points={history.map((h) => ({ date: h.date, value: h.weightKg }))} />
                </div>
              )}
            </>
          ) : (
            !recording && <EmptyState compact icon={Activity} title="No vitals recorded" description="Vitals taken before a consultation show up here with trends." />
          )}
        </Card>

        {/* Clinical background */}
        <Card>
          <CardHeader icon={ClipboardList} title="Medical background" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ChipBlock title="Allergies" items={patient.allergies} tone="rose" empty="No known allergies" />
            <ChipBlock title="Chronic conditions" items={patient.chronicConditions} tone="violet" empty="None recorded" />
            <TextBlock title="Family history" text={patient.familyHistory} />
            <TextBlock title="Surgical history" text={patient.surgicalHistory} />
          </div>
          <div className="mt-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              <Syringe className="h-3.5 w-3.5" aria-hidden="true" /> Immunizations
            </p>
            {patient.immunizations?.length ? (
              <ul className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)]">
                {[...patient.immunizations]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((im) => (
                    <li key={`${im.name}-${im.date}`} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                      <span className="font-medium">{im.name}</span>
                      <span className="text-xs text-[var(--text-secondary)] tabular-nums">{formatDateMedium(im.date)}</span>
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">No immunizations recorded.</p>
            )}
          </div>
        </Card>

        {permissions.canViewClinicalNotes && lastConsult && (
          <Card>
            <CardHeader
              icon={Stethoscope}
              title="Last visit summary"
              description={`${lastConsult.doctorName} · ${formatDateMedium(lastConsult.finalizedDate ?? lastConsult.updatedAt.slice(0, 10))}`}
            />
            <dl className="space-y-2 text-sm">
              {lastConsult.chiefComplaint && (
                <div>
                  <dt className="text-xs text-[var(--text-muted)]">Complaint</dt>
                  <dd>{lastConsult.chiefComplaint}</dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-[var(--text-muted)]">Diagnosis</dt>
                <dd className="mt-1 flex flex-wrap gap-1">
                  {lastConsult.diagnoses.length ? lastConsult.diagnoses.map((d) => <Pill key={d}>{d}</Pill>) : '—'}
                </dd>
              </div>
              {lastConsult.prescription.length > 0 && (
                <div>
                  <dt className="text-xs text-[var(--text-muted)]">Medicines</dt>
                  <dd>{lastConsult.prescription.map((p) => `${p.name} ${p.strength}`).join(', ')}</dd>
                </div>
              )}
            </dl>
          </Card>
        )}
      </div>

      <div className="space-y-4">
        {/* Upcoming */}
        <Card>
          <CardHeader
            icon={CalendarClock}
            title="Upcoming appointments"
            actions={
              permissions.canCreateAppointments && patient.isActive ? (
                <button type="button" className="chip gap-1" onClick={() => openNewAppointment({ patientId: patient.id })}>
                  <Plus className="h-3 w-3" aria-hidden="true" /> Book
                </button>
              ) : undefined
            }
          />
          {upcoming.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">Nothing booked.</p>
          ) : (
            <ul className="space-y-1.5">
              {upcoming.slice(0, 5).map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => openAppointment(a.id)}
                    className="flex w-full items-center gap-3 rounded-2xl border border-[var(--border-subtle)] p-3 text-left transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-muted)]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">
                        {relativeDayLabel(a.date, today)} · {formatTime12(a.startTime)}
                      </span>
                      <span className="block truncate text-xs text-[var(--text-secondary)]">
                        {a.type} with {a.doctorName}
                      </span>
                    </span>
                    <StatusBadge status={a.status} compact />
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Demographics */}
        <Card>
          <CardHeader icon={IdCard} title="Details & contact" />
          <dl className="space-y-3 text-sm">
            <Detail label="Date of birth" value={patient.dob ? `${formatDateMedium(patient.dob)} (${patient.age}y)` : `Unknown (age ${patient.age})`} />
            <Detail label="Sex" value={patient.sex} />
            <Detail label="Phone" value={<a className="hover:underline" href={`tel:${patient.phone.replace(/[^\d+]/g, '')}`}>{patient.phone}</a>} />
            <Detail label="Email" value={patient.email ? <a className="break-all hover:underline" href={`mailto:${patient.email}`}>{patient.email}</a> : undefined} />
            <Detail label="Address" value={patient.address} />
            <Detail label="Preferred language" value={patient.preferredLanguage} />
            <Detail label="ABHA number" value={patient.idNumber} />
            <Detail
              label="Emergency contact"
              value={
                patient.emergencyContactName || patient.emergencyContactPhone
                  ? [patient.emergencyContactName, patient.emergencyContactPhone].filter(Boolean).join(' · ')
                  : undefined
              }
            />
            <Detail
              label="Guardian"
              value={
                guardian ? (
                  <Link href={`/patients/${guardian.id}`} className="font-semibold text-[var(--brand-primary)] hover:underline">
                    {guardian.fullName} · {guardian.patientCode}
                  </Link>
                ) : undefined
              }
            />
            {dependents.length > 0 && (
              <Detail
                label="Dependents"
                value={
                  <span className="flex flex-wrap gap-x-2">
                    {dependents.map((d) => (
                      <Link key={d.id} href={`/patients/${d.id}`} className="font-semibold text-[var(--brand-primary)] hover:underline">
                        {d.fullName}
                      </Link>
                    ))}
                  </span>
                }
              />
            )}
            <Detail label="Registered" value={patient.registeredAt ? formatDateMedium(patient.registeredAt) : undefined} />
          </dl>
        </Card>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
      <dt className="shrink-0 text-xs text-[var(--text-muted)] sm:text-sm">{label}</dt>
      <dd className={cx('min-w-0 sm:text-right', value ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]')}>{value ?? 'Not recorded'}</dd>
    </div>
  );
}

function VitalTile({ label, value, unit, flag }: { label: string; value: string; unit: string; flag: VitalFlag }) {
  return (
    <div
      className={cx(
        'rounded-2xl border p-3',
        flag
          ? 'border-amber-200 bg-amber-50 dark:border-amber-800/60 dark:bg-amber-950/40'
          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
      )}
    >
      <dt className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
        {label}
        {flag && (
          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
            {flag === 'high' ? <TrendingUp className="h-3 w-3" aria-hidden="true" /> : <TrendingDown className="h-3 w-3" aria-hidden="true" />}
            {flag === 'high' ? 'High' : 'Low'}
          </span>
        )}
      </dt>
      <dd className="mt-1 text-lg font-bold tracking-tight tabular-nums">
        {value}
        <span className="ml-1 text-xs font-medium text-[var(--text-muted)]">{unit}</span>
      </dd>
    </div>
  );
}

function ChipBlock({ title, items, tone, empty }: { title: string; items: string[]; tone: 'rose' | 'violet'; empty: string }) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">{title}</p>
      {items.length ? (
        <div className="flex flex-wrap gap-1.5">
          {items.map((i) => (
            <Pill key={i} tone={tone}>
              {i}
            </Pill>
          ))}
        </div>
      ) : (
        <p className="text-sm text-[var(--text-muted)]">{empty}</p>
      )}
    </div>
  );
}

function TextBlock({ title, text }: { title: string; text?: string }) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">{title}</p>
      <p className={cx('text-sm whitespace-pre-line', text ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]')}>{text || 'Not recorded'}</p>
    </div>
  );
}
