'use client';

import React, { useState } from 'react';
import { BellRing, MessageCircle, Send } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { useComms } from '@/context/CommsContext';
import { isPastDateTime } from '@/lib/dates';
import type { Appointment } from '@/types/clinic';
import type { ReminderKind } from '@/types/comms';
import { MessageLog } from './MessageLog';
import { SendWhatsAppDialog } from './SendWhatsAppDialog';
import { ChannelBadge, StatusTicks } from './comms-ui';

/** Reminder status and message log for one visit (appointment detail drawer). */
export function AppointmentMessages({ appointment }: { appointment: Appointment }) {
  const { today, permissions, patients } = useClinic();
  const { outboxForAppointment, sendToPatient, channelFor } = useComms();
  const [dialogOpen, setDialogOpen] = useState(false);
  const messages = outboxForAppointment(appointment.id);
  const patient = patients.find((p) => p.id === appointment.patientId);
  const canSend = permissions.canSendPatientMessages;
  const upcoming = (appointment.status === 'scheduled' || appointment.status === 'confirmed') && !isPastDateTime(appointment.date, appointment.startTime);

  if (!canSend && messages.length === 0) return null;

  const kind: ReminderKind = appointment.date === today ? '2h' : '24h';
  const lastOf = (k: ReminderKind) => messages.find((m) => m.reminderKind === k);
  const sendReminder = () =>
    sendToPatient({
      patientId: appointment.patientId,
      templateKey: kind === '2h' ? 'reminder_2h' : 'reminder_24h',
      appointmentId: appointment.id,
      reminderKind: kind,
    });

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Reminders & messages
        </p>
        {patient && <ChannelBadge channel={channelFor(patient)} />}
      </div>

      <dl className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
        {(['24h', '2h'] as ReminderKind[]).map((k) => {
          const m = lastOf(k);
          return (
            <div key={k} className="min-w-0 rounded-xl bg-[var(--bg-muted)] px-2.5 py-2">
              <dt className="text-[var(--text-muted)]">{k === '24h' ? 'Day-before reminder' : '2-hour reminder'}</dt>
              <dd className="mt-0.5 font-semibold text-[var(--text-primary)]" aria-live="polite">
                {m ? <StatusTicks status={m.status} note={m.statusNote} /> : <span className="text-[var(--text-secondary)]">Not sent</span>}
              </dd>
            </div>
          );
        })}
      </dl>

      {canSend && upcoming && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" className="btn-secondary h-9 text-xs" onClick={sendReminder}>
            <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
            Send reminder
          </button>
          <button type="button" className="btn-secondary h-9 text-xs" onClick={() => setDialogOpen(true)}>
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Send WhatsApp
          </button>
        </div>
      )}

      <div className="mt-3">
        <MessageLog
          messages={messages}
          showPatient={false}
          pageSize={3}
          label="Messages for this visit"
          emptyTitle="No messages for this visit"
          emptyDescription={upcoming ? 'Reminders go out the day before and 2 hours before.' : undefined}
        />
      </div>

      {canSend && <SendWhatsAppDialog open={dialogOpen} onClose={() => setDialogOpen(false)} patientId={appointment.patientId} appointmentId={appointment.id} />}
    </div>
  );
}
