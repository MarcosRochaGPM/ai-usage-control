import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { claudeCacheDirectory, claudeCacheFile, parseClaudeStatusLine } from './claude';
import { formatUsage } from './usage';

try {
  const usage = parseClaudeStatusLine(JSON.parse(readFileSync(0, 'utf8')));
  if (usage.fiveHour || usage.weekly) {
    mkdirSync(claudeCacheDirectory, { recursive: true, mode: 0o700 });
    const temporaryFile = `${claudeCacheFile}.${randomUUID()}.tmp`;
    try {
      writeFileSync(temporaryFile, JSON.stringify(usage), { flag: 'wx', mode: 0o600 });
      renameSync(temporaryFile, claudeCacheFile);
    } finally {
      rmSync(temporaryFile, { force: true });
    }
    process.stdout.write(`Claude · ${formatUsage(usage, 'Claude')}\n`);
  }
} catch {
  console.error('AI Usage Bar: falha ao registrar os limites do Claude.');
  process.exitCode = 1;
}
