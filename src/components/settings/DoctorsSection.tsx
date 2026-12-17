'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, ChevronRight, Globe, Search, Stethoscope, UserPlus } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { Avatar, Card, EmptyState, Pill, Segmented, cx } from '@/components/ui/primitives';
import { ONBOARDING_STATUS_META } from '@/lib/onboarding';
import { WEEKDAY_SHORT } from '@/lib/dates';
import { Doctor } from '@/types/clinic';
import { SectionIntro } from './shared';

type Filter = 'all' | 'active' | 'onboarding' | 'inactive';

function workingDaysLabel(d: Doctor) {
  const days = d.availability.filter((a) => a.enabled).map((a) => a.weekday);
  if (!days.length) return 'No weekly hours';
  return [1, 2, 3, 4, 5, 6, 0].filter((x) => days.includes(x)).map((x) => WEEKDAY_SHORT[x]).join(' ');
}

export function DoctorsSection() {
  const { allDoctors, permissions } = useClinic();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');

  const counts = useMemo(
    () => ({
      all: allDoctors.length,
      active: allDoctors.filter((d) => d.onboardingStatus === 'active').length,
      onboarding: allDoctors.filter((d) => d.onboardingStatus === 'invited' || d.onboardingStatus === 'profile_pending').length,
      inactive: allDoctors.filter((d) => d.onboardingStatus === 'inactive').length,
    }),
    [allDoctors]
  );

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allDoctors
      .filter((d) => {
        if (filter === 'active') return d.onboardingStatus === 'active';
        if (filter === 'onboarding') return d.onboardingStatus === 'invited' || d.onboardingStatus === 'profile_pending';
        if (filter === 'inactive') return d.onboardingStatus === 'inactive';
        return true;
      })
      .filter((d) => !q || `${d.name} ${d.specialty} ${d.room}`.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [allDoctors, filter, query]);

  return (
    <div className="space-y-5">
      <SectionIntro
        title="Doctors & availability"
        description="Profiles, weekly hours, leave and booking limits are managed on each doctor’s page."
        actions={
          permissions.canManageDoctors ? (
            <Link href="/doctors/onboard" className="btn-primary h-10 px-4 text-sm">
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Onboard doctor
            </Link>
          ) : undefined
        }
      />

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Segmented<Filter>
            label="Filter doctors"
            size="sm"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All', count: counts.all },
              { value: 'active', label: 'Active', count: counts.active },
              { value: 'onboarding', label: 'Onboarding', count: counts.onboarding },
              { value: 'inactive', label: 'Inactive', count: counts.inactive },
            ]}
          />
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
            <input
              type="search"
              className="field pl-9"
              placeholder="Search name or specialty"
              aria-label="Search doctors"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {list.length === 0 ? (
          <EmptyState icon={Stethoscope} title="No doctors match" description="Try another filter or search term." compact />
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl border border-[var(--border-subtle)]">
            {list.map((d) => {
              const meta = ONBOARDING_STATUS_META[d.onboardingStatus];
              return (
                <li key={d.id}>
                  <Link
                    href={`/doctors/${d.id}`}
                    className="group flex items-center gap-3 px-4 py-3 transition hover:bg-[var(--bg-muted)]"
                  >
                    <Avatar name={d.name} src={d.avatarUrl} size={40} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="truncate text-sm font-semibold text-[var(--text-primary)]">{d.name}</span>
                        <span className={cx('inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold', meta.className)}>
                          {meta.label}
                        </span>
                        {d.registrationVerified && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--brand-primary)]">
                            <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            Verified
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                        {d.specialty || 'Specialty not set'}
                        {d.room ? ` · ${d.room}` : ''}
                      </p>
                    </div>
                    <div className="hidden shrink-0 flex-col items-end gap-1 text-right md:flex">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">{workingDaysLabel(d)}</span>
                      <span className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                        {d.slotMinutes} min slots · max {d.maxDailyAppointments}/day
                        {d.acceptsOnlineBooking && (
                          <Pill tone="sky" className="ml-1">
                            <Globe className="h-3 w-3" aria-hidden="true" />
                            Online
                          </Pill>
                        )}
                      </span>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
