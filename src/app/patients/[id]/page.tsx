import React, { Suspense } from 'react';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import { PatientProfile } from '@/components/patients/PatientProfile';

export default function PatientProfilePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PatientProfile />
    </Suspense>
  );
}
