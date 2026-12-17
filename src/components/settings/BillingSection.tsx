'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CreditCard, FileText, Pencil, Plus, Receipt, Save, Search, Tags, Undo2 } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { useBilling } from '@/context/BillingContext';
import { NativeDialog } from '@/components/ui/NativeDialog';
import { Alert, Card, CardHeader, EmptyState, FieldError, FieldLabel, Pill, TableWrap, Toggle, cx, tdClass, thClass } from '@/components/ui/primitives';
import { ALL_PAYMENT_METHODS, PAYMENT_METHOD_META, SERVICE_CATEGORY_META } from '@/lib/billing';
import type { BillingService, BillingSettings, ServiceCategory } from '@/types/billing';
import { NumberField, ReadOnlyNotice, SectionIntro, TextField } from './shared';

type Errors = Partial<Record<keyof BillingSettings, string>>;

const CATEGORIES = Object.keys(SERVICE_CATEGORY_META) as ServiceCategory[];
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const GST_PRESETS = [0, 5, 12, 18, 28];

function inRange(v: number, min: number, max: number) {
  return Number.isFinite(v) && v >= min && v <= max;
}

function validate(s: BillingSettings): Errors {
  const e: Errors = {};
  if (!/^[A-Z]{3}$/.test(s.currency.trim())) e.currency = 'Use a 3-letter code, e.g. INR.';
  if (!s.currencySymbol.trim()) e.currencySymbol = 'Enter a symbol.';
  else if (s.currencySymbol.trim().length > 4) e.currencySymbol = 'Up to 4 characters.';
  if (!/^[A-Za-z0-9-]{1,10}$/.test(s.invoicePrefix)) e.invoicePrefix = 'Letters, digits or - (up to 10).';
  if (!/^[A-Za-z0-9-]{1,10}$/.test(s.receiptPrefix)) e.receiptPrefix = 'Letters, digits or - (up to 10).';
  else if (s.receiptPrefix === s.invoicePrefix) e.receiptPrefix = 'Use a different prefix from invoices.';
  if (!inRange(s.paymentTermsDays, 0, 180) || !Number.isInteger(s.paymentTermsDays)) e.paymentTermsDays = 'Between 0 and 180 days.';
  if (s.enabledMethods.length === 0) e.enabledMethods = 'Keep at least one payment method on.';
  if (!inRange(s.maxStaffDiscountPercent, 0, 100)) e.maxStaffDiscountPercent = 'Between 0 and 100%.';
  if (!s.taxLabel.trim()) e.taxLabel = 'Enter a label, e.g. GST.';
  if (s.taxId.trim() && !GSTIN_RE.test(s.taxId.trim())) e.taxId = 'Enter a valid 15-character GSTIN, e.g. 29ABCDE1234F1Z5.';
  if (s.upiVpa?.trim() && !/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/.test(s.upiVpa.trim())) e.upiVpa = 'Enter a valid UPI ID, e.g. clinicname@okbank.';
  if (s.pan.trim() && !PAN_RE.test(s.pan.trim())) e.pan = 'Enter a valid PAN, e.g. ABCDE1234F.';
  else if (s.pan.trim() && s.taxId.trim() && GSTIN_RE.test(s.taxId.trim()) && s.taxId.trim().slice(2, 12) !== s.pan.trim())
    e.pan = 'PAN should match characters 3–12 of the GSTIN.';
  if (!s.stateName.trim()) e.stateName = 'Enter the state of supply.';
  if (!/^\d{2}$/.test(s.stateCode.trim())) e.stateCode = 'Use the 2-digit GST state code, e.g. 29.';
  else if (s.taxId.trim() && GSTIN_RE.test(s.taxId.trim()) && s.taxId.trim().slice(0, 2) !== s.stateCode.trim())
    e.stateCode = 'Should match the first 2 digits of the GSTIN.';
  if (s.invoiceFooter.length > 300) e.invoiceFooter = 'Keep the footer under 300 characters.';
  return e;
}

function changedKeys(a: BillingSettings, b: BillingSettings): (keyof BillingSettings)[] {
  return (Object.keys(a) as (keyof BillingSettings)[]).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
}

export function BillingSection({ onDirtyChange }: { onDirtyChange?: (dirty: boolean) => void }) {
  const { permissions } = useClinic();
  const canEdit = permissions.canManageBilling;
  return (
    <div className="space-y-5 pb-24">
      <SectionIntro title="Billing" description="Currency, invoice numbering, payment methods and the clinic price list." />
      {!canEdit && <ReadOnlyNotice>Only an administrator can change billing settings.</ReadOnlyNotice>}
      <SettingsForm canEdit={canEdit} onDirtyChange={onDirtyChange} />
      <PriceList canEdit={canEdit} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Settings form                                                       */
/* ------------------------------------------------------------------ */

function SettingsForm({ canEdit, onDirtyChange }: { canEdit: boolean; onDirtyChange?: (dirty: boolean) => void }) {
  const { billingSettings, updateBillingSettings, money } = useBilling();
  const [draft, setDraft] = useState<BillingSettings>(billingSettings);
  const [base, setBase] = useState<BillingSettings>(billingSettings);
  const [touched, setTouched] = useState<Set<keyof BillingSettings>>(new Set());
  const [submitted, setSubmitted] = useState(false);

  const changes = useMemo(() => changedKeys(draft, billingSettings), [draft, billingSettings]);
  const dirty = changes.length > 0;

  // Pick up outside changes when nothing is pending.
  if (billingSettings !== base) {
    setBase(billingSettings);
    if (changedKeys(draft, base).length === 0) setDraft(billingSettings);
  }

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const errors = useMemo(() => validate(draft), [draft]);
  const errorList = Object.entries(errors) as [keyof BillingSettings, string][];
  const show = (k: keyof BillingSettings) => (submitted || touched.has(k) ? errors[k] : undefined);
  const touch = (k: keyof BillingSettings) => () => setTouched((prev) => new Set(prev).add(k));
  const set = <K extends keyof BillingSettings>(k: K, v: BillingSettings[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const disabled = !canEdit;

  const save = () => {
    setSubmitted(true);
    if (errorList.length) {
      document.getElementById(`bs-${errorList[0][0]}`)?.focus();
      return;
    }
    const patch: Partial<BillingSettings> = {};
    changes.forEach((k) => {
      (patch as Record<string, unknown>)[k] = draft[k];
    });
    if (patch.currency) patch.currency = patch.currency.trim().toUpperCase();
    if (patch.currencySymbol) patch.currencySymbol = patch.currencySymbol.trim();
    if (patch.taxId !== undefined) patch.taxId = patch.taxId.trim().toUpperCase();
    if (patch.pan !== undefined) patch.pan = patch.pan.trim().toUpperCase();
    if (patch.stateName !== undefined) patch.stateName = patch.stateName.trim();
    if (patch.stateCode !== undefined) patch.stateCode = patch.stateCode.trim();
    updateBillingSettings(patch);
    setSubmitted(false);
    setTouched(new Set());
  };

  const discard = () => {
    setDraft(billingSettings);
    setSubmitted(false);
    setTouched(new Set());
  };

  const toggleMethod = (m: BillingSettings['enabledMethods'][number], on: boolean) => {
    set('enabledMethods', on ? ALL_PAYMENT_METHODS.filter((x) => x === m || draft.enabledMethods.includes(x)) : draft.enabledMethods.filter((x) => x !== m));
    touch('enabledMethods')();
  };

  const sample = `${draft.currencySymbol.trim() || '₹'}1,25,000.00`;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="space-y-5"
    >
      {submitted && errorList.length > 0 && (
        <Alert tone="rose" icon={AlertTriangle}>
          <p className="font-semibold">Fix {errorList.length === 1 ? 'this field' : `these ${errorList.length} fields`} before saving:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {errorList.map(([k, msg]) => (
              <li key={k}>
                <a href={`#bs-${k}`} className="underline underline-offset-2">
                  {msg}
                </a>
              </li>
            ))}
          </ul>
        </Alert>
      )}

      <Card>
        <CardHeader icon={Receipt} title="Currency & numbering" description={`Amounts show like ${sample}. New numbers continue from the last one issued.`} />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <TextField
            id="bs-currency"
            label="Currency code"
            required
            value={draft.currency}
            onChange={(v) => set('currency', v.toUpperCase())}
            placeholder="INR"
            onBlur={touch('currency')}
            error={show('currency')}
            disabled={disabled}
            maxLength={3}
            autoComplete="off"
          />
          <TextField
            id="bs-currencySymbol"
            label="Symbol"
            required
            value={draft.currencySymbol}
            onChange={(v) => set('currencySymbol', v)}
            onBlur={touch('currencySymbol')}
            error={show('currencySymbol')}
            disabled={disabled}
            maxLength={4}
            autoComplete="off"
          />
          <TextField
            id="bs-invoicePrefix"
            label="Invoice prefix"
            required
            hint={`${draft.invoicePrefix || '…'}00042`}
            value={draft.invoicePrefix}
            onChange={(v) => set('invoicePrefix', v)}
            onBlur={touch('invoicePrefix')}
            error={show('invoicePrefix')}
            disabled={disabled}
            maxLength={10}
            autoComplete="off"
          />
          <TextField
            id="bs-receiptPrefix"
            label="Receipt prefix"
            required
            hint={`${draft.receiptPrefix || '…'}00042`}
            value={draft.receiptPrefix}
            onChange={(v) => set('receiptPrefix', v)}
            onBlur={touch('receiptPrefix')}
            error={show('receiptPrefix')}
            disabled={disabled}
            maxLength={10}
            autoComplete="off"
          />
        </div>
      </Card>

      <Card>
        <CardHeader icon={CreditCard} title="Payments" description="How patients can pay and how long they have." />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <fieldset
            className="min-w-0"
            aria-describedby={show('enabledMethods') ? 'bs-enabledMethods-error' : undefined}
          >
            <legend className="mb-2 text-sm font-semibold text-[var(--text-primary)]">Accepted payment methods</legend>
            <div id="bs-enabledMethods" tabIndex={-1} className="space-y-3 rounded-2xl border border-[var(--border-subtle)] p-4">
              {ALL_PAYMENT_METHODS.map((m) => (
                <Toggle
                  key={m}
                  id={`bs-method-${m}`}
                  checked={draft.enabledMethods.includes(m)}
                  onChange={(on) => toggleMethod(m, on)}
                  disabled={disabled}
                  label={PAYMENT_METHOD_META[m].label}
                  description={PAYMENT_METHOD_META[m].needsReference ? `Asks for: ${PAYMENT_METHOD_META[m].referenceLabel}` : 'Can record cash received and change.'}
                />
              ))}
            </div>
            <FieldError id="bs-enabledMethods-error">{show('enabledMethods')}</FieldError>
          </fieldset>
          <div className="space-y-4">
            <NumberField
              id="bs-paymentTermsDays"
              label="Payment terms"
              suffix="days"
              min={0}
              max={180}
              value={draft.paymentTermsDays}
              onChange={(v) => set('paymentTermsDays', v)}
              onBlur={touch('paymentTermsDays')}
              error={show('paymentTermsDays')}
              help={draft.paymentTermsDays === 0 ? 'Due on receipt. Unpaid invoices are overdue the next day.' : 'Unpaid invoices turn overdue after this many days.'}
              disabled={disabled}
            />
            <NumberField
              id="bs-maxStaffDiscountPercent"
              label="Max staff discount"
              suffix="%"
              min={0}
              max={100}
              value={draft.maxStaffDiscountPercent}
              onChange={(v) => set('maxStaffDiscountPercent', v)}
              onBlur={touch('maxStaffDiscountPercent')}
              error={show('maxStaffDiscountPercent')}
              help="Receptionists can give up to this. Larger discounts need an administrator."
              disabled={disabled}
            />
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader icon={FileText} title="GST & invoice text" description={`Printed on every invoice and receipt. Example total: ${money(125000)}.`} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextField
            id="bs-taxLabel"
            label="Tax label"
            required
            placeholder="GST"
            value={draft.taxLabel}
            onChange={(v) => set('taxLabel', v)}
            onBlur={touch('taxLabel')}
            error={show('taxLabel')}
            disabled={disabled}
            maxLength={20}
          />
          <TextField
            id="bs-taxId"
            label="GSTIN"
            hint="15 characters"
            placeholder="29ABCDE1234F1Z5"
            value={draft.taxId}
            onChange={(v) => set('taxId', v.toUpperCase())}
            onBlur={touch('taxId')}
            error={show('taxId')}
            disabled={disabled}
            maxLength={15}
            autoComplete="off"
          />
          <TextField
            id="bs-pan"
            label="PAN"
            placeholder="ABCDE1234F"
            value={draft.pan}
            onChange={(v) => set('pan', v.toUpperCase())}
            onBlur={touch('pan')}
            error={show('pan')}
            disabled={disabled}
            maxLength={10}
            autoComplete="off"
          />
          <TextField
            id="bs-upi"
            label="Clinic UPI ID (VPA)"
            placeholder="clinicname@okbank"
            value={draft.upiVpa ?? ''}
            onChange={(v) => set('upiVpa', v.trim())}
            onBlur={touch('upiVpa')}
            error={show('upiVpa')}
            disabled={disabled}
            autoComplete="off"
          />
          <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
            <TextField
              id="bs-stateName"
              label="State of supply"
              required
              placeholder="Karnataka"
              value={draft.stateName}
              onChange={(v) => set('stateName', v)}
              onBlur={touch('stateName')}
              error={show('stateName')}
              disabled={disabled}
              maxLength={40}
            />
            <TextField
              id="bs-stateCode"
              label="Code"
              required
              placeholder="29"
              inputMode="numeric"
              value={draft.stateCode}
              onChange={(v) => set('stateCode', v.replace(/\D/g, ''))}
              onBlur={touch('stateCode')}
              error={show('stateCode')}
              disabled={disabled}
              maxLength={2}
              autoComplete="off"
            />
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] p-4 md:col-span-2">
            <Toggle
              id="bs-roundToRupee"
              checked={draft.roundToRupee}
              onChange={(v) => set('roundToRupee', v)}
              disabled={disabled}
              label="Round totals to nearest rupee"
              description="Adds a round-off line so invoice totals have no paise."
            />
          </div>
          <div className="min-w-0 md:col-span-2">
            <FieldLabel htmlFor="bs-invoiceFooter" hint={`${draft.invoiceFooter.length}/300`}>
              Invoice footer
            </FieldLabel>
            <textarea
              id="bs-invoiceFooter"
              rows={3}
              className="field h-auto py-2"
              value={draft.invoiceFooter}
              disabled={disabled}
              maxLength={300}
              placeholder="Thank you for visiting. Questions about this bill? Call the front desk."
              aria-invalid={show('invoiceFooter') ? true : undefined}
              aria-describedby={show('invoiceFooter') ? 'bs-invoiceFooter-error' : undefined}
              onChange={(e) => set('invoiceFooter', e.target.value)}
              onBlur={touch('invoiceFooter')}
            />
            <FieldError id="bs-invoiceFooter-error">{show('invoiceFooter')}</FieldError>
          </div>
        </div>
      </Card>

      {canEdit && dirty && (
        <div className="sticky bottom-4 z-10">
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 shadow-lg"
          >
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {changes.length} unsaved change{changes.length === 1 ? '' : 's'}
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={discard} className="btn-secondary h-10 px-4 text-sm">
                <Undo2 className="h-4 w-4" aria-hidden="true" />
                Discard
              </button>
              <button type="submit" className="btn-primary h-10 px-4 text-sm">
                <Save className="h-4 w-4" aria-hidden="true" />
                Save changes
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Price list                                                          */
/* ------------------------------------------------------------------ */

function PriceList({ canEdit }: { canEdit: boolean }) {
  const { services, money } = useBilling();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ServiceCategory | 'all'>('all');
  const [editing, setEditing] = useState<BillingService | 'new' | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services
      .filter((s) => category === 'all' || s.category === category)
      .filter((s) => !q || s.name.toLowerCase().includes(q) || (s.code ?? '').toLowerCase().includes(q))
      .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  }, [category, query, services]);

  const activeCount = services.filter((s) => s.isActive).length;

  return (
    <Card>
      <CardHeader
        icon={Tags}
        title="Price list"
        description={`${activeCount} active item${activeCount === 1 ? '' : 's'}. Used to fill invoice lines. Price changes don’t touch issued invoices.`}
        actions={
          canEdit ? (
            <button type="button" onClick={() => setEditing('new')} className="btn-primary h-10 px-4 text-sm">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add item
            </button>
          ) : undefined
        }
      />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <label htmlFor="pl-search" className="sr-only">
            Search price list
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
          <input
            id="pl-search"
            type="search"
            className="field pl-9"
            placeholder="Search by name or SAC / HSN"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="sm:w-48">
          <label htmlFor="pl-category" className="sr-only">
            Category
          </label>
          <select id="pl-category" className="field" value={category} onChange={(e) => setCategory(e.target.value as ServiceCategory | 'all')}>
            <option value="all">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {SERVICE_CATEGORY_META[c].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {services.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="No price list items yet"
          description="Add the services you charge for so invoices fill in automatically."
          action={
            canEdit ? (
              <button type="button" onClick={() => setEditing('new')} className="btn-primary h-10 px-4 text-sm">
                Add item
              </button>
            ) : undefined
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          compact
          icon={Search}
          title="No matching items"
          description="Try a different search or category."
          action={
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('all');
              }}
              className="btn-secondary h-9 px-3.5 text-sm"
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <TableWrap label="Price list">
          <thead>
            <tr>
              <th scope="col" className={thClass}>Service</th>
              <th scope="col" className={thClass}>Category</th>
              <th scope="col" className={thClass}>SAC / HSN</th>
              <th scope="col" className={cx(thClass, 'text-right')}>Price</th>
              <th scope="col" className={cx(thClass, 'text-right')}>GST %</th>
              <th scope="col" className={thClass}>Status</th>
              {canEdit && (
                <th scope="col" className={cx(thClass, 'text-right')}>
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {filtered.map((s) => (
              <tr key={s.id} className={cx(!s.isActive && 'opacity-60')}>
                <td className={cx(tdClass, 'font-semibold')}>{s.name}</td>
                <td className={cx(tdClass, 'text-[var(--text-secondary)]')}>{SERVICE_CATEGORY_META[s.category].label}</td>
                <td className={cx(tdClass, 'font-mono text-xs text-[var(--text-secondary)]')}>{s.code || '—'}</td>
                <td className={cx(tdClass, 'text-right tabular-nums')}>{money(s.price)}</td>
                <td className={cx(tdClass, 'text-right tabular-nums text-[var(--text-secondary)]')}>{s.taxRate ? `${s.taxRate}%` : 'Exempt'}</td>
                <td className={tdClass}>{s.isActive ? <Pill tone="emerald">Active</Pill> : <Pill>Inactive</Pill>}</td>
                {canEdit && (
                  <td className={cx(tdClass, 'text-right')}>
                    <button type="button" onClick={() => setEditing(s)} className="btn-secondary h-8 px-3 text-xs" aria-label={`Edit ${s.name}`}>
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

      <ServiceDialog editing={editing} onClose={() => setEditing(null)} />
    </Card>
  );
}

function ServiceDialog({ editing, onClose }: { editing: BillingService | 'new' | null; onClose: () => void }) {
  const isNew = editing === 'new';
  return (
    <NativeDialog
      open={editing !== null}
      onClose={onClose}
      titleId="price-item-title"
      title={isNew ? 'Add price list item' : 'Edit price list item'}
      subtitle={isNew ? 'Available on new invoices right away.' : 'Changes apply to new invoices only.'}
      maxWidthClass="max-w-lg"
    >
      {editing !== null && <ServiceForm key={isNew ? 'new' : editing.id} initial={isNew ? null : editing} onDone={onClose} />}
    </NativeDialog>
  );
}

function ServiceForm({ initial, onDone }: { initial: BillingService | null; onDone: () => void }) {
  const { services, upsertService, billingSettings } = useBilling();
  const [form, setForm] = useState<BillingService>(
    initial ?? { id: '', name: '', category: 'consultation', price: 0, taxRate: 0, code: '', isActive: true }
  );
  const [submitted, setSubmitted] = useState(false);
  const set = <K extends keyof BillingService>(k: K, v: BillingService[K]) => setForm((f) => ({ ...f, [k]: v }));

  const errors: Partial<Record<'name' | 'price' | 'taxRate' | 'code', string>> = {};
  const trimmed = form.name.trim();
  const code = (form.code ?? '').trim();
  if (!trimmed) errors.name = 'Enter a name.';
  else if (services.some((s) => s.id !== form.id && s.name.trim().toLowerCase() === trimmed.toLowerCase())) errors.name = 'Another item already uses this name.';
  if (!Number.isFinite(form.price) || form.price < 0) errors.price = 'Enter 0 or more.';
  else if (Math.round(form.price * 100) !== form.price * 100) errors.price = 'Up to 2 decimal places.';
  if (!Number.isFinite(form.taxRate) || form.taxRate < 0 || form.taxRate > 100) errors.taxRate = 'Between 0 and 100%.';
  if (code && services.some((s) => s.id !== form.id && (s.code ?? '').trim().toLowerCase() === code.toLowerCase())) errors.code = 'Another item already uses this code.';
  const hasErrors = Object.keys(errors).length > 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (hasErrors) {
      const first = Object.keys(errors)[0];
      document.getElementById(`svc-${first}`)?.focus();
      return;
    }
    upsertService({ ...form, name: trimmed, code: code || undefined });
    onDone();
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <TextField id="svc-name" label="Name" required value={form.name} onChange={(v) => set('name', v)} error={submitted ? errors.name : undefined} maxLength={60} />
      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <FieldLabel htmlFor="svc-category">Category</FieldLabel>
          <select id="svc-category" className="field" value={form.category} onChange={(e) => set('category', e.target.value as ServiceCategory)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {SERVICE_CATEGORY_META[c].label}
              </option>
            ))}
          </select>
        </div>
        <TextField id="svc-code" label="SAC / HSN" hint="Optional" value={form.code ?? ''} onChange={(v) => set('code', v)} error={submitted ? errors.code : undefined} maxLength={16} autoComplete="off" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <NumberField id="svc-price" label="Price" suffix={billingSettings.currency} min={0} value={form.price} onChange={(v) => set('price', v)} error={submitted ? errors.price : undefined} />
        <div className="min-w-0">
          <FieldLabel htmlFor="svc-taxRate">GST %</FieldLabel>
          <select
            id="svc-taxRate"
            className="field"
            value={String(form.taxRate)}
            aria-describedby="svc-taxRate-help"
            onChange={(e) => set('taxRate', Number(e.target.value))}
          >
            {(GST_PRESETS.includes(form.taxRate) ? GST_PRESETS : [...GST_PRESETS, form.taxRate].sort((a, b) => a - b)).map((r) => (
              <option key={r} value={r}>
                {r === 0 ? '0% (exempt)' : `${r}%`}
              </option>
            ))}
          </select>
          <p id="svc-taxRate-help" className="mt-1 text-xs text-[var(--text-muted)]">
            Healthcare services are usually exempt.
          </p>
          <FieldError>{submitted ? errors.taxRate : undefined}</FieldError>
        </div>
      </div>
      <div className="rounded-2xl border border-[var(--border-subtle)] p-4">
        <Toggle checked={form.isActive} onChange={(v) => set('isActive', v)} label="Active" description="Inactive items are hidden when building invoices but kept on past ones." />
      </div>
      {submitted && hasErrors && <FieldError>Check the highlighted fields.</FieldError>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onDone} className="btn-secondary h-10 px-4 text-sm">
          Cancel
        </button>
        <button type="submit" className="btn-primary h-10 px-4 text-sm">
          {initial ? 'Save changes' : 'Add item'}
        </button>
      </div>
    </form>
  );
}
