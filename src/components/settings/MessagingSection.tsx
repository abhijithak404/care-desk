'use client';

import React, { useMemo, useState } from 'react';
import { BellRing, Info, MessageCircle, Moon, Save, Undo2 } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { useComms } from '@/context/CommsContext';
import { Card, CardHeader, FieldError, FieldLabel, Toggle } from '@/components/ui/primitives';
import { formatTime12 } from '@/lib/dates';
import type { CommsSettings } from '@/types/comms';
import { ReadOnlyNotice, SectionIntro, TextField } from './shared';

const KEYS: (keyof CommsSettings)[] = ['whatsappEnabled', 'businessNumber', 'smsFallback', 'reminder24h', 'reminder2h', 'autoSend', 'quietStart', 'quietEnd'];

function changedKeys(a: CommsSettings, b: CommsSettings) {
  return KEYS.filter((k) => a[k] !== b[k]);
}

function validate(d: CommsSettings): Partial<Record<keyof CommsSettings, string>> {
  const e: Partial<Record<keyof CommsSettings, string>> = {};
  const digits = d.businessNumber.replace(/\D/g, '');
  if (d.whatsappEnabled && !d.businessNumber.trim()) e.businessNumber = 'Enter the WhatsApp Business number.';
  else if (d.businessNumber.trim() && (digits.length < 10 || digits.length > 13)) e.businessNumber = 'Enter a valid number, e.g. +91 80 4123 7700.';
  if (!d.quietStart) e.quietStart = 'Pick a start time.';
  if (!d.quietEnd) e.quietEnd = 'Pick an end time.';
  else if (d.quietStart && d.quietStart === d.quietEnd) e.quietEnd = 'Start and end can’t be the same.';
  return e;
}

/** Settings → WhatsApp & reminders (admin). */
export function MessagingSection() {
  const { permissions } = useClinic();
  const { commsSettings, updateCommsSettings } = useComms();
  const canEdit = permissions.canManageSettings;

  const [draft, setDraft] = useState<CommsSettings>(commsSettings);
  const [base, setBase] = useState<CommsSettings>(commsSettings);
  const [submitted, setSubmitted] = useState(false);

  // Pick up outside changes when nothing is pending.
  if (commsSettings !== base) {
    setBase(commsSettings);
    if (changedKeys(draft, base).length === 0) setDraft(commsSettings);
  }

  const changes = useMemo(() => changedKeys(draft, commsSettings), [draft, commsSettings]);
  const dirty = changes.length > 0;
  const errors = useMemo(() => validate(draft), [draft]);
  const errorKeys = Object.keys(errors) as (keyof CommsSettings)[];
  const show = (k: keyof CommsSettings) => (submitted ? errors[k] : undefined);
  const set = <K extends keyof CommsSettings>(k: K, v: CommsSettings[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const disabled = !canEdit;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (errorKeys.length) {
      document.getElementById(`ms-${errorKeys[0]}`)?.focus();
      return;
    }
    const patch: Partial<CommsSettings> = {};
    changes.forEach((k) => {
      (patch as Record<string, unknown>)[k] = draft[k];
    });
    if (patch.businessNumber !== undefined) patch.businessNumber = patch.businessNumber.trim();
    updateCommsSettings(patch);
    setSubmitted(false);
  };

  const discard = () => {
    setDraft(commsSettings);
    setSubmitted(false);
  };

  return (
    <form onSubmit={save} noValidate className="space-y-5 pb-24">
      <SectionIntro title="WhatsApp & reminders" description="How CareDesk reaches patients on WhatsApp and SMS, and when reminders go out." />
      {!canEdit && <ReadOnlyNotice>Only an administrator can change messaging settings.</ReadOnlyNotice>}

      <Card>
        <CardHeader title="WhatsApp" icon={MessageCircle} description="Sent from your WhatsApp Business number." />
        <div className="space-y-4">
          <Toggle
            id="ms-whatsappEnabled"
            checked={draft.whatsappEnabled}
            onChange={(v) => set('whatsappEnabled', v)}
            disabled={disabled}
            label="Send messages on WhatsApp"
            description="Patients who agreed to WhatsApp get reminders, payment links and receipts there."
          />
          <TextField
            id="ms-businessNumber"
            label="WhatsApp Business number"
            value={draft.businessNumber}
            onChange={(v) => set('businessNumber', v)}
            error={show('businessNumber')}
            disabled={disabled}
            inputMode="tel"
            autoComplete="off"
            placeholder="+91 80 4123 7700"
            maxLength={20}
            className="max-w-sm"
          />
          <Toggle
            id="ms-smsFallback"
            checked={draft.smsFallback}
            onChange={(v) => set('smsFallback', v)}
            disabled={disabled}
            label="Fall back to SMS"
            description="Use SMS when a patient hasn’t agreed to WhatsApp but has agreed to SMS."
          />
        </div>
      </Card>

      <Card>
        <CardHeader title="Appointment reminders" icon={BellRing} description="Interactive WhatsApp reminders let patients reply 1 to confirm or 2 to reschedule." />
        <div className="space-y-4">
          <Toggle
            id="ms-reminder24h"
            checked={draft.reminder24h}
            onChange={(v) => set('reminder24h', v)}
            disabled={disabled}
            label="Day before (24 hours)"
            description="For everyone booked tomorrow."
          />
          <Toggle
            id="ms-reminder2h"
            checked={draft.reminder2h}
            onChange={(v) => set('reminder2h', v)}
            disabled={disabled}
            label="2 hours before"
            description="For visits starting in the next 2 hours."
          />
          <div className="border-t border-[var(--border-subtle)] pt-4">
            <Toggle
              id="ms-autoSend"
              checked={draft.autoSend}
              onChange={(v) => set('autoSend', v)}
              disabled={disabled || (!draft.reminder24h && !draft.reminder2h)}
              label="Send automatically"
              description="Due reminders go out on their own while CareDesk is open. When off, the front desk sends them from Appointments."
            />
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Quiet hours" icon={Moon} description="No automatic messages during these hours. Messages staff send by hand still go out." />
        <div className="grid max-w-md grid-cols-2 gap-3">
          <div className="min-w-0">
            <FieldLabel htmlFor="ms-quietStart">From</FieldLabel>
            <input
              id="ms-quietStart"
              type="time"
              className="field tabular-nums"
              value={draft.quietStart}
              disabled={disabled}
              aria-invalid={show('quietStart') ? true : undefined}
              aria-describedby={show('quietStart') ? 'ms-quietStart-error' : undefined}
              onChange={(e) => set('quietStart', e.target.value)}
            />
            <FieldError id="ms-quietStart-error">{show('quietStart')}</FieldError>
          </div>
          <div className="min-w-0">
            <FieldLabel htmlFor="ms-quietEnd">Until</FieldLabel>
            <input
              id="ms-quietEnd"
              type="time"
              className="field tabular-nums"
              value={draft.quietEnd}
              disabled={disabled}
              aria-invalid={show('quietEnd') ? true : undefined}
              aria-describedby={show('quietEnd') ? 'ms-quietEnd-error' : undefined}
              onChange={(e) => set('quietEnd', e.target.value)}
            />
            <FieldError id="ms-quietEnd-error">{show('quietEnd')}</FieldError>
          </div>
        </div>
        {draft.quietStart && draft.quietEnd && draft.quietStart !== draft.quietEnd && (
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            Quiet from {formatTime12(draft.quietStart)} to {formatTime12(draft.quietEnd)}
            {draft.quietStart > draft.quietEnd ? ' the next morning' : ''}.
          </p>
        )}
      </Card>

      <Card>
        <CardHeader title="How it works" icon={Info} />
        <ul className="list-disc space-y-2 pl-5 text-sm text-[var(--text-secondary)]">
          <li>
            <span className="font-semibold text-[var(--text-primary)]">Approved templates.</span> WhatsApp only allows business-started messages from
            templates Meta has approved. Edit wording in Notification templates, then get it approved before use.
          </li>
          <li>
            <span className="font-semibold text-[var(--text-primary)]">DLT for SMS.</span> In India, SMS templates and the sender ID must be registered on a
            DLT portal (TRAI rules), or operators block them.
          </li>
          <li>
            <span className="font-semibold text-[var(--text-primary)]">Consent (DPDP Act).</span> We only message patients who agreed to WhatsApp or SMS.
            Record or withdraw consent on the patient’s profile under Documents & consent. Anyone without consent is skipped and shown in the message log.
          </li>
        </ul>
      </Card>

      {canEdit && dirty && (
        <div className="sticky bottom-4 z-10">
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 shadow-lg"
          >
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {changes.length} unsaved change{changes.length === 1 ? '' : 's'}
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={discard} className="btn-secondary h-10 px-4 text-sm">
                <Undo2 className="h-4 w-4" aria-hidden="true" />
                Discard
              </button>
              <button type="submit" className="btn-primary h-10 px-4 text-sm">
                <Save className="h-4 w-4" aria-hidden="true" />
                Save changes
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
