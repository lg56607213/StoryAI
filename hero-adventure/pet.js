/* 단짝 키우기 — 알에서 깨어난 단짝을 먹이고, 놀아 주고, 씻기고, 재우며 키운다.
   아기 → 유아 → 어린이 → 어른으로 자라고, 가끔 일이 생긴다(모기, 다침, 응가, 오래 안 오면 삐짐).
   다치면 글자(약·밴드)를 써서 낫게 해 주고, 단짝이 놀다가 별을 주워 오기도 한다.
   모은 별로 선물도 사 줄 수 있다. 캐릭터마다 따로 저장한다(save.pet).
   그림은 assets/ep1 의 pet_<단짝>_<egg|1|2|3|4>, 방은 pet_room (tools/ep1_art.py).
   안내 말(SAY)은 해설 목소리로 녹음한다 — 글을 고치면 tools/dump_lines.js 가 다시 읽어 간다. */
(function () {
  'use strict';
  const HOUR = 3600000;
  const STAGES = ['알', '아기', '유아', '어린이', '어른'];
  const GROW_AT = [0, 0, 30, 90, 200]; // 이 단계가 되는 돌봄 점수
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
  const GIFTS = [
    { id: 'ball', icon: '⚽', name: '공', price: 30, at: [27, 0] },
    { id: 'balloon', icon: '🎈', name: '풍선', price: 40, at: [23, 46] },
    { id: 'plant', icon: '🪴', name: '화분', price: 50, at: [94, 13] },
    { id: 'bear', icon: '🧸', name: '곰 인형', price: 80, at: [17, 14] },
    { id: 'car', icon: '🚗', name: '장난감 차', price: 100, at: [11, 0] },
    { id: 'drum', icon: '🥁', name: '북', price: 120, at: [5, 15] },
    { id: 'rocket', icon: '🚀', name: '로켓', price: 150, at: [76, 0] },
    { id: 'guitar', icon: '🎸', name: '기타', price: 200, at: [84, 15] },
    { id: 'castle', icon: '🏰', name: '성 장난감', price: 250, at: [72, 14] },
    { id: 'crown', icon: '👑', name: '왕관', price: 300, at: [90, 0] },
  ];
  const SAY = {
    pick: '어떤 알을 키워 볼까요? 마음에 드는 알을 골라 보세요!',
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
    adult: '와, 다 자라서 멋진 어른이 되었어요! 정말 대단해요!',
  };
  const CRACK = '<svg viewBox="0 0 100 125" fill="none" stroke="#5b3a1e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path class="k1" d="M50 20l-7 12 9 8-8 12 7 7"/><path class="k2" d="M44 52l-14 6 5 11-10 8M51 59l12 5-3 12 11 6"/><path class="k3" d="M18 62l10-4M82 58l-12 6M30 30l8 6M72 34l-9 5M40 90l6-10 8 6 7-9"/></svg>';
  const MOODS = ['asleep', 'sulk', 'hurt', 'bugged', 'sad', 'happy'];
  const BRIEF = ['born', 'fixed', 'gift', 'food', 'play', 'wash']; // 잠깐 보였다 사라지는 안내
  const FINDS = 3; // 주워 온 별을 이만큼까지 들고 기다린다 (2~4시간에 하나)
  const HEAL_STARS = 5, MOSQ_STARS = 3;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const $ = (s, r = document) => r.querySelector(s);

  let api = null, active = false, mode = 'idle', timer = 0, raf = 0, ticks = 0, job = null, lastPat = 0, said = '', capT = 0, wrote = '';
  const P = () => api.save().pet;
  const S = () => api.S, FX = () => api.FX;
  const nameOf = (kind) => (api.MASCOTS[kind] || {}).name || '단짝';
  const artOf = (kind, stage) => {
    const EP = api.EP, a = EP[`pet_${kind}_${stage || 'egg'}`] || EP[`npc_${kind}`];
    return a ? a.src : (api.MASCOTS[kind] || {}).img || '';
  };
  const stageBy = (care) => { let s = 1; for (let i = 2; i <= 4; i++) if (care >= GROW_AT[i]) s = i; return s; };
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
    if (p.asleep && p.st.rest >= 100) { p.asleep = 0; p.woke = true; }
    while (p.poop < 3 && now >= p.poopAt) { p.poop++; p.poopAt += rnd(3, 5) * HOUR; }
    if (p.poopAt < now) p.poopAt = now + rnd(3, 5) * HOUR;
    // 놀다가 별을 주워 온다 (예전 저장에는 이 값이 없다)
    if (p.found == null) p.found = 0;
    if (!p.findAt) p.findAt = now + 2 * 60000;
    while (p.found < FINDS && now >= p.findAt) { p.found++; p.findAt += rnd(2, 4) * HOUR; }
    if (p.findAt < now) p.findAt = now + rnd(2, 4) * HOUR;
    if (!p.sulk && now - p.seen > 20 * HOUR) p.sulk = 5;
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
  function setBar(html) { $('#petBar').innerHTML = html; }
  const barBtn = (act, icon, label, cls = '') => `<button class="pet-btn ${cls}" data-pet="${act}"><i>${icon}</i><b>${label}</b></button>`;

  function enter() {
    active = true; mode = 'idle'; job = null; said = '';
    clearInterval(timer);
    timer = setInterval(tick, 1000);
    const bg = api.EP.pet_room;
    $('#petBg').style.backgroundImage = bg ? `url(${bg.src})` : '';
    render();
    if (wrote) { const act = wrote; wrote = ''; treat(act); }
  }
  function leave() {
    active = false;
    clearInterval(timer); cancelAnimationFrame(raf); clearTimeout(capT);
    const p = P();
    if (p && p.born) p.seen = Date.now();
    api.persist();
  }

  function render() {
    const p = update();
    $('#petStars').textContent = api.save().stars;
    $('#pet').classList.toggle('night', !!(p && p.asleep));
    $('#pet').classList.toggle('picking', !p);
    $('#petChip').hidden = !(p && p.born);
    $('#petStats').hidden = !(p && p.born);
    if (!p) return renderEggs();
    if (!p.born) return renderEgg();
    renderRoom();
  }

  // 알 고르기
  function renderEggs() {
    const mine = api.save().pal;
    $('#petStage').innerHTML = `<div class="pet-eggs">${Object.keys(api.MASCOTS).map((k) => `<button class="pet-egg-card ${k === mine ? 'mine' : ''}" data-egg="${k}">
      <img src="${artOf(k)}" alt="" draggable="false"><b>${nameOf(k)}</b><small>${api.MASCOTS[k].kind || ''}</small></button>`).join('')}</div>`;
    setBar('');
    caption('pick');
  }
  function pickEgg(kind) {
    const now = Date.now();
    api.save().pet = { kind, born: 0, crack: 0, stage: 0, care: 0, st: { food: 45, fun: 55, clean: 85, rest: 70 }, last: now, seen: now, poop: 0, poopAt: 0, found: 0, findAt: 0, ev: null, evAt: 0, evN: 0, sulk: 0, asleep: 0, gifts: [] };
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
      caption('born');
    }, 1300);
  }

  // 방
  function renderRoom() {
    const p = P();
    const toys = GIFTS.filter((g) => p.gifts.includes(g.id)).map((g) => `<button class="pet-toy" data-toy="${g.id}" style="left:${g.at[0]}%;bottom:${g.at[1]}%">${g.icon}</button>`).join('');
    $('#petStage').innerHTML = `${toys}<div class="pet-floor" id="petFloor"></div><div class="pet-floor" id="petFinds"></div>
      <div class="pet-me" id="petMe" style="--tall:${TALL[p.stage]}"><span class="pet-shadow"></span><img src="${artOf(p.kind, p.stage)}" alt="" draggable="false"><span class="pet-bubble" id="petBubble" hidden></span><span class="pet-mark" id="petMark"></span></div>`;
    $('#petStats').innerHTML = STATS.map((s) => `<div class="pet-stat" data-stat="${s.id}"><i>${s.icon}</i><span><u></u></span></div>`).join('');
    bindPat($('#petMe'));
    mode = 'idle';
    refresh(true);
  }

  /** 지금 가장 먼저 해 줘야 하는 일에 맞춰 아래 단추와 안내를 바꾼다. */
  function refresh(first) {
    const p = P(), me = $('#petMe');
    if (!p || !p.born || !me) return;
    $('#petStars').textContent = api.save().stars;
    $('#petName').textContent = nameOf(p.kind);
    $('#petStageName').textContent = STAGES[p.stage];
    const next = GROW_AT[p.stage + 1];
    $('#petGrow').style.width = next ? `${clamp(((p.care - GROW_AT[p.stage]) / (next - GROW_AT[p.stage])) * 100, 0, 100)}%` : '100%';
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
    const bubble = $('#petBubble');
    const think = p.asleep ? '💤' : p.sulk ? '💢' : p.ev && p.ev.type === 'hurt' ? '😢' : p.ev ? '😖' : sad ? low.icon : '';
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
    if (p.asleep) { setBar(barBtn('wake', '☀️', '깨우기', 'wide')); caption('sleep'); }
    else if (p.sulk) { setBar('<div class="pet-hint">🤲 살살 쓰다듬어 주세요</div>'); caption('sulk'); }
    else if (mosq) { setBar(`<div class="pet-hint">${SWATTER} 모기를 눌러 잡아요!</div>`); caption('mosq'); }
    else if (p.ev) {
      const art = (id, e) => (api.EP[id] ? `<img src="${api.EP[id].src}" alt="">` : e);
      setBar(barBtn('medi', art('prop_item_medicine', '🧴'), '✏️ 약 바르기', p.ev.step ? 'done' : 'glow') + barBtn('band', art('prop_item_bandage', '🩹'), '✏️ 밴드 붙이기', p.ev.step ? 'glow' : ''));
      if (!wrote) caption(p.ev.step ? 'next' : 'hurt');
    } else {
      setBar(barBtn('food', '🍚', '밥 주기', low.id === 'food' && sad ? 'glow' : '') + barBtn('play', '⚽', '놀아 주기', low.id === 'fun' && sad ? 'glow' : '')
        + barBtn('wash', '🛁', '씻기기', low.id === 'clean' && sad ? 'glow' : '') + barBtn('sleep', '🌙', '재우기', low.id === 'rest' && sad ? 'glow' : '') + barBtn('shop', '🎁', '선물 가게'));
      if (p.poop) caption('poop');
      else if (p.found) caption('found');
      else if (['sulk', 'mosq', 'hurt', 'next', 'poop', 'found', 'sleep', 'pick', 'tap'].includes(said)) caption('');
      grow();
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
  }

  // ── 자라기 ────────────────────────────────────────────────
  function grow() {
    const p = P();
    if (job || mode !== 'idle' || stageBy(p.care) <= p.stage) return;
    job = 'grow';
    const me = $('#petMe');
    me.classList.add('evolve');
    S().sfx('magic');
    setTimeout(() => {
      p.stage++;
      api.persist();
      S().sfx('levelup'); api.confetti(50);
      const key = p.stage === 4 ? 'adult' : 'grow';
      api.openModal(`<h2>🎉 ${nameOf(p.kind)}${josa(nameOf(p.kind), '이', '가')} ${STAGES[p.stage]}${josa(STAGES[p.stage], '이', '가')} 되었어요!</h2>
        <img class="pet-grown" src="${artOf(p.kind, p.stage)}" alt="">
        <p class="sub">${p.stage === 4 ? '다 자랐어요! 앞으로도 같이 놀아 주세요.' : `${STAGES[p.stage + 1]}${josa(STAGES[p.stage + 1], '이', '가')} 될 때까지 또 잘 돌봐 주세요.`}</p>
        <div class="btns"><button class="big-btn go" data-act="ok">좋아!</button></div>`, { ok: () => { api.closeModal(); api.hush(); } });
      api.speak(SAY[key]);
      job = null;
      renderRoom();
    }, 1400);
  }
  const josa = (word, a, b) => { const c = word.charCodeAt(word.length - 1) - 0xac00; return c >= 0 && c % 28 ? a : b; };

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
    FX().starsTo($('#petMe'), pill, n, () => S().sfx('coin')).then(() => { $('#petStars').textContent = sv.stars; });
  }
  function back() { mode = 'idle'; job = null; cancelAnimationFrame(raf); document.querySelectorAll('.pet-ball, .pet-foam, .pet-drop').forEach((e) => e.remove()); said = ''; caption(''); api.persist(); refresh(); }

  // 밥 주기
  function openFood() {
    mode = 'food';
    setBar(barBtn('back', '←', '그만', 'ghost') + FOODS.map((f) => barBtn(`eat:${f.id}`, f.icon, f.name)).join(''));
    caption('food');
  }
  function eat(id, btn) {
    const p = P(), me = $('#petMe'), f = FOODS.find((x) => x.id === id);
    if (job) return;
    if (p.st.food >= 95) { S().sfx('nope'); FX().shake(me); FX().floatAt(me, '배불러요!', 'warn'); return; }
    job = 'eat';
    FX().fly(f.icon, btn, me, { size: 40, arc: 90, dur: 550 }).then(() => {
      const fav = FAV[p.kind] === id;
      p.st.food = Math.min(100, p.st.food + (fav ? 36 : 28));
      if (fav) p.st.fun = Math.min(100, p.st.fun + 8);
      care(2);
      S().sfx('good');
      me.classList.remove('eat'); void me.offsetWidth; me.classList.add('eat');
      setTimeout(() => me.classList.remove('eat'), 850);
      FX().floatAt(me, fav ? '제일 좋아하는 거야!' : '냠냠!', 'good');
      if (fav) FX().burstAt(me, { n: 8, bits: ['💗'], spread: 100 });
      job = null;
      api.persist();
      if (p.st.food >= 95) setTimeout(() => { if (mode === 'food') back(); }, 900);
      else refreshStats();
    });
  }
  function refreshStats() {
    const p = P();
    STATS.forEach((s) => { const el = $(`.pet-stat[data-stat="${s.id}"]`); el.querySelector('u').style.width = `${p.st[s.id]}%`; el.classList.toggle('low', p.st[s.id] < 35); });
  }

  // 놀아 주기: 공을 누르면 단짝에게 날아가고, 단짝이 받아친다
  function openPlay() {
    const p = P();
    if (p.st.rest < 15) { S().sfx('nope'); FX().floatAt($('#petMe'), '너무 졸려요…', 'warn'); return; }
    mode = 'play';
    job = { n: 0, of: 5 };
    setBar(`${barBtn('back', '←', '그만', 'ghost')}<div class="pet-hint">⚽ 공을 눌러요! <span class="pet-dots" id="petDots">${dots(0, 5)}</span></div>`);
    caption('play');
    const ball = document.createElement('button');
    ball.className = 'pet-ball'; ball.dataset.ball = ''; ball.textContent = '⚽';
    $('#petStage').appendChild(ball);
    moveBall(ball);
  }
  function moveBall(ball) {
    const left = Math.random() < 0.5;
    ball.style.left = `${left ? rnd(16, 30) : rnd(70, 84)}%`;
    ball.style.top = `${rnd(22, 60)}%`;
    ball.classList.remove('busy');
  }
  function hitBall(ball) {
    if (ball.classList.contains('busy') || !job) return;
    const p = P(), me = $('#petMe');
    ball.classList.add('busy');
    S().sfx('jump');
    ball.style.left = '50%'; ball.style.top = `${100 - TALL[p.stage] * 100 + 6}%`;
    setTimeout(() => {
      if (mode !== 'play' || !job) return;
      me.classList.remove('jump'); void me.offsetWidth; me.classList.add('jump');
      S().sfx('pop');
      FX().burstAt(ball, { n: 5, bits: ['✨', '⭐'], spread: 60 });
      job.n++;
      $('#petDots').innerHTML = dots(job.n, job.of);
      if (job.n < job.of) return moveBall(ball);
      const gain = p.st.fun < 95;
      p.st.fun = Math.min(100, p.st.fun + 38);
      p.st.rest = Math.max(5, p.st.rest - 7);
      p.st.food = Math.max(5, p.st.food - 5);
      if (gain) care(3);
      S().sfx('win');
      joy('신난다!', 12);
      ball.remove();
      setTimeout(back, 900);
    }, 380);
  }

  // 씻기기: 문지르면 거품이 생기고, 다 문지르면 물로 헹군다
  function openWash() {
    mode = 'wash';
    job = { n: 0, of: 14 };
    setBar(`${barBtn('back', '←', '그만', 'ghost')}<div class="pet-hint">🧽 쓱쓱 문질러요! <span class="pet-gauge"><i id="petGauge"></i></span></div>`);
    caption('wash');
  }
  function rub(x, y) {
    const me = $('#petMe'), r = me.getBoundingClientRect();
    if (!job || job.done) return;
    const f = document.createElement('span');
    f.className = 'pet-foam';
    f.style.left = `${clamp(((x - r.left) / r.width) * 100, 5, 95)}%`;
    f.style.top = `${clamp(((y - r.top) / r.height) * 100, 5, 95)}%`;
    f.style.setProperty('--s', `${rnd(0.7, 1.3)}`);
    me.appendChild(f);
    job.n++;
    if (job.n % 2) S().sfx('blip');
    $('#petGauge').style.width = `${(job.n / job.of) * 100}%`;
    if (job.n < job.of) return;
    job.done = true;
    S().sfx('whoosh');
    for (let i = 0; i < 16; i++) {
      const d = document.createElement('span');
      d.className = 'pet-drop'; d.textContent = '💧';
      d.style.left = `${rnd(5, 95)}%`; d.style.animationDelay = `${rnd(0, 0.5)}s`;
      me.appendChild(d);
    }
    setTimeout(() => {
      if (mode !== 'wash') return;
      const p = P(), gain = p.st.clean < 95;
      p.st.clean = 100;
      if (gain) care(3);
      S().sfx('sparkle');
      joy('반짝반짝!', 10);
      FX().burstAt(me, { n: 12, bits: ['✨', '🫧'], spread: 130 });
      back();
    }, 1300);
  }

  // 재우기
  function sleep() {
    const p = P();
    if (p.st.rest >= 95) { S().sfx('nope'); FX().floatAt($('#petMe'), '아직 안 졸려요!', 'warn'); return; }
    p.asleep = Date.now(); p.woke = false;
    S().sfx('magic');
    api.persist();
    refresh();
  }
  function wake() {
    const p = P();
    if (p.st.rest >= 60) care(2);
    p.asleep = 0;
    S().sfx('good');
    said = ''; caption('');
    api.persist();
    refresh();
  }

  // 쓰다듬기 — 삐졌을 때는 달래 주고, 씻길 때는 거품을 낸다
  function bindPat(me) {
    let last = null, dist = 0, moved = false;
    me.addEventListener('pointerdown', (e) => { last = [e.clientX, e.clientY]; dist = 0; moved = false; try { me.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ } });
    me.addEventListener('pointermove', (e) => {
      if (!last) return;
      dist += Math.hypot(e.clientX - last[0], e.clientY - last[1]);
      last = [e.clientX, e.clientY];
      const need = mode === 'wash' ? 34 : 90;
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
    if (mode === 'wash') return rub(x, y);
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
    const now = Date.now();
    if (now - lastPat < 600) return;
    lastPat = now;
    S().sfx('pop');
    if (tap) { me.classList.remove('jump'); void me.offsetWidth; me.classList.add('jump'); }
    if (p.st.fun < 100) { p.st.fun = Math.min(100, p.st.fun + 2); refreshStats(); }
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
    FX().fly('⭐', el, $('#pet .star-pill'), { size: 34, arc: 90, dur: 500 }).then(() => { $('#petStars').textContent = sv.stars; });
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
      <div class="gift-top"><span class="sub">모은 별로 ${nameOf(p.kind)}에게 선물을 사 줘요</span><div class="star-pill big">⭐ <b>${sv.stars}</b></div></div>
      <div class="hat-grid gift-grid">${cards}</div>
      <div class="btns"><button class="big-btn" data-act="close">다 골랐어!</button></div>`, { close: () => { api.closeModal(); refresh(); } }, 'wide');
    $('#sheet .gift-grid').addEventListener('click', (e) => {
      const b = e.target.closest('[data-gift]');
      if (!b) return;
      const g = GIFTS.find((x) => x.id === b.dataset.gift);
      if (p.gifts.includes(g.id)) { S().sfx('pop'); return; }
      if (sv.stars < g.price) { S().sfx('nope'); FX().shake(b); FX().floatAt(b, `별 ${g.price - sv.stars}개 더!`, 'warn'); return; }
      sv.stars -= g.price;
      p.gifts.push(g.id);
      p.st.fun = Math.min(100, p.st.fun + 40);
      care(6);
      api.persist();
      S().sfx('buy');
      api.closeModal();
      renderRoom();
      const toy = $(`.pet-toy[data-toy="${g.id}"]`);
      FX().fly('🎁', $('#pet .star-pill'), toy, { size: 46, arc: 120, dur: 700 }).then(() => {
        FX().burstAt(toy, { n: 14, spread: 110 });
        toy.classList.add('new');
        joy('고마워!', 14);
        caption('gift');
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
    if (!btn) return;
    const act = btn.dataset.pet;
    if (act !== 'back' && !act.startsWith('eat:')) S().sfx('tap');
    if (act === 'back') { S().sfx('tap'); back(); }
    else if (act === 'food') openFood();
    else if (act.startsWith('eat:')) eat(act.slice(4), btn);
    else if (act === 'play') openPlay();
    else if (act === 'wash') openWash();
    else if (act === 'sleep') sleep();
    else if (act === 'wake') wake();
    else if (act === 'shop') openShop();
    else if (act === 'medi' || act === 'band') heal(act, btn);
  }
  // 움직이는 것(모기·공)은 손이 닿자마자 잡히게 한다
  function onDown(e) {
    if (!active) return;
    const m = e.target.closest('[data-mosq]'), b = e.target.closest('[data-ball]');
    if (m) swat(m);
    if (b) hitBall(b);
  }

  window.Pet = {
    SAY,
    init(a) {
      api = a;
      $('#pet').addEventListener('click', onClick);
      $('#pet').addEventListener('pointerdown', onDown);
    },
    enter, leave,
    /** 공부나 모험을 마치면 단짝도 조금 자란다 */
    grow(n) { care(n); },
    /** 대기실에 보여 줄 단짝 모습 */
    info() {
      const p = update();
      if (!p) return { src: artOf(api.save().pal || 'byeol'), name: '', stage: STAGES[0], alert: true, none: true, tall: TALL[0], grow: 0 };
      const born = !!p.born, next = GROW_AT[p.stage + 1];
      return { src: artOf(p.kind, born ? p.stage : 0), kind: p.kind, name: nameOf(p.kind), stage: STAGES[born ? p.stage : 0], born, tall: TALL[born ? p.stage : 0],
        grow: !born ? p.crack / CRACKS : next ? clamp((p.care - GROW_AT[p.stage]) / (next - GROW_AT[p.stage]), 0, 1) : 1,
        alert: !born || !!p.ev || !!p.sulk || p.poop > 0 || p.found > 0 || (!p.asleep && p.st[lowest(p).id] < 35) || stageBy(p.care) > p.stage };
    },
    get mode() { return mode; },
    get job() { return job; },
  };
})();
