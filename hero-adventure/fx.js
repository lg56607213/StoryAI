/* 화면 연출 — 터지는 반짝이, 날아가는 별, 떠오르는 칭찬 글자, 화면 흔들림.
   모두 #fx 층 위에 잠깐 붙었다가 사라진다. */
(function () {
  'use strict';
  const layer = () => document.getElementById('fx');
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function centerOf(el) {
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }

  /** (x, y) 에서 조각들이 사방으로 터진다. bits: 이모지 배열 또는 'dot' */
  function burst(x, y, opt = {}) {
    if (reduce) return;
    const n = opt.n || 14, bits = opt.bits || ['✨', '⭐', '💛'], spread = opt.spread || 120;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span');
      s.className = 'fx-bit';
      const dot = bits === 'dot';
      if (dot) {
        s.classList.add('dot');
        s.style.background = (opt.colors || ['#ffd54a', '#ff8fb8', '#7fd3ff', '#9be38b'])[i % 4];
      } else s.textContent = bits[i % bits.length];
      const a = (Math.PI * 2 * i) / n + rnd(-0.3, 0.3), d = rnd(spread * 0.45, spread);
      s.style.left = `${x}px`; s.style.top = `${y}px`;
      s.style.fontSize = `${opt.size || rnd(16, 28)}px`;
      s.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      s.style.setProperty('--dy', `${Math.sin(a) * d - (opt.lift || 30)}px`);
      s.style.setProperty('--r', `${rnd(-200, 200)}deg`);
      s.style.setProperty('--t', `${opt.dur || rnd(0.6, 1)}s`);
      layer().appendChild(s);
      setTimeout(() => s.remove(), 1200);
    }
  }
  const burstAt = (el, opt) => { if (el) { const [x, y] = centerOf(el); burst(x, y, opt); } };

  /** 무언가를 from → to 로 포물선을 그리며 날려 보낸다. */
  function fly(content, from, to, opt = {}) {
    return new Promise((done) => {
      const [x0, y0] = Array.isArray(from) ? from : centerOf(from);
      const [x1, y1] = Array.isArray(to) ? to : centerOf(to);
      const s = document.createElement('span');
      s.className = 'fx-fly';
      s.innerHTML = content;
      s.style.fontSize = `${opt.size || 34}px`;
      layer().appendChild(s);
      const dur = reduce ? 1 : (opt.dur || 700), arc = opt.arc == null ? 120 : opt.arc;
      const t0 = performance.now();
      (function frame(t) {
        const k = Math.min(1, (t - t0) / dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e - Math.sin(Math.PI * k) * arc;
        const sc = (opt.scale0 || 1) + ((opt.scale1 || 1) - (opt.scale0 || 1)) * e;
        s.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${sc}) rotate(${(opt.spin || 0) * k}deg)`;
        if (k < 1) requestAnimationFrame(frame); else { s.remove(); done(); }
      })(t0);
    });
  }

  /** 별 여러 개를 한 점에서 HUD 별 칸으로 날려 보낸다. 하나 닿을 때마다 onHit. */
  function starsTo(from, target, count, onHit) {
    const n = Math.min(count, 8);
    const [x, y] = Array.isArray(from) ? from : centerOf(from);
    const jobs = [];
    for (let i = 0; i < n; i++) {
      jobs.push(new Promise((ok) => setTimeout(() => {
        fly('⭐', [x + rnd(-40, 40), y + rnd(-30, 10)], target, { dur: 650, arc: rnd(60, 160), size: 30, scale1: 0.6 })
          .then(() => { if (onHit) onHit(i, n); ok(); });
      }, i * 90)));
    }
    return Promise.all(jobs);
  }

  /** 떠오르며 사라지는 글자 ("최고야!", "+30") */
  function floatText(text, x, y, cls = '') {
    const s = document.createElement('span');
    s.className = `fx-text ${cls}`;
    s.textContent = text;
    s.style.left = `${x}px`; s.style.top = `${y}px`;
    layer().appendChild(s);
    setTimeout(() => s.remove(), 1400);
  }
  const floatAt = (el, text, cls) => { if (el) { const [x, y] = centerOf(el); floatText(text, x, y, cls); } };

  function shake(el, cls = 'shake') {
    if (reduce || !el) return;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), 600);
  }

  /** 땅을 누른 자리에 동그란 물결 */
  function ripple(x, y) {
    const s = document.createElement('span');
    s.className = 'fx-ripple';
    s.style.left = `${x}px`; s.style.top = `${y}px`;
    layer().appendChild(s);
    setTimeout(() => s.remove(), 600);
  }

  /** 숫자를 a 에서 b 까지 굴려 올린다 */
  function countUp(el, a, b, dur = 700) {
    const t0 = performance.now();
    (function f(t) {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(a + (b - a) * k);
      if (k < 1) requestAnimationFrame(f);
    })(t0);
  }

  window.FX = { burst, burstAt, fly, starsTo, floatText, floatAt, shake, ripple, countUp, centerOf };
})();
