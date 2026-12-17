import React, { Suspense } from 'react';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import { DoctorDirectory } from '@/components/doctors/DoctorDirectory';

export default function DoctorsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DoctorDirectory />
    </Suspense>
  );
}
