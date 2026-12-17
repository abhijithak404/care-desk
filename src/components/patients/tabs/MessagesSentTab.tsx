'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, MessageCircle, Send } from 'lucide-react';
import { Alert, Card, CardHeader } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { useComms } from '@/context/CommsContext';
import type { Patient } from '@/types/clinic';
import { MessageLog } from '@/components/comms/MessageLog';
import { SendWhatsAppDialog } from '@/components/comms/SendWhatsAppDialog';
import { ChannelBadge } from '@/components/comms/comms-ui';

/** WhatsApp & SMS sent to this patient (reminders, payment links, one-off messages). */
export function MessagesSentTab({ patient }: { patient: Patient }) {
  const { permissions } = useClinic();
  const { outboxForPatient, channelFor } = useComms();
  const [open, setOpen] = useState(false);
  const messages = outboxForPatient(patient.id);
  const channel = channelFor(patient);
  const canSend = permissions.canSendPatientMessages && patient.isActive;

  return (
    <Card>
      <CardHeader
        icon={MessageCircle}
        title="Messages sent"
        description={
          <span className="inline-flex flex-wrap items-center gap-1.5">
            WhatsApp and SMS to {patient.phone} · reaches them by <ChannelBadge channel={channel} />
          </span>
        }
        actions={
          canSend ? (
            <button type="button" className="btn-primary h-9 gap-1.5 px-4 text-xs" onClick={() => setOpen(true)}>
              <Send className="h-3.5 w-3.5" aria-hidden="true" /> Send WhatsApp
            </button>
          ) : undefined
        }
      />
      {!channel && (
        <div className="mb-4">
          <Alert tone="amber" icon={AlertTriangle}>
            No WhatsApp or SMS consent on file, so reminders and payment links can’t be sent.{' '}
            <Link href={`/patients/${patient.id}?tab=documents`} className="font-semibold underline">
              Record consent
            </Link>
          </Alert>
        </div>
      )}
      <MessageLog
        messages={messages}
        showPatient={false}
        label={`Messages sent to ${patient.fullName}`}
        emptyTitle="Nothing sent yet"
        emptyDescription="Appointment reminders, payment links and messages you send appear here with their delivery status."
      />
      {canSend && <SendWhatsAppDialog open={open} onClose={() => setOpen(false)} patientId={patient.id} />}
    </Card>
  );
}
