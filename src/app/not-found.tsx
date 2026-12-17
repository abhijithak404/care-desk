import Link from 'next/link';
import { Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-6 text-[var(--text-primary)]">
      <div className="max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center shadow-xs">
        <span className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-primary)]">
          <Compass className="h-7 w-7" aria-hidden="true" />
        </span>
        <p className="text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">Error 404</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">This page doesn’t exist</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          The link may be old, or the record may have been merged or removed.
        </p>
        <Link href="/" className="btn-primary mt-6 h-11 px-5 text-sm">
          Back to CareDesk
        </Link>
      </div>
    </main>
  );
}
