import { constants, statSync } from 'node:fs';
import { access, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { stripVTControlCharacters } from 'node:util';
import type { IPty } from 'node-pty';
import { claudeCacheFile, claudeStatusLineConfiguration, readClaudeUsage, writeClaudeUsage } from './claude';
import type { Usage } from './usage';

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

async function queryClaudeUsage(terminal: IPty, snapshot: string, signal: AbortSignal): Promise<Usage | undefined> {
  const deadline = Date.now() + 20_000;
  let panelOpenedAt = 0;
  let panelClosedAt = 0;
  let exited = false;
  let output = '';
  const exitListener = terminal.onExit(() => { exited = true; });
  const dataListener = terminal.onData((chunk) => {
    if (panelOpenedAt) return;
    output = (output + chunk).slice(-4096);
    // Use the terminal output only to find the /usage panel. The relay supplies the actual data.
    if (/Current\s*(?:session|week)|This\s*week/i.test(stripVTControlCharacters(output))) {
      panelOpenedAt = Date.now();
      output = '';
    }
  });

  try {
    while (!exited && Date.now() < deadline) {
      signal.throwIfAborted();
      if (!panelClosedAt && panelOpenedAt && Date.now() - panelOpenedAt >= 2_000) {
        // Give the panel time to refresh, then return to the prompt to run the status line.
        panelClosedAt = Date.now();
        terminal.write('\x1b');
      }
      if (panelClosedAt && ((await stat(snapshot).catch(() => undefined))?.mtimeMs ?? 0) >= panelClosedAt) {
        return await readClaudeUsage(snapshot);
      }
      await delay(250, undefined, { signal });
    }
  } finally {
    dataListener.dispose();
    exitListener.dispose();
    if (!exited) terminal.kill();
  }
}

export async function syncClaudeUsage(cwd: string, signal: AbortSignal): Promise<void> {
  const executable = await findClaudeExecutable();
  if (!executable) return;
  const { spawn } = await import('node-pty');
  const directory = await mkdtemp(join(tmpdir(), 'ai-usage-control-claude-'));
  try {
    const snapshot = join(directory, 'usage.json');
    const settings = join(directory, 'settings.json');
    const { statusLine } = claudeStatusLineConfiguration();
    await writeFile(settings, JSON.stringify({ statusLine: { ...statusLine, refreshInterval: 2 } }), { mode: 0o600 });
    signal.throwIfAborted();
    const startedAt = Date.now();
    const terminal = spawn(executable, [
      '/usage', '--setting-sources', '', '--strict-mcp-config', '--tools', '', '--settings', settings,
    ], {
      cwd,
      env: { ...process.env, AI_USAGE_BAR_CLAUDE_SNAPSHOT: snapshot },
      name: 'xterm-256color',
      cols: 100,
      rows: 30,
    });
    const usage = await queryClaudeUsage(terminal, snapshot, signal);
    signal.throwIfAborted();
    if (usage && (statSync(claudeCacheFile, { throwIfNoEntry: false })?.mtimeMs ?? 0) < startedAt) {
      writeClaudeUsage(usage);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
