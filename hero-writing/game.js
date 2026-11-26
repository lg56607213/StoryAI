/* 히어로 친구들 글자 쓰기 — 화면 전환 + 따라 쓰기 엔진 */
(() => {
  const { SETS, MASCOTS } = window;
  const $ = (s) => document.querySelector(s);

  // 따라 쓰기 판정(100x100 좌표 기준). 어린 손가락에 맞춰 넉넉하게.
  const TOL = 15;        // 손가락이 획에서 이만큼 벗어나도 인정
  const WINDOW = 20;     // 한 번에 앞으로 건너뛸 수 있는 최대 거리
  const END_SLACK = 4;   // 끝점에 이만큼 가까우면 획 완성
  const LIFT_SLACK = 12; // 손을 뗐을 때는 이만큼 남아도 완성
  const STROKE_W = 13;
  const PEN_R = 8;

  // ── 저장 ──────────────────────────────────────────────────
  const KEY = 'hero-writing-v1';
  let save = { done: {}, muted: false };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* 저장소 없음 */ }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 무시 */ } };
  const doneKey = (set, item) => set.id + ':' + item.ch;
  const doneCount = (set) => set.items.filter((it) => save.done[doneKey(set, it)]).length;

  // ── 소리 ──────────────────────────────────────────────────
  let ac = null;
  function tone(freq, dur, delay = 0, vol = 0.16) {
    if (save.muted) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime + delay;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'triangle';
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch (e) { /* 소리 없이 진행 */ }
  }
  const sfxStroke = () => { tone(660, 0.12); tone(880, 0.2, 0.09); };
  const sfxWin = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, i * 0.11, 0.18));

  const native = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()
    ? window.Capacitor : null;
  const nativeCall = (plugin, method, args) => native.nativePromise(plugin, method, args || {});
  let speakTurn = 0;
  async function speakNative(parts) {
    const turn = ++speakTurn;
    try {
      await nativeCall('TextToSpeech', 'stop');
      for (const [text, lang] of parts) {
        if (turn !== speakTurn || save.muted) return;
        await nativeCall('TextToSpeech', 'speak', { text, lang, rate: lang === 'ko-KR' ? 0.9 : 0.8, pitch: 1.25, volume: 1 });
      }
    } catch (e) { /* 음성 없이 진행 */ }
  }

  function speak(parts) {
    if (save.muted) return;
    if (native) { speakNative(parts); return; }
    if (!('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      parts.forEach(([text, lang]) => {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang;
        u.rate = lang === 'ko-KR' ? 0.9 : 0.8;
        u.pitch = 1.25;
        speechSynthesis.speak(u);
      });
    } catch (e) { /* 음성 없이 진행 */ }
  }
  const hush = () => {
    speakTurn++;
    if (native) { nativeCall('TextToSpeech', 'stop').catch(() => {}); return; }
    try { speechSynthesis.cancel(); } catch (e) { /* 무시 */ }
  };

  // ── 화면 전환 ─────────────────────────────────────────────
  let screen = 'home';
  function go(name) {
    screen = name;
    hush();
    document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.id === name));
    if (name === 'home') renderHome();
    if (name === 'pick') renderPick();
  }
  document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  function avatar(el, m) {
    const [cx, cy, r] = m.face;
    const k = 100 / (2 * r);
    el.innerHTML = `<img src="${m.img}" alt="${m.name}" style="width:${512 * k}%;left:${-(cx - r) * k}%;top:${-(cy - r) * k}%">`;
  }
  function theme(el, m) {
    el.style.setProperty('--c', m.color);
    el.style.setProperty('--soft', m.soft);
  }

  // ── 홈 ────────────────────────────────────────────────────
  let curSet = SETS[0];
  const groupAt = {}; // 세트별로 보고 있는 묶음(가 줄, 구 줄 …)
  function renderHome() {
    $('#starTotal').textContent = SETS.reduce((n, s) => n + doneCount(s), 0);
    const list = $('#setList');
    list.innerHTML = '';
    SETS.forEach((set) => {
      const m = MASCOTS[set.mascot];
      const b = document.createElement('button');
      b.className = 'set-card';
      theme(b, m);
      b.innerHTML = `
        <span class="pic" style="background-image:url(${m.img})"></span>
        <span class="txt">
          <span class="t">${set.title}</span>
          <span class="s">${set.sub}</span>
          <span class="w">${m.name}와 함께</span>
          <span class="p">⭐ ${doneCount(set)} / ${set.items.length}</span>
        </span>`;
      b.addEventListener('click', () => { curSet = set; go('pick'); });
      list.appendChild(b);
    });
  }

  // ── 글자 고르기 ───────────────────────────────────────────
  function renderPick() {
    const m = MASCOTS[curSet.mascot];
    theme($('#pick'), m);
    avatar($('#pickAvatar'), m);
    $('#pickTitle').textContent = curSet.sub;
    const tabs = $('#groupTabs');
    const groups = curSet.groups;
    tabs.hidden = !groups;
    tabs.innerHTML = '';
    let from = 0, to = curSet.items.length;
    if (groups) {
      const gi = Math.min(groupAt[curSet.id] || 0, groups.length - 1);
      from = groups[gi].start;
      to = from + groups[gi].count;
      groups.forEach((g, j) => {
        const t = document.createElement('button');
        const all = curSet.items.slice(g.start, g.start + g.count).every((it) => save.done[doneKey(curSet, it)]);
        t.className = 'tab' + (j === gi ? ' on' : '') + (all ? ' done' : '');
        t.textContent = g.label;
        t.setAttribute('aria-label', g.label + ' 줄');
        t.addEventListener('click', () => { groupAt[curSet.id] = j; renderPick(); });
        tabs.appendChild(t);
      });
      const on = tabs.querySelector('.on');
      if (on) tabs.scrollLeft = on.offsetLeft - tabs.clientWidth / 2 + on.offsetWidth / 2;
    }
    const grid = $('#letterGrid');
    grid.innerHTML = '';
    curSet.items.forEach((item, i) => {
      if (i < from || i >= to) return;
      const b = document.createElement('button');
      b.className = 'tile' + (save.done[doneKey(curSet, item)] ? ' done' : '');
      b.textContent = item.ch;
      b.setAttribute('aria-label', item.name);
      b.addEventListener('click', () => startLetter(i));
      grid.appendChild(b);
    });
  }

  // ── 획 좌표 뽑기 ──────────────────────────────────────────
  const measurePath = $('#measurePath');
  function sample(stroke) {
    const d = typeof stroke === 'string' ? stroke : stroke.d;
    const tf = stroke.tf;
    measurePath.setAttribute('d', d);
    const len = measurePath.getTotalLength();
    const n = Math.max(1, Math.round(len));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const q = measurePath.getPointAtLength((len * i) / n);
      pts.push(tf ? [q.x * tf[0] + tf[1], q.y * tf[2] + tf[3]] : [q.x, q.y]);
    }
    return pts;
  }
  function toD(pts, upto = pts.length - 1) {
    let s = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    if (upto < 1) return s + `L${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i <= upto; i++) s += `L${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}`;
    return s;
  }

  // ── 따라 쓰기 ─────────────────────────────────────────────
  const board = $('#board');
  const PRAISE = ['참 잘했어요!', '우와, 멋져요!', '최고예요!', '정말 대단해요!', '아주 잘 썼어요!'];
  const GUIDES = {
    cross: '<path d="M50 6V94M6 50H94" stroke-dasharray="2 3"/>',
    upper: '<path d="M8 15H92M8 85H92"/><path d="M8 50H92" stroke-dasharray="2 3"/>',
    lower: '<path d="M8 10H92M8 70H92"/><path d="M8 38H92M8 96H92" stroke-dasharray="2 3"/>',
  };
  let cur = null; // { idx, item, strokes, si, p, done, active, pid, idleSince }
  let els = {};

  function startLetter(idx) {
    const item = curSet.items[idx];
    const m = MASCOTS[curSet.mascot];
    if (curSet.groups) groupAt[curSet.id] = curSet.groups.findIndex((g) => idx >= g.start && idx < g.start + g.count);
    const play = $('#play');
    theme(play, m);
    go('play');

    const strokes = item.strokes.map(sample);
    cur = { idx, item, strokes, si: 0, p: 0, done: false, active: false, pid: null, idleSince: performance.now() - 900 };

    const [cx, cy, r] = m.face;
    const k = PEN_R / r;
    const sw = curSet.strokeWidth || STROKE_W;
    const line = `fill="none" stroke-linecap="round" stroke-linejoin="round"`;
    board.classList.remove('win');
    board.innerHTML = `
      <defs><clipPath id="penClip"><circle r="${PEN_R}"/></clipPath></defs>
      <g fill="none" stroke="#f1e7d2" stroke-width="0.7">${GUIDES[curSet.guide]}</g>
      <g class="ink">
        <g ${line} stroke="#e6dccb" stroke-width="${sw}">${strokes.map((p) => `<path d="${toD(p)}"/>`).join('')}</g>
        <g id="gDone" ${line} stroke="${m.color}" stroke-width="${sw}"></g>
        <path id="curProg" ${line} stroke="${m.color}" stroke-width="${sw}"/>
      </g>
      <path id="curDash" ${line} stroke="#fff" stroke-width="1.8" stroke-dasharray="0.1 4.5"/>
      <g id="chev" ${line} stroke="${m.color}" stroke-width="1.7"></g>
      <g id="gNums"></g>
      <text id="hint" font-size="12" text-anchor="middle" style="pointer-events:none" opacity="0">👆</text>
      <g id="pen" style="pointer-events:none">
        <g class="start-dot">
          <circle r="${PEN_R + 1.1}" fill="#fff"/>
          <g clip-path="url(#penClip)"><image href="${m.img}" x="${-cx * k}" y="${-cy * k}" width="${512 * k}" height="${512 * k}"/></g>
          <circle r="${PEN_R + 0.4}" fill="none" stroke="${m.color}" stroke-width="1.4"/>
        </g>
      </g>`;
    els = {
      done: board.querySelector('#gDone'), prog: board.querySelector('#curProg'),
      dash: board.querySelector('#curDash'), chev: board.querySelector('#chev'),
      nums: board.querySelector('#gNums'), hint: board.querySelector('#hint'),
      pen: board.querySelector('#pen'),
    };

    $('#strokeDots').innerHTML = strokes.map(() => '<i></i>').join('');
    avatar($('#buddy'), m);
    $('#buddy').classList.remove('happy');
    $('#actions').hidden = true;
    $('#bubble').innerHTML = `
      <span class="big">${item.ch}</span>
      <div>${item.name !== item.ch ? item.name : '따라 써 볼까?'}<small>${m.name}를 손가락으로 끌어 주세요</small></div>`;
    $('#btnNext').textContent = idx === curSet.items.length - 1 ? '끝! 🎉' : '다음 ▶';

    setupStroke();
    speak([[item.name, curSet.lang]]);
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function setupStroke() {
    const pts = cur.strokes[cur.si];
    cur.p = 0;
    els.dash.setAttribute('d', toD(pts));
    els.prog.setAttribute('d', '');

    // 방향 화살표
    const n = pts.length - 1;
    const at = [];
    if (n >= 16) for (let i = 11; i < n - 4; i += 14) at.push(i);
    else if (n >= 7) at.push(Math.round(n * 0.6));
    const dir = (i, j) => Math.atan2(pts[j][1] - pts[i][1], pts[j][0] - pts[i][0]);
    els.chev.innerHTML = at.map((i) => {
      const lo = Math.max(0, i - 3), hi = Math.min(n, i + 3);
      const turn = Math.abs(dir(lo, i) - dir(i, hi));
      if (Math.min(turn, 2 * Math.PI - turn) > 0.5) return ''; // 꺾이는 자리에는 화살표를 두지 않는다
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)];
      const deg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
      return `<path d="M-2.2 -2.7L1.7 0L-2.2 2.7" transform="translate(${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}) rotate(${deg.toFixed(0)})"/>`;
    }).join('');

    // 다음 획들의 시작점 번호
    const color = MASCOTS[curSet.mascot].color;
    els.nums.innerHTML = cur.strokes.map((s, j) => (j <= cur.si ? '' : `
      <circle cx="${s[0][0]}" cy="${s[0][1]}" r="4.3" fill="#fff" stroke="${color}" stroke-width="1"/>
      <text x="${s[0][0]}" y="${s[0][1] + 2}" font-size="5.6" text-anchor="middle" fill="${color}" style="pointer-events:none">${j + 1}</text>`)).join('');

    document.querySelectorAll('#strokeDots i').forEach((d, j) => d.classList.toggle('on', j < cur.si));
    movePen();
  }

  function movePen() {
    const q = cur.strokes[cur.si][cur.p];
    els.pen.setAttribute('transform', `translate(${q[0].toFixed(1)} ${q[1].toFixed(1)})`);
  }

  function boardPoint(e) {
    const r = board.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100];
  }

  function advance([x, y]) {
    if (!cur || cur.done) return;
    const pts = cur.strokes[cur.si];
    const last = pts.length - 1;
    const end = Math.min(last, cur.p + WINDOW);
    let best = -1, bd = TOL * TOL;
    for (let j = cur.p; j <= end; j++) {
      const dx = pts[j][0] - x, dy = pts[j][1] - y, d2 = dx * dx + dy * dy;
      if (d2 <= bd) { bd = d2; best = j; }
    }
    if (best < 0) return;
    if (best > cur.p) {
      cur.p = best;
      els.prog.setAttribute('d', toD(pts, cur.p));
      movePen();
    }
    if (cur.p >= last - END_SLACK) finishStroke();
  }

  function finishStroke() {
    const pts = cur.strokes[cur.si];
    els.done.insertAdjacentHTML('beforeend', `<path d="${toD(pts)}"/>`);
    cur.si++;
    cur.idleSince = performance.now();
    if (cur.si < cur.strokes.length) {
      sfxStroke();
      setupStroke();
    } else {
      finishLetter();
    }
  }

  function finishLetter() {
    const { item } = cur;
    const m = MASCOTS[curSet.mascot];
    cur.done = true;
    cur.active = false;
    save.done[doneKey(curSet, item)] = 1;
    persist();

    els.prog.setAttribute('d', '');
    els.dash.setAttribute('d', '');
    els.chev.innerHTML = '';
    els.nums.innerHTML = '';
    els.pen.style.display = 'none';
    els.hint.setAttribute('opacity', 0);
    document.querySelectorAll('#strokeDots i').forEach((d) => d.classList.add('on'));
    board.classList.add('win');

    const praise = PRAISE[Math.floor(Math.random() * PRAISE.length)];
    const en = curSet.lang === 'en-US';
    const at = en ? Math.max(0, item.word.toLowerCase().indexOf(item.ch.toLowerCase())) : 0;
    const w = item.word;
    $('#bubble').innerHTML = w ? `
      <span class="emoji">${item.emoji}</span>
      <div class="word">${w.slice(0, at)}<b>${w.slice(at, at + 1)}</b>${w.slice(at + 1)}<small>${praise}</small></div>` : `
      <span class="emoji">🌟</span>
      <div class="word"><b>${item.ch}</b><small>${praise}</small></div>`;
    $('#buddy').classList.add('happy');
    $('#actions').hidden = false;

    sfxWin();
    confetti();
    setTimeout(() => {
      if (cur && cur.item === item && cur.done) speak([[item.name, curSet.lang], ...(item.word ? [[item.word, curSet.lang]] : []), [praise, 'ko-KR']]);
    }, 550);
  }

  function confetti() {
    const box = $('#confetti');
    const bits = ['⭐', '🌟', '✨', '🎉', '💛', '🎈'];
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('span');
      s.textContent = bits[i % bits.length];
      s.style.left = Math.random() * 100 + 'vw';
      s.style.setProperty('--d', 1.6 + Math.random() * 1.6 + 's');
      s.style.setProperty('--x', Math.random() * 120 - 60 + 'px');
      s.style.setProperty('--r', Math.random() * 720 - 360 + 'deg');
      s.style.animationDelay = Math.random() * 0.4 + 's';
      box.appendChild(s);
      setTimeout(() => s.remove(), 4000);
    }
  }

  // 손가락 입력 — 브라우저가 스크롤·확대·길게 누르기로 가져가지 못하게 막는다
  ['touchstart', 'touchmove', 'gesturestart'].forEach((type) => {
    board.addEventListener(type, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  });
  board.addEventListener('pointerdown', (e) => {
    if (!cur || cur.done) return;
    e.preventDefault();
    cur.active = true;
    cur.pid = e.pointerId;
    try { board.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    advance(boardPoint(e));
  });
  board.addEventListener('pointermove', (e) => {
    if (!cur || !cur.active || e.pointerId !== cur.pid) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    (evs.length ? evs : [e]).forEach((ev) => advance(boardPoint(ev)));
  });
  const lift = (e) => {
    if (!cur || e.pointerId !== cur.pid || !cur.active) return;
    if (e.type === 'pointerup') advance(boardPoint(e));
    // 끝점 바로 앞에서 손을 떼도 다 쓴 것으로 인정
    if (!cur.done && cur.p > 0 && cur.p >= cur.strokes[cur.si].length - 1 - LIFT_SLACK) finishStroke();
    cur.active = false;
    cur.idleSince = performance.now();
  };
  board.addEventListener('pointerup', lift);
  board.addEventListener('pointercancel', lift);

  // 가만히 있으면 👆 가 길을 보여 준다
  let raf = 0, hintAt = 0, lastT = 0;
  function tick(t) {
    raf = 0;
    if (screen !== 'play' || !cur) return;
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0);
    lastT = t;
    const idle = !cur.done && !cur.active && t - cur.idleSince > 1800;
    if (idle) {
      const pts = cur.strokes[cur.si];
      const last = pts.length - 1;
      if (hintAt < cur.p || hintAt > last + 30) hintAt = cur.p; // 끝에서 잠깐 쉬고 다시
      hintAt += dt * 42;
      const q = pts[Math.min(last, Math.floor(hintAt))];
      els.hint.setAttribute('x', q[0].toFixed(1));
      els.hint.setAttribute('y', (q[1] + 11).toFixed(1));
      els.hint.setAttribute('opacity', 1);
    } else if (els.hint) {
      els.hint.setAttribute('opacity', 0);
      hintAt = -1;
    }
    raf = requestAnimationFrame(tick);
  }

  // 버튼
  $('#btnReset').addEventListener('click', () => cur && startLetter(cur.idx));
  $('#btnAgain').addEventListener('click', () => cur && startLetter(cur.idx));
  $('#btnNext').addEventListener('click', () => {
    if (!cur) return;
    if (cur.idx + 1 < curSet.items.length) startLetter(cur.idx + 1);
    else go('pick');
  });
  const soundBtn = $('#btnSound');
  const paintSound = () => { soundBtn.textContent = save.muted ? '🔇' : '🔊'; soundBtn.classList.toggle('off', save.muted); };
  soundBtn.addEventListener('click', () => {
    save.muted = !save.muted;
    persist();
    paintSound();
    if (save.muted) hush(); else tone(880, 0.12);
  });
  paintSound();

  if (native) {
    try {
      native.addListener('App', 'backButton', () => {
        if (screen === 'play') go('pick');
        else if (screen === 'pick') go('home');
        else nativeCall('App', 'exitApp').catch(() => {});
      });
    } catch (e) { /* 뒤로 가기 기본 동작 사용 */ }
  }

  // 테스트·디버깅용
  window.__game = { get cur() { return cur; }, advance, startLetter, go, SETS };

  renderHome();
})();
