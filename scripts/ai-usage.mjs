#!/usr/bin/env node
// Read-only subscription usage-limit check for the Codex, Claude Code and
// Antigravity (agy) runners. Node 20+, no dependencies.
//
// Sources (verified 2026-12-08 on codex-cli 0.174.0, Claude Code 2.1.337, agy 1.5.26):
// - Codex:  `codex app-server` JSON-RPC `account/rateLimits/read` (the read-only query
//           the Codex UI uses), falling back to the newest `token_count.rate_limits`
//           record in ~/.codex/sessions/**/*.jsonl.
// - Claude: Claude Code writes rate-limit details to ~/.claude/projects/**/*.jsonl only
//           when a request is rejected (`apiErrorParams.rate_limit_info`). No local
//           source records the usage percentage.
// - agy:    `agy usage --json` (Show account quota usage; no model turn, 0 tokens).
//
// Never calls a write method (e.g. reset-credit consumption), never reads credential
// files, and prints only whitelisted fields (no account ids, tokens or credit ids).

import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

const STATUS = { ok: '가용', exhausted: '소진', unknown: '미확인' };
const CLI_TIMEOUT_MS = 30_000;
const CLAUDE_SCAN_DAYS = 8;

export function formatTime(epochSeconds) {
  if (!Number.isFinite(epochSeconds)) return null;
  const d = new Date(epochSeconds * 1000);
  const offsetMin = -d.getTimezoneOffset();
  const local = new Date(d.getTime() + offsetMin * 60_000).toISOString().slice(0, 16).replace('T', ' ');
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  return `${local}${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

function windowLabel(minutes) {
  if (minutes === 300) return '5시간';
  if (minutes === 10080) return '주간';
  if (!Number.isFinite(minutes)) return '창';
  return minutes % 1440 === 0 ? `${minutes / 1440}일` : `${minutes}분`;
}

// --- Codex ---------------------------------------------------------------

// Normalises either the app-server shape (camelCase) or the session-log shape
// (snake_case) into { windows, reachedType, planType }.
export function normaliseCodexLimits(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const windows = [];
  for (const key of ['primary', 'secondary']) {
    const w = raw[key];
    if (!w) continue;
    const usedPercent = w.usedPercent ?? w.used_percent;
    const windowMinutes = w.windowDurationMins ?? w.window_minutes;
    const resetsAt = w.resetsAt ?? w.resets_at;
    if (!Number.isFinite(usedPercent)) continue;
    windows.push({ name: windowLabel(windowMinutes), windowMinutes, usedPercent, resetsAt: Number.isFinite(resetsAt) ? resetsAt : null });
  }
  if (windows.length === 0) return null;
  return {
    windows,
    reachedType: raw.rateLimitReachedType ?? raw.rate_limit_reached_type ?? null,
    planType: raw.planType ?? raw.plan_type ?? null,
  };
}

// Applies the clock: a window whose reset time has passed is considered reset.
export function evaluateWindows(windows, nowSec, { reachedType = null, stale = false } = {}) {
  const live = windows.map((w) => {
    const expired = w.resetsAt !== null && w.resetsAt <= nowSec;
    return { ...w, expired, effectivePercent: expired ? 0 : w.usedPercent };
  });
  const blocking = live.filter((w) => !w.expired && w.usedPercent >= 100);
  let status;
  if (blocking.length > 0) status = 'exhausted';
  else if (reachedType && !stale) status = 'exhausted';
  else status = 'ok';
  const resetCandidates = (blocking.length > 0 ? blocking : live.filter((w) => !w.expired))
    .map((w) => w.resetsAt)
    .filter((v) => v !== null);
  const resetsAt = resetCandidates.length === 0 ? null
    : blocking.length > 0 ? Math.max(...resetCandidates) : Math.min(...resetCandidates);
  return { status, windows: live, resetsAt };
}

function runCodexAppServer(timeoutMs) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn('codex', ['app-server'], { stdio: ['pipe', 'pipe', 'ignore'] });
    } catch (error) {
      resolve({ error: `codex 실행 실패: ${error.code ?? error.message}` });
      return;
    }
    let buffer = '';
    let done = false;
    const finish = (result) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      child.kill();
      resolve(result);
    };
    const timer = setTimeout(() => finish({ error: `codex app-server 응답 없음(${timeoutMs / 1000}초)` }), timeoutMs);
    child.on('error', (error) => finish({ error: `codex 실행 실패: ${error.code ?? error.message}` }));
    child.on('exit', () => finish({ error: 'codex app-server가 응답 전에 종료됨' }));
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      let index;
      while ((index = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, index);
        buffer = buffer.slice(index + 1);
        let message;
        try { message = JSON.parse(line); } catch { continue; }
        if (message.id === 1) {
          if (message.error) { finish({ error: `initialize 오류: ${message.error.message ?? 'unknown'}` }); return; }
          child.stdin.write(`${JSON.stringify({ method: 'initialized' })}\n`);
          child.stdin.write(`${JSON.stringify({ id: 2, method: 'account/rateLimits/read', params: null })}\n`);
        } else if (message.id === 2) {
          if (message.error) finish({ error: `account/rateLimits/read 오류: ${message.error.message ?? 'unknown'}` });
          else finish({ result: message.result });
        }
      }
    });
    child.stdin.on('error', () => {});
    child.stdin.write(`${JSON.stringify({ id: 1, method: 'initialize', params: { clientInfo: { name: 'team-jegl-ai-usage', version: '1.0.0' } } })}\n`);
  });
}

async function listFiles(root, predicate, maxAgeMs) {
  const out = [];
  const cutoff = Date.now() - maxAgeMs;
  async function walk(dir) {
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.isFile() && predicate(entry.name)) {
        try {
          const info = await stat(full);
          if (info.mtimeMs >= cutoff) out.push({ path: full, mtimeMs: info.mtimeMs });
        } catch { /* vanished */ }
      }
    }
  }
  await walk(root);
  return out.sort((a, b) => b.mtimeMs - a.mtimeMs);
}

async function scanJsonl(path, needle, onRecord) {
  const lines = createInterface({ input: createReadStream(path, { encoding: 'utf8' }), crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line.includes(needle)) continue;
    let record;
    try { record = JSON.parse(line); } catch { continue; }
    onRecord(record);
  }
}

export function codexLogRecord(record) {
  if (record?.type !== 'event_msg' || record.payload?.type !== 'token_count') return null;
  const raw = record.payload.rate_limits;
  if (!raw || (raw.limit_id && raw.limit_id !== 'codex')) return null;
  const limits = normaliseCodexLimits(raw);
  if (!limits) return null;
  const observedAt = Date.parse(record.timestamp);
  return Number.isFinite(observedAt) ? { ...limits, observedAt } : null;
}

async function codexFromLogs(home) {
  const root = join(home, '.codex', 'sessions');
  const files = await listFiles(root, (name) => name.endsWith('.jsonl'), 14 * 86_400_000);
  let latest = null;
  // Newest files first; stop once a file older than the best record cannot beat it.
  for (const file of files) {
    if (latest && file.mtimeMs < latest.observedAt) break;
    await scanJsonl(file.path, '"rate_limits"', (record) => {
      const parsed = codexLogRecord(record);
      if (parsed && (!latest || parsed.observedAt > latest.observedAt)) latest = { ...parsed, file: file.path };
    });
  }
  return latest;
}

async function checkCodex({ home, nowSec, offline }) {
  let liveError = null;
  if (!offline) {
    const live = await runCodexAppServer(CLI_TIMEOUT_MS);
    const raw = live.result?.rateLimitsByLimitId?.codex ?? live.result?.rateLimits;
    const limits = live.result ? normaliseCodexLimits(raw) : null;
    if (limits) {
      const evaluated = evaluateWindows(limits.windows, nowSec, { reachedType: limits.reachedType });
      return {
        runner: 'codex',
        ...evaluated,
        planType: limits.planType,
        observedAt: new Date(nowSec * 1000).toISOString(),
        source: 'codex app-server account/rateLimits/read (실시간)',
        note: null,
      };
    }
    liveError = live.error ?? 'account/rateLimits/read 결과에 사용률 창이 없음';
  }
  const logged = await codexFromLogs(home);
  if (!logged) {
    return unknownResult('codex', [liveError, '최근 14일 ~/.codex/sessions 로그에 rate_limits 사용률 기록 없음'].filter(Boolean).join('; '));
  }
  const evaluated = evaluateWindows(logged.windows, nowSec, { reachedType: logged.reachedType, stale: true });
  return {
    runner: 'codex',
    ...evaluated,
    planType: logged.planType,
    observedAt: new Date(logged.observedAt).toISOString(),
    source: `~/.codex/sessions 로그 token_count.rate_limits (${new Date(logged.observedAt).toISOString()} 기록)`,
    note: liveError ? `실시간 조회 실패: ${liveError}` : '오프라인 모드: 로그 기준',
  };
}

// --- Claude Code ---------------------------------------------------------

export function claudeLogRecord(record) {
  if (record?.type !== 'assistant') return null;
  const info = record.apiErrorParams?.rate_limit_info;
  if (!info || !Number.isFinite(info.resetsAt)) return null;
  const observedAt = Date.parse(record.timestamp);
  if (!Number.isFinite(observedAt)) return null;
  return { status: info.status ?? null, resetsAt: info.resetsAt, rateLimitType: info.rateLimitType ?? null, observedAt };
}

export function evaluateClaude(latest, nowSec) {
  const reason = 'Claude Code 로컬 기록은 한도 거부 시점만 남기며 사용률(%)을 기록하지 않음';
  if (!latest) {
    return { status: 'unknown', resetsAt: null, windows: [], note: `${reason}; 최근 ${CLAUDE_SCAN_DAYS}일 거부 기록 없음` };
  }
  const name = latest.rateLimitType === 'five_hour' ? '5시간' : latest.rateLimitType === 'seven_day' ? '주간' : latest.rateLimitType ?? '한도';
  if (latest.status === 'rejected' && latest.resetsAt > nowSec) {
    return {
      status: 'exhausted',
      resetsAt: latest.resetsAt,
      windows: [{ name, windowMinutes: null, usedPercent: 100, effectivePercent: 100, resetsAt: latest.resetsAt, expired: false }],
      note: '거부 기록 기준(사용률 원본 아님)',
    };
  }
  return {
    status: 'unknown',
    resetsAt: null,
    windows: [],
    note: `${reason}; 마지막 거부(${name})는 ${formatTime(latest.resetsAt)}에 초기화됨`,
  };
}

async function checkClaude({ home, nowSec }) {
  const root = join(home, '.claude', 'projects');
  const files = await listFiles(root, (name) => name.endsWith('.jsonl'), CLAUDE_SCAN_DAYS * 86_400_000);
  let latest = null;
  for (const file of files) {
    if (latest && file.mtimeMs < latest.observedAt) break;
    await scanJsonl(file.path, '"rate_limit_info"', (record) => {
      const parsed = claudeLogRecord(record);
      if (parsed && (!latest || parsed.observedAt > latest.observedAt)) latest = parsed;
    });
  }
  const evaluated = evaluateClaude(latest, nowSec);
  return {
    runner: 'claude',
    ...evaluated,
    planType: null,
    observedAt: latest ? new Date(latest.observedAt).toISOString() : null,
    source: latest ? '~/.claude/projects 대화 로그 apiErrorParams.rate_limit_info' : '~/.claude/projects 대화 로그(해당 기록 없음)',
  };
}

// --- Antigravity (agy) ---------------------------------------------------

export function parseAgyUsage(json) {
  const groups = json?.command?.data?.groups;
  if (!Array.isArray(groups)) return null;
  const windows = [];
  for (const group of groups) {
    for (const bucket of group.buckets ?? []) {
      const remaining = bucket.remaining_fraction;
      if (!Number.isFinite(remaining)) continue;
      const resetMs = Date.parse(bucket.reset_time);
      windows.push({
        name: `${group.name ?? 'models'} ${bucket.window === 'weekly' ? '주간' : bucket.window ?? ''}`.trim(),
        windowMinutes: bucket.window === 'weekly' ? 10080 : null,
        usedPercent: Math.round((1 - remaining) * 1000) / 10,
        resetsAt: Number.isFinite(resetMs) ? Math.floor(resetMs / 1000) : null,
      });
    }
  }
  return windows.length > 0 ? windows : null;
}

function runAgyUsage(timeoutMs) {
  return new Promise((resolve) => {
    let stdout = '';
    let child;
    try {
      child = spawn('agy', ['usage', '--json'], { stdio: ['ignore', 'pipe', 'ignore'] });
    } catch (error) {
      resolve({ error: `agy 실행 실패: ${error.code ?? error.message}` });
      return;
    }
    const timer = setTimeout(() => { child.kill(); resolve({ error: `agy usage 응답 없음(${timeoutMs / 1000}초)` }); }, timeoutMs);
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.on('error', (error) => { clearTimeout(timer); resolve({ error: `agy 실행 실패: ${error.code ?? error.message}` }); });
    child.on('close', (code) => {
      clearTimeout(timer);
      try { resolve({ json: JSON.parse(stdout) }); } catch { resolve({ error: `agy usage --json 출력 해석 실패(exit ${code})` }); }
    });
  });
}

async function checkAgy({ nowSec, offline }) {
  if (offline) {
    return unknownResult('agy', '오프라인 모드: agy 로컬 상태 파일(~/.gemini/antigravity-cli)에는 할당량 기록이 없어 `agy usage` 조회가 필요함');
  }
  const res = await runAgyUsage(CLI_TIMEOUT_MS);
  if (res.error) return unknownResult('agy', res.error);
  if (res.json.status && res.json.status !== 'SUCCESS') return unknownResult('agy', `agy usage 상태 ${res.json.status}`);
  const windows = parseAgyUsage(res.json);
  if (!windows) return unknownResult('agy', 'agy usage 출력에 remaining_fraction 없음');
  return {
    runner: 'agy',
    ...evaluateWindows(windows, nowSec),
    planType: null,
    observedAt: new Date(nowSec * 1000).toISOString(),
    source: 'agy usage --json (실시간)',
    note: null,
  };
}

// --- Output --------------------------------------------------------------

function unknownResult(runner, reason) {
  return { runner, status: 'unknown', windows: [], resetsAt: null, planType: null, observedAt: null, source: null, note: reason };
}

export function toPublic(result) {
  return {
    runner: result.runner,
    status: result.status,
    statusLabel: STATUS[result.status],
    windows: result.windows.map((w) => ({
      name: w.name,
      usedPercent: w.effectivePercent ?? w.usedPercent,
      remainingPercent: Math.max(0, Math.round((100 - (w.effectivePercent ?? w.usedPercent)) * 10) / 10),
      resetsAt: w.resetsAt === null ? null : new Date(w.resetsAt * 1000).toISOString(),
      resetPassed: Boolean(w.expired),
    })),
    resetsAt: result.resetsAt === null ? null : new Date(result.resetsAt * 1000).toISOString(),
    planType: result.planType,
    observedAt: result.observedAt,
    source: result.source,
    note: result.note,
  };
}

export function formatLine(result) {
  const usage = result.windows.length === 0 ? '사용률 미확인'
    : result.windows.map((w) => {
      const pct = `${w.effectivePercent ?? w.usedPercent}% 사용`;
      const reset = w.expired ? '초기화 지남' : w.resetsAt ? `초기화 ${formatTime(w.resetsAt)}` : '초기화 미확인';
      return `${w.name} ${pct}(${reset})`;
    }).join(', ');
  const reset = result.resetsAt ? formatTime(result.resetsAt) : '미확인';
  const parts = [
    result.runner.padEnd(6),
    STATUS[result.status],
    usage,
    `초기화 ${reset}`,
    `근거 ${result.source ?? '없음'}`,
  ];
  if (result.note) parts.push(`비고 ${result.note}`);
  return parts.join(' | ');
}

const HELP = `사용법: node scripts/ai-usage.mjs [--json] [--offline] [--runner codex,claude,agy]

Codex·Claude Code·Antigravity(agy)의 구독 사용량 한도를 읽기 전용으로 확인한다.
  --json      JSON 배열로 출력
  --offline   CLI 조회 없이 로컬 로그만 사용(codex 로그, claude 로그)
  --runner    확인할 runner 목록(쉼표 구분)
`;

export async function main(argv = process.argv.slice(2)) {
  const options = { json: false, offline: false, runners: ['codex', 'claude', 'agy'] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') options.json = true;
    else if (arg === '--offline') options.offline = true;
    else if (arg === '--runner') options.runners = String(argv[++i] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    else if (arg === '-h' || arg === '--help') { process.stdout.write(HELP); return 0; }
    else { process.stderr.write(`알 수 없는 옵션: ${arg}\n${HELP}`); return 2; }
  }
  const unknownRunner = options.runners.find((r) => !['codex', 'claude', 'agy'].includes(r));
  if (unknownRunner || options.runners.length === 0) {
    process.stderr.write(`지원하지 않는 runner: ${unknownRunner ?? '(없음)'}\n`);
    return 2;
  }
  const ctx = { home: homedir(), nowSec: Math.floor(Date.now() / 1000), offline: options.offline };
  const checks = { codex: checkCodex, claude: checkClaude, agy: checkAgy };
  const results = await Promise.all(options.runners.map(async (runner) => {
    try { return await checks[runner](ctx); } catch (error) { return unknownResult(runner, `확인 중 오류: ${error.message}`); }
  }));
  if (options.json) process.stdout.write(`${JSON.stringify(results.map(toPublic), null, 2)}\n`);
  else process.stdout.write(`${results.map(formatLine).join('\n')}\n`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().then((code) => { process.exitCode = code; });
}
