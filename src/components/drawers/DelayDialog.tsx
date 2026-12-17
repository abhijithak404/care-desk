'use client';

import React, { useState } from 'react';
import { BellRing } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { useClinic } from '@/context/ClinicContext';

export function DelayDialog({
  open,
  initialDoctorId,
  onClose,
}: {
  open: boolean;
  initialDoctorId?: string;
  onClose: () => void;
}) {
  const { doctors, announceDoctorDelay, clearDoctorDelay } = useClinic();
  const [doctorId, setDoctorId] = useState(initialDoctorId || doctors[0]?.id || '');
  const [minutes, setMinutes] = useState(15);
  const [reason, setReason] = useState('Extended consultation in progress');

  const selectedDoc = doctors.find((d) => d.id === doctorId) ?? doctors[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoc) return;
    announceDoctorDelay(selectedDoc.id, minutes, reason.trim() || 'Clinic schedule running late');
    onClose();
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId="delay-dialog-title"
      title="Announce Doctor Delay"
      subtitle="Automatically notifies affected waiting & upcoming patients via mobile push"
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="delay-doctor" className="mb-1.5 block text-sm font-semibold">
            Select Doctor
          </label>
          <select
            id="delay-doctor"
            value={selectedDoc?.id ?? ''}
            onChange={(e) => setDoctorId(e.target.value)}
            className="h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm"
          >
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.room}) {d.delayMinutes > 0 ? `· Currently +${d.delayMinutes}m` : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="mb-2 block text-sm font-semibold">Delay Duration</span>
          <div className="grid grid-cols-4 gap-2">
            {[10, 15, 20, 30].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMinutes(m)}
                className={`h-10 rounded-xl border text-xs font-bold tabular-nums transition ${
                  minutes === m
                    ? 'border-amber-500 bg-amber-500 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                }`}
              >
                +{m} min
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="delay-reason" className="mb-1.5 block text-sm font-semibold">
            Reason shown to staff
          </label>
          <input
            id="delay-reason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="h-11 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm"
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-2">
          {selectedDoc && selectedDoc.delayMinutes > 0 ? (
            <button
              type="button"
              onClick={() => {
                clearDoctorDelay(selectedDoc.id);
                onClose();
              }}
              className="h-10 rounded-xl border border-emerald-300 px-3 text-xs font-semibold text-emerald-700 dark:border-emerald-800 dark:text-emerald-300"
            >
              Clear Delay
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl border border-[var(--border-subtle)] px-4 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-semibold text-white hover:bg-amber-600"
            >
              <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Broadcast Delay</span>
            </button>
          </div>
        </div>
      </form>
    </NativeDialog>
  );
}
