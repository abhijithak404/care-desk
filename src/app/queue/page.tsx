import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import { QueueView } from '@/components/queue/QueueBoard';

export const metadata: Metadata = {
  title: 'Live queue · CareDesk',
};

export default function QueuePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <QueueView />
    </Suspense>
  );
}
