import React, { Suspense } from 'react';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import { ReportsWorkspace } from '@/components/reports/ReportsWorkspace';

export default function ReportsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReportsWorkspace />
    </Suspense>
  );
}
