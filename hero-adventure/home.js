/* 우리 집 — 문으로 들어가 직접 걸어 다니는 집 안과, 마을에서 보이는 집 밖.
   집 안: 침실 · 부엌 · 욕실 · 미술방 · 거실 · 단짝 방이 문으로 이어지고, 현관을 나서면 마당이다.
          창밖은 지금 시각과 날씨 그대로 보이고, 밤에는 등이 따뜻하게 켜진다.
          자고 · 먹고 · 요리하고 · 씻고 · 정리하고 · 물 주고 · 책 읽고 · 그리고 · 단짝 밥 주고 · 손님을 부른다(생활 습관).
   꾸미기: 가구를 아무 데나 놓고(끌어서 옮기기 · 돌리기 · 넣어 두기 · 되돌리기), 방마다 벽지 · 바닥 · 커튼을 고른다. 산 것은 없어지지 않는다.
   집 밖: 집 모양 · 지붕 · 벽 · 문 빛깔, 창가 꾸밈, 울타리, 굴뚝, 길, 문패, 마당(꽃밭 · 감나무 · 평상 · 장독대 · 그네)을 고르면 마을에서 그대로 보인다.
   땅 그리기 · 걷기는 world.js, 저장 · 말하기 · 별 쓰기는 village.js 가 넘겨준 것(C)을 쓴다.
   저장: save.town.home = { v, items:[{k,f,x,y,fl}], paper{방:벽지}, floor{방:바닥}, curt{방:커튼}, has{벽지·바닥·커튼·집밖:1}, ext{…}, day{오늘 한 일}, n{모두 몇 번}, meals{요리:개수}, safe{약속:[스스로,도움]} }
   새 가구는 NEW_FURN 에 한 줄(그림은 tools/village_art.py), 새 벽지 · 바닥은 PAPER · FLOOR 에 한 줄. */
(function () {
  'use strict';
  let C = null;
  const AW = 2400, AH = 1780, CAP = 40, WALL = 200;
  const $ = (q) => document.querySelector(q);

  // ── 방 ── x0~x1 · y0~y1 은 걸을 수 있는 바닥. 벽은 바닥 위쪽으로 WALL 만큼 서 있다
  const ROOMS = [
    { id: 'bed', name: '침실', icon: '🛏️', x0: 80, x1: 760, y0: 320, y1: 720, lv: 1, paper: 'w_sky', floor: 'f_wood', win: [420] },
    { id: 'kitchen', name: '부엌', icon: '🍳', x0: 800, x1: 1560, y0: 320, y1: 720, lv: 1, paper: 'w_tile', floor: 'f_check', win: [1470] },
    { id: 'bath', name: '욕실', icon: '🛁', x0: 1600, x1: 2320, y0: 320, y1: 720, lv: 1, paper: 'w_tile', floor: 'f_tile', win: [1960] },
    { id: 'art', name: '미술방', icon: '🎨', x0: 80, x1: 680, y0: 960, y1: 1360, lv: 3, paper: 'w_cream', floor: 'f_wood', win: [200] },
    { id: 'living', name: '거실', icon: '🛋️', x0: 720, x1: 1680, y0: 960, y1: 1360, lv: 1, paper: 'w_cream', floor: 'f_wood', win: [880, 1540] },
    { id: 'pet', name: '단짝 방', icon: '🐾', x0: 1720, x1: 2320, y0: 960, y1: 1360, lv: 3, paper: 'w_mint', floor: 'f_wood', win: [2020] },
    { id: 'yard', name: '마당', icon: '🌻', x0: 80, x1: 2320, y0: 1400, y1: 1730, lv: 1, out: 1 },
    // 2층(집 고치기로 올린다): 계단으로 오르내린다. up = 몇 번째 공사로 열리는가
    { id: 'hall2', name: '2층 복도', icon: '🪜', x0: 2560, x1: 3080, y0: 320, y1: 720, up: 2, paper: 'w_cream', floor: 'f_wood', win: [2900] },
    { id: 'study', name: '공부방', icon: '📚', x0: 3120, x1: 3640, y0: 320, y1: 720, up: 2, paper: 'w_sky', floor: 'f_wood', win: [3380] },
    { id: 'play', name: '단짝 놀이방', icon: '🧸', x0: 2560, x1: 3080, y0: 960, y1: 1360, up: 2, paper: 'w_mint', floor: 'f_wood', win: [2720] },
    { id: 'attic', name: '다락방', icon: '🔭', x0: 3120, x1: 3640, y0: 960, y1: 1360, up: 3, paper: 'w_wood', floor: 'f_wood', win: [3380] },
  ];
  const ROOM = {}; ROOMS.forEach((r) => { ROOM[r.id] = r; });
  const INDOOR = ROOMS.filter((r) => !r.out);
  // 문: v = 옆 벽에 난 문(x 에서 40 두께), h = 위아래 벽에 난 문
  const DOORS = [
    { v: 1, x: 760, y0: 520, y1: 680, a: 'bed', b: 'kitchen' }, { v: 1, x: 1560, y0: 520, y1: 680, a: 'kitchen', b: 'bath' },
    { v: 1, x: 680, y0: 1160, y1: 1320, a: 'art', b: 'living' }, { v: 1, x: 1680, y0: 1160, y1: 1320, a: 'living', b: 'pet' },
    { x0: 1120, x1: 1280, y0: 720, y1: 960, a: 'kitchen', b: 'living' }, { x0: 1120, x1: 1280, y0: 1360, y1: 1400, a: 'living', b: 'yard', front: 1 },
    { v: 1, x: 3080, y0: 520, y1: 680, a: 'hall2', b: 'study' }, { x0: 2740, x1: 2900, y0: 720, y1: 960, a: 'hall2', b: 'play' }, { v: 1, x: 3080, y0: 1160, y1: 1320, a: 'play', b: 'attic' },
  ];
  const up = () => (C && C.T().home && C.T().home.up) || 0; // 집 고치기(별로 하는 공사) 몇 번째까지 했나: 1 넓은 집 · 2 이층 · 3 다락방
  const open = (r) => { const R = ROOM[r] || r; return R.up ? up() >= R.up : C.level() >= R.lv || up() >= 1; };
  const AW2 = 3720, areaW = () => (up() >= 2 ? AW2 : AW);
  // 집 고치기: 차례대로 한다. 집이 넓어지고 → 2층이 올라가고 → 다락방이 생긴다
  const UPS = [
    { n: 1, name: '넓은 집으로 고치기', icon: '🏠', star: 300, open: '미술방과 단짝 방 · 초가집과 기와집 모양', steps: ['줄자로 넓힐 땅을 재요', '설계도를 그려요', '주춧돌을 놓고 기둥을 세워요', '벽을 쌓고 창문을 달아요', '지붕을 덮어요'] },
    { n: 2, name: '이층 올리기', icon: '🪜', star: 600, open: '계단 · 2층 복도 · 공부방 · 단짝 놀이방 · 이층집 모양', steps: ['튼튼한지 기둥과 벽을 살펴요', '2층 바닥 들보를 얹어요', '계단을 놓고 난간을 달아요', '2층 벽과 창문을 세워요', '새 지붕을 덮어요'] },
    { n: 3, name: '다락방 만들기', icon: '🔭', star: 300, open: '다락방(망원경 · 추억 상자)', steps: ['지붕 밑 공간을 재요', '사다리 계단을 놓아요', '바닥에 나무판을 깔아요', '하늘을 보는 지붕 창을 달아요'] },
  ];
  const roomAt = (x, y) => ROOMS.find((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 - 6 && y <= r.y1 + 6);
  const heroRoom = () => { const p = C.W().hero(); return roomAt(p.x, p.y) || ROOMS.slice().sort((a, b) => Math.hypot((a.x0 + a.x1) / 2 - p.x, (a.y0 + a.y1) / 2 - p.y) - Math.hypot((b.x0 + b.x1) / 2 - p.x, (b.y0 + b.y1) / 2 - p.y))[0]; };

  // ── 벽지 · 바닥 · 커튼(그림 없이 무늬로 그린다) ── c = 빛깔들, k = 무늬
  const PAPER = [
    { id: 'w_cream', name: '크림색 벽', k: 'plain', c: ['#fbeed6', '#f1dcb8', '#e9cfa2'] },
    { id: 'w_sky', name: '하늘 줄무늬', k: 'stripe', c: ['#dff1fb', '#c5e4f6', '#a9d3ec'] },
    { id: 'w_tile', name: '하얀 타일', k: 'tile', c: ['#f6fbfd', '#cfe6ee', '#b9d9e4'] },
    { id: 'w_mint', name: '민트 물방울', k: 'dots', c: ['#dcf5e6', '#ffffff', '#b6e3c8'], star: 60 },
    { id: 'w_pink', name: '분홍 꽃무늬', k: 'flower', c: ['#ffe6ee', '#ff9fc0', '#ffc9da'], star: 80 },
    { id: 'w_lemon', name: '레몬 체크', k: 'check', c: ['#fff6c9', '#ffe88a', '#f3d667'], star: 70 },
    { id: 'w_wood', name: '나무 판자 벽', k: 'plank', c: ['#e2b98a', '#c99a68', '#b5844f'], star: 90 },
    { id: 'w_cloud', name: '구름 하늘', k: 'cloud', c: ['#bfe3fb', '#ffffff', '#9fcff0'], star: 100 },
    { id: 'w_hanji', name: '한지 창살', k: 'hanji', c: ['#f8f0dc', '#b48a5a', '#e6d7b6'], star: 110 },
    { id: 'w_forest', name: '숲속 나무', k: 'tree', c: ['#e3f3d2', '#7fc46a', '#b9dfa0'], star: 130 },
    { id: 'w_sea', name: '바다 물결', k: 'wave', c: ['#c8ecf7', '#5fb7de', '#9ad6ee'], star: 130 },
    { id: 'w_star', name: '밤하늘 별', k: 'star', c: ['#2b3470', '#ffe58a', '#3d4690'], star: 150 },
    { id: 'w_rainbow', name: '무지개 벽', k: 'rainbow', c: ['#fffdf4', '#ff8a8a', '#ffe9a8'], star: 180 },
  ];
  const FLOOR = [
    { id: 'f_wood', name: '나무 마루', k: 'wood', c: ['#e0b27a', '#c9965c', '#f0c894'] },
    { id: 'f_tile', name: '하늘 타일', k: 'tile', c: ['#e6f4f8', '#bfdfe9', '#ffffff'] },
    { id: 'f_check', name: '노랑 체크 바닥', k: 'check', c: ['#fff3c9', '#ffd98a', '#ffffff'] },
    { id: 'f_jang', name: '노란 장판', k: 'plain', c: ['#f3d88a', '#e6c56d', '#f9e6aa'], star: 50 },
    { id: 'f_dark', name: '짙은 나무 마루', k: 'wood', c: ['#a8743f', '#8a5a2c', '#bd8850'], star: 80 },
    { id: 'f_pink', name: '분홍 체크 바닥', k: 'check', c: ['#ffe9f0', '#ffbcd2', '#ffffff'], star: 90 },
    { id: 'f_grass', name: '초록 카펫', k: 'carpet', c: ['#9fd67c', '#86c463', '#b5e394'], star: 100 },
    { id: 'f_stone', name: '돌 바닥', k: 'stone', c: ['#d8d4c8', '#b9b3a2', '#ece8dc'], star: 110 },
    { id: 'f_sea', name: '바다 카펫', k: 'carpet', c: ['#7cc6e6', '#62b2d6', '#9ad8f2'], star: 120 },
    { id: 'f_star', name: '별 카펫', k: 'starf', c: ['#333d7c', '#ffe58a', '#3f4a92'], star: 150 },
  ];
  const CURT = [
    { id: 'c_yellow', name: '노란 커튼', c: ['#ffd95a', '#f0b92c'] }, { id: 'c_white', name: '하얀 커튼', c: ['#ffffff', '#dfe8ee'] },
    { id: 'c_blue', name: '파란 커튼', c: ['#7cc0f2', '#4e9bd8'], star: 50 }, { id: 'c_pink', name: '분홍 커튼', c: ['#ffa9c6', '#ee7fa6'], star: 50 },
    { id: 'c_green', name: '초록 커튼', c: ['#9ad67a', '#6dba52'], star: 50 }, { id: 'c_star', name: '별 커튼', c: ['#3a448c', '#262f6c'], star: 80, dots: '#ffe58a' },
  ];
  const byId = (list, id) => list.find((x) => x.id === id);

  // ── 가구 ── 예전 가구(village_data.js FURN · village_life.js ROOM_FURN)에 놓는 법을 붙이고, 새 가구를 더한다
  // kind: floor 바닥에 세운다 · wall 벽에 건다 · rug 바닥에 깐다.  h = 키(주인공이 150).  use = 다가가 쓰는 일.  glow = 밤에 켜지는 불빛
  const OLD = { // 자리(slot) → [놓는 법, 키, 옮겨 놓을 방, x, y, 갈래]
    window: ['wall', 120, 'bed', 620, 0, 'wall'], picture: ['wall', 96, 'bed', 200, 0, 'wall'], bed: ['floor', 160, 'bed', 250, 500, 'furn'], shelf: ['floor', 170, 'bed', 660, 420, 'furn'], desk: ['floor', 130, 'bed', 520, 430, 'furn'],
    lamp: ['floor', 180, 'bed', 120, 440, 'light'], plant: ['floor', 100, 'bed', 700, 660, 'furn'], rug: ['rug', 120, 'bed', 430, 640, 'light'],
    l_clock: ['wall', 100, 'living', 1380, 0, 'wall'], l_sofa: ['floor', 130, 'living', 1250, 1120, 'furn'], l_light: ['floor', 190, 'living', 1420, 1090, 'light'], l_table: ['floor', 86, 'living', 1250, 1240, 'furn'],
    l_shelf: ['floor', 170, 'living', 1050, 1060, 'furn'], l_rug: ['rug', 130, 'living', 1250, 1310, 'light'],
    y_tree: ['floor', 300, 'yard', 300, 1560, 'yard'], y_bird: ['floor', 190, 'yard', 560, 1540, 'yard'], y_bench: ['floor', 90, 'yard', 1700, 1540, 'yard'], y_swing: ['floor', 200, 'yard', 2080, 1600, 'yard'],
    y_pond: ['rug', 130, 'yard', 760, 1660, 'yard'], y_gate: ['floor', 250, 'yard', 1460, 1560, 'yard'],
    a_frame: ['wall', 100, 'art', 420, 0, 'wall'], a_shelf: ['wall', 90, 'art', 580, 0, 'wall'], a_table: ['floor', 120, 'art', 220, 1240, 'furn'], a_light: ['floor', 180, 'art', 620, 1080, 'light'], a_rug: ['rug', 120, 'art', 400, 1310, 'light'],
    p_house: ['floor', 160, 'pet', 1850, 1090, 'pet'], p_bed: ['floor', 70, 'pet', 2180, 1130, 'pet'], p_bowl: ['floor', 46, 'pet', 1900, 1270, 'pet'], p_toy: ['floor', 70, 'pet', 2220, 1300, 'pet'],
    p_tower: ['floor', 190, 'pet', 2260, 1090, 'pet'], p_rug: ['rug', 120, 'pet', 2040, 1320, 'pet'],
  };
  const NEW_FURN = [
    // 숲속
    { id: 'f_bed', name: '나뭇잎 침대', icon: '🍃', theme: '숲속', kind: 'floor', h: 160, cat: 'furn', use: 'sleep', star: 170 }, { id: 'f_chair', name: '그루터기 의자', icon: '🪵', theme: '숲속', kind: 'floor', h: 120, cat: 'furn', star: 110 },
    { id: 'f_lamp', name: '버섯 등', icon: '🍄', theme: '숲속', kind: 'floor', h: 170, cat: 'light', glow: 1, star: 90 }, { id: 'f_rug', name: '나뭇잎 깔개', icon: '🌿', theme: '숲속', kind: 'rug', h: 120, cat: 'light', star: 60 },
    // 바다
    { id: 's_bed', name: '돛단배 침대', icon: '⛵', theme: '바다', kind: 'floor', h: 160, cat: 'furn', use: 'sleep', star: 170 }, { id: 's_chair', name: '조개 의자', icon: '🐚', theme: '바다', kind: 'floor', h: 120, cat: 'furn', star: 120 },
    { id: 's_lamp', name: '등대 등', icon: '🗼', theme: '바다', kind: 'floor', h: 180, cat: 'light', glow: 1, star: 100 }, { id: 's_rug', name: '물결 깔개', icon: '🌊', theme: '바다', kind: 'rug', h: 120, cat: 'light', star: 60 },
    // 우주
    { id: 'u_bed', name: '로켓 침대', icon: '🚀', theme: '우주', kind: 'floor', h: 160, cat: 'furn', use: 'sleep', star: 180 }, { id: 'u_chair', name: '초승달 의자', icon: '🌙', theme: '우주', kind: 'floor', h: 130, cat: 'furn', star: 130 },
    { id: 'u_lamp', name: '행성 등', icon: '🪐', theme: '우주', kind: 'floor', h: 180, cat: 'light', glow: 1, star: 110 }, { id: 'u_rug', name: '별 모양 깔개', icon: '⭐', theme: '우주', kind: 'rug', h: 130, cat: 'light', star: 70 },
    // 한옥
    { id: 'h_bed', name: '색동 이불 침대', icon: '🛏️', theme: '한옥', kind: 'floor', h: 140, cat: 'furn', use: 'sleep', star: 160 }, { id: 'h_table', name: '소반 찻상', icon: '🍵', theme: '한옥', kind: 'floor', h: 90, cat: 'furn', star: 80 },
    { id: 'h_lamp', name: '청사초롱', icon: '🏮', theme: '한옥', kind: 'floor', h: 180, cat: 'light', glow: 1, star: 100 }, { id: 'h_chest', name: '반닫이', icon: '🧰', theme: '한옥', kind: 'floor', h: 130, cat: 'furn', star: 120 },
    { id: 'h_rug', name: '비단 방석', icon: '🟥', theme: '한옥', kind: 'rug', h: 90, cat: 'light', star: 50 },
    // 부엌 · 욕실
    { id: 'k_cupboard', name: '그릇장', icon: '🍽️', theme: '부엌', kind: 'floor', h: 190, cat: 'furn', star: 120 }, { id: 'k_fruit', name: '과일 바구니', icon: '🍎', theme: '부엌', kind: 'floor', h: 100, cat: 'furn', star: 50 },
    { id: 'b_towel', name: '수건 걸이', icon: '🧺', theme: '욕실', kind: 'floor', h: 150, cat: 'furn', star: 60 }, { id: 'b_mat', name: '구름 발판', icon: '☁️', theme: '욕실', kind: 'rug', h: 80, cat: 'light', star: 50 },
    { id: 'b_laundry', name: '빨래 바구니', icon: '🧺', theme: '욕실', kind: 'floor', h: 100, cat: 'furn', star: 50 },
    // 벽 장식
    { id: 'w_map', name: '세계 지도', icon: '🗺️', theme: '벽 장식', kind: 'wall', h: 104, cat: 'wall', star: 70 }, { id: 'w_flower', name: '꽃 그림', icon: '💐', theme: '벽 장식', kind: 'wall', h: 104, cat: 'wall', star: 50 },
    { id: 'w_stars', name: '별자리 그림', icon: '✨', theme: '벽 장식', kind: 'wall', h: 104, cat: 'wall', star: 80 }, { id: 'w_clock', name: '부엉이 시계', icon: '🦉', theme: '벽 장식', kind: 'wall', h: 104, cat: 'wall', star: 70 },
    // 놀이 · 화분
    { id: 'x_plant', name: '큰 화분', icon: '🪴', theme: '화분 · 놀이', kind: 'floor', h: 170, cat: 'furn', use: 'water', star: 80 }, { id: 'x_cactus', name: '선인장', icon: '🌵', theme: '화분 · 놀이', kind: 'floor', h: 96, cat: 'furn', use: 'water', star: 50 },
    { id: 'x_piano', name: '장난감 피아노', icon: '🎹', theme: '화분 · 놀이', kind: 'floor', h: 140, cat: 'furn', use: 'piano', star: 150 }, { id: 'x_fish', name: '어항', icon: '🐠', theme: '화분 · 놀이', kind: 'floor', h: 150, cat: 'furn', use: 'fish', star: 140 },
    { id: 'x_globe', name: '지구본', icon: '🌍', theme: '화분 · 놀이', kind: 'floor', h: 120, cat: 'furn', star: 90 }, { id: 'x_tent', name: '놀이 텐트', icon: '⛺', theme: '화분 · 놀이', kind: 'floor', h: 190, cat: 'furn', star: 160 },
    // 단짝
    { id: 'p_tunnel', name: '놀이 굴', icon: '🌀', theme: '단짝', kind: 'floor', h: 90, cat: 'pet', star: 90 }, { id: 'p_heart', name: '하트 방석', icon: '❤️', theme: '단짝', kind: 'floor', h: 70, cat: 'pet', star: 70 },
  ];
  NEW_FURN.forEach((f) => { f.art = `furn_${f.id}`; });
  const OLD_USE = { bed: 'sleep', shelf: 'read', l_shelf: 'read', plant: 'water', desk: 'draw', a_table: 'draw', p_bowl: 'feed', lamp: 'glow', l_light: 'glow', a_light: 'glow' };
  let CAT = null; // 가구 모두(id → 가구)
  function catalog() {
    if (CAT) return CAT;
    CAT = {};
    C.ALL_FURN.forEach((f) => { const o = OLD[f.slot]; if (!o) return; const u = OLD_USE[f.slot]; CAT[f.id] = Object.assign({}, f, { kind: o[0], h: o[1], cat: o[5], theme: '기본', use: u && u !== 'glow' ? u : null, glow: u === 'glow' ? 1 : 0, price: f.coin || f.star }); });
    NEW_FURN.forEach((f) => { CAT[f.id] = Object.assign({ price: f.star }, f); });
    return CAT;
  }
  const TABS = [['keep', '📦 넣어 둔 것'], ['furn', '🛋️ 가구'], ['light', '💡 등 · 깔개'], ['wall', '🖼️ 벽 장식'], ['yard', '🌳 마당'], ['pet', '🐾 단짝'], ['paper', '🎨 벽지 · 바닥']];

  // ── 요리 ── need = 창고·바구니에서 꺼내는 재료
  const MEALS = [
    { id: 'meal_egg', name: '달걀프라이', icon: '🍳', need: { egg: 1 } }, { id: 'meal_salad', name: '채소 샐러드', icon: '🥗', need: { tomato: 1, carrot: 1 } },
    { id: 'meal_soup', name: '당근 수프', icon: '🥣', need: { carrot: 2, milk: 1 } }, { id: 'meal_jeon', name: '감자전', icon: '🥔', need: { potato: 2 } },
    { id: 'meal_toast', name: '꿀 토스트', icon: '🍯', need: { bread: 1, honey: 1 } }, { id: 'meal_shake', name: '딸기 우유', icon: '🥤', need: { berry: 2, milk: 1 } },
    { id: 'meal_bibim', name: '산나물 비빔밥', icon: '🍚', need: { na_gosari: 1, na_ssuk: 1, egg: 1 } }, { id: 'meal_mushsoup', name: '버섯 수프', icon: '🍲', need: { mu_pyogo: 2, milk: 1 } },
  ];
  MEALS.forEach((m) => { m.art = `item_${m.id}`; });
  const EDIBLE = ['apple', 'berry', 'tomato', 'carrot', 'bread', 'jam', 'juice', 'milk', 'honey', 'nu_sanddalgi', 'nu_bam'];
  // ── 생활 약속 ──
  const SAFE = [
    { id: 'wash', g: 'habit', icon: '🧼', name: '비누로 손 씻기', q: '손은 어떻게 씻을까요?', ok: ['🧼', '비누 거품을 내서 손가락 사이까지 문질러요'], no: ['💦', '물만 살짝 묻혀요'], why: '비누로 뽀득뽀득 문질러야 세균이 씻겨 나가요.' },
    { id: 'teeth', g: 'habit', icon: '🪥', name: '구석구석 이 닦기', q: '이는 어떻게 닦을까요?', ok: ['🪥', '위아래로 구석구석 꼼꼼히 닦아요'], no: ['⚡', '앞니만 쓱쓱 닦아요'], why: '어금니와 안쪽까지 구석구석 닦아야 이가 튼튼해요.' },
    { id: 'bath', g: 'habit', icon: '🛁', name: '욕실에서 뛰지 않기', q: '욕조에는 어떻게 들어갈까요?', ok: ['🚶', '손잡이를 잡고 천천히 들어가요'], no: ['🤸', '첨벙 뛰어들어요'], why: '욕실 바닥은 물이 있어 미끄러워요. 천천히 움직여요.' },
    { id: 'fire', g: 'habit', icon: '🔥', name: '불은 어른과 함께 쓰기', q: '요리할 때 불은 어떻게 할까요?', ok: ['👵', '어른께 켜 달라고 부탁해요'], no: ['🔥', '혼자서 켜요'], why: '불은 뜨겁고 위험해요. 꼭 어른과 함께 써요.' },
    { id: 'before', g: 'habit', icon: '🍽️', name: '먹기 전에 손 씻기', q: '밥을 먹기 전에 무엇을 할까요?', ok: ['🧼', '손을 깨끗이 씻어요'], no: ['🍴', '바로 먹어요'], why: '손에 묻은 세균이 음식과 함께 입으로 들어갈 수 있어요. 먼저 손을 씻어요.' },
    { id: 'thanks', g: 'manner', icon: '🙏', name: '잘 먹겠습니다 인사하기', q: '밥을 먹기 전에 뭐라고 말할까요?', ok: ['🙏', '잘 먹겠습니다!'], no: ['😶', '말없이 먹어요'], why: '음식을 만들어 준 분께 고마운 마음으로 잘 먹겠습니다 하고 인사해요.' },
    { id: 'guest', g: 'manner', icon: '🚪', name: '손님 반갑게 맞이하기', q: '손님이 오셨어요. 어떻게 할까요?', ok: ['🙇', '어서 오세요 하고 인사해요'], no: ['📺', '모른 척 놀아요'], why: '우리 집에 온 손님은 반갑게 인사하며 맞이해요.' },
    { id: 'night', g: 'habit', icon: '🌙', name: '자기 전에 이 닦기', q: '잠자기 전에 무엇을 할까요?', ok: ['🪥', '이를 닦고 자요'], no: ['🍬', '사탕을 먹고 자요'], why: '자는 동안 이가 썩지 않게, 자기 전에는 꼭 이를 닦아요.' },
  ];
  const SAFEQ = {}; SAFE.forEach((s) => { SAFEQ[s.id] = s; });
  const SAYH = {
    enter: '우리 집이에요! 방마다 걸어 다니며 살펴봐요.', enterNight: '밤이 되어 등이 켜졌어요. 포근한 우리 집이에요.', yard: '마당이에요. 대문으로 나가면 마을이에요.',
    locked: '이 방은 마을이 삼 단계가 되거나, 마당 공사판에서 넓은 집으로 고치면 열려요.', whoHome: '순이 할머니',
    washDone: '뽀득뽀득! 손이 깨끗해졌어요.', teethDone: '치카치카! 이가 반짝반짝해요.', bathDone: '뽀송뽀송! 깨끗하게 씻었어요.',
    basin: '세면대에서 무엇을 할까요?', toilet: '변기에 앉아 쉬를 하고 물을 내렸어요. 쏴아!', toiletWash: '화장실에 다녀오면 꼭 손을 씻어요. 세면대로 가요.', eatNone: '먹을 것이 없어요. 농장에서 거두거나 부엌에서 요리해 봐요.', eatAsk: '무엇을 먹을까요?', eatDone: '냠냠! 골고루 먹으면 튼튼해져요.', eatAfter: '밥을 먹었으니 이따가 이를 닦아요.',
    goWash: '맞아요! 부엌 개수대에서 손을 씻고 와요.', cookAsk: '무엇을 만들까요?', cookNone: '재료가 모자라요. 농장과 숲에서 재료를 모아 와요.', cookFire: '순이 할머니가 불을 켜 주셨어요. 보글보글 요리해요.', cookDone: '맛있는 요리가 다 됐어요! 식탁에서 먹어요.',
    tidy: '장난감을 상자에 쏙 넣었어요.', tidyAll: '장난감을 모두 정리했어요! 방이 깨끗해졌어요.', toybox: '장난감 상자예요. 바닥에 있는 장난감을 눌러 정리해요.', toyboxDone: '오늘은 장난감이 모두 제자리에 있어요.',
    water: '쪼르르! 화분이 물을 마셨어요.', watered: '오늘은 물을 주었어요. 흙이 촉촉해요.', read: '책을 읽어요. 마을에서 배운 낱말이 나와요.', readDone: '책을 다 읽었어요! 읽을수록 아는 낱말이 늘어나요.',
    feed: '단짝이 맛있게 먹어요. 냠냠!', fed: '단짝은 오늘 밥을 먹었어요. 배가 불러요.', noPal: '아직 단짝이 없어요. 단짝을 데려오면 여기에서 밥을 줘요.',
    invite: '누구를 우리 집에 부를까요?', inviteCome: '딩동! 손님이 오셨어요.', guestHi: '초대해 줘서 고마워요! 집이 참 포근해요.', guestTea: '같이 차를 마시며 이야기를 나누었어요. 사이가 더 가까워졌어요.', guestAgain: '오늘은 손님과 즐겁게 놀았어요. 다음에 또 불러요.', guestBusy: '오늘은 벌써 손님이 와 있어요.',
    photo: '가족 사진 벽이에요. 친구가 그린 그림과 축제 도장이 걸려 있어요.', photoNone: '미술방에서 그림을 그리면 여기에 걸려요.',
    sleepAsk: '오늘 하루를 마치고 잘까요?', sleepTeeth: '맞아요! 욕실에서 이를 닦고 와요.', night: '잘 자요, 친구. 오늘도 참 잘했어요.', morning: '푹 잤어요! 내일 또 만나요.',
    piano: '도레미파솔! 예쁜 소리가 나요.', fish: '금붕어가 살랑살랑 헤엄쳐요. 눈으로만 봐요.', clock: '똑딱똑딱. 시계가 지금 시각을 알려 줘요.', kettle: '주전자에서 김이 모락모락 나요. 뜨거우니까 만지지 않아요.',
    edit: '가구를 끌어서 옮겨요. 누르면 돌리거나 넣어 둘 수 있어요.', editDone: '집을 멋지게 꾸몄어요!', put: '원하는 곳으로 끌어서 놓아요.', keepNone: '넣어 둔 가구가 없어요.', undoNone: '되돌릴 것이 없어요.',
    paper: '지금 있는 방의 벽지와 바닥, 커튼을 골라요.', bought: '새것을 샀어요! 이제 언제든 쓸 수 있어요.', short: '별이 조금 모자라요. 조금 더 모아서 다시 와요.',
    ext: '집 밖을 꾸며요. 고르면 마을에서 그대로 보여요.', extDone: '집이 새 모습이 됐어요! 마을에서 확인해 봐요.', grow: '마을이 자라서 집도 더 커졌어요! 꾸민 것은 그대로예요.',
    bloom: '숲에서 찾은 꽃이 마당에 피었어요.', hose: '마당 꽃밭에 물을 주었어요. 꽃이 활짝 웃어요.',
  };

  // ── 저장 ──
  function hm() {
    const t = C.T();
    if (!t.home || typeof t.home !== 'object') t.home = {};
    const h = t.home;
    ['paper', 'floor', 'curt', 'has', 'ext', 'n', 'meals', 'safe'].forEach((k) => { if (!h[k] || typeof h[k] !== 'object') h[k] = {}; });
    if (!Array.isArray(h.items)) h.items = [];
    if (!h.ext.yard || typeof h.ext.yard !== 'object') h.ext.yard = {};
    if (!h.v) migrate(t, h);
    if (!h.day || h.day.d !== C.today()) h.day = { d: C.today(), water: {}, toys: 0 };
    if (!h.day.water) h.day.water = {};
    return h;
  }
  /** 예전 자리(slot)에 놓았던 가구를 그 방의 같은 자리쯤에 세운다. 산 가구(own)는 그대로 — 놓지 않은 것은 넣어 둔 것으로 남는다 */
  function migrate(t, h) {
    const cat = catalog();
    Object.keys(t.room || {}).forEach((slot) => {
      const f = cat[t.room[slot]], o = OLD[slot];
      if (!f || !o || h.items.some((it) => it.f === f.id)) return;
      t.own[f.id] = 1;
      h.seq = (h.seq || 0) + 1;
      h.items.push(fix({ k: h.seq, f: f.id, x: o[3], y: o[4] || ROOM[o[2]].y0 - 40, fl: 1 }, ROOM[o[2]]));
    });
    h.items.forEach((it) => { if (!it.k) { h.seq = (h.seq || 0) + 1; it.k = h.seq; } }); // 열쇠 없이 저장된 것도 살린다
    h.v = 1;
  }
  const kindOf = (it) => (catalog()[it.f] || {}).kind || 'floor';
  /** 놓을 수 있는 자리로 맞춘다(벽 장식은 벽에, 나머지는 바닥 안쪽에). 20 칸에 맞춘다 */
  function fix(it, room) {
    const k = kindOf(it), f = catalog()[it.f] || { h: 100 };
    let r = room || (k === 'wall' ? INDOOR.filter((q) => open(q)).sort((a, b) => dWall(a, it) - dWall(b, it))[0] : ROOMS.filter((q) => open(q)).sort((a, b) => dRoom(a, it) - dRoom(b, it))[0]);
    if (k === 'wall' && r.out) r = ROOM.living;
    const half = Math.min(120, f.h * 0.45), snap = (v) => Math.round(v / 20) * 20;
    it.x = Math.max(r.x0 + half, Math.min(r.x1 - half, snap(it.x)));
    it.y = k === 'wall' ? r.y0 - 40 : Math.max(r.y0 + (k === 'rug' ? f.h * 0.5 : 30), Math.min(r.y1 - 6, snap(it.y)));
    return it;
  }
  const dRoom = (r, p) => Math.hypot(Math.max(r.x0 - p.x, 0, p.x - r.x1), Math.max(r.y0 - p.y, 0, p.y - r.y1));
  const dWall = (r, p) => Math.hypot(Math.max(r.x0 - p.x, 0, p.x - r.x1), Math.max(r.y0 - WALL - p.y, 0, p.y - r.y0));
  const placed = (id) => hm().items.some((it) => it.f === id);
  const count = (k) => { const h = hm(); h.n[k] = (h.n[k] || 0) + 1; };
  const rev = () => { const h = hm(); return `${C.level() >= 3 || up() >= 1 ? 'b' : 's'}${up()}${INDOOR.map((r) => `${h.paper[r.id] || ''}.${h.floor[r.id] || ''}`).join('|')}`; };

  // ── 벽 · 바닥 그리기 ──
  function rng(seed) { return function () { seed = (seed * 1664525 + 1013904223) | 0; return ((seed >>> 0) % 10000) / 10000; }; }
  function star5(x, cx, cy, r) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fill(); }
  function paintPaper(x, id, X, Y, w, h) {
    const p = byId(PAPER, id) || PAPER[0], c = p.c, R = rng(X * 13 + Y * 7 + p.id.length);
    x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip();
    x.fillStyle = c[0]; x.fillRect(X, Y, w, h);
    if (p.k === 'stripe') { x.fillStyle = c[1]; for (let i = X; i < X + w; i += 48) x.fillRect(i, Y, 22, h); }
    else if (p.k === 'tile') { x.strokeStyle = c[1]; x.lineWidth = 3; x.beginPath(); for (let i = X; i <= X + w; i += 40) { x.moveTo(i, Y); x.lineTo(i, Y + h); } for (let j = Y; j <= Y + h; j += 40) { x.moveTo(X, j); x.lineTo(X + w, j); } x.stroke(); }
    else if (p.k === 'dots') { x.fillStyle = c[1]; for (let j = 0; j * 40 < h; j++) for (let i = 0; i * 48 < w + 48; i++) { x.beginPath(); x.arc(X + i * 48 + (j % 2) * 24, Y + 20 + j * 40, 8, 0, 7); x.fill(); } }
    else if (p.k === 'check') { x.fillStyle = c[1]; for (let j = 0; j * 40 < h; j++) for (let i = 0; i * 40 < w; i++) if ((i + j) % 2) x.fillRect(X + i * 40, Y + j * 40, 40, 40); }
    else if (p.k === 'flower') { for (let j = 0; j * 50 < h; j++) for (let i = 0; i * 60 < w + 60; i++) { const fx = X + i * 60 + (j % 2) * 30, fy = Y + 24 + j * 50; x.fillStyle = c[1]; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(fx + Math.cos(k * 1.257) * 8, fy + Math.sin(k * 1.257) * 8, 5.5, 0, 7); x.fill(); } x.fillStyle = '#fff3a8'; x.beginPath(); x.arc(fx, fy, 4.5, 0, 7); x.fill(); } }
    else if (p.k === 'plank') { x.strokeStyle = c[1]; x.lineWidth = 3; x.beginPath(); for (let i = X; i <= X + w; i += 52) { x.moveTo(i, Y); x.lineTo(i, Y + h); } x.stroke(); x.fillStyle = c[2]; for (let i = X + 20; i < X + w; i += 104) { x.beginPath(); x.ellipse(i, Y + 40 + R() * (h - 90), 5, 9, 0, 0, 7); x.fill(); } }
    else if (p.k === 'cloud') { x.fillStyle = c[1]; for (let i = X + 30; i < X + w; i += 150) { const cy = Y + 36 + R() * (h - 100); [[0, 0, 26], [26, 6, 20], [-26, 8, 18], [8, -12, 20]].forEach(([dx, dy, r]) => { x.beginPath(); x.arc(i + dx, cy + dy, r, 0, 7); x.fill(); }); } }
    else if (p.k === 'hanji') { x.strokeStyle = c[1]; x.lineWidth = 5; for (let i = X + 30; i < X + w - 60; i += 190) { x.strokeRect(i, Y + 24, 130, h - 80); x.beginPath(); x.moveTo(i + 43, Y + 24); x.lineTo(i + 43, Y + h - 56); x.moveTo(i + 86, Y + 24); x.lineTo(i + 86, Y + h - 56); x.moveTo(i, Y + 64); x.lineTo(i + 130, Y + 64); x.moveTo(i, Y + h - 96); x.lineTo(i + 130, Y + h - 96); x.stroke(); } }
    else if (p.k === 'tree') { for (let i = X + 20; i < X + w; i += 64) { const th = 70 + R() * 50, by = Y + h - 46; x.fillStyle = '#a9794c'; x.fillRect(i - 4, by - 22, 8, 22); x.fillStyle = R() < 0.5 ? c[1] : c[2]; x.beginPath(); x.moveTo(i, by - th); x.lineTo(i + 24, by - 18); x.lineTo(i - 24, by - 18); x.closePath(); x.fill(); } }
    else if (p.k === 'wave') { x.strokeStyle = c[1]; x.lineWidth = 5; for (let j = Y + 34; j < Y + h - 40; j += 38) { x.beginPath(); for (let i = X; i <= X + w; i += 8) x.lineTo(i, j + Math.sin((i + j) / 22) * 7); x.stroke(); x.strokeStyle = x.strokeStyle === c[1] ? c[2] : c[1]; } }
    else if (p.k === 'star') { for (let i = 0; i < w / 26; i++) { x.fillStyle = R() < 0.3 ? '#ffffff' : c[1]; star5(x, X + R() * w, Y + 10 + R() * (h - 60), 4 + R() * 7); } x.fillStyle = '#fff6c9'; x.beginPath(); x.arc(X + w - 90, Y + 60, 26, 0, 7); x.fill(); x.fillStyle = c[0]; x.beginPath(); x.arc(X + w - 78, Y + 52, 23, 0, 7); x.fill(); }
    else if (p.k === 'rainbow') { const cols = ['#ff8a8a', '#ffc078', '#ffe58a', '#a8e08a', '#8ac8f5', '#c3a2f0']; for (let i = X + 150; i < X + w + 100; i += 330) cols.forEach((col, k) => { x.strokeStyle = col; x.lineWidth = 12; x.beginPath(); x.arc(i, Y + h - 44, 120 - k * 12, Math.PI, 0); x.stroke(); }); }
    // 아래쪽 띠(걸레받이)와 위쪽 그늘
    x.fillStyle = 'rgba(120,80,40,.10)'; x.fillRect(X, Y + h - 46, w, 46);
    x.fillStyle = '#fffaf0'; x.fillRect(X, Y + h - 14, w, 14); x.fillStyle = 'rgba(90,60,30,.25)'; x.fillRect(X, Y + h - 16, w, 3);
    const g = x.createLinearGradient(0, Y, 0, Y + 40); g.addColorStop(0, 'rgba(60,40,20,.22)'); g.addColorStop(1, 'rgba(60,40,20,0)'); x.fillStyle = g; x.fillRect(X, Y, w, 40);
    x.restore();
  }
  function paintFloor(x, id, X, Y, w, h) {
    const p = byId(FLOOR, id) || FLOOR[0], c = p.c, R = rng(X * 5 + Y * 11 + p.id.length);
    x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip();
    x.fillStyle = c[0]; x.fillRect(X, Y, w, h);
    if (p.k === 'wood') { for (let j = 0; j * 40 < h; j++) { x.fillStyle = j % 2 ? c[2] : c[0]; x.globalAlpha = j % 2 ? 0.35 : 1; x.fillRect(X, Y + j * 40, w, 40); x.globalAlpha = 1; x.strokeStyle = c[1]; x.lineWidth = 2.5; x.beginPath(); x.moveTo(X, Y + j * 40); x.lineTo(X + w, Y + j * 40); for (let i = X + ((j * 97) % 160); i < X + w; i += 200) { x.moveTo(i, Y + j * 40); x.lineTo(i, Y + j * 40 + 40); } x.stroke(); } }
    else if (p.k === 'tile' || p.k === 'check') { for (let j = 0; j * 80 < h; j++) for (let i = 0; i * 80 < w; i++) { x.fillStyle = (i + j) % 2 ? c[1] : p.k === 'check' ? c[2] : c[0]; x.fillRect(X + i * 80, Y + j * 80, 80, 80); } x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 3; x.beginPath(); for (let i = X; i <= X + w; i += 80) { x.moveTo(i, Y); x.lineTo(i, Y + h); } for (let j = Y; j <= Y + h; j += 80) { x.moveTo(X, j); x.lineTo(X + w, j); } x.stroke(); }
    else if (p.k === 'carpet') { for (let i = 0; i < (w * h) / 900; i++) { x.fillStyle = R() < 0.5 ? c[1] : c[2]; x.fillRect(X + R() * w, Y + R() * h, 5, 3); } x.strokeStyle = c[2]; x.lineWidth = 8; x.strokeRect(X + 14, Y + 14, w - 28, h - 28); }
    else if (p.k === 'stone') { x.strokeStyle = c[1]; x.lineWidth = 4; for (let j = 0; j * 66 < h; j++) for (let i = -1; i * 110 < w; i++) { x.fillStyle = R() < 0.4 ? c[2] : c[0]; const sx = X + i * 110 + (j % 2) * 55, sy = Y + j * 66; x.beginPath(); if (x.roundRect) x.roundRect(sx + 4, sy + 4, 102, 58, 14); else x.rect(sx + 4, sy + 4, 102, 58); x.fill(); x.stroke(); } }
    else if (p.k === 'starf') { for (let i = 0; i < (w * h) / 5200; i++) { x.fillStyle = R() < 0.3 ? '#ffffff' : c[1]; star5(x, X + R() * w, Y + R() * h, 5 + R() * 7); } x.strokeStyle = c[2]; x.lineWidth = 10; x.strokeRect(X + 12, Y + 12, w - 24, h - 24); }
    else { x.fillStyle = c[2]; for (let j = Y + 60; j < Y + h; j += 120) x.fillRect(X, j, w, 3); }
    const g = x.createLinearGradient(0, Y, 0, Y + 46); g.addColorStop(0, 'rgba(60,40,20,.24)'); g.addColorStop(1, 'rgba(60,40,20,0)'); x.fillStyle = g; x.fillRect(X, Y, w, 46);
    x.restore();
  }
  /** 집 한 채를 통째로 그린다(world.js 의 땅 조각 · 보호자 화면의 집 구경이 같이 쓴다) */
  function paintHouse(x) {
    const h = hm(), W2 = areaW();
    // 마당과 집 둘레의 풀
    x.fillStyle = '#9bd977'; x.fillRect(0, 0, W2, AH);
    const R = rng(77); for (let i = 0; i < 260; i++) { x.fillStyle = R() < 0.5 ? '#8fd16a' : '#a9e085'; x.beginPath(); x.ellipse(R() * AW, 1400 + R() * 380, 20 + R() * 40, 8 + R() * 14, 0, 0, 7); x.fill(); }
    // 집 몸통(벽 윗면)
    x.fillStyle = '#7a5236'; x.fillRect(40, 80, AW - 80, 1320);
    x.fillStyle = '#93684a'; x.fillRect(40, 80, AW - 80, 10);
    if (W2 > AW) { // 2층: 오른쪽에 따로 그린다(계단으로 오르내린다)
      const sky = x.createLinearGradient(0, 0, 0, AH); sky.addColorStop(0, '#bfe6ff'); sky.addColorStop(1, '#eaf7ff'); x.fillStyle = sky; x.fillRect(AW - 40, 0, W2 - AW + 40, AH); // 1층과 2층 사이는 하늘
      x.fillStyle = '#6b4a33'; x.fillRect(2480, 80, W2 - 2520, 1320); x.fillStyle = '#86603f'; x.fillRect(2480, 80, W2 - 2520, 10);
      x.fillStyle = '#fff6e0'; x.font = 'bold 64px sans-serif'; x.textAlign = 'center'; x.fillText('2층', 2520 + (W2 - 2560) / 2, 70);
    }
    INDOOR.forEach((r) => {
      if (r.up && up() < 2) return;
      const dark = !open(r);
      paintFloor(x, h.floor[r.id] || r.floor, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
      paintPaper(x, h.paper[r.id] || r.paper, r.x0, r.y0 - WALL, r.x1 - r.x0, WALL);
      if (dark) { x.fillStyle = 'rgba(40,30,30,.55)'; x.fillRect(r.x0, r.y0 - WALL, r.x1 - r.x0, r.y1 - r.y0 + WALL); }
    });
    // 문
    DOORS.forEach((d) => {
      if (ROOM[d.a].up && up() < 2) return;
      const fa = h.floor[d.a] || ROOM[d.a].floor;
      if (d.v) { paintFloor(x, fa, d.x, d.y0, 40, d.y1 - d.y0); x.fillStyle = '#b58150'; x.fillRect(d.x, d.y0 - 10, 40, 10); x.fillRect(d.x, d.y1, 40, 10); x.fillStyle = 'rgba(60,40,20,.18)'; x.fillRect(d.x, d.y0, 40, 14); }
      else if (d.front) { x.fillStyle = '#c9965c'; x.fillRect(d.x0, d.y0, d.x1 - d.x0, d.y1 - d.y0); x.fillStyle = '#b58150'; x.fillRect(d.x0 - 10, d.y0, 10, 40); x.fillRect(d.x1, d.y0, 10, 40); x.fillStyle = '#e8785a'; if (x.roundRect) { x.beginPath(); x.roundRect(d.x0 + 20, d.y1 + 8, d.x1 - d.x0 - 40, 44, 12); x.fill(); } else x.fillRect(d.x0 + 20, d.y1 + 8, d.x1 - d.x0 - 40, 44); x.fillStyle = '#ffd9a8'; x.fillRect(d.x0 + 34, d.y1 + 20, d.x1 - d.x0 - 68, 20); }
      else { paintFloor(x, fa, d.x0, d.y0, d.x1 - d.x0, d.y1 - d.y0); const g = x.createLinearGradient(0, d.y0, 0, d.y1); g.addColorStop(0, 'rgba(50,30,15,.5)'); g.addColorStop(0.6, 'rgba(50,30,15,.12)'); g.addColorStop(1, 'rgba(50,30,15,0)'); x.fillStyle = g; x.fillRect(d.x0, d.y0, d.x1 - d.x0, d.y1 - d.y0); x.fillStyle = '#b58150'; x.fillRect(d.x0 - 12, d.y0 + CAP, 12, d.y1 - d.y0 - CAP); x.fillRect(d.x1, d.y0 + CAP, 12, d.y1 - d.y0 - CAP); x.fillRect(d.x0 - 12, d.y0 + CAP - 6, d.x1 - d.x0 + 24, 12); }
    });
    // 마당: 현관에서 대문까지 디딤돌 길 · 울타리 · 대문
    for (let y = 1470; y < 1700; y += 62) { x.fillStyle = '#e4dccb'; x.strokeStyle = '#b9ae97'; x.lineWidth = 4; x.beginPath(); x.ellipse(1200 + (((y / 62) | 0) % 2 ? 16 : -16), y, 54, 22, 0, 0, 7); x.fill(); x.stroke(); }
    x.strokeStyle = '#8a5a34'; x.lineWidth = 7; [[40, 1100], [1300, AW - 40]].forEach(([a, b]) => { [1716, 1736].forEach((yy, k) => { x.strokeStyle = k ? '#8a5a34' : '#a8703f'; x.beginPath(); x.moveTo(a, yy); x.lineTo(b, yy); x.stroke(); }); for (let i = a; i <= b; i += 60) { x.fillStyle = '#9a6638'; x.fillRect(i - 6, 1700, 12, 50); x.fillStyle = '#c08a55'; x.beginPath(); x.moveTo(i - 6, 1700); x.lineTo(i, 1690); x.lineTo(i + 6, 1700); x.fill(); } });
    [40, AW - 40].forEach((xx) => { x.strokeStyle = '#8a5a34'; x.lineWidth = 7; x.beginPath(); x.moveTo(xx, 1410); x.lineTo(xx, 1736); x.stroke(); });
    x.fillStyle = '#b07840'; x.fillRect(1088, 1668, 16, 84); x.fillRect(1296, 1668, 16, 84);
  }

  // ── 창문 · 시계 · 사진 벽(제 손으로 그린다) ──
  const SKY = [['#ffd9a8', '#cfeaff'], ['#6fc2f5', '#d4f0ff'], ['#ff9468', '#ffd89c'], ['#161d4a', '#3a3f80']];
  function drawWindow(c, e, G) {
    const s = C.sky0(), w = 150, hgt = 112, X = e.x - w / 2, Y = e.y - 150, T = G.T, cu = byId(CURT, hm().curt[e.room] || 'c_yellow') || CURT[0];
    c.save();
    c.fillStyle = '#fffaf0'; c.fillRect(X - 9, Y - 9, w + 18, hgt + 18);
    const g = c.createLinearGradient(0, Y, 0, Y + hgt); const sk = s.rain && s.part !== 3 ? ['#9fb2c4', '#d3dde6'] : SKY[s.part]; g.addColorStop(0, sk[0]); g.addColorStop(1, sk[1]);
    c.fillStyle = g; c.fillRect(X, Y, w, hgt);
    c.beginPath(); c.rect(X, Y, w, hgt); c.clip();
    if (s.part === 3) { c.fillStyle = '#fff6c9'; c.beginPath(); c.arc(X + 112, Y + 30, 15, 0, 7); c.fill(); c.fillStyle = SKY[3][0]; c.beginPath(); c.arc(X + 119, Y + 25, 13, 0, 7); c.fill(); c.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { const tw = 0.5 + 0.5 * Math.sin(T * 2 + i * 1.7); c.globalAlpha = 0.4 + tw * 0.6; c.beginPath(); c.arc(X + ((i * 37 + e.x) % w), Y + ((i * 23) % 64) + 8, 1.8, 0, 7); c.fill(); } c.globalAlpha = 1; }
    else if (!s.rain) { c.fillStyle = s.part === 2 ? '#ffb347' : '#fff3a8'; c.beginPath(); c.arc(X + (s.part === 0 ? 34 : s.part === 2 ? 116 : 76), Y + (s.part === 1 ? 26 : 62), 16, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.9)'; const cx = X + ((T * 6 + e.x) % (w + 80)) - 40; [[0, 0, 13], [14, 4, 10], [-13, 5, 9]].forEach(([dx, dy, r]) => { c.beginPath(); c.arc(cx + dx, Y + 30 + dy, r, 0, 7); c.fill(); }); }
    c.fillStyle = s.part === 3 ? '#1f3a2c' : '#8fd16a'; c.beginPath(); c.ellipse(X + 40, Y + hgt + 8, 70, 26, 0, 0, 7); c.ellipse(X + 124, Y + hgt + 12, 60, 24, 0, 0, 7); c.fill();
    if (s.rain) { c.strokeStyle = 'rgba(235,245,255,.85)'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 12; i++) { const rx = X + ((i * 29 + e.x) % w), ry = Y + ((T * 260 + i * 41) % (hgt + 20)) - 10; c.moveTo(rx, ry); c.lineTo(rx - 3, ry + 12); } c.stroke(); }
    if (s.snow) { c.fillStyle = '#fff'; for (let i = 0; i < 10; i++) { c.beginPath(); c.arc(X + ((i * 31 + e.x) % w) + Math.sin(T + i) * 5, Y + ((T * 30 + i * 37) % (hgt + 10)), 2.6, 0, 7); c.fill(); } }
    c.restore();
    c.strokeStyle = '#fffaf0'; c.lineWidth = 6; c.beginPath(); c.moveTo(e.x, Y); c.lineTo(e.x, Y + hgt); c.moveTo(X, Y + hgt / 2); c.lineTo(X + w, Y + hgt / 2); c.stroke();
    c.strokeStyle = 'rgba(120,90,60,.5)'; c.lineWidth = 2; c.strokeRect(X - 9, Y - 9, w + 18, hgt + 18);
    // 커튼(살랑살랑)
    const sway = Math.sin(T * 1.3 + e.x) * 5;
    [-1, 1].forEach((d) => { const ex = e.x + d * (w / 2 + 12); c.fillStyle = cu.c[0]; c.beginPath(); c.moveTo(ex, Y - 16); c.lineTo(ex - d * 46, Y - 16); c.quadraticCurveTo(ex - d * (30 + sway), Y + hgt * 0.55, ex - d * 14, Y + hgt + 16); c.lineTo(ex, Y + hgt + 16); c.closePath(); c.fill(); c.strokeStyle = cu.c[1]; c.lineWidth = 3; c.stroke(); if (cu.dots) { c.fillStyle = cu.dots; [0.25, 0.5, 0.75].forEach((k) => { c.beginPath(); c.arc(ex - d * 12, Y + hgt * k, 3.5, 0, 7); c.fill(); }); } });
    c.fillStyle = '#b58150'; c.fillRect(X - 30, Y - 24, w + 60, 9);
    if (s.part === 3 || s.part === 2) { c.fillStyle = `rgba(255,214,130,${s.part === 3 ? 0.1 : 0.05})`; c.fillRect(X, Y, w, hgt); }
  }
  function drawClock(c, e) {
    const d = new Date(), r = 34, cy = e.y - 110;
    c.fillStyle = '#b58150'; c.beginPath(); c.arc(e.x, cy, r + 7, 0, 7); c.fill(); c.fillStyle = '#fffdf4'; c.beginPath(); c.arc(e.x, cy, r, 0, 7); c.fill();
    c.fillStyle = '#7a5236'; for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; c.beginPath(); c.arc(e.x + Math.sin(a) * (r - 6), cy - Math.cos(a) * (r - 6), i % 3 ? 1.6 : 3, 0, 7); c.fill(); }
    const hand = (a, len, wd, col) => { c.strokeStyle = col; c.lineWidth = wd; c.lineCap = 'round'; c.beginPath(); c.moveTo(e.x, cy); c.lineTo(e.x + Math.sin(a) * len, cy - Math.cos(a) * len); c.stroke(); };
    hand(((d.getHours() % 12) + d.getMinutes() / 60) * (Math.PI / 6), r * 0.5, 5, '#4a3424'); hand((d.getMinutes() + d.getSeconds() / 60) * (Math.PI / 30), r * 0.76, 3.5, '#4a3424'); hand(d.getSeconds() * (Math.PI / 30), r * 0.8, 1.5, '#e2503b');
    // 흔들이
    const sw = Math.sin(Date.now() / 500) * 0.35; c.strokeStyle = '#b58150'; c.lineWidth = 3; c.beginPath(); c.moveTo(e.x, cy + r + 6); c.lineTo(e.x + Math.sin(sw) * 34, cy + r + 6 + Math.cos(sw) * 34); c.stroke(); c.fillStyle = '#f0b92c'; c.beginPath(); c.arc(e.x + Math.sin(sw) * 34, cy + r + 6 + Math.cos(sw) * 34, 7, 0, 7); c.fill();
  }
  const imgs = {};
  const img = (src) => { let i = imgs[src]; if (!i) { i = imgs[src] = new Image(); i.src = src; } return i.complete && i.naturalWidth ? i : null; };
  function drawPhotos(c, e) {
    const t = C.T(), works = t.works.slice(-3), fests = Object.keys(t.fest || {}).length, X = e.x - 150, Y = e.y - 170;
    [0, 1, 2].forEach((i) => {
      const fx = X + i * 104, fy = Y + (i === 1 ? 0 : 14), w = works[i];
      c.fillStyle = ['#c98a4b', '#e7b94f', '#8fb7d9'][i]; c.fillRect(fx - 6, fy - 6, 92, 74); c.fillStyle = '#fffdf4'; c.fillRect(fx, fy, 80, 62);
      const im = w && img(w.img);
      if (im) c.drawImage(im, fx, fy, 80, 62); else { c.font = '34px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(['🏡', '👨‍👩‍👧', '🌈'][i], fx + 40, fy + 33); }
    });
    if (fests) { c.font = '22px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < Math.min(fests, 6); i++) { c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(X + 20 + i * 52, Y + 102, 17, 0, 7); c.fill(); c.strokeStyle = '#e2a312'; c.lineWidth = 3; c.stroke(); c.fillText('🎉', X + 20 + i * 52, Y + 103); } }
  }

  // ── 집 안에 서는 것 ──
  let editing = false, sel = null, guestEnt = null;
  const A = (id, x, y, h, o) => C.art(id, x, y, h, o);
  const thirsty = (id) => !hm().day.water[id];
  const TOY_ART = ['home_toy_bear', 'home_toy_car', 'home_toy_ball', 'prop_blocks'], TOY_EMO = ['🧸', '🚗', '⚽', '🧱'];
  const TOY_AT = [[980, 1250], [1420, 1300], [1560, 1200], [400, 620]];
  function itemEnt(it) {
    const f = catalog()[it.f];
    if (!f) return null;
    const k = f.kind, r = k === 'wall' ? INDOOR.find((q) => it.x >= q.x0 && it.x <= q.x1 && Math.abs(q.y0 - 40 - it.y) < 4) : null;
    const e = A(f.art, it.x, it.y, f.h, { id: `it_${it.k}`, emoji: f.icon, face: it.fl === -1 ? -1 : 1, fixed: 1, noShadow: k !== 'floor', item: it.k });
    if (k === 'rug') { e.flat = 1; e.d = f.h * 0.5; }
    if (k === 'wall') e.z = (r ? r.y0 : it.y + 40) - 0.3;
    if (f.glow) { e.glow = 230; e.glowY = 0.8; }
    if (editing) return e;
    const u = f.use;
    if (u === 'sleep') Object.assign(e, { label: '🌙 잠자기', act: sleep });
    else if (u === 'read') Object.assign(e, { label: '📖 책 읽기', act: read, badge: hm().day.read ? null : '📖' });
    else if (u === 'water') Object.assign(e, { label: '💧 물 주기', act: () => water(e.id), badge: thirsty(e.id) ? '💧' : null });
    else if (u === 'draw') Object.assign(e, { label: '🎨 그림 그리기', act: () => C.paint() });
    else if (u === 'feed') Object.assign(e, { label: '🥣 단짝 밥 주기', act: feed, badge: hm().day.feed || !C.api.pal() ? null : '🥣' });
    else if (u === 'piano') Object.assign(e, { label: '🎹 피아노 치기', act: () => { ['letter', 'pop', 'good', 'letter', 'magic'].forEach((n, i) => C.later(i * 260, () => C.sfx(n))); C.W().float(e.x, e.y - f.h - 10, '♪ ♫', '#ff8fb4'); C.tell(SAYH.piano); } });
    else if (u === 'fish') Object.assign(e, { label: '🐠 물고기 보기', act: () => { C.sfx('pop'); C.tell(SAYH.fish); } });
    return e;
  }
  function ents() {
    const h = hm(), t = C.T(), out = [], sky = C.sky0(), night = sky.part === 3;
    INDOOR.forEach((r) => {
      if (!open(r)) return;
      r.win.forEach((wx, i) => out.push({ id: `hm_win_${r.id}${i}`, x: wx, y: r.y0 - 30, z: r.y0 - 0.6, h: 150, w: 200, room: r.id, deco: 1, draw: drawWindow }));
      out.push({ id: `hm_light_${r.id}`, x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 + 60, h: 10, w: 10, deco: 1, glow: 420, glowY: 0, draw: () => {} }); // 천장 등(밤에 방을 밝힌다)
    });
    // 침실: 침대를 아직 안 놓았으면 이부자리에서 잔다
    const beds = h.items.filter((it) => (catalog()[it.f] || {}).use === 'sleep');
    if (!beds.length) out.push(A('home_yo', 260, 520, 90, { id: 'hm_yo', emoji: '🛏️', noShadow: 1, label: '🌙 잠자기', act: editing ? null : sleep }));
    // 부엌
    out.push(A('home_stove', 940, 404, 170, { id: 'hm_stove', emoji: '🍳', col: { box: [150, 40] }, noShadow: 1, name: '요리하는 곳', label: '🍳 요리하기', act: editing ? null : cook, fxk: night ? null : 'smoke', fxx: 34 }));
    out.push(A('home_sink', 1130, 404, 170, { id: 'hm_sink', emoji: '🚰', col: { box: [150, 40] }, noShadow: 1, label: '🧼 손 씻기', act: editing ? null : () => wash(), badge: h.day.wash ? null : '🧼' }));
    out.push(A('home_fridge', 1310, 408, 220, { id: 'hm_fridge', emoji: '🧊', col: { box: [110, 40] }, noShadow: 1, label: '🧊 냉장고 열기', act: editing ? null : fridge }));
    out.push(A('home_table', 1180, 640, 150, { id: 'hm_table', emoji: '🍽️', col: { box: [170, 44] }, name: '식탁', label: '🍽️ 밥 먹기', act: editing ? null : eat }));
    // 욕실
    out.push(A('home_basin', 1740, 410, 210, { id: 'hm_basin', emoji: '🚰', col: { box: [110, 36] }, noShadow: 1, name: '세면대', label: '🪥 씻기', act: editing ? null : basin, badge: h.day.teeth ? null : '🪥' }));
    out.push(A('home_bath', 2150, 440, 150, { id: 'hm_bath', emoji: '🛁', col: { box: [210, 50] }, noShadow: 1, name: '욕조', label: '🛁 목욕하기', act: editing ? null : bath, badge: h.day.bath ? null : '🫧' }));
    const BD = window.Buddy; // 변기: 유아 단짝이 쉬가 마려우면 buddy.js 가 같이 데려간다
    out.push(A('home_toilet', 1905, 418, 150, { id: 'hm_toilet', emoji: '🚽', col: { box: [90, 36] }, noShadow: 1, name: '변기', label: BD && BD.pottyNeed() ? '🚽 단짝 변기에 데려가기' : '🚽 화장실 가기', act: editing ? null : () => { if (!(BD && BD.pottyTap())) toilet(); }, badge: BD && BD.pottyNeed() ? '🚽' : null }));
    // 거실
    out.push({ id: 'hm_clock', x: 1380, y: 960, z: 959.5, h: 150, w: 90, deco: 1, draw: drawClock });
    out.push({ id: 'hm_photo', x: 1200, y: 990, z: 959.4, h: 170, w: 330, draw: drawPhotos, reach: 60, label: '🖼️ 사진 벽 보기', act: editing ? null : photos });
    if (!h.items.some((it) => (catalog()[it.f] || {}).use === 'read')) out.push(A('home_books', 880, 1050, 140, { id: 'hm_books', emoji: '📚', col: { box: [120, 34] }, label: '📖 책 읽기', act: editing ? null : read, badge: h.day.read ? null : '📖' }));
    out.push(A('home_phone', 1560, 1050, 120, { id: 'hm_phone', emoji: '☎️', col: { r: 22 }, label: '☎️ 손님 부르기', act: editing ? null : invite }));
    out.push(A('home_toybox', 800, 1300, 110, { id: 'hm_toybox', emoji: '🧺', col: { r: 30 }, label: '🧸 장난감 상자', act: editing ? null : () => C.tell(h.day.toys >= TOY_AT.length ? SAYH.toyboxDone : SAYH.toybox) }));
    out.push(A('home_plantpot', 1640, 1320, 120, { id: 'hm_pot1', emoji: '🪴', label: '💧 물 주기', act: editing ? null : () => water('hm_pot1'), badge: thirsty('hm_pot1') ? '💧' : null }));
    out.push(A('home_plantpot', 1520, 660, 110, { id: 'hm_pot2', emoji: '🪴', label: '💧 물 주기', act: editing ? null : () => water('hm_pot2'), badge: thirsty('hm_pot2') ? '💧' : null }));
    if (!editing) TOY_AT.forEach(([x, y], i) => { if (!((h.day.toys >> i) & 1) && (i < 3 || true)) out.push(A(TOY_ART[i], x, y, 54, { id: `hm_toy${i}`, emoji: TOY_EMO[i], noShadow: 1, reach: 70, badge: '✨', label: '🧸 정리하기', act: () => tidy(i) })); });
    // 미술방 · 단짝 방
    if (open('art')) { if (!h.items.some((it) => (catalog()[it.f] || {}).use === 'draw') || true) out.push(A('prop_easel', 380, 1090, 170, { id: 'hm_easel', emoji: '🎨', col: { r: 24 }, name: '이젤', label: '🎨 그림 그리기', act: editing ? null : () => C.paint() })); }
    else out.push({ id: 'hm_lock_art', x: 700, y: 1250, h: 70, w: 70, emoji: '🔒', name: '미술방 · 3단계', col: { box: [40, 150] }, label: '🔒 미술방', act: () => { C.sfx('pop'); C.tell(SAYH.locked); } });
    if (open('pet')) { if (!h.items.some((it) => (catalog()[it.f] || {}).use === 'feed')) out.push(A('furn_p_bowl', 1900, 1280, 46, { id: 'hm_bowl', emoji: '🥣', noShadow: 1, label: '🥣 단짝 밥 주기', act: editing ? null : feed, badge: h.day.feed || !C.api.pal() ? null : '🥣' })); }
    else out.push({ id: 'hm_lock_pet', x: 1700, y: 1250, h: 70, w: 70, emoji: '🔒', name: '단짝 방 · 3단계', col: { box: [40, 150] }, label: '🔒 단짝 방', act: () => { C.sfx('pop'); C.tell(SAYH.locked); } });
    // 마당: 숲에서 찾은 꽃이 핀다 · 꽃밭에 물 주기
    const fl = C.COLLECT.flower.list.filter((x) => t.col[x[0]]);
    fl.forEach((x, i) => out.push(A(`item_${x[0]}`, 420 + i * 110, 1460, 70, { id: `hm_flo${i}`, emoji: x[2], noShadow: 1, deco: 1 })));
    out.push(A('yard_flowerbed', 1700, 1470, 90, { id: 'hm_bed', emoji: '🌷', noShadow: 1, label: '💧 꽃밭에 물 주기', act: editing ? null : () => water('hm_bed', 1), badge: thirsty('hm_bed') ? '💧' : null }));
    out.push({ id: 'hm_gate', x: 1200, y: 1690, h: 60, w: 160, deco: 1, name: '🏡 마을로', draw: () => {} });
    out.push(A('home_build', 2040, 1530, 150, { id: 'hm_build', emoji: '🔨', col: { box: [120, 30] }, name: up() >= UPS.length ? '집 고치기 · 다 했어요' : '집 고치기', label: '🔨 집 고치기', badge: up() < UPS.length && C.stars() >= UPS[up()].star ? '🔨' : null, act: editing ? null : upSheet }));
    if (up() >= 2) {
      out.push(A('home_stairs', STAIR1[0], STAIR1[1], 190, { id: 'hm_up', emoji: '🪜', col: { box: [130, 40] }, name: '2층으로', label: '🪜 계단 올라가기', act: editing ? null : () => climb(1) }));
      out.push(A('home_stairs', STAIR2[0], STAIR2[1], 190, { id: 'hm_down', emoji: '🪜', col: { box: [130, 40] }, name: '1층으로', face: -1, label: '🪜 계단 내려가기', act: editing ? null : () => climb(0) }));
      out.push(A('furn_desk', 3380, 420, 150, { id: 'hm_desk2', emoji: '✏️', col: { box: [170, 40] }, noShadow: 1, name: '공부 책상', label: '✏️ 공부하기', act: editing ? null : studyDesk, badge: h.day.study ? null : '✏️' }));
      out.push(A('home_toybox', 2820, 1240, 110, { id: 'hm_playbox', emoji: '🧸', col: { r: 30 }, name: '놀잇감 상자', label: '🧸 단짝과 놀기', act: editing ? null : () => { if (window.Buddy && window.Buddy.has()) return window.Buddy.care('play'); C.tell(SAYH.noPal); } }));
      if (open('attic')) {
        out.push(A('mt_scope', 3500, 1080, 170, { id: 'hm_scope', emoji: '🔭', col: { r: 26 }, name: '망원경', label: '🔭 하늘 보기', act: editing ? null : scope }));
        out.push(A('home_chest', 3260, 1260, 110, { id: 'hm_chest', emoji: '🧰', col: { box: [110, 30] }, name: '추억 상자', label: '🧰 추억 상자 열기', act: editing ? null : memoryBox }));
      } else out.push({ id: 'hm_lock_attic', x: 3100, y: 1250, h: 70, w: 70, emoji: '🔒', name: '다락방', col: { box: [40, 150] }, label: '🔒 다락방', act: () => { C.sfx('pop'); C.tell('다락방은 집 고치기에서 만들 수 있어요. 마당의 공사판으로 가 봐요.'); } });
    }
    // 놓아 둔 가구
    h.items.forEach((it) => { const e = itemEnt(it); if (e) out.push(e); });
    // 오늘 놀러 온 손님
    if (h.guest && h.guest.d === C.today() && !editing) { const g = guestOf(h.guest.id); if (g) out.push(A(g.art, 1380, 1230, g.h, { id: 'hm_guest', emoji: g.icon, name: g.name, wander: 120, speed: 34, hi: '안녕!', label: '🍵 같이 놀기', act: () => guestPlay(g) })); }
    if (editing && sel != null) { const it = h.items.find((q) => q.k === sel); if (it) { const f = catalog()[it.f]; out.push({ id: 'hm_sel', x: it.x, y: it.y, z: 99999, h: f.h, w: 10, deco: 1, draw: (c) => { const e = C.W().ent(`it_${it.k}`); if (!e) return; const w = e.w || f.h; c.strokeStyle = '#ff7a3c'; c.lineWidth = 6; c.setLineDash([16, 10]); c.lineDashOffset = -Date.now() / 40; c.strokeRect(e.x - w / 2 - 8, e.y - (e.flat ? f.h : f.h) - 8, w + 16, f.h + 16); c.setLineDash([]); } }); } }
    return out;
  }
  function area() {
    const lockArt = !open('art'), lockPet = !open('pet'), W2 = areaW();
    const blocks = [
      [0, 0, AW, 320], // 위쪽 벽
      [0, 720, 1120, 960], [1280, 720, AW, 960], [0, 1360, 1120, 1400], [1280, 1360, AW, 1400],
      [760, 320, 800, 520], [760, 680, 800, 720], [1560, 320, 1600, 520], [1560, 680, 1600, 720],
      [680, 960, 720, 1160], [680, 1320, 720, 1360], [1680, 960, 1720, 1160], [1680, 1320, 1720, 1360],
      [0, 320, 80, 1400], [2320, 320, AW, 1400],
    ];
    if (lockArt) blocks.push([660, 1160, 720, 1320]);
    if (lockPet) blocks.push([1680, 1160, 1740, 1320]);
    if (W2 > AW) { // 2층의 벽(1층과 이어지지 않는다 — 계단으로만 오간다)
      blocks.push([2320, 0, 2560, AH], [2400, 0, W2, 320], [2400, 720, 2740, 960], [2900, 720, W2, 960], [2400, 1360, W2, AH], [3640, 320, W2, 1400],
        [3080, 320, 3120, 520], [3080, 680, 3120, 720], [3080, 960, 3120, 1160], [3080, 1320, 3120, 1360]);
      if (!open('attic')) blocks.push([3060, 1160, 3140, 1320]);
    }
    return { id: 'home', rev: rev(), name: '우리 집', w: W2, h: AH, bg: '#9bd977', walk: [80, 322, W2 - 80, 1740], ground: { base: 'meadow', paint: (x) => paintHouse(x) }, blocks, exits: [{ x: 1100, y: 1700, w: 200, h: 60, to: 'village', at: [900, 812] }], deco: [] };
  }
  /** 집 안의 빛: 낮에는 그대로, 저녁에는 노을빛, 밤에는 어둑하고 등이 켜진다. 비·눈은 창밖에만 보인다 */
  function sky() { const s = C.sky0(); return { part: s.part, icon: s.icon, tint: s.part === 3 ? 'rgb(150,150,196)' : s.part === 2 ? 'rgb(255,228,204)' : '', lamp: s.part === 3 ? 0.55 : s.part === 2 ? 0.3 : 0 }; }
  function enter() {
    const h = hm(), s = C.sky0(), w = C.W();
    // 단짝: 밤에는 잠자리에서 자고, 낮에는 따라다닌다
    const bedIt = h.items.find((it) => ['p_bed', 'p_bed_cloud', 'p_heart', 'p_house'].includes(it.f));
    w.palStay(s.part === 3 && C.api.pal() ? (open('pet') ? { x: bedIt ? bedIt.x : 2180, y: (bedIt ? bedIt.y : 1130) + 6, sleep: 1 } : { x: 420, y: 560, sleep: 1 }) : null);
    if (h.lv && h.lv < C.level() && FORMS.some((f) => f.lv > h.lv && f.lv <= C.level())) C.later(1200, () => { C.sfx('fanfare'); C.tell(SAYH.grow); });
    h.lv = C.level(); count('visit');
    C.api.persist();
  }
  function leave() { if (editing) editEnd(true); if (C) C.W().palStay(null); }
  const arrived = () => C.tell(C.sky0().part === 3 ? SAYH.enterNight : SAYH.enter);

  // ── 생활: 약속을 고르고(틀려도 벌 없이 까닭을 듣고 다시), 몸으로 해 본다 ──
  async function ask(id) {
    const z = window.Grow.z(SAFEQ[id], SAFE, 'hm'), h = hm();
    const r = await C.quiz({ title: z.g === 'manner' ? '💛 예절 약속' : '🏠 생활 약속', ask: z.q, opts: z.opts || [z.ok, z.no], ok: 0, why: z.why, good: '맞아요! 참 잘 알고 있어요.', who: SAYH.whoHome, whoPic: C.npic('gran') });
    if (r.skip) return r;
    if (!h.safe[id]) h.safe[id] = [0, 0];
    h.safe[id][r.miss ? 1 : 0]++;
    const gs = C.gstat(z.g); if (r.miss) { gs.hint++; C.wk().hint++; } else { gs.ok++; C.wk().ok++; }
    C.api.persist();
    return r;
  }
  const act = (emoji, dur, done, src) => C.W().tool({ emoji, src: src || null, h: 60, dur: dur || 1.6, swings: 3, amp: 0.3, done });
  /** 내 몸에 하는 일은 저절로 하지 않고 손으로 직접 한다(touch.js 의 onMe) */
  const mine = (o, done) => (window.Hands ? window.Hands.onMe(C, Object.assign({ who: C.api.heroSrc && C.api.heroSrc() }, o), done) : act('✨', 1.6, done));
  const sparkle = (cols) => { const p = C.W().hero(); C.W().burst(p.x, p.y - 70, 12, cols || ['#bfe8ff', '#ffffff', '#8fd0f0']); };
  function did(k) { const h = hm(); const first = !h.day[k]; h.day[k] = (h.day[k] || 0) + 1; count(k); C.api.persist(); C.refresh(); const tr = { teeth: 'teeth', eat: 'thanks' }[k]; if (tr && window.Buddy) window.Buddy.saw(tr); return first; } // 단짝이 곁에서 보고 배운다
  async function wash(then) {
    const h = hm();
    if (!h.day.wash) { const r = await ask('wash'); if (r.skip) return; }
    C.sfx('magic'); sparkle();
    mine({ title: '🧼 손 씻기', thing: '🧼', tip: '🧼 비누를 잡고 손을 쓱쓱 문질러요', n: 3, g: (G, me, at, i) => G.rub(me(0.6, 0.24), i < 2 ? '🧼' : '🚿', { at, bits: i < 2 ? ['🫧'] : ['💧'] }) }, () => { did('wash'); C.sfx('good'); C.tell(SAYH.washDone); if (then) C.later(900, then); });
  }
  function basin() {
    C.sfx('tap');
    C.overlay(`<h2>🚰 세면대</h2><p>${SAYH.basin}</p><div class="vl-opts"><button class="vl-opt" data-b="wash"><i>🧼</i><b>손 씻기</b></button><button class="vl-opt" data-b="teeth"><i>🪥</i><b>이 닦기</b></button></div>`, (e) => {
      const b = e.target.closest('[data-b]'); if (!b) return;
      C.closeOverlay();
      if (b.dataset.b === 'wash') wash(); else teeth();
    });
    C.later(300, () => C.say(SAYH.basin));
  }
  async function teeth(then) {
    const h = hm();
    if (!h.day.teeth) { const r = await ask('teeth'); if (r.skip) return; }
    C.sfx('magic'); sparkle(['#ffffff', '#c9f0ff']);
    const fin = () => { did('teeth'); C.sfx('good'); C.tell(SAYH.teethDone); if (then) C.later(900, then); }; // 입이 크게 커지고 이를 하나하나 닦는다(teeth.js). 중간에 나가면 닦은 것으로 치지 않는다
    window.Teeth.open({ host: document.querySelector('#town'), src: C.api.heroSrc && C.api.heroSrc(), kind: 'hero', sfx: (k) => C.sfx(k), say: (t) => C.say(t), done: fin, close: () => C.api.hush() });
  }
  /** 변기: 쉬 → 물 내리기 → 손 씻기(생활 습관) */
  function toilet() {
    C.sfx('tap');
    mine({ title: '🚽 물 내리기', who: '', emoji: '🚽', thing: '👇', tip: '🚽 손잡이를 아래로 꾹 내려요', n: 1, g: (G, me) => G.swipe('down', me(0.35, 0.3), { need: 50 }) }, () => { C.sfx('whoosh'); sparkle(['#bfe8ff', '#ffffff', '#8fd0f0']); did('toilet'); C.tell(SAYH.toilet); C.later(1500, () => { C.tell(SAYH.toiletWash); C.W().walkTo('hm_basin', true); }); });
  }
  async function bath() {
    const h = hm();
    if (!h.day.bath) { const r = await ask('bath'); if (r.skip) return; }
    C.sfx('magic');
    const p = C.W().hero(); for (let i = 0; i < 4; i++) C.later(i * 400, () => C.W().burst(p.x + (Math.random() - 0.5) * 60, p.y - 60 - Math.random() * 50, 8, ['#ffffff', '#dff4ff', '#bfe8ff']));
    mine({ title: '🛁 목욕하기', thing: '🧽', tip: '🧽 거품으로 온몸을 쓱쓱 문질러요', n: 4, g: (G, me, at, i) => (i < 3 ? G.rub(me([0.3, 0.55, 0.8][i], 0.24), '🧽', { at, bits: ['🫧', '🫧', '💧'] }) : G.shake(me(0.4, 0.34), '🚿', { at, bits: ['💧'] })) }, () => { did('bath'); C.sfx('fanfare'); C.tell(SAYH.bathDone); });
  }
  // 먹을 것: 요리한 것 → 창고·바구니의 것
  const stock = (id) => { const t = C.T(); return (t.bag[id] || 0) + (t.carry[id] || 0); };
  function take(id, n) { const t = C.T(); for (let i = 0; i < n; i++) { if (t.carry[id]) { t.carry[id]--; if (!t.carry[id]) delete t.carry[id]; } else if (t.bag[id]) { t.bag[id]--; if (!t.bag[id]) delete t.bag[id]; } } }
  const good = (id) => C.item(id) || byId(MEALS, id) || (window.Forest && window.Forest.item && window.Forest.item(id)) || { name: id, icon: '🍽️' };
  const gpic = (id) => { const g = good(id); return C.pic(g.art, g.icon); };
  /** 단짝에게 먹일 때(buddy.js): 하나를 꺼내 쓴다 */
  function useFood(id) { const h = hm(); if (h.meals[id]) { h.meals[id]--; if (!h.meals[id]) delete h.meals[id]; } else take(id, 1); C.api.persist(); }
  function foods() { const h = hm(); return MEALS.filter((m) => h.meals[m.id]).map((m) => ({ id: m.id, n: h.meals[m.id], meal: 1 })).concat(EDIBLE.filter((id) => stock(id)).map((id) => ({ id, n: stock(id) }))); }
  async function eat() {
    const h = hm(), list = foods();
    if (!list.length) { C.sfx('pop'); return C.tell(SAYH.eatNone); }
    if (!h.day.wash) { const r = await ask('before'); if (r.skip) return; C.tell(SAYH.goWash); return C.later(600, () => C.W().walkTo('hm_sink', true)); }
    C.sfx('tap');
    C.overlay(`<h2>🍽️ ${SAYH.eatAsk}</h2><div class="vl-seeds">${list.map((f) => `<button class="vl-seed" data-eat="${f.id}"><i>${gpic(f.id)}</i><b>${good(f.id).name}</b><em>${f.n}개 있어요</em></button>`).join('')}</div>`, async (e) => {
      const b = e.target.closest('[data-eat]'); if (!b) return;
      const id = b.dataset.eat; C.closeOverlay();
      if (!h.day.eat) { const r = await ask('thanks'); if (r.skip) return; }
      if (h.meals[id]) { h.meals[id]--; if (!h.meals[id]) delete h.meals[id]; } else take(id, 1);
      C.sfx('good');
      const food = (window.VILLAGE_ART || {})[good(id).art] ? `<img src="${C.vsrc(good(id).art)}" alt="" draggable="false">` : good(id).icon;
      mine({ title: `🍽️ ${good(id).name} 먹기`, thing: food, tip: '🥄 잡아서 입으로 가져가 냠냠', n: 3, g: (G, me, at) => G.drag(food, me(0.4, 0.2), { from: at }), step: (i, box) => { C.sfx('pop'); box.querySelector('i').style.scale = 1 - (i + 1) * 0.2; } }, () => { const first = did('eat'); h.day.ate = 1; C.W().cheer(1.2); C.sfx('fanfare'); C.tell(first ? [SAYH.eatDone, SAYH.eatAfter] : SAYH.eatDone); });
    });
    C.later(300, () => C.say(SAYH.eatAsk));
  }
  /** 부엌 요리(cook.js: 재료를 꺼내 손수 만들고, 모자란 재료는 별로 산다)는 처음 쓸 때 받아 온다. 못 받으면 예전의 간단한 요리로 */
  let ckLoad = null;
  function cookJs() { if (window.Cook) return Promise.resolve(true); if (!ckLoad) ckLoad = new Promise((res) => { const s = document.createElement('script'); s.src = 'cook.js?v=4'; s.onload = () => res(!!window.Cook); s.onerror = () => res(false); document.head.appendChild(s); }); return ckLoad; }
  function fridge() { cookJs().then((ok) => (ok ? window.Cook.pantry(C) : fridge0())); }
  function cook() { cookJs().then((ok) => (ok ? window.Cook.open(C) : cook0())); }
  /** 단짝과 같이 요리하기(단짝 방의 단추 → buddy.js): 재료는 모두 있는 것으로 하고 요리 판에 단짝이 같이 선다 */
  function cookPal() { cookJs().then((ok) => (ok ? window.Cook.open(C, { pal: 1 }) : cook0())); }
  function fridge0() {
    C.sfx('tap');
    const t = C.T(), ids = C.ITEMS.map((c) => c.id).filter((id) => stock(id)), h = hm();
    const cells = ids.map((id) => `<span class="hm-cell"><i>${gpic(id)}</i><b>${good(id).name}</b><em>${stock(id)}</em></span>`).concat(MEALS.filter((m) => h.meals[m.id]).map((m) => `<span class="hm-cell meal"><i>${gpic(m.id)}</i><b>${m.name}</b><em>${h.meals[m.id]}</em></span>`)).join('');
    C.overlay(`<h2>🧊 냉장고</h2>${cells ? `<div class="hm-cells">${cells}</div>` : `<p>${SAYH.eatNone}</p>`}<p class="vl-sub">농장 창고와 바구니에 있는 것을 꺼내 요리해요.</p>`);
    void t;
  }
  const canCook = (m) => Object.keys(m.need).every((k) => stock(k) >= m.need[k]);
  function cook0() {
    C.sfx('tap');
    const cards = MEALS.map((m) => `<button class="vl-rec${canCook(m) ? ' can' : ''}" data-cook="${m.id}"><span class="vl-rec-pic">${gpic(m.id)}</span><b>${m.name}</b><div class="vl-needs">${Object.keys(m.need).map((k) => `<span class="${stock(k) >= m.need[k] ? 'ok' : 'no'}">${gpic(k)} ${Math.min(stock(k), m.need[k])}/${m.need[k]}</span>`).join('')}</div></button>`).join('');
    C.overlay(`<h2>🍳 ${SAYH.cookAsk}</h2><div class="vl-recs">${cards}</div><p class="vl-sub">재료는 농장 창고와 바구니, 숲 바구니에서 꺼내요.</p>`, async (e) => {
      const b = e.target.closest('[data-cook]'); if (!b) return;
      const m = byId(MEALS, b.dataset.cook), h = hm();
      if (!canCook(m)) { C.sfx('nope'); C.FX().shake(b); return C.say(SAYH.cookNone); }
      C.closeOverlay();
      if (!h.day.wash) { const r = await ask('before'); if (r.skip) return; C.tell(SAYH.goWash); return C.later(600, () => C.W().walkTo('hm_sink', true)); }
      if (!h.day.cook) { const r = await ask('fire'); if (r.skip) return; }
      Object.keys(m.need).forEach((k) => take(k, m.need[k]));
      C.sfx('magic'); C.tell(SAYH.cookFire, SAYH.whoHome);
      const p = C.W().hero(); for (let i = 0; i < 5; i++) C.later(i * 450, () => C.W().burst(p.x + 10, p.y - 130, 5, ['#ffffff', '#f3f3f3']));
      mine({ title: '🍳 요리하기', who: '', emoji: '🍲', thing: '🥄', tip: '🥄 숟가락으로 빙글빙글 저어요', n: 3, g: (G, me, at) => G.rub(me(0.45, 0.32), '🥄', { at, bits: ['♨️'] }) }, () => { h.meals[m.id] = (h.meals[m.id] || 0) + 1; did('cook'); C.mon().made = (C.mon().made || 0) + 1; C.sfx('fanfare'); C.api.confetti(20); C.tell(`${m.name} 완성! ${SAYH.cookDone}`); });
    });
    C.later(300, () => C.say(SAYH.cookAsk));
  }
  function tidy(i) {
    const h = hm(), e = C.W().ent(`hm_toy${i}`);
    if (!e) return;
    C.sfx('pop'); C.W().burst(e.x, e.y - 20, 8, ['#ffd95a', '#ff9fc0', '#8ac8f5']);
    h.day.toys |= 1 << i; count('tidy'); C.api.persist(); if (window.Buddy) window.Buddy.saw('tidy');
    const all = h.day.toys === (1 << TOY_AT.length) - 1;
    if (all) { h.day.tidy = 1; const gs = C.gstat('habit'); gs.ok++; C.wk().ok++; C.api.persist(); }
    C.refresh();
    if (all) { C.sfx('fanfare'); C.W().cheer(1.2); C.tell(SAYH.tidyAll); } else C.tell(SAYH.tidy);
  }
  function water(id, yardBed) {
    const h = hm();
    if (!thirsty(id)) { C.sfx('pop'); return C.tell(SAYH.watered); }
    C.sfx('magic');
    C.W().tool({ src: C.vsrc('tool_can'), emoji: '💧', h: 62, dur: 1.4, swings: 2, amp: 0.3, drops: 1, tip: '💧 물뿌리개를 잡고 흔들어 물을 줘요', done: () => { h.day.water[id] = 1; count('water'); C.api.persist(); const e = C.W().ent(id); if (e) C.W().burst(e.x, e.y - 50, 10, ['#bfe8ff', '#8fd0f0']); C.refresh(); C.sfx('good'); C.tell(yardBed ? SAYH.hose : SAYH.water); } });
  }
  function read() {
    const t = C.T(), mine = Object.keys(t.stat.words || {});
    const pool = (mine.length >= 3 ? mine : mine.concat(['집', '나무', '별', '꽃', '달'])).filter((w, i, a) => a.indexOf(w) === i);
    const words = pool.sort(() => Math.random() - 0.5).slice(0, 3);
    let i = 0;
    C.sfx('good');
    const page = () => {
      C.overlay(`<h2>📖 책 읽기 <small>${i + 1}/3</small></h2><p class="hm-word">${words[i]}</p><p class="vl-sub">${mine.includes(words[i]) ? '마을에서 배운 낱말이에요.' : '소리 내어 읽어 봐요.'}</p><div class="vl-row center"><button class="big-btn small ghost" data-again>🔊 다시 듣기</button><button class="big-btn small go" data-next>${i < 2 ? '다음 장 ▶' : '다 읽었어요 ▶'}</button></div>`, (e) => {
        if (e.target.closest('[data-again]')) return C.say(words[i]);
        if (!e.target.closest('[data-next]')) return;
        C.sfx('tap');
        if (++i < 3) return page();
        const ok = words[Math.floor(Math.random() * 3)];
        C.pick({ title: '📖 책에서 본 낱말', ask: `어느 글자가 ${ok}일까요?`, voice: [ok, `어느 글자가 ${ok}일까요?`], choices: words.slice().sort(() => Math.random() - 0.5), ok, g: 'ko', hint: (w) => `그건 ${w}${C.batchim(w) ? '이에요' : '예요'}. ${ok} 글자를 다시 찾아볼까요?`, done: () => { C.closeOverlay(); did('read'); C.sfx('fanfare'); C.tell(SAYH.readDone); } });
      });
      C.later(250, () => C.say(words[i]));
    };
    C.tell(SAYH.read); page();
  }
  function feed() {
    if (window.Buddy && window.Buddy.has()) return window.Buddy.care('feed'); // 키우는 단짝은 내 캐릭터가 직접 먹여 준다(buddy.js)
    const h = hm(), p = C.api.pal();
    if (!p) { C.sfx('pop'); return C.tell(SAYH.noPal); }
    if (h.day.feed) { C.sfx('pop'); return C.tell(SAYH.fed); }
    C.sfx('magic');
    mine({ title: '🥣 밥 주기', who: '', emoji: '🐾', thing: '🥄', tip: '🥄 숟가락을 잡아 단짝에게 줘요', n: 3, g: (G, me, at) => G.drag('🥄', me(0.45, 0.32), { from: at }) }, () => { did('feed'); const q = C.W().pal(); C.W().float(q.x, q.y - 110, '♥ ♥', '#ff8fb4'); q.hopT = 1.4; C.W().cheer(1); C.sfx('fanfare'); C.tell(SAYH.feed); });
  }
  // 손님: 마을 주민(사이가 한 걸음 가까워진다) · 놀이터에서 만난 친구
  function guests() {
    const t = C.T(), out = Object.keys(C.NPCS).filter((k) => C.FOLK[k]).map((k) => ({ id: k, name: C.NPCS[k].name, art: C.NPCS[k].art, icon: C.NPCS[k].icon, h: k === 'tori' ? 124 : k === 'owl' ? 140 : 152, npc: 1 }));
    const P = window.Playground;
    if (P && P.KIDS && t.pg && t.pg.kids) P.KIDS.forEach((k) => { if ((t.pg.kids[k.id] || {}).n) out.push({ id: `kid_${k.id}`, name: k.name, art: k.art, icon: k.icon, h: 132, kid: k.id }); });
    return out;
  }
  const guestOf = (id) => guests().find((g) => g.id === id);
  function invite() {
    const h = hm();
    if (h.guest && h.guest.d === C.today()) { C.sfx('pop'); return C.tell(SAYH.guestBusy); }
    C.sfx('tap');
    C.overlay(`<h2>☎️ ${SAYH.invite}</h2><div class="vl-seeds">${guests().map((g) => `<button class="vl-seed" data-inv="${g.id}"><i>${C.pic(g.art, g.icon)}</i><b>${g.name}</b></button>`).join('')}</div>`, async (e) => {
      const b = e.target.closest('[data-inv]'); if (!b) return;
      C.closeOverlay();
      const g = guestOf(b.dataset.inv);
      h.guest = { d: C.today(), id: g.id, tea: 0 }; count('invite'); C.api.persist();
      C.sfx('fanfare'); C.refresh(); C.tell(SAYH.inviteCome);
      C.later(1500, async () => { const r = await ask('guest'); if (!r.skip) C.tell(SAYH.guestHi, g.name); });
    });
    C.later(300, () => C.say(SAYH.invite));
  }
  function guestPlay(g) {
    const h = hm(), t = C.T();
    if (h.guest.tea) { C.sfx('pop'); return C.tell(SAYH.guestAgain, g.name); }
    C.sfx('magic');
    const ge = C.W().ent('hm_guest');
    mine({ title: '🍵 차 대접하기', who: (ge && ge.src) || '', emoji: '🧑', thing: '🍵', tip: '🍵 찻잔을 잡아 손님에게 드려요', n: 2, g: (G, me, at) => G.drag('🍵', me(0.5, 0.3), { from: at }) }, () => {
      h.guest.tea = 1;
      if (g.npc) t.helped[g.id] = (t.helped[g.id] || 0) + 1; else if (t.pg && t.pg.kids[g.kid]) t.pg.kids[g.kid].n++;
      const gs = C.gstat('manner'); gs.req++; C.wk().req++; if (window.Buddy) window.Buddy.saw('share');
      C.api.persist(); C.W().cheer(1.2); C.sfx('fanfare'); const e = C.W().ent('hm_guest'); if (e) C.W().float(e.x, e.y - e.h - 12, '♥', '#ff8fb4');
      C.tell(SAYH.guestTea);
    });
  }
  function photos() {
    const t = C.T(), fests = Object.keys(t.fest || {});
    C.sfx('tap');
    C.overlay(`<h2>🖼️ 가족 사진 벽</h2>${t.works.length ? `<div class="vl-works">${t.works.slice().reverse().map((w) => `<span class="vl-work"><img src="${w.img}" alt="" draggable="false"><b>${w.name}</b><small>${w.about}</small></span>`).join('')}</div>` : `<p>${SAYH.photoNone}</p>`}${fests.length ? `<p class="vl-sub">🎉 축제 도장 ${fests.length}개</p><div class="hm-cells">${fests.map((k) => `<span class="hm-cell"><i>🎉</i><b>${t.fest[k]}</b><em>${+k.slice(5)}월</em></span>`).join('')}</div>` : ''}`);
    C.later(300, () => C.say(t.works.length ? SAYH.photo : SAYH.photoNone));
  }
  // 잠자기: 이를 닦았는지 살피고, 오늘 한 일을 돌아본 뒤 잠든다. 하루를 포근하게 마무리한다
  async function sleep() {
    const h = hm(), t = C.T();
    if (!h.day.teeth && (h.day.ate || C.sky0().part >= 2)) { const r = await ask('night'); if (r.skip) return; C.tell(SAYH.sleepTeeth); return C.later(600, () => C.W().walkTo('hm_basin', true)); }
    const d = h.day, done = [[d.wash, '🧼 손 씻기'], [d.teeth, '🪥 이 닦기'], [d.bath, '🛁 목욕'], [d.eat, '🍽️ 밥 먹기'], [d.tidy, '🧸 정리'], [Object.keys(d.water).length, '💧 물 주기'], [d.read, '📖 책 읽기'], [d.feed, '🥣 단짝 밥']].filter((x) => x[0]).map((x) => x[1]);
    const st = C.reqDone ? C.reqDone() : 0;
    C.sfx('tap');
    C.overlay(`<h2>🌙 ${SAYH.sleepAsk}</h2><p class="vl-sub">오늘 한 일</p><div class="hm-cells">${done.map((x) => `<span class="hm-cell done"><b>${x}</b></span>`).join('') || '<span class="vl-none">내일은 집에서도 여러 가지를 해 봐요.</span>'}${st ? `<span class="hm-cell done"><b>💬 부탁 ${st}가지</b></span>` : ''}</div><div class="vl-row center"><button class="big-btn small ghost" data-x>조금 더 놀래요</button><button class="big-btn small go" data-sleep>잘 자요 🌙</button></div>`, (e) => {
      if (!e.target.closest('[data-sleep]')) return;
      C.closeOverlay(); C.sfx('magic'); C.api.hush();
      C.W().fadeOut(() => {
        did('sleep'); C.W().busy = false;
        const el = document.createElement('div');
        el.className = 'hm-night';
        el.innerHTML = `<div class="hm-moon">🌙</div><p>${SAYH.night}</p><div class="vl-row center"><button class="big-btn small ghost" data-wake>☀️ 아침이 됐어요</button><button class="big-btn small go" data-bye>대기실로 가요 ▶</button></div>`;
        el.addEventListener('click', (ev) => { if (ev.target.closest('[data-bye]')) { el.remove(); C.api.go('modes'); } else if (ev.target.closest('[data-wake]')) { el.remove(); C.sfx('good'); C.tell(SAYH.morning); } });
        $('#town').appendChild(el);
        C.say(SAYH.night);
      });
    });
    C.later(300, () => C.say(SAYH.sleepAsk));
    void t;
  }

  // ── 꾸미기: 끌어서 옮기고, 돌리고, 넣어 두고, 되돌린다. 산 것은 없어지지 않는다 ──
  let undo = [], drag = null, layer = null, shopTab = 'furn';
  const snapOf = () => { const h = hm(); return JSON.stringify({ items: h.items, paper: h.paper, floor: h.floor, curt: h.curt }); };
  const pushUndo = (s) => { undo.push(s || snapOf()); if (undo.length > 30) undo.shift(); };
  function redraw() { C.refresh(); if (editing) { C.W().busy = true; bar(); } }
  const center = () => { const v = C.W().view(); return { x: v.cx + v.W / v.scale / 2, y: v.cy + v.H / v.scale / 2 }; };
  function editStart() {
    if (editing) return;
    editing = true; sel = null; undo = []; C.closeOverlay(); C.api.hush();
    layer = document.createElement('div'); layer.className = 'hm-edit';
    layer.innerHTML = '<div class="hm-tools"><button class="vw-btn" data-e="shop"><i>📦</i><b>가구</b></button><button class="vw-btn" data-e="paper"><i>🎨</i><b>벽지 · 바닥</b></button><button class="vw-btn" data-e="undo"><i>↩️</i><b>되돌리기</b></button><button class="vw-btn go" data-e="done"><i>✔️</i><b>다 했어요</b></button></div><div class="hm-sel" hidden></div><p class="hm-tip">가구를 끌어서 옮겨요 · 빈 곳을 끌면 화면이 움직여요</p>';
    $('#townWorld').appendChild(layer);
    const w = C.W(), p = w.hero();
    w.camAt(p.x, p.y - 60); w.busy = true;
    const pt = (e) => { const r = layer.getBoundingClientRect(); return w.toWorld(e.clientX - r.left, e.clientY - r.top); };
    layer.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      e.preventDefault(); try { layer.setPointerCapture(e.pointerId); } catch (_) { /* 없어도 된다 */ }
      const [wx, wy] = pt(e), h = hm();
      const hit = h.items.map((it) => ({ it, e: w.ent(`it_${it.k}`) })).filter((o) => o.e && wx > o.e.x - (o.e.w || 80) / 2 - 10 && wx < o.e.x + (o.e.w || 80) / 2 + 10 && wy < o.e.y + 10 && wy > o.e.y - o.e.h - 10)
        .sort((a, b) => (kindOf(b.it) === 'rug' ? 0 : 1) - (kindOf(a.it) === 'rug' ? 0 : 1) || b.e.y - a.e.y)[0];
      if (hit) { const was = sel; sel = hit.it.k; drag = { k: hit.it.k, ox: hit.it.x - wx, oy: hit.it.y - wy, before: snapOf(), sx: e.clientX, sy: e.clientY }; if (was !== sel) { C.sfx('tap'); redraw(); } }
      else { const c0 = center(); drag = { pan: 1, sx: e.clientX, sy: e.clientY, cx: c0.x, cy: c0.y }; }
    });
    layer.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const far = Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6;
      if (far) drag.moved = 1;
      if (drag.pan) { if (drag.moved) { const v = w.view(); w.camAt(drag.cx - (e.clientX - drag.sx) / v.scale, drag.cy - (e.clientY - drag.sy) / v.scale); } return; }
      if (!drag.moved) return;
      const [wx, wy] = pt(e), it = hm().items.find((q) => q.k === drag.k), en = w.ent(`it_${drag.k}`);
      if (!it) return;
      it.x = wx + drag.ox; it.y = wy + drag.oy; fix(it);
      if (en) { en.x = it.x; en.y = it.y; if (kindOf(it) === 'wall') en.z = it.y + 40 - 0.3; }
    });
    const up = () => {
      if (!drag) return;
      const d = drag; drag = null;
      if (d.pan) { if (!d.moved && sel != null) { sel = null; redraw(); } return; }
      if (d.moved) { pushUndo(d.before); C.api.persist(); C.sfx('pop'); redraw(); }
    };
    layer.addEventListener('pointerup', up); layer.addEventListener('pointercancel', up);
    layer.addEventListener('click', (e) => {
      const b = e.target.closest('[data-e]'); if (!b) return;
      const k = b.dataset.e, h = hm();
      C.sfx('tap');
      if (k === 'done') return editEnd();
      if (k === 'shop') return shop(shopTab === 'paper' ? 'furn' : shopTab);
      if (k === 'paper') return shop('paper');
      if (k === 'undo') {
        if (!undo.length) return C.tell(SAYH.undoNone);
        const s = JSON.parse(undo.pop()); h.items = s.items; h.paper = s.paper; h.floor = s.floor; h.curt = s.curt; sel = null; C.api.persist(); return redraw();
      }
      const it = h.items.find((q) => q.k === sel); if (!it) return;
      if (k === 'flip') { pushUndo(); it.fl = it.fl === -1 ? 1 : -1; C.api.persist(); return redraw(); }
      if (k === 'keep') { pushUndo(); h.items = h.items.filter((q) => q !== it); sel = null; C.api.persist(); C.sfx('pop'); return redraw(); }
    });
    redraw(); C.tell(SAYH.edit);
  }
  function bar() {
    if (!layer) return;
    const s = layer.querySelector('.hm-sel'), it = hm().items.find((q) => q.k === sel);
    s.hidden = !it;
    if (it) { const f = catalog()[it.f]; s.innerHTML = `<b>${f.name}</b><button class="vw-btn" data-e="flip"><i>🔄</i><b>돌리기</b></button><button class="vw-btn" data-e="keep"><i>📦</i><b>넣어 두기</b></button>`; }
  }
  function editEnd(silent) {
    if (!editing) return;
    editing = false; sel = null; drag = null;
    if (layer) layer.remove(); layer = null;
    const w = C.W(); w.camAt(null); w.busy = false;
    count('decor'); C.api.persist();
    if (!silent) { C.refresh(); C.sfx('good'); C.tell(SAYH.editDone); }
  }
  function place(fid) {
    const h = hm(), c = center();
    pushUndo();
    h.seq = (h.seq || 0) + 1;
    const it = fix({ k: h.seq, f: fid, x: c.x, y: c.y + 40, fl: 1 });
    h.items.push(it); C.T().own[fid] = 1; sel = it.k;
    C.api.persist(); C.closeOverlay(); redraw(); C.sfx('good'); C.tell(SAYH.put);
  }
  const swatch = (p) => `background:${p.c[0]};border-color:${p.c[1]}`;
  const heroRoomForPaper = () => { const c = editing ? center() : C.W().hero(); const r = INDOOR.filter((q) => open(q)).sort((a, b) => dRoom(a, c) - dRoom(b, c))[0]; return r || ROOM.living; };
  function shop(tab) {
    shopTab = tab;
    const t = C.T(), h = hm(), cat = catalog(), r = heroRoomForPaper();
    const tabs = `<div class="hm-tabs">${TABS.map(([k, n]) => `<button class="hm-tab${k === tab ? ' on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>`;
    let body;
    if (tab === 'paper') {
      const row = (title, list, cur, kind) => `<h3 class="hm-h3">${title}</h3><div class="hm-sw">${list.map((p) => { const own = !p.star || h.has[p.id]; return `<button class="hm-swatch${cur === p.id ? ' on' : ''}" data-set="${kind}" data-id="${p.id}"><i style="${swatch(p)}"></i><b>${p.name}</b><em>${cur === p.id ? '쓰는 중' : own ? '바꾸기' : `⭐ ${p.star}`}</em></button>`; }).join('')}</div>`;
      body = `<p class="vl-sub">${r.icon} ${r.name}의 벽지 · 바닥 · 커튼</p>${row('벽지', PAPER, h.paper[r.id] || r.paper, 'paper')}${row('바닥', FLOOR, h.floor[r.id] || r.floor, 'floor')}${row('커튼', CURT, h.curt[r.id] || 'c_yellow', 'curt')}`;
    } else {
      const list = Object.values(cat).filter((f) => (tab === 'keep' ? t.own[f.id] && !placed(f.id) : f.cat === tab));
      const card = (f) => { const on = placed(f.id), own = t.own[f.id]; return `<button class="vl-seed fur${on ? ' on' : ''}" data-f="${f.id}"><i>${C.pic(f.art, f.icon)}</i><b>${f.name}</b><em>${on ? '놓여 있어요' : own ? '꺼내 놓기' : `⭐ ${f.price}`}</em></button>`; };
      const themes = list.map((f) => f.theme).filter((x, i, a) => a.indexOf(x) === i);
      body = list.length ? themes.map((th) => `${tab === 'keep' ? '' : `<h3 class="hm-h3">${th}</h3>`}<div class="vl-seeds furs">${list.filter((f) => f.theme === th).map(card).join('')}</div>`).join('') : `<p>${tab === 'keep' ? SAYH.keepNone : ''}</p>`;
    }
    C.overlay(`<h2>🛠️ 집 꾸미기</h2>${tabs}<div class="hm-shop">${body}</div>`, (e) => {
      const tb = e.target.closest('[data-tab]'); if (tb) { C.sfx('tap'); return shop(tb.dataset.tab); }
      const fb = e.target.closest('[data-f]'), sb = e.target.closest('[data-set]');
      if (fb) {
        const f = cat[fb.dataset.f];
        if (placed(f.id)) { const it = h.items.find((q) => q.f === f.id); sel = it.k; C.closeOverlay(); C.W().camAt(it.x, it.y - 60); C.sfx('tap'); return redraw(); }
        if (t.own[f.id]) return place(f.id);
        if (C.stars() < f.price) { C.sfx('nope'); C.FX().shake(fb); return C.say(SAYH.short); }
        return C.pay(f.price, `furn:${f.id}`, (ok) => { if (!ok) return C.payFail(fb); C.sfx('buy'); C.hud(); place(f.id); });
      }
      if (sb) {
        const kind = sb.dataset.set, id = sb.dataset.id, p = byId(kind === 'paper' ? PAPER : kind === 'floor' ? FLOOR : CURT, id);
        const apply = () => { pushUndo(); h[kind][r.id] = id; C.api.persist(); C.sfx('good'); redraw(); shop('paper'); };
        if (!p.star || h.has[id]) return apply();
        if (C.stars() < p.star) { C.sfx('nope'); C.FX().shake(sb); return C.say(SAYH.short); }
        return C.pay(p.star, `home:${id}`, (ok) => { if (!ok) return C.payFail(sb); h.has[id] = 1; C.sfx('buy'); C.hud(); C.say(SAYH.bought); apply(); });
      }
    });
    if (tab === 'paper') C.later(300, () => C.say(SAYH.paper));
  }

  // ── 집 밖 ── 집 모양은 마을 단계에 따라 늘어나고(작은 초가집 → 초가집 → 기와집 → 이층집), 지붕·벽·문 빛깔은 그림을 물들여 만든다
  // door · wins · chim = 그림 안의 자리(0~1). 가림판(ext/mask_*.png)의 빨강=지붕 · 초록=벽 · 파랑=문 (tools/house_mask.py 가 만든다)
  const FORMS = [
    { id: 'hut', name: '작은 초가집', lv: 1, src: 'assets/ep1/prop_house_a.webp', h: 250, box: [196, 62], door: [0.3, 0.76], wins: [[0.12, 0.74]], chim: [0.66, 0.2], smoke: 30 },
    { id: 'choga', name: '초가집', lv: 2, src: 'assets/village/bld_house2.webp', h: 310, box: [280, 74], door: [0.37, 0.62], wins: [[0.62, 0.74]], chim: [0.7, 0.2], smoke: 60 },
    { id: 'giwa', name: '기와집', lv: 3, src: 'assets/village/bld_house3.webp', h: 350, box: [280, 84], door: [0.745, 0.57], wins: [[0.24, 0.74], [0.53, 0.79]], chim: [0.66, 0.3], smoke: 50 },
    { id: 'two', name: '이층집', lv: 5, src: 'assets/village/bld_house4.webp', h: 430, box: [280, 84], door: [0.705, 0.63], wins: [[0.25, 0.8], [0.54, 0.85]], chim: [0.7, 0.22], smoke: 50 },
  ];
  const COLS = (list) => list.map(([id, name, c, star]) => ({ id, name, c, star }));
  const EXT = {
    roof: { name: '지붕 빛깔', list: COLS([['', '그대로', null], ['red', '빨강 지붕', [214, 84, 70], 60], ['blue', '파랑 지붕', [78, 132, 208], 60], ['green', '초록 지붕', [96, 168, 92], 60], ['purple', '보라 지붕', [150, 110, 200], 60], ['orange', '주황 지붕', [240, 150, 60], 60], ['pink', '분홍 지붕', [240, 140, 170], 60]]) },
    wall: { name: '벽 빛깔', list: COLS([['', '그대로', null], ['sky', '하늘빛 벽', [176, 216, 244], 50], ['lemon', '레몬빛 벽', [255, 236, 150], 50], ['mint', '민트빛 벽', [176, 232, 200], 50], ['peach', '복숭아빛 벽', [255, 204, 176], 50], ['lilac', '연보라 벽', [220, 200, 244], 50]]) },
    door: { name: '문 빛깔', list: COLS([['', '그대로', null], ['red', '빨간 문', [208, 74, 62], 40], ['blue', '파란 문', [70, 126, 204], 40], ['green', '초록 문', [84, 160, 96], 40], ['yellow', '노란 문', [244, 196, 64], 40]]) },
    win: { name: '창가 · 문 꾸밈', list: [{ id: '', name: '없음' }, { id: 'flowerbox', name: '창가 꽃 상자', art: 'ext_flowerbox', icon: '🌼', star: 70 }, { id: 'lantern', name: '문 앞 초롱', art: 'ext_lantern', icon: '🏮', star: 60 }, { id: 'wreath', name: '문 꽃 리스', art: 'ext_wreath', icon: '💐', star: 50 }] },
    chim: { name: '굴뚝', list: [{ id: '', name: '없음' }, { id: 'brick', name: '벽돌 굴뚝', art: 'ext_chimney_brick', icon: '🧱', star: 80 }, { id: 'stone', name: '돌 굴뚝', art: 'ext_chimney_stone', icon: '🪨', star: 100 }] },
    fence: { name: '울타리', list: [{ id: '', name: '없음' }, { id: 'wood', name: '나무 울타리', icon: '🪵', c: ['#c08a55', '#8a5a34'], star: 100 }, { id: 'white', name: '하얀 울타리', icon: '🤍', c: ['#ffffff', '#b9c4ca'], star: 120 }, { id: 'stone', name: '돌담', icon: '🪨', c: ['#d6cfbf', '#9c9584'], star: 160 }, { id: 'flower', name: '꽃 울타리', icon: '🌸', c: ['#8fce6a', '#5fa544'], star: 150 }] },
    path: { name: '집 앞 길', list: [{ id: '', name: '흙길' }, { id: 'stone', name: '디딤돌 길', icon: '⚪', star: 60 }, { id: 'brick', name: '벽돌 길', icon: '🟧', star: 90 }, { id: 'flower', name: '꽃길', icon: '🌷', star: 120 }] },
    plate: { name: '문패', list: [{ id: '', name: '나무 문패', icon: '🪧' }, { id: 'star', name: '별 문패', icon: '⭐', star: 50 }, { id: 'heart', name: '하트 문패', icon: '💗', star: 50 }, { id: 'none', name: '문패 없음', icon: '·' }] },
  };
  const YARD = [ // 마당(마을에서 보인다). at = 집 발밑에서 떨어진 자리
    { id: 'flower', name: '꽃밭', icon: '🌷', art: 'yard_flowerbed', h: 80, at: [-100, 112], star: 100 }, { id: 'tree', name: '감나무', icon: '🌳', src: 'ep:prop_persimmon', h: 240, at: [-250, -96], star: 150, col: { r: 22 } },
    { id: 'bench', name: '평상', icon: '🪑', art: 'yard_pyeongsang', h: 96, at: [262, 98], star: 180, col: { box: [150, 40] } },
    { id: 'jars', name: '장독대', icon: '🏺', src: 'ep:prop_jars', h: 110, at: [-262, 30], star: 120, col: { r: 34 } }, { id: 'swing', name: '그네', icon: '🛝', art: 'yard_swing', h: 190, at: [258, -84], star: 250, col: { box: [120, 30] } },
  ];
  const YRECT = [-336, -250, 336, 130]; // 울타리가 서는 테두리(집 발밑 기준)
  const ext = () => hm().ext;
  const formOk = (f) => f.lv <= C.level() || (f.id === 'two' ? up() >= 2 : f.lv <= 3 && up() >= 1); // 집 고치기로도 모양이 열린다
  const formNow = () => { const e = ext(), pick = FORMS.find((f) => f.id === e.form && formOk(f)); return pick || FORMS.filter(formOk).pop(); };
  const hcv = {}, lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
  /** 고른 빛깔로 물들이고 꾸밈을 붙인 집 그림 한 장(같은 차림이면 만들어 둔 것을 다시 쓴다) */
  function houseCanvas(form, e) {
    const f = form || formNow(), x = e || ext(), key = [f.id, x.roof, x.wall, x.door, x.win, x.chim].join('|');
    if (hcv[key]) return hcv[key];
    const base = img(f.src), mask = img(`assets/village/ext/mask_${f.id}.png`);
    const need = ['win', 'chim'].map((k) => byId(EXT[k].list, x[k] || '')).filter((o) => o && o.art).map((o) => img(`assets/village/${o.art}.webp`));
    if (!base || !mask || need.some((i) => !i)) return null;
    const s = Math.min(1, 560 / base.naturalHeight), w = Math.round(base.naturalWidth * s), h = Math.round(base.naturalHeight * s), top = Math.round(h * 0.16);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h + top; // 굴뚝이 지붕 위로 솟을 자리
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.drawImage(base, 0, top, w, h);
    const tints = [byId(EXT.roof.list, x.roof || ''), byId(EXT.wall.list, x.wall || ''), byId(EXT.door.list, x.door || '')].map((o) => (o && o.c) || null);
    if (tints.some(Boolean)) {
      const m = document.createElement('canvas'); m.width = w; m.height = h; const mc = m.getContext('2d', { willReadFrequently: true }); mc.drawImage(mask, 0, 0, w, h);
      const d = c.getImageData(0, top, w, h), md = mc.getImageData(0, 0, w, h).data, p = d.data, sum = [0, 0, 0], n = [0, 0, 0];
      for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) if (md[i + k] > 127) { sum[k] += lum(p[i], p[i + 1], p[i + 2]); n[k]++; }
      for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) {
        const tc = tints[k]; if (!tc || md[i + k] <= 60) continue;
        const g = Math.pow(lum(p[i], p[i + 1], p[i + 2]) / (sum[k] / (n[k] || 1) || 128), 0.9), a = md[i + k] / 255;
        for (let q = 0; q < 3; q++) p[i + q] = p[i + q] * (1 - a) + Math.min(255, tc[q] * g) * a;
        break;
      }
      c.putImageData(d, 0, top);
    }
    const put = (o, nx, ny, hh, mid) => { const im = img(`assets/village/${o.art}.webp`), ww = (im.naturalWidth / im.naturalHeight) * hh; c.drawImage(im, nx * w - ww / 2, top + ny * h - (mid ? hh / 2 : hh), ww, hh); };
    const ch = byId(EXT.chim.list, x.chim || ''), wn = byId(EXT.win.list, x.win || '');
    if (ch && ch.art) put(ch, f.chim[0], f.chim[1], h * 0.2);
    if (wn && wn.id === 'flowerbox') f.wins.forEach(([nx, ny]) => put(wn, nx, ny, h * 0.1));
    if (wn && wn.id === 'lantern') put(wn, f.door[0] - 0.09, f.door[1] - 0.02, h * 0.15);
    if (wn && wn.id === 'wreath') put(wn, f.door[0], f.door[1] - 0.06, h * 0.11, 1);
    cv.topPad = top / (h + top);
    return (hcv[key] = cv);
  }
  function drawFence(c, st, x0, y0, x1, y1, front) {
    const o = byId(EXT.fence.list, st || ''); if (!o || !o.c) return;
    const seg = (ax, ay, bx, by) => {
      const L = Math.hypot(bx - ax, by - ay);
      if (st === 'stone') { c.fillStyle = o.c[0]; c.strokeStyle = o.c[1]; c.lineWidth = 3; const n = Math.max(1, Math.round(L / 34)); for (let i = 0; i < n; i++) { const px = ax + ((bx - ax) * (i + 0.5)) / n, py = ay + ((by - ay) * (i + 0.5)) / n; [0, 1].forEach((r) => { c.beginPath(); c.ellipse(px + (r ? 8 : -6), py - 10 - r * 16, 19, 11, 0, 0, 7); c.fill(); c.stroke(); }); } return; }
      c.strokeStyle = o.c[1]; c.lineWidth = 6; [-14, -30].forEach((dy) => { c.beginPath(); c.moveTo(ax, ay + dy); c.lineTo(bx, by + dy); c.stroke(); });
      const n = Math.max(1, Math.round(L / 30));
      for (let i = 0; i <= n; i++) { const px = ax + ((bx - ax) * i) / n, py = ay + ((by - ay) * i) / n; c.fillStyle = o.c[0]; c.strokeStyle = o.c[1]; c.lineWidth = 2; c.beginPath(); c.moveTo(px - 6, py); c.lineTo(px - 6, py - 38); c.lineTo(px, py - 46); c.lineTo(px + 6, py - 38); c.lineTo(px + 6, py); c.closePath(); c.fill(); c.stroke(); if (st === 'flower' && i % 2 === 0) { c.fillStyle = ['#ff8fb4', '#ffd95a', '#ffffff'][i % 3]; c.beginPath(); c.arc(px, py - 44, 7, 0, 7); c.fill(); } }
    };
    const mx = (x0 + x1) / 2;
    if (front) { seg(x0, y1, mx - 70, y1); seg(mx + 70, y1, x1, y1); } else { seg(x0, y0, x1, y0); seg(x0, y0, x0, y1); seg(x1, y0, x1, y1); }
  }
  function drawPath(c, st, x, y0, y1) {
    if (st === 'stone') { for (let y = y0, i = 0; y < y1; y += 46, i++) { c.fillStyle = '#ece6d6'; c.strokeStyle = '#b9ae97'; c.lineWidth = 3; c.beginPath(); c.ellipse(x + (i % 2 ? 14 : -14), y, 32, 15, 0, 0, 7); c.fill(); c.stroke(); } }
    else if (st === 'brick') { for (let y = y0, j = 0; y < y1; y += 22, j++) for (let i = -2; i < 2; i++) { c.fillStyle = (i + j) % 2 ? '#d98a5c' : '#c9774a'; c.strokeStyle = '#a05c36'; c.lineWidth = 2; c.fillRect(x + i * 22 + (j % 2) * 11 - 6, y, 21, 20); c.strokeRect(x + i * 22 + (j % 2) * 11 - 6, y, 21, 20); } }
    else if (st === 'flower') { for (let y = y0, i = 0; y < y1; y += 40, i++) [-58, 58].forEach((dx, k) => { c.fillStyle = '#6dba52'; c.beginPath(); c.arc(x + dx, y, 9, 0, 7); c.fill(); c.fillStyle = ['#ff8fb4', '#ffd95a', '#ffffff', '#c3a2f0'][(i + k) % 4]; for (let q = 0; q < 5; q++) { c.beginPath(); c.arc(x + dx + Math.cos(q * 1.257) * 7, y - 6 + Math.sin(q * 1.257) * 7, 4.5, 0, 7); c.fill(); } c.fillStyle = '#ffb347'; c.beginPath(); c.arc(x + dx, y - 6, 3.5, 0, 7); c.fill(); }); }
  }
  function drawPlate(c, e) {
    const st = ext().plate || '', nm = `${C.api.name() || '우리'}네 집`;
    c.fillStyle = '#9a6638'; c.fillRect(e.x - 4, e.y - 62, 8, 62);
    c.font = '900 21px sans-serif'; const tw = Math.max(96, c.measureText(nm).width + 44);
    c.fillStyle = st === 'star' ? '#fff3c4' : st === 'heart' ? '#ffe1ec' : '#f1d7a8'; c.strokeStyle = '#8a5a34'; c.lineWidth = 4;
    c.beginPath(); if (c.roundRect) c.roundRect(e.x - tw / 2, e.y - 106, tw, 46, 12); else c.rect(e.x - tw / 2, e.y - 106, tw, 46); c.fill(); c.stroke();
    c.fillStyle = '#4a3424'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(nm, e.x + (st ? 10 : 0), e.y - 82);
    if (st) { c.font = '18px sans-serif'; c.fillText(st === 'star' ? '⭐' : '💗', e.x - tw / 2 + 18, e.y - 82); }
    c.textBaseline = 'alphabetic';
  }
  /** 마을에 서는 우리 집과 마당(village.js 의 villageEnts 가 부른다). L = 집 발밑 [x, y] */
  function villageEnts(L, more) {
    const e = ext(), f = formNow(), out = [], hx = L[0], hy = L[1];
    out.push(Object.assign({ id: 'house', x: hx, y: hy, h: f.h, w: Math.round(f.h * 1.1), col: { box: f.box }, name: '우리 집', glow: 210, glowY: 0.42, fxx: f.smoke,
      draw: (c, en, G) => { const cv = houseCanvas(f, e), b = cv || G.pic(f.src); G.shadow(en.x, en.y, f.box[0] * 0.55, 0.2); if (b) G.sprite(b, en.x, en.y, cv ? f.h / (1 - cv.topPad) : f.h); } }, more));
    if (e.fence) { const a = YRECT[0], b = YRECT[1], c2 = YRECT[2], d = YRECT[3]; out.push({ id: 'hm_fence_b', x: hx, y: hy + d, flat: 1, d: d - b, h: d - b, w: c2 - a, deco: 1, draw: (c) => drawFence(c, e.fence, hx + a, hy + b, hx + c2, hy + d, 0) }); out.push({ id: 'hm_fence_f', x: hx, y: hy + d, h: 50, w: c2 - a, deco: 1, draw: (c) => drawFence(c, e.fence, hx + a, hy + b, hx + c2, hy + d, 1) }); }
    if (e.path) out.push({ id: 'hm_path', x: hx, y: hy + 400, flat: 1, d: 360, h: 360, w: 140, deco: 1, draw: (c) => drawPath(c, e.path, hx, hy + 52, hy + 400) });
    if (e.plate !== 'none') out.push({ id: 'hm_plate', x: hx - 176, y: hy + 62, h: 110, w: 120, col: { r: 10 }, draw: drawPlate, label: '🎨 집 밖 꾸미기', act: () => extSheet() });
    else out.push({ id: 'hm_plate', x: hx - 176, y: hy + 62, h: 44, w: 60, emoji: '🎨', noShadow: 1, label: '🎨 집 밖 꾸미기', act: () => extSheet() });
    YARD.forEach((y) => { if (!e.yard[y.id]) return; const o = { id: `hm_y_${y.id}`, col: y.col || null, deco: 1, emoji: y.icon }; out.push(y.src ? Object.assign({ x: hx + y.at[0], y: hy + y.at[1], h: y.h, w: y.h * 0.9, src: C.esrc(y.src.slice(3)) }, o) : A(y.art, hx + y.at[0], hy + y.at[1], y.h, o)); });
    return out;
  }
  /** 마당을 꾸몄으면 그 안에 저절로 자라던 나무·덤불은 치운다(울타리 안이 마당이 된다) */
  const yardClear = (L) => { const e = ext(); return e.fence || Object.keys(e.yard).some((k) => e.yard[k]) ? [L[0] + YRECT[0] - 30, L[1] + YRECT[1] - 40, L[0] + YRECT[2] + 30, L[1] + YRECT[3] + 30] : null; };
  function extSheet() {
    const e = ext(), h = hm(), lv = C.level();
    C.sfx('tap');
    const chip = (k, o) => { const own = !o.star || h.has[`x_${k}_${o.id}`], on = (e[k] || '') === o.id, col = o.c && !o.art ? (Array.isArray(o.c[0]) || typeof o.c[0] === 'string' ? o.c[0] : `rgb(${o.c})`) : ''; return `<button class="hm-swatch${on ? ' on' : ''}" data-xt="${k}" data-id="${o.id}"><i ${col ? `style="background:${col};border-color:#fff"` : ''}>${o.art ? C.pic(o.art, o.icon) : col ? '' : o.icon || '·'}</i><b>${o.name}</b><em>${on ? '쓰는 중' : own ? '바꾸기' : `⭐ ${o.star}`}</em></button>`; };
    const forms = `<h3 class="hm-h3">집 모양</h3><div class="hm-sw">${FORMS.map((f) => { const ok = formOk(f), on = formNow().id === f.id; return `<button class="hm-swatch${on ? ' on' : ''}${ok ? '' : ' lock'}" data-form="${f.id}"><i><img class="vl-art" src="${f.src}" alt="" draggable="false"></i><b>${f.name}</b><em>${on ? '쓰는 중' : ok ? '바꾸기' : `🔒 ${f.lv}단계`}</em></button>`; }).join('')}</div>`;
    const yard = `<h3 class="hm-h3">마당</h3><div class="hm-sw">${YARD.map((y) => { const own = h.has[`x_yard_${y.id}`], on = e.yard[y.id]; return `<button class="hm-swatch${on ? ' on' : ''}" data-yard="${y.id}"><i>${y.art ? C.pic(y.art, y.icon) : y.icon}</i><b>${y.name}</b><em>${on ? '놓여 있어요 · 치우기' : own ? '놓기' : `⭐ ${y.star}`}</em></button>`; }).join('')}</div>`;
    C.overlay(`<h2>🏡 집 밖 꾸미기</h2><canvas class="hm-prev" width="420" height="300"></canvas><div class="hm-shop"><button class="big-btn go hm-upbtn" data-hmup>🔨 집 고치기${up() >= UPS.length ? ' · 다 했어요' : ` · ${UPS[up()].name}`}</button>${forms}${Object.keys(EXT).map((k) => `<h3 class="hm-h3">${EXT[k].name}</h3><div class="hm-sw">${EXT[k].list.map((o) => chip(k, o)).join('')}</div>`).join('')}${yard}</div>`, (ev) => {
      if (ev.target.closest('[data-hmup]')) return upSheet();
      const fb = ev.target.closest('[data-form]'), xb = ev.target.closest("[data-xt]"), yb = ev.target.closest('[data-yard]');
      const done = () => { count('ext'); C.api.persist(); C.sfx('good'); C.refresh(); const sc = $('#town .vl-over .vl-sheet'), st = sc ? sc.scrollTop : 0; extSheet(); const s2 = $('#town .vl-over .vl-sheet'); if (s2) s2.scrollTop = st; };
      if (fb) { const f = byId(FORMS, fb.dataset.form); if (!formOk(f)) { C.sfx('pop'); return C.say(`${f.name}${C.batchim(f.name) ? '은' : '는'} 마을이 ${f.lv}단계가 되면 지을 수 있어요.`); } e.form = f.id; return done(); }
      if (xb) {
        const k = xb.dataset.xt, o = byId(EXT[k].list, xb.dataset.id), key = `x_${k}_${o.id}`;
        if (!o.star || h.has[key]) { e[k] = o.id; return done(); }
        if (C.stars() < o.star) { C.sfx('nope'); C.FX().shake(xb); return C.say(SAYH.short); }
        return C.pay(o.star, `home:${key}`, (ok) => { if (!ok) return C.payFail(xb); h.has[key] = 1; e[k] = o.id; C.sfx('buy'); C.hud(); done(); });
      }
      if (yb) {
        const y = byId(YARD, yb.dataset.yard), key = `x_yard_${y.id}`;
        if (h.has[key]) { e.yard[y.id] = e.yard[y.id] ? 0 : 1; return done(); }
        if (C.stars() < y.star) { C.sfx('nope'); C.FX().shake(yb); return C.say(SAYH.short); }
        return C.pay(y.star, `home:${key}`, (ok) => { if (!ok) return C.payFail(yb); h.has[key] = 1; e.yard[y.id] = 1; C.sfx('buy'); C.hud(); done(); });
      }
    });
    const cv = $('#town .vl-over .hm-prev');
    let tries = 0;
    const paint = () => { if (!cv.isConnected) return; if (!drawOutside(cv) && ++tries < 40) setTimeout(paint, 150); };
    paint();
    if (!h.extTold) { h.extTold = 1; C.api.persist(); C.later(300, () => C.say(SAYH.ext)); }
  }
  /** 집 밖 모습을 그림판 하나에 그린다(꾸미기 미리 보기 · 보호자 화면). 그림이 아직 덜 왔으면 false */
  function drawOutside(cv) {
    const c = cv.getContext('2d'), e = ext(), f = formNow(), hc = houseCanvas(f, e), W2 = cv.width, H2 = cv.height;
    c.setTransform(1, 0, 0, 1, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, H2); g.addColorStop(0, '#bfe6ff'); g.addColorStop(0.5, '#e6f6ff'); g.addColorStop(0.51, '#9bd977'); g.addColorStop(1, '#84c95f'); c.fillStyle = g; c.fillRect(0, 0, W2, H2);
    const k = H2 / 640; c.setTransform(k, 0, 0, k, W2 / 2, H2 * 0.76);
    c.fillStyle = '#e2c08a'; c.fillRect(-46, 20, 92, 140);
    drawPath(c, e.path, 0, 40, 150);
    drawFence(c, e.fence, YRECT[0], YRECT[1], YRECT[2], YRECT[3], 0);
    let ok = !!hc;
    const things = YARD.filter((y) => e.yard[y.id]).map((y) => ({ y: y.at[1], f: () => { const im = img(y.src ? C.esrc(y.src.slice(3)) : `assets/village/${y.art}.webp`); if (!im) { ok = false; return; } const w = (im.naturalWidth / im.naturalHeight) * y.h; c.drawImage(im, y.at[0] - w / 2, y.at[1] - y.h, w, y.h); } }));
    things.push({ y: 0, f: () => { if (hc) { const hh = f.h / (1 - hc.topPad), w = (hc.width / hc.height) * hh; c.drawImage(hc, -w / 2, -hh, w, hh); } } });
    if (e.plate !== 'none') things.push({ y: 62, f: () => drawPlate(c, { x: -176, y: 62 }) });
    things.sort((a, b) => a.y - b.y).forEach((t) => t.f());
    drawFence(c, e.fence, YRECT[0], YRECT[1], YRECT[2], YRECT[3], 1);
    c.setTransform(1, 0, 0, 1, 0, 0);
    return ok;
  }
  /** 집 안 모습을 그림판 하나에 그린다(보호자 화면의 집 구경) */
  function drawInside(cv) {
    const c = cv.getContext('2d'), k = cv.width / AW, h = hm(), cat = catalog();
    c.setTransform(k, 0, 0, k, 0, 0); paintHouse(c);
    let ok = true;
    const FIX = [['home_stove', 940, 404, 170], ['home_sink', 1130, 404, 170], ['home_fridge', 1310, 408, 220], ['home_table', 1180, 640, 150], ['home_basin', 1740, 410, 210], ['home_toilet', 1905, 418, 150], ['home_bath', 2150, 440, 150], ['home_phone', 1560, 1050, 120], ['home_toybox', 800, 1300, 110], ['home_plantpot', 1640, 1320, 120]];
    const list = FIX.map(([a, x, y, hh]) => ({ a, x, y, hh, z: y })).concat(h.items.map((it) => { const f = cat[it.f]; return f ? { a: f.art, x: it.x, y: it.y, hh: f.h, z: f.kind === 'rug' ? -1 : f.kind === 'wall' ? it.y + 39 : it.y, fl: it.fl } : null; }).filter(Boolean));
    INDOOR.forEach((r) => { if (open(r)) r.win.forEach((wx) => { c.fillStyle = '#fffaf0'; c.fillRect(wx - 84, r.y0 - 189, 168, 130); c.fillStyle = '#9fd4f5'; c.fillRect(wx - 75, r.y0 - 180, 150, 112); const cu = byId(CURT, h.curt[r.id] || 'c_yellow') || CURT[0]; c.fillStyle = cu.c[0]; c.fillRect(wx - 96, r.y0 - 196, 40, 150); c.fillRect(wx + 56, r.y0 - 196, 40, 150); }); });
    list.sort((a, b) => a.z - b.z).forEach((o) => { const im = img(`assets/village/${o.a}.webp`); if (!im) { ok = false; return; } const w = (im.naturalWidth / im.naturalHeight) * o.hh; c.save(); c.translate(o.x, o.y); if (o.fl === -1) c.scale(-1, 1); c.drawImage(im, -w / 2, -o.hh, w, o.hh); c.restore(); });
    c.setTransform(1, 0, 0, 1, 0, 0);
    return ok;
  }
  // ── 보호자 화면: 집 구경 + 생활 습관 기록 ──
  function parentHtml() {
    const h = hm(), n = h.n, solo = SAFE.filter((s) => (h.safe[s.id] || [0, 0])[0] > 0).length;
    const f = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
    setTimeout(parentDraw, 60);
    return `<section><h3>집 구경 <em>(지금 아이가 꾸민 집)</em></h3><div class="hm-snaps"><figure><canvas id="hmSnapIn" width="720" height="534"></canvas><figcaption>집 안 · 놓은 가구 ${h.items.length}개</figcaption></figure><figure><canvas id="hmSnapOut" width="420" height="300"></canvas><figcaption>집 밖 · ${formNow().name}</figcaption></figure></div>
      <dl class="vp-facts">${f('손 씻기', `${n.wash || 0}번`)}${f('이 닦기', `${n.teeth || 0}번`)}${f('목욕', `${n.bath || 0}번`)}${f('밥 먹기', `${n.eat || 0}번`)}${f('요리', `${n.cook || 0}번`)}${f('장난감 정리', `${n.tidy || 0}개`)}${f('화분 물 주기', `${n.water || 0}번`)}${f('책 읽기', `${n.read || 0}번`)}${f('단짝 밥 주기', `${n.feed || 0}번`)}${f('손님 초대', `${n.invite || 0}번`)}${f('잠자리에 들기', `${n.sleep || 0}번`)}${f('스스로 지킨 생활 약속', `${solo}/${SAFE.length}가지`)}</dl>
      <p class="vp-note">집 고치기 ${up()}/${UPS.length}단계(넓은 집 ⭐300 · 이층 ⭐600 · 다락방 ⭐300, 별로 하는 공사)${up() >= 2 ? ` · 공부방에서 공부 ${n.study || 0}번` : ''}. 집 안 활동은 별을 주지 않고 습관으로만 기록됩니다. 가구·벽지·집 밖 꾸밈은 별로 사며, 한 번 산 것은 치워도 없어지지 않습니다.</p></section>${window.Cook ? window.Cook.parentHtml() : ''}`;
  }
  function parentDraw() {
    const a = $('#hmSnapIn'), b = $('#hmSnapOut');
    let tries = 0;
    const go = () => { if (!a || !a.isConnected) return; const ok1 = drawInside(a), ok2 = drawOutside(b); if ((!ok1 || !ok2) && ++tries < 40) setTimeout(go, 200); };
    go();
  }
  // ── 걸어 다닐 때 위에 뜨는 단추 ──
  const dayList = () => { const d = hm().day; return [[d.wash, '손 씻기'], [d.teeth, '이 닦기'], [d.bath, '목욕하기'], [d.eat, '밥 먹기'], [d.tidy, '장난감 정리'], [Object.keys(d.water).length, '화분 물 주기'], [d.read, '책 읽기'], [d.feed, '단짝 밥 주기']]; };
  function chips() { return `<button class="vw-chip hot" data-wc="hmEdit">🛠️ <b>집 꾸미기</b></button><button class="vw-chip" data-wc="hmDay">🏠 오늘 한 일 <b>${dayList().filter((x) => x[0]).length}/8</b></button>`; }
  function chipTap(k) {
    if (k === 'hmEdit') return editStart();
    const todo = dayList().filter((x) => !x[0]).map((x) => x[1]);
    C.tell(todo.length ? `집에서 할 수 있는 일이에요. ${todo.slice(0, 4).join(', ')}.` : '오늘 집에서 할 일을 모두 했어요! 정말 대단해요.');
  }
  const mapSpots = () => [['hm_table', '🍽️', '식탁'], ['hm_stove', '🍳', '요리하는 곳'], ['hm_basin', '🚰', '세면대'], ['hm_bath', '🛁', '욕조'], ['hm_phone', '☎️', '전화기'], ['hm_photo', '🖼️', '사진 벽'], ['hm_toybox', '🧸', '장난감 상자'], ['hm_gate', '🌻', '마당']].concat(open('art') ? [['hm_easel', '🎨', '이젤']] : []);
  function back() { const n = $('#town .hm-night'); if (n) { n.remove(); return true; } if (editing) { editEnd(); return true; } return false; }
  // ── 집 고치기 · 2층 ──
  const STAIR1 = [1480, 1010], STAIR2 = [2640, 420];
  function climb(toUp) {
    const w = C.W(), [x, y] = toUp ? [STAIR2[0] + 120, STAIR2[1] + 140] : [STAIR1[0] + 120, STAIR1[1] + 120];
    C.sfx('pop');
    w.jump(x, y, 'down');
    C.tell(toUp ? '2층에 올라왔어요. 계단에서는 뛰지 않고 난간을 잡아요.' : '1층으로 내려왔어요.');
  }
  function upSheet() {
    const h = hm(), n = up(), next = UPS[n];
    C.sfx('tap');
    C.overlay(`<h2>🔨 집 고치기</h2><div class="tr-dests">${UPS.map((u) => `<button class="tr-dest${u.n === n + 1 ? ' hn-near' : ''}" data-upn="${u.n}"><i>${u.icon}</i><b>${u.name}</b><em>${u.n <= n ? '다 지었어요 ✅' : u.n === n + 1 ? `⭐ ${u.star}` : '앞 공사를 먼저 해요'}</em><small class="vl-sub">${u.open}</small></button>`).join('')}</div><p class="vl-sub">${next ? `가진 별 ⭐${C.stars()} · 꾸민 가구와 벽지는 그대로 남아요.` : '집을 다 고쳤어요! 이제 꾸미기만 남았어요.'}</p>`, (e) => {
      const b = e.target.closest('[data-upn]'); if (!b) return;
      const u = UPS.find((x) => x.n === +b.dataset.upn);
      if (u.n <= n) { C.sfx('pop'); return C.say('이미 다 지었어요.'); }
      if (u.n > n + 1) { C.sfx('pop'); return C.say('앞 공사를 먼저 해요.'); }
      if (C.stars() < u.star) { C.sfx('nope'); C.FX().shake(b); return C.say(SAYH.short); }
      C.pay(u.star, `home:up${u.n}`, (ok) => { if (!ok) return C.payFail(b); C.sfx('buy'); C.hud(); build(u); });
    });
    C.later(300, () => C.say(next ? `${next.name}${C.batchim(next.name) ? '을' : '를'} 할 수 있어요. 별 ${next.star}개가 들어요.` : '집을 다 고쳤어요! 이제 꾸미기만 남았어요.'));
  }
  function build(u) {
    let i = 0;
    const draw = () => {
      C.overlay(`<h2>${u.icon} ${u.name}</h2><div class="wk-mini" style="--k:${i / u.steps.length}"><span class="wk-mini-pic">${C.pic('home_build', '🔨', 'wide')}</span></div><ol class="wk-steps">${u.steps.map((s, k) => `<li class="${k < i ? 'ok' : k === i ? 'now' : ''}">${s}</li>`).join('')}</ol>`);
      window.VWork.handStep(u.steps[i], { emoji: '🔨' }, () => {
        i++;
        if (i < u.steps.length) { draw(); return C.say(u.steps[i]); }
        quizUp(u);
      });
    };
    draw(); C.later(300, () => C.say(u.steps[0]));
  }
  function quizUp(u) {
    const tier = window.Grow ? window.Grow.tier() : 0;
    const Q = tier === 2 ? { ask: '가로 5미터, 세로 4미터인 방의 넓이는 몇 제곱미터일까요?', opts: [['🟩', '20제곱미터'], ['🟨', '9제곱미터'], ['🟥', '18제곱미터']], why: '넓이는 가로 곱하기 세로예요. 5 × 4 = 20이에요.' }
      : tier ? { ask: '2층을 올리기 전에 가장 먼저 살펴야 할 것은 무엇일까요?', opts: [['🧱', '아래층 기둥과 벽이 무게를 버틸 만큼 튼튼한지'], ['🎨', '벽지 색깔'], ['🪴', '화분 자리']], why: '위층의 무게를 아래층이 받쳐요. 그래서 기초와 기둥이 튼튼해야 해요.' }
        : { ask: '공사하는 곳 가까이에서는 무엇을 써야 할까요?', opts: [['⛑️', '안전모'], ['🎩', '멋진 모자'], ['🕶️', '선글라스']], why: '물건이 떨어질 수 있어서 공사하는 곳에서는 안전모를 써요.' };
    C.quiz({ title: `${u.icon} ${u.name}`, ask: Q.ask, opts: Q.opts, ok: 0, num: 0, why: Q.why, good: '', who: '목수 아저씨', whoPic: C.pic('home_build', '🔨') }).then(() => {
      const h = hm(); h.up = u.n; h.upD = C.today(); count('up'); C.api.persist(); C.refresh();
      C.sfx('fanfare'); C.api.confetti(50); C.W().cheer(1.6);
      C.overlay(`<h2>🎉 ${u.name} 끝!</h2><span class="vl-built">${u.icon}</span><p>새로 생긴 것: ${u.open}</p>${u.n === 2 ? '<p class="vl-sub">거실의 계단으로 2층에 올라가요. 집 밖 꾸미기에서 이층집 모양을 고를 수 있어요.</p>' : u.n === 1 ? '<p class="vl-sub">집 밖 꾸미기에서 초가집 · 기와집 모양을 고를 수 있어요.</p>' : '<p class="vl-sub">2층 단짝 놀이방 옆 문으로 다락방에 들어가요.</p>'}<button class="big-btn go" data-x>좋아요!</button>`);
      C.say(`${u.name}${C.batchim(u.name) ? '을' : '를'} 마쳤어요! 새로 생긴 것은 ${u.open}.`);
    });
  }
  function studyDesk() {
    const h = hm();
    C.overlay(`<h2>✏️ 공부 책상</h2><p>무엇을 공부할까요?</p><div class="tr-dests"><button class="tr-dest" data-sd="study"><i>🔤</i><b>기초 공부</b><em>한글 · 숫자</em></button><button class="tr-dest" data-sd="english"><i>🅰️</i><b>영어</b><em>낱말 · 문장</em></button><button class="tr-dest" data-sd="read"><i>📖</i><b>책 읽기</b><em>마을 낱말</em></button></div><p class="vl-sub">공부방에서는 바른 자세로 앉고, 30분마다 눈을 쉬어요.</p>`, (e) => {
      const b = e.target.closest('[data-sd]'); if (!b) return; C.sfx('tap');
      h.day.study = (h.day.study || 0) + 1; count('study'); C.api.persist();
      if (b.dataset.sd === 'read') { C.closeOverlay(); return read(); }
      C.closeOverlay(); C.api.go(b.dataset.sd);
    });
    C.say('무엇을 공부할까요? 바른 자세로 앉아요.');
  }
  const STARSKY = ['북두칠성이 보여요. 국자 모양 끝의 두 별을 이어 다섯 배쯤 가면 북극성이 있어요.', '오늘 달이 떴어요. 달은 스스로 빛나지 않고 햇빛을 받아 빛나요.', '반짝이는 별은 아주아주 멀리 있는 해예요. 너무 멀어서 작게 보여요.'];
  function scope() {
    const night = C.sky0().part >= 2;
    count('scope'); C.api.persist();
    C.tell(night ? STARSKY[(C.dayNo(C.today())) % STARSKY.length] : '지금은 낮이라 별이 안 보여요. 저녁이나 밤에 다시 와서 하늘을 봐요. 해는 망원경으로 절대 보지 않아요.');
  }
  function memoryBox() {
    const t = C.T(), list = [];
    if (t.hn && t.hn.badge) list.push(['👘', '전통 배지']); if (t.cv && t.cv.badge) list.push(['🏛️', '시민 배지']); if (t.mt && t.mt.badge) list.push(['⛰️', '산 배지']); if (t.sf && t.sf.badge) list.push(['🌊', '바다 배지']);
    list.push(['🏠', `집 고치기 ${up()}번`], ['🖼️', `그린 그림 ${(t.art || []).length || 0}장`], ['🍳', `요리 ${hm().n.cook || 0}번`]);
    C.overlay(`<h2>🧰 추억 상자</h2><div class="tr-safe">${list.map((x) => `<div class="ok"><i>${x[0]}</i><b>${x[1]}</b></div>`).join('')}</div><p class="vl-sub">마을에서 해 온 것들이 차곡차곡 모여 있어요.</p><button class="big-btn go" data-x>닫기</button>`);
    C.say('추억 상자예요. 마을에서 해 온 것들이 차곡차곡 모여 있어요.');
  }
  function lines() {
    const out = Object.values(SAYH).concat(window.Teeth ? window.Teeth.lines() : [], ['맞아요! 참 잘 알고 있어요.', '오늘 집에서 할 일을 모두 했어요! 정말 대단해요.']);
    SAFE.forEach((s) => out.push(s.q, s.ok[1], s.no[1], s.why));
    MEALS.forEach((m) => out.push(`${m.name} 완성! ${SAYH.cookDone}`));
    UPS.forEach((u) => { out.push(...u.steps, `${u.name}${(u.name.charCodeAt(u.name.length - 1) - 0xac00) % 28 ? '을' : '를'} 할 수 있어요. 별 ${u.star}개가 들어요.`, `${u.name}${(u.name.charCodeAt(u.name.length - 1) - 0xac00) % 28 ? '을' : '를'} 마쳤어요! 새로 생긴 것은 ${u.open}.`); });
    out.push(...STARSKY, '2층에 올라왔어요. 계단에서는 뛰지 않고 난간을 잡아요.', '1층으로 내려왔어요.', '이미 다 지었어요.', '앞 공사를 먼저 해요.', '집을 다 고쳤어요! 이제 꾸미기만 남았어요.', '무엇을 공부할까요? 바른 자세로 앉아요.', '지금은 낮이라 별이 안 보여요. 저녁이나 밤에 다시 와서 하늘을 봐요. 해는 망원경으로 절대 보지 않아요.', '추억 상자예요. 마을에서 해 온 것들이 차곡차곡 모여 있어요.', '다락방은 집 고치기에서 만들 수 있어요. 마당의 공사판으로 가 봐요.',
      '가로 5미터, 세로 4미터인 방의 넓이는 몇 제곱미터일까요?', '넓이는 가로 곱하기 세로예요. 5 × 4 = 20이에요.', '2층을 올리기 전에 가장 먼저 살펴야 할 것은 무엇일까요?', '위층의 무게를 아래층이 받쳐요. 그래서 기초와 기둥이 튼튼해야 해요.', '공사하는 곳 가까이에서는 무엇을 써야 할까요?', '물건이 떨어질 수 있어서 공사하는 곳에서는 안전모를 써요.');
    FORMS.forEach((f) => { if (f.lv > 1) out.push(`${f.name}${(f.name.charCodeAt(f.name.length - 1) - 0xac00) % 28 ? '은' : '는'} 마을이 ${f.lv}단계가 되면 지을 수 있어요.`); });
    if (window.Cook) out.push(...window.Cook.lines()); // 부엌 요리(cook.js)
    return out;
  }
  function init(c) { C = c; }
  /** 다른 곳에서 만든 가구(산의 보석 공방 · 전통 체험…)를 목록에 더한다. 상점에 없는 갈래(cat)면 '넣어 둔 것'에만 보인다 */
  function addFurn(list) { list.forEach((f) => { if (!NEW_FURN.some((x) => x.id === f.id)) NEW_FURN.push(Object.assign({ art: `furn_${f.id}` }, f)); }); CAT = null; }
  window.HomeLife = {
    foods, useFood, good, addFurn,
    init, area, ents, sky, enter, leave, arrived, chips, chipTap, mapSpots, back, lines, parentHtml, parentDraw, villageEnts, yardClear, extSheet, rev, editStart, editEnd,
    ROOMS, PAPER, FLOOR, CURT, NEW_FURN, MEALS, SAFE, FORMS, EXT, YARD, SAYH, catalog,
    get editing() { return editing; },
    _hm: hm, _ask: ask, _place: place, _shop: shop, _houseCanvas: houseCanvas, _drawInside: drawInside, _drawOutside: drawOutside, _sel: (k) => { sel = k; }, _do: { wash, teeth, bath, eat, cook, cookPal, tidy, water, read, feed, invite, photos, sleep, basin, fridge, guestPlay },
  };
})();
