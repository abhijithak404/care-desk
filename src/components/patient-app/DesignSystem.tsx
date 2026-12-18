'use client';

import React, { useState } from 'react';
import { Bell, CalendarDays, FileText, MessageCircle, Pill as PillIcon, Plus, Stethoscope, TriangleAlert } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/primitives';
import { StaticRouter } from './core/router';
import {
  Avatar,
  Banner,
  Button,
  Card as PaCard,
  Chip,
  ChipRow,
  cx,
  EmptyState,
  IconTile,
  ListGroup,
  ListRow,
  OtpInput,
  Pill,
  SearchBar,
  Segmented,
  Skeleton,
  StatusPill,
  Stepper,
  TextInput,
  Toggle,
} from './core/ui';
import { usePatientApp } from './core/PatientAppContext';

/* ---- contrast ---- */
function lum(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a: string, b: string) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const PALETTE: { group: string; items: { name: string; role: string; light: string; dark: string; on?: [string, string] }[] }[] = [
  {
    group: 'Brand',
    items: [
      { name: 'Teal', role: 'Primary actions, selected states, links', light: '#0d7f71', dark: '#35c2ad', on: ['#ffffff', '#04211d'] },
      { name: 'Teal soft', role: 'Selected chips, soft buttons, active tab', light: '#dff2ee', dark: '#133430', on: ['#0a5d53', '#84e2d3'] },
      { name: 'Deep ocean', role: 'The one hero card: next visit, live queue token', light: '#15394a', dark: '#0f2c38', on: ['#eaf6f4', '#e3f4f1'] },
    ],
  },
  {
    group: 'Neutrals',
    items: [
      { name: 'Canvas', role: 'Screen background', light: '#f3f7f6', dark: '#0a1513', on: ['#102523', '#e8f2f0'] },
      { name: 'Surface', role: 'Cards, sheets, inputs', light: '#ffffff', dark: '#111f1d', on: ['#102523', '#e8f2f0'] },
      { name: 'Ink 2', role: 'Secondary text', light: '#4a5f5c', dark: '#a6bbb7', on: ['#ffffff', '#111f1d'] },
      { name: 'Ink 3', role: 'Hints, timestamps', light: '#6f8481', dark: '#7f9591', on: ['#ffffff', '#111f1d'] },
    ],
  },
  {
    group: 'Pastel tiles (quick actions, categories)',
    items: [
      { name: 'Mint', role: 'Book, appointments', light: '#dcf2ec', dark: '#13332e', on: ['#0b6457', '#8be0d1'] },
      { name: 'Sky', role: 'Reports, records', light: '#e0eefb', dark: '#142a3d', on: ['#1c5a92', '#9ccaf3'] },
      { name: 'Lilac', role: 'Messages, family', light: '#ebe6fa', dark: '#221d3a', on: ['#5641a3', '#c4b6f5'] },
      { name: 'Peach', role: 'Medicines', light: '#fce8da', dark: '#36231a', on: ['#9a4a1b', '#f6bb93'] },
      { name: 'Lemon', role: 'Tips, notices', light: '#f5f0d3', dark: '#2d2a15', on: ['#6d5d0d', '#e8d98a'] },
    ],
  },
  {
    group: 'Feedback (used sparingly)',
    items: [
      { name: 'Success', role: 'Booked, checked in, paid', light: '#daf5e8', dark: '#10301f', on: ['#05704f', '#7fe0b0'] },
      { name: 'Warning', role: 'Running late, late change', light: '#fff4d6', dark: '#33270b', on: ['#8a5a00', '#f3c969'] },
      { name: 'Danger', role: 'Allergy, cancelled by clinic, delete', light: '#ffe5e9', dark: '#3a1620', on: ['#b4123a', '#ff9bb0'] },
    ],
  },
];

function Swatch({ item, dark }: { item: (typeof PALETTE)[number]['items'][number]; dark: boolean }) {
  const bg = dark ? item.dark : item.light;
  const fg = item.on ? (dark ? item.on[1] : item.on[0]) : '#000000';
  const r = ratio(bg, fg);
  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)]">
      <div className="flex h-20 items-end justify-between p-3" style={{ background: bg, color: fg }}>
        <span className="text-sm font-bold">Aa</span>
        <span className="rounded-full bg-black/10 px-2 py-0.5 text-[11px] font-bold tabular-nums">{r.toFixed(1)}:1 {r >= 4.5 ? 'AA' : r >= 3 ? 'AA large' : ''}</span>
      </div>
      <div className="bg-[var(--bg-surface)] p-3">
        <p className="text-sm font-semibold text-[var(--text-primary)]">{item.name}</p>
        <p className="font-mono text-[11px] text-[var(--text-muted)]">{bg.toUpperCase()}</p>
        <p className="mt-1 text-xs leading-snug text-[var(--text-secondary)]">{item.role}</p>
      </div>
    </div>
  );
}

function PaSurface({ theme, children, className }: { theme: 'light' | 'dark'; children: React.ReactNode; className?: string }) {
  return (
    <div className={cx('pa rounded-3xl p-5', theme === 'dark' && 'pa-dark', className)}>
      <StaticRouter name="design">{children}</StaticRouter>
    </div>
  );
}

function ComponentShowcase({ theme }: { theme: 'light' | 'dark' }) {
  const { me } = usePatientApp();
  const [seg, setSeg] = useState<'up' | 'past'>('up');
  const [tog, setTog] = useState(true);
  const [chip, setChip] = useState('Fever');
  const [otp, setOtp] = useState('1234');
  return (
    <PaSurface theme={theme} className="grid gap-6 md:grid-cols-2">
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[var(--pa-text-3)]">Buttons</p>
          <div className="flex flex-wrap gap-2">
            <Button size="md">Primary</Button>
            <Button size="md" variant="soft">Soft</Button>
            <Button size="md" variant="outline">Outline</Button>
            <Button size="md" variant="ghost">Ghost</Button>
            <Button size="md" variant="danger">Cancel visit</Button>
          </div>
          <Button full className="mt-2" icon={Plus}>Book a visit</Button>
        </div>
        <div>
          <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[var(--pa-text-3)]">Inputs</p>
          <SearchBar value="" onChange={() => {}} placeholder="Doctor, specialty or symptom" />
          <TextInput className="mt-2" placeholder="Full name" defaultValue={me.fullName} aria-label="Full name" />
          <div className="mt-2">
            <OtpInput value={otp} onChange={setOtp} />
          </div>
        </div>
        <div>
          <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[var(--pa-text-3)]">Selection</p>
          <Segmented value={seg} onChange={setSeg} label="Visits" options={[{ value: 'up', label: 'Upcoming', badge: 2 }, { value: 'past', label: 'Past' }]} />
          <ChipRow className="mt-3" label="Reason">
            {['Fever', 'Cough', 'Follow-up', 'Skin'].map((c) => (
              <Chip key={c} selected={chip === c} onClick={() => setChip(c)}>
                {c}
              </Chip>
            ))}
          </ChipRow>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {['9:00', '9:20', '9:40', '10:00'].map((t, i) => (
              <button key={t} type="button" className={cx('h-11 rounded-xl border text-[15px] font-semibold', i === 0 ? 'border-[var(--pa-primary)] bg-[var(--pa-primary)] text-[var(--pa-on-primary)]' : 'border-[var(--pa-border-strong)] bg-[var(--pa-surface)]')}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[var(--pa-text-3)]">Progress & loading</p>
          <Stepper step={2} total={4} label="Date and time" />
          <div className="flex gap-3">
            <Skeleton className="h-12 w-12" rounded="rounded-2xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        </div>
      </div>
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[var(--pa-text-3)]">Hero card</p>
          <PaCard tone="ocean" className="p-5">
            <div className="flex items-center gap-3">
              <Avatar name="Dr. Ananya Rao" src="/images/doctor-elena.jpg" size={52} />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] opacity-80">Tomorrow · 10:30 AM</p>
                <p className="text-[18px] font-bold">Dr. Ananya Rao</p>
                <p className="text-[13px] opacity-80">General physician · Room 101</p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button size="md" variant="white">Directions</Button>
              <Button size="md" className="!bg-white/15 !text-white">Reschedule</Button>
            </div>
          </PaCard>
        </div>
        <div>
          <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[var(--pa-text-3)]">Quick-action tiles</p>
          <div className="grid grid-cols-4 gap-2 text-center text-[12px] font-semibold">
            {[
              { i: CalendarDays, t: 'mint' as const, l: 'Book' },
              { i: PillIcon, t: 'peach' as const, l: 'Medicines' },
              { i: FileText, t: 'sky' as const, l: 'Reports' },
              { i: MessageCircle, t: 'lilac' as const, l: 'Message' },
            ].map((x) => (
              <span key={x.l} className="flex flex-col items-center gap-1.5">
                <IconTile icon={x.i} tint={x.t} size={56} className="rounded-full" />
                {x.l}
              </span>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[var(--pa-text-3)]">Status (same as the dashboard)</p>
          <div className="flex flex-wrap gap-1.5">
            {(['confirmed', 'waiting', 'in_consultation', 'completed', 'cancelled', 'no_show'] as const).map((s) => (
              <StatusPill key={s} status={s} />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Pill tone="primary">New</Pill>
            <Pill tone="warn" icon={TriangleAlert}>Running 15 min late</Pill>
            <Pill tone="danger">Allergy: Penicillin</Pill>
          </div>
        </div>
        <div>
          <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[var(--pa-text-3)]">Lists, toggles, banners</p>
          <ListGroup>
            <ListRow icon={Stethoscope} tint="mint" title="Visit summary" subtitle="Dr. Ananya Rao · 12 Dec" onPress={() => {}} badge />
            <Toggle checked={tog} onChange={setTog} icon={Bell} tint="lilac" label="Medicine reminders" description="Push, even in quiet hours" />
          </ListGroup>
          <Banner className="mt-3" tone="warn" title="Dr. Rao is running about 15 minutes late">We’ll let you know when it’s your turn.</Banner>
        </div>
        <EmptyState icon={CalendarDays} title="No upcoming visits" body="When you book, your visit shows here." action={<Button full size="md">Book a visit</Button>} className="py-4" />
      </div>
    </PaSurface>
  );
}

export function DesignSystem({ theme }: { theme: 'light' | 'dark' }) {
  const dark = theme === 'dark';
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Colour"
          description="Teal means “do this”. Deep ocean is reserved for the one card that matters most on a screen. Pastels group things without shouting. Red appears only for safety. Ratios show text on each colour; switch Light / Dark above."
        />
        <div className="space-y-5">
          {PALETTE.map((g) => (
            <div key={g.group}>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">{g.group}</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                {g.items.map((i) => (
                  <Swatch key={i.name} item={i} dark={dark} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Type" description="Plus Jakarta Sans for headings, Inter for body (system fallback). Body never below 15 px; supports system text size up to 200% and in-app Large / Extra large." />
          <PaSurface theme={theme} className="space-y-3">
            {[
              ['Large title', 'text-[30px] font-bold tracking-tight', 'Good morning, Aarav'],
              ['Title', 'text-[22px] font-bold', 'Visit summary'],
              ['Headline', 'text-[17px] font-bold', 'Today’s medicines'],
              ['Body', 'text-[16px]', 'Take one tablet after breakfast.'],
              ['Secondary', 'text-[14px] text-[var(--pa-text-2)]', 'Dr. Ananya Rao · Room 101'],
              ['Caption', 'text-[12px] font-semibold text-[var(--pa-text-3)]', 'Updated 9:41 AM'],
              ['Numeral', 'text-[56px] font-bold leading-none tabular-nums', 'CD-118'],
            ].map(([n, c, t]) => (
              <div key={n} className="flex items-baseline justify-between gap-4 border-b border-[var(--pa-border)] pb-2 last:border-0">
                <span className={c}>{t}</span>
                <span className="shrink-0 text-[11px] text-[var(--pa-text-3)]">{n}</span>
              </div>
            ))}
          </PaSurface>
        </Card>
        <Card>
          <CardHeader title="Layout" description="Built on an 8 pt grid for a 390 × 844 pt phone." />
          <ul className="space-y-2.5 text-sm text-[var(--text-secondary)]">
            {[
              ['Margins', '20 px left and right; content max width 480 px on large phones'],
              ['Touch targets', '48 × 48 minimum (44 for icon buttons), 8 px apart'],
              ['Radius', '22–24 px cards, 16 px inputs and buttons, full pills for chips'],
              ['Tab bar', '5 tabs, 64 px + safe area; floating Book above Home and Visits'],
              ['Primary action', 'Bottom, full width, always in the same place in flows'],
              ['Sheets', 'Filters, reschedule, share, person switcher. Full screens for flows'],
              ['Motion', '200–320 ms ease-out; check pop on success; soft pulse on the live queue; reduce motion swaps to fades'],
              ['States', 'Every screen has loading, empty, error and offline versions'],
            ].map(([a, b]) => (
              <li key={a} className="flex gap-3">
                <span className="w-28 shrink-0 font-semibold text-[var(--text-primary)]">{a}</span>
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader title="Components" description="The real components the screens are built from, in the selected theme. They’re interactive." />
        <ComponentShowcase theme={theme} />
      </Card>

      <Card>
        <CardHeader title="Writing" description="Short, calm sentences. No jargon. Never alarming unless it’s about safety." />
        <div className="grid gap-3 md:grid-cols-2">
          {[
            ['That time was just booked. Here are the next openings.', 'Slot taken'],
            ['Dr. Rao is running 15 minutes behind. We’ll let you know when it’s your turn.', 'Delay'],
            ['You have a new update from your clinic.', 'Lock screen (never shows health details)'],
            ['Messages are not monitored for emergencies. If this is urgent, call 112.', 'Messaging'],
            ['Your slot will be released for other patients.', 'Cancel'],
            ['Follow your doctor’s instructions. If you feel unwell after a medicine, contact your clinic.', 'Medicines'],
          ].map(([q, ctx]) => (
            <figure key={q} className="rounded-2xl border border-[var(--border-subtle)] p-4">
              <blockquote className="text-sm font-semibold text-[var(--text-primary)]">“{q}”</blockquote>
              <figcaption className="mt-1 text-xs text-[var(--text-muted)]">{ctx}</figcaption>
            </figure>
          ))}
        </div>
      </Card>
    </div>
  );
}
