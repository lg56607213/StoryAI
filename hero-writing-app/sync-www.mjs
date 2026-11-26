// 게임 원본(../hero-writing)을 앱이 싣는 www 폴더로 복사한다.
import { cpSync, rmSync, mkdirSync } from 'node:fs';
const src = new URL('../hero-writing/', import.meta.url);
const out = new URL('./www/', import.meta.url);
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of ['index.html', 'style.css', 'letters.js', 'game.js', 'mascots', 'fonts']) {
  cpSync(new URL(f, src), new URL(f, out), { recursive: true });
}
console.log('www 준비 완료');
