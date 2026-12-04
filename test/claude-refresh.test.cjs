const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createClaudeRefresh } = require('../dist/claude-refresh.js');

const launchTime = 1_800_000_000;

test('Claude refreshes once at the latest reported session reset', (context) => {
  context.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: launchTime * 1000 });
  const shutdown = new AbortController();
  const queries = [];
  const claude = createClaudeRefresh(async () => { queries.push(Date.now() / 1000); }, shutdown.signal);

  claude.scheduleReset(launchTime - 30);
  assert.deepEqual(queries, []);

  claude.scheduleReset(launchTime + 30);
  context.mock.timers.tick(10_000);
  claude.scheduleReset(launchTime + 60);
  context.mock.timers.tick(49_999);
  claude.scheduleReset(undefined);
  assert.deepEqual(queries, []);
  context.mock.timers.tick(1);
  assert.deepEqual(queries, [launchTime + 60]);

  claude.scheduleReset(launchTime + 60);
  claude.scheduleReset(launchTime + 90);
  shutdown.abort();
  context.mock.timers.tick(60_000);
  assert.deepEqual(queries, [launchTime + 60]);
});

test('a reset during an active Claude query is checked as soon as it finishes', async (context) => {
  context.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: launchTime * 1000 });
  const first = Promise.withResolvers();
  const queries = [];
  const claude = createClaudeRefresh(async () => {
    queries.push(Date.now() / 1000);
    if (queries.length === 1) await first.promise;
  }, new AbortController().signal);

  const activeQuery = claude.refresh();
  claude.scheduleReset(launchTime + 10);
  context.mock.timers.tick(10_000);
  claude.scheduleReset(launchTime + 10);
  assert.deepEqual(queries, [launchTime]);

  first.resolve();
  await activeQuery;
  assert.deepEqual(queries, [launchTime, launchTime + 10]);
});
