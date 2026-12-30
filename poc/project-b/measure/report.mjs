// 측정 결과 묶기: <결과 디렉터리>/raw.ndjson + checklist.md → result.json(하나의 JSON) + result.md(표)
//   node measure/report.mjs results/<호스트>-<시각>
// 측정 스크립트(measure.sh, measure.ps1)가 끝날 때 자동으로 부른다. 체크리스트를 채운 뒤 다시 실행하면 결과에 합쳐진다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PERMISSION_RE = /E_POC_PERMISSION|not allowed/i;
export const STATES = ['main_idle', 'tray_hidden', 'popup_hidden', 'tray_destroyed', 'popup_destroyed'];
const STATE_LABEL = {
  main_idle: '메인 창 표시',
  tray_hidden: '트레이 상주 · 숨김(웹뷰 유지)',
  popup_hidden: '팝업 표시(숨김 상태에서 SSE)',
  tray_destroyed: '트레이 상주 · 파괴(웹뷰 없음)',
  popup_destroyed: '팝업 표시(파괴 상태에서 SSE)',
};

const median = (xs) => {
  const v = xs.filter((x) => typeof x === 'number' && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : +((v[m - 1] + v[m]) / 2).toFixed(2);
};

export function readRaw(file) {
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .flatMap((l) => {
      try {
        return [JSON.parse(l.replace(/^﻿/, ''))];
      } catch {
        return [{ kind: 'parse_error', line: l.slice(0, 200) }];
      }
    });
}

/** 체크리스트 표에서 | ID | 항목 | ... | 결과 | 메모 | 행을 읽는다. 결과 칸이 비어 있으면 '사용자 측정'으로 남긴다. */
export function readChecklist(file) {
  if (!fs.existsSync(file)) return [];
  const rows = [];
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\|\s*((?:G|M|P|S)-[\w.-]+)\s*\|(.*)\|\s*$/);
    if (!m) continue;
    const cells = m[2].split('|').map((c) => c.trim());
    const [item, stack, how, result = '', note = ''] = cells;
    rows.push({ id: m[1], item, stack, how, result: result || '사용자 측정', note });
  }
  return rows;
}

export function g5Verdict(rec) {
  if (!rec?.main?.length || !rec?.popup?.length) return { verdict: 'no-data', reasons: ['메인 또는 팝업 결과 없음'] };
  const reasons = [];
  const mainFail = rec.main.filter((r) => !r.ok);
  if (mainFail.length) reasons.push(`① 메인 창 실패: ${mainFail.map((r) => r.cmd).join(', ')}`);
  const popupOk = rec.popup.filter((r) => r.ok);
  if (popupOk.length) reasons.push(`② 팝업에서 허용됨: ${popupOk.map((r) => r.cmd).join(', ')}`);
  const notPerm = rec.popup.filter((r) => !r.ok && !PERMISSION_RE.test(r.error || ''));
  if (notPerm.length) reasons.push(`② 권한 오류가 아닌 실패: ${notPerm.map((r) => `${r.cmd}(${r.error})`).join(', ')}`);
  if (!(rec.routes || []).includes('/notifications/g5-popup')) reasons.push('③ 팝업 클릭 후 /notifications/g5-popup 이동 미확인');
  return { verdict: reasons.length ? 'fail' : 'pass', reasons };
}

export function summarize(records, checklist = []) {
  const env = records.find((r) => r.kind === 'env') || {};
  const stacks = [...new Set(records.filter((r) => r.stack).map((r) => r.stack))];
  const out = {
    schema: 'project-b-poc-measure/2',
    generated_at: new Date().toISOString(),
    env,
    note: '이 결과는 PoC 측정값이며 기술 스택 결정이 아니다. 결정은 TECH_STACK_COMPARISON.md 9장 사용자 결정 항목으로 한다.',
    build: records.filter((r) => r.kind === 'build'),
    sizes: records.filter((r) => r.kind === 'size'),
    runtime: {},
    g1: {},
    g5: {},
    m2: {},
    checklist,
    errors: records.filter((r) => r.kind === 'error' || r.kind === 'parse_error'),
  };
  for (const s of stacks) {
    const rt = records.filter((r) => r.kind === 'runtime' && r.stack === s);
    if (rt.length) {
      const startups = [...new Map(rt.map((r) => [r.run, r.startup_ms])).values()];
      const states = {};
      for (const st of STATES) {
        const xs = rt.filter((r) => r.state === st);
        if (!xs.length) continue;
        states[st] = {
          label: STATE_LABEL[st],
          runs: xs.length,
          rss_mb_avg: median(xs.map((r) => r.rss_mb_avg)),
          rss_mb_max: median(xs.map((r) => r.rss_mb_max)),
          cpu_pct_avg: median(xs.map((r) => r.cpu_pct_avg)),
          private_mb_avg: median(xs.map((r) => r.private_mb_avg)),
          pss_mb_avg: median(xs.map((r) => r.pss_mb_avg)),
          proc_count: median(xs.map((r) => r.proc_count)),
          renderer_procs: median(xs.map((r) => r.renderer_procs)),
          procs_example: xs[0].procs,
        };
      }
      out.runtime[s] = { startup_ms: { median: median(startups), runs: startups }, states };
    }
    const g1 = records.filter((r) => r.kind === 'g1' && r.stack === s);
    if (g1.length) {
      const by = (state) => {
        const xs = g1.filter((r) => r.state === state);
        if (!xs.length) return 'no-data';
        return xs.every((r) => r.popup_rendered) ? 'pass' : 'fail';
      };
      const destroyedClean = rt.filter((r) => r.state === 'tray_destroyed').every((r) => r.renderer_procs === 0);
      out.g1[s] = {
        hidden_sse_popup: by('hidden'),
        destroyed_sse_popup: by('destroyed'),
        destroyed_no_renderer: rt.some((r) => r.state === 'tray_destroyed') ? (destroyedClean ? 'pass' : 'fail') : 'no-data',
        runs: g1,
      };
    }
    const g5 = records.filter((r) => r.kind === 'g5' && r.stack === s).pop();
    if (g5) out.g5[s] = { ...g5Verdict(g5), main: g5.main, popup: g5.popup, routes: g5.routes };
    const m2 = records.filter((r) => r.kind === 'm2' && r.stack === s);
    if (m2.length) out.m2[s] = m2;
  }
  out.user_measure = checklist.filter((c) => c.result === '사용자 측정').map((c) => c.id);
  return out;
}

const fmt = (v, d = 1) => (v === null || v === undefined ? '—' : typeof v === 'number' ? v.toFixed(d) : String(v));
const mib = (b) => (b ? `${(b / 1048576).toFixed(1)} MiB` : '—');

export function toMarkdown(r) {
  const e = r.env || {};
  const L = [];
  L.push(`# Project-B PoC 측정 결과 — ${e.host || '?'} (${e.os_version || e.os || '?'} ${e.arch || ''}, 세션 ${e.session || '-'})`, '');
  L.push(`- 생성: ${r.generated_at}`, `- 조건: ${JSON.stringify(e.settings || {})}`, `- 도구: ${JSON.stringify(e.tools || {})}`, `- ${r.note}`, '');
  L.push('## 1. 기동 시간과 상태별 RAM·CPU (M-1)', '', 'RAM은 앱 프로세스 트리 합계(MB, 렌더러·웹뷰 포함). RSS 합계는 공유 페이지를 중복으로 세므로 Linux는 PSS, Windows는 Private bytes를 함께 본다. CPU는 코어 1개 = 100% 기준. 값은 실행 횟수의 중앙값.', '');
  L.push('| 스택 | 상태 | 기동(ms) | RSS 평균 | RSS 최대 | PSS/Private 평균 | CPU % | 프로세스 수 | 렌더러·웹뷰 프로세스 |', '|---|---|---:|---:|---:|---:|---:|---:|---:|');
  for (const [s, v] of Object.entries(r.runtime)) {
    for (const [st, x] of Object.entries(v.states)) {
      L.push(`| ${s} | ${x.label} | ${st === 'main_idle' ? fmt(v.startup_ms.median, 0) : ''} | ${fmt(x.rss_mb_avg)} | ${fmt(x.rss_mb_max)} | ${fmt(x.pss_mb_avg ?? x.private_mb_avg)} | ${fmt(x.cpu_pct_avg, 2)} | ${fmt(x.proc_count, 0)} | ${fmt(x.renderer_procs, 0)} |`);
    }
  }
  if (!Object.keys(r.runtime).length) L.push('| — | 측정값 없음(run 미실행) | | | | | | | |');
  L.push('', '## 2. 자동 판정', '', '| 항목 | ' + Object.keys({ ...r.g1, ...r.g5 }).join(' | ') + ' |', '|---|' + Object.keys({ ...r.g1, ...r.g5 }).map(() => '---').join('|') + '|');
  const stacks = Object.keys({ ...r.g1, ...r.g5 });
  const row = (label, f) => L.push(`| ${label} | ${stacks.map((s) => f(s) ?? 'no-data').join(' | ')} |`);
  row('G-1 숨김 상태 SSE → 팝업', (s) => r.g1[s]?.hidden_sse_popup);
  row('G-1 파괴 상태 SSE → 팝업', (s) => r.g1[s]?.destroyed_sse_popup);
  row('M-1 파괴 상태에 렌더러·웹뷰 없음', (s) => r.g1[s]?.destroyed_no_renderer);
  row('G-5 창별 권한 대조(①성공 ②거부 ③이동)', (s) => (r.g5[s] ? `${r.g5[s].verdict}${r.g5[s].reasons.length ? ` (${r.g5[s].reasons.join('; ')})` : ''}` : null));
  L.push('', '## 3. 빌드와 설치 파일 크기', '', '| 스택 | 산출물 | 종류 | 크기 |', '|---|---|---|---:|');
  for (const z of r.sizes) L.push(`| ${z.stack} | \`${z.artifact}\` | ${z.label || ''} | ${mib(z.bytes)} (${z.bytes} B) |`);
  L.push('', '| 스택 | 단계 | 시간(s) | 결과 |', '|---|---|---:|---|');
  for (const b of r.build) L.push(`| ${b.stack} | ${b.step} | ${fmt(b.seconds)} | exit ${b.exit} |`);
  L.push('', '## 4. 자동 업데이트 (M-2)', '');
  if (!Object.keys(r.m2).length) L.push('측정값 없음(update 미실행).');
  else {
    L.push('| 스택 | 전송 | 결과 | 버전 | 상세 |', '|---|---|---|---|---|');
    for (const [s, xs] of Object.entries(r.m2)) for (const x of xs) L.push(`| ${s} | ${x.transport} | ${x.result} | ${(x.versions_seen || []).join(' → ')} | ${String(x.detail || '').replace(/\|/g, '/').slice(0, 300)} |`);
  }
  L.push('', '## 5. 사람이 확인하는 항목 (checklist.md)', '', '| ID | 항목 | 스택 | 결과 | 메모 |', '|---|---|---|---|---|');
  for (const c of r.checklist) L.push(`| ${c.id} | ${c.item} | ${c.stack} | ${c.result} | ${c.note} |`);
  if (r.errors.length) {
    L.push('', '## 6. 오류', '');
    for (const x of r.errors) L.push(`- ${x.stack || ''} ${x.message || x.line}`);
  }
  return L.join('\n') + '\n';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = path.resolve(process.argv[2] || '.');
  const r = summarize(readRaw(path.join(dir, 'raw.ndjson')), readChecklist(path.join(dir, 'checklist.md')));
  fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(r, null, 2));
  fs.writeFileSync(path.join(dir, 'result.md'), toMarkdown(r));
  console.log(`결과: ${path.join(dir, 'result.json')}\n표:   ${path.join(dir, 'result.md')}`);
  console.log(toMarkdown(r).split('\n## 3.')[0]);
}
