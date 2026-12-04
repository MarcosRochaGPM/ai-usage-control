export interface UsageWindow {
  usedPercent: number;
  resetsAt?: number;
}

export interface Usage {
  fiveHour?: UsageWindow;
  weekly?: UsageWindow;
}

export type UsageProvider = 'Claude' | 'Codex';

export function usageWindow(usedPercent: unknown, resetsAt: unknown): UsageWindow | undefined {
  if (typeof usedPercent !== 'number' || !Number.isFinite(usedPercent) || usedPercent < 0) {
    return undefined;
  }

  return {
    usedPercent,
    resetsAt: typeof resetsAt === 'number' && Number.isFinite(resetsAt) && resetsAt > 0
      ? resetsAt
      : undefined,
  };
}

const resetClock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });

function formatWindow(window: UsageWindow | undefined, now: number, showReset = false): string {
  if (!window) return '—';

  const percent = `${Math.round(window.usedPercent)}%`;
  if (window.resetsAt === undefined) return percent;

  const reset = new Date(window.resetsAt * 1000);
  if (reset.getTime() <= now) return showReset ? 'awaiting update' : '—';
  if (showReset && Number.isFinite(reset.getTime())) return `${percent} (resets at ${resetClock.format(reset)})`;
  return percent;
}

export function formatUsage(usage: Usage, provider: UsageProvider, now = Date.now()): string {
  const sessionLabel = provider === 'Claude' ? 'Current session' : '5 h';
  const session = formatWindow(usage.fiveHour, now, provider === 'Claude');
  return `${sessionLabel}: ${session} · weekly: ${formatWindow(usage.weekly, now)}`;
}
