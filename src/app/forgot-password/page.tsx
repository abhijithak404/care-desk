'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Activity, ArrowLeft, CheckCircle2, Mail } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid work email address.');
      return;
    }
    setError(null);
    setSent(true);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-6">
      <main className="w-full max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--brand-primary)] text-white">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-bold">CareDesk</span>
        </div>

        {!sent ? (
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Reset your password</h1>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                Enter your clinic email and we&apos;ll send a secure reset link.
              </p>
            </div>

            <div>
              <label htmlFor="reset-email" className="mb-1.5 block text-sm font-semibold">
                Work email
              </label>
              <input
                id="reset-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@caredesk.clinic"
                className="h-12 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm"
              />
              {error && <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>}
            </div>

            <button
              type="submit"
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand-primary)] text-sm font-semibold text-white transition hover:bg-[var(--brand-primary-hover)]"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              <span>Send Reset Link</span>
            </button>

            <div className="flex items-center justify-between pt-2 text-xs">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Sign In
              </Link>
              <Link href="/reset-password" className="font-semibold text-[var(--brand-primary)] hover:underline">
                Preview Reset Screen
              </Link>
            </div>
          </form>
        ) : (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold">Check your inbox</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              If <span className="font-semibold text-[var(--text-primary)]">{email}</span> is active
              at Kaveri Family Clinic, a password reset link has been sent (valid for 30 minutes).
            </p>
            <div className="pt-2 flex flex-col gap-2">
              <Link
                href="/reset-password"
                className="flex h-11 items-center justify-center rounded-2xl bg-[var(--brand-primary)] text-sm font-semibold text-white"
              >
                Open Reset Link (Demo)
              </Link>
              <Link
                href="/login"
                className="flex h-11 items-center justify-center rounded-2xl border border-[var(--border-subtle)] text-sm font-semibold"
              >
                Back to Sign In
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
