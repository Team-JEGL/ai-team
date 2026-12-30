// M-2 업데이트 시험 준비(측정 스크립트가 호출한다). 운영 배포 설정이 아니다.
//
//   node measure/update-prep.mjs tauri-overlay  <out.json> <version> <https|http-poc> <pubkey-file>
//       Tauri 설정 오버레이(tauri build --config)를 만든다. 기본 tauri.conf.json에는 업데이트 설정이 없다.
//       http-poc일 때만 dangerousInsecureTransportProtocol=true를 넣는다(3.9: HTTP 루프백은 PoC 전용 설정).
//   node measure/update-prep.mjs tauri-feed     <bundle-dir> <feed-dir> <feed-base-url> <version>
//       새 버전 업데이트 산출물(AppImage / -setup.exe / .app.tar.gz + .sig)을 피드로 복사하고 latest.json을 쓴다.
//   node measure/update-prep.mjs electron-mac-feed <app-dir(.app 포함 디렉터리)> <feed-dir> <feed-base-url> <version> <arch>
//       .app을 zip으로 묶고 Squirrel.Mac 정적 피드(releases.json)를 쓴다. 무서명이라 autoUpdater 실행은 하지 않는다.
//   node measure/update-prep.mjs electron-win-feed <packaged-dir> <out-dir> <version>
//       electron-winstaller로 Squirrel.Windows 설치 파일(Setup.exe)과 피드(RELEASES, nupkg)를 만든다(Windows 전용). 서명하지 않는다.
//   node measure/update-prep.mjs feed-base <https|http-poc>
//       피드 기준 URL을 출력한다.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HTTPS_BASE = process.env.POC_FEED_HTTPS || 'https://127.0.0.1:8443/updates';
const HTTP_BASE = process.env.POC_FEED_HTTP || 'http://127.0.0.1:8787/updates';
const [cmd, ...a] = process.argv.slice(2);

function feedBase(transport) {
  if (transport === 'https') return HTTPS_BASE;
  if (transport === 'http-poc') return HTTP_BASE;
  throw new Error(`transport는 https 또는 http-poc: ${transport}`);
}

function tauriPlatformKey(file) {
  const arch = /aarch64|arm64/.test(file) ? 'aarch64' : 'x86_64';
  if (file.endsWith('.AppImage')) return `linux-${arch}`;
  if (file.endsWith('-setup.exe')) return `windows-${arch}`;
  if (file.endsWith('.msi')) return `windows-${arch}-msi`;
  if (file.endsWith('.app.tar.gz')) return `darwin-${process.arch === 'arm64' ? 'aarch64' : 'x86_64'}`;
  return null;
}

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

const commands = {
  'feed-base': ([transport]) => console.log(feedBase(transport)),

  'tauri-overlay': ([out, version, transport, pubkeyFile]) => {
    const pubkey = fs.readFileSync(pubkeyFile, 'utf8').trim();
    const updater = {
      pubkey,
      endpoints: [`${feedBase(transport)}/tauri/latest.json`],
      windows: { installMode: 'passive' },
    };
    if (transport === 'http-poc') updater.dangerousInsecureTransportProtocol = true; // PoC 전용. 배포 설정에 넣지 않는다.
    const overlay = { version, bundle: { createUpdaterArtifacts: true }, plugins: { updater } };
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(overlay, null, 2));
    console.log(out);
  },

  'tauri-feed': ([bundleDir, feedDir, base, version]) => {
    const dst = path.join(feedDir, 'tauri');
    fs.mkdirSync(dst, { recursive: true });
    const platforms = {};
    for (const f of walk(bundleDir)) {
      const key = tauriPlatformKey(f);
      if (!key || !fs.existsSync(`${f}.sig`)) continue;
      const name = path.basename(f);
      fs.copyFileSync(f, path.join(dst, name));
      platforms[key] = { signature: fs.readFileSync(`${f}.sig`, 'utf8').trim(), url: `${base}/tauri/${encodeURIComponent(name)}` };
      // Tauri는 windows-x86_64 키가 없으면 -nsis/-msi 키를 찾는다. NSIS를 기본으로 둔다.
      if (key === `windows-${key.split('-')[1]}`) platforms[`${key}-nsis`] = platforms[key];
    }
    if (!Object.keys(platforms).length) throw new Error(`서명된 업데이트 산출물을 찾지 못했다: ${bundleDir}`);
    const latest = { version, notes: 'Project-B PoC M-2 시험 업데이트', pub_date: new Date().toISOString(), platforms };
    fs.writeFileSync(path.join(dst, 'latest.json'), JSON.stringify(latest, null, 2));
    console.log(JSON.stringify(Object.keys(platforms)));
  },

  'electron-mac-feed': ([appParent, feedDir, base, version, arch]) => {
    const dst = path.join(feedDir, 'electron', `darwin-${arch}`);
    fs.mkdirSync(dst, { recursive: true });
    const zip = path.join(dst, `poc-electron-${version}.zip`);
    fs.rmSync(zip, { force: true });
    // ditto는 macOS에서 .app 서명·확장 속성을 보존하는 표준 zip 도구다.
    execFileSync('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', path.join(appParent, 'poc-electron.app'), zip]);
    const url = `${base}/electron/darwin-${arch}/${path.basename(zip)}`;
    const feed = { currentRelease: version, releases: [{ version, updateTo: { version, pub_date: new Date().toISOString(), notes: 'PoC', name: version, url } }] };
    fs.writeFileSync(path.join(dst, 'releases.json'), JSON.stringify(feed, null, 2));
    console.log(zip);
  },

  'electron-win-feed': async ([packagedDir, outDir, version]) => {
    const require = createRequire(path.join(ROOT, 'electron', 'package.json'));
    const { createWindowsInstaller } = require('electron-winstaller');
    fs.mkdirSync(outDir, { recursive: true });
    await createWindowsInstaller({
      appDirectory: packagedDir,
      outputDirectory: outDir,
      exe: 'poc-electron.exe',
      name: 'project_b_poc_electron',
      title: 'Project-B PoC (Electron)',
      authors: 'Team-JEGL PoC',
      description: 'Project-B PoC',
      version,
      setupExe: `poc-electron-${version}-Setup.exe`,
      noMsi: true,
      noDelta: true,
    });
    console.log(fs.readdirSync(outDir).join('\n'));
  },
};

const fn = commands[cmd];
if (!fn) {
  console.error(`usage: update-prep.mjs ${Object.keys(commands).join('|')} ...`);
  process.exit(2);
}
await fn(a);
