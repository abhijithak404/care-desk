'use client';

import React, { useState } from 'react';
import {
  CalendarSync,
  Check,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  FlaskConical,
  KeyRound,
  Mail,
  MessageSquareText,
  RefreshCw,
  Send,
  Smartphone,
  Webhook,
} from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, Card, CardHeader, FieldLabel, Pill, cx } from '@/components/ui/primitives';
import { ConfirmDialog, SectionIntro, TextField, useCopy } from './shared';

interface IntegrationDef {
  id: string;
  name: string;
  description: string;
  icon: typeof Mail;
  providers: string[];
  fields: { id: string; label: string; secret?: boolean; placeholder?: string }[];
}

const INTEGRATIONS: IntegrationDef[] = [
  {
    id: 'sms',
    name: 'SMS gateway',
    description: 'Reminders, delay notices and confirmations by text. Templates must be registered on the TRAI DLT portal.',
    icon: MessageSquareText,
    providers: ['MSG91', 'Gupshup', 'Twilio'],
    fields: [
      { id: 'sender', label: 'DLT sender ID (header)', placeholder: 'KAVERI' },
      { id: 'entity', label: 'DLT principal entity ID', placeholder: '1201…' },
      { id: 'key', label: 'API key', secret: true },
    ],
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp Business',
    description: 'Appointment reminders, report links and payment links on WhatsApp using approved templates.',
    icon: MessageSquareText,
    providers: ['WhatsApp Cloud API', 'Gupshup', 'Interakt'],
    fields: [
      { id: 'number', label: 'Business phone number', placeholder: '+91 80 4123 7700' },
      { id: 'key', label: 'Access token', secret: true },
    ],
  },
  {
    id: 'email',
    name: 'Email provider',
    description: 'Visit summaries, report notifications and invites.',
    icon: Mail,
    providers: ['SendGrid', 'Amazon SES', 'Postmark'],
    fields: [
      { id: 'from', label: 'From address', placeholder: 'no-reply@clinic.example' },
      { id: 'key', label: 'API key', secret: true },
    ],
  },
  {
    id: 'push',
    name: 'Push notifications',
    description: 'Patient app alerts through FCM (Android) and APNs (iOS).',
    icon: Smartphone,
    providers: ['Firebase Cloud Messaging + APNs'],
    fields: [
      { id: 'project', label: 'FCM project ID', placeholder: 'caredesk-prod' },
      { id: 'key', label: 'APNs key ID', secret: true },
    ],
  },
  {
    id: 'payments',
    name: 'Payments',
    description: 'UPI, cards and net banking for online booking fees and payment links.',
    icon: CreditCard,
    providers: ['Razorpay', 'PayU', 'Cashfree'],
    fields: [
      { id: 'account', label: 'Key ID', placeholder: 'rzp_live_…' },
      { id: 'vpa', label: 'Clinic UPI ID (VPA)', placeholder: 'kavericlinic@upi' },
      { id: 'key', label: 'Key secret', secret: true },
    ],
  },
  {
    id: 'abdm',
    name: 'ABDM (Ayushman Bharat Digital Mission)',
    description: 'Verify ABHA numbers, scan-and-share registration and link health records to patients’ ABHA.',
    icon: Smartphone,
    providers: ['ABDM sandbox', 'ABDM production'],
    fields: [
      { id: 'hfr', label: 'Health Facility Registry (HFR) ID', placeholder: 'IN29…' },
      { id: 'client', label: 'Client ID', placeholder: 'SBX_…' },
      { id: 'key', label: 'Client secret', secret: true },
    ],
  },
  {
    id: 'lis',
    name: 'Lab system (LIS)',
    description: 'Receive lab results straight into Reports.',
    icon: FlaskConical,
    providers: ['HL7 v2 over MLLP', 'FHIR R4'],
    fields: [
      { id: 'endpoint', label: 'Endpoint URL', placeholder: 'https://lab.example/fhir' },
      { id: 'key', label: 'Client secret', secret: true },
    ],
  },
  {
    id: 'calendar',
    name: 'Calendar sync',
    description: 'ICS feed per doctor for Google, Outlook or Apple Calendar.',
    icon: CalendarSync,
    providers: ['ICS feed', 'Google Calendar', 'Microsoft 365'],
    fields: [{ id: 'scope', label: 'Doctors included', placeholder: 'All active doctors' }],
  },
];

const WEBHOOK_EVENTS = ['appointment.created', 'appointment.rescheduled', 'appointment.cancelled', 'patient.checked_in', 'report.shared'];

function randomKey() {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return `cd_live_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export function IntegrationsSection() {
  const { pushToast } = useClinic();
  const [connected, setConnected] = useState<Record<string, string>>({ sms: 'Twilio', push: 'Firebase Cloud Messaging + APNs' });
  const [configuring, setConfiguring] = useState<IntegrationDef | null>(null);

  return (
    <div className="space-y-5">
      <SectionIntro title="Integrations & API" description="Connect messaging, payments and lab systems." />
      <Alert tone="sky">
        <strong>Demo configuration.</strong> Nothing here connects to a real service. Changes stay in this browser tab and reset on reload.
      </Alert>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {INTEGRATIONS.map((i) => {
          const provider = connected[i.id];
          return (
            <Card key={i.id} className="flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)]">
                  <i.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                {provider ? (
                  <Pill tone="emerald">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                    Connected
                  </Pill>
                ) : (
                  <Pill>Not connected</Pill>
                )}
              </div>
              <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">{i.name}</h3>
              <p className="mt-0.5 flex-1 text-xs text-[var(--text-secondary)]">{i.description}</p>
              {provider && <p className="mt-2 truncate text-xs font-medium text-[var(--text-primary)]">via {provider}</p>}
              <button type="button" onClick={() => setConfiguring(i)} className="btn-secondary mt-4 h-9 self-start px-4 text-sm" aria-label={`Configure ${i.name}`}>
                Configure
              </button>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ApiKeyCard />
        <WebhookCard onTest={(url) => pushToast({ title: 'Test event sent', description: `POST ${url} · 200 OK (demo)`, variant: 'success' })} />
      </div>

      <NativeDialog
        open={configuring !== null}
        onClose={() => setConfiguring(null)}
        titleId="integration-title"
        title={configuring ? `Configure ${configuring.name}` : 'Configure'}
        subtitle="Demo only: credentials are not stored or sent anywhere."
        maxWidthClass="max-w-md"
      >
        {configuring && (
          <IntegrationForm
            key={configuring.id}
            def={configuring}
            current={connected[configuring.id]}
            onSave={(provider) => {
              setConnected((c) => ({ ...c, [configuring.id]: provider }));
              pushToast({ title: `${configuring.name} connected`, description: `${provider} (demo)`, variant: 'success' });
              setConfiguring(null);
            }}
            onDisconnect={() => {
              setConnected((c) => {
                const next = { ...c };
                delete next[configuring.id];
                return next;
              });
              pushToast({ title: `${configuring.name} disconnected`, variant: 'info' });
              setConfiguring(null);
            }}
            onCancel={() => setConfiguring(null)}
          />
        )}
      </NativeDialog>
    </div>
  );
}

function IntegrationForm({
  def,
  current,
  onSave,
  onDisconnect,
  onCancel,
}: {
  def: IntegrationDef;
  current?: string;
  onSave: (provider: string) => void;
  onDisconnect: () => void;
  onCancel: () => void;
}) {
  const [provider, setProvider] = useState(current ?? def.providers[0]);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(def.fields.map((f) => [f.id, current && f.secret ? '••••••••••••' : '']))
  );
  const [submitted, setSubmitted] = useState(false);
  const missing = def.fields.filter((f) => !values[f.id]?.trim() && !f.placeholder?.startsWith('All'));

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setSubmitted(true);
        if (missing.length) return;
        onSave(provider);
      }}
      className="space-y-4"
    >
      <div>
        <FieldLabel htmlFor="int-provider">Provider</FieldLabel>
        <select id="int-provider" className="field" value={provider} onChange={(e) => setProvider(e.target.value)}>
          {def.providers.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </div>
      {def.fields.map((f) => (
        <TextField
          key={f.id}
          id={`int-${f.id}`}
          label={f.label}
          type={f.secret ? 'password' : 'text'}
          autoComplete="off"
          placeholder={f.placeholder}
          value={values[f.id] ?? ''}
          onChange={(v) => setValues((s) => ({ ...s, [f.id]: v }))}
          error={submitted && missing.includes(f) ? `Enter the ${f.label.toLowerCase()}.` : undefined}
        />
      ))}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        {current && (
          <button type="button" onClick={onDisconnect} className="mr-auto h-10 px-2 text-sm font-semibold text-rose-600 hover:underline dark:text-rose-400">
            Disconnect
          </button>
        )}
        <button type="button" onClick={onCancel} className="btn-secondary h-10 px-4 text-sm">
          Cancel
        </button>
        <button type="submit" className="btn-primary h-10 px-4 text-sm">
          {current ? 'Save' : 'Connect'}
        </button>
      </div>
    </form>
  );
}

function ApiKeyCard() {
  const { pushToast } = useClinic();
  const { copy, copied } = useCopy();
  const [key, setKey] = useState('cd_live_4f1a9c27b83e60d5a2f9c1e7b04d38a6e5c2f1b9');
  const [created, setCreated] = useState('Created with the clinic account');
  const [revealed, setRevealed] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const masked = `${key.slice(0, 8)}${'•'.repeat(24)}${key.slice(-4)}`;

  return (
    <Card>
      <CardHeader icon={KeyRound} title="API key" description="For server-to-server access to bookings and patients. Keep it secret." />
      <FieldLabel htmlFor="api-key">Live key</FieldLabel>
      <div className="flex flex-wrap gap-2">
        <input id="api-key" readOnly className="field min-w-0 flex-1 font-mono text-xs" value={revealed ? key : masked} aria-describedby="api-key-meta" />
        <div className="flex gap-2">
          <button type="button" onClick={() => setRevealed((r) => !r)} className="btn-secondary h-10 w-10 shrink-0" aria-label={revealed ? 'Hide key' : 'Reveal key'} aria-pressed={revealed}>
            {revealed ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
          </button>
          <button type="button" onClick={() => copy(key, 'API key copied')} className="btn-secondary h-10 w-10 shrink-0" aria-label="Copy key">
            {copied === key ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>
      <p id="api-key-meta" className="mt-1.5 text-xs text-[var(--text-muted)]">{created}</p>
      <button type="button" onClick={() => setConfirm(true)} className="btn-secondary mt-4 h-9 px-4 text-sm">
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        Regenerate key
      </button>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        titleId="regen-key-title"
        title="Regenerate API key?"
        confirmLabel="Regenerate"
        destructive
        onConfirm={() => {
          setKey(randomKey());
          setCreated(`Regenerated ${new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`);
          setRevealed(true);
          setConfirm(false);
          pushToast({ title: 'New API key created', description: 'The old key stopped working. Update your integrations.', variant: 'warning' });
        }}
      >
        <p>The current key stops working immediately. Any system using it will fail until you update it with the new key.</p>
      </ConfirmDialog>
    </Card>
  );
}

function WebhookCard({ onTest }: { onTest: (url: string) => void }) {
  const { pushToast } = useClinic();
  const [url, setUrl] = useState('');
  const [saved, setSaved] = useState('');
  const [events, setEvents] = useState<string[]>(['appointment.created', 'appointment.cancelled']);
  const [error, setError] = useState<string | undefined>();

  const validate = (v: string) => (v && !/^https:\/\/[^\s/$.?#].[^\s]*$/i.test(v) ? 'Use a full https:// URL.' : undefined);

  return (
    <Card>
      <CardHeader icon={Webhook} title="Webhooks" description="We POST booking events to your endpoint as JSON." />
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const err = validate(url.trim()) ?? (!url.trim() ? 'Enter an endpoint URL.' : undefined);
          setError(err);
          if (err) return;
          setSaved(url.trim());
          pushToast({ title: 'Webhook saved', description: `${events.length} event${events.length === 1 ? '' : 's'} (demo)`, variant: 'success' });
        }}
        className="space-y-4"
      >
        <TextField id="webhook-url" label="Endpoint URL" type="url" placeholder="https://example.com/caredesk/webhook" value={url} onChange={setUrl} onBlur={() => setError(validate(url.trim()))} error={error} />
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Events</legend>
          <div className="flex flex-wrap gap-2">
            {WEBHOOK_EVENTS.map((ev) => {
              const on = events.includes(ev);
              return (
                <button key={ev} type="button" aria-pressed={on} onClick={() => setEvents((s) => (on ? s.filter((x) => x !== ev) : [...s, ev]))} className={cx('chip font-mono text-[11px]', on && 'chip-on')}>
                  {ev}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn-primary h-9 px-4 text-sm">
            Save webhook
          </button>
          <button type="button" disabled={!saved} onClick={() => onTest(saved)} className="btn-secondary h-9 px-4 text-sm">
            <Send className="h-4 w-4" aria-hidden="true" />
            Send test event
          </button>
        </div>
      </form>
    </Card>
  );
}
