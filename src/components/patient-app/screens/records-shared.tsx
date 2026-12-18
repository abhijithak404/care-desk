'use client';

/** Records index: one list of everything in the vault for a person, for home, search and sharing. */

import { useMemo } from 'react';
import { ClipboardList, FileImage, FileText, FlaskConical, HeartPulse, ScanLine, Pill as PillIcon, type LucideIcon } from 'lucide-react';
import type { ClinicReport } from '@/types/clinic';
import { useClinic } from '@/context/ClinicContext';
import { usePatientApp, type ShareItem } from '../core/PatientAppContext';
import type { Tint } from '../core/ui';
import { plainDiagnosis } from './visits-shared';

export interface RecordEntry {
  kind: ShareItem['kind'];
  id: string;
  title: string;
  subtitle: string;
  date: string;
  icon: LucideIcon;
  tint: Tint;
  route: { name: string; params: Record<string, string> };
  /** Extra words for search (doctor, medicines, diagnoses). */
  keywords: string;
  isNew?: boolean;
  source: 'clinic' | 'you';
}

export const REPORT_ICON: Record<ClinicReport['type'], LucideIcon> = {
  Lab: FlaskConical,
  Imaging: ScanLine,
  ECG: HeartPulse,
  'Discharge summary': FileText,
  Prescription: PillIcon,
  Other: FileText,
};
export const REPORT_TINT: Record<ClinicReport['type'], Tint> = { Lab: 'sky', Imaging: 'lilac', ECG: 'peach', 'Discharge summary': 'mint', Prescription: 'mint', Other: 'lemon' };

export const KIND_LABEL: Record<ShareItem['kind'], string> = { report: 'Report', visit: 'Visit summary', prescription: 'Prescription', upload: 'My upload' };

/** Everything in the vault for one person, newest first. */
export function useRecordIndex(patientId?: string): RecordEntry[] {
  const app = usePatientApp();
  const { reports: allReports } = useClinic();
  const pid = patientId ?? app.activeId;
  return useMemo(() => {
    const out: RecordEntry[] = [];
    const sharing = app.recordSharingAllowed(pid);
    allReports
      .filter((r) => r.patientId === pid && r.visibleToPatient)
      .forEach((r) =>
        out.push({
          kind: 'report', id: r.id, title: r.title, subtitle: `${r.type}${r.orderedBy ? ` · ${r.orderedBy}` : ''}`, date: r.reportDate, icon: REPORT_ICON[r.type], tint: REPORT_TINT[r.type],
          route: { name: 'report', params: { id: r.id } }, keywords: `${r.type} ${r.orderedBy ?? ''} ${r.fileName} lab report`, isNew: app.isNewReport(r.id), source: 'clinic',
        })
      );
    if (sharing) {
      app.visitsFor(pid).forEach((v) => {
        const dx = v.consultation.diagnoses[0];
        out.push({
          kind: 'visit', id: v.id, title: dx ? plainDiagnosis(dx).plain.split(' — ')[0] : 'Visit summary', subtitle: `Visit summary · ${v.consultation.doctorName}`, date: v.date, icon: ClipboardList, tint: 'lilac',
          route: { name: 'visit', params: { id: v.consultation.appointmentId } }, keywords: `visit summary ${v.consultation.doctorName} ${v.consultation.diagnoses.join(' ')} ${v.appointment?.reason ?? ''}`, source: 'clinic',
        });
        if (v.consultation.prescription.length)
          out.push({
            kind: 'prescription', id: v.id, title: v.consultation.prescription.map((i) => i.name).join(', '), subtitle: `Prescription · ${v.consultation.doctorName}`, date: v.date, icon: PillIcon, tint: 'mint',
            route: { name: 'prescription', params: { id: v.id } }, keywords: `prescription medicine ${v.consultation.doctorName} ${v.consultation.prescription.map((i) => `${i.name} ${i.generic}`).join(' ')}`, source: 'clinic',
          });
      });
    }
    app.uploads
      .filter((u) => u.patientId === pid)
      .forEach((u) =>
        out.push({
          kind: 'upload', id: u.id, title: u.title, subtitle: `My upload · ${u.category}`, date: u.uploadedAt, icon: u.fileType === 'image' ? FileImage : FileText, tint: 'peach',
          route: { name: 'upload-edit', params: { id: u.id } }, keywords: `${u.category} ${u.notes} upload`, source: 'you',
        })
      );
    return out.sort((a, b) => b.date.localeCompare(a.date));
  }, [allReports, app, pid]);
}

export interface LabRow {
  test: string;
  value: string;
  unit: string;
  range: string;
  flag: 'normal' | 'high' | 'low';
}

/** Illustrative values printed on the synthetic demo reports (matched by title). */
export function labValuesFor(r: Pick<ClinicReport, 'title' | 'type'>): LabRow[] {
  const t = r.title.toLowerCase();
  if (t.includes('spirometry') || t.includes('pulmonary'))
    return [
      { test: 'FEV1 (air out in 1 second)', value: '2.9', unit: 'L', range: '3.2 – 4.6', flag: 'low' },
      { test: 'FVC (total air out)', value: '4.1', unit: 'L', range: '3.8 – 5.4', flag: 'normal' },
      { test: 'FEV1 / FVC', value: '71', unit: '%', range: 'above 70', flag: 'normal' },
      { test: 'Change after inhaler', value: '+14', unit: '%', range: 'below 12', flag: 'high' },
    ];
  if (t.includes('lipid'))
    return [
      { test: 'Total cholesterol', value: '212', unit: 'mg/dL', range: 'below 200', flag: 'high' },
      { test: 'LDL (“bad”) cholesterol', value: '138', unit: 'mg/dL', range: 'below 100', flag: 'high' },
      { test: 'HDL (“good”) cholesterol', value: '46', unit: 'mg/dL', range: 'above 40', flag: 'normal' },
      { test: 'Triglycerides', value: '148', unit: 'mg/dL', range: 'below 150', flag: 'normal' },
    ];
  if (t.includes('tsh') || t.includes('thyroid'))
    return [
      { test: 'TSH', value: '6.8', unit: 'mIU/L', range: '0.4 – 4.0', flag: 'high' },
      { test: 'Free T4', value: '0.9', unit: 'ng/dL', range: '0.8 – 1.8', flag: 'normal' },
    ];
  if (t.includes('hba1c') || t.includes('sugar') || t.includes('glucose'))
    return [
      { test: 'HbA1c (3-month sugar)', value: '7.2', unit: '%', range: 'below 5.7', flag: 'high' },
      { test: 'Fasting sugar', value: '128', unit: 'mg/dL', range: '70 – 100', flag: 'high' },
    ];
  if (t.includes('blood count') || t.includes('cbc'))
    return [
      { test: 'Haemoglobin', value: '13.8', unit: 'g/dL', range: '13 – 17', flag: 'normal' },
      { test: 'White blood cells', value: '7,200', unit: '/µL', range: '4,000 – 11,000', flag: 'normal' },
      { test: 'Platelets', value: '2.6', unit: 'lakh/µL', range: '1.5 – 4.1', flag: 'normal' },
    ];
  return [];
}
