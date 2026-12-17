'use client';

import React, { useMemo, useState } from 'react';
import { ArrowLeft, Bell, History, Mail, Megaphone, MessageSquareText, Send, ShieldCheck, UserX, Users } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, EmptyState, FieldError, FieldLabel, Pill, Segmented, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { isActiveAppointment } from '@/lib/scheduling';
import type { Broadcast, Patient } from '@/types/clinic';
import { formatStamp, hasChannelConsent } from './inbox-utils';
import { useSessionKey } from './useSessionKey';

type Channel = Broadcast['channels'][number];
type AudienceKind = 'all' | 'today' | 'doctor' | 'tag';

const CHANNELS: { value: Channel; label: string; icon: typeof Bell }[] = [
  { value: 'push', label: 'App push', icon: Bell },
  { value: 'sms', label: 'SMS', icon: MessageSquareText },
  { value: 'email', label: 'Email', icon: Mail },
];

export function BroadcastDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const session = useSessionKey(open);
  return <BroadcastInner key={session} open={open} onClose={onClose} />;
}

function BroadcastInner({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { patients, appointments, todayAppointments, doctors, broadcasts, today, sendBroadcast } = useClinic();
  const [view, setView] = useState<'new' | 'history'>('new');
  const [step, setStep] = useState<'compose' | 'confirm'>('compose');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [channels, setChannels] = useState<Channel[]>(['push', 'sms']);
  const [kind, setKind] = useState<AudienceKind>('all');
  const [doctorId, setDoctorId] = useState(doctors[0]?.id ?? '');
  const tagOptions = useMemo(() => {
    const set = new Set<string>();
    patients.filter((p) => p.isActive).forEach((p) => [...p.tags, ...p.chronicConditions].forEach((t) => set.add(t)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [patients]);
  const [tag, setTag] = useState(tagOptions[0] ?? '');
  const [submitted, setSubmitted] = useState(false);

  const audience: Patient[] = useMemo(() => {
    if (kind === 'all') return patients.filter((p) => p.isActive);
    if (kind === 'today') {
      const ids = new Set(todayAppointments.filter(isActiveAppointment).map((a) => a.patientId));
      return patients.filter((p) => ids.has(p.id));
    }
    if (kind === 'doctor') {
      const ids = new Set(
        appointments.filter((a) => a.doctorId === doctorId && a.date >= today && isActiveAppointment(a)).map((a) => a.patientId)
      );
      return patients.filter((p) => ids.has(p.id));
    }
    return patients.filter((p) => p.isActive && (p.tags.includes(tag) || p.chronicConditions.includes(tag)));
  }, [appointments, doctorId, kind, patients, tag, today, todayAppointments]);

  const reachable = audience.filter((p) => hasChannelConsent(p, channels)).length;
  const skipped = audience.length - reachable;

  const errors = {
    subject: !subject.trim() ? 'Add a subject.' : undefined,
    body: !body.trim() ? 'Write the announcement.' : undefined,
    channels: channels.length === 0 ? 'Pick at least one channel.' : undefined,
    audience: reachable === 0 ? 'Nobody in this audience can be reached on the selected channels.' : undefined,
  };
  const hasErrors = Object.values(errors).some(Boolean);

  const audienceLabel =
    kind === 'all'
      ? 'All active patients'
      : kind === 'today'
        ? 'Patients booked today'
        : kind === 'doctor'
          ? `Upcoming patients of ${doctors.find((d) => d.id === doctorId)?.name ?? 'doctor'}`
          : `Patients tagged “${tag}”`;

  const toggleChannel = (ch: Channel) =>
    setChannels((prev) => (prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch]));

  const review = () => {
    setSubmitted(true);
    if (!hasErrors) setStep('confirm');
  };

  const send = () => {
    sendBroadcast({
      subject: subject.trim(),
      body: body.trim(),
      channels,
      audience: kind === 'all' ? 'all' : kind === 'today' ? 'today' : kind === 'doctor' ? { doctorId } : { tag },
    });
    onClose();
  };

  const footer =
    view === 'history' ? (
      <div className="flex justify-end">
        <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onClose}>
          Close
        </button>
      </div>
    ) : step === 'compose' ? (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--text-secondary)]" aria-live="polite">
          <span className="font-semibold text-[var(--text-primary)] tabular-nums">{reachable}</span> will receive it
          {skipped > 0 && <> · {skipped} skipped</>}
        </p>
        <div className="flex gap-2">
          <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn-primary h-10 px-4 text-sm" onClick={review}>
            Review
          </button>
        </div>
      </div>
    ) : (
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="btn-secondary h-10 gap-1.5 px-4 text-sm" onClick={() => setStep('compose')}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Edit
        </button>
        <button type="button" className="btn-primary h-10 gap-1.5 px-4 text-sm" onClick={send}>
          <Send className="h-4 w-4" aria-hidden="true" /> Send to {reachable} patient{reachable === 1 ? '' : 's'}
        </button>
      </div>
    );

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId="broadcast-title"
      title="Broadcast announcement"
      subtitle="Notify a group of patients — consent is checked per channel"
      maxWidthClass="max-w-2xl"
      footer={footer}
    >
      <div className="mb-4">
        <Segmented
          label="Broadcast view"
          size="sm"
          value={view}
          onChange={setView}
          options={[
            { value: 'new', label: 'New broadcast' },
            { value: 'history', label: 'History', count: broadcasts.length },
          ]}
        />
      </div>

      {view === 'history' ? (
        broadcasts.length === 0 ? (
          <EmptyState icon={History} title="No broadcasts yet" description="Announcements you send will be listed here." />
        ) : (
          <ul className="space-y-2.5">
            {broadcasts.map((b) => (
              <li key={b.id} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0 text-sm font-semibold text-[var(--text-primary)]">{b.subject}</p>
                  <span className="shrink-0 text-xs text-[var(--text-muted)]">{formatStamp(b.sentAt, today)}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">{b.body}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Pill tone="emerald">
                    <Users className="h-3 w-3" aria-hidden="true" /> {b.recipientCount} sent
                  </Pill>
                  {b.skippedNoConsent > 0 && (
                    <Pill tone="amber">
                      <UserX className="h-3 w-3" aria-hidden="true" /> {b.skippedNoConsent} skipped
                    </Pill>
                  )}
                  {b.channels.map((c) => (
                    <Pill key={c}>{CHANNELS.find((x) => x.value === c)?.label ?? c}</Pill>
                  ))}
                  <span className="text-[11px] text-[var(--text-muted)]">by {b.sentBy}</span>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : step === 'confirm' ? (
        <div className="space-y-4">
          <Alert tone="brand" icon={ShieldCheck}>
            Ready to send to <strong>{reachable}</strong> patient{reachable === 1 ? '' : 's'} ({audienceLabel.toLowerCase()}).
            {skipped > 0 && ` ${skipped} will be skipped because they haven’t consented to these channels.`} This can’t be undone.
          </Alert>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <p className="text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">Preview</p>
            <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">{subject}</p>
            <p className="mt-1 text-sm whitespace-pre-wrap text-[var(--text-secondary)]">{body}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {channels.map((c) => (
                <Pill key={c} tone="brand">
                  {CHANNELS.find((x) => x.value === c)?.label}
                </Pill>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <FieldLabel htmlFor="bc-subject" required>
              Subject
            </FieldLabel>
            <input
              id="bc-subject"
              className="field"
              value={subject}
              maxLength={80}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Clinic closed on Friday"
              aria-invalid={(submitted && Boolean(errors.subject)) || undefined}
              aria-describedby="bc-subject-error"
            />
            <FieldError id="bc-subject-error">{submitted && errors.subject}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="bc-body" required hint={`${body.length}/480`}>
              Message
            </FieldLabel>
            <textarea
              id="bc-body"
              rows={4}
              maxLength={480}
              className="field h-auto py-2"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Keep it short — SMS is limited to a few lines."
              aria-invalid={(submitted && Boolean(errors.body)) || undefined}
              aria-describedby="bc-body-error"
            />
            <FieldError id="bc-body-error">{submitted && errors.body}</FieldError>
          </div>

          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Channels</legend>
            <div className="flex flex-wrap gap-2">
              {CHANNELS.map(({ value, label, icon: Icon }) => {
                const on = channels.includes(value);
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleChannel(value)}
                    className={cx('chip h-9 gap-1.5 px-3.5', on && 'chip-on')}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
                  </button>
                );
              })}
            </div>
            <FieldError>{submitted && errors.channels}</FieldError>
          </fieldset>

          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Audience</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(
                [
                  ['all', 'All active patients'],
                  ['today', 'Today’s patients'],
                  ['doctor', 'A doctor’s upcoming patients'],
                  ['tag', 'Patients with a tag'],
                ] as [AudienceKind, string][]
              ).map(([value, label]) => (
                <label
                  key={value}
                  className={cx(
                    'flex cursor-pointer items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-sm transition',
                    kind === value
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] font-semibold text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  )}
                >
                  <input
                    type="radio"
                    name="bc-audience"
                    value={value}
                    checked={kind === value}
                    onChange={() => setKind(value)}
                    className="accent-[var(--brand-primary)]"
                  />
                  {label}
                </label>
              ))}
            </div>
            {kind === 'doctor' && (
              <div className="mt-2">
                <label htmlFor="bc-doctor" className="sr-only">
                  Doctor
                </label>
                <select id="bc-doctor" className="field" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} · {d.specialty}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {kind === 'tag' && (
              <div className="mt-2">
                <label htmlFor="bc-tag" className="sr-only">
                  Tag
                </label>
                <select id="bc-tag" className="field" value={tag} onChange={(e) => setTag(e.target.value)}>
                  {tagOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </fieldset>

          <div className="grid grid-cols-3 gap-2" aria-live="polite">
            <PreviewStat label="In audience" value={audience.length} icon={Users} />
            <PreviewStat label="Will receive" value={reachable} icon={Megaphone} tone="brand" />
            <PreviewStat label="No consent" value={skipped} icon={UserX} tone={skipped ? 'amber' : undefined} />
          </div>
          <FieldError>{submitted && errors.audience}</FieldError>
          <p className="text-xs text-[var(--text-muted)]">
            Patients are only contacted on channels they’ve consented to. {broadcasts[0] ? `Last broadcast: ${formatStamp(broadcasts[0].sentAt, today)}.` : ''}
          </p>
        </div>
      )}
    </NativeDialog>
  );
}

function PreviewStat({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: typeof Users;
  tone?: 'brand' | 'amber';
}) {
  return (
    <div
      className={cx(
        'rounded-2xl border p-3',
        tone === 'brand'
          ? 'border-teal-200 bg-[var(--brand-soft)] dark:border-teal-800/60'
          : tone === 'amber'
            ? 'border-amber-200 bg-amber-50 dark:border-amber-800/60 dark:bg-amber-950/40'
            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
      )}
    >
      <p className="flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
        <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span className="truncate">{label}</span>
      </p>
      <p className="mt-1 text-xl font-bold text-[var(--text-primary)] tabular-nums">{value}</p>
    </div>
  );
}
