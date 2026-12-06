#!/usr/bin/env python3
"""영어 낱말 그림 만들기 — english_data.js 의 그림 있는 낱말마다 한 장씩 Gemini 로 그린다.

실행: python hero-adventure/tools/english_art.py               # 아직 없는 그림만
      python hero-adventure/tools/english_art.py --only w_dog,w_cat
      python hero-adventure/tools/english_art.py --redo w_egg
      python hero-adventure/tools/english_art.py --reprocess     # 원본에서 게임용 그림만 다시
끝나면 assets/english/index.js (window.ENGLISH_ART) 가 갱신된다. 없는 그림은 게임이 그림말로 보여 준다.
새 낱말은 english_data.js 에 한 줄 더하고 다시 돌리면 된다. 아이(주인공)는 그리지 않는다.
"""
import argparse
import concurrent.futures as cf
import io
import json
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ep1_art as E  # noqa: E402
import village_art as V  # noqa: E402

G = E.G
Image = E.Image
OUT = os.path.join(G.ASSETS, 'english')
RAW = os.path.join(G.HERE, '_raw', 'english')
ROOT = os.path.join(G.HERE, '..')
MAGENTA = {'tree', 'park', 'farm', 'playground', 'sofa', 'mountain', 'river', 'spring', 'windy', 'watermelon', 'market', 'carrot', 'classroom', 'zoo', 'flower', 'tomato', 'strawberry', 'apple', 'fountain', 'library', 'school'}
MASCOT = 'Pengi, a small chubby baby penguin mascot with a round white belly, dark blue back, orange beak and feet and a tiny red scarf'
KIND = {
    'thing': 'Clean picture-dictionary illustration for a kids English word card: {d}. One clear object, chunky and cute, seen from the front.',
    'animal': 'Clean picture-dictionary illustration for a kids English word card: {d}. Adorable chubby animal, whole body, side-front view.',
    'person': 'Clean picture-dictionary illustration for a kids English word card: {d}. Chibi storybook character, whole body, front view, friendly smile.',
    'feeling': 'Clean picture-dictionary illustration for a kids English word card showing a feeling: ' + MASCOT + ', {d}. The feeling must be obvious from the face and the pose. Whole body, front view.',
    'action': 'Clean picture-dictionary illustration for a kids English word card showing an action: ' + MASCOT + ', {d}. The action must be obvious. Whole body.',
    'place': 'Clean picture-dictionary illustration for a kids English word card: {d}. Cute storybook building or place icon, seen from the front and slightly above, any signboard is blank.',
    'scene': 'Clean picture-dictionary illustration for a kids English word card: {d}. A small rounded vignette with a soft irregular edge, like a sticker.',
}
P = []


def load():
    js = "global.window={};require('./english_data.js');const W=window.ENGLISH_DATA.W;console.log(JSON.stringify(Object.values(W).filter(w=>w.art).map(w=>({id:w.art,en:w.en,hint:w.hint,style:w.style,w:w.id}))))"
    out = subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, text=True, encoding='utf-8', check=True).stdout
    for w in json.loads(out):
        key = 'magenta' if w['w'] in MAGENTA else 'green'
        d = w['hint'] or w['en']
        P.append({'id': w['id'], 'kind': 'sprite', 'prompt': f"{E.STYLE} {KIND[w['style']].format(d=d)} {E.sprite(key)}", 'refs': [], 'aspect': '1:1', 'size': '1K',
                  'model': E.FLASH, 'key': key, 'h': 130, 'photo': False})
    # 마을에 오는 외국 손님(8세부터)
    P.append({'id': 'npc_visitor', 'kind': 'sprite', 'prompt': f"{E.STYLE} Friendly traveler character sprite for a cozy kids village game: a cheerful adult backpacker tourist with curly red hair, a green bucket hat, "
              f"a big backpack and a folded paper map in one hand. Standing, front view, warm smile, waving one hand. {E.sprite('magenta')}", 'refs': [], 'aspect': '1:1', 'size': '1K',
              'model': E.FLASH, 'key': 'magenta', 'h': 170, 'photo': False})


def raw_path(i):
    return os.path.join(RAW, i + '.png')


def out_path(it):
    return os.path.join(OUT, it['id'] + '.webp')


def process(it):
    img = Image.open(raw_path(it['id']))
    os.makedirs(OUT, exist_ok=True)
    src = img.convert('RGB')
    img = E.cut_key(img, it['key'])
    if it['key'] == 'magenta':
        img = V.keep_inner(img, src)
    h = it['h']
    s = h * 2 / img.height
    img = img.resize((max(1, round(img.width * s)), h * 2), Image.LANCZOS)
    img.save(out_path(it), 'WEBP', quality=86, method=6)


def write_index():
    idx = {}
    for it in P:
        if os.path.exists(out_path(it)) and os.path.getsize(out_path(it)) > 0:
            w, h = Image.open(out_path(it)).size
            idx[it['id']] = [w, h]
    with open(os.path.join(OUT, 'index.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('/* tools/english_art.py 가 만든다 — 영어 낱말 그림 [가로, 세로]. 파일은 assets/english/<id>.webp */\n')
        f.write('window.ENGLISH_ART = ' + json.dumps(idx, separators=(',', ':')) + ';\n')
    return len(idx)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only')
    ap.add_argument('--redo')
    ap.add_argument('--workers', type=int, default=6)
    ap.add_argument('--reprocess', action='store_true')
    a = ap.parse_args()
    load()
    match = lambda i, pats: any(i == p for p in pats)  # noqa: E731
    only = [s for s in (a.only or '').split(',') if s]
    redo = [s for s in (a.redo or '').split(',') if s]
    items = [it for it in P if not only or match(it['id'], only)]
    os.makedirs(RAW, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    if a.reprocess:
        for it in items:
            if os.path.exists(raw_path(it['id'])):
                process(it)
        print(f'index.js 에 {write_index()}장 등록')
        return
    todo = [it for it in items if match(it['id'], redo) or not os.path.exists(raw_path(it['id']))]
    print(f'그릴 그림 {len(todo)}장 (전체 {len(P)}장)', flush=True)
    key = G.api_key() if todo else None
    fail = []

    def work(it):
        try:
            raw = E.generate(key, it, None)
            Image.open(io.BytesIO(raw)).save(raw_path(it['id']), 'PNG')
            process(it)
            with E.lock:
                print(f'  ok {it["id"]}', flush=True)
        except Exception as e:  # noqa: BLE001
            with E.lock:
                fail.append(it['id'])
                print(f'  FAIL {it["id"]}: {str(e)[:200]}', flush=True)

    with cf.ThreadPoolExecutor(a.workers) as ex:
        list(ex.map(work, todo))
    print(f'실패 {len(fail)}장 · index.js 에 {write_index()}장 등록')
    if fail:
        print('다시 실행하면 실패한 것만 다시 그립니다:', ','.join(fail))


if __name__ == '__main__':
    main()
