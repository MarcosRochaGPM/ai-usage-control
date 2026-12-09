const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { existsSync, mkdtempSync, readFileSync, readdirSync, rmdirSync, rmSync, statSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const { readClaudeUsage } = require('../dist/claude.js');
const { parseClaudeFable, parseClaudePlan } = require('../dist/claude-sync.js');
const { parseCodexRateLimits } = require('../dist/codex.js');
const { formatClaudeStatusLine, formatClaudeSummary, formatCodexSummary } = require('../dist/usage.js');

const now = Math.floor(Date.now() / 1000) * 1000;
const futureReset = now / 1000 + 3600;
const localResetTime = new Date(futureReset * 1000).toLocaleTimeString('en-US', {
  hour: 'numeric', minute: '2-digit',
});
const localResetDate = new Date(futureReset * 1000).toLocaleString('en-US', {
  month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
});
const fiveHour = { usedPercent: 24, resetsAt: futureReset };
const weekly = { usedPercent: 41, resetsAt: futureReset };

test('Codex matches each window by duration and shows its own local reset date and time', () => {
  const codexWeekly = { ...weekly, resetsAt: futureReset + 2 * 24 * 60 * 60 };
  const weeklyResetDate = new Date(codexWeekly.resetsAt * 1000).toLocaleString('en-US', {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
  const usage = parseCodexRateLimits({
    rateLimits: { primary: { usedPercent: 99, windowDurationMins: 300 } },
    rateLimitsByLimitId: {
      codex_other: { primary: { usedPercent: 95, windowDurationMins: 300 } },
      codex: {
        primary: { ...codexWeekly, windowDurationMins: 10_080 },
        secondary: { ...fiveHour, windowDurationMins: 300 },
      },
    },
  });

  assert.deepEqual(usage, { fiveHour, weekly: codexWeekly });
  assert.deepEqual(formatCodexSummary(usage, now), [
    'Codex',
    `5-hour limit: 24% (resets ${localResetDate})`,
    `Weekly limit: 41% (resets ${weeklyResetDate})`,
  ]);
});

test('Codex shows a weekly-only account without inferring a missing limit', () => {
  const usage = parseCodexRateLimits({
    rateLimits: {
      limitId: 'codex',
      primary: { usedPercent: 0, windowDurationMins: 10_080, resetsAt: null },
      secondary: null,
    },
  });

  assert.deepEqual(formatCodexSummary(usage, now), ['Codex', '5-hour limit: —', 'Weekly limit: 0%']);
});

test('expired Codex windows await an update independently', () => {
  const expired = { usedPercent: 90, resetsAt: now / 1000 };
  assert.deepEqual(formatCodexSummary({ fiveHour: expired, weekly }, now), [
    'Codex', '5-hour limit: awaiting update', `Weekly limit: 41% (resets ${localResetDate})`,
  ]);
  assert.deepEqual(formatCodexSummary({ fiveHour, weekly: expired }, now), [
    'Codex', `5-hour limit: 24% (resets ${localResetDate})`, 'Weekly limit: awaiting update',
  ]);
});

test('an expired Claude session waits for an update while a valid weekly window remains', () => {
  const usage = { fiveHour: { ...fiveHour, resetsAt: now / 1000 }, weekly };

  assert.equal(formatClaudeStatusLine(usage, now), 'Current session: awaiting update · weekly: 41%');
  assert.equal(formatClaudeStatusLine({ weekly }, now), 'Current session: — · weekly: 41%');
  assert.equal(formatClaudeStatusLine({ ...usage, fiveHour: { ...fiveHour, usedPercent: 0 } }, now),
    `Current session: 0% (resets at ${localResetTime}) · weekly: 41%`);
  assert.equal(formatClaudeStatusLine({ fiveHour: { usedPercent: 24 }, weekly }, now),
    'Current session: 24% · weekly: 41%');
});

test('the Claude tray shows local reset dates, plan, Fable usage, and reading age', () => {
  const reading = { usage: { fiveHour: { ...fiveHour, usedPercent: 0 }, weekly }, updatedAt: now - 7 * 60_000 };
  const fable = { window: { usedPercent: 19, resetsAt: now / 1000 }, updatedAt: now - 8 * 60_000 };

  assert.deepEqual(formatClaudeSummary(reading, { plan: 'Max', fable }, now), [
    'Claude · Max plan',
    '5-hour limit: 0% (resets ' + localResetDate + ')',
    'Weekly · all models: 41% (resets ' + localResetDate + ')',
    'Weekly · Fable: awaiting update',
    'Updated 7m ago',
  ]);
  assert.deepEqual(formatClaudeSummary({ usage: {} }, {}, now), [
    'Claude', '5-hour limit: —', 'Weekly · all models: —',
  ]);
  assert.deepEqual(formatClaudeSummary({ usage: {} }, {
    fable: { window: fiveHour, updatedAt: now },
  }, now).slice(-2), ['Weekly · Fable: 24% (resets ' + localResetDate + ')', 'Updated just now']);
});

test('Claude plan labels are limited to known subscriptions on a signed-in account', () => {
  const auth = { loggedIn: true, authMethod: 'claude.ai', subscriptionType: 'max', email: 'synthetic@example.com' };
  assert.equal(parseClaudePlan(auth), 'Max');
  assert.equal(parseClaudePlan({ ...auth, loggedIn: false }), undefined);
  assert.equal(parseClaudePlan({ ...auth, subscriptionType: '<unexpected>' }), undefined);
  assert.equal(parseClaudePlan({ ...auth, authMethod: 'api_key' }), undefined);
});

test('Claude Fable usage keeps its own zero and its reset, including across the new year', () => {
  const observedAt = new Date(2026, 11, 31, 22).getTime();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const panel = [
    'Current week (all models)', '42% used', 'Resets Jan 3, 5am (' + timeZone + ')',
    '\x1b[1mCurrent week (Fable)\x1b[0m', '0% used', 'Resets Jan 2, 12:30am (' + timeZone + ')',
  ];
  assert.deepEqual(parseClaudeFable(panel.join('\r\n'), observedAt), {
    usedPercent: 0, resetsAt: new Date(2027, 0, 2, 0, 30).getTime() / 1000,
  });
  assert.equal(parseClaudeFable(panel.slice(0, 3).join('\n'), observedAt), undefined);
  assert.equal(parseClaudeFable(panel.slice(0, -1).join('\n'), observedAt), undefined);
  assert.equal(parseClaudeFable(panel.join('\n'), new Date(2027, 0, 2, 1).getTime()), undefined);
  panel[5] = 'Resets 11pm (' + timeZone + ')';
  assert.deepEqual(parseClaudeFable(panel.join('\n'), observedAt), {
    usedPercent: 0, resetsAt: new Date(2026, 11, 31, 23).getTime() / 1000,
  });
});

test('the Claude relay writes only normalized quota fields and keeps the last valid snapshot', async (context) => {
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
  assert.deepEqual(await readClaudeUsage(snapshot), {
    usage: { fiveHour, weekly }, updatedAt: statSync(snapshot).mtimeMs,
  });
  assert.deepEqual(readdirSync(cacheDirectory), ['claude-usage.json']);
  assert.equal(runStatusLine({ session_id: 'another-synthetic-session' }), '');
  assert.deepEqual(JSON.parse(readFileSync(snapshot, 'utf8')), { fiveHour, weekly });

  runStatusLine({ rate_limits: { five_hour: { used_percentage: 0, resets_at: futureReset } } }, backgroundSnapshot);
  assert.deepEqual(JSON.parse(readFileSync(backgroundSnapshot, 'utf8')),
    { fiveHour: { usedPercent: 0, resetsAt: futureReset } });
  assert.deepEqual(JSON.parse(readFileSync(snapshot, 'utf8')), { fiveHour, weekly });
});
