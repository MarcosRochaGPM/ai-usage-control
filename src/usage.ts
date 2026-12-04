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

function formatWindow(window: UsageWindow | undefined, now: number): string {
  if (!window || (window.resetsAt !== undefined && window.resetsAt * 1000 <= now)) {
    return '—';
  }

  return `${Math.round(window.usedPercent)}%`;
}

export function formatUsage(usage: Usage, provider: UsageProvider, now = Date.now()): string {
  const sessionLabel = provider === 'Claude' ? 'Current session' : '5 h';
  return `${sessionLabel}: ${formatWindow(usage.fiveHour, now)} · weekly: ${formatWindow(usage.weekly, now)}`;
}
