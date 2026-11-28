/* 히어로 한글 탐험대 — 체험판
   마을 ↔ 숲을 오가며 친구를 돕는다. 필요한 물건은 대장간에서 낱말을 써서 만든다.
   숲은 가로로 넓은 월드라 카메라가 주인공을 따라가고, 배경은 층마다 다른 속도로 흐른다. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const H = window.Hero, S = window.Sound, FX = window.FX;
  const KEY = 'hero-adventure-v1';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const MASCOTS = {
    byeol: { name: '별이', img: 'mascots/byeol.jpg', face: [258, 198, 108] },
    buri: { name: '부리', img: 'mascots/buri.jpg', face: [283, 200, 118] },
    choco: { name: '초코', img: 'mascots/choco.jpg', face: [256, 176, 96] },
  };

  // 숲속 월드의 만남 여섯 개. 새 만남은 여기에 한 줄씩 더하면 된다.
  // x 는 숲 월드 안에서의 가로 위치(%), 모든 낱말은 지금 쓸 수 있는 글자로만 되어 있다.
  const QUESTS = [
    {
      id: 'rabbit', npc: '토끼', icon: '🐰', x: 15, trouble: '🌿🌿', fixed: '', word: '가위', item: '✂️',
      ask: '히어로야! 덩굴 때문에 움직일 수가 없어. <b>가위</b>를 가져와 줄래?',
      wait: '가위가 있으면 덩굴을 자를 수 있을 텐데…',
      thanks: '고마워! 넌 진짜 히어로야!', title: '토끼를 구했어요!', stars: 30, gift: ['🥕', '당근'],
    },
    {
      id: 'squirrel', npc: '다람쥐', icon: '🐿️', x: 30, trouble: '🌰🌰🌰', fixed: '🧺', word: '바구니', item: '🧺',
      ask: '도토리가 너무 많아서 다 들 수가 없어. <b>바구니</b>를 가져와 줄래?',
      wait: '바구니가 있으면 한 번에 옮길 수 있을 텐데…',
      thanks: '도토리를 다 담았어! 고마워!', title: '다람쥐를 도와줬어요!', stars: 40, gift: ['🌰', '도토리'],
    },
    {
      id: 'duck', npc: '아기 오리', icon: '🦆', x: 45, trouble: '🌊', fixed: '🌉', word: '다리', item: '🌉',
      ask: '엄마가 강 건너에 있어. 물이 너무 세서 못 건너겠어. <b>다리</b>를 놓아 줄래?',
      wait: '다리가 있으면 엄마한테 갈 수 있을 텐데…',
      thanks: '엄마를 만났어! 정말 고마워!', title: '아기 오리가 엄마를 만났어요!', stars: 50, gift: ['🐚', '조개껍데기'],
    },
    {
      id: 'turtle', npc: '거북이', icon: '🐢', x: 60, trouble: '☀️', fixed: '👒', word: '모자', item: '👒',
      ask: '햇볕이 너무 뜨거워서 더는 못 걷겠어. <b>모자</b>가 있으면 좋겠어!',
      wait: '모자가 있으면 시원하게 걸을 수 있을 텐데…',
      thanks: '아, 시원해! 이제 끝까지 걸을 수 있어!', title: '거북이가 시원해졌어요!', stars: 50, gift: ['🍓', '산딸기'],
    },
    {
      id: 'choco', npc: '초코', icon: '🐵', mascot: 'choco', x: 75, trouble: '🌴', fixed: '🍌', word: '바나나', item: '🍌',
      ask: '나무에서 내려가고 싶은데 배가 고파서 힘이 없어. <b>바나나</b>를 줄래?',
      wait: '바나나 한 개만 있으면 힘이 날 텐데…',
      thanks: '냠냠, 힘이 나! 나도 너랑 같이 모험할래!', title: '초코가 친구가 됐어요!', stars: 60, gift: ['🧣', '초코 목도리'], buddy: true,
    },
    {
      id: 'bird', npc: '아기 새', icon: '🐦', x: 90, trouble: '🥚', fixed: '🌳', word: '나무', item: '🌳',
      ask: '알을 놓을 곳이 없어. 숲 끝에 <b>나무</b>가 한 그루 있으면 좋겠어!',
      wait: '나무가 있으면 포근한 둥지를 지을 텐데…',
      thanks: '나무가 자랐어! 숲이 다 살아났어!', title: '숲속을 다 살렸어요!', stars: 80, gift: ['🌈', '무지개'],
    },
  ];
  const WORLDS = [
    { id: 'forest', name: '숲속', icon: '🌳', open: true },
    { id: 'sea', name: '바닷속', icon: '🌊', open: false },
    { id: 'snow', name: '눈 산', icon: '⛰️', open: false },
  ];
  const SCENES = { town: { W: 1.3 }, forest: { W: 2.6 } };
  const PRAISE = ['참 잘했어!', '멋져!', '최고야!', '와, 반듯해!', '굉장해!', '대단해!'];
  const PRACTICE_STARS = 5;

  // ── 저장 ──────────────────────────────────────────────────
  const fresh = () => ({ hero: null, q: 0, step: 0, stars: 0, gifts: [], words: {}, muted: false, music: true, scene: 'town', pos: {}, owned: [0], lv: 1, exp: 0, jamo: {} });
  let save = fresh();
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 저장소를 못 써도 놀 수 있다 */ }
  if (!Array.isArray(save.owned)) save.owned = [0];
  if (!save.pos) save.pos = {};
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 무시 */ } };
  S.setMuted(save.muted); S.setMusic(save.music !== false);

  const allDone = () => save.q >= QUESTS.length;
  const quest = () => QUESTS[save.q];
  const hasBuddy = () => QUESTS.some((q, i) => q.buddy && i < save.q);
  const heroName = () => (save.hero && save.hero.name) || '히어로';
  // 받침에 따라 조사 고르기: josa('가위', '을', '를') → '를'
  const josa = (word, a, b) => (((word.charCodeAt(word.length - 1) - 0xac00) % 28) ? a : b);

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
  const MUSIC = { title: 'title', setup: 'title', forge: 'forge', write: 'write' };
  function go(name) {
    if (screen === 'write' && name !== 'write') tracer.stop();
    screen = name;
    document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.id === name));
    S.music(name === 'world' ? save.scene : MUSIC[name]);
    if (name === 'title') renderTitle();
    if (name === 'setup') renderSetup();
    if (name === 'world') { renderScene(); guide(); if (save.lvPending) setTimeout(levelUp, 600); }
    if (name === 'forge') renderForge();
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (b) { hush(); S.sfx('tap'); go(b.dataset.go); }
  });
  // 어떤 버튼이든 누르면 톡 소리
  document.addEventListener('pointerdown', () => S.unlock());

  function setAvatar(el, who) {
    const m = MASCOTS[who];
    el.textContent = ''; el.style.backgroundImage = '';
    if (!m) { el.textContent = who; return; }
    const S2 = el.clientWidth || 64, k = S2 / (2.3 * m.face[2]);
    el.style.backgroundImage = `url(${m.img})`;
    el.style.backgroundSize = `${512 * k}px`;
    el.style.backgroundPosition = `${S2 / 2 - m.face[0] * k}px ${S2 / 2 - m.face[1] * k}px`;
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
  function openModal(html, handlers = {}, cls = '') {
    sheet.className = `sheet ${cls}`;
    sheet.innerHTML = html;
    modal.hidden = false;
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
  function renderTitle() {
    $('#titleHero').innerHTML = H.svg(save.hero || { outfit: 0, hair: 2, hairColor: 0, skin: 0 });
    $('#btnPlay').textContent = save.hero ? '▶ 이어서 놀기' : '▶ 모험 시작';
    const done = Math.min(save.q, QUESTS.length);
    $('#titleProg').innerHTML = save.hero ? `🌳 숲속 ${done}/${QUESTS.length} · ⭐ ${save.stars}` : '';
  }
  $('#btnPlay').addEventListener('click', () => {
    S.unlock(); S.sfx('good');
    go(save.hero ? 'world' : 'setup');
  });

  // ── 주인공 만들기 ─────────────────────────────────────────
  let draft = null;
  const crop = { img: $('#cropImg'), s: 1, ox: 0, oy: 0, ready: false };

  function renderSetup() {
    draft = Object.assign({ mode: 'make', name: '', skin: 0, hair: 0, hairColor: 0, outfit: 0, hat: 0, photo: null }, save.hero || {});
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
    document.querySelectorAll('#setup .opts').forEach((row) => {
      row.querySelectorAll('.opt').forEach((b) => b.classList.toggle('on', +b.dataset.v === draft[row.dataset.key]));
    });
    $('#fileLabel').textContent = draft.photo ? '🖼️ 다른 사진 고르기' : '🖼️ 사진 고르기';
    $('#btnStart').disabled = draft.mode === 'photo' && !draft.photo;
  }
  $('#setup').addEventListener('click', (e) => {
    const tab = e.target.closest('.mode-tab');
    if (tab) { draft.mode = tab.dataset.mode; S.sfx('tap'); refreshSetup(); return; }
    const opt = e.target.closest('.opt');
    if (opt) {
      const key = opt.parentElement.dataset.key;
      draft[key] = +opt.dataset.v;
      S.sfx('pop');
      if (key === 'skin' || key === 'hairColor') renderSetupHair(draft); // 머리 모양 버튼의 색도 같이 바꾼다
      refreshSetup();
      const p = $('#previewHero'); p.classList.remove('boing'); void p.offsetWidth; p.classList.add('boing');
    }
  });
  $('#btnRandom').addEventListener('click', () => {
    Object.assign(draft, { mode: 'make', skin: Math.floor(Math.random() * H.SKINS.length), hair: Math.floor(Math.random() * H.HAIRS.length),
      hairColor: Math.floor(Math.random() * H.HAIR_COLORS.length), outfit: Math.floor(Math.random() * H.OUTFITS.length) });
    S.sfx('sparkle'); renderSetupHair(draft); refreshSetup();
    FX.burstAt($('#previewHero'), { n: 12 });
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
    S.sfx('good');
    refreshSetup();
  });
  $('#btnStart').addEventListener('click', () => {
    draft.name = $('#heroName').value.trim();
    save.hero = draft;
    persist();
    S.sfx('win');
    go('world');
  });

  // ── 마을·숲: 직접 조작하는 횡스크롤 ──────────────────────────
  // 좌표는 픽셀. x 는 월드 왼쪽에서, y 는 땅(장면 아래 8%)에서 잰 높이.
  const scene = $('#scene');
  const GROUND = 0.08;
  const PLATFORMS = {
    town: [{ x: 50, w: 12, y: 0.30, coins: 3 }, { x: 77, w: 9, y: 0.46, coins: 2 }],
    forest: [{ x: 10, w: 7, y: 0.30, coins: 2 }, { x: 23, w: 8, y: 0.34, coins: 3 }, { x: 38, w: 7, y: 0.42, coins: 2 },
      { x: 53, w: 8, y: 0.32, coins: 3 }, { x: 67, w: 7, y: 0.44, coins: 2 }, { x: 82, w: 8, y: 0.34, coins: 3 }],
  };
  const SPAWNS = { town: [], forest: [[22, 'mush'], [26, 'slime'], [37, 'slime'], [52, 'mush'], [56, 'mush'], [67, 'slime'], [83, 'mush'], [86, 'slime']] };
  const MOB_HP = 60, MOB_EXP = 12;
  const expNeed = (lv) => 40 + lv * 30;
  if (!save.lv) { save.lv = 1; save.exp = 0; }
  if (!save.jamo) save.jamo = {};

  let busy = false, els = {}, G = null, raf = 0, lastT = 0;
  const input = { left: false, right: false, jump: false, atk: false, up: false };
  const W = () => SCENES[save.scene].W;

  function spots(name) {
    if (name === 'town') {
      return [
        { id: 'home', x: 11, icon: '🏠', label: '나의 집', cls: 'bld' },
        { id: 'forge', x: 33, icon: '🛖', extra: '<i class="badge smoke">⚒️</i>', label: '대장간', cls: 'bld' },
        { id: 'toForest', x: 64, label: '숲으로', portal: true },
        { id: 'sea', x: 92, icon: '🪧', extra: '<i class="badge">🔒</i>', label: '바닷속 가는 길', cls: 'locked' },
      ];
    }
    const list = [{ id: 'toTown', x: 3, label: '마을로', portal: true }];
    QUESTS.forEach((q, i) => {
      if (i > save.q) { list.push({ id: q.id, x: q.x, icon: q.icon, label: '???', cls: 'hidden-npc' }); return; }
      const helped = i < save.q;
      if (helped && q.buddy) return; // 동료가 된 친구는 주인공을 따라다닌다
      let extra;
      if (helped) extra = q.fixed ? `<i class="fixed">${q.fixed}</i>` : '';
      else {
        extra = `<i class="trouble">${q.trouble}</i>`;
        if (save.step === 0) extra += '<i class="mark ex">!</i>';
        else if (save.step === 1) extra += `<i class="think"><b>${q.item}</b></i>`;
        else extra += `<i class="mark go">${q.item}</i>`;
      }
      list.push({ id: q.id, x: q.x, icon: q.icon, label: q.npc, cls: helped ? 'happy' : 'npc', extra });
    });
    return list;
  }
  function targetId() {
    if (allDone()) return null;
    if (save.scene === 'town') return save.step === 1 ? 'forge' : 'toForest';
    return save.step === 1 ? 'toTown' : quest().id;
  }

  function renderScene() {
    const name = save.scene, w = W();
    const art = window.Art.scene(name, w, { rainbow: allDone(), complete: allDone() && name === 'forest' });
    const target = targetId();
    let track = `<div class="ground">${art.ground}</div>`;
    PLATFORMS[name].forEach((p) => {
      track += `<div class="plat" style="left:${p.x}%;width:${p.w}%;bottom:calc(${p.y * 100}% - 5.5cqh)"></div>`;
    });
    spots(name).forEach((s) => {
      if (s.portal) {
        track += `<button class="portal ${s.id === target ? 'target' : ''}" data-spot="${s.id}" style="left:${s.x}%;bottom:${GROUND * 100}%"><span class="swirl"></span><span class="lab">${s.label}</span></button>`;
      } else {
        track += `<button class="spot ${s.cls || ''} ${s.id === target ? 'target' : ''}" data-spot="${s.id}" style="left:${s.x}%;bottom:${GROUND * 100}%">
          <span class="shadow"></span><span class="ico">${s.icon}${s.extra || ''}</span><span class="lab">${s.label}</span></button>`;
      }
    });
    if (hasBuddy()) track += '<div class="buddy" id="buddyEl"><span class="shadow"></span><div class="flipper">🐵</div></div>';
    track += `<div class="hero-el idle" id="heroEl"><span class="shadow"></span><div class="flipper">${H.svg(save.hero)}</div><span class="hero-name">${heroName()}</span></div>`;
    scene.className = `scene ${name}`;
    scene.innerHTML = `<div class="view">${art.back}<div class="track" style="width:${w * 100}%">${track}</div>${art.front}</div>
      <div class="minimap"><b>${name === 'town' ? '🏘️ 햇살 마을' : '🌳 속삭이는 숲'}</b><div class="mm"></div></div>
      <div class="controls">
        <div class="pad"><button class="ctl" data-k="left" aria-label="왼쪽">◀</button><button class="ctl" data-k="right" aria-label="오른쪽">▶</button></div>
        <div class="acts"><button class="ctl up" data-k="up" aria-label="말 걸기">▲</button>${name === 'forest' ? '<button class="ctl big atk" data-k="atk" aria-label="공격">✨</button>' : ''}<button class="ctl big jmp" data-k="jump" aria-label="점프">점프</button></div>
      </div>`;
    els = { track: scene.querySelector('.track'), hero: $('#heroEl'), buddy: $('#buddyEl'), pars: [...scene.querySelectorAll('.par')], mm: scene.querySelector('.mm'), up: scene.querySelector('.ctl.up') };
    bindControls();
    initWorld();
    renderHud();
    renderExp();
  }

  function initWorld() {
    const sw = scene.clientWidth, sh = scene.clientHeight, w = W(), name = save.scene;
    const Wpx = w * sw;
    const hh = clamp(sh * 0.36, 76, 190);
    const startPct = save.pos[name] != null ? save.pos[name] : (name === 'town' ? 22 : 8);
    G = {
      sw, sh, Wpx, cam: 0,
      hero: { x: (startPct / 100) * Wpx, y: 0, vx: 0, vy: 0, ground: true, face: 1, h: hh, w: hh * 100 / 170, inv: 0, atk: 0, walkT: 0 },
      buddy: els.buddy ? { x: (startPct / 100) * Wpx - 50, y: 0 } : null,
      plats: PLATFORMS[name].map((p) => ({ x0: ((p.x - p.w / 2) / 100) * Wpx, x1: ((p.x + p.w / 2) / 100) * Wpx, y: (p.y - GROUND) * sh })),
      objs: spots(name).map((s) => ({ s, x: (s.x / 100) * Wpx, el: scene.querySelector(`[data-spot="${s.id}"]`) })),
      mobs: [], drops: [], coins: [], auto: null, near: null,
    };
    els.hero.style.width = `${G.hero.w}px`;
    // 발판 위 별 동전
    PLATFORMS[name].forEach((p, pi) => {
      for (let k = 0; k < p.coins; k++) {
        const x = ((p.x - p.w / 2 + (p.w * (k + 0.5)) / p.coins) / 100) * Wpx, y = G.plats[pi].y + sh * 0.06;
        const el = document.createElement('span');
        el.className = 'coin'; el.textContent = '⭐';
        el.style.left = `${x}px`; el.style.bottom = `${y + GROUND * sh}px`;
        els.track.appendChild(el);
        G.coins.push({ x, y, el });
      }
    });
    SPAWNS[name].forEach(([x, kind]) => spawnMob((x / 100) * Wpx, kind));
    G.cam = clamp(G.hero.x - sw * 0.5, 0, Wpx - sw);
    buildMinimap();
    render(0);
    if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(loop); }
  }

  function spawnMob(x, kind) {
    const M = window.Art.MOBS[kind];
    const size = clamp(G.sh * 0.17, 46, 100);
    const el = document.createElement('div');
    el.className = `mob ${kind}`;
    el.style.width = `${size}px`;
    el.innerHTML = `<span class="shadow"></span><div class="hpbar"><i style="width:100%"></i></div><div class="body"><div class="bob">${M.svg}</div></div>`;
    els.track.appendChild(el);
    G.mobs.push({ x, home: x, y: 0, vx: 0, dir: Math.random() < 0.5 ? -1 : 1, hp: MOB_HP, kind, el, size, t: Math.random() * 2, dead: false, kb: 0 });
  }

  // ── 조작 ──
  function bindControls() {
    scene.querySelectorAll('.ctl').forEach((b) => {
      const k = b.dataset.k;
      const on = (e) => { e.preventDefault(); e.stopPropagation(); S.unlock(); input[k] = true; b.classList.add('on'); G && (G.auto = null); };
      const off = (e) => { e.stopPropagation(); input[k] = false; b.classList.remove('on'); };
      b.addEventListener('pointerdown', on);
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => b.addEventListener(t, off));
      b.addEventListener('click', (e) => e.stopPropagation());
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }
  const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ' ': 'jump', Alt: 'jump', Control: 'atk', z: 'atk', x: 'jump', a: 'left', d: 'right', w: 'up' };
  window.addEventListener('keydown', (e) => {
    const k = KEYS[e.key]; if (!k || screen !== 'world') return;
    e.preventDefault(); S.unlock(); input[k] = true; if (G) G.auto = null;
  });
  window.addEventListener('keyup', (e) => { const k = KEYS[e.key]; if (k) input[k] = false; });

  // ── 한 프레임 ──
  function loop(t) {
    raf = 0;
    if (screen !== 'world' || !G) return;
    const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
    if (modal.hidden && !busy) step(dt);
    render(dt);
    raf = requestAnimationFrame(loop);
  }

  function step(dt) {
    const h = G.hero, sh = G.sh;
    const speed = sh * 0.95, grav = sh * 3.4, jumpV = sh * 1.6;
    // 자동 걷기 (NPC 를 눌렀을 때)
    let dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (G.auto) {
      const dx = G.auto.x - h.x;
      if (Math.abs(dx) < 8) { const cb = G.auto.cb; G.auto = null; dir = 0; if (cb) cb(); }
      else dir = Math.sign(dx);
    }
    if (h.kb > 0) h.kb -= dt; else h.vx = dir * speed;
    if (dir) h.face = dir;
    if (input.jump && h.ground) { h.vy = jumpV; h.ground = false; S.sfx('jump'); input.jumpHeld = true; }
    if (!input.jump) input.jumpHeld = false;
    h.vy -= grav * dt;
    const prevY = h.y;
    h.x = clamp(h.x + h.vx * dt, h.w / 2, G.Wpx - h.w / 2);
    h.y += h.vy * dt;
    h.ground = false;
    if (h.y <= 0) { if (h.vy < -sh * 1.5) dust(h.x); h.y = 0; h.vy = 0; h.ground = true; }
    else if (h.vy <= 0) {
      for (const p of G.plats) {
        if (h.x > p.x0 && h.x < p.x1 && prevY >= p.y - 1 && h.y <= p.y) { h.y = p.y; h.vy = 0; h.ground = true; break; }
      }
    }
    // 걸음 소리와 먼지
    if (h.ground && h.vx) { h.walkT += dt; if (h.walkT > 0.28) { h.walkT = 0; S.sfx('foot'); dust(h.x); } }
    // 공격
    if (h.atk > 0) h.atk -= dt;
    if (input.atk && h.atk <= 0 && save.scene === 'forest') attack();
    if (h.inv > 0) h.inv -= dt;
    // 위 버튼: 가까운 곳에 들어가거나 말 걸기
    G.near = null;
    let best = sh * 0.2;
    G.objs.forEach((o) => { const d = Math.abs(o.x - h.x); if (d < best && h.y < sh * 0.1) { best = d; G.near = o; } });
    if (input.up && G.near) { input.up = false; interact(G.near); }
    // 몬스터
    G.mobs.forEach((m) => stepMob(m, dt));
    // 떨어진 물건·동전 줍기
    G.drops.forEach((d) => {
      if (d.got) return;
      d.vy -= grav * dt; d.y = Math.max(d.floor, d.y + d.vy * dt); if (d.y === d.floor) d.vy = 0;
      d.age += dt;
      if (d.age > 0.4 && Math.abs(d.x - h.x) < h.w * 0.7 && Math.abs(d.y - h.y) < sh * 0.2) pickup(d);
    });
    G.coins.forEach((c) => {
      if (!c.got && Math.abs(c.x - h.x) < h.w * 0.6 && h.y + h.h * 0.8 > c.y && h.y < c.y + sh * 0.05) {
        c.got = true; c.el.remove();
        S.sfx('coin'); save.stars += 1; gainExp(2); persist();
        $('#stars').textContent = save.stars;
        FX.floatAt(c.el.isConnected ? c.el : els.hero, '+1', 'gold');
      }
    });
    // 동료는 조금 뒤에서 따라온다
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
      if (h.vy < 0 && h.y > m.size * 0.35) {
        h.vy = sh * 1.1; hitMob(m, 15 + Math.floor(Math.random() * 10), false, true);
      } else if (h.inv <= 0) {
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
    // 별 한두 개와, 가끔 지금 낱말의 자음·모음 조각
    const n = 1 + (Math.random() < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) addDrop(m.x + (i - 0.5) * 20, m.y, 'star');
    if (Math.random() < 0.55) addDrop(m.x, m.y, 'jamo', pick(currentJamo()));
    setTimeout(() => m.el.remove(), 520);
    setTimeout(() => { if (G && G.mobs.includes(m)) { G.mobs.splice(G.mobs.indexOf(m), 1); spawnMob(m.home, m.kind); } }, 7000);
  }

  // 지금 모험의 낱말을 자음·모음으로 풀기 (가위 → ㄱ ㅏ ㅇ ㅟ)
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
  function currentJamo() {
    const word = (quest() || QUESTS[QUESTS.length - 1]).word;
    const out = [];
    [...word].forEach((ch) => { const n = ch.charCodeAt(0) - 0xac00; if (n >= 0) { out.push(CHO[Math.floor(n / 588)], JUNG[Math.floor((n % 588) / 28)]); } });
    return out;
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
      FX.fly('⭐', from, $('#starPill'), { dur: 500, size: 26, arc: 60 }).then(() => { save.stars++; persist(); $('#stars').textContent = save.stars; FX.shake($('#starPill'), 'pulse'); });
    } else {
      S.sfx('pop');
      save.jamo[d.val] = (save.jamo[d.val] || 0) + 1; persist();
      FX.floatAt(from, `${d.val} 조각!`, 'exp');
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
    S.sfx('levelup');
    const el = document.createElement('div');
    el.className = 'levelup';
    el.style.left = `${G.hero.x}px`; el.style.bottom = `${GROUND * G.sh + G.hero.y}px`;
    el.innerHTML = '<div class="pillar"></div><b>LEVEL UP!</b>';
    els.track.appendChild(el);
    setTimeout(() => el.remove(), 2100);
    const r = els.hero.getBoundingClientRect();
    FX.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 20, spread: 140, bits: ['⭐', '✨', '🌟'] });
    say('byeol', `와! <b>레벨 ${save.lv}</b>이 됐어! 더 세졌어!`);
  }

  // ── 그리기 ──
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
    // 미니맵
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
  window.addEventListener('resize', () => { if (screen === 'world' && G) { save.pos[save.scene] = (G.hero.x / G.Wpx) * 100; renderScene(); } });

  function renderHud(pulse) {
    const q = quest();
    $('#stars').textContent = save.stars;
    const text = allDone() ? '숲속 탐험 완료!'
      : save.step === 1 ? `${q.word} 만들기 (대장간)`
      : save.step === 2 ? `${q.npc}에게 ${q.word} 주기`
      : (save.scene === 'town' ? '포탈로 숲에 가 보기' : `${q.npc} 만나기`);
    $('#questIco').textContent = allDone() ? '🏆' : save.step === 1 ? '⚒️' : save.step === 2 ? q.item : q.icon;
    $('#questText').textContent = text;
    $('#questProg').innerHTML = QUESTS.map((v, i) => `<i class="${i < save.q ? 'ok' : i === save.q ? 'now' : ''}"></i>`).join('')
      + `<span>${Math.min(save.q, QUESTS.length)}/${QUESTS.length}</span>`;
    if (pulse) FX.shake($('#questCard'), 'pulse');
  }

  // ── 대화창: 한 글자씩 나타나고, 누르면 바로 다 보인다 ─────────
  let typeTimer = 0, typeFinish = null, hideTimer = 0;
  function typeInto(el, html, onDone) {
    clearInterval(typeTimer);
    const tokens = html.match(/<[^>]+>|&[a-z#0-9]+;|[\s\S]/g) || [];
    let i = 0, out = '';
    const finish = () => { clearInterval(typeTimer); typeTimer = 0; typeFinish = null; el.innerHTML = html; if (onDone) onDone(); };
    typeFinish = finish;
    if (reduce) { finish(); return; }
    el.innerHTML = '';
    typeTimer = setInterval(() => {
      while (i < tokens.length && tokens[i][0] === '<') out += tokens[i++];
      if (i < tokens.length) { out += tokens[i++]; if (i % 3 === 0) S.sfx('blip'); }
      while (i < tokens.length && tokens[i][0] === '<') out += tokens[i++];
      el.innerHTML = out;
      if (i >= tokens.length) finish();
    }, 34);
  }
  function speakerOf(who) {
    if (MASCOTS[who]) return { name: MASCOTS[who].name, face: who };
    if (who && who.npc) return { name: who.npc, face: who.mascot || who.icon };
    return { name: '', face: who };
  }
  function say(who, html, btns = [], box = 'world') {
    const sp = speakerOf(who);
    const root = $(`#dlg-${box}`);
    clearTimeout(hideTimer);
    root.classList.remove('off');
    setAvatar(root.querySelector('.avatar'), sp.face);
    root.querySelector('.nameplate').textContent = sp.name;
    root.querySelector('.nameplate').hidden = !sp.name;
    const btnBox = root.querySelector('.talk-btns');
    btnBox.innerHTML = '';
    root.classList.add('typing');
    root.classList.remove('pop'); void root.offsetWidth; root.classList.add('pop');
    typeInto(root.querySelector('p'), html, () => {
      root.classList.remove('typing');
      btns.forEach((b) => {
        const el = document.createElement('button');
        el.className = `big-btn small ${b.cls || ''}`;
        el.textContent = b.label;
        if (b.hold) { el.classList.add('hold'); bindHold(el, b.fn); } else el.addEventListener('click', (e) => { e.stopPropagation(); S.sfx('tap'); b.fn(); });
        btnBox.appendChild(el);
      });
      // 월드에서는 버튼 없는 말은 잠시 뒤 스르르 사라진다
      if (box === 'world' && !btns.length) hideTimer = setTimeout(() => root.classList.add('off'), 5500);
    });
    speak(html);
  }
  document.querySelectorAll('.dialog').forEach((d) => d.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    if (typeFinish) typeFinish();
    else if (d.id === 'dlg-world' && !d.querySelector('.talk-btns button')) d.classList.add('off');
  }));

  function guide() {
    const q = quest();
    if (save.scene === 'town') {
      if (allDone()) say('byeol', `${heroName()} 덕분에 숲이 다 살아났어! 다음 모험은 <b>바닷속</b>이야. 부모님과 함께 열 수 있어.`);
      else if (save.step === 1) say('byeol', `대장간에서 <b>${q.word}</b>${josa(q.word, '을', '를')} 만들 수 있어. 대장간 앞에서 <b>▲</b>를 눌러 봐!`);
      else if (save.step === 2) say('byeol', `<b>${q.word}</b>${josa(q.word, '이', '가')} 생겼어! 파란 <b>포탈</b>로 숲에 가서 ${q.npc}${josa(q.npc, '을', '를')} 도와주자.`);
      else if (save.q === 0) say('byeol', `${heroName()}, 안녕! <b>◀ ▶</b>로 걷고 <b>점프</b>로 뛰어. 발판 위 별도 모아 봐! 숲은 파란 <b>포탈</b> 너머에 있어.`);
      else say('byeol', '숲에서 또 누가 도와 달래. 포탈로 가 보자!');
    } else if (allDone()) say(hasBuddy() ? 'choco' : 'byeol', '숲속 친구들이 모두 행복해졌어! 무지개 보여?');
    else if (save.step === 1) say('byeol', `<b>${q.word}</b>${josa(q.word, '이', '가')} 있어야 해. 포탈로 마을 대장간에 가자!`);
    else if (save.step === 2) say('byeol', `${q.npc}에게 가서 <b>▲</b>를 눌러 <b>${q.word}</b>${josa(q.word, '을', '를')} 주자!`);
    else if (save.q === 0) say('byeol', `숲에는 장난꾸러기 버섯이 살아. <b>✨</b>로 혼내 주면 별과 <b>글자 조각</b>을 줘! <b>!</b> 표시가 있는 ${q.npc}에게 가 보자.`);
    else say('byeol', `<b>!</b> 표시가 있는 ${q.npc}${josa(q.npc, '을', '를')} 찾아가 보자!`);
  }

  function dust(x) {
    if (reduce || !els.track) return;
    const d = document.createElement('i');
    d.className = 'dust';
    d.style.left = `${x}px`; d.style.bottom = `${GROUND * G.sh + G.hero.y}px`;
    els.track.appendChild(d);
    setTimeout(() => d.remove(), 600);
  }
  function switchScene(name, fromX) {
    busy = true;
    S.sfx('portal');
    scene.classList.add('fade');
    setTimeout(() => {
      save.scene = name; save.pos[name] = fromX; persist();
      S.music(name);
      renderScene(); guide();
      scene.classList.remove('fade');
      busy = false;
    }, 420);
  }

  // NPC·건물·포탈을 누르면 그 앞까지 걸어가서 말을 건다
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
    if (o.s.portal) { save.pos[save.scene] = (G.hero.x / G.Wpx) * 100; return act(o.s.id); }
    G.hero.face = Math.sign(o.x - G.hero.x) || G.hero.face;
    act(o.s.id);
  }

  function act(id) {
    const q = quest();
    if (id === 'home') return openHome();
    if (id === 'toForest') return switchScene('forest', 6);
    if (id === 'toTown') return switchScene('town', 60);
    if (id === 'sea') {
      return say('byeol', '바닷속 모험은 부모님과 함께 열 수 있어. 부모님을 불러 줘!',
        [{ label: '부모님 확인 (꾹 누르기)', cls: 'ghost', hold: true, fn: openParent }]);
    }
    if (id === 'forge') {
      if (save.q === 0 && save.step === 0) return say('buri', '지금은 만들 게 없어. 숲에 먼저 가 봐!');
      save.pos.town = (G.hero.x / G.Wpx) * 100;
      return go('forge');
    }
    const i = QUESTS.findIndex((v) => v.id === id);
    if (i < 0) return;
    const who = QUESTS[i];
    if (i > save.q) return say('byeol', '아직은 만날 수 없어. 앞에 있는 친구부터 도와주자!');
    if (i < save.q) {
      FX.burstAt(scene.querySelector(`[data-spot="${id}"] .ico`), { bits: ['💛', '💕'], n: 8 });
      return say(who, '또 놀러 와 줘서 고마워!');
    }
    if (save.step === 0) return say(who, who.ask, [{ label: '응, 도와줄게!', cls: 'go', fn: accept }, { label: '조금 있다가', cls: 'ghost', fn: () => $('#dlg-world').classList.add('off') }]);
    if (save.step === 1) return say(who, who.wait);
    solve(q);
  }
  function accept() {
    save.step = 1; persist();
    S.sfx('quest');
    save.pos[save.scene] = (G.hero.x / G.Wpx) * 100;
    renderScene(); renderHud(true); guide();
    FX.floatAt($('#questCard'), '퀘스트 시작!', 'gold');
  }

  async function solve(q) {
    busy = true;
    const spot = scene.querySelector(`[data-spot="${q.id}"]`);
    const ico = spot.querySelector('.ico');
    spot.querySelector('.mark')?.remove();
    S.sfx('whoosh');
    await FX.fly(q.item, els.hero, ico, { dur: 650, arc: 90, size: 46, spin: 360 });
    ico.insertAdjacentHTML('beforeend', `<i class="tool">${q.item}</i>`);
    S.sfx('sparkle');
    await wait(900);
    S.sfx('poof');
    FX.burstAt(spot.querySelector('.trouble') || ico, { bits: 'dot', n: 18, spread: 90 });
    FX.shake(scene, 'shake-soft');
    spot.querySelector('.trouble')?.remove();
    spot.querySelector('.tool')?.remove();
    if (q.fixed) ico.insertAdjacentHTML('beforeend', `<i class="fixed pop-in">${q.fixed}</i>`);
    spot.classList.add('happy');
    FX.burstAt(ico, { bits: ['💛', '💕', '✨'], n: 12, spread: 100 });
    const before = save.stars;
    save.q++; save.step = 0; save.stars += q.stars; save.gifts.push(q.id); persist();
    S.sfx('win'); confetti(24);
    say(q, q.thanks);
    await wait(500);
    await FX.starsTo(ico, $('#starPill'), 8, (k, n) => {
      S.sfx('coin');
      $('#stars').textContent = Math.round(before + (q.stars * (k + 1)) / n);
      FX.shake($('#starPill'), 'pulse');
    });
    FX.floatAt($('#starPill'), `+${q.stars}`, 'gold');
    gainExp(q.stars, ico);
    await wait(700);
    save.pos[save.scene] = (G.hero.x / G.Wpx) * 100;
    renderScene(); renderHud(true);
    busy = false;
    reward(q);
  }

  function sticker(item, label, extra = '') {
    return `<div class="sticker ${extra}"><span>${item}</span><b>${label}</b></div>`;
  }
  function reward(q) {
    const last = allDone();
    if (last) return worldComplete(q);
    openModal(`
      <div class="ribbon">새 스티커!</div>
      <div class="rays"></div>
      <div class="big-em">${q.icon}</div>
      <h2>${q.title}</h2>
      <div class="reward-row">${sticker(q.item, q.word, 'tilt-l')}${sticker(q.gift[0], q.gift[1], 'tilt-r')}<div class="reward-star">⭐<b>+${q.stars}</b></div></div>
      ${q.buddy ? '<p class="sub"><b>초코</b>가 동료가 되어 함께 걸어요! 🐵</p>' : ''}
      <div class="btns"><button class="big-btn go" data-act="next">다음 모험 ▶</button></div>`,
    { next: () => { closeModal(); guide(); } }, 'reward');
    S.sfx('sparkle');
  }
  function worldComplete(q) {
    S.sfx('fanfare'); confetti(60);
    setTimeout(() => confetti(40), 900);
    openModal(`
      <div class="ribbon gold">숲속 탐험 완료!</div>
      <div class="rays gold"></div>
      <div class="big-em trophy">🏆</div>
      <h2>${heroName()}, 정말 멋진 히어로야!</h2>
      <p class="sub">숲속 친구 ${QUESTS.length}명을 모두 도왔어요.<br>낱말 ${QUESTS.length}개를 직접 써서 만들었어요.</p>
      <div class="friends">${QUESTS.map((v) => `<span>${v.icon}</span>`).join('')}</div>
      <div class="btns">
        <button class="big-btn go" data-act="next">숲 구경하기 🌈</button>
        <button class="big-btn ghost hold small" data-act="parent">부모님께 보여 주기 (꾹 누르기)</button>
      </div>`, { next: () => { closeModal(); renderScene(); guide(); }, parent: openParent }, 'reward');
  }

  // ── 집: 옷장·도감 ──────────────────────────────────────────
  function openHome() {
    S.sfx('pop');
    openModal(`
      <h2>🏠 ${heroName()}의 집</h2>
      <div class="home-grid">
        <button class="home-btn" data-act="wardrobe"><span>👒</span>옷장</button>
        <button class="home-btn" data-act="book"><span>📒</span>스티커 도감</button>
      </div>
      <div class="btns"><button class="big-btn ghost" data-act="close">나가기</button></div>`,
    { wardrobe: openWardrobe, book: openBook, close: closeModal });
  }

  function openWardrobe() {
    const h = save.hero || {};
    const hats = H.HATS.map((hat, i) => {
      const own = save.owned.includes(i), on = (h.hat || 0) === i;
      const tag = on ? '<em class="on">입는 중</em>' : own ? '<em>입기</em>' : `<em class="price">⭐ ${hat.price}</em>`;
      return `<button class="hat-card ${on ? 'on' : ''} ${own ? '' : 'lock'}" data-hat="${i}">
        <span class="hat-pic">${H.svg(Object.assign({}, h, { hat: i }))}</span><b>${hat.name}</b>${tag}</button>`;
    }).join('');
    const outfits = H.OUTFITS.map((c, i) => `<button class="opt ${(h.outfit || 0) === i ? 'on' : ''}" data-outfit="${i}" style="--sw:${c}" aria-label="망토 ${i + 1}"></button>`).join('');
    openModal(`
      <h2>👒 옷장</h2>
      <div class="wardrobe">
        <div class="wr-preview" id="wrPreview">${H.svg(h)}</div>
        <div class="wr-side">
          <div class="star-pill big" id="wrStars">⭐ <b>${save.stars}</b></div>
          <div class="opts">${outfits}</div>
        </div>
      </div>
      <div class="hat-grid">${hats}</div>
      <div class="btns"><button class="big-btn" data-act="close">다 입었어!</button></div>`, { close: () => { closeModal(); renderScene(); } }, 'wide');
    sheet.querySelector('.hat-grid').addEventListener('click', (e) => {
      const b = e.target.closest('[data-hat]');
      if (!b) return;
      const i = +b.dataset.hat, hat = H.HATS[i];
      if (!save.owned.includes(i)) {
        if (save.stars < hat.price) {
          S.sfx('nope'); FX.shake(b);
          FX.floatAt(b, `별 ${hat.price - save.stars}개 더!`, 'warn');
          return;
        }
        save.stars -= hat.price; save.owned.push(i);
        S.sfx('buy'); FX.burstAt(b, { n: 14 });
      } else S.sfx('pop');
      save.hero.hat = i; persist();
      openWardrobe();
      FX.burstAt($('#wrPreview'), { n: 10, bits: ['✨', '⭐'] });
    });
    sheet.querySelector('.wr-side .opts').addEventListener('click', (e) => {
      const b = e.target.closest('[data-outfit]');
      if (!b) return;
      save.hero.outfit = +b.dataset.outfit; persist(); S.sfx('pop');
      openWardrobe();
    });
  }

  function openBook(world = 'forest') {
    const tabs = WORLDS.map((w) => `<button class="tab ${w.id === world ? 'on' : ''} ${w.open ? '' : 'lock'}" data-world="${w.id}">${w.icon} ${w.name}${w.open ? '' : ' 🔒'}</button>`).join('')
      + `<button class="tab ${world === 'jamo' ? 'on' : ''}" data-world="jamo">🔤 글자 조각</button>`;
    let body;
    if (world === 'jamo') {
      const keys = Object.keys(save.jamo || {}).sort();
      body = `<div class="book-page"><p class="sub">숲속 몬스터를 혼내 주면 떨어뜨리는 조각이에요.</p>
        <div class="jamo-grid">${keys.map((k) => `<span>${k}<small>×${save.jamo[k]}</small></span>`).join('') || '<small>아직 없어요. 버섯을 ✨로 혼내 줘!</small>'}</div></div>`;
    } else if (world === 'forest') {
      const got = (i) => i < save.q || (i === save.q && save.step === 2);
      const cells = QUESTS.map((q, i) => (got(i)
        ? `<button class="sticker slot ${i % 2 ? 'tilt-r' : 'tilt-l'}" data-sticker="${i}"><span>${q.item}</span><b>${q.word}</b></button>`
        : '<div class="sticker slot empty"><span>?</span></div>')).join('');
      const friends = QUESTS.map((q, i) => (i < save.q ? `<span title="${q.npc}">${q.icon}</span>` : '<span class="none">?</span>')).join('');
      const gifts = QUESTS.filter((q, i) => i < save.q).map((q) => `<span>${q.gift[0]}</span>`).join('') || '<small>아직 없어요</small>';
      body = `<div class="book-page">
        <div class="book-grid">${cells}</div>
        <h3>도와준 친구</h3><div class="friends">${friends}</div>
        <h3>받은 선물</h3><div class="friends gifts">${gifts}</div>
      </div>`;
    } else body = '<div class="book-page locked-page"><span>🔒</span><p>부모님과 함께 열 수 있는 모험이에요.</p></div>';
    openModal(`
      <h2>📒 스티커 도감</h2>
      <div class="tabs">${tabs}</div>
      ${body}
      <div class="btns"><button class="big-btn" data-act="close">닫기</button></div>`, { close: closeModal }, 'wide book');
    sheet.querySelector('.tabs').addEventListener('click', (e) => {
      const t = e.target.closest('[data-world]');
      if (t) { S.sfx('tap'); openBook(t.dataset.world); }
    });
    sheet.querySelector('.book-grid')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sticker]');
      if (!b) return;
      const i = +b.dataset.sticker, q = QUESTS[i];
      speak(q.word); S.sfx('pop');
      FX.burstAt(b, { n: 8 });
      openModal(`<div class="big-em">${q.item}</div><h2>${q.word}</h2>
        <p class="sub">${q.npc}${josa(q.npc, '을', '를')} 도와준 낱말이에요.<br>한 번 더 쓰면 별 ${PRACTICE_STARS}개!</p>
        <div class="btns"><button class="big-btn go" data-act="write">✏️ 한 번 더 쓰기</button><button class="big-btn ghost" data-act="back">돌아가기</button></div>`,
      { write: () => { closeModal(); startWrite(i, screen); }, back: () => openBook('forest') });
    });
  }
  $('#btnBook').addEventListener('click', () => openBook());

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
        <dt>모은 별</dt><dd>⭐ ${save.stars}</dd>
      </dl>
      <div class="soon"><b>📖 이 모험을 동화책으로 만들기</b>준비 중이에요. 아이가 직접 한 모험이 그대로 책이 됩니다.</div>
      <div class="soon"><b>🗝️ 구독하면 모든 모험이 열려요</b>준비 중이에요. 지금은 숲속 모험 ${QUESTS.length}개를 무료로 할 수 있어요.</div>
      <div class="btns">
        <button class="big-btn ghost small" data-act="sound">${save.muted ? '🔇 소리 켜기' : '🔊 소리 끄기'}</button>
        <button class="big-btn ghost small" data-act="hero">주인공 다시 만들기</button>
        <button class="big-btn ghost small" data-act="reset">모험 처음부터 다시</button>
        <button class="big-btn" data-act="close">닫기</button>
      </div>`, {
      sound: (e) => { save.muted = !save.muted; S.setMuted(save.muted); persist(); e.currentTarget.textContent = save.muted ? '🔇 소리 켜기' : '🔊 소리 끄기'; },
      hero: () => { closeModal(); go('setup'); },
      reset: (e) => {
        if (!sure) { sure = true; e.currentTarget.textContent = '정말 지울까요? 한 번 더 누르기'; return; }
        const keep = { hero: Object.assign({}, save.hero, { hat: 0 }), muted: save.muted, music: save.music };
        save = Object.assign(fresh(), keep); persist();
        closeModal(); go('world');
      },
      close: closeModal,
    });
  }
  bindHold($('#btnParent'), openParent);

  function refreshMusicBtn() { $('#btnMusic').textContent = save.music !== false ? '🎵' : '🔕'; }
  $('#btnMusic').addEventListener('click', () => {
    save.music = save.music === false; persist();
    S.setMusic(save.music); refreshMusicBtn(); S.sfx('tap');
  });
  refreshMusicBtn();

  // ── 대장간 ────────────────────────────────────────────────
  function renderForge() {
    const q = quest();
    const line = !allDone() && save.step === 1
      ? `어서 와! <b>${q.word}</b>${josa(q.word, '을', '를')} 만들려면 글자를 써야 해. 반짝이는 카드를 눌러 봐!`
      : `어서 와! 만든 물건은 한 번 더 써 볼 수 있어. 쓰면 별 ${PRACTICE_STARS}개!`;
    say('buri', line, [], 'forge');
    $('#forgeStars').textContent = save.stars;
    $('#recipes').innerHTML = QUESTS.map((r, i) => {
      const made = i < save.q || (i === save.q && save.step === 2);
      const ready = i === save.q && save.step === 1;
      if (!made && !ready) return `<div class="recipe locked"><span class="em">❔</span><span class="wd">${'？'.repeat([...r.word].length)}</span><span class="st">다음 모험에서</span></div>`;
      const times = save.words[r.word] || 0;
      return `<button class="recipe ${ready ? 'ready' : 'made'}" data-recipe="${i}">
        ${times ? `<i class="times">✏️ ${times}</i>` : ''}
        <span class="em">${r.item}</span><span class="wd">${r.word}</span><span class="st">${ready ? '✨ 만들기' : `한 번 더 · ⭐${PRACTICE_STARS}`}</span></button>`;
    }).join('');
  }
  $('#recipes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-recipe]');
    if (b) { S.sfx('good'); startWrite(+b.dataset.recipe, 'forge'); }
  });

  // ── 낱말 쓰기 ─────────────────────────────────────────────
  const board = $('#board');
  const tracer = window.createTracer(board, $('#measurePath'));
  let wr = null;

  function startWrite(i, back = 'forge') {
    const q = QUESTS[i];
    wr = { q, i, letters: [...q.word], li: 0, making: i === save.q && save.step === 1, back };
    $('#writeBack').dataset.go = back === 'world' ? 'world' : 'forge';
    $('#writeItem').textContent = q.item;
    go('write');
    nextLetter(true);
  }
  function renderSlots() {
    $('#slots').innerHTML = wr.letters.map((c, k) => `<i class="${k < wr.li ? 'ok' : k === wr.li ? 'on' : ''}">${c}</i>`).join('');
  }
  function nextLetter(first) {
    const ch = wr.letters[wr.li];
    renderSlots();
    board.classList.remove('win');
    tracer.start(window.HANGUL.compose(ch), {
      color: '#e77fae', width: 10, pen: H.pen(save.hero, 8),
      onStroke: () => S.sfx('stroke'), onDone: letterDone,
    });
    const msg = first
      ? `<b>${wr.q.word}</b>${josa(wr.q.word, '을', '를')} 써 보자! 먼저 <b>${ch}</b> — 얼굴을 따라 선을 그어 봐!`
      : `이번엔 <b>${ch}</b>! 숫자 순서대로 따라가 봐.`;
    say('buri', msg, [], 'write');
  }
  function letterDone() {
    const ch = wr.letters[wr.li];
    S.sfx('letter');
    gainExp(5);
    speak(ch);
    board.classList.add('win');
    const r = board.getBoundingClientRect();
    FX.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 16, spread: r.width * 0.45 });
    FX.floatText(pick(PRAISE), r.left + r.width / 2, r.top + r.height * 0.25, 'praise');
    wr.li++;
    renderSlots();
    const slot = $('#slots').children[wr.li - 1];
    if (slot) { FX.burstAt(slot, { n: 6, spread: 50, bits: ['✨'] }); FX.shake(slot, 'pulse'); }
    setTimeout(() => { if (wr.li < wr.letters.length) nextLetter(); else wordDone(); }, 1000);
  }

  // 쓴 글자들이 모여 진짜 물건으로 변한다
  function morph(q) {
    return new Promise((done) => {
      const box = $('#morph');
      box.innerHTML = `<div class="m-rays"></div>
        <div class="m-letters">${[...q.word].map((c, k) => `<span style="--k:${k};--n:${q.word.length}">${c}</span>`).join('')}</div>
        <div class="m-flash"></div><div class="m-item">${q.item}</div><div class="m-label">${q.word}!</div>`;
      box.hidden = false;
      box.classList.remove('run'); void box.offsetWidth; box.classList.add('run');
      S.sfx('magic');
      let ended = false;
      const end = () => { if (ended) return; ended = true; box.hidden = true; box.classList.remove('run'); done(); };
      setTimeout(() => { S.sfx('poof'); confetti(30); }, 1250);
      setTimeout(() => S.sfx('win'), 1450);
      setTimeout(end, reduce ? 300 : 3000);
      box.onclick = () => { if (box.classList.contains('run')) setTimeout(end, 0); };
    });
  }

  async function wordDone() {
    const { q, making } = wr;
    save.words[q.word] = (save.words[q.word] || 0) + 1;
    if (making) save.step = 2; else save.stars += PRACTICE_STARS;
    persist();
    gainExp(20);
    speak(making ? `${q.word} 완성!` : `${q.word}! 참 잘 썼어요!`);
    await morph(q);
    openModal(`
      <div class="rays"></div>
      <div class="big-em">${q.item}</div>
      <h2>${making ? `${q.word} 완성!` : '참 잘 썼어요!'}</h2>
      <p class="sub">${making ? `<b>${q.word}</b>${josa(q.word, '을', '를')} 가방에 넣었어요. ${q.npc}에게 가져다주자!` : `<b>${q.word}</b>${josa(q.word, '을', '를')} 한 번 더 썼어요.`}</p>
      ${making ? '' : `<div class="reward-row"><div class="reward-star">⭐<b>+${PRACTICE_STARS}</b></div></div>`}
      <div class="btns"><button class="big-btn go" data-act="ok">${making ? '숲으로 가자 ▶' : '좋아요!'}</button></div>`,
    { ok: () => { closeModal(); go(making ? 'world' : wr.back === 'world' ? 'world' : 'forge'); } }, 'reward');
  }
  $('#btnRedo').addEventListener('click', () => { if (wr && wr.li < wr.letters.length) { S.sfx('tap'); nextLetter(); } });

  // ── 시작 ──────────────────────────────────────────────────
  window.__adv = { get save() { return save; }, tracer, act, go, QUESTS, startWrite, openBook, openWardrobe, openHome, get G() { return G; }, get busy() { return busy; } };
  go('title');
})();
