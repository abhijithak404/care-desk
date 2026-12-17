import React, { Suspense } from 'react';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import { TeamChat } from '@/components/team/TeamChat';

export default function TeamPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TeamChat />
    </Suspense>
  );
}
