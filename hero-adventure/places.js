/* 놀러 가기 — 대기실 놀이 쪽. 놀이를 하나씩 고르는 대신 '장소'로 간다: 놀이터 · 운동센터 · 게임월드 · 강가 · 농장 · 학원 거리.
   장소는 마을의 그곳이다(놀이터는 마을 놀이터, 운동센터·게임월드는 마을에 새로 선 건물). 거기서 별이 · 부리 · 부기 · 파도 · 초코 다섯 친구와 같이 논다.
   혼자인 아이가 '친구들과 같이 노는 하루'를 겪는 것이 핵심이라, 놀이 하나하나가 끝나면 장면 카드 한 장이 되고, 하루 네 장이 모이면 오늘의 이야기(그림일기)가 된다.
   · 오늘의 초대: 날마다 친구 한 명이 한 장소의 한 놀이에 초대한다(우편함처럼 맨 위에). 가서 하면 도장
   · 우정 하트: 친구와 같이 논 횟수. 견주는 순위는 없다
   · 오늘의 도전 도장(하루 3개): 첫 놀이 · 초대 받은 놀이 · 친구와 같이 한 놀이
   · 이번 주 이야기책: 지난 날들의 이야기 묶음(보호자 화면에도 적힌다)
   저장: save.places = { day, scenes:[{g,p,icon,text,fr,t}], title, mood, stamps:[], inv:{d,f,p,g,done}, hearts:{친구:수}, n:{놀이:횟수}, best:{}, book:[{d,title,scenes,mood,hearts}], seen }
   window.Places.setup(api)(game.js) · init(C)(village.js) · cards() · tap(el) · played(id, o) · openDiary() · parentHtml() · lines() · palLines() */
(function () {
  'use strict';
  let api = null, C = null;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h; };
  const bat = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };
  const eul = (w) => (bat(w) ? '을' : '를'), wa = (w) => (bat(w) ? '과' : '와'), ga = (w) => (bat(w) ? '이' : '가');
  const PAL_IDS = ['byeol', 'buri', 'kkamnyang', 'pado', 'choco'];
  const palName = (id) => (window.PALS && window.PALS[id] ? window.PALS[id].name : { byeol: '별이', buri: '부리', kkamnyang: '부기', pado: '파도', choco: '초코' }[id] || id);
  const face = (id, cls) => `<i class="pk-face${cls ? ` ${cls}` : ''}" style="background-image:url(assets/ep1/npc_${id}.webp)" aria-label="${palName(id)}"></i>`;

  // ── 장소 ──
  // games: 그곳에서 하는 놀이. play.js 에 있는 것은 그 id, 장소 안에서 친구들과 하는 새 놀이(pg_games.js · gym.js · arcade.js)는 NEW 에 이름을 둔다
  const PLACES = [
    { id: 'pg', name: '놀이터', icon: '🛝', color: '#86c460', area: 'playground', at: [230, 790], desc: '그네 · 술래잡기 · 멀리뛰기 · 구슬치기 · 막대 쓰러뜨리기', games: ['swing2', 'tag', 'longjump', 'marbles', 'stick', 'rope'], hi: '친구들이 놀이터에서 기다려요!' },
    { id: 'gym', name: '운동센터', icon: '🏟️', color: '#63b8f0', area: 'gym', desc: '볼링 · 탁구 · 골넣기 · 농구 · 달리기 · 줄다리기', games: ['hoop', 'run', 'tug', 'bowl', 'pong', 'kick'], hi: '곰 코치님이 운동센터에서 기다려요!' },
    { id: 'arcade', name: '게임월드', icon: '🕹️', color: '#9b78e6', area: 'arcade', desc: '인형뽑기 · 벽돌깨기 · 댄스 · 관람차 · 두더지 …', games: ['claw', 'brick', 'dance', 'wheel', 'mole', 'race', 'balloon', 'pair', 'puzzle', 'find'], hi: '삐삐가 게임월드에서 기다려요!' },
    { id: 'river', name: '강가', icon: '🎣', color: '#4fa8d8', area: 'river', gate: 'river', desc: '낚시', games: ['fish'], hi: '강가에서 낚시를 해요.' },
    { id: 'farm', name: '농장', icon: '🧺', color: '#e9a23b', area: 'farm', desc: '과일 받기', games: ['fruit'], hi: '농장에서 과일을 받아요.' },
    { id: 'street', name: '학원 거리', icon: '🏫', color: '#f07d9a', area: 'street', desc: '요리 · 운전 · 색칠 · 퍼즐 · 미로', games: ['cook', 'drive', 'color', 'puzzle', 'maze'], hi: '학원 거리에서 배우며 놀아요.' },
  ];
  const NEW = { // 장소 안에서 친구들과 하는 놀이(play.js 카드가 아니다)
    swing2: { name: '그네 높이 타기', icon: '🪢', p: 'pg' }, tag: { name: '술래잡기', icon: '🏃', p: 'pg' }, longjump: { name: '멀리뛰기', icon: '🦘', p: 'pg' }, marbles: { name: '구슬치기', icon: '🔮', p: 'pg' }, stick: { name: '막대 쓰러뜨리기', icon: '🪵', p: 'pg' },
    hoop: { name: '농구 자유투', icon: '🏀', p: 'gym' }, run: { name: '50m 달리기', icon: '🏃‍♀️', p: 'gym' }, tug: { name: '줄다리기', icon: '🪢', p: 'gym' },
    claw: { name: '인형뽑기', icon: '🧸', p: 'arcade' }, brick: { name: '벽돌깨기', icon: '🧱', p: 'arcade' }, dance: { name: '댄스 머신', icon: '💃', p: 'arcade' }, wheel: { name: '관람차', icon: '🎡', p: 'arcade' },
  };
  const BOOK_URL = 'https://todayhero.co.kr/'; // 보호자 화면에서만 연다(아이 화면에는 바깥 링크 없음)
  const FRIEND_GAMES = Object.keys(NEW); // 친구들과 같이 하는 놀이(도장 · 우정 하트)
  const placeOf = (g) => PLACES.find((p) => p.games.includes(g)) || null;
  const gameInfo = (id) => {
    if (NEW[id]) return Object.assign({ id }, NEW[id]);
    const g = window.Play && window.Play.games().find((x) => x.id === id);
    return g ? { id, name: g.name, icon: g.icon } : { id, name: '놀이', icon: '🎲' };
  };
  const MOODS = [['😊', '즐거웠어요'], ['🤩', '신났어요'], ['😌', '뿌듯했어요'], ['😅', '아쉬웠어요'], ['🥰', '고마웠어요']];
  const STAMPS = { first: ['🌞', '오늘의 첫 놀이'], invite: ['💌', '초대받은 놀이'], friends: ['🤝', '친구와 같이 한 놀이'] };
  const TITLES = { pg: '놀이터에서 생긴 일', gym: '운동센터에서 땀 흘린 날', arcade: '게임월드 대모험', river: '강가의 하루', farm: '농장에서 보낸 하루', street: '학원 거리 탐험', '': '오늘 하루 이야기' };

  // ── 저장 ──
  function D() {
    const sv = api.save();
    if (!sv.places || typeof sv.places !== 'object') sv.places = {};
    const d = sv.places, today = api.today();
    ['hearts', 'n', 'best'].forEach((k) => { if (!d[k] || typeof d[k] !== 'object') d[k] = {}; });
    if (!Array.isArray(d.book)) d.book = [];
    if (d.day !== today) { // 날이 바뀌면 어제 이야기는 이야기책으로 넘어간다
      if (d.day && d.scenes && d.scenes.length) { d.book.push({ d: d.day, title: d.title || TITLES[d.scenes[0].p] || TITLES[''], scenes: d.scenes, mood: d.mood || '' }); if (d.book.length > 60) d.book = d.book.slice(-60); }
      d.day = today; d.scenes = []; d.title = ''; d.mood = ''; d.stamps = []; d.inv = null;
    }
    if (!Array.isArray(d.scenes)) d.scenes = [];
    if (!Array.isArray(d.stamps)) d.stamps = [];
    return d;
  }
  /** 오늘의 초대: 친구 한 명이 장소 하나의 놀이 하나로 부른다(날짜로 정해진다). 아직 못 가는 장소는 고르지 않는다 */
  function invite() {
    const d = D();
    if (d.inv && d.inv.d === d.day) return d.inv;
    const h = hash(`${d.day}|invite`), pool = PLACES.filter((p) => ['pg', 'gym', 'arcade'].includes(p.id));
    const p = pool[h % pool.length], gl = p.games.filter((g) => NEW[g]), g = gl[(h >>> 3) % gl.length], f = PAL_IDS[(h >>> 7) % PAL_IDS.length];
    d.inv = { d: d.day, f, p: p.id, g, done: 0 };
    api.persist();
    return d.inv;
  }
  const inviteText = (inv) => `${palName(inv.f)}: 오늘 ${PLACES.find((p) => p.id === inv.p).name}에서 ${gameInfo(inv.g).name} 하자!`;
  const inviteSay = (inv) => `오늘 ${PLACES.find((p) => p.id === inv.p).name}에서 ${gameInfo(inv.g).name} 하자!`; // 친구 목소리로 읽는다(이름 없이)

  // ── 장면 카드 · 하루의 이야기 ──
  /** 놀이 하나가 끝났다(play.js 의 result, playkit 의 result 가 부른다). o: { icon, title, scene, friends[], stars, best } → { html, scenesN, heartsUp, stamp } */
  function played(id, o) {
    const d = D(), g = gameInfo(id), p = placeOf(id), out = { scenesN: 0, stamp: null, heartsUp: [] };
    d.n[id] = (d.n[id] || 0) + 1;
    const friends = (o.friends || []).filter((f) => PAL_IDS.includes(f));
    friends.forEach((f) => { d.hearts[f] = (d.hearts[f] || 0) + 1; out.heartsUp.push(f); });
    // 도장: 하루 세 개(첫 놀이 · 초대 · 친구와 같이)
    const stamp = (k) => { if (!d.stamps.includes(k)) { d.stamps.push(k); if (!out.stamp) out.stamp = k; } };
    stamp('first');
    const inv = invite();
    if (inv.g === id && !inv.done) { inv.done = 1; stamp('invite'); }
    if (friends.length || FRIEND_GAMES.includes(id)) stamp('friends');
    // 장면 카드: 하루 네 장, 같은 놀이는 한 장
    if (d.scenes.length < 4 && !d.scenes.some((s) => s.g === id)) {
      d.scenes.push({ g: id, p: p ? p.id : '', icon: o.icon || g.icon, text: o.scene || defaultScene(g, o, friends), fr: friends.slice(0, 3), t: Date.now() });
      out.scenesN = d.scenes.length;
    }
    if (!d.title && d.scenes.length) d.title = TITLES[d.scenes[0].p] || TITLES[''];
    api.persist();
    out.html = `<div class="pl-after">${out.scenesN ? `<p class="pl-scene"><i>${esc(d.scenes[d.scenes.length - 1].icon)}</i>${esc(d.scenes[d.scenes.length - 1].text)}</p>` : ''}${out.stamp ? `<p class="pl-stamp">${STAMPS[out.stamp][0]} 도장: ${STAMPS[out.stamp][1]}</p>` : ''}<p class="pl-sub">📖 오늘의 이야기 ${d.scenes.length}/4${d.scenes.length >= 4 ? ' · 다 모았어요!' : ''}</p></div>`;
    return out;
  }
  function defaultScene(g, o, friends) {
    const f = friends.length ? `${friends.map(palName).join(', ')}${wa(palName(friends[friends.length - 1]))} 같이 ` : '';
    const t = (o.title || '').replace(/<[^>]+>/g, '').trim();
    return `${f}${g.name}${eul(g.name)} 했어요. ${t || '끝까지 해냈어요!'}`;
  }
  /** 가장 가까운 친구(우정 하트가 많은 순) */
  const topFriends = () => { const h = D().hearts; return PAL_IDS.slice().sort((a, b) => (h[b] || 0) - (h[a] || 0)); };
  const HEART_LV = [[0, '처음 만난 친구'], [3, '같이 노는 친구'], [8, '친한 친구'], [15, '단짝 친구'], [30, '평생 친구']];
  const heartLv = (n) => HEART_LV.filter((x) => n >= x[0]).pop()[1];

  // ── 허브(대기실 놀이 쪽) ──
  function cards() {
    const d = D(), inv = invite(), ip = PLACES.find((p) => p.id === inv.p), ig = gameInfo(inv.g);
    const today = (p) => p.games.reduce((n, g) => n + (d.n[g] || 0), 0);
    const lock = (p) => p.gate && window.Village && !window.Village.gate(p.gate);
    return `<div class="pl-hub">
      <button class="pl-invite${inv.done ? ' done' : ''}" data-invite aria-label="오늘의 초대">
        ${face(inv.f, 'big')}<span class="pl-inv-txt"><small>💌 오늘의 초대</small><b>${esc(inviteText(inv))}</b><em>${inv.done ? '✅ 같이 놀았어요! 도장을 받았어요.' : `${ip.icon} ${ip.name}로 가면 ${esc(ig.name)} 자리에 ${esc(palName(inv.f))}${ga(palName(inv.f))} 있어요.`}</em></span><i class="pl-inv-go">${inv.done ? '🏅' : '놀러 가기 ▶'}</i>
      </button>
      <div class="pl-places">${PLACES.map((p) => `<button class="mode-card pl-card${lock(p) ? ' lock' : ''}" data-place="${p.id}" style="--mc:${p.color}">
        <span class="mc-icon">${p.icon}</span><b>${p.name}</b><small>${esc(p.desc)}</small>
        <em>${lock(p) ? '🔒 마을이 자라면 열려요' : today(p) ? `오늘 ${today(p)}번 놀았어요` : p.games.filter((g) => NEW[g]).length ? '친구 다섯이 기다려요' : '놀러 가요'}</em>
        ${inv.p === p.id && !inv.done ? '<i class="pl-badge">!</i>' : ''}</button>`).join('')}</div>
      <button class="pl-story" data-diary aria-label="오늘의 이야기">
        <span class="pl-story-head"><b>📖 오늘의 이야기</b><em>${d.scenes.length}/4 장면</em></span>
        <span class="pl-scenes">${[0, 1, 2, 3].map((i) => { const s = d.scenes[i]; return `<i class="${s ? 'on' : ''}">${s ? esc(s.icon) : '?'}</i>`; }).join('')}</span>
        <span class="pl-hearts">${PAL_IDS.map((f) => `<span>${face(f)}<b>💗${d.hearts[f] || 0}</b></span>`).join('')}</span>
      </button></div>`;
  }
  /** 허브에서 누른 것. 처리했으면 true */
  function tap(el) {
    const inv = el.closest('[data-invite]');
    if (inv) { goInvite(); return true; }
    const dr = el.closest('[data-diary]');
    if (dr) { openDiary(); return true; }
    const pc = el.closest('[data-place]');
    if (pc) { goPlace(pc.dataset.place); return true; }
    return false;
  }
  function goInvite() {
    const inv = invite();
    if (inv.done) { api.S.sfx('good'); return openDiary(); }
    api.S.sfx('good');
    goPlace(inv.p);
  }
  function goPlace(id) {
    const p = PLACES.find((x) => x.id === id);
    if (!p) return;
    if (p.gate && window.Village && !window.Village.gate(p.gate)) { api.S.sfx('pop'); return listSheet(p, `${p.name}${bat(p.name) ? '은' : '는'} 마을이 자라면 걸어서 갈 수 있어요. 지금은 여기서 바로 놀아요.`); }
    api.S.sfx('good');
    api.speak([p.hi]);
    window.Village.visit(p.area, p.at);
  }
  /** 걸어서 못 가는 곳: 놀이 목록만 연다 */
  function listSheet(p, note) {
    const gl = p.games.filter((g) => !NEW[g]).map(gameInfo);
    api.openModal(`<h2>${p.icon} ${p.name}</h2><p class="sub">${esc(note)}</p><div class="pl-list">${gl.map((g) => `<button class="big-btn ghost small" data-act="g_${g.id}">${g.icon} ${esc(g.name)}</button>`).join('')}</div><button class="big-btn ghost" data-act="close">닫기</button>`,
      Object.assign({ close: () => api.closeModal() }, Object.fromEntries(gl.map((g) => [`g_${g.id}`, () => { api.closeModal(); window.Play.open(g.id); }]))), 'has-back');
  }

  // ── 오늘의 이야기(그림일기) ──
  function openDiary() {
    const d = D(), inv = invite();
    const titles = [...new Set([TITLES[d.scenes[0] ? d.scenes[0].p : ''], '친구들과 보낸 하루', '내가 주인공인 날'].filter(Boolean))];
    const week = d.book.slice(-6).concat([{ d: d.day, title: d.title, scenes: d.scenes, mood: d.mood, today: 1 }]);
    api.openModal(`<h2>📖 오늘의 이야기</h2>
      <div class="pl-titles">${titles.map((t) => `<button class="pl-title${(d.title || titles[0]) === t ? ' on' : ''}" data-act="t_${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <div class="pl-diary">${[0, 1, 2, 3].map((i) => { const s = d.scenes[i]; return s ? `<div class="pl-page on"><i>${esc(s.icon)}</i><span class="pl-fr">${(s.fr || []).map((f) => face(f)).join('')}</span><p>${esc(s.text)}</p></div>` : `<div class="pl-page"><i>?</i><p>${i === d.scenes.length ? (inv.done ? '놀이를 하나 더 하면 장면이 생겨요.' : `${esc(palName(inv.f))}의 초대에 가 볼까요?`) : '아직 비어 있어요'}</p></div>`; }).join('')}</div>
      <div class="pl-mood"><span>오늘 마음</span>${MOODS.map((m) => `<button class="pl-moodb${d.mood === m[0] ? ' on' : ''}" data-act="m_${m[0]}" aria-label="${m[1]}">${m[0]}</button>`).join('')}</div>
      <div class="pl-stamps">${Object.keys(STAMPS).map((k) => `<span class="${d.stamps.includes(k) ? 'on' : ''}">${STAMPS[k][0]} ${STAMPS[k][1]}</span>`).join('')}</div>
      <div class="pl-week"><b>📚 이번 주 이야기책 ${week.filter((w) => w.scenes.length).length}/7일</b><span>${week.map((w) => `<i class="${w.scenes.length ? 'on' : ''}${w.today ? ' today' : ''}" title="${esc(w.title || '')}">${w.scenes.length ? (w.mood || '📄') : '·'}</i>`).join('')}</span><small>7일이 모이면 보호자 화면에서 이야기책으로 읽을 수 있어요.</small></div>
      <div class="play-btns"><button class="big-btn go" data-act="read" ${d.scenes.length ? '' : 'disabled'}>🔊 읽어 주기</button><button class="big-btn ghost" data-act="parent">👪 보호자에게 보여 주기</button><button class="big-btn ghost" data-act="close">닫기</button></div>`,
      Object.assign({
        close: () => api.closeModal(),
        read: () => { const t = D(); api.speak([t.title || titles[0]].concat(t.scenes.map((s) => s.text), t.mood ? [`오늘 마음은 ${MOODS.find((m) => m[0] === t.mood)[1]}.`] : [])); },
        parent: () => { api.closeModal(); if (api.openParent) api.openParent(); },
      }, Object.fromEntries(titles.map((t) => [`t_${t}`, () => { D().title = t; api.persist(); openDiary(); }])), Object.fromEntries(MOODS.map((m) => [`m_${m[0]}`, () => { D().mood = m[0]; api.persist(); openDiary(); }]))), 'wide has-back');
  }

  // ── 보호자 화면 ──
  function parentHtml() {
    if (!api) return '';
    const d = D(), inv = invite();
    const hearts = PAL_IDS.map((f) => `${palName(f)} 💗${d.hearts[f] || 0}(${heartLv(d.hearts[f] || 0)})`).join(' · ');
    const days = d.book.slice(-7);
    return `<section><h3>놀러 가기 · 오늘의 이야기 <em>(장소에서 친구들과 논 하루가 그림일기가 됩니다)</em></h3>
      <dl class="vp-facts"><div><dt>오늘의 초대</dt><dd>${esc(inviteText(inv))} — ${inv.done ? '다녀왔어요' : '아직'}</dd></div><div><dt>오늘 장면 카드</dt><dd>${d.scenes.length}/4${d.title ? ` · 제목 "${esc(d.title)}"` : ''}${d.mood ? ` · 마음 ${d.mood}` : ''}</dd></div><div><dt>오늘의 도전 도장</dt><dd>${d.stamps.map((k) => STAMPS[k][0] + ' ' + STAMPS[k][1]).join(' · ') || '아직 없음'}</dd></div><div><dt>우정 하트</dt><dd>${hearts}</dd></div></dl>
      ${d.scenes.length ? `<ul class="vp-talk">${d.scenes.map((s) => `<li>${esc(s.icon)} ${esc(s.text)}</li>`).join('')}</ul>` : ''}
      ${days.length ? `<p class="vp-note">지난 이야기: ${days.map((b) => `${b.d.slice(5)} ${esc(b.title)}(${b.scenes.length}장면)`).join(' · ')}</p>` : ''}
      <p class="vp-note">놀이터·운동센터·게임월드에서 별이·부리·부기·파도·초코와 차례를 지키며 같이 놉니다. 친구 사이에 순위나 등수는 없고, 기록은 어제의 나와 견줍니다. 우정 하트는 같이 논 횟수이며 살 수 없습니다. 하루에 한 놀이당 한 번, 네 놀이까지 별 5개를 받는 규칙은 그대로입니다.</p></section>`;
  }
  // ── 이번 주 이야기책 → 동화책 주문(보호자 화면) ──
  /** 지난 6일 + 오늘(장면이 있을 때) */
  function weekDays() { const d = D(); return d.book.slice(-6).concat(d.scenes.length ? [{ d: d.day, title: d.title || TITLES[d.scenes[0].p] || TITLES[''], scenes: d.scenes, mood: d.mood, today: 1 }] : []); }
  /** 홈페이지 '스토리 방향' 칸(300자)에 들어갈 글: 날마다 장면 두 개까지 */
  function bookText() {
    const name = api.name ? api.name() : '친구', days = weekDays();
    let t = `${name}${ga(name)} 친구들과 보낸 일주일 그림일기. `;
    days.forEach((b) => { b.scenes.slice(0, 2).forEach((s) => { const line = s.text.replace(/!+/g, '.').replace(/\s+/g, ' ').trim(); if (t.length + line.length + 1 <= 300) t += `${line} `; }); });
    return t.trim().slice(0, 300);
  }
  function weekHtml() {
    if (!api) return '';
    const days = weekDays(), n = days.filter((w) => w.scenes.length).length;
    return `<h3>📖 이번 주 이야기책 <small class="muted">${n}/7일</small></h3>
      <div class="store pl-week-list">${days.length ? `<ul class="vp-talk">${days.map((b) => `<li><b>${esc(b.d.slice(5).replace('-', '/'))}</b> ${esc(b.title || '')} <span class="pl-week-ic">${b.scenes.map((s) => esc(s.icon)).join('')}</span>${b.mood ? ` ${esc(b.mood)}` : ''}</li>`).join('')}</ul>` : '<p class="store-note">아직 이야기가 없어요. 놀이터 · 운동센터 · 게임월드에서 친구들과 놀면 하루에 장면 네 개가 모여요.</p>'}
        <div class="btns">${window.HERO_APP ? '' : `<button class="big-btn go small" data-act="bookmake" ${n ? '' : 'disabled'}>📚 todayhero.co.kr 에서 동화책으로 만들기</button>`}<button class="big-btn ghost small" data-act="bookcopy" ${n ? '' : 'disabled'}>📋 이야기 글 복사</button></div>
        ${window.HERO_APP ? '' : `<p class="store-note">동화책 만들기는 보호자가 홈페이지(새 창)에서 진행하고, 이번 주 이야기 글이 '스토리 방향' 칸에 미리 채워져요. 가격 · 결제는 홈페이지에만 있어요.</p>`}</div>`; // 앱 안에서는 바깥 사이트·다른 결제로 가는 길을 두지 않는다(스토어 어린이 정책)
  }
  /** 보호자 화면의 단추: 'open' 새 창으로 홈페이지 · 'copy' 글 복사 */
  function bookOrder(kind, btn) {
    const text = bookText();
    if (kind === 'copy') {
      const done = () => { api.S.sfx('good'); if (btn) btn.textContent = '✅ 복사했어요'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => { if (btn) btn.textContent = text.slice(0, 40) + '…'; });
      else if (btn) btn.textContent = text.slice(0, 40) + '…';
      return;
    }
    if (window.HERO_APP) return;
    api.S.sfx('good');
    window.open(`${BOOK_URL}?story=${encodeURIComponent(text)}&title=${encodeURIComponent('친구들과 보낸 일주일')}`, '_blank', 'noopener');
  }
  /** 성우가 읽을 말(tools/dump_lines.js) */
  function lines() {
    const out = [];
    PLACES.forEach((p) => out.push(p.hi));
    out.push('놀이를 하나 더 하면 장면이 생겨요.', '아직 비어 있어요');
    MOODS.forEach((m) => out.push(`오늘 마음은 ${m[1]}.`));
    Object.values(TITLES).forEach((t) => out.push(t));
    return out;
  }
  /** 친구 목소리로 읽는 말: [친구, 글] */
  function palLines() {
    const out = [];
    PAL_IDS.forEach((f) => PLACES.filter((p) => ['pg', 'gym', 'arcade'].includes(p.id)).forEach((p) => p.games.filter((g) => NEW[g]).forEach((g) => out.push([f, inviteSay({ f, p: p.id, g })]))));
    return out;
  }
  function setup(a) { api = a; }
  function init(c) { C = c; }
  window.Places = { setup, init, cards, tap, played, openDiary, goPlace, invite, inviteText, inviteSay, parentHtml, weekHtml, bookText, bookOrder, weekDays, lines, palLines, PLACES, NEW, PAL_IDS, palName, face, topFriends, heartLv, gameInfo, placeOf, D: () => D() };
  (window.VillageExt = window.VillageExt || []).push({ key: 'places', init, parentHtml, lines });
})();
