'use client';

/**
 * CareDesk Patient UI kit. Every screen is built from these pieces so the
 * app stays consistent: 20px margins, 8pt grid, 48px touch targets,
 * radius 22–24 cards, teal primary, deep-ocean hero, pastel tiles.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  BatteryFull,
  Check,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock,
  FolderHeart,
  Hourglass,
  Info,
  Home as HomeIcon,
  MessageCircle,
  Plus,
  Signal,
  Stethoscope,
  UserRound,
  UserX,
  Wifi,
  WifiOff,
  X,
  XCircle,
  CalendarSync,
  type LucideIcon,
} from 'lucide-react';
import type { AppointmentStatus } from '@/types/clinic';
import { STATUS_META } from '@/lib/permissions';
import { usePatientApp, type Profile } from './PatientAppContext';
import { useRouter, type TabKey } from './router';
import { initialsOf } from './format';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/* ------------------------------------------------------------------ */
/* Tones                                                               */
/* ------------------------------------------------------------------ */

export type Tint = 'mint' | 'sky' | 'lilac' | 'peach' | 'lemon' | 'primary' | 'ocean' | 'neutral' | 'warn' | 'danger' | 'success';

export const TINT: Record<Tint, { bg: string; fg: string }> = {
  mint: { bg: 'bg-[var(--pa-tint-mint)]', fg: 'text-[var(--pa-ink-mint)]' },
  sky: { bg: 'bg-[var(--pa-tint-sky)]', fg: 'text-[var(--pa-ink-sky)]' },
  lilac: { bg: 'bg-[var(--pa-tint-lilac)]', fg: 'text-[var(--pa-ink-lilac)]' },
  peach: { bg: 'bg-[var(--pa-tint-peach)]', fg: 'text-[var(--pa-ink-peach)]' },
  lemon: { bg: 'bg-[var(--pa-tint-lemon)]', fg: 'text-[var(--pa-ink-lemon)]' },
  primary: { bg: 'bg-[var(--pa-primary-soft)]', fg: 'text-[var(--pa-primary-ink)]' },
  ocean: { bg: 'bg-[var(--pa-ocean)]', fg: 'text-[var(--pa-on-ocean)]' },
  neutral: { bg: 'bg-[var(--pa-surface-2)]', fg: 'text-[var(--pa-text-2)]' },
  warn: { bg: 'bg-[var(--pa-warn-bg)]', fg: 'text-[var(--pa-warn)]' },
  danger: { bg: 'bg-[var(--pa-danger-bg)]', fg: 'text-[var(--pa-danger)]' },
  success: { bg: 'bg-[var(--pa-success-bg)]', fg: 'text-[var(--pa-success)]' },
};

/* ------------------------------------------------------------------ */
/* Status bar                                                          */
/* ------------------------------------------------------------------ */

export function StatusBar({ tone = 'auto' }: { tone?: 'auto' | 'light' }) {
  const { now, offline } = usePatientApp();
  const [h, m] = now.split(':').map(Number);
  const label = `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}`;
  return (
    <div className={cx('relative z-30 flex h-[50px] shrink-0 items-end justify-between px-8 pb-2 text-[15px] font-semibold', tone === 'light' ? 'text-white' : 'text-[var(--pa-text)]')} aria-hidden="true">
      <span className="tabular-nums">{label}</span>
      <span className="flex items-center gap-1.5">
        <Signal className="h-4 w-4" strokeWidth={2.5} />
        {offline ? <WifiOff className="h-4 w-4" strokeWidth={2.5} /> : <Wifi className="h-4 w-4" strokeWidth={2.5} />}
        <BatteryFull className="h-5 w-5" strokeWidth={2} />
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */

export interface ScreenProps {
  /** Small centred title in the nav bar (and large title when `large`). */
  title?: string;
  /** iOS-style large title that collapses into the nav bar on scroll. */
  large?: boolean;
  subtitle?: React.ReactNode;
  /** Show a back chevron. `true` uses router.back(). */
  back?: boolean | (() => void);
  /** Replace the back chevron with a close (×) button for modal flows. */
  close?: boolean | (() => void);
  /** Right side of the nav bar. */
  actions?: React.ReactNode;
  /** Left side under the title row (e.g. profile switcher chip). */
  headerExtra?: React.ReactNode;
  /** Fully custom header (replaces the nav bar). */
  header?: React.ReactNode;
  /** Shows the bottom tab bar with this tab selected. */
  tab?: TabKey;
  /** Floating "Book" button above the tab bar. */
  fab?: boolean;
  /** Sticky bottom area (primary CTA). */
  footer?: React.ReactNode;
  /** Content background. */
  bg?: 'canvas' | 'surface' | 'ocean';
  /** Remove the default 20px side padding. */
  flush?: boolean;
  /** Status bar text colour on dark headers. */
  statusTone?: 'auto' | 'light';
  /** Extra layers (sheets, dialogs) rendered above content. */
  overlay?: React.ReactNode;
  /** Hide the offline banner (e.g. on system screens). */
  hideOffline?: boolean;
  children?: React.ReactNode;
  contentClassName?: string;
  /** Accessible name for the screen region. */
  label?: string;
}

export function Screen({
  title, large, subtitle, back, close, actions, headerExtra, header, tab, fab, footer, bg = 'canvas', flush, statusTone = 'auto',
  overlay, hideOffline, children, contentClassName, label,
}: ScreenProps) {
  const router = useRouter();
  const { offline, prefs, t, lastSynced } = usePatientApp();
  const [scrolled, setScrolled] = useState(false);
  const zoom = prefs.textSize === 'xl' ? 1.24 : prefs.textSize === 'large' ? 1.12 : 1;
  const onBack = typeof back === 'function' ? back : router.back;
  const onClose = typeof close === 'function' ? close : router.back;
  const bgClass = bg === 'surface' ? 'bg-[var(--pa-surface)]' : bg === 'ocean' ? 'bg-[var(--pa-ocean)]' : 'bg-[var(--pa-bg)]';
  const showNav = !header && (title || back || close || actions);

  return (
    <section className={cx('absolute inset-0 flex flex-col overflow-hidden', bgClass, router.mode === 'live' && 'pa-anim-screen')} aria-label={label ?? title}>
      <StatusBar tone={statusTone} />
      {header}
      {showNav && (
        <div className={cx('relative z-20 flex h-12 shrink-0 items-center gap-1 px-3 transition-colors', scrolled && large && 'border-b border-[var(--pa-border)] bg-[var(--pa-surface)]/95 backdrop-blur')}>
          <div className="flex min-w-[48px] items-center">
            {back && (
              <button type="button" onClick={onBack} aria-label="Back" className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--pa-text)] active:bg-[var(--pa-surface-2)]">
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}
            {close && (
              <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--pa-text)] active:bg-[var(--pa-surface-2)]">
                <X className="h-6 w-6" />
              </button>
            )}
          </div>
          <p className={cx('flex-1 truncate text-center text-[17px] font-semibold transition-opacity', large && !scrolled ? 'opacity-0' : 'opacity-100')} aria-hidden={large && !scrolled}>
            {title}
          </p>
          <div className="flex min-w-[48px] items-center justify-end gap-1">{actions}</div>
        </div>
      )}
      {offline && !hideOffline && (
        <div role="status" className="mx-4 mb-2 flex shrink-0 items-center gap-2 rounded-2xl bg-[var(--pa-ocean)] px-3.5 py-2.5 text-[13px] text-[var(--pa-on-ocean)]">
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 leading-snug">{t('offline')}</span>
          <span className="shrink-0 text-[11px] opacity-75">Updated {lastSynced}</span>
        </div>
      )}
      <div
        className={cx('pa-scroll relative min-h-0 flex-1 overflow-y-auto', !flush && 'px-5', contentClassName)}
        onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 36)}
        style={zoom !== 1 ? { zoom } : undefined}
      >
        {large && title && (
          <div className="pb-4 pt-1">
            <h1 className="text-[30px] font-bold leading-tight tracking-tight text-[var(--pa-text)]">{title}</h1>
            {subtitle && <div className="mt-1 text-[15px] text-[var(--pa-text-2)]">{subtitle}</div>}
          </div>
        )}
        {!large && subtitle && <div className="pb-3 text-[15px] text-[var(--pa-text-2)]">{subtitle}</div>}
        {headerExtra && <div className="pb-3">{headerExtra}</div>}
        {children}
        <div className={cx(tab ? 'h-28' : footer ? 'h-4' : 'h-10')} aria-hidden="true" />
      </div>
      {footer && (
        <div className="relative z-20 shrink-0 border-t border-[var(--pa-border)] bg-[var(--pa-surface)] px-5 pb-8 pt-3" style={zoom !== 1 ? { zoom } : undefined}>
          {footer}
        </div>
      )}
      {fab && tab && <BookFab />}
      {tab && <TabBar active={tab} />}
      {!tab && !footer && <HomeIndicator />}
      {overlay}
    </section>
  );
}

export function HomeIndicator({ light }: { light?: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-2 z-40 flex justify-center" aria-hidden="true">
      <span className={cx('h-[5px] w-[134px] rounded-full', light ? 'bg-white/70' : 'bg-[var(--pa-text)]/80')} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tab bar & FAB                                                       */
/* ------------------------------------------------------------------ */

const TABS: { key: TabKey; icon: LucideIcon; label: 'home' | 'appointments' | 'records' | 'messages' | 'profile' }[] = [
  { key: 'home', icon: HomeIcon, label: 'home' },
  { key: 'appointments', icon: CalendarDays, label: 'appointments' },
  { key: 'records', icon: FolderHeart, label: 'records' },
  { key: 'messages', icon: MessageCircle, label: 'messages' },
  { key: 'profile', icon: UserRound, label: 'profile' },
];

export function TabBar({ active }: { active: TabKey }) {
  const router = useRouter();
  const { t, unreadMessages } = usePatientApp();
  return (
    <nav aria-label="Main" className="relative z-30 shrink-0 border-t border-[var(--pa-border)] bg-[var(--pa-surface)]/95 pb-6 pt-1.5 backdrop-blur">
      <ul className="flex">
        {TABS.map(({ key, icon: Icon, label }) => {
          const on = key === active;
          const badge = key === 'messages' && unreadMessages > 0 ? unreadMessages : 0;
          return (
            <li key={key} className="flex-1">
              <button
                type="button"
                onClick={() => router.tab(key)}
                aria-current={on ? 'page' : undefined}
                className="relative flex h-[52px] w-full flex-col items-center justify-center gap-0.5"
              >
                <span className={cx('flex h-8 w-14 items-center justify-center rounded-full transition', on ? 'bg-[var(--pa-primary-soft)] text-[var(--pa-primary-ink)]' : 'text-[var(--pa-text-3)]')}>
                  <Icon className="h-[22px] w-[22px]" strokeWidth={on ? 2.4 : 2} aria-hidden="true" />
                </span>
                <span className={cx('text-[11px] font-semibold', on ? 'text-[var(--pa-primary-ink)]' : 'text-[var(--pa-text-3)]')}>{t(label)}</span>
                {badge > 0 && (
                  <span className="absolute right-[calc(50%-22px)] top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--pa-danger)] px-1 text-[10px] font-bold text-white" aria-label={`${badge} unread`}>
                    {badge}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function BookFab() {
  const router = useRouter();
  const { t, startDraft } = usePatientApp();
  return (
    <button
      type="button"
      onClick={() => {
        startDraft();
        router.push('book-who');
      }}
      className="absolute bottom-[104px] right-5 z-30 flex h-14 items-center gap-2 rounded-full bg-[var(--pa-primary)] pl-4 pr-5 text-[16px] font-semibold text-[var(--pa-on-primary)] shadow-[var(--pa-shadow-lg)] active:scale-95"
    >
      <Plus className="h-5 w-5" strokeWidth={2.6} aria-hidden="true" />
      {t('book')}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

type BtnVariant = 'primary' | 'soft' | 'outline' | 'ghost' | 'danger' | 'ocean' | 'white';
type BtnSize = 'lg' | 'md' | 'sm';

const BTN_VARIANT: Record<BtnVariant, string> = {
  primary: 'bg-[var(--pa-primary)] text-[var(--pa-on-primary)] active:bg-[var(--pa-primary-press)] disabled:opacity-45',
  soft: 'bg-[var(--pa-primary-soft)] text-[var(--pa-primary-ink)] active:brightness-95 disabled:opacity-50',
  outline: 'border border-[var(--pa-border-strong)] bg-[var(--pa-surface)] text-[var(--pa-text)] active:bg-[var(--pa-surface-2)] disabled:opacity-50',
  ghost: 'text-[var(--pa-primary-ink)] active:bg-[var(--pa-primary-soft)] disabled:opacity-50',
  danger: 'bg-[var(--pa-danger-bg)] text-[var(--pa-danger)] active:brightness-95 disabled:opacity-50',
  ocean: 'bg-[var(--pa-ocean)] text-[var(--pa-on-ocean)] active:brightness-110 disabled:opacity-50',
  white: 'bg-white/95 text-[#15394a] active:bg-white disabled:opacity-50',
};
const BTN_SIZE: Record<BtnSize, string> = {
  lg: 'h-[54px] px-5 text-[16px] rounded-2xl gap-2',
  md: 'h-12 px-4 text-[15px] rounded-2xl gap-2',
  sm: 'h-10 px-3.5 text-[14px] rounded-xl gap-1.5',
};

export function Button({
  variant = 'primary', size = 'lg', icon: Icon, iconRight: IconRight, full, loading, children, className, ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: BtnSize; icon?: LucideIcon; iconRight?: LucideIcon; full?: boolean; loading?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={rest.disabled || loading}
      className={cx('inline-flex shrink-0 items-center justify-center font-semibold transition active:scale-[0.98] disabled:active:scale-100', BTN_VARIANT[variant], BTN_SIZE[size], full && 'w-full', className)}
    >
      {loading ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" /> : Icon && <Icon className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />}
      {children}
      {IconRight && !loading && <IconRight className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />}
    </button>
  );
}

export function IconButton({ icon: Icon, label, tone = 'plain', badge, className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string; tone?: 'plain' | 'surface' | 'glass'; badge?: number }) {
  return (
    <button
      type="button"
      aria-label={badge ? `${label}, ${badge} new` : label}
      {...rest}
      className={cx(
        'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-95',
        tone === 'surface' && 'border border-[var(--pa-border)] bg-[var(--pa-surface)] text-[var(--pa-text)] shadow-[var(--pa-shadow)]',
        tone === 'glass' && 'bg-white/15 text-white',
        tone === 'plain' && 'text-[var(--pa-text)] active:bg-[var(--pa-surface-2)]',
        className
      )}
    >
      <Icon className="h-[22px] w-[22px]" aria-hidden="true" />
      {badge ? <span className="absolute right-1.5 top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--pa-danger)] px-1 text-[10px] font-bold text-white">{badge > 9 ? '9+' : badge}</span> : null}
    </button>
  );
}

/** Text link button. */
export function LinkButton({ children, className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} className={cx('inline-flex min-h-[44px] items-center gap-1 text-[15px] font-semibold text-[var(--pa-primary-ink)]', className)}>
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Surfaces                                                            */
/* ------------------------------------------------------------------ */

export function Card({ children, className, onClick, tone = 'surface', padded = true, as: As = 'div', ...rest }: React.HTMLAttributes<HTMLElement> & { tone?: 'surface' | 'ocean' | Tint; padded?: boolean; as?: 'div' | 'li' | 'article' | 'section' }) {
  const toneClass =
    tone === 'surface'
      ? 'bg-[var(--pa-surface)] border border-[var(--pa-border)] shadow-[var(--pa-shadow)]'
      : tone === 'ocean'
        ? 'bg-[var(--pa-ocean)] text-[var(--pa-on-ocean)]'
        : `${TINT[tone].bg}`;
  if (onClick) {
    return (
      <As {...rest} className={cx('rounded-[22px]', toneClass, className)}>
        <button type="button" onClick={onClick} className={cx('block w-full rounded-[22px] text-left transition active:scale-[0.99]', padded && 'p-4')}>
          {children}
        </button>
      </As>
    );
  }
  return (
    <As {...rest} className={cx('rounded-[22px]', toneClass, padded && 'p-4', className)}>
      {children}
    </As>
  );
}

export function SectionHeader({ title, action, onAction, className, id }: { title: string; action?: string; onAction?: () => void; className?: string; id?: string }) {
  return (
    <div className={cx('mb-2 mt-6 flex items-end justify-between', className)}>
      <h2 id={id} className="text-[17px] font-bold text-[var(--pa-text)]">{title}</h2>
      {action && (
        <button type="button" onClick={onAction} className="-mb-2 inline-flex min-h-[44px] items-center gap-0.5 text-[14px] font-semibold text-[var(--pa-primary-ink)]">
          {action}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function IconTile({ icon: Icon, tint = 'primary', size = 44, className }: { icon: LucideIcon; tint?: Tint; size?: number; className?: string }) {
  return (
    <span className={cx('flex shrink-0 items-center justify-center rounded-2xl', TINT[tint].bg, TINT[tint].fg, className)} style={{ width: size, height: size }} aria-hidden="true">
      <Icon style={{ width: size * 0.48, height: size * 0.48 }} />
    </span>
  );
}

/** One row in a grouped list. Renders as a button when `onPress` is given. */
export function ListRow({
  icon, tint = 'neutral', leading, title, subtitle, meta, trailing, chevron = true, onPress, danger, className, badge,
}: {
  icon?: LucideIcon;
  tint?: Tint;
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  meta?: React.ReactNode;
  trailing?: React.ReactNode;
  chevron?: boolean;
  onPress?: () => void;
  danger?: boolean;
  className?: string;
  badge?: boolean;
}) {
  const inner = (
    <>
      {leading ?? (icon && <IconTile icon={icon} tint={danger ? 'danger' : tint} size={40} />)}
      <span className="min-w-0 flex-1">
        <span className={cx('flex items-center gap-1.5 text-[16px] font-semibold leading-snug', danger ? 'text-[var(--pa-danger)]' : 'text-[var(--pa-text)]')}>
          <span className="truncate">{title}</span>
          {badge && <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--pa-primary)]" aria-label="New" />}
        </span>
        {subtitle && <span className="mt-0.5 block text-[14px] leading-snug text-[var(--pa-text-2)]">{subtitle}</span>}
        {meta && <span className="mt-1 block text-[12px] text-[var(--pa-text-3)]">{meta}</span>}
      </span>
      {trailing}
      {onPress && chevron && <ChevronRight className="h-5 w-5 shrink-0 text-[var(--pa-text-3)]" aria-hidden="true" />}
    </>
  );
  const cls = cx('flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-left', className);
  return onPress ? (
    <button type="button" onClick={onPress} className={cx(cls, 'active:bg-[var(--pa-surface-2)]')}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

/** Grouped list container (iOS inset grouped look). */
export function ListGroup({ children, className, label }: { children: React.ReactNode; className?: string; label?: string }) {
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <div className={cx('overflow-hidden rounded-[22px] border border-[var(--pa-border)] bg-[var(--pa-surface)] shadow-[var(--pa-shadow)]', className)} role={label ? 'group' : undefined} aria-label={label}>
      {items.map((c, i) => (
        <div key={i} className={cx(i > 0 && 'border-t border-[var(--pa-border)]')}>
          {c}
        </div>
      ))}
    </div>
  );
}

export function KeyValue({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={cx('flex items-start justify-between gap-4 py-2.5', className)}>
      <span className="text-[14px] text-[var(--pa-text-2)]">{label}</span>
      <span className="text-right text-[15px] font-semibold text-[var(--pa-text)]">{value}</span>
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cx('border-0 border-t border-[var(--pa-border)]', className)} />;
}

/* ------------------------------------------------------------------ */
/* Chips, pills, status                                                */
/* ------------------------------------------------------------------ */

export function Chip({ selected, onClick, children, icon: Icon, className, disabled, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean; icon?: LucideIcon }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      disabled={disabled}
      {...rest}
      className={cx(
        'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[14px] font-semibold transition active:scale-95 disabled:opacity-40',
        selected
          ? 'border-[var(--pa-primary)] bg-[var(--pa-primary)] text-[var(--pa-on-primary)]'
          : 'border-[var(--pa-border-strong)] bg-[var(--pa-surface)] text-[var(--pa-text)]',
        className
      )}
    >
      {selected && !Icon && <Check className="h-4 w-4" aria-hidden="true" />}
      {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
      {children}
    </button>
  );
}

/** Horizontally scrolling row of chips that bleeds to the screen edge. */
export function ChipRow({ children, className, label }: { children: React.ReactNode; className?: string; label?: string }) {
  return (
    <div role={label ? 'group' : undefined} aria-label={label} className={cx('pa-scroll -mx-5 flex gap-2 overflow-x-auto px-5 pb-1', className)}>
      {children}
    </div>
  );
}

export function Pill({ tone = 'neutral', icon: Icon, children, className }: { tone?: Tint; icon?: LucideIcon; children: React.ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[12px] font-bold', TINT[tone].bg, TINT[tone].fg, className)}>
      {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
      {children}
    </span>
  );
}

const STATUS_ICON: Record<string, LucideIcon> = {
  clock: Clock,
  'check-circle': CircleCheck,
  hourglass: Hourglass,
  stethoscope: Stethoscope,
  check: Check,
  'user-x': UserX,
  'x-circle': XCircle,
  'calendar-sync': CalendarSync,
};

/** Appointment status pill: same labels, colours and icons as the web app. */
export function StatusPill({ status, className }: { status: AppointmentStatus; className?: string }) {
  const meta = STATUS_META[status];
  const Icon = STATUS_ICON[meta.iconName] ?? Info;
  return (
    <span className={cx('inline-flex h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[12px] font-bold', meta.bgClass, meta.textClass, meta.borderClass, className)}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Avatars                                                             */
/* ------------------------------------------------------------------ */

const AVATAR_TINTS = ['bg-[#d7efe9] text-[#0b5d53]', 'bg-[#e6e0fa] text-[#4c3a99]', 'bg-[#fde3d2] text-[#8f4419]', 'bg-[#dbeafa] text-[#1c5a92]', 'bg-[#f8dde8] text-[#9a2c5b]'];
function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function Avatar({ name, src, size = 44, ring, className, square }: { name: string; src?: string; size?: number; ring?: string; className?: string; square?: boolean }) {
  const style: React.CSSProperties = { width: size, height: size, boxShadow: ring ? `0 0 0 2.5px var(--pa-surface), 0 0 0 4.5px ${ring}` : undefined, fontSize: size * 0.36 };
  const shape = square ? 'rounded-[30%]' : 'rounded-full';
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className={cx('shrink-0 object-cover object-top', shape, className)} style={style} />;
  }
  return (
    <span className={cx('flex shrink-0 items-center justify-center font-bold', shape, AVATAR_TINTS[hash(name) % AVATAR_TINTS.length], className)} style={style} aria-hidden="true">
      {initialsOf(name)}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Profile switcher                                                    */
/* ------------------------------------------------------------------ */

export function ProfileChip({ onPress, compact }: { onPress: () => void; compact?: boolean }) {
  const { active } = usePatientApp();
  return (
    <button
      type="button"
      onClick={onPress}
      aria-haspopup="dialog"
      aria-label={`Showing ${active.kind === 'self' ? 'your' : `${active.patient.fullName}’s`} health. Switch person`}
      className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--pa-border)] bg-[var(--pa-surface)] py-1 pl-1 pr-3 shadow-[var(--pa-shadow)]"
    >
      <Avatar name={active.patient.fullName} size={32} ring={active.color} />
      {!compact && <span className="max-w-[140px] truncate text-[14px] font-semibold">{active.kind === 'self' ? 'You' : active.patient.fullName.split(' ')[0]}</span>}
      <ChevronDown className="h-4 w-4 text-[var(--pa-text-3)]" aria-hidden="true" />
    </button>
  );
}

/** Chip + bottom sheet. Drop into any header that needs it. */
export function ProfileSwitcher({ compact, defaultOpen }: { compact?: boolean; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(Boolean(defaultOpen));
  return (
    <>
      <ProfileChip onPress={() => setOpen(true)} compact={compact} />
      <ProfileSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function ProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { profiles, activeId, setActiveId } = usePatientApp();
  const router = useRouter();
  return (
    <Sheet open={open} onClose={onClose} title="Whose health are you looking at?">
      <ul className="space-y-2">
        {profiles.map((p: Profile) => {
          const on = p.patient.id === activeId;
          return (
            <li key={p.patient.id}>
              <button
                type="button"
                onClick={() => {
                  setActiveId(p.patient.id);
                  router.haptic('light');
                  onClose();
                }}
                aria-pressed={on}
                className={cx('flex w-full items-center gap-3 rounded-2xl border p-3 text-left', on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary-soft)]' : 'border-[var(--pa-border)] bg-[var(--pa-surface)]')}
              >
                <Avatar name={p.patient.fullName} size={44} ring={p.color} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold">{p.kind === 'self' ? `${p.patient.fullName} (you)` : p.patient.fullName}</span>
                  <span className="block text-[13px] text-[var(--pa-text-2)]">
                    {p.relationship}
                    {p.kind !== 'self' && ` · ${p.patient.age} yrs`}
                  </span>
                </span>
                {on && <CircleCheck className="h-6 w-6 text-[var(--pa-primary)]" aria-hidden="true" />}
              </button>
            </li>
          );
        })}
      </ul>
      <Button
        variant="soft"
        full
        icon={Plus}
        className="mt-4"
        onClick={() => {
          onClose();
          router.push('family-add');
        }}
      >
        Add a family member
      </Button>
    </Sheet>
  );
}

/** Coloured bar that says whose data is on screen when it isn't yours. */
export function ActiveProfileBanner() {
  const { active } = usePatientApp();
  if (active.kind === 'self') return null;
  return (
    <div className="mb-3 flex items-center gap-2 rounded-2xl px-3 py-2 text-[13px] font-semibold" style={{ background: `${active.color}1f`, color: 'var(--pa-text)' }}>
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: active.color }} aria-hidden="true" />
      Showing {active.patient.fullName}’s health ({active.relationship.toLowerCase()})
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Overlays                                                            */
/* ------------------------------------------------------------------ */

export function Sheet({ open, onClose, title, children, footer, tall }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode; footer?: React.ReactNode; tall?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-50 flex flex-col justify-end">
      <button type="button" aria-label="Close" className="pa-anim-fade absolute inset-0 bg-[#06201c]/45" onClick={onClose} tabIndex={-1} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cx('pa-anim-sheet relative flex flex-col rounded-t-[28px] bg-[var(--pa-surface)] shadow-[var(--pa-shadow-lg)] outline-none', tall ? 'max-h-[88%] min-h-[60%]' : 'max-h-[85%]')}
      >
        <div className="flex justify-center pt-2.5" aria-hidden="true">
          <span className="h-1.5 w-10 rounded-full bg-[var(--pa-border-strong)]" />
        </div>
        {title && (
          <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-3">
            <h2 className="text-[19px] font-bold leading-snug">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--pa-surface-2)] text-[var(--pa-text-2)]">
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
        <div className="pa-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>
        {footer && <div className="border-t border-[var(--pa-border)] px-5 pb-8 pt-3">{footer}</div>}
        {!footer && <div className="h-6" />}
      </div>
    </div>
  );
}

/** Centered alert dialog for short confirmations. */
export function Dialog({ open, title, body, icon: Icon, tone = 'primary', actions, onClose }: { open: boolean; title: string; body?: React.ReactNode; icon?: LucideIcon; tone?: Tint; actions: React.ReactNode; onClose?: () => void }) {
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center px-8">
      <button type="button" aria-label="Close" tabIndex={-1} className="pa-anim-fade absolute inset-0 bg-[#06201c]/50" onClick={onClose} />
      <div role="alertdialog" aria-modal="true" aria-label={title} className="pa-anim-pop relative w-full rounded-[26px] bg-[var(--pa-surface)] p-5 text-center shadow-[var(--pa-shadow-lg)]">
        {Icon && <IconTile icon={Icon} tint={tone} size={52} className="mx-auto mb-3 rounded-full" />}
        <h2 className="text-[18px] font-bold">{title}</h2>
        {body && <div className="mt-1.5 text-[15px] leading-relaxed text-[var(--pa-text-2)]">{body}</div>}
        <div className="mt-5 flex flex-col gap-2">{actions}</div>
      </div>
    </div>
  );
}

/** Toasts / snackbars from the router (prototype only). */
export function ToastHost({ bottom = 110 }: { bottom?: number }) {
  const { toasts, dismissToast } = useRouter();
  if (!toasts.length) return null;
  return (
    <div className="pointer-events-none absolute inset-x-4 z-[60] flex flex-col items-stretch gap-2" style={{ bottom }} aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="pa-anim-pop pointer-events-auto flex items-center gap-3 rounded-2xl bg-[#13302d] px-4 py-3 text-[14px] text-white shadow-[var(--pa-shadow-lg)]">
          {t.tone === 'success' ? <CircleCheck className="h-5 w-5 shrink-0 text-[#7fe0c3]" /> : t.tone === 'danger' ? <CircleAlert className="h-5 w-5 shrink-0 text-[#ff9bb0]" /> : t.tone === 'warn' ? <CircleAlert className="h-5 w-5 shrink-0 text-[#f3c969]" /> : <Info className="h-5 w-5 shrink-0 text-[#9ccaf3]" />}
          <span className="min-w-0 flex-1 leading-snug">{t.message}</span>
          {t.action && (
            <button
              type="button"
              className="shrink-0 rounded-lg px-2 py-1 font-bold text-[#7fe0c3]"
              onClick={() => {
                t.action?.onPress();
                dismissToast(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Feedback                                                            */
/* ------------------------------------------------------------------ */

export function Banner({ tone = 'primary', icon: Icon = Info, title, children, action, className }: { tone?: Tint; icon?: LucideIcon; title?: string; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div role={tone === 'danger' || tone === 'warn' ? 'alert' : 'status'} className={cx('flex items-start gap-3 rounded-2xl p-3.5', TINT[tone].bg, className)}>
      <Icon className={cx('mt-0.5 h-5 w-5 shrink-0', TINT[tone].fg)} aria-hidden="true" />
      <div className="min-w-0 flex-1 text-[14px] leading-snug text-[var(--pa-text)]">
        {title && <p className="font-bold">{title}</p>}
        {children && <div className={cx(title && 'mt-0.5', 'text-[var(--pa-text-2)]')}>{children}</div>}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, tint = 'primary', title, body, action, className }: { icon: LucideIcon; tint?: Tint; title: string; body?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-col items-center px-4 py-10 text-center', className)}>
      <div className="relative mb-5">
        <span className={cx('absolute -inset-4 rounded-full opacity-60', TINT[tint].bg)} aria-hidden="true" />
        <IconTile icon={Icon} tint={tint} size={72} className="relative rounded-[26px]" />
      </div>
      <h2 className="text-[19px] font-bold">{title}</h2>
      {body && <p className="mt-1.5 max-w-[280px] text-[15px] leading-relaxed text-[var(--pa-text-2)]">{body}</p>}
      {action && <div className="mt-5 w-full max-w-[280px]">{action}</div>}
    </div>
  );
}

export function Skeleton({ className, rounded = 'rounded-xl' }: { className?: string; rounded?: string }) {
  return <div className={cx('pa-skeleton', rounded, className)} aria-hidden="true" />;
}

/** Card-shaped skeleton list for loading states. */
export function SkeletonList({ rows = 4, hero }: { rows?: number; hero?: boolean }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      {hero && <Skeleton className="h-44 w-full" rounded="rounded-[24px]" />}
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-[22px] border border-[var(--pa-border)] bg-[var(--pa-surface)] p-4">
          <Skeleton className="h-11 w-11" rounded="rounded-2xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Progress for multi-step flows: "Step 2 of 4". */
export function Stepper({ step, total, label }: { step: number; total: number; label?: string }) {
  return (
    <div className="mb-4" aria-label={`Step ${step} of ${total}${label ? `: ${label}` : ''}`} role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step}>
      <div className="flex gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={cx('h-1.5 flex-1 rounded-full', i < step ? 'bg-[var(--pa-primary)]' : 'bg-[var(--pa-border)]')} />
        ))}
      </div>
      <p className="mt-2 text-[13px] font-semibold text-[var(--pa-text-3)]">
        Step {step} of {total}
        {label && <span className="text-[var(--pa-text-2)]"> · {label}</span>}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Form controls                                                       */
/* ------------------------------------------------------------------ */

export function Field({ label, hint, error, children, htmlFor, optional, className }: { label: string; hint?: string; error?: string; children: React.ReactNode; htmlFor?: string; optional?: boolean; className?: string }) {
  return (
    <div className={cx('mb-4', className)}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[14px] font-semibold text-[var(--pa-text)]">
        {label}
        {optional && <span className="font-normal text-[var(--pa-text-3)]"> (optional)</span>}
      </label>
      {children}
      {error ? (
        <p className="mt-1.5 flex items-center gap-1 text-[13px] font-semibold text-[var(--pa-danger)]" role="alert">
          <CircleAlert className="h-4 w-4" aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-[13px] text-[var(--pa-text-3)]">{hint}</p>
      )}
    </div>
  );
}

const inputClass = 'h-[52px] w-full rounded-2xl border border-[var(--pa-border-strong)] bg-[var(--pa-surface)] px-4 text-[16px] text-[var(--pa-text)] outline-none transition placeholder:text-[var(--pa-text-3)] focus:border-[var(--pa-primary)] focus:ring-4 focus:ring-[var(--pa-primary)]/15 aria-[invalid=true]:border-[var(--pa-danger)]';

export const TextInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function TextInput({ className, ...rest }, ref) {
  return <input ref={ref} {...rest} className={cx(inputClass, className)} />;
});

export function TextArea({ className, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={cx(inputClass, 'h-auto min-h-[104px] resize-none py-3 leading-relaxed', className)} />;
}

export function Select({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={cx(inputClass, 'pr-10', className)}>
      {children}
    </select>
  );
}

export function SearchBar({ value, onChange, placeholder = 'Search', autoFocus, className }: { value: string; onChange: (v: string) => void; placeholder?: string; autoFocus?: boolean; className?: string }) {
  return (
    <div className={cx('relative', className)}>
      <svg className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--pa-text-3)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        type="search"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cx(inputClass, 'h-12 rounded-full bg-[var(--pa-surface)] pl-12')}
      />
    </div>
  );
}

export function Toggle({ checked, onChange, label, description, disabled, icon, tint }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: React.ReactNode; disabled?: boolean; icon?: LucideIcon; tint?: Tint }) {
  return (
    <label className={cx('flex min-h-[60px] cursor-pointer items-center gap-3 px-4 py-3', disabled && 'cursor-not-allowed opacity-60')}>
      {icon && <IconTile icon={icon} tint={tint ?? 'neutral'} size={40} />}
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold leading-snug">{label}</span>
        {description && <span className="mt-0.5 block text-[13px] leading-snug text-[var(--pa-text-2)]">{description}</span>}
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className={cx('relative h-[31px] w-[51px] shrink-0 rounded-full transition peer-focus-visible:ring-4 peer-focus-visible:ring-[var(--pa-primary)]/30', checked ? 'bg-[var(--pa-primary)]' : 'bg-[var(--pa-border-strong)]')} aria-hidden="true">
        <span className={cx('absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-[2px]')} />
      </span>
    </label>
  );
}

export function Checkbox({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: React.ReactNode; description?: React.ReactNode }) {
  return (
    <label className="flex min-h-[52px] cursor-pointer items-start gap-3 py-2">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className={cx('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition peer-focus-visible:ring-4 peer-focus-visible:ring-[var(--pa-primary)]/30', checked ? 'border-[var(--pa-primary)] bg-[var(--pa-primary)] text-[var(--pa-on-primary)]' : 'border-[var(--pa-border-strong)] bg-[var(--pa-surface)]')} aria-hidden="true">
        {checked && <Check className="h-4 w-4" strokeWidth={3} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold leading-snug">{label}</span>
        {description && <span className="mt-0.5 block text-[13px] leading-snug text-[var(--pa-text-2)]">{description}</span>}
      </span>
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; badge?: number }[]; label: string; className?: string }) {
  return (
    <div role="tablist" aria-label={label} className={cx('flex rounded-2xl bg-[var(--pa-surface-2)] p-1', className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={cx('flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl text-[14px] font-semibold transition', on ? 'bg-[var(--pa-surface)] text-[var(--pa-text)] shadow-[var(--pa-shadow)]' : 'text-[var(--pa-text-2)]')}
          >
            {o.label}
            {o.badge ? <span className="rounded-full bg-[var(--pa-primary)] px-1.5 text-[11px] font-bold text-[var(--pa-on-primary)]">{o.badge}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Radio-style selectable card list. */
export function ChoiceList<T extends string>({ value, onChange, options, label }: { value: T | null; onChange: (v: T) => void; options: { value: T; title: string; description?: string; icon?: LucideIcon; tint?: Tint }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="space-y-2.5">
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cx('flex min-h-[64px] w-full items-center gap-3 rounded-2xl border-2 p-3.5 text-left transition', on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary-soft)]' : 'border-[var(--pa-border)] bg-[var(--pa-surface)]')}
          >
            {o.icon && <IconTile icon={o.icon} tint={o.tint ?? 'primary'} size={40} />}
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-semibold">{o.title}</span>
              {o.description && <span className="mt-0.5 block text-[13px] leading-snug text-[var(--pa-text-2)]">{o.description}</span>}
            </span>
            <span className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-[var(--pa-primary)] bg-[var(--pa-primary)]' : 'border-[var(--pa-border-strong)]')} aria-hidden="true">
              {on && <span className="h-2.5 w-2.5 rounded-full bg-[var(--pa-on-primary)]" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Six-box OTP input. */
export function OtpInput({ value, onChange, length = 6, invalid }: { value: string; onChange: (v: string) => void; length?: number; invalid?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="relative" onClick={() => ref.current?.focus()}>
      <input
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, length))}
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-label="One-time code"
        aria-invalid={invalid}
        className="absolute inset-0 opacity-0"
      />
      <div className="flex justify-between gap-2" aria-hidden="true">
        {Array.from({ length }, (_, i) => (
          <span
            key={i}
            className={cx(
              'flex h-14 flex-1 items-center justify-center rounded-2xl border-2 bg-[var(--pa-surface)] text-[24px] font-bold tabular-nums',
              invalid ? 'border-[var(--pa-danger)]' : i === value.length ? 'border-[var(--pa-primary)]' : 'border-[var(--pa-border-strong)]'
            )}
          >
            {value[i] ?? ''}
          </span>
        ))}
      </div>
    </div>
  );
}

/** "+91" country code + 10-digit number with auto spacing. */
export function PhoneInput({ value, onChange, invalid, id }: { value: string; onChange: (v: string) => void; invalid?: boolean; id?: string }) {
  const digits = value.replace(/\D/g, '').slice(0, 10);
  const formatted = digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits;
  return (
    <div className={cx('flex h-[56px] items-center rounded-2xl border bg-[var(--pa-surface)] focus-within:border-[var(--pa-primary)] focus-within:ring-4 focus-within:ring-[var(--pa-primary)]/15', invalid ? 'border-[var(--pa-danger)]' : 'border-[var(--pa-border-strong)]')}>
      <span className="flex h-full items-center gap-1.5 border-r border-[var(--pa-border)] px-4 text-[17px] font-semibold">
        <span aria-hidden="true">🇮🇳</span> +91
      </span>
      <input
        id={id}
        value={formatted}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 10))}
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="98765 43210"
        aria-invalid={invalid}
        className="h-full min-w-0 flex-1 bg-transparent px-4 text-[18px] font-semibold tracking-wide outline-none placeholder:font-normal placeholder:text-[var(--pa-text-3)]"
      />
    </div>
  );
}

/** Big centred success / illustration header for result screens. */
export function Hero({ icon: Icon, tint = 'success', title, body, className }: { icon: LucideIcon; tint?: Tint; title: string; body?: React.ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-col items-center pt-6 text-center', className)}>
      <span className={cx('pa-anim-pop flex h-24 w-24 items-center justify-center rounded-full', TINT[tint].bg)}>
        <Icon className={cx('h-12 w-12', TINT[tint].fg)} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <h1 className="mt-5 text-[26px] font-bold leading-tight tracking-tight">{title}</h1>
      {body && <div className="mt-2 max-w-[300px] text-[15px] leading-relaxed text-[var(--pa-text-2)]">{body}</div>}
    </div>
  );
}

/** Lock-screen style push notification preview (for gallery screens). */
export function PushPreview({ title, body, app = 'CareDesk', time = 'now', actions }: { title: string; body: string; app?: string; time?: string; actions?: string[] }) {
  return (
    <div className="rounded-[22px] bg-white/80 p-3.5 text-[#102523] shadow-lg backdrop-blur-xl">
      <div className="flex items-center gap-2 text-[12px] font-semibold text-[#4a5f5c]">
        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#0d7f71] text-white">
          <Plus className="h-3.5 w-3.5" strokeWidth={3} />
        </span>
        {app.toUpperCase()}
        <span className="ml-auto font-normal">{time}</span>
      </div>
      <p className="mt-1.5 text-[15px] font-bold">{title}</p>
      <p className="text-[14px] leading-snug text-[#2c403d]">{body}</p>
      {actions && (
        <div className="mt-2.5 flex gap-2">
          {actions.map((a) => (
            <span key={a} className="flex-1 rounded-xl bg-white/90 py-2 text-center text-[13px] font-semibold text-[#0d7f71]">
              {a}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
