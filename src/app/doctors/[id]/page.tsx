import React, { Suspense } from 'react';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import { DoctorProfile } from '@/components/doctors/DoctorProfile';

export default function DoctorProfilePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DoctorProfile />
    </Suspense>
  );
}
