// 알림 팝업 창 전용 preload(G-5). 팝업에 필요한 최소 API만 노출한다.
// 판정은 이 목록이 아니라 메인 프로세스의 발신자 검증(src/ipc-policy.mjs)으로 한다.
const { contextBridge, ipcRenderer } = require('electron');

const ALLOWED = new Set(['popup_click', 'popup_close', 'ui_ready', 'log_ui', 'g5_report']);
// G-5 대조 실험용 팝업에서만(셸이 --poc-g5-probe 인자를 줄 때) '침해된 렌더러'를 흉내 내는 원시 IPC를 노출한다.
// 이 경로로 민감 명령을 보내도 메인 프로세스가 권한 오류로 거부해야 G-5 통과다.
const probe = process.argv.includes('--poc-g5-probe');

const api = {
  invoke: (cmd, args) => (ALLOWED.has(cmd) ? ipcRenderer.invoke('poc', cmd, args) : Promise.reject(new Error(`preload: ${cmd} not exposed to popup`))),
  on: () => () => {},
};
if (probe) api.rawInvoke = (cmd, args) => ipcRenderer.invoke('poc', cmd, args);

contextBridge.exposeInMainWorld('pocElectron', api);
