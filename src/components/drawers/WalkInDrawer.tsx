'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import { CheckCircle2, Printer, Sparkles, UserCheck } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { useClinic } from '@/context/ClinicContext';
import { PriorityLevel, QueueEntry } from '@/types/clinic';

export function WalkInDrawer({
  open,
  onClose,
  prefillPatientId,
}: {
  open: boolean;
  onClose: () => void;
  /** Pre-select an existing patient (e.g. from their profile). */
  prefillPatientId?: string;
}) {
  const { patients, doctors, createWalkIn, pushToast } = useClinic();
  const prefill = prefillPatientId ? patients.find((p) => p.id === prefillPatientId) : undefined;
  const [phone, setPhone] = useState(prefill?.phone ?? '');
  const [patientName, setPatientName] = useState(prefill?.fullName ?? '');
  const [patientAge, setPatientAge] = useState(prefill ? String(prefill.age) : '');
  const [doctorId, setDoctorId] = useState(
    doctors.find((d) => d.acceptsWalkins)?.id ?? doctors[0]?.id ?? ''
  );
  const [reason, setReason] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('normal');
  const [priorityTag, setPriorityTag] = useState<QueueEntry['priorityTag']>(undefined);
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Phone-first instant patient match per Spec Module 5
  const matchedPatient = useMemo(() => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 4) return null;
    return patients.find((p) => p.isActive && p.phone.replace(/\D/g, '').includes(digits)) ?? null;
  }, [patients, phone]);

  const handleUseMatched = () => {
    if (!matchedPatient) return;
    setPatientName(matchedPatient.fullName);
    setPatientAge(String(matchedPatient.age));
    setPhone(matchedPatient.phone);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = matchedPatient && !patientName.trim() ? matchedPatient.fullName : patientName.trim();
    if (!finalName || !phone.trim() || !reason.trim()) {
      setError('Enter phone number, patient name, and visit reason.');
      return;
    }
    const { queueEntry } = createWalkIn({
      patientName: finalName,
      patientPhone: phone.trim(),
      patientAge: Number(patientAge) || 0,
      existingPatientId: matchedPatient?.id,
      doctorId,
      reason: reason.trim(),
      priority,
      priorityTag,
    });
    setError(null);
    setCreatedToken(queueEntry.tokenNo);
  };

  const handleResetAndClose = () => {
    setCreatedToken(null);
    setPhone('');
    setPatientName('');
    setReason('');
    setPriority('normal');
    setPriorityTag(undefined);
    onClose();
  };

  return (
    <NativeDialog
      open={open}
      onClose={handleResetAndClose}
      variant="drawer"
      titleId="walkin-title"
      title="Quick Walk-in Check-in"
      subtitle="Phone-first lookup · creates appointment & queues immediately"
    >
      {createdToken ? (
        <div className="space-y-6 py-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Token Assigned
            </p>
            <p className="mt-1 font-mono text-4xl font-bold text-[var(--brand-primary)]">
              {createdToken}
            </p>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {patientName || matchedPatient?.fullName} is now live in the Waiting queue.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() =>
                pushToast({
                  title: `Token ${createdToken} sent to thermal printer`,
                  variant: 'info',
                })
              }
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-[var(--border-strong)] text-sm font-semibold"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print Token</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatedToken(null);
                setPhone('');
                setPatientName('');
                setReason('');
              }}
              className="h-11 rounded-2xl bg-[var(--brand-primary)] text-sm font-semibold text-white"
            >
              Book Another
            </button>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            Done &amp; Return to Dashboard
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="walkin-phone" className="mb-1.5 block text-sm font-semibold">
              Phone number (auto-lookup) <span className="text-rose-500">*</span>
            </label>
            <input
              id="walkin-phone"
              type="tel"
              autoFocus
              required
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Try 234-8812 or enter new phone"
              className="h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm"
            />
            {matchedPatient && (
              <div className="mt-2 flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs dark:border-teal-800 dark:bg-teal-950/40">
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-teal-600" aria-hidden="true" />
                  <span>
                    Found <strong>{matchedPatient.fullName}</strong> ({matchedPatient.patientCode})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleUseMatched}
                  className="font-semibold text-teal-700 underline dark:text-teal-300"
                >
                  Fill
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label htmlFor="walkin-name" className="mb-1.5 block text-sm font-semibold">
                Patient name <span className="text-rose-500">*</span>
              </label>
              <input
                id="walkin-name"
                type="text"
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Full name"
                className="h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="walkin-age" className="mb-1.5 block text-sm font-semibold">
                Age
              </label>
              <input
                id="walkin-age"
                type="text"
                inputMode="numeric"
                value={patientAge}
                onChange={(e) => setPatientAge(e.target.value.replace(/\D/g, ''))}
                className="h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <span className="mb-2 block text-sm font-semibold">Earliest Available Doctor</span>
            <div className="space-y-2">
              {doctors.map((d) => {
                const selected = doctorId === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDoctorId(d.id)}
                    className={`flex w-full items-center justify-between rounded-2xl border p-3 text-left transition ${
                      selected
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)]/60'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Image
                        src={d.avatarUrl}
                        alt={d.name}
                        width={36}
                        height={36}
                        className="h-9 w-9 rounded-full object-cover"
                      />
                      <div>
                        <p className="text-xs font-bold text-[var(--text-primary)]">{d.name}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {d.specialty} · {d.room}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                      {d.acceptsWalkins ? `~${d.avgConsultMinutes}m avg` : 'Appts only'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="walkin-reason" className="mb-1.5 block text-sm font-semibold">
              Reason for visit <span className="text-rose-500">*</span>
            </label>
            <input
              id="walkin-reason"
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Acute fever, blood pressure check"
              className="h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm"
            />
          </div>

          <div>
            <span className="mb-2 block text-sm font-semibold">Priority Flag</span>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Normal', p: 'normal' as PriorityLevel, tag: undefined },
                { label: 'Elderly', p: 'high' as PriorityLevel, tag: 'Elderly' as const },
                { label: 'Child', p: 'high' as PriorityLevel, tag: 'Child' as const },
                { label: 'Urgent', p: 'high' as PriorityLevel, tag: 'Urgent' as const },
              ].map((opt) => {
                const active = priority === opt.p && priorityTag === opt.tag;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setPriority(opt.p);
                      setPriorityTag(opt.tag);
                    }}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={handleResetAndClose}
              className="h-11 rounded-2xl border border-[var(--border-subtle)] px-4 text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white transition hover:bg-[var(--brand-primary-hover)]"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Add to Queue Now</span>
            </button>
          </div>
        </form>
      )}
    </NativeDialog>
  );
}
