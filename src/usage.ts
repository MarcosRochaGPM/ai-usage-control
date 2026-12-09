export interface UsageWindow {
  usedPercent: number;
  resetsAt?: number;
}

export interface Usage {
  fiveHour?: UsageWindow;
  weekly?: UsageWindow;
}

export interface UsageReading {
  usage: Usage;
  updatedAt?: number;
}

export interface ClaudeDetails {
  plan?: string;
  fable?: { window: UsageWindow; updatedAt: number };
}

export const unavailableUsageMarker = '—';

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
const resetDate = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
});
const readingAge = new Intl.RelativeTimeFormat('en-US', { numeric: 'always', style: 'narrow' });

function formatWindow(window: UsageWindow | undefined, now: number, showReset?: 'time' | 'date'): string {
  if (!window) return unavailableUsageMarker;

  const percent = `${Math.round(window.usedPercent)}%`;
  if (window.resetsAt === undefined) return percent;

  const reset = new Date(window.resetsAt * 1000);
  if (reset.getTime() <= now) return showReset ? 'awaiting update' : unavailableUsageMarker;
  if (!Number.isFinite(reset.getTime())) return percent;
  if (showReset === 'time') return `${percent} (resets at ${resetClock.format(reset)})`;
  if (showReset === 'date') return `${percent} (resets ${resetDate.format(reset)})`;
  return percent;
}

export function formatClaudeStatusLine(usage: Usage, now = Date.now()): string {
  const session = formatWindow(usage.fiveHour, now, 'time');
  return `Current session: ${session} · weekly: ${formatWindow(usage.weekly, now)}`;
}

export function formatCodexSummary(usage: Usage, now = Date.now()): string[] {
  return [
    'Codex',
    `5-hour limit: ${formatWindow(usage.fiveHour, now, 'date')}`,
    `Weekly limit: ${formatWindow(usage.weekly, now, 'date')}`,
  ];
}

export function formatClaudeSummary(reading: UsageReading, details: ClaudeDetails, now = Date.now()): string[] {
  const { fiveHour, weekly } = reading.usage;
  const rows = [
    details.plan ? `Claude · ${details.plan} plan` : 'Claude',
    `5-hour limit: ${formatWindow(fiveHour, now, 'date')}`,
    `Weekly · all models: ${formatWindow(weekly, now, 'date')}`,
  ];
  if (details.fable) rows.push(`Weekly · Fable: ${formatWindow(details.fable.window, now, 'date')}`);

  const latest = Math.max(reading.updatedAt ?? 0, details.fable?.updatedAt ?? 0);
  if (latest > 0) {
    const minutes = Math.max(0, Math.floor((now - latest) / 60_000));
    if (minutes === 0) rows.push('Updated just now');
    else if (minutes < 60) rows.push(`Updated ${readingAge.format(-minutes, 'minute')}`);
    else if (minutes < 1440) rows.push(`Updated ${readingAge.format(-Math.floor(minutes / 60), 'hour')}`);
    else rows.push(`Updated ${readingAge.format(-Math.floor(minutes / 1440), 'day')}`);
  }
  return rows;
}
