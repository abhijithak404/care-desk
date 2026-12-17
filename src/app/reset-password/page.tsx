'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Activity, Check, Eye, EyeOff, Lock } from 'lucide-react';
import { validatePasswordStrength } from '@/lib/permissions';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasLength = password.length >= 10;
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const strengthErr = validatePasswordStrength(password);
    if (strengthErr) {
      setError(strengthErr);
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setError(null);
    router.push('/login');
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Create new password</h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Set a strong password for your CareDesk clinic account.
            </p>
          </div>

          <div>
            <label htmlFor="new-pwd" className="mb-1.5 block text-sm font-semibold">
              New password
            </label>
            <div className="relative">
              <input
                id="new-pwd"
                name="newPassword"
                type={showPwd ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-4 pr-12 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                aria-pressed={showPwd}
                aria-label={showPwd ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--text-muted)]"
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <ul className="mt-2 space-y-1 text-xs">
              <li className={`flex items-center gap-1.5 ${hasLength ? 'text-emerald-600' : 'text-[var(--text-muted)]'}`}>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>At least 10 characters</span>
              </li>
              <li className={`flex items-center gap-1.5 ${hasLetter ? 'text-emerald-600' : 'text-[var(--text-muted)]'}`}>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Contains at least one letter</span>
              </li>
              <li className={`flex items-center gap-1.5 ${hasNumber ? 'text-emerald-600' : 'text-[var(--text-muted)]'}`}>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Contains at least one number</span>
              </li>
            </ul>
          </div>

          <div>
            <label htmlFor="confirm-pwd" className="mb-1.5 block text-sm font-semibold">
              Confirm password
            </label>
            <input
              id="confirm-pwd"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="h-12 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-sm"
            />
          </div>

          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand-primary)] text-sm font-semibold text-white transition hover:bg-[var(--brand-primary-hover)]"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>Update Password</span>
          </button>

          <p className="text-center text-xs text-[var(--text-muted)]">
            <Link href="/login" className="font-semibold text-[var(--brand-primary)] hover:underline">
              Return to Sign In
            </Link>
          </p>
        </form>
      </main>
    </div>
  );
}
