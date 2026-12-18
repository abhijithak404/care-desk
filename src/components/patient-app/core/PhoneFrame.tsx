'use client';

import React from 'react';
import { usePatientApp } from './PatientAppContext';
import { cx } from './ui';

export const PHONE_W = 390;
export const PHONE_H = 844;

/**
 * iPhone-sized device frame (390 × 844 points). Applies the patient app's
 * theme classes so everything inside uses the --pa-* tokens.
 */
export function PhoneFrame({
  children,
  scale = 1,
  theme,
  className,
  label,
}: {
  children: React.ReactNode;
  scale?: number;
  /** Force a theme (gallery dark-mode frames); defaults to the user's setting. */
  theme?: 'light' | 'dark';
  className?: string;
  label?: string;
}) {
  const { prefs } = usePatientApp();
  const dark = theme ? theme === 'dark' : prefs.theme === 'dark';
  const bezel = 12;
  return (
    <div
      className={cx('relative shrink-0', className)}
      style={{ width: (PHONE_W + bezel * 2) * scale, height: (PHONE_H + bezel * 2) * scale }}
      role="group"
      aria-label={label ?? 'Patient app preview'}
    >
      <div
        className="absolute left-0 top-0 origin-top-left rounded-[60px] bg-[#0c1715] p-[12px] shadow-[0_30px_80px_-20px_rgba(8,30,27,0.55),inset_0_0_0_2px_#2a3a37]"
        style={{ width: PHONE_W + bezel * 2, height: PHONE_H + bezel * 2, transform: `scale(${scale})` }}
      >
        <div
          className={cx(
            'pa relative h-full w-full overflow-hidden rounded-[48px]',
            dark && 'pa-dark',
            prefs.highContrast && 'pa-hc',
            prefs.boldText && 'pa-bold',
            prefs.reduceMotion && 'pa-reduce-motion'
          )}
          style={{ width: PHONE_W, height: PHONE_H }}
        >
          {children}
          {/* Dynamic island */}
          <div className="pointer-events-none absolute left-1/2 top-[11px] z-[70] h-[34px] w-[122px] -translate-x-1/2 rounded-full bg-black" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
