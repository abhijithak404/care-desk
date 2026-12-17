'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { UserRole } from '@/types/clinic';

export default function LoginPage() {
  const router = useRouter();
  const { user, hydrated, rolePermissions, loginWithCredentials, loginAsDemoRole, verifyTwoFactor } = useClinic();

  const [email, setEmail] = useState('kavya.hegde@caredesk.clinic');
  const [password, setPassword] = useState('CareDesk2026!');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [touchedEmail, setTouchedEmail] = useState(false);
  const [touchedPassword, setTouchedPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [requires2fa, setRequires2fa] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (hydrated && user) {
      router.replace(rolePermissions[user.role].landingRoute);
    }
  }, [hydrated, rolePermissions, router, user]);

  const emailInvalid = touchedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const passwordInvalid = touchedPassword && password.length < 10;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouchedEmail(true);
    setTouchedPassword(true);
    setSubmitError(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      emailRef.current?.focus();
      return;
    }
    if (password.length < 10) {
      passwordRef.current?.focus();
      return;
    }

    const res = loginWithCredentials(email, password, rememberDevice);
    if (!res.ok) {
      setSubmitError(res.error ?? 'Unable to sign in.');
      return;
    }
    if (res.requires2fa) {
      setRequires2fa(true);
      return;
    }
    // Redirect happens in the effect above once the user is set (role-based landing)
  };

  const handleOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError(null);
    const ok = verifyTwoFactor(otpCode);
    if (!ok) {
      setOtpError('Enter the 6-digit authenticator code (e.g. 482910).');
      return;
    }
  };

  const handleDemoLogin = (role: UserRole) => {
    loginAsDemoRole(role);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] grid lg:grid-cols-12">
      {/* Left Clinic Showcase Panel */}
      <div className="relative hidden overflow-hidden bg-[#132a36] p-10 text-white lg:col-span-6 lg:flex lg:flex-col lg:justify-between xl:col-span-7">
        <Image
          src="/images/clinic-hero.jpg"
          alt="Bright minimalist reception lounge at CareDesk Kaveri Family Clinic"
          fill
          sizes="(max-width: 1024px) 0vw, 55vw"
          priority
          className="object-cover opacity-35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#0f242f]/90 via-[#153545]/80 to-[#0f9d8a]/40"
        />

        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-400/20 border border-teal-300/30 text-teal-200 backdrop-blur-md">
              <Activity className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-xl font-bold tracking-tight">CareDesk</span>
              <span className="block text-xs text-teal-200/80">Kaveri Family Clinic · Demo</span>
            </div>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-medium backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            Synced with Patient Mobile App
          </span>
        </div>

        <div className="relative z-10 max-w-xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-teal-400/15 border border-teal-300/25 px-3.5 py-1 text-xs font-semibold text-teal-200">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Calm clinical operations, live by default
          </div>
          <h1 className="text-4xl font-bold leading-tight tracking-tight xl:text-5xl">
            Run your clinic day with clarity, speed, and zero paper chaos.
          </h1>
          <p className="text-base leading-relaxed text-slate-200/90">
            Digital scheduling, real-time patient queue tracking, doctor availability, and instant
            mobile check-ins unified in one calm workspace.
          </p>

          {/* Floating Bento Preview Strip */}
          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
              <p className="text-2xl font-bold tabular-nums text-white">&lt; 30s</p>
              <p className="mt-1 text-xs text-slate-200/80">Walk-in booking &amp; queue</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
              <p className="text-2xl font-bold tabular-nums text-teal-300">-25%</p>
              <p className="mt-1 text-xs text-slate-200/80">No-show reduction</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
              <p className="text-2xl font-bold tabular-nums text-white">Live</p>
              <p className="mt-1 text-xs text-slate-200/80">Mobile app arrival sync</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-5 text-xs text-slate-300">
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2" aria-hidden="true">
              {['AR', 'VM', 'PN'].map((initials) => (
                <span
                  key={initials}
                  className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#153545] bg-teal-700 text-[10px] font-bold text-white"
                >
                  {initials}
                </span>
              ))}
            </div>
            <span>3 physicians active · Synthetic portfolio data only</span>
          </div>
          <span className="text-teal-200">WCAG 2.1 AA</span>
        </div>
      </div>

      {/* Right Sign-In Column */}
      <main className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:col-span-6 xl:col-span-5">
        <div className="mx-auto w-full max-w-md space-y-7">
          <div className="flex items-center gap-2.5 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--brand-primary)] text-white">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-lg font-bold">CareDesk</span>
              <span className="block text-xs text-[var(--text-muted)]">Kaveri Family Clinic</span>
            </div>
          </div>

          {!requires2fa ? (
            <>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                  Staff Sign In
                </h1>
                <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                  Access your clinic dashboard, live patient queue, and schedule.
                </p>
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{submitError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1.5 block text-sm font-semibold text-[var(--text-primary)]"
                  >
                    Work email <span className="text-rose-500" aria-hidden="true">*</span>
                  </label>
                  <input
                    ref={emailRef}
                    id="login-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="username"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (submitError) setSubmitError(null);
                    }}
                    onBlur={() => setTouchedEmail(true)}
                    aria-invalid={emailInvalid ? 'true' : undefined}
                    aria-describedby={emailInvalid ? 'email-error' : undefined}
                    className="h-12 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm text-[var(--text-primary)] transition placeholder:text-[var(--text-muted)]"
                    placeholder="name@caredesk.clinic"
                  />
                  {emailInvalid && (
                    <p id="email-error" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                      Enter a valid clinic email address.
                    </p>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-semibold text-[var(--text-primary)]"
                    >
                      Password <span className="text-rose-500" aria-hidden="true">*</span>
                    </label>
                    <Link
                      href="/forgot-password"
                      className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <input
                      ref={passwordRef}
                      id="login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={10}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (submitError) setSubmitError(null);
                      }}
                      onBlur={() => setTouchedPassword(true)}
                      aria-invalid={passwordInvalid ? 'true' : undefined}
                      aria-describedby={passwordInvalid ? 'password-error' : 'password-hint'}
                      className="h-12 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-4 pr-12 text-sm text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-pressed={showPassword}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--text-muted)] transition hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <p id="password-hint" className="mt-1 text-xs text-[var(--text-muted)]">
                    Minimum 10 characters with at least one letter and one number.
                  </p>
                  {passwordInvalid && (
                    <p
                      id="password-error"
                      className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400"
                    >
                      Password must be at least 10 characters.
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-2.5">
                    <input
                      id="remember-device"
                      name="rememberDevice"
                      type="checkbox"
                      checked={rememberDevice}
                      onChange={(e) => setRememberDevice(e.target.checked)}
                      className="h-4 w-4 rounded accent-[var(--brand-primary)]"
                    />
                    <label
                      htmlFor="remember-device"
                      className="text-sm text-[var(--text-secondary)]"
                    >
                      Remember this device (14 days)
                    </label>
                  </div>
                </div>

                <button
                  type="submit"
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--brand-primary-hover)]"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>Sign in to CareDesk</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>

              {/* Quick Demo Role Switcher for Portfolio & Usability Testing */}
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                    Instant Demo Role Access
                  </span>
                  <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-primary)]">
                    Synthetic Data
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => handleDemoLogin('receptionist')}
                    className="flex flex-col items-start rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-left transition hover:border-[var(--brand-primary)] hover:bg-[var(--brand-soft)]/40"
                  >
                    <UserCheck className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                    <span className="mt-1.5 text-xs font-bold text-[var(--text-primary)]">
                      Receptionist
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">Front desk &amp; queue</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDemoLogin('doctor')}
                    className="flex flex-col items-start rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-left transition hover:border-[var(--brand-primary)] hover:bg-[var(--brand-soft)]/40"
                  >
                    <Stethoscope className="h-4 w-4 text-violet-600 dark:text-violet-400" aria-hidden="true" />
                    <span className="mt-1.5 text-xs font-bold text-[var(--text-primary)]">
                      Doctor
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">My Day view</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDemoLogin('admin')}
                    className="flex flex-col items-start rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-left transition hover:border-[var(--brand-primary)] hover:bg-[var(--brand-soft)]/40"
                  >
                    <ShieldCheck className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    <span className="mt-1.5 text-xs font-bold text-[var(--text-primary)]">
                      Clinic Admin
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">Full analytics</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Have a staff invite link?</span>
                <Link href="/accept-invite" className="font-semibold text-[var(--brand-primary)] hover:underline">
                  Accept staff invite
                </Link>
              </div>
            </>
          ) : (
            /* 2FA TOTP Verification Step */
            <form onSubmit={handleOtpSubmit} className="space-y-5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-primary)]">
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">Two-Factor Verification</h1>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Enter the 6-digit code from your authenticator app to verify your clinical session.
                </p>
              </div>
              <div>
                <label htmlFor="otp-code" className="mb-1.5 block text-sm font-semibold">
                  6-digit verification code
                </label>
                <input
                  id="otp-code"
                  name="otpCode"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="482910"
                  className="h-12 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 font-mono text-lg tracking-widest"
                />
                {otpError && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600">{otpError}</p>
                )}
                <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                  Demo tip: any 6 digits (e.g. 123456) verifies this step.
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setRequires2fa(false)}
                  className="h-12 flex-1 rounded-2xl border border-[var(--border-strong)] text-sm font-semibold"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--brand-primary)] text-sm font-semibold text-white"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Verify &amp; Continue</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
