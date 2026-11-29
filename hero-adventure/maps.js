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

  window.MAPS = { KIND, rng, distToLine, maps: { room, village, forest } };
})();
