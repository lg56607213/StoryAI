/* 손으로 직접 하기 — window.Hands. '눌러서 대신 시키는 단추' 대신 아이가 화면의 물건을 손가락으로 잡아 옮기고, 문지르고, 흔든다.
   단짝 방(petroom.js · petneeds.js), 마을의 단짝 장면(buddy.js), 놀이터(playground.js), 일터의 차례 놀이(work.js), 요리(cook.js · play.js) …가 같이 쓴다.
   start(o) 가 장면 위에 투명한 손판을 하나 얹고, 몸짓이 맞을 때마다 o.step(i, info) 를 부른다. n 번 채우면 o.done(). bar 면 안내(tip)도 손판이 직접 띄운다.
     o = { host, n, tip, g: 몸짓 또는 (i) => 몸짓, step, done, progress(i, n), sfx(name) }
   몸짓 g.k
     drag   물건(item)을 at 에서 잡아 to 로 가져간다. via 가 있으면 거기부터 들른다(그릇에서 떠서 입으로). dwell: 대고 있는 동안 그 ms 마다 한 번
     flick  물건을 to 쪽으로 휙 던지거나 굴린다(손을 떼면 날아간다)
     tap    그것을 직접 두드린다. picks 가 있으면 여럿 가운데 아무것이나
     rub    to 를 문지른다(씻기 · 닦기 · 빗기 · 쓰다듬기)
     shake  좌우로 흔든다          swipe  dir 쪽으로 쓱 민다          hold  to 를 꼭 누르고 있는다          press  눌렀다가 떼면 한 번
   자리는 모두 화면(client) 좌표를 돌려주는 함수 () => ({ x, y, r }). 움직이는 것도 따라간다.
   손을 쉬면 손가락이 시범을 다시 보이고, 그때마다 판정이 조금씩 넓어진다. 놓치면 물건이 제자리로 돌아올 뿐 벌은 없다.
   글쇠(Enter · 스페이스)로도 한 번씩 할 수 있다. */
(function () {
  'use strict';
  const VEC = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ez = (k) => k * k * (3 - 2 * k);
  const mk = (cls, html) => { const e = document.createElement('div'); e.className = cls; if (html) e.innerHTML = html; return e; };

  function start(o) {
    const layer = mk('hands');
    layer.tabIndex = 0; layer.setAttribute('role', 'button'); layer.setAttribute('aria-label', o.tip || '');
    const ring = mk('hands-ring', '<svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="46"/><circle class="fg" cx="50" cy="50" r="46" pathLength="100"/></svg>');
    const ghost = mk('hands-item'), echo = mk('hands-item echo'), finger = mk('hands-finger', '👆');
    layer.append(ring, echo, ghost, finger);
    let tip = null;
    if (o.bar) { const [ic, ...w] = (o.tip || '').split(' '); tip = mk('hands-bar', `<div class="hands-tip"><i>${ic}</i><b>${w.join(' ')}</b><span class="hands-dots"></span></div>`); layer.appendChild(tip); }
    o.host.appendChild(layer);
    const n = o.n || 1, sfx = o.sfx || (() => {});
    let i = 0, g = null, dead = false, lock = false, raf = 0, last = 0;
    let pid = null, held = false, loaded = false, back = 0, amt = 0, pick = null, wide = 1, rest = performance.now() + 500, shows = 0, html = '', bitAt = 0;
    const used = new Set();
    const f = { x: 0, y: 0 }, f0 = { x: 0, y: 0, t: 0 }, pos = { x: 0, y: 0 }, from = { x: 0, y: 0 }, ext = { x: 0, y: 0, d: 0 };
    const spot = (fn) => { const p = typeof fn === 'function' ? fn() : fn; return p ? { x: p.x, y: p.y, r: Math.max(46, p.r || 60) * wide, h: p.h } : null; };
    const src = () => (pick || (g.picks ? g.picks.find((q) => !used.has(q)) : null) || g);
    const home = () => spot(src().at || g.at || g.to) || { x: 0, y: 0, r: 60 };
    const goal = () => spot(g.to) || home();
    const itemOf = () => src().item || g.item || null;
    const real = (on) => { (g && g.picks ? g.picks : g ? [g] : []).forEach((q) => { const it = q.item; if (it && it.show) it.show(on || (g.picks && q !== pick) || !it.html); }); };
    /** 이번 차례의 몸짓을 차린다 */
    function round(keep) {
      g = typeof o.g === 'function' ? o.g(i) : o.g;
      amt = 0; loaded = !g.via; pick = null;
      if (!keep) { held = false; back = 0; }
      html = ''; dress();
      if (!g.picks) real(false);
      ghost.classList.toggle('empty', !!g.via && !loaded);
      if (tip) tip.querySelector('.hands-dots').innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k < i ? 'on' : ''}"></i>`).join('');
      if (o.progress) o.progress(i, n);
    }
    function dress() { const it = itemOf(), h = it && it.html ? it.html : ''; if (h === html) return; html = h; ghost.innerHTML = h; echo.innerHTML = h; }
    const sizeOf = () => { const it = itemOf(), hp = home(); return clamp((it && it.size) || hp.h || 80, 62, 190); };
    const put = (el, r, x, y, k) => { el.style.transform = `translate(${x - r.left}px, ${y - r.top}px) translate(-50%, -50%) scale(${k == null ? 1 : k})`; };
    const near = (p, q, extra) => q && dist(p, q) <= q.r + (extra || 0);
    function bits(x, y) {
      if (!g.bits || performance.now() - bitAt < 70) return;
      bitAt = performance.now();
      const r = layer.getBoundingClientRect(), b = mk('hands-bit', g.bits[Math.floor(Math.random() * g.bits.length)]);
      b.style.left = `${x - r.left + (Math.random() - 0.5) * 40}px`; b.style.top = `${y - r.top + (Math.random() - 0.5) * 30}px`;
      layer.appendChild(b); setTimeout(() => b.remove(), 800);
    }
    /** 한 번 해냈다 */
    async function hit(info) {
      if (lock || dead) return;
      lock = true; amt = 0; sfx('tap'); if (navigator.vibrate) { try { navigator.vibrate(14); } catch (e) { /* 무시 */ } }
      if (g.via) ghost.classList.add('empty');
      const stay = g.stay || g.dwell || g.k === 'rub' || g.k === 'shake' || g.k === 'hold';
      if (!stay) { held = false; ghost.classList.add('off'); real(true); }
      ring.classList.add('hit'); setTimeout(() => ring.classList.remove('hit'), 300);
      let ret;
      try { ret = o.step && await o.step(i, Object.assign({ pick: pick || (g.picks ? src() : null) }, info || {})); } catch (e) { stop(); return; }
      if (dead) return;
      if (ret !== 'again') { if (pick) used.add(pick); i++; }
      if (ret === 'done') i = n;
      if (i >= n) { real(true); stop(); if (o.done) o.done(); return; }
      lock = false; ghost.classList.remove('off'); rest = performance.now() - (pid == null ? 0 : -1200);
      round(stay && pid != null && held);
    }
    function down(e) {
      if (pid != null || dead) return;
      e.preventDefault(); e.stopPropagation();
      pid = e.pointerId; try { layer.setPointerCapture(pid); } catch (er) { /* 무시 */ }
      f.x = f0.x = ext.x = e.clientX; f.y = f0.y = ext.y = e.clientY; f0.t = performance.now(); ext.d = 0;
      rest = Infinity; if (lock) return;
      grab();
    }
    function grab() {
      const k = g.k, t = goal();
      if (g.picks) { // 가장 가까운 것을 집는다
        let b = null, bd = 1e9; g.picks.forEach((q) => { if (used.has(q)) return; const s = spot(q.at), d = s ? dist(f, s) - s.r : 1e9; if (d < bd) { bd = d; b = q; } });
        if (!b || bd > 26) return sfx('pop');
        pick = b;
        if (k === 'tap') return hit();
        real(false); dress(); held = true;
      } else if (k === 'tap') { if (near(f, t, 14)) hit(); else miss(); return; }
      else if (k === 'drag' || k === 'flick') { const h = home(); held = near(f, { x: h.x, y: h.y, r: Math.max(h.r, sizeOf() * 0.7) }, 18); if (!held) return miss(); }
      else if (k === 'rub' || k === 'shake') held = near(f, t, 24) || (g.item ? near(f, home(), 24) : false);
      else if (k === 'hold' || k === 'press') { held = near(f, t, 14); if (held && g.down) g.down(); }
      else held = true; // swipe 는 아무 데서나
      if (!held) return miss();
      from.x = pos.x; from.y = pos.y; back = 0; if (g.item || pick) sfx('pop');
      ghost.classList.add('held');
    }
    function miss() { rest = performance.now() - 0; ghost.classList.remove('no'); void ghost.offsetWidth; ghost.classList.add('no'); }
    function move(e) {
      if (e.pointerId !== pid) return;
      const px = f.x, py = f.y; f.x = e.clientX; f.y = e.clientY;
      if (lock) return;
      if (!held) { if (g.k !== 'tap' && !g.picks && (g.k === 'rub' || g.k === 'shake') && near(f, goal(), 10)) { held = true; ghost.classList.add('held'); } return; }
      const d = Math.hypot(f.x - px, f.y - py), k = g.k;
      if (k === 'drag') return over(d);
      if (k === 'rub') { if (!near(f, goal(), 16)) return; amt += d / (g.every || clamp(goal().r * 2.6, 170, 420)); bits(f.x, f.y); if (amt >= 1) hit(); }
      else if (k === 'shake') { // 가장 멀리 간 자리(ext)에서 되돌아오면 한 번 흔든 것
        const q = Math.hypot(f.x - f0.x, f.y - f0.y); if (q > ext.d) { ext.d = q; ext.x = f.x; ext.y = f.y; } else if (ext.d > 20 && Math.hypot(f.x - ext.x, f.y - ext.y) > 14) { f0.x = ext.x; f0.y = ext.y; ext.x = f.x; ext.y = f.y; ext.d = Math.hypot(f.x - f0.x, f.y - f0.y); amt += 1 / (g.every || 3); bits(f.x, f.y); if (amt >= 0.99) hit(); } }
      else if (k === 'swipe') { const q = along(); amt = clamp(q / need(), 0, 1); if (q >= need()) hit({ v: q / Math.max(16, performance.now() - f0.t), dx: f.x - f0.x, dy: f.y - f0.y }); }
      else if (k === 'flick') { const a = home(), t = goal(), len = dist(a, t); if ((f.x - f0.x) * (t.x - a.x) + (f.y - f0.y) * (t.y - a.y) > len * len * 0.55) hit(); }
    }
    const need = () => g.need || clamp(layer.clientWidth * 0.11, 64, 120);
    function along() {
      const x = f.x - f0.x, y = f.y - f0.y, d = g.dir || 'any';
      if (d === 'h') return Math.abs(x); if (d === 'v') return Math.abs(y); if (d === 'any') return Math.hypot(x, y);
      const v = VEC[d]; return x * v[0] + y * v[1];
    }
    /** 물건을 든 손이 어디 위에 있나 */
    function over() {
      const at = (q) => near(f, q) || near(pos, q);
      if (!loaded) { if (at(spot(g.via))) { loaded = true; ghost.classList.remove('empty'); sfx('pop'); ghost.classList.remove('dip'); void ghost.offsetWidth; ghost.classList.add('dip'); if (g.dip) g.dip(); } return; }
      if (!g.dwell && at(goal())) hit();
    }
    function up(e) {
      if (e.pointerId !== pid) return;
      pid = null; ghost.classList.remove('held');
      const was = held, k = g.k;
      if (!lock && was) {
        const quick = e.type !== 'pointercancel';
        if (k === 'flick' && quick) { const a = home(), t = goal(), len = Math.max(1, dist(a, t)), q = ((f.x - f0.x) * (t.x - a.x) + (f.y - f0.y) * (t.y - a.y)) / len; if (q > Math.min(34, len * 0.28)) { rest = performance.now() + 1200; return hit({ v: q / Math.max(16, performance.now() - f0.t) }); } }
        if (k === 'press' && quick) { if (performance.now() - f0.t > (g.ms || 250)) { rest = performance.now() + 1200; return hit(); } if (g.undo) g.undo(); }
        if (k === 'hold' && g.undo) g.undo();
      }
      if (!lock) { back = performance.now(); from.x = pos.x; from.y = pos.y; if (g.picks) { real(true); pick = null; html = ''; dress(); } if (k === 'swipe') amt = 0; }
      if (!lock || !(g.stay || g.dwell)) held = false; else held = false;
      rest = performance.now() + 1300;
    }
    /** 시범을 보이는 손가락의 길(k 0~1) */
    function demo(k) {
      const a = g.hint ? spot(g.hint) : home(), t = goal(), kd = g.k; // hint: 고르는 놀이에서는 답을 보여 주지 않고 그 언저리에서 시작한다
      if (kd === 'drag' || kd === 'flick') {
        const v = g.via && spot(g.via), pts = v ? [a, v, t] : [a, t], m = clamp((k - 0.12) / 0.7, 0, 1) * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(m)), q = ez(m - j);
        return { x: lerp(pts[j].x, pts[j + 1].x, q), y: lerp(pts[j].y, pts[j + 1].y, q) - Math.sin(q * Math.PI) * 14, item: g.hint ? 0 : 1 };
      }
      if (kd === 'rub') { const w = k * Math.PI * 5; return { x: t.x + Math.cos(w) * t.r * 0.45, y: t.y + Math.sin(w * 1.5) * t.r * 0.28, item: 1 }; }
      if (kd === 'shake') return { x: t.x + Math.sin(k * Math.PI * 7) * Math.min(60, t.r * 0.7), y: t.y, item: 1 };
      if (kd === 'swipe') { const d = g.dir || 'right', v = VEC[d === 'h' || d === 'any' ? 'right' : d === 'v' ? 'up' : d], q = ez(clamp((k - 0.15) / 0.55, 0, 1)) * need() * 1.5 - need() * 0.5; return { x: t.x + v[0] * q, y: t.y + v[1] * q }; }
      return { x: t.x, y: t.y + (kd === 'tap' ? Math.abs(Math.sin(k * Math.PI * 3)) * -16 : 0), press: kd !== 'tap' };
    }
    function frame(now) {
      if (dead) return;
      if (!layer.isConnected) return stop(); // 창이 닫혔다
      raf = requestAnimationFrame(frame);
      const dt = Math.min(250, now - (last || now)); last = now;
      const r = layer.getBoundingClientRect(); if (!r.width) return;
      const it = itemOf(), h = home(), t = goal(), sz = it ? sizeOf() : 0;
      // 물건: 쥐고 있으면 손가락을 그대로 따라오고(손가락에 가리지 않게 조금 위), 놓으면 제자리로
      if (held && it) { pos.x = f.x; pos.y = f.y - sz * 0.3; } else {
        const k = back ? clamp((now - back) / 260, 0, 1) : 1; if (k >= 1) back = 0;
        pos.x = lerp(from.x, h.x, ez(k)); pos.y = lerp(from.y, h.y, ez(k));
      }
      ghost.hidden = !it || !it.html || (g.picks && !pick); ghost.style.setProperty('--s', `${sz}px`); echo.style.setProperty('--s', `${sz}px`);
      put(ghost, r, pos.x, pos.y, held ? 1.12 : 1);
      if (held && !lock) {
        if (g.k === 'drag' && g.dwell && loaded) { if (near(f, t) || near(pos, t)) { amt += dt / g.dwell; bits(t.x, t.y); if (amt >= 1) hit(); } else amt = Math.max(0, amt - dt / 900); }
        if (g.k === 'hold') { if (near(f, t, 40)) { amt += dt / (g.ms || 800); if (amt >= 1) hit(); } else amt = 0; }
      } else if (g.k === 'hold' && !held) amt = Math.max(0, amt - dt / 700);
      // 어디로 가져갈지 동그라미. 그릇에서 떠야 하면 그릇부터
      const m = !loaded && held ? spot(g.via) : t, rr = m.r * 2;
      ring.style.width = ring.style.height = `${rr}px`; put(ring, r, m.x, m.y);
      ring.style.setProperty('--p', clamp(amt, 0, 1) * 100); ring.classList.toggle('on', !lock && (held || rest < now) && g.k !== 'swipe' && g.ring !== 0);
      // 시범
      const show = !lock && pid == null && now > rest;
      if (show) {
        const c = g.k === 'drag' && g.via ? 2600 : 1900, tt = now - rest, k = (tt % c) / c, q = demo(k), s = Math.floor(tt / c);
        if (s > shows) { shows = s; wide = Math.min(1.6, wide + 0.07); } // 오래 헤매면 판정을 넓힌다
        const a = Math.min(1, k * 8, (1 - k) * 6);
        finger.style.opacity = a; put(finger, r, q.x + 14, q.y + 34, q.press && k > 0.25 ? 0.86 : 1);
        echo.style.opacity = q.item && it && it.html ? a * 0.6 : 0; put(echo, r, q.x, q.y - sz * 0.1);
      } else { finger.style.opacity = 0; echo.style.opacity = 0; shows = 0; }
    }
    function stop() {
      if (dead) return;
      dead = true; cancelAnimationFrame(raf); real(true); layer.remove(); if (window.Hands.cur === me) window.Hands.cur = null;
    }
    layer.addEventListener('pointerdown', down); layer.addEventListener('pointermove', move);
    layer.addEventListener('pointerup', up); layer.addEventListener('pointercancel', up);
    ['click', 'touchstart', 'touchmove', 'contextmenu'].forEach((k) => layer.addEventListener(k, (e) => { e.stopPropagation(); if (k !== 'click' && e.cancelable) e.preventDefault(); }, { passive: false }));
    layer.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); hit(); } });
    round(); { const h = home(); pos.x = from.x = h.x; pos.y = from.y = h.y; }
    raf = requestAnimationFrame(frame);
    const me = { stop, hit: () => hit(), el: layer, _s: () => ({ i, n, k: g.k, held, lock, at: home(), to: goal(), via: g.via ? spot(g.via) : null, dir: g.dir, dwell: g.dwell, picks: g.picks ? g.picks.filter((q) => !used.has(q)).map((q) => spot(q.at)) : null, need: need() }) };
    window.Hands.cur = me; return me; // cur: 지금 떠 있는 손판(시험용)
  }

  // 빈 숟가락(음식이 담긴 그림 bd_spoon 과 같은 방향) — 그릇에서 뜨면 담긴 그림으로 바뀐다
  const SPOON = '<svg viewBox="0 0 120 80"><path d="M52 47 104 13" stroke="#8a5a34" stroke-width="13" stroke-linecap="round"/><path d="M52 47 104 13" stroke="#b9814f" stroke-width="8" stroke-linecap="round"/><ellipse cx="33" cy="54" rx="28" ry="19" fill="#c9d0d6" stroke="#7d868d" stroke-width="3.5" transform="rotate(-14 33 54)"/><ellipse cx="33" cy="52" rx="20" ry="11" fill="#e9eef1" transform="rotate(-14 33 52)"/></svg>';
  /** 장면마다 물건과 자리를 읽는 법(ad.item · ad.spot)만 알려 주면 짧게 쓸 수 있는 몸짓 말을 만든다
      to · from 은 '입' 같은 이름(ad.spot 이 안다), [x, y], 물건, 또는 함수 */
  function kit(ad) {
    const at = (s) => (typeof s === 'function' && !ad.raw ? s : () => ad.spot(s)); // raw: 자리 함수도 그 장면의 좌표를 돌려준다
    const thing = (p, home) => { const it = Object.assign({}, ad.item(p)); return { item: it, at: home ? at(home) : it.at || at('hand') }; };
    return {
      drag: (p, to, x) => { x = Object.assign({}, x); const v = x.via, h = x.from; delete x.from; const t = thing(p, h); if (x.load) t.item.html = `<span class="load">${t.item.html}</span><span class="bare">${SPOON}</span>`; return Object.assign({ k: 'drag' }, t, { to: at(to) }, x, v ? { via: at(v) } : {}); },
      flick: (p, to, x) => Object.assign({ k: 'flick' }, thing(p), { to: at(to) }, x),
      rub: (to, p, x) => Object.assign({ k: 'rub', to: at(to) }, p ? thing(p) : { at: at(to) }, x),
      shake: (to, p, x) => Object.assign({ k: 'shake', to: at(to) }, p ? thing(p) : { at: at(to) }, x),
      tap: (to, x) => Object.assign({ k: 'tap', to: at(to) }, x),
      hold: (to, ms, x) => Object.assign({ k: 'hold', to: at(to), ms }, x),
      press: (to, x) => Object.assign({ k: 'press', to: at(to) }, x),
      swipe: (dir, to, x) => Object.assign({ k: 'swipe', dir, to: at(to) }, x),
      /** 여럿 가운데 아무것이나: 끌어 옮기거나(to) 두드린다(to 없음) */
      any: (list, to, x) => Object.assign({ k: to ? 'drag' : 'tap', picks: list.map((p) => Object.assign(thing(p), { p })), to: at(to || list[0]) }, x),
    };
  }
  /** DOM 조각의 한 점(fx·fy 는 그 조각의 비율, fr 은 높이에 견준 반지름) */
  const zone = (el, fx, fy, fr) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width * (fx == null ? 0.5 : fx), y: r.top + r.height * (fy == null ? 0.5 : fy), r: r.height * (fr == null ? 0.4 : fr), h: r.height }; };
  const emo = (t) => `<span class="hands-emo">${t}</span>`, img = (s) => `<img src="${s}" alt="" draggable="false">`;
  /** 창에 내 캐릭터(who)와 물건 하나를 크게 띄우고 손으로 한다(손 씻기 · 이 닦기 · 밥 먹기 …). C 는 마을의 도구 묶음, g(G, me, it) 가 몸짓
        o = { title, text, who: 그림 주소, thing: 그림글자 또는 <img>, tip, n, g, step(i, box) } */
  function onMe(C, o, done) {
    C.overlay(`<h2>${o.title}</h2>${o.text ? `<p>${o.text}</p>` : ''}<div class="hands-me">${o.who ? `<img class="hm-who" src="${o.who}" alt="" draggable="false">` : `<b class="hm-who">${o.emoji || '🧒'}</b>`}<i>${o.thing}</i></div>`);
    const box = document.querySelector('#town .hands-me'), who = box.querySelector('.hm-who'), it = box.querySelector('i');
    const me = (fy, fr, fx) => () => zone(who, fx || 0.5, fy, fr), at = () => zone(it, 0.5, 0.5, 0.6);
    const G = kit({ item: (p) => ({ html: /^</.test(p) ? p : emo(p), size: 84, show: (on) => { it.style.opacity = on ? 1 : 0; } }), spot: (q) => q });
    return start({ host: box, bar: 1, n: o.n || 3, tip: o.tip, g: (i) => o.g(G, me, at, i), sfx: (k) => C.sfx(k), step: (i) => (o.step ? o.step(i, box) : null), done: () => C.later(450, () => { if (!box.isConnected) return; C.closeOverlay(); done(); }) });
  }
  window.Hands = { start, kit, zone, emo, img, onMe };
})();
