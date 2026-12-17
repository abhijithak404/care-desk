'use client';

import React, { useState } from 'react';
import { Bell, Keyboard, LayoutDashboard, Moon, Sun, Type } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { Card, CardHeader, FieldLabel, Segmented, Toggle } from '@/components/ui/primitives';
import { ClinicNotification, UserPreferences } from '@/types/clinic';
import { SectionIntro } from './shared';

const EVENT_LABELS: Record<ClinicNotification['type'], { label: string; description: string }> = {
  arrival: { label: 'Patient arrivals', description: 'Someone checks in at the desk or in the app.' },
  booking: { label: 'New bookings', description: 'Appointments booked online or by colleagues.' },
  message: { label: 'Patient messages', description: 'New messages in the inbox.' },
  report: { label: 'Reports', description: 'Results uploaded or ready to review.' },
  delay: { label: 'Doctor delays', description: 'A doctor announces they are running late.' },
  cancellation: { label: 'Cancellations', description: 'A patient cancels and a slot reopens.' },
};

const SHORTCUTS = [
  { keys: ['⌘/Ctrl + K'], desc: 'Command palette & patient search' },
  { keys: ['N'], desc: 'New appointment' },
  { keys: ['W'], desc: 'New walk-in' },
  { keys: ['P'], desc: 'Search patients' },
  { keys: ['T'], desc: 'Jump calendar to today' },
  { keys: ['G', 'C'], desc: 'Go to Calendar' },
  { keys: ['G', 'Q'], desc: 'Go to Queue' },
  { keys: ['G', 'P'], desc: 'Go to Patients' },
  { keys: ['G', 'S'], desc: 'Go to Settings' },
  { keys: ['?'], desc: 'Shortcut cheat sheet' },
  { keys: ['Esc'], desc: 'Close drawer or modal' },
];

export function PreferencesSection() {
  const { preferences, updatePreferences, theme, toggleTheme, permissions, user } = useClinic();
  const [status, setStatus] = useState('');

  const update = (patch: Partial<UserPreferences>, message = 'Preference saved') => {
    updatePreferences(patch);
    setStatus(`${message}.`);
  };

  const landingOptions = [
    { value: '/dashboard', label: user?.role === 'doctor' ? 'My Day (dashboard)' : 'Dashboard' },
    { value: '/calendar', label: 'Calendar' },
    { value: '/appointments', label: 'Appointments' },
    { value: '/queue', label: 'Live queue' },
    { value: '/patients', label: 'Patients' },
    ...(user?.role !== 'nurse' ? [{ value: '/messages', label: 'Messages' }] : []),
    { value: '/reports', label: 'Reports' },
    ...(permissions.analyticsScope !== 'none' ? [{ value: '/analytics', label: 'Analytics' }] : []),
  ];

  return (
    <div className="space-y-5">
      <SectionIntro title="Preferences" description="Only affect you, on this device. Changes save as you go." />
      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader icon={Type} title="Appearance & accessibility" />
          <div className="space-y-5">
            <div>
              <p className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Theme</p>
              <Segmented
                label="Theme"
                value={theme}
                onChange={(v) => {
                  if (v !== theme) toggleTheme();
                  setStatus(`${v === 'dark' ? 'Dark' : 'Light'} theme on.`);
                }}
                options={[
                  { value: 'light', label: <span className="inline-flex items-center gap-1.5"><Sun className="h-3.5 w-3.5" aria-hidden="true" />Light</span> },
                  { value: 'dark', label: <span className="inline-flex items-center gap-1.5"><Moon className="h-3.5 w-3.5" aria-hidden="true" />Dark</span> },
                ]}
              />
            </div>
            <div>
              <p className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Text size</p>
              <Segmented
                label="Text size"
                value={preferences.textSize}
                onChange={(v) => update({ textSize: v }, v === 'large' ? 'Large text on' : 'Normal text size')}
                options={[
                  { value: 'normal', label: 'Normal' },
                  { value: 'large', label: <span className="text-[1.1em]">Large</span> },
                ]}
              />
            </div>
            <Toggle
              checked={preferences.highContrast}
              onChange={(v) => update({ highContrast: v }, v ? 'High contrast on' : 'High contrast off')}
              label="High contrast"
              description="Darker secondary text and stronger borders."
            />
          </div>
        </Card>

        <Card>
          <CardHeader icon={LayoutDashboard} title="Workspace" />
          <div className="space-y-5">
            <div>
              <FieldLabel htmlFor="pref-landing">Open after sign-in</FieldLabel>
              <select
                id="pref-landing"
                className="field"
                value={landingOptions.some((o) => o.value === preferences.defaultLanding) ? preferences.defaultLanding : permissions.landingRoute}
                onChange={(e) => update({ defaultLanding: e.target.value }, 'Landing page saved')}
              >
                {landingOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <Toggle
              checked={preferences.soundOnArrival}
              onChange={(v) => update({ soundOnArrival: v })}
              label="Chime when a patient arrives"
              description="Plays a short sound alongside the arrival toast."
            />
          </div>
        </Card>

        <Card>
          <CardHeader icon={Bell} title="Notifications" description="Where you hear about things, and which things." />
          <fieldset>
            <legend className="mb-3 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">Channels</legend>
            <div className="space-y-4">
              <Toggle
                checked={preferences.notifyChannels.inApp}
                onChange={(v) => update({ notifyChannels: { ...preferences.notifyChannels, inApp: v } })}
                label="In-app"
                description="Bell menu and toasts."
              />
              <Toggle
                checked={preferences.notifyChannels.email}
                onChange={(v) => update({ notifyChannels: { ...preferences.notifyChannels, email: v } })}
                label="Email digest"
                description={user ? `Sent to ${user.email}.` : undefined}
              />
              <Toggle
                checked={preferences.notifyChannels.sound}
                onChange={(v) => update({ notifyChannels: { ...preferences.notifyChannels, sound: v } })}
                label="Sounds"
                description="Audible alerts for urgent events."
              />
            </div>
          </fieldset>
          <fieldset className="mt-6 border-t border-[var(--border-subtle)] pt-5">
            <legend className="sr-only">Events</legend>
            <p className="mb-3 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase" aria-hidden="true">
              Events
            </p>
            <div className="space-y-4">
              {(Object.keys(EVENT_LABELS) as ClinicNotification['type'][]).map((k) => (
                <Toggle
                  key={k}
                  checked={preferences.notifyEvents[k] !== false}
                  onChange={(v) => update({ notifyEvents: { ...preferences.notifyEvents, [k]: v } })}
                  label={EVENT_LABELS[k].label}
                  description={EVENT_LABELS[k].description}
                />
              ))}
            </div>
          </fieldset>
        </Card>

        <Card className="self-start">
          <CardHeader icon={Keyboard} title="Keyboard shortcuts" description="Paused while you type in a field. Press ? anywhere to see them." />
          <dl className="divide-y divide-[var(--border-subtle)]">
            {SHORTCUTS.map((s) => (
              <div key={s.desc} className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-sm text-[var(--text-secondary)]">{s.desc}</dt>
                <dd className="flex shrink-0 items-center gap-1">
                  {s.keys.map((k, i) => (
                    <React.Fragment key={k + i}>
                      {i > 0 && <span className="text-[10px] text-[var(--text-muted)]">then</span>}
                      <kbd className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--text-primary)]">{k}</kbd>
                    </React.Fragment>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </div>
  );
}
