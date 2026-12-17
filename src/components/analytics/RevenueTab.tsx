'use client';

import React from 'react';
import {
  BadgePercent,
  Banknote,
  CircleDollarSign,
  Clock,
  CreditCard,
  FileText,
  LineChart as LineIcon,
  Percent,
  Receipt,
  RotateCcw,
  Stethoscope,
  Tags,
} from 'lucide-react';
import type { InvoiceRow } from '@/context/BillingContext';
import { PAYMENT_METHOD_META, ALL_PAYMENT_METHODS, lineAmount, round2 } from '@/lib/billing';
import { diffDaysISO, formatDateShort } from '@/lib/dates';
import type { Payment, PaymentMethod } from '@/types/billing';
import { ChartPanel, ColumnChart, HBarList, LineChart, ProportionBar, SERIES_COLORS, STATUS_COLORS, type DataTableSpec, type HBarRow } from './charts';
import { InlineEmpty, KpiTile, deltaText, type AnalyticsCtx, type KpiDelta, type TabData } from './shared';
import { datesInRange, dayLabel, fmtInt, fmtPct, inRange, pctChange, rangeLength, type DateRange } from './metrics';

export interface RevenueSource {
  rows: InvoiceRow[];
  payments: Payment[];
  money: (amount: number) => string;
  moneyShort: (amount: number) => string;
}

interface PeriodStats {
  issued: InvoiceRow[];
  billed: number;
  collected: number;
  refunds: number;
  net: number;
  discounts: number;
  avgInvoice: number | null;
  /** Net paid on invoices issued in the period ÷ their total. */
  collectionRate: number | null;
}

interface Kpi {
  key: string;
  label: string;
  value: string;
  prevValue: string;
  delta: KpiDelta;
  icon: typeof Receipt;
  hint?: string;
  spark?: (number | null)[];
}

interface Bucket {
  label: string;
  title: string;
  billed: number;
  collected: number;
}

interface AgeBucket {
  key: string;
  label: string;
  amount: number;
  count: number;
}

export interface RevenueData extends TabData {
  hasActivity: boolean;
  kpis: Kpi[];
  daily: { date: string; net: number; collected: number; refunds: number }[];
  buckets: Bucket[];
  bucketUnit: 'day' | 'week';
  byMethod: { key: PaymentMethod; label: string; value: number; color: string }[];
  byDoctor: HBarRow[];
  topServices: HBarRow[];
  ageing: AgeBucket[];
  outstanding: number;
}

const rel = (c: number | null, p: number | null, upIsGood: boolean | null): KpiDelta => ({ change: pctChange(c, p), kind: 'relative', upIsGood });
const pts = (c: number | null, p: number | null, upIsGood: boolean): KpiDelta => ({
  change: c === null || p === null ? null : c - p,
  kind: 'points',
  upIsGood,
});

const METHOD_COLORS: Record<PaymentMethod, string> = {
  cash: SERIES_COLORS[0],
  upi: SERIES_COLORS[1],
  card: SERIES_COLORS[2],
  bank_transfer: SERIES_COLORS[3],
  online: SERIES_COLORS[4],
  // Sixth slot: neutral ink so it never clashes with the 5-colour palette.
  insurance: 'var(--text-muted)',
};

const AGE_BUCKETS: { key: string; label: string; lo: number; hi: number }[] = [
  { key: '0-30', label: '0–30 days', lo: 0, hi: 30 },
  { key: '31-60', label: '31–60 days', lo: 31, hi: 60 },
  { key: '61-90', label: '61–90 days', lo: 61, hi: 90 },
  { key: '90+', label: '90+ days', lo: 91, hi: Infinity },
];

function periodStats(rows: InvoiceRow[], payments: Payment[], r: DateRange): PeriodStats {
  const issued = rows.filter((x) => x.invoice.lifecycle === 'issued' && inRange(x.invoice.date, r));
  const billed = round2(issued.reduce((s, x) => s + x.totals.total, 0));
  const inPeriod = payments.filter((p) => inRange(p.date, r));
  const collected = round2(inPeriod.filter((p) => p.kind === 'payment').reduce((s, p) => s + p.amount, 0));
  const refunds = round2(-inPeriod.filter((p) => p.kind === 'refund').reduce((s, p) => s + p.amount, 0));
  const paidOnIssued = issued.reduce((s, x) => s + x.totals.netPaid, 0);
  return {
    issued,
    billed,
    collected,
    refunds,
    net: round2(collected - refunds),
    discounts: round2(issued.reduce((s, x) => s + x.totals.discount, 0)),
    avgInvoice: issued.length ? round2(billed / issued.length) : null,
    collectionRate: billed > 0 ? Math.min(1, paidOnIssued / billed) : null,
  };
}

export function buildRevenue(ctx: AnalyticsCtx, src: RevenueSource): RevenueData {
  const { money } = src;
  // Doctor filter applies to invoices and to the payments taken against them.
  const rows = ctx.doctorId ? src.rows.filter((x) => x.invoice.doctorId === ctx.doctorId) : src.rows;
  const rowById = new Map(rows.map((x) => [x.invoice.id, x]));
  const payments = src.payments.filter((p) => rowById.has(p.invoiceId));

  const cur = periodStats(rows, payments, ctx.range);
  const prev = periodStats(rows, payments, ctx.prev);
  const curPayments = payments.filter((p) => inRange(p.date, ctx.range));

  // Net collected per day
  const dates = datesInRange(ctx.range);
  const dayMap = new Map(dates.map((d) => [d, { date: d, net: 0, collected: 0, refunds: 0 }]));
  for (const p of curPayments) {
    const d = dayMap.get(p.date);
    if (!d) continue;
    if (p.kind === 'payment') d.collected += p.amount;
    else d.refunds -= p.amount;
    d.net += p.amount;
  }
  const daily = [...dayMap.values()].map((d) => ({ date: d.date, net: round2(d.net), collected: round2(d.collected), refunds: round2(d.refunds) }));

  // Billed vs collected — daily for short ranges, weekly otherwise
  const bucketUnit: 'day' | 'week' = rangeLength(ctx.range) <= 31 ? 'day' : 'week';
  const size = bucketUnit === 'day' ? 1 : 7;
  const buckets: Bucket[] = [];
  for (let i = 0; i < dates.length; i += size) {
    const chunk = dates.slice(i, i + size);
    const from = chunk[0];
    const to = chunk[chunk.length - 1];
    const billed = cur.issued.filter((x) => x.invoice.date >= from && x.invoice.date <= to).reduce((s, x) => s + x.totals.total, 0);
    const collected = curPayments.filter((p) => p.date >= from && p.date <= to).reduce((s, p) => s + p.amount, 0);
    buckets.push({
      label: dayLabel(from),
      title: from === to ? formatDateShort(from) : `${formatDateShort(from)} – ${formatDateShort(to)}`,
      billed: round2(billed),
      collected: round2(collected),
    });
  }

  // Collections by method (payments only, before refunds)
  const methodTotals = new Map<PaymentMethod, number>();
  for (const p of curPayments) if (p.kind === 'payment') methodTotals.set(p.method, (methodTotals.get(p.method) ?? 0) + p.amount);
  const byMethod = ALL_PAYMENT_METHODS.map((m) => ({ key: m, label: PAYMENT_METHOD_META[m].label, value: round2(methodTotals.get(m) ?? 0), color: METHOD_COLORS[m] })).filter(
    (m) => m.value > 0
  );

  // Revenue (billed) by doctor, with collected as context
  const docMap = new Map<string, { label: string; billed: number; net: number; count: number }>();
  for (const x of cur.issued) {
    const key = x.invoice.doctorId ?? 'none';
    const entry = docMap.get(key) ?? { label: x.invoice.doctorName ?? 'No doctor', billed: 0, net: 0, count: 0 };
    entry.billed += x.totals.total;
    entry.count += 1;
    docMap.set(key, entry);
  }
  for (const p of curPayments) {
    const x = rowById.get(p.invoiceId);
    const key = x?.invoice.doctorId ?? 'none';
    const entry = docMap.get(key) ?? { label: x?.invoice.doctorName ?? 'No doctor', billed: 0, net: 0, count: 0 };
    entry.net += p.amount;
    docMap.set(key, entry);
  }
  const byDoctor: HBarRow[] = [...docMap.entries()]
    .map(([key, v]) => ({
      key,
      label: v.label,
      value: round2(v.billed),
      display: money(round2(v.billed)),
      sub: `${fmtInt(v.count)} invoice${v.count === 1 ? '' : 's'} · ${money(round2(v.net))} collected`,
      href: key === 'none' ? undefined : `/doctors/${key}`,
    }))
    .sort((a, b) => b.value - a.value);

  // Top services by line amount on issued invoices
  const svcMap = new Map<string, { label: string; amount: number; qty: number }>();
  for (const x of cur.issued) {
    for (const l of x.invoice.lines) {
      const key = l.serviceId ?? `desc:${l.description.toLowerCase()}`;
      const label = l.serviceId ? l.description.replace(/\s+—\s+.*$/, '') : l.description;
      const entry = svcMap.get(key) ?? { label, amount: 0, qty: 0 };
      entry.amount += lineAmount(l);
      entry.qty += l.qty;
      svcMap.set(key, entry);
    }
  }
  const allServices = [...svcMap.entries()].map(([key, v]) => ({ key, ...v, amount: round2(v.amount) })).sort((a, b) => b.amount - a.amount);
  const topServices: HBarRow[] = allServices.slice(0, 8).map((s) => ({
    key: s.key,
    label: s.label,
    value: s.amount,
    display: money(s.amount),
    sub: `${fmtInt(s.qty)} sold`,
  }));

  // Outstanding ageing (as of today, regardless of range)
  const open = rows.filter((x) => x.invoice.lifecycle === 'issued' && x.totals.balance > 0.004);
  const ageing: AgeBucket[] = AGE_BUCKETS.map((b) => {
    const inB = open.filter((x) => {
      const age = Math.max(0, diffDaysISO(ctx.today, x.invoice.date));
      return age >= b.lo && age <= b.hi;
    });
    return { key: b.key, label: b.label, amount: round2(inB.reduce((s, x) => s + x.totals.balance, 0)), count: inB.length };
  });
  const outstanding = round2(open.reduce((s, x) => s + x.totals.balance, 0));

  const spark = dates.length > 1 ? daily.map((d) => d.net) : undefined;
  const kpis: Kpi[] = [
    {
      key: 'net',
      label: 'Net collected',
      value: money(cur.net),
      prevValue: money(prev.net),
      delta: rel(cur.net, prev.net, true),
      icon: Banknote,
      hint: 'Payments minus refunds',
      spark,
    },
    {
      key: 'billed',
      label: 'Billed',
      value: money(cur.billed),
      prevValue: money(prev.billed),
      delta: rel(cur.billed, prev.billed, true),
      icon: Receipt,
      hint: `${fmtInt(cur.issued.length)} invoice${cur.issued.length === 1 ? '' : 's'} issued`,
    },
    {
      key: 'rate',
      label: 'Collection rate',
      value: fmtPct(cur.collectionRate),
      prevValue: fmtPct(prev.collectionRate),
      delta: pts(cur.collectionRate, prev.collectionRate, true),
      icon: Percent,
      hint: 'Paid so far on invoices issued in range',
    },
    {
      key: 'avg',
      label: 'Average invoice',
      value: cur.avgInvoice === null ? '—' : money(cur.avgInvoice),
      prevValue: prev.avgInvoice === null ? '—' : money(prev.avgInvoice),
      delta: rel(cur.avgInvoice, prev.avgInvoice, null),
      icon: FileText,
    },
    {
      key: 'outstanding',
      label: 'Outstanding now',
      value: money(outstanding),
      prevValue: '—',
      delta: { change: null, kind: 'relative', upIsGood: false },
      icon: Clock,
      hint: `${fmtInt(open.length)} open invoice${open.length === 1 ? '' : 's'}`,
    },
    {
      key: 'discounts',
      label: 'Discounts given',
      value: money(cur.discounts),
      prevValue: money(prev.discounts),
      delta: rel(cur.discounts, prev.discounts, false),
      icon: BadgePercent,
    },
    {
      key: 'refunds',
      label: 'Refunds',
      value: money(cur.refunds),
      prevValue: money(prev.refunds),
      delta: rel(cur.refunds, prev.refunds, false),
      icon: RotateCcw,
    },
    {
      key: 'collected',
      label: 'Gross collected',
      value: money(cur.collected),
      prevValue: money(prev.collected),
      delta: rel(cur.collected, prev.collected, true),
      icon: CircleDollarSign,
      hint: 'Before refunds',
    },
  ];

  const tables: DataTableSpec[] = [
    {
      name: 'Revenue key metrics',
      columns: [
        { key: 'metric', label: 'Metric' },
        { key: 'current', label: ctx.rangeLabel, align: 'right' },
        { key: 'previous', label: ctx.prevLabel, align: 'right' },
        { key: 'change', label: 'Change', align: 'right' },
      ],
      rows: kpis.map((k) => ({ metric: k.label, current: k.value, previous: k.prevValue, change: k.key === 'outstanding' ? '—' : deltaText(k.delta) })),
    },
    dailyTable(daily, money),
    billedTable(buckets, bucketUnit, money),
    {
      name: 'Collections by payment method',
      columns: [
        { key: 'method', label: 'Method' },
        { key: 'amount', label: 'Collected', align: 'right' },
      ],
      rows: byMethod.map((m) => ({ method: m.label, amount: money(m.value) })),
    },
    {
      name: 'Revenue by doctor',
      columns: [
        { key: 'doctor', label: 'Doctor' },
        { key: 'billed', label: 'Billed', align: 'right' },
        { key: 'detail', label: 'Detail' },
      ],
      rows: byDoctor.map((d) => ({ doctor: d.label, billed: d.display, detail: d.sub ?? '' })),
    },
    {
      name: 'Top services',
      columns: [
        { key: 'service', label: 'Service' },
        { key: 'qty', label: 'Qty', align: 'right' },
        { key: 'amount', label: 'Amount', align: 'right' },
      ],
      rows: allServices.map((s) => ({ service: s.label, qty: s.qty, amount: money(s.amount) })),
    },
    ageingTable(ageing, money),
  ];

  return {
    tables,
    hasActivity: cur.issued.length > 0 || curPayments.length > 0,
    kpis,
    daily,
    buckets,
    bucketUnit,
    byMethod,
    byDoctor,
    topServices,
    ageing,
    outstanding,
  };
}

function dailyTable(daily: RevenueData['daily'], money: (n: number) => string): DataTableSpec {
  return {
    name: 'Daily collections',
    columns: [
      { key: 'date', label: 'Date' },
      { key: 'collected', label: 'Collected', align: 'right' },
      { key: 'refunds', label: 'Refunds', align: 'right' },
      { key: 'net', label: 'Net', align: 'right' },
    ],
    rows: daily.map((d) => ({ date: d.date, collected: money(d.collected), refunds: money(d.refunds), net: money(d.net) })),
  };
}

function billedTable(buckets: Bucket[], unit: 'day' | 'week', money: (n: number) => string): DataTableSpec {
  return {
    name: 'Billed vs collected',
    columns: [
      { key: 'period', label: unit === 'day' ? 'Date' : 'Week' },
      { key: 'billed', label: 'Billed', align: 'right' },
      { key: 'collected', label: 'Collected', align: 'right' },
    ],
    rows: buckets.map((b) => ({ period: b.title, billed: money(b.billed), collected: money(b.collected) })),
  };
}

function ageingTable(ageing: AgeBucket[], money: (n: number) => string): DataTableSpec {
  return {
    name: 'Outstanding ageing',
    columns: [
      { key: 'bucket', label: 'Days since invoice' },
      { key: 'count', label: 'Invoices', align: 'right' },
      { key: 'amount', label: 'Outstanding', align: 'right' },
    ],
    rows: ageing.map((a) => ({ bucket: a.label, count: a.count, amount: money(a.amount) })),
  };
}

const BV_SERIES = [
  { key: 'billed', label: 'Billed', color: SERIES_COLORS[1] },
  { key: 'collected', label: 'Collected', color: SERIES_COLORS[0] },
];

const AGE_COLORS = [SERIES_COLORS[3], STATUS_COLORS.warning, SERIES_COLORS[2], STATUS_COLORS.critical];

export function RevenueTab({ data, ctx, src }: { data: RevenueData; ctx: AnalyticsCtx; src: RevenueSource }) {
  const { money, moneyShort } = src;
  const compare = `vs ${ctx.prevLabel}`;
  const totalNet = data.daily.reduce((s, d) => s + d.net, 0);
  const totalCollected = data.byMethod.reduce((s, m) => s + m.value, 0);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        {data.kpis.map((k) => (
          <KpiTile
            key={k.key}
            label={k.label}
            value={k.value}
            delta={k.key === 'outstanding' ? undefined : k.delta}
            compareLabel={compare}
            hint={k.hint}
            icon={k.icon}
            spark={k.spark}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        <ChartPanel
          className="xl:col-span-3"
          title="Net collected"
          description="Payments minus refunds, by day"
          icon={LineIcon}
          table={dailyTable(data.daily, money)}
        >
          <LineChart
            labels={data.daily.map((d) => dayLabel(d.date))}
            titles={data.daily.map((d) => formatDateShort(d.date))}
            series={[{ key: 'net', label: 'Net collected', color: SERIES_COLORS[0] }]}
            values={{ net: data.daily.map((d) => d.net) }}
            format={moneyShort}
            area
            ariaLabel={`Net collected by day, ${ctx.rangeLabel}: ${money(totalNet)} in total`}
          />
        </ChartPanel>
        <ChartPanel
          className="xl:col-span-2"
          title="Collections by method"
          description="Payments received, before refunds"
          icon={CreditCard}
          empty={data.byMethod.length === 0 ? <InlineEmpty title="No payments in this range" /> : undefined}
        >
          <ProportionBar items={data.byMethod} format={money} ariaLabel={`Collections by payment method, ${money(totalCollected)} in total`} />
        </ChartPanel>
      </div>

      <ChartPanel
        title="Billed vs collected"
        description={data.bucketUnit === 'day' ? 'Invoice totals issued against payments received, by day' : 'Invoice totals issued against payments received, by week'}
        icon={Receipt}
        table={billedTable(data.buckets, data.bucketUnit, money)}
        legend={BV_SERIES.map((s) => ({ label: s.label, color: s.color }))}
      >
        <ColumnChart
          labels={data.buckets.map((b) => b.label)}
          titles={data.buckets.map((b) => b.title)}
          series={BV_SERIES}
          values={{ billed: data.buckets.map((b) => b.billed), collected: data.buckets.map((b) => b.collected) }}
          format={moneyShort}
          ariaLabel={`Billed versus collected per ${data.bucketUnit}, ${ctx.rangeLabel}`}
        />
      </ChartPanel>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartPanel
          title="Revenue by doctor"
          description="Invoice totals issued in this range"
          icon={Stethoscope}
          empty={data.byDoctor.length === 0 ? <InlineEmpty title="No invoices issued in this range" /> : undefined}
        >
          <HBarList rows={data.byDoctor} ariaLabel="Revenue by doctor" />
        </ChartPanel>
        <ChartPanel
          title="Top services"
          description="By line amount on issued invoices, before discount and tax"
          icon={Tags}
          empty={data.topServices.length === 0 ? <InlineEmpty title="No invoices issued in this range" /> : undefined}
        >
          <HBarList rows={data.topServices} color="var(--viz-2)" ariaLabel="Top services by amount" />
        </ChartPanel>
      </div>

      <ChartPanel
        title="Outstanding ageing"
        description={`${money(data.outstanding)} unpaid today, by days since the invoice date`}
        icon={Clock}
        table={ageingTable(data.ageing, money)}
        empty={data.outstanding <= 0 ? <InlineEmpty title="Nothing outstanding" description="Every issued invoice is settled." /> : undefined}
      >
        <ColumnChart
          labels={data.ageing.map((a) => a.label)}
          series={[{ key: 'amount', label: 'Outstanding', color: SERIES_COLORS[3] }]}
          values={{ amount: data.ageing.map((a) => a.amount) }}
          colorAt={(_k, i) => AGE_COLORS[i]}
          format={moneyShort}
          valueLabels
          height={220}
          extraTip={(i) => [{ label: 'Invoices', value: fmtInt(data.ageing[i].count) }]}
          ariaLabel={`Outstanding balance by age: ${data.ageing.map((a) => `${a.label} ${money(a.amount)}`).join(', ')}`}
        />
      </ChartPanel>
    </div>
  );
}
