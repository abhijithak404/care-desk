'use client';

/**
 * Shared pieces for the onboarding, profile, help and system screens
 * (owner A). Kept local so the core kit stays untouched.
 */

import React, { useState, useSyncExternalStore } from 'react';
import { Delete, type LucideIcon } from 'lucide-react';
import { usePatientApp, type PaPrefs } from '../core/PatientAppContext';
import { useRouter } from '../core/router';
import { cx, TINT, type Tint } from '../core/ui';

/* ------------------------------------------------------------------ */
/* Onboarding draft (survives route changes in the prototype)          */
/* ------------------------------------------------------------------ */

export interface OnboardingDraft {
  phone: string;
  linked: boolean;
  name: string;
  dob: string;
  sex: '' | 'Female' | 'Male' | 'Other';
  email: string;
  bloodGroup: string;
  allergies: string[];
  conditions: string[];
}

const EMPTY_DRAFT: OnboardingDraft = { phone: '', linked: false, name: '', dob: '', sex: '', email: '', bloodGroup: '', allergies: [], conditions: [] };

let obState: OnboardingDraft = EMPTY_DRAFT;
const obListeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  obListeners.add(fn);
  return () => obListeners.delete(fn);
};
const snapshot = () => obState;
const serverSnapshot = () => EMPTY_DRAFT;

export function setOnboarding(patch: Partial<OnboardingDraft>) {
  obState = { ...obState, ...patch };
  obListeners.forEach((l) => l());
}
export function resetOnboarding() {
  obState = EMPTY_DRAFT;
  obListeners.forEach((l) => l());
}
export function useOnboarding(): OnboardingDraft {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

/** Demo phone numbers. */
export const DEMO_NEW = '9876543210';
export const DEMO_RETURNING = '9234088123';
export const fmtPhone = (digits: string) => {
  const d = digits.replace(/\D/g, '').slice(-10);
  return `+91 ${d.slice(0, 5)} ${d.slice(5)}`.trim();
};

/* ------------------------------------------------------------------ */
/* Prefs that only change the real app in the live prototype           */
/* ------------------------------------------------------------------ */

/**
 * Settings screens write to the real prefs in the prototype. In gallery
 * frames (static router) the change stays local so one frame doesn't
 * restyle every other frame on the page.
 */
export function useLocalPrefs(initial?: Partial<PaPrefs>) {
  const { prefs, setPrefs } = usePatientApp();
  const router = useRouter();
  const [local, setLocal] = useState<Partial<PaPrefs>>(initial ?? {});
  const merged: PaPrefs = router.mode === 'live' ? prefs : { ...prefs, ...local };
  const set = (patch: Partial<PaPrefs>) => {
    if (router.mode === 'live') setPrefs(patch);
    else setLocal((l) => ({ ...l, ...patch }));
  };
  return [merged, set] as const;
}

/** True when actions should write to the shared clinic data. */
export function useLive() {
  return useRouter().mode === 'live';
}

/* ------------------------------------------------------------------ */
/* Visual helpers                                                      */
/* ------------------------------------------------------------------ */

/** Large rounded illustration badge with a soft halo, for state screens. */
export function StateArt({ icon: Icon, tint = 'primary', className, small }: { icon: LucideIcon; tint?: Tint; className?: string; small?: boolean }) {
  const s = small ? 76 : 104;
  return (
    <div className={cx('relative mx-auto flex items-center justify-center', className)} style={{ width: s + 56, height: s + 56 }} aria-hidden="true">
      <span className={cx('absolute inset-0 rounded-full opacity-40', TINT[tint].bg)} />
      <span className={cx('absolute inset-[14px] rounded-full opacity-70', TINT[tint].bg)} />
      <span className={cx('relative flex items-center justify-center rounded-[32px] shadow-[var(--pa-shadow)]', TINT[tint].bg, TINT[tint].fg)} style={{ width: s, height: s }}>
        <Icon style={{ width: s * 0.46, height: s * 0.46 }} strokeWidth={1.9} />
      </span>
    </div>
  );
}

/** Centred title + body block used on state and step screens. */
export function StateText({ title, body, className, align = 'center' }: { title: string; body?: React.ReactNode; className?: string; align?: 'center' | 'left' }) {
  return (
    <div className={cx(align === 'center' && 'text-center', className)}>
      <h1 className="text-[26px] font-bold leading-tight tracking-tight text-[var(--pa-text)]">{title}</h1>
      {body && <div className={cx('mt-2 text-[16px] leading-relaxed text-[var(--pa-text-2)]', align === 'center' && 'mx-auto max-w-[310px]')}>{body}</div>}
    </div>
  );
}

/** Heading for step screens (left aligned, under the nav bar). */
export function StepTitle({ title, body }: { title: string; body?: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-[28px] font-bold leading-tight tracking-tight">{title}</h1>
      {body && <p className="mt-2 text-[16px] leading-relaxed text-[var(--pa-text-2)]">{body}</p>}
    </div>
  );
}

/** Small "demo" note so reviewers know how to drive the prototype. */
export function DemoNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cx('flex items-start gap-2 rounded-2xl border border-dashed border-[var(--pa-border-strong)] px-3.5 py-2.5 text-[13px] leading-snug text-[var(--pa-text-2)]', className)}>
      <span className="mt-px shrink-0 rounded-md bg-[var(--pa-tint-lemon)] px-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--pa-ink-lemon)]">Demo</span>
      <span>{children}</span>
    </p>
  );
}

/** Numbered bullet list in plain language. */
export function Bullets({ items, icon: Icon, tint = 'primary' }: { items: React.ReactNode[]; icon?: LucideIcon; tint?: Tint }) {
  return (
    <ul className="space-y-3">
      {items.map((it, i) => (
        <li key={i} className="flex items-start gap-3 text-[15px] leading-snug text-[var(--pa-text)]">
          {Icon ? (
            <span className={cx('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full', TINT[tint].bg, TINT[tint].fg)} aria-hidden="true">
              <Icon className="h-3.5 w-3.5" strokeWidth={2.6} />
            </span>
          ) : (
            <span className={cx('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold', TINT[tint].bg, TINT[tint].fg)} aria-hidden="true">
              {i + 1}
            </span>
          )}
          <span className="min-w-0 flex-1">{it}</span>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* PIN pad                                                             */
/* ------------------------------------------------------------------ */

export function PinDots({ length = 4, filled, error, onDark }: { length?: number; filled: number; error?: boolean; onDark?: boolean }) {
  return (
    <div className="flex justify-center gap-5" aria-hidden="true">
      {Array.from({ length }, (_, i) => (
        <span
          key={i}
          className={cx(
            'h-4 w-4 rounded-full border-2 transition',
            error
              ? 'border-[var(--pa-danger)] bg-[var(--pa-danger)]'
              : i < filled
                ? onDark
                  ? 'border-[var(--pa-on-ocean)] bg-[var(--pa-on-ocean)]'
                  : 'border-[var(--pa-primary)] bg-[var(--pa-primary)]'
                : onDark
                  ? 'border-[var(--pa-on-ocean)]/60'
                  : 'border-[var(--pa-border-strong)]'
          )}
        />
      ))}
    </div>
  );
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const;
const LETTERS: Record<string, string> = { '2': 'ABC', '3': 'DEF', '4': 'GHI', '5': 'JKL', '6': 'MNO', '7': 'PQRS', '8': 'TUV', '9': 'WXYZ' };

/** Phone-style number pad. */
export function PinPad({ onKey, onDark, extra }: { onKey: (k: string) => void; onDark?: boolean; extra?: React.ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-[300px] grid-cols-3 gap-x-6 gap-y-3" role="group" aria-label="Number pad">
      {KEYS.map((k, i) =>
        k === '' ? (
          <div key={i} className="flex items-center justify-center">
            {extra}
          </div>
        ) : (
          <button
            key={i}
            type="button"
            onClick={() => onKey(k)}
            aria-label={k === 'del' ? 'Delete last digit' : k}
            className={cx(
              'mx-auto flex h-[72px] w-[72px] flex-col items-center justify-center rounded-full transition active:scale-95',
              k === 'del' ? 'bg-transparent' : onDark ? 'bg-white/12 active:bg-white/25' : 'bg-[var(--pa-surface)] shadow-[var(--pa-shadow)] active:bg-[var(--pa-surface-2)]',
              onDark ? 'text-[var(--pa-on-ocean)]' : 'text-[var(--pa-text)]'
            )}
          >
            {k === 'del' ? (
              <Delete className="h-7 w-7" aria-hidden="true" />
            ) : (
              <>
                <span className="text-[28px] font-medium leading-none">{k}</span>
                {LETTERS[k] && <span className={cx('mt-0.5 text-[10px] font-bold tracking-[0.18em]', onDark ? 'opacity-70' : 'text-[var(--pa-text-3)]')}>{LETTERS[k]}</span>}
              </>
            )}
          </button>
        )
      )}
    </div>
  );
}

/** Small mm:ss countdown text. */
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;

/** Tag editor: chips with remove + quick suggestions + free text. */
export function TagEditor({
  value, onChange, suggestions, placeholder, label, tone = 'neutral',
}: {
  value: string[];
  onChange: (v: string[]) => void;
  suggestions: string[];
  placeholder: string;
  label: string;
  tone?: 'neutral' | 'danger';
}) {
  const [text, setText] = useState('');
  const add = (t: string) => {
    const v = t.trim();
    if (!v || value.some((x) => x.toLowerCase() === v.toLowerCase())) return;
    onChange([...value, v]);
    setText('');
  };
  const rest = suggestions.filter((s) => !value.some((v) => v.toLowerCase() === s.toLowerCase()));
  return (
    <div>
      {value.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-2" aria-label={label}>
          {value.map((v) => (
            <li key={v}>
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x !== v))}
                aria-label={`Remove ${v}`}
                className={cx(
                  'inline-flex h-10 items-center gap-1.5 rounded-full pl-3.5 pr-2.5 text-[14px] font-semibold',
                  tone === 'danger' ? 'bg-[var(--pa-danger-bg)] text-[var(--pa-danger)]' : 'bg-[var(--pa-primary-soft)] text-[var(--pa-primary-ink)]'
                )}
              >
                {v}
                <span aria-hidden="true" className="text-[18px] leading-none opacity-70">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add(text);
            }
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-12 min-w-0 flex-1 rounded-2xl border border-[var(--pa-border-strong)] bg-[var(--pa-surface)] px-4 text-[16px] outline-none placeholder:text-[var(--pa-text-3)] focus:border-[var(--pa-primary)] focus:ring-4 focus:ring-[var(--pa-primary)]/15"
        />
        <button type="button" onClick={() => add(text)} disabled={!text.trim()} className="h-12 shrink-0 rounded-2xl bg-[var(--pa-primary-soft)] px-4 text-[15px] font-semibold text-[var(--pa-primary-ink)] disabled:opacity-50">
          Add
        </button>
      </div>
      {rest.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {rest.slice(0, 6).map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="inline-flex h-9 items-center rounded-full border border-dashed border-[var(--pa-border-strong)] px-3 text-[13px] font-semibold text-[var(--pa-text-2)]">
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Value text on the right of a settings row. */
export function Trail({ children }: { children: React.ReactNode }) {
  return <span className="max-w-[130px] shrink-0 truncate text-right text-[14px] text-[var(--pa-text-2)]">{children}</span>;
}

/** Small uppercase label above a grouped list. */
export function GroupLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <h2 className={cx('mb-2 mt-7 px-1 text-[13px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]', className)}>{children}</h2>;
}
