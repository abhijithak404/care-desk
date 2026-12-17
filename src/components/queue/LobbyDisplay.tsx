'use client';

/**
 * Lobby TV screen: tokens and masked names only, large type, high contrast.
 * Renders without the app shell; it still needs a signed-in staff session.
 */
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Clock, Maximize, Megaphone, Minimize, ShieldCheck, Stethoscope } from 'lucide-react';
import { useClinic } from '@/context/ClinicContext';
import { cx } from '@/components/ui/primitives';
import { formatDateLong } from '@/lib/dates';
import { BoardItem, buildColumns, maskName } from './queue-model';
import { useNow } from './useNow';

const TICKER_CSS = `
@keyframes cd-lobby-ticker { from { transform: translateX(0); } to { transform: translateX(-50%); } }
.cd-lobby-ticker { animation: cd-lobby-ticker var(--cd-ticker-duration, 60s) linear infinite; }
@media (prefers-reduced-motion: reduce) { .cd-lobby-ticker { animation: none; } }
`;

export function LobbyDisplay() {
  const { user, hydrated, doctors, queue, todayAppointments, settings, today } = useClinic();
  const now = useNow(1000);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const columns = useMemo(() => buildColumns(todayAppointments, queue, doctors), [todayAppointments, queue, doctors]);

  const activeDoctors = useMemo(
    () =>
      doctors.filter(
        (d) =>
          d.status !== 'off_duty' ||
          columns.waiting.some((w) => w.doctorId === d.id) ||
          columns.consult.some((c) => c.doctorId === d.id)
      ),
    [columns, doctors]
  );

  const notices = useMemo(() => {
    const list: string[] = [];
    doctors
      .filter((d) => d.delayMinutes > 0)
      .forEach((d) => list.push(`${d.name} (${d.room}) is running about ${d.delayMinutes} min late. Thank you for your patience.`));
    list.push('Please keep your token number handy. We’ll show it here when it’s your turn.');
    list.push('Running late or need to leave? Let the front desk know so we can keep your place.');
    if (settings.phone) list.push(`Questions? Ask at the front desk or call ${settings.phone}.`);
    if (settings.tagline) list.push(settings.tagline);
    return list;
  }, [doctors, settings.phone, settings.tagline]);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      /* Browser refused (e.g. not user-initiated); nothing to do. */
    }
  };

  if (!hydrated) {
    return (
      <div className="flex min-h-screen flex-1 items-center justify-center bg-[var(--brand-deep)]" aria-busy="true" aria-label="Loading">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-white/15 border-t-teal-300" />
      </div>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-screen flex-1 items-center justify-center bg-[var(--brand-deep)] p-6 text-white">
        <div className="max-w-sm text-center">
          <ShieldCheck className="mx-auto mb-4 h-10 w-10 text-teal-300" aria-hidden="true" />
          <h1 className="text-2xl font-bold tracking-tight">Sign in to show the lobby display</h1>
          <p className="mt-2 text-sm text-white/70">For patient privacy, the waiting room screen needs a signed-in staff account.</p>
          <Link href="/login" className="btn-primary mt-6 h-11 px-5 text-sm">
            Go to sign in
          </Link>
        </div>
      </main>
    );
  }

  const d = new Date(now);
  const clock = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const seconds = String(d.getSeconds()).padStart(2, '0');
  const tickerText = notices.join('   •   ');

  return (
    <main className="flex min-h-screen flex-1 flex-col bg-[var(--brand-deep)] text-white">
      <style>{TICKER_CSS}</style>

      {/* Header */}
      <header className="flex flex-wrap items-center gap-4 border-b border-white/10 px-6 py-5 lg:px-10">
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-400/15 text-teal-300">
            <Stethoscope className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold tracking-tight lg:text-3xl">{settings.name}</h1>
            <p className="truncate text-sm text-white/60">{formatDateLong(today)}</p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-4">
          <p className="text-right font-semibold tabular-nums">
            <span className="text-4xl tracking-tight lg:text-5xl">{clock}</span>
            <span className="ml-1 align-top text-base text-white/40">{seconds}</span>
          </p>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 text-white/70 transition hover:bg-white/10 hover:text-white"
            aria-label={fullscreen ? 'Exit full screen' : 'Enter full screen'}
            title={fullscreen ? 'Exit full screen' : 'Full screen'}
          >
            {fullscreen ? <Minimize className="h-5 w-5" aria-hidden="true" /> : <Maximize className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </header>

      {/* Doctor panels */}
      <div className="flex-1 px-6 py-6 lg:px-10 lg:py-8">
        {activeDoctors.length === 0 ? (
          <div className="flex h-full min-h-[40vh] flex-col items-center justify-center text-center">
            <Clock className="mb-4 h-12 w-12 text-teal-300" aria-hidden="true" />
            <p className="text-3xl font-bold">No clinics running right now</p>
            <p className="mt-2 text-lg text-white/60">Please check with the front desk.</p>
          </div>
        ) : (
          <div
            className={cx(
              'grid gap-6',
              activeDoctors.length === 1 ? 'mx-auto max-w-3xl' : 'md:grid-cols-2',
              activeDoctors.length >= 3 && '2xl:grid-cols-3'
            )}
            aria-live="polite"
          >
            {activeDoctors.map((doc) => {
              const serving = columns.consult.find((c) => c.doctorId === doc.id);
              const next = columns.waiting.filter((w) => w.doctorId === doc.id).slice(0, 3);
              return (
                <section
                  key={doc.id}
                  aria-label={`${doc.name}, ${doc.room}`}
                  className="flex min-w-0 flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.04]"
                >
                  <div className="flex items-center gap-3 px-6 pt-5">
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-xl font-bold lg:text-2xl">{doc.name}</h2>
                      <p className="truncate text-sm text-white/60">{doc.specialty}</p>
                    </div>
                    <span className="shrink-0 rounded-2xl bg-white/10 px-4 py-2 text-lg font-bold lg:text-xl">{doc.room}</span>
                  </div>

                  {doc.delayMinutes > 0 && (
                    <div className="mx-6 mt-4 flex items-center gap-2.5 rounded-2xl bg-amber-400/15 px-4 py-3 text-base font-semibold text-amber-200">
                      <Megaphone className="h-5 w-5 shrink-0" aria-hidden="true" />
                      Running about {doc.delayMinutes} min late
                    </div>
                  )}

                  <div className="mx-6 mt-4 rounded-3xl bg-teal-400/10 px-6 py-5 ring-1 ring-teal-300/30">
                    <p className="text-sm font-semibold tracking-widest text-teal-300 uppercase">Now serving</p>
                    {serving ? (
                      <div className="mt-1 flex flex-wrap items-baseline gap-x-4">
                        <span className="font-mono text-6xl font-bold tracking-tight tabular-nums lg:text-7xl">{serving.tokenNo}</span>
                        <span className="text-xl text-white/80">{maskName(serving.patientName)}</span>
                      </div>
                    ) : (
                      <p className="mt-2 text-3xl font-semibold text-white/50">Please wait</p>
                    )}
                  </div>

                  <div className="flex-1 px-6 pt-4 pb-6">
                    <p className="mb-2 text-sm font-semibold tracking-widest text-white/50 uppercase">Up next</p>
                    {next.length === 0 ? (
                      <p className="text-lg text-white/40">No one waiting</p>
                    ) : (
                      <ol className="space-y-2">
                        {next.map((w: BoardItem, i) => (
                          <li
                            key={w.key}
                            className={cx(
                              'flex items-center gap-4 rounded-2xl px-4 py-3',
                              i === 0 ? 'bg-white/10' : 'bg-white/[0.04]'
                            )}
                          >
                            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-bold tabular-nums">
                              {i + 1}
                            </span>
                            <span className="font-mono text-3xl font-bold tabular-nums">{w.tokenNo}</span>
                            <span className="ml-auto truncate text-lg text-white/70">{maskName(w.patientName)}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* Ticker */}
      <footer className="flex items-center gap-4 overflow-hidden border-t border-white/10 bg-black/20 py-3">
        <span className="z-10 ml-6 inline-flex shrink-0 items-center gap-1.5 rounded-full bg-teal-400/15 px-3 py-1 text-xs font-bold tracking-widest text-teal-300 uppercase lg:ml-10">
          <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
          Notices
        </span>
        <div className="min-w-0 flex-1 overflow-hidden">
          <p className="sr-only">{tickerText}</p>
          <div
            aria-hidden="true"
            className="cd-lobby-ticker flex w-max text-lg whitespace-nowrap text-white/80"
            style={{ ['--cd-ticker-duration' as string]: `${Math.max(30, tickerText.length / 4)}s` }}
          >
            <span className="pr-16">{tickerText}</span>
            <span className="pr-16">{tickerText}</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
