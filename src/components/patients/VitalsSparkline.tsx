'use client';

import React, { useId, useState } from 'react';
import { formatDateMedium } from '@/lib/dates';

export interface SparkPoint {
  date: string;
  value: number;
}

const W = 180;
const H = 48;
const PAD_X = 5;
const PAD_Y = 6;

/**
 * Single-series trend line: 2px brand line, end-point marker, per-point hover /
 * focus readout, and a screen-reader table of the readings.
 */
export function VitalsSparkline({
  label,
  unit,
  points,
  digits = 0,
}: {
  label: string;
  unit: string;
  points: SparkPoint[];
  digits?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const descId = useId();
  const fmt = (v: number) => v.toFixed(digits);

  if (points.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
        <p className="text-xs font-semibold text-[var(--text-secondary)]">{label}</p>
        <p className="mt-3 text-xs text-[var(--text-muted)]">No readings yet</p>
      </div>
    );
  }

  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = points.length > 1 ? (W - PAD_X * 2) / (points.length - 1) : 0;
  const xy = points.map((p, i) => ({
    x: points.length > 1 ? PAD_X + i * step : W / 2,
    y: PAD_Y + (1 - (p.value - min) / span) * (H - PAD_Y * 2),
  }));
  const path = xy.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const shown = hover ?? points.length - 1;
  const first = points[0].value;
  const last = points[points.length - 1].value;
  const delta = last - first;

  return (
    <figure className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--text-secondary)]">{label}</span>
        {points.length > 1 && (
          <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
            {delta === 0 ? 'No change' : `${delta > 0 ? '+' : '−'}${fmt(Math.abs(delta))} ${unit}`}
          </span>
        )}
      </figcaption>
      <p className="mt-1 text-lg font-bold tracking-tight text-[var(--text-primary)] tabular-nums" aria-live="polite">
        {fmt(points[shown].value)}
        <span className="ml-1 text-xs font-medium text-[var(--text-muted)]">{unit}</span>
        <span className="ml-2 text-[11px] font-medium text-[var(--text-muted)]">{formatDateMedium(points[shown].date)}</span>
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-1 h-12 w-full overflow-visible"
        preserveAspectRatio="none"
        role="img"
        aria-labelledby={descId}
        onMouseLeave={() => setHover(null)}
      >
        <line x1={0} x2={W} y1={H - 1} y2={H - 1} stroke="var(--border-subtle)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        <path d={path} fill="none" stroke="var(--brand-primary)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {hover !== null && (
          <line x1={xy[hover].x} x2={xy[hover].x} y1={0} y2={H} stroke="var(--border-strong)" strokeWidth={1} strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
        )}
        {xy.map((p, i) =>
          i === shown ? (
            <circle key={i} cx={p.x} cy={p.y} r={3.5} fill="var(--brand-primary)" stroke="var(--bg-canvas)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          ) : null
        )}
        {xy.map((p, i) => (
          <rect
            key={`hit-${i}`}
            x={points.length > 1 ? Math.max(0, p.x - step / 2) : 0}
            y={0}
            width={points.length > 1 ? step : W}
            height={H}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
          />
        ))}
      </svg>
      <table className="sr-only">
        <caption id={descId}>
          {label} trend, {points.length} readings, from {fmt(first)} to {fmt(last)} {unit}
        </caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.date}>
              <th scope="row">{formatDateMedium(p.date)}</th>
              <td>
                {fmt(p.value)} {unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
