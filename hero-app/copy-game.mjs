// 게임 화면(hero-adventure)을 앱 안(www)에 넣는다. `npm run sync` · `aab` 가 먼저 부른다.
// 목소리 녹음(mp3 약 280MB)은 플레이스토어 용량 한도 때문에 빼고, 앱이 서버에서 받아 온다(MainActivity.java).
import { cpSync, rmSync, mkdirSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const game = join(here, '..', 'hero-adventure');
const www = join(here, 'www');
const SKIP_DIRS = new Set(['tools', 'docs', '__pycache__']);

rmSync(www, { recursive: true, force: true });
mkdirSync(www);
cpSync(game, www, {
  recursive: true,
  filter: (src) => {
    const parts = relative(game, src).split(sep);
    if (SKIP_DIRS.has(parts[0]) || parts.some((p) => p.startsWith('.'))) return false;
    if (parts[0] === 'assets' && parts.at(-1).endsWith('.json')) return false; // 녹음, 그림을 만들 때만 쓰는 목록
    return !/\.(py|pyc|mp3)$/i.test(src);
  },
});
cpSync(join(here, 'offline.html'), join(www, 'offline.html'));

if (!existsSync(join(www, 'index.html'))) throw new Error('hero-adventure/index.html 이 없습니다');
let files = 0, bytes = 0;
const walk = (d) => readdirSync(d, { withFileTypes: true }).forEach((e) => {
  const p = join(d, e.name);
  if (e.isDirectory()) walk(p); else { files++; bytes += statSync(p).size; }
});
walk(www);
console.log(`게임 화면 ${files}개, ${(bytes / 1048576).toFixed(1)}MB 를 www 에 넣었습니다.`);
