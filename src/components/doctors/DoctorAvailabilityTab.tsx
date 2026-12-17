'use client';

import React, { useEffect, useState } from 'react';
import { CalendarRange, Clock, Lock } from 'lucide-react';
import { Card, CardHeader, FieldLabel, cx } from '@/components/ui/primitives';
import { useClinic } from '@/context/ClinicContext';
import { Doctor } from '@/types/clinic';
import { AvailabilityEditor } from './AvailabilityEditor';
import { ExceptionsEditor } from './ExceptionsEditor';
import { UpcomingLeave } from './TimeOffControls';
import { SLOT_LENGTHS, normalizeWeek, validateAvailability } from './doctorUtils';

export function DoctorAvailabilityTab({ doctor, isAdmin, isSelf }: { doctor: Doctor; isAdmin: boolean; isSelf: boolean }) {
  const { updateDoctor } = useClinic();
  const [week, setWeek] = useState(() => normalizeWeek(doctor.availability));
  const [slot, setSlot] = useState(doctor.slotMinutes);
  const [showErrors, setShowErrors] = useState(false);

  const savedWeek = JSON.stringify(normalizeWeek(doctor.availability));
  const dirty = JSON.stringify(week) !== savedWeek || slot !== doctor.slotMinutes;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const save = () => {
    const v = validateAvailability(week);
    if (v.general || Object.keys(v.days).length) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    const clean = week.map((r) =>
      r.breakStart && r.breakEnd ? r : { weekday: r.weekday, enabled: r.enabled, start: r.start, end: r.end }
    );
    updateDoctor(doctor.id, { availability: clean, slotMinutes: slot }, `Updated weekly hours for ${doctor.name}`);
  };

  const exceptionTypes = isAdmin ? (['leave', 'extra', 'modified'] as const) : isSelf ? (['leave'] as const) : ([] as const);

  return (
    <div className="space-y-5">
      <UpcomingLeave doctorId={doctor.id} />
      <Card>
        <CardHeader
          icon={Clock}
          title="Weekly hours"
          description="Slots are generated from these hours, minus breaks, holidays and exceptions."
          actions={
            !isAdmin && (
              <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                {isSelf ? 'Ask the clinic admin to change your hours' : 'Read only'}
              </span>
            )
          }
        />
        {isAdmin ? (
          <>
            <AvailabilityEditor value={week} onChange={setWeek} showErrors={showErrors} />
            <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <FieldLabel htmlFor="slot-length">Slot length</FieldLabel>
                <select id="slot-length" className="field w-40" value={slot} onChange={(e) => setSlot(Number(e.target.value))}>
                  {SLOT_LENGTHS.map((m) => (
                    <option key={m} value={m}>
                      {m} minutes
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {dirty && <span className="text-xs font-medium text-amber-700 dark:text-amber-300">Unsaved changes</span>}
                <button
                  type="button"
                  className="btn-secondary h-10 px-4 text-sm"
                  disabled={!dirty}
                  onClick={() => {
                    setWeek(normalizeWeek(doctor.availability));
                    setSlot(doctor.slotMinutes);
                    setShowErrors(false);
                  }}
                >
                  Discard
                </button>
                <button type="button" className={cx('btn-primary h-10 px-4 text-sm')} disabled={!dirty} onClick={save}>
                  Save hours
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <AvailabilityEditor value={doctor.availability} readOnly />
            <p className="mt-3 text-xs text-[var(--text-secondary)]">
              Slot length <strong className="text-[var(--text-primary)]">{doctor.slotMinutes} minutes</strong>
            </p>
          </>
        )}
      </Card>

      <Card>
        <CardHeader
          icon={CalendarRange}
          title="Exceptions"
          description={
            isAdmin
              ? 'Leave, extra sessions and one-off hours for specific dates.'
              : isSelf
                ? 'Add leave for days you can’t work. The front desk is told about any patients to move.'
                : 'Leave, extra sessions and one-off hours.'
          }
        />
        <ExceptionsEditor
          doctor={doctor}
          allowedTypes={[...exceptionTypes]}
          canRemove={(exc) => isAdmin || (isSelf && exc.type === 'leave')}
        />
      </Card>
    </div>
  );
}
