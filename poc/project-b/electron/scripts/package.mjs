// @electron/packager API로 패키징한다(npm 스크립트의 정규식 인자는 Windows cmd에서 ^가 깨진다).
// POC_APP_VERSION을 주면 패키지 안 package.json 버전을 바꾼다(M-2 업데이트 시험용 0.1.0 → 0.1.1 빌드).
// POC_OUT을 주면 그 디렉터리에 만든다(기본 electron/out).
import { packager } from '@electron/packager';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const version = process.env.POC_APP_VERSION;
const paths = await packager({
  dir,
  name: 'poc-electron',
  out: process.env.POC_OUT || path.join(dir, 'out'),
  overwrite: true,
  asar: true,
  ...(version ? { appVersion: version, buildVersion: version } : {}),
  ignore: [/^\/out($|\/)/, /^\/test($|\/)/, /^\/scripts($|\/)/, /^\/node_modules($|\/)/, /\.zip$/],
  afterCopy: [
    async ({ buildPath }) => {
      if (!version) return;
      const f = path.join(buildPath, 'package.json');
      const pkg = JSON.parse(fs.readFileSync(f, 'utf8'));
      pkg.version = version;
      fs.writeFileSync(f, JSON.stringify(pkg, null, 2));
    },
  ],
});
console.log(paths.join('\n'));
