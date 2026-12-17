import React, { Suspense } from 'react';
import { AcceptInviteView } from '@/components/doctors/AcceptInviteView';

function InviteSkeleton() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-6" aria-busy="true" aria-label="Loading invite">
      <div className="h-[520px] w-full max-w-md animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<InviteSkeleton />}>
      <AcceptInviteView />
    </Suspense>
  );
}
