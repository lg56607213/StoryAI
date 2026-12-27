/* 단짝 키우기 — 알에서 깨어난 단짝을 키운다. 이 화면은 알 고르기·깨우기·이름 짓기·선물·쓰다듬기·약 바르기(글자 쓰기)를 맡고,
   밥 주기·놀아 주기·씻기기·재우기는 이 방 안에서 아이의 캐릭터가 단짝과 같이 한다(petroom.js — 방에 내 캐릭터가 함께 있다).
   같은 일을 걸어 다니는 우리 집에서도 할 수 있다(buddy.js). 늘고 주는 양과 자라는 규칙은 여기 하나다(fed/played/washed/sleep).
   유아 → 어린이 → 청소년 → 성인으로 한 주에 한 단계씩(밥을 넉넉히 먹어야) 자라 3주~한 달 만에 성인이 되고,
   성인이 되면 사흘 뒤 마을에 제 집을 짓고 이웃이 된다(이사는 buddy.js. 이웃이 된 단짝은 save.petGone 에 남고, 사 준 선물 save.petGifts 는 방에 그대로 있다).
   그 뒤에는 새 알을 골라 다시 키운다. 가끔 일이 생긴다(모기, 다침, 응가). 오래 안 와도 삐지거나 아프지 않고, 돌아오면 반겨 줄 뿐이다.
   다치면 글자(약·밴드)를 써서 낫게 해 주고, 단짝이 놀다가 별을 주워 오기도 한다.
   모은 별로 선물도 사 줄 수 있다. 캐릭터마다 따로 저장한다(save.pet).
   이름은 아이가 지어 준다(save.pet.name). 방 안을 돌아다니고, 만지면 부끄러워하거나 간지러워하거나 달아나고,
   가끔 가렵다고 긁어 달라고 한다. 단짝이 하는 말(TALK)은 그 단짝 목소리로 녹음한다.
   그림은 assets/ep1 의 pet_<단짝>_<egg|1|2|3|4>, 방은 pet_room (tools/ep1_art.py).
   안내 말(SAY)은 해설 목소리로 녹음한다 — 글을 고치면 tools/dump_lines.js 가 다시 읽어 간다. */
(function () {
  'use strict';
  const HOUR = 3600000, DAY = 24 * HOUR;
  const STAGES = ['알', '유아', '어린이', '청소년', '성인'];
  // 한 단계에 한 주: 그 단계가 된 지 GROW_DAY 일이 지나고 그동안 밥을 MEALS 번 먹어야 다음 단계로 자란다 (잘 먹이면 성인까지 3주).
  // 밥이 모자라도 GROW_LATE 일이 지나면 자란다 (늦어도 한 달).
  const GROW_DAY = 7, GROW_LATE = 10;
  const MEALS = [0, 12, 16, 20]; // 이 단계에서 먹어야 하는 밥 (유아·어린이·청소년)
  // 2026-12-20 사용자 지시: 단짝은 유아까지만 자란다(어린이·청소년·성인으로 크지 않는다). 예전에 더 자란 단짝도 유아로 돌아온다.
  // 위의 단계 규칙·그림·대사는 그대로 두었다 — MAX_STAGE 를 4 로 되돌리면 예전처럼 자라 독립한다.
  const MAX_STAGE = 1;
  const LEAVE_DAY = 3; // 성인이 되고 이만큼(날) 지나면 독립한다
  const GONE_MAX = 30; // 독립한 단짝을 이만큼까지 기억한다
  const TALL = [0.56, 0.5, 0.62, 0.76, 0.92]; // 방 높이에 견준 키
  const CRACKS = 12; // 알을 두드려야 하는 횟수
  // per: 한 시간에 줄어드는 양
  const STATS = [
    { id: 'food', icon: '🍚', name: '배부름', per: 9 },
    { id: 'fun', icon: '⚽', name: '즐거움', per: 11 },
    { id: 'clean', icon: '🛁', name: '깨끗함', per: 5 },
    { id: 'rest', icon: '🌙', name: '기운', per: 7 },
  ];
  const FOODS = [
    { id: 'apple', icon: '🍎', name: '사과' }, { id: 'banana', icon: '🍌', name: '바나나' }, { id: 'fish', icon: '🐟', name: '생선' },
    { id: 'meat', icon: '🍖', name: '고기' }, { id: 'carrot', icon: '🥕', name: '당근' }, { id: 'cookie', icon: '🍪', name: '쿠키' },
  ];
  const FAV = { byeol: 'apple', buri: 'meat', kkamnyang: 'cookie', pado: 'fish', choco: 'banana' };
  // 선물: 사 주면 방에 놓인다. at 은 방 안 자리(왼쪽 %, 바닥에서 %)
  // 단짝이 서 있는 가운데(40~60%)는 비워 둔다. 바닥 맨 앞줄(0)은 단짝보다 앞에 그려져 가려지지 않는다(.pet-toy.front)
  const GIFTS = [
    { id: 'ball', icon: '⚽', name: '공', price: 30, at: [24, 0] },
    { id: 'balloon', icon: '🎈', name: '풍선', price: 40, at: [26, 46] },
    { id: 'plant', icon: '🪴', name: '화분', price: 50, at: [97, 13] },
    { id: 'bear', icon: '🧸', name: '곰 인형', price: 80, at: [12.5, 14] },
    { id: 'car', icon: '🚗', name: '장난감 차', price: 100, at: [5, 0] },
    { id: 'drum', icon: '🥁', name: '북', price: 120, at: [4, 15] },
    { id: 'rocket', icon: '🚀', name: '로켓', price: 150, at: [88, 0] },
    { id: 'guitar', icon: '🎸', name: '기타', price: 200, at: [90.5, 15] },
    { id: 'castle', icon: '🏰', name: '성 장난감', price: 250, at: [83.5, 14] },
    { id: 'crown', icon: '👑', name: '왕관', price: 300, at: [96, 0] },
    // 2026-12 에 늘린 선물 — 장난감 30~80, 가구 90~150, 집(텐트) 180. 벽에 거는 것은 바닥에서 58% 위쪽에 둔다
    { id: 'yoyo', icon: '🪀', name: '요요', price: 30, at: [33, 0] },
    { id: 'kite', icon: '🪁', name: '연', price: 40, at: [20, 68] },
    { id: 'ribbon', icon: '🎀', name: '리본 장식', price: 40, at: [30, 72] },
    { id: 'puzzle', icon: '🧩', name: '퍼즐', price: 50, at: [14.5, 0] },
    { id: 'duck', icon: '🦆', name: '오리 인형', price: 60, at: [64, 0] },
    { id: 'book', icon: '📚', name: '그림책', price: 60, at: [72, 0] },
    { id: 'paint', icon: '🎨', name: '그림 도구', price: 70, at: [21, 14] },
    { id: 'lantern', icon: '🏮', name: '등불', price: 70, at: [78, 58] },
    { id: 'clock', icon: '🕰️', name: '시계', price: 80, at: [69.5, 60] },
    { id: 'rainbow', icon: '🌈', name: '무지개 장식', price: 80, at: [91, 58] },
    { id: 'board', icon: '🛹', name: '스케이트보드', price: 80, at: [80, 0] },
    { id: 'frame', icon: '🖼️', name: '액자', price: 90, at: [36, 56] },
    { id: 'sofa', icon: '🛋️', name: '폭신한 소파', price: 120, at: [67, 15] },
    { id: 'bed', icon: '🛏️', name: '단짝 침대', price: 150, at: [30, 15] },
    { id: 'tent', icon: '⛺', name: '놀이 텐트', price: 180, at: [75.5, 14] },
  ];
  const SAY = {
    pick: '어떤 알을 키워 볼까요? 마음에 드는 알을 골라 보세요!',
    swap: '어떤 단짝과 지내 볼까요? 지금 단짝은 쉬고 있다가 다시 만날 수 있어요.',
    swapped: '다시 만났어요! 단짝이 반가워해요.',
    tap: '알을 톡톡 두드려서 아기를 깨워 주세요!',
    born: '우와, 알에서 아기가 태어났어요! 밥도 주고 놀아 주면서 잘 돌봐 주세요.',
    mosq: '앗, 모기가 나타났어요! 손으로 탁 눌러서 모기채로 잡아 주세요!',
    hurt: '아야, 넘어져서 다쳤어요! 글자를 써서 약을 바르고 밴드를 붙여 주세요.',
    medi: '약을 발라 줄까요? 약이라고 써 보세요!',
    band: '밴드를 붙여 줄 차례예요. 밴드라고 써 보세요! 먼저 밴!',
    next: '약을 잘 발랐어요! 이제 밴드를 붙여 주세요.',
    found: '놀다가 반짝이는 별을 주워 왔어요! 별을 눌러서 받아 주세요.',
    sulk: '오랫동안 안 와서 삐졌어요. 살살 쓰다듬어서 달래 주세요.',
    poop: '응가를 했어요! 눌러서 깨끗이 치워 주세요.',
    fixed: '참 잘했어요! 이제 기분이 좋아졌어요.',
    food: '무엇을 먹일까요? 맛있는 것을 골라 주세요!',
    play: '공을 눌러서 던져 주세요!',
    wash: '거품이 보글보글! 손으로 쓱쓱 문질러 주세요.',
    sleep: '쉿, 코 자고 있어요. 푹 자면 기운이 나요.',
    gift: '선물을 받고 정말 기뻐해요!',
    grow: '쑥쑥 자랐어요! 정말 잘 돌봐 주었어요!',
    adult: '와, 다 자라서 멋진 성인이 되었어요! 곧 마을에 제 집을 짓고 이웃이 될 거예요.',
    left: '단짝이 마을의 이웃이 되었어요! 새로운 알을 골라서 또 키워 볼까요?',
    back: '보고 싶었대요! 다시 와 줘서 정말 기뻐해요.',
    home: '밥 주기, 놀아 주기, 씻기기, 재우기는 이 방에서 친구가 단짝이랑 같이 해요.',
    name: '단짝의 이름을 지어 주세요!',
  };
  // 단짝이 직접 하는 말 — 단짝마다 자기 목소리로 녹음한다 (tools/dump_lines.js)
  const TALK = {
    shy: '부끄러워~',
    tickle: '히히, 간지러워!',
    run: '나 잡아 봐라~!',
    pet: '쓰다듬어 주니까 좋아!',
    itch: '여기가 가려워. 긁어 줘!',
    thanks: '아, 시원해! 긁어 줘서 고마워!',
    named: '우와, 이름이 마음에 쏙 들어!',
    go: '나도 같이 모험 갈래! 나를 데려가 줘!',
    // 다 자라서 독립할 때 주인공에게 하는 인사 (차례대로)
    bye1: '나 이제 다 컸어! 그동안 돌봐 줘서 정말 고마워.',
    bye2: '이제 마을에 내 집을 짓고, 친구의 이웃이 될 거야.',
    bye3: '이사하는 걸 도와줄래? 우리 같이 가자!',
  };
  const NAME_MAX = 8;
  const POSES = ['jump', 'shy', 'tickle', 'wiggle'];
  const WALK = [24, 76]; // 방 안에서 걸어 다니는 범위(왼쪽 %)
  const CRACK = '<svg viewBox="0 0 100 125" fill="none" stroke="#5b3a1e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path class="k1" d="M50 20l-7 12 9 8-8 12 7 7"/><path class="k2" d="M44 52l-14 6 5 11-10 8M51 59l12 5-3 12 11 6"/><path class="k3" d="M18 62l10-4M82 58l-12 6M30 30l8 6M72 34l-9 5M40 90l6-10 8 6 7-9"/></svg>';
  const MOODS = ['asleep', 'sulk', 'hurt', 'bugged', 'sad', 'happy'];
  const BRIEF = ['born', 'fixed', 'gift', 'food', 'play', 'wash', 'back', 'home']; // 잠깐 보였다 사라지는 안내
  const FINDS = 3; // 주워 온 별을 이만큼까지 들고 기다린다 (2~4시간에 하나)
  const HEAL_STARS = 5, MOSQ_STARS = 3;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const $ = (s, r = document) => r.querySelector(s);

  let api = null, active = false, mode = 'idle', timer = 0, raf = 0, ticks = 0, job = null, lastPat = 0, said = '', capT = 0, wrote = '';
  // 방 안에서 하는 짓: 서 있는 자리(pos, 왼쪽 %)·보는 쪽(face)·가려운 곳(itch)·다음에 혼자 움직일 때(idleAt)
  let pos = 50, face = 1, walkT = 0, talkT = 0, poseT = 0, talkAt = 0, itch = null, idleAt = 0, itchAt = 0, lastTap = '', strokes = 0;
  const P = () => api.save().pet;
  const S = () => api.S, FX = () => api.FX;
  const nameOf = (kind) => (api.MASCOTS[kind] || {}).name || '단짝';
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const cleanName = (t) => String(t || '').replace(/[<>&"'`{}|\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  /** 아이가 지어 준 이름. 아직 안 지었으면 그 친구의 원래 이름 */
  const petName = (p) => (p && cleanName(p.name)) || nameOf(p && p.kind);
  const artOf = (kind, stage) => {
    const EP = api.EP, a = EP[`pet_${kind}_${stage || 'egg'}`] || EP[`npc_${kind}`];
    return a ? a.src : (api.MASCOTS[kind] || {}).img || '';
  };
  /** 보이는 모습: 유아 단계는 껍데기 없는 아장아장 모습(2단계 그림, 키만 작게)으로 보인다 — 방·마을·판 어디서나 같은 규칙.
      반쯤 깨진 알을 쓴 그림(pet_*_1)은 알에서 깨어나는 순간에만 쓴다. */
  const lookStage = (p) => (p && p.stage === 1 ? 2 : p ? p.stage : 0);
  const stageDays = (p, now = Date.now()) => (now - (p.stageAt || p.born)) / DAY; // 이 단계가 된 지 며칠
  const mealsLeft = (p) => Math.max(0, MEALS[p.stage] - (p.meals || 0)); // 자라려면 더 먹어야 하는 밥
  const canGrow = (p, now = Date.now()) => p.stage >= 1 && p.stage < MAX_STAGE && (stageDays(p, now) >= GROW_LATE || (stageDays(p, now) >= GROW_DAY && !mealsLeft(p)));
  /** 다음 단계까지 얼마나 왔는지(0~1). 지난 날과 먹은 밥 가운데 덜 찬 쪽을 따른다. 성인은 독립하는 날까지 */
  const growRate = (p, now = Date.now()) => {
    if (p.stage >= MAX_STAGE && MAX_STAGE < 4) return 1;
    if (p.stage >= 4) return clamp((now - (p.adultAt || now)) / (LEAVE_DAY * DAY), 0, 1);
    if (canGrow(p, now)) return 1;
    return clamp(Math.min(stageDays(p, now) / GROW_DAY, (p.meals || 0) / MEALS[p.stage]), 0, 1);
  };
  const dayOf = (p, now = Date.now()) => Math.floor((now - p.born) / DAY) + 1; // 태어난 지 며칠째
  const leaving = (p, now = Date.now()) => p.stage === 4 && !!p.adultAt && now - p.adultAt >= LEAVE_DAY * DAY;
  /** 단계 이름. 유아 단계의 첫 며칠(걸음마 전)은 '아기'라고 부른다 — 돌봄 단계는 buddy.js */
  const stageName = (p) => (p.stage === 1 && window.Buddy && window.Buddy.lvOf(p) === 0 ? '아기' : STAGES[p.stage]);
  const NAP = 30000; // 방에서 재우면 적어도 이만큼은 잔다(깨우기를 누르면 바로 깬다)
  const lowest = (p) => STATS.reduce((m, s) => (p.st[s.id] < p.st[m.id] ? s : m), STATS[0]);

  /** 지난 시간만큼 배고파지고 심심해진다. 그사이 생긴 일(응가·삐짐·모기·다침)도 여기서 정한다. */
  function update(now = Date.now()) {
    const p = P();
    if (!p || !p.born) return p;
    const h = clamp((now - p.last) / HOUR, 0, 72);
    p.last = now;
    STATS.forEach((s) => {
      if (s.id === 'rest' && p.asleep) { p.st.rest = Math.min(100, p.st.rest + (active ? 9000 : 200) * h); return; }
      const d = s.per * h * (p.asleep ? 0.5 : 1) * (s.id === 'clean' ? 1 + p.poop : 1);
      p.st[s.id] = Math.max(Math.min(p.st[s.id], 8), p.st[s.id] - d); // 아무리 오래 비워도 바닥까지는 안 간다
    });
    if (p.asleep && p.st.rest >= 100 && !(active && now - p.asleep < NAP)) { p.asleep = 0; p.woke = true; } // 방에서 보고 있으면 눕자마자 깨지 않는다
    while (p.poop < 3 && now >= p.poopAt) { p.poop++; p.poopAt += rnd(3, 5) * HOUR; }
    if (p.poopAt < now) p.poopAt = now + rnd(3, 5) * HOUR;
    // 놀다가 별을 주워 온다 (예전 저장에는 이 값이 없다)
    if (p.found == null) p.found = 0;
    if (!p.findAt) p.findAt = now + 2 * 60000;
    while (p.found < FINDS && now >= p.findAt) { p.found++; p.findAt += rnd(2, 4) * HOUR; }
    if (p.findAt < now) p.findAt = now + rnd(2, 4) * HOUR;
    // 오래 안 왔어도 삐지거나 아프지 않는다. 돌아오면 반겨 줄 뿐이다(예전 저장의 삐짐도 지운다)
    if (p.sulk) p.sulk = 0;
    if (now - p.seen > 20 * HOUR) {
      p.missed = Math.max(1, Math.floor((now - p.seen) / DAY)); p.seen = now;
      p.poop = Math.min(p.poop, 1); p.ev = null; p.evAt = now + rnd(30, 90) * 60000;
      STATS.forEach((s) => { p.st[s.id] = Math.max(p.st[s.id], 45); });
      if (p.asleep) { p.asleep = 0; p.st.rest = 100; }
    }
    // 유아보다 더 자란 단짝(예전 저장)은 유아로 돌아온다. 걸음마는 뗀 것으로 둔다
    if (p.born && p.stage > MAX_STAGE) { p.stage = MAX_STAGE; p.stageAt = now; p.adultAt = 0; p.meals = 0; if (!p.walked) p.walked = now; api.persist(); }
    // 예전 저장: 다 자란 단짝은 오늘부터 독립할 날을, 유아는 태어난 날부터·더 자란 단짝은 오늘부터 한 주를 센다 (다음에 와도 이어 세게 바로 적어 둔다)
    if ((p.stage === 4 && !p.adultAt) || !p.stageAt) {
      if (p.stage === 4 && !p.adultAt) p.adultAt = now;
      if (!p.stageAt) p.stageAt = p.stage > 1 ? now : p.born;
      api.persist();
    }
    if (!p.ev && !p.asleep && now >= p.evAt) p.ev = { type: p.evN++ % 2 ? 'hurt' : 'mosq', n: 3, step: 0 };
    return p;
  }
  const care = (n) => { const p = P(); if (p && p.born) p.care += n; };

  // ── 화면 ──────────────────────────────────────────────────
  function caption(key) {
    const el = $('#petSay');
    clearTimeout(capT);
    if (!key) { el.hidden = true; said = ''; return; }
    if (said === key && !el.hidden) return;
    el.textContent = SAY[key]; el.hidden = false;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    api.speak(SAY[key]);
    said = key;
    if (BRIEF.includes(key)) capT = setTimeout(() => { if (said === key) { el.hidden = true; said = ''; } }, 6500);
  }
  /** 해설이 글 그대로 말한다(petroom.js 의 장면) — 잠깐 보였다 사라진다 */
  function sayText(text) {
    const el = $('#petSay');
    clearTimeout(capT);
    el.textContent = text; el.hidden = false;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    api.speak(text);
    said = '#';
    capT = setTimeout(() => { if (said === '#') { el.hidden = true; said = ''; } }, 7000);
  }
  function setBar(html) { $('#petBar').innerHTML = html; }
  const barBtn = (act, icon, label, cls = '') => `<button class="pet-btn ${cls}" data-pet="${act}"><i>${icon}</i><b>${label}</b></button>`;

  function enter() {
    active = true; mode = 'idle'; job = null; said = '';
    pos = 50; face = 1; itch = null; lastTap = '';
    idleAt = Date.now() + 4000; itchAt = Date.now() + rnd(11, 16) * 1000;
    clearInterval(timer);
    timer = setInterval(tick, 1000);
    const bg = api.EP.pet_room;
    $('#petBg').style.backgroundImage = bg ? `url(${bg.src})` : '';
    render();
    if (wrote) { const act = wrote; wrote = ''; treat(act); }
  }
  function leave() {
    active = false;
    if (window.PetRoom) window.PetRoom.cancel();
    clearInterval(timer); cancelAnimationFrame(raf); clearTimeout(capT);
    clearTimeout(walkT); clearTimeout(talkT); clearTimeout(poseT); itch = null;
    const p = P();
    if (p && p.born) p.seen = Date.now();
    api.persist();
  }

  function render() {
    const p = update();
    $('#petStars').textContent = api.stars();
    $('#pet').classList.toggle('night', !!(p && p.asleep));
    $('#pet').classList.toggle('picking', !p);
    $('#petChip').hidden = !(p && p.born);
    $('#petSwap').hidden = !p;
    $('#petStats').hidden = !(p && p.born);
    if (!p) return renderEggs();
    if (!p.born) return renderEgg();
    renderRoom();
  }

  // 알 고르기
  function renderEggs() {
    const mine = api.save().pal, gone = (api.save().petGone || []).slice(-6);
    // 독립해서 떠난 단짝들은 아래에 사진으로 남는다
    const album = gone.length ? `<div class="pet-gone"><b>이웃이 된 단짝</b>${gone.map((g) => `<span><img src="${artOf(g.kind, 4)}" alt="" draggable="false"><small>${esc(cleanName(g.name) || nameOf(g.kind))}</small></span>`).join('')}</div>` : '';
    $('#petStage').innerHTML = `<div class="pet-eggs ${gone.length ? 'has-gone' : ''}">${Object.keys(api.MASCOTS).map((k) => `<button class="pet-egg-card ${k === mine ? 'mine' : ''}" data-egg="${k}">
      <img src="${artOf(k)}" alt="" draggable="false"><b>${nameOf(k)}</b><small>${api.MASCOTS[k].kind || ''}</small></button>`).join('')}</div>${album}`;
    setBar('');
    caption('pick');
  }
  function pickEgg(kind) {
    const now = Date.now();
    api.save().pet = { kind, born: 0, crack: 0, stage: 0, care: 0, st: { food: 45, fun: 55, clean: 85, rest: 70 }, last: now, seen: now, poop: 0, poopAt: 0, found: 0, findAt: 0, ev: null, evAt: 0, evN: 0, sulk: 0, asleep: 0, gifts: (api.save().petGifts || []).slice() };
    api.persist();
    S().sfx('good');
    render();
  }

  // 알 깨우기
  function renderEgg() {
    const p = P();
    $('#petStage').innerHTML = `<button class="pet-me egg" id="petMe" style="--tall:${TALL[0]}" aria-label="알 두드리기">
      <img src="${artOf(p.kind)}" alt="" draggable="false"><span class="pet-crack c${Math.min(3, Math.floor(p.crack / (CRACKS / 3)))}">${CRACK}</span></button>`;
    setBar(`<div class="pet-hint">👆 알을 톡톡! <span class="pet-dots">${dots(p.crack, CRACKS)}</span></div>`);
    caption('tap');
  }
  const dots = (n, of) => Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
  function tapEgg() {
    const p = P(), me = $('#petMe');
    if (job) return;
    p.crack++;
    S().sfx(p.crack % 4 ? 'bump' : 'pop');
    me.classList.remove('knock'); void me.offsetWidth; me.classList.add('knock');
    FX().burstAt(me, { n: 4, bits: ['✨'], spread: 70 });
    if (p.crack < CRACKS) { api.persist(); return renderEgg(); }
    job = 'hatch';
    me.classList.add('hatching');
    S().sfx('magic');
    setTimeout(() => {
      const now = Date.now();
      Object.assign(p, { born: now, stage: 1, last: now, seen: now, poopAt: now + 4 * 60000, findAt: now + 3 * 60000, evAt: now + 70000 });
      api.persist();
      job = null;
      S().sfx('fanfare'); api.confetti(40);
      render();
      FX().burstAt($('#petMe'), { n: 18, spread: 160 });
      said = ''; caption('');
      setTimeout(() => { if (active) askName(true); }, 1100);
    }, 1300);
  }

  // 방
  function renderRoom() {
    const p = P();
    const toys = GIFTS.filter((g) => p.gifts.includes(g.id)).map((g) => `<button class="pet-toy${g.at[1] ? '' : ' front'}" data-toy="${g.id}" style="left:${g.at[0]}%;bottom:${g.at[1]}%">${g.icon}</button>`).join('');
    $('#petStage').innerHTML = `${toys}<div class="pet-floor" id="petFloor"></div><div class="pet-floor" id="petFinds"></div>
      <div class="pet-me" id="petMe" style="--tall:${TALL[p.stage]};--face:${face};left:${pos}%"><span class="pet-shadow"></span><img src="${artOf(p.kind, lookStage(p))}" alt="" draggable="false"><span class="pet-talk" id="petTalk" hidden></span><span class="pet-bubble" id="petBubble" hidden></span><span class="pet-mark" id="petMark"></span></div>`;
    itch = null;
    $('#petStats').innerHTML = STATS.map((s) => `<div class="pet-stat" data-stat="${s.id}"><i>${s.icon}</i><span><u></u></span></div>`).join('');
    bindPat($('#petMe'));
    mode = 'idle';
    if (window.PetRoom) window.PetRoom.mount(); // 내 캐릭터도 방에 들어온다
    refresh(true);
  }

  /** 지금 가장 먼저 해 줘야 하는 일에 맞춰 아래 단추와 안내를 바꾼다. */
  function refresh(first) {
    const p = P(), me = $('#petMe');
    if (!p || !p.born || !me) return;
    $('#petStars').textContent = api.stars();
    $('#petName').textContent = petName(p);
    if (itch && !free(p)) endItch();
    refreshGrow();
    STATS.forEach((s) => {
      const el = $(`.pet-stat[data-stat="${s.id}"]`), v = p.st[s.id];
      el.querySelector('u').style.width = `${v}%`;
      el.classList.toggle('low', v < 35);
    });
    $('#pet').classList.toggle('night', !!p.asleep);
    const low = lowest(p), sad = p.st[low.id] < 35;
    const mood = p.asleep ? 'asleep' : p.sulk ? 'sulk' : p.ev && p.ev.type === 'hurt' ? 'hurt' : p.ev ? 'bugged' : sad ? 'sad' : 'happy';
    if (!me.classList.contains(mood)) { me.classList.remove(...MOODS); me.classList.add(mood); }
    $('#petMark').className = `pet-mark ${p.ev && p.ev.type === 'hurt' ? (p.ev.step ? 'wound mild' : 'wound') : p.band && Date.now() - p.band < HOUR ? 'band' : ''}`;
    const bubble = $('#petBubble'), needIcon = p.ev ? '' : window.PetNeeds ? window.PetNeeds.icon(p) : ''; // 다쳤거나 모기에 물렸을 때는 그것부터(바람은 뒤에)
    const think = p.asleep ? '💤' : p.sulk ? '💢' : p.ev && p.ev.type === 'hurt' ? '😢' : p.ev ? '😖' : needIcon || (sad ? low.icon : '');
    bubble.textContent = think; bubble.hidden = !think;
    // 응가
    const floor = $('#petFloor');
    if (floor.children.length !== p.poop) floor.innerHTML = Array.from({ length: p.poop }, (_, i) => `<button class="pet-poop" data-poop style="left:${[34, 66, 24][i]}%">💩</button>`).join('');
    // 주워 온 별
    const finds = $('#petFinds');
    if (finds.children.length !== p.found) finds.innerHTML = Array.from({ length: p.found }, (_, i) => `<button class="pet-find" data-find style="left:${[60, 40, 70][i]}%;--d:${i * 0.25}s" aria-label="별 받기">⭐</button>`).join('');
    if (mode !== 'idle' || job) return;
    // 모기
    const mosq = p.ev && p.ev.type === 'mosq' && !p.sulk && !p.asleep;
    if (mosq && !$('.pet-mosq')) {
      for (let i = 0; i < p.ev.n; i++) {
        const m = document.createElement('button');
        m.className = 'pet-mosq'; m.dataset.mosq = ''; m.textContent = '🦟';
        m.dataset.sp = rnd(0.55, 0.85); m.dataset.ph = rnd(0, 6);
        $('#petStage').appendChild(m);
      }
      flyMosq();
    }
    if (p.asleep) { setBar(barBtn('wake', '☀️', '깨우기', 'wide')); caption('sleep'); if (p.missed) p.missed = 0; }
    else if (p.sulk) { setBar('<div class="pet-hint">🤲 살살 쓰다듬어 주세요</div>'); caption('sulk'); }
    else if (mosq) { setBar(`<div class="pet-hint">${SWATTER} 모기를 눌러 잡아요!</div>`); caption('mosq'); }
    else if (p.ev) {
      const art = (id, e) => (api.EP[id] ? `<img src="${api.EP[id].src}" alt="">` : e);
      setBar(barBtn('medi', art('prop_item_medicine', '🧴'), '✏️ 약 바르기', p.ev.step ? 'done' : 'glow') + barBtn('band', art('prop_item_bandage', '🩹'), '✏️ 밴드 붙이기', p.ev.step ? 'glow' : ''));
      if (!wrote) caption(p.ev.step ? 'next' : 'hurt');
    } else {
      // 돌보기는 이 방에서 내 캐릭터가 단짝과 같이 한다(petroom.js)
      const l = window.Buddy ? window.Buddy.lvOf(p) : 1;
      setBar((needIcon ? barBtn('care:need', needIcon, window.PetNeeds.name(p), 'glow') : '') + barBtn('care:feed', l ? '🍚' : '🍼', l >= 2 ? '같이 밥 먹기' : '밥 주기', low.id === 'food' && sad ? 'glow' : '') + barBtn('care:play', '🧸', '놀아 주기', low.id === 'fun' && sad ? 'glow' : '')
        + barBtn('care:wash', '🛁', l >= 2 ? '같이 씻기' : '씻기기', low.id === 'clean' && sad ? 'glow' : '') + barBtn('care:sleep', '🌙', l >= 4 ? '잘 자 인사' : '재우기', low.id === 'rest' && sad ? 'glow' : '') + barBtn('home:cook', '🍳', '같이 요리하기') + barBtn('shop', '🎁', '선물 가게'));
      if (p.missed) { p.missed = 0; api.persist(); said = ''; caption('back'); joy('보고 싶었어!', 14); }
      else if (p.poop) caption('poop');
      else if (p.found) caption('found');
      else if (['sulk', 'mosq', 'hurt', 'next', 'poop', 'found', 'sleep', 'pick', 'tap'].includes(said)) caption('');
      if (!grow()) farewell();
    }
  }

  function tick() {
    if (!active) return;
    const p = update();
    if (!p || !p.born) return;
    p.seen = Date.now();
    if (p.woke) { p.woke = false; care(3); S().sfx('good'); FX().floatAt($('#petMe'), '잘 잤다!', 'good'); said = ''; caption(''); }
    if (++ticks % 10 === 0) api.persist();
    refresh();
    idle(Date.now());
    if (window.PetRoom) window.PetRoom.tick();
    if (window.PetNeeds && mode === 'idle' && !job) window.PetNeeds.tick(p, true); // 때때로 무언가를 바란다
  }

  // ── 자라기 ────────────────────────────────────────────────
  function grow() {
    const p = P();
    if (job || mode !== 'idle' || !canGrow(p)) return false;
    job = 'grow';
    const me = $('#petMe');
    me.classList.add('evolve');
    S().sfx('magic');
    setTimeout(() => {
      growNow();
      S().sfx('levelup'); api.confetti(50);
      const key = p.stage === 4 ? 'adult' : 'grow';
      api.openModal(`<h2>🎉 ${esc(petName(p))}${josa(petName(p), '이', '가')} ${STAGES[p.stage]}${josa(STAGES[p.stage], '이', '가')} 되었어요!</h2>
        <img class="pet-grown" src="${artOf(p.kind, lookStage(p))}" alt="">
        <p class="sub">${p.stage === 4 ? '다 자랐어요! 사흘 뒤에는 마을에 제 집을 짓고 이웃이 돼요.<br>그동안 많이 놀아 주세요.' : `한 주 동안 밥을 ${MEALS[p.stage]}번 먹으면 ${STAGES[p.stage + 1]}${josa(STAGES[p.stage + 1], '이', '가')} 돼요.`}</p>
        <div class="btns"><button class="big-btn go" data-act="ok">좋아!</button></div>`, { ok: () => { api.closeModal(); api.hush(); } });
      api.speak(SAY[key]);
      job = null;
      renderRoom();
    }, 1400);
    return true;
  }

  // ── 독립 ──────────────────────────────────────────────────
  /** 성인이 되고 사흘이 지나면 주인공에게 인사하고, 마을에 제 집을 지으러 간다(이사는 마을에서 같이 한다 — buddy.js). 미뤄도 떠나지 않고 기다린다. */
  let byeAsked = false;
  function farewell() {
    const p = P();
    if (job || mode !== 'idle' || !leaving(p) || !$('#modal').hidden || byeAsked) return;
    job = 'bye'; byeAsked = true;
    settle(true);
    said = ''; caption('');
    const name = petName(p), lines = ['bye1', 'bye2', 'bye3'];
    setBar(`<div class="pet-hint">💌 ${esc(name)}${josa(name, '이', '가')} 할 말이 있대요</div>`);
    const say = (i) => {
      const last = i === lines.length - 1;
      api.openModal(`<img class="pet-grown bye" src="${artOf(p.kind, lookStage(p))}" alt="">
        <p class="pet-bye"><b>${esc(name)}</b>${TALK[lines[i]]}</p>
        <div class="btns">${last ? '<button class="big-btn ghost" data-act="no">조금 이따가</button>' : ''}<button class="big-btn go" data-act="ok">${last ? '이사 도와주러 가기 🏡' : '다음 ▶'}</button></div>`,
      { ok: () => { if (!last) return say(i + 1); api.closeModal(); api.hush(); job = null; api.care('move'); }, no: () => { api.closeModal(); api.hush(); job = null; refresh(); } });
      api.speak(TALK[lines[i]], 'ko-KR', p.kind);
    };
    setTimeout(() => { if (active && job === 'bye') say(0); else if (job === 'bye') job = null; }, 900);
  }
  /** 자란다(저장만): 다음 단계로, 밥 세기는 처음부터 */
  function growNow() {
    const p = P();
    p.stage++; p.stageAt = Date.now(); p.meals = 0;
    if (p.stage === 4) p.adultAt = p.stageAt;
    api.persist();
    if (window.Buddy) window.Buddy.grew(p);
    return p;
  }
  /** 독립한다(저장만): 이웃이 된 단짝은 save.petGone 에 남는다. more = 집 자리·모습·하는 일 */
  function depart(more) {
    const p = P(), sv = api.save(), g = Object.assign({ kind: p.kind, name: petName(p), born: p.born, left: Date.now() }, more);
    sv.petGone = (sv.petGone || []).concat(g).slice(-GONE_MAX);
    sv.petGifts = p.gifts.slice(); // 사 준 선물은 방에 그대로 남아 다음 단짝이 물려받는다
    sv.pet = null;
    api.left();
    api.persist();
    byeAsked = false;
    return g;
  }
  const josa = (word, a, b) => { const c = word.charCodeAt(word.length - 1) - 0xac00; return c >= 0 && c % 28 ? a : b; };

  // ── 이름 짓기 ──────────────────────────────────────────────
  /** 알에서 깨어나면 이름을 지어 준다. 이름표를 누르면 언제든 바꿀 수 있다. */
  function askName(first) {
    const p = P();
    if (!p || !p.born || !$('#modal').hidden || (!first && (job || mode !== 'idle'))) return;
    settle();
    const ok = () => {
      const inp = $('#petNameIn'), name = cleanName(inp.value);
      if (!name) { inp.classList.add('need'); S().sfx('nope'); FX().shake(inp); return; }
      p.name = name;
      api.persist();
      api.closeModal(); api.hush();
      $('#petName').textContent = name;
      S().sfx('win');
      joy('', 12);
      talk('named', 3200);
      if (first) setTimeout(() => { if (active && mode === 'idle' && !job && !said) caption('born'); }, 3400);
    };
    api.openModal(`<h2>${first ? '🎉 아기가 태어났어요!' : '✏️ 이름 바꾸기'}</h2>
      <img class="pet-grown naming" src="${artOf(p.kind, lookStage(p))}" alt="">
      <p class="sub">단짝의 이름을 지어 주세요</p>
      <input id="petNameIn" class="name-input" maxlength="${NAME_MAX}" value="${esc(petName(p))}" placeholder="이름" autocomplete="off" enterkeyhint="done" aria-label="단짝 이름">
      <div class="btns">${first ? '' : '<button class="big-btn ghost" data-act="no">그만</button>'}<button class="big-btn go" data-act="ok">이 이름으로!</button></div>`,
    { ok, no: () => { api.closeModal(); api.hush(); } });
    const inp = $('#petNameIn');
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) ok(); });
    inp.addEventListener('focus', () => inp.select());
    inp.addEventListener('input', () => inp.classList.remove('need'));
    api.speak(SAY.name);
  }

  // ── 단짝 바꾸기 ────────────────────────────────────────────
  // 다섯 단짝 가운데 다른 단짝과 지낼 수 있다. 지금 단짝은 save.petBox[종류] 에 그대로(이름·자란 날·배부름까지) 쉬고 있다가,
  // 다시 고르면 그대로 돌아온다. 처음 고르는 단짝은 새 알에서 시작한다. 방 선물(gifts)은 방에 남아 누구와 지내든 같이 쓴다.
  function openSwap() {
    const p = P(), sv = api.save(), box = sv.petBox || {};
    if (job || mode !== 'idle' || (window.PetRoom && window.PetRoom.busy)) { S().sfx('pop'); return; }
    const cards = Object.keys(api.MASCOTS).map((k) => {
      const cur = p && p.kind === k, kept = box[k], q = cur ? p : kept;
      const born = q && q.born;
      const name = q ? (born ? petName(q) : nameOf(k)) : nameOf(k);
      const tag = cur ? '<em class="on">지금 단짝</em>' : kept ? `<em class="price">${born ? `${STAGES[Math.min(q.stage, MAX_STAGE)]} · 다시 만나기` : '알 · 다시 만나기'}</em>` : '<em class="price">🥚 새 알</em>';
      return `<button class="hat-card pet-swap-card${cur ? ' on' : ''}" data-swap="${k}"${cur ? ' disabled' : ''}><span class="gift-pic"><img src="${artOf(k, born ? lookStage(q) : 0)}" alt="" draggable="false"></span><b>${esc(name)}</b>${tag}</button>`;
    }).join('');
    api.openModal(`<h2>🔄 단짝 바꾸기</h2>
      <p class="sub">다른 단짝과 지내 볼까요? 지금 단짝은 쉬고 있다가, 다시 고르면 그대로 돌아와요.</p>
      <div class="hat-grid gift-grid pet-swap">${cards}</div>
      <div class="btns"><button class="big-btn" data-act="close">그대로 지낼래</button></div>`, { close: () => { api.closeModal(); api.hush(); } }, 'wide has-back');
    api.speak(SAY.swap);
    $('#sheet .pet-swap').addEventListener('click', (e) => {
      const b = e.target.closest('[data-swap]');
      if (!b || b.disabled) return;
      swapTo(b.dataset.swap);
    });
  }
  function swapTo(kind) {
    const sv = api.save(), cur = P(), now = Date.now();
    const box = sv.petBox = sv.petBox || {};
    const gifts = cur ? cur.gifts.slice() : (sv.petGifts || []).slice();
    if (cur) { cur.asleep = 0; cur.woke = false; box[cur.kind] = cur; }
    const back = box[kind];
    delete box[kind];
    if (back) {
      // 쉬는 동안은 배고프거나 지치지 않는다: 지금부터 다시 센다
      Object.assign(back, { gifts, last: now, seen: now, asleep: 0, woke: false, ev: null, evAt: now + 90000, missed: 0 });
      sv.pet = back;
    } else {
      sv.petGifts = gifts;
      sv.pet = null;
    }
    api.persist();
    api.closeModal(); api.hush();
    if (!back) { pickEgg(kind); } // 새 알(pickEgg 가 저장·다시 그리기까지 한다)
    if (window.PetRoom) window.PetRoom.cancel();
    leave(); enter();
    S().sfx('good');
    const p = P();
    setTimeout(() => { if (active) caption(p && p.born ? 'swapped' : 'tap'); }, 600);
  }

  // ── 방 안에서 하는 짓 ──────────────────────────────────────
  /** 아무 일도 없어서 마음대로 놀 수 있을 때 */
  const free = (p = P()) => !!p && !!p.born && mode === 'idle' && !job && !p.asleep && !p.sulk && !p.ev && $('#modal').hidden;
  function pose(cls, ms = 900) {
    const me = $('#petMe');
    if (!me) return;
    clearTimeout(poseT);
    me.classList.remove(...POSES); void me.offsetWidth; me.classList.add(cls);
    poseT = setTimeout(() => me.classList.remove(cls), ms);
  }
  /** 단짝이 말한다 — 말풍선을 띄우고 단짝 목소리로 읽는다 */
  function talk(key, ms = 2800) { return talkText(TALK[key], ms); }
  function talkText(text, ms = 2800) {
    const el = $('#petTalk'), p = P();
    if (!el || !p || !text) return;
    el.textContent = text;
    el.classList.toggle('left', pos > 50);
    el.hidden = false;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    talkAt = Date.now();
    api.speak(text, 'ko-KR', p.kind);
    clearTimeout(talkT);
    talkT = setTimeout(() => { el.hidden = true; }, ms);
  }
  /** x(왼쪽 %)까지 뒤뚱뒤뚱 걸어간다. free 면 방 끝(가구 자리)까지도 간다 */
  function walkTo(x, fast, done, free) {
    const me = $('#petMe');
    if (!me) return;
    x = free ? clamp(x, 4, 96) : clamp(x, WALK[0], WALK[1]);
    const d = Math.abs(x - pos);
    if (d < 3) { if (done) done(); return; }
    const ms = Math.max(320, d * (fast ? 20 : 36));
    face = x < pos ? -1 : 1;
    pos = x;
    me.style.setProperty('--face', face);
    me.style.transition = `left ${ms}ms linear, bottom .4s ease-out`;
    me.style.left = `${x}%`;
    me.classList.add('walk');
    me.classList.toggle('fast', !!fast);
    const t = $('#petTalk');
    if (t) t.classList.toggle('left', pos > 50);
    clearTimeout(walkT);
    walkT = setTimeout(() => { me.classList.remove('walk', 'fast'); if (done) done(); }, ms);
  }
  /** 내 캐릭터에게 안기거나 손을 잡고 같이 움직인다(petroom.js): ms 동안 x 로 미끄러진다 */
  function slide(x, ms, quiet) {
    const me = $('#petMe');
    if (!me) return;
    if (!quiet) { face = x < pos ? -1 : 1; me.style.setProperty('--face', face); }
    pos = clamp(x, 2, 98);
    me.style.transition = `left ${ms}ms linear, bottom .4s ease-out`;
    me.style.left = `${pos}%`;
    if (!quiet) me.classList.add('walk');
    const t = $('#petTalk'); if (t) t.classList.toggle('left', pos > 50);
    clearTimeout(walkT);
    walkT = setTimeout(() => me.classList.remove('walk', 'fast'), ms);
  }
  const setFace = (f) => { const me = $('#petMe'); face = f; if (me) me.style.setProperty('--face', f); };
  /** 다른 일(밥·놀이·씻기·잠)을 시작하면 하던 짓을 멈춘다. home 이면 가운데로 돌아온다 */
  function settle(home) {
    const me = $('#petMe'), t = $('#petTalk');
    endItch();
    clearTimeout(walkT); clearTimeout(talkT); clearTimeout(poseT);
    if (t) t.hidden = true;
    if (!me) return;
    me.classList.remove('walk', 'fast', ...POSES);
    if (home && pos !== 50) { pos = 50; me.style.transition = 'left .3s ease-out'; me.style.left = '50%'; }
  }
  function startItch() {
    const me = $('#petMe');
    if (!me || itch) return;
    itch = { n: 3, until: Date.now() + 22000 };
    const m = document.createElement('span');
    m.className = 'pet-itch'; m.id = 'petItch'; m.textContent = '👆';
    m.style.left = `${rnd(32, 68)}%`; m.style.top = `${rnd(38, 70)}%`;
    me.appendChild(m);
    me.classList.add('itchy');
    S().sfx('pop');
    talk('itch', 5000);
  }
  function endItch() {
    const me = $('#petMe'), m = $('#petItch');
    itch = null;
    if (m) m.remove();
    if (me) me.classList.remove('itchy');
  }
  /** 가려운 곳을 긁어 준다 (쓱쓱 문지르거나 톡톡 두드리거나) */
  function scratch() {
    const p = P(), m = $('#petItch'), now = Date.now();
    if (now - lastPat < 200) return;
    lastPat = now;
    S().sfx('blip');
    FX().burstAt(m, { n: 3, bits: ['✨'], spread: 46, size: 20 });
    if (m) { m.classList.remove('hit'); void m.offsetWidth; m.classList.add('hit'); }
    if (--itch.n > 0) return;
    endItch();
    itchAt = now + rnd(40, 70) * 1000;
    idleAt = now + 5000;
    p.st.fun = Math.min(100, p.st.fun + 6);
    refreshStats();
    S().sfx('good');
    joy('', 10);
    talk('thanks', 3400);
  }
  /** 만지면 부끄러워하거나, 간지러워하거나, 달아난다 */
  function react(tap) {
    const me = $('#petMe'), now = Date.now();
    if (!tap) { // 쓰다듬기
      if (++strokes % 3 === 0 && now - talkAt > 3500) { pose('wiggle', 1200); FX().burstAt(me, { n: 6, bits: ['💗', '💕'], spread: 90 }); talk('pet'); }
      return;
    }
    idleAt = now + 6000;
    if (now - talkAt < 2200) return pose('jump', 600); // 말하는 중에는 폴짝 뛰기만
    const r = Math.random();
    let kind = r < 0.4 ? 'run' : r < 0.7 ? 'shy' : 'tickle';
    if (kind === lastTap && kind !== 'run') kind = kind === 'shy' ? 'tickle' : 'shy';
    lastTap = kind;
    if (kind === 'shy') { pose('shy', 1900); FX().burstAt(me, { n: 5, bits: ['💗', '☺️'], spread: 80 }); talk('shy'); }
    else if (kind === 'tickle') { pose('tickle', 1000); FX().burstAt(me, { n: 6, bits: ['✨', '🎵'], spread: 90 }); talk('tickle'); }
    else { pose('jump', 600); talk('run'); walkTo(pos < 50 ? rnd(60, WALK[1]) : rnd(WALK[0], 40), true); }
  }
  /** 가만히 두면 혼자 돌아다니고, 가끔 가렵다고 한다 */
  function idle(now) {
    const p = P(), me = $('#petMe');
    if (!me || !free(p)) { if (itch) endItch(); return; }
    if (itch) { if (now > itch.until) { endItch(); itchAt = now + 30000; } return; }
    if (now < idleAt || me.classList.contains('walk')) return;
    idleAt = now + rnd(5, 9) * 1000;
    if (now >= itchAt && !said) return startItch();
    walkTo(rnd(WALK[0] + 2, WALK[1] - 2));
  }
  /** 바닥을 누르면 그쪽으로 걸어온다 */
  function come(e) {
    const st = $('#petStage'), r = st.getBoundingClientRect();
    if (!free() || itch) return;
    FX().burst(e.clientX, e.clientY, { n: 3, bits: ['✨'], spread: 30, size: 18 });
    idleAt = Date.now() + 6000;
    walkTo(((e.clientX - r.left) / r.width) * 100);
  }

  // ── 돌보기 ────────────────────────────────────────────────
  function joy(text, n = 8) {
    const me = $('#petMe');
    if (!me) return;
    me.classList.remove('jump'); void me.offsetWidth; me.classList.add('jump');
    FX().burstAt(me, { n, bits: ['💗', '✨', '💕'], spread: 110 });
    if (text) FX().floatAt(me, text, 'good');
  }
  function stars(n) {
    const sv = api.save(), pill = $('#pet .star-pill');
    sv.stars += n;
    FX().starsTo($('#petMe'), pill, n, () => S().sfx('coin')).then(() => { $('#petStars').textContent = api.stars(); });
  }
  function back() { mode = 'idle'; job = null; cancelAnimationFrame(raf); said = ''; caption(''); api.persist(); refresh(); }

  // ── 우리 집에서 돌본 것을 적는다(buddy.js 가 부른다). 늘고 주는 양은 예전 그대로 ──
  /** 밥 한 번. id 가 좋아하는 것이면 조금 더 좋아한다 */
  function fed(id) {
    const p = P();
    if (!p || !p.born) return null;
    if (p.st.food >= 95) return { full: true };
    const fav = FAV[p.kind] === id;
    p.st.food = Math.min(100, p.st.food + (fav ? 36 : 28));
    if (fav) p.st.fun = Math.min(100, p.st.fun + 8);
    p.meals = (p.meals || 0) + 1;
    care(2); p.seen = Date.now(); api.persist();
    return { fav };
  }
  function played() {
    const p = P();
    if (!p || !p.born) return null;
    if (p.st.rest < 15) return { tired: true };
    const gain = p.st.fun < 95;
    p.st.fun = Math.min(100, p.st.fun + 38); p.st.rest = Math.max(5, p.st.rest - 7); p.st.food = Math.max(5, p.st.food - 5);
    if (gain) care(3);
    p.seen = Date.now(); api.persist();
    return { gain };
  }
  function washed() {
    const p = P();
    if (!p || !p.born) return null;
    const gain = p.st.clean < 95;
    p.st.clean = 100;
    if (gain) care(3);
    p.seen = Date.now(); api.persist();
    return { gain };
  }
  function swept() {
    const p = P();
    if (!p || !p.born || !p.poop) return null;
    p.poop = 0; p.st.clean = Math.min(100, p.st.clean + 6); care(1); api.persist();
    return {};
  }
  /** 모기를 쫓아 주었다(별은 예전과 같이 MOSQ_STARS) */
  function shooed() {
    const p = P();
    if (!p || !p.ev || p.ev.type !== 'mosq') return 0;
    p.ev = null; p.evAt = Date.now() + rnd(40, 120) * 60000; care(4);
    api.save().stars += MOSQ_STARS; api.persist();
    return MOSQ_STARS;
  }

  /** 이름표 옆: 단계·며칠째·먹은 밥. 한 주가 지났는데 밥이 모자라면 몇 번 더 먹어야 하는지 알려 준다 */
  function refreshGrow() {
    const p = P();
    $('#petGrow').parentNode.hidden = p.stage >= MAX_STAGE;
    $('#petStageName').textContent = p.stage >= MAX_STAGE ? `${stageName(p)} · ${dayOf(p)}일째`
      : stageDays(p) >= GROW_DAY && mealsLeft(p) ? `🍚 ${mealsLeft(p)}번 더 먹으면 ${STAGES[p.stage + 1]}`
        : `${stageName(p)} · ${dayOf(p)}일째 · 🍚 ${Math.min(p.meals || 0, MEALS[p.stage])}/${MEALS[p.stage]}`;
    $('#petGrow').style.width = `${growRate(p) * 100}%`;
  }
  function refreshStats() {
    const p = P();
    STATS.forEach((s) => { const el = $(`.pet-stat[data-stat="${s.id}"]`); el.querySelector('u').style.width = `${p.st[s.id]}%`; el.classList.toggle('low', p.st[s.id] < 35); });
  }

  // 재우기 · 깨우기
  function sleep() {
    const p = P();
    if (!p || !p.born) return null;
    if (active) settle();
    p.asleep = Date.now(); p.woke = false; p.seen = p.asleep;
    api.persist();
    if (active) { S().sfx('magic'); refresh(); }
    return {};
  }
  function wake() {
    const p = P();
    if (!p || !p.born) return;
    if (p.st.rest >= 60) care(2);
    p.asleep = 0;
    if (active) { S().sfx('good'); said = ''; caption(''); if (window.PetRoom) window.PetRoom.woke(); }
    api.persist();
    if (active) refresh();
  }

  // 쓰다듬기 — 삐졌을 때는 달래 주고, 씻길 때는 거품을 낸다
  function bindPat(me) {
    let last = null, dist = 0, moved = false;
    me.addEventListener('pointerdown', (e) => { last = [e.clientX, e.clientY]; dist = 0; moved = false; try { me.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ } });
    me.addEventListener('pointermove', (e) => {
      if (!last) return;
      dist += Math.hypot(e.clientX - last[0], e.clientY - last[1]);
      last = [e.clientX, e.clientY];
      const need = itch ? 34 : 90;
      while (dist >= need) { dist -= need; moved = true; pat(e.clientX, e.clientY); }
    });
    const end = (e) => {
      if (last && !moved && e.type === 'pointerup') pat(e.clientX, e.clientY, true);
      last = null;
    };
    me.addEventListener('pointerup', end);
    me.addEventListener('pointercancel', end);
  }
  function pat(x, y, tap) {
    const p = P(), me = $('#petMe');
    if (!p || !p.born) return;
    if (mode !== 'idle' || job || p.asleep) return;
    if (p.ev && p.ev.type === 'mosq' && !p.sulk) return;
    FX().burst(x, y - 10, { n: 2, bits: ['💗'], spread: 40, size: 22 });
    if (p.sulk) {
      S().sfx('pop');
      if (--p.sulk > 0) return;
      p.sulk = 0;
      care(2);
      S().sfx('win');
      api.persist();
      said = ''; refresh();
      caption('fixed');
      joy('헤헤!', 12);
      return;
    }
    if (itch) return scratch();
    const now = Date.now();
    if (now - lastPat < 600) return;
    lastPat = now;
    S().sfx('pop');
    if (p.st.fun < 100) { p.st.fun = Math.min(100, p.st.fun + 2); refreshStats(); }
    if (p.ev || !me) { if (tap) pose('jump', 600); return; } // 아플 때는 폴짝 뛰기만
    react(tap);
  }

  // ── 가끔 생기는 일 ─────────────────────────────────────────
  const SWATTER = '<svg class="pet-swat-ico" viewBox="0 0 40 60"><rect x="6" y="2" width="28" height="30" rx="7" fill="#ff8a3a" stroke="#b4541a" stroke-width="3"/><path d="M13 9v16M20 9v16M27 9v16M9 13h22M9 20h22" stroke="#b4541a" stroke-width="2"/><rect x="17.5" y="32" width="5" height="26" rx="2.5" fill="#b4541a"/></svg>';
  function flyMosq() {
    cancelAnimationFrame(raf);
    const t0 = performance.now();
    (function frame(t) {
      const live = [...document.querySelectorAll('.pet-mosq:not(.hit)')];
      if (!active || !live.length) return;
      live.forEach((e) => {
        const k = ((t - t0) / 1000) * +e.dataset.sp + +e.dataset.ph;
        e.style.left = `${50 + Math.sin(k * 1.3) * 24 + Math.sin(k * 2.9) * 6}%`;
        e.style.top = `${46 + Math.cos(k * 1.7) * 22 + Math.sin(k * 3.7) * 6}%`;
        e.style.setProperty('--f', Math.cos(k * 1.3) > 0 ? -1 : 1);
      });
      raf = requestAnimationFrame(frame);
    })(t0);
  }
  function swat(m) {
    const p = P();
    if (m.classList.contains('hit') || !p.ev) return;
    m.classList.add('hit');
    m.innerHTML = `${SWATTER}<span>💥</span>`;
    S().sfx('hit');
    setTimeout(() => m.remove(), 450);
    if (--p.ev.n > 0) return;
    setTimeout(() => fixed(4, MOSQ_STARS, '모기 없다!'), 450);
  }
  function fixed(carePts, starN, text) {
    const p = P();
    p.ev = null;
    p.evAt = Date.now() + rnd(40, 120) * 60000;
    care(carePts);
    S().sfx('win');
    joy(text, 12);
    stars(starN);
    api.persist();
    said = ''; refresh();
    caption('fixed');
  }
  /** 약과 밴드는 글자를 써야 생긴다 — 쓰기 화면(game.js)에 다녀오면 enter() 가 treat() 를 부른다. */
  function heal(act, btn) {
    const p = P(), EP = api.EP;
    if (job || !p.ev || p.ev.type !== 'hurt') return;
    settle();
    if ((act === 'band') !== !!p.ev.step) { S().sfx('nope'); FX().shake(btn); FX().floatAt(btn, act === 'band' ? '약 먼저!' : '이제 밴드!', 'warn'); return; }
    const art = EP[act === 'medi' ? 'prop_item_medicine' : 'prop_item_bandage'];
    api.write({ word: act === 'medi' ? '약' : '밴드', item: art ? `<img class="em-img" src="${art.src}" alt="" draggable="false">` : act === 'medi' ? '🧴' : '🩹', line: SAY[act] }, () => { wrote = act; });
  }
  function treat(act) {
    const p = P(), mark = $('#petMark'), btn = $(`[data-pet="${act}"]`);
    if (!p || !p.ev || p.ev.type !== 'hurt' || !mark || !btn) return;
    job = 'heal';
    FX().fly(btn.querySelector('i').innerHTML, btn, mark, { size: 44, arc: 80, dur: 550 }).then(() => {
      job = null;
      FX().burstAt(mark, { n: 8, bits: ['✨', '💚'], spread: 70 });
      if (act === 'medi') { p.ev.step = 1; S().sfx('sparkle'); api.persist(); return refresh(); }
      p.band = Date.now();
      fixed(4, HEAL_STARS, '다 나았어!');
    });
  }
  /** 단짝이 주워 온 별을 받는다 */
  function collect(el) {
    const p = P(), sv = api.save();
    if (!p.found) return;
    p.found--;
    sv.stars += 1;
    api.persist();
    S().sfx('coin');
    FX().burstAt(el, { n: 5, bits: ['✨'], spread: 50 });
    FX().fly('⭐', el, $('#pet .star-pill'), { size: 34, arc: 90, dur: 500 }).then(() => { $('#petStars').textContent = api.stars(); });
    el.remove();
    if (!p.found && said === 'found') { said = ''; caption(''); }
  }
  function sweep(el) {
    const p = P();
    if (el.classList.contains('gone')) return;
    el.classList.add('gone');
    el.textContent = '🧹';
    S().sfx('whoosh');
    FX().burstAt(el, { n: 6, bits: ['✨'], spread: 60 });
    p.poop = Math.max(0, p.poop - 1);
    p.st.clean = Math.min(100, p.st.clean + 6);
    care(1);
    api.persist();
    setTimeout(() => { el.remove(); if (!p.poop && said === 'poop') { said = ''; caption(''); } refresh(); }, 420);
  }

  // ── 선물 가게 ──────────────────────────────────────────────
  function openShop() {
    const p = P(), sv = api.save();
    const cards = GIFTS.map((g) => {
      const own = p.gifts.includes(g.id);
      return `<button class="hat-card gift-card ${own ? 'on' : ''}" data-gift="${g.id}"><span class="gift-pic">${g.icon}</span><b>${g.name}</b>${own ? '<em class="on">선물했어요</em>' : `<em class="price">⭐ ${g.price}</em>`}</button>`;
    }).join('');
    api.openModal(`<h2>🎁 선물 가게</h2>
      <div class="gift-top"><span class="sub">모은 별로 ${esc(petName(p))}에게 선물을 사 줘요</span><div class="star-pill big">⭐ <b>${api.stars()}</b></div></div>
      <div class="hat-grid gift-grid">${cards}</div>
      <div class="btns"><button class="big-btn" data-act="close">다 골랐어!</button></div>`, { close: () => { api.closeModal(); refresh(); } }, 'wide has-back');
    $('#sheet .gift-grid').addEventListener('click', (e) => {
      const b = e.target.closest('[data-gift]');
      if (!b) return;
      const g = GIFTS.find((x) => x.id === b.dataset.gift);
      if (p.gifts.includes(g.id)) { S().sfx('pop'); return; }
      if (api.stars() < g.price) { S().sfx('nope'); FX().shake(b); FX().floatAt(b, `별 ${g.price - api.stars()}개 더!`, 'warn'); return; }
      api.spendStars(g.price, `gift:${g.id}`, (ok) => {
        if (!ok) { S().sfx('nope'); FX().shake(b); FX().floatAt(b, '지금은 살 수 없어요. 조금 뒤에 다시 해 봐요', 'warn'); return; }
        if (p.gifts.includes(g.id)) return;
        p.gifts.push(g.id);
        p.st.fun = Math.min(100, p.st.fun + 40);
        care(6);
        api.persist();
        S().sfx('buy');
        if ($('#sheet .gift-grid')) api.closeModal();
        renderRoom();
        const toy = $(`.pet-toy[data-toy="${g.id}"]`);
        FX().fly('🎁', $('#pet .star-pill'), toy, { size: 46, arc: 120, dur: 700 }).then(() => {
          FX().burstAt(toy, { n: 14, spread: 110 });
          toy.classList.add('new');
          joy('고마워!', 14);
          caption('gift');
        });
      });
    });
  }
  function playToy(el) {
    const p = P();
    if (mode !== 'idle' || job || p.asleep || p.sulk || p.ev) return;
    S().sfx('pop');
    el.classList.remove('new'); void el.offsetWidth; el.classList.add('new');
    const now = Date.now();
    if (now - lastPat < 1500) return;
    lastPat = now;
    if (p.st.fun < 100) { p.st.fun = Math.min(100, p.st.fun + 3); refreshStats(); }
    joy('', 4);
  }

  function onClick(e) {
    if (!active) return;
    const t = e.target;
    const egg = t.closest('[data-egg]'), btn = t.closest('[data-pet]');
    if (egg) return pickEgg(egg.dataset.egg);
    if (t.closest('.pet-me.egg')) return tapEgg();
    if (t.closest('[data-poop]')) return sweep(t.closest('[data-poop]'));
    if (t.closest('[data-find]')) return collect(t.closest('[data-find]'));
    if (t.closest('[data-toy]')) return playToy(t.closest('[data-toy]'));
    if (t.closest('#petChip')) { S().sfx('tap'); return askName(); }
    if (t.closest('#petSwap')) { S().sfx('tap'); return openSwap(); }
    if (t.id === 'petStage') return come(e);
    if (!btn) return;
    const act = btn.dataset.pet;
    S().sfx('tap');
    if (act === 'back') back();
    else if (act === 'tap') { if (window.PetRoom) window.PetRoom.tap(); } // 장면의 큰 단추
    else if (act.startsWith('care:')) { if (window.PetRoom) window.PetRoom.start(act.slice(5)); } // 이 방에서 내 캐릭터가 단짝과 같이 한다
    else if (act.startsWith('home:')) api.care(act.slice(5)); // 우리 집으로 가서 한다(예전 단추)
    else if (act === 'wake') wake();
    else if (act === 'shop') openShop();
    else if (act === 'medi' || act === 'band') heal(act, btn);
  }
  // 움직이는 것(모기)은 손이 닿자마자 잡히게 한다
  function onDown(e) {
    if (!active) return;
    const m = e.target.closest('[data-mosq]');
    if (m) swat(m);
  }

  window.Pet = { lookStage,
    SAY, TALK,
    init(a) {
      api = a;
      $('#pet').addEventListener('click', onClick);
      $('#pet').addEventListener('pointerdown', onDown);
      if (window.PetRoom) window.PetRoom.init(a, {
        P, name: () => petName(P()), walkTo, slide, face: setFace, pos: () => pos, pose, joy, setBar, talkText, sayText, settle, refresh, free: () => free(),
        fed, played, washed, sleep, wake, art: () => { const p = P(); return artOf(p.kind, lookStage(p)); }, come: (x) => { idleAt = Date.now() + 6000; walkTo(x); },
        start: () => { mode = 'care'; settle(); said = ''; caption(''); setBar(''); },
        boost: (k, n) => { const p = P(); if (p && p.st[k] != null) { p.st[k] = Math.min(100, p.st[k] + n); refreshStats(); } }, care,
        end: () => { mode = 'idle'; said = ''; refresh(); },
        FOODS, FAV,
      });
    },
    enter, leave,
    /** 공부나 모험을 마치면 단짝도 조금 자란다 */
    grow(n) { care(n); },
    /** 대기실에 보여 줄 단짝 모습 */
    info() {
      const p = update();
      if (!p) return { src: artOf(api.save().pal || 'byeol'), name: '', stage: STAGES[0], alert: true, none: true, tall: TALL[0], grow: 0 };
      const born = !!p.born;
      return { src: artOf(p.kind, born ? lookStage(p) : 0), kind: p.kind, name: petName(p), stage: born ? stageName(p) : STAGES[0], n: born ? p.stage : 0, born, tall: TALL[born ? p.stage : 0],
        grow: !born ? p.crack / CRACKS : growRate(p),
        alert: !born || !!p.ev || !!p.sulk || p.poop > 0 || p.found > 0 || (!p.asleep && p.st[lowest(p).id] < 35) || (born && (canGrow(p) || leaving(p))) };
    },
    /** 아이가 지어 준 단짝 이름 */
    name() { return petName(P()); },
    // 우리 집·마을에서 돌보는 쪽(buddy.js)이 쓰는 것
    STAGES, FAV, FOODS, MEALS, GROW_DAY,
    state() { return api ? update() : null; },
    fed, played, washed, swept, shooed, sleep, wake, growNow, depart,
    canGrow() { const p = P(); return !!p && !!p.born && canGrow(p); },
    leaving() { const p = P(); return !!p && !!p.born && leaving(p); },
    mealsLeft() { const p = P(); return p && p.born ? mealsLeft(p) : 0; },
    dayOf() { const p = P(); return p && p.born ? dayOf(p) : 0; },
    art: (kind, stage) => artOf(kind, stage),
    get mode() { return mode; },
    get job() { return job; },
  };
})();
