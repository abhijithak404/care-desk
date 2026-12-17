'use client';

import React, { useId, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Pill, Plus, Search, X } from 'lucide-react';
import { Medicine, MedicineForm } from '@/types/clinic';
import { MEDICINE_FORMS, checkAllergyRisk } from '@/lib/formulary';
import type { NewMedicineInput } from '@/context/ClinicContext';

interface MedicinePickerProps {
  medicines: Medicine[];
  /** Medicine ids already on the prescription */
  selectedIds: string[];
  /** Ids shown when the search box is empty */
  suggestedIds: string[];
  allergies: string[];
  onSelect: (medicine: Medicine) => void;
  onCreate: (input: NewMedicineInput) => void;
}

const MAX_RESULTS = 8;

/**
 * Searchable combobox over the clinic formulary with keyboard navigation,
 * allergy flags, and an inline "add new medicine" form when nothing matches.
 */
export function MedicinePicker({
  medicines,
  selectedIds,
  suggestedIds,
  allergies,
  onSelect,
  onCreate,
}: MedicinePickerProps) {
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [creating, setCreating] = useState<NewMedicineInput | null>(null);
  const [createError, setCreateError] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const suggested = suggestedIds
        .map((id) => medicines.find((m) => m.id === id))
        .filter((m): m is Medicine => Boolean(m));
      return suggested.length ? suggested.slice(0, MAX_RESULTS) : medicines.slice(0, MAX_RESULTS);
    }
    const tokens = q.split(/\s+/);
    return medicines
      .map((m) => {
        const hay = `${m.name} ${m.generic} ${m.category} ${m.form} ${m.strength}`.toLowerCase();
        if (!tokens.every((t) => hay.includes(t))) return null;
        // Rank: name prefix > generic prefix > anything else
        const score = m.name.toLowerCase().startsWith(q)
          ? 0
          : m.generic.toLowerCase().startsWith(q)
            ? 1
            : 2;
        return { m, score };
      })
      .filter((r): r is { m: Medicine; score: number } => Boolean(r))
      .sort((a, b) => a.score - b.score || a.m.name.localeCompare(b.m.name))
      .slice(0, MAX_RESULTS)
      .map((r) => r.m);
  }, [medicines, query, suggestedIds]);

  const trimmed = query.trim();
  const exactMatch = results.some((m) => m.name.toLowerCase() === trimmed.toLowerCase());
  const showCreateOption = trimmed.length >= 2 && !exactMatch;
  const optionCount = results.length + (showCreateOption ? 1 : 0);

  const choose = (m: Medicine) => {
    onSelect(m);
    setQuery('');
    setActiveIndex(0);
    setOpen(true);
    inputRef.current?.focus();
  };

  const startCreate = () => {
    setCreating({
      name: trimmed,
      generic: '',
      form: 'Tablet',
      strength: '',
      category: 'Custom',
    });
    setCreateError('');
    setOpen(false);
  };

  const submitCreate = () => {
    if (!creating) return;
    if (!creating.name.trim()) {
      setCreateError('Enter the medicine name.');
      return;
    }
    if (!creating.strength.trim()) {
      setCreateError('Enter the strength, e.g. 500 mg or 5 mg / 5 ml.');
      return;
    }
    onCreate(creating);
    setCreating(null);
    setQuery('');
    setActiveIndex(0);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => (optionCount ? (i + 1) % optionCount : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => (optionCount ? (i - 1 + optionCount) % optionCount : 0));
    } else if (e.key === 'Enter') {
      if (!open || optionCount === 0) return;
      e.preventDefault();
      if (activeIndex < results.length) {
        choose(results[activeIndex]);
      } else if (showCreateOption) {
        startCreate();
      }
    } else if (e.key === 'Escape' && open) {
      // Close the list without closing the whole consultation dialog
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  };

  if (creating) {
    return (
      <div className="rounded-2xl border border-[var(--brand-primary)]/40 bg-[var(--brand-soft)]/50 p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Plus className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            Add a new medicine
          </p>
          <button
            type="button"
            onClick={() => setCreating(null)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
            aria-label="Cancel adding medicine"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-[var(--text-secondary)]">
            Brand / display name <span className="text-rose-500">*</span>
            <input
              autoFocus
              value={creating.name}
              onChange={(e) => setCreating({ ...creating, name: e.target.value })}
              className="field mt-1"
              placeholder="e.g. Dolo 650"
            />
          </label>
          <label className="block text-xs font-semibold text-[var(--text-secondary)]">
            Generic name
            <input
              value={creating.generic}
              onChange={(e) => setCreating({ ...creating, generic: e.target.value })}
              className="field mt-1"
              placeholder="e.g. Paracetamol"
            />
          </label>
          <label className="block text-xs font-semibold text-[var(--text-secondary)]">
            Form
            <select
              value={creating.form}
              onChange={(e) => setCreating({ ...creating, form: e.target.value as MedicineForm })}
              className="field mt-1"
            >
              {MEDICINE_FORMS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-[var(--text-secondary)]">
            Strength <span className="text-rose-500">*</span>
            <input
              value={creating.strength}
              onChange={(e) => setCreating({ ...creating, strength: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  submitCreate();
                }
              }}
              className="field mt-1"
              placeholder="e.g. 650 mg"
            />
          </label>
        </div>
        {createError && (
          <p role="alert" className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
            {createError}
          </p>
        )}
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-[11px] text-[var(--text-muted)]">
            Saved to the clinic formulary so it can be picked again next time.
          </p>
          <button type="button" onClick={submitCreate} className="btn-primary h-9 shrink-0 px-4 text-xs">
            Add &amp; prescribe
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={open && optionCount > 0}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={open && optionCount ? `${baseId}-opt-${activeIndex}` : undefined}
        aria-label="Search medicines to prescribe"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActiveIndex(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={handleKeyDown}
        placeholder="Search medicine by brand, generic or category — e.g. amox, cough, BP"
        className="field h-11 pl-10"
      />

      {open && optionCount > 0 && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Medicines"
          className="absolute inset-x-0 top-full z-20 mt-1.5 max-h-80 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 shadow-xl"
        >
          {!trimmed && (
            <li role="presentation" className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Frequently prescribed
            </li>
          )}
          {results.map((m, idx) => {
            const risk = checkAllergyRisk(m, allergies);
            const already = selectedIds.includes(m.id);
            return (
              <li
                key={m.id}
                id={`${baseId}-opt-${idx}`}
                role="option"
                aria-selected={idx === activeIndex}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => choose(m)}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-2 ${
                  idx === activeIndex ? 'bg-[var(--bg-muted)]' : ''
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand-primary)]">
                    <Pill className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                      {m.name}{' '}
                      <span className="font-normal text-[var(--text-muted)]">
                        · {m.strength} · {m.form}
                      </span>
                    </p>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">
                      {m.generic} · {m.category}
                      {m.isCustom ? ' · added by doctor' : ''}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {risk && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        risk.level === 'contraindicated'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                      }`}
                    >
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      {risk.level === 'contraindicated' ? 'Allergy' : 'Caution'}
                    </span>
                  )}
                  {already && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Added
                    </span>
                  )}
                </div>
              </li>
            );
          })}
          {showCreateOption && (
            <li
              id={`${baseId}-opt-${results.length}`}
              role="option"
              aria-selected={activeIndex === results.length}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActiveIndex(results.length)}
              onClick={startCreate}
              className={`mt-1 flex cursor-pointer items-center gap-2.5 rounded-xl border border-dashed border-[var(--border-strong)] px-2.5 py-2.5 text-sm font-semibold text-[var(--brand-primary)] ${
                activeIndex === results.length ? 'bg-[var(--brand-soft)]' : ''
              }`}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add &ldquo;{trimmed}&rdquo; as a new medicine
            </li>
          )}
        </ul>
      )}

      {open && trimmed && results.length === 0 && !showCreateOption && (
        <p className="mt-2 text-xs text-[var(--text-muted)]">Type at least 2 characters.</p>
      )}
    </div>
  );
}
