'use client';

import React from 'react';
import { Shield, Tv } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { useClinic } from '@/context/ClinicContext';

export function WaitingRoomModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { queue, doctors, settings } = useClinic();
  const activeConsults = queue.filter((q) => q.state === 'in_consultation');
  const waiting = queue.filter((q) => q.state === 'waiting');

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId="tv-display-title"
      title="Lobby Waiting Room Display (Privacy Mode)"
      subtitle="Patient names are hidden automatically — only tokens and rooms are shown"
      maxWidthClass="max-w-3xl"
    >
      <div className="rounded-3xl bg-[#0e222e] p-6 text-white">
        <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <Tv className="h-5 w-5 text-teal-300" aria-hidden="true" />
            <span className="font-bold tracking-tight">{settings.name} · Live Lobby Board</span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            Privacy mask on (DPDP Act)
          </span>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <p className="mb-3 text-xs font-semibold tracking-wider text-teal-300 uppercase">
              Now Calling / In Room
            </p>
            <div className="space-y-2.5">
              {activeConsults.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between rounded-2xl border border-teal-400/30 bg-teal-500/15 px-4 py-3.5"
                >
                  <span className="font-mono text-2xl font-bold tracking-tight text-white">
                    {entry.tokenNo}
                  </span>
                  <div className="text-right">
                    <span className="block text-sm font-semibold text-teal-200">{entry.room}</span>
                    <span className="block text-xs text-slate-300">{entry.doctorName}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-3 text-xs font-semibold tracking-wider text-slate-300 uppercase">
              Up Next ({waiting.length} Waiting)
            </p>
            <div className="space-y-2">
              {waiting.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-xs font-bold tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="font-mono text-lg font-bold">{entry.tokenNo}</span>
                  </div>
                  <span className="text-xs text-slate-300">
                    {entry.doctorName} · Est. {(idx + 1) * 12}m
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
          {doctors
            .filter((d) => d.delayMinutes > 0)
            .map((d) => (
              <span
                key={d.id}
                className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-medium text-amber-200"
              >
                Notice: {d.name} ({d.room}) running ~{d.delayMinutes} min behind schedule
              </span>
            ))}
        </div>
      </div>
    </NativeDialog>
  );
}
