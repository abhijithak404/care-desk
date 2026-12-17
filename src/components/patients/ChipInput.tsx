'use client';

import React, { useId, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { cx } from '@/components/ui/primitives';

/**
 * Free-text chip input: type and press Enter (or comma) to add, Backspace on an
 * empty field removes the last chip. Optional one-tap suggestions.
 */
export function ChipInput({
  id,
  label,
  values,
  onChange,
  placeholder,
  suggestions = [],
  tone = 'slate',
  hint,
}: {
  id?: string;
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
  tone?: 'rose' | 'slate';
  hint?: React.ReactNode;
}) {
  const autoId = useId();
  const inputId = id ?? `chip-${autoId}`;
  const [draft, setDraft] = useState('');

  const add = (raw: string) => {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const lower = values.map((v) => v.toLowerCase());
    const next = [...values];
    for (const p of parts) if (!lower.includes(p.toLowerCase())) next.push(p);
    onChange(next);
    setDraft('');
  };

  const remove = (v: string) => onChange(values.filter((x) => x !== v));
  const chipTone =
    tone === 'rose'
      ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300'
      : 'border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--text-primary)]';
  const remaining = suggestions.filter((s) => !values.some((v) => v.toLowerCase() === s.toLowerCase()));

  return (
    <div>
      <label htmlFor={inputId} className="mb-1.5 flex items-baseline justify-between gap-2 text-sm font-semibold text-[var(--text-primary)]">
        <span>{label}</span>
        {hint && <span className="text-xs font-normal text-[var(--text-muted)]">{hint}</span>}
      </label>
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 focus-within:border-[var(--brand-primary)] focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--brand-primary)_22%,transparent)]">
        {values.length > 0 && (
          <ul className="flex flex-wrap gap-1.5 p-1" aria-label={`${label} added`}>
            {values.map((v) => (
              <li key={v} className={cx('inline-flex max-w-full items-center gap-1 rounded-full border py-0.5 pr-1 pl-2.5 text-xs font-semibold', chipTone)}>
                <span className="truncate">{v}</span>
                <button
                  type="button"
                  onClick={() => remove(v)}
                  aria-label={`Remove ${v}`}
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full hover:bg-black/10 dark:hover:bg-white/10"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center gap-1">
          <input
            id={inputId}
            className="h-8 min-w-0 flex-1 bg-transparent px-2 text-sm outline-none placeholder:text-[var(--text-muted)]"
            value={draft}
            placeholder={placeholder}
            onChange={(e) => {
              const v = e.target.value;
              if (v.endsWith(',')) add(v);
              else setDraft(v);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add(draft);
              } else if (e.key === 'Backspace' && !draft && values.length) {
                remove(values[values.length - 1]);
              }
            }}
            onBlur={() => add(draft)}
            autoComplete="off"
          />
          {draft.trim() && (
            <button type="button" onClick={() => add(draft)} className="chip h-7 shrink-0 gap-1 px-2.5" aria-label={`Add ${draft.trim()}`}>
              <Plus className="h-3 w-3" aria-hidden="true" /> Add
            </button>
          )}
        </div>
      </div>
      {remaining.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label={`Suggested ${label.toLowerCase()}`}>
          {remaining.slice(0, 6).map((s) => (
            <button key={s} type="button" className="chip gap-1 py-0.5 text-[11px]" onClick={() => add(s)}>
              <Plus className="h-3 w-3" aria-hidden="true" />
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
