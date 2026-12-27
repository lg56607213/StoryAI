/* 놀이 — 대기실의 세 번째 쪽(기초 공부 · 모험 · 놀이). 손으로 하는 놀이를 모아 둔다: 볼링 · 탁구 · 요리 학원 · 운전 · 낚시 · 과일 받기 · 풍선 터뜨리기 · 승부차기 · 두더지 잡기 · 짝 맞추기 · 색칠하기 · 퍼즐 맞추기 · 미로 찾기 · 숨은 그림 찾기 · 줄넘기 · 자동차 경주.
   놀이는 reg({ id, name, icon, color, desc, note(), start(box) }) 로 하나씩 보탠다 — start 는 그만둘 때 부를 함수를 돌려준다(없어도 된다).
   끝까지 하면 별을 준다 — 놀이마다 하루 한 번, 하루에 네 놀이까지(prize). 하는 말은 SAY 에 모아 두고 성우 녹음으로 읽는다(없으면 기기 TTS). 기록은 save.play 에 둔다.
   window.Play.init(api) · cards() · open(id) · enter() · stop() */
(function () {
  'use strict';
  let api = null;
  const $ = (s, el = document) => el.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const TAU = Math.PI * 2;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b; };
  const rec = () => { const s = api.save(); return s.play || (s.play = {}); };

  // 놀이를 끝까지 하면 받는 별. 같은 놀이만 되풀이해 별을 모으지 못하게 놀이마다 하루 한 번만 준다(요리는 어떤 요리든 그날 처음 완성한 것).
  // 놀이가 늘어도 하루에 받는 별은 그대로 두려고, 하루에 PRIZE_DAY 가지 놀이까지만 준다(5 × 4 = 20개 — 모험 한 판과 같다).
  const PRIZE = 5, PRIZE_DAY = 4, PRIZE_SAY = '별 다섯 개를 받았어요!'; // PRIZE 를 바꾸면 이 말도 고친다
  /** 오늘은 이 놀이로 별을 더 못 받는다(이미 받았거나, 오늘 받을 만큼 다 받았다) */
  const prized = (id) => { const r = rec(), got = r.day === api.today() ? r.got || {} : {}; return !!got[id] || Object.keys(got).length >= PRIZE_DAY; };
  /** 별을 준다. 받은 별 수를 돌려준다(오늘 이미 받았으면 0). 저장은 부른 쪽에서 한다 */
  function prize(id) {
    if (prized(id)) return 0;
    const r = rec(), day = api.today();
    if (r.day !== day) { r.day = day; r.got = {}; }
    r.got[id] = 1;
    api.save().stars += PRIZE;
    return PRIZE;
  }
  const prizeHtml = (n) => (n ? `<p class="play-prize">⭐ 별 ${n}개를 받았어요!</p>` : '<p class="play-prize got">오늘 별은 벌써 받았어요. 내일 또 받아요!</p>');

  // ── 말 ────────────────────────────────────────────────────
  /** 마디를 이어서 말한다. 마디마다 성우 녹음이 있으면 그것을, 없으면 기기 TTS 로 읽는다(game.js 의 speakParts) */
  function say(...parts) { api.speak(parts.filter(Boolean)); }
  const bare = (t) => t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  // 놀이에서 소리 내어 하는 말. lines() 가 성우 대사 목록(tools/dump_lines.js)으로 내보내니, 말을 새로 만들면 여기에 두고 lines() 에도 넣는다.
  // 녹음은 글자 하나까지 같아야 찾으므로 이름처럼 바뀌는 것은 넣지 않는다(탁구 상대는 '단짝'이나 '초코'로 읽는다).
  // 성우가 숫자를 '일 개'로 읽지 않게, 소리 내는 말은 '한 개'처럼 글자로 적는다(화면 글은 숫자 그대로)
  const cnt = (n) => (n === 20 ? '스무' : ['', '열', '스물', '서른', '마흔', '쉰'][Math.floor(n / 10)] + ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'][n % 10]);
  const SAY = {
    timeUp: '시간이 다 됐어요!',
    fishHow: '배를 손가락으로 옮기고 손을 떼면 낚싯바늘이 내려가요.<br>물고기를 많이 낚아 봐요!', fishGot: '낚았다!', fishMiss: '놓쳤어요!', fishJunk: '어, 장화예요!', fishEnd: '낚시가 끝났어요!',
    fruitHow: '바구니를 손가락으로 옮겨 떨어지는 과일을 받아요.<br>벌레는 피해요!', fruitGo: '과일이 떨어져요! 바구니로 받아요.', fruitBug: '으악, 벌레예요!', fruitEnd: '과일을 가득 담았어요!',
    balloonHow: '말하는 색깔의 풍선만 톡톡 터뜨려요.<br>다른 색 풍선은 누르지 않아요.', balloonAsk: (h) => `${h.n} 풍선을 터뜨려요!`, balloonNo: '그 색이 아니에요.', balloonEnd: '풍선을 모두 터뜨렸어요!',
    kickHow: '공을 골대 쪽으로 쭉 밀어서 차요.<br>골키퍼를 피해 다섯 번 차요.', kickGoal: '골인!', kickSaved: '막혔어요!', kickOut: '빗나갔어요!', kickEnd: '승부차기가 끝났어요!',
    moleHow: '쏙 올라오는 두더지를 톡 눌러요.<br>갈수록 빨라져요!', moleGo: '두더지가 올라와요! 톡 눌러요.', moleEnd: '두더지 잡기가 끝났어요!',
    pairHow: '카드를 두 장씩 뒤집어 같은 그림을 찾아요.', pairGot: '짝을 찾았어요!', pairEnd: '짝을 모두 찾았어요!',
    colorHow: '색을 고르고 그림을 톡 눌러 칠해요.', colorEnd: '예쁘게 다 칠했어요!',
    puzzleHow: '조각을 손가락으로 끌어다 제자리에 놓아요.<br>그림을 맞춰 봐요!', puzzleEnd: '퍼즐을 다 맞췄어요!',
    mazeHow: '손가락으로 길을 따라가 집까지 가요.', mazeNext: '다음 미로예요!', mazeEnd: '미로를 모두 빠져나왔어요!',
    findHow: '위에 나온 그림을 찾아 톡 눌러요.', findGot: '찾았다!', findEnd: '숨은 그림을 다 찾았어요!',
    ropeHow: '줄이 발밑에 올 때 화면을 톡 눌러 뛰어요.<br>세 번 걸리면 끝나요.', ropeTrip: '걸렸어요!', ropeEnd: '줄넘기가 끝났어요!',
    raceHow: '손가락으로 길을 따라 빙글빙글 돌려요.<br>세 바퀴를 먼저 돌아요!', raceGo: '출발!', raceWin: '일 등이에요!', raceEnd: '경주가 끝났어요!',
    bowlHow: '공을 손가락으로 잡고 앞으로 쭉 밀어요.<br>똑바로 밀어야 도랑에 안 빠져요. 모두 다섯 회 굴려요.',
    pins: (n) => (n ? `${n}개!` : '아쉬워요!'), strike: '스트라이크!', spare: '스페어!', gutter: '도랑에 빠졌어요!',
    bowlEnd: (n) => `핀 ${n}개를 쓰러뜨렸어요!`,
    pinsSay: (n) => (n ? `${cnt(n)} 개!` : '아쉬워요!'), bowlEndSay: (n) => (n ? `핀 ${cnt(n)} 개를 쓰러뜨렸어요!` : '아쉬워요! 다음에는 꼭 쓰러뜨려 봐요.'),
    pongHow: (n, pts = '5점') => `손가락을 위아래로 움직여 공을 받아쳐요.<br>${n}보다 먼저 ${pts}을 내면 이겨요.`,
    point: '한 점!', oppPoint: (n) => `${n} 한 점!`, win: '이겼어요!', lose: (n) => `${n}${josa(n, '이', '가')} 이겼어요. 한 판 더 해 볼까요?`,
    cookAsk: '요리 학원이에요. 무엇을 만들고 싶어요?', step: (i, s) => `${ORD[i]}, ${s.say}.`,
    turn: (k) => `지금은 ${ING[k].n} 차례예요.`, dish: (d) => `${d.name} 완성! 맛있겠다!`,
    driveHow: '손가락으로 차를 위아래로 움직여요.<br>[속도] 를 누르면 달리고, 빨간불에는 [브레이크]!',
    driveHowSay: '손가락으로 차를 위아래로 움직여요. 속도를 누르면 달리고, 빨간불에는 브레이크!',
    go: '출발! 카페까지 안전하게 가요.', police: '삐뽀삐뽀! 빨간불에는 멈춰야 해요. 벌점 십 점!', arrive: '카페에 도착했어요!', arriveSafe: '카페에 도착! 안전 운전 왕이에요!',
    yellow: '노란불이에요. 천천히!', red: '빨간불! 멈춰요!', green: '초록불! 출발!', greenGo: '초록불이에요. 이제 출발!',
  };
  const OPP_SAY = ['단짝', '초코'];
  function lines() {
    const out = [PRIZE_SAY, bare(SAY.bowlHow), SAY.strike, SAY.spare, SAY.gutter, SAY.point, SAY.win, SAY.cookAsk, ...Object.values(COOKHOW),
      SAY.driveHowSay, SAY.go, SAY.police, SAY.arrive, SAY.arriveSafe, SAY.yellow, SAY.red, SAY.green, SAY.greenGo];
    out.push(SAY.timeUp, bare(SAY.fishHow), SAY.fishGot, SAY.fishMiss, SAY.fishJunk, SAY.fishEnd, bare(SAY.fruitHow), SAY.fruitGo, SAY.fruitBug, SAY.fruitEnd,
      bare(SAY.balloonHow), SAY.balloonNo, SAY.balloonEnd, ...HUES.map(SAY.balloonAsk), bare(SAY.kickHow), SAY.kickGoal, SAY.kickSaved, SAY.kickOut, SAY.kickEnd,
      bare(SAY.moleHow), SAY.moleGo, SAY.moleEnd, bare(SAY.pairHow), SAY.pairGot, SAY.pairEnd);
    out.push(SAY.colorHow, SAY.colorEnd, bare(SAY.puzzleHow), SAY.puzzleEnd, SAY.mazeHow, SAY.mazeNext, SAY.mazeEnd, SAY.findHow, SAY.findGot, SAY.findEnd,
      bare(SAY.ropeHow), SAY.ropeTrip, SAY.ropeEnd, bare(SAY.raceHow), SAY.raceGo, SAY.raceWin, SAY.raceEnd);
    for (let n = 0; n <= 9; n++) out.push(SAY.pinsSay(n));
    for (let n = 0; n <= 50; n++) out.push(SAY.bowlEndSay(n));
    OPP_SAY.forEach((n) => out.push(bare(SAY.pongHow(n, '오 점')), SAY.oppPoint(n), SAY.lose(n)));
    DISHES.forEach((d) => {
      out.push(SAY.dish(d));
      d.steps.forEach((s, i) => {
        out.push(SAY.step(i, s));
        if (s.t !== 'add') return;
        out.push(SAY.turn(s.k));
        const I = Object.assign({}, ING[s.k], s);
        if (!s.auto) out.push(HOW[I.act](I));
      });
    });
    return [...new Set(out)];
  }

  // ── 놀이 목록 · 화면 ───────────────────────────────────────
  const GAMES = {}, ORDER = [];
  const reg = (g) => { GAMES[g.id] = g; ORDER.push(g.id); };
  let cur = '', quit = null, run = 0, onBack = null;
  /** 놀이가 끝나면(다른 화면으로 가면) 저절로 버려지는 타이머 */
  const after = (ms, fn) => { const r = run; setTimeout(() => { if (r === run) fn(); }, ms); };
  const hud = (html) => { const el = $('#playTitle'); el.innerHTML = html; el.hidden = !html; };

  function cards() {
    return ORDER.map((id) => {
      const g = GAMES[id];
      return `<button class="mode-card play-card" data-play="${id}" style="--mc:${g.color}">
        <span class="mc-icon">${g.icon}</span>
        <b>${g.name}</b><small>${g.desc}</small>
        <em>${g.note()}</em>${prized(id) ? '' : `<i class="play-star">⭐ ${PRIZE}</i>`}
      </button>`;
    }).join('');
  }
  let ret = null; // 장소(운동센터·게임월드…)에서 들어왔으면 끝나고 그곳으로 돌아간다
  function open(id, from) {
    if (!GAMES[id]) return;
    cur = id; ret = typeof from === 'function' ? from : null;
    api.go('play');
  }
  /** 놀이를 떠난다: 장소에서 왔으면 그곳으로, 아니면 대기실로 */
  function leave() { const r = ret; ret = null; if (r) r(); else api.go('modes'); }
  function enter() {
    stop();
    const g = GAMES[cur] || GAMES[ORDER[0]], host = $('#playBody');
    const box = document.createElement('div');
    box.className = `play-box pb-${g.id}`;
    host.appendChild(box);
    quit = g.start(box) || null;
  }
  function stop() {
    run++;
    if (quit) quit();
    quit = null; onBack = null;
    if (api) api.hush();
    hud('');
    $('#playBody').innerHTML = '';
  }

  /** 시작하기 전에 어떻게 하는지 알려 주는 쪽지 */
  function intro(box, g, text, go, spoken) {
    const el = document.createElement('div');
    el.className = 'play-intro';
    el.innerHTML = `<div class="pi-card"><span class="pi-icon">${g.icon}</span><h2>${g.name}</h2><p>${text}</p><button class="big-btn go">시작!</button></div>`;
    box.appendChild(el);
    say(bare(spoken || text));
    $('button', el).addEventListener('click', () => { api.S.sfx('good'); api.hush(); el.remove(); go(); });
  }
  /** 끝났을 때: 한 번 더 · 그만하기 */
  function result({ icon, title, sub, again, stars }) {
    // 오늘의 이야기(places.js): 놀이 하나를 끝까지 하면 장면 카드 한 장이 된다
    const pl = window.Places && cur ? window.Places.played(cur, { icon, title: bare(title), stars }) : null;
    api.openModal(`<div class="rays"></div><div class="big-em">${icon}</div><h2>${title}</h2><p class="sub">${sub}</p>${prizeHtml(stars)}${pl && pl.html ? pl.html : ''}
      <div class="play-btns"><button class="big-btn go" data-act="again">한 번 더</button><button class="big-btn ghost" data-act="quit">${ret ? '돌아가기' : '그만하기'}</button></div>`, {
      again: () => { api.closeModal(); again(); },
      quit: () => { api.closeModal(); leave(); },
    });
  }

  // ── 그림판(canvas) 놀이의 뼈대 ─────────────────────────────
  /** g: { layout(v), update(dt), draw(ctx, v), down(p), move(p), up(p), key(code, on) }. 돌려주는 stop() 으로 멈춘다. */
  function stage(box, g) {
    const cv = document.createElement('canvas');
    cv.className = 'play-cv';
    box.insertBefore(cv, box.firstChild);
    const ctx = cv.getContext('2d'), v = { W: 1, H: 1, cv };
    function fit() {
      const d = Math.min(2, window.devicePixelRatio || 1);
      v.W = box.clientWidth || 1; v.H = box.clientHeight || 1;
      cv.width = Math.round(v.W * d); cv.height = Math.round(v.H * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      if (g.layout) g.layout(v);
    }
    const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; };
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ } if (g.down) g.down(pos(e)); });
    cv.addEventListener('pointermove', (e) => { if (g.move) g.move(pos(e), e.buttons > 0 || e.pointerType === 'touch'); });
    const up = (e) => { if (g.up) g.up(pos(e)); };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    const key = (on) => (e) => { if (g.key && /^(Arrow|Space| )/.test(e.key === ' ' ? 'Space' : e.key)) { g.key(e.key === ' ' ? 'Space' : e.key, on); e.preventDefault(); } };
    const kd = key(true), ku = key(false);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('resize', fit);
    let raf = 0, last = 0, dead = false;
    function frame(t) {
      if (dead) return;
      const dt = Math.min(0.034, last ? (t - last) / 1000 : 0.016);
      last = t;
      g.update(dt, v);
      g.draw(ctx, v);
      raf = requestAnimationFrame(frame);
    }
    fit();
    raf = requestAnimationFrame(frame);
    return { v, stop() { dead = true; cancelAnimationFrame(raf); window.removeEventListener('resize', fit); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); } };
  }
  const IMG = {};
  /** 그림판에 그릴 그림. 아직 덜 받았으면 null */
  const img = (src) => {
    if (!src) return null;
    if (!IMG[src]) { IMG[src] = new Image(); IMG[src].src = src; }
    return IMG[src].complete && IMG[src].naturalWidth ? IMG[src] : null;
  };
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  /** 굵은 테두리 글자 (그림판 한가운데에 뜨는 "스트라이크!" 같은 말) */
  function label(ctx, text, x, y, size, color = '#fff', edge = 'rgba(34, 28, 80, .9)') {
    ctx.font = `${size}px Jua, 'Malgun Gothic', sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, size * 0.2); ctx.strokeStyle = edge;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color; ctx.fillText(text, x, y);
  }
  /** 가운데에 톡 튀어나왔다 사라지는 말 */
  function pop(ctx, b, x, y, size) {
    if (!b) return;
    const k = b.t < 0.18 ? b.t / 0.18 : 1, s = 0.6 + 0.4 * k + (b.t < 0.3 ? Math.sin((b.t / 0.3) * Math.PI) * 0.12 : 0);
    ctx.save();
    ctx.globalAlpha = clamp((b.life - b.t) / 0.25, 0, 1);
    label(ctx, b.text, x, y, size * s, b.color || '#fff');
    ctx.restore();
  }

  // ── 볼링 ──────────────────────────────────────────────────
  // 가로로 긴 레인. 왼쪽에서 공을 손가락으로 잡고 앞으로 밀면 굴러가 오른쪽 끝의 핀을 쓰러뜨린다. 비뚤게 밀면 위아래 도랑에 빠져 핀을 못 맞힌다.
  // 한 회에 두 번까지 굴리고(스페어), 모두 5회. 점수는 쓰러뜨린 핀 수(가장 많으면 50).
  reg({
    id: 'bowl', name: '볼링', icon: '🎳', color: '#5b8def', desc: '공을 굴려 핀을 쓰러뜨려요',
    note: () => (rec().bowl ? `최고 ${rec().bowl}개` : '5번 굴려요'),
    start(box) {
      // 길이의 단위는 레인 너비(=1). x 는 레인 오른쪽 끝이 0(왼쪽으로 갈수록 음수), y 는 레인 한가운데가 0.
      const FRAMES = 5, R = 0.1, PR = 0.05, SP = 0.235, MB = 4, VMIN = 1.7, VMAX = 4.6, GW = 0.14; // GW 도랑 너비
      let L = { h: 1, W: 1, cy: 0, len: 3 };
      let frames, fi, ti, pins, ball, state = 'intro', grab = null, banner = null, tRoll = 0, tDead = 0, idle = 9, clock = 0, strikes = 0, spares = 0, knockAt = 0;
      const X = (x) => L.W + x * L.h, Y = (y) => L.cy + y * L.h;
      const foul = () => -L.len * 0.7, home = () => -L.len * 0.87;

      function rack() {
        pins = [];
        for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) pins.push({ x: -0.17 - (3 - r) * SP * 0.866, y: (i - r / 2) * SP, vx: 0, vy: 0, down: false, gone: 0, ang: 0 });
      }
      function newBall() { ball = { x: home(), y: 0, vx: 0, vy: 0, live: true, roll: 0, gut: 0 }; state = 'aim'; grab = null; idle = 0; }
      const total = () => frames.reduce((n, f) => n + (f[0] || 0) + (f[1] || 0), 0);
      const mark = (f, k) => (f[k] == null ? '' : k === 0 ? (f[0] === 10 ? 'X' : f[0] || '-') : f[0] + f[1] === 10 ? '/' : f[1] || '-');
      function board() {
        hud(`<span class="bw-board">${frames.map((f, i) => `<span class="bw-f${i === fi ? ' on' : ''}"><small>${i + 1}회</small><b>${mark(f, 0)}</b><b>${mark(f, 1)}</b></span>`).join('')}<span class="bw-sum"><small>쓰러뜨린 핀</small><b>${total()}</b></span></span>`);
      }
      function reset() {
        frames = Array.from({ length: FRAMES }, () => []);
        fi = 0; ti = 0; strikes = 0; spares = 0; banner = null;
        rack(); newBall(); board();
      }

      function knock(p) {
        if (p.down) return;
        p.down = true;
        p.ang = Math.atan2(p.vy, p.vx || 0.01);
        if (clock - knockAt > 0.05) { knockAt = clock; api.S.sfx('pop'); }
      }
      function step(dt) {
        if (ball.live) {
          if (ball.vx < 0.9) ball.vx += 1.2 * dt; // 레인이 살짝 기울어 있어 공은 끝까지 굴러간다
          ball.x += ball.vx * dt; ball.y += ball.vy * dt;
          ball.roll += Math.hypot(ball.vx, ball.vy) * dt / R;
          if (ball.gut) ball.y += (ball.gut * (0.5 + GW / 2) - ball.y) * Math.min(1, dt * 14);
          else if (Math.abs(ball.y) > 0.5 - R * 0.3) { ball.gut = Math.sign(ball.y); ball.vy = 0; api.S.sfx('step'); } // 도랑에 빠졌다
          if (ball.x > R + 0.12) ball.live = false; // 끝으로 빠졌다
        }
        for (const p of pins) {
          if (p.vx || p.vy) {
            p.x += p.vx * dt; p.y += p.vy * dt;
            const f = Math.exp(-2.4 * dt); p.vx *= f; p.vy *= f;
            if (Math.hypot(p.vx, p.vy) < 0.03) { p.vx = 0; p.vy = 0; }
            if (Math.abs(p.y) > 0.5 - PR) { p.y = Math.sign(p.y) * (0.5 - PR); p.vy *= -0.6; }
            if (p.x > 0.06) { knock(p); if (p.x > 0.2) { p.vx = 0; p.vy = 0; } } // 뒤로 넘어가 떨어졌다
          }
          if (!ball.live || ball.gut || p.gone) continue;
          const dx = p.x - ball.x, dy = p.y - ball.y, d = Math.hypot(dx, dy), min = R + (p.down ? PR * 1.3 : PR);
          if (d >= min || !d) continue;
          const nx = dx / d, ny = dy / d, rel = (ball.vx - p.vx) * nx + (ball.vy - p.vy) * ny;
          p.x += nx * (min - d); p.y += ny * (min - d);
          if (rel <= 0) continue;
          const j = (1.6 * rel) / (1 / MB + 1);
          ball.vx -= (j / MB) * nx; ball.vy -= (j / MB) * ny;
          p.vx += j * nx; p.vy += j * ny;
          knock(p);
        }
        for (let a = 0; a < pins.length; a++) {
          for (let b = a + 1; b < pins.length; b++) {
            const p = pins[a], q = pins[b];
            if (p.gone || q.gone) continue;
            const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), min = PR * ((p.down ? 1.3 : 1) + (q.down ? 1.3 : 1));
            if (d >= min || !d) continue;
            const nx = dx / d, ny = dy / d, rel = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
            p.x -= nx * (min - d) / 2; p.y -= ny * (min - d) / 2; q.x += nx * (min - d) / 2; q.y += ny * (min - d) / 2;
            if (rel <= 0) continue;
            const j = 0.85 * rel;
            p.vx -= j * nx; p.vy -= j * ny; q.vx += j * nx; q.vy += j * ny;
            if (rel > 0.4) { knock(p); knock(q); }
          }
        }
      }
      function settle() {
        state = 'wait';
        const n = pins.filter((p) => p.down && !p.gone).length, left = pins.filter((p) => !p.down).length;
        pins.forEach((p) => { if (p.down && !p.gone) p.gone = 0.001; });
        frames[fi][ti] = n;
        let text = !n && ball.gut ? SAY.gutter : SAY.pins(n), color = '#fff';
        if (!left && ti === 0) { text = SAY.strike; color = '#ffe45c'; strikes++; api.S.sfx('fanfare'); api.confetti(40); }
        else if (!left) { text = SAY.spare; color = '#9df5c4'; spares++; api.S.sfx('win'); api.confetti(24); }
        else api.S.sfx(n ? 'good' : 'nope');
        say(text === SAY.pins(n) ? SAY.pinsSay(n) : text);
        banner = { text, color, t: 0, life: 1.4 };
        board();
        after(1500, () => {
          if (ti === 0 && left) { ti = 1; newBall(); board(); return; }
          if (fi === FRAMES - 1) { finish(); return; }
          fi++; ti = 0;
          rack(); newBall(); board();
        });
      }
      function finish() {
        state = 'end';
        const sum = total(), r = rec(), best = r.bowl || 0;
        if (sum > best) r.bowl = sum;
        r.bowlN = (r.bowlN || 0) + 1;
        const stars = prize('bowl');
        api.persist();
        api.S.sfx('fanfare'); api.confetti(36);
        say(SAY.bowlEndSay(sum), stars && PRIZE_SAY);
        const bits = [strikes && `스트라이크 ${strikes}번`, spares && `스페어 ${spares}번`, sum > best && best ? '새 기록이에요!' : `최고 기록 ${Math.max(sum, best)}개`].filter(Boolean);
        result({ icon: '🎳', title: SAY.bowlEnd(sum), sub: bits.join(' · '), again: reset, stars });
      }

      // 손가락: 공을 잡고(레인 앞쪽 어디를 눌러도 공이 손가락으로 온다) 앞으로 밀다가 놓으면 그 빠르기로 굴러간다
      const U = (p) => ({ x: (p.x - L.W) / L.h, y: (p.y - L.cy) / L.h });
      function hold(p) {
        const u = U(p);
        ball.x = clamp(u.x, -L.len + R, foul()); ball.y = clamp(u.y, -0.5 + R, 0.5 - R);
        grab.s.push(p);
        while (grab.s.length > 2 && p.t - grab.s[0].t > 220) grab.s.shift();
      }
      function fling() {
        const s = grab.s, b = s[s.length - 1];
        const a = s.find((q) => b.t - q.t <= 140) || b;
        grab = null;
        const dt = (b.t - a.t) / 1000;
        if (dt < 0.012) return;
        const vx = (b.x - a.x) / L.h / dt, vy = (b.y - a.y) / L.h / dt;
        if (vx < 0.5) return; // 앞으로 밀어야 굴러간다
        const sp = clamp(Math.hypot(vx, vy), VMIN, VMAX), ang = clamp(Math.atan2(vy, vx) * 0.8, -0.45, 0.45);
        ball.vx = Math.cos(ang) * sp; ball.vy = Math.sin(ang) * sp;
        state = 'roll'; tRoll = 0; tDead = 0;
        api.S.sfx('whoosh');
      }

      const st = stage(box, {
        layout(v) {
          const h = Math.min((v.H - 96) / (1 + GW * 2), v.W * 0.27); // 레인을 길게: 너비를 화면의 0.27 로 잡아 길이가 너비의 3.7배쯤
          L = { h, W: v.W, cy: 78 + (v.H - 78 - 14) / 2, len: v.W / h };
          if (ball && state === 'aim' && !grab) ball.x = home();
        },
        down(p) {
          if (state !== 'aim' || U(p).x > foul() + R * 2) return;
          grab = { s: [] }; idle = 0;
          hold(p);
          api.S.sfx('tap');
        },
        move(p) {
          if (!grab || state !== 'aim') return;
          hold(p);
          if (U(p).x > foul() + 0.02) fling(); // 선을 넘기면 손에서 떠난다
        },
        up(p) { if (grab && state === 'aim') { hold(p); fling(); } },
        update(dt) {
          clock += dt;
          if (banner && (banner.t += dt) > banner.life) banner = null;
          if (state === 'intro') return;
          if (state === 'aim' && !grab) idle += dt;
          if (state === 'roll') {
            for (let i = 0; i < 3; i++) step(dt / 3);
            tRoll += dt;
            if (!ball.live) tDead += dt;
            const still = pins.every((p) => Math.hypot(p.vx, p.vy) < 0.05);
            if ((!ball.live && (still || tDead > 2.2)) || tRoll > 8) settle();
          }
          for (const p of pins) if (p.gone) p.gone += dt * 2.6;
          if (pins.some((p) => p.gone >= 1)) pins = pins.filter((p) => p.gone < 1);
        },
        draw(ctx, v) {
          const { W, H } = v, h = L.h, y0 = L.cy - h / 2, rail = h * 0.075;
          const bg = ctx.createLinearGradient(0, 0, 0, H);
          bg.addColorStop(0, '#2d2b66'); bg.addColorStop(1, '#17163a');
          ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
          if (!pins) return;
          // 레인
          ctx.fillStyle = '#f6d39a'; ctx.fillRect(0, y0, W, h);
          ctx.fillStyle = 'rgba(176, 116, 52, .22)'; ctx.fillRect(0, y0, X(foul()) + R * h, h);
          ctx.strokeStyle = 'rgba(150, 100, 45, .22)'; ctx.lineWidth = 1;
          for (let i = 1; i < 9; i++) { ctx.beginPath(); ctx.moveTo(0, y0 + (h * i) / 9); ctx.lineTo(W, y0 + (h * i) / 9); ctx.stroke(); }
          ctx.fillStyle = 'rgba(255, 255, 255, .3)'; ctx.fillRect(X(-0.98), y0, h, h);
          ctx.fillStyle = '#e5484d'; ctx.fillRect(X(foul()) + R * h, y0, Math.max(3, h * 0.012), h);
          ctx.fillStyle = 'rgba(214, 96, 60, .5)';
          for (let i = -2; i <= 2; i++) {
            const ax = X(foul() + 0.42 + (2 - Math.abs(i)) * 0.09), ay = Y(i * 0.17), s = h * 0.035;
            ctx.beginPath(); ctx.moveTo(ax + s * 1.6, ay); ctx.lineTo(ax - s, ay - s); ctx.lineTo(ax - s, ay + s); ctx.closePath(); ctx.fill();
          }
          const pit = ctx.createLinearGradient(W - h * 0.07, 0, W, 0);
          pit.addColorStop(0, 'rgba(20, 16, 50, 0)'); pit.addColorStop(1, 'rgba(20, 16, 50, .75)');
          ctx.fillStyle = pit; ctx.fillRect(W - h * 0.07, y0, h * 0.07, h);
          // 도랑(공이 빠지면 핀을 못 맞힌다)과 그 바깥 벽
          const gw = GW * h;
          for (const gy of [y0 - gw, y0 + h]) {
            const g = ctx.createLinearGradient(0, gy, 0, gy + gw);
            g.addColorStop(0, '#1b1a45'); g.addColorStop(0.5, '#3f3e80'); g.addColorStop(1, '#1b1a45');
            ctx.fillStyle = g; ctx.fillRect(0, gy, W, gw);
          }
          for (const ry of [y0 - gw - rail, y0 + h + gw]) {
            const g = ctx.createLinearGradient(0, ry, 0, ry + rail);
            g.addColorStop(0, '#8fe0ff'); g.addColorStop(0.5, '#3d9be8'); g.addColorStop(1, '#2468b8');
            ctx.fillStyle = g; rr(ctx, -rail, ry, W + rail * 2, rail, rail / 2); ctx.fill();
            ctx.fillStyle = 'rgba(255, 255, 255, .35)'; ctx.fillRect(0, ry + rail * 0.18, W, rail * 0.14);
          }
          // 핀: 쓰러진 것부터
          const r = PR * h;
          for (const p of pins) {
            if (!p.down) continue;
            ctx.save();
            ctx.globalAlpha = 1 - clamp(p.gone, 0, 1);
            ctx.translate(X(p.x), Y(p.y)); ctx.rotate(p.ang);
            ctx.fillStyle = 'rgba(60, 40, 20, .25)'; ctx.beginPath(); ctx.ellipse(r * 0.6, r * 0.35, r * 2, r, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = '#fbfbf6'; ctx.strokeStyle = '#8b7d6a'; ctx.lineWidth = Math.max(1, r * 0.1);
            ctx.beginPath(); ctx.ellipse(0, 0, r * 1.25, r * 0.95, 0, 0, TAU); ctx.fill(); ctx.stroke();
            rr(ctx, r * 0.7, -r * 0.42, r * 1.3, r * 0.84, r * 0.3); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.arc(r * 2.1, 0, r * 0.55, 0, TAU); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#e5484d'; ctx.fillRect(r * 1.05, -r * 0.42, r * 0.22, r * 0.84); ctx.fillRect(r * 1.42, -r * 0.42, r * 0.22, r * 0.84);
            ctx.restore();
          }
          // 서 있는 핀: 발밑(부딪히는 자리)에서 위로 세워 그린다. 아래쪽 핀이 위쪽 핀을 가린다.
          for (const p of pins.filter((q) => !q.down).sort((a, b) => a.y - b.y)) {
            ctx.save();
            ctx.translate(X(p.x), Y(p.y) + r * 0.5);
            ctx.fillStyle = 'rgba(60, 40, 20, .28)'; ctx.beginPath(); ctx.ellipse(r * 0.7, -r * 0.1, r * 1.5, r * 0.6, 0, 0, TAU); ctx.fill();
            ctx.beginPath();
            ctx.moveTo(-r * 0.6, 0);
            ctx.bezierCurveTo(-r * 1.25, -r * 0.7, -r * 1.05, -r * 1.9, -r * 0.4, -r * 2.4);
            ctx.bezierCurveTo(-r * 0.25, -r * 2.65, -r * 0.62, -r * 2.95, -r * 0.52, -r * 3.25);
            ctx.bezierCurveTo(-r * 0.46, -r * 3.8, r * 0.46, -r * 3.8, r * 0.52, -r * 3.25);
            ctx.bezierCurveTo(r * 0.62, -r * 2.95, r * 0.25, -r * 2.65, r * 0.4, -r * 2.4);
            ctx.bezierCurveTo(r * 1.05, -r * 1.9, r * 1.25, -r * 0.7, r * 0.6, 0);
            ctx.quadraticCurveTo(0, r * 0.3, -r * 0.6, 0);
            ctx.closePath();
            const g = ctx.createLinearGradient(-r, 0, r, 0);
            g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#fbfbf6'); g.addColorStop(1, '#d9d6ca');
            ctx.fillStyle = g; ctx.fill();
            ctx.save(); ctx.clip();
            ctx.fillStyle = '#e5484d'; ctx.fillRect(-r, -r * 2.72, r * 2, r * 0.2); ctx.fillRect(-r, -r * 2.38, r * 2, r * 0.2);
            ctx.restore();
            ctx.strokeStyle = '#8b7d6a'; ctx.lineWidth = Math.max(1, r * 0.1); ctx.stroke();
            ctx.restore();
          }
          // 공
          if (ball && ball.live && state !== 'intro') {
            const x = X(ball.x), y = Y(ball.y), br = R * h * (grab ? 1.08 : ball.gut ? 0.7 : 1);
            if (state === 'aim' && !grab) {
              ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 + 0.3 * Math.sin(clock * 5)})`; ctx.lineWidth = 3;
              ctx.beginPath(); ctx.arc(x, y, br * (1.25 + 0.08 * Math.sin(clock * 5)), 0, TAU); ctx.stroke();
            }
            ctx.fillStyle = 'rgba(60, 40, 20, .3)'; ctx.beginPath(); ctx.ellipse(x + br * 0.2, y + br * (grab ? 0.5 : 0.3), br, br * 0.92, 0, 0, TAU); ctx.fill();
            const g = ctx.createRadialGradient(x - br * 0.35, y - br * 0.4, br * 0.1, x, y, br);
            g.addColorStop(0, '#ff9fd0'); g.addColorStop(0.55, '#e83e8c'); g.addColorStop(1, '#8f1d5a');
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, br, 0, TAU); ctx.fill();
            // 굴러가는 손가락 구멍
            const c = Math.cos(ball.roll), s = Math.sin(ball.roll);
            if (c > -0.2) {
              ctx.fillStyle = `rgba(70, 10, 45, ${clamp(c + 0.2, 0, 1) * 0.85})`;
              for (const [ox, oy] of [[0, -0.22], [0, 0.22], [0.3, 0]]) {
                ctx.beginPath(); ctx.ellipse(x + (s * 0.62 + ox * c) * br, y + oy * br, br * 0.11 * Math.max(0.3, c), br * 0.11, 0, 0, TAU); ctx.fill();
              }
            }
            ctx.fillStyle = 'rgba(255, 255, 255, .5)'; ctx.beginPath(); ctx.ellipse(x - br * 0.4, y - br * 0.45, br * 0.22, br * 0.13, -0.6, 0, TAU); ctx.fill();
            // 어떻게 하는지: 손가락이 공을 앞으로 미는 모습
            if (state === 'aim' && !grab && idle > 1.2) {
              const k = (clock % 1.5) / 1.5;
              ctx.save();
              ctx.globalAlpha = k < 0.75 ? 1 : (1 - k) * 4;
              ctx.font = `${br * 1.5}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              ctx.fillText('👉', x - br * 0.9 + Math.min(k / 0.75, 1) * h * 0.55, y + br * 0.2);
              ctx.restore();
            }
          }
          pop(ctx, banner, W / 2, L.cy, h * 0.3);
        },
      });
      rack();
      ball = { x: 0, y: 0, vx: 0, vy: 0, live: false, roll: 0 };
      intro(box, GAMES.bowl, SAY.bowlHow, () => { reset(); });
      return st.stop;
    },
  });

  // ── 탁구 ──────────────────────────────────────────────────
  // 내 채는 왼쪽, 손가락을 따라 위아래로 움직인다. 맞은편은 내가 키우는 단짝(없거나 아직 알이면 초코). 먼저 5점을 내면 이긴다.
  reg({
    id: 'pong', name: '탁구', icon: '🏓', color: '#2bb673', desc: '단짝과 공을 주고받아요',
    note: () => (rec().pong ? `${rec().pong}번 이겼어요` : '먼저 5점!'),
    start(box) {
      // 길이의 단위는 탁구대 세로(=1). 탁구대 한가운데가 (0, 0).
      const A = 1.75, BR = 0.036, PH = 0.15, PX = A / 2 - 0.07, WIN = 5, LIM = 0.5 - PH * 0.75;
      const info = api.Pet.info(), EP = api.EP;
      const opp = !info.none && info.born ? { name: info.name || '단짝', say: OPP_SAY[0], src: info.src } : { name: '초코', say: OPP_SAY[1], src: (EP.pet_choco_2 || EP.npc_choco || {}).src };
      const me = { y: 0, ty: 0, score: 0, swing: 0, hop: 0 }, pet = { y: 0, score: 0, swing: 0, aim: 0, hop: 0 };
      let T = { h: 1, cx: 0, cy: 0 }, ball = null, state = 'intro', wait = 0, banner = null, clock = 0;
      const keys = {};
      const myName = () => api.name();
      const board = () => hud(`<span class="pg-score"><span>${esc(myName())}</span><b>${me.score}</b><i>:</i><b>${pet.score}</b><span>${esc(opp.name)}</span></span>`);
      function serve(dir) {
        ball = { x: 0, y: rnd(-0.15, 0.15), sp: 0.82, vx: 0, vy: 0, trail: [] };
        const a = rnd(-0.35, 0.35);
        ball.vx = dir * Math.cos(a) * ball.sp; ball.vy = Math.sin(a) * ball.sp;
        pet.aim = rnd(-0.08, 0.08);
        state = 'serve'; wait = 0.9;
      }
      function reset() { me.score = 0; pet.score = 0; me.y = me.ty = 0; pet.y = 0; banner = null; board(); serve(-1); }
      function hit(who, dir) {
        const off = clamp((ball.y - who.y) / (PH + BR), -1, 1), a = off * 0.85;
        ball.sp = Math.min(1.65, ball.sp + 0.07);
        ball.vx = dir * Math.cos(a) * ball.sp; ball.vy = Math.sin(a) * ball.sp;
        ball.x = dir > 0 ? -PX + 0.03 + BR : PX - 0.03 - BR;
        who.swing = 1;
        api.S.sfx('pop');
        // 단짝은 열 번에 세 번쯤 아깝게 놓친다
        if (who === me) pet.aim = Math.random() < 0.3 ? pick([-1, 1]) * (PH + BR + 0.08) : rnd(-0.09, 0.09);
      }
      function point(who) {
        who.score++;
        state = 'point';
        const mine = who === me, over = who.score >= WIN;
        if (mine) { api.S.sfx('good'); me.hop = 1; banner = { text: SAY.point, color: '#ffe45c', t: 0, life: 1.2 }; }
        else { api.S.sfx('nope'); pet.hop = 1; banner = { text: `${opp.name} 한 점!`, color: '#fff', t: 0, life: 1.2 }; }
        if (!over) say(mine ? SAY.point : SAY.oppPoint(opp.say));
        board();
        after(1300, () => { if (over) finish(mine); else serve(mine ? 1 : -1); });
      }
      function finish(won) {
        state = 'end';
        const stars = prize('pong'); // 져도 끝까지 했으면 준다
        if (won) { const r = rec(); r.pong = (r.pong || 0) + 1; api.S.sfx('fanfare'); api.confetti(40); }
        api.persist();
        const name = esc(opp.name), title = won ? '이겼어요!' : `${name}${josa(opp.name, '이', '가')} 이겼어요`;
        say(won ? SAY.win : SAY.lose(opp.say), stars && PRIZE_SAY);
        result({ icon: won ? '🏆' : '🏓', title, sub: `${me.score} : ${pet.score}${won ? '' : '<br>한 판 더 해 볼까요?'}`, again: reset, stars });
      }
      const st = stage(box, {
        layout(v) {
          const h = Math.min(v.H - 104, (v.W * 0.7) / A);
          T = { h, cx: v.W / 2, cy: 82 + (v.H - 82 - 14) / 2 };
        },
        down(p) { me.ty = (p.y - T.cy) / T.h; },
        move(p, pressed) { if (pressed) me.ty = (p.y - T.cy) / T.h; },
        key(code, on) { keys[code] = on; },
        update(dt) {
          clock += dt;
          if (banner && (banner.t += dt) > banner.life) banner = null;
          me.swing = Math.max(0, me.swing - dt * 5); pet.swing = Math.max(0, pet.swing - dt * 5); pet.hop = Math.max(0, pet.hop - dt * 1.4); me.hop = Math.max(0, me.hop - dt * 1.4);
          if (state === 'intro' || state === 'end') return;
          if (keys.ArrowUp) me.ty -= 1.5 * dt;
          if (keys.ArrowDown) me.ty += 1.5 * dt;
          me.ty = clamp(me.ty, -LIM, LIM);
          me.y += (me.ty - me.y) * Math.min(1, dt * 22);
          const want = state === 'play' && ball.vx > 0 ? clamp(ball.y + pet.aim, -LIM, LIM) : 0;
          pet.y += clamp(want - pet.y, -1.2 * dt, 1.2 * dt);
          if (state === 'serve' && (wait -= dt) <= 0) state = 'play';
          if (state !== 'play') return;
          ball.trail.push([ball.x, ball.y]); if (ball.trail.length > 7) ball.trail.shift();
          ball.x += ball.vx * dt; ball.y += ball.vy * dt;
          if (Math.abs(ball.y) > 0.5 - BR) { ball.y = Math.sign(ball.y) * (0.5 - BR); ball.vy *= -1; api.S.sfx('step'); }
          if (ball.vx < 0 && ball.x - BR < -PX + 0.03 && ball.x > -PX - 0.07 && Math.abs(ball.y - me.y) < PH + BR) hit(me, 1);
          else if (ball.vx > 0 && ball.x + BR > PX - 0.03 && ball.x < PX + 0.07 && Math.abs(ball.y - pet.y) < PH + BR) hit(pet, -1);
          if (ball.x < -A / 2 - 0.14) point(pet); else if (ball.x > A / 2 + 0.14) point(me);
        },
        draw(ctx, v) {
          const { W, H } = v, h = T.h, X = (x) => T.cx + x * h, Y = (y) => T.cy + y * h;
          const bg = ctx.createLinearGradient(0, 0, 0, H);
          bg.addColorStop(0, '#ffd9a0'); bg.addColorStop(1, '#f0a868');
          ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = 'rgba(255, 255, 255, .13)';
          for (let x = -H; x < W; x += 90) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + 40, H); ctx.lineTo(x + 40 + H, 0); ctx.lineTo(x + H, 0); ctx.closePath(); ctx.fill(); }
          // 탁구대
          ctx.fillStyle = 'rgba(90, 50, 20, .28)'; rr(ctx, X(-A / 2) + 6, Y(-0.5) + 10, A * h, h, 10); ctx.fill();
          ctx.fillStyle = '#1f7fd1'; rr(ctx, X(-A / 2), Y(-0.5), A * h, h, 8); ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(3, h * 0.014);
          rr(ctx, X(-A / 2) + ctx.lineWidth / 2, Y(-0.5) + ctx.lineWidth / 2, A * h - ctx.lineWidth, h - ctx.lineWidth, 6); ctx.stroke();
          ctx.lineWidth = Math.max(2, h * 0.008); ctx.beginPath(); ctx.moveTo(X(-A / 2), Y(0)); ctx.lineTo(X(A / 2), Y(0)); ctx.stroke();
          // 그물
          ctx.fillStyle = 'rgba(20, 40, 80, .25)'; ctx.fillRect(X(0) + 2, Y(-0.53), h * 0.03, h * 1.06);
          ctx.fillStyle = '#f4f6fb'; ctx.fillRect(X(0) - h * 0.008, Y(-0.53), h * 0.016, h * 1.06);
          ctx.fillStyle = '#39414f';
          for (const py of [-0.53, 0.53]) { ctx.beginPath(); ctx.arc(X(0), Y(py), h * 0.02, 0, TAU); ctx.fill(); }
          // 주인공 · 단짝
          const bob = (o) => Math.sin(clock * 6) * 0.006 - Math.abs(Math.sin(o.hop * Math.PI * 3)) * 0.07;
          const hero = img(api.heroSrc()), other = img(opp.src);
          const stand = (im, x, y, tall, flip) => {
            const hh = tall * h, ww = hh * (im.naturalWidth / im.naturalHeight);
            ctx.fillStyle = 'rgba(90, 50, 20, .22)'; ctx.beginPath(); ctx.ellipse(X(x), Y(y) + hh * 0.48, ww * 0.38, hh * 0.06, 0, 0, TAU); ctx.fill();
            ctx.save(); ctx.translate(X(x), Y(y)); if (flip) ctx.scale(-1, 1);
            ctx.drawImage(im, -ww / 2, -hh / 2, ww, hh);
            ctx.restore();
          };
          const side = Math.max(A / 2 + 0.2, Math.min(A / 2 + 0.3, (W / h) / 2 - 0.16));
          if (hero) stand(hero, -side, clamp(me.y, -0.3, 0.3) + bob(me), 0.5, false);
          if (other) stand(other, side, clamp(pet.y, -0.3, 0.3) + bob(pet), 0.42, false);
          // 채
          const bat = (x, y, color, dir, swing) => {
            ctx.save(); ctx.translate(X(x), Y(y)); ctx.rotate(dir * swing * 0.5);
            ctx.fillStyle = '#c98a4b'; rr(ctx, dir < 0 ? 0 : -h * 0.1, -h * 0.022, h * 0.1, h * 0.044, h * 0.02); ctx.fill();
            ctx.fillStyle = 'rgba(0, 0, 0, .2)'; ctx.beginPath(); ctx.ellipse(3, 5, h * 0.045, PH * h, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = color; ctx.strokeStyle = 'rgba(40, 20, 20, .55)'; ctx.lineWidth = Math.max(2, h * 0.008);
            ctx.beginPath(); ctx.ellipse(0, 0, h * 0.045, PH * h, 0, 0, TAU); ctx.fill(); ctx.stroke();
            ctx.restore();
          };
          bat(-PX, me.y, '#e5484d', 1, me.swing);
          bat(PX, pet.y, '#3b3f55', -1, pet.swing);
          // 공
          if (ball && state !== 'intro' && state !== 'point' && state !== 'end') {
            ball.trail.forEach(([tx, ty], i) => { ctx.fillStyle = `rgba(255, 255, 255, ${(i / ball.trail.length) * 0.3})`; ctx.beginPath(); ctx.arc(X(tx), Y(ty), BR * h * 0.8, 0, TAU); ctx.fill(); });
            if (state !== 'serve' || Math.floor(clock * 6) % 2) {
              ctx.fillStyle = 'rgba(0, 0, 0, .22)'; ctx.beginPath(); ctx.ellipse(X(ball.x) + 3, Y(ball.y) + 6, BR * h, BR * h * 0.8, 0, 0, TAU); ctx.fill();
              ctx.fillStyle = '#fff7df'; ctx.strokeStyle = '#e09a2c'; ctx.lineWidth = 2;
              ctx.beginPath(); ctx.arc(X(ball.x), Y(ball.y), BR * h, 0, TAU); ctx.fill(); ctx.stroke();
            }
          }
          pop(ctx, banner, T.cx, T.cy, h * 0.22);
        },
      });
      board();
      intro(box, GAMES.pong, SAY.pongHow(esc(opp.name)), () => { reset(); }, SAY.pongHow(opp.say, '오 점'));
      return st.stop;
    },
  });

  // ── 요리 학원 ─────────────────────────────────────────────
  // 만들고 싶은 요리를 고르면 그 요리 교실로 들어간다. 차례(1, 2, 3…)대로 해 나가는 것이 공부다.
  // 재료는 손가락으로 잡아 그릇으로 끌어다 놓는다. 그러면 그릇 위에서 커지고, 그것을 손수 다룬다(ckHands)
  // (달걀은 톡톡 깨고, 밀가루는 붓고, 당근은 썰고, 소금은 뿌린다). 그릇 안은 SVG 로 그려서 진짜 요리처럼 바뀌어 간다.
  // 익히기는 팬을 흔들거나(굽기 · 볶기) 저어야(끓이기) 익힘 정도가 올라간다.
  const ico = (body) => `<svg class="ck-svg" viewBox="0 0 100 100">${body}</svg>`;
  const bag = (label, c1, c2, ink = c2) => ico(`<path d="M24 26h52l8 60q-34 9-68 0z" fill="${c1}" stroke="${c2}" stroke-width="3" stroke-linejoin="round"/><path d="M24 26q26-13 52 0l-3 9q-23-9-46 0z" fill="${c2}"/><text x="50" y="70" text-anchor="middle" font-size="${label.length > 2 ? 16 : 21}" fill="${ink}">${label}</text>`);
  const spoon = (c) => ico(`<path d="M52 52L88 88" stroke="#b9c1d0" stroke-width="9" stroke-linecap="round"/><ellipse cx="36" cy="36" rx="24" ry="18" transform="rotate(45 36 36)" fill="#e9ecf2" stroke="#aab2c2" stroke-width="3"/>${c ? `<ellipse cx="35" cy="34" rx="18" ry="13" transform="rotate(45 35 34)" fill="${c}" stroke="rgba(90,50,10,.25)" stroke-width="1.5"/>` : ''}`);
  // 달걀: 위아래 두 쪽으로 그려 두었다가, 다 깨지면 벌어진다 (.eg-c 는 금)
  const EGG = ico('<g class="eg-b"><path d="M20 54A30 36 0 0 0 80 54L71 47 62 57 53 47 44 57 35 47 27 57Z" fill="#fdebd3"/><path d="M20 54A30 36 0 0 0 80 54" fill="none" stroke="#dfbf95" stroke-width="3"/></g><g class="eg-t"><path d="M20 54A30 44 0 0 1 80 54L71 47 62 57 53 47 44 57 35 47 27 57Z" fill="#fdebd3"/><path d="M20 54A30 44 0 0 1 80 54" fill="none" stroke="#dfbf95" stroke-width="3"/><ellipse cx="38" cy="30" rx="5.5" ry="10" fill="#fff" opacity=".75" transform="rotate(22 38 30)"/></g><path class="eg-c" pathLength="100" d="M80 54L71 47 62 57 53 47 44 57 35 47 27 57 20 54" fill="none" stroke="#8a6a45" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>');
  const ICON = {
    tub: ico('<rect x="20" y="30" width="60" height="58" rx="9" fill="#d6302a"/><rect x="15" y="18" width="70" height="16" rx="6" fill="#a81f1c"/><rect x="27" y="48" width="46" height="26" rx="5" fill="#fff3d6"/><text x="50" y="67" text-anchor="middle" font-size="15" fill="#a81f1c">고추장</text>'),
    jug: ico('<path d="M70 34q20 2 17 20t-20 16" fill="none" stroke="#7fb7e6" stroke-width="6"/><path d="M28 18h40l-5 68q-15 6-30 0z" fill="#eef8ff" stroke="#7fb7e6" stroke-width="3" stroke-linejoin="round"/><path d="M31 44h34l-3 39q-14 5-28 0z" fill="#8fd0ff"/><path d="M28 18l-9-5" stroke="#7fb7e6" stroke-width="4" stroke-linecap="round"/>'),
    gim: ico('<rect x="16" y="22" width="68" height="58" rx="3" fill="#1d2b24"/><path d="M26 36h22M56 46h18M30 58h28M52 70h20" stroke="#3d5648" stroke-width="3" stroke-linecap="round"/>'),
    jidan: ico('<rect x="8" y="36" width="84" height="26" rx="7" fill="#ffd84a" stroke="#e6b422" stroke-width="3"/><path d="M20 45h30" stroke="#fff1a8" stroke-width="4" stroke-linecap="round"/>'),
    boiled: ico('<ellipse cx="50" cy="52" rx="29" ry="37" fill="#fff" stroke="#e3d6bf" stroke-width="3"/><circle cx="50" cy="59" r="15" fill="#ffc533"/>'),
    dough: ico('<circle cx="50" cy="54" r="33" fill="#f5e2b8" stroke="#dcb877" stroke-width="3"/><ellipse cx="39" cy="41" rx="11" ry="6" fill="#fff" opacity=".6" transform="rotate(-25 39 41)"/>'),
    tteok: ico('<g fill="#fffaf0" stroke="#dccdb0" stroke-width="2.5"><rect x="14" y="20" width="62" height="19" rx="9.5" transform="rotate(-12 45 30)"/><rect x="24" y="43" width="62" height="19" rx="9.5" transform="rotate(8 55 52)"/><rect x="14" y="65" width="62" height="19" rx="9.5" transform="rotate(-6 45 74)"/></g>'),
  };
  // e 그림 · n 이름 · act 손질(crack 깨기 · pour 붓기 · shake 뿌리기 · chop 썰기 · drop 올리기 · scoop 떠 넣기) · taps 누르는 횟수 · look 그릇 안 모습(LOOK)
  const ING = {
    rice: { e: '🍚', n: '밥', act: 'scoop', taps: 3, look: 'pile', c: '#fffdf6', c2: '#e2d9c6', grain: 1, r: 0.93 },
    carrot: { e: '🥕', n: '당근', act: 'chop', taps: 3, look: 'bits', sh: 'carrot', per: 3 },
    spinach: { e: '🥬', n: '시금치', act: 'drop', taps: 2, look: 'bits', sh: 'leaf', per: 4 },
    mushroom: { e: '🍄', n: '버섯', act: 'chop', taps: 3, look: 'bits', sh: 'mush', per: 2 },
    fried: { e: '🍳', n: '달걀 프라이', act: 'drop', taps: 1, look: 'sheet', sh: 'fried' },
    gochu: { e: ICON.tub, n: '고추장', act: 'scoop', taps: 2, look: 'dollop', c: '#d6302a' },
    flour: { e: bag('밀가루', '#fff8e6', '#c79a54'), n: '밀가루', act: 'pour', taps: 3, look: 'pile', c: '#fff8e8', c2: '#e3d5b8', dots: 1 },
    egg: { e: EGG, n: '달걀', act: 'crack', taps: 3, look: 'egg' },
    milk: { e: '🥛', n: '우유', act: 'pour', taps: 3, look: 'liquid', c: '#ffffff' },
    butter: { e: '🧈', n: '버터', act: 'drop', taps: 1, look: 'pat', verb: '넣어요' },
    syrup: { e: '🍯', n: '시럽', act: 'pour', taps: 3, look: 'drizzle', c: '#c9761d' },
    choco: { e: '🍫', n: '초콜릿', act: 'chop', taps: 3, look: 'bits', sh: 'choco', per: 2 },
    ice: { e: '🧊', n: '얼음', act: 'drop', taps: 3, look: 'bits', sh: 'ice', per: 1, verb: '넣어요' },
    gim: { e: ICON.gim, n: '김', act: 'drop', taps: 1, look: 'sheet', sh: 'gim' },
    cucumber: { e: '🥒', n: '오이', act: 'chop', taps: 3, look: 'bits', sh: 'cucL', per: 1 },
    jidan: { e: ICON.jidan, n: '달걀지단', act: 'drop', taps: 1, look: 'sheet', sh: 'jidan' },
    ham: { e: '🥓', n: '햄', act: 'drop', taps: 1, look: 'sheet', sh: 'ham' },
    bread: { e: '🍞', n: '빵', act: 'drop', taps: 1, look: 'sheet', sh: 'bread' },
    lettuce: { e: '🥬', n: '상추', act: 'drop', taps: 1, look: 'sheet', sh: 'lettuce' },
    tomato: { e: '🍅', n: '토마토', act: 'chop', taps: 3, look: 'bits', sh: 'tomato', per: 1 },
    cheese: { e: '🧀', n: '치즈', act: 'drop', taps: 1, look: 'sheet', sh: 'cheese' },
    dough: { e: ICON.dough, n: '반죽', act: 'drop', taps: 1, look: 'sheet', sh: 'dough', s0: 0.34, ref: 'dough' },
    sauce: { e: '🥫', n: '토마토소스', act: 'pour', taps: 3, look: 'sheet', sh: 'sauce', c: '#d8432b' },
    corn: { e: '🌽', n: '옥수수', act: 'shake', taps: 3, look: 'bits', sh: 'corn', per: 5, c: '#ffd23b' },
    salt: { e: '🧂', n: '소금', act: 'shake', taps: 3, look: 'bits', sh: 'salt', per: 9, c: '#ffffff' },
    water: { e: ICON.jug, n: '물', act: 'pour', taps: 3, look: 'liquid', c: '#bfe6ff' },
    tteok: { e: ICON.tteok, n: '떡', act: 'drop', taps: 3, look: 'bits', sh: 'tteok', per: 2, verb: '넣어요' },
    eomuk: { e: '🍢', n: '어묵', act: 'chop', taps: 3, look: 'bits', sh: 'eomuk', per: 2 },
    onion: { e: '🧅', n: '양파', act: 'chop', taps: 3, look: 'bits', sh: 'onion', per: 2 },
    boiled: { e: ICON.boiled, n: '삶은 달걀', act: 'drop', taps: 2, look: 'bits', sh: 'half', per: 1 },
    banana: { e: '🍌', n: '바나나', act: 'chop', taps: 3, look: 'bits', sh: 'banana', per: 2 },
    honey: { e: '🍯', n: '꿀', act: 'scoop', taps: 1, look: 'dollop', c: '#f5b21a' },
    sugar: { e: bag('설탕', '#ffffff', '#6aa7d8'), n: '설탕', act: 'pour', taps: 3, look: 'pile', c: '#ffffff', c2: '#d9e6f2', dots: 1, r: 0.45 },
    chip: { e: bag('초코칩', '#8a5a3c', '#4d2a18', '#fff3d6'), n: '초코칩', act: 'shake', taps: 3, look: 'bits', sh: 'chip', per: 5, c: '#4d2a18' },
    batter: { e: '🥣', n: '반죽', act: 'pour', taps: 3, look: 'cake', c: '#fff0c0' },
    // 헷갈리라고 섞어 두는 것
    fish: { e: '🐟', n: '생선' }, apple: { e: '🍎', n: '사과' }, lemon: { e: '🍋', n: '레몬' }, candy: { e: '🍭', n: '사탕' }, grape: { e: '🍇', n: '포도' },
  };
  const EUL = (w) => `${w}${josa(w, '을', '를')}`;
  const HOW = {
    crack: (I) => `${EUL(I.n)} 톡톡 두드려 깨요`,
    pour: (I) => `${EUL(I.n)} 아래로 기울여 부어요`,
    shake: (I) => `${EUL(I.n)} 흔들어 솔솔 뿌려요`,
    chop: (I) => `${EUL(I.n)} 아래로 쓱쓱 썰어요`,
    drop: (I) => `${EUL(I.n)} 잡아서 ${I.verb || '올려요'}`,
    scoop: (I) => `${EUL(I.n)} 숟가락으로 떠 넣어요`,
  };
  // 요리 차례. o 로 그 요리에서만 다른 점을 적는다 (at 놓는 자리 · in 모아 놓는 자리[x, y, 퍼짐] · row 한 줄[y, 첫 x, 간격] · to 그릇 바꾸기 · auto 고르지 않고 바로 손에 든다)
  const ADD = (k, say, o) => Object.assign({ t: 'add', k, say }, o);
  const MIX = (say, short = '섞기', keep = false) => ({ t: 'mix', say, short, icon: '🥄', keep });
  const TAP = (say, short, icon, n, fx, o) => Object.assign({ t: 'tap', say, short, icon, n, fx }, o);
  const COOK = (say, short, fx, icon = '🔥') => ({ t: 'cook', say, short, icon, fx });
  // pot: 그릇 모양 (bowl 그릇 · pan 프라이팬 · pot 냄비 · board 도마 · plate 접시 · cup 컵 · tray 오븐 판), wash: 섞으면 드는 빛깔, extra: 헷갈리라고 넣는 재료
  const DISHES = [
    { id: 'bibimbap', name: '비빔밥', pot: 'bowl', wash: '#f4a65e', extra: ['apple', 'candy'],
      steps: [ADD('rice', '그릇에 밥을 담아요'), ADD('carrot', '당근을 썰어 올려요', { in: [-29, -24, 13], rot: [25, 22], sc: 1.4 }), ADD('spinach', '시금치를 올려요', { in: [29, -24, 13], sc: 1.4 }), ADD('mushroom', '버섯을 썰어 올려요', { in: [-29, 27, 13], sc: 1.4 }),
        ADD('fried', '달걀 프라이를 올려요', { s0: 1.3 }), ADD('gochu', '고추장을 떠 넣어요', { at: [29, 28] }), MIX('숟가락으로 쓱쓱 비벼요', '비비기', true)] },
    { id: 'pancake', name: '팬케이크', pot: 'bowl', wash: '#ffeab0', extra: ['fish', 'gochu'],
      steps: [ADD('flour', '그릇에 밀가루를 부어요'), ADD('egg', '달걀을 톡톡 깨 넣어요', { r: 21, at: [5, -4] }), ADD('milk', '우유를 부어요'), MIX('반죽을 잘 섞어요'),
        ADD('batter', '팬에 반죽을 부어요', { auto: 1, to: 'pan' }), COOK('노릇노릇 구워요', '굽기', 'pan'), TAP('휙 뒤집어요', '뒤집기', '🥞', 3, 'flip'),
        ADD('butter', '버터를 올려요', { melts: 1, pool: 15, at: [5, -6], verb: '올려요' }), ADD('syrup', '시럽을 뿌려요', { w: 30 })] },
    { id: 'chocomilk', name: '초코우유', pot: 'cup', wash: '#8a5a3c', extra: ['carrot', 'salt', 'lemon'],
      steps: [ADD('milk', '컵에 우유를 부어요'), ADD('choco', '초콜릿을 잘라 넣어요'), MIX('빙글빙글 저어요', '젓기'), ADD('ice', '얼음을 동동 띄워요')] },
    { id: 'gimbap', name: '김밥', pot: 'board', extra: ['candy', 'apple'],
      steps: [ADD('gim', '김을 펴요'), ADD('rice', '밥을 얇게 펴요', { look: 'sheet', sh: 'riceflat', at: [0, -4] }), ADD('carrot', '당근을 썰어 올려요', { sh: 'carrotL', per: 1, row: [6, -44, 44] }), ADD('cucumber', '오이를 썰어 올려요', { row: [17, -44, 44] }),
        ADD('jidan', '달걀지단을 올려요', { at: [0, 29] }), TAP('돌돌 말아요', '말기', '🌀', 4, 'roll'), TAP('칼로 썰어요', '썰기', '🔪', 5, 'slice')] },
    { id: 'sandwich', name: '샌드위치', pot: 'plate', extra: ['fish', 'choco'],
      steps: [ADD('bread', '빵을 놓아요'), ADD('lettuce', '상추를 올려요'), ADD('tomato', '토마토를 썰어 올려요', { row: [-2, -27, 27], sc: 1.35 }), ADD('cheese', '치즈를 올려요'), ADD('ham', '햄을 올려요'),
        ADD('bread', '빵으로 덮어요', { at: [5, -5] }), TAP('반으로 잘라요', '자르기', '🔪', 2, 'half')] },
    { id: 'pizza', name: '피자', pot: 'board', extra: ['banana', 'ice'],
      steps: [ADD('dough', '반죽을 놓아요'), TAP('꾹꾹 눌러 동그랗게 펴요', '펴기', '👐', 3, 'spread'), ADD('sauce', '토마토소스를 발라요'),
        ADD('cheese', '치즈를 솔솔 뿌려요', { act: 'shake', taps: 3, look: 'bits', sh: 'shred', per: 10, spread: 0.64, c: '#ffe9a0', melty: 1 }), ADD('mushroom', '버섯을 썰어 올려요', { spread: 0.58 }), ADD('corn', '옥수수를 뿌려요', { spread: 0.6 }),
        COOK('오븐에 구워요', '굽기', 'oven')] },
    { id: 'egg', name: '달걀 프라이', pot: 'pan', extra: ['choco', 'grape', 'milk'],
      steps: [ADD('butter', '팬에 버터를 녹여요', { melts: 2, pool: 46 }), ADD('egg', '달걀을 톡톡 깨 넣어요', { r: 37 }), COOK('지글지글 익혀요', '익히기', 'fry'), ADD('salt', '소금을 솔솔 뿌려요', { in: [0, 0, 27] })] },
    { id: 'tteok', name: '떡볶이', pot: 'pot', extra: ['banana', 'candy'],
      steps: [ADD('water', '냄비에 물을 부어요'), ADD('gochu', '고추장을 풀어요', { tint: '#e4502e' }), ADD('tteok', '떡을 넣어요'), ADD('eomuk', '어묵을 썰어 넣어요'), ADD('onion', '양파를 썰어 넣어요'),
        COOK('보글보글 끓여요', '끓이기', 'boil'), ADD('boiled', '삶은 달걀을 올려요')] },
    { id: 'juice', name: '바나나 주스', pot: 'cup', wash: '#fbe8a6', extra: ['onion', 'salt', 'fish'],
      steps: [ADD('banana', '바나나를 썰어 넣어요', { sc: 1.3 }), ADD('milk', '우유를 부어요'), ADD('honey', '꿀을 한 숟가락 넣어요'), COOK('믹서로 윙 갈아요', '갈기', 'blend', '🌀'), ADD('ice', '얼음을 동동 띄워요')] },
    { id: 'cookie', name: '쿠키', pot: 'bowl', wash: '#e9c48a', extra: ['onion', 'tomato'],
      steps: [ADD('butter', '그릇에 버터를 넣어요', { at: [-20, 12] }), ADD('sugar', '설탕을 부어요', { at: [17, -15] }), ADD('egg', '달걀을 톡톡 깨 넣어요', { r: 20, at: [-12, -20] }), ADD('flour', '밀가루를 부어요', { r: 0.5, at: [12, 16] }),
        MIX('반죽을 잘 섞어요'), ADD('chip', '초코칩을 솔솔 뿌려요', { spread: 0.7 }), TAP('동글동글 빚어요', '빚기', '🍪', 4, 'ball', { to: 'tray' }), COOK('오븐에 구워요', '굽기', 'oven')] },
  ];
  const ORD = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째', '여덟째', '아홉째', '열째'];
  const COOK_N = 8; // 익힐 때 흔들거나 젓는 횟수
  // 익히는 법: 팬은 흔들고, 냄비는 젓고, 오븐과 믹서는 꾹 누르고 있는다
  const COOKHOW = { pan: '팬을 잡고 흔들흔들 흔들어요!', fry: '팬을 잡고 흔들흔들 흔들어요!', boil: '숟가락으로 빙글빙글 저어요!', oven: '꾹 누르고 다 익을 때까지 기다려요!', blend: '꾹 누르고 있으면 윙 갈려요!' };
  // 손질마다의 몸짓. drag 는 물건을 잡아 그릇으로, swipe 는 그 쪽으로 쓱
  const FXHOW = { flip: ['swipe', 'up'], eggflip: ['swipe', 'up'], fishflip: ['swipe', 'up'], roll: ['swipe', 'any'], slice: ['swipe', 'down'], half: ['swipe', 'down'], spread: ['swipe', 'any'], press: ['tap'], halfmoon: ['tap'], pinch: ['drag'], fill: ['drag'], skewer: ['drag'] }; // 나머지는 문지르기
  /** 요리하는 손(요리 학원 · 우리 집 부엌이 같이 쓴다). main 은 .ck-main, pot 은 그릇 */
  function ckHands(main, pot, sfx) {
    const H = window.Hands, potZ = () => H.zone(pot, 0.5, 0.5, 0.42), z = (el, r) => () => H.zone(el, 0.5, 0.5, r || 0.5);
    let cur = null;
    const clear = () => { if (cur) cur.stop(); cur = null; };
    const go = (n, g, step, gap) => { clear(); cur = H.start({ host: main, n, g, sfx, step: async (i, info) => { const r = await step(i, info); if (r !== 'again') await new Promise((q) => { setTimeout(q, gap || 0); }); return r; } }); };
    const thing = (el, html, size) => ({ html, size, show: (on) => { el.style.opacity = on ? '' : 0; } });
    return { clear,
      /** 재료 칸에서 하나를 잡아 그릇으로. pick(단추) 가 false 면 틀린 재료라 제자리로 돌아간다 */
      tray: (btns, pick) => go(1, { k: 'drag', to: potZ, hint: () => H.zone(btns[0].parentNode, 0.5, 0.4), picks: btns.map((b) => { const i = b.querySelector('i'); return { b, at: z(b), item: thing(i, `<span class="ck-grab">${i.innerHTML}</span>`, 84) }; }) }, (i, info) => (pick(info.pick.b) ? undefined : 'again')),
      /** 그릇 위에 온 재료 손질하기 */
      work(h, step) {
        const I = h.I, hold = h.el.querySelector('.ck-hold'), at = z(hold, 0.55), n = h.n - h.i;
        if (n < 1) return;
        const sp = h.el.querySelector('.ck-sp'), g = I.act === 'crack' ? { k: 'tap', to: at } : I.act === 'shake' ? { k: 'shake', to: at, every: 2 } : I.act === 'drop' ? { k: 'drag', at, to: potZ, item: thing(hold, `<span class="ck-grab">${I.e}</span>`, 96) }
          : I.act === 'scoop' ? { k: 'drag', at, to: potZ, item: thing(sp, `<span class="ck-grab">${spoon(I.c)}</span>`, 90) } : { k: 'swipe', dir: 'down', to: at, need: 54 };
        h.quick = I.act === 'drop' || I.act === 'scoop'; // 손으로 옮겨 왔으니 다시 날리지 않는다
        go(n, g, step, 190);
      },
      /** 손질 차례(뒤집기 · 말기 · 빚기 …). tool: 옆에 있는 도구 그림 */
      fix(s, tool, step) {
        const [k, dir] = FXHOW[s.fx] || ['rub'], ic = tool.querySelector('i'), it = thing(ic, `<span class="ck-grab">${ic.innerHTML}</span>`, 84), at = z(ic, 0.9);
        go(s.n, k === 'swipe' ? { k, dir, to: potZ, need: 60 } : k === 'tap' ? { k, to: potZ } : { k, to: potZ, at, item: it, every: k === 'rub' ? 190 : 0 }, step, 160);
      },
      /** 익히기 */
      cook(s, step) {
        const hold = s.fx === 'oven' || s.fx === 'blend', boil = s.fx === 'boil';
        go(COOK_N, hold ? { k: 'hold', to: potZ, ms: 330 } : boil ? { k: 'rub', to: potZ, at: potZ, item: { html: `<span class="ck-grab">${spoon()}</span>`, size: 90 }, every: 150 } : { k: 'shake', to: potZ, every: 2, ring: 0 }, step);
      },
      /** 도구를 잡아 그릇으로 가져오기(접시에 담기 · 어른 부르기) */
      bring(tool, step) { const ic = tool.querySelector('i'); go(1, { k: 'drag', at: z(ic, 0.9), to: potZ, item: thing(ic, `<span class="ck-grab">${ic.innerHTML}</span>`, 90) }, step); },
    };
  }
  const LEVELS = {
    fry: ['조금 익었어요', '거의 다 익었어요', '다 익었어요!'],
    pan: ['조금 구워졌어요', '노릇노릇해져요', '다 구워졌어요!'],
    oven: ['조금 구워졌어요', '노릇노릇해져요', '다 구워졌어요!'],
    boil: ['끓기 시작해요', '보글보글 끓어요', '다 끓었어요!'],
    blend: ['조금 갈렸어요', '곱게 갈리고 있어요', '다 갈렸어요!'],
  };

  // ── 그릇 안 그림 (SVG, 가운데가 0,0 · 그릇 가장자리가 ±100) ──
  const NS = 'http://www.w3.org/2000/svg';
  const RAD = { bowl: 57, pan: 62, pot: 72, cup: 72, plate: 54, board: 80, tray: 80 };
  const f1 = (v) => Math.round(v * 10) / 10;
  const f2 = (v) => Math.round(v * 100) / 100;
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const lerp = (a, b, t) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`; };
  /** 울퉁불퉁한 동그라미 (반죽 · 흰자 · 소스 얼룩) */
  function blob(r, bump = 0.12, n = 10) {
    const p = [];
    for (let i = 0; i < n; i++) { const a = i / n * TAU, q = r * (1 + rnd(-bump, bump)); p.push([Math.cos(a) * q, Math.sin(a) * q]); }
    const mid = (a, b) => [f1((a[0] + b[0]) / 2), f1((a[1] + b[1]) / 2)];
    let d = `M${mid(p[n - 1], p[0])}`;
    for (let i = 0; i < n; i++) d += `Q${p[i].map(f1)} ${mid(p[i], p[(i + 1) % n])}`;
    return `${d}Z`;
  }
  /** 밥알 */
  function grains(n, c, rx, ry) {
    let d = '';
    for (let i = 0; i < n; i++) {
      const t = rnd(0, TAU);
      let x, y;
      if (ry) { x = rnd(-rx, rx); y = rnd(-ry, ry); } else { const a = rnd(0, TAU), q = rx * Math.sqrt(Math.random()); x = Math.cos(a) * q; y = Math.sin(a) * q; }
      d += `M${f1(x)} ${f1(y)}l${f1(Math.cos(t) * 3.2)} ${f1(Math.sin(t) * 3.2)}`;
    }
    return `<path d="${d}" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`;
  }
  // 썬 조각 · 알갱이 하나 (가운데가 0,0)
  const SH = {
    carrot: '<rect x="-11" y="-2.3" width="22" height="4.6" rx="2" fill="#f58a1f"/><rect x="-8" y="-1.5" width="14" height="1.3" rx=".6" fill="#ffb866"/>',
    carrotL: '<rect x="-21" y="-3" width="42" height="6" rx="2.4" fill="#f58a1f"/><rect x="-17" y="-2" width="30" height="1.6" rx=".8" fill="#ffb866"/>',
    cucL: '<rect x="-21" y="-3.2" width="42" height="6.4" rx="2.6" fill="#a5dc7c" stroke="#3f9142" stroke-width="1.4"/>',
    leaf: '<path d="M-10 0Q-4-8 6-5Q12-2 9 3Q2 9-6 5Z" fill="#3f9a4a"/><path d="M-8 1Q0-2 8 0" stroke="#2c7a37" stroke-width="1.2" fill="none"/>',
    mush: '<path d="M-9 0Q-9-9 0-9Q9-9 9 0Q4 2 2.6 2L3 8Q0 10-3 8L-2.6 2Q-4 2-9 0Z" fill="#f3e3c9" stroke="#a9794a" stroke-width="1.3" stroke-linejoin="round"/><path d="M-6-2Q0-7 6-2" stroke="#c9a37a" stroke-width="1.2" fill="none"/>',
    onion: '<path d="M-9 4Q0-10 9 4" stroke="#f6eef8" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="M-9 2.4Q0-11.6 9 2.4" stroke="#c9a2d6" stroke-width="1.1" fill="none" stroke-linecap="round"/>',
    tomato: '<circle r="10" fill="#e23b2c"/><circle r="7.6" fill="#f4664f"/><path d="M0-5.5V5.5M-4.8-2.7L4.8 2.7M-4.8 2.7L4.8-2.7" stroke="#e23b2c" stroke-width="1.6" stroke-linecap="round"/><circle r="1.6" fill="#ffd9a8"/>',
    banana: '<circle r="8" fill="#fff2bd" stroke="#eecb62" stroke-width="1.5"/><circle r="1" cx="-1.7" cy=".6" fill="#b89a55"/><circle r="1" cx="1.7" cy=".6" fill="#b89a55"/><circle r="1" cy="-1.9" fill="#b89a55"/>',
    choco: '<rect x="-6.5" y="-6.5" width="13" height="13" rx="2" fill="#6b3f26"/><rect x="-4.5" y="-4.5" width="9" height="4" rx="1" fill="#8d5a3d"/>',
    chip: '<circle r="3.7" fill="#4d2a18"/><circle r="1.2" cx="-1" cy="-1" fill="#80503a"/>',
    corn: '<rect x="-3.5" y="-2.9" width="7" height="5.8" rx="2.5" fill="#ffd23b" stroke="#e0a81c" stroke-width=".9"/>',
    salt: '<circle r="1.25" fill="#fff" stroke="#d9d2c4" stroke-width=".4"/>',
    ice: '<rect x="-8" y="-8" width="16" height="16" rx="3.6" fill="#d8f1ff" fill-opacity=".88" stroke="#fff" stroke-width="1.7"/><path d="M-4.5-1L-1-4.5" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>',
    tteok: '<rect x="-12" y="-4.5" width="24" height="9" rx="4.5" fill="#fffaf0" stroke="#dfd0b4" stroke-width="1.3"/>',
    eomuk: '<path d="M-10-6L10-4L8 7L-9 6Z" fill="#eebd78" stroke="#c48a42" stroke-width="1.3" stroke-linejoin="round"/>',
    shred: '<rect x="-7" y="-1.5" width="14" height="3" rx="1.5" fill="#fff0b0" stroke="#efce6c" stroke-width=".6"/>',
    half: '<ellipse rx="9.5" ry="12" fill="#fff" stroke="#e3d6bf" stroke-width="1.3"/><circle r="5.4" cy="1" fill="#ffc533"/>',
    gimbap: '<circle r="11" fill="#1d2b24"/><circle r="9" fill="#fffdf6"/><rect x="-5.2" y="-4.6" width="4.8" height="4.8" rx="1" fill="#f58a1f"/><rect x=".4" y="-4.6" width="4.8" height="4.8" rx="1" fill="#a5dc7c"/><rect x="-4.4" y="1" width="8.8" height="3.8" rx="1" fill="#ffd84a"/>',
  };
  // 통째로 얹는 것
  const SHEET = {
    gim: () => '<rect x="-72" y="-62" width="144" height="124" rx="4" fill="#1d2b24"/><path d="M-58-44h30M-8-26h44M-52 6h34M12 30h40M-30 48h30M20-48h30" stroke="#324a3d" stroke-width="2" stroke-linecap="round"/>',
    riceflat: () => `<rect x="-66" y="-50" width="132" height="100" rx="9" fill="#fffdf6" stroke="#e2d9c6" stroke-width="1.5"/>${grains(70, '#e2d9c6', 60, 44)}`,
    jidan: () => '<rect x="-64" y="-4.5" width="128" height="9" rx="3" fill="#ffd84a" stroke="#e6b422" stroke-width="1.2"/>',
    bread: () => '<rect x="-48" y="-46" width="96" height="92" rx="17" fill="#f8e8c0" stroke="#c98c45" stroke-width="5"/><path d="M-30-22h4M-8-30h4M18-18h4M-22 6h4M6-2h4M24 14h4M-12 26h4" stroke="#ead29c" stroke-width="3" stroke-linecap="round"/>',
    lettuce: () => `<path d="${blob(57, 0.09, 18)}" fill="#7ccf5c" stroke="#4ea83f" stroke-width="3"/><path d="M-36 0Q0-14 36 0M-26 20Q0 8 26 20M-26-22Q0-32 26-22" fill="none" stroke="#5db94a" stroke-width="2.5" stroke-linecap="round"/>`,
    cheese: () => '<rect x="-40" y="-40" width="80" height="80" rx="5" fill="#ffd23b" stroke="#eab01c" stroke-width="2" transform="rotate(45)"/><circle cx="-12" cy="-8" r="5" fill="#f2b92a"/><circle cx="14" cy="10" r="6.5" fill="#f2b92a"/><circle cx="6" cy="-24" r="3.5" fill="#f2b92a"/>',
    ham: () => `<path d="${blob(46, 0.05, 14)}" fill="#f7a6a0" stroke="#e17f7a" stroke-width="3"/><path d="M-20-10q10-8 22 0M-6 16q10 6 22-2" fill="none" stroke="#fbc7c2" stroke-width="3" stroke-linecap="round"/>`,
    dough: () => `<g class="sc-bk"><path d="${blob(70, 0.035, 16)}" fill="#f6e4bc" stroke="#e2c188" stroke-width="4"/><ellipse cx="-22" cy="-26" rx="20" ry="11" fill="#fff" fill-opacity=".4" transform="rotate(-25 -22 -26)"/></g>`,
    sauce: () => `<path d="${blob(58, 0.06, 14)}" fill="#d8432b"/><path d="M-30-8q14-12 30-2M-8 22q16 8 30-6" fill="none" stroke="#ec6a50" stroke-width="4" stroke-linecap="round"/>`,
    fried: () => `<path d="${blob(19, 0.15, 9)}" fill="#fff" stroke="#e7b56a" stroke-width="2"/><circle r="7" cx="1.5" cy="-1" fill="#ffb300" stroke="#f09800" stroke-width="1"/><ellipse rx="2" ry="1.2" cx="-.5" cy="-3.4" fill="#fff" fill-opacity=".8"/>`,
  };
  const MELT = { pile: 1, egg: 1, pat: 1, dollop: 1, drizzle: 1 }; // 섞으면 흔적 없이 녹아드는 것
  /** 처음에는 아주 작게 두었다가 키운다 (transition 은 .sc-grow) */
  const size = (el, k) => {
    if (!el.style.transform) { el.style.transform = 'scale(0.01)'; el.getBoundingClientRect(); }
    el.style.transform = `scale(${f2(k)})`;
  };
  // 재료가 그릇에 들어온 모습. i 번째(1…n) 누름마다 불린다 — 누를수록 차오르고 쌓인다
  const LOOK = {
    liquid(sc, o, i, n) { // 차오르는 물 · 우유
      if (i === 1) {
        const R = sc.R * 0.95;
        sc.cur = sc.g('liq', `<circle r="${f1(R)}" fill="${o.c}" stroke="rgba(90,70,40,.16)" stroke-width="2"/><path d="M${f1(-R * 0.62)} ${f1(-R * 0.22)}Q${f1(-R * 0.5)} ${f1(-R * 0.6)} ${f1(-R * 0.12)} ${f1(-R * 0.68)}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/>`, 'sc-grow', o);
      }
      size(sc.cur, Math.sqrt(i / n));
    },
    pile(sc, o, i, n) { // 소복이 쌓이는 가루 · 밥
      if (i === 1) {
        const r = sc.R * (o.r || 0.6);
        sc.cur = sc.g('bits', `<path d="${blob(r, 0.06, 13)}" fill="${o.c}" stroke="${o.c2}" stroke-width="2"/>${o.grain ? grains(60, o.c2, r * 0.88) : `<path d="${blob(r * 0.5, 0.1)}" fill="${o.c2}" fill-opacity=".45" transform="translate(${f1(r * 0.14)} ${f1(r * 0.16)})"/>`}`, 'sc-grow', o);
      }
      size(sc.cur, Math.sqrt(i / n));
    },
    bits(sc, o, i, n) { // 썬 조각 · 알갱이
      if (i === 1) {
        sc.cur = sc.g('bits', o.melty ? `<path class="sc-melt" d="${blob(55, 0.07, 14)}"/>` : '', o.melty ? 'sc-raw' : '', {});
        if (!o.in && !o.row) sc.pts = [];
      }
      const per = o.per || 2, k = o.sc ? ` scale(${o.sc})` : '';
      for (let j = 0; j < per; j++) {
        const [x, y, a] = sc.spot(o, (i - 1) * per + j);
        sc.cur.insertAdjacentHTML('beforeend', `<g class="sc-pc" style="transform:translate(${x}px,${y}px) rotate(${a}deg)${k}"><g class="sc-pop">${SH[o.sh]}</g></g>`);
      }
    },
    sheet(sc, o, i, n) { // 통째로 얹는 것 · 넓게 펴 바르는 것
      if (i === 1) {
        sc.cur = sc.g('bits', SHEET[o.sh](), 'sc-grow', o);
        if (o.ref) sc.ref[o.ref] = sc.cur;
      }
      size(sc.cur, (o.s0 || 1) * Math.sqrt(i / n));
    },
    egg(sc, o, i, n) { // 깨 넣은 날달걀 — 익히면 흰자가 하얗게 굳는다
      if (i < n) return false;
      const r = o.r || 30, w = blob(r, 0.16, 9);
      sc.cur = sc.g('bits', `<path class="sc-white" d="${w}"/><path class="sc-crisp" d="${w}"/><circle class="sc-yolk" r="${f1(r * 0.34)}" cx="${f1(r * 0.08)}" cy="${f1(-r * 0.05)}"/><ellipse rx="${f1(r * 0.1)}" ry="${f1(r * 0.06)}" cx="${f1(-r * 0.04)}" cy="${f1(-r * 0.19)}" fill="#fff" fill-opacity=".85"/>`, 'sc-grow', o);
      size(sc.cur, 1);
    },
    pat(sc, o) { // 버터 한 조각 — 뜨거운 데서는 녹아 퍼진다
      const el = sc.cur = sc.g('bits', `<path class="sc-pool" d="${blob(o.pool || 22, 0.14)}"/><g class="sc-pat"><rect x="-17" y="-12" width="34" height="24" rx="4.5" fill="#ffe26a" stroke="#eac33d" stroke-width="1.8"/><rect x="-13" y="-8.5" width="18" height="5" rx="2.5" fill="#fff6c4"/></g>`, 'sc-grow', o);
      size(el, 1);
      if (o.melts) after(600, () => el.classList.add(o.melts > 1 ? 'melt2' : 'melt1'));
    },
    dollop(sc, o, i, n) { // 한 숟가락 (고추장 · 꿀)
      if (i === 1) sc.cur = sc.g('bits', '', '', o);
      const el = sc.cur, j = i - 1;
      el.insertAdjacentHTML('beforeend', `<g class="sc-pc" style="transform:translate(${f1(rnd(-6, 6) * j)}px,${f1(rnd(-6, 6) * j)}px)"><g class="sc-pop"><path d="${blob(o.r || 12, 0.14)}" fill="${o.c}"/><ellipse rx="4" ry="2.2" cx="-3" cy="-4" fill="#fff" fill-opacity=".45"/></g></g>`);
      if (o.tint && i === n) after(500, () => { const c = $('.sc-liq circle', sc.svg); if (c) c.style.fill = o.tint; el.style.transition = 'opacity .9s'; el.style.opacity = 0; });
    },
    drizzle(sc, o, i, n) { // 지그재그로 뿌리는 시럽
      if (i === 1) {
        const w = o.w || 34;
        let d = `M${-w} ${f1(-w * 0.8)}`;
        for (let r = 0; r < 5; r++) d += `L${r % 2 ? -w : w} ${f1(-w * 0.8 + (r + 0.5) * w * 0.36)}`;
        sc.cur = sc.g('bits', `<path class="sc-drz" pathLength="100" d="${d}" stroke="${o.c}"/>`, '', o);
        sc.cur.getBoundingClientRect();
      }
      $('path', sc.cur).style.strokeDashoffset = f1(100 - 100 * i / n);
    },
    cake(sc, o, i, n) { // 팬에 부은 반죽 (팬케이크)
      if (i === 1) {
        let holes = '';
        for (let j = 0; j < 11; j++) { const a = rnd(0, TAU), q = 46 * Math.sqrt(Math.random()); holes += `<circle cx="${f1(Math.cos(a) * q)}" cy="${f1(Math.sin(a) * q)}" r="${f1(rnd(1.6, 3.4))}"/>`; }
        sc.cur = sc.ref.cake = sc.g('bits', `<g class="sc-flip"><path class="sc-cake" d="${blob(56, 0.035, 16)}"/><circle class="sc-tan" r="42"/><g class="sc-holes">${holes}</g></g>`, 'sc-grow', o);
      }
      size(sc.cur, Math.sqrt(i / n));
    },
  };
  const CAKE = [['#e3a851', '#c98531', 0.5], ['#edc170', '#d49b46', 0.35], ['#dfa24c', '#c07a2a', 0.55]]; // 뒤집을 때마다 보이는 면: 바탕 · 구운 자국 · 자국 짙기
  let ckN = 0;
  function scene(pot, d) {
    const svg = $('.ck-scene', pot), id = `ck${++ckN}`;
    svg.innerHTML = `<defs><clipPath id="${id}r"><rect x="-100" y="-100" width="200" height="200"/></clipPath><clipPath id="${id}a"><path d="M-130-130H130L-130 130Z"/></clipPath><clipPath id="${id}b"><path d="M130 130V-130L-130 130Z"/></clipPath></defs>
      <g class="sc-spin"><g class="sc-liq"></g><g class="sc-mass"></g><g class="sc-bits"></g><g class="sc-top"></g></g><g class="sc-fx"></g>`;
    const L = (n) => $(`.sc-${n}`, svg), spin = L('spin');
    const done = (p) => { svg.style.setProperty('--done', p); pot.style.setProperty('--done', p); };
    const sc = {
      svg, pot: d.pot, R: RAD[d.pot], pts: [], ref: {}, cur: null, mixed: false, tossed: false,
      /** layer 에 한 덩이를 보탠다. o.at 자리에 놓고, 안쪽 <g>(크기 · 모양을 바꾸는 쪽)를 돌려준다 */
      g(layer, html, cls, o = {}) {
        const out = document.createElementNS(NS, 'g'), at = o.at || [0, 0];
        out.setAttribute('transform', `translate(${at[0]} ${at[1]})`);
        if (MELT[o.look]) out.setAttribute('data-m', 1);
        out.innerHTML = `<g class="${cls || ''}">${html}</g>`;
        L(layer === 'bits' && sc.mixed ? 'top' : layer).appendChild(out);
        return out.firstChild;
      },
      /** 조각 하나가 놓일 자리 [x, y, 돌린 각도] — 서로 덜 겹치는 데를 고른다 */
      spot(o, idx) {
        if (o.row) return [o.row[1] + o.row[2] * idx, o.row[0], Math.round(rnd(-3, 3))];
        const c = o.in || [0, 0, sc.R * (o.spread || 0.78)];
        let best = null, far = -1;
        for (let t = 0; t < 8; t++) {
          const a = rnd(0, TAU), r = c[2] * Math.sqrt(Math.random()), p = [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
          const near = sc.pts.reduce((m, q) => Math.min(m, Math.hypot(q[0] - p[0], q[1] - p[1])), 99);
          if (near > far) { far = near; best = p; }
        }
        sc.pts.push(best);
        return [f1(best[0]), f1(best[1]), Math.round(o.rot ? o.rot[0] + rnd(-o.rot[1], o.rot[1]) : rnd(0, 360))];
      },
      add(o, i, n) { return LOOK[o.look](sc, o, i, n) !== false; },
      /** 섞은 뒤의 빛깔 덩어리 (아직 안 보인다 — mix 가 드러낸다) */
      mass(c, grainy) {
        const R = sc.R * 0.95, m = L('mass');
        m.innerHTML = `<circle r="${f1(R)}" fill="${c}"/>${grainy ? grains(70, '#fbd3a2', R * 0.9) : ''}<path d="M${f1(-R * 0.55)} ${f1(R * 0.1)}Q${f1(-R * 0.3)} ${f1(-R * 0.45)} 0 ${f1(-R * 0.1)}T${f1(R * 0.55)} ${f1(-R * 0.15)}" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="4" stroke-linecap="round"/>`;
        m.style.opacity = 0;
      },
      /** p(0…1)만큼 섞인 모습. keep 이면 썬 조각은 남아서 골고루 흩어진다(비빔밥) */
      mix(p, keep) {
        L('mass').style.opacity = f2(p);
        L('liq').style.opacity = f2(1 - p);
        Array.from(L('bits').children).forEach((el) => { el.style.opacity = keep && !el.hasAttribute('data-m') ? 1 : f2(1 - p); });
        spin.style.transform = `rotate(${Math.round(p * 540)}deg)`;
        if (keep && p >= 0.35 && !sc.tossed) {
          sc.tossed = true;
          sc.pts = [];
          L('bits').querySelectorAll('.sc-pc').forEach((el) => { const [x, y, a] = sc.spot({ spread: 0.8 }); el.style.transform = `translate(${x}px,${y}px) rotate(${a}deg) scale(.8)`; });
        }
        if (p >= 1) sc.mixed = true;
      },
      /** 그릇을 바꾼다 (그릇 → 프라이팬 · 오븐 판). 안은 비운다 */
      swap(kind) {
        pot.classList.remove(sc.pot, 'hot', 'fire', 'oven');
        pot.classList.add(kind);
        Object.assign(sc, { pot: kind, R: RAD[kind], pts: [], ref: {}, cur: null, mixed: false, tossed: false });
        ['liq', 'mass', 'bits', 'top', 'fx'].forEach((n) => { const el = L(n); el.innerHTML = ''; el.removeAttribute('style'); el.removeAttribute('clip-path'); el.removeAttribute('class'); el.setAttribute('class', `sc-${n}`); });
        spin.style.transform = '';
        done(0);
        pot.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.3,1.4,.5,1)' });
      },
      /** 불을 켠다 */
      heat(fx) {
        if (fx === 'blend') { sc.mass(d.wash); return; }
        pot.classList.add('hot', fx === 'oven' ? 'oven' : 'fire');
      },
      cool() { pot.classList.remove('fire', 'oven', 'flare'); },
      /** 익힘 정도 p(0…1) */
      cook(fx, p) {
        done(f2(p));
        pot.classList.remove('flare'); pot.getBoundingClientRect(); pot.classList.add('flare');
        if (fx === 'blend') { sc.mix(p, false); spin.animate([{ transform: `rotate(${Math.round(p * 540) - 720}deg)` }, { transform: `rotate(${Math.round(p * 540)}deg)` }], { duration: 480, easing: 'ease-out' }); }
        if (fx === 'boil') sc.bubbles(Math.round(p * 12), 0, sc.R * 0.8, 2.6, 5);
        if (fx === 'fry') sc.bubbles(Math.round(p * 10), 39, 54, 1.4, 2.6);
        const k = sc.ref.cake;
        if (fx === 'pan' && k) sc.paint(lerp('#fff0c0', '#f9dd9c', p), lerp('#f0d58f', '#dca552', p), null, 0, p);
      },
      bubbles(n, r0, r1, s0, s1) {
        const fx = L('fx');
        while (fx.children.length < n) {
          const a = rnd(0, TAU), r = Math.sqrt(rnd(r0 * r0, r1 * r1));
          fx.insertAdjacentHTML('beforeend', `<g transform="translate(${f1(Math.cos(a) * r)} ${f1(Math.sin(a) * r)})"><circle class="sc-bub" r="${f1(rnd(s0, s1))}" style="animation-delay:${f2(-rnd(0, 1))}s"/></g>`);
        }
      },
      paint(fill, edge, tan, tanA, holes) {
        const k = sc.ref.cake, c = $('.sc-cake', k), t = $('.sc-tan', k);
        c.style.fill = fill; c.style.stroke = edge;
        if (tan) t.style.fill = tan;
        t.style.opacity = tanA;
        $('.sc-holes', k).style.opacity = f2(holes);
      },
      /** 그릇 안이 살짝 흔들린다 */
      jolt() { svg.animate([{ transform: 'none' }, { transform: 'translate(-3px, 2px)' }, { transform: 'translate(3px, -2px)' }, { transform: 'translate(-2px, 1px)' }, { transform: 'none' }], { duration: 300 }); },
      /** 칼이 내려왔다 사라진다 */
      knife(x, y) {
        const k = document.createElement('i');
        k.className = 'ck-chop'; k.textContent = '🔪';
        k.style.left = `${(x + 100) / 2}%`; k.style.top = `${(y + 100) / 2}%`;
        pot.appendChild(k);
        setTimeout(() => k.remove(), 420);
      },
      // ── 손으로 하는 일 (TAP 의 fx) ──
      flip(i) { // 팬케이크 뒤집기
        const f = $('.sc-flip', sc.ref.cake), [fill, tan, a] = CAKE[(i - 1) % CAKE.length];
        f.animate([{ transform: 'translateY(0) scaleY(1)' }, { transform: 'translateY(-36px) scaleY(.06)', offset: 0.5 }, { transform: 'translateY(0) scaleY(1)' }], { duration: 460, easing: 'ease-in-out' });
        after(230, () => sc.paint(fill, '#c98b3c', tan, a, 0));
      },
      spread(i, n) { size(sc.ref.dough, 0.34 + 0.66 * i / n); }, // 반죽 펴기
      roll(i, n) { // 김밥 말기: 아래에서부터 말려 올라간다
        const bits = L('bits'), bot = 62 - 124 * i / n, h = 14 + 16 * i / n, end = i >= n;
        bits.setAttribute('clip-path', `url(#${id}r)`);
        $(`#${id}r rect`, svg).setAttribute('height', f1(bot + 100));
        if (!sc.ref.log) sc.ref.log = sc.g('top', '', 'sc-log');
        sc.ref.log.innerHTML = `<rect x="-74" y="${f1(-h / 2)}" width="148" height="${f1(h)}" rx="${f1(Math.min(h / 2, 11))}" fill="#1d2b24"/><rect x="-64" y="${f1(-h / 2 + 3)}" width="128" height="3" rx="1.5" fill="#3d5648"/><ellipse cx="-73" rx="3.5" ry="${f1(h / 2 - 3)}" fill="#fffdf6"/><ellipse cx="73" rx="3.5" ry="${f1(h / 2 - 3)}" fill="#fffdf6"/>`;
        sc.ref.log.style.transform = `translateY(${end ? 0 : f1(bot)}px)`;
        if (end) bits.style.display = 'none';
      },
      slice(i, n) { // 김밥 썰기: 한 번에 한 도막씩 떨어지고, 다 썰면 속이 보이게 눕는다
        const log = sc.ref.log, m = n + 1, w = 148 / m;
        const lay = (cuts) => log.querySelectorAll('.sc-sl').forEach((el, j) => { el.style.transform = `translate(${f1((j - (m - 1) / 2) * w + (Math.min(j, cuts) - cuts / 2) * 6)}px,0px)`; });
        if (i === 1) {
          log.innerHTML = Array.from({ length: m }, () => `<g class="sc-sl"><g class="sc-side"><rect x="${f1(-w / 2)}" y="-15" width="${f1(w)}" height="30" rx="4" fill="#1d2b24"/><rect x="${f1(-w / 2 + 2)}" y="-12" width="${f1(w - 4)}" height="3" rx="1.5" fill="#3d5648"/></g><g class="sc-face"><g transform="scale(2.1)">${SH.gimbap}</g></g></g>`).join('');
          lay(0);
          log.getBoundingClientRect();
        }
        sc.knife((i - m / 2) * w, 0);
        lay(i);
        if (i >= n) after(380, () => { log.classList.add('cut'); log.querySelectorAll('.sc-sl').forEach((el, j) => { el.style.transform = `translate(${(j % 3 - 1) * 52}px,${j < 3 ? -27 : 27}px)`; }); });
      },
      half(i) { // 샌드위치 자르기: 금을 긋고, 두 쪽으로 가른다
        sc.knife(0, 0);
        if (i === 1) { sc.g('top', '<path d="M-62 62L62-62" stroke="#fff" stroke-width="3.5" stroke-dasharray="8 7" stroke-linecap="round"/>', 'sc-pop'); return; }
        const bits = L('bits'), html = bits.innerHTML;
        L('top').innerHTML = '';
        bits.setAttribute('class', 'sc-bits sc-still');
        bits.innerHTML = `<g class="sc-ha" clip-path="url(#${id}a)">${html}</g><g class="sc-hb" clip-path="url(#${id}b)">${html}</g>`;
        bits.getBoundingClientRect();
        bits.setAttribute('class', 'sc-bits sc-still split');
      },
      ball(i) { // 쿠키 반죽 빚기: 판에 하나씩 놓는다
        let chips = '';
        for (let j = 0; j < 6; j++) chips += `<g transform="translate(${f1(rnd(-13, 13))} ${f1(rnd(-13, 13))})">${SH.chip}</g>`;
        sc.g('bits', `<g class="sc-bk sc-cookie"><circle r="22" fill="${d.wash}" stroke="#cda265" stroke-width="2"/><ellipse cx="-7" cy="-9" rx="8" ry="4.5" fill="#fff" fill-opacity=".35"/>${chips}</g>`, 'sc-pop', { at: [i % 2 ? -38 : 38, i > 2 ? 36 : -36] });
      },
    };
    return sc;
  }

  reg({
    id: 'cook', name: '요리 학원', icon: '🧑‍🍳', color: '#ff9f43', desc: '차례대로 요리를 만들어요',
    note: () => `만든 요리 ${Object.keys(rec().cook || {}).length}/${DISHES.length}`,
    start(box) {
      const made = () => rec().cook || (rec().cook = {});
      const pic = (d) => { const a = api.EP[`dish_${d.id}`]; return a ? `<img src="${a.src}" alt="" draggable="false">` : '<span class="ck-noimg">🍽️</span>'; };
      let asked = false;

      function menu() {
        onBack = null;
        api.hush();
        hud('🧑‍🍳 요리 학원 · 무엇을 만들고 싶어요?');
        box.innerHTML = `<div class="ck-menu">
          <div class="ck-grid">${DISHES.map((d) => { const m = made()[d.id]; return `<button class="ck-dish" data-dish="${d.id}">${pic(d)}<b>${d.name}</b>${m ? `<i>${m.crown ? '👑' : '✔'}</i>` : ''}</button>`; }).join('')}</div></div>`;
        if (!asked) { asked = true; say(SAY.cookAsk); }
        box.querySelectorAll('[data-dish]').forEach((b) => b.addEventListener('click', () => { api.S.sfx('good'); kitchen(DISHES.find((d) => d.id === b.dataset.dish)); }));
      }

      function kitchen(d) {
        const mine = run;
        const alive = () => mine === run && box.contains(pot);
        onBack = () => { menu(); return true; };
        // hand: 지금 손에 든 재료 { I 재료, n 누를 횟수, i 누른 횟수, el, lock }
        let si = 0, miss = 0, busy = false, count = 0, stir = 0, stirAt = null, hand = null;
        const tray = shuffle([...new Set(d.steps.filter((s) => s.t === 'add' && !s.auto).map((s) => s.k))].concat(d.extra));
        hud('');
        box.innerHTML = `<div class="ck-kitchen">
          <div class="ck-steps"><b class="ck-name">${d.name}</b>${d.steps.map((s, i) => `<span class="ck-step"><i>${i + 1}</i>${s.t === 'add' ? `${ING[s.k].e} ${ING[s.k].n}` : `${s.icon} ${s.short}`}</span>`).join('')}</div>
          <div class="ck-main">
            <div class="ck-left"><div class="ck-spot"><div class="ck-pot ${d.pot}"><div class="ck-fire">🔥🔥🔥</div><svg class="ck-scene" viewBox="-100 -100 200 200"></svg><div class="ck-steam"><i></i><i></i><i></i></div>${pic(d).replace('<img ', '<img class="ck-final" hidden ')}</div></div></div>
            <div class="ck-right">
              <button class="ck-say"><i class="ck-num"></i><span></span><em>🔊</em></button>
              <div class="ck-tray">${tray.map((k) => `<button class="ck-ing" data-k="${k}"><i>${ING[k].e}</i><b>${ING[k].n}</b></button>`).join('')}</div>
              <div class="ck-act" hidden></div>
            </div>
          </div></div>`;
        const pot = $('.ck-pot', box), spot = $('.ck-spot', box), act = $('.ck-act', box), trayEl = $('.ck-tray', box), chips = box.querySelectorAll('.ck-step');
        const sc = scene(pot, d);
        const hands = ckHands($('.ck-main', box), pot, (k) => api.S.sfx(k));
        const step = () => d.steps[si];
        const tell = () => { const s = step(); say(SAY.step(si, s), s.t === 'cook' && COOKHOW[s.fx]); };
        const gauge = (k) => { const g = $('.ck-gauge i', act); if (g) g.style.width = `${clamp(k, 0, 1) * 100}%`; };
        const mid = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

        function show() {
          const s = step();
          chips.forEach((c, i) => { c.classList.toggle('done', i < si); c.classList.toggle('on', i === si); });
          chips[si].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
          $('.ck-num', box).textContent = si + 1;
          $('.ck-say span', box).textContent = s.say;
          if (s.to && sc.pot !== s.to) sc.swap(s.to);
          const choose = s.t === 'add' && !s.auto;
          trayEl.hidden = !choose; act.hidden = choose;
          pot.classList.toggle('stir', s.t === 'mix');
          count = 0; stir = 0; busy = false;
          act.innerHTML = '';
          if (s.t === 'mix') {
            act.innerHTML = '<p>👈 그릇 안을 손가락으로<br>빙글빙글 문질러요</p><div class="ck-gauge"><i></i></div>';
            sc.mass(d.wash, s.keep);
          } else if (s.t === 'tap') {
            act.innerHTML = `<div class="ck-do"><i>${s.icon}</i><b>${s.short}</b></div><div class="ck-gauge"><i></i></div>`;
          } else if (s.t === 'cook') {
            act.innerHTML = `<div class="ck-do"><i>${s.icon}</i><b>${s.short}</b></div><div class="ck-gauge lv"><i></i></div><small class="ck-lv">${COOKHOW[s.fx]}</small>`;
            sc.heat(s.fx);
          }
          const b = $('.ck-do', act);
          hands.clear();
          if (s.t === 'tap') hands.fix(s, b, tap); else if (s.t === 'cook') hands.cook(s, () => cook(b)); else if (choose) hands.tray([...trayEl.querySelectorAll('.ck-ing')], pickIng);
          tell();
          if (s.t === 'add' && s.auto) grab(null, s);
        }
        function next() {
          if (!alive()) return;
          api.S.sfx('good');
          sc.cool();
          si++;
          if (si < d.steps.length) { show(); return; }
          // 다 만든 모습을 잠깐 보여 주고 끝낸다
          busy = true;
          chips.forEach((c) => { c.classList.add('done'); c.classList.remove('on'); });
          after(900, () => { if (alive()) finish(); });
        }

        // ── 재료를 잡아 그릇으로 → 손수 손질하기 ──
        function pickIng(b) {
          if (busy || step().t !== 'add') return false;
          const k = b.dataset.k, want = step().k;
          if (k !== want) {
            miss++;
            api.S.sfx('nope'); api.FX.shake(b);
            say(SAY.turn(want));
            return false;
          }
          busy = true;
          api.S.sfx('pop');
          grab(b, step());
          return true;
        }
        /** 고른 재료가 그릇 위로 날아와 커진다. from 이 없으면(반죽 그릇처럼 고르지 않는 것) 그 자리에서 나타난다 */
        function grab(from, s) {
          const I = Object.assign({}, ING[s.k], s), el = document.createElement('div');
          el.className = `ck-hand h-${I.act}`;
          el.style.fontSize = `${Math.round(pot.clientWidth * 0.44)}px`;
          if (I.c) el.style.setProperty('--c', I.c);
          el.innerHTML = `<i class="ck-flow${I.act === 'shake' || I.dots ? ' dots' : ''}"></i><div class="ck-hold">${I.act === 'chop' ? '<i class="ck-cb"></i>' : ''}<span class="ck-ico">${I.e}</span>${I.act === 'chop' ? '<i class="ck-kn">🔪</i>' : I.act === 'scoop' ? `<i class="ck-sp">${spoon()}</i>` : ''}</div>`;
          spot.appendChild(el);
          const h = hand = { I, n: I.taps, i: 0, el, lock: true, go: 0 };
          const how = HOW[I.act](I);
          trayEl.hidden = true; act.hidden = false;
          act.innerHTML = `<p class="ck-how">👈 ${how}</p><div class="ck-pips">${'<i></i>'.repeat(h.n)}</div>`;
          const a = from ? mid(pot) : null, z = mid(el);
          el.animate([{ transform: a ? `translate(${Math.round(a[0] - z[0])}px, ${Math.round(a[1] - z[1])}px) scale(.45)` : 'scale(.3)', opacity: a ? 1 : 0 }, { transform: 'none', opacity: 1 }], { duration: 460, easing: 'cubic-bezier(.3,1.25,.5,1)' });
          after(420, () => { h.lock = false; if (from && I.act === 'drop') { h.quick = true; work(); } after(h.i ? 200 : 0, () => { if (hand === h) hands.work(h, work); }); }); // 올리기만 하는 재료는 끌어온 것이 벌써 한 번
          if (from) say(how);
        }
        const toss = (h, html, o) => api.FX.fly(html, mid(h.quick ? pot : $('.ck-hold', h.el)), mid(pot), Object.assign({ size: pot.clientWidth * 0.2, dur: 360, arc: 30 }, o));
        const bye = (h, ms) => after(ms, () => h.el.classList.add('bye'));
        const pourOut = (h, ms) => {
          $('.ck-flow', h.el).animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)', offset: 0.3 }, { clipPath: 'inset(0 0 0 0)', offset: 0.7 }, { clipPath: 'inset(100% 0 0 0)' }], { duration: ms });
          const g = ++h.go;
          h.el.classList.add('go');
          after(ms - 60, () => { if (h.go === g) h.el.classList.remove('go'); });
        };
        // 손질 한 번. [그릇에 닿는 때, 마지막 손질이 끝나는 때] (ms) 를 돌려준다
        const ACT = {
          crack(h, last) { // 톡, 톡, 쫙 — 금이 가다가 벌어지고 날달걀이 떨어진다
            api.S.sfx(last ? 'pop' : 'tap');
            $('.ck-hold', h.el).animate([{ transform: 'none' }, { transform: 'translateY(11%) rotate(-9deg)' }, { transform: 'none' }], { duration: 190 });
            h.el.dataset.c = h.i;
            if (!last) return [0, 0];
            h.el.classList.add('open');
            toss(h, '<i class="ck-rawegg"></i>', { size: pot.clientWidth * 0.3, dur: 420, arc: 0 });
            bye(h, 520);
            return [430, 950];
          },
          pour(h, last) { // 기울여서 붓는다
            api.S.sfx('step');
            pourOut(h, 620);
            if (last) bye(h, 700);
            return [300, 1000];
          },
          shake(h, last) { // 거꾸로 들고 톡톡 턴다
            api.S.sfx('step');
            $('.ck-hold', h.el).animate([{ transform: 'rotate(-140deg)' }, { transform: 'rotate(-126deg) translateX(9%)' }, { transform: 'rotate(-152deg) translateX(-7%)' }, { transform: 'rotate(-140deg)' }], { duration: 260 });
            pourOut(h, 460);
            if (last) bye(h, 520);
            return [260, 850];
          },
          chop(h, last) { // 칼로 한 도막씩 썬다
            api.S.sfx('tap');
            $('.ck-kn', h.el).animate([{ transform: 'none' }, { transform: 'translate(-34%, 34%) rotate(-36deg)', offset: 0.45 }, { transform: 'none' }], { duration: 210 });
            $('.ck-ico', h.el).style.clipPath = `inset(0 ${Math.round(h.i / h.n * 100)}% 0 0)`;
            toss(h, `<svg class="ck-svg" viewBox="-15 -15 30 30">${SH[h.I.sh]}</svg>`, { arc: 36 });
            if (last) bye(h, 260);
            return [360, 720];
          },
          drop(h, last) { // 집어서 올린다
            api.S.sfx('pop');
            toss(h, `<span class="ck-ico">${h.I.e}</span>`, { size: pot.clientWidth * 0.44, scale1: h.n > 1 ? 0.4 : 0.7, arc: 24 });
            if (last) bye(h, 0);
            return [350, 720];
          },
          scoop(h, last) { // 숟가락으로 떠 넣는다
            api.S.sfx('pop');
            $('.ck-sp', h.el).animate([{ transform: 'none' }, { transform: 'translate(-40%, 40%) rotate(-20deg)', offset: 0.5 }, { transform: 'none' }], { duration: 240 });
            toss(h, spoon(h.I.c), { size: pot.clientWidth * 0.24, dur: 420, arc: 50 });
            if (last) bye(h, 320);
            return [420, 820];
          },
        };
        function work() {
          const h = hand;
          if (!h || h.lock || !alive()) return;
          h.lock = true;
          const i = ++h.i, last = i >= h.n, pip = act.querySelectorAll('.ck-pips i')[i - 1];
          if (pip) pip.classList.add('on');
          const [hit, end] = ACT[h.I.act](h, last);
          after(hit, () => { if (alive() && sc.add(h.I, i, h.n)) sc.jolt(); });
          if (!last) { after(170, () => { h.lock = false; }); return; }
          after(end, () => { if (!alive()) return; h.el.remove(); hand = null; next(); });
        }
        $('.ck-say', box).addEventListener('click', () => { api.S.sfx('tap'); tell(); });

        // 섞기: 그릇 안을 문지른 만큼 찬다. 숟가락이 손가락을 따라다닌다
        const mixing = () => !hand && !busy && step() && step().t === 'mix';
        const stirTo = (e) => {
          let sp = $('.ck-mixsp', pot);
          if (!sp) { sp = document.createElement('i'); sp.className = 'ck-mixsp'; sp.innerHTML = spoon(); pot.appendChild(sp); }
          const r = pot.getBoundingClientRect();
          sp.style.left = `${e.clientX - r.left}px`; sp.style.top = `${e.clientY - r.top}px`;
        };
        pot.addEventListener('pointerdown', (e) => { if (mixing()) { stirAt = [e.clientX, e.clientY]; stirTo(e); try { pot.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ } } });
        pot.addEventListener('pointermove', (e) => {
          if (!stirAt || !mixing()) return;
          const dist = Math.hypot(e.clientX - stirAt[0], e.clientY - stirAt[1]);
          stirAt = [e.clientX, e.clientY];
          stirTo(e);
          const before = stir;
          stir = Math.min(1, stir + dist / (pot.clientWidth * 4.5));
          sc.mix(stir, step().keep);
          if (Math.floor(stir * 8) !== Math.floor(before * 8)) api.S.sfx('step');
          gauge(stir);
          if (stir >= 1) { busy = true; stirAt = null; const sp = $('.ck-mixsp', pot); if (sp) sp.remove(); next(); }
        });
        const lift = () => { stirAt = null; };
        pot.addEventListener('pointerup', lift);
        pot.addEventListener('pointercancel', lift);

        function tap() {
          if (busy) return;
          const s = step();
          count++;
          api.S.sfx('pop'); sc.jolt();
          sc[s.fx](count, s.n);
          gauge(count / s.n);
          if (count >= s.n) { busy = true; after(650, next); }
        }
        // 익히기: 누를 때마다 익힘 정도가 한 칸씩 올라간다
        function cook(b) {
          if (busy) return;
          const s = step(), p = ++count / COOK_N, lv = Math.floor(p * 3 + 0.001);
          api.S.sfx('step');
          b.animate([{ transform: 'scale(1)' }, { transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: 140 });
          sc.cook(s.fx, p);
          gauge(p);
          if (lv) $('.ck-lv', act).textContent = LEVELS[s.fx][lv - 1];
          if (count < COOK_N) return;
          busy = true;
          b.classList.add('on');
          $('.ck-lv', act).classList.add('ok');
          api.S.sfx('sparkle');
          after(800, next);
        }
        function finish() {
          const m = made()[d.id] || (made()[d.id] = { n: 0 });
          m.n++;
          if (!miss) m.crown = 1;
          const stars = prize('cook');
          api.persist();
          pot.classList.add('fin');
          const fin = $('.ck-final', pot);
          if (fin) fin.hidden = false;
          api.S.sfx('fanfare'); api.confetti(40);
          say(SAY.dish(d), stars && PRIZE_SAY);
          $('.ck-right', box).innerHTML = `<div class="ck-fin"><h2>${d.name} 완성!</h2>
            <p>${miss ? '차례대로 끝까지 잘 만들었어요.' : '한 번도 안 틀리고 만들었어요! 👑'}</p>${prizeHtml(stars)}
            <div class="play-btns"><button class="big-btn go" data-ck="menu">다른 요리</button><button class="big-btn ghost" data-ck="again">한 번 더</button></div></div>`;
          $('[data-ck="menu"]', box).addEventListener('click', () => { api.S.sfx('tap'); menu(); });
          $('[data-ck="again"]', box).addEventListener('click', () => { api.S.sfx('tap'); kitchen(d); });
        }
        show();
      }
      menu();
    },
  });

  // ── 운전 ──────────────────────────────────────────────────
  // 집에서 카페까지 4차선 길을 달린다. 차는 손가락을 따라 위아래(차선)로 움직이고, [속도] 를 누르고 있으면 빨라지고 [브레이크] 로 선다.
  // 앞차와 장애물을 피해 간다(부딪히면 쿵). 빨간불에 정지선을 넘으면 경찰차가 와서 벌점 10점을 준다.
  function drawCar(ctx, x, y, len, wid, o) {
    const l = len / 2, w = wid / 2;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(o.tilt || 0);
    ctx.fillStyle = 'rgba(0, 0, 0, .22)'; rr(ctx, -l + wid * 0.06, -w + wid * 0.14, len, wid, wid * 0.3); ctx.fill();
    ctx.fillStyle = '#23262f';
    for (const wx of [-0.6, 0.42]) for (const wy of [-1, 1]) { rr(ctx, wx * l, wy * w * 1.08 - wid * 0.09, len * 0.17, wid * 0.18, wid * 0.06); ctx.fill(); }
    ctx.fillStyle = o.color; ctx.strokeStyle = 'rgba(30, 30, 50, .55)'; ctx.lineWidth = Math.max(1.5, wid * 0.05);
    rr(ctx, -l, -w, len, wid, wid * 0.32); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, .22)'; rr(ctx, -l + len * 0.08, -w + wid * 0.1, len * 0.84, wid * 0.22, wid * 0.1); ctx.fill();
    if (o.face !== undefined) {
      // 내 차: 지붕 없는 차에 내 얼굴
      ctx.fillStyle = '#3a2f2a'; rr(ctx, -l * 0.5, -w * 0.72, len * 0.52, wid * 0.72, wid * 0.2); ctx.fill();
      ctx.fillStyle = '#bfe6ff'; rr(ctx, l * 0.5, -w * 0.7, len * 0.07, wid * 0.7, wid * 0.05); ctx.fill();
      const fr = wid * 0.36;
      ctx.save();
      ctx.rotate(-(o.tilt || 0));
      ctx.beginPath(); ctx.arc(-len * 0.03, 0, fr, 0, TAU); ctx.closePath();
      ctx.fillStyle = '#ffe0bd'; ctx.fill();
      if (o.face) { ctx.clip(); ctx.drawImage(o.face, -len * 0.03 - fr, -fr, fr * 2, fr * 2); }
      ctx.restore();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, wid * 0.05); ctx.beginPath(); ctx.arc(-len * 0.03, 0, fr, 0, TAU); ctx.stroke();
    } else {
      ctx.fillStyle = '#bfe6ff'; rr(ctx, -l * 0.62, -w * 0.76, len * 0.62, wid * 0.76, wid * 0.2); ctx.fill();
      ctx.fillStyle = o.roof || o.color; rr(ctx, -l * 0.4, -w * 0.62, len * (o.long ? 0.44 : 0.3), wid * 0.62, wid * 0.14); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, .25)'; rr(ctx, -l * 0.4, -w * 0.62, len * (o.long ? 0.44 : 0.3), wid * 0.2, wid * 0.1); ctx.fill();
    }
    if (o.police) {
      ctx.fillStyle = '#1d3f8f'; ctx.fillRect(-l * 0.95, -w * 0.12, len * 0.24, wid * 0.12); ctx.fillRect(l * 0.5, -w * 0.12, len * 0.2, wid * 0.12);
      const on = Math.floor(o.clock * 6) % 2;
      ctx.fillStyle = on ? '#ff3b3b' : '#7a1c1c'; rr(ctx, -len * 0.09, -w * 0.5, len * 0.08, wid * 0.24, 2); ctx.fill();
      ctx.fillStyle = on ? '#12307a' : '#3b8bff'; rr(ctx, -len * 0.09, w * 0.02, len * 0.08, wid * 0.24, 2); ctx.fill();
      ctx.fillStyle = on ? 'rgba(255, 60, 60, .28)' : 'rgba(60, 140, 255, .28)'; ctx.beginPath(); ctx.arc(-len * 0.05, 0, wid * 0.8, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#fff3a8'; for (const wy of [-1, 1]) { rr(ctx, l - len * 0.07, wy * w * 0.62 - wid * 0.09, len * 0.06, wid * 0.18, 2); ctx.fill(); }
    ctx.fillStyle = o.brake ? '#ff2d2d' : '#b3262b'; for (const wy of [-1, 1]) { rr(ctx, -l + len * 0.01, wy * w * 0.62 - wid * 0.1, len * 0.05, wid * 0.2, 2); ctx.fill(); }
    if (o.brake) { ctx.fillStyle = 'rgba(255, 60, 60, .35)'; for (const wy of [-1, 1]) { ctx.beginPath(); ctx.arc(-l, wy * w * 0.62, wid * 0.22, 0, TAU); ctx.fill(); } }
    ctx.restore();
  }

  reg({
    id: 'drive', name: '운전', icon: '🚗', color: '#e5567a', desc: '집에서 카페까지 달려요',
    note: () => { const r = rec().drive; return !r ? '신호를 잘 지켜요' : r.crown ? '👑 안전 운전 왕' : `${r.n}번 다녀왔어요`; },
    start(box) {
      // 길이의 단위 u: 차선 너비가 56. x 는 집에서부터 달린 길, y 는 길 위쪽 끝이 0.
      const LANE = 56, ROAD = LANE * 4, CARX = 118, LEN = 68, WID = 36, VMAX = 400, END = 11200, LIGHTS = [2100, 4400, 6800, 9100];
      const COLORS = ['#4d9bf0', '#ffb62e', '#5ccf8a', '#b085f5', '#ff8a5c', '#f2f4f8', '#39c4c9'];
      const SCENE = ['🌳', '🏡', '🌲', '🏪', '🌳', '🏫', '🌷', '🏥', '🌳', '⛽', '🏠', '🌲', '🏢', '🌻', '🏬', '🌳', '⛲'];
      const laneY = (i) => LANE * (i + 0.5);
      let G = { u: 1, top: 0, vw: 800 };
      let car, npcs, obs, lights, police, flying, state = 'intro', pen, bumps, clock = 0, nextSpawn, banner = null, shown = '';
      const keys = {}, held = { gas: false, brake: false };
      box.insertAdjacentHTML('beforeend', `<div class="dr-pedals"><button class="dr-pedal brake" data-k="brake"><i>🛑</i>브레이크</button><button class="dr-pedal gas" data-k="gas"><i>💨</i>속도</button></div>
        <div class="dr-talk" hidden></div>`);
      const talk = (html) => { const el = $('.dr-talk', box); el.innerHTML = html; el.hidden = !html; };
      box.querySelectorAll('.dr-pedal').forEach((b) => {
        const set = (on) => (e) => { e.preventDefault(); held[b.dataset.k] = on; b.classList.toggle('on', on); if (on) { try { b.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ } } };
        b.addEventListener('pointerdown', set(true));
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => b.addEventListener(t, set(false)));
        b.addEventListener('contextmenu', (e) => e.preventDefault());
      });
      function board(force) {
        const k = Math.round(clamp(car.x / END, 0, 1) * 50) * 2, key = `${k}|${pen}|${bumps}`;
        if (key === shown && !force) return;
        shown = key;
        hud(`<span class="dr-hud"><span class="dr-way">🏠<span class="dr-bar"><i style="width:${k}%"></i><em style="left:${k}%">🚗</em></span>☕</span><span class="dr-pen${pen ? ' bad' : ''}">벌점 <b>${pen}</b>점</span></span>`);
      }
      function reset() {
        car = { x: 0, y: laneY(1), ty: laneY(1), v: 0, blink: 0, tilt: 0 };
        npcs = []; flying = []; police = null; pen = 0; bumps = 0; banner = null; nextSpawn = 420;
        lights = LIGHTS.map((x, i) => ({ x, s: 'green', t: 0, armed: i === 0 || Math.random() < 0.75, hit: false, peds: [] }));
        obs = [];
        for (let x = 760; x < END - 700; x += rnd(520, 880)) {
          if (!lights.some((l) => x > l.x - 560 && x < l.x + 300)) obs.push({ x, lane: Math.floor(rnd(0, 4)), kind: pick(['cone', 'rock', 'bar']), hit: false });
        }
        talk('');
        state = 'drive';
        board(true);
        say(SAY.go);
      }
      function bump() {
        if (car.blink > 0) return;
        bumps++; car.blink = 1.3;
        api.S.sfx('bump'); api.FX.shake(st.v.cv, 'shake-soft');
        banner = { text: '쿵! 조심해요', color: '#ffd9d9', t: 0, life: 1 };
        board();
      }
      function caught(l) {
        state = 'police';
        pen += 10;
        police = { x: car.x - CARX - 90, y: clamp(car.y + (car.y > ROAD / 2 ? -LANE : LANE), 24, ROAD - 24), phase: 'come', t: 0, light: l };
        api.S.sfx('nope');
        talk('🚓 삐뽀삐뽀! 빨간불에는 멈춰야 해요.<b>벌점 10점</b>');
        say(SAY.police);
        board();
      }
      function finish() {
        state = 'end';
        const r = rec(), d = r.drive || (r.drive = { n: 0 });
        d.n++;
        const safe = !pen && !bumps;
        if (safe) d.crown = 1;
        const stars = prize('drive');
        api.persist();
        api.S.sfx('fanfare'); api.confetti(40);
        say(safe ? SAY.arriveSafe : SAY.arrive, stars && PRIZE_SAY);
        result({ icon: safe ? '👑' : '☕', title: '카페에 도착!', sub: safe ? '신호도 잘 지키고 한 번도 안 부딪혔어요.<br><b>안전 운전 왕!</b>' : `벌점 <b>${pen}점</b> · 쿵 <b>${bumps}번</b><br>다음에는 더 안전하게 가 봐요.`, again: reset, stars });
      }

      const st = stage(box, {
        layout(v) {
          const lane = Math.min(v.H * 0.135, v.W * 0.062);
          G = { u: lane / LANE, top: (v.H - lane * 4) / 2, vw: v.W / (lane / LANE) };
        },
        down(p) { if (state === 'drive') car.ty = (p.y - G.top) / G.u; },
        move(p, pressed) { if (pressed && state === 'drive') car.ty = (p.y - G.top) / G.u; },
        key(code, on) { keys[code] = on; },
        update(dt) {
          clock += dt;
          if (banner && (banner.t += dt) > banner.life) banner = null;
          if (state === 'intro' || state === 'end') return;
          const front0 = car.x + LEN / 2;
          const gas = held.gas || keys.ArrowRight, brake = held.brake || keys.ArrowLeft || keys.Space;
          car.braking = false;
          if (state === 'drive') {
            if (brake) { car.v = Math.max(0, car.v - 800 * dt); car.braking = true; }
            else if (gas) car.v = Math.min(VMAX, car.v + 230 * dt);
            else car.v = Math.max(0, car.v - 45 * dt);
            if (keys.ArrowUp) car.ty -= 260 * dt;
            if (keys.ArrowDown) car.ty += 260 * dt;
            if (car.x > END - 460) { state = 'arrive'; car.ty = laneY(3); }
          } else if (state === 'police') { car.v = Math.max(0, car.v - 900 * dt); car.braking = true; }
          else if (state === 'arrive') {
            car.v = Math.max(Math.min(car.v, VMAX * 0.6), 90);
            car.v = Math.min(car.v, Math.max(40, (END - car.x) * 1.8));
            car.braking = END - car.x < 160;
            if (car.x >= END) { car.v = 0; car.x = END; state = 'parked'; after(500, finish); }
          } else car.v = 0;
          car.ty = clamp(car.ty, WID / 2 + 4, ROAD - WID / 2 - 4);
          const dy = car.ty - car.y;
          car.y += clamp(dy, -460 * dt, 460 * dt);
          car.tilt += (clamp(dy / 60, -1, 1) * 0.2 * (car.v > 30 ? 1 : 0.3) - car.tilt) * Math.min(1, dt * 12);
          car.x += car.v * dt;
          car.blink = Math.max(0, car.blink - dt);
          const front = car.x + LEN / 2;

          // 신호등 · 건널목
          for (const l of lights) {
            const dist = l.x - front;
            if (l.s === 'green' && l.armed && dist < 700 && dist > 160) { l.s = 'yellow'; l.t = 1.3; l.armed = false; say(SAY.yellow); }
            else if (l.s === 'yellow' && (l.t -= dt) <= 0) {
              l.s = 'red'; l.t = 4.2;
              l.peds = ['🦆', '🐥', '🐥'].map((e, i) => ({ e, x: l.x + 34 + i * 12, y: -26 - i * 30 }));
              api.S.sfx('nope'); say(SAY.red);
            } else if (l.s === 'red' && state !== 'police' && (l.t -= dt) <= 0) {
              l.s = 'green';
              if (dist > -120 && dist < 520) { api.S.sfx('good'); say(SAY.green); banner = { text: SAY.green, color: '#9df5c4', t: 0, life: 1.2 }; }
            }
            if (state === 'drive' && l.s === 'red' && !l.hit && front0 <= l.x + 8 && front > l.x + 8) { l.hit = true; caught(l); }
            for (const p of l.peds) {
              const sp = (l.s === 'red' ? 82 : 260) * dt;
              const blocked = Math.abs(car.x - p.x) < LEN / 2 + 16 && p.y < car.y && p.y + sp > car.y - WID / 2 - 20;
              if (!blocked) p.y += sp;
            }
            if (l.peds.length && l.peds.every((p) => p.y > ROAD + 40)) l.peds = [];
          }

          // 경찰차: 옆에 와서 서고, 벌점을 주고, 먼저 떠난다
          if (police) {
            police.t += dt;
            if (police.phase === 'come') {
              const d = car.x - 6 - police.x;
              police.x += Math.min(d, Math.max(140, d * 3.2) * dt + car.v * dt);
              if (d < 3 && car.v < 5) { police.phase = 'talk'; police.t = 0; }
            } else if (police.phase === 'talk' && police.t > 3) {
              police.phase = 'go'; police.t = 0; police.v = 0;
              talk('');
              police.light.s = 'green'; police.light.t = 0;
              state = 'drive';
              say(SAY.greenGo);
            } else if (police.phase === 'go') {
              police.v = Math.min(560, police.v + 500 * dt); police.x += police.v * dt;
              if (police.x > car.x + G.vw) police = null;
            }
          }

          // 다른 차: 앞쪽에서 천천히 달린다. 빨간불에 서고, 장애물은 옆 차선으로 비켜 간다.
          if (state === 'drive' && car.x > nextSpawn && car.x < END - 1300) {
            nextSpawn = car.x + rnd(250, 470);
            const x = car.x - CARX + G.vw + 90;
            const free = [0, 1, 2, 3].filter((i) => !npcs.some((n) => n.lane === i && Math.abs(n.x - x) < 190) && !obs.some((o) => o.lane === i && Math.abs(o.x - x) < 150));
            if (free.length) {
              const long = Math.random() < 0.18, v = rnd(110, 200);
              npcs.push({ x, lane: pick(free), y: 0, v, cruise: v, long, len: long ? 104 : 66, color: long ? '#ffcf3d' : pick(COLORS), init: true });
            }
          }
          for (const n of npcs) {
            if (n.init) { n.y = laneY(n.lane); n.init = false; }
            const nf = n.x + n.len / 2;
            let want = n.cruise;
            const l = lights.find((q) => q.x + 2 >= nf);
            if (l && l.s !== 'green' && l.x - nf < 250) want = Math.min(want, Math.max(0, (l.x - 10 - nf) * 2.6));
            for (const m of npcs.concat([{ x: car.x, y: car.y, len: LEN, v: car.v }])) {
              if (m === n || m.x <= n.x || Math.abs(m.y - n.y) > 40) continue;
              const gap = m.x - m.len / 2 - nf;
              if (gap < 120) want = Math.min(want, gap < 18 ? 0 : m.v + (gap - 50) * 1.5);
            }
            const o = obs.find((q) => !q.hit && q.lane === n.lane && q.x > n.x && q.x - nf < 210);
            if (o) n.lane += n.lane < 2 ? 1 : -1;
            want = Math.max(0, want);
            n.braking = want < n.v - 4;
            n.v += clamp(want - n.v, -700 * dt, 180 * dt);
            n.x += n.v * dt;
            n.y += clamp(laneY(n.lane) - n.y, -80 * dt, 80 * dt);
          }
          npcs = npcs.filter((n) => n.x > car.x - CARX - 260 && n.x < car.x + G.vw + 900);

          // 부딪힘
          if (state === 'drive') {
            for (const n of npcs) {
              const ox = (LEN + n.len) / 2 - 6 - Math.abs(car.x - n.x), oy = WID - 4 - Math.abs(car.y - n.y);
              if (ox <= 0 || oy <= 0) continue;
              bump();
              if (car.x < n.x && ox < oy * 1.6) { car.x -= ox + 2; car.v = Math.min(car.v, n.v) * 0.4; }
              else { const s = car.y >= n.y ? 1 : -1; car.y += s * (oy + 1); car.ty = car.y; car.v *= 0.6; }
            }
            for (const o of obs) {
              if (o.hit || Math.abs(car.x - o.x) > LEN / 2 + 16 || Math.abs(car.y - laneY(o.lane)) > WID / 2 + 15) continue;
              o.hit = true;
              bump();
              car.v *= 0.25;
              flying.push({ kind: o.kind, x: o.x, y: laneY(o.lane), vx: car.v + 260, vy: (car.y > laneY(o.lane) ? -1 : 1) * rnd(120, 220), rot: 0, t: 0 });
            }
          }
          for (const f of flying) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += dt * 9; }
          flying = flying.filter((f) => f.t < 1);
          board();
        },
        draw(ctx, v) {
          const { W, H } = v, u = G.u;
          ctx.fillStyle = '#8fd67a'; ctx.fillRect(0, 0, W, H);
          if (!car) return;
          const cam = car.x - CARX, sx = (x) => (x - cam) * u, sy = (y) => G.top + y * u;
          const emoji = (e, x, y, size, base = 'bottom') => { ctx.font = `${size * u}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = base; ctx.fillText(e, sx(x), sy(y)); };
          // 풀밭 무늬 · 인도
          ctx.fillStyle = 'rgba(255, 255, 255, .12)';
          for (let i = Math.floor(cam / 240) - 1; i * 240 < cam + G.vw + 240; i++) { ctx.beginPath(); ctx.ellipse(sx(i * 240 + 90), sy(-70 - ((i * 37) % 30)), 60 * u, 14 * u, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(sx(i * 240 + 200), sy(ROAD + 70 + ((i * 53) % 30)), 70 * u, 14 * u, 0, 0, TAU); ctx.fill(); }
          ctx.fillStyle = '#d9d3c4'; ctx.fillRect(0, sy(-13), W, 13 * u); ctx.fillRect(0, sy(ROAD), W, 13 * u);
          // 길
          ctx.fillStyle = '#596073'; ctx.fillRect(0, sy(0), W, ROAD * u);
          ctx.fillStyle = '#fff'; ctx.fillRect(0, sy(3), W, 2.5 * u); ctx.fillRect(0, sy(ROAD - 5.5), W, 2.5 * u);
          for (let i = Math.floor(cam / 90) - 1; i * 90 < cam + G.vw + 90; i++) {
            for (let k = 1; k < 4; k++) { ctx.fillStyle = k === 2 ? '#ffd84a' : 'rgba(255, 255, 255, .85)'; ctx.fillRect(sx(i * 90), sy(LANE * k) - 1.5 * u, 46 * u, 3 * u); }
          }
          // 길가 풍경
          for (let i = Math.floor(cam / 175) - 1; i * 175 < cam + G.vw + 175; i++) {
            const x = i * 175 + 90;
            if (x < 140 || x > END - 260) continue;
            if (!lights.some((l) => Math.abs(l.x - x) < 90)) emoji(SCENE[((i * 7) % SCENE.length + SCENE.length) % SCENE.length], x, -16, 46);
            if (i % 2 && x > 300) emoji(SCENE[((i * 5 + 3) % SCENE.length + SCENE.length) % SCENE.length], x + 60, ROAD + 62, 40);
          }
          // 우리 집
          emoji('🏠', 150, ROAD + 84, 66);
          ctx.fillStyle = '#fff'; rr(ctx, sx(150) - 32 * u, sy(ROAD + 66), 64 * u, 20 * u, 8 * u); ctx.fill();
          ctx.fillStyle = '#3d2e1e'; ctx.font = `${14 * u}px Jua, sans-serif`; ctx.textBaseline = 'middle'; ctx.fillText('우리 집', sx(150), sy(ROAD + 76));
          // 카페 · 주차 자리
          if (sx(END) < W + 300 * u) {
            const cx = sx(END + 110), cw = 170 * u, ch = 66 * u, cy = sy(ROAD + 18);
            ctx.fillStyle = '#fff4dc'; ctx.strokeStyle = '#8a5a3c'; ctx.lineWidth = 3 * u; rr(ctx, cx - cw / 2, cy, cw, ch, 10 * u); ctx.fill(); ctx.stroke();
            for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#ff8fa8'; ctx.fillRect(cx - cw / 2 + (cw / 8) * i, cy + 4 * u, cw / 8, 15 * u); }
            ctx.fillStyle = '#8a5a3c'; ctx.font = `${26 * u}px Jua, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('☕ 카페', cx, cy + 43 * u);
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 * u; ctx.setLineDash([10 * u, 6 * u]); rr(ctx, sx(END - LEN / 2 - 10), sy(ROAD - LANE + 6), (LEN + 20) * u, (LANE - 12) * u, 8 * u); ctx.stroke(); ctx.setLineDash([]);
            for (let i = 0; i < 8; i++) for (let k = 0; k < 2; k++) { ctx.fillStyle = (i + k) % 2 ? '#fff' : '#222'; ctx.fillRect(sx(END + 74 + k * 14), sy((ROAD / 8) * i), 14 * u, (ROAD / 8) * u); }
          }
          // 신호등: 정지선 · 건널목 · 등
          for (const l of lights) {
            if (sx(l.x) < -200 * u || sx(l.x) > W + 100 * u) continue;
            ctx.fillStyle = '#fff';
            for (let i = 0; i < 8; i++) ctx.fillRect(sx(l.x + 22), sy(8 + i * 27), 50 * u, 15 * u);
            ctx.fillStyle = l.s === 'red' ? '#ff5b5b' : l.s === 'yellow' ? '#ffd23b' : '#fff'; ctx.fillRect(sx(l.x), sy(4), 7 * u, (ROAD - 8) * u); // 정지선도 불빛을 따라 물든다
            const bx = sx(l.x - 16), by = sy(-13) - 36 * u;
            ctx.fillStyle = '#2b2f3a'; ctx.fillRect(bx + 9 * u, by + 26 * u, 8 * u, 16 * u);
            rr(ctx, bx - 22 * u, by, 70 * u, 28 * u, 10 * u); ctx.fill();
            [['red', '#ff3b3b'], ['yellow', '#ffd23b'], ['green', '#35d07f']].forEach(([s, c], i) => {
              const on = l.s === s, lx = bx - 8 * u + i * 21 * u, ly = by + 14 * u;
              if (on) { ctx.fillStyle = `${c}55`; ctx.beginPath(); ctx.arc(lx, ly, 17 * u, 0, TAU); ctx.fill(); }
              ctx.fillStyle = on ? c : '#555b6b'; ctx.beginPath(); ctx.arc(lx, ly, 9 * u, 0, TAU); ctx.fill();
            });
          }
          // 장애물
          const thing = (kind, x, y, rot) => {
            ctx.save(); ctx.translate(sx(x), sy(y)); ctx.rotate(rot || 0);
            if (kind === 'cone') {
              for (const dx of [-13, 13]) {
                ctx.fillStyle = 'rgba(0, 0, 0, .2)'; ctx.beginPath(); ctx.ellipse((dx + 2) * u, 3 * u, 12 * u, 11 * u, 0, 0, TAU); ctx.fill();
                ctx.fillStyle = '#ff7a1a'; rr(ctx, (dx - 11) * u, -11 * u, 22 * u, 22 * u, 4 * u); ctx.fill();
                ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(dx * u, 0, 7.5 * u, 0, TAU); ctx.fill();
                ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.arc(dx * u, 0, 4 * u, 0, TAU); ctx.fill();
              }
            } else if (kind === 'rock') {
              ctx.fillStyle = 'rgba(0, 0, 0, .2)'; ctx.beginPath(); ctx.ellipse(3 * u, 5 * u, 20 * u, 15 * u, 0, 0, TAU); ctx.fill();
              ctx.fillStyle = '#9aa0ad'; ctx.beginPath(); ctx.moveTo(-19 * u, 4 * u); ctx.lineTo(-11 * u, -12 * u); ctx.lineTo(4 * u, -16 * u); ctx.lineTo(18 * u, -5 * u); ctx.lineTo(16 * u, 11 * u); ctx.lineTo(-6 * u, 15 * u); ctx.closePath(); ctx.fill();
              ctx.fillStyle = '#c5cad4'; ctx.beginPath(); ctx.moveTo(-9 * u, -8 * u); ctx.lineTo(3 * u, -12 * u); ctx.lineTo(9 * u, -4 * u); ctx.lineTo(-4 * u, 0); ctx.closePath(); ctx.fill();
            } else {
              ctx.fillStyle = 'rgba(0, 0, 0, .2)'; rr(ctx, -6 * u, -17 * u, 16 * u, 40 * u, 4 * u); ctx.fill();
              ctx.save(); rr(ctx, -8 * u, -20 * u, 16 * u, 40 * u, 4 * u); ctx.clip();
              for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#fff' : '#e5484d'; ctx.fillRect(-8 * u, (-20 + i * 7) * u, 16 * u, 7 * u); }
              ctx.restore();
              ctx.strokeStyle = '#7a1c1c'; ctx.lineWidth = 1.5 * u; rr(ctx, -8 * u, -20 * u, 16 * u, 40 * u, 4 * u); ctx.stroke();
            }
            ctx.restore();
          };
          for (const o of obs) if (!o.hit && sx(o.x) > -60 * u && sx(o.x) < W + 60 * u) thing(o.kind, o.x, laneY(o.lane), 0);
          for (const f of flying) { ctx.globalAlpha = 1 - f.t; thing(f.kind, f.x, f.y, f.rot); ctx.globalAlpha = 1; }
          // 건너는 오리 가족
          for (const l of lights) for (const p of l.peds) if (p.y > -30) emoji(p.e, p.x, p.y + Math.abs(Math.sin(clock * 10 + p.x)) * -3, p.e === '🦆' ? 30 : 22, 'middle');
          // 차들 (위쪽 차부터)
          const list = npcs.map((n) => ({ y: n.y, draw: () => drawCar(ctx, sx(n.x), sy(n.y), n.len * u, WID * u, { color: n.color, long: n.long, roof: n.long ? '#ffe17a' : null, brake: n.braking }) }));
          if (police) list.push({ y: police.y, draw: () => drawCar(ctx, sx(police.x), sy(police.y), LEN * u, WID * u, { color: '#f4f6fb', roof: '#1d3f8f', police: true, clock }) });
          if (!(car.blink > 0 && Math.floor(car.blink * 10) % 2)) list.push({ y: car.y + 0.1, draw: () => drawCar(ctx, sx(car.x), sy(car.y), LEN * u, WID * u, { color: '#ef3e5b', face: img(api.face()), tilt: car.tilt, brake: car.braking }) });
          list.sort((a, b) => a.y - b.y).forEach((c) => c.draw());
          // 신호 알림 · 속도계
          const l = lights.find((q) => q.x - car.x > -40 && q.x - car.x < 800 && q.s !== 'green');
          if (l && state === 'drive') {
            const red = l.s === 'red', text = red ? '빨간불! 멈춰요' : '노란불! 천천히';
            ctx.font = `${22 * u}px Jua, sans-serif`;
            const tw = ctx.measureText(text).width + 34 * u;
            ctx.fillStyle = red ? '#e5484d' : '#ffb62e'; rr(ctx, W / 2 - tw / 2, sy(ROAD + 20), tw, 36 * u, 18 * u); ctx.fill();
            ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, W / 2, sy(ROAD + 39));
          }
          const gx = 54 * u + 10, gy = H - 14, gr = 40 * u;
          ctx.fillStyle = 'rgba(30, 34, 50, .82)'; ctx.beginPath(); ctx.arc(gx, gy, gr + 6 * u, Math.PI, TAU); ctx.closePath(); ctx.fill();
          ctx.lineWidth = 7 * u; ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(255, 255, 255, .25)'; ctx.beginPath(); ctx.arc(gx, gy - 4 * u, gr - 6 * u, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
          const k = car.v / VMAX;
          ctx.strokeStyle = k > 0.8 ? '#ff6b6b' : '#6fe3a5'; ctx.beginPath(); ctx.arc(gx, gy - 4 * u, gr - 6 * u, Math.PI * 1.08, Math.PI * (1.08 + 0.84 * Math.max(0.001, k))); ctx.stroke();
          ctx.lineCap = 'butt';
          ctx.fillStyle = '#fff'; ctx.font = `${13 * u}px Jua, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(`속도 ${Math.round(k * 60)}`, gx, gy - 6 * u);
          pop(ctx, banner, W / 2, sy(ROAD / 2), 44 * u);
        },
      });
      intro(box, GAMES.drive, SAY.driveHow, () => { reset(); }, SAY.driveHowSay);
      return st.stop;
    },
  });

  // ── 바깥에서 쓰는 것 ───────────────────────────────────────
  // ── 작은 놀이 여섯 가지 ───────────────────────────────────
  // 낚시 · 과일 받기 · 풍선 터뜨리기 · 승부차기 · 두더지 잡기 · 짝 맞추기. 그림은 그림 글자(이모지)와 그림판 도형으로 그린다.
  /** 그림 글자를 그림판에 그린다 */
  function emo(ctx, e, x, y, size, rot = 0, flip = false) {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    if (flip) ctx.scale(-1, 1);
    ctx.font = `${size}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000'; // 칠하는 색이 비치면 그림 글자도 흐려진다
    ctx.fillText(e, 0, 0);
    ctx.restore();
  }
  const TOP = 84; // 위쪽 점수판 아래부터 놀이터
  const tick = (b, dt) => (b && (b.t += dt) > b.life ? null : b);

  // 낚시: 배를 손가락으로 옮기고 손을 떼면 낚싯바늘이 내려간다. 바늘에 처음 닿은 것이 걸려 올라온다. 낚싯줄은 8번.
  reg({
    id: 'fish', name: '낚시', icon: '🎣', color: '#2a9fd6', desc: '물고기를 낚아요',
    note: () => (rec().fish ? `최고 ${rec().fish}마리` : '낚싯줄 8번'),
    start(box) {
      const CASTS = 8, FISH = ['🐟', '🐠', '🐡', '🦐'], JUNK = '🥾';
      let V = { W: 1, H: 1 }, boat = { x: 0.5, tx: 0.5 }, hook = null, fishes = [], left = CASTS, got = 0, state = 'intro', banner = null, clock = 0, aim = false;
      const sea = () => TOP + 40, floor = () => V.H - 18, size = () => clamp(V.H * 0.12, 34, 64);
      const fy = (f) => sea() + 40 + f.d * (floor() - sea() - 70) + Math.sin(clock * 2 + f.ph) * 5;
      const board = () => hud(`<span class="pg-score"><span>🐟</span><b>${got}</b><i>🎣 ${left}</i></span>`);
      function add(any) {
        const dir = pick([-1, 1]), junk = Math.random() < 0.16;
        fishes.push({ e: junk ? JUNK : pick(FISH), junk, dir, x: any ? rnd(0.08, 0.92) : dir > 0 ? -0.08 : 1.08, d: rnd(0, 1), sp: junk ? 0.035 : rnd(0.07, 0.16), ph: rnd(0, TAU), on: false });
      }
      function reset() {
        left = CASTS; got = 0; hook = null; fishes = []; banner = null; state = 'play';
        for (let i = 0; i < 6; i++) add(true);
        board();
      }
      function drop() {
        if (state !== 'play' || hook) return;
        hook = { x: boat.x, y: sea() + 6, up: false, f: null };
        api.S.sfx('whoosh');
      }
      function landed() {
        const f = hook.f;
        hook = null; left--;
        if (f) fishes.splice(fishes.indexOf(f), 1);
        const text = !f ? SAY.fishMiss : f.junk ? SAY.fishJunk : SAY.fishGot;
        if (f && !f.junk) { got++; api.S.sfx('good'); } else api.S.sfx('nope');
        banner = { text, color: f && !f.junk ? '#ffe45c' : '#fff', t: 0, life: 1.1 };
        board();
        if (left > 0) { say(text); return; }
        state = 'end';
        after(1100, finish);
      }
      function finish() {
        const r = rec(), best = r.fish || 0;
        if (got > best) r.fish = got;
        const stars = prize('fish');
        api.persist();
        api.S.sfx('fanfare'); api.confetti(36);
        say(SAY.fishEnd, stars && PRIZE_SAY);
        result({ icon: '🎣', title: `물고기 ${got}마리를 낚았어요!`, sub: got > best && best ? '새 기록이에요!' : `최고 기록 ${Math.max(got, best)}마리`, again: reset, stars });
      }
      const st = stage(box, {
        layout(v) { V = v; },
        down(p) { if (state === 'play' && !hook) { aim = true; boat.tx = clamp(p.x / V.W, 0.06, 0.94); } },
        move(p, pressed) { if (aim && pressed && !hook) boat.tx = clamp(p.x / V.W, 0.06, 0.94); },
        up() { if (aim) { aim = false; boat.x = boat.tx; drop(); } },
        key(code, on) { if (!on || state !== 'play' || hook) return; if (code === 'ArrowLeft') boat.tx = clamp(boat.tx - 0.06, 0.06, 0.94); else if (code === 'ArrowRight') boat.tx = clamp(boat.tx + 0.06, 0.06, 0.94); else if (code === 'Space' || code === 'ArrowDown') { boat.x = boat.tx; drop(); } },
        update(dt) {
          clock += dt;
          banner = tick(banner, dt);
          if (state === 'intro') return;
          boat.x += (boat.tx - boat.x) * Math.min(1, dt * 12);
          for (const f of fishes) {
            if (f.on) continue;
            f.x += f.dir * f.sp * dt;
            if (f.x < -0.12 || f.x > 1.12) { f.x = f.dir > 0 ? -0.1 : 1.1; f.d = rnd(0, 1); }
          }
          if (fishes.length < 7 && Math.random() < dt * 0.8) add(false);
          if (!hook) return;
          const sp = V.H * 0.95;
          if (!hook.up) {
            hook.y += sp * dt;
            const hit = fishes.find((f) => !f.on && Math.hypot(f.x * V.W - hook.x * V.W, fy(f) - hook.y) < size() * 0.5);
            if (hit) { hit.on = true; hook.f = hit; hook.up = true; api.S.sfx('pop'); }
            else if (hook.y > floor() - 10) hook.up = true;
          } else {
            hook.y -= sp * (hook.f ? 0.8 : 1.3) * dt;
            if (hook.y <= sea() + 6) landed();
          }
        },
        draw(ctx, v) {
          const { W, H } = v, s = size();
          const sky = ctx.createLinearGradient(0, 0, 0, sea());
          sky.addColorStop(0, '#9fdcff'); sky.addColorStop(1, '#e4f6ff');
          ctx.fillStyle = sky; ctx.fillRect(0, 0, W, sea());
          emo(ctx, '☀️', W - 64, 44, 44); emo(ctx, '☁️', W * 0.22 + Math.sin(clock * 0.2) * 20, 50, 40); emo(ctx, '☁️', W * 0.7, 34, 30);
          const water = ctx.createLinearGradient(0, sea(), 0, H);
          water.addColorStop(0, '#49b8ea'); water.addColorStop(1, '#125a9c');
          ctx.fillStyle = water; ctx.fillRect(0, sea(), W, H - sea());
          ctx.fillStyle = 'rgba(255, 255, 255, .5)';
          for (let x = -40; x < W + 40; x += 46) { ctx.beginPath(); ctx.ellipse(x + ((clock * 18) % 46), sea() + 2, 18, 3.5, 0, 0, TAU); ctx.fill(); }
          ctx.fillStyle = '#e9c98a'; ctx.fillRect(0, floor(), W, H - floor());
          for (let i = 0; i < 7; i++) emo(ctx, i % 2 ? '🌿' : '🪸', ((i + 0.5) / 7) * W, floor() - 10, 30, Math.sin(clock + i) * 0.08);
          for (const f of fishes) if (!f.on) emo(ctx, f.e, f.x * W, fy(f), s, f.junk ? 0.3 : Math.sin(clock * 5 + f.ph) * 0.06, !f.junk && f.dir > 0);
          // 배와 낚싯줄
          const bx = boat.x * W, by = sea() - 8 + Math.sin(clock * 2) * 2;
          ctx.fillStyle = '#b5713a'; ctx.beginPath(); ctx.moveTo(bx - 52, by - 10); ctx.lineTo(bx + 52, by - 10); ctx.lineTo(bx + 38, by + 14); ctx.lineTo(bx - 38, by + 14); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#8a4f24'; ctx.fillRect(bx - 52, by - 12, 104, 5);
          const face = img(api.face());
          if (face) { ctx.save(); ctx.beginPath(); ctx.arc(bx - 12, by - 30, 20, 0, TAU); ctx.clip(); ctx.drawImage(face, bx - 32, by - 50, 40, 40); ctx.restore(); }
          else emo(ctx, '🧒', bx - 12, by - 28, 36);
          const hx = hook ? hook.x * W : bx, hy = hook ? hook.y : sea() + 6;
          ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx - 4, by - 22); ctx.lineTo(bx + 34, by - 52); ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 255, 255, .85)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(bx + 34, by - 52); ctx.lineTo(hx, hy); ctx.stroke();
          if (hook && hook.f) emo(ctx, hook.f.e, hx, hy + s * 0.3, s, 1.2);
          emo(ctx, '🪝', hx, hy + 6, 22);
          if (state === 'play' && !hook && !aim) { ctx.globalAlpha = 0.6 + 0.3 * Math.sin(clock * 5); emo(ctx, '👇', bx, sea() + 46, 30); ctx.globalAlpha = 1; }
          pop(ctx, banner, W / 2, H * 0.5, Math.min(64, H * 0.15));
        },
      });
      board();
      intro(box, GAMES.fish, SAY.fishHow, reset);
      return st.stop;
    },
  });

  // 과일 받기: 바구니를 손가락으로 옮겨 떨어지는 과일을 받는다. 벌레를 받으면 과일 하나를 잃는다. 40초.
  reg({
    id: 'fruit', name: '과일 받기', icon: '🧺', color: '#f0932b', desc: '떨어지는 과일을 받아요',
    note: () => (rec().fruit ? `최고 ${rec().fruit}개` : '벌레는 피해요'),
    start(box) {
      const TIME = 40, FRUIT = ['🍎', '🍊', '🍇', '🍓', '🍌', '🍑', '🍐'], BUG = '🐛';
      let V = { W: 1, H: 1 }, x = 0.5, tx = 0.5, items = [], got = 0, time = TIME, next = 0, state = 'intro', banner = null, clock = 0, shake = 0, shown = -1;
      const bw = () => clamp(V.W * 0.15, 76, 130), ground = () => V.H - 26;
      const board = () => hud(`<span class="pg-score"><span>🧺</span><b>${got}</b><i>⏱ ${Math.ceil(time)}</i></span>`);
      function reset() { items = []; got = 0; time = TIME; next = 0.4; banner = null; state = 'play'; shown = -1; board(); say(SAY.fruitGo); }
      function finish() {
        const r = rec(), best = r.fruit || 0;
        if (got > best) r.fruit = got;
        const stars = prize('fruit');
        api.persist();
        api.S.sfx('fanfare'); api.confetti(36);
        say(SAY.fruitEnd, stars && PRIZE_SAY);
        result({ icon: '🧺', title: `과일 ${got}개를 받았어요!`, sub: got > best && best ? '새 기록이에요!' : `최고 기록 ${Math.max(got, best)}개`, again: reset, stars });
      }
      const st = stage(box, {
        layout(v) { V = v; },
        down(p) { tx = clamp(p.x / V.W, 0.06, 0.94); },
        move(p, pressed) { if (pressed) tx = clamp(p.x / V.W, 0.06, 0.94); },
        key(code, on) { if (on && code === 'ArrowLeft') tx = clamp(tx - 0.08, 0.06, 0.94); if (on && code === 'ArrowRight') tx = clamp(tx + 0.08, 0.06, 0.94); },
        update(dt) {
          clock += dt;
          banner = tick(banner, dt);
          shake = Math.max(0, shake - dt * 3);
          if (state !== 'play') return;
          x += (tx - x) * Math.min(1, dt * 16);
          time -= dt;
          if (Math.ceil(time) !== shown) { shown = Math.ceil(time); board(); }
          if (time <= 0) { state = 'end'; time = 0; board(); banner = { text: SAY.timeUp, color: '#fff', t: 0, life: 1.1 }; api.S.sfx('win'); after(1100, finish); return; }
          const k = 1 - time / TIME; // 갈수록 빨라진다
          if ((next -= dt) <= 0) {
            next = rnd(0.55, 0.95) - k * 0.3;
            const bug = Math.random() < 0.2;
            items.push({ e: bug ? BUG : pick(FRUIT), bug, x: rnd(0.07, 0.93), y: TOP - 20, vy: V.H * (0.34 + k * 0.3) * rnd(0.9, 1.15), rot: rnd(-0.4, 0.4), vr: rnd(-1.5, 1.5) });
          }
          const by = ground() - bw() * 0.42;
          for (const it of items) {
            it.y += it.vy * dt; it.rot += it.vr * dt;
            if (!it.gone && it.y > by - 8 && it.y < by + 26 && Math.abs(it.x * V.W - x * V.W) < bw() * 0.5) {
              it.gone = true;
              if (it.bug) { got = Math.max(0, got - 1); shake = 1; api.S.sfx('nope'); banner = { text: SAY.fruitBug, color: '#ffd9d9', t: 0, life: 0.9 }; say(SAY.fruitBug); }
              else { got++; api.S.sfx('pop'); }
              board();
            }
          }
          items = items.filter((it) => !it.gone && it.y < V.H + 40);
        },
        draw(ctx, v) {
          const { W, H } = v, g = ground();
          const sky = ctx.createLinearGradient(0, 0, 0, H);
          sky.addColorStop(0, '#bfe9ff'); sky.addColorStop(1, '#f3fbe4');
          ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#3f9d4a';
          for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(((i + 0.5) / 9) * W, TOP - 46 + (i % 2) * 10, W / 12, 0, TAU); ctx.fill(); }
          for (let i = 0; i < 9; i++) emo(ctx, FRUIT[i % FRUIT.length], ((i + 0.5) / 9) * W + 14, TOP - 26 + (i % 3) * 8, 20);
          ctx.fillStyle = '#7fcf6a'; ctx.fillRect(0, g, W, H - g);
          ctx.fillStyle = '#5fb850'; ctx.fillRect(0, g, W, 6);
          const s = clamp(H * 0.115, 32, 56);
          for (const it of items) emo(ctx, it.e, it.x * W, it.y, s, it.rot);
          emo(ctx, '🧺', x * W + Math.sin(shake * 30) * shake * 8, g - bw() * 0.36, bw());
          pop(ctx, banner, W / 2, H * 0.45, Math.min(60, H * 0.14));
        },
      });
      board();
      intro(box, GAMES.fruit, SAY.fruitHow, reset);
      return st.stop;
    },
  });

  // 풍선 터뜨리기: 말해 주는 색깔의 풍선만 터뜨린다. 한 색에 세 개씩, 다섯 색.
  const HUES = [{ n: '빨간', c: '#ef4444' }, { n: '파란', c: '#3b82f6' }, { n: '노란', c: '#facc15' }, { n: '초록', c: '#22c55e' }, { n: '보라', c: '#a855f7' }, { n: '분홍', c: '#ff7eb6' }];
  reg({
    id: 'balloon', name: '풍선 터뜨리기', icon: '🎈', color: '#e8558f', desc: '말하는 색깔만 톡!',
    note: () => { const b = rec().balloon; return b ? (b.crown ? '👑 한 번도 안 틀렸어요' : `${b.n}번 했어요`) : '색깔을 잘 들어요'; },
    start(box) {
      const ROUNDS = 5, NEED = 3;
      let V = { W: 1, H: 1 }, list = [], order = [], ri = 0, need = NEED, miss = 0, next = 0, state = 'intro', banner = null, clock = 0, puffs = [], naggedAt = -9;
      const R = () => clamp(V.H * 0.1, 30, 52), want = () => order[ri];
      const board = () => hud(`<span class="pg-score"><i class="bl-dot" style="background:${want().c}"></i><span>${want().n} 풍선</span><b>${need}</b></span>`);
      function ask() { need = NEED; board(); banner = { text: `${want().n} 풍선!`, color: want().c, t: 0, life: 1.3 }; say(SAY.balloonAsk(want())); }
      function reset() { order = shuffle(HUES.slice()).slice(0, ROUNDS); ri = 0; miss = 0; list = []; puffs = []; next = 0; state = 'play'; ask(); }
      function finish() {
        const r = rec(), b = r.balloon || (r.balloon = { n: 0 });
        b.n++;
        if (!miss) b.crown = 1;
        const stars = prize('balloon');
        api.persist();
        api.S.sfx('fanfare'); api.confetti(40);
        say(SAY.balloonEnd, stars && PRIZE_SAY);
        result({ icon: miss ? '🎈' : '👑', title: '풍선을 모두 터뜨렸어요!', sub: miss ? `다른 색을 ${miss}번 눌렀어요.<br>다음에는 색깔을 잘 보고 눌러요.` : '한 번도 안 틀렸어요!', again: reset, stars });
      }
      const st = stage(box, {
        layout(v) { V = v; },
        down(p) {
          if (state !== 'play') return;
          const b = list.slice().reverse().find((o) => Math.hypot(o.x * V.W + Math.sin(clock * 2 + o.ph) * 10 - p.x, (o.y - p.y) * 0.85) < R() * 1.15);
          if (!b) return;
          if (b.h !== want()) {
            miss++; api.S.sfx('nope'); b.wob = 1;
            if (clock - naggedAt > 2.2) { naggedAt = clock; say(SAY.balloonNo, SAY.balloonAsk(want())); }
            return;
          }
          list.splice(list.indexOf(b), 1);
          puffs.push({ x: p.x, y: b.y, c: b.h.c, t: 0 });
          api.S.sfx('pop');
          if (--need > 0) { board(); return; }
          if (++ri >= ROUNDS) { ri = ROUNDS - 1; need = 0; board(); state = 'end'; after(700, finish); return; }
          api.S.sfx('good');
          ask();
        },
        update(dt) {
          clock += dt;
          banner = tick(banner, dt);
          puffs = puffs.filter((q) => (q.t += dt * 3) < 1);
          if (state !== 'play') return;
          if ((next -= dt) <= 0) {
            next = rnd(0.45, 0.75);
            const mine = list.filter((o) => o.h === want()).length < 2 || Math.random() < 0.3;
            list.push({ h: mine ? want() : pick(HUES.filter((h) => h !== want())), x: rnd(0.08, 0.92), y: V.H + R() * 1.5, vy: V.H * rnd(0.14, 0.2), ph: rnd(0, TAU), wob: 0 });
          }
          for (const o of list) { o.y -= o.vy * dt; o.wob = Math.max(0, o.wob - dt * 3); }
          list = list.filter((o) => o.y > TOP - R() * 2);
        },
        draw(ctx, v) {
          const { W, H } = v, r = R();
          const sky = ctx.createLinearGradient(0, 0, 0, H);
          sky.addColorStop(0, '#8fd3ff'); sky.addColorStop(1, '#fff3d6');
          ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
          emo(ctx, '☁️', W * 0.18 + Math.sin(clock * 0.15) * 30, H * 0.3, 54); emo(ctx, '☁️', W * 0.78, H * 0.52, 44); emo(ctx, '🎪', W * 0.5, H - 40, 70);
          for (const o of list) {
            const x = o.x * W + Math.sin(clock * 2 + o.ph) * 10 + Math.sin(o.wob * 24) * o.wob * 8;
            ctx.strokeStyle = 'rgba(80, 80, 110, .5)'; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(x, o.y + r * 1.2); ctx.quadraticCurveTo(x + 8, o.y + r * 1.8, x - 3, o.y + r * 2.4); ctx.stroke();
            ctx.fillStyle = o.h.c; ctx.beginPath(); ctx.ellipse(x, o.y, r, r * 1.18, 0, 0, TAU); ctx.fill();
            ctx.beginPath(); ctx.moveTo(x - r * 0.14, o.y + r * 1.14); ctx.lineTo(x + r * 0.14, o.y + r * 1.14); ctx.lineTo(x, o.y + r * 1.34); ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'rgba(255, 255, 255, .45)'; ctx.beginPath(); ctx.ellipse(x - r * 0.35, o.y - r * 0.45, r * 0.2, r * 0.32, -0.5, 0, TAU); ctx.fill();
          }
          for (const q of puffs) {
            ctx.strokeStyle = q.c; ctx.lineWidth = 4; ctx.globalAlpha = 1 - q.t;
            for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ctx.beginPath(); ctx.moveTo(q.x + Math.cos(a) * r * (0.5 + q.t), q.y + Math.sin(a) * r * (0.5 + q.t)); ctx.lineTo(q.x + Math.cos(a) * r * (0.9 + q.t * 1.2), q.y + Math.sin(a) * r * (0.9 + q.t * 1.2)); ctx.stroke(); }
            ctx.globalAlpha = 1;
          }
          pop(ctx, banner, W / 2, H * 0.48, Math.min(66, H * 0.16));
        },
      });
      hud('');
      intro(box, GAMES.balloon, SAY.balloonHow, reset);
      return st.stop;
    },
  });

  // 승부차기: 공을 골대 쪽으로 밀어서 찬다. 골키퍼(단짝)가 따라와 막는다. 다섯 번.
  reg({
    id: 'kick', name: '승부차기', icon: '⚽', color: '#3aa655', desc: '골키퍼를 피해 골인!',
    note: () => (rec().kick ? `최고 ${rec().kick}골` : '다섯 번 차요'),
    start(box) {
      const KICKS = 5;
      const info = api.Pet.info(), EP = api.EP;
      const keeper = { src: !info.none && info.born ? info.src : (EP.pet_choco_2 || EP.npc_choco || {}).src, x: 0, tx: 0 };
      let V = { W: 1, H: 1 }, G = { x: 0, y: 0, w: 1, h: 1 }, ball = null, grab = null, marks = [], state = 'intro', banner = null, clock = 0, idle = 0;
      const home = () => ({ x: V.W / 2, y: V.H - Math.max(48, V.H * 0.14) }), BR = () => clamp(V.H * 0.06, 18, 30);
      const board = () => hud(`<span class="pg-score">${Array.from({ length: KICKS }, (_, i) => `<i class="kk-dot${marks[i] == null ? '' : marks[i] ? ' in' : ' no'}"></i>`).join('')}</span>`);
      const goals = () => marks.filter(Boolean).length;
      function place() { const h = home(); ball = { x: h.x, y: h.y, vx: 0, vy: 0, fly: false, s: 1, spin: 0 }; grab = null; idle = 0; state = 'aim'; }
      function reset() { marks = []; banner = null; keeper.x = 0; board(); place(); }
      function judge() {
        const inGoal = Math.abs(ball.x - (G.x + G.w / 2)) < G.w / 2 - BR() * 0.5;
        const kx = G.x + G.w / 2 + keeper.x * G.w * 0.5;
        const saved = inGoal && Math.abs(ball.x - kx) < G.w * 0.13;
        const ok = inGoal && !saved, text = ok ? SAY.kickGoal : saved ? SAY.kickSaved : SAY.kickOut;
        marks.push(ok ? 1 : 0);
        state = 'wait';
        ball.vx = saved ? -ball.vx * 0.3 : ball.vx * 0.15; ball.vy = saved ? Math.abs(ball.vy) * 0.25 : ball.vy * 0.15;
        if (ok) { api.S.sfx('fanfare'); api.confetti(30); } else api.S.sfx('nope');
        banner = { text, color: ok ? '#ffe45c' : '#fff', t: 0, life: 1.3 };
        board();
        if (marks.length < KICKS) { say(text); after(1500, place); } else after(1500, finish);
      }
      function finish() {
        state = 'end';
        const n = goals(), r = rec(), best = r.kick || 0;
        if (n > best) r.kick = n;
        const stars = prize('kick');
        api.persist();
        api.S.sfx('fanfare'); api.confetti(36);
        say(SAY.kickEnd, stars && PRIZE_SAY);
        result({ icon: n === KICKS ? '🏆' : '⚽', title: `${n}골을 넣었어요!`, sub: n === KICKS ? '다섯 번 모두 골인!' : `최고 기록 ${Math.max(n, best)}골`, again: reset, stars });
      }
      function shoot() {
        const s = grab.s, b = s[s.length - 1], a = s.find((q) => b.t - q.t <= 140) || b;
        grab = null;
        const dt = (b.t - a.t) / 1000;
        const h = home();
        if (dt < 0.012 || b.y - a.y > -12) { ball.x = h.x; ball.y = h.y; return; } // 위로 밀어야 찬다
        const ang = clamp(Math.atan2(b.x - a.x, a.y - b.y), -0.75, 0.75), sp = V.H * 1.5;
        ball.vx = Math.sin(ang) * sp; ball.vy = -Math.cos(ang) * sp; ball.fly = true;
        state = 'fly';
        // 골키퍼는 공이 가는 쪽으로 뛰지만 구석까지는 못 간다
        const t = (h.y - (G.y + G.h)) / (Math.cos(ang) * sp), aimX = h.x + ball.vx * t;
        keeper.tx = clamp((aimX - (G.x + G.w / 2)) / (G.w * 0.5), -1, 1) * rnd(0.35, 0.95);
        api.S.sfx('whoosh');
      }
      const st = stage(box, {
        layout(v) {
          V = v;
          const w = Math.min(v.W * 0.62, v.H * 1.15), h = w * 0.3;
          G = { x: (v.W - w) / 2, y: TOP + 6, w, h };
          if (ball && state === 'aim' && !grab) { const o = home(); ball.x = o.x; ball.y = o.y; }
        },
        down(p) { if (state === 'aim' && Math.hypot(p.x - ball.x, p.y - ball.y) < BR() * 3.2) { grab = { s: [p] }; idle = 0; api.S.sfx('tap'); } },
        move(p) {
          if (!grab || state !== 'aim') return;
          grab.s.push(p);
          while (grab.s.length > 2 && p.t - grab.s[0].t > 220) grab.s.shift();
          const h = home();
          ball.x = clamp(p.x, h.x - V.W * 0.2, h.x + V.W * 0.2); ball.y = clamp(p.y, h.y - V.H * 0.16, h.y + 20);
          if (p.y < h.y - V.H * 0.15) shoot();
        },
        up(p) { if (grab && state === 'aim') { grab.s.push(p); shoot(); } },
        update(dt) {
          clock += dt;
          banner = tick(banner, dt);
          if (state === 'intro') return;
          if (state === 'aim') { if (!grab) idle += dt; keeper.tx = Math.sin(clock * 1.6) * 0.45; keeper.x += (keeper.tx - keeper.x) * Math.min(1, dt * 4); return; }
          keeper.x += clamp(keeper.tx - keeper.x, -2.6 * dt, 2.6 * dt);
          if (!ball) return;
          ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.spin += dt * 12;
          const far = clamp((home().y - ball.y) / (home().y - G.y - G.h), 0, 1);
          ball.s = 1 - far * 0.42;
          if (state === 'fly' && ball.y <= G.y + G.h * 0.8) judge();
        },
        draw(ctx, v) {
          const { W, H } = v, br = BR();
          const sky = ctx.createLinearGradient(0, 0, 0, G.y + G.h);
          sky.addColorStop(0, '#8fd0ff'); sky.addColorStop(1, '#d9f2ff');
          ctx.fillStyle = sky; ctx.fillRect(0, 0, W, G.y + G.h);
          for (let i = 0; i < 12; i++) emo(ctx, ['🙂', '😄', '🥳', '😀'][i % 4], ((i + 0.5) / 12) * W, TOP - 30 + (i % 2) * 8 + Math.abs(Math.sin(clock * 3 + i)) * -4, 24);
          const gy = G.y + G.h;
          for (let i = 0; i < 7; i++) { ctx.fillStyle = i % 2 ? '#4cb35a' : '#57c267'; ctx.fillRect(0, gy + ((H - gy) / 7) * i, W, (H - gy) / 7 + 1); }
          ctx.strokeStyle = 'rgba(255, 255, 255, .8)'; ctx.lineWidth = 4;
          ctx.strokeRect(G.x - G.w * 0.16, gy, G.w * 1.32, (H - gy) * 0.5);
          ctx.beginPath(); ctx.arc(home().x, home().y, 5, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
          // 골대와 그물
          ctx.fillStyle = 'rgba(255, 255, 255, .25)'; ctx.fillRect(G.x, G.y, G.w, G.h);
          ctx.strokeStyle = 'rgba(255, 255, 255, .55)'; ctx.lineWidth = 1;
          for (let x = G.x; x <= G.x + G.w + 1; x += G.w / 16) { ctx.beginPath(); ctx.moveTo(x, G.y); ctx.lineTo(x, gy); ctx.stroke(); }
          for (let y = G.y; y <= gy + 1; y += G.h / 5) { ctx.beginPath(); ctx.moveTo(G.x, y); ctx.lineTo(G.x + G.w, y); ctx.stroke(); }
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
          ctx.beginPath(); ctx.moveTo(G.x, gy); ctx.lineTo(G.x, G.y); ctx.lineTo(G.x + G.w, G.y); ctx.lineTo(G.x + G.w, gy); ctx.stroke();
          // 골키퍼
          const kx = G.x + G.w / 2 + keeper.x * G.w * 0.5, kim = img(keeper.src), kh = G.h * 0.95;
          ctx.fillStyle = 'rgba(30, 80, 40, .25)'; ctx.beginPath(); ctx.ellipse(kx, gy + 2, kh * 0.32, kh * 0.07, 0, 0, TAU); ctx.fill();
          if (kim) { const kw = kh * (kim.naturalWidth / kim.naturalHeight); ctx.drawImage(kim, kx - kw / 2, gy - kh + 4, kw, kh); }
          else emo(ctx, '🧤', kx, gy - kh * 0.4, kh * 0.7);
          // 공
          if (ball && state !== 'intro') {
            const r = br * ball.s;
            ctx.fillStyle = 'rgba(30, 80, 40, .3)'; ctx.beginPath(); ctx.ellipse(ball.x + 3, ball.y + r * 0.8, r, r * 0.4, 0, 0, TAU); ctx.fill();
            emo(ctx, '⚽', ball.x, ball.y, r * 2.1, ball.fly ? ball.spin : 0);
            if (state === 'aim' && !grab && idle > 1.2) {
              const k = (clock % 1.4) / 1.4;
              ctx.globalAlpha = k < 0.75 ? 1 : (1 - k) * 4;
              emo(ctx, '👆', ball.x + br * 0.2, ball.y + br * 1.2 - Math.min(k / 0.75, 1) * H * 0.2, br * 1.5);
              ctx.globalAlpha = 1;
            }
          }
          pop(ctx, banner, W / 2, H * 0.55, Math.min(70, H * 0.17));
        },
      });
      board();
      intro(box, GAMES.kick, SAY.kickHow, reset);
      return st.stop;
    },
  });

  // 두더지 잡기: 구멍에서 쏙 올라오는 두더지를 누른다. 30초, 갈수록 빨라진다.
  reg({
    id: 'mole', name: '두더지 잡기', icon: '🔨', color: '#a9713b', desc: '쏙 올라오면 톡!',
    note: () => (rec().mole ? `최고 ${rec().mole}마리` : '빠르게 눌러요'),
    start(box) {
      const TIME = 30, COLS = 3, ROWS = 2;
      let V = { W: 1, H: 1 }, holes = [], got = 0, time = TIME, next = 0, state = 'intro', banner = null, clock = 0, shown = -1, bonk = null;
      const board = () => hud(`<span class="pg-score"><span>🔨</span><b>${got}</b><i>⏱ ${Math.ceil(time)}</i></span>`);
      const cell = () => ({ w: V.W / COLS, h: (V.H - TOP) / ROWS });
      const at = (i) => { const c = cell(); return { x: (i % COLS + 0.5) * c.w, y: TOP + (Math.floor(i / COLS) + 0.72) * c.h, r: Math.min(c.w * 0.3, c.h * 0.36) }; };
      function reset() { holes = Array.from({ length: COLS * ROWS }, () => ({ up: 0, stay: 0, hit: 0 })); got = 0; time = TIME; next = 0.5; banner = null; shown = -1; state = 'play'; board(); say(SAY.moleGo); }
      function finish() {
        const r = rec(), best = r.mole || 0;
        if (got > best) r.mole = got;
        const stars = prize('mole');
        api.persist();
        api.S.sfx('fanfare'); api.confetti(36);
        say(SAY.moleEnd, stars && PRIZE_SAY);
        result({ icon: '🔨', title: `두더지 ${got}마리를 잡았어요!`, sub: got > best && best ? '새 기록이에요!' : `최고 기록 ${Math.max(got, best)}마리`, again: reset, stars });
      }
      const st = stage(box, {
        layout(v) { V = v; },
        down(p) {
          if (state !== 'play') return;
          bonk = { x: p.x, y: p.y, t: 0 };
          const i = holes.findIndex((h, k) => { const a = at(k); return h.up > 0.35 && !h.hit && Math.abs(p.x - a.x) < a.r * 1.15 && p.y > a.y - a.r * 2.1 && p.y < a.y + a.r * 0.5; });
          if (i < 0) { api.S.sfx('step'); return; }
          holes[i].hit = 1; holes[i].stay = 0.25;
          got++; api.S.sfx('pop'); board();
        },
        update(dt) {
          clock += dt;
          banner = tick(banner, dt);
          if (bonk && (bonk.t += dt * 5) > 1) bonk = null;
          for (const h of holes) {
            if (h.stay > 0) { h.stay -= dt; h.up = Math.min(1, h.up + dt * 7); }
            else { h.up = Math.max(0, h.up - dt * (h.hit ? 9 : 5)); if (!h.up) h.hit = 0; }
          }
          if (state !== 'play') return;
          time -= dt;
          if (Math.ceil(time) !== shown) { shown = Math.ceil(time); board(); }
          if (time <= 0) { state = 'end'; time = 0; board(); banner = { text: SAY.timeUp, color: '#fff', t: 0, life: 1.1 }; api.S.sfx('win'); after(1100, finish); return; }
          const k = 1 - time / TIME;
          if ((next -= dt) <= 0) {
            next = rnd(0.5, 0.85) - k * 0.25;
            const free = holes.filter((h) => !h.up && h.stay <= 0);
            if (free.length) pick(free).stay = 1.25 - k * 0.5;
          }
        },
        draw(ctx, v) {
          const { W, H } = v;
          const bg = ctx.createLinearGradient(0, 0, 0, H);
          bg.addColorStop(0, '#b9e88a'); bg.addColorStop(1, '#7cc95a');
          ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
          for (let i = 0; i < 10; i++) emo(ctx, i % 3 ? '🌱' : '🌼', ((i * 0.37) % 1) * W + 20, TOP + ((i * 0.61) % 1) * (H - TOP - 20), 20);
          holes.forEach((h, i) => {
            const a = at(i), r = a.r;
            ctx.fillStyle = '#6b4423'; ctx.beginPath(); ctx.ellipse(a.x, a.y, r * 1.25, r * 0.42, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = '#3d2412'; ctx.beginPath(); ctx.ellipse(a.x, a.y, r * 1.05, r * 0.32, 0, 0, TAU); ctx.fill();
            if (h.up > 0) {
              ctx.save();
              ctx.beginPath(); ctx.rect(a.x - r * 1.5, a.y - r * 3, r * 3, r * 3); ctx.ellipse(a.x, a.y, r * 1.05, r * 0.32, 0, 0, Math.PI); ctx.clip();
              const y = a.y + r * 0.2 - h.up * r * 1.75;
              ctx.fillStyle = '#9a6a3f'; rr(ctx, a.x - r * 0.82, y, r * 1.64, r * 2.4, r * 0.8); ctx.fill();
              ctx.fillStyle = '#e9c9a0'; ctx.beginPath(); ctx.ellipse(a.x, y + r * 0.95, r * 0.5, r * 0.4, 0, 0, TAU); ctx.fill();
              ctx.fillStyle = '#ff8fa6'; ctx.beginPath(); ctx.ellipse(a.x, y + r * 0.78, r * 0.17, r * 0.12, 0, 0, TAU); ctx.fill();
              ctx.strokeStyle = '#2b1a0e'; ctx.fillStyle = '#2b1a0e'; ctx.lineWidth = Math.max(2, r * 0.07); ctx.lineCap = 'round';
              for (const sx of [-1, 1]) {
                const ex = a.x + sx * r * 0.36, ey = y + r * 0.5;
                if (h.hit) { ctx.beginPath(); ctx.moveTo(ex - r * 0.1, ey - r * 0.1); ctx.lineTo(ex + r * 0.1, ey + r * 0.1); ctx.moveTo(ex + r * 0.1, ey - r * 0.1); ctx.lineTo(ex - r * 0.1, ey + r * 0.1); ctx.stroke(); }
                else { ctx.beginPath(); ctx.arc(ex, ey, r * 0.09, 0, TAU); ctx.fill(); }
              }
              ctx.fillStyle = '#fff'; ctx.fillRect(a.x - r * 0.12, y + r * 1.02, r * 0.11, r * 0.16); ctx.fillRect(a.x + r * 0.01, y + r * 1.02, r * 0.11, r * 0.16);
              ctx.restore();
              if (h.hit) emo(ctx, '💫', a.x + r * 0.6, a.y - r * 1.9, r * 0.7, clock * 4);
            }
            ctx.fillStyle = '#6b4423'; ctx.beginPath(); ctx.ellipse(a.x, a.y, r * 1.25, r * 0.42, 0, 0, Math.PI); ctx.ellipse(a.x, a.y, r * 1.05, r * 0.32, 0, Math.PI, 0, true); ctx.fill();
          });
          if (bonk) emo(ctx, '🔨', bonk.x + 18, bonk.y - 18, 46, -0.9 + bonk.t * 0.9);
          pop(ctx, banner, W / 2, H * 0.5, Math.min(64, H * 0.15));
        },
      });
      board();
      intro(box, GAMES.mole, SAY.moleHow, reset);
      return st.stop;
    },
  });

  // 짝 맞추기: 카드 12장(6쌍)을 두 장씩 뒤집어 같은 그림을 찾는다. 그림판이 아니라 단추로 만든다.
  reg({
    id: 'pair', name: '짝 맞추기', icon: '🃏', color: '#7a6ff0', desc: '같은 그림을 찾아요',
    note: () => (rec().pair ? `가장 적게 ${rec().pair}번` : '카드 12장'),
    start(box) {
      const FACES = ['🐶', '🐱', '🐰', '🐻', '🐼', '🦊', '🐸', '🐵', '🦁', '🐷', '🐯', '🐨'], PAIRS = 6;
      let open = [], tries = 0, found = 0, lock = false;
      const mine = run;
      const board = () => hud(`<span class="pg-score"><span>🃏</span><b>${found}</b><i>/ ${PAIRS}</i><span>· ${tries}번</span></span>`);
      function reset() {
        const deck = shuffle(shuffle(FACES.slice()).slice(0, PAIRS).flatMap((f) => [f, f]));
        open = []; tries = 0; found = 0; lock = false;
        box.innerHTML = `<div class="pr-wrap"><div class="pr-grid">${deck.map((f) => `<button class="pr-card" data-f="${f}"><span class="pr-in"><i class="pr-back">⭐</i><i class="pr-face">${f}</i></span></button>`).join('')}</div></div>`;
        board();
      }
      function finish() {
        const r = rec(), best = r.pair || 0;
        if (!best || tries < best) r.pair = tries;
        const stars = prize('pair');
        api.persist();
        api.S.sfx('fanfare'); api.confetti(40);
        say(SAY.pairEnd, stars && PRIZE_SAY);
        result({ icon: '🃏', title: '짝을 모두 찾았어요!', sub: best && tries < best ? `${tries}번 만에! 새 기록이에요!` : `${tries}번 뒤집었어요 · 가장 적게 ${best ? Math.min(best, tries) : tries}번`, again: reset, stars });
      }
      box.addEventListener('click', (e) => {
        const b = e.target.closest('.pr-card');
        if (!b || lock || b.classList.contains('on') || b.classList.contains('ok')) return;
        b.classList.add('on');
        api.S.sfx('tap');
        open.push(b);
        if (open.length < 2) return;
        const [a, c] = open;
        open = []; tries++;
        if (a.dataset.f === c.dataset.f) {
          found++;
          a.classList.add('ok'); c.classList.add('ok');
          api.S.sfx('good');
          board();
          if (found === PAIRS) after(700, () => { if (mine === run) finish(); });
          else say(SAY.pairGot);
          return;
        }
        lock = true;
        board();
        after(850, () => { a.classList.remove('on'); c.classList.remove('on'); lock = false; });
      });
      box.innerHTML = '';
      board();
      intro(box, GAMES.pair, SAY.pairHow, reset);
    },
  });

  // ── 놀이 여섯 가지 더 ─────────────────────────────────────
  // 색칠하기 · 퍼즐 맞추기 · 미로 찾기 · 숨은 그림 찾기 · 줄넘기 · 자동차 경주.

  // 색칠하기: 색을 고르고 그림의 칸을 눌러 칠한다. 모든 칸을 칠하면 완성. 그림은 선으로만 그린 SVG(칸마다 도형 하나).
  const PAINTS = ['#ef4444', '#fb923c', '#facc15', '#22c55e', '#38bdf8', '#3b6fe0', '#a855f7', '#ff7eb6', '#9a6233'];
  const PICS = [
    { r: ['<rect x="0" y="0" width="300" height="150"/>', '<rect x="0" y="150" width="300" height="50"/>', '<circle cx="252" cy="40" r="24"/>', '<ellipse cx="60" cy="40" rx="34" ry="16"/>',
      '<rect x="144" y="100" width="12" height="80"/>', '<ellipse cx="122" cy="140" rx="24" ry="10" transform="rotate(25 122 140)"/>', '<ellipse cx="178" cy="128" rx="24" ry="10" transform="rotate(-25 178 128)"/>',
      '<circle cx="150" cy="40" r="22"/>', '<circle cx="178.5" cy="60.7" r="22"/>', '<circle cx="167.6" cy="94.3" r="22"/>', '<circle cx="132.4" cy="94.3" r="22"/>', '<circle cx="121.5" cy="60.7" r="22"/>', '<circle cx="150" cy="70" r="18"/>'] },
    { r: ['<rect x="0" y="0" width="300" height="140"/>', '<rect x="0" y="140" width="300" height="60"/>', '<circle cx="46" cy="40" r="22"/>', '<rect x="180" y="36" width="16" height="34"/>',
      '<rect x="90" y="80" width="120" height="90"/>', '<polygon points="75,82 150,26 225,82"/>', '<rect x="136" y="120" width="28" height="50"/>', '<rect x="102" y="96" width="26" height="24"/>', '<rect x="172" y="96" width="26" height="24"/>',
      '<rect x="250" y="120" width="12" height="50"/>', '<circle cx="256" cy="104" r="28"/>'],
      deco: '<circle cx="158" cy="146" r="2.5"/>' },
    { r: ['<rect x="0" y="0" width="300" height="180"/>', '<rect x="0" y="180" width="300" height="20"/>', '<ellipse cx="40" cy="160" rx="10" ry="34"/>', '<polygon points="205,100 258,62 258,138"/>',
      '<polygon points="110,62 150,30 170,62"/>', '<polygon points="125,138 150,165 160,138"/>', '<ellipse cx="140" cy="100" rx="70" ry="42"/>', '<circle cx="232" cy="38" r="10"/>', '<circle cx="252" cy="20" r="7"/>'],
      deco: '<circle cx="100" cy="90" r="5"/><path d="M76 108q8 6 16 0" fill="none" stroke="#3a3350" stroke-width="3" stroke-linecap="round"/>' },
    { r: ['<rect x="0" y="0" width="300" height="175"/>', '<rect x="0" y="175" width="300" height="25"/>', '<circle cx="258" cy="36" r="20"/>', '<ellipse cx="112" cy="75" rx="40" ry="34"/>', '<ellipse cx="188" cy="75" rx="40" ry="34"/>',
      '<ellipse cx="120" cy="128" rx="30" ry="26"/>', '<ellipse cx="180" cy="128" rx="30" ry="26"/>', '<circle cx="108" cy="74" r="13"/>', '<circle cx="192" cy="74" r="13"/>', '<ellipse cx="150" cy="100" rx="9" ry="44"/>'],
      deco: '<path d="M146 58q-10-22-22-22M154 58q10-22 22-22" fill="none" stroke="#3a3350" stroke-width="3" stroke-linecap="round"/>' },
  ];
  reg({
    id: 'color', name: '색칠하기', icon: '🎨', color: '#f25fa0', desc: '그림에 색을 입혀요',
    note: () => (rec().color ? `${rec().color}장 칠했어요` : '그림 네 장'),
    start(box) {
      let ink = PAINTS[0], left = 0, total = 0, done = false, k = rec().color || 0;
      const board = () => hud(`<span class="pg-score"><span>🎨</span><b>${total - left}</b><i>/ ${total}</i></span>`);
      function reset() {
        const p = PICS[k % PICS.length];
        total = left = p.r.length; done = false;
        box.innerHTML = `<div class="cl-wrap"><div class="cl-pal">${PAINTS.map((c) => `<button class="cl-c${c === ink ? ' on' : ''}" data-c="${c}" style="background:${c}" aria-label="색"></button>`).join('')}</div>
          <svg class="cl-svg" viewBox="0 0 300 200">${p.r.map((s) => s.replace(/^<(\w+)/, '<$1 class="cl-r"')).join('')}<g class="cl-deco">${p.deco || ''}</g></svg></div>`;
        board();
      }
      function finish() {
        const r = rec();
        r.color = (r.color || 0) + 1; k++;
        const stars = prize('color');
        api.persist();
        api.S.sfx('fanfare'); api.confetti(36);
        say(SAY.colorEnd, stars && PRIZE_SAY);
        result({ icon: '🎨', title: '예쁘게 다 칠했어요!', sub: `지금까지 그림 ${r.color}장을 칠했어요.<br>한 번 더 하면 다른 그림이 나와요.`, again: reset, stars });
      }
      box.addEventListener('click', (e) => {
        const c = e.target.closest('.cl-c');
        if (c) {
          ink = c.dataset.c;
          box.querySelectorAll('.cl-c').forEach((b) => b.classList.toggle('on', b === c));
          api.S.sfx('tap');
          return;
        }
        const r = e.target.closest('.cl-r');
        if (!r || done) return;
        if (!r.dataset.c) left--;
        r.dataset.c = ink; r.style.fill = ink;
        api.S.sfx('pop');
        board();
        if (!left) { done = true; after(1300, finish); }
      });
      box.innerHTML = '';
      board();
      intro(box, GAMES.color, SAY.colorHow, reset);
    },
  });

  // 퍼즐 맞추기: 섞인 그림 조각 둘을 차례로 누르면 자리가 바뀐다. 처음에는 6조각, 두 번 맞춘 뒤로는 12조각.
  const SCENES = [
    { sky: ['#8fd3ff', '#e6f7ff'], land: '#7ccf62', items: [['☀️', 520, 70, 90], ['☁️', 250, 60, 80], ['🏡', 130, 215, 150], ['🌳', 300, 190, 140], ['🌻', 560, 250, 70], ['🐮', 440, 300, 120], ['🐷', 250, 330, 90], ['🐔', 90, 340, 70]] },
    { sky: ['#bfeaff', '#2f86d6'], land: '#edd49a', items: [['⛵', 140, 90, 120], ['☁️', 420, 50, 80], ['⭐', 560, 110, 50], ['🐳', 420, 190, 150], ['🐠', 150, 240, 90], ['🐙', 300, 320, 100], ['🦀', 520, 345, 70], ['🐢', 80, 345, 70]] },
    { sky: ['#1c1f4f', '#4b3a8f'], land: '#8d86a8', items: [['🚀', 150, 150, 150], ['🪐', 450, 100, 120], ['🌙', 300, 60, 70], ['⭐', 250, 230, 50], ['⭐', 560, 210, 40], ['👽', 470, 300, 100], ['🌍', 90, 330, 90], ['🛸', 320, 330, 90]] },
  ];
  function scenePic(k) {
    const s = SCENES[k % SCENES.length];
    if (s.url) return s.url;
    const cv = document.createElement('canvas');
    cv.width = 600; cv.height = 400;
    const ctx = cv.getContext('2d'), g = ctx.createLinearGradient(0, 0, 0, 400);
    g.addColorStop(0, s.sky[0]); g.addColorStop(1, s.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 600, 400);
    ctx.fillStyle = s.land; ctx.beginPath(); ctx.ellipse(300, 440, 440, 150, 0, 0, TAU); ctx.fill();
    for (const [e, x, y, z] of s.items) emo(ctx, e, x, y, z);
    return (s.url = cv.toDataURL('image/jpeg', 0.86));
  }
  reg({
    id: 'puzzle', name: '퍼즐 맞추기', icon: '🧩', color: '#3fa9a0', desc: '조각을 맞춰 그림을 완성해요',
    note: () => (rec().puzzle ? `${rec().puzzle}개 맞췄어요` : '조각 6개'),
    start(box) {
      let cols = 3, rows = 2, at = [], sel = -1, moves = 0, lock = true;
      const board = () => hud(`<span class="pg-score"><span>🧩</span><b>${at.filter((p, i) => p === i).length}</b><i>/ ${at.length}</i></span>`);
      function paint() {
        box.querySelectorAll('.pz-p').forEach((b, i) => {
          const p = at[i];
          b.style.backgroundPosition = `${((p % cols) / (cols - 1)) * 100}% ${(Math.floor(p / cols) / (rows - 1)) * 100}%`;
          b.classList.toggle('ok', p === i); b.classList.toggle('on', i === sel);
        });
      }
      function reset() {
        const done = rec().puzzle || 0, url = scenePic(done);
        [cols, rows] = done >= 2 ? [4, 3] : [3, 2];
        do { at = shuffle(Array.from({ length: cols * rows }, (_, i) => i)); } while (at.filter((p, i) => p === i).length > 1);
        sel = -1; moves = 0; lock = false;
        box.innerHTML = `<div class="pz-wrap"><div class="pz-ref"><img src="${url}" alt=""><small>이렇게 맞춰요</small></div>
          <div class="pz-grid" style="--c:${cols}">${at.map(() => `<button class="pz-p" style="background-image:url(${url});background-size:${cols * 100}% ${rows * 100}%"></button>`).join('')}</div></div>`;
        paint(); board();
      }
      function finish() {
        const r = rec();
        r.puzzle = (r.puzzle || 0) + 1;
        const stars = prize('puzzle');
        api.persist();
        api.S.sfx('fanfare'); api.confetti(40);
        say(SAY.puzzleEnd, stars && PRIZE_SAY);
        result({ icon: '🧩', title: '퍼즐을 다 맞췄어요!', sub: `${moves}번 바꿔서 맞췄어요.<br>${r.puzzle === 2 ? '다음부터는 조각이 12개예요!' : '한 번 더 하면 다른 그림이 나와요.'}`, again: reset, stars });
      }
      const cell = (el) => { const q = el && el.closest && el.closest('.pz-p'); return q && box.contains(q) ? [...q.parentNode.children].indexOf(q) : -1; };
      function swap(i, j) {
        [at[i], at[j]] = [at[j], at[i]];
        api.S.sfx(at[i] === i || at[j] === j ? 'good' : 'step');
        sel = -1; moves++;
        paint(); board();
        if (at.every((p, k) => p === k)) { lock = true; $('.pz-grid', box).classList.add('done'); after(1200, finish); }
      }
      // 조각을 손가락으로 잡아 끌어다 놓으면 그 자리의 조각과 바뀐다
      let drag = null;
      const drop = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const { b, i } = drag, j = e.type === 'pointerup' && !lock ? cell(document.elementFromPoint(e.clientX, e.clientY)) : -1; // 잡은 조각이 비켜 있는 동안 밑에 있는 조각을 찾는다
        drag = null; b.classList.remove('drag'); b.style.transform = '';
        if (j >= 0 && j !== i) swap(i, j);
      };
      box.addEventListener('pointerdown', (e) => {
        const i = cell(e.target); if (i < 0 || lock || drag) return;
        e.preventDefault(); const b = e.target.closest('.pz-p'); try { b.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
        drag = { b, i, id: e.pointerId, x: e.clientX, y: e.clientY }; b.classList.add('drag'); api.S.sfx('pop');
      });
      box.addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.id) drag.b.style.transform = `translate(${e.clientX - drag.x}px, ${e.clientY - drag.y}px) scale(1.06)`; });
      box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop);
      box.addEventListener('click', (e) => { // 글쇠로 할 때만: 두 조각을 차례로 고른다
        const i = cell(e.target); if (i < 0 || lock || e.detail) return;
        if (sel < 0 || sel === i) { sel = sel === i ? -1 : i; api.S.sfx('tap'); return paint(); }
        swap(sel, i);
      });
      box.innerHTML = '';
      hud('');
      intro(box, GAMES.puzzle, SAY.puzzleHow, reset);
    },
  });

  // 미로 찾기: 손가락으로 길을 짚어 가면 따라 움직인다(화살표 키도 된다). 미로 세 개를 차례로 빠져나오고, 걸린 시간을 기록한다.
  function mazeGen(cols, rows) {
    const open = new Array(cols * rows).fill(0), seen = new Array(cols * rows).fill(false), stack = [0];
    const D = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]];
    seen[0] = true;
    while (stack.length) {
      const c = stack[stack.length - 1], x = c % cols, y = Math.floor(c / cols);
      const opts = D.filter(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx]; });
      if (!opts.length) { stack.pop(); continue; }
      const [dx, dy, a, b] = pick(opts), n = (y + dy) * cols + x + dx;
      open[c] |= a; open[n] |= b; seen[n] = true; stack.push(n);
    }
    return open;
  }
  reg({
    id: 'maze', name: '미로 찾기', icon: '🧭', color: '#5aa845', desc: '길을 따라 집까지 가요',
    note: () => (rec().maze ? `가장 빨리 ${rec().maze}초` : '미로 세 개'),
    start(box) {
      const SIZES = [[6, 4], [8, 5], [10, 6]], BIT = { '0,-1': 1, '1,0': 2, '0,1': 4, '-1,0': 8 }, KEY = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] };
      let V = { W: 1, H: 1 }, cols = 6, rows = 4, open = [], me = { c: 0, r: 0, x: 0, y: 0 }, trail = [], lv = 0, time = 0, state = 'intro', banner = null, clock = 0, shown = -1;
      const board = () => hud(`<span class="pg-score"><span>🧭</span><b>${lv + 1}</b><i>/ ${SIZES.length}</i><i>⏱ ${Math.floor(time)}</i></span>`);
      const geo = () => { const c = Math.min((V.W - 32) / cols, (V.H - TOP - 14) / rows); return { c, x0: (V.W - c * cols) / 2, y0: TOP + (V.H - TOP - 8 - c * rows) / 2 }; };
      function load() {
        [cols, rows] = SIZES[lv];
        open = mazeGen(cols, rows);
        me = { c: 0, r: 0, x: 0, y: 0 }; trail = [0]; state = 'play';
        board();
      }
      function reset() { lv = 0; time = 0; banner = null; shown = -1; load(); }
      function step(dx, dy) {
        if (state !== 'play' || !(open[me.r * cols + me.c] & BIT[`${dx},${dy}`])) return false;
        me.c += dx; me.r += dy;
        const id = me.r * cols + me.c;
        if (trail[trail.length - 2] === id) trail.pop(); else trail.push(id);
        if (id === cols * rows - 1) arrived();
        return true;
      }
      function follow(p) {
        if (state !== 'play') return;
        const g = geo(), tc = Math.floor((p.x - g.x0) / g.c), tr = Math.floor((p.y - g.y0) / g.c);
        for (let i = 0; i < 24 && state === 'play'; i++) {
          const dx = Math.sign(tc - me.c), dy = Math.sign(tr - me.r);
          if (!dx && !dy) break;
          const wide = Math.abs(tc - me.c) >= Math.abs(tr - me.r);
          if (!((wide && dx && step(dx, 0)) || (dy && step(0, dy)) || (!wide && dx && step(dx, 0)))) break;
        }
      }
      function arrived() {
        state = 'wait';
        api.S.sfx('good');
        banner = { text: '도착!', color: '#ffe45c', t: 0, life: 1 };
        if (lv < SIZES.length - 1) after(1000, () => { lv++; load(); say(SAY.mazeNext); });
        else after(1000, finish);
      }
      function finish() {
        state = 'end';
        const r = rec(), best = r.maze || 0, t = Math.max(1, Math.ceil(time));
        if (!best || t < best) r.maze = t;
        const stars = prize('maze');
        api.persist();
        api.S.sfx('fanfare'); api.confetti(40);
        say(SAY.mazeEnd, stars && PRIZE_SAY);
        result({ icon: '🏠', title: '미로를 모두 빠져나왔어요!', sub: best && t < best ? `${t}초! 새 기록이에요!` : `${t}초 걸렸어요 · 가장 빠른 기록 ${best ? Math.min(best, t) : t}초`, again: reset, stars });
      }
      const st = stage(box, {
        layout(v) { V = v; },
        down(p) { follow(p); },
        move(p, pressed) { if (pressed) follow(p); },
        key(code, on) { if (on && KEY[code]) step(KEY[code][0], KEY[code][1]); },
        update(dt) {
          clock += dt;
          banner = tick(banner, dt);
          me.x += (me.c - me.x) * Math.min(1, dt * 16); me.y += (me.r - me.y) * Math.min(1, dt * 16);
          if (state !== 'play') return;
          time += dt;
          if (Math.floor(time) !== shown) { shown = Math.floor(time); board(); }
        },
        draw(ctx, v) {
          const { W, H } = v, g = geo(), cs = g.c;
          const bg = ctx.createLinearGradient(0, 0, 0, H);
          bg.addColorStop(0, '#c9efc0'); bg.addColorStop(1, '#8fd18a');
          ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
          if (state === 'intro') return;
          ctx.fillStyle = '#fff8e6'; rr(ctx, g.x0 - 6, g.y0 - 6, cs * cols + 12, cs * rows + 12, 14); ctx.fill();
          ctx.fillStyle = '#ffc56b';
          for (const id of trail) { ctx.beginPath(); ctx.arc(g.x0 + (id % cols + 0.5) * cs, g.y0 + (Math.floor(id / cols) + 0.5) * cs, cs * 0.1, 0, TAU); ctx.fill(); }
          ctx.strokeStyle = '#5b4a8a'; ctx.lineWidth = Math.max(4, cs * 0.1); ctx.lineCap = 'round';
          ctx.beginPath();
          for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
            const o = open[r * cols + c], x = g.x0 + c * cs, y = g.y0 + r * cs;
            if (!(o & 1)) { ctx.moveTo(x, y); ctx.lineTo(x + cs, y); }
            if (!(o & 8)) { ctx.moveTo(x, y); ctx.lineTo(x, y + cs); }
          }
          ctx.moveTo(g.x0 + cs * cols, g.y0); ctx.lineTo(g.x0 + cs * cols, g.y0 + cs * rows); ctx.lineTo(g.x0, g.y0 + cs * rows);
          ctx.stroke();
          emo(ctx, '🏠', g.x0 + (cols - 0.5) * cs, g.y0 + (rows - 0.5) * cs + Math.sin(clock * 4) * 2, cs * 0.66);
          const px = g.x0 + (me.x + 0.5) * cs, py = g.y0 + (me.y + 0.5) * cs, pr = cs * 0.34, face = img(api.face());
          if (face) {
            ctx.save(); ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.clip(); ctx.drawImage(face, px - pr, py - pr, pr * 2, pr * 2); ctx.restore();
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.stroke();
          } else emo(ctx, '🧒', px, py, cs * 0.66);
          pop(ctx, banner, W / 2, H * 0.5, Math.min(64, H * 0.15));
        },
      });
      board();
      intro(box, GAMES.maze, SAY.mazeHow, reset);
      return st.stop;
    },
  });

  // 숨은 그림 찾기: 그림 서른여섯 개 가운데 위쪽에 나온 다섯 개를 찾아 누른다. 틀려도 벌은 없고, 걸린 시간을 기록한다.
  reg({
    id: 'find', name: '숨은 그림 찾기', icon: '🔍', color: '#d9862b', desc: '숨은 그림 다섯 개를 찾아요',
    note: () => (rec().find ? `가장 빨리 ${rec().find}초` : '그림 다섯 개'),
    start(box) {
      const POOL = '🐶 🐱 🐰 🐻 🐼 🦊 🐸 🐵 🦁 🐷 🐯 🐨 🐔 🐧 🐢 🐙 🦋 🐞 🍎 🍌 🍇 🍓 🍉 🍩 🍪 🧁 🎈 🎁 ⚽ 🚗 🚀 ⛵ 🌻 🌈 ⭐ 🌙 🎩 👟 🔑 🧸 🥕 🍄 🎺 🐳'.split(' ');
      const COLS = 9, ROWS = 4, NEED = 5;
      let V = { W: 1, H: 1 }, items = [], want = [], time = 0, state = 'intro', banner = null, clock = 0, shown = -1;
      const board = () => hud(`<span class="fd-hud">${want.map((t) => `<i class="${t.found ? 'ok' : ''}">${t.e}</i>`).join('')}<em>⏱ ${Math.floor(time)}</em></span>`);
      const size = () => Math.min(V.W / COLS, (V.H - TOP - 6) / ROWS) * 0.7;
      const at = (t) => ({ x: t.x * V.W, y: TOP + t.y * (V.H - TOP - 6) });
      function reset() {
        const es = shuffle(POOL.slice()).slice(0, COLS * ROWS);
        items = es.map((e, i) => ({ e, x: (i % COLS + 0.5 + rnd(-0.22, 0.22)) / COLS, y: (Math.floor(i / COLS) + 0.5 + rnd(-0.18, 0.18)) / ROWS, rot: rnd(-0.5, 0.5), s: rnd(0.72, 1.05), found: false, w: 0 }));
        want = shuffle(items.slice()).slice(0, NEED);
        time = 0; shown = -1; banner = null; state = 'play';
        board();
      }
      function finish() {
        const r = rec(), best = r.find || 0, t = Math.max(1, Math.ceil(time));
        if (!best || t < best) r.find = t;
        const stars = prize('find');
        api.persist();
        api.S.sfx('fanfare'); api.confetti(40);
        say(SAY.findEnd, stars && PRIZE_SAY);
        result({ icon: '🔍', title: '숨은 그림을 다 찾았어요!', sub: best && t < best ? `${t}초! 새 기록이에요!` : `${t}초 걸렸어요 · 가장 빠른 기록 ${best ? Math.min(best, t) : t}초`, again: reset, stars });
      }
      const st = stage(box, {
        layout(v) { V = v; },
        down(p) {
          if (state !== 'play') return;
          let hit = null, near = size() * 0.62;
          for (const t of items) { const a = at(t), d = Math.hypot(p.x - a.x, p.y - a.y); if (d < near) { near = d; hit = t; } }
          if (!hit || hit.found) return;
          if (!want.includes(hit)) { hit.w = 0.4; api.S.sfx('nope'); return; }
          hit.found = true;
          api.S.sfx('good');
          board();
          if (want.every((t) => t.found)) { state = 'end'; after(900, finish); } else say(SAY.findGot);
        },
        update(dt) {
          clock += dt;
          banner = tick(banner, dt);
          for (const t of items) if (t.w > 0) t.w -= dt;
          if (state !== 'play') return;
          time += dt;
          if (Math.floor(time) !== shown) { shown = Math.floor(time); board(); }
        },
        draw(ctx, v) {
          const { W, H } = v, s = size();
          const bg = ctx.createLinearGradient(0, 0, 0, H);
          bg.addColorStop(0, '#fff3d6'); bg.addColorStop(1, '#ffd9a8');
          ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = 'rgba(255, 255, 255, .45)';
          for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc(((i * 0.618) % 1) * W, TOP + ((i * 0.377) % 1) * (H - TOP), 26 + (i % 4) * 14, 0, TAU); ctx.fill(); }
          if (state === 'intro') return;
          for (const t of items) {
            const a = at(t);
            if (t.found) { ctx.fillStyle = 'rgba(255, 221, 87, .7)'; ctx.strokeStyle = '#f0a500'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(a.x, a.y, s * 0.62, 0, TAU); ctx.fill(); ctx.stroke(); }
            emo(ctx, t.e, a.x + (t.w > 0 ? Math.sin(t.w * 50) * 5 : 0), a.y, s * t.s, t.found ? 0 : t.rot);
          }
          pop(ctx, banner, W / 2, H * 0.5, Math.min(64, H * 0.15));
        },
      });
      board();
      intro(box, GAMES.find, SAY.findHow, reset);
      return st.stop;
    },
  });

  // 줄넘기: 두 친구가 돌리는 줄이 발밑에 올 때 화면을 눌러 뛴다. 갈수록 빨라지고, 세 번 걸리면 끝(많아야 50번).
  reg({
    id: 'rope', name: '줄넘기', icon: '🪢', color: '#e0703a', desc: '줄에 맞춰 폴짝 뛰어요',
    note: () => (rec().rope ? `최고 ${rec().rope}번` : '세 번 걸리면 끝'),
    start(box) {
      const MAX = 50, GRAV = 25.5, JUMP = 7.14, LIVES = 3; // 뛰는 높이 1, 떠 있는 시간 0.56초
      let V = { W: 1, H: 1 }, p = -Math.PI / 2, y = 0, vy = 0, n = 0, lives = LIVES, wait = 0, state = 'intro', banner = null, clock = 0, fall = 0;
      const board = () => hud(`<span class="pg-score"><span>🪢</span><b>${n}</b><i>${'❤️'.repeat(lives)}${'🤍'.repeat(LIVES - lives)}</i></span>`);
      function reset() { p = -Math.PI / 2; y = 0; vy = 0; n = 0; lives = LIVES; wait = 0.9; fall = 0; banner = null; state = 'play'; board(); }
      function jump() { if (state === 'play' && y <= 0 && fall <= 0) { vy = JUMP; y = 0.001; api.S.sfx('whoosh'); } }
      function finish() {
        const r = rec(), best = r.rope || 0;
        if (n > best) r.rope = n;
        const stars = prize('rope');
        api.persist();
        api.S.sfx('fanfare'); api.confetti(36);
        say(SAY.ropeEnd, stars && PRIZE_SAY);
        result({ icon: '🪢', title: `줄넘기 ${n}번!`, sub: n > best && best ? '새 기록이에요!' : `최고 기록 ${Math.max(n, best)}번`, again: reset, stars });
      }
      const st = stage(box, {
        layout(v) { V = v; },
        down() { jump(); },
        key(code, on) { if (on && (code === 'Space' || code === 'ArrowUp')) jump(); },
        update(dt) {
          clock += dt;
          banner = tick(banner, dt);
          if (fall > 0) fall -= dt;
          if (y > 0) { y += vy * dt; vy -= GRAV * dt; if (y <= 0) { y = 0; vy = 0; } }
          if (state !== 'play') return;
          if (wait > 0) { wait -= dt; return; }
          const was = p;
          p += (TAU / Math.max(0.95, 1.7 - n * 0.03)) * dt;
          if (was < Math.PI / 2 && p >= Math.PI / 2) {
            if (y > 0.2) {
              n++; api.S.sfx('step'); board();
              if (n >= MAX) { state = 'end'; banner = { text: '쉰 번!', color: '#ffe45c', t: 0, life: 1.1 }; after(1100, finish); }
            } else {
              lives--; fall = 0.8; wait = 1.1; p = -Math.PI / 2;
              api.S.sfx('bump'); api.FX.shake(V.cv, 'shake-soft');
              banner = { text: SAY.ropeTrip, color: '#ffd9d9', t: 0, life: 1 };
              board();
              if (lives <= 0) { state = 'end'; after(1100, finish); } else say(SAY.ropeTrip);
            }
          }
          if (p >= Math.PI * 1.5) p -= TAU;
        },
        draw(ctx, v) {
          const { W, H } = v, gy = H * 0.84, s = clamp(H * 0.26, 60, 150), xl = W * 0.5 - Math.min(W * 0.32, s * 2.4), xr = W - xl, hy = gy - s * 0.5;
          const sky = ctx.createLinearGradient(0, 0, 0, gy);
          sky.addColorStop(0, '#9fdcff'); sky.addColorStop(1, '#eaf8ff');
          ctx.fillStyle = sky; ctx.fillRect(0, 0, W, gy);
          emo(ctx, '☀️', W - 60, TOP - 30, 44); emo(ctx, '☁️', W * 0.2 + Math.sin(clock * 0.2) * 16, TOP - 20, 40); emo(ctx, '🌳', W * 0.06, gy - s * 0.5, s); emo(ctx, '🌳', W * 0.95, gy - s * 0.42, s * 0.8);
          ctx.fillStyle = '#8fd46a'; ctx.fillRect(0, gy, W, H - gy);
          ctx.fillStyle = '#7cc45a'; ctx.fillRect(0, gy, W, 6);
          const sn = Math.sin(p), front = Math.cos(p) > 0, my = hy + sn * (sn > 0 ? gy - hy : s * 1.35);
          const rope = (wid, col) => { ctx.strokeStyle = col; ctx.lineWidth = wid; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(xl, hy); ctx.quadraticCurveTo(W / 2, hy + (my - hy) * 2, xr, hy); ctx.stroke(); };
          if (!front) rope(4, '#c9973f');
          emo(ctx, '🐻', xl - s * 0.3, gy - s * 0.42, s * 0.8); emo(ctx, '🐰', xr + s * 0.3, gy - s * 0.42, s * 0.8);
          // 뛰는 아이
          const fy = gy - y * s * 0.42, cx = W / 2, tilt = fall > 0 ? Math.sin(fall * 30) * 0.12 : 0;
          ctx.fillStyle = 'rgba(0, 0, 0, .16)'; ctx.beginPath(); ctx.ellipse(cx, gy + 4, s * (0.26 - y * 0.08), s * 0.05, 0, 0, TAU); ctx.fill();
          ctx.save();
          ctx.translate(cx, fy); ctx.rotate(tilt);
          ctx.strokeStyle = '#3d4a7a'; ctx.lineWidth = s * 0.09; ctx.lineCap = 'round';
          const bend = y > 0 ? s * 0.06 : 0;
          ctx.beginPath(); ctx.moveTo(-s * 0.08, -s * 0.3); ctx.lineTo(-s * 0.1 - bend, -s * 0.04); ctx.moveTo(s * 0.08, -s * 0.3); ctx.lineTo(s * 0.1 + bend, -s * 0.04); ctx.stroke();
          ctx.strokeStyle = '#ffd2a6'; ctx.lineWidth = s * 0.07;
          ctx.beginPath(); ctx.moveTo(-s * 0.14, -s * 0.52); ctx.lineTo(-s * 0.3, -s * (y > 0 ? 0.62 : 0.4)); ctx.moveTo(s * 0.14, -s * 0.52); ctx.lineTo(s * 0.3, -s * (y > 0 ? 0.62 : 0.4)); ctx.stroke();
          ctx.fillStyle = '#ff8a5c'; rr(ctx, -s * 0.17, -s * 0.6, s * 0.34, s * 0.34, s * 0.1); ctx.fill();
          const face = img(api.face()), hr = s * 0.22, hcy = -s * 0.8;
          if (face) {
            ctx.save(); ctx.beginPath(); ctx.arc(0, hcy, hr, 0, TAU); ctx.clip(); ctx.drawImage(face, -hr, hcy - hr, hr * 2, hr * 2); ctx.restore();
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, hcy, hr, 0, TAU); ctx.stroke();
          } else emo(ctx, '🧒', 0, hcy, hr * 2.2);
          ctx.restore();
          if (front) rope(6, '#e0a23c');
          if (state === 'play' && n < 5 && wait <= 0 && p > Math.PI / 2 - 1.5 && p < Math.PI / 2 - 0.5) label(ctx, '지금!', cx, gy - s * 1.5, Math.min(40, H * 0.1), '#ffe45c');
          pop(ctx, banner, W / 2, H * 0.4, Math.min(64, H * 0.15));
        },
      });
      board();
      intro(box, GAMES.rope, SAY.ropeHow, reset);
      return st.stop;
    },
  });

  // 자동차 경주: 둥근 경주로를 세 바퀴. 손가락으로 길을 따라 빙글빙글 돌리면 빨라지고 멈추면 느려진다(운전 놀이와 달리 운전대도 신호도 없다). 친구 차 두 대와 겨룬다.
  reg({
    id: 'race', name: '자동차 경주', icon: '🏁', color: '#3d6fd9', desc: '길을 따라 손가락을 돌려 달려요',
    note: () => { const r = rec().race; return !r ? '세 바퀴 경주' : r.win ? `🏆 1등 ${r.win}번` : `${r.n}번 달렸어요`; },
    start(box) {
      const LAPS = 3, TAPV = 0.04, VMAX = 0.24, RIVALS = [{ color: '#ffb62e', base: 0.092, lane: -1 }, { color: '#5ccf8a', base: 0.11, lane: 1 }];
      let V = { W: 1, H: 1 }, me = { s: 0, v: 0 }, cars = [], state = 'intro', banner = null, clock = 0, over = 0, shown = '', tapped = 0;
      const rank = () => 1 + cars.filter((c) => c.s > me.s).length;
      function board(force) {
        const key = `${Math.min(LAPS, Math.floor(me.s) + 1)}|${rank()}`;
        if (key === shown && !force) return;
        shown = key;
        hud(`<span class="pg-score"><span>🏁</span><b>${Math.min(LAPS, Math.floor(me.s) + 1)}</b><i>/ ${LAPS} 바퀴</i><i>· ${rank()}등</i></span>`);
      }
      function reset() {
        me = { s: 0, v: 0 }; cars = RIVALS.map((r) => Object.assign({ s: 0, ph: rnd(0, TAU), done: false }, r));
        over = 0; tapped = 0; state = 'play'; shown = '';
        banner = { text: SAY.raceGo, color: '#ffe45c', t: 0, life: 1 };
        board(true);
        say(SAY.raceGo);
      }
      function tap() { if (state !== 'play') return; me.v = Math.min(VMAX, me.v + TAPV); tapped = clock; api.S.sfx('step'); }
      // 손가락이 경주로 가운데를 두고 차가 가는 쪽으로 돈 만큼 빨라진다. 반대로 돌리면 그대로다
      let grab = null, step = 0;
      const angle = (p) => Math.atan2((p.y - TOP - (V.H - TOP) / 2) / Math.max(1, V.H - TOP), (p.x - V.W / 2) / V.W);
      function drag(p) {
        const a = angle(p); let d = grab - a; grab = a;
        if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
        if (state !== 'play' || d <= 0) return;
        me.v = Math.min(VMAX, me.v + (d / TAU) * 0.26); tapped = clock; step += d; if (step > 1.6) { step = 0; api.S.sfx('step'); }
      }
      function finish(place) {
        state = 'end';
        const r = rec(), d = r.race || (r.race = { n: 0, win: 0 });
        d.n++;
        if (place === 1) d.win = (d.win || 0) + 1;
        const stars = prize('race');
        api.persist();
        api.S.sfx('fanfare'); api.confetti(place === 1 ? 50 : 24);
        say(place === 1 ? SAY.raceWin : SAY.raceEnd, stars && PRIZE_SAY);
        result({ icon: place === 1 ? '🏆' : '🏁', title: `${place}등으로 들어왔어요!`, sub: place === 1 ? '가장 빨리 달렸어요!' : '더 빠르게 빙글빙글 돌리면 1등도 할 수 있어요.', again: reset, stars });
      }
      const st = stage(box, {
        layout(v) { V = v; },
        down(p) { grab = angle(p); },
        move(p, on) { if (on && grab != null) drag(p); },
        up() { grab = null; },
        key(code, on) { if (on && (code === 'Space' || code === 'ArrowUp' || code === 'ArrowRight')) tap(); },
        update(dt) {
          clock += dt;
          banner = tick(banner, dt);
          if (state !== 'play') return;
          me.v = Math.max(0, me.v - me.v * 0.9 * dt);
          me.s += me.v * dt;
          for (const c of cars) {
            if (c.done) continue;
            const gap = c.s - me.s;
            c.s += c.base * (1 + 0.12 * Math.sin(clock * 0.7 + c.ph)) * (gap > 0.25 ? 0.8 : gap < -0.25 ? 1.12 : 1) * (clock > 0 ? 1 : 0) * dt;
            if (c.s >= LAPS) { c.s = LAPS + 0.02; c.done = true; }
          }
          board();
          if (me.s >= LAPS) { finish(1 + cars.filter((c) => c.done).length); return; }
          if (cars.every((c) => c.done) && (over += dt) > 8) finish(cars.length + 1);
        },
        draw(ctx, v) {
          const { W, H } = v, cx = W / 2, cy = TOP + (H - TOP) / 2 - 4, tw = Math.min((H - TOP) * 0.15, W * 0.07), RX = W / 2 - tw - 18, RY = (H - TOP) / 2 - tw - 12;
          ctx.fillStyle = '#7fcf63'; ctx.fillRect(0, 0, W, H);
          for (let i = 0; i < 12; i++) emo(ctx, i % 3 ? '🌼' : '🌳', ((i * 0.618) % 1) * W, ((i * 0.377) % 1) * H, i % 3 ? 16 : 30);
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(cx, cy, RX + tw + 5, RY + tw + 5, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#5a5f6e'; ctx.beginPath(); ctx.ellipse(cx, cy, RX + tw, RY + tw, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(cx, cy, RX - tw, RY - tw, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#8fd96f'; ctx.beginPath(); ctx.ellipse(cx, cy, RX - tw - 5, RY - tw - 5, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, .55)'; ctx.lineWidth = 3; ctx.setLineDash([16, 16]); ctx.beginPath(); ctx.ellipse(cx, cy, RX, RY, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
          // 결승선(아래 가운데)
          const q = tw / 4;
          for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) % 2 ? '#222' : '#fff'; ctx.fillRect(cx - q + j * q, cy + RY - tw + i * q, q, q); }
          // 가운데: 누르라는 손짓과 빠르기
          if (state === 'play') {
            const hot = clock - tapped < 0.5;
            label(ctx, hot ? '달려라!' : '길을 따라 빙글빙글!', cx, cy - Math.min(26, RY * 0.22), Math.min(34, H * 0.08), hot ? '#ffe45c' : '#fff');
            const bw = Math.min(RX * 0.9, 220), bh = 14, bx = cx - bw / 2, by = cy + Math.min(14, RY * 0.12);
            ctx.fillStyle = 'rgba(0, 0, 0, .25)'; rr(ctx, bx, by, bw, bh, 7); ctx.fill();
            ctx.fillStyle = '#ff5a5a'; rr(ctx, bx, by, Math.max(bh, bw * (me.v / VMAX)), bh, 7); ctx.fill();
            if (!hot) { ctx.globalAlpha = 0.6 + 0.3 * Math.sin(clock * 8); const ga = Math.PI / 2 - clock * 2.6; emo(ctx, '👆', cx + RX * Math.cos(ga), cy + RY * Math.sin(ga) + 14, 40); ctx.globalAlpha = 1; }
          }
          const len = tw * 0.95, wid = tw * 0.5;
          const put = (s, lane, o) => {
            const a = Math.PI / 2 - s * TAU, rx = RX + lane * tw * 0.55, ry = RY + lane * tw * 0.55;
            drawCar(ctx, cx + rx * Math.cos(a), cy + ry * Math.sin(a), len, wid, Object.assign({ tilt: Math.atan2(-ry * Math.cos(a), rx * Math.sin(a)) }, o));
          };
          for (const c of cars) put(c.s, c.lane, { color: c.color });
          put(me.s, 0, { color: '#ef3e5b', face: img(api.face()) });
          pop(ctx, banner, W / 2, H * 0.3, Math.min(64, H * 0.15));
        },
      });
      board(true);
      intro(box, GAMES.race, SAY.raceHow, reset);
      return st.stop;
    },
  });

  window.Play = {
    init(a) {
      api = a;
      $('#playBack').addEventListener('click', () => {
        api.hush(); api.S.sfx('tap');
        if (onBack && onBack()) return;
        leave();
      });
    },
    cards, open, enter, stop, lines,
    /** 놀러 가기(places.js)와 장소 놀이(playkit.js)가 쓴다: 놀이 목록 · 별 주기(하루 한 번, 네 놀이까지) */
    games: () => ORDER.map((id) => { const g = GAMES[id]; return { id, name: g.name, icon: g.icon, color: g.color, desc: g.desc, prized: prized(id) }; }),
    prize, prized, PRIZE, PRIZE_SAY,
    /** 우리 집 부엌(cook.js)이 같은 손맛으로 요리하게 그릇 안 그림 엔진과 재료 손질법을 내어 준다 */
    kitchen: () => ({ scene, ING, HOW, SH, SHEET, LEVELS, COOK_N, COOKHOW, ckHands, spoon, ICON, EGG, bag, ico, ORD }),
  };
})();
