'use client';

import React, { useCallback, useState } from 'react';
import { Check, Copy, Lock } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, FieldError, FieldLabel, cx } from '@/components/ui/primitives';

/** Section heading used at the top of every settings panel. */
export function SectionIntro({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function ReadOnlyNotice({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3.5 text-xs font-medium text-[var(--text-secondary)]">
      <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Labelled input with an error tied via aria-describedby. */
export function TextField({
  id,
  label,
  value,
  onChange,
  onBlur,
  error,
  hint,
  required,
  disabled,
  type = 'text',
  placeholder,
  autoComplete,
  inputMode,
  maxLength,
  className,
}: {
  id: string;
  label: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  hint?: React.ReactNode;
  required?: boolean;
  disabled?: boolean;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  maxLength?: number;
  className?: string;
}) {
  const errorId = `${id}-error`;
  return (
    <div className={cx('min-w-0', className)}>
      <FieldLabel htmlFor={id} required={required} hint={hint}>
        {label}
      </FieldLabel>
      <input
        id={id}
        type={type}
        className="field"
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={inputMode}
        maxLength={maxLength}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
      />
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}

/** Number input with a unit suffix (e.g. "min"). */
export function NumberField({
  id,
  label,
  value,
  onChange,
  onBlur,
  suffix,
  min,
  max,
  error,
  help,
  disabled,
}: {
  id: string;
  label: React.ReactNode;
  value: number;
  onChange: (value: number) => void;
  onBlur?: () => void;
  suffix?: string;
  min?: number;
  max?: number;
  error?: string;
  help?: React.ReactNode;
  disabled?: boolean;
}) {
  const errorId = `${id}-error`;
  const helpId = `${id}-help`;
  const describedBy = [help ? helpId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className="min-w-0">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          className={cx('field tabular-nums', suffix && 'pr-14')}
          value={Number.isFinite(value) ? value : ''}
          min={min}
          max={max}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
          onBlur={onBlur}
        />
        {suffix && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs font-medium text-[var(--text-muted)]">
            {suffix}
          </span>
        )}
      </div>
      {help && (
        <p id={helpId} className="mt-1 text-xs text-[var(--text-muted)]">
          {help}
        </p>
      )}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}

/** Copies text to the clipboard and gives inline feedback. */
export function useCopy() {
  const { pushToast } = useClinic();
  const [copied, setCopied] = useState<string | null>(null);
  const copy = useCallback(
    async (text: string, label = 'Copied to clipboard') => {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(text);
        window.setTimeout(() => setCopied((c) => (c === text ? null : c)), 2000);
        pushToast({ title: label, variant: 'success' });
      } catch {
        pushToast({ title: 'Could not copy', description: 'Select the text and copy it manually.', variant: 'warning' });
      }
    },
    [pushToast]
  );
  return { copy, copied };
}

/** Read-only text with a copy button (invite links, API keys). */
export function CopyField({ id, label, value, display }: { id: string; label: string; value: string; display?: string }) {
  const { copy, copied } = useCopy();
  const isCopied = copied === value;
  return (
    <div className="min-w-0">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex gap-2">
        <input id={id} readOnly className="field min-w-0 flex-1 font-mono text-xs" value={display ?? value} onFocus={(e) => e.target.select()} />
        <button type="button" onClick={() => copy(value, 'Link copied')} className="btn-secondary h-10 shrink-0 px-3.5 text-sm">
          {isCopied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {isCopied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}

export function absoluteUrl(path: string): string {
  if (typeof window === 'undefined' || /^https?:/i.test(path)) return path;
  return `${window.location.origin}${path}`;
}

/** Confirmation modal for destructive or consequential actions. */
export function ConfirmDialog({
  open,
  title,
  titleId,
  children,
  confirmLabel,
  destructive,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  titleId: string;
  children: React.ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      titleId={titleId}
      title={title}
      maxWidthClass="max-w-md"
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary h-10 px-4 text-sm">
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={cx('btn-primary h-10 px-4 text-sm', destructive && 'bg-rose-600 hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500')}
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      <div className="space-y-3 text-sm text-[var(--text-secondary)]">
        {children}
        {error && <Alert tone="rose">{error}</Alert>}
      </div>
    </NativeDialog>
  );
}

export const destructiveBtn =
  'btn-secondary border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-800/70 dark:text-rose-300 dark:hover:bg-rose-950/40';

export function formatMinutes(min: number): string {
  if (!Number.isFinite(min)) return '—';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
