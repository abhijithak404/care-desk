import React, { Suspense } from 'react';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import { BillingWorkspace } from '@/components/billing/BillingWorkspace';

export default function BillingPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BillingWorkspace />
    </Suspense>
  );
}
