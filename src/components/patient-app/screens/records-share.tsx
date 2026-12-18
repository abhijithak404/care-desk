'use client';

/** D2 · Share records (with biometric confirm), shares & access log, health log. */

import React, { useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  CircleCheck,
  Clock,
  Copy,
  Droplet,
  Eye,
  Info,
  Link2,
  Mail,
  NotebookPen,
  Plus,
  Scale,
  ScanFace,
  Send,
  Share2,
  ShieldCheck,
  Thermometer,
  type LucideIcon,
} from 'lucide-react';
import { TODAY } from '@/lib/seed';
import { diffDaysISO } from '@/lib/dates';
import { usePatientApp, type HealthLog, type HealthLogType, type RecordShare, type ShareItem } from '../core/PatientAppContext';
import { useRouter } from '../core/router';
import { dayLabel, longDate, time12 } from '../core/format';
import {
  ActiveProfileBanner,
  Banner,
  Button,
  Card,
  Checkbox,
  Chip,
  ChipRow,
  ChoiceList,
  Dialog,
  EmptyState,
  Field,
  Hero,
  IconTile,
  ListGroup,
  ListRow,
  Pill,
  Screen,
  SectionHeader,
  Segmented,
  Sheet,
  TextArea,
  TextInput,
  cx,
  type Tint,
} from '../core/ui';
import { KIND_LABEL, useRecordIndex } from './records-shared';

/* ------------------------------------------------------------------ */
/* Share records                                                       */
/* ------------------------------------------------------------------ */

type Recipient = RecordShare['recipient'];
type ShareStage = 'compose' | 'verify' | 'done';

const parseItems = (s?: string) =>
  (s ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const [kind, ...rest] = x.split(':');
      return { kind: kind as ShareItem['kind'], id: rest.join(':') };
    });

export function ShareView({ items: itemsParam, stage: initialStage = 'compose', recipient: initialRecipient = 'link', sample }: { items?: string; stage?: ShareStage; recipient?: Recipient; sample?: RecordShare }) {
  const app = usePatientApp();
  const router = useRouter();
  const index = useRecordIndex();
  const pre = parseItems(itemsParam);
  const [picked, setPicked] = useState<string[]>(() => {
    const keys = pre.map((p) => `${p.kind}:${p.id}`);
    return keys.length ? keys : index[0] ? [`${index[0].kind}:${index[0].id}`] : [];
  });
  const [showAll, setShowAll] = useState(pre.length === 0);
  const [recipient, setRecipient] = useState<Recipient>(initialRecipient);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string>();
  const [expiry, setExpiry] = useState<RecordShare['expiryLabel']>('7 days');
  const [stage, setStage] = useState<ShareStage>(initialStage);
  const [result, setResult] = useState<RecordShare | null>(sample ?? null);
  const live = router.mode === 'live';

  const chosen = index.filter((e) => picked.includes(`${e.kind}:${e.id}`));
  const visible = showAll ? index : index.filter((e) => picked.includes(`${e.kind}:${e.id}`) || pre.some((p) => p.kind === e.kind && p.id === e.id));

  const finish = () => {
    const items: ShareItem[] = chosen.map((e) => ({ kind: e.kind, id: e.id, title: e.title }));
    const label = recipient === 'clinic' ? app.clinic.name : recipient === 'email' ? email.trim() : 'Anyone with the link';
    const s = app.createShare(items, recipient, label, expiry);
    if (recipient === 'clinic') {
      app.sendMessage({ subject: 'Shared records', topic: 'Report', body: `I’ve shared ${items.length} record${items.length === 1 ? '' : 's'} with you: ${items.map((i) => i.title).join(', ')}. The link works until ${longDate(s.expiresOn)}.` });
    }
    setResult(s);
    setStage('done');
    router.haptic('success');
  };

  // Simulated Face ID: succeeds after a short scan.
  useEffect(() => {
    if (stage !== 'verify' || !live) return;
    const h = window.setTimeout(finish, 1500);
    return () => window.clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, live]);

  const submit = () => {
    if (recipient === 'email' && !/^\S+@\S+\.\S+$/.test(email.trim())) {
      setEmailError('Enter an email address, like doctor@hospital.in');
      return;
    }
    setStage('verify');
  };

  if (stage === 'done' && result) {
    const url = `https://share.caredesk.in/r/${result.token}`;
    return (
      <Screen
        close
        footer={
          <div className="space-y-2">
            <Button full onClick={() => router.replace('shares')}>
              See shares & access log
            </Button>
            <Button full variant="ghost" onClick={() => router.back()}>
              Done
            </Button>
          </div>
        }
      >
        <Hero
          icon={ShieldCheck}
          title={result.recipient === 'clinic' ? 'Sent to the clinic' : result.recipient === 'email' ? 'Shared by email' : 'Secure link ready'}
          body={result.recipient === 'clinic' ? 'The clinic can see it in their inbox now.' : `Works until ${longDate(result.expiresOn)}. You can turn it off any time.`}
        />
        {result.recipient === 'link' && (
          <Card className="mt-6">
            <p className="text-[13px] font-semibold text-[var(--pa-text-3)]">Link</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate font-mono text-[15px]">{url}</span>
              <Button
                size="sm"
                variant="soft"
                icon={Copy}
                onClick={() => {
                  void navigator.clipboard?.writeText(url).catch(() => undefined);
                  router.toast('Link copied', 'success');
                }}
              >
                Copy
              </Button>
            </div>
          </Card>
        )}
        <Card className="mt-3" padded={false}>
          <ListRow icon={Share2} tint="primary" title={`${result.items.length} item${result.items.length === 1 ? '' : 's'}`} subtitle={result.items.map((i) => i.title).join(', ')} />
          <div className="border-t border-[var(--pa-border)]">
            <ListRow icon={Clock} tint="lemon" title={`Expires in ${result.expiryLabel}`} subtitle={longDate(result.expiresOn)} />
          </div>
        </Card>
        <p className="mt-4 flex gap-2 px-1 text-[13px] leading-relaxed text-[var(--pa-text-3)]">
          <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
          Every time someone opens it, you’ll see it in the access log.
        </p>
      </Screen>
    );
  }

  return (
    <Screen
      title="Share records"
      close
      footer={
        <Button full icon={ScanFace} disabled={chosen.length === 0} onClick={submit}>
          {chosen.length ? `Share ${chosen.length} item${chosen.length === 1 ? '' : 's'}` : 'Choose what to share'}
        </Button>
      }
      overlay={
        <Dialog
          open={stage === 'verify'}
          onClose={() => setStage('compose')}
          title="Confirm it’s you"
          body="Health records need Face ID before they’re shared."
          actions={
            <>
              <div className="mx-auto -mt-2 mb-2 flex h-24 w-24 items-center justify-center" aria-hidden="true">
                <span className="pa-anim-pulse flex h-20 w-20 items-center justify-center rounded-[26px] bg-[var(--pa-primary-soft)] text-[var(--pa-primary-ink)]">
                  <ScanFace className="h-11 w-11" strokeWidth={1.6} />
                </span>
              </div>
              <p className="text-[14px] font-semibold text-[var(--pa-text-2)]" role="status" aria-live="polite">
                Looking for your face…
              </p>
              <Button variant="ghost" full onClick={finish}>
                Use passcode instead
              </Button>
              <Button variant="outline" full onClick={() => setStage('compose')}>
                Cancel
              </Button>
            </>
          }
        />
      }
    >
      <ActiveProfileBanner />
      <SectionHeader title="What to share" className="mt-1" action={showAll ? undefined : 'Add more'} onAction={() => setShowAll(true)} />
      {index.length === 0 ? (
        <EmptyState icon={Share2} tint="neutral" title="Nothing to share yet" body="Reports, visit summaries and uploads will be here." />
      ) : (
        <Card className="py-1">
          {visible.map((e) => {
            const key = `${e.kind}:${e.id}`;
            return (
              <Checkbox
                key={key}
                checked={picked.includes(key)}
                onChange={(v) => setPicked((p) => (v ? [...p, key] : p.filter((x) => x !== key)))}
                label={e.title}
                description={`${KIND_LABEL[e.kind]} · ${longDate(e.date)}`}
              />
            );
          })}
        </Card>
      )}

      <SectionHeader title="Who gets it" />
      <ChoiceList
        label="Recipient"
        value={recipient}
        onChange={setRecipient}
        options={[
          { value: 'clinic', title: 'Message to the clinic', description: `Arrives in ${app.clinic.name}’s inbox`, icon: Building2, tint: 'mint' },
          { value: 'email', title: 'Email a doctor or hospital', description: 'They get a link that expires', icon: Mail, tint: 'sky' },
          { value: 'link', title: 'Secure link', description: 'Copy and send it any way you like', icon: Link2, tint: 'lilac' },
        ]}
      />
      {recipient === 'email' && (
        <Field label="Their email" htmlFor="share-email" error={emailError} className="mt-4">
          <TextInput id="share-email" type="email" inputMode="email" value={email} onChange={(e) => { setEmail(e.target.value); setEmailError(undefined); }} placeholder="doctor@hospital.in" aria-invalid={Boolean(emailError)} />
        </Field>
      )}

      <SectionHeader title="Link stops working after" />
      <Segmented label="Expiry" value={expiry} onChange={setExpiry} options={[{ value: '24 hours', label: '24 hours' }, { value: '7 days', label: '7 days' }]} />
      <p className="mt-4 flex gap-2 px-1 text-[13px] leading-relaxed text-[var(--pa-text-3)]">
        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        You’ll confirm with Face ID. You can turn off the link at any time, and every view is logged.
      </p>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Shares & access log                                                 */
/* ------------------------------------------------------------------ */

const RECIPIENT_ICON: Record<Recipient, LucideIcon> = { clinic: Building2, email: Mail, link: Link2 };

export function SharesView({ state, revokeId }: { state?: 'empty'; revokeId?: string }) {
  const app = usePatientApp();
  const router = useRouter();
  const list = state === 'empty' ? [] : app.shares.filter((s) => s.patientId === app.activeId);
  const [confirm, setConfirm] = useState<RecordShare | null>(() => (revokeId ? list.find((s) => s.id === revokeId) ?? list[0] ?? null : null));
  const statusOf = (s: RecordShare): { label: string; tone: Tint } =>
    s.revoked ? { label: 'Turned off', tone: 'neutral' } : s.expiresOn < TODAY ? { label: 'Expired', tone: 'neutral' } : { label: diffDaysISO(s.expiresOn, TODAY) <= 1 ? 'Active · ends tomorrow' : `Active · until ${dayLabel(s.expiresOn)}`, tone: 'success' };

  return (
    <Screen
      title="Shared links"
      large
      back
      footer={
        list.length > 0 ? (
          <Button full icon={Share2} onClick={() => router.push('share')}>
            Share records
          </Button>
        ) : undefined
      }
      overlay={
        <Dialog
          open={Boolean(confirm)}
          onClose={() => setConfirm(null)}
          icon={Link2}
          tone="danger"
          title="Turn off this link?"
          body={confirm ? `${confirm.recipientLabel} won’t be able to open it again. This can’t be undone — you can share again later.` : ''}
          actions={
            <>
              <Button
                variant="danger"
                full
                onClick={() => {
                  if (confirm) app.revokeShare(confirm.id);
                  router.haptic('warning');
                  router.toast('Link turned off');
                  setConfirm(null);
                }}
              >
                Turn off link
              </Button>
              <Button variant="ghost" full onClick={() => setConfirm(null)}>
                Keep it
              </Button>
            </>
          }
        />
      }
    >
      <ActiveProfileBanner />
      {list.length === 0 ? (
        <EmptyState
          icon={Link2}
          tint="lilac"
          title="You haven’t shared anything"
          body="When you share a report or summary, the link and every time it’s opened show up here."
          action={
            <Button full icon={Share2} onClick={() => router.push('share')}>
              Share records
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {list.map((s) => {
            const st = statusOf(s);
            const RI = RECIPIENT_ICON[s.recipient];
            const active = st.tone === 'success';
            return (
              <Card key={s.id} padded={false}>
                <div className="flex items-start gap-3 p-4 pb-3">
                  <IconTile icon={RI} tint={active ? 'lilac' : 'neutral'} size={44} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px] font-bold">{s.recipientLabel}</p>
                    <p className="text-[14px] leading-snug text-[var(--pa-text-2)]">{s.items.map((i) => i.title).join(', ')}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Pill tone={st.tone} icon={active ? CircleCheck : Clock}>
                        {st.label}
                      </Pill>
                      <span className="text-[12px] text-[var(--pa-text-3)]">Shared {longDate(s.createdAt)}</span>
                    </div>
                  </div>
                </div>
                <div className="border-t border-[var(--pa-border)] px-4 py-3">
                  <p className="mb-2 text-[12px] font-bold uppercase tracking-wide text-[var(--pa-text-3)]">Access log</p>
                  {s.accessLog.length === 0 ? (
                    <p className="text-[14px] text-[var(--pa-text-2)]">Not opened yet</p>
                  ) : (
                    <ol className="space-y-2">
                      {s.accessLog.map((a, i) => {
                        const [d, t] = a.at.split(' ');
                        return (
                          <li key={i} className="flex items-center gap-2.5 text-[14px]">
                            <Eye className="h-4 w-4 shrink-0 text-[var(--pa-text-3)]" aria-hidden="true" />
                            <span className="min-w-0 flex-1">{a.who}</span>
                            <span className="shrink-0 text-[13px] text-[var(--pa-text-3)]">
                              {dayLabel(d)}
                              {t ? `, ${time12(t)}` : ''}
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </div>
                {active && (
                  <div className="border-t border-[var(--pa-border)] px-2 py-1">
                    <Button variant="ghost" size="md" full className="text-[var(--pa-danger)]" onClick={() => setConfirm(s)}>
                      Turn off link
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Health log                                                          */
/* ------------------------------------------------------------------ */

const LOG_TYPES: { value: HealthLogType; label: string; icon: LucideIcon; tint: Tint; unit: string; range?: string; band?: [number, number]; band2?: [number, number] }[] = [
  { value: 'bp', label: 'Blood pressure', icon: Activity, tint: 'peach', unit: 'mmHg', range: 'Typical for adults: below 130/80', band: [90, 130], band2: [60, 80] },
  { value: 'glucose', label: 'Blood sugar', icon: Droplet, tint: 'sky', unit: 'mg/dL', range: 'Typical fasting: 70–100', band: [70, 100] },
  { value: 'weight', label: 'Weight', icon: Scale, tint: 'mint', unit: 'kg' },
  { value: 'temp', label: 'Temperature', icon: Thermometer, tint: 'lemon', unit: '°C', range: 'Typical: 36.1–37.2', band: [36.1, 37.2] },
  { value: 'symptom', label: 'Symptoms', icon: NotebookPen, tint: 'lilac', unit: '' },
];

function TrendChart({ logs, type }: { logs: HealthLog[]; type: (typeof LOG_TYPES)[number] }) {
  const [sel, setSel] = useState<number | null>(null);
  const pts = logs.slice(-8);
  if (pts.length < 2) return <p className="py-6 text-center text-[14px] text-[var(--pa-text-2)]">Add two or more readings to see a trend.</p>;
  const series = type.value === 'bp' ? [pts.map((l) => Number(l.value.split('/')[0])), pts.map((l) => Number(l.value.split('/')[1]))] : [pts.map((l) => Number(l.value))];
  const all = series.flat().concat(type.band ?? [], type.band2 ?? []);
  const pad = (Math.max(...all) - Math.min(...all)) * 0.15 || 1;
  const lo = Math.min(...all) - pad;
  const hi = Math.max(...all) + pad;
  const W = 320;
  const H = 170;
  const L = 34;
  const R = 34;
  const T = 12;
  const B = 24;
  const first = pts[0].date;
  const span = Math.max(1, diffDaysISO(pts[pts.length - 1].date, first));
  const x = (i: number) => L + (diffDaysISO(pts[i].date, first) / span) * (W - L - R);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const colors = ['var(--pa-primary)', 'var(--pa-ink-lilac)'];
  const names = type.value === 'bp' ? ['Upper', 'Lower'] : [type.label];
  const ticks = [lo + pad, (lo + hi) / 2, hi - pad].map((v) => (type.value === 'temp' ? Number(v.toFixed(1)) : Math.round(v)));
  return (
    <div className="relative">
      {series.length > 1 && (
        <div className="mb-2 flex gap-4 text-[13px] text-[var(--pa-text-2)]" aria-hidden="true">
          {names.map((n, i) => (
            <span key={n} className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded" style={{ background: colors[i] }} />
              {n} number
            </span>
          ))}
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${type.label} trend, ${pts.length} readings. Latest ${pts[pts.length - 1].value} ${type.unit}.`}>
        {[type.band, type.band2].filter(Boolean).map((b, i) => (
          <rect key={i} x={L} width={W - L - R} y={y(b![1])} height={Math.max(0, y(b![0]) - y(b![1]))} fill="var(--pa-success-bg)" opacity={0.7} />
        ))}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--pa-border)" strokeDasharray="2 4" />
            <text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--pa-text-3)">
              {t}
            </text>
          </g>
        ))}
        {series.map((s, si) => (
          <g key={si}>
            <polyline points={s.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={colors[si]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {s.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r={sel === i ? 6 : 4} fill={colors[si]} stroke="var(--pa-surface)" strokeWidth={2} />
            ))}
            <text x={x(s.length - 1) + 8} y={y(s[s.length - 1]) + 4} fontSize="12" fontWeight="700" fill="var(--pa-text)">
              {s[s.length - 1]}
            </text>
          </g>
        ))}
        {sel !== null && <line x1={x(sel)} x2={x(sel)} y1={T} y2={H - B} stroke="var(--pa-text-3)" strokeWidth={1} />}
        {pts.map((_, i) => (
          <rect key={i} x={x(i) - 14} y={T} width={28} height={H - T - B} fill="transparent" onClick={() => setSel(sel === i ? null : i)} onMouseEnter={() => setSel(i)} style={{ cursor: 'pointer' }} />
        ))}
        <text x={L} y={H - 6} fontSize="11" fill="var(--pa-text-3)">
          {dayLabel(pts[0].date)}
        </text>
        <text x={W - R} y={H - 6} fontSize="11" textAnchor="end" fill="var(--pa-text-3)">
          {dayLabel(pts[pts.length - 1].date)}
        </text>
      </svg>
      {sel !== null && (
        <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 rounded-xl bg-[var(--pa-text)] px-3 py-1.5 text-[13px] font-semibold text-[var(--pa-surface)] shadow-[var(--pa-shadow-lg)]" role="status">
          {pts[sel].value} {type.unit} · {dayLabel(pts[sel].date)}
        </div>
      )}
    </div>
  );
}

export function HealthLogView({ patientId, type: initialType, addOpen }: { patientId?: string; type?: HealthLogType; addOpen?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const pid = patientId ?? app.activeId;
  const mine = app.healthLogs.filter((l) => l.patientId === pid);
  const firstWith = LOG_TYPES.find((t) => mine.some((l) => l.type === t.value))?.value ?? 'bp';
  const [type, setType] = useState<HealthLogType>(initialType ?? firstWith);
  const [adding, setAdding] = useState(Boolean(addOpen));
  const [v1, setV1] = useState('');
  const [v2, setV2] = useState('');
  const [tag, setTag] = useState('Fasting');
  const [err, setErr] = useState<string>();
  const meta = LOG_TYPES.find((t) => t.value === type)!;
  const logs = mine.filter((l) => l.type === type).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  const latest = logs[logs.length - 1];
  const profile = app.profileOf(pid);
  const canAdd = pid === app.activeId;

  const save = () => {
    let value = v1.trim();
    if (type === 'bp') {
      const a = Number(v1);
      const b = Number(v2);
      if (!a || !b || a < 60 || a > 260 || b < 30 || b > 160 || b >= a) return setErr('Enter both numbers, like 128 and 82.');
      value = `${a}/${b}`;
    } else if (type !== 'symptom') {
      const n = Number(v1);
      const [min, max] = type === 'glucose' ? [20, 600] : type === 'weight' ? [2, 300] : [33, 43];
      if (!n || n < min || n > max) return setErr(`Enter a number between ${min} and ${max}.`);
    } else if (!value) return setErr('Write a few words about how you feel.');
    app.addHealthLog({ type, value, note: type === 'glucose' ? tag : undefined });
    router.haptic('success');
    router.toast('Reading saved', 'success');
    setAdding(false);
    setV1('');
    setV2('');
    setErr(undefined);
  };

  const shareWithDoctor = () => {
    const week = mine.filter((l) => diffDaysISO(TODAY, l.date) <= 14).sort((a, b) => a.date.localeCompare(b.date));
    const lines = LOG_TYPES.filter((t) => week.some((l) => l.type === t.value)).map((t) => `${t.label}: ${week.filter((l) => l.type === t.value).map((l) => l.value).join(', ')} ${t.unit}`);
    const next = app.familyUpcoming.find((a) => a.patientId === pid);
    const conv = app.sendMessage({ subject: 'My home readings', topic: 'General', body: `Readings from the last 2 weeks — ${lines.join('; ') || 'no readings'}.`, appointmentId: next?.id });
    if (!conv) return router.toast('Couldn’t send. Try again when you’re online.', 'danger');
    router.haptic('success');
    router.toast(next ? 'Sent. The doctor will see it before the visit.' : 'Sent to the clinic', 'success');
  };

  return (
    <Screen
      title="Health log"
      large
      back
      footer={
        canAdd ? (
          <Button full icon={Plus} onClick={() => setAdding(true)}>
            Add a reading
          </Button>
        ) : undefined
      }
      overlay={
        <Sheet
          open={adding}
          onClose={() => setAdding(false)}
          title={`Add ${meta.label.toLowerCase()}`}
          footer={
            <Button full onClick={save}>
              Save reading
            </Button>
          }
        >
          {type === 'bp' ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Upper number" htmlFor="bp1" className="mb-0">
                <TextInput id="bp1" inputMode="numeric" value={v1} onChange={(e) => { setV1(e.target.value.replace(/\D/g, '')); setErr(undefined); }} placeholder="128" aria-invalid={Boolean(err)} />
              </Field>
              <Field label="Lower number" htmlFor="bp2" className="mb-0">
                <TextInput id="bp2" inputMode="numeric" value={v2} onChange={(e) => { setV2(e.target.value.replace(/\D/g, '')); setErr(undefined); }} placeholder="82" aria-invalid={Boolean(err)} />
              </Field>
            </div>
          ) : type === 'symptom' ? (
            <Field label="How are you feeling?" htmlFor="sym" className="mb-0">
              <TextArea id="sym" value={v1} onChange={(e) => { setV1(e.target.value); setErr(undefined); }} placeholder="For example: mild headache since morning" />
            </Field>
          ) : (
            <Field label={`${meta.label} (${meta.unit})`} htmlFor="val" className="mb-0">
              <TextInput id="val" inputMode="decimal" value={v1} onChange={(e) => { setV1(e.target.value.replace(/[^\d.]/g, '')); setErr(undefined); }} placeholder={type === 'glucose' ? '110' : type === 'weight' ? '72.5' : '36.8'} aria-invalid={Boolean(err)} />
            </Field>
          )}
          {type === 'glucose' && (
            <div className="mt-3 flex gap-2">
              {['Fasting', 'After a meal', 'Random'].map((t) => (
                <Chip key={t} selected={tag === t} onClick={() => setTag(t)}>
                  {t}
                </Chip>
              ))}
            </div>
          )}
          {err && (
            <p className="mt-2 text-[13px] font-semibold text-[var(--pa-danger)]" role="alert">
              {err}
            </p>
          )}
          <p className="mt-3 text-[13px] text-[var(--pa-text-3)]">Saved with today’s date and time.</p>
        </Sheet>
      }
    >
      {profile && profile.kind !== 'self' && (
        <div className="mb-3 flex items-center gap-2 rounded-2xl px-3 py-2 text-[13px] font-semibold" style={{ background: `${profile.color}1f` }}>
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: profile.color }} aria-hidden="true" />
          {profile.patient.fullName}’s readings
        </div>
      )}
      <ChipRow label="Reading type">
        {LOG_TYPES.map((t) => (
          <Chip key={t.value} icon={t.icon} selected={type === t.value} onClick={() => setType(t.value)}>
            {t.label}
          </Chip>
        ))}
      </ChipRow>

      {logs.length === 0 ? (
        <EmptyState
          icon={meta.icon}
          tint={meta.tint}
          title={`No ${meta.label.toLowerCase()} readings yet`}
          body={type === 'symptom' ? 'Note how you feel. It helps your doctor see the pattern.' : 'Add readings from your home machine to see how they change over time.'}
        />
      ) : type === 'symptom' ? (
        <ListGroup className="mt-4">
          {[...logs].reverse().map((l) => (
            <ListRow key={l.id} icon={NotebookPen} tint="lilac" title={l.value} subtitle={`${dayLabel(l.date)}, ${time12(l.time)}`} />
          ))}
        </ListGroup>
      ) : (
        <>
          <Card className="mt-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[13px] font-semibold text-[var(--pa-text-2)]">Latest · {dayLabel(latest.date)}, {time12(latest.time)}</p>
                <p className="mt-1 text-[34px] font-bold leading-none tabular-nums">
                  {latest.value} <span className="text-[16px] font-semibold text-[var(--pa-text-3)]">{meta.unit}</span>
                </p>
                {latest.note && <p className="mt-1 text-[13px] text-[var(--pa-text-2)]">{latest.note}</p>}
              </div>
              <IconTile icon={meta.icon} tint={meta.tint} size={44} />
            </div>
            <div className="mt-4">
              <TrendChart logs={logs} type={meta} />
            </div>
            {meta.range && (
              <p className="mt-2 flex items-center gap-2 text-[13px] text-[var(--pa-text-2)]">
                <span className="h-3 w-5 rounded-sm bg-[var(--pa-success-bg)]" aria-hidden="true" />
                {meta.range} (for information only)
              </p>
            )}
          </Card>

          <SectionHeader title="All readings" />
          <Card padded={false}>
            <table className="w-full text-left">
              <caption className="sr-only">{meta.label} readings</caption>
              <thead>
                <tr className="text-[12px] font-bold text-[var(--pa-text-3)]">
                  <th scope="col" className="px-4 pb-1.5 pt-3">
                    Date
                  </th>
                  <th scope="col" className="pb-1.5 pt-3">
                    Time
                  </th>
                  <th scope="col" className="px-4 pb-1.5 pt-3 text-right">
                    Reading
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...logs].reverse().map((l) => (
                  <tr key={l.id} className="border-t border-[var(--pa-border)]">
                    <td className="px-4 py-3 text-[15px]">{dayLabel(l.date)}</td>
                    <td className="py-3 text-[14px] text-[var(--pa-text-2)]">{time12(l.time)}</td>
                    <td className="px-4 py-3 text-right text-[15px] font-bold tabular-nums">
                      {l.value} <span className="text-[12px] font-semibold text-[var(--pa-text-3)]">{meta.unit}</span>
                      {l.note && <span className="block text-[12px] font-normal text-[var(--pa-text-3)]">{l.note}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}

      {mine.length > 0 && (
        <Button variant="outline" full size="md" icon={Send} className="mt-4" onClick={shareWithDoctor}>
          Share last 2 weeks with the doctor
        </Button>
      )}
      <Banner tone="sky" icon={Info} className={cx('mt-4')}>
        These readings are for your information. They do not replace medical advice.
      </Banner>
    </Screen>
  );
}

