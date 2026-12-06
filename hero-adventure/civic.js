/* 마을 운영 참여 — 마을 회관(광장 위쪽). 늦게 받는 파일(village.js extLoad, heritage.js 다음).
   아이가 마을의 한 사람으로 마을 일을 함께 정하고, 돕고, 알린다(내 캐릭터가 걸어가서 한다):
     · 마을 회의(한 주에 한 번): 이장님이 안건을 내면 주민 셋의 의견(좋은 점 · 걱정)을 듣고 → 투표 → 개표 → 다음 날 공사 → 그다음 날 마을에 실제로 세워진다
     · 마을 기금: 주민이 낸 세금과 기부로 무엇을 하는지 동그라미 그림(원그래프)으로 본다. 기부는 하고 싶을 때만(안 해도 아무 일 없음)
       10세 이상은 '내가 이장님이라면' 예산 나누기(100을 네 곳에 나눈다, 정답 없음, 주민들의 반응을 듣는다)
     · 봉사(별 없음 — 봉사 시간과 감사장): 등굣길 교통 지킴이 · 광장 청소 · 회관 책방 도우미
     · 청원 게시판(한 주에 하나): 마을에서 본 문제를 고르고 → 까닭과 바라는 것을 정리하고 → 주민 셋의 서명을 받아 → 이장님께 낸다 → 다음 날 답이 붙는다
     · 마을 신문(한 주에 한 번 나온다): 친구가 이번 주에 한 일(회의 · 공사 · 봉사 · 청원 · 기부)과 마을 소식이 실린다
   8~12세: 다수결과 소수 의견 · 예산과 기회비용 · 세금과 공공재 · 청원의 짜임 · 사실과 의견.
   마을 점수: 처음 해 본 회의 · 청원 · 봉사 세 가지에 1점씩(모두 5점까지). 기부는 점수와 상관없다(돈으로 마을 단계를 사지 않는다).
   별: 회의 · 청원은 그 주에 한 번 5개. 봉사와 기부는 별이 없다(대가를 바라지 않는 일). 시민 배지(회의 · 청원 · 봉사 세 가지 · 신문 읽기)는 한 번 15개.
   저장: save.town.cv = { first{}, meet{k,pid,pick,tally,win,d}, built[{p,o,d}], pet{k,pid,why,want,sig[],d,ans}, vol{n{},h}, don{n,sum,wk{}}, bud{}, news{k,read}, badge, n{} } */
(function () {
  'use strict';
  const D = window.VillageData, WD = window.WorldData, { C: CH, O, RD } = D.H;
  let C = null;
  const U = (base, t1, t2) => { base.up = [t1 || t2, t2 || t1]; return base; };
  const bat = (w) => { const c = String(w).charCodeAt(String(w).length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 !== 0; };
  const eul = (w) => `${w}${bat(w) ? '을' : '를'}`;
  const MEET_STARS = 5, PET_STARS = 5, BADGE_STARS = 15;
  const P = { mayor: { name: '이장님', art: 'npc_cv_mayor', emoji: '🧑‍💼' }, clerk: { name: '회관 언니', art: 'npc_cv_clerk', emoji: '👩‍💼' } };
  const NP = () => (C && C.NPCS) || D.NPCS || {};
  const FOLKN = (k) => (NP()[k] ? NP()[k].name : k);

  // ── 마을에 세울 수 있는 것(회의에서 정하면 마을 광장 둘레에 선다) ──
  const BUILD = {
    bench: { name: '나무 의자', icon: '🪑', art: 'cv_bench', h: 90, tip: '걷다가 다리가 아픈 할머니 할아버지도 쉬어 갈 수 있어요.' },
    pavilion: { name: '쉼터 정자', icon: '⛩️', art: 'cv_pavilion', h: 200, tip: '햇볕과 비를 피해 이웃이 모여 이야기해요.' },
    drink: { name: '음수대', icon: '🚰', art: 'cv_drink', h: 110, tip: '목마를 때 누구나 깨끗한 물을 마셔요.' },
    lamp: { name: '가로등', icon: '💡', art: 'prop_lamp', h: 190, glow: 230, tip: '밤길이 밝아져 안전하게 집에 가요.' },
    crosswalk: { name: '노란 발자국', icon: '👣', art: 'cv_crosswalk', h: 70, flat: 1, tip: '학교 앞 길을 건너기 전에 노란 발자국에 서서 좌우를 살펴요.' },
    sign: { name: '그림 안내판', icon: '🗺️', art: 'cv_sign', h: 150, tip: '글을 몰라도, 눈이 잘 안 보여도 손으로 만져 길을 알 수 있어요.' },
    bins: { name: '분리수거함', icon: '♻️', art: 'cv_bins', h: 110, tip: '종이 · 플라스틱 · 캔을 나누어 버리면 다시 쓸 수 있어요.' },
    flowers: { name: '꽃밭', icon: '🌷', src: 'prop_flowers', ep: 1, h: 60, flat: 1, tip: '꽃이 피면 벌과 나비가 찾아와요.' },
    tree: { name: '느티나무', icon: '🌳', src: 'prop_tree_a', ep: 1, h: 260, tip: '여름에 시원한 그늘을 만들어 줘요.' },
    ramp: { name: '경사로', icon: '♿', art: 'cv_ramp', h: 80, flat: 1, tip: '계단 옆 경사로가 있으면 휠체어 · 유모차도 편하게 다녀요.' },
    bookbox: { name: '작은 책 상자', icon: '📚', art: 'cv_bookbox', h: 130, tip: '다 읽은 책을 넣고, 읽고 싶은 책을 꺼내 가요.' },
    banner: { name: '잔치 깃발', icon: '🎏', art: 'cv_banner', h: 200, tip: '마을 잔치가 열린다는 걸 모두에게 알려요.' },
    mural: { name: '마을 벽화', icon: '🎨', art: 'cv_mural', h: 150, tip: '주민들이 함께 그린 벽화로 마을이 환해져요.' },
    shelter: { name: '정류장 지붕', icon: '🚏', art: 'cv_shelter', h: 200, tip: '버스를 기다릴 때 비와 햇볕을 피해요.' },
    bikerack: { name: '자전거 보관대', icon: '🚲', art: 'cv_bikerack', h: 90, tip: '자전거를 길에 아무렇게나 두지 않아 길이 넓어져요.' },
  };
  // 세울 자리(광장 둘레의 빈 땅). 오래된 것부터 바뀐다
  const SPOTS = [[1300, 1040], [2230, 1030], [1210, 1360], [2400, 1340], [1560, 1660], [2060, 1660], [1000, 1180], [2620, 1200]];
  // ── 회의 안건: 한 주에 하나씩 돌아간다. 의견(좋은 점 · 걱정)은 틀린 답이 없다 ──
  const AGENDA = [
    { id: 'rest', ask: '광장에 쉴 곳을 하나 만들려고 해요. 무엇을 만들면 좋을까요?', opts: ['bench', 'pavilion', 'drink'],
      voices: [['gran', '나무 의자가 좋겠어요. 다리가 아플 때 바로 앉을 수 있으니까요.'], ['gramp', '정자가 있으면 비 오는 날에도 모여 이야기할 수 있지.'], ['tori', '뛰어놀면 목이 말라! 음수대가 있으면 좋겠어.']] },
    { id: 'night', ask: '밤길이 어둡고, 학교 앞이 위험하다는 이야기가 있어요. 무엇부터 할까요?', opts: ['lamp', 'crosswalk', 'sign'],
      voices: [['farmer', '저녁에 밭에서 돌아올 때 너무 어두워요. 가로등이 필요해요.'], ['owl', '아이들이 길을 건너는 곳에 노란 발자국을 그리면 사고가 줄어요, 부엉.'], ['trader', '처음 온 손님들이 길을 자꾸 잃어요. 안내판이 있으면 좋겠어요.']] },
    { id: 'clean', ask: '마을을 더 깨끗하고 푸르게 하려면 무엇이 좋을까요?', opts: ['bins', 'flowers', 'tree'],
      voices: [['baker', '빵 봉지를 버릴 곳이 없어 길에 떨어져요. 분리수거함이 있어야 해요.'], ['gran', '꽃밭이 있으면 마을이 환해지고 벌도 와서 열매가 잘 열린단다.'], ['gramp', '나무를 심으면 여름 그늘이 되고 공기도 맑아지지. 다만 크는 데 오래 걸려.']] },
    { id: 'all', ask: '몸이 불편한 이웃도 편하게 다니는 마을을 만들려고 해요. 무엇이 좋을까요?', opts: ['ramp', 'sign', 'bench'],
      voices: [['gramp', '내 친구는 휠체어를 타는데 계단 때문에 회관에 못 와. 경사로가 꼭 필요해.'], ['owl', '눈이 잘 안 보이는 분은 손으로 만지는 안내판이 있으면 혼자서도 길을 찾아요.'], ['gran', '오래 못 걷는 사람은 중간중간 쉴 의자가 있어야 해요.']] },
    { id: 'read', ask: '책 읽는 마을을 만들려고 해요. 무엇을 하면 좋을까요?', opts: ['bookbox', 'bench', 'lamp'],
      voices: [['owl', '작은 책 상자를 두면 서로 책을 바꿔 읽을 수 있어요. 돈이 거의 들지 않아요.'], ['tori', '나무 그늘 아래 의자에 앉아서 읽으면 좋겠어!'], ['farmer', '저녁에도 밝아야 책을 읽지요. 가로등이 먼저예요.']] },
    { id: 'fest', ask: '다음 달에 마을 잔치를 열어요. 무엇으로 마을을 꾸밀까요?', opts: ['banner', 'flowers', 'mural'],
      voices: [['trader', '잔치 깃발을 걸면 이웃 마을 손님들이 멀리서도 알고 찾아와요. 장사도 잘되지요.'], ['gran', '꽃밭은 잔치가 끝나도 오래 남아서 좋아요.'], ['tori', '벽에 다 같이 그림을 그리면 정말 재미있을 거야!']] },
    { id: 'move', ask: '버스와 자전거를 타는 사람이 늘었어요. 무엇을 만들면 좋을까요?', opts: ['shelter', 'bikerack', 'crosswalk'],
      voices: [['gramp', '버스를 기다릴 때 비를 맞아. 정류장 지붕이 있으면 좋겠구나.'], ['baker', '자전거가 길에 아무렇게나 서 있어서 지나가기 힘들어요. 보관대가 필요해요.'], ['owl', '자전거와 사람이 함께 다니는 곳에는 노란 발자국으로 건너는 곳을 알려야 해요.']] },
    { id: 'hot', ask: '올여름이 아주 더울 거래요. 무엇을 준비하면 좋을까요?', opts: ['tree', 'drink', 'pavilion'],
      voices: [['farmer', '나무를 심으면 해마다 그늘이 넓어져요. 오래 보면 가장 좋아요.'], ['tori', '더울 땐 시원한 물! 음수대가 바로 필요해.'], ['gran', '정자 그늘 아래에서 낮에 쉬면 더위를 덜 먹어요.']] },
  ];
  // ── 마을 기금이 쓰이는 곳(원그래프) ──
  const BUDGET = [['road', '🛣️', '길 고치기', 25, '#f2a65a'], ['fire', '🚒', '소방서', 20, '#e8615a'], ['lib', '📚', '도서관', 15, '#6fa8dc'], ['park', '🌳', '공원과 청소', 15, '#7cc47f'], ['light', '💡', '가로등', 10, '#f5d94e'], ['meet', '🔔', '회의에서 정한 공사', 15, '#b48ad8']];
  const TAX_WEEK = 120; // 주민들이 한 주에 내는 세금(어림)
  // ── 봉사 ──
  const VOL = {
    guard: { name: '등굣길 교통 지킴이', icon: '🦺', hours: 1 },
    clean: { name: '광장 청소', icon: '🧹', hours: 1 },
    books: { name: '회관 책방 도우미', icon: '📚', hours: 1 },
  };
  // ── 청원: 마을에서 본 문제 · 까닭 · 바라는 것 ──
  const PROBLEMS = [
    { id: 'swing', icon: '🛝', what: '놀이터 그네가 삐걱거려요', why: [['⚠️', '줄이 끊어지면 다칠 수 있어요'], ['🔊', '소리가 시끄러워요']], want: [['🔧', '그네 줄과 고리를 고쳐 주세요'], ['🚫', '그네를 없애 주세요']], fix: '놀이터 그네의 줄과 고리를 새것으로 바꾸었어요.' },
    { id: 'dark', icon: '🌙', what: '개울가 길이 밤에 너무 어두워요', why: [['🌙', '넘어지거나 개울에 빠질 수 있어요'], ['😨', '무서워요']], want: [['💡', '가로등을 달아 주세요'], ['🚧', '밤에는 길을 막아 주세요']], fix: '개울가 길에 가로등 두 개를 달았어요.' },
    { id: 'trash', icon: '🗑️', what: '시장 앞에 쓰레기가 쌓여요', why: [['🦟', '냄새가 나고 벌레가 생겨요'], ['👀', '보기 싫어요']], want: [['♻️', '분리수거함을 놓고 수거하는 날을 정해 주세요'], ['🙅', '시장을 닫아 주세요']], fix: '시장 앞에 분리수거함을 놓고, 화요일 · 금요일을 수거하는 날로 정했어요.' },
    { id: 'dog', icon: '🐕', what: '목줄 없이 다니는 개가 있어요', why: [['😟', '개를 무서워하는 친구가 있어요'], ['🚗', '개가 길로 뛰어들 수 있어요']], want: [['📢', '산책할 때 목줄을 하자고 알려 주세요'], ['🚫', '개를 못 키우게 해 주세요']], fix: '마을 알림판에 "산책할 때는 목줄을 해요" 안내를 붙이고, 반려견 산책 교실을 열기로 했어요.' },
    { id: 'step', icon: '🪜', what: '회관 계단이 높아서 할머니가 힘들어하세요', why: [['👵', '나이 드신 분이 넘어질 수 있어요'], ['♿', '휠체어로는 들어올 수 없어요']], want: [['🛤️', '손잡이와 경사로를 만들어 주세요'], ['🏠', '할머니는 집에 계시라고 해요']], fix: '회관 계단에 손잡이를 달고, 옆에 경사로를 만들었어요.' },
    { id: 'noise', icon: '🌃', what: '밤늦게 광장에서 큰 소리가 나요', why: [['😴', '아기와 할아버지가 잠을 못 자요'], ['🎵', '노래가 싫어요']], want: [['🤫', '밤 9시부터는 조용히 하자고 약속해요'], ['🔒', '광장을 닫아 주세요']], fix: '"밤 9시부터는 조용히" 마을 약속을 정하고 광장에 알림판을 붙였어요.' },
  ];

  // ── 기록 ───────────────────────────────────────────────────
  function cv() {
    const t = C.T(); if (!t.cv || typeof t.cv !== 'object') t.cv = {};
    const s = t.cv;
    ['first', 'n', 'bud'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
    if (!Array.isArray(s.built)) s.built = [];
    if (!s.vol || typeof s.vol !== 'object') s.vol = { n: {}, h: 0, d: {} };
    if (!s.vol.n) s.vol.n = {}; if (!s.vol.d) s.vol.d = {};
    if (!s.don || typeof s.don !== 'object') s.don = { n: 0, sum: 0, wk: {} };
    if (!s.meet || s.meet.k !== C.weekKey()) s.meet = { k: C.weekKey() };
    if (!s.pet || (s.pet.k !== C.weekKey() && !(s.pet.pid && (!s.pet.d || !s.pet.ans)))) s.pet = { k: C.weekKey(), sig: [] }; // 이번 주 것이 아니면 새로(하던 청원 · 아직 못 본 답은 남긴다)
    if (!Array.isArray(s.pet.sig)) s.pet.sig = [];
    if (!s.news || s.news.k !== C.weekKey()) s.news = { k: C.weekKey(), read: 0 };
    return s;
  }
  const tier = () => window.Grow.tier();
  const stat = (g, miss) => { const s = C.gstat(g); s.req++; if (miss) s.hint++; else s.ok++; };
  const count = (k) => { const s = cv(); s.n[k] = (s.n[k] || 0) + 1; };
  const isBusy = () => { if (C.errand()) { C.sfx('pop'); C.tell('하던 것을 먼저 마쳐요. 별표가 뜬 곳으로 가요.'); return true; } return false; };
  const agendaNow = () => AGENDA[(C.dayNo(C.weekKey()) / 7 | 0) % AGENDA.length];
  /** 처음 해 본 것(마을 점수 1점씩) */
  function first(k) { const s = cv(); if (s.first[k]) return false; s.first[k] = C.today(); C.api.persist(); C.later(1800, () => C.checkLevel()); return true; }
  function badgeCheck() {
    const s = cv();
    if (s.badge || !(s.first.meet && s.first.pet && Object.keys(VOL).every((k) => s.vol.n[k]) && s.first.news)) return;
    s.badge = C.today(); C.addCoins(BADGE_STARS); C.api.persist();
    C.later(2600, function show() {
      if (document.querySelector('#town .vl-over') || C.view() !== 'home') return C.later(2500, show);
      C.hud(); C.sfx('fanfare'); C.api.confetti(60);
      C.overlay(`<h2>🏛️시민 배지</h2><span class="vl-built">🏅</span><p>마을 회의 · 청원 · 봉사 세 가지 · 마을 신문까지! 친구는 마을을 함께 꾸려 가는 시민이에요.</p><p class="vl-prize">시민 배지와 ⭐ 별 ${BADGE_STARS}개를 받았어요.</p><button class="big-btn go" data-x>좋아요!</button>`);
      C.say('시민 배지를 받았어요! 친구는 마을을 함께 꾸려 가는 시민이에요.');
    });
  }
  function talk(Pp, lines, then, btn) {
    let i = 0;
    const tok = `t${Date.now()}${Math.random()}`;
    const draw = () => {
      const last = i >= lines.length - 1, L = lines[i], who = Array.isArray(L) ? L[0] : Pp, text = Array.isArray(L) ? L[1] : L;
      C.overlay(`<div class="wk-card" data-talk="${tok}"><span class="vl-npc small">${C.pic(who.art, who.emoji)}</span><div><b>${who.name}</b><em>${text}</em></div></div><button class="big-btn go" data-tnext>${last ? btn || '알겠어요!' : '다음 ▶'}</button>`, (e) => {
        if (!e.target.closest('[data-tnext]')) return;
        C.sfx('tap'); C.api.hush(); window.AutoNext.cancel('line'); step();
      });
      const here = () => !!document.querySelector(`#town [data-talk="${tok}"]`);
      C.say(text, last ? undefined : { on: window.AutoNext.arm(() => { if (here()) step(); }, text) });
    };
    const step = () => { if (i >= lines.length - 1) { C.closeOverlay(); return then && then(); } i++; draw(); };
    draw();
  }
  const folk = (k) => ({ name: FOLKN(k), art: `npc_${k}`, emoji: NP()[k] ? NP()[k].icon : '🙂' });
  const quiz = (Pp, title, Q) => C.quiz({ title, ask: Q.ask, opts: Q.opts, ok: 0, num: Q.num || 0, why: Q.why, good: '', who: Pp.name, whoPic: C.pic(Pp.art, Pp.emoji) });
  function doneSheet(title, icon, text, got, extra, noStar) {
    C.refresh(); C.hud(); C.sfx('fanfare'); C.api.confetti(30); C.W().cheer(1.4);
    C.overlay(`<h2>${title}</h2><span class="vl-built">${icon}</span><p>${text}</p>${extra || ''}${noStar ? '' : got ? `<p class="vl-prize">⭐ 별 ${got}개를 받았어요!</p>` : '<p class="vl-sub">이번 주 별은 이미 받았어요. 참 잘했어요!</p>'}<button class="big-btn go" data-x>좋아요!</button>`);
    C.say(text);
  }

  // ── 마을 회관(새 곳, 실내) ──────────────────────────────────
  const RW = 1600, RH = 1120, WALL = 330;
  const HP = { podium: [800, 470], mayor: [640, 460], chairs: [800, 760], fund: [250, 450], pet: [1360, 450], news: [1350, 820], desk: [260, 820], clerk: [430, 760], shelf: [1120, 440], door: [800, 1080] };
  const area = () => ({ id: 'hall', rev: '1', indoor: 1, name: '마을 회관', w: RW, h: RH, bg: '#d8b98a', walk: [70, WALL + 14, RW - 70, RH - 14], ground: { base: 'meadow', paint: (x) => window.VWork.paintRoom(x, { wall: '#f3e2c4', floor: ['#d8b98a', '#ceac79'] }) }, blocks: [[0, 0, RW, WALL]], exits: [{ x: 700, y: RH - 40, w: 200, h: 60, to: 'village', at: [HALL[0], HALL[1] + 90] }], deco: [] });
  function ents() {
    const out = [], s = cv(), busy = !!C.errand();
    const A = (id, k, h, o) => C.art(id, HP[k][0], HP[k][1], h, o);
    out.push(A('prop_podium', 'podium', 120, { id: 'cv_podium', name: '회의 단상', nameSize: 16, emoji: '🔔', col: { r: 30 }, badge: busy || s.meet.done ? null : '🔔', label: '🔔 마을 회의 하기', act: () => { C.sfx('good'); if (isBusy()) return; meeting(); } }));
    out.push(A(P.mayor.art, 'mayor', 176, { id: 'cv_mayor', name: P.mayor.name, emoji: P.mayor.emoji, col: { r: 20 }, badge: busy ? null : petAnswerNew() ? '📮' : null, label: '💬 이장님과 이야기하기', act: () => { C.sfx('good'); if (isBusy()) return; mayorMenu(); } }));
    out.push(A('cv_chairs', 'chairs', 150, { id: 'cv_chairs', name: '회의 자리', nameSize: 16, emoji: '🪑', col: { box: [420, 40] }, label: '🪑 앉아 보기', act: () => { C.sfx('pop'); C.tell('회의 때는 주민들이 여기에 앉아요. 다른 사람이 말할 때는 끝까지 들어요.'); } }));
    out.push(A('cv_fund', 'fund', 190, { id: 'cv_fund', name: '마을 기금 알림판', nameSize: 16, emoji: '🥧', col: { box: [150, 30] }, label: '🥧 마을 기금 보기', act: () => { C.sfx('good'); if (isBusy()) return; fundSheet(); } }));
    out.push(A('cv_petition', 'pet', 190, { id: 'cv_pet', name: '청원 게시판', nameSize: 16, emoji: '📌', col: { box: [150, 30] }, badge: busy ? null : petAnswerNew() ? '📮' : !s.pet.d && !s.pet.pid ? '📌' : null, label: '📌 청원 게시판 보기', act: () => { C.sfx('good'); if (isBusy()) return; petSheet(); } }));
    out.push(A('cv_news', 'news', 150, { id: 'cv_news', name: '마을 신문', nameSize: 16, emoji: '🗞️', col: { box: [110, 30] }, badge: busy || s.news.read ? null : '🗞️', label: '🗞️ 마을 신문 읽기', act: () => { C.sfx('good'); newsSheet(); } }));
    out.push(A('cv_desk', 'desk', 140, { id: 'cv_desk', name: '봉사 접수대', nameSize: 16, emoji: '🦺', col: { box: [150, 34] }, label: '🦺 봉사 신청하기', act: () => { C.sfx('good'); if (isBusy()) return; volSheet(); } }));
    out.push(A(P.clerk.art, 'clerk', 172, { id: 'cv_clerk', name: P.clerk.name, emoji: P.clerk.emoji, col: { r: 20 }, badge: busy ? null : Object.keys(VOL).some((k) => s.vol.d[k] !== C.today()) && !Object.keys(s.vol.n).length ? '🦺' : null, label: '🦺 봉사 알아보기', act: () => { C.sfx('good'); if (isBusy()) return; volSheet(); } }));
    out.push(A('cv_shelf', 'shelf', 200, { id: 'cv_shelf', name: '회관 책방', nameSize: 16, emoji: '📚', col: { box: [170, 34] }, label: '📚 책방 둘러보기', act: () => { C.sfx('pop'); C.tell('주민들이 함께 쓰는 책방이에요. 책은 빌려 읽고 제자리에 돌려놓아요.'); } }));
    out.push({ id: 'cv_door', x: HP.door[0], y: HP.door[1], h: 60, w: 60, emoji: '⬇️', name: '마을로 나가기', nameSize: 16, noShadow: 1, reach: 120, label: '🏡 마을로 나가기', act: () => C.travel('village', [HALL[0], HALL[1] + 90]) });
    return out;
  }
  function mayorMenu() {
    const s = cv(), A = petAnswerNew();
    if (A) return petAnswer();
    C.overlay(`<h2>🧑‍💼 이장님</h2><div class="tr-dests">
      <button class="tr-dest" data-mm="meet"><i>🔔</i><b>마을 회의</b><em>${s.meet.done ? '이번 주에 했어요 ✅' : '이번 주 안건 듣기'}</em></button>
      <button class="tr-dest" data-mm="fund"><i>🥧</i><b>마을 기금</b><em>세금과 기부가 쓰이는 곳</em></button>
      <button class="tr-dest" data-mm="pet"><i>📌</i><b>청원</b><em>${s.pet.d ? '이장님께 냈어요' : s.pet.pid ? `서명 ${s.pet.sig.length}/3` : '마을에서 본 문제 알리기'}</em></button>
      <button class="tr-dest" data-mm="book"><i>📒</i><b>시민 수첩</b><em>${civicN()}/6</em></button></div>`, (e) => {
      const b = e.target.closest('[data-mm]'); if (!b) return; C.sfx('tap');
      if (b.dataset.mm === 'meet') return meeting();
      if (b.dataset.mm === 'fund') return fundSheet();
      if (b.dataset.mm === 'pet') return petSheet();
      return bookSheet();
    });
    C.say('어서 와요, 친구! 마을의 일은 주민 모두가 함께 정해요. 친구도 마을의 한 사람이에요.');
  }

  // ── 마을 회의 ─────────────────────────────────────────────
  function meeting() {
    const s = cv(), A = agendaNow();
    if (s.meet.done) { const w = BUILD[s.meet.win]; return C.tell(`이번 주 회의에서 ${eul(w.name)} 만들기로 정했어요. ${builtState(s.meet) === 2 ? '벌써 광장에 세워졌어요!' : '공사가 곧 시작돼요.'} 다음 주에 새 안건으로 회의가 열려요.`, P.mayor.name); }
    const t = C.T();
    if (t.meet && t.meet.k === C.weekKey() && t.meet.pick && !s.meet.pid) return C.tell('이번 주 회의는 광장 단상에서 이미 했어요. 다음 주에 회관에서 회의가 열려요.', P.mayor.name);
    const lines = [[P.mayor, '지금부터 마을 회의를 시작하겠습니다. 이번 주 안건은 이거예요.'], [P.mayor, A.ask]]
      .concat(A.voices.map(([k, v]) => [folk(k), v]))
      .concat([[P.mayor, tier() ? '좋은 점과 걱정을 모두 들었어요. 이제 한 사람이 한 표씩, 비밀 투표로 정해요.' : '이제 한 사람이 한 표씩 골라요. 정답은 없어요.']]);
    talk(P.mayor, lines, () => vote(A), '투표하러 가요');
  }
  function vote(A) {
    const s = cv();
    C.overlay(`<h2>🗳️ 비밀 투표</h2><p>${A.ask}</p><div class="vl-opts">${A.opts.map((o) => `<button class="vl-opt" data-cvv="${o}"><span class="vl-opt-pic">${C.pic(BUILD[o].art || '', BUILD[o].icon)}</span><b>${BUILD[o].name}</b></button>`).join('')}</div><p class="vl-sub">${tier() ? '누구를 골랐는지 아무도 몰라요. 내 생각대로 골라요.' : '내 생각대로 하나를 골라요.'}</p>`, (e) => {
      const b = e.target.closest('[data-cvv]'); if (!b || s.meet.pick) return;
      C.sfx('letter'); b.classList.add('ok');
      s.meet.pid = A.id; s.meet.pick = b.dataset.cvv;
      // 주민 열한 명의 표(날짜로 정해진다) + 친구의 한 표. 같으면 친구가 고른 쪽
      const tally = {}; A.opts.forEach((o) => { tally[o] = 0; });
      for (let i = 0; i < 11; i++) tally[A.opts[C.hash(`${C.weekKey()}|${A.id}|${i}`) % 3]]++;
      tally[s.meet.pick]++;
      const max = Math.max(...Object.values(tally)), tops = A.opts.filter((o) => tally[o] === max);
      s.meet.tally = tally; s.meet.win = tops.includes(s.meet.pick) ? s.meet.pick : tops[0]; s.meet.d = C.today(); s.meet.done = 1;
      const t = C.T(); t.meet = { k: C.weekKey(), pick: s.meet.pick, win: s.meet.win }; // 광장 단상(예전 회의)도 이번 주에 한 것으로
      t.stat.meet = (t.stat.meet || 0) + 1; C.mon().meet = (C.mon().meet || 0) + 1;
      s.built.push({ p: A.id, o: s.meet.win, d: C.today() }); if (s.built.length > SPOTS.length) s.built.shift();
      count('meet'); first('meet'); C.api.persist();
      C.later(700, () => countSheet(A));
    });
    C.later(300, () => C.say('내 생각대로 하나를 골라요.'));
  }
  function countSheet(A) {
    const s = cv(), T0 = s.meet.tally, total = Object.values(T0).reduce((a, b) => a + b, 0), win = BUILD[s.meet.win], same = s.meet.pick === s.meet.win;
    const bars = A.opts.map((o) => `<div class="cv-bar${o === s.meet.win ? ' win' : ''}"><span>${BUILD[o].icon} ${BUILD[o].name}</span><i style="width:${Math.round((T0[o] / total) * 100)}%"></i><b>${T0[o]}표</b></div>`).join('');
    C.overlay(`<h2>📊 개표</h2><div class="cv-bars">${bars}</div><p>모두 ${total}명이 투표했어요. 가장 많은 표를 받은 <b>${win.name}</b>${bat(win.name) ? '을' : '를'} 만들기로 했어요.</p><p class="vl-sub">${same ? '친구가 고른 것이 뽑혔어요!' : '내 생각과 달라도, 함께 정한 것을 따르는 것이 약속이에요. 다음에 또 의견을 낼 수 있어요.'}</p><button class="big-btn go" data-cvq>다음 ▶</button>`, (e) => {
      if (!e.target.closest('[data-cvq]')) return; C.sfx('tap');
      const Q = tier() === 2 ? { ask: '표를 적게 받은 쪽의 의견은 어떻게 하면 좋을까요?', opts: [['👂', '다음 계획을 세울 때 그 걱정도 함께 살펴요'], ['🙉', '졌으니까 듣지 않아요'], ['🔁', '이길 때까지 다시 투표해요']], why: '다수결로 정하되, 적은 쪽(소수)의 의견도 존중하는 것이 민주주의예요.' }
        : tier() ? { ask: '회의에서 여러 사람의 의견이 다를 때 많이 쓰는 방법은 무엇일까요?', opts: [['✋', '다수결(많은 쪽으로 정하기)'], ['💪', '힘센 사람이 정하기'], ['🎲', '아무나 정하기']], why: '모두가 한 표씩 내고, 많은 쪽으로 정하는 것을 다수결이라고 해요.' }
          : { ask: '다른 사람이 의견을 말할 때 어떻게 할까요?', opts: [['👂', '끝까지 들어요'], ['🗣️', '중간에 끼어들어요'], ['🙈', '딴짓해요']], why: '다른 사람의 말을 끝까지 들어야 서로의 생각을 알 수 있어요.' };
      quiz(P.mayor, '🔔 마을 회의', Q).then((r) => {
        if (r.skip) return;
        stat('manner', r.miss);
        const got = weekStar('meet', MEET_STARS);
        doneSheet('🔔 마을 회의', win.icon, `회의에서 ${eul(win.name)} 만들기로 정했어요. 내일 공사를 시작해서 모레 광장에 세워져요.`, got, `<p class="vl-sub">${win.tip}</p>`);
        badgeCheck();
      });
    });
    C.say(`가장 많은 표를 받은 ${eul(win.name)} 만들기로 했어요.`);
  }
  function weekStar(k, n) { const s = cv(), wk = C.weekKey(); s.n[`w_${k}`] = s.n[`w_${k}`] || ''; if (s.n[`w_${k}`] === wk) return 0; s.n[`w_${k}`] = wk; C.addCoins(n); C.api.persist(); C.hud(); return n; }
  /** 0 공사 전(정한 날) · 1 공사 중(다음 날) · 2 다 지음(그다음 날부터) */
  const builtState = (b) => { const d = C.dayNo(C.today()) - C.dayNo(b.d); return d >= 2 ? 2 : d >= 1 ? 1 : 0; };

  // ── 마을 기금 ─────────────────────────────────────────────
  function fundSheet() {
    const s = cv(), wk = C.weekKey(), myW = s.don.wk[wk] || 0, total = TAX_WEEK + myW;
    let acc = 0; const pie = BUDGET.map((b) => { const a = acc; acc += b[3]; return `${b[4]} ${a}% ${acc}%`; }).join(', ');
    C.overlay(`<h2>🥧 마을 기금</h2><div class="cv-fund"><div class="cv-pie" style="background:conic-gradient(${pie})"></div><ul>${BUDGET.map((b) => `<li><i style="background:${b[4]}"></i>${b[1]} ${b[2]} <b>${b[3]}%</b></li>`).join('')}</ul></div>
      <p class="vl-sub">이번 주 마을 기금: 주민들이 낸 세금 ⭐${TAX_WEEK}${myW ? ` + 친구의 기부 ⭐${myW}` : ''} = ⭐${total}</p>
      <div class="vl-row center"><button class="big-btn" data-fq>🤔 세금은 왜 낼까요?</button><button class="big-btn go" data-fd>💛 기부하기</button>${tier() === 2 ? '<button class="big-btn" data-fb>🧑‍💼 내가 이장님이라면</button>' : ''}</div><p class="vl-sub">기부는 하고 싶을 때만 해요. 안 해도 괜찮아요.</p>`, (e) => {
      if (e.target.closest('[data-fq]')) { C.sfx('tap'); return taxQuiz(); }
      if (e.target.closest('[data-fd]')) { C.sfx('tap'); return donateSheet(); }
      if (e.target.closest('[data-fb]')) { C.sfx('tap'); return budgetGame(); }
    });
    C.say('마을 기금은 주민들이 낸 세금과 기부로 모여요. 동그라미 그림에서 색이 넓을수록 많이 쓰는 곳이에요.');
  }
  function taxQuiz() {
    const Q = tier() === 2 ? { ask: '소방서 · 도로 · 가로등처럼 모두가 함께 쓰는 것을 무엇이라고 할까요? 왜 세금으로 만들까요?', opts: [['🏛️', '공공재 — 한 사람이 다 만들기 어렵고 모두가 쓰니까'], ['🛍️', '내 물건 — 내가 사서 혼자 쓰니까'], ['🎁', '선물 — 그냥 생기니까']], why: '모두가 함께 쓰는 것(공공재)은 모두가 조금씩 낸 세금으로 만들고 지켜요.' }
      : tier() ? { ask: '불이 났을 때 소방관이 오는 데 돈을 내지 않는 까닭은 무엇일까요?', opts: [['🏛️', '주민들이 미리 낸 세금으로 소방서를 운영해서'], ['🆓', '소방관은 돈이 필요 없어서'], ['🎲', '운이 좋아서']], why: '세금은 모두를 위한 일(소방서 · 도로 · 학교)에 쓰여요.' }
        : { ask: '마을 기금(세금)으로 하는 일은 무엇일까요?', opts: [['🛣️', '모두가 다니는 길을 고쳐요'], ['🍭', '내 사탕을 사요'], ['🧸', '내 장난감을 사요']], why: '세금은 나 혼자가 아니라 모두를 위한 일에 써요.' };
    quiz(P.mayor, '🥧 마을 기금', Q).then((r) => { if (r.skip) return; stat('eco', r.miss); count('tax'); C.tell('세금은 모두를 위한 일에 쓰여요. 그래서 바르게 쓰는지 주민들이 함께 살펴요.', P.mayor.name); });
  }
  function donateSheet() {
    const have = C.stars();
    C.overlay(`<h2>💛 마을 기금에 기부하기</h2><p>기부한 별은 이번 주 회의에서 정한 공사와 마을 일에 보태져요.</p><div class="vl-row center">${[1, 3, 5].map((n) => `<button class="big-btn${have >= n ? ' go' : ''}" data-dn="${n}" ${have >= n ? '' : 'disabled'}>⭐ ${n}개</button>`).join('')}</div><p class="vl-sub">가진 별 ⭐${have} · 기부는 하고 싶을 때만 해요. 안 해도 아무 일 없어요.</p><button class="big-btn" data-x>안 할래요</button>`, (e) => {
      const b = e.target.closest('[data-dn]'); if (!b || b.disabled) return;
      const n = +b.dataset.dn;
      C.pay(n, '마을 기금 기부', (ok) => {
        if (!ok) return C.payFail(b);
        const s = cv(), wk = C.weekKey(); s.don.n++; s.don.sum += n; s.don.wk = { [wk]: (s.don.wk[wk] || 0) + n }; count('don'); C.api.persist(); C.hud();
        stat('share', 0);
        C.sfx('fanfare'); C.api.confetti(20);
        C.overlay(`<h2>💛 고마워요!</h2><span class="vl-built">💛</span><p>마을 기금에 ⭐${n}개를 기부했어요. 이번 주 마을 신문에 고마운 마음을 실을게요.</p><button class="big-btn go" data-x>좋아요!</button>`);
        C.say(`마을 기금에 별 ${n}개를 기부했어요. 고마워요, 친구!`);
      });
    });
    C.say('기부는 하고 싶을 때만 해요. 안 해도 괜찮아요.');
  }
  // 10세 이상: 100을 네 곳에 나눈다(10씩). 정답은 없고, 주민들이 반응한다
  function budgetGame() {
    const K = [['road', '🛣️', '길 고치기'], ['fire', '🚒', '소방서'], ['lib', '📚', '도서관'], ['park', '🌳', '공원']];
    const v = { road: 30, fire: 30, lib: 20, park: 20 };
    const draw = () => {
      const sum = Object.values(v).reduce((a, b) => a + b, 0);
      C.overlay(`<h2>🧑‍💼 내가 이장님이라면</h2><p>올해 마을 기금은 ⭐100이에요. 네 곳에 나누어 봐요.</p><div class="cv-bud">${K.map(([k, i, n]) => `<div><span>${i} ${n}</span><button data-bm="${k}">−</button><b>${v[k]}</b><button data-bp="${k}">＋</button></div>`).join('')}</div><p class="${sum === 100 ? 'vl-prize' : 'vl-sub'}">합계 ${sum} / 100 ${sum > 100 ? '— 기금보다 많아요! 줄여요.' : sum < 100 ? `— ${100 - sum} 남았어요.` : '— 딱 맞아요!'}</p><div class="vl-row center"><button class="big-btn${sum === 100 ? ' go' : ''}" data-bok ${sum === 100 ? '' : 'disabled'}>이렇게 정해요</button></div>`, (e) => {
        const m = e.target.closest('[data-bm]'), p = e.target.closest('[data-bp]');
        if (m && v[m.dataset.bm] > 0) { v[m.dataset.bm] -= 10; C.sfx('tap'); return draw(); }
        if (p && v[p.dataset.bp] < 100) { v[p.dataset.bp] += 10; C.sfx('tap'); return draw(); }
        if (e.target.closest('[data-bok]') && sum === 100) {
          C.sfx('good'); const s = cv(); s.bud = Object.assign({}, v, { d: C.today() }); count('bud'); C.api.persist();
          const low = K.filter(([k]) => v[k] === 0), react = [];
          if (v.fire < 20) react.push([folk('gramp'), '소방서 돈이 너무 적으면 불이 났을 때 걱정이구나.']);
          if (v.road >= 40) react.push([folk('farmer'), '길이 좋아지면 수레 끌기가 편하겠어요. 고마워요!']);
          if (v.lib >= 30) react.push([folk('owl'), '도서관에 새 책이 많이 들어오겠네요, 부엉!']);
          if (v.park >= 30) react.push([folk('tori'), '공원이 넓어진다니 신난다!']);
          if (low.length) react.push([folk('gran'), `${low.map((x) => x[2]).join(' · ')}에는 하나도 안 쓰면 그곳을 쓰는 사람들이 서운해할 거예요.`]);
          if (!react.length) react.push([folk('gran'), '골고루 나누었네요. 모두가 조금씩 좋아하겠어요.']);
          react.push([P.mayor, '어느 곳에 더 쓰면 다른 곳에는 덜 쓰게 돼요. 이것을 기회비용이라고 해요. 그래서 예산은 주민의 의견을 듣고 정해요.']);
          talk(P.mayor, react, () => { stat('eco', 0); C.tell('예산 짜기를 해 보았어요. 나라의 예산도 이렇게 의견을 모아 정해요.', P.mayor.name); }, '알겠어요!');
        }
      });
    };
    draw();
    C.say('올해 마을 기금은 별 100개예요. 네 곳에 나누어 봐요.');
  }

  // ── 봉사(별 없음) ─────────────────────────────────────────
  function volSheet() {
    const s = cv();
    C.overlay(`<h2>🦺 봉사 신청</h2><div class="tr-dests">${Object.entries(VOL).map(([k, v]) => `<button class="tr-dest" data-vv="${k}"><i>${v.icon}</i><b>${v.name}</b><em>${s.vol.d[k] === C.today() ? '오늘 했어요 ✅' : s.vol.n[k] ? `${s.vol.n[k]}번 했어요` : '처음이에요'}</em></button>`).join('')}</div><p class="vl-sub">봉사는 대가 없이 이웃을 돕는 일이에요. 별 대신 봉사 시간이 쌓여요(지금 ${s.vol.h || 0}시간).</p>`, (e) => {
      const b = e.target.closest('[data-vv]'); if (!b) return; C.sfx('tap');
      const k = b.dataset.vv;
      if (s.vol.d[k] === C.today()) return C.tell('오늘은 이미 했어요. 내일 또 도와줘요!', P.clerk.name);
      talk(P.clerk, VOL_INTRO[k], () => C.startErrand(volDef(k), 'job'), '할래요');
    });
    C.say('봉사는 대가 없이 이웃을 돕는 일이에요. 어떤 봉사를 해 볼까요?');
  }
  const VOL_INTRO = {
    guard: ['등굣길 교통 지킴이는 아침에 친구들이 안전하게 길을 건너도록 돕는 일이에요.', '조끼를 입고 깃발을 들고 학교 앞으로 가요.'],
    clean: ['광장 청소는 모두가 쓰는 곳을 깨끗하게 하는 일이에요.', '장갑과 집게를 챙겨 분수대 · 우물 · 시장 앞을 돌아요.'],
    books: ['회관 책방 도우미는 돌아온 책을 제자리에 꽂는 일이에요.', '책등의 번호와 글자 차례를 보고 꽂아요.'],
  };
  const M_VEST = { title: '🦺 지킴이 준비', art: 'cv_desk', emoji: '🦺', verb: '하기', steps: ['노란 조끼를 입어요', '깃발을 들어요', '호루라기를 목에 걸어요', '학교 앞 정해진 자리를 확인해요'] };
  const M_CROSS = { title: '🚸 건너기 돕기', art: 'cv_crosswalk', emoji: '🚸', verb: '하기', steps: ['친구들을 노란 발자국 뒤에 서게 해요', '오른쪽 · 왼쪽 · 오른쪽을 살펴요', '차가 멈춘 것을 확인하고 깃발을 들어요', '친구들이 손을 들고 건너요', '모두 건너면 깃발을 내려요'] };
  const M_GLOVE = { title: '🧤 청소 준비', art: 'cv_bins', emoji: '🧤', verb: '하기', steps: ['장갑을 껴요', '집게와 봉투를 들어요', '깨진 유리는 손으로 줍지 않고 어른께 알려요'] };
  const M_SORT = { title: '♻️ 나누어 버리기', art: 'cv_bins', emoji: '♻️', verb: '넣기', steps: ['종이는 종이 통에', '플라스틱 병은 헹군 뒤 플라스틱 통에', '캔은 캔 통에', '남은 음식물은 음식물 통에'] };
  const M_BOOK = { title: '📚 책 꽂기', art: 'cv_shelf', emoji: '📚', verb: '꽂기', steps: ['돌아온 책을 수레에서 꺼내요', '책등의 번호를 읽어요', '같은 번호 칸을 찾아요', '가나다 차례로 끼워 꽂아요', '삐져나온 책을 가지런히 해요'] };
  function volDef(k) {
    const w = { whoName: P.clerk.name };
    if (k === 'guard') return { id: 'cv_guard', g: 'manner', name: VOL.guard.name, icon: '🦺', npc: null, intro: '봉사 접수대에서 조끼를 입고, 학교 앞으로 가서 친구들이 길을 건너도록 도와요.', done: '',
      stages: [
        Object.assign({ k: 'go', at: 'cv_desk', label: '🦺 조끼와 깃발 챙기기', say: '노란 조끼를 입고 깃발을 들었어요. 학교로 가요.', run: (fin) => window.VWork.runMini(M_VEST, fin) }, w),
        Object.assign({ k: 'go', at: 'school', label: '🚸 학교 앞에서 건너기 돕기', say: '친구들이 모두 안전하게 길을 건넜어요. "고마워!"', run: (fin) => window.VWork.runMini(M_CROSS, fin) }, w),
        { k: 'ask', step: U(CH('길을 건너기 전에 어떻게 할까요?', [['👀', '멈추고 오른쪽 · 왼쪽을 살펴요'], ['🏃', '바로 뛰어가요'], ['📱', '휴대전화를 보며 걸어요']], '멈추고, 살피고, 손을 들고 건너요.'),
          CH('초록불이 깜빡일 때 길 앞에 막 왔다면 어떻게 할까요?', [['✋', '다음 초록불을 기다려요'], ['🏃', '뛰어서 건너요'], ['🙈', '눈을 감고 건너요']], '깜빡이는 초록불은 곧 빨간불로 바뀐다는 뜻이에요.'),
          CH('운전하는 사람이 어린이를 잘 못 보는 까닭으로 알맞은 것은 무엇일까요?', [['🚙', '어린이는 키가 작아 차 앞이나 주차된 차 사이에 가려져서'], ['👻', '어린이는 투명해서'], ['🌞', '낮에는 아무도 안 보여서']], '그래서 어린이 보호 구역에서는 차가 천천히 다니고, 어린이는 손을 들어 자기를 보여 줘요.')) },
        Object.assign({ k: 'go', at: 'hall', label: '🏛️ 회관에 조끼 돌려놓기', say: '조끼와 깃발을 제자리에 걸었어요. 봉사 시간이 한 시간 쌓였어요.' }, w),
      ],
      finish: () => volDone('guard') };
    if (k === 'clean') return { id: 'cv_clean', g: 'nature', name: VOL.clean.name, icon: '🧹', npc: null, intro: '장갑과 집게를 챙겨 분수대 · 우물 · 시장 앞을 깨끗하게 해요.', done: '',
      stages: [
        Object.assign({ k: 'go', at: 'cv_desk', label: '🧤 장갑과 집게 챙기기', say: '준비 끝! 분수대로 가요.', run: (fin) => window.VWork.runMini(M_GLOVE, fin) }, w),
        Object.assign({ k: 'go', at: 'site_fountain', alt: 'podium', label: '🧹 분수대 둘레 줍기', say: '분수대 둘레의 과자 봉지와 병뚜껑을 주웠어요.', tool: { art: '', emoji: '🗜️', dig: 0 } }, w),
        Object.assign({ k: 'go', at: 'site_well', alt: 'board', label: '🧹 우물가 줍기', say: '우물가에 떨어진 종이컵을 주웠어요.', tool: { art: '', emoji: '🗜️', dig: 0 } }, w),
        Object.assign({ k: 'go', at: 'market', label: '🧹 시장 앞 줍기', say: '시장 앞의 비닐과 캔을 주웠어요. 봉투가 묵직해요.', tool: { art: '', emoji: '🗜️', dig: 0 } }, w),
        Object.assign({ k: 'go', at: 'hall', label: '♻️ 회관에서 나누어 버리기', say: '주운 것을 종류대로 나누어 버렸어요.', run: (fin) => window.VWork.runMini(M_SORT, fin) }, w),
        { k: 'ask', step: U(CH('길에 쓰레기가 떨어져 있으면 어떻게 할까요?', [['🗑️', '주워서 쓰레기통에 넣어요'], ['🦶', '발로 차요'], ['🙈', '못 본 척해요']], '내가 버린 게 아니어도 주우면 모두가 기분 좋아요.'),
          CH('플라스틱 병을 헹구어 버리는 까닭은 무엇일까요?', [['♻️', '깨끗해야 녹여서 새 물건으로 다시 만들 수 있어서'], ['💧', '물을 버리려고'], ['🎨', '색을 바꾸려고']], '음식물이 묻어 있으면 다시 쓰기 어려워요.'),
          RD('바다에 떠다니는 쓰레기의 많은 부분은 땅에서 버려진 것이 비 · 바람 · 강물을 타고 흘러간 거예요. 플라스틱은 아주 오래 썩지 않고 잘게 부서져 물고기 몸속에도 들어가요.', '땅에서 버린 쓰레기가 바다까지 가는 까닭은 무엇일까요?', [['🌧️', '비와 강물을 타고 흘러가서'], ['🐦', '새가 모두 가져가서'], ['🧲', '바다가 끌어당겨서']], '그래서 땅에서부터 쓰레기를 줄이고 바르게 버려야 해요.')) },
      ],
      finish: () => volDone('clean') };
    return { id: 'cv_books', g: 'ko', name: VOL.books.name, icon: '📚', npc: null, intro: '회관 책방에서 돌아온 책을 번호와 가나다 차례대로 꽂아요.', done: '',
      stages: [
        Object.assign({ k: 'go', at: 'cv_shelf', label: '📚 책 꽂기', say: '돌아온 책을 모두 제자리에 꽂았어요.', run: (fin) => window.VWork.runMini(M_BOOK, fin) }, w),
        { k: 'ask', step: U(O('가나다 차례대로 놓아요.', [['🐻', '곰'], ['🦆', '오리'], ['🐯', '호랑이']]),
          O('책 번호가 작은 것부터 놓아요.', [['📕', '300'], ['📗', '470'], ['📘', '813']]),
          RD('도서관 책에는 주제마다 번호가 있어요. 400번대는 자연 과학, 800번대는 문학(동화 · 시)이에요. 같은 주제의 책이 한곳에 모여 있어서 찾기 쉬워요.', '동화책은 몇 번대 칸에서 찾을까요?', [['📖', '800번대'], ['🔬', '400번대'], ['🧮', '100번대']], '번호를 알면 큰 도서관에서도 책을 금방 찾아요.')) },
        Object.assign({ k: 'go', at: 'cv_clerk', label: '🙋 회관 언니에게 알리기', say: '"고마워요! 덕분에 책방이 깔끔해졌어요."' }, w),
      ],
      finish: () => volDone('books') };
  }
  function volDone(k) {
    const s = cv(); s.vol.n[k] = (s.vol.n[k] || 0) + 1; s.vol.d[k] = C.today(); s.vol.h = (s.vol.h || 0) + VOL[k].hours; count('vol');
    first(`vol_${k}`); C.api.persist();
    C.T().stat.eco.shared = (C.T().stat.eco.shared || 0) + 1;
    doneSheet(`${VOL[k].icon} ${VOL[k].name}`, '💛', `봉사를 마쳤어요. 봉사 시간이 ${s.vol.h}시간이 되었어요. 대가를 바라지 않고 돕는 마음이 마을을 따뜻하게 해요.`, 0, `<p class="vl-sub">봉사는 별이 없어요. 대신 마을 신문에 친구의 이름이 실려요.</p>`, true);
    badgeCheck();
  }

  // ── 청원 ───────────────────────────────────────────────────
  const petAnswerNew = () => { const p = cv().pet; return !!(p.d && p.d !== C.today() && !p.ans); };
  function petSheet() {
    const s = cv(), p = s.pet;
    if (petAnswerNew()) return petAnswer();
    if (p.d) return C.tell(p.ans ? `이번 주 청원에는 답이 왔어요: ${PROBLEMS.find((x) => x.id === p.pid).fix} 다음 주에 또 청원을 낼 수 있어요.` : '이장님께 청원을 냈어요. 내일 게시판에 답이 붙어요.', P.mayor.name);
    if (p.pid) return C.tell(`서명을 ${p.sig.length}명에게 받았어요. ${3 - p.sig.length}명 더 받으러 가요. 별표가 뜬 주민에게 가요.`, P.mayor.name);
    C.overlay(`<h2>📌 청원 게시판</h2><p>마을에서 고쳤으면 하는 것을 하나 골라요.</p><div class="tr-dests">${PROBLEMS.map((x) => `<button class="tr-dest" data-pp="${x.id}"><i>${x.icon}</i><b>${x.what}</b></button>`).join('')}</div><p class="vl-sub">청원은 주민이 마을에 바라는 것을 글로 정리해 알리는 거예요.</p>`, (e) => {
      const b = e.target.closest('[data-pp]'); if (!b) return; C.sfx('tap');
      petWrite(PROBLEMS.find((x) => x.id === b.dataset.pp));
    });
    C.say('마을에서 고쳤으면 하는 것을 하나 골라요.');
  }
  function petWrite(X) {
    let why = null, want = null;
    const draw = () => {
      C.overlay(`<h2>✍️ 청원서 쓰기</h2><div class="cv-pet"><p><b>무엇이 문제인가요?</b> ${X.icon} ${X.what}</p>
        <p><b>왜 문제인가요?</b></p><div class="vl-row center">${X.why.map((w, i) => `<button class="big-btn${why === i ? ' go' : ''}" data-pw="${i}">${w[0]} ${w[1]}</button>`).join('')}</div>
        <p><b>무엇을 바라나요?</b></p><div class="vl-row center">${X.want.map((w, i) => `<button class="big-btn${want === i ? ' go' : ''}" data-pn="${i}">${w[0]} ${w[1]}</button>`).join('')}</div></div>
        <div class="vl-row center"><button class="big-btn${why != null && want != null ? ' go' : ''}" data-pok ${why != null && want != null ? '' : 'disabled'}>다 썼어요</button></div>`, (e) => {
        const a = e.target.closest('[data-pw]'), n = e.target.closest('[data-pn]');
        if (a) { why = +a.dataset.pw; C.sfx('tap'); return draw(); }
        if (n) { want = +n.dataset.pn; C.sfx('tap'); return draw(); }
        if (!e.target.closest('[data-pok]') || why == null || want == null) return;
        if (want === 1) { C.sfx('pop'); return C.tell(tier() ? '그렇게 하면 그것을 쓰는 다른 이웃이 곤란해져요. 문제를 고치면서 모두가 함께 쓸 수 있는 방법을 골라 봐요.' : '그러면 다른 친구들이 쓸 수 없어요. 고치는 방법을 골라 봐요.', P.mayor.name); }
        C.sfx('letter');
        const s = cv(); s.pet = { k: C.weekKey(), pid: X.id, why, want, sig: [] }; C.api.persist();
        const tip = tier() === 2 ? '좋은 청원에는 문제(사실) · 까닭 · 바라는 것이 분명하게 들어가요. "싫어요"보다 "누가 어떻게 위험한지"를 쓰면 더 잘 전해져요.' : '청원서를 다 썼어요. 이제 주민 세 분께 서명을 받아요.';
        talk(P.mayor, [tip, '주민 세 분께 서명을 받아 오면 이장님이 꼭 살펴볼게요.'], () => C.startErrand(sigDef(), 'job'), '서명 받으러 가요');
      });
    };
    draw();
    C.say('왜 문제인지, 무엇을 바라는지 골라요.');
  }
  const SIGNERS = ['gran', 'gramp', 'tori', 'baker', 'farmer', 'owl'];
  function sigDef() {
    const s = cv(), X = PROBLEMS.find((x) => x.id === s.pet.pid), who = [0, 1, 2].map((i) => SIGNERS[(C.hash(`${C.weekKey()}|sig`) + i * 2) % SIGNERS.length]);
    return { id: 'cv_sig', g: 'share', name: '청원 서명 받기', icon: '✍️', npc: null, intro: `"${X.what}" 청원에 주민 세 분의 서명을 받아요.`, done: '',
      stages: who.map((k) => ({ k: 'go', at: `npc_${k}`, label: `✍️ ${FOLKN(k)}께 서명 받기`, say: `${FOLKN(k)}: "나도 그렇게 생각해요. 여기 이름을 쓸게요."`, whoName: FOLKN(k), run: (fin) => { cv().pet.sig.push(k); C.api.persist(); fin(); } }))
        .concat([{ k: 'go', at: 'cv_mayor', label: '📮 이장님께 청원서 내기', say: '"서명을 셋이나 받아 왔구나. 꼼꼼히 살펴보고 내일 게시판에 답을 붙일게요."', whoName: P.mayor.name }]),
      finish: () => {
        const p = cv().pet; p.d = C.today(); count('pet'); first('pet'); C.api.persist();
        const got = weekStar('pet', PET_STARS); stat('share', 0);
        doneSheet('📮 청원을 냈어요', '📮', '청원서를 이장님께 냈어요. 내일 청원 게시판에 답이 붙어요.', got);
        badgeCheck();
      } };
  }
  function petAnswer() {
    const p = cv().pet, X = PROBLEMS.find((x) => x.id === p.pid);
    p.ans = C.today(); C.api.persist(); C.refresh();
    talk(P.mayor, [`친구가 낸 "${X.what}" 청원의 답이에요.`, `${X.fix}`, '주민 한 사람의 목소리가 마을을 바꾸었어요. 고마워요, 친구!'], () => {
      C.sfx('fanfare'); C.api.confetti(30);
      const Q = tier() ? { ask: '청원이 받아들여지려면 무엇이 가장 중요할까요?', opts: [['📋', '무엇이 문제이고 왜 고쳐야 하는지 분명히 알리기'], ['📢', '아주 큰 소리로 떼쓰기'], ['🎁', '이장님께 선물 드리기']], why: '까닭이 분명하고 여러 사람이 공감하면 마을이 귀 기울여요.' }
        : { ask: '마을에 고쳤으면 하는 것이 있으면 어떻게 할까요?', opts: [['📌', '어른이나 이장님께 알리고 함께 방법을 찾아요'], ['😤', '혼자 화를 내요'], ['🙈', '그냥 참아요']], why: '알려야 고칠 수 있어요.' };
      quiz(P.mayor, '📌 청원', Q).then((r) => { if (!r.skip) stat('manner', r.miss); });
    }, '좋아요!');
  }

  // ── 마을 신문(한 주에 한 번) ──────────────────────────────
  function newsSheet() {
    const s = cv(), t = C.T(), name = C.api.name ? C.api.name() : '친구', wk = C.weekKey(), A = agendaNow();
    const items = [];
    if (s.meet.done) items.push(['🔔', '마을 회의', `"${A.ask.replace(/\s*무엇.*$/, '')}" 안건으로 회의가 열려, ${s.meet.tally ? Object.values(s.meet.tally).reduce((a, b) => a + b, 0) : 12}명이 투표한 끝에 ${eul(BUILD[s.meet.win].name)} 만들기로 했다. ${name}도 한 표를 보탰다.`]);
    else items.push(['🔔', '마을 회의 예고', `이번 주 안건은 "${A.ask}" 회관에서 의견을 들려 달라.`]);
    s.built.filter((b) => builtState(b) === 2).slice(-2).forEach((b) => items.push([BUILD[b.o].icon, '공사 소식', `광장에 ${BUILD[b.o].name}${bat(BUILD[b.o].name) ? '이' : '가'} 세워졌다. ${BUILD[b.o].tip}`]));
    if (Object.keys(s.vol.n).length) items.push(['🦺', '고마운 이웃', `${name}의 봉사 시간이 ${s.vol.h}시간이 되었다. ${Object.keys(s.vol.n).map((k) => VOL[k].name).join(' · ')}에 힘을 보탰다.`]);
    if (s.pet.pid) { const X = PROBLEMS.find((x) => x.id === s.pet.pid); items.push(['📌', '청원', s.pet.ans ? `"${X.what}" 청원이 받아들여졌다. ${X.fix}` : `"${X.what}" 청원이 올라왔다. 주민 ${s.pet.sig.length}명이 서명했다.`]); }
    if (s.don.wk[wk]) items.push(['💛', '기부 감사', `${name}${bat(name) ? '이' : '가'} 마을 기금에 별 ${s.don.wk[wk]}개를 기부했다. 회의에서 정한 공사에 보태진다.`]);
    const sea = t.sf && t.sf.n ? Object.values(t.sf.n).reduce((a, b) => a + b, 0) : 0, hn = t.hn && t.hn.n ? Object.values(t.hn.n).reduce((a, b) => a + b, 0) : 0;
    if (sea || hn) items.push(['🌊', '마을 사람들', `${sea ? `바닷가 체험 ${sea}번` : ''}${sea && hn ? ', ' : ''}${hn ? `전통 마을 체험 ${hn}번` : ''}. 마을이 날마다 활기차다.`]);
    items.push(['☀️', '알림', C.season() === 'winter' ? '눈길이 미끄럽다. 걸을 때 주머니에서 손을 빼자.' : C.season() === 'summer' ? '더운 날에는 물을 자주 마시고 그늘에서 쉬자.' : '산책하기 좋은 철이다. 쓰레기는 되가져가자.']);
    C.overlay(`<h2>🗞️ 마을 신문</h2><div class="cv-paper"><h3>히어로 마을 소식 <small>${+wk.slice(5, 7)}월 ${+wk.slice(8)}일 주</small></h3>${items.map(([i, h, b]) => `<article><b>${i} ${h}</b><p>${b}</p></article>`).join('')}</div><div class="vl-row center">${tier() ? '<button class="big-btn" data-nq>🧐 사실과 의견</button>' : ''}<button class="big-btn go" data-x>다 읽었어요</button></div>`, (e) => {
      if (e.target.closest('[data-nq]')) { C.sfx('tap'); quiz(P.clerk, '🗞️ 마을 신문', { ask: '다음 가운데 "의견"은 무엇일까요?', opts: [['💭', '광장의 새 의자는 정말 멋지다'], ['📏', '광장에 의자가 세워졌다'], ['🔢', '12명이 투표했다']], why: '사실은 확인할 수 있는 일이고, 의견은 사람마다 다를 수 있는 생각이에요. 신문은 사실과 의견을 나누어 읽어요.' }).then((r) => { if (!r.skip) stat('ko', r.miss); }); }
    });
    if (!s.news.read) { s.news.read = 1; count('news'); first('news'); C.api.persist(); C.refresh(); badgeCheck(); }
    C.say(`이번 주 마을 신문이에요. ${items[0][2]}`);
  }

  function civicN() { const s = cv(); return (s.first.meet ? 1 : 0) + (s.first.pet ? 1 : 0) + Object.keys(VOL).filter((k) => s.vol.n[k]).length + (s.first.news ? 1 : 0); }
  function bookSheet() {
    const s = cv(), rows = [['🔔', '마을 회의', s.first.meet], ['📌', '청원', s.first.pet]].concat(Object.entries(VOL).map(([k, v]) => [v.icon, v.name, s.vol.n[k]]), [['🗞️', '마을 신문 읽기', s.first.news]]);
    C.overlay(`<h2>📒 시민 수첩</h2><div class="tr-safe">${rows.map((x) => `<div class="${x[2] ? 'ok' : ''}"><i>${x[0]}</i><b>${x[1]}</b><em>${x[2] ? '✅' : '아직'}</em></div>`).join('')}</div><p class="vl-sub">봉사 시간 ${s.vol.h || 0}시간 · 기부 ${s.don.n}번 · 마을에 세운 것 ${s.built.filter((b) => builtState(b) === 2).length}가지</p><p class="${s.badge ? 'vl-prize' : 'vl-sub'}">${s.badge ? '🏅 시민 배지를 받았어요!' : `여섯 가지를 모두 해 보면 시민 배지와 ⭐ ${BADGE_STARS}개를 받아요.`}</p><button class="big-btn go" data-x>알겠어요!</button>`);
    C.say(s.badge ? '시민 배지를 받았어요!' : '여섯 가지를 모두 해 보면 시민 배지를 받아요.');
  }

  // ── village.js 와 잇기 ─────────────────────────────────────
  const HALL = [2080, 400];
  const areas = { hall: area }, START = { hall: [800, RH - 120] }, NAMES = { hall: '마을 회관' }, ICONS = { hall: '🏛️' };
  const areaEnts = () => ents();
  function patchArea(id, a) {
    if (id !== 'village') return a;
    const keep = [[HALL[0], HALL[1], 230]].concat(cv().built.map((b, i) => [SPOTS[i][0], SPOTS[i][1], 110]));
    a.rev += `c${cv().built.map((b) => `${b.o}${builtState(b)}`).join('')}`;
    a.deco = (a.deco || []).filter((d) => d.glow || keep.every(([x, y, r]) => Math.hypot(d.x - x, (d.y - y) * 1.4) > r));
    return a;
  }
  function patchEnts(a, out) {
    if (a !== 'village') return out;
    const s = cv();
    out.push(C.art('cv_hall', HALL[0], HALL[1], 290, { id: 'hall', name: '마을 회관', nameSize: 17, emoji: '🏛️', nameBg: 'rgba(255,244,214,.96)', col: { box: [230, 40] }, badge: C.errand() ? null : !s.meet.done ? '🔔' : petAnswerNew() ? '📮' : !s.news.read ? '🗞️' : null, label: '🏛️ 마을 회관 들어가기', act: () => { C.sfx('good'); C.travel('hall'); } }));
    const pod = out.find((x) => x.id === 'podium');
    if (pod) Object.assign(pod, { label: '🔔 마을 회의(회관으로)', badge: null, act: () => { C.sfx('good'); C.travel('hall'); } });
    s.built.forEach((b, i) => {
      const B = BUILD[b.o], st = builtState(b), [x, y] = SPOTS[i];
      if (st === 0) return;
      if (st === 1) { out.push(C.art('cv_work', x, y, 110, { id: `cvb_${i}`, name: `${B.name} 공사 중`, nameSize: 15, emoji: '🚧', col: { r: 30 }, label: '🚧 공사 구경하기', act: () => { C.sfx('pop'); C.tell(`회의에서 정한 ${B.name} 공사 중이에요. 내일이면 다 지어져요. 공사하는 곳 가까이 가지 않아요.`); } })); return; }
      const src = B.ep ? C.esrc(B.src) : null;
      const e = src ? { id: `cvb_${i}`, x, y, h: B.h, src, col: B.flat ? null : { r: 22 }, name: B.name, nameSize: 15, emoji: B.icon, glow: B.glow, glowY: B.glow ? 0.86 : undefined, label: `${B.icon} ${B.name} 보기`, act: () => { C.sfx('pop'); C.tell(`마을 회의에서 정해서 만든 ${B.name}${bat(B.name) ? '이에요' : '예요'}. ${B.tip}`); } }
        : C.art(B.art, x, y, B.h, { id: `cvb_${i}`, name: B.name, nameSize: 15, emoji: B.icon, noShadow: B.flat ? 1 : 0, col: B.flat ? null : { r: 22 }, glow: B.glow, glowY: B.glow ? 0.86 : undefined, label: `${B.icon} ${B.name} 보기`, act: () => { C.sfx('pop'); C.tell(`마을 회의에서 정해서 만든 ${B.name}${bat(B.name) ? '이에요' : '예요'}. ${B.tip}`); } });
      out.push(e);
    });
    return out;
  }
  const areaOf = (id) => (typeof id !== 'string' ? null : id === 'hall' || id.startsWith('cvb_') ? 'village' : id.startsWith('cv_') ? 'hall' : null);
  function route(want, a) {
    if (a === 'hall' && want !== 'hall') return 'cv_door';
    if (want === 'hall' && a === 'village') return 'hall';
    return null;
  }
  function arrived() { if (C.errand()) return; const s = cv(); C.tell(!s.meet.done ? '마을 회관에 왔어요! 이번 주 마을 회의가 열려요. 단상으로 가 봐요.' : petAnswerNew() ? '청원 게시판에 답이 붙었어요! 이장님께 가 봐요.' : '마을 회관이에요. 회의 · 기금 · 봉사 · 청원 · 신문을 볼 수 있어요.'); }
  const mapSpots = (a) => (a === 'hall' ? [['cv_podium', '🔔', '회의'], ['cv_mayor', '🧑‍💼', '이장님'], ['cv_fund', '🥧', '기금'], ['cv_pet', '📌', '청원'], ['cv_news', '🗞️', '신문'], ['cv_desk', '🦺', '봉사'], ['cv_door', '🏡', '마을']] : a === 'village' ? [['hall', '🏛️', '마을 회관']] : []);
  const chips = (a) => (a === 'hall' ? `<button class="vw-chip" data-wc="xcvbook">📒 시민 수첩 ${civicN()}/6</button>` : '');
  function chipTap(k) { if (k === 'xcvbook') { C.sfx('tap'); bookSheet(); return true; } return false; }
  const sig = () => { if (!C) return ''; const s = C.T().cv || {}; return `${s.badge ? 1 : 0}${s.meet && s.meet.done ? 1 : 0}${(s.built || []).map((b) => builtState(b)).join('')}${s.pet ? `${s.pet.d ? 1 : 0}${s.pet.ans ? 1 : 0}` : ''}${s.news && s.news.read ? 1 : 0}`; };
  /** 목표 카드에 더할 길(처음 해 보는 시민 활동은 마을 점수 1점) */
  function goalWays() {
    if (!C) return [];
    const s = cv(), out = [];
    if (!s.first.meet) out.push({ k: 'civic', icon: '🔔', head: '마을 회의 하기', text: '마을 회관에서 마을 회의 하기', sub: '안건을 듣고 한 표를 내요', pts: 1, at: 'hall' });
    if (!s.first.pet) out.push({ k: 'civic', icon: '📌', head: '청원 내기', text: '마을 회관 청원 게시판에 청원 내기', sub: '마을에서 본 문제를 알려요', pts: 1, at: 'hall' });
    const v = Object.keys(VOL).filter((k) => !s.first[`vol_${k}`]);
    if (v.length) out.push({ k: 'civic', icon: '🦺', head: '봉사하기', text: '마을 회관 봉사 접수대에서 봉사하기', sub: `해 보지 않은 봉사 ${v.length}가지`, pts: 1, at: 'hall' });
    return out;
  }
  /** 마을 점수: 처음 해 본 회의 · 청원 · 봉사(세 가지) — 다섯 점까지 */
  const points = (t) => { const f = (t.cv && t.cv.first) || {}; return ['meet', 'pet', 'vol_guard', 'vol_clean', 'vol_books'].filter((k) => f[k]).length; };
  function parentHtml() {
    const s = cv(), n = s.n;
    return `<section><h3>마을 운영 참여(사회 · 경제 · 도덕)</h3><dl class="vp-facts"><div><dt>사회 — 마을 회의</dt><dd>${n.meet || 0}번 투표 · 마을에 세운 것 ${s.built.filter((b) => builtState(b) === 2).map((b) => BUILD[b.o].name).join(' · ') || '아직 없음'}</dd></div><div><dt>사회 — 청원</dt><dd>${n.pet || 0}번 ${s.pet.pid ? `(이번 주: ${PROBLEMS.find((x) => x.id === s.pet.pid).what}${s.pet.ans ? ' → 받아들여짐' : ''})` : ''}</dd></div><div><dt>경제 — 마을 기금</dt><dd>세금 이야기 ${n.tax || 0}번 · 예산 짜기 ${n.bud || 0}번 · 기부 ${s.don.n}번(모두 별 ${s.don.sum}개, 스스로 원할 때만)</dd></div><div><dt>도덕 — 봉사</dt><dd>${s.vol.h || 0}시간 · ${Object.entries(VOL).map(([k, v]) => `${v.name} ${s.vol.n[k] || 0}번`).join(' · ')}</dd></div><div><dt>마을 신문</dt><dd>${n.news || 0}주 읽음</dd></div><div><dt>시민 배지</dt><dd>${s.badge ? `받음(${s.badge})` : `${civicN()}/6`}</dd></div></dl>
      <p class="vp-note">광장 위쪽 '마을 회관'에서 한 주에 한 번 마을 회의(안건 · 주민 의견 · 비밀 투표 · 개표)를 하고, 정한 것은 다음 날 공사를 거쳐 그다음 날 광장 둘레에 실제로 세워집니다. 마을 기금은 원그래프로 세금이 쓰이는 곳을 보여 주며, 기부는 아이가 원할 때만 할 수 있고 점수 · 보상과 관계없습니다. 봉사(교통 지킴이 · 광장 청소 · 책방 도우미)는 별이 없고 봉사 시간만 쌓입니다. 청원은 문제 · 까닭 · 바라는 것을 정리해 주민 세 명의 서명을 받아 내면 다음 날 답이 붙습니다. 마을 신문은 아이가 그 주에 한 일을 기사로 보여 줍니다. 8세부터 다수결과 소수 의견, 공공재와 세금, 사실과 의견, 10세부터 예산 나누기와 기회비용이 나옵니다. 별은 회의 · 청원이 한 주에 한 번 5개씩, 시민 배지 한 번 15개입니다.</p></section>`;
  }
  function lines() {
    const out = [], stp = (s) => { if (!s) return; out.push(s.ask, s.why, s.read); (s.opts || []).forEach((c) => out.push(c[1])); (s.cards || []).forEach((c) => out.push(c[1])); if (s.up) s.up.forEach(stp); };
    const defs = Object.keys(VOL).map(volDef);
    SIGNERS.forEach((k) => out.push(`${FOLKN(k)}: "나도 그렇게 생각해요. 여기 이름을 쓸게요."`, `${FOLKN(k)}께 서명 받기`));
    PROBLEMS.forEach((X) => out.push(`"${X.what}" 청원에 주민 세 분의 서명을 받아요.`));
    out.push('"서명을 셋이나 받아 왔구나. 꼼꼼히 살펴보고 내일 게시판에 답을 붙일게요."', '이장님께 청원서 내기');
    defs.forEach((d) => { out.push(d.intro); d.stages.forEach((st) => { if (st.k === 'go') { out.push(st.say); out.push(st.label.replace(/^\S+\s/, '')); } else stp(st.step); }); });
    [M_VEST, M_CROSS, M_GLOVE, M_SORT, M_BOOK].forEach((m) => m.steps.forEach((x) => out.push(x)));
    AGENDA.forEach((A) => { out.push(A.ask); A.voices.forEach((v) => out.push(v[1])); });
    Object.values(BUILD).forEach((B) => { out.push(B.tip, `가장 많은 표를 받은 ${eul(B.name)} 만들기로 했어요.`, `회의에서 ${eul(B.name)} 만들기로 정했어요. 내일 공사를 시작해서 모레 광장에 세워져요.`, `마을 회의에서 정해서 만든 ${B.name}${bat(B.name) ? '이에요' : '예요'}. ${B.tip}`); });
    PROBLEMS.forEach((X) => { out.push(X.what, X.fix, `친구가 낸 "${X.what}" 청원의 답이에요.`); X.why.concat(X.want).forEach((w) => out.push(w[1])); });
    Object.values(VOL_INTRO).forEach((l) => l.forEach((x) => out.push(x)));
    [1, 3, 5].forEach((n) => out.push(`마을 기금에 별 ${n}개를 기부했어요. 고마워요, 친구!`));
    out.push('지금부터 마을 회의를 시작하겠습니다. 이번 주 안건은 이거예요.', '좋은 점과 걱정을 모두 들었어요. 이제 한 사람이 한 표씩, 비밀 투표로 정해요.', '이제 한 사람이 한 표씩 골라요. 정답은 없어요.', '내 생각대로 하나를 골라요.',
      '어서 와요, 친구! 마을의 일은 주민 모두가 함께 정해요. 친구도 마을의 한 사람이에요.', '마을 기금은 주민들이 낸 세금과 기부로 모여요. 동그라미 그림에서 색이 넓을수록 많이 쓰는 곳이에요.', '기부는 하고 싶을 때만 해요. 안 해도 괜찮아요.',
      '세금은 모두를 위한 일에 쓰여요. 그래서 바르게 쓰는지 주민들이 함께 살펴요.', '올해 마을 기금은 별 100개예요. 네 곳에 나누어 봐요.', '예산 짜기를 해 보았어요. 나라의 예산도 이렇게 의견을 모아 정해요.',
      '소방서 돈이 너무 적으면 불이 났을 때 걱정이구나.', '길이 좋아지면 수레 끌기가 편하겠어요. 고마워요!', '도서관에 새 책이 많이 들어오겠네요, 부엉!', '공원이 넓어진다니 신난다!', '골고루 나누었네요. 모두가 조금씩 좋아하겠어요.',
      '어느 곳에 더 쓰면 다른 곳에는 덜 쓰게 돼요. 이것을 기회비용이라고 해요. 그래서 예산은 주민의 의견을 듣고 정해요.', '봉사는 대가 없이 이웃을 돕는 일이에요. 어떤 봉사를 해 볼까요?', '오늘은 이미 했어요. 내일 또 도와줘요!',
      '마을에서 고쳤으면 하는 것을 하나 골라요.', '왜 문제인지, 무엇을 바라는지 골라요.', '좋은 청원에는 문제(사실) · 까닭 · 바라는 것이 분명하게 들어가요. "싫어요"보다 "누가 어떻게 위험한지"를 쓰면 더 잘 전해져요.', '청원서를 다 썼어요. 이제 주민 세 분께 서명을 받아요.', '주민 세 분께 서명을 받아 오면 이장님이 꼭 살펴볼게요.',
      '그렇게 하면 그것을 쓰는 다른 이웃이 곤란해져요. 문제를 고치면서 모두가 함께 쓸 수 있는 방법을 골라 봐요.', '그러면 다른 친구들이 쓸 수 없어요. 고치는 방법을 골라 봐요.', '청원서를 이장님께 냈어요. 내일 청원 게시판에 답이 붙어요.', '주민 한 사람의 목소리가 마을을 바꾸었어요. 고마워요, 친구!',
      '시민 배지를 받았어요! 친구는 마을을 함께 꾸려 가는 시민이에요.', '시민 배지를 받았어요!', '여섯 가지를 모두 해 보면 시민 배지를 받아요.', '회의 때는 주민들이 여기에 앉아요. 다른 사람이 말할 때는 끝까지 들어요.', '주민들이 함께 쓰는 책방이에요. 책은 빌려 읽고 제자리에 돌려놓아요.',
      '마을 회관에 왔어요! 이번 주 마을 회의가 열려요. 단상으로 가 봐요.', '청원 게시판에 답이 붙었어요! 이장님께 가 봐요.', '마을 회관이에요. 회의 · 기금 · 봉사 · 청원 · 신문을 볼 수 있어요.', '이번 주 회의는 광장 단상에서 이미 했어요. 다음 주에 회관에서 회의가 열려요.');
    return out.filter((x) => x && typeof x === 'string' && !/\{/.test(x));
  }
  function init(ctx) { C = ctx; }
  (window.VillageExt = window.VillageExt || []).push({ key: 'civic', init, areas, START, NAMES, ICONS, areaEnts, patchArea, patchEnts, areaOf, route, arrived, mapSpots, chips, chipTap, sig, parentHtml, lines, goalWays, points });
  window.VCivic = { AGENDA, BUILD, BUDGET, VOL, PROBLEMS, SPOTS, HALL, data: () => cv(), agendaNow, builtState, _meet: meeting, _vote: vote, _fund: fundSheet, _donate: donateSheet, _budget: budgetGame, _vol: volSheet, _volDef: volDef, _pet: petSheet, _petWrite: petWrite, _sigDef: sigDef, _petAnswer: petAnswer, _news: newsSheet, _book: bookSheet };
})();
