/* 단짝이랑 나의 토마토밭 — window.Garden (VillageExt 'garden').
   농장 한쪽의 작은 밭 하나. 단짝이 먼저 "토마토 보러 가자!" 하고 말을 걸고, 같이 심고 · 들여다보고 · 따고 · 스파게티를 해서 똑같이 나눠 먹는다.
   지키는 것: 심은 다음 날 익는다. 며칠을 쉬어도 시들지 않고 기다린다. "나중에"라고 하면 그날은 다시 조르지 않는다.
             별을 받지도 쓰지도 않는다(먹으려고 키우는 밭). 단짝의 말은 언제나 밭의 진짜 모습과 같다. 불은 어른(할머니)이 켜고 끈다. 칼은 쓰지 않는다.
   셈은 이야기 안에서 손으로 한다: 꽃 · 열매 세기 → 여섯 개를 둘이 똑같이 나누기 → 하나 먹으면 몇 개 남을까. 틀려도 벌이 없고 같이 센다.
   저장: save.town.gd = { d: 심은 날, at: 심은 때(ms), pk: 따 두었나, n: 나눠 먹은 횟수, last: 마지막으로 먹은 날, ask: { d, no, k: {} } } */
(function () {
  'use strict';
  let C = null;
  const BED = { x: 2470, y: 1070, w: 230, d: 112 }, NUM = 6, MIN = 60000, TAU = Math.PI * 2;
  const W = () => C.W(), Pet = () => window.Pet, B = () => window.Buddy, BK = () => window.Buddy.kit;
  const V = (id) => `assets/village/${id}.webp`;
  const nm = ['', '하나', '둘', '셋', '넷', '다섯', '여섯'];
  // 단짝이 하는 말: [말할 줄 아는 단짝, 아기 단짝]. 아기의 말은 해설이 풀어 준다
  const SAY = {
    plant: ['우리 토마토 심으러 가자! 내가 씨앗 챙겼어.', '토마! 토마!'], plantB: '아기 단짝이 토마토를 심고 싶은가 봐요. 안고 같이 가 볼까요?',
    peek: ['토마토 얼마나 자랐는지 보러 가자!', '토마? 토마?'], peekB: '아기 단짝이 토마토가 얼마나 자랐는지 궁금한가 봐요. 같이 보러 갈까요?',
    eat: ['토마토가 빨개졌어! 우리 스파게티 해 먹을까?', '빨개! 냠냠!'], eatB: '토마토가 빨갛게 익었어요! 아기 단짝이 같이 먹고 싶은가 봐요. 스파게티를 해 먹을까요?',
    cook: ['아까 딴 토마토로 스파게티 해 먹을까?', '토마! 냠냠!'], cookB: '아까 딴 토마토가 기다려요. 스파게티를 해 먹을까요?',
    later: ['그래! 토마토는 기다려 줄 거야.', '응!'], laterB: '괜찮아요. 토마토는 시들지 않고 기다려요.',
    go: ['신난다! 가자!', '가! 가!'],
    grow: '다 심었어요! 토마토는 하룻밤 자고 나면 빨갛게 익어요.', growP: ['내일 또 보러 오자!', '또! 또!'],
    sprout: ['새싹이 나왔어! 목마른가 봐, 물 주자.', '아가! 아가!'], sproutB: '땅에서 새싹이 나왔어요. 물을 줄까요?', sproutEnd: '새싹이 물을 마셨어요. 조금 뒤에는 꽃이 펴요.',
    look: '잎을 살살 밀어 봐요. 뒤에 숨어 있어요!', flower: ['꽃이 여섯 송이! 꽃이 진 자리에 토마토가 열린대.', '꼬! 꼬!'], flowerB: '꽃이 여섯 송이예요! 꽃이 진 자리에 토마토가 열려요.',
    green: ['토마토가 여섯 개! 아직 초록색이네. 내일은 빨개질 거야.', '토마! 토마!'], greenB: '토마토가 여섯 개예요! 아직 초록색이에요. 내일은 빨개져요.',
    pick: ['빨개졌다! 여섯 개 다 따자.', '빨개! 빨개!'], picked: '토마토 여섯 개를 땄어요! 집에 가서 스파게티를 만들어요.',
    wash: '토마토를 물에 뽀득뽀득 씻어요!', fire: '불은 할머니가 켤게. 뜨거우니까 어른이 하는 거란다.', pan: '토마토를 하나씩 팬에 퐁당!', stir: '할머니가 삶은 면을 넣었어요. 숟가락으로 빙글빙글 저어요!', stirHalf: '토마토가 말랑해져서 면이 빨개져요!', off: '불은 할머니가 껐단다. 다 됐다, 맛있겠구나!',
    ask: ['토마토가 여섯 개네. 너랑 나랑 똑같이 나누면 몇 개씩일까?', '나도! 나도!'], askB: '토마토가 여섯 개예요. 둘이 똑같이 나누면 몇 개씩일까요?',
    give: '두 접시에 똑같이 나눠 담아 봐요!', giveTry: '하나씩 나눠 담으면서 알아볼까요?', even: ['세 개씩! 똑같다! 고마워.', '똑! 똑!'], evenB: '세 개씩이에요! 똑같이 나눴어요.',
    moreMe: ['어, 내 접시가 더 적네. 똑같아지게 옮겨 줄래?', '나도! 나도!'], morePal: ['어, 내가 더 많네. 똑같아지게 네 접시로 옮겨!', '아! 아!'], moreB: '한쪽이 더 많아요. 똑같아지게 옮겨 볼까요?',
    minus: ['세 개 중에 하나를 냠! 이제 내 접시에 몇 개 남았을까?', '냠! 냠!'], minusB: '단짝이 세 개 중에 하나를 먹었어요. 단짝 접시에 몇 개 남았을까요?', count: '같이 세어 봐요. 하나, 둘!', two: '맞아요, 두 개 남았어요!',
    mine: '이제 내 토마토를 입으로 가져가요. 냠냠!', end: ['우리가 키운 토마토라서 더 맛있다!', '마이따!'], endB: '같이 키워서 같이 먹으니 더 맛있어요!',
    again: '토마토를 사이좋게 나눠 먹었어요! 밭에 또 심으면 하룻밤 뒤에 또 열려요.',
    away: '단짝이 집에서 쉬고 있어요. 단짝이랑 같이 오면 토마토를 심고 돌볼 수 있어요.', asleep: '쉿, 단짝이 자고 있어요. 일어나면 같이 와요.',
  };

  // ── 밭의 상태 ──
  function gd() {
    const t = C.T(); if (!t.gd) t.gd = { d: '', at: 0, pk: 0, n: 0, last: '', ask: {} };
    const g = t.gd, d = C.today();
    if (!g.ask || g.ask.d !== d) g.ask = { d, no: 0, k: {} };
    if (g.d && d < g.d) { g.d = d; g.at = Date.now(); } // 기기 시계가 뒤로 갔다: 오늘 심은 것으로 친다
    return g;
  }
  /** empty 빈 밭 · sprout 새싹 · flower 꽃 · green 초록 열매 · ripe 익음 · picked 따 두었다 */
  function stage() {
    const g = gd(); if (g.pk) return 'picked'; if (!g.d) return 'empty'; if (C.today() > g.d) return 'ripe';
    const m = (Date.now() - g.at) / MIN; return m >= 120 ? 'green' : m >= 20 ? 'flower' : 'sprout';
  }
  const pal = () => (B() && B().has() ? C.api.save().pet : null);
  const baby = () => BK().lv() === 0;
  const stays = () => !!(B()._bd().stay);
  const line = (k) => { const v = SAY[k]; return Array.isArray(v) ? v[baby() ? 1 : 0] : v; };
  /** 단짝이 말한다. 아기 단짝이면 해설이 이어서 풀어 준다 */
  function talk(k) { C.tell(line(k), BK().pname()); if (baby() && SAY[`${k}B`]) C.later(1500, () => C.tell(SAY[`${k}B`])); }

  // ── 단짝이 먼저 말을 건다(하루에 한 가지를 한 번씩만) ──
  const KIND = { empty: 'plant', sprout: null, flower: 'peek', green: 'peek', ripe: 'eat', picked: 'cook' };
  function offerKind() {
    const g = gd(), p = pal(), k = KIND[stage()];
    if (!k || !p || p.asleep || stays() || Pet().dayOf() < 2 || g.ask.no || g.ask.k[k]) return null;
    if (k === 'plant' && g.last === C.today()) return null; // 오늘 나눠 먹었으면 새로 심자는 말은 내일
    return k;
  }
  const quiet = () => C.view() === 'home' && (document.querySelector('#vwSay') || { hidden: 1 }).hidden && !document.querySelector('#town .vl-over, #town .teeth') && !B().busy && !W().busy && !C.errand();
  let tries = 0, spot = '';
  function enter(a) {
    if (!C || !['village', 'home', 'farm'].includes(a)) return;
    tries = 0; spot = ''; const at = a;
    const look = () => {
      if (C.area() !== at || ++tries > 24) return;
      const h = W().hero(), now = `${Math.round(h.x)},${Math.round(h.y)}`, still = now === spot; spot = now;
      if (!offerKind()) return;
      if (quiet() && still) return offer(offerKind()); // 걷는 중에는 말을 끊지 않는다
      C.later(2200, look);
    };
    C.later(3600, look);
  }
  function offer(k) {
    const g = gd(); g.ask.k[k] = 1; C.api.persist(); C.sfx('pop');
    const q = W().pal(); q.hopT = 1.2;
    C.overlay(`<div class="gd-ask"><img src="${Pet().info().src}" alt="" draggable="false"><div class="gd-say"><b>${BK().pname()}</b><p>${line(k)}</p></div></div>${baby() ? `<p class="vl-sub">${SAY[`${k}B`]}</p>` : ''}
      <div class="vl-opts"><button class="vl-opt" data-gd="yes"><i>🍅</i><b>그래, 가자!</b></button><button class="vl-opt" data-gd="no"><i>👋</i><b>나중에 갈래</b></button></div>`, (e) => {
      const b = e.target.closest('[data-gd]'); if (!b) return;
      C.closeOverlay(); C.api.hush();
      if (b.dataset.gd === 'no') { gd().ask.no = 1; C.api.persist(); C.sfx('tap'); return talk('later'); }
      C.sfx('good'); C.tell(line('go'), BK().pname()); C.later(700, () => start(k));
    });
    const x = document.querySelector('#town .vl-over [data-x]'); if (x) x.addEventListener('click', () => { gd().ask.no = 1; C.api.persist(); }); // 그냥 닫아도 "나중에"와 같다
    C.later(300, () => C.say(baby() ? [line(k), SAY[`${k}B`]] : line(k)));
  }

  // ── 같이 가서 한다 ──
  const at = (area, xy, fn) => (C.area() === area ? fn() : C.travel(area, xy, fn));
  const toBed = (fn) => at('farm', [BED.x - 330, BED.y - 140], fn);
  const toHome = (fn) => at('home', [1200, 900], fn);
  function start(k) {
    const p = pal(); if (!p) return;
    if (p.asleep) return C.tell(SAY.asleep);
    if (stays()) return C.tell(SAY.away);
    if (k === 'plant') toBed(plant); else if (k === 'peek') toBed(peek); else if (k === 'eat') toBed(pick); else if (k === 'cook') toHome(cook);
  }
  /** 밭(또는 밭이 하는 말)을 눌렀을 때: 지금 할 수 있는 일로 */
  function tap() { const s = stage(); start(s === 'empty' ? 'plant' : s === 'ripe' ? 'eat' : s === 'picked' ? 'cook' : 'peek'); }
  /** 안거나 손을 잡고 간다 */
  async function together(x, y, dir) {
    const S = B()._A, k = BK(), q = S.q, a = S.h, s = a.x <= q.x ? -1 : 1;
    q.mode = 'free'; await k.hgo(q.x + s * 62, q.y); q.mode = baby() ? 'carry' : 'hand'; k.hearts(q);
    await k.hgo(x, y); a.dir = dir || 'right';
  }
  const bedSide = () => together(BED.x - BED.w / 2 - 34, BED.y - 30);
  const craft = (fn, o) => BK().big(window.Craft[fn], 'hero', o);
  const stageOpen = (f) => (o) => f(o);
  const both = (o) => Object.assign({ pal: Pet().info().src, palKind: C.api.save().pet.kind, baby: baby(), pn: BK().pname(), tier: window.Grow ? window.Grow.tier() : 0 }, o);

  function plant() {
    B()._scene(async () => {
      const k = BK(), A = B()._A; await bedSide();
      await craft('seed');
      const g = gd(); g.d = C.today(); g.at = Date.now(); g.pk = 0; B().count('gd_plant'); C.api.persist(); // 씨앗만 덮고 그만두어도 심은 것이다
      C.refresh();
      await craft('water', { src: V('crop_sprout') });
      k.hearts(A.q); C.sfx('fanfare'); C.tell(SAY.grow); await k.wait(3.2); C.tell(line('growP'), k.pname()); k.bg(k.hop(A.q)); await k.wait(1.2);
    });
  }
  function peek() {
    B()._scene(async () => {
      const k = BK(), A = B()._A, s = stage(); await bedSide();
      if (s === 'sprout') { talk('sprout'); await k.wait(baby() ? 3 : 1.8); await craft('water', { src: V('crop_sprout') }); C.tell(SAY.sproutEnd); await k.wait(1.6); }
      else { await k.big(stageOpen(peekStage), 'hero', both({ green: s === 'green' })); B().count('gd_peek'); C.api.persist(); }
      k.hearts(A.q); k.bg(k.hop(A.q)); await k.wait(0.8);
    });
  }
  async function pick() {
    const ok = await B()._scene(async () => {
      const k = BK(), A = B()._A; await bedSide();
      talk('pick'); await k.wait(1.2);
      await craft('harvest', { id: 'gd', kind: 'fruit', six: 1, n: NUM, icon: '🍅', src: V('item_tomato') });
      const g = gd(); g.pk = 1; g.d = ''; g.at = 0; C.api.persist(); B().saw('harvest');
      k.hearts(A.q); C.tell(SAY.picked); await k.wait(2.2);
    });
    if (ok && C.area() === 'farm') toHome(cook);
  }
  function cook() {
    if (!gd().pk) return;
    B()._scene(async () => {
      const k = BK(), K = k.K, A = B()._A;
      await together(1040, K.sink[1] + 24, 'up');
      await k.big(stageOpen(cookStage), 'hero', both({ gran: V('npc_gran') }));
      const q = A.q, a = A.h, y = K.table[1] + 46, dish = k.prop({ emo: '🍝', h: 46, x: K.table[0], y: K.table[1] - 58 });
      await k.hgo(K.table[0] - 118, y); a.dir = 'right'; q.mode = 'free'; await k.tw(q, { x: K.table[0] + 118, y, lift: 0 }, 0.5, 1); q.face = -1;
      let miss = 0;
      await k.big(stageOpen(shareStage), 'hero', both({ onMiss: () => { miss++; } }));
      k.drop(dish);
      const g = gd(); g.pk = 0; g.n++; g.last = C.today();
      const gs = C.gstat('math'); if (miss) { gs.hint++; C.wk().hint++; C.mon().hint++; } else { gs.ok++; C.wk().ok++; C.mon().ok++; }
      B().count('gd_eat'); B().did('feed'); Pet().fed('tomato'); B().saw('share'); C.api.persist();
      C.sfx('fanfare'); k.hearts(q); k.hearts(a); if (B().album('tomato')) k.ft(q, '📔 추억 한 장!', '#ffe08a');
      C.tell(SAY.again); k.bg(k.hop(q)); await k.wait(2.4);
    });
  }

  // ── 큰 화면에 쓰는 그림 ──
  const kit = () => window.Care.kit;
  function put(c, im, x, y, h, rot, ax, ay, flip) { if (!kit().ok(im)) return; const w = im.naturalWidth * h / im.naturalHeight; c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (flip) c.scale(-1, 1); c.drawImage(im, -w * (ax == null ? 0.5 : ax), -h * (ay == null ? 0.5 : ay), w, h); c.restore(); }
  /** 안내 글에 누가 하는 말인지 이름표를 붙인다 */
  function tip(S, who, text, then) { S.tip(text); const el = S.ctx.canvas.parentNode.querySelector('.teeth-tip'); el.classList.add('gd-tip'); if (who) { const b = document.createElement('b'); b.className = 'gd-who'; b.textContent = who; el.prepend(b); } S.talkT = who ? S.t : -9; if (then) S.later(Math.max(1500, text.length * 120), then); }
  const pals = (S, o, k, then) => { tip(S, o.pn, SAY[k][o.baby ? 1 : 0], o.baby && SAY[`${k}B`] ? () => tip(S, '', SAY[`${k}B`], then) : then); };
  const bob = (S) => (S.t - (S.talkT || -9) < 1.6 ? Math.abs(Math.sin(S.t * 9)) * 14 : 0);
  function plate(c, x, y, r) { c.fillStyle = 'rgba(60,30,10,.2)'; c.beginPath(); c.ellipse(x, y + 20, r + 8, r * 0.5, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.strokeStyle = '#c9d3dc'; c.lineWidth = 6; c.beginPath(); c.ellipse(x, y, r, r * 0.5, 0, 0, TAU); c.fill(); c.stroke(); c.strokeStyle = '#8ec7e8'; c.lineWidth = 5; c.beginPath(); c.ellipse(x, y, r * 0.88, r * 0.43, 0, 0, TAU); c.stroke(); }
  /** 면 한 무더기. u 0 하얀 면 → 1 토마토로 빨개진 면 */
  function noodles(c, x, y, r, u, rot) {
    const mix = (a, b) => Math.round(a + (b - a) * u), col = `rgb(${mix(250, 240)},${mix(226, 120)},${mix(150, 56)})`, dk = `rgb(${mix(214, 176)},${mix(172, 62)},${mix(84, 24)})`;
    c.save(); c.translate(x, y); c.scale(1, 0.5); c.fillStyle = dk; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.rotate(rot || 0); c.lineCap = 'round';
    for (let i = 0; i < 22; i++) { const a = i * 2.4, d = r * (0.15 + 0.72 * ((i * 7) % 22) / 22), R = r * (0.16 + 0.1 * (i % 3)), px = Math.cos(a) * d, py = Math.sin(a) * d; [[dk, 15], [col, 10]].forEach((s) => { c.strokeStyle = s[0]; c.lineWidth = s[1]; c.beginPath(); c.arc(px, py, R, a, a + 4.4); c.stroke(); }); }
    c.restore();
  }
  function room(c, v, wall, table, ty) { ty = ty || 400; c.fillStyle = wall; c.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0); c.fillStyle = 'rgba(255,255,255,.35)'; for (let x = Math.floor(v.x0 / 120) * 120; x < v.x1; x += 120) c.fillRect(x, v.y0, 50, v.y1 - v.y0); c.fillStyle = table; c.fillRect(v.x0, ty, v.x1 - v.x0, v.y1 - ty); c.fillStyle = 'rgba(90,50,20,.25)'; c.fillRect(v.x0, ty, v.x1 - v.x0, 12); }
  const num = (c, t, x, y, s) => { c.font = `${s}px Jua, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = s * 0.24; c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.strokeText(t, x, y); c.fillStyle = '#c8401e'; c.fillText(t, x, y); };

  // ── 얼마나 자랐나: 잎을 손으로 젖히고 들여다보며 센다 ──
  function peekStage(o) {
    return window.Care.stage(o, '토마토 들여다보기', '🔎', (S) => {
      const { pic, clamp } = kit(), it = pic(V('item_tomato_green')), pp = pic(o.pal);
      const L = [{ x: 420, y: 250, q: [[390, 262], [486, 232]], s: -1 }, { x: 760, y: 220, q: [[772, 232]], s: 1 }, { x: 440, y: 478, q: [[452, 482]], s: -1 }, { x: 790, y: 452, q: [[738, 470], [842, 442]], s: 1 }].map((l) => Object.assign(l, { dx: 0, dy: 0, open: 0 }));
      let cur = null, n = 0; const lab = [];
      function open(l) { l.open = 1; cur = null; S.sfx('good'); l.q.forEach((q, i) => S.later(260 + i * 420, () => { n++; lab.push([q[0], q[1], n]); S.say(nm[n]); S.sfx('pop'); S.twinkle(q[0], q[1], 40); if (n === NUM) S.later(900, () => { S.go('end'); S.sfx('fanfare'); pals(S, o, o.green ? 'green' : 'flower', () => S.finish()); }); })); }
      function leaf(c, l) {
        c.save(); c.translate(l.x + l.dx + l.s * l.open * 128, l.y + l.dy - l.open * 30); c.rotate(l.s * (l.open * 1.05 + Math.hypot(l.dx, l.dy) / 300) + Math.sin(S.t * 1.7 + l.x) * 0.03); c.scale(l.s * (1 - l.open * 0.3), 1 - l.open * 0.3);
        c.fillStyle = '#5fb13c'; c.strokeStyle = '#2f6a22'; c.lineWidth = 8; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-150, 30); c.bezierCurveTo(-130, -70, -70, -110, -30, -80); c.bezierCurveTo(0, -130, 70, -120, 84, -70); c.bezierCurveTo(130, -84, 168, -40, 172, 20); c.bezierCurveTo(140, 50, 110, 60, 84, 60); c.bezierCurveTo(70, 110, 0, 112, -24, 76); c.bezierCurveTo(-70, 104, -130, 90, -150, 30); c.fill(); c.stroke();
        c.strokeStyle = '#3f8a2c'; c.lineWidth = 6; c.beginPath(); c.moveTo(-140, 30); c.quadraticCurveTo(0, -20, 160, 18); c.moveTo(-40, 6); c.lineTo(-20, -60); c.moveTo(40, -4); c.lineTo(76, -54); c.moveTo(-20, 4); c.lineTo(-16, 62); c.moveTo(50, -2); c.lineTo(72, 44); c.stroke(); c.restore();
      }
      const shut = () => L.filter((l) => !l.open);
      return {
        bg: '#bfe8f8', start: () => S.go('look', SAY.look), dbg: () => ({ L, n }),
        down(q) { if (S.phase !== 'look') return; cur = shut().map((l) => [l, Math.hypot(l.x - q.x, l.y - q.y)]).sort((a, b) => a[1] - b[1]).filter((z) => z[1] < 190).map((z) => z[0])[0] || null; if (cur) S.sfx('tap'); },
        move(q, d, dx, dy) { if (!cur) return; cur.dx += dx; cur.dy += dy; S.tick('foot', 160); if (Math.hypot(cur.dx, cur.dy) > 110) open(cur); },
        up() { cur = null; }, hit() { const l = shut()[0]; if (l && S.phase === 'look') open(l); },
        update(dt) { L.forEach((l) => { if (l.open && l.open < 2) { const f = Math.min(1, dt * 7); l.dx -= l.dx * f; l.dy -= l.dy * f; } else if (l !== cur) { l.dx -= l.dx * Math.min(1, dt * 8); l.dy -= l.dy * Math.min(1, dt * 8); } }); },
        bar: () => n / NUM,
        draw(c) {
          const v = S.view, g = c.createLinearGradient(0, v.y0, 0, 560); g.addColorStop(0, '#9fdcf7'); g.addColorStop(1, '#e6f8ff'); c.fillStyle = g; c.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0); c.fillStyle = '#8fce63'; c.fillRect(v.x0, 560, v.x1 - v.x0, v.y1 - 560); c.fillStyle = '#7a4c29'; c.beginPath(); c.ellipse(620, 660, 430, 74, 0, 0, TAU); c.fill();
          c.lineCap = 'round'; [['#6b3f1c', 40], ['#b98145', 28]].forEach((s) => { c.strokeStyle = s[0]; c.lineWidth = s[1]; c.beginPath(); c.moveTo(620, 60); c.lineTo(620, 650); c.stroke(); });
          [['#2f6a22', 26], ['#6dbb45', 15]].forEach((s) => { c.strokeStyle = s[0]; c.lineWidth = s[1]; c.beginPath(); c.moveTo(600, 650); c.bezierCurveTo(660, 500, 570, 360, 634, 90); c.moveTo(620, 200); c.quadraticCurveTo(540, 150, 430, 200); c.moveTo(620, 190); c.quadraticCurveTo(700, 140, 770, 180); c.moveTo(618, 430); c.quadraticCurveTo(540, 390, 450, 430); c.moveTo(628, 420); c.quadraticCurveTo(720, 380, 800, 396); c.stroke(); });
          L.forEach((l) => l.q.forEach((q) => { if (o.green) put(c, it, q[0], q[1], 104, Math.sin(S.t * 2 + q[0]) * 0.04); else { c.save(); c.translate(q[0], q[1]); c.rotate(Math.sin(S.t * 2 + q[0]) * 0.08); c.fillStyle = '#ffd93b'; c.strokeStyle = '#b98308'; c.lineWidth = 4; for (let i = 0; i < 5; i++) { c.save(); c.rotate(i * TAU / 5); c.beginPath(); c.ellipse(0, -27, 15, 25, 0, 0, TAU); c.fill(); c.stroke(); c.restore(); } c.fillStyle = '#f39a1e'; c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.fill(); c.stroke(); c.restore(); } }));
          L.slice().sort((a, b) => b.open - a.open).forEach((l) => leaf(c, l)); lab.forEach((q) => num(c, q[2], q[0] + 44, q[1] - 44, 50));
          put(c, pp, 1120, 700 - bob(S), o.baby ? 270 : 330, 0, 0.5, 1);
        },
        over() { const a = S.hint, l = shut()[0]; if (a && l && S.phase === 'look' && !cur) { const u = (Math.sin(S.t * 2.6) + 1) / 2; S.finger(l.x + l.s * u * 120, l.y - 10, clamp(a, 0, 1)); } },
      };
    });
  }

  // ── 스파게티 만들기: 씻기 → (할머니가 불을 켠다) → 냄비에 퐁당 → 젓기 → (할머니가 불을 끈다) ──
  function cookStage(o) {
    return window.Care.stage(o, '토마토 스파게티 만들기', '🍝', (S) => {
      const { pic, rub, done01, most, rnd, clamp } = kit(), im = pic(V('item_tomato')), gp = pic(o.gran), pp = pic(o.pal), P = { x: 640, y: 420, r: 200 };
      const T = Array.from({ length: NUM }, (_, i) => ({ x: 460 + (i % 3) * 180, y: 440 + Math.floor(i / 3) * 130, r: 56, dirt: 1, st: 0, a: i * 1.05, seed: i })); let cur = null, mix = 0, rot = 0, half = 0, lit = 0, steam = 0;
      const IN = () => T.filter((t) => t.st === 2).length, panPos = (t) => ({ x: P.x + Math.cos(t.a + rot) * 118, y: P.y - 8 + Math.sin(t.a + rot) * 54 });
      const wash = (q, d) => { if (rub(T, 'dirt', q, d, 110, 30, (t) => { S.sfx('letter'); S.twinkle(t.x, t.y, 44); })) { S.tick('foot', 140); if (Math.random() < 0.4) S.drop(q.x, q.y, 'rgba(140,210,248,.95)', rnd(-160, 160), rnd(-320, -120), rnd(5, 11)); } if (done01(T, 'dirt') >= 1 && S.phase === 'wash') { S.go('wait'); S.sfx('good'); S.later(700, fire); } };
      function fire() { T.forEach((t, i) => { t.x = 120 + (i % 2) * 110; t.y = 360 + Math.floor(i / 2) * 92; }); S.go('fire'); tip(S, '할머니', SAY.fire); S.later(900, () => { lit = 1; S.sfx('whoosh'); }); S.later(4200, () => S.go('pan', SAY.pan)); }
      function into(t) { t.st = 2; cur = null; const n = IN(); S.sfx('pop'); S.say(nm[n]); const q = panPos(t); for (let i = 0; i < 8; i++) S.drop(q.x, q.y, '#f4674a', rnd(-160, 160), rnd(-340, -140), rnd(4, 9)); if (n === NUM) { S.go('wait'); S.later(1100, () => S.go('stir', SAY.stir)); } }
      function stir(d) { mix = Math.min(1, mix + d / 3000); rot += d / 420; S.tick('foot', 220); if (!half && mix > 0.5) { half = 1; S.tip(SAY.stirHalf); } if (mix >= 1 && S.phase === 'stir') { S.go('end'); lit = 0; S.sfx('fanfare'); tip(S, '할머니', SAY.off); for (let i = 0; i < 7; i++) S.twinkle(P.x + rnd(-170, 170), P.y + rnd(-70, 60), rnd(28, 50), i * 0.1); S.later(3600, () => S.finish()); } }
      return {
        bg: '#fff0d6', start: () => S.go('wash', SAY.wash), dbg: () => ({ T, mix, P }),
        down(q) { if (S.phase !== 'pan') return; cur = T.filter((t) => !t.st).map((t) => [t, Math.hypot(t.x - q.x, t.y - q.y)]).sort((a, b) => a[1] - b[1]).filter((z) => z[1] < 110).map((z) => z[0])[0] || null; if (cur) { cur.ox = cur.x; cur.oy = cur.y; S.sfx('tap'); } },
        move(q, d) { if (S.phase === 'wash') wash(q, d); else if (S.phase === 'stir') { if (Math.hypot(q.x - P.x, (q.y - P.y) * 1.6) < 270) stir(d); } else if (cur) { cur.x = q.x; cur.y = q.y; if (Math.hypot(q.x - P.x, (q.y - P.y) * 1.5) < 160) into(cur); } },
        up() { if (cur) { const t = cur; cur = null; if (Math.hypot(t.x - P.x, (t.y - P.y) * 1.3) < 260) into(t); else { t.x = t.ox; t.y = t.oy; } } },
        hit() { if (S.phase === 'wash') { const t = most(T, 'dirt'); for (let i = 0; t && i < 6 && t.dirt; i++) wash(t, 30); } else if (S.phase === 'pan') { const t = T.find((z) => !z.st); if (t) into(t); } else if (S.phase === 'stir') stir(500); },
        update(dt) { steam += dt; if (lit && S.phase !== 'fire') rot += dt * 0.05; },
        bar: () => done01(T, 'dirt') * 0.3 + IN() / NUM * 0.3 + mix * 0.4,
        draw(c) {
          const v = S.view, ph = S.phase, sink = ph === 'wash' || (ph === 'wait' && !IN()); room(c, v, '#ffe9c9', '#e3b77c', sink ? 400 : 330);
          if (sink) {
            put(c, pp, 130, 690 - bob(S), o.baby ? 260 : 320, 0, 0.5, 1); c.fillStyle = '#cfd8e0'; c.strokeStyle = '#8b98a5'; c.lineWidth = 8; kit().rr(c, 290, 330, 700, 350, 70); c.fill(); c.stroke(); c.fillStyle = '#8fd3f5'; kit().rr(c, 322, 362, 636, 286, 54); c.fill(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 6; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { const x = 380 + i * 100, y = 395 + ((i * 97) % 220) + Math.sin(S.t * 2 + i) * 6; c.beginPath(); c.arc(x, y, 24, 0.3, 2.4); c.stroke(); }
            c.fillStyle = '#b6c2cc'; c.strokeStyle = '#8b98a5'; c.lineWidth = 7; kit().rr(c, 612, 210, 56, 130, 20); c.fill(); c.stroke(); c.fillStyle = 'rgba(160,220,250,.9)'; c.fillRect(624, 338, 32, 60);
            T.forEach((t) => { put(c, im, t.x, t.y + Math.sin(S.t * 2 + t.seed) * 5, 118); if (t.dirt) { c.globalAlpha = Math.min(1, t.dirt * 1.3); c.fillStyle = '#855a30'; [[-20, 6, 17, 11], [18, -4, 13, 10], [6, 26, 15, 9]].forEach((e) => { c.beginPath(); c.ellipse(t.x + e[0], t.y + e[1] + Math.sin(S.t * 2 + t.seed) * 5, e[2], e[3], t.seed, 0, TAU); c.fill(); }); c.globalAlpha = 1; } });
            return;
          }
          put(c, gp, 1120, 690 - (ph === 'fire' || ph === 'end' ? bob(S) : 0), 500, 0, 0.5, 1);
          c.fillStyle = '#5d6670'; c.strokeStyle = '#3b424a'; c.lineWidth = 8; kit().rr(c, 370, 470, 540, 150, 26); c.fill(); c.stroke(); c.fillStyle = lit ? '#ff7a2e' : '#8b98a5'; c.beginPath(); c.arc(870, 592, 14, 0, TAU); c.fill();
          if (lit) for (let i = 0; i < 9; i++) { const x = 500 + i * 35, h = 34 + Math.sin(S.t * 11 + i * 2) * 9; c.fillStyle = i % 2 ? '#ffb02e' : '#4aa8ff'; c.beginPath(); c.moveTo(x - 14, 604); c.quadraticCurveTo(x, 604 - h * 2.4, x + 14, 604); c.fill(); }
          c.fillStyle = '#3f474f'; c.strokeStyle = '#2a3036'; kit().rr(c, 838, 406, 150, 34, 16); c.fill(); c.stroke(); c.beginPath(); c.ellipse(P.x, P.y + 18, P.r + 20, 112, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#59636d'; c.beginPath(); c.ellipse(P.x, P.y, P.r, 94, 0, 0, TAU); c.fill();
          if (ph === 'stir' || ph === 'end') noodles(c, P.x, P.y, 176, mix, rot); else if (IN()) { c.fillStyle = 'rgba(232,80,44,.55)'; c.beginPath(); c.ellipse(P.x, P.y + 6, 60 + IN() * 18, 26 + IN() * 9, 0, 0, TAU); c.fill(); }
          T.forEach((t) => { if (t.st === 2) { const q = panPos(t); put(c, im, q.x, q.y, 84 - mix * 8, rot + t.seed); } else if (t !== cur) put(c, im, t.x, t.y, 104); });
          if (lit || ph === 'end') for (let i = 0; i < 5; i++) { const u = (steam * 0.5 + i / 5) % 1; c.fillStyle = `rgba(255,255,255,${0.55 * (1 - u)})`; c.beginPath(); c.arc(P.x - 130 + i * 65 + Math.sin(steam * 2 + i) * 14, P.y - 70 - u * 190, 16 + u * 26, 0, TAU); c.fill(); }
          if (cur) put(c, im, cur.x, cur.y, 124);
          if (ph !== 'end' && ph !== 'stir') return; put(c, pp, 180, 700 - bob(S), o.baby ? 230 : 290, 0, 0.5, 1);
        },
        over(c) {
          const a = S.hint, ph = S.phase, u = S.t * 3;
          if (ph === 'stir') { const on = S.hold && !a, x = on ? S.p.x : P.x + Math.cos(u) * (a ? 100 : 60), y = on ? S.p.y : P.y + Math.sin(u) * (a ? 44 : 20); c.save(); c.translate(clamp(x, 420, 860), clamp(y, 320, 500)); c.rotate(0.5); c.lineCap = 'round'; c.strokeStyle = '#7a4a20'; c.lineWidth = 32; c.beginPath(); c.moveTo(0, -20); c.lineTo(0, -250); c.stroke(); c.strokeStyle = '#c98a4a'; c.lineWidth = 22; c.stroke(); c.fillStyle = '#c98a4a'; c.strokeStyle = '#7a4a20'; c.lineWidth = 6; c.beginPath(); c.ellipse(0, 0, 36, 48, 0, 0, TAU); c.fill(); c.stroke(); c.restore(); if (a) S.finger(x + 90, y - 120, a); }
          else if (a && ph === 'wash') { const t = most(T, 'dirt'); if (t) S.finger(t.x + Math.sin(S.t * 7) * 40, t.y, a); }
          else if (a && ph === 'pan' && !cur) { const t = T.find((z) => !z.st), w = (Math.sin(S.t * 2.4) + 1) / 2; if (t) S.finger(t.x + (P.x - t.x) * w, t.y + (P.y - t.y) * w, a); }
        },
      };
    });
  }

  // ── 똑같이 나눠 먹기 ──
  function shareStage(o) {
    return window.Care.stage(o, '똑같이 나눠 먹기', '🍽️', (S) => {
      const { pic, rnd } = kit(), im = pic(V('item_tomato')), me = pic(o.src), pp = pic(o.pal), PL = [{ x: 300, y: 530 }, { x: 980, y: 530 }], BW = { x: 640, y: 450 };
      const T = Array.from({ length: NUM }, (_, i) => ({ on: -1, x: 0, y: 0, i, gone: 0 })); let cur = null, opts = null, eatT = 0, got = 0, glow = -1, missed = 0, off = null; const left = [1, 1];
      const of = (k) => T.filter((t) => t.on === k && !t.gone), HH = [380, o.baby ? 270 : 330], FY = [460, 450],
        mouth = [[o.src, me], [o.pal, pp]].map((z, i) => { const m = window.Care.MOUTH[(/([a-z0-9_]+)\.[a-z]+(\?|$)/i.exec(String(z[0]).split('/').pop() || '') || [])[1]] || [0.5, 0.44]; return { get x() { const r = z[1].naturalHeight ? z[1].naturalWidth / z[1].naturalHeight : 0.6; return PL[i].x + (m[0] - 0.5) * HH[i] * r; }, y: FY[i] - HH[i] * (1 - m[1]) }; }); // 얼굴 그림마다 입이 있는 자리
      const home = (t) => { const l = of(t.on), i = l.indexOf(t); if (t.on < 0) return { x: BW.x - 74 + (t.i % 3) * 74, y: BW.y - 24 + Math.floor(t.i / 3) * 52 }; return { x: PL[t.on].x - 74 + (i % 3) * 74, y: PL[t.on].y - 30 - Math.floor(i / 3) * 60 }; };
      T.forEach((t) => Object.assign(t, home(t)));
      const choose = (list, ans, fn) => { opts = { list: list.map((n, i) => ({ n, x: 626 + (i - 1) * 146, y: 180 })), ans, fn }; };
      const miss = () => { if (!missed) { missed = 1; if (o.onMiss) o.onMiss(); } };
      function begin() { S.go('ask'); pals(S, o, 'ask', () => { if (o.tier >= 1) choose([2, 3, 4], 3, (ok) => { if (!ok) miss(); S.go('give', ok ? SAY.give : SAY.giveTry); }); else S.go('give', SAY.give); }); }
      function placed(t, k) {
        t.on = k; cur = null; S.sfx('pop'); S.say(nm[of(k).length]);
        if (of(-1).length) return; const a = of(0).length, b = of(1).length;
        if (a === b) { S.go('wait'); S.sfx('good'); PL.forEach((p, i) => S.twinkle(p.x, p.y - 40, 60, i * 0.15)); S.later(700, () => pals(S, o, 'even', minus)); }
        else S.later(600, () => { if (S.phase === 'give' && !of(-1).length && of(0).length !== of(1).length) { const k2 = of(0).length > of(1).length ? 'moreMe' : 'morePal'; tip(S, o.pn, SAY[k2][o.baby ? 1 : 0], o.baby ? () => { if (S.phase === 'give') tip(S, '', SAY.moreB); } : null); } });
      }
      function minus() {
        S.go('eatP'); const t = of(1)[2]; t.fly = { x: t.x, y: t.y, u: 0 }; S.sfx('pop');
        S.later(900, () => { pals(S, o, 'minus', () => choose([1, 2, 3], 2, (ok) => { if (ok) return two(); miss(); S.go('count', SAY.count); [0, 1].forEach((i) => S.later(900 + i * 800, () => { glow = i; S.sfx('pop'); })); S.later(2900, two); })); });
      }
      function two() { glow = 2; S.go('wait', SAY.two); S.sfx('good'); of(1).forEach((t) => S.twinkle(t.x, t.y, 46)); S.later(1900, () => { glow = -1; S.go('mine', SAY.mine); }); }
      function bite(t) { t.gone = 1; cur = null; got++; eatT = 1; S.sfx('blip'); S.twinkle(mouth[0].x, mouth[0].y, 40); for (let i = 0; i < 6; i++) S.drop(mouth[0].x, mouth[0].y, '#f4674a', rnd(-160, 160), rnd(-240, -60), rnd(4, 9)); const q = of(1)[0]; if (q) S.later(500, () => { q.fly = { x: q.x, y: q.y, u: 0 }; }); if (!of(0).length) { S.go('wait'); S.later(1300, () => { S.go('end'); S.sfx('fanfare'); pals(S, o, 'end', () => S.finish()); }); } }
      const near = (q, r) => T.filter((t) => !t.gone && !t.fly && (S.phase === 'give' || t.on === 0)).map((t) => [t, Math.hypot(t.x - q.x, t.y - q.y)]).sort((a, b) => a[1] - b[1]).filter((z) => z[1] < r).map((z) => z[0])[0] || null;
      function answer(n) { const p = opts; opts = null; S.sfx(n === p.ans ? 'good' : 'tap'); p.fn(n === p.ans); }
      return {
        bg: '#ffeccf', start: begin, dbg: () => ({ T, opts, PL, mouth, BW }),
        down(q) { S.p = q; if (opts) { const b = opts.list.find((z) => Math.hypot(z.x - q.x, z.y - q.y) < 74); if (b) answer(b.n); return; } if (S.phase !== 'give' && S.phase !== 'mine') return; cur = near(q, 86); if (cur) { off = { x: cur.x - q.x, y: cur.y - q.y }; S.sfx('tap'); } },
        move(q) { if (!cur) return; cur.x = q.x + off.x; cur.y = q.y + off.y; if (S.phase === 'mine' && Math.hypot(q.x - mouth[0].x, q.y - mouth[0].y) < 96) bite(cur); },
        up() { if (!cur) return; const t = cur; cur = null; if (S.phase !== 'give') return; const k = PL.findIndex((p) => Math.hypot(p.x - t.x, (p.y - t.y) * 0.8) < 230); if (k >= 0 && k !== t.on) placed(t, k); },
        hit() { if (opts) return answer(opts.ans); if (S.phase === 'give') { const t = of(-1)[0]; if (t) placed(t, of(0).length > of(1).length ? 1 : 0); else { const big = of(0).length > of(1).length ? 0 : 1; placed(of(big)[0], 1 - big); } } else if (S.phase === 'mine' && of(0)[0]) bite(of(0)[0]); },
        update(dt) {
          eatT = Math.max(0, eatT - dt); T.forEach((t) => { if (t.gone || t === cur) return; if (t.fly) { t.fly.u += dt / 0.6; const u = Math.min(1, t.fly.u), m = mouth[1]; t.x = t.fly.x + (m.x - t.fly.x) * u; t.y = t.fly.y + (m.y - t.fly.y) * u - Math.sin(u * Math.PI) * 60; if (u >= 1) { t.gone = 1; S.sfx('blip'); S.twinkle(m.x, m.y, 44); S.talkT = S.t; } return; } const h = home(t), f = Math.min(1, dt * 11); t.x += (h.x - t.x) * f; t.y += (h.y - t.y) * f; });
        },
        bar: () => (S.phase === 'end' ? 1 : (NUM - of(-1).length) / NUM * 0.5 + got / 3 * 0.5),
        draw(c) {
          const v = S.view; room(c, v, '#ffeccf', '#d9a468');
          put(c, me, 300, FY[0] - (eatT ? Math.abs(Math.sin(S.t * 14)) * 8 : 0), HH[0], 0, 0.5, 1); put(c, pp, 980, FY[1] - bob(S), HH[1], 0, 0.5, 1); c.fillStyle = '#d9a468'; c.fillRect(v.x0, 440, v.x1 - v.x0, v.y1 - 440); c.fillStyle = 'rgba(90,50,20,.22)'; c.fillRect(v.x0, 440, v.x1 - v.x0, 10);
          PL.forEach((p, k) => { plate(c, p.x, p.y, 190); const ate = S.phase === 'end' ? 1 : T.filter((t) => t.gone && t.on === k).length / 3; left[k] += (1 - ate * (S.phase === 'end' ? 1 : 0.6) - left[k]) * 0.08; if (left[k] > 0.08) noodles(c, p.x, p.y - 8, 138 * left[k], 1, p.x); });
          if (of(-1).length || S.phase === 'give') { plate(c, BW.x, BW.y + 10, 140); }
          T.forEach((t) => { if (!t.gone && t !== cur) put(c, im, t.x, t.y, 84); }); if (S.phase === 'give' || S.phase === 'wait') PL.forEach((p, k) => { const n = of(k).length; if (n) num(c, n, p.x + (k ? 222 : -222), p.y - 6, 64); });
          if (glow >= 0) of(1).slice(0, glow + 1).forEach((t, i) => num(c, i + 1, t.x, t.y - 62, 54));
          if (cur) put(c, im, cur.x, cur.y, 104);
          if (opts) opts.list.forEach((b) => { c.fillStyle = 'rgba(60,30,10,.25)'; c.beginPath(); c.arc(b.x, b.y + 8, 68, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.strokeStyle = '#f0a33c'; c.lineWidth = 8; c.beginPath(); c.arc(b.x, b.y + Math.sin(S.t * 3 + b.x) * 3, 66, 0, TAU); c.fill(); c.stroke(); num(c, b.n, b.x, b.y + 4, 78); });
        },
        over() { const a = S.hint, u = (Math.sin(S.t * 2.4) + 1) / 2; if (!a || cur || opts) return; if (S.phase === 'give') { const t = of(-1)[0] || of(of(0).length > of(1).length ? 0 : 1)[0], k = of(0).length > of(1).length ? 1 : 0; if (t) S.finger(t.x + (PL[k].x - t.x) * u, t.y + (PL[k].y - 30 - t.y) * u, a); } else if (S.phase === 'mine' && of(0)[0]) { const t = of(0)[0]; S.finger(t.x + (mouth[0].x - t.x) * u, t.y + (mouth[0].y - t.y) * u, a); } },
      };
    });
  }

  // ── 땅 위 · 알림 ──
  function patchEnts(a, out) {
    if (a !== 'farm' || !pal()) return out;
    const s = stage(), sown = !['empty', 'picked'].includes(s), lab = { empty: '🌱 단짝이랑 토마토 심기', sprout: '🌱 새싹에 물 주기', flower: '🌼 꽃 들여다보기', green: '🔎 토마토 들여다보기', ripe: '🍅 단짝이랑 토마토 따기', picked: '🍝 집에 가서 스파게티 만들기' };
    const keep = out.filter((e) => e.id || Math.abs(e.x - BED.x) > 220 || e.y < BED.y - 200 || e.y > BED.y + 130); // 밭 자리에 있던 풀 · 꽃 장식은 치운다
    const data = sown ? { state: 'sown', wet: 1, ripe: s === 'ripe', stage: s === 'sprout' ? 1 : 2, src: V({ sprout: 'crop_sprout', flower: 'gd_flower', green: 'gd_green', ripe: 'crop_tomato' }[s]), h: { sprout: 62, flower: 96, green: 128, ripe: 128 }[s], n: 3, emoji: '🍅' } : { state: 'tilled', wet: 0 };
    keep.push({ id: 'gd_bed', kind: 'plot', flat: 1, x: BED.x, y: BED.y, w: BED.w, d: BED.d, h: BED.d, data, label: lab[s], badge: s === 'ripe' ? '🍅' : null, reach: 128, act: tap });
    keep.push(C.art('gd_sign', BED.x + BED.w / 2 + 40, BED.y - 6, 74, { id: 'gd_sign', emoji: '🪧', name: '단짝이랑 나의 토마토밭', nameSize: 17, label: lab[s], act: tap }));
    return keep;
  }
  function chips(a) {
    if (!pal() || stays()) return ''; const s = stage(), t = s === 'ripe' ? '🍅 토마토가 빨개졌어요' : s === 'picked' ? '🍝 스파게티 만들기' : a !== 'farm' ? '' : s === 'empty' ? '🌱 단짝이랑 토마토 심기' : '🍅 내일 익어요';
    return t ? `<button class="vw-chip" data-wc="xgd">${t}</button>` : '';
  }
  function chipTap(k) { if (k !== 'xgd') return false; tap(); return true; }
  const sig = () => '';
  const areaOf = (id) => (typeof id === 'string' && id.startsWith('gd_') ? 'farm' : null);
  function parentHtml() {
    if (!C) return ''; const n = B()._bd().n; if (!n.gd_plant) return '';
    return `<section><h3>단짝이랑 토마토밭 <em>(심은 다음 날 익고, 쉬어도 시들지 않습니다)</em></h3><dl class="vp-facts"><div><dt>같이 심기</dt><dd>${n.gd_plant || 0}번</dd></div><div><dt>들여다보며 세기</dt><dd>${n.gd_peek || 0}번</dd></div><div><dt>똑같이 나눠 먹기</dt><dd>${n.gd_eat || 0}번</dd></div></dl><p class="vp-note">토마토 여섯 개를 둘이 똑같이 나누고(나눗셈의 처음), 하나를 먹으면 몇 개가 남는지(뺄셈) 이야기 속에서 손으로 해 봅니다. 불은 할머니가 켜고 끕니다.</p></section>`;
  }
  const lines = () => Object.values(SAY).flat();
  function init(c) { C = c; }
  window.Garden = { stage, tap, offer, offerKind, start, _gd: gd, BED,
    /** 시험용: 하룻밤이 지난 것으로 친다 */
    _next() { const g = gd(); if (g.d) { const t = new Date(`${g.d}T12:00:00`); t.setDate(t.getDate() - 1); g.d = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; g.at -= 86400000; } g.last = ''; g.ask = {}; C.api.persist(); C.refresh(); tries = 0; enter(C.area()); },
    /** 시험용: 몇 분이 지난 것으로 친다 */
    _min(m) { const g = gd(); g.at -= m * MIN; g.ask = {}; C.api.persist(); C.refresh(); enter(C.area()); } };
  (window.VillageExt = window.VillageExt || []).push({ key: 'garden', init, patchEnts, enter, chips, chipTap, sig, areaOf, parentHtml, lines });
})();
