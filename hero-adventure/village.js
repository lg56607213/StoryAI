/* 히어로 마을 — 배우고, 기르고, 만들고, 팔고, 모아서 마을을 키운다.
   내용(작물·동물·부탁·마을 일·이야기·가구·교육 목표)은 village_data.js 에 있고, 여기는 그것을 돌리는 틀이다.
   화면은 #town 하나다. 마을(home)은 걸어 다니는 넓은 땅이고(world.js 가 그리고, 지도는 world_data.js),
   건물에 들어가거나 주민에게 말을 걸면 #townBody 에 그 안(view)을 그린다. ← 는 한 단계 위로, 마을에서는 대기실로 돌아간다.
   보는 곳(view): home 걸어 다니는 마을·농장 · ranch 헛간(동물 데려오기) · craft 빵집(공방) · market 시장 · bank 저금통 · store 창고
                 · jobs 마을 일 · quest/task 하는 중 · mail 우편함 · room 우리 집 · book 도감 · tales/tale 지혜 이야기 · card 자랑 카드
   농사는 차례대로 한다: 밭 갈기 → 씨앗 심기(낱말) → 물 주기 → 밤마다 자람(젖은 날만) → 거두기(세기) → 바구니 → 창고 → 시장.

   지키는 약속(바꾸지 말 것):
   · 돈은 별 하나뿐이다(예전 코인은 1:1 로 별이 되었다 — game.js normalize). 마을에서 번 별은 모은 별(save.stars)에 쌓이고, 살 때는 언제나 api.spendStars(모은 별 먼저, 모자라면 충전 별)를 거친다.
   · 오래 안 와도 잃는 것이 없다. 작물은 시들지 않고(물이 마르면 자라기를 멈추고 기다릴 뿐) 동물은 아프지 않으며, 저금은 벌점 없이 넣고 뺀다. 연속 출석 보상도 없다.
   · 뽑기·순위·광고·바깥 링크·돈(원) 표시가 없다. 틀려도 벌이 없고 까닭을 알려 주고 다시 한다.
   · 배우는 단계는 건너뛸 수 없다. 보호자가 고른 교육 목표 쪽 부탁이 더 자주 나온다.
   하는 말은 기기의 말하기(TTS)로 읽는다. 녹음할 글은 lines() 가 모아 준다(tools/dump_lines.js). */
(function () {
  'use strict';
  const D = window.VillageData;
  const { EDU, AGES, NPCS, CROPS, ANIMALS, PRODUCTS, RECIPES, GOALS, SITES, LEVELS, SLOTS, FURN, REQUESTS, QUESTS, TALES } = D;
  const LF = window.VillageLife;
  const PGM = window.Playground; // 놀이터(playground.js)
  const ST = window.Street; // 상점 거리 · 내 가게 · 기부(street.js)
  const G = window.Grow; // 나이대에 따른 깊이 · 할 일 수첩 · 프로젝트(grow.js)
  const FR = window.Forest;      // 큰 숲(forest.js): 숲길 · 버섯·열매·나물 · 동물 · 계곡 · 캠핑 · 숲 약속
  const BD = window.Buddy;       // 단짝 돌보기(buddy.js): 내 캐릭터가 직접 돌보기 · 본 대로 자라기 · 이웃이 된 단짝
  const HM = window.HomeLife;    // 우리 집(home.js): 걸어 다니는 집 안 · 꾸미기 · 집 밖
  const { JOBS, STORIES, MEETING, FRIEND, FIRMS, GOODS, CONTRACTS, COLLECT, EXHIBITS, SEASONS, FESTIVALS, ROOMS, ROOM_SLOTS, ROOM_FURN, WORK_WORDS, WORK_ABOUT } = LF;
  const $ = (s) => document.querySelector(s);
  let api = null; // game.js 가 넘겨주는 것: save() persist() hush() speak() S FX confetti go today() name() screen() bindHold()
  const S = () => api.S, FX = () => api.FX;

  // ── 정해 둔 것 ────────────────────────────────────────────
  const START_COINS = 30;   // 처음 받는 별
  const QUEST_STARS = 30;   // 마을 일을 처음 끝냈을 때만 주는 별
  const WEEK_STARS = 50;    // 주간 목표를 채웠을 때 한 주에 한 번 주는 별
  const WEEK_NEED = 5;      // 주간 목표: 부탁 다섯 가지
  const DAY_REQ = 3;        // 하루 부탁 수
  const REST_DAYS = 3;      // 동물이 모아 두는 날 수(그 뒤에는 쉬면서 기다린다 — 아프거나 떠나지 않는다)
  const EXTRA_MIN = 10;     // 보호자가 '조금 더' 를 누르면 늘어나는 시간(분)
  const WET_DAYS = 3;       // 물을 한 번 주면 흙이 젖어 있는 날 수(그동안 밤마다 자란다. 마르면 멈추고 기다린다)
  const CAN_BASE = 4, canMax = () => CAN_BASE * ST.canK(); // 큰 물뿌리개를 사면 두 배
  //        // 물뿌리개에 담기는 물(밭 네 칸 치). 펌프나 우물에서 다시 받는다
  const FAIR = ['egg', 'carrot', 'wheat', 'potato', 'tomato', 'berry', 'apple']; // 요일 장날(일~토): 그날은 그 물건을 더 쳐 준다
  const FAIR_K = 1.3;
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const ITEMS = [...CROPS, ...PRODUCTS, ...RECIPES, ...GOODS, ...FR.GOODS];
  const item = (id) => ITEMS.find((c) => c.id === id);
  const crop = (id) => CROPS.find((c) => c.id === id);
  const CHEAPEST = Math.min(...CROPS.map((c) => c.seed));
  const quest = (id) => QUESTS.find((q) => q.id === id);
  const edu = (id) => EDU.find((e) => e.id === id);
  // 시장 값이 달라지는 까닭 — 날마다 한 번, 날짜로 정해진다(같은 날은 늘 같은 값)
  const MOVES = [
    { k: 1.2, dir: 'up', why: '마을 식당에서 주문이 많이 들어왔어요' },
    { k: 1.1, dir: 'up', why: '마을 잔치가 있어서 찾는 사람이 늘었어요' },
    { k: 1, dir: 'same', why: '찾는 사람이 평소와 같아요' },
    { k: 0.9, dir: 'down', why: '이웃 마을에서도 많이 나왔어요' },
    { k: 0.8, dir: 'down', why: '요즘 마을에 아주 많이 나와요' },
  ];
  const PLACES = [
    { id: 'home', name: '마을', icon: '🏡', color: '#45b998', desc: '내가 키우는 마을', lobby: 1 },
    { id: 'ranch', name: '목장 헛간', icon: '🐔', color: '#d99a4e', desc: '동물을 돌봐요', lv: 2, lobby: 1 },
    { id: 'craft', name: '빵집', icon: '🍞', color: '#e07a4a', desc: '재료로 만들어요', lv: 3 },
    { id: 'store', name: '창고', icon: '📦', color: '#b98552', desc: '거둔 것을 넣어 둬요' },
    { id: 'works', name: '직업 체험', icon: '👔', color: '#5a8fe0', desc: '마을의 일을 해 봐요' },
    { id: 'museum', name: '박물관', icon: '🏛️', color: '#8a7fd0', desc: '찾은 것을 전시해요' },
    { id: 'firm', name: '마을기업', icon: '🏭', color: '#e0903a', desc: '맡기고 다음 날 찾아요' },
    { id: 'market', name: '시장', icon: '🧺', color: '#f0a020', desc: '거둔 것을 팔아요', lobby: 1 },
    { id: 'bank', name: '저금통', icon: '🐷', color: '#ff7fa8', desc: '모아서 마을을 지어요', lobby: 1 },
    { id: 'jobs', name: '마을 일', icon: '🔨', color: '#38b6e8', desc: '주민을 도와 마을을 지어요', lobby: 1 },
    { id: 'room', name: '우리 집', icon: '🛋️', color: '#c78be0', desc: '방을 꾸며요' },
    { id: 'tales', name: '지혜 이야기', icon: '🦉', color: '#7c8cf0', desc: '위험한 약속 알아보기' },
    { id: 'book', name: '도감', icon: '📒', color: '#5fb8a0', desc: '모은 것 보기' },
    { id: 'card', name: '자랑 카드', icon: '🏅', color: '#8a6fe8', desc: '엄마 아빠에게 보여 줘요' },
  ];
  const NUM = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
  const batchim = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };
  const eul = (w) => w + (batchim(w) ? '을' : '를');
  const iga = (w) => w + (batchim(w) ? '이' : '가');
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /** 말하기. 여러 마디를 주면 마디마다 녹음을 찾으니, 바뀌는 낱말은 따로 떼어 준다 */
  const say = (t, opt) => api.speak(Array.isArray(t) ? t : [t], Object.assign({ rate: 0.85 }, opt));
  const sayEn = (t) => api.speak([t], { lang: 'en-US', rate: 0.8 });
  /** 읽어 주고, 다 읽으면(game.js AutoNext: 소리가 끝나고 1초쯤 · 소리가 없으면 읽는 시간만큼) fn 을 한 번 부른다. 그사이 화면이 바뀌면 부르지 않는다 */
  const sayThen = (t, fn, o) => { const list = Array.isArray(t) ? t : [t], r = run; say(list, { on: window.AutoNext.arm(() => { if (r === run) fn(); }, list.join(' '), o) }); };
  // 그림: tools/village_art.py 가 그린 것이 있으면 그것을, 없으면 이모지를 쓴다
  const ART = () => window.VILLAGE_ART || {};
  const pic = (id, emo, cls) => (id && ART()[id] ? `<img class="vl-art${cls ? ` ${cls}` : ''}" src="assets/village/${id}.webp" alt="" loading="lazy" draggable="false">` : `<span class="vl-emo${cls ? ` ${cls}` : ''}">${emo}</span>`);
  const ipic = (c, cls) => pic(c.art, c.icon, cls);
  const spic = (s, cls) => pic(`site_${s.id}`, s.icon, cls);
  const npic = (id, cls) => pic(NPCS[id].art, NPCS[id].icon, cls);

  // ── 저장 ──────────────────────────────────────────────────
  // save.town = { plots:[{c,d,g,a,w}|null…](c 작물 · d 심은 날 · g 자란 밤 수 · a 거기까지 센 날 · w 마지막으로 물 준 날),
  //   till:{칸:1}(갈아 놓은 빈 밭), can(물뿌리개 물), carry:{물건:개수}(들고 다니는 바구니), bag:{물건:개수}(창고), fed(먹이 준 날),
  //   bank:{goal,saved}, built:[지은 것], quests:{일:횟수},
  //   edu:{age,goals[],limit}, req:{d,done[]}, reqN, week:{k,n,paid}, mail:[{f,d,c,r}], helped:{주민:횟수}, animals:{동물:{d}},
  //   room:{자리:가구}, own:{가구:1}, tales:{이야기:1}, lv, play:{d,ms,extra},
  //   stat:{harvest{}, made{}, sold, earned, words{}, goal:{목표:{req,ok,hint}}, eco:{saved,spent,shared}, week:{k,req,ok,hint,words}}, seen }
  function T() {
    const sv = api.save();
    if (sv.cur !== 2) { sv.stars = (sv.stars || 0) + START_COINS; sv.cur = 2; delete sv.coins; } // 마을에 처음 온 날의 선물 (예전 코인은 game.js normalize 가 이미 별로 옮겼다)
    if (!sv.town || typeof sv.town !== 'object') sv.town = {};
    const t = sv.town;
    if (!Array.isArray(t.plots)) t.plots = [];
    ['deal', 'er', 'col', 'rooms', 'firms', 'meet', 'fest', 'story', 'got', 'bag', 'carry', 'till', 'bank', 'quests', 'stat', 'edu', 'req', 'week', 'helped', 'animals', 'room', 'own', 'tales', 'play', 'pg', 'shop'].forEach((k) => { if (!t[k] || typeof t[k] !== 'object' || Array.isArray(t[k])) t[k] = {}; });
    if (!Array.isArray(t.built)) t.built = [];
    if (!Array.isArray(t.mail)) t.mail = [];
    if (!Array.isArray(t.works)) t.works = [];
    ['harvest', 'made', 'words', 'goal', 'eco', 'week', 'jobs', 'moral', 'mon'].forEach((k) => { if (!t.stat[k] || typeof t.stat[k] !== 'object') t.stat[k] = {}; });
    if (!(t.bank.saved >= 0)) t.bank.saved = 0;
    if (!(t.edu.age >= 0 && t.edu.age < AGES.length)) t.edu.age = 2;
    if (!Array.isArray(t.edu.goals)) t.edu.goals = [];
    t.edu.goals = t.edu.goals.filter((g) => edu(g)).slice(0, 3);
    if (![0, 10, 15, 20].includes(t.edu.limit)) t.edu.limit = 0;
    if (!Array.isArray(t.req.done)) t.req.done = [];
    if (!(t.reqN >= 0)) t.reqN = 0;
    if (!(t.lv >= 1)) t.lv = 1;
    const need = Math.min(WD.PLOTS.length, plotCount(t.lv) + ST.plotsExtra()); // 도구점에서 넓힌 밭을 더한다
    while (t.plots.length < need) t.plots.push(null);
    if (!(t.can >= 0 && t.can <= canMax())) t.can = canMax();
    t.plots.forEach((p) => { if (p) tickPlot(p); }); // 예전에 심어 둔 밭도 자란 만큼 그대로 옮겨 온다
    return t;
  }
  const coins = () => { T(); return api.stars(); };
  const mine = () => { T(); return api.save().stars || 0; }; // 모은 별(충전 별은 빼고) — 저금통에는 이것만 넣는다
  /** 마을에서 별을 번다(팔기·부탁·직업·편지·놀이). 모은 별에 쌓인다 */
  const addCoins = (n) => { const t = T(), sv = api.save(); n = Math.max(0, Math.round(n)); sv.stars = (sv.stars || 0) + n; t.stat.eco.got = (t.stat.eco.got || 0) + n; };
  /** 별을 쓴다(씨앗·동물·가구). 무엇에 얼마나 썼는지는 보호자 기록에 남는다 */
  const pay = (n, what, done) => {
    const sv = api.save(), had = sv.stars || 0;
    api.spendStars(n, what, (ok) => {
      if (ok) { const e = T().stat.eco, mineUsed = Math.max(0, had - (sv.stars || 0)); e.spent = (e.spent || 0) + n; e.paid = (e.paid || 0) + Math.max(0, n - mineUsed); }
      done(ok);
    });
  };
  const payFail = (el) => { S().sfx('nope'); if (el) FX().shake(el); say('지금은 살 수 없어요. 조금 뒤에 다시 해 봐요.'); };
  const dayNo = (s) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
  const dayStr = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
  const today = () => api.today();
  const weekKey = () => { const n = dayNo(today()); return dayStr(n - ((n + 3) % 7)); }; // 그 주 월요일
  // 날씨는 날짜로 정해진다(같은 날은 누구에게나 같다). 비 오는 날은 하늘이 물을 준다
  const rainy = (n) => hash(`rain|${dayStr(n)}`) % 5 === 0;
  const wetOn = (p, n) => rainy(n) || (!!p.w && n >= dayNo(p.w) && n < dayNo(p.w) + WET_DAYS);
  const wetNow = (p) => wetOn(p, dayNo(today()));
  /** 지난 밤들을 센다: 흙이 젖어 있던 밤마다 하루치 자란다. 마른 밤은 그냥 기다린다(시들지 않는다) */
  function tickPlot(p) {
    const n = dayNo(today());
    if (!p.a) { p.g = Math.max(0, n - dayNo(p.d)); p.a = today(); if (!p.w) p.w = today(); return p; } // 예전 방식으로 심은 밭
    const need = crop(p.c).days;
    for (let d = dayNo(p.a); d < n && p.g < need; d++) if (wetOn(p, d)) p.g++;
    if (dayNo(p.a) < n) p.a = today();
    return p;
  }
  const grown = (p) => tickPlot(p).g;
  const ripe = (p) => grown(p) >= crop(p.c).days;
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  const carryCount = () => sum(T().carry);
  const bagCount = () => sum(T().bag) + sum(T().carry);
  const hasBuilt = (id) => id === 'house' || T().built.includes(id);
  const learned = (w) => { const t = T(); if (!t.stat.words[w]) { t.stat.words[w] = 1; wk().words = (wk().words || 0) + 1; mon().words++; } };
  function wk() { const s = T().stat; if (s.week.k !== weekKey()) s.week = { k: weekKey(), req: 0, ok: 0, hint: 0, words: 0 }; return s.week; }
  function gstat(g) { const s = T().stat.goal; if (!s[g]) s[g] = { req: 0, ok: 0, hint: 0 }; return s[g]; }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const fairItem = () => FAIR[new Date(dayNo(today()) * 86400000).getUTCDay()];
  function todayPrice(c) {
    if (c.id === fairItem()) return { price: Math.max(1, Math.round(c.price * FAIR_K)), dir: 'up', why: `오늘은 ${c.name} 장날이라 찾는 사람이 많아요`, fair: 1 };
    const m = MOVES[hash(`${today()}|${c.id}`) % MOVES.length];
    return { price: Math.max(1, Math.round(c.price * m.k)), dir: m.dir, why: m.why };
  }
  /** 가진 것이 하나도 없어 씨앗을 못 살 때는 당근 씨앗을 그냥 준다 — 언제든 다시 시작할 수 있게 */
  const broke = () => { const t = T(); return coins() + t.bank.saved < CHEAPEST && !bagCount() && !t.plots.some(Boolean); }; // bagCount 는 창고와 바구니를 함께 센다

  // ── 마을 등급 ─────────────────────────────────────────────
  function plotCount(lv) { return 4 + Math.min(4, Math.max(0, lv - 1)); }
  // 마을 점수가 나오는 곳(여기 한 군데): 등급 계산도, 화면의 '다음 목표' 카드도 이것을 쓴다. 처음 해 본 직업 · 마음 이야기도 한 점씩
  const BUILD_PTS = 3;
  const PT_SRC = { built: (t) => t.built.length * BUILD_PTS, req: (t) => t.reqN, tales: (t) => Object.keys(t.tales).length, er: (t) => Object.keys(t.er).length, ext: (t) => extCall('points', t).reduce((a, b) => a + b, 0) }; // ext: 늦게 받는 확장이 주는 점수(마을 회관의 처음 해 본 시민 활동)
  const points = () => { const t = T(); return Object.values(PT_SRC).reduce((a, f) => a + f(t), 0); };
  const levelOf = (pts) => LEVELS.filter((l) => pts >= l.pts).pop();
  const level = () => T().lv;
  const LV = () => LEVELS[level() - 1];
  /** 다음 마을 단계까지 남은 것. 가장 높은 단계면 null. ways 는 점수를 얻는 길(남은 것만) — 맨 앞이 지금 권하는 것 */
  function levelGoal() {
    const t = T(), next = LEVELS[level()];
    if (!next) return null;
    const have = points(), left = QUESTS.filter((q) => !t.quests[q.id]), br = left.find((q) => q.id === 'bridge'), q = br || left[0]; // 다리는 병원 · 학교 · 강가 가는 길을 열어서 먼저 권한다
    const rq = reqLeft(), tl = TALES.filter((x) => !t.tales[x.id]).length, jb = JOBS.concat(STORIES).filter((x) => !t.er[x.id]).length, gl = GOALS.filter((g) => !t.built.includes(g.id))[0];
    const ways = [];
    if (q) ways.push({ k: 'build', icon: '🔨', head: q.name, text: `마을 일 알림판에서 ${q.name}`, sub: q.id === 'bridge' ? '다리를 놓으면 병원 · 학교 · 강가 가는 길이 열려요' : `지을 것이 ${left.length}가지 남았어요`, pts: BUILD_PTS, at: 'board' });
    if (rq) ways.push({ k: 'req', icon: '📋', head: '주민의 부탁 들어주기', text: '느낌표가 뜬 주민의 부탁 들어주기', sub: `오늘 ${rq}가지 남았어요`, pts: 1, at: null });
    if (tl) ways.push({ k: 'tale', icon: '🦉', head: '지혜 이야기 듣기', text: '지혜 나무에서 새 이야기 듣기', sub: `새 이야기 ${tl}가지`, pts: 1, at: 'wisetree' });
    extCall('goalWays').flat().forEach((w) => ways.push(w));
    if (jb) ways.push({ k: 'job', icon: '👔', head: '새 일 해 보기', text: '처음 해 보는 직업 체험 · 마음 이야기', sub: `안 해 본 것 ${jb}가지`, pts: 1, at: 'works' });
    if (gl) ways.push({ k: 'save', icon: '🐷', head: `${gl.name} 짓기`, text: `저금통에 별을 모아 ${gl.name} 짓기`, sub: `별 ${gl.cost}개가 모이면 지어요`, pts: BUILD_PTS, at: 'bank' });
    return { next, have, need: next.pts, from: LV().pts, ways };
  }
  let goalAt = null, goalT = 0; // '가는 길 보기'를 누르면 길잡이 화살표가 잠깐 그곳을 가리킨다
  const goalChip = () => { const g = levelGoal(); return g && g.ways.length ? `<button class="vw-chip goal" data-wc="goal" aria-label="다음 목표 보기">🎯 <span>다음 목표: ${g.ways[0].head}</span> <b>${g.have}/${g.need}</b></button>` : g ? `<button class="vw-chip goal" data-wc="goal" aria-label="다음 목표 보기">🎯 <span>다음 목표: ${g.next.name}</span> <b>${g.have}/${g.need}</b></button>` : ''; };
  function goalSheet() {
    const g = levelGoal();
    if (!g) return;
    const pct = Math.max(4, Math.min(100, Math.round(((g.have - g.from) / (g.need - g.from)) * 100)));
    overlay(`<h2>🎯 ${g.next.name}까지</h2><div class="vq-bar"><i style="width:${pct}%"></i><b>마을 점수 ${g.have} / ${g.need}</b></div><p class="vl-sub">${g.next.lv}단계가 되면 열려요: ${g.next.open}</p>
      <div class="vq-ways">${g.ways.map((w, i) => `<button class="vq-way${i ? '' : ' first'}" data-vq="${i}"><i>${w.icon}</i><span><b>${w.text}</b><em>${w.sub}</em></span><u>＋${w.pts}점</u></button>`).join('') || '<p class="vl-sub">내일 주민의 새 부탁을 들어주면 점수가 올라요.</p>'}</div><p class="vl-sub">하나를 누르면 가는 길을 화살표로 알려 줘요.</p>`, (e) => {
      const b = e.target.closest('[data-vq]');
      if (!b) return;
      const w = g.ways[+b.dataset.vq];
      S().sfx('good'); closeOverlay(); goalAt = w.at; goalT = Date.now() + 90000; todoAt = 0;
      tell(area === 'village' ? `${w.text}${batchim(w.text) ? '을' : '를'} 해 봐요. 노란 화살표를 따라가요.` : `마을로 가서 ${w.text}${batchim(w.text) ? '을' : '를'} 해 봐요.`);
    });
    later(300, () => say(g.ways.length ? `${g.next.name}까지 마을 점수 ${g.need - g.have}점이 남았어요. ${g.ways[0].text}${batchim(g.ways[0].text) ? '을' : '를'} 해 봐요.` : `${g.next.name}까지 마을 점수 ${g.need - g.have}점이 남았어요.`));
  }
  /** 점수가 찼으면 등급을 올리고 알린다. 새것이 열리는 것은 그리는 쪽이 등급을 보고 정한다 */
  function checkLevel() {
    const t = T(), now = levelOf(points()).lv;
    if (now <= t.lv) return false;
    t.lv = now;
    while (t.plots.length < Math.min(WD.PLOTS.length, plotCount(now) + ST.plotsExtra())) t.plots.push(null);
    if (now >= 2 && !t.animals.chicken) t.animals.chicken = { d: dayStr(dayNo(today()) - 1) }; // 첫 닭은 마을이 주는 선물
    api.persist();
    const L = LEVELS[now - 1];
    later(900, () => {
      S().sfx('fanfare'); api.confetti(50);
      overlay(`<h2>🎉 마을이 자랐어요!</h2><span class="vl-step-pic">${pic(L.bg, '🏡', 'wide')}</span><p><b>${L.name}</b> (${now}단계)</p><p class="vl-sub">새로 열린 것: ${L.open}</p><button class="big-btn go" data-x>좋아요!</button>`);
      say(['마을이 자랐어요!', `${L.name}${batchim(L.name) ? '이' : '가'} 되었어요.`, `새로 열린 것은 ${L.open}${batchim(L.open) ? '이에요' : '예요'}.`]);
    });
    return true;
  }

  // ── 오늘의 부탁 · 주간 목표 · 우편함 ───────────────────────
  /** 오늘의 부탁 셋: 날짜로 정해진다. 보호자가 목표를 골랐으면 그 가운데 둘은 목표 쪽에서 고른다 */
  function todaysRequests() {
    const t = T(), goals = t.edu.goals, d = today(), n = dayNo(d);
    const lo = t.edu.age >= 4 ? t.edu.age : 0; // 초등 나이대에게는 그 나이대의 부탁만 나온다
    const pool = REQUESTS.filter((r) => r.age <= t.edu.age && r.age >= lo);
    const picks = [];
    for (let i = 0; i < DAY_REQ; i++) {
      const free = pool.filter((r) => !picks.includes(r));
      let cand;
      if (goals.length && i < 2) { const g = goals[(n + i) % goals.length]; cand = free.filter((r) => r.g === g); } else {
        const used = picks.map((r) => r.g);
        cand = free.filter((r) => !used.includes(r.g) && (!goals.length || !goals.includes(r.g)));
      }
      if (!cand.length) cand = free;
      picks.push(cand[hash(`${d}|${i}`) % cand.length]);
    }
    // 보호자가 영어 목표를 골랐고 아이가 영어 쪽에서 배운 낱말이 있으면, 영어 부탁은 요즘 배우는 단원의 낱말로 바꾼다(단계 수와 받는 별은 그대로).
    // 오늘 이미 들어준 부탁은 바꾸지 않는다
    if (goals.includes('en') && window.EnBoot) {
      const done = t.req.d === d ? t.req.done : [];
      picks.forEach((r, i) => { if (r.g !== 'en' || done.includes(r.id)) return; const x = window.EnBoot.request(r, d, i); if (x) picks[i] = x; });
    }
    return picks;
  }
  const reqState = () => { const t = T(); if (t.req.d !== today()) t.req = { d: today(), done: [] }; return t.req; };
  const reqLeft = () => { const st = reqState(); return todaysRequests().filter((r) => !st.done.includes(r.id)).length; };
  const reqCoins = (r) => 8 + r.steps.length * 4;
  function weekState() { const t = T(); if (t.week.k !== weekKey()) t.week = { k: weekKey(), n: 0, paid: 0 }; return t.week; }
  const weekText = () => { const g = T().edu.goals; return g.length ? `${g.map((x) => edu(x).name).join(' · ')} 부탁 ${WEEK_NEED}가지 들어주기` : `주민의 부탁 ${WEEK_NEED}가지 들어주기`; };
  const mailNew = () => T().mail.filter((m) => !m.r && dayNo(m.d) <= dayNo(today())).length + BD.mailNew();

  // ── 화면 ──────────────────────────────────────────────────
  let view = 'home', run = 0, cur = null; // cur: 지금 하는 마을 일·부탁·이야기
  const later = (ms, fn) => { const r = run; setTimeout(() => { if (r === run) fn(); }, ms); };
  const body = () => $('#townBody');
  function hud() {
    const pl = PLACES.find((p) => p.id === view);
    const title = (view === 'quest' || view === 'task' || view === 'tale') && cur ? cur.title : view === 'mail' ? '📬 우편함' : view === 'home' ? (area !== 'village' ? `${AREA_ICON[area]} ${AREA_NAME[area]}` : `🏡 ${LV().name} · ${level()}단계`) : pl ? `${pl.icon} ${pl.name}` : '';
    $('#townTitle').textContent = title;
    $('#townStars').textContent = api.stars();
  }
  const VIEWS = () => ({ home: drawHome, works: drawWorks, museum: drawMuseum, firm: drawFirm, store: drawStore, ranch: drawRanch, craft: drawCraft, market: drawMarket, bank: drawBank, jobs: drawJobs, quest: drawQuest, task: drawTask, mail: drawMail, room: () => { show('home'); if (area !== 'home') travel('home'); }, book: drawBook, tales: drawTales, tale: drawTale, card: drawCard });
  function show(v, arg) {
    const pl = PLACES.find((p) => p.id === v);
    if (pl && pl.lv && level() < pl.lv) { S().sfx('pop'); return say(`${pl.name}${batchim(pl.name) ? '은' : '는'} 마을이 ${pl.lv}단계가 되면 열려요. 주민의 부탁을 들어주면 마을이 자라요.`); }
    if (v === 'farm') { if (view !== 'home') show('home'); if (area !== 'farm') travel('farm'); return; }
    run++; api.hush(); window.AutoNext.cancel('line');
    view = v;
    const b = body(), walk = v === 'home';
    b.className = `town-body v-${v}`;
    b.scrollTop = 0;
    b.hidden = walk; if (walk) b.innerHTML = '';
    $('#town').classList.toggle('walk', walk);
    $('#town').classList.toggle('grown', G.tier() > 0); // 초등 나이대: 글이 길어지므로 판을 조금 차분하게
    $('#townWorld').hidden = !walk;
    if (!walk) W().active(false);
    VIEWS()[v](arg);
    hud();
  }
  const banner = (img, text) => `<div class="vl-banner" style="--bg:url(assets/village/${img}.webp);background-image:var(--bg)"><p>${text}</p></div>`;

  // ── 걸어 다니는 마을 ───────────────────────────────────────
  // 땅과 자리는 world_data.js, 걷기·그리기는 world.js. 여기서는 저장된 것을 보고 무엇을 세울지, 다가가 누르면 무슨 일이 일어날지를 정한다.
  const WD = window.WorldData, W = () => window.World;
  const vsrc = WD.V, esrc = WD.EP;
  WD.AREAS.trail = (st) => FR.area(st);
  WD.AREAS.street = (st) => ST.area(st);
  // ── 늦게 받는 확장(일터 · 학교 · 탈것): 마을에 들어설 때 받는다. 파일마다 window.VillageExt 에 자기를 올린다 ──
  const EXT_FILES = ['fishing.js', 'work.js', 'school.js', 'transit.js', 'sea.js', 'mountain.js', 'heritage.js', 'civic.js', 'nbtown.js', 'friends.js', 'fish.js', 'mart.js', 'playkit.js', 'pg_games.js', 'gym.js', 'arcade.js', 'garden.js'], EXT_VER = '24'; // fishing.js(낚시 공통 장면)는 sea.js · fish.js 보다 먼저, playkit.js(친구 놀이 도구)는 pg_games.js · gym.js · arcade.js 보다 먼저
  let extState = 0, extWait = [];
  const EXTS = () => window.VillageExt || [];
  const extCall = (fn, ...a) => EXTS().map((m) => (m[fn] ? m[fn](...a) : null)).filter((x) => x != null);
  const extOwner = (id) => EXTS().find((m) => m.areas && m.areas[id]);
  function extInit() {
    EXTS().forEach((m) => { if (m._on) return; m._on = 1; m.init(extCtx()); Object.assign(WD.AREAS, m.areas || {}); Object.assign(START, m.START || {}); Object.assign(AREA_NAME, m.NAMES || {}); Object.assign(AREA_ICON, m.ICONS || {}); });
  }
  function extLoad(done) {
    if (extState === 2) return done && done();
    if (done) extWait.push(done);
    if (extState === 1) return;
    extState = 1;
    const fin = () => { if (extState === 2) return; extState = 2; try { extInit(); } catch (e) { console.error(e); } extWait.splice(0).forEach((f) => f()); };
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = `village_ext.css?v=${EXT_VER}`; document.head.appendChild(css);
    let left = EXT_FILES.length;
    EXT_FILES.forEach((f) => { const s = document.createElement('script'); s.src = `${f}?v=${EXT_VER}`; s.async = false; s.onload = s.onerror = () => { if (--left <= 0) fin(); }; document.head.appendChild(s); });
    setTimeout(fin, 8000); // 통신이 끊겨도 마을은 열린다(확장 없이)
  }
  let area = 'village', curArea = null, loaded = ''; // 지금 있는 곳 · 그 땅 · 그려 둔 모습(다리·목장 문이 바뀌면 다시 그린다)
  const START = { village: [900, 812], farm: [2740, 850], forest: [200, 900], river: [200, 640], hill: [2200, 800], beach: [200, 640], playground: [230, 790], home: [1200, 1600], trail: [1100, 4120], street: [250, 860] };
  const sig = () => `${area}|${hasBuilt('bridge') ? 1 : 0}|${level()}|${season().id}|${area === 'home' ? HM.rev() : ''}|${G.sig()}|${T().plots.length > 8 ? "x" : ""}|${extCall('sig', area).join('')}`;
  let partShown = -1; // 주민을 세워 둔 때(아침·낮·저녁·밤). 때가 바뀌면 다시 세운다
  const rainToday = () => rainy(dayNo(today()));
  /** 하루의 빛과 날씨: 기기의 시계로 아침·낮·저녁·밤, 날짜로 비 */
  /** 겨울에는 이틀에 하루쯤 눈이 온다 */
  function sky() { const s = sky0(); if (!s.rain && season().id === 'winter' && hash(`snow|${today()}`) % 2 === 0) { s.snow = 1; if (s.part === 1) s.icon = '🌨️'; } const sn = season().id; if (!s.rain && (sn === 'spring' || sn === 'fall')) s.drift = DRIFT[sn];
    s.birds = !s.rain && !s.snow && s.part < 3; // 맑은 낮에는 새가 날고, 봄·여름 낮에는 나비, 밤에는 반딧불이
    s.flutter = s.rain || sn === 'winter' ? null : s.part === 3 || (s.part === 2 && sn === 'summer') ? 'firefly' : (sn === 'spring' || sn === 'summer') && s.part === 1 ? 'butterfly' : null;
    return s; }
  const DRIFT = { spring: ['rgba(255,196,220,.9)', 'rgba(255,226,236,.92)', 'rgba(255,255,255,.9)'], fall: ['rgba(232,132,58,.9)', 'rgba(217,160,46,.9)', 'rgba(201,84,46,.88)'] };
  function sky0() {
    const h = new Date().getHours(), rain = rainToday();
    if (h >= 20 || h < 6) return { tint: 'rgb(124,134,198)', lamp: 1, rain, icon: rain ? '🌧️' : '🌙', part: 3 };
    if (h >= 18) return { tint: rain ? 'rgb(214,192,180)' : 'rgb(255,208,172)', lamp: 0.55, rain, icon: rain ? '🌧️' : '🌇', part: 2 };
    if (h < 8) return { tint: rain ? 'rgb(206,214,226)' : 'rgb(255,238,216)', lamp: 0, rain, icon: rain ? '🌧️' : '🌅', part: 0 };
    return { tint: rain ? 'rgb(204,214,228)' : '', lamp: 0, rain, icon: rain ? '🌧️' : '☀️', part: 1 };
  }
  const HELLO = ['좋은 아침이에요, 친구! 오늘도 반가워요.', '안녕하세요, 친구! 만나서 반가워요.', '해가 지고 있어요. 오늘 하루도 잘 보냈나요?', '밤이 깊었어요. 푹 자고 내일 또 만나요, 친구!'];
  const SITE_LOOK = { // 다 지은 것의 키 · 발밑(r 둥근 것, 없으면 네모) · 다가가 누르면 하는 일과 말
    fountain: { h: 230, r: 104, fx: 'water', label: '⛲ 물 구경하기', say: '분수대에서 물이 솟아요! 시원하지요?' },
    well: { h: 220, r: 58, label: '🪣 물 긷기' },
    bookshop: { h: 290, label: '📒 도감 보기', go: 'book' },
    library: { h: 320, label: '📚 이야기 듣기', go: 'tales' },
    fruitshop: { h: 250, label: '🍎 구경하기', say: '과일 가게예요. 농장에서 거둔 과일이 여기에서 팔려요.' },
    flowerbed: { h: 150, r: 84, label: '🌼 꽃 보기', say: '꽃향기가 솔솔 나요. 꽃은 눈으로만 봐요.' },
    garden: { h: 200, label: '🌷 꽃 보기', say: '차곡차곡 모아서 지은 꽃 정원이에요. 참 예쁘지요?' },
    rabbithouse: { h: 240, label: '🐰 놀러 가기', say: '토리의 집이에요. 친구가 지어 줘서 토리가 아주 좋아해요.' },
    party: { h: 220, label: '🎂 구경하기', say: '잔치 마당이에요. 함께 나누어 먹으면 더 맛있어요.' },
    shelter: { h: 260, label: '🐶 인사하기', say: '동물 보호소예요. 강아지가 꼬리를 흔들며 반겨요.' },
    park: { h: 300, kw: 0.5, label: '🌳 쉬어 가기', say: '나무 그늘이 시원해요. 잠깐 쉬어 갈까요?' },
    playground: { h: 250, label: '🛝 놀기', say: '단짝과 신나게 놀아요! 차례를 지키면 더 즐거워요.' },
  };
  const CROP_H = { carrot: 78, wheat: 100, potato: 78, tomato: 104, berry: 74, apple: 132 };
  const ANI_H = { chicken: 84, cow: 136, sheep: 112, bee: 132 };
  /** 그림 하나를 세운다(키에 맞춰 너비를 잰다) */
  function art(id, x, y, h, o) { const a = ART()[id]; return Object.assign({ x, y, h, w: Math.round(a ? (h * a[0]) / a[1] : h * 0.9) }, a ? { src: vsrc(id) } : {}, o); } // 그림이 아직 없으면 이모지(o.emoji)로 선다 — 같은 id 로 그림이 생기면 저절로 바뀐다
  const box = (e, kw, kd) => { e.col = { box: [Math.round(e.w * (kw || 0.74)), Math.round(e.h * (kd || 0.24))] }; return e; };
  const goIn = (v, arg) => { S().sfx('good'); show(v, arg); };

  // 비 오는 날의 우산: 집 앞 우산꽂이에서 골라 꺼내 쓰고, 다시 꽂아 둔다. T().umb = 우산을 꺼낸 날(비는 하루 내내 오므로 그날만 쓴다)
  // 무지개 우산은 처음부터 있고, 나머지는 별 100개로 산다. T().umbs = 산 우산, T().umbK = 고른 우산
  const UMB_COST = 100;
  const UMBS = [
    { id: 'rainbow', name: '무지개 우산', col: ['#ff5b5b', '#ffd43b', '#4da8f5'], take: '무지개 우산을 꺼내 썼어요! 이제 비를 맞지 않아요.' },
    { id: 'turtle', name: '거북이 우산', col: ['#5cb85c', '#7fd27a', '#e8c75a'], take: '거북이 우산을 꺼내 썼어요! 거북이처럼 느긋하게 걸어 볼까요?', buy: '거북이 우산을 샀어요! 비 오는 날 꺼내 써요.' },
    { id: 'frog', name: '개구리 우산', col: ['#6cc04a', '#ff9fb0', '#6cc04a'], take: '개구리 우산을 꺼내 썼어요! 개굴개굴, 비가 오면 개구리가 신나요.', buy: '개구리 우산을 샀어요! 비 오는 날 꺼내 써요.' },
    { id: 'ladybug', name: '무당벌레 우산', col: ['#e8383d', '#222222', '#e8383d'], take: '무당벌레 우산을 꺼내 썼어요! 빨간 우산에 까만 점이 콕콕.', buy: '무당벌레 우산을 샀어요! 비 오는 날 꺼내 써요.' },
    { id: 'strawberry', name: '딸기 우산', col: ['#ff4d6d', '#ffe066', '#3fae49'], take: '딸기 우산을 꺼내 썼어요! 새콤달콤 딸기가 비를 막아 줘요.', buy: '딸기 우산을 샀어요! 비 오는 날 꺼내 써요.' },
    { id: 'melon', name: '수박 우산', col: ['#ff5a6e', '#3f9e3a', '#ff5a6e'], take: '수박 우산을 꺼내 썼어요! 시원한 수박 아래는 비가 안 와요.', buy: '수박 우산을 샀어요! 비 오는 날 꺼내 써요.' },
    { id: 'night', name: '별밤 우산', col: ['#26337a', '#ffe066', '#26337a'], take: '별밤 우산을 꺼내 썼어요! 우산 안에 별이 반짝반짝.', buy: '별밤 우산을 샀어요! 비 오는 날 꺼내 써요.' },
    { id: 'bee', name: '꿀벌 우산', col: ['#ffd43b', '#2b2b2b', '#ffd43b'], take: '꿀벌 우산을 꺼내 썼어요! 붕붕, 꿀벌처럼 날아갈 것 같아요.', buy: '꿀벌 우산을 샀어요! 비 오는 날 꺼내 써요.' },
  ];
  const umbHas = (id) => id === 'rainbow' || (T().umbs || []).includes(id);
  const umbKind = () => { const k = T().umbK; return k && umbHas(k) ? k : 'rainbow'; };
  const umbOn = () => T().umb === today() && rainToday();
  const umbDraw = (cv, id, big) => { if (cv && window.World && World.umbrella) World.umbrella(cv.getContext('2d'), cv.width / 2, cv.height * 0.52, cv.width * (big ? 0.39 : 0.38), cv.height * 0.42, 0, id); };
  function umbTap() {
    const t = T();
    if (umbOn()) { delete t.umb; api.persist(); S().sfx('pop'); refreshWorld(); return tell(SAY.umbBack); }
    S().sfx('tap'); umbPick();
  }
  /** 우산 고르기 창: 가진 우산은 눌러서 꺼내 쓰고(맑은 날에는 골라만 둔다), 없는 우산은 별 100개로 산다 */
  function umbPick(msg) {
    const wet = rainToday(), cur = umbKind();
    overlay(`<h2>☂️ 우산 고르기</h2><p class="vl-sub">${msg || (wet ? SAY.umbAsk : SAY.umbDry)}</p>
      <div class="vl-umbs">${UMBS.map((u) => `<button class="vl-umb${u.id === cur ? ' on' : ''}${umbHas(u.id) ? '' : ' shop'}" data-umb="${u.id}"><canvas width="120" height="104"></canvas><b>${u.name}</b><i>${umbHas(u.id) ? (u.id === cur && !wet ? '✔️ 고른 우산' : wet ? '꺼내 쓰기' : '고르기') : `⭐ ${UMB_COST}`}</i></button>`).join('')}</div>`, (e) => {
      const b = e.target.closest('[data-umb]');
      if (!b) return;
      const u = UMBS.find((x) => x.id === b.dataset.umb);
      if (!umbHas(u.id)) { S().sfx('tap'); return umbBuy(u); }
      umbUse(u);
    });
    document.querySelectorAll('#town .vl-umb canvas').forEach((cv) => umbDraw(cv, cv.parentNode.dataset.umb));
  }
  function umbUse(u) {
    const t = T();
    t.umbK = u.id;
    if (!rainToday()) { api.persist(); S().sfx('good'); closeOverlay(); refreshWorld(); return tell(SAY.umbChose); }
    t.umb = today(); api.persist(); S().sfx('good'); closeOverlay(); refreshWorld(); tell(u.take);
  }
  function umbBuy(u) {
    overlay(`<h2>⭐ ${u.name}</h2><canvas class="vl-umb-big" width="220" height="190"></canvas><p>${SAY.umbBuyAsk}</p><p class="vl-sub">⭐ ${UMB_COST} · 지금 가진 별 ${coins()}</p>
      <div class="vl-opts"><button class="vl-opt" data-ub="yes"><i>⭐</i><b>살래요</b></button><button class="vl-opt" data-ub="no"><i>🙅</i><b>다음에 살래요</b></button></div>`, (e) => {
      const b = e.target.closest('[data-ub]');
      if (!b || b.disabled) return;
      if (b.dataset.ub === 'no') { S().sfx('tap'); return umbPick(); }
      if (coins() < UMB_COST) { S().sfx('nope'); FX().shake(b); return say(SAY.umbPoor); }
      b.disabled = true;
      pay(UMB_COST, `umb:${u.id}`, (ok) => {
        if (!ok) { b.disabled = false; return payFail(b); }
        const t = T(); t.umbs = (t.umbs || []).filter((x) => x !== u.id).concat(u.id); t.umbK = u.id; api.persist(); hud(); refreshWorld();
        S().sfx('letter'); umbPick(u.buy); say(u.buy);
      });
    });
    umbDraw(document.querySelector('#town .vl-umb-big'), u.id, true);
  }
  function umbStand(x, y) { // 우산꽂이: 파란 통에 접은 우산이 꽂혀 있다(고른 우산·가진 우산 무늬로, 하나를 꺼내 쓰면 하나가 빈다)
    const k = umbKind(), mine = UMBS.filter((u) => umbHas(u.id));
    let show = [UMBS.find((u) => u.id === k)].concat(mine, UMBS.slice(0, 3)).filter((u, i, arr) => arr.indexOf(u) === i).slice(0, 3);
    if (umbOn()) show = show.slice(1);
    return { id: 'umbstand', x, y, h: 118, w: 64, col: { r: 18 }, label: umbOn() ? '☂️ 우산 꽂아 두기' : '🌂 우산 꺼내기', badge: rainToday() && !umbOn() ? '☂️' : null,
      draw: (c, e) => {
        const n = show.length, cols = show.map((u) => u.col);
        c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(e.x, e.y, 34, 10, 0, 0, 7); c.fill();
        for (let i = 0; i < n; i++) { // 접은 우산: 손잡이가 위, 천은 통 안으로
          const ux = e.x + (i - (n - 1) / 2) * 16, tl = (i - (n - 1) / 2) * 0.16, top = e.y - 118;
          c.save(); c.translate(ux, e.y - 40); c.rotate(tl); c.translate(-ux, -(e.y - 40));
          c.strokeStyle = '#7a5434'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(ux, top + 10); c.lineTo(ux, e.y - 88); c.stroke();
          c.beginPath(); c.arc(ux - 7, top + 10, 7, 0, Math.PI, true); c.stroke();
          cols[i].forEach((col, k) => { c.fillStyle = col; c.beginPath(); c.moveTo(ux, e.y - 92); c.lineTo(ux - 11 + k * 7.4, e.y - 36); c.lineTo(ux - 3.6 + k * 7.4, e.y - 36); c.closePath(); c.fill(); });
          c.strokeStyle = 'rgba(70,40,60,.45)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(ux, e.y - 92); c.lineTo(ux - 11, e.y - 36); c.lineTo(ux + 11.2, e.y - 36); c.closePath(); c.stroke();
          c.restore();
        }
        c.fillStyle = '#3d8fd6'; c.strokeStyle = 'rgba(30,50,90,.55)'; c.lineWidth = 2.5; // 통
        c.beginPath(); c.moveTo(e.x - 26, e.y - 44); c.lineTo(e.x + 26, e.y - 44); c.lineTo(e.x + 22, e.y - 2); c.quadraticCurveTo(e.x, e.y + 4, e.x - 22, e.y - 2); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#ffffff'; c.fillRect(e.x - 24, e.y - 30, 48, 7);
        c.fillStyle = '#6fb6f0'; c.beginPath(); c.ellipse(e.x, e.y - 44, 26, 7, 0, 0, 7); c.fill(); c.stroke();
      },
      act: umbTap };
  }
  function villageEnts() {
    const t = T(), L = WD.LOTS, lv = level(), out = [], st = reqState(), reqBy = {};
    todaysRequests().forEach((r) => { if (!st.done.includes(r.id) && !reqBy[r.npc]) reqBy[r.npc] = r; });
    // 우리 집: 처음에는 작은 초가집, 마을이 자라면 집도 커진다
    HM.villageEnts(L.house, Object.assign({ label: '🚪 집에 들어가기', act: () => { S().sfx('good'); travel('home'); } }, (T().home && T().home.ext && T().home.ext.chim) || partShown === 0 || partShown === 2 ? { fxk: 'smoke' } : null)).forEach((e) => out.push(e));
    out.push(umbStand(L.house[0] + 104, L.house[1] + 78));
    out.push(art('prop_mailbox', L.house[0] + 176, L.house[1] + 30, 100, { id: 'mail', col: { r: 16 }, label: '📬 우편함 열기', badge: mailNew() ? '💌' : null, act: () => goIn('mail') }));
    out.push(box(art('bld_bank', L.bank[0], L.bank[1], 330, { id: 'bank', name: '저금통 은행', label: '🐷 저금하러 들어가기', act: () => goIn('bank'), glow: 200, glowY: 0.4 })));
    out.push(box(art('bld_market', L.market[0], L.market[1], 290, { id: 'market', name: '시장', label: '🧺 시장에서 팔기', badge: carryCount() ? '⭐' : null, act: () => goIn('market') }), 0.8, 0.2));
    if (lv >= 3) out.push(box(art('bld_bakery', L.bakery[0], L.bakery[1], 330, { id: 'bakery', name: '빵집', label: '🍞 빵집에 들어가기', act: () => goIn('craft'), fxk: 'smoke', fxx: 48, glow: 200, glowY: 0.4 })));
    else out.push(art('bld_site', L.bakery[0], L.bakery[1], 150, { id: 'bakery', name: '빵집 자리 · 3단계에 열려요', col: { box: [200, 50] }, label: '🔒 빵집 자리', act: () => show('craft') }));
    out.push(art('prop_board', L.board[0], L.board[1], 150, { id: 'board', name: '마을 일', col: { box: [100, 26] }, label: '🔨 마을 일 보기', badge: QUESTS.some((q) => !t.quests[q.id]) ? '🔨' : null, act: () => goIn('jobs') }));
    out.push(art('prop_wisetree', L.wisetree[0], L.wisetree[1], 390, { id: 'wisetree', name: '지혜 나무', col: { r: 52 }, label: '🦉 지혜 이야기 듣기', badge: TALES.some((x) => !t.tales[x.id]) ? '📖' : null, act: () => goIn('tales') }));
    out.push(art('pg_gate', L.pgGate[0], L.pgGate[1], 270, { id: 'toPlayground', name: '놀이터 가는 길', nameBg: 'rgba(255,236,246,.95)', emoji: '🛝', col: { box: [150, 30] }, badge: t.pg.read ? null : '🛝', label: '🛝 놀이터 가기', act: () => travel('playground') }));
    out.push(art('prop_signpost', 300, 1066, 124, { id: 'toFarm', name: '← 농장 가는 길', col: { r: 14 }, label: '🌱 농장 가기', act: () => travel('farm') }));
    // 마을에 서는 것: 다 지었으면 그 모습, 아니면 공사하는 자리
    SITES.forEach((s) => {
      const at = L[s.id], k = SITE_LOOK[s.id];
      if (s.id === 'house' || !at) return;
      if (s.id === 'bridge') { if (!hasBuilt('bridge')) out.push(art('bld_site', at[0] - 170, at[1] - 30, 120, { id: 'site_bridge', name: '부서진 다리', col: { r: 44 }, badge: '🔨', label: '🔨 다리 고치기', act: () => goIn('quest', 'bridge') })); return; }
      if (!hasBuilt(s.id)) { out.push(art('bld_site', at[0], at[1], 150, { id: `site_${s.id}`, name: `${s.name} 자리`, nameBg: 'rgba(255,244,214,.92)', col: { box: [200, 50] }, badge: '🔨', label: `🔨 ${s.name} 짓기`, act: () => (s.via === 'q' ? goIn('quest', s.id) : goalSite(s.id)) })); return; }
      const e = art(`site_${s.id}`, at[0], at[1], k.h, { id: `site_${s.id}`, name: s.name, label: k.label, fxk: k.fx, act: () => useSite(s, k) });
      if (k.r) e.col = { r: k.r }; else box(e, k.kw || 0.76, 0.24);
      out.push(e);
    });
    // 일터와 시설
    out.push(box(art('bld_post', L.post[0], L.post[1], 290, { id: 'post', name: '우체국', emoji: '🏤', label: '📮 우체국에 들어가기', act: () => goIn('works', 'post') })));
    out.push(box(art('bld_fire', L.fire[0], L.fire[1], 300, { id: 'fire', name: '소방서', emoji: '🚒', label: '🚒 소방서에 들어가기', act: () => goIn('works', 'fire') })));
    out.push(art('prop_board', L.works[0], L.works[1], 150, { id: 'works', name: '직업 체험', nameBg: 'rgba(214,232,255,.94)', col: { box: [100, 26] }, label: '👔 직업 체험 고르기', badge: JOBS.some((j) => !t.er[j.id] && !jobLock(j)) ? '👔' : null, act: () => goIn('works') }));
    const mt = meetState();
    out.push(art('prop_podium', L.podium[0], L.podium[1], 112, { id: 'podium', name: '마을 회의', emoji: '🔔', col: { r: 30 }, label: '🔔 마을 회의', badge: mt.pick ? null : '🔔', act: meeting }));
    if (mt.win === 'flower') [[-250, 60], [-170, 150], [170, 150], [250, 60], [-90, 210], [90, 210]].forEach(([dx, dy]) => out.push({ x: 1800 + dx, y: 1150 + dy, h: 56, src: esrc('prop_flowers'), deco: 1, noShadow: 1 }));
    else if (mt.win === 'lamp') [[-200, -110], [200, -110], [-200, 170], [200, 170]].forEach(([dx, dy]) => out.push(art('prop_lamp', 1800 + dx, 1150 + dy, 170, { col: { r: 12 }, glow: 260, glowY: 0.86, deco: 1 })));
    else if (mt.win === 'flag') out.push(art('prop_festival', 1800, 936, 250, { emoji: '🎏', deco: 1, noShadow: 1 }));
    if (hasBuilt('bridge')) {
      out.push(box(art('bld_clinic', L.clinic[0], L.clinic[1], 290, { id: 'clinic', name: '마을 병원', emoji: '🏥', label: '🩺 병원에 들어가기', act: () => goIn('works', 'doctor') })));
      out.push(box(art('bld_school', L.school[0], L.school[1], 310, { id: 'school', name: '마을 학교', emoji: '🏫', label: '✏️ 학교에서 공부하기', act: () => { S().sfx('good'); tell('학교에서는 글자와 숫자를 배워요. 공부하러 가 볼까요?'); later(1800, () => api.go('study')); } })));
    }
    villageExtra(out);
    G.ents('village').forEach((e) => out.push(e));
    // 영어 쪽과 잇기: 배운 낱말은 건물 이름표에 영어가 함께 붙고, 8세부터는 외국에서 온 손님이 광장에 서 있다
    if (window.EnBoot) {
      out.forEach((e) => { if (!e.name || /자리/.test(e.name)) return; const s = window.EnBoot.sign(e.id); if (s) e.name = `${e.name} · ${s}`; });
      const v = window.EnBoot.visitor();
      if (v) out.push(Object.assign({ x: 2030, y: 1090, h: 170, w: Math.round((170 * v.wh[0]) / v.wh[1]) }, v.src ? { src: v.src } : { emoji: '🧳' },
        { id: 'en_visitor', name: '여행 온 손님 샘', nameBg: 'rgba(214,232,255,.95)', col: { r: 20 }, label: '💬 손님과 영어로 이야기하기', badge: v.done ? null : '💬', act: () => { S().sfx('good'); v.open(); } }));
    }
    folk(out, reqBy);
    const yr = HM.yardClear(L.house); // 마당을 꾸몄으면 그 안에 자라던 나무·덤불은 치운다
    return out.concat(yr ? curArea.deco.filter((e) => e.glow || !(e.x > yr[0] && e.x < yr[2] && e.y > yr[1] && e.y < yr[3])) : curArea.deco);
  }
  /** 그곳에 사는 주민들: 오늘 부탁이 있으면 머리 위에 느낌표가 뜬다 */
  function folk(out, reqBy) {
    Object.keys(WD.FOLK).forEach((k) => {
      const f = WD.FOLK[k], n = NPCS[k], r = reqBy[k];
      if (f.area !== area) return;
      const fl = friendOf(k), at = (f.by && f.by[partShown]) || f.at;
      out.push(art(n.art, at[0], at[1], k === 'tori' ? 124 : k === 'owl' ? 140 : 152, { id: `npc_${k}`, name: `${n.name}${fl ? ` ${'♥'.repeat(fl)}` : ''}`, wander: f.wander, speed: 38, hi: f.hi, badge: r ? '!' : null, label: r ? '💬 부탁 들어주기' : '💬 인사하기', act: () => talk(k, r) }));
    });
  }
  function farmEnts() {
    const t = T(), F = WD.FARM, lv = level(), out = [], st = reqState(), reqBy = {};
    signTo(out, 'hill', 130, 650, '← 언덕 가는 길', SAY.lockHill);
    todaysRequests().forEach((r) => { if (!st.done.includes(r.id) && !reqBy[r.npc]) reqBy[r.npc] = r; });
    WD.PLOTS.forEach((P, i) => {
      const open = i < t.plots.length, p = open ? t.plots[i] : null;
      if (i >= 8 && !open) return; // 새 밭은 넓힌 만큼만 보인다
      let data = { state: 'lock' }, label = '🔒 잠긴 밭', badge = null;
      if (open && !p) { data = { state: t.till[i] ? 'tilled' : 'weed' }; label = t.till[i] ? '🌰 씨앗 심기' : '⛏️ 밭 갈기'; }
      else if (p) {
        const c = crop(p.c), rp = ripe(p), wet = wetNow(p), stage = rp ? 3 : p.g === 0 && !wet ? 0 : p.g * 2 >= c.days ? 2 : 1;
        data = { state: 'sown', wet, ripe: rp, stage, src: vsrc(rp ? `crop_${c.id}` : stage === 2 ? 'crop_mid' : 'crop_sprout'), h: rp ? CROP_H[c.id] : stage === 2 ? 66 : 44, n: rp && c.id === 'apple' ? 2 : 3, emoji: rp ? c.icon : '🌱' };
        label = rp ? '🧺 거두기' : wet ? '🌱 살펴보기' : '💧 물 주기';
        badge = rp ? '🧺' : wet ? null : '💧';
      }
      out.push({ id: `plot${i}`, kind: 'plot', flat: 1, x: P.x, y: P.y, w: P.w, d: P.d, h: P.d, data, label, badge, reach: 118, act: () => plotAct(i) });
    });
    out.push(art('prop_pump', F.pump[0], F.pump[1], 136, { id: 'pump', name: '물 펌프', col: { r: 36 }, label: '💧 물 받기', badge: t.can ? null : '💧', act: fillCan }));
    out.push(box(art('bld_warehouse', F.warehouse[0], F.warehouse[1], 300, { id: 'store', name: '창고', label: '📦 창고 열기', badge: carryCount() ? '🧺' : null, act: () => goIn('store') })));
    out.push(art('prop_scarecrow', F.scarecrow[0], F.scarecrow[1], 176, { id: 'scarecrow', col: { r: 14 }, deco: 1 }));
    out.push(art('prop_signpost', 2840, 762, 124, { id: 'toVillage', name: '마을 가는 길 →', col: { r: 14 }, label: '🏡 마을 가기', act: () => travel('village') }));
    // 목장: 2단계부터. 그전에는 문이 닫혀 있다
    out.push(box(art('bld_barn', F.barn[0], F.barn[1], 330, { id: 'barn', name: lv >= 2 ? '목장 헛간' : '목장 헛간 · 2단계에 열려요', label: lv >= 2 ? '🐔 동물 데려오기' : '🔒 목장 헛간', act: () => (lv >= 2 ? goIn('ranch') : show('ranch')) })));
    if (lv < 2) out.push({ id: 'penLock', x: (WD.GATE[0] + WD.GATE[1]) / 2, y: WD.PEN[1] + 6, h: 70, emoji: '🔒', name: '목장 · 2단계에 열려요', noShadow: 1, deco: 1 });
    else {
      const own = ANIMALS.filter((a) => t.animals[a.id]), hungry = own.length && t.fed !== today();
      out.push(art('prop_trough', F.trough[0], F.trough[1], 74, { id: 'trough', name: '먹이통', col: { box: [96, 26] }, label: '🌾 먹이 주기', badge: hungry ? '🌾' : null, act: feed }));
      own.forEach((a) => {
        const [x, y, wd] = F.animals[a.id], n = aniReady(a), p = item(a.gives);
        out.push(art(a.art, x, y, ANI_H[a.id], Object.assign({ id: `ani_${a.id}`, name: a.name, nameSize: 18, flipArt: a.id === 'cow' || a.id === 'sheep', badge: n ? p.icon : null, label: n ? `${p.icon} ${p.name} 모으기` : `🤚 ${a.name} 쓰다듬기`, act: () => animalAct(a.id) }, wd ? { wander: wd, speed: 28 } : { col: { r: 40 } })));
      });
    }
    folk(out, reqBy);
    return out.concat(curArea.deco);
  }
  const buildEnts = () => { partShown = sky0().part; return buildEnts0(); };
  const buildEnts0 = () => { let out = buildBase().concat(area === 'street' ? [] : ST.ents(area)); EXTS().forEach((m) => { if (m.patchEnts) out = m.patchEnts(area, out) || out; }); return BD.ents(area, applyErrand(out)); };
  const buildBase = () => (({ street: () => ST.streetEnts(curArea.deco), village: villageEnts, farm: farmEnts, forest: forestEnts, river: riverEnts, hill: hillEnts, beach: beachEnts, playground: () => PGM.ents().concat(curArea.deco), home: () => HM.ents(), trail: () => FR.ents() })[area] || (() => extOwner(area).areaEnts(area, curArea.deco || [])))();
  function loadArea(id, x, y) {
    area = id;
    const sn = season().id;
    curArea = id === 'home' ? HM.area() : ST.patchArea(id, G.patchArea(id, WD.AREAS[id]({ bridge: hasBuilt('bridge'), ranch: level() >= 2, lv: level(), season: sn })));
    EXTS().forEach((m) => { if (m.patchArea) curArea = m.patchArea(id, curArea) || curArea; });
    if (id === 'home') HM.enter(); else HM.leave(); // 집 안: 단짝이 제자리에 머물고, 꾸미던 것은 마무리한다
    BD.enter(id); // 단짝: 반겨 주기 · 자는 자리 · 아침 인사 · 스스로 하는 일
    if (curArea.ground) curArea.ground.season = sn;
    if (id === 'playground') PGM.enter(); else PGM.leave(); // 놀이터에 들어서면 친구들이 놀고 있다
    extCall('enter', id);
    loaded = sig();
    W().load(curArea, buildEnts(), x == null ? START[id][0] : x, y == null ? START[id][1] : y);
  }
  /** 바뀐 것(밭이 자랐다 · 건물이 섰다 · 부탁을 들어주었다)을 땅 위에 다시 세운다 */
  function refreshWorld() {
    if (view !== 'home' || !curArea) return;
    if (loaded !== sig()) { const p = W().pos(); loadArea(area, p.x, p.y); } else W().setEnts(buildEnts());
    todoAt = 0;
    chips(); hud();
  }
  /** 다른 곳으로 걸어 나간다(화면이 밝아졌다가 그곳에 선다) */
  let going = null; // 가는 중인 곳(두 번 눌러도 한 번만 간다)
  function travel(to, at, then) {
    if (going) return;
    if (PGM.busy) PGM.back();
    going = to;
    if (W().busy) { // 도구를 쓰는 중에 눌렀으면 버리지 않고, 끝나는 대로 간다
      let n = 0;
      const wait = () => { if (W().busy && ++n < 30) return setTimeout(wait, 100); going = null; W().busy = false; travel(to, at, then); };
      return setTimeout(wait, 100);
    }
    S().sfx('magic'); api.hush();
    let did = 0;
    const r = run;
    const arrive = () => {
      if (did) return;
      did = 1; going = null;
      loadArea(to, at && at[0], at && at[1]); chips(); hud();
      if (r !== run) return; // 그사이 다른 화면으로 갔으면 말은 하지 않는다
      if (then) later(500, then); else if (to === 'playground') later(450, PGM.arrived); else if (to === 'home') later(450, HM.arrived); else if (to === 'trail') later(450, FR.arrived); else if (to === 'street') later(450, ST.arrived); else if (extOwner(to)) later(450, () => extOwner(to).arrived && extOwner(to).arrived(to)); else later(350, () => (SAY[to] ? tell(SAY[to]) : say(to === 'farm' ? '농장에 왔어요.' : '마을에 왔어요.')));
    };
    W().fadeOut(arrive);
    setTimeout(arrive, 1500); // 화면이 쉬고 있어 그림이 멈춰도(다른 창·느린 기기) 반드시 도착한다
  }
  /** 오늘 할 일이 있는 곳(길잡이 화살표가 가리킨다): 하던 심부름 → 부탁이 있는 주민 → 오늘의 이야기 → 밭일. 이곳에 없으면 그곳으로 가는 길목 */
  let todoAt = 0, todoEnt = null;
  function todo() {
    if (view !== 'home' || $('#town .vl-over')) return null;
    const now = Date.now();
    if (now - todoAt < 450 && now >= todoAt) return todoEnt;
    todoAt = now;
    if (curArea && sky0().part !== partShown) { refreshWorld(); todoAt = now; } // 아침·저녁이 되면 주민들이 자리를 옮긴다
    const ents = W()._s.ents, h = W().hero(), near = (list) => list.sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0] || null;
    const by = (b) => ents.filter((e) => e.badge === b && e.act);
    if (goalAt && (now > goalT || $('#town .vl-over'))) goalAt = null;
    let e = near(by('⭐')) || (goalAt && (area === 'village' ? ents.find((x) => x.id === goalAt) : ents.find((x) => x.id === (extCall('route', 'village', area)[0] || 'toVillage')))) || near(by('!')) || near(by('💛'));
    if (!e && area === 'farm') e = near(by('🧺')) || near(by('💧'));
    if (!e) { // 다른 곳에 할 일이 남아 있으면 그곳으로 가는 길목을 가리킨다
      const st = erStage(), rs = reqState(), r = todaysRequests().find((x) => !rs.done.includes(x.id));
      const want = st && st.k === 'go' ? areaOf(erAt(st)) : r ? WD.FOLK[r.npc].area : area === 'village' ? null : storyToday() ? 'village' : null;
      const via = want && want !== area ? extCall('route', want, area)[0] : null;
      if (via) e = ents.find((x) => x.id === via) || null;
      if (!e && want && want !== area) e = ents.find((x) => x.id === (want === 'farm' ? 'toFarm' : area === 'beach' ? 'toRiver' : area === 'hill' ? 'toFarm' : 'toVillage')) || null;
    }
    if (!e) e = BD.todo(area, ents); // 단짝과 보내는 하루(아침밥 → 놀기 → 씻기 → 잠). 안 해도 아무 일 없다
    return (todoEnt = e);
  }
  let sayT = 0;
  /** 주민의 말풍선(잠깐 떴다 사라진다) */
  function bubble(who, text) {
    const el = $('#vwSay');
    el.innerHTML = `${who ? `<b>${who}</b>` : ''}<p>${text}</p>`; el.hidden = false;
    clearTimeout(sayT); sayT = setTimeout(() => { el.hidden = true; }, 5200);
  }
  /** 걸어 다니는 동안 알려 주는 말: 글로도 보이고 소리로도 읽는다 */
  function tell(text, who) { const list = Array.isArray(text) ? text : [text]; bubble(who || '', list.join(' ')); say(list); }
  function talk(k, r) {
    if (r) return goIn('task', r.id);
    const t = T(), n = NPCS[k], e = W().ent(`npc_${k}`);
    t.stat.greet = (t.stat.greet || 0) + 1; api.persist(); BD.saw('greet');
    S().sfx('pop'); if (e) W().burst(e.x, e.y - e.h, 8, ['#ffd0e4', '#fff', '#ffe08a']);
    tell([HELLO[sky().part], t.helped[k] ? '지난번에 도와줘서 고마웠어요.' : '도움이 필요하면 꼭 말할게요.', FRIEND_SAY[friendOf(k)]], n.name);
  }

  // ── 심부름(걸어가서 하는 일): 직업 체험 · 마음 이야기 · 안전과 예절 ──
  // 내용은 village_life.js. 단계는 go(그곳에 가서 단추 누르기)와 ask(배우는 물음) 두 가지이고, 여기서 차례대로 돌린다.
  const FRIEND_SAY = ['우리 앞으로 친하게 지내요.', '우리는 이제 아는 사이예요.', '우리는 친한 사이예요.', '우리는 단짝 친구예요.', '친구는 나의 가장 친한 친구예요.'];
  const friendOf = (k) => { const n = T().helped[k] || 0; let lv = 0; FRIEND.forEach((f, i) => { if (n >= f[0]) lv = i; }); return lv; };
  const FARM_IDS = ['pump', 'store', 'barn', 'trough', 'scarecrow', 'toVillage'];
  let errand = null; // { def, kind:'job'|'moral', i, hold }
  const erStage = () => (errand ? errand.def.stages[errand.i] : null);
  /** 단계가 가리키는 곳(세워 둔 것의 id 또는 잠깐 놓이는 spot). 아직 안 지은 시설이면 대신할 곳(alt)을 쓴다 */
  const erAt = (st) => (typeof st.at === 'string' && st.at.startsWith('site_') && !hasBuilt(st.at.slice(5)) && st.alt ? st.alt : st.at);
  const areaOf = (at) => (typeof at !== 'string' ? at.area : extCall('areaOf', at)[0] ? extCall('areaOf', at)[0] : at.startsWith('npc_') ? WD.FOLK[at.slice(4)].area : FARM_IDS.includes(at) || /^(plot|ani_)/.test(at) ? 'farm' : 'village');
  const jobLock = (j) => (j.lv && level() < j.lv ? `마을이 ${j.lv}단계가 되면 열려요` : j.need && !hasBuilt(j.need) ? `${eul(SITES.find((x) => x.id === j.need).name)} 지으면 열려요` : '');
  /** 오늘의 마음 이야기 하나(날마다 하나, 안 해 본 것부터) */
  function storyToday() {
    const t = T();
    if (t.story.d !== today() || !STORIES.some((x) => x.id === t.story.id)) {
      const fresh = STORIES.filter((x) => !t.er[x.id]), pool = fresh.length ? fresh : STORIES;
      t.story = { d: today(), id: pool[dayNo(today()) % pool.length].id };
    }
    const s = STORIES.find((x) => x.id === t.story.id);
    return t.er[s.id] && t.er[s.id].d === today() ? null : s;
  }
  /** 세울 것들에 심부름 표시를 얹는다: 지금 갈 곳에는 ⭐, 오늘의 이야기가 시작되는 곳에는 💛 */
  function applyErrand(out) {
    const mark = (at, o) => {
      if (typeof at === 'string') { const e = out.find((x) => x.id === at); if (e) Object.assign(e, o); return; }
      if (at.area === area) out.push(art(at.art, at.x, at.y, at.h, Object.assign({ id: 'er_spot', name: at.name, emoji: at.emoji }, o)));
    };
    const st = erStage();
    if (st && st.k === 'go') mark(erAt(st), { badge: '⭐', label: st.label, act: erAct });
    else if (!errand && area === 'village') {
      let s = storyToday();
      const busy = (x) => { const e = typeof x.at === 'string' && out.find((o) => o.id === x.at); return !!e && e.badge === '!'; }; // 부탁이 있는 주민은 부탁이 먼저
      if (s && busy(s)) { const t = T(), alt = STORIES.filter((x) => !busy(x) && !(t.er[x.id] && t.er[x.id].d === today())); s = alt.find((x) => !t.er[x.id]) || alt[0] || null; if (s) t.story.id = s.id; }
      if (s) mark(s.at, { badge: '💛', label: `💛 ${s.name}`, act: () => startErrand(s, 'moral') });
    }
    return out;
  }
  function startErrand(def, kind) {
    S().sfx('good');
    errand = { def, kind, i: 0, hold: null };
    if (view !== 'home') show('home'); else refreshWorld();
    const who = kind === 'moral' && typeof def.at === 'string' && def.at.startsWith('npc_') ? NPCS[def.at.slice(4)].name : '';
    bubble(who, def.intro); sayThen(def.intro, erNext, { key: 'er', gap: 900 });
  }
  function erAct() {
    const st = erStage();
    if (!st) return;
    const fin = () => {
      S().sfx('good');
      if (st.hold) errand.hold = st.hold;
      if (st.say) bubble(st.whoName || (st.who ? NPCS[st.who].name : ''), st.say);
      const h = W().hero(); W().burst(h.x, h.y - 90, 10);
      errand.i++;
      refreshWorld();
      if (st.say) sayThen(st.say, erNext, { key: 'er', gap: 900 }); else later(300, erNext);
    };
    if (st.run) return st.run(fin); // 제 장면이 있는 단계(호스로 불 끄기 · 체온 재기…): 다 하면 fin 을 부른다
    if (st.tool) W().tool({ src: st.tool.art && ART()[st.tool.art] ? vsrc(st.tool.art) : '', emoji: st.tool.emoji, h: 62, dur: 1.3, swings: 2, amp: 0.4, drops: st.tool.drops, dig: st.tool.dig, tip: st.label, hand: st.tool.hand, done: fin }); else fin();
  }
  /** 다음 단계로: 물음이면 물음 판을 열고, 갈 곳이면 땅에 표시한다. 다 했으면 마친다 */
  function erNext() {
    if (!errand) return;
    const st = erStage(), d = errand.def;
    if (!st) return erDone();
    if (st.k === 'ask') {
      cur = { kind: 'er', title: `${d.icon} ${d.name}`, def: { g: d.g, steps: [st.step] }, i: 0, miss: 0, back: 'home', end: () => { if (errand) errand.i++; show('home'); later(500, erNext); } };
      return show('task');
    }
    refreshWorld();
  }
  function erDone() {
    if (errand.def.finish) { const f = errand.def; errand = null; refreshWorld(); return f.finish(); } // 일터·학교처럼 제 마무리가 있는 일
    const t = T(), d = errand.def, kind = errand.kind, rec = t.er[d.id] || (t.er[d.id] = { n: 0, d: '' }), first = rec.d !== today();
    const was = d.npc ? friendOf(d.npc) : 0;
    errand = null;
    rec.n++;
    let got = 0;
    if (first) { rec.d = today(); if (d.coins) { got = d.coins; addCoins(got); } if (d.npc) t.helped[d.npc] = (t.helped[d.npc] || 0) + 1; }
    const key = kind === 'job' ? 'jobs' : 'moral';
    t.stat[key][d.id] = (t.stat[key][d.id] || 0) + 1; mon()[key]++;
    if (d.g === 'share') { t.stat.eco.shared = (t.stat.eco.shared || 0) + 1; BD.saw('share'); }
    api.persist();
    refreshWorld();
    S().sfx('fanfare'); api.confetti(30); W().cheer(1.6);
    const up = d.npc && friendOf(d.npc) > was ? `<p class="vl-prize">💛 ${NPCS[d.npc].name}${batchim(NPCS[d.npc].name) ? '과' : '와'} ${FRIEND[friendOf(d.npc)][1]}가 되었어요!</p>` : '';
    overlay(`<h2>${d.icon} ${d.name}</h2><p>${d.done}</p>${got ? `<p class="vl-prize">⭐ 별 ${got}개를 받았어요!</p>` : kind === 'job' ? '<p class="vl-sub">오늘은 벌써 해 본 일이에요. 다시 해도 참 잘했어요!</p>' : ''}${up}<button class="big-btn go" data-x>좋아요!</button>`);
    say(d.done);
    checkLevel();
  }
  // 직업 체험 고르기
  function drawWorks(focus) {
    const t = T();
    const list = JOBS.slice().sort((a, b) => (b.id === focus || b.at === focus ? 1 : 0) - (a.id === focus || a.at === focus ? 1 : 0));
    body().innerHTML = `${banner('village', '마을의 일을 직접 해 봐요. 일터로 걸어가서 차례대로 하면 돼요.')}
      <div class="vl-jobs">${list.map((j) => { const lock = jobLock(j), rec = t.er[j.id], e = edu(j.g); return `<button class="vl-job${rec ? ' done' : ''}${lock ? ' lock' : ''}" data-job="${j.id}"><span class="vl-job-pic"><span class="vl-emo">${lock ? '🔒' : j.icon}</span></span><b>${j.name}</b>
        <span class="vl-tags"><i style="--gc:${e.color}">${e.name}</i></span>
        <em>${j.moved ? `🚪 ${j.movedName}에 들어가서 일해요` : lock || (rec && rec.d === today() ? '✅ 오늘 해 봤어요 · 다시 해 보기' : `오늘 처음 하면 ⭐ ${j.coins}`)}</em></button>`; }).join('')}</div>`;
  }
  // 마을 회의 — 한 주에 한 번. 틀린 답이 없다. 내 생각을 말하고, 함께 정한 것을 따른다
  function meetState() { const t = T(); if (t.meet.k !== weekKey()) t.meet = { k: weekKey() }; return t.meet; }
  function meeting() {
    const m = meetState(), opt = (id) => MEETING.opts.find((o) => o[0] === id);
    S().sfx('good');
    if (m.pick) return tell(`이번 주에는 ${opt(m.win)[2].replace(/요$/, '')}기로 함께 정했어요. 다음 주에 또 회의가 열려요.`);
    overlay(`<h2>🔔 마을 회의</h2><p>${MEETING.ask}</p><div class="vl-opts">${MEETING.opts.map((o) => `<button class="vl-opt" data-vote="${o[0]}"><i>${o[1]}</i><b>${o[2]}</b></button>`).join('')}</div><p class="vl-sub">정해진 답은 없어요. 내 생각을 말해 봐요.</p>`, (e) => {
      const b = e.target.closest('[data-vote]');
      if (!b || m.pick) return;
      const t = T();
      m.pick = b.dataset.vote; m.win = MEETING.opts[hash(`meet|${weekKey()}`) % MEETING.opts.length][0];
      t.stat.meet = (t.stat.meet || 0) + 1; mon().meet = (mon().meet || 0) + 1;
      api.persist();
      b.classList.add('ok'); S().sfx('letter');
      const same = m.pick === m.win, win = opt(m.win);
      later(900, () => {
        overlay(`<h2>🔔 함께 정했어요</h2><span class="vl-built">${win[1]}</span><p>가장 많은 주민이 고른 것은 <b>${win[2]}</b>예요.</p><p class="vl-sub">${same ? MEETING.same : MEETING.diff}</p><button class="big-btn go" data-x>좋아요!</button>`);
        say([MEETING.heard, same ? MEETING.same : MEETING.diff]);
        refreshWorld();
      });
    });
    later(300, () => say(MEETING.ask));
  }
  /** 달마다 쌓는 기록(보호자 화면의 이번 달 요약) */
  function mon() {
    const s = T().stat.mon, k = today().slice(0, 7);
    if (!s[k]) { s[k] = { req: 0, ok: 0, hint: 0, words: 0, harvest: 0, earned: 0, saved: 0, jobs: 0, moral: 0, col: 0, meet: 0, days: {} }; Object.keys(s).sort().slice(0, -6).forEach((x) => delete s[x]); }
    s[k].days[today().slice(8)] = 1;
    return s[k];
  }
  function goalSite(id) { const t = T(); if (GOALS.some((g) => g.id === id)) { t.bank.goal = id; api.persist(); } tell('차곡차곡 저금해서 짓는 곳이에요. 저금통 은행에 가 볼까요?'); later(1800, () => { if (view === 'home') show('bank'); }); }
  function useSite(s, k) {
    const e = W().ent(`site_${s.id}`);
    if (s.id === 'well') return fillCan(e);
    if (k.go) return goIn(k.go);
    S().sfx('magic'); W().cheer(1);
    if (e) W().burst(e.x, e.y - e.h * 0.6, 14, s.id === 'fountain' ? ['#bfe8ff', '#fff', '#8fd0f0'] : undefined);
    tell(k.say);
  }
  const CAN = () => ({ src: vsrc('tool_can'), emoji: '💧', h: 62 });
  function fillCan(e) {
    const t = T();
    if (t.can >= canMax()) { S().sfx('pop'); return tell('물뿌리개가 가득 차 있어요. 밭에 물을 주러 가요.'); }
    S().sfx('magic');
    W().tool(Object.assign(CAN(), { dur: 1.2, swings: 1, amp: 0.25, hand: 'lift', tip: '🚰 물뿌리개를 위로 들어 물을 받아요', done: () => { t.can = canMax(); api.persist(); refreshWorld(); S().sfx('good'); tell('물을 가득 받았어요. 밭에 물을 주러 가요.'); } }));
    const h = W().hero(); W().burst(h.x, h.y - 60, 8, ['#bfe8ff', '#8fd0f0']);
  }
  /** 밭 한 칸 앞에서 하는 일: 갈기 → 심기 → 물 주기 → (자라기를 기다림) → 거두기 */
  /** 농장 일 한 가지를 화면 가득 크게 한다(craft.js). 중간에 나가면 아무 일도 없던 것으로 둔다 */
  const craft = (k, o) => window.Craft[k](Object.assign({ host: document.querySelector('#town'), sfx: (x) => S().sfx(x), say, close: () => api.hush() }, o));
  function plotAct(i) {
    const t = T(), P = WD.PLOTS[i];
    if (i >= t.plots.length) { S().sfx('pop'); return tell('이 밭은 마을이 자라면 열려요. 주민의 부탁을 들어주면 마을이 자라요.'); }
    const p = t.plots[i];
    if (!p && !t.till[i]) {
      S().sfx('pop');
      return craft('till', { done: () => { t.till[i] = 1; t.stat.till = (t.stat.till || 0) + 1; api.persist(); refreshWorld(); S().sfx('good'); W().burst(P.x, P.y - P.d / 2, 10, ['#b98a58', '#946a3e', '#d9b98a']); tell('밭을 갈았어요! 이제 씨앗을 심어요.'); } });
    }
    if (!p) return seedSheet(i);
    const c = crop(p.c);
    if (ripe(p)) return harvest(i);
    const left = c.days - p.g, when = left === 1 ? '한 밤만 자면' : `${NUM[left]} 밤 자면`;
    if (wetNow(p)) { S().sfx('pop'); return tell(rainToday() ? `비가 와서 흙이 촉촉해요. ${when} ${iga(c.name)} 다 자라요.` : `흙이 촉촉해요. ${when} ${iga(c.name)} 다 자라요.`); }
    if (t.can <= 0) { S().sfx('nope'); return tell('물뿌리개가 비었어요. 물 펌프에서 물을 받아 와요.'); }
    S().sfx('magic');
    craft('water', { src: vsrc(p.g > 0 ? 'crop_mid' : 'crop_sprout'), done: () => {
      p.w = today(); t.can--; t.stat.water = (t.stat.water || 0) + 1; api.persist(); refreshWorld(); S().sfx('good');
      W().burst(P.x, P.y - P.d / 2, 12, ['#bfe8ff', '#8fd0f0', '#fff']);
      tell(`${c.name}에 물을 주었어요. ${when} 다 자라요.`);
    } });
  }
  function feed() {
    const t = T(), e = W().ent('trough');
    if (!ANIMALS.some((a) => t.animals[a.id])) { S().sfx('pop'); return tell('아직 동물이 없어요. 헛간에서 데려와요.'); }
    if (t.fed === today()) { S().sfx('pop'); return tell('먹이통이 가득해요. 동물들이 맛있게 먹고 있어요.'); }
    S().sfx('pop');
    W().tool({ emoji: '🌾', h: 60, dur: 1.2, swings: 2, amp: 0.4, hand: 'put', n: 2, tip: '🌾 먹이를 잡아 먹이통에 넣어요', done: () => { t.fed = today(); t.stat.feed = (t.stat.feed || 0) + 1; api.persist(); refreshWorld(); S().sfx('good'); if (e) W().burst(e.x, e.y - 40, 12, ['#f0d27a', '#e8b84a', '#fff']); tell('먹이를 채웠어요! 동물들이 맛있게 먹어요.'); } });
  }
  function animalAct(id) {
    const t = T(), a = ANIMALS.find((x) => x.id === id), n = aniReady(a), p = item(a.gives), e = W().ent(`ani_${id}`);
    if (!n) { S().sfx('pop'); if (e) W().burst(e.x, e.y - e.h, 8, ['#ff8fb8', '#ffd0e4', '#fff']); return tell(`${iga(a.name)} 기분이 좋대요. 내일 또 ${eul(p.name)} 줄 거예요.`); }
    if (t.fed !== today()) { S().sfx('pop'); return tell('배가 고픈가 봐요. 먼저 먹이통에 먹이를 채워 줘요.'); }
    S().sfx('good');
    pickUp(p.art, p.icon, Math.min(3, n), `${p.icon} ${eul(p.name)} 잡아 바구니에 담아요`, () => countIn(p, n, `${eul(p.name)} 모아요`, [a.say, '모두 몇 개일까요?'], () => {
      t.animals[id].d = today();
      later(0, () => { refreshWorld(); W().cheer(1); tell(`${p.name} ${NUM[n] || n} 개를 바구니에 담았어요!`); });
    }));
  }
  /** 화면 위쪽의 작은 알림: 오늘의 부탁 · 바구니 · 물뿌리개 · 날씨 */
  function chips() {
    if (view !== 'home') return;
    const t = T(), left = reqLeft(), cc = carryCount(), sk = sky();
    const est = erStage();
    $('#vwChips').innerHTML = `${goalChip()}${est ? `<button class="vw-chip er" data-wc="er">⭐ ${est.k === 'go' ? est.label.replace(/^\S+\s/, '') : '이어서 하기'} <i>▶</i></button>` : ''}${!est && !left && area === 'village' && W()._s.ents.some((x) => x.badge === '💛') ? '<button class="vw-chip hot" data-wc="story">💛 오늘의 이야기</button>' : ''}<button class="vw-chip${left && !est ? ' hot' : ''}" data-wc="req">${left ? `📋 오늘의 부탁 <b>${left}</b>` : '✅ 오늘의 부탁 끝!'}</button><button class="vw-chip" data-wc="bag">🧺 <b>${cc}</b></button>${area === 'farm' ? `<button class="vw-chip" data-wc="can">💧 <b>${t.can}/${canMax()}</b></button>` : ''}<button class="vw-chip" data-wc="sky">${sk.icon}</button>`;
    if (area === 'playground') $('#vwChips').insertAdjacentHTML('beforeend', PGM.chips());
    if (area === 'trail') $('#vwChips').insertAdjacentHTML('beforeend', `${FR.chips()}<button class="vw-chip" data-wc="fbook">📒 숲 도감</button>`);
    if (area === 'home') $('#vwChips').insertAdjacentHTML('beforeend', `${HM.chips()}<button class="vw-chip" data-wc="hbook">📒 도감</button><button class="vw-chip" data-wc="hcard">🏅 자랑 카드</button>`);
    $('#vwChips').insertAdjacentHTML('beforeend', extCall('chips', area).join('') + ST.chips(area) + G.chips() + BD.chips());
    foldApply();
    $('#vwGo').innerHTML = area !== 'village' ? '<i>🏡</i><b>마을 가기</b>' : '<i>🌱</i><b>농장 가기</b>';
  }
  // ── 왼쪽 위 알림 접기 · 펴기: 돌아다닐 때 화면을 가리지 않게 한 줄 탭으로 접는다(기기에 기억). 새 소식이 오면 탭이 잠깐 깜빡인다 ──
  const FOLD_KEY = 'hero-adventure-fold';
  const folded = () => { try { return localStorage.getItem(FOLD_KEY) === '1'; } catch (e) { return false; } };
  const setFold = (v) => { try { localStorage.setItem(FOLD_KEY, v ? '1' : '0'); } catch (e) { /* 무시 */ } foldApply(); };
  let foldSig = '', foldPulseT = 0;
  function foldApply() {
    const box = $('#vwChips'), on = folded();
    const chipsEl = [...box.querySelectorAll('.vw-chip:not(.vw-fold)')];
    const sig = chipsEl.map((c) => c.textContent).join('|');
    let tab = box.querySelector('.vw-fold');
    if (!tab) { tab = document.createElement('button'); tab.className = 'vw-chip vw-fold'; tab.dataset.wc = 'fold'; }
    box.prepend(tab);
    const hot = chipsEl.find((c) => c.classList.contains('er') || c.classList.contains('hot')) || chipsEl.find((c) => c.classList.contains('goal'));
    const hint = hot ? hot.textContent.replace(/\s+/g, ' ').trim().slice(0, 22) : '알림';
    tab.innerHTML = on ? `<i>▸</i><span>${hint}</span>` : '<i>◂</i><span>접기</span>';
    tab.setAttribute('aria-label', on ? '알림 펴기' : '알림 접기');
    tab.title = on ? '알림 펴기' : '알림 접기';
    box.classList.toggle('folded', on);
    if (on && foldSig && sig !== foldSig) { tab.classList.remove('pulse'); void tab.offsetWidth; tab.classList.add('pulse'); clearTimeout(foldPulseT); foldPulseT = setTimeout(() => tab.classList.remove('pulse'), 2400); }
    foldSig = sig;
  }
  /** 작은 화면에서 걷기 시작하면(땅을 누르면) 알림이 두 줄 넘게 펴져 있을 때 저절로 접는다 */
  function foldOnWalk() {
    if (folded() || window.innerWidth > 844 || view !== 'home') return;
    const box = $('#vwChips');
    if (box.offsetHeight > 60) setFold(true);
  }
  function chipTap(k) {
    const t = T();
    S().sfx('tap');
    if (k === 'fold') return setFold(!folded());
    if (k === 'goal') return goalSheet();
    if (k[0] === 'x') return void EXTS().some((m) => m.chipTap && m.chipTap(k));
    if (k === 'bdalbum') return BD.albumOpen();
    if (k.startsWith('bd')) return BD.chipTap(k);
    if (k.startsWith('gw')) return G.chipTap(k);
    if (k.startsWith('st')) return ST.chipTap(k);
    if (k.startsWith('pg')) return PGM.chipTap(k);
    if (k === 'hbook' || k === 'hcard') return show(k.slice(1));
    if (k === 'fbook') return goIn('museum');
    if (k.startsWith('fr')) return FR.chipTap(k);
    if (k.startsWith('hm')) return HM.chipTap(k);
    if (k === 'er') {
      const st = erStage();
      if (!st) return;
      if (st.k === 'ask') return erNext();
      const at = erAt(st), id = typeof at === 'string' ? at : 'er_spot', go = () => { W().walkTo(id, true); tell('별표가 뜬 곳으로 가요.'); };
      return areaOf(at) === area ? go() : travel(areaOf(at), null, go);
    }
    if (k === 'story') {
      const e = W()._s.ents.find((x) => x.badge === '💛');
      if (!e) return;
      W().walkTo(e.id, true); return tell(SAY.storyGo);
    }
    if (k === 'req') {
      const st = reqState(), r = todaysRequests().find((x) => !st.done.includes(x.id));
      if (!r) return tell('오늘의 부탁을 모두 들어주었어요. 내일 또 새 부탁이 와요.');
      const f = WD.FOLK[r.npc], go = () => { W().walkTo(`npc_${r.npc}`, true); tell(`${NPCS[r.npc].name}에게 가 볼까요? 느낌표를 따라가요.`); };
      return f.area === area ? go() : travel(f.area, null, go);
    }
    if (k === 'bag') { const has = ITEMS.filter((c) => t.carry[c.id]); return tell(has.length ? `바구니에 ${has.map((c) => `${c.name} ${t.carry[c.id]}개`).join(', ')}가 있어요.` : '바구니가 비었어요. 밭에서 거두면 바구니에 담겨요.'); }
    if (k === 'can') return tell(t.can ? `물뿌리개에 물이 ${NUM[t.can]} 번 줄 만큼 있어요.` : '물뿌리개가 비었어요. 물 펌프에서 물을 받아 와요.');
    const sk = sky();
    tell([sk.rain ? '오늘은 비가 와요. 밭에는 하늘이 물을 주고 있어요.' : sk.snow ? SAY.snow : ['아침 햇살이 따뜻해요.', '오늘은 날이 맑아요.', '해가 지고 있어요. 가로등이 켜져요.', '밤이에요. 별이 떴어요.'][sk.part], season().say]);
  }
  function mapSpots() {
    const go = (k) => [`>${k}`, AREA_ICON[k], `${AREA_NAME[k]} 가기`], br = hasBuilt('bridge');
    if (area === 'farm') return [['plot0', '🌱', '밭'], ['pump', '💧', '물 펌프'], ['store', '📦', '창고'], ['barn', '🐔', '목장 헛간'], ['npc_farmer', '👩‍🌾', '농부 아주머니'], go('village')].concat(gate('hill') ? [go('hill')] : []);
    if (area === 'forest') return [['guide', '📒', '숲 도감판'], ['fr_up', '🥾', '숲길 들머리'], go('trail'), go('village')];
    if (area === 'trail') return FR.mapSpots().concat([go('forest'), go('village')]);
    if (area === 'river') return [['dock', '🎣', '나루터'], go('village')].concat(gate('beach') ? [go('beach')] : []);
    if (area === 'hill') return [['firm_mill', '🌬️', '풍차 방앗간'], ['power', '🔋', '발전소'], go('farm'), go('village')];
    if (area === 'beach') return [go('river'), go('village')];
    if (area === 'playground') return PGM.mapSpots().concat([go('village')]);
    if (area === 'home') return HM.mapSpots().concat([go('village')]);
    if (area === 'street') return ST.mapSpots().concat(extCall('mapSpots', area).flat(), [go('village')]);
    if (extOwner(area)) return extOwner(area).mapSpots(area).concat([go('village')]);
    return [['house', '🏠', '우리 집'], ['site_fountain', '⛲', '분수대'], ['site_well', '🪣', '우물'], ['bank', '🐷', '저금통 은행'], ['market', '🧺', '시장'], ['bakery', '🍞', '빵집'], ['board', '🔨', '마을 일'], ['works', '👔', '직업 체험'], ['post', '📮', '우체국'], ['fire', '🚒', '소방서'], ['podium', '🔔', '마을 회의'], ['wisetree', '🦉', '지혜 나무']]
      .concat(br ? [['museum', '🏛️', '박물관'], ['clinic', '🏥', '병원'], ['school', '🏫', '학교']] : [], extCall('mapSpots', 'village').flat(), [go('playground'), go('street'), go('farm')], gate('forest') ? [go('forest')] : [], br && gate('river') ? [go('river')] : []);
  }
  /** 지도: 가고 싶은 곳을 누르면 알아서 걸어간다 */
  function mapSheet() {
    S().sfx('tap');
    const spots = mapSpots();
    overlay(`<h2>🗺️ 어디로 갈까요?</h2><div class="vl-spots">${spots.map(([id, ic, nm]) => `<button class="vl-spot" data-spot="${id}"><i>${ic}</i><b>${nm}</b></button>`).join('')}</div><p class="vl-sub">누르면 그곳으로 걸어가요.</p>`, (e) => {
      const b = e.target.closest('[data-spot]');
      if (!b) return;
      const id = b.dataset.spot;
      closeOverlay(); S().sfx('good');
      if (id[0] === '>') return travel(id.slice(1));
      W().walkTo(id, true);
    });
  }
  /** 2027-01-01 에 물건값을 내렸다. 그 전부터 놀던 아이에게 갖고 있던 것의 값 차이를 한 번만 별로 돌려준다(돌려준 별 수).
      바구니 · 창고 · 내 가게에 진열한 것은 파는 값 차이, 심어 둔 밭은 씨앗값 차이, 꿀벌은 데려온 값 차이. town.pv 가 있으면 이미 본 것이다 */
  function priceGift() {
    const t = T(), O = window.VillageData.PRICE_OLD;
    if (t.pv) return 0;
    t.pv = 1;
    if (!t.seen) { api.persist(); return 0; } // 처음 온 아이
    const st = (t.shop.stall && t.shop.stall.stock) || {}, pan = (t.ck && t.ck.pantry) || {};
    let n = t.animals.bee ? O.bee : 0;
    Object.entries(O.sell).forEach(([id, was]) => { n += Math.max(0, was - item(id).price) * ((t.bag[id] || 0) + (t.carry[id] || 0) + ((st[id] || {}).n || 0)); });
    Object.entries(O.fish).forEach(([id, d]) => { n += d * (pan[id] || 0); });
    t.plots.forEach((p) => { if (p && O.seed[p.c]) n += Math.max(0, O.seed[p.c] - crop(p.c).seed); });
    if (n) addCoins(n);
    api.persist(); hud();
    return n;
  }
  // 걸어 다니는 마을(농장)을 연다
  function drawHome() {
    const t = T();
    if (!curArea) loadArea(area); else refreshWorld();
    W().active(true);
    chips();
    const pg = priceGift();
    if (pg) later(600, () => tell(['마을 물건값이 새로 바뀌었어요.', `갖고 있던 것의 값이 내려간 만큼 별 ${pg}개를 돌려줄게요.`], NPCS.gran.name));
    else if (!t.seen) { t.seen = 1; t.seenW = 1; t.pg.told = 1; api.persist(); later(600, () => tell(FIRST_HI, NPCS.gran.name)); }
    else if (!t.seenW) { t.seenW = 1; api.persist(); later(600, () => tell(['마을이 넓어졌어요! 이제 친구가 직접 걸어 다녀요.', '화면을 누르면 그곳으로 걸어가요.', '농장에 가면 밭을 갈고, 씨앗을 심고, 물을 줄 수 있어요.'])); }
    else if (!t.pg.told && area === 'village') { t.pg.told = 1; api.persist(); later(600, () => tell(PGM.SAYP.newPg)); }
    else if (rainToday() && t.rainSaid !== today()) { t.rainSaid = today(); later(600, () => tell(['오늘은 비가 와요. 밭에는 하늘이 물을 주고 있어요.', SAY.umbHint])); }
    checkLevel();
  }

  // 처음 온 날: 순이 할머니가 맞아 준다(노란 화살표가 할머니를 가리킨다)
  const FIRST_HI = ['어서 와요, 친구! 나는 순이 할머니예요. 여기는 친구가 살아갈 마을이에요.', '가고 싶은 곳을 누르면 걸어가요.', `선물로 별 ${START_COINS}개를 줄게요. 노란 화살표를 따라가면 도움이 필요한 이웃이 있어요.`];
  const bagHtml = () => { const t = T(); return ITEMS.filter((c) => t.carry[c.id]).map((c) => `<span class="vl-bagit">${ipic(c)}${t.carry[c.id]}</span>`).join('') || '비었어요'; };
  function seedSheet(i) {
    const free = broke();
    S().sfx('tap');
    const pouch = (id) => (window.VMart ? window.VMart.seedN(id) : 0); // 마트에서 산 씨앗 봉지(mart.js): 있으면 별 대신 쓴다
    const cards = CROPS.map((c) => {
      const gift = free && c.id === 'carrot', bag = pouch(c.id), can = gift || bag || coins() >= c.seed;
      return `<button class="vl-seed${can ? '' : ' off'}" data-seed="${c.id}"><i>${ipic(c)}</i><b>${c.name}</b><small>${c.days}밤 · ${c.n}개</small><em>${gift ? '선물이에요!' : bag ? `🌱 주머니 ${bag}개` : `⭐ ${c.seed}`}</em></button>`;
    }).join('');
    overlay(`<h2>어떤 씨앗을 심을까요?</h2>${free ? '<p class="vl-sub">별이 없어도 괜찮아요. 당근 씨앗을 선물로 줄게요.</p>' : ''}<div class="vl-seeds">${cards}</div>`, (e) => {
      const b = e.target.closest('[data-seed]');
      if (!b) return;
      const c = crop(b.dataset.seed), gift = free && c.id === 'carrot', bag = !gift && pouch(c.id) > 0;
      if (!gift && !bag && coins() < c.seed) { S().sfx('nope'); FX().shake(b); return say(`별이 ${c.seed - coins()}개 더 있어야 해요. 거둔 것을 시장에 팔면 별이 생겨요.`); }
      S().sfx('good');
      // 배우는 단계: 그 작물의 이름을 글자로 고른다 (건너뛸 수 없다)
      pick({
        pic: ipic(c), title: `${c.name} 씨앗을 심어요`, ask: `어느 글자가 ${c.name}일까요?`, voice: [c.name, `어느 글자가 ${c.name}일까요?`],
        choices: shuffle([c.name, ...shuffle(CROPS.filter((x) => x.id !== c.id)).slice(0, 2).map((x) => x.name)]), ok: c.name, g: 'ko',
        up: { kind: 'cropProfit', tpl: `${c.name} 씨앗은 별 {seed}개예요. 다 자라면 {n}개를 거두고, 한 개에 별 {price}개쯤 받아요. 모두 팔면 이익은 얼마쯤일까요?`, n: c.n, price: c.price, seed: c.seed },
        hint: (w) => `그건 ${w}${batchim(w) ? '이에요' : '예요'}. ${c.name} 글자를 다시 찾아볼까요?`,
        done: () => {
          if (bag && window.VMart.useSeed(c.id)) { later(0, () => say('씨앗 주머니에 씨앗이 있어요. 별 대신 씨앗을 써요.')); return planted(); }
          if (!gift) return pay(c.seed, `seed:${c.id}`, (ok) => (ok ? planted() : payFail(b)));
          planted();
          function planted() {
          const t = T(), P = WD.PLOTS[i];
          t.plots[i] = { c: c.id, d: today(), g: 0, a: today(), w: '' };
          delete t.till[i];
          learned(c.name);
          api.persist();
          closeOverlay(); refreshWorld();
          const after = () => { S().sfx('magic'); W().burst(P.x, P.y - P.d / 2, 12); tell(rainToday() ? `${eul(c.name)} 심었어요! 오늘은 비가 와서 하늘이 물을 줘요.` : `${eul(c.name)} 심었어요! 이제 물을 줘요.`); };
          craft('seed', { close: after, done: after }); // 값은 이미 치렀으니, 중간에 나가도 심은 것으로 둔다
          }
        },
      });
    });
  }
  /** 세는 판을 띄우고, 맞히면 바구니에 담는다 (농장 거두기 · 목장 모으기가 같이 쓴다) */
  function countIn(c, n, title, voice, after) {
    const wrong = shuffle([n - 2, n - 1, n + 1, n + 2].filter((x) => x > 0)).slice(0, 2);
    pick({
      title, ask: '모두 몇 개일까요?', voice, g: 'math', up: c.price ? { kind: 'total', tpl: `${c.name} {n}개를 한 개에 별 {each}개씩 팔면 모두 별 몇 개일까요?`, n, each: c.price } : null,
      items: Array.from({ length: n }, () => ipic(c)), choices: shuffle([n, ...wrong]).map(String), ok: String(n), num: true,
      hint: () => '같이 세어 볼까요?', count: n,
      done: () => {
        const t = T();
        t.carry[c.id] = (t.carry[c.id] || 0) + n;
        t.stat.harvest[c.id] = (t.stat.harvest[c.id] || 0) + n; mon().harvest += n; BD.saw('harvest');
        after();
        api.persist();
        closeOverlay(); hud();
        S().sfx('win'); api.confetti(20);
      },
    });
  }
  /** 땅에 있는 것을 손으로 잡아 나에게 가져온다(거두기 · 모으기) */
  function pickUp(id, emoji, n, tip, done) { W().tool({ src: ART()[id] ? vsrc(id) : '', emoji, h: 56, dur: 0.6, swings: 1, amp: 0.2, hand: 'pick', n, tip, done }); }
  function harvest(i) {
    const c = crop(T().plots[i].c);
    S().sfx('good');
    craft('harvest', { id: c.id, src: vsrc(c.art), icon: c.icon, n: c.n, done: () => countIn(c, c.n, `${eul(c.name)} 거두어요`, [`${iga(c.name)} 다 자랐어요!`, '모두 몇 개일까요?'], () => {
      T().plots[i] = null;
      later(0, () => { refreshWorld(); W().cheer(1.2); tell(`${c.name} ${NUM[c.n] || c.n} 개를 바구니에 담았어요! 창고에 넣어 두거나 시장에 가져가요.`); });
    }) });
  }

  // 목장 — 돌봄은 거저다. 날마다 하나씩 모아 두고(사흘 치까지), 오래 안 와도 아프거나 떠나지 않는다
  const aniReady = (a) => { const st = T().animals[a.id]; return st ? Math.min(REST_DAYS, Math.max(0, dayNo(today()) - dayNo(st.d))) * (a.per + ST.penBonus()) : 0; };
  function drawRanch() {
    const t = T();
    const cards = ANIMALS.map((a) => {
      const own = t.animals[a.id], p = item(a.gives), n = aniReady(a);
      if (!own) {
        const lock = level() < a.lv;
        return `<button class="vl-ani new${lock ? ' lock' : ''}" data-adopt="${a.id}"><span class="vl-ani-pic">${ipic(a)}</span><b>${a.name}</b><small>날마다 ${ipic(p)} ${a.per}개</small><em>${lock ? `🔒 ${a.lv}단계에 와요` : a.cost ? `⭐ ${a.cost}에 데려오기` : '선물로 데려오기'}</em></button>`;
      }
      return `<div class="vl-ani${n ? ' ready' : ''}"><span class="vl-ani-pic">${ipic(a)}</span><b>${a.name}</b><small>${n ? `${ipic(p)} ${n}개가 모였어요!` : '목장에서 놀고 있어요'}</small></div>`;
    }).join('');
    body().innerHTML = `${banner(ART().bg_ranch ? 'bg_ranch' : 'ranch', '먹이통에 먹이를 채우고 동물에게 다가가면 달걀과 우유를 모을 수 있어요. 오래 안 와도 동물은 편히 쉬고 있어요.')}
      <div class="vl-anis">${cards}</div>
      <div class="vl-row"><span class="vl-chip">🧺 바구니 ${bagHtml()}</span><button class="big-btn small go" data-vgo="home">목장으로 나가요 ▶</button></div>`;
  }
  function adopt(id, btn) {
    const t = T(), a = ANIMALS.find((x) => x.id === id);
    if (level() < a.lv) { S().sfx('pop'); return say(`${a.name}${batchim(a.name) ? '은' : '는'} 마을이 ${a.lv}단계가 되면 와요.`); }
    if (coins() < a.cost) { S().sfx('nope'); FX().shake(btn); return say(`별이 ${a.cost - coins()}개 더 있어야 ${eul(a.name)} 데려올 수 있어요.`); }
    if (a.cost) return pay(a.cost, `animal:${id}`, (ok) => (ok ? come() : payFail(btn)));
    come();
    function come() {
    t.animals[id] = { d: dayStr(dayNo(today()) - 1) }; // 오자마자 하루 치를 준다
    api.persist();
    S().sfx('fanfare'); api.confetti(24);
    drawRanch(); hud();
    say(`${iga(a.name)} 목장에 왔어요! 먹이를 주고 돌봐 주면 날마다 ${eul(item(a.gives).name)} 줄 거예요.`);
    }
  }

  // 공방 — 재료를 모아 만들면 값이 오른다(재료값과 만든 것의 값을 나란히 보여 준다)
  const needCost = (r) => Object.entries(r.need).reduce((a, [id, n]) => a + item(id).price * n, 0);
  const canMake = (r) => Object.entries(r.need).every(([id, n]) => (T().carry[id] || 0) >= n);
  function drawCraft() {
    const t = T();
    const cards = RECIPES.map((r) => {
      const need = Object.entries(r.need).map(([id, n]) => `<span class="vl-need${(t.carry[id] || 0) >= n ? ' ok' : ''}">${ipic(item(id))}${t.carry[id] || 0}/${n}</span>`).join('');
      return `<button class="vl-rec${canMake(r) ? ' can' : ''}" data-make="${r.id}"><span class="vl-rec-pic">${ipic(r)}</span><b>${r.name}</b><div class="vl-needs">${need}</div><em>재료값 ⭐ ${needCost(r)} → 만들면 ⭐ ${r.price}</em></button>`;
    }).join('');
    body().innerHTML = `${banner(ART().bg_craft ? 'bg_craft' : 'craft', '바구니에 담아 온 재료로 새것을 만들면 값이 올라요. 정성을 들인 만큼 값진 것이 돼요.')}
      <div class="vl-recs">${cards}</div>
      <div class="vl-row"><span class="vl-chip">🧺 바구니 ${bagHtml()}</span><button class="big-btn small go" data-vgo="market">시장에 가요 ▶</button></div>`;
  }
  function make(id, btn) {
    const r = RECIPES.find((x) => x.id === id);
    if (!canMake(r)) {
      S().sfx('nope'); FX().shake(btn);
      const lack = Object.entries(r.need).filter(([k, n]) => (T().carry[k] || 0) < n), names = lack.map(([k]) => item(k).name);
      const inStore = lack.some(([k]) => T().bag[k]);
      return say(`${eul(r.name)} 만들려면 ${names.join(', ')}${batchim(names[names.length - 1]) ? '이' : '가'} 더 있어야 해요.${inStore ? ' 창고에 넣어 둔 것을 바구니에 담아 와요.' : ''}`);
    }
    S().sfx('good');
    cur = { title: `${r.icon} ${r.name} 만들기`, def: { g: ['eco'], steps: [{ t: 'order', ask: `${r.name}${batchim(r.name) ? '은' : '는'} 어떤 차례로 만들까요? 차례대로 눌러요.`, cards: r.steps }] }, i: 0, miss: 0, back: 'craft', end: () => {
      const t = T();
      Object.entries(r.need).forEach(([k, n]) => { t.carry[k] -= n; if (t.carry[k] <= 0) delete t.carry[k]; });
      t.carry[r.id] = (t.carry[r.id] || 0) + 1;
      t.stat.made[r.id] = (t.stat.made[r.id] || 0) + 1;
      api.persist();
      S().sfx('fanfare'); api.confetti(24);
      body().innerHTML = `<div class="vl-talk"><span class="vl-built">${ipic(r)}</span><p>${r.name}${batchim(r.name) ? '을' : '를'} 만들었어요!</p><p class="vl-sub">재료값은 ⭐ ${needCost(r)}, 만든 것은 ⭐ ${r.price}. 만들었더니 ⭐ ${r.price - needCost(r)}만큼 더 값진 것이 되었어요.</p>
        <div class="vl-sell"><button class="big-btn small ghost" data-vgo="craft">더 만들어요</button><button class="big-btn small go" data-vgo="market">시장에 가요 ▶</button></div></div>`;
      say([`${eul(r.name)} 만들었어요!`, '재료로 새것을 만들면 값이 올라요.']);
    } };
    view = 'task'; run++; api.hush(); body().className = 'town-body v-task'; drawStep(); hud();
  }

  // 시장
  function drawMarket() {
    const t = T(), have = ITEMS.filter((c) => t.carry[c.id]), stored = sum(t.bag), fair = item(fairItem());
    const rows = have.map((c) => {
      const p = todayPrice(c), n = t.carry[c.id];
      return `<div class="vl-stall"><div class="vl-stall-top"><span class="vl-stall-pic">${ipic(c)}</span><b>${c.name} ${n}개</b>${window.EnBoot ? window.EnBoot.tag(c.id) : ''}</div>
        <p class="vl-why ${p.dir}">${p.dir === 'up' ? '▲' : p.dir === 'down' ? '▼' : '●'} 오늘은 한 개에 ⭐ ${p.price} — ${p.why}</p>
        <div class="vl-sell"><button class="big-btn small go" data-sell="${c.id}" data-to="market">시장에 팔기 ⭐ ${p.price * n}</button>
          <button class="big-btn small ghost" data-sell="${c.id}" data-to="bakery">단골 가게 ⭐ ${c.price * n}</button></div></div>`;
    }).join('');
    body().innerHTML = `${banner('market', '시장 값은 날마다 달라져요. 단골 가게는 늘 같은 값으로 사 줘요.')}
      <p class="vl-fair">${ipic(fair)} 오늘은 <b>${DAYS[new Date(dayNo(today()) * 86400000).getUTCDay()]}요일 · ${fair.name} 장날</b>이에요. ${fair.name}${batchim(fair.name) ? '을' : '를'} 더 쳐 줘요.</p>
      ${dealHtml()}
      ${ST.has('cart') && stored ? `<button class="big-btn small go" data-cart>🛒 손수레로 창고 물건 ${stored}개 실어 오기</button>` : ''}
      ${rows ? `<div class="vl-stalls">${rows}</div>` : `<div class="vl-empty"><i>🧺</i><p>${stored ? `바구니가 비었어요.<br>창고에 넣어 둔 것 ${stored}개를 바구니에 담아 와요.` : '팔 것이 아직 없어요.<br>농장에서 씨앗을 심고 거두어 와요.'}</p><button class="big-btn small go" data-vgo="farm">농장에 가요 ▶</button></div>`}`;
    if (have.length) { const c = have[0], p = todayPrice(c); later(400, () => say([`오늘 ${c.name} 값은 한 개에 별 ${p.price}개예요.`, `${p.why}.`])); }
  }
  function sell(id, to, btn, asked) {
    const t = T(), c = item(id), n = t.carry[id] || 0;
    if (!n) return;
    const each = to === 'bakery' ? c.price : todayPrice(c).price, got = each * n;
    // 초등 나이대: 받을 값을 먼저 스스로 계산해 본다(장부를 맞추는 습관)
    if (!asked && G.tier() && n > 1) return pick({ title: `${c.name} 팔기`, pic: ipic(c), ask: '', choices: [], ok: '', g: 'math', hint: () => '', up: { kind: 'total', tpl: `${c.name} {n}개를 한 개에 별 {each}개씩 팔아요. 받을 별은 모두 몇 개일까요?`, n, each }, done: () => { closeOverlay(); sell(id, to, btn, true); } });
    delete t.carry[id];
    addCoins(got);
    t.stat.sold = (t.stat.sold || 0) + n;
    t.stat.earned = (t.stat.earned || 0) + got; mon().earned += got;
    api.persist();
    S().sfx('coin');
    FX().fly('⭐', btn, $('#town .star-pill'), { size: 34, arc: 90, dur: 600 }).then(() => { S().sfx('buy'); hud(); });
    drawMarket();
    say(`${c.name} ${NUM[n] || n} 개를 ${to === 'bakery' ? '단골 가게에 보내고' : '시장에 팔아서'} 별 ${got}개를 받았어요.`);
  }

  // 창고 — 바구니에 담아 온 것을 넣어 두고, 팔거나 만들 때 다시 꺼낸다(넣고 빼도 하나도 줄지 않는다)
  function drawStore() {
    const t = T();
    const list = (o, dir, none) => ITEMS.filter((c) => o[c.id]).map((c) => `<button class="vl-keep" data-keep="${c.id}" data-dir="${dir}"><i>${ipic(c)}</i><b>${c.name}</b><em>${o[c.id]}개</em><small>${dir === 'in' ? '창고에 넣기 ▶' : '◀ 바구니에 담기'}</small></button>`).join('') || `<span class="vl-none">${none}</span>`;
    body().innerHTML = `${banner(ART().bg_farm ? 'bg_farm' : 'farm', '거둔 것은 창고에 넣어 두면 안전해요. 시장이나 빵집에 갈 때 바구니에 담아 가요.')}
      <div class="vl-store"><section><h3>🧺 바구니 <em>${sum(t.carry)}개</em></h3><div class="vl-keeps">${list(t.carry, 'in', '바구니가 비었어요')}</div>${sum(t.carry) ? '<button class="big-btn small go" data-keepall="in">모두 창고에 넣기 ▶</button>' : ''}</section>
        <section><h3>📦 창고 <em>${sum(t.bag)}개</em></h3><div class="vl-keeps">${list(t.bag, 'out', '창고가 비었어요')}</div>${sum(t.bag) ? '<button class="big-btn small ghost" data-keepall="out">◀ 모두 바구니에 담기</button>' : ''}</section></div>`;
    if (!t.seenStore) { t.seenStore = 1; api.persist(); later(400, () => say('여기는 창고예요. 바구니에 담아 온 것을 넣어 두고, 시장에 갈 때 다시 꺼내요.')); }
  }
  /** 바구니 ↔ 창고. id 가 없으면 모두 옮긴다 */
  function keep(dir, id) {
    const t = T(), from = dir === 'in' ? t.carry : t.bag, to = dir === 'in' ? t.bag : t.carry;
    const ids = id ? [id] : Object.keys(from);
    let n = 0;
    ids.forEach((k) => { if (!from[k]) return; to[k] = (to[k] || 0) + from[k]; n += from[k]; delete from[k]; });
    if (!n) return;
    api.persist(); S().sfx(dir === 'in' ? 'good' : 'pop');
    drawStore(); hud();
    say(dir === 'in' ? `${NUM[n] || n} 개를 창고에 넣었어요.` : `${NUM[n] || n} 개를 바구니에 담았어요. 시장이나 빵집에 가져가요.`);
  }

  // 저금통
  // ── 맡기기(정기 예금): 맡길 때 1일·3일·5일을 고르고, 오래 맡길수록 이자율이 높다(총 이자 5% · 10% · 15%, 만기에 한 번 붙는다).
  //    만기가 지나도 이자가 더 쌓이지 않는다 — 날짜가 되면 찾아가야 한다(늦게 찾아도 이자는 그대로). 만기 전에 찾으면 맡긴 별만 돌려받는다.
  //    맡기는 별은 아이가 모은 별(충전 별은 못 맡긴다)이고, 찾은 별(원금+이자)은 저금통(saved)에 들어가 목표 짓기에 쓸 수 있다.
  const TERMS = [{ d: 1, r: 0.05 }, { d: 3, r: 0.10 }, { d: 5, r: 0.15 }], DEP_MAX = 5, DEP_SUM = 200; // DEP_SUM: 맡긴 별을 모두 더해 이만큼까지(이자가 끝없이 불어나지 않게). 이미 더 맡긴 것은 그대로 이자를 준다
  const depLeft = () => Math.max(0, DEP_SUM - deps().reduce((a, p) => a + p.n, 0));
  const deps = () => { const b = T().bank; if (!Array.isArray(b.deps)) b.deps = []; return b.deps; };
  const depInt = (p) => Math.ceil(p.n * p.r);
  const isDue = (p) => Date.now() >= p.due;
  const dueIn = (p) => { const ms = Math.max(0, p.due - Date.now()), d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000); return d ? `${d}일 ${h}시간` : h ? `${h}시간 ${m}분` : `${Math.max(1, m)}분`; };
  let depDays = 1;
  function deposit(n, days) {
    const t = T(), term = TERMS.find((x) => x.d === days);
    if (!depLeft()) { S().sfx('nope'); return say(`맡기기는 모두 더해 별 ${DEP_SUM}개까지예요. 맡긴 것을 찾으면 또 맡길 수 있어요.`); }
    n = Math.min(n, mine(), depLeft());
    if (!term || n <= 0) return;
    if (deps().length >= DEP_MAX) { S().sfx('nope'); return say(`맡긴 것이 ${DEP_MAX}개나 있어요. 날짜가 된 것을 먼저 찾아요.`); }
    api.save().stars -= n;
    deps().push({ n, d: days, r: term.r, at: Date.now(), due: Date.now() + days * 86400000 });
    t.stat.eco.saved = (t.stat.eco.saved || 0) + n; mon().saved += n; t.stat.eco.deps = (t.stat.eco.deps || 0) + 1;
    api.persist(); S().sfx('coin'); drawBank(); hud();
    FX().burstAt($('.vl-dep .vl-pig-pic'), { n: 6, spread: 60 });
    say([`별 ${n}개를 ${days}일 동안 맡겼어요.`, `${days}일 뒤에 찾으면 이자 ${depInt({ n, r: term.r })}개가 붙어요.`, G.tier() ? `${n}개의 ${Math.round(term.r * 100)}%가 ${depInt({ n, r: term.r })}개예요.` : '날짜가 되면 꼭 찾으러 와요.']);
  }
  function collect(i) {
    const t = T(), p = deps()[i];
    if (!p) return;
    const got = isDue(p) ? depInt(p) : 0;
    deps().splice(i, 1);
    t.bank.saved += p.n + got;
    if (got) { t.bank.intTotal = (t.bank.intTotal || 0) + got; t.stat.eco.interest = (t.stat.eco.interest || 0) + got; const m = mon(); m.interest = (m.interest || 0) + got; }
    api.persist(); S().sfx(got ? 'win' : 'coin'); drawBank(); hud();
    if (got) { FX().burstAt($('.vl-pig-pic'), { n: 12, spread: 80 }); api.confetti(16); }
    say(got ? [`맡긴 별 ${p.n}개와 이자 ${got}개를 찾았어요!`, '모두 저금통에 넣어 두었어요. 기다린 만큼 별이 늘었어요. 이것을 이자라고 해요.'] : [`날짜가 되기 전에 찾아서 이자는 없어요. 맡긴 별 ${p.n}개만 저금통에 넣었어요.`, '다음에는 날짜까지 기다려 봐요.']);
  }
  const dueCount = () => deps().filter(isDue).length;
  function drawBank() {
    const t = T(), left = GOALS.filter((g) => !hasBuilt(g.id));
    if (!left.some((g) => g.id === t.bank.goal)) t.bank.goal = left.length ? left[0].id : null;
    const g = GOALS.find((x) => x.id === t.bank.goal), saved = t.bank.saved, c = mine();
    const goals = GOALS.map((x) => `<button class="vl-goal${x.id === t.bank.goal ? ' on' : ''}${hasBuilt(x.id) ? ' built' : ''}" data-goal="${x.id}"><i>${pic(`site_${x.id}`, x.icon)}</i><b>${x.name}</b><em>${hasBuilt(x.id) ? '다 지었어요' : `⭐ ${x.cost}`}</em></button>`).join('');
    const amt = (list, max) => list.filter((n) => n <= max).map((n) => `<button class="vl-amt" data-n="${n}">${n}</button>`).join('') + (max > 0 ? `<button class="vl-amt" data-n="${max}">모두</button>` : '');
    const full = g && saved >= g.cost;
    const sel = TERMS.some((x) => x.d === depDays) ? depDays : 1;
    const depRows = deps().map((p, i) => `<div class="vl-dep-row${isDue(p) ? ' due' : ''}"><span>⭐ ${p.n} · ${p.d}일 · 이자 ⭐ ${depInt(p)}</span>${isDue(p) ? `<button class="big-btn small go" data-collect="${i}">찾기 ⭐ ${p.n + depInt(p)}</button>` : `<em>${dueIn(p)} 뒤</em><button class="big-btn small ghost" data-collect="${i}">지금 찾기 (이자 없음)</button>`}</div>`).join('');
    const depHtml = `<div class="vl-pig vl-dep"><div class="vl-pig-top"><span class="vl-pig-pic">🏦</span><div class="vl-pig-txt"><b>맡기기 — 날짜를 정해 맡기면 이자가 붙어요</b><em>1일 5% · 3일 10% · 5일 15%. 모두 더해 별 ${DEP_SUM}개까지 맡겨요. 날짜가 되면 찾아가요. 늦게 찾아도 이자는 그대로이고, 날짜 전에 찾으면 이자가 없어요.${t.bank.intTotal ? ` 지금까지 받은 이자 ⭐ ${t.bank.intTotal}` : ''}</em></div></div>
      <div class="vl-io"><div><small>며칠 맡길까요?</small><div class="vl-amts" data-terms>${TERMS.map((x) => `<button class="vl-amt${x.d === sel ? ' on' : ''}" data-days="${x.d}">${x.d}일 · ${Math.round(x.r * 100)}%</button>`).join('')}</div></div>
        <div><small>얼마를 맡길까요? (모은 별 ${c} · ${depLeft()}개 더 맡길 수 있어요)</small><div class="vl-amts" data-io="dep">${amt([10, 50, 100], Math.min(c, depLeft())) || `<span class="vl-none">${c ? '맡긴 것을 찾으면 또 맡길 수 있어요' : '맡길 별이 없어요'}</span>`}</div></div></div>
      ${depRows ? `<div class="vl-dep-list">${depRows}</div>` : ''}</div>`;
    body().innerHTML = `${banner('bank', '갖고 싶은 것을 정하고 조금씩 모아요. 넣고 빼는 것은 언제든 괜찮아요. 날짜를 정해 맡기면 이자가 붙어요.')}
      <div class="vl-goals">${goals}</div>
      ${g ? `<div class="vl-pig"><div class="vl-pig-top"><span class="vl-pig-pic">${npic('owl')}</span><div class="vl-pig-txt"><b>${g.icon} ${g.name}까지</b><span class="vl-bar"><i style="width:${Math.min(100, (saved / g.cost) * 100)}%"></i></span><em>🐷 ${saved} / ${g.cost}</em></div></div>
        ${full ? `<button class="big-btn go" data-build="${g.id}">다 모았어요! ${g.name} 짓기</button>` : ''}
        <div class="vl-io"><div><small>넣기 (모은 별 ${c})</small><div class="vl-amts" data-io="in">${amt([10, 50, 100], c) || '<span class="vl-none">넣을 별이 없어요</span>'}</div></div>
          <div><small>빼기 (저금 ${saved})</small><div class="vl-amts" data-io="out">${amt([10, 50, 100], saved) || '<span class="vl-none">저금한 별이 없어요</span>'}</div></div></div></div>`
    : '<div class="vl-empty"><i>🎉</i><p>정한 것을 모두 지었어요!<br>저금한 별은 언제든 뺄 수 있어요.</p></div>'}
      ${depHtml}`;
  }
  function bankMove(dir, n) {
    const t = T();
    if (dir === 'in') { n = Math.min(n, mine()); if (n <= 0) return; api.save().stars -= n; t.bank.saved += n; t.stat.eco.saved = (t.stat.eco.saved || 0) + n; mon().saved += n; } else { n = Math.min(n, t.bank.saved); if (n <= 0) return; t.bank.saved -= n; api.save().stars = mine() + n; }
    api.persist();
    S().sfx('coin');
    const g = GOALS.find((x) => x.id === t.bank.goal);
    drawBank(); hud();
    FX().burstAt($('.vl-pig-pic'), { n: 6, spread: 60 });
    if (dir === 'in' && g) say(t.bank.saved >= g.cost ? `다 모았어요! 이제 ${eul(g.name)} 지을 수 있어요.` : `별 ${n}개를 넣었어요. ${g.name}까지 별 ${g.cost - t.bank.saved}개 남았어요.`);
    else if (dir === 'out') say([`별 ${n}개를 뺐어요.`, '필요할 때 쓰는 것도 좋은 생각이에요.']);
  }
  function build(id) {
    const t = T(), g = GOALS.find((x) => x.id === id);
    if (!g || hasBuilt(id) || t.bank.saved < g.cost) return;
    t.bank.saved -= g.cost;
    t.built.push(id);
    api.persist();
    S().sfx('fanfare'); api.confetti(40);
    show('home');
    say(`차곡차곡 모아서 ${eul(g.name)} 지었어요! 정말 대단해요, 친구!`);
  }

  // 마을 일
  function drawJobs() {
    const t = T(), goals = t.edu.goals;
    const list = QUESTS.slice().sort((a, b) => (goals.some((g) => b.g.includes(g)) ? 1 : 0) - (goals.some((g) => a.g.includes(g)) ? 1 : 0) || (t.quests[a.id] ? 1 : 0) - (t.quests[b.id] ? 1 : 0));
    body().innerHTML = `${banner('village', '마을 주민을 도와 필요한 것을 만들어요.')}
      <div class="vl-jobs">${list.map((q) => { const s = SITES.find((x) => x.id === q.id); return `<button class="vl-job${t.quests[q.id] ? ' done' : ''}" data-quest="${q.id}"><span class="vl-job-pic">${spic(s)}</span><b>${q.name}</b>
        <span class="vl-tags">${q.g.map((g) => `<i style="--gc:${edu(g).color}">${edu(g).name}</i>`).join('')}</span>
        <em>${t.quests[q.id] ? '✅ 만들었어요 · 다시 해 보기' : `처음 만들면 ⭐ ${QUEST_STARS}`}</em></button>`; }).join('')}</div>`;
  }
  /** 마을 일(q)이나 부탁(r)을 시작한다: 먼저 주민이 부탁하는 말, 그다음 단계들 */
  function drawQuest(id) {
    if (id) { const q = quest(id); cur = { kind: 'quest', title: q.name, def: q, i: -1, miss: 0, back: 'jobs', npc: q.npc, ask: q.ask, end: questDone }; }
    intro();
  }
  function drawTask(id) {
    if (id) { const r = REQUESTS.find((x) => x.id === id) || todaysRequests().find((x) => x.id === id); cur = { kind: 'req', title: `${NPCS[r.npc].name}의 부탁`, def: r, i: -1, miss: 0, back: 'home', npc: r.npc, ask: r.ask, end: reqDone }; }
    if (cur.i < 0) intro(); else drawStep();
  }
  function intro() {
    if (cur.i >= 0) return drawStep();
    const who = cur.who || { name: NPCS[cur.npc].name, pic: npic(cur.npc) };
    body().innerHTML = `<div class="vl-talk"><span class="vl-npc">${who.pic}</span><b class="vl-who">${who.name}</b><p>${cur.ask}</p><button class="big-btn go" data-next>${who.go || '좋아요, 도울게요!'}</button></div>`;
    later(350, () => sayThen(cur.ask, () => { const b = view === 'task' && cur && cur.i < 0 && body().querySelector('[data-next]'); if (b) b.click(); }));
  }
  /** 단계 하나를 그린다. 틀리면 까닭이나 힌트를 주고 다시 — 벌은 없다. 한 번에 맞혔는지는 보호자 기록에 남는다 */
  function drawStep() {
    const def = cur.def, st = G.step(def.steps[cur.i], hash(`${today()}|${def.id || ''}|${cur.i}|${def.steps[cur.i].tpl || def.steps[cur.i].ask || ''}`)), g = Array.isArray(def.g) ? def.g[0] : def.g;
    cur.st = st; // 지금 보이는 단계(나이대에 맞게 바뀐 것)
    const dots = def.steps.length > 1 ? `<div class="vl-dots">${def.steps.map((s, i) => `<i class="${i < cur.i ? 'ok' : i === cur.i ? 'now' : ''}"></i>`).join('')}</div>` : '';
    const b = body();
    let miss = 0;
    const bad = () => { miss++; };
    const next = () => {
      const gs = gstat(g); if (miss) { gs.hint++; wk().hint++; mon().hint++; } else { gs.ok++; wk().ok++; mon().ok++; }
      G.mark(st, miss);
      S().sfx('letter'); FX().burstAt(b.querySelector('.vl-step'), { n: 12, spread: 140 });
      later(1100, () => { cur.i++; if (cur.i >= def.steps.length) cur.end(); else drawStep(); });
    };
    if (st.t === 'pickv') return G.drawPick(b, st, dots, bad, next);
    if (st.t === 'word') {
      const hear = () => (st.en ? sayEn(st.word) : say(st.word));
      b.innerHTML = `<div class="vl-step">${dots}${st.cho ? '' : `<button class="vl-hear" data-hear aria-label="다시 듣기"><span class="vl-step-pic">${st.pic}</span><i>🔊</i></button>`}<p>${st.ask}</p>
        <div class="vl-choices">${shuffle([st.word, ...st.others]).map((w) => `<button class="vl-choice${st.en ? ' en' : ''}" data-w="${w}">${w}</button>`).join('')}</div></div>`;
      later(350, st.cho ? () => say(st.ask) : hear);
      b.querySelector('.vl-step').onclick = (e) => {
        if (e.target.closest('[data-hear]')) { S().sfx('tap'); return hear(); }
        const c = e.target.closest('[data-w]');
        if (!c || b.querySelector('.vl-choice.ok')) return;
        if (c.dataset.w === st.word) { c.classList.add('ok'); learned(st.word); if (st.en) sayEn(st.word); else say(['맞아요!', st.word]); next(); } else { bad(); c.classList.add('no'); S().sfx('nope'); FX().shake(c); if (st.en) { say('다시 들어 봐요.'); setTimeout(hear, 1300); } else say(['다시 들어 봐요.', st.word]); }
      };
    } else if (st.t === 'num') {
      const ok = st.ok, wrong = shuffle([ok - 2, ok - 1, ok + 1, ok + 2].filter((x) => x > 0)).slice(0, 2);
      const items = st.n ? `<div class="vl-items">${Array.from({ length: st.n }, () => `<i>${st.icon}</i>`).join('')}</div>` : st.show ? `<div class="vl-show">${st.show}</div>` : '';
      b.innerHTML = `<div class="vl-step">${dots}${items}<p>${st.ask}</p><div class="vl-choices">${shuffle([ok, ...wrong]).map((n) => `<button class="vl-choice num" data-w="${n}">${n}</button>`).join('')}</div></div>`;
      later(350, () => say(st.ask));
      b.querySelector('.vl-step').onclick = (e) => {
        const c = e.target.closest('[data-w]');
        if (!c || b.querySelector('.vl-choice.ok')) return;
        if (+c.dataset.w === ok) { c.classList.add('ok'); say(['맞아요!', NUM[ok] || String(ok)]); return next(); }
        bad(); c.classList.add('no'); S().sfx('nope'); FX().shake(c);
        say(st.n ? '같이 세어 볼까요?' : '천천히 다시 생각해 봐요.');
        if (st.n) { const its = [...b.querySelectorAll('.vl-items i')]; its.forEach((el) => el.classList.remove('lit')); its.forEach((el, k) => later(1500 + k * 650, () => { el.classList.add('lit'); S().sfx('pop'); })); }
      };
    } else if (st.t === 'choose') {
      const opts = shuffle(st.opts.map((o, i) => ({ o, i })));
      b.innerHTML = `<div class="vl-step${st.read ? ' gw-rd' : ''}">${dots}${st.pic ? `<span class="vl-step-pic">${st.pic}</span>` : ''}${st.read ? G.readHtml(st.read) : ''}<p>${st.ask}</p>
        <div class="vl-opts">${opts.map((x) => `<button class="vl-opt" data-c="${x.i}"><i>${x.o[0]}</i><b>${x.o[1]}</b></button>`).join('')}</div><p class="vl-whyp" hidden></p></div>`;
      later(350, () => say(st.ask));
      b.querySelector('.vl-step').onclick = (e) => {
        const c = e.target.closest('[data-c]');
        if (!c || b.querySelector('.vl-opt.ok')) return;
        const w = b.querySelector('.vl-whyp'); w.hidden = false; w.textContent = st.why;
        if (+c.dataset.c === 0) { c.classList.add('ok'); S().sfx('good'); say(['맞아요!', st.why]); const r = run; setTimeout(() => { if (r === run) next(); }, 2600); } else { bad(); c.classList.add('no'); S().sfx('nope'); FX().shake(c); say(['다시 생각해 볼까요?', st.why]); }
      };
    } else if (st.t === 'gather') {
      let n = 0;
      b.innerHTML = `<div class="vl-step">${dots}<p>${st.ask}</p>
        <div class="vl-basket"><b id="vlCount">0</b><span>/ ${st.n}개</span></div>
        <div class="vl-pool">${Array.from({ length: st.pool }, (_, i) => `<button class="vl-rock" data-r="${i}">${st.icon}</button>`).join('')}</div>
        <button class="big-btn go" data-ok>다 모았어요!</button></div>`;
      later(350, () => say(st.ask));
      b.querySelector('.vl-step').onclick = (e) => {
        const r = e.target.closest('[data-r]');
        if (r) { const on = r.classList.toggle('in'); n += on ? 1 : -1; S().sfx(on ? 'pop' : 'tap'); $('#vlCount').textContent = n; if (on && n <= 10) say(NUM[n]); return; }
        if (!e.target.closest('[data-ok]') || b.querySelector('.vl-step.fin')) return;
        if (n === st.n) { b.querySelector('.vl-step').classList.add('fin'); say([NUM[st.n], '딱 맞아요!']); next(); } else { bad(); S().sfx('nope'); FX().shake($('.vl-basket')); say(n === 0 ? `아직 하나도 없어요. ${eul(st.name)} 눌러서 모아요.` : n < st.n ? `지금은 ${NUM[n]} 개예요. ${st.n - n}개 더 모아요.` : `지금은 ${NUM[n] || n} 개예요. ${n - st.n}개를 다시 내려놓아요.`); }
      };
    } else if (st.t === 'order') {
      let k = 0;
      const cards = shuffle(st.cards.map((c, i) => ({ c, i })));
      b.innerHTML = `<div class="vl-step">${dots}<p>${st.ask}</p>
        <div class="vl-order${st.tiles ? ' gw-tiles' : ''}">${cards.map((x) => `<button class="vl-card" data-o="${x.i}"><i>${x.c[0]}</i><b>${x.c[1]}</b><u></u></button>`).join('')}</div></div>`;
      later(350, () => say(st.ask));
      b.querySelector('.vl-step').onclick = (e) => {
        const c = e.target.closest('[data-o]');
        if (!c || c.classList.contains('ok')) return;
        if (+c.dataset.o === k) { c.classList.add('ok'); c.querySelector('u').textContent = k + 1; S().sfx('good'); say(st.cards[k][1]); k++; if (k === st.cards.length) next(); } else { bad(); S().sfx('nope'); FX().shake(c); say(k === 0 ? '무엇을 가장 먼저 할까요? 다시 생각해 봐요.' : '그건 조금 뒤에 해요. 그다음에는 무엇을 할까요?'); }
      };
    } else if (st.t === 'shape') {
      const SH = { circle: '<circle cx="32" cy="32" r="24"/>', tri: '<path d="M32 8 58 54H6z"/>', square: '<rect x="9" y="9" width="46" height="46" rx="4"/>' };
      b.innerHTML = `<div class="vl-step">${dots}<p>${st.ask}</p>
        <div class="vl-choices">${shuffle(st.shapes).map(([id, name]) => `<button class="vl-choice shape" data-s="${id}" aria-label="${name}"><svg viewBox="0 0 64 64">${SH[id]}</svg></button>`).join('')}</div></div>`;
      later(350, () => say(st.ask));
      b.querySelector('.vl-step').onclick = (e) => {
        const c = e.target.closest('[data-s]');
        if (!c || b.querySelector('.vl-choice.ok')) return;
        const name = st.shapes.find((s) => s[0] === c.dataset.s)[1];
        if (c.dataset.s === st.ok) { c.classList.add('ok'); say(['맞아요!', name]); next(); } else { bad(); c.classList.add('no'); S().sfx('nope'); FX().shake(c); say(`그건 ${name}예요. ${eul(st.okName || '맞는 모양')} 찾아봐요.`); }
      };
    }
  }
  function questDone() {
    const t = T(), q = cur.def, first = !t.quests[q.id], s = SITES.find((x) => x.id === q.id);
    t.quests[q.id] = (t.quests[q.id] || 0) + 1;
    if (!t.built.includes(q.id)) t.built.push(q.id);
    if (first) api.save().stars += QUEST_STARS; // 별은 처음 한 번만
    t.helped[q.npc] = (t.helped[q.npc] || 0) + 1;
    api.persist();
    S().sfx('fanfare'); api.confetti(40);
    body().innerHTML = `<div class="vl-talk"><span class="vl-built">${spic(s)}</span><span class="vl-npc small">${npic(q.npc)}</span><p>${q.done}</p>
      ${first ? `<p class="vl-prize">⭐ 별 ${QUEST_STARS}개를 받았어요!</p>` : '<p class="vl-sub">다시 해도 참 잘했어요!</p>'}
      <button class="big-btn go" data-vgo="home">마을에서 볼래요 ▶</button></div>`;
    hud();
    if (first) later(500, () => FX().starsTo(body().querySelector('.vl-built'), $('#town .star-pill'), 6, () => S().sfx('coin')));
    later(300, () => say(q.done));
    checkLevel();
  }
  function reqDone() {
    const t = T(), r = cur.def, st = reqState(), first = !st.done.includes(r.id), n = NPCS[r.npc];
    let got = 0, weekPaid = false;
    if (first) {
      st.done.push(r.id);
      got = reqCoins(r); addCoins(got);
      t.reqN++;
      t.helped[r.npc] = (t.helped[r.npc] || 0) + 1;
      gstat(r.g).req++; wk().req++; mon().req++;
      if (r.g === 'share') { t.stat.eco.shared = (t.stat.eco.shared || 0) + 1; BD.saw('share'); }
      // 주간 목표: 고른 목표 쪽 부탁(목표를 안 골랐으면 아무 부탁)을 센다. 채우면 한 주에 한 번 별을 준다
      const w = weekState();
      if (!t.edu.goals.length || t.edu.goals.includes(r.g)) w.n++;
      if (!w.paid && w.n >= WEEK_NEED) { w.paid = 1; api.save().stars += WEEK_STARS; weekPaid = true; }
      // 내일 고맙다는 편지가 온다. 세 번째마다 작은 선물(별)이 들어 있다 — 정해진 차례이지 뽑기가 아니다
      t.mail.push({ f: r.npc, d: dayStr(dayNo(today()) + 1), c: t.reqN % 3 === 0 ? 10 : 0, r: 0 });
      if (t.mail.length > 30) t.mail = t.mail.slice(-30);
    }
    api.persist();
    S().sfx('win'); api.confetti(24);
    body().innerHTML = `<div class="vl-talk"><span class="vl-npc">${npic(r.npc)}</span><b class="vl-who">${n.name}</b><p>${n.thanks}</p>
      ${first ? `<p class="vl-prize">⭐ 별 ${got}개를 받았어요!</p>` : '<p class="vl-sub">오늘은 벌써 들어준 부탁이에요. 다시 해도 참 잘했어요!</p>'}
      ${weekPaid ? `<p class="vl-prize">🎉 이번 주 목표를 채웠어요! ⭐ 별 ${WEEK_STARS}개</p>` : ''}
      <button class="big-btn go" data-vgo="home">마을로 돌아가요 ▶</button></div>`;
    hud();
    if (weekPaid) later(600, () => FX().starsTo(body().querySelector('.vl-npc'), $('#town .star-pill'), 8, () => S().sfx('coin')));
    later(300, () => say(weekPaid ? [n.thanks, '이번 주 목표도 채웠어요! 정말 대단해요.'] : n.thanks));
    checkLevel();
  }

  // 우편함 — 도와준 주민이 다음 날 편지를 보낸다
  const LETTERS = ['어제 도와줘서 정말 고마웠어요. 친구 덕분에 하루가 즐거웠어요.', '친구가 도와준 일을 마을 사람들에게 자랑했어요. 또 놀러 와요!', '친구는 참 마음이 따뜻해요. 오늘도 좋은 하루 보내요.', '도와준 것을 잊지 않을게요. 다음에 또 만나요, 친구!'];
  function drawMail() {
    const t = T(), n = dayNo(today());
    const list = t.mail.map((m, i) => ({ m, i })).filter((x) => dayNo(x.m.d) <= n).reverse();
    const wait = t.mail.length - list.length;
    body().innerHTML = `<div class="vl-mails">${BD.mailHtml()}${list.map(({ m, i }) => `<button class="vl-mail${m.r ? ' read' : ''}" data-mail="${i}"><span class="vl-mail-pic">${npic(m.f)}</span><div><b>${NPCS[m.f].name}${m.r ? '' : ' <u>새 편지</u>'}</b><p>${LETTERS[i % LETTERS.length]}</p>${m.c ? `<em>${m.r ? `🎁 별 ${m.c}개를 받았어요` : '🎁 작은 선물이 들어 있어요'}</em>` : ''}</div></button>`).join('')
      || (BD.mailHtml() ? '' : `<div class="vl-empty"><i>📭</i><p>아직 편지가 없어요.<br>${wait ? '어제 도와준 주민의 편지가 내일 도착해요.' : '주민의 부탁을 들어주면 다음 날 편지가 와요.'}</p></div>`)}
      ${list.length && wait ? `<p class="vl-sub">내일 도착할 편지가 ${wait}통 있어요.</p>` : ''}</div>`;
  }
  function openMail(i, btn) {
    const t = T(), m = t.mail[i];
    if (!m) return;
    S().sfx('tap');
    say([`${NPCS[m.f].name}의 편지예요.`, LETTERS[i % LETTERS.length]]);
    if (m.r) return;
    m.r = 1;
    if (m.c) { addCoins(m.c); S().sfx('coin'); FX().fly('⭐', btn, $('#town .star-pill'), { size: 30, arc: 80, dur: 600 }).then(hud); }
    api.persist();
    drawMail(); hud();
  }

  // 우리 집 — 가구는 모두 별로 산다(f.coin·f.star 는 예전 구분이 남은 값 이름일 뿐, 둘 다 별 값이다)
  const ALL_FURN = FURN.concat(ROOM_FURN), ALL_SLOTS = SLOTS.concat(...Object.values(ROOM_SLOTS));
  const furn = (id) => ALL_FURN.find((f) => f.id === id);
  function drawBed(tabs) {
    const t = T();
    const placed = SLOTS.map((s) => { const f = furn(t.room[s.id]); return f ? `<span class="vl-furn s-${s.id}" style="left:${s.at[0]}%;top:${s.at[1]}%;height:${s.at[2]}%">${ipic(f)}</span>` : ''; }).join('');
    const slots = SLOTS.map((s) => { const f = furn(t.room[s.id]); return `<button class="vl-slot${f ? ' on' : ''}" data-slot="${s.id}"><i>${f ? ipic(f) : '＋'}</i><b>${s.name}</b></button>`; }).join('');
    const EPA = window.EP1_ART || {}, suit = api.save().suit, me = (suit && suit !== 'hero' && EPA[`hero_suit_${suit}`]) || EPA.hero_down_0; // 방 안에 서 있는 나(만들어 둔 내 캐릭터 그림 그대로)
    body().innerHTML = `${tabs}<div class="vl-room" ${ART().bg_room ? 'style="background-image:url(assets/village/bg_room.webp)"' : ''}>${placed}${me ? `<img class="vl-me" src="${me.src}" alt="" draggable="false">` : ''}</div>
      <div class="vl-slots">${slots}</div>
      <p class="vl-sub">자리를 눌러 가구를 놓아요.</p>
      <div class="vl-row center"><button class="big-btn small ghost" data-vgo="book">📒 도감</button><button class="big-btn small ghost" data-vgo="card">🏅 자랑 카드</button><button class="big-btn small go" data-vgo="home">밖으로 나가요 ▶</button></div>`;
    if (!t.seenRoom) { t.seenRoom = 1; api.persist(); later(400, () => say('여기는 친구의 방이에요. 농장에서 번 별로 가구를 놓아 볼까요?')); }
  }
  function slotSheet(sid) {
    const t = T(), s = ALL_SLOTS.find((x) => x.id === sid);
    S().sfx('tap');
    const cards = ALL_FURN.filter((f) => f.slot === sid).map((f) => {
      const own = t.own[f.id], on = t.room[sid] === f.id;
      return `<button class="vl-seed fur${on ? ' on' : ''}" data-furn="${f.id}"><i>${ipic(f)}</i><b>${f.name}</b><em>${on ? '놓여 있어요 · 치우기' : own ? '놓기' : f.coin ? `⭐ ${f.coin}` : `⭐ ${f.star}`}</em></button>`;
    }).join('');
    overlay(`<h2>${s.name} 자리에 무엇을 놓을까요?</h2><div class="vl-seeds furs">${cards}</div>`, (e) => {
      const b = e.target.closest('[data-furn]');
      if (!b) return;
      const f = furn(b.dataset.furn);
      if (t.room[sid] === f.id) { delete t.room[sid]; S().sfx('tap'); } else if (t.own[f.id]) { t.room[sid] = f.id; S().sfx('good'); } else if (f.coin) {
        if (coins() < f.coin) { S().sfx('nope'); FX().shake(b); return say(`별이 ${f.coin - coins()}개 더 있어야 해요. 조금 더 모아서 다시 와요.`); }
        return pay(f.coin, `furn:${f.id}`, (ok) => {
          if (!ok) return payFail(b);
          t.own[f.id] = 1; t.room[sid] = f.id; S().sfx('buy'); say(`${eul(f.name)} 놓았어요! 방이 더 멋져졌어요.`);
          api.persist(); closeOverlay(); drawRoom(); hud();
        });
      } else {
        if (api.stars() < f.star) { S().sfx('nope'); FX().shake(b); return say(`별이 ${f.star - api.stars()}개 더 있어야 해요. 공부하고 놀면 별이 모여요.`); }
        return pay(f.star, `furn:${f.id}`, (ok) => {
          if (!ok) { S().sfx('nope'); FX().shake(b); return say('지금은 살 수 없어요. 조금 뒤에 다시 해 봐요.'); }
          t.own[f.id] = 1; t.room[sid] = f.id; S().sfx('buy'); say(`${eul(f.name)} 놓았어요! 방이 더 멋져졌어요.`);
          api.persist(); closeOverlay(); drawRoom(); hud();
        });
      }
      api.persist(); closeOverlay(); drawRoom(); hud();
    });
  }

  // 도감 — 기르고, 돌보고, 만들고, 배우고, 도운 것이 쌓인다
  function drawBook() {
    const t = T();
    const cell = (on, p, name, sub) => `<span class="vl-cell${on ? ' on' : ''}"><i>${on ? p : '❔'}</i><b>${on ? name : '???'}</b>${on && sub ? `<small>${sub}</small>` : ''}</span>`;
    const sec = (title, cells, n, all) => `<h3>${title} <em>${n}/${all}</em></h3><div class="vl-cells">${cells}</div>`;
    const crops = CROPS.map((c) => cell(t.stat.harvest[c.id], ipic(c), c.name, `${t.stat.harvest[c.id]}개`)).join('');
    const anis = ANIMALS.map((a) => cell(t.animals[a.id], ipic(a), a.name, `${t.stat.harvest[a.gives] || 0}개 받음`)).join('');
    const made = RECIPES.map((r) => cell(t.stat.made[r.id], ipic(r), r.name, `${t.stat.made[r.id]}개`)).join('');
    const folk = Object.keys(NPCS).map((k) => cell(t.helped[k], npic(k), NPCS[k].name, `${'♥'.repeat(friendOf(k))} ${FRIEND[friendOf(k)][1]}`)).join('');
    const tales = TALES.map((x) => cell(t.tales[x.id], x.icon, x.name, '지혜 배지')).join('');
    const words = Object.keys(t.stat.words);
    body().innerHTML = `<div class="vl-book">
      ${sec('기른 것', crops, CROPS.filter((c) => t.stat.harvest[c.id]).length, CROPS.length)}
      ${sec('돌본 동물', anis, ANIMALS.filter((a) => t.animals[a.id]).length, ANIMALS.length)}
      ${sec('만든 것', made, RECIPES.filter((r) => t.stat.made[r.id]).length, RECIPES.length)}
      ${sec('도와준 주민', folk, Object.keys(NPCS).filter((k) => t.helped[k]).length, Object.keys(NPCS).length)}
      ${sec('지혜 배지', tales, TALES.filter((x) => t.tales[x.id]).length, TALES.length)}
      ${PGM.bookHtml(cell, sec)}
      <h3>배운 낱말 <em>${words.length}개</em></h3><div class="vl-wordlist">${words.map((w) => `<span class="vl-tag word"><b>${w}</b></span>`).join('') || '<span class="vl-none">아직 없어요</span>'}</div></div>`;
  }

  // 지혜 이야기 — 위험한 약속을 알아차리는 짧은 그림 이야기. 등장인물의 일이고, 아이의 별은 걸리지 않는다
  function drawTales() {
    const t = T();
    body().innerHTML = `<div class="vl-tales">${TALES.map((x) => `<button class="vl-tale${t.tales[x.id] ? ' done' : ''}" data-tale="${x.id}"><span class="vl-tale-pic">${pic(x.art, x.icon, 'wide')}</span><b>${x.name}</b><em>${t.tales[x.id] ? '✅ 지혜 배지를 받았어요' : '이야기 듣기'}</em></button>`).join('')}</div>
      <p class="vl-sub">너무 쉬운 약속은 멈추고, 싫어요 하고 말하고, 믿을 수 있는 어른에게 알려요.</p>`;
  }
  function drawTale(id) {
    if (id) { const x = TALES.find((y) => y.id === id); cur = { kind: 'tale', title: x.name, def: x, i: 0, back: 'tales' }; }
    const x = cur.def, sc = x.scenes[cur.i], b = body(), last = cur.i === x.scenes.length - 1;
    const head = `<span class="vl-tale-big">${pic(x.art, x.icon, 'wide')}</span><div class="vl-dots">${x.scenes.map((s, i) => `<i class="${i < cur.i ? 'ok' : i === cur.i ? 'now' : ''}"></i>`).join('')}</div>`;
    const go = () => { cur.i++; if (cur.i >= x.scenes.length) taleDone(); else drawTale(); };
    if (sc.say) {
      b.innerHTML = `<div class="vl-step tale">${head}<p>${sc.say}</p><button class="big-btn go" data-tgo>${last ? '끝!' : '다음 ▶'}</button></div>`;
      later(350, () => sayThen(sc.say, () => { const n = view === 'tale' && body().querySelector('[data-tgo]'); if (n) n.click(); }));
      b.querySelector('[data-tgo]').onclick = () => { S().sfx('tap'); run++; api.hush(); window.AutoNext.cancel('line'); go(); };
      return;
    }
    const opts = shuffle(sc.opts.map((o, i) => ({ o, i })));
    b.innerHTML = `<div class="vl-step tale">${head}<p>${sc.q}</p><div class="vl-opts">${opts.map((y) => `<button class="vl-opt" data-c="${y.i}"><i>${y.o[0]}</i><b>${y.o[1]}</b></button>`).join('')}</div><p class="vl-whyp" hidden></p></div>`;
    later(350, () => say(sc.q));
    b.querySelector('.vl-step').onclick = (e) => {
      const c = e.target.closest('[data-c]');
      if (!c || b.querySelector('.vl-opt.ok')) return;
      const w = b.querySelector('.vl-whyp'); w.hidden = false; w.textContent = sc.why;
      const gs = gstat('eco');
      if (+c.dataset.c === 0) { c.classList.add('ok'); S().sfx('good'); if (b.querySelector('.vl-opt.no')) { gs.hint++; wk().hint++; } else { gs.ok++; wk().ok++; } say(['맞아요!', sc.why]); const r = run; setTimeout(() => { if (r === run) go(); }, 3200); } else { c.classList.add('no'); S().sfx('nope'); FX().shake(c); say(['다시 생각해 볼까요?', sc.why]); }
    };
  }
  function taleDone() {
    const t = T(), x = cur.def, first = !t.tales[x.id];
    t.tales[x.id] = 1;
    api.persist();
    S().sfx('fanfare'); api.confetti(30);
    body().innerHTML = `<div class="vl-talk"><span class="vl-built">${x.icon}</span><p>${first ? '지혜 배지를 받았어요!' : '다시 들어도 좋은 이야기예요.'}</p><p class="vl-sub">멈추기 · 싫어요 하고 말하기 · 어른에게 알리기</p><div class="vl-row center"><button class="big-btn small ghost" data-vgo="tales">📖 다른 이야기</button><button class="big-btn go" data-vgo="home">마을로 돌아가요 ▶</button></div></div>`;
    say([first ? '지혜 배지를 받았어요!' : '다시 들어도 좋은 이야기예요.', '수상한 약속을 만나면 멈추고, 싫어요 하고 말하고, 어른에게 알려요.']);
    checkLevel();
  }

  // 자랑 카드
  function facts() {
    const t = T();
    return {
      built: SITES.filter((s) => s.id !== 'house' && hasBuilt(s.id)),
      harvest: ITEMS.filter((c) => t.stat.harvest[c.id] || t.stat.made[c.id]).map((c) => ({ c, n: (t.stat.harvest[c.id] || 0) + (t.stat.made[c.id] || 0) })),
      words: Object.keys(t.stat.words), earned: t.stat.earned || 0, saved: t.bank.saved, helped: t.reqN,
    };
  }
  const talkList = () => { const g = T().edu.goals, src = g.length ? g : ['eco', 'share', 'ko']; const d = dayNo(today()); return [0, 1, 2].map((i) => { const e = edu(src[i % src.length]); return e.talk[(d + Math.floor(i / src.length)) % e.talk.length]; }); };
  function drawCard() {
    const f = facts(), name = api.name ? api.name() : '';
    const none = '<span class="vl-none">아직 없어요</span>';
    body().innerHTML = `<div class="vl-brag"><h2>🏅 ${name ? `${name}의 ` : ''}마을 자랑 카드</h2>
      <dl>
        <dt>우리 마을</dt><dd><span class="vl-tag"><b>${LV().name} · ${level()}단계</b></span><span class="vl-tag"><b>🤝 부탁 ${f.helped}번 들어줌</b></span></dd>
        <dt>내가 만든 것</dt><dd>${f.built.map((s) => `<span class="vl-tag">${spic(s)}<b>${s.name}</b></span>`).join('') || none}</dd>
        <dt>내가 기르고 만든 것</dt><dd>${f.harvest.map((h) => `<span class="vl-tag">${ipic(h.c)}<b>${h.c.name} ${h.n}개</b></span>`).join('') || none}</dd>
        <dt>내가 배운 낱말</dt><dd>${f.words.map((w) => `<span class="vl-tag word"><b>${w}</b></span>`).join('') || none}</dd>
        <dt>팔아서 번 별 · 저금</dt><dd><span class="vl-tag"><b>⭐ ${f.earned}</b></span><span class="vl-tag"><b>🐷 ${f.saved}</b></span></dd>
      </dl>
      <div class="vl-askme"><b>엄마 아빠, 이렇게 물어봐 주세요</b><p>${talkList().map((q) => `· ${q}`).join('<br>')}</p></div></div>`;
    later(400, () => say('친구가 만든 마을이에요. 엄마 아빠에게 보여 주고 자랑해 봐요!'));
  }

  // ── 고르기 판(씨앗 고르기 · 낱말 고르기 · 세기) ────────────
  // ══ 마을 생활 2: 마을 밖(숲·강가·언덕·바닷가) · 모으기 · 박물관 · 마을기업 · 납품 계약 · 계절과 잔치 · 집의 방들 · 작품 ══
  // 내용은 village_life.js, 땅은 world_data.js. 여기서는 그것을 세우고 돌린다. 고정된 말은 SAY 에 모아 둔다(녹음 목록에 실린다).
  const AREA_NAME = { trail: '숲길', street: '상점 거리', home: '우리 집', village: '마을', farm: '농장', forest: '숲', river: '강가', hill: '언덕', beach: '바닷가', playground: '놀이터' };
  const AREA_ICON = { trail: '🥾', street: '🛍️', home: '🏠', village: '🏡', farm: '🌱', forest: '🌲', river: '🎣', hill: '🌬️', beach: '🏖️', playground: '🛝' };
  const SAY = {
    umbTake: '무지개 우산을 꺼내 썼어요! 이제 비를 맞지 않아요.', umbBack: '우산을 탈탈 털어서 우산꽂이에 꽂아 두었어요.', umbDry: '오늘은 비가 오지 않아요. 우산을 골라 두면 비 오는 날 그 우산을 꺼내 써요.', umbHint: '집 앞 우산꽂이에서 우산을 골라 꺼내 쓸 수 있어요.',
    umbAsk: '어떤 우산을 쓸까요? 하나를 골라요.', umbChose: '우산을 골라 두었어요. 비 오는 날 꺼내 써요.', umbBuyAsk: '별 100개로 이 우산을 살까요?', umbPoor: '별이 조금 모자라요. 별을 더 모아서 다시 와요.',
    forest: '숲에 왔어요. 곤충과 꽃을 찾아볼까요?', river: '강가에 왔어요. 나루터에서 낚시를 할 수 있어요.', hill: '언덕에 왔어요. 바람이 시원하게 불어요.', beach: '바닷가에 왔어요. 모래밭에서 조개를 찾아볼까요?',
    again: '또 만났어요. 도감에 벌써 있어요.', fishRest: '오늘은 물고기들이 쉬고 있어요. 내일 또 와요.', fishWait: '낚싯대를 드리우고 조용히 기다려요.',
    museum: '여기는 마을 박물관이에요. 친구가 찾은 것들이 전시되어 있어요.',
    firmLoaded: '맡겼어요. 내일이면 다 돼요. 기다리는 동안 다른 일을 해요.', firmWait: '지금 열심히 만드는 중이에요. 내일 찾으러 와요.', firmNone: '바구니에 재료가 모자라요. 농장에서 거두어 와요.', firmUp: '설비를 고쳤어요! 이제 한 번에 더 많이 만들 수 있어요.', firmFull: '오늘은 더 맡길 수 없어요. 설비가 하루에 할 수 있는 만큼만 해요.', firmNew: '마을기업을 세웠어요! 이제 재료를 맡기면 다음 날 찾아갈 수 있어요.',
    depotNone: '창고가 비었어요. 거둔 것을 창고에 넣어 두면 실어 보낼 수 있어요.', depotBack: '이웃 마을에 판 값이 돌아왔어요!',
    dealDone: '약속한 대로 납품했어요! 약속을 지키면 믿음이 쌓여요.', dealShort: '아직 개수가 모자라요. 서두르지 않아도 돼요. 이번 주 안에만 가져오면 돼요.',
    power: '친환경 발전소예요. 바람과 햇빛으로 전기를 만들어서 공기가 깨끗해요.', powerEnd: '전기를 아끼면 지구가 좋아해요.',
    snow: '눈이 내려요. 따뜻하게 입고 놀아요.', snowman: '눈사람이에요! 겨울에는 따뜻하게 입고 놀아요.', festGift: '잔치에 와 줘서 고마워요! 잔치 도장을 받았어요.',
    lockForest: '숲 가는 길은 마을이 2단계가 되면 열려요.', lockRiver: '강가 가는 길은 마을이 3단계가 되면 열려요.', lockHill: '언덕 가는 길은 마을이 4단계가 되면 열려요.', lockBeach: '바닷가 가는 길은 마을이 5단계가 되면 열려요.',
    paint: '색을 골라서 마음껏 그려 봐요.', paintName: '작품에 이름을 지어 줄까요? 낱말을 하나씩 골라요.', paintAbout: '무엇을 생각하며 그렸나요?', paintDone: '멋진 작품이에요! 거실에 걸어 둘게요. 엄마 아빠도 볼 수 있어요.',
    storyGo: '노란 하트가 뜬 곳으로 가 볼까요? 오늘의 이야기가 기다려요.',
    room_living: '거실이에요. 친구가 그린 작품이 벽에 걸려요.', room_yard: '정원이에요. 숲에서 찾은 꽃이 여기에 피어요.', room_art: '미술방이에요. 그림을 그리고 이름을 지어 줘요.', room_pet: '단짝의 방이에요. 단짝이 여기에서 쉬어요.',
  };
  const POWER_STEP = D.H.C('전기를 아끼려면 어떻게 할까요?', [['💡', '안 쓰는 불을 꺼요'], ['📺', '아무도 안 봐도 켜 두어요']], '안 쓰는 전기를 끄면 지구가 깨끗해져요.');
  const TALE_AT = [[1960, 600], [2620, 1250], [1080, 800], [2700, 1660], [1300, 1230]]; // 아직 안 들은 지혜 이야기가 놓이는 자리
  const season = () => { const m = +today().slice(5, 7); return SEASONS.find((s) => s.months.includes(m)) || SEASONS[0]; };
  /** 달마다 첫 주말(토요일과 그 이튿날)에 광장에서 잔치가 열린다 */
  function festival() {
    const wd = new Date(dayNo(today()) * 86400000).getUTCDay(), dd = +today().slice(8), m = +today().slice(5, 7);
    return (wd === 6 && dd <= 7) || (wd === 0 && dd >= 2 && dd <= 8) ? FESTIVALS.find((f) => f.m.includes(m)) : null;
  }
  const gate = (k) => level() >= WD.GATES[k];
  const sign = (out, id, x, y, name, label, act) => out.push(art('prop_signpost', x, y, 124, { id, name, col: { r: 14 }, label, act }));
  const signTo = (out, k, x, y, name, lockSay) => sign(out, `to_${k}`, x, y, gate(k) ? name : `🔒 ${name}`, gate(k) ? `${AREA_ICON[k]} ${AREA_NAME[k]} 가기` : `🔒 ${AREA_NAME[k]} 가는 길`, () => { if (gate(k)) return travel(k); S().sfx('pop'); tell(lockSay); });

  function villageExtra(out) {
    const t = T(), L = WD.LOTS;
    signTo(out, 'forest', 3450, 1000, '숲 가는 길 →', SAY.lockForest);
    if (hasBuilt('bridge')) {
      signTo(out, 'river', 3480, 2180, '강가 가는 길 →', SAY.lockRiver);
      out.push(box(art('bld_museum', L.museum[0], L.museum[1], 320, { id: 'museum', name: '박물관', emoji: '🏛️', label: '🏛️ 박물관에 들어가기', act: () => goIn('museum') })));
      firmEnt(out, firm('juice'), L.juice); firmEnt(out, firm('depot'), L.depot);
    }
    const tl = TALES.find((x) => !t.tales[x.id]);
    if (tl) { const p = TALE_AT[TALES.indexOf(tl) % TALE_AT.length]; out.push({ id: 'tale_spot', x: p[0], y: p[1], h: 64, w: 60, emoji: '📖', name: '지혜 이야기', nameBg: 'rgba(226,230,255,.94)', badge: '📖', col: { r: 14 }, label: `📖 ${tl.name}`, act: () => goIn('tale', tl.id) }); }
    const f = festival();
    if (f) out.push(art(`prop_fest_${season().id}`, 1800, 1520, 300, { id: 'fest', name: f.name, emoji: '🎪', noShadow: 1, reach: 170, badge: t.fest[today().slice(0, 7)] ? null : '🎉', label: `🎉 ${f.name} 즐기기`, act: () => joinFest(f) }));
    const sn = season().id; // 철마다 광장 둘레의 모습이 달라진다
    const SPOTS = [[1240, 1030], [2300, 1010], [2850, 1020], [3380, 1400], [2420, 1335], [1300, 1760], [2300, 1760]];
    if (sn === 'spring') SPOTS.forEach(([x, y], i) => out.push(art('prop_cherry', x, y, 280 + (i % 3) * 14, { id: `cherry${i}`, col: { r: 20 }, deco: 1 })));
    if (sn === 'summer') SPOTS.forEach(([x, y], i) => out.push(art('prop_sunflowers', x, y, 156 + (i % 3) * 10, { id: `sunf${i}`, col: { r: 22 }, deco: 1 })));
    if (season().id === 'winter') out.push(art('prop_snowman', 2050, 1300, 120, { id: 'snowman', emoji: '⛄', col: { r: 26 }, label: '⛄ 눈사람 보기', act: () => { S().sfx('pop'); tell(SAY.snowman); } }));
  }
  function joinFest(f) {
    const t = T(), k = today().slice(0, 7), first = !t.fest[k];
    S().sfx('fanfare'); api.confetti(30); W().cheer(1.4);
    if (first) { t.fest[k] = f.name; api.persist(); refreshWorld(); }
    tell(first ? [f.say, SAY.festGift] : f.say);
  }
  function forestEnts() {
    const out = [];
    collectEnts('bug', out); collectEnts('flower', out);
    sign(out, 'toVillage', 150, 720, '← 마을 가는 길', '🏡 마을 가기', () => travel('village', [3440, 1150]));
    out.push(art('prop_board', WD.PLACE.guide[0], WD.PLACE.guide[1], 130, { id: 'guide', name: '숲 도감판', col: { box: [90, 24] }, label: '📒 찾은 것 보기', act: () => goIn('museum') }));
    FR.forestEnts(out); // 숲길 들머리
    return out.concat(curArea.deco.filter((e) => !(e.x > 2280 && e.x < 2600 && e.y > 640 && e.y < 960)));
  }
  function riverEnts() {
    const out = [], P = WD.PLACE, g = gotToday();
    out.push(art('prop_dock', P.dock[0], P.dock[1] + 90, 170, { id: 'dock', name: '나루터', emoji: '🎣', noShadow: 1, reach: 210, badge: (g.cast || 0) < ST.castMax() ? '🎣' : null, label: '🎣 낚시하기', act: fish }));
    sign(out, 'toVillage', 150, 480, '← 마을 가는 길', '🏡 마을 가기', () => travel('village', [3440, 2316]));
    signTo(out, 'beach', 2450, 480, '바닷가 가는 길 →', SAY.lockBeach);
    out.push(art('prop_board', 1460, 590, 130, { id: 'guide', name: '물고기 도감판', col: { box: [90, 24] }, label: '📒 찾은 것 보기', act: () => goIn('museum') }));
    return out.concat(curArea.deco);
  }
  function hillEnts() {
    const out = [], P = WD.PLACE;
    firmEnt(out, firm('mill'), P.mill);
    out.push(box(art('bld_power', P.power[0], P.power[1], 300, { id: 'power', name: '친환경 발전소', emoji: '🔋', label: '🔋 발전소 구경하기', act: powerAct })));
    sign(out, 'toFarm', 2290, 640, '농장 가는 길 →', '🌱 농장 가기', () => travel('farm', [160, 850]));
    return out.concat(curArea.deco);
  }
  function beachEnts() {
    const out = [];
    collectEnts('sea', out);
    sign(out, 'toRiver', 150, 480, '← 강가 가는 길', '🎣 강가 가기', () => travel('river', [2440, 640]));
    return out.concat(curArea.deco);
  }
  function powerAct() {
    S().sfx('good'); tell(SAY.power);
    later(4200, () => {
      cur = { kind: 'er', title: '🔋 친환경 발전소', def: { g: 'nature', steps: [POWER_STEP] }, i: 0, miss: 0, back: 'home', end: () => { const e = T().stat.eco; e.green = (e.green || 0) + 1; api.persist(); show('home'); later(400, () => tell(SAY.powerEnd)); } };
      show('task');
    });
  }

  // ── 모으기: 날마다 네 가지가 나타난다. 잡거나 꺾어 가지 않고, 도감에 싣고 놓아준다 ──
  function gotToday() { const t = T(); if (t.got.d !== today()) t.got = { d: today(), ids: {}, cast: 0 }; if (!t.got.ids) t.got.ids = {}; return t.got; }
  function collectEnts(kind, out) {
    const C = COLLECT[kind], pts = WD.SPOTS[kind], g = gotToday(), n0 = hash(`${kind}|${today()}`), t = T();
    for (let i = 0; i < 4; i++) {
      const it = C.list[(n0 + i * 5) % C.list.length], p = pts[(n0 + i * 3) % pts.length], key = `${kind}${i}`;
      if (g.ids[key]) continue;
      out.push(art(`item_${it[0]}`, p[0], p[1], kind === 'bug' ? 52 : 58, { id: `col_${key}`, emoji: it[2], wander: kind === 'bug' ? 46 : 0, speed: 26, noShadow: kind !== 'bug', badge: t.col[it[0]] ? null : '✨', label: C.label, act: () => { const fin = () => { g.ids[key] = 1; found(kind, it); }; if (C.tool) W().tool({ src: vsrc(C.tool), emoji: '🥅', h: 70, dur: 1.2, swings: 2, amp: 0.5, hand: 'net', n: 1, tip: '🥅 잠자리채를 잡고 휙!', done: fin }); else pickUp(`item_${it[0]}`, it[2], 1, `${it[2]} ${eul(it[1])} 살짝 잡아 가까이 봐요`, fin); } }));
    }
  }
  function found(kind, it) {
    const C = COLLECT[kind], t = T(), first = !t.col[it[0]];
    t.col[it[0]] = (t.col[it[0]] || 0) + 1; mon().col++;
    api.persist(); refreshWorld();
    const h = W().hero(); W().burst(h.x, h.y - 90, 12);
    if (!first) { S().sfx('good'); return tell([it[1], SAY.again]); }
    S().sfx('fanfare'); api.confetti(18);
    overlay(`<h2>${C.icon} 새로 찾았어요!</h2><span class="vl-built">${pic(`item_${it[0]}`, it[2])}</span><p><b>${it[1]}</b></p><p class="vl-sub">${C.free}</p><button class="big-btn go" data-x>좋아요!</button>`);
    say([it[1], C.free]);
    checkLevel();
  }
  function fish() {
    const C = COLLECT.fish, g = gotToday();
    if ((g.cast || 0) >= ST.castMax()) { S().sfx('pop'); return tell(SAY.fishRest); }
    const got = () => { const it = C.list[hash(`fish|${today()}|${g.cast || 0}`) % C.list.length]; g.cast = (g.cast || 0) + 1; return it; };
    if (!window.Fishing) { tell(SAY.fishWait); return W().tool({ src: vsrc(C.tool), emoji: '🎣', h: 84, dur: 2.4, swings: 1, amp: 0.22, drops: 1, done: () => found('fish', got()) }); }
    // 나루터 낚시: 공통 낚시 장면(fishing.js) — 낚싯대를 잡고 뒤로 당겨 던지고, 찌가 쏙 들어가면 톡톡 연타해 잡는다. 잡은 것은 도감(found)으로
    const EP = window.EP1_ART || {}, suit = api.save().suit || 'hero', ha = (suit !== 'hero' && EP[`hero_suit_${suit}`]) || EP.hero_down_0;
    window.Fishing.start({ C: extCtx(), title: '🎣 나루터 낚시', sub: () => `오늘 ${g.cast || 0}/${ST.castMax()}`, cls: 'river', figure: ha ? `<img src="${ha.src}" alt="" draggable="false">` : '<span class="vl-emo">🧒</span>',
      deco: '<span class="fg-lily" style="left:82%;top:60%">🌾</span><span class="fg-lily" style="left:60%;top:86%">🪨</span>',
      ctl: () => '<div class="vl-row center"><button class="big-btn ghost" data-x>그만하기</button></div>',
      onCast: () => ({ wait: 1500 + Math.random() * 2000 }), pick: () => ({ pull: 1, it: C.list[hash(`fish|${today()}|${g.cast || 0}`) % C.list.length] }),
      jump: (c) => pic(`item_${c.it[0]}`, c.it[2]), gotHint: (c) => `${c.it[1]}${batchim(c.it[1]) ? '을' : '를'} 잡았어요!`,
      onCaught: () => found('fish', got()),
      onIdle: (q) => { if (!q) say([SAY.fishWait, window.Fishing.SAY.grab]); } });
  }
  const hasEx = (x) => x.ids.some((id) => (api.save().done || {})[id]);
  function drawMuseum() {
    const t = T();
    const cell = (on, p, name, sub, sayIt) => `<span class="vl-cell${on ? ' on' : ''}"${on && sayIt ? ` data-say="${sayIt}"` : ''}><i>${on ? p : '❔'}</i><b>${on ? name : '???'}</b>${on && sub ? `<small>${sub}</small>` : ''}</span>`;
    const secs = Object.keys(COLLECT).map((k) => { const C = COLLECT[k], n = C.list.filter((x) => t.col[x[0]]).length; return `<h3>${C.icon} ${C.name} <em>${n}/${C.list.length}</em>${gate(C.area) ? '' : ` <small>🔒 ${AREA_NAME[C.area]}에서 찾아요</small>`}</h3><div class="vl-cells">${C.list.map((x) => cell(t.col[x[0]], pic(`item_${x[0]}`, x[2]), x[1], `${t.col[x[0]]}번 만남`, x[1])).join('')}</div>`; }).join('');
    const ex = EXHIBITS.map((x) => cell(hasEx(x), pic(x.art, x.icon), x.name, '모험에서 찾음', x.say)).join('');
    const fests = Object.keys(t.fest).length;
    body().innerHTML = `${banner('village', SAY.museum)}<div class="vl-book">${secs}${FR.bookHtml(cell)}${extCall('museumHtml', cell).join('')}<h3>🚀 모험에서 가져온 것 <em>${EXHIBITS.filter(hasEx).length}/${EXHIBITS.length}</em></h3><div class="vl-cells">${ex}</div><p class="vl-sub">이야기 모험(공룡 · 바다 · 별)을 끝내면 전시물이 놓여요.${fests ? ` · 🎉 잔치 도장 ${fests}개` : ''}</p></div>`;
    if (!t.seenMuseum) { t.seenMuseum = 1; api.persist(); later(400, () => say(SAY.museum)); }
  }

  // ── 마을기업: 별을 모아 세운다(투자). 재료를 맡기면 다음 날 만든 것을 찾아간다(기다림). 설비를 고치면 한 번에 더 만든다 ──
  let firmId = '';
  const firm = (id) => FIRMS.find((f) => f.id === id);
  const firmReady = (st) => !!(st && st.n > 0 && st.d !== today());
  const shipPay = (c) => Math.ceil(c.price * 1.15); // 실어 보내면 하루 기다리는 대신 조금 더 받는다
  function firmEnt(out, f, at) {
    const st = T().firms[f.id];
    if (!st) return out.push(art('bld_site', at[0], at[1], 150, { id: `firm_${f.id}`, name: `${f.name} 자리`, nameBg: 'rgba(255,244,214,.92)', col: { box: [200, 50] }, badge: level() >= f.lv ? '🏗️' : null, label: `🏗️ ${f.name} 세우기`, act: () => foundFirm(f) }));
    out.push(box(art(f.art, at[0], at[1], f.id === 'mill' ? 400 : 300, { id: `firm_${f.id}`, name: f.name, emoji: f.icon, fxk: f.id === 'juice' && st.n ? 'smoke' : null, fxx: 22, badge: firmReady(st) ? '🎁' : null, label: `${f.icon} ${f.name}에 들어가기`, act: () => goIn('firm', f.id) })));
  }
  function foundFirm(f) {
    S().sfx('tap');
    if (level() < f.lv) return tell(`${f.name}${batchim(f.name) ? '은' : '는'} 마을이 ${f.lv}단계가 되면 세울 수 있어요.`);
    overlay(`<h2>${f.icon} ${f.name}</h2><span class="vl-built">${pic(f.art, f.icon)}</span><p>${f.say}</p><p class="vl-sub">마을기업은 한 번 세우면 계속 일해요. 세우는 데 ⭐ ${f.cost}가 들어요. (지금 ⭐ ${coins()})</p><button class="big-btn go" data-found>${coins() >= f.cost ? `⭐ ${f.cost}로 세우기` : `⭐ ${f.cost - coins()} 더 모아야 해요`}</button>`, (e) => {
      const b = e.target.closest('[data-found]');
      if (!b) return;
      if (coins() < f.cost) { S().sfx('nope'); FX().shake(b); return say(`별이 ${f.cost - coins()}개 더 있어야 해요. 조금 더 모아서 다시 와요.`); }
      pay(f.cost, `firm:${f.id}`, (ok) => {
        if (!ok) return payFail(b);
        const t = T();
        t.firms[f.id] = { lv: 1, n: 0 }; t.stat.eco.invest = (t.stat.eco.invest || 0) + f.cost;
        api.persist(); closeOverlay(); S().sfx('fanfare'); api.confetti(40); refreshWorld(); hud();
        tell(SAY.firmNew);
      });
    });
    later(300, () => say(f.say));
  }
  function drawFirm(id) {
    if (id) firmId = id;
    const t = T(), f = firm(firmId), st = t.firms[f.id], cap = f.cap[st.lv - 1], ready = firmReady(st), n = st.n || 0;
    let main;
    if (f.ship) {
      const has = ITEMS.filter((c) => t.bag[c.id]);
      main = ready ? `<div class="vl-firm-out"><span class="vl-built">🚚</span><p>${SAY.depotBack}</p><button class="big-btn go" data-firm="take">⭐ ${st.pay} 받기</button></div>`
        : `<p class="vl-firm-need">🚚 오늘 실은 짐 <b>${n}/${cap}</b>${n ? ` · 내일 ⭐ ${st.pay}가 돌아와요` : ''}</p><div class="vl-keeps">${has.map((c) => `<button class="vl-keep" data-firm="ship" data-id="${c.id}"><i>${ipic(c)}</i><b>${c.name}</b><em>${t.bag[c.id]}개</em><small>하나 싣기 · ⭐ ${shipPay(c)}</small></button>`).join('') || `<span class="vl-none">${SAY.depotNone}</span>`}</div>`;
    } else {
      const o = item(f.out), need = Object.entries(f.in), can = need.every(([k, m]) => (t.carry[k] || 0) >= m) && n < cap;
      main = ready ? `<div class="vl-firm-out"><span class="vl-built">${ipic(o)}</span><p>${o.name} ${n * f.n}개가 다 됐어요!</p><button class="big-btn go" data-firm="take">🧺 바구니에 담기</button></div>`
        : `<p class="vl-firm-need">${need.map(([k, m]) => `${ipic(item(k))} ${item(k).name} ${m}개`).join(' ＋ ')} ➜ ${ipic(o)} ${o.name} ${f.n}개</p>
          <p class="vl-sub">바구니에 ${need.map(([k]) => `${item(k).name} ${t.carry[k] || 0}개`).join(', ')} · 오늘 맡긴 묶음 <b>${n}/${cap}</b></p>
          <button class="big-btn go${can ? '' : ' off'}" data-firm="load">한 묶음 맡기기</button>${n ? `<p class="vl-sub">${SAY.firmWait}</p>` : ''}`;
    }
    const up = st.lv === 1 && t.edu.age >= 3 ? `<button class="big-btn small ghost" data-firm="up">🔧 설비 고치기 ⭐ ${f.up} · 하루 ${f.cap[1]}${f.ship ? '개' : '묶음'}까지</button>` : st.lv === 2 ? '<p class="vl-sub">🔧 설비를 고쳐서 더 많이 일해요.</p>' : '';
    body().innerHTML = `${banner('village', f.say)}<div class="vl-firm"><span class="vl-firm-pic">${pic(f.art, f.icon)}</span><div class="vl-firm-main">${main}${up}</div></div>`;
    if (!st.seen) { st.seen = 1; api.persist(); later(400, () => say(f.say)); }
  }
  function firmDo(act, id, btn) {
    const t = T(), f = firm(firmId), st = t.firms[f.id], cap = f.cap[st.lv - 1];
    if (act === 'take') {
      if (!firmReady(st)) return;
      if (f.ship) { addCoins(st.pay); t.stat.earned = (t.stat.earned || 0) + st.pay; mon().earned += st.pay; S().sfx('coin'); }
      else { const n = st.n * f.n; t.carry[f.out] = (t.carry[f.out] || 0) + n; t.stat.made[f.out] = (t.stat.made[f.out] || 0) + n; S().sfx('fanfare'); }
      t.stat.eco.firm = (t.stat.eco.firm || 0) + 1; st.n = 0; st.pay = 0; st.d = '';
    } else if (act === 'load' || act === 'ship') {
      if (firmReady(st)) return;
      if ((st.n || 0) >= cap) { S().sfx('nope'); return say(SAY.firmFull); }
      if (act === 'load') {
        if (!Object.entries(f.in).every(([k, m]) => (t.carry[k] || 0) >= m)) { S().sfx('nope'); FX().shake(btn); return say(SAY.firmNone); }
        Object.entries(f.in).forEach(([k, m]) => { t.carry[k] -= m; if (!t.carry[k]) delete t.carry[k]; });
      } else {
        if (!t.bag[id]) return;
        t.bag[id]--; if (!t.bag[id]) delete t.bag[id];
        st.pay = (st.pay || 0) + shipPay(item(id)); t.stat.sold = (t.stat.sold || 0) + 1;
      }
      st.n = (st.n || 0) + 1; st.d = today(); S().sfx('good');
      if (act === 'load' || st.n === 1) say(SAY.firmLoaded);
    } else if (act === 'up') {
      if (st.lv !== 1) return;
      if (coins() < f.up) { S().sfx('nope'); FX().shake(btn); return say(`별이 ${f.up - coins()}개 더 있어야 해요. 조금 더 모아서 다시 와요.`); }
      return pay(f.up, `firmup:${f.id}`, (ok) => {
        if (!ok) return payFail(btn);
        st.lv = 2; t.stat.eco.invest = (t.stat.eco.invest || 0) + f.up; S().sfx('fanfare'); api.confetti(24); say(SAY.firmUp);
        api.persist(); drawFirm(); hud();
      });
    }
    api.persist(); drawFirm(); hud();
  }
  // ── 납품 계약: 한 주에 하나. 약속한 개수를 가져오면 약속한 값을 받는다. 못 채워도 벌이 없고, 다음 주에 새 계약이 온다 ──
  function deal() {
    const t = T();
    if (t.deal.k !== weekKey()) {
      const ok = CONTRACTS.filter((c) => crop(c.item) || t.animals[(ANIMALS.find((a) => a.gives === c.item) || {}).id]), pool = ok.length ? ok : CONTRACTS.slice(0, 1);
      t.deal = { k: weekKey(), i: CONTRACTS.indexOf(pool[hash(`deal|${weekKey()}`) % pool.length]) };
    }
    return t.deal;
  }
  function dealHtml() {
    const t = T(), d = deal(), c = CONTRACTS[d.i], it = item(c.item), have = t.carry[c.item] || 0;
    return `<div class="vl-deal${d.done ? ' done' : ''}"><span class="vl-stall-pic">${ipic(it)}</span><div><b>📜 이번 주 납품 계약 · ${c.who}</b><p>${it.name} ${c.n}개를 가져오면 ⭐ ${c.pay}${d.done ? ' — ✅ 약속을 지켰어요!' : ` · 바구니에 ${Math.min(have, c.n)}/${c.n}`}</p></div>${d.done ? '' : '<button class="big-btn small go" data-deal>납품하기</button>'}</div>`;
  }
  function dealDo(btn) {
    const t = T(), d = deal(), c = CONTRACTS[d.i];
    if (d.done) return;
    if ((t.carry[c.item] || 0) < c.n) { S().sfx('nope'); FX().shake(btn); return say(SAY.dealShort); }
    t.carry[c.item] -= c.n; if (!t.carry[c.item]) delete t.carry[c.item];
    d.done = 1; addCoins(c.pay);
    t.stat.earned = (t.stat.earned || 0) + c.pay; mon().earned += c.pay; t.stat.sold = (t.stat.sold || 0) + c.n; t.stat.eco.deals = (t.stat.eco.deals || 0) + 1;
    api.persist(); S().sfx('fanfare'); api.confetti(24); drawMarket(); hud(); say(SAY.dealDone);
  }

  // ── 우리 집: 침실 · 거실 · 정원 · 미술방 · 단짝 방 ──
  let roomId = 'bed';
  const meSrc = () => { const EPA = window.EP1_ART || {}, suit = api.save().suit, me = (suit && suit !== 'hero' && EPA[`hero_suit_${suit}`]) || EPA.hero_down_0; return me ? me.src : ''; };
  function drawRoom(rid) {
    if (rid) roomId = rid;
    const t = T(), R = ROOMS.find((r) => r.id === roomId && level() >= r.lv) || ROOMS[0];
    roomId = R.id;
    const tabs = `<div class="vl-rooms">${ROOMS.map((r) => `<button class="vl-roomtab${r.id === R.id ? ' on' : ''}${level() < r.lv ? ' lock' : ''}" data-room="${r.id}">${level() < r.lv ? '🔒' : r.icon} ${r.name}</button>`).join('')}</div>`;
    if (R.id === 'bed') return drawBed(tabs);
    const me = meSrc() ? `<img class="vl-me" src="${meSrc()}" alt="" draggable="false">` : '';
    const RS = ROOM_SLOTS[R.id] || [];
    const placed = RS.slice().sort((a, b) => (b.flat || 0) - (a.flat || 0)).map((sl) => { const f = furn(t.room[sl.id]); return f ? `<span class="vl-furn s-${sl.id}${sl.flat ? ' flat' : ''}" style="left:${sl.at[0]}%;top:${sl.at[1]}%;height:${sl.at[2]}%">${ipic(f)}</span>` : ''; }).join('');
    const slots = `<div class="vl-slots n${RS.length}">${RS.map((sl) => { const f = furn(t.room[sl.id]); return `<button class="vl-slot${f ? ' on' : ''}" data-slot="${sl.id}"><i>${f ? ipic(f) : '＋'}</i><b>${sl.name}</b></button>`; }).join('')}</div>`;
    const scene = (inner) => `<div class="vl-room r-${R.id}" style="background-image:url(assets/village/${R.bg}.webp)">${placed}${inner}${me}</div>${slots}`;
    const out = '<button class="big-btn small go" data-vgo="home">밖으로 나가요 ▶</button>';
    let html;
    if (R.id === 'living') html = `${scene(t.works.slice(-3).map((w, i) => `<span class="vl-hang h${i}"><img src="${w.img}" alt="" draggable="false"><b>${w.name}</b></span>`).join(''))}<p class="vl-sub">${t.works.length ? '친구가 그린 작품이 걸려 있어요.' : '미술방에서 그림을 그리면 여기에 걸려요.'}</p><div class="vl-row center"><button class="big-btn small ghost" data-vgo="book">📒 도감</button><button class="big-btn small ghost" data-vgo="card">🏅 자랑 카드</button>${out}</div>`;
    else if (R.id === 'yard') { const fl = COLLECT.flower.list.filter((x) => t.col[x[0]]); html = `${scene(fl.map((x, i) => `<span class="vl-bloom" style="left:${[6, 19, 32, 58, 71, 84][i]}%">${pic(`item_${x[0]}`, x[2])}</span>`).join(''))}<p class="vl-sub">숲에서 찾은 꽃이 정원에 피어요 · ${fl.length}/${COLLECT.flower.list.length}</p><div class="vl-row center">${out}</div>`; }
    else if (R.id === 'art') html = `${scene(`<button class="vl-easel" data-paint>${pic('prop_easel', '🎨')}<b>🎨 그림 그리기</b></button>`)}<div class="vl-works">${t.works.slice().reverse().map((w) => `<span class="vl-work"><img src="${w.img}" alt="" draggable="false"><b>${w.name}</b><small>${w.about}</small></span>`).join('') || '<span class="vl-none">아직 작품이 없어요. 이젤을 눌러 그려 봐요.</span>'}</div><div class="vl-row center">${out}</div>`;
    else { const p = api.pal(); html = `${scene(p ? `<img class="vl-palbig" src="${p.src}" alt="" draggable="false">` : '')}<p class="vl-sub">${p && p.name ? `${p.name}의 방이에요. 단짝이 여기에서 쉬어요.` : SAY.room_pet}</p><div class="vl-row center"><button class="big-btn small ghost" data-petgo>🐾 단짝 돌보러 가기</button>${out}</div>`; }
    body().innerHTML = tabs + html;
    if (!t.rooms[R.id]) { t.rooms[R.id] = 1; api.persist(); later(400, () => say(SAY[`room_${R.id}`])); }
  }
  // 미술방: 그리고 → 이름을 짓고(낱말 둘을 고른다) → 무엇을 생각하며 그렸는지 고른다. 작품은 거실에 걸리고 보호자 화면에 모인다
  const PAINT = ['#e23b3b', '#f59a23', '#f7d83a', '#4fb84a', '#3a8ee6', '#8a55d8', '#f08ab8', '#7a4a2a', '#222222', '#ffffff'];
  function paint() {
    S().sfx('good');
    let color = PAINT[0], used = 0, last = null;
    overlay(`<h2>🎨 그림 그리기</h2><canvas class="vl-paint" width="400" height="300"></canvas><div class="vl-pal">${PAINT.map((c, i) => `<button class="vl-ink${i === 0 ? ' on' : ''}" data-ink="${c}" style="background:${c}" aria-label="색"></button>`).join('')}</div><div class="vl-row center"><button class="big-btn small ghost" data-wipe>🧽 지우기</button><button class="big-btn small go" data-pdone>다 그렸어요 ▶</button></div>`, (e) => {
      const ink = e.target.closest('[data-ink]');
      if (ink) { color = ink.dataset.ink; o.querySelectorAll('.vl-ink').forEach((x) => x.classList.toggle('on', x === ink)); return S().sfx('tap'); }
      if (e.target.closest('[data-wipe]')) { clear(); used = 0; return S().sfx('pop'); }
      if (e.target.closest('[data-pdone]')) { if (!used) { S().sfx('nope'); return say(SAY.paint); } const s = document.createElement('canvas'); s.width = 200; s.height = 150; s.getContext('2d').drawImage(cv, 0, 0, 200, 150); nameWork(s.toDataURL('image/webp', 0.6)); }
    });
    const o = $('#town .vl-over'), cv = o.querySelector('canvas'), c = cv.getContext('2d');
    const clear = () => { c.fillStyle = '#fffdf6'; c.fillRect(0, 0, 400, 300); };
    clear(); c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 12;
    const at = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 400, ((e.clientY - r.top) / r.height) * 300]; };
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 없어도 된다 */ } last = at(e); c.fillStyle = color; c.beginPath(); c.arc(last[0], last[1], 6, 0, 6.3); c.fill(); used++; });
    cv.addEventListener('pointermove', (e) => { if (!last) return; const p = at(e); c.strokeStyle = color; c.beginPath(); c.moveTo(last[0], last[1]); c.lineTo(p[0], p[1]); c.stroke(); last = p; used++; });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => cv.addEventListener(n, () => { last = null; }));
    later(300, () => say(SAY.paint));
  }
  function nameWork(img) {
    let a = '', b = '';
    const pic1 = `<img class="vl-workbig" src="${img}" alt="" draggable="false">`;
    const step2 = () => {
      overlay(`<h2>💭 ${a} ${b}</h2>${pic1}<p>${SAY.paintAbout}</p><div class="vl-opts col">${WORK_ABOUT.map((w, i) => `<button class="vl-opt" data-about="${i}"><b>${w}</b></button>`).join('')}</div>`, (e) => {
        const k = e.target.closest('[data-about]');
        if (!k) return;
        const t = T();
        t.works.push({ d: today(), name: `${a} ${b}`, about: WORK_ABOUT[+k.dataset.about], img });
        while (t.works.length > 8) t.works.shift();
        t.stat.works = (t.stat.works || 0) + 1; mon().works = (mon().works || 0) + 1;
        api.persist(); closeOverlay(); S().sfx('fanfare'); api.confetti(30); refreshWorld(); tell(SAY.paintDone);
      });
      later(300, () => say(SAY.paintAbout));
    };
    const step1 = () => overlay(`<h2>✏️ 작품 이름 짓기</h2>${pic1}<p>${SAY.paintName}</p><div class="vl-pickw">${WORK_WORDS[0].map((w) => `<button class="vl-wordb${a === w ? ' on' : ''}" data-wa="${w}">${w}</button>`).join('')}</div><div class="vl-pickw">${WORK_WORDS[1].map((w) => `<button class="vl-wordb${b === w ? ' on' : ''}" data-wb="${w}">${w}</button>`).join('')}</div><p class="vl-workname">${a || '○○'} ${b || '○○'}</p><button class="big-btn go" data-wnext>이 이름으로 해요 ▶</button>`, (e) => {
      const x = e.target.closest('[data-wa]'), y = e.target.closest('[data-wb]');
      if (x) { a = x.dataset.wa; S().sfx('tap'); say(a); return step1(); }
      if (y) { b = y.dataset.wb; S().sfx('tap'); say(b); return step1(); }
      if (e.target.closest('[data-wnext]')) { if (!a || !b) { S().sfx('nope'); return say(SAY.paintName); } S().sfx('good'); step2(); }
    });
    step1(); later(300, () => say(SAY.paintName));
  }
  /** 보호자 화면: 이번 달 요약 · 사회(직업)·도덕(마음)·경제(마을기업) 기록 · 아이의 작품 */
  function monthHtml() {
    const t = T(), m = mon(), eco = t.stat.eco, f = (dt, dd) => `<div><dt>${dt}</dt><dd>${dd}</dd></div>`;
    const jobs = JOBS.filter((j) => t.stat.jobs[j.id]).map((j) => `${j.icon} ${j.name} ${t.stat.jobs[j.id]}번`).join(' · ') || '아직 없음';
    const moral = STORIES.filter((s) => t.stat.moral[s.id]).map((s) => `${s.icon} ${s.name} ${t.stat.moral[s.id]}번`).join(' · ') || '아직 없음';
    const pals = Object.keys(NPCS).filter((k) => friendOf(k)).map((k) => `${NPCS[k].name}(${FRIEND[friendOf(k)][1]})`).join(', ') || '아직 없음';
    const colN = Object.keys(t.col).length, colAll = Object.values(COLLECT).reduce((a, C) => a + C.list.length, 0);
    const works = t.works.length ? `<div class="vp-works">${t.works.slice().reverse().map((w) => `<figure><img src="${w.img}" alt=""><figcaption><b>${w.name}</b><span>${w.about} · ${w.d.slice(5).replace('-', '/')}</span></figcaption></figure>`).join('')}</div>` : '<p class="vp-note">집의 미술방(마을 3단계)에서 그림을 그리고 이름을 지으면 여기에 모입니다.</p>';
    return `<section><h3>${+today().slice(5, 7)}월 요약 <em>(이번 달)</em></h3><dl class="vp-facts">${f('마을에 온 날', `${Object.keys(m.days).length}일`)}${f('들어준 부탁', `${m.req}가지`)}${f('직업 체험', `${m.jobs}번`)}${f('마음 이야기', `${m.moral}번`)}${f('새로 배운 낱말', `${m.words}개`)}${f('거둔 것', `${m.harvest}개`)}${f('번 별', m.earned)}${f('저금한 별', m.saved)}${f('도감에 실은 것', `${m.col}번`)}${f('그린 작품', `${m.works || 0}점`)}${f('한 번에 맞힘', `${m.ok}번`)}${f('도움 받고 맞힘', `${m.hint}번`)}</dl>
        <p class="vp-note">달이 바뀌면 새로 셉니다. 지난 여섯 달까지 기기에 남습니다.</p></section>
      <section><h3>사회 · 도덕 · 경제 <em>(처음부터)</em></h3><dl class="vp-list"><div><dt>사회 — 직업 체험</dt><dd>${jobs}</dd></div><div><dt>도덕 — 마음 이야기</dt><dd>${moral}</dd></div><div><dt>주민과의 사이</dt><dd>${pals}</dd></div><div><dt>마을 회의</dt><dd>${t.stat.meet || 0}번 참여 (내 의견 말하기 · 함께 정한 것 따르기)</dd></div><div><dt>경제 — 마을기업</dt><dd>${Object.keys(t.firms).length}곳을 세움 · 넣은 별 ${eco.invest || 0} · 찾아간 횟수 ${eco.firm || 0}번</dd></div><div><dt>경제 — 납품 계약</dt><dd>약속을 지킨 계약 ${eco.deals || 0}번</dd></div><div><dt>자연 — 도감</dt><dd>${colN}/${colAll}종 (잡지 않고 보고 놓아주기) · 전기 아끼기 ${eco.green || 0}번</dd></div></dl></section>
      <section><h3>아이의 작품 <em>(이름과 설명은 아이가 골랐습니다)</em></h3>${works}</section>`;
  }

  function overlay(html, onClick) {
    closeOverlay();
    const o = document.createElement('div');
    o.className = 'vl-over';
    o.innerHTML = `<div class="vl-sheet"><button class="round-btn vl-x" data-x aria-label="돌아가기">←</button>${html}</div>`;
    o.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) { S().sfx('tap'); api.hush(); run++; return closeOverlay(); } if (onClick) onClick(e); });
    $('#town').appendChild(o);
  }
  const closeOverlay = () => { const o = $('#town .vl-over'); if (o) o.remove(); };
  /** 셋 중에 고른다. 틀리면 힌트를 주고 다시 — 벌은 없다. count 가 있으면 힌트로 하나씩 같이 센다. */
  function pick(o) {
    o = G.pickUp(o); // 초등 나이대는 같은 자리에서 진짜 값으로 셈을 한다
    let miss = 0;
    overlay(`<h2>${o.title}</h2>${o.pic ? `<span class="vl-step-pic">${o.pic}</span>` : ''}${o.items ? `<div class="vl-items">${o.items.map((x) => `<i>${x}</i>`).join('')}</div>` : ''}
      <p>${o.ask}</p><div class="vl-choices">${o.choices.map((w) => `<button class="vl-choice${o.num ? ' num' : ''}" data-w="${w}">${w}</button>`).join('')}</div>`, (e) => {
      const c = e.target.closest('[data-w]');
      if (!c || $('#town .vl-over .vl-choice.ok')) return;
      if (c.dataset.w === o.ok) { c.classList.add('ok'); S().sfx('letter'); if (o.g) { const gs = gstat(o.g); if (miss) { gs.hint++; wk().hint++; } else { gs.ok++; wk().ok++; } G.mark(o, miss); } later(700, o.done); return; }
      miss++;
      c.classList.add('no'); S().sfx('nope'); FX().shake(c);
      say(o.hint(c.dataset.w));
      if (o.count) { // 하나씩 불을 켜며 같이 센다
        const its = [...document.querySelectorAll('#town .vl-over .vl-items i')];
        its.forEach((el) => el.classList.remove('lit'));
        its.forEach((el, k) => later(1500 + k * 650, () => { el.classList.add('lit'); S().sfx('pop'); }));
      }
    });
    later(300, () => say(o.voice || o.ask));
  }

  // ── 보호자: 교육 목표 · 놀이 시간 · 기록 ────────────────────
  // 보호자 화면(꾹 눌러 들어오는 곳)에서 연다. 고른 목표 쪽 부탁과 마을 일이 더 자주, 더 앞에 나온다.
  /** 보호자에게 보내는 기록(읽기만 하는 부분). 보호자 화면(parent)과 내역 보내기(game.js buildReport)가 같이 쓴다. */
  function reportHtml() {
    const t = T(), w = wk(), eco = t.stat.eco, ws = weekState();
    const goalRows = EDU.map((e) => { const s = t.stat.goal[e.id] || { req: 0, ok: 0, hint: 0 }, all = s.ok + s.hint; return `<tr class="${t.edu.goals.includes(e.id) ? 'on' : ''}"><th>${e.name}</th><td>${s.req}</td><td>${s.ok}</td><td>${s.hint}</td><td>${all ? `${Math.round((s.ok / all) * 100)}%` : '–'}</td></tr>`; }).join('');
    return `        <section><h3>이번 주</h3><dl class="vp-facts"><div><dt>들어준 부탁</dt><dd>${w.req}가지</dd></div><div><dt>새로 배운 낱말</dt><dd>${w.words}개</dd></div><div><dt>한 번에 맞힘</dt><dd>${w.ok}번</dd></div><div><dt>도움을 받고 맞힘</dt><dd>${w.hint}번</dd></div><div><dt>주간 목표</dt><dd>${ws.paid ? '채웠어요' : `${Math.min(ws.n, WEEK_NEED)}/${WEEK_NEED}`}</dd></div><div><dt>마을</dt><dd>${LV().name} ${level()}단계</dd></div></dl></section>
        <section><h3>목표별 기록 <em>(처음부터)</em></h3><table class="vp-table"><thead><tr><th></th><th>부탁</th><th>한 번에</th><th>도움 받고</th><th>스스로</th></tr></thead><tbody>${goalRows}</tbody></table>
          <p class="vp-note">'한 번에'는 힌트 없이 맞힌 단계 수, '도움 받고'는 틀린 뒤 까닭을 듣고 맞힌 단계 수입니다. 놀이 기록이며 학습 능력을 판정한 점수가 아닙니다.</p></section>
        <section><h3>별을 어떻게 썼나요</h3><dl class="vp-facts"><div><dt>팔아서 번 별</dt><dd>${t.stat.earned || 0}</dd></div><div><dt>저금통에 넣은 별</dt><dd>${eco.saved || 0}</dd></div><div><dt>씨앗·동물·가구에 쓴 별</dt><dd>${eco.spent || 0}</dd></div><div><dt>나눔 부탁</dt><dd>${eco.shared || 0}번</dd></div><div><dt>지금 가진 별</dt><dd>${coins()}</dd></div><div><dt>저금</dt><dd>${t.bank.saved}</dd></div><div><dt>맡긴 별 (정기 예금)</dt><dd>${deps().reduce((n, p) => n + p.n, 0)}${dueCount() ? ` · 찾을 것 ${dueCount()}건` : ''}</dd></div><div><dt>받은 이자</dt><dd>${t.bank.intTotal || 0}</dd></div></dl>
          <dl class="vp-facts"><div><dt>마을에서 받은 별 (팔기·부탁·직업·놀이)</dt><dd>${eco.got || 0}</dd></div><div><dt>지금 모은 별</dt><dd>${mine()}</dd></div><div><dt>충전한 별 (남은 것)</dt><dd>${api.paid ? api.paid() : 0}</dd></div><div><dt>마을에서 쓴 충전 별</dt><dd>${eco.paid || 0}</dd></div>${api.save().coinsIn ? `<div><dt>예전 코인에서 옮긴 별</dt><dd>${api.save().coinsIn}</dd></div>` : ''}</dl>
        <p class="vp-note">코인은 별과 하나로 합쳐졌습니다(코인 1개 = 별 1개). 별은 놀이 안에서만 쓰이고 돈으로 바꿀 수 없으며, 뽑기나 순위는 없습니다. 쓸 때는 아이가 모은 별부터 쓰고 모자란 만큼만 충전한 별을 씁니다. 저금통에는 모은 별만 넣습니다.</p></section>
        <section><h3>마을 생활 <em>(직접 걸어가서 한 일)</em></h3><dl class="vp-facts"><div><dt>밭 갈기</dt><dd>${t.stat.till || 0}번</dd></div><div><dt>물 주기</dt><dd>${t.stat.water || 0}번</dd></div><div><dt>거두고 모은 것</dt><dd>${sum(t.stat.harvest)}개</dd></div><div><dt>동물 먹이 주기</dt><dd>${t.stat.feed || 0}번</dd></div><div><dt>주민에게 먼저 인사</dt><dd>${t.stat.greet || 0}번</dd></div><div><dt>창고에 둔 것</dt><dd>${sum(t.bag)}개</dd></div></dl>
          <p class="vp-note">농사는 밭 갈기 → 씨앗 심기 → 물 주기 → 기다리기 → 거두기 → 창고 → 시장의 차례로 합니다. 물이 마르면 자라기를 멈추고 기다릴 뿐, 시들거나 잃지 않습니다.</p></section>
        ${ST.parentHtml()}
        ${extCall('parentHtml').join('')}
        ${PGM.parentHtml()}
        ${HM.parentHtml()}
        ${BD.parentHtml()}${window.PetNeeds ? window.PetNeeds.parentHtml() : ''}
        ${FR.parentHtml()}
        ${monthHtml()}
        <section><h3>오늘 아이와 나눌 이야기</h3><ul class="vp-talk">${talkList().map((q) => `<li>${q}</li>`).join('')}</ul></section>`;
  }
  function parent() {
    if (extState !== 2) return extLoad(parent);
    const old = $('.vl-parent'); if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'vl-parent';
    const draw = () => {
      const t = T();
      el.innerHTML = `<div class="vp-sheet"><button class="round-btn vp-x" data-px aria-label="돌아가기">←</button>
        <h2>교육 목표 · 마을 기록</h2>
        <section><h3>아이 나이</h3><div class="vp-chips">${AGES.map((a, i) => `<button class="vp-chip${t.edu.age === i ? ' on' : ''}" data-age="${i}">${a}</button>`).join('')}</div><p class="vp-note">나이에 맞는 부탁만 나옵니다. 8~9세·10~12세를 고르면 부탁·직업 체험·농장과 시장의 셈·안전 약속이 초등 수준으로 바뀌고, 할 일 수첩과 마을 프로젝트가 열립니다. 예전에 고른 나이대는 그대로입니다.</p></section>
        ${G.parentHtml()}
        <section><h3>교육 목표 <em>(셋까지 · ${t.edu.goals.length}/3)</em></h3><div class="vp-chips">${EDU.map((e) => `<button class="vp-chip goal${t.edu.goals.includes(e.id) ? ' on' : ''}" data-goal="${e.id}" style="--gc:${e.color}">${e.name}</button>`).join('')}</div>
          <p class="vp-note">고른 목표 쪽 부탁이 하루 세 가지 중 두 가지 이상 나오고, 마을 일과 주간 목표도 그쪽으로 맞춰집니다. 고르지 않으면 골고루 나옵니다.</p></section>
        <section><h3>하루 놀이 시간</h3><div class="vp-chips">${[0, 10, 15, 20].map((m) => `<button class="vp-chip${t.edu.limit === m ? ' on' : ''}" data-limit="${m}">${m ? `${m}분` : '정하지 않음'}</button>`).join('')}</div>
          <p class="vp-note">시간이 지나면 하던 것을 끝낸 뒤 대기실로 돌아올 때 쉬자고 알려 줍니다. 중간에 끊지 않습니다. 오늘 논 시간: ${Math.round(playMs() / 60000)}분</p></section>
        ${reportHtml()}
        <div class="vp-foot"><button class="big-btn" data-px>닫기</button></div></div>`;
    };
    el.addEventListener('click', (e) => {
      const t = T();
      if (e.target.closest('[data-px]')) { S().sfx('tap'); el.remove(); return; }
      const a = e.target.closest('[data-age]'), g = e.target.closest('[data-goal]'), l = e.target.closest('[data-limit]');
      if (a) t.edu.age = +a.dataset.age;
      else if (g) { const id = g.dataset.goal, i = t.edu.goals.indexOf(id); if (i >= 0) t.edu.goals.splice(i, 1); else if (t.edu.goals.length < 3) t.edu.goals.push(id); else { S().sfx('nope'); return; } }
      else if (l) { t.edu.limit = +l.dataset.limit; t.play.extra = 0; }
      else return;
      S().sfx('tap'); api.persist(); draw();
    });
    draw();
    document.body.appendChild(el);
  }
  // 놀이 시간: 화면이 켜져 있고 게임 안에 있을 때만 센다. 날이 바뀌면 다시 0부터.
  function playState() { const t = T(); if (t.play.d !== today()) t.play = { d: today(), ms: 0, extra: 0 }; return t.play; }
  const playMs = () => playState().ms;
  const IDLE = ['title', 'setup', 'heroes'];
  let tickN = 0, dayWas = '';
  function tick() {
    if (document.hidden || !api || IDLE.includes(api.screen()) || $('.vl-rest')) return;
    let p; try { p = playState(); } catch (e) { return; }
    if (view === 'home' && api.screen() === 'town' && loaded && dayWas !== today()) { dayWas = today(); refreshWorld(); } // 놀다가 날이 바뀌면 밭도 자란다
    p.ms += 5000;
    if (++tickN % 12 === 0) api.persist();
    if (view === 'home' && api.screen() === 'town') BD.tick();
  }
  /** 정한 놀이 시간이 지났으면 쉬자고 알린다. 대기실로 돌아왔을 때만 부른다(하던 것을 중간에 끊지 않는다). */
  function rest() {
    let t; try { t = T(); } catch (e) { return false; }
    const p = playState();
    if (!t.edu.limit || p.ms < (t.edu.limit + (p.extra || 0)) * 60000 || $('.vl-rest')) return false;
    api.persist(); api.hush();
    const el = document.createElement('div');
    el.className = 'vl-rest';
    el.innerHTML = `<div class="vl-rest-box"><span>🌙</span><h2>오늘은 여기까지 놀아요</h2><p>눈도 쉬고, 몸도 쭉 펴 볼까요?<br>마을은 그대로 기다리고 있을게요. 내일 또 만나요!</p>
      <button class="big-btn go" data-bye>쉬러 갈게요</button><button class="big-btn ghost hold small" data-more>조금 더 하기 (부모님이 꾹 누르기)</button></div>`;
    el.querySelector('[data-bye]').addEventListener('click', () => { S().sfx('tap'); el.remove(); api.go('title'); });
    api.bindHold(el.querySelector('[data-more]'), () => { playState().extra = (playState().extra || 0) + EXTRA_MIN; api.persist(); el.remove(); });
    document.body.appendChild(el);
    S().sfx('magic');
    say(['오늘은 여기까지 놀아요.', '눈도 쉬고, 몸도 쭉 펴 볼까요? 마을은 그대로 기다리고 있을게요. 내일 또 만나요!']);
    return true;
  }

  // ── 대기실 ────────────────────────────────────────────────
  /** 대기실의 '마을로 가기' 단추에 붙는 한 줄 */
  function lobby() {
    const t = T(), left = reqLeft(), ready = t.plots.some((p) => p && ripe(p));
    return { note: ready ? '밭에 다 자란 것이 있어요!' : left ? `오늘의 부탁 ${left}가지` : `${LV().name} · ${level()}단계`, alert: left > 0 || mailNew() > 0 || ready };
  }
  function summary() {
    const f = facts(), t = T();
    return `${LV().name} ${level()}단계 · 지은 것 ${f.built.length}/${SITES.length - 1} · 부탁 ${t.reqN}번 · 별 ${coins()} · 저금 ${f.saved} · 배운 낱말 ${f.words.length}개 · 교육 목표: ${t.edu.goals.map((g) => edu(g).name).join(', ') || '정하지 않음'}`;
  }
  /** 성우가 읽을 글(바뀌지 않는 글만). tools/dump_lines.js 가 불러 간다 — 12월 녹음 때 한 번에 입힌다 */
  function lines() {
    const out = new Set();
    const add = (s) => { if (s && typeof s === 'string') out.add(s); };
    const steps = (list) => list.forEach((st) => {
      add(st.ask); add(st.why);
      if (st.t === 'word' && !st.en) add(st.word);
      (st.cards || []).forEach((c) => add(c[1]));
      if (st.t === 'shape') st.shapes.forEach((s) => add(s[1]));
    });
    Object.values(NPCS).forEach((n) => add(n.thanks));
    REQUESTS.forEach((r) => { add(r.ask); steps(r.steps); });
    QUESTS.forEach((q) => { add(q.ask); add(q.done); steps(q.steps); });
    TALES.forEach((x) => x.scenes.forEach((s) => { add(s.say); add(s.q); add(s.why); }));
    RECIPES.forEach((r) => r.steps.forEach((c) => add(c[1])));
    ANIMALS.forEach((a) => add(a.say));
    CROPS.forEach((c) => add(c.name));
    MOVES.forEach((m) => add(`${m.why}.`));
    LETTERS.forEach(add); HELLO.forEach(add); FRIEND_SAY.forEach(add);
    JOBS.concat(STORIES).forEach((d) => { add(d.intro); add(d.done); d.stages.forEach((st) => { add(st.say); if (st.step) steps([st.step]); }); });
    [MEETING.ask, MEETING.heard, MEETING.same, MEETING.diff, '별표가 뜬 곳으로 가요.', '학교에서는 글자와 숫자를 배워요. 공부하러 가 볼까요?'].forEach(add);
    Object.values(SITE_LOOK).forEach((k) => add(k.say));
    Object.values(SAY).forEach(add); steps([POWER_STEP]); UMBS.forEach((u) => { add(u.take); add(u.buy); });
    FIRMS.forEach((f) => add(f.say)); SEASONS.forEach((x) => add(x.say)); FESTIVALS.forEach((x) => add(x.say)); EXHIBITS.forEach((x) => add(x.say));
    Object.values(COLLECT).forEach((C) => { add(C.free); C.list.forEach((x) => add(x[1])); });
    WORK_WORDS.forEach((l) => l.forEach(add)); WORK_ABOUT.forEach(add); GOODS.forEach((x) => add(x.name));
    NUM.forEach(add);
    PGM.lines().forEach(add);
    HM.lines().forEach(add);
    BD.lines().forEach(add);
    FR.lines().forEach(add);
    G.lines().forEach(add);
    ST.lines().forEach(add);
    extCall('lines').forEach((l) => l.forEach(add));
    coreLines().forEach(add);
    return [...out];
  }
  /** 먼저 녹음할 마을의 핵심 말(처음 들어와 듣는 말 · 농장 · 집 · 단짝 돌보기 · 주민 인사) — tools/gen_voices.py 의 녹음 차례 */
  function coreLines() {
    return ['맞아요!', '다시 들어 봐요.', '딱 맞아요!', '모두 몇 개일까요?', '같이 세어 볼까요?', '천천히 다시 생각해 봐요.', '다시 생각해 볼까요?', '무엇을 가장 먼저 할까요? 다시 생각해 봐요.', '그건 조금 뒤에 해요. 그다음에는 무엇을 할까요?',
      ...FIRST_HI, '화면을 누르면 그곳으로 걸어가요.', '마을이 넓어졌어요! 이제 친구가 직접 걸어 다녀요.', '농장에 가면 밭을 갈고, 씨앗을 심고, 물을 줄 수 있어요.',
      '오늘은 비가 와요. 밭에는 하늘이 물을 주고 있어요.', '농장에 왔어요.', '마을에 왔어요.', '도움이 필요하면 꼭 말할게요.', '지난번에 도와줘서 고마웠어요.', '차곡차곡 저금해서 짓는 곳이에요. 저금통 은행에 가 볼까요?',
      '물뿌리개가 가득 차 있어요. 밭에 물을 주러 가요.', '물을 가득 받았어요. 밭에 물을 주러 가요.', '이 밭은 마을이 자라면 열려요. 주민의 부탁을 들어주면 마을이 자라요.', '밭을 갈았어요! 이제 씨앗을 심어요.',
      '물뿌리개가 비었어요. 물 펌프에서 물을 받아 와요.', '아직 동물이 없어요. 헛간에서 데려와요.', '먹이통이 가득해요. 동물들이 맛있게 먹고 있어요.', '먹이를 채웠어요! 동물들이 맛있게 먹어요.', '배가 고픈가 봐요. 먼저 먹이통에 먹이를 채워 줘요.',
      '오늘의 부탁을 모두 들어주었어요. 내일 또 새 부탁이 와요.', '바구니가 비었어요. 밭에서 거두면 바구니에 담겨요.', '아침 햇살이 따뜻해요.', '오늘은 날이 맑아요.', '해가 지고 있어요. 가로등이 켜져요.', '밤이에요. 별이 떴어요.',
      '여기는 창고예요. 바구니에 담아 온 것을 넣어 두고, 시장에 갈 때 다시 꺼내요.',
      '마을이 자랐어요!', '필요할 때 쓰는 것도 좋은 생각이에요.', '재료로 새것을 만들면 값이 올라요.', '이번 주 목표도 채웠어요! 정말 대단해요.', '여기는 친구의 방이에요. 농장에서 번 별로 가구를 놓아 볼까요?',
      '지혜 배지를 받았어요!', '다시 들어도 좋은 이야기예요.', '수상한 약속을 만나면 멈추고, 싫어요 하고 말하고, 어른에게 알려요.', '친구가 만든 마을이에요. 엄마 아빠에게 보여 주고 자랑해 봐요!',
      '오늘은 여기까지 놀아요.', '눈도 쉬고, 몸도 쭉 펴 볼까요? 마을은 그대로 기다리고 있을게요. 내일 또 만나요!',
      ...Object.values(SAY), ...HELLO, ...FRIEND_SAY, ...Object.values(NPCS).map((n) => n.thanks), ...CROPS.map((c) => c.name), ...HM.lines(), ...BD.lines()]
      .filter((s) => s && typeof s === 'string');
  }

  function open() { api.go('town'); }
  let visitTo = null; // 놀러 가기(places.js)에서 고른 곳: 마을에 들어서면 바로 그곳으로 걸어간다
  function visit(to, at) { visitTo = [to, at]; api.go('town'); }
  function enter() { const t = T(); if (window.EnBoot) window.EnBoot.warm(t.edu.goals, t.edu.age); if (extState !== 2) { const r = ++run; $('#townWorld').hidden = true; return extLoad(() => { if (r === run && api.screen() === 'town') enter(); }); } show('home');
    if (visitTo) { const [to, at] = visitTo; visitTo = null; if (area !== to && (WD.AREAS[to] || to === 'home')) later(80, () => travel(to, at)); } }
  function stop() { run++; window.AutoNext.cancel(); extCall('leave'); ST.leave(); PGM.leave(); HM.leave(); BD.leave(); closeOverlay(); cur = null; errand = null; W().active(false); clearTimeout(sayT); $('#vwSay').hidden = true; }
  function back() {
    S().sfx('tap'); api.hush();
    if (BD.back()) return;  // 단짝 돌보기: 하던 장면을 그만둔다
    if (PGM.back()) return; // 놀이터: 고르는 판을 닫거나 타던 것을 그만둔다
    if (HM.back()) return;  // 우리 집: 꾸미기를 마친다
    if (EXTS().some((m) => m.back && m.back())) return;
    if ($('#town .vl-over')) { run++; return closeOverlay(); }
    if ((view === 'quest' || view === 'task' || view === 'tale') && cur) return show(cur.back);
    if (view === 'book' || view === 'card') return show('room');
    if (view !== 'home') return show('home');
    if (area !== 'village') return travel('village'); // 농장에서는 마을로, 마을에서는 대기실로
    api.go('modes');
  }
  /** 다른 곳(프로젝트…)에서 배우는 단계 한 묶음을 돌린다: 주민의 말 → 단계들 → end() */
  function runSteps(o) { cur = { kind: 'gw', title: o.title, def: { id: o.id, g: o.g, steps: o.steps }, i: -1, miss: 0, back: 'home', npc: o.npc, who: o.who, ask: o.ask, end: o.end }; show('task'); }
  const extCtx = () => ({ api, T, W, sfx: (n) => S().sfx(n), FX, say, sayEn, tell, bubble, later, overlay, closeOverlay, pic, ipic, npic, art, box, vsrc, esrc, item, NPCS, body, hud, refresh: refreshWorld, travel, today, dayNo, dayStr, hash, weekKey, addCoins, pay, payFail, stars: coins, level, batchim, eul, gstat, wk, mon, todayPrice, sky0: sky, rain: rainToday, season: () => season().id, runSteps, hasBuilt, checkLevel, friendOf, FRIEND, NUM, learned, edu, EDU,
    quiz: PGM.quiz, startErrand, errand: () => errand, show, goIn, area: () => area, deco: () => (curArea && curArea.deco) || [], view: () => view, chips, ART });
  function init(a) {
    api = a;
    setInterval(tick, 5000);
    ST.init({ api, T, W, sfx: (n) => S().sfx(n), FX, say, tell, later, overlay, closeOverlay, pic, ipic, npic, art, vsrc, esrc, item, NPCS, body, hud, refresh: refreshWorld, travel, today, dayNo, hash, addCoins, pay, payFail, stars: coins, level, batchim, gstat, todayPrice, sky0: sky, runSteps,
      mail: (f, c) => { const t = T(); t.mail.push({ f, d: dayStr(dayNo(today()) + 1), c: c || 0, r: 0 }); if (t.mail.length > 30) t.mail = t.mail.slice(-30); } });
    G.init({ api, T, W, sfx: (n) => S().sfx(n), FX, say, tell, later, overlay, closeOverlay, pic, ipic, npic, art, item, NPCS, body, hud, refresh: refreshWorld, today, dayNo, hash, weekKey, addCoins, pay, payFail, stars: coins, checkLevel, batchim, runSteps });
    PGM.init({ api, T, W, sfx: (n) => S().sfx(n), FX, say, tell, later, overlay, closeOverlay, pic, art, sign, travel, refresh: refreshWorld, today, dayNo, hash, rain: rainToday, addCoins, gstat, wk, weekState, friendOf, FRIEND, hasBuilt, checkLevel, NUM });
    FR.init({ api, T, W, sfx: (n) => S().sfx(n), FX, say, tell, bubble, later, overlay, closeOverlay, pic, spic, art, vsrc, esrc, travel, refresh: refreshWorld, today, dayNo, hash, rain: rainToday, season: () => season().id, addStars: addCoins, hud, gstat, wk, mon, NUM, batchim, quiz: PGM.quiz,
      built: () => SITES.filter((s) => s.id !== 'house' && hasBuilt(s.id)) });
    HM.init({ api, T, W, sfx: (n) => S().sfx(n), FX, say, tell, later, overlay, closeOverlay, pic, ipic, npic, art, vsrc, esrc, item, ITEMS, NPCS, FOLK: WD.FOLK, COLLECT, ALL_FURN, travel, refresh: refreshWorld, today, dayNo, hash, rain: rainToday, sky0: sky, level, stars: coins, pay, payFail, hud,
      gstat, wk, mon, learned, friendOf, FRIEND, NUM, batchim, quiz: PGM.quiz, pick, paint, reqDone: () => reqState().done.length });
    BD.init({ api, T, W, sfx: (n) => S().sfx(n), FX, say, tell, later, overlay, closeOverlay, pic, art, vsrc, esrc, travel, refresh: refreshWorld, today, dayNo, hash, sky0: sky, level, hud, batchim, pay, payFail, stars: coins,
      NPCS, LOTS: WD.LOTS, GATES: WD.GATES, PG: WD.PG, area: () => area });
    W().init($('#vwCanvas'), {
      art: (id) => (window.EP1_ART || {})[id], suit: () => api.save().suit || 'hero', heroName: () => (api.save().hero && api.save().hero.name) || '',
      pal: () => BD.pal(), hello: (e) => BD.hello(e), palTap: () => view === 'home' && BD.menu(), sky: () => (area === 'home' || (curArea && curArea.indoor) ? HM.sky() : sky()), sfx: (n) => S().sfx(n),
      guide: todo,
      speedK: () => ST.speedK(area),
      umbrella: () => (umbOn() && !(curArea && curArea.indoor) && area !== 'home' ? umbKind() : null),
      carry: () => (ST.isRiding(area) && !(errand && errand.hold) ? { src: vsrc('st_bicycle'), h: 104, dx: 36, dy: 2 } : errand && errand.hold ? { src: ART()[errand.hold] ? vsrc(errand.hold) : '' } : carryCount() ? { src: vsrc('tool_basket') } : null),
      typing: () => view !== 'home' || !!$('#town .vl-over'),
      act: (e) => { if (e.act) e.act(e); },
      near: (e) => { const b = $('#vwAct'); b.hidden = !e || !e.label; if (e && e.label) b.textContent = e.label; },
      exit: (ex) => { if (area === 'playground' && PGM.leaving()) return; travel(ex.to, ex.at); },
    });
    // 대기실에 머무는 동안, 마을에 들어서면 처음 보일 그림을 미리 받아 둔다(느린 통신에서도 바로 보이게). 데이터 절약 모드에서는 받지 않는다
    const warmUp = () => setTimeout(() => (window.requestIdleCallback || ((f) => setTimeout(f, 1)))(() => {
      try {
        if (curArea || !api.save().hero || (navigator.connection && navigator.connection.saveData)) return;
        area = 'village';
        curArea = WD.AREAS.village({ bridge: hasBuilt('bridge'), ranch: level() >= 2, lv: level(), season: season().id });
        const [sx, sy] = START.village, ents = buildEnts();
        curArea = null; // 들어갈 때 제대로 연다
        W().warm([...new Set(ents.filter((e) => e.src && Math.abs(e.x - sx) < 1300 && e.y > sy - 900 && e.y < sy + 1100).map((e) => e.src))]);
      } catch (e) { curArea = null; }
    }), 1500);
    if (document.readyState === 'complete') warmUp(); else window.addEventListener('load', warmUp, { once: true }); // 첫 화면(글꼴·대기실)을 다 받은 뒤에
    $('#vwAct').addEventListener('click', () => W().act());
    $('#vwMap').addEventListener('click', mapSheet);
    $('#vwGo').addEventListener('click', () => { S().sfx('tap'); travel(area !== 'village' ? 'village' : 'farm'); });
    $('#vwChips').addEventListener('click', (e) => { const c = e.target.closest('[data-wc]'); if (c) chipTap(c.dataset.wc); });
    $('#vwCanvas').addEventListener('pointerdown', foldOnWalk, { passive: true });
    $('#townBack').addEventListener('click', back);
    $('#townBody').addEventListener('click', (e) => {
      const t = e.target;
      const g = t.closest('[data-vgo]');
      if (g) { S().sfx('tap'); return show(g.dataset.vgo); }
      const jb = t.closest('[data-job]');
      if (jb) { const j = JOBS.find((x) => x.id === jb.dataset.job), lock = jobLock(j); if (j.moved && extCall('jobMoved', j)[0]) return; if (lock) { S().sfx('pop'); return say(`${j.name} 체험은 ${lock}.`); } return startErrand(j, 'job'); }
      const fm = t.closest('[data-firm]');
      if (fm) return firmDo(fm.dataset.firm, fm.dataset.id, fm);
      const dl = t.closest('[data-deal]');
      if (dl) return dealDo(dl);
      const rm = t.closest('[data-room]');
      if (rm) { const r = ROOMS.find((x) => x.id === rm.dataset.room); S().sfx(level() < r.lv ? 'pop' : 'tap'); if (level() < r.lv) return say(`${r.name}${batchim(r.name) ? '은' : '는'} 마을이 ${r.lv}단계가 되면 열려요.`); return drawRoom(r.id); }
      if (t.closest('[data-paint]')) return paint();
      if (t.closest('[data-petgo]')) { S().sfx('good'); return api.go('pet'); }
      const sy = t.closest('[data-say]');
      if (sy) { S().sfx('tap'); return say(sy.dataset.say); }
      const kp = t.closest('[data-keep]');
      if (kp) return keep(kp.dataset.dir, kp.dataset.keep);
      const ka = t.closest('[data-keepall]');
      if (ka) return keep(ka.dataset.keepall);
      const ad = t.closest('[data-adopt]');
      if (ad) return adopt(ad.dataset.adopt, ad);
      const mk = t.closest('[data-make]');
      if (mk) return make(mk.dataset.make, mk);
      if (t.closest('[data-cart]')) { const n = ST.cartLoad(); S().sfx('good'); drawMarket(); hud(); return say(`손수레로 창고 물건 ${n}개를 실어 왔어요.`); }
      const s = t.closest('[data-sell]');
      if (s) return sell(s.dataset.sell, s.dataset.to, s);
      const gl = t.closest('[data-goal]');
      if (gl) { if (hasBuilt(gl.dataset.goal)) return S().sfx('pop'); S().sfx('tap'); T().bank.goal = gl.dataset.goal; api.persist(); const x = GOALS.find((y) => y.id === gl.dataset.goal); drawBank(); return say(`${eul(x.name)} 지으려면 별 ${x.cost}개를 모아요.`); }
      const dd = t.closest('[data-days]');
      if (dd) { depDays = +dd.dataset.days; S().sfx('tap'); dd.parentNode.querySelectorAll('[data-days]').forEach((x) => x.classList.toggle('on', x === dd)); return say(`${depDays}일 맡기면 ${Math.round(TERMS.find((x) => x.d === depDays).r * 100)}% 이자예요. 별 100개면 ${Math.ceil(100 * TERMS.find((x) => x.d === depDays).r)}개가 붙어요.`); }
      const cl = t.closest('[data-collect]');
      if (cl) return collect(+cl.dataset.collect);
      const am = t.closest('[data-n]');
      if (am) { const io = am.closest('[data-io]').dataset.io; return io === 'dep' ? deposit(+am.dataset.n, depDays) : bankMove(io, +am.dataset.n); }
      const bd = t.closest('[data-build]');
      if (bd) return build(bd.dataset.build);
      const q = t.closest('[data-quest]');
      if (q) { S().sfx('good'); return show('quest', q.dataset.quest); }
      if (view === 'mail' && BD.mailTap(e)) { drawMail(); return hud(); }
      const ml = t.closest('[data-mail]');
      if (ml) return openMail(+ml.dataset.mail, ml);
      const sl = t.closest('[data-slot]');
      if (sl) return slotSheet(sl.dataset.slot);
      const tl = t.closest('[data-tale]');
      if (tl) { S().sfx('good'); return show('tale', tl.dataset.tale); }
      if (t.closest('[data-next]')) { S().sfx('good'); run++; api.hush(); window.AutoNext.cancel('line'); cur.i = 0; drawStep(); }
    });
  }

  window.Village = { care: (k) => BD.ask(k), weather: () => ({ part: sky().part, rain: rainToday(), season: season().id }), init, open, visit, enter, stop, lobby, gate: (k) => gate(k), summary, parent, report: () => new Promise((res) => { const go = () => res(reportHtml()); if (extState !== 2) extLoad(go); else go(); }), rest, lines, coreLines, todaysRequests, todayPrice, points, get view() { return view; }, get level() { return level(); }, get area() { return area; }, _t: T, _refresh: refreshWorld, _cur: () => cur, _er: () => errand, _show: show, _travel: (to, at) => travel(to, at), _ext: extLoad, _start: (d, k) => startErrand(d, k), _erNext: () => erNext(), _erAct: () => erAct() };
})();
