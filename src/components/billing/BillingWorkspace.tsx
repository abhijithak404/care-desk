'use client';

import React, { useCallback, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { AlertTriangle, Download, FilePlus2, HandCoins, Receipt, Wallet } from 'lucide-react';
import { PageFrame } from '@/components/workspace/WorkspaceProvider';
import { Card, PageHeader, Segmented, StatTile } from '@/components/ui/primitives';
import { useBilling } from '@/context/BillingContext';
import { useClinic } from '@/context/ClinicContext';
import { round2 } from '@/lib/billing';
import { InvoicesTab, exportInvoicesCsv } from './InvoicesTab';
import { UnbilledTab } from './UnbilledTab';
import { PaymentsTab } from './PaymentsTab';
import { DayCloseTab } from './DayCloseTab';

type Tab = 'invoices' | 'unbilled' | 'payments' | 'close';
const TABS: Tab[] = ['invoices', 'unbilled', 'payments', 'close'];
const TAB_LABEL: Record<Tab, string> = { invoices: 'Invoices', unbilled: 'Ready to bill', payments: 'Payments', close: 'Day close' };

export function BillingWorkspace() {
  return (
    <PageFrame access={(p) => p.canBill}>
      <BillingContent />
    </PageFrame>
  );
}

function BillingContent() {
  const { today } = useClinic();
  const { rows, unbilledAppointments, daySummary, money, payments, billingSettings } = useBilling();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tabParam = searchParams.get('tab') as Tab | null;
  const tab: Tab = tabParam && TABS.includes(tabParam) ? tabParam : 'invoices';

  const setTab = useCallback(
    (t: Tab) => {
      const params = new URLSearchParams(searchParams.toString());
      if (t === 'invoices') params.delete('tab');
      else params.set('tab', t);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const todaySummary = daySummary(today);
  const stats = useMemo(() => {
    let outstanding = 0;
    let overdueCount = 0;
    let overdueAmount = 0;
    for (const r of rows) {
      if (r.status === 'unpaid' || r.status === 'partially_paid' || r.status === 'overdue') outstanding += r.totals.balance;
      if (r.status === 'overdue') {
        overdueCount += 1;
        overdueAmount += r.totals.balance;
      }
    }
    return { outstanding: round2(outstanding), overdueCount, overdueAmount: round2(overdueAmount) };
  }, [rows]);
  const unbilledToday = unbilledAppointments.filter((a) => a.date === today).length;
  const paymentsToday = todaySummary.payments.filter((p) => p.kind === 'payment').length;

  return (
    <div className="min-w-0">
      <PageHeader
        eyebrow="Front desk"
        title="Billing"
        description="Invoices, payments and the daily cash count."
        actions={
          <>
            <button
              type="button"
              className="btn-secondary h-10 gap-1.5 px-4 text-sm"
              onClick={() => exportInvoicesCsv(rows, `invoices-${today}`, billingSettings.currency)}
              disabled={rows.length === 0}
            >
              <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
            </button>
            <Link href="/billing/new" className="btn-primary h-10 gap-1.5 px-4 text-sm">
              <FilePlus2 className="h-4 w-4" aria-hidden="true" /> New invoice
            </Link>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile
          label="Collected today"
          value={money(todaySummary.net)}
          hint={`${paymentsToday} payment${paymentsToday === 1 ? '' : 's'}${todaySummary.refunds > 0 ? ` · ${money(todaySummary.refunds)} refunded` : ''}`}
          icon={Wallet}
          tone="brand"
        />
        <StatTile label="Outstanding" value={money(stats.outstanding)} hint="Unpaid and part-paid balances" icon={HandCoins} tone="sky" />
        <StatTile
          label="Overdue"
          value={stats.overdueCount}
          hint={stats.overdueCount ? `${money(stats.overdueAmount)} past due` : 'Nothing past due'}
          icon={AlertTriangle}
          tone={stats.overdueCount ? 'rose' : 'slate'}
        />
        <StatTile
          label="Ready to bill"
          value={unbilledAppointments.length}
          hint={unbilledToday ? `${unbilledToday} from today` : 'Completed visits without an invoice'}
          icon={Receipt}
          tone={unbilledAppointments.length ? 'amber' : 'slate'}
        />
      </div>

      <Card className="min-w-0">
        <div className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Billing view"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'invoices', label: 'Invoices', count: rows.length },
              { value: 'unbilled', label: 'Ready to bill', count: unbilledAppointments.length },
              { value: 'payments', label: 'Payments', count: payments.length },
              { value: 'close', label: 'Day close' },
            ]}
          />
        </div>
        <div role="tabpanel" aria-label={TAB_LABEL[tab]} className="min-w-0">
          {tab === 'invoices' && <InvoicesTab />}
          {tab === 'unbilled' && <UnbilledTab />}
          {tab === 'payments' && <PaymentsTab />}
          {tab === 'close' && <DayCloseTab />}
        </div>
      </Card>
    </div>
  );
}
