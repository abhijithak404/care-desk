import React, { Suspense } from 'react';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import { InvoiceDetailPage } from '@/components/billing/InvoiceDetail';

export default function BillingInvoicePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <InvoiceDetailPage />
    </Suspense>
  );
}
