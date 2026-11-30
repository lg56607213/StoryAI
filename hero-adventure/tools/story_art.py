#!/usr/bin/env python3
"""이야기 2화부터의 그림 만들기 — 지도 바닥, 장면 배경, 친구들, 물건을 Gemini 로 그린다.

1화(ep1_art.py)와 다른 점: 장면 그림에 주인공을 그려 넣지 않는다.
아이 얼굴은 캐릭터를 처음 만들 때 한 번만 그리므로, 장면은 배경만 그리고
그 위에 아이의 캐릭터 그림과 단짝·친구 그림을 게임이 올려놓는다 (story.js 의 actors).

실행: python hero-adventure/tools/story_art.py                # 아직 없는 그림만
      python hero-adventure/tools/story_art.py --only map_,bg_
      python hero-adventure/tools/story_art.py --redo npc_octo
      python hero-adventure/tools/story_art.py --reprocess      # 원본에서 게임용 그림만 다시
끝나면 assets/story/index.js 가 갱신된다 (1화 그림 목록 EP1_ART 에 덧붙인다).
"""
import argparse
import concurrent.futures as cf
import io
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ep1_art as E  # noqa: E402

G = E.G
Image = E.Image
OUT = os.path.join(G.ASSETS, 'story')
RAW = os.path.join(G.HERE, '_raw', 'story')
STYLE, PRO, FLASH = E.STYLE, E.PRO, E.FLASH

P = []


def add(id, kind, prompt, refs=(), aspect='1:1', size='1K', model=None, key='green', h=None):
    P.append({'id': id, 'kind': kind, 'prompt': prompt, 'refs': list(refs), 'aspect': aspect, 'size': size,
              'model': model or (FLASH if kind == 'sprite' else PRO), 'key': key, 'h': h, 'photo': False})


def npc(id, desc, key='green', h=180, refs=()):
    add(f'npc_{id}', 'sprite', f'{STYLE} Game NPC character sprite: {desc}. 3/4 front view facing slightly left. {E.sprite(key)}', refs, key=key, h=h)


def prop(id, desc, key='green', h=200, refs=()):
    add(f'prop_{id}', 'sprite', f'{STYLE} ' + E.PROP.format(d=desc, s=E.sprite(key)), refs, key=key, h=h)


def item(id, desc, key='green'):
    add(f'item_{id}', 'sprite', f'{STYLE} Game inventory item icon, chunky and cute, seen from the front: {desc}. {E.sprite(key)}', key=key, h=128)


def gmap(id, desc):
    add(f'map_{id}', 'map', E.MAP + desc + ' A wide trail enters from the middle of the left edge, winds through the middle of the picture and ends in a big round open '
        'clearing in the upper-right area. Everything between the top border and the bottom border is flat, open, walkable ground with no large objects, '
        'so that objects can be placed on top later. The trail continues off the left edge of the picture.', aspect='3:2', size='2K')


BG = (f'{STYLE} Full-screen story cutscene BACKGROUND for a kids adventure game, cinematic composition, rich detailed painted scenery, warm inviting light. '
      'Scenery only: absolutely no characters, no animals, no people and no creatures anywhere. '
      'The lower-middle part of the picture is a wide, flat, open and evenly lit patch of ground, completely empty (characters will be placed on it later). '
      'The painted scene fills the whole picture edge to edge: the ground keeps going, fully painted, right down to the very bottom edge. '
      'No blank band, strip, bar, blurred area, border, frame or panel anywhere - one single continuous picture. '
      'Absolutely no letters, words, numbers or logos anywhere in the picture. ')


def bg(id, desc, refs=()):
    add(f'bg_{id}', 'cut', BG + desc, refs, aspect='16:9', size='2K')


# ── 함께 쓰는 그림 ──
bg('room_portal', "A cozy child's bedroom in the morning: wooden floor with a round star-pattern rug, a window with blue curtains, a bed with a blue star blanket on the left, "
   'a bookshelf and a teddy bear. On the right side of the room a big magical portal has opened - a swirling oval vortex of glowing blue and purple light with sparkles.')

# 1화의 숲과 마을 (영어 이야기·수학 탐험에서 주인공 없이 쓴다)
bg('forest', 'A sunny clearing in an old Korean fairy-tale forest: tall leafy trees and round green bushes around the edges, wild flowers, mushrooms and a mossy log, '
   'soft sunbeams, and a wide flat patch of short grass and earth in front.')
bg('village', 'The yard of a small traditional Korean fairy-tale village: thatched-roof hanok houses with low stone walls, a persimmon tree, big clay jars, '
   'paper lanterns, green hills far behind, and a wide flat sandy yard in front.')

# ── 2화 아기 용의 알: 공룡 골짜기 ──
gmap('dino', 'The GROUND ONLY of a sunny prehistoric dinosaur valley: warm olive-green grass with patches of ochre earth, a sandy dirt trail, big three-toed dinosaur footprints, '
     'tiny ferns, pebbles and small bones, and a dense wall of reddish rocky cliffs with giant ferns only along the very top and bottom borders.')
bg('dino_valley', 'A sunny prehistoric dinosaur valley: giant ferns and cycad palms, reddish rock cliffs, a gently smoking volcano far away under a bright blue sky, a sandy clearing in front.')
bg('dino_nest', 'A sheltered corner of a prehistoric valley under a big rock overhang, with giant ferns on both sides and a soft sandy floor, late-afternoon golden light.')
npc('egg_cold', 'a big magical dragon egg with a cream-white shell and soft red-orange flame-shaped spots, sitting in a round straw nest. The egg is freezing cold: '
    'pale blue frost patches on the shell, tiny snowflake sparkles and little shiver lines around it', h=210)
npc('egg', 'the same big magical dragon egg from the reference (cream-white shell with red-orange flame-shaped spots) in the same round straw nest, now warm and glowing softly golden, '
    'with no frost at all and a small zigzag crack near the top', h=210, refs=['npc_egg_cold'])
npc('babydragon', 'a tiny newborn baby dragon with coral-red scales, a cream belly, tiny orange wings, two small round horns and huge happy eyes, '
    'with a piece of cream eggshell on its head like a little hat, standing with both arms raised', h=170)
npc('tricera', 'a kind old grandfather triceratops standing upright on two legs: warm orange-brown skin, a big bony frill, three horns, white bushy eyebrows and a short white beard, '
    'small round glasses, leaning on a wooden walking stick, gentle smile', h=260)
npc('ptera', 'a cute baby pteranodon with sky-blue wings and a yellow beak, perched on a small grey rock, flapping happily', h=170)
npc('bronto', 'a chubby baby long-neck brontosaurus with soft purple skin and a pale yellow belly, standing on four legs with a big friendly smile', h=230)
prop('fern', 'a big bushy prehistoric fern with long curved green fronds', 'magenta', 220)
prop('cycad', 'a prehistoric cycad palm tree with a thick scaly brown trunk and a crown of long green fronds', 'magenta', 470)
prop('dinorock', 'a big tan sandstone boulder with a few small spiral ammonite fossils on it', 'green', 220)
prop('bones', 'a row of big white curved dinosaur rib bones sticking up out of the ground', 'green', 230)
prop('fire_0', 'a ring of round grey stones on the ground forming an empty campfire pit, with only a little grey ash in the middle', 'green', 240)
prop('fire_1', 'the same ring of round grey stones from the reference, now with dry brown firewood logs stacked in the middle like a small tepee. There is no fire and no smoke yet', 'green', 300,
     refs=['prop_fire_0'])
prop('fire_2', 'the same stone-ring campfire with stacked firewood from the reference, now burning with a big bright cheerful orange and yellow fire and little flying sparks', 'green', 380,
     refs=['prop_fire_1'])
item('wood', 'a small bundle of three brown firewood logs tied together with a rope')
item('stone', 'two small grey flint stones, one striking the other, with tiny yellow sparks between them')
item('fire', 'one small cheerful orange and yellow flame (no face)')

# ── 3화 바닷속 진주 찾기: 바닷속 마을 ──
gmap('sea', 'The GROUND ONLY of a bright underwater sea floor: pale golden rippled sand with soft blue-green light patterns, a trail of lighter smooth sand, '
     'scattered small shells, starfish and pebbles, and a dense wall of colorful coral reef and dark blue rocks only along the very top and bottom borders. Underwater blue-green mood.')
bg('sea_reef', 'A bright underwater coral reef village: colorful corals, swaying seaweed, little shell houses with round windows in the distance, sunbeams coming down through the blue water, '
   'rising bubbles, a sandy sea floor in front.')
bg('sea_cave', 'Inside a big underwater cave: dark blue rock walls, softly glowing blue and pink corals and crystals, a flat round stone platform in the middle of a sandy floor, '
   'a beam of light coming down from a hole above, rising bubbles.')
npc('octo_sad', 'a tiny baby octopus with soft pink-purple skin, a big round head and short curly tentacles, crying with big teary eyes', h=170)
npc('octo', 'the same tiny pink-purple baby octopus from the reference, now smiling brightly and waving two tentacles', h=170, refs=['npc_octo_sad'])
npc('whale_hungry', 'a chubby baby whale with deep blue skin and a white belly, floating with a sad hungry face and one flipper on its tummy, a few small bubbles', h=300)
npc('whale', 'the same chubby deep-blue baby whale from the reference, now laughing happily with sparkling eyes, a little heart above its head', h=300, refs=['npc_whale_hungry'])
npc('clam', 'a giant old grandmother clam with a pearly lavender-white ridged shell, tightly closed and fast asleep, two closed sleepy eyes on the upper shell and small round glasses', h=230)
npc('clam_open', 'the same giant lavender-white grandmother clam from the reference, now wide open and smiling with open eyes, with one large softly glowing white pearl on a pink cushion inside',
    h=260, refs=['npc_clam'])
npc('crab', 'a small bright red crab waving both claws happily', h=120)
npc('seahorse', 'a small yellow-orange seahorse with a curly tail and a friendly smile', h=160)
prop('coral_a', 'a tall pink branching coral', 'green', 270)
prop('coral_b', 'a round cluster of orange and purple tube corals and brain coral', 'green', 210)
prop('seaweed', 'a tall clump of dark green kelp seaweed with wavy leaves', 'magenta', 380)
prop('searock', 'a blue-grey sea rock with an orange starfish and little barnacles on it', 'green', 180)
prop('shell', 'a big pink spiral conch seashell lying on the sand', 'green', 150)
prop('seacave', 'the entrance of an underwater cave: a big arch of dark blue-grey rocks with a dark opening in the middle and a few softly glowing pink corals around it', 'green', 520)
item('bread', 'one round golden-brown loaf of bread')
item('horn', 'a spiral seashell horn trumpet with a small golden mouthpiece')
item('flower', 'one pretty pink flower with five round petals and a yellow center', 'green')

# ── 4화 임금님의 왕관: 정글 ──
gmap('jungle', 'The GROUND ONLY of a deep tropical jungle floor: rich green moss and grass, a reddish-brown dirt trail, big fallen leaves, tiny tropical flowers and roots, '
     'and a dense wall of giant jungle trees, hanging vines and huge leaves only along the very top and bottom borders.')
bg('jungle_village', 'A monkey village deep in a tropical jungle: wooden tree houses with leaf roofs, rope bridges between giant trees, hanging vines, banana plants, '
   'a small wooden throne made of branches at the back, sunbeams through the leaves, a flat earthy clearing in front.')
bg('jungle_fall', 'A hidden jungle waterfall falling into a clear turquoise pool, mossy rocks, giant leaves and bright tropical flowers, a small rainbow in the mist, a flat mossy bank in front.')
npc('mking_sad', 'a small chubby monkey king with golden-brown fur, wearing a red royal cape with white fur trim but NO crown on his head, sitting sadly with teary eyes', h=230)
npc('mking', 'the same small chubby monkey king from the reference in his red royal cape, now wearing a shiny golden crown with red jewels, both arms raised, laughing with joy', h=250,
    refs=['npc_mking_sad'])
npc('parrot', 'a clever red macaw parrot with blue and yellow wing feathers, perched on a short bare wooden stump, one wing raised as if talking', h=200)
npc('elephant', 'a chubby baby elephant with light grey-blue skin and big ears, smiling and spraying a little water from its trunk', h=230)
npc('sloth', 'a sleepy smiling brown sloth hanging from a short bare brown branch', h=170)
prop('jtree', 'a huge jungle tree with thick twisting roots, hanging vines and a dense dark-green canopy', 'magenta', 540)
prop('banana', 'a banana plant with big green leaves and a bunch of yellow bananas', 'magenta', 420)
prop('jflower', 'a giant red tropical flower with five thick petals growing close to the ground between big leaves', 'magenta', 190)
prop('idol', 'an ancient mossy stone statue of a smiling sitting monkey', 'magenta', 320)
prop('bigchest', 'a large ornate wooden treasure chest with golden trim and a big golden keyhole lock on the front, closed', 'green', 300)
prop('bigchest_open', 'the same large wooden treasure chest from the reference, now wide open with warm golden light shining out and a few shiny golden crown pieces and red jewels inside',
     'green', 340, refs=['prop_bigchest'])
item('apple', 'one shiny red apple with a small leaf', 'magenta')
item('key', 'an ornate golden key with a heart-shaped handle')
item('crown', 'a shiny golden crown with red jewels')

# ── 5화 별을 잃어버린 밤: 별빛 언덕 ──
gmap('night', 'The GROUND ONLY of a magical hilltop meadow at night: deep blue-green grass under bright moonlight, a softly glowing pale stone trail, tiny glowing blue and yellow flowers, '
     'and a dense wall of dark blue pine trees and bushes only along the very top and bottom borders. Night colors, but bright and clear enough to see everything.')
bg('night_hill', 'A grassy hilltop at night under a huge dark blue sky with NO stars at all, only a big pale moon half hidden behind clouds, dark pine trees at the sides, '
   'tiny glowing flowers in the grass. Quiet and a little lonely, but gentle.')
bg('night_cloud', 'High above the clouds at night: a wide fluffy cloud floor glowing softly in the moonlight, a huge bright full moon close by, and a shining rainbow bridge '
   'arching from the cloud up to the moon. Deep blue sky.')
bg('night_stars', 'The same grassy hilltop at night as in the reference picture, but now the huge sky is full of thousands of bright twinkling stars, a glowing milky way and a few shooting stars, '
   'and the big moon shines clearly. Joyful and magical.', refs=['bg_night_hill'])
npc('star_sad', 'a tiny baby star character: a soft plush five-pointed star with a cute face, dim pale grey-yellow with almost no glow, crying with big teary eyes', h=150)
npc('star', 'the same tiny baby star character from the reference, now glowing bright golden yellow, laughing happily with small sparkles close to its body', h=150, refs=['npc_star_sad'])
npc('moonrabbit', 'a white moon rabbit standing upright, wearing a small blue traditional Korean vest and holding a wooden rice-cake mallet, with a kind wise smile', h=220)
npc('cloudsheep', 'a fluffy sheep whose wool is a soft white and lavender cloud, with a sleepy smile', h=170)
npc('hedgehog', 'a small brown hedgehog holding a tiny glowing yellow lantern', h=130)
prop('ntree', 'a round tree at night with dark blue leaves and many tiny glowing yellow lantern fruits', 'green', 480)
prop('glowshroom', 'a cluster of softly glowing blue and purple mushrooms', 'green', 180)
prop('telescope', 'a brass telescope on a wooden tripod pointing up at the sky', 'green', 270)
prop('nlamp', 'a wooden post with a warm glowing yellow paper lantern hanging from it', 'green', 290)
prop('ladder', 'a very tall wooden ladder standing upright, its top disappearing into a small fluffy white cloud', 'green', 560)
prop('constel_0', 'a constellation drawn on a round piece of dark blue night sky: six golden stars joined by thin glowing lines in the shape of a big dipper, '
     'with one more spot in the line marked only by an empty dotted star outline', 'green', 380)
prop('constel_1', 'the same round piece of dark blue night sky from the reference, now with all seven golden stars shining brightly and joined by glowing lines, the dotted outline filled by '
     'a bright star, sparkles all around', 'green', 380, refs=['prop_constel_0'])
item('ladder', 'a small wooden ladder')
item('rainbow', 'a small bright rainbow arch with a tiny white cloud at each end')
item('stars', 'five golden stars joined by thin glowing lines like a small constellation')

BY_ID = {p['id']: p for p in P}


def raw_path(i):
    """원본 그림 자리. 1화 그림을 참조로 쓰면 1화 원본 폴더에서 찾는다."""
    mine = os.path.join(RAW, i + '.png')
    return mine if i in BY_ID or os.path.exists(mine) else os.path.join(E.RAW, i + '.png')


E.raw_path = raw_path  # ep1_art.generate 가 참조 그림을 여기서 찾게 한다


def out_path(it):
    return os.path.join(OUT, it['id'] + '.webp')


def process(it):
    img = Image.open(raw_path(it['id']))
    os.makedirs(OUT, exist_ok=True)
    if it['kind'] == 'sprite':
        img = E.cut_key(img, it['key'])
        h = it['h'] or 256
        s = h * 2 / img.height
        img = img.resize((max(1, round(img.width * s)), h * 2), Image.LANCZOS)
        img.save(out_path(it), 'WEBP', quality=90, method=6)
    else:
        img = img.convert('RGB')
        w = 2048 if it['kind'] == 'map' else 1600
        if img.width > w:
            img = img.resize((w, round(img.height * w / img.width)), Image.LANCZOS)
        img.save(out_path(it), 'WEBP', quality=84, method=6)


def write_index():
    idx = {}
    for it in P:
        if os.path.exists(out_path(it)):
            w, h = Image.open(out_path(it)).size
            idx[it['id']] = {'src': f'assets/story/{it["id"]}.webp', 'w': w, 'h': h}
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'index.js'), 'w', encoding='utf-8') as f:
        f.write('/* story_art.py 가 만든 이야기 그림 목록 (2화부터). 손대지 마세요. */\n'
                'Object.assign(window.EP1_ART = window.EP1_ART || {}, ' + json.dumps(idx, ensure_ascii=False, indent=0) + ');\n')
    return len(idx)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', help='그릴 그림 id (쉼표로, 앞부분만 써도 된다)')
    ap.add_argument('--redo', help='다시 그릴 그림 id (쉼표로, 앞부분만 써도 된다)')
    ap.add_argument('--workers', type=int, default=4)
    ap.add_argument('--reprocess', action='store_true', help='새로 그리지 않고 원본에서 게임용 그림만 다시 만든다')
    a = ap.parse_args()
    match = lambda i, pats: any(i == p or i.startswith(p) for p in pats)  # noqa: E731
    only = [s for s in (a.only or '').split(',') if s]
    redo = [s for s in (a.redo or '').split(',') if s]
    items = [it for it in P if not only or match(it['id'], only)]
    os.makedirs(RAW, exist_ok=True)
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
                print(f'  ✓ {it["id"]}', flush=True)
        except Exception as e:  # noqa: BLE001
            with E.lock:
                fail.append(it['id'])
                print(f'  ✗ {it["id"]}: {e}', flush=True)

    pending = todo[:]
    while pending:
        ids = {it['id'] for it in pending}
        ready = [it for it in pending if not any(r in ids for r in it['refs'])]
        ready = [it for it in ready if all(os.path.exists(raw_path(r)) for r in it['refs'])]
        if not ready:
            print('  참조 그림이 없어 건너뜀:', ','.join(sorted(ids)))
            break
        with cf.ThreadPoolExecutor(a.workers) as ex:
            list(ex.map(work, ready))
        done = {it['id'] for it in ready}
        pending = [it for it in pending if it['id'] not in done]
    print(f'실패 {len(fail)}장 · index.js 에 {write_index()}장 등록')
    if fail:
        print('다시 실행하면 실패한 것만 다시 그립니다:', ','.join(fail))


if __name__ == '__main__':
    main()
