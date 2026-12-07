/* 강과 바다 — 바다 마을 동쪽의 '갯벌 바닷가'. 늦게 받는 파일(village.js extLoad, transit.js 다음).
   하는 일마다 진짜 차례를 밟는다(내 캐릭터가 걸어가서 한다):
     · 갯벌 체험: 물때표 보기 → 장화 · 모자 · 호미 · 바구니 준비 → 세 군데를 파 보며 바지락 · 맛조개 · 게 · 짱뚱어를 만난다 → 물이 들어오면 바로 나온다
     · 고깃배: 구명조끼 → 배 위의 약속 → 바다로 나가 낚싯줄 던지기 · 당기기 → 자로 재어 '작은 물고기 약속'보다 작으면 놓아준다
     · 바닷가 청소: 장갑 · 집게 → 쓰레기 네 군데 줍기 → 분리수거함에 나누어 넣기
     · 물놀이 안전: 깃발 색 → 준비운동 → 이안류 · 구명조끼
     · 바다 먹이 사슬 알림판 · 어시장 위판장(잡은 것을 판다)
   8~12세: 물때 셈 · 달이 끌어당기는 힘 · 갯벌이 바다를 깨끗하게 하는 까닭 · 먹이 사슬 · 쓰레기가 썩는 데 걸리는 시간 · 미세 플라스틱 · 물고기가 식탁에 오기까지(경매 · 도매 · 소매).
   별: 갯벌 · 청소 · 물놀이 안전은 하루 한 번 5개, 먹이 사슬은 3개, 바다 지킴이 배지(여섯 도장)는 한 번 15개. 고깃배는 별 대신 잡은 물고기(하루 첫 배만 바구니에 담는다)를 위판장에 판다.
   운 · 뽑기 · 순위는 없다. 늦게 당겨도 벌이 없다(다시 던진다).
   저장: save.town.sea = { st{도장:날}, day{d, got{}}, catch{id:n}, dex{id:n}, n{횟수}, rel, small, badge, sold, earned, sorted[스스로,도움] } */
(function () {
  'use strict';
  const D = window.VillageData, WD = window.WorldData, { C: CH, O, RD } = D.H;
  let C = null;
  const U = (base, t1, t2) => { base.up = [t1 || t2, t2 || t1]; return base; };
  const bat = (w) => { const c = String(w).charCodeAt(String(w).length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 !== 0; };
  const spot = (area, x, y, art, h, name, emoji) => ({ area, x, y, art, h, name, emoji });
  const STAR = { mud: 5, clean: 5, safe: 5, web: 3 }, BADGE_STARS = 15, CLAM_DAY = 4, KEEP = 3;
  const PEOPLE = { guide: { name: '갯벌 선생님', art: 'npc_sea_guide', emoji: '👩‍🏫' }, fisher: { name: '어부 아저씨', art: 'npc_sea_fisher', emoji: '🧑‍✈️' }, guard: { name: '안전 요원 언니', art: 'npc_sea_guard', emoji: '🛟' } };

  // ── 바다에서 만나는 것 ── min: 우리 마을 '작은 물고기 약속'(이 길이보다 작으면 놓아준다. 0 이면 크기 약속이 없다)
  const FISH = [
    { id: 'f_dodari', name: '도다리', en: 'flounder', icon: '🐟', seasons: ['spring'], len: [14, 32], min: 20, price: 5, tip: '봄에 살이 오르는 납작한 물고기예요. 두 눈이 한쪽에 몰려 있어요.' },
    { id: 'f_jjukkumi', name: '주꾸미', en: 'octopus', icon: '🐙', seasons: ['spring'], len: [8, 18], min: 0, price: 4, tip: '봄이 제철인 작은 문어 친구예요. 다리가 여덟 개예요.' },
    { id: 'f_nolaemi', name: '노래미', en: 'greenling', icon: '🐟', seasons: ['spring', 'winter'], len: [12, 30], min: 20, price: 4, tip: '바위 사이에 숨어 사는 얼룩덜룩한 물고기예요.' },
    { id: 'f_jeongaengi', name: '전갱이', en: 'horse mackerel', icon: '🐟', seasons: ['summer'], len: [12, 30], min: 15, price: 3, tip: '떼를 지어 다니는 은빛 물고기예요.' },
    { id: 'f_godeungeo', name: '고등어', en: 'mackerel', icon: '🐟', seasons: ['summer', 'fall'], len: [15, 36], min: 21, price: 5, tip: '등에 푸른 물결 무늬가 있어요. 우리 식탁에 자주 오르는 물고기예요.' },
    { id: 'f_jeoneo', name: '전어', en: 'gizzard shad', icon: '🐟', seasons: ['fall'], len: [10, 22], min: 0, price: 4, tip: '가을에 고소해지는 은빛 물고기예요.' },
    { id: 'f_galchi', name: '갈치', en: 'hairtail', icon: '🐟', seasons: ['fall', 'summer'], len: [40, 100], min: 0, price: 6, tip: '칼처럼 길고 은빛으로 반짝이는 물고기예요.' },
    { id: 'f_daegu', name: '대구', en: 'cod', icon: '🐟', seasons: ['winter'], len: [28, 80], min: 35, price: 6, tip: '입이 크고 턱에 수염이 하나 있어요. 겨울 바다의 물고기예요.' },
    { id: 'f_bangeo', name: '방어', en: 'yellowtail', icon: '🐟', seasons: ['winter'], len: [30, 70], min: 0, price: 6, tip: '옆구리에 노란 줄이 있는 힘센 물고기예요. 겨울에 맛있어요.' },
    { id: 'f_ureok', name: '우럭', en: 'rockfish', icon: '🐟', seasons: ['spring', 'summer', 'fall', 'winter'], len: [12, 36], min: 23, price: 5, tip: '눈이 크고 지느러미가 뾰족한 바위 물고기예요.' },
  ];
  const MUD = [
    { id: 'c_bajirak', name: '바지락', en: 'clam', icon: '🐚', tip: '모래 섞인 갯벌 속에 살아요. 물을 빨아들여 작은 먹이를 걸러 먹어요.' },
    { id: 'c_mat', name: '맛조개', en: 'razor clam', icon: '🐚', tip: '길쭉한 조개예요. 열쇠 구멍 같은 구멍 속 깊이 숨어 있어요.' },
    { id: 'c_chilge', name: '칠게', en: 'mud crab', icon: '🦀', tip: '갯벌 구멍에 사는 작은 게예요. 눈이 쏙 올라와 있어요.' },
    { id: 'c_nongge', name: '농게', en: 'fiddler crab', icon: '🦀', tip: '수컷은 한쪽 집게발이 아주 크고 빨개요. 흔들어서 인사해요.' },
    { id: 'c_jjangttung', name: '짱뚱어', en: 'mudskipper', icon: '🐟', tip: '물 밖에서도 숨을 쉬는 물고기예요. 갯벌 위를 통통 뛰어다녀요.' },
    { id: 'c_nakji', name: '낙지', en: 'octopus', icon: '🐙', tip: '다리가 긴 문어 친구예요. 갯벌 구멍 속에 숨어 살아요.' },
    { id: 'c_worm', name: '갯지렁이', en: 'lugworm', icon: '🪱', tip: '갯벌 흙을 먹고 깨끗하게 만들어 주는 갯벌의 청소부예요.' },
    { id: 'c_godung', name: '고둥', en: 'sea snail', icon: '🐌', tip: '빙글빙글 껍데기를 지고 다니는 바다 달팽이예요.' },
  ];
  const ALL = FISH.concat(MUD);
  const byId = (id) => ALL.find((x) => x.id === id);
  const TRASH = [
    { id: 'pet', name: '페트병', icon: '🧴', bin: 'plastic' }, { id: 'can', name: '음료 캔', icon: '🥫', bin: 'can' }, { id: 'glass', name: '유리병', icon: '🍾', bin: 'glass' },
    { id: 'net', name: '낡은 그물 조각', icon: '🕸️', bin: 'trash' }, { id: 'toy', name: '깨진 장난감', icon: '🧸', bin: 'trash' }, { id: 'cup', name: '플라스틱 컵', icon: '🥤', bin: 'plastic' },
  ];
  const BINS = { plastic: ['🔵', '플라스틱'], can: ['🟡', '캔'], glass: ['🟢', '유리'], trash: ['⚫', '일반 쓰레기'] };
  const STAMPS = [['mud', '🦀', '갯벌 체험'], ['boat', '🎣', '고깃배 타기'], ['clean', '🧤', '바닷가 청소'], ['safe', '🛟', '물놀이 안전'], ['web', '🐟', '바다 먹이 사슬'], ['sell', '⚖️', '위판장에 팔기']];

  // ── 손으로 차례차례 하는 것 ──
  const M_MUDPREP = { title: '🥾 갯벌 들어갈 준비', art: 'sea_mud', emoji: '🥾', verb: '하기', steps: ['발목까지 오는 장화를 신어요', '햇볕을 가리는 모자를 써요', '호미와 바구니를 챙겨요', '선생님 가까이에서만 다니기로 약속해요', '물이 들어오면 바로 나오기로 약속해요'] };
  const M_VEST = { title: '🦺 구명조끼 입기', art: 'tr_vest', emoji: '🦺', verb: '하기', steps: ['몸에 맞는 조끼를 골라요', '두 팔을 넣어 입어요', '버클을 위에서부터 딸깍 채워요', '끈을 당겨 몸에 꼭 맞게 조여요', '어부 아저씨가 잘 입었는지 봐 주세요'] };
  const M_GLOVE = { title: '🧤 청소 준비', art: 'sea_cleanbox', emoji: '🧤', verb: '하기', steps: ['고무장갑을 껴요', '집게를 들어요', '자루를 챙겨요', '날카로운 것은 손으로 잡지 않고 집게로만 집어요'] };
  const M_WARM = { title: '🤸 준비운동', art: 'sea_tower', emoji: '🤸', verb: '하기', steps: ['목을 천천히 돌려요', '팔을 크게 돌려요', '무릎을 굽혔다 펴요', '발목을 돌려요', '물을 손발부터 조금씩 적셔요'] };

  // ── 기록 ───────────────────────────────────────────────────
  function sea() {
    const t = C.T(); if (!t.sea || typeof t.sea !== 'object') t.sea = {};
    const s = t.sea;
    ['st', 'catch', 'dex', 'n'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
    if (!s.day || s.day.d !== C.today()) s.day = { d: C.today(), got: {}, clam: 0, boat: 0 };
    if (!Array.isArray(s.sorted)) s.sorted = [0, 0];
    return s;
  }
  const tier = () => window.Grow.tier();
  const goalOn = (g) => ((C.T().edu || {}).goals || []).includes(g);
  const stat = (g, miss) => { const s = C.gstat(g); s.req++; if (miss) s.hint++; else s.ok++; };
  const count = (k) => { const s = sea(); s.n[k] = (s.n[k] || 0) + 1; };
  const seen = (id) => { const s = sea(); s.dex[id] = (s.dex[id] || 0) + 1; };
  const catchN = () => Object.values((C.T().sea || {}).catch || {}).reduce((a, b) => a + b, 0);
  const isBusy = () => { if (C.errand()) { C.sfx('pop'); C.tell('하던 것을 먼저 마쳐요. 별표가 뜬 곳으로 가요.'); return true; } return false; };
  /** 하루 한 번 별 · 도장 · 배지 */
  function stamp(k) {
    const s = sea(); let got = 0;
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
    C.overlay(`<h2>🌊 바다 지킴이 배지</h2><span class="vl-built">🏅</span><p>갯벌 · 고깃배 · 바닷가 청소 · 물놀이 안전 · 먹이 사슬 · 위판장까지 모두 해 보았어요!</p><p class="vl-prize">바다 지킴이 배지와 ⭐ 별 ${BADGE_STARS}개를 받았어요.</p><button class="big-btn go" data-x>좋아요!</button>`);
    C.say('바다 지킴이 배지를 받았어요! 바다를 아끼는 마음이 바다를 지켜요.');
  }
  /** 끝났을 때의 판(받은 별을 함께 보여 준다) */
  function doneSheet(title, icon, text, got, extra) {
    C.refresh(); C.hud(); C.sfx('fanfare'); C.api.confetti(30); C.W().cheer(1.4);
    C.overlay(`<h2>${title}</h2><span class="vl-built">${icon}</span><p>${text}</p>${extra || ''}${got ? `<p class="vl-prize">⭐ 별 ${got}개를 받았어요!</p>` : '<p class="vl-sub">오늘 별은 이미 받았어요. 다시 해도 참 잘했어요!</p>'}<button class="big-btn go" data-x>좋아요!</button>`);
    C.say(text);
  }
  /** 사람이 하는 말 여러 마디: 다 읽어 주면 저절로 다음 마디(눌러도 넘어간다). 마지막에 then */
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

  // ── 갯벌 바닷가(새 곳) ──────────────────────────────────────
  const FW = 2800, FH = 1900, SEA_Y = 1510, MUD_X = [560, 2080], MUD_Y = 1010, FSTART = [180, 690];
  const FP = { sign: [120, 640], tide: [470, 800], guide: [700, 900], web: [960, 610], box: [1440, 860], bins: [1700, 830], flag: [1990, 860], tower: [2180, 860], guard: [2320, 930], dock: [2430, 1500], fisher: [2600, 1400] };
  function paintFlat(x) {
    // 모래언덕 풀밭(위)
    x.fillStyle = '#a5d86f'; x.beginPath(); x.moveTo(0, 0); x.lineTo(FW, 0); x.lineTo(FW, 560);
    for (let cx = FW; cx >= 0; cx -= 100) x.quadraticCurveTo(cx - 50, 600 + ((cx / 100) % 2) * 26, cx - 100, 570);
    x.closePath(); x.fill();
    // 갯벌
    const g = x.createLinearGradient(0, MUD_Y - 40, 0, SEA_Y); g.addColorStop(0, '#b9a684'); g.addColorStop(0.15, '#8f7d62'); g.addColorStop(1, '#6f6150');
    x.fillStyle = g; x.beginPath(); x.moveTo(MUD_X[0] - 80, SEA_Y); x.quadraticCurveTo(MUD_X[0] - 40, MUD_Y + 40, MUD_X[0] + 80, MUD_Y); x.lineTo(MUD_X[1] - 60, MUD_Y); x.quadraticCurveTo(MUD_X[1] + 30, MUD_Y + 50, MUD_X[1] + 90, SEA_Y); x.closePath(); x.fill();
    x.fillStyle = 'rgba(170,200,214,.45)'; [[800, 1280, 90], [1300, 1400, 120], [1760, 1260, 80], [1080, 1150, 60], [1560, 1180, 70]].forEach(([cx, cy, r]) => { x.beginPath(); x.ellipse(cx, cy, r, r * 0.32, 0, 0, 7); x.fill(); });
    x.fillStyle = 'rgba(50,38,26,.55)'; for (let i = 0; i < 160; i++) { const hx = MUD_X[0] + 60 + ((i * 197) % (MUD_X[1] - MUD_X[0] - 120)), hy = MUD_Y + 30 + ((i * 113) % (SEA_Y - MUD_Y - 50)); x.beginPath(); x.ellipse(hx, hy, 5, 2.6, 0, 0, 7); x.fill(); }
    // 바다
    const s = x.createLinearGradient(0, SEA_Y, 0, FH); s.addColorStop(0, '#7fd0ee'); s.addColorStop(1, '#3f9fd0'); x.fillStyle = s; x.fillRect(0, SEA_Y, FW, FH - SEA_Y);
    x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 5; x.lineCap = 'round';
    for (let r = 0; r < 5; r++) for (let cx = 60 + (r % 2) * 110; cx < FW; cx += 230) { const y = SEA_Y + 34 + r * 66; x.beginPath(); x.moveTo(cx, y); x.quadraticCurveTo(cx + 30, y - 12, cx + 60, y); x.stroke(); }
    x.fillStyle = 'rgba(255,255,255,.8)'; x.fillRect(0, SEA_Y - 2, FW, 6);
  }
  function flat(st) {
    const EP = WD.EP, V = WD.V, wood = (pts, w) => ({ pts, w, type: 'stone' });
    const a = { id: 'flat', rev: `1${st.season || ''}`, name: '갯벌 바닷가', w: FW, h: FH, walk: [40, 330, FW - 40, SEA_Y - 24],
      ground: { base: st.season === 'winter' ? 'snowy' : 'sand', extra: paintFlat, paths: [wood([[0, 690], [FW, 690]], 100), wood([[1100, 690], [1100, MUD_Y + 10]], 76), wood([[FP.dock[0], 690], [FP.dock[0], 1460]], 76)] },
      blocks: [], exits: [{ x: 0, y: 570, w: 78, h: 240, to: 'harbor', at: [2860, 1190] }] };
    a.deco = [140, 520, 900, 1300, 1700, 2100, 2500, 2740].map((x, i) => ({ x, y: 360 + (i % 2) * 30, h: 230 + (i % 3) * 20, src: EP(['prop_tree_a', 'prop_tree_b', 'prop_tree_c'][i % 3]), col: { r: 22 }, deco: 1 }))
      .concat([[320, 520], [760, 540], [1220, 500], [1880, 520], [2380, 540]].map(([x, y]) => ({ x, y, h: 56, src: EP('prop_flowers'), deco: 1 })))
      .concat([[640, 690], [1560, 690], [2260, 690]].map(([x, y]) => ({ x, y: y - 50, h: 190, src: V('prop_lamp'), col: { r: 12 }, glow: 230, glowY: 0.86, deco: 1 })))
      .concat([[860, 1180], [1360, 1320], [1820, 1200], [640, 1400], [1600, 1440]].map(([x, y]) => ({ x, y, h: 70, src: V('sea_mud'), deco: 1, noShadow: 1 })))
      .concat([[2240, 1440], [2700, 1180], [480, 1460]].map(([x, y]) => ({ x, y, h: 100, src: V('sea_rock'), col: { r: 30 }, deco: 1 })))
      .concat([[1240, 860], [2560, 860]].map(([x, y]) => ({ x, y, h: 84, src: V('prop_bench'), col: { box: [80, 26] }, deco: 1 })));
    return a;
  }
  function flatEnts(deco) {
    const out = [], s = sea(), busy = !!C.errand(), g = s.day.got;
    const A = (id, k, h, o) => { const e = C.art(id, FP[k][0], FP[k][1], h, o); return e; };
    out.push(A('prop_signpost', 'sign', 124, { id: 'sf_sign', name: '← 바다 마을', nameSize: 16, col: { r: 14 }, label: '⚓ 바다 마을로 가기', act: () => C.travel('harbor', [2860, 1190]) }));
    out.push(A('sea_tideboard', 'tide', 170, { id: 'sf_tide', name: '물때표', nameSize: 16, emoji: '🌊', col: { box: [80, 24] }, label: '🌊 물때표 보기', act: () => { C.sfx('pop'); tideSheet(); } }));
    out.push(A(PEOPLE.guide.art, 'guide', 172, { id: 'sf_guide', name: PEOPLE.guide.name, emoji: PEOPLE.guide.emoji, col: { r: 20 }, badge: busy || g.mud ? null : '🦀', label: '🦀 갯벌 체험 하기', act: () => { C.sfx('good'); if (isBusy()) return; mudSheet(); } }));
    out.push(A('sea_web', 'web', 180, { id: 'sf_web', name: '바다 먹이 사슬', nameSize: 16, emoji: '🐟', col: { box: [90, 26] }, badge: busy || g.web ? null : '🐟', label: '🐟 먹이 사슬 알아보기', act: () => { C.sfx('good'); if (isBusy()) return; C.startErrand(webDef(), 'job'); } }));
    out.push(A('sea_cleanbox', 'box', 120, { id: 'sf_box', name: '청소 상자', nameSize: 16, emoji: '🧤', col: { r: 26 }, badge: busy || g.clean ? null : '🧤', label: '🧤 바닷가 청소하기', act: () => { C.sfx('good'); if (isBusy()) return; cleanSheet(); } }));
    out.push(A('sea_bins', 'bins', 160, { id: 'sf_bins', name: '분리수거함', nameSize: 16, emoji: '♻️', col: { box: [150, 30] }, label: '♻️ 분리수거함 보기', act: () => { C.sfx('pop'); C.tell('분리수거함이에요. 플라스틱 · 캔 · 유리 · 일반 쓰레기로 나누어 넣어요.'); } }));
    out.push(A('sea_flagpole', 'flag', 190, { id: 'sf_flag', name: '안전 깃발', nameSize: 16, emoji: '🚩', col: { r: 12 }, label: '🚩 오늘의 깃발 보기', act: () => { C.sfx('pop'); flagTell(); } }));
    out.push(C.box(A('sea_tower', 'tower', 300, { id: 'sf_tower', name: '안전 요원 망루', nameSize: 16, emoji: '🛟', label: '🛟 망루 보기', act: () => { C.sfx('pop'); C.tell('안전 요원 언니가 높은 곳에서 바다를 지켜봐요. 위험하면 호루라기를 불어요.', PEOPLE.guard.name); } }), 0.5, 0.14));
    out.push(A(PEOPLE.guard.art, 'guard', 174, { id: 'sf_guard', name: PEOPLE.guard.name, emoji: PEOPLE.guard.emoji, col: { r: 20 }, badge: busy || g.safe ? null : '🛟', label: '🛟 물놀이 안전 배우기', act: () => { C.sfx('good'); if (isBusy()) return; C.startErrand(safeDef(), 'job'); } }));
    out.push(A('sea_dock', 'dock', 170, { id: 'sf_dock', name: '고깃배 나루', nameSize: 16, emoji: '⚓', noShadow: 1, reach: 170, label: '🎣 고깃배 타러 가기', act: () => { C.sfx('good'); if (isBusy()) return; fishSheet(); } }));
    out.push(Object.assign(C.art('sea_boat', FP.dock[0] + 20, FP.dock[1] + 170, 210, { id: 'sf_boat', name: '고깃배', nameSize: 16, emoji: '🚤', noShadow: 1, reach: 260, label: '🎣 고깃배 보기', act: () => { C.sfx('pop'); if (isBusy()) return; fishSheet(); } }), { upd: (e, dt) => { e.t0 = (e.t0 || 0) + dt; e.y = FP.dock[1] + 170 + Math.sin(e.t0 * 1.5) * 4; } }));
    out.push(A(PEOPLE.fisher.art, 'fisher', 176, { id: 'sf_fisher', name: PEOPLE.fisher.name, emoji: PEOPLE.fisher.emoji, col: { r: 20 }, badge: busy || s.day.boat ? null : '🎣', label: '🎣 고깃배 타기', act: () => { C.sfx('good'); if (isBusy()) return; fishSheet(); } }));
    return out.concat(deco || []);
  }

  // ── 물때(밀물 · 썰물) ───────────────────────────────────────
  // 기기의 시계로 하루 두 번 들고 나는 물(약 12시간 25분마다). 놀이는 언제든 할 수 있다 — 체험을 시작하면 선생님이 물이 빠진 때를 골라 데려간다
  const TIDE_MIN = 745;
  function tideNow() {
    const d = new Date(), m = d.getHours() * 60 + d.getMinutes(), base = C.hash(`tide|${C.today()}`) % TIDE_MIN; // 오늘 첫 간조(분)
    let low = base; while (low + TIDE_MIN <= m) low += TIDE_MIN;
    const ph = ((m - low) % TIDE_MIN + TIDE_MIN) % TIDE_MIN / TIDE_MIN; // 0 간조 → 0.5 만조 → 1 간조
    const hm = (x) => { x = ((x % 1440) + 1440) % 1440; const h = Math.floor(x / 60), mm = x % 60; return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${mm ? ` ${mm}분` : ''}`; };
    const nextLow = low + TIDE_MIN > m ? (m < low ? low : low + TIDE_MIN) : low + TIDE_MIN;
    return { ph, out: ph < 0.25 || ph > 0.75, rising: ph < 0.5, low: hm(low), nextLow: hm(nextLow), high: hm(low + Math.round(TIDE_MIN / 2)), lowMin: low };
  }
  function tideSheet() {
    const t = tideNow(), pct = Math.round((t.rising ? t.ph * 2 : (1 - t.ph) * 2) * 100);
    C.overlay(`<h2>🌊 오늘의 물때</h2><div class="sea-tide"><div class="sea-tide-bar"><i style="height:${Math.max(6, pct)}%"></i></div><dl class="vp-facts"><div><dt>물이 가장 많이 빠지는 때(간조)</dt><dd>${t.low}</dd></div><div><dt>물이 가장 많이 차는 때(만조)</dt><dd>${t.high}</dd></div><div><dt>지금</dt><dd>${t.out ? '물이 빠져서 갯벌이 드러나 있어요' : '물이 들어와 갯벌이 잠겨 있어요'} · ${t.rising ? '물이 들어오는 중(밀물)' : '물이 빠지는 중(썰물)'}</dd></div></dl></div>
      <p class="vl-sub">바닷물은 하루에 두 번 들어오고(밀물) 두 번 빠져요(썰물). ${tier() ? '달이 바닷물을 끌어당기기 때문이에요. 약 12시간 25분마다 되풀이돼요.' : '갯벌에는 물이 빠졌을 때만 들어가요.'}</p><button class="big-btn go" data-x>알겠어요!</button>`);
    C.say(`바닷물은 하루에 두 번 들어오고, 두 번 빠져요. ${t.out ? '지금은 물이 빠져서 갯벌이 드러나 있어요.' : '지금은 물이 들어와 있어요.'}`);
  }

  // ── 갯벌 체험 ──────────────────────────────────────────────
  function mudSheet() {
    const s = sea(), P = PEOPLE.guide, t = tideNow();
    talk(P, [t.out ? '마침 물이 빠졌어요! 갯벌에 사는 친구들을 만나러 가요.' : '지금은 물이 들어와 있어요. 물이 빠지는 때를 기다렸다가 함께 들어가요.', '갯벌은 바다 생물들의 집이에요. 살살 파고, 본 다음에는 제자리에 돌려줘요.'], () => C.startErrand(mudDef(s.n.mud || 0), 'job'), '갯벌에 들어갈래요');
  }
  const pickMud = (k, n) => MUD[((C ? C.hash(`${C.today()}|mud|${k}`) : 0) + n) % MUD.length];
  function mudDef(n) {
    const P = PEOPLE.guide, w = { whoName: P.name }, cr = [pickMud(1, n), MUD[(n + 2) % 4 === 0 ? 3 : 2], MUD[4 + (n % 4)]];
    const dig = (x, y, name) => spot('flat', x, y, 'sea_mud', 80, name, '🕳️'), T = { art: '', emoji: '⛏️', dig: 1 };
    return { id: 'sea_mud', g: 'nature', name: '갯벌 체험', icon: '🦀', npc: null, intro: '갯벌 체험을 시작해요! 물때표를 보고, 준비를 하고, 세 군데를 살살 파 봐요.', done: '',
      stages: [
        { k: 'go', at: 'sf_tide', label: '🌊 물때표 보기', say: '물이 가장 많이 빠지는 때에 맞춰 들어가요. 물이 들어오기 전에 나와야 해요.' },
        { k: 'ask', step: U(CH('갯벌에는 언제 들어갈 수 있을까요?', [['🏖️', '물이 빠져서 갯벌이 드러났을 때'], ['🌊', '물이 가득 찼을 때'], ['🌙', '깜깜한 밤에 혼자']], '갯벌은 물이 빠진 썰물 때만 드러나요. 어른과 함께 들어가요.'),
          CH('바닷물이 하루에 두 번씩 들어왔다 빠지는 까닭은 무엇일까요?', [['🌙', '달이 바닷물을 끌어당기기 때문에'], ['💨', '바람이 불기 때문에'], ['🐋', '고래가 물을 마셔서']], '달이 지구의 바닷물을 끌어당겨서 바닷물이 부풀었다 줄었다 해요. 이것을 밀물과 썰물이라고 해요.'),
          (() => { const lo = 9 * 60 + 10; return CH('오늘 오전 9시 10분에 물이 가장 많이 빠졌어요. 물은 약 12시간 25분마다 다시 가장 많이 빠져요. 다음에 가장 많이 빠지는 때는 언제일까요?', [['🕘', '오후 9시 35분'], ['🕘', '오후 9시 10분'], ['🕙', '오후 10시 25분']], `9시 10분에 12시간을 더하면 오후 9시 10분, 25분을 더 더하면 오후 9시 35분이에요.${lo ? '' : ''}`); })()) },
        Object.assign({ k: 'go', at: 'sf_guide', label: '🥾 갯벌 들어갈 준비', say: '준비 끝! 선생님 곁에서 살금살금 들어가요.', mini: M_MUDPREP, run: (fin) => window.VWork.runMini(M_MUDPREP, fin) }, w),
        Object.assign({ k: 'go', at: dig(900, 1190, '첫째 구멍'), label: `⛏️ 첫째 구멍 살살 파기`, say: `${cr[0].name}${bat(cr[0].name) ? '이' : '가'} 나왔어요! ${cr[0].tip}`, tool: T, run: null }, { onDone: cr[0].id }),
        { k: 'ask', step: U(CH(`${cr[0].name}처럼 아주 작은 것을 찾으면 어떻게 할까요?`, [['🤲', '아직 어리니까 갯벌에 돌려줘요'], ['🧺', '바구니에 다 담아요'], ['🗑️', '아무 데나 던져요']], '작은 것은 자라서 또 새끼를 낳을 수 있게 돌려줘요. 필요한 만큼만 가져가요.'),
          CH('바지락 같은 조개는 갯벌에서 무슨 일을 할까요?', [['💧', '바닷물을 빨아들여 걸러서 물을 깨끗하게 해요'], ['🔥', '갯벌을 따뜻하게 데워요'], ['🎵', '노래를 불러 물고기를 불러요']], '조개는 물속의 작은 먹이를 걸러 먹어요. 그래서 바닷물이 깨끗해져요.'),
          CH('갯벌을 "바다의 콩팥"이라고도 부르는 까닭은 무엇일까요?', [['🧽', '육지에서 흘러온 더러운 것을 조개와 갯벌 흙이 걸러 바다를 깨끗하게 하기 때문에'], ['🫘', '갯벌이 콩팥 모양이라서'], ['🐟', '물고기가 많아서만']], '우리 몸의 콩팥이 피를 깨끗하게 하듯, 갯벌은 바닷물을 깨끗하게 걸러 줘요.')) },
        Object.assign({ k: 'go', at: dig(1360, 1310, '둘째 구멍'), label: '🧂 열쇠 구멍에 소금 뿌려 보기', say: '구멍에 소금을 조금 뿌렸더니 맛조개가 쏙 올라왔어요! 바닷물이 들어온 줄 알았나 봐요.', tool: { art: '', emoji: '🧂', dig: 0 } }, { onDone: 'c_mat' }),
        { k: 'ask', step: U(CH('맛조개 구멍에 소금을 뿌리면 왜 맛조개가 올라올까요?', [['🌊', '짠 바닷물이 들어온 줄 알고 올라와요'], ['🍬', '소금이 달아서요'], ['😴', '잠에서 깨려고요']], '맛조개는 물이 들어오면 위로 올라와요. 소금으로 바닷물인 척한 거예요. 본 다음에는 돌려줘요.'),
          RD('갯벌에는 하루에 두 번 바닷물이 들어와요. 그때 조개는 위로 올라와 물속 먹이를 먹고, 물이 빠지면 깊이 숨어요.', '맛조개가 물이 빠지면 깊이 숨는 까닭은 무엇일까요?', [['☀️', '햇볕과 마른 바람, 새를 피하려고'], ['🎉', '놀이를 하려고'], ['❄️', '추워서만']], '물이 빠지면 몸이 마르고 새에게 잡아먹힐 수 있어서 깊이 숨어요.')) },
        Object.assign({ k: 'go', at: dig(1820, 1200, '게 구멍'), label: `👀 ${cr[1].name} 조용히 지켜보기`, say: `${cr[1].name}${bat(cr[1].name) ? '이' : '가'} 구멍에서 나왔어요. ${cr[1].tip} 저 멀리 ${cr[2].name}도 보여요!`, tool: { art: '', emoji: '🔍', dig: 0 } }, { onDone: `${cr[1].id},${cr[2].id}` }),
        { k: 'ask', step: U(CH('게를 다 보고 나면 어떻게 할까요?', [['🏠', '살던 구멍 가까이에 살며시 놓아줘요'], ['🫙', '병에 넣어 집에 가져가요'], ['🦶', '발로 꾹 눌러요']], '갯벌은 게의 집이에요. 본 다음에는 집으로 돌려보내요.'),
          CH('봄과 가을에 철새들이 갯벌에 많이 오는 까닭은 무엇일까요?', [['🍽️', '갯벌에 먹이(게 · 조개 · 갯지렁이)가 많아서 쉬면서 배를 채우려고'], ['🏖️', '모래성을 쌓으려고'], ['🌡️', '갯벌이 가장 추워서']], '갯벌은 먼 길을 나는 철새들의 식당이자 쉼터예요.'),
          CH('갯벌의 흙과 풀은 공기 속 이산화탄소를 붙잡아 둬요. 이것이 왜 중요할까요?', [['🌍', '지구가 더워지는 것을 늦추는 데 도움이 돼요'], ['💰', '갯벌 값이 올라가서'], ['🐚', '조개 껍데기가 단단해져서']], '이산화탄소가 많으면 지구가 더워져요. 바다와 갯벌이 붙잡아 두는 탄소를 "블루카본"이라고 해요.')) },
        Object.assign({ k: 'go', at: spot('flat', 1100, 930, 'prop_signpost', 110, '갯벌 나가는 곳', '🏖️'), label: '🏖️ 물이 들어온다! 바로 나가기', say: '물이 들어오기 시작해서 바로 나왔어요. 갯벌에서는 물이 들어오면 욕심내지 않고 곧장 나와요.' }, w),
      ],
      finish: () => {
        const s = sea(), clam = s.day.clam < CLAM_DAY ? Math.min(CLAM_DAY - s.day.clam, 2 + (C.hash(`${C.today()}|clam`) % 3)) : 0;
        cr.forEach((c) => seen(c.id)); seen('c_mat'); count('mud');
        if (clam) { s.catch.c_bajirak = (s.catch.c_bajirak || 0) + clam; s.day.clam += clam; seen('c_bajirak'); }
        const got = stamp('mud');
        doneSheet('🦀 갯벌 체험', '🦀', `${cr.map((c) => c.name).join(' · ')}, 그리고 맛조개를 만났어요. 본 것은 모두 제자리에 돌려줬어요.`, got, clam ? `<p class="vl-sub">🐚 다 자란 바지락 ${clam}개만 바구니에 담았어요. 바다 마을 위판장에 팔 수 있어요.</p>` : '');
      } };
  }

  // ── 고깃배 ─────────────────────────────────────────────────
  function fishSheet() {
    const s = sea(), P = PEOPLE.fisher, pool = FISH.filter((f) => f.seasons.includes(C.season()));
    C.overlay(`<h2>🎣 고깃배</h2><div class="wk-card"><span class="vl-npc small">${C.pic(P.art, P.emoji)}</span><div><b>${P.name}</b><em>${s.day.boat ? '오늘 바구니는 벌써 채웠어요. 이번에는 잡았다 놓아주기 연습을 해요.' : `오늘 잡은 물고기는 ${KEEP}마리까지 바구니에 담아요.`}</em></div></div>
      <p>지금 바다에서 잘 잡히는 물고기</p><div class="sea-pool">${pool.map((f) => `<span>${C.pic(`item_${f.id}`, f.icon)}<b>${f.name}</b><small>${f.min ? `${f.min}cm부터 가져가요` : '크기 약속 없음'}</small></span>`).join('')}</div>
      <p class="vl-sub">작은 물고기 약속: 약속한 길이보다 작은 물고기는 바다로 돌려보내요.</p><button class="big-btn go" data-fgo>배 타러 갈래요</button>`, (e) => { if (!e.target.closest('[data-fgo]')) return; C.closeOverlay(); C.startErrand(boatDef(), 'job'); });
    C.later(300, () => C.say('어서 와요! 구명조끼를 입고 바다로 나가 봐요. 작은 물고기는 바다로 돌려보내는 것이 약속이에요.'));
  }
  function boatDef() {
    const P = PEOPLE.fisher, w = { whoName: P.name };
    return { id: 'sea_boat', g: 'nature', name: '고깃배 타기', icon: '🎣', npc: null, intro: '고깃배를 타고 바다로 나가요. 구명조끼를 입고, 배 위의 약속을 지켜요.', done: '',
      stages: [
        Object.assign({ k: 'go', at: 'sf_dock', label: '🦺 구명조끼 입기', say: '구명조끼를 꼭 맞게 입었어요. 이제 배에 올라요.', run: (fin) => window.VWork.runMini(M_VEST, fin) }, w),
        { k: 'ask', step: U(CH('배 위에서는 어떻게 할까요?', [['🙆', '난간에 기대지 않고 정해진 자리에 앉아요'], ['🏃', '배 위에서 뛰어다녀요'], ['🙃', '난간에 매달려 바다를 봐요']], '배는 흔들려요. 자리에 앉아 손잡이를 잡고 있어야 안전해요.'),
          CH('배를 타기 전에 어부 아저씨가 꼭 살피는 것은 무엇일까요?', [['🌦️', '날씨와 파도 예보'], ['🎨', '배의 색깔'], ['📺', '텔레비전 만화']], '바람이 세고 파도가 높으면 배를 띄우지 않아요. 바다에서는 날씨가 가장 중요해요.'),
          CH('구명조끼를 입으면 물에 빠져도 뜨는 까닭은 무엇일까요?', [['🫧', '조끼 속 가벼운 재료가 물보다 가벼워서 몸을 위로 밀어 올려요'], ['🧲', '자석이 하늘로 끌어당겨서'], ['🪽', '날개가 숨어 있어서']], '물보다 가벼운 것은 뜨려는 힘(부력)을 받아요. 구명조끼는 그 힘으로 몸을 띄워 줘요.')) },
        Object.assign({ k: 'go', at: 'sf_boat', label: '🚤 고깃배에 올라 바다로 나가기', say: '뿌우! 고깃배가 바다로 나가요.', run: (fin) => fishGame(fin) }, w),
        { k: 'ask', step: U(CH('물고기를 필요한 만큼만 잡는 까닭은 무엇일까요?', [['🐟', '다 잡아 버리면 내년에는 물고기가 없어져요'], ['🎣', '낚싯대가 무거워서'], ['😴', '졸려서']], '바다의 물고기도 새끼를 낳아야 늘어나요. 아껴 잡아야 오래오래 함께 먹을 수 있어요.'),
          O('물고기가 바다에서 우리 식탁까지 오는 차례예요.', [['🎣', '어부가 바다에서 잡아요'], ['⚖️', '위판장에서 경매로 값을 정해요'], ['🚚', '도매 시장으로 실어 가요'], ['🏪', '동네 가게에서 팔아요'], ['🍽️', '우리 식탁에 올라요']]),
          RD('어느 해 고등어를 너무 많이 잡았어요. 다음 해에는 고등어가 아주 적게 잡혀서 한 마리 값이 두 배로 올랐어요.', '고등어 값이 오른 까닭은 무엇일까요?', [['📉', '찾는 사람은 그대로인데 잡히는 고등어가 줄어서'], ['🎨', '고등어 색이 예뻐져서'], ['🧂', '소금 값이 올라서']], '물건이 적어지면 값이 올라요. 바다를 아껴 써야 어부도, 먹는 사람도 오래 좋아요.')) },
      ],
      finish: () => {
        const s = sea(), kept = s.lastKept || [];
        count('boat'); s.day.boat = (s.day.boat || 0) + 1;
        stamp('boat');
        const tag = kept.length ? `<p class="vl-sub">🪣 ${kept.map((k) => `${byId(k.id).name} ${k.len}cm`).join(' · ')}을(를) 바구니에 담았어요. 바다 마을 위판장에서 팔 수 있어요.</p>` : '<p class="vl-sub">모두 바다로 돌려보냈어요.</p>';
        doneSheet('🎣 고깃배', '🚤', `${C.sky0().part >= 2 ? '등대 불빛을 따라 ' : ''}나루로 돌아왔어요. 작은 물고기는 바다로 돌려보내는 약속을 지켰어요.`, 0, tag);
      } };
  }
  /** 낚시: 세 번 던진다. 둘째는 언제나 약속보다 작은 물고기(놓아주기를 배운다) */
  function fishGame(fin) {
    const s = sea(), keep = !s.day.boat, pool = FISH.filter((f) => f.seasons.includes(C.season())), small = pool.filter((f) => f.min), kept = [];
    const T0 = `${C.today()}|fish|${s.n.boat || 0}`;
    const pick = (i) => {
      const f = i === 1 && small.length ? small[C.hash(`${T0}|s`) % small.length] : pool[C.hash(`${T0}|${i}`) % pool.length];
      const r = C.hash(`${T0}|len${i}`);
      const len = i === 1 && f.min ? f.min - 2 - (r % 5) : i === 0 && f.min ? f.min + 1 + (r % Math.max(1, f.len[1] - f.min)) : f.len[0] + (r % (f.len[1] - f.len[0] + 1));
      return { f, len };
    };
    let i = 0, state = 'idle', tok = 0, H = null;
    const MISS = '물고기가 미끼만 먹고 갔어요. 괜찮아요, 다시 던져요.';
    // 공통 낚시 장면(fishing.js): 낚싯대를 잡고 뒤로 당겨 던지고 → 찌가 쏙 들어가면 ! → 톡톡 연타해 잡는다. 없으면(파일을 못 받음) 아래 단추식으로
    const idle = () => {
      if (!window.Fishing) { state = 'idle'; scene('', i ? '다시 낚싯줄을 던져 봐요.' : '낚싯줄을 바다에 휙 던져요.', '<button class="big-btn go" data-fcast>🎣 낚싯줄 던지기</button>'); return C.say(i ? '다시 낚싯줄을 던져 봐요.' : '낚싯줄을 바다에 휙 던져요. 찌가 쏙 들어가면 당겨요.'); }
      if (H) return H.idle();
      H = window.Fishing.start({ C, title: '🎣 바다 낚시', sub: () => `${i + 1}/3`, cls: 'sea', figure: C.pic('sea_boat', '🚤'), deco: '<i class="fg-wave"></i>',
        ctl: () => '', onCast: () => ({ wait: 1700 + (C.hash(`${T0}|w${i}`) % 1600) }), pick: () => Object.assign({ pull: 1 }, pick(i)),
        jump: (c) => C.pic(`item_${c.f.id}`, c.f.icon), gotHint: (c) => `${c.f.name}${bat(c.f.name) ? '을' : '를'} 잡았어요!`,
        say: { miss: MISS, slip: MISS }, onCaught: (c) => { state = 'card'; card(c); },
        onIdle: (q) => { if (!q) C.say(i ? ['다시 낚싯줄을 던져 봐요.', window.Fishing.SAY.grab] : ['낚싯줄을 바다에 휙 던져요. 찌가 쏙 들어가면 당겨요.', window.Fishing.SAY.grab]); } });
    };
    const scene = (cls, msg, btn) => C.overlay(`<h2>🎣 바다 낚시 <small>${i + 1}/3</small></h2><div class="sea-fishing ${cls}"><i class="sea-wave"></i><span class="sea-boat">${C.pic('sea_boat', '🚤')}</span><span class="sea-bob">🔴</span><b class="sea-bang">!</b></div><p>${msg}</p>${btn}`, onTap);
    const cast = () => {
      state = 'wait'; const my = ++tok; C.sfx('pop');
      scene('cast', '찌를 잘 보세요. 쏙 들어가면 당겨요!', '<button class="big-btn go" data-freel>당기기!</button>'); C.say('찌를 잘 보세요.');
      C.later(1700 + (C.hash(`${T0}|w${i}`) % 1600), () => { if (my !== tok || state !== 'wait') return; state = 'bite'; const el = document.querySelector('#town .sea-fishing'); if (el) el.classList.add('bite'); C.sfx('good'); C.say('지금이에요! 당겨요!');
        C.later(3200, () => { if (my !== tok || state !== 'bite') return; state = 'miss'; C.sfx('pop'); scene('', '물고기가 미끼만 먹고 갔어요. 괜찮아요, 다시 던져요.', '<button class="big-btn go" data-fcast>🎣 다시 던지기</button>'); C.say('물고기가 미끼만 먹고 갔어요. 괜찮아요, 다시 던져요.'); }); });
    };
    const reel = () => {
      if (state === 'wait') { C.sfx('pop'); return C.say('아직이에요. 찌가 쏙 들어갈 때까지 기다려요.'); }
      if (state !== 'bite') return;
      state = 'card'; tok++; C.sfx('coin'); card(pick(i));
    };
    const card = ({ f, len }) => {
      seen(f.id);
      const max = Math.max(f.len[1], len + 5), pct = Math.round((len / max) * 100), mpct = f.min ? Math.round((f.min / max) * 100) : 0, en = goalOn('en') ? `<em class="sea-en">${f.en}</em>` : '';
      const ruleTxt = f.min ? (tier() ? `몸길이 ${len}cm · 약속은 ${f.min}cm부터 가져가요` : '빨간 약속 줄보다 길면 가져가고, 짧으면 놓아줘요') : '이 물고기는 크기 약속이 없어요. 필요한 만큼만 가져가요';
      C.overlay(`<h2>🐟 ${f.name}${bat(f.name) ? '을' : '를'} 잡았어요!</h2><div class="sea-card"><span>${C.pic(`item_${f.id}`, f.icon)}</span><b>${f.name}</b>${en}<small>${f.tip}</small></div>
        <div class="sea-ruler" aria-label="자"><i style="width:${pct}%"></i>${mpct ? `<u style="left:${mpct}%"></u>` : ''}<span>${tier() || !f.min ? `${len}cm` : ''}</span></div><p class="vl-sub">${ruleTxt}</p>
        <div class="vl-row center"><button class="big-btn go" data-fkeep>🪣 바구니에 담기</button><button class="big-btn" data-frel>🌊 놓아주기</button></div>`, (e) => {
        const k = e.target.closest('[data-fkeep]'), r = e.target.closest('[data-frel]');
        if (!k && !r) return;
        const tooSmall = f.min && len < f.min;
        let msg;
        if (k && tooSmall) { s.small = (s.small || 0) + 1; stat('nature', 1); C.sfx('nope'); msg = `아직 어린 ${f.name}예요. 약속한 ${f.min}cm보다 작아요. 바다로 돌려보내면 자라서 알을 낳아요.`; s.rel = (s.rel || 0) + 1; }
        else if (k && !keep) { msg = '오늘 바구니는 벌써 채웠어요. 잘 자란 물고기지만 놓아주기 연습을 해요.'; s.rel = (s.rel || 0) + 1; stat('nature', 0); }
        else if (k && kept.length >= KEEP) { msg = `바구니에는 ${KEEP}마리까지만 담기로 했어요. 바다로 돌려보내요.`; s.rel = (s.rel || 0) + 1; stat('nature', 0); }
        else if (k) { kept.push({ id: f.id, len }); msg = `잘 자란 ${f.name}예요. 바구니에 담았어요.`; stat('nature', 0); }
        else { s.rel = (s.rel || 0) + 1; stat('nature', 0); msg = tooSmall ? '잘했어요! 어린 물고기를 바다로 돌려보냈어요. 무럭무럭 자라렴!' : '바다로 돌려보냈어요. 필요한 만큼만 가져가는 마음, 멋져요.'; }
        C.api.persist();
        C.overlay(`<h2>${k && !tooSmall && keep && kept.length && kept[kept.length - 1].id === f.id ? '🪣 바구니에 담았어요' : '🌊 바다로 돌려보냈어요'}</h2><span class="vl-built">${C.pic(`item_${f.id}`, f.icon)}</span><p>${msg}</p><button class="big-btn go" data-fnext>${i < 2 ? '다시 던지기 ▶' : '나루로 돌아가기 ▶'}</button>`, (e2) => {
          if (!e2.target.closest('[data-fnext]')) return; C.sfx('tap'); window.AutoNext.cancel('line'); next();
        });
        const here = document.querySelector('#town [data-fnext]');
        C.say(msg, { on: window.AutoNext.arm(() => { if (here && here.isConnected) next(); }, msg) });
      });
      C.later(300, () => { C.say(`${f.name}${bat(f.name) ? '이에요' : '예요'}! ${f.min ? (tier() ? `몸길이는 ${len}센티미터예요. 약속은 ${f.min}센티미터부터예요.` : '빨간 약속 줄과 견주어 봐요.') : '이 물고기는 크기 약속이 없어요.'}`); if (en) C.later(2600, () => C.sayEn && C.sayEn(f.en)); });
    };
    let done = false;
    const next = () => { if (done) return; i++; if (i >= 3) { done = true; s.lastKept = kept; if (keep) kept.forEach((k) => { s.catch[k.id] = (s.catch[k.id] || 0) + 1; }); C.api.persist(); C.closeOverlay(); return fin(); } idle(); };
    function onTap(e) { if (e.target.closest('[data-fcast]')) return cast(); if (e.target.closest('[data-freel]')) return reel(); }
    s.lastKept = []; idle();
  }

  // ── 바닷가 청소 ────────────────────────────────────────────
  function cleanSheet() {
    talk(PEOPLE.guard, ['바닷가에 파도가 쓰레기를 밀어 올렸어요. 바다 친구들이 먹이인 줄 알고 먹으면 큰일이에요.', '장갑을 끼고 집게로 주워서, 분리수거함에 나누어 넣어 줄래요?'], () => C.startErrand(cleanDef(sea().n.clean || 0), 'job'), '청소할래요');
  }
  function cleanDef(n) {
    const P = PEOPLE.guard, w = { whoName: P.name }, pts = [[720, 960], [1260, 900], [1880, 960], [2560, 1000]], tr = (k) => TRASH[(n + k) % TRASH.length];
    return { id: 'sea_clean', g: 'nature', name: '바닷가 청소', icon: '🧤', npc: null, intro: '바닷가 청소를 시작해요. 장갑과 집게를 챙기고, 쓰레기 네 군데를 주워요.', done: '',
      stages: [
        Object.assign({ k: 'go', at: 'sf_box', label: '🧤 장갑과 집게 챙기기', say: '준비 끝! 쓰레기가 있는 곳을 찾아가요.', run: (fin) => window.VWork.runMini(M_GLOVE, fin) }, w),
        ...pts.map((p, k) => ({ k: 'go', at: spot('flat', p[0], p[1], 'sea_trash', 70, `${tr(k).name}`, tr(k).icon), label: `🧤 ${tr(k).name} 줍기`, say: `${tr(k).name}${bat(tr(k).name) ? '을' : '를'} 집게로 집어 자루에 넣었어요.`, tool: { art: '', emoji: '🗜️', dig: 0 } })),
        { k: 'ask', step: U(CH('바다에 버린 비닐을 거북이가 먹으면 어떻게 될까요?', [['🐢', '먹이인 줄 알고 먹었다가 배가 아프고 위험해져요'], ['😋', '맛있게 먹고 튼튼해져요'], ['✨', '아무 일도 없어요']], '바다 동물은 비닐을 해파리 같은 먹이로 알고 먹기도 해요. 그래서 바다에 쓰레기를 버리면 안 돼요.'),
          O('바닷가에서 오래 썩지 않는 차례예요. 빨리 썩는 것부터 눌러요.', [['🍌', '바나나 껍질(몇 주)'], ['📰', '신문지(몇 달)'], ['🥫', '음료 캔(백 년쯤)'], ['🧴', '페트병(몇 백 년)']]),
          RD('플라스틱은 썩지 않고 햇볕과 파도에 부서져 아주 작은 조각(미세 플라스틱)이 돼요. 작은 새우가 먹고, 그 새우를 물고기가 먹어요.', '미세 플라스틱은 결국 어디까지 갈 수 있을까요?', [['🍽️', '물고기를 먹는 사람의 식탁까지'], ['🌌', '우주까지'], ['🚫', '아무 데도 가지 않고 사라져요']], '먹이 사슬을 따라 작은 생물에서 큰 생물, 사람에게까지 갈 수 있어요. 그래서 처음부터 덜 쓰고 바르게 버려야 해요.')) },
        Object.assign({ k: 'go', at: 'sf_bins', label: '♻️ 분리수거함에 나누어 넣기', say: '모두 알맞은 통에 넣었어요!', run: (fin) => sortGame(pts.map((p, k) => tr(k)), fin) }, w),
      ],
      finish: () => { count('clean'); const got = stamp('clean'); doneSheet('🧤 바닷가 청소', '♻️', '바닷가가 깨끗해졌어요! 주운 쓰레기는 알맞은 통에 나누어 넣었어요. 덜 쓰고, 바르게 버리는 것이 바다를 지키는 길이에요.', got); } };
  }
  function sortGame(items, fin) {
    let i = 0, miss = 0;
    const s = sea();
    const draw = () => {
      const it = items[i];
      C.overlay(`<h2>♻️ 나누어 넣기 <small>${i + 1}/${items.length}</small></h2><div class="sea-item"><i>${it.icon}</i><b>${it.name}</b></div><p>어느 통에 넣을까요?</p><div class="sea-bins">${Object.keys(BINS).map((k) => `<button class="sea-bin b-${k}" data-bin="${k}"><i>${BINS[k][0]}</i><b>${BINS[k][1]}</b></button>`).join('')}</div><p class="vl-whyp" hidden></p>`, (e) => {
        const b = e.target.closest('[data-bin]');
        if (!b) return;
        if (b.dataset.bin === it.bin) { C.sfx('letter'); b.classList.add('ok'); C.say('맞아요!'); i++; return C.later(700, () => (i >= items.length ? (s.sorted[miss ? 1 : 0]++, stat('habit', miss), C.api.persist(), C.closeOverlay(), fin()) : draw())); }
        miss++; C.sfx('nope'); b.classList.add('no'); C.FX().shake(b);
        const why = it.bin === 'trash' ? `${it.name}${bat(it.name) ? '은' : '는'} 다시 쓰기 어려워서 일반 쓰레기예요.` : `${it.name}${bat(it.name) ? '은' : '는'} ${BINS[it.bin][1]} 통에 넣어요. 깨끗이 헹궈서 넣으면 다시 쓸 수 있어요.`;
        const w = document.querySelector('#town .vl-whyp'); if (w) { w.hidden = false; w.textContent = why; } C.say(why);
      });
      C.later(300, () => C.say(`${it.name}${bat(it.name) ? '은' : '는'} 어느 통에 넣을까요?`));
    };
    draw();
  }

  // ── 물놀이 안전 ────────────────────────────────────────────
  function flagTell() {
    const k = C.rain() ? 2 : C.hash(`flag|${C.today()}`) % 3 === 2 ? 1 : 0;
    const F = [['🟢', '초록 깃발이에요. 안전 요원이 지켜보는 곳에서 물놀이를 할 수 있어요.'], ['🟡', '노란 깃발이에요. 파도가 조금 높아요. 물에 깊이 들어가지 않고 조심해요.'], ['🔴', '빨간 깃발이에요. 파도가 높아서 오늘은 물에 들어가지 않아요.']][k];
    C.tell(`${F[0]} ${F[1]}`, PEOPLE.guard.name);
  }
  function safeDef() {
    const P = PEOPLE.guard, w = { whoName: P.name };
    return { id: 'sea_safe', g: 'habit', name: '물놀이 안전', icon: '🛟', npc: null, intro: '물놀이 안전을 배워요. 깃발 색, 준비운동, 그리고 바다에서 꼭 알아야 할 약속!', done: '',
      stages: [
        Object.assign({ k: 'go', at: 'sf_flag', label: '🚩 안전 깃발 살피기', say: '바닷가에 오면 먼저 깃발 색을 봐요.' }, w),
        { k: 'ask', step: U(CH('빨간 깃발이 올라가 있으면 어떻게 할까요?', [['🔴', '오늘은 물에 들어가지 않아요'], ['🏊', '조금만 들어가요'], ['🙈', '못 본 척해요']], '빨간 깃발은 파도가 높고 위험하다는 뜻이에요. 그날은 물에 들어가지 않아요.'),
          CH('물놀이는 어디에서 하는 것이 가장 안전할까요?', [['🛟', '안전 요원이 지켜보는, 깃발 사이의 물놀이 구역'], ['🪨', '사람이 없는 바위 뒤'], ['⚓', '배가 다니는 나루 옆']], '안전 요원이 지켜보는 곳이어야 위험할 때 바로 도와줄 수 있어요.')) },
        Object.assign({ k: 'go', at: 'sf_guard', label: '🤸 준비운동 하기', say: '몸이 따뜻해졌어요. 물은 손발부터 조금씩 적셔요.', run: (fin) => window.VWork.runMini(M_WARM, fin) }, w),
        { k: 'ask', step: U(CH('물놀이를 할 때 꼭 입어야 하는 것은 무엇일까요?', [['🦺', '몸에 꼭 맞는 구명조끼'], ['🧥', '두꺼운 겨울 외투'], ['👟', '운동화만']], '구명조끼를 입으면 물에 빠져도 몸이 떠요. 꼭 맞게 입어야 벗겨지지 않아요.'),
          CH('갑자기 바다 쪽으로 빠르게 끌려 나가는 물살(이안류)에 휩쓸리면 어떻게 할까요?', [['↔️', '힘을 빼고 해안과 나란히 옆으로 헤엄쳐 빠져나와요'], ['⬆️', '해안 쪽으로 똑바로 힘껏 헤엄쳐요'], ['🫣', '눈을 감고 가만히 있어요']], '이안류는 폭이 좁아요. 물살을 거슬러 싸우면 지쳐요. 옆으로 빠져나온 뒤 손을 흔들어 도움을 청해요.'),
          RD('이안류는 해안으로 밀려온 바닷물이 좁은 길로 한꺼번에 먼바다로 빠져나가는 물살이에요. 빠르기가 1초에 2미터가 넘기도 해요.', '친구가 이안류에 휩쓸렸어요. 내가 할 일로 가장 알맞은 것은?', [['📣', '직접 들어가지 않고 안전 요원을 크게 부르고 119에 알려요'], ['🏊', '바로 뛰어들어 친구를 구해요'], ['🏃', '모른 척 집에 가요']], '구하러 들어간 사람까지 위험해질 수 있어요. 어른과 안전 요원에게 알리고, 던질 수 있는 튜브가 있으면 던져 줘요.')) },
        { k: 'ask', step: U(CH('친구가 물에 빠졌어요. 어떻게 할까요?', [['📣', '"도와주세요!" 크게 외치고 어른을 불러요'], ['🏊', '혼자 뛰어들어요'], ['🙈', '못 본 척해요']], '어린이가 직접 들어가면 함께 위험해져요. 큰 소리로 어른을 부르는 것이 먼저예요.'), null, null) },
      ],
      finish: () => { count('safe'); const got = stamp('safe'); doneSheet('🛟 물놀이 안전', '🛟', '물놀이 안전을 배웠어요! 깃발 보기 · 준비운동 · 구명조끼 · 혼자 들어가지 않기. 위험하면 크게 어른을 불러요.', got); } };
  }

  // ── 바다 먹이 사슬 ─────────────────────────────────────────
  function webDef() {
    return { id: 'sea_web', g: 'nature', name: '바다 먹이 사슬', icon: '🐟', npc: null, intro: '알림판에서 바다 친구들이 누가 누구를 먹는지 알아봐요.', done: '',
      stages: [
        { k: 'go', at: 'sf_web', label: '🐟 먹이 사슬 알림판 보기', say: '작은 것을 조금 더 큰 것이 먹고, 그것을 또 더 큰 것이 먹어요. 이것을 먹이 사슬이라고 해요.' },
        { k: 'ask', step: U(O('작은 것부터 차례대로 눌러요. 누가 누구를 먹을까요?', [['🦐', '작은 새우'], ['🐟', '멸치'], ['🐠', '고등어']]),
          O('바다 먹이 사슬을 차례대로 눌러요.', [['🟢', '식물 플랑크톤'], ['🦐', '작은 새우'], ['🐟', '멸치'], ['🐠', '고등어'], ['🐦', '갈매기']]),
          O('바다 먹이 사슬을 차례대로 눌러요.', [['☀️', '햇빛'], ['🟢', '식물 플랑크톤'], ['🦐', '동물 플랑크톤'], ['🐟', '멸치'], ['🐠', '고등어'], ['🦈', '상어']])) },
        { k: 'ask', step: U(CH('바다의 작은 새우가 모두 사라지면 어떻게 될까요?', [['😢', '새우를 먹던 물고기들도 먹이가 없어 힘들어져요'], ['😄', '아무 일도 없어요'], ['🦐', '새우가 더 많아져요']], '먹이 사슬은 서로 이어져 있어요. 하나가 사라지면 다른 친구들도 힘들어져요.'),
          CH('먹이 사슬의 맨 처음에서 햇빛으로 스스로 양분을 만드는 것은 무엇일까요?', [['🟢', '식물 플랑크톤'], ['🐟', '멸치'], ['🐦', '갈매기']], '식물 플랑크톤은 햇빛으로 양분을 만들어요. 바다 생물 모두가 기대는 출발점이에요.'),
          RD('어느 바다에서 고등어를 너무 많이 잡았어요. 그러자 고등어가 먹던 멸치가 크게 늘었고, 멸치가 먹던 작은 플랑크톤은 크게 줄었어요.', '이 이야기에서 알 수 있는 것은 무엇일까요?', [['🔗', '한 생물이 줄면 사슬로 이어진 다른 생물의 수도 바뀌어요'], ['🐟', '고등어는 멸치와 상관이 없어요'], ['🌊', '바다는 늘 똑같아요']], '먹이 사슬은 그물처럼 얽혀 있어요. 그래서 바다를 지키려면 한 가지가 아니라 모두를 함께 봐야 해요.')) },
      ],
      finish: () => { count('web'); const got = stamp('web'); doneSheet('🐟 바다 먹이 사슬', '🐟', '바다 친구들은 먹이 사슬로 이어져 있어요. 하나를 아끼는 것이 모두를 아끼는 거예요.', got); } };
  }

  // ── 어시장 위판장(바다 마을): 잡은 것을 판다 ─────────────────
  const priceOf = (id) => (id === 'c_bajirak' ? 2 : (FISH.find((f) => f.id === id) || {}).price || 3);
  function sellSheet() {
    const s = sea(), have = Object.keys(s.catch).filter((k) => s.catch[k] > 0);
    if (!have.length) { C.sfx('pop'); return C.tell('위판장이에요. 고깃배에서 잡은 물고기와 갯벌의 바지락을 여기에서 팔아요. 경매로 값을 정해요.', PEOPLE.fisher.name); }
    const rev = have.reduce((a, k) => a + priceOf(k) * s.catch[k], 0), expr = have.map((k) => `${priceOf(k)} × ${s.catch[k]}`).join(' + ');
    C.overlay(`<h2>⚖️ 위판장</h2><div class="tr-rows">${have.map((k) => { const x = byId(k); return `<div class="tr-row"><i>${C.pic(`item_${k}`, x.icon)}</i><b>${x.name} ${s.catch[k]}${k === 'c_bajirak' ? '개' : '마리'}</b><em>한 ${k === 'c_bajirak' ? '개' : '마리'} ⭐ ${priceOf(k)}</em><span class="tr-cnt"><b>⭐ ${priceOf(k) * s.catch[k]}</b></span></div>`; }).join('')}</div><p class="tr-sum">${expr} = <b>⭐ ${rev}</b></p><p class="vl-sub">아침마다 위판장에서 경매로 값을 정해요. 싱싱할수록, 찾는 사람이 많을수록 값이 올라요.</p><button class="big-btn go" data-ssell>모두 팔기</button>`, (e) => {
      if (!e.target.closest('[data-ssell]')) return;
      const done = () => {
        C.addCoins(rev); s.catch = {}; s.sold = (s.sold || 0) + 1; s.earned = (s.earned || 0) + rev; C.api.persist(); C.hud(); C.refresh(); C.sfx('coin'); C.api.confetti(20);
        stamp('sell');
        C.overlay(`<h2>⚖️ 다 팔았어요</h2><span class="vl-built">⭐</span><p>${expr} = 별 ${rev}개를 받았어요.</p><p class="vl-sub">어부가 잡은 물고기는 위판장 → 도매 시장 → 동네 가게를 거쳐 우리 식탁에 와요.</p><button class="big-btn go" data-x>좋아요!</button>`);
        C.say(`별 ${rev}개를 받았어요. 물고기는 위판장, 도매 시장, 동네 가게를 거쳐 우리 식탁에 와요.`);
      };
      if (!tier() || have.length < 2) return done();
      C.closeOverlay();
      const opts = [rev, rev + 2, rev - 1 > 0 ? rev - 1 : rev + 4].map((x) => ['⭐', `${x}개`]);
      C.quiz({ title: '⚖️ 모두 얼마일까요?', items: `<p class="tr-sum">${have.map((k) => `${byId(k).name} ⭐ ${priceOf(k)} × ${s.catch[k]}`).join(' · ')}</p>`, ask: '모두 팔면 별을 몇 개 받을까요?', opts, ok: 0, num: 1, why: `${expr} = ${rev}이에요. 값에 개수를 곱해서 더해요.`, good: '', who: PEOPLE.fisher.name, whoPic: C.pic(PEOPLE.fisher.art, PEOPLE.fisher.emoji) }).then((r) => { if (r.skip) return; stat('math', r.miss); done(); });
    });
    C.later(300, () => C.say(`잡아 온 것을 모두 팔면 별 ${rev}개예요.`));
  }
  function bookSheet() {
    const s = sea(), dexN = ALL.filter((x) => s.dex[x.id]).length;
    C.overlay(`<h2>🌊 바다 수첩</h2><div class="tr-safe">${STAMPS.map((x) => `<div class="${s.st[x[0]] ? 'ok' : ''}"><i>${x[1]}</i><b>${x[2]}</b><em>${s.st[x[0]] ? '✅' : '아직'}</em></div>`).join('')}</div><p class="vl-sub">바다 도감 ${dexN}/${ALL.length} · 박물관에서 볼 수 있어요.</p><p class="${s.badge ? 'vl-prize' : 'vl-sub'}">${s.badge ? '🏅 바다 지킴이 배지를 받았어요!' : `여섯 가지를 모두 해 보면 바다 지킴이 배지와 ⭐ ${BADGE_STARS}개를 받아요.`}</p><button class="big-btn go" data-x>알겠어요!</button>`);
    C.say(s.badge ? '바다 지킴이 배지를 받았어요!' : '여섯 가지를 모두 해 보면 바다 지킴이 배지를 받아요.');
  }

  // ── village.js 와 잇기 ─────────────────────────────────────
  const areas = { flat }, START = { flat: FSTART }, NAMES = { flat: '갯벌 바닷가' }, ICONS = { flat: '🦀' };
  const areaEnts = (a, deco) => flatEnts(deco);
  function patchArea(id, a) {
    if (id !== 'harbor') return a;
    a.rev += 's'; a.exits = (a.exits || []).concat([{ x: 2922, y: 1090, w: 78, h: 220, to: 'flat', at: [160, 690] }]);
    a.deco = a.deco.filter((d) => !(d.x > 2800 && d.y > 1000 && d.y < 1330));
    return a;
  }
  function patchEnts(a, out) {
    if (a !== 'harbor') return out;
    out.push(C.art('prop_signpost', 2880, 1200, 124, { id: 'sf_toflat', name: '갯벌 바닷가 →', nameSize: 16, emoji: '🦀', col: { r: 14 }, label: '🦀 갯벌 바닷가 가기', act: () => C.travel('flat', [160, 690]) }));
    out.push(C.art('tr_crate', 2330, 1430, 110, { id: 'sf_auction', name: '위판장', nameSize: 16, emoji: '⚖️', col: { r: 26 }, badge: catchN() && !C.errand() ? '⚖️' : null, label: '⚖️ 잡은 것 팔기', act: () => { C.sfx('good'); sellSheet(); } }));
    return out;
  }
  const areaOf = (id) => (typeof id === 'string' && id.startsWith('sf_') ? (id === 'sf_toflat' || id === 'sf_auction' ? 'harbor' : 'flat') : null);
  function route(want, a) { if (a === 'flat' && want !== 'flat') return 'sf_sign'; if (want === 'flat' && a === 'harbor') return 'sf_toflat'; return null; }
  function arrived() { if (C.errand()) return; const t = tideNow(); C.tell(`갯벌 바닷가에 왔어요! ${t.out ? '지금은 물이 빠져서 갯벌이 드러나 있어요.' : '지금은 물이 들어와 있어요.'} 갯벌 선생님, 어부 아저씨, 안전 요원 언니가 있어요.`); }
  const mapSpots = (a) => (a === 'flat' ? [['sf_guide', '🦀', '갯벌 체험'], ['sf_fisher', '🎣', '고깃배'], ['sf_box', '🧤', '바닷가 청소'], ['sf_guard', '🛟', '물놀이 안전'], ['sf_web', '🐟', '먹이 사슬'], ['sf_tide', '🌊', '물때표'], ['sf_sign', '⚓', '바다 마을']] : a === 'harbor' ? [['sf_toflat', '🦀', '갯벌 바닷가'], ['sf_auction', '⚖️', '위판장']] : []);
  const chips = (a) => (['flat', 'harbor'].includes(a) ? `<button class="vw-chip" data-wc="xseabook">🌊 바다 수첩 ${STAMPS.filter((x) => sea().st[x[0]]).length}/${STAMPS.length}</button>${catchN() ? `<button class="vw-chip" data-wc="xseacatch">🪣 잡은 것 ${catchN()}</button>` : ''}` : '');
  function chipTap(k) {
    if (k === 'xseabook') { C.sfx('tap'); bookSheet(); return true; }
    if (k === 'xseacatch') { C.sfx('tap'); const s = sea(); C.tell(`${Object.keys(s.catch).filter((x) => s.catch[x]).map((x) => `${byId(x).name} ${s.catch[x]}`).join(', ')}. 바다 마을 어시장 옆 위판장에서 팔아요.`); return true; }
    return false;
  }
  const sig = () => { const s = C.T().sea || {}; return `${catchN()}${s.badge ? 1 : 0}${Object.keys(s.st || {}).length}${Object.keys((s.day || {}).got || {}).length}${(s.day || {}).boat ? 1 : 0}`; };
  function museumHtml(cell) {
    const s = sea(), n = ALL.filter((x) => s.dex[x.id]).length;
    return `<h3>🌊 바다 도감 <em>${n}/${ALL.length}</em></h3><div class="vl-cells">${ALL.map((x) => cell(s.dex[x.id], C.pic(`item_${x.id}`, x.icon), x.name, `${s.dex[x.id] || 0}번 만남`, x.name)).join('')}</div>`;
  }
  function parentHtml() {
    const s = sea(), n = s.n, dexN = ALL.filter((x) => s.dex[x.id]).length;
    return `<section><h3>강과 바다</h3><dl class="vp-facts"><div><dt>해 본 것</dt><dd>갯벌 체험 ${n.mud || 0}번 · 고깃배 ${n.boat || 0}번 · 바닷가 청소 ${n.clean || 0}번 · 물놀이 안전 ${n.safe || 0}번 · 먹이 사슬 ${n.web || 0}번</dd></div><div><dt>작은 물고기 약속</dt><dd>바다로 돌려보냄 ${s.rel || 0}번 · 작은 것을 담으려다 까닭을 듣고 돌려보냄 ${s.small || 0}번</dd></div><div><dt>분리수거</dt><dd>스스로 바르게 ${s.sorted[0]}번 · 까닭을 듣고 ${s.sorted[1]}번</dd></div><div><dt>위판장</dt><dd>${s.sold || 0}번 팔아 별 ${s.earned || 0}개${catchN() ? ` · 아직 안 판 것 ${catchN()}개` : ''}</dd></div><div><dt>바다 도감</dt><dd>${dexN}/${ALL.length}</dd></div><div><dt>바다 지킴이 배지</dt><dd>${s.badge ? `받음(${s.badge})` : `${STAMPS.filter((x) => s.st[x[0]]).length}/${STAMPS.length}`}</dd></div></dl>
      <p class="vp-note">바다 마을 동쪽 '갯벌 바닷가'에서 물때를 읽고 갯벌 생물을 살핀 뒤 제자리에 돌려주기, 고깃배에서 잡은 물고기를 자로 재어 약속보다 작으면 놓아주기, 바닷가 쓰레기를 주워 분리수거하기, 물놀이 안전(깃발 · 준비운동 · 구명조끼 · 이안류)을 차례대로 해 봅니다. 8세부터는 밀물과 썰물의 까닭과 물때 셈, 갯벌이 바다를 깨끗하게 하는 까닭, 먹이 사슬, 미세 플라스틱, 물고기가 식탁에 오기까지(경매 · 도매 · 소매)와 값의 변화가 나옵니다. 별은 갯벌 · 청소 · 안전이 하루 한 번 ${STAR.mud}개, 먹이 사슬 ${STAR.web}개이고, 고깃배는 하루 첫 배에서 담은 물고기(많아야 ${KEEP}마리)를 위판장에 팔아 받습니다.</p></section>`;
  }
  function lines() {
    const out = [], stp = (s) => { if (!s) return; out.push(s.ask, s.why, s.read); (s.opts || []).forEach((c) => out.push(c[1])); (s.cards || []).forEach((c) => out.push(c[1])); if (s.up) s.up.forEach(stp); };
    [M_MUDPREP, M_VEST, M_GLOVE, M_WARM].forEach((m) => m.steps.forEach((x) => out.push(x)));
    [mudDef(0), boatDef(), cleanDef(0), safeDef(), webDef()].forEach((d) => { out.push(d.intro); d.stages.forEach((st) => { if (st.k === 'go') { if (!/\$\{/.test(st.say)) out.push(st.say); out.push(st.label.replace(/^\S+\s/, '')); } else stp(st.step); }); });
    ALL.forEach((x) => out.push(x.tip, x.name));
    out.push('바다 지킴이 배지를 받았어요! 바다를 아끼는 마음이 바다를 지켜요.', '여섯 가지를 모두 해 보면 바다 지킴이 배지를 받아요.', '마침 물이 빠졌어요! 갯벌에 사는 친구들을 만나러 가요.', '지금은 물이 들어와 있어요. 물이 빠지는 때를 기다렸다가 함께 들어가요.', '갯벌은 바다 생물들의 집이에요. 살살 파고, 본 다음에는 제자리에 돌려줘요.',
      '어서 와요! 구명조끼를 입고 바다로 나가 봐요. 작은 물고기는 바다로 돌려보내는 것이 약속이에요.', '낚싯줄을 바다에 휙 던져요. 찌가 쏙 들어가면 당겨요.', '다시 낚싯줄을 던져 봐요.', '찌를 잘 보세요.', '지금이에요! 당겨요!', '물고기가 미끼만 먹고 갔어요. 괜찮아요, 다시 던져요.', '아직이에요. 찌가 쏙 들어갈 때까지 기다려요.',
      '잘했어요! 어린 물고기를 바다로 돌려보냈어요. 무럭무럭 자라렴!', '바다로 돌려보냈어요. 필요한 만큼만 가져가는 마음, 멋져요.', '오늘 바구니는 벌써 채웠어요. 잘 자란 물고기지만 놓아주기 연습을 해요.', '빨간 약속 줄과 견주어 봐요.', '이 물고기는 크기 약속이 없어요.',
      '바닷가에 파도가 쓰레기를 밀어 올렸어요. 바다 친구들이 먹이인 줄 알고 먹으면 큰일이에요.', '장갑을 끼고 집게로 주워서, 분리수거함에 나누어 넣어 줄래요?', '분리수거함이에요. 플라스틱 · 캔 · 유리 · 일반 쓰레기로 나누어 넣어요.', '안전 요원 언니가 높은 곳에서 바다를 지켜봐요. 위험하면 호루라기를 불어요.',
      '초록 깃발이에요. 안전 요원이 지켜보는 곳에서 물놀이를 할 수 있어요.', '노란 깃발이에요. 파도가 조금 높아요. 물에 깊이 들어가지 않고 조심해요.', '빨간 깃발이에요. 파도가 높아서 오늘은 물에 들어가지 않아요.',
      '위판장이에요. 고깃배에서 잡은 물고기와 갯벌의 바지락을 여기에서 팔아요. 경매로 값을 정해요.', '모두 팔면 별을 몇 개 받을까요?', '바닷물은 하루에 두 번 들어오고, 두 번 빠져요.', '지금은 물이 빠져서 갯벌이 드러나 있어요.', '지금은 물이 들어와 있어요.',
      '바다 지킴이 배지를 받았어요!', '갯벌이 깨끗해졌어요!', '바닷가가 깨끗해졌어요! 주운 쓰레기는 알맞은 통에 나누어 넣었어요. 덜 쓰고, 바르게 버리는 것이 바다를 지키는 길이에요.',
      '물놀이 안전을 배웠어요! 깃발 보기 · 준비운동 · 구명조끼 · 혼자 들어가지 않기. 위험하면 크게 어른을 불러요.', '바다 친구들은 먹이 사슬로 이어져 있어요. 하나를 아끼는 것이 모두를 아끼는 거예요.');
    TRASH.forEach((it) => out.push(`${it.name}${bat(it.name) ? '은' : '는'} 어느 통에 넣을까요?`));
    return out.filter((x) => x && typeof x === 'string' && !/\{/.test(x));
  }
  function init(ctx) { C = ctx; }
  (window.VillageExt = window.VillageExt || []).push({ key: 'sea', init, areas, START, NAMES, ICONS, areaEnts, patchArea, patchEnts, areaOf, route, arrived, mapSpots, chips, chipTap, sig, museumHtml, parentHtml, lines });
  window.VSea = { FISH, MUD, TRASH, STAMPS, STAR, tideNow, data: () => sea(), _mud: mudSheet, _mudDef: mudDef, _fish: fishSheet, _boatDef: boatDef, _game: fishGame, _clean: cleanSheet, _cleanDef: cleanDef, _safeDef: safeDef, _webDef: webDef, _sell: sellSheet, _book: bookSheet, _sort: sortGame };
})();
