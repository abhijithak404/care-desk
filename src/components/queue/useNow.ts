'use client';

import { useEffect, useState } from 'react';

/**
 * Current epoch ms, refreshed every `intervalMs`. Drives live wait timers
 * (30 s on the board, 1 s for the lobby clock).
 */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}
