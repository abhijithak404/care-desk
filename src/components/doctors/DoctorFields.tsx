'use client';

/** Small building blocks shared by the doctor directory, profile and onboarding wizard. */
import React, { useId, useRef, useState } from 'react';
import { Check, Copy, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { Avatar, FieldError, cx } from '@/components/ui/primitives';
import { ONBOARDING_STATUS_META } from '@/lib/onboarding';
import { Doctor } from '@/types/clinic';
import { COMMON_LANGUAGES, COMMON_SPECIALTIES, LIVE_STATUS_META, readPhotoFile } from './doctorUtils';

export function LiveStatus({ doctor, className }: { doctor: Doctor; className?: string }) {
  if (doctor.onboardingStatus !== 'active') {
    return (
      <span className={cx('inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]', className)}>
        <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" aria-hidden="true" />
        Not bookable
      </span>
    );
  }
  const meta = LIVE_STATUS_META[doctor.status];
  return (
    <span className={cx('inline-flex items-center gap-1.5 text-xs font-semibold', meta.text, className)}>
      <span className={cx('h-2 w-2 rounded-full', meta.dot, doctor.status === 'in_consult' && 'animate-pulse')} aria-hidden="true" />
      {meta.label}
      {doctor.delayMinutes > 0 && (
        <span className="font-medium text-amber-700 dark:text-amber-300">· {doctor.delayMinutes} min late</span>
      )}
    </span>
  );
}

export function OnboardingBadge({ status }: { status: Doctor['onboardingStatus'] }) {
  const meta = ONBOARDING_STATUS_META[status];
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap',
        meta.className
      )}
    >
      {meta.label}
    </span>
  );
}

export function ProgressBar({ pct, label }: { pct: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]"
    >
      <div
        className={cx('h-full rounded-full transition-[width] duration-300', pct >= 100 ? 'bg-emerald-500' : 'bg-[var(--brand-primary)]')}
        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Languages                                                           */
/* ------------------------------------------------------------------ */

export function LanguageChips({
  value,
  onChange,
  disabled,
  invalid,
  id,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  invalid?: boolean;
  id?: string;
}) {
  const [draft, setDraft] = useState('');
  const add = (lang: string) => {
    const clean = lang.trim().replace(/\s+/g, ' ');
    if (!clean) return;
    const proper = clean.charAt(0).toUpperCase() + clean.slice(1);
    if (!value.some((v) => v.toLowerCase() === proper.toLowerCase())) onChange([...value, proper]);
    setDraft('');
  };
  const suggestions = COMMON_LANGUAGES.filter((l) => !value.some((v) => v.toLowerCase() === l.toLowerCase()));
  return (
    <div>
      <div
        className={cx(
          'flex min-h-10 flex-wrap items-center gap-1.5 rounded-xl border bg-[var(--bg-surface)] px-2 py-1.5',
          invalid ? 'border-rose-400 dark:border-rose-500' : 'border-[var(--border-subtle)]',
          disabled && 'bg-[var(--bg-muted)]'
        )}
      >
        {value.map((lang) => (
          <span key={lang} className="chip chip-on gap-1 py-0.5 pr-1">
            {lang}
            {!disabled && (
              <button
                type="button"
                onClick={() => onChange(value.filter((v) => v !== lang))}
                className="inline-flex h-5 w-5 items-center justify-center rounded-full hover:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]"
                aria-label={`Remove ${lang}`}
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </span>
        ))}
        {!disabled && (
          <input
            id={id}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                add(draft);
              } else if (e.key === 'Backspace' && !draft && value.length) {
                onChange(value.slice(0, -1));
              }
            }}
            onBlur={() => add(draft)}
            placeholder={value.length ? 'Add another…' : 'Type a language and press Enter'}
            aria-invalid={invalid || undefined}
            className="h-7 min-w-[8rem] flex-1 bg-transparent px-1 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
          />
        )}
        {disabled && !value.length && <span className="px-1 text-sm text-[var(--text-muted)]">None added</span>}
      </div>
      {!disabled && suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Suggested languages">
          {suggestions.slice(0, 6).map((l) => (
            <button key={l} type="button" className="chip gap-1" onClick={() => add(l)}>
              <Plus className="h-3 w-3" aria-hidden="true" />
              {l}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Education                                                           */
/* ------------------------------------------------------------------ */

export type EducationRow = Doctor['education'][number];

export function educationRowErrors(rows: EducationRow[]): Record<number, string> {
  const errors: Record<number, string> = {};
  const thisYear = new Date().getFullYear();
  rows.forEach((r, i) => {
    const filled = [r.degree, r.institution, r.year].filter((v) => v.trim()).length;
    if (filled === 0) return;
    if (!r.degree.trim() || !r.institution.trim()) errors[i] = 'Add both the degree and the institution.';
    else if (r.year && (!/^\d{4}$/.test(r.year) || Number(r.year) < 1950 || Number(r.year) > thisYear)) {
      errors[i] = `Year should be between 1950 and ${thisYear}.`;
    }
  });
  return errors;
}

export function cleanEducation(rows: EducationRow[]): EducationRow[] {
  return rows
    .map((r) => ({ degree: r.degree.trim(), institution: r.institution.trim(), year: r.year.trim() }))
    .filter((r) => r.degree || r.institution || r.year);
}

export function EducationEditor({
  value,
  onChange,
  disabled,
  showErrors,
}: {
  value: EducationRow[];
  onChange: (next: EducationRow[]) => void;
  disabled?: boolean;
  showErrors?: boolean;
}) {
  const baseId = useId();
  const errors = showErrors ? educationRowErrors(value) : {};
  const update = (i: number, patch: Partial<EducationRow>) => onChange(value.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  return (
    <div className="space-y-2.5">
      {value.length === 0 && (
        <p className="rounded-2xl border border-dashed border-[var(--border-strong)] px-4 py-3 text-xs text-[var(--text-secondary)]">
          No education added yet.
        </p>
      )}
      {value.map((row, i) => (
        <div key={i} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1.2fr_1.6fr_5.5rem_auto]">
            <div>
              <label htmlFor={`${baseId}-deg-${i}`} className="sr-only">
                Degree {i + 1}
              </label>
              <input
                id={`${baseId}-deg-${i}`}
                className="field"
                placeholder="Degree, e.g. MD"
                value={row.degree}
                disabled={disabled}
                onChange={(e) => update(i, { degree: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor={`${baseId}-inst-${i}`} className="sr-only">
                Institution {i + 1}
              </label>
              <input
                id={`${baseId}-inst-${i}`}
                className="field"
                placeholder="Institution"
                value={row.institution}
                disabled={disabled}
                onChange={(e) => update(i, { institution: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor={`${baseId}-year-${i}`} className="sr-only">
                Year {i + 1}
              </label>
              <input
                id={`${baseId}-year-${i}`}
                className="field tabular-nums"
                placeholder="Year"
                inputMode="numeric"
                maxLength={4}
                value={row.year}
                disabled={disabled}
                onChange={(e) => update(i, { year: e.target.value.replace(/\D/g, '') })}
              />
            </div>
            {!disabled && (
              <button
                type="button"
                onClick={() => onChange(value.filter((_, idx) => idx !== i))}
                className="inline-flex h-10 w-10 items-center justify-center justify-self-end rounded-xl text-[var(--text-muted)] hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)] dark:hover:bg-rose-950/40"
                aria-label={`Remove education row ${i + 1}`}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <FieldError>{errors[i]}</FieldError>
        </div>
      ))}
      {!disabled && (
        <button
          type="button"
          className="btn-secondary h-9 px-3.5 text-xs"
          onClick={() => onChange([...value, { degree: '', institution: '', year: '' }])}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add education
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Photo                                                               */
/* ------------------------------------------------------------------ */

export function PhotoUpload({
  name,
  value,
  onChange,
  disabled,
}: {
  name: string;
  value: string;
  onChange: (dataUrl: string) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = async (file?: File) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      onChange(await readPhotoFile(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read this photo.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={name || 'New doctor'} src={value || undefined} size={72} />
        {!disabled && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              id={inputId}
              type="file"
              accept="image/jpeg,image/png"
              className="sr-only"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <label
              htmlFor={inputId}
              className="btn-secondary h-9 cursor-pointer px-3.5 text-xs focus-within:outline-2 focus-within:outline-[var(--brand-primary)]"
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              {busy ? 'Reading…' : value ? 'Change photo' : 'Upload photo'}
            </label>
            {value && (
              <button type="button" className="btn-secondary h-9 px-3.5 text-xs" onClick={() => onChange('')}>
                Remove
              </button>
            )}
            <p className="w-full text-xs text-[var(--text-muted)]">JPG or PNG, up to 2 MB. Shown to patients in the app.</p>
          </div>
        )}
      </div>
      <FieldError>{error}</FieldError>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Copyable invite link                                                */
/* ------------------------------------------------------------------ */

export function CopyField({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const id = useId();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setFailed(false);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setFailed(true);
    }
  };
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
        {label}
      </label>
      <div className="flex min-w-0 items-center gap-2">
        <input id={id} readOnly value={value} onFocus={(e) => e.target.select()} className="field min-w-0 flex-1 font-mono text-xs" />
        <button type="button" onClick={copy} className="btn-secondary h-10 shrink-0 px-3.5 text-xs" aria-live="polite">
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      {failed && <FieldError>Copy is blocked in this browser — select the link and copy it manually.</FieldError>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Specialty (common list + other)                                     */
/* ------------------------------------------------------------------ */

const OTHER = '__other__';

export function SpecialtyField({
  id,
  value,
  onChange,
  disabled,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const known = COMMON_SPECIALTIES.includes(value);
  const [other, setOther] = useState(!known && value !== '');
  const selectValue = other ? OTHER : known ? value : '';
  return (
    <div className="space-y-2">
      <select
        id={id}
        className="field"
        value={selectValue}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        onChange={(e) => {
          if (e.target.value === OTHER) {
            setOther(true);
            onChange('');
          } else {
            setOther(false);
            onChange(e.target.value);
          }
        }}
      >
        <option value="" disabled>
          Choose a specialty
        </option>
        {COMMON_SPECIALTIES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
        <option value={OTHER}>Other…</option>
      </select>
      {other && (
        <>
          <label htmlFor={`${id}-other`} className="sr-only">
            Specialty name
          </label>
          <input
            id={`${id}-other`}
            className="field"
            placeholder="Type the specialty"
            value={value}
            disabled={disabled}
            aria-invalid={invalid || undefined}
            onChange={(e) => onChange(e.target.value)}
          />
        </>
      )}
    </div>
  );
}

/** Numeric input that keeps an empty string while typing (NaN = empty). */
export function NumberInput({
  id,
  value,
  onChange,
  min,
  max,
  step,
  prefix,
  suffix,
  disabled,
  invalid,
}: {
  id: string;
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  disabled?: boolean;
  invalid?: boolean;
}) {
  return (
    <div className="relative">
      {prefix && (
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-[var(--text-muted)]" aria-hidden="true">
          {prefix}
        </span>
      )}
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={step ?? 1}
        value={Number.isFinite(value) ? value : ''}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
        className={cx('field tabular-nums', prefix && 'pl-7', suffix && 'pr-14')}
      />
      {suffix && (
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-[var(--text-muted)]" aria-hidden="true">
          {suffix}
        </span>
      )}
    </div>
  );
}

/** Integer range check used by the profile form and the onboarding wizard. */
export function rangeError(value: number, min: number, max: number, label = 'a number'): string | undefined {
  if (!Number.isFinite(value)) return `Enter ${label}.`;
  if (value < min || value > max) return `Must be between ${min} and ${max}.`;
  return undefined;
}

export function AppointmentTypePicker({
  types,
  value,
  onChange,
  disabled,
  invalid,
  legend,
}: {
  types: { id: string; name: string; durationMin: number; color: string; isActive: boolean }[];
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  invalid?: boolean;
  legend: string;
}) {
  const options = types.filter((t) => t.isActive || value.includes(t.id));
  return (
    <fieldset aria-invalid={invalid || undefined}>
      <legend className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">
        {legend}
        <span className="ml-0.5 text-rose-500">*</span>
      </legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {options.map((t) => {
          const on = value.includes(t.id);
          return (
            <label
              key={t.id}
              className={cx(
                'flex items-center gap-3 rounded-2xl border px-3 py-2.5 text-sm transition',
                disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer',
                on ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)]' : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]',
                invalid && !on && 'border-rose-300 dark:border-rose-700'
              )}
            >
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--brand-primary)]"
                checked={on}
                disabled={disabled}
                onChange={(e) => onChange(e.target.checked ? [...value, t.id] : value.filter((v) => v !== t.id))}
              />
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: t.color }} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate font-medium text-[var(--text-primary)]">{t.name}</span>
              <span className="text-xs text-[var(--text-muted)] tabular-nums">{t.durationMin} min</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
