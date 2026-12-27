/* 놀이터에서 친구들과 하는 놀이 — 그네 높이 타기 · 술래잡기 · 멀리뛰기 · 구슬치기.
   늦게 받는 파일(village.js extLoad). 놀이터(playground.js)의 땅 위에 놀이 자리(마커)를 세우고, 다가가 누르면 playkit.js 의 장면이 열린다.
   놀이마다: 초대 카드(친구가 부른다) → 차례를 지키며 같이 논다(친구 차례는 성격대로 저절로) → 결과(별 · 우정 하트 · 도장 · 장면 카드).
   아이와 견주는 순위는 없다. 기록은 어제의 나와 견준다(내 최고 기록). 말은 SAY · 친구 말은 FSAY 에 모아 lines()/palLines() 로 내보낸다. */
(function () {
  'use strict';
  let C = null;
  const K = () => window.PlayKit;
  const { PI } = Math, TAU = PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const VW = 1280, VH = 720;
  const SAY = {
    swingTip: '그네가 가는 쪽으로 손가락을 쓱 밀어요!', swingNice: '딱 좋아! 더 높이!', swingHi: '와, 하늘까지 닿을 것 같아요!', swingFriends: '이번에는 친구들 차례예요. 응원해 줘요!',
    swingRoof: '지붕만큼 올라갔어요!', swingTree: '나무만큼 올라갔어요!', swingCloud: '구름만큼 올라갔어요!', swingRainbow: '무지개까지 올라갔어요!',
    tagCount: '하나, 둘, 셋, 넷, 다섯, 여섯, 일곱, 여덟, 아홉, 열! 다 숨었니?', tagSeek: '친구들이 숨었어요. 수상한 곳을 눌러서 찾아봐요!', tagNone: '여긴 없네?', tagAll: '친구들을 다 찾았어요!', tagTime: '시간이 다 됐어요. 숨은 친구가 나와요!',
    tagHide: '이번엔 내가 숨을 차례예요. 숨을 곳을 골라요!', tagSeeker: '술래가 찾으러 와요. 숨을 죽여요!', tagFound: '들켰다! 얼른 기둥으로 달려요! 손가락으로 땅을 쓱쓱 밀어요!', tagSafe: '세이프! 기둥에 먼저 닿았어요!', tagCaught: '잡혔다! 그래도 재미있었어요!', tagHidden: '끝까지 못 찾았어요! 숨기 왕이에요!',
    jumpTip: '나를 잡고 앞으로 끌면 달려요. 흰 발판에서 손을 떼요!', jumpFoul: '발판을 지나쳤어요. 한 번 더!', jumpGood: '멋지게 뛰었어요!', jumpFriends: '친구들도 차례로 뛰어요.',
    marTip: '내 구슬을 끌었다가 놓으면 튕겨 나가요. 가운데 구슬을 밖으로 밀어내요!', marGot: '구슬을 땄어요!', marFriends: '이번엔 친구들 차례예요.', marShare: '초코가 구슬을 하나도 못 땄어요. 어떻게 할까요?', marShared: '초코에게 구슬을 나눠 줬어요. 초코가 활짝 웃어요!', marLater: '괜찮아요. 다음에 나눠 줘도 돼요.',
    myTurn: '내 차례예요!', ready: '준비!', go: '시작!',
    stickTip: '가운데 막대가 쓰러지지 않게, 모래를 손가락으로 내 쪽으로 끌어와요!', stickMine: '내 차례예요! 모래를 끌어와요.', stickCareful: '막대가 흔들흔들해요. 아주 조금만 살살 가져와요!', stickPull: '모래를 아래로 쭉 끌어와요.',
    stickGood: '살살 잘 가져왔어요!', stickWobble: '막대가 흔들흔들해요!', stickFallMe: '앗, 막대가 쓰러졌어요!', stickFallMe2: '막대가 쓰러졌어요! 괜찮아요, 다음엔 조금씩 가져와요.', stickSafe: '끝까지 막대를 지켰어요! 조심조심 정말 잘했어요.', stickAsk: '모래성 다 만들었으면 같이 막대 쓰러뜨리기 할래?',
  };
  const FSAY = { // 친구마다 하는 말(그 친구 목소리로 읽는다)
    found: { byeol: '어머, 들켰다! 반짝 숨었는데!', buri: '으앗, 찾았네! 떨려서 들켰나 봐.', kkamnyang: '부엉! 나무 뒤에 있었는데 어떻게 알았어?', pado: '첨벙! 들켰다! 눈이 참 밝네!', choco: '헤헤, 들켰다! 다음엔 더 잘 숨을 거야!' },
    seekFound: { byeol: '찾았다! 거기 숨어 있었구나!', buri: '어, 어… 찾았다! 나도 찾을 수 있어!', kkamnyang: '부엉! 찾았다! 발이 보였어!', pado: '찾았다! 내가 잡으러 간다!', choco: '헤헤, 찾았다! 숨기 대장은 눈치도 빨라!' },
    seekMiss: { byeol: '여긴 없네. 어디 숨었지?', buri: '으음, 여긴 아니야. 조금 무섭다…', kkamnyang: '부엉, 여기도 아니네. 잘 숨었는걸!', pado: '여긴 없다! 다음!', choco: '어라, 여긴 아니네? 잘 숨었다!' },
    give: { choco: '정말? 고마워! 다음엔 내가 나눠 줄게!' },
    noMarble: { choco: '으응… 나는 하나도 못 땄어.' },
    swingMine: { byeol: '내 차례! 반짝반짝 높이 가자!', buri: '내 차례… 조금만 높이 탈래.', kkamnyang: '내 차례! 뒤로 갔을 때 발을 굴러야 해, 부엉!', pado: '내 차례! 하늘까지 간다!', choco: '내 차례! 헤헤, 구름 잡으러 간다!' },
    jumpMine: { byeol: '내 차례! 반짝 뛰어 볼게!', buri: '내 차례… 떨리지만 뛰어 볼게!', kkamnyang: '내 차례! 발판을 잘 보고, 부엉!', pado: '내 차례! 멀리멀리!', choco: '내 차례! 원숭이는 점프 대장!' },
    stickMine: { byeol: '내 차례! 살살 가져갈게.', buri: '으, 떨린다… 아주 조금만!', kkamnyang: '부엉, 막대를 잘 보면서 가져가야 해!', pado: '내 차례! 듬뿍 가져가자!', choco: '헤헤, 요만큼만 쏙!' },
    marMine: { byeol: '내 차례! 살살 튕길게!', buri: '내 차례! 세게 치면 되나?', kkamnyang: '내 차례! 똑바로 겨눠서, 부엉!', pado: '내 차례! 첨벙 튕긴다!', choco: '내 차례! 헤헤, 구슬아 나와라!' },
  };
  const fs = (k, f) => FSAY[k][f] || Object.values(FSAY[k])[0];

  // ── 놀이터에 세우는 놀이 자리 ──
  const SPOTS = { swing2: [1010, 735], tag: [1900, 1480], longjump: [560, 1445], marbles: [2420, 1330], stick: [1360, 1390] };
  function patchEnts(a, out) {
    if (a !== 'playground' || !K()) return out;
    const h = new Date().getHours();
    if (h >= 20 || h < 7) return out; // 밤에는 친구들이 집에 갔다(놀이터 규칙과 같다)
    K().station(out, { id: 'swing2', name: '그네 높이 타기', icon: '🪢', x: SPOTS.swing2[0], y: SPOTS.swing2[1], art: 'pgg_swing_spot', h: 110, start: () => swing() });
    K().station(out, { id: 'tag', name: '술래잡기', icon: '🏃', x: SPOTS.tag[0], y: SPOTS.tag[1], art: 'pgg_tag_post', h: 190, start: () => tag() });
    K().station(out, { id: 'longjump', name: '멀리뛰기', icon: '🦘', x: SPOTS.longjump[0], y: SPOTS.longjump[1], art: 'pgg_jump_board', h: 120, col: { box: [150, 40] }, start: () => longjump() });
    K().station(out, { id: 'marbles', name: '구슬치기', icon: '🔮', x: SPOTS.marbles[0], y: SPOTS.marbles[1], art: 'pgg_marble_ring', h: 90, col: { r: 60 }, start: () => marbles() });
    K().station(out, { id: 'stick', name: '막대 쓰러뜨리기', icon: '🪵', x: SPOTS.stick[0], y: SPOTS.stick[1], h: 110, col: { r: 50 }, start: () => stick() });
    return out;
  }
  const mapSpots = (a) => (a === 'playground' ? [['pk_tag', '🏃', '술래잡기'], ['pk_longjump', '🦘', '멀리뛰기'], ['pk_marbles', '🔮', '구슬치기'], ['pk_swing2', '🪢', '그네 높이'], ['pk_stick', '🪵', '막대 쓰러뜨리기']] : []);
  const areaOf = (id) => (typeof id === 'string' && id.startsWith('pk_') && SPOTS[id.slice(3)] ? 'playground' : null);
  function enter(a) { if (a !== 'playground' || !window.Places) return; const inv = window.Places.invite(); if (inv.p === 'pg' && !inv.done && SPOTS[inv.g]) C.later(2600, () => { const e = C.W().ent(`pk_${inv.g}`); if (e) C.W().float(e.x, e.y - 160, `${K().pal(inv.f).name}: 여기야!`, '#fff'); }); }

  // ── 1. 그네 높이 타기 ─────────────────────────────────────
  // 그네는 사인 운동. 표시가 막대 위를 한 번 왕복하는 동안 초록 구역(뒤로 갔다 돌아오는 순간)에서 누르면 더 높이 간다.
  const LEVELS = [[0.3, '지붕', 'swingRoof', '🏠'], [0.55, '나무', 'swingTree', '🌳'], [0.8, '구름', 'swingCloud', '☁️'], [1.0, '무지개', 'swingRainbow', '🌈']];
  const levelOf = (a) => { let l = null; LEVELS.forEach((x) => { if (a >= x[0]) l = x; }); return l; };
  function swing() {
    K().play({ id: 'swing2', name: '그네 높이 타기', icon: '🪢', bg: '#cdebff', steps: ['그네가 앞으로 가면 앞으로, 뒤로 가면 뒤로 쓱 밀어요', '그네가 가는 쪽과 맞으면 더 높이 올라가요!', '여덟 번 구르면 얼마나 높이 갔는지 봐요'], run: (S) => {
      const st = { amp: 0.12, ph: 0, n: 0, judged: [], rider: 'me', who: 0, results: {}, best: null, stage: 'me', fly: 0 };
      const ORDER = ['me'].concat(S.friends.slice(0, 2)); S.dbg = st;
      const PERIOD = 2.6;
      const vel = () => Math.cos(st.ph * TAU); // 그네가 가는 쪽과 빠르기(-1 왼쪽 ~ 1 오른쪽)
      S.turns(ORDER, 'me');
      S.tip(SAY.swingTip);
      /** 손가락으로 쓱 민 쪽(dir)이 그네가 가는 쪽과 맞으면 높이 올라간다 */
      const pump = (dir) => {
        if (st.stage !== 'me' || st.n >= 8 || S.done) return;
        const v = vel(), j = v * dir > 0 ? (Math.abs(v) > 0.35 ? 2 : 1) : Math.abs(v) < 0.35 ? 1 : 0;
        st.n++; st.judged.push(j);
        st.amp = clamp(st.amp + [-0.01, 0.085, 0.14][j], 0.1, 1.05);
        C.sfx(['pop', 'good', 'letter'][j]); K().flash(S, K().JUDGE[j][0], K().JUDGE[j][1]);
        if (j === 2) K().burst(S, 640, 300, 10, ['#fff3a0', '#fff', '#ffd54a']);
        if (st.n === 1) S.tip(null);
        if (j === 2 && st.n === 4) S.say(S.friends[0], K().pal(S.friends[0]).cheer[1]);
        S.meter(`높이 ${LEVELS.filter((l) => st.amp >= l[0]).map((l) => l[3]).join('') || '🌱'} · ${st.n}/8`);
        if (st.n >= 8) S.later(600, finishMine);
      };
      function finishMine() {
        const lv = levelOf(st.amp); st.results.me = lv ? lv[1] : '조금';
        C.sfx('win'); S.tip(lv ? SAY[lv[2]] : SAY.swingHi); S.bar('');
        S.later(2400, friendsTurn);
      }
      async function friendsTurn() {
        st.stage = 'fr'; S.narr(SAY.swingFriends);
        for (let i = 1; i < ORDER.length && S.alive; i++) {
          const f = ORDER[i]; st.rider = f; st.amp = 0.12; S.turns(ORDER, f, st.results);
          await S.wait(600); S.say(f, fs('swingMine', f)); await S.wait(1800);
          const sk = K().skillOf(f, i), target = 0.25 + sk * 0.8;
          for (let n = 0; n < 8 && S.alive; n++) { await S.wait(PERIOD * 1000 * 0.28); st.amp = clamp(st.amp + (target - 0.12) / 8, 0.1, 1.05); C.sfx('pop'); S.meter(`${K().pal(f).name} · 높이 ${LEVELS.filter((l) => st.amp >= l[0]).map((l) => l[3]).join('') || '🌱'}`); }
          const lv = levelOf(st.amp); st.results[f] = lv ? lv[1] : '조금';
          S.say(f, lv && lv[0] >= 0.55 ? K().pal(f).win : K().pal(f).lose); await S.wait(1600);
        }
        if (!S.alive) return;
        st.rider = 'me'; st.amp = 0.12; S.turns(ORDER, null, st.results);
        const lvMe = LEVELS.find((l) => l[1] === st.results.me), score = lvMe ? LEVELS.indexOf(lvMe) + 1 : 0;
        K().result(S, { icon: lvMe ? lvMe[3] : '🪢', title: lvMe ? `${st.results.me}까지 올라갔어요!` : '그네를 신나게 탔어요!', sub: `딱 좋아 ${st.judged.filter((j) => j === 2).length}번 · 좋아 ${st.judged.filter((j) => j === 1).length}번`, say: lvMe ? SAY[lvMe[2]] : SAY.swingHi,
          record: { key: 'swing2', val: score, unit: '단계' }, friends: ORDER.slice(1), scene: `${ORDER.slice(1).map((f) => K().pal(f).name).join(', ')}${K().josa(K().pal(ORDER[ORDER.length - 1]).name, '과', '와')} 그네를 탔어요. 발을 굴러서 ${st.results.me}까지 올라갔어요!`, again: () => swing() });
      }
      // 그리기
      const SX = 640, TOP = 150, L = 330;
      S.stage({
        update(dt) { st.ph += dt / PERIOD; st.fly += dt; },
        draw(ctx) {
          K().sky(ctx, { horizon: 520 });
          // 높이 표시(왼쪽): 지붕 · 나무 · 구름 · 무지개
          LEVELS.forEach((l, i) => { const y = 470 - l[0] * 330; K().text(ctx, `${l[3]} ${l[1]}`, 120, y, 22, st.amp >= l[0] ? '#d9661c' : '#8a6a4f', 'left', st.amp >= l[0] ? '#fff6d6' : 'rgba(255,255,255,.7)'); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.setLineDash([8, 10]); ctx.beginPath(); ctx.moveTo(250, y); ctx.lineTo(1100, y); ctx.stroke(); ctx.setLineDash([]); void i; });
          // 그네 틀
          ctx.strokeStyle = '#e04f88'; ctx.lineWidth = 16; ctx.lineCap = 'round';
          [[SX - 300, 520, SX - 230, TOP], [SX - 160, 520, SX - 230, TOP], [SX + 300, 520, SX + 230, TOP], [SX + 160, 520, SX + 230, TOP]].forEach(([a, b, c, d]) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); });
          ctx.strokeStyle = '#2f3b6e'; ctx.beginPath(); ctx.moveTo(SX - 240, TOP); ctx.lineTo(SX + 240, TOP); ctx.stroke();
          // 줄과 의자(옆에서 본 그네: 각도 = amp * sin)
          const ang = Math.sin(st.ph * TAU) * st.amp * 1.1, px = SX + Math.sin(ang) * L, py = TOP + Math.cos(ang) * L;
          ctx.strokeStyle = '#8a6a4f'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(SX - 6, TOP); ctx.lineTo(px - 6, py); ctx.moveTo(SX + 6, TOP); ctx.lineTo(px + 6, py); ctx.stroke();
          K().shadow(ctx, px, 530, 60 - Math.abs(ang) * 20, 0.15);
          ctx.save(); ctx.translate(px, py); ctx.rotate(ang); ctx.fillStyle = '#ff8a3d'; K().rr(ctx, -50, -6, 100, 16, 8); ctx.fill();
          const im = st.rider === 'me' ? K().heroImg() : K().palImg(st.rider);
          K().draw(ctx, im, 0, 4, 150, { emoji: st.rider === 'me' ? '🧒' : '🐥', flip: ang < 0 }); ctx.restore();
          // 응원하는 친구들(오른쪽)
          ORDER.slice(1).concat(S.friends.slice(2, 4)).forEach((f, i) => { if (f === st.rider) return; const x = 1000 + i * 70, y = 560 + (i % 2) * 20, hop = f === S.friends[0] && Math.sin(S.t * 6) > 0.6 ? 8 : 0; K().shadow(ctx, x, y, 28); K().draw(ctx, K().palImg(f), x, y - hop, 110, { emoji: '🐥', flip: true }); });
          if (st.stage === 'me' && st.n < 8) { const d = vel() > 0 ? 1 : -1; if (Math.abs(vel()) > 0.35) K().text(ctx, d > 0 ? '▶▶' : '◀◀', px + d * 130, py - 60, 44, '#ff8a3d', 'center', 'rgba(255,255,255,.85)'); if (!st.n) K().hint(ctx, S.t, [[SX - 90, 470], [SX + 110, 470]]); }
          K().drawFlash(ctx, S); K().drawParts(ctx, S, 1 / 60);
        },
        down(p) { st.dn = p; },
        move(p) { if (!st.dn) return; const dx = p.x - st.dn.x; if (Math.abs(dx) > 90) { st.dn = null; pump(dx > 0 ? 1 : -1); } },
        up() { st.dn = null; },
      });
    } });
  }

  // ── 2. 술래잡기 ───────────────────────────────────────────
  // 1라운드: 내가 술래. 친구 넷이 여섯 곳 중 넷에 숨는다. 수상한 곳(살짝 흔들린다)을 눌러 찾는다.
  // 2라운드: 친구가 술래. 내가 숨을 곳을 고르면 술래가 세 곳을 살핀다. 들키면 기둥까지 톡톡 달리기.
  const HIDES = [[200, 330, '🌳', '큰 나무'], [470, 250, '🪨', '바위'], [760, 300, '🛝', '미끄럼틀'], [1060, 330, '🌲', '소나무'], [330, 560, '🧱', '낮은 담'], [900, 580, '🌿', '덤불']];
  function tag() {
    K().play({ id: 'tag', name: '술래잡기', icon: '🏃', bg: '#a6db7f', steps: ['먼저 내가 술래예요. 열까지 세면 친구들이 숨어요', '살짝 흔들리는 곳을 눌러 친구를 찾아요', '다음엔 내가 숨어요. 들키면 기둥까지 톡톡 달려요!'], run: (S) => {
      const seeker = S.host, hiders = S.friends.filter((f) => f !== seeker).slice(0, 4);
      const st = { round: 0, hide: {}, found: [], t: 0, limit: 45, me: { x: 640, y: 660 }, walking: null, peek: {}, mySpot: null, seekAt: null, dash: null, over: false };
      const seed = C.hash(`${C.today()}|tag`); S.dbg = st;
      // 친구들이 숨는 곳(넷)
      const spots = HIDES.map((h, i) => i); for (let i = spots.length - 1; i > 0; i--) { const j = (seed + i * 131) % (i + 1); [spots[i], spots[j]] = [spots[j], spots[i]]; }
      hiders.forEach((f, i) => { st.hide[spots[i]] = f; });
      S.turns(['me'].concat(hiders), 'me');
      const count = () => { S.tip('하나, 둘, 셋… 열!', { silent: true }); C.say(SAY.tagCount); st.round = 0; S.later(4500, () => { st.round = 1; st.t = 0; S.tip(SAY.tagSeek); }); };
      count();
      const walkTo = (x, y, fn) => { st.walking = { x0: st.me.x, y0: st.me.y, x, y, t: 0, fn }; };
      function check(i) {
        if (st.round !== 1 || st.walking || st.over) return;
        const [hx, hy] = HIDES[i];
        walkTo(hx + 70, hy + 40, () => {
          const f = st.hide[i];
          if (f && !st.found.includes(f)) {
            st.found.push(f); delete st.hide[i]; C.sfx('good'); K().burst(S, hx, hy - 40, 12, ['#ffd0e4', '#fff', '#ffe08a']);
            S.say(f, fs('found', f)); K().flash(S, `${K().pal(f).name} 찾았다!`, '#ff8a3d');
            S.turns(['me'].concat(hiders), 'me', Object.fromEntries(st.found.map((x) => [x, '✅'])));
            if (st.found.length >= hiders.length) { st.round = 1.5; S.later(2200, () => { S.tip(SAY.tagAll); S.later(2200, round2); }); }
          } else { C.sfx('pop'); S.narr(SAY.tagNone, { ms: 1500 }); }
        });
      }
      function timeUp() { st.round = 1.5; S.tip(SAY.tagTime); Object.keys(st.hide).forEach((i) => { const f = st.hide[i]; if (!st.found.includes(f)) st.found.push(f); }); S.later(2600, round2); }
      // 2라운드: 내가 숨는다
      function round2() {
        st.round = 2; st.hide = {}; st.mySpot = null; st.me = { x: 640, y: 660 };
        S.turns(['me'].concat(hiders), seeker); S.tip(SAY.tagHide);
      }
      function hideAt(i) {
        if (st.round !== 2 || st.walking) return;
        const [hx, hy] = HIDES[i];
        walkTo(hx - 60, hy + 30, () => { st.mySpot = i; st.round = 2.5; S.tip(SAY.tagSeeker); S.later(1200, seekerGo); });
      }
      async function seekerGo() {
        const order = HIDES.map((h, i) => i).filter((i) => i !== st.mySpot); for (let i = order.length - 1; i > 0; i--) { const j = (seed + i * 71) % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
        const visits = order.slice(0, 2); if ((seed >> 5) % 3 !== 0) visits.splice((seed >> 7) % 3, 0, st.mySpot); // 셋 중 두 번은 내 자리도 들여다본다
        st.seekAt = { x: 640, y: 680 };
        for (let k = 0; k < visits.length && S.alive; k++) {
          const i = visits[k], [hx, hy] = HIDES[i];
          st.seekTo = { x: hx + 70, y: hy + 40, x0: st.seekAt.x, y0: st.seekAt.y, t: 0 }; await S.wait(1300); if (!S.alive) return;
          st.seekAt = { x: hx + 70, y: hy + 40 }; st.seekTo = null;
          if (i === st.mySpot) { S.say(seeker, fs('seekFound', seeker)); C.sfx('pop'); await S.wait(1400); return dash(); }
          S.say(seeker, fs('seekMiss', seeker)); await S.wait(1500);
        }
        if (!S.alive) return;
        st.round = 3; st.over = true; S.tip(SAY.tagHidden); S.later(2200, () => finish(true));
      }
      function dash() {
        st.round = 2.7; st.dash = { n: 0, need: 10, t: 0, limit: 6, sx: st.me.x, sy: st.me.y }; S.tip(SAY.tagFound);
      }
      /** 땅을 쓱쓱 민 만큼 달린다 */
      function tapDash() { const d = st.dash; if (!d || st.over) return; d.n++; C.sfx('step'); if (d.n >= d.need) { st.over = true; st.round = 3; S.bar(''); C.sfx('win'); S.tip(SAY.tagSafe); S.later(2000, () => finish(true, true)); } }
      function finish(safe, dashed) {
        const n = st.found.length, names = hiders.map((f) => K().pal(f).name).join(', ');
        K().result(S, { icon: '🏃', title: safe ? (dashed ? '세이프! 기둥에 먼저 닿았어요!' : '끝까지 안 들켰어요!') : '잡혔다! 그래도 재미있었어요!', sub: `찾은 친구 ${n}/${hiders.length}`, say: safe ? (dashed ? SAY.tagSafe : SAY.tagHidden) : SAY.tagCaught, friends: hiders.concat([seeker]).slice(0, 5),
          scene: `처음엔 내가 술래였어요. ${names} 모두 숨었는데, ${st.found[0] ? `${K().pal(st.found[0]).name}${K().josa(K().pal(st.found[0]).name, '을', '를')} 제일 먼저 찾았어요` : '열심히 찾았어요'}. 다음엔 ${K().pal(seeker).name}${K().josa(K().pal(seeker).name, '이', '가')} 술래였는데, ${safe ? '나는 끝까지 안 들켰어요!' : '나는 잡혔지만 신났어요!'}`, again: () => tag() });
      }
      S.stage({
        update(dt) {
          if (st.round === 1) { st.t += dt; if (st.t > st.limit) timeUp(); }
          if (st.walking) { const w = st.walking; w.t += dt * 2.2; const k = Math.min(1, w.t); st.me.x = w.x0 + (w.x - w.x0) * k; st.me.y = w.y0 + (w.y - w.y0) * k; if (k >= 1) { st.walking = null; w.fn(); } }
          if (st.seekTo) { const s = st.seekTo; s.t += dt; const k = Math.min(1, s.t / 1.2); st.seekAt.x = s.x0 + (s.x - s.x0) * k; st.seekAt.y = s.y0 + (s.y - s.y0) * k; }
          if (st.dash) { const d = st.dash; d.t += dt; if (d.t > d.limit && !st.over) { st.over = true; st.round = 3; S.bar(''); S.tip(SAY.tagCaught); S.later(1800, () => finish(false)); } }
        },
        draw(ctx) {
          // 위에서 본 놀이터 바닥
          ctx.fillStyle = '#a6db7f'; ctx.fillRect(0, 0, VW, VH); ctx.fillStyle = '#95cf6c'; for (let i = 0; i < 30; i++) { const x = (i * 211) % VW, y = (i * 157) % VH; ctx.beginPath(); ctx.ellipse(x, y, 60, 22, 0, 0, TAU); ctx.fill(); }
          ctx.fillStyle = '#f3dda8'; ctx.beginPath(); ctx.ellipse(640, 690, 300, 60, 0, 0, TAU); ctx.fill();
          // 기둥(술래 기둥)
          ctx.fillStyle = '#c9a46a'; K().rr(ctx, 620, 560, 40, 130, 10); ctx.fill(); ctx.fillStyle = '#ff5a4e'; ctx.beginPath(); ctx.moveTo(660, 560); ctx.lineTo(720, 580); ctx.lineTo(660, 600); ctx.fill();
          // 숨는 곳
          HIDES.forEach((h, i) => {
            const [x, y, em] = h, f = st.hide[i], peek = f && st.round === 1 && Math.sin(S.t * 2.1 + i * 1.7) > 0.86, wig = peek ? Math.sin(S.t * 30) * 4 : 0;
            if (st.round === 2 && !st.walking) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.ellipse(x, y + 40, 90, 36, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
            if (f && peek) K().draw(ctx, K().palImg(f), x + 50, y + 10, 90, { emoji: '🐥', alpha: 0.9 });
            if (st.mySpot === i) K().draw(ctx, K().heroImg(), x - 50, y + 30, 120, { emoji: '🧒' });
            ctx.save(); ctx.translate(wig, 0); ctx.font = `150px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; ctx.textAlign = 'center'; ctx.fillText(em, x, y + 50); ctx.restore();
            K().text(ctx, h[3], x, y + 80, 18, '#4a3826', 'center', 'rgba(255,255,255,.85)');
          });
          // 찾은 친구들은 옆에 모여 응원
          st.found.forEach((f, i) => { K().draw(ctx, K().palImg(f), 1140 + (i % 2) * 70, 560 + Math.floor(i / 2) * 70, 100, { emoji: '🐥', flip: true }); });
          // 나(술래) · 술래 친구
          if (st.mySpot == null) { K().shadow(ctx, st.me.x, st.me.y, 34); K().draw(ctx, K().heroImg(), st.me.x, st.me.y, 150, { emoji: '🧒' }); }
          if (st.seekAt) { K().shadow(ctx, st.seekAt.x, st.seekAt.y, 30); K().draw(ctx, K().palImg(seeker), st.seekAt.x, st.seekAt.y, 130, { emoji: '🦉' }); }
          if (st.round === 1) { const left = Math.max(0, Math.ceil(st.limit - st.t)); K().text(ctx, `⏱️ ${left}`, 1180, 70, 30, left <= 10 ? '#e5484d' : '#4a3826', 'center', 'rgba(255,255,255,.9)'); }
          if (st.round === 0) K().text(ctx, '눈 감고 열까지!', 640, 360, 48, '#fff', 'center', 'rgba(0,0,0,.25)');
          if (st.dash) { const d = st.dash; K().powerBar(ctx, 390, 470, 500, 36, d.n / d.need, { label: '땅을 쓱쓱 밀어 달려요!' }); if (!d.n) K().hint(ctx, S.t, [[520, 560], [760, 560]], 1); const k = d.n / d.need; const x = d.sx + (640 - d.sx) * k, y = d.sy + (620 - d.sy) * k; K().draw(ctx, K().heroImg(), x, y, 150, { emoji: '🧒' }); }
          K().drawFlash(ctx, S); K().drawParts(ctx, S, 1 / 60);
        },
        down(p) {
          if (st.round === 1 || st.round === 2) { let best = -1, bd = 1e9; HIDES.forEach((h, i) => { const d = Math.hypot(p.x - h[0], p.y - (h[1] + 20)); if (d < 140 && d < bd) { bd = d; best = i; } }); if (best < 0) return; C.sfx('tap'); if (st.round === 1) check(best); else hideAt(best); }
          else if (st.dash) st.rub = { x: p.x, y: p.y, d: 0 };
        },
        move(p) { const r = st.rub; if (!r || !st.dash) return; r.d += Math.hypot(p.x - r.x, p.y - r.y); r.x = p.x; r.y = p.y; while (r.d > 170) { r.d -= 170; tapDash(); } },
        up() { st.rub = null; },
      });
    } });
  }

  // ── 3. 멀리뛰기 ───────────────────────────────────────────
  // 내 캐릭터를 손가락으로 잡고 앞으로 끌면 따라 달린다(빨리 끌수록 힘이 찬다). 발판 위에서 손을 떼면(또는 위로 튕기면) 뛴다. 거리 = 1 + 힘×2 + 정확도×1.5 (m)
  function longjump() {
    K().play({ id: 'longjump', name: '멀리뛰기', icon: '🦘', bg: '#cdebff', steps: ['나를 손가락으로 잡고 앞으로 끌면 달려요', '흰 발판 위에 왔을 때 손을 떼면 뛰어요!', '친구들도 차례로 뛰어요. 깃발로 기록을 봐요'], run: (S) => {
      const ORDER = ['me'].concat(S.friends.slice(0, 4)), BOARD = 700, SAND = 760;
      const st = { who: 0, runner: 'me', x: 120, run: false, power: 0, fly: null, flags: {}, tries: 0, state: 'wait', land: 0 }; S.dbg = st;
      S.turns(ORDER, 'me'); S.tip(SAY.jumpTip);
      function release() {
        st.run = false;
        if (st.x > BOARD + 50) { st.state = 'foul'; C.sfx('nope'); K().flash(S, '파울!', '#e5484d'); S.tip(SAY.jumpFoul); st.tries++; return S.later(1500, () => { st.state = 'wait'; st.x = 120; }); }
        const acc = clamp(1 - Math.abs(st.x - BOARD) / 110, 0, 1), dist = +(1 + st.power * 2 + acc * 1.5).toFixed(1);
        jump(dist, acc);
      }
      function jump(dist, acc) {
        st.state = 'fly'; st.fly = { x0: st.x, t: 0, dur: 0.9 + dist * 0.12, dist }; C.sfx('jump');
        if (acc > 0.8) K().flash(S, '딱 맞았다!', '#ff8a3d'); else if (acc > 0.5) K().flash(S, '좋아!', '#3f9142');
        S.later(st.fly.dur * 1000, () => land(dist));
      }
      function land(dist) {
        st.flags[st.runner] = dist; st.state = 'landed'; C.sfx('good'); K().burst(S, st.x, 500, 12, ['#f3dda8', '#fff', '#ffd54a']);
        S.turns(ORDER, st.runner, Object.fromEntries(Object.keys(st.flags).map((k) => [k, `${st.flags[k]}m`])));
        if (st.runner === 'me') { S.tip(SAY.jumpGood); S.later(1800, next); } else { S.say(st.runner, dist >= 3 ? K().pal(st.runner).win : K().pal(st.runner).lose); S.later(1500, next); }
      }
      async function next() {
        st.who++; st.x = 120; st.fly = null; st.state = 'wait';
        if (st.who >= ORDER.length) return done();
        st.runner = ORDER[st.who]; S.turns(ORDER, st.runner, Object.fromEntries(Object.keys(st.flags).map((k) => [k, `${st.flags[k]}m`])));
        if (st.who === 1) { S.bar(''); S.narr(SAY.jumpFriends); await S.wait(1400); }
        if (!S.alive) return;
        S.say(st.runner, fs('jumpMine', st.runner)); await S.wait(1100); if (!S.alive) return;
        const sk = K().skillOf(st.runner, st.who); st.state = 'run'; st.run = true; st.power = 0; st.auto = { sk, rel: BOARD - 60 + sk * 70 };
      }
      function done() {
        const mine = st.flags.me, names = ORDER.slice(1).map((f) => K().pal(f).name);
        K().result(S, { icon: '🦘', title: `${mine}m 뛰었어요!`, sub: `파울 ${st.tries}번 · 친구 다섯이 차례로 뛰었어요`, say: SAY.jumpGood, record: { key: 'longjump', val: mine, unit: 'm' }, friends: ORDER.slice(1),
          scene: `${names.join(', ')}${K().josa(names[names.length - 1], '과', '와')} 멀리뛰기를 했어요. 발판을 딱 맞춰서 ${mine}m를 뛰었어요!`, again: () => longjump() });
      }
      S.stage({
        update(dt) {
          if (st.run && st.runner === 'me') { // 손가락을 따라 달린다. 빨리 끌수록 힘이 찬다
            const v = clamp((st.fx - st.x) * 7, 0, 520); st.x += v * dt; st.power = clamp(st.power + dt * (v / 520) * 1.1, 0, 1); st.v = v;
            if (st.x > BOARD + 120) release();
          } else if (st.run) {
            st.power = clamp(st.power + dt / 1.7, 0, 1); st.x += (220 + st.power * 240) * dt;
            if (st.runner !== 'me' && st.auto && st.x >= st.auto.rel) { st.run = false; const acc = clamp(1 - Math.abs(st.x - BOARD) / 110, 0, 1); jump(+(1 + st.power * 2 * (0.6 + st.auto.sk * 0.4) + acc * 1.5).toFixed(1), acc); }
          }
          if (st.fly) { const f = st.fly; f.t += dt; const k = Math.min(1, f.t / f.dur); st.x = f.x0 + f.dist * 115 * k; st.land = k; }
        },
        draw(ctx) {
          K().sky(ctx, { horizon: 430 });
          // 달리는 길 · 발판 · 모래밭
          ctx.fillStyle = '#d9a66c'; ctx.fillRect(0, 440, SAND, 120); ctx.fillStyle = '#fff'; ctx.fillRect(BOARD - 30, 440, 60, 120); ctx.fillStyle = '#f3dda8'; K().rr(ctx, SAND, 420, 520, 160, 30); ctx.fill();
          for (let m = 1; m <= 4; m++) { const x = BOARD + m * 115; ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, 430); ctx.lineTo(x, 580); ctx.stroke(); K().text(ctx, `${m}m`, x, 600, 18, '#8a6a4f'); }
          // 깃발(기록)
          Object.keys(st.flags).forEach((k, i) => { const x = BOARD + st.flags[k] * 115, col = k === 'me' ? '#ff5a4e' : K().pal(k).col; ctx.fillStyle = '#8a6a4f'; ctx.fillRect(x - 2, 400, 4, 70); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, 400); ctx.lineTo(x + 40, 412); ctx.lineTo(x, 424); ctx.fill(); K().text(ctx, k === 'me' ? '나' : K().pal(k).name, x + 4, 390 - (i % 2) * 20, 15, '#4a3826', 'left', 'rgba(255,255,255,.85)'); });
          // 기다리는 친구들(왼쪽 위)
          ORDER.slice(1).forEach((f, i) => { if (f === st.runner) return; K().shadow(ctx, 60 + i * 60, 400, 22); K().draw(ctx, K().palImg(f), 60 + i * 60, 400, 84, { emoji: '🐥' }); });
          // 뛰는 사람
          const im = st.runner === 'me' ? K().heroImg() : K().palImg(st.runner), fy = st.fly ? -Math.sin(st.land * PI) * (120 + st.fly.dist * 30) : 0, bob = st.run && (st.runner !== 'me' || st.v > 40) ? Math.abs(Math.sin(S.t * 18)) * 10 : 0;
          K().shadow(ctx, st.x, 520, 36 + fy * 0.1, 0.18); K().draw(ctx, im, st.x, 520 + fy - bob, 160, { emoji: st.runner === 'me' ? '🧒' : '🐥', rot: st.fly ? 0.2 : 0 });
          if (st.state === 'run') K().powerBar(ctx, 340, 545, 600, 34, st.power, { label: st.runner === 'me' ? (st.x > BOARD - 90 && st.x < BOARD + 50 ? '지금 손을 떼요!' : '달려요…') : `${K().pal(st.runner).name} 차례` });
          if (st.state === 'wait' && st.runner === 'me') { K().text(ctx, '나를 잡고 끌어서 달려요. 흰 발판에서 손을 떼요!', 640, 300, 24, '#4a3826', 'center', 'rgba(255,255,255,.85)'); K().hint(ctx, S.t, [[st.x + 10, 470], [BOARD, 470]], 2.2); }
          K().drawFlash(ctx, S); K().drawParts(ctx, S, 1 / 60);
        },
        down(p) { if (st.state !== 'wait' || st.runner !== 'me' || S.done || Math.hypot(p.x - st.x, p.y - 440) > 170) return; st.state = 'run'; st.run = true; st.power = 0; st.v = 0; st.fx = p.x; st.grab = p.x - st.x; C.sfx('step'); S.tip(null); },
        move(p) { if (st.run && st.runner === 'me') st.fx = p.x - st.grab + 20; },
        up() { if (st.state !== 'run' || st.runner !== 'me') return; if (st.x < 360) { st.run = false; st.state = 'wait'; st.x = 120; return S.tip(SAY.jumpTip); } release(); }, // 달리다 만 것은 다시
      });
    } });
  }

  // ── 4. 구슬치기 ───────────────────────────────────────────
  // 동그라미 안 구슬 일곱 개. 내 구슬을 끌었다 놓으면(새총처럼) 튕겨 나간다. 밖으로 밀려난 구슬은 내 것. 나 세 번, 친구 넷이 한 번씩.
  const KINDS = [['#ff6fa5', '딸기'], ['#63b8f0', '하늘'], ['#ffc93c', '해님'], ['#9b78e6', '포도'], ['#5dbb5e', '풀잎'], ['#ff8a3d', '귤'], ['#2f3b6e', '밤하늘'], ['#fff', '우유'], ['#8d5a3a', '초코'], ['#ff5a4e', '토마토'], ['#7fe3d0', '민트'], ['#f3dda8', '모래']];
  function marbles() {
    K().play({ id: 'marbles', name: '구슬치기', icon: '🔮', bg: '#d9a66c', steps: ['가운데 구슬 일곱 개를 동그라미 밖으로 밀어내요', '내 구슬을 끌었다가 손을 떼면 새총처럼 튕겨요', '나는 세 번, 친구들은 한 번씩 쳐요. 딴 구슬은 도감에 모여요'], run: (S) => {
      const CX = 640, CY = 380, R = 210, ORDER = ['me'].concat(S.friends.slice(0, 4));
      const seed = C.hash(`${C.today()}|mar`), kinds = KINDS.map((k, i) => i).sort((a, b) => ((seed * (a + 3)) % 97) - ((seed * (b + 3)) % 97)).slice(0, 7);
      const ms = kinds.map((k, i) => { const a = (i / 7) * TAU, r = i ? 70 : 0; return { x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r * 0.8, vx: 0, vy: 0, k, out: 0, r: 22 }; });
      const st = { who: 0, shots: 0, shooter: { x: CX, y: 640, vx: 0, vy: 0, r: 24, k: -1 }, drag: null, moving: false, got: {}, turn: 'me', auto: null, state: 'aim', shared: false };
      ORDER.forEach((f) => { st.got[f] = []; }); S.dbg = st;
      S.turns(ORDER, 'me'); S.tip(SAY.marTip);
      const sc = () => Object.fromEntries(ORDER.map((f) => [f, `${st.got[f].length}개`]));
      function shoot(dx, dy) {
        const L = Math.hypot(dx, dy); if (L < 12) return;
        const p = Math.min(1, L / 160); st.shooter.vx = (-dx / L) * p * 1000; st.shooter.vy = (-dy / L) * p * 1000; st.moving = true; st.state = 'move'; C.sfx('whoosh');
      }
      function settle() {
        st.moving = false;
        // 밖으로 나간 구슬은 치는 사람 것
        ms.forEach((m) => { if (!m.out && Math.hypot(m.x - CX, (m.y - CY) / 0.8) > R) { m.out = 1; st.got[st.turn].push(m.k); C.sfx('coin'); K().burst(S, m.x, m.y, 8, [KINDS[m.k][0], '#fff']); if (st.turn === 'me') K().flash(S, `${KINDS[m.k][1]} 구슬!`, '#ff8a3d'); } });
        S.turns(ORDER, st.turn, sc());
        st.shooter.x = CX + (st.turn === 'me' ? 0 : rnd(-80, 80)); st.shooter.y = 640; st.shooter.vx = st.shooter.vy = 0;
        const left = ms.filter((m) => !m.out).length;
        if (st.turn === 'me') { st.shots++; if (st.shots < 3 && left) { st.state = 'aim'; return; } }
        S.later(900, next);
      }
      async function next() {
        st.who++;
        if (st.who >= ORDER.length || !ms.some((m) => !m.out)) return share();
        st.turn = ORDER[st.who]; S.turns(ORDER, st.turn, sc());
        if (st.who === 1) { S.narr(SAY.marFriends); await S.wait(1500); }
        if (!S.alive) return;
        S.say(st.turn, fs('marMine', st.turn)); await S.wait(1200); if (!S.alive) return;
        const tgt = ms.filter((m) => !m.out).sort((a, b) => Math.hypot(a.x - CX, a.y - 640) - Math.hypot(b.x - CX, b.y - 640))[0];
        if (!tgt) return share();
        const sk = K().skillOf(st.turn, st.who), dx = tgt.x - st.shooter.x + rnd(-1, 1) * (1 - sk) * 60, dy = tgt.y - st.shooter.y, L = Math.hypot(dx, dy), p = 0.5 + sk * 0.5;
        st.shooter.vx = (dx / L) * p * 1000; st.shooter.vy = (dy / L) * p * 1000; st.moving = true; st.state = 'move'; C.sfx('whoosh');
      }
      /** 초코(숨기 대장)가 하나도 못 땄으면 나눠 주기(마음 약속) */
      async function share() {
        const poor = ORDER.slice(1).find((f) => !st.got[f].length), mine = st.got.me.length;
        if (!poor || !mine) return done();
        S.say(poor, fs('noMarble', poor)); await S.wait(1800); if (!S.alive) return;
        C.overlay(`<h2>🔮 구슬 나누기</h2><p>${SAY.marShare.replace('초코', K().pal(poor).name)}</p><div class="vl-opts"><button class="vl-opt" data-pk="give"><i>🤝</i><b>내 구슬 하나를 나눠 줘요</b></button><button class="vl-opt" data-pk="keep"><i>🙂</i><b>다음에 나눠 줘요</b></button></div>`, (e) => {
          const b = e.target.closest('[data-pk]'); if (!b) return; C.closeOverlay();
          if (b.dataset.pk === 'give') { st.shared = poor; st.got[poor].push(st.got.me.pop()); C.sfx('good'); S.say(poor, fs('give', poor) || K().pal(poor).win); S.tip(SAY.marShared); S.turns(ORDER, null, sc()); C.T().stat.share = (C.T().stat.share || 0) + 1; }
          else { S.tip(SAY.marLater); }
          S.later(2600, done);
        });
        C.say(SAY.marShare.replace('초코', K().pal(poor).name));
      }
      function done() {
        const d = window.Places ? window.Places.D() : null;
        if (d) { d.marbles = d.marbles || {}; st.got.me.forEach((k) => { d.marbles[k] = (d.marbles[k] || 0) + 1; }); }
        const n = st.got.me.length, names = ORDER.slice(1).map((f) => K().pal(f).name), book = d ? Object.keys(d.marbles).length : 0;
        K().result(S, { icon: '🔮', title: `구슬 ${n}개를 땄어요!`, sub: `구슬 도감 ${book}/${KINDS.length}가지${st.shared ? ` · ${K().pal(st.shared).name}에게 하나를 나눠 줬어요 💛` : ''}`, say: SAY.marGot, record: { key: 'marbles', val: n, unit: '개' }, friends: ORDER.slice(1),
          scene: `${names.join(', ')}${K().josa(names[names.length - 1], '과', '와')} 구슬치기를 했어요. 구슬 ${n}개를 땄고${st.shared ? `, 하나도 못 딴 ${K().pal(st.shared).name}에게 하나를 나눠 줬어요.` : ' 모두 신나게 놀았어요.'}`, again: () => marbles() });
      }
      const all = () => [st.shooter].concat(ms.filter((m) => !m.out));
      S.stage({
        update(dt) {
          if (!st.moving) return;
          const list = all(); let moving = false;
          list.forEach((m) => { m.x += m.vx * dt; m.y += m.vy * dt; const v = Math.hypot(m.vx, m.vy); if (v > 0) { const nv = Math.max(0, v - 420 * dt); m.vx *= nv / v; m.vy *= nv / v; if (nv > 2) moving = true; } });
          for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), md = a.r + b.r; if (d > 0 && d < md) { const nx = dx / d, ny = dy / d, p = ((a.vx - b.vx) * nx + (a.vy - b.vy) * ny); if (p > 0) { a.vx -= p * nx; a.vy -= p * ny; b.vx += p * nx; b.vy += p * ny; C.sfx('blip'); } const ov = (md - d) / 2; a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov; } }
          list.forEach((m) => { if (m.x < 30 || m.x > VW - 30) { m.vx *= -0.5; m.x = clamp(m.x, 30, VW - 30); } if (m.y < 30 || m.y > VH - 30) { m.vy *= -0.5; m.y = clamp(m.y, 30, VH - 30); } });
          if (!moving) settle();
        },
        draw(ctx) {
          ctx.fillStyle = '#d9a66c'; ctx.fillRect(0, 0, VW, VH); ctx.fillStyle = '#c99657'; for (let i = 0; i < 40; i++) { const x = (i * 331) % VW, y = (i * 211) % VH; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill(); }
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(CX, CY, R, R * 0.8, 0, 0, TAU); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fill();
          // 둘러앉은 친구들
          ORDER.slice(1).forEach((f, i) => { const a = -PI * 0.85 + i * (PI * 0.7 / 3), x = CX + Math.cos(a) * 360, y = CY + 60 + Math.sin(a) * 200; K().shadow(ctx, x, y, 30); K().draw(ctx, K().palImg(f), x, y, st.turn === f ? 130 : 110, { emoji: '🐥', flip: x > CX }); if (st.turn === f) K().text(ctx, '차례!', x, y - 150, 18, '#d9661c', 'center', '#fff'); });
          K().shadow(ctx, CX, 690, 40); K().draw(ctx, K().heroImg(), CX - 120, 700, 150, { emoji: '🧒' });
          // 구슬
          const mar = (m, r, col) => { ctx.save(); ctx.beginPath(); ctx.arc(m.x, m.y, r, 0, TAU); const g = ctx.createRadialGradient(m.x - r * 0.35, m.y - r * 0.35, r * 0.1, m.x, m.y, r); g.addColorStop(0, '#fff'); g.addColorStop(0.3, col); g.addColorStop(1, col); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); };
          ms.forEach((m) => { if (!m.out) { K().shadow(ctx, m.x, m.y + 18, 18, 0.12); mar(m, m.r, KINDS[m.k][0]); } });
          K().shadow(ctx, st.shooter.x, st.shooter.y + 20, 20, 0.12); mar(st.shooter, st.shooter.r, '#ffe08a');
          if (st.drag) { const d = st.drag, L = Math.min(160, Math.hypot(d.x - st.shooter.x, d.y - st.shooter.y)); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(st.shooter.x, st.shooter.y); ctx.lineTo(d.x, d.y); ctx.stroke(); ctx.setLineDash([]); const dx = st.shooter.x - d.x, dy = st.shooter.y - d.y, LL = Math.hypot(dx, dy) || 1; ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(st.shooter.x, st.shooter.y); ctx.lineTo(st.shooter.x + (dx / LL) * L * 1.6, st.shooter.y + (dy / LL) * L * 1.6); ctx.stroke(); K().powerBar(ctx, 390, 50, 500, 30, L / 160, { label: '세기' }); }
          if (st.turn === 'me') K().text(ctx, `내 차례 ${st.shots + 1}/3`, 1150, 130, 24, '#4a3826', 'center', 'rgba(255,255,255,.9)');
          // 내가 딴 구슬
          st.got.me.forEach((k, i) => mar({ x: 60 + i * 44, y: 70 }, 16, KINDS[k][0]));
          K().drawFlash(ctx, S); K().drawParts(ctx, S, 1 / 60);
        },
        down(p) { if (st.state !== 'aim' || st.turn !== 'me' || st.moving) return; st.drag = { x: p.x, y: p.y }; },
        move(p) { if (st.drag) { st.drag.x = p.x; st.drag.y = p.y; } },
        up(p) { if (!st.drag) return; const d = st.drag; st.drag = null; shoot(d.x - st.shooter.x, d.y - st.shooter.y); void p; },
      });
    } });
  }

  // ── 5. 막대 쓰러뜨리기(모래 뺏기) ─────────────────────────────
  // 모래 더미 가운데에 막대를 꽂고, 차례대로 모래를 내 쪽으로 끌어온다. 막대를 쓰러뜨린 사람이 진다(벌은 없다).
  // 많이 가져올수록 막대가 흔들린다 — 흔들림을 보고 조금씩 가져오는 조절을 익힌다. 친구 차례는 성격대로 저절로(겁 많은 부리는 아주 조금, 파도는 듬뿍).
  const GREED = { byeol: 7, buri: 4, kkamnyang: 6, pado: 11, choco: 8 };
  function stick() {
    K().play({ id: 'stick', name: '막대 쓰러뜨리기', icon: '🪵', bg: '#f3dfa6', intro: '모래성 막대 놀이 하자! 막대를 쓰러뜨리면 지는 거야!', steps: ['모래 더미 가운데에 막대가 꽂혀 있어요', '내 차례에 모래를 손가락으로 내 쪽으로 끌어와요', '막대를 쓰러뜨린 사람이 져요. 흔들흔들하면 조금만!'], run: (S) => {
      const CX = 640, BASE = 520, ORDER = ['me'].concat(S.friends.slice(0, 3));
      const SEAT = { me: [640, 712, 150], 0: [190, 640, 140], 1: [1090, 640, 140], 2: [1060, 330, 120] }; // 친구 자리(차례 순서대로)
      const st = { sand: 100, fallAt: 24 + Math.floor(Math.random() * 14), who: 0, turn: 'me', drag: null, piles: {}, fall: 0, fallDir: 1, loser: null, takes: 0, myTakes: 0, busy: false, grains: [] };
      ORDER.forEach((f) => { st.piles[f] = 0; }); S.dbg = st;
      const seat = (f) => (f === 'me' ? SEAT.me : SEAT[ORDER.indexOf(f) - 1]);
      const danger = () => clamp(1 - (st.sand - st.fallAt) / 34, 0, 1);
      const mound = () => ({ rx: 110 + st.sand * 2.3, h: 24 + st.sand * 1.35 });
      const sc = () => Object.fromEntries(ORDER.map((f) => [f, f === 'me' ? '나' : K().pal(f).name]));
      let tipT = 0; const tip = (t, o) => { S.tip(t, o); clearTimeout(tipT); tipT = S.later(4800, () => S.tip(null)); }; // 알림 띠가 모래 더미를 가리지 않게 잠깐만
      S.turns(ORDER, 'me', sc()); tip(SAY.stickTip);
      /** 모래를 가져간다: 막대가 버티면 다음 차례, 못 버티면 쓰러진다 */
      async function take(f, a) {
        a = Math.max(2, Math.round(a));
        const greedy = a > st.sand * 0.5; // 한 번에 너무 많이 가져가면 바로 쓰러진다
        st.sand = Math.max(0, st.sand - a); st.piles[f] += a; st.takes++;
        const [sx, sy] = seat(f);
        for (let i = 0; i < Math.min(26, 6 + a); i++) st.grains.push({ x: CX + rnd(-60, 60), y: BASE - mound().h * 0.5 + rnd(-20, 20), tx: sx + rnd(-50, 50), ty: sy - 40 + rnd(-14, 14), t: -i * 0.02 });
        C.sfx('pop');
        if (st.sand < st.fallAt || greedy) { st.loser = f; st.fallDir = sx < CX ? -1 : 1; st.fall = 0.001; C.sfx('nope'); await S.wait(1300); if (!S.alive) return; return over(); }
        if (f === 'me') { st.myTakes++; K().flash(S, danger() > 0.55 ? SAY.stickWobble : SAY.stickGood, danger() > 0.55 ? '#d9661c' : '#3f9142'); if (danger() > 0.55) C.say(SAY.stickWobble); }
        await S.wait(900); if (!S.alive) return;
        next();
      }
      async function next() {
        st.who = (st.who + 1) % ORDER.length; st.turn = ORDER[st.who]; S.turns(ORDER, st.turn, sc());
        if (st.turn === 'me') { tip(danger() > 0.55 ? SAY.stickCareful : SAY.stickMine, { silent: danger() <= 0.55 && st.myTakes > 1 }); st.busy = false; return; }
        st.busy = true;
        S.say(st.turn, fs('stickMine', st.turn)); await S.wait(1300); if (!S.alive) return;
        const sk = K().skillOf(st.turn, st.takes), d = danger();
        let a = (GREED[st.turn] || 7) * (1 - d * 0.75 * sk) + rnd(-2, 2);
        if (d > 0.85 && sk > 0.6) a = Math.min(a, 3);
        await take(st.turn, a);
      }
      function over() {
        const me = st.loser === 'me', who = me ? null : K().pal(st.loser);
        if (me) S.narr(SAY.stickFallMe); else { S.say(st.loser, who.lose); }
        S.later(2400, () => {
          const names = ORDER.slice(1).map((f) => K().pal(f).name);
          K().result(S, { icon: '🪵', title: me ? '막대가 쓰러졌어요!' : '끝까지 막대를 지켰어요!', sub: me ? '괜찮아요! 다음엔 흔들흔들할 때 조금씩 가져와요.' : `${who.name}${K().josa(who.name, '이', '가')} 막대를 쓰러뜨렸어요. 모래를 ${st.myTakes}번 살살 가져왔어요.`, say: me ? SAY.stickFallMe2 : SAY.stickSafe, friends: ORDER.slice(1),
            scene: `${names.join(', ')}${K().josa(names[names.length - 1], '과', '와')} 모래 더미에 막대를 꽂고 막대 쓰러뜨리기를 했어요. ${me ? '내가 막대를 쓰러뜨렸지만 다 같이 깔깔 웃었어요.' : `${who.name}${K().josa(who.name, '이', '가')} 막대를 쓰러뜨렸고, 나는 끝까지 조심조심 모래를 가져왔어요.`}`, again: () => stick() });
        });
      }
      S.stage({
        update(dt) {
          if (st.fall && st.fall < 1) st.fall = Math.min(1, st.fall + dt * 1.6);
          st.grains.forEach((g) => { g.t += dt; });
          st.grains = st.grains.filter((g) => g.t < 0.7);
        },
        draw(ctx) {
          ctx.fillStyle = '#f3dfa6'; ctx.fillRect(0, 0, VW, VH); ctx.fillStyle = '#ead08a'; for (let i = 0; i < 60; i++) { const x = (i * 331) % VW, y = (i * 211) % VH; ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill(); }
          const m = mound(), top = BASE - m.h;
          // 친구들과 각자 모은 모래
          ORDER.forEach((f) => {
            const [x, y, h] = seat(f), p = st.piles[f];
            if (p) { ctx.fillStyle = '#e2c271'; ctx.beginPath(); ctx.ellipse(x + (x < CX ? 80 : -80) * (f === 'me' ? 0 : 1) + (f === 'me' ? 130 : 0), y - (f === 'me' ? 30 : 10), 24 + p * 1.4, 10 + p * 0.6, 0, 0, TAU); ctx.fill(); }
            if (f === 'me') return;
            K().shadow(ctx, x, y, 34); K().draw(ctx, K().palImg(f), x, y, st.turn === f ? h + 16 : h, { emoji: '🐥', flip: x > CX });
            if (st.turn === f && !st.loser) K().text(ctx, '차례!', x, y - h - 30, 20, '#d9661c', 'center', '#fff');
          });
          // 모래 더미
          K().shadow(ctx, CX, BASE + 6, m.rx * 0.95, 0.16);
          const g = ctx.createLinearGradient(0, top, 0, BASE); g.addColorStop(0, '#f6dc94'); g.addColorStop(1, '#d9b462'); ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(CX - m.rx, BASE); ctx.bezierCurveTo(CX - m.rx * 0.55, BASE, CX - m.rx * 0.35, top, CX, top); ctx.bezierCurveTo(CX + m.rx * 0.35, top, CX + m.rx * 0.55, BASE, CX + m.rx, BASE); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(CX - m.rx * 0.18, top + m.h * 0.3, m.rx * 0.16, m.h * 0.12, -0.3, 0, TAU); ctx.fill();
          // 막대: 흔들림은 위험할수록 크게, 쓰러지면 바닥까지
          const d = danger(), wob = st.fall ? 0 : Math.sin(S.t * (4 + d * 5)) * d * 0.14, ang = wob + (st.fall ? st.fallDir * 1.45 * (st.fall * st.fall) : 0);
          ctx.save(); ctx.translate(CX, top + 14); ctx.rotate(ang); ctx.fillStyle = '#8a5a2b'; K().rr(ctx, -9, -190, 18, 200, 8); ctx.fill(); ctx.fillStyle = '#e8584f'; ctx.beginPath(); ctx.moveTo(9, -188); ctx.lineTo(60, -170); ctx.lineTo(9, -150); ctx.closePath(); ctx.fill(); ctx.restore();
          if (d > 0.55 && !st.fall) K().text(ctx, '흔들흔들!', CX + 120, top - 150, 24, '#d9661c', 'center', 'rgba(255,255,255,.9)');
          // 날아가는 모래 알갱이
          st.grains.forEach((q) => { if (q.t < 0) return; const k = Math.min(1, q.t / 0.6); ctx.fillStyle = '#d9b462'; ctx.beginPath(); ctx.arc(q.x + (q.tx - q.x) * k, q.y + (q.ty - q.y) * k - Math.sin(k * PI) * 60, 6, 0, TAU); ctx.fill(); });
          // 끌고 있는 모래(손에 쥔 만큼)
          if (st.drag) { const a = st.drag.a; ctx.fillStyle = '#d9b462'; ctx.beginPath(); ctx.ellipse(st.drag.x, st.drag.y, 16 + a * 2.2, 9 + a, 0, 0, TAU); ctx.fill(); K().powerBar(ctx, 390, 40, 500, 30, a / 24, { label: a < 6 ? '살살 조금' : a < 14 ? '알맞게' : '많이!', zone: [0, 0.3] }); }
          // 나
          K().shadow(ctx, SEAT.me[0], SEAT.me[1], 40); K().draw(ctx, K().heroImg(), SEAT.me[0] - 10, SEAT.me[1] + 40, SEAT.me[2], { emoji: '🧒' });
          if (st.turn === 'me' && !st.loser && !st.drag) { const bob = Math.sin(S.t * 4) * 8; K().text(ctx, '👆 모래를 아래로 끌어와요', CX, BASE + 60 + bob, 24, '#4a3826', 'center', 'rgba(255,255,255,.9)'); }
          K().drawFlash(ctx, S); K().drawParts(ctx, S, 1 / 60);
        },
        down(p) {
          if (st.turn !== 'me' || st.busy || st.loser) return;
          const m = mound(); if (Math.abs(p.x - CX) > m.rx || p.y < BASE - m.h - 40 || p.y > BASE + 40) return;
          st.drag = { x0: p.x, y0: p.y, x: p.x, y: p.y, a: 0 };
        },
        move(p) { if (!st.drag) return; st.drag.x = p.x; st.drag.y = p.y; st.drag.a = clamp(Math.hypot(p.x - st.drag.x0, Math.max(0, p.y - st.drag.y0) * 1.2) / 11, 0, 24); },
        up() {
          if (!st.drag) return; const a = st.drag.a; st.drag = null;
          if (a < 2) { tip(SAY.stickPull); return; }
          st.busy = true; take('me', a);
        },
      });
    } });
  }

  function lines() { return Object.values(SAY).concat(LEVELS.map((l) => `${l[1]}까지 올라갔어요!`), ['파울!', '딱 맞았다!', '찾았다!', '눈 감고 열까지!', '모래성 막대 놀이 하자! 막대를 쓰러뜨리면 지는 거야!', '모래 더미 가운데에 막대가 꽂혀 있어요 내 차례에 모래를 손가락으로 내 쪽으로 끌어와요 막대를 쓰러뜨린 사람이 져요. 흔들흔들하면 조금만!', '구슬 나누기', '내 구슬 하나를 나눠 줘요', '다음에 나눠 줘요'], KINDS.map((k) => `${k[1]} 구슬!`)); }
  function palLines() { const out = []; Object.keys(FSAY).forEach((k) => Object.keys(FSAY[k]).forEach((f) => out.push([f, FSAY[k][f]]))); Object.keys(GREED).forEach((f) => out.push([f, '모래성 막대 놀이 하자! 막대를 쓰러뜨리면 지는 거야!'])); return out; }
  function parentHtml() {
    if (!C || !window.Places) return '';
    const d = window.Places.D(), n = (id) => d.n[id] || 0;
    if (!['swing2', 'tag', 'longjump', 'marbles', 'stick'].some(n)) return '';
    return `<section><h3>놀이터 친구 놀이</h3><dl class="vp-facts"><div><dt>그네 높이 타기</dt><dd>${n('swing2')}번${d.best.swing2 ? ` · 최고 ${['', '지붕', '나무', '구름', '무지개'][d.best.swing2]}` : ''}</dd></div><div><dt>술래잡기</dt><dd>${n('tag')}번</dd></div><div><dt>멀리뛰기</dt><dd>${n('longjump')}번${d.best.longjump ? ` · 최고 ${d.best.longjump}m` : ''}</dd></div><div><dt>구슬치기</dt><dd>${n('marbles')}번 · 도감 ${Object.keys(d.marbles || {}).length}/${KINDS.length}</dd></div><div><dt>막대 쓰러뜨리기</dt><dd>${n('stick')}번</dd></div></dl><p class="vp-note">때맞추기(그네), 찾기와 숨기(술래잡기), 힘 조절과 때맞추기(멀리뛰기), 세기와 방향(구슬치기), 조금씩 가져오는 조절(막대 쓰러뜨리기)을 익힙니다. 구슬치기에서 하나도 못 딴 친구에게 나눠 주는 선택은 나눔 기록에 적힙니다.</p></section>`;
  }
  function init(c) { C = c; }
  window.PgGames = { swing, tag, longjump, marbles, stick, SAY, FSAY, KINDS, LEVELS };
  (window.VillageExt = window.VillageExt || []).push({ key: 'pgg', init, patchEnts, areaOf, mapSpots, enter, parentHtml, lines, palLines, sig: () => (new Date().getHours() >= 20 || new Date().getHours() < 7 ? 'n' : 'd') });
})();
