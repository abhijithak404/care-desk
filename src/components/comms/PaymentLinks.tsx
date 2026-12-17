'use client';

import React, { useState } from 'react';
import { AlertTriangle, Ban, Check, Copy, Link2, RotateCw, Send } from 'lucide-react';
import { useBilling, type InvoiceRow } from '@/context/BillingContext';
import { useClinic } from '@/context/ClinicContext';
import { useComms } from '@/context/CommsContext';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, Card, CardHeader, FieldError, FieldLabel, Pill, Segmented, cx } from '@/components/ui/primitives';
import { useCopy } from '@/components/settings/shared';
import { formatDateMedium, formatTime12 } from '@/lib/dates';
import type { PaymentLink } from '@/types/billing';
import type { OutboundChannel } from '@/types/comms';
import { CHANNEL_LABEL, ChannelBadge, ChannelIcon, DemoTag, WhatsAppBubble, demoBtn } from './comms-ui';

type ChannelChoice = 'auto' | OutboundChannel;

const STATUS_TONE: Record<PaymentLink['status'], { label: string; tone: 'sky' | 'emerald' | 'slate' | 'rose' }> = {
  active: { label: 'Active', tone: 'sky' },
  paid: { label: 'Paid', tone: 'emerald' },
  expired: { label: 'Expired', tone: 'slate' },
  cancelled: { label: 'Cancelled', tone: 'rose' },
};

function stampLabel(stamp: string) {
  const [date, time] = stamp.split(' ');
  return `${formatDateMedium(date)}${time ? `, ${formatTime12(time)}` : ''}`;
}

function expiryLabel(ms: number) {
  const d = new Date(ms);
  return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
}

/** True when the invoice can take a payment link right now. */
export function canSendLink(row: InvoiceRow, canBill: boolean) {
  return canBill && row.invoice.lifecycle === 'issued' && row.totals.balance > 0.004;
}

/* ------------------------------------------------------------------ */
/* Send dialog                                                         */
/* ------------------------------------------------------------------ */

export function SendPaymentLinkDialog({ row, open, onClose }: { row: InvoiceRow; open: boolean; onClose: () => void }) {
  const [session, setSession] = useState(0);
  const close = () => {
    onClose();
    setSession((s) => s + 1);
  };
  return (
    <NativeDialog
      open={open}
      onClose={close}
      titleId={`send-link-title-${row.invoice.id}`}
      title="Send payment link"
      subtitle={`${row.invoice.number} · ${row.invoice.patientName}`}
      maxWidthClass="max-w-xl"
    >
      <SendLinkForm key={session} row={row} onClose={close} />
    </NativeDialog>
  );
}

function SendLinkForm({ row, onClose }: { row: InvoiceRow; onClose: () => void }) {
  const { patients } = useClinic();
  const { sendPaymentLink, money, billingSettings } = useBilling();
  const { renderTemplate, channelFor } = useComms();
  const { copy, copied } = useCopy();
  const balance = row.totals.balance;
  const [amount, setAmount] = useState(balance.toFixed(2));
  const [channel, setChannel] = useState<ChannelChoice>('auto');
  const [error, setError] = useState<string>();
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<{ link: PaymentLink; sent: boolean }>();

  const patient = patients.find((p) => p.id === row.invoice.patientId);
  const n = Number(amount.replace(/[^0-9.]/g, ''));
  const amountError = !amount.trim() || !Number.isFinite(n) || n <= 0 ? 'Enter an amount above 0.' : n > balance + 0.004 ? `The balance is ${money(balance)}.` : undefined;
  const [openedAt] = useState(() => Date.now());
  const expiresAt = openedAt + billingSettings.paymentLinkExpiryHours * 3_600_000;
  const autoChannel = patient ? channelFor(patient) : null;
  const shownChannel: OutboundChannel = channel === 'auto' ? (autoChannel ?? 'whatsapp') : channel;
  const preview = renderTemplate('payment_link', row.invoice.patientId, {
    invoiceNo: row.invoice.number,
    amount: money(amountError ? balance : n),
    link: 'https://pay.clinic/l/••••••',
    expiry: expiryLabel(expiresAt),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (amountError) return;
    const res = sendPaymentLink(row.invoice.id, { amount: n, channel: channel === 'auto' ? undefined : channel });
    if (res.ok && res.link) setResult({ link: res.link, sent: true });
    else {
      setError(res.error);
      if (res.link) setResult({ link: res.link, sent: false });
    }
  };

  if (result) {
    const isCopied = copied === result.link.url;
    return (
      <div className="space-y-4" aria-live="polite">
        {result.sent ? (
          <Alert tone="brand" icon={Check}>
            Sent {money(result.link.amount)} link on {CHANNEL_LABEL[result.link.channel]} to {row.invoice.patientName}. Valid till {expiryLabel(result.link.expiresAt)}.
          </Alert>
        ) : (
          <Alert tone="amber" icon={AlertTriangle}>
            {error}
          </Alert>
        )}
        <div>
          <FieldLabel htmlFor="plink-url">Payment link</FieldLabel>
          <div className="flex gap-2">
            <input id="plink-url" readOnly className="field min-w-0 flex-1 font-mono text-xs" value={result.link.url} onFocus={(e) => e.target.select()} />
            <button type="button" onClick={() => copy(result.link.url, 'Link copied')} className="btn-secondary h-10 shrink-0 gap-1.5 px-3.5 text-sm">
              {isCopied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              {isCopied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
        <div className="flex justify-end">
          <button type="button" className="btn-primary h-10 px-4 text-sm" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="plink-amount" required hint={`Balance ${money(balance)}`}>
            Amount
          </FieldLabel>
          <input
            id="plink-amount"
            className="field tabular-nums"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={submitted && amountError ? true : undefined}
            aria-describedby={submitted && amountError ? 'plink-amount-error' : undefined}
          />
          <FieldError id="plink-amount-error">{submitted ? amountError : undefined}</FieldError>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Expiry</p>
          <p className="flex h-10 items-center text-sm text-[var(--text-secondary)]">
            {billingSettings.paymentLinkExpiryHours} hours · till {expiryLabel(expiresAt)}
          </p>
        </div>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Send by</legend>
        <Segmented<ChannelChoice>
          label="Send by"
          size="sm"
          value={channel}
          onChange={setChannel}
          options={[
            { value: 'auto', label: 'Auto' },
            { value: 'whatsapp', label: 'WhatsApp' },
            { value: 'sms', label: 'SMS' },
          ]}
        />
        {channel === 'auto' && (
          <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
            Will go by <ChannelBadge channel={autoChannel} />
          </p>
        )}
      </fieldset>

      {channel === 'auto' && !autoChannel && (
        <Alert tone="amber" icon={AlertTriangle}>
          {row.invoice.patientName} has no WhatsApp or SMS consent, so the link can’t be sent. You can still create it and share it another way after recording consent.
        </Alert>
      )}

      <div>
        <p className="mb-1.5 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">Preview</p>
        <WhatsAppBubble channel={shownChannel} text={preview} />
        <p className="mt-1.5 text-xs text-[var(--text-muted)]">
          The patient pays by UPI or card through {billingSettings.paymentGateway}. The payment is recorded here automatically.
        </p>
      </div>

      {error && <Alert tone="rose">{error}</Alert>}

      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="btn-primary h-10 gap-1.5 px-4 text-sm">
          <Send className="h-4 w-4" aria-hidden="true" /> Send {amountError ? '' : money(n)} link
        </button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Panel on the invoice                                                */
/* ------------------------------------------------------------------ */

export function PaymentLinksPanel({ row, onSend }: { row: InvoiceRow; onSend: () => void }) {
  const { permissions } = useClinic();
  const { linksForInvoice, money } = useBilling();
  const links = linksForInvoice(row.invoice.id);
  const canSend = canSendLink(row, permissions.canBill);

  if (links.length === 0 && !canSend) return null;

  return (
    <Card>
      <CardHeader
        title="Payment links"
        icon={Link2}
        description={links.length ? `${links.length} link${links.length === 1 ? '' : 's'}` : 'Let the patient pay by UPI or card from their phone.'}
        actions={
          canSend ? (
            <button type="button" className="btn-secondary h-9 gap-1.5 px-3.5 text-xs" onClick={onSend}>
              <Send className="h-3.5 w-3.5" aria-hidden="true" /> Send link
            </button>
          ) : undefined
        }
      />
      {links.length === 0 ? (
        <p className="text-sm text-[var(--text-secondary)]">No links sent yet. Balance due: {money(row.totals.balance)}.</p>
      ) : (
        <ul className="space-y-2" aria-label="Payment links">
          {links.map((l) => (
            <LinkItem key={l.id} link={l} row={row} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function LinkItem({ link: l, row }: { link: PaymentLink; row: InvoiceRow }) {
  const { permissions } = useClinic();
  const { money, cancelPaymentLink, simulateLinkPayment, sendPaymentLink } = useBilling();
  const { sendToPatient } = useComms();
  const { copy, copied } = useCopy();
  const [error, setError] = useState<string>();
  const meta = STATUS_TONE[l.status];
  const active = l.status === 'active';
  const canResend = canSendLink(row, permissions.canBill);

  /** Active links are sent again as-is; expired or cancelled ones get a fresh link. */
  const resend = () => {
    const res = active
      ? sendToPatient({
          patientId: row.invoice.patientId,
          templateKey: 'payment_link',
          channel: l.channel,
          invoiceId: row.invoice.id,
          paymentLinkId: l.id,
          vars: { invoiceNo: row.invoice.number, amount: money(l.amount), link: l.url, expiry: expiryLabel(l.expiresAt) },
        })
      : sendPaymentLink(row.invoice.id, { amount: Math.min(l.amount, row.totals.balance), channel: l.channel });
    setError(res.ok ? undefined : res.error);
  };
  const simulate = () => {
    const res = simulateLinkPayment(l.id);
    setError(res.ok ? undefined : res.error);
  };

  return (
    <li className="rounded-2xl border border-[var(--border-subtle)] p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--text-primary)] tabular-nums">
            {money(l.amount)}
            <span aria-live="polite">
              <Pill tone={meta.tone}>{meta.label}</Pill>
            </span>
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--text-muted)]">
            <ChannelIcon channel={l.channel} className="h-3.5 w-3.5" />
            <span>
              {CHANNEL_LABEL[l.channel]} · {stampLabel(l.createdAt)} · {l.createdBy}
            </span>
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {l.status === 'paid' && l.paidAt ? `Paid ${stampLabel(l.paidAt)}` : `${active ? 'Expires' : 'Expiry'} ${expiryLabel(l.expiresAt)}`}
          </p>
        </div>
      </div>
      <p className="mt-1.5 truncate font-mono text-[11px] text-[var(--text-secondary)]" title={l.url}>
        {l.url}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {active && (
          <button type="button" className="chip gap-1" onClick={() => copy(l.url, 'Link copied')} aria-label={`Copy ${money(l.amount)} payment link`}>
            {copied === l.url ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied === l.url ? 'Copied' : 'Copy'}
          </button>
        )}
        {l.status !== 'paid' && canResend && (
          <button type="button" className="chip gap-1" onClick={resend} aria-label={`Resend ${money(l.amount)} payment link`}>
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> Resend
          </button>
        )}
        {active && permissions.canBill && (
          <button
            type="button"
            className="chip gap-1 text-rose-700 dark:text-rose-300"
            onClick={() => cancelPaymentLink(l.id)}
            aria-label={`Cancel ${money(l.amount)} payment link`}
          >
            <Ban className="h-3.5 w-3.5" aria-hidden="true" /> Cancel
          </button>
        )}
      </div>
      {active && (
        <div className={cx('mt-2 flex flex-wrap items-center gap-1.5 rounded-xl border border-dashed border-violet-200 p-1.5 dark:border-violet-800/60')}>
          <DemoTag />
          <button type="button" className={demoBtn} onClick={simulate}>
            Simulate patient paid
          </button>
        </div>
      )}
      {error && (
        <div className="mt-2">
          <Alert tone="rose">{error}</Alert>
        </div>
      )}
    </li>
  );
}
