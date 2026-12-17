'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, FlaskConical, MessageSquare, UploadCloud, X } from 'lucide-react';
import { Avatar, EmptyState, Pill, Toggle } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { formatDateShort } from '@/lib/dates';
import type { TestOrder } from '@/types/clinic';
import { OVERDUE_AFTER_DAYS, isDoctorsOrder, isOverdue, orderAgeDays } from './report-utils';

export function AwaitingResults({
  orders,
  onUpload,
  onOrderTest,
}: {
  orders: TestOrder[];
  onUpload: (order: TestOrder) => void;
  onOrderTest?: () => void;
}) {
  const { today, user, permissions, cancelTestOrder, pushToast } = useClinic();
  const isDoctor = user?.role === 'doctor';
  const [mineOnly, setMineOnly] = useState(isDoctor);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const list = orders
    .filter((o) => !mineOnly || isDoctorsOrder(o, user))
    .sort((a, b) => a.orderedDate.localeCompare(b.orderedDate));
  const canMessage = permissions.canReplyMessages;

  const cancel = (o: TestOrder) => {
    cancelTestOrder(o.id);
    setConfirmId(null);
    pushToast({ title: 'Test order cancelled', description: `${o.testName} · ${o.patientName}`, variant: 'info' });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--text-secondary)]">
          Results waiting more than {OVERDUE_AFTER_DAYS} days are flagged overdue — consider chasing the lab or the patient.
        </p>
        {isDoctor && (
          <div className="w-full sm:w-auto">
            <Toggle checked={mineOnly} onChange={setMineOnly} label="Only my orders" />
          </div>
        )}
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={FlaskConical}
          title="No results outstanding"
          description="Tests ordered during consultations appear here until their report is uploaded."
          action={
            onOrderTest ? (
              <button type="button" className="btn-secondary h-9 px-4 text-xs" onClick={onOrderTest}>
                Order a test
              </button>
            ) : undefined
          }
        />
      ) : (
        <ul className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl border border-[var(--border-subtle)]" aria-label="Test orders awaiting results">
          {list.map((o) => {
            const overdue = isOverdue(o, today);
            const age = orderAgeDays(o, today);
            const canCancel = permissions.canWriteConsultation && isDoctorsOrder(o, user);
            return (
              <li key={o.id} className="flex flex-wrap items-center gap-3 px-3 py-3 sm:flex-nowrap sm:px-4">
                <Avatar name={o.patientName} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="truncate text-sm font-semibold text-[var(--text-primary)]">{o.testName}</span>
                    {overdue ? (
                      <Pill tone="rose">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" /> Overdue · {age} days
                      </Pill>
                    ) : (
                      <Pill tone="amber">{age === 0 ? 'Ordered today' : `${age} day${age === 1 ? '' : 's'} waiting`}</Pill>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                    <Link href={`/patients/${o.patientId}`} className="font-medium hover:underline">
                      {o.patientName}
                    </Link>{' '}
                    · {o.orderedBy} · {formatDateShort(o.orderedDate)}
                  </p>
                </div>
                <div className="flex w-full shrink-0 flex-wrap items-center justify-end gap-1.5 sm:w-auto">
                  {confirmId === o.id ? (
                    <>
                      <span className="text-xs font-medium text-rose-700 dark:text-rose-300">Cancel this order?</span>
                      <button type="button" className="btn-secondary h-8 px-3 text-xs" onClick={() => setConfirmId(null)}>
                        Keep
                      </button>
                      <button
                        type="button"
                        className="inline-flex h-8 items-center rounded-full bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700"
                        onClick={() => cancel(o)}
                      >
                        Cancel order
                      </button>
                    </>
                  ) : (
                    <>
                      {overdue && canMessage && (
                        <Link
                          href={`/messages?patient=${o.patientId}`}
                          className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                        >
                          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" /> Message
                        </Link>
                      )}
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => setConfirmId(o.id)}
                          aria-label={`Cancel ${o.testName} for ${o.patientName}`}
                          className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" /> Cancel
                        </button>
                      )}
                      {permissions.canUploadReports && (
                        <button type="button" className="btn-primary h-8 gap-1.5 px-3 text-xs" onClick={() => onUpload(o)}>
                          <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" /> Upload result
                        </button>
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
