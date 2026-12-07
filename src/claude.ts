import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { type Usage, usageWindow } from './usage';

const claudeDirectory = join(homedir(), '.ai-usage-bar');
export const claudeCacheFile = join(claudeDirectory, 'claude-usage.json');

export function claudeStatusLineConfiguration() {
  const script = pathToFileURL(process.windowsStore
    ? installPackagedStatusLine()
    : join(__dirname, 'claude-statusline.js')).href;
  // Keep the quoted command valid in Bash and PowerShell, including paths with shell characters.
  const url = script.replace(/['"$`!&]/g, (character) => `%${character.charCodeAt(0).toString(16)}`);
  return { statusLine: { type: 'command', command: `node -e "import('${url}')"` } };
}

function installPackagedStatusLine(): string {
  const directory = join(claudeDirectory, 'status-line');
  const launcher = join(directory, 'relay.cjs');
  const files = ['claude-statusline.js', 'claude.js', 'usage.js']
    .map((name) => ({ name, contents: readFileSync(join(__dirname, name)) }));
  const hash = createHash('sha256');
  for (const { name, contents } of files) hash.update(name).update(contents);
  const revision = hash.digest('hex');
  const installed = join(directory, revision);
  const command = `require('./${revision}/claude-statusline.js');\n`;

  // MSIX updates move the application to a new directory. Publish a complete
  // relay revision before switching the launcher used by existing configurations.
  if (!existsSync(installed)) {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    const staging = mkdtempSync(join(directory, 'relay-'));
    try {
      for (const { name, contents } of files) writeFileSync(join(staging, name), contents);
      writeFileSync(join(staging, 'package.json'), '{"type":"commonjs"}\n');
      try {
        renameSync(staging, installed);
      } catch (error) {
        if (!existsSync(installed)) throw error;
      }
    } finally {
      rmSync(staging, { recursive: true, force: true });
    }
  }

  if (!existsSync(launcher) || readFileSync(launcher, 'utf8') !== command) {
    replaceFile(launcher, command);
  }
  return launcher;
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

export async function readClaudeUsage(file = claudeCacheFile): Promise<Usage> {
  const cached = JSON.parse(await readFile(file, 'utf8')) as Usage | null;
  return {
    fiveHour: usageWindow(cached?.fiveHour?.usedPercent, cached?.fiveHour?.resetsAt),
    weekly: usageWindow(cached?.weekly?.usedPercent, cached?.weekly?.resetsAt),
  };
}

export function writeClaudeUsage(usage: Usage, file = claudeCacheFile): void {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  replaceFile(file, JSON.stringify(usage));
}

function replaceFile(file: string, contents: string): void {
  const temporaryFile = `${file}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporaryFile, contents, { flag: 'wx', mode: 0o600 });
    renameSync(temporaryFile, file);
  } finally {
    rmSync(temporaryFile, { force: true });
  }
}
