'use client';

/** D2 · Records vault home, reports, report viewer and unified search. */

import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  ClipboardList,
  Download,
  FileArchive,
  FolderHeart,
  FolderOpen,
  HeartPulse,
  Hourglass,
  Link2,
  Lock,
  MessageCircle,
  Minus,
  Pill as PillIcon,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Upload,
  ZoomIn,
  type LucideIcon,
} from 'lucide-react';
import type { ClinicReport, TestOrder } from '@/types/clinic';
import { useClinic } from '@/context/ClinicContext';
import { TODAY } from '@/lib/seed';
import { usePatientApp } from '../core/PatientAppContext';
import { useRouter } from '../core/router';
import { dayLabel, longDate } from '../core/format';
import {
  ActiveProfileBanner,
  Banner,
  Button,
  Card,
  Chip,
  ChipRow,
  EmptyState,
  IconButton,
  IconTile,
  ListGroup,
  ListRow,
  Pill,
  ProfileSwitcher,
  Screen,
  SearchBar,
  SectionHeader,
  Sheet,
  Skeleton,
  SkeletonList,
  cx,
  type Tint,
} from '../core/ui';
import { KIND_LABEL, labValuesFor, REPORT_ICON, REPORT_TINT, useRecordIndex, type RecordEntry } from './records-shared';
import { sizeLabel } from './visits-shared';

/* ------------------------------------------------------------------ */
/* Vault home (tab root)                                               */
/* ------------------------------------------------------------------ */

function RecordRow({ e, onPress }: { e: RecordEntry; onPress: () => void }) {
  return (
    <ListRow
      icon={e.icon}
      tint={e.tint}
      title={e.title}
      subtitle={e.subtitle}
      meta={dayLabel(e.date) === 'Today' || dayLabel(e.date) === 'Yesterday' ? dayLabel(e.date) : longDate(e.date)}
      badge={e.isNew}
      onPress={onPress}
    />
  );
}

function ZipSheet({ open, onClose, files, sizeKb, defaultStage = 'intro' }: { open: boolean; onClose: () => void; files: number; sizeKb: number; defaultStage?: 'intro' | 'preparing' | 'ready' }) {
  const router = useRouter();
  const [stage, setStage] = useState(defaultStage);
  useEffect(() => {
    if (stage !== 'preparing' || router.mode !== 'live') return;
    const h = window.setTimeout(() => setStage('ready'), 1400);
    return () => window.clearTimeout(h);
  }, [router.mode, stage]);
  return (
    <Sheet open={open} onClose={onClose} title="Download all records">
      <div className="flex items-center gap-3 rounded-2xl bg-[var(--pa-surface-2)] p-3">
        <IconTile icon={FileArchive} tint="sky" size={44} />
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-bold">CareDesk-records.zip</p>
          <p className="text-[14px] text-[var(--pa-text-2)]">
            {files} files · about {sizeLabel(sizeKb)}
          </p>
        </div>
        {stage === 'ready' && <Check className="h-6 w-6 text-[var(--pa-success)]" aria-label="Ready" />}
      </div>
      <p className="mt-3 text-[14px] leading-relaxed text-[var(--pa-text-2)]">Reports, visit summaries, prescriptions and your uploads, as PDFs. Keep the file somewhere safe — it holds health information.</p>
      {stage === 'preparing' && (
        <div className="mt-4" role="status" aria-live="polite">
          <div className="h-2 overflow-hidden rounded-full bg-[var(--pa-surface-2)]">
            <div className="pa-skeleton h-full w-2/3 rounded-full bg-[var(--pa-primary)]" />
          </div>
          <p className="mt-2 text-[13px] text-[var(--pa-text-3)]">Preparing your files…</p>
        </div>
      )}
      <div className="mt-4">
        {stage === 'ready' ? (
          <Button
            full
            icon={Download}
            onClick={() => {
              router.haptic('success');
              router.toast('Saved to Files', 'success');
              onClose();
            }}
          >
            Save ZIP to phone
          </Button>
        ) : (
          <Button full icon={FileArchive} loading={stage === 'preparing'} onClick={() => setStage('preparing')}>
            Prepare download
          </Button>
        )}
      </div>
    </Sheet>
  );
}

export function VaultView({ state, zip }: { state?: 'loading' | 'empty'; zip?: 'intro' | 'ready' }) {
  const app = usePatientApp();
  const router = useRouter();
  const index = useRecordIndex();
  const entries = state === 'empty' ? [] : index;
  const [zipOpen, setZipOpen] = useState(Boolean(zip));
  const reports = entries.filter((e) => e.kind === 'report');
  const newReports = reports.filter((e) => e.isNew);
  const pending = state ? [] : app.pendingTests;
  const pid = app.activeId;
  const logs = state === 'empty' ? 0 : app.healthLogs.filter((l) => l.patientId === pid).length;
  const shares = state === 'empty' ? 0 : app.shares.filter((s) => s.patientId === pid && !s.revoked && s.expiresOn >= TODAY).length;
  const remindersToday = state === 'empty' ? 0 : app.doseSlots(TODAY, pid).length;
  const sharingOff = !app.recordSharingAllowed(pid);

  const tiles: { key: string; label: string; icon: LucideIcon; tint: Tint; count: string; route: string; badge?: number }[] = [
    { key: 'reports', label: 'Reports', icon: REPORT_ICON.Lab, tint: 'sky', count: `${reports.length}`, route: 'reports', badge: newReports.length },
    { key: 'rx', label: 'Prescriptions', icon: PillIcon, tint: 'mint', count: sharingOff ? 'Off' : `${entries.filter((e) => e.kind === 'prescription').length}`, route: 'prescriptions' },
    { key: 'visits', label: 'Visit summaries', icon: ClipboardList, tint: 'lilac', count: sharingOff ? 'Off' : `${entries.filter((e) => e.kind === 'visit').length}`, route: 'visits' },
    { key: 'uploads', label: 'My uploads', icon: FolderOpen, tint: 'peach', count: `${entries.filter((e) => e.kind === 'upload').length}`, route: 'uploads' },
    { key: 'health', label: 'Health log', icon: HeartPulse, tint: 'lemon', count: `${logs}`, route: 'health-log' },
    { key: 'shares', label: 'Shared links', icon: Link2, tint: 'primary', count: `${shares} active`, route: 'shares' },
  ];

  return (
    <Screen
      title={app.t('records')}
      large
      tab="records"
      headerExtra={<ProfileSwitcher />}
      actions={
        <>
          <IconButton icon={Search} label="Search records" onClick={() => router.push('records-search')} />
          <IconButton icon={Upload} label="Add a document" onClick={() => router.push('add-document')} />
        </>
      }
      overlay={<ZipSheet open={zipOpen} onClose={() => setZipOpen(false)} files={entries.length + 1} sizeKb={entries.length * 210 + 60} defaultStage={zip === 'ready' ? 'ready' : 'intro'} />}
    >
      <ActiveProfileBanner />
      {state === 'loading' ? (
        <div className="space-y-3" role="status" aria-label="Loading">
          <Skeleton className="h-12 w-full" rounded="rounded-full" />
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-[104px]" rounded="rounded-[22px]" />
            ))}
          </div>
          <SkeletonList rows={3} />
        </div>
      ) : entries.length === 0 && logs === 0 ? (
        <EmptyState
          icon={FolderHeart}
          tint="mint"
          title="Your records will live here"
          body="Reports and prescriptions from the clinic appear on their own. You can also add old reports, prescriptions or your insurance card."
          action={
            <div className="space-y-2">
              <Button full icon={Upload} onClick={() => router.push('add-document')}>
                Upload your first document
              </Button>
              <Button full variant="ghost" onClick={() => router.push('health-log')}>
                Start a health log
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <button
            type="button"
            onClick={() => router.push('records-search')}
            className="flex h-12 w-full items-center gap-3 rounded-full border border-[var(--pa-border-strong)] bg-[var(--pa-surface)] px-4 text-left text-[16px] text-[var(--pa-text-3)]"
          >
            <Search className="h-5 w-5" aria-hidden="true" />
            Search reports, medicines, doctors
          </button>

          {newReports.length > 0 && (
            <Card tone="sky" className="mt-4" onClick={() => router.push(newReports[0].route.name, newReports[0].route.params)}>
              <span className="flex items-center gap-3">
                <IconTile icon={newReports[0].icon} tint="sky" size={44} className="bg-[var(--pa-surface)]" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-bold uppercase tracking-wide text-[var(--pa-ink-sky)]">{newReports.length === 1 ? 'New report' : `${newReports.length} new reports`}</span>
                  <span className="block truncate text-[16px] font-bold">{newReports[0].title}</span>
                  <span className="block text-[13px] text-[var(--pa-text-2)]">Added {dayLabel(newReports[0].date).toLowerCase()} · tap to view</span>
                </span>
                <ChevronRight className="h-5 w-5 text-[var(--pa-text-3)]" aria-hidden="true" />
              </span>
            </Card>
          )}
          {pending.length > 0 && (
            <Banner tone="lemon" icon={Hourglass} className="mt-3" title={`${pending[0].testName} — result pending`}>
              Your test is ordered. We’ll tell you when the result is ready.
            </Banner>
          )}

          <div className="mt-4 grid grid-cols-2 gap-3">
            {tiles.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => router.push(t.route)}
                className="relative flex min-h-[104px] flex-col justify-between rounded-[22px] border border-[var(--pa-border)] bg-[var(--pa-surface)] p-3.5 text-left shadow-[var(--pa-shadow)] active:scale-[0.98]"
              >
                <IconTile icon={t.icon} tint={t.tint} size={40} />
                <span className="mt-3 block">
                  <span className="block text-[15px] font-bold leading-tight">{t.label}</span>
                  <span className="block text-[13px] text-[var(--pa-text-2)]">{t.count}</span>
                </span>
                {t.badge ? <span className="absolute right-3 top-3 rounded-full bg-[var(--pa-primary)] px-2 py-0.5 text-[11px] font-bold text-[var(--pa-on-primary)]">{t.badge} new</span> : null}
              </button>
            ))}
          </div>

          {remindersToday > 0 && (
            <ListGroup className="mt-3">
              <ListRow icon={PillIcon} tint="mint" title="Today’s medicines" subtitle={`${remindersToday} dose${remindersToday === 1 ? '' : 's'} today · reminders on`} onPress={() => router.push('medicines', { patient: pid })} />
            </ListGroup>
          )}

          <SectionHeader title="Recent" action={entries.length > 5 ? 'Search all' : undefined} onAction={() => router.push('records-search')} />
          <ListGroup label="Recent records">
            {entries.slice(0, 5).map((e) => (
              <RecordRow key={`${e.kind}-${e.id}`} e={e} onPress={() => router.push(e.route.name, e.route.params)} />
            ))}
          </ListGroup>

          <ListGroup className="mt-4">
            <ListRow icon={Share2} tint="primary" title="Share records" subtitle="Time-limited link, email or clinic message" onPress={() => router.push('share')} />
            <ListRow icon={FileArchive} tint="neutral" title="Download all records" subtitle="One ZIP file you can keep" onPress={() => setZipOpen(true)} />
          </ListGroup>
          <p className="mt-4 flex gap-2 px-1 text-[13px] leading-relaxed text-[var(--pa-text-3)]">
            <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
            Stored encrypted. Only you, and people you choose to share with, can see these records.
          </p>
        </>
      )}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Reports list                                                        */
/* ------------------------------------------------------------------ */

function PendingCard({ t }: { t: TestOrder }) {
  return (
    <Card tone="lemon">
      <div className="flex items-start gap-3">
        <IconTile icon={Hourglass} tint="lemon" size={44} className="bg-[var(--pa-surface)]" />
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-bold leading-snug">{t.testName}</p>
          <p className="mt-0.5 text-[14px] leading-snug text-[var(--pa-text-2)]">Your test is ordered. We’ll tell you when the result is ready.</p>
          <p className="mt-1.5 text-[13px] text-[var(--pa-text-3)]">
            Ordered by {t.orderedBy} · {dayLabel(t.orderedDate)}
          </p>
        </div>
      </div>
    </Card>
  );
}

const SAMPLE_PENDING = (patientId: string, patientName: string): TestOrder => ({
  id: 'sample-to', patientId, patientName, testName: 'HbA1c & kidney function', doctorId: 'doc-1', orderedBy: 'Dr. Ananya Rao', orderedDate: TODAY, status: 'ordered',
});

export function ReportsView({ state, withPending }: { state?: 'loading' | 'empty'; withPending?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const [type, setType] = useState<'all' | ClinicReport['type']>('all');
  const list = state === 'empty' ? [] : app.reports;
  const pending = withPending ? [SAMPLE_PENDING(app.active.patient.id, app.active.patient.fullName), ...app.pendingTests] : state ? [] : app.pendingTests;
  const types = Array.from(new Set(list.map((r) => r.type)));
  const shown = list.filter((r) => type === 'all' || r.type === type);

  return (
    <Screen title="Reports" large back headerExtra={<ProfileSwitcher />}>
      <ActiveProfileBanner />
      {state === 'loading' ? (
        <SkeletonList rows={4} />
      ) : (
        <>
          {pending.length > 0 && (
            <section aria-label="Waiting for results" className="mb-2 space-y-3">
              {pending.map((t) => (
                <PendingCard key={t.id} t={t} />
              ))}
            </section>
          )}
          {list.length === 0 ? (
            <EmptyState icon={REPORT_ICON.Lab} tint="sky" title="No reports yet" body="When the clinic shares a lab result or scan, it appears here and we’ll send you a notification." />
          ) : (
            <>
              {types.length > 1 && (
                <ChipRow className="mb-1 mt-2" label="Filter by type">
                  <Chip selected={type === 'all'} onClick={() => setType('all')}>
                    All
                  </Chip>
                  {types.map((t) => (
                    <Chip key={t} selected={type === t} onClick={() => setType(t)}>
                      {t}
                    </Chip>
                  ))}
                </ChipRow>
              )}
              <ListGroup className="mt-3" label="Reports">
                {shown.map((r) => {
                  const isNew = app.isNewReport(r.id);
                  return (
                    <ListRow
                      key={r.id}
                      icon={REPORT_ICON[r.type]}
                      tint={REPORT_TINT[r.type]}
                      title={r.title}
                      subtitle={`${r.type}${r.orderedBy ? ` · ${r.orderedBy}` : ''}`}
                      meta={longDate(r.reportDate)}
                      trailing={isNew ? <Pill tone="primary">New</Pill> : <span className="text-[12px] font-semibold text-[var(--pa-text-3)]">Viewed</span>}
                      onPress={() => router.push('report', { id: r.id })}
                    />
                  );
                })}
              </ListGroup>
            </>
          )}
        </>
      )}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Report viewer                                                       */
/* ------------------------------------------------------------------ */

const FLAG: Record<'normal' | 'high' | 'low', { label: string; tone: Tint; icon: LucideIcon }> = {
  normal: { label: 'In range', tone: 'success', icon: Check },
  high: { label: 'Above', tone: 'warn', icon: ArrowUp },
  low: { label: 'Below', tone: 'warn', icon: ArrowDown },
};

/** Mock of the actual document page (paper is always white, like a real PDF). */
function DocPage({ report, patientName, clinicName }: { report: ClinicReport; patientName: string; clinicName: string }) {
  const rows = labValuesFor(report);
  const image = report.fileType === 'image' || report.type === 'Imaging';
  return (
    <div className="rounded-md bg-white p-4 text-[#1d2b29] shadow-[0_6px_24px_rgba(6,32,28,0.16)]" aria-hidden="true">
      <div className="flex items-center justify-between border-b-2 border-[#0d7f71] pb-2">
        <span className="text-[11px] font-black tracking-wide text-[#0d7f71]">{clinicName.toUpperCase()}</span>
        <span className="text-[8px] text-[#6b7c79]">{report.fileName}</span>
      </div>
      <p className="mt-2 text-[12px] font-bold">{report.title}</p>
      <div className="mt-1 grid grid-cols-2 gap-x-2 text-[8px] text-[#4f625f]">
        <span>Patient: {patientName}</span>
        <span>Date: {longDate(report.reportDate)}</span>
        <span>Ref: {report.orderedBy ?? '—'}</span>
        <span>Sample ID: {report.id.toUpperCase()}</span>
      </div>
      {image ? (
        <div className="mt-3 flex h-36 items-center justify-center rounded bg-gradient-to-br from-[#0d1a22] via-[#25343c] to-[#0d1a22]">
          <svg viewBox="0 0 120 100" className="h-28 opacity-80">
            <ellipse cx="42" cy="52" rx="22" ry="36" fill="#9fb3bd" opacity="0.35" />
            <ellipse cx="78" cy="52" rx="22" ry="36" fill="#9fb3bd" opacity="0.35" />
            <path d="M60 10 V92" stroke="#cfdbe0" strokeWidth="4" opacity="0.6" />
            {[22, 34, 46, 58, 70].map((y) => (
              <path key={y} d={`M24 ${y} Q60 ${y - 8} 96 ${y}`} stroke="#cfdbe0" strokeWidth="1.5" fill="none" opacity="0.45" />
            ))}
          </svg>
        </div>
      ) : (
        <table className="mt-3 w-full text-[8px]">
          <thead>
            <tr className="bg-[#eef5f3] text-left">
              <th className="px-1 py-1">Test</th>
              <th className="px-1 py-1">Result</th>
              <th className="px-1 py-1">Unit</th>
              <th className="px-1 py-1">Reference</th>
            </tr>
          </thead>
          <tbody>
            {(rows.length ? rows : [{ test: 'See attached findings', value: '—', unit: '', range: '', flag: 'normal' as const }]).map((r) => (
              <tr key={r.test} className="border-b border-[#e3ebe9]">
                <td className="px-1 py-1">{r.test}</td>
                <td className={cx('px-1 py-1 font-bold', r.flag !== 'normal' && 'text-[#9a5b00]')}>
                  {r.value}
                  {r.flag === 'high' ? ' H' : r.flag === 'low' ? ' L' : ''}
                </td>
                <td className="px-1 py-1">{r.unit}</td>
                <td className="px-1 py-1">{r.range}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="mt-3 space-y-1">
        {[90, 75, 82].map((w) => (
          <div key={w} className="h-1 rounded bg-[#e6eeec]" style={{ width: `${w}%` }} />
        ))}
      </div>
      <p className="mt-3 text-right text-[8px] italic text-[#6b7c79]">Verified · {report.uploadedBy}</p>
    </div>
  );
}

export function ReportView({ report, markNew }: { report?: ClinicReport; markNew?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const [zoom, setZoom] = useState(1);
  const [wasNew] = useState(() => (report ? markNew ?? app.isNewReport(report.id) : false));
  const id = report?.id;
  const { markReportViewed } = app;
  const live = router.mode === 'live';
  useEffect(() => {
    if (!id || !live) return;
    const h = window.setTimeout(() => markReportViewed(id), 600);
    return () => window.clearTimeout(h);
  }, [id, live, markReportViewed]);

  if (!report) {
    return (
      <Screen title="Report" back>
        <EmptyState icon={REPORT_ICON.Other} tint="neutral" title="We couldn’t open this report" body="It may no longer be shared with you. Ask the clinic if you need it." />
      </Screen>
    );
  }
  const rows = labValuesFor(report);
  const patient = app.profileOf(report.patientId)?.patient.fullName ?? report.patientName;
  const download = () => {
    router.haptic('success');
    router.toast(`${report.title} saved to your phone`, 'success');
  };

  return (
    <Screen
      title={report.title}
      back
      actions={<IconButton icon={Download} label="Download report" onClick={download} />}
      footer={
        <Button full icon={Share2} onClick={() => router.push('share', { items: `report:${report.id}` })}>
          Share securely
        </Button>
      }
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <Pill tone={REPORT_TINT[report.type]} icon={REPORT_ICON[report.type]}>
          {report.type}
        </Pill>
        {wasNew && <Pill tone="primary">New</Pill>}
        <span className="text-[13px] text-[var(--pa-text-2)]">{longDate(report.reportDate)}</span>
      </div>
      <h1 className="mt-2 text-[24px] font-bold leading-tight">{report.title}</h1>
      <p className="text-[14px] text-[var(--pa-text-2)]">
        {report.orderedBy ? `Ordered by ${report.orderedBy}` : 'Shared by the clinic'} · {sizeLabel(report.sizeKb)} {report.fileType.toUpperCase()}
      </p>

      {/* document */}
      <div className="relative mt-4 overflow-hidden rounded-[22px] bg-[var(--pa-surface-2)] p-4">
        <div className="pa-scroll max-h-[340px] overflow-auto">
          <div style={{ zoom }}>
            <DocPage report={report} patientName={patient} clinicName={app.clinic.name} />
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[13px] text-[var(--pa-text-2)]">
            <ZoomIn className="h-4 w-4" aria-hidden="true" />
            Pinch to zoom · Page 1 of 1
          </span>
          <span className="flex gap-1">
            <IconButton icon={Minus} label="Zoom out" tone="surface" disabled={zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z - 0.5))} className="disabled:opacity-40" />
            <IconButton icon={Plus} label="Zoom in" tone="surface" disabled={zoom >= 2} onClick={() => setZoom((z) => Math.min(2, z + 0.5))} className="disabled:opacity-40" />
          </span>
        </div>
      </div>

      {/* values */}
      {rows.length > 0 && (
        <>
          <SectionHeader title="Your values" />
          <Card padded={false}>
            <table className="w-full text-left">
              <caption className="sr-only">Test results with normal ranges</caption>
              <thead>
                <tr className="text-[12px] font-bold text-[var(--pa-text-3)]">
                  <th scope="col" className="px-4 pb-1.5 pt-3">
                    Test
                  </th>
                  <th scope="col" className="pb-1.5 pt-3 text-right">
                    Result
                  </th>
                  <th scope="col" className="px-4 pb-1.5 pt-3 text-right">
                    <span className="sr-only">Status</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const f = FLAG[r.flag];
                  return (
                    <tr key={r.test} className="border-t border-[var(--pa-border)] align-top">
                      <th scope="row" className="px-4 py-3 text-[15px] font-semibold leading-snug">
                        {r.test}
                        <span className="mt-0.5 block text-[13px] font-normal text-[var(--pa-text-3)]">
                          Normal: {r.range} {r.unit}
                        </span>
                      </th>
                      <td className="py-3 text-right text-[17px] font-bold tabular-nums">
                        {r.value}
                        <span className="block text-[12px] font-semibold text-[var(--pa-text-3)]">{r.unit}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Pill tone={f.tone} icon={f.icon}>
                          {f.label}
                        </Pill>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
          <p className="mt-2 px-1 text-[13px] leading-relaxed text-[var(--pa-text-3)]">Values are copied from the report so they’re easier to read. A value outside the range isn’t always a problem — your doctor will explain.</p>
        </>
      )}

      {report.notes && (
        <>
          <SectionHeader title="Note from your doctor" />
          <Card tone="mint">
            <p className="text-[16px] leading-relaxed">{report.notes}</p>
            <p className="mt-2 text-[13px] text-[var(--pa-text-2)]">{report.orderedBy ?? report.uploadedBy}</p>
          </Card>
        </>
      )}

      <SectionHeader title="More" />
      <ListGroup>
        <ListRow icon={MessageCircle} tint="primary" title="Ask about this report" subtitle="Message the clinic with the report attached" onPress={() => router.push('new-message', { topic: 'report', about: report.title })} />
        <ListRow icon={Download} tint="primary" title="Download" subtitle={`${report.fileType.toUpperCase()} · ${sizeLabel(report.sizeKb)}`} onPress={download} />
        <ListRow icon={Link2} tint="primary" title="Shared links & access log" onPress={() => router.push('shares')} />
      </ListGroup>
      <p className="mt-4 flex gap-2 px-1 text-[13px] leading-relaxed text-[var(--pa-text-3)]">
        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        Added by the clinic. Clinic records can’t be edited in the app.
      </p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Unified search                                                      */
/* ------------------------------------------------------------------ */

const KIND_FILTERS: { value: 'all' | RecordEntry['kind']; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'report', label: 'Reports' },
  { value: 'prescription', label: 'Prescriptions' },
  { value: 'visit', label: 'Visits' },
  { value: 'upload', label: 'My uploads' },
];

export function RecordsSearchView({ initialQuery = '', patientId }: { initialQuery?: string; patientId?: string }) {
  const router = useRouter();
  const app = usePatientApp();
  const index = useRecordIndex(patientId);
  const [q, setQ] = useState(initialQuery);
  const [kind, setKind] = useState<'all' | RecordEntry['kind']>('all');
  const needle = q.trim().toLowerCase();
  const results = index.filter((e) => (kind === 'all' || e.kind === kind) && (!needle || `${e.title} ${e.subtitle} ${e.keywords}`.toLowerCase().includes(needle)));
  const suggestions = ['Blood test', 'Metformin', 'Dr. Ananya Rao', 'Insurance', 'Spirometry'];
  const who = app.profileOf(patientId ?? app.activeId);

  return (
    <Screen title="Search records" back>
      <SearchBar value={q} onChange={setQ} placeholder="Search reports, medicines, doctors" autoFocus={router.mode === 'live'} />
      <ChipRow className="mt-3" label="Filter by type">
        {KIND_FILTERS.map((f) => (
          <Chip key={f.value} selected={kind === f.value} onClick={() => setKind(f.value)}>
            {f.label}
          </Chip>
        ))}
      </ChipRow>
      {who && who.kind !== 'self' && <p className="mt-3 text-[13px] font-semibold text-[var(--pa-text-2)]">Searching {who.patient.fullName}’s records</p>}
      {!needle && kind === 'all' ? (
        <>
          <SectionHeader title="Try searching for" />
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <Chip key={s} icon={Search} onClick={() => setQ(s)}>
                {s}
              </Chip>
            ))}
          </div>
          <SectionHeader title="Recently added" />
          <ListGroup>
            {index.slice(0, 4).map((e) => (
              <RecordRow key={`${e.kind}-${e.id}`} e={e} onPress={() => router.push(e.route.name, e.route.params)} />
            ))}
          </ListGroup>
        </>
      ) : results.length === 0 ? (
        <EmptyState icon={Search} tint="neutral" title={`Nothing found${needle ? ` for “${q.trim()}”` : ''}`} body="Check the spelling, or try a doctor’s name, a medicine or a test like “sugar”." />
      ) : (
        <>
          <p className="mb-2 mt-4 px-1 text-[13px] font-semibold text-[var(--pa-text-3)]" role="status" aria-live="polite">
            {results.length} result{results.length === 1 ? '' : 's'}
          </p>
          <ListGroup label="Results">
            {results.map((e) => (
              <ListRow
                key={`${e.kind}-${e.id}`}
                icon={e.icon}
                tint={e.tint}
                title={e.title}
                subtitle={`${KIND_LABEL[e.kind]} · ${longDate(e.date)}`}
                badge={e.isNew}
                onPress={() => router.push(e.route.name, e.route.params)}
              />
            ))}
          </ListGroup>
        </>
      )}
    </Screen>
  );
}

/** Uses clinic data directly so the gallery can show a report for any profile. */
export function useAnyReport(id?: string) {
  const { reports } = useClinic();
  return reports.find((r) => r.id === id && r.visibleToPatient);
}
