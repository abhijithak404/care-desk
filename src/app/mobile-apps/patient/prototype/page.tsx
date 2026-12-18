import React, { Suspense } from 'react';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import PatientAppPrototype from '@/components/patient-app/PatientAppPrototype';

export default function PatientAppPrototypePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PatientAppPrototype />
    </Suspense>
  );
}
