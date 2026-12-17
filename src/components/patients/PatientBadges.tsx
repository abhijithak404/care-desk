'use client';

import React from 'react';
import { AlertTriangle, Ban, Smartphone, UserX } from 'lucide-react';
import { Pill } from '@/components/ui/primitives';
import { Patient } from '@/types/clinic';
import { isNoShowFlagged } from './patientUtils';

/** Compact status badges shared by the list rows, cards and profile header. */
export function PatientBadges({
  patient,
  noShowThreshold,
  showApp = true,
  showAllergy = true,
}: {
  patient: Patient;
  noShowThreshold: number;
  showApp?: boolean;
  showAllergy?: boolean;
}) {
  return (
    <>
      {!patient.isActive && (
        <Pill tone="slate">
          <Ban className="h-3 w-3" aria-hidden="true" /> Inactive
        </Pill>
      )}
      {showAllergy && patient.allergies.length > 0 && (
        <Pill tone="rose">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          <span className="sr-only">Allergies: </span>
          {patient.allergies.length === 1 ? patient.allergies[0] : `${patient.allergies.length} allergies`}
        </Pill>
      )}
      {isNoShowFlagged(patient, noShowThreshold) && (
        <Pill tone="amber">
          <UserX className="h-3 w-3" aria-hidden="true" /> {patient.noShowCount} no-show{patient.noShowCount === 1 ? '' : 's'}
        </Pill>
      )}
      {showApp && patient.hasAppAccount && (
        <Pill tone="sky">
          <Smartphone className="h-3 w-3" aria-hidden="true" /> App user
        </Pill>
      )}
    </>
  );
}
