'use client';

import { useState } from 'react';

/**
 * Returns a key that increments every time `open` flips to true, so dialog
 * contents re-mount (and reset their form state) for each opening.
 */
export function useSessionKey(open: boolean): number {
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setSession((s) => s + 1);
  }
  return session;
}
