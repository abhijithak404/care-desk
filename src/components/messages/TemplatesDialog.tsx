'use client';

import React, { useRef, useState } from 'react';
import { FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { EmptyState, FieldError, FieldLabel } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import type { MessageTemplate } from '@/types/clinic';
import { TEMPLATE_VARIABLES } from './inbox-utils';
import { useSessionKey } from './useSessionKey';

export function TemplatesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const session = useSessionKey(open);
  return <TemplatesInner key={session} open={open} onClose={onClose} />;
}

/** Highlights {variables} inside a template body. */
function TemplatePreview({ body }: { body: string }) {
  const parts = body.split(/(\{[a-zA-Z]+\})/g);
  return (
    <>
      {parts.map((part, i) =>
        /^\{[a-zA-Z]+\}$/.test(part) ? (
          <span
            key={i}
            className="rounded-md bg-[var(--brand-soft)] px-1 font-mono text-[11px] font-semibold text-[var(--brand-primary)]"
          >
            {part}
          </span>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

function TemplatesInner({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { messageTemplates, permissions, upsertMessageTemplate, deleteMessageTemplate, pushToast } = useClinic();
  const [editing, setEditing] = useState<MessageTemplate | null>(null);
  const [name, setName] = useState('');
  const [body, setBody] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const canEdit = permissions.canReplyMessages;

  const startEdit = (t: MessageTemplate | null) => {
    setEditing(t ?? { id: '', name: '', body: '' });
    setName(t?.name ?? '');
    setBody(t?.body ?? '');
    setSubmitted(false);
  };

  const errors = {
    name: !name.trim()
      ? 'Give the template a name.'
      : messageTemplates.some((t) => t.id !== editing?.id && t.name.toLowerCase() === name.trim().toLowerCase())
        ? 'A template with this name already exists.'
        : undefined,
    body: !body.trim() ? 'Write the template text.' : undefined,
  };

  const insertVariable = (token: string) => {
    const el = bodyRef.current;
    if (!el) {
      setBody((b) => b + token);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = body.slice(0, start) + token + body.slice(end);
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const save = () => {
    setSubmitted(true);
    if (errors.name || errors.body || !editing) return;
    const isNew = !editing.id;
    upsertMessageTemplate({
      id: editing.id || `tpl-m-${Date.now().toString(36)}`,
      name: name.trim(),
      body: body.trim(),
    });
    pushToast({ title: isNew ? 'Template added' : 'Template saved', description: name.trim(), variant: 'success' });
    setEditing(null);
  };

  const remove = (t: MessageTemplate) => {
    deleteMessageTemplate(t.id);
    pushToast({
      title: 'Template deleted',
      description: t.name,
      variant: 'warning',
      undoLabel: 'Undo',
      onUndo: () => upsertMessageTemplate(t),
    });
  };

  const footer = editing ? (
    <div className="flex justify-end gap-2">
      <button type="button" className="btn-secondary h-10 px-4 text-sm" onClick={() => setEditing(null)}>
        Back
      </button>
      <button type="button" className="btn-primary h-10 px-4 text-sm" onClick={save}>
        {editing.id ? 'Save template' : 'Add template'}
      </button>
    </div>
  ) : (
    <div className="flex flex-wrap justify-between gap-2">
      {canEdit ? (
        <button type="button" className="btn-secondary h-10 gap-1.5 px-4 text-sm" onClick={() => startEdit(null)}>
          <Plus className="h-4 w-4" aria-hidden="true" /> New template
        </button>
      ) : (
        <span />
      )}
      <button type="button" className="btn-primary h-10 px-4 text-sm" onClick={onClose}>
        Done
      </button>
    </div>
  );

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId="templates-title"
      title={editing ? (editing.id ? 'Edit template' : 'New template') : 'Message templates'}
      subtitle="Quick replies with variables filled in for each patient"
      maxWidthClass="max-w-xl"
      footer={footer}
    >
      {editing ? (
        <div className="space-y-4">
          <div>
            <FieldLabel htmlFor="tpl-name" required>
              Name
            </FieldLabel>
            <input
              id="tpl-name"
              className="field"
              value={name}
              maxLength={50}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Running late"
              aria-invalid={(submitted && Boolean(errors.name)) || undefined}
              aria-describedby="tpl-name-error"
            />
            <FieldError id="tpl-name-error">{submitted && errors.name}</FieldError>
          </div>
          <div>
            <FieldLabel htmlFor="tpl-body" required hint={`${body.length}/600`}>
              Message
            </FieldLabel>
            <textarea
              id="tpl-body"
              ref={bodyRef}
              rows={5}
              maxLength={600}
              className="field h-auto py-2"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Hi {patientName}, …"
              aria-invalid={(submitted && Boolean(errors.body)) || undefined}
              aria-describedby="tpl-body-error tpl-vars"
            />
            <FieldError id="tpl-body-error">{submitted && errors.body}</FieldError>
            <div id="tpl-vars" className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-[var(--text-muted)]">Insert variable:</span>
              {TEMPLATE_VARIABLES.map((v) => (
                <button key={v.token} type="button" className="chip gap-1 font-mono" onClick={() => insertVariable(v.token)} title={v.label}>
                  {v.token}
                </button>
              ))}
            </div>
          </div>
          {body.trim() && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
              <p className="text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">Preview</p>
              <p className="mt-1.5 text-sm whitespace-pre-wrap text-[var(--text-secondary)]">
                <TemplatePreview body={body} />
              </p>
            </div>
          )}
        </div>
      ) : messageTemplates.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No templates yet"
          description="Save replies you send often, like confirmations or result updates."
        />
      ) : (
        <ul className="space-y-2.5">
          {messageTemplates.map((t) => (
            <li key={t.id} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{t.name}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    <TemplatePreview body={t.body} />
                  </p>
                </div>
                {canEdit && (
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(t)}
                      aria-label={`Edit ${t.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(t)}
                      aria-label={`Delete ${t.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </NativeDialog>
  );
}
