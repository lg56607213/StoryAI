/* 산과 광산 — 숲길 전망대 너머의 '높은 산'과 그 안의 광산. 늦게 받는 파일(village.js extLoad, sea.js 다음).
   하는 일마다 진짜 차례를 밟는다(내 캐릭터가 걸어가서 한다):
     · 높은 산길: 구조대 초소에서 등산 준비 → 갈림길(리본 · 표지판) → 쉼터에서 쉬기 → 날씨가 바뀐다(먹구름 · 비) → 정상
     · 광산 체험: 안전모 · 머리등 → 안내원을 따라 갱도로 → 세 군데 벽에서 암석 · 광물 · 원석 찾기 → 수레에 싣고 나오기
     · 보석 공방: 원석을 자르고 · 갈고 · 광을 내어 보석으로 → 보석으로 집 꾸미기 장식을 만들거나 공방 주인에게 판다
     · 별 보는 밤(천문대): 망원경 맞추기 → 오늘 달의 모양(기기의 날짜로 셈) → 북두칠성으로 북극성 찾기
   8~12세: 높이와 기온 · 등고선 · 길을 잃었을 때 · 산에서 날씨가 빨리 바뀌는 까닭 · 암석의 순환 · 광물의 굳기 · 원가와 이익 · 달의 모양이 바뀌는 까닭 · 행성 · 빛의 해.
   별: 산 정상 · 광산 · 보석 다듬기 · 별 보기는 하루 한 번 5개. 산 탐험 배지(다섯 도장)는 한 번 15개. 원석은 광산에서 하루 2개까지. 운 · 뽑기 · 순위는 없다.
   저장: save.town.mt = { st{도장:날}, day{d,got{},raw}, raw, gems{id:n}, made{장식:날}, dex{id:n}, n{횟수}, sold, earned, badge } */
(function () {
  'use strict';
  const D = window.VillageData, WD = window.WorldData, { C: CH, O, RD } = D.H;
  let C = null;
  const U = (base, t1, t2) => { base.up = [t1 || t2, t2 || t1]; return base; };
  const bat = (w) => { const c = String(w).charCodeAt(String(w).length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 !== 0; };
  const spot = (area, x, y, art, h, name, emoji) => ({ area, x, y, art, h, name, emoji });
  const STAR = { peak: 5, mine: 5, gem: 5, stars: 5 }, BADGE_STARS = 15, RAW_DAY = 2;
  const PEOPLE = { ranger: { name: '산악 구조대 아저씨', art: 'npc_mt_ranger', emoji: '🧑‍🚒' }, miner: { name: '광산 안내원 할아버지', art: 'npc_mt_miner', emoji: '👷' }, jeweler: { name: '보석 공방 아주머니', art: 'npc_mt_jeweler', emoji: '👩‍🔧' }, astro: { name: '천문대 박사님', art: 'npc_mt_astro', emoji: '🧑‍🔬' } };

  // ── 암석 · 광물 · 보석 ──
  const ROCKS = [
    { id: 'r_granite', name: '화강암', icon: '🪨', tip: '땅속 깊은 곳에서 마그마가 천천히 식어 굳은 돌이에요. 알갱이가 커서 점박이처럼 보여요.' },
    { id: 'r_basalt', name: '현무암', icon: '🪨', tip: '용암이 땅 위에서 빨리 식은 검은 돌이에요. 가스가 빠져나간 구멍이 숭숭 나 있어요.' },
    { id: 'r_limestone', name: '석회암', icon: '🪨', tip: '바다 생물의 껍데기가 쌓여 굳은 돌이에요. 화석이 들어 있기도 해요.' },
    { id: 'r_marble', name: '대리석', icon: '🪨', tip: '석회암이 땅속의 열과 누르는 힘을 받아 바뀐 돌이에요. 매끈하고 하얘요.' },
  ];
  const MINS = [
    { id: 'm_quartz', name: '석영', icon: '💎', tip: '아주 단단한 광물이에요. 유리도 긁을 수 있어요. 모래의 많은 부분이 석영이에요.' },
    { id: 'm_feldspar', name: '장석', icon: '🟫', tip: '분홍빛이나 흰빛의 광물이에요. 도자기를 만들 때 써요.' },
    { id: 'm_mica', name: '운모', icon: '✨', tip: '얇은 판처럼 한 장씩 벗겨지는 반짝이는 광물이에요.' },
  ];
  const GEMS = [
    { id: 'g_amethyst', name: '자수정', icon: '💜', price: 8, hard: 7, tip: '보랏빛 석영이에요. 우리나라에서도 나는 보석이에요.' },
    { id: 'g_crystal', name: '수정', icon: '🤍', price: 6, hard: 7, tip: '맑고 투명한 석영이에요.' },
    { id: 'g_jade', name: '옥', icon: '💚', price: 9, hard: 6, tip: '부드러운 초록빛 돌이에요. 옛날부터 귀하게 여겼어요.' },
    { id: 'g_agate', name: '마노', icon: '🧡', price: 7, hard: 7, tip: '물결 같은 줄무늬가 있는 돌이에요.' },
    { id: 'g_garnet', name: '석류석', icon: '❤️', price: 10, hard: 7, tip: '석류 알처럼 빨간 보석이에요.' },
  ];
  const ALLX = ROCKS.concat(MINS, GEMS);
  const byId = (id) => ALLX.find((x) => x.id === id);
  // 보석으로 만드는 집 꾸미기 장식(home.js 의 '넣어 둔 것'으로 간다)
  const DECOS = [
    { id: 'gem_lamp', name: '수정 등', icon: '💡', need: { g_crystal: 2 }, kind: 'floor', h: 120 },
    { id: 'gem_case', name: '보석 진열장', icon: '🗄️', need: { g_amethyst: 1, g_agate: 1, g_garnet: 1 }, kind: 'floor', h: 180 },
    { id: 'gem_frame', name: '보석 모자이크 액자', icon: '🖼️', need: { g_jade: 1, g_agate: 1, g_garnet: 1 }, kind: 'wall', h: 104 },
    { id: 'gem_tree', name: '보석 나무', icon: '🌳', need: { g_amethyst: 2, g_jade: 1 }, kind: 'floor', h: 130 },
  ];
  const STAMPS = [['peak', '⛰️', '산 정상 오르기'], ['mine', '⛏️', '광산 체험'], ['gem', '💎', '보석 다듬기'], ['deco', '🖼️', '보석 장식 만들기'], ['stars', '🔭', '별 보는 밤']];

  const M_HIKE = { title: '🥾 등산 준비', art: 'mt_hut', emoji: '🥾', verb: '하기', steps: ['등산화 끈을 꽉 묶어요', '물과 간식을 챙겨요', '모자와 얇은 겉옷을 챙겨요', '등산 지도를 챙겨요', '어디로 가는지 가족에게 알려요'] };
  const M_REST = { title: '🪑 쉼터에서 쉬기', art: 'mt_shelter', emoji: '🪑', verb: '하기', steps: ['그늘에 앉아 숨을 골라요', '물을 조금씩 마셔요', '땀을 닦고 겉옷을 입어요', '먹은 것의 쓰레기는 가방에 넣어요'] };
  const M_GEAR = { title: '⛑️ 안전 장비 갖추기', art: 'mt_rack', emoji: '⛑️', verb: '하기', steps: ['안전모를 써요', '턱끈을 딸깍 채워요', '머리등을 켜요', '안전 조끼를 입어요', '안내원 뒤에 한 줄로 서요'] };
  const M_POLISH = { title: '💎 원석 다듬기', art: 'mt_wheel', emoji: '💎', verb: '다듬기', steps: ['돋보기로 원석을 살펴요', '보석이 든 곳만 톱으로 잘라요', '거친 숫돌에 갈아 모양을 잡아요', '고운 숫돌에 갈아 매끈하게 해요', '부드러운 천으로 반짝반짝 광을 내요'] };
  const M_SCOPE = { title: '🔭 망원경 맞추기', art: 'mt_scope', emoji: '🔭', verb: '하기', steps: ['망원경 뚜껑을 열어요', '보고 싶은 쪽으로 천천히 돌려요', '초점 손잡이를 돌려 또렷하게 맞춰요', '한쪽 눈을 살며시 대요'] };

  // ── 기록 ───────────────────────────────────────────────────
  function mt() {
    const t = C.T(); if (!t.mt || typeof t.mt !== 'object') t.mt = {};
    const s = t.mt;
    ['st', 'gems', 'made', 'dex', 'n'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
    if (!s.day || s.day.d !== C.today()) s.day = { d: C.today(), got: {}, raw: 0 };
    s.raw = s.raw || 0;
    return s;
  }
  const tier = () => window.Grow.tier();
  const stat = (g, miss) => { const s = C.gstat(g); s.req++; if (miss) s.hint++; else s.ok++; };
  const count = (k) => { const s = mt(); s.n[k] = (s.n[k] || 0) + 1; };
  const seen = (id) => { const s = mt(); s.dex[id] = (s.dex[id] || 0) + 1; };
  const gemN = () => Object.values((C.T().mt || {}).gems || {}).reduce((a, b) => a + b, 0);
  const isBusy = () => { if (C.errand()) { C.sfx('pop'); C.tell('하던 것을 먼저 마쳐요. 별표가 뜬 곳으로 가요.'); return true; } return false; };
  function stamp(k) {
    const s = mt(); let got = 0;
    if (STAR[k] && !s.day.got[k]) { s.day.got[k] = 1; got = STAR[k]; C.addCoins(got); }
    if (!s.st[k]) s.st[k] = C.today();
    C.api.persist(); C.hud();
    if (!s.badge && STAMPS.every((x) => s.st[x[0]])) { s.badge = C.today(); C.addCoins(BADGE_STARS); C.api.persist(); C.later(2600, badgeShow); }
    if (window.Grow && window.Grow.planCheck) window.Grow.planCheck(true);
    return got;
  }
  function badgeShow() {
    if (document.querySelector('#town .vl-over') || C.view() !== 'home') return C.later(2500, badgeShow);
    C.hud(); C.sfx('fanfare'); C.api.confetti(60);
    C.overlay(`<h2>⛰️ 산 탐험 배지</h2><span class="vl-built">🏅</span><p>산 정상 · 광산 · 보석 다듬기 · 보석 장식 · 별 보는 밤까지 모두 해 보았어요!</p><p class="vl-prize">산 탐험 배지와 ⭐ 별 ${BADGE_STARS}개를 받았어요.</p><button class="big-btn go" data-x>좋아요!</button>`);
    C.say('산 탐험 배지를 받았어요! 산은 오를 때도 내려올 때도 안전이 먼저예요.');
  }
  function doneSheet(title, icon, text, got, extra) {
    C.refresh(); C.hud(); C.sfx('fanfare'); C.api.confetti(30); C.W().cheer(1.4);
    C.overlay(`<h2>${title}</h2><span class="vl-built">${icon}</span><p>${text}</p>${extra || ''}${got ? `<p class="vl-prize">⭐ 별 ${got}개를 받았어요!</p>` : '<p class="vl-sub">오늘 별은 이미 받았어요. 다시 해도 참 잘했어요!</p>'}<button class="big-btn go" data-x>좋아요!</button>`);
    C.say(text);
  }
  function talk(P, lines, then, btn) {
    let i = 0;
    const tok = `t${Date.now()}${Math.random()}`;
    const draw = () => {
      const last = i >= lines.length - 1;
      C.overlay(`<div class="wk-card" data-talk="${tok}"><span class="vl-npc small">${C.pic(P.art, P.emoji)}</span><div><b>${P.name}</b><em>${lines[i]}</em></div></div><button class="big-btn go" data-tnext>${last ? btn || '알겠어요!' : '다음 ▶'}</button>`, (e) => {
        if (!e.target.closest('[data-tnext]')) return;
        C.sfx('tap'); C.api.hush(); window.AutoNext.cancel('line'); step();
      });
      const here = () => !!document.querySelector(`#town [data-talk="${tok}"]`);
      C.say(lines[i], last ? undefined : { on: window.AutoNext.arm(() => { if (here()) step(); }, lines[i]) });
    };
    const step = () => { if (i >= lines.length - 1) { C.closeOverlay(); return then && then(); } i++; draw(); };
    draw();
  }

  // ── 높은 산(새 곳) ─────────────────────────────────────────
  const MW = 2400, MH = 3000, MSTART = [1200, 2840];
  const MP = { hut: [700, 2650], ranger: [900, 2720], sign: [1120, 2240], mine: [420, 1950], miner: [660, 2020], rocks: [260, 2180], shop: [1900, 1820], jeweler: [2090, 1890], shelter: [1520, 1320], peak: [1200, 480], dome: [1820, 600], astro: [1990, 660] };
  const PATH = [[1200, 3000], [1200, 2500], [700, 2200], [1200, 1900], [1700, 1600], [1200, 1250], [800, 950], [1200, 700], [1200, 470]];
  function paintMtn(x, st) {
    const snow = st === 'winter';
    const g = x.createLinearGradient(0, 0, 0, 1500); g.addColorStop(0, snow ? '#f4f8fb' : '#c9c3b6'); g.addColorStop(0.45, snow ? '#e3ebef' : '#b6b09f'); g.addColorStop(1, 'rgba(160,170,130,0)');
    x.fillStyle = g; x.fillRect(0, 0, MW, 1500);
    x.fillStyle = 'rgba(120,112,100,.35)'; for (let i = 0; i < 90; i++) { const rx = (i * 263) % MW, ry = 300 + ((i * 151) % 1200); x.beginPath(); x.ellipse(rx, ry, 18 + (i % 4) * 8, 9 + (i % 3) * 4, 0, 0, 7); x.fill(); }
    // 등고선(위로 갈수록 촘촘)
    x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 3;
    for (let k = 0; k < 9; k++) { const y = 380 + k * k * 30; x.beginPath(); x.moveTo(0, y); for (let cx = 0; cx <= MW; cx += 120) x.lineTo(cx, y + Math.sin(cx / 260 + k) * 26); x.stroke(); }
  }
  function mtn(st) {
    const EP = WD.EP, V = WD.V, stone = (pts, w) => ({ pts, w, type: 'stone' });
    const a = { id: 'mtn', rev: `1${st.season || ''}`, name: '높은 산', w: MW, h: MH, walk: [60, 340, MW - 60, MH - 30],
      ground: { base: WD.seasonal('meadow', st.season), extra: (x) => paintMtn(x, st.season), paths: [stone(PATH, 96), stone([[700, 2200], [500, 2060]], 76), stone([[1700, 1600], [1880, 1880]], 76), stone([[1200, 700], [1780, 640]], 76)] },
      blocks: [], exits: [{ x: 1100, y: MH - 62, w: 200, h: 62, to: 'trail', at: [1760, 700] }] };
    const keep = [[300, 2500, 1000, 2800], [200, 1800, 800, 2250], [1650, 1650, 2250, 1960], [1300, 1180, 1700, 1400], [1000, 300, 2150, 760]];
    const free = (x, y) => !keep.some(([a1, b1, a2, b2]) => x > a1 && x < a2 && y > b1 && y < b2) && !PATH.some(([px, py]) => Math.hypot(px - x, py - y) < 170);
    const trees = [];
    for (let i = 0; i < 70; i++) { const x = 80 + ((i * 337) % (MW - 160)), y = 1250 + ((i * 211) % 1650); if (free(x, y)) trees.push({ x, y, h: 210 + (i % 3) * 30, src: EP(['prop_tree_a', 'prop_tree_b', 'prop_tree_c'][i % 3]), col: { r: 22 }, deco: 1 }); }
    const rocks = [];
    for (let i = 0; i < 26; i++) { const x = 100 + ((i * 419) % (MW - 200)), y = 380 + ((i * 97) % 880); if (free(x, y)) rocks.push({ x, y, h: 70 + (i % 3) * 20, src: EP('prop_rock'), col: { r: 20 }, deco: 1 }); }
    a.deco = trees.concat(rocks, [[1000, 2950], [1400, 2950]].map(([x, y]) => ({ x, y: y - 40, h: 190, src: V('prop_lamp'), col: { r: 12 }, glow: 230, glowY: 0.86, deco: 1 })),
      [[980, 560], [1420, 560], [1560, 1440]].map(([x, y]) => ({ x, y, h: 84, src: V('prop_bench'), col: { box: [80, 26] }, deco: 1 })),
      [[1080, 380], [1320, 400], [880, 640]].map(([x, y]) => ({ x, y, h: 54, src: EP('prop_flowers'), deco: 1 })));
    return a;
  }
  function mtnEnts(deco) {
    const out = [], s = mt(), busy = !!C.errand(), g = s.day.got;
    const A = (id, k, h, o) => C.art(id, MP[k][0], MP[k][1], h, o);
    out.push(C.box(A('mt_hut', 'hut', 280, { id: 'mt_hut', name: '산악 구조대 초소', nameSize: 16, emoji: '🛖', label: '🛖 초소 보기', act: () => { C.sfx('pop'); C.tell('산악 구조대 초소예요. 산에서 다치거나 길을 잃은 사람을 도와줘요.', PEOPLE.ranger.name); } })));
    out.push(A(PEOPLE.ranger.art, 'ranger', 176, { id: 'mt_ranger', name: PEOPLE.ranger.name, emoji: PEOPLE.ranger.emoji, col: { r: 20 }, badge: busy || g.peak ? null : '⛰️', label: '⛰️ 산 정상 오르기', act: () => { C.sfx('good'); if (isBusy()) return; hikeSheet(); } }));
    out.push(A('mt_sign', 'sign', 170, { id: 'mt_sign', name: '갈림길', nameSize: 16, emoji: '🪧', col: { r: 16 }, label: '🪧 표지판 보기', act: () => { C.sfx('pop'); C.tell('갈림길 표지판이에요. 왼쪽은 광산, 오른쪽은 보석 공방, 위로 가면 정상이에요. 리본 색을 따라가요.'); } }));
    out.push(C.box(A('mt_mine', 'mine', 320, { id: 'mt_mine', name: '광산 입구', nameSize: 16, emoji: '⛏️', label: '⛏️ 광산에 들어가기', act: () => { C.sfx('pop'); const er = C.errand(); if (er && er.def.id === 'mt_mine') return C.travel('mine', [1000, 1060]); if (isBusy()) return; mineSheet(); } }), 0.7, 0.18));
    out.push(A(PEOPLE.miner.art, 'miner', 174, { id: 'mt_miner', name: PEOPLE.miner.name, emoji: PEOPLE.miner.emoji, col: { r: 20 }, badge: busy || g.mine ? null : '⛏️', label: '⛏️ 광산 체험 하기', act: () => { C.sfx('good'); if (isBusy()) return; mineSheet(); } }));
    out.push(A('mt_rocks', 'rocks', 170, { id: 'mt_rocks', name: '암석 알림판', nameSize: 16, emoji: '🪨', col: { box: [90, 26] }, label: '🪨 암석 알아보기', act: () => { C.sfx('pop'); rockBoard(); } }));
    out.push(C.box(A('mt_shop', 'shop', 300, { id: 'mt_shop', name: '보석 공방', nameSize: 16, emoji: '💎', glow: 190, glowY: 0.42, label: '💎 보석 공방에 들어가기', act: () => { C.sfx('good'); if (isBusy()) return; shopSheet(); } })));
    out.push(A(PEOPLE.jeweler.art, 'jeweler', 172, { id: 'mt_jeweler', name: PEOPLE.jeweler.name, emoji: PEOPLE.jeweler.emoji, col: { r: 20 }, badge: busy ? null : s.raw ? '💎' : null, label: '💎 보석 공방', act: () => { C.sfx('good'); if (isBusy()) return; shopSheet(); } }));
    out.push(C.box(A('mt_shelter', 'shelter', 280, { id: 'mt_shelter', name: '쉼터', nameSize: 16, emoji: '🪑', label: '🪑 쉼터 보기', act: () => { C.sfx('pop'); C.tell('쉼터예요. 힘들면 쉬어 가요. 물과 구급상자, 구조 밧줄이 있어요.'); } }), 0.7, 0.2));
    out.push(A('mt_peak', 'peak', 240, { id: 'mt_peak', name: '정상', nameSize: 17, emoji: '⛰️', nameBg: 'rgba(255,236,170,.96)', col: { r: 40 }, label: '⛰️ 정상에서 내려다보기', act: () => { C.sfx('good'); view(false); } }));
    out.push(C.box(A('mt_dome', 'dome', 300, { id: 'mt_dome', name: '천문대', nameSize: 16, emoji: '🔭', glow: 200, glowY: 0.4, label: '🔭 천문대에 들어가기', act: () => { C.sfx('good'); if (isBusy()) return; starSheet(); } })));
    out.push(A(PEOPLE.astro.art, 'astro', 174, { id: 'mt_astro', name: PEOPLE.astro.name, emoji: PEOPLE.astro.emoji, col: { r: 20 }, badge: busy || g.stars ? null : '🔭', label: '🔭 별 보는 밤', act: () => { C.sfx('good'); if (isBusy()) return; starSheet(); } }));
    out.push({ id: 'mt_down', x: 1200, y: MH - 30, h: 60, w: 60, emoji: '⬇️', name: '숲길로 내려가기', nameSize: 16, noShadow: 1, reach: 120, label: '🌲 숲길로 내려가기', act: () => C.travel('trail', [1760, 700]) });
    return out.concat(deco || []);
  }

  // ── 높은 산길 ──────────────────────────────────────────────
  function hikeSheet() {
    talk(PEOPLE.ranger, ['정상까지 올라가 볼래요? 산에서는 날씨가 금방 바뀌어요.', '준비를 단단히 하고, 정해진 길로만 가요. 힘들면 쉼터에서 쉬어 가요.'], () => C.startErrand(hikeDef(), 'job'), '올라갈래요');
  }
  function hikeDef() {
    const P = PEOPLE.ranger, w = { whoName: P.name };
    return { id: 'mt_hike', g: 'habit', name: '산 정상 오르기', icon: '⛰️', npc: null, intro: '산 정상까지 올라가요. 준비하고, 갈림길에서 길을 고르고, 쉼터에서 쉬고, 날씨를 살펴요.', done: '',
      stages: [
        Object.assign({ k: 'go', at: 'mt_ranger', label: '🥾 등산 준비 하기', say: '준비 끝! 정해진 길을 따라 올라가요.', run: (fin) => window.VWork.runMini(M_HIKE, fin) }, w),
        { k: 'ask', step: U(CH('산에 갈 때 어디에 가는지 가족에게 알리는 까닭은 무엇일까요?', [['📞', '길을 잃거나 다치면 빨리 찾아 줄 수 있어서'], ['🎁', '선물을 받으려고'], ['🙊', '알리지 않아도 돼요']], '어디로 가는지 알려 두면 무슨 일이 생겨도 빨리 도움을 받을 수 있어요.'),
          CH('등산 지도의 등고선(같은 높이를 이은 선)이 아주 촘촘한 곳은 어떤 곳일까요?', [['⛰️', '가파른 비탈'], ['🏞️', '평평한 들판'], ['🌊', '호수']], '높이가 짧은 거리에서 많이 바뀌면 선이 촘촘해요. 그곳은 가팔라서 조심해야 해요.'),
          CH('산은 100미터 오를 때마다 기온이 약 0.6도씩 내려가요. 산 아래가 20도일 때 1000미터 높이는 몇 도쯤일까요?', [['🌡️', '14도쯤'], ['🌡️', '19도쯤'], ['🌡️', '26도쯤']], '1000미터는 100미터의 10배라서 0.6 × 10 = 6도가 내려가요. 20 − 6 = 14도예요. 그래서 산에는 겉옷을 챙겨요.')) },
        { k: 'go', at: 'mt_sign', label: '🪧 갈림길에서 길 고르기', say: '정상 가는 길에는 빨간 리본이 달려 있어요. 리본과 표지판을 따라가요.' },
        { k: 'ask', step: U(CH('갈림길에서는 어느 길로 갈까요?', [['🎀', '표지판과 리본이 있는 정해진 길'], ['🌿', '아무도 안 간 덤불 속 지름길'], ['🎲', '아무 길이나']], '정해진 길로 가야 길을 잃지 않고, 산의 풀과 나무도 지킬 수 있어요.'),
          CH('산에서 길을 잃었어요. 어떻게 할까요?', [['🛑', '그 자리에 멈춰서 119에 전화하고, 가까운 표지판의 번호를 알려요'], ['🏃', '아무 쪽으로나 계속 걸어요'], ['🌙', '어두워질 때까지 기다려 봐요']], '길을 잃으면 더 헤매지 말고 멈춰요. 산에는 위치를 알려 주는 번호 표지판이 있어요.'),
          RD('산길에는 일정한 거리마다 "산악 위치 표지판"이 서 있어요. 표지판에는 그 자리를 나타내는 번호가 적혀 있어요.', '다친 사람을 발견해 119에 알릴 때 가장 도움이 되는 것은 무엇일까요?', [['🔢', '가장 가까운 산악 위치 표지판의 번호'], ['🌳', '"큰 나무 옆이에요"'], ['☁️', '오늘 날씨']], '번호를 알려 주면 구조대가 정확한 자리로 바로 올 수 있어요.')) },
        Object.assign({ k: 'go', at: 'mt_shelter', label: '🪑 쉼터에서 쉬어 가기', say: '푹 쉬었어요. 이제 다시 올라가요.', run: (fin) => window.VWork.runMini(M_REST, fin) }, w),
        { k: 'go', at: spot('mtn', 860, 1000, 'mt_cloud', 120, '먹구름', '🌧️'), label: '🌧️ 먹구름이 몰려와요! 살펴보기', say: '갑자기 먹구름이 몰려와 비가 내리기 시작했어요. 우비를 입고 천천히 가요.' },
        { k: 'ask', step: U(CH('산에서 갑자기 비가 오면 어떻게 할까요?', [['🧥', '우비를 입고, 미끄럽지 않게 천천히 정해진 길로 가요'], ['🏃', '빨리 뛰어서 정상까지 가요'], ['🌳', '혼자 숲속으로 들어가 숨어요']], '비 오는 산길은 미끄러워요. 서두르지 말고, 많이 오면 내려가는 것도 용기예요.'),
          CH('산에서 천둥 번개가 치면 어떻게 할까요?', [['⬇️', '높은 곳과 큰 나무 아래를 피해 낮은 곳으로 내려가요'], ['🌲', '가장 큰 나무 아래에 서요'], ['☂️', '우산을 높이 들어요']], '번개는 높고 뾰족한 곳에 잘 떨어져요. 금속 막대나 우산은 내려놓고 낮은 곳으로 가요.'),
          CH('산에서는 왜 날씨가 갑자기 잘 바뀔까요?', [['☁️', '바람이 산을 타고 올라가며 공기가 식어 구름이 금방 생겨서'], ['🏔️', '산이 비를 좋아해서'], ['🌙', '달이 가까워서']], '공기는 높이 올라갈수록 식어요. 식은 공기 속 물기가 모여 구름과 비가 돼요.')) },
        Object.assign({ k: 'go', at: 'mt_peak', label: '⛰️ 정상에 오르기', say: '정상이에요! 비가 그치고 해가 났어요. 야호!' }, w),
      ],
      finish: () => { count('peak'); const got = stamp('peak'); view(true, got); } };
  }
  /** 정상에서 내려다본 모습(우리 마을 · 숲 · 바다 마을) */
  function view(after, got) {
    const tr = C.T().tr || {}, sea = C.T().sea || {};
    const spots = [['🏡', '우리 마을'], ['🌲', '숲길'], ['🌾', '농장']].concat(tr.train && tr.train.n ? [['⚓', '바다 마을']] : [], sea.st && sea.st.mud ? [['🦀', '갯벌']] : [], [['💎', '보석 공방'], ['🔭', '천문대']]);
    if (after) { C.refresh(); C.hud(); C.sfx('fanfare'); C.api.confetti(36); C.W().cheer(1.6); }
    C.overlay(`<h2>⛰️ 정상</h2><div class="mt-view"><i class="mt-sun"></i>${spots.map((x, i) => `<span style="--i:${i}"><b>${x[0]}</b><small>${x[1]}</small></span>`).join('')}</div><p>${after ? '정상에 올랐어요! 저 멀리 우리 마을이 보여요. 내려갈 때는 오를 때보다 더 천천히, 조심조심!' : '정상에서는 우리 마을과 숲이 한눈에 보여요.'}</p>${after ? (got ? `<p class="vl-prize">⭐ 별 ${got}개를 받았어요!</p>` : '<p class="vl-sub">오늘 별은 이미 받았어요.</p>') : ''}<div class="vl-row center"><button class="big-btn small go" data-yaho>📣 야호!</button><button class="big-btn small" data-x>내려갈게요</button></div>`, (e) => {
      if (!e.target.closest('[data-yaho]')) return; C.sfx('magic'); C.say('야호! 메아리가 돌아왔어요.');
    });
    C.say(after ? '정상에 올랐어요! 저 멀리 우리 마을이 보여요. 내려갈 때는 오를 때보다 더 천천히, 조심조심!' : '정상에서는 우리 마을과 숲이 한눈에 보여요.');
  }

  // ── 광산(안) ───────────────────────────────────────────────
  const IW = 2000, IH = 1200, IWALL = 360;
  const IP = { rack: [260, 640], w1: [420, 420], w2: [1000, 420], w3: [1600, 420], cart: [1700, 900], door: [1000, 1170] };
  function paintMine(x) {
    x.fillStyle = '#3d342b'; x.fillRect(0, 0, IW, IH);
    const g = x.createLinearGradient(0, 0, 0, IWALL); g.addColorStop(0, '#2a231d'); g.addColorStop(1, '#5a4a3b'); x.fillStyle = g; x.fillRect(0, 0, IW, IWALL);
    x.fillStyle = '#6a5948'; x.fillRect(0, IWALL, IW, IH - IWALL);
    x.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 120; i++) { x.beginPath(); x.ellipse((i * 173) % IW, IWALL + ((i * 97) % (IH - IWALL)), 22, 8, 0, 0, 7); x.fill(); }
    // 받침 나무 기둥
    x.fillStyle = '#8a5a32'; for (let cx = 120; cx < IW; cx += 440) { x.fillRect(cx, 60, 30, IWALL); x.fillRect(cx - 30, 50, 470, 26); }
    // 수레 길
    x.strokeStyle = '#9aa0a8'; x.lineWidth = 6; [880, 940].forEach((y) => { x.beginPath(); x.moveTo(1100, y); x.lineTo(IW, y); x.stroke(); });
    x.fillStyle = '#7a5434'; for (let cx = 1110; cx < IW; cx += 50) x.fillRect(cx, 870, 16, 80);
    // 등불 빛
    [[300, 120], [740, 120], [1180, 120], [1620, 120]].forEach(([cx, cy]) => { const r = x.createRadialGradient(cx, cy, 0, cx, cy, 260); r.addColorStop(0, 'rgba(255,214,130,.45)'); r.addColorStop(1, 'rgba(255,200,110,0)'); x.fillStyle = r; x.fillRect(cx - 260, cy - 260, 520, 520); x.fillStyle = '#ffd36b'; x.beginPath(); x.arc(cx, cy, 10, 0, 7); x.fill(); });
  }
  const mine = () => ({ id: 'mine', rev: '1', indoor: 1, name: '광산 안', w: IW, h: IH, bg: '#6a5948', walk: [80, IWALL + 30, IW - 80, IH - 20], ground: { base: 'meadow', paint: paintMine }, blocks: [[0, 0, IW, IWALL]], exits: [{ x: 900, y: IH - 40, w: 200, h: 60, to: 'mtn', at: [MP.mine[0] + 40, MP.mine[1] + 80] }], deco: [] });
  function mineEnts() {
    const out = [], P = PEOPLE.miner;
    out.push(C.art('mt_rack', IP.rack[0], IP.rack[1], 170, { id: 'mi_rack', name: '안전 장비', nameSize: 16, emoji: '⛑️', col: { box: [110, 30] }, label: '⛑️ 안전 장비 보기', act: () => { C.sfx('pop'); C.tell('안전모 · 머리등 · 안전 조끼예요. 광산에서는 꼭 갖추어요.', P.name); } }));
    [['w1', '첫째 벽'], ['w2', '둘째 벽'], ['w3', '반짝이는 벽']].forEach(([k, n]) => { const e = C.art('mt_wall', IP[k][0], IP[k][1], 200, { id: `mi_${k}`, name: n, nameSize: 16, emoji: '🪨', label: `🔦 ${n} 비춰 보기`, act: () => { C.sfx('pop'); C.tell('안내원 할아버지와 함께 살펴봐요.', P.name); } }); e.col = { box: [Math.round(e.w * 0.8), 40] }; out.push(e); });
    out.push(C.art('mt_cart', IP.cart[0], IP.cart[1], 130, { id: 'mi_cart', name: '광차', nameSize: 16, emoji: '🛒', col: { box: [110, 40] }, label: '🛒 광차 보기', act: () => { C.sfx('pop'); C.tell('캐낸 돌을 싣고 레일 위로 밀어 밖으로 나르는 수레예요.'); } }));
    out.push(C.art(P.art, 700, 640, 174, { id: 'mi_guide', name: P.name, emoji: P.emoji, col: { r: 20 }, label: '💬 이야기 듣기', act: () => { C.sfx('pop'); C.tell(tier() ? '옛날 광부들은 나쁜 공기를 먼저 알아채는 카나리아를 데리고 들어갔어요. 지금은 공기 측정기를 써요.' : '광산은 땅속의 돌과 광물을 캐는 곳이에요. 안내원을 꼭 따라와요.', P.name); } }));
    out.push({ id: 'mi_door', x: IP.door[0], y: IP.door[1], h: 60, w: 60, emoji: '🚪', name: '나가는 길', nameSize: 16, noShadow: 1, reach: 120, label: '☀️ 밖으로 나가기', act: () => C.travel('mtn', [MP.mine[0] + 40, MP.mine[1] + 80]) });
    return out;
  }
  function mineSheet() {
    talk(PEOPLE.miner, ['광산에 온 걸 환영해요! 땅속에는 여러 가지 돌과 광물이 숨어 있어요.', '안전 장비를 갖추고, 내 뒤를 한 줄로 따라와요. 반짝이는 원석을 찾으면 보석 공방에서 다듬을 수 있어요.'], () => C.startErrand(mineDef(mt().n.mine || 0), 'job'), '광산에 들어갈래요');
  }
  function mineDef(n) {
    const P = PEOPLE.miner, w = { whoName: P.name }, rk = ROCKS[n % ROCKS.length], mn = MINS[n % MINS.length], PICK = { art: '', emoji: '⛏️', dig: 0 };
    return { id: 'mt_mine', g: 'nature', name: '광산 체험', icon: '⛏️', npc: null, intro: '광산 체험을 시작해요. 안전 장비를 갖추고, 갱도 벽에서 돌과 광물을 찾아봐요.', done: '',
      stages: [
        Object.assign({ k: 'go', at: 'mt_mine', label: '⛑️ 안전 장비 갖추고 들어가기', say: '안전모 딸깍, 머리등 반짝! 광산 입구로 들어가요.', run: (fin) => window.VWork.runMini(M_GEAR, fin) }, w),
        { k: 'ask', step: U(CH('광산 안에서는 어떻게 다닐까요?', [['🚶', '안내원 뒤에 한 줄로, 뛰지 않고 다녀요'], ['🏃', '혼자 먼저 뛰어가 구경해요'], ['🔦', '머리등을 끄고 다녀요']], '갱도는 어둡고 좁아요. 안내원을 따라 천천히 다녀야 안전해요.'),
          CH('광산에서 안전모를 꼭 써야 하는 까닭은 무엇일까요?', [['🪨', '천장에서 돌이 떨어지거나 낮은 곳에 머리를 부딪칠 수 있어서'], ['🎩', '멋있어 보여서'], ['🌧️', '비를 막으려고']], '갱도는 천장이 낮고 돌이 떨어질 수 있어요. 안전모가 머리를 지켜 줘요.'),
          CH('옛날 광부들은 왜 작은 새(카나리아)를 데리고 광산에 들어갔을까요?', [['🐤', '나쁜 공기를 사람보다 먼저 느껴서 위험을 알려 주었기 때문에'], ['🎵', '노래를 들으려고'], ['🍞', '빵 부스러기를 치우려고']], '카나리아가 힘들어하면 나쁜 공기가 있다는 뜻이었어요. 지금은 공기 측정기가 그 일을 해요.')) },
        Object.assign({ k: 'go', at: 'mi_w1', label: `⛏️ 첫째 벽 살펴보기`, say: `${rk.name}${bat(rk.name) ? '이' : '가'} 보여요. ${rk.tip}`, tool: PICK }, w),
        { k: 'ask', step: U(CH('검은색에 구멍이 숭숭 뚫린 돌은 무엇일까요?', [['⚫', '현무암'], ['⚪', '대리석'], ['🟤', '석회암']], '현무암은 용암이 빨리 식으며 가스가 빠져나가 구멍이 생겼어요. 제주도 돌하르방도 현무암이에요.'),
          CH('화강암의 알갱이가 큰 까닭은 무엇일까요?', [['🐢', '땅속 깊은 곳에서 마그마가 아주 천천히 식었기 때문에'], ['⚡', '아주 빨리 식었기 때문에'], ['💧', '물에 녹았기 때문에']], '천천히 식을수록 알갱이(결정)가 크게 자라요.'),
          O('돌은 모습을 바꾸며 돌고 돌아요. 차례대로 눌러요.', [['🔥', '마그마가 식어 화성암이 돼요'], ['🌬️', '비바람에 부서져 모래 · 흙이 돼요'], ['🌊', '물속에 쌓이고 굳어 퇴적암이 돼요'], ['♨️', '열과 누르는 힘을 받아 변성암이 돼요']])) },
        Object.assign({ k: 'go', at: 'mi_w2', label: `🔦 둘째 벽에서 광물 찾기`, say: `${mn.name}${bat(mn.name) ? '이' : '가'} 있어요! ${mn.tip}`, tool: PICK }, w),
        { k: 'ask', step: U(CH('얇은 판처럼 한 장씩 벗겨지는 반짝이는 광물은 무엇일까요?', [['✨', '운모'], ['💎', '석영'], ['🟫', '장석']], '운모는 종이처럼 얇게 한 장씩 벗겨져요.'),
          CH('석영으로 유리를 긁으면 자국이 나요. 무엇을 알 수 있을까요?', [['💪', '석영이 유리보다 단단해요'], ['🧊', '석영이 유리보다 물러요'], ['🟰', '둘은 똑같이 단단해요']], '더 단단한 것이 무른 것을 긁어요. 이렇게 단단한 정도를 "굳기"라고 해요.'),
          RD('연필심의 흑연과 반짝이는 다이아몬드는 둘 다 "탄소"라는 같은 알갱이로 이루어져 있어요. 그런데 흑연은 무르고, 다이아몬드는 가장 단단한 광물이에요.', '두 광물이 이렇게 다른 까닭은 무엇일까요?', [['🧱', '같은 알갱이가 서로 붙어 있는 방식(짜임)이 달라서'], ['🎨', '색이 달라서'], ['📏', '크기가 달라서']], '같은 재료라도 어떻게 짜여 있는지에 따라 성질이 아주 달라져요.')) },
        Object.assign({ k: 'go', at: 'mi_w3', label: '💎 반짝이는 벽에서 원석 캐기', say: '반짝! 돌 속에 보랏빛 결정이 박힌 원석이에요. 조심조심 캐냈어요.', tool: PICK }, w),
        Object.assign({ k: 'go', at: 'mi_cart', label: '🛒 광차에 싣기', say: '캐낸 돌을 광차에 싣고 레일을 따라 밀었어요.' }, w),
        Object.assign({ k: 'go', at: 'mi_door', label: '☀️ 밖으로 나가기', say: '밖으로 나왔어요. 눈이 부셔요! 안전 장비를 제자리에 걸었어요.', run: (fin) => { fin(); C.later(400, () => C.travel('mtn', [MP.mine[0] + 40, MP.mine[1] + 80])); } }, w),
      ],
      finish: () => {
        const s = mt(), raw = Math.max(0, Math.min(RAW_DAY - s.day.raw, RAW_DAY));
        seen(rk.id); seen(mn.id); count('mine'); s.raw += raw; s.day.raw += raw;
        const got = stamp('mine');
        doneSheet('⛏️ 광산 체험', '⛏️', `${rk.name}과(와) ${mn.name}${bat(mn.name) ? '을' : '를'} 찾았어요. 땅속의 돌은 오랜 시간 동안 모습을 바꾸며 만들어져요.`, got, raw ? `<p class="vl-sub">💎 원석 ${raw}개를 얻었어요. 보석 공방에서 다듬어요.</p>` : '<p class="vl-sub">오늘 원석은 다 캤어요. 내일 또 와요.</p>');
      } };
  }
  function rockBoard() {
    C.overlay(`<h2>🪨 암석 알림판</h2><div class="tr-rows">${ROCKS.map((r) => `<div class="tr-row"><i>${C.pic(`item_${r.id}`, r.icon)}</i><b>${r.name}</b><em>${r.tip}</em></div>`).join('')}</div><button class="big-btn go" data-x>알겠어요!</button>`);
    C.say('돌은 만들어진 방법에 따라 화강암, 현무암, 석회암, 대리석처럼 서로 달라요.');
  }

  // ── 보석 공방 ──────────────────────────────────────────────
  const gemOf = (k) => GEMS[(C.hash(`gem|${C.today()}|${k}`) + k) % GEMS.length];
  function shopSheet() {
    const s = mt(), P = PEOPLE.jeweler, have = GEMS.filter((g) => s.gems[g.id]);
    C.overlay(`<h2>💎 보석 공방</h2><div class="wk-card"><span class="vl-npc small">${C.pic(P.art, P.emoji)}</span><div><b>${P.name}</b><em>원석 ${s.raw}개 · 다듬은 보석 ${gemN()}개</em></div></div>
      ${have.length ? `<div class="sea-pool">${have.map((g) => `<span>${C.pic(`item_${g.id}`, g.icon)}<b>${g.name} ${s.gems[g.id]}</b></span>`).join('')}</div>` : ''}
      <div class="tr-dests"><button class="tr-dest" data-gp${s.raw ? '' : ' disabled'}><i>💎</i><b>원석 다듬기</b><em>${s.raw ? `원석 ${s.raw}개` : '광산에서 원석을 캐 와요'}</em></button><button class="tr-dest" data-gd><i>🖼️</i><b>집 꾸미기 장식 만들기</b><em>보석으로 만들어요</em></button><button class="tr-dest" data-gs${have.length ? '' : ' disabled'}><i>⭐</i><b>보석 팔기</b><em>공방 아주머니가 사요</em></button></div>`, (e) => {
      if (e.target.closest('[data-gp]') && s.raw) { C.sfx('good'); return polish(); }
      if (e.target.closest('[data-gd]')) { C.sfx('good'); return decoSheet(); }
      if (e.target.closest('[data-gs]') && have.length) { C.sfx('good'); return sellGems(); }
    });
    C.later(300, () => C.say(s.raw ? '원석을 가져왔네요! 함께 다듬어 볼까요?' : '광산에서 원석을 캐 오면 반짝이는 보석으로 다듬을 수 있어요.'));
  }
  function polish() {
    const s = mt();
    window.VWork.runMini(M_POLISH, () => {
      const g = gemOf(s.n.gem || 0);
      const Q = tier() === 2 ? { ask: `원석 값이 별 3개이고, 다듬는 데 숫돌과 천 값이 별 2개 들었어요. ${g.name}${bat(g.name) ? '을' : '를'} 별 ${g.price}개에 팔면 남는 것은 몇 개일까요?`, opts: [['⭐', `${g.price - 5}개`], ['⭐', `${g.price - 3}개`], ['⭐', `${g.price}개`]], why: `판 값 ${g.price}에서 든 값(3 + 2 = 5)을 빼면 ${g.price - 5}개예요. 들어간 값을 "원가"라고 해요.`, gs: 'eco' }
        : tier() === 1 ? { ask: '보석은 왜 숫돌에 거친 것부터 고운 것 차례로 갈까요?', opts: [['🪨', '거친 숫돌로 모양을 잡고, 고운 숫돌로 매끈하게 다듬으려고'], ['🎲', '아무 차례나 상관없어서'], ['🔥', '보석을 데우려고']], why: '큰 흠은 거친 숫돌로 빨리 깎고, 고운 숫돌로 작은 흠까지 없애야 빛이 고르게 반사돼요.', gs: 'nature' }
          : { ask: '보석을 다듬을 때 꼭 지킬 것은 무엇일까요?', opts: [['🥽', '보안경을 쓰고, 어른과 함께 천천히 해요'], ['🏃', '빨리빨리 해요'], ['👀', '돌가루를 가까이에서 불어요']], why: '돌가루가 눈에 들어가지 않게 보안경을 쓰고, 날카로운 도구는 어른과 함께 써요.', gs: 'habit' };
      C.quiz({ title: '💎 보석 공방', ask: Q.ask, opts: Q.opts, ok: 0, num: tier() === 2 ? 1 : 0, why: Q.why, good: '', who: PEOPLE.jeweler.name, whoPic: C.pic(PEOPLE.jeweler.art, PEOPLE.jeweler.emoji) }).then((r) => {
        if (r.skip) return;
        stat(Q.gs, r.miss);
        s.raw = Math.max(0, s.raw - 1); s.gems[g.id] = (s.gems[g.id] || 0) + 1; seen(g.id); count('gem');
        const got = stamp('gem');
        doneSheet(`💎 ${g.name}`, C.pic(`item_${g.id}`, g.icon), `반짝반짝! ${g.name}${bat(g.name) ? '이' : '가'} 되었어요. ${g.tip}`, got, `<p class="vl-sub">남은 원석 ${s.raw}개 · 보석으로 집 꾸미기 장식을 만들거나 팔 수 있어요.</p>`);
      });
    });
  }
  const canMake = (d) => Object.keys(d.need).every((k) => (mt().gems[k] || 0) >= d.need[k]);
  function decoSheet() {
    const s = mt(), own = C.T().own || {};
    C.overlay(`<h2>🖼️ 보석 장식 만들기</h2><div class="tr-rows">${DECOS.map((d) => `<div class="tr-row"><i>${C.pic(`furn_${d.id}`, d.icon)}</i><b>${d.name}${own[d.id] ? ' ✅' : ''}</b><em>${Object.keys(d.need).map((k) => `${byId(k).name} ${s.gems[k] || 0}/${d.need[k]}`).join(' · ')}</em><span class="tr-cnt"><button class="big-btn small go" data-mk="${d.id}"${canMake(d) ? '' : ' disabled'}>만들기</button></span></div>`).join('')}</div><p class="vl-sub">만든 장식은 우리 집 꾸미기의 '넣어 둔 것'에서 꺼내 놓을 수 있어요.</p>`, (e) => {
      const b = e.target.closest('[data-mk]');
      if (!b) return;
      const d = DECOS.find((x) => x.id === b.dataset.mk);
      if (!canMake(d)) { C.sfx('nope'); return C.say('보석이 모자라요.'); }
      Object.keys(d.need).forEach((k) => { s.gems[k] -= d.need[k]; });
      addDecos(); const t = C.T(); t.own = t.own || {}; t.own[d.id] = 1; s.made[d.id] = C.today(); count('deco');
      stamp('deco');
      doneSheet(`🖼️ ${d.name}`, C.pic(`furn_${d.id}`, d.icon), `${d.name}${bat(d.name) ? '을' : '를'} 만들었어요! 우리 집 꾸미기에서 '넣어 둔 것'을 눌러 꺼내 놓아요.`, 0, '<p class="vl-sub">손으로 만든 것은 세상에 하나뿐이에요.</p>');
    });
    C.later(300, () => C.say('보석을 모아 집을 꾸밀 장식을 만들어요.'));
  }
  function sellGems() {
    const s = mt(), have = GEMS.filter((g) => s.gems[g.id]), pick = {};
    const draw = () => {
      const n = have.reduce((a, g) => a + (pick[g.id] || 0), 0), total = have.reduce((a, g) => a + (pick[g.id] || 0) * g.price, 0);
      C.overlay(`<h2>⭐ 보석 팔기</h2><div class="tr-rows">${have.map((g) => `<div class="tr-row"><i>${C.pic(`item_${g.id}`, g.icon)}</i><b>${g.name} ${s.gems[g.id]}개</b><em>한 개 ⭐ ${g.price}</em><span class="tr-cnt"><button data-gm="${g.id}" aria-label="${g.name} 하나 빼기">−</button><b>${pick[g.id] || 0}</b><button data-gpl="${g.id}" aria-label="${g.name} 하나 더">＋</button></span></div>`).join('')}</div><p class="tr-sum">${n ? `모두 <b>⭐ ${total}</b>` : '＋를 눌러 팔 것을 골라요. 장식에 쓸 것은 남겨 둬요.'}</p><button class="big-btn go" data-gsell${n ? '' : ' disabled'}>팔기</button>`, (e) => {
        const p = e.target.closest('[data-gpl]'), m = e.target.closest('[data-gm]');
        if (p) { const id = p.dataset.gpl; if ((pick[id] || 0) < s.gems[id]) { C.sfx('tap'); pick[id] = (pick[id] || 0) + 1; } return draw(); }
        if (m) { const id = m.dataset.gm; if (pick[id]) { C.sfx('tap'); pick[id]--; } return draw(); }
        if (!e.target.closest('[data-gsell]') || !n) return;
        have.forEach((g) => { if (pick[g.id]) s.gems[g.id] -= pick[g.id]; });
        C.addCoins(total); s.sold = (s.sold || 0) + n; s.earned = (s.earned || 0) + total; C.api.persist(); C.hud(); C.refresh(); C.sfx('coin');
        C.overlay(`<h2>⭐ 팔았어요</h2><span class="vl-built">💎</span><p>보석 ${n}개를 팔아 별 ${total}개를 받았어요.</p><p class="vl-sub">귀한 것일수록, 찾는 사람이 많을수록 값이 높아요.</p><button class="big-btn go" data-x>좋아요!</button>`);
        C.say(`보석 ${n}개를 팔아 별 ${total}개를 받았어요.`);
      });
    };
    draw();
  }
  function addDecos() { if (window.HomeLife && window.HomeLife.addFurn) window.HomeLife.addFurn(DECOS.map((d) => ({ id: d.id, name: d.name, icon: d.icon, theme: '보석 장식', kind: d.kind, h: d.h, cat: 'made', star: 0 }))); }

  // ── 별 보는 밤(천문대) ─────────────────────────────────────
  const MOON = [['🌑', '삭(그믐 뒤 안 보이는 달)'], ['🌒', '초승달'], ['🌓', '상현달(오른쪽 반달)'], ['🌔', '차오르는 달'], ['🌕', '보름달'], ['🌖', '기우는 달'], ['🌗', '하현달(왼쪽 반달)'], ['🌘', '그믐달']];
  function moonToday() {
    const age = (((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000) % 29.530588853 + 29.530588853) % 29.530588853;
    const k = Math.floor(((age / 29.530588853) * 8) + 0.5) % 8;
    return { age: Math.round(age), k, icon: MOON[k][0], name: MOON[k][1].replace(/\(.*\)/, ''), full: MOON[k][1] };
  }
  function starSheet() {
    const night = C.sky0().part === 3;
    talk(PEOPLE.astro, [night ? '마침 밤이에요! 진짜 밤하늘을 함께 봐요.' : '천문대 안의 돔 화면에 오늘 밤하늘을 띄워 볼게요.', '망원경을 맞추고, 오늘 달의 모양과 북극성을 찾아봐요.'], () => scopeRun(), '볼래요');
  }
  function scopeRun() {
    const mo = moonToday();
    window.VWork.runMini(M_SCOPE, () => {
      C.overlay(`<h2>🌙 오늘의 달</h2><div class="mt-sky"><b class="mt-moon">${mo.icon}</b></div><p>오늘 달은 <b>${mo.full}</b>이에요.</p><p class="vl-sub">달은 스스로 빛을 내지 않고 햇빛을 받아 빛나요. 날마다 보이는 모양이 조금씩 바뀌어요.</p><button class="big-btn go" data-mq>다음 ▶</button>`, (e) => { if (e.target.closest('[data-mq]')) { C.sfx('tap'); moonQuiz(mo); } });
      C.say(`오늘 달은 ${mo.name}이에요. 달은 햇빛을 받아 빛나요.`);
    });
  }
  function moonQuiz(mo) {
    const others = MOON.filter((m, i) => i !== mo.k && ![0].includes(i)).slice(0, 7);
    const pick = [others[(mo.k + 2) % others.length], others[(mo.k + 5) % others.length]].filter((x, i, a) => a.indexOf(x) === i);
    const Q = tier() === 2 ? { ask: '달은 약 29.5일마다 같은 모양으로 돌아와요. 오늘이 보름달이라면, 다음 보름달은 약 며칠 뒤일까요?', opts: [['📅', '약 30일 뒤'], ['📅', '약 7일 뒤'], ['📅', '약 365일 뒤']], why: '달이 지구를 한 바퀴 돌며 모양이 바뀌는 데 약 29.5일이 걸려요. 그래서 한 달쯤 뒤에 다시 보름달이 떠요.' }
      : tier() === 1 ? { ask: '달의 모양이 날마다 바뀌어 보이는 까닭은 무엇일까요?', opts: [['🌗', '달이 지구 둘레를 돌면서 햇빛을 받는 쪽이 보이는 만큼이 달라져서'], ['🍪', '누가 달을 조금씩 먹어서'], ['☁️', '구름이 달을 가려서만']], why: '달은 늘 반쪽이 햇빛을 받아요. 지구에서 그 밝은 쪽이 얼마나 보이느냐에 따라 모양이 달라 보여요.' }
        : { ask: '오늘 달의 모양은 무엇일까요?', opts: [[mo.icon, mo.name]].concat(pick.map((m) => [m[0], m[1].replace(/\(.*\)/, '')])), why: `오늘은 ${mo.name}이에요. 달 모양은 날마다 조금씩 바뀌어요.` };
    C.quiz({ title: '🌙 달 알아보기', ask: Q.ask, opts: Q.opts, ok: 0, why: Q.why, good: '', who: PEOPLE.astro.name, whoPic: C.pic(PEOPLE.astro.art, PEOPLE.astro.emoji) }).then((r) => { if (r.skip) return; stat('nature', r.miss); polaris(); });
  }
  // 북두칠성: 국자 끝의 두 별(메라크 → 두베) 사이 길이를 다섯 번쯤 이은 곳에 북극성
  const DIPPER = [[10, 62], [20, 66], [30, 70], [42, 74], [44, 84], [58, 86], [60, 74], [42, 74]];
  const CANDS = [[70, 14, 1], [28, 24, 0], [92, 46, 0]];
  function polaris() {
    C.overlay(`<h2>⭐ 북극성 찾기</h2><div class="mt-stars"><svg viewBox="0 0 100 90" preserveAspectRatio="none"><polyline points="${DIPPER.map((p) => p.join(',')).join(' ')}" fill="none" stroke="rgba(255,255,255,.5)" stroke-width=".8"/>${DIPPER.slice(0, 7).map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="1.6" fill="#fff6c8" vector-effect="non-scaling-stroke"/>`).join('')}<line x1="58" y1="86" x2="63" y2="56" stroke="rgba(255,220,120,.6)" stroke-dasharray="2 2" stroke-width=".7"/></svg>${CANDS.map((c, i) => `<button class="mt-cand" data-pc="${i}" style="left:${c[0]}%;top:${(c[1] / 90) * 100}%" aria-label="${i + 1}번 별"><b>${i + 1}</b></button>`).join('')}</div><p class="vl-sub">국자 모양 일곱 별이 북두칠성이에요. 국자 끝의 두 별을 이은 쪽으로 다섯 배쯤 가면 북극성이 있어요. 어느 별일까요?</p><p class="vl-whyp" hidden></p>`, (e) => {
      const b = e.target.closest('[data-pc]');
      if (!b) return;
      const ok = CANDS[+b.dataset.pc][2];
      if (!ok) { C.sfx('nope'); b.classList.add('no'); const w = document.querySelector('#town .vl-whyp'); if (w) { w.hidden = false; w.textContent = '국자 끝 두 별이 가리키는 쪽을 따라가 봐요.'; } return C.say('국자 끝 두 별이 가리키는 쪽을 따라가 봐요.'); }
      b.classList.add('ok'); C.sfx('letter');
      C.later(700, () => {
        if (tier()) {
          const Q = tier() === 2 ? { ask: '북극성의 빛은 지구까지 오는 데 약 430년이 걸려요. 오늘 내가 본 북극성의 빛은 언제 출발한 빛일까요?', opts: [['⏳', '약 430년 전에 출발한 빛'], ['⚡', '방금 출발한 빛'], ['📅', '어제 출발한 빛']], why: '빛이 1년 동안 가는 거리를 "광년"이라고 해요. 북극성은 약 430광년 떨어져 있어서, 우리는 옛날의 빛을 보고 있어요.' }
            : { ask: '옛날 사람들이 밤에 북극성을 보고 길을 찾은 까닭은 무엇일까요?', opts: [['🧭', '북극성은 늘 북쪽 하늘에 거의 그대로 있어서'], ['💡', '가장 밝아서만'], ['🌈', '색이 바뀌어서']], why: '다른 별들은 북극성을 가운데 두고 돌아요. 북극성 쪽이 북쪽이에요.' };
          return C.quiz({ title: '⭐ 북극성', ask: Q.ask, opts: Q.opts, ok: 0, why: Q.why, good: '', who: PEOPLE.astro.name, whoPic: C.pic(PEOPLE.astro.art, PEOPLE.astro.emoji) }).then((r) => { if (r.skip) return; stat('nature', r.miss); starDone(); });
        }
        starDone();
      });
    });
    C.later(300, () => C.say('국자 모양 일곱 별이 북두칠성이에요. 국자 끝의 두 별을 따라가면 북극성이 있어요. 어느 별일까요?'));
  }
  function starDone() { count('stars'); const got = stamp('stars'); doneSheet('🔭 별 보는 밤', '🌌', '북두칠성을 따라 북극성을 찾았어요! 북극성이 있는 쪽이 북쪽이에요. 맑은 밤에 가족과 함께 하늘을 올려다봐요.', got); }

  function bookSheet() {
    const s = mt(), dexN = ALLX.filter((x) => s.dex[x.id]).length;
    C.overlay(`<h2>⛰️ 산 탐험 수첩</h2><div class="tr-safe">${STAMPS.map((x) => `<div class="${s.st[x[0]] ? 'ok' : ''}"><i>${x[1]}</i><b>${x[2]}</b><em>${s.st[x[0]] ? '✅' : '아직'}</em></div>`).join('')}</div><p class="vl-sub">암석 · 광물 · 보석 도감 ${dexN}/${ALLX.length} · 박물관에서 볼 수 있어요. 원석 ${s.raw}개 · 보석 ${gemN()}개</p><p class="${s.badge ? 'vl-prize' : 'vl-sub'}">${s.badge ? '🏅 산 탐험 배지를 받았어요!' : `다섯 가지를 모두 해 보면 산 탐험 배지와 ⭐ ${BADGE_STARS}개를 받아요.`}</p><button class="big-btn go" data-x>알겠어요!</button>`);
    C.say(s.badge ? '산 탐험 배지를 받았어요!' : '다섯 가지를 모두 해 보면 산 탐험 배지를 받아요.');
  }

  // ── village.js 와 잇기 ─────────────────────────────────────
  const areas = { mtn, mine }, START = { mtn: MSTART, mine: [1000, 1060] }, NAMES = { mtn: '높은 산', mine: '광산 안' }, ICONS = { mtn: '⛰️', mine: '⛏️' };
  const areaEnts = (a, deco) => (a === 'mine' ? mineEnts() : mtnEnts(deco));
  const GATE = [1800, 600];
  function patchArea(id, a) {
    if (id !== 'trail') return a;
    a.rev += 'm'; a.deco = (a.deco || []).filter((d) => Math.hypot(d.x - GATE[0], d.y - GATE[1]) > 170);
    return a;
  }
  function patchEnts(a, out) {
    if (a !== 'trail') return out;
    out.push(C.art('mt_sign', GATE[0], GATE[1], 170, { id: 'mt_up', name: '높은 산 가는 길 ↗', nameSize: 16, emoji: '⛰️', nameBg: 'rgba(232,240,255,.95)', col: { r: 16 }, badge: !C.errand() && !mt().st.peak ? '⛰️' : null, label: '⛰️ 높은 산 오르기', act: () => C.travel('mtn', MSTART) }));
    return out;
  }
  const areaOf = (id) => (typeof id !== 'string' ? null : id === 'mt_up' ? 'trail' : id.startsWith('mi_') ? 'mine' : id.startsWith('mt_') ? 'mtn' : null);
  function route(want, a) {
    if (a === 'mine' && want !== 'mine') return 'mi_door';
    if (a === 'mtn' && want === 'mine') return 'mt_mine';
    if (a === 'mtn' && want !== 'mtn') return 'mt_down';
    if (a === 'trail' && (want === 'mtn' || want === 'mine')) return 'mt_up';
    return null;
  }
  function arrived(id) { if (C.errand()) return; if (id === 'mine') C.tell('광산 안이에요. 어둡고 서늘해요. 안내원 할아버지를 따라가요.'); else C.tell('높은 산에 왔어요! 구조대 아저씨, 광산, 보석 공방이 있고, 맨 위에는 정상과 천문대가 있어요.'); }
  const mapSpots = (a) => (a === 'mtn' ? [['mt_ranger', '⛰️', '산 정상 오르기'], ['mt_miner', '⛏️', '광산'], ['mt_shop', '💎', '보석 공방'], ['mt_shelter', '🪑', '쉼터'], ['mt_peak', '⛰️', '정상'], ['mt_dome', '🔭', '천문대'], ['mt_down', '🌲', '숲길']] : a === 'mine' ? [['mi_guide', '👷', '안내원'], ['mi_w3', '💎', '반짝이는 벽'], ['mi_door', '☀️', '나가는 길']] : a === 'trail' ? [['mt_up', '⛰️', '높은 산']] : []);
  const chips = (a) => (['mtn', 'mine'].includes(a) ? `<button class="vw-chip" data-wc="xmtbook">⛰️ 산 수첩 ${STAMPS.filter((x) => mt().st[x[0]]).length}/${STAMPS.length}</button>${mt().raw || gemN() ? `<button class="vw-chip" data-wc="xmtgem">💎 원석 ${mt().raw} · 보석 ${gemN()}</button>` : ''}` : '');
  function chipTap(k) {
    if (k === 'xmtbook') { C.sfx('tap'); bookSheet(); return true; }
    if (k === 'xmtgem') { C.sfx('tap'); C.tell('원석은 보석 공방에서 다듬고, 보석으로 집 꾸미기 장식을 만들 수 있어요.'); return true; }
    return false;
  }
  const sig = () => { const s = C.T().mt || {}; return `${s.raw || 0}${s.badge ? 1 : 0}${Object.keys(s.st || {}).length}${Object.keys((s.day || {}).got || {}).length}`; };
  function museumHtml(cell) {
    const s = mt(), n = ALLX.filter((x) => s.dex[x.id]).length;
    return `<h3>⛰️ 암석 · 광물 · 보석 <em>${n}/${ALLX.length}</em></h3><div class="vl-cells">${ALLX.map((x) => cell(s.dex[x.id], C.pic(`item_${x.id}`, x.icon), x.name, `${s.dex[x.id] || 0}번`, x.name)).join('')}</div>`;
  }
  function parentHtml() {
    const s = mt(), n = s.n;
    return `<section><h3>산과 광산</h3><dl class="vp-facts"><div><dt>해 본 것</dt><dd>산 정상 ${n.peak || 0}번 · 광산 체험 ${n.mine || 0}번 · 보석 다듬기 ${n.gem || 0}번 · 장식 만들기 ${n.deco || 0}번 · 별 보는 밤 ${n.stars || 0}번</dd></div><div><dt>만든 장식</dt><dd>${DECOS.filter((d) => s.made[d.id]).map((d) => d.name).join(', ') || '아직'}</dd></div><div><dt>보석 팔기</dt><dd>${s.sold || 0}개 · 별 ${s.earned || 0}개</dd></div><div><dt>도감</dt><dd>${ALLX.filter((x) => s.dex[x.id]).length}/${ALLX.length}</dd></div><div><dt>산 탐험 배지</dt><dd>${s.badge ? `받음(${s.badge})` : `${STAMPS.filter((x) => s.st[x[0]]).length}/${STAMPS.length}`}</dd></div></dl>
      <p class="vp-note">숲길 전망대 너머 '높은 산'에서 등산 준비 → 갈림길 → 쉼터 → 갑자기 바뀌는 날씨 → 정상까지 차례대로 오르고, 광산에서 안전 장비를 갖춘 뒤 암석과 광물을 살펴보며, 캐낸 원석을 보석 공방에서 다듬어 집 꾸미기 장식을 만들거나 팝니다. 천문대에서는 기기의 날짜로 셈한 오늘의 달 모양과 북극성 찾기를 해 봅니다. 8세부터는 높이와 기온 셈, 등고선, 길을 잃었을 때, 암석의 순환, 광물의 굳기, 원가와 이익, 달의 모양이 바뀌는 까닭, 광년이 나옵니다. 별은 정상 · 광산 · 보석 다듬기 · 별 보기가 하루 한 번 ${STAR.peak}개이고, 원석은 하루 ${RAW_DAY}개까지입니다.</p></section>`;
  }
  function lines() {
    const out = [], stp = (s) => { if (!s) return; out.push(s.ask, s.why, s.read); (s.opts || []).forEach((c) => out.push(c[1])); (s.cards || []).forEach((c) => out.push(c[1])); if (s.up) s.up.forEach(stp); };
    [M_HIKE, M_REST, M_GEAR, M_POLISH, M_SCOPE].forEach((m) => m.steps.forEach((x) => out.push(x)));
    [hikeDef()].concat(ROCKS.map((r, i) => mineDef(i))).forEach((d) => { out.push(d.intro); d.stages.forEach((st) => { if (st.k === 'go') { out.push(st.say); out.push(st.label.replace(/^\S+\s/, '')); } else stp(st.step); }); });
    ALLX.forEach((x) => out.push(x.tip, x.name)); MOON.forEach((m) => out.push(m[1].replace(/\(.*\)/, '')));
    GEMS.forEach((g) => out.push(`반짝반짝! ${g.name}${bat(g.name) ? '이' : '가'} 되었어요. ${g.tip}`));
    DECOS.forEach((d) => out.push(`${d.name}${bat(d.name) ? '을' : '를'} 만들었어요! 우리 집 꾸미기에서 '넣어 둔 것'을 눌러 꺼내 놓아요.`));
    out.push('산 탐험 배지를 받았어요! 산은 오를 때도 내려올 때도 안전이 먼저예요.', '다섯 가지를 모두 해 보면 산 탐험 배지를 받아요.', '정상까지 올라가 볼래요? 산에서는 날씨가 금방 바뀌어요.', '준비를 단단히 하고, 정해진 길로만 가요. 힘들면 쉼터에서 쉬어 가요.',
      '정상에 올랐어요! 저 멀리 우리 마을이 보여요. 내려갈 때는 오를 때보다 더 천천히, 조심조심!', '정상에서는 우리 마을과 숲이 한눈에 보여요.', '야호! 메아리가 돌아왔어요.', '산악 구조대 초소예요. 산에서 다치거나 길을 잃은 사람을 도와줘요.',
      '갈림길 표지판이에요. 왼쪽은 광산, 오른쪽은 보석 공방, 위로 가면 정상이에요. 리본 색을 따라가요.', '쉼터예요. 힘들면 쉬어 가요. 물과 구급상자, 구조 밧줄이 있어요.', '광산에 온 걸 환영해요! 땅속에는 여러 가지 돌과 광물이 숨어 있어요.',
      '안전 장비를 갖추고, 내 뒤를 한 줄로 따라와요. 반짝이는 원석을 찾으면 보석 공방에서 다듬을 수 있어요.', '안전모 · 머리등 · 안전 조끼예요. 광산에서는 꼭 갖추어요.', '안내원 할아버지와 함께 살펴봐요.', '캐낸 돌을 싣고 레일 위로 밀어 밖으로 나르는 수레예요.',
      '옛날 광부들은 나쁜 공기를 먼저 알아채는 카나리아를 데리고 들어갔어요. 지금은 공기 측정기를 써요.', '광산은 땅속의 돌과 광물을 캐는 곳이에요. 안내원을 꼭 따라와요.', '돌은 만들어진 방법에 따라 화강암, 현무암, 석회암, 대리석처럼 서로 달라요.',
      '원석을 가져왔네요! 함께 다듬어 볼까요?', '광산에서 원석을 캐 오면 반짝이는 보석으로 다듬을 수 있어요.', '보석을 모아 집을 꾸밀 장식을 만들어요.', '보석이 모자라요.', '마침 밤이에요! 진짜 밤하늘을 함께 봐요.', '천문대 안의 돔 화면에 오늘 밤하늘을 띄워 볼게요.',
      '망원경을 맞추고, 오늘 달의 모양과 북극성을 찾아봐요.', '국자 모양 일곱 별이 북두칠성이에요. 국자 끝의 두 별을 따라가면 북극성이 있어요. 어느 별일까요?', '국자 끝 두 별이 가리키는 쪽을 따라가 봐요.',
      '북두칠성을 따라 북극성을 찾았어요! 북극성이 있는 쪽이 북쪽이에요. 맑은 밤에 가족과 함께 하늘을 올려다봐요.', '광산 안이에요. 어둡고 서늘해요. 안내원 할아버지를 따라가요.', '높은 산에 왔어요! 구조대 아저씨, 광산, 보석 공방이 있고, 맨 위에는 정상과 천문대가 있어요.',
      '원석은 보석 공방에서 다듬고, 보석으로 집 꾸미기 장식을 만들 수 있어요.', '산 탐험 배지를 받았어요!');
    return out.filter((x) => x && typeof x === 'string' && !/\{/.test(x));
  }
  function init(ctx) { C = ctx; addDecos(); }
  (window.VillageExt = window.VillageExt || []).push({ key: 'mountain', init, areas, START, NAMES, ICONS, areaEnts, patchArea, patchEnts, areaOf, route, arrived, mapSpots, chips, chipTap, sig, museumHtml, parentHtml, lines });
  window.VMountain = { ROCKS, MINS, GEMS, DECOS, STAMPS, STAR, moonToday, data: () => mt(), _hike: hikeSheet, _hikeDef: hikeDef, _mine: mineSheet, _mineDef: mineDef, _shop: shopSheet, _polish: polish, _deco: decoSheet, _sell: sellGems, _stars: starSheet, _scope: scopeRun, _book: bookSheet, _view: view };
})();
