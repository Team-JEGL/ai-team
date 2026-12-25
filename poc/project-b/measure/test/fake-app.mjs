// measure.sh/measure.ps1 흐름 검증용 가짜 앱(디스플레이 없는 CI·호스트용). 실제 앱 수치가 아니다.
// ready 보고, SSE 구독, hide-main/destroy-main/notify/close-popup/quit 제어에 반응하고 자식 프로세스로 창을 흉내 낸다.
// G-5는 흉내 내지 않는다(측정 스크립트의 '결과 누락' 경로를 확인하는 용도).
import { spawn } from 'node:child_process';
const MOCK = process.env.POC_MOCK_URL || 'http://127.0.0.1:8787';
const STACK = process.env.FAKE_STACK || 'electron';
const child = (mb) => spawn(process.execPath, ['-e', `const b=Buffer.alloc(${mb}*1024*1024,1);setInterval(()=>b[0]++,1000)`], { stdio: 'ignore' });
let main = child(40);
let popup = null;
setTimeout(() => fetch(`${MOCK}/poc/ready?stack=${STACK}&window=main&version=0.0.0-fake`), 300);
const res = await fetch(`${MOCK}/events`);
const dec = new TextDecoder();
let buf = '';
for await (const c of res.body) {
  buf += dec.decode(c, { stream: true });
  let i;
  while ((i = buf.indexOf('\n\n')) >= 0) {
    const block = buf.slice(0, i);
    buf = buf.slice(i + 2);
    const ev = block.match(/^event: (.*)$/m)?.[1];
    const data = JSON.parse(block.match(/^data: (.*)$/m)?.[1] || '{}');
    if (ev === 'notification') (popup = child(10)), fetch(`${MOCK}/poc/ready?stack=${STACK}&window=popup&id=${encodeURIComponent(data.id)}`);
    // hide-main: 창(자식 프로세스)을 그대로 둔다. destroy-main: 창을 모두 없앤다.
    if (ev === 'control' && data.action === 'destroy-main') main?.kill(), popup?.kill(), (main = null), (popup = null);
    if (ev === 'control' && data.action === 'close-popup') popup?.kill(), (popup = null);
    if (ev === 'control' && data.action === 'quit') main?.kill(), popup?.kill(), process.exit(0);
  }
}
