/* 단짝 방(모험 > 단짝 키우기)에 아이의 캐릭터가 함께 있다 — window.PetRoom.
   · 방에 들어오면 내 캐릭터가 단짝 곁에 서 있고, 가만히 두면 방을 오가며 단짝에게 손을 흔든다. 누르면 반가워한다.
   · 밥 주기 · 놀아 주기 · 씻기기 · 재우기를 이 방에서 내 캐릭터가 단짝과 같이 한다(실제 다마고치 방에서 같이 노는 것처럼).
     단계마다 다르게: 아기(안아서 우유 · 요람에 눕히고 흔들기) → 유아(손 잡고 아기 의자 · 한 숟갈씩 · 이불 덮고 토닥토닥)
     → 어린이(식탁에 마주 앉아 같이 먹기 · 그림책 읽어 주기) → 청소년(쟁반 들어 주기 · 번갈아 읽기) → 성인(가끔 단짝이 상을 차린다 · 잘 자 인사 · 불 끄기).
   · 늘고 주는 양 · 자라는 규칙 · 앨범 · 습관 기록은 pet.js(Pet.fed/played/washed/sleep)와 buddy.js(did/album/saw)를 그대로 쓴다 — 규칙은 하나,
     걸어 다니는 우리 집(buddy.js)에서는 같은 일을 땅 위에서, 이 방에서는 DOM 으로 보여 줄 뿐이다. 해설 말은 buddy.js 의 L 을 그대로 읽어 새 녹음이 거의 없다.
   · 그림은 모두 있는 것: 내 캐릭터는 assets/ep1 의 hero_side/down/cheer(갈아입은 옷 포함), 가구·물건은 assets/village 의 bd_·home_·furn_ 그림,
     자는 모습은 pal_<단짝>_<단계>_sleep. 아이는 '친구'라고 부른다. 새 해설 말은 lines(), 단짝이 하는 말은 palLines() 가 녹음 목록으로 나간다. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const STOP = { stop: 1 };
  const HTALL = 0.74; // 방 높이에 견준 내 캐릭터 키
  const X = { door: 7, fridge: 12, tub: 20, sink: 27, idle: 36, table: 50, chair: 63, bed: 81 }; // 방 안 자리(왼쪽 %) — idle 은 세면대와 식탁 사이 빈자리(바구니 위가 아니게)
  const FREE = [{ id: 'milk0', name: '우유', art: 'bd_bottle', icon: '🍼' }, { id: 'porridge', name: '죽', art: 'bd_bowl', icon: '🥣' }, { id: 'rice', name: '밥', art: 'bd_tray', icon: '🍚' }];
  const WORDS = ['별', '달', '꿈', '집', '꽃', '해', '산', '물', '나무', '구름'];
  const R = { // 이 방에서만 쓰는 해설 말
    lamp: '불을 끄면 더 포근하게 잘 수 있어요. 전등을 눌러 꺼 줘요.',
    hi: '친구가 왔어요! 단짝이 반가워서 폴짝 뛰어요.',
    busy: '지금은 단짝이랑 하던 일을 마저 해요.',
  };
  const RP = { hi: '친구야, 안녕! 같이 놀자!', wave: '나 여기 있어!' }; // 단짝이 하는 말(단짝 목소리)
  let api = null, H = null, run = 0, busy = false, waits = [], tapQ = null, props = [], frT = 0, idleAt = 0, pick = null;
  const hero = { x: X.idle, face: 1, canFlip: true, carry: false, hand: false };
  const L = () => (window.Buddy && window.Buddy.L) || {};
  const PT = () => (window.Buddy && window.Buddy.PT) || {};
  const B = () => window.Buddy;
  const S = () => api.S, FX = () => api.FX;
  const P = () => H.P();
  const lv = () => (B() ? B().lvOf(P()) : 1);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const vsrc = (id) => (id && window.VILLAGE_ART && window.VILLAGE_ART[id] && window.WorldData ? window.WorldData.V(id) : '');
  const el = () => $('#petHero'), me = () => $('#petMe'), stage = () => $('#petStage');
  const art = (key, f) => api.heroArt(key, f);

  // ── 내 캐릭터 ──
  function mount() {
    const st = stage(), p = P();
    if (!st || !p || !p.born) return;
    props = [];
    let e = el();
    if (!e) {
      e = document.createElement('div'); e.id = 'petHero'; e.className = 'pet-hero'; e.setAttribute('role', 'button'); e.setAttribute('aria-label', '내 캐릭터');
      e.innerHTML = `<span class="pet-shadow"></span><img alt="" draggable="false"><span class="pet-talk pet-hero-talk" id="petHeroTalk" hidden></span>`;
      e.addEventListener('click', tapHero);
    }
    st.appendChild(e);
    const a = art('side', 0); hero.canFlip = a.side; hero.carry = false; hero.hand = false;
    e.querySelector('img').src = a.src;
    e.style.setProperty('--tall', HTALL); e.style.transition = 'none';
    setX(p.asleep ? X.idle - 4 : X.idle); setFace(1);
    e.classList.remove('walk', 'hop', 'cheer');
    idleAt = Date.now() + 5000;
    if (p.asleep) bedScene(); // 자는 동안은 침대와 자는 모습 그대로
    else if (!busy) setTimeout(() => { if (!busy && me()) { H.joy(''); } }, 400);
  }
  function setX(x) { hero.x = x; const e = el(); if (e) e.style.setProperty('--x', x); }
  function setFace(f) { hero.face = f; const e = el(); if (e) e.style.setProperty('--face', hero.canFlip ? f : 1); }
  function frame(i) { const e = el(); if (!e) return; const a = art('side', i); if (a.src) e.querySelector('img').src = a.src; }
  function heroTo(x, fast) {
    const e = el(), id = run;
    if (!e) return Promise.resolve();
    x = clamp(x, 4, 96);
    const d = Math.abs(x - hero.x);
    if (d < 1.5) return Promise.resolve();
    const ms = Math.max(320, d * (fast ? 18 : 32));
    setFace(x < hero.x ? -1 : 1);
    e.style.transition = `left ${ms}ms linear`; setX(x); e.classList.add('walk');
    if (hero.carry) H.slide(x + 6 * hero.face, ms, 1);
    else if (hero.hand) H.slide(x - 9 * hero.face, ms);
    clearInterval(frT); let f = 0; frT = setInterval(() => frame([1, 0, 2, 0][++f % 4]), 130);
    return new Promise((res, rej) => { const t = setTimeout(() => { clearInterval(frT); frame(0); e.classList.remove('walk'); if (id !== run) rej(STOP); else res(); }, ms); waits.push({ t, rej }); });
  }
  const petTo = (x, fast, free) => { const id = run; return new Promise((res, rej) => { H.walkTo(x, fast, () => (id === run ? res() : rej(STOP)), free); }); };
  async function toPet() { const q = H.pos(), s = hero.x <= q ? -1 : 1; await heroTo(q + s * 17); setFace(s < 0 ? 1 : -1); H.face(s < 0 ? -1 : 1); } // 단짝 옆에 선다(몸·말풍선을 가리지 않게)
  const wait = (s) => { const id = run; return new Promise((res, rej) => { const t = setTimeout(() => (id === run ? res() : rej(STOP)), s * 1000); waits.push({ t, rej }); }); };
  const hop = (e, small) => { if (!e) return; const k = e === me() ? 'jump' : small ? 'hop small' : 'hop'; e.classList.remove('jump', 'hop', 'small'); void e.offsetWidth; k.split(' ').forEach((c) => e.classList.add(c)); setTimeout(() => k.split(' ').forEach((c) => e.classList.remove(c)), 650); };
  const float = (e, text, cls) => { if (e) FX().floatAt(e, text, cls || ''); };
  const hearts = (e) => { if (e) FX().burstAt(e, { n: 10, bits: ['💗', '✨', '💕'], spread: 110 }); };
  const foam = (e) => { if (e) FX().burstAt(e, { n: 7, bits: ['🫧', '✨'], spread: 70, size: 20 }); };
  const say = (t) => { if (t) H.sayText(t); };
  const petSay = (t) => { if (t) H.talkText(t, 3000); };
  const carry = (on) => { hero.carry = on; hero.hand = false; const q = me(); if (!q) return; q.classList.toggle('carried', on); if (on) H.slide(hero.x + 6 * hero.face, 300, 1); };
  const hand = (on) => { hero.hand = on; hero.carry = false; const q = me(); if (q) q.classList.remove('carried'); };
  const sit = (b) => { const q = me(); if (q) q.style.bottom = b ? `${3 + b}%` : ''; };
  /** 방 그림(pet_room 1600×893, 화면 아래 가운데에 맞춰 덮는다)의 왼쪽 바구니 침대가 이 방 어디에 보이는지 — x·b 는 방의 %, h 는 누울 키(%)
   *  화면 비율이 달라도 그림 속 바구니 자리를 그대로 따라간다(2026-12-20: 재우면 그 바구니에 눕는다) */
  function nest() {
    const bg = $('#petBg'), st = stage();
    const r = bg && bg.getBoundingClientRect(), s = st && st.getBoundingClientRect();
    if (!r || !s || !s.width || !s.height || !r.width) return { x: 16, b: 24, w: 26, h: 26 };
    const k = Math.max(r.width / 1600, r.height / 893), ox = r.left + (r.width - 1600 * k) / 2, oy = r.bottom - 893 * k;
    const w = (415 * k) / s.width * 100;
    return { x: (ox + 248 * k - s.left) / s.width * 100, b: (s.bottom - (oy + 628 * k)) / s.height * 100, w, h: (415 * k * 0.62) / s.height * 100 };
  }
  function lay(x, b) {
    const q = me(), p = P(); if (!q) return;
    const n = nest();
    H.slide(n.x, 400, 1);
    const st = window.Pet && window.Pet.lookStage ? window.Pet.lookStage(p) : Math.max(1, p.stage); // 유아는 깨어 있을 때처럼 껍데기 없는 모습으로 잔다
    const s = vsrc(`pal_${p.kind}_${Math.max(1, st)}_sleep`) || vsrc(`pal_${p.kind}_${Math.max(1, p.stage)}_sleep`);
    q.classList.add('laid'); if (s) q.querySelector('img').src = s;
    q.style.bottom = `${n.b}%`; q.style.height = `${n.h}%`;
  }
  function unlay() { const q = me(); if (!q) return; q.classList.remove('laid', 'carried'); q.style.bottom = ''; q.style.height = ''; q.querySelector('img').src = H.art(); }
  const cover = () => { const n = nest(); return prop({ id: 'bd_blanket', x: n.x + 4, b: n.b - 5, h: n.h * 0.5, z: 4, keep: 1 }); };
  /** 자는 동안 방 모습: 바구니 침대에 누운 단짝 · 이불 */
  function bedScene() {
    lay();
    cover();
  }
  /** 방 안의 물건. 자유롭게 놓거나(x: 왼쪽 %, b: 바닥에서 %, h: 방 높이의 %) 내 캐릭터·단짝에게 붙인다(on: 'hero'|'pet', dx·dy: 그 몸의 %) */
  function prop(o) {
    const s = document.createElement('span');
    s.className = `pet-prop${o.cls ? ` ${o.cls}` : ''}`;
    const src = vsrc(o.id);
    s.innerHTML = src ? `<img src="${src}" alt="" draggable="false">` : `<span class="pet-emo">${o.emo || ''}</span>`;
    const p = { el: s, keep: !!o.keep };
    p.at = (x, b) => { s.style.left = `${x}%`; s.style.bottom = `${b}%`; return p; };
    p.size = (h) => { s.style.setProperty('--h', h); return p; };
    p.on = (who, dx, dy) => { const host = who === 'hero' ? el() : me(); if (!host) return p; host.appendChild(s); s.classList.add('in'); p.at(dx == null ? 50 : dx, dy == null ? 0 : dy); return p; };
    p.free = (x, b) => { stage().appendChild(s); s.classList.remove('in'); return p.at(x == null ? 50 : x, b == null ? 3 : b); };
    p.rot = (r) => { s.style.rotate = `${r}deg`; return p; };
    p.z = (z) => { s.style.zIndex = z; return p; };
    p.drop = () => { s.remove(); props = props.filter((q) => q !== p); };
    props.push(p);
    if (o.on) p.on(o.on, o.dx, o.dy); else p.free(o.x, o.b);
    p.size(o.h || 12); if (o.z) p.z(o.z); if (o.flip) s.style.setProperty('--f', -1);
    return p;
  }
  // ── 손으로 직접 하기(touch.js): 물건과 자리를 화면에서 찾는 법 ──
  const handX = () => (hero.canFlip && hero.face < 0 ? 0.16 : 0.84);
  const bodyAt = (who, fx, fy, fr) => window.Hands.zone(who === 'hero' ? el() : me(), fx, fy, fr);
  const SPOT = {
    mouth: () => bodyAt('pet', 0.5, 0.42, 0.27), head: () => bodyAt('pet', 0.5, 0.22, 0.27), belly: () => bodyAt('pet', 0.5, 0.64, 0.29), feet: () => bodyAt('pet', 0.5, 0.9, 0.24), pal: () => bodyAt('pet', 0.5, 0.52, 0.42),
    me: () => bodyAt('hero', 0.5, 0.5, 0.36), myface: () => bodyAt('hero', 0.5, 0.3, 0.2), hand: () => Object.assign(bodyAt('hero', handX(), 0.56, 0.2), { h: 84 }),
  };
  /** 이름('mouth') · 방의 자리([왼쪽 %, 바닥에서 %, 반지름 %]) · 물건 → 화면 좌표 */
  function spotOf(q) {
    if (typeof q === 'string') return SPOT[q]();
    if (Array.isArray(q)) { const r = stage().getBoundingClientRect(); return { x: r.left + r.width * q[0] / 100, y: r.bottom - r.height * q[1] / 100, r: r.height * (q[2] || 14) / 100 }; }
    return window.Hands.zone(q.el, 0.5, 0.5, 0.58);
  }
  const emoItem = (t) => ({ html: window.Hands.emo(t), size: 84 });
  /** 방의 물건(prop)이면 그 그림을, { id, emo } 면 새 그림을 손에 쥔다 */
  function itemOf(q) {
    if (q.el) return { html: q.el.innerHTML, at: () => spotOf(q), show: (on) => { q.el.style.visibility = on ? '' : 'hidden'; } };
    const src = q.id && vsrc(q.id);
    return { html: src ? window.Hands.img(src) : window.Hands.emo(q.emo || ''), size: q.size || 84 };
  }
  const G = window.Hands ? window.Hands.kit({ item: itemOf, spot: spotOf }) : null;
  /** 아이가 손으로 직접 하는 순간: 몸짓 g(touch.js)를 n 번 하면 끝난다. 할 때마다 each(i) 가 끝나길 기다린다. tip 은 아래에 뜨는 짧은 안내('그림 글') */
  function tapN(tip, n, each, g) {
    const id = run, [icon, ...rest] = tip.split(' ');
    const draw = (i) => H.setBar(`<div class="hands-tip"><i>${icon}</i><b>${rest.join(' ')}</b><span class="hands-dots">${Array.from({ length: n }, (_, k) => `<i class="${k < i ? 'on' : ''}"></i>`).join('')}</span></div>`);
    return new Promise((res, rej) => {
      const h = window.Hands.start({ host: stage(), n, tip: rest.join(' '), g: g || G.tap('pal'), sfx: (k) => S().sfx(k), progress: draw,
        step: async (i, info) => { if (id !== run) throw STOP; const r = await each(i, info); if (id !== run) throw STOP; return r; },
        done: () => { tapQ = null; H.setBar(''); res(); } });
      tapQ = { h, rej: (e) => { h.stop(); rej(e); }, hit: h.hit };
      waits.push({ t: 0, rej: (e) => { h.stop(); rej(e); } });
    });
  }
  /** 입이 크게 커지고 이를 하나하나 닦는다(teeth.js). who: 'hero' 내 이 · 'pet' 단짝 이. 그만두면 장면도 그만둔다 */
  function brushTeeth(who, quick) {
    const id = run, p = P();
    return new Promise((res, rej) => {
      const h = window.Teeth.open({ host: stage().closest('.screen'), src: (who === 'hero' ? el() : me()).querySelector('img').src, kind: who === 'hero' ? 'hero' : p.kind, quick, sfx: (k) => S().sfx(k), say: (t) => api.speak(t),
        done: () => { tapQ = null; if (id === run) res(); else rej(STOP); }, close: () => { api.hush(); cancel(); } });
      tapQ = { h, rej: (e) => { h.stop(); rej(e); }, hit: h.hit };
    });
  }
  /** 고르기 판(밥 · 놀이). 닫으면 null */
  function choose(title, opts, line) {
    return new Promise((res) => {
      pick = res;
      const cards = opts.map((o) => `<button class="hat-card gift-card${o.hot ? ' hot' : ''}" data-pick="${o.id}"><span class="gift-pic">${o.pic ? `<img src="${o.pic}" alt="" draggable="false">` : o.icon}</span><b>${esc(o.name)}</b>${o.sub ? `<em>${esc(o.sub)}</em>` : ''}</button>`).join('');
      api.openModal(`<h2>${title}</h2><div class="hat-grid gift-grid pr-grid">${cards}</div>`, { close: () => { api.closeModal(); api.hush(); if (pick) { const f = pick; pick = null; f(null); } } }, 'wide has-back');
      $('#sheet .pr-grid').addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (!b || !pick) return; const o = opts.find((x) => x.id === b.dataset.pick); S().sfx('tap'); api.closeModal(); api.hush(); const f = pick; pick = null; f(o || null); });
      if (line) api.speak(line);
    });
  }
  function scene(fn) {
    if (busy) return Promise.resolve(false);
    busy = true; H.start();
    const id = ++run;
    return fn().catch((e) => { if (e !== STOP) console.error(e); }).then(() => { if (id === run) finish(); });
  }
  function finish() {
    const p = P();
    busy = false; clearInterval(frT);
    props.filter((q) => !q.keep || !p || !p.asleep).forEach((q) => q.el.remove()); props = props.filter((q) => q.keep && p && p.asleep);
    hero.carry = false; hero.hand = false;
    const q = me(); if (q) { q.classList.remove('carried', 'hiding', 'lift'); if (!(p && p.asleep)) { q.style.bottom = ''; if (q.classList.contains('laid')) unlay(); } }
    const e = el(); if (e) { e.classList.remove('walk', 'sit'); frame(0); }
    if (tapQ) { tapQ.h.stop(); tapQ = null; } idleAt = Date.now() + 5000;
    H.end();
  }
  /** 하던 장면을 그만둔다(화면을 나가거나 방을 다시 그릴 때) */
  function cancel() {
    run++;
    waits.forEach((w) => { clearTimeout(w.t); try { w.rej(STOP); } catch (e) { /* 무시 */ } }); waits = [];
    if (tapQ) { try { tapQ.rej(STOP); } catch (e) { /* 무시 */ } tapQ = null; }
    if (pick) { const f = pick; pick = null; f(null); }
    if (busy) finish();
  }

  // ── 가만히 둘 때 · 누를 때 ──
  function tick() {
    const p = P(), e = el(), now = Date.now();
    if (p && !p.asleep && !busy && me() && me().classList.contains('laid')) return woke(); // 잠 막대가 다 차서 저절로 깼을 때도 일어난 모습으로
    if (!e || !p || !p.born || busy || p.asleep || !H.free() || now < idleAt) return;
    idleAt = now + rnd(7, 12) * 1000;
    const q = H.pos();
    if (Math.random() < 0.35 && q > 30) { // 단짝 쪽으로 가서 손을 흔든다
      const id = run; heroTo(clamp(q - 13, 6, 40)).then(() => { if (id !== run || busy) return; float(e, '👋', 'good'); hop(me()); }).catch(() => {});
    } else heroTo(rnd(7, 26)).catch(() => {});
  }
  function tapHero() {
    const e = el(), p = P();
    if (!e || !p || !p.born) return;
    S().sfx('pop');
    e.classList.remove('cheer'); void e.offsetWidth; e.classList.add('cheer');
    const a = art('cheer', 0); if (a.src) { e.querySelector('img').src = a.src; setTimeout(() => { if (!e.classList.contains('walk')) frame(0); }, 900); }
    float(e, '안녕!', 'good');
    if (busy || p.asleep) return;
    hearts(me()); H.joy('');
    if (H.free() && Date.now() - idleAt > -2000) { petSay(RP.hi); H.come(hero.x + (H.pos() > hero.x ? 12 : -12)); idleAt = Date.now() + 6000; }
  }
  /** 단짝이 깼다 */
  function woke() {
    if (busy) cancel();
    const e = el(), q = me();
    props.forEach((p) => p.el.remove()); props = [];
    if (q) unlay();
    if (e) { hop(e); float(e, '좋은 아침!', 'good'); }
    idleAt = Date.now() + 3000;
    setTimeout(() => { const p = P(); if (me() && !busy && p && !p.asleep && H.free()) H.come(X.idle + 14); }, 900); // 침대에서 나와 내 캐릭터 옆에 선다(얼굴을 가리지 않게)
  }

  // ── 밥 ──
  async function feed() {
    const p = P(), l = lv();
    if (p.st.food >= 95) { S().sfx('pop'); return say(L().full); }
    let food = FREE[Math.min(l, 2)];
    const set = l === 4 && new Date().getDate() % 2 === 0 && !B()._bd().day.did.set; // 다 자라면 가끔 단짝이 차려 둔다
    if (l >= 1 && !set) {
      food = await choose(`🍽️ ${L().foodAsk}`, [{ id: food.id, name: food.name, pic: vsrc(food.art), icon: food.icon, art: food.art, sub: '언제나 있어요' }].concat(H.FOODS.map((f) => ({ id: f.id, name: f.name, icon: f.icon, sub: H.FAV[p.kind] === f.id ? '제일 좋아해요' : '' }))), L().foodAsk);
      if (!food) return;
    }
    return scene(async () => {
      const q = me(), fr = prop({ id: 'home_fridge', x: X.fridge - 2, b: 3, h: 58, z: 1 });
      const fetch = async (line) => { await heroTo(X.fridge + 8); setFace(-1); S().sfx('pop'); say(line); await wait(0.7); setFace(1); return prop({ id: food.art, emo: food.icon, on: 'hero', dx: 82, dy: 28, h: l >= 2 ? 34 : 28 }); };
      if (l === 0) {
        const item = await fetch(L().fd0a);
        await toPet(); carry(true); hearts(q); say(L().fd0b);
        await heroTo(X.chair - 12);
        item.on('pet', 72, 30); item.size(60); item.rot(-50);
        await tapN('🍼 젖병을 잡아 입에 대 줘요', 3, async (i) => { S().sfx('good'); float(q, ['꿀꺽', '꿀꺽꿀꺽', '쪽쪽'][i]); H.pose('eat', 800); item.rot(-72); await wait(0.25); item.rot(-50); await wait(0.3); }, G.drag(item, 'mouth', { dwell: 900 }));
        item.drop(); say(L().fd0c);
        await tapN('🤲 등을 토닥토닥 두드려요', 2, async () => { float(q, '토닥', 'good'); H.pose('wiggle', 600); await wait(0.4); }, G.tap('pal'));
        float(q, '꺼억!'); S().sfx('pop'); await wait(0.6);
        carry(false); H.slide(hero.x + 11, 400); await wait(0.4); say(L().fd0d);
      } else if (l === 1) {
        const item = await fetch(L().fd1a);
        await toPet(); hand(true); float(q, '♥'); say(L().fd1b);
        prop({ id: 'bd_chair', x: X.chair, b: 3, h: 50, z: 1 });
        await heroTo(X.chair - 13); hand(false); setFace(1);
        await petTo(X.chair, false, true); H.face(-1); sit(24);
        item.free(X.chair + 9, 34); item.size(13); item.z(4);
        const spoon = prop({ id: 'bd_spoon', emo: '🥄', on: 'hero', dx: 84, dy: 42, h: 22 });
        say(L().fd1c);
        await tapN('🥄 숟가락으로 떠서 입에 넣어 줘요', 4, async (i) => {
          S().sfx('good'); float(q, ['아~', '냠냠', '오물오물', '맛있어!'][i]); H.pose('eat', 800); await wait(0.6);
        }, G.drag(spoon, 'mouth', { via: item, stay: 1, load: 1 }));
        spoon.drop(); item.drop();
        await tapN('🧻 휴지로 입을 쓱쓱 닦아 줘요', 1, async () => { float(q, '방긋', 'good'); hearts(q); await wait(0.4); }, G.rub('mouth', { emo: '🧻' }));
        sit(0); await petTo(X.chair - 8, false, true); say(L().fd1d);
        B().album('spoon');
      } else {
        prop({ id: 'bd_table', x: X.table, b: 3, h: 38, z: 1 });
        let item = null;
        if (set) {
          B().did('set'); await petTo(X.table + 13); H.face(-1);
          prop({ id: 'bd_tray', emo: '🍱', x: X.table, b: 24, h: 15, z: 4 });
          say(L().fd4a); await wait(0.8); petSay(PT().table);
          await heroTo(X.table - 13); setFace(1);
        } else {
          if (l >= 3) { say(L().fd3a); await heroTo(X.fridge + 8); setFace(-1); await petTo(X.fridge + 18, false, true); item = prop({ id: 'bd_tray', emo: food.icon, on: 'pet', dx: 50, dy: 52, h: 42 }); float(q, PT().help, 'good'); setFace(1); await wait(0.5); }
          else item = await fetch(L().fd2a);
          await Promise.all([petTo(X.table + 13), heroTo(X.table - 13)]); setFace(1); H.face(-1);
          item.free(X.table, 24); item.size(15); item.z(4);
        }
        say(L().fd2b);
        await tapN('🍚 밥을 떠서 단짝 한 입, 나 한 입', 3, async (i) => { S().sfx('good'); float(el(), '냠냠'); float(q, ['냠냠', '오물오물', '맛있다!'][i]); H.pose('eat', 800); hop(el(), 1); await wait(0.5); }, (i) => G.drag({ id: 'bd_spoon', emo: '🥄' }, i % 2 ? 'myface' : 'mouth', { via: item || [X.table, 32], from: [X.table - 6, 40], load: 1 }));
        if (set) { say(L().fd4c); await tapN('💛 머리를 쓰다듬으며 고마워!', 1, async () => { float(el(), '고마워!', 'good'); hearts(q); await wait(0.5); }, G.rub('head', null, { bits: ['💛'] })); B().saw('thanks'); }
        say(L().fd2c); await wait(0.9);
        if (l >= 3 && item) { item.on('pet', 50, 52); item.size(42); say(L().fd3c); prop({ id: 'home_sink', x: X.sink, b: 3, h: 46, z: 1 }); await petTo(X.sink + 9, false, true); item.drop(); float(q, PT().self, 'good'); await wait(0.5); }
        B().album('meal');
      }
      const r = H.fed(food.id) || {};
      B().did('feed'); S().sfx('fanfare'); hearts(q); H.joy('');
      if (r.fav) { await wait(0.5); petSay(PT().yum); }
      if (l >= 1 && B().learned('thanks')) { await wait(0.9); petSay(PT().thanks); B().own('thanks'); say(B().TR.thanks.own); }
      if (l >= 2 && B().learned('teeth')) { await wait(1.2); say(B().TR.teeth.own); prop({ id: 'home_basin', x: X.sink, b: 3, h: 48, z: 1 }); await petTo(X.sink + 9, false, true); const b = prop({ id: 'bd_brush', emo: '🪥', on: 'pet', dx: 80, dy: 48, h: 30 }); float(q, '치카치카'); await wait(1.1); b.drop(); B().own('teeth'); }
      await wait(0.5);
    });
  }

  // ── 잠 ──
  async function sleep() {
    const p = P(), l = lv();
    if (p.asleep) return H.wake();
    if (p.st.rest >= 95 && new Date().getHours() < 18) { S().sfx('pop'); return say(L().notSleepy); }
    return scene(async () => {
      const q = me(), n = nest(), side = n.x + n.w / 2 + 9; // 바구니 침대 오른쪽 곁에 선다
      if (l === 0) {
        await toPet(); carry(true); hearts(q); say(L().sl0a);
        await heroTo(side); carry(false); setFace(-1); lay(); await wait(0.5); cover(); say(L().sl0b);
        await tapN('🎵 요람을 좌우로 살살 흔들어요', 4, async (i) => { S().sfx('letter'); float(q, ['자장', '자장', '우리', '아기'][i]); q.style.rotate = '4deg'; await wait(0.25); q.style.rotate = '-4deg'; await wait(0.45); q.style.rotate = ''; await wait(0.25); }, G.shake('pal', null, { bits: ['🎵'] }));
      } else if (l === 1) {
        await toPet(); hand(true); float(q, '♥'); say(L().sl1a);
        await heroTo(side); hand(false); setFace(-1); lay(); await wait(0.5); say(L().sl1b);
        await tapN('🛏️ 이불을 끌어다 덮어 줘요', 1, async () => { cover(); S().sfx('good'); await wait(0.4); }, G.drag({ id: 'bd_blanket', emo: '🛏️', size: 110 }, 'pal'));
        await tapN('🤲 단짝을 토닥토닥 두드려요', 3, async (i) => { S().sfx('letter'); float(q, ['토닥', '토닥토닥', '자장자장'][i]); hop(el(), 1); await wait(0.4); }, G.tap('pal'));
      } else if (l <= 3) {
        say(l === 2 ? L().sl2a : L().sl3a);
        await Promise.all([petTo(n.x, false, true).then(() => { lay(); return wait(0.4); }), heroTo(side)]); setFace(-1); cover();
        const wd = WORDS.slice().sort(() => Math.random() - 0.5).slice(0, 3), book = prop({ id: 'bd_book', emo: '📖', on: 'hero', dx: 82, dy: 36, h: 30 });
        await tapN('📖 책장을 옆으로 쓱 넘겨요', 3, async (i) => { const who = l === 3 && i % 2 ? q : el(); float(who, wd[i], 'good'); api.speak(wd[i]); book.rot(-12); await wait(0.2); book.rot(0); await wait(0.8); }, G.swipe('h', book));
        book.drop(); B().album('book');
      } else {
        say(L().sl4a);
        await Promise.all([petTo(n.x, false, true).then(() => { lay(); return wait(0.4); }), heroTo(side)]); setFace(-1); cover();
        await tapN('👋 손을 흔들며 잘 자!', 1, async () => { float(el(), '잘 자!', 'good'); hop(el()); petSay(PT().night); await wait(1.4); }, G.shake('hand', { emo: '👋' }));
      }
      if (l >= 2) { // 어린이부터는 불도 끈다
        const lamp = prop({ id: 'furn_lamp', x: side + 10, b: 3, h: 52, z: 1 });
        say(R.lamp);
        await tapN('💡 전등을 톡 눌러 꺼요', 1, async () => { lamp.el.classList.add('off'); S().sfx('pop'); await wait(0.5); }, G.tap(lamp));
        lamp.drop();
      }
      float(q, 'z z'); S().sfx('magic');
      H.sleep(); B().did('sleep');
      await wait(0.9); say(L().slDone);
      await heroTo(Math.max(side + 4, X.idle)); await wait(0.2);
    });
  }

  // ── 씻기 ──
  async function showTeeth() {
    const q = me();
    const b1 = prop({ id: 'bd_brush', emo: '🪥', on: 'hero', dx: 82, dy: 44, h: 30 });
    await brushTeeth('hero', 1);
    const b2 = prop({ id: 'bd_brush', emo: '🪥', on: 'pet', dx: 80, dy: 48, h: 30 });
    float(q, '치카치카'); await wait(0.9); b1.drop(); b2.drop();
    B().saw('teeth');
  }
  async function wash() {
    const l = lv();
    return scene(async () => {
      const q = me();
      if (l <= 1) {
        await toPet(); if (l) hand(true); else carry(true); hearts(q); say(l ? L().ws1a : L().ws0a);
        prop({ id: 'bd_tub', x: X.tub + 4, b: 3, h: 32, z: 1 });
        await heroTo(X.tub + 17); carry(false); hand(false); setFace(-1);
        await petTo(X.tub + 4, false, true); H.face(1); sit(8);
        const front = prop({ id: 'bd_tub', x: X.tub + 4, b: 3, h: 32, z: 4, cls: 'clip' }); // 욕조 앞쪽을 한 번 더 그려 몸이 물에 잠겨 보이게
        say(L().ws0b);
        await tapN('🧽 거품으로 살살 문질러 씻겨요', 4, async (i) => { S().sfx('blip'); foam(q); float(q, ['보글', '보글보글', '쓱쓱', '반짝!'][i]); hop(el(), 1); await wait(0.3); }, G.rub('belly', { emo: '🧽' }, { bits: ['🫧'] }));
        front.drop(); sit(0); await petTo(X.tub + 13, false, true); H.face(-1);
        const tw1 = prop({ id: 'bd_towel', emo: '🧺', on: 'pet', dx: 50, dy: 2, h: 92 });
        await tapN('🧺 수건으로 뽀송뽀송 문질러요', 1, async () => { S().sfx('good'); float(q, '뽀송뽀송', 'good'); await wait(0.6); }, G.rub('pal', null, { bits: ['✨'] }));
        tw1.drop(); say(L().ws0c);
        if (l === 1) { await wait(0.8); say(L().ws1b); await showTeeth(); }
      } else if (l === 2) {
        say(L().ws2a); prop({ id: 'home_basin', x: X.sink, b: 3, h: 48, z: 1 });
        await Promise.all([petTo(X.sink + 11, false, true), heroTo(X.sink - 9)]); setFace(1); H.face(-1);
        await tapN('🧼 비누로 두 손을 문질러요', 2, async () => { S().sfx('blip'); foam(el()); foam(q); hop(el(), 1); await wait(0.3); }, G.rub([X.sink + 1, 34, 16], { emo: '🧼' }, { bits: ['🫧'] }));
        await showTeeth(); say(L().ws2b);
      } else {
        say(L().ws3a); prop({ id: 'home_bath', x: X.tub + 4, b: 3, h: 40, z: 1 });
        await petTo(X.tub + 4, false, true); for (let i = 0; i < 4; i++) { foam(q); await wait(0.3); }
        await heroTo(X.tub + 19); setFace(-1);
        const t1 = prop({ id: 'bd_towel', emo: '🧺', on: 'hero', dx: 18, dy: 30, h: 30 });
        await tapN('🧺 수건을 단짝에게 건네줘요', 1, async () => { t1.on('pet', 50, 2); t1.size(70); S().sfx('good'); await wait(0.5); }, G.drag(t1, 'pal'));
        petSay(PT().thanks); await wait(0.7); t1.drop(); say(L().ws3b);
      }
      H.washed(); B().did('wash'); S().sfx('fanfare'); hearts(q); H.joy(''); await wait(0.6);
    });
  }

  // ── 놀이: 방 안에서 몸으로 같이 논다(buddy.js 의 PLAYS 가운데 집에서 하는 것) ──
  async function play(want) {
    const p = P(), l = lv();
    if (p.st.rest < 15) { S().sfx('pop'); return say(L().tired); }
    if (window.PetNeeds) window.PetNeeds.init(); // 방에서만 하는 놀이(petneeds.js)도 목록에
    const list = B().PLAYS.filter((x) => !x.at && l >= x.lv[0] && l <= x.lv[1] && (!x.ok || x.ok(p)) && PLAY[x.id]);
    const x = want ? list.find((o) => o.id === want) : await choose(`🧸 ${L().playAsk}`, list.map((o) => ({ id: o.id, name: o.name, pic: vsrc(o.art), icon: o.icon, hot: o.id === 'step' })), L().playAsk);
    if (!x || !PLAY[x.id]) return;
    return scene(async () => {
      const q = me();
      await PLAY[x.id](q, ENG);
      H.played(); B().did('play'); B()._bd().day.did[`p_${x.id}`] = 1; B().count(`p_${x.id}`); api.persist();
      S().sfx('fanfare'); hearts(q); H.joy(''); say(L().playDone); await wait(0.7);
      await quiz(); // 가끔 단짝이 퀴즈를 낸다(palquiz.js)
    });
  }
  /** 놀고 나서 가끔 단짝이 내는 퀴즈 — 맞히면 단짝이 폴짝 뛴다 */
  async function quiz() {
    if (!window.PalQuiz || !B()) return;
    const p = P(), info = window.Pet.info();
    const shown = await window.PalQuiz.maybe({ store: B()._bd(), persist: () => api.persist(), speak: (t) => api.speak(t, 'ko-KR', p.kind), sfx: (n) => S().sfx(n), src: info.src, name: info.name });
    if (shown) { api.hush(); hop(me()); hearts(me()); await wait(0.4); }
  }
  const PLAY = {
    async peek(q) {
      await toPet(); const f = hero.face;
      await tapN('🙈 나를 꾹 눌러 숨었다가, 손을 떼면 까꿍!', 3, async (i) => { setFace(-f); float(el(), i ? '어디 갔게?' : '없다~'); await wait(0.55); setFace(f); S().sfx('good'); float(el(), '까꿍!', 'good'); hop(el(), 1); await wait(0.15); float(q, ['꺄르르', '까르르!', '또! 또!'][i]); hop(q); await wait(0.4); }, G.press('me', { down: () => setFace(-f), undo: () => setFace(f) }));
    },
    async rattle(q) {
      await toPet(); const r = prop({ id: 'bd_rattle', emo: '🪇', on: 'hero', dx: 84, dy: 40, h: 30 });
      await tapN('🎵 딸랑이를 잡고 흔들어요', 3, async (i) => { S().sfx('letter'); float(el(), '딸랑딸랑'); r.rot(30); await wait(0.12); r.rot(-30); await wait(0.2); r.rot(0); float(q, ['?', '와!', '꺄아'][i]); hop(q); await wait(0.3); }, G.shake('hand', r));
      r.on('pet', 78, 30); r.size(50); float(q, '♥'); await wait(0.6);
    },
    async fly(q) {
      await toPet(); carry(true); await wait(0.3);
      await tapN('✈️ 단짝을 위로 쑥 들어 올려요', 3, async (i) => { S().sfx('jump'); float(el(), '슝~'); q.classList.add('lift'); await wait(0.45); float(q, ['꺄아!', '또!', '더 높이!'][i]); await wait(0.25); q.classList.remove('lift'); await wait(0.35); }, G.swipe('up', 'pal'));
      carry(false); await petTo(hero.x + 11 * hero.face, false, true);
    },
    async step(q) {
      const p = P(); say(L().walk0);
      const s = hero.x <= H.pos() ? -1 : 1; await heroTo(H.pos() + s * 18); setFace(-s); H.face(s);
      await tapN('👣 단짝을 내 쪽으로 이끌어 줘요', 4, async (i) => { heroTo(hero.x + s * 5).catch(() => {}); await petTo(H.pos() + s * 5, false, true); S().sfx('good'); float(q, ['아장', '아장아장', '뒤뚱', '걸었다!'][i], 'good'); }, G.swipe(s < 0 ? 'left' : 'right', 'pal'));
      p.walked = Date.now(); B().album('walk'); api.confetti(30); carry(true); hearts(q); say(L().walk1); await wait(1.6); carry(false); await petTo(hero.x + 11 * hero.face, false, true);
    },
    async roll(q) { return PLAY.ball(q, true); },
    async ball(q, roll) {
      const s = hero.x <= H.pos() ? 1 : -1; await heroTo(H.pos() - s * 26); setFace(s); H.face(-s);
      const ball = prop({ id: 'home_toy_ball', emo: '⚽', x: hero.x + s * 6, b: roll ? 3 : 20, h: roll ? 10 : 11, z: 5 });
      await tapN(roll ? '⚽ 공을 밀어 데굴데굴 굴려요' : '⚽ 공을 잡아 휙 던져요', 3, async (i) => {
        S().sfx('jump'); float(el(), roll ? '데굴데굴' : '받아!'); ball.at(H.pos() - s * 5, roll ? 3 : 24); ball.rot(roll ? 360 : 180); await wait(0.4);
        hop(q); float(q, ['받았다!', '내 차례!', '잡았다!'][i]); await wait(0.3);
        ball.at(hero.x + s * 6, roll ? 3 : 20); ball.rot(0); await wait(0.4); hop(el(), 1);
      }, G.flick(ball, 'pal'));
    },
    async blocks(q) {
      await toPet(); const base = (hero.x + H.pos()) / 2; const cols = ['🟥', '🟦', '🟨', '🟩'];
      await tapN('🧱 블록을 잡아 위에 쌓아요', 4, async (i) => { const who = i % 2 ? q : el(); S().sfx('pop'); prop({ emo: cols[i], x: base, b: 3 + i * 9, h: 9, z: 5 }); hop(who, 1); float(who, ['하나', '둘', '셋', '넷'][i]); await wait(0.35); }, (i) => G.drag({ emo: cols[i], size: 74 }, [base, 8 + i * 9, 13]));
      S().sfx('good'); float(q, '우와, 높다!', 'good'); await wait(0.6);
    },
    async bubble(q) {
      await toPet(); const w = prop({ id: 'bd_wand', emo: '🫧', on: 'hero', dx: 84, dy: 44, h: 32 });
      await tapN('🫧 꾹 누르고 있으면 후~ 불어요', 3, async () => {
        S().sfx('blip'); float(el(), '후~');
        for (let k = 0; k < 5; k++) { const b = prop({ emo: '🫧', x: hero.x + hero.face * (8 + k * 6), b: 36 + (k % 3) * 8, h: 6 + (k % 2) * 3, z: 6, cls: 'bub' }); b.el.style.setProperty('--dx', `${(k - 2) * 18}%`); setTimeout(() => b.drop(), 1500); }
        petTo(H.pos() + (Math.random() < 0.5 ? -8 : 8), true, false).catch(() => {}); hop(q); float(q, '팡!'); await wait(0.9);
      }, G.hold(w, 700, { bits: ['🫧'] }));
      w.drop();
    },
    async book(q) {
      await toPet(); const b = prop({ id: 'bd_book', emo: '📖', on: 'hero', dx: 82, dy: 36, h: 30 }); const wd = WORDS.slice().sort(() => Math.random() - 0.5).slice(0, 3);
      await tapN('📖 책장을 옆으로 쓱 넘겨요', 3, async (i) => { float(el(), wd[i], 'good'); api.speak(wd[i]); b.rot(-12); await wait(0.2); b.rot(0); float(q, ['오~', '그래서?', '재밌다!'][i]); await wait(0.8); }, G.swipe('h', b));
      b.drop(); B().album('book');
    },
    async dance(q) {
      await toPet();
      await tapN('💃 나 한 번, 단짝 한 번 톡톡!', 4, async (i) => { S().sfx(['letter', 'pop', 'good', 'magic'][i]); if (i % 2) { hop(q); float(q, '♪'); } else { hop(el()); float(el(), '♫', 'good'); } await wait(0.4); }, (i) => G.tap(i % 2 ? 'pal' : 'me'));
    },
    async tag(q) {
      float(q, '나 잡아 봐라~'); await petTo(hero.x > 50 ? 28 : 72, true, false);
      await tapN('🏃 도망가는 단짝을 톡 잡아요', 3, async (i) => { const to = H.pos(); const run1 = i < 2 ? petTo(to > 50 ? rnd(26, 40) : rnd(60, 74), true, false).catch(() => {}) : null; await heroTo(to - (to > hero.x ? 9 : -9), true); if (i < 2) { float(el(), '잡을 테다!'); await run1; } else { S().sfx('good'); float(q, '잡혔다! 히히', 'good'); hop(q); } await wait(0.3); }, G.tap('pal'));
    },
    async hide(q) {
      float(q, '숨는다~'); setFace(-1); await petTo(74, true, false); q.classList.add('hiding'); await wait(0.5);
      await tapN('🫣 어디 숨었을까? 톡 눌러 찾아요', 2, async (i) => { if (!i) { await heroTo(38); float(el(), '여기 없네?'); await wait(0.4); } else { await heroTo(64); q.classList.remove('hiding'); S().sfx('good'); float(el(), '찾았다!', 'good'); hop(q); float(q, '들켰다!'); await wait(0.5); } }, (i) => G.tap(i ? 'pal' : [38, 24, 18]));
    },
    async rope(q) {
      const s = hero.x <= H.pos() ? 1 : -1; await heroTo(H.pos() - s * 24); setFace(s); H.face(-s);
      const rope = prop({ emo: '🪢', x: (hero.x + H.pos()) / 2, b: 22, h: 8, z: 5 });
      await tapN('🪢 줄을 내 쪽으로 쭉 당겨요', 3, async (i) => { S().sfx('jump'); float(el(), '영차!'); float(q, '으쌰!'); const d = i % 2 ? -3 : 3; await Promise.all([heroTo(hero.x - s * d, true), petTo(H.pos() - s * d, true, false)]); rope.at((hero.x + H.pos()) / 2, 22); await wait(0.2); }, G.swipe(s > 0 ? 'left' : 'right', rope));
      rope.drop(); float(q, '비겼다!', 'good'); hop(q); hop(el());
    },
  };

  const START = { feed, play, wash, sleep, need: () => (window.PetNeeds ? window.PetNeeds.run() : false) };
  function start(k, arg) {
    const p = P();
    if (!api || !H || !p || !p.born || !START[k]) return false;
    if (busy || !H.free()) { if (busy) { S().sfx('pop'); say(R.busy); } return false; }
    START[k](arg);
    return true;
  }
  // petneeds.js(돌봄 상황 · 놀이 더하기)가 같은 도구로 장면을 그린다
  const ENG = { G, at: bodyAt, emo: emoItem, prop, tapN, brushTeeth, heroTo, petTo, wait, float, hearts, foam, say, petSay, carry, hand, sit, lay, unlay, toPet, hop, el, me, X, setFace, face: (f) => H.face(f), lv, P, H: () => H, api: () => api, S, FX, B, vsrc, scene, choose, start, hero, play: (id) => play(id) };
  const lines = () => Object.values(R).concat(['좋은 아침!', '안녕!']);
  const palLines = () => Object.values(RP).concat(Object.values(PT()));
  window.PetRoom = {
    init(a, h) { api = a; H = h; },
    mount, cancel, tick, start, woke,
    tap: () => { if (tapQ) tapQ.hit(); },
    addPlays: (m) => Object.assign(PLAY, m),
    lines, palLines, _eng: ENG,
    get busy() { return busy; },
    _hero: hero, _props: () => props,
  };
})();
