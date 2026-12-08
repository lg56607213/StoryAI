#!/usr/bin/env python3
"""히어로 마을 그림 만들기 — 광장·방 배경, 주민, 시설, 작물·동물·물건, 가구, 지혜 이야기 그림을 Gemini 로 그린다.

주인공(아이)은 그리지 않는다 — 아이 얼굴은 캐릭터를 처음 만들 때 한 번만 그린다.
실행: python hero-adventure/tools/village_art.py               # 아직 없는 그림만
      python hero-adventure/tools/village_art.py --only npc_,site_
      python hero-adventure/tools/village_art.py --redo item_egg
      python hero-adventure/tools/village_art.py --reprocess     # 원본에서 게임용 그림만 다시
끝나면 assets/village/index.js (window.VILLAGE_ART) 가 갱신된다. 없는 그림은 게임이 이모지로 보여 준다.
새 그림은 아래 목록에 한 줄 더하고, village_data.js 에서 같은 id 를 쓰면 된다.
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
OUT = os.path.join(G.ASSETS, 'village')
RAW = os.path.join(G.HERE, '_raw', 'village')
STYLE, PRO, FLASH = E.STYLE, E.PRO, E.FLASH
P = []


def add(id, kind, prompt, refs=(), aspect='1:1', size='1K', model=None, key='green', h=None):
    P.append({'id': id, 'kind': kind, 'prompt': prompt, 'refs': list(refs), 'aspect': aspect, 'size': size,
              'model': model or (FLASH if kind == 'sprite' else PRO), 'key': key, 'h': h, 'photo': False})


def npc(id, desc, key='green', h=170):
    add(f'npc_{id}', 'sprite', f'{STYLE} Friendly villager character sprite for a cozy kids village game: {desc}. Standing, front view, warm smile, waving one hand. {E.sprite(key)}', key=key, h=h)


def site(id, desc, key='green', h=270):
    add(f'site_{id}', 'sprite', f'{STYLE} Cute village building or facility icon for a cozy kids town-building game, storybook proportions, seen from the front and slightly above: {desc}. {E.sprite(key)}', key=key, h=h)


def item(id, desc, key='green', h=96):
    add(f'item_{id}', 'sprite', f'{STYLE} Game inventory item icon, chunky and cute, seen from the front: {desc}. {E.sprite(key)}', key=key, h=h)


def animal(id, desc, key='green', h=130):
    add(f'ani_{id}', 'sprite', f'{STYLE} Adorable farm animal sprite for a cozy kids ranch game, chubby round body, big sparkling eyes, side-front view: {desc}. {E.sprite(key)}', key=key, h=h)


def furn(id, desc, key='green', h=150):
    add(f'furn_{id}', 'sprite', f'{STYLE} Cute piece of furniture for decorating a child room in a cozy kids game, seen straight from the front: {desc}. {E.sprite(key)}', key=key, h=h)


SCENE = (f'{STYLE} Wide establishing picture for a cozy kids village-building game, storybook fairy-tale Korean countryside mood, warm sunny light, rich painted scenery. '
         'Scenery only: no people, no animals, no characters. The painted scene fills the whole picture edge to edge. '
         'Absolutely no letters, words, numbers, signs with writing or logos anywhere. ')
TALE = (f'{STYLE} One storybook illustration for a gentle kids picture story, soft warm light, simple clear composition, cute animal villagers only '
        '(no human children). Absolutely no letters, words, numbers or logos anywhere. ')

# ── 배경 ──
add('bg_plaza_1', 'cut', SCENE + 'A tiny new village in a green valley: one small cozy cottage with a red roof, a dirt path, a wooden fence, a few young trees, '
    'lots of empty green meadow around a small round open plaza in the middle, gentle hills behind.', aspect='16:9', size='2K')
add('bg_plaza_2', 'cut', SCENE + 'The same village from the reference picture, now growing: keep the same valley, hills and red-roof cottage, and add a stone well, '
    'a little stone fountain in the round plaza, a flower garden, a second cottage and neat cobblestone paths. Still some open meadow.', refs=['bg_plaza_1'], aspect='16:9', size='2K')
add('bg_plaza_3', 'cut', SCENE + 'The same village from the reference picture, now a lively thriving little town: keep the same valley, hills, cottages, well and fountain, and add '
    'a small library with a book-shaped signboard without writing, a bakery with a striped awning, a playground with a slide, a wooden bridge over a stream, '
    'colorful bunting flags strung across the plaza and flower beds everywhere.', refs=['bg_plaza_2'], aspect='16:9', size='2K')
add('bg_room', 'cut', f'{STYLE} Front-view cutaway of an EMPTY cozy child bedroom for a decorating game: a flat pale cream back wall on the upper two thirds, '
    'a warm wooden plank floor on the lower third, a simple white skirting board, soft daylight. Completely empty: no furniture, no window, no door, no rug, '
    'no pictures, no objects, no characters. Flat straight-on view, no perspective corners. No letters or numbers.', aspect='16:9', size='2K')

# ── 주민 ──
npc('gran', 'a kind elderly Korean grandmother with grey hair in a neat bun, round glasses, a soft lilac cardigan and a long skirt, holding a small wooden cane')
npc('gramp', 'a cheerful elderly Korean grandfather with white hair and a short white beard, wearing a brown vest over a cream shirt and a flat cap')
npc('farmer', 'a friendly middle-aged Korean farmer auntie with a straw hat, rosy cheeks, a checked shirt, an apron and rubber boots', 'magenta')
npc('baker', 'a big gentle brown bear wearing a white baker hat and a white apron, holding a rolling pin')
npc('owl', 'a wise round brown owl with big round glasses and a tiny navy bow tie, standing upright like a teacher')
npc('trader', 'a cheerful raccoon market merchant wearing a blue apron and a small red neckerchief')
npc('tori', 'a small white baby rabbit child with long ears, wearing yellow overalls, shy sweet smile', h=150)

# ── 마을에 서는 것 ──
site('house', 'a cozy little cottage with a red tiled roof, a round window and a wooden door')
site('well', 'an old stone water well with a small wooden roof and a hanging wooden bucket')
site('fountain', 'a round stone plaza fountain with clear blue water spraying up in the middle')
site('garden', 'a little flower garden with a white picket fence, full of tulips and sunflowers', 'magenta')
site('playground', 'a small playground with a red slide, a swing and a sandbox', 'green')
site('library', 'a small village library building with a blue roof and a big open book sculpture above the door, no writing')
site('bookshop', 'a tiny bookshop with a striped awning and stacks of colorful books in the window, no writing')
site('flowerbed', 'a round raised flower bed full of pink, yellow and purple flowers with a little watering can', 'magenta')
site('bridge', 'a short arched wooden bridge over a little blue stream')
site('rabbithouse', 'a tiny round wooden rabbit house with a carrot-shaped door knocker and a mossy roof', 'magenta')
site('party', 'a party table with a big birthday cake, balloons and colorful bunting flags')
site('fruitshop', 'a small fruit stall with a red and white awning and wooden crates full of apples, oranges and strawberries')
site('shelter', 'a cozy animal shelter cabin with a heart shape above the door and a small dog bed outside')
site('park', 'a small park corner with a round leafy tree, a wooden bench and a street lamp', 'magenta')

# ── 작물 · 동물 · 물건 ──
item('carrot', 'one bright orange carrot with green leafy top', 'magenta')
item('potato', 'two round golden-brown potatoes')
item('tomato', 'one shiny red tomato with a small green stem', 'magenta')
item('berry', 'one big red strawberry with green leaves on top', 'magenta')
item('apple', 'one shiny red apple with a small leaf', 'magenta')
item('wheat', 'a small golden bundle of wheat ears tied with a string')
item('egg', 'three white chicken eggs in a small straw nest')
item('milk', 'a glass bottle of white milk with a blue cap')
item('wool', 'a fluffy ball of white sheep wool')
item('honey', 'a small glass jar of golden honey with a wooden honey dipper')
item('bread', 'a warm golden-brown round loaf of bread with a little steam')
item('jam', 'a small glass jar of red strawberry jam with a checked cloth lid', 'green')
item('juice', 'a glass bottle of golden apple juice with a red apple on the label area, no writing', 'green')
item('cloth', 'a neatly folded soft sky-blue cloth with a spool of thread')
animal('chicken', 'a plump white hen with a red comb')
animal('cow', 'a friendly black-and-white dairy cow with a small golden bell')
animal('sheep', 'a fluffy white sheep with a pink ribbon')
animal('bee', 'a wooden beehive box with three chubby striped honeybees flying around it')

# ── 가구 ──
furn('bed', 'a simple wooden child bed with a sky-blue blanket and a white pillow', h=170)
furn('desk', 'a small wooden study desk with a little chair and a pencil cup')
furn('shelf', 'a small wooden bookshelf filled with colorful picture books', h=170)
furn('rug', 'a round soft cream rug with a simple orange border, seen from the front lying flat', h=70)
furn('lamp', 'a tall floor lamp with a warm yellow lampshade', h=170)
furn('plant', 'a potted plant with big round leaves in a white pot', 'magenta')
furn('picture', 'a wooden picture frame with a simple painting of a sun and a hill', h=100)
furn('window', 'a square window with a white frame, blue sky outside and short yellow curtains', h=130)
furn('bed_star', 'a dreamy child bed shaped like a crescent moon with a starry navy blanket and star pillows', h=170)
furn('lamp_rocket', 'a floor lamp shaped like a red and white toy rocket with a warm glowing window', h=170)
furn('rug_rainbow', 'a round soft rainbow-colored rug, seen from the front lying flat', h=70)
furn('window_star', 'a round window with a white frame showing a night sky with a crescent moon and stars, with purple curtains', h=130)

# ── 지혜 이야기 ──
add('tale_gold', 'cut', TALE + 'On a country path, a tall mysterious fox in a purple wizard robe and pointed hat points proudly at a small tree whose branches sparkle with golden coins, '
    'while a small white rabbit child in yellow overalls looks up at it with a doubtful, thoughtful face, holding a little coin pouch behind its back.', aspect='16:9')
add('tale_farmer', 'cut', TALE + 'A big gentle brown bear farmer happily waters rows of young vegetables in a tidy field at sunrise, a small glass greenhouse behind him, '
    'a piggy bank and a basket of fresh carrots beside the field.', aspect='16:9')
add('tale_invite', 'cut', TALE + 'A small white rabbit child in yellow overalls stands at a red mailbox holding a strange dark purple envelope with a golden seal, looking worried, '
    'while a wise owl with round glasses stands close beside the rabbit with a caring wing on its shoulder.', aspect='16:9')
add('tale_lost', 'cut', TALE + 'A sad young raccoon sits on a village bench with an empty coin pouch turned inside out, while a small white rabbit child in yellow overalls '
    'gently holds its hand and points toward a kind owl teacher walking over to help.', aspect='16:9')
add('tale_heart', 'cut', TALE + 'A happy picnic on a hill: a rabbit child, a raccoon child, a bear and an owl share fruit and laugh together on a checked blanket under a big tree at sunset, '
    'a child drawing of a heart lying on the blanket.', aspect='16:9')

# ── 걸어 다니는 마을(world.js)에 서는 것 — 위에서 살짝 내려다본 모습 ──
def wprop(id, desc, key='green', h=200):
    add(id, 'sprite', f'{STYLE} ' + E.PROP.format(d=desc, s=E.sprite(key)), key=key, h=h)


wprop('bld_market', 'a lively open-air village market stall: a wide wooden counter under a red and white striped awning, wooden crates full of carrots, apples, eggs and bread, a hanging brass scale, no writing', 'green', 300)
wprop('bld_bank', 'a small friendly village bank building with cream walls, a blue tiled roof, two round columns and a big pink piggy bank statue above the door, no writing', 'green', 320)
wprop('bld_bakery', 'a cozy village bakery cottage with a brick chimney puffing a little smoke, a striped awning, a window full of bread and a wooden sign shaped like a loaf, no writing', 'green', 320)
wprop('bld_warehouse', 'a sturdy wooden farm storehouse with a thatched roof, wide open double doors showing sacks and baskets of vegetables inside, a wooden barrel beside it', 'green', 300)
wprop('bld_barn', 'a red wooden ranch barn with a white trimmed door, a hay loft window and a small weather vane', 'magenta', 320)
wprop('bld_house2', 'a neat traditional Korean cottage, larger than a hut, with a thick golden thatched roof, white clay walls, a wooden porch, a paper lattice door and a small flower pot', 'green', 300)
wprop('bld_house3', 'a lovely traditional Korean hanok family house with a dark curved tiled roof, white walls, a wide wooden porch, round paper window and a small stone step, lanterns by the door', 'green', 340)
wprop('bld_site', 'a small building site: a square of bare earth with four wooden corner stakes joined by rope, a pile of bricks, a pile of sand with a shovel stuck in it, and a few wooden planks', 'green', 170)
wprop('prop_pump', 'an old cast-iron hand water pump on a round stone base with a wooden bucket under the spout', 'green', 130)
wprop('prop_mailbox', 'a cute red village mailbox on a wooden post with a little flag', 'green', 110)
wprop('prop_signpost', 'a wooden signpost with two blank arrow boards pointing left and right, no writing', 'green', 120)
wprop('prop_board', 'a wooden village notice board with a tiny roof and a few blank paper notes pinned to it, no writing', 'green', 150)
wprop('fm_fishspot', 'a small wooden fishing pier edge at a pond: a few weathered planks, a wooden bucket, a fishing rod leaning on a short post with a red bobber, and a tin of bait, no people, no writing', 'green', 120)
# ── 농장 마트(mart.js): 생선·달걀·채소를 사 주고 씨앗 봉지·낚시 미끼를 판다 ──
wprop('fm_mart', 'a small cute countryside farm grocery shop: a wooden shop building with a green and white striped awning, a big front window showing shelves with eggs, fish on ice and vegetables, wooden crates of apples and carrots beside the door, a round blank sign shaped like a shopping basket, no people, no writing', 'green', 300)
item('bait_worm', 'a small open round tin can of fishing bait with a few cute pink earthworms peeking out', 'green', 80)
item('bait_dough', 'a small open plain brown paper bag with no label at all, holding four soft beige round dough balls (fishing dough bait), no writing, no letters, no picture on the bag', 'green', 80)
item('bait_shrimp', 'a small wooden bowl with a few tiny pink shrimp used as fishing bait', 'green', 80)
item('seedbag', 'a small brown paper seed packet with a simple green sprout picture on it, a few seeds spilling out, no writing', 'green', 80)
# ── 상점 거리(street.js) · 프로젝트(grow.js) ──
wprop('st_furn', 'a cozy village furniture shop: a two-storey timber cottage with a big display window showing a little armchair, a lamp and a bookshelf, a wooden chair standing by the door, green awning, no writing', 'magenta', 320)
wprop('st_cloth', 'a charming village clothing boutique cottage with pastel pink walls, a striped awning, a display window with a child dress and a hat on stands, a mannequin by the door, no writing', 'green', 320)
wprop('st_tool', 'a sturdy village hardware and garden tool shop: wooden walls, a tin roof, watering cans, rakes, baskets and a fishing rod hanging outside, a barrel of shovels by the door, no writing', 'green', 320)
wprop('st_bike', 'a friendly village bicycle shop: a small workshop cottage with a blue roof, a big bicycle wheel hanging above the door, two colourful kids bicycles and helmets displayed outside, no writing', 'green', 320)
wprop('st_flower', 'a lovely village flower shop cottage overflowing with flower buckets, potted plants and hanging baskets, a pink and white striped awning, gift boxes with ribbons in the window, no writing', 'magenta', 320)
wprop('st_class', 'a bright village culture studio building for kids classes: big windows showing an easel, a small drum and a xylophone, a chef hat and a paint palette decorating the roof edge, yellow walls, no writing', 'green', 330)
wprop('st_station', 'a tiny storybook village train station: a small brick station house with a clock that has no numbers, a platform canopy, a wooden bench and a short piece of rail track in front, no writing', 'green', 330)
wprop('st_hall', 'a warm village community sharing hall: a wide cottage with a heart-shaped window above the door, an open porch with donation boxes of books, toys and food baskets, bunting flags, no writing', 'green', 330)
wprop('st_stall_bakery', 'a small charming wooden bakery street stall run by a child: a counter with trays of bread, buns and cookies, a yellow striped awning, an empty blank wooden sign board on top, a small till, no writing, no people', 'green', 280)
wprop('st_stall_fruit', 'a small charming wooden fruit and vegetable street stall run by a child: crates of apples, tomatoes, carrots and berries on a slanted display, a green striped awning, an empty blank wooden sign board on top, a small scale, no writing, no people', 'magenta', 280)
wprop('st_gate', 'a welcoming shopping street entrance arch made of wood with hanging lanterns, bunting flags and flower pots at both feet, an empty blank banner, no writing', 'green', 300)
wprop('st_bicycle', 'a cute red kids bicycle with a wicker front basket and a blue safety helmet hanging on the handlebar, standing on its kickstand, side view', 'green', 130)
wprop('st_cart', 'a small sturdy wooden hand cart with two wheels and a pull handle, loaded with a few vegetable crates, side view', 'magenta', 120)
wprop('st_tent', 'a cozy small orange camping tent with its door flap open, a glowing lantern, a rolled sleeping bag and a tiny folding stool beside it', 'green', 190)
wprop('st_party', 'a cheerful outdoor birthday party table with a big cake with candles, juice jugs, plates of bread and fruit, colourful balloons tied to the corners and a paper garland, no writing, no people', 'green', 230)
wprop('don_books', 'an outdoor community book cart: a wooden cart with a little roof and shelves full of colourful picture books, a small step stool beside it, a blank brass plaque on the front, no writing', 'green', 200)
wprop('don_play', 'a brand new playground spring rider shaped like a smiling yellow duck next to a small colourful climbing dome, on a soft safety mat, a blank brass plaque on a short post, no writing', 'magenta', 190)
wprop('don_kennel', 'a cozy wooden animal shelter kennel with a red roof, a happy puppy and a kitten sitting in front, food and water bowls, a blanket, a blank brass plaque on a short post, no writing', 'green', 190)
wprop('don_tree', 'a healthy young tree freshly planted with two wooden support stakes and a ring of small stones around its base, a blank small wooden plaque on a short post beside it, no writing', 'magenta', 240)
wprop('proj_stage', 'a small wooden village festival stage with a striped fabric canopy, bunting flags, two lantern poles and three steps at the front, empty stage, no writing, no people', 'green', 260)
wprop('proj_bookcase', 'a little free library: a wooden outdoor bookcase shaped like a tiny house on a post with a glass door, full of colourful books, with a small bench beside it, no writing', 'green', 220)
wprop('prop_bench', 'a wooden park bench', 'green', 80)
wprop('prop_lamp', 'an old-fashioned village street lamp with a round glass lantern on a dark iron post', 'green', 190)
wprop('prop_scarecrow', 'a friendly smiling scarecrow with a straw hat and a patched shirt on a wooden pole', 'green', 170)
wprop('prop_trough', 'a wooden animal feeding trough filled with golden grain', 'green', 70)
wprop('prop_wisetree', 'a huge old wise tree with a wide round leafy crown, a round owl hole with a tiny door in the trunk and a little wooden bench at its foot', 'magenta', 340)
wprop('prop_gate', 'a rustic wooden farm entrance arch made of two log posts and a top beam with a hanging blank board and two flower pots, no writing', 'green', 240)
wprop('prop_haycart', 'a small wooden hand cart loaded with hay and a pumpkin', 'green', 120)
wprop('prop_stallcrate', 'three stacked wooden crates full of colorful vegetables', 'green', 100)
wprop('tool_hoe', 'a simple farm hoe with a wooden handle and an iron blade, lying diagonally', 'green', 70)
wprop('tool_can', 'a sky-blue metal watering can with a long spout', 'magenta', 64)
wprop('tool_basket', 'a round woven straw harvest basket with a handle', 'green', 60)
wprop('crop_sprout', 'a tiny green two-leaf seedling sprouting from a small mound of dark soil', 'magenta', 50)
wprop('crop_mid', 'a young leafy green vegetable plant about half grown in a small mound of dark soil', 'magenta', 70)
wprop('crop_carrot', 'a ripe carrot plant in a mound of soil: bushy green feathery leaves with the bright orange top of the carrot showing above the soil', 'magenta', 80)
wprop('crop_potato', 'a ripe potato plant in a mound of soil: leafy green bush with two golden potatoes peeking out of the soil', 'green', 80)
wprop('crop_tomato', 'a ripe tomato plant tied to a small wooden stake, with several shiny red tomatoes', 'magenta', 100)
wprop('crop_berry', 'a ripe strawberry plant: low green leaves with several big red strawberries and one white flower', 'magenta', 76)
wprop('crop_apple', 'a small young apple tree full of shiny red apples', 'magenta', 130)
wprop('crop_wheat', 'a ripe bunch of tall golden wheat stalks growing from the soil', 'green', 100)


# ── 2단계: 직업 체험 · 마을기업 · 새 곳(숲·강가·언덕·바닷가) · 모으기 · 집 ──
wprop('bld_post', 'a small cute village post office cottage with a red roof, a big red letter box by the door and a wooden sign shaped like an envelope, no writing', 'green', 300)
wprop('bld_fire', 'a small cute village fire station with a red garage door, a brass bell on top and a coiled hose on the wall, no writing', 'green', 310)
wprop('bld_clinic', 'a small friendly village clinic cottage with white walls, a mint green roof and a round sign with a simple green heart and leaf, no writing, no cross symbol', 'magenta', 300)
wprop('bld_museum', 'a small village museum with cream stone walls, four little columns, a triangular roof and a round window, a dinosaur bone decoration above the door, no writing', 'green', 330)
wprop('bld_juice', 'a small cheerful apple juice workshop building with a red tiled roof and a stone chimney, a wooden fruit press beside the door, a big wooden apple shaped sign with no writing, crates of red apples and glass bottles of juice by the door. Building and objects only: absolutely no people, no children, no characters, no animals', 'green', 310)
wprop('bld_windmill', 'a tall cute countryside windmill with white stone walls, a red cap roof and four big wooden sails, a small door and sacks of flour beside it', 'green', 420)
wprop('bld_depot', 'a small wooden delivery depot shed with a horse cart loaded with crates parked in front, a wooden sign shaped like a wheel, no writing', 'green', 290)
wprop('bld_power', 'a small eco power station: a wooden hut with three blue solar panels on the roof and a small white wind turbine beside it, flowers around', 'green', 330)
wprop('bld_school', 'a small cute village schoolhouse with a red roof, a little bell tower and a round clock without numbers, no writing', 'green', 320)
wprop('prop_firepit', 'a small practice bonfire: a ring of gray stones with a few logs and friendly orange cartoon flames', 'green', 110)
wprop('prop_light_red', 'a pedestrian traffic light on a black pole showing a glowing RED standing person light on top and a dark lower light', 'magenta', 190)
wprop('prop_light_green', 'a pedestrian traffic light on a black pole showing a dark upper light and a glowing GREEN walking person light below', 'magenta', 190)
wprop('prop_letterbag', 'a brown leather postman shoulder bag full of white envelopes', 'green', 70)
wprop('prop_books', 'a neat stack of five colorful picture books', 'green', 64)
wprop('prop_wallet', 'a small lost red coin purse with a gold clasp lying on the ground', 'green', 44)
wprop('prop_trash', 'a crumpled paper bag and an empty juice box lying on the ground as litter', 'green', 44)
wprop('prop_bin', 'a cute green recycling bin with a round lid and a simple leaf mark, no writing', 'magenta', 90)
wprop('prop_groceries', 'a woven shopping basket full of vegetables, bread and a milk bottle', 'green', 70)
wprop('prop_blocks', 'a small tower of colorful wooden toy blocks, slightly toppled with a few blocks on the ground', 'green', 80)
wprop('prop_festival', 'a festive wooden arch decorated with colorful triangle bunting flags, paper lanterns and balloons', 'green', 280)
wprop('prop_snowman', 'a cute round snowman with a carrot nose, a red scarf and a little bucket hat', 'green', 130)
wprop('prop_dock', 'a small wooden fishing pier seen from slightly above with a fishing rod leaning on a post and a tin bucket', 'green', 150)
wprop('prop_boat', 'a small cute wooden rowing boat with two oars resting on the sand', 'green', 110)
wprop('prop_parasol', 'a red and white striped beach parasol with a yellow sand bucket and spade', 'green', 190)
wprop('prop_podium', 'a small wooden village meeting podium with a brass hand bell on it', 'green', 110)
wprop('prop_easel', 'a wooden painting easel with a blank white canvas and a palette with colorful paint', 'green', 150)
wprop('tool_rod', 'a simple wooden fishing rod with a red and white float', 'green', 90)
wprop('tool_net', 'a butterfly catching net with a wooden handle and a white mesh', 'green', 90)
for _id, _d in [('bug_ladybug', 'a cute red ladybug with black spots'), ('bug_butterfly', 'a cute yellow butterfly with open wings'), ('bug_dragonfly', 'a cute blue dragonfly'),
                ('bug_beetle', 'a cute shiny brown stag beetle'), ('bug_grasshopper', 'a cute green grasshopper'), ('bug_cicada', 'a cute cicada on a twig'),
                ('flo_dandelion', 'a yellow dandelion flower with leaves'), ('flo_cosmos', 'a pink cosmos flower with a stem'), ('flo_azalea', 'a branch of magenta azalea blossoms'),
                ('flo_sunflower', 'a small sunflower with a stem and two leaves'), ('flo_clover', 'a four leaf clover'), ('flo_violet', 'a small purple violet flower with leaves'),
                ('fish_carp', 'a cute chubby orange carp fish'), ('fish_minnow', 'a cute small silver minnow fish'), ('fish_catfish', 'a cute gray catfish with whiskers'),
                ('fish_trout', 'a cute rainbow trout fish'), ('fish_crab', 'a cute small red river crab'), ('fish_frog', 'a cute green frog'),
                ('sea_shell', 'a pink spiral sea shell'), ('sea_starfish', 'a cute orange starfish'), ('sea_clam', 'a white fan shaped clam shell'), ('sea_conch', 'a cream colored conch shell'),
                ('flour', 'a cloth sack of white flour tied with string, a wheat ear printed as a simple picture'), ('fossil', 'a cute small dinosaur bone fossil in a brown rock'),
                ('meteor', 'a small glowing space rock with tiny stars around it'), ('pearl', 'an open oyster shell with a shiny white pearl')]:
    item(_id, _d, 'magenta' if _id in ('bug_grasshopper', 'flo_clover', 'fish_frog', 'bug_dragonfly') else 'green')
ROOM = (f'{STYLE} Front-view cutaway of an EMPTY cozy room for a decorating game, flat straight-on view, no perspective corners, no characters, no letters or numbers. ')
add('bg_living', 'cut', ROOM + 'A family living room: a flat warm peach back wall on the upper two thirds with a simple wooden wainscot, a honey wooden plank floor on the lower third, soft daylight. No furniture, no objects.', aspect='16:9', size='2K')
add('bg_art', 'cut', ROOM + 'A bright art studio: a flat white back wall on the upper two thirds with a few faint cheerful paint splashes, a pale wooden floor on the lower third with a few paint drops, soft daylight. No furniture, no objects.', aspect='16:9', size='2K')
add('bg_petroom', 'cut', ROOM + 'A playful pet room: a flat soft mint green back wall on the upper two thirds with a pattern of tiny paw prints, a soft cream carpet floor on the lower third, soft daylight. No furniture, no objects.', aspect='16:9', size='2K')
add('bg_yard', 'cut', f'{STYLE} Front view of an EMPTY small home garden for a decorating game: a wooden picket fence and blue sky with soft clouds on the upper half, a neat green lawn on the lower half, soft daylight. Flat straight-on view. No plants, no objects, no characters, no letters or numbers.', aspect='16:9', size='2K')

# ── 3차: 방마다 놓는 가구(거실·정원·미술방·단짝 방), 계절·잔치 소품 ──
for _id, _d, _k, _h in [
    ('l_clock', 'a wooden cuckoo wall clock with a little bird door, clock face with simple marks and no numbers', 'green', 110),
    ('l_sofa', 'a cozy two-seat sofa in soft sage color with two cream cushions', 'magenta', 150),
    ('l_sofa_cloud', 'a dreamy fluffy white sofa shaped like a cloud with pastel star cushions', 'green', 150),
    ('l_light', 'a tall wooden floor lamp with a cream fabric shade', 'green', 170),
    ('l_light_star', 'a tall floor lamp whose shade is a glowing yellow star, thin brass stand', 'green', 170),
    ('l_table', 'a low round wooden tea table with a teapot and two cups on it', 'green', 110),
    ('l_shelf', 'a wooden display cabinet with glass doors, plates and a small vase inside', 'green', 170),
    ('l_shelf_toy', 'a colorful display shelf filled with toys: a teddy bear, building blocks, a toy train and a ball', 'green', 170),
    ('l_rug', 'a soft oval brown and cream woven rug, seen from the front lying flat', 'green', 70),
    ('l_rug_flower', 'a round soft pink rug with a big simple flower pattern, seen from the front lying flat', 'green', 70),
    ('y_tree', 'a small round apple tree with red apples and a brown trunk', 'magenta', 190),
    ('y_tree_cherry', 'a small cherry blossom tree full of pink blossoms with a brown trunk', 'green', 190),
    ('y_bird', 'a little wooden birdhouse on a tall post with a small blue bird sitting on the roof', 'green', 150),
    ('y_bench', 'a wooden garden bench with two small cushions', 'green', 120),
    ('y_swing', 'a wooden garden swing set with a single red seat hanging from ropes', 'green', 170),
    ('y_sandbox', 'a square wooden sandbox filled with sand, a small red bucket and a yellow spade', 'green', 110),
    ('y_pond', 'a small round garden pond with blue water, two lily pads with pink flowers and gray stones around the edge, seen from the front lying flat', 'magenta', 90),
    ('y_stones', 'a short curved path of five flat round gray stepping stones, seen from the front lying flat', 'green', 70),
    ('y_gate', 'a wooden garden arch covered with climbing red roses', 'magenta', 190),
    ('a_frame', 'an empty simple wooden picture frame with a plain cream canvas inside', 'green', 110),
    ('a_frame_gold', 'an empty ornate golden picture frame with a plain cream canvas inside', 'green', 110),
    ('a_shelf', 'a low wooden shelf holding jars of paint in many colors, brushes in a cup and rolled paper', 'green', 140),
    ('a_table', 'a child sized wooden craft table with scissors, crayons, colored paper and glue on it', 'green', 120),
    ('a_light', 'a tall studio spotlight lamp on a tripod with a warm glowing round head', 'green', 170),
    ('a_rug', 'a round canvas floor mat covered with cheerful rainbow paint splashes, seen from the front lying flat', 'green', 70),
    ('p_house', 'a cute small wooden pet house with a red roof and a round door, a paw print carved above the door', 'green', 170),
    ('p_bed', 'a round soft pet cushion bed in warm orange with a raised cream rim', 'green', 90),
    ('p_bed_cloud', 'a fluffy white cloud shaped pet bed with a small blue blanket', 'green', 90),
    ('p_bowl', 'a small blue pet food bowl with a paw print on it, filled with round kibble', 'green', 60),
    ('p_toy', 'a wicker basket full of pet toys: colorful balls, a rope toy and a squeaky bone', 'green', 90),
    ('p_tower', 'a tall pet play tower with three carpeted platforms, a hanging ball and a small ramp', 'green', 190),
    ('p_rug', 'a round soft cream rug with brown paw prints, seen from the front lying flat', 'green', 70),
    ('p_rug_star', 'a soft yellow star shaped rug, seen from the front lying flat', 'green', 70)]:
    furn(_id, _d, _k, _h)
wprop('prop_cherry', 'a cherry blossom tree in full pink bloom with a brown trunk and a few petals falling', 'green', 330)
wprop('prop_sunflowers', 'a cheerful clump of five tall sunflowers with big yellow heads', 'magenta', 220)
wprop('prop_fest_spring', 'a spring flower festival decoration: a wooden arch covered in pink, yellow and white flowers with paper ribbons and two big flower pots, no writing', 'magenta', 300)
wprop('prop_fest_summer', 'a summer water festival decoration: a round blue paddling pool with a striped beach parasol, a rubber duck, a beach ball and a water sprinkler, no writing', 'green', 280)
wprop('prop_fest_fall', 'an autumn harvest festival decoration: a wooden cart heaped with pumpkins, corn, apples and sheaves of golden wheat, with paper lanterns, no writing', 'green', 290)
wprop('prop_fest_winter', 'a winter lantern festival decoration: a wooden frame hung with many glowing warm paper lanterns in red, yellow and orange, a little snow on top, no writing', 'green', 300)


BY_ID = {p['id']: p for p in P}


# ── 놀이터: 놀이 기구 · 놀러 오는 친구들(사진과 상관없는, 그림으로만 있는 아이들) · 지킴이 선생님 ──
for _id, _d, _k, _h in [
    ('pg_swing', 'an EMPTY playground swing set frame seen straight from the front: a sturdy red and blue metal A-frame with two splayed legs on each side and one thick horizontal top bar. ONLY the bare frame: absolutely no seats, no chains, no ropes, nothing hanging from the bar', 'green', 340),
    ('pg_slide', 'a colorful playground slide seen exactly from the side: on the LEFT a straight blue ladder with five steps going up to a small red platform with handrails at the top, and on the RIGHT a long smooth yellow slide chute descending diagonally from the platform down to the ground', 'green', 320),
    ('pg_seesaw_base', 'a short sturdy blue metal seesaw fulcrum stand: only the low triangular center support with a round pivot on top, no plank, no seats', 'green', 90),
    ('pg_seesaw_plank', 'one long straight red wooden seesaw plank seen exactly from the side, lying perfectly horizontal, with a small yellow seat pad and a yellow T-handle near each end. Only the plank, no stand under it', 'green', 70),
    ('pg_gym', 'a dome-shaped playground jungle gym climbing frame made of red, yellow and blue metal bars joined in triangles, empty', 'green', 300),
    ('pg_bars', 'playground monkey bars seen exactly from the side: two tall blue ladder posts, one on the left and one on the right, joined at the top by a long horizontal yellow overhead ladder with round rungs, empty', 'green', 270),
    ('pg_spinner', 'a round playground merry-go-round roundabout: a low round platform with red, yellow and blue sectors and a short center post, seen from the front and slightly above, empty, no handle bars', 'green', 120),
    ('pg_horse', 'a playground spring rider shaped like a cute orange pony with a saddle and two handles, mounted on one big metal coil spring, seen exactly from the side', 'green', 140),
    ('pg_fountain', 'a child-height outdoor drinking water fountain made of pale stone with a steel spout and a small arc of clear water', 'green', 120),
    ('pg_tap', 'an outdoor hand-washing station for children: a low blue tiled sink with two steel faucets and a bar of soap on a dish', 'green', 120),
    ('pg_sign', 'a big playground safety notice board on two wooden posts with a small roof; the cream board shows three simple friendly pictograms: a child sitting on a swing, a child sliding down a slide feet first, and three children waiting in a line. No writing at all', 'green', 200),
    ('pg_gate', 'a cheerful playground entrance arch made of painted wood: two posts and a rainbow-colored curved arch on top with a few balloons tied to it, a low open picket gate, no writing', 'green', 280),
    ('pg_castle_1', 'a small smooth mound of pale sand with a red toy bucket and a yellow toy shovel beside it', 'green', 70),
    ('pg_castle_2', 'a half-built sand castle: two round sand towers made with a bucket and a low sand wall, a yellow toy shovel stuck in the sand', 'green', 95),
    ('pg_castle_3', 'a finished cute sand castle with three towers, a little gate, tiny paper flags on top and seashell decorations', 'green', 125),
    ('pg_toys', 'a set of sand toys lying together: a red bucket, a yellow shovel, a blue rake and a star-shaped sand mold', 'green', 64),
    ('pg_bin', 'a cute wooden toy storage box with an open lid for tidying up sand toys', 'green', 84),
]:
    wprop(_id, _d, _k, _h)
add('bg_playground', 'cut', SCENE + 'A sunny neighborhood playground for small children: a swing set, a slide, a seesaw, a dome jungle gym, a sandbox and a merry-go-round on soft colorful safety mats, a low wooden fence, round trees and a bench around it.', aspect='16:9', size='2K')


def kid(id, desc, key='green', h=140):
    add(f'kid_{id}', 'sprite', f'{STYLE} Friendly child character sprite for a cozy kids village game, an invented cartoon child (not a real person): {desc}. '
        f'Standing straight, front view, big happy smile, both arms relaxed at the sides. {E.sprite(key)}', key=key, h=h)
    add(f'kid_{id}_ouch', 'sprite', f'{STYLE} The same child as in the reference picture, same hair and same clothes: now sitting on the ground holding one knee with both hands, '
        f'a small pout and one tiny tear, a little scrape on the knee (no blood). Gentle and not scary. {E.sprite(key)}', refs=[f'kid_{id}'], key=key, h=round(h * 0.72))


kid('haneul', 'a 6-year-old Korean boy with short black hair, wearing a sky-blue t-shirt, navy shorts and white sneakers')
kid('boram', 'a 6-year-old Korean girl with two short pigtails tied with red bands, wearing a yellow t-shirt, denim overalls and red sneakers')
kid('dodam', 'a chubby 5-year-old Korean boy with a round bowl haircut, wearing an orange striped t-shirt, brown shorts and blue sneakers')
kid('saebom', 'a 5-year-old Korean girl with a short bob haircut and a small pink hair clip, wearing a pink t-shirt, white leggings shorts and purple sneakers')
kid('narae', 'a 7-year-old Korean girl with a high ponytail, wearing a purple hoodie, grey leggings and yellow sneakers', 'green')
kid('hangyeol', 'a 7-year-old Korean boy with slightly curly brown hair and round glasses, wearing a red t-shirt with a white star shape, beige pants and black sneakers')
npc('guard', 'a kind young Korean woman who is a playground safety teacher: a bright yellow safety vest over a white long-sleeve shirt, navy pants, a blue cap, a silver whistle on a lanyard around her neck')
npc('stranger', 'an ordinary unfamiliar adult man in a plain grey jacket, dark pants and a navy cap, calm neutral polite face, hands behind his back, not scary', h=176)



# ── 놀러 가기(places.js): 운동센터 · 게임월드 건물과 안의 기구, 코치님 · 삐삐, 놀이터의 친구 놀이 자리 ──
wprop('bld_gym', 'a cheerful village sports center building: a wide gym hall with a rounded sky-blue roof, big orange double doors, a basketball and a white bowling pin shape as decorations above the entrance, colorful triangle flag bunting along the roof, no writing', 'green', 320)
wprop('bld_arcade', 'a fun kids game arcade building: a purple rounded facade with a big yellow star-shaped sign (no letters), rows of colorful round light bulbs along the roof edge, a teddy bear and a joystick shape as decorations, glass double doors, no writing', 'green', 320)
npc('coach', 'a big friendly brown bear sports coach wearing a red tracksuit jacket with white stripes, a white headband and a silver whistle on a cord around the neck, one paw holding an orange basketball', h=190)
npc('pipi', 'a cute small round white and pink robot with a rounded screen face showing two happy blue eyes, one short antenna with a yellow ball on top, stubby arms, hovering a little above the ground on a tiny round jet base, no letters on it', h=150)
for _id, _d, _h in [
    ('gy_bowl', 'a short wooden bowling lane with ten white bowling pins standing at the far end and a shiny purple bowling ball at the near end', 230),
    ('gy_pong', 'a blue ping pong table with a white net across the middle and two red paddles and a white ball lying on it', 150),
    ('gy_goal', 'a small white soccer goal with a white net and a black and white soccer ball on the grass in front of it', 220),
    ('gy_hoop', 'a basketball hoop stand: a white backboard with a red rim and a white net on a grey pole standing on a round black base', 260),
    ('gy_track', 'a short straight piece of orange running track with white lane lines, a white start line and a small blue starting block, lying flat on the ground', 100),
    ('gy_rope', 'a thick coiled straw tug-of-war rope with a red ribbon tied around the middle, lying on the ground', 90),
    ('gy_board', 'a wooden record board standing on two legs, covered with colorful blank round and star sticker shapes and a little gold medal hanging from one corner, no writing', 190),
    ('ar_claw', 'a claw machine arcade cabinet: a tall glass box full of colorful plush toys, a pink and purple frame with light bulbs, a silver claw inside at the top, a joystick panel in front, no writing', 280),
    ('ar_brick', 'a classic arcade cabinet painted navy and orange with a screen showing colorful bricks and a yellow ball, a joystick and two round buttons, no writing', 240),
    ('ar_dance', 'a kids dance machine: a flat square stage with four big colored circle pads (pink, yellow, green, blue) and a tall screen behind it with glowing rainbow lights, no writing', 270),
    ('ar_cab', 'a small cute arcade cabinet painted teal and yellow with a blank softly glowing screen, a red joystick and one big red button, no writing', 200),
    ('ar_ticket', 'a small wooden ticket booth counter with a stack of pink paper tickets and an open sticker album on top, no writing', 190),
    ('pgg_swing_spot', 'a low round wooden sign post on a soft blue rubber mat, the board painted with a simple picture of a swing seat on two ropes and a small blue flag on top, no letters', 150),
    ('pgg_tag_post', 'a sturdy wooden tag-game home post: a round pole with red and white stripes, a red triangle flag at the top and a soft green mat at the bottom', 190),
    ('pgg_jump_board', 'a long jump pit: a white wooden take-off board and a low rectangular sand box with a yellow measuring ribbon along one side, lying flat on the ground', 120),
    ('pgg_marble_ring', 'a circle drawn in pale sand with seven colorful shiny glass marbles inside it, lying flat on the ground', 90),
]:
    wprop(_id, _d + ', no writing', 'green', _h)

# ── 놀러 가기 2차: 운동센터 사물함 · 정수기, 게임월드 옆 관람차(받침과 바퀴를 따로 그려 바퀴만 돈다) ──
for _id, _d, _h in [
    ('gy_locker', 'a row of three tall gym lockers painted sky-blue with white doors, one door half open showing a folded white and blue sports shirt inside, a small wooden bench in front', 200),
    ('gy_water', 'a kids water cooler: a tall white and blue dispenser with a big clear water jug on top, a blue tap and a stack of small paper cups beside it', 170),
    ('ar_wheel_base', 'the stand of a small cheerful ferris wheel WITHOUT the wheel: two red steel A-frame legs meeting at a round yellow hub at the top, a low wooden boarding platform between the legs; the wheel ring and cabins are NOT drawn at all, only the empty frame, hub and platform', 420),
    ('ar_wheel_ring', 'a ferris wheel seen exactly from the front, perfectly centered, with NO stand, legs or ground: a round red steel ring with yellow spokes and eight small pastel gondola cabins (pink, mint, yellow, sky-blue) hanging evenly around the rim, a yellow hub in the middle; the whole wheel is one complete circle', 330),
]:
    wprop(_id, _d + ', no writing', 'green', _h)


def raw_path(i):
    return os.path.join(RAW, i + '.png')


E.raw_path = raw_path  # ep1_art.generate 가 참조 그림을 여기서 찾게 한다


def out_path(it):
    return os.path.join(OUT, it['id'] + '.webp')


def keep_inner(cut, src):
    """분홍 배경 번짐 걷기가 빨강·보라 속살까지 어둡게 만든다 → 테두리에서 3px 안쪽은 원래 색으로 되돌린다.
    cut_key 가 가장자리를 잘라 내므로, 손대지 않는 초록 채널로 잘린 자리를 찾아 맞춘다."""
    import numpy as np
    from scipy import ndimage
    a = np.asarray(cut).copy(); o = np.asarray(src)
    h, w = a.shape[:2]; H, W = o.shape[:2]
    ys, xs = np.nonzero(a[..., 3] == 255)
    if not len(ys):
        return cut
    pick = np.random.default_rng(1).choice(len(ys), min(400, len(ys)), replace=False)
    ys, xs = ys[pick], xs[pick]
    best = None
    for dy in range(H - h + 1):
        rows = o[ys + dy, :, 1].astype(np.int16)             # (n, W)
        idx = xs[:, None] + np.arange(W - w + 1)[None, :]    # (n, offsets)
        err = np.abs(np.take_along_axis(rows, idx, 1) - a[ys, xs, 1].astype(np.int16)[:, None]).sum(0)
        k = int(err.argmin())
        if best is None or err[k] < best[0]:
            best = (int(err[k]), dy, k)
    if best[0] > len(ys) * 2:
        return cut
    _, dy, dx = best
    inner = ndimage.binary_erosion(a[..., 3] > 250, iterations=3)
    a[..., :3] = np.where(inner[..., None], o[dy:dy + h, dx:dx + w], a[..., :3])
    return Image.fromarray(a, 'RGBA')


def process(it):
    img = Image.open(raw_path(it['id']))
    os.makedirs(OUT, exist_ok=True)
    if it['kind'] == 'sprite':
        src = img.convert('RGB')
        img = E.cut_key(img, it['key'])
        if it['key'] == 'magenta':
            img = keep_inner(img, src)
        h = it['h'] or 128
        s = h * 2 / img.height
        img = img.resize((max(1, round(img.width * s)), h * 2), Image.LANCZOS)
        img.save(out_path(it), 'WEBP', quality=88, method=6)
    else:
        img = img.convert('RGB')
        w = 1280
        if img.width > w:
            img = img.resize((w, round(img.height * w / img.width)), Image.LANCZOS)
        img.save(out_path(it), 'WEBP', quality=80, method=6)


def write_index():
    idx = {}
    for it in P:
        if os.path.exists(out_path(it)):
            w, h = Image.open(out_path(it)).size
            idx[it['id']] = [w, h]
    with open(os.path.join(OUT, 'index.js'), 'w', encoding='utf-8') as f:
        f.write('/* village_art.py 가 만든 마을 그림 목록 [너비, 높이]. 손대지 마세요. */\nwindow.VILLAGE_ART = ' + json.dumps(idx, ensure_ascii=False, separators=(',', ':')) + ';\n')
    return len(idx)


# ── 우리 집(걸어 다니는 집 안): 붙박이 살림 · 새 가구 · 집 밖 꾸밈 ──
for _id, _d, _k, _h in [
    ('home_stove', 'a low kitchen counter with a two-burner stove on top, one small steel kettle sitting on a burner, and a cute oven door below, cream and warm wood colors', 'green', 170),
    ('home_sink', 'a kitchen sink counter with a steel faucet, a dish rack with two plates, and wooden cabinet doors below, cream and warm wood colors', 'green', 170),
    ('home_fridge', 'a cute pale yellow refrigerator with two doors and a few round colorful magnets', 'green', 220),
    ('home_table', 'a wooden dining table with a red checkered tablecloth and two small wooden chairs, the table top is empty', 'green', 150),
    ('home_bath', 'a white bathtub full of soap bubbles with a steel faucet and a yellow rubber duck', 'green', 140),
    ('home_basin', 'a child-height bathroom washbasin with a round mirror above it, a cup with two toothbrushes and a bar of soap', 'green', 210),
    ('home_toilet', 'a cute white ceramic toilet for a child bathroom, the lid closed and painted mint green, a small round silver flush button on top of the tank, a tiny roll of toilet paper on a holder beside it, seen straight from the front', 'magenta', 150),
    ('home_toybox', 'an open wooden toy chest painted sky blue with yellow stars, the lid open, empty inside', 'green', 110),
    ('home_yo', 'a Korean floor mattress bed (yo) with a neatly spread pastel yellow quilt blanket and a small white pillow, lying on the floor, seen from the front and slightly above', 'green', 90),
    ('home_toy_bear', 'a small brown teddy bear toy sitting', 'green', 60),
    ('home_toy_car', 'a small red wooden toy car', 'green', 50),
    ('home_toy_ball', 'a small striped rubber ball toy, blue and yellow', 'green', 50),
    ('home_phone', 'a cute retro yellow rotary home telephone on a small round wooden side table', 'green', 120),
    ('home_books', 'a low wooden bookcase with two shelves of colorful picture books and a round reading cushion beside it', 'green', 140),
    ('home_plantpot', 'a leafy green houseplant in a terracotta pot', 'magenta', 120),
]:
    wprop(_id, _d, _k, _h)
for _id, _d, _k, _h in [
    ('f_bed', 'a child bed with a headboard shaped like a big green leaf and a blanket with a little red mushroom pattern', 'magenta', 170),
    ('f_chair', 'an armchair shaped like a tree stump with a soft moss-green cushion', 'magenta', 130),
    ('f_lamp', 'a floor lamp shaped like a tall red mushroom with white dots, glowing warm', 'green', 170),
    ('f_rug', 'a rug shaped like one big green leaf, seen from the front lying flat', 'magenta', 70),
    ('s_bed', 'a child bed shaped like a little wooden rowing boat with a blue and white striped blanket', 'green', 170),
    ('s_chair', 'an armchair shaped like a big open peach-colored seashell', 'green', 130),
    ('s_lamp', 'a floor lamp shaped like a red and white lighthouse with a glowing top', 'green', 170),
    ('s_rug', 'a round blue rug with a white wave pattern, seen from the front lying flat', 'green', 70),
    ('u_bed', 'a child bed shaped like a white and red toy rocket lying down with a navy starry blanket', 'green', 170),
    ('u_chair', 'a yellow crescent-moon-shaped rocking chair with a small star cushion', 'green', 130),
    ('u_lamp', 'a floor lamp whose shade is a glowing orange ringed planet', 'green', 170),
    ('u_rug', 'a star-shaped navy blue rug with small yellow stars, seen from the front lying flat', 'green', 70),
    ('h_bed', 'a low traditional Korean wooden bed with a rainbow saekdong striped silk quilt and a round bolster pillow', 'green', 150),
    ('h_table', 'a small round traditional Korean wooden tea table (soban) with a white teapot and two cups on it', 'green', 100),
    ('h_lamp', 'a traditional Korean standing lantern lamp with a red and blue silk shade (cheongsachorong) on a wooden stand, glowing warm', 'green', 170),
    ('h_chest', 'a traditional Korean wooden chest (bandaji) with brass butterfly-shaped fittings and a folded quilt on top', 'green', 130),
    ('h_rug', 'a square traditional Korean silk floor cushion mat in red with a gold border, seen from the front lying flat', 'green', 60),
    ('k_cupboard', 'a kitchen dish cupboard with glass doors showing colorful bowls and cups', 'green', 190),
    ('k_fruit', 'a wicker fruit basket full of apples, oranges and bananas on a small wooden stool', 'green', 110),
    ('b_towel', 'a wooden towel rack with two fluffy towels, one blue and one yellow', 'green', 150),
    ('b_mat', 'a fluffy white bath mat shaped like a cloud, seen from the front lying flat', 'green', 60),
    ('b_laundry', 'a wicker laundry basket with a striped cloth liner', 'green', 110),
    ('w_map', 'a wooden framed picture of a colorful simple world map with no writing', 'green', 110),
    ('w_flower', 'a white picture frame with a painting of red and yellow flowers in a blue vase', 'green', 110),
    ('w_stars', 'a framed navy poster of simple star constellations joined by thin lines, no writing', 'green', 110),
    ('w_clock', 'a wall clock shaped like a cute brown owl with a plain round clock face on its tummy, two clock hands, no numbers', 'green', 110),
    ('x_plant', 'a big monstera plant in a woven basket pot', 'magenta', 170),
    ('x_cactus', 'a cute round cactus with one pink flower in a yellow pot', 'magenta', 100),
    ('x_piano', 'a small upright toy piano painted red with black and white keys and a little stool', 'green', 140),
    ('x_fish', 'a small fish tank on a wooden stand with two orange goldfish and green water plants', 'magenta', 150),
    ('x_globe', 'a globe of the earth on a wooden stand', 'magenta', 120),
    ('x_tent', 'an indoor play teepee tent for children made of cream cloth with colorful bunting flags and a cushion inside', 'green', 190),
    ('p_tunnel', 'a pet play tunnel made of striped orange and blue fabric', 'green', 90),
    ('p_heart', 'a soft heart-shaped red pet cushion bed', 'green', 70),
]:
    furn(_id, _d, _k, _h)
add('bld_house4', 'sprite', f'{STYLE} ' + E.PROP.format(d='the same Korean hanok house as in the reference picture, drawn from the same three-quarter angle and in the same style, but grown into a cozy TWO-storey family house: two floors with white plaster walls and brown wooden beams, round lattice windows on both floors, a small wooden balcony on the upper floor, a dark grey tiled curved roof, a wooden porch deck in front, no people', s=E.sprite('green')), refs=['bld_house3'], key='green', h=420)
for _id, _d, _k, _h in [
    ('ext_chimney_brick', 'one short red brick chimney with a clay cap, just the chimney piece alone', 'green', 80),
    ('ext_chimney_stone', 'one short grey stone chimney with a little metal hat, just the chimney piece alone', 'green', 80),
    ('ext_flowerbox', 'a small wooden window flower box full of red, yellow and pink flowers, just the box alone', 'green', 50),
    ('ext_lantern', 'one small hanging paper lantern in warm orange with a tassel, glowing', 'green', 60),
    ('ext_wreath', 'a round door wreath made of green leaves, red berries and a yellow ribbon', 'magenta', 60),
    ('yard_flowerbed', 'a small garden flower bed edged with round stones, full of tulips, daisies and cosmos flowers', 'green', 90),
    ('yard_pyeongsang', 'a low wide traditional Korean wooden outdoor platform bench (pyeongsang) with a straw mat and a small tray of sliced watermelon on it', 'green', 110),
    ('yard_swing', 'a small wooden garden swing seat for two hanging from a wooden A-frame, with a striped cushion', 'green', 200),
]:
    wprop(_id, _d, _k, _h)

# ── 큰 숲: 숲 지킴이 아저씨 · 숲길에 서는 것 · 동물 · 버섯·열매·나물·잎 ──
npc('ranger', 'a kind middle-aged forest ranger man with a khaki bucket hat, a green vest with pockets over a beige shirt, brown hiking boots and binoculars around his neck', 'magenta', 180)
for _id, _d, _k, _h in [
    ('fo_gate', 'a rustic forest trail entrance gate: two thick log posts and a log crossbeam on top decorated with pine cones and green garlands, with a small blank wooden plank hanging from it, no writing', 'magenta', 300),
    ('fo_deck', 'a wooden mountain-top observation deck with a safety railing and one brass telescope on a stand', 'green', 220),
    ('fo_tent', 'an orange and cream camping dome tent with its door flap open', 'green', 200),
    ('fo_fire', 'a cozy campfire burning inside a neat ring of round stones, bright orange flames', 'green', 110),
    ('fo_fire_off', 'an unlit campfire: a neat ring of round stones with a small stack of dry logs inside, no flames', 'green', 80),
    ('fo_bucket', 'a metal bucket full of water', 'green', 60),
    ('fo_sign', 'a wooden trail signpost with two blank arrow-shaped boards pointing left and right, no writing', 'green', 150),
    ('fo_hive', 'a round wild beehive hanging from a tree branch with a few bees flying around it', 'green', 150),
    ('fo_snake', 'a small green snake coiled on a rock with its head raised, clearly a snake but drawn in a gentle not-scary cartoon way', 'magenta', 70),
    ('fo_nest', 'a bird nest made of twigs with three pale blue eggs, resting in the fork of a branch', 'green', 80),
    ('fo_sapling_1', 'a tiny tree seedling with two leaves growing from a small mound of dark soil', 'magenta', 60),
    ('fo_sapling_2', 'a young sapling tree about knee high with a thin stem and a dozen fresh green leaves, tied to a small wooden support stake', 'magenta', 120),
    ('fo_sapling_3', 'a small young tree with a slender trunk and a round crown of fresh green leaves', 'magenta', 210),
    ('fo_rings', 'a wide cut tree stump seen from the front and slightly above, the flat top clearly showing concentric growth rings', 'green', 90),
    ('fo_litter', 'a small pile of litter on the ground: one crumpled soda can, one plastic bottle and a snack wrapper, no writing', 'green', 50),
    ('fo_bin', 'a wooden park recycling bin with a round hole and a green lid, no writing', 'magenta', 110),
    ('fo_bench', 'a rustic bench made from a split log', 'green', 80),
    ('fo_logbridge', 'a bridge made of one huge fallen tree log with a flattened top and a rope handrail on wooden posts, seen exactly from the side', 'green', 130),
    ('tr_pine', 'a tall Korean red pine tree with a reddish curved trunk and layered dark green needle clouds', 'magenta', 330),
    ('tr_maple', 'a maple tree with a brown trunk and a round crown of bright red and orange maple leaves', 'green', 300),
    ('tr_ginkgo', 'a ginkgo tree with a brown trunk and a tall crown of bright yellow fan-shaped leaves', 'green', 320),
    ('tr_oak', 'a big old oak tree with a thick trunk, a wide round green crown and a few acorns', 'magenta', 320),
]:
    wprop(_id, _d, _k, _h)
for _id, _d, _k, _h in [
    ('fo_squirrel', 'a cute brown squirrel with a big fluffy tail holding an acorn', 'green', 80),
    ('fo_deer', 'a gentle young roe deer with big eyes and small antlers, standing', 'green', 170),
    ('fo_woodpecker', 'a cute woodpecker with a red cap, black and white wings, clinging to a short piece of tree trunk', 'green', 120),
    ('fo_owl', 'a round sleepy wild brown owl perched on a short branch', 'green', 110),
    ('fo_rabbit', 'a cute wild brown rabbit sitting up with long ears', 'green', 80),
]:
    add(_id, 'sprite', f'{STYLE} Adorable wild forest animal sprite for a cozy kids nature game, chubby round body, big sparkling eyes, side-front view: {_d}. {E.sprite(_k)}', key=_k, h=_h)
for _id, _d, _k in [
    ('mu_pyogo', 'one shiitake mushroom with a wide brown cracked cap and a short pale stem', 'green'),
    ('mu_songi', 'one pine mushroom (matsutake) with a thick pale stem and a light brown rounded cap', 'green'),
    ('mu_neutari', 'a cluster of grey oyster mushrooms growing in layers', 'green'),
    ('mu_fly', 'one bright red toadstool mushroom with white dots on the cap (fly agaric), pretty but poisonous-looking', 'green'),
    ('mu_white', 'one pure white tall slender mushroom with a ring on the stem and a bulb at the base (a poisonous death-cap-like mushroom)', 'green'),
    ('mu_glow', 'a cluster of yellow-orange mushrooms that glow faintly green (a poisonous moonlight mushroom)', 'magenta'),
    ('mu_odd', 'one strange purple mushroom with a wavy cap and blue spots that nobody recognizes', 'green'),
    ('nu_sanddalgi', 'a small handful of bright red wild raspberries with two green leaves', 'green'),
    ('nu_bam', 'two shiny brown chestnuts next to an open spiky green chestnut burr', 'magenta'),
    ('nu_dotori', 'three brown acorns with their little caps', 'green'),
    ('nu_jat', 'one brown pine cone with a few pine nuts beside it', 'green'),
    ('nu_odd', 'a small sprig of shiny dark purple-black unknown wild berries with pointed leaves', 'green'),
    ('na_ssuk', 'a small bunch of fresh mugwort leaves (ssuk), soft grey-green feathery leaves', 'magenta'),
    ('na_naengi', 'a shepherd\'s purse spring herb (naengi) with a flat rosette of jagged green leaves and a thin white root', 'magenta'),
    ('na_gosari', 'three young bracken fern shoots (gosari) with curled fiddlehead tops, brownish green', 'magenta'),
    ('na_dallae', 'a small bunch of wild chives (dallae) with thin green leaves and tiny white bulbs', 'magenta'),
    ('st_gajae', 'a cute small brown freshwater crayfish with two claws', 'green'),
    ('st_dasulgi', 'three small dark spiral freshwater snails (dasulgi) on a wet pebble', 'green'),
    ('lf_oak', 'one green oak leaf with wavy lobed edges', 'magenta'),
    ('lf_maple', 'one bright red maple leaf with five pointed lobes', 'green'),
    ('lf_ginkgo', 'one bright yellow fan-shaped ginkgo leaf', 'green'),
    ('lf_pine', 'a small sprig of green pine needles in pairs', 'magenta'),
    ('meal_egg', 'a white plate with one sunny-side-up fried egg', 'green'),
    ('meal_soup', 'a bowl of warm orange carrot soup with a spoon', 'green'),
    ('meal_salad', 'a bowl of fresh salad with tomato slices, carrot sticks and lettuce', 'magenta'),
    ('meal_jeon', 'a plate with three round golden potato pancakes', 'green'),
    ('meal_toast', 'a plate with a slice of golden toast drizzled with honey', 'green'),
    ('meal_shake', 'a tall glass of pink strawberry milk with a straw', 'green'),
    ('meal_bibim', 'a bowl of mixed rice with colorful wild vegetables and a fried egg on top (bibimbap)', 'green'),
    ('meal_mushsoup', 'a bowl of creamy mushroom soup with sliced mushrooms on top', 'green'),
    # 우리 집 부엌(cook.js)에서 손수 만드는 요리
    ('meal_fruitsalad', 'a glass bowl of fruit salad with apple cubes, strawberry halves and banana slices drizzled with honey', 'green'),
    ('meal_jumeok', 'a plate with three round Korean rice balls (jumeokbap) speckled with carrot bits and sesame seeds', 'green'),
    ('meal_sandwich', 'a plate with a sandwich cut in half showing lettuce, tomato, cheese and ham between two bread slices', 'green'),
    ('meal_pancake', 'a plate with a stack of three fluffy golden pancakes topped with a melting butter pat and syrup', 'green'),
    ('meal_gimbap', 'a plate with six sliced gimbap rolls showing rice, carrot, cucumber and yellow egg inside dark seaweed', 'green'),
    ('meal_bokkeum', 'a plate of golden fried rice with egg, carrot and onion bits and a spoon', 'green'),
    ('meal_tteokbokki', 'a bowl of red spicy tteokbokki: chewy rice cake sticks, fish cake slices and half a boiled egg in red sauce', 'green'),
    ('meal_doenjang', 'a bowl of Korean soybean paste soup (doenjangguk) with potato and onion pieces, steam rising', 'green'),
    ('meal_miyeok', 'a bowl of Korean seaweed soup (miyeokguk) with dark green seaweed in clear broth, steam rising', 'green'),
    ('meal_curry', 'a plate with white rice on one side and golden curry with potato and carrot chunks on the other', 'green'),
    ('meal_sujebi', 'a bowl of Korean hand-torn dough soup (sujebi) with soft white dough pieces and potato in clear broth', 'green'),
    ('meal_tteokguk', 'a bowl of Korean New Year rice cake soup (tteokguk) with white oval rice cake slices, egg strips and seaweed flakes', 'green'),
    ('meal_songpyeon', 'a plate of pale green and white half-moon shaped Korean rice cakes (songpyeon) on a pine needle', 'green'),
    ('meal_hotteok', 'a plate with two golden brown round Korean sweet pancakes (hotteok), one torn showing melted brown sugar', 'green'),
    ('meal_cookie', 'a plate with four round golden chocolate chip cookies', 'green'),
    ('meal_yubu', 'a plate with four Korean fried tofu pockets stuffed with rice and sesame (yubu chobap)', 'green'),
    ('meal_fishgrill', 'a plate with one whole grilled fish, golden brown with grill marks, and a lemon slice', 'green'),
    ('meal_fishskewer', 'a plate with two wooden skewers of grilled fish chunks and onion pieces', 'green'),
    ('meal_maeuntang', 'an earthen pot of red spicy Korean fish stew (maeuntang) with fish pieces, potato and onion, steam rising', 'green'),
    # 농장 연못 낚시(fish.js)
    ('fish_bungeo', 'a cute chubby silver-gold crucian carp fish with big round scales', 'green'),
    ('fish_mikku', 'a cute long slender yellow-brown loach fish with tiny whiskers, slightly curved', 'green'),
    ('fish_songsari', 'a tiny cute pale silver ricefish with a big eye, very small', 'green'),
    ('bampang', 'a round golden-brown chestnut bread bun with a whole chestnut on top', 'green'),
    ('sanjam', 'a small glass jar of dark red wild raspberry jam with a checkered cloth lid', 'green'),
    ('muk', 'a plate with a wobbly brown block of acorn jelly (dotori-muk) cut into squares', 'green'),
]:
    item(_id, _d, _k, 96)
# ── 단짝 돌보기(buddy.js): 돌봄 도구 · 잠자리 · 단짝의 집 · 자는 모습 ──
for _id, _d, _k, _h in [
    ('bd_cradle', 'an empty wooden baby cradle on curved rockers with a soft cream mattress inside and a small star carved on the headboard, no baby, no blanket', 'green', 150),
    ('bd_kidbed', 'an empty small low toddler bed with a rounded wooden frame, a plump white pillow and a pale yellow mattress, low side rails, no blanket, nobody in it', 'green', 150),
    ('bd_chair', 'an empty wooden baby high chair with a small tray in front and a soft mint cushion', 'magenta', 150),
    ('bd_tub', 'a small round pale blue baby bathtub full of white soap foam and bubbles, a yellow rubber duck floating in it', 'magenta', 110),
    ('bd_potty', 'a small cute child potty chair, mint green with a white lid', 'magenta', 90),
    ('bd_playmat', 'a round colorful padded play mat with a few toys on it: stacking rings, a soft ball and wooden blocks', 'green', 100),
    ('bd_table', 'a low wooden picnic table set for two with a checkered cloth, two bowls of rice, a plate of fruit and two cups', 'green', 130),
    ('bd_album', 'a thick photo album book with a red cover and a golden heart on the front, standing on a small wooden stand', 'green', 90),
    ('bd_house_a', 'a small cozy cottage for a little animal friend: a round mushroom-like red roof with white dots, cream walls, a round wooden door, one round window and a tiny chimney', 'green', 240),
    ('bd_house_b', 'a small cozy cottage for a little animal friend: a sky blue shingle roof, white walls, a round yellow door, a window box with flowers and a tiny chimney', 'magenta', 240),
    ('bd_house_c', 'a small cozy cottage for a little animal friend: a leafy green thatched roof, warm wooden walls, a round red door, one round window and a little lantern by the door', 'magenta', 240),
    ('bd_site', 'a small house being built: a wooden frame of beams on a stone foundation, a little pile of planks and a hammer beside it', 'green', 180),
]:
    wprop(_id, _d, _k, _h)
for _id, _d, _k, _h in [
    ('bd_bottle', 'a baby milk bottle full of white milk with a pale yellow cap and a soft teat', 'green', 60),
    ('bd_bowl', 'a small baby bowl of soft orange porridge with a little spoon resting in it', 'green', 60),
    ('bd_spoon', 'one small baby spoon with a scoop of soft orange porridge on it, pointing to the right', 'green', 50),
    ('bd_tray', 'a wooden tray carrying two bowls of white rice, a small plate of side dishes and two spoons', 'green', 70),
    ('bd_book', 'an open picture book with colorful pages showing a sun and a tree, no writing', 'green', 70),
    ('bd_rattle', 'a baby rattle toy, pastel yellow and pink with a round head and little stars', 'green', 60),
    ('bd_wand', 'a soap bubble wand with a round pink ring and a few shiny soap bubbles floating from it', 'green', 70),
    ('bd_blanket', 'a soft folded-open baby blanket seen from the front, pale yellow with small white stars, slightly rumpled as if covering something small', 'green', 70),
    ('bd_towel', 'a fluffy white bath towel with a little yellow duck embroidered on it, held open', 'green', 70),
    ('bd_box', 'a cardboard moving box tied with string, a little heart drawn on the side, a teddy bear ear peeking out of the top', 'green', 70),
    ('bd_futon', 'a soft Korean floor bedding set seen from the front and slightly above: a thick pastel pink quilt folded back over a white mattress with a pillow, nobody in it', 'green', 80),
    ('bd_diaper', 'a clean folded white baby diaper with tiny pastel stars', 'green', 50),
    ('bd_brush', 'a small child toothbrush, sky blue, with a dab of white toothpaste on the bristles', 'green', 50),
]:
    item(_id, _d, _k, _h)
    P[-1]['id'] = _id
for _k2 in ('byeol', 'buri', 'kkamnyang', 'pado', 'choco'):
    for _n, _h in ((1, 52), (2, 60), (3, 70), (4, 84)):
        add(f'pal_{_k2}_{_n}_sleep', 'sprite', f'{STYLE} The very same character as in the reference picture, with exactly the same colors, markings, face and proportions: '
            f'now fast asleep, lying down curled up on its side facing left, eyes gently closed, a tiny peaceful smile. Nothing else in the picture: no bed, no pillow, no blanket, no ground, no letters. {E.sprite("magenta" if _k2 == "buri" else "green")}',
            refs=[f'pet_{_k2}_{_n}'], key='magenta' if _k2 == "buri" else "green", h=_h)
BY_ID.update({p['id']: p for p in P})

# ── 일터 · 학교 · 탈것(work.js · school.js · transit.js) ──
IN = 'seen straight from the front and slightly above, one single object for the inside of a room in a cozy kids game, no people, no writing, no letters, no numbers'
for _id, _d, _k, _h in [
    ('wk_bld_police', 'a small friendly village police station: a tidy two-story cream building with a navy blue roof, a round blue lamp above the door, a little flag pole and a bench in front, no writing', 'green', 310),
    ('wk_bld_diner', 'a cozy little family restaurant building: warm wooden walls, a red and white striped awning, a big window showing tables inside, potted herbs by the door and a blank hanging sign shaped like a bowl with a spoon, no writing', 'green', 300),
    ('wk_bld_salon', 'a cute little hair salon shop: pastel pink walls, a lilac roof, a big round window, a spinning barber pole with red white and blue stripes by the door, and a blank sign shaped like scissors and a comb, no writing', 'green', 300),
    ('wk_bld_tv', 'a small village broadcasting station: a modern white and orange building with a tall red and white antenna tower and a round satellite dish on the roof, big glass doors, no writing', 'green', 340),
    ('wk_bld_vet', 'a small friendly animal hospital cottage: white walls, a sky blue roof, a round sign with a simple paw print shape, a little dog door flap and a water bowl by the entrance, no writing, no cross symbol', 'green', 300),
    ('wk_bld_lib', 'a small children library building: warm brick walls, a teal roof, tall arched windows showing bookshelves inside, wide front steps and a blank sign shaped like an open book, no writing', 'green', 320),
    ('wk_phone', 'an emergency dispatch desk: a sturdy desk with a big red telephone, a notepad with a pencil, and a small desk lamp, ' + IN, 'green', 150),
    ('wk_locker', 'an open metal locker holding a firefighter outfit: a yellow fire jacket with silver stripes on a hanger, a red helmet on the shelf and black boots at the bottom, ' + IN, 'green', 220),
    ('wk_truck', 'a cute chunky red fire engine seen exactly from the side, with a silver ladder on top, a coiled hose on its side and blue lights, no people, no writing', 'green', 230),
    ('wk_drillfire', 'a firefighter training target: a round low steel fire pan standing on short legs with a bright orange cartoon flame burning in it, safe and friendly looking, ' + IN, 'green', 150),
    ('wk_fireout', 'a firefighter training target after the fire is put out: a round low steel fire pan standing on short legs, wet and dripping, with a little puff of white steam and no flame, ' + IN, 'green', 130),
    ('wk_evacmap', 'a wall notice board on two legs showing a simple building floor plan with green arrows leading to a door and a green running-person exit pictogram, ' + IN, 'magenta', 190),
    ('wk_desk', 'a friendly reception counter desk: a curved light wooden counter with a small bell, a clipboard, a pen cup and a potted plant, ' + IN, 'magenta', 150),
    ('wk_sink', 'a hand washing sink station: a white sink with a steel faucet, a pump bottle of soap, and a paper towel holder above it, ' + IN, 'green', 190),
    ('wk_bed', 'a doctor examination bed: a padded pale blue examination couch with a pillow and a paper sheet, a small stool next to it and a stethoscope lying on it, ' + IN, 'green', 150),
    ('wk_medshelf', 'a medicine cabinet: a white glass-door cabinet with tidy rows of small medicine bottles, bandage boxes and a first aid kit, ' + IN, 'green', 220),
    ('wk_vtable', 'a veterinary examination table: a steel table with a soft mat, and a happy small brown puppy sitting on it wearing a blue collar, ' + IN, 'green', 170),
    ('wk_vscale', 'a pet weighing scale on the floor: a low wide platform scale with a round dial with a needle and blank face, ' + IN, 'green', 110),
    ('wk_cage', 'a clean veterinary recovery kennel: a white kennel box with a wire door, a soft blanket inside and a sleepy grey kitten resting in it, with a food bowl and a water bowl in front, ' + IN, 'green', 170),
    ('wk_counter_post', 'a post office counter: a wooden counter with a glass window panel, a stack of envelopes, a rubber stamp with an ink pad and a small brass bell, ' + IN, 'green', 180),
    ('wk_scale', 'a post office parcel scale: a red weighing scale with a flat tray, a round dial with a needle and a blank face, and a small brown parcel sitting on the tray, ' + IN, 'green', 130),
    ('wk_sorter', 'a mail sorting shelf: a wooden shelf with three large open pigeonhole compartments, each with a different colored blank tag (red, yellow, blue) and some letters inside, ' + IN, 'green', 210),
    ('wk_parcels', 'a tidy stack of brown cardboard parcels tied with string, one with a blank label and a red fragile-glass pictogram sticker, ' + IN, 'green', 130),
    ('wk_desk_police', 'a police help desk: a navy blue desk with a desk lamp, a telephone, a logbook and a little toy police car on it, ' + IN, 'green', 150),
    ('wk_lostbox', 'a lost and found shelf: a wooden shelf holding a small umbrella, a red mitten, a teddy bear, a water bottle and a little coin purse, each with a blank paper tag, ' + IN, 'green', 200),
    ('wk_radio', 'a police radio station: a small table with a chunky two-way radio set, a microphone on a stand and a pair of headphones, ' + IN, 'green', 150),
    ('wk_townmap', 'a big wall map on a stand showing a simple cute village from above with roads, a river and little houses, with a few colored pins, ' + IN, 'magenta', 210),
    ('wk_dtable', 'a small restaurant dining table for two with a checkered tablecloth, two wooden chairs, a little vase with a flower, napkins and a blank menu card, ' + IN, 'green', 150),
    ('wk_kitchen', 'a restaurant kitchen prep counter: a steel counter with a wooden cutting board, chopped colorful vegetables in bowls, a knife block and hanging ladles, ' + IN, 'green', 190),
    ('wk_stove', 'a restaurant kitchen stove: a steel gas range with a steaming pot and a frying pan on it and an extractor hood above, ' + IN, 'green', 220),
    ('wk_till', 'a shop checkout counter: a small wooden counter with a cute cash register with a blank display, a receipt, and a little dish of candies, ' + IN, 'green', 150),
    ('wk_schair', 'a hair salon station: a comfy pink hairdresser chair in front of a big round mirror with light bulbs around it, a small shelf with a brush and a spray bottle, ' + IN, 'green', 230),
    ('wk_wash', 'a hair salon shampoo station: a reclining chair attached to a white shampoo basin with a hand shower, shampoo bottles and folded towels, ' + IN, 'green', 170),
    ('wk_stools', 'a hairdresser tool trolley: a small wheeled cart holding scissors, combs, hair clips, a hair dryer and a glass jar of blue disinfectant with combs in it, ' + IN, 'green', 150),
    ('wk_newsdesk', 'a TV news anchor desk: a curved blue and white desk with a microphone, a sheet of paper, and a big screen behind it showing a simple sun and cloud weather picture, ' + IN, 'green', 220),
    ('wk_camera', 'a big television studio camera on a wheeled tripod with a red light on top, seen from the side, ' + IN, 'green', 200),
    ('wk_wmap', 'a weather forecast board on a stand: a simple map shape with weather icons on it: a sun, a cloud, a rain cloud and a snowflake, and a pointer stick leaning on it, ' + IN, 'magenta', 220),
    ('wk_script', 'a writer desk with a stack of paper sheets, a clipboard, a red pencil, a stopwatch and a cup of tea, ' + IN, 'green', 140),
    ('wk_shelf_books', 'a tall library bookshelf full of colorful children books neatly arranged, with three blank colored category tags on the shelves, ' + IN, 'green', 240),
    ('wk_libdesk', 'a library lending desk: a wooden desk with a stack of books, a date stamp with an ink pad, a card box and a small quiet-please lamp, ' + IN, 'green', 150),
    ('wk_readtable', 'a low round library reading table with four small colorful chairs and two open picture books on it, ' + IN, 'green', 130),
    ('wk_dog', 'a cute fluffy white puppy sitting and looking up with big eyes, wearing a red collar with a round blank tag', 'green', 90),
    ('wk_car_a', 'a cute small rounded yellow car seen exactly from the side, driving, tinted windows so no people are visible, no writing', 'green', 120),
    ('wk_car_b', 'a cute small rounded sky blue delivery van seen exactly from the side, driving, tinted windows so no people are visible, no writing', 'green', 130),
    ('wk_bus', 'a cute chunky green village bus seen exactly from the side, with a row of big windows and one open door near the front, tinted windows so no people are visible, no writing', 'magenta', 190),
    ('wk_busstop', 'a village bus stop: a small glass shelter with a red roof, a bench inside and a round blank bus stop sign on a pole with a simple bus pictogram, no writing', 'green', 230),
    ('sc_board', 'a wide green classroom chalkboard on the wall with a wooden frame, a chalk tray with colored chalk and an eraser, and simple chalk doodles of a sun, a flower and shapes on it, ' + IN, 'magenta', 220),
    ('sc_desk', 'one small wooden school desk with an attached chair, an open notebook and a pencil case on top, ' + IN, 'green', 110),
    ('sc_tdesk', 'a teacher desk with an apple, a stack of notebooks, a globe and a cup of pencils, ' + IN, 'green', 140),
    ('sc_lunch', 'a school lunch serving counter: a steel counter with four steaming food trays of rice, soup, vegetables and fruit, a stack of lunch trays and a ladle, ' + IN, 'green', 170),
    ('sc_ltable', 'a long school cafeteria table with a bench on each side and two lunch trays with food on it, ' + IN, 'green', 130),
    ('sc_broom', 'an open classroom cleaning cupboard with a broom, a dustpan, a mop, a blue bucket and folded cleaning cloths, ' + IN, 'green', 210),
    ('sc_timetable', 'a classroom notice board on the wall with a blank weekly timetable grid made of colored squares with small subject pictograms (a book, shapes, a ball, a paint palette, a music note), ' + IN, 'green', 170),
    ('sc_ballot', 'a classroom voting station: a small table with a wooden ballot box with a slot, a few folded paper slips and a pencil, with a little privacy screen, ' + IN, 'green', 150),
    ('sc_cubby', 'a row of school cubby lockers with colorful backpacks and indoor shoes in the compartments, ' + IN, 'green', 180),
    ('sc_bag', 'a cute red school backpack with a yellow star keychain, a notebook sticking out of it, ' + IN, 'green', 90),
    ('tr_train', 'a cute chunky storybook passenger train seen exactly from the side: a rounded blue and cream locomotive pulling one passenger car, big windows tinted so no people are visible, on a short piece of track, no writing', 'green', 210),
    ('tr_ticket', 'a train station ticket office: a small wooden booth with a round window, a brass grille, a roll of blank tickets and a little clock with no numbers on top, ' + IN, 'green', 220),
    ('tr_board', 'a train station departure board on a stand with blank flip panels in rows and a small analog clock with no numbers, ' + IN, 'green', 200),
    ('tr_gate', 'a train station ticket gate: two low silver turnstile posts with green arrow lights and a small swinging barrier, ' + IN, 'magenta', 120),
    ('tr_bld_fish', 'a seaside fish market hall: an open-front building with a blue and white striped canopy, crates of ice with fish, baskets of clams and seaweed, hanging buoys and nets, no writing', 'green', 300),
    ('tr_lighthouse', 'a tall cute red and white striped lighthouse on a small rocky base with a little door, a balcony rail and a glowing lamp room on top, no writing', 'green', 420),
    ('tr_house_a', 'a small seaside cottage with white walls, a blue roof, round porthole window, fishing nets and a lifebuoy hanging on the wall, no writing', 'green', 270),
    ('tr_house_b', 'a small seaside shop house with pale yellow walls, an orange tiled roof, wooden shutters and drying fish hanging on a line by the door, no writing', 'green', 270),
    ('tr_bld_sta2', 'a small seaside train station house: white wooden walls, a teal roof, a clock with no numbers, a platform canopy and seagull weather vane, no writing', 'green', 320),
    ('tr_pier', 'a short wooden pier dock seen from the front and slightly above, with rope posts, a lifebuoy on a stand and a small gangway, no boat, no writing', 'green', 170),
    ('tr_ferry', 'a cute chunky white and blue passenger ferry boat seen exactly from the side, with a cabin, a round funnel, lifebuoys along the rail and a little flag, tinted windows so no people are visible, no writing', 'green', 230),
    ('tr_vest', 'one bright orange child life jacket with buckles and a whistle, ' + IN, 'green', 100),
    ('tr_rack', 'a bicycle parking rack with one small red child bicycle and a yellow helmet hanging on the handlebar, ' + IN, 'green', 130),
    ('tr_crate', 'a wooden market crate filled with ice, shiny fish, seaweed and clams, ' + IN, 'green', 110),
]:
    wprop(_id, _d, _k, _h)
npc('wk_fire', 'a kind strong Korean man who is a fire chief: a navy firefighter uniform with yellow reflective stripes, a red helmet under one arm', h=176)
npc('wk_doc', 'a kind Korean woman doctor: a white coat over a mint blouse, a stethoscope around her neck, hair in a low bun', h=174)
npc('wk_vet', 'a cheerful young Korean man veterinarian: light blue scrubs with small paw print shapes, a stethoscope, holding nothing', h=174)
npc('wk_post', 'a friendly older Korean woman postmaster: a navy uniform vest with a red scarf, a cap with a simple envelope badge, glasses', h=170)
npc('wk_police', 'a friendly Korean woman police officer: a light blue uniform shirt, navy pants, a police cap with a simple star badge, a warm trustworthy smile', h=176)
npc('wk_chef', 'a jolly round Korean man chef: a white chef coat, a tall white chef hat, a red neckerchief and a checkered apron', h=176)
npc('wk_hair', 'a stylish kind Korean woman hairdresser: a lilac apron with pockets holding combs, short wavy hair with a hair clip', h=172)
npc('wk_pd', 'a lively Korean woman TV producer: a headset with a microphone, an orange jacket, holding a clipboard', h=172)
npc('wk_lib', 'a gentle Korean man librarian: round glasses, a moss green cardigan over a shirt, holding one closed book against his chest', key='magenta', h=174)
npc('sc_teacher', 'a warm young Korean woman elementary school teacher: a soft yellow cardigan, a long navy skirt, hair in a ponytail, holding a closed book', h=176)
npc('tr_conductor', 'a friendly Korean man train station attendant: a navy uniform with gold buttons, a flat conductor cap, white gloves, one hand raised', h=176)
npc('tr_seller', 'a hearty Korean woman fish market seller: a floral headscarf, rubber apron, rubber boots and long pink gloves, big laugh', h=170)
npc('tr_captain', 'a kind old Korean ferry captain: a white captain cap, a navy coat with gold buttons and a short white beard', h=174)

# ── 강과 바다(sea.js): 갯벌 바닷가 · 고깃배 · 바닷가 청소 · 물놀이 안전 ──
for _id, _d, _k, _h in [
    ('sea_boat', 'a cute chunky small Korean fishing boat seen exactly from the side: a white and red wooden hull, a little blue wheelhouse cabin with tinted windows so no people are visible, a mast with colorful flags, fishing rods and a coiled net on deck, lifebuoys on the rail, no writing', 'green', 230),
    ('sea_dock', 'a small wooden fishing dock seen from the front and slightly above, with rope posts, stacked fish crates, a coiled fishing net, orange buoys and a rack of child life jackets, no boat, no writing', 'green', 170),
    ('sea_tideboard', 'a seaside information board on two wooden legs showing a big round dial with a wave picture half blue (sea) and half brown (mud flat), a moon and a sun pictogram and an arrow hand, no letters, no numbers', 'green', 170),
    ('sea_mud', 'a flat patch of shiny grey brown tidal mud seen from slightly above with many small round holes, a few tiny clam shells, a little crab peeking out of one hole and a small hand rake lying beside it', 'magenta', 90),
    ('sea_trash', 'a small pile of beach litter on sand seen from slightly above: a plastic bottle, a crushed can, a tangle of old fishing net, a plastic bag and a glass bottle, no writing', 'magenta', 80),
    ('sea_bins', 'a row of four colorful recycling bins with lids: blue with a bottle pictogram, yellow with a can pictogram, green with a glass jar pictogram and grey with a trash bag pictogram, no writing', 'magenta', 160),
    ('sea_cleanbox', 'an open wooden supply box on the beach holding rubber gloves, litter picker tongs and folded cloth bags, with a small flag on it, no writing', 'green', 120),
    ('sea_tower', 'a cute wooden lifeguard watch tower on stilts with a little red roof, a red and yellow flag on top, an orange rescue tube hanging on the side and a lifebuoy, no writing', 'green', 300),
    ('sea_web', 'a seaside nature information board on wooden legs showing pictures connected by arrows: tiny green plankton dots, a small shrimp, a little anchovy fish, a mackerel and a seagull, no letters, no numbers', 'green', 180),
    ('sea_rock', 'a cluster of dark seaside rocks with barnacles, small limpets, a starfish and seaweed, seen from slightly above', 'green', 110),
    ('sea_flagpole', 'a beach safety flag pole with three small flags: green, yellow and red, on a sandy base, no writing', 'magenta', 190),
]:
    wprop(_id, _d, _k, _h)
for _id, _d in [
    ('f_dodari', 'a flat brown spotted flounder fish (dodari)'), ('f_jjukkumi', 'a small cute reddish baby octopus (jjukkumi) with curled legs'),
    ('f_jeongaengi', 'a silver blue horse mackerel fish'), ('f_godeungeo', 'a mackerel fish with blue green wavy stripes on its back and a silver belly'),
    ('f_jeoneo', 'a shiny silver gizzard shad fish (jeoneo) with a small dark spot behind its gill'), ('f_galchi', 'a long thin shiny silver ribbon-like hairtail fish (galchi)'),
    ('f_daegu', 'a big round pale brown cod fish with a small chin whisker'), ('f_bangeo', 'a sleek yellowtail amberjack fish with a yellow side stripe'),
    ('f_nolaemi', 'a greenish brown mottled greenling fish (noraemi)'), ('f_ureok', 'a dark grey rockfish with big eyes and spiky fins'),
    ('c_bajirak', 'a short-necked clam (bajirak) with a patterned brown and cream shell, slightly open'), ('c_mat', 'a long thin razor clam (matjogae) poking out of its narrow shell'),
    ('c_chilge', 'a small grey brown mud crab (chilge) with raised eyes'), ('c_nongge', 'a fiddler crab with one big bright red claw'),
    ('c_jjangttung', 'a cute mudskipper fish (jjangttungeo) with big bulging eyes on top of its head'), ('c_nakji', 'a small cute long-armed octopus (nakji) peeking out'),
    ('c_worm', 'a cute friendly cartoon lugworm, soft pink and wiggly, smiling'), ('c_godung', 'a small spiral sea snail shell (godung) with a little snail peeking out'),
]:
    item(_id, _d, 'magenta' if _id in ('f_nolaemi',) else 'green')
npc('sea_guide', 'a cheerful Korean woman tidal flat guide teacher: a wide straw sun hat, a teal vest with many pockets, rubber boots and a small hand rake', h=172)
npc('sea_fisher', 'a strong friendly Korean man fisherman: a yellow waterproof jacket, an orange life vest, rubber boots and a woolly hat, tanned smiling face', h=176)
npc('sea_guard', 'a sporty friendly Korean woman lifeguard: a red top with a white cross pictogram, yellow shorts, a whistle on a cord and a red rescue tube under her arm', h=174)

# ── 산과 광산(mountain.js): 높은 산길 · 정상 · 광산 · 보석 공방 · 별 보는 밤 ──
for _id, _d, _k, _h in [
    ('mt_sign', 'a wooden mountain trail junction signpost with three blank arrow boards, colorful hiking ribbons (red, yellow, blue) tied to it, on a rocky base, no writing', 'green', 170),
    ('mt_shelter', 'a small wooden mountain rest pavilion with a dark tiled roof, a bench inside, a water bottle refill tap, a first aid box on the post and a coiled rescue rope, no writing', 'green', 280),
    ('mt_peak', 'a mountain summit: a tall standing natural stone marker with a blank smooth face next to a neat stacked stone cairn, small alpine flowers around, no writing', 'green', 240),
    ('mt_mine', 'a cute old mine entrance tunnel in a rocky hillside: a sturdy wooden frame, a lantern hanging at the top, rail tracks going into the dark, a yellow and black safety barrier with a helmet pictogram, no writing', 'green', 320),
    ('mt_cart', 'a small rusty red mine cart on rails filled with grey rocks and a few sparkling purple and white crystals', 'green', 130),
    ('mt_wall', 'a rocky cave wall section with layers of grey, beige and dark rock and glittering purple, white and green crystals poking out, seen from the front', 'magenta', 200),
    ('mt_rack', 'a wall rack holding three yellow safety helmets with head lamps, and orange safety vests on hooks, ' + IN, 'green', 170),
    ('mt_shop', 'a cozy mountain gem workshop cabin made of logs with a stone chimney, a big front window glittering with colorful gems, a little bell over the door, no writing', 'green', 300),
    ('mt_wheel', 'a jeweler polishing bench: a wooden workbench with a round spinning grinding wheel, a small water bowl, a magnifying glass on a stand and a few colorful gems in a tray, ' + IN, 'green', 160),
    ('mt_dome', 'a small cute white observatory with a round dome roof opened in a slit, a telescope peeking out, on a stone base, starry little flag on top, no writing', 'green', 300),
    ('mt_scope', 'a children telescope on a sturdy wooden tripod pointing up at the sky, ' + IN, 'green', 160),
    ('mt_rocks', 'a wooden display board on legs with four labeled-free rock samples in boxes: speckled grey granite, black holey basalt, pale limestone with a tiny shell fossil, white veined marble, no writing', 'green', 170),
    ('mt_cloud', 'a soft fluffy grey rain cloud with a few rain drops, cute and gentle', 'green', 120),
    ('mt_hut', 'a small mountain ranger station cabin with a red roof, a radio antenna, a first aid flag pictogram and a bench outside, no writing', 'green', 280),
]:
    wprop(_id, _d, _k, _h)
for _id, _d, _k in [
    ('r_granite', 'a chunk of speckled grey and white granite rock', 'green'), ('r_basalt', 'a chunk of black basalt rock full of small holes', 'green'),
    ('r_limestone', 'a pale cream limestone rock with a tiny spiral shell fossil', 'green'), ('r_marble', 'a smooth white marble block with soft grey veins', 'green'),
    ('m_quartz', 'a cluster of clear white quartz crystal points', 'green'), ('m_feldspar', 'a pinkish feldspar mineral chunk with flat shiny faces', 'green'), ('m_mica', 'a stack of thin shiny flaky silver mica sheets', 'green'),
    ('g_amethyst', 'a polished purple amethyst gem, sparkling', 'green'), ('g_crystal', 'a polished clear crystal gem, sparkling', 'green'), ('g_jade', 'a polished smooth green jade stone, glossy', 'magenta'),
    ('g_agate', 'a polished agate stone with orange and cream stripes, glossy', 'green'), ('g_garnet', 'a polished deep red garnet gem, sparkling', 'green'),
    ('g_raw', 'a rough uncut gemstone: a grey rock with a glittering purple crystal inside', 'green'),
]:
    item(_id, _d, _k)
furn('gem_lamp', 'a glowing crystal table lamp made of a big clear quartz cluster on a wooden base, soft warm light')
furn('gem_case', 'a small glass display cabinet with wooden frame showing polished colorful gems and crystals on little stands')
furn('gem_frame', 'a framed mosaic picture of one big flower and leaves made of tiny polished colorful gem pieces, to hang on a wall, only the flower, no people, no faces', h=104)
furn('gem_tree', 'a little decorative tree sculpture with a twisted golden wire trunk and polished gem leaves in purple, green and red, on a stone base')
npc('mt_ranger', 'a sturdy kind Korean man mountain ranger: an orange rescue jacket, a green cap, a radio on his chest and a coiled rope over one shoulder', h=176)
npc('mt_miner', 'a friendly older Korean man mine tour guide: a yellow safety helmet with a head lamp, a navy work jacket with reflective stripes and grey gloves', h=174)
npc('mt_jeweler', 'a gentle Korean woman jeweler craftswoman: a brown leather apron, magnifying loupe glasses pushed up on her head, sleeves rolled up', h=172)
npc('mt_astro', 'a cheerful Korean man astronomer: round glasses, a navy jacket with a little star pin, holding a rolled star map', key='magenta', h=174)

# ── 전통 체험(heritage.js): 전통 마을 · 한복 · 떡 · 김장 · 전통 놀이 · 서예 · 명절 ──
for _id, _d, _k, _h in [
    ('hn_gate', 'a traditional Korean village gate: a wooden roofed gate with a dark curved tile roof and two red painted pillars, with a pair of carved wooden village guardian posts beside it, no writing', 'green', 320),
    ('hn_hall', 'a traditional Korean hanok hall with a wide wooden floor porch (maru), dark curved tile roof, paper lattice doors and a few hanging lanterns, no writing', 'green', 340),
    ('hn_rack', 'a wooden clothes stand displaying a colorful Korean hanbok for a child: a yellow jeogori jacket with rainbow saekdong sleeves and a pink skirt, with small flower shoes below, no person', 'green', 190),
    ('hn_tteok', 'a traditional Korean rice cake making set: a long wooden board (anban) with a lump of white rice dough and a big wooden mallet (tteokme) leaning on it, a bowl of yellow bean powder', 'green', 130),
    ('hn_kimchi', 'a kimchi making station: a big red rubber basin with salted napa cabbages, a bowl of red chili radish filling, garlic, green onions and an onggi jar beside it', 'green', 150),
    ('hn_jars', 'a traditional Korean jangdokdae: a raised stone platform with several round brown onggi earthenware jars of different sizes with lids', 'green', 190),
    ('hn_yut', 'four traditional Korean yut sticks lying on a straw mat next to a cloth yut board with a square path of dots and four little round tokens', 'green', 90),
    ('hn_tuho', 'a traditional Korean tuho game: a tall bronze pot with a narrow neck and two side rings, and a few long wooden arrows with feather ends standing in it and lying next to it', 'green', 150),
    ('hn_desk', 'a traditional Korean calligraphy low desk: a wooden low table with white hanji paper, an ink stone with an ink stick, brushes on a brush stand and a paper weight', 'green', 110),
    ('hn_mat', 'a traditional Korean folding screen with painted plum blossoms and mountains, with two cushion mats (bangseok) in front on a wooden floor, no writing', 'green', 190),
    ('hn_swing', 'a tall traditional Korean geune swing hanging from a big wooden frame decorated with colorful cloth strips, on grass', 'magenta', 300),
    ('hn_moon', 'a big round warm yellow full moon with a soft glow and a tiny rabbit silhouette pounding rice cake on it', 'green', 140),
    ('hn_fire', 'a traditional Korean daljip: a tall cone-shaped hut made of straw and pine branches with colorful paper wishes tied on it, not burning', 'magenta', 260),
    ('hn_board', 'a wooden notice board shaped like a traditional hanok roof with a blank paper calendar showing a moon, a pine branch and a persimmon pictogram, no writing', 'green', 160),
]:
    wprop(_id, _d, _k, _h)
for _id, _d in [
    ('hn_songpyeon', 'a plate of colorful Korean songpyeon half-moon rice cakes (white, pink, green) on pine needles'), ('hn_tteokguk', 'a bowl of Korean tteokguk rice cake soup with sliced oval rice cakes, egg strips and seaweed'),
    ('hn_injeolmi', 'a plate of Korean injeolmi rice cake squares coated in yellow bean powder'), ('hn_kimchi', 'a small onggi jar bowl of fresh red napa cabbage kimchi'),
    ('hn_bureom', 'a little wooden bowl of nuts in shells: walnuts, peanuts and chestnuts'), ('hn_garae', 'long white cylinder garaetteok rice cake sticks on a wooden board'),
    ('hn_jegi', 'a Korean jegi shuttlecock toy made of a coin wrapped in colorful paper tassels'), ('hn_top', 'a Korean wooden spinning top (paengi) with a little whip'),
    ('hn_brush', 'a Korean calligraphy brush with a bamboo handle and black ink tip'), ('hn_fan', 'a folded traditional Korean paper fan with a plum blossom painting'),
]:
    item(_id, _d)
npc('hn_grandma', 'a gentle elderly Korean grandmother in a soft lilac hanbok with a white jeogori, grey hair in a neat bun with a binyeo hairpin, warm smile', h=170)
npc('hn_master', 'a kind elderly Korean village scholar teacher (hunjang) in a white hanbok and a black gat horsehair hat, a long white beard, holding a calligraphy brush', key='magenta', h=176)
npc('hn_cook', 'a cheerful Korean woman rice cake shop owner in a navy hanbok-style apron and a headscarf, holding a wooden rice cake mallet', h=172)

# ── 마을 운영 참여(civic.js): 마을 회관 · 회의 · 기금 · 청원 · 신문 · 봉사 · 회의로 세우는 것 ──
for _id, _d, _k, _h in [
    ('cv_hall', 'a friendly two-story Korean village community hall building: cream walls, a dark blue tiled roof, a small clock and a bell on top, wide glass double doors with a few steps and a gentle ramp beside them, flower boxes, no writing', 'magenta', 320),
    ('cv_chairs', 'three neat rows of simple wooden folding chairs facing forward, seen from behind and slightly above, on a wooden floor area', 'green', 160),
    ('cv_fund', 'a standing notice board on two legs showing a big colorful pie chart pictogram with six colored slices and little icons (road, fire truck, book, tree, lamp, bell) around it, no writing, no numbers', 'green', 200),
    ('cv_petition', 'a cork bulletin board on legs with several pinned paper notes with simple drawings (a swing, a lamp, a trash bin), red pushpins and a pen on a string, no writing', 'green', 200),
    ('cv_news', 'a small wooden newspaper stand rack with folded newspapers showing only pictures and grey lines instead of text, no readable writing', 'green', 160),
    ('cv_desk', 'a volunteer sign-up desk: a wooden table with folded bright yellow safety vests, a small yellow crossing flag, cotton gloves, trash grabbers and a clipboard, no writing', 'green', 150),
    ('cv_shelf', 'a tall wooden bookshelf full of colorful children books with a little rolling book cart beside it, no writing', 'green', 210),
    ('cv_work', 'a small construction site fence: orange and white striped barriers, two traffic cones, a little pile of bricks and a shovel, no writing', 'green', 120),
    ('cv_bench', 'a sturdy wooden park bench with green iron legs', 'green', 100),
    ('cv_pavilion', 'a small traditional Korean wooden pavilion (jeongja) with a curved tile roof and a raised wooden floor, open sides', 'magenta', 240),
    ('cv_drink', 'a public outdoor drinking water fountain made of grey stone with a shiny metal spout and a little step for children', 'green', 120),
    ('cv_crosswalk', 'yellow painted footprints pair on grey pavement at a crosswalk edge with a small yellow box holding crossing flags on a pole, seen from slightly above, no writing', 'magenta', 90),
    ('cv_sign', 'an outdoor village map sign board with simple pictogram map, raised dots tactile area at the bottom and pictogram icons, no letters, no writing', 'green', 160),
    ('cv_bins', 'a set of four colorful recycling bins (blue, yellow, green, brown) with pictogram icons of paper, bottle, can and apple core, no writing', 'green', 120),
    ('cv_ramp', 'a short gentle concrete accessibility ramp with yellow edge lines and a metal handrail on both sides, seen from the side front', 'green', 90),
    ('cv_bookbox', 'a little free library: a small wooden house-shaped book box on a post with a glass door showing colorful books inside, no writing', 'green', 140),
    ('cv_banner', 'two tall poles with long colorful festival banners and a string of little triangle flags between them, no writing', 'magenta', 220),
    ('cv_mural', 'a short garden wall painted with a cheerful community mural of a sun, hills, flowers and birds, no people, no writing', 'green', 160),
    ('cv_shelter', 'a small bus stop shelter with a curved green roof, a bench inside and a round bus stop pole with a bus pictogram, no writing', 'magenta', 220),
    ('cv_bikerack', 'a metal bicycle rack with two colorful kids bicycles parked in it', 'green', 100),
]:
    wprop(_id, _d, _k, _h)
npc('cv_mayor', 'a warm middle-aged Korean village head (ijang) man: a light grey cardigan over a white shirt, glasses, a friendly smile, holding a small wooden gavel', h=176)
npc('cv_clerk', 'a cheerful young Korean woman community hall staff: a mint green vest with a name badge without writing, ponytail, holding a clipboard', key='magenta', h=172)
# 집 고치기 · 2층
wprop('home_stairs', 'a wooden indoor staircase going up to the right with a sturdy wooden handrail and six warm wood steps, cozy Korean home interior piece, side three-quarter view', 'magenta', 190)
wprop('home_chest', 'an old wooden memory chest with brass corners, lid slightly open showing a teddy bear, old photos without faces and a ribbon inside', 'green', 110)
wprop('home_build', 'a small wooden construction notice board on two legs in a yard with a yellow hard hat, a hammer and a rolled blueprint hanging on it, no writing', 'magenta', 150)
# 단짝 옷 · 집 모양 · 단짝 마을
for _id, _d, _k in [
    ('ribbon', 'a big pink satin hair ribbon bow on a tiny clip', 'green'),
    ('party', 'a cone-shaped birthday party hat with colorful polka dots and a fluffy pom-pom on top', 'green'),
    ('straw', 'a small round straw sun hat with a red ribbon band, seen from the front slightly above', 'magenta'),
    ('beanie', 'a cozy knitted wool beanie hat in red and cream stripes with a pom-pom on top', 'green'),
    ('flower', 'a round flower crown wreath of small daisies, pink blossoms and green leaves', 'magenta'),
    ('helmet', 'a small rounded kids bicycle helmet in bright yellow with air vents and a chin strap', 'magenta'),
    ('bowtie', 'a cute red bow tie with white polka dots', 'green'),
    ('bell', 'a soft blue collar ribbon with a shiny round golden jingle bell hanging in the middle', 'magenta'),
    ('scarf', 'a short cozy knitted scarf in mustard yellow with tassels, wrapped in a loop as if around a small neck', 'magenta'),
    ('cape', 'a little red hero cape seen from the back, flowing, with a small gold star, no person', 'green'),
    ('bag', 'a tiny round kids backpack in mint green with two straps and a front pocket, seen from the back', 'magenta'),
    ('wings', 'a pair of small sparkly costume butterfly wings in pastel pink and lilac, seen from the back, no person', 'green'),
]:
    wprop(f'wr_{_id}', f'a single small dress-up accessory for a cute pet, only the item with no animal and no person: {_d}', _k, 90)
for _id, _d, _k in [
    ('bd_house_d', 'a small cozy traditional Korean hanok cottage for a little animal friend: curved grey tile roof, white walls with wooden beams, a round paper-window door and a tiny stone step', 'magenta'),
    ('bd_house_e', 'a small cozy treehouse for a little animal friend: a wooden hut with a red roof built in a leafy green tree, a little ladder and a rope swing', 'magenta'),
    ('bd_house_f', 'a small cozy round adobe clay hut for a little animal friend: warm terracotta walls, a domed roof with a little grass on top, a round blue door and round windows', 'green'),
    ('bd_house_g', 'a small cozy lighthouse-shaped home for a little animal friend: a short round tower with red and white stripes, a glass lamp room on top, a round yellow door', 'green'),
    ('bd_house_h', 'a small cozy cake-shaped house for a little animal friend: a pink frosting roof with a cherry chimney, cookie walls, a chocolate door and candy windows', 'green'),
]:
    wprop(_id, _d, _k, 240)
wprop('nb_shop', 'a charming small boutique clothes shop for pets: pastel pink walls, a striped mint awning, a big shop window showing a tiny scarf, hats and a cape on stands, a round sign with a hanger icon, no writing', 'green', 270)
wprop('nb_arch', 'a wooden garden arch covered with climbing pink roses and little white flowers, a stepping stone path through it', 'magenta', 210)
wprop('nb_board', 'a small wooden neighborhood notice board on two posts with a little roof, pinned cute drawings of small houses and animal friends, no writing', 'magenta', 150)
wprop('nb_lot', 'an empty little lot marker: a small wooden picket fence corner with a blank wooden sign on a stake and a few wild flowers, no writing', 'magenta', 110)
npc('nb_tailor', 'a kind middle-aged Korean woman tailor: a lavender apron with a measuring tape around her neck, a pincushion on her wrist, short permed hair, warm smile', key='green', h=168)
BY_ID = {p['id']: p for p in P}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only')
    ap.add_argument('--redo')
    ap.add_argument('--workers', type=int, default=4)
    ap.add_argument('--reprocess', action='store_true')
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
                print(f'  ok {it["id"]}', flush=True)
        except Exception as e:  # noqa: BLE001
            with E.lock:
                fail.append(it['id'])
                print(f'  FAIL {it["id"]}: {str(e)[:200]}', flush=True)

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
