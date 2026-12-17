import React, { Suspense } from 'react';
import { DashboardWorkspace } from '@/components/dashboard/DashboardWorkspace';

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)]">
          <div className="h-9 w-9 animate-spin rounded-full border-3 border-[var(--border-subtle)] border-t-[var(--brand-primary)]" />
        </div>
      }
    >
      <DashboardWorkspace />
    </Suspense>
  );
}
