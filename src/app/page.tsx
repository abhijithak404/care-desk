'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useClinic } from '@/context/ClinicContext';

export default function HomePage() {
  const router = useRouter();
  const { user, hydrated, rolePermissions } = useClinic();

  useEffect(() => {
    if (!hydrated) return;
    router.replace(user ? rolePermissions[user.role].landingRoute : '/login');
  }, [hydrated, rolePermissions, router, user]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)]">
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-3 border-[var(--border-subtle)] border-t-[var(--brand-primary)]" />
        <p className="text-sm font-medium text-[var(--text-secondary)]">Loading CareDesk...</p>
      </div>
    </div>
  );
}
