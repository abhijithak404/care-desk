'use client';

import React, { useCallback, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Clock, Hourglass, Megaphone, Stethoscope, Timer, Tv, UserPlus } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { PageFrame, useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { PageHeader, StatTile } from '@/components/ui/primitives';
import { formatTime12, minutesToTime } from '@/lib/dates';
import {
  BoardItem,
  buildColumns,
  ColumnId,
  COLUMN_LABEL,
  COLUMN_ORDER,
  estimateWait,
  filterColumns,
  formatMinutes,
  minutesOfDay,
  NEXT_COLUMN,
  PriorityTag,
  waitedSince,
} from './queue-model';
import { QueueCard, QueueCardActions } from './QueueCard';
import { QueueColumn } from './QueueColumn';
import { DoctorFilter, DoctorLanes } from './QueueToolbar';
import { useNow } from './useNow';

const DONE_PREVIEW = 5;

export function QueueView() {
  return (
    <PageFrame>
      <QueueBoard />
    </PageFrame>
  );
}

function QueueBoard() {
  const {
    user,
    doctors,
    patients,
    todayAppointments,
    queue,
    settings,
    permissions,
    updateAppointmentStatus,
    callNextPatient,
    startQueueConsult,
    completeQueueConsult,
    moveQueueEntry,
    setQueuePriority,
    clearDoctorDelay,
    pushToast,
  } = useClinic();
  const workspace = useWorkspace();
  const now = useNow(30_000);

  const isDoctorRole = user?.role === 'doctor';
  const canManage = permissions.canManageQueue;
  const [selected, setSelected] = useState<string | null>(() =>
    isDoctorRole && user?.doctorId && doctors.some((d) => d.id === user.doctorId) ? user.doctorId : null
  );
  const [showAllDone, setShowAllDone] = useState(false);
  const [dragging, setDragging] = useState<BoardItem | null>(null);
  const dragRef = useRef<BoardItem | null>(null);

  const allColumns = useMemo(() => buildColumns(todayAppointments, queue, doctors), [todayAppointments, queue, doctors]);
  const columns = useMemo(() => filterColumns(allColumns, selected), [allColumns, selected]);
  const doctorById = useMemo(() => new Map(doctors.map((d) => [d.id, d])), [doctors]);
  const allergiesById = useMemo(() => new Map(patients.map((p) => [p.id, p.allergies ?? []])), [patients]);
  const laneDoctors = selected ? doctors.filter((d) => d.id === selected) : doctors;
  const selectedDoctor = selected ? doctorById.get(selected) : undefined;

  /* ---------------- Stats ---------------- */
  const waits = columns.waiting.map((w) => waitedSince(w.arrivedAt, now)).filter((m): m is number => m !== null);
  const avgWait = waits.length ? Math.round(waits.reduce((s, m) => s + m, 0) / waits.length) : 0;
  const longestWait = waits.length ? Math.max(...waits) : 0;
  const longestTone = longestWait >= settings.waitRedMin ? 'rose' : longestWait >= settings.waitAmberMin ? 'amber' : 'slate';

  /* ---------------- Actions ---------------- */
  const appointmentOf = useCallback(
    (item: BoardItem) => item.appointment ?? todayAppointments.find((a) => a.id === item.key),
    [todayAppointments]
  );

  const actions: QueueCardActions = useMemo(
    () => ({
      checkIn: (item) => updateAppointmentStatus(item.key, 'waiting'),
      noShow: (item) => updateAppointmentStatus(item.key, 'no_show'),
      tooEarlyForNoShow: (item, inMin) =>
        pushToast({
          title: 'Too early for a no-show',
          description: `${item.patientName} can be marked as a no-show ${settings.noShowGraceMin} min after ${formatTime12(item.appointmentTime)} (in ${formatMinutes(inMin)}).`,
          variant: 'info',
        }),
      start: (item) => {
        const apt = appointmentOf(item);
        if (isDoctorRole && apt) workspace.openConsultation(apt);
        else if (item.entry) startQueueConsult(item.entry.id);
        else updateAppointmentStatus(item.key, 'in_consultation');
      },
      complete: (item) => {
        const apt = appointmentOf(item);
        if (isDoctorRole && apt) workspace.openConsultation(apt);
        else if (item.entry) completeQueueConsult(item.entry.id);
        else updateAppointmentStatus(item.key, 'completed');
      },
      move: (item, direction) => {
        if (item.entry) moveQueueEntry(item.entry.id, direction);
      },
      prioritise: (item, tag: PriorityTag | null) => {
        if (!item.entry) return;
        if (tag) setQueuePriority(item.entry.id, 'high', tag);
        else setQueuePriority(item.entry.id, 'normal');
      },
      open: (item) => workspace.openAppointment(item.key),
    }),
    [
      appointmentOf,
      completeQueueConsult,
      isDoctorRole,
      moveQueueEntry,
      pushToast,
      setQueuePriority,
      settings.noShowGraceMin,
      startQueueConsult,
      updateAppointmentStatus,
      workspace,
    ]
  );

  const callNext = (doctorId: string) => {
    if (isDoctorRole) {
      const busy = allColumns.consult.find((c) => c.doctorId === doctorId);
      const next = allColumns.waiting.find((w) => w.doctorId === doctorId);
      const apt = (busy ?? next) && appointmentOf((busy ?? next) as BoardItem);
      if (apt) {
        workspace.openConsultation(apt);
        return;
      }
    }
    callNextPatient(doctorId);
  };

  /* ---------------- Drag and drop ---------------- */
  const onDragStart = (item: BoardItem, e: React.DragEvent) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', item.tokenNo);
    dragRef.current = item;
    setDragging(item);
  };
  const onDragEnd = () => {
    dragRef.current = null;
    setDragging(null);
  };

  const dropStateFor = (col: ColumnId): 'idle' | 'valid' | 'invalid' | 'self' => {
    if (!dragging) return 'idle';
    if (dragging.column === col) return 'self';
    return NEXT_COLUMN[dragging.column] === col ? 'valid' : 'invalid';
  };

  const handleColumnDrop = (col: ColumnId) => {
    const item = dragRef.current;
    onDragEnd();
    if (!item || item.column === col) return;
    if (!canManage) return;
    if (NEXT_COLUMN[item.column] !== col) {
      pushToast({
        title: `Can’t move ${item.tokenNo} to ${COLUMN_LABEL[col]}`,
        description: 'Patients move one step at a time: Expected → Waiting → In consultation → Done.',
        variant: 'warning',
      });
      return;
    }
    if (col === 'waiting') actions.checkIn(item);
    else if (col === 'consult') actions.start(item);
    else if (col === 'done') actions.complete(item);
  };

  const handleReorderDrop = (target: BoardItem) => {
    const src = dragRef.current;
    if (src && src.column !== 'waiting') {
      handleColumnDrop('waiting');
      return;
    }
    onDragEnd();
    if (!src || src.key === target.key) return;
    if (src.doctorId !== target.doctorId) {
      pushToast({
        title: 'Different doctor',
        description: `${src.tokenNo} is in ${src.doctorName}’s queue. Reorder within the same doctor’s list.`,
        variant: 'warning',
      });
      return;
    }
    if (!src.entry) return;
    const list = allColumns.waiting.filter((w) => w.doctorId === src.doctorId);
    const from = list.findIndex((w) => w.key === src.key);
    const to = list.findIndex((w) => w.key === target.key);
    if (from < 0 || to < 0 || from === to) return;
    const direction = to < from ? 'up' : 'down';
    for (let i = 0; i < Math.abs(to - from); i++) moveQueueEntry(src.entry.id, direction);
    pushToast({
      title: `Moved ${src.tokenNo} to position ${to + 1}`,
      description: `${src.patientName} · ${src.doctorName}`,
      variant: 'info',
    });
  };

  /* ---------------- Render helpers ---------------- */
  const waitingPositions = useMemo(() => {
    const pos = new Map<string, { index: number; total: number }>();
    const byDoc = new Map<string, BoardItem[]>();
    allColumns.waiting.forEach((w) => byDoc.set(w.doctorId, [...(byDoc.get(w.doctorId) ?? []), w]));
    byDoc.forEach((list) => list.forEach((w, i) => pos.set(w.key, { index: i, total: list.length })));
    return pos;
  }, [allColumns.waiting]);

  const renderCard = (item: BoardItem) => {
    const pos = item.column === 'waiting' ? waitingPositions.get(item.key) : undefined;
    return (
      <li key={item.key}>
        <QueueCard
          item={item}
          now={now}
          settings={settings}
          allergies={allergiesById.get(item.patientId) ?? []}
          canManage={canManage}
          isDoctorRole={isDoctorRole}
          position={pos ? pos.index + 1 : undefined}
          canMoveUp={pos ? pos.index > 0 : false}
          canMoveDown={pos ? pos.index < pos.total - 1 : false}
          estimatedWait={
            item.column === 'waiting'
              ? estimateWait(item, allColumns.waiting, allColumns.consult, doctorById.get(item.doctorId))
              : undefined
          }
          actions={actions}
          dragging={dragging?.key === item.key}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDropOnCard={canManage && item.column === 'waiting' && dragging ? handleReorderDrop : undefined}
        />
      </li>
    );
  };

  const doneItems = showAllDone ? columns.done : columns.done.slice(0, DONE_PREVIEW);

  return (
    <div className="min-w-0">
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-1.5 normal-case">
            <span className="relative inline-flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            Live · updated {formatTime12(minutesToTime(minutesOfDay(now)))}
          </span>
        }
        title="Live queue"
        description={
          selectedDoctor
            ? `${selectedDoctor.name} · ${selectedDoctor.room}`
            : 'Patient flow across all doctors today'
        }
        actions={
          <>
            {permissions.canCreateAppointments && (
              <button type="button" className="btn-primary h-10 px-4 text-sm" onClick={() => workspace.openWalkIn()}>
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                Walk-in
              </button>
            )}
            {canManage && (
              <button
                type="button"
                className="btn-secondary h-10 px-4 text-sm"
                onClick={() => workspace.openDelay(selected ?? undefined)}
              >
                <Megaphone className="h-4 w-4" aria-hidden="true" />
                Announce delay
              </button>
            )}
            <Link
              href="/queue/display"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary h-10 px-4 text-sm"
            >
              <Tv className="h-4 w-4" aria-hidden="true" />
              Lobby display
              <span className="sr-only"> (opens in a new tab)</span>
            </Link>
          </>
        }
      />

      <div className="mb-4">
        <DoctorFilter doctors={doctors} columns={allColumns} selected={selected} onSelect={setSelected} />
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Waiting" value={columns.waiting.length} icon={Hourglass} tone="amber" hint={`${columns.expected.length} still expected`} />
        <StatTile label="Average wait" value={waits.length ? formatMinutes(avgWait) : '—'} icon={Clock} tone="sky" />
        <StatTile
          label="Longest wait"
          value={waits.length ? formatMinutes(longestWait) : '—'}
          icon={Timer}
          tone={longestTone}
          hint={longestWait >= settings.waitRedMin ? 'Over the red limit' : longestWait >= settings.waitAmberMin ? 'Over the amber limit' : undefined}
        />
        <StatTile label="In consultation" value={columns.consult.length} icon={Stethoscope} tone="violet" hint={`${columns.done.length} done today`} />
      </div>

      <DoctorLanes
        doctors={laneDoctors}
        columns={allColumns}
        canManage={canManage}
        callNextLabel={isDoctorRole ? 'Next patient' : 'Call next'}
        onCallNext={callNext}
        onAnnounceDelay={(id) => workspace.openDelay(id)}
        onClearDelay={clearDoctorDelay}
      />

      {canManage && (
        <p className="sr-only">
          Cards can be dragged to the next column, or use the buttons on each card. Waiting cards can be dragged onto each
          other to reorder.
        </p>
      )}

      <div
        className="grid snap-x snap-mandatory auto-cols-[minmax(17rem,85%)] grid-flow-col items-start gap-4 overflow-x-auto pb-2 sm:auto-cols-[minmax(18rem,1fr)] xl:snap-none xl:grid-flow-row xl:grid-cols-4 xl:overflow-visible"
        aria-label="Queue board"
        role="region"
      >
        {COLUMN_ORDER.map((col) => {
          const items = col === 'done' ? doneItems : columns[col];
          return (
            <QueueColumn
              key={col}
              id={col}
              count={columns[col].length}
              isEmpty={columns[col].length === 0}
              dropState={canManage ? dropStateFor(col) : 'idle'}
              onDrop={() => handleColumnDrop(col)}
              footer={
                col === 'done' && columns.done.length > DONE_PREVIEW ? (
                  <button
                    type="button"
                    className="mt-3 h-9 w-full rounded-full text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--bg-surface)]"
                    aria-expanded={showAllDone}
                    onClick={() => setShowAllDone((v) => !v)}
                  >
                    {showAllDone ? 'Show fewer' : `Show all ${columns.done.length}`}
                  </button>
                ) : undefined
              }
            >
              {items.map(renderCard)}
            </QueueColumn>
          );
        })}
      </div>
    </div>
  );
}
