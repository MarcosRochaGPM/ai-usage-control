import { homedir } from 'node:os';
import { join } from 'node:path';
import { readFile } from 'node:fs/promises';
import { type Usage, usageWindow } from './usage';

export const claudeCacheDirectory = join(homedir(), '.ai-usage-bar');
export const claudeCacheFile = join(claudeCacheDirectory, 'claude-usage.json');

interface ClaudeWindow {
  used_percentage?: unknown;
  resets_at?: unknown;
}

export function parseClaudeStatusLine(input: unknown): Usage {
  const statusLine = input as {
    rate_limits?: { five_hour?: ClaudeWindow; seven_day?: ClaudeWindow };
  } | null;
  const fiveHour = statusLine?.rate_limits?.five_hour;
  const weekly = statusLine?.rate_limits?.seven_day;

  return {
    fiveHour: usageWindow(fiveHour?.used_percentage, fiveHour?.resets_at),
    weekly: usageWindow(weekly?.used_percentage, weekly?.resets_at),
  };
}

export async function readClaudeUsage(): Promise<Usage> {
  const cached = JSON.parse(await readFile(claudeCacheFile, 'utf8')) as Usage | null;
  return {
    fiveHour: usageWindow(cached?.fiveHour?.usedPercent, cached?.fiveHour?.resetsAt),
    weekly: usageWindow(cached?.weekly?.usedPercent, cached?.weekly?.resetsAt),
  };
}
