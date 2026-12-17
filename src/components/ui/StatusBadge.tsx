'use client';

import React from 'react';
import {
  CalendarSync,
  Check,
  CheckCircle2,
  Clock,
  Hourglass,
  Stethoscope,
  UserX,
  XCircle,
} from 'lucide-react';
import { AppointmentStatus } from '@/types/clinic';
import { STATUS_META } from '@/lib/permissions';

const ICON_MAP = {
  clock: Clock,
  'check-circle': CheckCircle2,
  hourglass: Hourglass,
  stethoscope: Stethoscope,
  check: Check,
  'user-x': UserX,
  'x-circle': XCircle,
  'calendar-sync': CalendarSync,
};

export function StatusBadge({
  status,
  compact = false,
}: {
  status: AppointmentStatus;
  compact?: boolean;
}) {
  const meta = STATUS_META[status];
  const Icon = ICON_MAP[meta.iconName];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
    >
      <Icon className={compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
