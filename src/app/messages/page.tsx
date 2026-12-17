import React, { Suspense } from 'react';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import { MessagesInbox } from '@/components/messages/MessagesInbox';

export default function MessagesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MessagesInbox />
    </Suspense>
  );
}
