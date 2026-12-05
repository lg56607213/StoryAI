/* 히어로 마을 — 배우고, 기르고, 팔고, 모아서 마을을 짓는다.
   마을 광장(home) · 농장(farm) · 시장(market) · 저금통(bank) · 마을 일(jobs → quest) · 자랑 카드(card).
   화면은 #town 하나이고 #townBody 에 그린다. ← 는 광장으로, 광장에서는 대기실로 돌아간다.

   지키는 약속(바꾸지 말 것):
   · 코인(save.coins)과 별(save.stars)은 따로다. 서로 바꾸는 길도, 코인을 사는 길도 없다. 별로는 씨앗·시설·정답을 살 수 없다.
   · 오래 안 와도 잃는 것이 없다. 작물은 시들지 않고, 저금은 벌점 없이 넣고 뺀다.
   · 뽑기·순위·광고·바깥 링크·돈(원) 표시가 없다. 틀려도 벌이 없고 힌트를 주고 다시 한다.
   · 배우는 단계(낱말 고르기·세기)는 건너뛸 수 없다.
   하는 말은 기기의 말하기(TTS)로 읽는다 — 성우 녹음은 아직 없다. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  let api = null; // game.js 가 넘겨주는 것: save(), persist(), hush(), speak(), S, FX, confetti, go, today()
  const S = () => api.S, FX = () => api.FX;

  // ── 정해 둔 것 ────────────────────────────────────────────
  const START_COINS = 30;   // 처음 받는 코인
  const QUEST_STARS = 30;   // 마을 일을 처음 끝냈을 때만 주는 별
  const PLOTS = 4;
  // 작물: 씨앗값 · 자라는 날 · 거두는 개수 · 한 개 값 (새 작물은 여기에 한 줄 더하면 된다)
  const CROPS = [
    { id: 'carrot', name: '당근', icon: '🥕', seed: 10, days: 1, n: 3, price: 6 },
    { id: 'potato', name: '감자', icon: '🥔', seed: 20, days: 2, n: 5, price: 7 },
    { id: 'tomato', name: '토마토', icon: '🍅', seed: 30, days: 3, n: 6, price: 9 },
    { id: 'berry', name: '딸기', icon: '🍓', seed: 50, days: 3, n: 8, price: 12 },
    { id: 'apple', name: '사과', icon: '🍎', seed: 80, days: 5, n: 10, price: 15 },
  ];
  const crop = (id) => CROPS.find((c) => c.id === id);
  const CHEAPEST = Math.min(...CROPS.map((c) => c.seed));
  // 시장 값이 달라지는 까닭 — 날마다 한 번, 날짜로 정해진다(같은 날은 늘 같은 값)
  const MOVES = [
    { k: 1.2, dir: 'up', why: '마을 식당에서 주문이 많이 들어왔어요' },
    { k: 1.1, dir: 'up', why: '마을 잔치가 있어서 찾는 사람이 늘었어요' },
    { k: 1, dir: 'same', why: '찾는 사람이 평소와 같아요' },
    { k: 0.9, dir: 'down', why: '이웃 농장에서도 많이 거두었어요' },
    { k: 0.8, dir: 'down', why: '요즘 마을에 아주 많이 나와요' },
  ];
  // 저금 목표 — 다 모으면 마을에 지어진다
  const GOALS = [
    { id: 'garden', name: '꽃 정원', icon: '🌷', cost: 500 },
    { id: 'playground', name: '단짝 놀이터', icon: '🛝', cost: 1000 },
    { id: 'library', name: '마을 도서관', icon: '📚', cost: 2000 },
  ];
  const WELL_SVG = '<svg class="vl-well" viewBox="0 0 64 64" aria-hidden="true"><path d="M8 22 32 6l24 16z" fill="#c9653a"/><path d="M14 22v22M50 22v22" stroke="#8a5a34" stroke-width="5" stroke-linecap="round"/><path d="M32 22v12" stroke="#8a5a34" stroke-width="2.5"/><rect x="27" y="33" width="10" height="9" rx="2" fill="#b98a55"/><rect x="8" y="42" width="48" height="18" rx="6" fill="#a9b3bd"/><path d="M8 51h48M24 42v9M40 42v9M16 51v9M32 51v9M48 51v9" stroke="#7d8892" stroke-width="2"/></svg>';
  // 마을 일(퀘스트) — steps 를 차례로 한다. 새 일은 여기에 하나 더하면 된다.
  const QUESTS = [
    {
      id: 'well', name: '우물 만들기', icon: WELL_SVG, npc: '🧓', ask: '친구야, 마을에 물이 필요해요. 우물을 같이 만들어 줄래요?',
      done: '우와, 우물이 생겼어요! 이제 마을 사람들이 물을 마실 수 있어요. 고마워요, 친구!',
      steps: [
        { t: 'word', pic: '💧', word: '물', others: ['불', '풀'], ask: '잘 듣고 골라요.' },
        { t: 'word', pic: WELL_SVG, word: '우물', others: ['우산', '우유'], ask: '잘 듣고 골라요.' },
        { t: 'gather', icon: '🪨', name: '돌', n: 5, pool: 8, ask: '우물을 쌓을 돌 다섯 개를 모아요.' },
        { t: 'order', ask: '우물은 어떤 차례로 만들까요? 차례대로 눌러요.', cards: [['⛏️', '땅을 파요'], ['🪨', '돌을 쌓아요'], ['🪣', '두레박을 달아요']] },
      ],
    },
    {
      id: 'fountain', name: '분수대 만들기', icon: '⛲', npc: '👩‍🌾', ask: '친구야, 광장에 물이 솟는 분수대를 만들고 싶어요. 도와줄래요?',
      done: '와, 분수대에서 물이 솟아요! 광장이 훨씬 예뻐졌어요. 고마워요, 친구!',
      steps: [
        { t: 'word', pic: '🪨', word: '돌', others: ['달', '돈'], ask: '잘 듣고 골라요.' },
        { t: 'word', pic: '⛲', word: '분수', others: ['국수', '박수'], ask: '잘 듣고 골라요.' },
        { t: 'gather', icon: '🪨', name: '돌', n: 6, pool: 9, ask: '분수대를 쌓을 돌 여섯 개를 모아요.' },
        { t: 'shape', ask: '분수대는 동그란 모양이에요. 동그라미를 골라요.', shapes: [['circle', '동그라미'], ['tri', '세모'], ['square', '네모']], ok: 'circle' },
      ],
    },
  ];
  const quest = (id) => QUESTS.find((q) => q.id === id);
  // 마을에 서는 것들: 집은 처음부터 있고, 나머지는 마을 일(q)이나 저금(g)으로 짓는다
  const SITES = [
    { id: 'house', name: '우리 집', icon: '🏠' },
    { id: 'well', name: '우물', icon: WELL_SVG, via: 'q' },
    { id: 'fountain', name: '분수대', icon: '⛲', via: 'q' },
    { id: 'garden', name: '꽃 정원', icon: '🌷', via: 'g' },
    { id: 'playground', name: '단짝 놀이터', icon: '🛝', via: 'g' },
    { id: 'library', name: '마을 도서관', icon: '📚', via: 'g' },
  ];
  const PLACES = [
    { id: 'home', name: '마을 광장', icon: '🏡', color: '#45b998', desc: '내가 만든 마을 구경' },
    { id: 'farm', name: '농장', icon: '🌱', color: '#6fbf3f', desc: '씨앗을 심고 거두어요' },
    { id: 'market', name: '시장', icon: '🧺', color: '#f0a020', desc: '거둔 것을 팔아요' },
    { id: 'bank', name: '저금통', icon: '🐷', color: '#ff7fa8', desc: '모아서 마을을 지어요' },
    { id: 'jobs', name: '마을 일', icon: '🔨', color: '#38b6e8', desc: '우물과 분수대 만들기' },
    { id: 'card', name: '자랑 카드', icon: '🏅', color: '#8a6fe8', desc: '엄마 아빠에게 보여 줘요' },
  ];
  const NUM = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
  const batchim = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };
  const eul = (w) => w + (batchim(w) ? '을' : '를');
  const iga = (w) => w + (batchim(w) ? '이' : '가');
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const say = (t) => api.speak([t], { rate: 0.85 });

  // ── 저장 ──────────────────────────────────────────────────
  // save.coins: 코인. save.town = { plots:[{c:작물,d:심은 날}|null ×4], bag:{작물:개수}, bank:{goal,saved}, built:[지은 것],
  //   quests:{일:끝낸 횟수}, stat:{harvest:{작물:개수}, sold, earned, words:{낱말:1}}, seen }
  function T() {
    const sv = api.save();
    if (typeof sv.coins !== 'number' || !(sv.coins >= 0)) sv.coins = START_COINS;
    if (!sv.town || typeof sv.town !== 'object') sv.town = {};
    const t = sv.town;
    if (!Array.isArray(t.plots)) t.plots = [];
    while (t.plots.length < PLOTS) t.plots.push(null);
    ['bag', 'bank', 'quests', 'stat'].forEach((k) => { if (!t[k] || typeof t[k] !== 'object') t[k] = {}; });
    if (!Array.isArray(t.built)) t.built = [];
    if (!t.stat.harvest) t.stat.harvest = {};
    if (!t.stat.words) t.stat.words = {};
    if (!(t.bank.saved >= 0)) t.bank.saved = 0;
    return t;
  }
  const coins = () => { T(); return api.save().coins; };
  const addCoins = (n) => { T(); api.save().coins = Math.max(0, Math.round(api.save().coins + n)); };
  const dayNo = (s) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
  const grown = (p) => Math.max(0, dayNo(api.today()) - dayNo(p.d));
  const ripe = (p) => grown(p) >= crop(p.c).days;
  const bagCount = () => Object.values(T().bag).reduce((a, b) => a + b, 0);
  const hasBuilt = (id) => id === 'house' || T().built.includes(id);
  const learned = (w) => { T().stat.words[w] = 1; };

  // 오늘 값: 날짜와 작물로 정한다
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function todayPrice(c) {
    const m = MOVES[hash(`${api.today()}|${c.id}`) % MOVES.length];
    return { price: Math.max(1, Math.round(c.price * m.k)), dir: m.dir, why: m.why };
  }
  /** 가진 것이 하나도 없어 씨앗을 못 살 때는 당근 씨앗을 그냥 준다 — 언제든 다시 시작할 수 있게 */
  const broke = () => { const t = T(); return coins() + t.bank.saved < CHEAPEST && !bagCount() && !t.plots.some(Boolean); };

  // ── 화면 ──────────────────────────────────────────────────
  let view = 'home', run = 0, cur = null; // cur: 지금 하는 마을 일 { q, i }
  const later = (ms, fn) => { const r = run; setTimeout(() => { if (r === run) fn(); }, ms); };
  const body = () => $('#townBody');
  function hud() {
    const pl = PLACES.find((p) => p.id === view);
    $('#townTitle').textContent = view === 'quest' && cur ? cur.q.name : pl ? `${pl.icon} ${pl.name}` : '';
    $('#townCoins').textContent = coins();
    $('#townStars').textContent = api.save().stars;
  }
  function show(v, arg) {
    run++; api.hush();
    view = v;
    const b = body();
    b.className = `town-body v-${v}`;
    b.scrollTop = 0;
    ({ home: drawHome, farm: drawFarm, market: drawMarket, bank: drawBank, jobs: drawJobs, quest: drawQuest, card: drawCard })[v](arg);
    hud();
  }
  const banner = (img, text) => `<div class="vl-banner" style="background-image:url(assets/village/${img}.webp)"><p>${text}</p></div>`;

  // 마을 광장
  function drawHome() {
    const t = T();
    const sites = SITES.map((s) => (hasBuilt(s.id)
      ? `<div class="vl-site on"><span class="vl-site-pic">${s.icon}</span><b>${s.name}</b></div>`
      : `<button class="vl-site" data-vgo="${s.via === 'q' ? 'jobs' : 'bank'}"><span class="vl-site-pic">?</span><b>${s.name}</b><em>${s.via === 'q' ? '마을 일로 지어요' : '저금으로 지어요'}</em></button>`)).join('');
    const places = PLACES.filter((p) => p.id !== 'home').map((p) => `<button class="vl-place" data-vgo="${p.id}" style="--pc:${p.color}"><i>${p.icon}</i><b>${p.name}</b></button>`).join('');
    const n = SITES.filter((s) => hasBuilt(s.id)).length;
    body().innerHTML = `${banner('village', `내가 만든 마을 · ${n}/${SITES.length}`)}
      <div class="vl-sites">${sites}</div>
      <div class="vl-places">${places}</div>`;
    if (!t.seen) { t.seen = 1; api.persist(); later(400, () => say(`어서 와요, 친구! 여기는 친구가 만들어 갈 마을이에요. 농장에서 씨앗을 심어 볼까요? 선물로 코인 ${START_COINS}개를 줄게요.`)); }
  }

  // 농장
  function plotHtml(p, i) {
    if (!p) return `<button class="vl-plot empty" data-plot="${i}"><span class="vl-plot-pic">＋</span><b>씨앗 심기</b></button>`;
    const c = crop(p.c), g = grown(p);
    if (g >= c.days) return `<button class="vl-plot ripe" data-plot="${i}"><span class="vl-plot-pic">${c.icon}</span><b>다 자랐어요!</b></button>`;
    const left = c.days - g;
    return `<button class="vl-plot grow" data-plot="${i}"><span class="vl-plot-pic">${g * 2 >= c.days ? '🌿' : '🌱'}</span><b>${c.name}</b><em>${left === 1 ? '내일' : `${left}밤 자면`} 다 자라요</em></button>`;
  }
  function drawFarm() {
    const t = T();
    body().innerHTML = `${banner('farm', '씨앗을 심으면 날마다 자라요. 오래 안 와도 시들지 않아요.')}
      <div class="vl-plots">${t.plots.map(plotHtml).join('')}</div>
      <div class="vl-row"><span class="vl-chip">🧺 바구니 ${CROPS.filter((c) => t.bag[c.id]).map((c) => `${c.icon}${t.bag[c.id]}`).join(' ') || '비었어요'}</span>
        <button class="big-btn small go" data-vgo="market">시장에 가요 ▶</button></div>`;
  }
  function tapPlot(i) {
    const t = T(), p = t.plots[i];
    if (!p) return seedSheet(i);
    const c = crop(p.c);
    if (!ripe(p)) { S().sfx('pop'); const left = c.days - grown(p); return say(`${iga(c.name)} 자라고 있어요. ${left === 1 ? '내일이면' : `${NUM[left]} 밤 자면`} 다 자라요.`); }
    harvest(i);
  }
  function seedSheet(i) {
    const free = broke();
    S().sfx('tap');
    const cards = CROPS.map((c) => {
      const gift = free && c.seed === CHEAPEST, can = gift || coins() >= c.seed;
      return `<button class="vl-seed${can ? '' : ' off'}" data-seed="${c.id}"><i>${c.icon}</i><b>${c.name}</b><small>${c.days}밤 · ${c.n}개</small><em>${gift ? '선물이에요!' : `🪙 ${c.seed}`}</em></button>`;
    }).join('');
    overlay(`<h2>어떤 씨앗을 심을까요?</h2>${free ? '<p class="vl-sub">코인이 없어도 괜찮아요. 당근 씨앗을 선물로 줄게요.</p>' : ''}<div class="vl-seeds">${cards}</div>`, (e) => {
      const b = e.target.closest('[data-seed]');
      if (!b) return;
      const c = crop(b.dataset.seed), gift = free && c.seed === CHEAPEST;
      if (!gift && coins() < c.seed) { S().sfx('nope'); FX().shake(b); return say(`코인이 ${c.seed - coins()}개 더 있어야 해요. 거둔 것을 시장에 팔면 코인이 생겨요.`); }
      S().sfx('good');
      // 배우는 단계: 그 작물의 이름을 글자로 고른다 (건너뛸 수 없다)
      pick({
        pic: c.icon, title: `${c.name} 씨앗을 심어요`, ask: `어느 글자가 ${c.name}일까요?`, voice: `${c.name}. 어느 글자가 ${c.name}일까요?`,
        choices: shuffle([c.name, ...shuffle(CROPS.filter((x) => x.id !== c.id)).slice(0, 2).map((x) => x.name)]), ok: c.name,
        hint: (w) => `그건 ${w}${batchim(w) ? '이에요' : '예요'}. ${c.name} 글자를 다시 찾아볼까요?`,
        done: () => {
          if (!gift) addCoins(-c.seed);
          T().plots[i] = { c: c.id, d: api.today() };
          learned(c.name);
          api.persist();
          closeOverlay(); drawFarm(); hud();
          S().sfx('magic');
          FX().burstAt($(`[data-plot="${i}"]`), { n: 10, spread: 90 });
          say(`${eul(c.name)} 심었어요! ${c.days === 1 ? '내일' : `${NUM[c.days]} 밤 자고`} 다시 와서 거두어요.`);
        },
      });
    });
  }
  function harvest(i) {
    const t = T(), c = crop(t.plots[i].c);
    S().sfx('good');
    // 배우는 단계: 몇 개인지 센다
    const wrong = shuffle([c.n - 2, c.n - 1, c.n + 1, c.n + 2].filter((n) => n > 0)).slice(0, 2);
    pick({
      title: `${c.name}${batchim(c.name) ? '을' : '를'} 거두어요`, ask: '모두 몇 개일까요?', voice: `${iga(c.name)} 다 자랐어요! 모두 몇 개일까요?`,
      items: Array.from({ length: c.n }, () => c.icon), choices: shuffle([c.n, ...wrong]).map(String), ok: String(c.n), num: true,
      hint: () => '같이 세어 볼까요?', count: c.n,
      done: () => {
        t.plots[i] = null;
        t.bag[c.id] = (t.bag[c.id] || 0) + c.n;
        t.stat.harvest[c.id] = (t.stat.harvest[c.id] || 0) + c.n;
        api.persist();
        closeOverlay(); drawFarm(); hud();
        S().sfx('win'); api.confetti(20);
        say(`${c.name} ${NUM[c.n]} 개를 거두었어요! 시장에 가서 팔아 볼까요?`);
      },
    });
  }

  // 시장
  function drawMarket() {
    const t = T(), have = CROPS.filter((c) => t.bag[c.id]);
    const rows = have.map((c) => {
      const p = todayPrice(c), n = t.bag[c.id];
      return `<div class="vl-stall"><div class="vl-stall-top"><span class="vl-stall-pic">${c.icon}</span><b>${c.name} ${n}개</b></div>
        <p class="vl-why ${p.dir}">${p.dir === 'up' ? '▲' : p.dir === 'down' ? '▼' : '●'} 오늘은 한 개에 🪙 ${p.price} — ${p.why}</p>
        <div class="vl-sell"><button class="big-btn small go" data-sell="${c.id}" data-to="market">시장에 팔기 🪙 ${p.price * n}</button>
          <button class="big-btn small ghost" data-sell="${c.id}" data-to="bakery">빵집에 보내기 🪙 ${c.price * n}</button></div></div>`;
    }).join('');
    body().innerHTML = `${banner('market', '시장 값은 날마다 달라져요. 빵집은 늘 같은 값으로 사 줘요.')}
      ${rows ? `<div class="vl-stalls">${rows}</div>` : `<div class="vl-empty"><i>🧺</i><p>팔 것이 아직 없어요.<br>농장에서 씨앗을 심고 거두어 와요.</p><button class="big-btn small go" data-vgo="farm">농장에 가요 ▶</button></div>`}`;
    if (have.length) { const c = have[0], p = todayPrice(c); later(400, () => say(`오늘 ${c.name} 값은 한 개에 ${p.price}코인이에요. ${p.why}.`)); }
  }
  function sell(id, to, btn) {
    const t = T(), c = crop(id), n = t.bag[id] || 0;
    if (!n) return;
    const each = to === 'bakery' ? c.price : todayPrice(c).price, got = each * n;
    delete t.bag[id];
    addCoins(got);
    t.stat.sold = (t.stat.sold || 0) + n;
    t.stat.earned = (t.stat.earned || 0) + got;
    api.persist();
    S().sfx('coin');
    FX().fly('🪙', btn, $('#town .coin-pill'), { size: 34, arc: 90, dur: 600 }).then(() => { S().sfx('buy'); hud(); });
    drawMarket();
    say(`${c.name} ${NUM[n] || n} 개를 ${to === 'bakery' ? '빵집에 보내고' : '시장에 팔아서'} ${got}코인을 받았어요.`);
  }

  // 저금통
  function drawBank() {
    const t = T(), left = GOALS.filter((g) => !hasBuilt(g.id));
    if (!left.some((g) => g.id === t.bank.goal)) t.bank.goal = left.length ? left[0].id : null;
    const g = GOALS.find((x) => x.id === t.bank.goal), saved = t.bank.saved, c = coins();
    const goals = GOALS.map((x) => `<button class="vl-goal${x.id === t.bank.goal ? ' on' : ''}${hasBuilt(x.id) ? ' built' : ''}" data-goal="${x.id}"><i>${x.icon}</i><b>${x.name}</b><em>${hasBuilt(x.id) ? '다 지었어요' : `🪙 ${x.cost}`}</em></button>`).join('');
    const amt = (list, max) => list.filter((n) => n <= max).map((n) => `<button class="vl-amt" data-n="${n}">${n}</button>`).join('') + (max > 0 ? `<button class="vl-amt" data-n="${max}">모두</button>` : '');
    const full = g && saved >= g.cost;
    body().innerHTML = `${banner('bank', '갖고 싶은 것을 정하고 조금씩 모아요. 넣고 빼는 것은 언제든 괜찮아요.')}
      <div class="vl-goals">${goals}</div>
      ${g ? `<div class="vl-pig"><div class="vl-pig-top"><span class="vl-pig-pic">🐷</span><div class="vl-pig-txt"><b>${g.icon} ${g.name}까지</b><span class="vl-bar"><i style="width:${Math.min(100, (saved / g.cost) * 100)}%"></i></span><em>🪙 ${saved} / ${g.cost}</em></div></div>
        ${full ? `<button class="big-btn go" data-build="${g.id}">다 모았어요! ${g.name} 짓기</button>` : ''}
        <div class="vl-io"><div><small>넣기 (가진 코인 ${c})</small><div class="vl-amts" data-io="in">${amt([10, 50, 100], c) || '<span class="vl-none">넣을 코인이 없어요</span>'}</div></div>
          <div><small>빼기 (저금 ${saved})</small><div class="vl-amts" data-io="out">${amt([10, 50, 100], saved) || '<span class="vl-none">저금한 코인이 없어요</span>'}</div></div></div></div>`
    : '<div class="vl-empty"><i>🎉</i><p>정한 것을 모두 지었어요!<br>저금한 코인은 언제든 뺄 수 있어요.</p></div>'}`;
  }
  function bankMove(dir, n, btn) {
    const t = T();
    if (dir === 'in') { n = Math.min(n, coins()); if (n <= 0) return; addCoins(-n); t.bank.saved += n; } else { n = Math.min(n, t.bank.saved); if (n <= 0) return; t.bank.saved -= n; addCoins(n); }
    api.persist();
    S().sfx('coin');
    const g = GOALS.find((x) => x.id === t.bank.goal);
    drawBank(); hud();
    FX().burstAt($('.vl-pig-pic'), { n: 6, spread: 60 });
    if (dir === 'in' && g) say(t.bank.saved >= g.cost ? `다 모았어요! 이제 ${eul(g.name)} 지을 수 있어요.` : `${n}코인을 넣었어요. ${g.name}까지 ${g.cost - t.bank.saved}코인 남았어요.`);
    else if (dir === 'out') say(`${n}코인을 뺐어요. 필요할 때 쓰는 것도 좋은 생각이에요.`);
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
    const t = T();
    body().innerHTML = `${banner('village', '마을 사람들을 도와 필요한 것을 만들어요.')}
      <div class="vl-jobs">${QUESTS.map((q) => `<button class="vl-job${t.quests[q.id] ? ' done' : ''}" data-quest="${q.id}"><span class="vl-job-pic">${q.icon}</span><b>${q.name}</b>
        <em>${t.quests[q.id] ? '✅ 만들었어요 · 다시 해 보기' : `처음 만들면 ⭐ ${QUEST_STARS}`}</em></button>`).join('')}</div>`;
  }
  function drawQuest(id) {
    if (id) cur = { q: quest(id), i: -1 };
    const q = cur.q;
    if (cur.i < 0) {
      body().innerHTML = `<div class="vl-talk"><span class="vl-npc">${q.npc}</span><p>${q.ask}</p><button class="big-btn go" data-next>좋아요, 도울게요!</button></div>`;
      later(350, () => say(q.ask));
      return;
    }
    const st = q.steps[cur.i];
    const dots = q.steps.map((s, i) => `<i class="${i < cur.i ? 'ok' : i === cur.i ? 'now' : ''}"></i>`).join('');
    const b = body();
    const next = () => { S().sfx('letter'); FX().burstAt(b.querySelector('.vl-step'), { n: 12, spread: 140 }); later(1100, () => { cur.i++; if (cur.i >= q.steps.length) questDone(); else drawQuest(); }); };
    if (st.t === 'word') {
      b.innerHTML = `<div class="vl-step"><div class="vl-dots">${dots}</div><button class="vl-hear" data-hear aria-label="다시 듣기"><span class="vl-step-pic">${st.pic}</span><i>🔊</i></button><p>${st.ask}</p>
        <div class="vl-choices">${shuffle([st.word, ...st.others]).map((w) => `<button class="vl-choice" data-w="${w}">${w}</button>`).join('')}</div></div>`;
      later(350, () => say(st.word));
      b.querySelector('.vl-step').onclick = (e) => {
        if (e.target.closest('[data-hear]')) { S().sfx('tap'); return say(st.word); }
        const c = e.target.closest('[data-w]');
        if (!c || b.querySelector('.vl-choice.ok')) return;
        if (c.dataset.w === st.word) { c.classList.add('ok'); learned(st.word); say(`맞아요, ${st.word}!`); next(); } else { c.classList.add('no'); S().sfx('nope'); FX().shake(c); say(`다시 들어 봐요. ${st.word}.`); }
      };
    } else if (st.t === 'gather') {
      let n = 0;
      b.innerHTML = `<div class="vl-step"><div class="vl-dots">${dots}</div><p>${st.ask}</p>
        <div class="vl-basket"><b id="vlCount">0</b><span>/ ${st.n}개</span></div>
        <div class="vl-pool">${Array.from({ length: st.pool }, (_, i) => `<button class="vl-rock" data-r="${i}">${st.icon}</button>`).join('')}</div>
        <button class="big-btn go" data-ok>다 모았어요!</button></div>`;
      later(350, () => say(st.ask));
      b.querySelector('.vl-step').onclick = (e) => {
        const r = e.target.closest('[data-r]');
        if (r) { const on = r.classList.toggle('in'); n += on ? 1 : -1; S().sfx(on ? 'pop' : 'tap'); $('#vlCount').textContent = n; if (on && n <= 10) say(NUM[n]); return; }
        if (!e.target.closest('[data-ok]') || b.querySelector('.vl-step.fin')) return;
        if (n === st.n) { b.querySelector('.vl-step').classList.add('fin'); say(`${NUM[st.n]} 개! 딱 맞아요.`); next(); } else { S().sfx('nope'); FX().shake($('.vl-basket')); say(n === 0 ? `아직 하나도 없어요. ${st.name}을 눌러서 모아요.` : n < st.n ? `지금은 ${NUM[n]} 개예요. ${st.n - n}개 더 모아요.` : `지금은 ${NUM[n] || n} 개예요. ${n - st.n}개를 다시 내려놓아요.`); }
      };
    } else if (st.t === 'order') {
      let k = 0;
      const cards = shuffle(st.cards.map((c, i) => ({ c, i })));
      b.innerHTML = `<div class="vl-step"><div class="vl-dots">${dots}</div><p>${st.ask}</p>
        <div class="vl-order">${cards.map((x) => `<button class="vl-card" data-o="${x.i}"><i>${x.c[0]}</i><b>${x.c[1]}</b><u></u></button>`).join('')}</div></div>`;
      later(350, () => say(st.ask));
      b.querySelector('.vl-step').onclick = (e) => {
        const c = e.target.closest('[data-o]');
        if (!c || c.classList.contains('ok')) return;
        if (+c.dataset.o === k) { c.classList.add('ok'); c.querySelector('u').textContent = k + 1; S().sfx('good'); say(st.cards[k][1]); k++; if (k === st.cards.length) next(); } else { S().sfx('nope'); FX().shake(c); say(k === 0 ? '무엇을 가장 먼저 할까요? 다시 생각해 봐요.' : '그건 조금 뒤에 해요. 그다음에는 무엇을 할까요?'); }
      };
    } else if (st.t === 'shape') {
      const SH = { circle: '<circle cx="32" cy="32" r="24"/>', tri: '<path d="M32 8 58 54H6z"/>', square: '<rect x="9" y="9" width="46" height="46" rx="4"/>' };
      b.innerHTML = `<div class="vl-step"><div class="vl-dots">${dots}</div><p>${st.ask}</p>
        <div class="vl-choices">${shuffle(st.shapes).map(([id, name]) => `<button class="vl-choice shape" data-s="${id}" aria-label="${name}"><svg viewBox="0 0 64 64">${SH[id]}</svg></button>`).join('')}</div></div>`;
      later(350, () => say(st.ask));
      b.querySelector('.vl-step').onclick = (e) => {
        const c = e.target.closest('[data-s]');
        if (!c || b.querySelector('.vl-choice.ok')) return;
        const name = st.shapes.find((s) => s[0] === c.dataset.s)[1];
        if (c.dataset.s === st.ok) { c.classList.add('ok'); say(`맞아요, ${name}!`); next(); } else { c.classList.add('no'); S().sfx('nope'); FX().shake(c); say(`그건 ${name}예요. 동그란 모양을 찾아봐요.`); }
      };
    }
  }
  function questDone() {
    const t = T(), q = cur.q, first = !t.quests[q.id];
    t.quests[q.id] = (t.quests[q.id] || 0) + 1;
    if (!t.built.includes(q.id)) t.built.push(q.id);
    if (first) api.save().stars += QUEST_STARS; // 별은 처음 한 번만
    api.persist();
    S().sfx('fanfare'); api.confetti(40);
    body().innerHTML = `<div class="vl-talk"><span class="vl-built">${q.icon}</span><span class="vl-npc small">${q.npc}</span><p>${q.done}</p>
      ${first ? `<p class="vl-prize">⭐ 별 ${QUEST_STARS}개를 받았어요!</p>` : '<p class="vl-sub">다시 해도 참 잘했어요!</p>'}
      <button class="big-btn go" data-vgo="home">마을에서 볼래요 ▶</button></div>`;
    hud();
    if (first) later(500, () => FX().starsTo(body().querySelector('.vl-built'), $('#town .star-pill:not(.coin-pill)'), 6, () => S().sfx('coin')));
    later(300, () => say(q.done));
  }

  // 자랑 카드
  function facts() {
    const t = T();
    return {
      built: SITES.filter((s) => s.id !== 'house' && hasBuilt(s.id)),
      harvest: CROPS.filter((c) => t.stat.harvest[c.id]).map((c) => ({ c, n: t.stat.harvest[c.id] })),
      words: Object.keys(t.stat.words), earned: t.stat.earned || 0, saved: t.bank.saved,
    };
  }
  function drawCard() {
    const f = facts(), name = api.name ? api.name() : '';
    const none = '<span class="vl-none">아직 없어요</span>';
    body().innerHTML = `<div class="vl-brag"><h2>🏅 ${name ? `${name}의 ` : ''}마을 자랑 카드</h2>
      <dl>
        <dt>내가 만든 것</dt><dd>${f.built.map((s) => `<span class="vl-tag">${s.icon}<b>${s.name}</b></span>`).join('') || none}</dd>
        <dt>내가 기른 것</dt><dd>${f.harvest.map((h) => `<span class="vl-tag">${h.c.icon}<b>${h.c.name} ${h.n}개</b></span>`).join('') || none}</dd>
        <dt>내가 배운 낱말</dt><dd>${f.words.map((w) => `<span class="vl-tag word"><b>${w}</b></span>`).join('') || none}</dd>
        <dt>팔아서 번 코인 · 저금</dt><dd><span class="vl-tag"><b>🪙 ${f.earned}</b></span><span class="vl-tag"><b>🐷 ${f.saved}</b></span></dd>
      </dl>
      <div class="vl-askme"><b>엄마 아빠, 이렇게 물어봐 주세요</b><p>· 오늘 마을에 무엇을 만들었니?<br>· 씨앗값보다 더 많이 벌었니?<br>· 모은 코인으로 무엇을 짓고 싶니?</p></div></div>`;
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
    overlay(`<h2>${o.title}</h2>${o.pic ? `<span class="vl-step-pic">${o.pic}</span>` : ''}${o.items ? `<div class="vl-items">${o.items.map((x) => `<i>${x}</i>`).join('')}</div>` : ''}
      <p>${o.ask}</p><div class="vl-choices">${o.choices.map((w) => `<button class="vl-choice${o.num ? ' num' : ''}" data-w="${w}">${w}</button>`).join('')}</div>`, (e) => {
      const c = e.target.closest('[data-w]');
      if (!c || $('#town .vl-over .vl-choice.ok')) return;
      if (c.dataset.w === o.ok) { c.classList.add('ok'); S().sfx('letter'); later(700, o.done); return; }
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

  // ── 대기실 ────────────────────────────────────────────────
  function cards() {
    const t = T();
    const note = {
      home: `${SITES.filter((s) => hasBuilt(s.id)).length}/${SITES.length} 지었어요`,
      farm: t.plots.some((p) => p && ripe(p)) ? '다 자란 것이 있어요!' : `${t.plots.filter(Boolean).length}칸에 심었어요`,
      market: bagCount() ? `팔 것 ${bagCount()}개` : '팔 것이 없어요',
      bank: `🐷 ${t.bank.saved}`,
      jobs: `${QUESTS.filter((q) => t.quests[q.id]).length}/${QUESTS.length} 만들었어요`,
      card: '보여 주고 자랑해요',
    };
    return PLACES.map((p) => `<button class="mode-card town-card" data-town="${p.id}" style="--mc:${p.color}">
        <span class="mc-icon">${p.icon}</span><b>${p.name}</b><small>${p.desc}</small><em>${note[p.id]}</em>
        ${p.id === 'farm' && t.plots.some((x) => x && ripe(x)) ? '<span class="mc-alert">!</span>' : ''}
      </button>`).join('');
  }
  function summary() {
    const f = facts();
    return `지은 것 ${f.built.length}/${SITES.length - 1} · 거둔 것 ${f.harvest.reduce((a, h) => a + h.n, 0)}개 · 코인 ${coins()} · 저금 ${f.saved} · 배운 낱말 ${f.words.length}개`;
  }

  let want = 'home';
  function open(v) { want = PLACES.some((p) => p.id === v) ? v : 'home'; api.go('town'); }
  function enter() { T(); show(want); want = 'home'; }
  function stop() { run++; closeOverlay(); cur = null; }
  function back() {
    S().sfx('tap'); api.hush();
    if ($('#town .vl-over')) { run++; return closeOverlay(); }
    if (view === 'quest') return show('jobs');
    if (view !== 'home') return show('home');
    api.go('modes');
  }
  function init(a) {
    api = a;
    $('#townBack').addEventListener('click', back);
    $('#townBody').addEventListener('click', (e) => {
      const t = e.target;
      const g = t.closest('[data-vgo]');
      if (g) { S().sfx('tap'); return show(g.dataset.vgo); }
      const p = t.closest('[data-plot]');
      if (p) return tapPlot(+p.dataset.plot);
      const s = t.closest('[data-sell]');
      if (s) return sell(s.dataset.sell, s.dataset.to, s);
      const gl = t.closest('[data-goal]');
      if (gl) { if (hasBuilt(gl.dataset.goal)) return S().sfx('pop'); S().sfx('tap'); T().bank.goal = gl.dataset.goal; api.persist(); const x = GOALS.find((y) => y.id === gl.dataset.goal); drawBank(); return say(`${eul(x.name)} 지으려면 ${x.cost}코인을 모아요.`); }
      const am = t.closest('[data-n]');
      if (am) return bankMove(am.closest('[data-io]').dataset.io, +am.dataset.n, am);
      const bd = t.closest('[data-build]');
      if (bd) return build(bd.dataset.build);
      const q = t.closest('[data-quest]');
      if (q) { S().sfx('good'); return show('quest', q.dataset.quest); }
      if (t.closest('[data-next]')) { S().sfx('good'); run++; api.hush(); cur.i = 0; drawQuest(); }
    });
  }

  window.Village = { init, open, enter, stop, cards, summary, CROPS, GOALS, QUESTS, todayPrice, get view() { return view; } };
})();
