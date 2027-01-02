/* 농장 일 · 불 끄기 · 미용실 — window.Craft. care.js 의 화면 틀(Care.stage)을 빌려, 화면 가득 크게 보며 직접 하는 놀이.
   till 괭이로 내리찍어 밭 갈기 · seed 씨앗 톡톡 떨어뜨리고 흙 덮기 · water 물뿌리개 기울이기 · harvest 잡아당겨 뽑기 / 따서 바구니에 / 낫으로 베기
   fire 물줄기로 불꽃 끄기 · shampoo 머리 감기기 · cut 빗고 자르고 털기.  맞혀야 하는 동그라미도, 틀림도, 시간 제한도 없다.
   o = care.js 와 같다 + { src: 그림, n: 개수, kind: 'root' | 'fruit' | 'grain' } */
(function () {
  'use strict';
  const C = window.Care, { pic, ok, rr, rub, done01, most, clamp, rnd } = C.kit, TAU = Math.PI * 2;
  const V = (id) => `assets/village/${id}.webp`;
  const SAY = {
    till: '괭이를 높이 들었다가 아래로 콱!', tillEnd: '흙이 보슬보슬해졌어요!',
    seed: '씨앗 봉지를 구덩이 위로 가져가 톡톡!', cover: '흙을 쓱쓱 덮어 줘요.', seedEnd: '잘 자라라, 씨앗아!',
    water: '물뿌리개를 들고 마른 흙에 물을 줘요!', waterEnd: '흙이 촉촉해요! 쑥쑥 자라라.',
    pull: '잎을 잡고 위로 쑤욱 당겨요!', pick: '잘 익은 열매를 잡아당겨 따요!', reap: '낫으로 옆으로 싹둑 베어요!', harvestEnd: '바구니에 가득 담았어요!',
    fire: '꾹 누르면 물이 나와요. 불의 아래쪽을 겨눠요!', sweep: '빗자루로 쓸듯이 좌우로 뿌려요!', ember: '불씨가 남았는지 살펴요.', fireEnd: '불을 모두 껐어요!',
    shSoap: '샴푸로 거품을 내 머리를 살살 문질러요!', shHalf: '보글보글! 뒤쪽이랑 옆쪽도 문질러요.', shRinse: '샤워기를 움직여 거품을 헹궈요!', shDry: '수건으로 톡톡 눌러 닦아요.', shEnd: '머리가 반짝반짝해요!',
    comb: '빗으로 위에서 아래로 빗어요!', cut: '점선을 따라 싹둑싹둑 잘라요!', blow: '바람으로 머리카락을 털어 줘요.', cutEnd: '와, 머리가 예뻐졌어요!',
  };
  const put = (c, im, x, y, h, rot, ax, ay) => { if (!ok(im)) return 0; const w = im.naturalWidth * h / im.naturalHeight; c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.drawImage(im, -w * (ax == null ? 0.5 : ax), -h * (ay == null ? 0.5 : ay), w, h); c.restore(); return w; };
  const ease = (S, dt, h, tg) => { const f = S.hold ? 1 - Math.pow(0.000001, dt) : 1 - Math.pow(0.004, dt); h.x += (tg.x - h.x) * f; h.y += (tg.y - h.y) * f; };

  // ── 농장 배경: 하늘 · 언덕 · 울타리. 땅은 GY 부터 ──
  const GY = 440;
  function field(c, v) {
    const g = c.createLinearGradient(0, v.y0, 0, GY); g.addColorStop(0, '#9fdcf7'); g.addColorStop(1, '#e6f8ff'); c.fillStyle = g; c.fillRect(v.x0, v.y0, v.x1 - v.x0, GY - v.y0);
    c.fillStyle = 'rgba(255,255,255,.9)'; [[240, 110], [1010, 70]].forEach((q) => [[0, 0, 40], [44, 8, 32], [-44, 10, 30], [10, -20, 32]].forEach((b) => { c.beginPath(); c.arc(q[0] + b[0], q[1] + b[1], b[2], 0, TAU); c.fill(); }));
    c.fillStyle = '#a9dc84'; c.beginPath(); c.moveTo(v.x0, GY); c.lineTo(v.x0, 330); c.bezierCurveTo(200, 230, 420, 380, 680, 320); c.bezierCurveTo(900, 260, 1100, 300, v.x1, 340); c.lineTo(v.x1, GY); c.fill();
    c.strokeStyle = '#b98a58'; c.lineWidth = 14; c.lineCap = 'round'; c.beginPath(); for (let x = Math.floor(v.x0 / 120) * 120; x < v.x1 + 120; x += 120) { c.moveTo(x, 330); c.lineTo(x, 430); } c.moveTo(v.x0, 360); c.lineTo(v.x1, 360); c.moveTo(v.x0, 400); c.lineTo(v.x1, 400); c.stroke();
  }
  function ground(c, v, top, col) { c.fillStyle = '#8fce63'; c.fillRect(v.x0, top - 26, v.x1 - v.x0, 40); c.fillStyle = col || '#8a5a34'; c.beginPath(); c.moveTo(v.x0, top + 8); for (let x = Math.floor(v.x0 / 60) * 60; x <= v.x1 + 60; x += 60) c.quadraticCurveTo(x + 30, top - 6, x + 60, top + 6); c.lineTo(v.x1 + 60, v.y1 + 10); c.lineTo(v.x0, v.y1 + 10); c.fill(); c.fillStyle = 'rgba(50,26,10,.22)'; for (let i = 0; i < 46; i++) { c.beginPath(); c.ellipse(v.x0 + (i * 173) % (v.x1 - v.x0), top + 40 + (i * 67) % 240, 9 + i % 7, 5 + i % 3, i, 0, TAU); c.fill(); } }
  function basket(c, x, y, im, icon, n, S) {
    c.fillStyle = 'rgba(40,20,5,.25)'; c.beginPath(); c.ellipse(x, y + 78, 130, 18, 0, 0, TAU); c.fill(); c.strokeStyle = '#8a5a2c'; c.lineWidth = 13; c.beginPath(); c.arc(x, y - 6, 98, Math.PI, 0); c.stroke();
    for (let i = 0; i < n; i++) C.kit.foodPic(S, c, im, icon, x - 58 + (i % 4) * 39, y - 20 - Math.floor(i / 4) * 30, 84);
    c.fillStyle = '#d9a25c'; c.strokeStyle = '#8a5a2c'; c.lineWidth = 7; c.beginPath(); c.moveTo(x - 118, y - 12); c.lineTo(x + 118, y - 12); c.lineTo(x + 92, y + 78); c.lineTo(x - 92, y + 78); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = 'rgba(138,90,44,.55)'; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 108, y + 18); c.lineTo(x + 108, y + 18); c.moveTo(x - 100, y + 48); c.lineTo(x + 100, y + 48); for (let i = -2; i < 3; i++) { c.moveTo(x + i * 40, y - 8); c.lineTo(x + i * 32, y + 74); } c.stroke();
  }

  // ── 밭 갈기 ──
  function till(o) {
    return C.stage(o, '밭 갈기', '⛏️', (S) => {
      const hoe = pic(V('tool_hoe')), P = [300, 640, 980].map((x) => ({ x, hp: 2 })), hand = { x: 820, y: 250 }; let top = 999, armed = true, swing = 0, auto = null, shake = 0;
      const left = () => P.filter((q) => q.hp);
      function strike(x) {
        const l = left(); if (!l.length || S.phase !== 'till') return; const q = l.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; if (Math.abs(q.x - x) > 260) return;
        q.hp--; shake = 1; S.sfx('bump'); for (let i = 0; i < 14; i++) S.drop(q.x + rnd(-90, 90), 500, ['#8a5a34', '#6d4324', '#b98a58'][i % 3], rnd(-240, 240), rnd(-520, -200), rnd(6, 15)); S.later(90, () => S.sfx(q.hp ? 'pop' : 'good')); if (!q.hp) S.twinkle(q.x, 450, 44);
        if (!left().length) { S.go('end', SAY.tillEnd); S.sfx('fanfare'); P.forEach((z, i) => S.twinkle(z.x, 440, 50, 0.15 + i * 0.12)); }
      }
      return {
        bg: '#bfe8f8', start: () => S.go('till', SAY.till), dbg: () => ({ P }),
        down(q) { top = q.y; armed = true; if (q.y > 400 && !auto) auto = { t: 0, x: q.x, y: q.y }; }, // 밭을 톡 눌러도 괭이가 한 번 찍는다
        move(q) { if (auto && auto.t < 0.12) auto = null; if (q.y < top) top = q.y; if (armed && q.y > 440 && q.y - top > 110) { armed = false; swing = 1; strike(q.x); top = q.y; } if (!armed) { if (q.y < 400) { armed = true; top = q.y; } } },
        hit() { const q = left()[0]; if (q) { hand.x = q.x; hand.y = 470; swing = 1; strike(q.x); } },
        update(dt, since) {
          ease(S, dt, hand, S.hold ? S.p : { x: 820, y: 250 }); swing = Math.max(0, swing - dt * 5); shake = Math.max(0, shake - dt * 5);
          if (auto) { auto.t += dt; if (auto.t > 0.26) { swing = 1; strike(auto.x); auto = null; armed = false; } }
          if (S.phase === 'end' && since > 1.3) S.finish();
        },
        bar: () => 1 - P.reduce((n, q) => n + q.hp, 0) / (P.length * 2),
        draw(c) {
          const v = S.view; c.save(); c.translate(0, Math.sin(shake * 20) * shake * 8); field(c, v); ground(c, v, GY, '#a97b4d');
          P.forEach((q, n) => {
            c.save(); c.translate(q.x, 545); c.fillStyle = q.hp === 2 ? '#c49a68' : q.hp ? '#a06d3f' : '#6d4324'; c.strokeStyle = 'rgba(70,38,14,.55)'; c.lineWidth = 6; c.beginPath(); c.ellipse(0, 0, 158, 84, 0, 0, TAU); c.fill(); c.stroke();
            if (q.hp) { c.strokeStyle = '#7d5430'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-110, -20); c.lineTo(-50, 8); c.lineTo(-20, -30); c.moveTo(-50, 8); c.lineTo(-30, 50); c.moveTo(30, -50); c.lineTo(50, 0); c.lineTo(110, 14); c.moveTo(50, 0); c.lineTo(20, 46); c.stroke(); c.fillStyle = '#b9bcc4'; c.strokeStyle = '#7c8088'; [[-70, 34, 22], [80, -28, 18]].slice(0, q.hp).forEach((z) => { c.beginPath(); c.ellipse(z[0], z[1], z[2], z[2] * 0.75, n, 0, TAU); c.fill(); c.stroke(); }); }
            else for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#5b361b' : '#85552f'; c.beginPath(); c.ellipse(0, -42 + i * 27, 132 - Math.abs(i - 1.5) * 26, 19, 0, 0, TAU); c.fill(); }
            c.restore();
          }); c.restore();
        },
        over(c) {
          const a = S.hint, q = left()[0]; if (S.phase === 'end') return; let x = hand.x, y = hand.y, r = auto ? 0.9 - Math.min(1, auto.t / 0.24) * 1.5 : S.hold ? clamp((400 - y) / 300, -0.35, 0.9) : 0.3; if (swing > 0) r = -0.45 * swing + r * (1 - swing);
          if (auto) { x = auto.x; y = 300 + Math.min(1, auto.t / 0.24) * 200; }
          if (a && q) { const u = (Math.sin(S.t * 4) + 1) / 2; x = q.x; y = 300 + u * 210; r = 0.9 - u * 1.3; }
          put(c, hoe, x + 110, y - 60, 340, r, 0.5, 0.5); if (a && q) S.finger(x + 90, y - 20, a);
        },
      };
    });
  }

  // ── 씨앗 심기 ──
  function seed(o) {
    return C.stage(o, '씨앗 심기', '🌱', (S) => {
      const bag = pic(V('item_seedbag')), sp = pic(V('crop_sprout')), H = [300, 620, 940].map((x) => ({ x, y: 560, r: 74, n: 0, open: 1, seeds: [] })), fall = [], rest = { x: 1080, y: 210 }, hand = { x: 1080, y: 210 }; let tilt = 0, next = 0;
      const need = 3, add = (h) => { h.n++; h.seeds.push([rnd(-34, 34), rnd(-10, 14), rnd(0, 3)]); S.sfx('pop'); if (h.n === need) { S.twinkle(h.x, h.y - 30, 34); S.sfx('letter'); } if (H.every((z) => z.n >= need) && S.phase === 'seed') { S.go('wait'); S.later(500, () => S.go('cover', SAY.cover)); } };
      const cover = (q, d) => { if (rub(H, 'open', q, d, 130, 60, (h) => { S.sfx('good'); S.twinkle(h.x, h.y - 50, 40); })) { S.tick('foot', 140); if (Math.random() < 0.3) S.drop(q.x, q.y, '#85552f', rnd(-120, 120), rnd(-200, -60), rnd(5, 10)); } if (done01(H, 'open') >= 1 && S.phase === 'cover') { S.sfx('fanfare'); S.go('end', SAY.seedEnd); } };
      return {
        bg: '#bfe8f8', start: () => S.go('seed', SAY.seed), dbg: () => ({ H }), down(q) { if (S.phase === 'seed') { hand.x = q.x; hand.y = Math.min(q.y, 420); } }, move(q, d) { if (S.phase === 'cover') cover(q, d); },
        hit() { if (S.phase === 'seed') { const h = H.find((z) => z.n < need); if (h) add(h); } else if (S.phase === 'cover') { const h = most(H, 'open'); for (let i = 0; h && i < 6 && h.open; i++) cover(h, 30); } },
        update(dt, since) {
          const ph = S.phase, near = H.find((h) => Math.abs(h.x - hand.x) < 120); ease(S, dt, hand, S.hold ? { x: S.p.x, y: Math.min(S.p.y, 420) } : rest); const pour = ph === 'seed' && S.hold && near; tilt += ((pour ? 1 : 0) - tilt) * Math.min(1, dt * 9); next -= dt;
          if (pour && tilt > 0.7 && next <= 0 && near.n + fall.filter((f) => f.h === near).length < need) { next = 0.24; fall.push({ h: near, x: hand.x, y: hand.y + 90, v: 100 }); S.sfx('tap'); }
          for (let i = fall.length - 1; i >= 0; i--) { const f = fall[i]; f.v += 1500 * dt; f.y += f.v * dt; f.x += (f.h.x - f.x) * Math.min(1, dt * 6); if (f.y > f.h.y) { fall.splice(i, 1); add(f.h); } }
          if (ph === 'end' && since > 1.5) S.finish();
        },
        bar: () => (S.phase === 'end' ? 1 : H.reduce((n, h) => n + h.n, 0) / (need * 3) * 0.6 + done01(H, 'open') * 0.4),
        draw(c) {
          const v = S.view; field(c, v); ground(c, v, GY, '#7a4c29');
          H.forEach((h) => {
            c.save(); c.translate(h.x, h.y); c.fillStyle = '#8f5f37'; c.beginPath(); c.ellipse(0, 6, 128, 62, 0, 0, TAU); c.fill(); if (h.open) { c.fillStyle = '#40230f'; c.beginPath(); c.ellipse(0, 0, 92, 42, 0, 0, TAU); c.fill(); h.seeds.forEach((z) => { c.save(); c.translate(z[0], z[1]); c.rotate(z[2]); c.fillStyle = '#e0ab62'; c.strokeStyle = '#8a5a2c'; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, 15, 9, 0, 0, TAU); c.fill(); c.stroke(); c.restore(); }); }
            const u = 1 - h.open; if (u > 0.02) { c.fillStyle = '#85552f'; c.strokeStyle = '#5b361b'; c.lineWidth = 5; c.beginPath(); c.ellipse(0, -8 * u, 104 * Math.min(1, u * 1.3), 48 * u, 0, 0, TAU); c.fill(); c.stroke(); } c.restore();
            if (S.phase === 'end') { const u2 = clamp((S.t - S.at - 0.25) * 2.4, 0, 1); put(c, sp, h.x, h.y - 4, 130 * u2, Math.sin(S.t * 6) * 0.06, 0.5, 0.88); }
          });
          fall.forEach((f) => { c.fillStyle = '#e0ab62'; c.strokeStyle = '#8a5a2c'; c.lineWidth = 3; c.beginPath(); c.ellipse(f.x, f.y, 9, 15, 0, 0, TAU); c.fill(); c.stroke(); });
        },
        over(c) {
          const a = S.hint, ph = S.phase;
          if (ph === 'seed') { const h = a && H.find((z) => z.n < need), x = h ? h.x + Math.sin(S.t * 3) * 40 : hand.x, y = h ? 330 : hand.y; put(c, bag, x, y, 210, (h ? 1 : tilt) * 2.5 + (tilt > 0.5 ? Math.sin(S.t * 22) * 0.07 : 0)); if (h) S.finger(x, y + 30, a); }
          else if (ph === 'cover') { const h = a && most(H, 'open'), x = h ? h.x + Math.sin(S.t * 6) * 70 : S.p.x, y = h ? h.y : S.p.y; if (h || S.hold) S.emoji('🤚', x, y, 110); if (h) S.finger(x, y + 40, a); }
        },
      };
    });
  }

  // ── 물 주기 ──
  function water(o) {
    return C.stage(o, '물 주기', '💧', (S) => {
      const can = pic(V('tool_can')), pl = pic(o.src || V('crop_sprout')), N = 12, X0 = 200, X1 = 1080, cell = (X1 - X0) / N, wet = Array(N).fill(0), XS = [330, 640, 950], fall = [], rest = { x: 1060, y: 200 }, hand = { x: 1060, y: 200 }; let tilt = 0, half = 0;
      const soak = (x, d) => { let on = 0; for (let i = 0; i < N; i++) { const cx = X0 + cell * (i + 0.5); if (Math.abs(cx - x) < 82 && wet[i] < 1) { wet[i] = Math.min(1, wet[i] + d); on = 1; if (wet[i] === 1) S.twinkle(cx, 500, 20); } } if (on) S.tick('pop', 220); const m = wet.reduce((a, b) => a + b, 0) / N; if (!half && m > 0.5) { half = 1; S.sfx('letter'); } if (wet.every((w) => w > 0.92) && S.phase === 'pour') { wet.fill(1); S.sfx('fanfare'); S.go('end', SAY.waterEnd); XS.forEach((q, i) => S.twinkle(q, 400, 46, i * 0.12)); } };
      const spout = () => ({ x: hand.x - 105 * Math.cos(tilt) - 20 * tilt, y: hand.y - 20 + 105 * Math.sin(tilt) });
      return {
        bg: '#bfe8f8', start: () => S.go('pour', SAY.water), dbg: () => ({ wet }), down(q) { hand.x = q.x + 40; hand.y = clamp(q.y - 40, 90, 300); },
        hit() { let w = wet.findIndex((z) => z < 1); if (w >= 0) { const x = X0 + cell * (w + 1.5); for (let i = 0; i < 6; i++) S.drop(x + rnd(-50, 50), 380, 'rgba(120,200,245,.95)', 0, 200, rnd(5, 9)); soak(x, 1); } },
        update(dt, since) {
          ease(S, dt, hand, S.hold ? { x: S.p.x + 40, y: clamp(S.p.y - 40, 90, 300) } : rest); const on = S.phase === 'pour' && S.hold; tilt = clamp(tilt + (on ? dt * 1.9 : -dt * 4), 0, 0.85); // 누르고 있을수록 더 기울고 물이 많이 나온다
          if (on && tilt > 0.25) { const q = spout(), n = tilt > 0.6 ? 4 : 2; for (let i = 0; i < n; i++) fall.push({ x: q.x + rnd(-26, 20), y: q.y + rnd(0, 10), vx: rnd(-120, -10), v: rnd(60, 160), r: rnd(4, 9) }); }
          for (let i = fall.length - 1; i >= 0; i--) { const f = fall[i]; f.v += 1300 * dt; f.y += f.v * dt; f.x += f.vx * dt; if (f.y > 500) { fall.splice(i, 1); soak(f.x, 0.034); if (Math.random() < 0.3) S.drop(f.x, 498, 'rgba(150,215,250,.9)', rnd(-70, 70), rnd(-160, -60), rnd(2, 5)); } }
          if (S.phase === 'end' && since > 1.4) S.finish();
        },
        bar: () => wet.reduce((a, b) => a + b, 0) / N,
        draw(c) {
          const v = S.view; field(c, v); ground(c, v, GY, '#a97b4d'); c.save(); rr(c, X0 - 40, 470, X1 - X0 + 80, 150, 60); c.fillStyle = '#c49a68'; c.fill(); c.clip(); wet.forEach((w, i) => { if (!w) return; c.fillStyle = `rgba(84,48,22,${w * 0.95})`; c.fillRect(X0 + cell * i - (i ? 1 : 60), 460, cell + (i === 0 || i === N - 1 ? 62 : 2), 170); }); c.restore(); rr(c, X0 - 40, 470, X1 - X0 + 80, 150, 60); c.strokeStyle = 'rgba(70,38,14,.55)'; c.lineWidth = 7; c.stroke();
          XS.forEach((x, i) => { const w = wet[clamp(Math.floor((x - X0) / cell), 0, N - 1)], up = S.phase === 'end' ? Math.abs(Math.sin(S.t * 6 + i)) * 0.06 : 0, ph = ok(pl) ? pl.naturalHeight : 100; put(c, pl, x, 552, clamp(ph * 1.75, 190, 300) * (0.86 + w * 0.14 + up), (1 - w) * 0.2 + Math.sin(S.t * 2 + i) * 0.02, 0.5, 0.94); });
          fall.forEach((f) => { c.fillStyle = 'rgba(95,185,240,.95)'; c.beginPath(); c.ellipse(f.x, f.y, f.r * 0.7, f.r * 1.3, 0, 0, TAU); c.fill(); });
        },
        over(c) { if (S.phase === 'end') return; const a = S.hint; let x = hand.x, y = hand.y, t = tilt; if (a) { const w = wet.findIndex((z) => z < 0.92); x = X0 + cell * Math.max(0, w) + 190 + Math.sin(S.t * 2) * 60; y = 230; t = 0.5; } put(c, can, x, y, 250, -t); if (a) S.finger(x + 20, y + 30, a); },
      };
    });
  }

  // ── 거두기 ──
  const KIND = { carrot: 'root', potato: 'root', wheat: 'grain' };
  function harvest(o) {
    const kind = o.kind || KIND[o.id] || 'fruit', N = clamp(o.n || 3, 1, kind === 'root' ? 3 : o.six ? 6 : 5), BK = { x: 1110, y: 590 };
    return C.stage(o, '거두기', '🧺', (S) => {
      const im = pic(o.src), leaf = pic(V('crop_mid')), stalk = pic(V('crop_wheat')), icon = o.icon || '🥕', fly = []; let got = 0, cur = null, off = { x: 0, y: 0 }, sick = { x: 700, y: 250 };
      const XS = kind === 'root' ? (N === 1 ? [520] : N === 2 ? [360, 720] : [240, 520, 800]) : kind === 'grain' ? Array.from({ length: N }, (_, i) => 170 + i * 760 / (N - 1)) : null;
      const IT = kind === 'fruit' ? [[330, 330], [560, 230], [770, 340], [450, 430], [660, 440], [560, 345]].slice(0, N).map((q) => ({ x: q[0], y: q[1], hx: q[0], hy: q[1], st: 0 })) : XS.map((x) => ({ x, y: GY + 40, hx: x, hy: GY + 40, st: 0, up: 0 }));
      const all = () => got >= N;
      function take(q, x, y) { q.st = 2; fly.push({ x, y, x0: x, y0: y, t: 0 }); S.sfx('good'); S.twinkle(x, y, 46); cur = null; }
      function pop(q) { for (let i = 0; i < 14; i++) S.drop(q.x + rnd(-60, 60), GY + 30, ['#8a5a34', '#6d4324', '#b98a58'][i % 3], rnd(-240, 240), rnd(-480, -160), rnd(5, 13)); take(q, q.x, q.y - q.up); }
      function reap(q) { q.st = 1; S.sfx('whoosh'); for (let i = 0; i < 8; i++) S.drop(q.x + rnd(-50, 50), 400, '#f0c34a', rnd(-180, 180), rnd(-260, -80), rnd(3, 7)); S.later(160, () => take(q, q.x, 330)); }
      const back = () => IT.filter((q) => !q.st);
      const line = kind === 'root' ? SAY.pull : kind === 'grain' ? SAY.reap : SAY.pick;
      return {
        bg: '#bfe8f8', start: () => S.go('pick', line), dbg: () => ({ IT, kind }),
        down(q) { if (S.phase !== 'pick') return; if (kind === 'grain') { sick = { x: q.x, y: q.y }; return; } const l = back().map((z) => [z, Math.hypot(z.x - q.x, (kind === 'root' ? GY - 30 : z.y) - q.y)]).sort((a, b) => a[1] - b[1])[0]; if (l && l[1] < (kind === 'root' ? 190 : 130)) { cur = l[0]; off = { x: q.x, y: q.y }; S.sfx('tap'); } },
        move(q, d, dx) {
          if (S.phase !== 'pick') return;
          if (kind === 'grain') { if (Math.abs(dx) > 1) back().forEach((z) => { if (Math.abs(z.x - q.x) < 50 && q.y > 200 && q.y < 620) reap(z); }); return; }
          if (!cur) return;
          if (kind === 'root') { const u = clamp((off.y - q.y) / 210, 0, 1); cur.up = 150 * Math.pow(u, 1.6); cur.sway = clamp((q.x - off.x) / 260, -0.3, 0.3); if (u > 0.08) S.tick('foot', 170); if (u >= 1) pop(cur); }
          else { const D = Math.hypot(q.x - cur.hx, q.y - cur.hy); if (D < 110 && !cur.off) { cur.x = cur.hx + (q.x - cur.hx) * 0.5; cur.y = cur.hy + (q.y - cur.hy) * 0.5; } else { if (!cur.off) { cur.off = 1; S.sfx('pop'); for (let i = 0; i < 6; i++) S.drop(cur.hx, cur.hy - 20, '#6dbb45', rnd(-140, 140), rnd(-200, -40), rnd(4, 8)); } cur.x = q.x; cur.y = q.y; if (Math.hypot(q.x - BK.x, q.y - BK.y) < 170) take(cur, q.x, q.y); } }
        },
        up() { if (!cur) return; if (cur.off) take(cur, cur.x, cur.y); cur = null; }, // 딴 열매는 놓는 곳이 어디든 바구니로 간다
        hit() { const q = back()[0]; if (!q || S.phase !== 'pick') return; if (kind === 'root') pop(q); else if (kind === 'grain') reap(q); else take(q, q.x, q.y); },
        update(dt, since) {
          if (kind === 'grain') ease(S, dt, sick, S.hold ? S.p : { x: 1000, y: 250 });
          IT.forEach((q) => { if (q !== cur && !q.st) { if (q.up) q.up = Math.max(0, q.up - dt * 300); if (kind === 'fruit') { q.x += (q.hx - q.x) * Math.min(1, dt * 12); q.y += (q.hy - q.y) * Math.min(1, dt * 12); } } });
          for (let i = fly.length - 1; i >= 0; i--) { const f = fly[i]; f.t += dt / 0.55; const u = Math.min(1, f.t); f.x = f.x0 + (BK.x - f.x0) * u; f.y = f.y0 + (BK.y - 40 - f.y0) * u - Math.sin(u * Math.PI) * 190; if (u >= 1) { fly.splice(i, 1); got++; S.sfx('pop'); if (all()) { S.sfx('fanfare'); S.go('end', SAY.harvestEnd); S.twinkle(BK.x, BK.y - 60, 60); } } }
          if (S.phase === 'end' && since > 1.3) S.finish();
        },
        bar: () => got / N,
        draw(c) {
          const v = S.view; field(c, v); c.fillStyle = '#8fce63'; c.fillRect(v.x0, GY, v.x1 - v.x0, 90);
          if (kind === 'fruit') { ground(c, v, GY + 90, '#7a4c29'); const t = o.id === 'apple'; c.fillStyle = '#9a6a3c'; c.strokeStyle = '#5b361b'; c.lineWidth = 8; if (t) { rr(c, 500, 430, 96, 210, 20); c.fill(); c.stroke(); } const B = [[550, 330, 190], [350, 340, 130], [750, 350, 135], [450, 230, 130], [650, 220, 135], [550, 440, 130], [380, 440, 90], [710, 450, 95]]; c.fillStyle = '#3f7d2c'; B.forEach((b) => { c.beginPath(); c.arc(b[0], b[1], b[2] + 8, 0, TAU); c.fill(); }); c.fillStyle = '#6dbb45'; B.forEach((b) => { c.beginPath(); c.arc(b[0], b[1], b[2], 0, TAU); c.fill(); }); c.fillStyle = 'rgba(150,222,104,.7)'; for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse(260 + (i * 137) % 590, 150 + (i * 89) % 370, 26, 12, i, 0, TAU); c.fill(); }
            IT.forEach((q) => { if (q.st) return; if (!q.off) { c.strokeStyle = '#3f7d2c'; c.lineWidth = 9; c.beginPath(); c.moveTo(q.hx, q.hy - 70); c.quadraticCurveTo(q.hx, q.y - 60, q.x, q.y - 40); c.stroke(); } if (q !== cur) C.kit.foodPic(S, c, im, icon, q.x, q.y + Math.sin(S.t * 2 + q.hx) * 3, 130); }); }
          else {
            if (kind === 'root') { IT.forEach((q) => { if (q.st) return; const y = q.y - q.up, r = (q.sway || 0) + (q === cur ? Math.sin(S.t * 30) * 0.03 : 0); if (o.id === 'carrot') put(c, im, q.x, y + 66, 300, -0.5 + r, 0.5, 0.5); else if (o.id === 'potato') { put(c, im, q.x, y + 90, 130, r); if (ok(leaf)) { const h = 300, w = leaf.naturalWidth * h / leaf.naturalHeight; c.save(); c.translate(q.x, y + 50); c.rotate(r); c.drawImage(leaf, 0, 0, leaf.naturalWidth, leaf.naturalHeight * 0.66, -w / 2, -h * 0.66, w, h * 0.66); c.restore(); } } else C.kit.foodPic(S, c, im, icon, q.x, y - 40, 220); }); }
            ground(c, v, GY + 50, '#7a4c29');
            if (kind === 'root') IT.forEach((q) => { c.fillStyle = '#8f5f37'; c.beginPath(); c.ellipse(q.hx, GY + 62, 120, 30, 0, 0, TAU); c.fill(); if (q.st) { c.fillStyle = '#40230f'; c.beginPath(); c.ellipse(q.hx, GY + 62, 70, 17, 0, 0, TAU); c.fill(); } });
            else IT.forEach((q) => { const h = 380; if (!ok(stalk)) return; const w = stalk.naturalWidth * h / stalk.naturalHeight, sw = Math.sin(S.t * 1.8 + q.x) * 0.03; c.save(); c.translate(q.x, GY + 130); c.rotate(sw); if (!q.st) c.drawImage(stalk, -w / 2, -h, w, h); else c.drawImage(stalk, 0, stalk.naturalHeight * 0.74, stalk.naturalWidth, stalk.naturalHeight * 0.26, -w / 2, -h * 0.26, w, h * 0.26); c.restore(); });
          }
          basket(c, BK.x, BK.y, im, icon, got, S); fly.forEach((f) => C.kit.foodPic(S, c, im, icon, f.x, f.y, 120)); if (cur && kind === 'fruit') C.kit.foodPic(S, c, im, icon, cur.x, cur.y, 145);
        },
        over(c) {
          if (S.phase !== 'pick') return; const a = S.hint, q = back()[0], u = (Math.sin(S.t * 2.6) + 1) / 2;
          if (kind === 'grain') { let x = sick.x, y = sick.y; if (a && q) { x = q.x + (u - 0.5) * 240; y = 470; } c.save(); c.translate(x, y); c.lineCap = 'round'; c.strokeStyle = '#6b3f1c'; c.lineWidth = 30; c.beginPath(); c.moveTo(30, 40); c.lineTo(96, 130); c.stroke(); c.strokeStyle = '#a9703a'; c.lineWidth = 20; c.stroke(); c.fillStyle = '#dfe6ee'; c.strokeStyle = '#6c7886'; c.lineWidth = 6; c.beginPath(); c.moveTo(36, 48); c.bezierCurveTo(50, -60, -50, -110, -120, -50); c.bezierCurveTo(-50, -74, 4, -30, 10, 42); c.closePath(); c.fill(); c.stroke(); c.restore(); if (a && q) S.finger(x + 60, y + 90, a); }
          else if (a && q) { if (kind === 'root') S.finger(q.x, GY - 30 - u * 170, a); else S.finger(q.x + (BK.x - q.x) * u * 0.6, q.y + 20 + (BK.y - q.y) * u * 0.6, a); }
        },
      };
    });
  }

  // ── 불 끄기 ──
  function flame(c, x, y, s, t) {
    if (s <= 0) return; c.save(); c.translate(x, y); [['#ef5a23', 1, 0], ['#ff9a2e', 0.72, 1], ['#ffe066', 0.42, 2]].forEach((l) => { const w = 62 * s * l[1], h = 170 * s * l[1], k = Math.sin(t * 9 + x + l[2]) * 12 * s, k2 = Math.cos(t * 7 + x) * 10 * s; c.fillStyle = l[0]; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-w * 1.5, -h * 0.05, -w * 1.1, -h * 0.55, -w * 0.35 + k2, -h * 0.7); c.bezierCurveTo(-w * 0.3, -h * 0.5, -w * 0.05, -h * 0.6, k, -h); c.bezierCurveTo(w * 0.2, -h * 0.7, w * 0.5, -h * 0.55, w * 0.55 + k2, -h * 0.72); c.bezierCurveTo(w * 1.25, -h * 0.4, w * 1.4, -h * 0.04, 0, 0); c.fill(); }); c.restore();
  }
  function fire(o) {
    return C.stage(o, '불 끄기', '🔥', (S) => {
      const house = pic(V('bld_bakery')), me = pic(o.src), HX = 570, HY = 30, HH = 640, HW = HH * 573 / 640, at = (u, w) => ({ x: HX + HW * u, y: HY + HH * w }), NZ = { x: 330, y: 470 };
      const F = [[0.3, 0.52, 0.9], [0.28, 0.86, 1.15], [0.78, 0.8, 1.15], [0.56, 0.46, 1.2], [0.84, 0.5, 0.85]].map((q) => Object.assign(at(q[0], q[1]), { s: q[2], hp: 1 })), smoke = []; let on = false, aim = { x: 760, y: 360 }, half = 0;
      const douse = (f, d) => { if (!f.hp) return; f.hp = Math.max(0, f.hp - d); if (f.hp < 0.1) { f.hp = 0; S.sfx('good'); S.twinkle(f.x, f.y - 30, 44); for (let i = 0; i < 9; i++) smoke.push({ x: f.x + rnd(-30, 30), y: f.y - 20, r: rnd(16, 34), t: -i * 0.05 }); } check(); };
      const check = () => { const l = F.filter((f) => f.hp).length; if (S.phase === 'fire') { if (!half && l <= 3) { half = 1; S.tip(SAY.sweep); } if (!l) { S.go('wait'); S.later(900, () => { F.length = 0; [[0.42, 0.9], [0.68, 0.48]].forEach((q) => F.push(Object.assign(at(q[0], q[1]), { s: 0.36, hp: 1, em: 1 }))); S.go('ember', SAY.ember); }); } } else if (S.phase === 'ember' && !l) { S.sfx('fanfare'); S.go('end', SAY.fireEnd); for (let i = 0; i < 9; i++) S.twinkle(HX + rnd(40, HW - 40), HY + rnd(80, HH - 60), rnd(28, 54), i * 0.1); } };
      const arc = (u) => { const mx = (NZ.x + aim.x) / 2, my = Math.min(NZ.y, aim.y) - 110; return { x: (1 - u) * (1 - u) * NZ.x + 2 * u * (1 - u) * mx + u * u * aim.x, y: (1 - u) * (1 - u) * NZ.y + 2 * u * (1 - u) * my + u * u * aim.y }; };
      return {
        bg: '#bfe3f2', start: () => S.go('fire', SAY.fire), dbg: () => ({ F }), down(q) { aim = { x: q.x, y: q.y }; },
        hit() { const f = F.find((z) => z.hp); if (f) { aim = { x: f.x, y: f.y - 20 }; for (let i = 0; i < 8; i++) S.drop(f.x, f.y - 30, 'rgba(130,205,248,.95)', rnd(-200, 200), rnd(-260, -40)); douse(f, 0.55); } },
        update(dt, since) {
          const live = S.phase === 'fire' || S.phase === 'ember'; on = S.hold && live; if (S.hold) { const f = 1 - Math.pow(0.00001, dt); aim.x += (Math.max(S.p.x, 420) - aim.x) * f; aim.y += (S.p.y - aim.y) * f; }
          if (on) { S.tick('whoosh', 420); for (let i = 0; i < 4; i++) S.drop(aim.x + rnd(-26, 26), aim.y + rnd(-20, 20), i % 2 ? 'rgba(130,205,248,.95)' : 'rgba(230,248,255,.95)', rnd(-240, 240), rnd(-260, 20), rnd(4, 11)); }
          F.slice().forEach((f) => { if (!f.hp) return; const d = Math.hypot(f.x - aim.x, (f.y - 46 * f.s - aim.y) * 0.8); if (on && d < 92) { douse(f, dt / (f.em ? 0.5 : d < 60 ? 0.75 : 1.1)); if (Math.random() < 0.3) smoke.push({ x: f.x + rnd(-30, 30), y: f.y - 50, r: rnd(12, 26), t: 0 }); } else if (!f.em) f.hp = Math.min(1, f.hp + dt * 0.05); });
          for (let i = smoke.length - 1; i >= 0; i--) { const m = smoke[i]; m.t += dt; if (m.t > 0) { m.y -= 90 * dt; m.r += 22 * dt; } if (m.t > 1.3) smoke.splice(i, 1); }
          if (S.phase === 'end' && since > 2) S.finish();
        },
        bar: () => ({ fire: (1 - F.reduce((n, f) => n + f.hp, 0) / 5) * 0.8, wait: 0.8, ember: 0.8 + (1 - F.reduce((n, f) => n + f.hp, 0) / 2) * 0.2 }[S.phase] ?? 1),
        draw(c) {
          const v = S.view; c.fillStyle = '#bfe3f2'; c.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0); c.fillStyle = '#9ad06f'; c.beginPath(); c.moveTo(v.x0, 560); c.quadraticCurveTo(640, 480, v.x1, 560); c.lineTo(v.x1, v.y1); c.lineTo(v.x0, v.y1); c.fill(); c.fillStyle = '#d8c7a4'; c.beginPath(); c.ellipse(640, 720, 780, 92, 0, 0, TAU); c.fill();
          if (ok(house)) c.drawImage(house, HX, HY, HW, HH);
          F.forEach((f) => { if (!f.hp) return; if (f.em) { const g = c.createRadialGradient(f.x, f.y - 16, 2, f.x, f.y - 16, 54); g.addColorStop(0, 'rgba(255,160,40,.95)'); g.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = g; c.beginPath(); c.arc(f.x, f.y - 16, 54 + Math.sin(S.t * 6) * 6, 0, TAU); c.fill(); } flame(c, f.x, f.y, f.s * (0.35 + 0.65 * f.hp), S.t); });
          smoke.forEach((m) => { if (m.t < 0) return; c.fillStyle = `rgba(240,246,250,${0.75 * (1 - m.t / 1.3)})`; c.beginPath(); c.arc(m.x, m.y, m.r, 0, TAU); c.fill(); });
          put(c, me, 180, 700, 560, 0, 0.5, 1); // 나: 헬멧을 쓰고 호스를 든다
          c.fillStyle = '#e4402f'; c.strokeStyle = '#8f1f14'; c.lineWidth = 7; c.beginPath(); c.ellipse(180, 226, 150, 26, 0, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.arc(180, 222, 112, Math.PI, 0); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#ffd54a'; c.beginPath(); c.arc(180, 174, 28, 0, TAU); c.fill(); c.stroke();
          const ang = Math.atan2(Math.min(NZ.y, aim.y) - 110 - NZ.y, (aim.x - NZ.x) / 2);
          c.lineCap = 'round'; c.strokeStyle = '#8f1f14'; c.lineWidth = 50; c.beginPath(); c.moveTo(v.x0 - 30, 690); c.bezierCurveTo(60, 730, 130, 560, 250, NZ.y + 46); c.stroke(); c.strokeStyle = '#e4543f'; c.lineWidth = 36; c.stroke();
          if (on) { [['rgba(80,170,235,.9)', 40], ['rgba(150,215,250,.95)', 27], ['rgba(240,251,255,.95)', 11]].forEach((l) => { c.strokeStyle = l[0]; c.beginPath(); for (let i = 0; i <= 18; i++) { const q = arc(i / 18), w = Math.sin(S.t * 30 + i) * 3; c.lineTo(q.x, q.y + w); } c.lineWidth = l[1]; c.stroke(); }); c.fillStyle = 'rgba(235,249,255,.85)'; for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(aim.x + Math.cos(i * 0.9 + S.t * 9) * 40, aim.y + Math.sin(i * 0.9 + S.t * 9) * 32, 18 + (i * 5) % 12, 0, TAU); c.fill(); } }
          c.save(); c.translate(NZ.x, NZ.y); c.rotate(ang); c.fillStyle = '#d9b23c'; c.strokeStyle = '#7d5c10'; c.lineWidth = 7; c.beginPath(); c.moveTo(-96, -26); c.lineTo(-20, -24); c.lineTo(22, -34); c.lineTo(22, 34); c.lineTo(-20, 24); c.lineTo(-96, 26); c.closePath(); c.fill(); c.stroke(); c.restore();
        },
        over() { const a = S.hint, f = F.find((z) => z.hp); if (a && f && S.phase !== 'wait') S.finger(f.x + Math.sin(S.t * 4) * 34, f.y - 30, a); },
      };
    });
  }

  // ── 미용실: 손님 새봄이 ──
  const K = { s: 3.5, x: 388, y: 24 }, kx = (x) => K.x + x * K.s, ky = (y) => K.y + y * K.s, GUEST = V('kid_saebom');
  function salonBg(c, v) { c.fillStyle = '#fbe6f0'; c.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0); c.fillStyle = 'rgba(244,190,216,.45)'; for (let x = Math.floor(v.x0 / 120) * 120; x < v.x1; x += 120) c.fillRect(x, v.y0, 56, v.y1 - v.y0); c.fillStyle = '#eaf7fc'; c.strokeStyle = '#e3a94f'; c.lineWidth = 22; c.beginPath(); c.ellipse(640, 270, 400, 330, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#fff3b0'; for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(640 + Math.cos(i / 16 * TAU) * 400, 270 + Math.sin(i / 16 * TAU) * 330, 12, 0, TAU); c.fill(); } }
  function cape(c, v) { c.fillStyle = '#8fd0ee'; c.strokeStyle = '#4b93b8'; c.lineWidth = 8; c.beginPath(); c.moveTo(560, ky(121)); c.quadraticCurveTo(643, ky(128), 726, ky(121)); c.bezierCurveTo(850, 500, 930, 600, 960, v.y1 + 30); c.lineTo(326, v.y1 + 30); c.bezierCurveTo(356, 600, 436, 500, 560, ky(121)); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.strokeStyle = '#4b93b8'; c.lineWidth = 6; rr(c, 556, ky(119), 174, 30, 14); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(430 + (i * 97) % 430, 540 + (i * 53) % 170, 10, 0, TAU); c.fill(); } }
  function shampoo(o) {
    return C.wash(Object.assign({}, o, { src: GUEST, hair: { H: 280 * K.s, top: K.y, back: salonBg, front: (c, S) => cape(c, S.view),
      inside: (u, w) => { const x = u * 144, y = w * 280; return y < 118 && Math.hypot((x - 72) / 48, (y - 84) / 42) > 1 && !(y > 104 && x > 34 && x < 110); },
      lines: { wSoap: SAY.shSoap, wHalf: SAY.shHalf, wRinse: SAY.shRinse, wDry: SAY.shDry, wEnd: SAY.shEnd } } }));
  }
  function cut(o) {
    return C.stage(o, '머리 다듬기', '✂️', (S) => {
      const im = pic(GUEST), END = ky(118), L = [], left = [], fall = []; let snip = 0, hand = { x: 1080, y: 330 }, puff = 0;
      [[5, 41], [103, 139]].forEach((r, sd) => { for (let i = 0; i < 6; i++) { const x = kx(r[0] + (r[1] - r[0]) * (i + 0.5) / 6); L.push({ x, sd, y: END - 20, r: 24, len: 650 - Math.abs(i - 2.5) * 12 + (i % 2) * 16, mess: 1, seed: i * 1.9 + sd }); } });
      const W = (41 - 5) / 6 * K.s + 9, combs = L.map((q) => q);
      const combing = (q, d, dy) => { if (dy <= 0) return; let on = 0; combs.forEach((h) => { if (Math.abs(h.x - q.x) < 48 && q.y > 200 && h.mess) { h.mess = Math.max(0, h.mess - dy / 420); on = 1; if (h.mess < 0.08) { h.mess = 0; S.twinkle(h.x, 480, 24); S.sfx('letter'); } } }); if (on) S.tick('foot', 150); if (S.phase === 'comb' && L.every((h) => !h.mess)) { S.sfx('good'); S.go('wait'); S.later(600, () => S.go('cut', SAY.cut)); } };
      function chop(q) { let on = 0; L.forEach((h) => { const y = Math.max(END, q.y); if (Math.abs(h.x - q.x) < 34 && q.y > END - 60 && y < h.len - 24) { fall.push({ x: h.x, y, h: h.len - y, v: 0, r: 0, w: rnd(-1.4, 1.4) }); h.len = y < END + 34 ? END : y; on = 1; if (left.length < 16) left.push({ x: h.x + rnd(-50, 50), y: rnd(540, 650), r: rnd(0, 3), v: 1 }); } }); if (on) { snip = 1; S.sfx('tap'); } if (S.phase === 'cut' && L.every((h) => h.len <= END)) { S.sfx('good'); S.go('wait'); S.later(900, () => S.go('blow', SAY.blow)); } }
      function blow(q, dt) { puff = 1; left.forEach((z) => { if (z.v && Math.hypot(z.x - q.x + 70, z.y - q.y) < 150) { z.v = 0; z.fx = rnd(-700, -300); z.fy = rnd(-260, -40); } }); void dt; if (S.phase === 'blow' && left.every((z) => !z.v)) { S.sfx('fanfare'); S.go('end', SAY.cutEnd); for (let i = 0; i < 10; i++) S.twinkle(640 + rnd(-300, 300), 260 + rnd(-220, 220), rnd(28, 54), i * 0.1); } }
      function lock(c, x, y0, y1, h) { // 머리카락 한 묶음: 끝이 뾰족하게 모인다. 안 빗은 머리는 구불구불
        const m = h.mess * 24, n = 12, pt = (i, s) => { const u = i / n, w = W * 0.62 * (u > 0.72 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.72) / 0.28, 2))) : 1); return [x + s * w + Math.sin(i * 1.1 + h.seed * 3) * m * u, y0 + (y1 - y0) * u]; };
        c.beginPath(); for (let i = 0; i <= n; i++) c.lineTo(...pt(i, -1)); for (let i = n; i >= 0; i--) c.lineTo(...pt(i, 1)); c.closePath();
      }
      return {
        bg: '#fbe6f0', start: () => S.go('comb', SAY.comb), dbg: () => ({ L, left, END }),
        down(q) { hand = { x: q.x, y: q.y }; if (S.phase === 'cut') { snip = 1; chop(q); } },
        move(q, d, dx, dy) { if (S.phase === 'comb') combing(q, d, dy); else if (S.phase === 'cut') chop(q); },
        hit() { const ph = S.phase; if (ph === 'comb') { const h = L.find((z) => z.mess); if (h) for (let i = 0; i < 15; i++) combing({ x: h.x, y: 400 }, 30, 30); } else if (ph === 'cut') { const h = L.find((z) => z.len > END); if (h) chop({ x: h.x, y: END }); } else if (ph === 'blow') { const z = left.find((e) => e.v); if (z) blow({ x: z.x + 70, y: z.y }, 0); } },
        update(dt, since) {
          ease(S, dt, hand, S.hold ? S.p : { x: 1080, y: 330 }); snip = Math.max(0, snip - dt * 5); puff = Math.max(0, puff - dt * 3); if (S.phase === 'blow' && S.hold) { blow(S.p, dt); S.tick('whoosh', 380); }
          for (let i = fall.length - 1; i >= 0; i--) { const f = fall[i]; f.v += 900 * dt; f.y += f.v * dt; f.r += f.w * dt; if (f.y > 900) fall.splice(i, 1); } left.forEach((z) => { if (!z.v) { z.x += z.fx * dt; z.y += z.fy * dt; z.r += dt * 6; } });
          if (S.phase === 'end' && since > 2.2) S.finish();
        },
        bar: () => { const cb = 1 - L.reduce((n, h) => n + h.mess, 0) / L.length; return S.phase === 'end' ? 1 : S.phase === 'comb' ? cb * 0.35 : S.phase === 'blow' ? 0.85 + (left.length ? left.filter((z) => !z.v).length / left.length : 1) * 0.15 : 0.35 + L.filter((h) => h.len <= END).length / L.length * 0.5; },
        draw(c) {
          const v = S.view; salonBg(c, v); if (ok(im)) c.drawImage(im, K.x, K.y, 144 * K.s, 280 * K.s); cape(c, v);
          const LK = L.filter((h) => h.len > END + 2); c.lineJoin = 'round'; c.fillStyle = c.strokeStyle = '#3d2113'; c.lineWidth = 12; LK.forEach((h) => { lock(c, h.x, ky(92), h.len, h); c.stroke(); });
          LK.forEach((h) => { const g = c.createLinearGradient(h.x - W * 0.6, 0, h.x + W * 0.6, 0); g.addColorStop(0, '#6b3f24'); g.addColorStop(0.45, '#8d5836'); g.addColorStop(1, '#6b3f24'); c.fillStyle = g; lock(c, h.x, ky(92), h.len, h); c.fill(); });
          if (ok(im)) c.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight * 118 / 280, K.x, K.y, 144 * K.s, 118 * K.s); // 얼굴과 단발은 긴 머리 앞에
          fall.forEach((f) => { c.save(); c.translate(f.x, f.y); c.rotate(f.r); c.fillStyle = '#7f4d2e'; c.strokeStyle = '#3d2113'; c.lineWidth = 5; c.beginPath(); c.moveTo(-W / 2, 0); c.lineTo(W / 2, 0); c.quadraticCurveTo(W * 0.5, f.h * 0.8, 0, f.h); c.quadraticCurveTo(-W * 0.5, f.h * 0.8, -W / 2, 0); c.closePath(); c.fill(); c.stroke(); c.restore(); });
          if (S.phase !== 'comb') left.forEach((z) => { c.save(); c.translate(z.x, z.y); c.rotate(z.r); c.strokeStyle = '#6b3f24'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 20, 0.2, 2); c.moveTo(-14, 10); c.lineTo(18, 16); c.stroke(); c.restore(); });
          if (S.phase === 'cut') { c.strokeStyle = '#ff5a8a'; c.lineWidth = 7; c.setLineDash([18, 14]); c.beginPath(); c.moveTo(kx(-4), END + 8); c.lineTo(kx(46), END + 8); c.moveTo(kx(98), END + 8); c.lineTo(kx(148), END + 8); c.stroke(); c.setLineDash([]); }
        },
        over(c) {
          const a = S.hint, ph = S.phase, u = (S.t * 0.8) % 1;
          if (ph === 'comb') { const h = a && L.find((z) => z.mess), x = h ? h.x + 20 : hand.x, y = h ? 300 + u * 300 : hand.y; c.save(); c.translate(x, y); c.fillStyle = '#ff9fc0'; c.strokeStyle = '#b04f78'; c.lineWidth = 6; rr(c, -78, -44, 156, 34, 14); c.fill(); c.stroke(); for (let i = 0; i < 9; i++) { c.fillRect(-70 + i * 16.5, -12, 8, 52); } rr(c, 70, -42, 120, 28, 13); c.fill(); c.stroke(); c.restore(); if (h) S.finger(x + 100, y - 10, a); }
          else if (ph === 'cut') { const h = a && L.find((z) => z.len > END), x = h ? h.x + Math.sin(S.t * 3) * 30 : hand.x, y = h ? END + 6 : hand.y, op = 0.12 + (S.hold || h ? Math.abs(Math.sin(S.t * 12)) * 0.3 : 0.2); c.save(); c.translate(x, y); [-1, 1].forEach((s) => { c.save(); c.rotate(s * op); c.fillStyle = '#dfe6ee'; c.strokeStyle = '#6c7886'; c.lineWidth = 5; c.beginPath(); c.moveTo(-76, 0); c.lineTo(66, -s * 15); c.lineTo(66, s * 5); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = '#c43d6b'; c.lineWidth = 15; c.beginPath(); c.ellipse(112, s * 20, 40, 25, 0, 0, TAU); c.stroke(); c.restore(); }); c.fillStyle = '#6c7886'; c.beginPath(); c.arc(54, 0, 9, 0, TAU); c.fill(); c.restore(); if (h) S.finger(x + 110, y + 20, a); }
          else if (ph === 'blow') { const z = a && left.find((e) => e.v), x = z ? z.x + 110 : hand.x, y = z ? z.y : hand.y; c.save(); c.translate(x, y); if (S.hold || z) { c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 8; c.lineCap = 'round'; for (let i = -1; i < 2; i++) { c.beginPath(); const w = (S.t * 300 + i * 40) % 90; c.moveTo(-70 - w, i * 24); c.quadraticCurveTo(-110 - w, i * 24 - 12, -150 - w, i * 24); c.stroke(); } } c.fillStyle = '#b06be0'; c.strokeStyle = '#6a3492'; c.lineWidth = 7; rr(c, 20, 20, 42, 110, 18); c.fill(); c.stroke(); rr(c, -54, -42, 150, 84, 40); c.fill(); c.stroke(); c.fillStyle = '#4b3a5c'; rr(c, -72, -30, 26, 60, 8); c.fill(); c.restore(); if (z) S.finger(x + 30, y + 80, a); }
        },
      };
    });
  }
  window.Craft = { till, seed, water, harvest, fire, shampoo, cut, SAY, KIND, lines: () => Object.values(SAY) };
})();
