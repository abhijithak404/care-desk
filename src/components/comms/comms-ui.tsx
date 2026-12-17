'use client';

import React from 'react';
import { AlertCircle, Check, CheckCheck, CircleSlash, Clock3, FlaskConical, MessageCircle, MessageSquareText } from 'lucide-react';
import { cx } from '@/components/ui/primitives';
import { formatDateMedium, formatTime12 } from '@/lib/dates';
import type { NotificationTemplate } from '@/types/clinic';
import type { OutboundChannel, OutboundStatus } from '@/types/comms';

/** WhatsApp brand accent — used sparingly (icons, small dots). */
export const WA_TEXT = 'text-green-600 dark:text-green-400';
export const WA_SOFT = 'bg-green-50 text-green-700 dark:bg-green-950/50 dark:text-green-300';

export const CHANNEL_LABEL: Record<OutboundChannel, string> = { whatsapp: 'WhatsApp', sms: 'SMS' };

export function ChannelIcon({ channel, className, plain }: { channel: OutboundChannel | null; className?: string; /** Inherit the text colour. */ plain?: boolean }) {
  if (channel === 'whatsapp') return <MessageCircle className={cx('h-4 w-4', !plain && WA_TEXT, className)} aria-hidden="true" />;
  if (channel === 'sms') return <MessageSquareText className={cx('h-4 w-4', !plain && 'text-sky-600 dark:text-sky-400', className)} aria-hidden="true" />;
  return <CircleSlash className={cx('h-4 w-4', !plain && 'text-amber-600 dark:text-amber-400', className)} aria-hidden="true" />;
}

/** Small channel badge: WhatsApp / SMS / No consent. */
export function ChannelBadge({ channel, className }: { channel: OutboundChannel | null; className?: string }) {
  const tone =
    channel === 'whatsapp'
      ? 'border-green-200 dark:border-green-800/60 ' + WA_SOFT
      : channel === 'sms'
        ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300'
        : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300';
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap', tone, className)}>
      <ChannelIcon channel={channel} plain className="h-3 w-3" />
      {channel ? CHANNEL_LABEL[channel] : 'No consent'}
    </span>
  );
}

export const STATUS_LABEL: Record<OutboundStatus, string> = {
  queued: 'Queued',
  sent: 'Sent',
  delivered: 'Delivered',
  read: 'Read',
  failed: 'Failed',
  skipped: 'Not sent',
};

/** Status ticks: sent ✓, delivered ✓✓, read blue ✓✓, failed / skipped with reason. */
export function StatusTicks({ status, note, className }: { status: OutboundStatus; note?: string; className?: string }) {
  const label = STATUS_LABEL[status];
  if (status === 'failed' || status === 'skipped') {
    const Icon = status === 'failed' ? AlertCircle : CircleSlash;
    return (
      <span
        className={cx(
          'inline-flex min-w-0 items-center gap-1 text-xs font-medium',
          status === 'failed' ? 'text-rose-600 dark:text-rose-400' : 'text-amber-700 dark:text-amber-300',
          className
        )}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {label}
          {note ? ` · ${note}` : ''}
        </span>
      </span>
    );
  }
  const Icon = status === 'queued' ? Clock3 : status === 'sent' ? Check : CheckCheck;
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 text-xs font-medium',
        status === 'read' ? 'text-sky-600 dark:text-sky-400' : 'text-[var(--text-muted)]',
        className
      )}
      title={label}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}

/** Dashed "Demo" tag for simulated actions. */
export function DemoTag({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full border border-dashed border-violet-300 px-1.5 py-px text-[10px] font-semibold tracking-wide text-violet-700 uppercase dark:border-violet-700 dark:text-violet-300',
        className
      )}
    >
      <FlaskConical className="h-3 w-3" aria-hidden="true" />
      Demo
    </span>
  );
}

/** Button style for demo-only actions (dashed, violet). */
export const demoBtn =
  'inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed border-violet-300 bg-transparent px-3 text-xs font-semibold text-violet-700 transition hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-60 dark:border-violet-700 dark:text-violet-300 dark:hover:bg-violet-950/40';

export function templateLabel(key: string, templates: NotificationTemplate[]): string {
  if (key === 'custom') return 'Custom message';
  return templates.find((t) => t.key === key)?.label ?? key.replace(/_/g, ' ');
}

/** Templates that can go out on WhatsApp or SMS. */
export function messagingTemplates(templates: NotificationTemplate[]): NotificationTemplate[] {
  return templates.filter((t) => t.channels.includes('whatsapp') || t.channels.includes('sms'));
}

export function whenLabel(date: string, time: string, today: string): string {
  return date === today ? formatTime12(time) : `${formatDateMedium(date)}, ${formatTime12(time)}`;
}

/** Chat-bubble preview of an outgoing WhatsApp (green) or SMS (grey) message. */
export function WhatsAppBubble({ channel, text, placeholder }: { channel: OutboundChannel; text: string; placeholder?: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3">
      <div
        className={cx(
          'ml-auto max-w-[92%] rounded-2xl rounded-br-md px-3 py-2 text-xs [overflow-wrap:anywhere] whitespace-pre-wrap shadow-xs',
          channel === 'whatsapp'
            ? 'bg-green-100 text-slate-900 dark:bg-green-900/50 dark:text-green-50'
            : 'bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100'
        )}
      >
        {text.trim() ? text : <span className="italic opacity-70">{placeholder ?? 'Nothing to preview yet.'}</span>}
        <span className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-70">
          now
          {channel === 'whatsapp' && <CheckCheck className="h-3 w-3" aria-hidden="true" />}
        </span>
      </div>
    </div>
  );
}
