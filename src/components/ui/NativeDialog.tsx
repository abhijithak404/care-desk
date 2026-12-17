'use client';

import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface NativeDialogProps {
  open: boolean;
  onClose: () => void;
  titleId: string;
  title: string;
  subtitle?: React.ReactNode;
  variant?: 'modal' | 'drawer';
  maxWidthClass?: string;
  /** Optional fixed height for large modals, e.g. "h-[calc(100dvh-2rem)]" */
  heightClass?: string;
  /** Pinned action bar rendered below the scrollable body. */
  footer?: React.ReactNode;
  /** Extra elements rendered in the header, left of the close button. */
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Accessible native <dialog> wrapper following Modern Web Guidance:
 * - Uses showModal() for top-layer inert background & automatic focus return
 * - No redundant role="dialog" or aria-modal
 * - Progressive light-dismiss fallback when closedby is unsupported
 */
export function NativeDialog({
  open,
  onClose,
  titleId,
  title,
  subtitle,
  variant = 'modal',
  maxWidthClass = 'max-w-lg',
  heightClass = '',
  footer,
  headerActions,
  children,
}: NativeDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };

    const handleCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutsideRef.current = isOutside(e);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutsideRef.current && isOutside(e)) {
        onClose();
      }
      pressedOutsideRef.current = false;
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [onClose]);

  const isDrawer = variant === 'drawer';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      data-drawer={isDrawer ? 'right' : undefined}
      {...({ closedby: 'any' } as Record<string, string>)}
      className={
        isDrawer
          ? 'w-full max-w-[480px] h-dvh bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl border-l border-[var(--border-subtle)] open:flex flex-col overflow-hidden'
          : `w-[calc(100vw-2rem)] ${maxWidthClass} ${heightClass} rounded-3xl bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl border border-[var(--border-subtle)] overflow-hidden open:flex flex-col`
      }
    >
      <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-5">
        <div className="min-w-0">
          <h1 id={titleId} className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
            {title}
          </h1>
          {subtitle && (
            <div className="mt-0.5 text-sm text-[var(--text-secondary)]">{subtitle}</div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
        {headerActions}
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${title}`}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
        </div>
      </div>
      <div className="relative min-h-0 flex-1 overflow-y-auto px-6 py-5">
        {open ? children : null}
      </div>
      {open && footer ? (
        <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-4">
          {footer}
        </div>
      ) : null}
    </dialog>
  );
}
