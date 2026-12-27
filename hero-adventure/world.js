/* 걸어 다니는 마을의 틀 — 화면보다 넓은 땅을 내 캐릭터가 걸어 다닌다(카메라가 따라온다).
   window.World.init(canvas, hooks) 로 한 번 준비하고, load(area, x, y) 로 한 곳(마을·농장…)을 연다.
   조작: 화면을 누르면 그곳으로 걸어간다(길 찾기) · 끌면 조이스틱 · 방향키/WASD · 스페이스·엔터(하기 단추)
   땅(풀·길·광장·개울·밭)은 여기서 직접 그리고(조각내어 그때그때), 건물·나무·주민은 그림(없으면 이모지)으로 세운다.
   무엇이 어디에 있고 누르면 무슨 일이 일어나는지는 village.js 가 정한다(여기는 걷기·그리기만).
   주인공은 처음 만든 캐릭터 그림(앞·옆·뒷모습, 입은 옷)을 그대로 쓴다 — 새로 그리지 않는다. */
(function () {
  'use strict';
  const HR = 22, SPEED = 340, CELL = 40, HERO_H = 150, TILE = 512, REACH = 120;
  const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  let FONT = 'sans-serif';
  let cv, c, W = 0, H = 0, dpr = 1, scale = 1, base = 1, closeOn = false, hooks = {};
  let on = false, raf = 0, last = 0, T = 0;

  const S = {
    area: null, ents: [], cols: [], grid: null, gw: 0, gh: 0,
    hero: { x: 0, y: 0, dir: 'down', walk: 0, moving: false, cheer: 0, stuck: 0 },
    pal: { x: 0, y: 0, bob: 0, face: 1, moving: false },
    cam: { x: 0, y: 0 }, path: null, goal: null, tap: null, parts: [], keys: {}, stick: null, ptr: null,
    near: null, busy: false, tool: null, fade: 0, fadeTo: 0, after: null, rain: [], flies: [], frames: 0, fps: 60,
  };

  // ── 그림 ──
  const pics = {};
  // 작은 화면(휴대전화·보통 모니터)에서는 가로세로 55%로 줄여 둔 그림(s/)을 받는다. 없으면 원래 그림으로 돌아간다(tools/village_small.py 가 만든다)
  const SMALL = /^(assets\/village\/|assets\/ep1\/)((?!bg_|tale_|furn_)[^/]+\.webp)$/;
  const lite = () => { const w = W || window.innerWidth || 0, h = H || window.innerHeight || 0; return Math.sqrt((w * h) / (1320 * 800)) * Math.min(window.devicePixelRatio || 1, 2) <= 1.8; };
  function pic(src) {
    if (!src) return null;
    let im = pics[src];
    if (!im) {
      im = pics[src] = new Image(); im.decoding = 'async';
      const m = lite() && SMALL.exec(src);
      if (m && (m[1] === 'assets/village/' || m[2].startsWith('prop_'))) { im.onerror = () => { im.onerror = null; im.src = src; }; im.src = `${m[1]}s/${m[2]}`; } else im.src = src;
    }
    return im.complete && im.naturalWidth ? im : null;
  }
  /** 마을에 들어가기 전에 처음 보일 그림을 미리 받아 둔다 */
  const warm = (list) => list.forEach((s) => pic(s));
  const heroArt = (id) => { const a = hooks.art && hooks.art(id); return a ? pic(a.src) : null; };

  // 같은 씨앗이면 늘 같은 숫자 (땅이 매번 똑같이 그려지게)
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ── 땅 그리기 (조각으로 나누어 보이는 곳만 그려 둔다) ──
  const tiles = new Map();
  const GROUND = {
    grass: ['#8fd16a', '#84c95f', '#9bd977'], meadow: ['#a5d86f', '#99cf63', '#b3e07f'], sand: ['#f0dba0', '#e8cf8e', '#f6e5b4'], forest: ['#6fb85a', '#62ab4e', '#7cc467'],
    snowy: ['#e6f1ec', '#dcebe4', '#f3f9f6'], autumn: ['#c2cc68', '#b6c15c', '#cfd878'], // 겨울 · 가을의 땅
  };
  // 봄은 연하고 노란빛이 도는 새 풀, 여름은 짙고 푸른 풀
  const SEASON_TONE = { spring: [14, 12, 18], summer: [-26, -6, -22] };
  const tone = (hex, d) => '#' + [1, 3, 5].map((i, n) => Math.max(0, Math.min(255, parseInt(hex.slice(i, i + 2), 16) + d[n])).toString(16).padStart(2, '0')).join('');
  const BLOOM = { spring: ['#ffd0e4', '#fff7c0', '#ffffff', '#e6d2ff', '#ffb8cf'], fall: ['#e8843a', '#d9a02e', '#c9542e', '#e8b04a', '#b8672e'] };
  function prep(area) {
    if (area._prep) return;
    area._prep = 1;
    const R = rng(area.w * 7 + area.h * 3 + area.id.length * 101), g = area.ground || {};
    const n = Math.round((area.w * area.h) / 26000);
    area._blots = Array.from({ length: n }, () => ({ x: R() * area.w, y: R() * area.h, r: 50 + R() * 140, k: R() < 0.5 ? 1 : 2 }));
    const seg = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)); return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
    const bare = (x, y) => (g.soil || []).some((s) => !s.color && x > s.x - 10 && x < s.x + s.w + 10 && y > s.y - 10 && y < s.y + s.h + 20)
      || (g.plazas || []).some((p) => Math.hypot(x - p.x, (y - p.y) / 0.72) < p.r + 24)
      || (g.paths || []).concat(g.rivers || []).some((p) => p.pts.some((a, i) => i && seg(x, y, p.pts[i - 1][0], p.pts[i - 1][1], a[0], a[1]) < p.w / 2 + 22))
      || (g.ponds || []).some((p) => Math.hypot((x - p.x) / (p.rx + 24), (y - p.y) / (p.ry + 24)) < 1);
    area._tufts = Array.from({ length: n * 3 }, () => ({ x: R() * area.w, y: R() * area.h, k: Math.floor(R() * 5), s: 0.7 + R() * 0.7 })).filter((t) => !bare(t.x, t.y));
    (g.paths || []).forEach((p) => {
      p._peb = []; const Rp = rng(Math.round(p.pts[0][0] + p.pts[0][1] * 3 + p.w));
      for (let i = 0; i < p.pts.length - 1; i++) {
        const [ax, ay] = p.pts[i], [bx, by] = p.pts[i + 1], L = Math.hypot(bx - ax, by - ay);
        for (let d = 0; d < L; d += 46) { const t = d / L, off = (Rp() - 0.5) * (p.w - 34); p._peb.push([ax + (bx - ax) * t - ((by - ay) / L) * off, ay + (by - ay) * t + ((bx - ax) / L) * off, 4 + Rp() * 6]); }
      }
    });
  }
  function stroke(x, pts, w, color, cap) {
    x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
    x.lineWidth = w; x.strokeStyle = color; x.lineCap = cap || 'round'; x.lineJoin = 'round'; x.stroke();
  }
  function paintTile(area, tx, ty, q) {
    const cvs = document.createElement('canvas'); cvs.width = cvs.height = Math.ceil(TILE * q);
    const x = cvs.getContext('2d'), g = area.ground || {}, sn = g.base === 'sand' ? '' : g.season || '';
    const col = (SEASON_TONE[sn] && g.base !== 'sand' ? (GROUND[g.base] || GROUND.grass).map((h) => tone(h, SEASON_TONE[sn])) : GROUND[g.base]) || GROUND.grass;
    const x0 = tx * TILE, y0 = ty * TILE, x1 = x0 + TILE, y1 = y0 + TILE;
    x.scale(q, q); x.translate(-x0, -y0);
    x.fillStyle = col[0]; x.fillRect(x0, y0, TILE, TILE);
    if (g.paint) { g.paint(x, x0, y0, x1, y1); return cvs; } // 집 안처럼 제 손으로 그리는 땅(벽·바닥)
    const hit = (px, py, r) => px + r > x0 && px - r < x1 && py + r > y0 && py - r < y1;
    area._blots.forEach((b) => {
      if (!hit(b.x, b.y, b.r)) return;
      const gr = x.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      gr.addColorStop(0, col[b.k]); gr.addColorStop(1, col[b.k] + '00');
      x.fillStyle = gr; x.beginPath(); x.arc(b.x, b.y, b.r, 0, 7); x.fill();
    });
    if (g.extra) g.extra(x, x0, y0, x1, y1); // 높이에 따라 달라지는 땅빛 같은, 곳마다 더 그리는 밑그림(길·개울은 그 위에 놓인다)
    // 밭 흙 · 모래밭 같은 네모난 땅
    (g.soil || []).forEach((s) => {
      if (s.x + s.w < x0 || s.x > x1 || s.y + s.h < y0 || s.y > y1) return;
      x.fillStyle = s.color || '#c9a877'; rr(x, s.x, s.y, s.w, s.h, s.r || 28); x.fill();
      x.lineWidth = 6; x.strokeStyle = s.edge || 'rgba(120,84,48,.28)'; x.stroke();
    });
    // 개울·강
    (g.rivers || []).forEach((r) => {
      stroke(x, r.pts, r.w + 26, '#d9c79a'); stroke(x, r.pts, r.w + 8, '#7cc4e8'); stroke(x, r.pts, r.w - 14, '#9bd8f4');
      x.setLineDash([26, 60]); stroke(x, r.pts.map(([px, py]) => [px, py - r.w * 0.16]), 5, 'rgba(255,255,255,.65)'); x.setLineDash([]);
    });
    (g.ponds || []).forEach((p) => {
      if (!hit(p.x, p.y, Math.max(p.rx, p.ry) + 20)) return;
      x.beginPath(); x.ellipse(p.x, p.y, p.rx + 14, p.ry + 12, 0, 0, 7); x.fillStyle = '#d9c79a'; x.fill();
      x.beginPath(); x.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, 7); x.fillStyle = '#8fd0f0'; x.fill();
      x.beginPath(); x.ellipse(p.x - p.rx * 0.25, p.y - p.ry * 0.3, p.rx * 0.4, p.ry * 0.22, 0, 0, 7); x.fillStyle = 'rgba(255,255,255,.35)'; x.fill();
    });
    // 길
    (g.paths || []).forEach((p) => {
      const stone = p.type === 'stone';
      stroke(x, p.pts, p.w + 14, stone ? '#b9b2a4' : '#c9a66f'); stroke(x, p.pts, p.w, stone ? '#d9d3c6' : '#e6cc98');
      p._peb.forEach(([px, py, r]) => { if (!hit(px, py, r)) return; x.beginPath(); x.ellipse(px, py, r * 1.3, r, 0, 0, 7); x.fillStyle = stone ? 'rgba(150,142,128,.5)' : 'rgba(176,138,84,.5)'; x.fill(); });
    });
    // 다리(널빤지) — 부서진 다리는 널빤지가 빠져 있다
    (g.bridges || []).forEach((b) => {
      if (b.x + b.w < x0 || b.x > x1 || b.y + b.h < y0 || b.y > y1) return;
      const n = Math.round(b.h / 34);
      for (let i = 0; i < n; i++) {
        if (b.broken && i > 0 && i < n - 1 && i % 3 !== 0) continue;
        const py = b.y + (b.h * i) / n, tilt = b.broken ? ((i * 37) % 9) - 4 : 0;
        x.fillStyle = i % 2 ? '#b98552' : '#c9965f'; rr(x, b.x + tilt, py + 2, b.w, b.h / n - 4, 6); x.fill();
        x.strokeStyle = 'rgba(90,56,28,.45)'; x.lineWidth = 3; x.stroke();
      }
      if (!b.broken) { x.strokeStyle = '#8a5a34'; x.lineWidth = 12; x.lineCap = 'round'; [b.x - 4, b.x + b.w + 4].forEach((px) => { x.beginPath(); x.moveTo(px, b.y - 6); x.lineTo(px, b.y + b.h + 6); x.stroke(); }); }
    });
    // 광장(돌바닥)
    (g.plazas || []).forEach((p) => {
      if (!hit(p.x, p.y, p.r + 20)) return;
      x.beginPath(); x.ellipse(p.x, p.y, p.r + 14, (p.r + 14) * 0.72, 0, 0, 7); x.fillStyle = '#b9b2a4'; x.fill();
      x.beginPath(); x.ellipse(p.x, p.y, p.r, p.r * 0.72, 0, 0, 7); x.fillStyle = '#e4ddd0'; x.fill();
      for (let ring = 1; ring <= 6; ring++) {
        const n = ring * 10, rad = (p.r * ring) / 6.4;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.283 + ring * 0.5, sx = p.x + Math.cos(a) * rad, sy = p.y + Math.sin(a) * rad * 0.72;
          x.beginPath(); x.ellipse(sx, sy, 15, 10, a, 0, 7); x.fillStyle = (i + ring) % 3 ? '#dad3c5' : '#cfc7b6'; x.fill();
        }
      }
    });
    // 풀포기 · 작은 꽃
    area._tufts.forEach((t) => {
      if (!hit(t.x, t.y, 20)) return;
      if (sn === 'spring' && t.k > 0) { // 봄: 풀밭 가득 작은 꽃
        x.fillStyle = BLOOM.spring[(t.k + Math.round(t.x)) % 5]; for (let i = 0; i < 5; i++) { const a = i * 1.257; x.beginPath(); x.arc(t.x + Math.cos(a) * 5 * t.s, t.y + Math.sin(a) * 5 * t.s, 3.4 * t.s, 0, 7); x.fill(); } x.fillStyle = '#ffb347'; x.beginPath(); x.arc(t.x, t.y, 2.8 * t.s, 0, 7); x.fill();
      } else if (sn === 'fall' && t.k > 1) { // 가을: 떨어진 잎
        x.fillStyle = BLOOM.fall[(t.k + Math.round(t.x)) % 5]; x.beginPath(); x.ellipse(t.x, t.y, 8 * t.s, 4.4 * t.s, (t.x % 6), 0, 7); x.fill();
      } else if (sn === 'winter') { // 겨울: 눈 덮인 풀포기
        x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.ellipse(t.x, t.y - 3, 11 * t.s, 6 * t.s, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(170,196,206,.45)'; x.beginPath(); x.ellipse(t.x, t.y + 1, 10 * t.s, 2.6 * t.s, 0, 0, 7); x.fill();
      } else if (sn === 'summer' && t.k < 4) { // 여름: 키 큰 풀
        x.strokeStyle = 'rgba(40,120,44,.62)'; x.lineWidth = 3.4; x.lineCap = 'round'; x.beginPath(); for (let i = -2; i <= 2; i++) { x.moveTo(t.x + i * 4, t.y); x.lineTo(t.x + i * 8, t.y - (17 - Math.abs(i) * 3) * t.s); } x.stroke();
      } else if (t.k < 3) { x.strokeStyle = 'rgba(70,140,60,.55)'; x.lineWidth = 3; x.lineCap = 'round'; x.beginPath(); for (let i = -1; i <= 1; i++) { x.moveTo(t.x + i * 5, t.y); x.lineTo(t.x + i * 9, t.y - 12 * t.s); } x.stroke(); }
      else { x.fillStyle = t.k === 3 ? '#fff7c0' : '#ffd0e4'; for (let i = 0; i < 5; i++) { const a = i * 1.257; x.beginPath(); x.arc(t.x + Math.cos(a) * 5, t.y + Math.sin(a) * 5, 3.4, 0, 7); x.fill(); } x.fillStyle = '#ffb347'; x.beginPath(); x.arc(t.x, t.y, 3, 0, 7); x.fill(); }
    });
    // 울타리
    (g.fences || []).forEach((f) => {
      stroke(x, f, 7, '#8a5a34', 'butt'); stroke(x, f.map(([px, py]) => [px, py - 16]), 6, '#a8703f', 'butt');
      for (let i = 0; i < f.length - 1; i++) {
        const [ax, ay] = f[i], [bx, by] = f[i + 1], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / 70));
        for (let k = 0; k <= n; k++) { const px = ax + ((bx - ax) * k) / n, py = ay + ((by - ay) * k) / n; x.fillStyle = '#9a6638'; rr(x, px - 6, py - 30, 12, 36, 4); x.fill(); }
      }
    });
    return cvs;
  }
  function rr(x, px, py, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(px, py, w, h, r); else x.rect(px, py, w, h); }
  function tile(tx, ty, q) {
    const key = `${S.area.id}:${S.area.rev || ''}:${tx}:${ty}:${q}`;
    let t = tiles.get(key);
    if (!t) {
      if (tiles.size > 28) tiles.delete(tiles.keys().next().value);
      t = paintTile(S.area, tx, ty, q); tiles.set(key, t);
    } else { tiles.delete(key); tiles.set(key, t); }
    return t;
  }

  // ── 막힌 곳 · 길 찾기 ──
  function rebuild() {
    const a = S.area;
    S.cols = [];
    S.ents.forEach((e) => {
      if (!e.col || e.wander) return;
      if (e.col.r) S.cols.push({ x: e.x, y: e.y - e.col.r * 0.4, rx: e.col.r, ry: e.col.r * 0.6 });
      else S.cols.push({ x0: e.x - e.col.box[0] / 2, y0: e.y - e.col.box[1], x1: e.x + e.col.box[0] / 2, y1: e.y });
    });
    (a.blocks || []).forEach(([x0, y0, x1, y1]) => S.cols.push({ x0, y0, x1, y1 }));
    S.gw = Math.ceil(a.w / CELL); S.gh = Math.ceil(a.h / CELL);
    S.grid = new Uint8Array(S.gw * S.gh);
    for (let gy = 0; gy < S.gh; gy++) for (let gx = 0; gx < S.gw; gx++) S.grid[gy * S.gw + gx] = blocked(gx * CELL + CELL / 2, gy * CELL + CELL / 2) ? 1 : 0;
  }
  function blocked(x, y) {
    const w = S.area.walk;
    if (x < w[0] || x > w[2] || y < w[1] || y > w[3]) return true;
    for (let i = 0; i < S.cols.length; i++) {
      const o = S.cols[i];
      if (o.rx) { const dx = (x - o.x) / (o.rx + HR), dy = (y - o.y) / (o.ry + HR * 0.6); if (dx * dx + dy * dy < 1) return true; }
      else if (x > o.x0 - HR && x < o.x1 + HR && y > o.y0 - HR * 0.5 && y < o.y1 + HR * 0.6) return true;
    }
    return false;
  }
  const cellOf = (v) => Math.max(0, Math.floor(v / CELL));
  function freeNear(gx, gy, px, py) {
    if (!S.grid[gy * S.gw + gx]) return [gx, gy];
    let best = null, bd = 1e9;
    for (let r = 1; r <= 12 && !best; r++) {
      for (let y = gy - r; y <= gy + r; y++) for (let x = gx - r; x <= gx + r; x++) {
        if (x < 0 || y < 0 || x >= S.gw || y >= S.gh || S.grid[y * S.gw + x]) continue;
        const d = Math.hypot(x * CELL + CELL / 2 - px, y * CELL + CELL / 2 - py);
        if (d < bd) { bd = d; best = [x, y]; }
      }
    }
    return best;
  }
  function clearLine(ax, ay, bx, by) {
    const L = Math.hypot(bx - ax, by - ay), n = Math.ceil(L / 14);
    for (let i = 1; i <= n; i++) if (blocked(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)) return false;
    return true;
  }
  function findPath(tx, ty, st0) { // st0: 주인공이 아닌 다른 이(놀이터 친구)가 출발하는 곳
    const h = st0 || S.hero, gw = S.gw, gh = S.gh;
    if (!blocked(tx, ty) && clearLine(h.x, h.y, tx, ty)) return [[tx, ty]];
    const goal = freeNear(Math.min(gw - 1, cellOf(tx)), Math.min(gh - 1, cellOf(ty)), tx, ty);
    const start = freeNear(Math.min(gw - 1, cellOf(h.x)), Math.min(gh - 1, cellOf(h.y)), h.x, h.y);
    if (!goal || !start) return null;
    const N = gw * gh, g = new Float32Array(N).fill(1e9), f = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const si = start[1] * gw + start[0], gi = goal[1] * gw + goal[0];
    const heur = (i) => Math.hypot((i % gw) - goal[0], Math.floor(i / gw) - goal[1]);
    const open = [si]; g[si] = 0; f[si] = heur(si);
    let guard = 0;
    while (open.length && guard++ < 20000) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i;
      const cur = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      if (cur === gi) break;
      if (closed[cur]) continue;
      closed[cur] = 1;
      const cx = cur % gw, cy = Math.floor(cur / gw);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const ni = ny * gw + nx;
        if (S.grid[ni] || closed[ni]) continue;
        if (dx && dy && (S.grid[cy * gw + nx] || S.grid[ny * gw + cx])) continue;
        const ng = g[cur] + (dx && dy ? 1.414 : 1);
        if (ng < g[ni]) { g[ni] = ng; f[ni] = ng + heur(ni); from[ni] = cur; open.push(ni); }
      }
    }
    if (from[gi] < 0 && gi !== si) return null;
    let pts = [];
    for (let i = gi; i >= 0 && i !== si; i = from[i]) pts.push([(i % gw) * CELL + CELL / 2, Math.floor(i / gw) * CELL + CELL / 2]);
    pts.reverse();
    if (!blocked(tx, ty)) pts.push([tx, ty]);
    // 곧게 갈 수 있는 곳은 건너뛴다
    const out = []; let ax = h.x, ay = h.y, i = 0;
    while (i < pts.length) {
      let j = pts.length - 1;
      while (j > i && !clearLine(ax, ay, pts[j][0], pts[j][1])) j--;
      out.push(pts[j]); ax = pts[j][0]; ay = pts[j][1]; i = j + 1;
    }
    return out;
  }

  // ── 누르기 · 하기 ──
  const reachOf = (e) => (e.flat ? e.reach || 120 : (e.reach || REACH) + (e.col ? (e.col.r || e.col.box[0] / 2) : 30));
  const dist = (e) => { const h = S.hero; if (e.flat) return Math.hypot(h.x - e.x, h.y - (e.y - (e.d || 0) / 2)); if (e.col && e.col.box) { const dx = Math.max(Math.abs(h.x - e.x) - e.col.box[0] / 2, 0), dy = Math.max(e.y - e.col.box[1] - h.y, h.y - e.y, 0); return Math.hypot(dx, dy) + 30; } return Math.hypot(h.x - e.x, h.y - e.y); };
  const inReach = (e) => dist(e) < reachOf(e) - (e.col && e.col.box ? e.col.box[0] / 2 - 30 : 0);
  function faceTo(x, y) { const h = S.hero, dx = x - h.x, dy = y - h.y; h.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'); }
  function interact(e) {
    S.path = null; S.goal = null;
    faceTo(e.x, e.y - (e.col && e.col.box ? e.col.box[1] / 2 : 0));
    e.hop = 0.4;
    if (hooks.act) hooks.act(e);
  }
  function act() { if (on && !S.busy && S.near) { interact(S.near); return true; } return false; }
  /** 그것의 앞(발밑 바로 아래쪽)으로 가는 자리 */
  function frontOf(e) { return e.flat ? [e.x, e.y - (e.d || 0) / 2] : e.col && e.col.box ? [e.x + (e.fx || 0), e.y + 44] : [e.x, e.y + (e.col ? e.col.r * 0.6 + 40 : 40)]; }
  function goTo(e, look) {
    if (inReach(e)) return look ? null : interact(e);
    const [fx, fy] = frontOf(e);
    S.goal = look ? null : e; S.dest = [fx, fy]; S.path = findPath(fx, fy); S.tap = { x: e.x, y: e.y, t: 0 }; S.hero.stuck = 0; S.hero.retry = 0;
  }
  function toWorld(px, py) { return [S.cam.x + px / scale, S.cam.y + py / scale]; }
  function tap(px, py) {
    if (S.busy) return;
    const [wx, wy] = toWorld(px, py);
    let hit = null;
    S.ents.forEach((e) => {
      if (!e.act) return;
      const w = e.w || e.h * 0.9, top = e.flat ? e.y - (e.d || e.h) : e.y - e.h;
      if (wx > e.x - w / 2 - 16 && wx < e.x + w / 2 + 16 && wy > top - 20 && wy < e.y + 26 && (!hit || e.y > hit.y)) hit = e;
    });
    if (hooks.sfx) hooks.sfx('tap');
    S.hero.chase = 0;
    const q = S.pal; // 단짝을 누르면 단짝과 할 수 있는 일이 열린다
    const onPal = (k) => hooks.palTap && hooks.pal && hooks.pal() && Math.abs(wx - q.x) < Math.max(64, (q.h || 100) * k) && wy > q.y - (q.h || 100) - 44 && wy < q.y + 30;
    if (hit && onPal(0.35) && hooks.palTap()) return; // 단짝이 가구 앞에 서 있어도 단짝 몸 한가운데를 누르면 단짝이 먼저
    if (hit) return goTo(hit);
    if (onPal(0.6) && hooks.palTap()) return; // 아이 손가락에 맞게 넉넉히
    S.goal = null; S.dest = [wx, wy]; S.path = findPath(wx, wy); S.tap = { x: wx, y: wy, t: 0 }; S.hero.stuck = 0; S.hero.retry = 0;
  }
  function bind() {
    cv.addEventListener('pointerdown', (e) => {
      if (!on) return;
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      S.ptr = { id: e.pointerId, sx: x, sy: y, x, y, drag: false };
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 괜찮다 */ }
    });
    cv.addEventListener('pointermove', (e) => {
      const p = S.ptr; if (!p || p.id !== e.pointerId) return;
      const r = cv.getBoundingClientRect(); p.x = e.clientX - r.left; p.y = e.clientY - r.top;
      if (!p.drag && Math.hypot(p.x - p.sx, p.y - p.sy) > 16) { p.drag = true; S.path = null; S.goal = null; }
      if (p.drag) { const dx = p.x - p.sx, dy = p.y - p.sy, L = Math.hypot(dx, dy) || 1, m = Math.min(1, L / 60); S.stick = { x: (dx / L) * m, y: (dy / L) * m }; }
    });
    const up = (e) => {
      const p = S.ptr; if (!p || p.id !== e.pointerId) return;
      S.ptr = null; S.stick = null;
      if (!p.drag && on) tap(p.x, p.y);
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', (e) => { if (S.ptr && S.ptr.id === e.pointerId) { S.ptr = null; S.stick = null; } });
    const KEY = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd' };
    window.addEventListener('keydown', (e) => {
      if (!on || (hooks.typing && hooks.typing())) return;
      if (KEY[e.key]) { S.keys[KEY[e.key]] = 1; S.path = null; S.goal = null; e.preventDefault(); }
      else if (e.key === ' ' || e.key === 'Enter') { if (act()) e.preventDefault(); }
    });
    window.addEventListener('keyup', (e) => { if (KEY[e.key]) S.keys[KEY[e.key]] = 0; });
    window.addEventListener('blur', () => { S.keys = {}; S.stick = null; });
    window.addEventListener('resize', () => { if (on) fit(); });
  }

  function fit() {
    if (!cv || !S.area) return;
    if (!cv.clientWidth || !cv.clientHeight) return;
    W = cv.clientWidth; H = cv.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    base = Math.max(Math.sqrt((W * H) / (1320 * 800)), W / S.area.w, H / S.area.h);
    scale = closeOn ? closeUp() : base;
    centerCam(true);
  }
  // 손으로 하는 장면(buddy.js)에서는 둘을 크게 비춘다 — 작은 전화기에서도 손가락으로 집을 수 있게
  const closeUp = () => Math.max(base, Math.min(W / 640, H / 420));
  function zoomStep() {
    const to = closeOn ? closeUp() : base;
    if (Math.abs(scale - to) < 0.004) { scale = to; return; }
    scale += (to - scale) * 0.14; centerCam(true);
  }
  function centerCam(snap) {
    const vw = W / scale, vh = H / scale, a = S.area, h = S.hero;
    const f = S.camFree, tx = Math.max(0, Math.min(a.w - vw, (f ? f.x : h.x) - vw / 2)), ty = Math.max(0, Math.min(a.h - vh, (f ? f.y : h.y - HERO_H * 0.45) - vh / 2)); // camFree: 꾸미기 중에는 손으로 화면을 옮긴다
    if (snap) { S.cam.x = tx; S.cam.y = ty; } else { S.cam.x += (tx - S.cam.x) * 0.12; S.cam.y += (ty - S.cam.y) * 0.12; }
  }
  function tryMove(dx, dy) {
    const h = S.hero;
    if (blocked(h.x, h.y)) { h.x += dx; h.y += dy; return true; }
    if (!blocked(h.x + dx, h.y + dy)) { h.x += dx; h.y += dy; return true; }
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (ax > ay * 0.35 && !blocked(h.x + dx, h.y)) { h.x += dx; return true; }
    if (ay > ax * 0.35 && !blocked(h.x, h.y + dy)) { h.y += dy; return true; }
    // 모서리에 걸렸으면 옆으로 살짝 비켜 간다
    const s = Math.hypot(dx, dy) * 0.7, sy = dy >= 0 ? s : -s, sx = dx >= 0 ? s : -s; // 가려던 쪽으로 먼저 비킨다(반대쪽부터 보면 모서리에서 오르락내리락한다)
    const side = Math.abs(dx) > Math.abs(dy) ? [[dx * 0.7, sy], [0, sy], [dx * 0.7, -sy], [0, -sy]] : [[sx, dy * 0.7], [sx, 0], [-sx, dy * 0.7], [-sx, 0]];
    for (let i = 0; i < side.length; i++) if (!blocked(h.x + side[i][0], h.y + side[i][1])) { h.x += side[i][0]; h.y += side[i][1]; return true; }
    return false;
  }
  function burst(x, y, n, colors) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = 80 + Math.random() * 200;
      S.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 140, g: 420, life: 0, max: 0.6 + Math.random() * 0.5, color: (colors || ['#ffd54a', '#ff8fb8', '#7fd3ff', '#fff'])[i % (colors ? colors.length : 4)], size: 5 + Math.random() * 7 });
    }
  }
  const floatText = (x, y, txt, color) => S.parts.push({ x, y, vx: 0, vy: -64, g: 0, life: 0, max: 1.3, txt, color: color || '#fff', size: 32 });

  function update(dt) {
    T += dt;
    const h = S.hero, a = S.area;
    S.fade += (S.fadeTo - S.fade) * Math.min(1, dt * 7);
    if (S.after && S.fade > 0.94) { const f = S.after; S.after = null; f(); }
    if (h.cheer > 0) h.cheer -= dt;
    // 도구를 쓰는 동안은 서 있는다
    if (S.ride) S.ride.t += dt;
    if (S.tool) { S.tool.t = Math.min(S.tool.t + dt * (S.tool.bare ? 1.6 : 1), S.tool.cap); if (S.tool.t >= S.tool.dur) { const t = S.tool; toolEnd(); S.tool = null; S.busy = false; if (t.done) t.done(); } }
    let mx = 0, my = 0;
    if (!S.busy) {
      if (S.keys.l) mx -= 1; if (S.keys.r) mx += 1; if (S.keys.u) my -= 1; if (S.keys.d) my += 1;
      if (S.stick) { mx = S.stick.x; my = S.stick.y; }
      if (!mx && !my && S.path && S.path.length) {
        const [px, py] = S.path[0], dx = px - h.x, dy = py - h.y, L = Math.hypot(dx, dy);
        if (L < 10) { S.path.shift(); if (!S.path.length) { S.path = null; if (S.goal) { const g = S.goal; S.goal = null; if (inReach(g)) interact(g); else if ((h.chase = (h.chase || 0) + 1) <= 3) goTo(g); } } } // 그사이 자리를 옮긴 주민은 다시 따라간다
        else { mx = dx / L; my = dy / L; }
        if (S.goal && inReach(S.goal) && S.path && S.path.length <= 1) { const g = S.goal; S.goal = null; S.path = null; mx = my = 0; interact(g); }
      }
    }
    const L = Math.hypot(mx, my);
    if (L > 0.05) {
      const k = L > 1 ? 1 / L : 1, sp = SPEED * (hooks.speedK ? hooks.speedK() : 1) * dt;
      const ok = tryMove(mx * k * sp, my * k * sp);
      h.moving = ok; h.walk += dt;
      if (Math.abs(mx) > Math.abs(my)) h.dir = mx < 0 ? 'left' : 'right'; else h.dir = my < 0 ? 'up' : 'down';
      if (!ok && S.path) { // 막혔으면 길을 다시 찾아본다(세 번까지)
        h.stuck += dt;
        if (h.stuck > 0.35) { h.stuck = 0; const d = S.dest; if (d && (h.retry = (h.retry || 0) + 1) <= 3) S.path = findPath(d[0], d[1]); else { S.path = null; S.goal = null; } }
      } else h.stuck = 0;
      if (ok && Math.random() < dt * 5) S.parts.push({ x: h.x, y: h.y, vx: (Math.random() - 0.5) * 40, vy: -20, g: 0, life: 0, max: 0.45, color: 'rgba(255,255,255,.55)', size: 6, dust: 1 });
    } else h.moving = false;
    // 단짝이 뒤따라온다
    const p = S.pal, back = h.dir === 'left' ? [86, 10] : h.dir === 'right' ? [-86, 10] : h.dir === 'up' ? [74, 42] : [-80, -28]; // 내 캐릭터와 그림이 겹치지 않을 만큼 떨어져 따라온다
    const st = p.stay, tx = st ? st.x : h.x + back[0], ty = st ? st.y : h.y + back[1], pd = Math.hypot(tx - p.x, ty - p.y); // stay: 집 안에서 제 자리에 머문다(밤에는 잠자리)
    p.moving = pd > 26;
    if (p.ctl) { const o = p.ctl(dt) || {}; p.pose = o; if (o.x != null) { p.x = o.x; p.y = o.y; } if (o.face) p.face = o.face; p.moving = !!o.mv; if (p.moving) p.bob += dt * 12; } // 돌보는 장면(buddy.js)이 단짝의 자리와 몸짓을 정한다
    else if (p.pose) p.pose = null;
    if (p.moving && !p.ctl) { const v = Math.min(pd, (pd > 240 ? SPEED * 1.6 : SPEED * 0.92) * dt); p.x += ((tx - p.x) / pd) * v; p.y += ((ty - p.y) / pd) * v; p.face = tx < p.x ? -1 : 1; p.bob += dt * 12; }
    if (pd > 900 && !st && !p.ctl) { p.x = tx; p.y = ty; }
    // 단짝의 몸짓: 내가 기뻐하면 같이 뛰고, 가만히 서 있으면 혼자 폴짝거리거나(밤에는) 존다
    p.hopT = Math.max(0, (p.hopT || 0) - dt);
    const hasPal = !!(hooks.pal && hooks.pal());
    if (h.cheer > 0 && !p.cheered) { p.cheered = 1; p.hopT = 1.2; if (hasPal && !p.ctl) floatText(p.x, p.y - 118, '♥', '#ff8fb4'); }
    if (h.cheer <= 0) p.cheered = 0;
    if (h.moving || S.busy) p.idle = 0;
    else { p.idle = (p.idle || 0) + dt; if (p.idle > 8 && !p.ctl && !(st && st.sleep)) { p.idle = -5 - Math.random() * 6; const night = hooks.sky && (hooks.sky() || {}).part === 3; if (!night) p.hopT = 0.7; if (hasPal) floatText(p.x, p.y - 118, night ? 'z z' : '♪', '#fff'); } }
    // 주민·동물이 어슬렁거린다
    S.ents.forEach((e) => {
      if (e.upd) e.upd(e, dt, T); // 스스로 움직이는 것(놀이터 친구들)
      if (e.hop > 0) e.hop -= dt;
      const near = (e.wander || e.hi) && Math.hypot(h.x - e.x, h.y - e.y) < 190;
      if (near && e.hi && T - (e.hiT || -99) > 45) { e.hiT = T; floatText(e.x, e.y - e.h - 16, e.hi, '#fff'); if (hooks.hello) hooks.hello(e); }
      if (near && !e.fixed) e.face = h.x < e.x ? -1 : 1;
      if (!e.wander) return;
      if (near || S.goal === e) { e.wm = false; return; } // 내가 찾아가는 주민은 그 자리에서 기다린다
      e.wt -= dt;
      if (e.wt <= 0) {
        if (e.wm) { e.wm = false; e.wt = 1.5 + Math.random() * 4; }
        else { const ang = Math.random() * 6.283, rad = Math.random() * e.wander; e.tx = e.ox + Math.cos(ang) * rad; e.ty = e.oy + Math.sin(ang) * rad * 0.6; e.wm = !blocked(e.tx, e.ty); e.wt = 5; }
      }
      if (e.wm) {
        const dx = e.tx - e.x, dy = e.ty - e.y, d = Math.hypot(dx, dy), v = (e.speed || 46) * dt;
        if (d < 4) { e.wm = false; e.wt = 1.5 + Math.random() * 4; }
        else if (blocked(e.x + (dx / d) * v * 6, e.y + (dy / d) * v * 6)) { e.wm = false; e.wt = 1; }
        else { e.x += (dx / d) * v; e.y += (dy / d) * v; e.face = dx < 0 ? -1 : 1; e.wb = (e.wb || 0) + dt * 9; }
      }
    });
    // 가까이 있는 것(하기 단추)
    let near = null, nd = 1e9;
    if (!S.busy) S.ents.forEach((e) => { if (!e.act) return; const d = dist(e); if (inReach(e) && d < nd) { nd = d; near = e; } });
    if (near !== S.near) { S.near = near; if (hooks.near) hooks.near(near); }
    // 다른 곳으로 가는 길목
    if (!S.busy && a.exits) for (let i = 0; i < a.exits.length; i++) {
      const ex = a.exits[i];
      if (h.x > ex.x && h.x < ex.x + ex.w && h.y > ex.y && h.y < ex.y + ex.h) { if (hooks.exit) hooks.exit(ex); break; }
    }
    for (let i = S.parts.length - 1; i >= 0; i--) { const q = S.parts[i]; q.life += dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.life > q.max) S.parts.splice(i, 1); }
    if (S.tap) { S.tap.t += dt; if (S.tap.t > 0.6) S.tap = null; }
    // 굴뚝 연기 · 분수 물방울
    S.ents.forEach((e) => {
      if (!e.fxk || Math.random() > dt * (e.fxk === 'water' ? 16 : 3)) return;
      if (e.fxk === 'smoke') S.parts.push({ x: e.x + (e.fxx || 0), y: e.y - e.h * 0.95, vx: 8 + Math.random() * 14, vy: -34, g: 0, life: 0, max: 2.2, color: 'rgba(255,255,255,.55)', size: 12, dust: 1, grow: 14 });
      else S.parts.push({ x: e.x + (Math.random() - 0.5) * 20, y: e.y - e.h * 0.72, vx: (Math.random() - 0.5) * 90, vy: -150 - Math.random() * 60, g: 520, life: 0, max: 0.7, color: 'rgba(210,240,255,.9)', size: 4 });
    });
    if (scale !== (closeOn ? closeUp() : base)) zoomStep();
    centerCam(false);
  }

  // ── 그리기 ──
  function sprite(im, x, y, h, flip, alpha, rot, sy) {
    const w = (im.naturalWidth || im.width) * (h / (im.naturalHeight || im.height));
    c.save(); c.translate(x, y);
    if (rot) c.rotate(rot);
    c.scale(flip ? -1 : 1, sy || 1);
    if (alpha != null) c.globalAlpha = alpha;
    c.drawImage(im, -w / 2, -h, w, h);
    c.restore();
    return w;
  }
  function shadow(x, y, rx, a) { c.fillStyle = `rgba(40,50,30,${a})`; c.beginPath(); c.ellipse(x, y, rx, rx * 0.36, 0, 0, 7); c.fill(); }
  function emoji(ch, x, y, h, flip) {
    c.save(); c.translate(x, y); if (flip) c.scale(-1, 1);
    c.font = `${Math.round(h * 0.86)}px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#000';
    c.fillText(ch, 0, -h * 0.1);
    c.restore();
  }
  // 작은 화면(휴대전화)에서는 땅이 작게 보이므로 이름표와 알림 동그라미를 그만큼 키운다
  const big = () => Math.min(1.6, Math.max(1, 0.82 / scale));
  function label(text, x, y, bg, fg, size) {
    size = (size || 22) * big();
    c.font = `800 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = c.measureText(text).width + size * 0.9, hh = size * 1.5;
    c.fillStyle = bg || 'rgba(255,255,255,.88)'; rr(c, x - w / 2, y - hh / 2, w, hh, hh / 2); c.fill();
    c.fillStyle = fg || '#4a3424'; c.fillText(text, x, y + 1);
  }
  function badge(ch, x, y) {
    const b = Math.sin(T * 4) * 5, k = big();
    y -= (k - 1) * 22;
    c.fillStyle = '#fff'; c.strokeStyle = '#ffb02e'; c.lineWidth = 4 * k;
    c.beginPath(); c.arc(x, y + b, 24 * k, 0, 7); c.fill(); c.stroke();
    if (ch === '!') { c.font = `900 ${32 * k}px ${FONT}`; c.fillStyle = '#ff7a1a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', x, y + b + 2); }
    else { c.font = `${26 * k}px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText(ch, x, y + b + 2); }
  }
  /** 밭 한 칸: 풀밭(잠김) · 잡초 · 갈아 놓은 흙 · 심은 밭(마름/젖음) + 자라는 모습 */
  function drawPlot(e) {
    const d = e.data, w = e.w, dp = e.d, x0 = e.x - w / 2, y0 = e.y - dp;
    if (d.state === 'lock') {
      c.globalAlpha = 0.5; c.setLineDash([14, 12]); c.lineWidth = 5; c.strokeStyle = '#7a5a34'; rr(c, x0 + 6, y0 + 6, w - 12, dp - 12, 22); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
      emoji('🔒', e.x, e.y - dp / 2 + 26, 46);
      return;
    }
    const wet = d.wet, weed = d.state === 'weed';
    c.fillStyle = weed ? '#b79a6a' : wet ? '#7a5234' : '#b98a58'; rr(c, x0, y0, w, dp, 24); c.fill();
    c.lineWidth = 6; c.strokeStyle = weed ? '#9c8052' : wet ? '#5e3d24' : '#946a3e'; c.stroke();
    if (!weed) { // 고랑
      c.strokeStyle = wet ? 'rgba(60,36,20,.55)' : 'rgba(130,90,50,.5)'; c.lineWidth = 7; c.lineCap = 'round';
      for (let i = 1; i <= 3; i++) { const yy = y0 + (dp * i) / 4; c.beginPath(); c.moveTo(x0 + 22, yy); c.lineTo(x0 + w - 22, yy); c.stroke(); }
    } else { // 잡초
      c.strokeStyle = '#6aa84f'; c.lineWidth = 4; c.lineCap = 'round';
      for (let i = 0; i < 7; i++) { const px = x0 + 30 + ((w - 60) * ((i * 37) % 100)) / 100, py = y0 + 34 + ((dp - 50) * ((i * 61) % 100)) / 100; c.beginPath(); c.moveTo(px - 8, py); c.lineTo(px - 12, py - 16); c.moveTo(px, py); c.lineTo(px, py - 20); c.moveTo(px + 8, py); c.lineTo(px + 13, py - 15); c.stroke(); }
    }
    if (d.state !== 'sown') return;
    const im = pic(d.src), n = d.n || 3, hh = d.h || 70;
    for (let i = 0; i < n; i++) {
      const px = x0 + (w * (i + 0.5)) / n, py = e.y - dp * (i % 2 ? 0.2 : 0.42) + 4, sway = Math.sin(T * 1.6 + i + e.x) * 0.03;
      if (d.stage === 0) { c.fillStyle = wet ? '#4f321c' : '#7a5632'; c.beginPath(); c.ellipse(px, py - 6, 20, 10, 0, 0, 7); c.fill(); }
      else if (im) sprite(im, px, py, hh, i % 2 === 1, 1, sway);
      else emoji(d.emoji || '🌱', px, py, hh * 0.8);
    }
    if (d.ripe) { const k = (Math.sin(T * 3 + e.x) + 1) / 2; c.fillStyle = `rgba(255,240,150,${0.5 + k * 0.4})`; star(e.x + w * 0.36, y0 + 8, 9 + k * 4); star(e.x - w * 0.3, y0 + 26, 6 + k * 3); }
  }
  function star(x, y, r) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, rad = i % 2 ? r * 0.4 : r; c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); } c.closePath(); c.fill(); }
  function drawEnt(e) {
    if (e.kind === 'plot') return drawPlot(e);
    if (e.draw) return e.draw(c, e, GFX); // 제 손으로 그리는 것(그네 줄·시소 널)
    const im = pic(e.src), hop = e.hop > 0 ? Math.sin((0.4 - e.hop) * 7.85) * 12 : 0, bob = (e.wander || e.upd) && e.wm ? Math.abs(Math.sin(e.wb || 0)) * 6 : 0;
    const y = e.y - hop - bob - (e.lift || 0), flip = e.face === -1 !== !!e.flipArt;
    if (!e.flat && !e.noShadow) shadow(e.x, e.y, (e.col && (e.col.r || e.col.box[0] / 2.4)) || e.h * 0.26, 0.2);
    if (im && e.wear) drawWear(e.wear, e.x, y + (e.sink || 0), e.h, flip, true);
    if (im) { sprite(im, e.x, y + (e.sink || 0), e.h, flip, e.alpha, e.rot || (e.wander && e.wm ? Math.sin(e.wb || 0) * 0.05 : 0)); if (e.wear) drawWear(e.wear, e.x, y + (e.sink || 0), e.h, flip, false); }
    else if (e.emoji) { c.globalAlpha = e.alpha == null ? 1 : e.alpha; emoji(e.emoji, e.x, y, e.h * (e.emo || 0.8), flip); c.globalAlpha = 1; }
  }
  function drawTag(e) {
    if (e.kind === 'plot') { if (e.badge) badge(e.badge, e.x + e.w * 0.36, e.y - e.d - 6); return; }
    const bob = (e.wander && e.wm ? Math.abs(Math.sin(e.wb || 0)) * 6 : 0) + (e.lift || 0);
    const up = e.col && e.col.box && e.h > 200; // 큰 건물의 이름은 지붕 위에(문 앞에 선 사람을 가리지 않게)
    if (e.name) label(e.name, e.x, up ? e.y - e.h - 6 : e.y + 20, e.nameBg, e.nameFg, e.nameSize);
    if (e.badge) badge(e.badge, e.x + (e.bx || 0), e.y - e.h - (up && e.name ? 56 : 30) - bob + (e.by || 0));
  }
  function drawHero() {
    const h = S.hero, key = h.dir === 'left' || h.dir === 'right' ? 'side' : h.dir;
    const f = h.moving ? [1, 0, 2, 0][Math.floor(h.walk * 8) % 4] : 0;
    const suit = hooks.suit ? hooks.suit() : 'hero';
    const worn = suit !== 'hero' ? (key !== 'down' && heroArt(`hero_suit_${suit}_${key}`)) || heroArt(`hero_suit_${suit}`) : null;
    const usedSide = worn ? !!(key !== 'down' && heroArt(`hero_suit_${suit}_${key}`)) : true;
    let im = worn || (h.cheer > 0 ? heroArt('hero_cheer') : null);
    if (!im) im = heroArt(`hero_${key}_${f}`) || heroArt(`hero_${key}_0`) || heroArt('hero_down_0');
    if (S.ride) { // 놀이 기구에 탄 모습: 자리·기울기는 기구가 정한다
      const p = S.ride.pose(S.ride.t) || {}, rk = p.dir === 'left' || p.dir === 'right' ? 'side' : p.dir || 'down';
      const rw = suit !== 'hero' ? (rk !== 'down' && heroArt(`hero_suit_${suit}_${rk}`)) || heroArt(`hero_suit_${suit}`) : null;
      const rim = rw || heroArt(`hero_${rk}_${p.f || 0}`) || heroArt(`hero_${rk}_0`) || heroArt('hero_down_0');
      const side = rw ? !!(rk !== 'down' && heroArt(`hero_suit_${suit}_${rk}`)) : true;
      if (!p.air) shadow(p.x, p.y, 36, 0.24);
      if (rim) sprite(rim, p.x, p.y, HERO_H, side && p.dir === 'left', 1, p.rot || 0, p.sy); else emoji('🧒', p.x, p.y, HERO_H);
      return;
    }
    let rot = 0, y = h.y;
    if (h.cheer > 0) y -= Math.abs(Math.sin(h.cheer * 9)) * 26;
    else if (S.tool) rot = Math.sin(S.tool.t * 10) * 0.05;
    else if (h.moving) { y -= Math.abs(Math.sin(h.walk * 12.56)) * 7; if (worn || !heroArt(`hero_${key}_1`)) rot = Math.sin(h.walk * 12.56) * 0.07; }
    else y -= Math.sin(T * 2.4) * 1.5;
    shadow(h.x, h.y, 36, 0.24);
    if (im) sprite(im, h.x, y, HERO_H, usedSide && h.dir === 'left', 1, rot);
    else emoji('🧒', h.x, y, HERO_H);
    // 손에 든 것(괭이·물뿌리개·바구니)
    const t = S.tool, carry = !t && hooks.carry && hooks.carry();
    if (t) {
      const side = h.dir === 'left' ? -1 : 1, k = t.t / t.dur, sw = Math.sin(k * Math.PI * (t.swings || 3)) * (t.amp == null ? 0.7 : t.amp);
      const tx = h.x + side * 50, ty = y - 48, tim = pic(t.src);
      const go = !t.bare || t.t < t.cap; // 손을 쉬는 동안에는 도구가 아이 손가락 쪽에 있다
      c.save(); c.translate(tx, ty); c.rotate(side * (0.3 + sw)); if (side < 0) c.scale(-1, 1);
      if (!go) { /* 쉬는 중 */ } else if (tim) { const tw = tim.naturalWidth * (t.h / tim.naturalHeight); c.drawImage(tim, -tw / 2, -t.h * 0.75, tw, t.h); } else { c.font = `${t.h * 0.8}px ${EMOJI}`; c.textAlign = 'center'; c.fillText(t.emoji || '🔧', 0, 0); }
      c.restore();
      if (go && t.drops && Math.random() < 0.5) S.parts.push({ x: tx + side * 34, y: ty + 4, vx: side * (20 + Math.random() * 50), vy: 40, g: 500, life: 0, max: 0.5, color: 'rgba(120,200,255,.9)', size: 4 });
      if (go && t.dig && Math.random() < 0.25) S.parts.push({ x: tx + side * 26, y: h.y - 4, vx: (Math.random() - 0.5) * 120, vy: -120, g: 500, life: 0, max: 0.4, color: '#8a6238', size: 5 });
    } else if (carry) {
      const side = h.dir === 'left' ? -1 : 1, cim = pic(carry.src);
      if (h.dir !== 'up') { if (cim) sprite(cim, h.x + side * (carry.dx == null ? 44 : carry.dx), y - (carry.dy == null ? 30 : carry.dy), carry.h || 46, false); else emoji('🧺', h.x + side * 44, y - 30, 44); }
    }
    // 비 오는 날 쓴 무지개 우산: 머리 위를 덮고, 자루는 손까지 내려온다
    const uk = S.wet && hooks.umbrella && hooks.umbrella();
    if (uk) { const side = h.dir === 'left' ? 1 : -1; umbrella(c, h.x + side * 24, y - HERO_H - 2, 74, HERO_H * 0.62, side * -0.1 + Math.sin(T * 2.2) * 0.03, uk); }
  }
  /** 우산. (x, y) = 펼친 우산 아래 테두리의 가운데, r = 반지름, L = 자루 길이, kind = 무늬(rainbow·turtle·frog·ladybug·strawberry·melon·night·bee) */
  const RAINBOW = ['#ff5b5b', '#ff9f40', '#ffd43b', '#55c96a', '#4da8f5', '#8d6bf0'];
  const dot = (cx, x, y, rr, col) => { cx.fillStyle = col; cx.beginPath(); cx.arc(x, y, rr, 0, 7); cx.fill(); };
  function star5(cx, x, y, rr, col) { cx.fillStyle = col; cx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? rr * 0.45 : rr; cx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } cx.closePath(); cx.fill(); }
  // 무늬: 우산 천(둥근 지붕) 안쪽만 칠한다. top = 지붕 꼭대기(음수)
  const UMB_SKIN = {
    rainbow: (cx, r, top, xs) => RAINBOW.forEach((col, i) => { cx.beginPath(); cx.moveTo(0, top * 1.05); cx.lineTo(xs(i) - 1, 2); cx.lineTo(xs(i + 1) + 1, 2); cx.closePath(); cx.fillStyle = col; cx.fill(); }),
    turtle: (cx, r, top) => { // 거북이 등딱지: 초록 바탕에 육각형 무늬
      cx.fillStyle = '#5cb85c'; cx.fillRect(-r, top - 4, r * 2, -top + 6);
      cx.strokeStyle = '#2f7a34'; cx.lineWidth = 3; cx.fillStyle = '#7fd27a';
      const hex = (x, y, s) => { cx.beginPath(); for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i; cx.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); } cx.closePath(); cx.fill(); cx.stroke(); };
      hex(0, top * 0.5, r * 0.24); [-1, 1].forEach((k) => { hex(k * r * 0.5, top * 0.3, r * 0.2); hex(k * r * 0.86, top * 0.08, r * 0.15); });
      cx.fillStyle = '#e8c75a'; cx.fillRect(-r, -r * 0.1, r * 2, r * 0.14); },
    frog: (cx, r, top) => { // 개구리: 초록 바탕에 웃는 입과 발그레한 볼
      cx.fillStyle = '#6cc04a'; cx.fillRect(-r, top - 4, r * 2, -top + 6);
      dot(cx, -r * 0.5, top * 0.32, r * 0.12, '#ff9fb0'); dot(cx, r * 0.5, top * 0.32, r * 0.12, '#ff9fb0');
      cx.strokeStyle = '#2f6b25'; cx.lineWidth = 3; cx.beginPath(); cx.arc(0, top * 0.5, r * 0.3, 0.25, Math.PI - 0.25); cx.stroke(); },
    ladybug: (cx, r, top) => { // 무당벌레: 빨간 바탕에 검은 점
      cx.fillStyle = '#e8383d'; cx.fillRect(-r, top - 4, r * 2, -top + 6);
      cx.fillStyle = '#222'; cx.fillRect(-2, top - 4, 4, -top + 6);
      [[-0.55, 0.55], [0.55, 0.55], [-0.3, 0.25], [0.3, 0.25], [-0.78, 0.15], [0.78, 0.15]].forEach(([dx, dy]) => dot(cx, dx * r, top * dy, r * 0.11, '#222')); },
    strawberry: (cx, r, top) => { // 딸기: 빨간 바탕에 노란 씨, 위에 초록 잎
      cx.fillStyle = '#ff4d6d'; cx.fillRect(-r, top - 4, r * 2, -top + 6);
      for (let i = 0; i < 14; i++) { const a = Math.PI + (Math.PI * (i + 0.5)) / 14, q = i % 2 ? 0.45 : 0.75; cx.fillStyle = '#ffe066'; cx.beginPath(); cx.ellipse(Math.cos(a) * r * q, Math.sin(a) * -top * q, 2.6, 4, 0, 0, 7); cx.fill(); }
      cx.fillStyle = '#3fae49'; [-0.2, 0, 0.2].forEach((k) => { cx.beginPath(); cx.ellipse(k * r, top + 5, r * 0.14, 6, k * 3, 0, 7); cx.fill(); }); },
    melon: (cx, r, top) => { // 수박: 빨간 속살·까만 씨·초록 껍질 띠
      cx.fillStyle = '#ff5a6e'; cx.fillRect(-r, top - 4, r * 2, -top + 6);
      [[-0.5, 0.45], [0, 0.6], [0.5, 0.45], [-0.25, 0.22], [0.25, 0.22], [-0.75, 0.15], [0.75, 0.15]].forEach(([dx, dy]) => { cx.fillStyle = '#2a2a2a'; cx.beginPath(); cx.ellipse(dx * r, top * dy, 2.6, 4.4, dx * 0.6, 0, 7); cx.fill(); });
      cx.fillStyle = '#f4fff0'; cx.fillRect(-r, -r * 0.16, r * 2, r * 0.07); cx.fillStyle = '#3f9e3a'; cx.fillRect(-r, -r * 0.09, r * 2, r * 0.14); },
    night: (cx, r, top) => { // 별밤: 남색 하늘에 노란 별과 달
      cx.fillStyle = '#26337a'; cx.fillRect(-r, top - 4, r * 2, -top + 6);
      [[-0.55, 0.4, 0.1], [0.15, 0.62, 0.08], [0.6, 0.3, 0.09], [-0.2, 0.2, 0.06], [0.8, 0.1, 0.05], [-0.82, 0.1, 0.05]].forEach(([dx, dy, s]) => star5(cx, dx * r, top * dy, r * s, '#ffe066'));
      dot(cx, -r * 0.08, top * 0.45, r * 0.14, '#fff1a8'); dot(cx, -r * 0.02, top * 0.5, r * 0.13, '#26337a'); },
    bee: (cx, r, top) => { // 꿀벌: 노랑·검정 줄무늬
      cx.fillStyle = '#ffd43b'; cx.fillRect(-r, top - 4, r * 2, -top + 6);
      cx.fillStyle = '#2b2b2b'; [0.72, 0.42, 0.14].forEach((q) => cx.fillRect(-r, top * q - r * 0.06, r * 2, r * 0.12)); },
  };
  // 꼭지 장식: 거북이 머리 · 개구리 눈 · 무당벌레 머리 · 꿀벌 날개
  const UMB_TOP = {
    turtle: (cx, r, top) => { dot(cx, 0, top - 8, 9, '#8ad06a'); dot(cx, -3.5, top - 10, 1.8, '#222'); dot(cx, 3.5, top - 10, 1.8, '#222'); },
    frog: (cx, r, top) => [-1, 1].forEach((k) => { const x = k * r * 0.34, y = top * 0.82 - 6; dot(cx, x, y, r * 0.16, '#6cc04a'); dot(cx, x, y, r * 0.1, '#fff'); dot(cx, x + 1, y + 1, r * 0.05, '#222'); }),
    ladybug: (cx, r, top) => { dot(cx, 0, top - 5, 9, '#222'); cx.strokeStyle = '#222'; cx.lineWidth = 2; [-1, 1].forEach((k) => { cx.beginPath(); cx.moveTo(k * 3, top - 12); cx.lineTo(k * 9, top - 20); cx.stroke(); dot(cx, k * 9, top - 20, 2.5, '#222'); }); },
    bee: (cx, r, top) => [-1, 1].forEach((k) => { cx.fillStyle = 'rgba(220,240,255,.9)'; cx.strokeStyle = 'rgba(80,110,150,.6)'; cx.lineWidth = 1.5; cx.beginPath(); cx.ellipse(k * 11, top - 9, 10, 6, k * -0.5, 0, 7); cx.fill(); cx.stroke(); }),
  };
  function umbrella(cx, x, y, r, L, tilt, kind) {
    const n = RAINBOW.length, top = -r * 0.66, xs = (i) => -r + (2 * r * i) / n;
    cx.save(); cx.translate(x, y); cx.rotate(tilt || 0);
    cx.lineCap = 'round'; cx.strokeStyle = '#7a5434'; cx.lineWidth = 5; // 자루 · 손잡이
    cx.beginPath(); cx.moveTo(0, top); cx.lineTo(0, L); cx.arc(-9, L, 9, 0, Math.PI); cx.stroke();
    const dome = () => { cx.beginPath(); cx.moveTo(-r, 0); cx.ellipse(0, 0, r, -top, 0, Math.PI, Math.PI * 2); for (let i = n; i > 0; i--) cx.quadraticCurveTo((xs(i) + xs(i - 1)) / 2, -r * 0.16, xs(i - 1), 0); cx.closePath(); };
    cx.save(); dome(); cx.clip();
    (UMB_SKIN[kind] || UMB_SKIN.rainbow)(cx, r, top, xs);
    cx.strokeStyle = 'rgba(0,0,0,.12)'; cx.lineWidth = 1.5; for (let i = 1; i < n; i++) { cx.beginPath(); cx.moveTo(0, top); cx.lineTo(xs(i), 0); cx.stroke(); } // 살
    cx.fillStyle = 'rgba(255,255,255,.28)'; cx.beginPath(); cx.ellipse(-r * 0.32, top * 0.62, r * 0.26, -top * 0.2, -0.5, 0, 7); cx.fill(); // 반짝이는 빛
    cx.restore();
    dome(); cx.lineWidth = 3; cx.strokeStyle = 'rgba(70,40,60,.55)'; cx.stroke();
    if (UMB_TOP[kind]) UMB_TOP[kind](cx, r, top);
    else { cx.fillStyle = '#7a5434'; cx.beginPath(); cx.arc(0, top - 4, 5, 0, 7); cx.fill(); } // 꼭지
    cx.restore();
  }
  // 단짝 옷·장신구: 단짝 그림의 머리·목 위에, 등(망토·가방·날개)은 그림 뒤에 덧그린다. list = [{ slot, src, emoji, dy }]
  const WEAR_AT = { head: [0.8, 0.34], neck: [0.3, 0.22], back: [0.12, 0.72] };
  function drawWear(list, x, y, h, flip, back) {
    if (!list || !list.length) return;
    list.forEach((o) => {
      if ((o.slot === 'back') !== back) return;
      const A = WEAR_AT[o.slot] || WEAR_AT.head, wh = h * A[1] * (o.sc || 1), wy = y - h * (A[0] + (o.dy || 0)), im = o.src ? pic(o.src) : null;
      if (im) sprite(im, x + (o.dx || 0) * h * (flip ? -1 : 1), wy, wh, flip, back ? 0.96 : 1);
      else if (o.emoji) emoji(o.emoji, x, wy - wh / 2, wh * 0.9, flip);
    });
  }
  function drawPal() {
    const k = hooks.pal && hooks.pal();
    if (!k) return;
    const p = S.pal, o = p.pose || {}, snooze = (o.sleep || (p.stay && p.stay.sleep && !p.ctl)) && k.sleep ? pic(k.sleep) : null; // 자는 모습 그림이 있으면 그것으로
    if (o.hide) { p.name = ''; return; }
    const im = snooze || pic(o.src || k.src), kh = (k.h || 96) * (snooze ? (snooze.naturalWidth > snooze.naturalHeight * 1.15 ? 0.62 : 0.92) : 1) * (o.sc || 1); // 누운 그림은 낮게, 앉아서 조는 그림은 제 키로
    const lift = (o.lift || 0) + (snooze ? 0 : (k.fly ? 34 + Math.sin(T * 3) * 8 : p.moving ? Math.abs(Math.sin(p.bob)) * (o.bob == null ? 18 : o.bob) : 0) + (p.hopT > 0 ? Math.abs(Math.sin(p.hopT * 9)) * 22 : 0));
    if (!o.air) shadow(p.x, p.y, 28, 0.18);
    const fl = snooze ? p.face === 1 : (p.face === -1) !== !!k.right, wear = snooze || o.noWear ? null : k.wear;
    if (im && wear) drawWear(wear, p.x, p.y - lift, kh, fl, true);
    if (im) sprite(im, p.x, p.y - lift, kh, fl, 1, o.rot || 0);
    if (im && wear) drawWear(wear, p.x, p.y - lift, kh, fl, false);
    if (!im) emoji(k.emoji || '🐣', p.x, p.y - lift, kh, p.face === 1); // 그림이 없을 때만 이모지 — 옷을 안 입은 단짝 위에 🐣 가 덧그려지던 버그
    p.top = p.y - lift - kh - 12; p.name = o.noName || snooze ? '' : k.name; p.h = kh;
  }
  /** 물결: 개울·바다·연못이 살아 움직인다(다리 위에는 그리지 않는다) */
  function drawWater(cx, cy, vw, vh) {
    const g = S.area.ground || {};
    if (!(g.rivers || g.ponds)) return;
    c.save(); c.beginPath(); c.rect(cx, cy, vw, vh); (g.bridges || []).forEach((b) => c.rect(b.x - 12, b.y - 12, b.w + 24, b.h + 24)); c.clip('evenodd');
    (g.rivers || []).forEach((r) => {
      c.setLineDash([26, 84]); c.lineDashOffset = -T * 38; stroke(c, r.pts.map(([px, py]) => [px, py + r.w * 0.14]), 5, 'rgba(255,255,255,.55)');
      c.setLineDash([14, 96]); c.lineDashOffset = -T * 56 - 40; stroke(c, r.pts.map(([px, py]) => [px, py - r.w * 0.04]), 4, 'rgba(255,255,255,.4)');
      c.setLineDash([]);
      if (r.w > 300) { // 바다: 모래밭으로 밀려왔다 나가는 물결
        const top = r.pts[0][1] - r.w / 2, sw = Math.sin(T * 1.1) * 12, x0 = Math.max(r.pts[0][0], Math.floor(cx / 40) * 40), x1 = Math.min(r.pts[r.pts.length - 1][0], cx + vw + 40);
        [[8, 9, 0.8], [46, 6, 0.45]].forEach(([off, lw, al], n) => {
          c.beginPath(); for (let px = x0; px <= x1; px += 40) { const py = top + off + sw * (n ? 0.6 : 1) + Math.sin(px * 0.02 + T * 1.6 + n) * 7; if (px === x0) c.moveTo(px, py); else c.lineTo(px, py); }
          c.lineWidth = lw; c.strokeStyle = `rgba(255,255,255,${al})`; c.lineCap = 'round'; c.stroke();
        });
      }
    });
    (g.ponds || []).forEach((p) => { for (let i = 0; i < 2; i++) { const t = (T * 0.35 + i * 0.5) % 1; c.beginPath(); c.ellipse(p.x + (i ? p.rx * 0.3 : -p.rx * 0.25), p.y + (i ? p.ry * 0.2 : -p.ry * 0.1), p.rx * (0.1 + 0.3 * t), p.ry * (0.1 + 0.3 * t), 0, 0, 7); c.strokeStyle = `rgba(255,255,255,${0.55 * (1 - t)})`; c.lineWidth = 4; c.stroke(); } });
    c.restore();
  }
  /** 오늘 할 일이 있는 곳: 화면 안이면 발밑에 노란 고리, 화면 밖이면 가장자리에 그쪽을 가리키는 화살표 */
  function guideRing(g) {
    const t = (T * 0.9) % 1, y = g.flat ? g.y - (g.d || 0) / 2 : g.y, r = 44 + t * 50;
    c.strokeStyle = `rgba(255,208,48,${0.95 * (1 - t)})`; c.lineWidth = 7; c.beginPath(); c.ellipse(g.x, y, r, r * 0.5, 0, 0, 7); c.stroke();
  }
  function guideArrow(g, cx, cy) {
    const sx = (g.x - cx) * scale, sy = (g.y - (g.flat ? (g.d || 0) / 2 : (g.h || 0) * 0.5) - cy) * scale;
    const mT = 118, mB = 92, mL = 40, mR = 40;
    if (sx > mL && sx < W - mR && sy > mT - 50 && sy < H - mB + 40) return;
    const px = Math.max(mL, Math.min(W - mR, sx)), py = Math.max(mT, Math.min(H - mB, sy));
    const ang = Math.atan2(sy - py, sx - px), bob = Math.sin(T * 5) * 7, k = 0.9 * big();
    c.save(); c.translate(px + Math.cos(ang) * bob, py + Math.sin(ang) * bob); c.rotate(ang); c.scale(k, k);
    c.beginPath(); c.moveTo(22, 0); c.lineTo(-12, -19); c.lineTo(-3, 0); c.lineTo(-12, 19); c.closePath();
    c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.lineWidth = 7; c.stroke(); c.fillStyle = '#ffc928'; c.fill(); c.strokeStyle = 'rgba(150,92,8,.6)'; c.lineWidth = 1.6; c.stroke();
    c.restore();
  }
  /** 하늘을 가로지르는 새 떼(낮, 맑은 날) */
  function drawBirds(sky) {
    if (!sky.birds) { S.birds = null; return; }
    if (S.birdT == null) S.birdT = 2 + Math.random() * 5;
    if (!S.birds) { S.birdT -= 0.016; if (S.birdT > 0) return; const dir = Math.random() < 0.5 ? 1 : -1; S.birds = { x: dir > 0 ? -70 : W + 70, y: H * (0.2 + Math.random() * 0.3), dir, v: 80 + Math.random() * 50, n: 3 + Math.floor(Math.random() * 3) }; }
    const b = S.birds; b.x += b.dir * b.v * 0.016;
    c.lineCap = 'round'; c.lineWidth = 3.2; c.strokeStyle = 'rgba(58,48,70,.82)';
    for (let i = 0; i < b.n; i++) {
      const bx = b.x - b.dir * Math.ceil(i / 2) * 30, by = b.y + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 15 + Math.sin(T * 2 + i) * 3, fl = Math.sin(T * 11 + i * 1.7) * 7;
      c.beginPath(); c.moveTo(bx - 12, by - fl); c.quadraticCurveTo(bx - 5, by - 5 - fl * 0.3, bx, by); c.quadraticCurveTo(bx + 5, by - 5 - fl * 0.3, bx + 12, by - fl); c.stroke();
    }
    if (b.x < -160 || b.x > W + 160) { S.birds = null; S.birdT = 9 + Math.random() * 12; }
  }
  /** 풀밭 위의 나비(봄·여름 낮)와 반딧불이(밤) */
  const WING = ['#ffd84a', '#ff9ec4', '#ffffff', '#9ad0ff', '#ffb86a'];
  function drawFlutter(kind, cx, cy, vw, vh) {
    if (!kind) { if (S.flies.length) S.flies = []; return; }
    const fl = S.flies;
    while (fl.length < 7) fl.push({ x: cx + Math.random() * vw, y: cy + Math.random() * vh, p: Math.random() * 6, k: fl.length });
    fl.forEach((f) => {
      f.p += 0.016; f.x += Math.cos(f.p * 0.9 + f.k) * 0.9 + Math.sin(f.p * 2.3) * 0.5; f.y += Math.sin(f.p * 0.7 + f.k * 2) * 0.7;
      if (f.x < cx - 160 || f.x > cx + vw + 160 || f.y < cy - 160 || f.y > cy + vh + 160) { f.x = cx + Math.random() * vw; f.y = cy + Math.random() * vh; }
      if (kind === 'firefly') { const a = 0.35 + 0.65 * Math.abs(Math.sin(f.p * 1.6 + f.k)); c.fillStyle = `rgba(255,244,150,${a * 0.35})`; c.beginPath(); c.arc(f.x, f.y, 14, 0, 7); c.fill(); c.fillStyle = `rgba(255,250,190,${a})`; c.beginPath(); c.arc(f.x, f.y, 4.5, 0, 7); c.fill(); return; }
      const w = Math.abs(Math.sin(T * 13 + f.k * 2)) * 9 + 2;
      c.fillStyle = WING[f.k % WING.length]; c.strokeStyle = 'rgba(90,60,40,.55)'; c.lineWidth = 1.2;
      [-1, 1].forEach((s) => { c.beginPath(); c.ellipse(f.x + s * w * 0.5, f.y - 3, w * 0.55, 8, s * 0.35, 0, 7); c.fill(); c.stroke(); });
      c.fillStyle = '#5a4030'; c.fillRect(f.x - 1, f.y - 9, 2, 12);
    });
  }
  function render() {
    const a = S.area, k = dpr * scale;
    const cx = Math.round(S.cam.x * k) / k, cy = Math.round(S.cam.y * k) / k, vw = W / scale, vh = H / scale;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = a.bg || '#8fd16a'; c.fillRect(0, 0, W, H);
    c.setTransform(k, 0, 0, k, -cx * k, -cy * k);
    const q = Math.min(2, Math.max(0.75, Math.round(k * 4) / 4));
    for (let ty = Math.floor(cy / TILE); ty * TILE < cy + vh; ty++) for (let tx = Math.floor(cx / TILE); tx * TILE < cx + vw; tx++) {
      if (tx < 0 || ty < 0 || tx * TILE >= a.w || ty * TILE >= a.h) continue;
      c.drawImage(tile(tx, ty, q), tx * TILE, ty * TILE, TILE + 0.5, TILE + 0.5);
    }
    drawWater(cx, cy, vw, vh);
    const sky = (hooks.sky && hooks.sky()) || {}, gd = hooks.guide && !S.busy ? hooks.guide() : null;
    S.wet = !!sky.rain;
    if (gd) guideRing(gd);
    if (S.tap) { const t = S.tap.t / 0.6; c.strokeStyle = `rgba(255,255,255,${1 - t})`; c.lineWidth = 5; c.beginPath(); c.ellipse(S.tap.x, S.tap.y, 18 + t * 30, (18 + t * 30) * 0.5, 0, 0, 7); c.stroke(); }
    const pad = 420;
    const vis = S.ents.filter((e) => e.x > cx - pad && e.x < cx + vw + pad && e.y > cy - 40 && e.y < cy + vh + pad + (e.h || 0));
    vis.filter((e) => e.flat).forEach(drawEnt);
    const list = vis.filter((e) => !e.flat).map((e) => ({ y: e.z != null ? e.z : e.y, e }));
    list.push({ y: S.ride ? (S.ride.pose(S.ride.t) || {}).z || S.hero.y : S.hero.y, hero: 1 }, { y: S.pal.pose && S.pal.pose.z != null ? S.pal.pose.z : S.pal.y, pal: 1 });
    list.sort((p, q2) => p.y - q2.y);
    list.forEach((o) => (o.hero ? drawHero() : o.pal ? drawPal() : drawEnt(o.e)));
    vis.forEach(drawTag);
    if (S.pal.name) label(S.pal.name, S.pal.x, S.pal.top, 'rgba(255,255,255,.8)', '#4a3424', 18);
    const hn = hooks.heroName && hooks.heroName();
    if (hn && !S.ride) label(hn, S.hero.x, S.hero.y + 22, 'rgba(255,255,255,.85)', '#4a3424', 20);
    drawFlutter(sky.flutter, cx, cy, vw, vh);
    // 반짝이 · 떠오르는 글자
    S.parts.forEach((p) => {
      const t = p.life / p.max;
      if (p.txt) { c.globalAlpha = 1 - t * t; c.font = `900 ${p.size}px ${FONT}`; c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = 'rgba(60,40,20,.75)'; c.strokeText(p.txt, p.x, p.y); c.fillStyle = p.color; c.fillText(p.txt, p.x, p.y); c.globalAlpha = 1; return; }
      c.globalAlpha = p.dust ? (1 - t) * 0.8 : 1 - t; c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.size * (p.dust ? 1 + t * (p.grow ? p.grow / p.size : 1.2) : 1 - t * 0.5), 0, 7); c.fill(); c.globalAlpha = 1;
    });
    // 하루의 빛 · 날씨
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBirds(sky);
    if (sky.tint) { c.globalCompositeOperation = 'multiply'; c.fillStyle = sky.tint; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
    if (sky.lamp) {
      c.globalCompositeOperation = 'screen';
      S.ents.forEach((e) => {
        if (!e.glow) return;
        const sx = (e.x - cx) * scale, sy = (e.y - e.h * (e.glowY || 0.8) - cy) * scale, r = e.glow * scale;
        if (sx < -r || sx > W + r || sy < -r || sy > H + r) return;
        const g = c.createRadialGradient(sx, sy, 0, sx, sy, r); g.addColorStop(0, `rgba(255,214,130,${0.75 * sky.lamp})`); g.addColorStop(1, 'rgba(255,200,110,0)');
        c.fillStyle = g; c.fillRect(sx - r, sy - r, r * 2, r * 2);
      });
      c.globalCompositeOperation = 'source-over';
    }
    if (sky.rain) {
      if (S.rain.length < 90) S.rain.push({ x: Math.random() * (W + 200), y: -20, v: 700 + Math.random() * 400 });
      c.strokeStyle = 'rgba(190,225,255,.65)'; c.lineWidth = 2; c.beginPath();
      for (let i = S.rain.length - 1; i >= 0; i--) { const r = S.rain[i]; r.y += r.v * 0.016; r.x -= r.v * 0.004; c.moveTo(r.x, r.y); c.lineTo(r.x - 5, r.y + 18); if (r.y > H) { r.y = -20; r.x = Math.random() * (W + 200); } }
      c.stroke();
    } else if (S.rain.length) S.rain = [];
    if (sky.snow) { // 겨울 눈: 천천히 흔들리며 내린다
      const fl = S.snowf || (S.snowf = []);
      if (fl.length < 70) fl.push({ x: Math.random() * W, y: -10 - Math.random() * H * (fl.length ? 0 : 1), v: 40 + Math.random() * 50, r: 2 + Math.random() * 3, p: Math.random() * 6 });
      c.fillStyle = 'rgba(255,255,255,.92)'; c.beginPath();
      fl.forEach((f) => { f.y += f.v * 0.016; f.p += 0.03; f.x += Math.sin(f.p) * 0.6; if (f.y > H + 6) { f.y = -8; f.x = Math.random() * W; } c.moveTo(f.x + f.r, f.y); c.arc(f.x, f.y, f.r, 0, 6.3); });
      c.fill();
    } else if (S.snowf && S.snowf.length) S.snowf = [];
    if (sky.drift) { // 봄 꽃잎 · 가을 잎: 바람에 비스듬히 날린다
      const fl = S.drift || (S.drift = []);
      if (fl.length < 26) fl.push({ x: Math.random() * (W + 160), y: -10 - Math.random() * H * (fl.length ? 0 : 1), v: 34 + Math.random() * 40, r: 4 + Math.random() * 3, p: Math.random() * 6, k: Math.floor(Math.random() * sky.drift.length) });
      fl.forEach((f) => {
        f.y += f.v * 0.016; f.p += 0.045; f.x += Math.sin(f.p) * 0.9 - 0.5; if (f.y > H + 8) { f.y = -8; f.x = Math.random() * (W + 160); }
        c.fillStyle = sky.drift[f.k % sky.drift.length]; c.beginPath(); c.ellipse(f.x, f.y, f.r, f.r * 0.55, f.p, 0, 6.3); c.fill();
      });
    } else if (S.drift && S.drift.length) S.drift = [];
    if (gd) guideArrow(gd, cx, cy);
    if (S.fade > 0.01) { c.fillStyle = `rgba(255,250,235,${S.fade})`; c.fillRect(0, 0, W, H); }
  }
  function frame(now) {
    if (!on) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (!W || !H) { fit(); if (!W) return; }
    S.frames++; S.fps += ((1 / Math.max(dt, 0.001)) - S.fps) * 0.05;
    update(dt);
    render();
  }

  // ── 바깥에서 쓰는 것 ──
  function init(canvas, h) {
    cv = canvas; c = cv.getContext('2d'); hooks = h;
    try { FONT = getComputedStyle(document.body).fontFamily || FONT; } catch (e) { /* 괜찮다 */ }
    bind();
  }
  function norm(list) {
    return list.map((e) => Object.assign({ h: 120, hop: 0, ox: e.x, oy: e.y, wt: Math.random() * 3, face: 1 }, e));
  }
  /** 한 곳을 연다. area = { id, name, w, h, walk, ground, blocks, exits }, ents = 세울 것들 */
  function load(area, ents, x, y) {
    S.area = area; prep(area);
    S.ents = norm(ents);
    rebuild();
    toolEnd();
    const h = S.hero;
    h.x = x; h.y = y; h.moving = false; h.stuck = 0; h.cheer = 0; h.dir = 'down';
    S.pal.x = x - 60; S.pal.y = y + 10; S.pal.ctl = null; S.pal.pose = null;
    S.path = null; S.goal = null; S.tap = null; S.near = null; S.parts = []; S.tool = null; S.ride = null; S.busy = false; S.keys = {}; S.stick = null; S.ptr = null;
    S.fade = 1; S.fadeTo = 0;
    fit();
    if (hooks.near) hooks.near(null);
  }
  /** 서 있는 것만 바꾼다(밭이 자랐다, 건물이 섰다…). 어슬렁거리던 주민은 있던 자리를 지킨다 */
  function setEnts(ents) {
    const old = {}; S.ents.forEach((e) => { if ((e.wander || e.hi) && e.id) old[e.id] = e; });
    S.ents = norm(ents).map((e) => { const o = old[e.id]; return !o ? e : e.wander ? Object.assign(e, { x: o.x, y: o.y, face: o.face, wt: o.wt, wm: o.wm, tx: o.tx, ty: o.ty, hiT: o.hiT }) : Object.assign(e, { hiT: o.hiT }); });
    rebuild();
    S.near = null; if (hooks.near) hooks.near(null);
  }
  function active(v) {
    if (v === on) return;
    on = v;
    cancelAnimationFrame(raf);
    if (on) { last = performance.now(); requestAnimationFrame(() => { fit(); raf = requestAnimationFrame(frame); }); }
    else { S.keys = {}; S.stick = null; S.ptr = null; }
  }
  // ── 도구 쓰기(괭이질·물 주기·줍기…): 저절로 하지 않고 아이가 손으로 한 번 할 때마다 그만큼 움직인다(touch.js). 다 하면 done ──
  // 몸짓은 o.hand 로 정한다. 없으면 하는 일의 글(o.tip)이나 도구 모양에서 고른다:
  //   dig 아래로 파기 · pour 기울여 흔들기 · pick 땅에서 주워 바구니로 · put 땅에 내려놓기 · wear 몸에 걸치기 · lift 위로 들기 · pull 옆으로 당기기 · net 휙 휘두르기 · rub 쓱쓱 · look 돋보기로 보기
  const HANDTIP = { dig: '땅을 아래로 콕콕 파요', pour: '잡고 살살 흔들어 뿌려요', pick: '잡아서 나에게 담아요', put: '잡아서 땅에 놓아요', wear: '잡아서 몸에 입혀요', lift: '위로 번쩍 들어요', pull: '옆으로 쭉 당겨요', net: '휙 휘둘러요', rub: '쓱쓱 문질러요', look: '가까이 대고 살펴봐요' };
  const HANDOF = [[/입기|두르기|쓰기/, 'wear'], [/찾기|사기|줍기|담기/, 'pick'], [/세우기|쌓기|긷기|들기/, 'lift'], [/살펴|지켜|보기/, 'look'], [/뿌려/, 'pour'], [/버리기|놓기|심기/, 'put'], [/캐기|파기|뽑기/, 'dig'], [/열기|돌아가기/, 'pull']];
  let toolHands = null, toolZoom = false;
  function toolEnd() { if (cv && cv.parentNode) cv.parentNode.classList.remove('by-hand'); if (toolHands) { toolHands.stop(); toolHands = null; } if (toolZoom) { toolZoom = false; closeOn = false; } }
  function handTool(o) {
    const H = window.Hands, host = cv && cv.parentNode; if (!H || !host) return false;
    const words = (o.tip || '').split(' '), h = S.hero, side = h.dir === 'left' ? -1 : 1;
    const kind = o.hand || (HANDOF.find((x) => x[0].test(o.tip || '')) || [0, o.dig ? 'dig' : o.drops ? 'pour' : 'put'])[1];
    const n = o.n || { dig: 3, lift: 2, pull: 2, wear: 1, look: 1, put: 1 }[kind] || 2;
    const at = (x, y, r) => { const b = cv.getBoundingClientRect(); return { x: b.left + (x - S.cam.x) * scale, y: b.top + (y - S.cam.y) * scale, r: r * scale }; };
    const me = () => at(h.x, h.y - 62, 56), land = () => at(h.x + side * 104, h.y - 26, 56), hand = () => at(h.x - side * 110, h.y - 70, 50);
    const emo = o.tip && !o.src ? words[0] : o.emoji || '🤲', html = o.src ? H.img(o.src) : H.emo(emo);
    const G = H.kit({ item: () => ({ html, size: 84 }), spot: (q) => q });
    const g = { dig: () => Object.assign(G.swipe('down', land, { need: 56 }), { item: { html, size: 84 }, at: land }), pour: () => G.shake(land, 1, { at: hand, bits: o.drops || /[💧🪣]/u.test(emo) ? ['💧'] : ['✨'] }), pick: () => G.drag(1, me, { from: land }), put: () => G.drag(1, land, { from: hand }), wear: () => G.drag(1, me, { from: land }),
      lift: () => Object.assign(G.swipe('up', land, { need: 56 }), { item: { html, size: 84 }, at: land }), pull: () => G.swipe('h', land, { need: 60 }), net: () => Object.assign(G.swipe('any', land, { need: 70 }), { item: { html, size: 90 }, at: land }), rub: () => G.rub(o.on === 'me' ? me : land, 1, { at: hand, bits: ['🫧', '✨'] }), look: () => G.drag(1, land, { from: hand, dwell: 500 }) }[kind]();
    S.tool.cap = 0; S.tool.bare = 1; host.classList.add('by-hand'); // 손으로 하는 동안 위쪽 단추와 말풍선을 치운다
    if (!closeOn) { closeOn = true; toolZoom = true; }
    const mine = S.tool;
    toolHands = H.start({ host, bar: 1, n, tip: o.tip || `${emo === '🤲' ? '👆' : o.emoji || emo} ${HANDTIP[kind]}`, g, sfx: hooks.sfx || (() => {}), step: (i) => { mine.cap = (mine.dur * (i + 1)) / n; return new Promise((res) => setTimeout(res, 160)); }, done: () => { mine.cap = mine.dur; } });
    return true;
  }
  function tool(o) { toolEnd(); S.busy = true; S.path = null; S.goal = null; S.tool = Object.assign({ t: 0, dur: 1, h: 70, cap: 1e9 }, o); if (!o.auto) handTool(o); }
  /** 다른 곳으로: 화면이 밝아졌다가 fn 이 새 곳을 연다 */
  function fadeOut(fn) { S.busy = true; S.fadeTo = 1; S.after = fn; }
  /** 놀이 기구에 탄다: pose(t) 가 그때그때의 자리 {x,y,rot,dir,z,air} 를 알려 준다. 내리면 off(x, y) */
  function ride(pose) { S.busy = true; S.path = null; S.goal = null; S.ride = { t: 0, pose }; }
  function off(x, y, dir) { S.ride = null; S.busy = false; if (x != null) { S.hero.x = x; S.hero.y = y; } if (dir) S.hero.dir = dir; }
  const GFX = { sprite, shadow, emoji, pic, rr, umbrella, get T() { return T; } };
  const ent = (id) => S.ents.find((e) => e.id === id);
  function walkTo(id, look) { const e = ent(id); if (e && !S.busy) { S.hero.chase = 0; goTo(e, look); return true; } return false; } // look: 가기만 하고 누르지는 않는다

  window.World = {
    umbrella: (cx, x, y, r, L, tilt, kind) => umbrella(cx, x, y, r, L, tilt, kind),
    init, load, setEnts, jump: (x, y, dir) => { S.hero.x = x; S.hero.y = y; S.path = null; S.goal = null; if (dir) S.hero.dir = dir; S.pal.x = x - 60; S.pal.y = y + 10; centerCam(true); S.fade = 1; S.fadeTo = 0; }, active, act, tool, fadeOut, walkTo, ent, fit, warm, ride, off, pal: () => S.pal, now: () => T, blocked: (x, y) => blocked(x, y), path: (x, y, from) => findPath(x, y, from),
    burst: (x, y, n, colors) => burst(x, y, n, colors), float: floatText,
    cheer: (t) => { S.hero.cheer = t || 1.2; },
    hero: () => S.hero, pos: () => (S.area ? { area: S.area.id, x: Math.round(S.hero.x), y: Math.round(S.hero.y) } : null),
    get busy() { return S.busy; }, set busy(v) { S.busy = !!v; },
    get on() { return on; },
    closer: (v) => { closeOn = !!v; }, toWorld: (px, py) => toWorld(px, py), camAt: (x, y) => { S.camFree = x == null ? null : { x, y }; }, palStay: (o) => { S.pal.stay = o || null; }, palCtl: (f) => { S.pal.ctl = f || null; if (!f) S.pal.pose = null; }, view: () => ({ scale, W, H, cx: S.cam.x, cy: S.cam.y }),
    _s: S, _tap: tap, _findPath: findPath, _blocked: blocked, _view: () => ({ scale, W, H, dpr }),
  };
})();
