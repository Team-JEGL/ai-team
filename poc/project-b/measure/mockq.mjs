// 측정 스크립트용 모의 서버 조회 도우미(measure.sh, measure.ps1 공용). 종료 코드로 조건 충족 여부를 알린다.
//   node measure/mockq.mjs <mock-url> startup <stack>          기동 시간(ms) 출력, 아직 없으면 exit 1
//   node measure/mockq.mjs <mock-url> popup <id>               팝업이 그려졌으면 exit 0
//   node measure/mockq.mjs <mock-url> g5 <stack>               G-5 메인·팝업 결과와 이동 경로가 모두 오면 g5 레코드(JSON) 출력
//   node measure/mockq.mjs <mock-url> version <stack> <ver>    그 버전의 메인 창 ready가 보고됐으면 exit 0
//   node measure/mockq.mjs <mock-url> updates <stack>          업데이트 보고 목록(JSON) 출력
//   node measure/mockq.mjs <mock-url> wait-update <stack> <phase...>  해당 phase 보고가 있으면 마지막 보고 출력
const [base, cmd, ...a] = process.argv.slice(2);
let s;
try {
  s = await (await fetch(`${base}/poc/status`, { signal: AbortSignal.timeout(5000) })).json();
} catch {
  process.exit(3);
}
const stackOf = (xs, stack) => (xs || []).filter((x) => x.stack === stack);
switch (cmd) {
  case 'startup': {
    const v = s.startupMs?.[a[0]];
    if (v === undefined) process.exit(1);
    console.log(v);
    break;
  }
  case 'popup':
    process.exit((s.popups || []).some((p) => p.id === a[0]) ? 0 : 1);
    break;
  case 'g5': {
    const g = stackOf(s.g5, a[0]);
    const main = g.filter((x) => x.window === 'main').pop();
    const popup = g.filter((x) => x.window === 'popup').pop();
    const routes = stackOf(s.routes, a[0]).map((r) => r.route);
    if (!main || !popup || !routes.includes('/notifications/g5-popup')) {
      if (process.env.FINAL) console.log(JSON.stringify({ kind: 'g5', stack: a[0], main: main?.results || [], popup: popup?.results || [], routes }));
      process.exit(1);
    }
    console.log(JSON.stringify({ kind: 'g5', stack: a[0], main: main.results, popup: popup.results, routes }));
    break;
  }
  case 'version':
    process.exit(stackOf(s.versions, a[0]).some((v) => v.version === a[1]) ? 0 : 1);
    break;
  case 'updates':
    console.log(JSON.stringify({ updates: stackOf(s.updates, a[0]), versions: stackOf(s.versions, a[0]).map((v) => v.version) }));
    break;
  case 'wait-update': {
    const hit = stackOf(s.updates, a[0]).filter((u) => a.slice(1).includes(u.phase)).pop();
    if (!hit) process.exit(1);
    console.log(JSON.stringify(hit));
    break;
  }
  default:
    console.error('unknown command');
    process.exit(2);
}
