// node --test tests/ai-usage.test.mjs
// Pure parsing and evaluation checks for scripts/ai-usage.mjs; never calls the runner CLIs.
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const usage = await import(pathToFileURL(path.join(repo, 'scripts/ai-usage.mjs')).href);

const NOW = 1_796_714_846;

test('normalises the Codex app-server shape and reports an exhausted weekly window', () => {
  const limits = usage.normaliseCodexLimits({
    limitId: 'codex',
    primary: { usedPercent: 9, windowDurationMins: 300, resetsAt: NOW + 1_962 },
    secondary: { usedPercent: 100, windowDurationMins: 10_080, resetsAt: NOW + 187_115 },
    planType: 'plus',
    rateLimitReachedType: 'rate_limit_reached',
  });
  const result = usage.evaluateWindows(limits.windows, NOW, { reachedType: limits.reachedType });
  assert.equal(result.status, 'exhausted');
  assert.equal(result.resetsAt, NOW + 187_115);
  assert.deepEqual(result.windows.map((w) => w.name), ['5시간', '주간']);
});

test('treats a Codex window whose reset time has passed as reset', () => {
  const limits = usage.normaliseCodexLimits({
    primary: { used_percent: 100, window_minutes: 300, resets_at: NOW - 10 },
    secondary: { used_percent: 40, window_minutes: 10_080, resets_at: NOW + 1_000 },
    rate_limit_reached_type: 'rate_limit_reached',
  });
  const result = usage.evaluateWindows(limits.windows, NOW, { reachedType: limits.reachedType, stale: true });
  assert.equal(result.status, 'ok');
  assert.equal(result.windows[0].effectivePercent, 0);
  assert.equal(result.resetsAt, NOW + 1_000);
});

test('reads only codex-limit token_count records from session logs', () => {
  const base = { timestamp: '2026-12-08T03:01:35.396Z', type: 'event_msg' };
  assert.equal(usage.codexLogRecord({ ...base, payload: { type: 'token_count', rate_limits: { limit_id: 'premium', primary: null, secondary: null } } }), null);
  assert.equal(usage.codexLogRecord({ ...base, payload: { type: 'item_completed', rate_limits: {} } }), null);
  const parsed = usage.codexLogRecord({ ...base, payload: { type: 'token_count', rate_limits: { limit_id: 'codex', primary: { used_percent: 6, window_minutes: 300, resets_at: NOW } } } });
  assert.equal(parsed.windows[0].usedPercent, 6);
  assert.equal(parsed.observedAt, Date.parse(base.timestamp));
});

test('Claude rejection records mark exhaustion only until their reset time', () => {
  const record = {
    type: 'assistant',
    timestamp: '2026-12-07T07:55:40.581Z',
    apiErrorParams: { rate_limit_info: { status: 'rejected', resetsAt: NOW + 600, rateLimitType: 'five_hour' } },
  };
  const latest = usage.claudeLogRecord(record);
  assert.equal(usage.evaluateClaude(latest, NOW).status, 'exhausted');
  assert.equal(usage.evaluateClaude(latest, NOW + 601).status, 'unknown');
  assert.equal(usage.evaluateClaude(null, NOW).status, 'unknown');
  assert.equal(usage.claudeLogRecord({ type: 'user', apiErrorParams: record.apiErrorParams }), null);
});

test('parses agy usage JSON remaining fractions', () => {
  const windows = usage.parseAgyUsage({
    command: { data: { groups: [{ name: 'Gemini Models', buckets: [{ window: 'weekly', remaining_fraction: 0.371, reset_time: '2026-12-14T07:56:48Z' }] }] } },
  });
  assert.equal(windows[0].usedPercent, 62.9);
  assert.equal(windows[0].resetsAt, Date.parse('2026-12-14T07:56:48Z') / 1000);
  assert.equal(usage.evaluateWindows(windows, NOW).status, 'ok');
  assert.equal(usage.parseAgyUsage({ command: { data: {} } }), null);
});

test('public JSON keeps only whitelisted fields', () => {
  const pub = usage.toPublic({
    runner: 'codex', status: 'ok', windows: [], resetsAt: null, planType: 'plus',
    observedAt: null, source: 'x', note: null, accountId: 'secret-id',
  });
  assert.deepEqual(Object.keys(pub).sort(), ['note', 'observedAt', 'planType', 'resetsAt', 'runner', 'source', 'status', 'statusLabel', 'windows']);
});
