"""우리 집 그림에서 지붕·벽·문 자리를 찾아 가림판(assets/village/ext/mask_*.png)을 만든다.
빨강=지붕 · 초록=벽 · 파랑=문. home.js 가 이 가림판으로 집을 고른 빛깔로 물들인다.
쓰기: hero-adventure 폴더에서  python tools/house_mask.py [미리 보기를 둘 폴더]
"""
import sys, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ND
S = sys.argv[1] if len(sys.argv) > 1 else None
SRC = {'hut': 'assets/ep1/prop_house_a.webp', 'choga': 'assets/village/bld_house2.webp', 'giwa': 'assets/village/bld_house3.webp', 'two': 'assets/village/bld_house4.webp'}
# 손으로 잡은 문 자리(그림 안 0~1)
DOOR = {'hut': [(0.22, 0.60), (0.385, 0.62), (0.385, 0.90), (0.22, 0.86)], 'choga': [(0.285, 0.50), (0.46, 0.52), (0.46, 0.765), (0.285, 0.71)],
        'giwa': [(0.70, 0.50), (0.795, 0.47), (0.795, 0.655), (0.70, 0.69)], 'two': [(0.65, 0.57), (0.765, 0.55), (0.765, 0.685), (0.65, 0.715)]}
def hsv(a):
    r, g, b = a[..., 0] / 255., a[..., 1] / 255., a[..., 2] / 255.
    mx, mn = np.maximum(np.maximum(r, g), b), np.minimum(np.minimum(r, g), b); d = mx - mn
    h = np.zeros_like(mx); m = d > 1e-6
    i = m & (mx == r); h[i] = ((g - b)[i] / d[i]) % 6
    i = m & (mx == g); h[i] = (b - r)[i] / d[i] + 2
    i = m & (mx == b); h[i] = (r - g)[i] / d[i] + 4
    return h * 60, np.where(mx > 0, d / np.maximum(mx, 1e-6), 0), mx
sheet = []
for k, p in SRC.items():
    im = Image.open(p).convert('RGBA'); a = np.asarray(im).astype(np.float32); H, Sa, V = hsv(a); al = a[..., 3] > 128
    hh, ww = al.shape
    yy = np.arange(hh)[:, None] / hh; xx = np.arange(ww)[None, :] / ww
    if k in ('hut', 'choga'): roof = al & (H > 24) & (H < 62) & (Sa > 0.38) & (V > 0.3) & ((yy < (0.50 if k == 'hut' else 0.47)) | ((k == 'hut') & (xx > 0.55) & (yy < 0.72) & (H > 34) & (V > 0.5)) | ((H > 36) & (V > 0.62) & (yy < 0.6)) | ((k == 'choga') & (xx > 0.5) & (H > 30) & (yy < 0.585)))
    else: roof = al & (V < 0.42) & ((Sa < 0.32) | ((H > 170) & (H < 300))) & (yy < (0.60 if k == 'giwa' else 0.70))
    if k == 'hut': wall = al & (H > 18) & (H <= 36) & (Sa > 0.2) & (Sa < 0.62) & (V > 0.5) & (V < 0.9) & ~roof & (xx < 0.56)
    else: wall = al & (Sa < 0.2) & (V > 0.6) & (yy < (0.8 if k == 'choga' else 0.72))
    roof = ND.binary_opening(roof, iterations=2); roof = ND.binary_closing(roof, iterations=2)
    wall = ND.binary_opening(wall, iterations=2)
    yy = np.arange(hh)[:, None] / hh
    if k in ('giwa', 'two'): wall &= True
    door = np.zeros_like(al)
    if k in DOOR:
        m = Image.new('L', (ww, hh), 0); ImageDraw.Draw(m).polygon([(x * ww, y * hh) for x, y in DOOR[k]], fill=255)
        door = (np.asarray(m) > 0) & al & (V > 0.3) & ~wall & ~roof
        if k != 'hut': door &= (H > 10) & (H < 50) & (Sa > 0.2)
    roof &= ~door; wall &= ~door
    out = np.zeros((hh, ww, 3), np.uint8); out[..., 0] = roof * 255; out[..., 1] = wall * 255; out[..., 2] = door * 255
    mk = Image.fromarray(out).resize((ww // 2, hh // 2), Image.BILINEAR)
    import os; os.makedirs('assets/village/ext', exist_ok=True); mk.save(f'assets/village/ext/mask_{k}.png', optimize=True)
    # 미리 보기: 지붕 빨강 · 벽 하늘 · 문 초록으로 물들인다
    def tint(mask, col):
        lum = (0.3 * a[..., 0] + 0.59 * a[..., 1] + 0.11 * a[..., 2]); ref = lum[mask].mean() if mask.any() else 128
        o = a.copy()
        for c in range(3): o[..., c] = np.where(mask, np.clip(col[c] * (lum / ref) ** 0.9, 0, 255), a[..., c])
        return o
    b = tint(roof, (214, 80, 70)); a2 = a; a = b; b = tint(wall, (150, 200, 240)); a = b; b = tint(door, (90, 170, 90)); a = a2
    pv = Image.fromarray(b.astype(np.uint8), 'RGBA'); pv.thumbnail((440, 440))
    g = Image.new('RGB', (440, 440), (110, 150, 110)); g.paste(pv, (0, 0), pv)
    d = ImageDraw.Draw(g)
    for t in range(1, 10): d.line([(pv.width * t / 10, 0), (pv.width * t / 10, pv.height)], fill=(255, 255, 255) if t % 5 == 0 else (200, 200, 200), width=1); d.line([(0, pv.height * t / 10), (pv.width, pv.height * t / 10)], fill=(255, 255, 255) if t % 5 == 0 else (200, 200, 200), width=1)
    sheet.append(g); print(k, ww, hh, int(roof.sum()), int(wall.sum()), int(door.sum()))
if S:
    c = Image.new('RGB', (440 * 4, 440)); [c.paste(g, (i * 440, 0)) for i, g in enumerate(sheet)]; c.save(S + '/mask_prev.png')
