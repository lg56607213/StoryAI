/* 이야기 모험의 지도 — 위에서 내려다보는 세계. rpg.js 가 이 자료로 지도를 그리고 움직인다.
   좌표는 지도 왼쪽 위가 (0,0). 물건·친구의 (x, y) 는 발밑 가운데.
   ground : 길·광장·연못 자료. 바닥 그림(assets/ep1/map_*.webp)과 자리가 같아야 한다 (그림이 없으면 이 자료로 바닥을 직접 그린다).
   blocks : 바닥 그림에 그려져 있어 지나갈 수 없는 곳(가구, 가장자리 나무·담장·개울) [x0, y0, x1, y1].
   ents   : 지도 위의 물건과 친구. opt 가 붙은 것은 이야기 장면(story.js 의 show)이 켜야 나타난다.
   exits  : 밟으면 다른 지도로 넘어가는 자리. */
(function () {
  // 물건 종류별 크기(h: 키)와 발밑 막힘(r: 둥근 발판, box: [너비, 깊이])
  const KIND = {
    tree_a: { h: 330, r: 34 }, tree_b: { h: 360, r: 30 }, tree_c: { h: 320, r: 32 }, persimmon: { h: 310, r: 32 },
    bush: { h: 120, r: 46 }, bush_berry: { h: 110, r: 42 }, rock: { h: 100, r: 44 }, stump: { h: 90, r: 40 },
    mushroom: { h: 130, r: 36 }, log: { h: 90, box: [150, 40] }, flowers: { h: 60, flat: true },
    house_a: { h: 360, box: [320, 120] }, house_b: { h: 390, box: [370, 130] }, pharmacy: { h: 420, box: [410, 130] },
    well: { h: 170, r: 56 }, jars: { h: 130, box: [150, 50] }, totem: { h: 220, box: [110, 30] }, haystack: { h: 140, r: 60 },
    sign: { h: 130, r: 16 }, chest: { h: 90, r: 34 }, portal: { h: 290 }, toybox: { h: 120, box: [130, 46] },
    // 공룡 골짜기
    fern: { h: 130, r: 40 }, cycad: { h: 300, r: 30 }, dinorock: { h: 120, r: 48 }, bones: { h: 150, box: [150, 40] },
    fire_0: { h: 120, r: 52 }, fire_1: { h: 150, r: 52 }, fire_2: { h: 180, r: 54 },
    // 바닷속
    coral_a: { h: 170, r: 40 }, coral_b: { h: 130, r: 44 }, seaweed: { h: 220, r: 26 }, searock: { h: 110, r: 44 },
    shell: { h: 90, r: 36 }, seacave: { h: 280, box: [260, 70] },
    // 정글
    jtree: { h: 340, r: 34 }, banana: { h: 300, r: 30 }, jflower: { h: 70, flat: true }, idol: { h: 200, r: 50 },
    bigchest: { h: 170, r: 60 }, bigchest_open: { h: 190, r: 60 },
    // 별빛 언덕
    ntree: { h: 320, r: 32 }, glowshroom: { h: 110, r: 38 }, telescope: { h: 190, r: 40 }, nlamp: { h: 210, r: 14 },
    ladder: { h: 420, box: [80, 30] },
  };

  // 같은 씨앗이면 늘 같은 숫자가 나오는 난수 (지도가 매번 똑같이 만들어지게)
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function distToLine(px, py, pts) {
    let best = 1e9;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L));
      best = Math.min(best, Math.hypot(px - ax - dx * t, py - ay - dy * t));
    }
    return best;
  }

  const P = (kind, x, y, more) => Object.assign({ k: 'prop', kind, x, y }, more);
  const N = (id, x, y, more) => Object.assign({ k: 'npc', id, x, y }, more);

  /** 길과 중요한 자리를 피해 나무·풀을 흩뿌린다. */
  function scatter(map, kinds, n, seed, gap) {
    const R = rng(seed), out = [], [x0, y0, x1, y1] = map.walk, g = map.ground;
    const keep = map.ents.filter((e) => !KIND[e.kind] || !KIND[e.kind].flat).map((e) => [e.x, e.y, e.k === 'npc' ? 150 : 190]);
    (map.stars || []).forEach(([x, y]) => keep.push([x, y, 90]));
    (map.exits || []).forEach((e) => keep.push([e.x + e.w / 2, e.y + e.h / 2, 260]));
    for (let tries = 0; out.length < n && tries < n * 60; tries++) {
      const x = x0 + 40 + R() * (x1 - x0 - 80), y = y0 + 60 + R() * (y1 - y0 - 80);
      const kind = kinds[Math.floor(R() * kinds.length)], flat = KIND[kind].flat;
      const clear = flat ? 30 : gap;
      if ((g.paths || []).some((p) => distToLine(x, y, p.pts) < p.w / 2 + (flat ? 10 : 80))) continue;
      if ((g.plazas || []).some((p) => Math.hypot(x - p.x, y - p.y) < p.r + (flat ? 0 : 70))) continue;
      if ((g.ponds || []).some((p) => Math.hypot((x - p.x) / (p.rx + 60), (y - p.y) / (p.ry + 60)) < 1)) continue;
      if ((g.streams || []).some((p) => distToLine(x, y, p.pts) < p.w / 2 + 50)) continue;
      if ((map.blocks || []).some(([bx0, by0, bx1, by1]) => x > bx0 - 30 && x < bx1 + 30 && y > by0 - 30 && y < by1 + 30)) continue;
      if (!flat && keep.some(([kx, ky, kr]) => Math.hypot(x - kx, y - ky) < kr)) continue;
      if (out.some((o) => Math.hypot(x - o.x, y - o.y) < clear)) continue;
      out.push(P(kind, Math.round(x), Math.round(y)));
    }
    map.ents.push(...out);
  }

  // ── 상우의 방 ──
  const room = {
    id: 'room', name: '내 방', music: 'title', w: 1200, h: 800, walk: [50, 250, 1150, 770], spawn: [300, 570],
    ground: { type: 'room' },
    blocks: [[40, 200, 330, 440], [700, 180, 1160, 300], [70, 650, 170, 760], [40, 440, 105, 650], [1095, 300, 1160, 640]],
    stars: [[600, 560], [860, 690], [1010, 400]],
    exits: [],
    ents: [
      P('toybox', 580, 345, { id: 'toybox', act: '🧸', name: '장난감 상자', line: '장난감이 가득해요! 공도 있고, 로봇도 있어요.' }),
      { k: 'portal', id: 'room_portal', x: 1000, y: 620, opt: true, name: '포탈' },
    ],
  };

  // ── 옛날 세계 마을 ──
  const village = {
    id: 'village', name: '옛날 세계 마을', music: 'town', w: 2400, h: 1600, walk: [40, 240, 2400, 1470], spawn: [330, 830],
    ground: {
      type: 'grass',
      paths: [{ pts: [[-40, 795], [2440, 795]], w: 200 }, { pts: [[1205, 795], [1205, 230]], w: 190 }],
      plazas: [{ x: 1205, y: 796, r: 280 }],
      ponds: [{ x: 434, y: 1176, rx: 296, ry: 138 }],
      border: { top: 230, bottom: 1480 },
    },
    blocks: [[0, 240, 290, 500], [290, 240, 420, 330], [740, 240, 1000, 320], [1390, 240, 1600, 320], [1970, 240, 2400, 430],
      [2190, 1050, 2400, 1480], [2040, 1230, 2400, 1480], [0, 1290, 200, 1480], [440, 1340, 1040, 1480], [1320, 1340, 1600, 1480]],
    stars: [[560, 800], [900, 800], [1200, 520], [1200, 370], [1520, 800], [1900, 800], [2200, 830], [700, 1000], [1140, 1300],
      [1600, 1050], [2080, 1120], [290, 580], [1900, 420], [2130, 1010], [90, 1010]],
    exits: [{ x: 2372, y: 640, w: 60, h: 320, to: 'forest', at: [110, 800], label: '숲속' }],
    ents: [
      { k: 'portal', id: 'village_portal', x: 190, y: 730, name: '집으로 가는 포탈' },
      P('house_a', 720, 610), P('jars', 960, 620), P('persimmon', 440, 560),
      P('pharmacy', 1640, 600, { id: 'pharmacy' }), P('house_b', 1830, 1290), P('haystack', 1460, 1210),
      P('well', 860, 1060, { id: 'well', act: '💧', name: '우물', line: '우물 안에 맑은 물이 찰랑찰랑해요.' }),
      P('totem', 2200, 690, { id: 'totem', act: '😄', name: '장승', line: '장승은 마을을 지켜 주는 나무 친구예요.' }),
      P('sign', 2090, 930, { id: 'sign', act: '👉', name: '길 안내판', line: '오른쪽으로 가면 숲속이에요.' }),
      P('chest', 1990, 1400, { k: 'chest', id: 'v_chest' }), P('chest', 270, 975, { k: 'chest', id: 'v_chest2' }),
      N('turtle', 1400, 660, { name: '거북이 할머니', emoji: '🐢', voice: 'turtle', h: 190, lines: ['어서 오렴. 여기는 약방이란다.'] }),
      N('dog', 1290, 930, { name: '강아지', emoji: '🐕', voice: 'dog', h: 110, wander: 110, lines: ['멍멍! 숲은 오른쪽 길로 가면 돼!', '멍멍! 같이 달리자!'] }),
      N('hen', 800, 730, { name: '꼬꼬닭', emoji: '🐔', voice: 'hen', h: 105, wander: 90, lines: ['꼬꼬댁! 우리 병아리 귀엽지?'] }),
      N('magpie', 1380, 470, { name: '까치', emoji: '🐦', voice: 'dog', h: 120, lines: ['깍깍! 반가운 손님이 왔네!'] }),
      N('frog', 430, 1240, { name: '개구리', emoji: '🐸', voice: 'dog', h: 80, far: true, lines: ['개굴개굴! 연못은 시원해!'] }),
    ],
  };
  scatter(village, ['tree_a', 'tree_c', 'bush', 'rock', 'tree_a', 'bush_berry'], 20, 11, 230);
  scatter(village, ['flowers'], 46, 12);

  // ── 옛날 세계 숲속 ──
  const forest = {
    id: 'forest', name: '옛날 세계 숲속', music: 'forest', w: 2400, h: 1600, walk: [0, 230, 2250, 1440], spawn: [110, 800],
    ground: {
      type: 'forest',
      paths: [{ pts: [[-40, 790], [240, 770], [520, 730], [660, 750], [840, 840], [1040, 890], [1240, 880], [1400, 800], [1520, 660], [1620, 560]], w: 150 }],
      plazas: [{ x: 1795, y: 510, r: 240, soft: true }],
      streams: [{ pts: [[1200, 1620], [1420, 1510], [1620, 1430], [1760, 1300], [1880, 1170], [2040, 1100], [2260, 1040], [2440, 1030]], w: 150 }],
      border: { top: 220, bottom: 1450, right: 2260 },
    },
    blocks: [[0, 230, 300, 420], [0, 420, 90, 620], [1240, 230, 1520, 330], [2090, 230, 2400, 1440], [0, 900, 200, 1440], [200, 1200, 400, 1440],
      [360, 1380, 860, 1440], [1600, 1380, 2090, 1440], [1720, 1260, 2090, 1380], [1800, 1170, 2090, 1260], [1900, 1070, 2090, 1170]],
    stars: [[300, 775], [600, 740], [850, 850], [1130, 890], [1410, 790], [1540, 630], [1960, 900], [500, 420], [1050, 380],
      [1700, 400], [470, 1240], [820, 1150], [1300, 1330], [1660, 1100], [2010, 640]],
    exits: [{ x: -32, y: 640, w: 60, h: 320, to: 'village', at: [2290, 800], label: '마을' }],
    ents: [
      P('bush', 1930, 500, { id: 'bush', act: '👀', name: '바스락 수풀', shake: true }),
      { k: 'npc', id: 'rabbit', x: 1820, y: 580, opt: true, name: '아기 토끼', emoji: '🐇', voice: 'rabbit', h: 115, lines: ['빨리 와 줘… 기다릴게!'] },
      P('stump', 860, 500), N('squirrel', 760, 540, { name: '다람쥐', emoji: '🐿️', voice: 'squirrel', h: 110, lines: ['저기 깊은 숲 수풀에서 누가 울고 있어!'] }),
      N('tiger', 1240, 1180, { name: '아기 호랑이', emoji: '🐯', voice: 'tiger', h: 160, wander: 70, lines: ['어흥! 나는 착한 호랑이야. 같이 놀자!', '어흥! 떡 하나 주면 안 잡아먹지~ 장난이야!'] }),
      P('mushroom', 1080, 1090), P('mushroom', 1420, 1260), P('log', 560, 1160), P('rock', 1380, 560), P('tree_c', 1470, 410),
      P('chest', 700, 1330, { k: 'chest', id: 'f_chest' }), P('chest', 1990, 370, { k: 'chest', id: 'f_chest2' }),
    ],
  };
  scatter(forest, ['tree_a', 'tree_b', 'tree_a', 'tree_c', 'bush', 'tree_b', 'rock', 'bush_berry', 'stump'], 44, 21, 200);
  scatter(forest, ['flowers'], 60, 22);

  // ── 공룡 골짜기 (이야기 2화) ── 여기부터는 바닥 그림(assets/story/map_*.webp)에 길이 그려져 있고, ground 는 나무를 흩뿌릴 때만 쓴다.
  const dino = {
    id: 'dino', name: '공룡 골짜기', music: 'forest', w: 2400, h: 1600, walk: [40, 340, 2280, 1390], spawn: [330, 720],
    ground: {
      type: 'grass',
      paths: [{ pts: [[-40, 700], [400, 700], [700, 790], [900, 900], [1100, 1000], [1300, 1020], [1500, 950], [1650, 800], [1700, 640]], w: 150 }],
      plazas: [{ x: 1750, y: 520, r: 260, soft: true }],
    },
    blocks: [[0, 340, 180, 600], [2050, 340, 2400, 600], [2180, 500, 2400, 880], [0, 850, 80, 1200], [0, 1180, 480, 1400], [1950, 1200, 2400, 1400]],
    stars: [[500, 710], [760, 810], [1000, 950], [1300, 1020], [1560, 900], [1680, 720], [700, 560], [450, 1000], [1850, 1050], [1400, 600], [1100, 500], [2050, 760]],
    exits: [],
    ents: [
      { k: 'portal', id: 'dino_portal', x: 170, y: 690, name: '집으로 가는 포탈' },
      { k: 'npc', id: 'egg', x: 1760, y: 500, opt: true, name: '커다란 알', emoji: '🥚', voice: 'rabbit', h: 150, lines: ['덜덜덜… 추워…'] },
      P('fire_2', 1600, 600, { id: 'fire', opt: true }),
      N('tricera', 1150, 870, { name: '세뿔 할아버지', emoji: '🦕', voice: 'dog', h: 200, lines: ['허허, 골짜기 끝 둥지에는 용의 알이 있단다.'] }),
      N('ptera', 700, 480, { name: '아기 익룡', emoji: '🦅', voice: 'squirrel', h: 120, lines: ['끼룩끼룩! 나는 하늘을 나는 게 제일 좋아!'] }),
      N('bronto', 520, 1080, { name: '목 긴 공룡', emoji: '🦕', voice: 'turtle', h: 230, lines: ['냠냠… 높은 나무의 잎이 제일 맛있단다.'] }),
      P('chest', 1900, 1080, { k: 'chest', id: 'd_chest' }), P('chest', 300, 480, { k: 'chest', id: 'd_chest2' }),
    ],
  };
  scatter(dino, ['fern', 'cycad', 'dinorock', 'fern', 'bones', 'cycad'], 22, 31, 210);

  // ── 바닷속 (이야기 3화) ──
  const sea = {
    id: 'sea', name: '바닷속', music: 'town', w: 2400, h: 1600, walk: [40, 330, 2240, 1290], spawn: [330, 770],
    noFlies: true, motes: 34, mote: '225,245,255',
    ground: {
      type: 'grass',
      paths: [{ pts: [[-40, 750], [600, 720], [1000, 760], [1200, 900], [1500, 1000], [1800, 950], [1950, 750], [1900, 620]], w: 150 }],
      plazas: [{ x: 1860, y: 480, r: 260, soft: true }],
    },
    blocks: [[0, 330, 200, 500], [0, 1250, 850, 1300], [0, 1200, 250, 1300]],
    stars: [[520, 740], [800, 740], [1050, 800], [1250, 930], [1520, 1000], [1800, 940], [1950, 760], [600, 1050], [900, 480], [1500, 560], [2100, 1100], [300, 1050]],
    exits: [],
    ents: [
      { k: 'portal', id: 'sea_portal', x: 180, y: 730, name: '집으로 가는 포탈' },
      { k: 'npc', id: 'octo', x: 760, y: 620, opt: true, name: '꼬마 문어', emoji: '🐙', voice: 'rabbit', h: 120, lines: ['훌쩍훌쩍… 진주가 있어야 하는데…'] },
      { k: 'npc', id: 'whale', x: 1400, y: 820, opt: true, name: '아기 고래', emoji: '🐳', voice: 'squirrel', h: 200, lines: ['뿌우~ 바닷속은 정말 넓어!'] },
      { k: 'npc', id: 'clam', x: 1860, y: 470, opt: true, name: '조개 할머니', emoji: '🦪', voice: 'turtle', h: 170, lines: ['쿨쿨… 드르렁… 쿨쿨…'] },
      N('crab', 1000, 1100, { name: '꽃게', emoji: '🦀', voice: 'dog', h: 80, wander: 80, lines: ['집게집게! 나는 옆으로만 걸어 다녀!'] }),
      N('seahorse', 500, 520, { name: '해마', emoji: '🐴', voice: 'squirrel', h: 120, lines: ['안녕! 나는 해마야. 꼬리로 풀을 꼭 잡고 있어.'] }),
      P('seacave', 1100, 480, { id: 'seacave', act: '🫧', name: '바다 동굴', line: '바다 동굴이에요. 안에서 뽀글뽀글 소리가 나요.' }),
      P('shell', 1650, 1150, { id: 'shell', act: '🐚', name: '소라 껍데기', line: '소라 껍데기예요. 귀를 대면 파도 소리가 들려요.' }),
      P('chest', 2120, 1200, { k: 'chest', id: 's_chest' }), P('chest', 420, 470, { k: 'chest', id: 's_chest2' }),
    ],
  };
  scatter(sea, ['coral_a', 'coral_b', 'seaweed', 'searock', 'seaweed'], 18, 41, 220);

  // ── 정글 (이야기 4화) ──
  const jungle = {
    id: 'jungle', name: '정글', music: 'forest', w: 2400, h: 1600, walk: [40, 390, 2140, 1240], spawn: [330, 790],
    ground: {
      type: 'grass',
      paths: [{ pts: [[-40, 870], [400, 760], [700, 740], [900, 850], [1000, 980], [1300, 1020], [1500, 900], [1550, 720], [1650, 620]], w: 150 }],
      plazas: [{ x: 1850, y: 540, r: 240, soft: true }],
    },
    blocks: [[0, 390, 300, 600], [1100, 390, 1400, 480], [0, 1200, 900, 1250], [0, 1000, 200, 1250]],
    stars: [[450, 770], [720, 740], [930, 880], [1150, 1000], [1400, 980], [1540, 800], [1300, 640], [500, 1050], [900, 1150], [1900, 900], [2050, 1150], [400, 520]],
    exits: [],
    ents: [
      { k: 'portal', id: 'jungle_portal', x: 170, y: 800, name: '집으로 가는 포탈' },
      { k: 'npc', id: 'mking', x: 1850, y: 500, opt: true, name: '원숭이 임금님', emoji: '🐵', voice: 'tiger', h: 190, lines: ['우끼끼! 정글은 내가 지킨다!'] },
      N('parrot', 860, 690, { name: '앵무새', emoji: '🦜', voice: 'hen', h: 150, lines: ['꽥꽥! 안녕, 안녕! 반가워, 반가워!'] }),
      N('elephant', 1250, 880, { name: '코끼리 아저씨', emoji: '🐘', voice: 'dog', h: 200, lines: ['뿌우! 더우면 코로 물을 뿌려 주마!'] }),
      N('sloth', 600, 520, { name: '나무늘보', emoji: '🦥', voice: 'turtle', h: 130, lines: ['하암… 천천히, 천천히 가도 괜찮단다…'] }),
      P('idol', 2000, 760, { id: 'idol', act: '🗿', name: '원숭이 돌조각', line: '원숭이 돌조각이에요. 싱긋 웃고 있어요.' }),
      P('bigchest', 1750, 1100, { id: 'bigchest', opt: true, act: '🔑', name: '커다란 보물 상자', line: '커다란 보물 상자예요. 자물쇠가 꼭 잠겨 있어요.' }),
      P('bigchest_open', 1750, 1100, { id: 'bigchest_open', opt: true }),
      P('chest', 1000, 520, { k: 'chest', id: 'j_chest' }), P('chest', 300, 1120, { k: 'chest', id: 'j_chest2' }),
    ],
  };
  scatter(jungle, ['jtree', 'banana', 'jtree', 'banana'], 16, 45, 230);
  scatter(jungle, ['jflower'], 30, 46);

  // ── 별빛 언덕 (이야기 5화) ──
  const night = {
    id: 'night', name: '별빛 언덕', music: 'title', w: 2400, h: 1600, walk: [40, 330, 2180, 1270], spawn: [330, 770],
    noFlies: true, motes: 30, mote: '210,255,150',
    ground: {
      type: 'grass',
      paths: [{ pts: [[-40, 800], [400, 750], [800, 780], [900, 900], [1100, 980], [1300, 960], [1450, 820], [1550, 700], [1650, 620]], w: 150 }],
      plazas: [{ x: 1820, y: 540, r: 260, soft: true }],
    },
    blocks: [[0, 330, 220, 380], [0, 1150, 300, 1280]],
    stars: [[480, 760], [760, 780], [950, 930], [1200, 980], [1420, 860], [1560, 700], [1100, 560], [500, 1050], [900, 1180], [1700, 1050], [2050, 1000], [350, 480]],
    exits: [],
    ents: [
      { k: 'portal', id: 'night_portal', x: 170, y: 770, name: '집으로 가는 포탈' },
      { k: 'npc', id: 'star', x: 1780, y: 560, opt: true, name: '아기 별', emoji: '🌟', voice: 'rabbit', h: 110, lines: ['반짝… 반짝… 훌쩍…'] },
      N('moonrabbit', 1180, 850, { name: '달토끼', emoji: '🐇', voice: 'turtle', h: 180, lines: ['나는 달에서 떡방아를 찧다가 잠깐 내려왔단다.'] }),
      N('cloudsheep', 620, 560, { name: '구름 양', emoji: '🐑', voice: 'rabbit', h: 130, wander: 60, lines: ['메에~ 나는 폭신폭신 구름 양이야.'] }),
      N('hedgehog', 560, 1080, { name: '고슴도치', emoji: '🦔', voice: 'squirrel', h: 100, lines: ['쉿! 반딧불이들이 코 자고 있어.'] }),
      P('telescope', 2020, 700, { id: 'telescope', act: '🔭', name: '망원경', line: '망원경이에요. 별이 아주 크게 보여요.' }),
      P('ladder', 1900, 470, { id: 'ladder', opt: true, act: '🪜', name: '구름 사다리', line: '구름까지 닿는 긴 사다리예요.' }),
      P('nlamp', 700, 680), P('nlamp', 1380, 1060),
      P('chest', 1500, 1180, { k: 'chest', id: 'n_chest' }), P('chest', 850, 430, { k: 'chest', id: 'n_chest2' }),
    ],
  };
  scatter(night, ['ntree', 'glowshroom', 'ntree', 'glowshroom'], 16, 51, 230);

  window.MAPS = { KIND, rng, distToLine, maps: { room, village, forest, dino, sea, jungle, night } };
})();
