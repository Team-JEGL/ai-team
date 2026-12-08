// @electron/packager API로 패키징한다(npm 스크립트의 정규식 인자는 Windows cmd에서 ^가 깨진다).
import { packager } from '@electron/packager';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const paths = await packager({
  dir,
  name: 'poc-electron',
  out: path.join(dir, 'out'),
  overwrite: true,
  asar: true,
  ignore: [/^\/out($|\/)/, /^\/test($|\/)/, /^\/scripts($|\/)/, /^\/node_modules($|\/)/, /\.zip$/],
});
console.log(paths.join('\n'));
