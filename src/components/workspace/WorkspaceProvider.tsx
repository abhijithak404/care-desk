'use client';

/**
 * PageFrame wraps every signed-in page: auth guard, role guard (403), the app
 * shell, and the global drawers (booking, walk-in, appointment detail,
 * consultation, reschedule, cancel…). Pages open them through useWorkspace().
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldAlert, Timer, WifiOff } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { NewAppointmentDrawer, NewAppointmentPrefill } from '@/components/drawers/NewAppointmentDrawer';
import { WalkInDrawer } from '@/components/drawers/WalkInDrawer';
import { RegisterPatientDrawer } from '@/components/drawers/RegisterPatientDrawer';
import { AppointmentDetailDrawer } from '@/components/drawers/AppointmentDetailDrawer';
import { RescheduleDrawer } from '@/components/drawers/RescheduleDrawer';
import { CancelAppointmentDialog } from '@/components/drawers/CancelAppointmentDialog';
import { DelayDialog } from '@/components/drawers/DelayDialog';
import { WaitingRoomModal } from '@/components/drawers/WaitingRoomModal';
import { ConsultationWorkspace } from '@/components/consultation/ConsultationWorkspace';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { useClinic } from '@/context/ClinicContext';
import { RolePermissions } from '@/lib/permissions';
import { Appointment, UserRole } from '@/types/clinic';

export interface WorkspaceApi {
  openAppointment: (appointmentId: string) => void;
  /** Opens the consultation workspace (starts the visit for doctors). */
  openConsultation: (appointment: Appointment) => void;
  openNewAppointment: (prefill?: NewAppointmentPrefill) => void;
  openWalkIn: (prefill?: { patientId?: string }) => void;
  openRegisterPatient: () => void;
  openReschedule: (appointmentId: string) => void;
  openCancel: (appointmentId: string) => void;
  openDelay: (doctorId?: string) => void;
  openWaitingRoom: () => void;
}

const WorkspaceContext = createContext<WorkspaceApi | null>(null);

export function useWorkspace(): WorkspaceApi {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside <PageFrame>');
  return ctx;
}

export type PageAccess = UserRole[] | ((permissions: RolePermissions, role: UserRole) => boolean);

export function PageFrame({ children, access }: { children: React.ReactNode; access?: PageAccess }) {
  const router = useRouter();
  const { user, hydrated, appointments, permissions, startConsultation } = useClinic();

  const [newAptOpen, setNewAptOpen] = useState(false);
  const [newAptPrefill, setNewAptPrefill] = useState<NewAppointmentPrefill | undefined>();
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInSession, setWalkInSession] = useState<{ key: number; patientId?: string }>({ key: 0 });
  const [registerOpen, setRegisterOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [consultId, setConsultId] = useState<string | null>(null);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [delayOpen, setDelayOpen] = useState(false);
  const [delayDoctorId, setDelayDoctorId] = useState<string | undefined>();
  const [waitingRoomOpen, setWaitingRoomOpen] = useState(false);

  useEffect(() => {
    if (hydrated && !user) router.replace('/login');
  }, [hydrated, router, user]);

  const openConsultation = useCallback(
    (apt: Appointment) => {
      if (permissions.canWriteConsultation && apt.status !== 'in_consultation' && apt.status !== 'completed') {
        const result = startConsultation(apt.id);
        if (!result.ok) return;
      }
      setDetailId(null);
      setConsultId(apt.id);
    },
    [permissions.canWriteConsultation, startConsultation]
  );

  const api = useMemo<WorkspaceApi>(
    () => ({
      openAppointment: (id) => setDetailId(id),
      openConsultation,
      openNewAppointment: (prefill) => {
        setNewAptPrefill(prefill);
        setNewAptOpen(true);
      },
      openWalkIn: (prefill) => {
        setWalkInSession((prev) => ({ key: prev.key + 1, patientId: prefill?.patientId }));
        setWalkInOpen(true);
      },
      openRegisterPatient: () => setRegisterOpen(true),
      openReschedule: (id) => {
        setDetailId(null);
        setRescheduleId(id);
      },
      openCancel: (id) => setCancelId(id),
      openDelay: (doctorId) => {
        setDelayDoctorId(doctorId);
        setDelayOpen(true);
      },
      openWaitingRoom: () => setWaitingRoomOpen(true),
    }),
    [openConsultation]
  );

  if (!hydrated || !user) return <PageSkeleton />;

  const allowed = !access
    ? true
    : Array.isArray(access)
      ? access.includes(user.role)
      : access(permissions, user.role);

  const detail = appointments.find((a) => a.id === detailId) ?? null;

  return (
    <WorkspaceContext.Provider value={api}>
      <AppShell
        actions={{
          onNewAppointment: () => api.openNewAppointment(),
          onNewWalkIn: () => api.openWalkIn(),
          onRegisterPatient: api.openRegisterPatient,
          onOpenWaitingRoom: api.openWaitingRoom,
        }}
      >
        <OfflineBanner />
        {allowed ? children : <ForbiddenState />}
      </AppShell>

      <NewAppointmentDrawer open={newAptOpen} prefill={newAptPrefill} onClose={() => setNewAptOpen(false)} />
      <WalkInDrawer
        key={walkInSession.key}
        open={walkInOpen}
        prefillPatientId={walkInSession.patientId}
        onClose={() => setWalkInOpen(false)}
      />
      <RegisterPatientDrawer open={registerOpen} onClose={() => setRegisterOpen(false)} />
      <AppointmentDetailDrawer
        appointment={detail}
        onClose={() => setDetailId(null)}
        onOpenConsultation={openConsultation}
        onReschedule={(id) => api.openReschedule(id)}
        onCancel={(id) => setCancelId(id)}
      />
      <ConsultationWorkspace appointmentId={consultId} onClose={() => setConsultId(null)} />
      <RescheduleDrawer appointmentId={rescheduleId} onClose={() => setRescheduleId(null)} />
      <CancelAppointmentDialog appointmentId={cancelId} onClose={() => setCancelId(null)} />
      <DelayDialog open={delayOpen} initialDoctorId={delayDoctorId} onClose={() => setDelayOpen(false)} />
      <WaitingRoomModal open={waitingRoomOpen} onClose={() => setWaitingRoomOpen(false)} />
      <SessionTimeout />
    </WorkspaceContext.Provider>
  );
}

export function PageSkeleton() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] p-6" aria-busy="true" aria-label="Loading">
      <div className="mx-auto max-w-[1440px] animate-pulse space-y-5">
        <div className="h-14 rounded-2xl bg-[var(--bg-surface)]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-3xl bg-[var(--bg-surface)]" />
          ))}
        </div>
        <div className="h-96 rounded-3xl bg-[var(--bg-surface)]" />
      </div>
    </div>
  );
}

export function ForbiddenState() {
  const { permissions } = useClinic();
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <span className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
        <ShieldAlert className="h-7 w-7" aria-hidden="true" />
      </span>
      <p className="text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">Error 403</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">You don’t have access to this page</h1>
      <p className="mt-2 text-sm text-[var(--text-secondary)]">
        Your role doesn’t include this area. If you need it for your work, ask a clinic administrator to change your role.
      </p>
      <Link href={permissions.landingRoute} className="btn-primary mt-6 h-11 px-5 text-sm">
        Go to my workspace
      </Link>
    </div>
  );
}

function OfflineBanner() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  if (online) return null;
  return (
    <div
      role="status"
      className="mb-4 flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      You’re offline. Changes are kept on this device and the live queue will refresh when the connection returns.
    </div>
  );
}

/** Warns 2 minutes before the idle timeout, then signs the user out. */
function SessionTimeout() {
  const router = useRouter();
  const { settings, logout } = useClinic();
  const timeoutMs = Math.max(2, settings.sessionTimeoutMin) * 60_000;
  const warnMs = 2 * 60_000;
  const lastActivity = useRef(0);
  const warningRef = useRef(false);
  const [warning, setWarning] = useState(false);
  const [remaining, setRemaining] = useState(warnMs);

  useEffect(() => {
    lastActivity.current = Date.now();
    const bump = () => {
      if (!warningRef.current) lastActivity.current = Date.now();
    };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const tick = window.setInterval(() => {
      const idle = Date.now() - lastActivity.current;
      if (idle >= timeoutMs) {
        window.clearInterval(tick);
        logout('session timed out');
        router.replace('/login?reason=timeout');
      } else if (idle >= timeoutMs - warnMs) {
        warningRef.current = true;
        setWarning(true);
        setRemaining(timeoutMs - idle);
      }
    }, 1000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, bump));
      window.clearInterval(tick);
    };
  }, [logout, router, timeoutMs, warnMs]);

  const stay = () => {
    warningRef.current = false;
    lastActivity.current = Date.now();
    setWarning(false);
  };

  const secs = Math.max(0, Math.ceil(remaining / 1000));
  return (
    <NativeDialog
      open={warning}
      onClose={stay}
      titleId="session-timeout-title"
      title="Still there?"
      maxWidthClass="max-w-sm"
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="btn-secondary h-10 px-4 text-sm"
            onClick={() => {
              logout('signed out from timeout warning');
              router.replace('/login');
            }}
          >
            Sign out
          </button>
          <button type="button" className="btn-primary h-10 px-4 text-sm" onClick={stay}>
            Stay signed in
          </button>
        </div>
      }
    >
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300">
          <Timer className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="text-sm text-[var(--text-secondary)]">
          For patient privacy you’ll be signed out after {settings.sessionTimeoutMin} minutes of inactivity. Signing out in{' '}
          <strong className="text-[var(--text-primary)] tabular-nums">
            {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}
          </strong>
          .
        </p>
      </div>
    </NativeDialog>
  );
}
