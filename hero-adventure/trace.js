/* 따라 쓰기 판 — hero-writing 과 같은 판정 방식.
   손가락이 지금 획의 "다음 구간" 가까이에 있을 때만 진행한다.
   판은 100×100 이 기본. 낱말처럼 옆으로 긴 판은 opt.box [너비, 높이] 를 준다(svg 의 viewBox 와 같게).
   opt.back 은 십자 줄 대신 깔 바탕, opt.groups 는 획마다의 글자 번호(순서 숫자를 지금 글자에만, 글자마다 1부터 보여 준다). */
window.createTracer = function (board, measurePath) {
  const TOL = 15, WINDOW = 20, END_SLACK = 4, LIFT_SLACK = 12;
  let cur = null, raf = 0;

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

  function start(strokes, opt) {
    const pts = strokes.map(sample);
    const w = opt.width || 10;
    const line = `fill="none" stroke-linecap="round" stroke-linejoin="round"`;
    board.innerHTML = `
      ${opt.back || '<path d="M50 6V94M6 50H94" fill="none" stroke="#e9e1d2" stroke-width=".6" stroke-dasharray="2 3"/>'}
      <g class="t-ghost" ${line} stroke="#ebe2d2" stroke-width="${w}">${pts.map((p) => `<path d="${toD(p)}"/>`).join('')}</g>
      <g class="t-done" ${line} stroke="${opt.color}" stroke-width="${w}"></g>
      <path class="t-now" ${line} stroke="#d9cbb2" stroke-width="${w}"/>
      <path class="t-dash" ${line} stroke="#fff" stroke-width="1.3" stroke-dasharray="0.1 4.5"/>
      <path class="t-prog" ${line} stroke="${opt.color}" stroke-width="${w}"/>
      <g class="t-fx"></g>
      <g class="t-nums"></g>
      <text class="t-finger" font-size="13" text-anchor="middle" opacity="0">👆</text>
      <g class="t-pen">${opt.pen || ''}</g>`;
    const q = (s) => board.querySelector(s);
    cur = {
      pts, si: 0, p: 0, done: false, active: false, pid: null, idleSince: performance.now(), opt,
      els: { done: q('.t-done'), now: q('.t-now'), dash: q('.t-dash'), prog: q('.t-prog'), nums: q('.t-nums'), fx: q('.t-fx'), finger: q('.t-finger'), pen: q('.t-pen') },
    };
    setupStroke();
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function stop() { cur = null; }

  function setupStroke() {
    const pts = cur.pts[cur.si];
    cur.p = 0;
    cur.els.now.setAttribute('d', toD(pts));
    cur.els.dash.setAttribute('d', toD(pts));
    cur.els.prog.setAttribute('d', '');
    // 아직 남은 획의 시작점에 번호를 보여 준다
    const g = cur.opt.groups, no = (i) => (g ? i - g.indexOf(g[i]) : i) + 1;
    cur.els.nums.innerHTML = cur.pts.map((p, i) => (i <= cur.si || (g && g[i] !== g[cur.si]) ? '' :
      `<circle cx="${p[0][0].toFixed(1)}" cy="${p[0][1].toFixed(1)}" r="3.6" fill="#fff" stroke="#cdbfa6" stroke-width=".7"/>
       <text x="${p[0][0].toFixed(1)}" y="${(p[0][1] + 1.7).toFixed(1)}" font-size="4.8" text-anchor="middle" fill="#9b876f" font-family="Jua, sans-serif">${no(i)}</text>`)).join('');
    movePen();
  }
  function movePen() {
    const q = cur.pts[cur.si][cur.p];
    cur.els.pen.setAttribute('transform', `translate(${q[0].toFixed(1)} ${q[1].toFixed(1)})`);
  }
  // 펜이 지나간 자리에 반짝이를 떨군다
  let sparkAcc = 0;
  function sparkle(q, gained) {
    sparkAcc += gained;
    if (sparkAcc < 3) return;
    sparkAcc = 0;
    const colors = ['#ffd54a', '#ff8fb8', '#8fd8ff', '#b59bff', '#fff'];
    const c = colors[Math.floor(Math.random() * colors.length)];
    const x = (q[0] + (Math.random() - 0.5) * 6).toFixed(1), y = (q[1] + (Math.random() - 0.5) * 6).toFixed(1);
    const star = Math.random() < 0.4;
    const el = document.createElementNS('http://www.w3.org/2000/svg', star ? 'text' : 'circle');
    if (star) { el.setAttribute('x', x); el.setAttribute('y', y); el.setAttribute('font-size', '5'); el.setAttribute('text-anchor', 'middle'); el.setAttribute('fill', c); el.textContent = '✦'; }
    else { el.setAttribute('cx', x); el.setAttribute('cy', y); el.setAttribute('r', (0.8 + Math.random() * 1.4).toFixed(1)); el.setAttribute('fill', c); }
    el.setAttribute('class', 'spark');
    cur.els.fx.appendChild(el);
    setTimeout(() => el.remove(), 800);
    if (cur.opt.onProgress) cur.opt.onProgress(q);
  }

  function boardPoint(e) {
    const r = board.getBoundingClientRect(), [w, h] = (cur && cur.opt.box) || [100, 100];
    return [((e.clientX - r.left) / r.width) * w, ((e.clientY - r.top) / r.height) * h];
  }

  function advance([x, y]) {
    if (!cur || cur.done) return;
    const pts = cur.pts[cur.si];
    const last = pts.length - 1;
    const end = Math.min(last, cur.p + WINDOW);
    let best = -1, bd = TOL * TOL;
    for (let j = cur.p; j <= end; j++) {
      const dx = pts[j][0] - x, dy = pts[j][1] - y, d2 = dx * dx + dy * dy;
      if (d2 <= bd) { bd = d2; best = j; }
    }
    if (best < 0) return;
    if (best > cur.p) {
      const gained = best - cur.p;
      cur.p = best; cur.els.prog.setAttribute('d', toD(pts, cur.p)); movePen();
      sparkle(pts[cur.p], gained);
    }
    if (cur.p >= last - END_SLACK) finishStroke();
  }

  function finishStroke() {
    const pts = cur.pts[cur.si];
    cur.els.done.insertAdjacentHTML('beforeend', `<path d="${toD(pts)}"/>`);
    cur.si++;
    cur.idleSince = performance.now();
    if (cur.si < cur.pts.length) {
      if (cur.opt.onStroke) cur.opt.onStroke(cur.si);
      setupStroke();
    } else {
      cur.done = true;
      ['now', 'dash', 'prog'].forEach((k) => cur.els[k].setAttribute('d', ''));
      cur.els.pen.setAttribute('opacity', '0');
      cur.els.finger.setAttribute('opacity', '0');
      const cb = cur.opt.onDone;
      if (cb) cb();
    }
  }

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
    if (cur && !cur.done && cur.p > 0 && cur.p >= cur.pts[cur.si].length - 1 - LIFT_SLACK) finishStroke();
    if (cur) { cur.active = false; cur.idleSince = performance.now(); }
  };
  board.addEventListener('pointerup', lift);
  board.addEventListener('pointercancel', lift);
  ['touchstart', 'touchmove', 'gesturestart'].forEach((type) => {
    board.addEventListener(type, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  });

  // 가만히 있으면 👆 가 길을 보여 준다
  function tick(t) {
    raf = 0;
    if (!cur) return;
    if (!cur.done) {
      const idle = !cur.active && t - cur.idleSince > 2000;
      if (idle) {
        const pts = cur.pts[cur.si];
        const span = pts.length - 1 - cur.p;
        const k = ((t - cur.idleSince - 2000) % 1800) / 1400;
        const q = pts[Math.min(pts.length - 1, cur.p + Math.round(span * Math.min(1, k)))];
        cur.els.finger.setAttribute('x', q[0].toFixed(1));
        cur.els.finger.setAttribute('y', (q[1] + 11).toFixed(1));
        cur.els.finger.setAttribute('opacity', k > 1 ? '0' : '1');
      } else {
        cur.els.finger.setAttribute('opacity', '0');
      }
    }
    raf = requestAnimationFrame(tick);
  }

  return { start, stop, _debug: { advance: (pt) => advance(pt), state: () => cur } };
};
