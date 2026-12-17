'use client';

import React, { useState } from 'react';
import { Info, Send } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, FieldError, FieldLabel } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import type { Conversation } from '@/types/clinic';
import { PatientPicker } from './PatientPicker';
import { TOPICS, fillTemplate, nextAppointmentFor } from './inbox-utils';
import { useSessionKey } from './useSessionKey';

export function NewConversationDialog({
  open,
  onClose,
  initialPatientId,
  onStarted,
}: {
  open: boolean;
  onClose: () => void;
  initialPatientId?: string;
  onStarted: (conversation: Conversation) => void;
}) {
  const session = useSessionKey(open);
  return (
    <NewConversationInner
      key={session}
      open={open}
      onClose={onClose}
      initialPatientId={initialPatientId}
      onStarted={onStarted}
    />
  );
}

function NewConversationInner({
  open,
  onClose,
  initialPatientId,
  onStarted,
}: {
  open: boolean;
  onClose: () => void;
  initialPatientId?: string;
  onStarted: (conversation: Conversation) => void;
}) {
  const { patients, appointments, today, messageTemplates, startConversation } = useClinic();
  const [patientId, setPatientId] = useState(initialPatientId ?? '');
  const [topic, setTopic] = useState<Conversation['topic']>('General');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const patient = patients.find((p) => p.id === patientId);
  const pushConsent = patient?.consents.find((c) => c.type === 'push')?.granted;

  const errors = {
    patient: !patientId ? 'Choose a patient.' : undefined,
    subject: !subject.trim() ? 'Add a short subject.' : undefined,
    body: !body.trim() ? 'Write a message.' : undefined,
  };
  const hasErrors = Object.values(errors).some(Boolean);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (hasErrors) return;
    const conv = startConversation({ patientId, topic, subject: subject.trim(), body: body.trim() });
    /* onStarted closes the dialog and selects the new thread. */
    if (conv) onStarted(conv);
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId="new-conversation-title"
      title="New message"
      subtitle="Start a conversation with a patient"
      variant="drawer"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="new-conversation-form" className="btn-primary h-10 gap-1.5 px-4 text-sm">
            <Send className="h-4 w-4" aria-hidden="true" /> Send message
          </button>
        </div>
      }
    >
      <form id="new-conversation-form" className="space-y-4" onSubmit={submit} noValidate>
        <div>
          <FieldLabel htmlFor="nc-patient" required>
            Patient
          </FieldLabel>
          <PatientPicker
            id="nc-patient"
            value={patientId}
            onChange={setPatientId}
            invalid={submitted && Boolean(errors.patient)}
            describedBy="nc-patient-error"
          />
          <FieldError id="nc-patient-error">{submitted && errors.patient}</FieldError>
          {patient && !patient.hasAppAccount && (
            <div className="mt-2">
              <Alert tone="sky" icon={Info}>
                {patient.fullName.split(' ')[0]} doesn’t use the patient app yet, so they won’t see this in-app.
                {pushConsent === false ? ' Consider calling or sending an SMS instead.' : ''}
              </Alert>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[10rem_1fr]">
          <div>
            <FieldLabel htmlFor="nc-topic">Topic</FieldLabel>
            <select id="nc-topic" className="field" value={topic} onChange={(e) => setTopic(e.target.value as Conversation['topic'])}>
              {TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="nc-subject" required>
              Subject
            </FieldLabel>
            <input
              id="nc-subject"
              className="field"
              value={subject}
              maxLength={80}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Your test results"
              aria-invalid={(submitted && Boolean(errors.subject)) || undefined}
              aria-describedby="nc-subject-error"
            />
            <FieldError id="nc-subject-error">{submitted && errors.subject}</FieldError>
          </div>
        </div>

        <div>
          <FieldLabel htmlFor="nc-body" required hint={`${body.length}/1000`}>
            Message
          </FieldLabel>
          <textarea
            id="nc-body"
            rows={6}
            maxLength={1000}
            className="field h-auto py-2"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your message…"
            aria-invalid={(submitted && Boolean(errors.body)) || undefined}
            aria-describedby="nc-body-error"
          />
          <FieldError id="nc-body-error">{submitted && errors.body}</FieldError>
          {messageTemplates.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-[var(--text-muted)]">Insert template:</span>
              {messageTemplates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="chip"
                  onClick={() => {
                    const next = patient ? nextAppointmentFor(patient.id, appointments, today) : undefined;
                    setBody(fillTemplate(t.body, patient, next, today));
                    if (!subject.trim()) setSubject(t.name);
                  }}
                >
                  {t.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </form>
    </NativeDialog>
  );
}
