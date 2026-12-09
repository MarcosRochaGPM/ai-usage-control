import { execFile } from 'node:child_process';
import { constants, statSync } from 'node:fs';
import { access, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { stripVTControlCharacters } from 'node:util';
import type { IPty } from 'node-pty';
import { claudeCacheFile, claudeStatusLineConfiguration, readClaudeUsage, writeClaudeUsage } from './claude';
import { type ClaudeDetails, type Usage, type UsageWindow, usageWindow } from './usage';

const plans = new Map([
  ['free', 'Free'], ['pro', 'Pro'], ['max', 'Max'], ['ultra', 'Ultra'],
  ['team', 'Team'], ['enterprise', 'Enterprise'],
]);

export function parseClaudePlan(input: unknown): string | undefined {
  const status = input as { loggedIn?: unknown; authMethod?: unknown; subscriptionType?: unknown } | null;
  if (status?.loggedIn !== true || status.authMethod !== 'claude.ai') return;
  if (typeof status.subscriptionType === 'string') return plans.get(status.subscriptionType);
}

function readClaudePlan(executable: string, cwd: string, signal: AbortSignal): Promise<string | undefined> {
  return new Promise((resolve) => {
    execFile(executable, ['auth', 'status'], { cwd, signal, timeout: 5000, windowsHide: true },
      (error, stdout) => {
        if (error) return resolve(undefined);
        try {
          resolve(parseClaudePlan(JSON.parse(stdout)));
        } catch {
          resolve(undefined);
        }
      });
  });
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function parseClaudeFable(output: string, now: number): UsageWindow | undefined {
  const lines = stripVTControlCharacters(output).split(/[\r\n]+/).map((line) => line.trim()).filter(Boolean);
  const heading = lines.lastIndexOf('Current week (Fable)');
  if (heading < 0) return;
  const percent = /^(\d{1,3}(?:\.\d+)?)% used$/.exec(lines[heading + 1] ?? '');
  const reset = /^Resets (?:([A-Z][a-z]{2}) (\d{1,2})(?:,| at) )?(\d{1,2})(?::(\d{2}))?\s*(am|pm) \(([^)]+)\)/
    .exec(lines[heading + 2] ?? '');
  if (!percent || !reset || Number(percent[1]) > 100) return;

  const [, month, dayText, hourText, minuteText, meridiem, timeZone] = reset;
  // Claude Code reports the reset in the local time zone. Skip ambiguous times if its zone differs.
  if (timeZone !== Intl.DateTimeFormat().resolvedOptions().timeZone) return;
  const today = new Date(now);
  const monthIndex = month ? months.indexOf(month) : today.getMonth();
  const day = dayText ? Number(dayText) : today.getDate();
  const hour = Number(hourText);
  const minute = Number(minuteText ?? 0);
  if (monthIndex < 0 || day < 1 || day > 31 || hour < 1 || hour > 12 || minute > 59) return;
  const year = today.getFullYear();
  const clockHour = hour % 12 + (meridiem === 'pm' ? 12 : 0);
  let date = new Date(year, monthIndex, day, clockHour, minute);
  if (month && date.getTime() <= now) date = new Date(year + 1, monthIndex, day, clockHour, minute);
  if (date.getMonth() !== monthIndex || date.getDate() !== day || date.getHours() !== clockHour
    || date.getTime() <= now
    || date.getTime() - now > 8 * 24 * 60 * 60 * 1000) return;
  return usageWindow(Number(percent[1]), date.getTime() / 1000);
}

async function findClaudeExecutable(): Promise<string | undefined> {
  const override = process.env.AI_USAGE_BAR_CLAUDE;
  if (override) return resolve(override);

  const windows = process.platform === 'win32';
  const executable = windows ? 'claude.exe' : 'claude';
  const path = process.env.PATH?.split(delimiter).filter(Boolean) ?? [];
  for (const directory of [...path, join(homedir(), '.local', 'bin')]) {
    const candidate = resolve(directory, executable);
    if (await access(candidate, constants.X_OK).then(() => true, () => false)) return candidate;
  }

  const localAppData = process.env.LOCALAPPDATA;
  if (!windows || !localAppData) return;

  // Claude Desktop on Windows can bundle a native Claude Code executable outside PATH.
  const desktop = join(localAppData, 'Claude-Data');
  const directories = (path: string) => readdir(path, { withFileTypes: true }).catch(() => []);
  const builds: { version: string; path: string }[] = [];
  for (const profile of await directories(desktop)) {
    if (!profile.isDirectory() || !profile.name.startsWith('claude_')) continue;
    const code = join(desktop, profile.name, 'claude-code');
    for (const release of await directories(code)) {
      if (!release.isDirectory() || !/^\d+\.\d+\.\d+$/.test(release.name)) continue;
      for (const build of await directories(join(code, release.name))) {
        if (!build.isDirectory()) continue;
        const candidate = join(code, release.name, build.name, executable);
        if (await stat(candidate).then((file) => file.isFile(), () => false)) {
          builds.push({ version: release.name, path: candidate });
        }
      }
    }
  }
  return builds.sort((a, b) => b.version.localeCompare(a.version, 'en', { numeric: true }))[0]?.path;
}

interface QueryResult {
  usage?: Usage;
  fable?: ClaudeDetails['fable'];
  unsupportedScreenReader?: boolean;
}

async function queryClaudeUsage(terminal: IPty, snapshot: string, signal: AbortSignal): Promise<QueryResult> {
  const deadline = Date.now() + 20_000;
  let panelOpenedAt = 0;
  let panelClosedAt = 0;
  let exited = false;
  let output = '';
  let fable: ClaudeDetails['fable'];
  const exitListener = terminal.onExit(() => { exited = true; });
  const dataListener = terminal.onData((chunk) => {
    if (panelClosedAt) return;
    output = (output + chunk).slice(-16_384);
    if (!panelOpenedAt && /Current\s*(?:session|week)|This\s*week/i.test(stripVTControlCharacters(output))) {
      panelOpenedAt = Date.now();
    }
  });

  try {
    while (!exited && Date.now() < deadline) {
      signal.throwIfAborted();
      if (!panelClosedAt && panelOpenedAt && Date.now() - panelOpenedAt >= 2_000) {
        // Give the panel time to refresh, then return to the prompt to run the status line.
        panelClosedAt = Date.now();
        const window = parseClaudeFable(output, panelClosedAt);
        if (window) fable = { window, updatedAt: panelClosedAt };
        output = '';
        terminal.write('\x1b');
      }
      if (panelClosedAt && ((await stat(snapshot).catch(() => undefined))?.mtimeMs ?? 0) >= panelClosedAt) {
        return { usage: (await readClaudeUsage(snapshot)).usage, fable };
      }
      await delay(250, undefined, { signal });
    }
    return { fable, unsupportedScreenReader: /unknown option ['"]?--ax-screen-reader\b/i.test(stripVTControlCharacters(output)) };
  } finally {
    dataListener.dispose();
    exitListener.dispose();
    if (!exited) terminal.kill();
  }
}

export async function syncClaudeUsage(cwd: string, signal: AbortSignal): Promise<ClaudeDetails> {
  const executable = await findClaudeExecutable();
  if (!executable) return {};
  const { spawn } = await import('node-pty');
  const directory = await mkdtemp(join(tmpdir(), 'ai-usage-control-claude-'));
  try {
    const snapshot = join(directory, 'usage.json');
    const settings = join(directory, 'settings.json');
    const { statusLine } = claudeStatusLineConfiguration();
    await writeFile(settings, JSON.stringify({ statusLine: { ...statusLine, refreshInterval: 2 } }), { mode: 0o600 });
    signal.throwIfAborted();
    const startedAt = Date.now();
    const args = ['/usage', '--setting-sources', '', '--strict-mcp-config', '--tools', '', '--settings', settings];
    const options = {
      cwd,
      env: { ...process.env, AI_USAGE_BAR_CLAUDE_SNAPSHOT: snapshot },
      name: 'xterm-256color',
      cols: 100,
      rows: 30,
    };
    const plan = readClaudePlan(executable, cwd, signal);
    let result = await queryClaudeUsage(spawn(executable, [...args, '--ax-screen-reader'], options), snapshot, signal);
    if (result.unsupportedScreenReader) {
      signal.throwIfAborted();
      result = await queryClaudeUsage(spawn(executable, args, options), snapshot, signal);
    }
    signal.throwIfAborted();
    if (result.usage && (statSync(claudeCacheFile, { throwIfNoEntry: false })?.mtimeMs ?? 0) < startedAt) {
      writeClaudeUsage(result.usage);
    }
    return { plan: await plan, fable: result.fable };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
