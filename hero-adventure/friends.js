/* 동물 친구들 — 이야기 모험의 단짝 친구(별이·부리·부기·파도·초코)와 이야기 속 동물 친구(아기 토끼·거북이 할머니·꼬꼬닭·아기 호랑이·다람쥐·강아지)가
   마을 · 농장 · 숲 · 바닷가 · 상점 거리 · 일터 거리 · 단짝 마을 · 전통 마을 같은 바깥 곳을 걸어 다닌다(VillageExt 'friends').
   · 날마다 · 때마다(아침·낮·저녁) 두셋씩 돌아가며 나온다. 밤에는 부엉이 부기만 깨어 있다.
   · 아이가 데리고 다니는 단짝(키우는 단짝의 종류, 없으면 모험의 단짝)은 낯선 이로 겹쳐 나오지 않는다.
   · 누르면 짧게 인사하고 작은 놀이를 한다: 손 흔들기 · 하이파이브 · 춤추기 · 잡기 놀이. 별은 없고, 인사한 횟수만 보호자 기록에 적힌다.
   · 그림은 assets/ep1 의 npc_<친구> 를 그대로 쓴다(새 그림 없음). 단짝 친구의 말은 그 친구 목소리로(녹음이 있으면 녹음), 그 밖은 해설 목소리로 읽는다.
   아이를 부를 때는 '친구'. 말은 lines() · palLines() 가 녹음 목록으로 내보낸다. */
(function () {
  'use strict';
  let C = null;
  const FRIENDS = [
    { id: 'byeol', name: '별이', art: 'npc_byeol', pal: 1, h: 118, hi: '반짝! 안녕!', do: 'dance', say: ['나는 유니콘 별이야. 오늘도 반짝이는 하루 보내!', '무서울 땐 내 뿔이 환하게 비춰 줄게. 걱정하지 마!', '친구를 만나면 먼저 인사해 봐. 그럼 하루가 더 반짝여!'] },
    { id: 'buri', name: '부리', art: 'npc_buri', pal: 1, h: 118, hi: '어, 안녕!', do: 'five', say: ['나는 아기 드래곤 부리야. 겁이 조금 많지만 친구는 꼭 지켜!', '용감한 건 안 무서운 게 아니라, 무서워도 해 보는 거래.', '오늘 뭐 하고 놀아? 나도 끼워 줘!'] },
    { id: 'kkamnyang', name: '부기', art: 'npc_kkamnyang', pal: 1, h: 112, hi: '부엉부엉!', do: 'wave', night: 1, say: ['나는 아기 부엉이 부기야. 모르는 게 있으면 뭐든지 물어봐!', '부엉이는 밤에도 잘 봐. 밤길은 어른이랑 같이 다녀야 해!', '책을 한 장 읽으면 아는 게 한 가지 늘어. 오늘은 뭘 알게 됐어?'] },
    { id: 'pado', name: '파도', art: 'npc_pado', pal: 1, h: 112, hi: '안녕, 안녕!', do: 'tag', say: ['나는 아기 돌고래 파도야. 신나게 앞장서서 길을 알려 줄게!', '물가에서는 꼭 어른이랑 같이, 구명조끼도 잊지 마!', '달리기 할래? 내가 먼저 간다!'] },
    { id: 'choco', name: '초코', art: 'npc_choco', pal: 1, h: 112, hi: '헤헤, 안녕!', do: 'tag', say: ['나는 아기 원숭이 초코야. 숨은 길도 맛있는 것도 잘 찾아!', '바나나는 나눠 먹으면 두 배로 맛있어. 진짜야!', '잡기 놀이 하자! 나 잡아 봐라~'] },
    { id: 'rabbit', name: '아기 토끼', art: 'npc_rabbit', h: 100, hi: '안녕, 친구!', do: 'five', say: ['친구 덕분에 다 나았어. 고마워!', '당근을 먹으면 깡충깡충 힘이 나. 채소를 잘 먹어 봐!', '오늘은 어디 가? 조심해서 다녀와!'] },
    { id: 'turtle', name: '거북이 할머니', art: 'npc_turtle', h: 110, hi: '어서 오너라.', do: 'wave', say: ['천천히 가도 괜찮단다. 꾸준히 가는 게 제일이야.', '어른을 만나면 고개 숙여 인사하는 거란다. 참 예쁘구나.', '오늘 하루는 어땠니? 할머니한테 들려주렴.'] },
    { id: 'hen', name: '꼬꼬닭', art: 'npc_hen', h: 104, hi: '꼬꼬댁!', do: 'dance', say: ['꼬꼬댁! 아침에 일찍 일어나면 하루가 길어진단다.', '병아리들이 줄을 서서 따라와. 차례를 지키면 안 다쳐!', '같이 춤출까? 꼬꼬꼬!'] },
    { id: 'tiger', name: '아기 호랑이', art: 'npc_tiger', h: 110, hi: '어흥! 안녕!', do: 'tag', say: ['어흥! 나는 아기 호랑이야. 크게 울어도 친구는 안 무섭지?', '힘이 세도 친구를 밀면 안 돼. 힘은 도울 때 쓰는 거야!', '달리기 시합 하자! 어흥!'] },
    { id: 'squirrel', name: '다람쥐', art: 'npc_squirrel', h: 92, hi: '안녕!', do: 'five', say: ['도토리를 모아 두면 겨울에 든든해. 모으는 건 중요해!', '나무 위에서 보면 마을이 다 보여. 친구도 높이 자라!', '손바닥 짝! 하이파이브 하자!'] },
    { id: 'dog', name: '강아지', art: 'npc_dog', h: 96, hi: '멍멍!', do: 'tag', say: ['멍멍! 친구 냄새다! 반가워!', '산책은 줄을 잡고, 만난 강아지는 주인한테 먼저 물어보고 만져!', '공 던져 줘! 내가 물어 올게, 멍!'] },
  ];
  const BY = Object.fromEntries(FRIENDS.map((f) => [f.id, f]));
  const SAY = { wave: '👋 안녕!', five: '🙌 하이파이브!', dance: '♪ 같이 춤춰요 ♪', tagGo: '나 잡아 봐라~', tagGot: '잡혔다! 히히', tagMiss: '다음에 또 하자!', bye: '또 만나!' };
  const N = { wave: '손을 흔들어 인사했어요.', five: '손바닥을 짝 마주쳤어요! 하이파이브!', dance: '같이 춤을 췄어요. 신나요!', tag: '잡기 놀이를 했어요. 다음에 또 놀기로 했어요.' };
  const info = {}; // 곳마다 나가는 길(exits)과 걸을 수 있는 범위 — 친구들이 설 자리를 여기서 고른다
  const EXTRA = { village: [[1800, 1300], [1650, 1250], [2000, 1330], [1480, 1230], [2420, 1300]], farm: [[2500, 900], [2300, 1000]], playground: [[600, 900], [900, 800]] };
  const INDOOR = ['home', 'mine', 'sc', 'hall', 'sta'];
  const W = () => C.W();
  const part = () => (C.sky0() || {}).part || 0;
  const stat = () => { const t = C.T(); if (!t.stat.fr) t.stat.fr = {}; return t.stat.fr; };

  function patchArea(id, a) { info[id] = { exits: (a.exits || []).slice(), walk: a.walk || [0, 0, a.w || 3000, a.h || 2000] }; return a; }
  /** 그곳에서 친구들이 설 자리: 나가는 길 안쪽(걸을 수 있는 게 확실한 곳)과 미리 정한 곳 */
  function anchors(id) {
    const i = info[id], out = (EXTRA[id] || []).slice();
    if (!i) return out;
    const [l, t, r, b] = i.walk;
    i.exits.forEach((ex) => {
      const cx = ex.x + (ex.w || 0) / 2, cy = ex.y + (ex.h || 0) / 2;
      if (ex.x <= l + 30) out.push([ex.x + (ex.w || 0) + 230, cy]);
      else if (ex.x + (ex.w || 0) >= r - 30) out.push([ex.x - 230, cy]);
      else if (ex.y <= t + 30) out.push([cx, ex.y + (ex.h || 0) + 210]);
      else out.push([cx, ex.y - 210]);
    });
    return out;
  }
  /** 오늘 · 지금 때에 이곳에 나와 있는 친구들(두셋). 데리고 다니는 단짝과 같은 종류는 빼고, 밤에는 부엉이만 */
  function todays(id) {
    if (!C || INDOOR.includes(id)) return [];
    const sv = C.api.save(), p = sv.pet && sv.pet.born ? sv.pet.kind : null, mine = p || sv.pal || 'byeol', pt = part();
    const pool = FRIENDS.filter((f) => f.id !== mine && (pt !== 3 || f.night));
    if (!pool.length) return [];
    const n = id === 'village' ? 3 : 2, seed = C.hash(`${C.today()}|fr|${id}|${pt}`), out = [];
    for (let k = 0; k < n && pool.length; k++) { const i = (seed + k * 7919) % pool.length; out.push(pool.splice(i, 1)[0]); }
    return out;
  }
  const sig = (id) => (C ? `f${todays(id).map((f) => f.id[0]).join('')}` : '');
  function patchEnts(id, out) {
    const list = todays(id);
    if (!list.length) return out;
    const spots = anchors(id);
    if (!spots.length) return out;
    const seed = C.hash(`${C.today()}|frs|${id}`);
    list.forEach((f, k) => {
      const sp = spots[(seed + k * 31) % spots.length], dx = ((seed >> (k * 3)) % 3 - 1) * 90;
      out.push({ id: `fr_${f.id}`, x: sp[0] + dx, y: sp[1] + k * 26, h: f.h, w: Math.round(f.h * 0.8), src: C.esrc(f.art), name: f.name, wander: 90, speed: 44, hi: f.hi, label: '💬 인사하기', fr: f.id, upd: settle, act: (e) => meet(f, e) });
    });
    return out;
  }
  /** 처음 한 번: 선 자리가 막힌 곳이면 가까운 트인 자리로 옮긴다(땅은 들어선 뒤에야 알 수 있어서) */
  function settle(e) {
    if (e.ok) return;
    e.ok = 1;
    if (!W().blocked(e.x, e.y)) { e.ox = e.x; e.oy = e.y; return; }
    for (let r = 80; r <= 480; r += 80) for (let a = 0; a < 8; a++) { const x = e.x + Math.cos(a * 0.785) * r, y = e.y + Math.sin(a * 0.785) * r * 0.6; if (!W().blocked(x, y)) { e.x = x; e.y = y; e.ox = x; e.oy = y; return; } }
  }
  const voice = (f, text) => { if (f.pal && C.api.speakBy) C.api.speakBy(text, f.id); else C.say(text); };
  /** 누르면: 인사 한마디 → 작은 놀이 */
  function meet(f, e) {
    if (e.busy || W().busy) return;
    e.busy = 1;
    const s = stat(); s[f.id] = (s[f.id] || 0) + 1; C.api.persist();
    if (window.Buddy) window.Buddy.saw('greet');
    C.sfx('good'); W().burst(e.x, e.y - e.h, 8, ['#ffd0e4', '#fff', '#ffe08a']); e.hop = 0.4; e.face = W().hero().x < e.x ? -1 : 1;
    const line = f.say[C.hash(`${C.today()}|${f.id}|${s[f.id]}`) % f.say.length];
    C.bubble(f.name, line); voice(f, line);
    C.later(2600, () => { if (e.ok) MINI[f.do](f, e); });
  }
  const done = (f, e, key) => { e.busy = 0; C.later(400, () => { C.bubble(f.name, SAY.bye); C.tell(N[key]); }); };
  const MINI = {
    wave(f, e) { const h = W().hero(); W().cheer(1.2); W().float(h.x, h.y - 170, SAY.wave, '#ffe08a'); e.hop = 0.4; W().float(e.x, e.y - e.h - 16, SAY.wave, '#fff'); C.later(1200, () => done(f, e, 'wave')); },
    five(f, e) { const h = W().hero(); W().cheer(1.2); e.hop = 0.4; C.sfx('pop'); W().float((h.x + e.x) / 2, Math.min(h.y, e.y) - 150, SAY.five, '#ffe08a'); W().burst((h.x + e.x) / 2, Math.min(h.y, e.y) - 90, 10, ['#ffd95a', '#fff', '#ff9fc0']); C.later(1300, () => done(f, e, 'five')); },
    dance(f, e) {
      const h = W().hero(); let i = 0;
      const beat = () => { if (i >= 4) return done(f, e, 'dance'); C.sfx(['letter', 'pop', 'good', 'magic'][i]); if (i % 2) { e.hop = 0.4; W().float(e.x, e.y - e.h - 16, '♪', '#fff'); } else { W().cheer(0.5); W().float(h.x, h.y - 170, '♫', '#ffe08a'); } i++; C.later(450, beat); };
      W().float(e.x, e.y - e.h - 30, SAY.dance, '#fff'); beat();
    },
    tag(f, e) { // 친구가 달아나고, 아이가 쫓아가 닿으면 잡힌다. 15초가 지나면 그만둔다
      const wander = e.wander;
      e.wander = 0; e.tag = { t: 0, wait: 0 }; W().float(e.x, e.y - e.h - 16, SAY.tagGo, '#fff'); C.sfx('jump');
      const pick = () => { for (let k = 0; k < 10; k++) { const an = Math.random() * 6.28, x = e.x + Math.cos(an) * 260, y = e.y + Math.sin(an) * 150; if (!W().blocked(x, y) && !W().blocked((e.x + x) / 2, (e.y + y) / 2)) return [x, y]; } return null; };
      const stop = (got) => { e.upd = settle; e.wander = wander; e.ox = e.x; e.oy = e.y; e.wm = 0; e.tag = null; if (got) { C.sfx('good'); W().cheer(1.2); e.hop = 0.4; W().float(e.x, e.y - e.h - 16, SAY.tagGot, '#ffe08a'); W().burst(e.x, e.y - 70, 10, ['#ff8fb4', '#ffd0e4', '#fff']); done(f, e, 'tag'); } else { W().float(e.x, e.y - e.h - 16, SAY.tagMiss, '#fff'); e.busy = 0; } };
      let to = pick();
      e.upd = (en, dt) => {
        const g = en.tag; if (!g) return;
        g.t += dt;
        const h = W().hero(), d = Math.hypot(h.x - en.x, h.y - en.y);
        if (g.t > 0.8 && d < 110) return stop(true);
        if (g.t > 15) return stop(false);
        if (!to) { if ((g.wait -= dt) <= 0) { to = pick(); g.wait = 1; } en.wm = 0; return; }
        const dx = to[0] - en.x, dy = to[1] - en.y, dd = Math.hypot(dx, dy), v = 230 * dt;
        if (dd < 6) { to = null; g.wait = 0.9 + Math.random(); en.wm = 0; return; }
        en.x += (dx / dd) * v; en.y += (dy / dd) * v; en.face = dx < 0 ? -1 : 1; en.wm = 1; en.wb = (en.wb || 0) + dt * 11;
      };
    },
  };
  function parentHtml() {
    if (!C) return '';
    const s = stat(), ids = Object.keys(s).filter((k) => BY[k]);
    if (!ids.length) return '';
    return `<section><h3>동물 친구들과 인사 <em>(마을 곳곳에서 만난 이야기 속 친구들)</em></h3><p class="vp-note">${ids.map((k) => `${BY[k].name} ${s[k]}번`).join(' · ')} — 먼저 인사하기는 단짝이 곁에서 보고 배우는 습관에도 적힙니다.</p></section>`;
  }
  const lines = () => Object.values(SAY).concat(Object.values(N), FRIENDS.filter((f) => !f.pal).flatMap((f) => [f.hi].concat(f.say)), FRIENDS.map((f) => f.name));
  const palLines = () => FRIENDS.filter((f) => f.pal).flatMap((f) => [f.hi].concat(f.say).map((t) => [f.id, t]));
  function init(c) { C = c; }
  window.Friends = { FRIENDS, lines, palLines, todays, _meet: meet };
  (window.VillageExt = window.VillageExt || []).push({ key: 'friends', init, patchArea, patchEnts, sig, parentHtml, lines });
})();
