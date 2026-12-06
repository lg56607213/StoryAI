/* 농장 연못 낚시 — 농장 오른쪽 아래 연못가에 '🎣 낚시하기' 자리가 선다(village.js 의 EXT_FILES 로 늦게 받아 온다).
   흐름: 연못을 눌러 낚싯줄을 던진다 → 찌가 둥둥 떠서 기다린다 → 물고기가 물면 찌가 쏙 들어가고 "당겨요!" →
         당기기 단추를 톡톡 연타하거나 빙글빙글 돌려 감는다(8세부터는 줄의 팽팽함도 살펴야 한다: 너무 빨리 당기면 줄이 끊어진다) →
         물고기가 펄쩍 뛰어오르고 → 이름·크기 카드 → 바구니에 담기(작은 물고기 약속: 약속 크기보다 작으면 놓아준다) 또는 놓아주기.
   바구니에 담은 물고기는 집 부엌 선반(save.town.ck.pantry, cook.js)에 들어가서 생선구이 · 생선 꼬치 · 매운탕 재료가 된다.
   규칙은 바다 낚시(sea.js)와 같다: 하루 3마리까지, 하루 처음 담을 때만 별 5개. 놓치면 잃는 것은 없다("놓쳤어요, 다시!").
   낮·밤·비 오는 날에 잡히는 물고기가 다르다(메기는 밤, 미꾸라지는 비 오는 날). 겨울에는 물고기가 적고 개구리는 자러 간다.
   교육: 6~7세 — 톡톡 누르기 · 찌 보기 · 작은 물고기 놓아주기. 8세부터 — 팽팽함 살피기 · 자로 재기(몇 cm쯤인지 어림) · 민물고기와 바닷물고기(하루 한 번 물음).
   저장: save.town.fm = { day{d, kept, star, q}, n{cast, catch, rel, lost}, dex{}, best{} } */
(function () {
  'use strict';
  let C = null;
  const $ = (q, r) => (r || document).querySelector(q);
  const bat = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };
  const eul = (w) => w + (bat(w) ? '을' : '를');
  const ieyo = (w) => w + (bat(w) ? '이에요' : '예요');
  const KEEP = 3, STAR = 5, VER = '1'; // sea.js 와 같은 규칙: 하루 3마리, 하루 처음 담을 때 별 5
  const tier = () => (window.Grow ? window.Grow.tier() : 0);
  // ── 연못에 사는 것 ── len 몸길이 범위(cm) · min 작은 물고기 약속(이보다 작으면 놓아준다, 0 이면 약속 없음, 99 는 늘 놓아준다) · w 잘 잡히는 때(낮 · 밤 · 비) · fun 물고기가 아닌 손님(늘 놓아준다)
  const POND = [
    { id: 'f_bungeo', name: '붕어', en: 'crucian carp', icon: '🐟', art: 'item_fish_bungeo', len: [8, 30], min: 15, w: { day: 5, night: 2, rain: 4 }, pull: 1, tip: '연못과 강에 가장 흔한 민물고기예요. 몸이 넓적하고 비늘이 반짝여요.' },
    { id: 'f_ingeo', name: '잉어', en: 'carp', icon: '🐠', art: 'item_fish_carp', len: [20, 60], min: 30, w: { day: 2, night: 2, rain: 2 }, pull: 1.6, tip: '아주 크게 자라고 오래 사는 물고기예요. 입가에 수염이 두 쌍 있어요.' },
    { id: 'f_megi', name: '메기', en: 'catfish', icon: '🐟', art: 'item_fish_catfish', len: [20, 50], min: 25, w: { day: 1, night: 5, rain: 2 }, pull: 1.4, tip: '밤에 돌아다니는 물고기예요. 긴 수염으로 어두운 물속에서 먹이를 찾아요.' },
    { id: 'f_mikku', name: '미꾸라지', en: 'loach', icon: '🐟', art: 'item_fish_mikku', len: [8, 18], min: 0, w: { day: 1, night: 1, rain: 5 }, pull: 0.6, tip: '진흙 속에 사는 미끌미끌한 물고기예요. 비 오는 날 물 위로 올라와요. 추어탕의 재료예요.' },
    { id: 'f_songsari', name: '송사리', en: 'ricefish', icon: '🐟', art: 'item_fish_songsari', len: [2, 4], min: 99, w: { day: 3, night: 1, rain: 1 }, pull: 0.3, tip: '손가락 한 마디만 한 아주 작은 물고기예요. 눈이 커요. 작아서 늘 놓아줘요.' },
    { id: 'x_gajae', name: '가재', en: 'crayfish', icon: '🦞', art: 'item_st_gajae', len: [5, 10], min: 99, fun: 1, w: { day: 2, night: 2, rain: 1 }, pull: 0.5, tip: '물고기가 아니에요! 집게발이 두 개 있는 민물 가재예요. 뒤로 헤엄쳐요.' },
    { id: 'x_frog', name: '개구리', en: 'frog', icon: '🐸', art: 'item_fish_frog', len: [4, 8], min: 99, fun: 1, w: { day: 1, night: 3, rain: 4 }, pull: 0.4, tip: '물고기가 아니에요! 개구리가 미끼를 물었네요. 개굴개굴, 연못으로 돌려보내요.' },
  ];
  const byId = (id) => POND.find((f) => f.id === id);
  const SAY = {
    hi: '연못이에요. 붕어, 잉어, 메기가 살아요. 낚싯대를 던져 볼까요?', hiNight: '밤 연못이에요. 밤에는 메기가 잘 잡혀요.', hiRain: '비 오는 날 연못이에요. 미꾸라지가 물 위로 올라와요.', hiWinter: '겨울 연못이에요. 물고기들이 깊은 데서 천천히 움직여서 잘 안 잡혀요. 개구리는 겨울잠을 자요.',
    rule: `오늘 담을 수 있는 물고기는 ${KEEP}마리까지예요. 작은 물고기는 놓아줘요.`, full: '오늘 바구니는 벌써 채웠어요. 잡았다 놓아주기 연습을 해요.',
    cast: '연못을 눌러 낚싯줄을 던져요.', castHint: '연못을 눌러요', wait: '찌를 잘 보세요. 쏙 들어가면 당겨요.', waitHint: '찌를 잘 보세요…', early: '아직이에요. 찌가 쏙 들어갈 때까지 기다려요.',
    bite: '물었어요! 당겨요!', biteHint: '당겨요! 톡톡 눌러요', reelHint: '톡톡 눌러요! 빙글빙글 돌려도 돼요', reelHint1: '톡톡 당기고, 줄이 빨개지면 잠깐 쉬어요',
    tight: '줄이 팽팽해요! 잠깐 쉬어요.', snap: '줄이 끊어졌어요. 괜찮아요, 놓쳤어요, 다시!', miss: '놓쳤어요, 다시! 물고기가 미끼만 먹고 갔어요.', slip: '물고기가 빠져나갔어요. 놓쳤어요, 다시!',
    got: (f) => `${eul(f.name)} 잡았어요!`, fun: (f) => `어, ${ieyo(f.name)}! 물고기가 아니네요.`,
    small: (f, m) => `아직 어린 ${ieyo(f.name)}. 약속한 ${m}센티미터보다 작아요. 연못으로 돌려보내면 자라서 알을 낳아요.`, keep: (f) => `잘 자란 ${ieyo(f.name)}. 바구니에 담았어요. 집 부엌에서 요리할 수 있어요.`,
    rel: '연못으로 돌려보냈어요. 필요한 만큼만 가져가는 마음, 멋져요.', relSmall: '잘했어요! 어린 물고기를 연못으로 돌려보냈어요. 무럭무럭 자라렴!', relFun: '연못으로 돌려보냈어요. 다음에 또 만나자!', max: `바구니에는 ${KEEP}마리까지만 담기로 했어요. 연못으로 돌려보내요.`,
    star: `오늘 처음 담은 물고기예요! 별 ${STAR}개를 받았어요.`, basket: '바구니에 담았어요', back: '연못으로 돌려보냈어요', cmQ: '몸길이가 몇 센티미터쯤일까요? 자를 보고 어림해요.', cmOk: '맞아요! 자를 잘 읽었어요.', cmNo: (n) => `자를 다시 봐요. ${n}센티미터예요.`,
    ruleTxt0: '빨간 약속 줄보다 길면 가져가고, 짧으면 놓아줘요', ruleTxt1: (len, m) => `몸길이 ${len}cm · 약속은 ${m}cm부터 가져가요`, noRule: '이 물고기는 크기 약속이 없어요. 필요한 만큼만 가져가요', funRule: '물고기가 아니라서 바구니에 담지 않아요. 살살 놓아줘요',
    quit: '낚싯대를 거두었어요. 바구니의 물고기는 집 부엌에서 요리해요.', chip: (s) => `연못에서 잡은 ${s}. 집 부엌에서 생선구이나 매운탕을 만들어요.`,
  };
  // 8세부터 하루 한 번: 민물과 바닷물
  const NATQ = [
    { ask: '붕어와 잉어는 어디에 사는 물고기일까요?', opts: [['🏞️', '연못과 강 같은 민물'], ['🌊', '소금물인 바다']], why: '붕어와 잉어는 민물고기예요. 연못, 강, 호수처럼 소금기 없는 물에 살아요. 고등어나 갈치는 바닷물고기예요.' },
    { ask: '민물고기를 바다에 넣으면 어떻게 될까요?', opts: [['😣', '소금물이라 살 수 없어요'], ['😀', '더 잘 살아요']], why: '민물고기는 소금기 없는 물에 맞게 태어났어요. 바다의 소금물에서는 살 수 없어요. 그래서 물고기마다 사는 곳이 달라요.' },
    { ask: '작은 물고기를 놓아주는 까닭은 무엇일까요?', opts: [['🐣', '자라서 알을 낳게 하려고'], ['🙅', '맛이 없어서']], why: '어린 물고기를 돌려보내면 자라서 알을 낳아요. 그래야 연못에 물고기가 계속 살아요.' },
  ];

  // ── 저장 ──
  function fm() {
    const t = C.T();
    if (!t.fm || typeof t.fm !== 'object') t.fm = {};
    const s = t.fm;
    ['n', 'dex', 'best'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
    if (!s.day || s.day.d !== C.today()) s.day = { d: C.today(), kept: 0, star: 0, q: 0 };
    return s;
  }
  const count = (k) => { const s = fm(); s.n[k] = (s.n[k] || 0) + 1; };
  const stat = (g, miss) => { const s = C.gstat(g); s.req++; if (miss) s.hint++; else s.ok++; };
  /** 잡은 물고기는 집 부엌 선반(cook.js 와 같은 자리)에 들어간다 */
  function toPantry(id) { const t = C.T(); if (!t.ck || typeof t.ck !== 'object') t.ck = {}; if (!t.ck.pantry || typeof t.ck.pantry !== 'object') t.ck.pantry = {}; t.ck.pantry[id] = (t.ck.pantry[id] || 0) + 1; }
  const pantryFish = () => { const p = ((C.T().ck || {}).pantry) || {}; return POND.filter((f) => p[f.id] > 0).map((f) => ({ f, n: p[f.id] })); };
  const when = () => { const s = C.sky0(); return s.rain ? 'rain' : s.part === 3 ? 'night' : 'day'; };
  function pool() {
    const w = when(), winter = C.season() === 'winter';
    return POND.filter((f) => !(winter && f.id === 'x_frog')).map((f) => ({ f, w: Math.max(0, f.w[w] - (winter && !f.fun ? 1 : 0)) })).filter((x) => x.w > 0);
  }
  function pick(k) { // k: 이번에 몇 번째 잡았나(0부터). 첫 번째는 담을 수 있는 큰 것, 두 번째는 어린 것(놓아주기 배우기)
    const P = pool(), sum = P.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * sum, f = P[P.length - 1].f;
    for (const x of P) { r -= x.w; if (r <= 0) { f = x.f; break; } }
    if (k === 0 && (f.fun || f.min === 99)) { const real = P.filter((x) => !x.f.fun && x.f.min !== 99); if (real.length) f = real[Math.floor(Math.random() * real.length)].f; }
    const [lo, hi] = f.len;
    let len;
    if (k === 0 && f.min && f.min < 99) len = f.min + 1 + Math.floor(Math.random() * Math.max(1, hi - f.min));
    else if (k === 1 && f.min && f.min < 99) len = Math.max(lo, f.min - 2 - Math.floor(Math.random() * 5));
    else len = lo + Math.floor(Math.random() * (hi - lo + 1));
    return { f, len };
  }
  function heroSrc() { const EP = window.EP1_ART || {}, suit = C.api.save().suit || 'hero'; const a = (suit !== 'hero' && EP[`hero_suit_${suit}`]) || EP.hero_down_0; return a ? a.src : ''; }
  function ensureCss() { if (!$('link[data-ckcss]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `cook.css?v=${VER}`; l.dataset.ckcss = 1; document.head.appendChild(l); } }

  // ── 연못가: 시작 ──
  function open() {
    const s = fm(), w = when(), winter = C.season() === 'winter', P = pool();
    C.sfx('tap');
    C.overlay(`<h2>🎣 연못 낚시</h2><p>${winter ? SAY.hiWinter : w === 'night' ? SAY.hiNight : w === 'rain' ? SAY.hiRain : SAY.hi}</p>
      <p class="vl-sub">지금 잘 잡히는 것</p><div class="fsh-dex">${P.slice().sort((a, b) => b.w - a.w).map((x) => `<span><i>${C.pic(x.f.art, x.f.icon)}</i><b>${x.f.name}</b><small>${x.f.fun ? '놓아줘요' : x.f.min === 99 ? '너무 작아요' : x.f.min ? `${x.f.min}cm부터` : '약속 없음'}</small></span>`).join('')}</div>
      <p class="vl-sub">${s.day.kept >= KEEP ? SAY.full : SAY.rule} 오늘 바구니 ${s.day.kept}/${KEEP}</p>
      <div class="vl-row center"><button class="big-btn go" data-fshgo>🎣 낚시 시작</button><button class="big-btn" data-fshdex>📖 연못 도감</button></div>`, (e) => {
      if (e.target.closest('[data-fshgo]')) { C.sfx('good'); return game(); }
      if (e.target.closest('[data-fshdex]')) { C.sfx('tap'); return dex(); }
    });
    C.later(300, () => C.say(winter ? SAY.hiWinter : w === 'night' ? SAY.hiNight : w === 'rain' ? SAY.hiRain : SAY.hi));
  }
  function dex() {
    const s = fm();
    C.overlay(`<h2>📖 연못 도감 <small>${POND.filter((f) => s.dex[f.id]).length}/${POND.length}</small></h2><div class="fsh-dex">${POND.map((f) => `<span class="${s.dex[f.id] ? '' : 'no'}"><i>${C.pic(f.art, f.icon)}</i><b>${s.dex[f.id] ? f.name : '?'}</b><small>${s.dex[f.id] ? `${s.dex[f.id]}번${s.best[f.id] ? ` · 최고 ${s.best[f.id]}cm` : ''}` : '아직'}</small></span>`).join('')}</div>
      <p class="fsh-note">${tier() ? '연못과 강에 사는 물고기는 민물고기, 바다에 사는 물고기는 바닷물고기예요. 민물고기는 소금물에서 살 수 없어요.' : '연못에 사는 친구들이에요. 잡으면 도감에 모여요.'}</p><button class="big-btn" data-fshback>◀ 돌아가기</button>`, (e) => { if (e.target.closest('[data-fshback]')) { C.sfx('tap'); open(); } });
  }

  // ── 낚시 ──
  function game() {
    const s = fm(), tr = tier(), sky = when(), kept = [];
    let state = 'idle', tok = 0, k = 0, prog = 0, ten = 0, warn = 0, cur = null, loop = null, bx = 66, by = 64, ang = null, turn = 0, lastTap = 0;
    const scene = (ctl, hint) => {
      C.overlay(`<h2>🎣 연못 낚시 <small>바구니 ${s.day.kept}/${KEEP}</small></h2>
        <div class="fsh ${sky}" style="--bx:${bx}%;--by:${by}%"><span class="fsh-lily" style="left:70%;top:52%">🪷</span><span class="fsh-lily" style="left:88%;top:78%">🌿</span><span class="fsh-lily" style="left:40%;top:88%">🪷</span>
          <svg class="fsh-rod" viewBox="0 0 100 100" preserveAspectRatio="none"><path class="rod" d="M9 62 L22 28"/><path class="line" d=""/></svg>
          <span class="fsh-hero"><img src="${heroSrc()}" alt="" draggable="false"></span>
          <i class="fsh-ring"></i><i class="fsh-ring r2"></i><i class="fsh-shadow"></i><span class="fsh-bob">🔴</span><b class="fsh-bang">!</b><span class="fsh-jump"></span>
          <span class="fsh-basket">🪣 ${kept.length}</span><span class="fsh-hint">${hint}</span></div>
        <div class="fsh-ctl">${ctl}</div>`, onTap);
      const box = $('#town .fsh');
      if (box) { box.addEventListener('pointerdown', onWater); box.classList.add(state); }
      const reel = $('#town .fsh-reel');
      if (reel) { reel.addEventListener('pointerdown', reelDown); reel.addEventListener('pointermove', reelMove); reel.addEventListener('pointerup', reelUp); reel.addEventListener('pointercancel', reelUp); }
      line();
    };
    const box = () => $('#town .fsh');
    const setState = (st) => { const b = box(); if (b) { b.classList.remove(state); b.classList.add(st); } state = st; };
    const hint = (t) => { const h = $('#town .fsh-hint'); if (h) h.textContent = t; };
    const line = () => { const p = $('#town .fsh-rod .line'); if (!p) return; const x = state === 'idle' ? 22 : bx, y = state === 'idle' ? 60 : by; p.setAttribute('d', `M22 28 Q${(22 + x) / 2} ${Math.max(28, y) + (state === 'idle' ? 10 : 18)} ${x} ${y}`); };
    const ctlReel = () => `<button class="fsh-reel" data-fshreel><i>🎣</i>당겨요!</button><div class="fsh-bars"><div class="fsh-bar prog"><i></i><b>물고기 올라와요</b></div>${tr ? '<div class="fsh-bar ten"><i></i><u></u><b>줄 팽팽함</b></div>' : ''}</div>`;
    const idle = () => { stop(); state = 'idle'; scene('<button class="big-btn go" data-fshcast>🎣 낚싯줄 던지기</button><button class="big-btn ghost" data-fshquit>그만하기</button>', SAY.castHint); C.say(k || s.n.cast ? SAY.cast : [SAY.cast, SAY.wait]); };
    function onWater(e) {
      if (state !== 'idle' || e.target.closest('button')) return;
      const r = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 100, y = ((e.clientY - r.top) / r.height) * 100;
      if (y < 46 || x < 24) { C.sfx('pop'); return C.say(SAY.cast); }
      cast(Math.round(Math.min(92, Math.max(30, x))), Math.round(Math.min(90, Math.max(50, y))));
    }
    function cast(x, y) {
      if (state !== 'idle') return;
      bx = x || 66; by = y || 64; const b = box(); if (b) { b.style.setProperty('--bx', `${bx}%`); b.style.setProperty('--by', `${by}%`); }
      count('cast'); const my = ++tok; C.sfx('whoosh');
      setState('cast'); line();
      $('#town .fsh-ctl').innerHTML = ctlReel(); bindReel();
      C.later(500, () => { if (my !== tok) return; setState('wait'); hint(SAY.waitHint); C.say(SAY.wait); });
      const dur = 1500 + Math.random() * 2500;
      C.later(500 + dur, () => { if (my !== tok || state !== 'wait') return; cur = pick(k); setState('bite'); hint(SAY.biteHint); C.sfx('good'); C.say(SAY.bite);
        C.later(3200, () => { if (my !== tok || state !== 'bite') return; tok++; setState('miss'); C.sfx('pop'); hint('놓쳤어요, 다시!'); C.say(SAY.miss); C.later(1200, idle); }); });
    }
    function bindReel() { const r = $('#town .fsh-reel'); if (r) { r.addEventListener('pointerdown', reelDown); r.addEventListener('pointermove', reelMove); r.addEventListener('pointerup', reelUp); r.addEventListener('pointercancel', reelUp); } }
    function reelDown(e) { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ } const r = e.currentTarget.getBoundingClientRect(); ang = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); turn = 0; pull(); }
    function reelMove(e) { // 빙글빙글 돌려 감기: 50도마다 한 번 당긴 것으로
      if (ang == null || state !== 'reel') return;
      const r = e.currentTarget.getBoundingClientRect(), a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2);
      let d = a - ang; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
      ang = a; turn += Math.abs(d);
      const ic = $('i', e.currentTarget); if (ic) ic.style.transform = `rotate(${Math.round((turn * 180) / Math.PI)}deg)`;
      if (turn >= 0.87) { turn = 0; pull(true); }
    }
    function reelUp() { ang = null; }
    function pull(spin) {
      if (state === 'wait' || state === 'cast') { C.sfx('pop'); return C.say(SAY.early); }
      if (state === 'bite') { state = 'reel'; const b = box(); if (b) { b.classList.remove('bite'); b.classList.add('reel'); } prog = 0.08; ten = 0; warn = 0; hint(tr ? SAY.reelHint1 : SAY.reelHint); tok++; startLoop(); C.sfx('coin'); }
      if (state !== 'reel') return;
      const now = Date.now(), gap = now - lastTap; lastTap = now;
      prog = Math.min(1, prog + (tr ? 0.1 : 0.12) / Math.max(0.6, cur.f.pull * (tr ? 0.7 : 0.8)));
      if (tr) { ten = Math.min(1.3, ten + (gap < 170 ? 0.22 : 0.12) * cur.f.pull); } // 너무 빨리 연타하면 줄이 팽팽해진다 — 천천히 또박또박
      C.sfx(spin ? 'step' : 'tap');
      bars();
      if (prog >= 1) return caught();
    }
    function startLoop() {
      stop();
      loop = setInterval(() => {
        if (state !== 'reel') return stop();
        prog = Math.max(0, prog - 0.006 * cur.f.pull); // 물고기가 버틴다 — 손을 멈추면 조금씩 내려간다
        if (tr) {
          ten = Math.max(0, ten - 0.08);
          const t = $('#town .fsh-bar.ten'); if (t) t.classList.toggle('hot', ten > 0.72);
          if (ten >= 1) { warn++; ten = 0.45; prog = Math.max(0.05, prog - 0.15); C.sfx('nope'); hint(SAY.tight); C.say(SAY.tight); if (warn >= 3) return lost(SAY.snap); }
        }
        if (prog <= 0 && Date.now() - lastTap > 4000) return lost(SAY.slip);
        bars();
      }, 100);
    }
    const stop = () => { if (loop) { clearInterval(loop); loop = null; } };
    const bars = () => { const p = $('#town .fsh-bar.prog i'); if (p) p.style.width = `${Math.round(prog * 100)}%`; const t = $('#town .fsh-bar.ten i'); if (t) t.style.width = `${Math.round(Math.min(1, ten) * 100)}%`; };
    function lost(msg) { stop(); tok++; count('lost'); setState('miss'); hint('놓쳤어요, 다시!'); C.sfx('pop'); C.say(msg); C.later(1600, idle); }
    function caught() {
      stop(); tok++; const { f, len } = cur; k++; count('catch');
      s.dex[f.id] = (s.dex[f.id] || 0) + 1; if (!f.fun && (!s.best[f.id] || len > s.best[f.id])) s.best[f.id] = len;
      setState('got'); const j = $('#town .fsh-jump'); if (j) j.innerHTML = C.pic(f.art, f.icon);
      hint(f.fun ? SAY.fun(f) : SAY.got(f)); C.sfx('win'); C.api.persist();
      const hb = $('#town .fsh-ctl'); if (hb) hb.innerHTML = '';
      C.later(1100, () => card(f, len));
    }
    // ── 카드: 이름 · 자 · 담기/놓아주기 ──
    function card(f, len) {
      const max = Math.max(f.len[1], len + 5, f.min < 99 ? f.min + 5 : 0), pct = Math.round((len / max) * 100), mpct = f.min && f.min < 99 ? Math.round((f.min / max) * 100) : 0;
      const tooSmall = f.min === 99 || (f.min && len < f.min), full = s.day.kept >= KEEP;
      const ruleTxt = f.fun ? SAY.funRule : f.min === 99 ? '너무 작은 물고기예요. 늘 놓아줘요' : f.min ? (tr ? SAY.ruleTxt1(len, f.min) : SAY.ruleTxt0) : SAY.noRule;
      const est = tr && !f.fun && f.min !== 99; // 8세부터: 몇 cm 쯤인지 어림한 뒤에 숫자가 보인다
      const opts = est ? [len, len + 5 + Math.floor(Math.random() * 3), Math.max(1, len - 5 - Math.floor(Math.random() * 3))].sort(() => Math.random() - 0.5) : [];
      C.overlay(`<h2>${f.fun ? '🐸' : '🐟'} ${f.fun ? SAY.fun(f) : SAY.got(f)}</h2><div class="sea-card"><span>${C.pic(f.art, f.icon)}</span><b>${f.name}</b>${tr ? `<em class="sea-en">${f.en}</em>` : ''}<small>${f.tip}</small></div>
        <div class="sea-ruler" aria-label="자"><i style="width:${pct}%"></i>${mpct ? `<u style="left:${mpct}%"></u>` : ''}<span class="fsh-cm">${!est && (tr || !f.min) && !f.fun ? `${len}cm` : ''}</span></div>
        ${est ? `<p class="vl-sub">${SAY.cmQ}</p><div class="ckh-qopts fsh-est">${opts.map((v) => `<button class="ckh-qopt" data-fshcm="${v}">${v}cm</button>`).join('')}</div>` : ''}
        <p class="vl-sub">${ruleTxt}</p>
        <div class="vl-row center">${f.fun || f.min === 99 ? '' : '<button class="big-btn go" data-fshkeep>🪣 바구니에 담기</button>'}<button class="big-btn${f.fun || f.min === 99 ? ' go' : ''}" data-fshrel>🏞️ 놓아주기</button></div>`, (e) => {
        const cm = e.target.closest('[data-fshcm]');
        if (cm) { if (cm.classList.contains('ok') || cm.classList.contains('no')) return; const ok = +cm.dataset.fshcm === len; const gs = C.gstat('math'); gs.req++; if (ok) { gs.ok++; C.wk().ok++; cm.classList.add('ok'); C.sfx('letter'); C.say(SAY.cmOk); } else { gs.hint++; C.wk().hint++; cm.classList.add('no'); C.sfx('nope'); C.say(SAY.cmNo(len)); } const sp = $('#town .fsh-cm'); if (sp) sp.textContent = `${len}cm`; C.api.persist(); return; }
        const kp = e.target.closest('[data-fshkeep]'), rl = e.target.closest('[data-fshrel]');
        if (!kp && !rl) return;
        let msg, put = false;
        if (kp && tooSmall) { msg = SAY.small(f, f.min); stat('nature', 1); count('rel'); C.sfx('nope'); }
        else if (kp && full) { msg = SAY.max; stat('nature', 0); count('rel'); }
        else if (kp) { put = true; kept.push(f.id); toPantry(f.id); msg = SAY.keep(f); stat('nature', 0); }
        else { count('rel'); stat('nature', 0); msg = f.fun ? SAY.relFun : tooSmall ? SAY.relSmall : SAY.rel; }
        let star = false;
        if (put) { s.day.kept++; if (!s.day.star) { s.day.star = 1; star = true; C.addCoins(STAR); } }
        C.api.persist(); C.hud(); C.refresh();
        C.overlay(`<h2>${put ? '🪣 ' + SAY.basket : '🏞️ ' + SAY.back}</h2><span class="vl-built">${C.pic(f.art, f.icon)}</span><p>${msg}</p>${star ? `<p class="play-prize">⭐ ${SAY.star}</p>` : ''}<p class="vl-sub">오늘 바구니 ${s.day.kept}/${KEEP}</p>
          <div class="vl-row center"><button class="big-btn go" data-fshnext>🎣 다시 던지기</button><button class="big-btn" data-fshquit>🏠 그만하기</button></div>`, onTap);
        if (star) { C.sfx('coin'); const pill = $('#town .star-pill'), from = $('#town .vl-built'); if (pill && from) C.FX().fly('⭐', from, pill, { size: 30, arc: 80, dur: 600 }).then(() => C.hud()); }
        C.say(star ? [msg, SAY.star] : msg);
      });
      C.later(300, () => C.say(f.fun ? f.tip : f.min === 99 ? [`${ieyo(f.name)}!`, f.tip] : [`${ieyo(f.name)}!`, est ? SAY.cmQ : f.min ? (tr ? `몸길이는 ${len}센티미터예요. 약속은 ${f.min}센티미터부터예요.` : '빨간 약속 줄과 견주어 봐요.') : SAY.noRule]));
    }
    async function quit() {
      stop(); tok++; C.closeOverlay(); C.api.persist(); C.refresh();
      C.tell(k ? SAY.quit : '다음에 또 낚시하러 와요.');
      if (tr && k && !s.day.q) { // 8세부터 하루 한 번: 민물과 바닷물
        s.day.q = 1; C.api.persist();
        const q = NATQ[C.hash(`${C.today()}|fmq`) % NATQ.length];
        const r = await C.quiz({ title: '🐟 민물과 바닷물', ask: q.ask, opts: q.opts, ok: 0, why: q.why, good: '맞아요! 참 잘 알고 있어요.', who: C.NPCS && C.NPCS.farmer ? C.NPCS.farmer.name : '농장 아저씨', whoPic: C.NPCS && C.NPCS.farmer ? C.npic('farmer') : undefined });
        if (!r.skip) { stat('nature', r.miss); C.api.persist(); }
      }
    }
    function onTap(e) {
      if (e.target.closest('[data-fshcast]')) return cast(66 + Math.round(Math.random() * 16 - 8), 64 + Math.round(Math.random() * 10 - 5));
      if (e.target.closest('[data-fshnext]')) { C.sfx('tap'); return idle(); }
      if (e.target.closest('[data-fshquit]')) { C.sfx('tap'); return quit(); }
      if (e.target.closest('[data-x]')) { stop(); tok++; }
    }
    idle();
  }

  // ── 마을에 끼워 넣기 ──
  function patchEnts(a, out) {
    if (a !== 'farm') return out;
    const s = fm();
    out.push(C.art('fm_fishspot', 2520, 1300, 120, { id: 'fsh_pond', name: '연못 낚시터', nameSize: 16, emoji: '🎣', col: { r: 34 }, badge: s.day.kept ? null : '🎣', label: '🎣 낚시하기', act: () => open() }));
    return out;
  }
  const areaOf = (id) => (typeof id === 'string' && id.startsWith('fsh_') ? 'farm' : null);
  const chips = (a) => { if (a !== 'farm' && a !== 'home') return ''; const n = pantryFish().reduce((x, y) => x + y.n, 0); return n ? `<button class="vw-chip" data-wc="xfmfish">🪣 연못 물고기 ${n}</button>` : ''; };
  function chipTap(k) { if (k !== 'xfmfish') return false; C.sfx('tap'); C.tell(SAY.chip(pantryFish().map((x) => `${x.f.name} ${x.n}마리`).join(', '))); return true; }
  const sig = () => { const s = (C.T().fm || {}).day || {}; return `${s.kept || 0}`; };
  function museumHtml(cell) { const s = fm(), n = POND.filter((f) => s.dex[f.id]).length; return `<h3>🏞️ 연못 도감 <em>${n}/${POND.length}</em></h3><div class="vl-cells">${POND.map((f) => cell(s.dex[f.id], C.pic(f.art, f.icon), f.name, `${s.dex[f.id] || 0}번 만남${s.best[f.id] ? ` · ${s.best[f.id]}cm` : ''}`, f.name)).join('')}</div>`; }
  function parentHtml() {
    const s = fm(), n = s.n;
    return `<section><h3>연못 낚시</h3><dl class="vp-facts"><div><dt>해 본 것</dt><dd>던지기 ${n.cast || 0}번 · 잡음 ${n.catch || 0}번 · 놓침 ${n.lost || 0}번</dd></div><div><dt>작은 물고기 약속</dt><dd>연못으로 돌려보냄 ${n.rel || 0}번</dd></div><div><dt>연못 도감</dt><dd>${POND.filter((f) => s.dex[f.id]).length}/${POND.length}</dd></div></dl>
      <p class="vp-note">농장 연못에서 낚싯줄을 던지고, 찌가 들어가면 톡톡 눌러(또는 빙글빙글 돌려) 당겨 잡습니다. 하루 ${KEEP}마리까지 바구니에 담고, 약속 크기보다 작은 물고기는 놓아줍니다. 담은 물고기는 집 부엌에서 생선구이 · 생선 꼬치 · 매운탕(8세부터) 재료가 됩니다. 8세부터는 줄의 팽팽함을 살펴 천천히 당기기, 자로 몸길이 어림하기(cm), 민물고기와 바닷물고기 물음(하루 한 번)이 나옵니다. 별은 하루 처음 담은 물고기에 ${STAR}개입니다. 놓쳐도 잃는 것은 없습니다.</p></section>`;
  }
  function lines() {
    const out = Object.values(SAY).filter((v) => typeof v === 'string');
    POND.forEach((f) => { out.push(f.tip, f.name, `${ieyo(f.name)}!`, SAY.got(f), SAY.fun(f), SAY.keep(f)); if (f.min && f.min < 99) { out.push(SAY.small(f, f.min), `몸길이는 ${f.min}센티미터예요.`); } });
    NATQ.forEach((q) => { out.push(q.ask, q.why); q.opts.forEach((o) => out.push(o[1])); });
    out.push('놓쳤어요, 다시!', '다음에 또 낚시하러 와요.', '맞아요! 참 잘 알고 있어요.', '빨간 약속 줄과 견주어 봐요.', '연못과 강에 사는 물고기는 민물고기, 바다에 사는 물고기는 바닷물고기예요. 민물고기는 소금물에서 살 수 없어요.', '연못에 사는 친구들이에요. 잡으면 도감에 모여요.');
    return out;
  }
  function init(ctx) { C = ctx; ensureCss(); }
  (window.VillageExt = window.VillageExt || []).push({ key: 'fish', init, patchEnts, areaOf, chips, chipTap, sig, museumHtml, parentHtml, lines });
  window.VFish = { POND, KEEP, STAR, item: (id) => { const f = byId(id); return f ? { id, name: f.name, icon: f.icon, art: f.art } : null; }, _open: open, _game: game, _fm: () => fm() };
})();
