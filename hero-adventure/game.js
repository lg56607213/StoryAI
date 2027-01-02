/* 히어로 탐험대 — 아이 얼굴을 한 주인공이 월드를 걸으며 친구를 돕는다.
   모드 4개(한글·영어·역사·여행) × 단계별 월드. 월드는 직접 조작하는 횡스크롤이고,
   친구를 도우려면 글자를 따라 쓰거나(한글·영어), 문장을 만들거나(영어), 문제를 푼다(역사·여행).
   콘텐츠는 content.js, 배경 그림은 art.js 에 있다. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const H = window.Hero, S = window.Sound, FX = window.FX, CONTENT = window.CONTENT, Pet = window.Pet, Study = window.Study;
  const KEY = 'hero-adventure-v1';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // StoryAI 와 같은 단짝 친구들 (주제별 안내 친구). 이름·종류·자기소개는 story.js 의 PALS 에 있다.
  const MASCOTS = {
    byeol: { img: 'mascots/byeol.jpg', face: [258, 198, 108] },
    buri: { img: 'mascots/buri.jpg', face: [283, 200, 118] },
    choco: { img: 'mascots/choco.jpg', face: [256, 168, 92] },
    kkamnyang: { img: 'mascots/kkamnyang.jpg', face: [260, 182, 100] },
    pado: { img: 'mascots/pado.jpg', face: [290, 192, 100] },
  };
  const PALS = window.PALS || {};
  Object.keys(MASCOTS).forEach((id) => Object.assign(MASCOTS[id], PALS[id]));
  const THEME_ICON = { forest: '🌳', sea: '🐠', meadow: '🐮', dino: '🦖', jungle: '🌴', beach: '🏴‍☠️', castle: '🏰', space: '🚀', snow: '🏔️', hanok: '🏯', city: '🏙️', desert: '🐪' };
  const WORLD_ICON = { k1: '🗿', k2: '👑', k3: '🛕', k4: '🏺', k5: '📜', k6: '🇰🇷', t1: '🌏', t2: '🗼', t3: '🗽', t4: '🐪', t5: '🐧', t6: '🗺️' };
  const TASK_BTN = { trace: '✏️ 써서 만들기', traceEn: '✏️ 영어로 쓰기', arrange: '💬 문장 만들기', quiz: '🤔 문제 풀기' };
  const PRAISE = ['참 잘했어!', '멋져!', '최고야!', '와, 반듯해!', '굉장해!', '대단해!'];
  // 별 벌이: 친구 한 명을 돕는 한 판에 20개쯤 모이게 한다 — 글자 하나를 쓰면 5개, 줍는 별은 하나씩(한 판에 pick 개까지)
  const STAR = { letter: 5, en: 2, again: 2, task: 10, pick: 10, mapAll: 3, storyAgain: 5, attend: 10 };
  const ATTEND = '오늘도 와 줘서 고마워요! 출석 선물로 별 열 개를 받았어요.'; // STAR.attend 를 바꾸면 이 말도 고쳐 녹음한다
  const WORLD_W = 2.6;

  // 그림(assets/index.js)이 있으면 그림을, 없으면 이모지·코드 그림을 쓴다
  const A = Object.assign({ bg: {}, mob: {}, misc: {}, npc: {}, item: {} }, window.ASSETS || {});
  const imgTag = (src, cls = 'em-img') => `<img class="${cls}" src="${src}" alt="" draggable="false">`;
  const itemArt = (q, cls) => (A.item[q.id] ? imgTag(A.item[q.id], cls) : em(q.item));
  const npcArt = (q, cls) => (A.npc[q.id] ? imgTag(A.npc[q.id], cls) : q.icon);
  // 이야기 1화 그림(assets/ep1/index.js). 그림이 없는 것은 코드 그림·이모지로 대신한다.
  const EP = window.EP1_ART || {};
  // 계정(account.js). 사진으로 그린 내 캐릭터 그림(save.art)은 계정에 보관되어 로그인했을 때만 볼 수 있다.
  // STOCK 은 게임에 든 기본 그림 그대로이고, EP 의 주인공·이야기 그림은 지금 캐릭터의 것으로 바뀐다(applyArt).
  const AC = window.Account || { state: 'none', ready: Promise.resolve() };
  const STOCK = Object.assign({}, EP);
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const hasArt = (s) => !!(s && s.art && s.art.hero_down_0);
  // 게스트(로그인 없이 둘러보기): GUEST_LOGIN 계정의 캐릭터 그림으로 이야기 모험 1화, 한글 자음·모음·기초 한글, 영어 기초, 단짝 키우기만 한다.
  // 게스트 진행은 이 기기의 `${KEY}:guest` 에만 두고 계정에는 올리지 않는다(roster.ids 에 넣지 않는다).
  let GUEST = false, guestPrev = '';
  const GUEST_ID = 'guest', GUEST_OK = ['title', 'modes', 'study', 'swrite', 'english', 'pet', 'write', 'cut', 'rpg', 'care'], GUEST_STUDY = ['jaum', 'moum', 'gana'], GUEST_EN = ['base', 'review'];
  const custom = (s) => hasArt(s) && (AC.state === 'in' || AC.state === 'wait' || !!s.guest);
  const artOf = (s) => (custom(s) ? s.art : STOCK);
  // 옷장: 주인공 그림을 통째로 갈아입힌다 (그림은 tools/ep1_art.py 의 hero_suit_<옷>)
  const SUITS = [
    { id: 'hero', name: '히어로', price: 0 }, { id: 'rabbit', name: '토끼 잠옷', price: 200 }, { id: 'dino', name: '공룡 옷', price: 250 }, { id: 'sport', name: '운동복', price: 250 },
    { id: 'chef', name: '요리사', price: 300 }, { id: 'fire', name: '소방관', price: 300 }, { id: 'pirate', name: '해적 선장', price: 300 },
    { id: 'hanbok', name: '한복', price: 350 }, { id: 'wizard', name: '마법사', price: 350 }, { id: 'space', name: '우주 비행사', price: 400 },
    { id: 'knight', name: '기사', price: 450 }, { id: 'king', name: '임금님', price: 500 },
  ].filter((c) => c.id === 'hero' || EP[`hero_suit_${c.id}`]);
  const suitArt = (id, s) => { const a = artOf(s); return (id !== 'hero' && a[`hero_suit_${id}`]) || a.hero_down_0; };
  /** 주인공 그림(지금 입은 옷, 또는 suit). 그림이 없으면 예전 인형 그림. */
  const heroPic = (s, suit) => {
    const a = suitArt(suit || (s && s.suit) || 'hero', s);
    return a ? imgTag(a.src, 'hero-art') : H.svg((s && s.hero) || { outfit: 0, hair: 2, hairColor: 0, skin: 0 });
  };
  const artSrc = (id) => (EP[id] ? EP[id].src : window.RPGArt.url(id));
  // 이야기에 나오는 물건 그림말을 그린 그림으로 바꾼다 (그림이 없으면 그림말 그대로)
  const EM_ART = Object.assign({ '🎒': 'prop_item_bag', '🧴': 'prop_item_medicine', '🩹': 'prop_item_bandage', '🐰': 'npc_rabbit' }, window.STORY_EM);
  const em = (e) => (EP[EM_ART[e]] ? `<img class="em-art" src="${EP[EM_ART[e]].src}" alt="${e}" draggable="false">` : e);
  const RPG = window.RPG;
  const EN = window.EnBoot; // 영어 쪽 문지기(en_boot.js) — 큰 것은 필요할 때 받아 온다

  // 이야기로 하는 모드(story.js)가 앞에 온다. 화(장)마다 장면을 차례로 진행한다.
  const TALES = [
    { id: 'story', name: '이야기 모험', icon: '📖', color: '#ff8a3a', unit: '화', desc: '주인공이 되어 동화 속으로!', worlds: window.STORY || [] },
    { id: 'storyen', name: '영어 이야기', icon: '🔤', color: '#3f9fdc', unit: '화', desc: '이야기 속에서 영어 낱말을!', worlds: window.STORY_EN || [] },
    { id: 'math', name: '수학 탐험', icon: '🔢', color: '#8a6cf0', unit: '장', desc: '덧셈·뺄셈·곱셈·나눗셈', anyOrder: true, worlds: window.STORY_MATH || [] }, // 넷 중 하고 싶은 것부터 고른다
    { id: 'history', name: '역사 탐험', icon: '🏯', color: '#e2a312', unit: '시대', desc: '포탈을 타고 옛날 우리나라로!', worlds: window.STORY_HIST || [] },
    { id: 'travel', name: '세계 여행', icon: '✈️', color: '#45b998', unit: '나라', desc: '비행기를 타고 세계 여러 나라로!', anyOrder: true, worlds: window.STORY_TRIP || [] }, // 가고 싶은 나라부터 고른다
  ];
  TALES.forEach((m) => m.worlds.forEach((c) => { c.mode = m.id; c.tale = true; c.quests = []; }));
  const HIDDEN = ['hangul', 'english', 'history', 'travel']; // 이야기 모드로 바꿔서 대기실에서 뺀 옛 퀴즈 모드 (모아 둔 스티커는 도감에 남는다)
  const LEARN_MODES = CONTENT.modes.filter((m) => !HIDDEN.includes(m.id));
  const MODES = TALES.concat(LEARN_MODES);
  const WORLDS = {};
  TALES.concat(CONTENT.modes).forEach((m) => m.worlds.forEach((w, i) => { w.idx = i; w.modeObj = m; WORLDS[w.id] = w; }));

  // ── 저장 ──────────────────────────────────────────────────
  const fresh = () => ({ hero: null, pal: null, stars: 0, words: {}, muted: false, music: true, pos: {}, owned: [0], lv: 1, exp: 0, jamo: {}, prog: {}, done: {}, study: {}, mode: 'story', world: 'h1', premium: false, unlockAll: false, story: {}, bag: {}, rpg: {}, pet: null, art: {}, t: 0 });
  function normalize(s) {
    if (!Array.isArray(s.owned)) s.owned = [0];
    ['pos', 'jamo', 'prog', 'done', 'words', 'story', 'bag', 'rpg', 'art', 'study'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
    if (!s.lv) { s.lv = 1; s.exp = 0; }
    if (!Array.isArray(s.suits)) { // 예전 모자는 옷으로 바뀌었다 — 모자를 산 별은 돌려준다
      s.stars = (s.stars || 0) + s.owned.reduce((n, i) => n + ((H.HATS[i] || {}).price || 0), 0);
      s.suits = ['hero']; s.suit = 'hero';
    }
    if (!s.pet || typeof s.pet !== 'object' || !s.pet.st) s.pet = null;
    // 마을 코인은 별과 하나가 되었다(코인 1 = 별 1). 한 번만 옮긴다 — cur 가 2인 저장은 coins 가 다시 붙어 와도(옛 화면이 올린 저장) 옮기지 않는다
    if (s.cur !== 2 && (typeof s.coins === 'number' || s.town)) {
      const c = s.coins > 0 ? Math.round(s.coins) : 0;
      s.stars = (s.stars || 0) + c; s.coinsIn = c; s.cur = 2;
    }
    if (s.cur === 2) delete s.coins;
    // 예전 체험판(숲 하나) 진행을 한글 1단계로 옮긴다
    if (s.q != null) {
      s.prog.h1 = { q: Math.min(s.q, 6), step: 0 };
      if (s.q >= 6) s.done.h1 = true;
      delete s.q; delete s.step; delete s.scene; delete s.gifts;
    }
    if (!WORLDS[s.world] || WORLDS[s.world].tale) s.world = 'h1';
    if (!MODES.some((m) => m.id === s.mode)) s.mode = 'story';
    return s;
  }
  // 아이마다 캐릭터(주인공)를 따로 만들 수 있다. PKEY 에는 캐릭터 목록과 기기 설정을,
  // `${KEY}:${id}` 에는 그 캐릭터의 이름·진행·별·단짝·내 그림 주소를 둔다.
  // 로그인하면 캐릭터를 계정에도 올린다: uid 는 이 기기에 로그인한 아이디, synced 는 계정에 있는 캐릭터,
  // dirty 는 아직 못 올린 캐릭터, gone 은 계정에서도 지워야 할 캐릭터.
  const PKEY = 'hero-adventure-profiles', MAX_HEROES = 5;
  const HERO_SLOTS = 1; // 지금은 계정마다 캐릭터 한 명. 더 만드는 것은 준비 중 (예전에 여럿 만든 기기는 그대로 고를 수 있다)
  const SHARED = ['muted', 'music', 'premium', 'unlockAll']; // 캐릭터가 아니라 기기에 하나만 두는 설정
  const readJson = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  let roster = readJson(PKEY);
  if (!roster || !Array.isArray(roster.ids)) roster = { cur: '', ids: [] };
  if (!roster.shared || typeof roster.shared !== 'object') roster.shared = {};
  ['synced', 'dirty', 'gone'].forEach((k) => { if (!Array.isArray(roster[k])) roster[k] = []; });
  const readHero = (id) => normalize(Object.assign(fresh(), readJson(`${KEY}:${id}`), roster.shared));
  const blank = (hero) => normalize(Object.assign(fresh(), roster.shared, { hero: hero || null }));
  roster.ids = roster.ids.filter((id) => (readJson(`${KEY}:${id}`) || {}).hero);
  if (!roster.ids.includes(roster.cur)) roster.cur = roster.ids[0] || '';
  let save = roster.cur ? readHero(roster.cur) : blank();
  // 예전에는 저장이 하나뿐이었다 → 첫 번째 캐릭터로 옮긴다
  const legacy = readJson(KEY);
  if (!roster.ids.length && legacy && legacy.hero) {
    SHARED.forEach((k) => { if (k in legacy) roster.shared[k] = legacy[k]; });
    roster.ids = ['p1']; roster.cur = 'p1';
    save = normalize(Object.assign(fresh(), legacy));
    try {
      localStorage.removeItem(KEY);
      localStorage.setItem(`${KEY}:p1`, JSON.stringify(save));
      localStorage.setItem(PKEY, JSON.stringify(roster));
    } catch (e) { try { localStorage.setItem(KEY, JSON.stringify(legacy)); } catch (e2) { /* 무시 */ } }
  }
  const heroKey = (id) => `${KEY}:${id}`;
  const without = (list, id) => list.filter((v) => v !== id);
  const touch = (id) => { if (id !== GUEST_ID && !roster.dirty.includes(id)) roster.dirty.push(id); }; // 게스트는 계정에 올리지 않는다
  const saveRoster = () => { try { localStorage.setItem(PKEY, JSON.stringify(roster)); } catch (e) { /* 무시 */ } };
  const persist = () => {
    SHARED.forEach((k) => { roster.shared[k] = save[k]; });
    try {
      if (roster.cur && JSON.stringify(save) !== localStorage.getItem(heroKey(roster.cur))) {
        save.t = Date.now(); // 바뀐 때 — 계정의 것과 어느 쪽이 새것인지 가린다
        localStorage.setItem(heroKey(roster.cur), JSON.stringify(save));
        touch(roster.cur); syncSoon();
      }
    } catch (e) { /* 무시 */ }
    saveRoster();
  };
  const heroList = () => roster.ids.map((id) => ({ id, s: id === roster.cur ? save : readHero(id) }));
  /** 지금 캐릭터의 그림을 EP 에 얹는다. 내 그림이 없는 것은 비워 둔다(이야기 그림은 showCut 이 기본 그림을 찾아 쓴다). */
  function applyArt() {
    const a = artOf(save), mine = (k) => /^(hero|cut)_/.test(k);
    Object.keys(EP).forEach((k) => { if (mine(k)) delete EP[k]; });
    Object.keys(a).forEach((k) => { if (mine(k)) EP[k] = a[k]; });
  }
  const loadSave = () => { save = roster.cur ? readHero(roster.cur) : blank(); altLines.clear(); applyArt(); };
  function pickHero(id) {
    persist();
    if (id !== roster.cur) { roster.cur = id; loadSave(); }
    persist();
    pumpArt();
  }
  function addHero(hero) {
    persist();
    const id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    roster.ids.push(id); roster.cur = id;
    save = blank(hero); altLines.clear(); applyArt();
    persist();
  }
  function dropLocal(id) {
    roster.ids = without(roster.ids, id); roster.dirty = without(roster.dirty, id);
    try { localStorage.removeItem(heroKey(id)); } catch (e) { /* 무시 */ }
  }
  function removeHero(id) {
    dropLocal(id);
    if (roster.synced.includes(id)) { roster.synced = without(roster.synced, id); roster.gone.push(id); syncSoon(1000); }
    if (roster.cur === id) { roster.cur = roster.ids[0] || ''; loadSave(); }
    persist();
  }

  // ── 계정에 올리기 ─────────────────────────────────────────
  // 바뀐 캐릭터를 조금 모았다가(30초) 올린다. 화면을 닫을 때와 그림을 그리기 전에는 바로 올린다.
  let syncTimer = 0, syncAt = 0, syncing = null;
  function syncSoon(ms = 30000) {
    if (AC.state !== 'in') return;
    const at = Date.now() + ms;
    if (syncTimer && syncAt <= at) return;
    clearTimeout(syncTimer); syncAt = at;
    syncTimer = setTimeout(() => { syncTimer = 0; syncNow(); }, ms);
  }
  async function syncRun(keepalive) {
    for (const id of roster.gone.slice()) {
      if (AC.state !== 'in') return;
      try { await AC.delHero(id); } catch (e) { if (e.code === 'net' || e.status >= 500 || e.status === 401) continue; }
      roster.gone = without(roster.gone, id);
    }
    for (const id of roster.dirty.slice()) {
      if (AC.state !== 'in') return;
      const s = id === roster.cur ? save : readJson(heroKey(id));
      roster.dirty = without(roster.dirty, id);
      if (!roster.ids.includes(id) || !s || !s.hero) continue;
      try { await AC.putHero(id, s, keepalive); if (!roster.synced.includes(id)) roster.synced.push(id); }
      catch (e) { if (!['full', 'big', 'bad'].includes(e.code)) touch(id); } // 자리가 없으면(full) 이 기기에만 둔다
    }
  }
  function syncNow(keepalive) {
    clearTimeout(syncTimer); syncTimer = 0;
    if (AC.state !== 'in') return Promise.resolve();
    const run = (syncing || Promise.resolve()).then(() => syncRun(keepalive)).catch(() => { /* 다음에 다시 */ }).then(() => {
      saveRoster();
      if (syncing === run) { syncing = null; if (roster.dirty.length || roster.gone.length) syncSoon(60000); }
    });
    syncing = run;
    return run;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && (roster.dirty.length || roster.gone.length)) syncNow(true); });
  S.setMuted(save.muted); S.setMusic(save.music !== false);

  const world = () => WORLDS[save.world];
  const P = (wid = save.world) => (save.prog[wid] || (save.prog[wid] = { q: 0, step: 0 }));
  const quest = () => world().quests[P().q];
  const allDone = () => !world().story && P().q >= world().quests.length;
  const hasBuddy = () => (world().story ? (world().story.step.buddy ? { buddy: world().story.step.buddy } : null) : world().quests.find((q, i) => q.buddy && i < P().q));
  const heroName = () => (save.hero && save.hero.name) || '친구';
  // 이야기 모험을 함께 다니는 단짝 (아이가 고른 친구. 아직 안 골랐으면 별이)
  const pal = () => (MASCOTS[save.pal] ? save.pal : 'byeol');
  // 키우는 단짝(save.pet)을 모험에 데려가면(save.palPet) 지어 준 이름과 지금 자란 모습으로 나온다.
  // 목소리와 이야기 그림은 같은 종류의 친구 것을 그대로 쓴다.
  const myPet = () => (save.pet && save.pet.born ? save.pet : null);
  const petPal = () => { const p = myPet(); return save.palPet && p && p.kind === save.pal ? p : null; };
  const petLook = (p) => { const a = EP[`pet_${p.kind}_${window.Pet && Pet.lookStage ? Pet.lookStage(p) : p.stage}`] || EP[`npc_${p.kind}`]; return a ? a.src : ''; }; // 걸음마를 뗀 유아는 껍데기 없는 모습
  const palName = () => (petPal() ? Pet.name() : MASCOTS[pal()].name);
  // {name}가 / {name}는 / {name}야 / {name}를 → 받침에 맞게 ({pal} 도 같다)
  const PAIRS = { 가: '이', 는: '은', 야: '아', 를: '을', 와: '과' };
  const nameIn = (t, n, tag = 'name') => t.replace(new RegExp(`\\{${tag}\\}(가|는|야|를|와)?`, 'g'), (m, j) => {
    const c = n.charCodeAt(n.length - 1) - 0xac00, bat = c >= 0 && c % 28;
    return n + (j ? (bat ? PAIRS[j] : j) : '');
  });
  // 화면 글에는 아이 이름을 그대로 보여 주고, 목소리는 이름 자리를 '친구'로 읽은 녹음을 튼다.
  // (아이 이름마다 다시 녹음하지 않으려고) 이름이 들어간 글마다 그 '친구' 글을 적어 두었다가 speak 가 찾아 쓴다.
  // 키우는 단짝에게 지어 준 이름도 마찬가지로 '단짝'이라고 읽은 녹음을 튼다.
  const NAME_ALT = '친구', PAL_ALT = '단짝';
  const altLines = new Map();
  const withName = (t) => {
    const r = nameIn(nameIn(t, palName(), 'pal'), heroName());
    const alt = nameIn(nameIn(t, petPal() ? PAL_ALT : palName(), 'pal'), NAME_ALT);
    if (r !== alt) altLines.set(r, alt);
    return r;
  };
  const altLine = (html) => { for (const [real, alt] of altLines) if (html.includes(real)) return html.replace(real, alt); return ''; };
  const josa = (word, a, b) => { const c = word.charCodeAt(word.length - 1) - 0xac00; return c >= 0 && c % 28 ? a : b; };
  const worldIcon = (w) => w.icon || WORLD_ICON[w.id] || THEME_ICON[w.theme] || '⭐';
  // 돈과 이어지는 스위치는 flags.js 에 모여 있다. STORY_LOCK 을 켜기 전까지는 모든 모험이 무료다 (사용자 결정).
  // 켜면: 모험마다 처음 두 편은 무료, 나머지는 이야기 이용권(계정의 pass 기한, 또는 직접 켠 premium)이 있거나 별 200개로 한 편씩 연다.
  // 별로 연 이야기(save.storyOwn)와 이미 끝낸 이야기는 이용권이 끝나도 그대로 열려 있다.
  const FLAGS = window.HERO_FLAGS || {};
  const FREE_ALL = !FLAGS.STORY_LOCK, FREE_N = 2, STORY_PRICE = 200;
  const passUntil = () => (AC.state === 'in' && AC.user && AC.user.pass > Date.now() ? AC.user.pass : 0);
  const subscribed = () => AC.state === 'in' && !!AC.user && (!!AC.user.premium || passUntil() > 0);
  // ── 가입 · 결제 측정 (서버 worker.js track) ──
  // 광고 링크의 이름(?c=reel1, 또는 손으로 치기 쉬운 주소 /insta · /yt1)을 30일 동안 이 기기에 적어 두고, 하루 한 번 방문과 가입 때 그 이름만 보낸다. 누구인지는 보내지 않는다.
  // 이름이 없으면 눌러서 온 사이트(또는 앱 안 브라우저)로 정한다. 로그인·결제를 마치고 돌아온 주소는 들어온 곳으로 치지 않는다.
  const SRC_PATH = /^\/((?:instagram|insta|youtube|reel|yt|kakao|blog|cafe|tiktok|threads)\d{0,3})$/;
  const SRC_HOST = [[/^(www\.)?todayhero\.co\.kr$/, 'home'], [/(^|\.)(instagram\.com|com\.instagram\.android)$/, 'instagram'], [/(^|\.)(youtube\.com|youtu\.be|com\.google\.android\.youtube)$/, 'youtube'],
    [/^(accounts|kauth|nid|mail)\./, ''], [/(^|\.)naver\.com$|^com\.nhn\.android\./, 'naver'], [/(^|\.)google\.(com|co\.[a-z]{2}|[a-z]{2})$|^com\.google\.android\.googlequicksearchbox$/, 'google'],
    [/(^|\.)kakao\.com$|^com\.kakao\.talk$/, 'kakao'], [/(^|\.)facebook\.com$|^com\.facebook\./, 'facebook']];
  const SRC_UA = [[/Instagram/, 'instagram'], [/KAKAOTALK/i, 'kakao'], [/NAVER\(inapp/i, 'naver'], [/FBA[NV]\//, 'facebook']];
  const srcOf = () => {
    const KEEP = 30 * 86400000, old = readJson('hero-src'), keep = old && old.src && Date.now() - old.t <= KEEP ? old.src : '';
    const q = new URLSearchParams(location.search), path = SRC_PATH.exec(location.pathname.toLowerCase());
    let from = (q.get('c') || q.get('utm_source') || (path && path[1]) || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32);
    if (!from && window.HERO_APP) from = 'app';
    if (!from && (!keep || keep === 'direct') && !q.has('social')) { // 그냥 들어온 적만 있으면, 나중에 어디를 눌러 왔을 때 그곳으로 바꾼다
      let host = ''; try { host = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { /* 주소가 이상하면 직접 온 것으로 */ }
      const hit = host === location.hostname ? null : SRC_HOST.find((r) => r[0].test(host)) || SRC_UA.find((r) => r[0].test(navigator.userAgent));
      from = hit ? hit[1] : '';
    }
    if (!from && keep) return keep;
    from = from || 'direct';
    try { localStorage.setItem('hero-src', JSON.stringify({ src: from, t: Date.now() })); } catch (e) { /* 못 적어도 이번 방문은 센다 */ }
    return from;
  };
  const SRC_NAME = srcOf();
  /** 하루에 한 번만 보낸다 (가입은 계정마다 한 번, 서버가 하루 안에 만든 계정만 적는다) */
  function seen(ev, id = '') {
    const d = new Date(), k = `hero-seen-${ev}`, v = ev === 'signup' ? id : `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    try { if (localStorage.getItem(k) === v) return; localStorage.setItem(k, v); } catch (e) { return; }
    if (AC.track) AC.track(ev, SRC_NAME);
  }
  const storyMine = (w) => FREE_ALL || w.idx < FREE_N || !!(save.storyOwn && save.storyOwn[w.id]) || !!save.done[w.id];
  const storyPaid = (w) => storyMine(w) || subscribed();
  /** 이용권이 있어서 열린 이야기에 들어갈 때 서버에 알린다 (이용권을 쓴 뒤에는 환불하지 않는 기준). 한 번 켜진 동안 한 번만. */
  let passTold = false;
  const passEnter = (w) => { if (!passTold && !storyMine(w) && passUntil()) { passTold = true; AC.passUse(); } };
  function unlockState(w) {
    if (!storyPaid(w)) return 'premium';
    if (w.free || save.unlockAll) return 'open';
    const prev = w.modeObj.worlds[w.idx - 1];
    return !prev || w.modeObj.anyOrder || save.done[prev.id] ? 'open' : 'locked';
  }

  // ── 별 ──────────────────────────────────────────────────
  // 놀아서 모은 별(save.stars)과 충전한 별(서버 장부 → AC.user.paid)을 합쳐 아이에게는 하나로 보여 준다.
  // 쓸 때는 모은 별부터 쓰고, 모자란 만큼만 서버에서 충전 별을 뺀다. 모은 별로 다 되면 서버를 부르지 않는다.
  const paidN = () => (AC.state === 'in' && AC.user && AC.user.paid > 0 ? AC.user.paid : 0);
  const starN = () => (save.stars || 0) + paidN();
  let spending = false;
  /** 별 n개 쓰기. done(true) 가 불리면 다 빠진 것이고, 부른 쪽이 산 것을 적고 persist 한다. done(false) 면 아무것도 빠지지 않았다.
      서버 대답을 못 받고 끊긴 주문은 열쇠를 저장에 남겨 두었다가, 같은 것을 다시 살 때 그 열쇠로 보낸다 (두 번 빠지지 않게). */
  function spendStars(n, what, done) {
    if (spending) return;
    let hold = save.spendKey && save.spendKey.what === what ? save.spendKey : null;
    if (hold && (hold.n > n || save.stars < n - hold.n)) hold = null;
    if (!hold && save.stars >= n) { save.stars -= n; return done(true); }
    const need = hold ? hold.n : n - save.stars;
    if (!hold && paidN() < need) return done(false);
    const key = hold ? hold.key : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    save.spendKey = { what, n: need, key }; persist();
    spending = true;
    AC.spendStars(need, key, what).then(() => {
      spending = false;
      save.stars -= n - need; delete save.spendKey;
      done(true);
    }, (e) => {
      spending = false;
      if (e.code === 'short' || e.status === 400) { delete save.spendKey; persist(); } // 서버가 빼지 않았다고 분명히 답한 때
      done(false, e);
    });
  }

  // ── 말하기 (한국어·영어·여행지 말) ─────────────────────────
  // 성우 녹음(assets/voice/index.js)이 있으면 그 파일을, 없으면 기기 음성을 쓴다.
  const VO = window.VOICES || {};
  const plain = (t) => t.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const vkey = (t) => {
    t = plain(t);
    let h = 5381;
    for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
    return h.toString(36);
  };
  // 기기 목소리 고르기 — 영어는 en-US 를 먼저, 없으면 다른 영어 목소리. 목소리 목록은 늦게 오기도 해서 바뀔 때마다 다시 본다
  let voiceList = null;
  const voices = () => {
    if (!('speechSynthesis' in window)) return [];
    if (!voiceList || !voiceList.length) { try { voiceList = speechSynthesis.getVoices() || []; } catch (e) { voiceList = []; } }
    return voiceList;
  };
  try { if ('speechSynthesis' in window && speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', () => { voiceList = null; }); } catch (e) { /* 무시 */ }
  /** 목소리 목록이 아직 안 왔으면(안드로이드는 늦게 온다) 잠깐 기다렸다가 fn — 목록 없이 읽으면 기기 기본 목소리(다른 나라 말일 수 있다)로 읽힌다 */
  function withVoices(fn) {
    if (voices().length) return fn();
    let done = false;
    const run = () => { if (done) return; done = true; voiceList = null; fn(); };
    try { speechSynthesis.addEventListener('voiceschanged', run, { once: true }); } catch (e) { /* 무시 */ }
    setTimeout(run, 1200);
  }
  /** 우리말을 기기 음성으로 읽어도 되는 목소리: 목록에 한국어 목소리가 분명히 있을 때만(이름이 중국어·일본어 목소리 같으면 안 쓴다).
      목록이 비어 있는 기기(일부 태블릿·앱 안 브라우저)는 기본 목소리가 중국어일 수 있어 읽지 않는다 — 녹음 파일만 튼다. */
  function koVoice() {
    const v = pickVoice('ko-KR');
    if (!v || !/^ko/i.test(String(v.lang || ''))) return null;
    if (/zh|cmn|yue|chinese|mandarin|cantonese|中文|普通|國語|国语|粤|ja-|japan|日本/i.test(`${v.name} ${v.voiceURI || ''}`)) return null;
    return v;
  }
  function pickVoice(lang) {
    const vs = voices(), norm = (l) => String(l || '').replace('_', '-').toLowerCase(), want = norm(lang), base = want.split('-')[0];
    return vs.find((v) => norm(v.lang) === want) || (base === 'en' && vs.find((v) => norm(v.lang) === 'en-gb')) || vs.find((v) => norm(v.lang).split('-')[0] === base) || null;
  }
  /** 그 말의 목소리가 기기에 있는가: 'yes' · 'none'(없다 → 글자로 보여 준다) · 'unknown'(목록을 아직 못 받았다 → 일단 말해 본다) */
  const voiceState = (lang) => (!('speechSynthesis' in window) ? 'none' : !voices().length ? 'unknown' : pickVoice(lang) ? 'yes' : 'none');
  /** 대사 저절로 넘기기(한 곳에서): 소리가 끝나고 1초쯤 뒤에, 소리가 없거나 못 내면 읽는 시간(2.5초 + 글자마다 0.12초, 길어야 9초) 뒤에 fn 을 한 번만 부른다.
      arm 이 돌려주는 것을 speak · speakParts 의 on 으로 넘기면 소리의 시작 · 끝 · 실패를 받아 시각을 맞춘다. 같은 key 로 다시 arm 하거나 cancel 하면 앞의 것은 사라진다(눌러서 먼저 넘긴 때 두 번 넘어가지 않는다). */
  const AutoNext = (() => {
    const slot = {};
    const cancel = (key) => { (key ? [key] : Object.keys(slot)).forEach((k) => { if (slot[k]) { clearTimeout(slot[k].t); slot[k].tok++; } }); };
    const readMs = (text) => Math.min(9000, 2500 + 120 * plain(String(text || '')).length);
    function arm(fn, text, o = {}) {
      const key = o.key || 'line', s = slot[key] || (slot[key] = { tok: 0, t: 0 });
      clearTimeout(s.t); const my = ++s.tok;
      let fired = false;
      const live = () => my === s.tok && !fired;
      const set = (ms) => { if (!live()) return; clearTimeout(s.t); s.t = setTimeout(() => { if (!live()) return; if (document.hidden) return set(1500); fired = true; fn(); }, ms); }; // 화면을 안 보고 있을 때는 넘기지 않는다
      const read = readMs(text), n = plain(String(text || '')).length, t0 = Date.now();
      set(read);
      // fail: 소리를 못 내면 읽는 시간 중 남은 만큼만 더 기다린다(목소리 목록을 기다리느라 늦게 알아도 전체가 길어지지 않게)
      return { start: () => set(Math.min(30000, 4000 + 260 * n)), end: () => set(o.gap || 1000), fail: () => set(Math.max(400, read - (Date.now() - t0))), live };
    }
    return { arm, cancel, readMs };
  })();
  window.AutoNext = AutoNext;
  let voiceAudio = null, seq = 0; // seq: 이어 말하기(speakParts)의 차례표 — 다른 말이 시작되거나 hush 하면 끊긴다
  /** by 는 말하는 단짝. 단짝의 말은 같은 글이라도 단짝마다 따로 녹음해 두어서 '단짝|글'로 찾는다. */
  function speak(html, lang = 'ko-KR', by, on) {
    seq++;
    if (save.muted) return;
    const key = (t) => vkey(by ? `${by}|${plain(t)}` : t);
    const clip = VO[key(html)] || VO[key(altLine(html))];
    if (clip) {
      try { speechSynthesis.cancel(); } catch (e) { /* 무시 */ }
      if (voiceAudio) voiceAudio.pause();
      voiceAudio = new Audio(clip);
      if (on) { voiceAudio.onplaying = on.start; voiceAudio.onended = on.end; voiceAudio.onerror = on.fail; }
      voiceAudio.play().catch(() => { if (on) on.fail(); });
      return;
    }
    if (!('speechSynthesis' in window)) { if (on) on.fail(); return; }
    const text = html.replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}\s.,!?'’]/gu, ' ');
    if (typeof lang !== 'string' || !/^[a-z]{2}/i.test(lang)) lang = 'ko-KR';
    try { speechSynthesis.cancel(); } catch (e) { /* 무시 */ }
    const my = seq;
    withVoices(() => {
      if (my !== seq) return;
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang; u.rate = lang.startsWith('ko') ? 0.9 : 0.8; u.pitch = 1.15;
        const ko = lang.startsWith('ko'), v = ko ? koVoice() : pickVoice(lang); // 우리말은 확실한 한국어 목소리만
        // 한국어 목소리가 확실하지 않은 기기(중국어 목소리로 읽던 태블릿 등)에서는 읽지 않는다 — 글자로만 보여 주고 읽는 시간만큼 기다린다
        if (ko && !v) { if (on) on.fail(); return; }
        if (v) { u.voice = v; u.lang = v.lang; }
        if (on) { u.onstart = on.start; u.onend = on.end; u.onerror = on.fail; }
        speechSynthesis.speak(u);
      } catch (e) { if (on) on.fail(); }
    });
  }
  const speakEn = (t) => speak(t, 'en-US');
  /** 여러 마디를 이어서 말한다(놀이·기초 공부·영어). 마디마다 녹음이 있으면 녹음을, 없으면 기기 음성으로 읽는다.
      마디는 글이거나 [글, 말] 이다(우리말 안내 뒤에 영어를 잇는 영어 쪽). strict: 그 말의 목소리가 기기에 없으면 읽지 않고 넘어간다. */
  function speakParts(parts, { lang = 'ko-KR', rate = 0.9, strict = false, on = null } = {}) {
    hush();
    if (save.muted) return;
    const my = seq;
    let i = 0, skipped = false;
    const next = () => {
      if (my !== seq) return;
      if (i >= parts.length) { if (on) (skipped ? on.fail : on.end)(); return; } // 못 읽은 마디가 있으면 읽는 시간만큼 기다린다
      const p = parts[i++], mixed = Array.isArray(p), t = mixed ? p[0] : p, lg0 = mixed ? p[1] : lang, lg = typeof lg0 === 'string' && /^[a-z]{2}/i.test(lg0) ? lg0 : 'ko-KR', ko = lg.startsWith('ko'), clip = VO[vkey(t)]; // 우리말·영어 모두 녹음이 있으면 녹음을(영어는 원어민 성우)
      if (clip) {
        voiceAudio = new Audio(clip);
        if (!ko) { voiceAudio.playbackRate = 0.9; voiceAudio.preservesPitch = true; } // 영어는 배우는 아이에게 조금 천천히
        voiceAudio.onended = next; if (on) voiceAudio.onplaying = on.start;
        voiceAudio.play().catch(() => { if (on) on.fail(); });
        return;
      }
      if (!('speechSynthesis' in window)) { if (on) on.fail(); return; }
      withVoices(() => {
        if (my !== seq) return;
        try {
          const u = new SpeechSynthesisUtterance(t), v = ko ? koVoice() : pickVoice(lg);
          if (ko && !v) { skipped = true; return next(); } // 확실한 한국어 목소리가 없으면 우리말은 읽지 않고 다음 마디로(영어는 계속) // 한국어 목소리가 없는 기기: 다른 나라 목소리로 우리말을 읽지 않는다
          if (strict && !ko && !v && voices().length) return next(); // 영어 목소리가 없는 기기: 우리말 목소리로 영어를 읽지 않는다
          u.lang = v ? v.lang : lg; if (v) u.voice = v;
          u.rate = mixed && ko ? 0.95 : rate; u.pitch = 1.15;
          u.onend = next; u.onerror = next; if (on) u.onstart = on.start;
          speechSynthesis.speak(u);
        } catch (e) { if (on) on.fail(); }
      });
    };
    next();
  }
  const hush = () => { seq++; if (voiceAudio) voiceAudio.pause(); try { speechSynthesis.cancel(); } catch (e) { /* 무시 */ } };

  // ── 화면 전환 ─────────────────────────────────────────────
  let screen = '';
  const MUSIC = { title: 'title', setup: 'title', heroes: 'title', modes: 'town', pals: 'town', map: 'town', write: 'write', arrange: 'write', quiz: 'forge', cut: 'title', care: 'write', math: 'write', pet: 'write', study: 'town', town: 'town', swrite: 'write', play: 'town', english: 'town' };
  let rpgMusic = 'town', heroesFrom = 'title';
  const taleMode = (id = save.mode) => TALES.some((m) => m.id === id);
  // 로그인 대답(계정의 캐릭터)은 놀이를 끊지 않는 화면에서만 반영한다. 놀이 중에 오면 pendingMe 에 두었다가 나올 때 반영한다.
  const SAFE = ['', 'title', 'heroes', 'setup', 'modes'];
  let pendingMe = null;
  function go(name) {
    if (GUEST && name === 'title') { endGuest(); return; } // 게스트가 처음 화면으로 가면 게스트를 마친다
    if (GUEST && name === 'map') name = 'modes'; // 게스트는 1화만 하므로 지도 대신 대기실로 돌아간다
    if (GUEST && !GUEST_OK.includes(name)) { guestLock(); return; }
    AutoNext.cancel('line'); // 화면이 바뀌면 저절로 넘기려던 것은 버린다
    if (pendingMe && SAFE.includes(name)) adopt(pendingMe, true);
    if (name === 'modes' && !save.hero) name = 'title';
    if (name === 'heroes' && !roster.ids.length) name = 'title';
    if (name === 'heroes' && screen !== 'setup' && screen !== 'heroes') heroesFrom = screen === 'modes' ? 'modes' : 'title';
    if ((name === 'map' || name === 'pals') && !save.artGo && save.mode === 'story' && AC.state === 'in' && custom(save)) { save.artGo = 1; persist(); setTimeout(pumpArt, 0); } // 이야기 모험에 처음 들어왔다 → 핵심 장면 그림을 그리기 시작한다
    if (name === 'map' && taleMode() && (!save.pal || (myPet() && !save.petAsked))) name = 'pals'; // 이야기 모험은 단짝을 먼저 고른다 (키우는 단짝이 생기면 한 번 더 묻는다)
    if (screen === 'write' && name !== 'write') tracer.stop();
    if (screen === 'rpg' && name !== 'rpg') saveRpgPos();
    if (screen === 'pet' && name !== 'pet') Pet.leave();
    if (screen === 'swrite' && name !== 'swrite') Study.stop();
    if (screen === 'play' && name !== 'play') Play.stop();
    if (screen === 'town' && name !== 'town') Village.stop();
    if (screen === 'english' && name !== 'english') EN.stop();
    screen = name;
    document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.id === name));
    RPG.active(name === 'rpg');
    S.music(name === 'world' ? (['forest', 'jungle', 'sea'].includes(world().theme) ? 'forest' : 'town') : name === 'rpg' ? rpgMusic : MUSIC[name]);
    if (name === 'title') renderTitle();
    if (name === 'setup') renderSetup();
    if (name === 'heroes') renderHeroes();
    if (name === 'modes') { renderModes(); if (!Village.rest()) attend(); } // 보호자가 정한 놀이 시간이 지났으면 쉬자고 알린다
    if (name === 'pals') renderPals();
    if (name === 'map') renderMap();
    if (name === 'pet') Pet.enter();
    if (name === 'study') Study.enter();
    if (name === 'play') Play.enter();
    if (name === 'town') Village.enter();
    if (name === 'swrite') Study.write();
    if (name === 'english') EN.enter();
    if (name === 'world') { renderScene(); guide(); if (save.lvPending) setTimeout(levelUp, 600); }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (b) { hush(); S.sfx('tap'); go(b.dataset.go); }
  });

  // ── 전체 화면 · 가로 고정 ─────────────────────────────────
  // 손가락으로 쓰는 기기에서는 화면을 누를 때 전체 화면으로 들어가 주소창을 없애고 가로로 고정한다.
  // 아이폰 사파리는 둘 다 막혀 있어서, 세로로 들면 돌려 달라는 안내(#rotate)가 대신 뜬다.
  const touchDevice = !!window.matchMedia && matchMedia('(pointer: coarse)').matches;
  const lockLandscape = () => {
    try { const o = window.screen.orientation, p = o && o.lock && o.lock('landscape'); if (p && p.catch) p.catch(() => { /* 못 하는 기기 */ }); } catch (e) { /* 무시 */ }
  };
  const fullReq = () => document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
  const fullOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  let fullBusy = 0, fullFail = 0; // 전체 화면이 안 되는 곳(앱 안 브라우저 등)에서는 세 번 실패하면 단추를 감춘다
  function goFull(e) {
    if (!touchDevice || e.target.closest('label, input')) return; // 사진 고르기 창을 막지 않게
    const el = document.documentElement, req = fullReq();
    if (!req || fullOn()) return lockLandscape();
    if (Date.now() - fullBusy < 800) return; // 손을 뗄 때와 눌렀을 때 두 번 부르지 않게
    fullBusy = Date.now();
    try { const p = req.call(el, { navigationUI: 'hide' }); if (p && p.then) p.then(() => { fullFail = 0; lockLandscape(); }, () => { fullFail++; fullBtn(); }); else lockLandscape(); } catch (err) { /* 무시 */ }
  }
  document.addEventListener('click', goFull, true);
  document.addEventListener('pointerup', goFull, true); // 지도에서 끌기만 해도 돌아오게
  // 전체 화면 단추: 다른 앱(카톡 알림 등)에 다녀와 주소창이 다시 보이면 화면 위에 뜬다. 누르면 전체 화면으로 돌아간다.
  const installed = () => !!navigator.standalone || (!!window.matchMedia && matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches);
  const fullBtn = () => { $('#btnFull').hidden = !touchDevice || !fullReq() || fullOn() || installed() || fullFail >= 3; };
  ['fullscreenchange', 'webkitfullscreenchange', 'visibilitychange'].forEach((ev) => document.addEventListener(ev, fullBtn));
  window.addEventListener('resize', fullBtn);
  window.addEventListener('pageshow', fullBtn);
  $('#btnFull').addEventListener('click', () => S.sfx('tap')); // 전체 화면으로 가는 일은 위의 goFull 이 한다
  fullBtn();
  document.addEventListener('pointerdown', () => S.unlock());

  function setAvatar(el, who) {
    const m = MASCOTS[who];
    el.textContent = ''; el.style.backgroundImage = ''; el.style.backgroundSize = ''; el.style.backgroundPosition = '';
    if (who === 'hero' && EP.hero_face) who = `art:${EP.hero_face.src}`;
    if (who === 'hero') { el.innerHTML = H.headSvg(save.hero); return; }
    if (typeof who === 'string' && who.startsWith('art:')) { el.style.backgroundImage = `url(${who.slice(4)})`; el.style.backgroundSize = 'cover'; el.style.backgroundPosition = 'center 12%'; return; }
    if (typeof who === 'string' && who.startsWith('img:')) { el.style.backgroundImage = `url(${who.slice(4)})`; el.style.backgroundSize = '120%'; el.style.backgroundPosition = 'center 30%'; return; }
    if (!m) { el.textContent = who || ''; return; }
    const S2 = el.clientWidth || 64, k = S2 / (2.3 * m.face[2]);
    el.style.backgroundImage = `url(${m.img})`;
    el.style.backgroundSize = `${512 * k}px`;
    el.style.backgroundPosition = `${S2 / 2 - m.face[0] * k}px ${S2 / 2 - m.face[1] * k}px`;
  }

  // 길게 눌러야 동작하는 버튼 (아이가 실수로 보호자 화면에 들어가지 않게)
  function bindHold(el, fn) {
    let timer = 0;
    const cancel = () => { clearTimeout(timer); timer = 0; el.classList.remove('holding'); };
    el.addEventListener('pointerdown', () => { cancel(); el.classList.add('holding'); timer = setTimeout(() => { cancel(); fn(); }, 1500); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => el.addEventListener(t, cancel));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  // ⚙️ 는 짧게 눌러 설정 메뉴를 연다(보호자 화면은 그 안에서 덧셈 문제를 풀고 들어간다).
  document.querySelectorAll('[data-settings]').forEach((b) => b.addEventListener('click', () => { S.sfx('tap'); if (GUEST) guestLock(); else openSettings(); }));
  // ⭐ 별 알약을 누르면 내 별 창(충전은 보호자 확인 뒤). 알림 창이 열려 있을 때는 무시한다.
  document.addEventListener('click', (e) => {
    const pill = e.target.closest && e.target.closest('.star-pill');
    if (!pill || !$('#modal').hidden || e.target.closest('#sheet')) return;
    S.sfx('tap'); if (GUEST) guestLock(); else openStarSheet();
  });

  // ── 알림 창 ───────────────────────────────────────────────
  const modal = $('#modal'), sheet = $('#sheet');
  function openModal(html, handlers = {}, cls = '') {
    sheet.className = `sheet ${cls}`;
    sheet.innerHTML = html;
    // 화면처럼 쓰는 큰 창은 왼쪽 위에 돌아가기 단추를 둔다. 닫기 단추와 같은 일을 한다.
    if (handlers.close && cls.includes('has-back')) sheet.insertAdjacentHTML('afterbegin', '<button class="round-btn sheet-back" data-act="close" aria-label="돌아가기">←</button>');
    modal.hidden = false;
    sheet.scrollTop = 0;
    sheet.querySelectorAll('[data-act]').forEach((b) => {
      const fn = handlers[b.dataset.act];
      if (!fn) return;
      if (b.classList.contains('hold')) bindHold(b, fn); else b.addEventListener('click', (e) => { S.sfx('tap'); fn(e); });
    });
  }
  const closeModal = () => { modal.hidden = true; sheet.innerHTML = ''; };

  function confetti(n = 30) {
    if (reduce) return;
    const box = $('#confetti');
    const colors = ['#ffd54a', '#ff8fb8', '#7fd3ff', '#9be38b', '#b59bff', '#ff9b5e'];
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span');
      if (i % 3 === 0) s.textContent = pick(['⭐', '✨', '🎉', '💛']);
      else { s.className = 'paper'; s.style.background = colors[i % colors.length]; }
      s.style.left = `${Math.random() * 100}%`;
      s.style.setProperty('--d', `${1.8 + Math.random() * 1.6}s`);
      s.style.setProperty('--x', `${(Math.random() - 0.5) * 200}px`);
      s.style.setProperty('--r', `${(Math.random() - 0.5) * 900}deg`);
      s.style.animationDelay = `${Math.random() * 0.4}s`;
      box.appendChild(s);
      setTimeout(() => s.remove(), 4000);
    }
  }

  // ── 타이틀 ────────────────────────────────────────────────
  if (A.misc.title_bg) $('#title').style.backgroundImage = `url('${A.misc.title_bg}')`;
  if (A.misc.map_bg) $('#map').style.background = `url('${A.misc.map_bg}') center/cover`;
  function renderTitle() {
    const art = (save.suit && save.suit !== 'hero' && EP[`hero_suit_${save.suit}`]) || EP.hero_cheer || EP.hero_down_0;
    $('#titleHero').innerHTML = art ? imgTag(art.src, 'title-art') : H.svg(save.hero || { outfit: 0, hair: 2, hairColor: 0, skin: 0 });
    const n = roster.ids.length, guest = AC.state !== 'wait' && !member();
    $('#btnTale').hidden = !guest;
    $('#btnPlay').classList.toggle('go', !guest); $('#btnPlay').classList.toggle('play', !guest); $('#btnPlay').classList.toggle('guest-btn', guest);
    $('#btnPlay').textContent = guest ? '👤 로그인 · 회원가입' : n ? '▶ 이어서 놀기' : '▶ 모험 시작';
    $('#btnNew').hidden = !n || guest;
    $('#btnGuest').hidden = !guest;
    const doneN = Object.keys(save.done).length;
    $('#titleProg').textContent = guest ? (giftCode() ? '🎁 어린이집 번호가 있어요. 회원가입하면 이용권을 드려요!' : '첫 이야기는 가입하지 않아도 끝까지 해 볼 수 있어요') : n > 1 ? heroList().map((h) => h.s.hero.name || '이름 없음').join(' · ')
      : n ? `${heroName()} · Lv.${save.lv} · ⭐ ${starN()} · 끝낸 월드 ${doneN}` : '';
    const chip = $('#btnAccount');
    chip.hidden = AC.state !== 'in' && AC.state !== 'out';
    chip.textContent = AC.state === 'in' ? `👤 ${acName()}` : '👤 로그인 · 회원가입';
  }
  $('#btnAccount').addEventListener('click', () => { S.unlock(); S.sfx('tap'); openAccount(); });
  // 회원만 놀 수 있다. 서버가 없는 개발 서버(none)는 손님으로, 인터넷이 끊겼을 때는 이 기기에 로그인해 둔 회원만 들여보낸다.
  const member = () => AC.state === 'in' || AC.state === 'none' || ((AC.state === 'off' || AC.state === 'wait') && !!roster.uid);
  // 내 캐릭터로 들어간다. 아직 없으면 만든다. (예전에 여럿 만든 기기에서는 누가 놀지 얼굴을 눌러 고른다)
  function startPlay() {
    if (screen !== 'title') return;
    if (!roster.ids.length) openSetup(true, 'title');
    else if (roster.ids.length > 1) go('heroes');
    else enterHero(roster.ids[0], 'title');
  }
  $('#btnPlay').addEventListener('click', async () => {
    S.unlock(); S.sfx('good');
    await AC.ready; // 계정에 둔 캐릭터를 받은 다음에
    if (screen !== 'title') return;
    if (member()) startPlay();
    else if (AC.state === 'out') openAccount(startPlay);
    else {
      openModal(`<div class="big-em">📡</div><h2>인터넷 연결을 확인해 주세요</h2><p class="sub">로그인해야 모험을 떠날 수 있어요.<br>연결한 뒤에 다시 눌러 주세요.</p>
        <div class="btns"><button class="big-btn" data-act="ok">알겠어요</button></div>`, { ok: () => { closeModal(); AC.refresh().catch(() => {}); } });
    }
  });
  $('#btnNew').addEventListener('click', async () => { S.unlock(); S.sfx('good'); await AC.ready; if (screen === 'title') makeHero('title'); });
  $('#btnGuest').addEventListener('click', async () => {
    S.unlock(); S.sfx('good');
    await AC.ready;
    if (screen !== 'title') return;
    if (member()) startPlay(); else startGuest();
  });
  $('#btnTale').addEventListener('click', async () => {
    S.unlock(); S.sfx('good');
    await AC.ready;
    if (screen !== 'title') return;
    if (member()) startPlay(); else startGuest(true);
  });

  // ── 게스트 ────────────────────────────────────────────────
  async function startGuest(tale) {
    const btn = $(tale ? '#btnTale' : '#btnGuest');
    btn.disabled = true;
    let art = null;
    try { art = (await AC.guest()).art; } catch (e) { /* 서버가 없거나 끊기면 기본 주인공으로 */ }
    btn.disabled = false;
    if (screen !== 'title' || GUEST) return;
    persist();
    guestPrev = roster.cur; GUEST = true;
    const old = readJson(heroKey(GUEST_ID)) || {};
    roster.cur = GUEST_ID;
    save = normalize(Object.assign(fresh(), old, roster.shared, {
      hero: { mode: 'make', name: '친구', skin: 0, hair: 2, hairColor: 0, outfit: 0, hat: 0 }, art: art || {}, guest: true, suit: 'hero',
    }));
    if (!['study', 'en', 'adv'].includes(save.tab)) save.tab = 'study';
    altLines.clear(); applyArt();
    if (tale) guestTale(); else go('modes');
  }
  /** 게스트의 이야기: 1화만, 처음부터 끝까지 (이 기기에서 하던 데가 있으면 이어서) */
  const GUEST_TALE = (window.STORY || [])[0];
  function guestTale() {
    seen('tale');
    save.mode = 'story'; save.tab = 'adv'; save.world = GUEST_TALE.id; persist();
    S.sfx('portal'); startStory(GUEST_TALE);
  }
  /** 게스트가 1화를 끝냈다: 다음 이야기는 회원가입한 뒤에. 아이 화면이라 값 이야기는 하지 않는다. */
  function guestTaleEnd(ch) {
    save.done[ch.id] = true; save.story[ch.id] = 0; persist();
    seen('taleend'); S.sfx('fanfare'); confetti(60);
    openModal(`<div class="ribbon gold">${ch.step}화 끝!</div><div class="rays gold"></div><div class="big-em trophy">${em(ch.reward.item)}</div>
      <h2>정말 멋졌어요!</h2><p class="sub">"${ch.name}" 이야기를 끝냈어요.<br>부모님과 함께 회원가입하면 <b>내 얼굴로 만든 주인공</b>으로 다음 이야기를 떠나요.<br>두 번째 이야기도 그냥 볼 수 있어요.</p>
      <div class="btns"><button class="big-btn go" data-act="join">👤 부모님과 회원가입</button><button class="big-btn ghost" data-act="ok">조금 더 둘러보기</button></div>`,
    { join: () => { closeModal(); hush(); endGuest(); openAccount(startPlay); }, ok: () => { closeModal(); hush(); go('modes'); } }, 'reward');
    speak('정말 멋졌어요!');
  }
  function endGuest() {
    if (!GUEST) return;
    persist();
    GUEST = false;
    roster.cur = roster.ids.includes(guestPrev) ? guestPrev : roster.ids[0] || '';
    loadSave(); saveRoster();
    go('title');
  }
  /** 게스트가 닫힌 곳을 누르면: 회원가입 · 계속 둘러보기 · 처음 화면 */
  function guestLock() {
    hush(); S.sfx('tap');
    openModal(`<div class="big-em">🔒</div><h2>회원이 되면 열려요</h2>
      <p class="sub">가입하지 않아도 이야기 1화, 한글(자음 · 모음 · 기초 한글), 영어 기초, 단짝 키우기를 해 볼 수 있어요.<br>${PHOTO_ON ? '회원가입하면 내 사진으로 만든 캐릭터로 모든 모험을 떠나요!' : '회원가입하면 모든 모험을 떠날 수 있어요!'}</p>
      <div class="btns"><button class="big-btn go" data-act="join">👤 회원가입 · 로그인</button><button class="big-btn" data-act="ok">계속 둘러보기</button><button class="big-btn ghost" data-act="out">처음 화면으로</button></div>`,
    { join: () => { closeModal(); endGuest(); openAccount(startPlay); }, ok: closeModal, out: () => { closeModal(); endGuest(); } });
  }

  // ── 캐릭터 고르기 ─────────────────────────────────────────
  const HEROES_ASK = '누가 모험을 떠날까요? 내 얼굴을 눌러 보세요!';
  // 그 캐릭터로 들어간다. 이름 없이 만든 예전 주인공은 이름부터 적는다.
  function enterHero(id, from) {
    pickHero(id);
    if (save.hero.name) go('modes'); else openSetup(false, from);
  }
  function makeHero(from) {
    if (roster.ids.length < HERO_SLOTS) { openSetup(true, from); return; }
    openModal(`<div class="big-em">🚧</div><h2>캐릭터 추가는 아직 준비 중이에요</h2>
      <p class="sub">지금은 계정마다 캐릭터 한 명과 모험해요.<br>한 명 더 만드는 기능은 곧 찾아올게요!</p>
      <div class="btns"><button class="big-btn" data-act="ok">알겠어요</button></div>`, { ok: closeModal });
  }
  function renderHeroes(quiet) {
    const list = heroList();
    $('#heroesBack').dataset.go = heroesFrom;
    $('#heroCards').innerHTML = list.map(({ id, s }) => `<button class="pal-card hero-card ${id === roster.cur ? 'on' : ''}" data-hero="${id}">
        <span class="pal-pic">${heroPic(s)}${s.hero.photo && !custom(s) ? '<img class="hero-photo" alt="" draggable="false">' : ''}</span>
        <b></b><small>Lv.${s.lv} · ⭐ ${s.stars}</small>
      </button>`).join('') + (list.length < MAX_HEROES ? `<button class="pal-card hero-card add" data-hero="new">
        <span class="pal-pic"><i class="hero-plus">＋</i></span>
        <b>새 캐릭터</b><small>${list.length >= HERO_SLOTS ? '준비 중' : PHOTO_ON ? '사진으로 만들기' : '만들기'}</small>
      </button>` : '');
    list.forEach(({ id, s }) => {
      const card = $(`.hero-card[data-hero="${id}"]`), ph = card.querySelector('.hero-photo');
      card.querySelector('b').textContent = s.hero.name || '이름 없음';
      if (ph) ph.src = s.hero.photo;
    });
    if (!quiet) speak(HEROES_ASK);
  }
  $('#heroCards').addEventListener('click', (e) => {
    const b = e.target.closest('[data-hero]');
    if (!b) return;
    hush();
    if (b.dataset.hero === 'new') { S.sfx('tap'); makeHero('heroes'); return; }
    S.sfx('win'); enterHero(b.dataset.hero, 'heroes');
  });

  // ── 주인공 만들기 (이름 + 아이 사진 → 사진을 닮은 주인공 그림) ──
  let draft = null, newHero = false, setupFrom = 'title', photoFile = null, photoUrl = '';
  // isNew 면 새 캐릭터를 만들고(있던 캐릭터는 그대로), 아니면 지금 캐릭터를 고친다. from 은 ← 로 돌아갈 화면.
  function openSetup(isNew, from) { newHero = isNew; setupFrom = from; setPhoto(null); go('setup'); }
  // 사진으로 그리는 캐릭터는 한 명까지 무료. 이야기 이용권이 있으면 서버가 정한 수(sheetMax)까지 더 그린다 (서버도 막는다)
  // 스토어 앱: 아이 사진을 그림 AI 로 보내는 기능을 쓰지 않는다 (flags.js APP_PHOTO_ART). 이미 그린 그림은 그대로 보인다.
  const PHOTO_ON = !window.HERO_APP || !!FLAGS.APP_PHOTO_ART;
  const photoLocked = () => AC.state === 'in' && !!AC.user && (AC.user.sheets || 0) >= (AC.user.sheetMax || 1);
  function setPhoto(file) {
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoFile = file || null; photoUrl = file ? URL.createObjectURL(file) : '';
  }
  function renderSetup() {
    if (!save.hero) newHero = true;
    draft = Object.assign({ mode: 'make', name: '', skin: 0, hair: 2, hairColor: 0, outfit: 0, hat: 0, photo: null }, newHero ? {} : save.hero);
    $('.setup-title').textContent = !newHero ? '주인공을 고쳐요' : roster.ids.length ? '새 주인공을 만들어요' : '주인공을 만들어요';
    $('#setupBack').hidden = !roster.ids.length;
    $('#setupBack').dataset.go = setupFrom;
    $('#heroName').value = draft.name || '';
    $('#heroName').classList.toggle('need', !newHero && !draft.name); // 이름 없이 만든 주인공은 이름부터
    refreshSetup();
  }
  function refreshSetup() {
    if (!save.hero) newHero = true;
    const mine = !newHero && custom(save), inAcc = AC.state === 'in', online = AC.state !== 'none' && AC.state !== 'off', server = PHOTO_ON && online, locked = PHOTO_ON && photoLocked();
    if (locked && photoFile) setPhoto(null);
    $('#previewHero').innerHTML = heroPic(newHero ? null : save, 'hero');
    $('#previewTag').textContent = mine ? '내 캐릭터' : '기본 주인공';
    ['.photo-help', '#photoRow', '#photoTip', '#photoNote'].forEach((q) => { $(`#setup ${q}`).hidden = !server; });
    ['#photoRow', '#photoTip', '#photoNote'].forEach((q) => { if (locked) $(`#setup ${q}`).hidden = true; });
    $('#photoLock').hidden = !locked;
    $('#photoThumb').hidden = !photoUrl;
    $('#photoThumb').style.backgroundImage = photoUrl ? `url(${photoUrl})` : '';
    $('#fileLabel').textContent = photoFile ? '🖼️ 다른 사진 고르기' : mine ? '🖼️ 새 사진 고르기' : '🖼️ 사진 고르기';
    $('#joinBox').hidden = inAcc && PHOTO_ON;
    $('#btnJoin').hidden = !online || inAcc;
    $('#joinText').textContent = !online ? '지금은 서버와 연결되지 않아서 기본 주인공으로 놀 수 있어요.'
      : inAcc ? '이름을 쓰고 모험을 시작해요!'
      : !newHero && hasArt(save) ? '로그인하면 내 캐릭터 그림이 돌아와요.' : PHOTO_ON ? '사진으로 내 캐릭터를 그리려면 회원가입이 필요해요. (첫 1명 무료)' : '회원가입하면 모든 모험을 떠날 수 있어요.';
    $('#btnStart').textContent = photoFile ? (!inAcc ? '👤 회원가입하고 내 캐릭터 그리기 ▶' : mine ? '🎨 새 사진으로 다시 그리기 ▶' : '🎨 내 캐릭터 그리기 ▶')
      : newHero ? (server ? '기본 주인공으로 시작 ▶' : '모험 시작 ▶') : '저장 ▶';
  }
  $('#photoFile').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setPhoto(file); S.sfx('good'); refreshSetup();
    FX.burstAt($('#photoThumb'), { n: 8 });
  });
  $('#btnJoin').addEventListener('click', () => { S.sfx('tap'); openAccount(); });
  $('#heroName').addEventListener('input', (e) => e.target.classList.remove('need'));
  $('#btnStart').addEventListener('click', () => startSetup());
  function startSetup() {
    if (screen !== 'setup') return;
    draft.name = $('#heroName').value.trim();
    // 이름은 화면 글과 이름표에 쓰이니 꼭 적는다
    if (!draft.name) { const el = $('#heroName'); S.sfx('nope'); el.classList.add('need'); FX.shake(el); el.focus(); return; }
    if (photoFile && AC.state !== 'in') { S.sfx('tap'); openAccount(startSetup); return; } // 사진으로 그리려면 계정이 있어야 한다
    if (photoFile && photoLocked()) { S.sfx('nope'); refreshSetup(); FX.shake($('#photoLock')); return; } // 로그인해 보니 이미 무료 한 명을 그린 계정
    if (newHero && roster.ids.length >= HERO_SLOTS) { makeHero(setupFrom); return; }
    if (newHero) addHero(draft); else { save.hero = draft; altLines.clear(); persist(); }
    newHero = false;
    S.sfx('win');
    if (photoFile && PHOTO_ON) paintHero(photoFile); else go('modes');
  }

  // ── 계정 (회원가입 · 로그인) ───────────────────────────────
  function redraw() {
    if (screen === 'title') renderTitle();
    else if (screen === 'heroes') { if (roster.ids.length) renderHeroes(true); else go('title'); }
    else if (screen === 'modes') { if (save.hero) renderModes(); else go('title'); }
    else if (screen === 'setup') refreshSetup();
  }
  function onMe(me) { if (me && me.user) { seen('signup', me.user.login); giftTry(); } if (window.Mail) Mail.badge(me && me.user ? me.user.mail || 0 : 0); if (SAFE.includes(screen)) adopt(me); else pendingMe = me; }
  // ── 어린이집 번호 ── 안내문의 주소(?n=번호)나 가입 창에서 받은 번호를 이 기기에 두었다가, 로그인하면 한 번 서버에 내고 지운다.
  const GIFT_KEY = 'hero-gift';
  function giftCode(v) {
    try {
      if (v !== undefined) { const c = String(v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16); if (c) localStorage.setItem(GIFT_KEY, c); else localStorage.removeItem(GIFT_KEY); }
      return localStorage.getItem(GIFT_KEY) || '';
    } catch (e) { return ''; }
  }
  let giftBusy = false;
  async function giftTry() {
    const code = giftCode();
    if (!code || giftBusy || !AC.gift) return;
    giftBusy = true;
    let text = '', ok = false;
    try { const r = await AC.gift(code); ok = true; giftCode(''); text = `이야기 이용권 ${r.days}일이 들어왔어요.<br><b>${dayText(r.pass)}</b>까지 모든 이야기를 볼 수 있어요.`; await AC.refresh().catch(() => null); }
    catch (e) { if (/^gift/.test(e.code || '')) { giftCode(''); text = esc(e.message); } } // 연결이 끊긴 것이면 번호를 두었다가 다음에 다시 낸다
    giftBusy = false;
    if (!text) return;
    const show = (n) => { if (!modal.hidden && n) { setTimeout(() => show(n - 1), 1500); return; } openModal(`<div class="big-em">${ok ? '🎁' : '🎫'}</div><h2>어린이집 번호</h2><p class="sub">${text}</p><div class="btns"><button class="big-btn go" data-act="ok">알겠어요</button></div>`, { ok: closeModal }); };
    if (SAFE.includes(screen)) show(40);
  }

  /** 로그인 상태를 받았다. 계정의 캐릭터와 이 기기의 캐릭터를 맞춘다(새것이 이긴다). */
  function adopt(me, quiet) {
    pendingMe = null; artStop = '';
    if (me && me.user && GUEST) { persist(); GUEST = false; } // 게스트로 놀다가 로그인했다 → 내 캐릭터로
    tlApply(me && me.user ? me.time || null : null); // 보호자 이용 시간 — 로그아웃이면 제한 없음
    if (me && me.user) { if (!TL.last) TL.last = Date.now(); } else TL.last = 0;
    if (me && me.user) {
      persist();
      const uid = me.user.login, server = {};
      (me.heroes || []).forEach((h) => { if (h && h.data && h.data.hero) server[h.id] = h.data; });
      if (roster.uid && roster.uid !== uid) { roster.synced.forEach(dropLocal); roster.gone = []; } // 이 기기에 남은 다른 계정의 캐릭터
      else roster.synced.filter((id) => !server[id]).forEach(dropLocal); // 다른 기기에서 지운 캐릭터
      roster.uid = uid;
      Object.keys(server).forEach((id) => {
        if (roster.gone.includes(id)) return;
        const local = readJson(heroKey(id)), data = server[id];
        if (local && local.hero && (local.t || 0) >= (data.t || 0)) { if ((local.t || 0) > (data.t || 0)) touch(id); return; }
        if (local && local.hero && local.hero.photo) data.hero.photo = local.hero.photo;
        try { localStorage.setItem(heroKey(id), JSON.stringify(data)); } catch (e) { return; }
        if (!roster.ids.includes(id)) roster.ids.push(id);
        roster.dirty = without(roster.dirty, id);
      });
      roster.synced = Object.keys(server).filter((id) => roster.ids.includes(id));
      roster.ids.forEach((id) => { if (!server[id]) touch(id); }); // 손님으로 만든 캐릭터는 계정으로 옮긴다
      roster.ids.sort(); // 만든 차례 (id 는 만든 때로 시작한다)
      if (!roster.ids.includes(roster.cur)) { // 마지막에 놀던 캐릭터부터
        const t = (id) => (readJson(heroKey(id)) || {}).t || 0;
        roster.cur = roster.ids.slice().sort((a, b) => t(b) - t(a))[0] || '';
      }
      loadSave(); saveRoster();
      syncSoon(1500);
    } else applyArt();
    if (!quiet) redraw();
    pumpArt();
  }
  async function logout() {
    persist();
    await syncNow();
    if (AC.state === 'in' && roster.dirty.some((id) => roster.ids.includes(id))) { // 못 올린 모험이 있으면 지우지 않는다
      const el = $('#acErr');
      if (el) { el.hidden = false; el.textContent = '아직 저장하지 못한 모험이 있어요. 인터넷 연결을 확인하고 다시 해 주세요.'; }
      return;
    }
    await AC.logout();
    roster.synced.forEach(dropLocal);
    Object.assign(roster, { uid: '', synced: [], dirty: [], gone: [] });
    if (!roster.ids.includes(roster.cur)) roster.cur = roster.ids[0] || '';
    loadSave(); saveRoster();
    closeModal(); go('title');
  }
  /** 계정 창. after 는 로그인·가입을 마친 뒤에 이어서 할 일. */
  // 간편가입 계정은 안에서만 쓰는 아이디 대신 가린 이름(구글 · ab***@gmail.com)을 보여 준다
  const acName = () => (AC.user && (AC.user.label || AC.user.login)) || '';
  const SOCIAL = { google: ['구글', '<span class="so-g">G</span>'], kakao: ['카카오', '<span class="so-k">💬</span>'] };
  /** 로그인 창 위쪽의 간편가입 단추. 서버에 켜져 있는 것만 보여 준다 (없으면 아무것도 안 보인다). */
  function socialButtons(join, err) {
    const box = $('#acSocial');
    if (!box) return;
    if (window.HERO_APP && !FLAGS.APP_SOCIAL_LOGIN) return; // 스토어 앱: 아이디·비밀번호만 (flags.js)
    AC.providers().then((p) => {
      const on = Object.keys(SOCIAL).filter((k) => p && p[k] && (!window.HERO_APP || AC.appLogin())); // 옛 앱(브라우저 로그인을 못 여는 앱)에서는 간편 로그인 단추를 숨긴다
      if (!on.length || !box.isConnected) return;
      box.innerHTML = `${on.map((k) => `<button type="button" class="social-btn ${k}" data-so="${k}">${SOCIAL[k][1]}${SOCIAL[k][0]}로 ${join ? '시작하기' : '로그인'}</button>`).join('')}<p class="ac-or"><span>또는 아이디로 ${join ? '가입' : '로그인'}</span></p>`;
      box.hidden = false;
      box.querySelectorAll('[data-so]').forEach((b) => b.addEventListener('click', () => {
        S.sfx('tap');
        if (join && !$('#acAgree').checked) return err('아래의 보호자 동의에 먼저 표시해 주세요.');
        box.querySelectorAll('button').forEach((x) => { x.disabled = true; });
        persist();
        Promise.resolve(AC.socialStart(b.dataset.so, join, join ? giftCode() : '')).then(() => { if (window.HERO_APP) box.querySelectorAll('button').forEach((x) => { x.disabled = false; }); }, () => { box.querySelectorAll('button').forEach((x) => { x.disabled = false; }); err('로그인 창을 열지 못했어요. 다시 눌러 주세요.'); });
      }));
    });
  }
  /** 계정 삭제 — 보호자가 비밀번호(간편가입은 방금 로그인)와 "삭제" 글자로 확인한다. 지우면 이 기기의 계정 캐릭터도 지운다. */
  function openDelete() {
    const nopw = !!(AC.user && AC.user.nopw);
    openModal(`<h2>계정 삭제</h2>
      <p class="sub">계정과 캐릭터·놀이 저장·그림·보호자 기록, 남은 충전 별과 이용권이 바로 지워지고 되살릴 수 없어요.<br>결제 주문 기록만 법에 따라 5년 보관한 뒤 지워요. 환불이 필요하면 지우기 전에 고객센터로 알려 주세요.</p>
      <div class="pin-form">${nopw ? '<p class="ac-note">간편 로그인 계정은 로그아웃했다가 다시 로그인하고 15분 안에 지울 수 있어요.</p>' : '<label class="pin-row">계정 비밀번호<input id="delPw" class="pin-in wide" type="password" autocomplete="current-password"></label>'}
        <label class="pin-row">확인 글자 <b>삭제</b><input id="delWord" class="pin-in wide" type="text" autocomplete="off" placeholder="삭제"></label></div>
      <p id="acErr" class="ac-err" hidden></p>
      <div class="btns"><button class="big-btn ghost small" data-act="close">돌아가기</button><button class="big-btn go" data-act="ok">계정 삭제</button></div>`, {
      ok: async (e) => {
        const btn = e.currentTarget, el = $('#acErr'), word = $('#delWord').value.trim(), pw = nopw ? '' : $('#delPw').value;
        const say = (t) => { el.hidden = false; el.textContent = t; S.sfx('nope'); };
        if (word !== '삭제') return say('확인 칸에 "삭제"라고 적어 주세요.');
        if (!nopw && !pw) return say('계정 비밀번호를 적어 주세요.');
        btn.disabled = true;
        try { await AC.deleteAccount(pw, word); }
        catch (err) { btn.disabled = false; return say(err.code ? err.message : '지금은 지울 수 없어요. 잠시 뒤에 다시 해 주세요.'); }
        roster.synced.forEach(dropLocal);
        Object.assign(roster, { uid: '', synced: [], dirty: [], gone: [] });
        if (!roster.ids.includes(roster.cur)) roster.cur = roster.ids[0] || '';
        loadSave(); saveRoster();
        openModal('<h2>계정을 지웠어요</h2><p class="sub">그동안 함께해 주셔서 고마워요.</p><div class="btns"><button class="big-btn" data-act="close">닫기</button></div>', { close: () => { closeModal(); go('title'); } }, 'has-back');
      },
      close: () => openAccount(),
    }, 'account has-back');
  }
  /** 아이디·비밀번호 계정에 구글(카카오)을 잇기 — 계정 비밀번호를 다시 적은 뒤에만 */
  function openLink(provider) {
    openModal(`<h2>${SOCIAL[provider][0]} 계정 잇기</h2>
      <p class="sub">이으면 아이디·비밀번호로도, ${SOCIAL[provider][0]}로도 이 계정에 로그인할 수 있어요.<br>계정 비밀번호를 한 번 더 적어 주세요.</p>
      <div class="pin-form"><label class="pin-row">계정 비밀번호<input id="linkPw" class="pin-in wide" type="password" autocomplete="current-password"></label></div>
      <p id="acErr" class="ac-err" hidden></p>
      <div class="btns"><button class="big-btn ghost small" data-act="close">돌아가기</button><button class="big-btn go" data-act="ok">${SOCIAL[provider][0]}로 넘어가기</button></div>`, {
      ok: async (e) => {
        const pw = $('#linkPw').value, btn = e.currentTarget, el = $('#acErr');
        const say = (t) => { el.hidden = false; el.textContent = t; };
        if (!pw) return say('계정 비밀번호를 적어 주세요.');
        if (window.HERO_APP) return say('간편 로그인 잇기는 휴대폰이나 컴퓨터의 인터넷 창(game.todayhero.co.kr)에서 할 수 있어요.');
        btn.disabled = true;
        try { const r = await AC.linkStart(provider, pw); await syncNow(); location.href = r.url; }
        catch (err) { btn.disabled = false; say(err.code ? err.message : '이 브라우저에서는 할 수 없어요.'); }
      },
      close: () => openAccount(),
    }, 'account has-back');
  }
  function openGift() {
    openModal(`<div class="big-em">🎁</div><h2>어린이집 번호</h2><p class="sub">안내문에 적힌 번호를 넣으면 이야기 이용권을 드려요. 계정마다 한 번이에요.</p>
      <label class="ac-gift"><input id="giftIn" type="text" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="예: ABCD-2345"></label>
      <div class="btns"><button class="big-btn ghost small" data-act="close">닫기</button><button class="big-btn go" data-act="ok">넣기</button></div>`,
    { close: closeModal, ok: () => { if (!giftCode($('#giftIn').value)) { S.sfx('nope'); FX.shake($('#giftIn')); return; } closeModal(); giftTry(); } }, 'account has-back');
  }
  function openAccount(after, tab = 'join', keepId = '', note = '') {
    if (AC.state === 'in') {
      const q = AC.quota || {};
      openModal(`<div class="big-em">👤</div><h2>${esc(acName())}</h2>
        <p class="sub">캐릭터와 모험이 이 계정에 저장돼요.<br>다른 기기에서도 로그인하면 이어서 놀 수 있어요.</p>
        <p class="ac-quota" id="acLink" hidden></p>
        <p class="ac-quota">🙋 캐릭터 ${roster.ids.length}명 · 한 명 더 만들기는 준비 중이에요</p>
        <p class="ac-quota">${!PHOTO_ON ? (AC.user.premium || passUntil() ? '🗝️ 이야기 이용권' : '🎫 무료 회원') : AC.user.premium ? '👑 결제 회원 · 사진으로 다시 그릴 수 있어요' : `${passUntil() ? '🗝️ 이야기 이용권' : '🎫 무료 회원'} · 사진 캐릭터 ${Math.min(AC.user.sheetMax || 1, AC.user.sheets || 0)}/${AC.user.sheetMax || 1}명`}</p>
        <p class="ac-quota">🎨 오늘 그린 그림 ${q.day || 0}/${q.dayMax || 0}장 · 지금까지 ${q.total || 0}/${q.totalMax || 0}장</p>
        <p class="ac-quota"><button type="button" class="link-btn" data-act="gift">🎁 어린이집에서 받은 번호 넣기</button></p>
        <p class="ac-note">로그아웃하면 이 기기에서는 캐릭터가 보이지 않고, 다시 로그인하면 돌아와요.</p>
        <p id="acErr" class="ac-err" hidden></p>
        <div class="btns"><button class="big-btn ghost small" data-act="out">로그아웃</button><button class="big-btn" data-act="close">닫기</button></div>
        <p class="ac-note"><button type="button" class="link-btn" data-act="del">계정 삭제</button> · <a href="https://todayhero.co.kr/privacy" target="_blank" rel="noopener">개인정보처리방침</a></p>`,
      { out: (e) => { e.currentTarget.disabled = true; logout(); }, close: closeModal, del: openDelete, gift: openGift }, 'account has-back');
      const line = $('#acLink');
      if (AC.user.social && SOCIAL[AC.user.social]) { line.hidden = false; line.textContent = AC.user.nopw ? `🔗 ${SOCIAL[AC.user.social][0]}로 로그인하는 계정이에요` : `🔗 ${AC.user.label || SOCIAL[AC.user.social][0]} 이어짐 · 아이디로도 로그인할 수 있어요`; }
      else AC.providers().then((p) => { // 아직 잇지 않은 아이디 계정: 켜져 있는 간편 로그인을 이을 수 있다
        const k = Object.keys(SOCIAL).find((x) => p && p[x]);
        if (!k || !line.isConnected || window.HERO_APP) return; // 잇기는 브라우저에서
        line.hidden = false;
        line.innerHTML = `<button type="button" class="link-btn">🔗 ${SOCIAL[k][0]} 계정 잇기</button>`;
        line.firstChild.addEventListener('click', () => { S.sfx('tap'); openLink(k); });
      });
      return;
    }
    const join = tab === 'join';
    openModal(`<div class="tabs"><button class="tab ${join ? 'on' : ''}" data-act="join">회원가입</button><button class="tab ${join ? '' : 'on'}" data-act="login">로그인</button></div>
      <div id="acSocial" class="ac-social" hidden></div>
      <form id="acForm" class="ac-form" novalidate>
        <div class="ac-fields">
          <label>아이디<input id="acId" type="text" maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="영문 소문자·숫자 4~20자"></label>
          <label>비밀번호<input id="acPw" type="password" maxlength="64" autocomplete="${join ? 'new-password' : 'current-password'}" placeholder="6자 이상"></label>
          ${join ? '<label>비밀번호 확인<input id="acPw2" type="password" maxlength="64" autocomplete="new-password" placeholder="한 번 더"></label>' : ''}
        </div>
        ${join ? `<label class="ac-agree"><input id="acAgree" type="checkbox"><span>${PHOTO_ON ? '저는 아이의 보호자이며, 캐릭터를 그리기 위해 <b>아이 사진을 Google 의 그림 AI(Gemini)로 보내는 것</b>에 동의해요. 사진은 서버에 저장하지 않고, 다 그린 그림만 계정에 보관해요.' : '저는 아이의 보호자이며, 아이가 이 계정으로 노는 것에 동의해요.'} <a href="https://todayhero.co.kr/terms" target="_blank" rel="noopener">이용약관</a>과 <a href="https://todayhero.co.kr/privacy" target="_blank" rel="noopener">개인정보처리방침</a>에도 동의해요.</span></label>` : ''}
        ${join ? `<label class="ac-gift"><span>🎁 어린이집에서 받은 번호 (있을 때만)</span><input id="acGift" type="text" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(giftCode())}" placeholder="예: ABCD-2345"></label>` : ''}
        <p id="acErr" class="ac-err" hidden></p>
        <div class="btns"><button type="button" class="big-btn ghost small" data-act="close">닫기</button><button type="submit" id="acGo" class="big-btn go">${join ? '회원가입' : '로그인'}</button></div>
        <p class="ac-note">${join ? '이메일을 받지 않아서 비밀번호를 잊으면 찾을 수 없어요. 꼭 적어 두세요.' : '아이디가 없으면 위의 회원가입을 눌러 주세요.'}</p>
      </form>`, {
      join: () => openAccount(after, 'join', $('#acId').value), login: () => openAccount(after, 'login', $('#acId').value), close: closeModal,
    }, 'account has-back');
    $('#acId').value = keepId;
    if (join) $('#acGift').addEventListener('input', (e) => giftCode(e.target.value));
    let sending = false;
    const err = (t) => { const el = $('#acErr'); el.hidden = false; el.textContent = t; S.sfx('nope'); FX.shake(el); };
    if (note) { const el = $('#acErr'); el.hidden = false; el.textContent = note; }
    socialButtons(join, err);
    $('#acForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (sending) return;
      const id = $('#acId').value.trim().toLowerCase(), pw = $('#acPw').value, btn = $('#acGo');
      if (!/^[a-z0-9_]{4,20}$/.test(id)) return err('아이디는 영문 소문자·숫자로 4~20자예요.');
      if (pw.length < 6) return err('비밀번호는 6자 이상으로 해 주세요.');
      if (join && pw !== $('#acPw2').value) return err('비밀번호 확인이 달라요. 다시 적어 주세요.');
      if (join && !$('#acAgree').checked) return err('보호자 동의에 표시해 주세요.');
      sending = true; btn.disabled = true; btn.textContent = '잠시만요…';
      try { await (join ? AC.signup(id, pw, true, giftCode()) : AC.login(id, pw)); }
      catch (e2) {
        sending = false;
        if (!$('#acGo')) return;
        btn.disabled = false; btn.textContent = join ? '회원가입' : '로그인';
        return err(e2.code ? e2.message : '이 브라우저에서는 할 수 없어요. 다른 브라우저로 해 주세요.');
      }
      closeModal(); S.sfx('win');
      if (idvGate(after)) return;
      if (after) after();
    });
  }

  // ── 본인인증 (포트원) ── 서버의 스위치(IDENTITY_REQUIRED)가 켜져 있을 때에만 쓰인다. 꺼져 있으면 이 창은 뜨지 않는다.
  const idv = () => (AC.user && AC.user.idv) || {};
  const loadScript = (src) => new Promise((res, rej) => { const t = document.createElement('script'); t.src = src; t.onload = res; t.onerror = () => rej(new Error('script')); document.head.appendChild(t); });
  /** 인증 창을 띄우고, 끝나면 받은 번호(imp_uid)를 돌려준다. 그만두면 null. */
  async function certify(impCode) {
    if (window.__idv) return window.__idv(impCode); // 시험용
    if (!window.IMP) await loadScript('https://cdn.iamport.kr/v1/iamport.js');
    window.IMP.init(impCode);
    return new Promise((res) => window.IMP.certification({ merchant_uid: `idv_${Date.now()}_${Math.floor(Math.random() * 1e6)}`, popup: true }, (r) => res(r && r.success && r.imp_uid ? r.imp_uid : null)));
  }
  /** 본인인증 창. must = 인증을 마쳐야 계정을 쓸 수 있는 때(새로 가입한 계정) — 돌아가기는 로그아웃이다. */
  function openIdentity(next, must) {
    const say = (t) => { const m = $('#idvMsg'); if (m) m.textContent = t || ''; };
    openModal(`
      <h2>🪪 보호자 본인인증</h2>
      <p class="sub">${must ? '가입을 마치려면 보호자의 본인인증이 필요해요.' : '결제하기 전에 보호자의 본인인증이 필요해요.'}<br>휴대폰으로 한 번만 하면 돼요. 만 14세 이상인 보호자가 해 주세요.</p>
      <p class="ac-note">인증한 때와 성인 여부만 보관하고, 이름·생년월일·전화번호는 보관하지 않아요.</p>
      <p class="store-note" id="idvMsg"></p>
      <div class="btns"><button class="big-btn go" data-act="ok">본인인증 하기</button><button class="big-btn ghost" data-act="close">${must ? '로그아웃' : '돌아가기'}</button></div>`, {
      ok: async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true; say('준비하고 있어요…');
        try {
          const cfg = await AC.identityConfig();
          if (!cfg.configured || !cfg.impCode) { btn.disabled = false; return say('본인인증은 준비 중이에요. 조금만 기다려 주세요.'); }
          say('인증 창에서 본인인증을 해 주세요.');
          const uid = await certify(cfg.impCode);
          if (!uid) { btn.disabled = false; return say('본인인증을 마치지 못했어요. 다시 해 주세요.'); }
          say('확인하고 있어요…');
          await AC.identityVerify(uid);
          closeModal(); S.sfx('win');
          if (next) next();
        } catch (err) { btn.disabled = false; say(err.code ? err.message : '본인인증 창을 열지 못했어요. 다시 해 주세요.'); }
      },
      close: must ? async () => { closeModal(); await logout(); go('title'); } : closeModal,
    }, 'has-back');
  }
  /** 본인인증을 마쳐야 쓸 수 있는 계정이면 인증 창을 띄우고 true */
  function idvGate(next) {
    if (AC.state !== 'in' || !idv().must) return false;
    openIdentity(next, true);
    return true;
  }
  /** 간편 로그인에서 돌아왔을 때(?social=…): 주소를 정리하고 결과를 알린다. */
  async function socialReturn() {
    const m = /[?&]social=(in|new|linked|taken|agree|fail|off|many)\b/.exec(location.search);
    await AC.ready;
    if (!m) { idvGate(); return; }
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* 주소를 못 고쳐도 계속한다 */ }
    const tell = (t) => openModal(`<h2>간편 로그인</h2><p class="sub">${t}</p><div class="btns"><button class="big-btn" data-act="close">닫기</button></div>`, { close: closeModal }, 'has-back');
    const why = m[1];
    if (why === 'in' || why === 'new') {
      if (AC.state !== 'in') return tell('로그인을 마치지 못했어요. 다시 해 주세요.');
      if (idvGate()) return;
      if (why === 'new') tell(`가입이 끝났어요! <b>${esc(acName())}</b><br>다음에도 같은 단추로 들어오면 돼요.`);
      return;
    }
    if (why === 'linked') return tell('계정이 이어졌어요. 이제 간편 로그인으로도 들어올 수 있어요.');
    if (why === 'taken') return tell('이 간편 로그인은 이미 다른 게임 계정에 쓰이고 있어서 이을 수 없어요.');
    if (why === 'agree') return openAccount(null, 'join', '', '처음 오셨네요! 아래의 보호자 동의에 표시한 뒤 다시 눌러 주세요.');
    tell(why === 'off' ? '지금은 이 간편 로그인을 쓸 수 없어요. 아이디로 해 주세요.' : why === 'many' ? '오늘은 더 할 수 없어요. 내일 다시 해 주세요.' : '간편 로그인을 마치지 못했어요. 다시 해 주세요.');
  }

  // ── 내 캐릭터 그림 그리기 ──────────────────────────────────
  // 사진으로 기준 그림(앞·옆·뒤)을 먼저 그리고(paintHero), 걷는 모습·옷·이야기 그림은 놀이 뒤에서 차례로 그린다(pumpArt).
  const PAL_CUTS = ['cut_portal', 'cut_jump', 'cut_rabbit_hurt', 'cut_pharmacy', 'cut_rabbit_happy']; // 단짝이 함께 나오는 그림
  const cutId = (c, p) => (PAL_CUTS.includes(c) && p !== 'byeol' ? `${c}_${p}` : c);
  const SUIT_WANT = '별을 더 모으면 이 옷을 입을 수 있어요!'; // 녹음된 대사 (tools/dump_lines.js)
  const SUIT_EM = { rabbit: '🐰', dino: '🦖', sport: '🎽', chef: '👨‍🍳', fire: '🚒', pirate: '🏴‍☠️', hanbok: '🎎', wizard: '🧙', space: '🚀', knight: '🛡️', king: '👑' };
  const artBusy = new Set(), artFails = {}, artEpoch = {};
  let artStop = ''; // 더 그릴 수 없는 까닭 (오늘 몫을 다 썼을 때 등)
  /** 이 캐릭터가 아직 못 받은 그림들, 그릴 차례대로 */
  function artJobs(s) {
    const p = MASCOTS[s.pal] ? s.pal : 'byeol', jobs = [];
    const add = (key, kind, more) => { if (!s.art[key]) jobs.push(Object.assign({ key, kind, ids: [key] }, more)); };
    const walk = (d) => add(`hero_${d}_1`, `walk_${d}`, { ids: [`hero_${d}_1`, `hero_${d}_2`] });
    const palCut = (c, more) => { if (s.pal) add(cutId(c, p), c, Object.assign({ pal: p }, more)); }; // 단짝을 고른 뒤에 그린다
    // 2026-12-21 원가 절감: 캐릭터 하나에 기준 그림 1 + 걷기 3 + 응원 1 + 핵심 장면 2 = 7장만 그린다(전에는 14장).
    //   · 1화 장면은 핵심 두 장면(아침에 눈뜨기 · 토끼를 구함)만 — 나머지 일곱 장면은 배경 위에 캐릭터를 세운다(story.js 의 bg · actors)
    //   · 핵심 장면은 이야기 모험에 처음 들어갈 때부터 그린다(s.artGo) — 이야기를 안 하는 아이에게는 그리지 않는다
    //   · 옷은 가진 옷 모두가 아니라 지금 입은 옷만 · 단짝을 바꾸면 핵심 장면 한 장만 다시
    walk('down'); walk('side');
    const worn = s.suit;
    if (worn && worn !== 'hero' && STOCK[`hero_suit_${worn}`]) { // 옷은 앞모습 한 장, 그리고 옆·뒷모습을 한 장에 함께
      add(`hero_suit_${worn}`, 'suit', { suit: worn });
      add(`hero_suit_${worn}_side`, 'suit_turn', { suit: worn, ids: [`hero_suit_${worn}_side`, `hero_suit_${worn}_up`], need: `hero_suit_${worn}` });
    }
    if (s.artGo && !(AC.user && AC.user.cuts === false)) {
      add('cut_wake1', 'cut_wake1');
      palCut('cut_rabbit_happy');
    }
    walk('up');
    add('hero_cheer', 'cheer');
    return jobs;
  }
  const artFail = (id, key) => artFails[`${id}/${key}`] || 0;
  /** 아직 그릴 수 있는 남은 그림 (세 번 틀린 그림은 그만둔다) */
  const artTodo = () => (PHOTO_ON && AC.state === 'in' && custom(save)
    ? artJobs(save).filter((j) => artFail(roster.cur, j.key) < 3 && (!j.need || save.art[j.need] || artFail(roster.cur, j.need) < 3)) : []);
  const artPending = (key) => !artStop && artTodo().some((j) => j.key === key);
  function pumpArt() {
    const id = roster.cur;
    if (AC.state !== 'in' || artStop || !custom(save) || !roster.synced.includes(id)) return;
    const want = screen === 'cut' && storyState.cut && storyState.cut.wait; // 이야기가 기다리는 그림 먼저
    const jobs = artTodo().filter((j) => !artBusy.has(`${id}/${j.key}`) && (!j.need || save.art[j.need]));
    if (want) jobs.sort((a, b) => (b.key === want) - (a.key === want));
    jobs.slice(0, Math.max(0, 3 - artBusy.size)).forEach((j) => runArt(id, j));
  }
  async function runArt(id, j) {
    const k = `${id}/${j.key}`, ep = artEpoch[id] || 0;
    let again = 0;
    artBusy.add(k);
    try {
      const art = await AC.gen(id, j.kind, { art: save.art, stock: (x) => STOCK[x] && STOCK[x].src, pal: j.pal, suit: j.suit, ids: j.ids });
      if ((artEpoch[id] || 0) === ep) gotArt(id, art);
    } catch (e) {
      if (e.status === 401) { applyArt(); redraw(); } // 로그인이 풀렸다
      else if (e.code === 'off' || (e.status === 429 && e.code !== 'slow')) artStop = e.message || '지금은 그림을 그릴 수 없어요.';
      else if (e.code === 'slow' || e.code === 'net') { artFails[k] = artFail(id, j.key) + 0.34; again = 15000; }
      else artFails[k] = artFail(id, j.key) + 1;
    }
    artBusy.delete(k);
    if (again) setTimeout(pumpArt, again); else pumpArt();
    artShow();
  }
  /** 새 그림을 받았다 → 그 캐릭터의 저장에 넣고 보이는 화면을 고친다 */
  function gotArt(id, art) {
    if (id === roster.cur) {
      Object.assign(save.art, art); persist(); applyArt();
      if (screen === 'modes') renderModes();
      if (!modal.hidden && sheet.classList.contains('closet')) openWardrobe();
    } else if (roster.ids.includes(id)) {
      const s = readJson(heroKey(id));
      if (s && s.hero) {
        s.art = Object.assign(s.art || {}, art); s.t = Date.now();
        try { localStorage.setItem(heroKey(id), JSON.stringify(s)); } catch (e) { /* 무시 */ }
        touch(id);
      }
    }
    syncSoon(3000);
  }
  function artShow() {
    if (screen === 'modes') artNote();
    const c = storyState.cut;
    if (screen === 'cut' && c && c.wait && (EP[c.wait] || !artPending(c.wait))) showCut(storyState.ch, c.s);
  }
  /** 대기실 안내: 그림 그리는 중 / 사진으로 내 모습 만들기 */
  function artNote() {
    const el = $('#lobbyNote');
    let text = '', act = '';
    if (GUEST) { text = PHOTO_ON ? '👤 회원가입하면 내 사진으로 캐릭터를 만들어요' : '👤 회원가입하면 모든 모험을 떠나요'; act = 'guest'; }
    else if (AC.state === 'in' && custom(save)) {
      const n = artTodo().length;
      text = !n ? '' : artStop ? `🎨 ${artStop}` : `🎨 이야기 그림을 그리는 중… ${n}장 남았어요`;
    } else if (AC.state === 'out' && hasArt(save)) { text = '👤 로그인하면 내 캐릭터가 돌아와요'; act = 'login'; }
    else if (PHOTO_ON && (AC.state === 'in' || AC.state === 'out') && !hasArt(save) && !photoLocked()) { text = '📷 사진으로 내 모습 만들기'; act = 'photo'; }
    el.hidden = !text; el.textContent = text; el.dataset.act = act;
    el.classList.toggle('cta', !!act);
  }
  $('#lobbyNote').addEventListener('click', (e) => {
    const act = e.currentTarget.dataset.act;
    if (!act) return;
    S.sfx('tap');
    if (act === 'guest') guestLock(); else if (act === 'photo') openSetup(false, 'modes'); else openAccount(null, 'login');
  });
  /** 사진을 보고 지금 캐릭터의 기준 그림을 그린다. 그리는 동안은 창을 닫을 수 없다. */
  async function paintHero(file) {
    const id = roster.cur, name = heroName(), redo = hasArt(save);
    openModal(`<div class="paint-anim"><span>🎨</span><i>✨</i></div><h2>${esc(name)}${josa(name, '을', '를')} 그리고 있어요</h2>
      <p class="sub">사진을 보고 꼭 닮은 주인공을 그려요.<br>1분쯤 걸려요. 화면을 끄지 말고 기다려 주세요.</p>
      <div class="paint-bar"><i></i></div>`, {}, 'paint');
    try {
      await syncNow(); // 캐릭터가 계정에 있어야 그림을 올릴 수 있다
      if (!roster.synced.includes(id)) throw new Error('캐릭터를 계정에 저장하지 못했어요. 인터넷 연결을 확인해 주세요.');
      const before = !redo ? null : async () => { // 다시 그리면 옛 그림은 모두 버린다
        artEpoch[id] = (artEpoch[id] || 0) + 1;
        Object.keys(artFails).forEach((k) => { if (k.startsWith(`${id}/`)) delete artFails[k]; });
        await AC.clearArt(id);
        if (id === roster.cur) { save.art = {}; persist(); }
      };
      let art = null;
      for (let n = 0; !art; n++) {
        try { art = await AC.gen(id, 'sheet', { photo: file, before }); }
        catch (e) { if (n || !['split', 'blank', 'draw', 'slow'].includes(e.code)) throw e; } // 한 번은 다시 그려 본다
      }
      gotArt(id, art);
      setPhoto(null);
      go('modes');
      S.sfx('win'); confetti(40);
      openModal(`<h2>짜잔! ${esc(name)} 완성!</h2><div class="paint-done">${heroPic(save, 'hero')}</div>
        <p class="sub">걷는 모습과 이야기 그림도 이어서 그릴게요.<br>그리는 동안 먼저 놀아도 돼요!</p>
        <div class="btns"><button class="big-btn go" data-act="ok">모험 시작 ▶</button></div>`, { ok: closeModal }, 'paint');
      syncNow(); pumpArt();
    } catch (e) {
      S.sfx('nope');
      if (e.code === 'premium') { // 무료로 그릴 수 있는 사진 캐릭터를 이미 그린 계정
        if (AC.user && (AC.user.sheets || 0) < (AC.user.sheetMax || 1)) AC.user.sheets = AC.user.sheetMax || 1;
        setPhoto(null);
        openModal(`<div class="big-em">🔒</div><h2>지금은 더 그릴 수 없어요</h2><p class="sub">${esc(e.message)}<br>자세한 것은 보호자 화면에서 볼 수 있어요.</p>
          <div class="btns"><button class="big-btn go" data-act="skip">${hasArt(save) ? '지금 모습으로 놀기' : '기본 주인공으로 놀기'}</button></div>`, { skip: () => { closeModal(); go('modes'); } }, 'paint');
        return;
      }
      openModal(`<div class="big-em">😢</div><h2>그림을 그리지 못했어요</h2><p class="sub">${esc(e.message || '잠시 뒤에 다시 해 주세요.')}</p>
        <div class="btns"><button class="big-btn go" data-act="again">다시 해 보기</button>
          <button class="big-btn ghost small" data-act="photo">다른 사진 고르기</button>
          <button class="big-btn ghost small" data-act="skip">${hasArt(save) ? '지금 모습으로 놀기' : '기본 주인공으로 놀기'}</button></div>`, {
        again: () => paintHero(file),
        photo: () => { closeModal(); openSetup(false, 'modes'); },
        skip: () => { closeModal(); setPhoto(null); go('modes'); },
      }, 'paint');
    }
  }

  // ── 출석 ──────────────────────────────────────────────────
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  /** 하루에 한 번, 대기실에 들어오면 출석 별을 준다 (캐릭터마다). 다른 창이 떠 있으면 다음에 들어올 때 준다. */
  function attend() {
    if (!save.hero || save.day === today()) return;
    setTimeout(() => {
      if (screen !== 'modes' || !modal.hidden || !save.hero || save.day === today()) return;
      save.day = today(); save.days = (save.days || 0) + 1; save.stars += STAR.attend;
      persist();
      S.sfx('win'); confetti(24);
      openModal(`<div class="rays"></div><div class="big-em">📅</div><h2>출석 선물!</h2>
        <p class="sub">${save.days}번째 출석이에요. 내일도 또 만나요!</p>
        <div class="reward-row"><div class="reward-star">⭐<b>+${STAR.attend}</b></div></div>
        <div class="btns"><button class="big-btn go" data-act="ok">고마워!</button></div>`, { ok: () => { closeModal(); hush(); } }, 'reward');
      $('#modesStars').textContent = starN();
      speak(ATTEND);
    }, 500);
  }

  // ── 모드 고르기 ───────────────────────────────────────────
  function modeProgress(m) {
    return { done: m.worlds.filter((w) => save.done[w.id]).length, total: m.worlds.length };
  }
  // 대기실 오른쪽은 네 쪽이다: 기초 공부(낱자부터 따라 쓰기) · 영어(en_boot.js → english.js) · 모험 · 놀이(play.js). 마을은 큰 단추로 들어간다. 아직 아무 모험도 안 한 아이는 기초 공부부터 보여 준다.
  const lobbyTab = () => (save.tab && save.tab !== 'town' ? save.tab : null) || (Object.keys(save.done).length || Object.keys(save.words).length ? 'adv' : 'study');
  function renderModes() {
    const pet = Pet.info(), tab = lobbyTab();
    document.querySelectorAll('#lobbyTabs .lobby-tab').forEach((b) => {
      b.classList.toggle('on', b.dataset.tab === tab);
      b.setAttribute('aria-selected', b.dataset.tab === tab);
    });
    $('#lobbyTabs .lobby-new').hidden = tab === 'study' || !Study.fresh();
    $('#modesHero').innerHTML = EP.hero_face ? imgTag(EP.hero_face.src, 'me-face') : H.svg(save.hero);
    $('#lobbyHero').innerHTML = `${heroPic(save)}<span class="lobby-tag">👒 옷 갈아입기</span>`;
    $('#lobbyPet').innerHTML = `${imgTag(pet.src, 'lobby-pet-img')}<span class="lobby-tag">${pet.none ? '🥚 알 고르기' : `${esc(pet.name)} · ${pet.stage}`}</span>${pet.alert ? '<i class="lobby-alert">!</i>' : ''}`;
    $('#lobbyPet').style.setProperty('--tall', pet.tall);
    $('#lobbyRoom').style.backgroundImage = EP.pet_room ? `url(${EP.pet_room.src})` : '';
    artNote();
    $('#modesName').textContent = heroName();
    $('#modesLv').textContent = `Lv.${save.lv}`;
    $('#modesStars').textContent = starN();
    $('#modeCards').dataset.tab = tab;
    const vg = Village.lobby(); // 마을은 쪽이 아니라 큰 단추 하나로 들어간다(들어가면 걸어 다닌다)
    $('#villageNote').textContent = vg.note; $('#villageAlert').hidden = !vg.alert;
    $('#modeCards').innerHTML = tab === 'study' ? Study.cards() : tab === 'en' ? EN.cards() : tab === 'play' ? Places.cards() : MODES.map((m) => {
      const pr = modeProgress(m);
      return `<button class="mode-card" data-mode="${m.id}" style="--mc:${m.color}">
        <span class="mc-icon">${m.icon}</span>
        <b>${m.name}</b><small>${m.desc}</small>
        <span class="mc-prog"><i style="width:${(pr.done / pr.total) * 100}%"></i></span>
        <em>${m.unit} ${pr.done}/${pr.total}</em>
        <span class="mc-free">${FREE_ALL ? '지금 무료' : subscribed() ? '모두 열림' : '처음 두 편 무료'}</span>
      </button>`;
    }).join('') + `<button class="mode-card pet-card" data-mode="pet" style="--mc:#ff7fa8">
        <span class="mc-icon">${imgTag(pet.src, 'mc-pet')}</span>
        <b>단짝 키우기</b><small>알에서 깨워 돌봐 줘요</small>
        <span class="mc-prog"><i style="width:${pet.grow * 100}%"></i></span>
        <em>${pet.none ? '알을 골라요' : `${pet.name} · ${pet.stage}`}</em>
        ${pet.alert ? '<span class="mc-alert">!</span>' : ''}
      </button>`;
    $('#btnVillage').classList.toggle('g-lock', GUEST);
    if (GUEST) $('#villageAlert').hidden = true;
    if (GUEST) {
      $('#modeCards').querySelectorAll('.mode-card').forEach((c) => {
        const ok = c.dataset.study ? GUEST_STUDY.includes(c.dataset.study) : c.dataset.ensec ? GUEST_EN.includes(c.dataset.ensec) : c.dataset.mode === 'pet' || c.dataset.mode === 'story';
        if (!ok) { c.classList.add('g-lock'); c.insertAdjacentHTML('beforeend', '<i class="g-lock-i" aria-hidden="true">🔒</i>'); }
      });
    }
  }
  $('#btnVillage').addEventListener('click', () => { if (GUEST) { guestLock(); return; } S.sfx('good'); Village.open(); });
  $('#lobbyTabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (!b || b.dataset.tab === lobbyTab()) return;
    if (GUEST && b.dataset.tab === 'play') { guestLock(); return; }
    S.sfx('tap');
    save.tab = b.dataset.tab; persist();
    renderModes();
  });
  $('#modeCards').addEventListener('click', (e) => {
    if (GUEST && e.target.closest('.g-lock')) { guestLock(); return; }
    const st = e.target.closest('[data-study]');
    if (st) { S.sfx('good'); Study.open(st.dataset.study); return; }
    const mv = e.target.closest('[data-enmove]'); // 기초 공부에 있던 알파벳은 영어 쪽으로 옮겼다
    if (mv) { S.sfx('good'); save.tab = 'en'; persist(); renderModes(); return; }
    const es = e.target.closest('[data-ensec]');
    if (es) { S.sfx('good'); EN.open(es.dataset.ensec); return; }
    if (Places.tap(e.target)) return; // 놀러 가기: 오늘의 초대 · 장소 · 오늘의 이야기
    const pl = e.target.closest('[data-play]');
    if (pl) { S.sfx('good'); Play.open(pl.dataset.play); return; }
    const b = e.target.closest('[data-mode]');
    if (!b) return;
    S.sfx('good');
    if (b.dataset.mode === 'pet') { go('pet'); return; }
    if (GUEST) { guestTale(); return; }
    save.mode = b.dataset.mode; persist();
    go('map');
  });
  $('#btnWardrobe').addEventListener('click', () => { if (GUEST) guestLock(); else openWardrobe(); });
  $('#lobbyHero').addEventListener('click', () => { if (GUEST) { guestLock(); return; } S.sfx('tap'); openWardrobe(); });
  $('#lobbyPet').addEventListener('click', () => { S.sfx('good'); go('pet'); });
  $('#btnBook2').addEventListener('click', () => { if (GUEST) guestLock(); else openBook(); });

  // ── 단짝 친구 고르기 ───────────────────────────────────────
  // 이야기 모험을 처음 할 때 함께 다닐 친구를 고른다. 친구를 누르면 자기소개를 하고, 고르면 그 친구가 이야기를 안내한다.
  function renderPals() {
    $('#palsBack').dataset.go = save.pal ? 'map' : 'modes';
    // 키우는 단짝이 있으면 맨 앞에 나온다 — 고르면 그 단짝이 모험을 따라온다
    const p = myPet(), mine = !!petPal();
    if (p && !save.petAsked) { save.petAsked = true; persist(); }
    const petCard = p ? `<button class="pal-card mine ${mine ? 'on' : ''}" data-pal="pet"><i class="pal-ribbon">내가 키운 단짝</i>
        <span class="pal-pic">${imgTag(petLook(p), 'pal-img')}</span>
        <b>${esc(Pet.name())}</b><small>${MASCOTS[p.kind].kind} · ${Pet.info().stage}</small>
      </button>` : '';
    $('#palCards').classList.toggle('six', !!p);
    $('#palCards').innerHTML = petCard + Object.keys(PALS).map((id) => {
      const m = MASCOTS[id], art = EP[`npc_${id}`];
      return `<button class="pal-card ${save.pal === id && !mine ? 'on' : ''}" data-pal="${id}">
        <span class="pal-pic">${art ? imgTag(art.src, 'pal-img') : '<span class="avatar"></span>'}</span>
        <b>${m.name}</b><small>${m.kind}</small>
      </button>`;
    }).join('');
    $('#palCards').querySelectorAll('.avatar').forEach((el) => setAvatar(el, el.closest('[data-pal]').dataset.pal));
    $('#palCards').scrollLeft = 0;
    say('narr', '함께 모험할 단짝 친구를 골라 보세요! 친구를 누르면 자기소개를 해 줘요.', [], 'pals');
  }
  $('#palCards').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pal]');
    if (!b) return;
    const id = b.dataset.pal, m = MASCOTS[id], p = myPet();
    S.sfx('good');
    $('#palCards').querySelectorAll('.pal-card').forEach((el) => el.classList.toggle('on', el === b));
    const pickPal = (kind, pet) => { hush(); save.pal = kind; save.palPet = pet; altLines.clear(); persist(); pumpArt(); S.sfx('win'); go('map'); };
    if (id === 'pet') {
      if (!p) return;
      const name = Pet.name();
      return say('mypet', Pet.TALK.go, [{ label: `${name}${josa(name, '이랑', '랑')} 갈래! ▶`, cls: 'go', fn: () => pickPal(p.kind, true) }], 'pals');
    }
    say(id, m.intro, [{ label: `${m.name}${josa(m.name, '이랑', '랑')} 갈래! ▶`, cls: 'go', fn: () => pickPal(id, false) }], 'pals');
  });
  $('#mapPal').addEventListener('click', () => { hush(); S.sfx('tap'); go('pals'); });

  // ── 단계 지도 ─────────────────────────────────────────────
  function renderMap() {
    const m = MODES.find((v) => v.id === save.mode) || MODES[0];
    $('#mapTitle').textContent = `${m.icon} ${m.name}`;
    $('#mapStars').textContent = starN();
    const tale = taleMode(m.id);
    $('#mapPal').hidden = !tale;
    if (tale) setAvatar($('#mapPal .avatar'), speakerOf('pal').face);
    const curId = (m.worlds.find((w) => unlockState(w) === 'open' && !save.done[w.id]) || {}).id;
    const nodes = m.worlds.map((w, i) => {
      const st = unlockState(w), done = !!save.done[w.id], p = save.prog[w.id] || { q: 0 };
      const cur = w.id === curId;
      const badge = done ? '<i class="nb done">✓</i>' : st === 'premium' ? '<i class="nb crown">👑</i>' : st === 'locked' ? '<i class="nb lock">🔒</i>' : '';
      return `<button class="node ${st} ${done ? 'done' : ''} ${cur ? 'cur' : ''} ${i % 2 ? 'low' : 'high'}" data-world="${w.id}" style="--mc:${m.color}">
        <span class="n-ico">${worldIcon(w)}${badge}</span>
        <span class="n-step">${w.tag || `${m.unit} ${w.step}`}</span>
        <b class="n-name">${w.name}</b>
        <small class="n-focus">${w.focus}</small>
        <span class="n-dots">${w.tale ? w.steps.map((s, k) => `<i class="${k < (save.story[w.id] || 0) || save.done[w.id] ? 'ok' : ''}"></i>`).join('')
          : w.quests.map((q, k) => `<i class="${k < p.q ? 'ok' : ''}"></i>`).join('')}</span>
      </button>`;
    }).join('');
    $('#mapPath').innerHTML = `<div class="path-line"></div>${nodes}`;
    const cur = $('#mapPath .node.cur') || $('#mapPath .node');
    if (cur) setTimeout(() => cur.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }), 80);
    say(tale ? 'pal' : m.worlds[0].guide, m.id === 'story' ? withName('{name}가 주인공인 동화 속으로 들어가 볼까? 1화부터 시작해 보자!')
      : m.id === 'storyen' ? withName('{name}야, 이야기 속에서 영어 낱말을 만나 보자! 1화부터 시작해 볼까?')
        : m.id === 'math' ? withName('덧셈, 뺄셈, 곱셈, 나눗셈! {name}가 하고 싶은 것부터 골라 봐!')
          : m.id === 'history' ? '포탈을 타고 옛날 우리나라로 떠나 볼까? 고조선부터 차례로 가 보자!'
            : '비행기를 타고 세계 여행을 떠나 볼까? 가고 싶은 나라를 골라 봐!', [], 'map');
  }
  /** 아직 열지 않은 이야기 (STORY_LOCK 을 켰을 때만 나온다). 아이 화면이라 돈 이야기는 없다: 별로 열거나, 부모님을 부른다. */
  function storyLock(w) {
    S.sfx('nope'); seen('lock');
    const lack = STORY_PRICE - starN();
    openModal(`<div class="big-em">🗝️</div><h2>${w.name}</h2>
      <p class="sub">처음 두 이야기는 그냥 볼 수 있어요.<br>이 이야기는 <b>별 ${STORY_PRICE}개</b>로 열어요. 한 번 열면 계속 볼 수 있어요.</p>
      <div class="star-pill big">⭐ <b>${starN()}</b></div>
      <div class="btns">${lack > 0 ? `<button class="big-btn" disabled>별 ${lack}개 더 모으면 열 수 있어요</button>` : `<button class="big-btn go" data-act="open">⭐ ${STORY_PRICE}개로 열기</button>`}
        <button class="big-btn ghost hold small" data-act="parent">부모님 확인 (꾹 누르기)</button><button class="big-btn ghost" data-act="close">닫기</button></div>`, {
      open: (e) => spendStars(STORY_PRICE, `story:${w.id}`, (ok) => {
        if (!ok) { S.sfx('nope'); if (e && e.currentTarget) FX.shake(e.currentTarget); return; }
        (save.storyOwn || (save.storyOwn = {}))[w.id] = 1; persist();
        S.sfx('buy'); closeModal(); confetti(30);
        if (screen === 'map') renderMap();
      }),
      parent: openParent, close: closeModal,
    }, 'has-back');
  }
  $('#mapPath').addEventListener('click', (e) => {
    const b = e.target.closest('[data-world]');
    if (!b) return;
    const w = WORLDS[b.dataset.world], st = unlockState(w);
    if (w.tale) {
      if (st === 'locked') { S.sfx('nope'); FX.shake(b); return say('pal', '앞 이야기를 먼저 끝내면 열려! 차례대로 해 보자.', [], 'map'); }
      if (st !== 'open') return storyLock(w);
      S.sfx('portal'); passEnter(w);
      return startStory(w);
    }
    if (st === 'premium') return storyLock(w);
    if (st === 'locked') { S.sfx('nope'); FX.shake(b); return say(w.guide, '앞 단계를 먼저 끝내면 열려! 하나씩 해 보자.', [], 'map'); }
    S.sfx('portal'); passEnter(w);
    save.world = w.id; persist();
    go('world');
  });

  // ── 월드: 직접 조작하는 횡스크롤 ───────────────────────────
  // 좌표는 픽셀. x 는 월드 왼쪽에서, y 는 땅(장면 아래 8%)에서 잰 높이.
  const scene = $('#scene');
  const GROUND = 0.08;
  const PLATFORMS = [{ x: 10, w: 7, y: 0.30 }, { x: 23, w: 8, y: 0.34 }, { x: 38, w: 7, y: 0.42 },
    { x: 53, w: 8, y: 0.32 }, { x: 67, w: 7, y: 0.44 }, { x: 82, w: 8, y: 0.34 }];
  const SPAWNS = [[22, 0], [26, 1], [37, 1], [52, 0], [56, 0], [67, 1], [83, 0], [86, 1]];
  const MOB_HP = 60, MOB_EXP = 12;
  const expNeed = (lv) => 40 + lv * 30;

  let busy = false, els = {}, G = null, raf = 0, lastT = 0;
  const input = { left: false, right: false, jump: false, atk: false, up: false };

  function spots() {
    const w = world(), p = P();
    if (w.story) {
      const s = w.story.step;
      const list = s.spots.some((v) => v.portal) ? [] : [{ id: 'toMap', x: 3, label: '지도로', portal: true }];
      return list.concat(s.spots.map((v) => (v.portal ? { id: v.id, x: v.x, label: v.label, portal: true }
        : { id: v.id, x: v.x, icon: v.icon, label: v.label, cls: v.id === s.target ? 'npc' : 'happy', extra: v.id === s.target ? '<i class="mark ex">!</i>' : '' })));
    }
    const list = [{ id: 'toMap', x: 3, label: '지도로', portal: true }];
    w.quests.forEach((q, i) => {
      if (i > p.q) { list.push({ id: q.id, x: q.x, icon: npcArt(q, 'npc-img'), label: '???', cls: 'hidden-npc' }); return; }
      const helped = i < p.q;
      if (helped && q.buddy) return; // 동료가 된 친구는 주인공을 따라다닌다
      let extra;
      const fixedArt = () => (q.fixed && q.fixed === q.item ? itemArt(q) : q.fixed);
      if (helped) extra = q.fixed ? `<i class="fixed">${fixedArt()}</i>` : '';
      else {
        extra = `<i class="trouble">${q.flag || q.trouble}</i>`;
        extra += p.step === 2 ? `<i class="mark go">${itemArt(q)}</i>` : '<i class="mark ex">!</i>';
      }
      list.push({ id: q.id, x: q.x, icon: npcArt(q, 'npc-img'), label: q.npc, cls: helped ? 'happy' : 'npc', extra, fixedArt: fixedArt() });
    });
    return list;
  }
  const targetId = () => (world().story ? world().story.step.target : allDone() ? null : quest().id);

  function renderScene() {
    const w = world(), name = w.theme;
    const art = window.Art.scene(name, WORLD_W, { rainbow: allDone(), complete: allDone() });
    const target = targetId();
    let track = `<div class="ground">${art.ground}</div>`;
    PLATFORMS.forEach((p) => { track += `<div class="plat ${A.misc.platform ? 'has-img' : ''}" style="left:${p.x}%;width:${p.w}%;bottom:calc(${p.y * 100}% - 5.5cqh)${A.misc.platform ? `;background-image:url('${A.misc.platform}')` : ''}"></div>`; });
    spots().forEach((s) => {
 if (s.portal) track += `<button class="portal ${A.misc.portal ? 'has-img' : ''} ${s.id === target ? 'target' : ''}" data-spot="${s.id}" style="left:${s.x}%;bottom:${GROUND * 100}%">${A.misc.portal ? imgTag(A.misc.portal, 'portal-img') : '<span class="swirl"></span>'}<span class="lab">${s.label}</span></button>`;
      else track += `<button class="spot ${s.cls || ''} ${s.id === target ? 'target' : ''}" data-spot="${s.id}" style="left:${s.x}%;bottom:${GROUND * 100}%"><span class="shadow"></span><span class="ico">${s.icon}${s.extra || ''}</span><span class="lab">${s.label}</span></button>`;
    });
    const bud = hasBuddy();
    if (bud) track += `<div class="buddy" id="buddyEl"><span class="shadow"></span><div class="flipper">${bud.buddy}</div></div>`;
    track += `<div class="hero-el idle" id="heroEl"><span class="shadow"></span><div class="flipper">${heroPic(save)}</div><span class="hero-name">${heroName()}</span></div>`;
    scene.className = `scene ${name}`;
    scene.innerHTML = `<div class="view">${art.back}<div class="track" style="width:${WORLD_W * 100}%">${track}</div>${art.front}</div>
      <div class="minimap"><b>${worldIcon(w)} ${w.name}</b><div class="mm"></div></div>
      <div class="controls">
        <div class="pad"><button class="ctl" data-k="left" aria-label="왼쪽">◀</button><button class="ctl" data-k="right" aria-label="오른쪽">▶</button></div>
        <div class="acts"><button class="ctl up" data-k="up" aria-label="말 걸기">▲</button><button class="ctl big atk" data-k="atk" aria-label="공격">✨</button><button class="ctl big jmp" data-k="jump" aria-label="점프">점프</button></div>
      </div>`;
    els = { track: scene.querySelector('.track'), hero: $('#heroEl'), buddy: $('#buddyEl'), pars: [...scene.querySelectorAll('.par')], mm: scene.querySelector('.mm'), up: scene.querySelector('.ctl.up') };
    bindControls();
    initWorld();
    renderHud();
    renderExp();
  }

  // 한 판 = 친구 한 명을 돕는 동안. n 은 이번 판에 주운 별, sum 은 이번 판에 번 별.
  // 주울 수 있는 별은 한 판에 STAR.pick 개까지 — 장면을 다시 열거나 몬스터를 계속 잡아도 더 나오지 않는다.
  function round() {
    const k = `${save.world}:${P().q}`;
    if (!save.round || save.round.k !== k) save.round = { k, n: 0, sum: 0 };
    return save.round;
  }
  /** 별을 번다. how: 'pick' 주운 별 · 'round' 이번 판에 번 별 · 없으면 판과 상관없는 별 */
  function earn(n, how) {
    save.stars += n;
    if (how) { const r = round(); r.sum += n; if (how === 'pick') r.n += n; }
  }
  const starsOut = () => G.coins.filter((c) => !c.got).length + G.drops.filter((d) => d.kind === 'star' && !d.got).length;

  function initWorld() {
    const sw = scene.clientWidth, sh = scene.clientHeight;
    const Wpx = WORLD_W * sw;
    const hh = clamp(sh * 0.36, 76, 190);
    const startPct = save.pos[save.world] != null ? save.pos[save.world] : 7;
    G = {
      sw, sh, Wpx, cam: 0,
      hero: { x: (startPct / 100) * Wpx, y: 0, vx: 0, vy: 0, ground: true, face: 1, h: hh, w: hh * 100 / 170, inv: 0, atk: 0, walkT: 0, kb: 0 },
      buddy: els.buddy ? { x: (startPct / 100) * Wpx - 50, y: 0 } : null,
      plats: PLATFORMS.map((p) => ({ x0: ((p.x - p.w / 2) / 100) * Wpx, x1: ((p.x + p.w / 2) / 100) * Wpx, y: (p.y - GROUND) * sh })),
      objs: spots().map((s) => ({ s, x: (s.x / 100) * Wpx, el: scene.querySelector(`[data-spot="${s.id}"]`) })),
      mobs: [], drops: [], coins: [], auto: null, near: null,
    };
    els.hero.style.width = `${G.hero.w}px`;
    // 발판 위 별: 이번 판에 아직 주울 수 있는 만큼만, 발판마다 하나씩 (나머지는 몬스터가 떨어뜨린다)
    const coins = clamp(STAR.pick - round().n, 0, PLATFORMS.length);
    for (let k = 0; k < coins; k++) {
      const pi = Math.floor((k * PLATFORMS.length) / coins), x = (PLATFORMS[pi].x / 100) * Wpx, y = G.plats[pi].y + sh * 0.06;
      const el = document.createElement('span');
      el.className = 'coin'; el.innerHTML = A.misc.coin ? imgTag(A.misc.coin) : '⭐';
      el.style.left = `${x}px`; el.style.bottom = `${y + GROUND * sh}px`;
      els.track.appendChild(el);
      G.coins.push({ x, y, el });
    }
    SPAWNS.forEach(([x, k]) => spawnMob((x / 100) * Wpx, k));
    G.cam = clamp(G.hero.x - sw * 0.5, 0, Wpx - sw);
    buildMinimap();
    render();
    if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(loop); }
  }

  function spawnMob(x, k) {
    const T = window.Art.THEMES[world().theme] || window.Art.THEMES.forest;
    const [kind, name, c1, c2] = T.mobs[k % T.mobs.length];
    const size = clamp(G.sh * 0.17, 46, 100);
    const el = document.createElement('div');
    el.className = `mob ${kind}`;
    el.style.width = `${size}px`;
    el.innerHTML = `<span class="shadow"></span><div class="hpbar"><i style="width:100%"></i></div><div class="body"><div class="bob">${A.mob[`${world().theme}_${k % T.mobs.length}`] ? imgTag(A.mob[`${world().theme}_${k % T.mobs.length}`], 'mob-img') : window.Art.mob(kind, c1, c2)}</div></div>`;
    els.track.appendChild(el);
    G.mobs.push({ x, home: x, y: 0, vx: 0, dir: Math.random() < 0.5 ? -1 : 1, hp: MOB_HP, kind, k, name, el, size, t: Math.random() * 2, dead: false, kb: 0 });
  }

  function bindControls() {
    scene.querySelectorAll('.ctl').forEach((b) => {
      const k = b.dataset.k;
      const on = (e) => { e.preventDefault(); e.stopPropagation(); S.unlock(); input[k] = true; b.classList.add('on'); if (G) G.auto = null; };
      const off = (e) => { e.stopPropagation(); input[k] = false; b.classList.remove('on'); };
      b.addEventListener('pointerdown', on);
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => b.addEventListener(t, off));
      b.addEventListener('click', (e) => e.stopPropagation());
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }
  const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ' ': 'jump', Alt: 'jump', Control: 'atk', z: 'atk', x: 'jump', a: 'left', d: 'right', w: 'up' };
  window.addEventListener('keydown', (e) => {
    const k = KEYS[e.key]; if (!k || screen !== 'world' || !modal.hidden) return;
    e.preventDefault(); S.unlock(); input[k] = true; if (G) G.auto = null;
  });
  window.addEventListener('keyup', (e) => { const k = KEYS[e.key]; if (k) input[k] = false; });

  function loop(t) {
    raf = 0;
    if (screen !== 'world' || !G) return;
    const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
    if (modal.hidden && !busy) step(dt);
    render();
    raf = requestAnimationFrame(loop);
  }

  function step(dt) {
    const h = G.hero, sh = G.sh;
    const speed = sh * 0.95, grav = sh * 3.4, jumpV = sh * 1.6;
    let dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (G.auto) {
      const dx = G.auto.x - h.x;
      if (Math.abs(dx) < 8) { const cb = G.auto.cb; G.auto = null; dir = 0; if (cb) cb(); }
      else dir = Math.sign(dx);
    }
    if (h.kb > 0) h.kb -= dt; else h.vx = dir * speed;
    if (dir) h.face = dir;
    if (input.jump && h.ground) { h.vy = jumpV; h.ground = false; S.sfx('jump'); }
    h.vy -= grav * dt;
    const prevY = h.y;
    h.x = clamp(h.x + h.vx * dt, h.w / 2, G.Wpx - h.w / 2);
    h.y += h.vy * dt;
    h.ground = false;
    if (h.y <= 0) { if (h.vy < -sh * 1.5) dust(h.x); h.y = 0; h.vy = 0; h.ground = true; }
    else if (h.vy <= 0) {
      for (const p of G.plats) { if (h.x > p.x0 && h.x < p.x1 && prevY >= p.y - 1 && h.y <= p.y) { h.y = p.y; h.vy = 0; h.ground = true; break; } }
    }
    if (h.ground && h.vx) { h.walkT += dt; if (h.walkT > 0.28) { h.walkT = 0; S.sfx('foot'); dust(h.x); } }
    if (h.atk > 0) h.atk -= dt;
    if (input.atk && h.atk <= 0) attack();
    if (h.inv > 0) h.inv -= dt;
    G.near = null;
    let best = sh * 0.2;
    G.objs.forEach((o) => { const d = Math.abs(o.x - h.x); if (d < best && h.y < sh * 0.1) { best = d; G.near = o; } });
    if (input.up && G.near) { input.up = false; interact(G.near); }
    G.mobs.forEach((m) => stepMob(m, dt));
    G.drops.forEach((d) => {
      if (d.got) return;
      d.vy -= grav * dt; d.y = Math.max(d.floor, d.y + d.vy * dt); if (d.y === d.floor) d.vy = 0;
      d.age += dt;
      if (d.age > 0.4 && Math.abs(d.x - h.x) < h.w * 0.7 && Math.abs(d.y - h.y) < sh * 0.2) pickup(d);
    });
    G.coins.forEach((c) => {
      if (!c.got && Math.abs(c.x - h.x) < h.w * 0.6 && h.y + h.h * 0.8 > c.y && h.y < c.y + sh * 0.05) {
        c.got = true; c.el.remove();
        S.sfx('coin'); earn(1, 'pick'); gainExp(2); persist();
        $('#stars').textContent = starN();
        FX.floatAt(els.hero, '+1', 'gold');
      }
    });
    if (G.buddy) {
      const tx = h.x - h.face * h.w * 0.9;
      G.buddy.x += (tx - G.buddy.x) * Math.min(1, dt * 4);
      G.buddy.y += (h.y - G.buddy.y) * Math.min(1, dt * 6);
      G.buddy.face = Math.sign(h.x - G.buddy.x) || 1;
    }
  }

  function stepMob(m, dt) {
    if (m.dead) return;
    const sh = G.sh, h = G.hero;
    m.t -= dt;
    if (m.kb > 0) { m.kb -= dt; m.x += m.vx * dt; m.vx *= 0.9; }
    else {
      if (m.t <= 0) { m.t = 1 + Math.random() * 2.5; m.dir = Math.random() < 0.25 ? 0 : (Math.random() < 0.5 ? -1 : 1); }
      if (Math.abs(m.x - m.home) > sh * 0.5) m.dir = Math.sign(m.home - m.x);
      m.x += m.dir * sh * (m.kind === 'slime' ? 0.18 : 0.26) * dt;
    }
    // 부딪히면 살짝 튕겨 나간다 (다치지 않음). 위에서 밟으면 몬스터가 맞는다.
    const dx = h.x - m.x;
    if (Math.abs(dx) < (h.w + m.size) * 0.38 && h.y < m.size * 0.75) {
      if (h.vy < 0 && h.y > m.size * 0.35) { h.vy = sh * 1.1; hitMob(m, 15 + Math.floor(Math.random() * 10), false, true); }
      else if (h.inv <= 0) {
        h.inv = 1.1; h.kb = 0.25; h.vx = Math.sign(dx || 1) * sh * 1.2; h.vy = sh * 0.7; h.ground = false;
        S.sfx('bump'); els.hero.classList.add('hurt'); setTimeout(() => els.hero && els.hero.classList.remove('hurt'), 1000);
        FX.floatAt(els.hero, pick(['앗!', '앗, 깜짝이야!', '으앗!']), 'warn');
      }
    }
  }

  function attack() {
    const h = G.hero, sh = G.sh;
    h.atk = 0.38;
    S.sfx('slash');
    els.hero.classList.remove('attack'); void els.hero.offsetWidth; els.hero.classList.add('attack');
    const sl = document.createElement('div');
    sl.className = `slash ${h.face < 0 ? 'flip' : ''}`;
    const size = sh * 0.16;
    sl.style.left = `${h.x + h.face * h.w * 0.55 - size / 2}px`;
    sl.style.bottom = `${GROUND * sh + h.y + h.h * 0.25}px`;
    els.track.appendChild(sl);
    setTimeout(() => sl.remove(), 260);
    const reach = h.w * 0.5 + sh * 0.2;
    G.mobs.forEach((m) => {
      if (m.dead) return;
      const dx = (m.x - h.x) * h.face;
      if (dx > -h.w * 0.2 && dx < reach + m.size * 0.4 && Math.abs(m.y - h.y) < sh * 0.22) {
        const crit = Math.random() < 0.18;
        const base = 16 + Math.floor(Math.random() * 14) + (save.lv - 1) * 3;
        hitMob(m, crit ? Math.round(base * 1.7) : base, crit);
      }
    });
  }
  function hitMob(m, dmg, crit, stomp) {
    m.hp -= dmg;
    m.kb = 0.2; m.vx = Math.sign(m.x - G.hero.x || 1) * G.sh * (stomp ? 0.3 : 0.9);
    m.el.classList.add('hurtful');
    m.el.classList.remove('hit'); void m.el.offsetWidth; m.el.classList.add('hit');
    m.el.querySelector('.hpbar i').style.width = `${Math.max(0, (m.hp / MOB_HP) * 100)}%`;
    S.sfx(crit ? 'crit' : 'hit');
    const r = m.el.getBoundingClientRect();
    FX.floatText(String(dmg), r.left + r.width / 2 + (Math.random() - 0.5) * 20, r.top - 6, `dmg ${crit ? 'crit' : ''}`);
    if (crit) FX.shake(scene, 'shake-soft');
    if (m.hp <= 0) killMob(m);
  }
  function killMob(m) {
    m.dead = true;
    m.el.style.setProperty('--t', m.el.style.transform);
    m.el.classList.add('dead');
    S.sfx('poof');
    const r = m.el.getBoundingClientRect();
    FX.burst(r.left + r.width / 2, r.top + r.height / 2, { bits: 'dot', n: 12, spread: 70 });
    gainExp(MOB_EXP, m.el);
    if (round().n + starsOut() < STAR.pick && Math.random() < 0.6) addDrop(m.x, m.y, 'star');
    const pieces = currentPieces();
    if (pieces.length && Math.random() < 0.55) addDrop(m.x, m.y, 'jamo', pick(pieces));
    setTimeout(() => m.el.remove(), 520);
    setTimeout(() => { if (G && G.mobs.includes(m)) { G.mobs.splice(G.mobs.indexOf(m), 1); spawnMob(m.home, m.k); } }, 7000);
  }
  // 지금 모험 낱말의 조각: 한글은 자음·모음(가위 → ㄱ ㅏ ㅇ ㅟ), 영어는 알파벳
  function currentPieces() {
    if (world().story) return pieceOf(world().story.ch.steps.filter((s) => s.type === 'write').map((s) => s.word).join(''));
    const q = quest() || world().quests[world().quests.length - 1];
    if (world().mode === 'hangul') return pieceOf(q.word);
    if (world().mode === 'english') return [...q.word.toLowerCase()].filter((c) => c >= 'a' && c <= 'z');
    return [];
  }
  function pieceOf(word) {
    {
      const out = [];
      [...word].forEach((ch) => {
        const n = ch.charCodeAt(0) - 0xac00;
        if (n < 0 || n > 11171) return;
        out.push(window.HANGUL.CHO[Math.floor(n / 588)], window.HANGUL.JUNG[Math.floor((n % 588) / 28)]);
        const j = window.HANGUL.JONG[n % 28]; if (j) out.push(j);
      });
      return out;
    }
  }
  function addDrop(x, y, kind, val) {
    const el = document.createElement('div');
    el.className = `drop ${kind}`;
    el.innerHTML = `<span>${kind === 'star' ? '⭐' : val}</span>`;
    els.track.appendChild(el);
    G.drops.push({ x, y: y + G.sh * 0.05, floor: y, vy: G.sh * (1 + Math.random() * 0.5), kind, val, el, age: 0 });
  }
  function pickup(d) {
    d.got = true;
    const from = d.el;
    if (d.kind === 'star') {
      S.sfx('coin');
      earn(1, 'pick'); persist();
      FX.fly('⭐', from, $('#starPill'), { dur: 500, size: 26, arc: 60 }).then(() => { $('#stars').textContent = starN(); FX.shake($('#starPill'), 'pulse'); });
    } else {
      S.sfx('pop');
      save.jamo[d.val] = (save.jamo[d.val] || 0) + 1; persist();
      FX.floatAt(from, `${d.val} 조각!`, 'exp');
      if (world().mode === 'english') speakEn(d.val);
      FX.fly(`<span class="jamo-fly">${d.val}</span>`, from, $('#btnBook'), { dur: 600, size: 26, arc: 80 });
    }
    setTimeout(() => d.el.remove(), 30);
  }

  function gainExp(n, atEl) {
    save.exp += n;
    if (atEl && screen === 'world') FX.floatAt(atEl, `EXP +${n}`, 'exp');
    let up = false;
    while (save.exp >= expNeed(save.lv)) { save.exp -= expNeed(save.lv); save.lv++; up = true; }
    persist();
    if (screen === 'world') { renderExp(); if (up) levelUp(); } else if (up) save.lvPending = true;
  }
  function renderExp() {
    $('#lv').textContent = `Lv.${save.lv}`;
    const pct = (save.exp / expNeed(save.lv)) * 100;
    $('#expFill').style.width = `${pct}%`;
    $('#expText').textContent = `${save.exp} / ${expNeed(save.lv)} [${pct.toFixed(1)}%]`;
  }
  function levelUp() {
    save.lvPending = false; persist();
    if (!G || !els.track) return;
    S.sfx('levelup');
    const el = document.createElement('div');
    el.className = 'levelup';
    el.style.left = `${G.hero.x}px`; el.style.bottom = `${GROUND * G.sh + G.hero.y}px`;
    el.innerHTML = '<div class="pillar"></div><b>LEVEL UP!</b>';
    els.track.appendChild(el);
    setTimeout(() => el.remove(), 2100);
    const r = els.hero.getBoundingClientRect();
    FX.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 20, spread: 140, bits: ['⭐', '✨', '🌟'] });
    say(world().guide, `와! <b>레벨 ${save.lv}</b>이 됐어! 더 세졌어!`);
  }

  function render() {
    const h = G.hero, sw = G.sw, sh = G.sh;
    const target = clamp(h.x - sw * 0.5, 0, G.Wpx - sw);
    G.cam += (target - G.cam) * 0.14;
    els.track.style.transform = `translate3d(${-G.cam}px,0,0)`;
    els.pars.forEach((p) => { p.style.transform = `translate3d(${-G.cam * +p.dataset.f}px,0,0)`; });
    const base = GROUND * sh;
    els.hero.style.transform = `translate3d(${h.x - h.w / 2}px, ${-(base + h.y)}px, 0)`;
    els.hero.classList.toggle('flip', h.face < 0);
    els.hero.classList.toggle('walk', h.ground && !!h.vx);
    els.hero.classList.toggle('idle', h.ground && !h.vx);
    els.hero.classList.toggle('jump', !h.ground);
    if (G.buddy && els.buddy) {
      els.buddy.style.transform = `translate3d(${G.buddy.x - 20}px, ${-(base + G.buddy.y)}px, 0)`;
      els.buddy.classList.toggle('flip', G.buddy.face > 0);
    }
    G.mobs.forEach((m) => {
      if (m.dead) return;
      m.el.style.transform = `translate3d(${m.x - m.size / 2}px, ${-(base + m.y)}px, 0)`;
      m.el.classList.toggle('flip', m.dir > 0);
    });
    G.drops.forEach((d) => { if (!d.got) d.el.style.transform = `translate3d(${d.x - 14}px, ${-(base + d.y)}px, 0)`; });
    if (els.up) els.up.classList.toggle('near', !!G.near);
    if (els.mmHero) {
      els.mmHero.style.left = `${(h.x / G.Wpx) * 100}%`;
      G.mobs.forEach((m, i) => { const d = els.mmMobs[i]; if (d) { d.style.left = `${(m.x / G.Wpx) * 100}%`; d.style.opacity = m.dead ? 0 : 1; } });
    }
  }
  function buildMinimap() {
    const tid = targetId();
    els.mm.innerHTML = G.objs.map((o) => `<i class="${o.s.portal ? 'g' : o.s.id === tid ? 'q' : 'n'}" style="left:${(o.x / G.Wpx) * 100}%"></i>`).join('')
      + G.mobs.map(() => '<i class="m"></i>').join('') + '<i class="p"></i>';
    els.mmHero = els.mm.querySelector('.p');
    els.mmMobs = [...els.mm.querySelectorAll('.m')];
  }
  const savePos = () => { if (G) save.pos[save.world] = (G.hero.x / G.Wpx) * 100; };
  window.addEventListener('resize', () => { if (screen === 'world' && G) { savePos(); renderScene(); } });

  function renderHud(pulse) {
    const q = quest(), w = world(), p = P();
    if (w.story) {
      const { ch, step, i } = w.story;
      $('#stars').textContent = starN();
      $('#questIco').textContent = '📖';
      $('#questText').textContent = step.goal;
      const bag = save.bag[ch.id] || [];
      $('#questProg').innerHTML = `<span class="bag">${em('🎒')} ${bag.map(em).join(' ') || '빈 가방'}</span><span>${i + 1}/${ch.steps.length}</span>`;
      if (pulse) FX.shake($('#questCard'), 'pulse');
      return;
    }
    $('#stars').textContent = starN();
    $('#questIco').textContent = allDone() ? '🏆' : p.step === 2 ? q.item : q.icon;
    $('#questText').textContent = allDone() ? `${w.name} 완료!` : p.step === 2 ? `${q.npc}에게 ${q.item} 주기` : `${q.npc} 만나기`;
    $('#questProg').innerHTML = w.quests.map((v, i) => `<i class="${i < p.q ? 'ok' : i === p.q ? 'now' : ''}"></i>`).join('')
      + `<span>${Math.min(p.q, w.quests.length)}/${w.quests.length}</span>`;
    if (pulse) FX.shake($('#questCard'), 'pulse');
  }

  // ── 대화창: 한 글자씩 나타나고, 누르면 바로 다 보인다 ─────────
  const typers = {};
  function typeInto(box, el, html, onDone) {
    const T = typers[box] || (typers[box] = {});
    clearInterval(T.timer);
    const tokens = html.match(/<[^>]+>|&[a-z#0-9]+;|[\s\S]/g) || [];
    let i = 0, out = '';
    const finish = () => { clearInterval(T.timer); T.timer = 0; T.finish = null; el.innerHTML = html; if (onDone) onDone(); };
    T.finish = finish;
    if (reduce) { finish(); return; }
    el.innerHTML = '';
    T.timer = setInterval(() => {
      while (i < tokens.length && tokens[i][0] === '<') out += tokens[i++];
      if (i < tokens.length) { out += tokens[i++]; if (i % 3 === 0) S.sfx('blip'); }
      while (i < tokens.length && tokens[i][0] === '<') out += tokens[i++];
      el.innerHTML = out;
      if (i >= tokens.length) finish();
    }, 30);
  }
  const hideTimer = {}, AUTO_HIDE = { world: 5500, rpg: 6500 };
  /** by 는 목소리를 낼 단짝. 키우는 단짝('mypet', 데려왔으면 'pal')은 이름과 얼굴만 다르고 목소리는 같은 종류의 친구 것이다. */
  function speakerOf(who) {
    const p = who === 'mypet' ? myPet() : who === 'pal' ? petPal() : null;
    if (p) return { name: Pet.name(), face: petLook(p) ? `art:${petLook(p)}` : p.kind, by: p.kind };
    if (who === 'pal') who = pal();
    if (who === 'narr') return { name: '이야기', face: '📖' };
    if (who === 'hero') return { name: heroName(), face: 'hero' };
    if (MASCOTS[who]) return { name: MASCOTS[who].name, face: who, by: who };
    if (who && who.npc) return { name: who.npc, face: who.face || who.mascot || (artSrc(who.art) ? `art:${artSrc(who.art)}` : A.npc[who.id] ? `img:${A.npc[who.id]}` : who.icon) };
    return { name: '', face: who };
  }
  function say(who, html, btns = [], box = 'world', lang, on) {
    const sp = speakerOf(who);
    const root = $(`#dlg-${box}`);
    if (!root) return;
    if (AUTO_HIDE[box]) clearTimeout(hideTimer[box]);
    root.classList.remove('off');
    setAvatar(root.querySelector('.avatar'), sp.face);
    root.querySelector('.nameplate').textContent = sp.name;
    root.querySelector('.nameplate').hidden = !sp.name;
    const btnBox = root.querySelector('.talk-btns');
    btnBox.innerHTML = '';
    root.classList.add('typing');
    root.classList.remove('pop'); void root.offsetWidth; root.classList.add('pop');
    typeInto(box, root.querySelector('p'), html, () => {
      root.classList.remove('typing');
      btns.forEach((b) => {
        const el = document.createElement('button');
        el.className = `big-btn small ${b.cls || ''}`;
        el.textContent = b.label;
        if (b.hold) { el.classList.add('hold'); bindHold(el, b.fn); } else el.addEventListener('click', (e) => { e.stopPropagation(); S.sfx('tap'); b.fn(); });
        btnBox.appendChild(el);
      });
      if (AUTO_HIDE[box] && !btns.length) hideTimer[box] = setTimeout(() => root.classList.add('off'), AUTO_HIDE[box]);
    });
    const ab = btns.length === 1 && btns[0].auto ? btns[0] : null, at = screen; // 하나뿐인 '이어 가기' 단추는 다 읽으면 저절로 눌린다(고르는 단추 · 꾹 누르는 단추는 아니다)
    if (ab) on = AutoNext.arm(() => { if (screen === at && !root.classList.contains('off') && root.querySelector('p').innerHTML === html) ab.fn(); }, html);
    if (lang !== false) speak(html, lang || 'ko-KR', sp.by, on);
  }
  document.querySelectorAll('.dialog').forEach((d) => d.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    const box = d.id.replace('dlg-', ''), T = typers[box];
    if (T && T.finish) T.finish();
    else if (box === 'cut') cutNext();
    else if (AUTO_HIDE[box] && !d.querySelector('.talk-btns button')) d.classList.add('off');
  }));

  function guide() {
    const w = world(), p = P(), q = quest();
    if (w.story) return say(w.guide, withName(w.story.step.intro));
    if (allDone()) return say(hasBuddy() ? 'choco' : w.guide, `${w.name} 친구들이 모두 행복해졌어! 파란 포탈로 지도에 가서 다음 단계로 가 보자!`);
    if (p.step === 2) return say(w.guide, `<b>${q.item}</b> 준비 완료! ${q.npc}에게 가서 <b>▲</b>를 눌러 줘!`);
    if (p.q === 0) {
      const tip = w.idx === 0 ? ' <b>◀ ▶</b>로 걷고, <b>점프</b>로 발판 위 별을 모으고, <b>✨</b>로 장난꾸러기 몬스터를 혼내 줘!' : '';
      return say(w.guide, `<b>${w.name}</b>에 온 걸 환영해! 이번 모험은 <b>${w.focus}</b>야.${tip}`);
    }
    say(w.guide, `<b>!</b> 표시가 있는 ${q.npc}${josa(q.npc, '을', '를')} 찾아가 보자!`);
  }

  function dust(x) {
    if (reduce || !els.track) return;
    const d = document.createElement('i');
    d.className = 'dust';
    d.style.left = `${x}px`; d.style.bottom = `${GROUND * G.sh + G.hero.y}px`;
    els.track.appendChild(d);
    setTimeout(() => d.remove(), 600);
  }

  scene.addEventListener('click', (e) => {
    if (busy || !G) return;
    const b = e.target.closest('[data-spot]');
    const r = scene.getBoundingClientRect();
    if (b) {
      const o = G.objs.find((v) => v.s.id === b.dataset.spot);
      if (!o) return;
      S.sfx('step');
      if (Math.abs(o.x - G.hero.x) < G.sh * 0.2) { interact(o); return; }
      const off = o.s.portal ? 0 : G.sh * 0.14 * Math.sign(G.hero.x - o.x || -1);
      G.auto = { x: clamp(o.x + off, 10, G.Wpx - 10), cb: () => interact(o) };
      return;
    }
    if (e.target.closest('.controls, .minimap')) return;
    FX.ripple(e.clientX, e.clientY);
    G.auto = { x: clamp(e.clientX - r.left + G.cam, 10, G.Wpx - 10) };
  });
  function interact(o) {
    if (!o.s.portal) G.hero.face = Math.sign(o.x - G.hero.x) || G.hero.face;
    act(o.s.id);
  }

  function act(id) {
    if (id === 'toMap') { savePos(); persist(); S.sfx('portal'); return go('map'); }
    const w = world(), p = P();
    if (w.story) {
      const s = w.story.step, sp = s.spots.find((v) => v.id === id);
      if (id === s.target) {
        S.sfx(sp && sp.portal ? 'portal' : 'quest');
        storyState.lastX = (G.hero.x / G.Wpx) * 100;
        if (sp && !sp.portal) FX.burstAt(scene.querySelector(`[data-spot="${id}"] .ico`), { n: 10 });
        return setTimeout(storyNext, 500);
      }
      if (sp && sp.line) return say({ npc: sp.label, icon: sp.icon, id }, withName(sp.line));
      return;
    }
    const i = w.quests.findIndex((v) => v.id === id);
    if (i < 0) return;
    const q = w.quests[i];
    if (i > p.q) return say(w.guide, '아직은 만날 수 없어. 앞에 있는 친구부터 도와주자!');
    if (i < p.q) {
      FX.burstAt(scene.querySelector(`[data-spot="${id}"] .ico`), { bits: ['💛', '💕'], n: 8 });
      return say(q, '또 놀러 와 줘서 고마워!');
    }
    if (p.step === 2) return solve(q);
    say(q, q.ask, [{ label: TASK_BTN[q.task], cls: 'go', fn: () => startTask(i) }, { label: '조금 있다가', cls: 'ghost', fn: () => $('#dlg-world').classList.add('off') }], 'world', false);
    // 여행: 그 나라 말로 인사, 영어: 영어 낱말은 영어 발음으로
    if (q.greet && q.lang && !q.lang.startsWith('ko')) setTimeout(() => speak(q.greet, q.lang), 50);
    else if (w.mode === 'english') { speak(q.ask.replace(/<b>.*<\/b>/, '').replace(/\(.*?\)/, '')); setTimeout(() => speakEn(q.word), 2400); }
    else speak(q.ask);
  }

  function startTask(i, practice = false, back = 'world') {
    const q = world().quests[i];
    if (!practice) { savePos(); save.pos[save.world] = clamp(q.x - 5 / WORLD_W, 2, 98); persist(); }
    task = { q, i, practice, back, world: save.world };
    if (q.task === 'trace' || q.task === 'traceEn') startWrite();
    else if (q.task === 'arrange') startArrange();
    else startQuiz();
  }

  // 할 일을 다 하면: 쓴 글자가 물건으로 변하고, 친구에게 가져다준다
  async function taskDone() {
    if (task.pet) return petWriteDone();
    if (task.story) return storyWriteDone();
    const { q, practice } = task;
    const w = WORLDS[task.world];
    save.words[q.word] = (save.words[q.word] || 0) + 1;
    // 따라 쓰기는 글자를 쓸 때마다 별을 받았다. 문장 만들기·문제 풀기는 여기서 한 번에 준다.
    const traced = q.task === 'trace' || q.task === 'traceEn', again = traced ? wr.letters.length * STAR.again : STAR.again;
    if (practice) { if (!traced) save.stars += again; } else { P(task.world).step = 2; if (!traced) earn(STAR.task, 'round'); }
    persist();
    gainExp(20);
    await morph(q);
    const isQuiz = q.task === 'quiz';
    openModal(`
      <div class="rays"></div>
      <div class="big-em">${itemArt(q)}</div>
      <h2>${practice ? '참 잘했어요!' : isQuiz ? `${q.word} 카드를 얻었어요!` : `${q.word} 완성!`}</h2>
      <p class="sub">${practice ? `한 번 더 연습했어요. 별 ${again}개!` : `${q.npc}에게 가져다주자!`}</p>
      ${practice ? `<div class="reward-row"><div class="reward-star">⭐<b>+${again}</b></div></div>` : ''}
      <div class="btns"><button class="big-btn go" data-act="ok">${practice ? '좋아요!' : `${q.npc}에게 가기 ▶`}</button></div>`,
    {
      ok: () => {
        closeModal();
        if (practice) { go(task.back); return; }
        save.world = task.world; go('world');
        setTimeout(() => { if (screen === 'world' && P().step === 2) act(q.id); }, 700);
      },
    }, 'reward');
    if (w.mode === 'english' && q.task !== 'quiz') speakEn(q.word);
  }

  async function solve(q) {
    busy = true;
    const spot = scene.querySelector(`[data-spot="${q.id}"]`);
    const ico = spot.querySelector('.ico');
    spot.querySelector('.mark')?.remove();
    S.sfx('whoosh');
    await FX.fly(itemArt(q), els.hero, ico, { dur: 650, arc: 90, size: 46, spin: 360 });
    ico.insertAdjacentHTML('beforeend', `<i class="tool">${itemArt(q)}</i>`);
    S.sfx('sparkle');
    await wait(800);
    S.sfx('poof');
    FX.burstAt(spot.querySelector('.trouble') || ico, { bits: 'dot', n: 18, spread: 90 });
    FX.shake(scene, 'shake-soft');
    spot.querySelector('.trouble')?.remove();
    spot.querySelector('.tool')?.remove();
    if (q.fixed) ico.insertAdjacentHTML('beforeend', `<i class="fixed pop-in">${q.fixed === q.item ? itemArt(q) : q.fixed}</i>`);
    spot.classList.add('happy');
    FX.burstAt(ico, { bits: ['💛', '💕', '✨'], n: 12, spread: 100 });
    const w = world(), p = P();
    const stars = round().sum; // 이번 판에 글자를 쓰고 주워서 모은 별 (가져다줬다고 더 주지는 않는다)
    const exp = 20 + w.step * 5 + w.quests.indexOf(q) * 5;
    p.q++; p.step = 0;
    const finished = p.q >= w.quests.length;
    if (finished) save.done[w.id] = true;
    persist();
    S.sfx('win'); confetti(24);
    say(q, q.thanks || pick(['고마워! 넌 정말 멋진 친구야!', '와, 정말 고마워!', '최고야! 고마워!', '덕분에 살았어!']));
    await wait(500);
    gainExp(exp, ico);
    await wait(700);
    savePos();
    renderScene(); renderHud(true);
    busy = false;
    if (finished) worldComplete(w); else reward(q, stars);
  }

  function sticker(item, label, extra = '') {
    return `<div class="sticker ${extra}"><span>${item}</span><b>${label}</b></div>`;
  }
  function reward(q, stars) {
    openModal(`
      <div class="ribbon">${world().mode === 'travel' ? '여행 도장!' : '새 스티커!'}</div>
      <div class="rays"></div>
      <div class="big-em">${npcArt(q)}</div>
      <h2>${q.title}</h2>
      <div class="reward-row">${sticker(q.flag || itemArt(q), q.word, 'tilt-l')}${stars ? `<div class="reward-star">⭐<b>+${stars}</b></div>` : ''}</div>
      ${q.fact ? `<p class="fact">💡 ${q.fact}</p>` : ''}
      ${q.buddy ? `<p class="sub"><b>${q.npc}</b>${josa(q.npc, '이', '가')} 동료가 되어 함께 걸어요! ${q.buddy}</p>` : ''}
      <div class="btns"><button class="big-btn go" data-act="next">다음 모험 ▶</button></div>`,
    { next: () => { closeModal(); guide(); } }, 'reward');
    Pet.grow(3);
    S.sfx('sparkle');
  }
  function worldComplete(w) {
    S.sfx('fanfare'); confetti(60);
    setTimeout(() => confetti(40), 900);
    const next = w.modeObj.worlds[w.idx + 1];
    const nextLine = !next ? `${w.modeObj.name}의 모든 단계를 끝냈어요! 🎓`
      : unlockState(next) === 'premium' ? `다음 단계 <b>${next.name}</b>은(는) 별 ${STORY_PRICE}개로 열 수 있어요.` : `다음 단계 <b>${next.name}</b>이(가) 열렸어요!`;
    openModal(`
      <div class="ribbon gold">${w.modeObj.unit} ${w.step} 완료!</div>
      <div class="rays gold"></div>
      <div class="big-em trophy">🏆</div>
      <h2>${heroName()}, 정말 멋졌어!</h2>
      <p class="sub">${w.name}의 친구 ${w.quests.length}명을 모두 도왔어요.<br>${nextLine}</p>
      <div class="friends">${w.quests.map((v) => `<span>${v.icon}</span>`).join('')}</div>
      <div class="btns">
        <button class="big-btn go" data-act="map">지도로 가기 🗺️</button>
        <button class="big-btn ghost small" data-act="stay">여기서 더 놀기 🌈</button>
        <button class="big-btn ghost hold small" data-act="parent">부모님께 보여 주기 (꾹 누르기)</button>
      </div>`, { map: () => { closeModal(); go('map'); }, stay: () => { closeModal(); guide(); }, parent: openParent }, 'reward');
  }

  // ── 이야기 모험: 장면을 차례로 진행 ──────────────────────────
  const storyState = { ch: null, i: 0, lastX: null, cut: null };
  function startStory(ch) {
    let i = save.story[ch.id] || 0;
    if (save.done[ch.id] || i >= ch.steps.length) { i = 0; save.bag[ch.id] = []; }
    if (i === 0) { save.bag[ch.id] = []; save.rpg[ch.id] = { got: {}, pos: null }; }
    Object.assign(storyState, { ch, i, lastX: null, noWait: false });
    persist();
    runStep();
  }
  function storyNext() {
    storyState.i++;
    save.story[storyState.ch.id] = storyState.i;
    persist();
    runStep();
  }
  function runStep() {
    const { ch, i } = storyState, s = ch.steps[i];
    if (!s) return finishStory(ch);
    if (s.type === 'cut') return showCut(ch, s);
    if (s.type === 'explore') return showRpg(ch, s);
    if (s.type === 'write') {
      task = { q: { id: `${ch.id}-w${i}`, task: s.en ? 'traceEn' : 'trace', word: s.word, meaning: s.ko, item: s.item, got: s.got, npc: s.npc === 'pal' ? palName() : s.npc, icon: '✏️' }, story: true, back: 'map', world: ch.id, who: s.who };
      return startWrite(s.line);
    }
    if (s.type === 'care') return showCare(ch, s);
    if (s.type === 'use') return showUse(ch, s);
    if (s.type === 'math') return showMath(ch, s);
    if (s.type === 'end') return finishStory(ch);
  }
  async function storyWriteDone() {
    const { q } = task, ch = storyState.ch, en = q.task === 'traceEn';
    save.words[q.word] = (save.words[q.word] || 0) + 1;
    if (!q.got) (save.bag[ch.id] = save.bag[ch.id] || []).push(q.item); // got: 물건을 얻는 대신 한 일을 알려 주는 쓰기 (사진 찍기 · 종 치기)
    persist();
    gainExp(20);
    await morph(q);
    openModal(`<div class="rays"></div><div class="big-em">${em(q.item)}</div>
      <h2>${q.got || (en ? `${q.word} = ${q.meaning}` : `${q.word}${josa(q.word, '을', '를')} 얻었어요!`)}</h2>
      <p class="sub">${q.got ? `<b>${q.word}</b> 쓰기 성공!` : `가방에 쏙! ${em('🎒')} ${save.bag[ch.id].map(em).join(' ')}`}</p>
      <div class="btns"><button class="big-btn go" data-act="ok">좋아! ▶</button></div>`, { ok: () => { closeModal(); hush(); storyNext(); } }, 'reward');
    if (q.got) speak(q.got); else if (en) speakEn(q.word); else speak(`${q.word}${josa(q.word, '을', '를')} 얻었어요! 가방에 쏙!`);
  }
  function finishStory(ch) {
    if (GUEST) { guestTaleEnd(ch); return; }
    const firstTime = !save.done[ch.id];
    save.done[ch.id] = true; save.story[ch.id] = 0;
    const stars = firstTime ? ch.reward.stars : STAR.storyAgain;
    save.stars += stars;
    persist();
    gainExp(firstTime ? 80 : 20);
    S.sfx('fanfare'); confetti(60);
    openModal(`<div class="ribbon gold">${ch.tag || `${ch.step}화`} 끝!</div><div class="rays gold"></div>
      <div class="big-em trophy">${em(ch.reward.item)}</div>
      <h2>${withName('{name}, 정말 멋졌어요!')}</h2>
      <p class="sub">"${ch.name}" 이야기를 끝냈어요.<br>${ch.reward.label}${josa(ch.reward.label, '이', '가')} 생겼어요!</p>
      <div class="reward-row"><div class="reward-star">⭐<b>+${stars}</b></div></div>
      <div class="btns"><button class="big-btn go" data-act="map">다음 이야기 보러 가기 📖</button></div>`, { map: () => { closeModal(); hush(); save.mode = ch.mode; go('map'); } }, 'reward');
    speak(withName(`{name}, 정말 멋졌어요! ${ch.reward.label}${josa(ch.reward.label, '이', '가')} 생겼어요.`));
  }

  // ── 이야기 속 지도 걷기 (rpg.js) ─────────────────────────────
  const rpgState = (ch) => {
    const st = save.rpg[ch.id] || (save.rpg[ch.id] = { got: {}, pos: null });
    if (!st.got) st.got = {};
    return st;
  };
  function saveRpgPos() {
    const ch = storyState.ch, p = RPG.pos();
    if (!ch || !p) return;
    rpgState(ch).pos = Object.assign(p, { i: storyState.i });
    persist();
  }
  function showRpg(ch, s) {
    const st = rpgState(ch), p = st.pos;
    // 같은 장면을 이어서 하면 있던 자리에서, 새 장면이면 정해진 자리(없으면 방금 있던 자리)에서
    const keep = p && p.map && (p.i === storyState.i || (!s.at && p.map === s.map));
    go('rpg');
    RPG.enter({ map: keep ? p.map : s.map, x: keep ? p.x : s.at && s.at[0], y: keep ? p.y : s.at && s.at[1],
      objective: { target: s.target }, show: s.show || {}, follow: (s.follow || []).map((id) => (id === 'pal' ? pal() : id)), talk: s.talk || {}, got: st.got });
    renderRpgHud();
    say(s.intro[0], withName(s.intro[1]), [], 'rpg');
  }
  function renderRpgHud(pulse) {
    const { ch, i } = storyState, s = ch.steps[i] || {};
    $('#rpgStars').textContent = starN();
    $('#rpgIco').textContent = s.icon || '📖';
    $('#rpgGoal').textContent = s.goal || '';
    const bag = save.bag[ch.id] || [];
    $('#rpgProg').innerHTML = `<span class="bag">${em('🎒')} ${bag.map(em).join(' ') || '빈 가방'}</span><span>${i + 1}/${ch.steps.length}</span>`;
    if (pulse) FX.shake($('#rpgStarPill'), 'pulse');
  }
  const PLACE = { room: '방', village: '마을', forest: '숲속', dino: '공룡 골짜기', sea: '바닷속', jungle: '정글', night: '별빛 언덕' };
  // 할 일 카드를 누르면 거기까지 알아서 걸어간다
  const autoGo = () => { hush(); S.sfx(RPG.auto() ? 'good' : 'tap'); };
  $('#rpgQuest').addEventListener('click', autoGo);
  $('#rpgQuest').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.stopPropagation(); autoGo(); } });
  RPG.init($('#rpgCanvas'), {
    sfx: (name) => S.sfx(name),
    auto: (v) => $('#rpgQuest').classList.toggle('going', v),
    music: (name) => { rpgMusic = name; if (screen === 'rpg') S.music(name); },
    heroSvg: () => H.svg(save.hero),
    suit: () => save.suit || 'hero', // 갈아입은 옷으로 걷는다
    heroName: () => (save.hero && save.hero.name) || '',
    // 키우는 단짝을 데려왔으면 그 단짝의 지금 모습과 이름으로 따라온다
    palLook: (id) => { const p = petPal(); return p && p.kind === id ? { art: `pet_${p.kind}_${p.stage}`, stage: p.stage, name: Pet.name() } : null; },
    say: (who, html) => say(who, withName(html), [], 'rpg'),
    star: (k) => { save.stars += k; persist(); renderRpgHud(true); },
    allStars: (map) => {
      save.stars += STAR.mapAll; persist(); renderRpgHud(true);
      S.sfx('fanfare'); confetti(30);
      say('pal', `우와, ${PLACE[map.id] || '마을'}에 있는 별을 다 모았어! 대단해!`, [], 'rpg');
    },
    target: () => {
      saveRpgPos();
      hush();
      setTimeout(() => { if (screen === 'rpg') storyNext(); }, 700);
    },
    portalNotYet: () => say('pal', '아직은 집에 갈 수 없어. 친구를 먼저 도와주자!', [], 'rpg'),
    mapChange: () => saveRpgPos(),
    confirm: () => {
      const d = $('#dlg-rpg'), T = typers.rpg;
      if (T && T.finish) { T.finish(); return true; }
      if (!d.classList.contains('off') && !d.querySelector('.talk-btns button')) { d.classList.add('off'); return true; }
      return false;
    },
  });

  // 그림 장면: 무대 + 대사. 대사를 누르면 다음 대사로.
  const STAGES = {
    'room-morning': () => roomStage('morning', `<span class="prop clock">⏰</span><span class="prop bear">🧸</span>${heroAt('hero-bed')}`),
    'room-ready': () => roomStage('morning', `<span class="prop bear">🧸</span>${heroAt('hero-left')}`),
    'room-portal': () => roomStage('morning', `<span class="prop bear">🧸</span>${heroAt('hero-left')}<div class="big-portal"><span class="swirl"></span></div><span class="pal-float" data-pal="${pal()}"></span>`),
    'room-night': () => roomStage('night', `<div class="bed"><div class="sleeper">${H.svg(save.hero)}</div><span class="sleep-buddy">🐰</span><div class="blanket"></div></div>
      <span class="zzz">Z<i>z</i><i>z</i></span><div class="dream"><span>🐰</span><span>🎒</span><span>🩹</span><span>🌳</span></div>`),
    'rabbit-hurt': (s) => forestStage(`${heroAt('hero-left')}<div class="actor rabbit hurt">${npcBig(s, 'hurt')}</div>`),
    'rabbit-happy': (s) => forestStage(`${heroAt('hero-left')}<div class="actor rabbit happy">${npcBig(s)}<i class="band">🩹</i></div><span class="hearts">💕💛💕</span>`),
    pharmacy: (s) => forestStage(`${heroAt('hero-left')}<div class="actor turtle">${npcBig(s)}</div><div class="shelf"><span>🧴</span><span>🩹</span><span>🌿</span><span>🍯</span></div>`),
  };
  const heroAt = (cls) => `<div class="stage-hero ${cls}">${H.svg(save.hero)}</div>`;
  const npcBig = (s, mood) => {
    const src = s.npc && (artSrc(`${s.npc.art}_${mood}`) || artSrc(s.npc.art));
    return `<span class="npc-big">${src ? imgTag(src, 'npc-img') : s.npc ? s.npc.icon : ''}</span>`;
  };
  function roomStage(time, inner) {
    return `<div class="room ${time}"><div class="wall"><div class="window"><i class="sky-thing"></i></div><div class="frame">🖼️</div></div><div class="floor"></div>
      ${time === 'morning' ? '<div class="bed"><div class="blanket"></div></div>' : ''}${inner}</div>`;
  }
  function forestStage(inner) {
    const art = window.Art.scene('forest', 1, {});
    return `<div class="forest-stage scene forest"><div class="view">${art.back}<div class="track" style="width:100%"><div class="ground">${art.ground}</div></div>${art.front}</div>${inner}</div>`;
  }
  // 배경 그림 위에 세우는 인물 (story.js 의 actors). 주인공은 지금 입은 옷, 단짝은 고른 단짝 그림을 그대로 쓴다.
  const actorSrc = (who) => {
    if (who === 'hero') { const a = suitArt(save.suit || 'hero', save); return a ? a.src : ''; }
    if (who === 'pal') { const p = petPal(); return (p && petLook(p)) || artSrc(`npc_${pal()}`); }
    return artSrc(who);
  };
  const actorTag = ([who, x, y, h, fx]) => {
    const src = actorSrc(who);
    return src ? `<img class="cut-actor ${fx || (who === 'pal' ? 'float' : '')}" src="${src}" alt="" draggable="false" style="left:${x}%;bottom:${100 - y}%;height:${h}%">` : '';
  };
  // 하늘길 지도 (story.js 의 fly): 대한민국에서 그 나라까지 점선 길을 긋고, 비행기가 그 길을 따라 날아간다. 자리는 16:9 틀 안의 %.
  const flyPts = (f) => [f.from, [(f.from[0] + f.to[0]) / 2, (f.from[1] + f.to[1]) / 2 - Math.min(30, Math.max(10, Math.abs(f.to[0] - f.from[0]) * 0.45))], f.to];
  const flyTag = (f) => {
    const [a, c, b] = flyPts(f), k = 0.5625, d = `M${a[0]} ${a[1] * k} Q${c[0]} ${c[1] * k} ${b[0]} ${b[1] * k}`;
    const pin = (p, name, cls) => `<span class="fly-pin ${cls}" style="left:${p[0]}%;top:${p[1]}%"><i></i><b>${name}</b></span>`;
    return `<svg class="fly-route" viewBox="0 0 100 56.25" aria-hidden="true"><path class="under" d="${d}"/><path d="${d}"/></svg>
      <img class="fly-plane" src="${artSrc('item_plane')}" alt="" draggable="false" style="left:${a[0]}%;top:${a[1]}%">${pin(a, '대한민국', 'home')}${pin(b, f.toName, '')}`;
  };
  function flyPlane(f) {
    const el = $('#cutStage .fly-plane');
    if (!el) return;
    const [a, c, b] = flyPts(f), west = b[0] < a[0]; // 비행기 그림은 오른쪽을 본다. 서쪽으로 갈 때는 뒤집는다.
    const frame = (t) => {
      const u = 1 - t, at = (i) => u * u * a[i] + 2 * u * t * c[i] + t * t * b[i], go = (i) => u * (c[i] - a[i]) + t * (b[i] - c[i]);
      const deg = Math.atan2(go(1) * 9, go(0) * (west ? -16 : 16)) * 180 / Math.PI;
      return { left: `${at(0)}%`, top: `${at(1)}%`, transform: `translate(-50%, -50%) ${west ? 'scaleX(-1) ' : ''}rotate(${deg.toFixed(1)}deg)` };
    };
    if (!el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return Object.assign(el.style, frame(0.5));
    el.animate(Array.from({ length: 21 }, (_, i) => frame(i / 20)), { duration: 4600, delay: 500, easing: 'ease-in-out', fill: 'both' });
  }
  const taleTitle = (ch) => `${ch.modeObj.icon} ${ch.tag || `${ch.step}화`} · ${ch.name}`;
  function showCut(ch, s) {
    const id = s.art ? cutId(s.art, pal()) : ''; // 단짝이 나오는 그림은 단짝마다 따로 있다
    $('#cutTitle').textContent = taleTitle(ch);
    // 내 캐릭터의 이 그림을 아직 그리는 중이면 잠깐 기다린다 (기다리기 싫으면 기본 그림으로 본다)
    if (id && !EP[id] && !storyState.noWait && artPending(id)) {
      storyState.cut = { s, k: 0, wait: id };
      go('cut'); hush();
      $('#dlg-cut').classList.add('off');
      $('#cutStage').innerHTML = `<div class="cut-wait"><div class="paint-anim"><span>🎨</span><i>✨</i></div><b>${esc(heroName())}의 이야기 그림을 그리고 있어요</b>
        <small>조금만 기다려 줘요! 다 그리면 바로 시작해요.</small><button id="cutStock" class="big-btn ghost small">기다리지 않고 기본 그림으로 보기</button></div>`;
      pumpArt();
      return;
    }
    // 이 캐릭터의 완성 그림(내 캐릭터면 내가 받은 그림, 기본 주인공이면 게임에 든 그림)이 있으면 그것을, 없으면 배경 위에 캐릭터를 세운다.
    // 사진 캐릭터는 EP 에 자기 그림만 있으므로(applyArt), 그림이 없는 장면에 기본 주인공의 얼굴이 나오지 않는다.
    const full = EP[id] || EP[s.art], bg = s.bg && artSrc(s.bg), set = !!bg && !(s.art && full);
    const art = full || STOCK[id] || STOCK[s.art];
    storyState.cut = { s, k: 0, set };
    go('cut');
    $('#cutStage').innerHTML = set ? cutSet(s, s.bg, s.actors)
      : art ? `<div class="cut-art" style="background-image:url('${art.src}')"><img src="${art.src}" alt="" draggable="false"></div>` : (STAGES[s.scene] || STAGES['room-morning'])(s);
    $('#cutStage').querySelectorAll('[data-pal]').forEach((el) => setAvatar(el, el.dataset.pal));
    if (set && s.fly) flyPlane(s.fly);
    cutLine();
  }
  const cutSet = (s, bgId, actors) => { const bg = artSrc(bgId); return `<div class="cut-art cut-set" style="background-image:url('${bg}')"><div class="cut-frame"><img class="cut-bg" src="${bg}" alt="" draggable="false">${s.fly ? flyTag(s.fly) : ''}${(actors || []).map(actorTag).join('')}</div></div>`; };
  function cutLine() {
    const { s, k, set } = storyState.cut, [who, text] = s.lines[k];
    const last = k === s.lines.length - 1;
    if (set && s.swap && k === s.swap[0]) $('#cutStage').innerHTML = cutSet(s, s.swap[1], s.swap[2]); // 이 대사부터 장면이 바뀐다 (1화 마지막: 낮의 방 → 밤의 방)
    if (set && s.lull && last) { const f = $('#cutStage .cut-frame'); if (f) f.classList.add('lull'); }
    const btns = last && s.choice ? [{ label: s.choice, cls: 'go', fn: () => storyNext() }] : [];
    // 고를 것이 없는 대사는 다 읽으면 저절로 넘어간다. 눌러도 바로 넘어간다
    const on = btns.length ? (AutoNext.cancel('line'), null) : AutoNext.arm(() => { const T = typers.cut; if (T && T.finish) T.finish(); cutNext(true); }, withName(text));
    say(who === 'npc' ? s.npc : who, withName(text), btns, 'cut', undefined, on);
  }
  function cutNext(quiet) {
    const c = storyState.cut;
    if (!c || c.wait || screen !== 'cut') return;
    if (c.k < c.s.lines.length - 1) { c.k++; if (!quiet) S.sfx('tap'); cutLine(); }
    else if (!c.s.choice) { AutoNext.cancel('line'); storyState.cut = null; storyNext(); }
  }
  $('#cutStage').addEventListener('click', (e) => {
    const c = storyState.cut;
    if (c && c.wait) { if (e.target.closest('#cutStock')) { S.sfx('tap'); storyState.noWait = true; showCut(storyState.ch, c.s); } return; }
    const T = typers.cut; if (T && T.finish) T.finish(); else cutNext();
  });
  $('#cutSkip').addEventListener('click', () => { AutoNext.cancel('line'); hush(); storyState.cut = null; S.sfx('tap'); storyNext(); });
  window.addEventListener('keydown', (e) => {
    if (screen !== 'cut' || (e.key !== ' ' && e.key !== 'Enter') || e.repeat || !modal.hidden || (storyState.cut && storyState.cut.wait)) return;
    e.preventDefault();
    const T = typers.cut;
    if (T && T.finish) T.finish(); else cutNext();
  });

  // 치료 미니게임: 도구를 상처에 끌어다 놓는다
  let care = null;
  function showCare(ch, s) {
    care = { s, k: 0 };
    go('care');
    $('#care').classList.remove('use'); $('#care').style.backgroundImage = '';
    const art = artSrc(`${s.npc.art}_hurt`) || artSrc(s.npc.art);
    $('#careRabbit').innerHTML = `${art ? imgTag(art, 'npc-big care-art') : `<span class="npc-big">${s.npc.icon}</span>`}<i class="wound" id="careWound"></i>`;
    $('#careTitle').textContent = `🩺 ${s.npc.npc} 치료하기`;
    renderCareTools();
    say('pal', s.tools[0].hint, [], 'care');
  }
  /** 물건 쓰기: 모은 물건을 차례로 끌어다 놓는다 (치료하기 화면을 같이 쓴다). 물건을 놓을 때마다 그림이 to 로 바뀐다. art·to 는 'hero'·'pal' 도 된다. */
  function showUse(ch, s) {
    care = { s, k: 0, use: true };
    go('care');
    $('#care').classList.add('use');
    $('#care').style.backgroundImage = `linear-gradient(rgba(24, 20, 56, .3), rgba(24, 20, 56, .3)), url('${artSrc(s.bg)}')`;
    $('#careRabbit').innerHTML = `${imgTag(actorSrc(s.art), `npc-big care-art ${s.art === 'hero' || s.art === 'pal' ? 'tall' : ''}`)}<i class="wound use-spot" id="careWound"></i>`;
    $('#careTitle').textContent = s.title;
    renderCareTools();
    say('narr', s.tools[0].hint, [], 'care');
  }
  function useApply() {
    const { s, k } = care, t = s.tools[k], spot = $('#careWound'), here = care;
    FX.burstAt(spot, { n: 14, bits: ['✨', '⭐', '✨'] });
    const im = $('#careRabbit img'), to = t.to && actorSrc(t.to);
    if (im && to) { im.src = to; FX.shake(im, 'pulse'); }
    say(s.who || 'narr', withName(t.done), [], 'care');
    const next = ++care.k;
    renderCareTools();
    if (next < s.tools.length) setTimeout(() => { if (care === here && care.k === next && screen === 'care') say('narr', s.tools[next].hint, [], 'care'); }, 2600);
    else {
      spot.hidden = true;
      S.sfx('win'); confetti(30);
      setTimeout(() => { if (care === here && screen === 'care') storyNext(); }, 3000);
    }
  }
  function renderCareTools() {
    const { s, k } = care;
    $('#careTools').innerHTML = s.tools.map((t, i) => `<div class="care-tool ${i < k ? 'used' : i === k ? 'active' : 'wait'}" data-i="${i}"><span>${em(t.item)}</span><b>${t.name}</b></div>`).join('');
  }
  (function () {
    let drag = null;
    $('#careTools').addEventListener('pointerdown', (e) => {
      const el = e.target.closest('.care-tool.active');
      if (!el || !care) return;
      e.preventDefault();
      const ghost = document.createElement('div');
      ghost.className = 'care-ghost'; ghost.innerHTML = em(care.s.tools[care.k].item);
      document.body.appendChild(ghost);
      drag = { el, ghost, id: e.pointerId };
      moveGhost(e);
      el.classList.add('lift');
      S.sfx('pop');
    });
    const moveGhost = (e) => { if (drag) drag.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`; };
    window.addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.id) moveGhost(e); });
    window.addEventListener('pointerup', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const w = $('#careWound').getBoundingClientRect();
      const hit = Math.hypot(e.clientX - (w.left + w.width / 2), e.clientY - (w.top + w.height / 2)) < Math.max(70, w.width);
      drag.ghost.remove(); drag.el.classList.remove('lift');
      drag = null;
      if (hit) careApply(); else { S.sfx('nope'); FX.floatAt($('#careWound'), '여기에 놓아 줘!', 'warn'); }
    });
  })();
  function careApply() {
    const { s, k } = care, t = s.tools[k], wound = $('#careWound');
    S.sfx('sparkle');
    if (care.use) return useApply();
    FX.burstAt(wound, { n: 14, bits: k === 0 ? ['✨', '💧', '✨'] : ['💕', '✨', '⭐'] });
    if (k === 0) wound.classList.add('treated');
    else wound.insertAdjacentHTML('afterend', `<i class="band on">${em('🩹')}</i>`);
    say(s.npc, t.done, [], 'care');
    const here = care, next = ++care.k;
    renderCareTools();
    if (next < s.tools.length) setTimeout(() => { if (care === here && care.k === next && screen === 'care') say('pal', s.tools[next].hint, [], 'care'); }, 1600);
    else {
      $('#careRabbit').classList.add('healed');
      const im = $('#careRabbit img'), well = artSrc(s.npc.art);
      if (im && well) im.src = well;
      S.sfx('win'); confetti(30);
      setTimeout(() => { $('#careRabbit').classList.remove('healed'); storyNext(); }, 2600);
    }
  }

  // ── 수학 탐험: 이야기 속 셈 문제. 물건 그림을 세어 보고 답을 고른다 ──
  const MATH_HINT = { '+': '하나씩 세어 볼까요? 모두 몇 개인지 세어 봐요.', '-': '떠난 것은 빼고, 남은 것만 세어 봐요.', '×': '묶음을 하나씩 차례로 세어 봐요.', '÷': '한 칸에 몇 개씩 들어 있는지 세어 봐요.' };
  const mathAnswer = (s) => (s.op === '+' ? s.a + s.b : s.op === '-' ? s.a - s.b : s.op === '×' ? s.a * s.b : s.a / s.b);
  let mathQ = null;
  function showMath(ch, s) {
    const ans = mathAnswer(s);
    mathQ = { s, ans, done: false };
    go('math');
    $('#math').style.backgroundImage = `linear-gradient(rgba(255, 255, 255, .28), rgba(255, 255, 255, .28)), url('${artSrc(ch.bg)}')`;
    $('#mathTitle').textContent = taleTitle(ch);
    mathBoard();
    $('#mathEq').innerHTML = `<b>${s.a}</b><i>${s.op === '-' ? '−' : s.op}</i><b>${s.b}</b><i>=</i><b id="mathAns" class="ans">?</b>`;
    const wrong = shuffle([ans - 2, ans - 1, ans + 1, ans + 2].filter((n) => n > 0)).slice(0, 2);
    $('#mathChoices').innerHTML = [ans].concat(wrong).sort((a, b) => a - b).map((n) => `<button class="math-choice" data-n="${n}">${n}</button>`).join('');
    say(s.who, withName(s.ask), [], 'math');
  }
  /** 물건을 상자에 담아 보여 준다: 더하기는 두 상자, 빼기는 떠난 것에 ✕, 곱하기·나누기는 묶음(칸)마다 한 상자. 화면에 맞는 가장 큰 크기로. */
  function mathBoard() {
    const { s, ans } = mathQ, el = $('#mathBoard'), r = el.getBoundingClientRect();
    const boxes = s.op === '+' ? [s.a, s.b] : s.op === '-' ? [s.a] : Array(s.b).fill(s.op === '×' ? s.a : ans);
    const big = Math.max(...boxes), gap = s.op === '+' ? 1.5 : 0.4;
    let best = { f: 0, cols: 1 };
    for (let cols = 1; cols <= Math.min(big, 5); cols++) {
      const w = boxes.reduce((t, n) => t + Math.min(cols, n) * 1.3 + 0.9, 0) + (boxes.length - 1) * gap;
      const f = Math.min(r.width / w, r.height / (Math.ceil(big / cols) * 1.3 + 0.9));
      if (f > best.f) best = { f, cols };
    }
    const it = em(s.item);
    const box = (n, gone = 0) => `<div class="math-box" style="--c:${Math.min(best.cols, n)}">${Array.from({ length: n }, (_, k) => `<span class="${k >= n - gone ? 'gone' : ''}" style="--k:${k}"><i>${it}</i></span>`).join('')}</div>`;
    el.style.fontSize = `${Math.max(18, Math.min(best.f, 92))}px`;
    el.innerHTML = s.op === '+' ? `${box(s.a)}<b class="math-sign">+</b>${box(s.b)}` : s.op === '-' ? box(s.a, s.b) : boxes.map((n) => box(n)).join('');
  }
  window.addEventListener('resize', () => { if (screen === 'math' && mathQ) mathBoard(); });
  $('#mathChoices').addEventListener('click', (e) => {
    const b = e.target.closest('.math-choice');
    if (!b || !mathQ || mathQ.done || b.disabled) return;
    const { s, ans } = mathQ;
    if (+b.dataset.n !== ans) {
      b.disabled = true; b.classList.add('no');
      S.sfx('nope'); FX.shake(b);
      return say('narr', MATH_HINT[s.op], [], 'math');
    }
    mathQ.done = true;
    b.classList.add('yes');
    $('#mathAns').textContent = ans; $('#mathAns').classList.add('got');
    S.sfx('win'); confetti(24); FX.burstAt(b, { n: 12 });
    gainExp(10);
    say(s.who, withName(s.done), [{ label: '좋아! ▶', cls: 'go', auto: 1, fn: () => { hush(); storyNext(); } }], 'math');
  });

  // ── 쓰기 (한글·영어 따라 쓰기) ─────────────────────────────
  const board = $('#board');
  const tracer = window.createTracer(board, $('#measurePath'));
  let task = null, wr = null;

  function startWrite(line) {
    const { q } = task;
    const en = q.task === 'traceEn';
    wr = { en, letters: [...q.word], li: 0, line };
    $('#writeBack').onclick = () => { hush(); go(task.back); };
    $('#writeItem').innerHTML = itemArt(q);
    $('#writeMeaning').textContent = en ? q.meaning : '';
    go('write');
    nextLetter(true);
  }
  function renderSlots() {
    $('#slots').innerHTML = wr.letters.map((c, k) => `<i class="${k < wr.li ? 'ok' : k === wr.li ? 'on' : ''} ${wr.en ? 'en' : ''}">${c}</i>`).join('');
  }
  function strokeWidth(ch) {
    if (wr.en) return 9;
    const n = ch.charCodeAt(0) - 0xac00;
    if (n % 28) return 6.5;
    const v = window.HANGUL.JUNG[Math.floor((n % 588) / 28)];
    return ['ㅘ', 'ㅙ', 'ㅚ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅢ'].includes(v) ? 8 : 10;
  }
  function nextLetter(first) {
    const ch = wr.letters[wr.li];
    renderSlots();
    board.classList.remove('win');
    const strokes = wr.en ? window.LATIN.compose(ch) : window.HANGUL.compose(ch);
    tracer.start(strokes, { color: '#e77fae', width: strokeWidth(ch), pen: H.pen(save.hero, 8, EP.hero_face && EP.hero_face.src), onStroke: () => S.sfx('stroke'), onDone: letterDone });
    const g = task.story ? 'pal' : WORLDS[task.world].guide;
    if (task.story && first && wr.line) {
      say(task.who || g, wr.letters.length > 1 && !task.pet && !wr.en ? `${withName(wr.line)} 먼저 <b>${ch}</b>!` : withName(wr.line), [], 'write');
    } else if (wr.en) {
      say(g, first ? `<b>${task.q.word}</b> = ${task.q.meaning}! 한 글자씩 써 보자. 먼저 <b>${ch}</b>!` : `다음은 <b>${ch}</b>!`, [], 'write', false);
      speakEn(first ? `${task.q.word}. ${ch}` : ch);
    } else if (first && wr.line) {
      say(g, `${withName(wr.line)} 먼저 <b>${ch}</b>!`, [], 'write');
    } else {
      say(g, first ? `<b>${task.q.word}</b>${josa(task.q.word, '을', '를')} 써 보자! 먼저 <b>${ch}</b> — 얼굴을 따라 선을 그어 봐!` : `이번엔 <b>${ch}</b>! 숫자 순서대로 따라가 봐.`, [], 'write');
    }
  }
  function letterDone() {
    const ch = wr.letters[wr.li];
    S.sfx('letter');
    // 이야기에서는 글자마다 정해진 칭찬을 함께 말해 준다 (녹음된 목소리와 맞추려고)
    const praise = task.story ? PRAISE[ch.charCodeAt(0) % PRAISE.length] : pick(PRAISE);
    if (wr.en) speakEn(ch); else if (task.story) speak(`${ch}! ${praise}`, 'ko-KR', pal()); else speak(ch);
    gainExp(5);
    // 글자 하나를 다 쓰면 별 (단짝 치료는 다 낫고 나서 한 번에, 도감에서 다시 쓰기는 조금만)
    const stars = task.pet ? 0 : task.practice ? STAR.again : wr.en ? STAR.en : STAR.letter;
    if (stars) { earn(stars, task.story || task.practice ? '' : 'round'); persist(); }
    board.classList.add('win');
    const r = board.getBoundingClientRect();
    FX.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 16, spread: r.width * 0.45 });
    FX.floatText(praise, r.left + r.width / 2, r.top + r.height * 0.25, 'praise');
    wr.li++;
    renderSlots();
    const slot = $('#slots').children[wr.li - 1];
    if (slot) { FX.burstAt(slot, { n: 6, spread: 50, bits: ['✨'] }); FX.shake(slot, 'pulse'); if (stars) { S.sfx('coin'); FX.floatAt(slot, `⭐+${stars}`, 'gold'); } }
    setTimeout(() => { if (wr.li < wr.letters.length) nextLetter(); else taskDone(); }, 1000);
  }
  $('#btnRedo').addEventListener('click', () => { if (wr && wr.li < wr.letters.length) { S.sfx('tap'); nextLetter(); } });
  /** 단짝 돌보기(pet.js)에서 글자를 써서 약·밴드를 만든다. 다 쓰면 단짝 방으로 돌아가 done 을 부른다. */
  function petWrite(o, done) {
    task = { q: { id: `pet_${o.word}`, task: 'trace', word: o.word, item: o.item, npc: '', icon: '✏️' }, story: true, pet: done, back: 'pet', world: save.world, who: 'narr' };
    startWrite(o.line);
  }
  async function petWriteDone() {
    const { q, pet } = task;
    save.words[q.word] = (save.words[q.word] || 0) + 1;
    persist();
    await morph(q);
    if (screen !== 'write') return;
    pet(); // 단짝 방이 열리면서 약·밴드를 발라 준다
    go('pet');
  }

  // ── 문장 만들기 (영어 STEP 6~9) ─────────────────────────────
  let ar = null;
  function startArrange() {
    const { q } = task;
    const tokens = q.word.split(' ');
    let order = shuffle(tokens.map((t, i) => i));
    if (tokens.length > 1) while (order.every((v, i) => v === i)) order = shuffle(order);
    ar = { tokens, k: 0, wrong: 0 };
    $('#arBack').onclick = () => { hush(); go(task.back); };
    $('#arItem').innerHTML = itemArt(q);
    $('#arMeaning').textContent = q.meaning;
    $('#arSlots').innerHTML = tokens.map(() => '<i></i>').join('');
    $('#arCards').innerHTML = order.map((i) => `<button class="word-card" data-t="${tokens[i].replace(/"/g, '&quot;')}">${tokens[i]}</button>`).join('');
    go('arrange');
    say(WORLDS[task.world].guide, `"${q.meaning}"를 영어로! 낱말 카드를 <b>순서대로</b> 눌러 봐. 🔊를 누르면 다시 들려줄게.`, [], 'arrange');
    setTimeout(() => speakEn(q.word), 2800);
  }
  $('#arListen').addEventListener('click', () => { S.sfx('tap'); speakEn(task.q.word); });
  $('#arCards').addEventListener('click', (e) => {
    const b = e.target.closest('.word-card:not(.used)');
    if (!b || !ar || ar.k >= ar.tokens.length) return;
    if (b.dataset.t === ar.tokens[ar.k]) {
      S.sfx('good'); speakEn(b.dataset.t.replace(/[.,!?]/g, ''));
      b.classList.add('used');
      const slot = $('#arSlots').children[ar.k];
      slot.textContent = b.dataset.t; slot.classList.add('ok');
      FX.burstAt(slot, { n: 6, spread: 40, bits: ['✨'] });
      ar.k++; ar.wrong = 0;
      $('#arCards .hint')?.classList.remove('hint');
      if (ar.k === ar.tokens.length) {
        S.sfx('letter');
        FX.floatAt($('#arSlots'), pick(PRAISE), 'praise');
        setTimeout(() => speakEn(task.q.word), 300);
        setTimeout(taskDone, 1900);
      }
    } else {
      S.sfx('nope'); FX.shake(b);
      if (++ar.wrong >= 2) { const right = [...$('#arCards').children].find((c) => !c.classList.contains('used') && c.dataset.t === ar.tokens[ar.k]); right?.classList.add('hint'); }
    }
  });

  // ── 문제 풀기 (역사·여행) ──────────────────────────────────
  let qz = null;
  function startQuiz() {
    const { q } = task;
    qz = { order: shuffle([0, 1, 2]), done: false };
    $('#qzBack').onclick = () => { hush(); go(task.back); };
    $('#qzTitle').textContent = `${q.flag || q.icon} ${q.word}`;
    $('#qzNpc').innerHTML = npcArt(q);
    $('#qzQ').textContent = q.question;
    $('#qzChoices').innerHTML = qz.order.map((ci) => `<button class="choice" data-c="${ci}"><span>${q.choices[ci][0]}</span><b>${q.choices[ci][1]}</b></button>`).join('');
    $('#qzFact').hidden = true;
    go('quiz');
    speak(q.question);
  }
  $('#qzListen').addEventListener('click', () => { S.sfx('tap'); speak(task.q.question); });
  $('#qzChoices').addEventListener('click', (e) => {
    const b = e.target.closest('.choice:not(.no)');
    if (!b || qz.done) return;
    const q = task.q;
    if (+b.dataset.c === 0) {
      qz.done = true;
      b.classList.add('yes');
      S.sfx('win'); FX.burstAt(b, { n: 16 }); FX.floatAt(b, '정답!', 'praise');
      setTimeout(() => {
        $('#qzFact').hidden = false;
        $('#qzFactText').innerHTML = `<span class="fe">${itemArt(q)}</span>${q.fact}`;
        speak(q.fact);
      }, 700);
    } else {
      b.classList.add('no'); S.sfx('nope'); FX.shake(b);
      FX.floatAt(b, '다시 골라 볼까?', 'warn');
    }
  });
  $('#qzNext').addEventListener('click', () => { S.sfx('good'); hush(); taskDone(); });

  // 쓴 글자(또는 정답)가 모여 진짜 물건으로 변한다
  function morph(q) {
    return new Promise((done) => {
      const box = $('#morph');
      const chars = q.task === 'arrange' ? q.word.split(' ') : q.task === 'quiz' ? [q.flag || '✨'] : [...q.word];
      box.innerHTML = `<div class="m-rays"></div>
        <div class="m-letters ${q.task === 'arrange' ? 'words' : ''}">${chars.map((c, k) => `<span style="--k:${k};--n:${chars.length}">${c}</span>`).join('')}</div>
        <div class="m-flash"></div><div class="m-item">${itemArt(q)}</div><div class="m-label">${q.word}!</div>`;
      box.hidden = false;
      box.classList.remove('run'); void box.offsetWidth; box.classList.add('run');
      S.sfx('magic');
      let ended = false;
      const end = () => { if (ended) return; ended = true; box.hidden = true; box.classList.remove('run'); done(); };
      setTimeout(() => { S.sfx('poof'); confetti(30); }, 1250);
      setTimeout(() => S.sfx('win'), 1450);
      setTimeout(end, reduce ? 300 : 3000);
      box.onclick = () => setTimeout(end, 0);
    });
  }

  // ── 옷장·도감·보호자 ───────────────────────────────────────
  /** AI 가 그린 내 캐릭터 그림 신고 (구글 플레이 AI 정책: 앱 안에서 바로 신고할 수 있어야 한다). 관리자 화면의 신고 목록으로 간다. */
  function openArtReport() {
    openModal(`<h2>🚩 그림 신고하기</h2><p class="sub">AI가 그린 내 캐릭터 그림이 이상하거나 싫었나요? 이유를 골라 주세요.</p>
      <div class="ml-why">${[['bad', '😠 이상한 그림이에요'], ['scary', '😨 무섭거나 싫어요'], ['other', '💬 다른 이유가 있어요']].map(([k, t]) => `<button class="big-btn ghost" data-act="pick" data-k="${k}">${t}</button>`).join('')}</div>
      <p class="store-note" id="arMsg">운영자가 확인해요.</p>
      <div class="btns"><button class="big-btn" data-act="close">돌아가기</button></div>`, {
      pick: async (e) => {
        const all = sheet.querySelectorAll('[data-act="pick"]'), m = $('#arMsg');
        all.forEach((b) => { b.disabled = true; });
        try { await AC.artReport(roster.cur, e.currentTarget.dataset.k); S.sfx('good'); if (m) m.textContent = '알려 줘서 고마워요. 운영자가 확인할게요.'; } catch (err) { all.forEach((b) => { b.disabled = false; }); if (m) m.textContent = err.message || '보내지 못했어요. 다시 눌러 주세요.'; }
      },
      close: openWardrobe,
    }, 'has-back');
  }
  function openWardrobe() {
    // 내 캐릭터는 옷을 사면 그 옷을 입은 내 모습을 새로 그린다. 사기 전에는 얼굴 없는 인형이 입은 견본(suit_show_<옷>)으로 옷을 보여 준다.
    const mine = custom(save), drawn = (c) => !mine || c.id === 'hero' || !!save.art[`hero_suit_${c.id}`];
    const emTag = (c) => `<i class="suit-em">${SUIT_EM[c.id] || '👕'}</i>`;
    const pic = (c) => {
      if (drawn(c)) return heroPic(save, c.id);
      const show = EP[`suit_show_${c.id}`];
      return show ? imgTag(show.src, 'hero-art') : heroPic(save, c.id) + emTag(c);
    };
    const cards = SUITS.map((c) => {
      const own = save.suits.includes(c.id), on = save.suit === c.id;
      const tag = own && !drawn(c) && artPending(`hero_suit_${c.id}`) ? `<em class="${on ? 'on' : ''}">🎨 그리는 중</em>`
        : on ? '<em class="on">입는 중</em>' : own ? '<em>입기</em>' : `<em class="price">⭐ ${c.price}</em>`;
      return `<button class="hat-card suit-card ${on ? 'on' : ''} ${own ? '' : 'lock'}" data-suit="${c.id}"><span class="suit-pic">${pic(c)}</span><b>${c.name}</b>${tag}</button>`;
    }).join('');
    const keep = sheet.querySelector('.suit-grid'), top = keep ? keep.scrollTop : 0;
    openModal(`
      <div class="wr-left"><h2>👒 옷장</h2><div class="wr-preview" id="wrPreview">${heroPic(save)}${SUITS.filter((c) => c.id === save.suit && !drawn(c)).map(emTag).join('')}</div>
        <p class="wr-goal" id="wrGoal" hidden></p>
        <div class="star-pill big">⭐ <b>${starN()}</b></div>
        <button class="big-btn small" data-act="close">다 입었어!</button>${mine && AC.state === 'in' ? '<button class="link-btn" data-act="artrep">🚩 그림 신고</button>' : ''}</div>
      <div class="hat-grid suit-grid">${cards}</div>`, { artrep: openArtReport, close: () => { closeModal(); if (screen === 'world') { savePos(); renderScene(); } if (screen === 'modes') renderModes(); } }, 'wide closet has-back');
    const grid = sheet.querySelector('.suit-grid');
    grid.scrollTop = top;
    grid.addEventListener('click', (e) => {
      const b = e.target.closest('[data-suit]');
      if (!b) return;
      const c = SUITS.find((v) => v.id === b.dataset.suit);
      if (!save.suits.includes(c.id)) {
        if (starN() < c.price) { // 아직 못 사는 옷은 크게 보여 준다 — 별을 모을 목표가 되게
          S.sfx('nope'); FX.shake(b); FX.floatAt(b, `별 ${c.price - starN()}개 더!`, 'warn');
          grid.querySelectorAll('.want').forEach((el) => el.classList.remove('want'));
          b.classList.add('want');
          $('#wrPreview').innerHTML = pic(c);
          $('#wrGoal').innerHTML = `<b>${c.name}</b>⭐ ${c.price - starN()}개 더 모으면 입어요`;
          $('#wrGoal').hidden = false;
          speak(SUIT_WANT);
          return;
        }
        const q = AC.quota; // 새 옷을 그릴 몫이 남아 있어야 살 수 있다
        if (mine && (artStop || (q && q.total >= q.totalMax))) { S.sfx('nope'); FX.shake(b); FX.floatAt(b, '지금은 새 옷을 그릴 수 없어요', 'warn'); return; }
        return spendStars(c.price, `suit:${c.id}`, (ok) => {
          if (!ok) { S.sfx('nope'); FX.shake(b); FX.floatAt(b, '지금은 살 수 없어요. 조금 뒤에 다시 해 봐요', 'warn'); return; }
          save.suits.push(c.id);
          S.sfx('buy'); FX.burstAt(b, { n: 14 });
          wear(c);
        });
      }
      S.sfx('pop');
      wear(c);
    });
    function wear(c) {
      save.suit = c.id; persist(); pumpArt();
      if (!sheet.querySelector('.suit-grid')) return; // 별을 쓰는 사이에 옷장을 닫았다
      openWardrobe();
      FX.burstAt($('#wrPreview'), { n: 10, bits: ['✨', '⭐'] });
    }
  }

  function openBook(tab = save.mode) {
    // 대기실에서 뺀 모드는 모아 둔 스티커가 있을 때만 보여 준다
    const books = CONTENT.modes.filter((m) => !HIDDEN.includes(m.id) || m.worlds.some((w) => (save.prog[w.id] || {}).q));
    if (tab !== 'jamo' && !books.some((m) => m.id === tab)) tab = books[0] ? books[0].id : 'jamo';
    const tabs = books.map((m) => `<button class="tab ${m.id === tab ? 'on' : ''}" data-tab="${m.id}">${m.icon} ${m.name}</button>`).join('')
      + `<button class="tab ${tab === 'jamo' ? 'on' : ''}" data-tab="jamo">🔤 조각</button>`;
    let body;
    if (tab === 'jamo') {
      const keys = Object.keys(save.jamo || {}).sort();
      body = `<div class="book-page"><p class="sub">몬스터를 혼내 주면 떨어뜨리는 글자 조각이에요.</p>
        <div class="jamo-grid">${keys.map((k) => `<span>${k}<small>×${save.jamo[k]}</small></span>`).join('') || '<small>아직 없어요. 월드에서 몬스터를 ✨로 혼내 줘!</small>'}</div></div>`;
    } else {
      const m = books.find((v) => v.id === tab);
      body = `<div class="book-page">${m.worlds.map((w) => {
        const p = save.prog[w.id] || { q: 0, step: 0 };
        const got = (i) => i < p.q || (i === p.q && p.step === 2);
        const st = unlockState(w), locked = st !== 'open' && !p.q;
        return `<div class="book-world ${locked ? 'locked' : ''}"><h3>${worldIcon(w)} ${m.unit} ${w.step} · ${w.name} ${save.done[w.id] ? '✅' : locked ? (st === 'premium' ? '👑' : '🔒') : ''}</h3>
          <div class="book-grid">${w.quests.map((q, i) => (got(i)
            ? `<button class="sticker slot ${i % 2 ? 'tilt-r' : 'tilt-l'} ${m.id === 'travel' ? 'stamp' : ''}" data-w="${w.id}" data-i="${i}"><span>${q.flag || itemArt(q)}</span><b>${q.word}</b></button>`
            : '<div class="sticker slot empty"><span>?</span></div>')).join('')}</div></div>`;
      }).join('')}</div>`;
    }
    const total = books.reduce((s, m) => s + m.worlds.reduce((t, w) => t + Math.min((save.prog[w.id] || { q: 0 }).q, w.quests.length), 0), 0);
    const all = books.reduce((s, m) => s + m.worlds.reduce((t, w) => t + w.quests.length, 0), 0);
    openModal(`<h2>📒 스티커 도감 <small class="cnt">${total}/${all}</small></h2><div class="tabs">${tabs}</div>${body}
      <div class="btns"><button class="big-btn" data-act="close">닫기</button></div>`, { close: closeModal }, 'wide book has-back');
    sheet.querySelector('.tabs').addEventListener('click', (e) => { const t = e.target.closest('[data-tab]'); if (t) { S.sfx('tap'); openBook(t.dataset.tab); } });
    sheet.querySelector('.book-page').addEventListener('click', (e) => {
      const b = e.target.closest('[data-w]');
      if (!b) return;
      const w = WORLDS[b.dataset.w], i = +b.dataset.i, q = w.quests[i];
      S.sfx('pop'); FX.burstAt(b, { n: 8 });
      if (w.mode === 'english') speakEn(q.word); else speak(q.word);
      openModal(`<div class="big-em">${q.flag || itemArt(q)}</div><h2>${q.word}</h2>
        ${q.meaning ? `<p class="sub">${q.meaning}</p>` : ''}${q.fact ? `<p class="fact">💡 ${q.fact}</p>` : ''}
        <p class="sub">한 번 더 하면 별 ${(q.task === 'trace' || q.task === 'traceEn' ? [...q.word].length : 1) * STAR.again}개!</p>
        <div class="btns"><button class="big-btn go" data-act="again">${TASK_BTN[q.task]}</button><button class="big-btn ghost" data-act="back">돌아가기</button></div>`,
      { again: () => { closeModal(); const back = screen; if (screen === 'world') savePos(); save.world = w.id; startTask(i, true, back); }, back: () => openBook(tab) });
    });
  }
  $('#btnBook').addEventListener('click', () => openBook());

  // ── 설정 (⚙️ 짧게 누르기) ────────────────────────────────────
  // 소리·음악·전체 화면·계정은 아이도 만질 수 있고, 보호자 화면만 덧셈 문제(parentGate)를 풀고 들어간다.
  function openSettings() {
    hush();
    const inAcc = AC.state === 'in';
    openModal(`
      <h2>⚙️ 설정</h2>
      ${tlLimited() ? `<p class="store-note">⏱️ 오늘 남은 놀이 시간 <b>${fmtDur(tlLeft())}</b></p>` : ''}
      <div class="btns set-grid">
        <button class="big-btn ghost small" data-act="sound">${save.muted ? '🔇 소리 켜기' : '🔊 소리 끄기'}</button>
        <button class="big-btn ghost small" data-act="music">${save.music !== false ? '🔕 배경 음악 끄기' : '🎵 배경 음악 켜기'}</button>
        ${fullReq() && touchDevice ? '<button class="big-btn ghost small" data-act="full">⛶ 전체 화면</button>' : ''}
        ${AC.state === 'in' || AC.state === 'out' ? `<button class="big-btn ghost small" data-act="account">👤 ${inAcc ? `계정 (${esc(acName())})` : '로그인 · 회원가입'}</button>` : ''}
        ${roster.ids.length > 1 ? '<button class="big-btn ghost small" data-act="heroes">🙋 캐릭터 바꾸기</button>' : ''}
        <button class="big-btn go small" data-act="parent">👨‍👩‍👧 보호자 화면</button>
        <button class="big-btn" data-act="close">닫기</button>
        <button class="big-btn quit" data-act="quit">🚪 게임 종료</button>
      </div>`, {
      sound: (e) => { save.muted = !save.muted; S.setMuted(save.muted); persist(); e.currentTarget.textContent = save.muted ? '🔇 소리 켜기' : '🔊 소리 끄기'; },
      music: (e) => { save.music = save.music === false; persist(); S.setMusic(save.music); refreshMusicBtn(); e.currentTarget.textContent = save.music !== false ? '🔕 배경 음악 끄기' : '🎵 배경 음악 켜기'; },
      full: () => { closeModal(); const req = fullReq(); try { const p = req && req.call(document.documentElement, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => { /* 못 하는 기기 */ }); } catch (e) { /* 무시 */ } },
      account: () => { closeModal(); openAccount(); },
      heroes: () => { closeModal(); go('heroes'); },
      parent: () => parentGate(openParent),
      quit: quitGame,
      close: closeModal,
    }, 'has-back');
  }

  /** 게임 종료: 한 것을 저장하고 끝낸다. 안드로이드 앱은 앱이 닫히고, 홈 화면 바로가기 · 인터넷 창은 닫을 수 있으면 닫는다.
   *  기기가 창 닫기를 막으면 게임이 완전히 멈춘 인사 화면(bye.html)으로 바꾼다. */
  let quitting = false;
  async function quitGame(e) {
    if (quitting) return;
    quitting = true;
    if (e && e.currentTarget) e.currentTarget.textContent = '저장하고 있어요…';
    hush();
    if (screen === 'world') savePos();
    persist();
    if (roster.dirty.length || roster.gone.length) await Promise.race([syncNow(true), new Promise((ok) => { setTimeout(ok, 1500); })]);
    S.setMuted(true); // 저장한 소리 설정은 그대로 둔다
    const A = window.HERO_APP && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    try { if (A && A.exitApp) await Promise.race([A.exitApp(), new Promise((ok) => { setTimeout(ok, 800); })]); } catch (err) { /* 아이폰 앱은 스스로 닫을 수 없다 */ }
    try { window.close(); } catch (err) { /* 무시 */ }
    setTimeout(() => location.replace('bye.html'), 300);
  }

  // ── 보호자 확인 (덧셈 문제) ───────────────────────────────────
  // 어른만 풀 수 있는 두 자리 덧셈(16 + 25 =). 로그인 상태면 서버가 낸 문제·토큰을 받아 결제 때 그대로 보낸다(서버가 답을 다시 맞춰 본다).
  // 한 번 맞히면 GATE_KEEP 동안은 다시 묻지 않는다.
  const GATE_KEEP = 8 * 60000;
  let gateOk = null;
  const gateFresh = (needToken) => !!gateOk && Date.now() - gateOk.at < GATE_KEEP && (!needToken || !!gateOk.token);
  const gateNum = () => 11 + Math.floor(Math.random() * 39);
  // 앱 안에서는 바깥 사이트로 나가는 링크(약관·개인정보처리방침)를 보호자 확인(덧셈) 뒤에만 연다 — 스토어 어린이 정책
  if (window.HERO_APP) document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="http"]');
    if (!a || a.host === location.host) return;
    e.preventDefault();
    const href = a.href;
    parentGate(() => { closeModal(); window.open(href, '_blank', 'noopener'); });
  }, true);
  async function parentGate(next) {
    if (gateFresh(AC.state === 'in')) return next();
    hush();
    let q = null;
    const fresh = async () => {
      q = null;
      if (AC.state === 'in') { try { const r = await AC.payGate(); if (r && r.a && r.b) q = { a: Number(r.a), b: Number(r.b), token: r.token }; } catch (e) { /* 서버 문제면 아래 임시 문제로 */ } }
      if (!q) q = { a: gateNum(), b: gateNum(), token: '' };
      const el = $('#gateQ'); if (el) el.textContent = `${q.a} + ${q.b} = ?`;
      const i = $('#gateIn'); if (i) { i.value = ''; i.focus(); }
    };
    const check = () => {
      const i = $('#gateIn'), msg = $('#gateMsg');
      if (!q) return;
      if (Number(i.value) !== q.a + q.b) { FX.shake(i); if (msg) msg.textContent = '다시 한번 풀어 보세요'; fresh(); return; }
      gateOk = { a: q.a, b: q.b, answer: q.a + q.b, token: q.token || '', at: Date.now() };
      next();
    };
    openModal(`
      <h2>보호자 확인</h2>
      <p class="sub">어른이 풀어 주세요. 답을 맞혀야 다음으로 갈 수 있어요.</p>
      <div class="gate-q" id="gateQ">…</div>
      <input id="gateIn" class="gate-in" type="number" inputmode="numeric" pattern="[0-9]*" autocomplete="off" aria-label="답">
      <p class="store-note" id="gateMsg"></p>
      <div class="btns"><button class="big-btn go" data-act="ok">확인</button><button class="big-btn ghost" data-act="close">돌아가기</button></div>`, {
      ok: check,
      close: closeModal,
    }, 'has-back');
    $('#gateIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
    await fresh();
  }

  // ── 내 별 (⭐ 알약 누르기) ────────────────────────────────────
  // 아이가 보는 창에는 값이 없다. 충전은 보호자 확인을 거쳐 가게로 간다.
  function openStarSheet() {
    hush();
    const inAcc = AC.state === 'in';
    openModal(`
      <h2>⭐ 내 별</h2>
      <dl class="list"><dt>놀아서 모은 별</dt><dd><b>${save.stars || 0}</b>개</dd><dt>충전한 별</dt><dd><b>${paidN()}</b>개</dd></dl>
      <p class="store-note">별은 옷·선물·가구를 사거나 이야기를 열 때 써요. 놀아서 모은 별부터 써요.</p>
      ${inAcc ? '' : '<p class="store-note">로그인하면 별을 충전할 수 있어요.</p>'}
      <div class="btns">
        ${inAcc ? '<button class="big-btn go" data-act="charge">💳 별 충전하기 (보호자)</button>' : AC.state === 'out' ? '<button class="big-btn go" data-act="login">로그인 · 회원가입</button>' : ''}
        <button class="big-btn" data-act="close">닫기</button>
      </div>`, {
      charge: () => parentGate(openStore),
      login: () => { closeModal(); openAccount(); },
      close: closeModal,
    }, 'has-back');
  }

  // ── 보호자 이용 시간 ────────────────────────────────────────────
  // 보호자가 보호자 화면에서 하루 한도(예: 2시간 30분)를 정하면, 서버가 이 계정이 오늘(한국 날짜) 놀았던 시간을 센다(게임이 1분마다 보고).
  // 다 쓰면 화면 전체를 막고(#timeUp, 닫는 단추 없음), 보호자 관리번호(숫자 4자리)를 넣어 오늘만 시간을 더 준다.
  // 한도가 없으면(기본값) 아무것도 달라지지 않는다 — 하루 24시간. 다른 탭·잠긴 화면처럼 보이지 않는 동안은 세지 않는다.
  // 남은 시간은 서버가 준 left(초)에서 그 뒤 흐른 시간을 빼서 본다. 10분·1분 전에 알려 준다.
  const TL = { info: null, at: 0, last: 0, warned: {}, blocked: false, busy: false };
  const EXTRA_MIN = [[15, '+15분'], [30, '+30분'], [60, '+1시간'], [120, '+2시간'], [1440, '오늘은 제한 없이']];
  const fmtDur = (sec) => { const m = Math.ceil(Math.max(0, sec || 0) / 60), h = Math.floor(m / 60); return h ? (m % 60 ? `${h}시간 ${m % 60}분` : `${h}시간`) : `${m}분`; };
  const tlLeft = () => (TL.info && TL.info.left != null ? Math.max(0, TL.info.left - Math.floor((Date.now() - TL.at) / 1000)) : null);
  const tlLimited = () => AC.state === 'in' && !!(TL.info && TL.info.limit);
  /** 서버 대답({limit, used, extra, left})을 받아 둔다. null = 제한 없음(로그아웃 포함). */
  function tlApply(info) {
    TL.info = info || null; TL.at = Date.now();
    if (!info || info.left == null) { TL.warned = {}; tlUnblock(); return; }
    tlCheck();
  }
  function tlCheck() {
    const left = tlLeft();
    if (left == null) return;
    if (left <= 0) { tlBlock(); return; }
    tlUnblock();
    [600, 60].forEach((w) => { if (left <= w && !TL.warned[w]) { TL.warned[w] = true; tlWarn(`⏱️ 놀 수 있는 시간이 ${fmtDur(left)} 남았어요`); } });
  }
  let tlWarnTimer = 0;
  function tlWarn(text) {
    const el = $('#tlWarn'); if (!el) return;
    el.textContent = text; el.hidden = false; S.sfx('tap');
    clearTimeout(tlWarnTimer); tlWarnTimer = setTimeout(() => { el.hidden = true; }, 7000);
  }
  /** 1분마다: 지난 1분 동안 놀았던 초를 서버에 더하고 최신 상태를 받는다. 막힌 동안·보이지 않는 동안은 0초. 연결이 안 되면 기기 시계로 계속 센다. */
  async function tlTick(force) {
    if (AC.state !== 'in') { TL.last = 0; return; }
    if (document.hidden && !force) return;
    const now = Date.now(), sec = TL.last && !TL.blocked ? Math.min(120, Math.round((now - TL.last) / 1000)) : 0;
    TL.last = now;
    if (TL.busy) return;
    TL.busy = true;
    try { tlApply(await AC.timeTick(sec)); } catch (e) { /* 다음 분에 다시 */ }
    TL.busy = false;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) tlTick(true).then(() => { TL.last = 0; }); // 숨기기 직전까지만 세고, 숨어 있던 시간은 세지 않는다
    else { TL.last = Date.now(); tlTick(); } // 돌아오면 서버 상태(다른 기기에서 보호자가 바꾼 것)를 바로 받는다
  });
  setInterval(() => { tlTick(); }, 60000);
  setInterval(tlCheck, 5000);
  function tlBlock() {
    if (TL.blocked) return;
    TL.blocked = true; hush(); S.setMusic(false);
    const el = $('#timeUp'); if (el) el.hidden = false;
    const msg = $('#tuMsg'); if (msg) msg.textContent = '';
    const pin = $('#tuPin'); if (pin) pin.value = '';
    const t = TL.info, today = $('#tuToday');
    if (today) today.textContent = t ? `오늘 놀았던 시간 ${fmtDur(t.used)} · 하루 한도 ${fmtDur(t.limit * 60)}${t.extra ? ` · 더 받은 시간 ${fmtDur(t.extra)}` : ''}` : '';
  }
  function tlUnblock() {
    if (!TL.blocked) return;
    TL.blocked = false; S.setMusic(save.music !== false);
    const el = $('#timeUp'); if (el) el.hidden = true;
  }
  // 막힌 화면의 보호자 확인: 관리번호 + 더 줄 시간 한 번 누르기
  document.querySelectorAll('#timeUp [data-min]').forEach((b) => b.addEventListener('click', async () => {
    const inp = $('#tuPin'), pin = (inp.value || '').trim(), msg = $('#tuMsg');
    if (!/^\d{4}$/.test(pin)) { FX.shake(inp); msg.textContent = '보호자 관리번호 4자리를 넣어 주세요.'; return; }
    b.disabled = true;
    try { tlApply(await AC.timeExtra(Number(b.dataset.min), pin)); TL.warned = {}; TL.last = Date.now(); S.sfx('good'); }
    catch (e) { FX.shake(inp); msg.textContent = e.message || '다시 해 주세요.'; }
    b.disabled = false;
  }));
  /** 보호자 화면의 이용 시간 칸: 오늘 놀았던 시간·하루 한도·남은 시간·관리번호 유무. */
  async function fillParentTime() {
    let t;
    try { t = await AC.timeGet(); } catch (err) { const el = $('#parentTime'); if (el) el.innerHTML = `<p class="store-note">${esc(err.message || '불러오지 못했어요.')}</p>`; return; }
    tlApply(t);
    const el = $('#parentTime'); if (!el) return;
    el.innerHTML = `<dl class="list"><dt>오늘 놀았던 시간</dt><dd><b>${fmtDur(t.used)}</b></dd><dt>하루 이용 한도</dt><dd>${t.limit ? `<b>${fmtDur(t.limit * 60)}</b>${t.extra ? ` · 오늘 더 준 시간 ${fmtDur(t.extra)}` : ''} · 남은 시간 ${fmtDur(t.left)}` : '제한 없음 (하루 24시간)'}</dd><dt>보호자 관리번호</dt><dd>${t.pin ? '만들어 두었어요' : '아직 없어요 (이용 시간을 정하려면 먼저 만들어요)'}</dd></dl>`;
  }
  /** 이용 시간 설정 창(보호자 화면 → ⏱️). 시간·분을 골라 하루 한도를 정한다. 관리번호가 없으면 먼저 만들게 한다. */
  function openTimeLimit(back = openParent) {
    hush();
    if (AC.state !== 'in') { openModal('<h2>⏱️ 이용 시간 설정</h2><p class="sub">로그인한 계정에서만 이용 시간을 정할 수 있어요.</p><div class="btns"><button class="big-btn" data-act="close">돌아가기</button></div>', { close: back }, 'has-back'); return; }
    const t = TL.info || { limit: 0, used: 0, extra: 0, left: null };
    const hasPin = !!(AC.user && AC.user.pin);
    const Hh = Math.floor((t.limit || 0) / 60), Mm = (t.limit || 0) % 60;
    const hours = Array.from({ length: 13 }, (_, i) => `<option value="${i}"${i === Hh ? ' selected' : ''}>${i}시간</option>`).join('');
    const mins = [0, 10, 15, 20, 30, 40, 45, 50].map((m) => `<option value="${m}"${m === Mm ? ' selected' : ''}>${m}분</option>`).join('');
    openModal(`
      <h2>⏱️ 이용 시간 설정</h2>
      <p class="sub">하루에 놀 수 있는 시간을 정해요. 다 쓰면 아이 화면이 멈추고, 보호자 관리번호를 넣어야 더 놀 수 있어요. 날짜가 바뀌면 처음부터 다시 세요.</p>
      <dl class="list"><dt>오늘 놀았던 시간</dt><dd><b>${fmtDur(t.used)}</b></dd><dt>지금 한도</dt><dd>${t.limit ? `<b>${fmtDur(t.limit * 60)}</b>${t.extra ? ` · 오늘 더 준 시간 ${fmtDur(t.extra)}` : ''}` : '제한 없음 (하루 24시간)'}</dd></dl>
      ${hasPin ? `
      <div class="pin-form">
        <div class="pin-row"><span>하루 한도</span><span class="time-sel"><select id="tlH" aria-label="시간">${hours}</select><select id="tlM" aria-label="분">${mins}</select></span></div>
        <div class="pin-row"><span>보호자 관리번호</span><input id="tlPin" class="pin-in" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" aria-label="보호자 관리번호"></div>
        <p class="store-note" id="tlMsg"></p>
      </div>
      <div class="btns">
        <button class="big-btn go" data-act="save">이 시간으로 정하기</button>
        <button class="big-btn ghost small" data-act="none">제한 없음으로 (하루 24시간)</button>
        ${t.limit ? '<button class="big-btn ghost small" data-act="extra">오늘만 시간 더 주기</button>' : ''}
        <button class="big-btn ghost small" data-act="pin">🔢 보호자 관리번호 바꾸기</button>
        <button class="big-btn" data-act="close">돌아가기</button>
      </div>` : `
      <div class="soon"><b>🔢 먼저 보호자 관리번호를 만들어 주세요</b>숫자 4자리예요. 이용 시간을 정하거나 늘릴 때 이 번호를 넣어요. 아이가 바꾸지 못하게 계정 비밀번호를 한 번 더 물어요.</div>
      <div class="btns">
        <button class="big-btn go" data-act="pin">보호자 관리번호 만들기</button>
        <button class="big-btn" data-act="close">돌아가기</button>
      </div>`}`, {
      save: () => tlSave(Number($('#tlH').value) * 60 + Number($('#tlM').value), back),
      none: () => tlSave(0, back),
      extra: () => openTimeExtra(() => openTimeLimit(back)),
      pin: () => openPinSetup(() => openTimeLimit(back)),
      close: back,
    }, 'has-back');
  }
  async function tlSave(min, back) {
    const inp = $('#tlPin'), pin = ((inp && inp.value) || '').trim(), msg = $('#tlMsg');
    if (!/^\d{4}$/.test(pin)) { if (inp) FX.shake(inp); if (msg) msg.textContent = '보호자 관리번호 4자리를 넣어 주세요.'; return; }
    try { tlApply(await AC.timeLimit(min, pin)); } catch (e) { if (inp) FX.shake(inp); if (msg) msg.textContent = e.message || '다시 해 주세요.'; return; }
    TL.warned = {}; TL.last = Date.now(); S.sfx('good');
    openModal(`<h2>⏱️ 이용 시간</h2><p class="sub">${min ? `하루 한도를 <b>${fmtDur(min * 60)}</b>으로 정했어요.` : '제한 없음으로 바꿨어요. 하루 24시간 놀 수 있어요.'}${min && tlLeft() === 0 ? '<br>오늘은 이미 이만큼 놀아서 지금부터 화면이 멈춰요. 더 놀게 하려면 관리번호로 시간을 더 주세요.' : ''}</p><div class="btns"><button class="big-btn" data-act="close">확인</button></div>`, { close: back });
  }
  /** 보호자 화면에서 오늘만 시간 더 주기(막힌 화면이 아닐 때도 미리 줄 수 있다). */
  function openTimeExtra(back) {
    hush();
    const handlers = { close: back };
    EXTRA_MIN.forEach(([m]) => { handlers[`x${m}`] = async (e) => {
      const inp = $('#tlPin'), pin = ((inp && inp.value) || '').trim(), msg = $('#tlMsg');
      if (!/^\d{4}$/.test(pin)) { if (inp) FX.shake(inp); if (msg) msg.textContent = '보호자 관리번호 4자리를 넣어 주세요.'; return; }
      const btn = e.currentTarget;
      btn.disabled = true;
      try { tlApply(await AC.timeExtra(m, pin)); } catch (err) { btn.disabled = false; if (inp) FX.shake(inp); if (msg) msg.textContent = err.message || '다시 해 주세요.'; return; }
      TL.warned = {}; TL.last = Date.now(); S.sfx('good');
      openModal(`<h2>⏱️ 이용 시간</h2><p class="sub">오늘 <b>${m >= 1440 ? '제한 없이' : fmtDur(m * 60) + ' 더'}</b> 놀 수 있어요. 지금 남은 시간은 <b>${fmtDur(tlLeft())}</b>이에요.</p><div class="btns"><button class="big-btn" data-act="close">확인</button></div>`, { close: back });
    }; });
    openModal(`
      <h2>오늘만 시간 더 주기</h2>
      <p class="sub">보호자 관리번호를 넣고 더 줄 시간을 골라 주세요. 내일이 되면 다시 하루 한도대로예요.</p>
      <div class="pin-form"><div class="pin-row"><span>보호자 관리번호</span><input id="tlPin" class="pin-in" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" aria-label="보호자 관리번호"></div><p class="store-note" id="tlMsg"></p></div>
      <div class="btns">${EXTRA_MIN.map(([m, label]) => `<button class="big-btn ${m >= 1440 ? 'ghost' : 'go'} small" data-act="x${m}">${label}</button>`).join('')}<button class="big-btn" data-act="close">돌아가기</button></div>`, handlers, 'has-back');
  }
  /** 보호자 관리번호(숫자 4자리) 만들기·바꾸기. 아이가 혼자 바꾸지 못하게 계정 비밀번호를 다시 묻는다(간편 로그인 계정은 로그인 뒤 15분 안에만). */
  function openPinSetup(back) {
    hush();
    const nopw = !!(AC.user && AC.user.nopw), has = !!(AC.user && AC.user.pin);
    openModal(`
      <h2>🔢 보호자 관리번호 ${has ? '바꾸기' : '만들기'}</h2>
      <p class="sub">숫자 4자리예요. 이용 시간을 정하거나 늘릴 때 넣어요. 아이가 알 수 없는 번호로 정해 주세요.</p>
      <div class="pin-form">
        <div class="pin-row"><span>${has ? '새 ' : ''}관리번호</span><input id="pin1" class="pin-in" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" aria-label="관리번호"></div>
        <div class="pin-row"><span>한 번 더</span><input id="pin2" class="pin-in" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" aria-label="관리번호 한 번 더"></div>
        ${nopw ? '<p class="store-note">간편 로그인(구글·카카오) 계정은 로그인한 뒤 15분 안에만 정할 수 있어요. 안 되면 로그아웃하고 다시 로그인한 뒤 해 주세요.</p>' : '<div class="pin-row"><span>계정 비밀번호</span><input id="pinPw" class="pin-in wide" type="password" autocomplete="current-password" aria-label="계정 비밀번호"></div>'}
        <p class="store-note" id="pinMsg"></p>
      </div>
      <div class="btns"><button class="big-btn go" data-act="ok">저장</button><button class="big-btn" data-act="close">돌아가기</button></div>`, {
      ok: async (e) => {
        const p1 = $('#pin1').value, p2 = $('#pin2').value, pw = nopw ? '' : $('#pinPw').value, msg = $('#pinMsg');
        if (!/^\d{4}$/.test(p1)) { FX.shake($('#pin1')); msg.textContent = '숫자 4자리로 적어 주세요.'; return; }
        if (p1 !== p2) { FX.shake($('#pin2')); msg.textContent = '두 번 적은 번호가 달라요.'; return; }
        if (!nopw && !pw) { FX.shake($('#pinPw')); msg.textContent = '계정 비밀번호를 적어 주세요.'; return; }
        const btn = e.currentTarget; btn.disabled = true;
        try { await AC.setPin(p1, pw); } catch (err) { btn.disabled = false; msg.textContent = err.message || '저장하지 못했어요.'; return; }
        S.sfx('good');
        openModal('<h2>🔢 보호자 관리번호</h2><p class="sub">저장했어요. 잊지 않게 보호자만 아는 곳에 적어 두세요.</p><div class="btns"><button class="big-btn" data-act="close">확인</button></div>', { close: back });
      },
      close: back,
    }, 'has-back');
  }

  // ── 보호자 화면 ───────────────────────────────────────────────
  // 설정 → 보호자 화면(덧셈 확인 뒤). 아이가 한 학습을 요약하고, 날짜별 결제 내역과 이용 시간을 보여 준다.
  function openParent() {
    hush();
    const rows = MODES.map((m) => {
      const pr = modeProgress(m);
      const words = m.worlds[0].tale ? m.worlds.filter((w) => save.done[w.id]).map((w) => w.name) : m.worlds.flatMap((w) => w.quests.filter((q) => save.words[q.word]).map((q) => q.word));
      return `<dt>${m.icon} ${m.name} (${pr.done}/${pr.total} 단계)</dt><dd>${words.slice(-12).join(', ') || '아직 없어요'}</dd>`;
    }).join('');
    const playRec = save.play || {}, playKinds = Object.keys(playRec).filter((k) => !['day', 'got'].includes(k)).length;
    const playToday = playRec.day === today() && playRec.got ? Object.keys(playRec.got).length : 0;
    const plays = playKinds ? `해 본 놀이 ${playKinds}가지${playToday ? ` · 오늘 끝까지 한 놀이 ${playToday}개` : ''}` : '아직 없어요';
    let sure = false, sureDel = false;
    const inAcc = AC.state === 'in';
    openModal(`
      <h2>보호자 화면</h2>
      <h3>📚 학습 요약</h3>
      <dl class="list"><dt>주인공 (캐릭터 ${roster.ids.length}명 중)</dt><dd id="parentHero"></dd>${rows}<dt>✏️ 한글 (쓴 글자·낱말)</dt><dd>${Study.summary()}</dd><dt>🔤 영어 (단원·낱말·복습)</dt><dd>${EN.summary()}</dd><dt>🏡 마을</dt><dd>${Village.summary()}</dd><dt>🎮 놀이</dt><dd>${plays}</dd></dl>
      ${window.Places && Places.weekHtml ? Places.weekHtml() : ''}
      ${window.Mail && inAcc && (!window.HERO_APP || FLAGS.APP_FRIEND_MAIL) ? `<h3>📮 친구 우편</h3><p class="store-note">서로 친구로 추가한 아이끼리 스티커와 짧은 글을 주고받아요(우편 이름으로 찾음). 전화번호·주소·링크·욕은 보낼 수 없고 하루 30통까지예요.</p><div class="btns"><button class="big-btn ghost small" data-act="mailoff">${AC.user.mailOff ? '🔒 친구 우편이 꺼져 있어요 · 켜기' : '✅ 친구 우편이 켜져 있어요 · 끄기'}</button></div>` : ''}
      <h3>🧾 결제 내역</h3>
      <div class="store" id="parentPay">${inAcc ? '<p class="store-note">불러오는 중이에요…</p>' : '<p class="store-note">로그인한 계정에서만 결제 내역을 볼 수 있어요.</p>'}</div>
      <h3>⏱️ 이용 시간</h3>
      <div class="store" id="parentTime">${inAcc ? '<p class="store-note">불러오는 중이에요…</p>' : '<p class="store-note">로그인한 계정에서만 이용 시간을 정할 수 있어요.</p>'}</div>
      <div class="soon">${FREE_ALL ? '<b>🎁 지금은 모든 모험이 무료예요</b>' : '<b>🗝️ 이야기 이용권이 있으면 모든 모험이 열려요</b>'}${MODES.map((m) => `${m.name} ${m.worlds.length}개`).join(' · ')} — ${FREE_ALL ? '앞 이야기를 끝내면 다음 이야기가 차례로 열려요.' : `모험마다 처음 두 편은 무료예요. 나머지는 이야기 이용권을 사거나 별 ${STORY_PRICE}개로 한 편씩 열 수 있어요.`}</div>
      <div class="btns">
        <button class="big-btn go small" data-act="edu">🎯 교육 목표 · 놀이 시간 · 마을 기록</button>
        <button class="big-btn go small" data-act="send">📨 보호자에게 내역 보내기 (이메일 · 카톡)</button>
        ${inAcc ? '<button class="big-btn go small" data-act="time">⏱️ 이용 시간 설정 · 보호자 관리번호</button>' : ''}
        <button class="big-btn ghost small" data-act="store">⭐ 별 충전 · 이야기 이용권</button>
        ${inAcc ? '<button class="big-btn ghost small" data-act="history">🧾 결제 · 사용 내역 전체 보기</button>' : ''}
        <button class="big-btn ghost small" data-act="unlock">${save.unlockAll ? '🔒 체험용 전체 열기 끄기' : '🔓 체험용: 차례 없이 모두 열기'}</button>
        ${roster.ids.length > 1 ? '<button class="big-btn ghost small" data-act="heroes">🙋 캐릭터 바꾸기</button>' : '<button class="big-btn ghost small" data-act="more">🙋 캐릭터 추가 (준비 중)</button>'}
        <button class="big-btn ghost small" data-act="hero">이 주인공 고치기 (이름${PHOTO_ON ? '·사진' : ''} 바꾸기)</button>
        ${AC.state === 'in' || AC.state === 'out' ? `<button class="big-btn ghost small" data-act="account">👤 ${AC.state === 'in' ? `계정 (${esc(acName())})` : '로그인 · 회원가입'}</button>` : ''}
        ${AC.state === 'in' && idv().required && !idv().verified ? '<button class="big-btn ghost small" data-act="idv">🪪 보호자 본인인증</button>' : ''}
        <button class="big-btn ghost small" data-act="reset">이 캐릭터 모험 처음부터 다시</button>
        <button class="big-btn ghost small" data-act="del">이 캐릭터 지우기</button>
        <button class="big-btn" data-act="close">닫기</button>
      </div>`, {
      edu: () => { closeModal(); Village.parent(); },
      bookmake: () => Places.bookOrder('open'),
      mailoff: async (e) => { const b = e.currentTarget, off = !AC.user.mailOff; try { await AC.mailOff(off); AC.user.mailOff = off; b.textContent = off ? '🔒 친구 우편이 꺼져 있어요 · 켜기' : '✅ 친구 우편이 켜져 있어요 · 끄기'; } catch (err) { b.textContent = err.message || '바꾸지 못했어요.'; } },
      bookcopy: (e) => Places.bookOrder('copy', e.currentTarget),
      send: () => openReportSend(),
      time: () => openTimeLimit(openParent),
      idv: () => openIdentity(openParent, false),
      store: openStore,
      history: () => openPayHistory(openParent),
      unlock: () => { save.unlockAll = !save.unlockAll; persist(); closeModal(); if (screen === 'map') renderMap(); if (screen === 'modes') renderModes(); },
      heroes: () => { closeModal(); go('heroes'); },
      more: () => makeHero('modes'),
      hero: () => { closeModal(); openSetup(false, 'modes'); },
      account: () => { closeModal(); openAccount(); },
      reset: (e) => {
        if (!sure) { sure = true; e.currentTarget.textContent = '정말 지울까요? 한 번 더 누르기'; return; }
        save = Object.assign(blank(Object.assign({}, save.hero, { hat: 0 })), { art: save.art }); persist(); // 그린 그림은 남긴다
        closeModal(); go('modes');
      },
      // 캐릭터를 통째로 지운다. 화면을 먼저 빠져나와 하던 놀이를 정리한 뒤에 지운다.
      del: (e) => {
        if (!sureDel) { sureDel = true; e.currentTarget.textContent = '이름·그림·모험이 모두 지워져요. 한 번 더 누르기'; return; }
        closeModal(); go('title');
        removeHero(roster.cur);
        go(roster.ids.length > 1 ? 'heroes' : 'title');
      },
      close: closeModal,
    }, 'has-back');
    $('#parentHero').textContent = `${heroName()} · Lv.${save.lv} · ⭐ ${starN()}`;
    if (inAcc) { fillParentPay(); fillParentTime(); }
  }
  /** 보호자 화면의 결제 내역 칸: 최근 주문 8건(날짜·살 것·값·상태)과 남은 충전 별·이용권 기한. */
  async function fillParentPay() {
    let h;
    try { h = await AC.payHistory(); } catch (err) { const el = $('#parentPay'); if (el) el.innerHTML = `<p class="store-note">${esc(err.message || '내역을 불러오지 못했어요.')}</p>`; return; }
    const el = $('#parentPay'); if (!el) return;
    const when = (t) => { const d = new Date(t); return `${dayText(t)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
    const rows = (h.orders || []).slice(0, 8).map((o) => `<div class="store-row"><span>${when(o.paid_at || o.created)} · ${ITEM_NAME(o.product)}<small>${o.status === 'refunded' ? `환불 ${won(o.refund_won)}` : o.status === 'paid' ? '결제 완료' : o.status}</small></span><b>${won(o.won)}</b></div>`).join('');
    el.innerHTML = `<dl class="list"><dt>남은 충전 별</dt><dd><b>${h.paid}</b>개</dd><dt>이야기 이용권</dt><dd>${h.pass > Date.now() ? `${dayText(h.pass)}까지` : '없어요'}</dd></dl>${rows || '<p class="store-note">아직 결제한 것이 없어요.</p>'}`;
  }

  // ── 보호자에게 내역 보내기 ─────────────────────────────────
  // 아이의 모험·공부·마을 기록을 글(HTML)로 모아 계정에 올리면 서버가 링크를 준다(game.todayhero.co.kr/report/…, 링크를 아는 사람만 본다).
  // 이메일은 서버가 보내고(보호자 이메일은 계정에 저장, 매주 월요일 아침에 받을 수도 있다), 카톡은 기기의 공유 창으로 링크를 보낸다.
  // 보호자 페이지(game.todayhero.co.kr/parent)에서는 로그인한 계정의 캐릭터 기록을 언제든 다시 본다.
  async function buildReport() {
    const rows = MODES.map((m) => {
      const pr = modeProgress(m);
      const words = m.worlds[0].tale ? m.worlds.filter((w) => save.done[w.id]).map((w) => w.name) : m.worlds.flatMap((w) => w.quests.filter((q) => save.words[q.word]).map((q) => q.word));
      return `<div><dt>${m.icon} ${esc(m.name)}</dt><dd>${pr.done}/${pr.total} 단계</dd><small>${esc(words.slice(-12).join(', ') || '아직 없어요')}</small></div>`;
    }).join('');
    const d = new Date(), when = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
    const town = await Village.report().catch(() => '');
    return `<h1>${esc(heroName())}의 모험 기록</h1><p class="vp-when">${when} 기준 · Lv.${save.lv} · ⭐ ${starN()}</p>
      <section><h3>모험</h3><dl class="vp-facts">${rows}</dl></section>
      <section><h3>✏️ 한글 (쓴 글자·낱말)</h3><p>${esc(Study.summary())}</p></section>
      <section><h3>🔤 영어 (단원·낱말·복습)</h3><p>${esc(EN.summary())}</p></section>
      ${town}`;
  }
  async function openReportSend() {
    if (AC.state !== 'in') {
      return openModal('<h2>📨 보호자에게 내역 보내기</h2><p class="sub">내역을 보내려면 계정으로 로그인해 주세요. 로그인하면 기록이 계정에 저장되고, 보호자 페이지에서도 볼 수 있어요.</p><div class="btns"><button class="big-btn go" data-act="login">로그인 · 회원가입</button><button class="big-btn" data-act="close">돌아가기</button></div>', { login: () => { closeModal(); openAccount(openParent); }, close: openParent }, 'has-back');
    }
    openModal('<h2>📨 보호자에게 내역 보내기</h2><p class="sub">내역을 모으는 중이에요…</p>', { close: openParent }, 'has-back');
    let info;
    try {
      const html = await buildReport();
      info = await AC.putReport(roster.cur, heroName(), html);
    } catch (e) {
      return openModal(`<h2>📨 보호자에게 내역 보내기</h2><p class="sub">${esc(e.message || '내역을 올리지 못했어요.')}</p><div class="btns"><button class="big-btn" data-act="close">돌아가기</button></div>`, { close: openParent }, 'has-back');
    }
    const url = info.url, name = heroName();
    const share = { title: `${name}의 모험 기록`, text: `${name}의 히어로 탐험대 기록이에요. 링크를 눌러 보세요.`, url };
    const msg = (t, bad) => { const el = $('#repMsg'); if (el) { el.textContent = t; el.classList.toggle('bad', !!bad); } };
    const copy = async () => { try { await navigator.clipboard.writeText(url); return true; } catch (e) { const i = $('#repUrl'); if (i) { i.select(); try { document.execCommand('copy'); return true; } catch (err) { /* 무시 */ } } return false; } };
    openModal(`<h2>📨 보호자에게 내역 보내기</h2>
      <p class="sub">${esc(name)}의 모험·공부·마을 기록을 보호자에게 보내요. 링크를 아는 사람만 볼 수 있고, 보낼 때마다 지금 기록으로 새로 올려요.</p>
      <div class="ac-form"><label>보호자 이메일<input id="repMail" type="email" value="${esc(info.email || '')}" placeholder="name@example.com" autocomplete="email" autocapitalize="none" spellcheck="false"></label>
        <label class="ac-agree"><input id="repWeekly" type="checkbox"${info.weekly ? ' checked' : ''}><span>매주 월요일 아침에 이메일로 받기</span></label>
        <label>기록 링크<input id="repUrl" type="text" value="${esc(url)}" readonly></label></div>
      <div class="btns">
        <button class="big-btn go small" data-act="mail">📧 지금 이메일로 보내기</button>
        <button class="big-btn ghost small" data-act="kakao">💬 카톡으로 보내기</button>
        <button class="big-btn ghost small" data-act="copy">🔗 링크 복사</button>
        <button class="big-btn ghost small" data-act="view">👀 기록 보기</button>
        <button class="big-btn ghost small" data-act="page">🖥️ 보호자 페이지 (모든 캐릭터 기록)</button>
        <button class="big-btn" data-act="close">돌아가기</button>
      </div><p id="repMsg" class="sub"></p>`, {
      mail: async (e) => {
        const email = ($('#repMail').value || '').trim(), weekly = $('#repWeekly').checked, b = e.currentTarget;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { $('#repMail').focus(); return msg('보호자 이메일을 적어 주세요.', true); }
        b.disabled = true; msg('보내는 중이에요…');
        try { const r = await AC.reportMail(roster.cur, email, weekly); msg(r.sent ? `${email} 로 보냈어요.${weekly ? ' 매주 월요일 아침에도 보내 드려요.' : ''}` : (r.message || '지금은 보낼 수 없어요. 링크를 복사해 보내 주세요.'), !r.sent); }
        catch (err) { msg(err.message || '보내지 못했어요.', true); }
        b.disabled = false;
      },
      kakao: async () => {
        if (navigator.share) { try { await navigator.share(share); return msg('공유 창에서 카카오톡을 골라 보내요.'); } catch (err) { if (err && err.name === 'AbortError') return; } }
        msg((await copy()) ? '링크를 복사했어요. 카카오톡을 열어 "나와의 채팅"이나 가족 방에 붙여 넣어요.' : '이 기기에서는 공유 창을 열 수 없어요. 링크를 복사해 카카오톡에 붙여 넣어요.');
      },
      copy: async () => msg((await copy()) ? '링크를 복사했어요.' : '복사하지 못했어요. 링크를 길게 눌러 복사해요.', false),
      view: () => window.open(url, '_blank', 'noopener'),
      page: () => window.open(`${location.origin}/parent`, '_blank', 'noopener'),
      close: openParent,
    }, 'has-back');
  }

  // ── 별 충전 · 이야기 이용권 (보호자 확인을 거친 뒤에만 열린다) ──────────────
  // 값은 여기 한 곳에만 적는다 (서버 game-api/worker.js 의 PRODUCTS, 결제 서버의 GameProduct 와 같아야 한다).
  //   list = 화면에 보이는 값(별은 부가세 뺀 값, 이용권은 부가세 포함), won = 실제로 결제하는 값(부가세 10% 포함). 서버는 won 으로 주문·환불을 센다.
  // 아이가 보는 화면에는 값도, 사는 단추도 두지 않는다. flags.js 의 PAY_ENABLED 가 꺼져 있는 동안 단추는 모두 '준비 중'이다.
  // 사는 차례: 보호자 확인(덧셈 문제, parentGate) → 결제수단을 하나 누르면 바로 → 서버가 답·토큰을 맞춰 보고 주문을 적고 결제창 값을 준다
  //           → 키움페이 결제창으로 넘어간다 → 끝나면 ?pay=done 으로 돌아와 계정을 다시 읽는다.
  const STAR_PACKS = [{ n: 100, list: 1000, won: 1100 }, { n: 200, list: 1800, won: 1980 }, { n: 300, list: 2500, won: 2750 }];
  const PASSES = [
    { item: 'pass1m', name: '1개월', list: 9900, won: 9900, days: 30 },
    { item: 'pass1y', name: '1년', list: 59000, won: 59000, days: 365, sub: '한 달에 약 4,900원' },
  ];
  const passOf = (item) => PASSES.find((p) => p.item === item) || null;
  // 결제수단(키움페이 페이지 링크). 계약에 없는 수단은 결제 서버가 거절하고 그 말을 그대로 보여 준다. 애플페이는 애플 기기에서만 보인다.
  const PAY_WAYS = [
    { code: 'KAKAOPAY', label: '카카오페이', cls: 'kakao' },
    { code: 'NAVERPAY', label: '네이버페이', cls: 'naver' },
    { code: 'SAMSUNGPAY', label: '삼성페이', cls: 'samsung' },
    { code: 'APPLEPAY', label: '애플페이', cls: 'apple', only: () => /iPhone|iPad|Macintosh/.test(navigator.userAgent) },
    { code: 'CARD', label: '💳 신용카드', cls: 'card' },
    { code: 'BANK', label: '🏦 계좌이체', cls: 'bank' },
  ];
  const won = (v) => `${Number(v || 0).toLocaleString('ko-KR')}원`;
  const dayText = (t) => { const d = new Date(t); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`; };
  const ITEM_NAME = (item) => (passOf(item) ? `이야기 이용권 ${passOf(item).name}` : `별 ${Number(String(item || '').replace('stars', '')).toLocaleString('ko-KR')}개`);
  const priceOf = (item) => (passOf(item) || STAR_PACKS.find((p) => `stars${p.n}` === item) || { list: 0, won: 0 });
  const priceTag = (p) => `<b>${won(p.list)}<small>부가세 포함${p.list === p.won ? '' : ` ${won(p.won)}`}</small></b>`;

  // ── 앱 결제 (hero-app 안에서만): 키움페이 대신 구글 플레이 · 애플 결제 ──
  // 서버(worker.js storeStart · storeVerify)가 주문을 적고, 스토어 서버에 결제를 직접 확인한 뒤 별·이용권을 준다.
  // 상품 ID 는 stars100 · stars200 · stars300 · pass1m · pass1y (스토어 콘솔에 같은 이름의 '소비성' 상품으로 만든다).
  const NP = window.HERO_APP && window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.NativePurchases || null : null;
  const STORE = NP ? (window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'ios' ? 'apple' : 'google') : '';
  const STORE_NAME = STORE === 'apple' ? 'App Store' : '구글 플레이';
  const APP_NO_STORE = !!window.HERO_APP && !NP; // 결제 기능이 없는 옛 앱: 앱 안에서는 팔지 않는다(키움페이로 새지 않게)
  let store = null; // { on, prices: { 상품: '₩1,100' } } — 앱에서 가게를 처음 열 때 채운다
  async function storeInit() {
    store = { on: false, prices: {} };
    if (!NP) return store;
    try {
      const cfg = await AC.storeConfig();
      if (!cfg || !cfg[STORE]) return store;
      await NP.configure({ autoFinishTransactions: false }).catch(() => {}); // 서버가 확인·지급한 뒤에만 거래를 마친다
      const { products } = await NP.getProducts({ productIdentifiers: cfg.items, productType: 'inapp' });
      (products || []).forEach((p) => { if (p && p.identifier) store.prices[p.identifier] = p.priceString || ''; });
      store.on = Object.keys(store.prices).length > 0;
    } catch (e) {
      console.log('store init', e);
    }
    return store;
  }
  /** 스토어 거래 마치기. 구글은 서버가 '소비'까지 했으면 할 일이 없다(실패해도 괜찮다). 애플은 여기서 finish 해야 다음 결제가 막히지 않는다. */
  async function storeFinish(tx, v) {
    if (STORE === 'google') { if (!(v && v.consumed)) await NP.consumePurchase({ purchaseToken: tx.purchaseToken }).catch(() => {}); return; }
    await NP.finishTransaction({ transactionId: tx.transactionId }).catch(() => {});
  }
  const storeToken = (tx) => (STORE === 'google' ? tx.purchaseToken : tx.transactionId);
  /** 결제 도중 앱이 꺼졌거나 확인이 끊긴 거래를 이어서 확인·지급한다 (가게를 열 때마다). */
  async function storeRecover() {
    try {
      const { transactions } = await NP.getUnfinishedTransactions();
      let got = false;
      for (const tx of transactions || []) {
        if (!tx || !tx.productIdentifier || !storeToken(tx)) continue;
        const v = await AC.storeVerify(STORE, tx.productIdentifier, storeToken(tx)).catch(() => null);
        if (v && v.state === 'paid') { await storeFinish(tx, v); got = true; }
      }
      if (got) { await AC.refresh().catch(() => null); showStars(); }
    } catch (e) {
      console.log('store recover', e);
    }
  }
  function showStars() { ['#modesStars', '#mapStars', '#stars'].forEach((q) => { const el = $(q); if (el) el.textContent = starN(); }); }
  /** 앱 결제: 보호자 확인 → 서버에 주문 → 스토어 결제창 → 서버가 스토어에 확인·지급 → 거래 마치기 */
  async function startStorePay(item) {
    if (!gateFresh(AC.state === 'in')) return parentGate(() => { openStore(); startStorePay(item); });
    const btns = document.querySelectorAll('#sheet [data-act="pay"]');
    const done = (text) => { btns.forEach((b) => { b.disabled = false; }); payMsg(text); };
    btns.forEach((b) => { b.disabled = true; });
    payMsg(`${STORE_NAME} 결제창을 여는 중이에요…`);
    let r;
    try {
      r = await AC.storeStart(item, { a: gateOk.a, b: gateOk.b, answer: gateOk.answer, token: gateOk.token }, STORE);
    } catch (err) {
      done(err.message || '결제를 시작하지 못했어요.');
      if (err.code === 'gate') { gateOk = null; parentGate(() => { openStore(); startStorePay(item); }); }
      if (err.code === 'identity') openIdentity(openStore, false);
      return;
    }
    syncNow(); // 스토어 결제창으로 넘어가기 전에 하던 것을 저장해 둔다
    let tx;
    try {
      tx = await NP.purchaseProduct({ productIdentifier: r.product, productType: 'inapp', isConsumable: true, autoAcknowledgePurchases: false, appAccountToken: r.account, quantity: 1 });
    } catch (err) {
      return done('결제를 마치지 않았어요. 빠져나간 돈은 없어요.');
    }
    if (!tx || !storeToken(tx)) return done('결제를 마치지 않았어요. 빠져나간 돈은 없어요.');
    payMsg('결제를 확인하는 중이에요…');
    let v;
    try {
      v = await AC.storeVerify(STORE, r.product, storeToken(tx), r.order);
    } catch (err) {
      return done(`${err.message || '결제를 확인하지 못했어요.'} 가게를 다시 열면 이어서 확인해요.`);
    }
    if (v.state === 'pending') return done(`${STORE_NAME}에서 결제가 아직 끝나지 않았어요. 결제가 확인되면 가게를 다시 열 때 별·이용권이 들어와요.`);
    await storeFinish(tx, v);
    await AC.refresh().catch(() => null);
    showStars();
    const starsBuy = /^stars/.test(String(r.product || ''));
    if (starsBuy && window.Mail) Mail.poll();
    openModal(`<h2>보호자 확인</h2><p class="sub">결제가 끝났어요. ${starsBuy ? '별은 <b>📮 우편함</b>으로 보냈어요 — 아이와 함께 우편을 받아 주세요.' : `지금 충전한 별은 <b>${paidN()}</b>개예요.`}${passUntil() ? `<br>이야기 이용권은 <b>${dayText(passUntil())}</b>까지예요.` : ''}</p>
      <div class="btns">${starsBuy && window.Mail ? '<button class="big-btn go" data-act="mail">📮 우편함 열기</button>' : ''}<button class="big-btn" data-act="close">닫기</button></div>`, { close: openStore, mail: () => Mail.open() });
  }

  function openStore() {
    const inAcc = AC.state === 'in' && !!AC.user;
    seen('store');
    if (NP && inAcc && !store) { storeInit().then(openStore); return; } // 앱: 로그인한 뒤 스토어 값(가격)을 먼저 한 번 읽는다
    if (NP && inAcc && store && store.on) storeRecover(); // 끝나지 않은 앱 결제가 있으면 이어서 확인·지급
    const live = !!FLAGS.PAY_ENABLED && inAcc && !APP_NO_STORE && (NP ? !!(store && store.on) : FLAGS.WEB_PAY !== false);
    const buy = (item) => (live && (!NP || store.prices[item]) ? `<button class="big-btn go small" data-act="pay" data-item="${item}">결제하기</button>` : '<button class="big-btn small" disabled>준비 중</button>');
    const tag = (p, item) => (NP && store && store.prices[item] ? `<b>${store.prices[item]}<small>${STORE_NAME} 결제</small></b>` : priceTag(p));
    const until = passUntil();
    openModal(`
      <h2>⭐ 별 충전 · 이야기 이용권</h2>
      <dl class="list"><dt>지금 가진 별</dt><dd>놀아서 모은 별 <b>${save.stars}</b>개 · 충전한 별 <b>${paidN()}</b>개</dd>
        <dt>이야기 이용권</dt><dd>${until ? `👑 ${dayText(until)}까지 이야기 전체 이용` : inAcc && AC.user.premium ? '👑 이야기 전체 이용' : '없어요'}</dd></dl>
      <div class="store">
        <h3>별 충전</h3>
        ${STAR_PACKS.map((p) => `<div class="store-row"><span>⭐ 별 ${p.n.toLocaleString('ko-KR')}개</span>${tag(p, `stars${p.n}`)}${buy(`stars${p.n}`)}</div>`).join('')}
        <p class="store-note">결제한 별은 <b>📮 우편함</b>으로 와요. 우편을 받으면 충전한 별이 돼요. 별은 옷·선물·가구와 이야기 열기(한 편 ${STORY_PRICE}개)에 써요. 놀아서 모은 별부터 쓰고, 모자랄 때만 충전한 별을 써요.</p>
        <h3>이야기 이용권</h3>
        ${PASSES.map((p) => `<div class="store-row"><span>📖 이야기 전체 이용 · ${p.name}<small>${p.days}일 동안${p.sub ? ` · ${p.sub}` : ''}</small></span>${tag(p, p.item)}${buy(p.item)}</div>`).join('')}
        <p class="store-note">이야기 모험 · 영어 이야기 · 수학 · 역사 · 세계 여행의 모든 편을 ${PHOTO_ON ? '열고, 사진 캐릭터를 3명까지 그리고, 1화의 핵심 장면도 우리 아이 그림으로 봐요' : '열어요'}.
          약정이 없고, <b>자동으로 다시 결제되지 않아요.</b> 기간이 남았을 때 또 사면 그만큼 뒤로 늘어나요.
          ${FREE_ALL ? '지금은 모든 이야기가 무료로 열려 있어요.' : '이용권이 없어도 모험마다 처음 두 편은 무료예요.'}</p>
      </div>
      <div class="soon"><b>청약철회 · 환불 안내</b><b class="law">별 우편을 받으면 청약철회(결제 취소)를 할 수 없어요.</b>
        결제한 별은 우편함에 도착하고, <b>받기 전</b>에는 결제한 날부터 7일 안에 우편함의 '청약철회' 단추로 결제를 취소할 수 있어요(보호자 확인). 무통장(가상계좌) 결제는 고객센터로 알려 주세요.
        놀아서 모은 별은 환불 대상이 아니에요. 이야기 이용권은 결제한 날부터 7일 안이고 이용권으로 연 이야기가 없을 때 모두 환불받을 수 있어요. <b>1년 이용권은 쓰다가 그만두어도 위약금 없이 남은 날만큼 환불</b>받을 수 있어요(고객센터).
        별로 연 이야기와 이미 끝낸 이야기는 이용권이 끝나도 계속 볼 수 있어요. ${NP ? `앱에서 ${STORE_NAME}로 결제한 것은 ${STORE_NAME}에서 환불을 신청해요. 환불되면 그 결제로 받은 별·이용권은 거둬들여요. 앱 제공과 앱 결제: 주식회사 베스트프렌즈 02-6925-0516 · info@checkitnow.co.kr. ` : ''}${window.HERO_APP ? '웹 결제' : '고객센터'} 02-6925-0517 · jdgp@jdgp.co.kr</div>
      ${inAcc ? '' : '<p class="store-note">충전한 별과 이용권은 로그인한 계정에 담겨요. 웹과 앱에서 같은 계정으로 쓸 수 있어요.</p>'}
      <p class="store-note" id="payMsg"></p>
      <div class="btns">
        ${inAcc ? '<button class="big-btn ghost small" data-act="history">🧾 결제 · 사용 내역</button>' : ''}
        <button class="big-btn" data-act="close">돌아가기</button></div>`, {
      pay: (e) => (NP ? startStorePay(e.currentTarget.dataset.item) : openPayWays(e.currentTarget.dataset.item)),
      history: () => openPayHistory(openStore),
      close: openParent,
    }, 'has-back');
  }
  const payMsg = (text) => { const m = $('#payMsg'); if (m) m.textContent = text || ''; };
  /** 결제수단 고르기: 큰 단추 하나를 누르면 바로 결제창으로 간다. */
  function openPayWays(item) {
    const p = priceOf(item);
    openModal(`
      <h2>결제하기</h2>
      <dl class="list"><dt>살 것</dt><dd>${ITEM_NAME(item)}</dd><dt>결제 금액</dt><dd><b>${won(p.won)}</b> (부가세 포함${p.list === p.won ? '' : ` · 표시 가격 ${won(p.list)}`})</dd></dl>
      <p class="sub">결제수단을 누르면 바로 결제창이 열려요.${passOf(item) ? ' 자동으로 다시 결제되지 않아요.' : ' 별은 📮 우편함으로 가고, <b>우편을 받으면 청약철회를 할 수 없어요.</b>'}</p>
      <div class="pay-big">${PAY_WAYS.filter((w) => !w.only || w.only()).map((w) => `<button class="pay-big-btn ${w.cls}" data-act="way" data-way="${w.code}">${w.label}</button>`).join('')}</div>
      <p class="store-note" id="payMsg"></p>
      <div class="btns"><button class="big-btn ghost" data-act="close">돌아가기</button></div>`, {
      way: (e) => startPay(item, e.currentTarget.dataset.way),
      close: openStore,
    }, 'has-back');
  }
  /** 결제 시작. 보호자 확인이 오래됐거나(로그인 상태에서) 서버 토큰이 없으면 덧셈 문제를 다시 풀고 온다. */
  async function startPay(item, way) {
    if (!gateFresh(AC.state === 'in')) return parentGate(() => { openPayWays(item); startPay(item, way); });
    const btns = document.querySelectorAll('#sheet .pay-big-btn');
    btns.forEach((b) => { b.disabled = true; });
    payMsg('결제창을 여는 중이에요…');
    try {
      const g = { a: gateOk.a, b: gateOk.b, answer: gateOk.answer, token: gateOk.token };
      const r = await AC.payStart(item, g, window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'M' : 'P', way);
      syncNow(); // 결제창으로 넘어가기 전에 하던 것을 저장해 둔다
      postForm(r.action, r.fields);
    } catch (err) {
      btns.forEach((b) => { b.disabled = false; });
      payMsg(err.message || '결제를 시작하지 못했어요.');
      if (err.code === 'gate') { gateOk = null; parentGate(() => { openPayWays(item); startPay(item, way); }); }
      if (err.code === 'identity') openIdentity(() => openPayWays(item), false);
    }
  }
  /**
   * 결제창(키움페이)으로 폼을 보낸다. 값은 모두 결제 서버가 만들어 준 것 그대로다.
   * 키움페이 결제창은 카드·카카오페이·계좌이체 .jsp 와 통합결제 LINK(/pay/linkEnc) 모두 받은 값을 EUC-KR 로 읽는다.
   * UTF-8 로 보내면 상품명 "별 100개" 가 "蹂? 100媛?"·"???" 처럼 깨진다(2026-12-21 카드 결제창에서 확인).
   * 홈페이지(PaymentCheckout.tsx)와 똑같이 언제나 EUC-KR 로 보낸다.
   */
  function postForm(action, fields) {
    const form = document.createElement('form');
    form.method = 'POST'; form.action = action; form.acceptCharset = 'EUC-KR'; form.style.display = 'none';
    Object.keys(fields).forEach((k) => { const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = fields[k] == null ? '' : String(fields[k]); form.appendChild(i); });
    document.body.appendChild(form);
    if (window.__payForm) window.__payForm(form); else form.submit();
  }
  /** 보호자가 보는 결제·사용 내역. back = 돌아갈 곳(가게 또는 보호자 화면). */
  async function openPayHistory(back = openStore) {
    openModal('<h2>🧾 결제 · 사용 내역</h2><p class="sub" id="payMsg">불러오는 중이에요…</p><div class="btns"><button class="big-btn" data-act="close">돌아가기</button></div>', { close: back }, 'has-back');
    let h;
    try { h = await AC.payHistory(); } catch (err) { return payMsg(err.message || '불러오지 못했어요.'); }
    const when = (t) => { const d = new Date(t); return `${dayText(t)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
    const orders = h.orders.map((o) => `<div class="store-row"><span>${ITEM_NAME(o.product)}<small>${when(o.paid_at || o.created)}${o.channel === 'google' ? ' · 구글 플레이' : o.channel === 'apple' ? ' · App Store' : ''} · ${o.status === 'refunded' ? `환불 ${won(o.refund_won)}` : '결제 완료'}</small></span><b>${won(o.won)}</b></div>`).join('');
    const USE = { credit: '충전', refund: '환불', spend: '사용' };
    const what = (l) => (l.kind !== 'spend' ? '' : /^story:/.test(l.source || '') ? ' · 이야기 열기' : /^suit|^wardrobe/.test(l.source || '') ? ' · 옷' : /^pet|^gift/.test(l.source || '') ? ' · 단짝 선물' : /^room|^vill|^furn/.test(l.source || '') ? ' · 가구' : '');
    const ledger = h.ledger.map((l) => `<div class="store-row"><span>${USE[l.kind] || l.kind}${what(l)}<small>${when(l.created)}</small></span><b>${l.amount > 0 ? '+' : ''}${l.amount}개</b></div>`).join('');
    openModal(`
      <h2>🧾 결제 · 사용 내역</h2>
      <dl class="list"><dt>남은 충전 별</dt><dd><b>${h.paid}</b>개</dd><dt>이야기 이용권</dt><dd>${h.pass > Date.now() ? `${dayText(h.pass)}까지` : '없어요'}</dd></dl>
      <div class="store"><h3>결제</h3>${orders || '<p class="store-note">아직 결제한 것이 없어요.</p>'}
        <h3>충전 별이 오고 간 내역</h3>${ledger || '<p class="store-note">아직 없어요.</p>'}</div>
      <div class="btns"><button class="big-btn" data-act="close">돌아가기</button></div>`, { close: back }, 'has-back');
  }
  /** 결제창에서 돌아왔을 때(?pay=done|vacct|fail|cancel): 주소를 정리하고, 계정을 다시 읽어 보호자에게 결과를 알린다.
      vacct = 가상계좌를 받았을 뿐 아직 입금 전(입금되면 결제 서버가 지급한다). */
  async function payReturn() {
    const m = /[?&]pay=(done|vacct|fail|cancel)\b/.exec(location.search);
    if (!m) return;
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* 주소를 못 고쳐도 계속한다 */ }
    await AC.ready;
    if (AC.state !== 'in') return;
    const before = { paid: paidN(), pass: passUntil(), mail: (AC.user && AC.user.mail) || 0 };
    if (m[1] === 'done') { // 승인 통지가 조금 늦게 올 수 있어 몇 번 다시 읽는다
      for (let i = 0; i < 5; i++) {
        await AC.refresh().catch(() => null);
        if (paidN() !== before.paid || passUntil() !== before.pass || ((AC.user && AC.user.mail) || 0) !== before.mail) break;
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
    const passBuy = passUntil() > before.pass && paidN() === before.paid && ((AC.user && AC.user.mail) || 0) === before.mail; // 이용권만 샀다
    const text = m[1] === 'done' && passBuy ? `결제가 끝났어요. 이야기 이용권은 <b>${dayText(passUntil())}</b>까지예요.<br>이제 모든 이야기를 볼 수 있어요.`
      : m[1] === 'done' ? `결제가 끝났어요. 별은 <b>📮 우편함</b>으로 보냈어요 — 아이와 함께 우편을 받아 주세요.${passUntil() ? `<br>이야기 이용권은 <b>${dayText(passUntil())}</b>까지예요.` : ''}<br><b>우편을 받으면 청약철회를 할 수 없어요.</b> 받기 전 7일 안에는 우편함에서 청약철회할 수 있어요.`
      : m[1] === 'vacct' ? '가상계좌 번호를 받았어요. 결제창에 적힌 계좌로 기한 안에 입금하면 별은 우편함으로, 이용권은 바로 들어와요.<br>입금한 뒤에는 \'결제 · 사용 내역\'에서 확인해 주세요.'
      : m[1] === 'fail' ? '결제가 되지 않았어요. 빠져나간 돈은 없어요.' : '결제를 그만두었어요. 빠져나간 돈은 없어요.';
    openModal(`<h2>보호자 확인</h2><p class="sub">${text}</p><div class="btns">${m[1] === 'done' && window.Mail ? '<button class="big-btn go" data-act="mail">📮 우편함 열기</button>' : ''}<button class="big-btn" data-act="close">닫기</button></div>`, { close: closeModal, mail: () => Mail.open() });
    showStars();
  }

  function refreshMusicBtn() { document.querySelectorAll('.btn-music').forEach((b) => { b.textContent = save.music !== false ? '🎵' : '🔕'; }); }
  document.querySelectorAll('.btn-music').forEach((b) => b.addEventListener('click', () => {
    save.music = save.music === false; persist();
    S.setMusic(save.music); refreshMusicBtn(); S.sfx('tap');
  }));
  refreshMusicBtn();

  // ── 시작 ──────────────────────────────────────────────────
  Pet.init({ save: () => save, stars: starN, spendStars, persist, speak, hush, S, FX, EP, MASCOTS, openModal, closeModal, confetti, write: petWrite,
    care: (k) => { if (GUEST) { guestLock(); return; } go('town'); Village.care(k); }, // 이사 같은 마을 일은 우리 집·마을에서(buddy.js)
    // 단짝 방에 서 있는 내 캐릭터 그림(갈아입은 옷 포함) — world.js 의 drawHero 와 같은 규칙
    heroArt: (key, f) => { const a = artOf(save), suit = save.suit || 'hero'; const worn = suit !== 'hero' ? ((key !== 'down' && a[`hero_suit_${suit}_${key}`]) || a[`hero_suit_${suit}`]) : null; const im = worn || (key === 'cheer' ? a.hero_cheer : null) || a[`hero_${key}_${f || 0}`] || a[`hero_${key}_0`] || a.hero_down_0; return { src: im ? im.src : '', side: !worn || !!(key !== 'down' && a[`hero_suit_${suit}_${key}`]) }; },
    // 키우던 단짝이 독립하면 모험에 데려가던 자리는 같은 종류의 원래 친구로 돌아가고, 새 단짝이 태어나면 다시 묻는다
    left: () => { save.palPet = false; save.petAsked = false; altLines.clear(); } });
  Study.init({ save: () => save, stars: starN, persist, hush, speak: speakParts, S, FX, confetti, go, today, pen: () => H.pen(save.hero, 8, EP.hero_face && EP.hero_face.src) });
  EN.init({ guest: () => GUEST, locked: () => guestLock(), save: () => save, stars: starN, persist, hush, speak: speakParts, voice: voiceState, clip: (t) => !!VO[vkey(t)], S, FX, confetti, go, today, name: heroName, pen: () => H.pen(save.hero, 8, EP.hero_face && EP.hero_face.src),
    lobby: () => { if (screen === 'modes') renderModes(); }, villageRefresh: () => { if (screen === 'town' && Village._refresh) Village._refresh(); },
    study: { done: (k) => Study.doneKey(k), reward: (k) => Study.rewardKey(k) },
    story: () => { save.mode = 'storyen'; persist(); go('map'); } }); // 읽기 쪽에서 예전 영어 이야기로 건너간다(따로 잠그지 않는다)
  // 마을에서 뒤따라오는 단짝: 키우는 단짝이 있으면 지금 자란 모습과 지어 준 이름으로, 없으면 모험의 단짝으로
  const townPal = () => { const p = myPet(); if (p && p.stage >= 1) return { src: petLook(p), h: [0, 74, 90, 106, 132][p.stage] || 100, name: Pet.name() }; const a = EP[`npc_${pal()}`]; return a ? { src: a.src, h: 96, right: 1 } : null; };
  const heroSrc = () => { const a = suitArt(save.suit || 'hero', save); return a ? a.src : ''; }, heroFace = () => (EP.hero_face ? EP.hero_face.src : '');
  Village.init({ wardrobe: () => openWardrobe(), save: () => save, stars: starN, spendStars, persist, hush, speak: speakParts, speakBy: (t, by) => speak(t, 'ko-KR', by), S, FX, confetti, go, today, name: heroName, screen: () => screen, bindHold, pal: townPal, paid: paidN, heroSrc, face: heroFace, openModal, closeModal });
  Play.init({ save: () => save, persist, hush, speak: speakParts, S, FX, EP, Pet, openModal, closeModal, confetti, go, today, name: heroName, heroSrc, face: heroFace });
  Places.setup({ save: () => save, persist, hush, speak: speakParts, S, FX, openModal, closeModal, confetti, go, today, name: heroName, openParent });
  if (window.Mail) Mail.init({ AC, openModal, closeModal, speak: speakParts, S, FX, confetti, hush, name: heroName,
    refresh: () => { ['#modesStars', '#mapStars', '#stars', '#townStars', '#petStars', '#rpgStars', '#swStars'].forEach((q) => { const el = $(q); if (el) el.textContent = starN(); }); Mail.badge(); },
    gate: parentGate, gateData: () => (gateOk ? { a: gateOk.a, b: gateOk.b, answer: gateOk.answer, token: gateOk.token } : null), gateReset: () => { gateOk = null; } });
  window.__adv = { get stars() { return starN(); }, spendStars, openStore, openParent, openPayHistory, payReturn, storyPaid, FLAGS, RPG, showRpg, startStory, storyNext, get storyState() { return storyState; }, careApply, showMath, showUse, TALES, get mathQ() { return mathQ; }, get save() { return save; }, tracer, act, go, WORLDS, MODES, startTask, openBook, openWardrobe, attend, round, STAR, get G() { return G; }, get busy() { return busy; }, get task() { return task; }, get roster() { return roster; }, Account: AC, STOCK, artJobs, artTodo, pumpArt, applyArt, syncNow, openAccount, openSetup, paintHero, adopt, get art() { return { busy: [...artBusy], fails: artFails, stop: artStop }; }, pickHero, addHero, removeHero, Pet, Study, SUITS, TL, tlApply, tlLeft, openTimeLimit, openPinSetup, openSettings };
  AC.onMe = onMe;
  applyArt();
  if (AC.me) { adopt(AC.me, true); if (AC.me.user) seen('signup', AC.me.user.login); } // 로그인 대답이 먼저 와 있었으면
  { const n = new URLSearchParams(location.search).get('n'); if (n) giftCode(n); }
  seen('visit');
  if (AC.me && AC.me.user) giftTry();
  go('title');
  payReturn();
  socialReturn();
})();
