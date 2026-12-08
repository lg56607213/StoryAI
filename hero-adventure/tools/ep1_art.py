#!/usr/bin/env python3
"""1화 그림 만들기 — 주인공(아이 사진 → 게임 캐릭터), 마을·숲 지도, 친구들, 이야기 장면을 Gemini 로 그린다.

준비: pip install pillow requests numpy scipy
키:   StoryAI/.env 의 GEMINI_API_KEY (gen_assets.py 와 같다)
실행: python hero-adventure/tools/ep1_art.py                 # 아직 없는 그림만
      python hero-adventure/tools/ep1_art.py --only hero_sheet,cut_wake1
      python hero-adventure/tools/ep1_art.py --redo npc_rabbit   # 다시 그리기
      python hero-adventure/tools/ep1_art.py --photo 다른아이.jpg --redo hero   # 주인공을 다른 아이로
끝나면 assets/ep1/index.js 가 갱신되어 게임이 그림을 쓴다.

그림 종류
  sheet  : 다른 그림의 기준이 되는 캐릭터 시트 (게임에는 안 쓰고 tools/_raw 에만 둔다)
  sprite : 초록(또는 분홍) 배경으로 그려 배경을 지운 캐릭터·물건
  map    : 걸어 다니는 지도 바닥
  cut    : 이야기 장면 그림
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
    import numpy as np
    import requests
    from PIL import Image
    from scipy import ndimage
except ImportError:
    sys.exit('먼저 설치하세요:  pip install pillow requests numpy scipy')

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_assets as G  # noqa: E402

OUT = os.path.join(G.ASSETS, 'ep1')
RAW = os.path.join(G.HERE, '_raw', 'ep1')
USAGE = os.path.join(G.HERE, '_raw', 'usage.jsonl')
PRO = os.environ.get('GEMINI_IMAGE_MODEL_PRO', 'gemini-3-pro-image')
FLASH = os.environ.get('GEMINI_IMAGE_MODEL', 'gemini-3.1-flash-image')
lock = threading.Lock()

STYLE = ('Polished 2D casual online MMORPG game art, the look of a top-tier cute Korean side-scrolling online RPG: '
         'adorable chibi characters with big heads and big sparkling eyes, clean confident dark-brown outlines, '
         'vivid saturated colors, smooth cel shading with soft gradients and crisp highlights, professional game-studio finish. '
         'No text, no letters, no numbers, no watermark, no logo, no UI.')
KEY_BG = {
    'green': 'on a perfectly flat, uniform, pure chroma-key green (#00FF00) background',
    'magenta': 'on a perfectly flat, uniform, pure chroma-key magenta (#FF00FF) background',
}
SPRITE = ('Exactly one subject, full body completely inside the frame, centered, {bg}. No ground, no floor, no cast shadow, '
          'no glow or halo around the subject, no other objects, generous empty margin on every side.')
HERO = ('the hero boy from the reference character sheet: the SAME little Korean boy, same round chubby face, same gentle monolid eyes and smile, '
        'same short black hair with a very short fringe high on the forehead, same chibi proportions (about 2.5 heads tall), wearing the same hero outfit — '
        'bright blue hero suit with a yellow star badge on the chest, short red cape, red boots')
BYEOL = ('Byeol, the small chubby white baby unicorn from the reference image: white body, pastel rainbow mane and tail '
         '(pink, mint, lavender), short golden horn with a tiny glowing star on its tip, golden hooves, rosy cheeks')
TOPDOWN = ('Top-down 3/4 view like a classic 16-bit-era adventure RPG overworld (camera looking down at about 50 degrees), '
           'but painted in rich modern HD.')


def sprite(bg='green'):
    return SPRITE.format(bg=KEY_BG[bg])


def hero_pose(pose):
    return f'{STYLE} Game character sprite of {HERO}. {pose} {sprite()}'


P = []  # 그릴 그림 목록


def add(id, kind, prompt, refs=(), aspect='1:1', size='1K', model=None, key='green', h=None, photo=False):
    P.append({'id': id, 'kind': kind, 'prompt': prompt, 'refs': list(refs), 'aspect': aspect, 'size': size,
              'model': model or PRO, 'key': key, 'h': h, 'photo': photo})


# ── 주인공: 사진 → 캐릭터 시트 → 걷는 그림 ──
add('hero_sheet', 'sheet',
    f'{STYLE} You are given a photo of a real young Korean child. Turn this child into the hero character of a kids adventure game. '
    'It must look STRONGLY and recognizably like the SAME specific child, so that his parents recognize him at first glance: '
    'keep his wide round face and full chubby cheeks, his real eye shape (gentle Korean monolid eyes, narrower and smaller than a usual chibi eye, '
    'dark brown irises), his soft thin straight eyebrows, his small button nose, his open-mouth smile showing little front teeth, his fair skin tone, '
    'and his hairstyle (short black baby hair with a very short, slightly uneven fringe that sits high on the forehead). '
    'Chibi proportions about 2.5 heads tall, but the face must stay this child, not a generic cute face with huge round eyes. '
    'Outfit: a bright blue hero suit with a yellow star badge on the chest, a short red cape, red boots. '
    'Character reference sheet with exactly three full-body views of the same character standing side by side: '
    'front view, side view facing right, and back view. Plain white background. '
    'Each person has exactly two arms, two legs and five fingers per hand.',
    aspect='16:9', size='2K', photo=True)
HERO_H = 300
for d, view in (('down', 'Front view, facing the camera'), ('up', 'Back view, seen from behind, facing away from the camera'),
                ('side', 'Side view, facing right')):
    add(f'hero_{d}_0', 'sprite', hero_pose(f'{view}, standing still in a relaxed happy idle pose, arms at the sides.'), ['hero_sheet'], h=HERO_H)
    add(f'hero_{d}_1', 'sprite', hero_pose(f'{view}, mid-stride walking pose: LEFT leg stepping forward and lifted, right arm swinging forward, cape fluttering.'),
        ['hero_sheet', f'hero_{d}_0'], h=HERO_H)
    add(f'hero_{d}_2', 'sprite', hero_pose(f'{view}, mid-stride walking pose: RIGHT leg stepping forward and lifted, left arm swinging forward, cape fluttering.'),
        ['hero_sheet', f'hero_{d}_0'], h=HERO_H)
add('hero_cheer', 'sprite', hero_pose('Front view, jumping for joy with both arms raised high, huge happy open-mouth smile.'), ['hero_sheet'], h=330)
add('hero_face', 'sprite', f'{STYLE} Close-up portrait icon of {HERO}: head and shoulders only, front view, big cheerful smile. {sprite()}', ['hero_sheet'], h=256)

# ── 친구들 ──
add('npc_byeol', 'sprite', f'{STYLE} Game character sprite of {BYEOL}. Redraw it in this game art style. Floating happily, 3/4 front view facing slightly left, tiny sparkles close to its body. {sprite()}',
    ['@mascots/byeol.jpg'], h=190)
add('npc_byeol_face', 'sprite', f'{STYLE} Close-up portrait icon of {BYEOL}: head only, front view, cheerful smile. {sprite()}', ['npc_byeol'], h=256)
NPCS = {
    'rabbit_hurt': ('a tiny baby rabbit with soft cream-white fur, long floppy ears and a pink nose, sitting on the ground and crying with big teary eyes, holding its hurt hind leg which has a small red scrape', 'magenta', 170),
    'rabbit': ('the same tiny baby rabbit with soft cream-white fur, long ears and a pink nose, standing up happily with a big smile and sparkling eyes, a small beige bandage on its hind leg', 'magenta', 180),
    'squirrel': ('a cheerful little squirrel with orange-brown fur and a big fluffy tail, standing upright and holding an acorn', 'green', 170),
    'turtle': ('a kind old grandmother turtle who runs a traditional Korean herbal medicine shop: round glasses, a small bun of grey hair, wearing a simple Korean hanbok apron over her green shell, standing upright with a gentle smile and holding a small wooden medicine box', 'magenta', 240),
    'dog': ('a fluffy white Korean Jindo puppy sitting and wagging its tail, tongue out, wearing a small red scarf', 'green', 170),
    'hen': ('a plump friendly mother hen with a bright red comb, with one tiny yellow chick standing next to her', 'green', 170),
    'tiger': ('a friendly chubby baby tiger from a Korean folk tale, standing upright, wearing a small traditional Korean vest, waving one paw with a big goofy smile', 'green', 230),
    'magpie': ('a cute round magpie bird (black and white with blue wing tips) perched on a short wooden post', 'green', 170),
    'frog': ('a tiny happy green frog sitting on a round lily pad', 'magenta', 130),
}
for k, (d, bg, h) in NPCS.items():
    refs = ['npc_rabbit_hurt'] if k == 'rabbit' else []
    add(f'npc_{k}', 'sprite', f'{STYLE} Game NPC character sprite: {d}. 3/4 front view facing slightly left. {sprite(bg)}', refs, key=bg, h=h, model=FLASH)

# ── 지도에 놓는 물건 ──
PROP = ('Game world object sprite drawn for a top-down 3/4 view RPG map (seen from the front and slightly above, so the roof or top surface is visible): {d}. {s}')
PROPS = {
    'house_a': ('a cozy traditional Korean thatched-roof cottage (choga) with a round golden straw roof, clay walls, a wooden door and a small porch', 'green', 520),
    'house_b': ('a pretty traditional Korean hanok house with a dark curved tiled roof, white walls, wooden beams and paper lattice doors', 'green', 560),
    'pharmacy': ('a traditional Korean herbal medicine shop: a hanok with a curved tiled roof, an open wooden shop front with shelves of medicine jars, bundles of dried herbs hanging from the eaves, and a blank wooden signboard with a green leaf symbol', 'magenta', 600),
    'well': ('a round stone village well with a small wooden roof and a hanging wooden bucket', 'green', 250),
    'jars': ('a group of traditional Korean brown clay onggi jars of different sizes standing together', 'green', 200),
    'totem': ('a pair of funny smiling Korean wooden village guardian totem poles (jangseung)', 'green', 330),
    'persimmon': ('a persimmon tree with a round leafy crown full of bright orange persimmons', 'magenta', 430),
    'haystack': ('a round golden haystack', 'green', 200),
    'sign': ('a wooden signpost with a blank arrow-shaped board pointing right, with a small green leaf painted on it', 'magenta', 190),
    'tree_a': ('a big round leafy fairy-tale forest tree with a thick trunk and a lush bright green crown', 'magenta', 480),
    'tree_b': ('a tall dark-green pine tree with layered branches', 'magenta', 520),
    'tree_c': ('a magical forest tree with a curly trunk and a pink blossom crown', 'green', 460),
    'bush': ('a thick round green bush with a few small leaves sticking out', 'magenta', 190),
    'bush_berry': ('a round green bush covered with red berries', 'magenta', 170),
    'rock': ('a mossy grey boulder with small flowers growing beside it', 'magenta', 170),
    'stump': ('a wide old tree stump with visible rings and tiny mushrooms growing on its side', 'magenta', 160),
    'mushroom': ('a cluster of giant red fairy-tale mushrooms with white spots', 'green', 200),
    'log': ('a fallen hollow mossy log lying on its side', 'magenta', 150),
    'flowers': ('a small patch of colorful wildflowers (yellow, pink, blue)', 'green', 110),
    'chest': ('a small closed wooden treasure chest with golden trim and a star-shaped lock', 'green', 150),
    'chest_open': ('a small open wooden treasure chest with golden trim, glowing golden light coming out of it', 'green', 170),
    'portal': ('a magical portal: an upright oval stone arch wrapped in vines with a swirling glowing blue and purple vortex of light inside, small sparkles', 'green', 420),
    'star': ('a shiny chubby golden star coin with a cute happy face', 'magenta', 96),
    'toybox': ('an open colorful wooden toy box full of toys (a ball, a toy robot, building blocks)', 'green', 190),
    'item_bag': ('a cute small red adventurer backpack with a yellow star buckle', 'green', 200),
    'item_medicine': ('a small round glass jar of soothing green herbal ointment with a wooden lid', 'magenta', 200),
    'item_bandage': ('a beige adhesive bandage strip with tiny hearts printed on it', 'green', 200),
}
for k, (d, bg, h) in PROPS.items():
    add(f'prop_{k}', 'sprite', f'{STYLE} ' + PROP.format(d=d, s=sprite(bg)), key=bg, h=h, model=FLASH)
add('prop_butterfly', 'sprite', f'{STYLE} A cute butterfly with pink and yellow wings spread open, seen from above. {sprite()}', h=70, model=FLASH)

# ── 지도 바닥 ──
MAP = (f'{STYLE} {TOPDOWN} Game map background, the whole map in one picture, everything drawn at the same scale and seen from the same angle. '
       'No characters, no animals, no people. ')
add('map_room', 'map', MAP + "The inside of a cozy child's bedroom filling the whole picture: warm wooden plank floor with a big round star-pattern rug in the middle, "
    'the back wall along the top with a sunny window with blue curtains and hero posters, a bed with a blue star blanket in the top-left corner, '
    'a bookshelf and a small desk against the top wall on the right, a teddy bear in the bottom-left corner. '
    'Keep the middle and the right side of the floor open and empty for walking. The bottom-right corner of the floor is completely empty.',
    aspect='3:2', size='2K')
add('map_village', 'map', MAP + 'The GROUND ONLY of a fairy-tale old Korean village square: bright green grass, a wide sandy dirt path running from the left edge to the right edge '
    'through the middle, a second path branching up from the center, a round cobblestone plaza in the center, a small blue lily pond in the bottom-left area, '
    'patches of tiny flowers, low stone walls and thick trees and bamboo only along the very top and bottom borders. '
    'No houses, no buildings, no large objects in the middle - only flat walkable ground, so that buildings can be placed on top later. '
    'The path continues off the right edge of the picture.',
    aspect='3:2', size='2K')
add('map_forest', 'map', MAP + 'The GROUND ONLY of a bright enchanted fairy-tale forest clearing: lush grass in many greens, a winding sandy dirt trail entering from the left edge and '
    'curling through the middle to a round sunny glade on the right side, dappled sunlight spots, fallen leaves, tiny flowers and clovers, a small sparkling stream with '
    'stepping stones along the bottom-right, and a very dense wall of big dark trees only along the top, right and bottom borders. '
    'No large trees or rocks in the middle - only flat walkable ground, so that trees can be placed on top later. The trail continues off the left edge of the picture.',
    aspect='3:2', size='2K')

# ── 이야기 장면 ──
CUT = (f'{STYLE} Full-screen story cutscene illustration for a kids adventure game, cinematic composition, rich detailed painted background, warm inviting light. '
       'Keep the main characters in the upper two thirds of the picture; the bottom quarter is calm and uncluttered (a dialogue box will cover it) but is still part of the same scene, never a blank band. '
       'Absolutely no letters, words, numbers, sound-effect lettering or logos anywhere in the picture, and no characters, costumes or emblems from existing comics, films, cartoons or brands. ')
BOY = ('the same little Korean boy as in the reference character sheet (same round chubby face, same gentle monolid eyes, same short black hair with a very short fringe, same chibi proportions)')
ROOM = "a cozy child's bedroom with a wooden floor, a star-pattern rug, a window with blue curtains, three small framed wall pictures (a rainbow, a rocket and a shooting star - simple shapes only, no people and no writing), a bookshelf and a teddy bear"
add('cut_wake1', 'cut', CUT + f'Morning in {ROOM}. {BOY}, wearing light-blue pajamas with yellow stars, is fast asleep in his bed under a blue star blanket, '
    'smiling in his sleep. Golden morning sunlight streams through the window. A round red alarm clock on the bedside table is ringing and bouncing with motion lines.',
    ['hero_sheet'], aspect='16:9', size='2K')
add('cut_wake2', 'cut', CUT + f'Morning in {ROOM}. {BOY}, wearing light-blue pajamas with yellow stars, sits up in his bed and stretches both arms high above his head '
    'with a big happy yawn, eyes closed, hair a little messy. Bright sunlight, little birds outside the window.',
    ['hero_sheet', 'cut_wake1'], aspect='16:9', size='2K')
add('cut_dress', 'cut', CUT + f'In {ROOM}. {HERO} stands proudly with his hands on his hips in a heroic pose, cape fluttering, big confident grin, '
    'sparkles around him. His pajamas lie folded on the bed behind him.',
    ['hero_sheet', 'cut_wake1'], aspect='16:9', size='2K')
add('cut_portal', 'cut', CUT + f'In {ROOM}. A big magical portal - a swirling oval vortex of glowing blue and purple light with sparkles - has opened in the corner of the room on the right. '
    f'{BYEOL} floats out of the portal, waving happily. On the left, {HERO} looks at it with wide amazed eyes and an open mouth, lit by the blue glow.',
    ['hero_sheet', 'npc_byeol', 'cut_wake1'], aspect='16:9', size='2K')
add('cut_jump', 'cut', CUT + f'{HERO} and {BYEOL} leap together into a huge swirling blue and purple magic portal, seen from behind and slightly to the side, cape flying, '
    'streaks of light and stars rushing past, the bedroom fading away behind them. Exciting, joyful, full of motion.',
    ['hero_sheet', 'npc_byeol'], aspect='16:9', size='2K')
FOREST = 'a bright enchanted fairy-tale forest with big round trees, giant red mushrooms, flowers and sunbeams'
add('cut_rabbit_hurt', 'cut', CUT + f'In {FOREST}. Behind a parted green bush, a tiny baby rabbit with cream-white fur (the rabbit from the reference) sits crying with big teary eyes, holding its hurt hind leg with a small red scrape. '
    f'{HERO} kneels beside it with a worried, caring face, reaching out gently. {BYEOL} floats close by looking concerned.',
    ['hero_sheet', 'npc_rabbit_hurt', 'npc_byeol'], aspect='16:9', size='2K')
add('cut_pharmacy', 'cut', CUT + 'In front of a traditional Korean herbal medicine shop in a fairy-tale old Korean village: wooden shelves of medicine jars, bundles of dried herbs. '
    f'A kind old grandmother turtle with round glasses and a hanbok apron (the turtle from the reference) smiles warmly and holds out a small wooden medicine box. '
    f'{HERO} stands in front of her, looking up eagerly, wearing a small red backpack. {BYEOL} floats beside him.',
    ['hero_sheet', 'npc_turtle', 'npc_byeol'], aspect='16:9', size='2K')
add('cut_rabbit_happy', 'cut', CUT + f'In {FOREST}. The tiny baby rabbit with cream-white fur (from the reference), now with a small beige bandage on its hind leg, jumps joyfully into the arms of {HERO}, '
    f'who laughs with delight. {BYEOL} cheers above them. Hearts, sparkles and flower petals in the air.',
    ['hero_sheet', 'npc_rabbit', 'npc_byeol'], aspect='16:9', size='2K')
add('cut_night', 'cut', CUT + f'Night in {ROOM}, lit by soft blue moonlight and a warm star night-light, a crescent moon and stars in the window. '
    f'{BOY}, wearing light-blue pajamas with yellow stars, sleeps peacefully in his bed with a gentle smile, hugging the tiny cream-white baby rabbit (from the reference) which is also asleep. '
    'Above them floats a soft dream bubble showing a red backpack, a jar of ointment and a bandage.',
    ['hero_sheet', 'npc_rabbit', 'cut_wake1'], aspect='16:9', size='2K')
add('title_bg', 'cut', f'{STYLE} Title screen key art for a kids adventure game, cinematic and inviting. {HERO} stands on a grassy hill on the left third with one fist raised to the sky, cape flying, '
    f'with {BYEOL} floating beside him. Behind them a fairy-tale old Korean village with thatched cottages and hanok roofs, an enchanted forest and a glowing blue portal in the distance, '
    'a huge bright sky with fluffy clouds and a rainbow. Leave the upper-right area as open sky.',
    ['hero_sheet', 'npc_byeol'], aspect='16:9', size='2K')

# ── 단짝 친구 고르기: 별이 말고 다른 친구를 고르면, 그 친구가 따라다니고 이야기 장면에도 그 친구가 나온다 ──
# 장면은 별이가 나오는 그림을 그대로 두고 친구만 바꿔 그린다 (cut_portal_buri 처럼 '장면_친구').
PALS = {
    'buri': ('Buri, the small round baby dragon from the reference image: mint-green scales, a cream-colored belly, tiny stubby wings, '
             'two small friendly horns, big round eyes, rosy cheeks', 'magenta', 'Hovering happily with its tiny wings flapping',
             'hovering in the air with its tiny wings flapping'),
    'kkamnyang': ('Boogi, the small fluffy baby owl from the reference image: grey-brown feathers, large round eyes with light ring markings that look like round glasses, '
                  'a tiny tuft of feathers on its head, a small beak, holding a little twig staff (it is an owl bird, never a cat)', 'green',
                  'Flying happily with its little wings spread', 'flying with its little wings spread'),
    'pado': ('Pado, the small cheerful baby dolphin from the reference image: light sky-blue skin, a pale cream belly, a small shell-shaped marking on its side, '
             'an always-smiling mouth', 'green', 'Swimming happily through the air, body gently curved',
             'swimming through the air as if the air were water, with a few sparkling magic water droplets around it'),
    'choco': ('Choco, the small playful baby monkey from the reference image: soft brown fur, a cream face and belly, a bright yellow knitted scarf around its neck, '
              'a long curly tail', 'green', 'Standing on its two feet and waving happily',
              'on its own feet - standing, hopping or jumping, never flying'),
}
PAL_CUTS = ['cut_portal', 'cut_jump', 'cut_rabbit_hurt', 'cut_pharmacy', 'cut_rabbit_happy']
for pid, (desc, pkey, pose, how) in PALS.items():
    add(f'npc_{pid}', 'sprite', f'{STYLE} Game character sprite of {desc}. Redraw it in this game art style. {pose}, 3/4 front view facing slightly left. {sprite(pkey)}',
        [f'@mascots/{pid}.jpg'], h=190, key=pkey)
    for cut in PAL_CUTS:
        add(f'{cut}_{pid}', 'cut', f'{STYLE} The FIRST reference image is a finished story illustration from this game. Redraw this exact illustration with ONE change: '
            f'the small white baby unicorn is replaced by {desc} (the character in the SECOND reference image), in the same place, at about the same size, '
            f'with the same mood and expression, {how}. The unicorn must be completely gone, with no horn, mane or rainbow tail left anywhere. '
            'Everything else stays exactly the same: the same boy with the same face, hair, outfit and pose, the same other characters, the same background, '
            'composition, camera angle, lighting and colors. No text.',
            [cut, f'npc_{pid}'], aspect='16:9', size='2K')

# ── 옷장: 주인공이 갈아입는 옷 (hero_suit_<옷>). game.js 의 SUITS 와 이름을 맞춘다 ──
KID = ('the boy from the reference character sheet: the SAME little Korean boy, same round chubby face, same gentle monolid eyes and smile, '
       'same short black hair with a very short fringe high on the forehead, same chibi proportions (about 2.5 heads tall)')
SUITS = {  # 옷: (입은 모습, 크로마키 색)
    'dino': ('a cozy green dinosaur costume onesie: the hood is a cute dinosaur head with little white felt teeth sitting on top of his head, '
             'soft yellow spikes down the back, a short dinosaur tail, a cream belly panel', 'magenta'),
    'space': ('a white astronaut space suit with blue and orange trim, a small round backpack, big white boots and gloves, '
              'and a clear glass bubble helmet with nothing covering his face', 'green'),
    'king': ('a little king costume: a golden crown with red jewels, a long red royal robe with white fur trim over a golden tunic, '
             'and a small golden scepter in one hand', 'green'),
    'pirate': ('a pirate captain costume: a black pirate hat with gold trim and a red feather (no skull), a red-and-white striped shirt, a dark blue vest, '
               'a wide brown belt with a golden buckle, brown boots, and a rolled treasure map in one hand (no eye patch, no weapon)', 'green'),
    'wizard': ('a wizard costume: a tall purple pointed hat with yellow stars, a long purple robe with yellow stars and moons, '
               'and a wooden magic wand with a glowing yellow star tip in one hand', 'green'),
    'chef': ('a chef costume: a tall white chef hat, a white double-breasted chef jacket, a red neckerchief, a red checkered apron, '
             'and a wooden spoon in one hand', 'green'),
    'hanbok': ('a traditional Korean boys hanbok: a jade-colored jeogori jacket with rainbow-striped saekdong sleeves, a navy vest, '
               'loose pale pink baji trousers, white socks with traditional shoes, and a black bokgeon cap with gold patterns', 'magenta'),
    'rabbit': ('a fluffy white rabbit costume onesie pajama: the hood has two long upright rabbit ears with pink insides and sits on top of his head, '
               'a pale pink belly panel, a round fluffy tail', 'green'),
    'knight': ('a little knight costume: shiny silver armor with gold trim, a blue tabard with a yellow star, a silver helmet with a red plume and an open face, '
               'and a round blue shield with a yellow star on one arm (no sword, no weapon)', 'green'),
    'fire': ('a firefighter costume: a red firefighter helmet with a plain golden badge, a mustard-yellow firefighter jacket and trousers with silver reflective stripes, '
             'black boots, and a red fire hose nozzle in one hand', 'green'),
    'sport': ('a kids sports outfit: a white short-sleeved athletic T-shirt with a sky-blue stripe on each shoulder and a small yellow star on the chest, '
              'sky-blue shorts with white side stripes, white sport socks, white and sky-blue sneakers, and a sky-blue sweatband around the head', 'green'),
}
for sid, (wear, skey) in SUITS.items():
    add(f'hero_suit_{sid}', 'sprite',
        f'{STYLE} Game character sprite of {KID}, now dressed up in a costume instead of the hero suit: {wear}. '
        f'His whole face is clearly visible and unchanged. Front view, facing the camera, standing in a happy relaxed pose. {sprite(skey)}',
        ['hero_sheet', 'hero_down_0'], h=330, key=skey)
    # 걸어 다니는 지도에서 옆·뒤로 걸을 때 보이는 모습 (hero_suit_<옷>_side, hero_suit_<옷>_up)
    # 뒷모습에서 자주 틀리는 옷에 덧붙이는 말
    back = {'rabbit': ' From behind the hood is one closed, plain white rounded hood with no opening at all: no hair and no face can be seen, only white fabric and the two long ears.',
            'wizard': ' He holds exactly one wand, in one hand; there is no second wand anywhere.',
            'fire': ' The hose is held in front of his body, so from behind it is hidden by the body: only his back and the back of the helmet are seen. The golden badge is on the front of the helmet, so it cannot be seen from behind: the back of the helmet is plain red.'}.get(sid, '')
    for d, view in (('side', 'Side view: the whole character is turned to the right and seen in profile, facing right'),
                    ('up', 'Back view: the character is seen from behind, facing away from the camera, the face is not visible')):
        add(f'hero_suit_{sid}_{d}', 'sprite',
            f'{STYLE} Game character sprite of {KID}, dressed up in a costume: {wear}. '
            f'{view}, standing still in a relaxed pose.{back if d == "up" else ""} It is exactly the same costume as in the second reference image '
            f'(the same character wearing it, seen from the front): same colors, same shapes, same hat or hood and the same hand-held things, just seen from this other angle. '
            f'Anything worn on the head (hood, hat, helmet, crown) stays on the head exactly as in the front view; a hood is pulled up and covers the hair, also from behind. '
            f'The third reference image shows the same character standing in this view in his hero suit: copy only its viewing angle, body proportions and size, not its clothes. {sprite(skey)}',
            ['hero_sheet', f'hero_suit_{sid}', f'hero_{d}_0'], h=330, key=skey)

# 옷장에 걸어 두는 견본 (suit_show_<옷>): 같은 옷을 얼굴 없는 인형이 입은 모습.
# 사진으로 만든 내 캐릭터는 옷을 사야 그 옷을 입은 내 모습을 그리므로, 사기 전에는 이 그림으로 옷이 어떻게 생겼는지 보여 준다.
for sid, (wear, skey) in SUITS.items():
    add(f'suit_show_{sid}', 'sprite',
        f'{STYLE} A costume on display in a costume shop for children, worn by a plain display doll instead of a child: '
        f'{wear.replace("his head", "the head").replace("his face", "the face")}. '
        f'It is exactly the same costume as in the reference image: same colors, same shapes, same hat or hood, the same hand-held things, '
        f'the same standing pose and the same chibi body proportions (about 2.5 heads tall). Only the child is replaced by the doll. '
        f'The doll is a simple smooth mannequin: its head and hands are one plain, flat, light cream-beige color. '
        f'The face of the doll is COMPLETELY BLANK and empty: no eyes, no eyebrows, no nose, no mouth, no blush, no face lines at all, and the doll has no hair. '
        f'Anything worn on the head (hood, hat, helmet, crown) stays on the head. Front view, facing the camera. {sprite(skey)}',
        [f'hero_suit_{sid}'], h=330, key=skey)

# ── 놀이 > 요리 학원: 다 만든 요리 (dish_<요리>) ──
DISHES = {
    'bibimbap': 'a Korean bibimbap in a round black stone bowl: white rice topped with neat colorful sections of orange carrot strips, '
                'green spinach and brown mushrooms, a sunny-side-up fried egg in the middle and a dab of red gochujang sauce',
    'pancake': 'a tall stack of three fluffy golden pancakes on a white plate, a square pat of butter on top and amber syrup dripping down the sides',
    'chocomilk': 'a tall clear glass of brown chocolate milk with ice cubes and a red-and-white striped straw',
    'gimbap': 'a row of sliced Korean gimbap rolls on a wooden board: white rice wrapped in dark seaweed with orange carrot, green cucumber and yellow egg in the center',
    'sandwich': 'a triangle-cut sandwich on a white plate: golden toasted bread with green lettuce, red tomato slices, yellow cheese and ham layers clearly visible',
    'pizza': 'a whole round pizza on a wooden board with melted cheese, red tomato sauce, mushrooms and yellow corn, one slice slightly pulled out with stretchy cheese',
    'egg': 'a sunny-side-up fried egg on a white plate, with a bright round yellow yolk and a tiny sprinkle of salt',
    'tteok': 'Korean tteokbokki in a shallow white bowl: chewy white cylinder rice cakes and triangle fish cakes in glossy bright red-orange sauce, '
             'with a halved boiled egg and chopped green onion on top',
    'juice': 'a tall clear glass of creamy pale-yellow banana milk smoothie with a banana slice on the rim and a blue striped straw',
    'cookie': 'a white plate of round golden chocolate chip cookies, one of them with a bite taken out',
}
for did, what in DISHES.items():
    add(f'dish_{did}', 'sprite',
        f'{STYLE} Game item icon of food for a kids cooking game: {what}. Seen from a 3/4 top view, appetizing, glossy and cute, drawn big. '
        f'No people, no hands, no faces on the food. {sprite("magenta")}', h=200, key='magenta')

# ── 단짝 키우기: 알에서 깨어나 아기 → 유아 → 어린이 → 어른으로 자란다 (pet_<친구>_<egg|1|2|3|4>) ──
PETS = {
    'byeol': (BYEOL, 'green', 'a pearly white eggshell with soft pastel rainbow swirls (pink, mint, lavender) and a few tiny golden stars',
              'only a tiny golden nub where the horn will grow, a short fluffy tuft of pastel mane',
              'a tall graceful young unicorn with a long flowing pastel rainbow mane and tail, a long spiral golden horn with a glowing star on its tip, slender legs',
              'sitting on its bottom', 'standing on its four hooves'),
    'buri': (PALS['buri'][0], 'magenta', 'a mint-green eggshell with cream-colored round spots and a faint scale pattern',
             'no horns yet, only two tiny bumps, very tiny wing buds',
             'a strong handsome young dragon with large wide wings, two long curved horns, a row of back spikes and a long tail with a leaf-shaped tip',
             'sitting on its bottom', 'standing on its hind legs'),
    'kkamnyang': (PALS['kkamnyang'][0].replace(', holding a little twig staff', ''), 'green', 'a grey-brown speckled eggshell with a pattern of tiny feathers and two pale rings like round glasses',
                  'a round ball of very fluffy pale down feathers, no staff',
                  'a tall wise grown owl with long layered wing feathers, big feather tufts like eyebrows, a small scholar cap and a twig staff under one wing',
                  'sitting like a fluffy ball', 'standing on its two feet'),
    'pado': (PALS['pado'][0], 'green', 'a sky-blue eggshell with white wave patterns and a small shell mark',
             'a very round tiny body with very short flippers',
             'a sleek long graceful grown dolphin with a tall dorsal fin, long flippers and a strong tail, a small pearl necklace of sea shells',
             'resting on its belly with its head up', 'balancing upright on its curled tail'),
    'choco': (PALS['choco'][0], 'green', 'a warm brown eggshell with cream swirls and one bright yellow stripe around the middle',
              'very short limbs, a short curly tail, a tiny yellow bib instead of the scarf',
              'a tall lively grown monkey with long arms and legs, a long curly tail, the yellow scarf flying like a hero scarf',
              'sitting on its bottom', 'standing on its two feet'),
}
PET_H = {'egg': 210, '1': 190, '2': 220, '3': 250, '4': 310}
for pid, (desc, pkey, shell, baby, adult, sit, stand) in PETS.items():
    pet = lambda what: f'{STYLE} Virtual pet game character sprite. {what} On the ground, never flying or floating. 3/4 front view facing slightly left. {sprite(pkey)}'
    add(f'pet_{pid}_egg', 'sprite', f'{STYLE} Virtual pet game item sprite: one big magical egg standing upright, {shell}. '
        f'The egg is whole and closed, smooth and shiny, with a tiny sparkle. It is the egg of the animal in the reference image, so its colors match that animal. No animal visible. {sprite(pkey)}',
        [f'npc_{pid}'], h=PET_H['egg'], key=pkey)
    add(f'pet_{pid}_3', 'sprite', pet(f'The CHILD stage of {desc}. It looks just like the reference image, {stand}, smiling brightly with one hand, paw, wing or flipper raised to say hello.'),
        [f'npc_{pid}'], h=PET_H['3'], key=pkey)
    add(f'pet_{pid}_1', 'sprite', pet(f'The NEWBORN BABY stage of {desc} - the same character as in the reference images but just hatched: very tiny, extra round and chubby, a huge head and a tiny body, '
        f'{baby}, big shiny sleepy eyes, {sit}, with a small piece of its broken eggshell sitting on its head like a little hat.'),
        [f'npc_{pid}', f'pet_{pid}_3'], h=PET_H['1'], key=pkey)
    add(f'pet_{pid}_2', 'sprite', pet(f'The TODDLER stage of {desc} - the same character as in the reference images but younger and smaller: a chubby toddler with a big head, short limbs, '
        f'a curious happy face, {stand} a little wobbly, no eggshell.'),
        [f'npc_{pid}', f'pet_{pid}_3'], h=PET_H['2'], key=pkey)
    add(f'pet_{pid}_4', 'sprite', pet(f'The GROWN-UP ADULT stage of {desc} - the same character as in the reference images, now fully grown: {adult}. '
        f'Still cute, friendly and colorful in the same art style, with the same colors and markings, {stand} in a proud confident pose with a warm smile.'),
        [f'npc_{pid}', f'pet_{pid}_3'], h=PET_H['4'], key=pkey)
add('pet_room', 'cut', f'{STYLE} Background for a virtual pet game, a cozy nursery room for a baby magical animal, seen straight from the front like a stage. '
    'Pastel cream and mint wallpaper with tiny stars, a big round window on the back wall showing blue sky and clouds, a garland of little flags, '
    'a soft basket bed with a blanket on the far left, a low shelf with toys and picture books on the far right, a warm wooden floor filling the bottom third '
    'with a big round fluffy rug in the middle. The middle of the room is wide open and empty. No characters, no animals, no people.',
    aspect='16:9', size='2K')

BY_ID = {p['id']: p for p in P}


def raw_path(i):
    return os.path.join(RAW, i + '.png')


def out_path(it):
    return os.path.join(OUT, it['id'] + '.webp')


def ref_part(ref, photo_path=None):
    """참조 그림 → API 에 넣을 조각. '@경로' 는 게임 폴더 안의 파일."""
    path = os.path.join(G.GAME, ref[1:]) if ref.startswith('@') else (photo_path if ref == '#photo' else raw_path(ref))
    img = Image.open(path).convert('RGB')
    img.thumbnail((1280, 1280))
    buf = io.BytesIO()
    img.save(buf, 'JPEG', quality=92)
    return {'inlineData': {'mimeType': 'image/jpeg', 'data': base64.b64encode(buf.getvalue()).decode()}}


def generate(key, it, photo_path):
    refs = (['#photo'] if it['photo'] else []) + it['refs']
    parts = [ref_part(r, photo_path) for r in refs] + [{'text': it['prompt']}]
    body = {'contents': [{'parts': parts}],
            'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': it['aspect'], 'imageSize': it['size']}}}
    last = ''
    for attempt in range(5):
        try:
            r = requests.post(G.URL.format(it['model']), headers={'x-goog-api-key': key, 'Content-Type': 'application/json'}, json=body, timeout=300)
        except requests.RequestException as e:
            last = str(e)
            time.sleep(5 * (attempt + 1))
            continue
        if r.status_code == 400 and 'imageSize' in r.text and 'imageSize' in body['generationConfig']['imageConfig']:
            body['generationConfig']['imageConfig'].pop('imageSize')
            continue
        if r.status_code in (429, 500, 502, 503, 504):
            last = f'{r.status_code} {r.text[:200]}'
            time.sleep(8 * (attempt + 1))
            continue
        if not r.ok:
            raise RuntimeError(f'{r.status_code} {r.text[:300]}')
        j = r.json()
        with lock:
            os.makedirs(os.path.dirname(USAGE), exist_ok=True)
            with open(USAGE, 'a', encoding='utf-8') as f:
                f.write(json.dumps({'t': time.strftime('%Y-%m-%d %H:%M:%S'), 'id': it['id'], 'model': it['model'], 'size': it['size'], 'usage': j.get('usageMetadata', {})}) + '\n')
        for cand in j.get('candidates', []):
            for part in (cand.get('content') or {}).get('parts', []):
                data = (part.get('inlineData') or part.get('inline_data') or {}).get('data')
                if data:
                    return base64.b64decode(data)
        last = json.dumps(j)[:300]
        time.sleep(3)
    raise RuntimeError('이미지를 받지 못했습니다: ' + last)


def cut_key(img, key):
    """크로마키(초록/분홍) 배경을 지운다. 가장자리는 부드럽게, 배경색 번짐은 걷어 낸다."""
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    k = (g - np.maximum(r, b)) if key == 'green' else (np.minimum(r, b) - g)
    lo, hi = 28.0, 90.0
    alpha = np.clip((hi - k) / (hi - lo), 0, 1)
    # 테두리와 이어진 배경은 확실히 지우고, 캐릭터 안쪽의 옅은 비슷한 색은 남긴다
    soft = k > lo
    lab, _ = ndimage.label(soft)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    outside = np.isin(lab, edge[edge > 0])
    alpha = np.where(outside | (k > hi), alpha, 1.0)
    # 배경색 번짐 걷기
    if key == 'green':
        g2 = np.minimum(g, np.maximum(r, b) + 6)
        a[..., 1] = np.where(k > 0, g2, g)
    else:
        lim = g + 6
        a[..., 0] = np.where(k > 0, np.minimum(r, np.maximum(lim, b * 0 + lim)), r)
        a[..., 2] = np.where(k > 0, np.minimum(b, lim), b)
    # 외곽 1px 을 깎아 남은 테두리 색을 없앤다
    solid = ndimage.binary_erosion(alpha > 0.5, iterations=1)
    alpha = np.where(solid, alpha, alpha * 0.55)
    out = np.dstack([a, alpha * 255]).clip(0, 255).astype(np.uint8)
    im = Image.fromarray(out, 'RGBA')
    # 떨어진 작은 조각(잡티) 제거
    m = np.asarray(im)[..., 3] > 40
    lab, n = ndimage.label(m)
    if n > 1:
        sizes = ndimage.sum(m, lab, range(1, n + 1))
        keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= max(60, sizes.max() * 0.004)])
        arr = np.asarray(im).copy()
        arr[..., 3] = np.where(keep, arr[..., 3], 0)
        im = Image.fromarray(arr, 'RGBA')
    box = im.getbbox()
    return im.crop(box) if box else im


def process(it):
    """원본(tools/_raw) → 게임용 webp."""
    if it['kind'] == 'sheet':
        return None
    img = Image.open(raw_path(it['id']))
    os.makedirs(OUT, exist_ok=True)
    if it['kind'] == 'sprite':
        img = cut_key(img, it['key'])
        h = it['h'] or 256
        s = h * 2 / img.height  # 화면에 보이는 크기의 2배로 저장 (선명하게)
        img = img.resize((max(1, round(img.width * s)), h * 2), Image.LANCZOS)
        img.save(out_path(it), 'WEBP', quality=90, method=6)
    else:
        img = img.convert('RGB')
        w = 2048 if it['kind'] == 'map' else 1600
        if img.width > w:
            img = img.resize((w, round(img.height * w / img.width)), Image.LANCZOS)
        img.save(out_path(it), 'WEBP', quality=84, method=6)
    return out_path(it)


def write_index():
    idx = {}
    for it in P:
        if it['kind'] != 'sheet' and os.path.exists(out_path(it)):
            w, h = Image.open(out_path(it)).size
            idx[it['id']] = {'src': f'assets/ep1/{it["id"]}.webp', 'w': w, 'h': h}
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'index.js'), 'w', encoding='utf-8') as f:
        f.write('/* ep1_art.py 가 만든 1화 그림 목록. 손대지 마세요. */\nwindow.EP1_ART = ' + json.dumps(idx, ensure_ascii=False, indent=0) + ';\n')
    return len(idx)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', help='그릴 그림 id (쉼표로, 앞부분만 써도 된다: hero,cut)')
    ap.add_argument('--redo', help='다시 그릴 그림 id (쉼표로, 앞부분만 써도 된다)')
    ap.add_argument('--photo', default=os.path.join(G.GAME, '..', 'docs', 'test-photos', 'sangwoo.jpg'), help='주인공이 될 아이 사진')
    ap.add_argument('--workers', type=int, default=4)
    ap.add_argument('--reprocess', action='store_true', help='새로 그리지 않고 원본에서 게임용 그림만 다시 만든다')
    a = ap.parse_args()
    match = lambda i, pats: any(i == p or i.startswith(p) for p in pats)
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
    print(f'그릴 그림 {len(todo)}장 (전체 {len(P)}장)')
    key = G.api_key() if todo else None
    fail = []

    def work(it):
        try:
            raw = generate(key, it, a.photo)
            Image.open(io.BytesIO(raw)).save(raw_path(it['id']), 'PNG')
            process(it)
            with lock:
                print(f'  ✓ {it["id"]}', flush=True)
        except Exception as e:  # noqa: BLE001
            with lock:
                fail.append(it['id'])
                print(f'  ✗ {it["id"]}: {e}', flush=True)

    # 참조 그림이 먼저 있어야 하므로, 준비된 것부터 차례로 그린다
    pending = todo[:]
    while pending:
        ids = {it['id'] for it in pending}
        ready = [it for it in pending if not any(r in ids for r in it['refs'])]
        ready = [it for it in ready if all(r.startswith('@') or os.path.exists(raw_path(r)) for r in it['refs'])]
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
