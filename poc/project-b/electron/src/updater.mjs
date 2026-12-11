// M-2 Electron 업데이트(TECH_STACK_COMPARISON.md 3.9 표).
//  - Windows: Squirrel.Windows 내장 autoUpdater로 확인·다운로드·적용(정적 피드: RELEASES + nupkg)
//  - macOS: autoUpdater를 실행하지 않는다(Squirrel.Mac은 코드 서명 필수). 정적 피드 메타데이터(releases.json)만 점검
//  - Linux: 내장 경로 없음을 기록
// 피드 기본값은 로컬 HTTPS(https://127.0.0.1:8443/updates). HTTP 루프백은 POC_UPDATE_FEED로 바꾸는 실험 경로이며 배포 설정이 아니다.

export const DEFAULT_FEED = 'https://127.0.0.1:8443/updates';

export function compareVersions(a, b) {
  const pa = String(a).split(/[.+-]/).map((x) => parseInt(x, 10) || 0);
  const pb = String(b).split(/[.+-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return Math.sign(d);
  }
  return 0;
}

export function feedUrl(base, platform, arch) {
  return `${base.replace(/\/$/, '')}/electron/${platform}-${arch}`;
}

/**
 * Squirrel.Mac 정적 피드(RELEASES.json 형식) 점검. 네트워크 없이 형식과 버전만 본다.
 * {"currentRelease":"0.1.1","releases":[{"version":"0.1.1","updateTo":{"version":"0.1.1","pub_date":"...","name":"0.1.1","notes":"","url":"https://.../x.zip"}}]}
 */
export function validateMacFeed(feed, currentVersion, feedBase) {
  const problems = [];
  if (!feed || typeof feed.currentRelease !== 'string') problems.push('currentRelease 없음');
  const rel = Array.isArray(feed?.releases) ? feed.releases.find((r) => r.version === feed.currentRelease) : null;
  if (!rel) problems.push('currentRelease에 해당하는 releases 항목 없음');
  const to = rel?.updateTo;
  if (!to?.url) problems.push('updateTo.url 없음');
  else {
    try {
      const u = new URL(to.url);
      if (u.protocol !== 'https:') problems.push(`updateTo.url이 https가 아님(${u.protocol}) — macOS ATS 대상`);
      if (feedBase && new URL(feedBase).host !== u.host) problems.push('updateTo.url이 피드와 다른 호스트');
      if (!u.pathname.endsWith('.zip')) problems.push('updateTo.url이 .zip이 아님');
    } catch {
      problems.push('updateTo.url 형식 오류');
    }
  }
  if (to && to.version !== feed.currentRelease) problems.push('updateTo.version과 currentRelease 불일치');
  const newer = feed?.currentRelease ? compareVersions(feed.currentRelease, currentVersion) > 0 : false;
  if (!newer) problems.push(`피드 버전(${feed?.currentRelease})이 현재 버전(${currentVersion})보다 높지 않음`);
  return { ok: problems.length === 0, latest: feed?.currentRelease, url: to?.url, problems };
}

/**
 * @param {{ platform: string, arch: string, currentVersion: string, feedBase: string, install: boolean,
 *           autoUpdater?: import('electron').AutoUpdater, fetchImpl?: typeof fetch, report: (phase: string, detail: object) => void }} o
 */
export async function runUpdate(o) {
  const transport = new URL(o.feedBase).protocol.replace(':', '');
  const base = { transport, feed: feedUrl(o.feedBase, o.platform, o.arch) };
  if (o.platform === 'linux') {
    const detail = { ...base, supported: false, reason: 'Electron 내장 autoUpdater는 Linux를 지원하지 않음(3.9). 대체 경로는 별도 비교 항목' };
    o.report('unsupported', detail);
    return detail;
  }
  if (o.platform === 'darwin') {
    // 무서명 PoC: autoUpdater를 부르지 않고 메타데이터만 점검한다.
    const f = o.fetchImpl || fetch;
    try {
      const res = await f(`${base.feed}/releases.json`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`releases.json HTTP ${res.status}`);
      const v = validateMacFeed(await res.json(), o.currentVersion, o.feedBase);
      if (v.url) {
        const z = await f(v.url, { method: 'HEAD' });
        if (!z.ok) v.problems.push(`zip HEAD HTTP ${z.status}`);
        v.zipBytes = Number(z.headers.get('content-length') || 0);
        if (!v.zipBytes) v.problems.push('zip 크기 0 또는 알 수 없음');
        v.ok = v.problems.length === 0;
      }
      const detail = { ...base, mode: 'metadata-only', ...v };
      o.report(v.ok ? 'metadata-ok' : 'metadata-fail', detail);
      return detail;
    } catch (e) {
      const detail = { ...base, mode: 'metadata-only', ok: false, error: String(e.message || e) };
      o.report('error', detail);
      return detail;
    }
  }
  // win32: Squirrel.Windows
  const au = o.autoUpdater;
  return new Promise((resolve) => {
    const done = (phase, detail) => {
      au.removeAllListeners();
      o.report(phase, { ...base, ...detail });
      resolve({ phase, ...base, ...detail });
    };
    au.on('error', (e) => done('error', { error: String(e?.message || e) }));
    au.on('update-not-available', () => done('checked', { available: false }));
    au.on('update-available', () => o.report('checked', { ...base, available: true }));
    au.on('update-downloaded', (_e, notes, version) => {
      o.report('downloaded', { ...base, version });
      if (o.install) {
        o.report('installed', { ...base, version, note: 'quitAndInstall 호출, 재시작 후 새 버전 ready 보고로 판정' });
        setTimeout(() => au.quitAndInstall(), 500);
      } else done('downloaded', { version });
    });
    try {
      au.setFeedURL({ url: base.feed });
      au.checkForUpdates();
    } catch (e) {
      done('error', { error: String(e?.message || e) });
    }
  });
}

/** Squirrel.Windows 설치·갱신 이벤트 처리. true면 앱은 바로 종료해야 한다. */
export function handleSquirrelEvent(argv, { spawnUpdate, quit }) {
  const ev = argv.find((a) => a.startsWith('--squirrel-'));
  if (!ev) return false;
  if (ev === '--squirrel-install' || ev === '--squirrel-updated') spawnUpdate(['--createShortcut', 'poc-electron.exe']);
  else if (ev === '--squirrel-uninstall') spawnUpdate(['--removeShortcut', 'poc-electron.exe']);
  else if (ev === '--squirrel-firstrun') return false; // 설치 직후 첫 실행은 정상 실행
  setTimeout(quit, 1000);
  return true;
}
