/* 히어로 마을 — 배우고, 기르고, 만들고, 팔고, 모아서 마을을 키운다.
   내용(작물·동물·부탁·마을 일·이야기·가구·교육 목표)은 village_data.js 에 있고, 여기는 그것을 돌리는 틀이다.
   화면은 #town 하나다. 마을(home)은 걸어 다니는 넓은 땅이고(world.js 가 그리고, 지도는 world_data.js),
   건물에 들어가거나 주민에게 말을 걸면 #townBody 에 그 안(view)을 그린다. ← 는 한 단계 위로, 마을에서는 대기실로 돌아간다.
   보는 곳(view): home 걸어 다니는 마을·농장 · ranch 헛간(동물 데려오기) · craft 빵집(공방) · market 시장 · bank 저금통 · store 창고
                 · jobs 마을 일 · quest/task 하는 중 · mail 우편함 · room 우리 집 · book 도감 · tales/tale 지혜 이야기 · card 자랑 카드
   농사는 차례대로 한다: 밭 갈기 → 씨앗 심기(낱말) → 물 주기 → 밤마다 자람(젖은 날만) → 거두기(세기) → 바구니 → 창고 → 시장.

   지키는 약속(바꾸지 말 것):
   · 코인(save.coins)과 별(save.stars)은 따로다. 서로 바꾸는 길도, 코인을 사는 길도 없다. 별로는 씨앗·동물·시설·정답을 살 수 없다(별은 꾸미기에만).
   · 오래 안 와도 잃는 것이 없다. 작물은 시들지 않고(물이 마르면 자라기를 멈추고 기다릴 뿐) 동물은 아프지 않으며, 저금은 벌점 없이 넣고 뺀다. 연속 출석 보상도 없다.
   · 뽑기·순위·광고·바깥 링크·돈(원) 표시가 없다. 틀려도 벌이 없고 까닭을 알려 주고 다시 한다.
   · 배우는 단계는 건너뛸 수 없다. 보호자가 고른 교육 목표 쪽 부탁이 더 자주 나온다.
   하는 말은 기기의 말하기(TTS)로 읽는다. 녹음할 글은 lines() 가 모아 준다(tools/dump_lines.js). */
(function () {
  'use strict';
  const D = window.VillageData;
  const { EDU, AGES, NPCS, CROPS, ANIMALS, PRODUCTS, RECIPES, GOALS, SITES, LEVELS, SLOTS, FURN, REQUESTS, QUESTS, TALES } = D;
  const $ = (s) => document.querySelector(s);
  let api = null; // game.js 가 넘겨주는 것: save() persist() hush() speak() S FX confetti go today() name() screen() bindHold()
  const S = () => api.S, FX = () => api.FX;

  // ── 정해 둔 것 ────────────────────────────────────────────
  const START_COINS = 30;   // 처음 받는 코인
  const QUEST_STARS = 30;   // 마을 일을 처음 끝냈을 때만 주는 별
  const WEEK_STARS = 50;    // 주간 목표를 채웠을 때 한 주에 한 번 주는 별
  const WEEK_NEED = 5;      // 주간 목표: 부탁 다섯 가지
  const DAY_REQ = 3;        // 하루 부탁 수
  const REST_DAYS = 3;      // 동물이 모아 두는 날 수(그 뒤에는 쉬면서 기다린다 — 아프거나 떠나지 않는다)
  const EXTRA_MIN = 10;     // 보호자가 '조금 더' 를 누르면 늘어나는 시간(분)
  const WET_DAYS = 3;       // 물을 한 번 주면 흙이 젖어 있는 날 수(그동안 밤마다 자란다. 마르면 멈추고 기다린다)
  const CAN_MAX = 4;        // 물뿌리개에 담기는 물(밭 네 칸 치). 펌프나 우물에서 다시 받는다
  const FAIR = ['egg', 'carrot', 'wheat', 'potato', 'tomato', 'berry', 'apple']; // 요일 장날(일~토): 그날은 그 물건을 더 쳐 준다
  const FAIR_K = 1.3;
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const ITEMS = [...CROPS, ...PRODUCTS, ...RECIPES];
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
  // 그림: tools/village_art.py 가 그린 것이 있으면 그것을, 없으면 이모지를 쓴다
  const ART = () => window.VILLAGE_ART || {};
  const pic = (id, emo, cls) => (id && ART()[id] ? `<img class="vl-art${cls ? ` ${cls}` : ''}" src="assets/village/${id}.webp" alt="" loading="lazy" draggable="false">` : `<span class="vl-emo${cls ? ` ${cls}` : ''}">${emo}</span>`);
  const ipic = (c, cls) => pic(c.art, c.icon, cls);
  const spic = (s, cls) => pic(`site_${s.id}`, s.icon, cls);
  const npic = (id, cls) => pic(NPCS[id].art, NPCS[id].icon, cls);

  // ── 저장 ──────────────────────────────────────────────────
  // save.coins: 코인. save.town = { plots:[{c,d,g,a,w}|null…](c 작물 · d 심은 날 · g 자란 밤 수 · a 거기까지 센 날 · w 마지막으로 물 준 날),
  //   till:{칸:1}(갈아 놓은 빈 밭), can(물뿌리개 물), carry:{물건:개수}(들고 다니는 바구니), bag:{물건:개수}(창고), fed(먹이 준 날),
  //   bank:{goal,saved}, built:[지은 것], quests:{일:횟수},
  //   edu:{age,goals[],limit}, req:{d,done[]}, reqN, week:{k,n,paid}, mail:[{f,d,c,r}], helped:{주민:횟수}, animals:{동물:{d}},
  //   room:{자리:가구}, own:{가구:1}, tales:{이야기:1}, lv, play:{d,ms,extra},
  //   stat:{harvest{}, made{}, sold, earned, words{}, goal:{목표:{req,ok,hint}}, eco:{saved,spent,shared}, week:{k,req,ok,hint,words}}, seen }
  function T() {
    const sv = api.save();
    if (typeof sv.coins !== 'number' || !(sv.coins >= 0)) sv.coins = START_COINS;
    if (!sv.town || typeof sv.town !== 'object') sv.town = {};
    const t = sv.town;
    if (!Array.isArray(t.plots)) t.plots = [];
    ['bag', 'carry', 'till', 'bank', 'quests', 'stat', 'edu', 'req', 'week', 'helped', 'animals', 'room', 'own', 'tales', 'play'].forEach((k) => { if (!t[k] || typeof t[k] !== 'object' || Array.isArray(t[k])) t[k] = {}; });
    if (!Array.isArray(t.built)) t.built = [];
    if (!Array.isArray(t.mail)) t.mail = [];
    ['harvest', 'made', 'words', 'goal', 'eco', 'week'].forEach((k) => { if (!t.stat[k] || typeof t.stat[k] !== 'object') t.stat[k] = {}; });
    if (!(t.bank.saved >= 0)) t.bank.saved = 0;
    if (!(t.edu.age >= 0 && t.edu.age < AGES.length)) t.edu.age = 2;
    if (!Array.isArray(t.edu.goals)) t.edu.goals = [];
    t.edu.goals = t.edu.goals.filter((g) => edu(g)).slice(0, 3);
    if (![0, 10, 15, 20].includes(t.edu.limit)) t.edu.limit = 0;
    if (!Array.isArray(t.req.done)) t.req.done = [];
    if (!(t.reqN >= 0)) t.reqN = 0;
    if (!(t.lv >= 1)) t.lv = 1;
    const need = plotCount(t.lv);
    while (t.plots.length < need) t.plots.push(null);
    if (!(t.can >= 0 && t.can <= CAN_MAX)) t.can = CAN_MAX;
    t.plots.forEach((p) => { if (p) tickPlot(p); }); // 예전에 심어 둔 밭도 자란 만큼 그대로 옮겨 온다
    return t;
  }
  const coins = () => { T(); return api.save().coins; };
  const addCoins = (n) => { T(); api.save().coins = Math.max(0, Math.round(api.save().coins + n)); };
  /** 코인을 쓴다(씨앗·동물·가구). 무엇에 얼마나 썼는지는 보호자 기록에 남는다 */
  const spend = (n) => { addCoins(-n); const e = T().stat.eco; e.spent = (e.spent || 0) + n; };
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
  const learned = (w) => { const t = T(); if (!t.stat.words[w]) { t.stat.words[w] = 1; wk().words = (wk().words || 0) + 1; } };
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
  const points = () => { const t = T(); return t.built.length * 3 + t.reqN + Object.keys(t.tales).length; };
  const levelOf = (pts) => LEVELS.filter((l) => pts >= l.pts).pop();
  const level = () => T().lv;
  const LV = () => LEVELS[level() - 1];
  /** 점수가 찼으면 등급을 올리고 알린다. 새것이 열리는 것은 그리는 쪽이 등급을 보고 정한다 */
  function checkLevel() {
    const t = T(), now = levelOf(points()).lv;
    if (now <= t.lv) return false;
    t.lv = now;
    while (t.plots.length < plotCount(now)) t.plots.push(null);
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
    const pool = REQUESTS.filter((r) => r.age <= t.edu.age);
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
    return picks;
  }
  const reqState = () => { const t = T(); if (t.req.d !== today()) t.req = { d: today(), done: [] }; return t.req; };
  const reqLeft = () => { const st = reqState(); return todaysRequests().filter((r) => !st.done.includes(r.id)).length; };
  const reqCoins = (r) => 8 + r.steps.length * 4;
  function weekState() { const t = T(); if (t.week.k !== weekKey()) t.week = { k: weekKey(), n: 0, paid: 0 }; return t.week; }
  const weekText = () => { const g = T().edu.goals; return g.length ? `${g.map((x) => edu(x).name).join(' · ')} 부탁 ${WEEK_NEED}가지 들어주기` : `주민의 부탁 ${WEEK_NEED}가지 들어주기`; };
  const mailNew = () => T().mail.filter((m) => !m.r && dayNo(m.d) <= dayNo(today())).length;

  // ── 화면 ──────────────────────────────────────────────────
  let view = 'home', run = 0, cur = null; // cur: 지금 하는 마을 일·부탁·이야기
  const later = (ms, fn) => { const r = run; setTimeout(() => { if (r === run) fn(); }, ms); };
  const body = () => $('#townBody');
  function hud() {
    const pl = PLACES.find((p) => p.id === view);
    const title = (view === 'quest' || view === 'task' || view === 'tale') && cur ? cur.title : view === 'mail' ? '📬 우편함' : view === 'home' ? (area === 'farm' ? '🌱 농장' : `🏡 ${LV().name} · ${level()}단계`) : pl ? `${pl.icon} ${pl.name}` : '';
    $('#townTitle').textContent = title;
    $('#townCoins').textContent = coins();
    $('#townStars').textContent = api.stars();
  }
  const VIEWS = () => ({ home: drawHome, store: drawStore, ranch: drawRanch, craft: drawCraft, market: drawMarket, bank: drawBank, jobs: drawJobs, quest: drawQuest, task: drawTask, mail: drawMail, room: drawRoom, book: drawBook, tales: drawTales, tale: drawTale, card: drawCard });
  function show(v, arg) {
    const pl = PLACES.find((p) => p.id === v);
    if (pl && pl.lv && level() < pl.lv) { S().sfx('pop'); return say(`${pl.name}${batchim(pl.name) ? '은' : '는'} 마을이 ${pl.lv}단계가 되면 열려요. 주민의 부탁을 들어주면 마을이 자라요.`); }
    if (v === 'farm') { if (view !== 'home') show('home'); if (area !== 'farm') travel('farm'); return; }
    run++; api.hush();
    view = v;
    const b = body(), walk = v === 'home';
    b.className = `town-body v-${v}`;
    b.scrollTop = 0;
    b.hidden = walk; if (walk) b.innerHTML = '';
    $('#town').classList.toggle('walk', walk);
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
  let area = 'village', curArea = null, loaded = ''; // 지금 있는 곳 · 그 땅 · 그려 둔 모습(다리·목장 문이 바뀌면 다시 그린다)
  const START = { village: [900, 812], farm: [2740, 850] };
  const sig = () => `${area}|${hasBuilt('bridge') ? 1 : 0}|${level() >= 2 ? 1 : 0}`;
  const rainToday = () => rainy(dayNo(today()));
  /** 하루의 빛과 날씨: 기기의 시계로 아침·낮·저녁·밤, 날짜로 비 */
  function sky() {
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
  function art(id, x, y, h, o) { const a = ART()[id] || [1, 1]; return Object.assign({ x, y, h, w: Math.round((h * a[0]) / a[1]), src: vsrc(id) }, o); }
  const box = (e, kw, kd) => { e.col = { box: [Math.round(e.w * (kw || 0.74)), Math.round(e.h * (kd || 0.24))] }; return e; };
  const goIn = (v, arg) => { S().sfx('good'); show(v, arg); };

  function villageEnts() {
    const t = T(), L = WD.LOTS, lv = level(), out = [], st = reqState(), reqBy = {};
    todaysRequests().forEach((r) => { if (!st.done.includes(r.id) && !reqBy[r.npc]) reqBy[r.npc] = r; });
    // 우리 집: 처음에는 작은 초가집, 마을이 자라면 집도 커진다
    const big = lv >= 5 ? ['bld_house3', 350] : lv >= 3 ? ['bld_house2', 310] : null;
    const house = big ? box(art(big[0], L.house[0], L.house[1], big[1])) : { x: L.house[0], y: L.house[1], h: 250, w: 260, src: esrc('prop_house_a'), col: { box: [196, 62] } };
    out.push(Object.assign(house, { id: 'house', name: '우리 집', label: '🚪 집에 들어가기', act: () => goIn('room'), glow: 210, glowY: 0.42 }));
    out.push(art('prop_mailbox', L.house[0] + 176, L.house[1] + 30, 100, { id: 'mail', col: { r: 16 }, label: '📬 우편함 열기', badge: mailNew() ? '💌' : null, act: () => goIn('mail') }));
    out.push(box(art('bld_bank', L.bank[0], L.bank[1], 330, { id: 'bank', name: '저금통 은행', label: '🐷 저금하러 들어가기', act: () => goIn('bank'), glow: 200, glowY: 0.4 })));
    out.push(box(art('bld_market', L.market[0], L.market[1], 290, { id: 'market', name: '시장', label: '🧺 시장에서 팔기', badge: carryCount() ? '🪙' : null, act: () => goIn('market') }), 0.8, 0.2));
    if (lv >= 3) out.push(box(art('bld_bakery', L.bakery[0], L.bakery[1], 330, { id: 'bakery', name: '빵집', label: '🍞 빵집에 들어가기', act: () => goIn('craft'), fxk: 'smoke', fxx: 48, glow: 200, glowY: 0.4 })));
    else out.push(art('bld_site', L.bakery[0], L.bakery[1], 150, { id: 'bakery', name: '빵집 자리 · 3단계에 열려요', col: { box: [200, 50] }, label: '🔒 빵집 자리', act: () => show('craft') }));
    out.push(art('prop_board', L.board[0], L.board[1], 150, { id: 'board', name: '마을 일', col: { box: [100, 26] }, label: '🔨 마을 일 보기', badge: QUESTS.some((q) => !t.quests[q.id]) ? '🔨' : null, act: () => goIn('jobs') }));
    out.push(art('prop_wisetree', L.wisetree[0], L.wisetree[1], 390, { id: 'wisetree', name: '지혜 나무', col: { r: 52 }, label: '🦉 지혜 이야기 듣기', badge: TALES.some((x) => !t.tales[x.id]) ? '📖' : null, act: () => goIn('tales') }));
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
    folk(out, reqBy);
    return out.concat(curArea.deco);
  }
  /** 그곳에 사는 주민들: 오늘 부탁이 있으면 머리 위에 느낌표가 뜬다 */
  function folk(out, reqBy) {
    Object.keys(WD.FOLK).forEach((k) => {
      const f = WD.FOLK[k], n = NPCS[k], r = reqBy[k];
      if (f.area !== area) return;
      out.push(art(n.art, f.at[0], f.at[1], k === 'tori' ? 124 : k === 'owl' ? 140 : 152, { id: `npc_${k}`, name: n.name, wander: f.wander, speed: 38, hi: f.hi, badge: r ? '!' : null, label: r ? '💬 부탁 들어주기' : '💬 인사하기', act: () => talk(k, r) }));
    });
  }
  function farmEnts() {
    const t = T(), F = WD.FARM, lv = level(), out = [], st = reqState(), reqBy = {};
    todaysRequests().forEach((r) => { if (!st.done.includes(r.id) && !reqBy[r.npc]) reqBy[r.npc] = r; });
    WD.PLOTS.forEach((P, i) => {
      const open = i < t.plots.length, p = open ? t.plots[i] : null;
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
  const buildEnts = () => (area === 'farm' ? farmEnts() : villageEnts());
  function loadArea(id, x, y) {
    area = id;
    curArea = WD.AREAS[id]({ bridge: hasBuilt('bridge'), ranch: level() >= 2 });
    loaded = sig();
    W().load(curArea, buildEnts(), x == null ? START[id][0] : x, y == null ? START[id][1] : y);
  }
  /** 바뀐 것(밭이 자랐다 · 건물이 섰다 · 부탁을 들어주었다)을 땅 위에 다시 세운다 */
  function refreshWorld() {
    if (view !== 'home' || !curArea) return;
    if (loaded !== sig()) { const p = W().pos(); loadArea(area, p.x, p.y); } else W().setEnts(buildEnts());
    chips(); hud();
  }
  /** 다른 곳으로 걸어 나간다(화면이 밝아졌다가 그곳에 선다) */
  function travel(to, at, then) {
    if (W().busy) return;
    S().sfx('magic'); api.hush();
    W().fadeOut(() => { loadArea(to, at && at[0], at && at[1]); chips(); hud(); if (then) later(500, then); else later(350, () => say(to === 'farm' ? '농장에 왔어요.' : '마을에 왔어요.')); });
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
    t.stat.greet = (t.stat.greet || 0) + 1; api.persist();
    S().sfx('pop'); if (e) W().burst(e.x, e.y - e.h, 8, ['#ffd0e4', '#fff', '#ffe08a']);
    tell([HELLO[sky().part], t.helped[k] ? '지난번에 도와줘서 고마웠어요.' : '도움이 필요하면 꼭 말할게요.'], n.name);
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
    if (t.can >= CAN_MAX) { S().sfx('pop'); return tell('물뿌리개가 가득 차 있어요. 밭에 물을 주러 가요.'); }
    S().sfx('magic');
    W().tool(Object.assign(CAN(), { dur: 1.2, swings: 1, amp: 0.25, done: () => { t.can = CAN_MAX; api.persist(); refreshWorld(); S().sfx('good'); tell('물을 가득 받았어요. 밭에 물을 주러 가요.'); } }));
    const h = W().hero(); W().burst(h.x, h.y - 60, 8, ['#bfe8ff', '#8fd0f0']);
  }
  /** 밭 한 칸 앞에서 하는 일: 갈기 → 심기 → 물 주기 → (자라기를 기다림) → 거두기 */
  function plotAct(i) {
    const t = T(), P = WD.PLOTS[i];
    if (i >= t.plots.length) { S().sfx('pop'); return tell('이 밭은 마을이 자라면 열려요. 주민의 부탁을 들어주면 마을이 자라요.'); }
    const p = t.plots[i];
    if (!p && !t.till[i]) {
      S().sfx('pop');
      return W().tool({ src: vsrc('tool_hoe'), emoji: '⛏️', h: 96, dur: 1.5, swings: 3, dig: 1, done: () => { t.till[i] = 1; t.stat.till = (t.stat.till || 0) + 1; api.persist(); refreshWorld(); S().sfx('good'); W().burst(P.x, P.y - P.d / 2, 10, ['#b98a58', '#946a3e', '#d9b98a']); tell('밭을 갈았어요! 이제 씨앗을 심어요.'); } });
    }
    if (!p) return seedSheet(i);
    const c = crop(p.c);
    if (ripe(p)) return harvest(i);
    const left = c.days - p.g, when = left === 1 ? '한 밤만 자면' : `${NUM[left]} 밤 자면`;
    if (wetNow(p)) { S().sfx('pop'); return tell(rainToday() ? `비가 와서 흙이 촉촉해요. ${when} ${iga(c.name)} 다 자라요.` : `흙이 촉촉해요. ${when} ${iga(c.name)} 다 자라요.`); }
    if (t.can <= 0) { S().sfx('nope'); return tell('물뿌리개가 비었어요. 물 펌프에서 물을 받아 와요.'); }
    S().sfx('magic');
    W().tool(Object.assign(CAN(), { dur: 1.4, swings: 2, amp: 0.3, drops: 1, done: () => {
      p.w = today(); t.can--; t.stat.water = (t.stat.water || 0) + 1; api.persist(); refreshWorld(); S().sfx('good');
      W().burst(P.x, P.y - P.d / 2, 12, ['#bfe8ff', '#8fd0f0', '#fff']);
      tell(`${c.name}에 물을 주었어요. ${when} 다 자라요.`);
    } }));
  }
  function feed() {
    const t = T(), e = W().ent('trough');
    if (!ANIMALS.some((a) => t.animals[a.id])) { S().sfx('pop'); return tell('아직 동물이 없어요. 헛간에서 데려와요.'); }
    if (t.fed === today()) { S().sfx('pop'); return tell('먹이통이 가득해요. 동물들이 맛있게 먹고 있어요.'); }
    S().sfx('pop');
    W().tool({ emoji: '🌾', h: 60, dur: 1.2, swings: 2, amp: 0.4, done: () => { t.fed = today(); t.stat.feed = (t.stat.feed || 0) + 1; api.persist(); refreshWorld(); S().sfx('good'); if (e) W().burst(e.x, e.y - 40, 12, ['#f0d27a', '#e8b84a', '#fff']); tell('먹이를 채웠어요! 동물들이 맛있게 먹어요.'); } });
  }
  function animalAct(id) {
    const t = T(), a = ANIMALS.find((x) => x.id === id), n = aniReady(a), p = item(a.gives), e = W().ent(`ani_${id}`);
    if (!n) { S().sfx('pop'); if (e) W().burst(e.x, e.y - e.h, 8, ['#ff8fb8', '#ffd0e4', '#fff']); return tell(`${iga(a.name)} 기분이 좋대요. 내일 또 ${eul(p.name)} 줄 거예요.`); }
    if (t.fed !== today()) { S().sfx('pop'); return tell('배가 고픈가 봐요. 먼저 먹이통에 먹이를 채워 줘요.'); }
    S().sfx('good');
    countIn(p, n, `${eul(p.name)} 모아요`, [a.say, '모두 몇 개일까요?'], () => {
      t.animals[id].d = today();
      later(0, () => { refreshWorld(); W().cheer(1); tell(`${p.name} ${NUM[n] || n} 개를 바구니에 담았어요!`); });
    });
  }
  /** 화면 위쪽의 작은 알림: 오늘의 부탁 · 바구니 · 물뿌리개 · 날씨 */
  function chips() {
    if (view !== 'home') return;
    const t = T(), left = reqLeft(), cc = carryCount(), sk = sky();
    $('#vwChips').innerHTML = `<button class="vw-chip${left ? ' hot' : ''}" data-wc="req">${left ? `📋 오늘의 부탁 <b>${left}</b>` : '✅ 오늘의 부탁 끝!'}</button><button class="vw-chip" data-wc="bag">🧺 <b>${cc}</b></button>${area === 'farm' ? `<button class="vw-chip" data-wc="can">💧 <b>${t.can}/${CAN_MAX}</b></button>` : ''}<button class="vw-chip" data-wc="sky">${sk.icon}</button>`;
    $('#vwGo').innerHTML = area === 'farm' ? '<i>🏡</i><b>마을 가기</b>' : '<i>🌱</i><b>농장 가기</b>';
  }
  function chipTap(k) {
    const t = T();
    S().sfx('tap');
    if (k === 'req') {
      const st = reqState(), r = todaysRequests().find((x) => !st.done.includes(x.id));
      if (!r) return tell('오늘의 부탁을 모두 들어주었어요. 내일 또 새 부탁이 와요.');
      const f = WD.FOLK[r.npc], go = () => { W().walkTo(`npc_${r.npc}`, true); tell(`${NPCS[r.npc].name}에게 가 볼까요? 느낌표를 따라가요.`); };
      return f.area === area ? go() : travel(f.area, null, go);
    }
    if (k === 'bag') { const has = ITEMS.filter((c) => t.carry[c.id]); return tell(has.length ? `바구니에 ${has.map((c) => `${c.name} ${t.carry[c.id]}개`).join(', ')}가 있어요.` : '바구니가 비었어요. 밭에서 거두면 바구니에 담겨요.'); }
    if (k === 'can') return tell(t.can ? `물뿌리개에 물이 ${NUM[t.can]} 번 줄 만큼 있어요.` : '물뿌리개가 비었어요. 물 펌프에서 물을 받아 와요.');
    const sk = sky();
    tell(sk.rain ? '오늘은 비가 와요. 밭에는 하늘이 물을 주고 있어요.' : ['아침 햇살이 따뜻해요.', '오늘은 날이 맑아요.', '해가 지고 있어요. 가로등이 켜져요.', '밤이에요. 별이 떴어요.'][sk.part]);
  }
  /** 지도: 가고 싶은 곳을 누르면 알아서 걸어간다 */
  function mapSheet() {
    S().sfx('tap');
    const spots = area === 'farm'
      ? [['plot0', '🌱', '밭'], ['pump', '💧', '물 펌프'], ['store', '📦', '창고'], ['barn', '🐔', '목장 헛간'], ['npc_farmer', '👩‍🌾', '농부 아주머니'], ['>village', '🏡', '마을 가기']]
      : [['house', '🏠', '우리 집'], ['site_fountain', '⛲', '분수대'], ['site_well', '🪣', '우물'], ['bank', '🐷', '저금통 은행'], ['market', '🧺', '시장'], ['bakery', '🍞', '빵집'], ['board', '🔨', '마을 일'], ['wisetree', '🦉', '지혜 나무'], ['>farm', '🌱', '농장 가기']];
    overlay(`<h2>🗺️ 어디로 갈까요?</h2><div class="vl-spots">${spots.map(([id, ic, nm]) => `<button class="vl-spot" data-spot="${id}"><i>${ic}</i><b>${nm}</b></button>`).join('')}</div><p class="vl-sub">누르면 그곳으로 걸어가요.</p>`, (e) => {
      const b = e.target.closest('[data-spot]');
      if (!b) return;
      const id = b.dataset.spot;
      closeOverlay(); S().sfx('good');
      if (id[0] === '>') return travel(id.slice(1));
      W().walkTo(id, true);
    });
  }
  // 걸어 다니는 마을(농장)을 연다
  function drawHome() {
    const t = T();
    if (!curArea) loadArea(area); else refreshWorld();
    W().active(true);
    chips();
    if (!t.seen) { t.seen = 1; t.seenW = 1; api.persist(); later(600, () => tell(['어서 와요, 친구! 여기는 친구가 살아갈 마을이에요.', '화면을 누르면 그곳으로 걸어가요.', `선물로 코인 ${START_COINS}개를 줄게요. 느낌표가 뜬 주민에게 가서 말을 걸어 볼까요?`])); }
    else if (!t.seenW) { t.seenW = 1; api.persist(); later(600, () => tell(['마을이 넓어졌어요! 이제 친구가 직접 걸어 다녀요.', '화면을 누르면 그곳으로 걸어가요.', '농장에 가면 밭을 갈고, 씨앗을 심고, 물을 줄 수 있어요.'])); }
    else if (rainToday() && t.rainSaid !== today()) { t.rainSaid = today(); later(600, () => tell('오늘은 비가 와요. 밭에는 하늘이 물을 주고 있어요.')); }
    checkLevel();
  }

  const bagHtml = () => { const t = T(); return ITEMS.filter((c) => t.carry[c.id]).map((c) => `<span class="vl-bagit">${ipic(c)}${t.carry[c.id]}</span>`).join('') || '비었어요'; };
  function seedSheet(i) {
    const free = broke();
    S().sfx('tap');
    const cards = CROPS.map((c) => {
      const gift = free && c.seed === CHEAPEST, can = gift || coins() >= c.seed;
      return `<button class="vl-seed${can ? '' : ' off'}" data-seed="${c.id}"><i>${ipic(c)}</i><b>${c.name}</b><small>${c.days}밤 · ${c.n}개</small><em>${gift ? '선물이에요!' : `🪙 ${c.seed}`}</em></button>`;
    }).join('');
    overlay(`<h2>어떤 씨앗을 심을까요?</h2>${free ? '<p class="vl-sub">코인이 없어도 괜찮아요. 당근 씨앗을 선물로 줄게요.</p>' : ''}<div class="vl-seeds">${cards}</div>`, (e) => {
      const b = e.target.closest('[data-seed]');
      if (!b) return;
      const c = crop(b.dataset.seed), gift = free && c.seed === CHEAPEST;
      if (!gift && coins() < c.seed) { S().sfx('nope'); FX().shake(b); return say(`코인이 ${c.seed - coins()}개 더 있어야 해요. 거둔 것을 시장에 팔면 코인이 생겨요.`); }
      S().sfx('good');
      // 배우는 단계: 그 작물의 이름을 글자로 고른다 (건너뛸 수 없다)
      pick({
        pic: ipic(c), title: `${c.name} 씨앗을 심어요`, ask: `어느 글자가 ${c.name}일까요?`, voice: [c.name, `어느 글자가 ${c.name}일까요?`],
        choices: shuffle([c.name, ...shuffle(CROPS.filter((x) => x.id !== c.id)).slice(0, 2).map((x) => x.name)]), ok: c.name, g: 'ko',
        hint: (w) => `그건 ${w}${batchim(w) ? '이에요' : '예요'}. ${c.name} 글자를 다시 찾아볼까요?`,
        done: () => {
          if (!gift) spend(c.seed);
          const t = T(), P = WD.PLOTS[i];
          t.plots[i] = { c: c.id, d: today(), g: 0, a: today(), w: '' };
          delete t.till[i];
          learned(c.name);
          api.persist();
          closeOverlay(); refreshWorld();
          S().sfx('magic');
          W().burst(P.x, P.y - P.d / 2, 12);
          tell(rainToday() ? `${eul(c.name)} 심었어요! 오늘은 비가 와서 하늘이 물을 줘요.` : `${eul(c.name)} 심었어요! 이제 물을 줘요.`);
        },
      });
    });
  }
  /** 세는 판을 띄우고, 맞히면 바구니에 담는다 (농장 거두기 · 목장 모으기가 같이 쓴다) */
  function countIn(c, n, title, voice, after) {
    const wrong = shuffle([n - 2, n - 1, n + 1, n + 2].filter((x) => x > 0)).slice(0, 2);
    pick({
      title, ask: '모두 몇 개일까요?', voice, g: 'math',
      items: Array.from({ length: n }, () => ipic(c)), choices: shuffle([n, ...wrong]).map(String), ok: String(n), num: true,
      hint: () => '같이 세어 볼까요?', count: n,
      done: () => {
        const t = T();
        t.carry[c.id] = (t.carry[c.id] || 0) + n;
        t.stat.harvest[c.id] = (t.stat.harvest[c.id] || 0) + n;
        after();
        api.persist();
        closeOverlay(); hud();
        S().sfx('win'); api.confetti(20);
      },
    });
  }
  function harvest(i) {
    const c = crop(T().plots[i].c);
    S().sfx('good');
    countIn(c, c.n, `${eul(c.name)} 거두어요`, [`${iga(c.name)} 다 자랐어요!`, '모두 몇 개일까요?'], () => {
      T().plots[i] = null;
      later(0, () => { refreshWorld(); W().cheer(1.2); tell(`${c.name} ${NUM[c.n] || c.n} 개를 바구니에 담았어요! 창고에 넣어 두거나 시장에 가져가요.`); });
    });
  }

  // 목장 — 돌봄은 거저다. 날마다 하나씩 모아 두고(사흘 치까지), 오래 안 와도 아프거나 떠나지 않는다
  const aniReady = (a) => { const st = T().animals[a.id]; return st ? Math.min(REST_DAYS, Math.max(0, dayNo(today()) - dayNo(st.d))) * a.per : 0; };
  function drawRanch() {
    const t = T();
    const cards = ANIMALS.map((a) => {
      const own = t.animals[a.id], p = item(a.gives), n = aniReady(a);
      if (!own) {
        const lock = level() < a.lv;
        return `<button class="vl-ani new${lock ? ' lock' : ''}" data-adopt="${a.id}"><span class="vl-ani-pic">${ipic(a)}</span><b>${a.name}</b><small>날마다 ${ipic(p)} ${a.per}개</small><em>${lock ? `🔒 ${a.lv}단계에 와요` : a.cost ? `🪙 ${a.cost}에 데려오기` : '선물로 데려오기'}</em></button>`;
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
    if (coins() < a.cost) { S().sfx('nope'); FX().shake(btn); return say(`코인이 ${a.cost - coins()}개 더 있어야 ${eul(a.name)} 데려올 수 있어요.`); }
    if (a.cost) spend(a.cost);
    t.animals[id] = { d: dayStr(dayNo(today()) - 1) }; // 오자마자 하루 치를 준다
    api.persist();
    S().sfx('fanfare'); api.confetti(24);
    drawRanch(); hud();
    say(`${iga(a.name)} 목장에 왔어요! 먹이를 주고 돌봐 주면 날마다 ${eul(item(a.gives).name)} 줄 거예요.`);
  }

  // 공방 — 재료를 모아 만들면 값이 오른다(재료값과 만든 것의 값을 나란히 보여 준다)
  const needCost = (r) => Object.entries(r.need).reduce((a, [id, n]) => a + item(id).price * n, 0);
  const canMake = (r) => Object.entries(r.need).every(([id, n]) => (T().carry[id] || 0) >= n);
  function drawCraft() {
    const t = T();
    const cards = RECIPES.map((r) => {
      const need = Object.entries(r.need).map(([id, n]) => `<span class="vl-need${(t.carry[id] || 0) >= n ? ' ok' : ''}">${ipic(item(id))}${t.carry[id] || 0}/${n}</span>`).join('');
      return `<button class="vl-rec${canMake(r) ? ' can' : ''}" data-make="${r.id}"><span class="vl-rec-pic">${ipic(r)}</span><b>${r.name}</b><div class="vl-needs">${need}</div><em>재료값 🪙 ${needCost(r)} → 만들면 🪙 ${r.price}</em></button>`;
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
      body().innerHTML = `<div class="vl-talk"><span class="vl-built">${ipic(r)}</span><p>${r.name}${batchim(r.name) ? '을' : '를'} 만들었어요!</p><p class="vl-sub">재료값은 🪙 ${needCost(r)}, 만든 것은 🪙 ${r.price}. 만들었더니 🪙 ${r.price - needCost(r)}만큼 더 값진 것이 되었어요.</p>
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
      return `<div class="vl-stall"><div class="vl-stall-top"><span class="vl-stall-pic">${ipic(c)}</span><b>${c.name} ${n}개</b></div>
        <p class="vl-why ${p.dir}">${p.dir === 'up' ? '▲' : p.dir === 'down' ? '▼' : '●'} 오늘은 한 개에 🪙 ${p.price} — ${p.why}</p>
        <div class="vl-sell"><button class="big-btn small go" data-sell="${c.id}" data-to="market">시장에 팔기 🪙 ${p.price * n}</button>
          <button class="big-btn small ghost" data-sell="${c.id}" data-to="bakery">단골 가게 🪙 ${c.price * n}</button></div></div>`;
    }).join('');
    body().innerHTML = `${banner('market', '시장 값은 날마다 달라져요. 단골 가게는 늘 같은 값으로 사 줘요.')}
      <p class="vl-fair">${ipic(fair)} 오늘은 <b>${DAYS[new Date(dayNo(today()) * 86400000).getUTCDay()]}요일 · ${fair.name} 장날</b>이에요. ${fair.name}${batchim(fair.name) ? '을' : '를'} 더 쳐 줘요.</p>
      ${rows ? `<div class="vl-stalls">${rows}</div>` : `<div class="vl-empty"><i>🧺</i><p>${stored ? `바구니가 비었어요.<br>창고에 넣어 둔 것 ${stored}개를 바구니에 담아 와요.` : '팔 것이 아직 없어요.<br>농장에서 씨앗을 심고 거두어 와요.'}</p><button class="big-btn small go" data-vgo="farm">농장에 가요 ▶</button></div>`}`;
    if (have.length) { const c = have[0], p = todayPrice(c); later(400, () => say([`오늘 ${c.name} 값은 한 개에 ${p.price}코인이에요.`, `${p.why}.`])); }
  }
  function sell(id, to, btn) {
    const t = T(), c = item(id), n = t.carry[id] || 0;
    if (!n) return;
    const each = to === 'bakery' ? c.price : todayPrice(c).price, got = each * n;
    delete t.carry[id];
    addCoins(got);
    t.stat.sold = (t.stat.sold || 0) + n;
    t.stat.earned = (t.stat.earned || 0) + got;
    api.persist();
    S().sfx('coin');
    FX().fly('🪙', btn, $('#town .coin-pill'), { size: 34, arc: 90, dur: 600 }).then(() => { S().sfx('buy'); hud(); });
    drawMarket();
    say(`${c.name} ${NUM[n] || n} 개를 ${to === 'bakery' ? '단골 가게에 보내고' : '시장에 팔아서'} ${got}코인을 받았어요.`);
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
  function drawBank() {
    const t = T(), left = GOALS.filter((g) => !hasBuilt(g.id));
    if (!left.some((g) => g.id === t.bank.goal)) t.bank.goal = left.length ? left[0].id : null;
    const g = GOALS.find((x) => x.id === t.bank.goal), saved = t.bank.saved, c = coins();
    const goals = GOALS.map((x) => `<button class="vl-goal${x.id === t.bank.goal ? ' on' : ''}${hasBuilt(x.id) ? ' built' : ''}" data-goal="${x.id}"><i>${pic(`site_${x.id}`, x.icon)}</i><b>${x.name}</b><em>${hasBuilt(x.id) ? '다 지었어요' : `🪙 ${x.cost}`}</em></button>`).join('');
    const amt = (list, max) => list.filter((n) => n <= max).map((n) => `<button class="vl-amt" data-n="${n}">${n}</button>`).join('') + (max > 0 ? `<button class="vl-amt" data-n="${max}">모두</button>` : '');
    const full = g && saved >= g.cost;
    body().innerHTML = `${banner('bank', '갖고 싶은 것을 정하고 조금씩 모아요. 넣고 빼는 것은 언제든 괜찮아요.')}
      <div class="vl-goals">${goals}</div>
      ${g ? `<div class="vl-pig"><div class="vl-pig-top"><span class="vl-pig-pic">${npic('owl')}</span><div class="vl-pig-txt"><b>${g.icon} ${g.name}까지</b><span class="vl-bar"><i style="width:${Math.min(100, (saved / g.cost) * 100)}%"></i></span><em>🐷 ${saved} / ${g.cost}</em></div></div>
        ${full ? `<button class="big-btn go" data-build="${g.id}">다 모았어요! ${g.name} 짓기</button>` : ''}
        <div class="vl-io"><div><small>넣기 (가진 코인 ${c})</small><div class="vl-amts" data-io="in">${amt([10, 50, 100], c) || '<span class="vl-none">넣을 코인이 없어요</span>'}</div></div>
          <div><small>빼기 (저금 ${saved})</small><div class="vl-amts" data-io="out">${amt([10, 50, 100], saved) || '<span class="vl-none">저금한 코인이 없어요</span>'}</div></div></div></div>`
    : '<div class="vl-empty"><i>🎉</i><p>정한 것을 모두 지었어요!<br>저금한 코인은 언제든 뺄 수 있어요.</p></div>'}`;
  }
  function bankMove(dir, n) {
    const t = T();
    if (dir === 'in') { n = Math.min(n, coins()); if (n <= 0) return; addCoins(-n); t.bank.saved += n; t.stat.eco.saved = (t.stat.eco.saved || 0) + n; } else { n = Math.min(n, t.bank.saved); if (n <= 0) return; t.bank.saved -= n; addCoins(n); }
    api.persist();
    S().sfx('coin');
    const g = GOALS.find((x) => x.id === t.bank.goal);
    drawBank(); hud();
    FX().burstAt($('.vl-pig-pic'), { n: 6, spread: 60 });
    if (dir === 'in' && g) say(t.bank.saved >= g.cost ? `다 모았어요! 이제 ${eul(g.name)} 지을 수 있어요.` : `${n}코인을 넣었어요. ${g.name}까지 ${g.cost - t.bank.saved}코인 남았어요.`);
    else if (dir === 'out') say([`${n}코인을 뺐어요.`, '필요할 때 쓰는 것도 좋은 생각이에요.']);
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
    if (id) { const r = REQUESTS.find((x) => x.id === id); cur = { kind: 'req', title: `${NPCS[r.npc].name}의 부탁`, def: r, i: -1, miss: 0, back: 'home', npc: r.npc, ask: r.ask, end: reqDone }; }
    if (cur.i < 0) intro(); else drawStep();
  }
  function intro() {
    if (cur.i >= 0) return drawStep();
    body().innerHTML = `<div class="vl-talk"><span class="vl-npc">${npic(cur.npc)}</span><b class="vl-who">${NPCS[cur.npc].name}</b><p>${cur.ask}</p><button class="big-btn go" data-next>좋아요, 도울게요!</button></div>`;
    later(350, () => say(cur.ask));
  }
  /** 단계 하나를 그린다. 틀리면 까닭이나 힌트를 주고 다시 — 벌은 없다. 한 번에 맞혔는지는 보호자 기록에 남는다 */
  function drawStep() {
    const def = cur.def, st = def.steps[cur.i], g = Array.isArray(def.g) ? def.g[0] : def.g;
    const dots = def.steps.length > 1 ? `<div class="vl-dots">${def.steps.map((s, i) => `<i class="${i < cur.i ? 'ok' : i === cur.i ? 'now' : ''}"></i>`).join('')}</div>` : '';
    const b = body();
    let miss = 0;
    const bad = () => { miss++; };
    const next = () => {
      const gs = gstat(g); if (miss) { gs.hint++; wk().hint++; } else { gs.ok++; wk().ok++; }
      S().sfx('letter'); FX().burstAt(b.querySelector('.vl-step'), { n: 12, spread: 140 });
      later(1100, () => { cur.i++; if (cur.i >= def.steps.length) cur.end(); else drawStep(); });
    };
    if (st.t === 'word') {
      const hear = () => (st.en ? sayEn(st.word) : say(st.word));
      b.innerHTML = `<div class="vl-step">${dots}<button class="vl-hear" data-hear aria-label="다시 듣기"><span class="vl-step-pic">${st.pic}</span><i>🔊</i></button><p>${st.ask}</p>
        <div class="vl-choices">${shuffle([st.word, ...st.others]).map((w) => `<button class="vl-choice${st.en ? ' en' : ''}" data-w="${w}">${w}</button>`).join('')}</div></div>`;
      later(350, hear);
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
      b.innerHTML = `<div class="vl-step">${dots}${st.pic ? `<span class="vl-step-pic">${st.pic}</span>` : ''}<p>${st.ask}</p>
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
        <div class="vl-order">${cards.map((x) => `<button class="vl-card" data-o="${x.i}"><i>${x.c[0]}</i><b>${x.c[1]}</b><u></u></button>`).join('')}</div></div>`;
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
    if (first) later(500, () => FX().starsTo(body().querySelector('.vl-built'), $('#town .star-pill:not(.coin-pill)'), 6, () => S().sfx('coin')));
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
      gstat(r.g).req++; wk().req++;
      if (r.g === 'share') t.stat.eco.shared = (t.stat.eco.shared || 0) + 1;
      // 주간 목표: 고른 목표 쪽 부탁(목표를 안 골랐으면 아무 부탁)을 센다. 채우면 한 주에 한 번 별을 준다
      const w = weekState();
      if (!t.edu.goals.length || t.edu.goals.includes(r.g)) w.n++;
      if (!w.paid && w.n >= WEEK_NEED) { w.paid = 1; api.save().stars += WEEK_STARS; weekPaid = true; }
      // 내일 고맙다는 편지가 온다. 세 번째마다 작은 선물(코인)이 들어 있다 — 정해진 차례이지 뽑기가 아니다
      t.mail.push({ f: r.npc, d: dayStr(dayNo(today()) + 1), c: t.reqN % 3 === 0 ? 10 : 0, r: 0 });
      if (t.mail.length > 30) t.mail = t.mail.slice(-30);
    }
    api.persist();
    S().sfx('win'); api.confetti(24);
    body().innerHTML = `<div class="vl-talk"><span class="vl-npc">${npic(r.npc)}</span><b class="vl-who">${n.name}</b><p>${n.thanks}</p>
      ${first ? `<p class="vl-prize">🪙 코인 ${got}개를 받았어요!</p>` : '<p class="vl-sub">오늘은 벌써 들어준 부탁이에요. 다시 해도 참 잘했어요!</p>'}
      ${weekPaid ? `<p class="vl-prize">🎉 이번 주 목표를 채웠어요! ⭐ 별 ${WEEK_STARS}개</p>` : ''}
      <button class="big-btn go" data-vgo="home">마을로 돌아가요 ▶</button></div>`;
    hud();
    if (weekPaid) later(600, () => FX().starsTo(body().querySelector('.vl-npc'), $('#town .star-pill:not(.coin-pill)'), 8, () => S().sfx('coin')));
    later(300, () => say(weekPaid ? [n.thanks, '이번 주 목표도 채웠어요! 정말 대단해요.'] : n.thanks));
    checkLevel();
  }

  // 우편함 — 도와준 주민이 다음 날 편지를 보낸다
  const LETTERS = ['어제 도와줘서 정말 고마웠어요. 친구 덕분에 하루가 즐거웠어요.', '친구가 도와준 일을 마을 사람들에게 자랑했어요. 또 놀러 와요!', '친구는 참 마음이 따뜻해요. 오늘도 좋은 하루 보내요.', '도와준 것을 잊지 않을게요. 다음에 또 만나요, 친구!'];
  function drawMail() {
    const t = T(), n = dayNo(today());
    const list = t.mail.map((m, i) => ({ m, i })).filter((x) => dayNo(x.m.d) <= n).reverse();
    const wait = t.mail.length - list.length;
    body().innerHTML = `<div class="vl-mails">${list.map(({ m, i }) => `<button class="vl-mail${m.r ? ' read' : ''}" data-mail="${i}"><span class="vl-mail-pic">${npic(m.f)}</span><div><b>${NPCS[m.f].name}${m.r ? '' : ' <u>새 편지</u>'}</b><p>${LETTERS[i % LETTERS.length]}</p>${m.c ? `<em>${m.r ? `🎁 코인 ${m.c}개를 받았어요` : '🎁 작은 선물이 들어 있어요'}</em>` : ''}</div></button>`).join('')
      || `<div class="vl-empty"><i>📭</i><p>아직 편지가 없어요.<br>${wait ? '어제 도와준 주민의 편지가 내일 도착해요.' : '주민의 부탁을 들어주면 다음 날 편지가 와요.'}</p></div>`}
      ${list.length && wait ? `<p class="vl-sub">내일 도착할 편지가 ${wait}통 있어요.</p>` : ''}</div>`;
  }
  function openMail(i, btn) {
    const t = T(), m = t.mail[i];
    if (!m) return;
    S().sfx('tap');
    say([`${NPCS[m.f].name}의 편지예요.`, LETTERS[i % LETTERS.length]]);
    if (m.r) return;
    m.r = 1;
    if (m.c) { addCoins(m.c); S().sfx('coin'); FX().fly('🪙', btn, $('#town .coin-pill'), { size: 30, arc: 80, dur: 600 }).then(hud); }
    api.persist();
    drawMail(); hud();
  }

  // 우리 집 — 자리마다 하나씩 놓는다. 기본 가구는 코인으로(번 코인의 쓸 곳), 꾸밈 가구는 별로 산다
  const furn = (id) => FURN.find((f) => f.id === id);
  function drawRoom() {
    const t = T();
    const placed = SLOTS.map((s) => { const f = furn(t.room[s.id]); return f ? `<span class="vl-furn s-${s.id}" style="left:${s.at[0]}%;top:${s.at[1]}%;height:${s.at[2]}%">${ipic(f)}</span>` : ''; }).join('');
    const slots = SLOTS.map((s) => { const f = furn(t.room[s.id]); return `<button class="vl-slot${f ? ' on' : ''}" data-slot="${s.id}"><i>${f ? ipic(f) : '＋'}</i><b>${s.name}</b></button>`; }).join('');
    const EPA = window.EP1_ART || {}, suit = api.save().suit, me = (suit && suit !== 'hero' && EPA[`hero_suit_${suit}`]) || EPA.hero_down_0; // 방 안에 서 있는 나(만들어 둔 내 캐릭터 그림 그대로)
    body().innerHTML = `<div class="vl-room" ${ART().bg_room ? 'style="background-image:url(assets/village/bg_room.webp)"' : ''}>${placed}${me ? `<img class="vl-me" src="${me.src}" alt="" draggable="false">` : ''}</div>
      <div class="vl-slots">${slots}</div>
      <p class="vl-sub">자리를 눌러 가구를 놓아요. 코인으로 사는 가구와 별로 사는 꾸밈 가구가 있어요.</p>
      <div class="vl-row center"><button class="big-btn small ghost" data-vgo="book">📒 도감</button><button class="big-btn small ghost" data-vgo="card">🏅 자랑 카드</button><button class="big-btn small go" data-vgo="home">밖으로 나가요 ▶</button></div>`;
    if (!t.seenRoom) { t.seenRoom = 1; api.persist(); later(400, () => say('여기는 친구의 방이에요. 농장에서 번 코인으로 가구를 놓아 볼까요?')); }
  }
  function slotSheet(sid) {
    const t = T(), s = SLOTS.find((x) => x.id === sid);
    S().sfx('tap');
    const cards = FURN.filter((f) => f.slot === sid).map((f) => {
      const own = t.own[f.id], on = t.room[sid] === f.id;
      return `<button class="vl-seed fur${on ? ' on' : ''}" data-furn="${f.id}"><i>${ipic(f)}</i><b>${f.name}</b><em>${on ? '놓여 있어요 · 치우기' : own ? '놓기' : f.coin ? `🪙 ${f.coin}` : `⭐ ${f.star}`}</em></button>`;
    }).join('');
    overlay(`<h2>${s.name} 자리에 무엇을 놓을까요?</h2><div class="vl-seeds furs">${cards}</div>`, (e) => {
      const b = e.target.closest('[data-furn]');
      if (!b) return;
      const f = furn(b.dataset.furn);
      if (t.room[sid] === f.id) { delete t.room[sid]; S().sfx('tap'); } else if (t.own[f.id]) { t.room[sid] = f.id; S().sfx('good'); } else if (f.coin) {
        if (coins() < f.coin) { S().sfx('nope'); FX().shake(b); return say(`코인이 ${f.coin - coins()}개 더 있어야 해요. 조금 더 모아서 다시 와요.`); }
        spend(f.coin); t.own[f.id] = 1; t.room[sid] = f.id; S().sfx('buy'); say(`${eul(f.name)} 놓았어요! 방이 더 멋져졌어요.`);
      } else {
        if (api.stars() < f.star) { S().sfx('nope'); FX().shake(b); return say(`별이 ${f.star - api.stars()}개 더 있어야 해요. 공부하고 놀면 별이 모여요.`); }
        return api.spendStars(f.star, `furn:${f.id}`, (ok) => {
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
    const folk = Object.keys(NPCS).map((k) => cell(t.helped[k], npic(k), NPCS[k].name, `${t.helped[k]}번 도움`)).join('');
    const tales = TALES.map((x) => cell(t.tales[x.id], x.icon, x.name, '지혜 배지')).join('');
    const words = Object.keys(t.stat.words);
    body().innerHTML = `<div class="vl-book">
      ${sec('기른 것', crops, CROPS.filter((c) => t.stat.harvest[c.id]).length, CROPS.length)}
      ${sec('돌본 동물', anis, ANIMALS.filter((a) => t.animals[a.id]).length, ANIMALS.length)}
      ${sec('만든 것', made, RECIPES.filter((r) => t.stat.made[r.id]).length, RECIPES.length)}
      ${sec('도와준 주민', folk, Object.keys(NPCS).filter((k) => t.helped[k]).length, Object.keys(NPCS).length)}
      ${sec('지혜 배지', tales, TALES.filter((x) => t.tales[x.id]).length, TALES.length)}
      <h3>배운 낱말 <em>${words.length}개</em></h3><div class="vl-wordlist">${words.map((w) => `<span class="vl-tag word"><b>${w}</b></span>`).join('') || '<span class="vl-none">아직 없어요</span>'}</div></div>`;
  }

  // 지혜 이야기 — 위험한 약속을 알아차리는 짧은 그림 이야기. 등장인물의 일이고, 아이의 코인은 걸리지 않는다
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
      later(350, () => say(sc.say));
      b.querySelector('[data-tgo]').onclick = () => { S().sfx('tap'); run++; api.hush(); go(); };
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
    body().innerHTML = `<div class="vl-talk"><span class="vl-built">${x.icon}</span><p>${first ? '지혜 배지를 받았어요!' : '다시 들어도 좋은 이야기예요.'}</p><p class="vl-sub">멈추기 · 싫어요 하고 말하기 · 어른에게 알리기</p><button class="big-btn go" data-vgo="tales">다른 이야기 ▶</button></div>`;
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
        <dt>팔아서 번 코인 · 저금</dt><dd><span class="vl-tag"><b>🪙 ${f.earned}</b></span><span class="vl-tag"><b>🐷 ${f.saved}</b></span></dd>
      </dl>
      <div class="vl-askme"><b>엄마 아빠, 이렇게 물어봐 주세요</b><p>${talkList().map((q) => `· ${q}`).join('<br>')}</p></div></div>`;
    later(400, () => say('친구가 만든 마을이에요. 엄마 아빠에게 보여 주고 자랑해 봐요!'));
  }

  // ── 고르기 판(씨앗 고르기 · 낱말 고르기 · 세기) ────────────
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
    let miss = 0;
    overlay(`<h2>${o.title}</h2>${o.pic ? `<span class="vl-step-pic">${o.pic}</span>` : ''}${o.items ? `<div class="vl-items">${o.items.map((x) => `<i>${x}</i>`).join('')}</div>` : ''}
      <p>${o.ask}</p><div class="vl-choices">${o.choices.map((w) => `<button class="vl-choice${o.num ? ' num' : ''}" data-w="${w}">${w}</button>`).join('')}</div>`, (e) => {
      const c = e.target.closest('[data-w]');
      if (!c || $('#town .vl-over .vl-choice.ok')) return;
      if (c.dataset.w === o.ok) { c.classList.add('ok'); S().sfx('letter'); if (o.g) { const gs = gstat(o.g); if (miss) { gs.hint++; wk().hint++; } else { gs.ok++; wk().ok++; } } later(700, o.done); return; }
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
  function parent() {
    const old = $('.vl-parent'); if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'vl-parent';
    const draw = () => {
      const t = T(), w = wk(), eco = t.stat.eco, ws = weekState();
      const goalRows = EDU.map((e) => { const s = t.stat.goal[e.id] || { req: 0, ok: 0, hint: 0 }, all = s.ok + s.hint; return `<tr class="${t.edu.goals.includes(e.id) ? 'on' : ''}"><th>${e.name}</th><td>${s.req}</td><td>${s.ok}</td><td>${s.hint}</td><td>${all ? `${Math.round((s.ok / all) * 100)}%` : '–'}</td></tr>`; }).join('');
      el.innerHTML = `<div class="vp-sheet"><button class="round-btn vp-x" data-px aria-label="돌아가기">←</button>
        <h2>교육 목표 · 마을 기록</h2>
        <section><h3>아이 나이</h3><div class="vp-chips">${AGES.map((a, i) => `<button class="vp-chip${t.edu.age === i ? ' on' : ''}" data-age="${i}">${a}</button>`).join('')}</div><p class="vp-note">나이에 맞는 부탁만 나옵니다.</p></section>
        <section><h3>교육 목표 <em>(셋까지 · ${t.edu.goals.length}/3)</em></h3><div class="vp-chips">${EDU.map((e) => `<button class="vp-chip goal${t.edu.goals.includes(e.id) ? ' on' : ''}" data-goal="${e.id}" style="--gc:${e.color}">${e.name}</button>`).join('')}</div>
          <p class="vp-note">고른 목표 쪽 부탁이 하루 세 가지 중 두 가지 이상 나오고, 마을 일과 주간 목표도 그쪽으로 맞춰집니다. 고르지 않으면 골고루 나옵니다.</p></section>
        <section><h3>하루 놀이 시간</h3><div class="vp-chips">${[0, 10, 15, 20].map((m) => `<button class="vp-chip${t.edu.limit === m ? ' on' : ''}" data-limit="${m}">${m ? `${m}분` : '정하지 않음'}</button>`).join('')}</div>
          <p class="vp-note">시간이 지나면 하던 것을 끝낸 뒤 대기실로 돌아올 때 쉬자고 알려 줍니다. 중간에 끊지 않습니다. 오늘 논 시간: ${Math.round(playMs() / 60000)}분</p></section>
        <section><h3>이번 주</h3><dl class="vp-facts"><div><dt>들어준 부탁</dt><dd>${w.req}가지</dd></div><div><dt>새로 배운 낱말</dt><dd>${w.words}개</dd></div><div><dt>한 번에 맞힘</dt><dd>${w.ok}번</dd></div><div><dt>도움을 받고 맞힘</dt><dd>${w.hint}번</dd></div><div><dt>주간 목표</dt><dd>${ws.paid ? '채웠어요' : `${Math.min(ws.n, WEEK_NEED)}/${WEEK_NEED}`}</dd></div><div><dt>마을</dt><dd>${LV().name} ${level()}단계</dd></div></dl></section>
        <section><h3>목표별 기록 <em>(처음부터)</em></h3><table class="vp-table"><thead><tr><th></th><th>부탁</th><th>한 번에</th><th>도움 받고</th><th>스스로</th></tr></thead><tbody>${goalRows}</tbody></table>
          <p class="vp-note">'한 번에'는 힌트 없이 맞힌 단계 수, '도움 받고'는 틀린 뒤 까닭을 듣고 맞힌 단계 수입니다. 놀이 기록이며 학습 능력을 판정한 점수가 아닙니다.</p></section>
        <section><h3>코인을 어떻게 썼나요</h3><dl class="vp-facts"><div><dt>팔아서 번 코인</dt><dd>${t.stat.earned || 0}</dd></div><div><dt>저금통에 넣은 코인</dt><dd>${eco.saved || 0}</dd></div><div><dt>씨앗·동물·가구에 쓴 코인</dt><dd>${eco.spent || 0}</dd></div><div><dt>나눔 부탁</dt><dd>${eco.shared || 0}번</dd></div><div><dt>지금 가진 코인</dt><dd>${coins()}</dd></div><div><dt>저금</dt><dd>${t.bank.saved}</dd></div></dl>
          <p class="vp-note">코인은 마을 안에서만 쓰는 놀이 돈입니다. 살 수 없고, 별과 바꿀 수 없습니다.</p></section>
        <section><h3>마을 생활 <em>(직접 걸어가서 한 일)</em></h3><dl class="vp-facts"><div><dt>밭 갈기</dt><dd>${t.stat.till || 0}번</dd></div><div><dt>물 주기</dt><dd>${t.stat.water || 0}번</dd></div><div><dt>거두고 모은 것</dt><dd>${sum(t.stat.harvest)}개</dd></div><div><dt>동물 먹이 주기</dt><dd>${t.stat.feed || 0}번</dd></div><div><dt>주민에게 먼저 인사</dt><dd>${t.stat.greet || 0}번</dd></div><div><dt>창고에 둔 것</dt><dd>${sum(t.bag)}개</dd></div></dl>
          <p class="vp-note">농사는 밭 갈기 → 씨앗 심기 → 물 주기 → 기다리기 → 거두기 → 창고 → 시장의 차례로 합니다. 물이 마르면 자라기를 멈추고 기다릴 뿐, 시들거나 잃지 않습니다.</p></section>
        <section><h3>오늘 아이와 나눌 이야기</h3><ul class="vp-talk">${talkList().map((q) => `<li>${q}</li>`).join('')}</ul></section>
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
    return `${LV().name} ${level()}단계 · 지은 것 ${f.built.length}/${SITES.length - 1} · 부탁 ${t.reqN}번 · 코인 ${coins()} · 저금 ${f.saved} · 배운 낱말 ${f.words.length}개 · 교육 목표: ${t.edu.goals.map((g) => edu(g).name).join(', ') || '정하지 않음'}`;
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
    LETTERS.forEach(add); HELLO.forEach(add);
    Object.values(SITE_LOOK).forEach((k) => add(k.say));
    NUM.forEach(add);
    ['맞아요!', '다시 들어 봐요.', '딱 맞아요!', '모두 몇 개일까요?', '같이 세어 볼까요?', '천천히 다시 생각해 봐요.', '다시 생각해 볼까요?', '무엇을 가장 먼저 할까요? 다시 생각해 봐요.', '그건 조금 뒤에 해요. 그다음에는 무엇을 할까요?',
      '어서 와요, 친구! 여기는 친구가 살아갈 마을이에요.', '화면을 누르면 그곳으로 걸어가요.', '마을이 넓어졌어요! 이제 친구가 직접 걸어 다녀요.', '농장에 가면 밭을 갈고, 씨앗을 심고, 물을 줄 수 있어요.',
      '오늘은 비가 와요. 밭에는 하늘이 물을 주고 있어요.', '농장에 왔어요.', '마을에 왔어요.', '도움이 필요하면 꼭 말할게요.', '지난번에 도와줘서 고마웠어요.', '차곡차곡 저금해서 짓는 곳이에요. 저금통 은행에 가 볼까요?',
      '물뿌리개가 가득 차 있어요. 밭에 물을 주러 가요.', '물을 가득 받았어요. 밭에 물을 주러 가요.', '이 밭은 마을이 자라면 열려요. 주민의 부탁을 들어주면 마을이 자라요.', '밭을 갈았어요! 이제 씨앗을 심어요.',
      '물뿌리개가 비었어요. 물 펌프에서 물을 받아 와요.', '아직 동물이 없어요. 헛간에서 데려와요.', '먹이통이 가득해요. 동물들이 맛있게 먹고 있어요.', '먹이를 채웠어요! 동물들이 맛있게 먹어요.', '배가 고픈가 봐요. 먼저 먹이통에 먹이를 채워 줘요.',
      '오늘의 부탁을 모두 들어주었어요. 내일 또 새 부탁이 와요.', '바구니가 비었어요. 밭에서 거두면 바구니에 담겨요.', '아침 햇살이 따뜻해요.', '오늘은 날이 맑아요.', '해가 지고 있어요. 가로등이 켜져요.', '밤이에요. 별이 떴어요.',
      '여기는 창고예요. 바구니에 담아 온 것을 넣어 두고, 시장에 갈 때 다시 꺼내요.',
      '마을이 자랐어요!', '필요할 때 쓰는 것도 좋은 생각이에요.', '재료로 새것을 만들면 값이 올라요.', '이번 주 목표도 채웠어요! 정말 대단해요.', '여기는 친구의 방이에요. 농장에서 번 코인으로 가구를 놓아 볼까요?',
      '지혜 배지를 받았어요!', '다시 들어도 좋은 이야기예요.', '수상한 약속을 만나면 멈추고, 싫어요 하고 말하고, 어른에게 알려요.', '친구가 만든 마을이에요. 엄마 아빠에게 보여 주고 자랑해 봐요!',
      '오늘은 여기까지 놀아요.', '눈도 쉬고, 몸도 쭉 펴 볼까요? 마을은 그대로 기다리고 있을게요. 내일 또 만나요!'].forEach(add);
    return [...out];
  }

  function open() { api.go('town'); }
  function enter() { T(); show('home'); }
  function stop() { run++; closeOverlay(); cur = null; W().active(false); clearTimeout(sayT); $('#vwSay').hidden = true; }
  function back() {
    S().sfx('tap'); api.hush();
    if ($('#town .vl-over')) { run++; return closeOverlay(); }
    if ((view === 'quest' || view === 'task' || view === 'tale') && cur) return show(cur.back);
    if (view === 'book' || view === 'card') return show('room');
    if (view !== 'home') return show('home');
    if (area !== 'village') return travel('village'); // 농장에서는 마을로, 마을에서는 대기실로
    api.go('modes');
  }
  function init(a) {
    api = a;
    setInterval(tick, 5000);
    W().init($('#vwCanvas'), {
      art: (id) => (window.EP1_ART || {})[id], suit: () => api.save().suit || 'hero', heroName: () => (api.save().hero && api.save().hero.name) || '',
      pal: () => api.pal(), sky, sfx: (n) => S().sfx(n),
      carry: () => (carryCount() ? { src: vsrc('tool_basket') } : null),
      typing: () => view !== 'home' || !!$('#town .vl-over'),
      act: (e) => { if (e.act) e.act(e); },
      near: (e) => { const b = $('#vwAct'); b.hidden = !e || !e.label; if (e && e.label) b.textContent = e.label; },
      exit: (ex) => travel(ex.to, ex.at),
    });
    $('#vwAct').addEventListener('click', () => W().act());
    $('#vwMap').addEventListener('click', mapSheet);
    $('#vwGo').addEventListener('click', () => { S().sfx('tap'); travel(area === 'farm' ? 'village' : 'farm'); });
    $('#vwChips').addEventListener('click', (e) => { const c = e.target.closest('[data-wc]'); if (c) chipTap(c.dataset.wc); });
    $('#townBack').addEventListener('click', back);
    $('#townBody').addEventListener('click', (e) => {
      const t = e.target;
      const g = t.closest('[data-vgo]');
      if (g) { S().sfx('tap'); return show(g.dataset.vgo); }
      const kp = t.closest('[data-keep]');
      if (kp) return keep(kp.dataset.dir, kp.dataset.keep);
      const ka = t.closest('[data-keepall]');
      if (ka) return keep(ka.dataset.keepall);
      const ad = t.closest('[data-adopt]');
      if (ad) return adopt(ad.dataset.adopt, ad);
      const mk = t.closest('[data-make]');
      if (mk) return make(mk.dataset.make, mk);
      const s = t.closest('[data-sell]');
      if (s) return sell(s.dataset.sell, s.dataset.to, s);
      const gl = t.closest('[data-goal]');
      if (gl) { if (hasBuilt(gl.dataset.goal)) return S().sfx('pop'); S().sfx('tap'); T().bank.goal = gl.dataset.goal; api.persist(); const x = GOALS.find((y) => y.id === gl.dataset.goal); drawBank(); return say(`${eul(x.name)} 지으려면 ${x.cost}코인을 모아요.`); }
      const am = t.closest('[data-n]');
      if (am) return bankMove(am.closest('[data-io]').dataset.io, +am.dataset.n);
      const bd = t.closest('[data-build]');
      if (bd) return build(bd.dataset.build);
      const q = t.closest('[data-quest]');
      if (q) { S().sfx('good'); return show('quest', q.dataset.quest); }
      const ml = t.closest('[data-mail]');
      if (ml) return openMail(+ml.dataset.mail, ml);
      const sl = t.closest('[data-slot]');
      if (sl) return slotSheet(sl.dataset.slot);
      const tl = t.closest('[data-tale]');
      if (tl) { S().sfx('good'); return show('tale', tl.dataset.tale); }
      if (t.closest('[data-next]')) { S().sfx('good'); run++; api.hush(); cur.i = 0; drawStep(); }
    });
  }

  window.Village = { init, open, enter, stop, lobby, summary, parent, rest, lines, todaysRequests, todayPrice, points, get view() { return view; }, get level() { return level(); }, get area() { return area; }, _t: T, _refresh: refreshWorld, _cur: () => cur };
})();
