import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { LobbyDisplay } from '@/components/queue/LobbyDisplay';

export const metadata: Metadata = {
  title: 'Lobby display · CareDesk',
};

export default function QueueDisplayPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex-1 bg-[var(--brand-deep)]" aria-busy="true" />}>
      <LobbyDisplay />
    </Suspense>
  );
}
