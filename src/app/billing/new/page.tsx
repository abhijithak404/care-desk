import React, { Suspense } from 'react';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import { NewInvoicePage } from '@/components/billing/InvoiceEditor';

export default function BillingNewPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewInvoicePage />
    </Suspense>
  );
}
