import { readFileSync } from 'node:fs';
import { parseClaudeStatusLine, writeClaudeUsage } from './claude';
import { formatClaudeStatusLine } from './usage';

try {
  const usage = parseClaudeStatusLine(JSON.parse(readFileSync(0, 'utf8')));
  if (usage.fiveHour || usage.weekly) {
    writeClaudeUsage(usage, process.env.AI_USAGE_BAR_CLAUDE_SNAPSHOT);
    process.stdout.write(`Claude · ${formatClaudeStatusLine(usage)}\n`);
  }
} catch {
  console.error('AI Usage Control: failed to save Claude usage limits.');
  process.exitCode = 1;
}
