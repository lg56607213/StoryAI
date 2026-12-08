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
    hoopTip: '단추를 꾹 누르면 힘이 차요. 초록 구역에서 손을 떼요!', hoopIn: '골인! 멋져요!', hoopRim: '림을 맞고 들어갔어요!', hoopMiss: '아쉽다! 조금 빗나갔어요.', hoopFriends: '이번엔 친구들 차례예요. 응원해 줘요!',
    runReady: '제자리에… 준비…', runGo: '땅!', runTip: '표시가 초록 구역에 올 때 달려! 를 눌러요. 박자를 맞추면 더 빨라요!', runStumble: '어이쿠, 발이 꼬였어요. 다시 박자를 맞춰요!', runGoal: '골인! 50m를 다 달렸어요!', runAll: '다 같이 골인! 모두 끝까지 달렸어요!',
    tugTip: '표시가 초록 구역에 올 때 당겨요! 를 눌러요. 친구들과 박자를 맞추면 힘이 세져요!', tugWin: '영차! 줄을 우리 쪽으로 끌어왔어요!', tugLose: '저쪽이 끌어갔어요. 그래도 끝까지 힘을 모았어요!', tugDraw: '시간 끝! 비겼어요. 둘 다 힘이 세네요!', tugPull: '영차! 영차!',
    medal: '운동 메달을 받았어요!', newBest: '내 기록을 넘었어요!',
  };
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
    C.api.persist();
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
      <div class="gy-list">${Object.keys(GAMES).map((k) => `<button class="gy-row${t.g === k && !meet ? ' hot' : ''}${meet && NEWG.includes(k) ? ' hot' : ''}" data-gy="${k}"><i>${GAMES[k][1]}</i><b>${GAMES[k][0]}</b><em>${b[k] != null ? `내 기록 ${fmt(k, b[k])}` : played(k) ? '오늘 했어요' : '아직'}${meet && s.meet.wk === C.weekKey() && s.meet.got.includes(k) ? ' · 🏅' : ''}</em></button>`).join('')}</div>
      <p class="vl-sub">운동 메달 ${s.medals || 0}개 · 친구와 순위를 매기지 않아요. 어제의 나와 겨뤄요.</p>`, (e) => {
      const r = e.target.closest('[data-gy]'); if (!r) return;
      C.sfx('good'); C.closeOverlay(); start(r.dataset.gy);
    });
    C.later(300, () => C.say(meet ? SAY.coachMeet : t.done ? SAY.coachDone : `${SAY.coachTask} ${g[2]}.`));
  }
  function boardSheet() {
    const b = best(), rows = ['hoop', 'run', 'tug', 'swing2', 'longjump', 'bowl', 'pong', 'kick'].map((k) => [k, (GAMES[k] || { hoop: 0 }[k]) ? GAMES[k] : k === 'swing2' ? ['그네 높이', '🪢'] : ['멀리뛰기', '🦘'], b[k]]).filter((r) => r[2] != null);
    C.overlay(`<h2>📋 내 기록판</h2>${rows.length ? `<div class="gy-list">${rows.map((r) => `<div class="gy-row"><i>${r[1][1]}</i><b>${r[1][0]}</b><em>${fmt(r[0], r[2])}</em></div>`).join('')}</div>` : `<p>${SAY.noRec}</p>`}<p class="vl-sub">${SAY.board}</p><button class="big-btn go" data-x>좋아요!</button>`);
    C.say(rows.length ? SAY.board : SAY.noRec);
  }
  function start(g) {
    if (g === 'hoop') return hoop();
    if (g === 'run') return run();
    if (g === 'tug') return tug();
    if (window.Play && window.Play.open) window.Play.open(g, () => C.api.go('town'));
  }

  // ── 1. 농구 자유투 ─────────────────────────────────────────
  // 단추를 누르고 있으면 힘이 찼다 빠졌다 한다. 초록 구역(딱 좋은 힘)에서 손을 떼면 골. 조금 빗나가면 림을 맞고 들어간다.
  function hoop() {
    K().play({ id: 'hoop', name: '농구 자유투', icon: '🏀', bg: '#f3dda8', steps: ['단추를 꾹 누르면 힘이 찼다가 빠져요', '초록 구역에서 손을 떼면 슛! 다섯 번 던져요', '친구들도 차례로 던져요. 몇 골 넣었는지 봐요'], run: (S) => {
      const ORDER = ['me'].concat(S.friends.slice(0, 2));
      const st = { shooter: 'me', n: 0, goals: 0, power: 0, hold: false, dir: 1, ball: null, res: {}, stage: 'me', net: 0 }; S.dbg = st;
      const zone = [0.58, 0.78], RIM = { x: 1010, y: 250 }, FROM = { x: 330, y: 540 };
      S.turns(ORDER, 'me', { me: '0골' }); S.tip(SAY.hoopTip);
      const btn = S.hold('🏀 꾹 누르고 슛', { down: () => { if (st.stage !== 'me' || st.ball || st.n >= 5) return; st.hold = true; st.power = 0; st.dir = 1; if (!st.n) S.tip(null); }, up: () => { if (!st.hold) return; st.hold = false; shoot('me', st.power); } });
      void btn;
      function shoot(who, p) {
        const j = K().judge(p, zone), c = (zone[0] + zone[1]) / 2, dx = (p - c) * 1400; // 힘이 셀수록 멀리
        const tx = RIM.x + dx, scored = j > 0;
        st.ball = { who, t: 0, dur: 1.1, x0: FROM.x, y0: FROM.y - 120, x1: tx, y1: RIM.y + (j === 1 ? -6 : 0), j, done: false };
        C.sfx('pop');
        S.later(1100, () => {
          if (!S.alive) return;
          if (scored) { st.net = S.t; C.sfx(j === 2 ? 'good' : 'letter'); K().flash(S, j === 2 ? '골인!' : '림 맞고 골인!', '#ff8a3d'); K().burst(S, RIM.x, RIM.y, 12, ['#ffd54a', '#fff', '#ff8a3d']); }
          else { C.sfx('nope'); K().flash(S, '아쉽다!', '#9b876f'); }
          if (who === 'me') { st.n++; if (scored) st.goals++; S.turns(ORDER, 'me', Object.assign({ me: `${st.goals}골` }, st.res)); if (scored && st.goals === 3) S.say(S.friends[0], K().pal(S.friends[0]).cheer[1]); }
          else { st.res[who] = `${(st.res[who] ? +st.res[who].replace('골', '') : 0) + (scored ? 1 : 0)}골`; S.turns(ORDER, who, Object.assign({ me: `${st.goals}골` }, st.res)); }
          st.ball = null;
          if (who === 'me' && st.n >= 5) { S.bar(''); S.later(900, friendsTurn); }
        });
      }
      async function friendsTurn() {
        st.stage = 'fr'; S.narr(SAY.hoopFriends);
        for (let i = 1; i < ORDER.length && S.alive; i++) {
          const f = ORDER[i]; st.shooter = f; st.res[f] = '0골'; S.turns(ORDER, f, Object.assign({ me: `${st.goals}골` }, st.res));
          await S.wait(500); S.say(f, fs('hoopMine', f)); await S.wait(1600);
          for (let n = 0; n < 3 && S.alive; n++) { const sk = K().skillOf(f, n + i * 3), c = (zone[0] + zone[1]) / 2, p = clamp(c + (0.5 - sk) * 0.5 * (n % 2 ? 1 : -1), 0.3, 0.95); shoot(f, p); await S.wait(1900); }
          if (!S.alive) return;
          S.say(f, +st.res[f].replace('골', '') >= 2 ? K().pal(f).win : K().pal(f).lose); await S.wait(1500);
        }
        if (!S.alive) return;
        st.shooter = 'me'; S.turns(ORDER, null, Object.assign({ me: `${st.goals}골` }, st.res));
        taskDone('hoop');
        K().result(S, { icon: '🏀', title: `${st.goals}골 넣었어요!`, sub: st.goals >= 3 ? '자유투 선수 같아요!' : '한 골 한 골 던질 때마다 늘어요', say: st.goals >= 3 ? SAY.hoopIn : SAY.hoopMiss, record: { key: 'hoop', val: st.goals, unit: '골' }, friends: ORDER.slice(1),
          scene: `${ORDER.slice(1).map((f) => K().pal(f).name).join(', ')}${K().josa(K().pal(ORDER[ORDER.length - 1]).name, '과', '와')} 운동센터에서 농구 자유투를 했어요. 다섯 번 던져서 ${st.goals}골을 넣었어요!`, again: () => hoop() });
      }
      S.stage({
        update(dt) {
          if (st.hold) { st.power += dt * st.dir * 0.9; if (st.power >= 1) { st.power = 1; st.dir = -1; } if (st.power <= 0) { st.power = 0; st.dir = 1; } }
          if (st.ball) st.ball.t = Math.min(st.ball.dur, st.ball.t + dt);
        },
        draw(ctx) {
          // 체육관 바닥과 벽
          ctx.fillStyle = '#dff1fb'; ctx.fillRect(0, 0, VW, 400); ctx.fillStyle = '#e9d9a8'; ctx.fillRect(0, 400, VW, VH - 400); ctx.fillStyle = 'rgba(160,120,60,.12)'; for (let x = 0; x < VW; x += 80) ctx.fillRect(x, 400, 2, VH - 400);
          ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(RIM.x, 560, 190, PI, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(FROM.x, 560); ctx.lineTo(FROM.x, 600); ctx.stroke();
          // 골대: 기둥 · 백보드 · 림 · 그물
          ctx.fillStyle = '#7b8aa3'; ctx.fillRect(RIM.x + 120, 240, 16, 320); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2f3b6e'; ctx.lineWidth = 6; K().rr(ctx, RIM.x + 40, 150, 100, 150, 8); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#ff5a4e'; ctx.strokeRect(RIM.x + 56, 215, 60, 50);
          ctx.strokeStyle = '#ff5a4e'; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(RIM.x, RIM.y, 46, 12, 0, 0, TAU); ctx.stroke();
          const sw = S.t - st.net < 0.5 ? Math.sin((S.t - st.net) * 30) * 6 : 0; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 3; for (let i = 0; i < 7; i++) { const x = RIM.x - 42 + i * 14; ctx.beginPath(); ctx.moveTo(x, RIM.y + 6); ctx.lineTo(RIM.x - 24 + i * 8 + sw, RIM.y + 70); ctx.stroke(); }
          // 던지는 사람
          const who = st.ball ? st.ball.who : st.shooter, im = who === 'me' ? K().heroImg() : K().palImg(who);
          K().shadow(ctx, FROM.x, FROM.y, 44); K().draw(ctx, im, FROM.x, FROM.y - (st.hold ? Math.sin(S.t * 14) * 4 : 0), 170, { emoji: who === 'me' ? '🧒' : '🐥' });
          // 응원하는 친구들
          ORDER.slice(1).concat(S.friends.slice(2, 4)).forEach((f, i) => { if (f === who) return; const x = 120 + i * 80, y = 640; K().draw(ctx, K().palImg(f), x, y - (Math.sin(S.t * 5 + i) > 0.7 ? 6 : 0), 100, { emoji: '🐥' }); });
          if (K().artImg('npc_coach')) K().draw(ctx, K().artImg('npc_coach'), 640, 660, 140); else K().draw(ctx, null, 640, 660, 120, { emoji: '🐻' });
          // 공
          if (st.ball) { const b = st.ball, k = b.t / b.dur, x = b.x0 + (b.x1 - b.x0) * k, y = b.y0 + (b.y1 - b.y0) * k - Math.sin(k * PI) * 300; ctx.fillStyle = '#ff8a3d'; ctx.strokeStyle = '#8a3a10'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 22, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x + 22, y); ctx.moveTo(x, y - 22); ctx.lineTo(x, y + 22); ctx.stroke(); }
          else if (who === 'me') { ctx.fillStyle = '#ff8a3d'; ctx.beginPath(); ctx.arc(FROM.x + 40, FROM.y - 120, 22, 0, TAU); ctx.fill(); }
          if (st.stage === 'me' && st.n < 5) K().powerBar(ctx, 340, 560, 600, 36, st.power, { zone, label: `슛 ${st.n + 1}/5 · 초록 구역에서 손을 떼요` });
          K().drawFlash(ctx, S); K().drawParts(ctx, S, 1 / 60);
        },
      });
    } });
  }

  // ── 2. 50m 달리기 ─────────────────────────────────────────
  // 표시가 초록 구역에 올 때 '달려!' 를 누르면 빨라진다. 친구 넷도 같이 달린다(성격만큼). 기록은 초(어제의 나와 견준다). 등수는 매기지 않는다
  function run() {
    K().play({ id: 'run', name: '50m 달리기', icon: '🏃‍♀️', bg: '#f3dda8', steps: ['제자리에, 준비, 땅! 소리에 출발해요', '표시가 초록 구역에 올 때 달려! 를 눌러요. 박자를 맞추면 더 빨라요', '친구 넷도 같이 달려요. 다 같이 골인하면 끝!'], run: (S) => {
      const pals = S.friends.slice(0, 4), lanes = { me: 500 }; pals.forEach((f, i) => { lanes[f] = [380, 440, 560, 620][i]; });
      const st = { phase: 'ready', t: 0, x: { me: 120 }, v: 0, ph: 0, taps: 0, good: 0, fin: {}, time: 0, stumble: 0 }; pals.forEach((f) => { st.x[f] = 120; }); S.dbg = st;
      const START = 120, GOAL = 1150, zone = [0.4, 0.62], PERIOD = 1.1;
      const pos = () => st.ph % 1;
      S.turns(['me'].concat(pals), 'me');
      S.tip(SAY.runReady, { silent: true }); C.say(SAY.runReady);
      S.later(2600, () => { if (!S.alive) return; st.phase = 'run'; S.tip(SAY.runGo, { silent: true }); C.sfx('win'); C.say(SAY.runGo); S.later(1200, () => S.tip(SAY.runTip, { silent: true })); S.button('🏃 달려!', tap); pals.forEach((f, i) => S.later(300 + i * 500, () => S.say(f, fs('runMine', f), { ms: 1500 }))); });
      function tap() {
        if (st.phase !== 'run' || st.fin.me) return;
        const j = K().judge(pos(), zone); st.taps++;
        // 박자가 맞으면 쑥, 안 맞아도 조금은 간다. 너무 빨리 마구 누르면(0.18초 안에 또) 발이 꼬인다
        const fast = st.lastTap != null && st.time - st.lastTap < 0.18; st.lastTap = st.time;
        if (fast) { st.v = Math.max(40, st.v - 60); st.stumble = 0.5; C.sfx('nope'); K().flash(S, '어이쿠!', '#9b876f'); if (!st.told) { st.told = 1; S.tip(SAY.runStumble, { silent: true }); } }
        else if (j === 2) { st.v = Math.min(st.v + 130, 320); st.good++; C.sfx('good'); K().flash(S, '딱 좋아!', '#ff8a3d'); }
        else if (j === 1) { st.v = Math.min(st.v + 85, 320); C.sfx('pop'); K().flash(S, '좋아!', '#3f9142'); }
        else { st.v = Math.min(st.v + 25, 320); C.sfx('tap'); K().flash(S, '아쉬워', '#9b876f'); }
        if (st.taps === 2) S.tip(null);
      }
      function finish() {
        const secs = Math.round(st.time * 10) / 10;
        taskDone('run');
        K().result(S, { icon: '🏃‍♀️', title: `50m를 ${secs}초에 달렸어요!`, sub: `딱 좋아 ${st.good}번 · 친구 넷과 다 같이 골인`, say: SAY.runAll, record: { key: 'run', val: secs, unit: '초', lower: true }, friends: pals,
          scene: `${pals.map((f) => K().pal(f).name).join(', ')}${K().josa(K().pal(pals[pals.length - 1]).name, '과', '와')} 50m 달리기를 했어요. 박자를 맞춰 달려서 ${secs}초에 골인했어요!`, again: () => run() });
      }
      S.stage({
        update(dt) {
          if (st.phase !== 'run') return;
          st.ph += dt / PERIOD;
          if (!st.fin.me) {
            st.time += dt; st.stumble = Math.max(0, st.stumble - dt);
            st.v = Math.max(60, st.v - dt * 80); st.x.me += (st.stumble ? st.v * 0.3 : st.v) * dt; // 박자를 맞추면 6초쯤, 마구 누르면 느리다
            if (st.x.me >= GOAL) { st.x.me = GOAL; st.fin.me = st.time; C.sfx('win'); S.bar(''); S.tip(SAY.runGoal); K().burst(S, GOAL, 500, 14); }
            if (st.time > 40 && !st.fin.me) { st.x.me = GOAL; st.fin.me = st.time; S.bar(''); } // 손을 놓고 있어도 끝난다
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
          if (st.phase === 'run' && !st.fin.me) K().timingBar(ctx, 340, 560 + 40, 600, pos(), zone, '초록 구역에서 달려!');
          K().drawFlash(ctx, S); K().drawParts(ctx, S, 1 / 60);
        },
        down() { tap(); },
      });
    } });
  }

  // ── 3. 줄다리기 ───────────────────────────────────────────
  // 우리 편: 나 + 친구 둘. 저쪽 편: 친구 둘 + 곰 코치님. 초록 구역에서 '당겨요!' 를 누르면 세게 당긴다. 줄 가운데 표시가 우리 쪽 선을 넘으면 이긴다. 져도 손해는 없다
  function tug() {
    K().play({ id: 'tug', name: '줄다리기', icon: '🪢', bg: '#a6db7f', steps: ['우리 편은 나와 친구 둘, 저쪽은 친구 둘과 곰 코치님이에요', '표시가 초록 구역에 올 때 당겨요! 를 눌러요', '줄 가운데 리본이 우리 쪽 선을 넘으면 이겨요!'], run: (S) => {
      const mine = S.friends.slice(0, 2), other = S.friends.slice(2, 4);
      const st = { off: 0, ph: 0, good: 0, taps: 0, t: 0, limit: 30, over: false, pull: 0, started: false }; S.dbg = st;
      const zone = [0.45, 0.68], PERIOD = 1.0, pos = () => st.ph % 1;
      S.turns(['me'].concat(mine).concat(other), 'me'); S.tip(SAY.tugTip);
      S.later(1200, () => { st.started = true; S.button('🪢 당겨요!', tap); mine.forEach((f, i) => S.later(400 + i * 900, () => S.say(f, fs('tugMine', f), { ms: 1300 }))); S.later(2600, () => S.say(other[0], fs('tugOther', other[0]), { ms: 1300 })); });
      function tap() {
        if (!st.started || st.over) return;
        const j = K().judge(pos(), zone); st.taps++;
        if (j === 2) { st.off -= 0.12; st.good++; st.pull = 0.3; C.sfx('good'); K().flash(S, '영차!', '#ff8a3d'); }
        else if (j === 1) { st.off -= 0.07; st.pull = 0.3; C.sfx('pop'); K().flash(S, '좋아!', '#3f9142'); }
        else { st.off -= 0.03; C.sfx('tap'); K().flash(S, '아쉬워', '#9b876f'); }
        if (st.taps === 1) S.tip(null);
        if (st.good === 3) S.say(mine[0], K().pal(mine[0]).cheer[1], { ms: 1400 });
      }
      function end(res) {
        st.over = true; S.bar(''); C.sfx(res === 'win' ? 'win' : 'pop');
        const t = res === 'win' ? SAY.tugWin : res === 'lose' ? SAY.tugLose : SAY.tugDraw; S.tip(t);
        taskDone('tug');
        S.later(2000, () => K().result(S, { icon: '🪢', title: res === 'win' ? '영차! 우리 편이 끌어왔어요!' : res === 'lose' ? '저쪽이 셌어요! 그래도 힘을 모았어요' : '비겼어요! 둘 다 힘이 세요', sub: `딱 좋아 ${st.good}번 · 친구들과 박자를 맞췄어요`, say: t, record: { key: 'tug', val: st.good, unit: '번' }, friends: mine.concat(other),
          scene: `${mine.map((f) => K().pal(f).name).join(', ')}${K().josa(K().pal(mine[1]).name, '과', '와')} 한편이 되어 줄다리기를 했어요. 저쪽은 ${other.map((f) => K().pal(f).name).join(', ')}${K().josa(K().pal(other[1]).name, '과', '와')} 곰 코치님이었어요. ${res === 'win' ? '영차영차 당겨서 우리 편이 이겼어요!' : res === 'lose' ? '졌지만 끝까지 힘을 모았어요!' : '비겼지만 정말 신났어요!'}`, again: () => tug() }));
      }
      S.stage({
        update(dt) {
          if (!st.started || st.over) return;
          st.ph += dt / PERIOD; st.t += dt; st.pull = Math.max(0, st.pull - dt);
          const sk = (K().skillOf(other[0], 0) + K().skillOf(other[1], 1)) / 2, my = (K().skillOf(mine[0], 2) + K().skillOf(mine[1], 3)) / 2;
          st.off += dt * (0.055 + sk * 0.035 - my * 0.03); // 저쪽이 조금씩 당긴다 · 우리 편 친구들도 거든다. 박자를 맞추면 20초쯤에 이긴다
          if (st.off <= -1) end('win'); else if (st.off >= 1) end('lose'); else if (st.t >= st.limit) end('draw');
        },
        draw(ctx) {
          K().sky(ctx, { horizon: 430 });
          // 가운데 선과 양쪽 선
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; [340, 640, 940].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, 440); ctx.lineTo(x, 620); ctx.stroke(); });
          K().text(ctx, '우리 편', 340, 420, 20, '#4a3826', 'center', 'rgba(255,255,255,.9)'); K().text(ctx, '저쪽 편', 940, 420, 20, '#4a3826', 'center', 'rgba(255,255,255,.9)');
          const cx = 640 + st.off * 300, lean = st.pull ? 10 : 0;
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
          if (st.started && !st.over) { K().text(ctx, `⏱️ ${Math.max(0, Math.ceil(st.limit - st.t))}`, 1180, 70, 28, '#4a3826', 'center', 'rgba(255,255,255,.9)'); K().timingBar(ctx, 340, 640 + 20, 600, pos(), zone, '초록 구역에서 당겨요!'); }
          K().drawFlash(ctx, S); K().drawParts(ctx, S, 1 / 60);
        },
        down() { tap(); },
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
    out.push(C.art(COACH.art, 330, 640, 190, { id: 'gy_coach', name: COACH.name, emoji: COACH.emoji, col: { r: 24 }, badge: t.done ? null : '🏅', label: '🐻 코치님께 가기', act: () => { C.sfx('good'); coachSheet(); } }));
    out.push({ id: 'gy_door', x: 800, y: RH - 20, h: 60, w: 60, emoji: '🚪', name: '나가는 문', nameSize: 16, noShadow: 1, reach: 120, to: 'village', label: '🚪 밖으로 나가기', act: () => C.travel('village', [2600, 560]) });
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
  function arrived() { if (C.errand()) return; const s = gy(); C.tell(s.task.done ? SAY.hiDone : SAY.hi); enter('gym'); }
  function enter(a) { if (a !== 'gym' || !window.Places) return; const inv = window.Places.invite(); if (inv.p === 'gym' && !inv.done && ST[inv.g]) C.later(2600, () => { const e = C.W().ent(`gy_${inv.g}`); if (e) C.W().float(e.x, e.y - 160, `${K().pal(inv.f).name}: 여기야!`, '#fff'); }); }
  const mapSpots = (a) => (a === 'gym' ? [['gy_coach', '🐻', '곰 코치님'], ['gy_hoop', '🏀', '농구'], ['gy_run', '🏃‍♀️', '달리기'], ['gy_tug', '🪢', '줄다리기'], ['gy_bowl', '🎳', '볼링'], ['gy_pong', '🏓', '탁구'], ['gy_kick', '⚽', '승부차기']] : a === 'village' ? [['bld_gym', '🏟️', '운동센터']] : []);
  const sig = () => { const s = C.T().gy || {}; return `${s.task ? s.task.done : ''}${s.medals || 0}`; };
  function parentHtml() {
    const s = gy(), b = best();
    return `<section><h3>운동센터</h3><dl class="vp-facts"><div><dt>운동한 날</dt><dd>${s.days || 0}일 · 운동 메달 ${s.medals || 0}개</dd></div><div><dt>오늘의 운동</dt><dd>${GAMES[s.task.g][2]} · ${s.task.done ? '다 함' : '아직'}</dd></div><div><dt>친구와 한 놀이</dt><dd>${NEWG.filter((k) => s.n[k]).map((k) => `${GAMES[k][0]} ${s.n[k]}번`).join(' · ') || '아직 없음'}</dd></div><div><dt>내 최고 기록</dt><dd>${['hoop', 'run', 'tug'].filter((k) => b[k] != null).map((k) => `${GAMES[k][0]} ${fmt(k, b[k])}`).join(' · ') || '아직 없음'}</dd></div></dl>
      <p class="vp-note">운동센터에는 볼링 · 탁구 · 승부차기와, 친구 다섯과 같이 하는 농구 자유투 · 50m 달리기 · 줄다리기가 있습니다. 곰 코치님이 날마다 오늘의 운동 하나를 내주고 다 하면 운동 메달(별과 상관없는 기념)을 줍니다. 토요일은 마을 운동회로, 세 놀이에서 내 기록을 넘기면 메달입니다. 다른 아이와 견주는 순위는 없고 기록판은 '어제의 나'의 기록만 붙입니다. 별은 놀이마다 하루 첫 판에만 줍니다(다른 놀이와 같은 규칙).</p></section>`;
  }
  function lines() { return Object.values(SAY).concat(Object.values(GAMES).map((g) => g[2])); }
  function palLines() { const out = []; Object.keys(FSAY).forEach((k) => Object.keys(FSAY[k]).forEach((f) => out.push([f, FSAY[k][f]]))); return out; }
  function init(c) { C = c; }
  (window.VillageExt = window.VillageExt || []).push({ key: 'gym', init, areas, START, NAMES, ICONS, areaEnts, patchArea, patchEnts, areaOf, route, arrived, enter, mapSpots, sig, parentHtml, lines, palLines });
  window.Gym = { hoop, run, tug, SAY, FSAY, GAMES, coach: coachSheet, board: boardSheet, meetCheck, data: () => gy() };
})();
