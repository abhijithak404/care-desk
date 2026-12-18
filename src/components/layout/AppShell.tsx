'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useBilling } from '@/context/BillingContext';
import { useTeam } from '@/context/TeamContext';
import { INVOICE_STATUS_META } from '@/lib/billing';
import {
  Activity,
  BarChart3,
  Receipt,
  Bell,
  Calendar,
  ChevronDown,
  ChevronRight,
  Clock,
  Command,
  FileText,
  HelpCircle,
  Keyboard,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  MessageSquare,
  MessagesSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Smartphone,
  Sparkles,
  Stethoscope,
  Sun,
  UserPlus,
  Users,
} from 'lucide-react';
import { Avatar } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { ToastViewport } from '@/components/ui/ToastViewport';
import { UserRole } from '@/types/clinic';

export interface AppShellActions {
  onNewAppointment: () => void;
  onNewWalkIn: () => void;
  onRegisterPatient: () => void;
  onOpenWaitingRoom: () => void;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  roles: UserRole[];
  /** Permission check on top of the role list, so role edits take effect. */
  allowed?: boolean;
  section: 'menu' | 'clinical' | 'general' | 'apps';
}

export function AppShell({
  children,
  actions,
}: {
  children: React.ReactNode;
  actions: AppShellActions;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    theme,
    toggleTheme,
    logout,
    loginAsDemoRole,
    notifications,
    messages,
    queue,
    patients,
    todayAppointments: appointments,
    markNotificationRead,
    markAllNotificationsRead,
    simulateMobileArrival,
    simulateMobileBooking,
    resetDemoData,
    permissions,
    settings,
  } = useClinic();
  const canCreate = permissions.canCreateAppointments;
  const { rows: invoiceRows, money } = useBilling();
  const { unreadTotal: teamUnread } = useTeam();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const quickAddRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadNotifications = notifications.filter((n) => !n.read).length;
  const unreadMessages = messages.filter((m) => m.unread).length;
  const waitingCount = queue.filter((q) => q.state === 'waiting').length;

  const role: UserRole = user?.role ?? 'receptionist';
  const pendingG = useRef(0);

  const navItems: NavItem[] = useMemo(
    () => [
      {
        label: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        roles: ['admin', 'receptionist', 'doctor', 'nurse'],
        section: 'menu',
      },
      {
        label: 'Calendar',
        href: '/calendar',
        icon: Calendar,
        roles: ['admin', 'receptionist', 'doctor', 'nurse'],
        section: 'menu',
      },
      {
        label: 'Appointments',
        href: '/appointments',
        icon: Clock,
        roles: ['admin', 'receptionist', 'doctor', 'nurse'],
        section: 'menu',
      },
      {
        label: 'Live Queue',
        href: '/queue',
        icon: ListOrdered,
        badge: waitingCount > 0 ? waitingCount : undefined,
        roles: ['admin', 'receptionist', 'doctor', 'nurse'],
        section: 'menu',
      },
      {
        label: 'Patients',
        href: '/patients',
        icon: Users,
        roles: ['admin', 'receptionist', 'doctor', 'nurse'],
        section: 'clinical',
      },
      {
        label: 'Messages',
        href: '/messages',
        icon: MessageSquare,
        badge: unreadMessages > 0 ? unreadMessages : undefined,
        roles: ['admin', 'receptionist', 'doctor', 'nurse'],
        allowed: permissions.canReplyMessages,
        section: 'clinical',
      },
      {
        label: 'Team chat',
        href: '/team',
        icon: MessagesSquare,
        badge: teamUnread > 0 ? teamUnread : undefined,
        roles: ['admin', 'receptionist', 'doctor', 'nurse'],
        section: 'clinical',
      },
      {
        label: 'Reports',
        href: '/reports',
        icon: FileText,
        roles: ['admin', 'receptionist', 'doctor', 'nurse'],
        section: 'clinical',
      },
      {
        label: 'Doctors',
        href: '/doctors',
        icon: Stethoscope,
        roles: ['admin', 'receptionist', 'doctor', 'nurse'],
        section: 'clinical',
      },
      {
        label: 'Billing',
        href: '/billing',
        icon: Receipt,
        roles: ['admin', 'receptionist', 'doctor', 'nurse'],
        allowed: permissions.canBill,
        section: 'general',
      },
      {
        label: 'Analytics',
        href: '/analytics',
        icon: BarChart3,
        roles: ['admin', 'receptionist', 'doctor', 'nurse'],
        allowed: permissions.analyticsScope !== 'none',
        section: 'general',
      },
      {
        label: 'Settings',
        href: '/settings',
        icon: Settings,
        roles: ['admin', 'receptionist', 'doctor', 'nurse'],
        section: 'general',
      },
      {
        label: 'Patient app',
        href: '/mobile-apps/patient',
        icon: Smartphone,
        roles: ['admin', 'receptionist', 'doctor', 'nurse'],
        section: 'apps',
      },
    ],
    [permissions.analyticsScope, permissions.canBill, permissions.canReplyMessages, teamUnread, unreadMessages, waitingCount]
  );

  const visibleNav = navItems.filter((item) => item.roles.includes(role) && item.allowed !== false);

  // Close popovers on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (quickAddRef.current && !quickAddRef.current.contains(e.target as Node)) {
        setQuickAddOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Global keyboard shortcuts per Spec Section 12
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }

      if (isInput) return;

      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (Date.now() - pendingG.current < 1200) {
        const routes: Record<string, string> = {
          d: '/dashboard',
          c: '/calendar',
          a: '/appointments',
          q: '/queue',
          p: '/patients',
          m: '/messages',
          r: '/reports',
          s: '/settings',
          b: '/billing',
          h: '/team',
        };
        pendingG.current = 0;
        if (routes[key]) {
          e.preventDefault();
          router.push(routes[key]);
          return;
        }
      }
      if (key === 'g') {
        pendingG.current = Date.now();
        return;
      }
      if (key === 't') {
        window.dispatchEvent(new CustomEvent('caredesk:today'));
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        setCommandOpen(true);
      } else if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen(true);
      } else if (e.key.toLowerCase() === 'n' && canCreate) {
        e.preventDefault();
        actions.onNewAppointment();
      } else if (e.key.toLowerCase() === 'w' && canCreate) {
        e.preventDefault();
        actions.onNewWalkIn();
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setCommandOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [actions, canCreate, router]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return patients.filter((p) => p.isActive).slice(0, 4);
    return patients
      .filter(
        (p) =>
          p.fullName.toLowerCase().includes(q) ||
          p.patientCode.toLowerCase().includes(q) ||
          p.phone.includes(q)
      )
      .slice(0, 5);
  }, [patients, searchQuery]);

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return appointments.slice(0, 3);
    return appointments
      .filter(
        (a) =>
          a.patientName.toLowerCase().includes(q) ||
          a.doctorName.toLowerCase().includes(q) ||
          a.tokenNo.toLowerCase().includes(q)
      )
      .slice(0, 4);
  }, [appointments, searchQuery]);

  // Invoice number lookup (front desk + admin): prefix match, e.g. "INV-0004".
  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toUpperCase();
    if (!permissions.canBill || q.length < 3) return [];
    return invoiceRows.filter((r) => r.invoice.number.toUpperCase().startsWith(q)).slice(0, 4);
  }, [invoiceRows, permissions.canBill, searchQuery]);

  const renderSection = (sectionKey: NavItem['section'], heading: string) => {
    const items = visibleNav.filter((i) => i.section === sectionKey);
    if (items.length === 0) return null;

    return (
      <div className="mb-4">
        {!sidebarCollapsed && (
          <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
            {heading}
          </p>
        )}
        <ul className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  title={sidebarCollapsed ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={`group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? 'bg-[var(--brand-deep)] text-white shadow-sm'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]'
                  } ${sidebarCollapsed ? 'justify-center px-2' : ''}`}
                >
                  {active && !sidebarCollapsed && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-[var(--brand-primary)]"
                    />
                  )}
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      active
                        ? 'text-teal-300'
                        : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
                    }`}
                  />
                  {!sidebarCollapsed && <span className="flex-1 truncate">{item.label}</span>}
                  {!sidebarCollapsed && item.badge !== undefined && (
                    <span
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums ${
                        active
                          ? 'bg-teal-400/20 text-teal-200'
                          : 'bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex">
      <a
        href="#main-content"
        className="visually-hidden fixed left-4 top-4 z-50 rounded-xl bg-[var(--brand-deep)] px-4 py-2 text-sm font-semibold text-white shadow-lg"
      >
        Skip to main content
      </a>

      {/* Left Fixed Sidebar */}
      <aside
        aria-label="Primary sidebar"
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] transition-all duration-200 lg:flex ${
          sidebarCollapsed ? 'w-[76px]' : 'w-[244px]'
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between px-4">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 rounded-xl focus-visible:outline-offset-4"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0f9d8a] to-[#1b3b4b] text-white shadow-sm">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </span>
            {!sidebarCollapsed && (
              <div className="leading-tight">
                <span className="block text-[15px] font-bold tracking-tight text-[var(--text-primary)]">
                  CareDesk
                </span>
                <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                  {settings.name}
                </span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-muted)] transition hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Navigation Sections */}
        <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-3">
          {renderSection('menu', 'Menu')}
          {renderSection('clinical', 'Clinical')}
          {renderSection('general', 'General')}
          {renderSection('apps', 'Mobile apps')}
        </nav>

        {/* Bottom Companion App / Profile Card (inspired by Images 2 & 3) */}
        <div className="p-3">
          {!sidebarCollapsed ? (
            <div className="rounded-2xl bg-gradient-to-br from-[#1b3b4b] via-[#173240] to-[#0f222d] p-4 text-white shadow-md">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-teal-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Patient App Sync
                </span>
                <Smartphone className="h-4 w-4 text-teal-300" aria-hidden="true" />
              </div>
              <p className="mt-2.5 text-sm font-semibold">Live Mobile Bridge</p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
                Simulate patient check-ins or bookings to preview real-time flow.
              </p>
              <div className="mt-3 flex gap-1.5">
                <button
                  type="button"
                  onClick={simulateMobileArrival}
                  className="flex-1 rounded-xl bg-teal-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-teal-400"
                >
                  Check-in
                </button>
                <button
                  type="button"
                  onClick={simulateMobileBooking}
                  className="flex-1 rounded-xl bg-white/12 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  Book App
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={simulateMobileArrival}
              title="Simulate mobile patient check-in"
              aria-label="Simulate mobile patient check-in"
              className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--brand-deep)] text-teal-300 shadow"
            >
              <Smartphone className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar (64px) */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 px-4 backdrop-blur-md lg:px-7">
          {/* Left: Mobile Brand + Global Search Trigger */}
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link href="/dashboard" className="flex shrink-0 items-center gap-2 lg:hidden">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--brand-deep)] text-white">
                <Activity className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="hidden text-sm font-bold sm:inline">CareDesk</span>
            </Link>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Search patients, tokens, doctors"
              className="flex h-10 w-10 shrink-0 items-center justify-center gap-3 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-left sm:w-full sm:min-w-0 sm:max-w-md sm:shrink sm:justify-between sm:px-4 text-sm text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-secondary)]"
            >
              <span className="flex items-center gap-2.5 truncate">
                <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                <span className="hidden truncate sm:inline">Search patients, tokens, doctors...</span>
              </span>
              <kbd className="hidden items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--text-secondary)] sm:inline-flex">
                <Command className="h-3 w-3" aria-hidden="true" />K
              </kbd>
            </button>

            {/* Live Connection Status Pill */}
            <div className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 xl:inline-flex dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Live Sync</span>
            </div>
          </div>

          {/* Right: Quick Add, Shortcuts, Theme, Notifications, User Profile */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Quick Add (+) Menu */}
            <div className={canCreate ? 'relative' : 'hidden'} ref={quickAddRef}>
              <button
                type="button"
                onClick={() => setQuickAddOpen((v) => !v)}
                aria-expanded={quickAddOpen}
                aria-haspopup="menu"
                aria-label="Quick add menu"
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--brand-primary-hover)]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Quick Add</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
              </button>
              {quickAddOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 shadow-xl"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setQuickAddOpen(false);
                      actions.onNewAppointment();
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-muted)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Calendar className="h-4 w-4 text-[var(--brand-primary)]" />
                      <span>New Appointment</span>
                    </span>
                    <kbd className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                      N
                    </kbd>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setQuickAddOpen(false);
                      actions.onNewWalkIn();
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-muted)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Sparkles className="h-4 w-4 text-amber-500" />
                      <span>Walk-in / Phone Booking</span>
                    </span>
                    <kbd className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                      W
                    </kbd>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setQuickAddOpen(false);
                      actions.onRegisterPatient();
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-muted)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <UserPlus className="h-4 w-4 text-sky-500" />
                      <span>Register Patient</span>
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Keyboard Shortcuts Button */}
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
              className="hidden h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] sm:inline-flex"
            >
              <Keyboard className="h-4 w-4" aria-hidden="true" />
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {/* Notifications Bell */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-expanded={notifOpen}
                aria-label={`Notifications (${unreadNotifications} unread)`}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadNotifications > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white tabular-nums">
                    {unreadNotifications}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-xl sm:w-96">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <span className="text-sm font-semibold">Staff Notifications</span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-xs font-medium text-[var(--brand-primary)] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 space-y-1.5 overflow-y-auto">
                    {notifications.length === 0 && (
                      <p className="px-2 py-6 text-center text-xs text-[var(--text-muted)]">You’re all caught up.</p>
                    )}
                    {notifications.slice(0, 30).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          if (n.link) {
                            setNotifOpen(false);
                            router.push(n.link);
                          }
                        }}
                        className={`w-full rounded-xl p-2.5 text-left transition ${
                          n.read
                            ? 'opacity-70 hover:bg-[var(--bg-muted)]'
                            : 'bg-[var(--brand-soft)]/50 hover:bg-[var(--brand-soft)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--text-primary)]">
                            {n.title}
                          </span>
                          <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                            {n.timestamp}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{n.body}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* User & Role Switcher Menu */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-expanded={profileMenuOpen}
                className="flex items-center gap-2.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1 pl-1.5 pr-3 transition hover:bg-[var(--bg-muted)]"
              >
                <Avatar name={user?.fullName ?? 'Staff'} src={user?.avatarUrl} size={32} />
                <div className="hidden text-left md:block">
                  <span className="block text-xs font-semibold leading-tight text-[var(--text-primary)]">
                    {user?.fullName ?? 'Claire Bennett'}
                  </span>
                  <span className="block text-[11px] capitalize leading-tight text-[var(--text-muted)]">
                    {role} view
                  </span>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 shadow-xl">
                  <div className="border-b border-[var(--border-subtle)] px-3 py-2">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      {user?.fullName ?? 'Claire Bennett'}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">{user?.email}</p>
                  </div>

                  <div className="border-b border-[var(--border-subtle)] py-1.5">
                    <Link
                      href={user?.doctorId ? `/doctors/${user.doctorId}` : '/settings?tab=profile'}
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-muted)]"
                    >
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>My profile</span>
                    </Link>
                    <Link
                      href="/settings?tab=preferences"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-muted)]"
                    >
                      <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Preferences</span>
                    </Link>
                  </div>
                  <div className="py-1.5">
                    <p className="px-3 py-1 text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                      Switch Demo Role
                    </p>
                    {(['receptionist', 'admin', 'doctor', 'nurse'] as UserRole[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          loginAsDemoRole(r);
                          setProfileMenuOpen(false);
                          router.push(r === 'receptionist' ? '/calendar' : r === 'nurse' ? '/queue' : '/dashboard');
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium capitalize transition ${
                          role === r
                            ? 'bg-[var(--brand-soft)] font-semibold text-[var(--brand-primary)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
                        }`}
                      >
                        <span>{r}</span>
                        {role === r && <span className="h-2 w-2 rounded-full bg-[var(--brand-primary)]" />}
                      </button>
                    ))}
                  </div>

                  <div className="border-t border-[var(--border-subtle)] pt-1.5 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        resetDemoData();
                        setProfileMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-muted)]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset Demo Clinic Data</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        logout();
                        router.push('/login');
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Bottom-Compact Nav Bar */}
        <nav
          aria-label="Mobile navigation"
          className="flex items-center gap-1 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 lg:hidden"
        >
          {visibleNav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium ${
                  active
                    ? 'bg-[var(--brand-deep)] text-white'
                    : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1440px] flex-1 p-4 md:p-6 lg:p-7">
          {children}
        </main>
      </div>

      {/* Command Palette (<dialog>) */}
      <NativeDialog
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        titleId="command-palette-title"
        title="Quick Jump & Search"
        subtitle="Find patients, appointments, or trigger a clinical action"
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Type patient name, phone, token (e.g. CD-106), or doctor..."
              className="h-11 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div className={canCreate ? '' : 'hidden'}>
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Quick Actions
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setCommandOpen(false);
                  actions.onNewAppointment();
                }}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-left text-xs font-semibold hover:border-[var(--brand-primary)]"
              >
                <span>+ New Appointment</span>
                <kbd className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px]">N</kbd>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCommandOpen(false);
                  actions.onNewWalkIn();
                }}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-left text-xs font-semibold hover:border-[var(--brand-primary)]"
              >
                <span>+ New Walk-in</span>
                <kbd className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px]">W</kbd>
              </button>
            </div>
          </div>

          {filteredInvoices.length > 0 && (
            <div>
              <p className="mb-2 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                Invoices ({filteredInvoices.length})
              </p>
              <ul className="space-y-1.5">
                {filteredInvoices.map((r) => {
                  const meta = INVOICE_STATUS_META[r.status];
                  return (
                    <li key={r.invoice.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setCommandOpen(false);
                          router.push(`/billing/${r.invoice.id}`);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition hover:bg-[var(--bg-muted)]"
                      >
                        <span className="min-w-0 truncate">
                          <span className="font-mono font-semibold text-[var(--text-primary)]">{r.invoice.number}</span>
                          <span className="ml-2 text-xs text-[var(--text-muted)]">
                            {r.invoice.patientName} · {money(r.totals.total)}
                          </span>
                        </span>
                        <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${meta.className}`}>
                          {meta.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div>
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Patients ({filteredPatients.length})
            </p>
            <ul className="space-y-1.5">
              {filteredPatients.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setCommandOpen(false);
                      router.push(`/patients/${p.id}`);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition hover:bg-[var(--bg-muted)]"
                  >
                    <div>
                      <span className="font-semibold text-[var(--text-primary)]">{p.fullName}</span>
                      <span className="ml-2 text-xs text-[var(--text-muted)]">
                        {p.patientCode} · {p.phone}
                      </span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Today&apos;s Appointments ({filteredAppointments.length})
            </p>
            <ul className="space-y-1.5">
              {filteredAppointments.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-mono font-semibold text-[var(--brand-primary)]">
                      {a.tokenNo}
                    </span>{' '}
                    <span className="font-semibold text-[var(--text-primary)]">{a.patientName}</span>
                    <span className="ml-1.5 text-[var(--text-muted)]">
                      with {a.doctorName} · {a.startTime}
                    </span>
                  </div>
                  <span className="capitalize text-[var(--text-secondary)]">
                    {a.status.replace('_', ' ')}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </NativeDialog>

      {/* Keyboard Shortcuts Cheat Sheet (<dialog>) */}
      <NativeDialog
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        titleId="shortcuts-title"
        title="Keyboard Shortcuts"
        subtitle="Designed for speed-first reception and clinical workflows"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-2.5">
          {[
            { key: '⌘ / Ctrl + K', desc: 'Open Command Palette & patient search' },
            { key: '/', desc: 'Focus quick search' },
            { key: 'N', desc: 'Open New Appointment drawer' },
            { key: 'W', desc: 'Open Walk-in / Phone quick booking' },
            { key: 'G then D / C / A / Q', desc: 'Go to Dashboard, Calendar, Appointments, Queue' },
            { key: 'G then P / M / R / S', desc: 'Go to Patients, Messages, Reports, Settings' },
            { key: 'G then B', desc: 'Go to Billing' },
            { key: 'G then H', desc: 'Go to Team chat' },
            { key: 'T', desc: 'Jump calendar to today' },
            { key: '?', desc: 'Open this shortcut cheat sheet' },
            { key: 'Esc', desc: 'Close active drawer or modal' },
          ].map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm"
            >
              <span className="text-[var(--text-secondary)]">{item.desc}</span>
              <kbd className="shrink-0 rounded-lg bg-[var(--bg-muted)] px-2.5 py-1 font-mono text-xs font-semibold whitespace-nowrap text-[var(--text-primary)]">
                {item.key}
              </kbd>
            </div>
          ))}
          <div className="pt-2 text-xs text-[var(--text-muted)] flex items-center gap-1.5">
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Shortcuts pause automatically while typing inside form fields.</span>
          </div>
        </div>
      </NativeDialog>

      <ToastViewport />
    </div>
  );
}
