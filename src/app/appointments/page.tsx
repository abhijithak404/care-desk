import React, { Suspense } from 'react';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import { AppointmentsView } from '@/components/appointments/AppointmentsView';

export default function AppointmentsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AppointmentsView />
    </Suspense>
  );
}
