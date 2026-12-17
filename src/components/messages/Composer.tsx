'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { FileText, Lock, MoonStar, Paperclip, Send, ShieldOff, Timer, X } from 'lucide-react';
import { Alert, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import type { Appointment, ChatMessage, Conversation, Patient } from '@/types/clinic';
import {
  ATTACHMENT_ACCEPT,
  MAX_ATTACHMENT_BYTES,
  fillTemplate,
  formatSize,
  isAllowedAttachment,
  isOutOfHours,
} from './inbox-utils';

type Attachment = NonNullable<ChatMessage['attachments']>[number];

export function Composer({
  conversation,
  patient,
  nextAppointment,
}: {
  conversation: Conversation;
  patient?: Patient;
  nextAppointment?: Appointment;
}) {
  const { permissions, settings, today, messageTemplates, sendMessage } = useClinic();
  const [body, setBody] = useState('');
  const [internal, setInternal] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const hintId = useId();
  const menuId = useId();

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  if (!permissions.canReplyMessages) {
    return (
      <div className="shrink-0 border-t border-[var(--border-subtle)] p-3">
        <Alert tone="sky" icon={ShieldOff}>
          Your role can read this conversation but can’t reply. Ask the front desk or the assigned doctor to respond.
        </Alert>
      </div>
    );
  }

  const outOfHours = isOutOfHours(settings, today);
  const canSend = body.trim().length > 0 || attachments.length > 0;

  const send = () => {
    if (!canSend) return;
    sendMessage(conversation.id, body, { internal, attachments: attachments.length ? attachments : undefined });
    setBody('');
    setAttachments([]);
    setFileError(null);
    textareaRef.current?.focus();
  };

  const insertTemplate = (templateBody: string) => {
    const text = fillTemplate(templateBody, patient, nextAppointment, today);
    setBody((prev) => (prev.trim() ? `${prev.trimEnd()}\n${text}` : text));
    setMenuOpen(false);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const onFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const next: Attachment[] = [];
    for (const file of Array.from(files)) {
      if (!isAllowedAttachment(file)) {
        setFileError(`“${file.name}” isn’t supported. Attach a PDF, JPG or PNG.`);
        continue;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setFileError(`“${file.name}” is ${formatSize(file.size / 1024)}. The limit is 10 MB.`);
        continue;
      }
      next.push({ name: file.name, sizeKb: Math.max(1, Math.round(file.size / 1024)) });
    }
    if (next.length) {
      setAttachments((prev) => [...prev, ...next]);
      if (next.length === files.length) setFileError(null);
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div
      className={cx(
        'shrink-0 border-t p-3 transition-colors',
        internal
          ? 'border-amber-200 bg-amber-50/60 dark:border-amber-800/60 dark:bg-amber-950/20'
          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
      )}
    >
      {outOfHours && !internal && (
        <div className="mb-2 flex items-start gap-2 rounded-xl bg-[var(--bg-muted)] px-3 py-2 text-xs text-[var(--text-secondary)]">
          <MoonStar className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            <span className="font-semibold text-[var(--text-primary)]">Clinic is closed now.</span> Patients writing in get the
            auto-reply: “{settings.outOfHoursAutoReply}”
          </span>
        </div>
      )}

      {conversation.status === 'resolved' && !internal && (
        <p className="mb-2 text-xs text-[var(--text-muted)]">Replying will reopen this conversation.</p>
      )}

      {attachments.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5" aria-label="Attachments to send">
          {attachments.map((a, i) => (
            <li
              key={`${a.name}-${i}`}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-muted)] py-1 pr-1 pl-2.5 text-xs"
            >
              <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              <span className="truncate font-medium text-[var(--text-primary)]">{a.name}</span>
              <span className="shrink-0 text-[var(--text-muted)]">{formatSize(a.sizeKb)}</span>
              <button
                type="button"
                onClick={() => setAttachments((prev) => prev.filter((_, j) => j !== i))}
                aria-label={`Remove ${a.name}`}
                className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {fileError && (
        <p role="alert" className="mb-2 text-xs font-medium text-rose-600 dark:text-rose-400">
          {fileError}
        </p>
      )}

      <label htmlFor={`${hintId}-text`} className="sr-only">
        {internal ? 'Internal note' : `Reply to ${conversation.patientName}`}
      </label>
      <textarea
        id={`${hintId}-text`}
        ref={textareaRef}
        rows={3}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }}
        aria-describedby={hintId}
        placeholder={internal ? 'Write an internal note for the team…' : `Reply to ${conversation.patientName.split(' ')[0]}…`}
        className={cx('field h-auto max-h-48 min-h-[76px] py-2', internal && 'border-amber-300 dark:border-amber-700')}
      />

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          aria-pressed={internal}
          onClick={() => setInternal((v) => !v)}
          className={cx(
            'chip gap-1.5',
            internal &&
              'border-amber-400 bg-amber-100 font-semibold text-amber-800 dark:border-amber-600 dark:bg-amber-900/50 dark:text-amber-200'
          )}
        >
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          Internal note
        </button>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            className="chip gap-1.5"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? menuId : undefined}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Templates
          </button>
          {menuOpen && (
            <div
              id={menuId}
              role="menu"
              aria-label="Message templates"
              className="absolute bottom-full left-0 z-20 mb-2 w-[min(20rem,calc(100vw-3rem))] overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-xl"
            >
              {messageTemplates.length === 0 ? (
                <p className="px-3 py-3 text-xs text-[var(--text-muted)]">No templates yet. Add one from Templates in the header.</p>
              ) : (
                messageTemplates.map((t, i) => (
                  <button
                    key={t.id}
                    type="button"
                    role="menuitem"
                    autoFocus={i === 0}
                    onClick={() => insertTemplate(t.body)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        const items = Array.from(
                          menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []
                        );
                        const idx = items.indexOf(e.currentTarget);
                        const nextIdx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
                        items[nextIdx]?.focus();
                      }
                    }}
                    className="block w-full rounded-xl px-3 py-2 text-left hover:bg-[var(--bg-muted)] focus-visible:bg-[var(--bg-muted)] focus-visible:outline-none"
                  >
                    <span className="block text-sm font-semibold text-[var(--text-primary)]">{t.name}</span>
                    <span className="mt-0.5 line-clamp-2 block text-xs text-[var(--text-secondary)]">
                      {fillTemplate(t.body, patient, nextAppointment, today)}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <button type="button" className="chip gap-1.5" onClick={() => fileRef.current?.click()}>
          <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
          Attach
        </button>
        <input
          ref={fileRef}
          type="file"
          accept={ATTACHMENT_ACCEPT}
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-label="Attach files"
          onChange={(e) => onFiles(e.target.files)}
        />

        <button
          type="button"
          onClick={send}
          disabled={!canSend}
          className={cx(
            'ml-auto h-9 gap-1.5 px-4 text-sm',
            internal
              ? 'inline-flex items-center rounded-full bg-amber-500 font-semibold text-white transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-amber-600 dark:hover:bg-amber-500'
              : 'btn-primary'
          )}
        >
          {internal ? <Lock className="h-4 w-4" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
          {internal ? 'Add note' : 'Send'}
        </button>
      </div>

      <p id={hintId} className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1">
          <Timer className="h-3 w-3" aria-hidden="true" />
          Target: {settings.responseTimeTarget}
        </span>
        <span className="hidden sm:inline">Enter to send · Shift + Enter for a new line</span>
        {internal && <span className="font-semibold text-amber-700 dark:text-amber-300">Only staff will see this note.</span>}
      </p>
    </div>
  );
}
