'use client';

import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, BadgeCheck, Bell, Mail, MessageCircle, MessageSquareText, Save, Smartphone, Undo2 } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { Alert, Card, EmptyState, FieldError, FieldLabel, Pill, Toggle, cx } from '@/components/ui/primitives';
import { NotificationChannel, NotificationTemplate } from '@/types/clinic';
import { ReadOnlyNotice, SectionIntro, TextField } from './shared';

const VARIABLES = [
  'patientName',
  'doctorName',
  'date',
  'time',
  'token',
  'clinicName',
  'appointmentType',
  'reason',
  'delayMinutes',
  'reportTitle',
  'invoiceNo',
  'amount',
  'link',
  'expiry',
  'receiptNo',
] as const;

const CHANNELS: { id: NotificationChannel; label: string; icon: typeof Bell }[] = [
  { id: 'push', label: 'Push', icon: Smartphone },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
  { id: 'sms', label: 'SMS', icon: MessageSquareText },
  { id: 'email', label: 'Email', icon: Mail },
];

const SMS_SEGMENT = 160;

function sampleData(clinicName: string): Record<string, string> {
  return {
    patientName: 'Maya Patel',
    doctorName: 'Dr. Priya Nair',
    date: 'Thu, 17 Dec',
    time: '10:30 AM',
    token: 'CD-112',
    clinicName,
    appointmentType: 'Consultation',
    reason: 'doctor unavailable',
    delayMinutes: '20',
    reportTitle: 'Complete Blood Count',
    invoiceNo: 'INV-2026-0142',
    amount: '₹850.00',
    link: 'https://pay.clinic/l/a1b2c3',
    expiry: '17 Dec, 6:30 pm',
    receiptNo: 'RCT-2026-0311',
  };
}

function render(text: string, data: Record<string, string>) {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => data[k] ?? m);
}

function unknownVars(text: string): string[] {
  const found = [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
  return [...new Set(found.filter((v) => !(VARIABLES as readonly string[]).includes(v)))];
}

export function NotificationTemplatesSection() {
  const { notificationTemplates, permissions } = useClinic();
  const canEdit = permissions.canManageSettings;
  const [selectedId, setSelectedId] = useState<string | null>(notificationTemplates[0]?.id ?? null);
  const selected = notificationTemplates.find((t) => t.id === selectedId) ?? notificationTemplates[0];

  return (
    <div className="space-y-5">
      <SectionIntro
        title="Notification templates"
        description="Messages sent to patients by push, WhatsApp, SMS and email. Consent is checked per patient before sending."
      />
      <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3.5 text-xs text-[var(--text-secondary)]">
        <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-600 dark:text-green-400" aria-hidden="true" />
        <p className="min-w-0">
          <span className="font-semibold text-[var(--text-primary)]">WhatsApp templates need Meta approval before use.</span> After you change the wording of a
          WhatsApp template, submit it for approval in your WhatsApp Business account. SMS wording must match your DLT registration.
        </p>
      </div>
      {!canEdit && <ReadOnlyNotice>Only an administrator can edit templates.</ReadOnlyNotice>}

      {notificationTemplates.length === 0 || !selected ? (
        <Card>
          <EmptyState icon={Bell} title="No templates" description="Templates appear here once the clinic is set up." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
          <Card padded={false} className="self-start p-2">
            <ul aria-label="Templates" className="space-y-0.5">
              {notificationTemplates.map((t) => {
                const on = t.id === selected.id;
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(t.id)}
                      aria-current={on ? 'true' : undefined}
                      className={cx(
                        'w-full rounded-2xl px-3 py-2.5 text-left transition',
                        on ? 'bg-[var(--brand-soft)]' : 'hover:bg-[var(--bg-muted)]'
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className={cx('truncate text-sm font-semibold', on ? 'text-[var(--brand-primary)]' : 'text-[var(--text-primary)]')}>{t.label}</span>
                        {!t.isActive && <Pill>Off</Pill>}
                      </span>
                      <span className="mt-1 flex flex-wrap gap-1">
                        {CHANNELS.filter((c) => t.channels.includes(c.id)).map((c) => (
                          <span key={c.id} className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                            <c.icon className={cx('h-3 w-3', c.id === 'whatsapp' && 'text-green-600 dark:text-green-400')} aria-hidden="true" />
                            {c.label}
                          </span>
                        ))}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>

          <TemplateEditor key={selected.id + JSON.stringify(selected)} template={selected} canEdit={canEdit} />
        </div>
      )}
    </div>
  );
}

function TemplateEditor({ template, canEdit }: { template: NotificationTemplate; canEdit: boolean }) {
  const { updateNotificationTemplate, settings } = useClinic();
  const [draft, setDraft] = useState<NotificationTemplate>(template);
  const [submitted, setSubmitted] = useState(false);
  const subjectRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const lastFocus = useRef<'subject' | 'body'>('body');

  const set = <K extends keyof NotificationTemplate>(k: K, v: NotificationTemplate[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(template);
  const data = useMemo(() => sampleData(settings.name), [settings.name]);

  const errors: { label?: string; subject?: string; body?: string; channels?: string } = {};
  if (!draft.label.trim()) errors.label = 'Enter a label.';
  if (!draft.body.trim()) errors.body = 'The message can’t be empty.';
  else if (draft.body.length > 1000) errors.body = 'Keep the message under 1000 characters.';
  if (draft.channels.includes('email') && !draft.subject.trim()) errors.subject = 'Email needs a subject.';
  if (draft.isActive && draft.channels.length === 0) errors.channels = 'Pick at least one channel, or turn the template off.';
  const hasErrors = Object.keys(errors).length > 0;
  const unknown = unknownVars(`${draft.subject} ${draft.body}`);

  const renderedBody = render(draft.body, data);
  const renderedSubject = render(draft.subject, data);
  const smsLength = renderedBody.length;
  const segments = Math.max(1, Math.ceil(smsLength / SMS_SEGMENT));

  const insertVar = (v: string) => {
    if (!canEdit) return;
    const token = `{${v}}`;
    const target = lastFocus.current === 'subject' ? subjectRef.current : bodyRef.current;
    const key = lastFocus.current === 'subject' ? 'subject' : 'body';
    const current = draft[key];
    const start = target?.selectionStart ?? current.length;
    const end = target?.selectionEnd ?? current.length;
    const next = current.slice(0, start) + token + current.slice(end);
    set(key, next);
    requestAnimationFrame(() => {
      if (!target) return;
      target.focus();
      const pos = start + token.length;
      target.setSelectionRange(pos, pos);
    });
  };

  const toggleChannel = (c: NotificationChannel) => {
    set('channels', draft.channels.includes(c) ? draft.channels.filter((x) => x !== c) : CHANNELS.map((x) => x.id).filter((x) => x === c || draft.channels.includes(x)));
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (hasErrors) return;
    updateNotificationTemplate(template.id, {
      label: draft.label.trim(),
      channels: draft.channels,
      subject: draft.subject.trim(),
      body: draft.body,
      isActive: draft.isActive,
    });
  };

  return (
    <form onSubmit={save} noValidate className="min-w-0 space-y-5">
      <Card>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-[var(--text-primary)]">{template.label}</h3>
            <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">{template.key}</p>
          </div>
          <div className="w-44">
            <Toggle checked={draft.isActive} onChange={(v) => set('isActive', v)} label="Active" disabled={!canEdit} />
          </div>
        </div>

        <div className="space-y-4">
          <TextField id="nt-label" label="Label" value={draft.label} onChange={(v) => set('label', v)} error={submitted ? errors.label : undefined} disabled={!canEdit} maxLength={60} />

          <fieldset aria-describedby={submitted && errors.channels ? 'nt-channels-error' : undefined}>
            <legend className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Channels</legend>
            <div className="flex flex-wrap gap-2">
              {CHANNELS.map((c) => {
                const on = draft.channels.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    disabled={!canEdit}
                    onClick={() => toggleChannel(c.id)}
                    className={cx('chip h-9 gap-1.5 px-3.5', on && 'chip-on', !canEdit && 'cursor-not-allowed opacity-70')}
                  >
                    <c.icon className={cx('h-3.5 w-3.5', c.id === 'whatsapp' && !on && 'text-green-600 dark:text-green-400')} aria-hidden="true" />
                    {c.label}
                  </button>
                );
              })}
            </div>
            <FieldError id="nt-channels-error">{submitted ? errors.channels : undefined}</FieldError>
            {draft.channels.includes('whatsapp') && (
              <p className="mt-1.5 text-xs text-[var(--text-muted)]">WhatsApp: changed wording must be approved by Meta before patients receive it.</p>
            )}
          </fieldset>

          <div>
            <FieldLabel htmlFor="nt-subject" hint="Email subject and push title">
              Subject
            </FieldLabel>
            <input
              ref={subjectRef}
              id="nt-subject"
              className="field"
              value={draft.subject}
              disabled={!canEdit}
              maxLength={120}
              aria-invalid={submitted && errors.subject ? true : undefined}
              aria-describedby={submitted && errors.subject ? 'nt-subject-error' : undefined}
              onFocus={() => (lastFocus.current = 'subject')}
              onChange={(e) => set('subject', e.target.value)}
            />
            <FieldError id="nt-subject-error">{submitted ? errors.subject : undefined}</FieldError>
          </div>

          <div>
            <FieldLabel htmlFor="nt-body">Message</FieldLabel>
            <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Insert variable">
              {VARIABLES.map((v) => (
                <button
                  key={v}
                  type="button"
                  disabled={!canEdit}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insertVar(v)}
                  className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-muted)] px-2 py-1 font-mono text-[11px] text-[var(--text-secondary)] transition hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {`{${v}}`}
                </button>
              ))}
            </div>
            <textarea
              ref={bodyRef}
              id="nt-body"
              rows={5}
              className="field h-auto py-2"
              value={draft.body}
              disabled={!canEdit}
              aria-invalid={submitted && errors.body ? true : undefined}
              aria-describedby={['nt-body-count', submitted && errors.body ? 'nt-body-error' : ''].filter(Boolean).join(' ')}
              onFocus={() => (lastFocus.current = 'body')}
              onChange={(e) => set('body', e.target.value)}
            />
            <div id="nt-body-count" className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span>Variables are filled in per patient when sending.</span>
              {draft.channels.includes('sms') && (
                <span className={cx('tabular-nums', segments > 1 && 'font-semibold text-amber-700 dark:text-amber-300')}>
                  SMS: {smsLength} chars · {segments} segment{segments === 1 ? '' : 's'}
                  {segments > 1 ? ' (billed per segment)' : ''}
                </span>
              )}
            </div>
            <FieldError id="nt-body-error">{submitted ? errors.body : undefined}</FieldError>
          </div>

          {unknown.length > 0 && (
            <Alert tone="amber" icon={AlertTriangle}>
              Unknown variable{unknown.length === 1 ? '' : 's'}: {unknown.map((u) => `{${u}}`).join(', ')}. These will be sent as typed.
            </Alert>
          )}
        </div>

        {canEdit && (
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-4">
            {dirty && <span className="mr-auto text-xs font-medium text-[var(--text-secondary)]">Unsaved changes</span>}
            <button type="button" disabled={!dirty} onClick={() => { setDraft(template); setSubmitted(false); }} className="btn-secondary h-10 px-4 text-sm">
              <Undo2 className="h-4 w-4" aria-hidden="true" />
              Discard
            </button>
            <button type="submit" disabled={!dirty} className="btn-primary h-10 px-4 text-sm">
              <Save className="h-4 w-4" aria-hidden="true" />
              Save template
            </button>
          </div>
        )}
      </Card>

      <Card>
        <h3 className="mb-1 text-base font-semibold text-[var(--text-primary)]">Preview</h3>
        <p className="mb-4 text-xs text-[var(--text-secondary)]">With sample data for {data.patientName}.</p>
        {draft.channels.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">Pick a channel to see a preview.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {draft.channels.includes('push') && (
              <PreviewFrame label="Push">
                <div className="rounded-2xl bg-white/90 p-3 shadow-sm dark:bg-slate-800">
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    <span className="inline-block h-3.5 w-3.5 rounded bg-teal-600" aria-hidden="true" />
                    CareDesk · now
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{renderedSubject || template.label}</p>
                  <p className="mt-0.5 line-clamp-3 text-xs text-slate-600 dark:text-slate-300">{renderedBody}</p>
                </div>
              </PreviewFrame>
            )}
            {draft.channels.includes('whatsapp') && (
              <PreviewFrame label="WhatsApp">
                <p className="mb-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">{settings.name}</p>
                <div className="max-w-[90%] rounded-2xl rounded-tl-md bg-white px-3 py-2 text-xs break-words whitespace-pre-wrap text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100">
                  {renderedBody}
                  {/Reply 1/i.test(renderedBody) && (
                    <span className="mt-2 grid grid-cols-2 gap-1 border-t border-slate-200 pt-1.5 text-center text-[11px] font-semibold text-green-700 dark:border-slate-700 dark:text-green-400">
                      <span>1 Confirm</span>
                      <span>2 Reschedule</span>
                    </span>
                  )}
                </div>
              </PreviewFrame>
            )}
            {draft.channels.includes('sms') && (
              <PreviewFrame label="SMS">
                <div className="max-w-[90%] rounded-2xl rounded-bl-md bg-slate-200 px-3 py-2 text-xs break-words whitespace-pre-wrap text-slate-900 dark:bg-slate-700 dark:text-slate-100">
                  {renderedBody}
                </div>
              </PreviewFrame>
            )}
            {draft.channels.includes('email') && (
              <PreviewFrame label="Email">
                <div className="overflow-hidden rounded-xl bg-white text-slate-800 shadow-sm dark:bg-slate-800 dark:text-slate-100">
                  <div className="border-b border-slate-200 px-3 py-2 dark:border-slate-700">
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">From {settings.name}</p>
                    <p className="truncate text-xs font-semibold">{renderedSubject || '(no subject)'}</p>
                  </div>
                  <p className="px-3 py-2.5 text-xs break-words whitespace-pre-wrap">{renderedBody}</p>
                  <p className="border-t border-slate-200 px-3 py-2 text-[10px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    {settings.address} · {settings.phone}
                  </p>
                </div>
              </PreviewFrame>
            )}
          </div>
        )}
      </Card>
    </form>
  );
}

function PreviewFrame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <figure className="min-w-0">
      <figcaption className="mb-1.5 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">{label}</figcaption>
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3">{children}</div>
    </figure>
  );
}
