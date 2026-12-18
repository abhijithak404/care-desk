import React, { Suspense } from 'react';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import PatientAppGallery from '@/components/patient-app/PatientAppGallery';

export default function PatientAppPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PatientAppGallery />
    </Suspense>
  );
}
