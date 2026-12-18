'use client';

/** D2 · My uploads, add document (with limits and failure states), scanner, edit details. */

import React, { useEffect, useState } from 'react';
import {
  CircleAlert,
  CloudOff,
  FileImage,
  FileText,
  FileX2,
  FolderOpen,
  Image as ImageIcon,
  Info,
  Lock,
  Plus,
  RotateCw,
  ScanLine,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
  Zap,
  ZapOff,
} from 'lucide-react';
import { usePatientApp, type PatientUpload, type UploadCategory } from '../core/PatientAppContext';
import { useRouter } from '../core/router';
import { longDate, time12 } from '../core/format';
import { TODAY } from '@/lib/seed';
import {
  ActiveProfileBanner,
  Avatar,
  Banner,
  Button,
  Card,
  Chip,
  Dialog,
  EmptyState,
  Field,
  Hero,
  IconButton,
  IconTile,
  ListGroup,
  ListRow,
  Pill,
  Screen,
  SectionHeader,
  Sheet,
  SkeletonList,
  TextArea,
  TextInput,
  cx,
  type Tint,
} from '../core/ui';
import { sizeLabel } from './visits-shared';

export const CATEGORIES: UploadCategory[] = ['Prescription', 'Lab report', 'Discharge summary', 'Insurance', 'Imaging', 'Other'];
const CAT_TINT: Record<UploadCategory, Tint> = { Prescription: 'mint', 'Lab report': 'sky', 'Discharge summary': 'lilac', Insurance: 'lemon', Imaging: 'peach', Other: 'neutral' };
const MAX_KB = 20 * 1024;

/* ------------------------------------------------------------------ */
/* My uploads                                                          */
/* ------------------------------------------------------------------ */

export function UploadsView({ state }: { state?: 'loading' | 'empty' }) {
  const app = usePatientApp();
  const router = useRouter();
  const list = state === 'empty' ? [] : app.uploads.filter((u) => u.patientId === app.activeId);
  return (
    <Screen
      title="My uploads"
      large
      back
      actions={<IconButton icon={Plus} label="Add a document" onClick={() => router.push('add-document')} />}
      footer={
        list.length > 0 ? (
          <Button full icon={Upload} onClick={() => router.push('add-document')}>
            Add a document
          </Button>
        ) : undefined
      }
    >
      <ActiveProfileBanner />
      {state === 'loading' ? (
        <SkeletonList rows={3} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          tint="peach"
          title="Nothing uploaded yet"
          body="Keep old prescriptions, outside lab reports, discharge papers and your insurance card in one safe place."
          action={
            <Button full icon={Upload} onClick={() => router.push('add-document')}>
              Upload your first document
            </Button>
          }
        />
      ) : (
        <>
          <Banner tone="sky" icon={Info}>
            You can rename, sort or delete what you upload. Records from the clinic are kept separately and can’t be changed.
          </Banner>
          <ListGroup className="mt-4" label="Your documents">
            {list.map((u) => (
              <ListRow
                key={u.id}
                icon={u.fileType === 'image' ? FileImage : FileText}
                tint={CAT_TINT[u.category]}
                title={u.title}
                subtitle={`${u.category} · ${u.pages} page${u.pages === 1 ? '' : 's'} · ${sizeLabel(u.sizeKb)}`}
                meta={`Added ${longDate(u.uploadedAt)}${u.notes ? ` · ${u.notes}` : ''}`}
                onPress={() => router.push('upload-edit', { id: u.id })}
              />
            ))}
          </ListGroup>
        </>
      )}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Document details form (add + edit)                                  */
/* ------------------------------------------------------------------ */

function DetailsForm({ title, setTitle, category, setCategory, notes, setNotes, error }: { title: string; setTitle: (v: string) => void; category: UploadCategory; setCategory: (v: UploadCategory) => void; notes: string; setNotes: (v: string) => void; error?: string }) {
  return (
    <>
      <Field label="Name" htmlFor="doc-title" error={error}>
        <TextInput id="doc-title" value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={Boolean(error)} placeholder="For example: Blood test, March" />
      </Field>
      <div className="mb-4">
        <p className="mb-1.5 text-[14px] font-semibold" id="doc-cat">
          Type of document
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="doc-cat">
          {CATEGORIES.map((c) => (
            <Chip key={c} selected={category === c} onClick={() => setCategory(c)}>
              {c}
            </Chip>
          ))}
        </div>
      </div>
      <Field label="Notes" optional htmlFor="doc-notes" hint="Only you can see notes.">
        <TextArea id="doc-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="For example: from Sakra Hospital, before surgery" />
      </Field>
    </>
  );
}

function FileThumb({ type, pages }: { type: 'pdf' | 'image'; pages: number }) {
  return (
    <span className="relative flex h-16 w-14 shrink-0 items-center justify-center rounded-lg border border-[var(--pa-border)] bg-white" aria-hidden="true">
      <span className="absolute inset-x-2 top-2 space-y-1">
        {[100, 80, 90, 60].map((w) => (
          <span key={w} className="block h-1 rounded bg-[#dfe7e5]" style={{ width: `${w}%` }} />
        ))}
      </span>
      <span className={cx('absolute bottom-1.5 rounded px-1 text-[9px] font-black text-white', type === 'pdf' ? 'bg-[#c2417a]' : 'bg-[#2f7fd1]')}>{type === 'pdf' ? 'PDF' : 'JPG'}</span>
      {pages > 1 && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-[var(--pa-text)] px-1.5 text-[10px] font-bold text-[var(--pa-surface)]">{pages}</span>}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Add document                                                        */
/* ------------------------------------------------------------------ */

interface PickFile {
  name: string;
  kb: number;
  ext: 'pdf' | 'jpg' | 'png' | 'docx' | 'heic';
  pages: number;
}
const LIBRARY: PickFile[] = [
  { name: 'Prescription photo.jpg', kb: 2140, ext: 'jpg', pages: 1 },
  { name: 'Insurance card back.png', kb: 380, ext: 'png', pages: 1 },
];
const FILES: PickFile[] = [
  { name: 'Blood test — Apollo Diagnostics.pdf', kb: 1240, ext: 'pdf', pages: 2 },
  { name: 'MRI knee — full study.pdf', kb: 25_200, ext: 'pdf', pages: 48 },
  { name: 'Discharge notes.docx', kb: 88, ext: 'docx', pages: 3 },
];

type AddStage = 'choose' | 'uploading' | 'too-large' | 'unsupported' | 'failed' | 'details' | 'saved';

export function AddDocumentView({ stage: initialStage = 'choose', picker: initialPicker, sample }: { stage?: AddStage; picker?: 'library' | 'files'; sample?: PickFile }) {
  const app = usePatientApp();
  const router = useRouter();
  const [stage, setStage] = useState<AddStage>(initialStage);
  const [picker, setPicker] = useState<'library' | 'files' | null>(initialPicker ?? null);
  const [file, setFile] = useState<PickFile | null>(sample ?? (initialStage !== 'choose' ? (initialStage === 'too-large' ? FILES[1] : initialStage === 'unsupported' ? FILES[2] : FILES[0]) : null));
  const [progress, setProgress] = useState(initialStage === 'uploading' ? 0.62 : 0);
  const [title, setTitle] = useState(file ? file.name.replace(/\.[a-z]+$/i, '') : '');
  const [category, setCategory] = useState<UploadCategory>('Lab report');
  const [notes, setNotes] = useState('');
  const [titleError, setTitleError] = useState<string>();
  const live = router.mode === 'live';
  const { offline } = app;

  useEffect(() => {
    if (stage !== 'uploading' || !live) return;
    const h = window.setInterval(() => {
      setProgress((p) => {
        const n = Math.min(1, p + 0.18);
        if (n >= 1) {
          window.clearInterval(h);
          window.setTimeout(() => setStage(offline ? 'failed' : 'details'), 200);
        }
        return n;
      });
    }, 260);
    return () => window.clearInterval(h);
  }, [live, offline, stage]);

  const pick = (f: PickFile) => {
    setPicker(null);
    setFile(f);
    setTitle(f.name.replace(/\.[a-z]+$/i, ''));
    setCategory(f.ext === 'jpg' || f.ext === 'png' ? (f.name.toLowerCase().includes('insurance') ? 'Insurance' : 'Prescription') : f.name.toLowerCase().includes('discharge') ? 'Discharge summary' : 'Lab report');
    if (!['pdf', 'jpg', 'png'].includes(f.ext)) return setStage('unsupported');
    if (f.kb > MAX_KB) return setStage('too-large');
    setProgress(0);
    setStage('uploading');
  };

  const save = () => {
    if (!title.trim()) {
      setTitleError('Give the document a name so you can find it later.');
      return;
    }
    if (!file) return;
    app.addUpload({ title: title.trim(), category, fileType: file.ext === 'pdf' ? 'pdf' : 'image', sizeKb: file.kb, pages: file.pages, notes: notes.trim() });
    router.haptic('success');
    router.toast('Saved to My uploads', 'success');
    router.replace('uploads');
  };

  const fileCard = file && (
    <Card className="flex items-center gap-3">
      <FileThumb type={file.ext === 'pdf' ? 'pdf' : 'image'} pages={file.pages} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold">{file.name}</p>
        <p className="text-[13px] text-[var(--pa-text-2)]">
          {sizeLabel(file.kb)} · {file.ext.toUpperCase()}
        </p>
        {stage === 'uploading' && (
          <div className="mt-2" role="progressbar" aria-label="Uploading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
            <div className="h-2 overflow-hidden rounded-full bg-[var(--pa-surface-2)]">
              <div className="h-full rounded-full bg-[var(--pa-primary)] transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          </div>
        )}
      </div>
    </Card>
  );

  const retryFooter = (label: string, onPress: () => void, icon = Upload) => (
    <div className="space-y-2">
      <Button full icon={icon} onClick={onPress}>
        {label}
      </Button>
    </div>
  );

  let body: React.ReactNode;
  let footer: React.ReactNode;
  if (stage === 'choose') {
    body = (
      <>
        <p className="text-[15px] leading-relaxed text-[var(--pa-text-2)]">Add an old prescription, an outside lab report, discharge papers or an insurance card.</p>
        <div className="mt-4 space-y-3">
          {[
            { icon: ScanLine, tint: 'mint' as Tint, title: 'Scan with camera', body: 'Best for paper. We straighten and sharpen it.', on: () => router.push('scanner') },
            { icon: ImageIcon, tint: 'sky' as Tint, title: 'Choose a photo', body: 'From your photo library', on: () => setPicker('library') },
            { icon: FolderOpen, tint: 'peach' as Tint, title: 'Choose a file', body: 'PDF from Files, Drive or email', on: () => setPicker('files') },
          ].map((o) => (
            <button key={o.title} type="button" onClick={o.on} className="flex min-h-[76px] w-full items-center gap-4 rounded-[22px] border border-[var(--pa-border)] bg-[var(--pa-surface)] p-4 text-left shadow-[var(--pa-shadow)] active:scale-[0.99]">
              <IconTile icon={o.icon} tint={o.tint} size={52} />
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-bold">{o.title}</span>
                <span className="block text-[14px] text-[var(--pa-text-2)]">{o.body}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="mt-5 flex items-start gap-2 rounded-2xl bg-[var(--pa-surface-2)] p-3 text-[14px] text-[var(--pa-text-2)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold text-[var(--pa-text)]">PDF, JPG or PNG, up to 20 MB each.</span> Saved to {app.active.kind === 'self' ? 'your' : `${app.active.patient.fullName.split(' ')[0]}’s`} records.
          </span>
        </div>
        <p className="mt-4 flex gap-2 px-1 text-[13px] text-[var(--pa-text-3)]">
          <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
          Uploads are encrypted and only visible to you unless you share them.
        </p>
      </>
    );
  } else if (stage === 'uploading') {
    body = (
      <div role="status" aria-live="polite">
        <h1 className="text-[22px] font-bold">Uploading…</h1>
        <p className="mb-4 mt-1 text-[15px] text-[var(--pa-text-2)]">Keep the app open. This takes a few seconds.</p>
        {fileCard}
      </div>
    );
    footer = (
      <Button full variant="outline" onClick={() => setStage('choose')}>
        Cancel upload
      </Button>
    );
  } else if (stage === 'too-large' || stage === 'unsupported' || stage === 'failed') {
    const copy = {
      'too-large': { icon: FileX2, title: 'This file is too big', body: `${file ? sizeLabel(file.kb) : 'It'} is more than the 20 MB limit. Try a smaller PDF, or scan just the pages you need.` },
      unsupported: { icon: FileX2, title: 'We can’t open this type of file', body: 'Please use a PDF, JPG or PNG. You can save a Word file as PDF first, or take a photo of it.' },
      failed: { icon: CloudOff, title: 'Upload didn’t finish', body: 'Your connection dropped. Nothing was lost — try again when you’re back online.' },
    }[stage];
    body = (
      <>
        <Hero icon={copy.icon} tint="warn" title={copy.title} body={copy.body} />
        <div className="mt-6">{fileCard}</div>
      </>
    );
    footer =
      stage === 'failed'
        ? retryFooter('Try again', () => {
            setProgress(0);
            setStage('uploading');
          }, RotateCw)
        : retryFooter('Choose another file', () => setStage('choose'), FolderOpen);
  } else {
    body = (
      <>
        <div className="mb-4 flex items-center gap-2 text-[14px] font-semibold text-[var(--pa-success)]" role="status">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          Uploaded securely
        </div>
        {fileCard}
        <SectionHeader title="Details" />
        <DetailsForm title={title} setTitle={(v) => { setTitle(v); setTitleError(undefined); }} category={category} setCategory={setCategory} notes={notes} setNotes={setNotes} error={titleError} />
        <div className="flex items-center gap-3 rounded-2xl bg-[var(--pa-surface-2)] p-3">
          <Avatar name={app.active.patient.fullName} size={32} ring={app.active.color} />
          <span className="text-[14px]">
            Saving to <span className="font-bold">{app.active.kind === 'self' ? 'your records' : `${app.active.patient.fullName}’s records`}</span>
          </span>
        </div>
      </>
    );
    footer = (
      <Button full onClick={save}>
        Save document
      </Button>
    );
  }

  const list = picker === 'library' ? LIBRARY : FILES;
  return (
    <Screen
      title="Add a document"
      close
      footer={footer}
      overlay={
        <Sheet open={Boolean(picker)} onClose={() => setPicker(null)} title={picker === 'library' ? 'Photos' : 'Files'}>
          <p className="mb-3 text-[13px] text-[var(--pa-text-3)]">Demo picker — choose a file to see what happens.</p>
          <ul className="space-y-2">
            {list.map((f) => {
              const bad = !['pdf', 'jpg', 'png'].includes(f.ext) || f.kb > MAX_KB;
              return (
                <li key={f.name}>
                  <button type="button" onClick={() => pick(f)} className="flex w-full items-center gap-3 rounded-2xl border border-[var(--pa-border)] p-3 text-left active:bg-[var(--pa-surface-2)]">
                    <FileThumb type={f.ext === 'pdf' || f.ext === 'docx' ? 'pdf' : 'image'} pages={1} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold">{f.name}</span>
                      <span className="block text-[13px] text-[var(--pa-text-2)]">
                        {sizeLabel(f.kb)} · {f.ext.toUpperCase()}
                      </span>
                    </span>
                    {bad && <CircleAlert className="h-5 w-5 text-[var(--pa-warn)]" aria-label="Can’t be uploaded" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </Sheet>
      }
    >
      {body}
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Scanner                                                             */
/* ------------------------------------------------------------------ */

export function ScannerView({ pages: initialPages = 0 }: { pages?: number }) {
  const app = usePatientApp();
  const router = useRouter();
  const [pages, setPages] = useState(initialPages);
  const [enhance, setEnhance] = useState(true);
  const [flash, setFlash] = useState(false);
  const [flashOverlay, setFlashOverlay] = useState(false);

  const capture = () => {
    setPages((p) => p + 1);
    setFlashOverlay(true);
    router.haptic('light');
    window.setTimeout(() => setFlashOverlay(false), 180);
  };
  const save = () => {
    const up = app.addUpload({ title: `Scanned document · ${longDate(TODAY)}`, category: 'Other', fileType: 'pdf', sizeKb: pages * 420, pages, notes: '' });
    router.haptic('success');
    router.toast(`Saved a ${pages}-page PDF`, 'success');
    router.replace('upload-edit', { id: up.id });
  };

  return (
    <section className="absolute inset-0 flex flex-col bg-[#0b1412] text-white" aria-label="Document scanner">
      <div className="flex h-[50px] shrink-0 items-end justify-between px-8 pb-2 text-[15px] font-semibold" aria-hidden="true">
        <span>{time12(app.now).replace(/ (AM|PM)$/, '')}</span>
      </div>
      <div className="flex shrink-0 items-center justify-between px-3">
        <IconButton icon={X} label="Close scanner" tone="glass" onClick={() => router.back()} />
        <span className="rounded-full bg-white/15 px-3 py-1.5 text-[13px] font-semibold">{pages ? 'Next page' : 'Point at the document'}</span>
        <IconButton icon={flash ? Zap : ZapOff} label={flash ? 'Flash on' : 'Flash off'} tone="glass" onClick={() => setFlash((f) => !f)} />
      </div>

      {/* viewfinder */}
      <div className="relative mx-5 mt-4 flex-1 overflow-hidden rounded-[26px] bg-gradient-to-b from-[#3b3328] to-[#221d17]">
        <div className="absolute left-1/2 top-1/2 h-[66%] w-[68%] -translate-x-1/2 -translate-y-1/2 rotate-[-4deg] rounded-sm bg-[#f4f1ea] p-4 shadow-2xl" style={{ filter: enhance ? 'contrast(1.12) brightness(1.04)' : 'none' }} aria-hidden="true">
          <div className="h-2 w-1/2 rounded bg-[#2a6f66]" />
          <div className="mt-3 space-y-1.5">
            {[92, 80, 88, 70, 95, 60, 84, 76, 90, 50].map((w, i) => (
              <div key={i} className="h-1.5 rounded bg-[#b9b3a6]" style={{ width: `${w}%` }} />
            ))}
          </div>
          <div className="mt-4 h-8 w-1/3 rounded border border-[#b9b3a6]" />
        </div>
        {/* auto-crop corners */}
        <div className="pa-anim-fade absolute left-1/2 top-1/2 h-[70%] w-[74%] -translate-x-1/2 -translate-y-1/2 rotate-[-4deg]" aria-hidden="true">
          {['left-0 top-0 border-l-4 border-t-4 rounded-tl-xl', 'right-0 top-0 border-r-4 border-t-4 rounded-tr-xl', 'left-0 bottom-0 border-b-4 border-l-4 rounded-bl-xl', 'right-0 bottom-0 border-b-4 border-r-4 rounded-br-xl'].map((c) => (
            <span key={c} className={cx('absolute h-9 w-9 border-[#5fe0c8]', c)} />
          ))}
          <span className="absolute inset-0 rounded-md bg-[#5fe0c8]/10 ring-2 ring-[#5fe0c8]/60" />
        </div>
        <span className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/55 px-3 py-1.5 text-[13px] font-semibold" role="status">
          Document found · hold steady
        </span>
        {flashOverlay && <span className="absolute inset-0 bg-white/80" aria-hidden="true" />}
      </div>

      {/* controls */}
      <div className="shrink-0 px-5 pb-9 pt-4">
        <div className="mb-4 flex justify-center gap-2">
          <button type="button" aria-pressed={enhance} onClick={() => setEnhance((e) => !e)} className={cx('inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold', enhance ? 'bg-[#5fe0c8] text-[#06201c]' : 'bg-white/15')}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Enhance {enhance ? 'on' : 'off'}
          </button>
          <span className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/15 px-4 text-[14px] font-semibold">
            <ScanLine className="h-4 w-4" aria-hidden="true" />
            Auto-crop
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="relative flex h-14 w-14 items-center justify-center" aria-label={`${pages} page${pages === 1 ? '' : 's'} scanned`}>
            {pages > 0 ? (
              <>
                <span className="absolute h-12 w-10 rotate-6 rounded-sm bg-[#d9d4c8]" aria-hidden="true" />
                <span className="absolute h-12 w-10 rounded-sm bg-[#f4f1ea]" aria-hidden="true" />
                <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-[#5fe0c8] px-1.5 text-[12px] font-bold text-[#06201c]">{pages}</span>
              </>
            ) : (
              <span className="text-[12px] text-white/60">0 pages</span>
            )}
          </span>
          <button type="button" onClick={capture} aria-label={`Capture page ${pages + 1}`} className="flex h-[76px] w-[76px] items-center justify-center rounded-full border-4 border-white active:scale-95">
            <span className="h-[60px] w-[60px] rounded-full bg-white" />
          </button>
          <button type="button" onClick={save} disabled={pages === 0} className="flex h-14 min-w-14 flex-col items-center justify-center rounded-2xl bg-[#5fe0c8] px-2.5 text-[13px] font-bold leading-tight text-[#06201c] disabled:opacity-35">
            Save
            <span className="text-[11px]">as PDF</span>
          </button>
        </div>
        <p className="mt-3 text-center text-[13px] text-white/70">{pages ? `${pages} page${pages === 1 ? '' : 's'}. Add more, or save as one PDF.` : 'Tap the button to capture. Add as many pages as you need.'}</p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Edit document details                                               */
/* ------------------------------------------------------------------ */

export function UploadEditView({ upload, confirmDelete }: { upload?: PatientUpload; confirmDelete?: boolean }) {
  const app = usePatientApp();
  const router = useRouter();
  const [title, setTitle] = useState(upload?.title ?? '');
  const [category, setCategory] = useState<UploadCategory>(upload?.category ?? 'Other');
  const [notes, setNotes] = useState(upload?.notes ?? '');
  const [del, setDel] = useState(Boolean(confirmDelete));
  const [titleError, setTitleError] = useState<string>();
  if (!upload) {
    return (
      <Screen title="Document" back>
        <EmptyState icon={FileText} tint="neutral" title="This document was deleted" body="It’s no longer in your uploads." />
      </Screen>
    );
  }
  const owner = app.profileOf(upload.patientId);
  const save = () => {
    if (!title.trim()) {
      setTitleError('Give the document a name.');
      return;
    }
    app.updateUpload(upload.id, { title: title.trim(), category, notes: notes.trim() });
    router.haptic('success');
    router.toast('Changes saved', 'success');
    router.back();
  };

  return (
    <Screen
      title="Document details"
      back
      actions={<IconButton icon={Share2} label="Share document" onClick={() => router.push('share', { items: `upload:${upload.id}` })} />}
      footer={
        <Button full onClick={save}>
          Save changes
        </Button>
      }
      overlay={
        <Dialog
          open={del}
          onClose={() => setDel(false)}
          icon={Trash2}
          tone="danger"
          title="Delete this document?"
          body={`“${upload.title}” will be removed from this phone and your account. Any share links for it will stop working.`}
          actions={
            <>
              <Button
                variant="danger"
                full
                onClick={() => {
                  const copy = { ...upload };
                  app.deleteUpload(upload.id);
                  router.haptic('warning');
                  router.toast('Document deleted', 'default', {
                    label: 'Undo',
                    onPress: () => app.addUpload({ title: copy.title, category: copy.category, fileType: copy.fileType, sizeKb: copy.sizeKb, pages: copy.pages, notes: copy.notes, patientId: copy.patientId }),
                  });
                  setDel(false);
                  router.back();
                }}
              >
                Delete
              </Button>
              <Button variant="ghost" full onClick={() => setDel(false)}>
                Keep it
              </Button>
            </>
          }
        />
      }
    >
      <Card className="flex items-center gap-3">
        <FileThumb type={upload.fileType} pages={upload.pages} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px] font-bold">{upload.title}</p>
          <p className="text-[13px] text-[var(--pa-text-2)]">
            {upload.fileType.toUpperCase()} · {upload.pages} page{upload.pages === 1 ? '' : 's'} · {sizeLabel(upload.sizeKb)}
          </p>
          <p className="text-[13px] text-[var(--pa-text-3)]">Added {longDate(upload.uploadedAt)}</p>
        </div>
        <Pill tone="peach">You added</Pill>
      </Card>
      <div className="mt-5">
        <DetailsForm title={title} setTitle={(v) => { setTitle(v); setTitleError(undefined); }} category={category} setCategory={setCategory} notes={notes} setNotes={setNotes} error={titleError} />
      </div>
      {owner && (
        <ListGroup>
          <ListRow leading={<Avatar name={owner.patient.fullName} size={36} ring={owner.color} />} title={owner.kind === 'self' ? 'Your records' : `${owner.patient.fullName}’s records`} subtitle="Who this document belongs to" />
        </ListGroup>
      )}
      <Button variant="danger" full size="md" icon={Trash2} className="mt-5" onClick={() => setDel(true)}>
        Delete document
      </Button>
    </Screen>
  );
}
