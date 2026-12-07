const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { cpSync, appendFileSync, mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');

test('the copied Claude relay works outside the package and across an upgrade', (context) => {
  const home = mkdtempSync(join(tmpdir(), 'ai-usage-packaged-relay-'));
  context.after(() => rmSync(home, { recursive: true, force: true }));
  const env = { ...process.env, HOME: home, USERPROFILE: home, AI_USAGE_BAR_CLAUDE_SNAPSHOT: undefined };
  const snapshot = join(home, '.ai-usage-bar', 'claude-usage.json');
  const dist = join(__dirname, '..', 'dist');
  const first = join(home, 'package 1');
  const second = join(home, 'package 2');
  cpSync(dist, first, { recursive: true });
  cpSync(dist, second, { recursive: true });
  appendFileSync(join(second, 'usage.js'), '\n// Synthetic upgrade.\n');

  function run(args, input) {
    const result = spawnSync(process.execPath, args, { env, input, encoding: 'utf8' });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  }

  function copyConfiguration(directory) {
    return JSON.parse(run(['-e', `
      Object.defineProperty(process, 'windowsStore', { value: true });
      const { claudeStatusLineConfiguration } = require(process.argv[1]);
      process.stdout.write(JSON.stringify(claudeStatusLineConfiguration()));
    `, join(directory, 'claude.js')])).statusLine.command;
  }

  const saved = copyConfiguration(first);
  assert.equal(copyConfiguration(second), saved);
  rmSync(first, { recursive: true });
  rmSync(second, { recursive: true });

  const [, script] = /^node -e "(.*)"$/.exec(saved);
  assert.match(run(['-e', script], JSON.stringify({ rate_limits: { five_hour: { used_percentage: 17 } } })),
    /Current session: 17%/);
  assert.deepEqual(JSON.parse(readFileSync(snapshot, 'utf8')), { fiveHour: { usedPercent: 17 } });
});
