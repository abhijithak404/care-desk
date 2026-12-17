'use client';

import React, { useState } from 'react';
import { DatabaseBackup, RotateCcw } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { Card, CardHeader } from '@/components/ui/primitives';
import { ConfirmDialog, SectionIntro, destructiveBtn } from './shared';

export function DemoDataSection() {
  const { resetDemoData, patients, appointments, staff } = useClinic();
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-5">
      <SectionIntro title="Demo data" description="This clinic runs on synthetic data stored in your browser." />
      <Card className="border-rose-200 dark:border-rose-900/60">
        <CardHeader icon={DatabaseBackup} title="Reset demo data" description="Start the demo again from a clean, realistic baseline." />
        <dl className="mb-4 grid grid-cols-3 gap-3 text-center">
          {[
            { label: 'Patients', value: patients.length },
            { label: 'Appointments', value: appointments.length },
            { label: 'Staff', value: staff.length },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl bg-[var(--bg-muted)] px-3 py-3">
              <dt className="text-[11px] font-medium text-[var(--text-secondary)]">{s.label}</dt>
              <dd className="mt-0.5 text-lg font-bold text-[var(--text-primary)] tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mb-4 text-sm text-[var(--text-secondary)]">
          Every change made in this browser (bookings, patients, messages, settings, staff and preferences) is replaced with the original sample clinic. You stay signed in.
        </p>
        <button type="button" onClick={() => setOpen(true)} className={`${destructiveBtn} h-10 px-4 text-sm`}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset demo data
        </button>
      </Card>

      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        titleId="reset-demo-title"
        title="Reset all demo data?"
        confirmLabel="Reset everything"
        destructive
        onConfirm={() => {
          resetDemoData();
          setOpen(false);
        }}
      >
        <p>All changes made in this browser will be lost. This can’t be undone.</p>
      </ConfirmDialog>
    </div>
  );
}
