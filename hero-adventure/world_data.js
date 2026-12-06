/* 걸어 다니는 마을의 지도(자료) — 어디에 길·광장·개울·밭이 있고, 무엇이 어느 자리에 서는지.
   world.js 는 걷기·그리기만 하고, village.js 가 이 자료와 저장된 것(지은 것·심은 것)을 합쳐 세울 것을 정한다.

   자(단위): 주인공 키가 150. 한 곳(area)은 { id, name, w, h, walk:[x0,y0,x1,y1](걸을 수 있는 테두리), ground, blocks, exits }.
   ground = { base, paths:[{pts,w,type}], plazas:[{x,y,r}], rivers:[{pts,w}], bridges:[{x,y,w,h,broken}], soil:[{x,y,w,h}], ponds, fences:[점들] }
   자리(LOTS) = 건물·시설이 서는 발밑 가운데 [x, y]. 새 시설은 여기에 자리를 하나 더하면 된다(village_data.js 의 SITES 와 같은 id).
   주민(FOLK) = 서 있는 곳과 어슬렁거리는 너비, 지나갈 때 건네는 인사.
   새 곳(숲·강가…)은 AREAS 에 함수를 하나 더하고 village.js 의 buildEnts 에 세울 것을 적는다. */
(function () {
  'use strict';
  const EP = (id) => `assets/ep1/${id}.webp`;
  const V = (id) => `assets/village/${id}.webp`;
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)); return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
  const lineY = (pts, x) => { for (let i = 0; i < pts.length - 1; i++) if (x >= pts[i][0] && x <= pts[i + 1][0]) { const t = (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0] || 1); return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t; } return pts[pts.length - 1][1]; };

  // 나무·덤불·꽃·돌을 빈 땅에 뿌린다(길·광장·밭·개울·건물 자리는 비운다). 같은 씨앗이면 늘 같은 자리
  const KINDS = {
    tree_a: { src: EP('prop_tree_a'), h: 270, r: 26 }, tree_b: { src: EP('prop_tree_b'), h: 300, r: 24 }, tree_c: { src: EP('prop_tree_c'), h: 260, r: 26 }, persimmon: { src: EP('prop_persimmon'), h: 240, r: 24 },
    bush: { src: EP('prop_bush'), h: 86, r: 30 }, berry: { src: EP('prop_bush_berry'), h: 84, r: 28 }, rock: { src: EP('prop_rock'), h: 66, r: 28 }, stump: { src: EP('prop_stump'), h: 58, r: 26 },
    flowers: { src: EP('prop_flowers'), h: 52 }, mushroom: { src: EP('prop_mushroom'), h: 46 }, log: { src: EP('prop_log'), h: 56, r: 26 },
  };
  function scatter(area, seed, list, keep) {
    const R = rng(seed), g = area.ground, out = [], w = area.walk;
    const free = (x, y, pad, tall, groundOnly) => {
      // 큰 나무는 제 뒤(위쪽)를 가린다 — 길이나 건물·주민 자리를 가리는 곳에는 심지 않는다
      if (tall) for (const dx of [-100, 0, 100]) for (const dy of [70, 160, 250]) if (!free(x + dx, y - dy, 0, false, true)) return false;
      if ((g.paths || []).some((p) => p.pts.some((a, i) => i && segDist(x, y, p.pts[i - 1][0], p.pts[i - 1][1], a[0], a[1]) < p.w / 2 + pad))) return false;
      if ((g.plazas || []).some((p) => Math.hypot(x - p.x, (y - p.y) / 0.72) < p.r + pad + 30)) return false;
      if ((g.rivers || []).some((r) => Math.abs(y - lineY(r.pts, x)) < r.w / 2 + pad + 40)) return false;
      if ((g.soil || []).some((s) => x > s.x - pad && x < s.x + s.w + pad && y > s.y - pad && y < s.y + s.h + pad + 60)) return false;
      if ((g.ponds || []).some((p) => Math.hypot((x - p.x) / (p.rx + pad + 30), (y - p.y) / (p.ry + pad + 30)) < 1)) return false;
      if ((keep || []).some((k) => x > k[0] - pad && x < k[2] + pad && y > k[1] - pad && y < k[3] + pad + 40)) return false;
      if (!groundOnly && out.some((o) => Math.hypot(o.x - x, o.y - y) < 90 + pad * 0.5)) return false;
      return true;
    };
    list.forEach(([kind, n]) => {
      const k = KINDS[kind], pad = k.h > 200 ? 70 : 34;
      for (let i = 0, tries = 0; i < n && tries < n * 40; tries++) {
        const x = w[0] + 30 + R() * (w[2] - w[0] - 60), y = w[1] + 40 + R() * (w[3] - w[1] - 60);
        if (!free(x, y, pad, k.h > 200)) continue;
        out.push({ x: Math.round(x), y: Math.round(y), h: Math.round(k.h * (0.88 + R() * 0.26)), src: k.src, col: k.r ? { r: k.r } : null, face: R() < 0.5 ? -1 : 1, deco: 1 });
        i++;
      }
    });
    return out;
  }
  /** 개울을 건너지 못하게 막는 칸들. gap = [x0, x1] 은 다리가 놓인 곳(비운다) */
  function riverBlocks(r, w, gap) {
    const out = [];
    for (let x = 0; x < w; x += 40) {
      if (gap && x + 40 > gap[0] && x < gap[1]) continue;
      const y = lineY(r.pts, x + 20);
      out.push([x, y - r.w / 2 + 8, x + 40, y + r.w / 2 - 8]);
    }
    return out;
  }
  // 마을 밖의 곳이 열리는 마을 단계. 계절(가을·겨울)에는 땅 빛깔이 바뀐다
  const GATES = { forest: 2, river: 3, hill: 4, beach: 5 };
  const seasonal = (base, s) => (s === 'winter' ? 'snowy' : s === 'fall' ? 'autumn' : base);
  const lot = (L, pad) => Object.values(L).map(([x, y]) => [x - pad, y - pad * 1.5, x + pad, y + 60]);

  // ── 마을 ──────────────────────────────────────────────────
  const LOTS = {
    house: [900, 690], bank: [1800, 420], bookshop: [1340, 668], bakery: [2330, 668], library: [2740, 660], wisetree: [3330, 640], board: [2120, 850],
    fountain: [1800, 1205], well: [1548, 1178], market: [2520, 1058], fruitshop: [3270, 1050],
    rabbithouse: [600, 1490], garden: [1030, 1496], flowerbed: [1420, 1500], party: [2200, 1496], playground: [2640, 1490], shelter: [3090, 1488],
    park: [2420, 2260], bridge: [1800, 1806],
    // 일터와 그 밖의 시설(처음부터 서 있다)
    post: [560, 1046], fire: [430, 700], pgGate: [290, 1500], works: [1500, 856], podium: [1800, 968], school: [640, 2262], museum: [1060, 2262], juice: [1460, 2262], depot: [2800, 2262], clinic: [3160, 2262],
  };
  const FOLK = {
    // by = 하루의 때에 따라 가 있는 곳(0 아침 · 2 저녁). 아침에는 물을 긷고 길을 쓸고, 저녁에는 광장에 모인다. 길과 광장 위라 나무에 가리지 않는다
    gran: { area: 'village', at: [1470, 1345], wander: 60, hi: '어서 와요!', by: { 0: [1570, 1300], 2: [1640, 1330] } },
    gramp: { area: 'village', at: [2090, 1370], wander: 150, hi: '허허, 왔구나!', by: { 0: [1100, 1150], 2: [1960, 1330] } },
    tori: { area: 'village', at: [800, 1640], wander: 170, hi: '안녕, 친구!', by: { 0: [900, 1010], 2: [1800, 1420] } },
    baker: { area: 'village', at: [2500, 730], wander: 50, hi: '빵 냄새 좋지요?', by: { 2: [2060, 1190] } },
    owl: { area: 'village', at: [3160, 730], wander: 40, hi: '부엉, 반가워요!', by: { 2: [3000, 1000] } },
    trader: { area: 'village', at: [2690, 1096], wander: 40, hi: '어서 오세요!', by: { 0: [2900, 1150] } },
    farmer: { area: 'farm', at: [1870, 770], wander: 110, hi: '오늘도 왔네요!' },
  };
  const RIVER = { pts: [[0, 1930], [600, 1900], [1200, 1944], [1800, 1920], [2400, 1950], [3000, 1910], [3600, 1940]], w: 150 };
  let villageDeco = null;
  function village(st) {
    const a = {
      id: 'village', rev: `${st.bridge ? 'b' : 'a'}${st.season || ''}`, name: '마을', w: 3600, h: 2400, walk: [40, 170, 3560, 2350],
      ground: {
        base: seasonal('grass', st.season),
        rivers: [RIVER],
        paths: [
          { pts: [[0, 1150], [3600, 1150]], w: 118 }, { pts: [[900, 730], [3180, 730]], w: 100 }, { pts: [[1800, 470], [1800, 1826]], w: 110 }, { pts: [[1800, 2030], [1800, 2400]], w: 110 },
          { pts: [[900, 730], [900, 1150]], w: 92 }, { pts: [[3000, 730], [3000, 1150]], w: 92 }, { pts: [[230, 1570], [3140, 1570]], w: 92 }, { pts: [[560, 2316], [3600, 2316]], w: 84 },
        ],
        bridges: [{ x: 1735, y: 1812, w: 130, h: 218, broken: !st.bridge }],
        plazas: [{ x: 1800, y: 1150, r: 330 }],
      },
      blocks: riverBlocks(RIVER, 3600, st.bridge ? [1716, 1884] : null),
      exits: [{ x: 0, y: 1040, w: 78, h: 220, to: 'farm', at: [2740, 850] }]
        .concat(st.lv >= GATES.forest ? [{ x: 3522, y: 1040, w: 78, h: 220, to: 'forest', at: [200, 900] }] : [])
        .concat(st.lv >= GATES.river ? [{ x: 3522, y: 2230, w: 78, h: 170, to: 'river', at: [200, 640] }] : []),
    };
    if (!villageDeco) villageDeco = scatter(a, 77, [['tree_a', 22], ['tree_b', 20], ['tree_c', 18], ['persimmon', 6], ['bush', 22], ['berry', 8], ['rock', 12], ['stump', 5], ['flowers', 46], ['mushroom', 8], ['log', 4]], lot(LOTS, 210).concat(Object.values(FOLK).filter((f) => f.area === 'village').map((f) => [f.at[0] - f.wander - 60, f.at[1] - f.wander - 40, f.at[0] + f.wander + 60, f.at[1] + f.wander])));
    a.deco = villageDeco.concat([
      ...[[1528, 990], [2072, 990], [1540, 1352], [2060, 1352], [1180, 800], [2060, 800], [2620, 800], [690, 1220], [2400, 1222], [3200, 1222], [1722, 1700], [1100, 1640], [2440, 1640], [1880, 2130]].map(([x, y]) => ({ x, y, h: 190, src: V('prop_lamp'), col: { r: 12 }, glow: 230, glowY: 0.86, deco: 1 })),
      { x: 2010, y: 1030, h: 84, src: V('prop_bench'), col: { box: [80, 26] }, deco: 1 }, { x: 1560, y: 1392, h: 84, src: V('prop_bench'), col: { box: [80, 26] }, deco: 1 }, { x: 2560, y: 2290, h: 84, src: V('prop_bench'), col: { box: [80, 26] }, deco: 1 },
      { x: 3030, y: 1260, h: 110, src: V('prop_stallcrate'), col: { r: 30 }, deco: 1 }, { x: 2380, y: 1070, h: 100, src: V('prop_stallcrate'), col: { r: 28 }, deco: 1 },
      { x: 760, y: 720, h: 96, src: EP('prop_jars'), col: { r: 34 }, deco: 1 }, { x: 1050, y: 640, h: 110, src: EP('prop_haystack'), col: { r: 36 }, deco: 1 },
    ]);
    return a;
  }

  // ── 농장(밭 · 창고 · 목장) ─────────────────────────────────
  const PLOTS = Array.from({ length: 8 }, (_, i) => ({ x: 520 + (i % 4) * 310, y: i < 4 ? 480 : 730, w: 262, d: 164 }))
    .concat(Array.from({ length: 4 }, (_, i) => ({ x: 2520 + (i % 2) * 290, y: i < 2 ? 380 : 600, w: 262, d: 164 }))); // 9~12번째: 도구점에서 넓힌 새 밭(동쪽)
  const PEN = [480, 1050, 1720, 1590], GATE = [1030, 1170]; // 목장 울타리(x0,y0,x1,y1)와 문(x0,x1)
  const FARM = {
    pump: [1800, 520], warehouse: [2170, 640], scarecrow: [1700, 330], barn: [1990, 1300], trough: [700, 1180], hive: [1560, 1200], cart: [2480, 760], gate: [2690, 912], mart: [2520, 430],
    animals: { chicken: [900, 1340, 150], cow: [1340, 1400, 170], sheep: [1090, 1490, 140], bee: [1560, 1200, 0] },
  };
  let farmDeco = null;
  function farm(st) {
    const [x0, y0, x1, y1] = PEN;
    const a = {
      id: 'farm', rev: `${st.ranch ? 'r' : 'l'}${st.season || ''}`, name: '농장', w: 3000, h: 1700, walk: [40, 170, 2960, 1650],
      ground: {
        base: seasonal('meadow', st.season),
        soil: [{ x: 350, y: 270, w: 1280, h: 510 }, { x: x0 + 20, y: y0 + 20, w: x1 - x0 - 40, h: y1 - y0 - 40, color: '#b7dd7c', edge: 'rgba(90,150,60,.25)', r: 40 }],
        ponds: [{ x: 2520, y: 1400, rx: 230, ry: 118 }],
        paths: [{ pts: [[3000, 850], [0, 850]], w: 112 }, { pts: [[2170, 850], [2170, 690]], w: 84 }, { pts: [[1100, 850], [1100, 1060]], w: 84 }, { pts: [[1100, 960], [1990, 960], [1990, 1300]], w: 76 }],
        fences: [[[x0, y0], [GATE[0], y0]], [[GATE[1], y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]], [[350, 262], [1630, 262]]],
      },
      blocks: [[x0, y0 - 18, GATE[0], y0 + 4], [GATE[1], y0 - 18, x1, y0 + 4], [x1 - 6, y0, x1 + 6, y1], [x0, y1 - 18, x1, y1 + 4], [x0 - 6, y0, x0 + 6, y1], [350, 244, 1630, 266], [2320, 1310, 2720, 1490]]
        .concat(st.ranch ? [] : [[GATE[0], y0 - 18, GATE[1], y0 + 4]]),
      exits: [{ x: 2922, y: 730, w: 78, h: 240, to: 'village', at: [200, 1150] }].concat(st.lv >= GATES.hill ? [{ x: 0, y: 740, w: 78, h: 220, to: 'hill', at: [2200, 800] }] : []),
    };
    if (!farmDeco) farmDeco = scatter(a, 31, [['tree_a', 12], ['tree_b', 12], ['tree_c', 10], ['persimmon', 4], ['bush', 14], ['berry', 6], ['rock', 8], ['stump', 4], ['flowers', 30], ['mushroom', 6], ['log', 3]],
      [[x0 - 60, y0 - 80, x1 + 60, y1 + 40]].concat(lot({ a: FARM.pump, b: FARM.warehouse, c: FARM.scarecrow, d: FARM.barn, e: FARM.cart, f: FARM.gate, g: FARM.mart }, 200)));
    a.deco = farmDeco.concat([
      { x: FARM.gate[0], y: FARM.gate[1], h: 250, src: V('prop_gate'), deco: 1, noShadow: 1 },
      { x: FARM.cart[0], y: FARM.cart[1], h: 120, src: V('prop_haycart'), col: { box: [100, 30] }, deco: 1 },
      { x: 2330, y: 700, h: 110, src: EP('prop_haystack'), col: { r: 36 }, deco: 1 }, { x: 250, y: 700, h: 110, src: EP('prop_haystack'), col: { r: 36 }, deco: 1 },
      ...[[2060, 800], [1240, 930], [2790, 780]].map(([x, y]) => ({ x, y, h: 190, src: V('prop_lamp'), col: { r: 12 }, glow: 230, glowY: 0.86, deco: 1 })),
    ]);
    return a;
  }

  // ── 마을 밖: 숲(곤충·꽃) · 강가(낚시) · 언덕(풍차·발전소) · 바닷가(조개) ──
  // SPOTS = 날마다 무언가 나타나는 자리. PLACE = 그곳에 서는 것의 자리
  const SPOTS = {
    bug: [[420, 520], [980, 460], [1500, 560], [2140, 480], [640, 1260], [1180, 1380], [2300, 1100], [1560, 1160]],
    flower: [[300, 1100], [860, 1080], [1380, 720], [1760, 1040], [2240, 760], [520, 760], [1000, 1520], [2380, 1480]],
    sea: [[400, 780], [820, 700], [1240, 820], [1650, 730], [2050, 800], [1000, 430], [1900, 460], [560, 480]],
  };
  const PLACE = { dock: [1300, 990], mill: [1200, 560], power: [640, 1010], guide: [520, 830] };
  const spotKeep = (pts, pad) => pts.map(([x, y]) => [x - pad, y - pad, x + pad, y + pad]);
  let forestDeco = null, riverDeco = null, hillDeco = null, beachDeco = null;
  function forest(st) {
    const a = {
      id: 'forest', rev: st.season || '', name: '숲', w: 2600, h: 1700, walk: [40, 170, 2560, 1650],
      ground: { base: seasonal('forest', st.season), paths: [{ pts: [[0, 900], [700, 860], [1300, 980], [1900, 820], [2600, 880]], w: 96 }, { pts: [[1300, 980], [1240, 1500]], w: 70 }], ponds: [{ x: 1960, y: 1340, rx: 220, ry: 110 }] },
      blocks: [[1770, 1250, 2150, 1430]],
      exits: [{ x: 0, y: 790, w: 78, h: 220, to: 'village', at: [3440, 1150] }],
    };
    if (!forestDeco) forestDeco = scatter(a, 505, [['tree_a', 34], ['tree_b', 34], ['tree_c', 30], ['bush', 22], ['berry', 10], ['rock', 10], ['stump', 8], ['mushroom', 16], ['log', 8], ['flowers', 20]], spotKeep(SPOTS.bug.concat(SPOTS.flower), 110).concat([[380, 700, 660, 860]]));
    a.deco = forestDeco.concat([{ x: 1240, y: 1540, h: 84, src: V('prop_bench'), col: { box: [80, 26] }, deco: 1 }, ...[[760, 800], [1860, 760]].map(([x, y]) => ({ x, y, h: 190, src: V('prop_lamp'), col: { r: 12 }, glow: 230, glowY: 0.86, deco: 1 }))]);
    return a;
  }
  const RIVER2 = { pts: [[0, 1190], [900, 1160], [1700, 1210], [2600, 1170]], w: 420 };
  function river(st) {
    const a = {
      id: 'river', rev: `${st.lv >= GATES.beach ? 'o' : 'c'}${st.season || ''}`, name: '강가', w: 2600, h: 1500, walk: [40, 170, 2560, 990],
      ground: { base: seasonal('meadow', st.season), rivers: [RIVER2], paths: [{ pts: [[0, 640], [2600, 640]], w: 100 }, { pts: [[1300, 640], [1300, 940]], w: 80 }] },
      blocks: riverBlocks(RIVER2, 2600, null),
      exits: [{ x: 0, y: 530, w: 78, h: 220, to: 'village', at: [3440, 2316] }].concat(st.lv >= GATES.beach ? [{ x: 2522, y: 530, w: 78, h: 220, to: 'beach', at: [200, 640] }] : []),
    };
    if (!riverDeco) riverDeco = scatter(a, 909, [['tree_a', 8], ['tree_b', 8], ['tree_c', 8], ['bush', 12], ['rock', 12], ['flowers', 26], ['log', 3]], [[1100, 700, 1500, 1000]]);
    a.deco = riverDeco.concat([{ x: 1760, y: 1190, h: 120, src: V('prop_boat'), deco: 1, noShadow: 1 }, { x: 1080, y: 720, h: 84, src: V('prop_bench'), col: { box: [80, 26] }, deco: 1 }, { x: 1440, y: 700, h: 190, src: V('prop_lamp'), col: { r: 12 }, glow: 230, glowY: 0.86, deco: 1 }]);
    return a;
  }
  function hill(st) {
    const a = {
      id: 'hill', rev: st.season || '', name: '언덕', w: 2400, h: 1500, walk: [40, 170, 2360, 1450],
      ground: { base: seasonal('meadow', st.season), paths: [{ pts: [[2400, 800], [1200, 800], [1200, 600]], w: 100 }, { pts: [[1200, 800], [640, 1060]], w: 84 }] },
      blocks: [],
      exits: [{ x: 2322, y: 690, w: 78, h: 220, to: 'farm', at: [160, 850] }],
    };
    if (!hillDeco) hillDeco = scatter(a, 1203, [['tree_a', 8], ['tree_b', 8], ['tree_c', 8], ['persimmon', 5], ['bush', 12], ['rock', 12], ['flowers', 50], ['stump', 3]], lot({ a: PLACE.mill, b: PLACE.power }, 260));
    a.deco = hillDeco.concat([{ x: 1500, y: 880, h: 84, src: V('prop_bench'), col: { box: [80, 26] }, deco: 1 }, { x: 1900, y: 740, h: 190, src: V('prop_lamp'), col: { r: 12 }, glow: 230, glowY: 0.86, deco: 1 }]);
    return a;
  }
  const SEA = { pts: [[0, 1160], [2400, 1160]], w: 500 };
  function beach() {
    const a = {
      id: 'beach', rev: '', name: '바닷가', w: 2400, h: 1400, walk: [40, 170, 2360, 900],
      ground: { base: 'sand', rivers: [SEA], paths: [{ pts: [[0, 640], [700, 640]], w: 90 }] },
      blocks: riverBlocks(SEA, 2400, null),
      exits: [{ x: 0, y: 530, w: 78, h: 220, to: 'river', at: [2440, 640] }],
    };
    if (!beachDeco) beachDeco = scatter(a, 77001, [['rock', 14], ['log', 5], ['bush', 6]], spotKeep(SPOTS.sea, 90).concat([[560, 300, 900, 560]]));
    a.deco = beachDeco.concat([{ x: 1320, y: 560, h: 230, src: V('prop_parasol'), col: { r: 14 }, deco: 1 }, { x: 1980, y: 1040, h: 130, src: V('prop_boat'), deco: 1, noShadow: 1 }]);
    return a;
  }

  // ── 놀이터(마을 서쪽 아래, 무지개 문으로 들어간다) ──────────────
  // 기구가 서는 자리(발밑 가운데). 깔개(soil)는 기구 밑의 푹신한 안전 바닥, 모래밭은 나무 테두리
  const PG = {
    gate: [170, 650], sign: [420, 640], guard: [600, 700], swing: [880, 580], slide: [1470, 590], seesaw: [2080, 600],
    horse: [470, 1130], spinner: [900, 1170], sand: [1240, 1000, 520, 300], bars: [2130, 1150], gym: [1040, 1560], fountain: [1560, 900], tap: [1790, 900],
    bench: [2420, 880], bin: [1850, 1270], pal: [1700, 1540], out: [60, 770],
    hang: [[700, 880], [1150, 860], [1950, 880], [1500, 1400], [2300, 1420], [640, 1420], [1130, 720], [1700, 720], [2330, 720]], // 친구들이 쉬며 서 있는 곳
  };
  let pgDeco = null;
  function playground(st) {
    const mat = (x, y, w, h, color) => ({ x, y, w, h, color, edge: 'rgba(90,70,60,.18)', r: 44 });
    const a = {
      id: 'playground', rev: st.season || '', name: '놀이터', w: 2600, h: 1700, walk: [40, 290, 2530, 1650],
      ground: {
        base: seasonal('meadow', st.season),
        paths: [{ pts: [[0, 770], [2460, 770]], w: 104, type: 'stone' }, { pts: [[1500, 770], [1500, 1000]], w: 84, type: 'stone' }],
        soil: [mat(640, 420, 480, 230, '#f4b6a6'), mat(1230, 420, 500, 240, '#a9d8f2'), mat(1850, 470, 460, 190, '#f7e19a'), mat(340, 1010, 260, 170, '#c9e6a8'), mat(730, 1040, 340, 190, '#f9c9dc'),
          mat(1880, 960, 500, 250, '#c8c2f0'), mat(840, 1340, 400, 280, '#ffd3a1'), { x: PG.sand[0], y: PG.sand[1], w: PG.sand[2], h: PG.sand[3], color: '#f6e6b4', edge: '#b98552', r: 30 }],
        fences: [[[60, 560], [60, 250], [2540, 250], [2540, 1672], [60, 1672], [60, 980]]],
      },
      blocks: [],
      exits: [{ x: 0, y: 660, w: 70, h: 220, to: 'village', at: [330, 1600] }],
    };
    if (!pgDeco) pgDeco = scatter(a, 4242, [['bush', 9], ['flowers', 34]], PG.hang.concat([PG.gate, PG.sign, PG.guard, PG.fountain, PG.tap, PG.bench, PG.bin, PG.pal]).map(([x, y]) => [x - 130, y - 150, x + 130, y + 60]))
      .concat([150, 420, 700, 1010, 1300, 1620, 1900, 2200, 2470].map((x, i) => ({ x, y: 236 - (i % 2) * 14, h: 250 + (i % 3) * 22, src: EP(['prop_tree_a', 'prop_tree_b', 'prop_tree_c'][i % 3]), deco: 1 })));
    a.deco = pgDeco.concat([
      ...[[330, 880], [1300, 880], [2400, 700], [430, 1630], [1900, 1600]].map(([x, y]) => ({ x, y, h: 190, src: V('prop_lamp'), col: { r: 12 }, glow: 230, glowY: 0.86, deco: 1 })),
      { x: 300, y: 1560, h: 250, src: EP('prop_tree_a'), col: { r: 24 }, deco: 1 }, { x: 2440, y: 1560, h: 270, src: EP('prop_tree_b'), col: { r: 24 }, deco: 1 }, { x: 2440, y: 480, h: 250, src: EP('prop_tree_c'), col: { r: 24 }, deco: 1 }, { x: 1730, y: 1620, h: 80, src: EP('prop_bush'), deco: 1 },
    ]);
    return a;
  }

  window.WorldData = { seasonal, PG, AREAS: { village, farm, forest, river, hill, beach, playground }, LOTS, FOLK, PLOTS, FARM, PEN, GATE, GATES, SPOTS, PLACE, EP, V };
})();
