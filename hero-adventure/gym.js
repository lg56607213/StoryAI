/* 운동센터 — 마을 북쪽의 실내 체육관. 곰 코치님이 오늘의 운동을 내주고, 기록판에는 '어제의 나'의 기록이 붙는다.
   늦게 받는 파일(village.js extLoad). playkit.js 뒤에 받는다.
   · 볼링 · 탁구 · 승부차기(play.js 에 있던 놀이)는 운동센터 안의 자리에서 열리고, 끝나면 운동센터로 돌아온다
   · 농구 자유투 · 50m 달리기 · 줄다리기는 친구 다섯과 같이 하는 새 놀이(playkit.js 장면)
   · 토요일은 마을 운동회: 세 가지 놀이에서 내 기록을 넘으면 메달. 친구와 견주는 순위는 없다
   저장: save.town.gy = { days, d, n{놀이:횟수}, task{d, g, done}, medals, meet{wk, got[]} } */
(function () {
  'use strict';
  let C = null;
  const K = () => window.PlayKit;
  const { PI } = Math, TAU = PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const VW = 1280, VH = 720;
  const COACH = { name: '곰 코치님', art: 'npc_coach', emoji: '🐻' };
  const SAY = {
    hi: '운동센터에 왔어요! 곰 코치님께 가서 오늘의 운동을 들어요.', hiDone: '오늘의 운동을 다 했어요. 다른 운동도 자유롭게 해 봐요.',
    coachHi: '어서 와요! 몸을 쭉쭉 풀고 신나게 운동해 봐요.', coachTask: '오늘의 운동이에요. 다 하면 운동 메달을 줄게요!', coachDone: '오늘의 운동을 다 했네요! 운동 메달을 받아요. 내일도 또 해요!', coachMeet: '오늘은 마을 운동회 날이에요! 내 기록을 넘으면 메달이에요. 친구와 겨루는 게 아니라 어제의 나와 겨뤄요.',
    board: '기록판이에요. 친구와 순위를 매기지 않아요. 어제의 나보다 조금 더 잘하면 돼요!', noRec: '아직 기록이 없어요. 한 번 해 보면 여기 붙어요.',
    hoopTip: '화살표를 손가락으로 돌려서 겨눠요!', hoopHold: '던지기를 꾹 누르고 있다가, 힘이 알맞을 때 손을 떼요!', hoopIn: '골인! 멋져요!', hoopSome: '잘 겨눴어요! 한 번 더 하면 더 많이 넣을 거예요.', hoopMiss: '아쉽다! 조금 빗나갔어요.',
    hoopHigher: '화살표를 조금 더 위로 올려 봐요!', hoopLower: '화살표를 조금 아래로 내려 봐요!', hoopMore: '조금 모자랐어요. 힘을 더 채워 봐요!', hoopLess: '너무 셌어요. 힘을 조금 줄여 봐요!', hoopFriends: '이번엔 친구들 차례예요. 응원해 줘요!',
    runReady: '제자리에… 준비…', runGo: '땅!', runTip: '손가락으로 땅을 쓱쓱 문질러요. 빨리 문지를수록 빨라져요!', runStumble: '어이쿠, 발이 꼬였어요. 다시 박자를 맞춰요!', runGoal: '골인! 50m를 다 달렸어요!', runAll: '다 같이 골인! 모두 끝까지 달렸어요!',
    tugTip: '줄을 잡고 우리 쪽으로 영차 당겨요. 길게 당길수록 힘이 세져요!', tugWin: '영차! 줄을 우리 쪽으로 끌어왔어요!', tugLose: '저쪽이 끌어갔어요. 그래도 끝까지 힘을 모았어요!', tugDraw: '시간 끝! 비겼어요. 둘 다 힘이 세네요!', tugPull: '영차! 영차!',
    medal: '운동 메달을 받았어요!', newBest: '내 기록을 넘었어요!',
    // 로비 의식: 준비운동 · 운동복 · 물 마시기 · 땀 닦기(생활 습관 — 점수 보너스 없음, 기록만)
    warmAsk: '운동 전에 준비운동부터 해요! 코치님을 따라 몸을 풀어요.', warmTip: '코치님이 하는 동작과 같은 그림을 눌러요!', warmWrong: '그 동작이 아니에요. 코치님을 잘 봐요!',
    warmArms: '팔을 크게 돌려요! 하나, 둘, 셋!', warmLegs: '다리를 쭉 뻗어요! 하나, 둘, 셋!', warmJump: '콩콩 뛰어요! 하나, 둘, 셋!',
    warmDone: '몸이 가벼워졌어요! 이제 신나게 운동해요!', warmLight: '준비운동을 해서 몸이 가벼워요!',
    water: '물 마실 시간이에요! 운동을 하면 물을 마셔야 해요.', waterTap: '꿀꺽꿀꺽, 물을 마셔요.', waterDone: '시원하다! 물을 마시면 다시 힘이 나요.',
    locker: '사물함이에요. 운동복으로 갈아입으면 움직이기 편해요. 안 갈아입어도 괜찮아요.', lockerOn: '운동복으로 갈아입었어요! 움직이기 편해요.', lockerOff: '원래 옷으로 갈아입었어요.', lockerBuy: '운동복은 옷장에서 별로 살 수 있어요. 안 갈아입어도 괜찮아요.',
    sweat: '운동을 많이 했어요! 나가기 전에 땀을 닦고 옷을 갈아입어요.', sweatTap: '쓱쓱, 땀을 닦아요.', sweatDone: '깨끗하게 땀을 닦고 옷을 갈아입었어요. 내일 또 와요!',
  };
  const MOVES = [['arms', '팔 돌리기', '🙆', 'warmArms'], ['legs', '다리 뻗기', '🤸', 'warmLegs'], ['jump', '콩콩 뛰기', '🦘', 'warmJump']];
  const SUIT = 'sport'; // game.js SUITS 의 운동복
  const FSAY = { // 친구마다 하는 말(그 친구 목소리로 읽는다)
    hoopMine: { byeol: '내 차례! 반짝 슛!', buri: '내 차례… 공이 무거워. 그래도 던져 볼게!', kkamnyang: '내 차례! 무릎을 굽혔다가 쭉, 부엉!', pado: '내 차례! 첨벙 슛!', choco: '내 차례! 헤헤, 바나나 슛!' },
    runMine: { byeol: '같이 달리자! 반짝반짝!', buri: '나, 나도 달릴 수 있어!', kkamnyang: '출발 신호를 잘 듣고 달려, 부엉!', pado: '달리자, 달리자! 바람처럼!', choco: '헤헤, 원숭이는 빨라!' },
    runGoal: { byeol: '골인! 반짝!', buri: '해냈다… 끝까지 달렸어!', kkamnyang: '부엉! 끝까지 달렸다!', pado: '첨벙! 골인!', choco: '헤헤, 골인!' },
    tugMine: { byeol: '영차! 같이 당기자!', buri: '으으, 세다! 그래도 당겨!', kkamnyang: '박자를 맞춰서, 영차! 부엉!', pado: '영차! 영차! 힘내!', choco: '헤헤, 영차!' },
    tugOther: { byeol: '우리도 안 져!', buri: '으앗, 끌려간다!', kkamnyang: '부엉! 발에 힘을 줘!', pado: '첨벙! 우리가 더 세다!', choco: '헤헤, 우리 쪽이 이길걸!' },
  };
  const fs = (k, f) => FSAY[k][f] || Object.values(FSAY[k])[0];
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  const GAMES = { bowl: ['볼링', '🎳', '볼링 한 판 하기'], pong: ['탁구', '🏓', '탁구 랠리 하기'], kick: ['승부차기', '⚽', '승부차기 하기'], hoop: ['농구 자유투', '🏀', '농구 자유투 3골 넣기', 3], run: ['50m 달리기', '🏃‍♀️', '50m 달리기 끝까지 달리기'], tug: ['줄다리기', '🪢', '줄다리기 하기'] };
  const NEWG = ['hoop', 'run', 'tug'];

  // ── 기록 ──
  function gy() {
    const t = C.T(); if (!t.gy || typeof t.gy !== 'object') t.gy = {};
    const s = t.gy; if (!s.n || typeof s.n !== 'object') s.n = {}; if (!s.meet || typeof s.meet !== 'object') s.meet = { wk: '', got: [] };
    if (!s.task || s.task.d !== C.today()) { const keys = Object.keys(GAMES), g = keys[C.dayNo(C.today()) % keys.length]; s.task = { d: C.today(), g, done: 0 }; }
    return s;
  }
  const dow = () => new Date(`${C.today()}T12:00:00`).getDay();
  const meetDay = () => dow() === 6;
  const best = () => (window.Places ? window.Places.D().best : {});
  const fmt = (g, v) => (v == null ? null : g === 'run' ? `${v}초` : g === 'hoop' ? `${v}골` : g === 'tug' ? `${v}번 딱 맞춤` : g === 'swing2' ? `${v}단계` : g === 'longjump' ? `${v}m` : `${v}`);
  function taskDone(g) {
    const s = gy(); s.n[g] = (s.n[g] || 0) + 1;
    if (s.task.g === g && !s.task.done) { s.task.done = 1; s.medals = (s.medals || 0) + 1; C.later(300, () => { C.sfx('win'); C.say(SAY.medal); }); }
    if (!s.d || s.d !== C.today()) { s.d = C.today(); s.days = (s.days || 0) + 1; }
    // 운동 두 가지마다 물 마실 차례(정수기에 💧 배지, 코치님이 한 번 말해 준다)
    s.tn = (s.td === C.today() ? s.tn || 0 : 0) + 1; s.td = C.today();
    if (s.tn % 2 === 0) { s.thirst = 1; s.thirstTold = 0; C.later(4500, () => { if (gy().thirst && C.area() === 'gym') C.tell(SAY.water, COACH.name); }); }
    C.api.persist();
  }
  // ── 로비 의식 ──
  const warmed = () => gy().warm === C.today();
  const sv = () => C.api.save();
  const ownsSuit = () => (sv().suits || []).includes(SUIT);
  /** 준비운동: 코치님 동작 세 개를 따라 같은 그림을 누른다(하루 첫 번, 습관 기록만) */
  function warmup() {
    const S = K().scene({ id: 'warm', name: '준비운동', icon: '🤸', bg: '#dff1fb', friends: K().order() });
    const st = { i: 0, cnt: 0, phase: 'show', t: 0, pick: [] }; S.dbg = st;
    const COUNT = ['하나', '둘', '셋'];
    function show() {
      const m = MOVES[st.i]; st.phase = 'show'; st.cnt = 0; st.t = 0;
      st.pick = MOVES.slice(); for (let i = st.pick.length - 1; i > 0; i--) { const j = (C.hash(`${C.today()}|warm|${st.i}|${i}`)) % (i + 1); [st.pick[i], st.pick[j]] = [st.pick[j], st.pick[i]]; }
      S.tip(SAY[m[3]]);
      S.bar(st.pick.map((p) => `<button class="pk-btn gy-move" data-pk="${p[0]}">${p[2]} ${p[1]}</button>`).join(''), (k) => {
        if (st.phase !== 'show') return;
        if (k !== m[0]) { C.sfx('nope'); K().flash(S, '다시 봐요!', '#9b876f'); C.say(SAY.warmWrong); return; }
        C.sfx('good'); st.phase = 'do'; st.t = 0; S.bar('');
      });
    }
    function next() {
      st.i++;
      if (st.i < MOVES.length) return show();
      const s = gy(); s.warm = C.today(); s.wn = (s.wn || 0) + 1; C.api.persist();
      st.phase = 'end'; C.sfx('win'); K().burst(S, 640, 300, 16); S.tip(SAY.warmDone); C.refresh(); C.hud();
      S.later(2600, () => { S.close(); C.tell(SAY.warmLight, COACH.name); });
    }
    S.turns(['me'].concat(S.friends.slice(0, 2)), 'me'); S.tip(SAY.warmTip);
    S.later(2200, show);
    S.stage({
      update(dt) {
        if (st.phase !== 'do') return;
        st.t += dt;
        const n = Math.floor(st.t / 0.7);
        if (n > st.cnt && n <= 3) { st.cnt = n; C.sfx('pop'); K().flash(S, COUNT[n - 1], '#ff8a3d'); }
        if (st.t > 2.6) next();
      },
      draw(ctx) {
        ctx.fillStyle = '#dff1fb'; ctx.fillRect(0, 0, VW, 400); ctx.fillStyle = '#e9d9a8'; ctx.fillRect(0, 400, VW, VH - 400); ctx.fillStyle = 'rgba(160,120,60,.12)'; for (let x = 0; x < VW; x += 80) ctx.fillRect(x, 400, 2, VH - 400);
        const m = MOVES[st.i] || MOVES[2], k = st.phase === 'show' || st.phase === 'do' ? S.t : 0, w = Math.sin(k * 6);
        const mv = (who) => (m[0] === 'arms' ? { rot: w * 0.12, dy: 0 } : m[0] === 'legs' ? { rot: 0, dy: Math.abs(w) * 10, sx: 1 } : { rot: 0, dy: Math.abs(w) * 40 * (who === 'me' && st.phase !== 'do' ? 0 : 1) });
        const cm = mv('coach'), hm = st.phase === 'do' ? mv('me') : { rot: 0, dy: 0 };
        K().shadow(ctx, 420, 600, 50); const cim = K().artImg('npc_coach'); if (cim) K().draw(ctx, cim, 420, 600 - cm.dy, 280, { rot: cm.rot }); else K().draw(ctx, null, 420, 600 - cm.dy, 240, { emoji: '🐻' });
        K().text(ctx, m[2], 420, 230, 110, '#4a3826');
        K().shadow(ctx, 860, 600, 44); K().draw(ctx, K().heroImg(), 860, 600 - hm.dy, 220, { emoji: '🧒', rot: hm.rot });
        S.friends.slice(0, 2).forEach((f, i) => K().draw(ctx, K().palImg(f), 1080 + i * 90, 640 - (st.phase === 'do' ? Math.abs(Math.sin(S.t * 6 + i)) * 12 : 0), 110, { emoji: '🐥' }));
        if (st.phase === 'do') K().text(ctx, `${m[1]} ${st.cnt}/3`, 640, 80, 30, '#4a3826', 'center', 'rgba(255,255,255,.9)');
        K().drawFlash(ctx, S); K().drawParts(ctx, S, 1 / 60);
      },
    });
  }
  const face = () => `<img class="gy-me" src="${C.api.heroSrc()}" alt="" draggable="false">`;
  /** 작은 창(.gy-cup)에서 내 캐릭터에게 손으로 세 번 해 준다(물 마시기 · 땀 닦기) */
  function handOn(g, tip, step, done) {
    const H = window.Hands, box = document.querySelector('#town .gy-cup'), img = box.querySelector('.gy-me'), it = box.querySelector('i');
    const me = (fy, fr) => () => H.zone(img, 0.5, fy, fr), cup = () => H.zone(it, 0.5, 0.5, 0.6);
    const G = H.kit({ item: (p) => ({ html: H.emo(p), size: 74, show: (on) => { it.style.opacity = on ? 1 : 0; } }), spot: (q) => q });
    H.start({ host: box, bar: 1, n: 3, tip, g: g(G, box, me, cup), sfx: (k) => C.sfx(k), step, done: () => C.later(500, done) });
  }
  /** 정수기: 컵을 입으로 가져가 세 번 꿀꺽 */
  function waterSheet() {
    C.overlay(`<h2>💧 물 마시기</h2><p>${SAY.water}</p><div class="gy-cup">${face()}<i id="gyCup">🥤</i></div>`);
    handOn((G, box, me, cup) => G.drag('🥤', me(0.4, 0.2), { from: cup, dwell: 550 }), '🥤 컵을 입으로 가져가서 꿀꺽!', (i) => { C.sfx('pop'); if (!i) C.say(SAY.waterTap); },
      () => { const s = gy(); s.water = (s.water || 0) + 1; s.thirst = 0; C.api.persist(); C.closeOverlay(); C.sfx('good'); C.tell(SAY.waterDone, COACH.name); C.refresh(); });
    C.say(SAY.water);
  }
  /** 사물함: 운동복 입기 · 벗기(안 가졌으면 옷장으로) */
  function lockerSheet() {
    const own = ownsSuit(), on = sv().suit === SUIT, art = (sv().art || {})[`hero_suit_${SUIT}`];
    const src = own ? (art && art.src) || `assets/ep1/hero_suit_${SUIT}.webp` : `assets/ep1/suit_show_${SUIT}.webp`;
    C.overlay(`<h2>🎽 사물함</h2><div class="gy-lock"><img src="${src}" alt="운동복"><div><b>운동복</b><em>${own ? (on ? '입고 있어요' : '갖고 있어요') : '옷장에서 별로 살 수 있어요'}</em><p>${SAY.locker}</p></div></div>
      <div class="pk-inv-btns">${own ? `<button class="big-btn go" data-gl="${on ? 'off' : 'on'}">${on ? '👕 원래 옷으로' : '🎽 운동복 입기'}</button>` : '<button class="big-btn go" data-gl="shop">👒 옷장에서 보기</button>'}<button class="big-btn ghost" data-x>그냥 둘게요</button></div>`, (e) => {
      const b = e.target.closest('[data-gl]'); if (!b) return;
      const k = b.dataset.gl, s = gy(), v = sv(); C.closeOverlay();
      if (k === 'shop') { C.say(SAY.lockerBuy); C.later(1200, () => C.api.wardrobe()); return; }
      if (k === 'on') { s.wasSuit = v.suit || 'hero'; v.suit = SUIT; } else { v.suit = s.wasSuit && s.wasSuit !== SUIT ? s.wasSuit : 'hero'; s.wasSuit = null; }
      s.wear = (s.wear || 0) + (k === 'on' ? 1 : 0); C.api.persist(); C.sfx('buy'); C.refresh(); C.hud(); C.tell(k === 'on' ? SAY.lockerOn : SAY.lockerOff, COACH.name);
    });
    C.say(SAY.locker);
  }
  /** 나가는 문: 운동복을 입고 있으면 땀 닦고 갈아입는 사건 */
  function leave() {
    const s = gy(), v = sv();
    if (v.suit !== SUIT || s.wasSuit == null || !(s.n && Object.keys(s.n).length)) return C.travel('village', [2600, 560]);
    C.overlay(`<h2>🧻 땀 닦고 옷 갈아입기</h2><p>${SAY.sweat}</p><div class="gy-cup">${face()}<i>🧻</i></div>`);
    handOn((G, box, me, cup) => G.rub(me(0.32, 0.26), '🧻', { at: cup, bits: ['💧'] }), '🧻 이마와 얼굴을 쓱쓱 닦아요', (i) => { C.sfx('tap'); if (!i) C.say(SAY.sweatTap); },
      () => { v.suit = s.wasSuit !== SUIT ? s.wasSuit : 'hero'; s.wasSuit = null; s.sweat = (s.sweat || 0) + 1; C.api.persist(); C.closeOverlay(); C.sfx('good'); C.hud(); C.say(SAY.sweatDone); C.later(600, () => C.travel('village', [2600, 560])); });
    C.say(SAY.sweat);
  }
  /** 운동회(토요일): 내 기록을 넘기면 메달 */
  function meetCheck(g, rec) {
    if (!meetDay() || !rec || !rec.best || rec.old == null) return;
    const s = gy(), wk = C.weekKey(); if (s.meet.wk !== wk) s.meet = { wk, got: [] };
    if (!s.meet.got.includes(g)) { s.meet.got.push(g); s.medals = (s.medals || 0) + 1; C.api.persist(); }
  }

  // ── 코치님 · 기록판 ──
  function coachSheet() {
    const s = gy(), t = s.task, g = GAMES[t.g], meet = meetDay(), b = best();
    const played = (k) => (NEWG.includes(k) ? (s.n[k] || 0) : 0) || (window.Play && window.Play.prized && window.Play.prized(k) ? 1 : 0);
    if (!t.done && !NEWG.includes(t.g) && window.Play && window.Play.prized && window.Play.prized(t.g)) { t.done = 1; s.medals = (s.medals || 0) + 1; C.api.persist(); }
    C.overlay(`<h2>🐻 ${meet ? '마을 운동회' : '오늘의 운동'}</h2><div class="wk-card"><span class="vl-npc small">${C.pic(COACH.art, COACH.emoji)}</span><div><b>${meet ? '🏅 토요일은 마을 운동회!' : `${g[1]} ${g[2]}`}</b><em>${meet ? '농구 · 달리기 · 줄다리기에서 내 기록을 넘으면 메달' : t.done ? '✅ 다 했어요! 운동 메달을 받았어요' : '다 하면 🏅 운동 메달'}</em></div></div>
      <div class="gy-list">${warmed() ? '' : '<button class="gy-row hot" data-gy="warm"><i>🤸</i><b>준비운동</b><em>운동 전에 먼저 몸을 풀어요</em></button>'}${Object.keys(GAMES).map((k) => `<button class="gy-row${t.g === k && !meet ? ' hot' : ''}${meet && NEWG.includes(k) ? ' hot' : ''}" data-gy="${k}"><i>${GAMES[k][1]}</i><b>${GAMES[k][0]}</b><em>${b[k] != null ? `내 기록 ${fmt(k, b[k])}` : played(k) ? '오늘 했어요' : '아직'}${meet && s.meet.wk === C.weekKey() && s.meet.got.includes(k) ? ' · 🏅' : ''}</em></button>`).join('')}</div>
      <p class="vl-sub">운동 메달 ${s.medals || 0}개 · 친구와 순위를 매기지 않아요. 어제의 나와 겨뤄요.${warmed() ? ' · 🤸 몸이 가벼워요' : ''}</p>`, (e) => {
      const r = e.target.closest('[data-gy]'); if (!r) return;
      C.sfx('good'); C.closeOverlay(); start(r.dataset.gy);
    });
    C.later(300, () => C.say(!warmed() ? SAY.warmAsk : meet ? SAY.coachMeet : t.done ? SAY.coachDone : `${SAY.coachTask} ${g[2]}.`));
  }
  function boardSheet() {
    const b = best(), rows = ['hoop', 'run', 'tug', 'swing2', 'longjump', 'bowl', 'pong', 'kick'].map((k) => [k, (GAMES[k] || { hoop: 0 }[k]) ? GAMES[k] : k === 'swing2' ? ['그네 높이', '🪢'] : ['멀리뛰기', '🦘'], b[k]]).filter((r) => r[2] != null);
    C.overlay(`<h2>📋 내 기록판</h2>${rows.length ? `<div class="gy-list">${rows.map((r) => `<div class="gy-row"><i>${r[1][1]}</i><b>${r[1][0]}</b><em>${fmt(r[0], r[2])}</em></div>`).join('')}</div>` : `<p>${SAY.noRec}</p>`}<p class="vl-sub">${SAY.board}</p><button class="big-btn go" data-x>좋아요!</button>`);
    C.say(rows.length ? SAY.board : SAY.noRec);
  }
  function start(g) {
    if (g === 'warm') return warmup();
    if (g !== 'warm' && gy().thirst && !gy().thirstTold) { gy().thirstTold = 1; C.tell(SAY.water, COACH.name); }
    if (g === 'hoop') return hoop();
    if (g === 'run') return run();
    if (g === 'tug') return tug();
    if (window.Play && window.Play.open) window.Play.open(g, () => C.api.go('town'));
  }

  // ── 1. 농구 자유투 ─────────────────────────────────────────
  // 포트리스처럼 겨눈다: 화살표를 손가락으로 돌려 각도를 정하고, [던지기]를 꾹 누르면 힘 막대가 오르내린다. 손을 떼는 순간의 힘으로 날아간다.
  // 공은 정말로 날아가 림과 백보드에 튕기고, 림 위에서 아래로 지나가야만 골이다. 잘 겨누지 않으면 들어가지 않는다.
  // 아이가 지치지 않게: 놓친 까닭을 말해 주고(더 높이 · 더 길게 · 더 짧게), 아까 던진 힘과 지나간 길이 남고, 두 번 잇달아 놓치면 알맞은 힘 자리가 초록으로 보인다.
  const HP = { RIM: { x: 1010, y: 250 }, HALF: 48, R: 22, G: 1400, FROM: { x: 330, y: 566 }, BALL: { x: 384, y: 424 }, BOARD: { x: 1074, y0: 118, y1: 284 }, FLOOR: 566, V0: 520, V1: 1000, MIN: 15, MAX: 82, START: 28, SEC: 1.5 };
  const rad = (d) => d * PI / 180;
  const hoopBall = (deg, p) => { const v = HP.V0 + HP.V1 * p; return { x: HP.BALL.x, y: HP.BALL.y, vx: Math.cos(rad(deg)) * v, vy: -Math.sin(rad(deg)) * v, in: false, rim: 0, t: 0, rot: 0, floor: 0 }; };
  /** 공을 h 초 움직인다: 중력 · 림 양끝 · 백보드 · 바닥. 무엇에 닿았는지 돌려준다 */
  function hoopStep(b, h) {
    const y0 = b.y; let ev = null;
    b.t += h; b.vy += HP.G * h; b.x += b.vx * h; b.y += b.vy * h; b.rot += b.vx * h / 60;
    const bounce = (nx, ny, e) => { const d = b.vx * nx + b.vy * ny; if (d < 0) { b.vx -= (1 + e) * d * nx; b.vy -= (1 + e) * d * ny; } };
    if (!b.in) [-1, 1].forEach((s) => { const ex = HP.RIM.x + s * HP.HALF, dx = b.x - ex, dy = b.y - HP.RIM.y, d = Math.hypot(dx, dy); if (d < HP.R && d > 0.01) { b.x = ex + dx / d * HP.R; b.y = HP.RIM.y + dy / d * HP.R; bounce(dx / d, dy / d, 0.5); b.rim++; ev = 'rim'; } });
    if (b.y > HP.BOARD.y0 && b.y < HP.BOARD.y1 && b.x + HP.R > HP.BOARD.x && b.x < HP.BOARD.x + 20 && b.vx > 0) { b.x = HP.BOARD.x - HP.R; b.vx *= -0.55; b.rim++; ev = 'board'; }
    if (!b.in && y0 < HP.RIM.y && b.y >= HP.RIM.y && Math.abs(b.x - HP.RIM.x) < HP.HALF - 4) { b.in = true; ev = 'in'; }
    if (b.in && b.y < HP.RIM.y + 78) { b.vx *= 1 - 7 * h; b.vy = Math.min(b.vy, 330); } // 그물을 지나는 동안 느려진다
    if (b.y > HP.FLOOR - HP.R) { b.y = HP.FLOOR - HP.R; if (b.vy > 60) ev = ev || 'floor'; b.vy *= -0.55; b.vx *= 0.75; b.floor++; }
    return ev;
  }
  const hoopGoes = (deg, p) => { const b = hoopBall(deg, p); while (b.t < 3.2 && !b.floor && b.x < 1500) { hoopStep(b, 1 / 240); if (b.in) return true; } return false; };
  const idealMemo = {};
  /** 그 각도에서 들어가는 힘의 한가운데(0~1). 어떤 힘으로도 안 들어가는 각도면 null */
  function hoopIdeal(deg) {
    const k = Math.round(deg); if (k in idealMemo) return idealMemo[k];
    let best = null, from = -1; // 가장 넓게 이어진 구간
    for (let i = 0; i <= 201; i++) { const ok = i <= 200 && hoopGoes(k, i / 200); if (ok && from < 0) from = i; if (!ok && from >= 0) { if (!best || i - from > best[1] - best[0]) best = [from, i]; from = -1; } }
    return (idealMemo[k] = best && best[1] - best[0] >= 3 ? (best[0] + best[1] - 1) / 400 : null);
  }
  /** 알맞은 힘에 가까우면(near 안) 살짝 끌어당겨 준다. 어림이 맞으면 들어가고, 아무렇게나 놓으면 안 들어간다 */
  const hoopAim = (deg, p, near) => { const q = hoopIdeal(deg); return q != null && Math.abs(p - q) <= near ? q + (p - q) * 0.12 : p; };
  function hoop() {
    K().play({ id: 'hoop', name: '농구 자유투', icon: '🏀', bg: '#f3dda8', steps: ['화살표를 손가락으로 돌려 던질 쪽을 겨눠요', '[던지기]를 꾹 누르면 힘이 차올라요. 알맞을 때 손을 떼요!', '다섯 번 던져요. 놓치면 조금 바꿔서 다시 겨눠 봐요'], run: (S) => {
      const ORDER = ['me'].concat(S.friends.slice(0, 2));
      const st = { shooter: 'me', n: 0, goals: 0, ball: null, res: {}, stage: 'me', net: -9, deg: HP.START, hold: 0, press: false, pw: null, last: null, trail: [], old: [], miss: 0, aimed: false, drag: false, shake: -9 }; S.dbg = st;
      const near = () => 0.075 + Math.min(3, st.miss) * 0.02, gauge = () => { const q = (st.hold / (HP.SEC * (1 + Math.min(3, st.miss) * 0.15))) % 2; return q < 1 ? q : 2 - q; }; // 거푸 놓치면 막대가 조금 느려지고 도움이 넓어진다
      const ready = () => st.stage === 'me' && !st.ball && st.n < 5 && !S.done;
      // 예전 방식(던지기만 하면 들어가던)의 기록은 따로 접어 두고 새로 잰다
      { const g = gy(), b = best(); if (!g.hoopAim) { g.hoopAim = 1; if (b.hoop != null) { g.hoopOld = b.hoop; delete b.hoop; } C.api.persist(); } }
      S.turns(ORDER, 'me', { me: '0골' }); S.tip(SAY.hoopTip);
      S.bar('<button class="pk-btn gy-shoot" data-pk="shoot">🏀 꾹! 던지기</button>');
      S.el.classList.add('gy-hoop');
      const btn = S.el.querySelector('.gy-shoot');
      const press = (e) => { if (e) { e.preventDefault(); e.stopPropagation(); } if (!ready() || st.press) return; if (e && btn.setPointerCapture && e.pointerId != null) { try { btn.setPointerCapture(e.pointerId); } catch (er) { /* 괜찮다 */ } } st.press = true; st.hold = 0; btn.classList.add('on'); C.sfx('tap'); S.tip(null); };
      const release = (e) => { if (!st.press) return; st.press = false; btn.classList.remove('on'); if (e && e.type === 'pointercancel') return; if (st.hold < 0.12) return S.tip(SAY.hoopHold); if (ready()) { const p = gauge(); st.last = p; shoot('me', st.deg, hoopAim(st.deg, p, near()), p); } };
      btn.addEventListener('pointerdown', press); btn.addEventListener('pointerup', release); btn.addEventListener('pointercancel', release); btn.addEventListener('contextmenu', (e) => e.preventDefault());
      btn.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat) press(); e.preventDefault(); } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { st.deg = clamp(st.deg + (e.key === 'ArrowUp' ? 3 : -3), HP.MIN, HP.MAX); st.aimed = true; e.preventDefault(); } });
      btn.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') release(); });
      function shoot(who, deg, p, raw) { st.ball = Object.assign(hoopBall(deg, p), { who, deg, p, raw }); st.old = who === 'me' ? st.trail : []; st.trail = []; C.sfx('whoosh'); btn.disabled = true; }
      /** 공이 다 날았다 */
      function landed(b) {
        st.ball = null;
        if (b.who === 'me') {
          st.n++;
          if (b.in) { st.miss = 0; if (st.goals === 3) S.say(S.friends[0], K().pal(S.friends[0]).cheer[1]); } else { st.miss++; const q = hoopIdeal(b.deg); S.tip(q == null ? (b.deg > 60 ? SAY.hoopLower : SAY.hoopHigher) : b.raw < q ? SAY.hoopMore : SAY.hoopLess); }
          if (st.n >= 5) { S.bar(''); S.later(1100, friendsTurn); } else btn.disabled = false;
        }
      }
      function goal(b) {
        st.net = S.t; C.sfx(b.rim ? 'letter' : 'good'); K().flash(S, b.rim ? '튕겨서 골인!' : '깨끗하게 골인!', '#ff8a3d'); K().burst(S, HP.RIM.x, HP.RIM.y, 14, ['#ffd54a', '#fff', '#ff8a3d']);
        if (b.who === 'me') { st.goals++; C.sfx('win'); } else st.res[b.who] = `${parseInt(st.res[b.who], 10) + 1}골`;
        S.turns(ORDER, b.who, Object.assign({ me: `${st.goals}골` }, st.res));
      }
      async function friendsTurn() {
        st.stage = 'fr'; st.trail = []; st.old = []; S.tip(null); S.narr(SAY.hoopFriends);
        for (let i = 1; i < ORDER.length && S.alive; i++) {
          const f = ORDER[i]; st.shooter = f; st.res[f] = '0골'; S.turns(ORDER, f, Object.assign({ me: `${st.goals}골` }, st.res));
          await S.wait(500); S.say(f, fs('hoopMine', f)); await S.wait(1600);
          for (let n = 0; n < 3 && S.alive; n++) { const sk = K().skillOf(f, n + i * 3), deg = 52 + ((n + i) % 3) * 5; st.deg = deg; shoot(f, deg, hoopIdeal(deg) + (sk > 0.55 ? 0 : (n % 2 ? 1 : -1) * (0.07 + (0.55 - sk) * 0.12))); for (let w = 0; st.ball && S.alive && w < 40; w++) await S.wait(100); await S.wait(450); }
          if (!S.alive) return;
          S.say(f, parseInt(st.res[f], 10) >= 2 ? K().pal(f).win : K().pal(f).lose); await S.wait(1500);
        }
        if (!S.alive) return;
        st.shooter = 'me'; S.turns(ORDER, null, Object.assign({ me: `${st.goals}골` }, st.res));
        taskDone('hoop');
        K().result(S, { icon: '🏀', title: st.goals ? `${st.goals}골 넣었어요!` : '끝까지 겨눠 봤어요!', sub: st.goals >= 3 ? '자유투 선수 같아요!' : '겨눌수록 늘어요. 아까 던진 힘을 떠올려 봐요', say: st.goals >= 3 ? SAY.hoopIn : st.goals ? SAY.hoopSome : SAY.hoopMiss, record: { key: 'hoop', val: st.goals, unit: '골' }, friends: ORDER.slice(1),
          scene: `${ORDER.slice(1).map((f) => K().pal(f).name).join(', ')}${K().josa(K().pal(ORDER[ORDER.length - 1]).name, '과', '와')} 운동센터에서 농구 자유투를 했어요. 다섯 번 던져서 ${st.goals}골을 넣었어요!`, again: () => hoop() });
      }
      const aim = (p) => { const dx = p.x - HP.BALL.x, dy = HP.BALL.y - p.y; if (Math.hypot(dx, dy) < 30) return; st.deg = clamp(dx <= 0 && dy > 0 ? HP.MAX : Math.atan2(dy, Math.max(1, dx)) * 180 / PI, HP.MIN, HP.MAX); };
      const ballPic = (ctx, x, y, r, rot) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.fillStyle = '#ff8a3d'; ctx.strokeStyle = '#8a3a10'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke(); ctx.restore(); };
      const dots = (ctx, l, c) => { ctx.fillStyle = c; l.forEach((q) => { ctx.beginPath(); ctx.arc(q[0], q[1], 5, 0, TAU); ctx.fill(); }); };
      S.stage({
        update(dt) {
          if (st.press) { const a = Math.floor(st.hold * 8); st.hold += dt; if (Math.floor(st.hold * 8) !== a) C.sfx('blip'); }
          const b = st.ball; if (!b) return;
          for (let i = 0, n = Math.max(1, Math.round(dt * 240)); i < n; i++) {
            const ev = hoopStep(b, 1 / 240);
            if (ev === 'in') goal(b); else if (ev === 'rim' || ev === 'board') { st.shake = S.t; C.sfx('bump'); } else if (ev === 'floor') C.sfx('foot');
            if (ev === 'floor' && b.floor === 1 && !b.in) { C.sfx('nope'); K().flash(S, '아쉽다!', '#9b876f'); }
          }
          if (!b.floor && (!st.trail.length || Math.hypot(b.x - st.trail[st.trail.length - 1][0], b.y - st.trail[st.trail.length - 1][1]) > 34)) st.trail.push([b.x, b.y]);
          if ((b.floor && b.t - (b.ft || (b.ft = b.t)) > 0.7) || b.t > 4 || b.x > 1420) { if (!b.in && !b.floor) { C.sfx('nope'); K().flash(S, '아쉽다!', '#9b876f'); } landed(b); }
        },
        draw(ctx) {
          const { RIM, FROM, BALL, BOARD, FLOOR } = HP;
          // 체육관 바닥과 벽
          ctx.fillStyle = '#dff1fb'; ctx.fillRect(-600, -400, VW + 1200, 830); ctx.fillStyle = '#e9d9a8'; ctx.fillRect(-600, 430, VW + 1200, VH); ctx.fillStyle = 'rgba(160,120,60,.12)'; for (let x = -560; x < VW + 600; x += 80) ctx.fillRect(x, 430, 2, VH);
          ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(FROM.x + 66, FLOOR - 12); ctx.lineTo(FROM.x + 66, FLOOR + 26); ctx.stroke();
          // 응원하는 친구들과 코치님
          const who = st.ball ? st.ball.who : st.shooter;
          if (K().artImg('npc_coach')) K().draw(ctx, K().artImg('npc_coach'), 860, 590, 130); else K().draw(ctx, null, 860, 590, 110, { emoji: '🐻' });
          ORDER.slice(1).concat(S.friends.slice(2, 4)).forEach((f, i) => { if (f !== who) K().draw(ctx, K().palImg(f), 540 + i * 76, 590 - (Math.sin(S.t * 5 + i) > 0.7 ? 6 : 0), 94, { emoji: '🐥' }); });
          // 골대: 기둥 · 백보드(옆모습) · 림 · 그물
          const jolt = S.t - st.shake < 0.35 ? Math.sin((S.t - st.shake) * 50) * 4 * (1 - (S.t - st.shake) / 0.35) : 0;
          ctx.fillStyle = '#7b8aa3'; ctx.fillRect(1160, 190, 18, FLOOR - 190); ctx.fillRect(1088, 196, 84, 14); K().shadow(ctx, 1168, FLOOR, 46);
          ctx.save(); ctx.translate(0, jolt); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2f3b6e'; ctx.lineWidth = 5; K().rr(ctx, BOARD.x, BOARD.y0, 18, BOARD.y1 - BOARD.y0, 5); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ff5a4e'; ctx.fillRect(BOARD.x - 1, 182, 6, 58);
          const sw = S.t - st.net < 0.5 ? Math.sin((S.t - st.net) * 30) * 6 : 0; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; for (let i = 0; i < 7; i++) { const x = RIM.x - 44 + i * 14.6; ctx.beginPath(); ctx.moveTo(x, RIM.y + 4); ctx.lineTo(RIM.x - 26 + i * 8.6 + sw, RIM.y + 74); ctx.stroke(); } [28, 52].forEach((y) => { const w = 44 - y * 0.24; ctx.beginPath(); ctx.moveTo(RIM.x - w + sw * y / 74, RIM.y + y); ctx.lineTo(RIM.x + w + sw * y / 74, RIM.y + y); ctx.stroke(); });
          ctx.restore();
          // 던지는 사람
          K().shadow(ctx, FROM.x, FROM.y, 44); K().draw(ctx, who === 'me' ? K().heroImg() : K().palImg(who), FROM.x, FROM.y, 180, { emoji: who === 'me' ? '🧒' : '🐥' });
          // 지나간 길(아까 것은 흐리게) · 공
          dots(ctx, st.old, 'rgba(120,90,60,.18)'); dots(ctx, st.trail, 'rgba(255,138,61,.55)');
          if (st.ball) ballPic(ctx, st.ball.x, st.ball.y, 24, st.ball.rot);
          ctx.save(); ctx.translate(0, jolt); ctx.strokeStyle = '#ff5a4e'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(RIM.x, RIM.y, HP.HALF, 10, 0, 0, PI); ctx.stroke(); ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(RIM.x, RIM.y, HP.HALF, 10, 0, PI, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(RIM.x + HP.HALF, RIM.y); ctx.lineTo(BOARD.x, RIM.y); ctx.stroke(); ctx.restore();
          if (ready()) { // 각도 부채와 화살표
            const a = rad(st.deg), L = 168 + (st.drag ? 10 : Math.sin(S.t * 4) * 5), ex = BALL.x + Math.cos(a) * L, ey = BALL.y - Math.sin(a) * L;
            ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.moveTo(BALL.x, BALL.y); ctx.arc(BALL.x, BALL.y, 122, -rad(HP.MAX), -rad(HP.MIN)); ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'rgba(255,138,61,.35)'; ctx.beginPath(); ctx.moveTo(BALL.x, BALL.y); ctx.arc(BALL.x, BALL.y, 122, -a, -rad(HP.MIN)); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 26; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(BALL.x, BALL.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.strokeStyle = '#e5482d'; ctx.lineWidth = 15; ctx.stroke();
            ctx.save(); ctx.translate(ex, ey); ctx.rotate(-a); ctx.fillStyle = '#e5482d'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(-10, -30); ctx.lineTo(-10, 30); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
            K().text(ctx, `${Math.round(st.deg)}도`, BALL.x - 130, BALL.y - 60, 30, '#c03a20', 'center', 'rgba(255,255,255,.92)');
            ballPic(ctx, BALL.x, BALL.y, 26, 0);
            if (!st.aimed) K().hint(ctx, S.t, [[BALL.x + 190, BALL.y - 90], [BALL.x + 110, BALL.y - 200]], 1.8);
          }
          if (st.stage === 'me' && st.n < 5) { // 힘 막대: 아까 던진 힘(깃발) · 거푸 놓치면 알맞은 자리(초록)
            const x = 110, y = 640, w = 740, h = 42, v = st.press ? gauge() : 0, q = st.miss >= 2 && ready() ? hoopIdeal(st.deg) : null;
            K().powerBar(ctx, x, y, w, h, v, {});
            if (q != null) { ctx.fillStyle = 'rgba(63,160,80,.5)'; ctx.fillRect(x + w * (q - near()), y + 3, w * near() * 2, h - 6); K().text(ctx, '여기!', x + w * q, y - 20, 22, '#2f7d3c', 'center', 'rgba(255,255,255,.9)'); }
            ctx.fillStyle = 'rgba(90,60,30,.35)'; for (let i = 1; i < 10; i++) ctx.fillRect(x + w * i / 10 - 1, y + h - 12, 2, 9);
            if (st.last != null) { const lx = x + w * st.last; ctx.fillStyle = '#4a3826'; ctx.fillRect(lx - 2, y - 12, 4, h + 12); if (q == null || Math.abs(q - st.last) > 0.09) K().text(ctx, '아까', lx, y - 22, 20, '#4a3826', 'center', 'rgba(255,255,255,.85)'); }
            if (st.press) { ctx.fillStyle = '#e5482d'; ctx.fillRect(x + w * v - 3, y - 6, 6, h + 12); }
            K().text(ctx, '힘', x - 34, y + h / 2, 28, '#4a3826');
            K().text(ctx, `슛 ${Math.min(5, st.n + 1)}/5`, 640, 56, 28, '#4a3826', 'center', 'rgba(255,255,255,.9)');
          }
          K().drawFlash(ctx, S); K().drawParts(ctx, S, 1 / 60);
        },
        down(p) { if (!ready() || st.press || p.y > 620) return; st.drag = true; aim(p); C.sfx('pop'); },
        move(p) { if (st.drag && ready()) aim(p); },
        up() { if (!st.drag) return; st.drag = false; if (!st.aimed) { st.aimed = true; btn.classList.add('glow'); S.tip(SAY.hoopHold); } },
      });
    } });
  }

  // ── 2. 50m 달리기 ─────────────────────────────────────────
  // 손가락으로 땅을 쓱쓱 문지르면 달린다. 빨리 문지를수록 빠르다. 친구 넷도 같이 달린다(성격만큼). 기록은 초(어제의 나와 견준다). 등수는 매기지 않는다
  function run() {
    K().play({ id: 'run', name: '50m 달리기', icon: '🏃‍♀️', bg: '#f3dda8', steps: ['제자리에, 준비, 땅! 소리에 출발해요', '손가락으로 땅을 쓱쓱 문질러요. 빨리 문지를수록 빨라져요', '친구 넷도 같이 달려요. 다 같이 골인하면 끝!'], run: (S) => {
      const pals = S.friends.slice(0, 4), lanes = { me: 500 }; pals.forEach((f, i) => { lanes[f] = [380, 440, 560, 620][i]; });
      const st = { phase: 'ready', t: 0, x: { me: 120 }, v: 0, ph: 0, taps: 0, good: 0, fin: {}, time: 0, stumble: 0 }; pals.forEach((f) => { st.x[f] = 120; }); S.dbg = st;
      const START = 120, GOAL = 1150, VMAX = 330;
      S.turns(['me'].concat(pals), 'me');
      S.tip(SAY.runReady, { silent: true }); C.say(SAY.runReady);
      S.later(2600, () => { if (!S.alive) return; st.phase = 'run'; S.tip(SAY.runGo, { silent: true }); C.sfx('win'); C.say(SAY.runGo); S.later(1200, () => S.tip(SAY.runTip, { silent: true })); pals.forEach((f, i) => S.later(300 + i * 500, () => S.say(f, fs('runMine', f), { ms: 1500 }))); });
      /** 땅을 한 번 민 만큼(한 걸음) */
      function tap() {
        if (st.phase !== 'run' || st.fin.me) return;
        st.taps++; st.v = Math.min(st.v + 38, VMAX); // 한 걸음마다 빨라진다 — 빨리 문지를수록 빨리 달린다
        C.sfx('tap');
        if (st.taps % 8 === 0) K().flash(S, st.v > VMAX * 0.8 ? '쌩쌩!' : '영차!', '#ff8a3d');
        if (st.taps === 6) S.tip(null);
      }
      function finish() {
        const secs = Math.round(st.time * 10) / 10;
        taskDone('run');
        K().result(S, { icon: '🏃‍♀️', title: `50m를 ${secs}초에 달렸어요!`, sub: `${st.taps}걸음 힘껏 달렸어요 · 친구 넷과 다 같이 골인`, say: SAY.runAll, record: { key: 'run', val: secs, unit: '초', lower: true }, friends: pals,
          scene: `${pals.map((f) => K().pal(f).name).join(', ')}${K().josa(K().pal(pals[pals.length - 1]).name, '과', '와')} 50m 달리기를 했어요. 힘껏 달려서 ${secs}초에 골인했어요!`, again: () => run() });
      }
      S.stage({
        update(dt) {
          if (st.phase !== 'run') return;
          if (!st.fin.me) {
            st.time += dt;
            st.v = Math.max(40, st.v - dt * 150); st.x.me += st.v * dt; // 손을 멈추면 점점 느려진다. 1초에 여섯 걸음쯤이면 4~5초에 골인
            if (st.x.me >= GOAL) { st.x.me = GOAL; st.fin.me = st.time; C.sfx('win'); S.tip(SAY.runGoal); K().burst(S, GOAL, 500, 14); }
            if (st.time > 40 && !st.fin.me) { st.x.me = GOAL; st.fin.me = st.time; } // 손을 놓고 있어도 끝난다
          }
          pals.forEach((f, i) => { if (st.fin[f]) return; const sk = K().skillOf(f, i); st.x[f] += (120 + sk * 110 + Math.sin(S.t * 3 + i) * 20) * dt; if (st.x[f] >= GOAL) { st.x[f] = GOAL; st.fin[f] = st.time; S.say(f, fs('runGoal', f), { ms: 1400 }); } });
          if (st.fin.me && pals.every((f) => st.fin[f]) && !st.over) { st.over = true; S.later(1500, finish); }
        },
        draw(ctx) {
          ctx.fillStyle = '#dff1fb'; ctx.fillRect(0, 0, VW, 320); ctx.fillStyle = '#e06b4a'; ctx.fillRect(0, 320, VW, 360); ctx.fillStyle = '#a6db7f'; ctx.fillRect(0, 680, VW, 40);
          ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 4; [350, 410, 470, 530, 590, 650].forEach((y) => { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); });
          ctx.fillStyle = '#fff'; ctx.fillRect(START - 4, 330, 8, 340); ctx.fillStyle = '#2f3b6e'; for (let i = 0; i < 17; i++) ctx.fillRect(GOAL - 6, 330 + i * 20, 12, 10); ctx.fillStyle = '#fff'; for (let i = 0; i < 17; i++) ctx.fillRect(GOAL - 6, 340 + i * 20, 12, 10);
          K().text(ctx, '🏁 50m', GOAL, 300, 24, '#4a3826', 'center', 'rgba(255,255,255,.9)'); K().text(ctx, '출발', START, 300, 22, '#4a3826', 'center', 'rgba(255,255,255,.9)');
          // 관중: 곰 코치님과 남은 친구
          if (K().artImg('npc_coach')) K().draw(ctx, K().artImg('npc_coach'), 1180, 300, 120); else K().draw(ctx, null, 1180, 300, 110, { emoji: '🐻' });
          S.friends.slice(4).forEach((f, i) => K().draw(ctx, K().palImg(f), 1060 - i * 80, 300, 90, { emoji: '🐥' }));
          // 달리는 이들
          const all = pals.map((f) => [f, lanes[f]]).concat([['me', lanes.me]]).sort((a, b) => a[1] - b[1]);
          all.forEach(([f, y]) => { const x = st.x[f], moving = st.phase === 'run' && !st.fin[f], hop = moving ? Math.abs(Math.sin(S.t * (f === 'me' ? 12 : 9))) * 10 : 0; K().shadow(ctx, x, y + 8, 30); K().draw(ctx, f === 'me' ? K().heroImg() : K().palImg(f), x, y + 8 - hop, f === 'me' ? 130 : 105, { emoji: f === 'me' ? '🧒' : '🐥', rot: f === 'me' && st.stumble ? 0.3 : 0 }); });
          if (st.phase === 'run') K().text(ctx, `⏱️ ${(st.fin.me || st.time).toFixed(1)}초`, 1180, 70, 28, '#4a3826', 'center', 'rgba(255,255,255,.9)');
          if (st.phase === 'ready') K().text(ctx, '제자리에… 준비…', 640, 200, 48, '#fff', 'center', 'rgba(0,0,0,.25)');
          if (st.phase === 'run' && !st.fin.me) K().powerBar(ctx, 340, 240, 600, 34, st.v / VMAX, { label: '쓱쓱쓱! 빨리 문지를수록 빨라져요' }); if (st.phase === 'run' && !st.fin.me && st.taps < 5) K().hint(ctx, S.t, [[520, 560], [760, 560], [520, 560]], 0.9);
          K().drawFlash(ctx, S); K().drawParts(ctx, S, 1 / 60);
        },
        down(p) { st.rub = { x: p.x, y: p.y, d: 0 }; },
        move(p) { const r = st.rub; if (!r) return; r.d += Math.hypot(p.x - r.x, p.y - r.y); r.x = p.x; r.y = p.y; while (r.d > 190) { r.d -= 190; tap(); } },
        up() { st.rub = null; },
      });
    } });
  }

  // ── 3. 줄다리기 ───────────────────────────────────────────
  // 우리 편: 나 + 친구 둘. 저쪽 편: 친구 둘 + 곰 코치님. 줄을 손가락으로 잡고 우리 쪽(왼쪽)으로 길게 당기면 세게 끌려온다. 줄 가운데 표시가 우리 쪽 선을 넘으면 이긴다. 져도 손해는 없다
  function tug() {
    K().play({ id: 'tug', name: '줄다리기', icon: '🪢', bg: '#a6db7f', steps: ['우리 편은 나와 친구 둘, 저쪽은 친구 둘과 곰 코치님이에요', '줄을 손가락으로 잡고 우리 쪽으로 영차 당겨요', '줄 가운데 리본이 우리 쪽 선을 넘으면 이겨요!'], run: (S) => {
      const mine = S.friends.slice(0, 2), other = S.friends.slice(2, 4);
      const st = { off: 0, ph: 0, good: 0, taps: 0, t: 0, limit: 30, over: false, pull: 0, started: false, grip: null, last: -9 }; S.dbg = st;
      S.turns(['me'].concat(mine).concat(other), 'me'); S.tip(SAY.tugTip);
      S.later(1200, () => { st.started = true; mine.forEach((f, i) => S.later(400 + i * 900, () => S.say(f, fs('tugMine', f), { ms: 1300 }))); S.later(2600, () => S.say(other[0], fs('tugOther', other[0]), { ms: 1300 })); });
      /** 줄을 한 번 당겼다. j: 2 길게, 1 짧게 */
      function pull(j) {
        if (!st.started || st.over || S.t - st.last < 0.45) return;
        st.last = S.t; st.taps++;
        if (j === 2) { st.off -= 0.12; st.good++; st.pull = 0.3; C.sfx('good'); K().flash(S, '영차!', '#ff8a3d'); }
        else { st.off -= 0.07; st.pull = 0.3; C.sfx('pop'); K().flash(S, '좋아!', '#3f9142'); }
        if (st.taps === 1) S.tip(null);
        if (st.good === 3) S.say(mine[0], K().pal(mine[0]).cheer[1], { ms: 1400 });
      }
      function end(res) {
        st.over = true; st.grip = null; C.sfx(res === 'win' ? 'win' : 'pop');
        const t = res === 'win' ? SAY.tugWin : res === 'lose' ? SAY.tugLose : SAY.tugDraw; S.tip(t);
        taskDone('tug');
        S.later(2000, () => K().result(S, { icon: '🪢', title: res === 'win' ? '영차! 우리 편이 끌어왔어요!' : res === 'lose' ? '저쪽이 셌어요! 그래도 힘을 모았어요' : '비겼어요! 둘 다 힘이 세요', sub: `영차 ${st.good}번 · 친구들과 힘을 모았어요`, say: t, record: { key: 'tug', val: st.good, unit: '번' }, friends: mine.concat(other),
          scene: `${mine.map((f) => K().pal(f).name).join(', ')}${K().josa(K().pal(mine[1]).name, '과', '와')} 한편이 되어 줄다리기를 했어요. 저쪽은 ${other.map((f) => K().pal(f).name).join(', ')}${K().josa(K().pal(other[1]).name, '과', '와')} 곰 코치님이었어요. ${res === 'win' ? '영차영차 당겨서 우리 편이 이겼어요!' : res === 'lose' ? '졌지만 끝까지 힘을 모았어요!' : '비겼지만 정말 신났어요!'}`, again: () => tug() }));
      }
      S.stage({
        update(dt) {
          if (!st.started || st.over) return;
          st.t += dt; st.pull = Math.max(0, st.pull - dt);
          const sk = (K().skillOf(other[0], 0) + K().skillOf(other[1], 1)) / 2, my = (K().skillOf(mine[0], 2) + K().skillOf(mine[1], 3)) / 2;
          st.off += dt * (0.055 + sk * 0.035 - my * 0.03); // 저쪽이 조금씩 당긴다 · 우리 편 친구들도 거든다. 박자를 맞추면 20초쯤에 이긴다
          if (st.off <= -1) end('win'); else if (st.off >= 1) end('lose'); else if (st.t >= st.limit) end('draw');
        },
        draw(ctx) {
          K().sky(ctx, { horizon: 430 });
          // 가운데 선과 양쪽 선
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; [340, 640, 940].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, 440); ctx.lineTo(x, 620); ctx.stroke(); });
          K().text(ctx, '우리 편', 340, 420, 20, '#4a3826', 'center', 'rgba(255,255,255,.9)'); K().text(ctx, '저쪽 편', 940, 420, 20, '#4a3826', 'center', 'rgba(255,255,255,.9)');
          const cx = 640 + st.off * 300, lean = st.pull ? -14 : st.grip ? -8 : 0;
          // 줄
          ctx.strokeStyle = '#c9a46a'; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx - 520, 530); ctx.lineTo(cx + 520, 530); ctx.stroke();
          ctx.strokeStyle = 'rgba(120,80,30,.4)'; ctx.lineWidth = 3; for (let x = cx - 520; x < cx + 520; x += 18) { ctx.beginPath(); ctx.moveTo(x, 524); ctx.lineTo(x + 8, 536); ctx.stroke(); }
          ctx.fillStyle = '#ff5a4e'; ctx.beginPath(); ctx.moveTo(cx, 500); ctx.lineTo(cx + 22, 530); ctx.lineTo(cx, 560); ctx.lineTo(cx - 22, 530); ctx.fill();
          // 우리 편(왼쪽): 나 맨 앞
          [['me', 0]].concat(mine.map((f, i) => [f, i + 1])).forEach(([f, i]) => { const x = cx - 130 - i * 110, y = 580; K().shadow(ctx, x, y, 34); K().draw(ctx, f === 'me' ? K().heroImg() : K().palImg(f), x + lean, y, f === 'me' ? 150 : 115, { emoji: f === 'me' ? '🧒' : '🐥', rot: -0.15 - (st.pull ? 0.12 : 0) }); });
          other.forEach((f, i) => { const x = cx + 130 + i * 110, y = 580; K().shadow(ctx, x, y, 30); K().draw(ctx, K().palImg(f), x, y, 115, { emoji: '🐥', flip: true, rot: 0.15 }); });
          const cim = K().artImg('npc_coach'), x3 = cx + 130 + 2 * 110; K().shadow(ctx, x3, 584, 40); if (cim) K().draw(ctx, cim, x3, 584, 170, { flip: true, rot: 0.12 }); else K().draw(ctx, null, x3, 584, 150, { emoji: '🐻', flip: true });
          // 남은 친구는 응원
          S.friends.slice(4).forEach((f, i) => K().draw(ctx, K().palImg(f), 1180 - i * 80, 690, 90, { emoji: '🐥' }));
          if (st.started && !st.over) { K().text(ctx, `⏱️ ${Math.max(0, Math.ceil(st.limit - st.t))}`, 1180, 70, 28, '#4a3826', 'center', 'rgba(255,255,255,.9)'); K().text(ctx, '줄을 잡고 우리 쪽으로 영차!', 640, 330, 26, '#4a3826', 'center', 'rgba(255,255,255,.9)'); if (!st.taps && !st.grip) K().hint(ctx, S.t, [[620, 540], [330, 540]], 1.5); }
          K().drawFlash(ctx, S); K().drawParts(ctx, S, 1 / 60);
        },
        down(p) { if (st.started && !st.over && p.y > 360) st.grip = { x: p.x, last: p.x }; },
        move(p) { const g = st.grip; if (!g) return; g.last = p.x; if (p.x > g.x) g.x = p.x; else if (g.x - p.x > 230) { g.x = p.x; pull(2); } }, // 놓지 않고 앞뒤로 계속 당겨도 된다
        up() { const g = st.grip; st.grip = null; if (g && g.x - g.last > 80) pull(1); },
      });
    } });
  }

  // ── 체육관(걸어 다니는 곳) ──────────────────────────────────
  const RW = 2200, RH = 1120, WALL = 330;
  const ST = { bowl: [700, 430, 'gy_bowl', 230, '볼링장', '🎳'], pong: [1120, 440, 'gy_pong', 150, '탁구대', '🏓'], kick: [1560, 430, 'gy_goal', 220, '축구 골대', '⚽'], hoop: [1960, 430, 'gy_hoop', 260, '농구 골대', '🏀'], run: [800, 880, 'gy_track', 100, '달리기 출발선', '🏃‍♀️'], tug: [1500, 880, 'gy_rope', 90, '줄다리기 줄', '🪢'] };
  function paint(x) {
    window.VWork.paintRoom(x, { wall: '#dff1fb', floor: ['#ead9a6', '#e2cf96'] });
    // 바닥 선(코트)
    x.strokeStyle = 'rgba(99,184,240,.55)'; x.lineWidth = 8; x.beginPath(); x.arc(RW / 2, 760, 160, 0, TAU); x.stroke(); x.beginPath(); x.moveTo(RW / 2, WALL + 20); x.lineTo(RW / 2, RH - 90); x.stroke();
    x.strokeStyle = 'rgba(255,138,61,.5)'; x.strokeRect(120, WALL + 40, RW - 240, RH - WALL - 150);
    // 벽의 깃발 줄
    for (let i = 0; i < 18; i++) { x.fillStyle = ['#ff8a3d', '#63b8f0', '#ffc83d', '#5dbb5e', '#ff7fa8'][i % 5]; x.beginPath(); x.moveTo(60 + i * 120, 90); x.lineTo(60 + i * 120 + 60, 90); x.lineTo(60 + i * 120 + 30, 140); x.fill(); }
  }
  const area = () => ({ id: 'gym', rev: '1', indoor: 1, name: '운동센터', w: RW, h: RH, bg: '#ead9a6', walk: [70, WALL + 14, RW - 70, RH - 14], ground: { base: 'meadow', paint }, blocks: [[0, 0, RW, WALL]], exits: [{ x: 700, y: RH - 40, w: 200, h: 60, to: 'village', at: [2600, 560] }], deco: [] });
  function ents() {
    const out = [], s = gy(), t = s.task, inv = window.Places ? window.Places.invite() : null;
    Object.keys(ST).forEach((k) => {
      const v = ST[k], hot = (t.g === k && !t.done) || (inv && inv.p === 'gym' && inv.g === k && !inv.done);
      const e = C.art(v[2], v[0], v[1], v[3], { id: `gy_${k}`, name: v[4], nameSize: 17, emoji: v[5], badge: hot ? (inv && inv.g === k && !inv.done ? '💌' : '🎯') : null, label: `${v[5]} ${GAMES[k][0]} 하기`, reach: 170, act: () => { C.sfx('good'); start(k); } });
      e.col = { box: [Math.round(e.w * 0.7), Math.round(Math.min(56, e.h * 0.22))] }; out.push(e);
    });
    out.push(C.art('gy_board', 260, 420, 190, { id: 'gy_board', name: '기록판', nameSize: 17, emoji: '📋', col: { box: [150, 40] }, label: '📋 내 기록 보기', act: () => { C.sfx('pop'); boardSheet(); } }));
    out.push(C.art(COACH.art, 330, 640, 190, { id: 'gy_coach', name: COACH.name, emoji: COACH.emoji, col: { r: 24 }, badge: !warmed() ? '🤸' : t.done ? null : '🏅', label: '🐻 코치님께 가기', act: () => { C.sfx('good'); coachSheet(); } }));
    // 로비 의식: 정수기(운동 두 가지마다 💧) · 사물함(운동복)
    out.push(C.art('gy_water', 1180, 900, 170, { id: 'gy_water', name: '정수기', nameSize: 16, emoji: '🚰', col: { box: [80, 30] }, badge: s.thirst ? '💧' : null, label: '💧 물 마시기', reach: 150, act: () => { C.sfx('pop'); waterSheet(); } }));
    out.push(C.art('gy_locker', 2060, 900, 200, { id: 'gy_locker', name: '사물함', nameSize: 16, emoji: '🎽', col: { box: [170, 40] }, badge: sv().suit === SUIT ? '🎽' : null, label: '🎽 운동복 갈아입기', reach: 160, act: () => { C.sfx('pop'); lockerSheet(); } }));
    out.push({ id: 'gy_door', x: 800, y: RH - 20, h: 60, w: 60, emoji: '🚪', name: '나가는 문', nameSize: 16, noShadow: 1, reach: 120, to: 'village', label: '🚪 밖으로 나가기', act: () => leave() });
    return out;
  }

  // ── village.js 와 잇기 ─────────────────────────────────────
  const LOT = [2600, 430];
  const areas = { gym: area }, START = { gym: [800, RH - 120] }, NAMES = { gym: '운동센터' }, ICONS = { gym: '🏟️' };
  const areaEnts = () => ents();
  function patchArea(id, a) {
    if (id !== 'village') return a;
    a.rev += 'g'; a.deco = a.deco.filter((d) => !(Math.abs(d.x - LOT[0]) < 200 && d.y > LOT[1] - 320 && d.y < LOT[1] + 120 && !d.glow));
    return a;
  }
  function patchEnts(a, out) {
    if (a !== 'village') return out;
    const s = gy(), inv = window.Places ? window.Places.invite() : null;
    out.push(C.box(C.art('bld_gym', LOT[0], LOT[1], 320, { id: 'bld_gym', name: '운동센터', emoji: '🏟️', nameBg: 'rgba(223,241,251,.95)', glow: 190, glowY: 0.42, to: 'gym', badge: inv && inv.p === 'gym' && !inv.done ? '💌' : s.task.done ? null : '🏅', label: '🏟️ 운동센터에 들어가기', act: () => { C.sfx('good'); C.travel('gym'); } })));
    return out;
  }
  const areaOf = (id) => (typeof id === 'string' && id.startsWith('gy_') ? 'gym' : id === 'bld_gym' ? 'village' : null);
  function route(want, a) { if (a === 'gym' && want !== 'gym') return 'gy_door'; if (want === 'gym') return a === 'village' ? 'bld_gym' : null; return null; }
  function arrived() { if (C.errand()) return; const s = gy(); C.tell(s.task.done ? SAY.hiDone : SAY.hi); if (!warmed()) C.later(3200, () => { if (C.area() === 'gym' && !warmed()) C.tell(SAY.warmAsk, COACH.name); }); enter('gym'); }
  function enter(a) { if (a !== 'gym' || !window.Places) return; const inv = window.Places.invite(); if (inv.p === 'gym' && !inv.done && ST[inv.g]) C.later(2600, () => { const e = C.W().ent(`gy_${inv.g}`); if (e) C.W().float(e.x, e.y - 160, `${K().pal(inv.f).name}: 여기야!`, '#fff'); }); }
  const mapSpots = (a) => (a === 'gym' ? [['gy_coach', '🐻', '곰 코치님'], ['gy_hoop', '🏀', '농구'], ['gy_run', '🏃‍♀️', '달리기'], ['gy_tug', '🪢', '줄다리기'], ['gy_bowl', '🎳', '볼링'], ['gy_pong', '🏓', '탁구'], ['gy_kick', '⚽', '승부차기'], ['gy_water', '💧', '정수기'], ['gy_locker', '🎽', '사물함']] : a === 'village' ? [['bld_gym', '🏟️', '운동센터']] : []);
  const chips = (a) => (a === 'gym' ? `<button class="vw-chip" data-wc="xgywarm">${warmed() ? '🤸 몸이 가벼워요' : '🤸 준비운동'}</button>${gy().thirst ? '<button class="vw-chip" data-wc="xgywater">💧 물 마실 시간</button>' : ''}` : '');
  function chipTap(k) {
    if (k === 'xgywarm') { C.sfx('tap'); if (warmed()) C.tell(SAY.warmLight, COACH.name); else warmup(); return true; }
    if (k === 'xgywater') { C.sfx('tap'); waterSheet(); return true; }
    return false;
  }
  const sig = () => { const s = C.T().gy || {}; return `${s.task ? s.task.done : ''}${s.medals || 0}${s.warm === C.today() ? 'w' : ''}${s.thirst ? 't' : ''}`; };
  function parentHtml() {
    const s = gy(), b = best();
    return `<section><h3>운동센터</h3><dl class="vp-facts"><div><dt>운동한 날</dt><dd>${s.days || 0}일 · 운동 메달 ${s.medals || 0}개</dd></div><div><dt>오늘의 운동</dt><dd>${GAMES[s.task.g][2]} · ${s.task.done ? '다 함' : '아직'}</dd></div><div><dt>친구와 한 놀이</dt><dd>${NEWG.filter((k) => s.n[k]).map((k) => `${GAMES[k][0]} ${s.n[k]}번`).join(' · ') || '아직 없음'}</dd></div><div><dt>내 최고 기록</dt><dd>${['hoop', 'run', 'tug'].filter((k) => b[k] != null).map((k) => `${GAMES[k][0]} ${fmt(k, b[k])}`).join(' · ') || '아직 없음'}</dd></div><div><dt>생활 습관</dt><dd>준비운동 ${s.wn || 0}일 · 물 마시기 ${s.water || 0}번 · 땀 닦고 옷 갈아입기 ${s.sweat || 0}번 · 운동복 ${ownsSuit() ? `있음(갈아입은 날 ${s.wear || 0}번)` : '없음'}</dd></div></dl>
      <p class="vp-note">운동센터에는 볼링 · 탁구 · 승부차기와, 친구 다섯과 같이 하는 농구 자유투 · 50m 달리기 · 줄다리기가 있습니다. 곰 코치님이 날마다 오늘의 운동 하나를 내주고 다 하면 운동 메달(별과 상관없는 기념)을 줍니다. 토요일은 마을 운동회로, 세 놀이에서 내 기록을 넘기면 메달입니다. 다른 아이와 견주는 순위는 없고 기록판은 '어제의 나'의 기록만 붙입니다. 별은 놀이마다 하루 첫 판에만 줍니다(다른 놀이와 같은 규칙). 생활 습관(하루 첫 준비운동, 운동 두 가지마다 물 마시기, 운동복을 입었으면 나갈 때 땀 닦고 갈아입기)은 점수와 상관없이 기록만 합니다. 운동복은 옷장의 옷 한 가지(별 250개)로, 사진 캐릭터는 살 때 그 옷을 입은 그림을 한 번 그립니다.</p></section>`;
  }
  function lines() { return Object.values(SAY).concat(Object.values(GAMES).map((g) => g[2]), MOVES.map((m) => m[1]), ['다시 봐요!']); }
  function palLines() { const out = []; Object.keys(FSAY).forEach((k) => Object.keys(FSAY[k]).forEach((f) => out.push([f, FSAY[k][f]]))); return out; }
  function init(c) { C = c; }
  (window.VillageExt = window.VillageExt || []).push({ key: 'gym', init, areas, START, NAMES, ICONS, areaEnts, patchArea, patchEnts, areaOf, route, arrived, enter, mapSpots, chips, chipTap, sig, parentHtml, lines, palLines });
  window.Gym = { _hoop: { HP, ideal: hoopIdeal, goes: hoopGoes, aim: hoopAim }, hoop, run, tug, warmup, water: waterSheet, locker: lockerSheet, leave, SAY, FSAY, GAMES, MOVES, coach: coachSheet, board: boardSheet, meetCheck, data: () => gy() };
})();
