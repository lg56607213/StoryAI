/* 위에서 내려다보는 모험 화면 — 상하좌우로 걸어 다니는 지도(방·마을·숲).
   window.RPG.init(canvas, hooks) 로 한 번 준비하고, enter({...}) 로 장면을 연다.
   조작: 화면을 누르면 그곳으로 걸어간다(길 찾기) · 끌면 조이스틱 · 방향키/WASD · 스페이스(말 걸기)
   그림: assets/ep1/index.js(window.EP1_ART)에 있으면 그 그림을, 없으면 rpg_art.js 의 손그림을 쓴다. */
(function () {
  const M = window.MAPS, KIND = M.KIND, Art = window.RPGArt;
  const ART = window.EP1_ART || {};
  const HR = 22, SPEED = 320, REACH = 112, CELL = 40, HERO_H = 150;
  const CHEST = 2; // 보물 상자에서 나오는 별
  const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  let cv, c, W = 0, H = 0, dpr = 1, scale = 1, hooks = {};
  let on = false, raf = 0, last = 0, T = 0;

  const imgs = {};
  /** 그림 파일. 없거나 아직 덜 받았으면 null */
  function img(id) {
    const a = ART[id];
    if (!a) return null;
    let im = imgs[id];
    if (!im || im._src !== a.src) { im = imgs[id] = new Image(); im._src = a.src; im.src = a.src; } // 캐릭터를 바꾸면 그림 주소가 달라진다
    return im.complete && im.naturalWidth ? im : null;
  }
  const grounds = {};
  let heroSvgImg = null, byeolFace = null;

  const S = {
    map: null, ents: [], cols: [], grid: null, gw: 0, gh: 0,
    hero: { x: 0, y: 0, dir: 'down', walk: 0, moving: false, cheer: 0, stuck: 0 },
    pals: [], trail: [], cam: { x: 0, y: 0 }, path: null, goal: null, tap: null, parts: [], flies: [], motes: [],
    obj: null, talk: {}, show: {}, got: {}, near: null, fade: 0, fadeTo: 0, busy: false, keys: {}, stick: null, ptr: null,
    warp: null, foot: 0, after: null,
  };

  // ── 지도 불러오기 ──
  function loadMap(id) {
    const map = S.map = M.maps[id];
    S.ents = map.ents.filter((e) => !e.opt || S.show[e.id]).map((e) => {
      const kd = KIND[e.kind] || {};
      const o = Object.assign({ h: kd.h || 120, hop: 0, li: 0, ox: e.x, oy: e.y, wt: 1 + Math.random() * 2 }, e);
      o.flat = !!kd.flat;
      o.art = e.k === 'npc' ? `npc_${e.id}${typeof S.show[e.id] === 'string' ? '_' + S.show[e.id] : ''}` : e.k === 'portal' ? 'prop_portal' : `prop_${e.kind}`;
      if (e.k === 'portal') o.h = KIND.portal.h;
      if (e.k === 'chest' && S.got[e.id]) o.open = true;
      return o;
    });
    // 막힌 곳
    S.cols = [];
    S.ents.forEach((e) => {
      const kd = KIND[e.kind] || {};
      if (kd.r) S.cols.push({ x: e.x, y: e.y - kd.r * 0.4, rx: kd.r, ry: kd.r * 0.6 });
      else if (kd.box) S.cols.push({ x0: e.x - kd.box[0] / 2, y0: e.y - kd.box[1], x1: e.x + kd.box[0] / 2, y1: e.y });
      else if (e.k === 'npc' && !e.wander) S.cols.push({ x: e.x, y: e.y - 10, rx: 30, ry: 20 });
    });
    (map.blocks || []).forEach(([x0, y0, x1, y1]) => S.cols.push({ x0, y0, x1, y1 }));
    ((map.ground || {}).ponds || []).forEach((p) => S.cols.push({ x: p.x, y: p.y, rx: p.rx - 6, ry: p.ry - 6 }));
    // 길 찾기 격자
    S.gw = Math.ceil(map.w / CELL); S.gh = Math.ceil(map.h / CELL);
    S.grid = new Uint8Array(S.gw * S.gh);
    for (let gy = 0; gy < S.gh; gy++) for (let gx = 0; gx < S.gw; gx++) S.grid[gy * S.gw + gx] = blocked(gx * CELL + CELL / 2, gy * CELL + CELL / 2) ? 1 : 0;
    // 나비·빛 알갱이
    const R = M.rng(map.w + map.h + id.length);
    S.flies = id === 'room' || map.noFlies ? [] : Array.from({ length: 6 }, () => ({ hx: 200 + R() * (map.w - 400), hy: 320 + R() * (map.h - 640), p: R() * 6, c: R() < 0.5 ? '#ff9ac0' : '#ffe066' }));
    S.motes = id === 'forest' || map.motes ? Array.from({ length: map.motes || 26 }, () => ({ x: R() * map.w, y: R() * map.h, p: R() * 6 })) : [];
    S.parts = []; S.path = null; S.goal = null; S.near = null; S.tap = null;
    fit();
    if (hooks.music) hooks.music(map.music);
  }
  function ground() {
    const id = S.map.id, im = img(`map_${id}`);
    if (im) return im;
    return grounds[id] || (grounds[id] = Art.ground(S.map));
  }
  function mini() {
    const g = ground();
    if (S.map._mini && S.map._miniSrc === g) return S.map._mini;
    const m = document.createElement('canvas'); m.width = 240; m.height = Math.round(240 * S.map.h / S.map.w);
    m.getContext('2d').drawImage(g, 0, 0, m.width, m.height);
    S.map._miniSrc = g;
    return (S.map._mini = m);
  }

  function blocked(x, y) {
    const w = S.map.walk;
    if (x < w[0] || x > w[2] || y < w[1] || y > w[3]) return true;
    for (let i = 0; i < S.cols.length; i++) {
      const o = S.cols[i];
      if (o.rx) { const dx = (x - o.x) / (o.rx + HR), dy = (y - o.y) / (o.ry + HR * 0.6); if (dx * dx + dy * dy < 1) return true; }
      else if (x > o.x0 - HR && x < o.x1 + HR && y > o.y0 - HR * 0.5 && y < o.y1 + HR * 0.6) return true;
    }
    return false;
  }

  // ── 길 찾기 (A*) ──
  const cellOf = (v) => Math.max(0, Math.floor(v / CELL));
  function freeNear(gx, gy, px, py) {
    if (!S.grid[gy * S.gw + gx]) return [gx, gy];
    let best = null, bd = 1e9;
    for (let r = 1; r <= 9 && !best; r++) {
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
    for (let i = 1; i <= n; i++) if (blocked(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false;
    return true;
  }
  function findPath(tx, ty) {
    const h = S.hero, gw = S.gw, gh = S.gh;
    if (!blocked(tx, ty) && clearLine(h.x, h.y, tx, ty)) return [[tx, ty]];
    const goal = freeNear(Math.min(gw - 1, cellOf(tx)), Math.min(gh - 1, cellOf(ty)), tx, ty);
    const start = freeNear(Math.min(gw - 1, cellOf(h.x)), Math.min(gh - 1, cellOf(h.y)), h.x, h.y);
    if (!goal || !start) return null;
    const N = gw * gh, g = new Float32Array(N).fill(1e9), f = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const si = start[1] * gw + start[0], gi = goal[1] * gw + goal[0];
    const heur = (i) => Math.hypot((i % gw) - goal[0], Math.floor(i / gw) - goal[1]);
    const open = [si]; g[si] = 0; f[si] = heur(si);
    while (open.length) {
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
        if (!clearLine(cx * CELL + CELL / 2, cy * CELL + CELL / 2, nx * CELL + CELL / 2, ny * CELL + CELL / 2)) continue; // 칸 사이에 낀 나무·돌
        const ng = g[cur] + (dx && dy ? 1.414 : 1);
        if (ng < g[ni]) { g[ni] = ng; f[ni] = ng + heur(ni); from[ni] = cur; open.push(ni); }
      }
    }
    if (from[gi] < 0 && gi !== si) return null;
    let pts = [];
    for (let i = gi; i >= 0; i = from[i]) pts.push([(i % gw) * CELL + CELL / 2, Math.floor(i / gw) * CELL + CELL / 2]);
    pts.reverse();
    if (!blocked(tx, ty)) pts.push([tx, ty]);
    // 꺾이는 곳 줄이기
    const out = []; let ax = h.x, ay = h.y, i = 0;
    while (i < pts.length) {
      let j = pts.length - 1;
      while (j > i && !clearLine(ax, ay, pts[j][0], pts[j][1])) j--;
      out.push(pts[j]); ax = pts[j][0]; ay = pts[j][1]; i = j + 1;
    }
    return out;
  }

  // ── 친구·물건과 만나기 ──
  const usable = (e) => (e.k === 'npc' || (e.k === 'chest' && !e.open) || !!e.line || (S.obj && S.obj.target === e.id)) && e.k !== 'portal';
  function reachOf(e) {
    if (e.far) return 290;
    const kd = KIND[e.kind] || {};
    return REACH + (kd.r || (kd.box ? kd.box[0] / 2 : 28));
  }
  const speaker = (e) => ({ npc: e.name, icon: e.emoji || e.act || '', face: ART[e.art] ? `art:${ART[e.art].src}` : Art.has(e.art) ? `art:${Art.url(e.art)}` : (e.emoji || e.act || '') });
  function burst(x, y, n, opts) {
    opts = opts || {};
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = 80 + Math.random() * 220;
      S.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 140, g: 420, life: 0, max: 0.6 + Math.random() * 0.5, star: opts.star !== false && i % 2 === 0, color: ['#ffd54a', '#ff8fb8', '#7fd3ff', '#fff'][i % 4], size: 6 + Math.random() * 8 });
    }
  }
  const floatText = (x, y, txt, color) => S.parts.push({ x, y, vx: 0, vy: -70, g: 0, life: 0, max: 1.1, txt, color: color || '#fff', size: 34 });
  function faceTo(x, y) {
    const h = S.hero, dx = x - h.x, dy = y - h.y;
    h.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
  }
  function interact(e) {
    S.path = null; S.goal = null; setAuto(false);
    faceTo(e.x, e.y);
    e.hop = 0.5;
    if (e.k === 'chest') {
      if (e.open) return;
      e.open = true; S.got[e.id] = 1;
      hooks.sfx('win'); burst(e.x, e.y - 50, 26); floatText(e.x, e.y - 110, `+${CHEST} ⭐`, '#ffe066');
      S.hero.cheer = 1.2;
      return hooks.star(CHEST, e.id);
    }
    if (S.obj && S.obj.target === e.id) {
      hooks.sfx('quest'); burst(e.x, e.y - e.h * 0.6, 16);
      S.hero.cheer = 1;
      return reach(e.id);
    }
    hooks.sfx('pop');
    if (e.k === 'npc') hooks.say(speaker(e), S.talk[e.id] || e.lines[e.li++ % e.lines.length]);
    else if (e.line) hooks.say('narr', e.line);
  }
  /** 목표에 닿았다 → 잠깐 멈추고 이야기를 다음으로 */
  function reach(id) {
    S.busy = true; S.keys = {}; S.stick = null;
    const obj = S.obj; S.obj = null;
    hooks.target(id, obj);
  }
  function act() { if (on && !S.busy && S.near) interact(S.near); }

  function collect() {
    const h = S.hero, map = S.map;
    (map.stars || []).forEach(([x, y], i) => {
      const key = `${map.id}:${i}`;
      if (S.got[key] || Math.hypot(h.x - x, h.y - 20 - y) > 62) return;
      S.got[key] = 1;
      hooks.sfx('coin'); burst(x, y - 30, 8); floatText(x, y - 60, '+1', '#ffe066');
      hooks.star(1, key);
      if (map.stars.every((s, k) => S.got[`${map.id}:${k}`])) { S.hero.cheer = 1.5; hooks.allStars(map); }
    });
  }
  const starsLeft = () => (S.map.stars || []).filter((s, i) => !S.got[`${S.map.id}:${i}`]).length;

  function travel(to, at) {
    S.busy = true; S.fadeTo = 1;
    hooks.sfx('whoosh');
    S.after = () => {
      const palIds = S.pals.map((p) => p.id);
      loadMap(to);
      place(at[0], at[1], palIds);
      S.busy = false; S.fadeTo = 0;
      toast(S.map.name);
      if (hooks.mapChange) hooks.mapChange(S.map);
      if (S.auto) auto();
    };
  }
  function place(x, y, palIds) {
    const h = S.hero;
    h.x = x; h.y = y; h.moving = false; h.stuck = 0;
    S.trail = [];
    S.pals = (palIds || []).map((id, k) => ({ id, x: x - 60 - k * 50, y: y + 10 + k * 14, bob: k * 2, face: 1 }));
    centerCam(true);
  }
  function toast(text) {
    const el = document.getElementById('rpgToast');
    if (!el) return;
    el.textContent = text; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }

  /** 목표가 있는 자리 (다른 지도에 있으면 그쪽으로 가는 길목) */
  function objPoint() {
    if (!S.obj) return null;
    const e = S.ents.find((v) => v.id === S.obj.target);
    if (e) return { x: e.x, y: e.y, h: e.h, ent: e };
    const ex = (S.map.exits || []).find((x) => M.maps[x.to].ents.some((v) => v.id === S.obj.target));
    if (ex) return { x: Math.max(40, Math.min(S.map.w - 40, ex.x + ex.w / 2)), y: ex.y + ex.h / 2, h: 0, exit: ex };
    return null;
  }

  /** 할 일 카드를 누르면 목표까지 알아서 걸어간다 (다른 지도면 길목을 지나 이어서 간다). 손으로 움직이면 멈춘다. */
  function setAuto(v) { if (!!S.auto !== v) { S.auto = v; if (hooks.auto) hooks.auto(v); } }
  function auto() {
    if (!on || S.busy) return false;
    const p = objPoint();
    if (!p) return false;
    const w = S.map.walk;
    if (p.exit) { S.goal = null; S.path = findPath(Math.max(w[0] + 12, Math.min(w[2] - 12, p.exit.x + p.exit.w / 2)), p.y); }
    else if (p.ent.k === 'portal') { S.goal = null; S.path = findPath(p.x, p.y + 6); }
    else if (Math.hypot(S.hero.x - p.x, S.hero.y - p.y) < reachOf(p.ent)) { interact(p.ent); return true; }
    else { S.goal = p.ent; S.path = findPath(p.x, p.y + 44); }
    S.hero.stuck = 0;
    setAuto(!!S.path);
    return !!S.path;
  }

  // ── 조작 ──
  function toWorld(px, py) { return [S.cam.x + px / scale, S.cam.y + py / scale]; }
  function tap(px, py) {
    if (S.busy) return;
    setAuto(false);
    const [wx, wy] = toWorld(px, py);
    let hit = null;
    S.ents.forEach((e) => {
      if (!usable(e) && e.k !== 'portal') return;
      const w = e.h * 0.9;
      if (wx > e.x - w / 2 - 20 && wx < e.x + w / 2 + 20 && wy > e.y - e.h - 30 && wy < e.y + 30 && (!hit || e.y > hit.y)) hit = e;
    });
    hooks.sfx('tap');
    if (hit && hit.k !== 'portal') {
      if (Math.hypot(S.hero.x - hit.x, S.hero.y - hit.y) < reachOf(hit)) return interact(hit);
      S.goal = hit; S.path = findPath(hit.x, hit.y + 44);
      S.tap = { x: hit.x, y: hit.y, t: 0 };
    } else {
      S.goal = null;
      const tx = hit ? hit.x : wx, ty = hit ? hit.y + 6 : wy;
      S.path = findPath(tx, ty);
      S.tap = { x: tx, y: ty, t: 0 };
    }
    S.hero.stuck = 0;
  }
  function bind() {
    cv.addEventListener('pointerdown', (e) => {
      if (!on) return;
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      S.ptr = { id: e.pointerId, sx: x, sy: y, x, y, drag: false };
      if (coarse && Math.hypot(x - 96, y - (H - 120)) < 80) { S.ptr.sx = 96; S.ptr.sy = H - 120; S.ptr.drag = true; S.stick = { x: 0, y: 0 }; }
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    });
    cv.addEventListener('pointermove', (e) => {
      const p = S.ptr;
      if (!p || e.pointerId !== p.id) return;
      const r = cv.getBoundingClientRect();
      p.x = e.clientX - r.left; p.y = e.clientY - r.top;
      const dx = p.x - p.sx, dy = p.y - p.sy, L = Math.hypot(dx, dy);
      if (!p.drag && L > 18) { p.drag = true; S.path = null; S.goal = null; setAuto(false); }
      if (p.drag) { const k = Math.min(1, L / 56) / (L || 1); S.stick = L > 8 ? { x: dx * k, y: dy * k } : { x: 0, y: 0 }; }
    });
    const up = (e) => {
      const p = S.ptr;
      if (!p || e.pointerId !== p.id) return;
      S.ptr = null; S.stick = null;
      if (!p.drag && e.type === 'pointerup') tap(p.x, p.y);
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    const KEYS = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd', 'ㅁ': 'l', 'ㅇ': 'r', 'ㅈ': 'u', 'ㄴ': 'd' };
    window.addEventListener('keydown', (e) => {
      if (!on || e.target.tagName === 'INPUT') return;
      const k = KEYS[e.key];
      if (k) { S.keys[k] = 1; e.preventDefault(); }
      else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) (hooks.confirm && hooks.confirm()) || act(); }
    });
    window.addEventListener('keyup', (e) => { const k = KEYS[e.key]; if (k) S.keys[k] = 0; });
    window.addEventListener('blur', () => { S.keys = {}; S.stick = null; S.ptr = null; });
    window.addEventListener('resize', () => { if (on) fit(); });
    const btn = document.getElementById('rpgAct');
    if (btn) btn.addEventListener('click', act);
  }

  // ── 화면 크기·카메라 ──
  function fit() {
    if (!cv || !S.map) return;
    const r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    scale = Math.max(Math.sqrt((W * H) / (1000 * 640)), W / S.map.w, H / S.map.h);
    centerCam(true);
  }
  function centerCam(snap) {
    const vw = W / scale, vh = H / scale, map = S.map, h = S.hero;
    const tx = Math.max(0, Math.min(map.w - vw, h.x - vw / 2)), ty = Math.max(0, Math.min(map.h - vh, h.y - HERO_H * 0.4 - vh / 2));
    if (snap) { S.cam.x = tx; S.cam.y = ty; } else { S.cam.x += (tx - S.cam.x) * 0.12; S.cam.y += (ty - S.cam.y) * 0.12; }
  }

  // ── 한 프레임 움직이기 ──
  function tryMove(dx, dy) {
    const h = S.hero;
    if (blocked(h.x, h.y)) { h.x += dx; h.y += dy; return true; } // 끼었으면 일단 빠져나오게
    if (!blocked(h.x + dx, h.y + dy)) { h.x += dx; h.y += dy; return true; }
    if (Math.abs(dx) > 0.01 && !blocked(h.x + dx, h.y)) { h.x += dx; return true; }
    if (Math.abs(dy) > 0.01 && !blocked(h.x, h.y + dy)) { h.y += dy; return true; }
    return false;
  }
  function update(dt) {
    const h = S.hero, map = S.map;
    T += dt;
    // 화면 어두워졌다 밝아지기
    if (S.fade !== S.fadeTo) {
      S.fade += Math.sign(S.fadeTo - S.fade) * dt * 3.2;
      if (Math.abs(S.fade - S.fadeTo) < 0.05) { S.fade = S.fadeTo; if (S.fade === 1 && S.after) { const fn = S.after; S.after = null; fn(); } }
    }
    // 포탈로 빨려 들어가기
    if (S.warp) {
      const w = S.warp; w.t += dt;
      h.x += (w.x - h.x) * Math.min(1, dt * 5); h.y += (w.y - h.y) * Math.min(1, dt * 5);
      if (w.t > 0.9 && !w.done) { w.done = true; S.fadeTo = 1; S.after = () => { const id = w.id; S.warp = null; reach(id); }; }
    }
    let vx = 0, vy = 0;
    if (!S.busy) {
      vx = (S.keys.r ? 1 : 0) - (S.keys.l ? 1 : 0); vy = (S.keys.d ? 1 : 0) - (S.keys.u ? 1 : 0);
      if (S.stick) { vx = S.stick.x; vy = S.stick.y; }
      if (vx || vy) { S.path = null; S.goal = null; setAuto(false); const L = Math.hypot(vx, vy); if (L > 1) { vx /= L; vy /= L; } }
      else if (S.path) {
        if (S.goal && Math.hypot(h.x - S.goal.x, h.y - S.goal.y) < reachOf(S.goal) * 0.8) interact(S.goal);
        else if (!S.path.length) { S.path = null; if (S.goal && Math.hypot(h.x - S.goal.x, h.y - S.goal.y) < reachOf(S.goal) + 40) interact(S.goal); S.goal = null; }
        else {
          const [px, py] = S.path[0], d = Math.hypot(px - h.x, py - h.y);
          if (d < 8) S.path.shift(); else { vx = (px - h.x) / d; vy = (py - h.y) / d; }
        }
      }
    }
    const was = h.moving;
    h.moving = false;
    if ((vx || vy) && !S.busy) {
      const step = SPEED * dt;
      const moved = tryMove(vx * step, vy * step);
      if (moved) {
        h.moving = true; h.stuck = 0;
        if (Math.abs(vx) > Math.abs(vy) * 1.15) h.dir = vx < 0 ? 'left' : 'right';
        else if (Math.abs(vy) > Math.abs(vx) * 1.15 || h.dir === 'left' || h.dir === 'right') h.dir = Math.abs(vy) > 0.2 ? (vy < 0 ? 'up' : 'down') : h.dir;
        h.walk += dt;
        S.foot -= dt; if (S.foot <= 0) { S.foot = 0.3; hooks.sfx('foot'); }
        const tl = S.trail[S.trail.length - 1];
        if (!tl || Math.hypot(tl[0] - h.x, tl[1] - h.y) > 10) { S.trail.push([h.x, h.y]); if (S.trail.length > 60) S.trail.shift(); }
      } else if (S.path) { h.stuck += dt; if (h.stuck > 0.35) { S.path = null; S.goal = null; setAuto(false); } }
    }
    if (!h.moving && was) h.walk = 0;
    if (h.cheer > 0) h.cheer -= dt;

    // 따라오는 친구
    S.pals.forEach((p, k) => {
      const t = S.trail[S.trail.length - 1 - 7 * (k + 1)] || [h.x - 64 * (k + 1) * (h.dir === 'left' ? -1 : 1), h.y + 8];
      const dx = t[0] - p.x, dy = t[1] - p.y, d = Math.hypot(dx, dy);
      p.moving = d > 6;
      if (d > 600) { p.x = t[0]; p.y = t[1]; }
      else if (d > 2) { const m = Math.min(1, dt * 5); p.x += dx * m; p.y += dy * m; if (Math.abs(dx) > 2) p.face = dx < 0 ? -1 : 1; }
      p.bob += dt * (p.moving ? 9 : 3);
    });
    // 돌아다니는 친구
    S.ents.forEach((e) => {
      if (e.hop > 0) e.hop -= dt;
      if (!e.wander || e.hop > 0 || (S.obj && S.obj.target === e.id)) return; // 찾아가야 할 친구는 제자리에서 기다린다
      e.wt -= dt;
      if (e.wt <= 0) {
        if (e.tx == null) { const a = Math.random() * 6.283, r = Math.random() * e.wander; e.tx = e.ox + Math.cos(a) * r; e.ty = e.oy + Math.sin(a) * r * 0.6; if (blocked(e.tx, e.ty)) e.tx = null; e.wt = 0; if (e.tx == null) e.wt = 0.5; }
        else {
          const dx = e.tx - e.x, dy = e.ty - e.y, d = Math.hypot(dx, dy);
          if (d < 4) { e.tx = null; e.wt = 1 + Math.random() * 2.5; } else { e.x += (dx / d) * 70 * dt; e.y += (dy / d) * 70 * dt; e.face = dx < 0 ? 1 : -1; e.walkT = (e.walkT || 0) + dt; }
        }
      }
    });
    // 별 줍기, 포탈·지도 넘어가기
    if (!S.busy) {
      collect();
      // 찾던 친구·물건 바로 앞까지 오면 단추를 누르지 않아도 만난다
      const tg = S.obj && S.ents.find((e) => e.id === S.obj.target && e.k !== 'portal');
      if (tg && Math.hypot(h.x - tg.x, h.y - tg.y) < reachOf(tg) * 0.72) interact(tg);
    }
    if (!S.busy) {
      const portal = S.ents.find((e) => e.k === 'portal' && Math.hypot(h.x - e.x, h.y - e.y - 6) < 64);
      if (portal) {
        if (S.obj && S.obj.target === portal.id) { S.busy = true; S.path = null; setAuto(false); S.warp = { id: portal.id, x: portal.x, y: portal.y - 30, t: 0 }; hooks.sfx('portal'); burst(portal.x, portal.y - 120, 24); }
        else if (!portal.told || T - portal.told > 6) { portal.told = T; hooks.portalNotYet(); }
      }
      const ex = (map.exits || []).find((x) => h.x > x.x && h.x < x.x + x.w && h.y > x.y && h.y < x.y + x.h);
      if (ex && !S.busy) travel(ex.to, ex.at);
    }
    // 가까이 있는 친구(말 걸기 단추)
    let near = null, nd = 1e9;
    if (!S.busy) S.ents.forEach((e) => { if (!usable(e)) return; const d = Math.hypot(h.x - e.x, h.y - e.y); if (d < reachOf(e) && d < nd) { nd = d; near = e; } });
    if (near !== S.near) {
      S.near = near;
      const btn = document.getElementById('rpgAct');
      if (btn) { btn.classList.toggle('on', !!near); btn.textContent = near ? actIcon(near) : '✨'; }
    }
    // 효과
    S.parts = S.parts.filter((p) => { p.life += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.life < p.max; });
    if (S.tap) { S.tap.t += dt; if (S.tap.t > 0.6 && !S.path) S.tap = null; }
    centerCam(false);
  }
  const actIcon = (e) => (S.obj && S.obj.target === e.id ? '❗' : e.k === 'chest' ? '🎁' : e.k === 'npc' ? '💬' : e.act || '✨');

  // ── 그리기 ──
  function sprite(src, x, y, h, flip, alpha, rot) {
    const w = h * src.width / src.height;
    if (alpha != null && alpha < 1) c.globalAlpha = alpha;
    if (flip || rot) {
      c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (flip) c.scale(-1, 1);
      c.drawImage(src, -w / 2, -h, w, h); c.restore();
    } else c.drawImage(src, x - w / 2, y - h, w, h);
    c.globalAlpha = 1;
    return w;
  }
  function emoji(ch, x, y, h, flip) {
    c.save(); c.translate(x, y); if (flip) c.scale(-1, 1);
    c.font = `${h * 0.82}px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#000';
    c.fillText(ch, 0, -h * 0.1); c.restore();
  }
  function shadow(x, y, rx, a) {
    c.beginPath(); c.ellipse(x, y - 2, rx, rx * 0.32, 0, 0, 7); c.fillStyle = `rgba(30,50,30,${a || 0.2})`; c.fill();
  }
  function label(text, x, y, strong) {
    c.font = `${strong ? 22 : 19}px Jua, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = c.measureText(text).width + 20;
    c.beginPath();
    if (c.roundRect) c.roundRect(x - w / 2, y - 14, w, 28, 14); else c.rect(x - w / 2, y - 14, w, 28);
    c.fillStyle = strong ? 'rgba(255,111,165,.95)' : 'rgba(42,59,107,.82)'; c.fill();
    c.fillStyle = '#fff'; c.fillText(text, x, y + 1);
  }
  function drawEnt(e) {
    const h = S.hero;
    const hopY = e.hop > 0 ? Math.sin(Math.PI * (1 - e.hop / 0.5)) * 26 : 0;
    if (e.k === 'portal') {
      const im = img('prop_portal');
      Art.portal(c, e.x, e.y, e.h, T, !!im);
      if (im) sprite(im, e.x, e.y, e.h);
      for (let i = 0; i < 6; i++) { const a = T * 1.6 + i * 1.047, r = e.h * 0.34; Art.star(c, e.x + Math.cos(a) * r, e.y - e.h * 0.5 + Math.sin(a) * r * 1.3, 7 + (i % 2) * 3); }
      return;
    }
    const kd = KIND[e.kind] || {};
    const src = img(e.open ? 'prop_chest_open' : e.art) || Art.sprite(e.open ? 'chest_open' : e.k === 'npc' ? e.art : e.kind);
    if (!e.flat) shadow(e.x, e.y, kd.box ? kd.box[0] * 0.5 : (kd.r || e.h * 0.28) * 1.05, kd.box ? 0.16 : 0.2);
    // 주인공이 뒤에 서면 살짝 비쳐 보이게
    const behind = e.h > 190 && h.y < e.y && h.y > e.y - e.h * 0.85 && Math.abs(h.x - e.x) < e.h * 0.42;
    let rot = 0;
    if (e.shake && S.obj && S.obj.target === e.id) { const ph = (T % 2.2); if (ph < 0.5) rot = Math.sin(ph * 40) * 0.06; }
    if ((e.kind === 'bush' || e.kind === 'bush_berry' || e.kind === 'flowers') && Math.hypot(h.x - e.x, h.y - e.y) < 90 && h.moving) rot = Math.sin(T * 22) * 0.04;
    const walkBob = e.wander && e.tx != null ? Math.abs(Math.sin((e.walkT || 0) * 10)) * 8 : 0;
    if (src) sprite(src, e.x, e.y - hopY - walkBob, e.h, e.face === -1, behind ? 0.5 : 1, rot);
    else emoji(e.emoji || '❓', e.x, e.y - hopY - walkBob, e.h, e.face === -1);
    if (e.k === 'npc') label(e.name, e.x, e.y - e.h - hopY - 16);
  }
  function heroFallback() {
    if (heroSvgImg && heroSvgImg.complete && heroSvgImg.naturalWidth) return heroSvgImg;
    return null;
  }
  function drawHero() {
    const h = S.hero, key = h.dir === 'left' || h.dir === 'right' ? 'side' : h.dir;
    const f = h.moving ? [1, 0, 2, 0][Math.floor(h.walk * 8) % 4] : 0;
    // 옷을 갈아입었으면 그 옷을 입은 앞·옆·뒷모습(한 장씩)으로 통통 걷는다. 옆·뒷모습이 아직 없으면 앞모습으로. 기본 옷일 때만 걷는 그림이 따로 있다.
    const suit = hooks.suit ? hooks.suit() : 'hero';
    const worn = suit !== 'hero' ? (key !== 'down' && img(`hero_suit_${suit}_${key}`)) || img(`hero_suit_${suit}`) : null;
    let im = worn || (h.cheer > 0 ? img('hero_cheer') : null), real = true;
    if (!im) im = img(`hero_${key}_${f}`) || img(`hero_${key}_0`) || img('hero_down_0');
    if (!im) { im = heroFallback(); real = false; }
    let s = 1, a = 1, rot = 0, y = h.y;
    if (S.warp) { s = Math.max(0.05, 1 - S.warp.t * 1.05); rot = S.warp.t * 9; a = s; }
    else if (h.cheer > 0) y -= Math.abs(Math.sin(h.cheer * 9)) * 26;
    else if (h.moving) { y -= Math.abs(Math.sin(h.walk * 12.56)) * 7; if (worn || !real || !img(`hero_${key}_1`)) rot = Math.sin(h.walk * 12.56) * 0.07; }
    else y -= Math.sin(T * 2.4) * 1.5;
    shadow(h.x, h.y, 36 * s, 0.24);
    if (im) sprite(im, h.x, y, HERO_H * s, real && h.dir === 'left', a, rot);
    else emoji('🦸', h.x, y, HERO_H * s);
    const name = !S.warp && hooks.heroName && hooks.heroName();
    if (name) label(name, h.x, h.y + 22); // 발밑 이름표
  }
  // 단짝 친구: 날아다니는 친구는 둥실 떠서, 걷는 친구는 통통 뛰며 따라온다. right 는 그림이 오른쪽을 보는 친구.
  const PAL = { byeol: { fly: 1, emoji: '🦄' }, buri: { fly: 1, right: 1, emoji: '🐲' }, kkamnyang: { fly: 1, emoji: '🦉' }, pado: { fly: 1, right: 1, emoji: '🐬' }, choco: { h: 106, emoji: '🐵' },
    babydragon: { h: 104, emoji: '🐲' }, octo: { fly: 1, h: 92, emoji: '🐙' }, star: { fly: 1, h: 84, emoji: '🌟' }, // 이야기에서 따라오는 친구
    cn_guide: { h: 120, emoji: '🐼' }, jp_guide: { h: 120, emoji: '🦌' }, fr_guide: { h: 110, right: 1, emoji: '🐓' }, it_guide: { h: 115, emoji: '🐱' },
    eg_guide: { h: 150, emoji: '🐪' }, us_guide: { h: 110, emoji: '🦅' } }; // 세계 여행의 길잡이
  const PET_H = [0, 74, 90, 106, 132]; // 키우는 단짝의 키 (아기·유아·어린이·어른)
  function drawPal(p) {
    const k = PAL[p.id] || {};
    const look = hooks.palLook && hooks.palLook(p.id); // 키우는 단짝을 데려왔으면 그 모습과 이름
    const mine = look && img(look.art);
    const fly = !!k.fly && !(mine && look.stage < 2); // 알 껍데기 속 아기는 통통 뛰어서 따라온다
    const im = mine || img(`npc_${p.id}`) || (fly ? null : Art.sprite(`npc_${p.id}`));
    const hgt = mine ? PET_H[look.stage] || 100 : k.h || (fly ? 118 : 96);
    const lift = fly ? 34 + Math.sin(p.bob) * 8 : (p.moving ? Math.abs(Math.sin(p.bob)) * 22 : 0);
    shadow(p.x, p.y, fly ? 26 : 30, fly ? 0.14 : 0.2);
    if (look && look.name && !S.warp) label(look.name, p.x, p.y - lift - hgt - 14); // 머리 위 이름표
    if (im) sprite(im, p.x, p.y - lift, hgt, mine ? p.face === -1 : p.face === (k.right ? -1 : 1));
    else if (p.id === 'byeol' && byeolFace) {
      sprite(byeolFace, p.x, p.y - lift, 92);
      Art.star(c, p.x + 34, p.y - lift - 84, 12);
    } else emoji(k.emoji || '🐇', p.x, p.y - lift, hgt, p.face === 1);
  }
  function render() {
    const map = S.map, h = S.hero, k = dpr * scale;
    const cx = Math.round(S.cam.x * k) / k, cy = Math.round(S.cam.y * k) / k;
    const vw = W / scale, vh = H / scale;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#2a2550'; c.fillRect(0, 0, W, H);
    c.setTransform(k, 0, 0, k, -cx * k, -cy * k);
    c.imageSmoothingQuality = 'high';
    c.drawImage(ground(), 0, 0, map.w, map.h);
    const inView = (x, y, m) => x > cx - m && x < cx + vw + m && y > cy - m && y < cy + vh + m + 300;
    // 바닥에 붙은 것들
    S.ents.forEach((e) => { if (e.flat && inView(e.x, e.y, 120)) drawEnt(e); });
    const op = objPoint();
    if (op && !op.exit) { const r = 46 + Math.sin(T * 5) * 8; c.beginPath(); c.ellipse(op.x, op.y, r * 1.5, r * 0.55, 0, 0, 7); c.strokeStyle = 'rgba(255,224,102,.95)'; c.lineWidth = 7; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2.5; c.stroke(); }
    if (S.tap) { const t = S.tap.t % 0.8, r = 14 + t * 46; c.beginPath(); c.ellipse(S.tap.x, S.tap.y, r, r * 0.5, 0, 0, 7); c.strokeStyle = `rgba(255,255,255,${Math.max(0, 0.9 - t * 1.1)})`; c.lineWidth = 5; c.stroke(); }
    (map.exits || []).forEach((ex) => { // 다른 지도로 가는 길목 화살표
      const right = ex.x > map.w / 2, x = right ? map.w - 70 : 70, y = ex.y + ex.h / 2, d = (right ? 1 : -1) * (Math.sin(T * 5) * 8);
      c.save(); c.translate(x + d, y); if (!right) c.scale(-1, 1);
      c.beginPath(); c.moveTo(-26, -18); c.lineTo(2, -18); c.lineTo(2, -36); c.lineTo(36, 0); c.lineTo(2, 36); c.lineTo(2, 18); c.lineTo(-26, 18); c.closePath();
      c.fillStyle = '#fff'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#2a3b6b'; c.lineJoin = 'round'; c.stroke(); c.restore();
      label(ex.label, x - (right ? 20 : -20), y - 64);
    });
    // 발밑 높이 순서로
    const list = [];
    S.ents.forEach((e) => { if (!e.flat && inView(e.x, e.y, 320)) list.push([e.y, 0, e]); });
    (map.stars || []).forEach(([x, y], i) => { if (!S.got[`${map.id}:${i}`] && inView(x, y, 80)) list.push([y, 1, x, y, i]); });
    S.pals.forEach((p) => list.push([p.y, 2, p]));
    list.push([h.y, 3]);
    list.sort((a, b) => a[0] - b[0]);
    const starImg = img('prop_star');
    list.forEach((d) => {
      if (d[1] === 0) drawEnt(d[2]);
      else if (d[1] === 1) {
        const bob = Math.sin(T * 3 + d[4]) * 7;
        shadow(d[2], d[3], 20, 0.18);
        if (starImg) sprite(starImg, d[2], d[3] - 22 - bob, 62); else Art.star(c, d[2], d[3] - 50 - bob, 30);
      } else if (d[1] === 2) drawPal(d[2]);
      else drawHero();
    });
    // 나비·빛 알갱이
    const fly = img('prop_butterfly');
    S.flies.forEach((f) => {
      const x = f.hx + Math.sin(T * 0.7 + f.p) * 150, y = f.hy + Math.sin(T * 1.1 + f.p * 2) * 80 - 90;
      if (!inView(x, y, 60)) return;
      if (fly) { sprite(fly, x, y + 20, 40 * (0.75 + Math.abs(Math.sin(T * 12 + f.p)) * 0.25)); return; }
      const fl = Math.abs(Math.sin(T * 12 + f.p));
      c.fillStyle = f.c; c.strokeStyle = '#5b3a24'; c.lineWidth = 2;
      [-1, 1].forEach((s) => { c.beginPath(); c.ellipse(x + s * 9 * fl, y, 10 * fl + 2, 13, s * 0.3, 0, 7); c.fill(); c.stroke(); });
    });
    S.motes.forEach((m) => { const x = m.x + Math.sin(T * 0.4 + m.p) * 60, y = m.y + Math.cos(T * 0.3 + m.p) * 40; if (inView(x, y, 20)) { c.beginPath(); c.arc(x, y, 5, 0, 7); c.fillStyle = `rgba(${map.mote || '255,250,190'},${0.35 + Math.sin(T * 2 + m.p) * 0.25})`; c.fill(); } });
    // 머리 위 표시
    if (S.near && !S.busy) {
      const e = S.near, y = e.y - e.h - (e.k === 'npc' ? 58 : 30) - Math.abs(Math.sin(T * 5)) * 10;
      c.beginPath(); c.arc(e.x, y, 26, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#2a3b6b'; c.stroke();
      c.beginPath(); c.moveTo(e.x - 8, y + 24); c.lineTo(e.x, y + 36); c.lineTo(e.x + 8, y + 24); c.closePath(); c.fillStyle = '#fff'; c.fill();
      c.font = `28px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e04f88'; c.fillText(actIcon(e), e.x, y + 2);
      if (e.k !== 'npc' && e.name) label(e.name, e.x, e.y + 26);
    }
    if (op && !op.exit && S.near !== op.ent) {
      const y = op.y - op.h - (op.ent.k === 'npc' ? 56 : 24) - Math.abs(Math.sin(T * 5)) * 16;
      c.beginPath(); c.moveTo(op.x - 22, y - 30); c.lineTo(op.x + 22, y - 30); c.lineTo(op.x, y); c.closePath();
      c.fillStyle = '#ffd54a'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#2a3b6b'; c.lineJoin = 'round'; c.stroke();
    }
    S.parts.forEach((p) => {
      const a = 1 - p.life / p.max;
      c.globalAlpha = Math.max(0, Math.min(1, a * 1.6));
      if (p.txt) { c.font = `${p.size}px Jua, sans-serif`; c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = '#2a3b6b'; c.strokeText(p.txt, p.x, p.y); c.fillStyle = p.color; c.fillText(p.txt, p.x, p.y); }
      else if (p.star) Art.star(c, p.x, p.y, p.size);
      else { c.beginPath(); c.arc(p.x, p.y, p.size * 0.6, 0, 7); c.fillStyle = p.color; c.fill(); }
      c.globalAlpha = 1;
    });

    // ── 화면에 붙은 것 ──
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (op) { // 목표가 화면 밖이면 가장자리 화살표
      const sx = (op.x - cx) * scale, sy = (op.y - op.h * 0.5 - cy) * scale, m = 56;
      if (sx < m || sx > W - m || sy < 84 || sy > H - m) {
        const hx = (h.x - cx) * scale, hy = (h.y - 60 - cy) * scale, ang = Math.atan2(sy - hy, sx - hx);
        const ax = Math.max(m, Math.min(W - m, sx)), ay = Math.max(96, Math.min(H - m - 30, sy)), b = Math.sin(T * 6) * 6;
        c.save(); c.translate(ax + Math.cos(ang) * b, ay + Math.sin(ang) * b); c.rotate(ang);
        c.beginPath(); c.moveTo(-24, -14); c.lineTo(0, -14); c.lineTo(0, -30); c.lineTo(32, 0); c.lineTo(0, 30); c.lineTo(0, 14); c.lineTo(-24, 14); c.closePath();
        c.fillStyle = '#ffd54a'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#2a3b6b'; c.lineJoin = 'round'; c.stroke(); c.restore();
      }
    }
    if (map.id !== 'room') { // 작은 지도
      const mw = Math.min(150, W * 0.26), mh = mw * map.h / map.w, mx = W - mw - 12, my = 70;
      c.save(); c.beginPath();
      if (c.roundRect) c.roundRect(mx, my, mw, mh, 12); else c.rect(mx, my, mw, mh);
      c.fillStyle = '#fff'; c.fill(); c.clip(); c.globalAlpha = 0.92; c.drawImage(mini(), mx, my, mw, mh); c.globalAlpha = 1; c.restore();
      c.beginPath(); if (c.roundRect) c.roundRect(mx, my, mw, mh, 12); else c.rect(mx, my, mw, mh); c.lineWidth = 4; c.strokeStyle = '#fff'; c.stroke();
      const dot = (x, y, r, col) => { c.beginPath(); c.arc(mx + x / map.w * mw, my + y / map.h * mh, r, 0, 7); c.fillStyle = col; c.fill(); };
      (map.stars || []).forEach(([x, y], i) => { if (!S.got[`${map.id}:${i}`]) dot(x, y, 2.4, '#ffe066'); });
      if (op) { dot(op.x, op.y - 20, 6 + Math.sin(T * 6) * 2, '#ff6fa5'); dot(op.x, op.y - 20, 2.5, '#fff'); }
      dot(h.x, h.y - 20, 6.5, '#fff'); dot(h.x, h.y - 20, 4.5, '#3b82f6');
    }
    if (coarse && !S.busy) { // 조이스틱
      const p = S.ptr && S.ptr.drag ? S.ptr : null, bx = p ? p.sx : 96, by = p ? p.sy : H - 120;
      c.beginPath(); c.arc(bx, by, 58, 0, 7); c.fillStyle = `rgba(255,255,255,${p ? 0.3 : 0.18})`; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.65)'; c.stroke();
      const kx = bx + (S.stick ? S.stick.x * 44 : 0), ky = by + (S.stick ? S.stick.y * 44 : 0);
      c.beginPath(); c.arc(kx, ky, 27, 0, 7); c.fillStyle = `rgba(255,255,255,${p ? 0.9 : 0.55})`; c.fill();
    } else if (S.ptr && S.ptr.drag) {
      const p = S.ptr;
      c.beginPath(); c.arc(p.sx, p.sy, 58, 0, 7); c.fillStyle = 'rgba(255,255,255,.25)'; c.fill();
      c.beginPath(); c.arc(p.sx + (S.stick ? S.stick.x * 44 : 0), p.sy + (S.stick ? S.stick.y * 44 : 0), 27, 0, 7); c.fillStyle = 'rgba(255,255,255,.85)'; c.fill();
    }
    if (S.fade > 0) { c.fillStyle = `rgba(20,16,50,${S.fade})`; c.fillRect(0, 0, W, H); }
  }

  function frame(now) {
    if (!on) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (!W || !H) { fit(); if (!W) return; }
    update(dt);
    render();
  }

  // ── 바깥에서 쓰는 것 ──
  function init(canvas, h) {
    cv = canvas; c = cv.getContext('2d'); hooks = h;
    bind();
    const b = new Image();
    b.onload = () => { // 별이 그림이 아직 없을 때 쓰는 동그란 얼굴
      const o = document.createElement('canvas'); o.width = o.height = 200; const x = o.getContext('2d');
      x.beginPath(); x.arc(100, 100, 92, 0, 7); x.fillStyle = '#fff'; x.fill(); x.save(); x.clip();
      const r = 108 * 1.2; x.drawImage(b, 258 - r, 198 - r, r * 2, r * 2, 8, 8, 184, 184); x.restore();
      x.beginPath(); x.arc(100, 100, 92, 0, 7); x.lineWidth = 8; x.strokeStyle = '#fff'; x.stroke();
      byeolFace = o;
    };
    b.src = 'mascots/byeol.jpg';
  }
  /** 장면 열기. o = { map, x, y, objective:{target}, show:{}, follow:[], talk:{}, got:{} } */
  function enter(o) {
    S.show = o.show || {}; S.talk = o.talk || {}; S.obj = o.objective || null; S.got = o.got || {};
    S.warp = null; S.after = null; S.keys = {}; S.stick = null; S.ptr = null; setAuto(false);
    if (!img('hero_down_0') && hooks.heroSvg) {
      const svg = hooks.heroSvg().replace('<svg ', '<svg width="200" height="340" ');
      heroSvgImg = new Image(); heroSvgImg.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
    loadMap(o.map);
    const sp = S.map.spawn;
    place(o.x != null ? o.x : sp[0], o.y != null ? o.y : sp[1], o.follow);
    S.hero.dir = 'down'; S.hero.cheer = 0;
    S.busy = false; S.fade = 1; S.fadeTo = 0;
    toast(S.map.name);
  }
  function active(v) {
    if (v === on) return;
    on = v;
    cancelAnimationFrame(raf);
    if (on) { last = performance.now(); requestAnimationFrame(() => { fit(); raf = requestAnimationFrame(frame); }); }
  }
  const pos = () => (S.map ? { map: S.map.id, x: Math.round(S.hero.x), y: Math.round(S.hero.y) } : null);

  window.RPG = { init, enter, active, pos, act, auto, starsLeft, cheer: (t) => { S.hero.cheer = t || 1.2; }, burst: (n) => burst(S.hero.x, S.hero.y - 90, n || 20), _s: S, _tap: tap, _findPath: findPath, _view: () => ({ scale, W, H }) };
})();
