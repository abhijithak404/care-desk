'use client';

import React, { useMemo, useState } from 'react';
import { Search, SearchX } from 'lucide-react';
import { Card, EmptyState, StatTile } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { useComms } from '@/context/CommsContext';
import type { OutboundChannel, OutboundStatus } from '@/types/comms';
import { MessageLog } from '@/components/comms/MessageLog';
import { STATUS_LABEL, templateLabel } from '@/components/comms/comms-ui';

const STATUSES: OutboundStatus[] = ['sent', 'delivered', 'read', 'failed', 'skipped'];

/** Every WhatsApp / SMS the clinic has sent, with filters. */
export function OutboxView() {
  const { notificationTemplates, today } = useClinic();
  const { outbox } = useComms();
  const [channel, setChannel] = useState<OutboundChannel | 'all'>('all');
  const [status, setStatus] = useState<OutboundStatus | 'all'>('all');
  const [template, setTemplate] = useState('all');
  const [query, setQuery] = useState('');

  const templateKeys = useMemo(() => [...new Set(outbox.map((m) => m.templateKey))], [outbox]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    return outbox.filter(
      (m) =>
        (channel === 'all' || m.channel === channel) &&
        (status === 'all' || m.status === status) &&
        (template === 'all' || m.templateKey === template) &&
        (!q || m.patientName.toLowerCase().includes(q) || m.body.toLowerCase().includes(q) || (digits.length > 2 && m.phone.replace(/\D/g, '').includes(digits)))
    );
  }, [channel, outbox, query, status, template]);

  const todays = outbox.filter((m) => m.date === today);
  const delivered = todays.filter((m) => m.status === 'delivered' || m.status === 'read').length;
  const problems = todays.filter((m) => m.status === 'failed' || m.status === 'skipped').length;
  const replies = outbox.filter((m) => m.reply).length;
  const anyFilter = channel !== 'all' || status !== 'all' || template !== 'all' || Boolean(query.trim());
  const clear = () => {
    setChannel('all');
    setStatus('all');
    setTemplate('all');
    setQuery('');
  };

  return (
    <div className="min-w-0 space-y-4">
      <section aria-label="Today’s messaging" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Sent today" value={todays.length} />
        <StatTile label="Delivered or read" value={delivered} tone="sky" />
        <StatTile label="Not sent or failed" value={problems} tone={problems ? 'rose' : 'slate'} hint={problems ? 'Usually missing consent' : undefined} />
        <StatTile label="Patient replies" value={replies} tone="violet" />
      </section>

      <Card>
        <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_10rem_10rem_14rem]">
          <div className="relative min-w-0">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
            <input
              type="search"
              className="field pl-9"
              placeholder="Search patient, phone or text"
              aria-label="Search messages"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select className="field min-w-0" aria-label="Channel" value={channel} onChange={(e) => setChannel(e.target.value as OutboundChannel | 'all')}>
            <option value="all">All channels</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="sms">SMS</option>
          </select>
          <select className="field min-w-0" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as OutboundStatus | 'all')}>
            <option value="all">Any status</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
          <select className="field min-w-0" aria-label="Template" value={template} onChange={(e) => setTemplate(e.target.value)}>
            <option value="all">All templates</option>
            {templateKeys.map((k) => (
              <option key={k} value={k}>
                {templateLabel(k, notificationTemplates)}
              </option>
            ))}
          </select>
        </div>

        <p className="mb-3 text-xs text-[var(--text-secondary)]" aria-live="polite">
          {filtered.length} message{filtered.length === 1 ? '' : 's'}
          {anyFilter && (
            <>
              {' · '}
              <button type="button" className="font-semibold text-[var(--brand-primary)] hover:underline" onClick={clear}>
                Clear filters
              </button>
            </>
          )}
        </p>

        {outbox.length > 0 && filtered.length === 0 ? (
          <EmptyState compact icon={SearchX} title="No messages match" description="Try another search or clear the filters." />
        ) : (
          <MessageLog
            messages={filtered}
            label="WhatsApp and SMS sent"
            emptyTitle="No WhatsApp or SMS sent yet"
            emptyDescription="Reminders, payment links and messages to patients will be listed here with delivery ticks."
          />
        )}
      </Card>
    </div>
  );
}
