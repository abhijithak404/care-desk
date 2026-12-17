import React, { Suspense } from 'react';
import { PageSkeleton } from '@/components/workspace/WorkspaceProvider';
import { CalendarView } from '@/components/calendar/CalendarView';

export default function CalendarPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CalendarView />
    </Suspense>
  );
}
