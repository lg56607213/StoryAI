/* 영어 — 대기실의 '영어' 쪽. 자료(english_data.js)를 보고 단원을 만들어 낸다. 이 파일과 자료·그림 목록은 en_boot.js 가 필요할 때 받아 온다.
   단원 하나는 3~5분: 듣기 → 고르기 → 글자 맞추기(따라 쓰기) → 따라 말하기 → 복습.
   - 따라 말하기는 소리를 들려주고 아이가 말한 뒤 단추를 누르는 방식이다. 마이크·녹음·말 알아듣기는 쓰지 않는다.
   - 글자는 글자 조각을 눌러 맞춘다(자판으로 치지 않는다).
   - 별: 단원의 단계마다 하루 한 번 1개, 알파벳은 글자마다 하루 한 번 1개(예전 기초 공부와 같은 기록을 쓴다), 복습 놀이와 오늘의 복습도 하루 한 번 1개.
   - 익힘: 다른 날 두 번, 틀리거나 도움받지 않고 맞히면 익힌 것으로 본다(낱말·단원 모두).
   - 다시 보기: 처음 배운 낱말과 틀린 낱말은 1일 → 3일 → 7일 뒤에 '오늘의 복습'으로 돌아온다. 안 온 날이 있어도 벌은 없다.
   - 영어는 기기의 영어 목소리(en-US 먼저)로 읽는다. 영어 목소리가 없는 기기에서는 소리 대신 글자를 보여 준다. */
(function () {
  'use strict';
  const D = window.ENGLISH_DATA, W = D.W;
  const ART = () => window.ENGLISH_ART || {};
  let api = null, B = null;
  const $ = (s) => document.querySelector(s);
  const S = () => api.S, FX = () => api.FX;
  const E = () => B.state();
  const tier = () => { try { const t = api.save().town, a = t && t.edu ? t.edu.age : 2; return a >= 5 ? 2 : a >= 4 ? 1 : 0; } catch (e) { return 0; } };
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sample = (a, n) => shuffle(a).slice(0, n);
  const one = (a) => a[Math.floor(Math.random() * a.length)];
  const batchim = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c % 28 > 0; };
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TIERN = ['첫걸음', '도약', '도전'];
  const UNIT = {}; D.UNITS.forEach((u) => { UNIT[u.id] = u; });
  const HOME = {}; D.UNITS.forEach((u) => (u.words || []).forEach((w) => { if (!HOME[w]) HOME[w] = u.words; }));
  const WORDN = Object.keys(W).length;

  // ── 말하기 ────────────────────────────────────────────────
  // 한 번에 [글, 말] 여러 마디를 이어 말한다. 영어 목소리가 없는 기기에서는 영어 마디를 빼고 글자를 보여 준다.
  let muteShown = false;
  const rec = (t) => !!(api.clip && api.clip(t)); // 원어민 성우 녹음이 있는 말
  const noVoice = () => api.voice('en-US') === 'none' && !rec('dog'); // 녹음이 실려 있으면 기기에 영어 목소리가 없어도 들린다
  function muteCheck() {
    const m = noVoice();
    const el = $('#english'); if (el) el.classList.toggle('en-mute', m);
    if (m && !muteShown && $('#enNote')) { muteShown = true; $('#enNote').hidden = false; }
    return m;
  }
  function sayMix(parts, rate, on) {
    const m = muteCheck();
    const list = parts.filter((p) => p && p[0] && !(m && p[1] === 'en' && !rec(p[0]))).map(([t, l]) => [t, l === 'en' ? 'en-US' : 'ko-KR']);
    if (list.length) api.speak(list, { rate: rate || 0.82, strict: 1, on }); else api.hush();
  }
  const sayEn = (t, rate) => sayMix([[t, 'en']], rate);
  const sayKo = (t) => sayMix([[t, 'ko']], 0.95);

  // ── 그림 ──────────────────────────────────────────────────
  const SH = {
    circle: '<circle cx="50" cy="50" r="40"/>', square: '<rect x="12" y="12" width="76" height="76" rx="5"/>', triangle: '<polygon points="50,9 93,88 7,88"/>', rectangle: '<rect x="4" y="27" width="92" height="46" rx="5"/>',
    star: '<polygon points="50,5 61.8,36.5 95.6,38.2 69.1,59.3 78.2,91.8 50,73 21.8,91.8 30.9,59.3 4.4,38.2 38.2,36.5"/>', heart: '<path d="M50 88 C18 64 6 46 6 30 A22 22 0 0 1 50 24 A22 22 0 0 1 94 30 C94 46 82 64 50 88Z"/>',
    oval: '<ellipse cx="50" cy="50" rx="45" ry="29"/>', diamond: '<polygon points="50,5 86,50 50,95 14,50"/>',
  };
  const shape = (name, color, k) => `<svg class="en-shape" viewBox="0 0 100 100" aria-hidden="true"><g fill="${color || '#4f9df0'}" stroke="#3a2f25" stroke-width="${3 / (k || 1)}" stroke-linejoin="round" transform="translate(50 50) scale(${k || 1}) translate(-50 -50)">${SH[name]}</g></svg>`;
  const SIZEG = {
    big: '<circle cx="38" cy="56" r="34" class="on"/><circle cx="86" cy="80" r="10"/>', small: '<circle cx="38" cy="56" r="34"/><circle cx="86" cy="80" r="10" class="on"/>',
    long: '<rect x="4" y="26" width="92" height="16" rx="8" class="on"/><rect x="4" y="60" width="40" height="16" rx="8"/>', short: '<rect x="4" y="26" width="92" height="16" rx="8"/><rect x="4" y="60" width="40" height="16" rx="8" class="on"/>',
    tall: '<rect x="24" y="6" width="20" height="88" rx="8" class="on"/><rect x="60" y="58" width="20" height="36" rx="8"/>',
  };
  function clock(h, m) {
    const ha = ((h % 12) * 30 + m * 0.5) * Math.PI / 180, ma = m * 6 * Math.PI / 180;
    const nums = Array.from({ length: 12 }, (_, i) => { const a = ((i + 1) * 30) * Math.PI / 180; return `<text x="${(50 + Math.sin(a) * 36).toFixed(1)}" y="${(50 - Math.cos(a) * 36 + 3.6).toFixed(1)}">${i + 1}</text>`; }).join('');
    return `<svg class="en-clock" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#fff" stroke="#3a2f25" stroke-width="3.5"/><g font-size="10" text-anchor="middle" fill="#3a2f25" font-family="Jua, sans-serif">${nums}</g>
      <line x1="50" y1="50" x2="${(50 + Math.sin(ha) * 20).toFixed(1)}" y2="${(50 - Math.cos(ha) * 20).toFixed(1)}" stroke="#3a2f25" stroke-width="5" stroke-linecap="round"/>
      <line x1="50" y1="50" x2="${(50 + Math.sin(ma) * 30).toFixed(1)}" y2="${(50 - Math.cos(ma) * 30).toFixed(1)}" stroke="#e8413c" stroke-width="3.2" stroke-linecap="round"/><circle cx="50" cy="50" r="3.4" fill="#3a2f25"/></svg>`;
  }
  const DAYS3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function calendar(y, mo, mark) {
    const first = new Date(y, mo, 1).getDay(), n = new Date(y, mo + 1, 0).getDate();
    let cells = '';
    for (let i = 0; i < first; i++) cells += '<i></i>';
    for (let d = 1; d <= n; d++) cells += `<i class="${d === mark ? 'on' : ''}">${d}</i>`;
    return `<div class="en-cal"><b class="en-en">${W[`m${mo + 1}`].en}</b><div class="en-cal-grid">${DAYS3.map((d) => `<em>${d}</em>`).join('')}${cells}</div></div>`;
  }
  function glyph(g) {
    if (g.t === 'num') return `<span class="en-g num">${g.v}</span>`;
    if (g.t === 'letter') return `<span class="en-g num abc">${g.v}</span>`;
    if (g.t === 'col') return `<span class="en-g col" style="--c:${g.v}"></span>`;
    if (g.t === 'day') return `<span class="en-g cal"><i>요일</i><b>${g.v}</b></span>`;
    if (g.t === 'month') return `<span class="en-g cal"><i>달력</i><b>${g.v}</b></span>`;
    if (g.t === 'shape') return shape(g.v);
    if (g.t === 'size') return `<svg class="en-shape en-size" viewBox="0 0 100 100" aria-hidden="true">${SIZEG[g.v]}</svg>`;
    return '';
  }
  /** 낱말의 그림: 그린 그림 → 없으면 그림말. 숫자·색·요일·모양은 글자·색·도형 */
  function pic(id) {
    const w = W[id];
    if (!w) return '';
    if (w.g) return glyph(w.g);
    return ART()[w.art] ? `<img class="en-img" src="assets/english/${w.art}.webp" alt="" draggable="false">` : `<span class="en-em">${w.em}</span>`;
  }

  // ── 기록 ──────────────────────────────────────────────────
  const wstate = (id) => { const e = E(); return e.w[id] || (e.w[id] = { n: 0, ok: 0, miss: 0, days: [], last: 0 }); };
  /** 낱말을 만났다(듣기 카드) — 처음 만난 낱말은 내일 한 번 더 본다 */
  function seen(id) {
    if (!W[id]) return;
    const w = wstate(id), t = B.dayNo();
    if (!w.n && !w.due) { w.due = t + 1; w.iv = 1; }
    w.n++; w.last = t;
  }
  /** 낱말 문제에 답했다. clean = 한 번에(틀리지도 도움받지도 않고) 맞혔다 */
  function mark(id, clean) {
    if (!W[id]) return;
    const e = E(), w = wstate(id), t = B.dayNo();
    if (!w.n && !w.due) { w.due = t + 1; w.iv = 1; }
    w.n++; w.last = t; e.all = (e.all || 0) + 1;
    if (clean) {
      w.ok++; e.ok = (e.ok || 0) + 1;
      if (!w.days.includes(t)) { w.days.push(t); if (w.days.length > 2) w.days.shift(); }
      if (w.days.length >= 2) w.m = 1;
      if (w.due && w.due <= t) { w.iv = w.iv === 1 ? 3 : w.iv === 3 ? 7 : 0; w.due = w.iv ? t + w.iv : 0; }
      else if (!w.due && !w.m) { w.due = t + 7; w.iv = 7; } // 오래되어 돌아온 낱말을 맞혔다 → 한 주 뒤에 한 번 더
    } else { w.miss++; w.iv = 1; w.due = t + 1; }
  }
  /** 낱말이 걸리지 않은 답(문장·읽기·시계…)도 스스로 맞힌 비율에는 들어간다 */
  function tally(clean, words) {
    if (words && words.length) words.forEach((id) => mark(id, clean));
    else { const e = E(); e.all = (e.all || 0) + 1; if (clean) e.ok = (e.ok || 0) + 1; }
    if (R) { R.all++; if (clean) R.ok++; }
  }
  /** 별 하나 — 같은 것은 하루 한 번만 */
  function pay(key, at) {
    const e = E(), d = api.today();
    if (e.day !== d) { e.day = d; e.got = {}; }
    if (e.got[key]) { api.persist(); return false; }
    e.got[key] = 1; api.save().stars += 1; api.persist();
    starFx(at);
    return true;
  }
  function starFx(at) {
    const pill = $('#english .star-pill'), from = at || $('#enBody');
    if (pill && from && $('#english').classList.contains('active')) FX().starsTo(from, pill, 1, () => S().sfx('coin')).then(() => { $('#enStars').textContent = api.stars(); });
    else if ($('#enStars')) $('#enStars').textContent = api.stars();
  }
  const paidToday = (key) => { const e = E(); return e.day === api.today() && !!e.got[key]; };
  const ustate = (id) => { const e = E(); return e.u[id] || (e.u[id] = { n: 0, days: [], last: 0 }); };
  const wrote = (id) => ((E().w[id] || {}).wr || 0); // 손으로 끝까지 써 본 횟수
  const writeIds = (u) => u.sets.flatMap((s) => s[1]), wroteN = (u) => writeIds(u).filter(wrote).length;
  const SENT = {}; D.UNITS.filter((u) => u.kind === 'sent').forEach((u) => u.sets.forEach(([, l]) => l.forEach(([id, en, ko, p]) => { SENT[id] = { id, en, ko, p }; })));
  const sentIds = (u) => u.sets.flatMap((s) => s[1].map((l) => l[0]));
  const sentBook = () => { const e = E(); if (!e.sw || typeof e.sw !== 'object') e.sw = {}; return e.sw; }; // { 문장: 손으로 끝까지 써 본 횟수 }
  const sentN = (u) => sentIds(u).filter((id) => sentBook()[id]).length;
  const letterDone = (c) => api.study.done(`a:${c}`);
  function unitStatus(u) {
    const us = E().u[u.id] || { n: 0, days: [] };
    if (u.kind === 'alpha') { const n = D.ALPHA.filter((a) => letterDone(a[0])).length, m = D.ALPHA.every((a) => (E().w[`L_${a[0]}`] || {}).m); return m ? 'master' : n >= 26 ? 'done' : n ? 'going' : 'new'; }
    if (u.kind === 'write') { const n = wroteN(u); return n >= writeIds(u).length ? 'done' : n ? 'going' : 'new'; }
    if (u.kind === 'sent') { const n = sentN(u); return n >= sentIds(u).length ? 'done' : n ? 'going' : 'new'; }
    return us.m ? 'master' : us.n ? 'done' : us.run && us.run.i ? 'going' : 'new';
  }
  const visibleGames = () => D.GAMES.filter((g) => tier() >= g.min);
  function sectionProgress() {
    const e = E(), out = {};
    D.SECTIONS.forEach((s) => {
      if (s.id === 'game') { const gs = visibleGames(); out.game = { done: gs.filter((g) => paidToday(`g:${g.id}`)).length, total: gs.length }; return; }
      const us = D.UNITS.filter((u) => u.sec === s.id);
      out[s.id] = { done: us.filter((u) => ['done', 'master'].includes(unitStatus(u))).length, total: us.length };
    });
    e.tot = { u: D.UNITS.length, w: WORDN };
    return out;
  }

  // ── 화면 ──────────────────────────────────────────────────
  let view = { name: 'sec', sec: 'base' }, on = {}, run = 0, tracer = null, R = null, resultBack = null;
  const dbg = {}; // 시험에서 지금 문제의 정답을 들여다보는 곳
  const later = (ms, fn) => { const r = run; setTimeout(() => { if (r === run && $('#english').classList.contains('active')) fn(); }, ms); };
  const body = () => $('#enBody');
  const title = (t) => { $('#enTitle').textContent = t; $('#enStars').textContent = api.stars(); };
  function stop() { run++; if (tracer) { tracer.stop(); tracer = null; } api.hush(); R = null; }
  function open(sec) {
    view = sec === 'review' ? { name: 'review' } : { name: 'sec', sec: D.SECTIONS.some((s) => s.id === sec) ? sec : 'base' };
    api.go('english');
  }
  function enter() {
    const e = E();
    if (!e.seen) { e.seen = 1; api.persist(); }
    $('#english').className = `screen active en-t${tier()}`;
    muteCheck();
    render();
  }
  function render() {
    run++; if (tracer) { tracer.stop(); tracer = null; }
    on = {}; R = null; resultBack = null;
    body().className = `en-body v-${view.name}`;
    ({ sec: drawSec, unit: drawUnit, alpha: drawAlpha, write: drawWrite, sent: drawSent, review: startReview, game: startGame })[view.name]();
  }
  // 게스트는 기초(base)와 복습만 — 다른 곳은 회원가입 안내를 띄운다
  const guestOut = (v) => !!(api.guest && api.guest()) && !(v.name === 'review' || v.name === 'alpha' || v.name === 'write' || v.name === 'sent' || (v.name === 'sec' && v.sec === 'base') || (v.name === 'unit' && UNIT[v.id] && UNIT[v.id].sec === 'base'));
  function go(v) { if (guestOut(v)) { api.locked(); return; } api.hush(); view = v; render(); }
  function back() {
    S().sfx('tap'); api.hush();
    if (resultBack) return go(resultBack);
    if (R && R.back) return go(R.back);
    if (view.name === 'unit') return go({ name: 'sec', sec: UNIT[view.id].sec });
    if (view.name === 'alpha') return go(view.letter ? { name: 'alpha' } : { name: 'sec', sec: 'base' });
    if (view.name === 'write') return go(view.id ? { name: 'write' } : { name: 'sec', sec: 'base' });
    if (view.name === 'sent') return go(view.id ? { name: 'sent' } : { name: 'sec', sec: 'base' });
    if (view.name === 'game') return go({ name: 'sec', sec: 'game' });
    api.go('modes');
  }

  // 단원 지도
  const ST_LABEL = { new: '새 단원', going: '하는 중', done: '끝냄', master: '익힘' };
  function drawSec() {
    const sec = D.SECTIONS.find((s) => s.id === view.sec), t = tier(), n = B.due().length;
    title(`영어 · ${sec.name}`);
    body().style.setProperty('--sc', sec.color);
    const review = n ? `<button class="en-review-bar" data-ea="review">🔁 오늘의 복습 <b>${Math.min(n, 10)}개</b> — 다시 볼 낱말이 돌아왔어요 ▶</button>` : '';
    let tiles;
    if (sec.id === 'game') {
      tiles = visibleGames().map((g) => `<button class="en-unit st-${paidToday(`g:${g.id}`) ? 'done' : 'new'}" data-ea="game" data-id="${g.id}"><span class="en-u-ico">${g.icon}</span><b>${g.name}</b><small>${g.desc}</small><span class="en-u-st">${paidToday(`g:${g.id}`) ? '오늘 ⭐ 받음' : '⭐ 하루 한 번'}</span></button>`).join('');
    } else {
      tiles = D.UNITS.filter((u) => u.sec === sec.id).map((u) => {
        const st = unitStatus(u), us = E().u[u.id] || { days: [] };
        const sub = u.kind === 'alpha' ? `${D.ALPHA.filter((a) => letterDone(a[0])).length}/26 글자` : u.kind === 'write' ? `${wroteN(u)}/${writeIds(u).length} 단어` : u.kind === 'sent' ? `${sentN(u)}/${sentIds(u).length} 문장` : st === 'master' ? '★★ 두 날 스스로 해냈어요' : st === 'done' ? `스스로 해낸 날 ${us.days.length}/2` : ST_LABEL[st];
        return `<button class="en-unit st-${st}${u.tier === t ? ' rec' : ''}" data-ea="unit" data-id="${u.id}"><span class="en-u-ico${/^[A-Za-z0-9]+$/.test(u.icon) ? ' txt' : ''}">${u.kind === 'read' && W[u.pic] ? pic(u.pic) : u.icon}</span><b${u.kind === 'read' ? ' class="en-en"' : ''}>${u.name}</b><small>${esc(u.desc || `${(u.words || []).length}낱말`)}</small>
          <span class="en-u-st">${st === 'master' ? '★ ' : st === 'done' ? '✓ ' : ''}${sub}</span><i class="en-u-tier t${u.tier}">${TIERN[u.tier]}</i></button>`;
      }).join('');
      if (sec.id === 'read') tiles += (window.STORY_EN || []).map((c, i) => `<button class="en-unit story st-${api.save().done[c.id] ? 'done' : 'new'}" data-ea="story" data-id="${c.id}"><span class="en-u-ico">${c.icon || '📖'}</span><b>영어 이야기 ${i + 1}화</b><small>${esc(c.name)}</small><span class="en-u-st">${api.save().done[c.id] ? '✓ 읽었어요' : '이야기 모험으로 가요 ▶'}</span></button>`).join('');
    }
    body().innerHTML = `<p id="enNote" class="en-note" ${noVoice() ? '' : 'hidden'}>이 기기에는 영어 목소리가 없어요. 소리 대신 글자를 보여 줄게요.</p>${review}
      <div class="en-secs">${D.SECTIONS.map((s) => `<button class="en-sec${s.id === sec.id ? ' on' : ''}" data-ea="sec" data-id="${s.id}" style="--sc:${s.color}">${s.icon} ${s.name}</button>`).join('')}</div>
      <div class="en-map">${tiles}</div>`;
    sectionProgress(); api.persist();
    on = {
      sec: (el) => go({ name: 'sec', sec: el.dataset.id }), review: () => go({ name: 'review' }),
      unit: (el) => { S().sfx('good'); go(['alpha', 'write', 'sent'].includes(UNIT[el.dataset.id].kind) ? { name: UNIT[el.dataset.id].kind } : { name: 'unit', id: el.dataset.id }); },
      game: (el) => { S().sfx('good'); go({ name: 'game', id: el.dataset.id }); },
      story: () => { S().sfx('good'); api.story(); },
    };
  }

  // ── 단원 첫 화면(낱말마다 익힌 정도가 보인다) ──────────────
  const STAGES = {
    words: [['listen', '듣기'], ['choose', '고르기'], ['spell', '글자 맞추기'], ['say', '따라 말하기'], ['review', '복습']],
    quiz: [['quiz', '풀기'], ['say', '따라 말하기'], ['review', '복습']],
    talk: [['listen', '듣기'], ['order', '차례 맞추기'], ['reply', '대답 고르기'], ['role', '역할 놀이'], ['review', '복습']],
    read: [['read', '읽기'], ['quiz', '물음'], ['say', '따라 읽기']],
  };
  const dots = (id) => { const w = E().w[id]; return w && w.m ? '<i class="m">★</i>' : `<i class="${w && w.days.length ? 'h' : ''}">${w && w.days.length ? '●○' : w && w.n ? '○○' : ''}</i>`; };
  function drawUnit() {
    const u = UNIT[view.id], us = ustate(u.id), st = unitStatus(u), stages = STAGES[u.kind];
    title(u.name);
    const resume = us.run && us.run.d === api.today() && us.run.i > 0 && us.run.i < stages.length;
    const chips = stages.map(([k, n], i) => `<i class="${paidToday(`${u.id}:${k}`) ? 'ok' : ''}${resume && i === us.run.i ? ' now' : ''}">${paidToday(`${u.id}:${k}`) ? '⭐' : i + 1} ${n}</i>`).join('');
    let mid;
    if (u.kind === 'words') mid = `<div class="en-wgrid">${u.words.map((id) => `<button class="en-w" data-ea="hearw" data-id="${id}">${pic(id)}<b class="en-en">${W[id].en}</b><small>${W[id].ko}</small>${dots(id)}</button>`).join('')}</div>`;
    else if (u.kind === 'talk') mid = `<div class="en-lines">${u.lines.map(([en, ko]) => `<p><b class="en-en">${esc(en)}</b><small>${ko}</small></p>`).join('')}</div>`;
    else if (u.kind === 'read') mid = `<div class="en-lines read"><span class="en-read-pic">${pic(u.pic)}</span><p><b class="en-en">${esc(u.name)}</b><small>${u.ko} · 문장 ${u.text.length}개 · 물음 ${u.qs.length}개</small></p></div>`;
    else mid = `<div class="en-lines"><p><b class="en-en">${esc(u.desc)}</b><small>문제를 풀며 배워요. 할 때마다 문제가 달라져요.</small></p></div>`;
    body().innerHTML = `<div class="en-uhome"><div class="en-uhead"><span class="en-u-st big st-${st}">${st === 'master' ? '★★ 익힌 단원' : st === 'done' ? `✓ 끝낸 단원 · 스스로 해낸 날 ${us.days.length}/2` : ST_LABEL[st]}</span><div class="en-chips">${chips}</div>
        <button class="big-btn go" data-ea="start">${resume ? '이어서 하기 ▶' : us.n ? '한 번 더 하기 ▶' : '시작하기 ▶'}</button></div>${mid}
        <p class="en-tip">다른 날 두 번, 틀리지 않고 도움 없이 해내면 ★ 익힌 것으로 표시돼요.</p></div>`;
    on = { start: () => { S().sfx('good'); startUnit(u, resume ? us.run : null); }, hearw: (el) => { S().sfx('tap'); sayEn(W[el.dataset.id].en); } };
  }

  // ── 단계 진행 ─────────────────────────────────────────────
  function startUnit(u, resume) {
    const maker = { words: wordStages, quiz: quizStages, talk: talkStages, read: readStages }[u.kind];
    R = { u, stages: maker(u), i: resume ? resume.i : 0, ok: resume ? resume.ok : 0, all: resume ? resume.all : 0, back: { name: 'unit', id: u.id }, pay: (k) => pay(`${u.id}:${k}`, $('#enPane')), end: unitEnd };
    runStage();
  }
  function runStage() {
    const r = R, st = r.stages[r.i];
    run++; if (tracer) { tracer.stop(); tracer = null; }
    body().className = 'en-body v-stage';
    body().innerHTML = `<div class="en-steps">${r.stages.map((s, i) => `<i class="${i < r.i ? 'ok' : i === r.i ? 'now' : ''}">${i < r.i ? '✓' : i + 1} ${s.name}</i>`).join('')}</div><div class="en-prog"><i id="enBar"></i></div><div id="enPane" class="en-pane"></div>`;
    on = {};
    let fin = false; // 단추를 두 번 눌러도 단계는 한 번만 끝난다
    st.run(() => {
      if (fin || R !== r) return;
      fin = true;
      const got = r.pay ? r.pay(st.key) : false;
      r.i++;
      if (UNIT[r.u.id]) { const us = ustate(r.u.id); us.run = { d: api.today(), i: r.i, ok: r.ok, all: r.all }; api.persist(); }
      S().sfx('letter');
      if (r.i >= r.stages.length) return later(got ? 900 : 300, () => r.end());
      later(got ? 900 : 300, runStage);
    });
  }
  const bar = (i, n) => { const b = $('#enBar'); if (b) b.style.width = `${(i / n) * 100}%`; };
  const pane = () => $('#enPane');
  function unitEnd() {
    const r = R, u = r.u, us = ustate(u.id), t = B.dayNo(), ratio = r.all ? r.ok / r.all : 1, clean = ratio >= 0.8;
    us.n++; us.last = t; delete us.run;
    if (clean && !us.days.includes(t)) { us.days.push(t); if (us.days.length > 2) us.days.shift(); }
    const was = us.m; if (us.days.length >= 2) us.m = 1;
    api.persist();
    S().sfx('win'); api.confetti(us.m && !was ? 60 : 30);
    const miss = (u.words || []).filter((id) => { const w = E().w[id]; return w && w.due === t + 1 && w.iv === 1 && w.miss; });
    result({ head: us.m && !was ? '★★ 이 단원을 익혔어요!' : '단원을 끝냈어요!', ratio, lines: [us.m ? '두 날 모두 스스로 해냈어요.' : clean ? '오늘은 스스로 해냈어요. 다른 날 한 번 더 해내면 ★ 익힌 단원이 돼요.' : '틀린 것은 내일 "오늘의 복습"에서 다시 만나요. 괜찮아요!',
      miss.length ? `내일 다시 볼 낱말: ${miss.map((id) => W[id].en).join(', ')}` : ''], again: () => go({ name: 'unit', id: u.id }), list: { name: 'sec', sec: u.sec } });
    sayKo(us.m && !was ? '이 단원을 익혔어요! 참 잘했어요!' : '단원을 끝냈어요! 참 잘했어요!');
  }
  function result(o) {
    run++;
    body().className = 'en-body v-result';
    body().innerHTML = `<div class="en-result"><h2>${o.head}</h2>${o.ratio === undefined ? '' : `<p class="en-ratio">스스로 맞힌 문제 <b>${Math.round(o.ratio * 100)}%</b></p>`}${o.lines.filter(Boolean).map((l) => `<p>${esc(l)}</p>`).join('')}
      <div class="en-result-btns"><button class="big-btn ghost" data-ea="again">한 번 더</button><button class="big-btn go" data-ea="list">목록으로 ▶</button></div></div>`;
    R = null; resultBack = o.list;
    on = { again: () => { S().sfx('tap'); o.again(); }, list: () => { S().sfx('tap'); go(o.list); } };
    $('#enStars').textContent = api.stars();
  }

  // ── 고르는 문제 하나 ──────────────────────────────────────
  // q: { top 문제 그림·글, ko 우리말 안내, en 들려줄 영어, choices [{k, html, txt}], a 정답 k, words [낱말], after 맞힌 뒤 들려줄 영어, intro 처음에 읽어 줄 우리말, cls }
  function ask(q, done) {
    let clean = true, over = false;
    dbg.a = String(q.a); dbg.need = null;
    const hear = () => { if (q.en) sayEn(q.en); };
    pane().innerHTML = `<div class="en-q ${q.cls || ''}"><div class="en-q-top">${q.en ? `<button class="en-hear" data-ea="hear" aria-label="다시 듣기">${q.top || ''}<i>🔊</i></button>` : q.top || ''}<p class="en-ko">${q.ko}</p>${q.choices.length > 2 ? '<button class="en-hint" data-ea="hint">💡 도와줘요</button>' : ''}</div>
      <div class="en-choices n${q.choices.length}${q.choices[0].txt ? ' txt' : ''}">${q.choices.map((c) => `<button class="en-ch${c.txt ? ' txt' : ''}" data-ea="pick" data-k="${esc(c.k)}">${c.html}</button>`).join('')}</div></div>`;
    later(380, () => sayMix([[q.intro || '', 'ko'], [q.en || '', 'en']]));
    on = {
      hear: () => { S().sfx('tap'); hear(); },
      hint: (el) => { if (over) return; clean = false; const wrong = [...pane().querySelectorAll('.en-ch:not(.no)')].filter((c) => c.dataset.k !== String(q.a)); if (wrong.length > 1) { one(wrong).classList.add('no'); S().sfx('pop'); } if (wrong.length <= 2) el.hidden = true; },
      pick: (el) => {
        if (over || el.classList.contains('no')) return;
        if (el.dataset.k === String(q.a)) {
          over = true; el.classList.add('ok'); S().sfx('good'); FX().burstAt(el, { n: 10, spread: 110 });
          tally(clean, q.words);
          if (q.after) sayEn(q.after);
          later(q.after ? 1500 : 800, () => done(clean));
        } else { clean = false; el.classList.add('no'); S().sfx('nope'); FX().shake(el); later(600, hear); }
      },
    };
  }
  /** 정답 하나와 다른 것 n-1개를 섞어 보기를 만든다(같은 것이 겹치지 않게) */
  function options(ok, pool, n) {
    const rest = sample([...new Set(pool)].filter((x) => x !== ok), n - 1);
    return shuffle([ok, ...rest]);
  }
  const picCh = (id) => ({ k: id, html: pic(id) });
  const txtCh = (t, k) => ({ k: k === undefined ? t : k, html: `<b class="en-en">${esc(t)}</b>`, txt: 1 });
  const koCh = (t, k) => ({ k: k === undefined ? t : k, html: `<b>${esc(t)}</b>`, txt: 1 });
  /** 차례로 문제를 낸다 */
  function series(qs, done) {
    let i = 0;
    const next = () => { bar(i, qs.length); if (i >= qs.length) return done(); const q = qs[i++]; if (i === 1 && q.guide) q.intro = q.guide; (q.custom || ask)(q, next); };
    next();
  }

  // ── 낱말 단원의 다섯 단계 ──────────────────────────────────
  function listenStage(ids, guide) {
    return (done) => {
      let i = 0;
      const show = () => {
        const w = W[ids[i]];
        bar(i, ids.length);
        pane().innerHTML = `<div class="en-card"><button class="en-hear big" data-ea="hear" aria-label="다시 듣기">${pic(w.id)}<i>🔊</i></button><div class="en-card-txt"><b class="en-en xl">${esc(w.en)}</b><span class="en-mean">${w.ko}</span><em>${i + 1} / ${ids.length}</em>
          <button class="big-btn go" data-ea="next">${i < ids.length - 1 ? '다음 ▶' : '다 들었어요 ▶'}</button></div></div>`;
        seen(w.id);
        later(350, () => sayMix([[i ? '' : guide || '잘 듣고 따라 말해 봐요.', 'ko'], [w.en, 'en']]));
        on = { hear: () => { S().sfx('tap'); sayEn(w.en); }, next: () => { S().sfx('tap'); i++; if (i < ids.length) show(); else { api.persist(); done(); } } };
      };
      show();
    };
  }
  const chooseQ = (id, pool, t, i) => {
    const w = W[id], n = t ? 4 : 3;
    if (t === 2 && i % 2) return { top: pic(id), ko: '그림에 맞는 영어 낱말을 골라요.', choices: options(id, pool, n).map((x) => txtCh(W[x].en, x)), a: id, words: [id], after: w.en, guide: '그림을 보고 영어 낱말을 골라요.' };
    return { top: `<span class="en-if-mute en-en">${esc(w.en)}</span>`, en: w.en, ko: '잘 듣고 맞는 것을 골라요.', choices: options(id, pool, n).map(picCh), a: id, words: [id], guide: '잘 듣고 맞는 것을 골라요.', cls: 'listen' };
  };
  const letters = (en) => [...en].filter((c) => /[A-Za-z]/.test(c));
  /** 빈칸 하나에 들어갈 글자 고르기 */
  function gapQ(id, first) {
    const w = W[id], cs = [...w.en], idx = cs.map((c, i) => (/[A-Za-z]/.test(c) ? i : -1)).filter((i) => i >= 0), at = first ? idx[0] : one(idx), ok = cs[at];
    const abc = (ok === ok.toUpperCase() ? 'ABCDEFGHIJKLMNOPRSTUVWY' : 'abcdefghijklmnoprstuvwy').split('');
    return { top: `${pic(id)}<b class="en-en gap">${cs.map((c, i) => (i === at ? '<u>_</u>' : esc(c))).join('')}</b>`, ko: `${w.ko} — 빈칸에 들어갈 글자를 골라요.`, choices: options(ok, abc, first ? 3 : 4).map((c) => txtCh(c)), a: ok, words: [id], after: w.en, guide: '빈칸에 들어갈 글자를 골라요.', cls: 'gap' };
  }
  /** 글자 조각(또는 낱말 조각)을 차례대로 눌러 맞춘다. 자판으로 치지 않는다 */
  function tilesQ(o) {
    return {
      guide: o.guide, custom: (q, done) => {
        let at = 0, clean = true;
        const need = o.parts.map((p, i) => ({ p, i })).filter((x) => !o.fixed || !o.fixed(x.p));
        const tiles = shuffle(need.map((x) => x.p).concat(o.extra || []));
        if (tiles.length > 1 && tiles.join('|') === need.map((x) => x.p).join('|')) tiles.reverse();
        dbg.need = need.map((x) => x.p); dbg.a = null;
        pane().innerHTML = `<div class="en-q tiles ${o.cls || ''}"><div class="en-q-top">${o.en && o.auto ? `<button class="en-hear" data-ea="hear" aria-label="다시 듣기">${o.top || ''}<i>🔊</i></button>` : o.top || ''}<p class="en-ko">${o.ko}</p>${o.en && !o.auto ? '<button class="en-hint" data-ea="hearhint">🔊 들어 보기</button>' : ''}</div>
          <div class="en-slots ${o.cls || ''}">${o.parts.map((p, i) => (o.fixed && o.fixed(p) ? `<i class="fix">${esc(p)}</i>` : `<i data-s="${i}"></i>`)).join('')}</div>
          <div class="en-tiles ${o.cls || ''}">${tiles.map((p) => `<button class="en-tile en-en" data-ea="tile" data-p="${esc(p)}">${esc(p)}</button>`).join('')}</div>
</div>`;
        later(380, () => sayMix([[q.intro || '', 'ko'], [o.auto ? o.en : '', 'en']]));
        on = {
          hear: () => { S().sfx('tap'); sayEn(o.en); },
          hearhint: () => { clean = false; S().sfx('tap'); sayEn(o.en); },
          tile: (el) => {
            if (at >= need.length || el.classList.contains('used')) return;
            if (el.dataset.p === need[at].p) {
              el.classList.add('used'); S().sfx('stroke');
              const slot = pane().querySelector(`[data-s="${need[at].i}"]`); slot.textContent = need[at].p; slot.classList.add('ok');
              at++;
              if (at >= need.length) { S().sfx('good'); FX().burstAt(pane().querySelector('.en-slots'), { n: 12, spread: 140 }); tally(clean, o.words); sayEn(o.en); later(1500, () => done(clean)); }
            } else { clean = false; S().sfx('nope'); FX().shake(el); }
          },
        };
      },
    };
  }
  function spellQ(id, t) {
    const w = W[id], ls = letters(w.en);
    if (t === 0) return gapQ(id, true);
    if (ls.length > (t === 2 ? 9 : 7)) return gapQ(id, false);
    const extra = t === 2 ? sample('aeioustrnl'.split('').filter((c) => !w.en.toLowerCase().includes(c)), 2) : [];
    return tilesQ({ parts: [...w.en], fixed: (c) => !/[A-Za-z]/.test(c), extra, top: pic(id), ko: `${w.ko} — 글자를 차례대로 눌러요.`, en: w.en, auto: t < 2, words: [id], guide: '글자를 차례대로 눌러 낱말을 만들어요.' });
  }
  function sayStage(items) {
    // items: [{en, ko, top}]
    return (done) => {
      let i = 0;
      const show = () => {
        const it = items[i];
        bar(i, items.length);
        pane().innerHTML = `<div class="en-card say"><button class="en-hear big" data-ea="hear" aria-label="다시 듣기">${it.top || '<span class="en-em">💬</span>'}<i>🔊</i></button><div class="en-card-txt"><b class="en-en ${it.en.length > 14 ? 'lg' : 'xl'}">${esc(it.en)}</b><span class="en-mean">${it.ko}</span>
          <p class="en-ko">잘 듣고, 큰 소리로 따라 말해 봐요!</p><button class="big-btn go" data-ea="said" disabled>말했어요! ✓</button></div></div>`;
        later(350, () => sayMix([[i ? '' : '잘 듣고, 큰 소리로 따라 말해 봐요.', 'ko'], [it.en, 'en']], 0.72));
        later(1700, () => { const b = pane().querySelector('[data-ea="said"]'); if (b) b.disabled = false; });
        on = { hear: () => { S().sfx('tap'); sayEn(it.en, 0.72); }, said: (el) => { if (el.disabled) return; el.disabled = true; S().sfx('good'); FX().floatAt(el, one(['Good!', 'Great!', 'Nice!']), 'praise'); i++; if (i < items.length) later(350, show); else later(350, done); } };
      };
      show();
    };
  }
  const reviewQ = (id, pool, t, i) => {
    const w = W[id];
    if (t === 0) return { top: pic(id), ko: '그림에 맞는 영어 낱말을 골라요.', choices: options(id, pool, 3).map((x) => txtCh(W[x].en, x)), a: id, words: [id], after: w.en, guide: '그림에 맞는 영어 낱말을 골라요.' };
    if (t === 2 && i % 2) return { top: `<b class="en-en xl">${esc(w.en)}</b>`, en: w.en, ko: '우리말 뜻을 골라요.', choices: options(id, pool, 4).map((x) => koCh(W[x].ko, x)), a: id, words: [id], guide: '영어 낱말의 뜻을 골라요.' };
    return { top: `<b class="en-kobig">${w.ko}</b>`, ko: '영어로는 무엇일까요?', choices: options(id, pool, 4).map((x) => txtCh(W[x].en, x)), a: id, words: [id], after: w.en, guide: '우리말에 맞는 영어 낱말을 골라요.' };
  };
  function wordStages(u) {
    const t = tier(), ids = u.words, spellable = ids.filter((id) => letters(W[id].en).length > 1);
    // 틀린 적이 있거나 아직 익히지 못한 낱말이 먼저 나온다
    const weak = (a) => shuffle(a).sort((x, y) => ((E().w[x] || {}).m ? 1 : 0) - ((E().w[y] || {}).m ? 1 : 0));
    return [
      { key: 'listen', name: '듣기', run: listenStage(ids) },
      { key: 'choose', name: '고르기', run: (done) => series(weak(ids).slice(0, t ? 8 : 6).map((id, i) => chooseQ(id, ids, t, i)), done) },
      { key: 'spell', name: '글자 맞추기', run: (done) => series(weak(spellable).slice(0, t ? 5 : 4).map((id) => spellQ(id, t)), done) },
      { key: 'say', name: '따라 말하기', run: sayStage(weak(ids).slice(0, 4).map((id) => ({ en: W[id].en, ko: W[id].ko, top: pic(id) }))) },
      { key: 'review', name: '복습', run: (done) => series(weak(ids).slice(0, 5).map((id, i) => reviewQ(id, ids, t, i)), done) },
    ];
  }

  // ── 만들어 내는 문제(세기 · 100까지 · 듣기 · 색 · 달력 · 크기 · 시계) ──
  const COUNTS = [['🍎', 'apple', 'apples'], ['⭐', 'star', 'stars'], ['🐟', 'fish', 'fish'], ['🌸', 'flower', 'flowers'], ['🥕', 'carrot', 'carrots'], ['🥚', 'egg', 'eggs'], ['🎈', 'balloon', 'balloons']];
  const MIX = [['c_red', 'c_yellow', 'c_orange'], ['c_blue', 'c_yellow', 'c_green'], ['c_red', 'c_blue', 'c_purple'], ['c_red', 'c_white', 'c_pink'], ['c_black', 'c_white', 'c_gray'], ['c_red', 'c_green', 'c_brown']];
  const THINGS = [['banana', 'c_yellow'], ['apple', 'c_red'], ['tree', 'c_green'], ['sun', 'c_yellow'], ['milk', 'c_white'], ['bear', 'c_brown'], ['pig', 'c_pink'], ['grapes', 'c_purple'], ['carrot', 'c_orange'], ['cloud', 'c_white'], ['strawberry', 'c_red'], ['watermelon', 'c_green']];
  const COLS = D.sets.colors, SHAPES = D.sets.shapes;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const swatch = (id) => ({ k: id, html: `${pic(id)}<b class="en-en">${W[id].en}</b>` });
  const ord = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
  const hourW = (h) => D.ONES[((h + 11) % 12) + 1];
  const timeSay = (h, m) => (m === 0 ? `It's ${hourW(h)} o'clock.` : m === 30 ? `It's half past ${hourW(h)}.` : m === 15 ? `It's quarter past ${hourW(h)}.` : `It's quarter to ${hourW(h + 1)}.`);
  const SEASON = (mo) => (mo >= 2 && mo <= 4 ? 'spring' : mo >= 5 && mo <= 7 ? 'summer' : mo >= 8 && mo <= 10 ? 'fall' : 'winter');
  const nowDate = () => { const [y, m, d] = api.today().split('-').map(Number); return new Date(y, m - 1, d); };
  const GEN = {
    count(t) {
      const n = rnd(1, t ? 20 : 10), [em, sg, pl] = one(COUNTS), near = [n - 2, n - 1, n + 1, n + 2, n + 3].filter((x) => x >= 1 && x <= 20);
      return { top: `<div class="en-countbox n${n > 10 ? 20 : 10}">${`<i>${em}</i>`.repeat(n)}</div><b class="en-en md">How many ${pl}?</b>`, en: `How many ${pl}?`, ko: '모두 몇 개인지 세어 보고 골라요.', choices: options(n, near, t ? 4 : 3).map((x) => txtCh(D.numWord(x), x)), a: n, words: [`n${n}`], after: `${cap(D.numWord(n))} ${n === 1 ? sg : pl}.`, guide: '몇 개인지 세어 보고, 맞는 영어를 골라요.' };
    },
    hundred(t, i) {
      const n = rnd(21, 99), sw = (n % 10) * 10 + Math.floor(n / 10), pool = [sw, n + 10, n - 10, n + 1, n - 1, (n % 10) + 10, Math.floor(n / 10) * 10].filter((x) => x >= 11 && x <= 99 && x !== n);
      if (i % 2) return { top: `<span class="en-g num wide">${n}</span>`, ko: '이 수를 영어로 읽으면?', choices: options(n, pool, t ? 4 : 3).map((x) => txtCh(D.numWord(x), x)), a: n, after: D.numWord(n), guide: '수를 보고 영어로 읽은 것을 골라요.' };
      return { top: `<span class="en-if-mute en-en">${D.numWord(n)}</span>`, en: D.numWord(n), ko: '잘 듣고 맞는 수를 골라요.', choices: options(n, pool, t ? 4 : 3).map((x) => ({ k: x, html: `<span class="en-g num wide">${x}</span>` })), a: n, guide: '잘 듣고 맞는 수를 골라요.', cls: 'listen' };
    },
    listen(t, i) {
      const numCh = (x) => ({ k: x, html: `<span class="en-g num wide">${x}</span>` });
      if (i % 3 === 2) { // 전화번호
        const len = t ? 7 : 4, ds = Array.from({ length: len }, () => rnd(0, 9)), fmt = (a) => (len === 7 ? `${a.slice(0, 3).join('')}-${a.slice(3).join('')}` : a.join(''));
        const alt = () => { const a = ds.slice(), k = rnd(0, len - 1); a[k] = (a[k] + rnd(1, 8)) % 10; return fmt(a); };
        const ok = fmt(ds), others = new Set(); while (others.size < 2) { const x = alt(); if (x !== ok) others.add(x); }
        const en = `My phone number is ${len === 7 ? `${ds.slice(0, 3).map((d) => D.ONES[d]).join(' ')}, ${ds.slice(3).map((d) => D.ONES[d]).join(' ')}` : ds.map((d) => D.ONES[d]).join(' ')}.`;
        return { top: `<span class="en-em">📞</span><span class="en-if-mute en-en">${en}</span>`, en, ko: '잘 듣고 맞는 전화번호를 골라요.', choices: shuffle([ok, ...others]).map((x) => ({ k: x, html: `<span class="en-g num phone">${x}</span>`, txt: 1 })), a: ok, guide: '전화번호를 잘 듣고 골라요.', cls: 'listen' };
      }
      const teen = t && i % 3 === 1, n = teen ? one([13, 14, 15, 16, 17, 18, 19, 30, 40, 50, 60, 70, 80, 90]) : rnd(t ? 5 : 1, t ? 12 : 10);
      const who = teen ? one(['My grandmother', 'My uncle', 'My aunt', 'My grandfather']) : 'I';
      const pair = teen ? (n < 20 ? (n - 10) * 10 : n / 10 + 10) : 0;
      const en = who === 'I' ? `I am ${D.numWord(n)} years old.` : `${who} is ${D.numWord(n)} years old.`;
      const pool = teen ? [pair, n + 1, n - 1, n + 10] : [n - 2, n - 1, n + 1, n + 2].filter((x) => x >= 1);
      const ch = teen ? shuffle([n, pair, ...sample(pool.filter((x) => x !== pair && x !== n), 1)]) : options(n, pool, 3);
      return { top: `<span class="en-em">🎂</span><span class="en-if-mute en-en">${en}</span>`, en, ko: '잘 듣고 몇 살인지 골라요.', choices: ch.map(numCh), a: n, words: n <= 20 || n % 10 === 0 ? [`n${n}`] : [], guide: '잘 듣고 몇 살인지 골라요.', cls: 'listen' };
    },
    mix(t, i) {
      const [a, b, c] = MIX[i % MIX.length];
      if (i >= MIX.length) { const txt = (m) => `${W[m[0]].en} + ${W[m[1]].en}`; return { top: `${pic(c)}<b class="en-en md">What makes ${W[c].en}?</b>`, en: `What two colors make ${W[c].en}?`, ko: `어떤 두 색을 섞으면 ${W[c].ko}이 될까요?`, choices: options(i % MIX.length, MIX.map((_, k) => k), 3).map((k) => txtCh(txt(MIX[k]), k)), a: i % MIX.length, words: [c], after: `${cap(W[a].en)} and ${W[b].en} make ${W[c].en}.`, guide: '어떤 두 색을 섞었는지 골라요.' }; }
      return { top: `<div class="en-mix">${pic(a)}<b>+</b>${pic(b)}<b>=</b><span class="en-g col q">?</span></div><b class="en-en md">${W[a].en} + ${W[b].en}</b>`, en: `${cap(W[a].en)} and ${W[b].en} make…?`, ko: '두 색을 섞으면 무슨 색이 될까요?', choices: options(c, COLS, t ? 4 : 3).map(swatch), a: c, words: [c], after: `${cap(W[a].en)} and ${W[b].en} make ${W[c].en}.`, guide: '두 색을 섞으면 무슨 색이 되는지 골라요.' };
    },
    describe(t, i) {
      if (i % 2 === 0) { const [thing, col] = THINGS[rnd(0, THINGS.length - 1)], w = W[thing]; return { top: `${pic(thing)}<b class="en-en md">What color is it?</b>`, en: 'What color is it?', ko: `${w.ko}의 색을 영어로 골라요.`, choices: options(col, COLS, t ? 4 : 3).map(swatch), a: col, words: [col], after: `It is ${W[col].en}.`, guide: '무슨 색인지 영어로 골라요.' }; }
      const sh = one(SHAPES), col = one(COLS.filter((c) => c !== 'c_white')), big = Math.random() < 0.5, withSize = t > 0;
      const v = (s, c, b) => ({ k: `${s}|${c}|${b}`, html: shape(W[s].g.v, W[c].g.v, withSize ? (b ? 1 : 0.5) : 0.9) });
      const others = [v(one(SHAPES.filter((s) => s !== sh)), col, big), v(sh, one(COLS.filter((c) => c !== col && c !== 'c_white')), big), withSize ? v(sh, col, !big) : v(one(SHAPES.filter((s) => s !== sh)), one(COLS.filter((c) => c !== col && c !== 'c_white')), big)];
      const uniq = others.filter((o, k) => o.k !== v(sh, col, big).k && others.findIndex((x) => x.k === o.k) === k);
      const en = `${withSize ? (big ? 'a big ' : 'a small ') : 'a '}${W[col].en} ${W[sh].en}`;
      return { top: `<b class="en-en lg${t ? ' en-if-mute' : ''}">${en}</b>`, en: `Find ${en}.`, ko: '잘 듣고 맞는 것을 찾아요.', choices: shuffle([v(sh, col, big), ...uniq]), a: `${sh}|${col}|${big}`, words: [col, sh], guide: '잘 듣고 맞는 것을 찾아요.', cls: 'listen shapes' };
    },
    calendar(t, i) {
      const now = nowDate(), y = now.getFullYear(), mo = now.getMonth(), dn = now.getDay(), dset = D.sets.days, mset = D.sets.months;
      const dayQ = (top, en, a, after) => ({ top, en, ko: '맞는 요일을 영어로 골라요.', choices: options(dset[a], dset, t ? 4 : 3).map((x) => txtCh(W[x].en, x)), a: dset[a], words: [dset[a]], after, guide: '맞는 요일을 영어로 골라요.' });
      const today = `<div class="en-today">오늘은 <b>${mo + 1}월 ${now.getDate()}일 ${W[dset[dn]].ko}</b></div>`;
      const kinds = t ? ['today', 'month', 'cal', 'tomorrow', 'cal', 'yesterday', t === 2 ? 'date' : 'cal', 'season'] : ['today', 'month', 'cal', 'season', 'cal', 'today', 'cal', 'month'];
      const k = kinds[i % kinds.length];
      if (k === 'today') return dayQ(`${today}<b class="en-en md">What day is it today?</b>`, 'What day is it today?', dn, `It's ${W[dset[dn]].en}.`);
      if (k === 'tomorrow') return dayQ(`${today}<b class="en-en md">What day is tomorrow?</b>`, 'What day is tomorrow?', (dn + 1) % 7, `Tomorrow is ${W[dset[(dn + 1) % 7]].en}.`);
      if (k === 'yesterday') return dayQ(`${today}<b class="en-en md">What day was yesterday?</b>`, 'What day was yesterday?', (dn + 6) % 7, `Yesterday was ${W[dset[(dn + 6) % 7]].en}.`);
      if (k === 'month') return { top: `${today}<b class="en-en md">What month is it?</b>`, en: 'What month is it?', ko: '이번 달을 영어로 골라요.', choices: options(mset[mo], mset, t ? 4 : 3).map((x) => txtCh(W[x].en, x)), a: mset[mo], words: [mset[mo]], after: `It's ${W[mset[mo]].en}.`, guide: '이번 달을 영어로 골라요.' };
      if (k === 'season') { const m2 = rnd(0, 11), s = SEASON(m2); return { top: `${pic(mset[m2])}<b class="en-en md">${W[mset[m2]].en}</b>`, en: `It is ${W[mset[m2]].en}. What season is it?`, ko: `우리나라의 ${m2 + 1}월은 어느 계절일까요?`, choices: shuffle(D.sets.seasons).map(picCh), a: s, words: [s, mset[m2]], after: `It is ${s}.`, guide: '어느 계절인지 골라요.' }; }
      const last = new Date(y, mo + 1, 0).getDate(), d = rnd(1, last), wd = new Date(y, mo, d).getDay();
      if (k === 'date') { const ok = `${W[mset[mo]].en} ${ord(d)}`, pool = [`${W[mset[(mo + 1) % 12]].en} ${ord(d)}`, `${W[mset[mo]].en} ${ord(d === last ? d - 1 : d + 1)}`, `${W[mset[(mo + 11) % 12]].en} ${ord(d)}`, `${W[mset[mo]].en} ${ord(d > 7 ? d - 7 : d + 7)}`]; return { top: `${calendar(y, mo, d)}<b class="en-en md">What is the date?</b>`, en: 'What is the date?', ko: '동그라미 친 날짜를 영어로 골라요.', choices: options(ok, pool, 4).map((x) => txtCh(x)), a: ok, after: `It's ${ok}.`, guide: '동그라미 친 날짜를 영어로 골라요.', cls: 'cal' }; }
      return Object.assign(dayQ(`${calendar(y, mo, d)}<b class="en-en md">What day is the ${ord(d)}?</b>`, `What day is the ${ord(d)}?`, wd, `It's ${W[dset[wd]].en}.`), { ko: '달력에서 동그라미 친 날의 요일을 골라요.', guide: '달력을 보고 요일을 골라요.', cls: 'cal' });
    },
    size(t, i) {
      const zs = D.sets.sizes;
      if (i % 3 === 2) { const z = one(zs); return { top: pic(z), ko: '색칠된 쪽은 어떤 것일까요?', choices: options(z, zs, 3).map((x) => txtCh(W[x].en, x)), a: z, words: [z], after: W[z].en, guide: '색칠된 쪽을 영어로 골라요.' }; }
      const pairs = [['z_big', 'z_small', 'round'], ['z_long', 'z_short', 'bar'], ['z_tall', 'z_short', 'post']], [a, b, kind] = pairs[i % 3 === 0 ? 0 : rnd(1, 2)], want = Math.random() < 0.5 ? a : b, sh = one(['circle', 'star', 'heart', 'square']), col = W[one(COLS.filter((c) => c !== 'c_white'))].g.v;
      const draw = (z) => (kind === 'round' ? shape(sh, col, z === 'z_big' ? 1 : 0.45) : kind === 'bar' ? `<svg class="en-shape" viewBox="0 0 100 100"><rect x="${z === 'z_long' ? 4 : 30}" y="40" width="${z === 'z_long' ? 92 : 40}" height="20" rx="10" fill="${col}" stroke="#3a2f25" stroke-width="3"/></svg>` : `<svg class="en-shape" viewBox="0 0 100 100"><rect x="38" y="${z === 'z_tall' ? 4 : 56}" width="24" height="${z === 'z_tall' ? 92 : 40}" rx="8" fill="${col}" stroke="#3a2f25" stroke-width="3"/></svg>`);
      const en = kind === 'round' ? `the ${W[want].en} ${sh}` : `the ${W[want].en} one`;
      return { top: `<b class="en-en lg">${en}</b>`, en: `Pick ${en}.`, ko: `${W[want].ko} 것을 골라요.`, choices: shuffle([a, b]).map((z) => ({ k: z, html: draw(z) })), a: want, words: [want], guide: '잘 듣고 맞는 것을 골라요.', cls: 'shapes' };
    },
    oclock(t, i) { return GEN.half(-1, i); },
    half(t, i) {
      const ms = t < 0 ? [0] : t === 2 ? [0, 15, 30, 45] : [0, 30, 30], h = rnd(1, 12), m = one(ms), key = (a, b) => `${a}:${b}`;
      const pool = [[(h % 12) + 1, m], [((h + 10) % 12) + 1, m], [h, ms.find((x) => x !== m) === undefined ? m : one(ms.filter((x) => x !== m))], [((h + 5) % 12) + 1, m], [((h + 2) % 12) + 1, m]].filter(([a, b]) => key(a, b) !== key(h, m));
      const opts = options(key(h, m), pool.map(([a, b]) => key(a, b)), t === 0 || t < 0 && tier() === 0 ? 3 : 4).map((s) => s.split(':').map(Number));
      if (i % 2) return { top: `<span class="en-if-mute en-en">${timeSay(h, m)}</span>`, en: timeSay(h, m), ko: '잘 듣고 맞는 시계를 골라요.', choices: opts.map(([a, b]) => ({ k: key(a, b), html: clock(a, b) })), a: key(h, m), guide: '잘 듣고 맞는 시계를 골라요.', cls: 'listen clocks' };
      return { top: `${clock(h, m)}<b class="en-en md">What time is it?</b>`, en: 'What time is it?', ko: '시계를 보고 맞는 말을 골라요.', choices: opts.map(([a, b]) => txtCh(timeSay(a, b), key(a, b))), a: key(h, m), after: timeSay(h, m), guide: '시계를 보고 맞는 말을 골라요.', cls: 'clockq' };
    },
  };
  const SAYS = {
    count: () => [['How many apples?', '사과가 몇 개인가요?'], ['Three apples.', '사과 세 개.'], ['I have five stars.', '나는 별이 다섯 개 있어요.']],
    hundred: () => [21, 47, 99].map((n) => [D.numWord(n), String(n)]),
    listen: () => [['I am eight years old.', '나는 여덟 살이에요.'], ['How old are you?', '몇 살인가요?'], ['My phone number is five five five, one two three four.', '내 전화번호는 555-1234예요.']],
    mix: () => [['Red and yellow make orange.', '빨강과 노랑을 섞으면 주황.'], ['Blue and yellow make green.', '파랑과 노랑을 섞으면 초록.'], ['What color is it?', '무슨 색인가요?']],
    describe: () => [['The banana is yellow.', '바나나는 노란색이에요.'], ['a big red circle', '큰 빨간 동그라미'], ['a small blue star', '작은 파란 별']],
    calendar: () => { const n = nowDate(); return [['What day is it today?', '오늘은 무슨 요일인가요?'], [`It's ${W[D.sets.days[n.getDay()]].en}.`, `${W[D.sets.days[n.getDay()]].ko}이에요.`], [`It's ${W[D.sets.months[n.getMonth()]].en}.`, `${n.getMonth() + 1}월이에요.`]]; },
    size: () => [['The elephant is big.', '코끼리는 커요.'], ['The mouse is small.', '쥐는 작아요.'], ['The giraffe is tall.', '기린은 키가 커요.']],
    oclock: () => [['What time is it?', '몇 시인가요?'], ["It's three o'clock.", '세 시예요.'], ["It's twelve o'clock.", '열두 시예요.']],
    half: () => [['What time is it?', '몇 시인가요?'], ["It's half past seven.", '일곱 시 반이에요.'], [tier() === 2 ? "It's quarter to nine." : "It's half past two.", tier() === 2 ? '아홉 시 십오 분 전이에요.' : '두 시 반이에요.']],
  };
  const genQs = (u, n, off) => { const t = tier(), out = [], seenQ = new Set(); for (let i = 0, guard = 0; out.length < n && guard < 80; guard++) { const q = GEN[u.gen](t, i + (off || 0)); const sig = `${q.en || ''}|${q.a}|${(q.top || '').length}`; if (seenQ.has(sig) && guard < 60) continue; seenQ.add(sig); out.push(q); i++; } return out; };
  function quizStages(u) {
    return [
      { key: 'quiz', name: '풀기', run: (done) => series(genQs(u, 8, 0), done) },
      { key: 'say', name: '따라 말하기', run: sayStage(SAYS[u.gen]().map(([en, ko]) => ({ en, ko }))) },
      { key: 'review', name: '복습', run: (done) => series(genQs(u, 4, 1), done) },
    ];
  }

  // ── 문장 · 대화 ───────────────────────────────────────────
  const NP = (id) => { const n = window.VillageData && window.VillageData.NPCS[id], a = window.VILLAGE_ART || {}; return n ? { name: n.name, pic: a[n.art] ? `<img class="en-npc" src="assets/village/${n.art}.webp" alt="" draggable="false">` : `<span class="en-em">${n.icon}</span>` } : { name: '마을 친구', pic: '<span class="en-em">🙂</span>' }; };
  const words = (s) => s.split(' ');
  function orderQ(u, idx, t) {
    const [en, ko] = u.lines[idx], other = u.lines.filter((l, k) => k !== idx).flatMap((l) => words(l[0])).filter((w) => !words(en).includes(w));
    return tilesQ({ parts: words(en), extra: t === 2 && other.length ? [one(other)] : [], top: `<b class="en-kobig sm">${ko}</b>`, ko: '낱말을 차례대로 눌러 문장을 만들어요.', en, auto: t < 2, cls: 'words', guide: '낱말을 차례대로 눌러 문장을 만들어요.' });
  }
  function talkStages(u) {
    const t = tier(), np = NP(u.npc);
    let ord = u.order.slice();
    if (t === 0) { const short = ord.filter((k) => words(u.lines[k][0]).length <= 4); ord = short.length >= 2 ? short : ord.slice().sort((a, b) => words(u.lines[a][0]).length - words(u.lines[b][0]).length).slice(0, 2); }
    const bubble = (en, ko, showKo) => `<div class="en-talk"><span class="en-talk-who">${np.pic}<em>${np.name}</em></span><div class="en-bubble"><b class="en-en lg">${esc(en)}</b>${showKo ? `<small>${ko}</small>` : ''}</div></div>`;
    const listen = (done) => {
      let i = 0;
      const show = () => {
        const [en, ko] = u.lines[i];
        bar(i, u.lines.length);
        pane().innerHTML = `<div class="en-card talk"><button class="en-hear big" data-ea="hear" aria-label="다시 듣기">${np.pic}<i>🔊</i></button><div class="en-card-txt"><b class="en-en lg">${esc(en)}</b><span class="en-mean">${ko}</span><em>${i + 1} / ${u.lines.length}</em><button class="big-btn go" data-ea="next">${i < u.lines.length - 1 ? '다음 ▶' : '다 들었어요 ▶'}</button></div></div>`;
        const next = () => { window.AutoNext.cancel('line'); S().sfx('tap'); i++; if (i < u.lines.length) show(); else done(); };
        // 대화는 다 들으면 저절로 다음 문장으로 넘어간다(다시 듣기를 누르면 멈추고, 그때는 단추로 넘긴다)
        later(350, () => sayMix([[i ? '' : '문장을 잘 들어 봐요.', 'ko'], [en, 'en']], 0, window.AutoNext.arm(() => { if (on && on.next === next && $('#english').classList.contains('active')) next(); }, `${i ? '' : '문장을 잘 들어 봐요. '}${en}`, { gap: 1200 })));
        on = { hear: () => { window.AutoNext.cancel('line'); S().sfx('tap'); sayEn(en); }, next };
      };
      show();
    };
    const reply = (done) => series(u.reply.map(([q, a, wrong]) => ({ top: bubble(q, '', false), en: q, ko: '어울리는 대답을 골라요.', choices: shuffle([a, ...wrong.slice(0, t ? 2 : 1)]).map((x) => txtCh(x)), a, after: a, guide: '잘 듣고 어울리는 대답을 골라요.', cls: 'reply' })), done);
    const role = (done) => {
      const turns = u.role.turns;
      let i = 0;
      const turn = () => {
        bar(i, turns.length);
        if (i >= turns.length) return done();
        const [en, ko, mine, wrong] = turns[i++];
        ask({ top: bubble(en, ko, t < 2), en, ko: '내가 할 말을 골라요.', choices: shuffle([mine, ...wrong.slice(0, t ? 2 : 1)]).map((x) => txtCh(x)), a: mine, intro: i === 1 ? `${np.name}${batchim(np.name) ? '과' : '와'} 영어로 이야기해요. 내가 할 말을 골라요.` : '', cls: 'reply' }, () => {
          pane().innerHTML = `<div class="en-card say"><span class="en-hear big">${np.pic}</span><div class="en-card-txt"><div class="en-bubble mine"><b class="en-en lg">${esc(mine)}</b></div><p class="en-ko">이번에는 내가 말할 차례! 큰 소리로 따라 말해 봐요.</p><button class="big-btn go" data-ea="said" disabled>말했어요! ✓</button></div></div>`;
          sayEn(mine, 0.74);
          later(1600, () => { const b = pane().querySelector('[data-ea="said"]'); if (b) b.disabled = false; });
          on = { said: (el) => { if (el.disabled) return; el.disabled = true; S().sfx('good'); later(250, turn); } };
        });
      };
      turn();
    };
    const review = (done) => series(sample(u.lines, 4).map(([en, ko]) => ({ top: `<b class="en-kobig sm">${ko}</b>`, ko: '영어로는 어떻게 말할까요?', choices: options(en, u.lines.map((l) => l[0]), t ? 4 : 3).map((x) => txtCh(x)), a: en, after: en, guide: '우리말에 맞는 영어 문장을 골라요.', cls: 'reply' })), done);
    return [{ key: 'listen', name: '듣기', run: listen }, { key: 'order', name: '차례 맞추기', run: (done) => series(ord.map((k) => orderQ(u, k, t)), done) }, { key: 'reply', name: '대답 고르기', run: reply }, { key: 'role', name: '역할 놀이', run: role }, { key: 'review', name: '복습', run: review }];
  }

  // ── 읽기 ──────────────────────────────────────────────────
  function readStages(u) {
    const t = tier();
    const read = (done) => {
      let ko = t === 0;
      const draw = () => {
        pane().innerHTML = `<div class="en-read"><div class="en-read-side"><span class="en-read-pic">${pic(u.pic)}</span><button class="big-btn small ghost" data-ea="all">🔊 전체 듣기</button><button class="big-btn small ghost" data-ea="ko">${ko ? '뜻 숨기기' : '뜻 보기'}</button><button class="big-btn small go" data-ea="next">다 읽었어요 ▶</button></div>
          <div class="en-read-text"><h3 class="en-en">${esc(u.name)}</h3>${u.text.map(([en, k], i) => `<button class="en-sent" data-ea="sent" data-i="${i}"><b class="en-en">${esc(en)}</b>${ko ? `<small>${k}</small>` : ''}</button>`).join('')}<p class="en-ko">문장을 누르면 읽어 줘요.</p></div></div>`;
      };
      draw(); bar(0, 1);
      later(350, () => sayKo('글을 읽어 봐요. 문장을 누르면 읽어 줘요.'));
      on = {
        sent: (el) => { S().sfx('tap'); pane().querySelectorAll('.en-sent').forEach((s) => s.classList.toggle('on', s === el)); sayEn(u.text[+el.dataset.i][0]); },
        all: () => { S().sfx('tap'); sayMix(u.text.map(([en]) => [en, 'en'])); },
        ko: () => { S().sfx('tap'); ko = !ko; draw(); },
        next: () => { S().sfx('tap'); done(); },
      };
    };
    const quiz = (done) => series(u.qs.map((q) => ({ top: `<div class="en-read-q"><span class="en-read-pic sm">${pic(u.pic)}</span><div><b class="en-en lg">${esc(q.q)}</b>${t < 2 ? `<small>${q.k}</small>` : ''}</div></div>`, en: q.q, ko: '글을 떠올리며 알맞은 답을 골라요.', choices: shuffle(q.c).map((x) => txtCh(x)), a: q.c[0], guide: '물음을 듣고 알맞은 답을 골라요.', cls: 'reply' })), done);
    const pick = u.text.length > 4 ? [0, Math.floor(u.text.length / 2), u.text.length - 1] : [0, u.text.length - 1];
    return [{ key: 'read', name: '읽기', run: read }, { key: 'quiz', name: '물음', run: quiz }, { key: 'say', name: '따라 읽기', run: sayStage(pick.map((i) => ({ en: u.text[i][0], ko: u.text[i][1] }))) }];
  }

  // ── 알파벳 ────────────────────────────────────────────────
  function drawAlpha() {
    if (view.letter) return startLetter(view.letter);
    title('알파벳');
    const n = D.ALPHA.filter((a) => letterDone(a[0])).length;
    body().innerHTML = `<div class="en-abc-head"><span class="en-u-st big">${n}/26 글자를 썼어요</span><span class="en-tip">글자를 누르면 듣고 → 큰 글자 → 작은 글자 → 낱말 찾기 차례로 해요. 예전에 기초 공부에서 쓴 글자는 그대로 남아 있어요.</span></div>
      <div class="en-abc">${D.ALPHA.map(([c]) => { const w = E().w[`L_${c}`]; return `<button class="en-letter${letterDone(c) ? ' done' : ''}${w && w.m ? ' master' : ''}" data-ea="letter" data-c="${c}"><b class="en-en">${c}${c.toLowerCase()}</b>${w && w.m ? '<i>★</i>' : letterDone(c) ? '<i>⭐</i>' : ''}</button>`; }).join('')}</div>`;
    on = { letter: (el) => { S().sfx('good'); go({ name: 'alpha', letter: el.dataset.c }); } };
  }
  function traceStage(ch, upper) {
    return (done) => {
      const strokes = upper ? window.LATIN.upper(ch) : window.LATIN.compose(ch);
      pane().innerHTML = `<div class="en-trace"><div class="en-trace-side"><b class="en-en xl">${upper ? ch : ch.toLowerCase()}</b><p class="en-ko">${upper ? '큰 글자' : '작은 글자'}를 숫자 순서대로 따라 써요.</p><div class="en-say-btns"><button class="round-btn" data-ea="hear" aria-label="다시 듣기">🔊</button><button class="round-btn" data-ea="redo" aria-label="다시 쓰기">↻</button></div></div>
        <div class="board-wrap en-board-wrap"><div class="board-glow"></div><svg id="enBoard" viewBox="0 0 100 100" aria-label="따라 쓰기 판"></svg></div></div>`;
      const begin = () => {
        if (tracer) tracer.stop();
        tracer = window.createTracer($('#enBoard'), $('#measurePath'));
        tracer.start(strokes, { color: '#3f9fdc', width: 9, pen: api.pen(), onStroke: () => S().sfx('stroke'), onDone: () => { S().sfx('letter'); $('#enBoard').parentNode.classList.add('win'); FX().burstAt($('#enBoard'), { n: 12, spread: 150 }); sayEn(ch); later(1100, done); } });
      };
      begin();
      later(350, () => sayMix([[upper ? '큰 글자를 따라 써요.' : '작은 글자를 따라 써요.', 'ko'], [ch, 'en']]));
      on = { hear: () => { S().sfx('tap'); sayEn(ch); }, redo: () => { S().sfx('tap'); const old = $('#enBoard'), neu = old.cloneNode(false); old.parentNode.replaceChild(neu, old); begin(); } };
    };
  }
  function startLetter(c) {
    const [, sound, ws] = D.ALPHA.find((a) => a[0] === c), lid = `L_${c}`, first = W[ws[0]];
    const ends = c === 'X';
    const phrase = ends ? `${c}. ${cap(first.en)} ends with ${c}.` : `${c}. ${c} is for ${first.en}.`;
    title(`알파벳 ${c}${c.toLowerCase()}`);
    const hear = (done) => {
      bar(0, 1);
      pane().innerHTML = `<div class="en-card abc"><button class="en-hear big" data-ea="hear" aria-label="다시 듣기"><b class="en-en huge">${c}${c.toLowerCase()}</b><i>🔊</i></button><div class="en-card-txt"><div class="en-abc-words">${ws.map((id) => `<span>${pic(id)}<b class="en-en">${ends ? esc(W[id].en).replace(/x$/, '<u>x</u>') : `<u>${esc(W[id].en[0])}</u>${esc(W[id].en.slice(1))}`}</b></span>`).join('')}</div>
        <span class="en-mean">낱말 속에서 '${sound}' 소리가 나요</span><button class="big-btn go" data-ea="next">써 볼까요? ▶</button></div></div>`;
      seen(lid); ws.forEach(seen);
      later(350, () => sayMix([['글자 이름과 낱말을 들어 봐요.', 'ko'], [phrase, 'en']]));
      on = { hear: () => { S().sfx('tap'); sayEn(phrase); }, next: () => { S().sfx('tap'); done(); } };
    };
    const others = D.ALPHA.filter((a) => a[0] !== c && !(ends && 'BF'.includes(a[0]))).map((a) => a[2][0]).filter((id) => !W[id].en.toLowerCase().includes(ends ? 'x' : '\u0000') && W[id].en[0].toUpperCase() !== c);
    const find = (done) => series([{ top: `<b class="en-en huge">${c}${c.toLowerCase()}</b>`, en: c, ko: ends ? `${c}로 끝나는 낱말을 골라요.` : `${c}로 시작하는 낱말을 골라요.`, choices: options(ws[0], others, 3).map(picCh), a: ws[0], words: [lid, ws[0]], after: first.en, guide: ends ? `${c}로 끝나는 낱말을 골라요.` : `${c}로 시작하는 낱말을 골라요.` }], done);
    R = { u: { id: lid }, i: 0, ok: 0, all: 0, back: { name: 'alpha' }, stages: [{ key: 'hear', name: '듣기', run: hear }, { key: 'upper', name: '큰 글자', run: traceStage(c, true) }, { key: 'lower', name: '작은 글자', run: traceStage(c, false) }, { key: 'find', name: '낱말 찾기', run: find }, { key: 'say', name: '따라 말하기', run: sayStage(ws.map((id) => ({ en: W[id].en, ko: W[id].ko, top: pic(id) }))) }],
      end: () => {
        const got = api.study.reward(`a:${c}`); // 별은 예전 기초 공부와 같은 기록으로 — 글자마다 하루 한 번
        if (got) starFx($('#enPane'));
        S().sfx('win'); api.confetti(24); api.persist();
        const i = D.ALPHA.findIndex((a) => a[0] === c), nx = D.ALPHA[i + 1];
        result({ head: `${c}${c.toLowerCase()} 를 다 했어요!`, lines: [got ? '⭐ 별 하나를 받았어요.' : '오늘 이 글자의 별은 이미 받았어요.', (E().w[lid] || {}).m ? '★ 익힌 글자예요.' : '다른 날 한 번 더 스스로 해내면 ★ 익힌 글자가 돼요.'], again: () => go(nx ? { name: 'alpha', letter: nx[0] } : { name: 'alpha' }), list: { name: 'alpha' } });
        const b = body().querySelector('[data-ea="again"]'); if (b) b.textContent = nx ? `다음 글자 ${nx[0]} ▶` : '글자판으로';
        sayKo('참 잘했어요!');
      } };
    runStage();
  }

  // ── 단어 쓰기 ─────────────────────────────────────────────
  // 네 줄 공책 한 장에 단어를 통째로, 손가락으로 쓴다: 듣기 → 따라 쓰기 → 혼자 쓰기(글자가 숨고, 막히면 살짝 보인다)
  function drawWrite() {
    if (view.id) return startWord(view.id);
    const u = UNIT.wrt;
    title(u.name);
    body().innerHTML = `<div class="en-abc-head"><span class="en-u-st big">${wroteN(u)}/${writeIds(u).length} 단어를 썼어요</span><span class="en-tip">단어를 누르면 듣고 → 따라 쓰고 → 혼자 써요.</span></div>
      <div class="en-wsets">${u.sets.map(([name, ids]) => `<h3>${name}</h3><div class="en-wgrid">${ids.map((id) => `<button class="en-w${wrote(id) ? ' wrote' : ''}" data-ea="word" data-id="${id}">${pic(id)}<b class="en-en">${W[id].en}</b><small>${W[id].ko}</small>${wrote(id) ? '<i class="m">✏️</i>' : ''}</button>`).join('')}</div>`).join('')}</div>`;
    on = { word: (el) => { S().sfx('good'); go({ name: 'write', id: el.dataset.id }); } };
  }
  /** 네 줄 공책: 맨 위 · 가운데(점선) · 기준선(빨강) · 맨 아래. 두 줄 문장은 네 줄이 두 벌 */
  const paper = (g) => Array.from({ length: g.lines }, (_, r) => window.LATIN.LINES.map((y, i) => `<path d="M4 ${y + r * window.LATIN.LINE}H${g.w - 4}" fill="none" stroke="${i === 2 ? '#f2a0a0' : '#bcd5ea'}" stroke-width="${i === 2 ? 1.1 : 0.8}"${i === 1 ? ' stroke-dasharray="3 3"' : ''}/>`).join('')).join('');
  const wordItem = (id) => { const w = W[id]; return { en: w.en, ko: w.ko, pic: pic(id), g: window.LATIN.word(w.en), cs: [...w.en], what: '단어', own: () => mark(id, true) }; };
  const sentItem = (id) => { const t = SENT[id], g = window.LATIN.sentence(t.en); return { en: t.en, ko: t.ko, pic: pic(t.p), g, cs: [...t.en.replace(/ /g, '')], words: g.words, what: '문장', own: () => tally(true) }; };
  /** it: wordItem · sentItem. 문장은 지금 쓰는 낱말 자리를 연하게 칠해 두고, 낱말을 다 쓸 때마다 읽어 준다 */
  function writeStage(it, alone) {
    return (done) => {
      const { g, cs, words } = it, H = g.h, slotOf = (i) => `<i data-l="${i}">${alone ? '' : esc(cs[i])}</i>`;
      let hints = 0, idle = 0;
      pane().innerHTML = `<div class="en-write${words ? ' sent' : ''}"><div class="en-write-top">${it.pic}${words ? `<div class="en-sline en-en">${words.map((w) => `<span>${cs.slice(w.from, w.to + 1).map((_, i) => slotOf(w.from + i)).join('')}</span>`).join(' ')}</div>` : `<div class="en-slots">${cs.map((_, i) => slotOf(i)).join('')}</div>`}<b class="en-write-ko">${it.ko}</b>
          <button class="round-btn" data-ea="hear" aria-label="다시 듣기">🔊</button><button class="round-btn" data-ea="redo" aria-label="다시 쓰기">↻</button></div>
        <div class="en-sheet" style="--r:${(g.w / H).toFixed(3)}"><svg id="enBoard" class="${alone ? 'alone' : ''}" viewBox="0 0 ${g.w} ${H}" aria-label="${it.what} 쓰기 공책"></svg></div></div>`;
      const slot = (i) => pane().querySelector(`[data-l="${i}"]`);
      const wrap = $('#enBoard').parentNode;
      // 혼자 쓰기: 한 획에서 오래 머뭇거리면 그 획만 살짝 보여 준다
      const wait = () => { clearTimeout(idle); if (!alone) return; $('#enBoard').classList.remove('hint'); const r = run; idle = setTimeout(() => { if (r === run) { hints++; $('#enBoard').classList.add('hint'); } }, 5000); };
      // 문장: 지금 쓸 낱말의 자리
      const wordAt = (i) => (words ? words.findIndex((w) => i >= w.from && i <= w.to) : 0);
      const band = (i) => { const w = words && words[wordAt(i)], el = w && $('#enBoard .en-band'); if (el) { el.setAttribute('x', w.x - 9); el.setAttribute('y', w.y + 7); el.setAttribute('width', w.w + 18); } };
      const letter = (i) => { const el = slot(i); el.textContent = cs[i]; el.className = 'ok'; S().sfx('letter'); FX().burstAt(el, { n: 5, spread: 50 }); bar(i + 1, cs.length); };
      const begin = () => {
        if (tracer) tracer.stop();
        cs.forEach((c, i) => { const el = slot(i); el.className = i ? '' : 'now'; el.textContent = alone ? '' : c; });
        bar(0, cs.length); hints = 0;
        tracer = window.createTracer($('#enBoard'), $('#measurePath'));
        tracer.start(g.strokes, { color: '#3f9fdc', width: 7, pen: api.pen(), box: [g.w, H], back: (words ? '<rect class="en-band" height="96" rx="10" fill="#fff0bf"/>' : '') + paper(g), groups: g.groups,
          onStroke: (si) => {
            const a = g.groups[si - 1], b = g.groups[si];
            if (a === b) S().sfx('stroke'); else { letter(a); slot(b).classList.add('now');
              if (!words) sayEn(cs[a].toUpperCase());
              else if (wordAt(a) !== wordAt(b)) { const t = words[wordAt(a)].t.replace(/[.,!?]/g, ''); band(b); if (rec(t)) sayEn(t); } // 녹음이 있는 낱말만 읽는다(기기 목소리와 섞이지 않게)
            }
            wait();
          },
          onDone: () => {
            clearTimeout(idle); letter(cs.length - 1);
            wrap.classList.add('win'); FX().burstAt(wrap, { n: 16, spread: 220 });
            if (alone && !hints) it.own(); // 보여 주지 않아도 혼자 썼다 → 스스로 맞힌 낱말로 센다
            sayEn(it.en); later(words ? 2400 : 1500, done);
          } });
        band(0); wait();
      };
      begin();
      later(350, () => sayMix([[alone ? '이번에는 글자가 숨었어요. 혼자 써 봐요.' : `글자를 따라 ${it.what === '단어' ? '단어를' : '문장을'} 써요.`, 'ko'], [it.en, 'en']]));
      on = { hear: () => { S().sfx('tap'); sayEn(it.en); }, redo: () => { S().sfx('tap'); const old = $('#enBoard'), neu = old.cloneNode(false); old.parentNode.replaceChild(neu, old); wrap.classList.remove('win'); begin(); } };
    };
  }
  function startWord(id) {
    const w = W[id], u = UNIT.wrt, ids = writeIds(u);
    title(u.name); // 혼자 쓸 때 보고 쓰지 않게 제목에는 단어를 적지 않는다
    const hear = (done) => {
      bar(0, 1);
      pane().innerHTML = `<div class="en-card"><button class="en-hear big" data-ea="hear" aria-label="다시 듣기">${pic(id)}<i>🔊</i></button><div class="en-card-txt"><b class="en-en xl">${w.en}</b><span class="en-mean">${w.ko}</span><button class="big-btn go" data-ea="next">써 볼까요? ▶</button></div></div>`;
      seen(id);
      later(350, () => sayMix([[w.en, 'en'], ['이 단어를 손으로 써 볼까요?', 'ko'], [w.en, 'en']]));
      on = { hear: () => { S().sfx('tap'); sayEn(w.en); }, next: () => { S().sfx('tap'); done(); } };
    };
    R = { u: { id: '_write' }, i: 0, ok: 0, all: 0, back: { name: 'write' }, stages: [{ key: 'hear', name: '듣기', run: hear }, { key: 'trace', name: '따라 쓰기', run: writeStage(wordItem(id), false) }, { key: 'alone', name: '혼자 쓰기', run: writeStage(wordItem(id), true) }],
      end: () => {
        const e = E().w[id]; e.wr = (e.wr || 0) + 1;
        const got = pay(`wr:${id}`, $('#enPane')), nx = ids[ids.indexOf(id) + 1];
        S().sfx('win'); api.confetti(24);
        later(got ? 900 : 200, () => {
          result({ head: `${w.en} 쓰기를 다 했어요!`, lines: [got ? '⭐ 별 하나를 받았어요.' : '오늘 이 단어의 별은 이미 받았어요.', `지금까지 ${wroteN(u)}개 단어를 썼어요.`], again: () => go(nx ? { name: 'write', id: nx } : { name: 'write' }), list: { name: 'write' } });
          const b = body().querySelector('[data-ea="again"]'); if (b) b.textContent = nx ? `다음 단어 ${W[nx].en} ▶` : '단어판으로';
          sayKo('참 잘했어요!');
        });
      } };
    runStage();
  }

  // ── 문장 쓰기 ─────────────────────────────────────────────
  // 단어 쓰기와 같은 공책에 문장을 통째로 쓴다. 대문자로 시작하고, 띄어 쓰고, 마침표까지 찍는다: 듣기 → 따라 쓰기 → 혼자 쓰기
  function drawSent() {
    if (view.id) return startSent(view.id);
    const u = UNIT.wrs, book = sentBook();
    title(u.name);
    body().innerHTML = `<div class="en-abc-head"><span class="en-u-st big">${sentN(u)}/${sentIds(u).length} 문장을 썼어요</span><span class="en-tip">문장을 누르면 듣고 → 따라 쓰고 → 혼자 써요.</span></div>
      <div class="en-wsets">${u.sets.map(([name, l]) => `<h3>${name}</h3><div class="en-slist">${l.map(([id, en, ko, p]) => `<button class="en-w en-s${book[id] ? ' wrote' : ''}" data-ea="sent" data-id="${id}">${pic(p)}<span><b class="en-en">${esc(en)}</b><small>${ko}</small></span>${book[id] ? '<i class="m">✏️</i>' : ''}</button>`).join('')}</div>`).join('')}</div>`;
    on = { sent: (el) => { S().sfx('good'); go({ name: 'sent', id: el.dataset.id }); } };
  }
  function startSent(id) {
    const t = SENT[id], u = UNIT.wrs, ids = sentIds(u);
    title(u.name);
    const hear = (done) => {
      bar(0, 1);
      pane().innerHTML = `<div class="en-card"><button class="en-hear big" data-ea="hear" aria-label="다시 듣기">${pic(t.p)}<i>🔊</i></button><div class="en-card-txt"><b class="en-en lg">${esc(t.en)}</b><span class="en-mean">${t.ko}</span><button class="big-btn go" data-ea="next">써 볼까요? ▶</button></div></div>`;
      later(350, () => sayMix([[t.en, 'en'], ['이 문장을 손으로 써 볼까요?', 'ko'], [t.en, 'en']]));
      on = { hear: () => { S().sfx('tap'); sayEn(t.en); }, next: () => { S().sfx('tap'); done(); } };
    };
    R = { u: { id: '_sent' }, i: 0, ok: 0, all: 0, back: { name: 'sent' }, stages: [{ key: 'hear', name: '듣기', run: hear }, { key: 'trace', name: '따라 쓰기', run: writeStage(sentItem(id), false) }, { key: 'alone', name: '혼자 쓰기', run: writeStage(sentItem(id), true) }],
      end: () => {
        const book = sentBook(); book[id] = (book[id] || 0) + 1;
        const got = pay(`ws:${id}`, $('#enPane')), nx = ids[ids.indexOf(id) + 1];
        S().sfx('win'); api.confetti(30);
        later(got ? 900 : 200, () => {
          result({ head: '문장을 다 썼어요!', lines: [t.en, got ? '⭐ 별 하나를 받았어요.' : '오늘 이 문장의 별은 이미 받았어요.', `지금까지 ${sentN(u)}개 문장을 썼어요.`], again: () => go(nx ? { name: 'sent', id: nx } : { name: 'sent' }), list: { name: 'sent' } });
          const b = body().querySelector('[data-ea="again"]'); if (b) b.textContent = nx ? '다음 문장 ▶' : '문장판으로';
          sayKo('참 잘했어요!');
        });
      } };
    runStage();
  }

  // ── 오늘의 복습 ───────────────────────────────────────────
  function startReview() {
    title('오늘의 복습');
    const ids = B.due().filter((id) => W[id]).slice(0, 10), t = tier();
    if (!ids.length) { body().innerHTML = '<div class="en-result"><h2>오늘 복습할 낱말이 없어요</h2><p>새 단원을 배우면 내일부터 복습할 낱말이 돌아와요.</p><div class="en-result-btns"><button class="big-btn go" data-ea="list">목록으로 ▶</button></div></div>'; on = { list: () => go({ name: 'sec', sec: 'base' }) }; return; }
    const poolOf = (id) => { const home = (HOME[id] || []).filter((x) => x !== id); return home.length >= 3 ? [id, ...home] : [id, ...Object.keys(W).filter((x) => !!W[x].g === !!W[id].g && (W[x].g || {}).t === (W[id].g || {}).t)]; };
    R = { u: { id: '_review' }, i: 0, ok: 0, all: 0, back: { name: 'sec', sec: 'base' }, pay: () => pay('review', $('#enPane')),
      stages: [{ key: 'review', name: `다시 볼 낱말 ${ids.length}개`, run: (done) => series(ids.map((id, i) => (W[id].g && W[id].g.t === 'letter' ? { top: `<span class="en-if-mute en-en">${W[id].en}</span>`, en: W[id].en, ko: '잘 듣고 맞는 글자를 골라요.', choices: options(id, D.sets.letters, t ? 4 : 3).map(picCh), a: id, words: [id], guide: '잘 듣고 맞는 것을 골라요.', cls: 'listen' } : i % 2 ? reviewQ(id, poolOf(id), t, i) : chooseQ(id, poolOf(id), t, 0))), done) }],
      end: () => { const r = R, left = B.due().length; S().sfx('win'); api.confetti(30); api.persist(); result({ head: '오늘의 복습을 마쳤어요!', ratio: r.all ? r.ok / r.all : 1, lines: ['맞힌 낱말은 며칠 뒤에, 틀린 낱말은 내일 다시 만나요.', left ? `아직 ${left}개가 더 기다리고 있어요.` : ''], again: () => go({ name: 'review' }), list: { name: 'sec', sec: 'base' } }); sayKo('오늘의 복습을 마쳤어요! 참 잘했어요!'); } };
    runStage();
  }

  // ── 복습 놀이 ─────────────────────────────────────────────
  /** 놀이에 쓸 낱말: 배운 낱말 먼저, 모자라면 동물·음식에서 채운다 */
  function pool(n, ok) {
    const e = E(), fit = (id) => W[id] && W[id].art && (!ok || ok(W[id]));
    const mine = shuffle(Object.keys(e.w).filter((id) => e.w[id].n && fit(id)));
    const fill = shuffle(D.sets.animals.concat(D.sets.food).filter((id) => fit(id) && !mine.includes(id)));
    return mine.concat(fill).slice(0, n);
  }
  function gameEnd(id, clean, all) {
    const got = pay(`g:${id}`, $('#enPane') || body());
    S().sfx('win'); api.confetti(30);
    later(got ? 900 : 200, () => { result({ head: '놀이를 마쳤어요!', ratio: all ? clean / all : undefined, lines: [got ? '⭐ 별 하나를 받았어요.' : '이 놀이의 오늘 별은 이미 받았어요. 연습은 얼마든지 해도 좋아요.'], again: () => go({ name: 'game', id }), list: { name: 'sec', sec: 'game' } }); });
  }
  const GAME = {
    pairs() {
      const t = tier(), ids = pool(t === 2 ? 8 : 6), cards = shuffle(ids.flatMap((id) => [{ id, k: 'p' }, { id, k: 'w' }])), bad = new Set();
      let first = null, lock = false, found = 0;
      dbg.cards = cards.map((c) => c.id);
      pane().innerHTML = `<div class="en-pairs n${cards.length}">${cards.map((c, i) => `<button class="en-pcard" data-ea="flip" data-i="${i}"><span class="back">?</span><span class="face">${c.k === 'p' ? pic(c.id) : `<b class="en-en">${esc(W[c.id].en)}</b>`}</span></button>`).join('')}</div>`;
      sayKo('그림과 낱말의 짝을 찾아요.');
      on = { flip: (el) => {
        if (lock || el.classList.contains('open')) return;
        const c = cards[+el.dataset.i]; el.classList.add('open'); S().sfx('tap');
        if (c.k === 'w') sayEn(W[c.id].en);
        if (!first) { first = { el, c }; return; }
        const a = first; first = null;
        if (a.c.id === c.id) { a.el.classList.add('ok'); el.classList.add('ok'); S().sfx('good'); mark(c.id, !bad.has(c.id)); sayEn(W[c.id].en); found++; bar(found, ids.length); if (found === ids.length) { api.persist(); later(900, () => gameEnd('pairs', ids.filter((id) => !bad.has(id)).length, ids.length)); } }
        else { bad.add(a.c.id); bad.add(c.id); lock = true; S().sfx('nope'); later(900, () => { a.el.classList.remove('open'); el.classList.remove('open'); lock = false; }); }
      } };
    },
    bingo() {
      const t = tier(), n = t ? 4 : 3, ids = pool(n * n), calls = shuffle(ids), hit = new Set();
      let ci = 0, clean = 0, bad = false;
      const lines = []; for (let i = 0; i < n; i++) { lines.push(Array.from({ length: n }, (_, k) => i * n + k)); lines.push(Array.from({ length: n }, (_, k) => k * n + i)); } lines.push(Array.from({ length: n }, (_, k) => k * n + k)); lines.push(Array.from({ length: n }, (_, k) => k * n + (n - 1 - k)));
      pane().innerHTML = `<div class="en-bingo"><div class="en-bingo-side"><button class="en-hear" data-ea="hear" aria-label="다시 듣기"><span class="en-em">📣</span><i>🔊</i></button><b id="enCall" class="en-en lg${t ? ' en-if-mute' : ''}"></b><p class="en-ko">잘 듣고 그림을 눌러요. 한 줄을 채우면 빙고!</p></div>
        <div class="en-bingo-grid n${n}">${ids.map((id, i) => `<button class="en-bcell" data-ea="cell" data-i="${i}">${pic(id)}</button>`).join('')}</div></div>`;
      dbg.bingo = () => ids.indexOf(calls[ci]);
      const call = () => { bad = false; $('#enCall').textContent = W[calls[ci]].en; sayEn(W[calls[ci]].en); };
      later(300, () => { sayMix([['잘 듣고 그림을 눌러요.', 'ko'], [W[calls[0]].en, 'en']]); $('#enCall').textContent = W[calls[0]].en; });
      on = { hear: () => { S().sfx('tap'); sayEn(W[calls[ci]].en); }, cell: (el) => {
        const i = +el.dataset.i;
        if (hit.has(i) || ci >= calls.length) return;
        if (ids[i] !== calls[ci]) { bad = true; S().sfx('nope'); FX().shake(el); return; }
        hit.add(i); el.classList.add('ok'); S().sfx('good'); mark(ids[i], !bad); if (!bad) clean++; ci++;
        const win = lines.find((l) => l.every((x) => hit.has(x)));
        if (win) { win.forEach((x) => pane().querySelector(`[data-i="${x}"]`).classList.add('line')); api.persist(); sayEn('Bingo!'); return later(1100, () => gameEnd('bingo', clean, ci)); }
        later(700, call);
      } };
    },
    gap() {
      const ids = pool(8, (w) => letters(w.en).length >= 3 && !/[^a-z]/.test(w.en));
      R = { u: { id: '_gap' }, i: 0, ok: 0, all: 0, back: { name: 'sec', sec: 'game' }, stages: [{ key: 'gap', name: '빠진 글자', run: (done) => series(ids.map((id) => gapQ(id, false)), done) }], end: () => { const r = R; api.persist(); gameEnd('gap', r.ok, r.all); } };
      runStage();
    },
    paint() {
      const t = tier(), shapes = sample(['s_star', 's_heart', 's_circle', 's_square', 's_triangle'], 5), cols = ['c_red', 'c_blue', 'c_yellow', 'c_green', 'c_pink', 'c_purple'];
      const jobs = shapes.map((s) => ({ s, c: one(cols) }));
      let ji = 0, sel = null, bad = false, clean = 0;
      const pos = [[20, 30], [50, 24], [80, 30], [34, 72], [66, 72]];
      pane().innerHTML = `<div class="en-paint"><div class="en-paint-side"><button class="en-hear" data-ea="hear" aria-label="다시 듣기"><span class="en-em">🖌️</span><i>🔊</i></button><b id="enCall" class="en-en md${t ? ' en-if-mute' : ''}"></b>${t ? '<button class="en-hint" data-ea="peek">글자 보기</button>' : ''}
        <div class="en-palette">${cols.map((c) => `<button class="en-pal" data-ea="col" data-c="${c}" style="--c:${W[c].g.v}">${t ? '' : `<b class="en-en">${W[c].en}</b>`}</button>`).join('')}</div><p class="en-ko">색을 고르고, 들은 모양을 눌러 칠해요.</p></div>
        <svg class="en-canvas" viewBox="0 0 100 100">${shapes.map((s, i) => `<g data-ea="obj" data-s="${s}" transform="translate(${pos[i][0] - 14} ${pos[i][1] - 14}) scale(.28)" fill="#fff" stroke="#3a2f25" stroke-width="5" stroke-linejoin="round">${SH[W[s].g.v]}</g>`).join('')}</svg></div>`;
      const text = () => `Color the ${W[jobs[ji].s].en} ${W[jobs[ji].c].en}.`;
      dbg.paint = () => jobs[ji];
      const call = () => { bad = false; $('#enCall').textContent = text(); $('#enCall').classList.toggle('show', false); sayEn(text()); bar(ji, jobs.length); };
      later(300, () => { $('#enCall').textContent = text(); sayMix([['잘 듣고, 색을 골라 모양을 칠해요.', 'ko'], [text(), 'en']]); });
      on = { hear: () => { S().sfx('tap'); sayEn(text()); }, peek: () => { bad = true; $('#enCall').classList.add('show'); },
        col: (el) => { S().sfx('tap'); sel = el.dataset.c; pane().querySelectorAll('.en-pal').forEach((p) => p.classList.toggle('on', p === el)); },
        obj: (el) => {
          if (ji >= jobs.length) return;
          const j = jobs[ji];
          if (!sel) { sayKo('먼저 색을 골라요.'); return; }
          if (el.dataset.s !== j.s || sel !== j.c) { bad = true; S().sfx('nope'); FX().shake(pane().querySelector('.en-canvas')); later(500, () => sayEn(text())); return; }
          el.setAttribute('fill', W[j.c].g.v); el.removeAttribute('data-ea'); S().sfx('good'); mark(j.c, !bad); mark(j.s, !bad); if (!bad) clean++;
          ji++; if (ji >= jobs.length) { bar(1, 1); api.persist(); return later(900, () => gameEnd('paint', clean, jobs.length)); }
          later(700, call);
        } };
    },
    search() {
      const t = tier(), N = 8, ws = pool(12, (w) => /^[a-z]{3,7}$/.test(w.en)).slice(0, 12), grid = Array(N * N).fill(''), placed = [];
      const dirs = t === 2 ? [[1, 0], [0, 1], [1, 1]] : [[1, 0], [0, 1]];
      ws.forEach((id) => {
        if (placed.length >= 5) return;
        const en = W[id].en;
        for (let k = 0; k < 60; k++) {
          const [dx, dy] = one(dirs), x = rnd(0, N - 1 - dx * (en.length - 1)), y = rnd(0, N - 1 - dy * (en.length - 1));
          const cells = [...en].map((c, i) => (y + dy * i) * N + x + dx * i);
          if (cells.every((ci, i) => !grid[ci] || grid[ci] === en[i])) { cells.forEach((ci, i) => { grid[ci] = en[i]; }); placed.push({ id, cells }); return; }
        }
      });
      for (let i = 0; i < grid.length; i++) if (!grid[i]) grid[i] = one('abcdeghiklmnoprstuw'.split(''));
      let start = null, found = 0, bad = false, clean = 0;
      dbg.search = placed;
      pane().innerHTML = `<div class="en-search"><div class="en-search-list">${placed.map((p) => `<span data-w="${p.id}">${pic(p.id)}<b class="en-en">${t === 2 ? W[p.id].ko : W[p.id].en}</b></span>`).join('')}<p class="en-ko">낱말의 첫 글자와 끝 글자를 차례로 눌러요.</p></div>
        <div class="en-sgrid">${grid.map((c, i) => `<button class="en-scell en-en" data-ea="cell" data-i="${i}">${c}</button>`).join('')}</div></div>`;
      sayKo('글자판에 숨은 낱말을 찾아요. 첫 글자와 끝 글자를 차례로 눌러요.');
      on = { cell: (el) => {
        const i = +el.dataset.i;
        if (start === null) { start = i; el.classList.add('sel'); S().sfx('tap'); return; }
        const a = start; start = null; pane().querySelectorAll('.en-scell.sel').forEach((c) => c.classList.remove('sel'));
        const p = placed.find((q) => !q.done && ((q.cells[0] === a && q.cells[q.cells.length - 1] === i) || (q.cells[0] === i && q.cells[q.cells.length - 1] === a)));
        if (!p) { bad = true; S().sfx('nope'); return; }
        p.done = 1; p.cells.forEach((ci) => pane().querySelector(`.en-scell[data-i="${ci}"]`).classList.add('ok')); pane().querySelector(`[data-w="${p.id}"]`).classList.add('ok');
        S().sfx('good'); sayEn(W[p.id].en); mark(p.id, !bad); if (!bad) clean++; bad = false; found++; bar(found, placed.length);
        if (found === placed.length) { api.persist(); later(1000, () => gameEnd('search', clean, placed.length)); }
      } };
    },
  };
  function startGame() {
    const g = D.GAMES.find((x) => x.id === view.id) || D.GAMES[0];
    title(g.name);
    body().className = 'en-body v-stage';
    body().innerHTML = '<div class="en-prog"><i id="enBar"></i></div><div id="enPane" class="en-pane game"></div>';
    GAME[g.id]();
  }

  // ── 마을과 잇기 ───────────────────────────────────────────
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  /** 보호자가 영어 목표를 골랐을 때: 아이가 요즘 배우는 단원의 낱말로 부탁을 만든다. 원래 부탁(orig)과 단계 수가 같아 받는 별도 같다 */
  function villageRequest(orig, day, slot) {
    const e = E();
    const recent = D.UNITS.filter((u) => u.kind === 'words' && (e.u[u.id] || {}).last).sort((a, b) => e.u[b.id].last - e.u[a.id].last).slice(0, 2);
    const ids = [...new Set(recent.flatMap((u) => u.words))].filter((id) => (e.w[id] || {}).n && W[id].art);
    if (ids.length < 3) return null;
    const npcs = ['trader', 'tori', 'owl', 'gran', 'gramp', 'baker', 'farmer'], n = Math.max(1, Math.min(3, orig.steps.length)), h = hash(`${day}|${slot}`);
    const picks = Array.from({ length: n }, (_, i) => ids[(h + i * 7) % ids.length]).filter((id, i, a) => a.indexOf(id) === i);
    while (picks.length < n) picks.push(ids.find((id) => !picks.includes(id)) || ids[0]);
    const first = W[picks[0]];
    const steps = picks.map((id, i) => { const pl = HOME[id].filter((x) => x !== id); return { t: 'word', en: 1, word: W[id].en, others: [W[pl[(h + i) % pl.length]].en, W[pl[(h + i + 3) % pl.length]].en].filter((x, k, a) => a.indexOf(x) === k), pic: pic(id), ko: W[id].ko, ask: `${W[id].ko}${batchim(W[id].ko) ? '은' : '는'} 영어로 무엇일까요? 잘 듣고 골라요.` }; });
    return { id: `enx${slot}`, g: 'en', npc: npcs[h % npcs.length], age: orig.age, dyn: 1, ask: `친구가 영어 공부에서 배운 낱말이 궁금해요. ${first.ko}${batchim(first.ko) ? '을' : '를'} 영어로 알려 줄래요?`, steps };
  }
  /** 외국에서 온 손님(8세부터): 날마다 한 마디를 영어로 묻는다. 대답하면 하루 한 번 별 하나 */
  function visitor() {
    if (tier() < 1) return null;
    const a = ART().npc_visitor;
    return { src: a ? 'assets/english/npc_visitor.webp' : '', wh: a || [150, 340], done: paidToday('visitor'), open: openVisitor };
  }
  function openVisitor() {
    const turn = D.VILLAGE.visitor[B.dayNo() % D.VILLAGE.visitor.length], [en, ko, mine, wrong, unit] = turn, t = tier();
    const old = $('.en-visit'); if (old) old.remove();
    const el = document.createElement('div');
    el.className = `en-visit en-t${t}`;
    const a = ART().npc_visitor, who = a ? '<img class="en-npc" src="assets/english/npc_visitor.webp" alt="" draggable="false">' : '<span class="en-em">🧳</span>';
    let clean = true, over = false;
    const close = () => { api.hush(); el.remove(); if (api.villageRefresh) api.villageRefresh(); };
    const draw = (showKo) => {
      el.innerHTML = `<div class="en-visit-sheet"><button class="round-btn en-visit-x" data-ev="x" aria-label="돌아가기">←</button><div class="en-talk"><span class="en-talk-who">${who}<em>여행 온 손님 샘</em></span><div class="en-bubble"><b class="en-en lg">${esc(en)}</b>${showKo ? `<small>${ko}</small>` : ''}</div></div>
        <p class="en-ko">손님에게 영어로 대답해 줘요.${UNIT[unit] ? ` (${UNIT[unit].name}에서 배워요)` : ''}</p><div class="en-choices txt n3">${shuffle([mine, ...wrong]).map((x) => `<button class="en-ch txt" data-ev="pick" data-k="${esc(x)}"><b class="en-en">${esc(x)}</b></button>`).join('')}</div>
        <div class="en-say-btns"><button class="round-btn" data-ev="hear" aria-label="다시 듣기">🔊</button>${showKo ? '' : '<button class="en-hint" data-ev="ko">뜻 보기</button>'}</div></div>`;
    };
    draw(t < 2 && !(E().u[unit] || {}).n);
    el.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-ev]'); if (!b) return;
      const k = b.dataset.ev;
      if (k === 'x') return close();
      if (k === 'hear') return sayEn(en);
      if (k === 'ko') { clean = false; draw(true); return; }
      if (k === 'done') return close();
      if (k === 'pick' && !over) {
        if (b.dataset.k !== mine) { clean = false; b.classList.add('no'); S().sfx('nope'); FX().shake(b); return; }
        over = true; b.classList.add('ok'); S().sfx('good'); tally(clean); sayEn(mine);
        const got = pay('visitor', b);
        setTimeout(() => { if (!el.isConnected) return; el.querySelector('.en-visit-sheet').innerHTML = `<button class="round-btn en-visit-x" data-ev="x" aria-label="돌아가기">←</button><div class="en-talk"><span class="en-talk-who">${who}<em>여행 온 손님 샘</em></span><div class="en-bubble"><b class="en-en lg">Thank you! See you tomorrow!</b><small>고마워! 내일 또 만나!</small></div></div><p class="en-ko">${got ? '⭐ 별 하나를 받았어요. ' : ''}손님은 내일 또 다른 것을 물어봐요.</p><button class="big-btn go" data-ev="done">좋아요!</button>`; sayEn('Thank you! See you tomorrow!'); }, 1700);
      }
    });
    document.body.appendChild(el);
    muteCheck();
    setTimeout(() => sayEn(en), 350);
  }

  // ── 성우가 읽을 글 (tools/dump_lines.js) ───────────────────
  /** [글, 'en' | 'ko'] — 바뀌지 않는 글만. 영어는 원어민 목소리로 따로 녹음한다 */
  function lines() {
    const en = new Set(), ko = new Set();
    Object.values(W).forEach((w) => en.add(w.en));
    for (let n = 21; n < 100; n++) en.add(D.numWord(n));
    D.ALPHA.forEach(([c, , ws]) => en.add(c === 'X' ? `${c}. ${cap(W[ws[0]].en)} ends with ${c}.` : `${c}. ${c} is for ${W[ws[0]].en}.`));
    D.TALK.forEach((u) => { u.lines.forEach((l) => en.add(l[0])); u.reply.forEach(([q, a, w]) => [q, a, ...w].forEach((x) => en.add(x))); u.role.turns.forEach(([q, , a, w]) => [q, a, ...w].forEach((x) => en.add(x))); });
    D.READ.forEach((u) => { u.text.forEach((l) => en.add(l[0])); u.qs.forEach((q) => en.add(q.q)); });
    D.VILLAGE.visitor.forEach(([q, , a, w]) => [q, a, ...w].forEach((x) => en.add(x)));
    COUNTS.forEach(([, , pl]) => en.add(`How many ${pl}?`));
    MIX.forEach(([a, b, c]) => { en.add(`${cap(W[a].en)} and ${W[b].en} make…?`); en.add(`${cap(W[a].en)} and ${W[b].en} make ${W[c].en}.`); en.add(`What two colors make ${W[c].en}?`); });
    for (let h = 1; h <= 12; h++) [0, 15, 30, 45].forEach((m) => en.add(timeSay(h, m)));
    ['What color is it?', 'What day is it today?', 'What day is tomorrow?', 'What day was yesterday?', 'What month is it?', 'What is the date?', 'What time is it?', 'Bingo!', 'Thank you! See you tomorrow!', 'Good!', 'Great!', 'Nice!'].forEach((x) => en.add(x));
    Object.keys(SAYS).forEach((k) => { if (k !== 'calendar') { try { SAYS[k]().forEach((p) => en.add(p[0])); } catch (e) { /* 화면이 있어야 하는 것은 건너뛴다 */ } } });
    ['s_star', 's_heart', 's_circle', 's_square', 's_triangle'].forEach((s) => ['c_red', 'c_blue', 'c_yellow', 'c_green', 'c_pink', 'c_purple'].forEach((c) => en.add(`Color the ${W[s].en} ${W[c].en}.`)));
    ['잘 듣고 따라 말해 봐요.', '잘 듣고 맞는 것을 골라요.', '그림을 보고 영어 낱말을 골라요.', '빈칸에 들어갈 글자를 골라요.', '글자를 차례대로 눌러 낱말을 만들어요.', '잘 듣고, 큰 소리로 따라 말해 봐요.', '그림에 맞는 영어 낱말을 골라요.', '영어 낱말의 뜻을 골라요.', '우리말에 맞는 영어 낱말을 골라요.',
      '몇 개인지 세어 보고, 맞는 영어를 골라요.', '수를 보고 영어로 읽은 것을 골라요.', '잘 듣고 맞는 수를 골라요.', '전화번호를 잘 듣고 골라요.', '잘 듣고 몇 살인지 골라요.', '어떤 두 색을 섞었는지 골라요.', '두 색을 섞으면 무슨 색이 되는지 골라요.', '무슨 색인지 영어로 골라요.', '잘 듣고 맞는 것을 찾아요.',
      '맞는 요일을 영어로 골라요.', '이번 달을 영어로 골라요.', '어느 계절인지 골라요.', '동그라미 친 날짜를 영어로 골라요.', '달력을 보고 요일을 골라요.', '색칠된 쪽을 영어로 골라요.', '잘 듣고 맞는 시계를 골라요.', '시계를 보고 맞는 말을 골라요.', '낱말을 차례대로 눌러 문장을 만들어요.', '문장을 잘 들어 봐요.', '잘 듣고 어울리는 대답을 골라요.',
      '우리말에 맞는 영어 문장을 골라요.', '글을 읽어 봐요. 문장을 누르면 읽어 줘요.', '물음을 듣고 알맞은 답을 골라요.', '큰 글자를 따라 써요.', '작은 글자를 따라 써요.', '이 단어를 손으로 써 볼까요?', '글자를 따라 단어를 써요.', '이 문장을 손으로 써 볼까요?', '글자를 따라 문장을 써요.', '이번에는 글자가 숨었어요. 혼자 써 봐요.', '글자 이름과 낱말을 들어 봐요.', '참 잘했어요!', '오늘의 복습을 마쳤어요! 참 잘했어요!', '단원을 끝냈어요! 참 잘했어요!', '이 단원을 익혔어요! 참 잘했어요!',
      '그림과 낱말의 짝을 찾아요.', '잘 듣고 그림을 눌러요.', '잘 듣고, 색을 골라 모양을 칠해요.', '먼저 색을 골라요.', '글자판에 숨은 낱말을 찾아요. 첫 글자와 끝 글자를 차례로 눌러요.'].forEach((x) => ko.add(x));
    D.ALPHA.forEach(([c]) => ko.add(c === 'X' ? `${c}로 끝나는 낱말을 골라요.` : `${c}로 시작하는 낱말을 골라요.`));
    return [...en].map((t) => [t, 'en']).concat([...ko].map((t) => [t, 'ko']));
  }

  // ── 자료 검사 (tools 와 시험에서 부른다) ───────────────────
  function validate(art) {
    const bad = [], A = art || ART();
    D.DUP.forEach((id) => bad.push(`낱말 id 겹침: ${id}`));
    Object.values(W).forEach((w) => {
      if (!w.en || !w.ko) bad.push(`영어·뜻 없음: ${w.id}`);
      if (w.art ? !A[w.art] : !w.g) bad.push(`그림 없음: ${w.id}`);
      if (w.art && !w.em) bad.push(`그림말 없음: ${w.id}`);
    });
    const ids = new Set();
    D.UNITS.forEach((u) => {
      if (ids.has(u.id)) bad.push(`단원 id 겹침: ${u.id}`); ids.add(u.id);
      if (!STAGES[u.kind] && !['alpha', 'write', 'sent'].includes(u.kind)) bad.push(`단원 종류: ${u.id}`);
      (u.words || []).forEach((w, i) => { if (!W[w]) bad.push(`${u.id}: 없는 낱말 ${w}`); if (u.words.indexOf(w) !== i) bad.push(`${u.id}: 낱말 겹침 ${w}`); });
      if (u.kind === 'words') { if (u.words.length < 4) bad.push(`${u.id}: 낱말이 너무 적음`); const ens = u.words.map((w) => W[w].en); if (new Set(ens).size !== ens.length) bad.push(`${u.id}: 같은 영어 낱말`); }
      if (u.kind === 'write') writeIds(u).forEach((w, i, a) => { if (!W[w] || !/^[a-z]{2,6}$/.test(W[w].en)) bad.push(`${u.id}: 쓸 수 없는 낱말 ${w}`); if (a.indexOf(w) !== i) bad.push(`${u.id}: 낱말 겹침 ${w}`); });
      if (u.kind === 'sent') u.sets.forEach(([, l]) => l.forEach(([id, en, ko, p]) => { if (!ko || !W[p] || (window.LATIN && !window.LATIN.canWrite(en))) bad.push(`${u.id}: 쓸 수 없는 문장 ${en}`); if (sentIds(u).filter((x) => x === id).length !== 1) bad.push(`${u.id}: 문장 id 겹침 ${id}`); }));
      if (u.kind === 'quiz' && !GEN[u.gen]) bad.push(`${u.id}: 문제 만드는 것이 없음`);
      if (u.kind === 'talk') {
        const sig = {};
        u.order.forEach((k) => { const ws = words(u.lines[k][0]); if (new Set(ws.map((x) => x.toLowerCase())).size !== ws.length) bad.push(`${u.id}: 차례 문장에 같은 낱말 "${u.lines[k][0]}"`); const s = ws.slice().sort().join(' '); if (sig[s]) bad.push(`${u.id}: 낱말이 같은 문장 둘`); sig[s] = 1; if (ws.length < 2) bad.push(`${u.id}: 너무 짧은 문장`); });
        u.reply.forEach(([q, a, w]) => { if (w.includes(a) || new Set(w).size !== w.length || w.length < 2) bad.push(`${u.id}: 대답 보기 "${q}"`); });
        u.role.turns.forEach(([q, , a, w]) => { if (w.includes(a) || new Set(w).size !== w.length || w.length < 2) bad.push(`${u.id}: 역할 보기 "${q}"`); });
        if (!(window.VillageData ? window.VillageData.NPCS[u.npc] : true)) bad.push(`${u.id}: 없는 주민`);
      }
      if (u.kind === 'read') {
        if (!W[u.pic]) bad.push(`${u.id}: 그림`);
        const text = u.text.map((l) => l[0]).join(' ').toLowerCase();
        u.qs.forEach((q) => { if (new Set(q.c).size !== q.c.length || q.c.length < 3) bad.push(`${u.id}: 보기 "${q.q}"`); const key = q.c[0].toLowerCase().replace(/^(a|an|the|my|at|by|on|in|i) /, ''); if (!q.inf && !text.includes(key) && !(key === 'do' && text.includes('i '))) bad.push(`${u.id}: 정답이 글에 없음 "${q.c[0]}"`); });
      }
    });
    D.ALPHA.forEach(([c, , ws]) => {
      ws.forEach((w) => { if (!W[w]) bad.push(`알파벳 ${c}: 없는 낱말 ${w}`); else if (c === 'X' ? !W[w].en.endsWith('x') : W[w].en[0].toUpperCase() !== c) bad.push(`알파벳 ${c}: ${w}`); });
      if (window.LATIN && (!window.LATIN.upper(c) || !window.LATIN.compose(c))) bad.push(`알파벳 ${c}: 획 없음`);
      if (!W[`L_${c}`]) bad.push(`알파벳 ${c}: 글자 낱말 없음`);
    });
    Object.values(D.VILLAGE.items).concat(Object.values(D.VILLAGE.signs)).forEach((w) => { if (!W[w]) bad.push(`마을: 없는 낱말 ${w}`); });
    D.VILLAGE.visitor.forEach(([q, , a, w, u]) => { if (w.includes(a) || !UNIT[u]) bad.push(`손님: ${q}`); });
    return bad;
  }
  /** 만들어 내는 문제를 여러 번 만들어 보고 정답·보기를 검사한다(화면 없이) */
  function validateGen(times) {
    const bad = [], keep = api;
    Object.keys(GEN).forEach((g) => [0, 1, 2].forEach((t) => {
      for (let i = 0; i < (times || 40); i++) {
        let q;
        try { q = GEN[g](g === 'oclock' ? t : t, i); } catch (e) { bad.push(`${g} t${t} #${i}: ${e.message}`); continue; }
        const ks = q.choices.map((c) => String(c.k));
        if (ks.filter((k) => k === String(q.a)).length !== 1) bad.push(`${g} t${t} #${i}: 정답이 보기에 한 번 있어야 함 (${q.a} / ${ks.join(',')})`);
        if (new Set(ks).size !== ks.length) bad.push(`${g} t${t} #${i}: 보기 겹침 ${ks.join(',')}`);
        if (ks.length < 2) bad.push(`${g} t${t} #${i}: 보기 부족`);
        (q.words || []).forEach((w) => { if (!W[w]) bad.push(`${g}: 없는 낱말 ${w}`); });
      }
    }));
    api = keep;
    return bad;
  }

  function init(a, boot) {
    api = a; B = boot;
    $('#enBack').addEventListener('click', back);
    $('#enBody').addEventListener('click', (ev) => {
      const el = ev.target.closest('[data-ea]');
      if (!el || !$('#enBody').contains(el)) return;
      const fn = on[el.dataset.ea];
      if (fn) fn(el);
    });
    sectionProgress();
  }

  window.English = { init, open, enter, stop, sectionProgress, villageRequest, visitor, lines, validate, validateGen, pic,
    _: { GEN, mark, seen, pay, go: (v) => go(v), get view() { return view; }, get R() { return R; }, get on() { return on; }, tier, unitStatus, timeSay, pool, startLetter, dbg, get tracer() { return tracer; } } };
})();
