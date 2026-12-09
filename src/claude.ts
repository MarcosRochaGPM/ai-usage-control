import { randomUUID } from 'node:crypto';
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { type Usage, type UsageReading, usageWindow } from './usage';

export const claudeCacheFile = join(homedir(), '.ai-usage-bar', 'claude-usage.json');

export function claudeStatusLineConfiguration() {
  const script = pathToFileURL(join(__dirname, 'claude-statusline.js')).href;
  // Keep the quoted command valid in Bash and PowerShell, including paths with shell characters.
  const url = script.replace(/['"$`!&]/g, (character) => `%${character.charCodeAt(0).toString(16)}`);
  return { statusLine: { type: 'command', command: `node -e "import('${url}')"` } };
}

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

export async function readClaudeUsage(file = claudeCacheFile): Promise<UsageReading> {
  const snapshot = await open(file, 'r');
  try {
    // Read the data and timestamp from the same file even if the relay replaces the path.
    const cached = JSON.parse(await snapshot.readFile('utf8')) as Usage | null;
    const fiveHour = usageWindow(cached?.fiveHour?.usedPercent, cached?.fiveHour?.resetsAt);
    const weekly = usageWindow(cached?.weekly?.usedPercent, cached?.weekly?.resetsAt);
    return {
      usage: { fiveHour, weekly },
      updatedAt: fiveHour || weekly ? (await snapshot.stat()).mtimeMs : undefined,
    };
  } finally {
    await snapshot.close();
  }
}

export function writeClaudeUsage(usage: Usage, file = claudeCacheFile): void {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const temporaryFile = `${file}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporaryFile, JSON.stringify(usage), { flag: 'wx', mode: 0o600 });
    renameSync(temporaryFile, file);
  } finally {
    rmSync(temporaryFile, { force: true });
  }
}
