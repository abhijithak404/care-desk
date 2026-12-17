'use client';

/**
 * Small, dependency-free SVG chart kit for the analytics module.
 *
 * Colour: a validated 5-slot categorical palette (teal brand first) exposed as
 * CSS variables on the analytics root (`VIZ_ROOT_CLASS`), stepped separately for
 * light and dark surfaces. Status colours (good / warning / critical) are
 * reserved for threshold states and always ship with an icon + label.
 *
 * Marks: ≤24px bars with a 4px rounded data-end, 2px lines, ≥8px markers with a
 * 2px surface ring, 2px surface gaps between stacked segments, hairline grid,
 * dashed reference lines. Every chart has hover + keyboard focus tooltips, an
 * aria summary and a "View as table" alternative via `ChartPanel`.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { BarChart3, LucideIcon, Table2 } from 'lucide-react';
import { Card, CardHeader, cx, tdClass, thClass } from '@/components/ui/primitives';

/* ------------------------------------------------------------------ */
/* Palette                                                             */
/* ------------------------------------------------------------------ */

/**
 * Validated with the dataviz palette validator (adjacent pairs):
 * light on #ffffff — CVD ΔE ≥ 13.1, normal-vision ΔE ≥ 28.1 (orange & magenta < 3:1 → tables/labels provided);
 * dark on #121d26 — CVD ΔE ≥ 14.7, normal-vision ΔE ≥ 21.9, all ≥ 3:1.
 */
export const VIZ_ROOT_CLASS =
  '[--viz-1:#0f9d8a] [--viz-2:#6a4ce2] [--viz-3:#f47230] [--viz-4:#257de0] [--viz-5:#ee7fac] ' +
  '[--viz-good:#0aac23] [--viz-warn:#fbb315] [--viz-crit:#dc3c3d] ' +
  'dark:[--viz-1:#0d9488] dark:[--viz-2:#9887ef] dark:[--viz-3:#e76624] dark:[--viz-4:#338ced] dark:[--viz-5:#e24d8b]';

export const SERIES_COLORS = ['var(--viz-1)', 'var(--viz-2)', 'var(--viz-3)', 'var(--viz-4)', 'var(--viz-5)'];
export const STATUS_COLORS = { good: 'var(--viz-good)', warning: 'var(--viz-warn)', critical: 'var(--viz-crit)' } as const;

const GRID = 'var(--border-subtle)';
const AXIS = 'var(--border-strong)';
const INK_MUTED = 'var(--text-muted)';
const INK_SECONDARY = 'var(--text-secondary)';
const SURFACE = 'var(--bg-surface)';

export interface SeriesDef {
  key: string;
  label: string;
  color: string;
}

export interface ReferenceLine {
  value: number;
  label: string;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.floor(entries[0]?.contentRect.width ?? 0);
      setWidth((prev) => (prev === w ? prev : w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Clean axis maximum + step for `ticks` gridlines. */
export function niceScale(max: number, ticks = 4, integer = false): { max: number; step: number } {
  if (!(max > 0)) return { max: integer ? ticks : 1, step: integer ? 1 : 1 / ticks };
  const raw = max / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  let step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
  if (integer) step = Math.max(1, Math.ceil(step));
  return { max: Math.ceil(max / step - 1e-9) * step, step };
}

function ticksFor(scale: { max: number; step: number }): number[] {
  const out: number[] = [];
  for (let v = 0; v <= scale.max + scale.step / 1000; v += scale.step) out.push(Number(v.toFixed(6)));
  return out;
}

/** Index step so x labels never collide (~`minGap` px per label). */
function labelStep(count: number, plotW: number, minGap = 52): number {
  if (count <= 1) return 1;
  const fit = Math.max(1, Math.floor(plotW / minGap));
  return Math.max(1, Math.ceil(count / fit));
}

/** Column path with a 4px rounded data-end, square at the baseline. */
function columnPath(x: number, y: number, w: number, h: number, r = 4): string {
  if (h <= 0 || w <= 0) return '';
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

function useArrowNav(count: number, active: number | null, setActive: (i: number | null) => void) {
  return (e: React.KeyboardEvent) => {
    if (!count) return;
    const cur = active ?? -1;
    let next: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = Math.min(count - 1, cur + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = Math.max(0, cur - 1);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = count - 1;
    else if (e.key === 'Escape') {
      setActive(null);
      return;
    }
    if (next !== null) {
      e.preventDefault();
      setActive(next);
    }
  };
}

/* ------------------------------------------------------------------ */
/* Tooltip, legend, live region                                        */
/* ------------------------------------------------------------------ */

export interface TipRow {
  color?: string;
  label: string;
  value: string;
}

function ChartTooltip({ x, y, width, title, rows }: { x: number; y: number; width: number; title: string; rows: TipRow[] }) {
  const half = 84;
  const left = Math.min(Math.max(x, half), Math.max(half, width - half));
  const below = y < 70;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-10 w-max max-w-[220px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs shadow-lg"
      style={{ left, top: y, transform: below ? 'translate(-50%, 14px)' : 'translate(-50%, calc(-100% - 10px))' }}
    >
      <p className="mb-1 font-semibold text-[var(--text-primary)]">{title}</p>
      <ul className="space-y-0.5">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center gap-2 text-[var(--text-secondary)]">
            {r.color && <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: r.color }} />}
            <span className="min-w-0 flex-1 truncate">{r.label}</span>
            <span className="font-semibold text-[var(--text-primary)] tabular-nums">{r.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LiveText({ text }: { text: string }) {
  return (
    <span className="sr-only" aria-live="polite">
      {text}
    </span>
  );
}

function tipText(title: string, rows: TipRow[]): string {
  return `${title}: ${rows.map((r) => `${r.label} ${r.value}`).join(', ')}`;
}

export function Legend({ items, variant = 'square' }: { items: { label: string; color: string }[]; variant?: 'square' | 'line' }) {
  return (
    <ul className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-secondary)]">
      {items.map((it) => (
        <li key={it.label} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={variant === 'line' ? 'h-0.5 w-3.5 rounded-full' : 'h-2.5 w-2.5 rounded-[3px]'}
            style={{ background: it.color }}
          />
          {it.label}
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Data table + chart panel                                            */
/* ------------------------------------------------------------------ */

export interface TableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right';
}

export interface DataTableSpec {
  /** Used as the CSV section name. */
  name: string;
  columns: TableColumn[];
  rows: Record<string, string | number>[];
}

export function DataTable({ table, links }: { table: DataTableSpec; links?: Record<number, string> }) {
  if (!table.rows.length) {
    return <p className="py-6 text-center text-xs text-[var(--text-muted)]">No rows for this range.</p>;
  }
  return (
    <div className="max-h-[360px] overflow-auto rounded-2xl border border-[var(--border-subtle)]" role="region" aria-label={`${table.name} table`} tabIndex={0}>
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">{table.name}</caption>
        <thead>
          <tr>
            {table.columns.map((c) => (
              <th key={c.key} scope="col" className={cx(thClass, c.align === 'right' && 'text-right')}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={i} className="last:[&>td]:border-b-0">
              {table.columns.map((c, ci) => (
                <td key={c.key} className={cx(tdClass, 'py-2 text-[13px] whitespace-nowrap', c.align === 'right' && 'text-right tabular-nums')}>
                  {ci === 0 && links?.[i] ? (
                    <Link href={links[i]} className="font-medium text-[var(--brand-primary)] hover:underline">
                      {row[c.key]}
                    </Link>
                  ) : (
                    row[c.key]
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ChartPanel({
  title,
  description,
  icon,
  table,
  legend,
  legendVariant,
  children,
  className,
  actions,
  empty,
}: {
  title: string;
  description?: React.ReactNode;
  icon?: LucideIcon;
  table?: DataTableSpec;
  legend?: { label: string; color: string }[];
  legendVariant?: 'square' | 'line';
  children: React.ReactNode;
  className?: string;
  actions?: React.ReactNode;
  /** Rendered instead of the chart (and the table toggle) when set. */
  empty?: React.ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Card className={cx('min-w-0', className)}>
      <CardHeader
        title={title}
        description={description}
        icon={icon}
        actions={
          (actions || (table && !empty)) && (
            <>
              {actions}
              {table && !empty && (
                <button
                  type="button"
                  aria-pressed={asTable}
                  onClick={() => setAsTable((v) => !v)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                >
                  {asTable ? <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" /> : <Table2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  {asTable ? 'View as chart' : 'View as table'}
                </button>
              )}
            </>
          )
        }
      />
      {empty ? (
        empty
      ) : asTable && table ? (
        <DataTable table={table} />
      ) : (
        <>
          {legend && legend.length > 1 && <Legend items={legend} variant={legendVariant} />}
          {children}
        </>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Shared axis frame                                                   */
/* ------------------------------------------------------------------ */

const M = { top: 14, right: 14, bottom: 26, left: 44 };

function YAxis({ ticks, y, width, format }: { ticks: number[]; y: (v: number) => number; width: number; format: (v: number) => string }) {
  return (
    <g aria-hidden="true">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? AXIS : GRID} strokeWidth={1} shapeRendering="crispEdges" />
          <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={INK_MUTED} style={{ fontVariantNumeric: 'tabular-nums' }}>
            {format(t)}
          </text>
        </g>
      ))}
    </g>
  );
}

function XLabels({ labels, x, height, plotW }: { labels: string[]; x: (i: number) => number; height: number; plotW: number }) {
  const step = labelStep(labels.length, plotW);
  return (
    <g aria-hidden="true">
      {labels.map((l, i) =>
        i % step === 0 ? (
          <text key={i} x={x(i)} y={height - 8} textAnchor="middle" fontSize={11} fill={INK_MUTED}>
            {l}
          </text>
        ) : null
      )}
    </g>
  );
}

function RefLine({ line: r, y, width }: { line: ReferenceLine; y: (v: number) => number; width: number }) {
  const yy = y(r.value);
  return (
    <g aria-hidden="true">
      <line x1={M.left} x2={width - M.right} y1={yy} y2={yy} stroke={INK_SECONDARY} strokeWidth={1.5} strokeDasharray="6 4" />
      <text x={width - M.right} y={yy - 5} textAnchor="end" fontSize={11} fontWeight={600} fill={INK_SECONDARY}>
        {r.label}
      </text>
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Line / area chart                                                   */
/* ------------------------------------------------------------------ */

export function LineChart({
  labels,
  titles,
  series,
  values,
  format,
  integer,
  area,
  reference,
  height = 240,
  ariaLabel,
}: {
  labels: string[];
  /** Full label per point for tooltips. */
  titles?: string[];
  series: SeriesDef[];
  values: Record<string, (number | null)[]>;
  format: (v: number) => string;
  integer?: boolean;
  area?: boolean;
  reference?: ReferenceLine;
  height?: number;
  ariaLabel: string;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const n = labels.length;
  const plotW = Math.max(10, width - M.left - M.right);
  const plotH = height - M.top - M.bottom;
  const maxVal = Math.max(reference?.value ?? 0, ...series.flatMap((s) => values[s.key].map((v) => v ?? 0)));
  const scale = niceScale(maxVal, 4, integer);
  const x = (i: number) => M.left + (n <= 1 ? plotW / 2 : (i * plotW) / (n - 1));
  const y = (v: number) => M.top + plotH - (v / scale.max) * plotH;
  const onKey = useArrowNav(n, active, setActive);

  const paths = useMemo(
    () =>
      series.map((s) => {
        let d = '';
        let a = '';
        let segStart: number | null = null;
        let prev: number | null = null;
        values[s.key].forEach((v, i) => {
          if (v === null) {
            if (segStart !== null && prev !== null) a += `L${x(prev)},${y(0)}Z`;
            segStart = null;
            return;
          }
          if (segStart === null) {
            d += `M${x(i)},${y(v)}`;
            a += `M${x(i)},${y(0)}L${x(i)},${y(v)}`;
            segStart = i;
          } else {
            d += `L${x(i)},${y(v)}`;
            a += `L${x(i)},${y(v)}`;
          }
          prev = i;
        });
        if (segStart !== null && prev !== null) a += `L${x(prev)},${y(0)}Z`;
        return { key: s.key, d, a };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- x/y derive from width/scale/n
    [series, values, width, scale.max, n, height]
  );

  const tipRows: TipRow[] =
    active === null ? [] : series.map((s) => ({ color: s.color, label: s.label, value: values[s.key][active] === null ? '—' : format(values[s.key][active]!) }));
  const tipTitle = active === null ? '' : titles?.[active] ?? labels[active];
  const tipY = active === null ? 0 : Math.min(...series.map((s) => y(values[s.key][active] ?? 0)));

  const handleMove = (e: React.PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left;
    const i = n <= 1 ? 0 : Math.round((px / box.width) * (n - 1));
    setActive(Math.max(0, Math.min(n - 1, i)));
  };

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="group"
          aria-roledescription="chart"
          aria-label={`${ariaLabel}. Use arrow keys to step through points.`}
          tabIndex={0}
          onKeyDown={onKey}
          onFocus={() => setActive((a) => a ?? n - 1)}
          onBlur={() => setActive(null)}
          className="block overflow-visible rounded-lg outline-offset-4"
        >
          <YAxis ticks={ticksFor(scale)} y={y} width={width} format={format} />
          {area &&
            paths.map((p, i) => <path key={`a-${p.key}`} d={p.a} fill={series[i].color} fillOpacity={0.1} stroke="none" />)}
          {reference && <RefLine line={reference} y={y} width={width} />}
          {paths.map((p, i) => (
            <path key={p.key} d={p.d} fill="none" stroke={series[i].color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {/* Lone points (no neighbours) still need a visible mark. */}
          {series.map((s) =>
            values[s.key].map((v, i) =>
              v !== null && (values[s.key][i - 1] ?? null) === null && (values[s.key][i + 1] ?? null) === null ? (
                <circle key={`${s.key}-${i}`} cx={x(i)} cy={y(v)} r={3} fill={s.color} />
              ) : null
            )
          )}
          <XLabels labels={labels} x={x} height={height} plotW={plotW} />
          {active !== null && (
            <g aria-hidden="true">
              <line x1={x(active)} x2={x(active)} y1={M.top} y2={M.top + plotH} stroke={AXIS} strokeWidth={1} />
              {series.map((s) => {
                const v = values[s.key][active];
                return v === null ? null : <circle key={s.key} cx={x(active)} cy={y(v)} r={4.5} fill={s.color} stroke={SURFACE} strokeWidth={2} />;
              })}
            </g>
          )}
          <rect
            x={M.left}
            y={M.top}
            width={plotW}
            height={plotH}
            fill="transparent"
            onPointerMove={handleMove}
            onPointerLeave={() => setActive(null)}
          />
        </svg>
      )}
      {active !== null && <ChartTooltip x={x(active)} y={tipY} width={width} title={tipTitle} rows={tipRows} />}
      <LiveText text={active === null ? '' : tipText(tipTitle, tipRows)} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Column chart (single, grouped or stacked)                           */
/* ------------------------------------------------------------------ */

export function ColumnChart({
  labels,
  titles,
  series,
  values,
  format,
  integer,
  stacked,
  reference,
  colorAt,
  valueLabels,
  height = 240,
  yMax,
  ariaLabel,
  extraTip,
}: {
  labels: string[];
  titles?: string[];
  series: SeriesDef[];
  values: Record<string, number[]>;
  format: (v: number) => string;
  integer?: boolean;
  stacked?: boolean;
  reference?: ReferenceLine;
  /** Per-column colour override (e.g. status-toned buckets). */
  colorAt?: (seriesKey: string, index: number) => string | undefined;
  /** Print the value on each column cap when there is room (single series). */
  valueLabels?: boolean;
  height?: number;
  yMax?: number;
  ariaLabel: string;
  /** Extra tooltip rows per column. */
  extraTip?: (index: number) => TipRow[];
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const n = labels.length;
  const k = series.length;
  const plotW = Math.max(10, width - M.left - M.right);
  const plotH = height - M.top - M.bottom;
  const totals = labels.map((_, i) => series.reduce((s, ser) => s + (values[ser.key][i] ?? 0), 0));
  const dataMax = stacked ? Math.max(0, ...totals) : Math.max(0, ...series.flatMap((s) => values[s.key]));
  const scale = niceScale(Math.max(dataMax, reference?.value ?? 0, yMax ?? 0), 4, integer);
  const band = plotW / Math.max(1, n);
  const y = (v: number) => M.top + plotH - (v / scale.max) * plotH;
  const cx0 = (i: number) => M.left + band * i + band / 2;
  const onKey = useArrowNav(n, active, setActive);

  const barW = stacked || k === 1 ? Math.min(24, band * 0.62) : Math.min(24, (band * 0.78 - 2 * (k - 1)) / k);
  const groupW = stacked || k === 1 ? barW : barW * k + 2 * (k - 1);

  const tipRows: TipRow[] =
    active === null
      ? []
      : [
          ...series.map((s) => ({
            color: colorAt?.(s.key, active) ?? s.color,
            label: s.label,
            value: format(values[s.key][active] ?? 0),
          })),
          ...(stacked && k > 1 ? [{ label: 'Total', value: format(totals[active]) }] : []),
          ...(extraTip?.(active) ?? []),
        ];
  const tipTitle = active === null ? '' : titles?.[active] ?? labels[active];
  const tipY = active === null ? 0 : y(stacked ? totals[active] : Math.max(...series.map((s) => values[s.key][active] ?? 0)));

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="group"
          aria-roledescription="chart"
          aria-label={`${ariaLabel}. Use arrow keys to step through columns.`}
          tabIndex={0}
          onKeyDown={onKey}
          onFocus={() => setActive((a) => a ?? 0)}
          onBlur={() => setActive(null)}
          className="block overflow-visible rounded-lg outline-offset-4"
        >
          <YAxis ticks={ticksFor(scale)} y={y} width={width} format={format} />
          {active !== null && (
            <rect x={M.left + band * active} y={M.top} width={band} height={plotH} fill="var(--bg-muted)" opacity={0.7} rx={6} aria-hidden="true" />
          )}
          <g aria-hidden="true">
            {labels.map((_, i) => {
              const left = cx0(i) - groupW / 2;
              if (stacked) {
                let base = 0;
                const visible = series.filter((s) => (values[s.key][i] ?? 0) > 0);
                return (
                  <g key={i}>
                    {visible.map((s, si) => {
                      const v = values[s.key][i] ?? 0;
                      const yTop = y(base + v);
                      const yBottom = y(base) - (si > 0 ? 2 : 0);
                      base += v;
                      const h = Math.max(0, yBottom - yTop);
                      const isTop = si === visible.length - 1;
                      const fill = colorAt?.(s.key, i) ?? s.color;
                      return isTop ? (
                        <path key={s.key} d={columnPath(left, yTop, barW, h)} fill={fill} />
                      ) : (
                        <rect key={s.key} x={left} y={yTop} width={barW} height={h} fill={fill} />
                      );
                    })}
                  </g>
                );
              }
              return (
                <g key={i}>
                  {series.map((s, si) => {
                    const v = values[s.key][i] ?? 0;
                    const xx = left + si * (barW + 2);
                    const yTop = y(v);
                    return <path key={s.key} d={columnPath(xx, yTop, barW, y(0) - yTop)} fill={colorAt?.(s.key, i) ?? s.color} />;
                  })}
                </g>
              );
            })}
          </g>
          {valueLabels && k === 1 && (
            <g aria-hidden="true">
              {labels.map((_, i) => {
                const v = values[series[0].key][i] ?? 0;
                const text = format(v);
                if (band < text.length * 6.5 + 6) return null;
                return (
                  <text key={i} x={cx0(i)} y={y(v) - 6} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--text-primary)" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {text}
                  </text>
                );
              })}
            </g>
          )}
          {reference && <RefLine line={reference} y={y} width={width} />}
          <XLabels labels={labels} x={cx0} height={height} plotW={plotW} />
          <g>
            {labels.map((_, i) => (
              <rect
                key={i}
                x={M.left + band * i}
                y={M.top}
                width={band}
                height={plotH}
                fill="transparent"
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(null)}
              />
            ))}
          </g>
        </svg>
      )}
      {active !== null && <ChartTooltip x={cx0(active)} y={tipY} width={width} title={tipTitle} rows={tipRows} />}
      <LiveText text={active === null ? '' : tipText(tipTitle, tipRows)} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Horizontal bar list (HTML — labels never collide)                   */
/* ------------------------------------------------------------------ */

export interface HBarRow {
  key: string;
  label: string;
  value: number;
  display: string;
  sub?: string;
  href?: string;
  color?: string;
}

export function HBarList({
  rows,
  max,
  reference,
  color = 'var(--viz-1)',
  ariaLabel,
}: {
  rows: HBarRow[];
  max?: number;
  reference?: ReferenceLine;
  color?: string;
  ariaLabel: string;
}) {
  const top = Math.max(max ?? 0, reference?.value ?? 0, ...rows.map((r) => r.value)) || 1;
  return (
    <div>
      <ul aria-label={ariaLabel} className="space-y-3">
        {rows.map((r) => {
          const pct = Math.max(0, Math.min(100, (r.value / top) * 100));
          return (
            <li key={r.key} className="min-w-0">
              <div className="mb-1 flex items-baseline justify-between gap-3 text-xs">
                {r.href ? (
                  <Link href={r.href} className="min-w-0 truncate font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline">
                    {r.label}
                  </Link>
                ) : (
                  <span className="min-w-0 truncate font-semibold text-[var(--text-primary)]">{r.label}</span>
                )}
                <span className="shrink-0 font-semibold text-[var(--text-primary)] tabular-nums">{r.display}</span>
              </div>
              <div className="relative h-2.5 w-full" aria-hidden="true">
                <div className="absolute inset-0 rounded-[4px] bg-[var(--bg-muted)]" />
                <div
                  className="absolute inset-y-0 left-0 rounded-r-[4px]"
                  style={{ width: `${pct}%`, minWidth: r.value > 0 ? 3 : 0, background: r.color ?? color }}
                />
                {reference && (
                  <div
                    className="absolute -inset-y-1 border-l-[1.5px] border-dashed border-[var(--text-secondary)]"
                    style={{ left: `${Math.min(100, (reference.value / top) * 100)}%` }}
                  />
                )}
              </div>
              {r.sub && <p className="mt-1 truncate text-[11px] text-[var(--text-muted)]">{r.sub}</p>}
            </li>
          );
        })}
      </ul>
      {reference && (
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
          <span aria-hidden="true" className="inline-block h-3 border-l-[1.5px] border-dashed border-[var(--text-secondary)]" />
          {reference.label}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Heatmap                                                             */
/* ------------------------------------------------------------------ */

export function Heatmap({
  rows,
  cols,
  value,
  format,
  ariaLabel,
}: {
  rows: { key: string; label: string; title: string }[];
  cols: { key: string; label: string; title: string }[];
  value: (rowKey: string, colKey: string) => number;
  format: (v: number) => string;
  ariaLabel: string;
}) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const labelW = 40;
  const top = 20;
  const cellH = 28;
  const gap = 2;
  const cellW = Math.max(8, (width - labelW) / Math.max(1, cols.length));
  const height = top + rows.length * (cellH + gap);
  const max = Math.max(1, ...rows.flatMap((r) => cols.map((c) => value(r.key, c.key))));
  const total = rows.length * cols.length;
  const colStep = cellW < 34 ? Math.ceil(34 / cellW) : 1;

  const fill = (v: number) =>
    v <= 0 ? 'var(--bg-muted)' : `color-mix(in oklab, var(--viz-1) ${Math.round(18 + 82 * (v / max))}%, var(--bg-surface))`;

  const onKey = (e: React.KeyboardEvent) => {
    const cur = active ?? 0;
    const r = Math.floor(cur / cols.length);
    const c = cur % cols.length;
    let next: number | null = null;
    if (e.key === 'ArrowRight') next = r * cols.length + Math.min(cols.length - 1, c + 1);
    else if (e.key === 'ArrowLeft') next = r * cols.length + Math.max(0, c - 1);
    else if (e.key === 'ArrowDown') next = Math.min(rows.length - 1, r + 1) * cols.length + c;
    else if (e.key === 'ArrowUp') next = Math.max(0, r - 1) * cols.length + c;
    else if (e.key === 'Home') next = r * cols.length;
    else if (e.key === 'End') next = r * cols.length + cols.length - 1;
    else if (e.key === 'Escape') setActive(null);
    if (next !== null) {
      e.preventDefault();
      setActive(next);
    }
  };

  const ar = active === null ? null : rows[Math.floor(active / cols.length)];
  const ac = active === null ? null : cols[active % cols.length];
  const tipTitle = ar && ac ? `${ar.title} · ${ac.title}` : '';
  const tipRows: TipRow[] = ar && ac ? [{ label: 'Bookings', value: format(value(ar.key, ac.key)) }] : [];

  return (
    <div>
      <div ref={ref} className="relative w-full" style={{ height }}>
        {width > 0 && total > 0 && (
          <svg
            width={width}
            height={height}
            role="group"
            aria-roledescription="heatmap"
            aria-label={`${ariaLabel}. Use arrow keys to move between cells.`}
            tabIndex={0}
            onKeyDown={onKey}
            onFocus={() => setActive((a) => a ?? 0)}
            onBlur={() => setActive(null)}
            className="block overflow-visible rounded-lg outline-offset-4"
          >
            <g aria-hidden="true">
              {cols.map((c, ci) =>
                ci % colStep === 0 ? (
                  <text key={c.key} x={labelW + ci * cellW + cellW / 2} y={12} textAnchor="middle" fontSize={11} fill={INK_MUTED}>
                    {c.label}
                  </text>
                ) : null
              )}
              {rows.map((r, ri) => (
                <text key={r.key} x={0} y={top + ri * (cellH + gap) + cellH / 2} dy="0.32em" fontSize={11} fill={INK_MUTED}>
                  {r.label}
                </text>
              ))}
            </g>
            {rows.map((r, ri) =>
              cols.map((c, ci) => {
                const idx = ri * cols.length + ci;
                const v = value(r.key, c.key);
                return (
                  <rect
                    key={`${r.key}-${c.key}`}
                    x={labelW + ci * cellW + gap / 2}
                    y={top + ri * (cellH + gap)}
                    width={Math.max(1, cellW - gap)}
                    height={cellH}
                    rx={4}
                    fill={fill(v)}
                    stroke={active === idx ? 'var(--text-primary)' : 'none'}
                    strokeWidth={active === idx ? 2 : 0}
                    onPointerEnter={() => setActive(idx)}
                    onPointerLeave={() => setActive(null)}
                  />
                );
              })
            )}
          </svg>
        )}
        {active !== null && ar && ac && (
          <ChartTooltip
            x={labelW + (active % cols.length) * cellW + cellW / 2}
            y={top + Math.floor(active / cols.length) * (cellH + gap)}
            width={width}
            title={tipTitle}
            rows={tipRows}
          />
        )}
        <LiveText text={active === null ? '' : tipText(tipTitle, tipRows)} />
      </div>
      <div className="mt-3 flex items-center justify-end gap-2 text-[11px] text-[var(--text-muted)]" aria-hidden="true">
        <span>Fewer</span>
        <span
          className="h-2.5 w-28 rounded-[3px]"
          style={{ background: 'linear-gradient(90deg, color-mix(in oklab, var(--viz-1) 18%, var(--bg-surface)), var(--viz-1))' }}
        />
        <span>More (max {format(max)})</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Proportion bar (part-to-whole)                                      */
/* ------------------------------------------------------------------ */

export function ProportionBar({
  items,
  format = (v) => v.toLocaleString('en-IN'),
  ariaLabel,
}: {
  items: { key: string; label: string; value: number; color: string }[];
  format?: (v: number) => string;
  ariaLabel: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const total = items.reduce((s, i) => s + i.value, 0);
  const pct = (v: number) => (total ? (v / total) * 100 : 0);
  const pctText = (v: number) => `${Math.round(pct(v))}%`;
  return (
    <div>
      <div className="flex h-4 w-full gap-[2px] overflow-hidden rounded-[4px]" role="img" aria-label={`${ariaLabel}: ${items.map((i) => `${i.label} ${format(i.value)} (${pctText(i.value)})`).join(', ')}`}>
        {total === 0 && <div className="h-full w-full bg-[var(--bg-muted)]" />}
        {items
          .filter((i) => i.value > 0)
          .map((i) => (
            <div
              key={i.key}
              className="h-full transition-opacity"
              style={{ width: `${pct(i.value)}%`, background: i.color, opacity: active && active !== i.key ? 0.45 : 1 }}
              onPointerEnter={() => setActive(i.key)}
              onPointerLeave={() => setActive(null)}
            />
          ))}
      </div>
      <ul className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2" aria-label={`${ariaLabel} legend`}>
        {items.map((i) => (
          <li
            key={i.key}
            className={cx('flex items-center gap-2 rounded-lg px-1.5 py-0.5 text-xs transition', active === i.key && 'bg-[var(--bg-muted)]')}
            onPointerEnter={() => setActive(i.key)}
            onPointerLeave={() => setActive(null)}
          >
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: i.color }} />
            <span className="min-w-0 flex-1 truncate text-[var(--text-secondary)]">{i.label}</span>
            <span className="font-semibold text-[var(--text-primary)] tabular-nums">{format(i.value)}</span>
            <span className="w-10 text-right text-[var(--text-muted)] tabular-nums">{pctText(i.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sparkline                                                           */
/* ------------------------------------------------------------------ */

export function Sparkline({ values, color = 'var(--viz-1)', height = 28 }: { values: (number | null)[]; color?: string; height?: number }) {
  const pts = values.map((v, i) => ({ v, i })).filter((p): p is { v: number; i: number } => p.v !== null);
  if (pts.length < 2) return <div style={{ height }} aria-hidden="true" />;
  const max = Math.max(...pts.map((p) => p.v));
  const min = Math.min(0, ...pts.map((p) => p.v));
  const span = max - min || 1;
  const n = values.length - 1 || 1;
  const xs = (i: number) => (i / n) * 100;
  const d = pts.map((p, idx) => `${idx ? 'L' : 'M'}${xs(p.i)},${2 + (1 - (p.v - min) / span) * (height - 4)}`).join('');
  return (
    <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="block w-full" style={{ height }} aria-hidden="true">
      <path d={`${d}L${xs(pts[pts.length - 1].i)},${height}L${xs(pts[0].i)},${height}Z`} fill={color} fillOpacity={0.1} stroke="none" />
      <path d={d} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
