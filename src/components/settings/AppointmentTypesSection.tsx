'use client';

import React, { useState } from 'react';
import { CalendarRange, Check, Minus, Pencil, Plus } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { useBilling } from '@/context/BillingContext';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Card, EmptyState, FieldError, Pill, TableWrap, Toggle, cx, tdClass, thClass } from '@/components/ui/primitives';
import { AppointmentTypeConfig } from '@/types/clinic';
import { NumberField, ReadOnlyNotice, SectionIntro, TextField } from './shared';

const SWATCHES = ['#0f9d8a', '#0ea5e9', '#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f59e0b', '#84cc16', '#64748b'];

function YesNo({ value, label }: { value: boolean; label: string }) {
  return value ? (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
      <Check className="h-3.5 w-3.5" aria-hidden="true" />
      Yes<span className="sr-only">, {label}</span>
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      No<span className="sr-only">, {label}</span>
    </span>
  );
}

export function AppointmentTypesSection() {
  const { appointmentTypes, permissions } = useClinic();
  const { money } = useBilling();
  const canEdit = permissions.canManageSettings;
  const [editing, setEditing] = useState<AppointmentTypeConfig | 'new' | null>(null);

  return (
    <div className="space-y-5">
      <SectionIntro
        title="Appointment types"
        description="Durations, fees and colours used across booking, the calendar and the patient app."
        actions={
          canEdit ? (
            <button type="button" onClick={() => setEditing('new')} className="btn-primary h-10 px-4 text-sm">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add type
            </button>
          ) : undefined
        }
      />
      {!canEdit && <ReadOnlyNotice>Only an administrator can change appointment types.</ReadOnlyNotice>}

      <Card>
        {appointmentTypes.length === 0 ? (
          <EmptyState
            icon={CalendarRange}
            title="No appointment types yet"
            description="Add at least one type so staff and patients can book."
            action={
              canEdit ? (
                <button type="button" onClick={() => setEditing('new')} className="btn-primary h-10 px-4 text-sm">
                  Add type
                </button>
              ) : undefined
            }
          />
        ) : (
          <TableWrap label="Appointment types">
            <thead>
              <tr>
                <th scope="col" className={thClass}>Type</th>
                <th scope="col" className={cx(thClass, 'text-right')}>Duration</th>
                <th scope="col" className={cx(thClass, 'text-right')}>Fee</th>
                <th scope="col" className={thClass}>Online</th>
                <th scope="col" className={thClass}>Overbooking</th>
                <th scope="col" className={thClass}>Status</th>
                {canEdit && <th scope="col" className={cx(thClass, 'text-right')}><span className="sr-only">Actions</span></th>}
              </tr>
            </thead>
            <tbody>
              {appointmentTypes.map((t) => (
                <tr key={t.id} className={cx(!t.isActive && 'opacity-60')}>
                  <td className={tdClass}>
                    <span className="flex items-center gap-2.5">
                      <span className="h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-black/10 dark:ring-white/20" style={{ backgroundColor: t.color }} aria-hidden="true" />
                      <span className="font-semibold">{t.name}</span>
                    </span>
                  </td>
                  <td className={cx(tdClass, 'text-right tabular-nums')}>{t.durationMin} min</td>
                  <td className={cx(tdClass, 'text-right tabular-nums')}>{money(t.fee)}</td>
                  <td className={tdClass}><YesNo value={t.bookableOnline} label="bookable online" /></td>
                  <td className={tdClass}><YesNo value={t.allowOverbooking} label="overbooking allowed" /></td>
                  <td className={tdClass}>{t.isActive ? <Pill tone="emerald">Active</Pill> : <Pill>Inactive</Pill>}</td>
                  {canEdit && (
                    <td className={cx(tdClass, 'text-right')}>
                      <button
                        type="button"
                        onClick={() => setEditing(t)}
                        className="btn-secondary h-8 px-3 text-xs"
                        aria-label={`Edit ${t.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Card>

      <TypeDialog editing={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function TypeDialog({ editing, onClose }: { editing: AppointmentTypeConfig | 'new' | null; onClose: () => void }) {
  const isNew = editing === 'new';
  return (
    <NativeDialog
      open={editing !== null}
      onClose={onClose}
      titleId="appt-type-title"
      title={isNew ? 'Add appointment type' : 'Edit appointment type'}
      subtitle={isNew ? 'Staff see it in booking right away.' : 'Changes apply to new bookings only.'}
      maxWidthClass="max-w-lg"
    >
      {editing !== null && <TypeForm key={isNew ? 'new' : editing.id} initial={isNew ? null : editing} onDone={onClose} />}
    </NativeDialog>
  );
}

function TypeForm({ initial, onDone }: { initial: AppointmentTypeConfig | null; onDone: () => void }) {
  const { appointmentTypes, upsertAppointmentType } = useClinic();
  const { billingSettings } = useBilling();
  const [form, setForm] = useState<AppointmentTypeConfig>(
    initial ?? { id: '', name: '', durationMin: 20, color: SWATCHES[1], fee: 50, bookableOnline: true, allowOverbooking: false, isActive: true }
  );
  const [submitted, setSubmitted] = useState(false);
  const set = <K extends keyof AppointmentTypeConfig>(k: K, v: AppointmentTypeConfig[K]) => setForm((f) => ({ ...f, [k]: v }));

  const errors: Partial<Record<'name' | 'durationMin' | 'fee', string>> = {};
  const trimmed = form.name.trim();
  if (!trimmed) errors.name = 'Enter a name.';
  else if (appointmentTypes.some((t) => t.id !== form.id && t.name.trim().toLowerCase() === trimmed.toLowerCase()))
    errors.name = 'Another type already uses this name.';
  if (!Number.isInteger(form.durationMin) || form.durationMin < 5 || form.durationMin > 240) errors.durationMin = 'Between 5 and 240 minutes.';
  if (!Number.isFinite(form.fee) || form.fee < 0) errors.fee = 'Enter 0 or more.';
  const hasErrors = Object.keys(errors).length > 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (hasErrors) return;
    upsertAppointmentType({ ...form, name: trimmed, id: form.id || `type-${Date.now().toString(36)}` });
    onDone();
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <TextField id="at-name" label="Name" required value={form.name} onChange={(v) => set('name', v)} error={submitted ? errors.name : undefined} maxLength={40} />
      <div className="grid grid-cols-2 gap-3">
        <NumberField id="at-duration" label="Duration" suffix="min" min={5} max={240} value={form.durationMin} onChange={(v) => set('durationMin', v)} error={submitted ? errors.durationMin : undefined} />
        <NumberField id="at-fee" label="Fee" suffix={billingSettings.currency} min={0} value={form.fee} onChange={(v) => set('fee', v)} error={submitted ? errors.fee : undefined} />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold text-[var(--text-primary)]">Colour</legend>
        <div className="flex flex-wrap items-center gap-2">
          {SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Colour ${c}`}
              aria-pressed={form.color.toLowerCase() === c}
              onClick={() => set('color', c)}
              className={cx(
                'h-8 w-8 rounded-full ring-offset-2 ring-offset-[var(--bg-surface)] transition',
                form.color.toLowerCase() === c ? 'ring-2 ring-[var(--text-primary)]' : 'ring-1 ring-black/10 dark:ring-white/20'
              )}
              style={{ backgroundColor: c }}
            />
          ))}
          <label className="ml-1 inline-flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            Custom
            <input type="color" value={form.color} onChange={(e) => set('color', e.target.value)} className="h-8 w-10 cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-transparent" />
          </label>
        </div>
      </fieldset>
      <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] p-4">
        <Toggle checked={form.bookableOnline} onChange={(v) => set('bookableOnline', v)} label="Bookable online" description="Patients can choose this type in the app." />
        <Toggle checked={form.allowOverbooking} onChange={(v) => set('allowOverbooking', v)} label="Allow overbooking" description="Staff may double-book within each doctor’s overbooking limit." />
        <Toggle checked={form.isActive} onChange={(v) => set('isActive', v)} label="Active" description="Inactive types are hidden from booking but kept on past visits." />
      </div>
      {submitted && hasErrors && <FieldError>Check the highlighted fields.</FieldError>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onDone} className="btn-secondary h-10 px-4 text-sm">
          Cancel
        </button>
        <button type="submit" className="btn-primary h-10 px-4 text-sm">
          {initial ? 'Save changes' : 'Add type'}
        </button>
      </div>
    </form>
  );
}
