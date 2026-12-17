'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, FilePlus2 } from 'lucide-react';
import { Avatar, EmptyState } from '@/components/ui/primitives';
import { useBilling } from '@/context/BillingContext';
import { useClinic } from '@/context/ClinicContext';
import { computeTotals } from '@/lib/billing';
import { formatDateShort, formatTime12 } from '@/lib/dates';
import type { Appointment } from '@/types/clinic';
import { ShowMore } from './billing-ui';

const PAGE = 40;

export function UnbilledTab() {
  const { today } = useClinic();
  const { unbilledAppointments, suggestLinesForAppointment, money, billingSettings } = useBilling();
  const [limit, setLimit] = useState(PAGE);

  const todayList = useMemo(() => unbilledAppointments.filter((a) => a.date === today), [today, unbilledAppointments]);
  const earlier = useMemo(() => unbilledAppointments.filter((a) => a.date !== today), [today, unbilledAppointments]);

  const suggestedTotal = (id: string) =>
    computeTotals({ lines: suggestLinesForAppointment(id), discountType: 'amount', discountValue: 0 }, [], billingSettings.roundToRupee).total;

  if (unbilledAppointments.length === 0) {
    return (
      <EmptyState
        icon={CheckCircle2}
        title="Everything is billed"
        description="Completed visits without an invoice will appear here."
      />
    );
  }

  const earlierVisible = earlier.slice(0, Math.max(0, limit - todayList.length));

  return (
    <div className="space-y-6">
      <Group title="Today" empty="No unbilled visits from today." list={todayList} total={suggestedTotal} money={money} showDate={false} />
      {earlier.length > 0 && (
        <div>
          <Group title="Earlier" list={earlierVisible} count={earlier.length} total={suggestedTotal} money={money} showDate />
          <ShowMore
            shown={earlierVisible.length}
            total={earlier.length}
            onMore={() => setLimit((l) => l + PAGE)}
            noun="earlier visits"
          />
        </div>
      )}
    </div>
  );
}

function Group({
  title,
  list,
  count,
  empty,
  total,
  money,
  showDate,
}: {
  title: string;
  list: Appointment[];
  count?: number;
  empty?: string;
  total: (id: string) => number;
  money: (n: number) => string;
  showDate: boolean;
}) {
  return (
    <section aria-label={title}>
      <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
        {title}
        <span className="rounded-full bg-[var(--bg-muted)] px-1.5 text-[10px] tabular-nums">{count ?? list.length}</span>
      </h3>
      {list.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[var(--border-subtle)] px-4 py-5 text-center text-xs text-[var(--text-muted)]">{empty}</p>
      ) : (
        <ul className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl border border-[var(--border-subtle)]">
          {list.map((a) => (
            <li key={a.id} className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="w-20 shrink-0 text-xs text-[var(--text-secondary)] tabular-nums">
                  {showDate && <p className="font-semibold text-[var(--text-primary)]">{formatDateShort(a.date)}</p>}
                  <p className={showDate ? '' : 'font-semibold text-[var(--text-primary)]'}>{formatTime12(a.startTime)}</p>
                </div>
                <Avatar name={a.patientName} size={32} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{a.patientName}</p>
                  <p className="truncate text-xs text-[var(--text-secondary)]">
                    {a.type} · {a.doctorName}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                <span className="text-right text-xs text-[var(--text-secondary)]">
                  Suggested
                  <span className="block text-sm font-semibold text-[var(--text-primary)] tabular-nums">{money(total(a.id))}</span>
                </span>
                <Link
                  href={`/billing/new?appointment=${a.id}`}
                  className="btn-primary h-9 gap-1.5 px-3.5 text-xs"
                  aria-label={`Create invoice for ${a.patientName}, ${a.type} on ${formatDateShort(a.date)}`}
                >
                  <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" /> Create invoice
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
