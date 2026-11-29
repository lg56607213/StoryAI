#!/usr/bin/env python3
"""게임 그림 만들기 — assets/plan.json 의 그림을 Gemini(나노바나나)로 그려 assets/ 에 webp 로 저장한다.

준비: pip install pillow requests
키:   GEMINI_API_KEY 환경변수, 또는 StoryAI 폴더 맨 위 .env 의 GEMINI_API_KEY=...
실행: python hero-adventure/tools/gen_assets.py            # 전부 (이미 있는 그림은 건너뜀)
      python hero-adventure/tools/gen_assets.py --sample   # 시안 2장만 (배경 1, 몬스터 1)
      python hero-adventure/tools/gen_assets.py --only bg,mob --workers 4
끝나면 assets/index.js 가 갱신되어 게임이 그림을 쓴다. 없는 그림은 예전처럼 코드 그림/이모지로 보인다.
"""
import argparse
import base64
import concurrent.futures as cf
import io
import json
import os
import sys
import threading
import time

try:
    import requests
    from PIL import Image, ImageDraw
except ImportError:
    sys.exit('먼저 설치하세요:  pip install pillow requests')

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(HERE)
ASSETS = os.path.join(GAME, 'assets')
MODEL = os.environ.get('GEMINI_IMAGE_MODEL', 'gemini-3.1-flash-image')
URL = 'https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent'
lock = threading.Lock()


def api_key():
    k = os.environ.get('GEMINI_API_KEY', '').strip()
    if k:
        return k
    for p in (os.path.join(GAME, '..', '.env'), os.path.join(GAME, '.env')):
        if os.path.exists(p):
            for line in open(p, encoding='utf-8'):
                if line.strip().startswith('GEMINI_API_KEY='):
                    k = line.split('=', 1)[1].strip().strip('"\'')
                    if k and k.isascii():  # '여기에_키를...' 같은 안내 문구는 키가 아니다
                        return k
    sys.exit('GEMINI_API_KEY 가 없습니다. StoryAI/.env 에 GEMINI_API_KEY=... 를 넣거나 환경변수로 주세요.')


def generate(key, item, model):
    body = {
        'contents': [{'parts': [{'text': item['prompt']}]}],
        'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': item['aspect'], 'imageSize': item['size']}},
    }
    for attempt in range(4):
        try:
            r = requests.post(URL.format(model), headers={'x-goog-api-key': key, 'Content-Type': 'application/json'}, json=body, timeout=180)
            if r.status_code == 400 and 'imageSize' in r.text:  # 모델이 imageSize 를 모르면 빼고 다시
                body['generationConfig']['imageConfig'].pop('imageSize', None)
                continue
            if r.status_code in (429, 500, 502, 503, 504):
                time.sleep(5 * (attempt + 1))
                continue
            r.raise_for_status()
            for cand in r.json().get('candidates', []):
                for part in cand.get('content', {}).get('parts', []):
                    data = (part.get('inlineData') or part.get('inline_data') or {}).get('data')
                    if data:
                        return base64.b64decode(data)
            time.sleep(3)
        except requests.RequestException as e:
            if attempt == 3:
                raise
            time.sleep(5 * (attempt + 1))
    raise RuntimeError('이미지를 받지 못했습니다')


def cut_white(img):
    """테두리에서 이어진 흰 배경만 투명하게 (캐릭터 안의 흰색은 굵은 외곽선 덕분에 남는다)."""
    img = img.convert('RGBA')
    w, h = img.size
    seeds = [(x, 0) for x in range(0, w, 16)] + [(x, h - 1) for x in range(0, w, 16)] + [(0, y) for y in range(0, h, 16)] + [(w - 1, y) for y in range(0, h, 16)]
    for s in seeds:
        r, g, b, a = img.getpixel(s)
        if a and r > 225 and g > 225 and b > 225:
            ImageDraw.floodfill(img, s, (255, 255, 255, 0), thresh=48)
    # 남은 흰 테두리 잔상을 부드럽게
    px = img.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a and r > 240 and g > 240 and b > 240:
                n = 0
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < w and 0 <= yy < h and px[xx, yy][3] == 0:
                        n += 1
                if n:
                    px[x, y] = (r, g, b, 90)
    box = img.getbbox()
    if box:
        pad = 6
        img = img.crop((max(0, box[0] - pad), max(0, box[1] - pad), min(w, box[2] + pad), min(h, box[3] + pad)))
    return img


def save(item, raw):
    img = Image.open(io.BytesIO(raw))
    out = os.path.join(ASSETS, item['file'])
    os.makedirs(os.path.dirname(out), exist_ok=True)
    if item['kind'] == 'bg':
        img = img.convert('RGB')
        if img.width > 2048:
            img = img.resize((2048, round(img.height * 2048 / img.width)), Image.LANCZOS)
        img.save(out, 'WEBP', quality=80, method=6)
    else:
        img = cut_white(img)
        limit = 256 if item['id'].startswith('item_') else 384
        img.thumbnail((limit, limit), Image.LANCZOS)
        img.save(out, 'WEBP', quality=85, method=6)
    return out


def write_index(plan):
    have = lambda it: os.path.exists(os.path.join(ASSETS, it['file']))
    idx = {'bg': {}, 'mob': {}, 'misc': {}, 'npc': {}, 'item': {}}
    files = {it['id']: f"assets/{it['file']}" for it in plan['items'] if have(it)}
    for iid, f in files.items():
        kind, _, rest = iid.partition('_')
        if kind in ('bg', 'mob', 'misc'):
            idx[kind][rest] = f
    for qid, nid in plan['questNpc'].items():
        if nid in files:
            idx['npc'][qid] = files[nid]
    for qid, iid in plan['questItem'].items():
        if iid in files:
            idx['item'][qid] = files[iid]
    with open(os.path.join(ASSETS, 'index.js'), 'w', encoding='utf-8') as f:
        f.write('/* gen_assets.py 가 만든 그림 목록. 손대지 마세요. */\nwindow.ASSETS = ' + json.dumps(idx, ensure_ascii=False, indent=0) + ';\n')
    return sum(len(v) for v in idx.values())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', help='bg,mob,misc,npc,item 중 쉼표로')
    ap.add_argument('--sample', action='store_true', help='시안 2장(배경 1, 몬스터 1)만')
    ap.add_argument('--workers', type=int, default=4)
    ap.add_argument('--redo', help='다시 그릴 그림 id 들 (쉼표로)')
    ap.add_argument('--model', default=MODEL)
    a = ap.parse_args()

    plan = json.load(open(os.path.join(ASSETS, 'plan.json'), encoding='utf-8'))
    items = plan['items']
    if a.sample:
        items = [items[0], next(i for i in items if i['id'].startswith('mob_'))]
    if a.only:
        kinds = a.only.split(',')
        items = [i for i in items if i['id'].split('_')[0] in kinds]
    redo = set((a.redo or '').split(',')) - {''}
    todo = [i for i in items if i['id'] in redo or not os.path.exists(os.path.join(ASSETS, i['file']))]
    print(f'모델 {a.model} · 그릴 그림 {len(todo)}장 (전체 {len(items)}장 중, 이미 있는 건 건너뜀)')
    if not todo:
        print(f'index.js 갱신: {write_index(plan)}장')
        return
    key = api_key()
    done, fail = [0], []

    def work(it):
        try:
            save(it, generate(key, it, a.model))
            with lock:
                done[0] += 1
                print(f'  [{done[0]}/{len(todo)}] {it["id"]}', flush=True)
        except Exception as e:  # noqa: BLE001
            with lock:
                fail.append(it['id'])
                print(f'  ✗ {it["id"]}: {e}', flush=True)

    with cf.ThreadPoolExecutor(a.workers) as ex:
        list(ex.map(work, todo))
    n = write_index(plan)
    print(f'완료 {done[0]}장, 실패 {len(fail)}장 · index.js 에 {n}개 등록')
    if fail:
        print('다시 실행하면 실패한 것만 다시 그립니다:', ','.join(fail))


if __name__ == '__main__':
    main()
