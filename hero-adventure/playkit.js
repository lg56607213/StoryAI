/* 놀이 도구 모음 — 장소(놀이터 · 운동센터 · 게임월드)에서 다섯 친구(별이 · 부리 · 부기 · 파도 · 초코)와 같이 하는 놀이가 같이 쓰는 것들.
   늦게 받는 파일(village.js extLoad). pg_games.js · gym.js · arcade.js 보다 먼저 받는다.
   · 친구: 역할과 성격(길잡이 · 겁 많은 도전자 · 규칙 선생님 · 운동 짝꿍 · 숨기 대장), 얼굴, 목소리(단짝 녹음이 있으면 그 목소리, 없으면 기기 TTS)
   · 초대 카드 → 놀이 장면(걷는 마을 위에 덮는 그림판) → 결과(별 · 우정 하트 · 도장 · 장면 카드) 의 틀
   · 그림판 놀이의 뼈대(1280×720 기준 좌표를 화면에 맞춘다), 차례 띠, 때맞추기 막대, 힘 막대, 누르고 있기 단추
   window.PlayKit = { init, PALS, pal, face, img, open, scene, result, station, lines, palLines, ... } */
(function () {
  'use strict';
  let C = null, cur = null; // C: village.js 가 넘겨준 것 · cur: 열려 있는 놀이 장면
  const $ = (q, el = document) => el.querySelector(q);
  const VW = 1280, VH = 720;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const bare = (t) => String(t || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const bat = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };
  const josa = (w, a, b) => (bat(w) ? a : b);
  const W = () => C.W();

  // ── 다섯 친구 ──
  // 성격은 놀이 결과(친구 차례의 기록)와 응원하는 말에 쓴다. 아이와 견주는 순위는 없다
  const PALS = [
    { id: 'byeol', name: '별이', role: '길잡이', art: 'npc_byeol', col: '#ffd0f0', skill: 0.6, cheer: ['반짝! 할 수 있어!', '우와, 멋지다!', '내가 응원할게!'], win: '반짝반짝! 해냈다!', lose: '괜찮아, 다음엔 더 잘될 거야!' },
    { id: 'buri', name: '부리', role: '겁 많은 도전자', art: 'npc_buri', col: '#cfe8ff', skill: 0.4, cheer: ['나도 조금 떨리지만… 해 보자!', '무서워도 해 보는 게 용감한 거래!', '와, 대단해!'], win: '해냈다! 무서웠는데 해냈어!', lose: '으앙, 아쉬워. 그래도 재밌었어!' },
    { id: 'kkamnyang', name: '부기', role: '규칙 선생님', art: 'npc_kkamnyang', col: '#ffe7b0', skill: 0.5, cheer: ['규칙을 잘 지켰어, 부엉!', '차례를 기다리면 더 재미있어!', '잘 보고 딱 맞춰 봐!'], win: '부엉부엉! 딱 맞았다!', lose: '부엉, 조금 빗나갔네. 다시 해 보자!' },
    { id: 'pado', name: '파도', role: '운동 짝꿍', art: 'npc_pado', col: '#bfefff', skill: 0.8, cheer: ['달리자, 달리자!', '좋아, 그 느낌이야!', '같이 하니까 신난다!'], win: '첨벙! 신나게 해냈어!', lose: '아쉽다! 한 번 더 하자!' },
    { id: 'choco', name: '초코', role: '숨기 대장', art: 'npc_choco', col: '#ffe0c0', skill: 0.7, cheer: ['헤헤, 나 잡아 봐라!', '바나나처럼 쭉쭉!', '재밌다, 재밌어!'], win: '헤헤, 내가 해냈지롱!', lose: '에이, 다음엔 꼭!' },
  ];
  const BY = {}; PALS.forEach((p) => { BY[p.id] = p; });
  const pal = (id) => BY[id];
  const ids = () => PALS.map((p) => p.id);
  /** 오늘 함께 노는 친구들의 차례(날짜로 섞는다). 초대한 친구가 있으면 맨 앞 */
  function order(host) {
    const seed = C.hash(`${C.today()}|pk|${host || ''}`), list = ids().filter((f) => f !== host);
    for (let i = list.length - 1; i > 0; i--) { const j = (seed + i * 7919) % (i + 1); [list[i], list[j]] = [list[j], list[i]]; }
    return host ? [host].concat(list) : list;
  }
  const face = (id, cls) => (id === 'me' ? `<i class="pk-face me${cls ? ` ${cls}` : ''}" style="background-image:url(${esc(C.api.face ? C.api.face() : '')})"></i>` : `<i class="pk-face${cls ? ` ${cls}` : ''}" style="background-image:url(assets/ep1/npc_${esc(id)}.webp)"></i>`);
  // 그림 받아 두기(친구 전신 · 내 캐릭터 · 소품). 아직 안 받았으면 null 을 돌려주고, 받히면 그때부터 그려진다
  const imgs = {};
  function img(src) {
    if (!src) return null;
    let im = imgs[src];
    if (!im) { im = new Image(); im.src = src; imgs[src] = im; }
    return im.complete && im.naturalWidth ? im : null;
  }
  const palImg = (id) => img(C.esrc(BY[id].art));
  const heroImg = () => img(C.api.heroSrc ? C.api.heroSrc() : '');
  const artImg = (id) => (C.ART()[id] ? img(C.vsrc(id)) : null);
  /** 그림을 세운다(발 자리 x,y · 키 h). 그림이 없으면 이모지 */
  function draw(ctx, im, x, y, h, o) {
    o = o || {};
    if (!im) { if (o.emoji) { ctx.save(); ctx.font = `${Math.round(h * 0.8)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(o.emoji, x, y - h * 0.1); ctx.restore(); } return; }
    const w = im.naturalWidth * (h / im.naturalHeight);
    ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); if (o.flip) ctx.scale(-1, 1); if (o.alpha != null) ctx.globalAlpha = o.alpha;
    ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore();
  }
  function shadow(ctx, x, y, r, a) { ctx.save(); ctx.globalAlpha = a == null ? 0.18 : a; ctx.fillStyle = '#243018'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.36, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  const FONT = '"Jua", "Gowun Dodum", "Malgun Gothic", sans-serif';
  function text(ctx, t, x, y, size, color, align, bg) {
    ctx.save(); ctx.font = `${size}px ${FONT}`; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    if (bg) { const w = ctx.measureText(t).width + size * 0.9, h = size * 1.5, l = align === 'left' ? x - size * 0.45 : align === 'right' ? x - w + size * 0.45 : x - w / 2; ctx.fillStyle = bg; rr(ctx, l, y - h / 2, w, h, h / 2); ctx.fill(); }
    ctx.fillStyle = color || '#4a3826'; ctx.fillText(t, x, y); ctx.restore();
  }
  function rr(ctx, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  /** 말풍선(그림판 안): 글은 세로 가운데, 꼬리는 아래 */
  function bubble(ctx, t, x, y, size) {
    size = size || 24; ctx.save(); ctx.font = `${size}px ${FONT}`;
    const w = ctx.measureText(t).width + size * 1.2, h = size * 1.7;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.lineWidth = 3; rr(ctx, x - w / 2, y - h, w, h, h / 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 8, y - 2); ctx.lineTo(x + 8, y - 2); ctx.lineTo(x, y + 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a3826'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y - h / 2); ctx.restore();
  }
  /** 하늘과 땅(놀이터 바깥 그림): 위 하늘 · 아래 잔디. 밤이면 어둡게 */
  function sky(ctx, o) {
    o = o || {}; const night = (C.sky0() || {}).part === 3, hz = o.horizon || 440;
    const g = ctx.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, night ? '#2a3b6b' : '#9fd8ff'); g.addColorStop(1, night ? '#55639a' : '#e6f6ff'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, hz);
    ctx.fillStyle = o.ground || (night ? '#5d8a4e' : '#a6db7f'); ctx.fillRect(0, hz, VW, VH - hz);
    ctx.fillStyle = o.ground2 || (night ? '#4e7741' : '#8fcf63'); for (let x = -40; x < VW; x += 160) { ctx.beginPath(); ctx.ellipse(x + 80, hz + 10, 110, 14, 0, 0, Math.PI * 2); ctx.fill(); }
    if (!night) { ctx.fillStyle = 'rgba(255,255,255,.9)'; [[180, 90, 1], [640, 60, 0.8], [1080, 110, 1.1]].forEach(([x, y, k]) => { ctx.beginPath(); ctx.ellipse(x, y, 70 * k, 26 * k, 0, 0, Math.PI * 2); ctx.ellipse(x - 40 * k, y + 8, 40 * k, 20 * k, 0, 0, Math.PI * 2); ctx.ellipse(x + 44 * k, y + 6, 46 * k, 22 * k, 0, 0, Math.PI * 2); ctx.fill(); }); }
    else { ctx.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { const x = (i * 331) % VW, y = (i * 197) % (hz - 60); ctx.globalAlpha = 0.4 + (i % 3) * 0.2; ctx.fillRect(x, y, 3, 3); } ctx.globalAlpha = 1; }
  }

  // ── 말하기 ──
  /** 친구가 말한다: 장면 위 말풍선 + 목소리(단짝 녹음이 있으면 그 목소리) */
  function say(fid, t, o) {
    if (!cur) return;
    const el = cur.el.querySelector('.pk-cheer'), p = BY[fid];
    el.hidden = false; el.innerHTML = `${p ? face(fid) : '<i class="pk-face narr">📣</i>'}<p>${p ? `<b>${p.name}</b>` : ''}${esc(t)}</p>`;
    clearTimeout(cur.cheerT); cur.cheerT = setTimeout(() => { el.hidden = true; }, o && o.ms || 3800);
    if (o && o.silent) return;
    if (p && C.api.speakBy) C.api.speakBy(t, fid); else C.say(t);
  }
  const narr = (t, o) => say(null, t, o);
  /** 친구가 한마디 응원한다(날짜와 몇 번째인지로 고른다) */
  function cheer(fid, n) { const p = BY[fid]; say(fid, p.cheer[(C.hash(`${C.today()}|${fid}`) + (n || 0)) % p.cheer.length]); }

  // ── 놀이 장면 ──
  /** 걷는 마을 위에 놀이 장면을 연다. o: { id, name, icon, bg(css), host, friends[] }. 돌려주는 S 로 그림판 · 띠 · 단추를 다룬다 */
  function scene(o) {
    if (cur) cur.close(true);
    const el = document.createElement('div');
    el.className = 'pk-scene'; if (o.bg) el.style.background = o.bg;
    el.innerHTML = `<canvas class="pk-cv" aria-label="${esc(o.name)}"></canvas><div class="pk-top"><button class="round-btn pk-back" aria-label="그만하고 돌아가기">←</button><span class="pk-turns"></span><span class="pk-pill">${o.icon || ''} ${esc(o.name)}</span><span class="pk-meter" hidden></span></div>
      <div class="pk-cheer" hidden></div><div class="pk-tip" hidden></div><div class="pk-bar"></div>`;
    $('#townWorld').appendChild(el);
    // 놀이 장면이 위쪽 ← 를 가리므로 장면 안에도 ← 를 둔다. 언제 눌러도 열린 창과 장면을 닫고 마을로 돌아간다
    el.querySelector('.pk-back').addEventListener('click', (e) => { e.stopPropagation(); if (cur === S) back(); });
    W().busy = true; C.api.hush();
    $('#townTitle').textContent = `${o.icon || ''} ${o.name}`;
    const cv = el.querySelector('.pk-cv'), ctx = cv.getContext('2d');
    const S = cur = { id: o.id, name: o.name, icon: o.icon, host: o.host, friends: o.friends || order(o.host), el, cv, ctx, alive: true, timers: [], k: 1, ox: 0, oy: 0, W: 1, H: 1, g: null, raf: 0, last: 0, t: 0, done: false };
    const fit = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; const dpr = Math.min(window.devicePixelRatio || 1, 2); S.W = w; S.H = h; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); S.k = Math.min(w / VW, h / VH); S.ox = (w - VW * S.k) / 2; S.oy = (h - VH * S.k) / 2; S.dpr = dpr; };
    fit(); S.fit = fit; window.addEventListener('resize', fit);
    const frame = (now) => {
      if (!S.alive) return;
      const dt = Math.min(0.05, (now - (S.last || now)) / 1000); S.last = now; S.t += dt;
      if (S.g) {
        if (S.g.update) S.g.update(dt);
        ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.clearRect(0, 0, S.W, S.H);
        ctx.setTransform(S.dpr * S.k, 0, 0, S.dpr * S.k, S.ox * S.dpr, S.oy * S.dpr);
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VW, VH); ctx.clip();
        if (S.g.draw) S.g.draw(ctx, S);
        ctx.restore();
      }
      S.raf = requestAnimationFrame(frame);
    };
    S.raf = requestAnimationFrame(frame);
    const vp = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left - S.ox) / S.k, y: (e.clientY - r.top - S.oy) / S.k }; };
    cv.addEventListener('pointerdown', (e) => { if (!S.g || !S.alive) return; try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 괜찮다 */ } S.ptr = e.pointerId; if (S.g.down) S.g.down(vp(e), e); });
    cv.addEventListener('pointermove', (e) => { if (!S.g || S.ptr !== e.pointerId) return; if (S.g.move) S.g.move(vp(e), e); });
    const up = (e) => { if (!S.g || S.ptr !== e.pointerId) return; S.ptr = null; if (S.g.up) S.g.up(vp(e), e); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    S.stage = (g) => { S.g = g; if (g.layout) g.layout(S); };
    S.later = (ms, fn) => { const t = setTimeout(() => { if (S.alive) fn(); }, ms); S.timers.push(t); return t; };
    S.wait = (ms) => new Promise((res) => S.later(ms, res));
    S.tip = (t, o) => { // 안내 띠: 몇 초 뒤 저절로 접힌다(놀이 화면·막대·내 캐릭터를 오래 가리지 않게). o.stay 면 그대로 둔다
      const q = el.querySelector('.pk-tip'); clearTimeout(S.tipT); if (!t) { q.hidden = true; return; } q.hidden = false; q.textContent = t; if (!(o && o.silent)) C.say(t);
      if (!(o && o.stay)) S.tipT = setTimeout(() => { if (q.textContent === t) q.hidden = true; }, Math.max(4500, t.length * 120));
    };
    S.meter = (html) => { const m = el.querySelector('.pk-meter'); m.hidden = !html; m.innerHTML = html || ''; };
    /** 차례 띠: 친구 얼굴들과 나. now 는 지금 차례인 사람(id 또는 'me'), score: {id: 글} */
    S.turns = (list, now, score) => { el.querySelector('.pk-turns').innerHTML = list.map((f) => `<span class="pk-turn${f === now ? ' now' : ''}">${face(f)}<em>${score && score[f] != null ? esc(score[f]) : (f === 'me' ? '나' : BY[f].name)}</em></span>`).join(''); };
    /** 아래 단추 줄. html 을 통째로 넣고 [data-pk] 로 받는다 */
    S.bar = (html, on) => { const b = el.querySelector('.pk-bar'); b.innerHTML = html || ''; b.onclick = on ? (e) => { const t = e.target.closest('[data-pk]'); if (t) on(t.dataset.pk, t, e); } : null; return b; };
    /** 큰 단추 하나(톡 누르기) */
    S.button = (label, fn, cls) => S.bar(`<button class="pk-btn ${cls || ''}" data-pk="go">${label}</button>`, (k) => { if (k === 'go') fn(); });
    /** 누르고 있기 단추: down → (잡고 있는 동안 tick) → up */
    S.hold = (label, h, cls) => {
      const b = S.bar(`<button class="pk-btn hold ${cls || ''}" data-pk="hold">${label}</button>`), btn = b.querySelector('button');
      let on = false, id = null;
      const start = (e) => { if (on || S.done) return; on = true; id = e.pointerId; try { btn.setPointerCapture(e.pointerId); } catch (err) { /* 괜찮다 */ } btn.classList.add('on'); if (h.down) h.down(); };
      const end = (e) => { if (!on || (e && id !== e.pointerId)) return; on = false; btn.classList.remove('on'); if (h.up) h.up(); };
      btn.addEventListener('pointerdown', start); btn.addEventListener('pointerup', end); btn.addEventListener('pointercancel', end); btn.addEventListener('lostpointercapture', end);
      S.holdOff = () => end(null);
      return btn;
    };
    S.say = say; S.narr = narr; S.cheer = cheer;
    S.close = (silent) => {
      if (!S.alive) return;
      S.alive = false; cancelAnimationFrame(S.raf); S.timers.forEach(clearTimeout); clearTimeout(S.cheerT);
      window.removeEventListener('resize', fit);
      el.remove(); if (cur === S) cur = null;
      W().busy = false; if (!silent) { C.api.hush(); C.hud(); }
    };
    return S;
  }
  const open = () => cur;
  /** ← 를 눌렀다(village.js back): 장면이 열려 있으면 닫는다 */
  function back() { if (!cur) return false; const S = cur; C.closeOverlay(); S.close(); C.sfx('tap'); return true; }
  function leave() { if (cur) cur.close(true); C.closeOverlay(); }

  // ── 초대 카드 → 놀이 → 결과 ──
  /** 놀이 하나를 통째로 연다. o: { id, name, icon, host, steps:[3], intro, run(S) } */
  function play(o) {
    const host = o.host || order()[0], p = BY[host], inv = window.Places && window.Places.invite();
    const invited = inv && inv.g === o.id && !inv.done;
    const d = window.Places ? window.Places.D() : { stamps: [] };
    const line = o.intro || `같이 ${o.name} 하자!`;
    C.overlay(`<div class="pk-inv">${face(host, 'big')}<div class="pk-inv-txt"><b>${esc(p.name)}</b><p>${esc(line)}</p></div></div>
      <ol class="pk-steps">${(o.steps || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      <p class="pk-stamps">오늘의 도전 도장 ${['first', 'invite', 'friends'].map((k) => (d.stamps.includes(k) ? '🟡' : '⚪')).join('')}${invited ? ' · 💌 초대받은 놀이예요!' : ''}</p>
      <div class="pk-inv-btns"><button class="big-btn ghost" data-x>다음에</button><button class="big-btn go" data-pk="go">같이 하자! ▶</button></div>`, (e) => {
      if (!e.target.closest('[data-pk="go"]')) return;
      C.sfx('good'); C.closeOverlay(); C.api.hush();
      const S = scene({ id: o.id, name: o.name, icon: o.icon, host, bg: o.bg, friends: order(host) });
      S.steps = o.steps || [];
      try { o.run(S); } catch (err) { console.error(err); S.close(); }
    });
    if (C.api.speakBy) C.api.speakBy(line, host); else C.say(line);
    C.later(2200, () => { if ((o.steps || []).length && $('#town .vl-over')) C.say(o.steps.join(' ')); });
  }
  /** 놀이가 끝났다. o: { icon, title, sub, say, friends[], scene, again(), record:{key,val,unit} } */
  function result(S, o) {
    if (!S.alive) return;
    S.done = true; S.bar(''); S.tip(null); if (S.holdOff) S.holdOff();
    const Play = window.Play, stars = Play && Play.prize ? Play.prize(S.id) : 0;
    let rec = null;
    if (o.record && window.Places) { const b = window.Places.D().best, k = o.record.key || S.id, old = b[k]; rec = { old, val: o.record.val, unit: o.record.unit || '', best: old == null || (o.record.lower ? o.record.val < old : o.record.val > old) }; if (rec.best) b[k] = o.record.val; if (window.Gym) window.Gym.meetCheck(k, rec); } // lower: 달리기처럼 작을수록 좋은 기록
    const pl = window.Places ? window.Places.played(S.id, { icon: o.icon || S.icon, title: bare(o.title), scene: o.scene, friends: o.friends || S.friends, stars }) : { html: '' };
    C.api.persist(); C.refresh();
    C.sfx('fanfare'); C.api.confetti(30);
    const lines = [o.say || bare(o.title)]; if (rec && rec.best && rec.old != null) lines.push(SAY.newRecord); if (stars) lines.push(Play.PRIZE_SAY);
    C.say(lines);
    C.overlay(`<div class="rays"></div><div class="pk-res-em">${o.icon || S.icon || '🎉'}</div><h2>${o.title}</h2>${o.sub ? `<p class="pk-res-sub">${o.sub}</p>` : ''}
      ${rec ? `<p class="pk-rec">${rec.best && rec.old != null ? '🏳️ 새 기록! ' : ''}${esc(rec.val)}${esc(rec.unit)}${rec.old != null && !rec.best ? ` · 내 최고 기록 ${esc(rec.old)}${esc(rec.unit)}` : ''}</p>` : ''}
      <p class="play-prize${stars ? '' : ' got'}">${stars ? `⭐ 별 ${stars}개를 받았어요!` : '오늘 별은 벌써 받았어요. 내일 또 받아요!'}</p>
      <div class="pk-hearts">${(o.friends || S.friends).map((f) => `<span>${face(f)}<b>💗+1</b></span>`).join('')}</div>${pl.html || ''}
      <div class="pk-inv-btns"><button class="big-btn ghost" data-pk="again">한 번 더</button><button class="big-btn go" data-pk="done">이야기에 붙이기 ▶</button></div>`, (e) => {
      const b = e.target.closest('[data-pk]'); if (!b) return;
      C.sfx('good'); C.closeOverlay(); C.api.hush();
      // 한 번 더: 끝난 장면을 먼저 닫는다. 그래야 다음 단계(노래 고르기·초대 카드)를 X 로 닫아도 빈 장면에 갇히지 않는다
      S.close(); if (b.dataset.pk === 'again' && o.again) o.again();
    });
    // ← 로 결과를 닫으면 장면도 닫는다
    const ov = $('#town .vl-over'); if (ov) ov.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) S.close(); });
  }

  // ── 마을에 세우는 놀이 자리(마커) ──
  /** 걸어가서 누르는 놀이 자리. 그림이 없어도 둥근 마커와 이모지로 선다. badge '!' 는 오늘의 초대 */
  function station(out, o) {
    const inv = window.Places && window.Places.invite(), hot = inv && inv.g === o.id && !inv.done;
    const e = C.art(o.art || '', o.x, o.y, o.h || 150, { id: `pk_${o.id}`, name: o.name, nameSize: 16, emoji: o.icon, reach: 170, badge: hot ? '💌' : null, col: o.col || { r: 40 }, label: o.label || `${o.icon} ${o.name} 하기`, act: () => { C.sfx('good'); o.start(); } });
    if (!e.src) e.draw = (c, en, G) => { // 그림이 아직 없으면: 바닥 고리 + 둥실 떠 있는 이모지
      const t = W().now(), bob = Math.sin(t * 3 + o.x) * 6;
      c.save(); c.globalAlpha = 0.9; c.strokeStyle = hot ? '#ff8a3d' : '#fff'; c.lineWidth = 6; c.beginPath(); c.ellipse(en.x, en.y, 52, 20, 0, 0, Math.PI * 2); c.stroke(); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); c.restore();
      c.save(); c.font = `64px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(o.icon, en.x, en.y - 30 - bob); c.restore();
    };
    out.push(e);
    return e;
  }

  // ── 때맞추기 막대(그네 · 줄다리기): 표시가 왔다 갔다 하고, 초록 구역에서 누른다 ──
  /** 막대 위치 0..1 을 돌려주는 함수를 받아 그린다. zone: [a, b] */
  function timingBar(ctx, x, y, w, pos, zone, label) {
    ctx.save();
    ctx.fillStyle = '#fff'; rr(ctx, x, y, w, 34, 17); ctx.fill(); ctx.strokeStyle = '#e2b865'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#5dbb5e'; rr(ctx, x + w * zone[0], y + 4, w * (zone[1] - zone[0]), 26, 13); ctx.fill();
    ctx.fillStyle = '#ff8a3d'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + w * pos, y + 17, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (label) text(ctx, label, x + w / 2, y - 24, 20, '#4a3826');
    ctx.restore();
  }
  /** 힘 막대(멀리뛰기 · 농구): 0..1 */
  function powerBar(ctx, x, y, w, h, v, o) {
    ctx.save(); ctx.fillStyle = '#fff'; rr(ctx, x, y, w, h, h / 2); ctx.fill(); ctx.strokeStyle = '#e2b865'; ctx.lineWidth = 4; ctx.stroke();
    const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#9be38b'); g.addColorStop(0.6, '#ffd23b'); g.addColorStop(1, '#ff8a3d'); ctx.fillStyle = g; rr(ctx, x + 4, y + 4, Math.max(0, (w - 8) * clamp(v, 0, 1)), h - 8, (h - 8) / 2); ctx.fill();
    if (o && o.zone) { ctx.fillStyle = 'rgba(93,187,94,.35)'; ctx.fillRect(x + w * o.zone[0], y, w * (o.zone[1] - o.zone[0]), h); }
    if (o && o.label) text(ctx, o.label, x + w / 2, y - 22, 20, '#4a3826');
    ctx.restore();
  }
  /** 때맞춤 판정: 표시 pos 와 구역 가운데의 거리(0..1)로 딱 좋아 · 좋아 · 아쉬워 */
  function judge(pos, zone) {
    const c = (zone[0] + zone[1]) / 2, d = Math.abs(pos - c), hw = (zone[1] - zone[0]) / 2;
    return d <= hw * 0.45 ? 2 : d <= hw * 1.1 ? 1 : 0;
  }
  const JUDGE = [['아쉬워', '#9b876f'], ['좋아!', '#3f9142'], ['딱 좋아!', '#ff8a3d']];
  /** 친구 차례의 결과: 성격(skill)에 따라 0..1. 날마다 조금 다르다 */
  const skillOf = (fid, n) => clamp(BY[fid].skill + ((C.hash(`${C.today()}|${fid}|${n || 0}`) % 100) / 100 - 0.5) * 0.5, 0.05, 1);
  const flash = (S, t, color) => { S.fx = { t, color, at: S.t }; };
  function drawFlash(ctx, S) { const f = S.fx; if (!f) return; const a = S.t - f.at; if (a > 1.1) { S.fx = null; return; } ctx.save(); ctx.globalAlpha = a < 0.8 ? 1 : (1.1 - a) / 0.3; text(ctx, f.t, VW / 2, 250 - a * 40, 54, f.color || '#ff8a3d', 'center', 'rgba(255,255,255,.9)'); ctx.restore(); }
  function burst(S, x, y, n, colors) { S.parts = S.parts || []; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 120 + Math.random() * 260; S.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, life: 0, max: 0.6 + Math.random() * 0.5, c: (colors || ['#ffd54a', '#ff8fb8', '#7fd3ff', '#fff'])[i % 4], s: 6 + Math.random() * 8 }); } }
  function drawParts(ctx, S, dt) { const ps = S.parts || []; for (let i = ps.length - 1; i >= 0; i--) { const q = ps[i]; q.life += dt; q.vy += 500 * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.life > q.max) { ps.splice(i, 1); continue; } ctx.globalAlpha = 1 - q.life / q.max; ctx.fillStyle = q.c; ctx.fillRect(q.x - q.s / 2, q.y - q.s / 2, q.s, q.s); } ctx.globalAlpha = 1; }

  const SAY = { newRecord: '내 기록을 넘었어요! 새 기록이에요!', wait: '친구 차례예요. 응원해 줘요!', myTurn: '내 차례예요!', ready: '준비!', go: '시작!', done: '다 했어요!' };
  function lines() { const out = Object.values(SAY).concat(JUDGE.map((j) => j[0])); return out; }
  function palLines() { const out = []; PALS.forEach((p) => { p.cheer.forEach((t) => out.push([p.id, t])); out.push([p.id, p.win], [p.id, p.lose]); }); return out; }
  function init(c) { C = c; }
  window.PlayKit = { init, PALS, BY, pal, ids, order, face, img, palImg, heroImg, artImg, draw, shadow, text, rr, bubble, sky, say, narr, cheer, scene, open, play, result, station, timingBar, powerBar, judge, JUDGE, skillOf, flash, drawFlash, burst, drawParts, clamp, rnd, josa, bat, esc, bare, SAY, VW, VH, FONT };
  (window.VillageExt = window.VillageExt || []).push({ key: 'playkit', init, back, leave, lines, palLines });
})();
