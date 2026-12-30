// 공유 UI 빌드 결과(ui/dist)를 electron/renderer로 복사한다(패키징 대상에 포함).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, '../../ui/dist');
const dst = path.resolve(here, '../renderer');
if (!fs.existsSync(path.join(src, 'index.html'))) {
  console.error('ui/dist 없음: 먼저 `npm --prefix ../ui run build`');
  process.exit(1);
}
fs.rmSync(dst, { recursive: true, force: true });
fs.cpSync(src, dst, { recursive: true });
console.log(`copied ${src} -> ${dst}`);
