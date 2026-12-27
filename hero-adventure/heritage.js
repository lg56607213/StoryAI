/* 전통 마을 — 마을 왼쪽 위 솟을대문 너머의 한옥 마을. 늦게 받는 파일(village.js extLoad, mountain.js 다음).
   하는 일마다 진짜 차례를 밟는다(내 캐릭터가 걸어가서 한다):
     · 한복 입고 큰절: 바지 · 치마 → 저고리 → 옷고름 매기 → 버선 · 꽃신 → 공수(두 손 모으기) → 큰절
     · 떡 만들기(철 따라): 봄 · 여름 인절미, 가을 송편, 겨울 가래떡과 떡국
     · 김장: 배추 절이기 → 씻어 물 빼기 → 양념 만들기 → 잎 사이사이 바르기 → 항아리에 담기(늦가을 · 초겨울이 김장철)
     · 전통 놀이: 윷놀이(도 · 개 · 걸 · 윷 · 모) · 제기차기 · 투호 · 팽이치기
     · 서예: 벼루에 먹 갈기 → 화선지와 문진 → 붓 잡기 → 획 순서대로 따라 쓰기
     · 명절: 설날(세배 · 덕담 · 떡국), 추석(송편 · 보름달), 정월대보름(부럼 · 달집 · 소원) — 언제든 해 볼 수 있고, 다가오는 명절을 알려 준다
   8~12세: 공수의 차례 · 오방색 · 발효와 삼투 · 김장 문화(유네스코 인류무형문화유산) · 윷의 경우의 수 · 음력과 양력 · 달의 위상 · 획순.
   별: 한복 3 · 떡 5 · 김장 5 · 놀이 3 · 서예 5 · 명절 5, 모두 하루 한 번. 전통 배지(여섯 도장)는 한 번 15개. 운 · 뽑기 · 순위는 없다(윷은 놀이일 뿐 상과 무관).
   저장: save.town.hn = { st{도장:날}, day{d,got{}}, dex{id:n}, n{횟수}, games{놀이:n}, works[{c,d}], badge } */
(function () {
  'use strict';
  const D = window.VillageData, WD = window.WorldData, { C: CH, O, RD } = D.H;
  let C = null;
  const U = (base, t1, t2) => { base.up = [t1 || t2, t2 || t1]; return base; };
  const bat = (w) => { const c = String(w).charCodeAt(String(w).length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 !== 0; };
  const STAR = { hanbok: 3, tteok: 5, kimchi: 5, play: 3, brush: 5, fest: 5 }, BADGE_STARS = 15;
  const PEOPLE = { grandma: { name: '한옥 할머니', art: 'npc_hn_grandma', emoji: '👵' }, master: { name: '훈장님', art: 'npc_hn_master', emoji: '👴' }, cook: { name: '떡집 아주머니', art: 'npc_hn_cook', emoji: '👩‍🍳' } };
  const ITEMS = [
    { id: 'hn_songpyeon', name: '송편', icon: '🥟', tip: '추석에 햅쌀로 빚는 반달 모양 떡이에요. 솔잎을 깔고 쪄서 솔 향이 나요.' },
    { id: 'hn_tteokguk', name: '떡국', icon: '🍲', tip: '설날 아침에 먹어요. 하얀 가래떡처럼 깨끗하고 길게 살라는 뜻이 담겨 있어요.' },
    { id: 'hn_injeolmi', name: '인절미', icon: '🍡', tip: '찹쌀을 쪄서 떡메로 치고 콩고물을 묻힌 떡이에요.' },
    { id: 'hn_garae', name: '가래떡', icon: '🥖', tip: '쌀가루를 쪄서 길게 뽑은 떡이에요. 썰어서 떡국을 끓여요.' },
    { id: 'hn_kimchi', name: '김치', icon: '🥬', tip: '배추를 소금에 절이고 양념을 버무려 익힌 음식이에요. 익으면서 맛이 깊어져요.' },
    { id: 'hn_bureom', name: '부럼', icon: '🥜', tip: '정월대보름 아침에 호두 · 땅콩 · 밤을 깨물어요. 한 해 동안 이가 튼튼하고 부스럼이 나지 말라는 뜻이에요.' },
    { id: 'hn_jegi', name: '제기', icon: '🪶', tip: '엽전에 얇은 종이나 천을 달아 만든 놀잇감이에요. 발로 차올려요.' },
    { id: 'hn_top', name: '팽이', icon: '🪀', tip: '나무를 깎아 만든 팽이를 팽이채로 쳐서 오래 돌려요.' },
    { id: 'hn_brush', name: '붓', icon: '🖌️', tip: '붓 · 먹 · 종이 · 벼루를 "문방사우(글방의 네 친구)"라고 불렀어요.' },
    { id: 'hn_fan', name: '부채', icon: '🪭', tip: '단오(음력 5월 5일)에는 더위를 잘 나라고 부채를 선물했어요.' },
  ];
  const byId = (id) => ITEMS.find((x) => x.id === id);
  const STAMPS = [['hanbok', '👘', '한복 입고 큰절'], ['tteok', '🍡', '떡 만들기'], ['kimchi', '🥬', '김장'], ['play', '🪀', '전통 놀이 네 가지'], ['brush', '🖌️', '서예'], ['fest', '🌕', '명절 보내기']];
  const GAMES = [['yut', '🎲', '윷놀이'], ['jegi', '🪶', '제기차기'], ['tuho', '🏺', '투호'], ['top', '🪀', '팽이치기']];

  // 명절(양력 날짜). 설날 · 추석은 음력이라 해마다 양력 날짜가 바뀐다. 정월대보름은 설날 뒤 14일.
  const SEOL = ['2026-02-17', '2027-02-07', '2028-01-27', '2029-02-13', '2030-02-03', '2031-01-23'];
  const CHUSEOK = ['2026-09-25', '2027-09-15', '2028-10-03', '2029-09-22', '2030-09-12', '2031-10-01'];
  const addDays = (s, n) => { const d = new Date(`${s}T00:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const dayDiff = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000);
  function festDays() {
    const t = C ? C.today() : '2026-12-06';
    const next = (list) => list.find((x) => dayDiff(t, x) >= -1) || list[list.length - 1];
    const seol = next(SEOL), bo = next(SEOL.map((x) => addDays(x, 14))), chu = next(CHUSEOK);
    return [['seol', seol, dayDiff(t, seol)], ['bo', bo, dayDiff(t, bo)], ['chu', chu, dayDiff(t, chu)]];
  }
  const FEST = { seol: { name: '설날', icon: '🧧', when: '음력 1월 1일', item: 'hn_tteokguk' }, bo: { name: '정월대보름', icon: '🌕', when: '음력 1월 15일', item: 'hn_bureom' }, chu: { name: '추석', icon: '🌾', when: '음력 8월 15일', item: 'hn_songpyeon' } };

  const M_HANBOK = { title: '👘 한복 입기', art: 'hn_rack', emoji: '👘', verb: '입기', steps: ['바지(여자는 속치마와 치마)를 입어요', '저고리를 입어요', '옷고름을 고리 모양으로 매요', '조끼나 배자를 덧입어요', '버선을 신고 꽃신을 신어요'] };
  const M_BOW = { title: '🙇 큰절 올리기', art: 'hn_hall', emoji: '🙇', verb: '하기', steps: ['두 손을 모아 공수를 해요', '모은 손을 눈높이까지 올려요', '무릎을 천천히 꿇고 앉아요', '이마가 손등에 닿도록 깊이 숙여요', '천천히 일어나 다시 공수를 해요'] };
  const M_SALT = { title: '🧂 배추 절이기', art: 'hn_kimchi', emoji: '🥬', verb: '하기', steps: ['배추를 반으로 갈라요', '소금물에 배추를 푹 담가요', '잎 사이사이에 소금을 뿌려요', '반나절 동안 숨이 죽기를 기다려요', '맑은 물에 세 번 씻어 물을 빼요'] };
  const M_SAUCE = { title: '🌶️ 양념 버무리기', art: 'hn_kimchi', emoji: '🌶️', verb: '하기', steps: ['무를 채 썰어요', '고춧가루 · 마늘 · 생강 · 젓갈을 넣어요', '쪽파와 갓을 넣고 골고루 섞어요', '배추 잎 사이사이에 양념을 발라요', '겉잎으로 감싸 동그랗게 접어요'] };
  const M_INK = { title: '🖌️ 서예 준비', art: 'hn_desk', emoji: '🖌️', verb: '하기', steps: ['벼루에 물을 몇 방울 떨어뜨려요', '먹을 세워 둥글게 천천히 갈아요', '화선지를 펴고 문진으로 눌러요', '붓을 곧게 세워 잡아요'] };
  const TTEOK = {
    injeolmi: { id: 'hn_injeolmi', name: '인절미', M: { title: '🍡 인절미 만들기', art: 'hn_tteok', emoji: '🍡', verb: '하기', steps: ['찹쌀을 하룻밤 물에 불려요', '시루에 찹쌀을 쪄요', '안반 위에서 떡메로 쿵덕쿵덕 쳐요', '먹기 좋게 썰어요', '고소한 콩고물을 묻혀요'] } },
    songpyeon: { id: 'hn_songpyeon', name: '송편', M: { title: '🥟 송편 빚기', art: 'hn_tteok', emoji: '🥟', verb: '빚기', steps: ['햅쌀가루를 뜨거운 물로 익반죽해요', '반죽을 동그랗게 떼어 가운데를 오목하게 파요', '깨 · 콩 · 밤 소를 넣어요', '반달 모양으로 꼭꼭 오므려요', '솔잎을 깔고 쪄서 참기름을 발라요'] } },
    garae: { id: 'hn_garae', name: '가래떡', M: { title: '🥖 가래떡 뽑기', art: 'hn_tteok', emoji: '🥖', verb: '하기', steps: ['쌀가루를 시루에 쪄요', '찐 떡을 기계에 넣어 길게 뽑아요', '찬물에 담가 식혀요', '하루 동안 꾸덕하게 굳혀요', '어슷어슷 얇게 썰어요'] } },
  };
  const tteokNow = () => (C.season() === 'fall' ? TTEOK.songpyeon : C.season() === 'winter' ? TTEOK.garae : TTEOK.injeolmi);
  const kimjang = () => { const m = +C.today().slice(5, 7); return m === 11 || m === 12; };

  // ── 기록 ───────────────────────────────────────────────────
  function hn() {
    const t = C.T(); if (!t.hn || typeof t.hn !== 'object') t.hn = {};
    const s = t.hn;
    ['st', 'dex', 'n', 'games'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
    if (!Array.isArray(s.works)) s.works = [];
    if (!s.day || s.day.d !== C.today()) s.day = { d: C.today(), got: {} };
    return s;
  }
  const tier = () => window.Grow.tier();
  const stat = (g, miss) => { const s = C.gstat(g); s.req++; if (miss) s.hint++; else s.ok++; };
  const count = (k) => { const s = hn(); s.n[k] = (s.n[k] || 0) + 1; };
  const seen = (id) => { const s = hn(); s.dex[id] = (s.dex[id] || 0) + 1; };
  const isBusy = () => { if (C.errand()) { C.sfx('pop'); C.tell('하던 것을 먼저 마쳐요. 별표가 뜬 곳으로 가요.'); return true; } return false; };
  function stamp(k, starOnly) {
    const s = hn(); let got = 0;
    if (STAR[k] && !s.day.got[k]) { s.day.got[k] = 1; got = STAR[k]; C.addCoins(got); }
    if (!starOnly && !s.st[k]) s.st[k] = C.today();
    C.api.persist(); C.hud();
    if (!s.badge && STAMPS.every((x) => s.st[x[0]])) { s.badge = C.today(); C.addCoins(BADGE_STARS); C.api.persist(); C.later(2600, badgeShow); }
    if (window.Grow && window.Grow.planCheck) window.Grow.planCheck(true);
    return got;
  }
  function badgeShow() {
    if (document.querySelector('#town .vl-over') || C.view() !== 'home') return C.later(2500, badgeShow);
    C.hud(); C.sfx('fanfare'); C.api.confetti(60);
    C.overlay(`<h2>👘 전통 배지</h2><span class="vl-built">🏅</span><p>한복 · 떡 · 김장 · 전통 놀이 · 서예 · 명절까지 모두 해 보았어요!</p><p class="vl-prize">전통 배지와 ⭐ 별 ${BADGE_STARS}개를 받았어요.</p><button class="big-btn go" data-x>좋아요!</button>`);
    C.say('전통 배지를 받았어요! 옛사람들의 슬기가 오늘 우리 생활에도 남아 있어요.');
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
  const quiz = (P, title, Q) => C.quiz({ title, ask: Q.ask, opts: Q.opts, ok: 0, num: Q.num || 0, why: Q.why, good: '', who: P.name, whoPic: C.pic(P.art, P.emoji) });

  // ── 한옥 마을(새 곳) ───────────────────────────────────────
  const HW = 2400, HH = 1800, HSTART = [1200, 1600];
  const HP = { hall: [1200, 430], rack: [840, 600], grandma: [1010, 660], tteok: [1560, 800], kimchi: [1880, 800], jars: [2150, 600], cook: [1720, 900], desk: [450, 800], master: [640, 870], mat: [720, 1260], yut: [1030, 1250], tuho: [1360, 1270], swing: [300, 1220], moon: [1900, 1300], fire: [2150, 1470], board: [1520, 1580], out: [1200, 1730] };
  function paintHanok(x) {
    // 마당(흙)과 돌담
    x.fillStyle = 'rgba(222,196,150,.55)'; x.beginPath(); x.ellipse(1200, 1050, 1000, 560, 0, 0, 7); x.fill();
    x.fillStyle = 'rgba(232,210,166,.6)'; x.fillRect(820, 560, 760, 220);
    x.fillStyle = '#8f8a80'; for (let cx = 0; cx < HW; cx += 46) { x.beginPath(); x.ellipse(cx + 20, 196 + (cx % 3) * 3, 24, 16, 0, 0, 7); x.fill(); }
    x.fillStyle = '#a7a196'; for (let cx = 20; cx < HW; cx += 46) { x.beginPath(); x.ellipse(cx + 10, 176, 22, 14, 0, 0, 7); x.fill(); }
    x.fillStyle = '#5c6b4a'; x.fillRect(0, 150, HW, 14);
  }
  function hanok(st) {
    const EP = WD.EP, V = WD.V, stone = (pts, w) => ({ pts, w, type: 'stone' });
    const a = { id: 'hanok', rev: `1${st.season || ''}`, name: '전통 마을', w: HW, h: HH, walk: [60, 260, HW - 60, HH - 30],
      ground: { base: WD.seasonal('meadow', st.season), extra: paintHanok, paths: [stone([[1200, HH], [1200, 700]], 110), stone([[1200, 1000], [600, 900]], 80), stone([[1200, 1000], [1800, 900]], 80), stone([[1800, 900], [1900, 1300]], 70)] },
      blocks: [[0, 0, HW, 230]], exits: [{ x: 1100, y: HH - 50, w: 200, h: 50, to: 'village', at: [620, 480] }] };
    const keep = Object.values(HP).map(([px, py]) => [px - 190, py - 200, px + 190, py + 90]);
    const free = (x, y) => !keep.some(([a1, b1, a2, b2]) => x > a1 && x < a2 && y > b1 && y < b2) && Math.abs(x - 1200) > 140;
    const trees = [];
    for (let i = 0; i < 40; i++) { const x = 70 + ((i * 331) % (HW - 140)), y = 300 + ((i * 223) % 1400); if (free(x, y) && (x < 260 || x > HW - 260 || y > 1500)) trees.push({ x, y, h: 200 + (i % 3) * 30, src: EP(['prop_tree_a', 'prop_tree_b', 'prop_tree_c'][i % 3]), col: { r: 22 }, deco: 1 }); }
    a.deco = trees.concat([[1080, 1700], [1320, 1700]].map(([x, y]) => ({ x, y: y - 40, h: 190, src: V('prop_lamp'), col: { r: 12 }, glow: 230, glowY: 0.86, deco: 1 })),
      [[980, 1520], [1420, 1460], [560, 1500], [1980, 1060]].map(([x, y]) => ({ x, y, h: 54, src: EP('prop_flowers'), deco: 1 })));
    return a;
  }
  function hanokEnts(deco) {
    const out = [], s = hn(), busy = !!C.errand(), g = s.day.got;
    const A = (id, k, h, o) => C.art(id, HP[k][0], HP[k][1], h, o);
    const P = PEOPLE;
    out.push(C.box(A('hn_hall', 'hall', 400, { id: 'hn_hall', name: '큰 한옥(안채)', nameSize: 16, emoji: '🏯', label: '🏯 한옥 살펴보기', act: () => { C.sfx('pop'); hallTell(); } }), 0.8, 0.22));
    out.push(A('hn_rack', 'rack', 180, { id: 'hn_rack', name: '한복 걸이', nameSize: 16, emoji: '👘', col: { box: [120, 30] }, label: '👘 한복 입기', act: () => { C.sfx('good'); if (isBusy()) return; hanbokSheet(); } }));
    out.push(A(P.grandma.art, 'grandma', 172, { id: 'hn_grandma', name: P.grandma.name, emoji: P.grandma.emoji, col: { r: 20 }, badge: busy ? null : !g.hanbok ? '👘' : !g.fest ? '🌕' : null, label: '💬 할머니와 이야기하기', act: () => { C.sfx('good'); if (isBusy()) return; grandmaMenu(); } }));
    out.push(A('hn_tteok', 'tteok', 170, { id: 'hn_tteok', name: '떡 만드는 곳', nameSize: 16, emoji: '🍡', col: { box: [140, 30] }, label: `🍡 ${tteokNow().name} 만들기`, act: () => { C.sfx('good'); if (isBusy()) return; tteokSheet(); } }));
    out.push(A('hn_kimchi', 'kimchi', 170, { id: 'hn_kimchi', name: kimjang() ? '김장하는 곳(김장철)' : '김치 담그는 곳', nameSize: 16, emoji: '🥬', col: { box: [140, 30] }, badge: busy || g.kimchi ? null : kimjang() ? '🥬' : null, label: '🥬 김장하기', act: () => { C.sfx('good'); if (isBusy()) return; kimchiSheet(); } }));
    out.push(A('hn_jars', 'jars', 200, { id: 'hn_jars', name: '장독대', nameSize: 16, emoji: '🏺', col: { box: [170, 40] }, label: '🏺 장독대 보기', act: () => { C.sfx('pop'); C.tell(tier() ? '장독대의 항아리는 숨을 쉬어요. 흙으로 구운 벽의 아주 작은 구멍으로 공기가 드나들어 된장 · 간장 · 김치가 알맞게 익어요.' : '장독대예요. 항아리에 된장 · 간장 · 고추장 · 김치를 담아 두어요.', P.cook.name); } }));
    out.push(A(P.cook.art, 'cook', 172, { id: 'hn_cook', name: P.cook.name, emoji: P.cook.emoji, col: { r: 20 }, badge: busy || g.tteok ? null : '🍡', label: '🍡 떡 만들기', act: () => { C.sfx('good'); if (isBusy()) return; tteokSheet(); } }));
    out.push(A('hn_desk', 'desk', 150, { id: 'hn_desk', name: '서당 책상', nameSize: 16, emoji: '🖌️', col: { box: [130, 30] }, label: '🖌️ 서예 하기', act: () => { C.sfx('good'); if (isBusy()) return; brushSheet(); } }));
    out.push(A(P.master.art, 'master', 176, { id: 'hn_master', name: P.master.name, emoji: P.master.emoji, col: { r: 20 }, badge: busy || g.brush ? null : '🖌️', label: '🖌️ 서예 배우기', act: () => { C.sfx('good'); if (isBusy()) return; brushSheet(); } }));
    out.push(A('hn_mat', 'mat', 120, { id: 'hn_mat', name: '놀이 자리', nameSize: 16, emoji: '🪀', noShadow: 1, reach: 150, badge: busy || g.play ? null : '🪀', label: '🪀 전통 놀이 하기', act: () => { C.sfx('good'); if (isBusy()) return; playSheet(); } }));
    out.push(A('hn_yut', 'yut', 130, { id: 'hn_yut', name: '윷놀이 판', nameSize: 16, emoji: '🎲', col: { box: [110, 26] }, label: '🎲 윷놀이 하기', act: () => { C.sfx('good'); if (isBusy()) return; yutGame(); } }));
    out.push(A('hn_tuho', 'tuho', 150, { id: 'hn_tuho', name: '투호 항아리', nameSize: 16, emoji: '🏺', col: { r: 18 }, label: '🏺 투호 하기', act: () => { C.sfx('good'); if (isBusy()) return; timing('tuho'); } }));
    out.push(A('hn_swing', 'swing', 260, { id: 'hn_swing', name: '그네', nameSize: 16, emoji: '🌿', col: { box: [150, 30] }, label: '🌿 그네 이야기', act: () => { C.sfx('pop'); seen('hn_fan'); C.tell('단오(음력 5월 5일)에는 그네를 뛰고 씨름을 하고, 창포물에 머리를 감았어요. 더위를 잘 나라고 부채도 선물했어요.', P.grandma.name); } }));
    out.push(A('hn_moon', 'moon', 200, { id: 'hn_moon', name: '달맞이 언덕', nameSize: 16, emoji: '🌕', col: { r: 30 }, label: '🌕 달맞이 하기', act: () => { C.sfx('pop'); C.tell('정월대보름과 추석에는 둥근 보름달을 보며 소원을 빌었어요.', P.grandma.name); } }));
    out.push(A('hn_fire', 'fire', 210, { id: 'hn_fire', name: '달집', nameSize: 16, emoji: '🔥', col: { r: 40 }, label: '🔥 달집 보기', act: () => { C.sfx('pop'); C.tell('정월대보름 밤에 어른들이 달집을 태우며 한 해의 복을 빌어요. 불 가까이에는 가지 않고 멀리서 봐요.', P.grandma.name); } }));
    out.push(A('hn_board', 'board', 170, { id: 'hn_board', name: '명절 알림판', nameSize: 16, emoji: '📅', col: { box: [120, 26] }, badge: busy || g.fest ? null : '📅', label: '📅 다가오는 명절 보기', act: () => { C.sfx('good'); if (isBusy()) return; festSheet(); } }));
    out.push({ id: 'hn_out', x: HP.out[0], y: HP.out[1], h: 60, w: 60, emoji: '⬇️', name: '마을로 나가기', nameSize: 16, noShadow: 1, reach: 120, label: '🏡 마을로 나가기', act: () => C.travel('village', [620, 480]) });
    return out.concat(deco || []);
  }
  function hallTell() {
    C.tell(tier() === 2 ? '한옥은 여름에 시원한 대청마루와 겨울에 따뜻한 온돌방이 함께 있어요. 처마가 길어서 여름 햇빛은 막고 겨울 햇빛은 깊이 들어와요.' : tier() ? '한옥 바닥 아래로 아궁이의 따뜻한 연기가 지나가며 방을 데워요. 이것을 온돌이라고 해요.' : '나무와 흙, 돌, 종이로 지은 우리 옛집, 한옥이에요.', PEOPLE.grandma.name);
  }
  function grandmaMenu() {
    const s = hn(), g = s.day.got;
    C.overlay(`<h2>👵 한옥 할머니</h2><div class="tr-dests"><button class="tr-dest" data-hm="hanbok"><i>👘</i><b>한복 입고 큰절</b><em>${g.hanbok ? '오늘 했어요 ✅' : '차례대로 입어요'}</em></button><button class="tr-dest" data-hm="fest"><i>🌕</i><b>명절 보내기</b><em>${g.fest ? '오늘 했어요 ✅' : '설날 · 대보름 · 추석'}</em></button><button class="tr-dest" data-hm="book"><i>📒</i><b>전통 수첩</b><em>${STAMPS.filter((x) => s.st[x[0]]).length}/${STAMPS.length}</em></button></div>`, (e) => {
      const b = e.target.closest('[data-hm]'); if (!b) return; C.sfx('tap');
      if (b.dataset.hm === 'hanbok') return hanbokSheet();
      if (b.dataset.hm === 'fest') return festSheet();
      return bookSheet();
    });
    C.say('어서 와요, 친구! 한복도 입어 보고, 명절 이야기도 들어 볼래요?');
  }

  // ── 한복 입고 큰절 ─────────────────────────────────────────
  function hanbokSheet() { talk(PEOPLE.grandma, ['한복은 우리 옛 옷이에요. 입는 차례가 있어요.', '한복을 단정히 입고, 어른께 큰절을 올려 볼까요?'], () => C.startErrand(hanbokDef(), 'job'), '입어 볼래요'); }
  function hanbokDef() {
    const P = PEOPLE.grandma, w = { whoName: P.name };
    return { id: 'hn_hanbok', g: 'manner', name: '한복 입고 큰절', icon: '👘', npc: null, intro: '한복 걸이에서 한복을 차례대로 입고, 큰 한옥에서 큰절을 올려요.', done: '',
      stages: [
        Object.assign({ k: 'go', at: 'hn_rack', label: '👘 한복 차례대로 입기', say: '한복을 다 입었어요. 옷고름이 예쁘게 매어졌어요.', run: (fin) => window.VWork.runMini(M_HANBOK, fin) }, w),
        { k: 'ask', step: U(O('한복 입는 차례대로 눌러요.', [['👖', '바지나 치마'], ['👘', '저고리'], ['🎀', '옷고름 매기'], ['🥿', '버선과 꽃신']]),
          CH('저고리 앞에 달린 긴 끈은 무엇일까요?', [['🎀', '옷고름'], ['🧣', '목도리'], ['👔', '넥타이']], '옷고름은 저고리 앞섶을 여미는 끈이에요. 고리 모양으로 매요.'),
          RD('한복에는 파랑 · 빨강 · 노랑 · 하양 · 검정, 다섯 가지 색이 자주 쓰여요. 이것을 "오방색"이라고 하는데, 동 · 남 · 가운데 · 서 · 북의 다섯 방향을 뜻해요. 아이들 설빔인 색동저고리에도 이 색들이 들어가요.', '오방색은 무엇을 뜻할까요?', [['🧭', '다섯 방향'], ['🍎', '다섯 가지 과일'], ['🔢', '다섯 살']], '옛사람들은 오방색이 나쁜 기운을 막고 복을 부른다고 믿었어요.')) },
        Object.assign({ k: 'go', at: 'hn_hall', label: '🙇 할머니께 큰절 올리기', say: '할머니께 큰절을 올렸어요. "아이고, 의젓하구나!"', run: (fin) => window.VWork.runMini(M_BOW, fin) }, w),
        { k: 'ask', step: U(CH('어른께 절을 할 때 두 손을 모으는 것을 무엇이라고 할까요?', [['🙏', '공수'], ['👏', '박수'], ['✋', '악수']], '공수는 두 손을 앞으로 모아 마음을 공손히 하는 거예요.'),
          CH('평소(기쁜 날)에 공수를 할 때 남자는 어느 손이 위로 갈까요?', [['🫲', '왼손이 위'], ['🫱', '오른손이 위'], ['🙌', '아무 손이나']], '평소에는 남자는 왼손, 여자는 오른손이 위로 가요. 슬픈 일(장례)이 있을 때는 반대로 해요.'),
          CH('절이나 인사를 공손하게 하는 까닭으로 가장 알맞은 것은 무엇일까요?', [['💗', '상대를 존중하는 마음을 몸으로 보여 주려고'], ['⭐', '별을 받으려고'], ['🏃', '빨리 끝내려고']], '예절은 서로를 아끼는 마음을 보여 주는 약속이에요.')) },
      ],
      finish: () => { count('hanbok'); const got = stamp('hanbok'); doneSheet('👘 한복 입고 큰절', '🙇', '한복을 차례대로 입고 큰절을 올렸어요. 바른 몸가짐은 마음을 보여 줘요.', got); } };
  }

  // ── 떡 만들기 ─────────────────────────────────────────────
  function tteokSheet() {
    const T0 = tteokNow();
    talk(PEOPLE.cook, [`오늘은 ${T0.name}${bat(T0.name) ? '을' : '를'} 만들어요. 떡은 철마다 다르게 만들어 먹었어요.`, '손을 깨끗이 씻고 앞치마를 둘러요. 시작해 볼까요?'], () => C.startErrand(tteokDef(T0), 'job'), '만들래요');
  }
  function tteokDef(T0) {
    const P = PEOPLE.cook, w = { whoName: P.name };
    const q = T0.id === 'hn_songpyeon' ? U(CH('송편은 어느 명절에 빚을까요?', [['🌾', '추석'], ['🧧', '설날'], ['🎄', '크리스마스']], '추석에 햅쌀로 송편을 빚어 조상께 감사드리고 가족과 나눠 먹어요.'),
      CH('송편을 찔 때 솔잎을 까는 까닭은 무엇일까요?', [['🌲', '떡끼리 붙지 않고 솔 향이 배어 잘 상하지 않게 하려고'], ['🎨', '초록색으로 물들이려고'], ['🔥', '더 빨리 익히려고']], '솔잎에는 떡이 쉽게 상하지 않게 돕는 성분이 있어요.'),
      CH('익반죽은 쌀가루를 무엇으로 반죽하는 걸까요?', [['♨️', '끓는 물'], ['🧊', '얼음물'], ['🥛', '우유']], '쌀가루에는 밀가루처럼 끈기를 만드는 성분이 적어서, 뜨거운 물로 반죽해야 잘 뭉쳐요.'))
      : T0.id === 'hn_garae' ? U(CH('가래떡을 썰어 끓인 떡국은 언제 먹을까요?', [['🧧', '설날 아침'], ['🌾', '추석 저녁'], ['☀️', '여름 방학']], '설날 아침 떡국을 먹으면 한 살 더 먹는다고 했어요.'),
        CH('가래떡이 길고 하얀 데에는 어떤 바람이 담겨 있을까요?', [['🕊️', '깨끗하고 길게 오래 살라는 뜻'], ['🌧️', '비가 많이 오라는 뜻'], ['🎲', '아무 뜻 없어요']], '흰색은 깨끗한 새 출발, 긴 모양은 오래오래 건강하게 살라는 뜻이에요.'),
        CH('떡국 떡을 동그란 엽전 모양으로 써는 까닭은 무엇이었을까요?', [['🪙', '엽전(돈)처럼 넉넉하게 살라는 바람'], ['🍽️', '접시가 동그래서'], ['✂️', '칼이 동그래서']], '새해에 재물이 넉넉하기를 바라는 마음이 담겨 있어요.'))
        : U(CH('인절미를 만들 때 찐 찹쌀을 떡메로 치는 까닭은 무엇일까요?', [['🔨', '밥알을 뭉개 쫄깃하게 하나로 만들려고'], ['🎵', '소리를 내려고'], ['❄️', '식히려고']], '쿵덕쿵덕 칠수록 밥알이 뭉개져 쫄깃한 떡이 돼요.'),
          CH('찹쌀이 멥쌀보다 더 끈끈한 까닭은 무엇일까요?', [['🍚', '끈기를 내는 녹말이 더 많아서'], ['🧂', '소금이 들어 있어서'], ['💧', '물이 더 많아서']], '찹쌀에는 끈적한 녹말이 많아서 떡이 쫄깃해요.'),
          CH('콩고물은 콩을 어떻게 만든 것일까요?', [['🫘', '볶은 콩을 곱게 간 가루'], ['🧃', '콩을 짠 물'], ['🧈', '콩으로 만든 버터']], '볶아서 갈면 고소한 맛과 향이 나요.'));
    return { id: 'hn_tteok', g: 'nature', name: `${T0.name} 만들기`, icon: '🍡', npc: null, intro: `${T0.name}${bat(T0.name) ? '을' : '를'} 차례대로 만들어요.`, done: '',
      stages: [
        Object.assign({ k: 'go', at: 'hn_tteok', label: `🍡 ${T0.name} 만들기`, say: `${T0.name}${bat(T0.name) ? '이' : '가'} 다 되었어요. 말랑말랑, 고소해요!`, run: (fin) => window.VWork.runMini(T0.M, fin) }, w),
        { k: 'ask', step: q },
        Object.assign({ k: 'go', at: 'hn_grandma', label: '🤲 할머니께 나눠 드리기', say: '"정성이 가득 들었구나. 고맙다!" 떡은 이웃과 나눠 먹는 음식이에요.' }, { whoName: PEOPLE.grandma.name }),
      ],
      finish: () => {
        seen(T0.id); if (T0.id === 'hn_garae') seen('hn_tteokguk'); count('tteok');
        const got = stamp('tteok');
        doneSheet(`🍡 ${T0.name}`, C.pic(`item_${T0.id}`, '🍡'), `${T0.name}${bat(T0.name) ? '을' : '를'} 만들었어요. 옛날에는 좋은 날 떡을 해서 이웃과 나눠 먹었어요.`, got, `<p class="vl-sub">계절이 바뀌면 다른 떡을 만들어요(봄 · 여름 인절미, 가을 송편, 겨울 가래떡).</p>`);
      } };
  }

  // ── 김장 ───────────────────────────────────────────────────
  function kimchiSheet() {
    talk(PEOPLE.cook, [kimjang() ? '지금은 김장철이에요! 겨우내 먹을 김치를 한꺼번에 담가요.' : '김장은 늦가을부터 초겨울에 해요. 오늘은 조금만 담가 볼까요?', '배추를 절이고, 양념을 버무리고, 항아리에 담는 차례로 해요.'], () => C.startErrand(kimchiDef(), 'job'), '해 볼래요');
  }
  function kimchiDef() {
    const P = PEOPLE.cook, w = { whoName: P.name };
    return { id: 'hn_kimchi', g: 'nature', name: '김장', icon: '🥬', npc: null, intro: '배추를 절이고, 양념을 버무려, 장독대 항아리에 담아요.', done: '',
      stages: [
        Object.assign({ k: 'go', at: 'hn_kimchi', label: '🧂 배추 절이기', say: '배추 숨이 죽었어요. 깨끗이 씻어 물을 뺐어요.', run: (fin) => window.VWork.runMini(M_SALT, fin) }, w),
        { k: 'ask', step: U(CH('배추를 소금에 절이면 어떻게 될까요?', [['🥬', '숨이 죽어 부드러워지고 간이 배요'], ['🧊', '꽁꽁 얼어요'], ['🌱', '더 크게 자라요']], '소금이 배추 속 물을 빼내서 부드러워지고, 오래 두어도 잘 무르지 않아요.'),
          CH('배추를 소금에 절이면 물이 빠져나오는 까닭은 무엇일까요?', [['💧', '물이 덜 짠 배추 속에서 더 짠 바깥쪽으로 옮겨 가서'], ['🔥', '소금이 뜨거워서'], ['🌬️', '바람이 불어서']], '물은 덜 진한 쪽에서 더 진한 쪽으로 옮겨 가요. 이것을 "삼투"라고 해요.'),
          RD('김장 김치는 땅에 묻은 항아리나 김치냉장고처럼 서늘한 곳에서 천천히 익어요. 이때 몸에 좋은 유산균이 늘어나며 새콤한 맛이 나요. 이렇게 작은 생물이 음식을 맛있게 바꾸는 것을 "발효"라고 해요.', '김치를 서늘한 곳에 두는 까닭은 무엇일까요?', [['🐢', '천천히 알맞게 발효되게 하려고'], ['🔥', '빨리 끓게 하려고'], ['🧊', '꽁꽁 얼리려고']], '너무 따뜻하면 빨리 시어지고, 서늘하면 천천히 맛있게 익어요.')) },
        Object.assign({ k: 'go', at: 'hn_kimchi', label: '🌶️ 양념 버무리기', say: '빨간 양념을 잎 사이사이에 꼼꼼히 발랐어요.', run: (fin) => window.VWork.runMini(M_SAUCE, fin) }, w),
        Object.assign({ k: 'go', at: 'hn_jars', label: '🏺 항아리에 담기', say: '김치를 항아리에 꾹꾹 눌러 담고, 웃소금을 뿌려 뚜껑을 덮었어요.' }, w),
        { k: 'ask', step: U(CH('김장을 하면 이웃끼리 무엇을 했을까요?', [['🤝', '서로 도와 함께 담그고 나눠 먹었어요'], ['🙈', '혼자 몰래 했어요'], ['💰', '서로 비싸게 팔았어요']], '김장은 온 동네가 품앗이로 함께 했어요.'),
          CH('품앗이는 무엇일까요?', [['🤝', '서로 일을 거들어 주고 갚는 것'], ['🍚', '밥을 많이 먹는 것'], ['🎁', '선물을 사는 것']], '오늘 우리 집 김장을 도와주면, 다음에 이웃집 김장을 도와줘요.'),
          CH('"김장, 김치를 담그고 나누는 문화"는 2013년에 무엇이 되었을까요?', [['🌏', '유네스코 인류무형문화유산'], ['🏆', '올림픽 종목'], ['📺', '만화 영화']], '김치를 함께 담그고 나누는 문화가 세계가 함께 지킬 소중한 유산으로 인정받았어요.')) },
      ],
      finish: () => { seen('hn_kimchi'); count('kimchi'); const got = stamp('kimchi'); doneSheet('🥬 김장', C.pic('item_hn_kimchi', '🥬'), kimjang() ? '김장을 마쳤어요! 겨우내 맛있게 익을 거예요. 이웃과 한 포기씩 나눠요.' : '김치를 담갔어요! 서늘한 곳에서 맛있게 익을 거예요.', got); } };
  }

  // ── 전통 놀이 ──────────────────────────────────────────────
  function playSheet() {
    const s = hn();
    C.overlay(`<h2>🪀 전통 놀이</h2><div class="tr-dests">${GAMES.map(([k, i, n]) => `<button class="tr-dest" data-pg="${k}"><i>${i}</i><b>${n}</b><em>${s.games[k] ? `${s.games[k]}번 했어요` : '처음이에요'}</em></button>`).join('')}</div><p class="vl-sub">네 가지 놀이를 모두 해 보면 수첩에 도장을 받아요.</p>`, (e) => {
      const b = e.target.closest('[data-pg]'); if (!b) return; C.sfx('tap');
      if (b.dataset.pg === 'yut') return yutGame();
      return timing(b.dataset.pg);
    });
    C.say('윷놀이, 제기차기, 투호, 팽이치기 가운데 무엇을 해 볼까요?');
  }
  function gameDone(k, text, extra) {
    const s = hn(); s.games[k] = (s.games[k] || 0) + 1; count('play');
    if (k === 'jegi') seen('hn_jegi'); if (k === 'top') seen('hn_top');
    const all = GAMES.every((x) => s.games[x[0]]);
    const got = stamp('play', !all);
    doneSheet(`${GAMES.find((x) => x[0] === k)[1]} ${GAMES.find((x) => x[0] === k)[2]}`, GAMES.find((x) => x[0] === k)[1], text, got, (extra || '') + (all ? '' : `<p class="vl-sub">네 가지 놀이 가운데 ${GAMES.filter((x) => s.games[x[0]]).length}가지를 해 보았어요.</p>`));
  }
  // 윷: 평평한 면(배)이 위로 온 가락의 수 → 1 도 · 2 개 · 3 걸 · 4 윷 · 0 모. 윷 · 모는 한 번 더.
  const YUT = [['모', '말', 5], ['도', '돼지', 1], ['개', '개', 2], ['걸', '양', 3], ['윷', '소', 4]];
  const GOAL = 20;
  function yutGame() {
    let pos = 0, n = 0, last = null, sticks = [0, 0, 0, 0];
    const draw = (fly) => {
      const done = pos >= GOAL;
      C.overlay(`<h2>🎲 윷놀이</h2><div class="hn-yut${fly ? ' fly' : ''}">${sticks.map((f) => `<i class="${f ? 'flat' : 'round'}"></i>`).join('')}</div><p class="hn-yutr">${last ? `<b>${last[0]}</b>! ${last[1]}처럼 ${last[2]}칸 가요.${last[2] >= 4 ? ' 한 번 더 던져요!' : ''}` : '윷가락 네 개를 던져 봐요.'}</p><div class="hn-track"><i class="hn-horse" style="left:${Math.min(100, (pos / GOAL) * 100)}%">🐎</i><span>출발</span><span>🏠 집</span></div><div class="vl-row center">${done ? '<button class="big-btn go" data-ydone>다 왔어요! ▶</button>' : '<span class="hands-tip"><i>👆</i><b>윷가락을 잡아 위로 휙 던져요</b></span>'}</div><p class="vl-sub">평평한 면이 하나면 도, 둘이면 개, 셋이면 걸, 넷이면 윷, 하나도 없으면 모예요.</p>`, (e) => { if (e.target.closest('[data-ydone]')) { C.sfx('tap'); yutQuiz(); } });
      if (done) return;
      const H = window.Hands, box = document.querySelector('#town .hn-yut'), G = H.kit({ item: () => ({ html: '<span class="hn-hand"><i></i><i></i><i></i><i></i></span>', size: 96, show: (on) => { box.style.opacity = on ? 1 : 0; } }), spot: (q) => q });
      const at = () => H.zone(box, 0.5, 0.5, 0.6), up = () => { const p = at(); return { x: p.x, y: p.y - 110, r: 60 }; };
      H.start({ host: box.parentNode, n: 1, tip: '윷가락을 잡아 위로 던져요', g: G.flick(1, up, { at }), sfx: (k) => C.sfx(k), done: () => { if (box.isConnected) toss(); } });
    };
    const toss = () => {
      n++;
      sticks = [0, 1, 2, 3].map(() => (Math.random() < 0.5 ? 1 : 0));
      if (n >= 9 && pos + 5 < GOAL) sticks = [0, 0, 0, 0]; // 너무 오래 걸리지 않게
      const flat = sticks.reduce((x, y) => x + y, 0); last = YUT[flat]; pos += last[2];
      C.sfx('whoosh'); draw(1);
      C.later(620, () => { C.sfx(last[2] >= 4 ? 'magic' : 'pop'); C.say(`${last[0]}! ${last[1]}처럼 ${last[2]}칸 가요.`); });
    };
    draw();
    C.later(300, () => C.say('윷가락 네 개를 던져 봐요. 평평한 면이 몇 개 나오는지 세어요.'));
  }
  function yutQuiz() {
    const Q = tier() === 2 ? { ask: '윷가락 하나가 평평한 면이 나올 확률이 반이라고 할 때, 네 개 가운데 두 개만 평평한 경우는 몇 가지일까요? 그래서 무엇이 가장 자주 나올까요?', opts: [['🐕', '6가지 · 개'], ['🐖', '4가지 · 도'], ['🐎', '1가지 · 모']], why: '네 가락 가운데 평평한 둘을 고르는 방법은 6가지예요. 도와 걸은 4가지, 윷과 모는 1가지씩이라 개가 가장 자주 나와요.' }
      : tier() ? { ask: '윷이나 모가 나오면 어떻게 할까요?', opts: [['🔁', '한 번 더 던져요'], ['⏸️', '한 번 쉬어요'], ['🔙', '처음으로 돌아가요']], why: '윷과 모는 잘 나오지 않아서, 나오면 한 번 더 던질 수 있어요.' }
        : { ask: '"걸"이 나오면 몇 칸 갈까요?', opts: [['3️⃣', '세 칸(양)'], ['1️⃣', '한 칸(돼지)'], ['5️⃣', '다섯 칸(말)']], why: '도는 돼지 1칸, 개는 개 2칸, 걸은 양 3칸, 윷은 소 4칸, 모는 말 5칸이에요.' };
    quiz(PEOPLE.grandma, '🎲 윷놀이', Q).then((r) => { if (r.skip) return; stat('eco', r.miss); gameDone('yut', '윷놀이를 마쳤어요! 설날에 온 가족이 편을 나눠 하던 놀이예요.'); });
  }
  // 제기 · 투호 · 팽이: 손으로 직접 한다(touch.js). 제기는 위로 차올리고, 화살은 항아리로 던지고, 팽이는 팽이채로 옆을 친다.
  const TIMING = {
    jegi: { title: '🪶 제기차기', goal: 5, say: '제기를 위로 차올려요.', tip: '🦶 제기를 위로 쓱 차올려요', hit: '톡! 제기가 높이 올랐어요.', unit: '번 찼어요', g: (G, at) => G.swipe('up', at('.hn-it'), { need: 50 }), end: '제기를 다섯 번 찼어요! 옛날 아이들은 엽전에 한지를 달아 제기를 직접 만들었어요.' },
    tuho: { title: '🏺 투호', goal: 3, say: '화살을 잡아 항아리로 던져요.', tip: '🏹 화살을 잡아 항아리로 휙 던져요', hit: '쏙! 화살이 항아리에 들어갔어요.', unit: '개 넣었어요', g: (G, at) => G.flick(1, at('.hn-pot', 0.1), { at: at('.hn-it') }), end: '화살 세 개를 항아리에 넣었어요! 투호는 궁궐과 양반집에서 하던 놀이예요. 마음을 차분히 모아야 잘 들어가요.' },
    top: { title: '🪀 팽이치기', goal: 5, say: '팽이채로 팽이를 옆으로 쳐요.', tip: '🪢 팽이를 옆으로 쓱 쳐요', hit: '휙! 팽이가 다시 힘차게 돌아요.', unit: '번 쳤어요', g: (G, at) => G.swipe('h', at('.hn-it'), { need: 60 }), end: '팽이를 오래오래 돌렸어요! 겨울에는 꽁꽁 언 논이나 얼음 위에서 팽이를 쳤어요.' },
  };
  const ARROW = '<svg class="hn-arrow" viewBox="0 0 100 24"><path d="M12 12H92" stroke="#a8733d" stroke-width="6" stroke-linecap="round"/><path d="M4 3 24 12 4 21ZM18 3 38 12 18 21Z" fill="#e5484d"/><circle cx="93" cy="12" r="6" fill="#6e4520"/></svg>';
  function timing(k) {
    const T0 = TIMING[k], H = window.Hands, it = k === 'jegi' ? C.pic('item_hn_jegi', '🪶') : k === 'top' ? C.pic('item_hn_top', '🪀') : ARROW;
    C.overlay(`<h2>${T0.title}</h2><div class="hn-play ${k}">${k === 'jegi' ? '<u>🦶</u>' : k === 'tuho' ? '<span class="hn-pot"><em></em><b>🏺</b></span>' : ''}<i class="hn-it">${it}</i></div><p class="hn-cnt"><b>0</b> / ${T0.goal} ${T0.unit}</p><p class="vl-sub hn-msg">${T0.tip}</p>`);
    const box = document.querySelector('#town .hn-play'), el = box.querySelector('.hn-it');
    const at = (q, fy) => () => H.zone(box.querySelector(q), 0.5, fy == null ? 0.5 : fy, 0.6);
    const G = H.kit({ item: () => ({ html: ARROW, size: 96, show: (on) => { el.style.opacity = on ? 1 : 0; } }), spot: (q) => q });
    H.start({ host: box, n: T0.goal, tip: T0.tip, g: () => T0.g(G, at), sfx: (x) => C.sfx(x),
      step: (i) => new Promise((res) => { // 차올리거나 던진 것이 닿은 뒤에 센다
        el.classList.add('go'); C.sfx('whoosh');
        C.later(k === 'jegi' ? 900 : 620, () => {
          if (!box.isConnected) return;
          el.classList.remove('go'); C.sfx('good');
          if (k === 'tuho') box.querySelector('.hn-pot em').insertAdjacentHTML('beforeend', `<s style="--i:${i - 1}">${ARROW}</s>`);
          document.querySelector('#town .hn-cnt b').textContent = i + 1; document.querySelector('#town .hn-msg').textContent = T0.hit; res();
        });
      }), done: () => C.later(700, () => { if (box.isConnected) timingQuiz(k); }) });
    C.later(300, () => C.say(T0.say));
  }
  function timingQuiz(k) {
    const G = TIMING[k];
    if (!tier()) return gameDone(k, G.end);
    const Q = k === 'jegi' ? (tier() === 2 ? { ask: '제기를 차올리면 다시 떨어지는 까닭은 무엇일까요?', opts: [['🌍', '지구가 끌어당기는 힘(중력) 때문에'], ['🌬️', '바람이 눌러서'], ['🪶', '제기가 내려오고 싶어서']], why: '땅으로 끌어당기는 힘 때문에 위로 올라간 것은 다시 떨어져요. 그 힘을 중력이라고 해요.' } : { ask: '제기에 술(종이 · 천)을 길게 다는 까닭은 무엇일까요?', opts: [['🪂', '천천히 떨어져서 차기 쉽게 하려고'], ['🎨', '예뻐서만'], ['⚖️', '무겁게 하려고']], why: '술이 공기에 걸려 천천히, 똑바로 떨어져서 다시 차기 쉬워요.' })
      : k === 'tuho' ? (tier() === 2 ? { ask: '화살 10개를 던져 6개가 들어갔어요. 들어간 것은 전체의 몇 퍼센트일까요?', opts: [['🎯', '60퍼센트'], ['🎯', '6퍼센트'], ['🎯', '16퍼센트']], why: '10개 가운데 6개는 10분의 6, 곧 100분의 60이라서 60퍼센트예요.', num: 1 } : { ask: '투호를 할 때 지켜야 할 것은 무엇일까요?', opts: [['🧍', '던지는 줄 뒤에서, 앞에 사람이 없을 때 던져요'], ['🏃', '항아리 앞까지 가서 넣어요'], ['🎯', '친구를 겨눠요']], why: '화살 끝이 뭉툭해도 사람 쪽으로 던지면 위험해요.' })
        : (tier() === 2 ? { ask: '팽이를 계속 치지 않으면 결국 멈추는 까닭은 무엇일까요?', opts: [['🧲', '바닥과 닿는 곳의 마찰과 공기 때문에 힘이 줄어서'], ['😴', '팽이가 졸려서'], ['🌙', '밤이 되어서']], why: '바닥과 비벼지는 힘(마찰)과 공기가 도는 힘을 조금씩 빼앗아 가요.' } : { ask: '팽이가 잘 돌게 하려면 어떤 곳이 좋을까요?', opts: [['🧊', '매끈하고 평평한 곳'], ['🪨', '울퉁불퉁한 자갈밭'], ['🏖️', '푹신한 모래밭']], why: '매끈하고 평평할수록 팽이를 붙잡는 힘(마찰)이 적어 오래 돌아요.' });
    quiz(PEOPLE.grandma, G.title, Q).then((r) => { if (r.skip) return; stat('nature', r.miss); gameDone(k, G.end); });
  }

  // ── 서예 ───────────────────────────────────────────────────
  const CHARS = {
    san: { c: '山', name: '뫼 산', mean: '산', strokes: ['M50 16 L50 80', 'M24 38 L24 80 L76 80', 'M76 38 L76 80'] },
    mok: { c: '木', name: '나무 목', mean: '나무', strokes: ['M16 38 L84 38', 'M50 12 L50 90', 'M49 40 L20 78', 'M51 40 L82 78'] },
  };
  let tracer = null;
  function brushSheet() {
    talk(PEOPLE.master, ['서예는 붓으로 마음을 담아 글씨를 쓰는 거예요.', '먼저 먹을 갈고, 바른 자세로 앉아요. 획은 정해진 차례대로 써요.'], () => C.startErrand(brushDef(null), 'job'), '써 볼래요');
  }
  function brushDef(chArg) {
    const P = PEOPLE.master, w = { whoName: P.name }, ch = chArg || (tier() ? CHARS.mok : CHARS.san);
    return { id: 'hn_brush', g: 'habit', name: '서예', icon: '🖌️', npc: null, intro: '서당 책상에서 먹을 갈고, 붓으로 글씨를 따라 써요.', done: '',
      stages: [
        Object.assign({ k: 'go', at: 'hn_desk', label: '🖌️ 먹 갈고 붓 잡기', say: '먹 향기가 은은해요. 이제 글씨를 써요.', run: (fin) => window.VWork.runMini(M_INK, fin) }, w),
        Object.assign({ k: 'go', at: 'hn_desk', label: `✍️ "${ch.c}(${ch.name})" 따라 쓰기`, say: `"${ch.c}" 자를 썼어요. ${ch.mean}${bat(ch.mean) ? '이라는' : '라는'} 뜻이에요.`, run: (fin) => traceRun(ch, fin) }, w),
        { k: 'ask', step: U(CH('붓 · 먹 · 종이 · 벼루를 함께 부르는 말은 무엇일까요?', [['🖌️', '문방사우'], ['🎒', '책가방'], ['✏️', '필통']], '"글방의 네 친구"라는 뜻이에요.'),
          CH('글씨를 쓸 때 획의 차례(획순)를 지키면 무엇이 좋을까요?', [['✨', '글씨가 반듯하고 빠르게 써져요'], ['🐢', '더 느려져요'], ['🎲', '아무 차이 없어요']], '대체로 위에서 아래로, 왼쪽에서 오른쪽으로 써요.'),
          RD('옛날 서당에서는 훈장님께 천자문을 배웠어요. 천자문은 "하늘 천, 땅 지"로 시작하는 한자 천 글자로 된 책이에요. 다 떼면 "책거리"를 하며 떡을 나눠 먹었어요.', '책거리는 언제 했을까요?', [['📗', '책 한 권을 다 배웠을 때'], ['🌅', '아침마다'], ['🎂', '생일에만']], '배움을 마친 것을 함께 축하하고 훈장님께 감사드리는 날이었어요.')) },
      ],
      finish: () => { const s = hn(); s.works.push({ c: ch.c, d: C.today() }); if (s.works.length > 12) s.works.shift(); seen('hn_brush'); count('brush'); const got = stamp('brush'); doneSheet('🖌️ 서예', `<b class="hn-work">${ch.c}</b>`, `"${ch.c}(${ch.name})" 자를 바르게 썼어요. 쓴 작품은 박물관 전통 문화 칸에 걸려요.`, got); } };
  }
  function traceRun(ch, fin) {
    C.overlay(`<h2>✍️ ${ch.c} <small>${ch.name}</small></h2><div class="board-wrap hn-board"><svg id="hnBoard" viewBox="0 0 100 100" aria-label="따라 쓰기 판"></svg></div><p class="vl-sub">숫자 차례대로 붓을 천천히 움직여요.</p>`);
    const board = document.getElementById('hnBoard');
    if (!board || !window.createTracer) { C.closeOverlay(); return fin(); }
    if (tracer) tracer.stop();
    tracer = window.createTracer(board, document.getElementById('measurePath'));
    tracer.start(ch.strokes, { color: '#2b2622', width: 10, onStroke: () => C.sfx('pop'), onDone: () => { C.sfx('letter'); C.later(900, () => { C.closeOverlay(); fin(); }); } });
    C.later(300, () => C.say(`"${ch.c}" 자를 숫자 차례대로 따라 써요.`));
  }

  // ── 명절 ───────────────────────────────────────────────────
  function festSheet() {
    const days = festDays(), near = days.slice().sort((a, b) => a[2] - b[2])[0][0];
    C.overlay(`<h2>📅 명절 알림판</h2><div class="tr-dests">${days.map(([k, d, n]) => `<button class="tr-dest${k === near ? ' hn-near' : ''}" data-fs="${k}"><i>${FEST[k].icon}</i><b>${FEST[k].name}</b><em>${FEST[k].when} · ${n <= 0 ? '바로 오늘이에요!' : `${+d.slice(5, 7)}월 ${+d.slice(8)}일, ${n}일 남았어요`}</em></button>`).join('')}</div><p class="vl-sub">설날과 추석은 음력으로 셈해서 해마다 양력 날짜가 바뀌어요. 언제든 미리 해 볼 수 있어요.</p>`, (e) => {
      const b = e.target.closest('[data-fs]'); if (!b) return; C.sfx('good');
      C.closeOverlay(); C.startErrand(festDef(b.dataset.fs), 'job');
    });
    C.say(`다가오는 명절은 ${FEST[near].name}이에요. 어떤 명절을 보내 볼까요?`);
  }
  const M_SEBAE = { title: '🧧 세배 드리기', art: 'hn_hall', emoji: '🧧', verb: '하기', steps: ['설빔(새 한복)을 입어요', '어른들이 앉으시면 순서대로 서요', '공수를 하고 큰절을 올려요', '"새해 복 많이 받으세요" 하고 인사해요', '어른의 덕담을 귀 기울여 들어요'] };
  const M_BUREOM = { title: '🥜 부럼 깨기', art: 'hn_board', emoji: '🥜', verb: '하기', steps: ['호두 · 땅콩 · 밤을 준비해요', '아침에 일어나자마자 하나를 골라요', '"부럼 깨물자!" 하고 딱 깨물어요', '껍데기는 모아서 버려요'] };
  const M_SONG = { title: '🥟 송편 빚기', art: 'hn_tteok', emoji: '🥟', verb: '빚기', steps: ['반죽을 동그랗게 떼어요', '가운데를 오목하게 파요', '깨 · 콩 소를 넣어요', '반달 모양으로 꼭꼭 오므려요', '솔잎을 깔고 쪄요'] };
  function festDef(k) {
    const G = PEOPLE.grandma, w = { whoName: G.name }, F = FEST[k];
    const stages = k === 'seol' ? [
      Object.assign({ k: 'go', at: 'hn_hall', label: '🧧 어른께 세배 드리기', say: '"새해 복 많이 받으세요!" 할머니께서 덕담을 해 주셨어요. "올해도 건강하게 쑥쑥 자라렴."', run: (fin) => window.VWork.runMini(M_SEBAE, fin) }, w),
      { k: 'ask', step: U(CH('설날 어른이 아이에게 해 주는 좋은 말을 무엇이라고 할까요?', [['💬', '덕담'], ['📢', '잔소리'], ['🎤', '노래']], '덕담은 새해에 잘되기를 바라며 해 주는 따뜻한 말이에요.'),
        CH('세배를 드린 뒤 아이가 어른께 하는 인사로 알맞은 것은 무엇일까요?', [['🙇', '"새해 복 많이 받으세요."'], ['💰', '"세뱃돈 주세요."'], ['👋', '"안녕!"']], '세뱃돈을 조르지 않고, 어른의 덕담을 고맙게 들어요.'),
        CH('설날은 음력 1월 1일이에요. 양력 날짜가 해마다 바뀌는 까닭은 무엇일까요?', [['🌙', '음력은 달이 차고 기우는 것으로 셈해서 양력과 날수가 달라서'], ['🎲', '나라에서 마음대로 정해서'], ['☀️', '해가 늦게 떠서']], '음력 한 달은 약 29.5일이라 열두 달이 양력 1년보다 11일쯤 짧아요. 그래서 설날이 1월 말에서 2월 중순 사이를 오가요.')) },
      Object.assign({ k: 'go', at: 'hn_tteok', label: '🍲 떡국 먹기', say: '뜨끈한 떡국 한 그릇! 이제 한 살 더 먹었어요.' }, { whoName: PEOPLE.cook.name }),
    ] : k === 'bo' ? [
      Object.assign({ k: 'go', at: 'hn_grandma', label: '🥜 부럼 깨기', say: '딱! 부럼을 깨물었어요. 올해도 이가 튼튼하고 건강하길!', run: (fin) => window.VWork.runMini(M_BUREOM, fin) }, w),
      { k: 'ask', step: U(CH('정월대보름에 부럼을 깨무는 까닭은 무엇일까요?', [['🦷', '이가 튼튼하고 부스럼이 나지 않기를 바라서'], ['🐿️', '다람쥐에게 주려고'], ['🔨', '망치가 없어서']], '단단한 열매를 깨물며 한 해 건강을 빌었어요.'),
        CH('정월대보름 아침에 먹는 다섯 가지 곡식으로 지은 밥은 무엇일까요?', [['🍚', '오곡밥'], ['🍛', '카레라이스'], ['🍙', '주먹밥']], '찹쌀 · 차조 · 수수 · 팥 · 콩 같은 곡식을 섞어 지어요.'),
        CH('정월대보름은 설날로부터 며칠 뒤일까요?', [['📅', '14일 뒤(음력 1월 15일)'], ['📅', '30일 뒤'], ['📅', '7일 뒤']], '음력 1월 1일이 설날, 15일이 대보름이라 14일 차이예요. 15일 밤에는 달이 가장 둥글어요.')) },
      Object.assign({ k: 'go', at: 'hn_fire', label: '🔥 멀리서 달집 보기', say: '어른들이 달집에 불을 붙였어요. 불 가까이 가지 않고 멀리서 보며 복을 빌어요.' }, w),
      Object.assign({ k: 'go', at: 'hn_moon', label: '🌕 보름달에 소원 빌기', say: '둥근 보름달을 보며 두 손 모아 소원을 빌었어요.' }, w),
    ] : [
      Object.assign({ k: 'go', at: 'hn_tteok', label: '🥟 송편 빚기', say: '반달 모양 송편을 예쁘게 빚었어요. 솔잎 향이 솔솔!', run: (fin) => window.VWork.runMini(M_SONG, fin) }, { whoName: PEOPLE.cook.name }),
      { k: 'ask', step: U(CH('추석의 다른 이름은 무엇일까요?', [['🌕', '한가위'], ['🎄', '성탄절'], ['🎆', '새해']], '"한가위"는 가을의 한가운데 큰 날이라는 뜻이에요.'),
        CH('추석에 햇곡식과 햇과일로 음식을 차리는 까닭은 무엇일까요?', [['🙏', '한 해 농사를 거두게 해 준 것에 감사드리려고'], ['💰', '팔려고'], ['🧊', '얼려 두려고']], '추석은 가을걷이를 마치고 감사하는 명절이에요.'),
        CH('추석 밤 보름달이 둥글게 보이는 까닭은 무엇일까요?', [['🌍', '지구를 사이에 두고 달이 해의 반대쪽에 있어서 밝은 쪽이 다 보여서'], ['🎈', '달이 부풀어서'], ['💡', '달이 스스로 더 밝게 빛나서']], '달은 햇빛을 받아 빛나요. 해 · 지구 · 달이 거의 한 줄이 되면 둥근 보름달이 보여요.')) },
      Object.assign({ k: 'go', at: 'hn_moon', label: '🌕 보름달 보며 소원 빌기', say: '휘영청 밝은 보름달에 가족 모두 건강하게 해 달라고 소원을 빌었어요.' }, w),
      Object.assign({ k: 'go', at: 'hn_mat', label: '💃 강강술래 하기', say: '손에 손을 잡고 둥글게 돌며 "강강술래!" 다 함께 노래했어요.' }, w),
    ];
    return { id: 'hn_fest', g: 'manner', name: `${F.name} 보내기`, icon: F.icon, npc: null, intro: `${F.name}(${F.when})을 차례대로 보내 봐요.`, done: '', stages,
      finish: () => { seen(F.item); count(`fest_${k}`); count('fest'); const got = stamp('fest'); doneSheet(`${F.icon} ${F.name}`, C.pic(`item_${F.item}`, F.icon), k === 'seol' ? '세배를 드리고 덕담을 듣고 떡국을 먹었어요. 새해 복 많이 받아요!' : k === 'bo' ? '부럼을 깨고, 달집을 보고, 보름달에 소원을 빌었어요.' : '송편을 빚고, 보름달에 소원을 빌고, 강강술래를 했어요. 넉넉한 한가위예요!', got); } };
  }

  function bookSheet() {
    const s = hn(), dexN = ITEMS.filter((x) => s.dex[x.id]).length;
    C.overlay(`<h2>👘 전통 수첩</h2><div class="tr-safe">${STAMPS.map((x) => `<div class="${s.st[x[0]] ? 'ok' : ''}"><i>${x[1]}</i><b>${x[2]}</b><em>${s.st[x[0]] ? '✅' : x[0] === 'play' ? `${GAMES.filter((g) => s.games[g[0]]).length}/4` : '아직'}</em></div>`).join('')}</div><p class="vl-sub">전통 문화 도감 ${dexN}/${ITEMS.length} · 박물관에서 볼 수 있어요.</p><p class="${s.badge ? 'vl-prize' : 'vl-sub'}">${s.badge ? '🏅 전통 배지를 받았어요!' : `여섯 가지를 모두 해 보면 전통 배지와 ⭐ ${BADGE_STARS}개를 받아요.`}</p><button class="big-btn go" data-x>알겠어요!</button>`);
    C.say(s.badge ? '전통 배지를 받았어요!' : '여섯 가지를 모두 해 보면 전통 배지를 받아요.');
  }

  // ── village.js 와 잇기 ─────────────────────────────────────
  const areas = { hanok }, START = { hanok: HSTART }, NAMES = { hanok: '전통 마을' }, ICONS = { hanok: '👘' };
  const areaEnts = (a, deco) => hanokEnts(deco);
  const GATE = [620, 370];
  function patchArea(id, a) {
    if (id !== 'village') return a;
    a.rev += 'h'; a.deco = (a.deco || []).filter((d) => Math.hypot(d.x - GATE[0], d.y - GATE[1]) > 190);
    return a;
  }
  function patchEnts(a, out) {
    if (a !== 'village') return out;
    out.push(C.art('hn_gate', GATE[0], GATE[1], 230, { id: 'hn_up', name: '전통 마을 가는 길', nameSize: 16, emoji: '🏯', nameBg: 'rgba(255,240,214,.96)', col: { box: [150, 30] }, badge: !C.errand() && !Object.keys(hn().st).length ? '👘' : null, label: '👘 전통 마을 가기', act: () => C.travel('hanok', HSTART) }));
    return out;
  }
  const areaOf = (id) => (typeof id !== 'string' ? null : id === 'hn_up' ? 'village' : id.startsWith('hn_') ? 'hanok' : null);
  function route(want, a) {
    if (a === 'hanok' && want !== 'hanok') return 'hn_out';
    if (a === 'village' && want === 'hanok') return 'hn_up';
    return null;
  }
  function arrived() { if (C.errand()) return; C.tell(`전통 마을에 왔어요! 한복 입기, ${tteokNow().name} 만들기, 김장, 전통 놀이, 서예, 명절을 해 볼 수 있어요.`); }
  const mapSpots = (a) => (a === 'hanok' ? [['hn_grandma', '👵', '한옥 할머니'], ['hn_rack', '👘', '한복'], ['hn_cook', '🍡', '떡'], ['hn_kimchi', '🥬', '김장'], ['hn_mat', '🪀', '전통 놀이'], ['hn_master', '🖌️', '서예'], ['hn_board', '📅', '명절'], ['hn_out', '🏡', '마을']] : a === 'village' ? [['hn_up', '🏯', '전통 마을']] : []);
  const chips = (a) => (a === 'hanok' ? `<button class="vw-chip" data-wc="xhnbook">👘 전통 수첩 ${STAMPS.filter((x) => hn().st[x[0]]).length}/${STAMPS.length}</button>` : '');
  function chipTap(k) { if (k === 'xhnbook') { C.sfx('tap'); bookSheet(); return true; } return false; }
  const sig = () => { const s = C.T().hn || {}; return `${s.badge ? 1 : 0}${Object.keys(s.st || {}).length}${Object.keys((s.day || {}).got || {}).length}`; };
  function museumHtml(cell) {
    const s = hn(), n = ITEMS.filter((x) => s.dex[x.id]).length;
    return `<h3>👘 전통 문화 <em>${n}/${ITEMS.length}</em></h3><div class="vl-cells">${ITEMS.map((x) => cell(s.dex[x.id], C.pic(`item_${x.id}`, x.icon), x.name, `${s.dex[x.id] || 0}번`, x.name)).join('')}</div>${s.works.length ? `<h3>🖌️ 내 서예 작품 <em>${s.works.length}</em></h3><div class="hn-works">${s.works.map((w) => `<span><b>${w.c}</b><small>${+w.d.slice(5, 7)}/${+w.d.slice(8)}</small></span>`).join('')}</div>` : ''}`;
  }
  function parentHtml() {
    const s = hn(), n = s.n;
    return `<section><h3>전통 마을</h3><dl class="vp-facts"><div><dt>해 본 것</dt><dd>한복 · 큰절 ${n.hanbok || 0}번 · 떡 ${n.tteok || 0}번 · 김장 ${n.kimchi || 0}번 · 서예 ${n.brush || 0}번 · 명절 ${n.fest || 0}번</dd></div><div><dt>전통 놀이</dt><dd>${GAMES.map((g) => `${g[2]} ${s.games[g[0]] || 0}번`).join(' · ')}</dd></div><div><dt>명절</dt><dd>설날 ${n.fest_seol || 0}번 · 정월대보름 ${n.fest_bo || 0}번 · 추석 ${n.fest_chu || 0}번</dd></div><div><dt>도감</dt><dd>${ITEMS.filter((x) => s.dex[x.id]).length}/${ITEMS.length}</dd></div><div><dt>전통 배지</dt><dd>${s.badge ? `받음(${s.badge})` : `${STAMPS.filter((x) => s.st[x[0]]).length}/${STAMPS.length}`}</dd></div></dl>
      <p class="vp-note">마을 왼쪽 위 솟을대문 너머 '전통 마을'에서 한복을 차례대로 입고 공수와 큰절을 하고, 철 따라 떡(봄 · 여름 인절미, 가을 송편, 겨울 가래떡)을 만들어 이웃과 나누며, 배추 절이기부터 항아리에 담기까지 김장을 합니다(11~12월은 김장철로 알려 줍니다). 윷놀이 · 제기차기 · 투호 · 팽이치기, 먹 갈기부터 획순 따라 쓰기까지의 서예, 설날 · 정월대보름 · 추석 보내기가 있으며 다가오는 명절의 날짜를 알려 줍니다. 8세부터는 오방색, 공수의 손 위치, 삼투와 발효, 품앗이와 김장 문화, 윷의 경우의 수, 음력과 양력, 보름달이 생기는 까닭, 퍼센트, 마찰과 중력이 나옵니다. 별은 활동마다 하루 한 번(한복 · 놀이 3개, 나머지 5개)입니다.</p></section>`;
  }
  function lines() {
    const out = [], stp = (s) => { if (!s) return; out.push(s.ask, s.why, s.read); (s.opts || []).forEach((c) => out.push(c[1])); (s.cards || []).forEach((c) => out.push(c[1])); if (s.up) s.up.forEach(stp); };
    const defs = [hanbokDef(), kimchiDef(), brushDef(CHARS.san), brushDef(CHARS.mok), festDef('seol'), festDef('bo'), festDef('chu')].concat(Object.values(TTEOK).map((x) => tteokDef(x)));
    defs.forEach((d) => { out.push(d.intro); d.stages.forEach((st) => { if (st.k === 'go') { out.push(st.say); out.push(st.label.replace(/^\S+\s/, '')); } else stp(st.step); }); });
    [M_HANBOK, M_BOW, M_SALT, M_SAUCE, M_INK, M_SEBAE, M_BUREOM, M_SONG].concat(Object.values(TTEOK).map((x) => x.M)).forEach((m) => m.steps.forEach((x) => out.push(x)));
    ITEMS.forEach((x) => out.push(x.tip, x.name));
    YUT.forEach((y) => out.push(`${y[0]}! ${y[1]}처럼 ${y[2]}칸 가요.`));
    Object.values(TIMING).forEach((G) => out.push(G.hit, G.say, G.end));
    Object.values(TTEOK).forEach((T0) => out.push(`오늘은 ${T0.name}${bat(T0.name) ? '을' : '를'} 만들어요. 떡은 철마다 다르게 만들어 먹었어요.`, `${T0.name}${bat(T0.name) ? '을' : '를'} 만들었어요. 옛날에는 좋은 날 떡을 해서 이웃과 나눠 먹었어요.`, `전통 마을에 왔어요! 한복 입기, ${T0.name} 만들기, 김장, 전통 놀이, 서예, 명절을 해 볼 수 있어요.`));
    Object.values(CHARS).forEach((ch) => out.push(`"${ch.c}" 자를 숫자 차례대로 따라 써요.`, `"${ch.c}(${ch.name})" 자를 바르게 썼어요. 쓴 작품은 박물관 전통 문화 칸에 걸려요.`));
    Object.values(FEST).forEach((F) => out.push(`다가오는 명절은 ${F.name}이에요. 어떤 명절을 보내 볼까요?`));
    out.push('전통 배지를 받았어요! 옛사람들의 슬기가 오늘 우리 생활에도 남아 있어요.', '전통 배지를 받았어요!', '여섯 가지를 모두 해 보면 전통 배지를 받아요.', '어서 와요, 친구! 한복도 입어 보고, 명절 이야기도 들어 볼래요?',
      '한복은 우리 옛 옷이에요. 입는 차례가 있어요.', '한복을 단정히 입고, 어른께 큰절을 올려 볼까요?', '한복을 차례대로 입고 큰절을 올렸어요. 바른 몸가짐은 마음을 보여 줘요.', '손을 깨끗이 씻고 앞치마를 둘러요. 시작해 볼까요?',
      '지금은 김장철이에요! 겨우내 먹을 김치를 한꺼번에 담가요.', '김장은 늦가을부터 초겨울에 해요. 오늘은 조금만 담가 볼까요?', '배추를 절이고, 양념을 버무리고, 항아리에 담는 차례로 해요.', '김장을 마쳤어요! 겨우내 맛있게 익을 거예요. 이웃과 한 포기씩 나눠요.', '김치를 담갔어요! 서늘한 곳에서 맛있게 익을 거예요.',
      '윷놀이, 제기차기, 투호, 팽이치기 가운데 무엇을 해 볼까요?', '윷가락 네 개를 던져 봐요. 평평한 면이 몇 개 나오는지 세어요.', '윷놀이를 마쳤어요! 설날에 온 가족이 편을 나눠 하던 놀이예요.',
      '서예는 붓으로 마음을 담아 글씨를 쓰는 거예요.', '먼저 먹을 갈고, 바른 자세로 앉아요. 획은 정해진 차례대로 써요.', '세배를 드리고 덕담을 듣고 떡국을 먹었어요. 새해 복 많이 받아요!', '부럼을 깨고, 달집을 보고, 보름달에 소원을 빌었어요.', '송편을 빚고, 보름달에 소원을 빌고, 강강술래를 했어요. 넉넉한 한가위예요!',
      '장독대예요. 항아리에 된장 · 간장 · 고추장 · 김치를 담아 두어요.', '장독대의 항아리는 숨을 쉬어요. 흙으로 구운 벽의 아주 작은 구멍으로 공기가 드나들어 된장 · 간장 · 김치가 알맞게 익어요.',
      '단오(음력 5월 5일)에는 그네를 뛰고 씨름을 하고, 창포물에 머리를 감았어요. 더위를 잘 나라고 부채도 선물했어요.', '정월대보름과 추석에는 둥근 보름달을 보며 소원을 빌었어요.', '정월대보름 밤에 어른들이 달집을 태우며 한 해의 복을 빌어요. 불 가까이에는 가지 않고 멀리서 봐요.',
      '한옥은 여름에 시원한 대청마루와 겨울에 따뜻한 온돌방이 함께 있어요. 처마가 길어서 여름 햇빛은 막고 겨울 햇빛은 깊이 들어와요.', '한옥 바닥 아래로 아궁이의 따뜻한 연기가 지나가며 방을 데워요. 이것을 온돌이라고 해요.', '나무와 흙, 돌, 종이로 지은 우리 옛집, 한옥이에요.');
    return out.filter((x) => x && typeof x === 'string' && !/\{/.test(x));
  }
  function init(ctx) { C = ctx; }
  (window.VillageExt = window.VillageExt || []).push({ key: 'heritage', init, areas, START, NAMES, ICONS, areaEnts, patchArea, patchEnts, areaOf, route, arrived, mapSpots, chips, chipTap, sig, museumHtml, parentHtml, lines });
  window.VHeritage = { ITEMS, STAMPS, GAMES, STAR, FEST, festDays, data: () => hn(), _hanbok: hanbokSheet, _hanbokDef: hanbokDef, _tteok: tteokSheet, _kimchi: kimchiSheet, _play: playSheet, _yut: yutGame, _timing: timing, _brush: brushSheet, _fest: festSheet, _festDef: festDef, _book: bookSheet, _tracer: () => tracer };
})();
