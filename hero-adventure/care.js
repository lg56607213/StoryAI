/* 씻기와 먹기 — window.Care. 손 · 몸 · 얼굴이 화면 가득 커지고, 아이가 직접 문지르고 헹구고 떠먹는다(이 닦기 teeth.js 와 같은 방식).
   맞혀야 하는 동그라미는 없다. 더러운 곳 · 남은 거품 · 남은 밥이 그대로 보여서 아이가 눈으로 보고 찾는다. 틀림도 시간 제한도 없다. 쉬면 손가락이 할 일을 짚어 준다.
   hands(o)  손 씻기: 비누로 흙과 세균 문지르기 → 수도꼭지 돌리기 → 물줄기 밑에서 헹구기 → 수건으로 물기 닦기
   wash(o)   몸 씻기: 스펀지로 흙 문지르기 → 샤워기로 거품 씻어 내리기 → 수건으로 물기 닦기
   eat(o)    먹기: 그릇에서 떠서 입으로 → 톡톡 꼭꼭 씹기 → 입가 닦기.  bottle(o) 젖병을 입에 대고 있으면 우유가 줄어든다
   craft.js 가 stage(화면 틀)와 kit(함께 쓰는 그림)을 빌려 쓴다(농장 · 불 끄기 · 미용실).
   o = { host, src: 그림, kind: 'hero' 또는 단짝 종류, food: { src, icon }, fork, n: 몇 입, me: 내가 먹는가, quick, sfx, say, done, close }  → { stop, hit, el } */
(function () {
  'use strict';
  const VW = 1280, VH = 720, TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), near = (a, b, r) => Math.hypot(a.x - b.x, a.y - b.y) < r;
  const SAY = {
    hSoap: '비누로 손을 쓱쓱 문질러요!', hHalf: '손가락 사이랑 손톱 밑도 뽀득뽀득!', hTap: '수도꼭지를 빙글 돌려요.', hRinse: '손을 물줄기 밑으로 가져가 헹궈요!', hDry: '수건으로 물기를 쓱쓱 닦아요.', hEnd: '손이 뽀득뽀득 깨끗해요!',
    wSoap: '스펀지로 흙 묻은 곳을 문질러요!', wHalf: '거품이 몽글몽글! 남은 흙을 찾아봐요.', wRinse: '샤워기를 움직여 거품을 씻어 내려요!', wDry: '수건으로 물방울을 쓱쓱 닦아요.', wEnd: '온몸이 반짝반짝해요!',
    eScoop: '그릇에서 한 입 떠요!', eFork: '포크로 콕 찍어요!', eMouth: '아~ 하고 입으로 가져가요.', eChew: '톡톡! 꼭꼭 씹어요.', eWipe: '입가에 묻은 것을 닦아요.', eEnd: '냠냠, 잘 먹었습니다!',
    bMilk: '젖병을 입에 대고 그대로 있어요.', bEnd: '꿀꺽꿀꺽, 다 먹었어요!', cMilk: '컵을 입에 대고 그대로 있어요.', cEnd: '꿀꺽꿀꺽, 다 마셨어요!',
  };
  const SKIN = { hero: ['#fcd9bd', '#c98a68'], byeol: ['#fbf3f2', '#c9a3b0'], buri: ['#98d8b8', '#4f8a72'], kkamnyang: ['#a79c92', '#5c514a'], pado: ['#8ccdf3', '#4484ad'], choco: ['#f6d3ab', '#9a6a45'] };
  // 그림마다 입이 있는 자리(너비 · 높이의 비율)
  const MOUTH = {
    pet_byeol_1: [0.22, 0.575], pet_byeol_2: [0.605, 0.455], pet_byeol_3: [0.605, 0.455], pet_byeol_4: [0.16, 0.33], pet_buri_1: [0.73, 0.43], pet_buri_2: [0.66, 0.412], pet_buri_3: [0.62, 0.39], pet_buri_4: [0.3, 0.35],
    pet_kkamnyang_1: [0.35, 0.45], pet_kkamnyang_2: [0.31, 0.41], pet_kkamnyang_3: [0.49, 0.43], pet_kkamnyang_4: [0.43, 0.445], pet_pado_1: [0.15, 0.57], pet_pado_2: [0.71, 0.3], pet_pado_3: [0.68, 0.33], pet_pado_4: [0.08, 0.205],
    pet_choco_1: [0.4, 0.545], pet_choco_2: [0.715, 0.385], pet_choco_3: [0.59, 0.335], pet_choco_4: [0.695, 0.325], npc_byeol: [0.605, 0.445], npc_buri: [0.625, 0.412], npc_kkamnyang: [0.38, 0.45], npc_pado: [0.67, 0.35], npc_choco: [0.59, 0.335],
    hero_down_0: [0.5, 0.437], hero_suit_rabbit: [0.5, 0.46], hero_suit_dino: [0.44, 0.457], hero_suit_knight: [0.44, 0.45], hero_suit_space: [0.5, 0.45],
  };
  // 낱개로 떠지지 않는 음식(죽 · 밥 · 수프): 그릇에 담긴 모습과 숟가락에 뜬 한 입을 이 색으로 그린다 [색, 테두리, 고명]
  const SOFT = { porridge: ['#fbe9bd', '#d8b56a', '#f29b38'], rice: ['#ffffff', '#c9d3dc', '#5d4a3a'], meal_soup: ['#f5a04c', '#c46f1e', '#ffd9a0'], meal_mushsoup: ['#ead9b6', '#b99a66', '#9a6a3c'], meal_bibim: ['#ffffff', '#c9d3dc', '#5fae4a'], jam: ['#e5475f', '#a8203a', '#ff9aa8'], honey: ['#f7b733', '#c07f12', '#ffe39a'] };
  let cur = null;

  /** 화면 틀: 그림판 · 뒤로 · 진행 막대 · 안내 글 · 거품 · 물방울 · 반짝이 · 시범 손가락. make(S) 가 장면을 준다: { bg, start, down, move, up, hit, update(dt), draw(ctx), bar() } */
  function stage(o, label, icon, make) {
    if (cur) cur.stop();
    const sfx = o.sfx || (() => {}), say = o.say || (() => {}), el = document.createElement('div');
    el.className = 'teeth care'; el.tabIndex = 0; el.setAttribute('role', 'group'); el.setAttribute('aria-label', label);
    el.innerHTML = `<canvas></canvas><button class="round-btn teeth-back" aria-label="그만하고 돌아가기">←</button><div class="teeth-bar" aria-hidden="true"><i>${icon}</i><span><b></b></span><i>✨</i></div><p class="teeth-tip" aria-live="polite" hidden></p>`;
    const cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), tipEl = el.querySelector('.teeth-tip'), barEl = el.querySelector('.teeth-bar b');
    o.host.appendChild(el);
    let dead = false, raf = 0, last = 0, pid = null, k = 1, ox = 0, oy = 0, W = 1, H = 1, dpr = 1; const snd = {}; let waits = [];
    const S = {
      t: 0, at: 0, idle: 0, phase: '', p: { x: 0, y: 0 }, hold: false, foam: [], bits: [], stars: [], ctx, sfx, say, o, get dead() { return dead; }, get W() { return W; }, get view() { return { x0: -ox / k, x1: (W - ox) / k, y0: -oy / k, y1: (H - oy) / k }; },
      go(n, line) { S.phase = n; S.at = S.t; S.idle = 0; S.tip(line); },
      tip(line) { if (line) { tipEl.textContent = line; say(line); } tipEl.hidden = !line; },
      tick(n, ms) { const t = performance.now(); if (t - (snd[n] || 0) > ms) { snd[n] = t; sfx(n); } },
      later(ms, f) { const id = setTimeout(() => { if (!dead) f(); }, ms); waits.push(id); },
      bubble(x, y, R, max) { S.foam.push({ x, y, r: 0, R, s: Math.random() * 9 }); if (S.foam.length > (max || 240)) S.foam.shift(); },
      drop(x, y, c, vx, vy, r) { S.bits.push({ x, y, c, vx, vy, r: r || rnd(5, 13), t: 0 }); },
      twinkle(x, y, s, wait) { S.stars.push({ x, y, s, t: -(wait || 0) }); },
      finger(x, y, a) { ctx.save(); ctx.globalAlpha = a; ctx.font = '92px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText('👆', x + 14, y); ctx.restore(); },
      emoji(t, x, y, s) { ctx.save(); ctx.font = `${s}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText(t, x, y); ctx.restore(); },
      get hint() { return S.idle > 1.4 ? clamp((S.idle - 1.4) * 2, 0, 1) : 0; },
      bubbles() { S.foam.forEach((b) => { const x = b.x + Math.sin(S.t * 2.4 + b.s) * 2, y = b.y + Math.cos(S.t * 2 + b.s) * 2; ctx.beginPath(); ctx.arc(x, y, b.r, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fill(); ctx.strokeStyle = 'rgba(150,200,226,.75)'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.beginPath(); ctx.arc(x - b.r * 0.3, y - b.r * 0.35, b.r * 0.22, 0, TAU); ctx.fillStyle = '#d8f0fb'; ctx.fill(); }); },
      finish() { if (dead) return; stop(); if (o.done) o.done(); },
    };
    const sc = make(S);
    el.style.background = sc.bg || '#dff3fb';
    const fit = () => { W = el.clientWidth; H = el.clientHeight; if (!W || !H) return; dpr = Math.min(window.devicePixelRatio || 1, 2); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); k = Math.min(W / VW, H / VH); ox = (W - VW * k) / 2; oy = (H - VH * k) / 2; };
    const vp = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left - ox) / k, y: (e.clientY - r.top - oy) / k }; };
    function down(e) { if (pid != null || dead) return; e.preventDefault(); e.stopPropagation(); pid = e.pointerId; try { cv.setPointerCapture(pid); } catch (er) { /* 괜찮다 */ } S.p = vp(e); S.hold = true; S.idle = 0; if (sc.down) sc.down(S.p); }
    function move(e) { if (e.pointerId !== pid) return; const a = S.p, b = vp(e); S.p = b; S.idle = 0; const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / 40)); for (let i = 1; i <= n && !dead; i++) { const q = { x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n }; if (sc.move) sc.move(q, d / n, (b.x - a.x) / n, (b.y - a.y) / n); } }
    function up(e) { if (e.pointerId !== pid) return; pid = null; S.hold = false; if (sc.up) sc.up(); }
    function stop() { if (dead) return; dead = true; cancelAnimationFrame(raf); waits.forEach(clearTimeout); waits = []; window.removeEventListener('resize', fit); el.remove(); if (cur === me) cur = null; }
    const quit = () => { if (dead) return; stop(); if (o.close) o.close(); };
    function star(x, y, r) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.24 : r; ctx.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } ctx.closePath(); ctx.fill(); }
    function frame(now) {
      if (dead) return; if (!el.isConnected || !el.clientWidth) return quit();
      raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      if (el.clientWidth !== W || el.clientHeight !== H) fit();
      S.t += dt; if (!S.hold) S.idle += dt; sc.update(dt, S.t - S.at); if (dead) return;
      S.foam.forEach((b) => { b.r += (b.R - b.r) * Math.min(1, dt * 9); });
      for (let i = S.bits.length - 1; i >= 0; i--) { const b = S.bits[i]; b.t += dt; b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.t > 1 || b.y > VH + 200) S.bits.splice(i, 1); }
      for (let i = S.stars.length - 1; i >= 0; i--) { S.stars[i].t += dt; if (S.stars[i].t > 0.8) S.stars.splice(i, 1); }
      barEl.style.width = `${Math.round(clamp(sc.bar(), 0, 1) * 100)}%`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.setTransform(dpr * k, 0, 0, dpr * k, ox * dpr, oy * dpr);
      sc.draw(ctx);
      S.bits.forEach((b) => { ctx.globalAlpha = clamp(1.3 - b.t, 0, 1); ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill(); }); ctx.globalAlpha = 1;
      S.stars.forEach((s) => { if (s.t < 0) return; const q = Math.sin(s.t / 0.8 * Math.PI) * s.s; ctx.fillStyle = '#fff'; star(s.x, s.y, q * 1.25); ctx.fillStyle = '#ffd54a'; star(s.x, s.y, q); });
      if (sc.over) sc.over(ctx);
    }
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    ['click', 'pointerdown', 'pointerup', 'touchstart', 'touchmove', 'contextmenu'].forEach((n) => el.addEventListener(n, (e) => { e.stopPropagation(); if (/touchmove|contextmenu/.test(n) && e.cancelable) e.preventDefault(); }, { passive: false }));
    el.querySelector('.teeth-back').addEventListener('click', () => { sfx('tap'); quit(); });
    const hit = () => { S.idle = 0; if (sc.hit) sc.hit(); };
    el.addEventListener('keydown', (e) => { if (e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); hit(); } });
    window.addEventListener('resize', fit); fit();
    const me = cur = { stop, hit, el, _s: () => Object.assign({ phase: S.phase, k, ox, oy, foam: S.foam, bar: sc.bar() }, sc.dbg ? sc.dbg() : {}) };
    sc.start(); raf = requestAnimationFrame(frame);
    return me;
  }

  // ── 함께 쓰는 그림 ──
  const pic = (src) => { const im = new Image(); if (src) im.src = src; return im; };
  const ok = (im) => im && im.complete && im.naturalWidth > 0;
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function tiles(c, v, base, line) { c.fillStyle = base; c.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0); c.strokeStyle = line; c.lineWidth = 4; c.beginPath(); for (let x = Math.floor(v.x0 / 110) * 110; x < v.x1; x += 110) { c.moveTo(x, v.y0); c.lineTo(x, v.y1); } for (let y = Math.floor(v.y0 / 110) * 110; y < v.y1; y += 110) { c.moveTo(v.x0, y); c.lineTo(v.x1, y); } c.stroke(); }
  /** 흙 얼룩. 셋에 하나는 세균(문지르면 사라진다) */
  function mud(c, q, t) {
    c.save(); c.globalAlpha = Math.min(1, q.dirt * 1.2); c.translate(q.x, q.y);
    if (q.germ) {
      const r = q.r * (0.72 + 0.28 * q.dirt); c.rotate(Math.sin(t * 3 + q.seed) * 0.18); c.fillStyle = '#8fc84a'; c.strokeStyle = '#4d7a22'; c.lineWidth = 5; c.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU, d = r * (i % 2 ? 1.14 : 0.86); c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#fff'; [-1, 1].forEach((s) => { c.beginPath(); c.arc(s * r * 0.34, -r * 0.14, r * 0.25, 0, TAU); c.fill(); }); c.fillStyle = '#2b3a12'; [-1, 1].forEach((s) => { c.beginPath(); c.arc(s * r * 0.34, -r * 0.1, r * 0.12, 0, TAU); c.fill(); }); c.strokeStyle = '#2b3a12'; c.lineWidth = 4; c.beginPath(); c.arc(0, r * 0.42, r * 0.22, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    } else { c.rotate(q.seed); [[0, 0, 1, 0.72], [0.62, 0.3, 0.5, 0.4], [-0.66, -0.2, 0.46, 0.5], [0.2, -0.62, 0.34, 0.3]].forEach((e, i) => { c.fillStyle = i ? '#9a6a3c' : '#855a30'; c.beginPath(); c.ellipse(e[0] * q.r, e[1] * q.r, e[2] * q.r, e[3] * q.r, 0.3 * i, 0, TAU); c.fill(); }); }
    c.restore();
  }
  function wetDrop(c, q) { if (!q.wet) return; c.save(); c.globalAlpha = Math.min(1, q.wet * 1.3); c.translate(q.x, q.y); c.beginPath(); c.moveTo(0, -q.r * 1.5); c.bezierCurveTo(q.r * 1.1, -q.r * 0.1, q.r, q.r, 0, q.r); c.bezierCurveTo(-q.r, q.r, -q.r * 1.1, -q.r * 0.1, 0, -q.r * 1.5); c.fillStyle = 'rgba(110,195,242,.92)'; c.fill(); c.strokeStyle = 'rgba(50,130,185,.8)'; c.lineWidth = 3; c.stroke(); c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.ellipse(-q.r * 0.34, 0, q.r * 0.18, q.r * 0.34, 0.3, 0, TAU); c.fill(); c.restore(); }
  function towel(c, x, y, a) { c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(-0.12); c.fillStyle = '#ff9fb6'; c.strokeStyle = '#c9607e'; c.lineWidth = 6; rr(c, -95, -62, 190, 138, 24); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.fillRect(-92, 26, 184, 14); c.fillRect(-92, 48, 184, 6); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-60, -36); c.quadraticCurveTo(-20, -20, 40, -38); c.moveTo(-50, -8); c.quadraticCurveTo(0, 8, 56, -10); c.stroke(); c.restore(); }
  /** 얼룩(또는 물방울)을 문지른다. 하나라도 닿았으면 true. 다 지워지면 pop */
  function rub(list, key, q, d, need, reach, pop) { let on = false; list.forEach((m) => { if (Math.hypot(m.x - q.x, m.y - q.y) > m.r + reach) return; on = true; if (!m[key]) return; m[key] = Math.max(0, m[key] - d / need); if (m[key] < 0.08) { m[key] = 0; pop(m); } }); return on; }
  const done01 = (list, key) => (list.length ? 1 - list.reduce((n, m) => n + m[key], 0) / list.length : 1);
  const most = (list, key) => list.filter((m) => m[key]).sort((a, b) => b[key] - a[key])[0];

  // ── 손 씻기 ──
  const FING = [[-66, 6, -98, -118, 50], [-23, -16, -33, -176, 54], [24, -18, 34, -168, 54], [66, 4, 94, -104, 48], [-62, 96, -152, 34, 54]]; // 손가락: 뿌리 → 끝, 굵기(마지막은 엄지)
  function hands(o) {
    return stage(o, '손 씻기', '👐', (S) => {
      const sk = SKIN[o.kind] || SKIN.hero, need = o.quick ? 80 : 130, HX = [-205, 205], pos = { x: 640, y: 430 }, rest = { soap: { x: 1120, y: 560 }, towel: { x: 1110, y: 540 } };
      const spots = [], drops = []; let tap = 0, flow = 0, half = false, scrub = 0, foam0 = 1, hand = { x: 1120, y: 560 };
      HX.forEach((hx, h) => { const s = h ? -1 : 1, at = (x, y) => ({ x: hx + x * s * -1, y }); // 두 손은 엄지가 안쪽을 본다
        FING.forEach((f, i) => { const q = at(f[2], f[3]); spots.push({ x: q.x, y: q.y + 12, r: 27, dirt: 1, seed: i * 1.7 + h, germ: (i + h) % 3 === 1 }); });
        [[0, 60, 44, 0], [34, 140, 34, 1], [-2, -6, 24, 0]].forEach((f, i) => { const q = at(f[0], f[1]); spots.push({ x: q.x, y: q.y, r: f[2], dirt: 1, seed: i * 2.3 + h, germ: !!f[3] }); });
        [[-60, -80], [0, -90], [60, -50], [-20, 40], [44, 92], [-40, 130]].forEach((f) => { const q = at(f[0], f[1]); drops.push({ x: q.x, y: q.y, r: 19, wet: 0 }); }); });
      const rel = (q) => ({ x: q.x - pos.x, y: q.y - pos.y });
      const inHand = (q) => HX.some((hx, h) => { const s = h ? 1 : -1, x = (q.x - hx) * s, y = q.y; return (Math.abs(x) < 118 && y > -40 && y < 210) || FING.some((f) => { const vx = f[2] - f[0], vy = f[3] - f[1], u = clamp(((x - f[0]) * vx + (y - f[1]) * vy) / (vx * vx + vy * vy), 0, 1); return Math.hypot(x - f[0] - vx * u, y - f[1] - vy * u) < f[4] / 2 + 10; }); });
      function soap(q, d) {
        const r = rel(q); rub(spots, 'dirt', r, d, need, 46, (m) => { S.sfx('letter'); S.twinkle(m.x + pos.x, m.y + pos.y, 34); });
        if (inHand(r)) { S.tick('foot', 130); scrub += d; while (scrub > 20) { scrub -= 20; const b = { x: r.x + rnd(-58, 58), y: r.y + rnd(-50, 50) }; if (inHand(b)) S.bubble(b.x, b.y, rnd(12, 30)); } }
        const c = done01(spots, 'dirt'); if (!half && c > 0.5) { half = true; S.tip(SAY.hHalf); }
        if (c >= 1) { S.sfx('good'); S.go('wait'); S.later(700, () => S.go('tap', SAY.hTap)); }
      }
      function turn(d) { tap = Math.min(1, tap + d / 260); S.tick('pop', 150); if (tap >= 1) { S.sfx('whoosh'); foam0 = Math.max(1, S.foam.length); S.go('rinse', SAY.hRinse); } }
      function rinseEnd() { S.foam.length = 0; drops.forEach((q) => { q.wet = 1; }); S.sfx('good'); S.go('off'); S.later(800, () => S.go('dry', SAY.hDry)); }
      function dry(q, d) { if (rub(drops, 'wet', rel(q), d, o.quick ? 50 : 80, 76, (m) => { S.sfx('pop'); S.twinkle(m.x + pos.x, m.y + pos.y, 26); })) S.tick('foot', 150); if (done01(drops, 'wet') >= 1) { S.sfx('fanfare'); S.go('end', SAY.hEnd); spots.forEach((m, i) => S.twinkle(m.x + pos.x, m.y + pos.y, 34, i * 0.06)); } }
      const SP = { x: 640, y: 150 }, KN = { x: 820, y: 74 }; // 물이 나오는 곳 · 손잡이
      function drawHand(c, hx, s) {
        c.save(); c.translate(pos.x + hx, pos.y); c.scale(-s, 1); c.lineCap = 'round'; c.lineJoin = 'round';
        const body = (w) => { c.lineWidth = w; FING.forEach((f) => { c.lineWidth = f[4] + w; c.beginPath(); c.moveTo(f[0], f[1]); c.lineTo(f[2], f[3]); c.stroke(); }); rr(c, -94 - w / 2, -24 - w / 2, 188 + w, 226 + w, 66); c.fill(); rr(c, -66 - w / 2, 150, 132 + w, 620, 10); c.fill(); };
        c.strokeStyle = c.fillStyle = sk[1]; body(12); c.strokeStyle = c.fillStyle = sk[0]; body(0);
        c.strokeStyle = sk[1]; c.globalAlpha = 0.45; c.lineWidth = 5; c.beginPath(); c.moveTo(-52, 60); c.quadraticCurveTo(0, 30, 56, 62); c.moveTo(-46, 96); c.quadraticCurveTo(6, 74, 50, 112); c.stroke(); c.globalAlpha = 1;
        if (o.kind === 'hero' || !o.kind) { c.fillStyle = '#2f7fe0'; c.strokeStyle = '#1c4f96'; c.lineWidth = 7; rr(c, -92, 236, 184, 600, 20); c.fill(); c.stroke(); c.fillStyle = '#ffd54a'; c.fillRect(-88, 250, 176, 18); }
        c.restore();
      }
      const water = (c, x, y0, y1, w) => { const g = c.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, 'rgba(120,200,245,.85)'); g.addColorStop(0.5, 'rgba(215,242,255,.92)'); g.addColorStop(1, 'rgba(120,200,245,.85)'); c.fillStyle = g; c.beginPath(); c.moveTo(x - w * 0.8, y0); for (let i = 0; i <= 8; i++) c.lineTo(x - w + Math.sin(S.t * 14 + i) * 4, y0 + (y1 - y0) * i / 8); for (let i = 8; i >= 0; i--) c.lineTo(x + w + Math.sin(S.t * 13 + i * 1.3) * 4, y0 + (y1 - y0) * i / 8); c.closePath(); c.fill(); };
      const follow = (tg, dt) => { const f = S.hold ? 1 - Math.pow(0.000001, dt) : 1 - Math.pow(0.004, dt); hand.x += (tg.x - hand.x) * f; hand.y += (tg.y - hand.y) * f; };
      return {
        bg: '#cfeaf5', start: () => S.go('soap', SAY.hSoap), dbg: () => ({ spots: spots.map((m) => ({ x: m.x + pos.x, y: m.y + pos.y, v: m.dirt })), drops: drops.map((m) => ({ x: m.x + pos.x, y: m.y + pos.y, v: m.wet })), tap, pos }),
        down(q) { if (S.phase === 'soap') hand = { x: q.x, y: q.y }; if (S.phase === 'end') S.twinkle(q.x, q.y, 50); },
        move(q, d, dx, dy) { const ph = S.phase; if (ph === 'soap') soap(q, d); else if (ph === 'tap') { if (near(q, KN, 190)) turn(d); } else if (ph === 'rinse') { pos.x = clamp(pos.x + dx, 280, 1000); pos.y = clamp(pos.y + dy, 400, 500); } else if (ph === 'dry') dry(q, d); },
        hit() { const ph = S.phase; if (ph === 'soap') spots.filter((m) => m.dirt).slice(0, 2).forEach((m) => { for (let i = 0; i < 9 && m.dirt && S.phase === 'soap'; i++) soap({ x: m.x + pos.x, y: m.y + pos.y }, 30); }); else if (ph === 'tap') turn(140); else if (ph === 'rinse') { S.foam.splice(0, Math.ceil(foam0 / 3)); } else if (ph === 'dry') drops.filter((m) => m.wet).slice(0, 3).forEach((m) => { for (let i = 0; i < 5 && m.wet && S.phase === 'dry'; i++) dry({ x: m.x + pos.x, y: m.y + pos.y }, 30); }); },
        update(dt, since) {
          const ph = S.phase; flow = clamp(flow + (ph === 'rinse' ? dt * 4 : -dt * 5), 0, 1);
          if (ph === 'soap') follow(S.hold ? S.p : rest.soap, dt); else if (ph === 'dry') follow(S.hold ? S.p : rest.towel, dt);
          if (ph === 'tap' || ph === 'wait') pos.y += (500 - pos.y) * Math.min(1, dt * 5);
          if (ph === 'off' || ph === 'dry') { pos.x += (640 - pos.x) * Math.min(1, dt * 5); pos.y += (430 - pos.y) * Math.min(1, dt * 5); tap = Math.max(0, tap - dt * 2); }
          if (ph === 'rinse' && flow > 0.6) { // 물줄기에 닿은 거품만 씻긴다
            const x = SP.x - pos.x; let n = 0; for (let i = S.foam.length - 1; i >= 0 && n < 9; i--) { const b = S.foam[i]; if (Math.abs(b.x - x) < 112 && Math.random() < dt * 9) { S.foam.splice(i, 1); n++; S.drop(b.x + pos.x, b.y + pos.y, 'rgba(255,255,255,.95)', rnd(-60, 60), rnd(60, 220), b.r * 0.6); } }
            if (Math.random() < 0.7) S.drop(SP.x + rnd(-40, 40), pos.y - 60 + rnd(-60, 60), 'rgba(150,215,250,.9)', rnd(-210, 210), rnd(-180, -40)); S.tick('pop', 260);
            if (S.foam.length <= Math.max(3, foam0 * 0.06)) rinseEnd();
          }
          if (ph === 'end' && since > 2.2) S.finish();
        },
        bar: () => ({ soap: done01(spots, 'dirt') * 0.45, wait: 0.45, tap: 0.45 + tap * 0.08, rinse: 0.53 + (1 - S.foam.length / foam0) * 0.25, off: 0.78, dry: 0.78 + done01(drops, 'wet') * 0.22 }[S.phase] ?? 1),
        draw(c) {
          const v = S.view; tiles(c, v, '#d9f0f8', '#c3e3ef');
          c.fillStyle = '#f7fbfd'; c.strokeStyle = '#a9c6d3'; c.lineWidth = 8; c.beginPath(); c.ellipse(640, 720, 760, 190, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#dcebf2'; c.beginPath(); c.ellipse(640, 742, 660, 150, 0, 0, TAU); c.fill();
          if (flow > 0.02) water(c, SP.x, SP.y, SP.y + (720 - SP.y) * flow, 42 * flow + 4);
          // 수도꼭지
          c.lineCap = 'round'; c.strokeStyle = '#7f98a8'; c.lineWidth = 74; c.beginPath(); c.moveTo(820, v.y0 - 40); c.lineTo(820, 74); c.lineTo(660, 74); c.quadraticCurveTo(640, 74, 640, 112); c.stroke(); c.strokeStyle = '#c9d8e2'; c.lineWidth = 58; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 10; c.beginPath(); c.moveTo(800, 60); c.lineTo(664, 60); c.stroke();
          c.fillStyle = '#7f98a8'; rr(c, 594, 124, 92, 26, 10); c.fill();
          c.save(); c.translate(KN.x, KN.y); c.rotate(tap * Math.PI * 1.5); c.strokeStyle = '#a8412f'; c.lineWidth = 40; c.beginPath(); c.moveTo(-62, 0); c.lineTo(62, 0); c.moveTo(0, -62); c.lineTo(0, 62); c.stroke(); c.strokeStyle = '#ff7a5c'; c.lineWidth = 28; c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.fill(); c.restore();
          HX.forEach((hx, h) => drawHand(c, hx, h ? -1 : 1));
          c.save(); c.translate(pos.x, pos.y); spots.forEach((m) => { if (m.dirt) mud(c, m, S.t); }); S.bubbles(); drops.forEach((m) => wetDrop(c, m)); c.restore();
          if (flow > 0.5) { c.save(); c.globalAlpha = 0.5; water(c, SP.x, SP.y, pos.y + 40, 36); c.restore(); }
        },
        over(c) {
          const a = S.hint, w = Math.sin(S.t * 7) * 44, ph = S.phase;
          if (ph === 'soap') { const m = a && most(spots, 'dirt'), x = m ? m.x + pos.x + w : hand.x, y = m ? m.y + pos.y : hand.y; c.save(); c.translate(x, y); c.rotate(-0.2); c.globalAlpha = m ? a : 1; c.fillStyle = '#ffd9e6'; c.strokeStyle = '#d98aa6'; c.lineWidth = 6; rr(c, -74, -46, 148, 92, 38); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.75)'; rr(c, -48, -32, 70, 16, 8); c.fill(); c.restore(); if (m) S.finger(x, y + 20, a); }
          else if (ph === 'tap') { c.save(); c.globalAlpha = 0.5 + Math.sin(S.t * 5) * 0.3; c.strokeStyle = '#ff7a5c'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.arc(KN.x, KN.y, 118, 0.1, 1.5); c.stroke(); c.fillStyle = '#ff7a5c'; c.beginPath(); const e = 1.5; c.translate(KN.x + Math.cos(e) * 118, KN.y + Math.sin(e) * 118); c.rotate(e + Math.PI / 2); c.moveTo(30, 0); c.lineTo(-8, -24); c.lineTo(-8, 24); c.fill(); c.restore(); if (a) S.finger(KN.x + Math.cos(S.t * 3) * 74, KN.y + Math.sin(S.t * 3) * 74, a); }
          else if (ph === 'rinse' && a) S.finger(pos.x + Math.sin(S.t * 2.6) * 220, pos.y + 60, a);
          else if (ph === 'dry') { const m = a && most(drops, 'wet'); const x = m ? m.x + pos.x + w : hand.x, y = m ? m.y + pos.y : hand.y; towel(c, x, y, m ? a : 1); if (m) S.finger(x, y + 30, a); }
        },
      };
    });
  }

  // ── 몸 씻기 ──
  /** o.hair = { H, top, inside(u, v), lines, back(c, v), front(c, S), cut } 를 주면 몸 대신 머리를 감긴다(craft.js) */
  function wash(o) {
    const hr = o.hair, LN = Object.assign({}, SAY, hr ? hr.lines : null);
    return stage(o, hr ? '머리 감기기' : '몸 씻기', hr ? '🧴' : '🛁', (S) => {
      const im = pic(o.src), TOP = hr ? hr.top : 46, need = o.quick ? 110 : 170, buf = document.createElement('canvas'); let H = 590, spots = [], drops = [], box = null, half = false, scrub = 0, foam0 = 1, hand = { x: 1090, y: 380 }, mask = null;
      const rest = { soap: { x: 1090, y: 380 }, rinse: { x: 1040, y: 150 }, dry: { x: 1090, y: 380 } };
      const inBody = (x, y) => { if (!box) return false; const u = (x - box.x) / box.w, v = (y - box.y) / box.h; if (u < 0 || v < 0 || u >= 1 || v >= 1 || (hr && !hr.inside(u, v))) return false; return mask ? mask.d[(Math.floor(v * mask.h) * mask.w + Math.floor(u * mask.w)) * 4 + 3] > 128 : Math.abs(u - 0.5) < 0.33; };
      function setup() { // 그림에서 살이 있는 곳을 찾아 흙을 묻힌다
        if (hr) H = hr.H; else if (im.naturalWidth / im.naturalHeight < 0.8) H = 800; // 서 있는 모습은 크게 그리고 다리는 욕조에 잠긴다
        const q = H / im.naturalHeight, w = Math.min(im.naturalWidth * q, 760); box = { w, h: H, x: 640 - w / 2, y: TOP }; buf.width = Math.ceil(w); buf.height = H;
        try { const c = document.createElement('canvas'); c.width = 64; c.height = Math.max(8, Math.round(64 * H / w)); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, c.width, c.height); mask = { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data }; } catch (e) { mask = null; }
        const pts = []; for (let y = TOP + 50; y < 560; y += 22) for (let x = box.x + 20; x < box.x + w - 20; x += 22) if (inBody(x, y) && inBody(x - 22, y) && inBody(x + 22, y) && inBody(x, y + 20) && inBody(x, y - 20)) pts.push({ x, y });
        const spread = (n) => { const l = []; for (let i = 0; i < n && pts.length; i++) { let b = pts[(i * 37) % pts.length], bd = -1; if (l.length) pts.forEach((p) => { const d = Math.min(...l.map((z) => Math.hypot(z.x - p.x, z.y - p.y))); if (d > bd) { bd = d; b = p; } }); l.push(b); } return l; };
        spots = spread(o.quick ? 7 : 10).map((p, i) => ({ x: p.x, y: p.y, r: 30 + (i * 7) % 14, dirt: 1, seed: i * 1.3, germ: i % 4 === 2 })); drops = spread(9).map((p) => ({ x: p.x + 8, y: p.y, r: 19, wet: 0 }));
      }
      function soap(q, d) {
        rub(spots, 'dirt', q, d, need, 56, (m) => { S.sfx('letter'); S.twinkle(m.x, m.y, 36); });
        if (inBody(q.x, q.y)) { S.tick('foot', 130); scrub += d; while (scrub > 22) { scrub -= 22; const x = q.x + rnd(-64, 64), y = q.y + rnd(-54, 54); if (inBody(x, y) && y < 590) S.bubble(x, y, rnd(13, 32)); } }
        const c = done01(spots, 'dirt'); if (!half && c > 0.5) { half = true; S.tip(LN.wHalf); }
        if (c >= 1) { S.sfx('good'); foam0 = Math.max(1, S.foam.length); hand = { x: 1040, y: 150 }; S.go('wait'); S.later(700, () => S.go('rinse', LN.wRinse)); }
      }
      function dry(q, d) { if (rub(drops, 'wet', q, d, o.quick ? 50 : 80, 76, (m) => { S.sfx('pop'); S.twinkle(m.x, m.y, 26); })) S.tick('foot', 150); if (done01(drops, 'wet') >= 1) { S.sfx('fanfare'); S.go('end', LN.wEnd); spots.forEach((m, i) => S.twinkle(m.x, m.y, 40, i * 0.08)); } }
      function shower(c, x, y) { c.save(); c.translate(x, y); c.lineCap = 'round'; c.strokeStyle = '#8ea3b1'; c.lineWidth = 34; c.beginPath(); c.moveTo(20, -18); c.quadraticCurveTo(120, -70, 210, 10); c.stroke(); c.strokeStyle = '#dbe6ed'; c.lineWidth = 22; c.stroke(); c.fillStyle = '#dbe6ed'; c.strokeStyle = '#8ea3b1'; c.lineWidth = 7; c.beginPath(); c.moveTo(-86, 14); c.quadraticCurveTo(-70, -52, 0, -54); c.quadraticCurveTo(70, -52, 86, 14); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#6fb6e0'; rr(c, -84, 8, 168, 16, 8); c.fill(); c.restore(); }
      return {
        bg: '#d6eff8', start: () => S.go('soap', LN.wSoap), dbg: () => ({ spots: spots.map((m) => ({ x: m.x, y: m.y, v: m.dirt })), drops: drops.map((m) => ({ x: m.x, y: m.y, v: m.wet })), box }),
        down(q) { if (S.phase === 'end') S.twinkle(q.x, q.y, 50); else hand = { x: q.x, y: q.y - (S.phase === 'rinse' ? 60 : 0) }; },
        move(q, d) { if (!box) return; if (S.phase === 'soap') soap(q, d); else if (S.phase === 'dry') dry(q, d); },
        hit() { const ph = S.phase; if (ph === 'soap') spots.filter((m) => m.dirt).slice(0, 2).forEach((m) => { for (let i = 0; i < 9 && m.dirt && S.phase === 'soap'; i++) soap(m, 30); }); else if (ph === 'rinse') S.foam.splice(0, Math.ceil(foam0 / 3)); else if (ph === 'dry') drops.filter((m) => m.wet).slice(0, 3).forEach((m) => { for (let i = 0; i < 5 && m.wet && S.phase === 'dry'; i++) dry(m, 30); }); },
        update(dt, since) {
          if (!box) { if (ok(im)) setup(); else if (since > 6) S.finish(); return; } // 그림을 못 받으면 막지 않고 넘어간다
          const ph = S.phase, tg = S.hold ? { x: S.p.x, y: S.p.y - (ph === 'rinse' ? 60 : 0) } : rest[ph];
          if (tg) { const f = S.hold ? 1 - Math.pow(0.000001, dt) : 1 - Math.pow(0.004, dt); hand.x += (tg.x - hand.x) * f; hand.y += (tg.y - hand.y) * f; }
          if (ph === 'rinse') {
            for (let i = 0; i < 3; i++) S.drop(hand.x + rnd(-80, 80), hand.y + 30, 'rgba(140,210,250,.9)', rnd(-20, 20), rnd(380, 520), rnd(4, 8));
            S.tick('pop', 260); let n = 0; for (let i = S.foam.length - 1; i >= 0 && n < 8; i--) { const b = S.foam[i]; if (Math.abs(b.x - hand.x) < 100 && b.y > hand.y && Math.random() < dt * 8) { S.foam.splice(i, 1); n++; S.drop(b.x, b.y, 'rgba(255,255,255,.95)', rnd(-40, 40), rnd(80, 240), b.r * 0.6); } }
            if (S.foam.length <= Math.max(3, foam0 * 0.06)) { S.foam.length = 0; drops.forEach((q) => { q.wet = 1; }); S.sfx('good'); S.go('off'); hand = { x: 1090, y: 380 }; S.later(700, () => S.go('dry', LN.wDry)); }
          }
          if (ph === 'end' && since > 2.2) S.finish();
        },
        bar: () => ({ soap: done01(spots, 'dirt') * 0.5 * (box ? 1 : 0), wait: 0.5, rinse: 0.5 + (1 - S.foam.length / foam0) * 0.28, off: 0.78, dry: 0.78 + done01(drops, 'wet') * 0.22 }[S.phase] ?? 1),
        draw(c) {
          const v = S.view; if (hr) hr.back(c, v); else tiles(c, v, '#dff3fa', '#c6e6f1');
          if (!box) return;
          const b = buf.getContext('2d'); b.clearRect(0, 0, buf.width, buf.height); b.globalCompositeOperation = 'source-over'; b.drawImage(im, 0, 0, box.w, box.h); b.globalCompositeOperation = 'source-atop'; b.save(); b.translate(-box.x, -box.y); spots.forEach((m) => { if (m.dirt) mud(b, m, S.t); }); b.restore();
          const bob = S.phase === 'end' ? Math.abs(Math.sin(S.t * 7)) * -16 : 0; c.drawImage(buf, box.x, box.y + bob);
          if (hr) hr.front(c, S);
          S.bubbles(); drops.forEach((m) => wetDrop(c, m));
          if (hr) return;
          // 욕조 앞쪽: 몸이 물에 잠겨 보인다
          c.fillStyle = 'rgba(140,210,245,.75)'; c.beginPath(); c.moveTo(250, 720); for (let x = 250; x <= 1030; x += 30) c.lineTo(x, 588 + Math.sin(x / 50 + S.t * 3) * 6); c.lineTo(1030, 720); c.fill();
          for (let i = 0; i < 17; i++) { c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(262 + i * 47, 598 + Math.sin(i * 2 + S.t) * 5, 26 + (i * 7) % 13, 0, TAU); c.fill(); }
          c.fillStyle = '#fff'; c.strokeStyle = '#a9c6d3'; c.lineWidth = 8; rr(c, 190, 606, 900, 260, 60); c.fill(); c.stroke(); c.fillStyle = '#e7f1f6'; rr(c, 166, 592, 948, 42, 21); c.fill(); c.stroke();
        },
        over(c) {
          if (!box) return; const a = S.hint, w = Math.sin(S.t * 7) * 50, ph = S.phase;
          if (ph === 'soap') { const m = a && most(spots, 'dirt'), x = m ? m.x + w : hand.x, y = m ? m.y : hand.y; c.save(); c.globalAlpha = m ? a : 1; c.translate(x, y); if (hr) { S.emoji('🧴', 0, 0, 130); c.restore(); if (m) S.finger(x, y + 20, a); return; } c.rotate(-0.15); c.fillStyle = '#ffd75e'; c.strokeStyle = '#c99a1e'; c.lineWidth = 7; rr(c, -82, -54, 164, 108, 30); c.fill(); c.stroke(); c.fillStyle = 'rgba(190,140,20,.4)'; [[-46, -20, 11], [4, -26, 8], [44, -8, 12], [-22, 20, 9], [26, 26, 7], [-58, 18, 6]].forEach((h) => { c.beginPath(); c.arc(h[0], h[1], h[2], 0, TAU); c.fill(); }); c.restore(); if (m) S.finger(x, y + 20, a); }
          else if (ph === 'rinse') { const x = a ? 640 + Math.sin(S.t * 2) * 170 : hand.x; shower(c, x, hand.y); if (a) S.finger(x, hand.y + 20, a); }
          else if (ph === 'dry') { const m = a && most(drops, 'wet'), x = m ? m.x + w : hand.x, y = m ? m.y : hand.y; towel(c, x, y, m ? a : 1); if (m) S.finger(x, y + 30, a); }
        },
      };
    });
  }

  // ── 먹기 ──
  const M = { x: 830, y: 330 }, BOWL = { x: 300, y: 560 };
  const mouthOf = (src) => { const n = /([a-z0-9_]+)\.[a-z]+(\?|$)/i.exec(String(src || '').split('/').pop() || ''); return (n && MOUTH[n[1]]) || [0.5, 0.44]; };
  /** 얼굴을 크게 그린다. open 입 벌린 만큼, chew 씹는 흔들림 */
  function face(c, im, src, open, chew) {
    if (!ok(im)) return; const H = 960, w = im.naturalWidth * H / im.naturalHeight, m = mouthOf(src);
    c.save(); c.translate(M.x, M.y + 260); c.scale(1 + chew * 0.03, 1 - chew * 0.035); c.translate(-M.x, -M.y - 260); c.drawImage(im, M.x - w * m[0], M.y - H * m[1], w, H);
    if (open > 0.03) { c.fillStyle = '#7d2136'; c.strokeStyle = '#4e1020'; c.lineWidth = 6; c.beginPath(); c.ellipse(M.x, M.y + 6, 46 + open * 20, 10 + open * 46, 0, 0, TAU); c.fill(); c.stroke(); c.save(); c.clip(); c.fillStyle = '#f2798a'; c.beginPath(); c.ellipse(M.x, M.y + 12 + open * 42, 42, 30 * open, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; rr(c, M.x - 30, M.y - 4 - open * 46, 60, 15, 6); c.fill(); c.restore(); }
    c.restore();
  }
  function foodPic(S, c, im, icon, x, y, s) { if (ok(im)) { const q = s / Math.max(im.naturalWidth, im.naturalHeight); c.drawImage(im, x - im.naturalWidth * q / 2, y - im.naturalHeight * q / 2, im.naturalWidth * q, im.naturalHeight * q); } else S.emoji(icon || '🍚', x, y, s * 0.8); }
  function mound(c, x, y, w, h, s) { c.fillStyle = s[0]; c.strokeStyle = s[1]; c.lineWidth = 5; c.beginPath(); c.moveTo(x - w, y); c.bezierCurveTo(x - w * 0.9, y - h * 1.1, x - w * 0.3, y - h * 1.3, x, y - h * 1.2); c.bezierCurveTo(x + w * 0.4, y - h * 1.4, x + w * 0.95, y - h, x + w, y); c.quadraticCurveTo(x, y + h * 0.35 + 8, x - w, y); c.fill(); c.stroke(); c.fillStyle = s[2]; [[-0.5, 0.45], [-0.12, 0.8], [0.28, 0.5], [0.58, 0.7], [0.05, 0.25]].forEach((d) => { c.beginPath(); c.ellipse(x + d[0] * w, y - d[1] * h, w * 0.06 + 2, w * 0.035 + 2, d[0], 0, TAU); c.fill(); }); }
  function eat(o) {
    const N = o.n || 4, fork = !!o.fork;
    return stage(o, '먹기', '🍴', (S) => {
      const im = pic(o.src), fd = pic(o.food && o.food.src), icon = (o.food && o.food.icon) || '🍚', soft = o.food && o.food.soft, rest = { x: 520, y: 430 }, hand = { x: 520, y: 430 };
      let bites = 0, load = 0, dig = 0, open = 0, chews = 0, chew = 0, dirty = [];
      const scoopSay = () => (fork ? SAY.eFork : SAY.eScoop);
      function scoop(d) { dig += d; S.tick('foot', 160); if (dig > (fork ? 30 : 90)) { dig = 0; load = 1; S.sfx('pop'); for (let i = 0; i < 5; i++) S.drop(BOWL.x + rnd(-60, 60), BOWL.y - 50, 'rgba(255,240,200,.95)', rnd(-120, 120), rnd(-260, -120), rnd(4, 8)); S.go('mouth', bites ? '' : SAY.eMouth); } }
      function bite() { load = 0; bites++; chews = 0; S.sfx('good'); S.go('chew', SAY.eChew); const a = [[-62, 26], [66, 30], [-30, 62], [40, 66]][(bites - 1) % 4]; dirty.push({ x: M.x + a[0], y: M.y + a[1], r: 15, dirt: 1 }); }
      function chomp() { chews++; chew = 1; S.sfx('pop'); for (let i = 0; i < 6; i++) S.drop(M.x + rnd(-40, 40), M.y + 20, 'rgba(255,225,160,.95)', rnd(-150, 150), rnd(-160, -20), rnd(4, 8)); if (chews >= (o.quick ? 2 : 3)) { S.go('gulp'); S.later(650, () => { S.sfx('letter'); if (bites >= N) S.go('wipe', SAY.eWipe); else S.go('scoop', scoopSay()); }); } }
      function wipe(q, d) { if (rub(dirty, 'dirt', q, d, 90, 62, (m) => { S.sfx('letter'); S.twinkle(m.x, m.y, 28); })) S.tick('foot', 150); if (done01(dirty, 'dirt') >= 1) { S.sfx('fanfare'); S.go('end', SAY.eEnd); for (let i = 0; i < 9; i++) S.twinkle(M.x + rnd(-260, 260), M.y + rnd(-200, 200), rnd(26, 50), i * 0.1); } }
      const tip = () => ({ x: hand.x, y: hand.y }); // 숟가락 끝
      function tool(c, x, y, a) {
        c.save(); c.globalAlpha = a; c.translate(x, y); c.lineCap = 'round'; c.strokeStyle = '#8b97a6'; c.lineWidth = 26; c.beginPath(); c.moveTo(-34, 26); c.lineTo(-190, 150); c.stroke(); c.strokeStyle = '#dfe6ee'; c.lineWidth = 16; c.stroke();
        if (fork) { c.strokeStyle = '#8b97a6'; c.lineWidth = 17; [[-20, -22], [2, -2], [20, 22]].forEach((f) => { c.beginPath(); c.moveTo(-34, 26); c.lineTo(f[0] + 14, f[1] - 18); c.stroke(); }); c.strokeStyle = '#dfe6ee'; c.lineWidth = 9; [[-20, -22], [2, -2], [20, 22]].forEach((f) => { c.beginPath(); c.moveTo(-34, 26); c.lineTo(f[0] + 14, f[1] - 18); c.stroke(); }); } else { c.rotate(-0.65); c.fillStyle = '#dfe6ee'; c.strokeStyle = '#8b97a6'; c.lineWidth = 7; c.beginPath(); c.ellipse(0, 0, 60, 40, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#c3cdd8'; c.beginPath(); c.ellipse(2, 4, 44, 26, 0, 0, TAU); c.fill(); c.rotate(0.65); }
        if (load) { if (soft) mound(c, 2, 2, 46, 34, soft); else foodPic(S, c, fd, icon, 2, -18, 92); } c.restore();
      }
      return {
        bg: o.me ? '#fff0cf' : '#e6f5dd', start: () => S.go('scoop', scoopSay()), dbg: () => ({ bites, load, M, BOWL, drops: dirty.map((m) => ({ x: m.x, y: m.y, v: m.dirt })) }),
        down(q) { if (S.phase === 'chew') chomp(); else { hand.x = q.x; hand.y = q.y; if (S.phase === 'scoop' && fork && near(q, BOWL, 170)) scoop(40); } },
        move(q, d) { if (S.phase === 'scoop') { if (near(q, { x: BOWL.x, y: BOWL.y - 20 }, 190)) scoop(d); } else if (S.phase === 'wipe') wipe(q, d); },
        hit() { if (S.phase === 'scoop') scoop(100); else if (S.phase === 'mouth') bite(); else if (S.phase === 'chew') chomp(); else if (S.phase === 'wipe') dirty.filter((m) => m.dirt).slice(0, 2).forEach((m) => { for (let i = 0; i < 5 && m.dirt && S.phase === 'wipe'; i++) wipe(m, 30); }); },
        update(dt, since) {
          const ph = S.phase, tg = S.hold && ph !== 'chew' ? S.p : ph === 'wipe' ? { x: 1120, y: 560 } : rest, f = S.hold && ph !== 'chew' ? 1 - Math.pow(0.000001, dt) : 1 - Math.pow(0.004, dt); hand.x += (tg.x - hand.x) * f; hand.y += (tg.y - hand.y) * f;
          const q = tip(), d = Math.hypot(q.x - M.x, q.y - M.y), want = ph === 'mouth' ? clamp((430 - d) / 260, 0.18, 1) : 0; open += (want - open) * Math.min(1, dt * 10); chew = Math.max(0, chew - dt * 4);
          if (ph === 'mouth' && S.hold && d < 105) bite();
          if (ph === 'chew' && since > 7 && !S.hold) chomp(); // 오래 쉬면 저절로 오물오물
          if (ph === 'end' && since > 2) S.finish();
        },
        bar: () => (S.phase === 'end' ? 1 : S.phase === 'wipe' ? 0.9 + done01(dirty, 'dirt') * 0.1 : bites / N * 0.9),
        draw(c) {
          const v = S.view; c.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(v.x0 + (i * 197) % (v.x1 - v.x0), (i * 131) % 600, 34 + (i * 13) % 30, 0, TAU); c.fill(); }
          const puff = S.phase === 'chew' || S.phase === 'gulp' ? Math.sin(Math.min(1, chew) * Math.PI) : 0; face(c, im, o.src, open, puff + (S.phase === 'end' ? Math.sin(S.t * 12) * 0.5 : 0));
          dirty.forEach((m) => { if (!m.dirt) return; c.globalAlpha = Math.min(1, m.dirt * 1.2); c.fillStyle = '#f5b942'; c.strokeStyle = '#c48416'; c.lineWidth = 3; c.beginPath(); c.ellipse(m.x, m.y, m.r, m.r * 0.72, m.x, 0, TAU); c.fill(); c.stroke(); c.globalAlpha = 1; });
          c.fillStyle = '#c98d52'; c.fillRect(v.x0, 640, v.x1 - v.x0, v.y1 - 640 + 10); c.fillStyle = '#dba468'; c.fillRect(v.x0, 628, v.x1 - v.x0, 20);
          // 그릇: 먹은 만큼 줄어든다
          const left = 1 - (bites + load) / N; c.fillStyle = 'rgba(80,50,20,.18)'; c.beginPath(); c.ellipse(BOWL.x, 672, 190, 22, 0, 0, TAU); c.fill();
          c.fillStyle = '#f3f7fb'; c.strokeStyle = '#8fa9bd'; c.lineWidth = 7; c.beginPath(); c.ellipse(BOWL.x, BOWL.y, 176, 44, 0, 0, TAU); c.fill(); c.stroke();
          if (left > 0.01 && soft) mound(c, BOWL.x, BOWL.y + 6, 150 - (1 - left) * 30, 24 + left * 62, soft); else if (left > 0.01) { const n = Math.ceil(left * N); for (let i = 0; i < n; i++) foodPic(S, c, fd, icon, BOWL.x + (i - (n - 1) / 2) * (n > 1 ? 200 / n : 0), BOWL.y - 46 + (i % 2) * 20, n > 2 ? 128 : 142); }
          c.fillStyle = '#6fb6e0'; c.strokeStyle = '#3f83b5'; c.lineWidth = 7; c.beginPath(); c.moveTo(BOWL.x - 176, BOWL.y); c.bezierCurveTo(BOWL.x - 165, BOWL.y + 120, BOWL.x - 70, BOWL.y + 112, BOWL.x, BOWL.y + 112); c.bezierCurveTo(BOWL.x + 70, BOWL.y + 112, BOWL.x + 165, BOWL.y + 120, BOWL.x + 176, BOWL.y); c.ellipse(BOWL.x, BOWL.y, 176, 44, 0, 0, Math.PI); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.7)'; [-90, -30, 30, 90].forEach((x) => { c.beginPath(); c.arc(BOWL.x + x, BOWL.y + 76, 9, 0, TAU); c.fill(); });
        },
        over(c) {
          const ph = S.phase, a = S.hint, u = (Math.sin(S.t * 2.2 - 1) + 1) / 2;
          if (ph === 'scoop') { const x = a ? BOWL.x + Math.sin(S.t * 5) * 50 : hand.x, y = a ? BOWL.y - 40 : hand.y; tool(c, x, y, a || 1); if (a) S.finger(x - 60, y + 50, a); }
          else if (ph === 'mouth') { const x = hand.x + (a ? (M.x - hand.x) * u : 0), y = hand.y + (a ? (M.y - hand.y) * u : 0); tool(c, x, y, 1); if (a) S.finger(x - 60, y + 50, a); }
          else if (ph === 'chew') { tool(c, rest.x, rest.y, 1); for (let i = 0; i < 3; i++) { c.fillStyle = i < chews ? '#ff9440' : 'rgba(255,255,255,.9)'; c.strokeStyle = '#c75a1e'; c.lineWidth = 5; if (i < (o.quick ? 2 : 3)) { c.beginPath(); c.arc(1060 + i * 52, 664, 18, 0, TAU); c.fill(); c.stroke(); } } if (S.idle > 0.9) S.finger(M.x + 100, M.y + 50 + Math.abs(Math.sin(S.t * 5)) * 26, clamp((S.idle - 0.9) * 2, 0, 1)); }
          else if (ph === 'wipe') { const m = a && most(dirty, 'dirt'), x = m ? m.x + Math.sin(S.t * 7) * 40 : hand.x, y = m ? m.y : hand.y; c.save(); c.globalAlpha = m ? a : 1; c.translate(x, y); c.rotate(0.15); c.fillStyle = '#fff'; c.strokeStyle = '#b9c7d2'; c.lineWidth = 5; c.beginPath(); c.moveTo(-74, -50); c.quadraticCurveTo(0, -70, 72, -46); c.quadraticCurveTo(58, 10, 78, 56); c.quadraticCurveTo(0, 40, -70, 60); c.quadraticCurveTo(-58, 0, -74, -50); c.fill(); c.stroke(); c.restore(); if (m) S.finger(x, y + 30, a); }
        },
      };
    });
  }
  /** 젖병: 입에 대고 있는 동안 우유가 줄어든다. 떼면 멈춘다. o.cup 이면 젖병 대신 음료(o.food) */
  function bottle(o) {
    return stage(o, o.cup ? '마시기' : '젖병 먹이기', o.cup ? '🥤' : '🍼', (S) => {
      const im = pic(o.src), fd = pic(o.food && o.food.src), rest = { x: 400, y: 450 }, hand = { x: 400, y: 450 }; let milk = 1, open = 0, suck = 0, on = false;
      const sip = (d) => { milk = Math.max(0, milk - d); suck = (suck + d * 14) % 1; S.tick('pop', 380); if (!milk) { S.sfx('fanfare'); S.go('end', o.cup ? SAY.cEnd : SAY.bEnd); for (let i = 0; i < 8; i++) S.twinkle(M.x + rnd(-240, 240), M.y + rnd(-180, 180), rnd(26, 46), i * 0.1); } };
      function draw1(c, x, y, a) { // (x, y) 는 젖꼭지 끝
        if (o.cup) { c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(on ? 0.95 : 0.45); foodPic(S, c, fd, o.food && o.food.icon, 0, 122, 250); c.restore(); return; }
        c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(-1.15); c.fillStyle = '#f7c58f'; c.strokeStyle = '#b97d43'; c.lineWidth = 6; rr(c, -260, -62, 200, 124, 34); c.save(); c.fillStyle = 'rgba(255,255,255,.85)'; c.fill(); c.clip(); c.fillStyle = '#fff6e0'; c.fillRect(-60 - 200 * milk, -70, 200 * milk, 140); c.fillStyle = 'rgba(245,215,160,.6)'; c.fillRect(-64 - 200 * milk, -70, 8, 140); c.restore(); rr(c, -260, -62, 200, 124, 34); c.strokeStyle = '#7fa9bd'; c.stroke();
        c.fillStyle = '#ff9fb6'; c.strokeStyle = '#c9607e'; rr(c, -72, -58, 34, 116, 12); c.fill(); c.stroke(); c.fillStyle = '#f7c58f'; c.strokeStyle = '#b97d43'; c.beginPath(); c.moveTo(-38, -38); c.quadraticCurveTo(-22, -14, 0, -13); c.quadraticCurveTo(14, 0, 0, 13); c.quadraticCurveTo(-22, 14, -38, 38); c.closePath(); c.fill(); c.stroke(); c.restore();
      }
      return {
        bg: o.me ? '#fff0cf' : '#e6f5dd', start: () => S.go('milk', o.cup ? SAY.cMilk : SAY.bMilk), dbg: () => ({ milk, M }), down(q) { hand.x = q.x + 60; hand.y = q.y - 110; }, hit() { if (S.phase === 'milk') sip(0.34); },
        update(dt, since) {
          const tg = S.hold ? { x: S.p.x + 60, y: S.p.y - 110 } : rest, f = S.hold ? 1 - Math.pow(0.000001, dt) : 1 - Math.pow(0.004, dt); hand.x += (tg.x - hand.x) * f; hand.y += (tg.y - hand.y) * f;
          const d = Math.hypot(hand.x - M.x, hand.y - M.y); on = S.phase === 'milk' && S.hold && d < 120; open += ((S.phase === 'milk' ? (on ? 0.25 : clamp((430 - d) / 300, 0.12, 0.8)) : 0) - open) * Math.min(1, dt * 10); if (on) { hand.x = M.x; hand.y = M.y + 8; sip(dt / (o.quick ? 2 : 3)); }
          if (S.phase === 'end' && since > 1.8) S.finish();
        },
        bar: () => 1 - milk,
        draw(c) { face(c, im, o.src, open, on ? Math.sin(suck * Math.PI) * 0.8 : 0); },
        over(c) { const a = S.hint, u = a ? (Math.sin(S.t * 2.2 - 1) + 1) / 2 : 0; if (S.phase !== 'milk') return; const x = hand.x + (M.x - hand.x) * u, y = hand.y + (M.y - hand.y) * u; draw1(c, x, y, 1); if (a) S.finger(x - 60, y + 110, a); },
      };
    });
  }
  window.Care = { stage, kit: { pic, ok, rr, rub, done01, most, near, clamp, rnd, foodPic }, hands, wash, eat, bottle, SAY, MOUTH, SOFT, lines: () => Object.values(SAY), get cur() { return cur; } };
})();
