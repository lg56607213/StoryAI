"""걸어 다니는 마을의 그림을 작은 화면용(가로세로 55%)으로 한 벌 더 만든다.

world.js 는 화면이 작을 때(휴대전화·보통 모니터) assets/<곳>/s/<이름>.webp 를 먼저 쓰고, 없으면 원래 그림을 쓴다.
큰 고해상도 화면에서만 원래 그림을 받는다. 그림을 새로 만들거나 고친 뒤에 다시 돌린다:

    python hero-adventure/tools/village_small.py
"""
import glob, os, shutil, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
SKIP = ('bg_', 'tale_', 'furn_')  # 건물 안 화면(DOM)에서만 쓰는 그림은 만들지 않는다
SCALE, MIN_H = 0.55, 200

def run():
    n = before = after = 0
    for folder, pat in (('village', '*.webp'), ('ep1', 'prop_*.webp')):
        out = os.path.join(ROOT, folder, 's')
        os.makedirs(out, exist_ok=True)
        for f in sorted(glob.glob(os.path.join(ROOT, folder, pat))):
            name = os.path.basename(f)
            if name.startswith(SKIP):
                continue
            dst = os.path.join(out, name)
            im = Image.open(f)
            if im.height < MIN_H:
                shutil.copyfile(f, dst)
            else:
                im = im.convert('RGBA')
                im = im.resize((max(1, round(im.width * SCALE)), max(1, round(im.height * SCALE))), Image.LANCZOS)
                im.save(dst, 'WEBP', quality=84, method=6)
            n += 1; before += os.path.getsize(f); after += os.path.getsize(dst)
    print(f'{n}장 · 원래 {before // 1024}KB → 작은 그림 {after // 1024}KB')

if __name__ == '__main__':
    sys.exit(run())
