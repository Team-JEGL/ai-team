// report.mjs(결과 묶기) 검증: G-5 판정, G-1·M-1 파괴 상태 판정, 체크리스트 읽기, 중앙값.
//   node --test measure/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { g5Verdict, summarize, readChecklist, toMarkdown } from '../report.mjs';

const ok = (cmd) => ({ cmd, ok: true });
const denied = (cmd, error = `Command ${cmd} not allowed by ACL`) => ({ cmd, ok: false, error });
const cmds = ['token_read', 'launch_dummy', 'notify_local'];

test('G-5 통과: ① 메인 성공 ② 팝업 권한 오류 ③ 클릭 이동', () => {
  const v = g5Verdict({ main: cmds.map(ok), popup: cmds.map((c) => denied(c)), routes: ['/', '/g5', '/notifications/g5-popup'] });
  assert.deepEqual(v, { verdict: 'pass', reasons: [] });
});

test('G-5 실패: 팝업에서 허용되거나, 권한 오류가 아닌 실패이거나, 이동이 없으면', () => {
  assert.equal(g5Verdict({ main: cmds.map(ok), popup: [ok('token_read')], routes: ['/notifications/g5-popup'] }).verdict, 'fail');
  const silent = g5Verdict({ main: cmds.map(ok), popup: [denied('token_read', '저장된 refresh token 없음')], routes: ['/notifications/g5-popup'] });
  assert.equal(silent.verdict, 'fail');
  assert.match(silent.reasons.join(), /권한 오류가 아닌/);
  assert.match(g5Verdict({ main: cmds.map(ok), popup: cmds.map((c) => denied(c)), routes: ['/'] }).reasons.join(), /③/);
  assert.equal(g5Verdict({ main: [denied('token_read')], popup: cmds.map((c) => denied(c)), routes: ['/notifications/g5-popup'] }).verdict, 'fail');
  assert.equal(g5Verdict({ main: [], popup: [] }).verdict, 'no-data');
});

test('요약: 상태별 중앙값, G-1 숨김·파괴, 파괴 상태 렌더러 0개 판정', () => {
  const rt = (run, state, rss, rend) => ({ kind: 'runtime', stack: 'tauri', run, state, startup_ms: 500 + run, rss_mb_avg: rss, rss_mb_max: rss, cpu_pct_avg: 1, proc_count: 3, renderer_procs: rend });
  const recs = [
    { kind: 'env', host: 'h', os: 'Linux' },
    rt(1, 'main_idle', 100, 1), rt(2, 'main_idle', 120, 1), rt(3, 'main_idle', 110, 1),
    rt(1, 'tray_destroyed', 40, 0), rt(2, 'tray_destroyed', 42, 1),
    { kind: 'g1', stack: 'tauri', run: 1, state: 'hidden', popup_rendered: true },
    { kind: 'g1', stack: 'tauri', run: 1, state: 'destroyed', popup_rendered: false },
  ];
  const r = summarize(recs);
  assert.equal(r.runtime.tauri.states.main_idle.rss_mb_avg, 110);
  assert.equal(r.runtime.tauri.startup_ms.median, 502);
  assert.equal(r.g1.tauri.hidden_sse_popup, 'pass');
  assert.equal(r.g1.tauri.destroyed_sse_popup, 'fail');
  assert.equal(r.g1.tauri.destroyed_no_renderer, 'fail');
  assert.match(toMarkdown(r), /트레이 상주 · 파괴/);
});

test('체크리스트: 결과 칸이 비면 사용자 측정, 채우면 그대로', () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'poc-cl-')), 'checklist.md');
  fs.writeFileSync(f, '| ID | 항목 | 스택 | 확인 방법 | 결과 | 메모 |\n|---|---|---|---|---|---|\n| G-2c | 알림 소리 | tauri | 듣기 | 통과 | 작게 들림 |\n| G-2b | 포커스 | electron | 입력 | | |\n');
  const rows = readChecklist(f);
  assert.equal(rows.length, 2);
  assert.deepEqual([rows[0].result, rows[0].note], ['통과', '작게 들림']);
  assert.equal(rows[1].result, '사용자 측정');
  assert.deepEqual(summarize([], rows).user_measure, ['G-2b']);
  // 저장소의 체크리스트 원본도 읽을 수 있어야 한다.
  assert.ok(readChecklist(path.resolve(import.meta.dirname, '../CHECKLIST.md')).length >= 20);
});
