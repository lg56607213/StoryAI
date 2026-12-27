/* 게임월드 — 마을 서쪽의 실내 오락실. 꼬마 로봇 삐삐가 맞아 준다.
   늦게 받는 파일(village.js extLoad). playkit.js 뒤에 받는다.
   · 두더지 잡기 · 자동차 경주 · 풍선 터뜨리기 · 짝 맞추기 · 퍼즐 · 숨은 그림(play.js 에 있던 놀이)은 오락실 안의 기계에서 열리고, 끝나면 오락실로 돌아온다
   · 인형뽑기 · 벽돌깨기 · 댄스 머신은 친구와 같이 하는 새 놀이(playkit.js 장면)
   · 인형뽑기는 뽑기(확률)가 아니라 실력: 집게 그림자가 인형 한가운데에 오면 반드시 잡힌다. 놀이 티켓은 날마다 3장, 친구와 논 만큼 더 받는다(하루 6장까지). 별은 쓰지 않는다
   저장: save.town.ar = { days, d, n{놀이:횟수}, tk{d, used}, plush{id:개수}, bricks } */
(function () {
  'use strict';
  let C = null;
  const K = () => window.PlayKit;
  const { PI } = Math, TAU = PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const VW = 1280, VH = 720;
  const PIPI = { name: '삐삐', art: 'npc_pipi', emoji: '🤖' };
  const SAY = {
    hi: '게임월드에 왔어요! 삐삐에게 가면 놀이 티켓을 알려 줘요.', pipiHi: '삐삐삐! 어서 와요! 여기는 게임월드예요. 별은 쓰지 않고, 놀이 티켓으로 인형을 뽑아요.',
    tkInfo: '놀이 티켓은 날마다 3장이에요. 놀이터나 운동센터에서 친구와 놀면 한 장씩 더 받아요. 하루 6장까지!', tkNone: '오늘 티켓을 다 썼어요. 놀이터나 운동센터에서 친구와 놀면 한 장 더 받아요!', tkUse: '티켓 한 장을 넣었어요!',
    clawTip1: '집게를 손가락으로 끌어요. 주황 그림자가 인형 한가운데에 오면 손을 떼요!', clawDrop: '집게가 내려가요…', clawGot: '뽑았다! 인형이 나오는 곳으로 떨어져요!', clawMiss: '아쉽다, 살짝 비켜 갔어요. 그림자를 인형 가운데에 맞춰 봐요.', clawBook: '인형 모음집에 들어갔어요!',
    brickTip: '손가락을 좌우로 움직여 판을 옮겨요. 공을 튕겨서 벽돌을 깨요!', brickAll: '벽돌을 다 깼어요!', brickTime: '시간 끝! 많이 깼어요!', brickDrop: '공이 떨어졌어요. 부기가 던져 줘요!',
    danceTip: '내려오는 동그라미가 고리에 닿을 때 같은 색 발판을 눌러요!', danceStart: '음악 시작! 몸을 흔들어요!', danceEnd: '춤이 끝났어요! 모두 손뼉!', songAsk: '어떤 노래로 춤출까요? 하나 골라요!',
    brickWord: '노란 벽돌 속에 글자가 숨어 있어요. 다 깨면 낱말이 돼요!', brickWordDone: '낱말을 다 모았어요!', brickStone: '회색 돌 벽돌은 두 번 맞혀야 깨져요.',
    cab: '기계에 티켓은 필요 없어요. 바로 놀아요!',
    pianoAsk: '어떤 노래를 칠까요? 마음대로 쳐도 좋아요!', pianoSong: '위에 나온 계이름을 보고, 반짝이는 건반을 눌러요!', pianoFree: '건반을 눌러 봐요. 도레미파솔라시도!', pianoEnd: '와, 피아노 소리가 참 예뻐요!', pianoHalf: '반이나 쳤어요! 조금만 더!',
    wheel: '관람차예요! 친구 셋과 같이 타고 마을을 내려다봐요.', wheelTip: '관람차가 올라가요. 친구가 말하는 곳을 찾아 눌러요!', wheelTop: '꼭대기예요! 마을이 다 보여요!', wheelDown: '천천히 내려와요. 재미있었어요!', wheelFound: '찾았다!', wheelWrong: '거기가 아니에요. 다시 찾아봐요!', wheelAsk: '저기 보여! 어디 있을까?',
  };
  const FSAY = {
    clawCheer: { byeol: '반짝! 그림자를 잘 봐!', buri: '으음, 떨린다… 천천히!', kkamnyang: '가운데에 딱 맞춰, 부엉!', pado: '조금만 더, 조금만 더!', choco: '헤헤, 저기 바나나 인형 뽑아 줘!' },
    clawGot: { byeol: '우와, 뽑았다! 반짝반짝!', buri: '해냈다! 나도 기뻐!', kkamnyang: '부엉! 딱 맞췄다!', pado: '첨벙! 멋지다!', choco: '헤헤, 대단해!' },
    brickToss: { kkamnyang: '부엉! 공 받아! 다시 던져 줄게!', byeol: '공 받아! 반짝!', buri: '여, 여기 공!', pado: '공 받아! 첨벙!', choco: '헤헤, 공 간다!' },
    brickStone: { kkamnyang: '회색 돌 벽돌은 두 번 맞혀야 깨져, 부엉! 잘 봐!', byeol: '회색 돌 벽돌은 두 번 맞혀야 깨져! 반짝!', buri: '회, 회색 벽돌은 두 번 맞혀야 해…', pado: '돌 벽돌은 두 번! 첨벙!', choco: '헤헤, 돌 벽돌은 두 번 쳐야 깨져!' },
    danceMine: { byeol: '반짝반짝 춤추자!', buri: '나도 춤출래… 조금 부끄럽지만!', kkamnyang: '박자에 맞춰서, 부엉부엉!', pado: '흔들흔들! 신난다!', choco: '헤헤, 엉덩이 춤!' },
    wheelUp: { byeol: '우와, 올라간다! 반짝반짝!', buri: '으, 조금 무서워… 그래도 같이 타니까 괜찮아!', kkamnyang: '손잡이를 꼭 잡아, 부엉!', pado: '높이높이! 신난다!', choco: '헤헤, 마을이 작아진다!' },
    wheelFound: { byeol: '맞아, 저기야! 반짝!', buri: '찾았다! 눈이 좋다!', kkamnyang: '부엉! 딱 맞았어!', pado: '첨벙! 바로 저기!', choco: '헤헤, 찾았네!' },
  };
  // 벽돌 속 낱말(2~3글자, 받침 없는 쉬운 말): 날짜와 몇 번째 판인지로 고른다
  const WORDS = ['사과', '나비', '우유', '바다', '구름', '토끼', '나무', '하늘', '기차', '풍선', '수박', '포도', '바나나', '병아리', '고래', '모자'];
  // 댄스 머신 노래 세 가지(16박, MIDI 번호): 발판 색은 음 높이로 정해진다
  const SONGS = {
    twinkle: ['반짝반짝 작은 별', [60, 60, 67, 67, 69, 69, 67, 67, 65, 65, 64, 64, 62, 62, 60, 60]],
    march: ['신나는 행진곡', [60, 64, 67, 72, 67, 64, 60, 64, 65, 69, 72, 69, 67, 64, 62, 60]],
    sea: ['파도 노래', [62, 65, 69, 65, 67, 71, 74, 71, 69, 65, 62, 65, 67, 64, 62, 62]],
  };
  const HZ = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // 피아노: 흰 건반 여덟 개(가운데 도 ~ 높은 도). [MIDI, 계이름, 색]
  const PKEYS = [[60, '도', '#ff7f7f'], [62, '레', '#ffad5c'], [64, '미', '#f5c400'], [65, '파', '#5dbb5e'], [67, '솔', '#3fb0e8'], [69, '라', '#7d8cf0'], [71, '시', '#b97ff0'], [72, '도', '#ff6fa8']];
  const PSONGS = { // 계이름 노래(모두 가운데 도 ~ 라 안에서)
    school: ['학교종이 땡땡땡', [67, 67, 69, 69, 67, 67, 64, 67, 67, 64, 64, 62, 67, 67, 69, 69, 67, 67, 64, 67, 64, 62, 64, 60]],
    nabi: ['나비야', [67, 64, 64, 65, 62, 62, 60, 62, 64, 65, 67, 67, 67, 67, 64, 64, 64, 65, 62, 62, 62, 60, 64, 67, 67, 64, 64, 64]],
    plane: ['떴다떴다 비행기', [64, 62, 60, 62, 64, 64, 64, 62, 62, 62, 64, 67, 67, 64, 62, 60, 62, 64, 64, 64, 62, 62, 64, 62, 60]],
    star: ['반짝반짝 작은 별', [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60]],
  };
  const pname = (m) => (PKEYS.find((k) => k[0] === m) || PKEYS[0])[1];
  const fs = (k, f) => FSAY[k][f] || Object.values(FSAY[k])[0];
  const PLUSH = [ // 인형 모음집 10종: 친구 다섯은 그 얼굴로, 나머지는 이모지
    { id: 'byeol', name: '별이 인형', pal: 'byeol' }, { id: 'buri', name: '부리 인형', pal: 'buri' }, { id: 'kkamnyang', name: '부기 인형', pal: 'kkamnyang' }, { id: 'pado', name: '파도 인형', pal: 'pado' }, { id: 'choco', name: '초코 인형', pal: 'choco' },
    { id: 'rabbit', name: '토끼 인형', em: '🐰' }, { id: 'bear', name: '곰 인형', em: '🧸' }, { id: 'panda', name: '판다 인형', em: '🐼' }, { id: 'fox', name: '여우 인형', em: '🦊' }, { id: 'penguin', name: '펭귄 인형', em: '🐧' },
  ];
  const CABS = { mole: ['두더지 잡기', '🔨'], race: ['자동차 경주', '🏁'], balloon: ['풍선 터뜨리기', '🎈'], pair: ['짝 맞추기', '🃏'], puzzle: ['퍼즐 맞추기', '🧩'], find: ['숨은 그림 찾기', '🔍'] };
  const NEWG = { claw: ['인형뽑기', '🧸'], brick: ['벽돌깨기', '🧱'], dance: ['댄스 머신', '💃'], piano: ['피아노', '🎹'] };
  const TK_BASE = 3, TK_MAX = 6;

  // ── 기록 ──
  function ar() {
    const t = C.T(); if (!t.ar || typeof t.ar !== 'object') t.ar = {};
    const s = t.ar; ['n', 'plush'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
    if (!s.tk || s.tk.d !== C.today()) s.tk = { d: C.today(), used: 0 };
    return s;
  }
  const tkMax = () => Math.min(TK_MAX, TK_BASE + (window.Places ? window.Places.D().scenes.length : 0));
  const tkLeft = () => Math.max(0, tkMax() - ar().tk.used);
  function played(g) { const s = ar(); s.n[g] = (s.n[g] || 0) + 1; if (s.d !== C.today()) { s.d = C.today(); s.days = (s.days || 0) + 1; } C.api.persist(); }
  function start(g) {
    if (g === 'claw') return claw();
    if (g === 'brick') return brick();
    if (g === 'dance') return dance();
    if (g === 'piano') return piano();
    if (window.Play && window.Play.open) window.Play.open(g, () => C.api.go('town'));
  }
  function pipiSheet() {
    const s = ar(), got = PLUSH.filter((p) => s.plush[p.id]).length;
    C.overlay(`<h2>🤖 삐삐</h2><div class="wk-card"><span class="vl-npc small">${C.pic(PIPI.art, PIPI.emoji)}</span><div><b>🎟️ 놀이 티켓 ${tkLeft()} / ${tkMax()}</b><em>${SAY.tkInfo}</em></div></div>
      <div class="gy-list">${Object.keys(NEWG).map((k) => `<button class="gy-row" data-ar="${k}"><i>${NEWG[k][1]}</i><b>${NEWG[k][0]}</b><em>${k === 'claw' ? `인형 모음집 ${got}/${PLUSH.length}` : s.n[k] ? `${s.n[k]}번 했어요` : '친구와 같이'}</em></button>`).join('')}${Object.keys(CABS).map((k) => `<button class="gy-row" data-ar="${k}"><i>${CABS[k][1]}</i><b>${CABS[k][0]}</b><em>${window.Play && window.Play.prized && window.Play.prized(k) ? '오늘 했어요' : '기계에서 바로'}</em></button>`).join('')}</div>
      <p class="vl-sub">별은 쓰지 않아요. 티켓은 인형뽑기에만 써요.</p>`, (e) => { const r = e.target.closest('[data-ar]'); if (!r) return; C.sfx('good'); C.closeOverlay(); start(r.dataset.ar); });
    C.later(300, () => C.say(SAY.pipiHi));
  }
  function bookSheet() {
    const s = ar();
    C.overlay(`<h2>📒 인형 모음집 ${PLUSH.filter((p) => s.plush[p.id]).length}/${PLUSH.length}</h2><div class="ar-book">${PLUSH.map((p) => `<div class="ar-plush${s.plush[p.id] ? ' got' : ''}">${s.plush[p.id] ? (p.pal ? K().face(p.pal, 'big') : `<i>${p.em}</i>`) : '<i>?</i>'}<b>${s.plush[p.id] ? p.name : '?'}</b>${s.plush[p.id] > 1 ? `<em>×${s.plush[p.id]}</em>` : ''}</div>`).join('')}</div><p class="vl-sub">인형뽑기에서 뽑은 인형이 모여요. 같은 인형을 또 뽑으면 친구에게 선물해도 좋아요.</p><button class="big-btn go" data-x>좋아요!</button>`);
  }

  // ── 1. 인형뽑기 ───────────────────────────────────────────
  // 집게를 손가락으로 끌고 다닌다(옆 · 안쪽). 손을 떼면 내려간다. 그림자가 인형 한가운데(±36)에 오면 반드시 잡힌다. 확률 없음. 티켓 한 장에 한 번
  function claw() {
    if (!tkLeft()) { C.sfx('pop'); return C.tell(SAY.tkNone, PIPI.name); }
    K().play({ id: 'claw', name: '인형뽑기', icon: '🧸', bg: '#e8dcff', intro: `티켓이 ${tkLeft()}장 있어! 인형 뽑으러 가자!`, steps: ['집게를 손가락으로 잡고 인형 위로 끌고 가요', '주황 그림자가 인형 한가운데에 오면 손을 떼요', '한가운데면 꼭 잡혀요! 뽑은 인형은 모음집에 모여요'], run: (S) => {
      const s = ar(); s.tk.used++; C.api.persist(); C.hud();
      const seed = C.hash(`${C.today()}|claw|${s.tk.used}`);
      const list = PLUSH.slice(); for (let i = list.length - 1; i > 0; i--) { const j = (seed + i * 97) % (i + 1); [list[i], list[j]] = [list[j], list[i]]; }
      const slots = []; for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) slots.push({ x: 300 + c * 190, y: r ? 330 : 440, p: list[r * 4 + c] }); // 뒤 줄(y 330) · 앞 줄(y 440)
      const st = { phase: 'aim', cx: 210, cy: 470, to: null, moved: false, drop: 0, got: null, lift: 0, carry: false, done: false }; S.dbg = st;
      S.turns(['me'].concat(S.friends.slice(0, 2)), 'me'); S.tip(SAY.clawTip1); S.meter(`🎟️ 티켓 ${tkLeft()}`);
      S.later(1500, () => S.say(S.friends[0], fs('clawCheer', S.friends[0]), { ms: 2200 }));
      function dropNow() {
        st.phase = 'drop'; S.tip(SAY.clawDrop, { silent: true }); C.sfx('pop');
        const hit = slots.find((o) => Math.abs(o.x - st.cx) <= 36 && Math.abs(o.y - st.cy) <= 36);
        S.later(1300, () => { if (!S.alive) return; st.got = hit || null; st.phase = 'lift'; st.carry = !!hit; C.sfx(hit ? 'good' : 'nope'); if (hit) { K().flash(S, '잡았다!', '#ff8a3d'); S.say(S.friends[1], fs('clawGot', S.friends[1])); } else K().flash(S, '아쉽다!', '#9b876f'); });
        S.later(3400, () => { if (!S.alive) return; st.phase = 'end'; finish(hit); });
      }
      function finish(hit) {
        played('claw');
        if (hit) { s.plush[hit.p.id] = (s.plush[hit.p.id] || 0) + 1; C.api.persist(); K().burst(S, 120, 520, 16); }
        const got = PLUSH.filter((p) => s.plush[p.id]).length;
        K().result(S, { icon: hit ? '🧸' : '🕹️', title: hit ? `${hit.p.name}${K().josa(hit.p.name, '을', '를')} 뽑았어요!` : '아쉽다! 살짝 비켜 갔어요', sub: hit ? `📒 인형 모음집 ${got}/${PLUSH.length}` : '그림자를 인형 한가운데에 맞추면 꼭 잡혀요', say: hit ? SAY.clawGot : SAY.clawMiss, record: hit ? { key: 'claw', val: got, unit: '종류' } : null, friends: S.friends.slice(0, 2),
          scene: hit ? `${S.friends.slice(0, 2).map((f) => K().pal(f).name).join(', ')}${K().josa(K().pal(S.friends[1]).name, '과', '와')} 게임월드에서 인형뽑기를 했어요. 그림자를 딱 맞춰서 ${hit.p.name}${K().josa(hit.p.name, '을', '를')} 뽑았어요!` : `${S.friends.slice(0, 2).map((f) => K().pal(f).name).join(', ')}${K().josa(K().pal(S.friends[1]).name, '과', '와')} 게임월드에서 인형뽑기를 했어요. 이번엔 못 뽑았지만 친구들이 응원해 줬어요!`, again: tkLeft() ? () => claw() : null });
      }
      const drawPlush = (ctx, p, x, y, h) => { if (p.pal) K().draw(ctx, K().palImg(p.pal), x, y, h, { emoji: '🧸' }); else K().draw(ctx, null, x, y + 10, h, { emoji: p.em }); };
      S.stage({
        update(dt) {
          if (st.to && st.phase === 'aim') { // 집게는 손가락을 천천히 따라온다(기계니까)
            const dx = st.to.x - st.cx, dy = st.to.y - st.cy, d = Math.hypot(dx, dy), m = Math.min(d, 520 * dt); if (d > 1) { st.cx += (dx / d) * m; st.cy += (dy / d) * m; if (m > 1) st.moved = true; }
          }
          if (st.phase === 'drop') st.drop = Math.min(1, st.drop + dt / 1.2);
          if (st.phase === 'lift') { st.drop = Math.max(0, st.drop - dt / 1.0); if (st.drop === 0 && st.carry) { st.cx = Math.max(120, st.cx - dt * 420); st.cy = Math.min(470, st.cy + dt * 200); if (st.cx <= 120) st.carry = false; } }
        },
        draw(ctx) {
          // 기계 안: 뒷벽 · 바닥 · 유리 테두리
          ctx.fillStyle = '#b8a3ee'; ctx.fillRect(0, 0, VW, VH); ctx.fillStyle = '#f6edff'; K().rr(ctx, 60, 60, VW - 120, 560, 30); ctx.fill();
          ctx.fillStyle = '#e9ddff'; ctx.fillRect(80, 280, VW - 160, 320); ctx.fillStyle = '#d7c6ff'; for (let i = 0; i < 20; i++) ctx.fillRect(80 + i * 56, 280, 2, 320);
          // 상품 나오는 곳(왼쪽)
          ctx.fillStyle = '#2f3b6e'; K().rr(ctx, 70, 470, 110, 140, 14); ctx.fill(); K().text(ctx, '인형 나오는 곳', 125, 640, 16, '#4a3826', 'center', 'rgba(255,255,255,.9)');
          // 레일과 줄
          ctx.fillStyle = '#7b8aa3'; ctx.fillRect(80, 110, VW - 160, 14); ctx.fillStyle = '#4a5578'; K().rr(ctx, st.cx - 30, 100, 60, 34, 8); ctx.fill();
          const depth = (470 - st.cy) / 170, scale = 1 - depth * 0.25, cableLen = 120 + depth * 60 + st.drop * (st.cy - 160 - depth * 60);
          ctx.strokeStyle = '#4a5578'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(st.cx, 134); ctx.lineTo(st.cx, 134 + cableLen); ctx.stroke();
          // 인형(뒷줄 먼저)
          slots.slice().sort((a, b) => a.y - b.y).forEach((o) => { const k = 1 - (470 - o.y) / 170 * 0.25; K().shadow(ctx, o.x, o.y + 10, 40 * k, 0.12); if (!(st.got === o && (st.phase === 'lift' || st.phase === 'end'))) drawPlush(ctx, o.p, o.x, o.y + 20, 120 * k); });
          // 그림자(집게가 내려갈 자리)
          if (st.phase !== 'end') { ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = '#ff8a3d'; ctx.beginPath(); ctx.ellipse(st.cx, st.cy + 14, 34 * scale, 14 * scale, 0, 0, TAU); ctx.fill(); ctx.restore(); }
          // 집게
          const hy = 134 + cableLen, open = st.phase === 'drop' && st.drop > 0.9 || st.phase === 'lift' ? 0.3 : 1;
          ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 10; ctx.lineCap = 'round'; [[-1, 0], [1, 0], [0, 1]].forEach(([dx]) => { ctx.beginPath(); ctx.moveTo(st.cx, hy); ctx.lineTo(st.cx + dx * 34 * open * scale, hy + 36 * scale); ctx.lineTo(st.cx + dx * 22 * open * scale, hy + 60 * scale); ctx.stroke(); });
          ctx.fillStyle = '#ffc83d'; ctx.beginPath(); ctx.arc(st.cx, hy, 16, 0, TAU); ctx.fill();
          if (st.got && (st.phase === 'lift' || st.phase === 'end')) { if (st.carry || st.phase === 'end') drawPlush(ctx, st.got.p, st.cx, hy + 120 * scale, 110 * scale); }
          // 친구들이 유리 너머에서 본다
          S.friends.slice(0, 3).forEach((f, i) => K().draw(ctx, K().palImg(f), 1040 + i * 70, 700, 90 + (i === 1 ? 10 : 0), { emoji: '🐥' }));
          if (K().artImg('npc_pipi')) K().draw(ctx, K().artImg('npc_pipi'), 240, 700, 100); else K().draw(ctx, null, 240, 700, 90, { emoji: '🤖' });
          if (st.phase === 'aim' && !st.to && !st.moved) K().hint(ctx, S.t, [[st.cx, st.cy], [slots[5].x, slots[5].y], [slots[2].x, slots[2].y]], 3);
          K().drawFlash(ctx, S); K().drawParts(ctx, S, 1 / 60);
        },
        down(p) { if (st.phase !== 'aim' || S.done) return; st.g = { x: p.x - st.cx, y: p.y - st.cy }; if (Math.hypot(st.g.x, st.g.y) > 260) st.g = { x: 0, y: 70 }; this.move(p); C.sfx('pop'); }, // 멀리서 짚으면 집게가 손가락 바로 위로 온다
        move(p) { if (!st.g || st.phase !== 'aim') return; st.to = { x: K().clamp(p.x - st.g.x, 150, 1060), y: K().clamp(p.y - st.g.y, 300, 470) }; },
        up() { if (!st.g) return; st.g = null; st.to = null; if (st.phase === 'aim' && st.moved && st.cx > 240) dropNow(); },
      });
    } });
  }

  // ── 2. 벽돌깨기 ───────────────────────────────────────────
  // 손가락으로 판을 좌우로 옮긴다. 공이 떨어지면 부기가 다시 던져 준다(목숨이 줄지 않는다). 다 깨거나 75초가 지나면 끝
  // 가운데 줄의 노란 벽돌에는 오늘의 낱말 글자가 숨어 있다(깨면 글자 소리, 다 모으면 낱말). 두 번째 판부터 맨 윗줄은 두 번 맞혀야 깨지는 돌 벽돌
  function brick() {
    const round = ar().n.brick || 0, word = WORDS[(C.dayNo(C.today()) + round) % WORDS.length], letters = [...word], stone = round >= 1;
    K().play({ id: 'brick', name: '벽돌깨기', icon: '🧱', bg: '#2f3b6e', steps: ['손가락을 좌우로 움직여 판을 옮겨요', '공을 튕겨서 벽돌을 깨요. 공이 떨어지면 부기가 던져 줘요', `노란 벽돌 속 글자를 다 모으면 낱말이 돼요${stone ? '. 회색 돌 벽돌은 두 번!' : ''}`], run: (S) => {
      const tosser = S.friends.find((f) => f === 'kkamnyang') || S.friends[0];
      const COLS = 6, ROWS = 3, BW = 150, BH = 46, X0 = 190, Y0 = 130;
      const bricks = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) bricks.push({ x: X0 + c * BW, y: Y0 + r * (BH + 12), w: BW - 14, h: BH, on: true, hp: stone && r === 0 ? 2 : 1, c: stone && r === 0 ? '#9aa3b2' : ['#ff7fa8', '#ffc83d', '#63b8f0'][r] });
      letters.forEach((ch, i) => { const col = Math.round(((i + 0.5) * COLS) / letters.length - 0.5), k = bricks[COLS + col]; k.ch = ch; k.li = i; k.c = '#ffd54a'; });
      const st = { px: 640, ball: { x: 640, y: 600, vx: 220, vy: -380, r: 14 }, hold: true, broke: 0, drops: 0, t: 0, limit: 75, over: false, toss: 0, got: [], wordDone: false, wordAt: -9 }; S.dbg = st;
      S.turns(['me', tosser].concat(S.friends.filter((f) => f !== tosser).slice(0, 2)), 'me', { me: '0개' }); S.tip(SAY.brickTip);
      S.later(1500, () => { st.hold = false; S.tip(null); });
      S.later(2600, () => S.say(tosser, stone ? fs('brickStone', tosser) : SAY.brickWord, { ms: 2600, silent: !stone }));
      if (!stone) S.later(2600, () => C.say(SAY.brickWord));
      const PY = 650, PW = 190;
      function serve() { st.ball = { x: st.px, y: PY - 30, vx: (Math.random() < 0.5 ? -1 : 1) * 200, vy: -380, r: 14 }; st.hold = true; st.toss = 1.2; S.say(tosser, fs('brickToss', tosser), { ms: 1400 }); C.sfx('pop'); S.later(1200, () => { st.hold = false; }); }
      function gotLetter(k) {
        st.got.push(k.li); C.sfx('letter'); K().flash(S, k.ch, '#ffd54a'); C.api.speak([k.ch]);
        if (st.got.length === letters.length) { st.wordDone = true; st.wordAt = st.t; S.later(700, () => { if (!S.alive) return; C.sfx('win'); K().flash(S, `${word}!`, '#ff8a3d'); K().burst(S, 640, 70, 16); C.api.speak([word]); S.say(S.friends.find((f) => f !== tosser), K().pal(S.friends.find((f) => f !== tosser)).cheer[1], { ms: 1500, silent: true }); }); }
      }
      function end(all) {
        st.over = true; C.sfx('win'); S.tip(all ? SAY.brickAll : SAY.brickTime); played('brick');
        const wordNote = st.wordDone ? ` · 오늘의 낱말 ${word}` : st.got.length ? ` · 글자 ${st.got.length}/${letters.length}` : '';
        S.later(1800, () => K().result(S, { icon: '🧱', title: all ? '벽돌을 다 깼어요!' : `벽돌 ${st.broke}개를 깼어요!`, sub: `떨어진 공 ${st.drops}번 · ${K().pal(tosser).name}가 다시 던져 줬어요${wordNote}`, say: all ? SAY.brickAll : SAY.brickTime, record: { key: 'brick', val: st.broke, unit: '개' }, friends: [tosser].concat(S.friends.filter((f) => f !== tosser).slice(0, 2)),
          scene: `게임월드에서 벽돌깨기를 했어요. 공이 떨어질 때마다 ${K().pal(tosser).name}${K().josa(K().pal(tosser).name, '이', '가')} 다시 던져 줬어요. ${all ? '벽돌을 다 깼어요!' : `벽돌 ${st.broke}개를 깼어요!`}${st.wordDone ? ` 벽돌 속에서 '${word}' 글자를 다 찾았어요!` : ''}`, again: () => brick() }));
      }
      S.stage({
        update(dt) {
          if (st.over) return;
          st.t += dt; st.toss = Math.max(0, st.toss - dt);
          if (st.t >= st.limit) return end(false);
          const b = st.ball; if (st.hold) { b.x = st.px; return; }
          const sp = 1 + Math.min(0.5, st.t / 150); b.x += b.vx * dt * sp; b.y += b.vy * dt * sp;
          if (b.x < 40 + b.r) { b.x = 40 + b.r; b.vx = Math.abs(b.vx); C.sfx('tap'); } if (b.x > VW - 40 - b.r) { b.x = VW - 40 - b.r; b.vx = -Math.abs(b.vx); C.sfx('tap'); } if (b.y < 40 + b.r) { b.y = 40 + b.r; b.vy = Math.abs(b.vy); }
          // 판
          if (b.vy > 0 && b.y + b.r >= PY - 10 && b.y + b.r <= PY + 14 && Math.abs(b.x - st.px) <= PW / 2 + b.r) { b.y = PY - 10 - b.r; const k = (b.x - st.px) / (PW / 2); b.vx = k * 320; b.vy = -Math.max(300, Math.abs(b.vy)); C.sfx('pop'); }
          // 벽돌
          for (const k of bricks) {
            if (!k.on) continue;
            if (b.x + b.r > k.x && b.x - b.r < k.x + k.w && b.y + b.r > k.y && b.y - b.r < k.y + k.h) {
              const ox = Math.min(b.x + b.r - k.x, k.x + k.w - (b.x - b.r)), oy = Math.min(b.y + b.r - k.y, k.y + k.h - (b.y - b.r)); if (ox < oy) b.vx = -b.vx; else b.vy = -b.vy;
              k.hp--;
              if (k.hp > 0) { k.c = '#7b8595'; k.crack = 1; C.sfx('bump'); K().flash(S, '한 번 더!', '#9aa3b2'); break; }
              k.on = false; st.broke++; K().burst(S, k.x + k.w / 2, k.y + k.h / 2, 8, [k.c, '#fff']);
              if (k.ch) gotLetter(k); else C.sfx('good');
              S.turns(['me', tosser].concat(S.friends.filter((f) => f !== tosser).slice(0, 2)), 'me', { me: `${st.broke}개` });
              if (st.broke === COLS * ROWS) return end(true);
              break;
            }
          }
          if (b.y > VH + 30) { st.drops++; serve(); }
        },
        draw(ctx) {
          ctx.fillStyle = '#2f3b6e'; ctx.fillRect(0, 0, VW, VH); ctx.fillStyle = '#3b4a85'; for (let i = 0; i < 40; i++) ctx.fillRect((i * 331) % VW, (i * 197) % VH, 3, 3);
          ctx.fillStyle = '#9b78e6'; ctx.fillRect(0, 0, 40, VH); ctx.fillRect(VW - 40, 0, 40, VH); ctx.fillRect(0, 0, VW, 40);
          bricks.forEach((k) => {
            if (!k.on) return; ctx.fillStyle = k.c; K().rr(ctx, k.x, k.y, k.w, k.h, 8); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; K().rr(ctx, k.x + 6, k.y + 6, k.w - 12, 12, 6); ctx.fill();
            if (k.hp === 2 || k.crack) { ctx.strokeStyle = 'rgba(40,50,70,.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(k.x + 30, k.y + 8); ctx.lineTo(k.x + 60, k.y + 24); ctx.lineTo(k.x + 50, k.y + 40); if (k.crack) { ctx.moveTo(k.x + 90, k.y + 6); ctx.lineTo(k.x + 80, k.y + 26); ctx.lineTo(k.x + 104, k.y + 42); } ctx.stroke(); }
            if (k.ch) K().text(ctx, k.ch, k.x + k.w / 2, k.y + k.h / 2 + 1, 30, '#4a3826');
          });
          // 오늘의 낱말 칸(모은 글자가 차오른다)
          const slotW = 48, wx = 640 - (letters.length * slotW) / 2;
          letters.forEach((ch, i) => { const got = st.got.includes(i); ctx.fillStyle = got ? '#ffd54a' : 'rgba(255,255,255,.18)'; K().rr(ctx, wx + i * slotW, 50, slotW - 6, 42, 8); ctx.fill(); if (got) K().text(ctx, ch, wx + i * slotW + (slotW - 6) / 2, 72, 28, '#4a3826'); });
          if (st.wordDone && st.t - st.wordAt < 3) K().text(ctx, `오늘의 낱말: ${word}`, 640, 112, 22, '#fff', 'center', 'rgba(0,0,0,.3)');
          ctx.fillStyle = '#ff8a3d'; K().rr(ctx, st.px - PW / 2, PY - 10, PW, 24, 12); ctx.fill(); ctx.fillStyle = '#fff'; K().rr(ctx, st.px - PW / 2 + 10, PY - 6, PW - 20, 6, 3); ctx.fill();
          const b = st.ball; ctx.fillStyle = '#ffc83d'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill(); ctx.stroke();
          // 부기(공 던져 주는 친구)와 응원 친구들은 아래에
          K().draw(ctx, K().palImg(tosser), 110, 710, 100, { emoji: '🦉', rot: st.toss ? -0.3 : 0 }); S.friends.filter((f) => f !== tosser).slice(0, 2).forEach((f, i) => K().draw(ctx, K().palImg(f), 1120 + i * 70, 710, 90, { emoji: '🐥', flip: true }));
          K().text(ctx, `⏱️ ${Math.max(0, Math.ceil(st.limit - st.t))}`, 1180, 70, 26, '#fff', 'center', 'rgba(0,0,0,.3)'); K().text(ctx, `🧱 ${st.broke}/${COLS * ROWS}`, 100, 70, 26, '#fff', 'center', 'rgba(0,0,0,.3)');
          K().drawFlash(ctx, S); K().drawParts(ctx, S, 1 / 60);
        },
        down(p) { st.px = clamp(p.x, 40 + PW / 2, VW - 40 - PW / 2); }, move(p) { st.px = clamp(p.x, 40 + PW / 2, VW - 40 - PW / 2); },
      });
    } });
  }

  // ── 3. 댄스 머신 ──────────────────────────────────────────
  // 네 발판(색). 음표가 위에서 내려와 고리에 닿을 때 같은 색 발판을 누른다. 16박. 친구 둘이 옆에서 같이 춤춘다
  // 노래 고르기 → 춤. 음표는 노래의 음(낮은 음은 왼쪽 발판, 높은 음은 오른쪽)이고, 고리에 닿는 순간 그 음이 울린다
  function dance(songId) {
    if (!songId) {
      const s = ar(), last = s.song && SONGS[s.song] ? s.song : null;
      C.overlay(`<h2>🎵 어떤 노래로 춤출까?</h2><div class="gy-list">${Object.keys(SONGS).map((k) => `<button class="gy-row${k === last ? ' hot' : ''}" data-sg="${k}"><i>♪</i><b>${SONGS[k][0]}</b><em>${k === last ? '지난번에 춘 노래' : '열여섯 박자'}</em></button>`).join('')}</div><button class="big-btn ghost" data-x>다음에</button>`, (e) => {
        const b = e.target.closest('[data-sg]'); if (!b) return;
        C.sfx('good'); C.closeOverlay(); s.song = b.dataset.sg; C.api.persist(); dance(b.dataset.sg);
      });
      C.say(SAY.songAsk);
      return;
    }
    const song = SONGS[songId] || SONGS.twinkle, mel = song[1], uniq = [...new Set(mel)].sort((a, b) => a - b), padOf = (m) => Math.min(3, Math.floor((uniq.indexOf(m) * 4) / uniq.length));
    K().play({ id: 'dance', name: '댄스 머신', icon: '💃', bg: '#2a1f4e', intro: `같이 춤추자! 노래는 ${song[0]}!`, steps: ['음표가 위에서 내려와요', '고리에 닿을 때 같은 색 발판을 눌러요', '열여섯 박자! 친구들도 옆에서 같이 춤춰요'], run: (S) => {
      const PADS = [[320, '#ff7fa8', '💗'], [530, '#ffc83d', '⭐'], [740, '#5dbb5e', '🍀'], [950, '#63b8f0', '💧']], PY = 560, FALL = 1.4, BEAT = 0.75, N = 16;
      const st = { t: -1.5, notes: mel.map((m, i) => ({ p: padOf(m), m, at: 2 + i * BEAT, hit: null, played: false })), good: 0, ok: 0, miss: 0, over: false, started: false, press: [0, 0, 0, 0] }; S.dbg = st;
      S.meter(`♪ ${song[0]}`);
      const pals = S.friends.slice(0, 2);
      S.turns(['me'].concat(pals), 'me', { me: '0' }); S.tip(SAY.danceTip);
      S.later(1500, () => { st.started = true; S.tip(null); C.say(SAY.danceStart); pals.forEach((f, i) => S.later(600 + i * 1400, () => S.say(f, fs('danceMine', f), { ms: 1300 }))); });
      function hit(i) {
        if (!st.started || st.over) return; st.press[i] = 0.2;
        const n = st.notes.find((q) => q.p === i && q.hit == null && Math.abs(q.at - st.t) <= 0.35);
        if (!n) { C.sfx('tap'); return; }
        const d = Math.abs(n.at - st.t); n.hit = d <= 0.12 ? 2 : d <= 0.25 ? 1 : 0;
        if (n.hit === 2) { st.good++; C.sfx('good'); K().flash(S, '딱 좋아!', '#ff8a3d'); K().burst(S, PADS[i][0], PY, 8, [PADS[i][1], '#fff']); } else if (n.hit === 1) { st.ok++; C.sfx('pop'); K().flash(S, '좋아!', '#3f9142'); } else { st.miss++; C.sfx('nope'); }
        S.turns(['me'].concat(pals), 'me', { me: `${st.good + st.ok}` });
      }
      function end() {
        st.over = true; C.sfx('win'); S.tip(SAY.danceEnd); played('dance');
        S.later(1800, () => K().result(S, { icon: '💃', title: st.good >= 10 ? '댄스 왕! 박자가 딱딱 맞았어요!' : '신나게 춤췄어요!', sub: `딱 좋아 ${st.good}번 · 좋아 ${st.ok}번 · 열여섯 박자`, say: SAY.danceEnd, record: { key: 'dance', val: st.good, unit: '번' }, friends: pals,
          scene: `${pals.map((f) => K().pal(f).name).join(', ')}${K().josa(K().pal(pals[1]).name, '과', '와')} 게임월드 댄스 머신에서 '${song[0]}' 노래로 춤을 췄어요. 박자를 ${st.good}번이나 딱 맞췄어요!`, again: () => dance() }));
      }
      S.stage({
        update(dt) {
          if (!st.started || st.over) return;
          st.t += dt; st.press = st.press.map((v) => Math.max(0, v - dt));
          st.notes.forEach((n) => { if (!n.played && st.t >= n.at) { n.played = true; if (window.Sound) window.Sound.tone(HZ(n.m), 0.5, { type: 'triangle', vol: 0.14 }); } if (n.hit == null && st.t - n.at > 0.35) { n.hit = -1; st.miss++; } });
          if (st.t > st.notes[N - 1].at + 1.2) end();
        },
        draw(ctx) {
          ctx.fillStyle = '#2a1f4e'; ctx.fillRect(0, 0, VW, VH);
          for (let i = 0; i < 60; i++) { const x = (i * 331) % VW, y = (i * 197) % VH; ctx.fillStyle = ['#ff7fa8', '#ffc83d', '#5dbb5e', '#63b8f0'][i % 4]; ctx.globalAlpha = 0.25 + 0.25 * Math.sin(S.t * 3 + i); ctx.fillRect(x, y, 6, 6); } ctx.globalAlpha = 1;
          // 무대 바닥
          ctx.fillStyle = '#3d2f6e'; ctx.fillRect(0, 620, VW, 100); PADS.forEach(([x, c], i) => { ctx.fillStyle = c; ctx.globalAlpha = 0.2 + Math.sin(S.t * 4 + i) * 0.1; ctx.fillRect(x - 90, 620, 180, 100); ctx.globalAlpha = 1; });
          // 고리(발판)
          PADS.forEach(([x, c, em], i) => { ctx.strokeStyle = c; ctx.lineWidth = st.press[i] ? 14 : 8; ctx.beginPath(); ctx.arc(x, PY, 52, 0, TAU); ctx.stroke(); ctx.fillStyle = st.press[i] ? c : 'rgba(255,255,255,.12)'; ctx.fill(); K().text(ctx, em, x, PY, 30, '#fff'); });
          // 음표
          st.notes.forEach((n) => { if (n.hit != null && n.hit >= 0) return; const k = (n.at - st.t) / FALL; if (k > 1 || k < -0.3) return; const y = PY - k * (PY - 60), [x, c] = PADS[n.p]; ctx.fillStyle = c; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 34, 0, TAU); ctx.fill(); ctx.stroke(); });
          // 춤추는 이들: 나 가운데 아래, 친구 둘 양옆(위로 작게)
          const beat = Math.abs(Math.sin(st.t / BEAT * PI));
          pals.forEach((f, i) => K().draw(ctx, K().palImg(f), i ? 1130 : 150, 400 - beat * 18, 150, { emoji: '🐥', rot: (i ? -1 : 1) * Math.sin(st.t / BEAT * PI) * 0.15 }));
          K().draw(ctx, K().heroImg(), 640, 420 - beat * 24, 190, { emoji: '🧒', rot: Math.sin(st.t / BEAT * PI) * 0.12 });
          if (st.started && !st.over) K().text(ctx, `🎵 ${Math.min(N, Math.max(0, st.notes.filter((n) => n.at <= st.t).length))}/${N}`, 1180, 70, 26, '#fff', 'center', 'rgba(0,0,0,.3)');
          K().drawFlash(ctx, S); K().drawParts(ctx, S, 1 / 60);
        },
        down(p) { let best = -1, bd = 1e9; PADS.forEach(([x], i) => { const d = Math.abs(p.x - x); if (d < 110 && d < bd) { bd = d; best = i; } }); if (best >= 0) hit(best); },
      });
    } });
  }

  // ── 5. 피아노 ─────────────────────────────────────────────
  // 집에 피아노가 없어도 치는 피아노. 흰 건반 여덟 개(도레미파솔라시도). 노래를 고르면 위에 계이름이 나오고
  // 칠 차례인 건반이 반짝인다. 누른 건반은 눌린 모습 + 위에 큰 계이름. 틀려도 소리는 나고 벌은 없다. 컴퓨터는 A~K 키로도 친다
  function piano(songId) {
    if (songId === undefined) {
      const last = ar().piano;
      C.overlay(`<h2>🎹 피아노 치기</h2><div class="gy-list"><button class="gy-row${last === 'free' ? ' hot' : ''}" data-pn="free"><i>🎶</i><b>마음대로 치기</b><em>도 레 미 파 솔 라 시 도</em></button>${Object.keys(PSONGS).map((k) => `<button class="gy-row${k === last ? ' hot' : ''}" data-pn="${k}"><i>♪</i><b>${PSONGS[k][0]}</b><em>${PSONGS[k][1].slice(0, 4).map(pname).join(' ')} …</em></button>`).join('')}</div><button class="big-btn ghost" data-x>다음에</button>`, (e) => {
        const b = e.target.closest('[data-pn]'); if (!b) return;
        C.sfx('good'); C.closeOverlay(); ar().piano = b.dataset.pn; C.api.persist(); piano(b.dataset.pn);
      });
      C.say(SAY.pianoAsk);
      return;
    }
    const song = PSONGS[songId] || null;
    K().play({ id: 'piano', name: '피아노', icon: '🎹', bg: '#fff4dc', intro: song ? `같이 피아노 치자! 노래는 ${song[0]}!` : '같이 피아노 치자! 마음대로 쳐 봐!',
      steps: song ? ['위에 나온 계이름을 봐요', '반짝이는 건반을 하나씩 눌러요', '끝까지 치면 노래 완성!'] : ['건반을 눌러 소리를 내요', '내가 친 계이름이 위에 나와요', '다 쳤으면 “다 쳤어요”를 눌러요'], run: (S) => {
        const pals = S.friends.slice(0, 2), mel = song ? song[1] : null;
        const st = { i: 0, hist: [], wrong: 0, n: 0, over: false }; S.dbg = st;
        S.stage({ draw(ctx) { ctx.fillStyle = '#fff4dc'; ctx.fillRect(0, 0, VW, VH); } });
        S.turns(['me'].concat(pals), 'me');
        if (song) S.meter(`♪ ${song[0]}`);
        const box = document.createElement('div'); box.className = 'pn-box';
        box.innerHTML = `<div class="pn-sheet" aria-live="polite"></div>${song ? '' : '<button class="pn-done">다 쳤어요 ✔</button>'}<div class="pn-pop" hidden></div>
          <div class="pn-keys">${PKEYS.map((k, j) => `<button class="pn-key" data-k="${j}" style="--c:${k[2]}" aria-label="${j === 7 ? '높은 ' : ''}${k[1]}"><b>${k[1]}</b>${j === 7 ? '<em>높은</em>' : ''}</button>`).join('')}</div>`;
        S.el.appendChild(box);
        const sheet = box.querySelector('.pn-sheet'), pop = box.querySelector('.pn-pop'), keys = [...box.querySelectorAll('.pn-key')];
        const show = () => {
          if (mel) sheet.innerHTML = mel.map((m, j) => `<span class="${j < st.i ? 'done' : j === st.i && !st.over ? 'now' : ''}">${pname(m)}</span>`).join('');
          else sheet.innerHTML = st.hist.length ? st.hist.map((m, j) => `<span class="${j === st.hist.length - 1 ? 'now' : 'done'}">${pname(m)}</span>`).join('') : '<span class="hint">건반을 눌러 봐요!</span>';
          keys.forEach((b, j) => b.classList.toggle('next', !!mel && !st.over && PKEYS[j][0] === mel[st.i]));
        };
        const finish = () => {
          if (st.over) return;
          st.over = true; show(); C.sfx('win'); played('piano');
          const who = pals.map((f) => K().pal(f).name).join(', '), last = K().pal(pals[1] || pals[0]).name;
          S.later(900, () => K().result(S, { icon: '🎹', title: song ? `${song[0]} 완성!` : '멋진 연주였어요!',
            sub: song ? `계이름 ${mel.length}개를 끝까지 쳤어요${st.wrong ? '' : ' · 한 번도 안 틀렸어요!'}` : `건반을 ${st.n}번 눌렀어요`, say: SAY.pianoEnd, friends: pals,
            scene: song ? `${who}${K().josa(last, '과', '와')} 게임월드에서 피아노로 '${song[0]}'${K().josa(song[0], '을', '를')} 끝까지 쳤어요!` : `${who}${K().josa(last, '과', '와')} 게임월드에서 피아노를 마음대로 쳤어요. 도레미파솔라시도!`,
            again: () => piano() }));
        };
        const press = (j) => {
          if (st.over || !S.alive) return;
          const k = PKEYS[j], b = keys[j];
          if (window.Sound) { window.Sound.tone(HZ(k[0]), 0.9, { type: 'triangle', vol: 0.2 }); window.Sound.tone(HZ(k[0] + 12), 0.4, { type: 'sine', vol: 0.05 }); }
          b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); clearTimeout(b.pnT); b.pnT = setTimeout(() => b.classList.remove('on'), 260);
          pop.hidden = false; pop.textContent = `${j === 7 ? '높은 ' : ''}${k[1]}`; pop.style.color = k[2]; pop.classList.remove('go'); void pop.offsetWidth; pop.classList.add('go');
          st.n++;
          if (mel) {
            if (k[0] === mel[st.i]) {
              st.i++;
              if (st.i >= mel.length) return finish();
              if (st.i === Math.floor(mel.length / 2) && pals[0]) S.say(pals[0], SAY.pianoHalf, { ms: 1400 });
            } else { st.wrong++; b.classList.add('miss'); setTimeout(() => b.classList.remove('miss'), 320); }
          } else { st.hist.push(k[0]); if (st.hist.length > 16) st.hist.shift(); }
          show();
        };
        keys.forEach((b, j) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(j); }));
        const done = box.querySelector('.pn-done');
        if (done) done.addEventListener('click', () => { if (!st.n) { C.say(SAY.pianoFree); return; } finish(); });
        const KB = 'asdfghjk';
        const kd = (e) => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const j = KB.indexOf((e.key || '').toLowerCase()); if (j >= 0) { e.preventDefault(); press(j); } };
        window.addEventListener('keydown', kd);
        const close0 = S.close; S.close = (silent) => { window.removeEventListener('keydown', kd); close0(silent); };
        show(); C.say(song ? SAY.pianoSong : SAY.pianoFree);
      } });
  }

  // ── 4. 관람차(게임월드 옆, 바깥) ──────────────────────────
  // 친구 셋과 타고 한 바퀴. 올라갈수록 마을이 작아지고, 친구가 "저기 ○○이 보여!" 하면 그곳을 눌러 찾는다(세 번). 티켓 없음
  const MAP = [['우리 집', 'bld_house2', '🏠', 230, 540, 130], ['운동센터', 'bld_gym', '🏟️', 1060, 430, 160], ['게임월드', 'bld_arcade', '🕹️', 520, 420, 160], ['저금통 은행', 'bld_bank', '🐷', 790, 350, 140], ['빵집', 'bld_bakery', '🍞', 960, 560, 140], ['학교', 'bld_school', '🏫', 330, 330, 140], ['소방서', 'bld_fire', '🚒', 120, 410, 130], ['놀이터', 'pg_slide', '🛝', 700, 610, 110]];
  function wheel() {
    K().play({ id: 'wheel', name: '관람차', icon: '🎡', bg: '#9fd8ff', steps: ['친구 셋과 관람차에 타요', '위에 올라가면 마을이 작게 보여요', '친구가 말하는 곳을 찾아 눌러요!'], run: (S) => {
      const pals = S.friends.slice(0, 3), DUR = 34;
      const seed = C.hash(`${C.today()}|wheel`), pick = MAP.slice(); for (let i = pick.length - 1; i > 0; i--) { const j = (seed + i * 31) % (i + 1); [pick[i], pick[j]] = [pick[j], pick[i]]; }
      const quests = pick.slice(0, 3), CHECK = [1.25, 1.95, Math.PI];
      const st = { a: 0, qi: 0, q: null, found: 0, wrong: 0, told: {}, over: false, started: false }; S.dbg = st;
      const hgt = () => (1 - Math.cos(st.a)) / 2, sc = () => 0.32 + hgt() * 0.68;
      const pos = (m) => ({ x: 640 + (m[3] - 640) * sc(), y: 400 + (m[4] - 420) * sc() + (1 - hgt()) * 230, h: m[5] * sc() });
      S.turns(['me'].concat(pals), 'me', { me: '0곳' }); S.tip(SAY.wheelTip);
      S.later(1500, () => { st.started = true; S.tip(null); pals.forEach((f, i) => S.later(400 + i * 1500, () => S.say(f, fs('wheelUp', f), { ms: 1400 }))); });
      function ask(i) { st.qi = i + 1; st.q = quests[i]; const f = pals[i % pals.length]; S.say(f, `저기 ${st.q[0]}${K().josa(st.q[0], '이', '가')} 보여! 어디 있을까?`, { ms: 3500 }); K().flash(S, `${st.q[2]} ${st.q[0]} 찾기`, '#ff8a3d'); }
      function end() {
        st.over = true; C.sfx('win'); played('wheel'); S.tip(SAY.wheelDown);
        S.later(1800, () => K().result(S, { icon: '🎡', title: `관람차에서 ${st.found}곳을 찾았어요!`, sub: `친구 셋과 한 바퀴 · 꼭대기에서 마을을 내려다봤어요`, say: SAY.wheelDown, record: { key: 'wheel', val: st.found, unit: '곳' }, friends: pals,
          scene: `${pals.map((f) => K().pal(f).name).join(', ')}${K().josa(K().pal(pals[2]).name, '과', '와')} 관람차를 탔어요. 꼭대기에서 마을을 내려다보며 ${st.found ? `${quests.slice(0, st.found).map((q) => q[0]).join(', ')}${K().josa(quests[Math.max(0, st.found - 1)][0], '을', '를')} 찾았어요!` : '마을을 구경했어요!'}`, again: () => wheel() }));
      }
      S.stage({
        update(dt) {
          if (!st.started || st.over) return;
          st.a += (dt / DUR) * TAU;
          CHECK.forEach((c, i) => { if (st.a >= c && !st.told[i]) { st.told[i] = 1; if (i === 2) { C.sfx('sparkle'); K().flash(S, '꼭대기!', '#ff8a3d'); C.say(SAY.wheelTop); S.later(1800, () => { if (S.alive && !st.over) ask(2); }); } else ask(i); } });
          if (st.a >= 4.6 && !st.told.down) { st.told.down = 1; st.q = null; S.say(pals[1], K().pal(pals[1]).cheer[2], { ms: 1600 }); }
          if (st.a >= TAU) { st.a = TAU; end(); }
        },
        draw(ctx) {
          const h = hgt(), night = (C.sky0() || {}).part === 3;
          const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, night ? '#2a3b6b' : '#7fc8ff'); g.addColorStop(1, night ? '#55639a' : '#e6f6ff'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
          ctx.fillStyle = 'rgba(255,255,255,.85)'; [[200, 120], [700, 80], [1100, 150]].forEach(([x, y], i) => { const cx = (x + S.t * 12 * (i + 1)) % (VW + 200) - 100, cy = y + h * 260; ctx.beginPath(); ctx.ellipse(cx, cy, 70, 24, 0, 0, TAU); ctx.ellipse(cx - 40, cy + 8, 40, 18, 0, 0, TAU); ctx.ellipse(cx + 44, cy + 6, 46, 20, 0, 0, TAU); ctx.fill(); });
          // 마을(위에서 내려다본 모습): 올라갈수록 작아지고 멀어진다
          const s = sc(), cy0 = 400 + (1 - h) * 230;
          ctx.fillStyle = night ? '#4e7741' : '#a6db7f'; ctx.beginPath(); ctx.ellipse(640, cy0 + 60 * s, 760 * s + 120, 330 * s + 40, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(230,200,140,.9)'; ctx.lineWidth = 28 * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(640 - 560 * s, cy0 + 80 * s); ctx.lineTo(640 + 560 * s, cy0 + 80 * s); ctx.moveTo(640, cy0 - 120 * s); ctx.lineTo(640, cy0 + 240 * s); ctx.stroke();
          ctx.strokeStyle = 'rgba(120,180,255,.8)'; ctx.lineWidth = 22 * s; ctx.beginPath(); ctx.moveTo(640 - 700 * s, cy0 + 200 * s); ctx.quadraticCurveTo(640, cy0 + 300 * s, 640 + 700 * s, cy0 + 180 * s); ctx.stroke();
          MAP.slice().sort((a, b) => a[4] - b[4]).forEach((m) => { const p = pos(m), im = K().artImg(m[1]); K().shadow(ctx, p.x, p.y, p.h * 0.3, 0.14); K().draw(ctx, im, p.x, p.y, p.h, { emoji: m[2] }); if (st.q === m && Math.sin(S.t * 6) > 0) { ctx.strokeStyle = 'rgba(255,255,255,.0)'; } });
          // 관람차 곤돌라(앞): 창틀과 손잡이, 그 안에 나와 친구 셋
          ctx.fillStyle = h > 0.5 ? '#ffb3c7' : '#ffc6d6'; K().rr(ctx, 60, 520, VW - 120, 260, 40); ctx.fill(); ctx.strokeStyle = '#d9667f'; ctx.lineWidth = 10; K().rr(ctx, 60, 520, VW - 120, 260, 40); ctx.stroke();
          ctx.fillStyle = '#d9667f'; ctx.fillRect(90, 560, VW - 180, 14);
          const bob = Math.sin(S.t * 2) * 4;
          pals.forEach((f, i) => K().draw(ctx, K().palImg(f), [360, 900, 1060][i], 712 + bob * (i % 2 ? -1 : 1), 130, { emoji: '🐥' }));
          K().draw(ctx, K().heroImg(), 640, 716 + bob, 170, { emoji: '🧒' });
          ctx.strokeStyle = '#d9667f'; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(640, 0); ctx.lineTo(640, 520); ctx.stroke(); ctx.fillStyle = '#ffd54a'; ctx.beginPath(); ctx.arc(640, 520, 22, 0, TAU); ctx.fill();
          if (st.started && !st.over) { K().text(ctx, `🎡 ${Math.round(h * 100)}m`, 1180, 70, 26, '#4a3826', 'center', 'rgba(255,255,255,.9)'); if (st.q) K().text(ctx, `${st.q[2]} ${st.q[0]}${K().josa(st.q[0], '은', '는')} 어디?`, 640, 470, 26, '#4a3826', 'center', 'rgba(255,255,255,.92)'); }
          K().drawFlash(ctx, S); K().drawParts(ctx, S, 1 / 60);
        },
        down(p) {
          if (!st.q || st.over) return;
          let best = null, bd = 1e9; MAP.forEach((m) => { const q = pos(m), d = Math.hypot(p.x - q.x, p.y - (q.y - q.h / 2)); if (d < bd) { bd = d; best = m; } });
          if (!best || bd > Math.max(70, 90 * sc())) return;
          if (best === st.q) { st.found++; C.sfx('good'); K().flash(S, SAY.wheelFound, '#ff8a3d'); K().burst(S, p.x, p.y, 10); S.turns(['me'].concat(pals), 'me', { me: `${st.found}곳` }); const f = pals[(st.qi - 1) % pals.length]; S.say(f, fs('wheelFound', f), { ms: 1500 }); st.q = null; }
          else { st.wrong++; C.sfx('nope'); K().flash(S, `거기는 ${best[0]}`, '#9b876f'); if (st.wrong === 1) S.tip(SAY.wheelWrong, { silent: false }); }
        },
      });
    } });
  }

  // ── 오락실(걸어 다니는 곳) ──────────────────────────────────
  const RW = 2200, RH = 1120, WALL = 330;
  const ST = { claw: [700, 430, 'ar_claw', 280, '인형뽑기', '🧸'], brick: [1120, 430, 'ar_brick', 240, '벽돌깨기', '🧱'], dance: [1560, 430, 'ar_dance', 270, '댄스 머신', '💃'], piano: [1960, 430, 'ar_piano', 230, '피아노', '🎹'], mole: [500, 880, 'ar_cab', 200, '두더지 잡기', '🔨'], race: [800, 880, 'ar_cab', 200, '자동차 경주', '🏁'], balloon: [1100, 880, 'ar_cab', 200, '풍선 터뜨리기', '🎈'], pair: [1400, 880, 'ar_cab', 200, '짝 맞추기', '🃏'], puzzle: [1700, 880, 'ar_cab', 200, '퍼즐 맞추기', '🧩'], find: [2000, 880, 'ar_cab', 200, '숨은 그림 찾기', '🔍'] };
  function paint(x) {
    window.VWork.paintRoom(x, { wall: '#e8dcff', floor: ['#cfc4ee', '#c2b6e6'] });
    x.fillStyle = 'rgba(155,120,230,.35)'; for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(120 + i * 150, 200 + (i % 2) * 40, 18, 0, TAU); x.fill(); }
    x.fillStyle = 'rgba(255,200,61,.35)'; for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(195 + i * 150, 250 - (i % 2) * 40, 10, 0, TAU); x.fill(); }
    x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(100, WALL + 300, RW - 200, 12);
  }
  const area = () => ({ id: 'arcade', rev: '1', indoor: 1, name: '게임월드', w: RW, h: RH, bg: '#cfc4ee', walk: [70, WALL + 14, RW - 70, RH - 14], ground: { base: 'meadow', paint }, blocks: [[0, 0, RW, WALL]], exits: [{ x: 700, y: RH - 40, w: 200, h: 60, to: 'village', at: [1150, 560] }], deco: [] });
  function ents() {
    const out = [], inv = window.Places ? window.Places.invite() : null;
    Object.keys(ST).forEach((k) => {
      const v = ST[k], hot = inv && inv.p === 'arcade' && inv.g === k && !inv.done;
      const e = C.art(v[2], v[0], v[1], v[3], { id: `ar_${k}`, name: v[4], nameSize: 17, emoji: v[5], badge: hot ? '💌' : k === 'claw' && tkLeft() ? '🎟️' : null, label: `${v[5]} ${v[4]} 하기`, reach: 170, act: () => { C.sfx('good'); start(k); } });
      e.col = { box: [Math.round(e.w * 0.7), Math.round(Math.min(56, e.h * 0.22))] }; out.push(e);
    });
    out.push(C.art('ar_ticket', 260, 420, 190, { id: 'ar_book', name: '인형 모음집', nameSize: 17, emoji: '📒', col: { box: [150, 40] }, label: '📒 인형 모음집 보기', act: () => { C.sfx('pop'); bookSheet(); } }));
    out.push(C.art(PIPI.art, 330, 640, 150, { id: 'ar_pipi', name: PIPI.name, emoji: PIPI.emoji, col: { r: 22 }, badge: tkLeft() ? '🎟️' : null, label: '🤖 삐삐에게 가기', act: () => { C.sfx('good'); pipiSheet(); } }));
    out.push({ id: 'ar_door', x: 800, y: RH - 20, h: 60, w: 60, emoji: '🚪', name: '나가는 문', nameSize: 16, noShadow: 1, reach: 120, to: 'village', label: '🚪 밖으로 나가기', act: () => C.travel('village', [1150, 560]) });
    return out;
  }

  // ── village.js 와 잇기 ─────────────────────────────────────
  const LOT = [1150, 420], WHEEL = [1470, 440], RING_X = -40, RING_Y = 340; // 관람차는 게임월드 오른쪽 바깥. 바퀴 그림의 가운데는 받침 그림의 앞쪽 축(발밑에서 RING_Y 위, RING_X 왼쪽)
  const areas = { arcade: area }, START = { arcade: [800, RH - 120] }, NAMES = { arcade: '게임월드' }, ICONS = { arcade: '🕹️' };
  const areaEnts = () => ents();
  function patchArea(id, a) {
    if (id !== 'village') return a;
    a.rev += 'a'; a.deco = a.deco.filter((d) => !((Math.abs(d.x - LOT[0]) < 200 || Math.abs(d.x - WHEEL[0]) < 170) && d.y > LOT[1] - 320 && d.y < LOT[1] + 120 && !d.glow));
    return a;
  }
  function patchEnts(a, out) {
    if (a !== 'village') return out;
    const inv = window.Places ? window.Places.invite() : null;
    out.push(C.box(C.art('bld_arcade', LOT[0], LOT[1], 320, { id: 'bld_arcade', name: '게임월드', emoji: '🕹️', nameBg: 'rgba(232,220,255,.95)', glow: 190, glowY: 0.42, to: 'arcade', badge: inv && inv.p === 'arcade' && !inv.done && inv.g !== 'wheel' ? '💌' : tkLeft() ? '🎟️' : null, label: '🕹️ 게임월드에 들어가기', act: () => { C.sfx('good'); C.travel('arcade'); } })));
    // 관람차: 받침(누르는 것) + 천천히 도는 바퀴
    out.push(C.art('ar_wheel_base', WHEEL[0], WHEEL[1], 420, { id: 'ar_wheel', name: '관람차', nameSize: 17, emoji: '🎡', col: { box: [220, 50] }, reach: 190, badge: inv && inv.g === 'wheel' && !inv.done ? '💌' : null, label: '🎡 관람차 타기', act: () => { C.sfx('good'); wheel(); } }));
    if (C.ART().ar_wheel_ring) out.push({ id: 'ar_wheel_ring', x: WHEEL[0], y: WHEEL[1] + 1, h: 330, w: 330, flat: 1, noShadow: 1, draw: (c, e, G) => { const im = K() ? K().img(C.vsrc('ar_wheel_ring')) : null; if (!im) return; const w = im.naturalWidth * (e.h / im.naturalHeight); c.save(); c.translate(e.x + RING_X, e.y - RING_Y); c.rotate(G.T * 0.22); c.drawImage(im, -w / 2, -e.h / 2, w, e.h); c.restore(); } });
    return out;
  }
  const areaOf = (id) => (typeof id === 'string' && id.startsWith('ar_wheel') ? 'village' : typeof id === 'string' && id.startsWith('ar_') ? 'arcade' : id === 'bld_arcade' ? 'village' : null);
  function route(want, a) { if (a === 'arcade' && want !== 'arcade') return 'ar_door'; if (want === 'arcade') return a === 'village' ? 'bld_arcade' : null; return null; }
  function arrived() { if (C.errand()) return; C.tell(SAY.hi); enter('arcade'); }
  function enter(a) {
    if (a !== 'arcade' || !window.Places) return; const inv = window.Places.invite();
    if (inv.p === 'arcade' && !inv.done && inv.g === 'wheel') C.later(2600, () => C.tell(`${K().pal(inv.f).name}: 관람차는 게임월드 밖, 오른쪽 옆에 있어!`, PIPI.name));
    else if (inv.p === 'arcade' && !inv.done && ST[inv.g]) C.later(2600, () => { const e = C.W().ent(`ar_${inv.g}`); if (e) C.W().float(e.x, e.y - 160, `${K().pal(inv.f).name}: 여기야!`, '#fff'); });
  }
  const mapSpots = (a) => (a === 'arcade' ? [['ar_pipi', '🤖', '삐삐'], ['ar_claw', '🧸', '인형뽑기'], ['ar_brick', '🧱', '벽돌깨기'], ['ar_dance', '💃', '댄스 머신'], ['ar_piano', '🎹', '피아노'], ['ar_book', '📒', '인형 모음집']] : a === 'village' ? [['bld_arcade', '🕹️', '게임월드'], ['ar_wheel', '🎡', '관람차']] : []);
  const chips = (a) => (a === 'arcade' ? `<button class="vw-chip" data-wc="xartk">🎟️ 티켓 ${tkLeft()}</button>` : '');
  function chipTap(k) { if (k !== 'xartk') return false; C.sfx('tap'); C.tell(`놀이 티켓이 ${tkLeft()}장 남았어요. ${SAY.tkInfo}`, PIPI.name); return true; }
  const sig = () => `${tkLeft()}${Object.keys((C.T().ar || {}).plush || {}).length}`;
  function parentHtml() {
    const s = ar(), got = PLUSH.filter((p) => s.plush[p.id]);
    return `<section><h3>게임월드</h3><dl class="vp-facts"><div><dt>온 날</dt><dd>${s.days || 0}일</dd></div><div><dt>오늘 놀이 티켓</dt><dd>${s.tk.used}장 씀 · ${tkLeft()}장 남음(하루 ${TK_BASE}장 + 친구와 논 만큼, ${TK_MAX}장까지)</dd></div><div><dt>친구와 한 놀이</dt><dd>${Object.keys(NEWG).filter((k) => s.n[k]).map((k) => `${NEWG[k][0]} ${s.n[k]}번`).join(' · ') || '아직 없음'}</dd></div><div><dt>인형 모음집</dt><dd>${got.length}/${PLUSH.length}${got.length ? ` · ${got.map((p) => p.name).join(', ')}` : ''}</dd></div></dl>
      <p class="vp-note">게임월드의 인형뽑기는 뽑기(확률)가 아니라 실력입니다. 집게 그림자가 인형 한가운데에 오면 반드시 잡히고, 빗나가면 잡히지 않습니다. 티켓은 날마다 ${TK_BASE}장이고 놀이터·운동센터에서 친구와 놀면 한 장씩 더 받습니다(하루 ${TK_MAX}장). 별이나 돈은 쓰지 않고, 놀이 화면에서 충전 화면으로 가는 길도 없습니다. 벽돌깨기는 공이 떨어져도 부기가 다시 던져 주어 목숨이 줄지 않고, 댄스 머신은 박자를 맞춘 횟수만 기록합니다. 다른 아이와 견주는 순위는 없습니다.</p></section>`;
  }
  function lines() { return Object.values(SAY).concat(PLUSH.map((p) => `${p.name}${K() ? K().josa(p.name, '을', '를') : '을'} 뽑았어요!`), ['잡았다!', '아쉽다!', '음악 시작! 몸을 흔들어요!', '한 번 더!', '꼭대기!'], WORDS, Object.values(SONGS).map((s) => s[0]), Object.values(PSONGS).map((s) => s[0]), MAP.map((m) => `${m[2]} ${m[0]} 찾기`)); }
  function palLines() {
    const out = []; Object.keys(FSAY).forEach((k) => Object.keys(FSAY[k]).forEach((f) => out.push([f, FSAY[k][f]])));
    ['byeol', 'buri', 'kkamnyang', 'pado', 'choco'].forEach((f) => { Object.values(SONGS).forEach((s) => out.push([f, `같이 춤추자! 노래는 ${s[0]}!`])); MAP.forEach((m) => out.push([f, `저기 ${m[0]}${(m[0].charCodeAt(m[0].length - 1) - 0xac00) % 28 > 0 ? '이' : '가'} 보여! 어디 있을까?`])); });
    return out;
  }
  function init(c) { C = c; }
  (window.VillageExt = window.VillageExt || []).push({ key: 'arcade', init, areas, START, NAMES, ICONS, areaEnts, patchArea, patchEnts, areaOf, route, arrived, enter, mapSpots, chips, chipTap, sig, parentHtml, lines, palLines });
  window.Arcade = { claw, brick, dance, piano, wheel, SAY, FSAY, PLUSH, CABS, NEWG, WORDS, SONGS, MAP, tkLeft, tkMax, pipi: pipiSheet, book: bookSheet, data: () => ar() };
})();
