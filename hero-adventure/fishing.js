/* 낚시 공통 장면 — 연못 낚시(fish.js) · 바다 낚시(sea.js) · 강가 나루터(village.js)가 같은 손놀림으로 낚시한다.
   늦게 받는 파일(village.js extLoad, EXT_FILES 맨 앞). 모양은 village_ext.css 의 .fg-*.
   손놀림(실제 낚시처럼):
     1. 낚싯대 손잡이(점선 동그라미)를 손가락으로 잡고 뒤로(왼쪽·아래) 당긴다 → 낚싯대가 뒤로 젖혀지고 힘 막대가 찬다
     2. 손을 떼면 던진다 → 찌가 포물선을 그리며 날아가 '퐁당'(물결 · 물방울). 많이 당기면 멀리(큰 물고기가 조금 더 잘 온다). 너무 조금 당기면 던지지 않고 "조금 더 당겨서 던져 봐요"
     3. 찌가 둥둥 떠서 기다린다 → (연못은 살짝 흔들리는 입질이 먼저) → 물면 찌가 쏙쏙 들어가고 큼직한 ! 가 뜬다
     4. ! 가 떠 있는 동안(2초) 찌 · ! · 물을 누르면 '잡는 중' → 큰 손잡이를 빙글빙글 돌리거나 물 위에서 손가락을 당겨 막대를 채운다(물고기가 버티면 조금씩 줄어든다). 다 채우면 물고기가 펄쩍! 놓치면 "놓쳤어요, 다시!"(잃는 것 없음)
   쓰는 쪽은 Fishing.start({...}) 로 장면을 열고, 잡힌 뒤(onCaught) · 미끼 고르기(ctl) · 통계(onLost 등)는 저마다 한다.
   옵션: C(마을 확장 ctx) · title · sub() · cls · figure(사람 또는 배 HTML) · deco · ctl() 쉬는 동안 아래 단추들 · idleHint() · canCast() true 또는 못 던지는 까닭 말
         onCast(power) → { wait, nibble, gone } 또는 false · pick(power) → { pull, ... } · jump(cur) · gotHint(cur) · tier() 8세부터 줄 팽팽함 · runs 달아나기 · strictNibble()
         say{...} 말 바꿔 끼우기 · onGone() · onLost(why) · onCaught(cur) · onIdle(quiet) · onTap(e) */
(function () {
  'use strict';
  const $ = (q, r) => (r || document).querySelector(q);
  const SAY = {
    grab: '낚싯대를 잡고 뒤로 당겼다가 놓아요.', grabHint: '낚싯대를 잡고 뒤로 당겨요', pullHint: '뒤로 당겼다가 놓아요!',
    weak: '조금 더 당겨서 던져 봐요.', splash: '퐁당! 찌를 잘 보세요. 쏙 들어가면 당겨요.',
    wait: '찌를 잘 보세요. 쏙 들어가면 당겨요.', waitHint: '찌를 잘 보세요…', early: '아직이에요. 찌가 쏙 들어갈 때까지 기다려요.',
    nibble: '살짝 흔들려요… 아직이에요. 쏙 들어갈 때까지 기다려요.', nibbleHint: '살짝… 아직이에요', tooEarly: '너무 빨리 당겼어요! 미끼만 떨어졌어요. 입질이 올 때는 기다려요.',
    gone: '물고기가 미끼만 건드리고 갔어요. 다른 미끼를 써 볼까요?', goneHint: '가 버렸어요…',
    bite: '물었어요! 낚싯대를 당겨요!', biteHint: '물었어요! 낚싯대를 당겨요!', reel: '빙글빙글 돌려 감아요!', reelHint: '손가락으로 빙글빙글 돌려 감아요',
    miss: '놓쳤어요, 다시! 물고기가 미끼만 먹고 갔어요.', slip: '물고기가 빠져나갔어요. 놓쳤어요, 다시!', missHint: '놓쳤어요, 다시!',
    tight: '줄이 팽팽해요! 잠깐 쉬어요.', snap: '줄이 끊어졌어요. 괜찮아요, 놓쳤어요, 다시!',
    run: '물고기가 달아나요! 꽉 잡고 잠깐 기다려요.', runHint: '달아나요! 잠깐 기다려요', runEnd: '지금이에요! 감아요!', runEndHint: '지금이에요! 빙글빙글!',
    got: '잡았다!',
  };
  const BITE_MS = 2200, RUN_MAX = 3, L = 34; // ! 가 떠 있는 시간 · 한 마리가 달아나는 횟수 · 낚싯대 길이(화면 %)
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function start(o) {
    const C = o.C, say = Object.assign({}, SAY, o.say || {});
    const base = o.base || (o.cls && /sea/.test(o.cls) ? [15, 36] : [17, 60]); // 낚싯대 손잡이 자리(%)
    let state = 'idle', tok = 0, timers = [], loop = null, cur = null, power = 0, bx = 66, by = 64, ang = 22;
    let prog = 0, ten = 0, warn = 0, run = 0, runAt = 0, runs = 0, lastTap = 0, lastEarly = 0, grab = null, raf = 0;
    let bend = 0, shake = 0; const fx = { f: 0, kick: 0, sway: 0, dir: 1, next: 0, last: 0, home: null }; // 힘겨루기: 물고기 힘 · 내가 당긴 힘 · 옆으로 끌려간 정도
    const box = () => $('#town .fg');
    const alive = () => { const b = box(); return !!(b && b.isConnected); };
    const later = (ms, fn) => { const my = tok; const t = setTimeout(() => { if (my !== tok || !alive()) return; fn(); }, ms); timers.push(t); };
    const clear = () => { timers.forEach(clearTimeout); timers = []; if (loop) { clearInterval(loop); loop = null; } if (raf) { cancelAnimationFrame(raf); raf = 0; } };
    const stop = () => { clear(); tok++; run = 0; bend = 0; shake = 0; const b = box(); if (b) b.classList.remove('run'); const fig = $('#town .fg-figure'); if (fig) fig.style.transform = ''; };
    const hint = (t) => { const h = $('#town .fg-hint'); if (h) h.textContent = t; };
    const setState = (st) => { const b = box(); if (b) { b.classList.remove(state); b.classList.add(st); } state = st; };
    const tip = (a) => { const r = (a * Math.PI) / 180; return [base[0] + L * Math.sin(r), base[1] - L * Math.cos(r)]; };
    const draw = (lineTo) => { // 낚싯대(각도 ang)와 낚싯줄(끝 → 찌)
      const rod = $('#town .fg-rod .rod'), ln = $('#town .fg-rod .line'); if (!rod || !ln) return;
      const [tx, ty] = tip(ang + bend * 30);
      if (bend > 0.02) { const [sx, sy] = tip(ang), cx = base[0] + (sx - base[0]) * 0.6, cy = base[1] + (sy - base[1]) * 0.6; rod.setAttribute('d', `M${base[0]} ${base[1]} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`); }
      else rod.setAttribute('d', `M${base[0]} ${base[1]} L${tx.toFixed(1)} ${ty.toFixed(1)}`);
      if (!lineTo) { ln.setAttribute('d', `M${tx.toFixed(1)} ${ty.toFixed(1)} Q${tx + 2} ${ty + 16} ${tx + 1} ${Math.min(base[1] + 8, ty + 24)}`); return; }
      const [x, y] = lineTo, taut = state === 'reel' || state === 'run', sag = taut ? 1 - bend : 14, jit = taut ? Math.sin(performance.now() / 18) * shake * 1.6 : 0; // 팽팽한 줄이 부르르 떤다
      ln.setAttribute('d', `M${tx.toFixed(1)} ${ty.toFixed(1)} Q${((tx + x) / 2 + jit).toFixed(1)} ${(Math.max(ty, y) + sag + jit).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`);
    };
    const bobAt = (x, y) => { const b = box(); if (b) { b.style.setProperty('--bx', `${x}%`); b.style.setProperty('--by', `${y}%`); } };
    const ctlReel = () => `<button class="fg-reel" data-fgreel><i>🎣</i>돌려요!</button><div class="fg-bars"><div class="fg-bar prog"><i></i><b>물고기 올라와요</b></div>${o.tier && o.tier() ? '<div class="fg-bar ten"><i></i><u></u><b>줄 팽팽함</b></div>' : ''}</div>`;
    const bars = () => { const p = $('#town .fg-bar.prog i'); if (p) p.style.width = `${Math.round(prog * 100)}%`; const t = $('#town .fg-bar.ten i'); if (t) t.style.width = `${Math.round(Math.min(1, ten) * 100)}%`; };

    function scene(ctl, h) {
      const [gx, gy] = tip(-6).map((v, i) => (v + base[i] * 2) / 3); // 손잡이 동그라미: 낚싯대 아래쪽 1/3
      C.overlay(`<h2>${o.title} <small class="fg-sub">${o.sub ? o.sub() : ''}</small></h2>
        <div class="fg ${o.cls || ''} idle" style="--bx:${bx}%;--by:${by}%">${o.deco || ''}
          <svg class="fg-rod" viewBox="0 0 100 100" preserveAspectRatio="none"><path class="line" d=""/><path class="rod" d=""/></svg>
          <span class="fg-figure">${o.figure || ''}</span>
          <span class="fg-grab" style="left:${gx}%;top:${gy}%" aria-label="낚싯대">🎣</span>
          <div class="fg-power"><i></i></div>
          <i class="fg-ring"></i><i class="fg-ring r2"></i><i class="fg-shadow"></i><span class="fg-bob"><i></i></span><b class="fg-yank"></b><span class="fg-splash">💦</span><b class="fg-bang">!</b><span class="fg-jump"></span>
          ${o.basket ? `<span class="fg-basket">${o.basket()}</span>` : ''}<span class="fg-hint">${h}</span></div>
        <div class="fg-ctl">${ctl}</div>`, onTap);
      const b = box();
      if (b) { b.addEventListener('pointerdown', down); b.addEventListener('pointermove', move); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); }
      ang = 22; draw();
    }
    function idle(quiet) {
      stop(); state = 'idle'; run = 0; power = 0; cur = null;
      scene(o.ctl ? o.ctl() : '', (o.idleHint && o.idleHint()) || say.grabHint);
      if (o.onIdle) o.onIdle(!!quiet);
    }
    // ── 1. 잡고 당기기 ──
    function down(e) {
      if (e.target.closest('button')) return;
      const b = e.currentTarget, r = b.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 100, y = ((e.clientY - r.top) / r.height) * 100;
      if (state === 'idle') {
        if (!(e.target.closest('.fg-grab') || (x < base[0] + 22 && y > base[1] - L - 8))) { C.sfx('pop'); return hint(say.grabHint); }
        const can = o.canCast ? o.canCast() : true;
        if (can !== true) { C.sfx('pop'); return C.say(can); }
        e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
        grab = { x: e.clientX, y: e.clientY, w: r.width }; power = 0; setState('pull'); hint(say.pullHint); C.sfx('tap'); return;
      }
      if (state === 'bite') reelStart();
      if (state === 'reel') { try { b.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ } spin = { r: null, x: e.clientX, y: e.clientY, n: 0.4 }; return; }
      if (state === 'wait' || state === 'nibble') return early();
    }
    function move(e) {
      if (state === 'reel') return wind(e);
      if (state !== 'pull' || !grab) return;
      const d = Math.max(0, grab.x - e.clientX) + Math.max(0, e.clientY - grab.y) * 0.8; // 뒤로(왼쪽)와 아래로 당긴 만큼
      power = clamp(d / (grab.w * 0.3), 0, 1);
      ang = 22 - power * 57; draw();
      const p = $('#town .fg-power i'); if (p) p.style.width = `${Math.round(power * 100)}%`;
      const fig = $('#town .fg-figure'); if (fig) fig.style.transform = `rotate(${(-power * 8).toFixed(1)}deg)`;
    }
    function up() {
      spin = null;
      if (state !== 'pull') return;
      grab = null; const fig = $('#town .fg-figure'); if (fig) fig.style.transform = '';
      if (power < 0.2) { ang = 22; draw(); setState('idle'); hint(say.grabHint); if (power > 0.04) { C.sfx('pop'); C.say(say.weak); } return; }
      cast(power);
    }
    // ── 2. 던지기: 포물선 → 퐁당 ──
    function cast(pw) {
      const far = clamp(pw, 0.2, 1);
      bx = Math.round(36 + far * 54); by = Math.round(78 - far * 26);
      const timing = o.onCast ? o.onCast(far) : {};
      if (timing === false) { ang = 22; draw(); setState('idle'); return; }
      const my = ++tok; setState('fly'); hint(''); C.sfx('whoosh');
      $('#town .fg-ctl').innerHTML = ctlReel(); bindReel();
      const [sx, sy] = tip(ang), t0 = performance.now(), dur = 650 + far * 250, b0 = box();
      const bob = $('#town .fg-bob');
      const step = (now) => {
        if (my !== tok || !alive()) return;
        const t = clamp((now - t0) / dur, 0, 1), k = t < 0.3 ? t / 0.3 : 1;
        ang = 22 + (60 - 22) * Math.sin(Math.min(1, t * 2) * Math.PI / 2) * (1 - t * 0.3); // 낚싯대가 앞으로 휙
        const x = sx + (bx - sx) * t, y = sy + (by - sy) * t - Math.sin(t * Math.PI) * (18 + far * 14) * k;
        if (bob) { bob.style.left = `${x}%`; bob.style.top = `${y}%`; }
        draw([x, y]);
        if (t < 1) { raf = requestAnimationFrame(step); return; }
        raf = 0; splash(b0);
      };
      raf = requestAnimationFrame(step);
      const wait = timing.wait || 1800 + Math.random() * 2200, nib = timing.nibble || 0, gone = timing.gone || 0;
      later(dur + 350, () => { setState('wait'); hint(say.waitHint); C.say(say.splash); });
      later(dur + 350 + wait, () => {
        if (state !== 'wait') return;
        cur = o.pick ? o.pick(far) : { pull: 1 };
        const bite = () => {
          if (Math.random() < gone) { stop(); setState('miss'); hint(say.goneHint); C.sfx('pop'); C.say(say.gone); if (o.onGone) o.onGone(); return later(1400, idle); }
          setState('bite'); hint(say.biteHint); C.sfx('good'); C.say(say.bite);
          later(BITE_MS, () => { if (state === 'bite') lost('miss'); });
        };
        if (nib > 0) { setState('nibble'); hint(say.nibbleHint); C.sfx('pop'); C.say(say.nibble); later(nib, () => { if (state === 'nibble') bite(); }); } else bite();
      });
    }
    function splash(b) {
      if (!b || !b.isConnected) return;
      bobAt(bx, by); const bob = $('#town .fg-bob'); if (bob) { bob.style.left = ''; bob.style.top = ''; }
      ang = 45; draw([bx, by]); b.classList.add('splash'); C.sfx('step'); C.sfx('pop');
      const r = b.getBoundingClientRect();
      if (window.FX) window.FX.burst(r.left + (r.width * bx) / 100, r.top + (r.height * by) / 100, { n: 8, bits: ['💧', '🫧', '💧'], spread: 70, size: 18, lift: 40, dur: 0.7 });
      setTimeout(() => { if (b.isConnected) b.classList.remove('splash'); }, 700);
    }
    function early() {
      const now = Date.now(); if (now - lastEarly < 1200) return; lastEarly = now;
      if (state === 'nibble' && o.strictNibble && o.strictNibble()) return lost('early');
      C.sfx('pop'); C.say(state === 'nibble' ? say.nibble : say.early);
    }
    // ── 3. 잡는 중: 빙글빙글 감기 ──
    // 감기: 큰 손잡이(릴)를 손가락으로 빙글빙글 돌리거나, 물 위에서 손가락을 당기면 그만큼 감긴다. 두드리기만으로는 감기지 않는다
    let spin = null, turn = 0;
    function wind(e) {
      if (!spin || state !== 'reel') return;
      const r = spin.r; let d;
      if (r) {
        const a = Math.atan2(e.clientY - r.y, e.clientX - r.x); let q = a - spin.a; if (q > Math.PI) q -= 2 * Math.PI; if (q < -Math.PI) q += 2 * Math.PI;
        spin.a = a; turn += q; d = Math.abs(q) / 2.2; const k = $('#town .fg-reel i'); if (k) k.style.transform = `rotate(${turn}rad)`;
      } else d = Math.hypot(e.clientX - spin.x, e.clientY - spin.y) / 90;
      spin.x = e.clientX; spin.y = e.clientY; spin.n = Math.min(1.5, spin.n + d);
      if (spin.n >= 1 && Date.now() - lastTap > 90) { spin.n = 0; tap(!!r); }
    }
    function bindReel() {
      const r = $('#town .fg-reel'); if (!r) return;
      r.addEventListener('pointerdown', (e) => {
        e.preventDefault(); if (state === 'bite') reelStart(); if (state !== 'reel') return early();
        try { r.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ }
        const b = r.getBoundingClientRect(), c = { x: b.left + b.width / 2, y: b.top + b.height / 2 }; spin = { r: c, a: Math.atan2(e.clientY - c.y, e.clientX - c.x), x: e.clientX, y: e.clientY, n: 0 };
      });
      r.addEventListener('pointermove', wind); ['pointerup', 'pointercancel'].forEach((k) => r.addEventListener(k, () => { spin = null; }));
    }
    function reelStart() {
      if (state !== 'reel') { clear(); setState('reel'); prog = 0.1; ten = 0; warn = 0; run = 0; runs = 0; runAt = Date.now() + 900 + Math.random() * 800; hint(say.reelHint); C.say(say.reel); C.sfx('coin'); startLoop(); bars(); fightStart(); }
    }
    function tap(btn) {
      if (state !== 'reel') return;
      const tr = !!(o.tier && o.tier()), pull = Math.max(0.3, (cur && cur.pull) || 1), now = Date.now(), gap = now - lastTap; lastTap = now;
      if (run) { if (tr) ten = Math.min(1.3, ten + 0.2 * pull); C.sfx('pop'); bars(); return; } // 달아나는 동안은 당겨도 안 올라온다
      prog = Math.min(1, prog + 0.1 / Math.max(0.6, pull * 0.8)); // 열 번 남짓 감으면
      if (tr) ten = Math.min(1.3, ten + (gap < 150 ? 0.2 : 0.1) * pull); // 8세부터: 너무 빨리 감으면 줄이 팽팽해진다
      const fig = $('#town .fg-figure'); if (fig) { fig.classList.remove('tug'); void fig.offsetWidth; fig.classList.add('tug'); }
      fx.kick = 1; buzz(12); // 내가 당기면 낚싯대가 뒤로 들리고 물고기가 끌려온다
      C.sfx(btn ? 'tap' : 'step'); bars();
      if (prog >= 1) caught();
    }
    // ── 힘겨루기(손맛): 물고기가 이리저리 힘을 쓰면 낚싯대가 휘고, 줄이 떨리고, 몸이 물 쪽으로 끌린다. 감으면 다시 버티며 조금씩 끌려온다 ──
    const buzz = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* 진동이 없는 기기 */ } };
    function yank(t) { const y = $('#town .fg-yank'); if (!y) return; y.textContent = t; y.classList.remove('on'); void y.offsetWidth; y.classList.add('on'); }
    function fightStart() {
      fx.f = 0.6; fx.kick = 0; fx.sway = 0; fx.dir = Math.random() < 0.5 ? -1 : 1; fx.last = performance.now(); fx.next = fx.last + 700; fx.home = [bx, by];
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(fight);
    }
    function fight(now) {
      raf = 0;
      if ((state !== 'reel') || !alive()) return;
      const dt = Math.min(0.05, (now - fx.last) / 1000), pull = Math.max(0.3, (cur && cur.pull) || 1); fx.last = now;
      if (run) { fx.f = 1; } // 달아나는 중: 있는 힘껏 당긴다
      else if (now >= fx.next) { // 물고기가 휙! 힘을 쓴다
        fx.f = 1; fx.dir = Math.random() < 0.5 ? -1 : 1; fx.next = now + (700 + Math.random() * 1100) / Math.min(1.6, 0.7 + pull * 0.4);
        yank(Math.random() < 0.5 ? '휙!' : '꿈틀!'); buzz(pull > 1.2 ? [30, 40, 30] : 35);
        const b = box(); if (b && window.FX) { const r = b.getBoundingClientRect(); window.FX.burst(r.left + (r.width * (fx.home[0] + fx.sway)) / 100, r.top + (r.height * fx.home[1]) / 100, { n: 5, bits: ['💧', '💦'], spread: 50, size: 14, lift: 30, dur: 0.5 }); }
      }
      fx.f = Math.max(0.28, fx.f - dt * 1.4); fx.kick = Math.max(0, fx.kick - dt * 3.5);
      fx.sway = clamp(fx.sway + fx.dir * fx.f * dt * (run ? 26 : 16) - fx.sway * dt * 0.6, -12, 12); // 옆으로 끌고 다닌다
      if (Math.abs(fx.sway) >= 12) fx.dir = -fx.dir;
      const shore = base[0] + L * 0.9, x = fx.home[0] - prog * (fx.home[0] - shore) * 0.55 + fx.sway * (1 - prog * 0.5), y = fx.home[1] + Math.sin(now / 160) * fx.f * 1.2 - prog * 4;
      bend = clamp(0.25 + fx.f * 0.7 - fx.kick * 0.35, 0.1, 1); shake = fx.f;
      ang = 16 + fx.f * 6 - fx.kick * 14;
      bobAt(x, y); draw([x, y]);
      const fig = $('#town .fg-figure'); if (fig && !fig.classList.contains('tug')) fig.style.transform = `rotate(${(fx.f * 7 - fx.kick * 6).toFixed(1)}deg)`; // 물 쪽으로 끌려가다 뒤로 버틴다
      raf = requestAnimationFrame(fight);
    }
    function startLoop() {
      if (loop) clearInterval(loop);
      loop = setInterval(() => {
        if (state !== 'reel' || !alive()) { clearInterval(loop); loop = null; return; }
        const now = Date.now(), tr = !!(o.tier && o.tier()), pull = Math.max(0.3, (cur && cur.pull) || 1);
        if (o.runs) { // 물고기가 달아난다(한 마리에 세 번까지) — 그동안은 꽉 잡고 기다린다
          if (!run && runs < RUN_MAX && now >= runAt && prog < 0.9) { run = 1; runs++; runAt = now + 600 + Math.random() * 300 * pull; const b = box(); if (b) b.classList.add('run'); const r = $('#town .fg-reel'); if (r) r.classList.add('hold'); hint(say.runHint); C.sfx('whoosh'); C.say(say.run); }
          else if (run && now >= runAt) { run = 0; runAt = now + 2000 + Math.random() * 1500; const b = box(); if (b) b.classList.remove('run'); const r = $('#town .fg-reel'); if (r) r.classList.remove('hold'); hint(say.runEndHint); C.sfx('good'); C.say(say.runEnd); }
        }
        prog = Math.max(0, prog - (run ? 0.008 : 0.005) * pull); // 물고기가 버틴다 — 손을 멈추면 조금씩 내려간다
        if (tr) {
          ten = Math.max(0, ten - 0.08);
          const t = $('#town .fg-bar.ten'); if (t) t.classList.toggle('hot', ten > 0.72);
          if (ten >= 1) { warn++; ten = 0.45; prog = Math.max(0.05, prog - 0.15); C.sfx('nope'); hint(say.tight); C.say(say.tight); if (warn >= 3) return lost('snap'); }
        }
        if (prog <= 0 && now - lastTap > 2500) return lost('slip');
        bars();
      }, 100);
    }
    function lost(why) {
      stop(); setState('miss'); C.sfx(why === 'early' ? 'nope' : 'pop');
      hint(why === 'early' ? '너무 빨랐어요!' : say.missHint);
      C.say(why === 'snap' ? say.snap : why === 'slip' ? say.slip : why === 'early' ? say.tooEarly : say.miss);
      if (o.onLost) o.onLost(why);
      later(1600, idle);
    }
    // ── 4. 잡았다! ──
    function caught() {
      stop(); setState('got');
      const j = $('#town .fg-jump'); if (j) j.innerHTML = o.jump ? o.jump(cur) : '🐟';
      hint(o.gotHint ? o.gotHint(cur) : say.got); C.sfx('win');
      const hb = $('#town .fg-ctl'); if (hb) hb.innerHTML = '';
      const c = cur; later(1100, () => { if (o.onCaught) o.onCaught(c); });
    }
    function onTap(e) { if (e.target.closest('[data-fgreel]')) return; if (o.onTap) o.onTap(e); }
    const H = { idle, stop, hint, state: () => state, sub: () => { const s = $('#town .fg-sub'); if (s && o.sub) s.textContent = o.sub(); }, basket: () => { const s = $('#town .fg-basket'); if (s && o.basket) s.innerHTML = o.basket(); } };
    idle();
    return H;
  }
  const lines = () => Object.values(SAY).concat(['너무 빨랐어요!']); // 녹음 목록에는 fish.js 의 lines() 가 이어 붙인다(lines.json 의 차례를 흩지 않게)
  window.Fishing = { start, SAY, lines };
})();
