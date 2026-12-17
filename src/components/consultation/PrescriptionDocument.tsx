'use client';

import React from 'react';
import { Activity, AlertTriangle, BadgeCheck, FileClock } from 'lucide-react';
import { ConsultationRecord, Doctor, Patient } from '@/types/clinic';
import {
  addDays,
  doseUnit,
  formatLongDate,
  frequencyMeta,
  parseDose,
} from '@/lib/formulary';
import { useClinic } from '@/context/ClinicContext';
import { parseISODate } from '@/lib/dates';

interface PrescriptionDocumentProps {
  record: ConsultationRecord;
  patient?: Patient;
  doctor?: Doctor;
  /** Element id used by the print stylesheet */
  printId?: string;
}

/**
 * Patient-facing prescription. Private remarks are intentionally excluded.
 * Rendered on screen for review and used as the print layout.
 */
export function PrescriptionDocument({ record, patient, doctor, printId }: PrescriptionDocumentProps) {
  const { settings } = useClinic();
  // Prescriptions show the date they were signed, not the date they are viewed.
  const today = record.finalizedDate ? parseISODate(record.finalizedDate) : new Date();
  const isFinal = record.status === 'finalized';
  const v = record.vitals;
  const vitalsLine = [
    v.bp && `BP ${v.bp} mmHg`,
    v.pulse && `Pulse ${v.pulse}/min`,
    v.tempC && `Temp ${v.tempC} °C`,
    v.spo2 && `SpO₂ ${v.spo2}%`,
    v.weightKg && `Wt ${v.weightKg} kg`,
  ].filter(Boolean);

  return (
    <article
      id={printId}
      aria-label={`Prescription for ${record.patientName}`}
      className="rx-document mx-auto max-w-3xl rounded-2xl border border-[var(--border-subtle)] bg-white p-6 text-slate-900 shadow-sm sm:p-8"
    >
      {/* Letterhead */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-teal-700 pb-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-white">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-lg font-bold tracking-tight">{settings.name}</p>
            <p className="text-xs text-slate-500">{settings.prescriptionHeader}</p>
            <p className="text-[11px] text-slate-500">
              {settings.address} · {settings.phone}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-base font-bold">{record.doctorName}</p>
          {doctor && (
            <>
              <p className="text-xs text-slate-600">{doctor.qualifications}</p>
              <p className="text-xs text-slate-500">
                {doctor.specialty} · {doctor.room}
              </p>
              {doctor.registrationNo && (
                <p className="text-[11px] text-slate-500">Reg. No. {doctor.registrationNo}</p>
              )}
            </>
          )}
        </div>
      </header>

      {/* Patient strip */}
      <section className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-xl bg-slate-50 px-4 py-3 text-xs sm:grid-cols-4">
        <div>
          <p className="text-slate-500">Patient</p>
          <p className="font-semibold">{record.patientName}</p>
        </div>
        <div>
          <p className="text-slate-500">Age / Sex</p>
          <p className="font-semibold">
            {patient ? `${patient.age}y / ${patient.sex}` : '—'}
          </p>
        </div>
        <div>
          <p className="text-slate-500">Patient ID · Token</p>
          <p className="font-semibold">
            {patient?.patientCode ?? '—'} · {record.tokenNo}
          </p>
        </div>
        <div>
          <p className="text-slate-500">Date</p>
          <p className="font-semibold">{formatLongDate(today)}</p>
        </div>
      </section>

      {patient && patient.allergies.length > 0 && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-rose-700">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          Known allergies: {patient.allergies.join(', ')}
        </p>
      )}

      <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
        {record.chiefComplaint && (
          <div>
            <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Complaints</p>
            <p className="mt-0.5 whitespace-pre-line">{record.chiefComplaint}</p>
          </div>
        )}
        {record.diagnoses.length > 0 && (
          <div>
            <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Diagnosis</p>
            <p className="mt-0.5 font-semibold">{record.diagnoses.join('; ')}</p>
          </div>
        )}
        {record.examinationNotes && (
          <div>
            <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Examination</p>
            <p className="mt-0.5 whitespace-pre-line">{record.examinationNotes}</p>
          </div>
        )}
        {vitalsLine.length > 0 && (
          <div>
            <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Vitals</p>
            <p className="mt-0.5">{vitalsLine.join(' · ')}</p>
          </div>
        )}
      </div>

      {/* Rx */}
      <section className="mt-6">
        <p className="font-serif text-3xl font-bold italic text-teal-700" aria-hidden="true">
          ℞
        </p>
        {record.prescription.length === 0 ? (
          <p className="mt-1 text-sm text-slate-500">No medicines prescribed for this visit.</p>
        ) : (
          <table className="mt-2 w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-300 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                <th scope="col" className="w-6 py-2 pr-2">#</th>
                <th scope="col" className="py-2 pr-3">Medicine</th>
                <th scope="col" className="py-2 pr-3">Dose &amp; frequency</th>
                <th scope="col" className="py-2 pr-3">Duration</th>
                <th scope="col" className="py-2 text-right">Qty</th>
              </tr>
            </thead>
            <tbody>
              {record.prescription.map((item, idx) => {
                const freq = frequencyMeta(item.frequency);
                const amount = parseDose(item.dose);
                return (
                  <tr key={item.id} className="border-b border-slate-200 align-top">
                    <td className="py-2.5 pr-2 font-semibold text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 pr-3">
                      <p className="font-bold">
                        {item.name} <span className="font-normal text-slate-600">{item.strength}</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.generic} · {item.form}
                      </p>
                      {item.instructions && (
                        <p className="mt-0.5 text-xs italic text-slate-700">{item.instructions}</p>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold">
                        {item.dose} {doseUnit(item.form, amount)} · {freq.pattern}
                      </p>
                      <p className="text-xs text-slate-500">
                        {freq.label} · {item.timing.toLowerCase()}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      {item.frequency === 'STAT' ? 'Single dose' : `${item.durationDays} days`}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap">{item.quantity}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {record.labOrders.length > 0 && (
        <section className="mt-5">
          <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Investigations advised</p>
          <ul className="mt-1 list-inside list-disc text-sm">
            {record.labOrders.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      )}

      {record.advice && (
        <section className="mt-5">
          <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Advice &amp; remarks</p>
          <p className="mt-1 whitespace-pre-line text-sm">{record.advice}</p>
        </section>
      )}

      <footer className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-slate-200 pt-4">
        <div className="text-sm">
          <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Follow-up</p>
          <p className="mt-0.5 font-semibold">
            {record.followUpDays
              ? `${formatLongDate(addDays(today, record.followUpDays))} (in ${record.followUpDays} days)`
              : 'As needed'}
          </p>
        </div>
        <div className="text-right">
          {isFinal ? (
            <>
              {doctor?.signatureName && (
                <p className="mb-1 font-serif text-lg italic text-slate-800">{doctor.signatureName}</p>
              )}
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                Digitally signed by {record.doctorName} at {record.finalizedAt}
                {record.version && record.version > 1 ? ` · amended (v${record.version})` : ''}
              </p>
            </>
          ) : (
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
              <FileClock className="h-4 w-4" aria-hidden="true" />
              Draft — not yet signed
            </p>
          )}
          <p className="mt-1 text-[10px] text-slate-400">{settings.prescriptionFooter}</p>
        </div>
      </footer>
    </article>
  );
}
