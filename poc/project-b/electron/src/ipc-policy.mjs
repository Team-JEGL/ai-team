// G-5: 창별 IPC 권한. 메인 프로세스가 발신자(창 종류 + 프레임 출처)를 보고 명령을 허용하거나 거부한다.
// preload 노출 여부와 무관하게, 팝업 렌더러가 'poc' 채널로 직접 보내도 이 검사에서 거부된다.
// GUI와 무관한 순수 함수라 node:test로 검증한다(test/ipc-policy.test.mjs).
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PERMISSION_CODE = 'E_POC_PERMISSION';

// 민감한 명령(토큰 조회·게임 실행·창 생성 포함). 메인 창에서만 허용한다.
export const SENSITIVE_COMMANDS = ['token_read', 'login', 'refresh_token', 'logout', 'launch_dummy', 'set_watch', 'notify_local', 'check_update', 'install_update', 'get_state'];
// G-5 대조 실험에서 메인 창(성공해야 함)과 팝업(거부돼야 함)에 똑같이 보내는 명령.
export const G5_PROBE_COMMANDS = [
  { cmd: 'token_read', args: {}, label: '토큰 조회' },
  { cmd: 'launch_dummy', args: { seconds: 1, exitCode: 0 }, label: '게임(더미) 실행' },
  { cmd: 'notify_local', args: { title: 'G-5 창 생성 대조' }, label: '창 생성' },
];
// 팝업 창이 쓸 수 있는 최소 명령: 메인 창 열기·이동, 팝업 닫기, 준비·로그 보고, G-5 결과 보고.
export const POPUP_ALLOWED = new Set(['popup_click', 'popup_close', 'ui_ready', 'log_ui', 'g5_report']);

export class PermissionError extends Error {
  constructor(cmd, who) {
    super(`${PERMISSION_CODE}: '${cmd}' is not allowed from ${who} window`);
    this.code = PERMISSION_CODE;
  }
}

/**
 * 발신 프레임 URL이 앱 번들의 UI 파일인지 본다. 외부 페이지·다른 파일에서 온 호출은 창 종류와 상관없이 거부한다.
 * @param {string} frameUrl  event.senderFrame.url
 * @param {string} uiIndex   앱이 로드한 index.html 절대 경로
 */
export function isTrustedOrigin(frameUrl, uiIndex) {
  try {
    const u = new URL(frameUrl);
    if (u.protocol !== 'file:') return false;
    return path.resolve(fileURLToPath(u)) === path.resolve(uiIndex);
  } catch {
    return false;
  }
}

/**
 * @param {string} cmd
 * @param {{ kind: 'main'|'popup'|'unknown', frameUrl: string, uiIndex: string, isMainFrame?: boolean }} sender
 * @returns {{ ok: true } | { ok: false, error: PermissionError }}
 */
export function authorize(cmd, sender) {
  if (!isTrustedOrigin(sender.frameUrl, sender.uiIndex) || sender.isMainFrame === false) {
    return { ok: false, error: new PermissionError(cmd, 'untrusted-origin') };
  }
  if (sender.kind === 'main') return { ok: true };
  if (sender.kind === 'popup' && POPUP_ALLOWED.has(cmd)) return { ok: true };
  return { ok: false, error: new PermissionError(cmd, sender.kind) };
}

/** 오류 메시지가 '권한 거부'인지 판별한다(빈 값 반환이나 다른 오류와 구분). Tauri ACL 오류 문구도 받는다. */
export function isPermissionError(message) {
  return /E_POC_PERMISSION|not allowed/i.test(String(message || ''));
}
