/* 이 닦기 — window.Teeth. 입이 화면 가득 커지고, 아이가 칫솔로 이를 하나하나 직접 문지른다.
   차례: ① 얼굴에서 입으로 다가간다 ② 칫솔로 문지른다(문지른 자리에 거품이 나고 누런 때가 벗겨진다) ③ 컵을 입으로 가져가 물을 머금는다
         ④ 좌우로 흔들어 오글오글 헹군다(거품이 물에 씻긴다) ⑤ 아래로 쓱 밀어 퉤! ⑥ 반짝
   맞혀야 하는 동그라미는 없다. 못 닦은 이는 누렇게 남아 있어 아이가 눈으로 보고 찾는다. 틀림도 시간 제한도 없다. 쉬면 손가락이 아직 안 닦은 이를 짚어 준다.
   open(o) → { stop, hit }   o = { host, src: 얼굴 그림, kind: 'hero' 또는 단짝 종류, title, quick(짧게: 이가 빨리 닦인다), sfx(name), say(글), done(), close() }
   우리 집 세면대(home.js), 단짝 방(petroom.js · petneeds.js), 마을의 단짝 장면(buddy.js)이 같이 쓴다. */
(function () {
  'use strict';
  const VW = 1280, VH = 720, TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const SAY = {
    brush: '칫솔로 이를 쓱쓱 문질러요!', half: '거품이 보글보글! 누런 이를 마저 닦아요.', cup: '컵을 잡아 입으로 가져가요.', gargle: '좌우로 흔들어 오글오글 헹궈요!', spit: '아래로 쓱 밀어서, 퉤!', shine: '이가 반짝반짝해요!',
  };
  // 살갗 · 입술 색, 그림에서 입이 있는 자리(비율)
  const SKIN = {
    hero: ['#fcd9bd', '#e58d86', '#b9605c', 0.5, 0.43], byeol: ['#fbf3f2', '#f3a9b8', '#a9788a', 0.5, 0.44], buri: ['#98d8b8', '#6fb795', '#3f6f5c', 0.66, 0.4],
    kkamnyang: ['#a79c92', '#7c6f66', '#4a403a', 0.4, 0.4], pado: ['#8ccdf3', '#5fa9d8', '#33628a', 0.72, 0.31], choco: ['#f6d3ab', '#d39a73', '#6b4128', 0.6, 0.38],
  };
  // 이: 위 여덟 개, 아래 여덟 개. 가운데가 크고 가장자리로 갈수록 작다
  const TEETH = [];
  for (let i = 0; i < 8; i++) { const u = (i - 3.5) / 3.5; TEETH.push({ up: 1, x: 640 + (i - 3.5) * 100 - u * u * u * 16, y: 156 + u * u * 74, w: 97 - Math.abs(u) * 16, h: 150 - Math.abs(u) * 42 }); }
  for (let i = 0; i < 8; i++) { const u = (i - 3.5) / 3.5, h = 124 - Math.abs(u) * 32; TEETH.push({ up: 0, x: 640 + (i - 3.5) * 89 - u * u * u * 12, y: 566 - u * u * 78 - h, w: 86 - Math.abs(u) * 13, h }); }
  const M = { x: 640, y: 358, w: 452, h: 244 }; // 입(가운데 · 반너비 · 반높이)
  const inMouth = (p, e) => ((p.x - M.x) / (M.w + (e || 0))) ** 2 + ((p.y - M.y) / (M.h + (e || 0))) ** 2 <= 1;
  const FOAM = 260; // 거품 방울 수의 끝
  let cur = null;

  function open(o) {
    if (cur) cur.stop();
    const sk = SKIN[o.kind] || SKIN.hero, sfx = o.sfx || (() => {}), say = o.say || (() => {});
    const el = document.createElement('div');
    el.className = 'teeth'; el.tabIndex = 0; el.style.background = sk[0]; el.setAttribute('role', 'group'); el.setAttribute('aria-label', o.title || '이 닦기');
    el.innerHTML = '<canvas></canvas><div class="teeth-face"></div><button class="round-btn teeth-back" aria-label="그만하고 돌아가기">←</button><div class="teeth-bar" aria-hidden="true"><i>🦷</i><span><b></b></span><i>✨</i></div><p class="teeth-tip" aria-live="polite"></p>';
    const cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), tipEl = el.querySelector('.teeth-tip'), barEl = el.querySelector('.teeth-bar b'), face = el.querySelector('.teeth-face');
    if (o.src) { const im = new Image(); im.src = o.src; im.alt = ''; im.draggable = false; im.style.transformOrigin = `${sk[3] * 100}% ${sk[4] * 100}%`; face.appendChild(im); } else face.hidden = true;
    o.host.appendChild(el);
    const rest = { brush: { x: 1010, y: 560 }, cup: { x: 1110, y: 470 } };
    const teeth = TEETH.map((q, i) => Object.assign({ dirt: 1, seed: i * 37 + 11, pop: -9 }, q));
    const st = { phase: 'in', t: 0, at: 0, water: 0, slosh: 0, tilt: 0, garg: 0, drain: 0, hand: { x: rest.brush.x, y: rest.brush.y }, foam: [], bits: [], stars: [], idle: 0, half: false, scrub: 0 };
    let dead = false, raf = 0, last = 0, pid = null, p = { x: 0, y: 0 }, d0 = { x: 0, y: 0 }, k = 1, ox = 0, oy = 0, W = 1, H = 1, dpr = 1, sndAt = 0;
    const need = o.quick ? 120 : 210; // 이 하나를 닦는 데 문지르는 길이
    const phase = (n) => { st.phase = n; st.at = st.t; st.idle = 0; if (SAY[n]) { tipEl.textContent = SAY[n]; say(SAY[n]); } tipEl.hidden = !SAY[n]; };
    const fit = () => { W = el.clientWidth; H = el.clientHeight; if (!W || !H) return; dpr = Math.min(window.devicePixelRatio || 1, 2); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); k = Math.min(W / VW, H / VH); ox = (W - VW * k) / 2; oy = (H - VH * k) / 2; };
    const vp = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left - ox) / k, y: (e.clientY - r.top - oy) / k }; };
    const clean = () => teeth.reduce((n, q) => n + (1 - q.dirt), 0) / teeth.length;
    const tick = (n, ms) => { const t = performance.now(); if (t - sndAt > ms) { sndAt = t; sfx(n); } };
    const bubble = (x, y, r) => { st.foam.push({ x, y, r: 0, R: r, s: Math.random() * 9 }); if (st.foam.length > FOAM) st.foam.shift(); };
    const drop = (x, y, c, vx, vy) => st.bits.push({ x, y, vx, vy, c, r: 5 + Math.random() * 9, t: 0 });
    const twinkle = (x, y, s, wait) => st.stars.push({ x, y, s, t: -(wait || 0) });
    /** 칫솔이 a 에서 b 로 움직였다. 지나간 이가 닦이고 거품이 난다 */
    function scrub(a, b) {
      const d = Math.min(120, Math.hypot(b.x - a.x, b.y - a.y)); if (d < 1) return;
      const sure = st.t - st.at > 30 ? 1.8 : 1; let on = false; // 오래 걸리면 조금 더 쉽게
      teeth.forEach((q) => {
        const cx = q.x, cy = q.y + q.h / 2; if (Math.abs(b.x - cx) > q.w / 2 + 34 || Math.abs(b.y - cy) > q.h / 2 + 24) return;
        on = true; if (!q.dirt) return;
        q.dirt = Math.max(0, q.dirt - (d / need) * sure); if (q.dirt < 0.06) { q.dirt = 0; q.pop = st.t; twinkle(cx, cy, 34); sfx('letter'); }
      });
      if (!on) return;
      st.scrub += d; tick('foot', 130);
      while (st.scrub > 19) { st.scrub -= 19; bubble(b.x + (Math.random() - 0.5) * 120, b.y + (Math.random() - 0.5) * 96, 12 + Math.random() * 22); }
      const c = clean(); if (!st.half && c > 0.5) { st.half = true; tipEl.textContent = SAY.half; say(SAY.half); }
      if (c >= 1) { sfx('good'); phase('wait'); setTimeout(() => { if (!dead) phase('cup'); }, 900); }
    }
    function rinse(d) { st.garg = Math.min(1, st.garg + d / (o.quick ? 1300 : 2100)); tick('pop', 210); if (Math.random() < 0.5) drop(M.x + (Math.random() - 0.5) * 500, M.y - 40, 'rgba(190,232,255,.95)', (Math.random() - 0.5) * 160, -190 - Math.random() * 120); const keep = Math.ceil((1 - st.garg * 0.8) * FOAM); while (st.foam.length > keep) st.foam.shift(); if (st.garg >= 1) { sfx('good'); phase('spit'); } }
    function spit() { phase('out'); sfx('whoosh'); for (let i = 0; i < 46; i++) drop(M.x + (Math.random() - 0.5) * 420, M.y + 120 + Math.random() * 60, i % 3 ? 'rgba(150,215,250,.95)' : 'rgba(255,255,255,.95)', (Math.random() - 0.5) * 420, 160 + Math.random() * 420); }
    function down(e) {
      if (pid != null || dead) return; e.preventDefault(); e.stopPropagation(); pid = e.pointerId; try { cv.setPointerCapture(pid); } catch (er) { /* 괜찮다 */ }
      p = vp(e); d0 = { x: p.x, y: p.y }; st.idle = 0;
      if (st.phase === 'brush') { st.hand.x = p.x; st.hand.y = p.y; }
      if (st.phase === 'shine') teeth.forEach((q) => { if (Math.abs(p.x - q.x) < q.w / 2 && p.y > q.y && p.y < q.y + q.h) { twinkle(q.x, q.y + q.h / 2, 46); sfx('letter'); } });
    }
    function move(e) {
      if (e.pointerId !== pid) return; const a = p; p = vp(e); st.idle = 0; const d = Math.hypot(p.x - a.x, p.y - a.y);
      if (st.phase === 'brush') { const n = Math.max(1, Math.ceil(d / 40)); for (let i = 1; i <= n && st.phase === 'brush'; i++) scrub({ x: a.x + (p.x - a.x) * (i - 1) / n, y: a.y + (p.y - a.y) * (i - 1) / n }, { x: a.x + (p.x - a.x) * i / n, y: a.y + (p.y - a.y) * i / n }); }
      else if (st.phase === 'gargle') { st.tilt = clamp(st.tilt + (p.x - a.x) * 0.0016, -0.2, 0.2); rinse(d); }
      else if (st.phase === 'spit' && p.y - d0.y > 80) spit();
    }
    function up(e) { if (e.pointerId === pid) pid = null; }
    /** 글쇠로도 할 수 있다: 한 번 누를 때마다 이 둘을 닦거나 다음 차례로 */
    function hit() {
      st.idle = 0;
      if (st.phase === 'brush') { const l = teeth.filter((q) => q.dirt).slice(0, 2); l.forEach((q) => { const c = { x: q.x, y: q.y + q.h / 2 }; for (let i = 0; i < 9 && q.dirt && st.phase === 'brush'; i++) scrub({ x: c.x - 30, y: c.y }, { x: c.x + 2, y: c.y }); }); }
      else if (st.phase === 'cup') { st.water = 1; } else if (st.phase === 'gargle') rinse(700); else if (st.phase === 'spit') spit();
    }
    function finish() { if (dead) return; stop(); if (o.done) o.done(); }
    function stop() { if (dead) return; dead = true; cancelAnimationFrame(raf); window.removeEventListener('resize', fit); el.remove(); if (cur === me) cur = null; }
    const quit = () => { if (dead) return; stop(); if (o.close) o.close(); };

    // ── 그리기 ──
    const rr = (x, y, w, h, a, b) => { ctx.beginPath(); ctx.moveTo(x + a, y); ctx.lineTo(x + w - a, y); ctx.quadraticCurveTo(x + w, y, x + w, y + a); ctx.lineTo(x + w, y + h - b); ctx.quadraticCurveTo(x + w, y + h, x + w - b, y + h); ctx.lineTo(x + b, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - b); ctx.lineTo(x, y + a); ctx.quadraticCurveTo(x, y, x + a, y); ctx.closePath(); };
    function mouth(g) { const w = M.w + g, h = M.h + g, x = M.x, y = M.y; ctx.beginPath(); ctx.moveTo(x - w, y - h * 0.16); ctx.bezierCurveTo(x - w * 0.86, y - h * 0.9, x - w * 0.3, y - h * 1.1, x, y - h * 0.94); ctx.bezierCurveTo(x + w * 0.3, y - h * 1.1, x + w * 0.86, y - h * 0.9, x + w, y - h * 0.16); ctx.bezierCurveTo(x + w * 0.94, y + h * 0.72, x + w * 0.5, y + h * 1.04, x, y + h * 1.04); ctx.bezierCurveTo(x - w * 0.5, y + h * 1.04, x - w * 0.94, y + h * 0.72, x - w, y - h * 0.16); ctx.closePath(); }
    function star(x, y, r) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.24 : r; ctx.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } ctx.closePath(); ctx.fill(); }
    function tooth(q) {
      const s = st.t - q.pop < 0.35 ? 1 + Math.sin((st.t - q.pop) / 0.35 * Math.PI) * 0.07 : 1;
      ctx.save(); ctx.translate(q.x, q.y + (q.up ? 0 : q.h)); ctx.scale(s, s); ctx.translate(-q.x, -(q.y + (q.up ? 0 : q.h)));
      rr(q.x - q.w / 2, q.y, q.w, q.h, q.up ? 12 : 26, q.up ? 28 : 12);
      const g = ctx.createLinearGradient(0, q.y, 0, q.y + q.h); g.addColorStop(q.up ? 0 : 1, '#e6eef4'); g.addColorStop(0.45, '#ffffff'); g.addColorStop(q.up ? 1 : 0, '#f7fbff'); ctx.fillStyle = g; ctx.fill();
      if (q.dirt > 0) { // 누런 때와 음식 찌꺼기
        ctx.save(); ctx.clip(); ctx.globalAlpha = Math.min(1, q.dirt * 1.15); ctx.fillStyle = 'rgba(244,206,92,.78)'; ctx.fillRect(q.x - q.w / 2, q.y, q.w, q.h);
        ctx.fillStyle = 'rgba(206,150,40,.55)'; for (let i = 0; i < 3; i++) { const a = (q.seed * (i + 3)) % 10 / 10, b = (q.seed * (i + 7)) % 9 / 9; ctx.beginPath(); ctx.ellipse(q.x + (a - 0.5) * q.w * 0.8, q.y + b * q.h, 15 + a * 10, 10 + b * 9, a * 3, 0, TAU); ctx.fill(); }
        if (q.seed % 3 === 0) { ctx.fillStyle = '#5aa64a'; ctx.beginPath(); ctx.ellipse(q.x + 9, q.y + q.h * 0.52, 15, 8, 0.6, 0, TAU); ctx.fill(); ctx.strokeStyle = '#3d7a33'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(q.x - 2, q.y + q.h * 0.46); ctx.lineTo(q.x + 20, q.y + q.h * 0.58); ctx.stroke(); }
        if (q.seed % 4 === 2) { ctx.fillStyle = '#6b3d22'; ctx.beginPath(); ctx.arc(q.x - 10, q.y + q.h * 0.4, 9, 0, TAU); ctx.arc(q.x + 1, q.y + q.h * 0.46, 7, 0, TAU); ctx.fill(); }
        ctx.restore();
      } else { ctx.fillStyle = 'rgba(255,255,255,.95)'; rr(q.x - q.w * 0.32, q.y + q.h * 0.2, q.w * 0.15, q.h * 0.42, 6, 6); ctx.fill(); }
      rr(q.x - q.w / 2, q.y, q.w, q.h, q.up ? 12 : 26, q.up ? 28 : 12); ctx.strokeStyle = 'rgba(120,80,90,.55)'; ctx.lineWidth = 4; ctx.stroke(); ctx.restore();
    }
    function gums(up) { ctx.fillStyle = '#f08c98'; ctx.beginPath(); const y = (u) => (up ? 184 + u * u * 74 : 536 - u * u * 78); ctx.moveTo(150, up ? 40 : 690); for (let i = 0; i <= 16; i++) { const u = (i - 8) / 5.3; ctx.lineTo(640 + u * 330, y(u) + (i % 2 ? (up ? 9 : -9) : 0)); } ctx.lineTo(1130, up ? 40 : 690); ctx.closePath(); ctx.fill(); }
    function brush(x, y, a) {
      ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(0.5);
      ctx.lineCap = 'round'; ctx.strokeStyle = '#c75a1e'; ctx.lineWidth = 42; ctx.beginPath(); ctx.moveTo(70, 34); ctx.quadraticCurveTo(190, 26, 420, 44); ctx.stroke(); ctx.strokeStyle = '#ff9440'; ctx.lineWidth = 32; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(150, 22); ctx.lineTo(380, 34); ctx.stroke();
      rr(-62, 18, 140, 34, 16, 16); ctx.fillStyle = '#ff9440'; ctx.fill(); ctx.strokeStyle = '#c75a1e'; ctx.lineWidth = 5; ctx.stroke();
      for (let i = 0; i < 6; i++) { rr(-56 + i * 20, -28, 18, 48, 6, 2); ctx.fillStyle = i % 2 ? '#8fd4f7' : '#ffffff'; ctx.fill(); ctx.strokeStyle = '#7fa9bd'; ctx.lineWidth = 2.5; ctx.stroke(); }
      ctx.restore();
    }
    function cup(x, y, tilt) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.beginPath(); ctx.moveTo(-74, -92); ctx.lineTo(74, -92); ctx.lineTo(56, 92); ctx.lineTo(-56, 92); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.fill(); ctx.save(); ctx.clip(); ctx.rotate(-tilt); ctx.fillStyle = '#7cc8f2'; ctx.fillRect(-180, -52 + st.water * 110, 360, 320); ctx.restore(); ctx.strokeStyle = '#3f83b5'; ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.stroke(); ctx.strokeStyle = '#ff8fb0'; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(-64, 12); ctx.lineTo(64, 12); ctx.stroke(); ctx.restore();
    }
    const finger = (x, y, a) => { ctx.save(); ctx.globalAlpha = a; ctx.font = '92px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText('👆', x + 14, y); ctx.restore(); };
    function update(dt) {
      st.t += dt; const since = st.t - st.at; if (pid == null) st.idle += dt;
      const ph = st.phase;
      if (ph === 'in' && since > (o.src ? 1.5 : 0.2)) phase('brush');
      const tg = ph === 'brush' ? (pid != null ? p : rest.brush) : ph === 'cup' ? (pid != null ? p : rest.cup) : null;
      if (tg) { const f = pid != null ? 1 - Math.pow(0.000001, dt) : 1 - Math.pow(0.004, dt); st.hand.x += (tg.x - st.hand.x) * f; st.hand.y += (tg.y - st.hand.y) * f; }
      if (ph === 'cup') {
        st.pour = pid != null && inMouth({ x: st.hand.x - 60, y: st.hand.y }, 90);
        if (st.pour) { st.water = Math.min(1, st.water + dt / 1.3); tick('pop', 230); if (Math.random() < 0.5) drop(st.hand.x - 120, st.hand.y - 10, 'rgba(150,215,250,.9)', -60 - Math.random() * 80, 120); }
        if (st.water >= 1) { sfx('good'); phase('gargle'); pid = null; }
      }
      st.tilt *= Math.pow(0.08, dt); st.slosh += dt * (ph === 'gargle' && pid != null ? 9 : 3);
      if (ph === 'out') { st.water = Math.max(0, st.water - dt / 0.7); if (since < 0.7) st.foam.splice(0, Math.ceil(dt * 300)); if (since > 0.9) { st.foam.length = 0; phase('shine'); sfx('fanfare'); teeth.forEach((q, i) => twinkle(q.x + 8, q.y + q.h * 0.4, 30 + (i * 7) % 22, i * 0.07)); } }
      if (ph === 'shine' && since > 2.6) finish();
      st.foam.forEach((b) => { b.r += (b.R - b.r) * Math.min(1, dt * 9); });
      for (let i = st.bits.length - 1; i >= 0; i--) { const b = st.bits[i]; b.t += dt; b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.t > 1 || b.y > VH + 200) st.bits.splice(i, 1); }
      for (let i = st.stars.length - 1; i >= 0; i--) { st.stars[i].t += dt; if (st.stars[i].t > 0.8) st.stars.splice(i, 1); }
      barEl.style.width = `${Math.round((ph === 'in' ? 0 : ph === 'brush' ? clean() * 0.6 : ph === 'wait' ? 0.6 : ph === 'cup' ? 0.6 + st.water * 0.1 : ph === 'gargle' ? 0.7 + st.garg * 0.25 : ph === 'spit' ? 0.95 : 1) * 100)}%`;
    }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.setTransform(dpr * k, 0, 0, dpr * k, ox * dpr, oy * dpr);
      // 볼 · 입술
      ctx.fillStyle = 'rgba(255,130,130,.2)'; [[70, 300], [1210, 300]].forEach(([x, y]) => { ctx.beginPath(); ctx.ellipse(x, y, 130, 96, 0, 0, TAU); ctx.fill(); });
      mouth(40); ctx.fillStyle = sk[1]; ctx.fill(); ctx.strokeStyle = sk[2]; ctx.lineWidth = 7; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(480, 621); ctx.quadraticCurveTo(640, 634, 800, 621); ctx.stroke();
      ctx.save(); mouth(0); ctx.fillStyle = '#7d2136'; ctx.fill(); ctx.clip();
      ctx.fillStyle = '#561325'; ctx.beginPath(); ctx.ellipse(640, 350, 260, 110, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#f2798a'; ctx.beginPath(); ctx.ellipse(640, 520, 270, 112 + Math.sin(st.t * 2) * 3, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(190,70,90,.55)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(640, 424); ctx.lineTo(640, 520); ctx.stroke();
      gums(1); gums(0); teeth.forEach(tooth);
      // 물: 머금은 만큼 차오르고, 흔드는 쪽으로 기운다
      if (st.water > 0.01) { const top = M.y + M.h * 1.04 - st.water * 400, g = ctx.createLinearGradient(0, top, 0, 620); g.addColorStop(0, 'rgba(170,226,255,.62)'); g.addColorStop(1, 'rgba(90,178,232,.72)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(150, 700); for (let x = 150; x <= 1130; x += 35) ctx.lineTo(x, top + Math.sin(x / 90 + st.slosh) * 11 - (x - 640) * st.tilt); ctx.lineTo(1130, 700); ctx.closePath(); ctx.fill(); }
      st.foam.forEach((b) => { const sway = st.phase === 'gargle' ? 1 : 0, x = b.x + Math.sin(st.t * 2.4 + b.s) * (2 + sway * 16) + st.tilt * 420 * sway, y = b.y + Math.cos(st.t * 2 + b.s) * 2; ctx.beginPath(); ctx.arc(x, y, b.r, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill(); ctx.strokeStyle = 'rgba(150,200,226,.75)'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.beginPath(); ctx.arc(x - b.r * 0.3, y - b.r * 0.35, b.r * 0.22, 0, TAU); ctx.fillStyle = '#d8f0fb'; ctx.fill(); });
      ctx.restore();
      st.bits.forEach((b) => { ctx.globalAlpha = clamp(1.3 - b.t, 0, 1); ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill(); }); ctx.globalAlpha = 1;
      st.stars.forEach((s) => { if (s.t < 0) return; const q = Math.sin(s.t / 0.8 * Math.PI) * s.s; ctx.fillStyle = '#fff'; star(s.x, s.y, q * 1.25); ctx.fillStyle = '#ffd54a'; star(s.x, s.y, q); });
      // 손에 든 것 · 시범 손가락
      const idle = st.idle > 1.4, w = st.t * 7, a = idle ? clamp((st.idle - 1.4) * 2, 0, 1) : 0;
      if (st.phase === 'brush') {
        const q = idle && teeth.filter((z) => z.dirt).sort((m, n) => n.dirt - m.dirt)[0];
        if (q) { const x = q.x + Math.sin(w) * 46, y = q.y + q.h / 2; brush(x, y, a * 0.95); finger(x, y + 14, a); } else brush(st.hand.x, st.hand.y, 1);
      } else if (st.phase === 'cup') { const m = idle ? (Math.sin(st.t * 2.2 - 1) + 1) / 2 : 0, x = st.hand.x - m * 300, y = st.hand.y - m * 60; cup(x, y, st.pour ? -0.95 : 0); if (idle) finger(x, y + 30, a); } else if (st.phase === 'gargle' && idle) finger(640 + Math.sin(st.t * 5) * 190, 350, a);
      else if (st.phase === 'spit' && idle) finger(640, 290 + ((st.t * 0.9) % 1) * 190, a * (1 - ((st.t * 0.9) % 1) * 0.7));
      if (st.phase === 'spit') { ctx.fillStyle = 'rgba(255,255,255,.95)'; const y = 352 + Math.sin(st.t * 6) * 10; ctx.beginPath(); ctx.moveTo(604, y - 70); ctx.lineTo(676, y - 70); ctx.lineTo(676, y); ctx.lineTo(718, y); ctx.lineTo(640, y + 78); ctx.lineTo(562, y); ctx.lineTo(604, y); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#3f83b5'; ctx.lineWidth = 6; ctx.stroke(); }
    }
    function frame(now) {
      if (dead) return; if (!el.isConnected) return quit();
      raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      if (!el.clientWidth) return quit(); if (el.clientWidth !== W || el.clientHeight !== H) fit();
      update(dt); if (!dead) draw();
    }
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    ['click', 'pointerdown', 'pointerup', 'touchstart', 'touchmove', 'contextmenu'].forEach((n) => el.addEventListener(n, (e) => { e.stopPropagation(); if (/touchmove|contextmenu/.test(n) && e.cancelable) e.preventDefault(); }, { passive: false }));
    el.querySelector('.teeth-back').addEventListener('click', () => { sfx('tap'); quit(); });
    el.addEventListener('keydown', (e) => { if (e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); hit(); } });
    window.addEventListener('resize', fit); tipEl.hidden = true; fit(); raf = requestAnimationFrame(frame);
    const me = cur = { stop, hit, el, _s: () => ({ phase: st.phase, clean: clean(), water: st.water, garg: st.garg, k, ox, oy, foam: st.foam.length, teeth }) };
    return me;
  }
  window.Teeth = { open, SAY, lines: () => Object.values(SAY), get cur() { return cur; } };
})();
