export function createClaudeRefresh(query: () => Promise<void>, signal: AbortSignal) {
  let running = false;
  let resetPending = false;
  let resetTimer: NodeJS.Timeout | undefined;
  // The startup query covers resets from before the tray launched.
  let lastReset = Date.now();

  async function refresh(atReset = false): Promise<void> {
    if (signal.aborted) return;
    if (running) {
      if (atReset) resetPending = true;
      return;
    }

    running = true;
    try {
      do {
        resetPending = false;
        await query();
      } while (resetPending && !signal.aborted);
    } finally {
      running = false;
    }
  }

  function scheduleReset(resetsAt: number | undefined): void {
    if (signal.aborted || resetsAt === undefined) return;

    const reset = resetsAt * 1000;
    if (!Number.isFinite(reset) || reset <= lastReset) return;

    clearTimeout(resetTimer);
    const remaining = reset - Date.now();
    if (remaining > 0) {
      resetTimer = setTimeout(() => scheduleReset(resetsAt), Math.min(remaining, 2_147_483_647));
      return;
    }

    // A stale snapshot can still report this deadline after the query runs.
    lastReset = reset;
    void refresh(true);
  }

  signal.addEventListener('abort', () => clearTimeout(resetTimer), { once: true });
  return { refresh: () => refresh(), scheduleReset };
}
