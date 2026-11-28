/* 히어로 한글 탐험대 — 체험판
   마을 ↔ 숲을 오가며 친구를 돕는다. 필요한 물건은 대장간에서 낱말을 써서 만든다. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const H = window.Hero;
  const KEY = 'hero-adventure-v1';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const MASCOTS = {
    byeol: { name: '별이', img: 'mascots/byeol.jpg', face: [258, 198, 108] },
    buri: { name: '부리', img: 'mascots/buri.jpg', face: [283, 200, 118] },
  };

  // 무료 체험 모험. 새 모험은 여기에 한 줄씩 더하면 된다.
  const QUESTS = [
    {
      id: 'rabbit', npc: '토끼', icon: '🐰', x: 39, y: 36, trouble: '🌿🌿', fixed: '', word: '가위', item: '✂️',
      ask: '히어로야! 덩굴 때문에 움직일 수가 없어. <b>가위</b>를 가져와 줄래?',
      wait: '가위가 있으면 덩굴을 자를 수 있을 텐데…',
      thanks: '고마워! 넌 진짜 히어로야!', title: '토끼를 구했어요!', stars: 30, gift: ['🥕', '당근'],
    },
    {
      id: 'squirrel', npc: '다람쥐', icon: '🐿️', x: 63, y: 30, trouble: '🌰🌰🌰', fixed: '🧺', word: '바구니', item: '🧺',
      ask: '도토리가 너무 많아서 다 들 수가 없어. <b>바구니</b>를 가져와 줄래?',
      wait: '바구니가 있으면 한 번에 옮길 수 있을 텐데…',
      thanks: '도토리를 다 담았어! 고마워!', title: '다람쥐를 도와줬어요!', stars: 40, gift: ['🌰', '도토리'],
    },
    {
      id: 'duck', npc: '아기 오리', icon: '🦆', x: 86, y: 36, trouble: '🌊', fixed: '🌉', word: '다리', item: '🌉',
      ask: '엄마가 강 건너에 있어. 물이 너무 세서 못 건너겠어. <b>다리</b>를 놓아 줄래?',
      wait: '다리가 있으면 엄마한테 갈 수 있을 텐데…',
      thanks: '엄마를 만났어! 정말 고마워!', title: '아기 오리가 엄마를 만났어요!', stars: 50, gift: ['🐚', '조개껍데기'],
    },
  ];

  const DECOR = {
    town: [['☀️', 78, 5, 0.8], ['☁️', 14, 8, 0.7], ['☁️', 52, 3, 0.5], ['🌷', 27, 62, 0.4], ['🌼', 77, 60, 0.4], ['🌻', 53, 64, 0.4]],
    forest: [['🌲', 2, 8, 1.2], ['🌳', 24, 4, 1.1], ['🌲', 50, 9, 1], ['🌳', 74, 3, 1.2], ['🌲', 92, 12, 1], ['🍄', 26, 66, 0.4], ['🦋', 55, 30, 0.35], ['🌼', 75, 68, 0.35]],
  };

  // ── 저장 ──────────────────────────────────────────────────
  const fresh = () => ({ hero: null, q: 0, step: 0, stars: 0, gifts: [], words: {}, muted: false, scene: 'town' });
  let save = fresh();
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 저장소를 못 써도 놀 수 있다 */ }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 무시 */ } };

  const allDone = () => save.q >= QUESTS.length;
  const quest = () => QUESTS[save.q];
  const heroName = () => (save.hero && save.hero.name) || '히어로';
  // 받침에 따라 조사 고르기: josa('가위', '을', '를') → '를'
  const josa = (word, a, b) => (((word.charCodeAt(word.length - 1) - 0xac00) % 28) ? a : b);

  // ── 소리 ──────────────────────────────────────────────────
  let actx = null;
  function tone(freq, dur, when = 0) {
    if (save.muted) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + when;
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* 소리가 없어도 진행 */ }
  }
  const sfxStep = () => tone(660, 0.12);
  const sfxGood = () => { tone(660, 0.14); tone(880, 0.2, 0.12); };
  const sfxWin = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, i * 0.12));

  function speak(html) {
    if (save.muted || !('speechSynthesis' in window)) return;
    const text = html.replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}\s.,!?]/gu, ' ');
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ko-KR'; u.rate = 0.9; u.pitch = 1.2;
      speechSynthesis.speak(u);
    } catch (e) { /* 무시 */ }
  }
  const hush = () => { try { speechSynthesis.cancel(); } catch (e) { /* 무시 */ } };

  // ── 화면 전환 ─────────────────────────────────────────────
  let screen = '';
  function go(name) {
    if (screen === 'write' && name !== 'write') tracer.stop();
    screen = name;
    document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.id === name));
    if (name === 'setup') renderSetup();
    if (name === 'world') { renderScene(); guide(); }
    if (name === 'forge') renderForge();
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (b) { hush(); go(b.dataset.go); }
  });

  function setAvatar(el, who) {
    const m = MASCOTS[who];
    el.textContent = ''; el.style.backgroundImage = '';
    if (!m) { el.textContent = who; return; }
    const S = el.clientWidth || 56, k = S / (2.3 * m.face[2]);
    el.style.backgroundImage = `url(${m.img})`;
    el.style.backgroundSize = `${512 * k}px`;
    el.style.backgroundPosition = `${S / 2 - m.face[0] * k}px ${S / 2 - m.face[1] * k}px`;
  }

  // 길게 눌러야 동작하는 버튼 (아이가 실수로 보호자 화면에 들어가지 않게)
  function bindHold(el, fn) {
    let timer = 0;
    const cancel = () => { clearTimeout(timer); timer = 0; el.classList.remove('holding'); };
    el.addEventListener('pointerdown', () => {
      cancel();
      el.classList.add('holding');
      timer = setTimeout(() => { cancel(); fn(); }, 1500);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => el.addEventListener(t, cancel));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ── 알림 창 ───────────────────────────────────────────────
  const modal = $('#modal'), sheet = $('#sheet');
  function openModal(html, handlers = {}) {
    sheet.innerHTML = html;
    modal.hidden = false;
    sheet.querySelectorAll('[data-act]').forEach((b) => {
      const fn = handlers[b.dataset.act];
      if (!fn) return;
      if (b.classList.contains('hold')) bindHold(b, fn); else b.addEventListener('click', fn);
    });
  }
  const closeModal = () => { modal.hidden = true; sheet.innerHTML = ''; };

  function confetti() {
    const box = $('#confetti');
    const bits = ['⭐', '🎉', '✨', '💛', '🌟', '🎈'];
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('span');
      s.textContent = bits[i % bits.length];
      s.style.left = `${Math.random() * 100}%`;
      s.style.setProperty('--d', `${1.6 + Math.random() * 1.6}s`);
      s.style.setProperty('--x', `${(Math.random() - 0.5) * 160}px`);
      s.style.setProperty('--r', `${(Math.random() - 0.5) * 720}deg`);
      box.appendChild(s);
      setTimeout(() => s.remove(), 3400);
    }
  }

  // ── 주인공 만들기 ─────────────────────────────────────────
  let draft = null;
  const crop = { img: $('#cropImg'), s: 1, ox: 0, oy: 0, ready: false };

  function renderSetup() {
    draft = Object.assign({ mode: 'make', name: '', skin: 0, hair: 0, hairColor: 0, outfit: 0, photo: null }, save.hero || {});
    $('#heroName').value = draft.name || '';
    $('#cropWrap').hidden = true;
    const base = { mode: 'make', skin: 0, hair: 0, hairColor: 0 };
    const build = (key, list, inner) => {
      $(`.opts[data-key="${key}"]`).innerHTML = list.map((v, i) =>
        `<button class="opt" data-v="${i}" ${inner ? '' : `style="--sw:${v}"`} aria-label="${key} ${i + 1}">${inner ? inner(i) : ''}</button>`).join('');
    };
    build('skin', H.SKINS);
    build('hair', H.HAIRS, (i) => H.headSvg(Object.assign({}, base, { hair: i, skin: draft.skin, hairColor: draft.hairColor })));
    build('hairColor', H.HAIR_COLORS);
    build('outfit', H.OUTFITS);
    refreshSetup();
  }
  function refreshSetup() {
    $('#previewHero').innerHTML = H.svg(draft);
    document.querySelectorAll('.mode-tab').forEach((b) => b.classList.toggle('on', b.dataset.mode === draft.mode));
    $('#panelMake').hidden = draft.mode !== 'make';
    $('#panelPhoto').hidden = draft.mode !== 'photo';
    document.querySelectorAll('.opts').forEach((row) => {
      row.querySelectorAll('.opt').forEach((b) => b.classList.toggle('on', +b.dataset.v === draft[row.dataset.key]));
    });
    $('#fileLabel').textContent = draft.photo ? '🖼️ 다른 사진 고르기' : '🖼️ 사진 고르기';
    $('#btnStart').disabled = draft.mode === 'photo' && !draft.photo;
  }
  $('#setup').addEventListener('click', (e) => {
    const tab = e.target.closest('.mode-tab');
    if (tab) { draft.mode = tab.dataset.mode; refreshSetup(); return; }
    const opt = e.target.closest('.opt');
    if (opt) {
      const key = opt.parentElement.dataset.key;
      draft[key] = +opt.dataset.v;
      sfxStep();
      if (key === 'skin' || key === 'hairColor') { // 머리 모양 버튼의 색도 같이 바꾼다
        const keep = draft; renderSetupHair(keep);
      }
      refreshSetup();
    }
  });
  function renderSetupHair(d) {
    $('.opts[data-key="hair"]').querySelectorAll('.opt').forEach((b, i) => {
      b.innerHTML = H.headSvg({ mode: 'make', hair: i, skin: d.skin, hairColor: d.hairColor });
    });
  }

  // 사진 얼굴 맞추기: 동그라미 안에서 옮기고 키운다
  function cropApply() {
    const B = $('#crop').clientWidth;
    const iw = crop.img.naturalWidth, ih = crop.img.naturalHeight;
    const k = (B / Math.min(iw, ih)) * crop.s;
    const w = iw * k, h = ih * k;
    crop.ox = clamp(crop.ox, -(w - B) / 2, (w - B) / 2);
    crop.oy = clamp(crop.oy, -(h - B) / 2, (h - B) / 2);
    Object.assign(crop, { B, w, h, l: (B - w) / 2 + crop.ox, t: (B - h) / 2 + crop.oy });
    crop.img.style.width = `${w}px`; crop.img.style.height = `${h}px`;
    crop.img.style.transform = `translate(${crop.l}px, ${crop.t}px)`;
  }
  $('#photoFile').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    crop.img.onload = () => {
      crop.s = 1; crop.ox = 0; crop.oy = 0; crop.ready = true;
      $('#cropZoom').value = 1;
      $('#cropWrap').hidden = false;
      cropApply();
    };
    crop.img.src = url;
  });
  $('#cropZoom').addEventListener('input', (e) => { crop.s = +e.target.value; if (crop.ready) cropApply(); });
  (function () {
    const box = $('#crop');
    let pid = null, lx = 0, ly = 0;
    box.addEventListener('pointerdown', (e) => { pid = e.pointerId; lx = e.clientX; ly = e.clientY; try { box.setPointerCapture(pid); } catch (err) { /* 무시 */ } });
    box.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pid || !crop.ready) return;
      crop.ox += e.clientX - lx; crop.oy += e.clientY - ly; lx = e.clientX; ly = e.clientY;
      cropApply();
    });
    ['pointerup', 'pointercancel'].forEach((t) => box.addEventListener(t, () => { pid = null; }));
  })();
  $('#cropOk').addEventListener('click', () => {
    if (!crop.ready) return;
    const N = 240, f = N / crop.B;
    const cv = document.createElement('canvas');
    cv.width = N; cv.height = N;
    cv.getContext('2d').drawImage(crop.img, crop.l * f, crop.t * f, crop.w * f, crop.h * f);
    draft.photo = cv.toDataURL('image/jpeg', 0.85);
    $('#cropWrap').hidden = true;
    sfxGood();
    refreshSetup();
  });
  $('#btnStart').addEventListener('click', () => {
    draft.name = $('#heroName').value.trim();
    save.hero = draft;
    persist();
    sfxGood();
    go('world');
  });

  // ── 마을·숲 ───────────────────────────────────────────────
  const scene = $('#scene');
  let heroX = 28, busy = false;

  function spots(name) {
    if (name === 'town') {
      return [
        { id: 'home', x: 13, y: 46, icon: '🏠', label: '나의 집' },
        { id: 'forge', x: 39, y: 48, icon: '🛖', extra: '<i class="badge">⚒️</i>', label: '대장간' },
        { id: 'toForest', x: 65, y: 46, icon: '🌳', label: '숲', exit: true },
        { id: 'sea', x: 89, y: 48, icon: '🌊', extra: '<i class="badge">🔒</i>', label: '바닷속', cls: 'locked' },
      ];
    }
    const list = [{ id: 'toTown', x: 12, y: 40, icon: '🏘️', label: '마을', exit: true }];
    QUESTS.forEach((q, i) => {
      if (i > save.q) return;
      const helped = i < save.q;
      list.push({
        id: q.id, x: q.x, y: q.y, icon: q.icon, label: q.npc, cls: helped ? 'happy' : '',
        extra: helped ? (q.fixed ? `<i class="fixed">${q.fixed}</i>` : '') : `<i class="trouble">${q.trouble}</i>`,
      });
    });
    return list;
  }
  function targetId() {
    if (allDone()) return null;
    if (save.scene === 'town') return save.step === 1 ? 'forge' : 'toForest';
    return save.step === 1 ? 'toTown' : quest().id;
  }

  function renderScene() {
    const name = save.scene;
    scene.className = `scene ${name}`;
    const target = targetId();
    let html = DECOR[name].map(([e, l, t, s]) => `<span class="decor" style="left:${l}%;top:${t}%;font-size:calc(var(--ico) * ${s})">${e}</span>`).join('');
    spots(name).forEach((s) => {
      html += `<button class="spot ${s.cls || ''} ${s.id === target ? 'target' : ''}" data-spot="${s.id}" style="left:${s.x}%;bottom:${s.y}%">
        <span class="ico">${s.icon}${s.extra || ''}</span><span class="lab">${s.label}</span></button>`;
    });
    html += `<div class="hero-el" id="heroEl" style="left:${heroX}%"><span class="hero-name">${heroName()}</span><div class="flipper">${H.svg(save.hero)}</div></div>`;
    scene.innerHTML = html;
    $('#stars').textContent = save.stars;
    const q = quest();
    $('#quest').textContent = allDone() ? '🎉 모험 끝!'
      : save.step === 1 ? `${q.item} ${q.word} 만들기`
      : save.step === 2 ? `${q.icon} ${q.npc} 도와주기`
      : (save.scene === 'town' ? '🌳 숲에 가 보기' : `${q.icon} ${q.npc} 만나기`);
  }

  function say(who, html, btns = []) {
    setAvatar($('#talkWho'), who);
    $('#talkText').innerHTML = html;
    const box = $('#talkBtns');
    box.innerHTML = '';
    btns.forEach((b) => {
      const el = document.createElement('button');
      el.className = `big-btn small ${b.cls || ''}`;
      el.textContent = b.label;
      if (b.hold) { el.classList.add('hold'); bindHold(el, b.fn); } else el.addEventListener('click', b.fn);
      box.appendChild(el);
    });
    speak(html);
  }

  function guide() {
    const q = quest();
    if (save.scene === 'town') {
      if (allDone()) say('byeol', '체험 모험을 모두 끝냈어! 정말 멋졌어. 더 많은 모험은 부모님과 함께 열 수 있어.');
      else if (save.step === 1) say('byeol', `대장간에서 <b>${q.word}</b>${josa(q.word, '을', '를')} 만들 수 있어. 대장간을 눌러 봐!`);
      else if (save.step === 2) say('byeol', `<b>${q.word}</b>${josa(q.word, '이', '가')} 생겼어! 숲으로 가서 ${q.npc}${josa(q.npc, '을', '를')} 도와주자.`);
      else if (save.q === 0) say('byeol', `${heroName()}, 안녕! 숲에서 누가 부르는 것 같아. 숲을 눌러 봐!`);
      else say('byeol', '숲에서 또 누가 도와 달래. 숲으로 가 보자!');
    } else if (allDone()) say('byeol', '숲속 친구들이 모두 행복해졌어!');
    else if (save.step === 1) say('byeol', `<b>${q.word}</b>${josa(q.word, '이', '가')} 있어야 해. 마을로 돌아가자!`);
    else if (save.step === 2) say('byeol', `${q.npc}에게 가서 <b>${q.word}</b>${josa(q.word, '을', '를')} 써 보자!`);
    else say('byeol', `저기 ${q.npc}${josa(q.npc, '이', '가')} 있어! ${q.npc}${josa(q.npc, '을', '를')} 눌러 봐.`);
  }

  function walkTo(x, cb) {
    const el = $('#heroEl');
    const dist = Math.abs(x - heroX), dur = Math.max(200, dist * 22);
    el.classList.toggle('flip', x < heroX);
    el.style.transitionDuration = `${dur}ms`;
    el.classList.add('walk');
    el.style.left = `${x}%`;
    heroX = x;
    busy = true;
    setTimeout(() => { el.classList.remove('walk'); busy = false; cb(); }, dur + 30);
  }
  function switchScene(name, fromX) {
    busy = true;
    scene.classList.add('fade');
    setTimeout(() => {
      save.scene = name; heroX = fromX; persist();
      renderScene(); guide();
      scene.classList.remove('fade');
      busy = false;
    }, 260);
  }

  scene.addEventListener('click', (e) => {
    const b = e.target.closest('[data-spot]');
    if (!b || busy) return;
    const s = spots(save.scene).find((v) => v.id === b.dataset.spot);
    if (!s) return;
    sfxStep();
    const dest = s.exit ? s.x : clamp(s.x + (heroX <= s.x ? -12 : 12), 6, 94);
    walkTo(dest, () => act(s.id));
  });

  function act(id) {
    const q = quest();
    if (id === 'home') return openBag();
    if (id === 'toForest') return switchScene('forest', 10);
    if (id === 'toTown') return switchScene('town', 58);
    if (id === 'sea') {
      return say('byeol', '바닷속 모험은 부모님과 함께 열 수 있어. 부모님을 불러 줘!',
        [{ label: '부모님 확인 (꾹 누르기)', cls: 'ghost', hold: true, fn: openParent }]);
    }
    if (id === 'forge') {
      if (save.q === 0 && save.step === 0) return say('buri', '지금은 만들 게 없어. 숲에 먼저 가 봐!');
      return go('forge');
    }
    const i = QUESTS.findIndex((v) => v.id === id);
    if (i < 0) return;
    const who = QUESTS[i];
    if (i < save.q) return say(who.icon, '또 놀러 와 줘서 고마워!');
    if (save.step === 0) return say(who.icon, who.ask, [{ label: '응, 도와줄게!', fn: accept }]);
    if (save.step === 1) return say(who.icon, who.wait);
    solve(q);
  }
  function accept() {
    save.step = 1; persist();
    sfxGood();
    renderScene(); guide();
  }
  function solve(q) {
    busy = true;
    const ico = scene.querySelector(`[data-spot="${q.id}"] .ico`);
    if (ico) ico.insertAdjacentHTML('beforeend', `<i class="tool">${q.item}</i>`);
    sfxStep();
    setTimeout(() => {
      save.q++; save.step = 0; save.stars += q.stars; save.gifts.push(q.id); persist();
      renderScene();
      confetti(); sfxWin();
      say(q.icon, q.thanks);
      setTimeout(() => { busy = false; reward(q); }, 1700);
    }, 1200);
  }
  function reward(q) {
    const last = allDone();
    openModal(`
      <div class="big-em">${q.icon}</div>
      <h2>${q.title}</h2>
      <div class="rewards"><span>⭐ +${q.stars}</span><span>${q.gift[0]} ${q.gift[1]}</span><span>✏️ ${q.word}</span></div>
      ${last ? '<p class="sub">체험 모험을 모두 끝냈어요!<br>오늘 한 일을 부모님께 보여 줄까요?</p>' : ''}
      <div class="btns">
        <button class="big-btn go" data-act="next">${last ? '계속 놀기' : '다음 모험 ▶'}</button>
        ${last ? '<button class="big-btn ghost hold small" data-act="parent">부모님께 보여 주기 (꾹 누르기)</button>' : ''}
      </div>`, { next: () => { closeModal(); guide(); }, parent: openParent });
  }

  // ── 가방·보호자 ───────────────────────────────────────────
  function openBag() {
    const cells = [];
    if (!allDone() && save.step === 2) cells.push([quest().item, quest().word]);
    QUESTS.forEach((q) => { if (save.gifts.includes(q.id)) { cells.push(q.gift); cells.push([q.icon, q.npc]); } });
    while (cells.length < 6 || cells.length % 3) cells.push(null);
    openModal(`
      <h2>🎒 내 가방</h2>
      <div class="rewards"><span>⭐ ${save.stars}</span></div>
      <div class="bag-grid">${cells.map((c) => (c ? `<div><span>${c[0]}</span>${c[1]}</div>` : '<div class="none">?</div>')).join('')}</div>
      <div class="btns"><button class="big-btn" data-act="close">닫기</button></div>`, { close: closeModal });
  }
  $('#btnBag').addEventListener('click', openBag);

  function openParent() {
    hush();
    const done = QUESTS.filter((q) => save.gifts.includes(q.id)).map((q) => q.title.replace(/!$/, ''));
    const words = Object.keys(save.words).map((w) => `${w} ${save.words[w]}번`);
    let sure = false;
    openModal(`
      <h2>보호자 화면</h2>
      <dl class="list">
        <dt>주인공</dt><dd>${heroName()}</dd>
        <dt>끝낸 모험 (${done.length}/${QUESTS.length})</dt><dd>${done.join(', ') || '아직 없어요'}</dd>
        <dt>직접 쓴 낱말</dt><dd>${words.join(', ') || '아직 없어요'}</dd>
      </dl>
      <div class="soon"><b>📖 이 모험을 동화책으로 만들기</b>준비 중이에요. 아이가 직접 한 모험이 그대로 책이 됩니다.</div>
      <div class="soon"><b>🗝️ 구독하면 모든 모험이 열려요</b>준비 중이에요. 지금은 체험 모험 ${QUESTS.length}개를 무료로 할 수 있어요.</div>
      <div class="btns">
        <button class="big-btn ghost small" data-act="sound">${save.muted ? '🔇 소리 켜기' : '🔊 소리 끄기'}</button>
        <button class="big-btn ghost small" data-act="hero">주인공 다시 만들기</button>
        <button class="big-btn ghost small" data-act="reset">모험 처음부터 다시</button>
        <button class="big-btn" data-act="close">닫기</button>
      </div>`, {
      sound: (e) => { save.muted = !save.muted; persist(); e.currentTarget.textContent = save.muted ? '🔇 소리 켜기' : '🔊 소리 끄기'; },
      hero: () => { closeModal(); go('setup'); },
      reset: (e) => {
        if (!sure) { sure = true; e.currentTarget.textContent = '정말 지울까요? 한 번 더 누르기'; return; }
        const keep = { hero: save.hero, muted: save.muted };
        save = Object.assign(fresh(), keep); persist(); heroX = 28;
        closeModal(); go('world');
      },
      close: closeModal,
    });
  }
  bindHold($('#btnParent'), openParent);

  // ── 대장간 ────────────────────────────────────────────────
  function renderForge() {
    const q = quest();
    setAvatar($('#forgeWho'), 'buri');
    const line = !allDone() && save.step === 1
      ? `어서 와! <b>${q.word}</b>${josa(q.word, '을', '를')} 만들려면 글자를 써야 해.`
      : '어서 와! 만든 물건은 한 번 더 써 볼 수 있어.';
    $('#forgeText').innerHTML = line;
    speak(line);
    $('#recipes').innerHTML = QUESTS.map((r, i) => {
      const made = i < save.q || (i === save.q && save.step === 2);
      const ready = i === save.q && save.step === 1;
      if (!made && !ready) return '<div class="recipe locked"><span class="em">❔</span><span class="wd">？</span><span class="st">다음 모험에서</span></div>';
      return `<button class="recipe ${ready ? 'ready' : ''}" data-recipe="${i}"><span class="em">${r.item}</span><span class="wd">${r.word}</span><span class="st">${ready ? '만들기' : '한 번 더 쓰기'}</span></button>`;
    }).join('');
  }
  $('#recipes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-recipe]');
    if (b) startWrite(+b.dataset.recipe);
  });

  // ── 낱말 쓰기 ─────────────────────────────────────────────
  const board = $('#board');
  const tracer = window.createTracer(board, $('#measurePath'));
  let wr = null;

  function startWrite(i) {
    const q = QUESTS[i];
    wr = { q, letters: [...q.word], li: 0, making: i === save.q && save.step === 1 };
    go('write');
    setAvatar($('#writeWho'), 'buri');
    nextLetter();
  }
  function nextLetter() {
    const ch = wr.letters[wr.li];
    $('#slots').innerHTML = wr.letters.map((c, k) => `<i class="${k < wr.li ? 'ok' : k === wr.li ? 'on' : ''}">${c}</i>`).join('');
    board.classList.remove('win');
    tracer.start(window.HANGUL.compose(ch), {
      color: '#e77fae', width: 10, pen: H.pen(save.hero, 8),
      onStroke: sfxStep, onDone: letterDone,
    });
    $('#writeText').innerHTML = `<b>${ch}</b> — 얼굴을 따라 선을 그어 봐!`;
    speak(ch);
  }
  function letterDone() {
    const ch = wr.letters[wr.li];
    sfxGood();
    speak(ch);
    board.classList.add('win');
    wr.li++;
    $('#slots').innerHTML = wr.letters.map((c, k) => `<i class="${k < wr.li ? 'ok' : ''}">${c}</i>`).join('');
    setTimeout(() => { if (wr.li < wr.letters.length) nextLetter(); else wordDone(); }, 950);
  }
  function wordDone() {
    const { q, making } = wr;
    save.words[q.word] = (save.words[q.word] || 0) + 1;
    if (making) save.step = 2;
    persist();
    confetti(); sfxWin();
    speak(making ? `${q.word} 완성!` : `${q.word}! 참 잘 썼어요!`);
    openModal(`
      <div class="big-em">${q.item}</div>
      <h2>${making ? `${q.word} 완성!` : '참 잘 썼어요!'}</h2>
      <p class="sub">${making ? `<b>${q.word}</b>${josa(q.word, '을', '를')} 가방에 넣었어요.` : `<b>${q.word}</b>${josa(q.word, '을', '를')} 한 번 더 썼어요.`}</p>
      <div class="btns"><button class="big-btn go" data-act="ok">${making ? '숲으로 가자 ▶' : '좋아요!'}</button></div>`,
      { ok: () => { closeModal(); go(making ? 'world' : 'forge'); } });
  }
  $('#btnRedo').addEventListener('click', () => { if (wr && wr.li < wr.letters.length) nextLetter(); });

  // ── 시작 ──────────────────────────────────────────────────
  window.__adv = { get save() { return save; }, tracer, act, go, QUESTS };
  go(save.hero ? 'world' : 'setup');
})();
