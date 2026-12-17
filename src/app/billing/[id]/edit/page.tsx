import React, { Suspense } from 'react';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import { EditInvoicePage } from '@/components/billing/InvoiceEditor';

export default function BillingEditInvoicePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EditInvoicePage />
    </Suspense>
  );
}
