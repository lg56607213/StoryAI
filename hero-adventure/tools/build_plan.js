/* 그림 목록(assets/plan.json) 만들기 — content.js·art.js 를 읽어 그릴 그림과 프롬프트를 정한다.
   실행: node tools/build_plan.js  (게임 폴더에서) */
const fs = require('fs');
const path = require('path');
global.window = {};
global.document = undefined;
require('../content.js');
require('../art.js');
const C = window.CONTENT, T = window.Art.THEMES;

const STYLE = 'Cute 2D side-scrolling fantasy MMORPG game art, chibi proportions, thick clean dark outlines, soft cel shading, '
  + 'bright saturated pastel colors, polished hand-painted Korean mobile game style. No text, no letters, no numbers, no watermark, no logo.';
const SPRITE = 'Exactly one subject, centered, full body, plain solid flat pure white background (#FFFFFF), no ground, no cast shadow, '
  + 'no other objects, wide empty margin around the subject so nothing touches the edges.';

const BG = {
  forest: 'a bright fairy-tale forest with tall pine trees and round leafy trees, soft god rays through the canopy, mushrooms and flowers',
  sea: 'a sunny underwater seabed scene with colorful coral reefs, swaying seaweed, light rays from the surface, bubbles and small fish',
  meadow: 'a cheerful farm meadow village with rolling green hills, small cute cottages, a red barn, flower bushes and a blue sky',
  dino: 'a prehistoric jungle valley with a smoking volcano, giant ferns, palm trees, warm orange sky',
  jungle: 'a dense tropical jungle with hanging vines, big leaves, waterfalls in the distance, misty green light',
  beach: 'a sunny tropical pirate island beach with palm trees, turquoise sea, a pirate ship far away on the horizon',
  castle: 'a magical rainbow kingdom with pastel castles and towers, flower gardens, a lavender pink sky',
  space: 'an outer-space moon landscape with purple crystals, ringed planets in a starry night sky, glowing nebula',
  snow: 'a snowy mountain land with snow-capped peaks, snowy pine trees, igloos, clear blue winter sky',
  hanok: 'a traditional Korean village with hanok houses with curved tiled roofs, pine trees, distant mountains, warm sunset sky',
  city: 'a bright friendly modern city with colorful buildings, trees along the street, blue sky with clouds',
  desert: 'a warm desert oasis with sand dunes, cacti, palm trees, distant ancient pyramids, orange sky',
};
const MODE_HINT = { hangul: 'a friendly storybook character', english: 'a friendly storybook character', history: 'a cute chibi character from Korean history in historical clothing', travel: 'a cute chibi local animal mascot' };

const plan = [];
Object.entries(BG).forEach(([k, d]) => plan.push({
  id: `bg_${k}`, file: `bg/${k}.webp`, kind: 'bg', aspect: '21:9', size: '2K',
  prompt: `${STYLE} Wide panoramic side-scrolling game background: ${d}. Layered parallax depth, no characters, no UI. `
    + 'Put the scenery interest in the upper two thirds; keep the lowest third simple open ground.',
}));
Object.entries(T).forEach(([theme, t]) => t.mobs.forEach(([kind, name, c1], i) => plan.push({
  id: `mob_${theme}_${i}`, file: `mob/${theme}_${i}.webp`, kind: 'sprite', aspect: '1:1', size: '1K',
  prompt: `${STYLE} Game monster sprite named "${name}": ${kind === 'mush'
    ? `a cute small mushroom monster with a round ${c1} cap with white spots, big shiny eyes, tiny feet, happy face`
    : `a cute bouncy jelly slime monster colored ${c1}, glossy and translucent, big shiny eyes, small smile`}, side view facing left. ${SPRITE}`,
})));
const MISC = {
  platform: 'a floating grassy dirt platform game tile, wide and short, grass on top, brown earth below, side view',
  portal: 'a magical swirling glowing blue game portal, oval vortex of light with sparkles, front view',
  coin: 'a shiny golden star coin game pickup item',
  title_bg: null,
  map_bg: null,
};
Object.entries(MISC).forEach(([k, d]) => {
  if (k === 'title_bg') plan.push({ id: 'misc_title_bg', file: 'misc/title_bg.webp', kind: 'bg', aspect: '16:9', size: '2K', prompt: `${STYLE} Title screen background for a kids adventure game: a magical sky with fluffy clouds, floating islands, rainbow, rolling green hills at the bottom, no characters, empty center area.` });
  else if (k === 'map_bg') plan.push({ id: 'misc_map_bg', file: 'misc/map_bg.webp', kind: 'bg', aspect: '21:9', size: '2K', prompt: `${STYLE} World map background for a kids adventure game: green island landscape seen from slightly above, winding dirt path from left to right, forest, sea, mountains, no text, no characters.` });
  else plan.push({ id: `misc_${k}`, file: `misc/${k}.webp`, kind: 'sprite', aspect: '1:1', size: '1K', prompt: `${STYLE} ${d}. ${SPRITE}` });
});

// NPC: 같은 이름·아이콘이면 한 장을 같이 쓴다
const npcMap = {}, questNpc = {}, questItem = {};
C.modes.forEach((m) => m.worlds.forEach((w) => w.quests.forEach((q) => {
  const key = `${q.npc}|${q.icon}`;
  if (!npcMap[key]) {
    const id = `npc_${Object.keys(npcMap).length}`;
    npcMap[key] = id;
    plan.push({
      id, file: `npc/${id.slice(4)}.webp`, kind: 'sprite', aspect: '1:1', size: '1K',
      prompt: `${STYLE} NPC character sprite: ${MODE_HINT[m.id]}, "${q.npc}" (like the emoji ${q.icon}), friendly expression, standing, side view facing left. ${SPRITE}`,
    });
  }
  questNpc[q.id] = npcMap[key];
  const iid = `item_${q.id}`;
  questItem[q.id] = iid;
  const what = m.id === 'english' ? `"${q.meaning}" (${q.word})` : `"${q.word}"`;
  plan.push({
    id: iid, file: `item/${q.id}.webp`, kind: 'sprite', aspect: '1:1', size: '1K',
    prompt: `${STYLE} Game item icon of ${what}, like the emoji ${q.item}${m.id === 'history' || m.id === 'travel' ? ', shown as a cute collectible miniature' : ''}, single object, slightly tilted, with a soft highlight. ${SPRITE}`,
  });
})));

fs.writeFileSync(path.join(__dirname, '..', 'assets', 'plan.json'), JSON.stringify({ questNpc, questItem, items: plan }, null, 1));
console.log(`plan: ${plan.length} images (bg ${plan.filter((p) => p.kind === 'bg').length}, sprite ${plan.filter((p) => p.kind === 'sprite').length})`);
