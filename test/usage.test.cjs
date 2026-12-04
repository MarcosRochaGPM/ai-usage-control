const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { existsSync, mkdtempSync, readFileSync, readdirSync, rmdirSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const { parseCodexRateLimits } = require('../dist/codex.js');
const { formatUsage } = require('../dist/usage.js');

const now = Math.floor(Date.now() / 1000) * 1000;
const futureReset = now / 1000 + 3600;
const localResetTime = new Date(futureReset * 1000).toLocaleTimeString('en-US', {
  hour: 'numeric', minute: '2-digit',
});
const fiveHour = { usedPercent: 24, resetsAt: futureReset };
const weekly = { usedPercent: 41, resetsAt: futureReset };

test('Codex selects its own bucket and matches each window by duration', () => {
  const usage = parseCodexRateLimits({
    rateLimits: { primary: { usedPercent: 99, windowDurationMins: 300 } },
    rateLimitsByLimitId: {
      codex_other: { primary: { usedPercent: 95, windowDurationMins: 300 } },
      codex: {
        primary: { ...weekly, windowDurationMins: 10_080 },
        secondary: { ...fiveHour, windowDurationMins: 300 },
      },
    },
  });

  assert.deepEqual(usage, { fiveHour, weekly });
});

test('Codex shows a weekly-only account without inferring a missing limit', () => {
  const usage = parseCodexRateLimits({
    rateLimits: {
      limitId: 'codex',
      primary: { ...weekly, usedPercent: 0, windowDurationMins: 10_080 },
      secondary: null,
    },
  });

  assert.equal(formatUsage(usage, 'Codex', now), '5 h: — · weekly: 0%');
});

test('an expired Claude session waits for an update while a valid weekly window remains', () => {
  const usage = { fiveHour: { ...fiveHour, resetsAt: now / 1000 }, weekly };

  assert.equal(formatUsage(usage, 'Claude', now), 'Current session: awaiting update · weekly: 41%');
  assert.equal(formatUsage({ weekly }, 'Claude', now), 'Current session: — · weekly: 41%');
  assert.equal(formatUsage({ ...usage, fiveHour: { ...fiveHour, usedPercent: 0 } }, 'Claude', now),
    `Current session: 0% (resets at ${localResetTime}) · weekly: 41%`);
  assert.equal(formatUsage({ fiveHour: { usedPercent: 24 }, weekly }, 'Claude', now),
    'Current session: 24% · weekly: 41%');
});

test('the Claude relay writes only normalized quota fields and keeps the last valid snapshot', (context) => {
  const home = mkdtempSync(join(tmpdir(), 'ai-usage-control-test-'));
  const cacheDirectory = join(home, '.ai-usage-bar');
  const snapshot = join(cacheDirectory, 'claude-usage.json');
  const backgroundSnapshot = join(home, 'background-usage.json');
  const relay = join(__dirname, '..', 'dist', 'claude-statusline.js');
  const env = { ...process.env, HOME: home, USERPROFILE: home };

  context.after(() => {
    rmSync(backgroundSnapshot, { force: true });
    if (existsSync(cacheDirectory)) {
      rmSync(snapshot, { force: true });
      rmdirSync(cacheDirectory);
    }
    rmdirSync(home);
  });

  function runStatusLine(input, outputFile) {
    const result = spawnSync(process.execPath, [relay], {
      env: { ...env, AI_USAGE_BAR_CLAUDE_SNAPSHOT: outputFile },
      input: JSON.stringify(input),
      encoding: 'utf8',
    });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  }

  const displayed = runStatusLine({
    rate_limits: {
      five_hour: { used_percentage: fiveHour.usedPercent, resets_at: fiveHour.resetsAt },
      seven_day: { used_percentage: weekly.usedPercent, resets_at: weekly.resetsAt },
    },
    session_id: 'synthetic-session',
    transcript_path: '/example/synthetic-transcript.jsonl',
  });

  assert.equal(displayed, `Claude · Current session: 24% (resets at ${localResetTime}) · weekly: 41%`);
  assert.deepEqual(JSON.parse(readFileSync(snapshot, 'utf8')), { fiveHour, weekly });
  assert.deepEqual(readdirSync(cacheDirectory), ['claude-usage.json']);
  assert.equal(runStatusLine({ session_id: 'another-synthetic-session' }), '');
  assert.deepEqual(JSON.parse(readFileSync(snapshot, 'utf8')), { fiveHour, weekly });

  runStatusLine({ rate_limits: { five_hour: { used_percentage: 0, resets_at: futureReset } } }, backgroundSnapshot);
  assert.deepEqual(JSON.parse(readFileSync(backgroundSnapshot, 'utf8')),
    { fiveHour: { usedPercent: 0, resetsAt: futureReset } });
  assert.deepEqual(JSON.parse(readFileSync(snapshot, 'utf8')), { fiveHour, weekly });
});
