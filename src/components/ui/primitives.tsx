'use client';

/**
 * Shared building blocks for CareDesk pages. Keep visuals consistent with the
 * design system: rounded-3xl cards, pill buttons, CSS-variable colours.
 */
import React, { useState } from 'react';
import { Inbox, LucideIcon } from 'lucide-react';

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

/* ------------------------------------------------------------------ */
/* Avatar — photo with initials fallback                               */
/* ------------------------------------------------------------------ */

const AVATAR_TONES = [
  'bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-200',
  'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200',
  'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200',
  'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200',
  'bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-200',
  'bg-violet-100 text-violet-800 dark:bg-violet-900/60 dark:text-violet-200',
];

export function initialsOf(name: string): string {
  const cleaned = name.replace(/^Dr\.?\s+/i, '').replace(/,.*$/, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?';
}

export function Avatar({
  name,
  src,
  size = 40,
  className,
  ring,
}: {
  name: string;
  src?: string;
  size?: number;
  className?: string;
  ring?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const tone = AVATAR_TONES[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_TONES.length];
  const style = { width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.36)) };
  const ringClass = ring ? 'ring-2 ring-[var(--bg-surface)]' : '';
  if (src && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- user-uploaded data URLs and local photos
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        onError={() => setFailed(true)}
        style={style}
        className={cx('shrink-0 rounded-full object-cover', ringClass, className)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={style}
      className={cx('inline-flex shrink-0 items-center justify-center rounded-full font-semibold', tone, ringClass, className)}
    >
      {initialsOf(name)}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  eyebrow?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">{eyebrow}</div>}
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">{title}</h1>
        {description && <p className="mt-1 text-sm text-[var(--text-secondary)]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  children,
  className,
  padded = true,
  as: Tag = 'section',
  ...rest
}: {
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
  as?: 'section' | 'div' | 'article';
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag
      {...rest}
      className={cx(
        'rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs',
        padded && 'p-5',
        className
      )}
    >
      {children}
    </Tag>
  );
}

export function CardHeader({
  title,
  description,
  actions,
  icon: Icon,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-2.5">
        {Icon && (
          <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)]">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  compact,
}: {
  icon?: LucideIcon;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cx('flex flex-col items-center justify-center text-center', compact ? 'py-6' : 'py-12')}>
      <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--bg-muted)] text-[var(--text-muted)]">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold text-[var(--text-primary)]">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'brand',
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  tone?: 'brand' | 'amber' | 'rose' | 'violet' | 'sky' | 'slate';
}) {
  const tones: Record<string, string> = {
    brand: 'bg-[var(--brand-soft)] text-[var(--brand-primary)]',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300',
    rose: 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300',
    violet: 'bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-300',
    sky: 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-300',
    slate: 'bg-[var(--bg-muted)] text-[var(--text-secondary)]',
  };
  return (
    <Card className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-[var(--text-secondary)]">{label}</p>
        <p className="mt-1.5 text-xl font-bold tracking-tight [overflow-wrap:anywhere] text-[var(--text-primary)] tabular-nums sm:text-2xl">{value}</p>
        {hint && <p className="mt-1 text-xs text-[var(--text-muted)]">{hint}</p>}
      </div>
      {Icon && (
        <span className={cx('hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:inline-flex', tones[tone])}>
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Controls                                                            */
/* ------------------------------------------------------------------ */

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  size = 'md',
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: React.ReactNode; count?: number }[];
  /** Accessible group label */
  label: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1"
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cx(
              'inline-flex shrink-0 items-center gap-1.5 rounded-full font-semibold transition',
              size === 'sm' ? 'h-7 px-3 text-xs' : 'h-8 px-3.5 text-xs sm:text-sm',
              active
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            )}
          >
            {o.label}
            {o.count !== undefined && (
              <span
                className={cx(
                  'rounded-full px-1.5 text-[10px] tabular-nums',
                  active ? 'bg-[var(--brand-soft)] text-[var(--brand-primary)]' : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                )}
              >
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
  id,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
  id?: string;
}) {
  return (
    <label className={cx('flex items-start justify-between gap-4', disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer')}>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-[var(--text-primary)]">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">{description}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input
          id={id}
          type="checkbox"
          role="switch"
          className="peer sr-only"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="h-6 w-11 rounded-full bg-[var(--border-strong)] transition peer-checked:bg-[var(--brand-primary)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--brand-primary)] peer-focus-visible:ring-offset-2" />
        <span className="pointer-events-none absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

export function FieldLabel({
  htmlFor,
  children,
  required,
  hint,
}: {
  htmlFor?: string;
  children: React.ReactNode;
  required?: boolean;
  hint?: React.ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-baseline justify-between gap-2 text-sm font-semibold text-[var(--text-primary)]">
      <span>
        {children}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </span>
      {hint && <span className="text-xs font-normal text-[var(--text-muted)]">{hint}</span>}
    </label>
  );
}

export function FieldError({ children, id }: { children?: React.ReactNode; id?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
      {children}
    </p>
  );
}

export function Pill({
  children,
  tone = 'slate',
  className,
}: {
  children: React.ReactNode;
  tone?: 'brand' | 'amber' | 'rose' | 'violet' | 'sky' | 'slate' | 'emerald';
  className?: string;
}) {
  const tones: Record<string, string> = {
    brand: 'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-800/60 dark:bg-teal-950/50 dark:text-teal-300',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300',
    amber: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300',
    rose: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300',
    violet: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-800/60 dark:bg-violet-950/50 dark:text-violet-300',
    sky: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300',
    slate: 'border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--text-secondary)]',
  };
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap', tones[tone], className)}>
      {children}
    </span>
  );
}

export function Alert({
  tone = 'amber',
  children,
  icon: Icon,
}: {
  tone?: 'amber' | 'rose' | 'sky' | 'brand';
  children: React.ReactNode;
  icon?: LucideIcon;
}) {
  const tones: Record<string, string> = {
    amber: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200',
    rose: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200',
    sky: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-200',
    brand: 'border-teal-200 bg-[var(--brand-soft)] text-teal-800 dark:border-teal-800/60 dark:text-teal-200',
  };
  return (
    <div role="alert" className={cx('flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs font-medium', tones[tone])}>
      {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Simple accessible table wrapper with horizontal scroll on small screens. */
export function TableWrap({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)]" role="region" aria-label={label} tabIndex={0}>
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">{children}</table>
    </div>
  );
}

export const thClass =
  'sticky top-0 border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] px-3 py-2.5 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase whitespace-nowrap';
export const tdClass = 'border-b border-[var(--border-subtle)] px-3 py-2.5 align-middle text-[var(--text-primary)]';
