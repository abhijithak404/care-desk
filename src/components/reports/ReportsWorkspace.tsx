'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { AlertTriangle, ClipboardCheck, FlaskConical, Share2, UploadCloud } from 'lucide-react';
import { PageFrame } from '@/components/workspace/WorkspaceProvider';
import { Card, PageHeader, Segmented, StatTile } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { startOfWeekISO } from '@/lib/dates';
import type { TestOrder } from '@/types/clinic';
import { ReviewQueue } from './ReviewQueue';
import { AwaitingResults } from './AwaitingResults';
import { ReportsLibrary } from './ReportsLibrary';
import { UploadReportDialog, UploadPrefill } from './UploadReportDialog';
import { ReportViewer } from './ReportViewer';
import { OrderTestDialog } from './OrderTestDialog';
import { isDoctorsOrder, isDoctorsReport, isOverdue } from './report-utils';

type Tab = 'review' | 'awaiting' | 'library';
const TABS: Tab[] = ['review', 'awaiting', 'library'];

export function ReportsWorkspace() {
  return (
    <PageFrame>
      <ReportsContent />
    </PageFrame>
  );
}

function ReportsContent() {
  const { user, today, reports, testOrders, permissions } = useClinic();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tabParam = searchParams.get('tab') as Tab | null;
  const defaultTab: Tab = permissions.canReviewReports ? 'review' : 'awaiting';
  const tab: Tab = tabParam && TABS.includes(tabParam) ? tabParam : defaultTab;
  const reportParam = searchParams.get('r');
  const uploadParam = searchParams.get('upload') === '1';
  const patientParam = searchParams.get('patient');

  const [upload, setUpload] = useState<{ open: boolean; prefill?: UploadPrefill }>({ open: false });
  const [orderOpen, setOrderOpen] = useState(false);

  const setParams = useCallback(
    (patch: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(patch).forEach(([k, v]) => (v === null ? params.delete(k) : params.set(k, v)));
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const isDoctor = user?.role === 'doctor';
  const reviewList = useMemo(
    () =>
      reports
        .filter((r) => r.status === 'uploaded' && (!isDoctor || isDoctorsReport(r, testOrders, user)))
        .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)),
    [isDoctor, reports, testOrders, user]
  );
  const openOrders = useMemo(() => testOrders.filter((o) => o.status === 'ordered'), [testOrders]);
  const scopedOrders = isDoctor ? openOrders.filter((o) => isDoctorsOrder(o, user)) : openOrders;
  const overdueCount = scopedOrders.filter((o) => isOverdue(o, today)).length;
  const uploadedToday = reports.filter((r) => r.uploadedAt === today).length;
  const weekStart = startOfWeekISO(today);
  const sharedThisWeek = reports.filter((r) => r.status === 'shared' && r.uploadedAt >= weekStart).length;

  const canUpload = permissions.canUploadReports;
  const uploadOpen = canUpload && (upload.open || uploadParam);
  const uploadPrefill = upload.open ? upload.prefill : { patientId: patientParam ?? undefined };

  const closeUpload = () => {
    setUpload({ open: false });
    if (uploadParam || patientParam) setParams({ upload: null, patient: null });
  };

  const openViewer = (id: string) => setParams({ r: id });
  const startUpload = (order?: TestOrder) =>
    setUpload({ open: true, prefill: order ? { orderId: order.id, patientId: order.patientId } : undefined });

  return (
    <div>
      <PageHeader
        eyebrow="Clinical documents"
        title="Reports & documents"
        description="Lab results, scans and documents — reviewed by a doctor before patients see them."
        actions={
          <>
            {permissions.canWriteConsultation && (
              <button type="button" className="btn-secondary h-10 gap-1.5 px-4 text-sm" onClick={() => setOrderOpen(true)}>
                <FlaskConical className="h-4 w-4" aria-hidden="true" /> Order a test
              </button>
            )}
            {canUpload && (
              <button type="button" className="btn-primary h-10 gap-1.5 px-4 text-sm" onClick={() => startUpload()}>
                <UploadCloud className="h-4 w-4" aria-hidden="true" /> Upload report
              </button>
            )}
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile
          label="Awaiting review"
          value={reviewList.length}
          hint={isDoctor ? 'From tests you ordered' : 'Uploaded, not yet reviewed'}
          icon={ClipboardCheck}
          tone="amber"
        />
        <StatTile
          label="Overdue results"
          value={overdueCount}
          hint={`Ordered over 3 days ago · ${scopedOrders.length} pending`}
          icon={AlertTriangle}
          tone={overdueCount ? 'rose' : 'slate'}
        />
        <StatTile label="Uploaded today" value={uploadedToday} hint="Across all patients" icon={UploadCloud} tone="sky" />
        <StatTile label="Shared this week" value={sharedThisWeek} hint="Visible in the patient app" icon={Share2} tone="brand" />
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Reports view"
            value={tab}
            onChange={(t) => setParams({ tab: t })}
            options={[
              { value: 'review', label: 'To review', count: reviewList.length },
              { value: 'awaiting', label: 'Awaiting results', count: scopedOrders.length },
              { value: 'library', label: 'Library', count: reports.length },
            ]}
          />
        </div>
        <div role="tabpanel" aria-label={tab === 'review' ? 'To review' : tab === 'awaiting' ? 'Awaiting results' : 'Library'}>
          {tab === 'review' && <ReviewQueue reports={reviewList} onOpen={openViewer} />}
          {tab === 'awaiting' && (
            <AwaitingResults
              orders={openOrders}
              onUpload={(o) => startUpload(o)}
              onOrderTest={permissions.canWriteConsultation ? () => setOrderOpen(true) : undefined}
            />
          )}
          {tab === 'library' && <ReportsLibrary onOpen={openViewer} onUpload={canUpload ? () => startUpload() : undefined} />}
        </div>
      </Card>

      {canUpload && <UploadReportDialog open={uploadOpen} onClose={closeUpload} prefill={uploadPrefill} />}
      <ReportViewer reportId={reportParam} onClose={() => setParams({ r: null })} />
      {permissions.canWriteConsultation && <OrderTestDialog open={orderOpen} onClose={() => setOrderOpen(false)} />}
    </div>
  );
}
