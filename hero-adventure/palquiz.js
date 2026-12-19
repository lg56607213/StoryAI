/* 단짝 퀴즈 — 단짝과 놀아 주고 나면 가끔 단짝이 문제를 낸다(6~7세 수준). window.PalQuiz
   · 단짝 방(petroom.js)과 걸어 다니는 마을·집(buddy.js)의 '놀아 주기'가 끝날 때 PalQuiz.maybe(...) 를 부른다.
   · 가끔만: 놀이 끝에 40%, 하루 여섯 번까지, 한 번 낸 뒤 2분은 쉬고, 최근에 낸 문제는 다시 내지 않는다.
   · 틀려도 벌은 없다: 단짝이 힌트를 주고 다시 고른다. 두 번 틀리면 답을 반짝여 알려 준다. 별·코인은 주지 않는다(기존 보상 그대로).
   · 문제와 단짝이 하는 말은 단짝 목소리로 녹음한다 — palLines() 를 tools/dump_lines.js 가 읽어 간다(글을 고치면 다시 녹음).
   저장: 부르는 쪽이 넘겨준 store(단짝 기록 bd())의 qz = { d: 날짜, n: 오늘 낸 수, at: 마지막 때, recent: [문제 번호], ok: 맞힌 수, all: 낸 수 } */
(function () {
  'use strict';
  const $ = (q, r) => (r || document).querySelector(q);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CHANCE = 0.4, DAY_MAX = 6, REST_MS = 120000, RECENT = 14;
  // 문제: q 질문 · o 보기[그림, 글] (첫 번째가 정답 — 보여 줄 때 섞는다) · h 힌트
  const QS = [
    // 셈(10 안의 더하기·빼기·세기)
    { q: '사과가 두 개, 또 하나 더 생겼어. 모두 몇 개일까?', o: [['🍎', '세 개'], ['🍎', '두 개'], ['🍎', '네 개']], h: '두 개에 하나를 더하면? 손가락으로 세어 봐!' },
    { q: '사탕이 다섯 개 있었는데 두 개를 먹었어. 몇 개 남았을까?', o: [['🍬', '세 개'], ['🍬', '네 개'], ['🍬', '두 개']], h: '다섯에서 둘을 빼 봐. 손가락 다섯 개 중에 두 개를 접어 봐!' },
    { q: '내 다리는 두 개, 친구 다리도 두 개! 모두 몇 개일까?', o: [['🦵', '네 개'], ['🦵', '세 개'], ['🦵', '다섯 개']], h: '둘 더하기 둘이야. 하나, 둘, 셋…' },
    { q: '강아지 다리는 몇 개일까?', o: [['🐶', '네 개'], ['🐶', '두 개'], ['🐶', '여섯 개']], h: '앞다리 두 개, 뒷다리 두 개!' },
    { q: '거미 다리는 몇 개일까?', o: [['🕷️', '여덟 개'], ['🕷️', '네 개'], ['🕷️', '여섯 개']], h: '강아지 다리보다 두 배나 많아!' },
    { q: '손가락은 한 손에 몇 개일까?', o: [['🖐️', '다섯 개'], ['🖐️', '네 개'], ['🖐️', '열 개']], h: '한 손을 쫙 펴고 세어 봐!' },
    { q: '일, 이, 삼, 다음에 오는 숫자는 뭘까?', o: [['4️⃣', '사'], ['5️⃣', '오'], ['2️⃣', '이']], h: '일, 이, 삼, 그다음은?' },
    { q: '세 개와 다섯 개 중에 어느 쪽이 더 많을까?', o: [['🖐️', '다섯 개'], ['🤟', '세 개'], ['🟰', '똑같아']], h: '다섯은 셋보다 뒤에 세는 수야.' },
    { q: '쿠키 네 개를 친구랑 똑같이 나누면 한 사람에 몇 개일까?', o: [['🍪', '두 개'], ['🍪', '한 개'], ['🍪', '세 개']], h: '하나씩 번갈아 나눠 봐. 너 하나, 나 하나…' },
    { q: '자동차 바퀴는 몇 개일까?', o: [['🚗', '네 개'], ['🚗', '두 개'], ['🚗', '세 개']], h: '앞에 두 개, 뒤에 두 개!' },
    // 한글·말
    { q: '"나비"는 어떤 글자로 시작할까?', o: [['🦋', '나'], ['🦋', '다'], ['🦋', '바']], h: '나, 비! 처음 소리를 잘 들어 봐.' },
    { q: '"기차"의 첫 글자는 뭘까?', o: [['🚂', '기'], ['🚂', '차'], ['🚂', '고']], h: '기, 차! 맨 앞 소리를 골라 봐.' },
    { q: '"사"로 시작하는 것은 뭘까?', o: [['🍎', '사과'], ['🐻', '곰'], ['🌙', '달']], h: '사아-과! 사로 시작하지?' },
    { q: '크다의 반대말은 뭘까?', o: [['🐜', '작다'], ['🐘', '무겁다'], ['🏃', '빠르다']], h: '코끼리는 크고, 개미는…?' },
    { q: '뜨겁다의 반대말은 뭘까?', o: [['🧊', '차갑다'], ['🔥', '맵다'], ['☀️', '밝다']], h: '얼음을 만지면 어떤 느낌이야?' },
    { q: '낮의 반대말은 뭘까?', o: [['🌙', '밤'], ['☀️', '해'], ['🌤️', '아침']], h: '해가 지면 찾아오는 때야.' },
    { q: '"고마워"라는 말은 언제 할까?', o: [['🎁', '선물을 받았을 때'], ['😠', '화가 났을 때'], ['😴', '잠잘 때']], h: '친구가 나에게 좋은 걸 해 줬을 때 하는 말이야.' },
    { q: '친구와 부딪혔을 때는 뭐라고 할까?', o: [['🙏', '미안해'], ['👋', '안녕'], ['😋', '맛있다']], h: '내가 실수했을 때 하는 고운 말이야.' },
    // 색·모양
    { q: '바나나는 무슨 색일까?', o: [['💛', '노란색'], ['💙', '파란색'], ['💜', '보라색']], h: '잘 익은 바나나를 떠올려 봐!' },
    { q: '하늘은 무슨 색일까?', o: [['💙', '파란색'], ['❤️', '빨간색'], ['💚', '초록색']], h: '맑은 날 위를 올려다봐!' },
    { q: '빨간색과 노란색을 섞으면 무슨 색이 될까?', o: [['🧡', '주황색'], ['💚', '초록색'], ['🖤', '검은색']], h: '귤 같은 색이 돼!' },
    { q: '세모는 꼭짓점이 몇 개일까?', o: [['🔺', '세 개'], ['🔺', '네 개'], ['🔺', '두 개']], h: '세모, 이름에 숫자가 숨어 있어!' },
    { q: '바퀴처럼 동글동글한 모양은 뭘까?', o: [['🟡', '동그라미'], ['🟦', '네모'], ['🔺', '세모']], h: '굴러가는 모양이야!' },
    { q: '창문이나 책은 어떤 모양일까?', o: [['🟦', '네모'], ['🟡', '동그라미'], ['⭐', '별']], h: '모서리가 네 개 있어!' },
    // 동물·자연
    { q: '"음매" 하고 우는 동물은 누구일까?', o: [['🐮', '소'], ['🐱', '고양이'], ['🐷', '돼지']], h: '우유를 주는 동물이야.' },
    { q: '"꿀꿀" 하고 우는 동물은 누구일까?', o: [['🐷', '돼지'], ['🐶', '강아지'], ['🐔', '닭']], h: '코가 동그랗고 분홍색이야.' },
    { q: '알을 낳는 동물은 누구일까?', o: [['🐔', '닭'], ['🐶', '강아지'], ['🐮', '소']], h: '아침마다 꼬끼오 하고 울어!' },
    { q: '바다에 사는 동물은 누구일까?', o: [['🐬', '돌고래'], ['🐰', '토끼'], ['🐿️', '다람쥐']], h: '헤엄을 아주 잘 쳐!' },
    { q: '하늘을 날 수 있는 동물은 누구일까?', o: [['🐦', '새'], ['🐢', '거북이'], ['🐟', '물고기']], h: '날개가 있는 친구야!' },
    { q: '토끼가 좋아하는 먹이는 뭘까?', o: [['🥕', '당근'], ['🍖', '고기'], ['🐟', '생선']], h: '주황색이고 길쭉한 채소야.' },
    { q: '애벌레가 자라면 무엇이 될까?', o: [['🦋', '나비'], ['🐸', '개구리'], ['🐝', '벌']], h: '예쁜 날개가 생겨!' },
    { q: '올챙이가 자라면 무엇이 될까?', o: [['🐸', '개구리'], ['🐟', '물고기'], ['🦆', '오리']], h: '개굴개굴 우는 친구야.' },
    { q: '눈이 펑펑 오는 계절은 언제일까?', o: [['⛄', '겨울'], ['🌸', '봄'], ['🏖️', '여름']], h: '눈사람을 만들 수 있는 때야!' },
    { q: '꽃이 활짝 피는 계절은 언제일까?', o: [['🌸', '봄'], ['🍂', '가을'], ['⛄', '겨울']], h: '겨울이 지나고 따뜻해지면 와!' },
    { q: '비가 그치고 하늘에 생기는 일곱 색깔은 뭘까?', o: [['🌈', '무지개'], ['☁️', '구름'], ['⭐', '별']], h: '빨주노초파남보!' },
    // 생활·안전
    { q: '밥 먹기 전에는 무엇을 할까?', o: [['🧼', '손 씻기'], ['📺', '텔레비전 보기'], ['😴', '낮잠 자기']], h: '손에 있는 세균을 없애야 해!' },
    { q: '자기 전에 꼭 하는 것은 뭘까?', o: [['🪥', '양치하기'], ['🍭', '사탕 먹기'], ['🏃', '달리기']], h: '이를 깨끗하게 해야 튼튼해!' },
    { q: '횡단보도는 신호등이 무슨 색일 때 건널까?', o: [['🟢', '초록불'], ['🔴', '빨간불'], ['🟡', '노란불']], h: '초록 사람이 걸어가는 그림이 보일 때야.' },
    { q: '모르는 사람이 같이 가자고 하면 어떻게 할까?', o: [['🙅', '싫어요 하고 어른께 말해요'], ['🚶', '따라가요'], ['🍬', '사탕을 받아요']], h: '모르는 사람은 따라가지 않아. 꼭 엄마 아빠께 말해!' },
    { q: '차에 타면 제일 먼저 무엇을 할까?', o: [['🪢', '안전띠 매기'], ['🎵', '노래 부르기'], ['🪟', '창문 열기']], h: '꽉 잡아 주는 띠가 있지?' },
    { q: '불이 나면 어떻게 할까?', o: [['🧯', '코와 입을 막고 밖으로 나가요'], ['🛏️', '침대 밑에 숨어요'], ['🎒', '장난감부터 챙겨요']], h: '연기를 마시지 않게, 얼른 밖으로!' },
    { q: '이를 튼튼하게 하는 음식은 뭘까?', o: [['🥛', '우유'], ['🍭', '사탕'], ['🥤', '탄산음료']], h: '하얀 음료야. 뼈도 튼튼해져!' },
    { q: '하루 중 해가 뜨는 때는 언제일까?', o: [['🌅', '아침'], ['🌙', '밤'], ['🌆', '저녁']], h: '일어나서 세수하는 때야!' },
    { q: '아플 때는 어디에 갈까?', o: [['🏥', '병원'], ['🏪', '가게'], ['🛝', '놀이터']], h: '의사 선생님이 계신 곳이야.' },
  ];
  const RIGHT = ['맞았어! 정말 똑똑하다!', '딩동댕! 최고야!', '우와, 다 알고 있었구나!', '정답! 나랑 또 하자!'];
  const WRONG = '음, 다시 생각해 볼까? 힌트 줄게!';
  const SHOW = '정답은 반짝이는 거야! 다음엔 꼭 맞힐 수 있어!';
  const ASK = ['우리 퀴즈 놀이 할래? 내가 문제 낼게!', '헤헤, 문제 하나 낼게! 맞혀 봐!', '갑자기 퀴즈! 준비됐어?'];
  const today = () => { const d = new Date(Date.now() + 9 * 3600000); return d.toISOString().slice(0, 10); };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /** 이번 놀이 끝에 퀴즈를 낼까? 내면 끝날 때까지 기다리는 Promise(true), 안 내면 바로 false.
   *  o: { store, persist(), speak(text), sfx(name), src(단짝 그림), name, force } */
  function maybe(o) {
    const s = o.store; if (!s) return Promise.resolve(false);
    const q = s.qz && s.qz.d === today() ? s.qz : (s.qz = Object.assign({ ok: 0, all: 0, recent: [] }, s.qz || {}, { d: today(), n: 0 }));
    if (!o.force && (q.n >= DAY_MAX || Date.now() - (q.at || 0) < REST_MS || Math.random() > CHANCE)) return Promise.resolve(false);
    const pool = QS.map((x, i) => i).filter((i) => !(q.recent || []).includes(i));
    const qi = pick(pool.length ? pool : QS.map((x, i) => i));
    q.n++; q.at = Date.now(); q.all = (q.all || 0) + 1; q.recent = (q.recent || []).concat(qi).slice(-RECENT);
    if (o.persist) o.persist();
    return show(QS[qi], o).then((ok) => { if (ok) q.ok = (q.ok || 0) + 1; if (o.persist) o.persist(); return true; });
  }
  function show(item, o) {
    return new Promise((done) => {
      const el = document.createElement('div');
      el.className = 'pq';
      const opts = shuffle(item.o.map((x, i) => ({ e: x[0], t: x[1], ok: i === 0 })));
      const intro = pick(ASK);
      el.innerHTML = `<div class="pq-card" role="dialog" aria-label="단짝 퀴즈">
        <div class="pq-top">${o.src ? `<img class="pq-pal" src="${esc(o.src)}" alt="" draggable="false">` : '<span class="pq-pal">🐾</span>'}<div class="pq-bub"><small>${esc(o.name || '단짝')}의 퀴즈</small><p class="pq-q">${esc(item.q)}</p></div></div>
        <div class="pq-opts">${opts.map((x, i) => `<button class="pq-opt" data-i="${i}"><i>${x.e}</i><b>${esc(x.t)}</b></button>`).join('')}</div>
        <p class="pq-hint" hidden></p>
        <button class="pq-skip">다음에 할래</button></div>`;
      document.body.appendChild(el);
      const say = (t) => { if (o.speak) o.speak(t); };
      const sfx = (n) => { if (o.sfx) o.sfx(n); };
      say(intro);
      setTimeout(() => { if (el.isConnected) say(item.q); }, 2300);
      let miss = 0, over = false;
      const close = (ok) => { if (over) return; over = true; el.classList.add('out'); setTimeout(() => el.remove(), 260); done(ok); };
      el.addEventListener('click', (e) => {
        if (over) return;
        if (e.target.closest('.pq-skip')) { sfx('tap'); return close(false); }
        const b = e.target.closest('.pq-opt'); if (!b || b.disabled) return;
        const x = opts[+b.dataset.i];
        if (x.ok) {
          b.classList.add('right'); sfx('fanfare');
          const t = pick(RIGHT); $('.pq-q', el).textContent = t; say(t);
          el.querySelectorAll('.pq-opt').forEach((y) => { y.disabled = true; });
          return setTimeout(() => close(miss === 0), 2200);
        }
        miss++; b.classList.add('wrong'); b.disabled = true; sfx('nope');
        const h = $('.pq-hint', el);
        if (miss === 1) { h.hidden = false; h.textContent = `💡 ${item.h}`; say(`${WRONG} ${item.h}`); }
        else { const r = opts.findIndex((y) => y.ok); el.querySelector(`.pq-opt[data-i="${r}"]`).classList.add('glow'); h.textContent = `💡 ${SHOW}`; say(SHOW); }
      });
    });
  }
  /** 단짝 목소리로 녹음할 말: [단짝, 글] */
  function palLines(kinds) {
    const out = [];
    (kinds || ['byeol', 'buri', 'kkamnyang', 'pado', 'choco']).forEach((p) => {
      QS.forEach((x) => { out.push([p, x.q], [p, `${WRONG} ${x.h}`]); });
      RIGHT.concat(ASK, [SHOW]).forEach((t) => out.push([p, t]));
    });
    return out;
  }
  window.PalQuiz = { maybe, palLines, QS, _show: show };
})();
