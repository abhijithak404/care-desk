'use client';

import React, { useState } from 'react';
import { AlertTriangle, Send } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { useComms } from '@/context/CommsContext';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, FieldError, FieldLabel, Segmented } from '@/components/ui/primitives';
import { PatientPicker } from '@/components/messages/PatientPicker';
import type { Patient } from '@/types/clinic';
import type { OutboundChannel } from '@/types/comms';
import { CHANNEL_LABEL, ChannelBadge, WhatsAppBubble, messagingTemplates } from './comms-ui';

type ChannelChoice = 'auto' | OutboundChannel;

function hasConsent(p: Patient | undefined, type: 'whatsapp' | 'sms') {
  return Boolean(p?.consents?.some((c) => c.type === type && c.granted));
}

/**
 * Send a one-off WhatsApp / SMS to a patient from a template or free text.
 * Shared by the Messages page, the patient profile and the appointment drawer.
 */
export function SendWhatsAppDialog({
  open,
  onClose,
  patientId,
  appointmentId,
  invoiceId,
  defaultTemplateKey,
}: {
  open: boolean;
  onClose: () => void;
  /** Fixes the patient; leave out to pick one in the dialog. */
  patientId?: string;
  appointmentId?: string;
  invoiceId?: string;
  defaultTemplateKey?: string;
}) {
  const [session, setSession] = useState(0);
  const close = () => {
    onClose();
    setSession((s) => s + 1);
  };
  return (
    <NativeDialog
      open={open}
      onClose={close}
      titleId="send-whatsapp-title"
      title="Send WhatsApp"
      subtitle="Goes by WhatsApp, or SMS when the patient has only SMS consent."
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={close}>
            Cancel
          </button>
          <button type="submit" form="send-whatsapp-form" className="btn-primary h-10 gap-1.5 px-4 text-sm">
            <Send className="h-4 w-4" aria-hidden="true" /> Send
          </button>
        </div>
      }
    >
      <SendForm
        key={session}
        fixedPatientId={patientId}
        appointmentId={appointmentId}
        invoiceId={invoiceId}
        defaultTemplateKey={defaultTemplateKey}
        onSent={close}
      />
    </NativeDialog>
  );
}

function SendForm({
  fixedPatientId,
  appointmentId,
  invoiceId,
  defaultTemplateKey,
  onSent,
}: {
  fixedPatientId?: string;
  appointmentId?: string;
  invoiceId?: string;
  defaultTemplateKey?: string;
  onSent: () => void;
}) {
  const { patients, notificationTemplates, permissions } = useClinic();
  const { renderTemplate, sendToPatient, channelFor, commsSettings } = useComms();
  const templates = messagingTemplates(notificationTemplates).filter((t) => t.isActive);
  const firstKey = defaultTemplateKey && templates.some((t) => t.key === defaultTemplateKey) ? defaultTemplateKey : (templates[0]?.key ?? 'custom');

  const [patientId, setPatientId] = useState(fixedPatientId ?? '');
  const [templateKey, setTemplateKey] = useState(firstKey);
  const [text, setText] = useState(() => (fixedPatientId && firstKey !== 'custom' ? renderTemplate(firstKey, fixedPatientId, {}, appointmentId) : ''));
  const [edited, setEdited] = useState(false);
  const [channel, setChannel] = useState<ChannelChoice>('auto');
  const [error, setError] = useState<string>();
  const [submitted, setSubmitted] = useState(false);

  const patient = patients.find((p) => p.id === patientId);
  const fill = (key: string, pid: string) => (key === 'custom' || !pid ? '' : renderTemplate(key, pid, {}, appointmentId));

  const changeTemplate = (key: string) => {
    setTemplateKey(key);
    setText(fill(key, patientId));
    setEdited(false);
  };
  const changePatient = (pid: string) => {
    setPatientId(pid);
    if (!edited) setText(fill(templateKey, pid));
  };

  const effective: OutboundChannel | null = !patient
    ? null
    : channel === 'auto'
      ? channelFor(patient)
      : channel === 'whatsapp'
        ? commsSettings.whatsappEnabled && hasConsent(patient, 'whatsapp')
          ? 'whatsapp'
          : null
        : hasConsent(patient, 'sms')
          ? 'sms'
          : null;
  const unresolved = [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))];

  const textError = !text.trim() ? 'Write a message or pick a template.' : text.length > 1000 ? 'Keep it under 1000 characters.' : undefined;
  const patientError = !patientId ? 'Pick a patient.' : undefined;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (textError || patientError) return;
    const res = sendToPatient({
      patientId,
      templateKey,
      body: text.trim(),
      channel: channel === 'auto' ? undefined : channel,
      appointmentId,
      invoiceId,
    });
    if (res.ok) onSent();
    else setError(res.error);
  };

  if (!permissions.canSendPatientMessages) {
    return <Alert tone="amber">Your role can’t message patients. Ask an administrator if you need this.</Alert>;
  }

  return (
    <form id="send-whatsapp-form" onSubmit={submit} noValidate className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,16rem)]">
      <div className="min-w-0 space-y-4">
        <div>
          <FieldLabel htmlFor="swa-patient" required>
            Patient
          </FieldLabel>
          <PatientPicker
            id="swa-patient"
            value={patientId}
            onChange={changePatient}
            locked={Boolean(fixedPatientId)}
            invalid={submitted && Boolean(patientError)}
            describedBy={submitted && patientError ? 'swa-patient-error' : undefined}
          />
          <FieldError id="swa-patient-error">{submitted ? patientError : undefined}</FieldError>
        </div>

        <div>
          <FieldLabel htmlFor="swa-template">Template</FieldLabel>
          <select id="swa-template" className="field" value={templateKey} onChange={(e) => changeTemplate(e.target.value)}>
            {templates.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
            <option value="custom">Custom message</option>
          </select>
        </div>

        <div>
          <FieldLabel htmlFor="swa-text" required hint={`${text.length}/1000`}>
            Message
          </FieldLabel>
          <textarea
            id="swa-text"
            rows={5}
            className="field h-auto py-2"
            value={text}
            placeholder={patientId ? 'Type your message' : 'Pick a patient to fill in the template'}
            aria-invalid={submitted && textError ? true : undefined}
            aria-describedby={submitted && textError ? 'swa-text-error' : undefined}
            onChange={(e) => {
              setText(e.target.value);
              setEdited(true);
            }}
          />
          <FieldError id="swa-text-error">{submitted ? textError : undefined}</FieldError>
          {unresolved.length > 0 && (
            <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-300">
              Fill in {unresolved.map((u) => `{${u}}`).join(', ')} before sending.
            </p>
          )}
        </div>

        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Channel</legend>
          <Segmented<ChannelChoice>
            label="Channel"
            size="sm"
            value={channel}
            onChange={setChannel}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: 'whatsapp', label: 'WhatsApp' },
              { value: 'sms', label: 'SMS' },
            ]}
          />
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">Auto tries WhatsApp first, then SMS{commsSettings.smsFallback ? '' : ' (SMS fallback is off)'}.</p>
        </fieldset>

        <div aria-live="polite">
          {patient && !effective && (
            <Alert tone="amber" icon={AlertTriangle}>
              {patient.fullName} hasn’t agreed to {channel === 'sms' ? 'SMS' : channel === 'whatsapp' ? 'WhatsApp' : 'WhatsApp or SMS'} messages
              {channel === 'whatsapp' && !commsSettings.whatsappEnabled ? ', and WhatsApp is turned off in Settings' : ''}. The message will be logged as not sent.
              Record consent on the patient profile first.
            </Alert>
          )}
        </div>
        {error && <Alert tone="rose">{error}</Alert>}
      </div>

      <div className="min-w-0">
        <p className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
          Preview
          {patient && <ChannelBadge channel={effective} />}
        </p>
        <WhatsAppBubble channel={effective ?? 'whatsapp'} text={text} placeholder="Your message appears here." />
        {patient && effective && (
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            To {patient.phone} by {CHANNEL_LABEL[effective]}.
          </p>
        )}
      </div>
    </form>
  );
}
