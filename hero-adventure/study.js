/* 한글 (예전 이름: 기초 공부) — 글자를 처음 배우는 아이(4~5살)가 낱자부터 차례로 따라 쓴다.
   자음 · 모음 · 기초 한글(가나다라 · 갸냐댜랴 …) · 기초 단어 · 받침 단어 · 심화 단어(쌍자음·겹모음·겹받침). 알파벳은 영어 쪽.
   고르는 화면(#study)과 쓰는 화면(#swrite)이 있고, 하나를 다 쓰면 소리 내어 읽어 주고 별을 하나 준다.
   말은 모두 성우 녹음(밝은 친구 목소리 'study')으로 — 낱자 소리(sounds)와 반가운 인사·칭찬(lines) → tools/dump_lines.js. 알파벳은 영어 원어민 녹음. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  let api = null; // game.js 가 넘겨주는 것: save(), persist(), hush(), S, FX, confetti, go, pen(), today()
  const S = () => api.S, FX = () => api.FX;

  // ── 배울 것 ───────────────────────────────────────────────
  const JAUM = [['ㄱ', '기역'], ['ㄴ', '니은'], ['ㄷ', '디귿'], ['ㄹ', '리을'], ['ㅁ', '미음'], ['ㅂ', '비읍'], ['ㅅ', '시옷'], ['ㅇ', '이응'], ['ㅈ', '지읒'], ['ㅊ', '치읓'], ['ㅋ', '키읔'], ['ㅌ', '티읕'], ['ㅍ', '피읖'], ['ㅎ', '히읗']];
  const MOUM = [['ㅏ', '아'], ['ㅑ', '야'], ['ㅓ', '어'], ['ㅕ', '여'], ['ㅗ', '오'], ['ㅛ', '요'], ['ㅜ', '우'], ['ㅠ', '유'], ['ㅡ', '으'], ['ㅣ', '이']];
  // 받침 없는 쉬운 낱말 — 가, 나, 다 … 로 시작하는 것끼리
  const WORDS = [
    ['가', '가위 ✂️', '가지 🍆', '가수 🎤'],
    ['나', '나비 🦋', '나무 🌳', '나사 🔩'],
    ['다', '다리 🌉', '다트 🎯', '다이아 💎'],
    ['라', '라디오 📻', '라마 🦙', '라테 ☕'],
    ['마', '마스크 😷', '마이크 🎙️', '마트 🛒'],
    ['바', '바지 👖', '바다 🌊', '바나나 🍌'],
    ['사', '사자 🦁', '사과 🍎', '사다리 🪜'],
    ['아', '아기 👶', '아빠 👨', '아파트 🏢'],
    ['자', '자 📏', '자라 🐢', '자리 💺'],
    ['차', '차 🚗', '차표 🎫', '차도 🛣️'],
    ['카', '카메라 📷', '카드 💳', '카레 🍛'],
    ['타', '타워 🗼', '타코 🌮', '타이 👔'],
    ['파', '파티 🎉', '파이 🥧', '파스타 🍝'],
    ['하', '하마 🦛', '하트 ❤️', '하나 ☝️'],
  ];
  // 받침 있는 낱말 — 받침끼리
  const BATCHIM = [
    ['ㄱ', '국 🍲', '책 📖', '약 💊', '수박 🍉'],
    ['ㄴ', '눈 ⛄', '산 ⛰️', '문 🚪', '우산 ☂️'],
    ['ㄹ', '물 💧', '달 🌙', '별 ⭐', '발 🦶'],
    ['ㅁ', '곰 🐻', '밤 🌰', '섬 🏝️', '엄마 👩'],
    ['ㅂ', '밥 🍚', '집 🏠', '입 👄', '컵 🥛'],
    ['ㅅ', '옷 👕', '붓 🖌️', '버섯 🍄', '로봇 🤖'],
    ['ㅇ', '공 ⚽', '빵 🍞', '종 🔔', '강아지 🐶'],
  ];

  // 심화 단어 — 쌍자음(ㄲㄸㅃㅆㅉ) · 겹모음(ㅐㅔㅘㅝㅚㅟㅢ) · 쌍받침 · 겹받침(ㄺㄳㄵㄼㅄㄻㅀ)이 들어간 어려운 낱말
  const DEEP = [
    ['ㄲ', '꼬리 🦊', '꽃 🌸', '까치 🐦', '토끼 🐰'],
    ['ㄸ', '딸기 🍓', '뚜벅이 🚶', '떡 🍡', '땅콩 🥜'],
    ['ㅃ', '빨대 🥤', '뽀뽀 😘', '뿔 🦏', '뼈 🦴'],
    ['ㅆ', '쌀 🌾', '씨앗 🌱', '썰매 🛷', '쑥 🌿'],
    ['ㅉ', '짜장면 🍜', '찌개 🍲', '쪽지 📝', '팔찌 📿'],
    ['ㅐㅔ', '개 🐕', '게 🦀', '배 🍐', '세모 🔺'],
    ['ㅘㅝ', '과자 🍪', '화가 🎨', '원숭이 🐒', '병원 🏥'],
    ['ㅚㅟㅢ', '외계인 👽', '귀 👂', '쥐 🐭', '의자 🪑'],
    ['ㄲ받침', '낚시 🎣', '볶음밥 🍳', '닦기 🧽', '밖 🏞️'],
    ['ㄺ', '닭 🐔', '흙 🪴', '칡나무 🌳', '산기슭 ⛰️'],
    ['겹받침', '값 🏷️', '여덟 8️⃣', '앉기 🧘', '옮기기 📦', '끓이기 ♨️'],
  ];

  const syl = (ch) => ({ ch, as: 'syl', say: ch });
  const wordItem = (pre, t) => {
    const [w, pic] = t.split(' ');
    return { key: `${pre}:${w}`, label: w, pic, word: true, say: w, units: [...w].map(syl) };
  };
  const KINDS = {
    jaum: {
      name: '자음', icon: 'ㄱ', color: '#ff8a5c', desc: 'ㄱ ㄴ ㄷ 부터 차근차근', cols: 7,
      groups: [{ items: JAUM.map(([ch, name]) => ({ key: `c:${ch}`, label: ch, sub: name, say: name, units: [{ ch, as: 'jamo', say: name }] })) }],
    },
    moum: {
      name: '모음', icon: 'ㅏ', color: '#38b6e8', desc: 'ㅏ ㅑ ㅓ ㅕ 소리 내며', cols: 5,
      groups: [{ items: MOUM.map(([ch, name]) => ({ key: `v:${ch}`, label: ch, sub: name, say: name, units: [{ ch, as: 'jamo', say: name }] })) }],
    },
    abc: {
      name: '알파벳', icon: 'A', color: '#8a6fe8', desc: 'A B C 큰 글자 작은 글자', cols: 7, en: true,
      groups: [{
        items: [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((ch) => ({
          key: `a:${ch}`, label: `${ch}${ch.toLowerCase()}`, say: ch, lang: 'en-US',
          units: [{ ch, as: 'upper', say: ch, lang: 'en-US' }, { ch: ch.toLowerCase(), as: 'lower', say: ch, lang: 'en-US' }],
        })),
      }],
    },
    gana: {
      name: '기초 한글', icon: '가', color: '#3fbf8f', desc: '가 나 다 라 … 갸 냐 댜 랴 …', cols: 7,
      // 모음 하나에 자음을 차례로: 가 나 다 라 … 하 → 갸 냐 댜 랴 … 햐 → 거 너 더 러 …  (기록 key 는 글자 그대로라 예전에 쓴 글자도 남는다)
      groups: MOUM.map(([v]) => {
        const row = JAUM.map(([c]) => String.fromCharCode(0xac00 + window.HANGUL.CHO.indexOf(c) * 588 + window.HANGUL.JUNG.indexOf(v) * 28));
        return { tab: row[0], items: row.map((ch) => ({ key: `s:${ch}`, label: ch, say: ch, units: [syl(ch)] })) };
      }),
    },
    word: {
      name: '기초 단어', icon: '🦋', color: '#ff6fa5', desc: '가위, 나비 같은 쉬운 낱말', cols: 3,
      groups: WORDS.map(([tab, ...ws]) => ({ tab, items: ws.map((t) => wordItem('w', t)) })),
    },
    batchim: {
      name: '받침 단어', icon: '곰', color: '#f0a020', desc: '국, 곰처럼 받침 있는 낱말', cols: 4,
      groups: BATCHIM.map(([tab, ...ws]) => ({ tab, items: ws.map((t) => wordItem('b', t)) })),
    },
    deep: {
      name: '심화 단어', icon: '닭', color: '#e0669a', desc: '꼬리, 칡나무처럼 어려운 낱말', cols: 4,
      groups: DEEP.map(([tab, ...ws]) => ({ tab, items: ws.map((t) => wordItem('d', t)) })),
    },
  };
  const ORDER = ['jaum', 'moum', 'gana', 'word', 'batchim', 'deep']; // 알파벳(abc)은 대기실의 영어 쪽으로 옮겼다 — 쓴 기록(done 의 a:글자)과 별 기록은 그대로 함께 쓴다
  const TILE = ['#ff8a5c', '#f0a020', '#3fbf8f', '#38b6e8', '#8a6fe8', '#ff6fa5', '#e0669a'];

  // ── 진행 ──────────────────────────────────────────────────
  // save.study = { done: { 글자: 쓴 횟수 }, day, got: { 오늘 별을 받은 글자 }, seen }
  function state() {
    const sv = api.save();
    if (!sv.study || typeof sv.study !== 'object') sv.study = {};
    if (!sv.study.done) sv.study.done = {};
    if (!sv.study.got) sv.study.got = {};
    return sv.study;
  }
  const isDone = (it) => !!state().done[it.key];
  const itemsOf = (kind) => KINDS[kind].groups.flatMap((g) => g.items);
  function progress(kind) {
    const all = itemsOf(kind);
    return { done: all.filter(isDone).length, total: all.length };
  }
  /** 하나를 다 썼다. 별은 같은 글자에 하루 한 번만 준다(쉬운 글자 하나만 되풀이해 별을 모으지 못하게). */
  function reward(it) {
    const st = state(), day = api.today();
    if (st.day !== day) { st.day = day; st.got = {}; }
    st.done[it.key] = (st.done[it.key] || 0) + 1;
    const first = !st.got[it.key];
    if (first) { st.got[it.key] = 1; api.save().stars += 1; }
    api.persist();
    return first;
  }

  // ── 목소리 ────────────────────────────────────────────────
  // 친구가 옆에서 말하듯 — 딱딱하게 낱자만 읽지 않고 "기역! 기역을 같이 써 볼까?" 처럼 반갑게 부르고, 다 쓰면 신나게 칭찬한다
  const PRAISE = ['우와, 잘 썼다!', '멋지다! 진짜 잘 썼어!', '와아, 최고야!', '짝짝짝! 잘했어!', '예쁘게 잘 썼네!', '대단해! 손이 척척이야!'];
  const DONE_SAYS = ['우와! 끝까지 다 썼어! 정말 멋져!', '다 해냈다! 너무너무 잘했어!'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const josa = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? '을' : '를'; };
  /** 글자를 쓰기 시작할 때 하는 말 */
  const hello = (k, it) => {
    if (it.lang) return it.say;
    const w = it.say;
    if (k === KINDS.gana || k === KINDS.moum) return `${w}! ${w}${josa(w)} 써 보자!`;
    return `${w}! ${w}${josa(w)} 같이 써 볼까?`;
  };
  const say = (text, lang = 'ko-KR') => api.speak([text], { lang, rate: 0.75 });
  const sayAll = (list) => api.speak(list, { lang: 'ko-KR', rate: 0.8 });
  /** 기초 공부에서 한 글자씩 읽어 주는 소리(모음 이름 · 기초 한글 글자 · 낱말의 글자 하나하나) — 성우 녹음 목록(tools/dump_lines.js)으로 보낸다. 녹음이 있으면 기기 음성 대신 녹음을 튼다 */
  const sounds = () => { const out = new Set(); Object.values(KINDS).forEach((k) => { if (k.en) return; k.groups.forEach((g) => g.items.forEach((it) => { if (!it.lang) { out.add(it.say); it.units.forEach((u) => out.add(u.say)); } })); }); return [...out].filter(Boolean); };
  /** 성우가 읽을 말 — 반가운 인사와 칭찬 */
  const lines = () => { const out = new Set([...PRAISE, ...DONE_SAYS]); Object.values(KINDS).forEach((k) => { if (k.en) return; k.groups.forEach((g) => g.items.forEach((it) => out.add(hello(k, it)))); }); return [...out]; };

  // ── 대기실 카드 ───────────────────────────────────────────
  function cards() {
    return ORDER.map((id) => {
      const k = KINDS[id], pr = progress(id);
      return `<button class="mode-card study-card" data-study="${id}" style="--mc:${k.color}">
        <span class="mc-icon${k.en ? ' en' : ''}">${k.icon}</span>
        <b>${k.name}</b><small>${k.desc}</small>
        <span class="mc-prog"><i style="width:${(pr.done / pr.total) * 100}%"></i></span>
        <em>⭐ ${pr.done}/${pr.total}</em>
      </button>`;
    }).join(''); // 알파벳은 영어 쪽에서 한다
  }
  const summary = () => ORDER.map((id) => { const pr = progress(id); return `${KINDS[id].name} ${pr.done}/${pr.total}`; }).join(' · ');

  // ── 고르는 화면 ───────────────────────────────────────────
  let cur = { kind: 'jaum', group: 0, idx: 0, unit: 0 };
  const kind = () => KINDS[cur.kind];
  const list = () => kind().groups[cur.group].items;
  const item = () => list()[cur.idx];

  function open(id) {
    if (!KINDS[id]) return;
    const st = state();
    if (!st.seen) { st.seen = 1; api.persist(); }
    // 하던 데서 잇는다: 아직 다 못 쓴 첫 묶음
    const g = KINDS[id].groups.findIndex((gr) => !gr.items.every(isDone));
    cur = { kind: id, group: Math.max(0, g), idx: 0, unit: 0 };
    api.go('study');
  }
  function enter() {
    const k = kind(), g = k.groups[cur.group];
    $('#study').style.setProperty('--kc', k.color);
    $('#studyTitle').textContent = k.name;
    $('#studyStars').textContent = api.stars();
    const tabs = $('#studyTabs');
    tabs.hidden = k.groups.length < 2;
    tabs.style.setProperty('--n', k.groups.length);
    tabs.innerHTML = k.groups.map((gr, i) => `<button class="study-tab${i === cur.group ? ' on' : ''}${gr.items.every(isDone) ? ' full' : ''}${(gr.tab || '').length > 1 ? ' long' : ''}" data-g="${i}">${gr.tab || gr.name || ''}</button>`).join('');
    const grid = $('#studyGrid');
    grid.className = `study-grid${g.items[0].pic ? ' words' : ''}${k.en ? ' en' : ''}`;
    grid.style.setProperty('--cols', k.cols);
    grid.style.setProperty('--rows', Math.ceil(g.items.length / k.cols));
    // 세로로 긴 화면에서는 칸 수를 줄여 글씨를 키운다
    const pcols = g.items[0].pic ? 2 : Math.min(k.cols, 4);
    grid.style.setProperty('--pcols', pcols);
    grid.style.setProperty('--prows', Math.ceil(g.items.length / pcols));
    grid.innerHTML = g.items.map((it, i) => `<button class="study-tile${isDone(it) ? ' done' : ''}" data-i="${i}" style="--tc:${TILE[i % TILE.length]}" aria-label="${it.say}">
        ${it.pic ? `<span class="st-pic">${it.pic}</span>` : ''}<b>${it.label}</b>${isDone(it) ? '<i class="st-star">⭐</i>' : ''}
      </button>`).join('');
  }

  // ── 쓰는 화면 ─────────────────────────────────────────────
  let tracer = null, run = 0;
  const later = (ms, fn) => { const r = run; setTimeout(() => { if (r === run) fn(); }, ms); };
  function stop() {
    run++;
    if (tracer) tracer.stop();
  }
  function strokesOf(u) {
    if (u.as === 'jamo') return window.HANGUL.jamo(u.ch);
    if (u.as === 'upper') return window.LATIN.upper(u.ch);
    if (u.as === 'lower') return window.LATIN.compose(u.ch);
    return window.HANGUL.compose(u.ch);
  }
  function widthOf(u) {
    if (u.as === 'jamo') return 10;
    if (u.as !== 'syl') return 9;
    return (u.ch.charCodeAt(0) - 0xac00) % 28 ? 6.5 : 10;
  }

  /** 쓰는 화면에 들어왔다 — 고른 것부터 시작한다 */
  function write() {
    stop();
    $('#swrite').style.setProperty('--kc', kind().color);
    startItem();
  }
  function startItem() {
    const it = item(), k = kind();
    cur.unit = 0;
    $('#swStars').textContent = api.stars();
    $('#swPic').textContent = it.pic || it.label;
    $('#swPic').className = `sw-pic${it.pic ? ' em' : ''}${k.en ? ' en' : ''}`;
    $('#swLabel').textContent = it.pic ? it.label : (it.sub || '');
    $('#swSlots').innerHTML = it.units.length > 1 ? it.units.map((u) => `<i class="${k.en ? 'en' : ''}">${u.ch}</i>`).join('') : '';
    $('#swDots').innerHTML = list().map((x, i) => `<i class="${i === cur.idx ? 'now' : isDone(x) ? 'ok' : ''}"></i>`).join('');
    startUnit();
    later(350, () => (it.lang ? say(it.say, it.lang) : sayAll([hello(k, it)])));
  }
  function startUnit() {
    const u = item().units[cur.unit];
    const board = $('#studyBoard');
    board.classList.remove('win');
    [...$('#swSlots').children].forEach((el, i) => { el.className = `${kind().en ? 'en ' : ''}${i < cur.unit ? 'ok' : i === cur.unit ? 'on' : ''}`; });
    tracer.start(strokesOf(u), { color: kind().color, width: widthOf(u), pen: api.pen(), onStroke: () => S().sfx('stroke'), onDone: unitDone });
  }
  function unitDone() {
    const it = item(), u = it.units[cur.unit], last = cur.unit === it.units.length - 1;
    const board = $('#studyBoard');
    S().sfx('letter');
    board.classList.add('win');
    FX().burstAt(board, { n: 12, spread: 150 });
    if (!last || it.lang) say(u.say, u.lang);
    else if (!(it.word && it.units.length > 1)) sayAll([u.say, pick(PRAISE)]); // 한 글자짜리: 소리 + 칭찬
    else say(u.say);
    const slot = $('#swSlots').children[cur.unit];
    if (slot) slot.className = `${kind().en ? 'en ' : ''}ok`;
    if (!last) { later(1000, () => { cur.unit++; startUnit(); }); return; }
    // 낱말은 글자를 다 쓰고 나서 한 번 더 통째로 읽어 준다
    const whole = it.word && it.units.length > 1;
    if (whole) later(900, () => sayAll([it.say, pick(PRAISE)]));
    const dot = $('#swDots').children[cur.idx];
    if (dot) dot.className = 'ok';
    if (reward(it)) {
      FX().starsTo(board, $('#swrite .star-pill'), 1, () => S().sfx('coin')).then(() => { $('#swStars').textContent = api.stars(); });
    } else FX().floatAt(board, '참 잘했어요!', 'praise');
    later(whole ? 3200 : 2600, nextItem);
  }
  function nextItem() {
    if (cur.idx < list().length - 1) { cur.idx++; startItem(); return; }
    // 한 묶음을 끝까지 썼다 → 칭찬하고 고르는 화면으로
    S().sfx('win'); api.confetti(30);
    sayAll([pick(DONE_SAYS)]);
    later(2600, () => api.go('study'));
  }

  function init(a) {
    api = a;
    tracer = window.createTracer($('#studyBoard'), $('#measurePath'));
    $('#studyTabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-g]');
      if (!b) return;
      S().sfx('tap');
      cur.group = +b.dataset.g;
      enter();
      { const u0 = list()[0].units[0]; say(u0.say, u0.lang); } // 낱자 모양(ㄱ)이 아니라 읽는 소리(기역 · 가)로
    });
    $('#studyGrid').addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (!b) return;
      S().sfx('good');
      cur.idx = +b.dataset.i;
      api.go('swrite');
    });
    $('#swShow').addEventListener('click', () => { S().sfx('tap'); say(item().say, item().lang); });
    $('#swHear').addEventListener('click', () => { S().sfx('tap'); say(item().say, item().lang); });
    $('#swRedo').addEventListener('click', () => { S().sfx('tap'); run++; startUnit(); });
  }

  window.Study = { doneKey: (key) => !!state().done[key], rewardKey: (key) => reward({ key }), lines, sounds, init, open, enter, write, stop, cards, summary, progress, fresh: () => !state().seen, KINDS, get cur() { return cur; } };
})();
