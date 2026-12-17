'use client';

import React from 'react';
import { ReceptionAdminDashboard } from '@/components/dashboard/ReceptionAdminDashboard';
import { DoctorMyDayDashboard } from '@/components/dashboard/DoctorMyDayDashboard';
import { PageFrame, useWorkspace } from '@/components/workspace/WorkspaceProvider';
import { useClinic } from '@/context/ClinicContext';

export function DashboardWorkspace() {
  return (
    <PageFrame>
      <DashboardContent />
    </PageFrame>
  );
}

function DashboardContent() {
  const { user } = useClinic();
  const ws = useWorkspace();
  if (user?.role === 'doctor') {
    return (
      <DoctorMyDayDashboard
        onSelectAppointment={(apt) => ws.openAppointment(apt.id)}
        onOpenDelayDialog={ws.openDelay}
        onOpenConsultation={ws.openConsultation}
      />
    );
  }
  return (
    <ReceptionAdminDashboard
      onNewAppointment={() => ws.openNewAppointment()}
      onNewWalkIn={() => ws.openWalkIn()}
      onRegisterPatient={ws.openRegisterPatient}
      onSelectAppointment={(apt) => ws.openAppointment(apt.id)}
      onOpenDelayDialog={ws.openDelay}
      onOpenWaitingRoom={ws.openWaitingRoom}
    />
  );
}
