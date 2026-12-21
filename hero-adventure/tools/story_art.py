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

# 1화의 방·약방 (2026-12-21: 1화도 핵심 두 장면 말고는 배경 위에 캐릭터를 세워 보여 준다 — story.js 의 s1)
bg('room', 'The very same cozy child\'s bedroom as in the reference image, seen from the same camera angle, in bright morning light - but WITHOUT the magic portal: '
   'where the portal was there is just the plain wall and the bookshelf with the teddy bear. Wooden floor with the round star-pattern rug, the window with blue curtains, '
   'the bed with the blue star blanket on the left. The bed is neatly made and empty.', refs=['bg_room_portal'])
bg('room_night', 'The very same child\'s bedroom as in the reference image, seen from the same camera angle, but at NIGHT: the room is lit by soft blue moonlight from the window, '
   'a crescent moon and stars are in the night sky outside the window, and a small star-shaped night-light on the bedside glows warm yellow. '
   'The bed is neatly made and empty. Calm, sleepy, cozy mood - dark blue tones but everything still clearly visible.', refs=['bg_room'])
bg('pharmacy', 'The front of a traditional Korean herbal medicine shop in a fairy-tale old Korean village, in the same place and painted the same way as in the reference image, '
   'but with NO characters at all: an open wooden shop front with shelves of medicine jars, bundles of dried herbs hanging from the eaves, big clay jars beside it, '
   'cherry blossom trees and tiled-roof houses behind. The shop stands in the upper half of the picture; in front of it is a wide flat sandy yard.', refs=['cut_pharmacy'])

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

# ══ 역사 탐험: 포탈을 타고 옛날 우리나라로 ══
# 1 고조선 — 고인돌 마을의 꼬마 의사
gmap('gj', 'The GROUND ONLY of a Bronze Age Korean village clearing: soft green grass with patches of bare tan earth, a trodden dirt trail, small pebbles, '
     'wild herbs and tiny yellow flowers, and a dense wall of leafy oak trees and bushes only along the very top and bottom borders.')
bg('gj', 'A Bronze Age Korean village in a green valley: round pit houses with cone-shaped golden straw thatched roofs, a big stone dolmen (two upright stones holding a huge flat capstone) '
   'on a low grassy hill at the back, wooden fences, clay pots, low mountains behind, and a wide flat earthen yard in front.')
npc('gj_kid', 'a cheerful little Bronze Age Korean village boy, about six years old, with a short topknot ponytail, wearing a simple beige hemp tunic tied with a rope belt and straw sandals, '
    'waving one hand', h=170)
npc('gj_chief', 'a kind old Bronze Age Korean village chief: a grandfather with a long white beard and white hair tied in a topknot, wearing a long beige hemp robe with a brown fur shoulder cape, '
    'a necklace of curved jade beads and a small round bronze mirror on his chest, holding a wooden staff, gentle smile', h=250)
npc('gjpatient_sick', 'a little Bronze Age Korean village girl, about five years old, sick with a fever: lying on a straw mat under a brown fur blanket with only her head and shoulders showing, '
    'red flushed cheeks, a small damp cloth on her forehead, eyes closed with a tired sad face', h=150)
npc('gjpatient', 'the same little village girl from the reference, now healthy again: standing up in a beige hemp dress with a rope belt, both arms raised, laughing happily with rosy cheeks',
    h=170, refs=['npc_gjpatient_sick'])
prop('dolmen', 'a big ancient Korean table-type stone dolmen: two thick upright grey stones holding up one huge flat grey capstone', 'green', 300)
prop('pithouse', 'a round prehistoric Korean pit house with a cone-shaped golden straw thatched roof reaching almost down to the ground and a small dark doorway', 'green', 300)
prop('herbs', 'a patch of wild medicinal herbs growing from a small mound of earth: mugwort with silvery green jagged leaves and a few tiny white flowers', 'magenta', 150)
prop('mortar_0', 'a rough grey stone mortar bowl, empty, with a rounded stone pestle lying beside it', 'magenta', 220)
prop('mortar_1', 'the same grey stone mortar bowl from the reference, now filled with a heap of fresh green herb leaves, with the stone pestle standing in the bowl', 'magenta', 230,
     refs=['prop_mortar_0'])
prop('mortar_2', 'the same grey stone mortar bowl from the reference, now full of smooth dark green herbal medicine paste, with a little steam and tiny sparkles above it', 'magenta', 230,
     refs=['prop_mortar_1'])
item('herb', 'a small bunch of green mugwort herb leaves tied with a straw string', 'magenta')
item('herbmed', 'a small brown clay bowl full of dark green herbal medicine with a little steam', 'magenta')

# 2 삼국 시대 — 첨성대와 별 박사
gmap('sl', 'The GROUND ONLY of an ancient Korean capital park: fresh green lawn with small wild flowers, a neat pale sandy dirt trail edged with small stones, '
     'and a dense wall of pine trees and smooth round grassy burial mounds only along the very top and bottom borders.')
bg('sl', 'The ancient Korean Silla capital Gyeongju on a clear evening: big smooth round grassy royal burial mounds, wooden houses with curved tiled roofs, pine trees, '
   'low mountains far behind under a wide deep-blue sky with the first few stars, and a wide flat green lawn in front. No tower.')
npc('sl_hwarang', 'a brave little ancient Korean Silla hwarang boy, about seven years old, with a topknot tied with a ribbon, wearing a short blue and white ancient Korean tunic, wide trousers, '
    'a small feather on his headband and a toy wooden sword on his belt, standing proudly with a big smile', h=180)
npc('sl_doctor', 'a kind old ancient Korean Silla court astronomer: a grandfather with a white beard, wearing a long dark blue robe with wide sleeves and a small black hat, '
    'holding a rolled-up paper star chart, gentle smile', h=250)
prop('cheomseong', 'Cheomseongdae, the ancient Korean stone star observatory tower of Silla: a bottle-shaped round tower built of many layers of grey stone blocks, wider at the bottom and narrower '
     'towards the top, with one small square window in the middle and a square stone frame on the very top', 'green', 520)
prop('cheomseong_ladder', 'exactly the same stone observatory tower as the reference picture - same bottle shape, same grey stone blocks, same small square window, and the very same plain '
     'square open stone frame on the top (no battlements, no castle teeth, nothing added on top) - with only one change: a long empty wooden ladder now leans against the front of the tower and reaches up to the square window. Nobody is on the ladder: absolutely no people, no children, no characters and no animals anywhere',
     'green', 520, refs=['prop_cheomseong'])
prop('woodpile', 'a neat pile of brown wooden logs and long wooden poles stacked on the ground', 'green', 170)
prop('tomb', 'a big smooth round grassy royal burial mound, like a small green hill', 'magenta', 260)

# 3 통일 신라 — 불국사의 종소리
gmap('bk', 'The GROUND ONLY of an old Korean Buddhist temple courtyard: clean pale sand, a neat grey stone-paved trail, patches of moss and fallen pink petals, '
     'and a dense wall of pine trees and low stone terraces only along the very top and bottom borders.')
bg('bk', 'The courtyard of Bulguksa, an ancient Korean Buddhist temple: beautiful stone stairways and stone terraces, a wooden temple hall with a curved tiled roof and colorful painted eaves, '
   'a graceful stone pagoda, pine trees and pink flowering trees, mountains behind, and a wide flat sandy courtyard in front.')
npc('bk_monk', 'a cute little Korean Buddhist child monk, about six years old, with a round shaved head, wearing a light grey monk robe, holding a small bamboo broom and smiling brightly', h=170)
npc('bk_master', 'a gentle old Korean Buddhist head monk: a grandfather with a shaved head and long white eyebrows, wearing a grey monk robe with a brown sash over one shoulder, '
    'wooden prayer beads in one hand, warm smile', h=250)
prop('pagoda', 'a graceful three-story Korean stone pagoda of pale grey granite on a square stone base', 'green', 480)
prop('bell_0', 'a traditional Korean temple bell pavilion: a big bronze bell hanging under a small tiled roof on four red wooden pillars, and a long wooden striking log lying fallen on the floor '
     'beside the bell with a snapped piece of rope', 'green', 420)
prop('bell_1', 'the same Korean temple bell pavilion from the reference, now with the long wooden striking log hanging level in the air from the roof beam on two thick new straw ropes, '
     'pointing at the bronze bell and ready to strike it', 'green', 420, refs=['prop_bell_0'])
item('rope', 'a coil of thick golden-brown straw rope')
item('bell', 'a small bronze Korean temple bell')

# 4 고려 — 푸른빛 고려청자
gmap('gr', 'The GROUND ONLY of a Korean potters village yard: warm tan and reddish clay earth with patches of grass, a trodden dirt trail, a few broken pottery pieces and small stones, '
     'and a dense wall of pine trees and bamboo only along the very top and bottom borders.')
bg('gr', 'A potters village of the Korean Goryeo dynasty on a hillside: a long earthen climbing kiln with a little smoke, thatched workshops with shelves of pale jade-green celadon vases '
   'and bowls, stacks of firewood, pine-covered hills behind, and a wide flat earthen yard in front.')
npc('gr_kid', 'a cheerful little Korean Goryeo dynasty potter child, about six years old, hair in two small buns, wearing a simple white and brown hanbok work outfit with rolled-up sleeves '
    'and a little clay on one cheek, holding a small clay bowl', h=170)
npc('gr_potter', 'a kind old Korean Goryeo dynasty master potter: a grandfather with a grey beard and a cloth headband, wearing a simple off-white hanbok work outfit with a brown apron, '
    'one hand on his aching lower back, gentle smile', h=250)
prop('kiln', 'a traditional Korean earthen pottery kiln: a long rounded clay dome with an arched fire opening glowing orange, a short chimney with a little smoke, '
     'and a stack of firewood beside it', 'green', 330)
prop('claypit', 'a small pit dug in the ground with a mound of smooth grey-brown pottery clay and a wooden shovel stuck in it', 'green', 170)
prop('wheel_0', 'a traditional wooden Korean potter wheel: a round flat wooden turntable on a low wooden stand, empty', 'green', 200)
prop('wheel_1', 'the same wooden potter wheel from the reference, now with a freshly shaped wet grey clay vase with broad shoulders and a small narrow mouth standing on it', 'green', 300,
     refs=['prop_wheel_0'])
prop('celadon', 'a beautiful finished Korean Goryeo celadon vase with broad shoulders and a small narrow mouth, with a glossy pale jade-green glaze and delicate white inlaid crane and cloud patterns, '
     'standing on a small wooden stand, tiny sparkles around it', 'magenta', 320)
item('clay', 'a round lump of smooth grey-brown pottery clay')
item('celadon', 'a small Korean celadon vase with a glossy pale jade-green glaze', 'magenta')

# 5 조선 — 세종대왕과 한글
gmap('js', 'The GROUND ONLY of a Korean Joseon dynasty town street: packed pale sandy earth, a wide smooth dirt road, small stones and grass tufts along the edges, '
     'and a dense wall of stone walls with tiled tops and green trees only along the very top and bottom borders.')
bg('js_palace', 'The main courtyard of Gyeongbokgung, the Korean Joseon royal palace: a grand two-story wooden throne hall with curved tiled roofs and colorful painted eaves on a wide stone terrace '
   'with stone stairs, mountains behind, bright blue sky, and a wide flat empty stone-paved courtyard in front. All name boards on the building are blank.')
bg('js_market', 'A Korean Joseon dynasty market street: thatched and tile-roofed shops with open wooden fronts, baskets of vegetables and fruit, round bamboo steamers with white steam, '
   'clay jars, and a wide flat earthen street in front. Every shop signboard is plain blank wood.')
npc('js_kid', 'a cheerful little Korean Joseon dynasty village girl, about six years old, with a long braid tied with a red ribbon, wearing a bright yellow jeogori jacket and a red skirt hanbok, '
    'holding a paper pinwheel', h=170)
npc('js_king', 'King Sejong the Great of Joseon as a kind chibi character: a gentle middle-aged Korean king with a neat black beard, wearing a red royal dragon robe with a round golden dragon '
    'emblem on the chest and a black royal hat with two small wings standing up at the back, holding a closed book with a blank cover, warm wise smile', h=260)
npc('js_granny', 'a kind old Korean Joseon dynasty grandmother who sells rice cakes: white hair in a bun with a wooden hairpin, wearing a white and light brown hanbok with an apron, '
    'holding a wooden tray of colorful round rice cakes, friendly smile', h=220)
prop('tteokshop', 'a small Korean Joseon dynasty rice cake shop: a thatched-roof stall with an open wooden counter, round bamboo steamers with white steam and trays of colorful rice cakes', 'green', 380)
prop('sign_0', 'a blank rectangular wooden shop signboard hanging by two short ropes from a wooden beam: light plain wood with a darker wooden frame, completely empty, '
     'nothing written or drawn on it, seen straight from the front', 'green', 260)
item('brush', 'a traditional Korean calligraphy brush with a bamboo handle and a black ink tip')

# 6 광복 — 대한 독립 만세 (태극기는 틀리게 그리기 쉬워서 아래에서 직접 그린다)
gmap('md', 'The GROUND ONLY of a small Korean country village yard in summer: packed pale earth, a dirt road, grass and small wild flowers along the edges, '
     'and a dense wall of low stone walls, sunflowers and green trees only along the very top and bottom borders.')
bg('md', 'A small Korean country village in the summer of 1945: thatched-roof houses with low stone walls, a big old zelkova tree with a low wooden platform under it, sunflowers, '
   'green rice fields and blue mountains behind under a bright blue sky, and a wide flat earthen village yard in front. No flags and no banners anywhere.')
npc('md_kid', 'a cheerful little Korean village girl of the 1940s, about six years old, with short bobbed black hair, wearing a white jeogori top and a black skirt with rubber shoes, waving', h=170)
npc('md_elder', 'a dignified kind old Korean grandfather of the 1940s: white beard, round glasses, wearing a long white Korean overcoat and a black horsehair hat, hands gently clasped, '
    'proud warm smile', h=250)
prop('cloth_0', 'a low wooden table with a clean plain white rectangular cloth spread flat on it, completely blank white with nothing drawn on it, and a small dish of ink beside it', 'green', 220)
prop('clothline', 'a rustic clothesline: a rope between two wooden poles with three plain white cloths hanging from it', 'green', 260)

# ══ 세계 여행: 단짝과 비행기를 타고 ══
FLYMAP = (f'{STYLE} A cute hand-painted illustrated travel MAP for a kids game, seen straight from above like a page of a picture atlas: soft blue sea with tiny wave marks, '
          'lands painted in soft green, sand and light brown with gentle little mountain bumps and tiny trees. Geographically accurate coastlines with every land in its correct place and shape. '
          'Absolutely no letters, no words, no labels, no numbers, no flags, no characters, no airplanes, no ships, no compass, no frame. ')
add('bg_map_asia', 'cut', FLYMAP + 'The map shows East Asia: the Korean peninsula in the middle of the picture a little to the right, China as a huge land filling the whole left half, '
    'the curved chain of the islands of Japan on the right side, and open blue sea at the bottom right.', aspect='16:9', size='2K')
add('bg_map_world', 'cut', FLYMAP + 'The map shows Europe, Africa and Asia together: Europe at the upper left with the boot shape of Italy in the Mediterranean Sea, Africa at the lower left, '
    'and Asia across the right, with India at the bottom middle and the Korean peninsula and Japan near the right edge.', aspect='16:9', size='2K')
add('bg_map_pacific', 'cut', FLYMAP + 'The map shows the North Pacific Ocean: East Asia with the Korean peninsula and Japan on the far left side, the wide blue Pacific Ocean in the middle, '
    'and North America (Alaska, Canada, the United States and Mexico) filling the right side.', aspect='16:9', size='2K')
bg('airport', 'A bright modern airport boarding gate: huge glass windows looking out at a cute white passenger airplane with blue stripes parked outside under a blue sky, '
   'rows of colorful waiting seats at the sides, and a wide flat empty shiny floor in front. All signs and screens are blank.')
add('item_plane', 'sprite', f'{STYLE} Game object sprite: a cute chubby white passenger airplane with a blue stripe, round windows and a blue tail, flying, seen exactly from the side, '
    f'with its nose pointing to the right. {E.sprite("green")}', h=200)
item('camera', 'a cute red toy camera with a big round lens and a small flash')

# 중국
gmap('cn', 'The GROUND ONLY of a Chinese mountain park: green grass, a grey stone-paved trail, pebbles and pink peony flowers, '
     'and a dense wall of bamboo, pine trees and grey rocks only along the very top and bottom borders.')
bg('cn', 'The Great Wall of China winding over green mountain ridges into the far distance, with square stone watchtowers, pine trees and a bright blue sky, '
   'and a wide flat stone-paved lookout terrace in front.')
npc('cn_guide', 'a cute chubby giant panda cub standing upright, wearing a small red traditional Chinese vest with golden knot buttons, waving one paw with a big smile', 'green', h=200)
prop('cn_wall', 'a piece of the Great Wall of China: a square grey stone watchtower with battlements and a short piece of the stone wall on each side', 'green', 460)
prop('cn_stall', 'a small Chinese street food stall: a wooden cart with a red roof and plain red paper lanterns, tall stacks of round bamboo steamer baskets with white steam '
     'and plump white dumplings', 'green', 360)
item('mandu', 'a round bamboo steamer basket with three plump white steamed dumplings and a little steam')

# 일본
gmap('jp', 'The GROUND ONLY of a Japanese garden park: fresh green lawn, a pale gravel trail with flat stepping stones, scattered pink cherry blossom petals, '
     'and a dense wall of pink cherry blossom trees and neat round hedges only along the very top and bottom borders.')
bg('jp', 'Mount Fuji, the tall cone-shaped Japanese mountain with a white snowcap, rising behind a calm blue lake, pink cherry blossom trees at the sides, '
   'a red wooden five-story pagoda in the middle distance, bright blue sky, and a wide flat grassy lakeside in front.')
npc('jp_guide', 'a cute little spotted deer fawn standing upright, wearing a small plain indigo-blue Japanese happi coat, waving with a friendly smile', h=190)
prop('jp_fuji', 'Mount Fuji as a small cute mountain landmark: a blue-grey cone-shaped mountain with a white snowcap and a ring of tiny pink cherry trees around its foot', 'green', 480)
prop('jp_stall', 'a small Japanese sushi stall: a wooden cart with a plain dark blue fabric canopy, a wooden counter with neat rows of colorful sushi on wooden plates '
     'and a plain white paper lantern', 'green', 360)
item('sushi', 'two pieces of sushi on a small wooden plate: one orange salmon sushi and one shrimp sushi')

# 프랑스
gmap('fr', 'The GROUND ONLY of a Paris city park: neat green lawn, a pale beige gravel trail, flowerbeds of red and yellow tulips, '
     'and a dense wall of trimmed round trees and elegant black iron fences only along the very top and bottom borders.')
bg('fr', 'The Eiffel Tower in Paris, the tall iron lattice tower, standing at the end of a long green park lawn with trimmed trees, classic cream-colored Paris buildings with grey roofs '
   'at the sides, bright blue sky with small clouds, and a wide flat pale gravel plaza in front.')
npc('fr_guide', 'a cheerful French rooster standing upright with a bright red comb, wearing a navy blue beret and a red neck scarf, one wing raised in greeting', h=190)
prop('fr_eiffel', 'the Eiffel Tower as a cute game map landmark: the tall brown-grey iron lattice tower with four curved legs and a pointed top', 'green', 560)
prop('fr_stall', 'a small French bakery stall: a cart with a plain red and white striped awning and baskets full of long golden baguettes and croissants', 'green', 360)
item('baguette', 'one long golden-brown French baguette bread with diagonal cuts on top')

# 이탈리아
gmap('it', 'The GROUND ONLY of an old Roman plaza, seen exactly straight down from the sky like a flat floor plan (not isometric, not slanted, no diagonal walls): '
     'warm cream and terracotta cobblestone pavement with patches of grass and a paler stone-paved trail. No ruins, no walls, no columns and no buildings anywhere inside the picture. '
     'A straight horizontal band of round umbrella pine tree tops runs only along the very top border and the very bottom border.')
bg('it', 'The Colosseum in Rome, the huge round ancient stone arena with rows of arches, partly broken on one side, under a warm sunny sky, with umbrella pine trees and ancient columns, '
   'and a wide flat cobblestone plaza in front.')
npc('it_guide', 'a cute orange tabby cat standing upright, wearing a white chef hat and a small green, white and red striped neck scarf, waving one paw with a cheerful smile', h=180)
prop('it_colosseum', 'the Colosseum as a cute game map landmark: the round ancient Roman stone arena with rows of arches, one side higher than the other', 'green', 420)
prop('it_stall', 'a small Italian pizza stall: a brick wood-fired pizza oven with a little flame inside under a plain striped awning, and a wooden table with a round pizza', 'magenta', 360)
item('pizza', 'one triangular slice of pizza with melted cheese, tomato sauce and basil leaves', 'magenta')

# 이집트
gmap('eg', 'The GROUND ONLY of an Egyptian desert: golden sand with soft wind ripples, a paler packed sand trail, small stones and a few tufts of dry grass, '
     'and a dense wall of sand dunes and date palm trees only along the very top and bottom borders.')
bg('eg', 'The great pyramids of Giza in Egypt: three huge golden stone pyramids in the desert under a bright blue sky, the Sphinx statue at one side, a few date palm trees, '
   'and a wide flat sandy ground in front.')
npc('eg_guide', 'a cute baby camel with one hump standing on four legs, wearing a colorful striped saddle blanket with tassels and a small red fez hat, smiling', h=200)
prop('eg_pyramid', 'a great Egyptian pyramid built of big golden sandstone blocks with a small dark entrance', 'green', 480)
prop('eg_stall', 'a small Egyptian bakery stall: a wooden cart under a plain striped cloth canopy, with stacks of round puffed flat breads and a small clay oven', 'green', 360)
item('flatbread', 'a stack of three round golden puffed flat breads')

# 미국
gmap('us', 'The GROUND ONLY of a New York harbor park, seen exactly straight down from the sky like a flat floor plan (not isometric, not slanted): '
     'a wide green lawn with a pale grey paved trail. No trees, no flowerbeds, no benches and no buildings anywhere inside the lawn. '
     'A straight horizontal band of round maple tree tops runs only along the very top border, and a straight band of blue harbor water with a grey stone edge only along the very bottom border.')
bg('us', 'The Statue of Liberty in New York: the tall pale green copper statue of a woman in a robe and a spiked crown holding a torch high, on a stone pedestal on a small island, '
   'blue harbor water and New York skyscrapers behind, blue sky, and a wide flat paved waterfront plaza in front. No flags.')
npc('us_guide', 'a cute baby bald eagle with a white head, brown body and yellow beak standing upright, wearing a plain blue baseball cap and a red neckerchief, one wing raised in greeting', h=190)
prop('us_liberty', 'the Statue of Liberty as a cute game map landmark: the pale green copper statue with a spiked crown, holding a torch up high in one hand and a tablet in the other, '
     'standing on a stone pedestal', 'magenta', 560)
prop('us_stall', 'a small American hamburger food truck: a shiny red and white food truck with an open serving window and a plain striped awning, with a big hamburger model on its roof', 'green', 360)
item('burger', 'one big juicy hamburger with a sesame bun, lettuce, tomato, cheese and a beef patty', 'magenta')


# ── 직접 그리는 그림: 글자와 국기는 AI 가 틀리게 그리기 쉬워서 코드로 그린다 ──
def made(id, fn, needs=()):
    P.append({'id': id, 'kind': 'made', 'make': fn, 'refs': [], 'needs': list(needs)})


def taegeukgi(h):
    """태극기를 규격대로 그린다 (가로 3 : 세로 2, 태극 지름 = 세로의 절반, 괘는 건·곤·감·리)."""
    import math
    from PIL import ImageDraw
    S = 4  # 크게 그려서 줄인다
    W, H = h * 3 // 2 * S, h * S
    R = H / 4
    cx, cy = W / 2, H / 2
    flag = Image.new('RGBA', (W, H), (255, 255, 255, 255))
    ang = math.degrees(math.atan2(2, 3))
    # 태극: 가로로 놓고 그린 뒤 대각선만큼 돌린다 (위가 빨강, 왼쪽 작은 원이 빨강)
    tg = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(tg)
    box = [cx - R, cy - R, cx + R, cy + R]
    d.pieslice(box, 180, 360, fill='#CD2E3A')
    d.pieslice(box, 0, 180, fill='#0047A0')
    d.ellipse([cx - R, cy - R / 2, cx, cy + R / 2], fill='#CD2E3A')
    d.ellipse([cx, cy - R / 2, cx + R, cy + R / 2], fill='#0047A0')
    flag.alpha_composite(tg.rotate(-ang, resample=Image.BICUBIC, center=(cx, cy)))
    # 괘: 오른쪽에 세로 막대 셋으로 그린 뒤 네 모서리 쪽으로 돌린다 (1 = 이어진 막대, 0 = 끊어진 막대)
    bar, gap = R / 6, R / 12
    for turn, rows in ((180 - ang, (1, 1, 1)), (-ang, (0, 0, 0)), (ang, (0, 1, 0)), (180 + ang, (1, 0, 1))):  # 건(왼쪽 위) 곤(오른쪽 아래) 감(오른쪽 위) 리(왼쪽 아래)
        g = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(g)
        for i, whole in enumerate(rows):
            x = cx + R * 1.5 + i * (bar + gap)
            if whole:
                d.rectangle([x, cy - R / 2, x + bar, cy + R / 2], fill='#000000')
            else:
                d.rectangle([x, cy - R / 2, x + bar, cy - gap / 2], fill='#000000')
                d.rectangle([x, cy + gap / 2, x + bar, cy + R / 2], fill='#000000')
        flag.alpha_composite(g.rotate(turn, resample=Image.BICUBIC, center=(cx, cy)))
    flag = flag.resize((W // S, H // S), Image.LANCZOS)
    edge = max(2, h // 60)
    out = Image.new('RGBA', (flag.width + edge * 2, flag.height + edge * 2), (91, 58, 36, 255))  # 게임 그림의 갈색 테두리
    out.paste(flag, (edge, edge))
    return out


def sign_tteok():
    """빈 간판 그림에 '떡'을 궁서체로 써넣는다."""
    from PIL import ImageDraw, ImageFont
    img = Image.open(os.path.join(OUT, 'prop_sign_0.webp')).convert('RGBA')
    x, y, size = SIGN_AT
    font = ImageFont.truetype(r'C:\Windows\Fonts\batang.ttc', round(img.height * size), index=2)  # 궁서
    ImageDraw.Draw(img).text((img.width * x, img.height * y), '떡', font=font, fill=(52, 34, 22, 255), anchor='mm')
    return img


SIGN_AT = (0.5, 0.62, 0.42)  # 간판 속 글자 자리(가로·세로 비율)와 크기 — prop_sign_0 그림에 맞춘다
made('prop_taegeukgi', lambda: taegeukgi(400))
made('item_taegeukgi', lambda: taegeukgi(256))
made('prop_sign_tteok', sign_tteok, needs=['prop_sign_0'])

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


def build_made(items):
    """코드로 그리는 그림 (바탕이 되는 그림이 있어야 만든다)."""
    os.makedirs(OUT, exist_ok=True)
    for it in items:
        if it['kind'] == 'made' and all(os.path.exists(os.path.join(OUT, n + '.webp')) for n in it['needs']):
            it['make']().save(out_path(it), 'WEBP', quality=92, method=6)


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
            if it['kind'] != 'made' and os.path.exists(raw_path(it['id'])):
                process(it)
        build_made(items)
        print(f'index.js 에 {write_index()}장 등록')
        return
    todo = [it for it in items if it['kind'] != 'made' and (match(it['id'], redo) or not os.path.exists(raw_path(it['id'])))]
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
    build_made(items)
    print(f'실패 {len(fail)}장 · index.js 에 {write_index()}장 등록')
    if fail:
        print('다시 실행하면 실패한 것만 다시 그립니다:', ','.join(fail))


if __name__ == '__main__':
    main()
