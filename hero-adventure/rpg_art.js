/* 지도 그림 — assets/ep1 의 그림이 아직 없을 때 쓰는 손그림(캔버스). 그림 파일이 있으면 rpg.js 가 그쪽을 먼저 쓴다.
   RPGArt.sprite(kind) : 물건 그림(캔버스), RPGArt.ground(map) : 지도 바닥(캔버스) */
(function () {
  const M = window.MAPS, O = '#5b3a24';
  const K = 2; // 선명하게 보이도록 두 배로 그려 둔다
  const cache = {};

  function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }
  function lg(c, x0, y0, x1, y1, a, b) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, r);
    else { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  }
  function ink(c, fill, lw) { c.fillStyle = fill; c.fill(); if (lw !== 0) { c.lineWidth = lw || 4; c.strokeStyle = O; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); } }
  const box = (c, x, y, w, h, r, fill, lw) => { rr(c, x, y, w, h, r); ink(c, fill, lw); };
  const oval = (c, x, y, rx, ry, fill, lw) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); ink(c, fill, lw); };
  const poly = (c, pts, fill, lw) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); ink(c, fill, lw); };
  const line = (c, pts, color, w) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); };
  /** 동그라미 여러 개를 한 덩어리처럼(바깥 테두리만) 그린다 — 나무 잎, 수풀 */
  function clump(c, circles, fill, lw) {
    c.strokeStyle = O; c.lineWidth = (lw || 4) * 2; c.lineJoin = 'round';
    circles.forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); });
    c.fillStyle = fill;
    circles.forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); });
  }
  const dots = (c, list, r, fill, lw) => list.forEach(([x, y]) => oval(c, x, y, r, r, fill, lw == null ? 2.5 : lw));

  function tree(c, crown, light, extra) {
    c.beginPath(); c.moveTo(108, 330); c.quadraticCurveTo(122, 250, 114, 190); c.lineTo(150, 190); c.quadraticCurveTo(142, 250, 158, 330); c.closePath();
    ink(c, lg(c, 108, 0, 158, 0, '#a8703f', '#7c4d28'));
    line(c, [[128, 300], [126, 240]], 'rgba(60,30,10,.35)', 3);
    const cs = [[132, 120, 92], [66, 150, 58], [196, 152, 58], [96, 76, 60], [170, 80, 58]];
    clump(c, cs, lg(c, 0, 20, 0, 230, crown[0], crown[1]));
    c.globalAlpha = 0.5; clump(c, [[104, 84, 34], [160, 66, 24], [72, 132, 22]], light, 0.01); c.globalAlpha = 1;
    c.strokeStyle = 'rgba(30,80,30,.28)'; c.lineWidth = 4; c.lineCap = 'round';
    [[150, 150, 26], [90, 170, 20], [190, 120, 18]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0.3, 2.2); c.stroke(); });
    if (extra) extra(c);
  }
  function hanok(c, W, wallY, opts) {
    // 벽
    box(c, 44, wallY, W - 88, 150, 6, '#fbf6ea');
    for (let x = 44; x <= W - 44; x += (W - 88) / 4) box(c, x - 7, wallY, 14, 150, 3, '#7c4d28', 3);
    box(c, 44, wallY, W - 88, 16, 3, '#7c4d28', 3);
    if (opts.shop) {
      box(c, 70, wallY + 30, W - 220, 100, 4, '#5d3b1f', 3);
      for (let r = 0; r < 2; r++) {
        box(c, 76, wallY + 70 + r * 42, W - 232, 8, 2, '#c08a4e', 2);
        for (let i = 0; i < 7; i++) box(c, 84 + i * ((W - 250) / 7), wallY + 44 + r * 42, 22, 26, 6, ['#e86a5a', '#f2c14e', '#7ec8a0', '#8fb6e8', '#d79ad6'][(i + r * 2) % 5], 2.5);
      }
      box(c, W - 136, wallY + 40, 74, 110, 4, '#a8703f', 3); // 문
      for (let i = 0; i < 5; i++) { line(c, [[110 + i * 52, wallY + 4], [110 + i * 52, wallY + 30]], '#7c4d28', 3); oval(c, 110 + i * 52, wallY + 36, 9, 14, '#6fae4f', 2.5); }
    } else {
      [84, W / 2 - 34, W - 152].forEach((x) => {
        box(c, x, wallY + 40, 68, 110, 3, '#fff', 3);
        for (let i = 1; i < 3; i++) line(c, [[x + i * 22.6, wallY + 42], [x + i * 22.6, wallY + 148]], '#b98a5a', 2);
        for (let i = 1; i < 4; i++) line(c, [[x + 2, wallY + 40 + i * 27], [x + 66, wallY + 40 + i * 27]], '#b98a5a', 2);
      });
    }
    box(c, 26, wallY + 142, W - 52, 26, 5, '#b98a5a');
    // 기와지붕
    c.beginPath();
    c.moveTo(-2, wallY + 14); c.quadraticCurveTo(30, wallY - 8, 60, wallY - 60); c.quadraticCurveTo(W / 2, wallY - 190, W - 60, wallY - 60);
    c.quadraticCurveTo(W - 30, wallY - 8, W + 2, wallY + 14); c.quadraticCurveTo(W / 2, wallY - 22, -2, wallY + 14); c.closePath();
    ink(c, lg(c, 0, wallY - 160, 0, wallY + 10, '#6f7f9c', '#3f4a66'));
    c.save(); c.clip();
    c.strokeStyle = 'rgba(20,25,45,.35)'; c.lineWidth = 3;
    for (let x = 10; x < W; x += 22) { c.beginPath(); c.moveTo(W / 2 + (x - W / 2) * 0.45, wallY - 150); c.lineTo(x, wallY + 14); c.stroke(); }
    c.restore();
    box(c, W / 2 - 100, wallY - 150, 200, 22, 10, '#4b5674');
    if (opts.shop) { box(c, W / 2 - 60, wallY - 78, 120, 60, 8, '#e9cfa0'); oval(c, W / 2, wallY - 48, 26, 15, '#58b35a', 3); line(c, [[W / 2 - 22, wallY - 48], [W / 2 + 22, wallY - 48]], '#2f7d3a', 3); }
  }

  // ── 동물 친구들 ──
  const PI = Math.PI, DARK = '#3a2a20';
  const ovalR = (c, x, y, rx, ry, rot, fill, lw) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); ink(c, fill, lw); };
  const eye = (c, x, y, r) => { oval(c, x, y, r, r * 1.15, DARK, 0); oval(c, x + r * 0.3, y - r * 0.4, r * 0.38, r * 0.38, '#fff', 0); };
  const blush = (c, x, y, r) => { c.globalAlpha = 0.55; oval(c, x, y, r, r * 0.62, '#ff8fa8', 0); c.globalAlpha = 1; };
  const arc = (c, x, y, r, a0, a1, w) => { c.beginPath(); c.arc(x, y, r, a0, a1); c.strokeStyle = O; c.lineWidth = w || 3; c.lineCap = 'round'; c.stroke(); };
  const smile = (c, x, y, r) => arc(c, x, y, r, 0.3, PI - 0.3);
  const tail = (c, pts, color) => { // 굵은 꼬리 (테두리 + 속)
    const draw = (col, w) => { c.beginPath(); c.moveTo(pts[0], pts[1]); c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); };
    draw(O, 19); draw(color, 11);
  };

  function rabbit(c, hurt) {
    ovalR(c, 60, 44, 14, 40, -0.12, '#fff'); ovalR(c, 60, 47, 6, 28, -0.12, '#ffc2d4', 0);
    if (hurt) { ovalR(c, 116, 62, 14, 38, 1.0, '#fff'); ovalR(c, 117, 62, 6, 26, 1.0, '#ffc2d4', 0); } // 축 처진 귀
    else { ovalR(c, 100, 44, 14, 40, 0.12, '#fff'); ovalR(c, 100, 47, 6, 28, 0.12, '#ffc2d4', 0); }
    oval(c, 116, 152, 12, 12, '#fff');
    oval(c, 80, 140, 36, 32, lg(c, 0, 108, 0, 172, '#fff', '#efe2d6'));
    oval(c, 60, 168, 17, 9, '#fff'); oval(c, 100, 168, 17, 9, '#fff');
    oval(c, 50, 136, 9, 13, '#fff', 3); oval(c, 110, 136, 9, 13, '#fff', 3);
    oval(c, 80, 96, 46, 38, '#fff');
    blush(c, 50, 108, 10); blush(c, 110, 108, 10);
    oval(c, 80, 104, 5, 3.5, '#ff7fa0', 0);
    if (hurt) {
      line(c, [[55, 89], [67, 95], [55, 101]], O, 3.5); line(c, [[105, 89], [93, 95], [105, 101]], O, 3.5);
      arc(c, 80, 118, 6, PI + 0.4, -0.4);
      c.beginPath(); c.moveTo(48, 100); c.quadraticCurveTo(40, 114, 48, 118); c.quadraticCurveTo(56, 114, 48, 100); ink(c, '#7fd3ff', 2);
      oval(c, 104, 160, 7, 5, '#f0463c', 2);
    } else {
      eye(c, 62, 94, 6.5); eye(c, 98, 94, 6.5);
      smile(c, 80, 106, 7);
    }
  }
  function turtle(c) {
    line(c, [[152, 104], [158, 188]], O, 10); line(c, [[152, 104], [158, 188]], '#b9774a', 5); arc(c, 142, 104, 10, PI, 0, 9);
    oval(c, 90, 134, 66, 54, lg(c, 0, 80, 0, 188, '#74c46e', '#3d8a4a'));
    c.strokeStyle = 'rgba(25,80,40,.38)'; c.lineWidth = 3;
    [[36, 124], [144, 124], [44, 160], [136, 160], [90, 180]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 12, 0, 7); c.stroke(); });
    oval(c, 58, 186, 20, 9, '#b9e69a'); oval(c, 122, 186, 20, 9, '#b9e69a');
    oval(c, 90, 142, 42, 40, lg(c, 0, 100, 0, 182, '#fff6cf', '#f1dd9a'));
    oval(c, 44, 138, 11, 17, '#b9e69a', 3); oval(c, 136, 138, 11, 17, '#b9e69a', 3);
    oval(c, 90, 110, 38, 13, '#ff9ac0'); oval(c, 90, 118, 9, 9, '#ffd54a', 3);
    oval(c, 90, 28, 17, 14, '#ececf2');
    oval(c, 90, 68, 42, 36, '#b9e69a');
    c.beginPath(); c.ellipse(90, 54, 39, 24, 0, PI, 0); c.closePath(); ink(c, '#ececf2');
    arc(c, 72, 74, 7, PI + 0.3, -0.3); arc(c, 108, 74, 7, PI + 0.3, -0.3);
    c.lineWidth = 3; c.strokeStyle = '#6b4423';
    [72, 108].forEach((x) => { c.beginPath(); c.arc(x, 72, 13, 0, 7); c.stroke(); });
    line(c, [[85, 72], [95, 72]], '#6b4423', 3);
    blush(c, 56, 86, 9); blush(c, 124, 86, 9);
    smile(c, 90, 86, 8);
  }
  function dog(c) {
    tail(c, [118, 116, 158, 104, 148, 66], '#f2c078');
    oval(c, 85, 112, 36, 30, '#f2c078'); oval(c, 85, 120, 20, 19, '#fff6e6', 0);
    oval(c, 64, 140, 15, 9, '#fff'); oval(c, 106, 140, 15, 9, '#fff');
    ovalR(c, 44, 64, 15, 28, 0.35, '#b9774a'); ovalR(c, 126, 64, 15, 28, -0.35, '#b9774a');
    oval(c, 85, 62, 42, 36, '#f2c078');
    oval(c, 103, 54, 14, 14, '#dfa35c', 0);
    oval(c, 85, 78, 22, 16, '#fff6e6', 0);
    oval(c, 85, 92, 7, 9, '#ff7f9a', 2.5);
    smile(c, 85, 78, 9);
    oval(c, 85, 70, 7, 5, DARK, 0);
    eye(c, 68, 56, 6.5); eye(c, 102, 56, 6.5);
    blush(c, 54, 74, 8); blush(c, 116, 74, 8);
  }
  function hen(c) {
    line(c, [[62, 128], [62, 144], [52, 146]], '#ff9a2e', 4.5); line(c, [[84, 128], [84, 144], [94, 146]], '#ff9a2e', 4.5);
    poly(c, [[34, 78], [10, 52], [34, 60], [26, 36], [56, 66]], '#fff');
    clump(c, [[86, 26, 8], [97, 21, 9], [108, 27, 8]], '#f0463c', 2);
    oval(c, 72, 96, 44, 38, lg(c, 0, 58, 0, 134, '#fff', '#efe6da'));
    oval(c, 116, 72, 6, 9, '#f0463c', 2.5);
    poly(c, [[118, 48], [138, 56], [118, 63]], '#ffb02e', 3);
    oval(c, 96, 52, 26, 25, '#fff');
    ovalR(c, 62, 100, 22, 15, 0.3, '#f4ebde', 3);
    eye(c, 104, 48, 5); blush(c, 94, 62, 7);
    line(c, [[130, 140], [130, 147]], '#ff9a2e', 3); line(c, [[139, 140], [139, 147]], '#ff9a2e', 3);
    oval(c, 134, 126, 15, 14, '#ffe066'); poly(c, [[147, 123], [157, 127], [147, 131]], '#ff9a2e', 2);
    oval(c, 139, 121, 2.6, 2.6, DARK, 0);
  }
  function magpie(c) {
    poly(c, [[44, 96], [4, 138], [24, 142], [58, 114]], '#3550a8');
    line(c, [[70, 124], [70, 142], [60, 144]], '#6b4423', 4.5); line(c, [[90, 124], [90, 142], [100, 144]], '#6b4423', 4.5);
    oval(c, 78, 92, 38, 34, '#2b2b3a');
    oval(c, 86, 102, 23, 21, '#fff', 0);
    ovalR(c, 56, 90, 22, 13, 0.5, '#3f5fc4', 3);
    poly(c, [[118, 44], [142, 53], [118, 60]], '#4a4a58', 3);
    oval(c, 96, 50, 26, 24, '#2b2b3a');
    oval(c, 104, 46, 8, 8, '#fff', 0); oval(c, 105, 46, 4, 4, '#111', 0); oval(c, 106.5, 44.5, 1.5, 1.5, '#fff', 0);
    blush(c, 96, 62, 6);
  }
  function frog(c) {
    oval(c, 34, 98, 20, 9, '#5cbf4a'); oval(c, 116, 98, 20, 9, '#5cbf4a');
    oval(c, 46, 30, 19, 19, '#8be06a'); oval(c, 104, 30, 19, 19, '#8be06a');
    oval(c, 75, 68, 56, 36, lg(c, 0, 32, 0, 104, '#8be06a', '#4fae42'));
    oval(c, 75, 84, 34, 16, '#eaffc8', 0);
    oval(c, 46, 30, 11, 11, '#fff', 2.5); oval(c, 104, 30, 11, 11, '#fff', 2.5);
    eye(c, 47, 31, 5.5); eye(c, 105, 31, 5.5);
    arc(c, 75, 50, 26, 0.4, PI - 0.4, 3.5);
    blush(c, 36, 66, 9); blush(c, 114, 66, 9);
  }
  function squirrel(c) {
    c.beginPath(); c.moveTo(100, 150); c.bezierCurveTo(172, 152, 170, 58, 126, 40); c.bezierCurveTo(98, 30, 90, 66, 114, 72); c.bezierCurveTo(132, 88, 122, 118, 94, 128); c.closePath();
    ink(c, lg(c, 90, 30, 160, 150, '#e39a56', '#a85f28'));
    arc(c, 128, 84, 26, -1.2, 0.6, 3);
    oval(c, 70, 118, 30, 30, '#d98a48'); oval(c, 70, 124, 17, 20, '#fff1dc', 0);
    oval(c, 54, 148, 14, 8, '#d98a48'); oval(c, 88, 148, 14, 8, '#d98a48');
    poly(c, [[38, 46], [42, 18], [58, 38]], '#d98a48'); poly(c, [[84, 38], [100, 18], [104, 46]], '#d98a48');
    oval(c, 70, 66, 38, 33, '#d98a48');
    oval(c, 52, 78, 14, 11, '#fff1dc', 0); oval(c, 88, 78, 14, 11, '#fff1dc', 0);
    eye(c, 56, 62, 6); eye(c, 84, 62, 6);
    oval(c, 70, 72, 4, 3, DARK, 0); smile(c, 70, 75, 6);
    blush(c, 46, 74, 6); blush(c, 94, 74, 6);
    oval(c, 70, 110, 10, 12, '#c08a4e', 3); c.beginPath(); c.ellipse(70, 104, 12, 8, 0, PI, 0); c.closePath(); ink(c, '#7c4d28', 3);
    oval(c, 56, 112, 6, 6, '#d98a48', 2.5); oval(c, 84, 112, 6, 6, '#d98a48', 2.5);
  }
  function tiger(c) {
    tail(c, [126, 152, 172, 144, 160, 98], '#ffb347'); oval(c, 160, 96, 7, 7, '#7a4a1c', 0);
    oval(c, 90, 132, 40, 36, '#ffb347'); oval(c, 90, 140, 22, 24, '#fff6e6', 0);
    [[54, 122, 66, 126], [52, 138, 64, 140], [126, 122, 114, 126], [128, 138, 116, 140]].forEach(([a, b, d, e]) => line(c, [[a, b], [d, e]], '#7a4a1c', 5));
    oval(c, 66, 166, 17, 10, '#ffb347'); oval(c, 114, 166, 17, 10, '#ffb347');
    oval(c, 52, 34, 16, 16, '#ffb347'); oval(c, 128, 34, 16, 16, '#ffb347'); oval(c, 52, 35, 8, 8, '#ffd9a8', 0); oval(c, 128, 35, 8, 8, '#ffd9a8', 0);
    oval(c, 90, 72, 50, 42, '#ffb347');
    [[90, 33, 90, 47], [76, 36, 79, 47], [104, 36, 101, 47], [43, 64, 55, 67], [43, 79, 55, 78], [137, 64, 125, 67], [137, 79, 125, 78]].forEach(([a, b, d, e]) => line(c, [[a, b], [d, e]], '#7a4a1c', 5));
    oval(c, 90, 90, 24, 17, '#fff6e6', 0);
    oval(c, 90, 82, 7, 5, '#ff7fa0', 0);
    eye(c, 70, 68, 6.5); eye(c, 110, 68, 6.5);
    line(c, [[90, 87], [90, 92]], O, 3); arc(c, 83, 92, 7, 0.1, PI - 0.4); arc(c, 97, 92, 7, 0.4, PI - 0.1);
    blush(c, 54, 90, 8); blush(c, 126, 90, 8);
  }

  const DRAW = {
    npc_rabbit: [160, 180, (c) => rabbit(c)], npc_rabbit_hurt: [160, 180, (c) => rabbit(c, true)], npc_turtle: [180, 196, turtle],
    npc_dog: [170, 152, dog], npc_hen: [160, 150, hen], npc_magpie: [150, 150, magpie], npc_frog: [150, 110, frog],
    npc_squirrel: [170, 160, squirrel], npc_tiger: [180, 180, tiger],
    tree_a: [264, 334, (c) => tree(c, ['#8ee063', '#3fa648'], '#d6f7a0')],
    tree_c: [264, 334, (c) => tree(c, ['#ffc4dc', '#f07fae'], '#fff0f6', (c2) => dots(c2, [[70, 150], [120, 60], [170, 130], [200, 170], [110, 180], [150, 100]], 6, '#fff', 0))],
    persimmon: [264, 334, (c) => tree(c, ['#8fd85e', '#3d9a45'], '#d6f7a0', (c2) => dots(c2, [[70, 160], [112, 96], [160, 150], [200, 120], [130, 190], [180, 60], [96, 130]], 13, '#ff9a2e'))],
    tree_b: [220, 364, (c) => {
      box(c, 94, 280, 32, 82, 6, lg(c, 94, 0, 126, 0, '#a8703f', '#7c4d28'));
      [[300, 104], [220, 88], [140, 68]].forEach(([y, hw], i) => {
        c.beginPath(); c.moveTo(110, y - 150 + i * 14); c.quadraticCurveTo(110 + hw * 0.5, y - 40, 110 + hw, y - 10); c.quadraticCurveTo(110, y + 18, 110 - hw, y - 10); c.quadraticCurveTo(110 - hw * 0.5, y - 40, 110, y - 150 + i * 14); c.closePath();
        ink(c, lg(c, 0, y - 150, 0, y, '#4fb46a', '#1f7a4c'));
        line(c, [[110 - hw * 0.5, y - 26], [110 - hw * 0.2, y - 40]], 'rgba(255,255,255,.3)', 5);
      });
    }],
    bush: [176, 124, (c) => { clump(c, [[48, 78, 42], [90, 56, 52], [130, 80, 42], [88, 92, 40]], lg(c, 0, 0, 0, 124, '#86dc5c', '#3c9c44')); c.globalAlpha = 0.5; clump(c, [[74, 40, 16], [42, 62, 10]], '#d6f7a0', 0.01); c.globalAlpha = 1; }],
    bush_berry: [176, 124, (c) => { DRAW.bush[2](c); dots(c, [[50, 70], [84, 44], [118, 66], [96, 92], [140, 90], [62, 98]], 8, '#f0463c'); }],
    rock: [156, 104, (c) => {
      poly(c, [[14, 96], [8, 60], [40, 22], [92, 10], [134, 34], [150, 78], [140, 98]], lg(c, 0, 0, 0, 104, '#c4c8d0', '#878c99'));
      c.beginPath(); c.moveTo(38, 26); c.quadraticCurveTo(70, 2, 110, 18); c.quadraticCurveTo(84, 40, 38, 26); ink(c, '#7cc85a', 3);
      line(c, [[30, 60], [46, 44]], 'rgba(255,255,255,.55)', 6);
      dots(c, [[18, 90], [28, 96]], 6, '#ff9ac0', 2);
    }],
    stump: [136, 94, (c) => {
      box(c, 16, 30, 104, 60, 14, lg(c, 16, 0, 120, 0, '#a8703f', '#7c4d28'));
      oval(c, 68, 32, 54, 22, '#e9c99a'); oval(c, 68, 32, 34, 13, 'rgba(0,0,0,0)', 2.5); oval(c, 68, 32, 15, 6, 'rgba(0,0,0,0)', 2.5);
      box(c, 104, 60, 8, 16, 3, '#fff5e0', 2); oval(c, 108, 60, 12, 7, '#f0463c', 2.5);
    }],
    mushroom: [156, 134, (c) => {
      const one = (x, y, s) => {
        box(c, x - 14 * s, y - 50 * s, 28 * s, 54 * s, 10 * s, '#fff5e0');
        c.beginPath(); c.moveTo(x - 46 * s, y - 44 * s); c.quadraticCurveTo(x, y - 130 * s, x + 46 * s, y - 44 * s); c.quadraticCurveTo(x, y - 30 * s, x - 46 * s, y - 44 * s); c.closePath();
        ink(c, lg(c, 0, y - 110 * s, 0, y - 40 * s, '#ff6a5a', '#d8322e'));
        dots(c, [[x - 18 * s, y - 62 * s], [x + 14 * s, y - 76 * s], [x + 24 * s, y - 52 * s]], 7 * s, '#fff', 0);
      };
      one(100, 130, 1); one(44, 132, 0.68);
    }],
    log: [206, 94, (c) => {
      box(c, 30, 26, 160, 62, 28, lg(c, 0, 26, 0, 88, '#a8703f', '#74461f'));
      oval(c, 36, 57, 24, 31, '#e9c99a'); oval(c, 36, 57, 12, 16, '#6b4423', 2.5);
      c.beginPath(); c.moveTo(70, 28); c.quadraticCurveTo(110, 10, 160, 28); c.quadraticCurveTo(110, 44, 70, 28); ink(c, '#7cc85a', 3);
    }],
    flowers: [116, 64, (c) => {
      [[22, 44, '#ffd54a'], [52, 26, '#ff8fb8'], [84, 46, '#8fc4ff'], [104, 24, '#fff']].forEach(([x, y, col]) => {
        line(c, [[x, y + 14], [x, y]], '#3c9c44', 3);
        for (let i = 0; i < 5; i++) oval(c, x + Math.cos(i * 1.257) * 7, y + Math.sin(i * 1.257) * 7, 6, 6, col, 1.5);
        oval(c, x, y, 4, 4, '#ff9a2e', 0);
      });
    }],
    house_a: [384, 364, (c) => {
      box(c, 56, 200, 272, 150, 8, lg(c, 0, 200, 0, 350, '#f3dfb6', '#dcc08a'));
      [56, 190, 322].forEach((x) => box(c, x - 6, 200, 12, 150, 3, '#8a5a30', 3));
      box(c, 104, 240, 62, 110, 4, '#9a6535'); line(c, [[135, 242], [135, 348]], O, 3);
      box(c, 226, 246, 64, 52, 4, '#fff'); line(c, [[258, 248], [258, 296]], '#b98a5a', 2.5); line(c, [[228, 272], [288, 272]], '#b98a5a', 2.5);
      box(c, 34, 340, 316, 22, 5, '#b98a5a');
      c.beginPath(); c.moveTo(4, 214); c.quadraticCurveTo(40, 40, 192, 22); c.quadraticCurveTo(344, 40, 380, 214);
      for (let x = 380; x > 4; x -= 47) c.quadraticCurveTo(x - 23, 236, x - 47, 214);
      c.closePath(); ink(c, lg(c, 0, 20, 0, 230, '#ffe38a', '#dba63a'));
      c.strokeStyle = 'rgba(150,100,20,.4)'; c.lineWidth = 3;
      for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(192 + (i - 4) * 14, 40); c.quadraticCurveTo(192 + (i - 4) * 34, 120, 192 + (i - 4) * 42, 204); c.stroke(); }
      box(c, 150, 12, 84, 22, 11, '#e9b84a');
    }],
    house_b: [424, 394, (c) => hanok(c, 424, 220, {})],
    pharmacy: [464, 424, (c) => hanok(c, 464, 250, { shop: true })],
    well: [176, 174, (c) => {
      box(c, 26, 30, 12, 110, 4, '#8a5a30'); box(c, 138, 30, 12, 110, 4, '#8a5a30');
      poly(c, [[6, 40], [88, 4], [170, 40], [150, 48], [26, 48]], '#b5673a');
      line(c, [[88, 46], [88, 96]], '#8a6a4a', 3); box(c, 76, 94, 24, 24, 5, '#c08a4e', 3);
      box(c, 22, 108, 132, 58, 22, lg(c, 0, 108, 0, 166, '#c9cdd6', '#8d92a0'));
      oval(c, 88, 110, 66, 22, '#a9aebb'); oval(c, 88, 112, 50, 14, '#3f7fc4', 3);
      [[40, 140], [70, 150], [104, 150], [134, 140]].forEach(([x, y]) => { rr(c, x - 12, y - 8, 24, 16, 6); c.strokeStyle = 'rgba(60,60,80,.35)'; c.lineWidth = 2.5; c.stroke(); });
    }],
    jars: [186, 134, (c) => {
      const jar = (x, y, s) => { c.beginPath(); c.ellipse(x, y - 34 * s, 34 * s, 40 * s, 0, 0, 7); ink(c, lg(c, x - 34 * s, 0, x + 34 * s, 0, '#a5673c', '#6e3f20')); oval(c, x, y - 72 * s, 22 * s, 8 * s, '#8a5230'); line(c, [[x - 18 * s, y - 50 * s], [x - 22 * s, y - 30 * s]], 'rgba(255,255,255,.35)', 5 * s); };
      jar(52, 126, 1.05); jar(128, 128, 0.85); jar(94, 132, 0.6);
    }],
    totem: [156, 224, (c) => {
      const pole = (x, col, mouth) => {
        box(c, x - 24, 20, 48, 200, 12, lg(c, x - 24, 0, x + 24, 0, col, '#8a5a30'));
        oval(c, x - 9, 62, 7, 9, '#fff', 2.5); oval(c, x + 9, 62, 7, 9, '#fff', 2.5); oval(c, x - 9, 64, 3, 4, O, 0); oval(c, x + 9, 64, 3, 4, O, 0);
        box(c, x - 5, 76, 10, 20, 5, '#e9b07a', 2.5);
        c.beginPath(); c.arc(x, 108, 14, 0.15, Math.PI - 0.15); c.closePath(); ink(c, mouth, 3);
        box(c, x - 28, 8, 56, 20, 6, '#6e3f20', 3);
      };
      pole(46, '#c98a52', '#fff'); pole(110, '#b9774a', '#f0463c');
    }],
    haystack: [176, 144, (c) => {
      c.beginPath(); c.moveTo(12, 138); c.quadraticCurveTo(10, 30, 88, 8); c.quadraticCurveTo(166, 30, 164, 138); c.closePath(); ink(c, lg(c, 0, 8, 0, 140, '#ffe38a', '#dba63a'));
      c.strokeStyle = 'rgba(150,100,20,.4)'; c.lineWidth = 3;
      for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(88 + (i - 3) * 6, 22); c.quadraticCurveTo(88 + (i - 3) * 18, 80, 88 + (i - 3) * 22, 134); c.stroke(); }
      box(c, 70, 4, 36, 14, 7, '#e9b84a', 3);
    }],
    sign: [136, 134, (c) => { box(c, 60, 40, 14, 92, 4, '#8a5a30'); poly(c, [[14, 20], [96, 20], [128, 46], [96, 72], [14, 72]], '#e9cfa0'); oval(c, 60, 46, 20, 12, '#58b35a', 3); line(c, [[44, 46], [78, 46]], '#2f7d3a', 3); }],
    chest: [116, 94, (c) => {
      box(c, 10, 34, 96, 56, 8, lg(c, 0, 34, 0, 90, '#c07a3c', '#8a4f20'));
      c.beginPath(); c.moveTo(10, 44); c.quadraticCurveTo(10, 6, 58, 6); c.quadraticCurveTo(106, 6, 106, 44); c.closePath(); ink(c, lg(c, 0, 6, 0, 44, '#d9914c', '#a8642c'));
      box(c, 8, 38, 100, 12, 4, '#ffd54a', 3); box(c, 22, 8, 10, 82, 3, '#ffd54a', 2.5); box(c, 84, 8, 10, 82, 3, '#ffd54a', 2.5);
      oval(c, 58, 48, 12, 12, '#ffe38a', 3); oval(c, 58, 48, 4, 4, O, 0);
    }],
    chest_open: [116, 110, (c) => {
      const g = c.createRadialGradient(58, 50, 4, 58, 50, 60); g.addColorStop(0, 'rgba(255,240,150,.95)'); g.addColorStop(1, 'rgba(255,240,150,0)'); c.fillStyle = g; c.fillRect(0, 0, 116, 110);
      poly(c, [[14, 44], [22, 4], [94, 4], [102, 44]], lg(c, 0, 4, 0, 44, '#a8642c', '#7a4418'));
      box(c, 10, 50, 96, 56, 8, lg(c, 0, 50, 0, 106, '#c07a3c', '#8a4f20')); box(c, 8, 50, 100, 12, 4, '#ffd54a', 3);
      box(c, 22, 50, 10, 56, 3, '#ffd54a', 2.5); box(c, 84, 50, 10, 56, 3, '#ffd54a', 2.5);
      dots(c, [[40, 46], [58, 40], [76, 46]], 9, '#ffd54a', 2.5);
    }],
    toybox: [156, 124, (c) => {
      oval(c, 46, 40, 24, 24, '#ff6f6f'); line(c, [[30, 30], [62, 50]], '#fff', 5);
      box(c, 78, 10, 34, 40, 6, '#8fc4ff'); oval(c, 88, 26, 4, 4, O, 0); oval(c, 102, 26, 4, 4, O, 0); box(c, 86, 36, 18, 5, 2, O, 0);
      box(c, 112, 30, 26, 26, 4, '#ffd54a');
      box(c, 10, 50, 136, 70, 10, lg(c, 0, 50, 0, 120, '#ff9ac0', '#e86a9a')); box(c, 4, 44, 148, 18, 6, '#ffb8d4');
      c.fillStyle = '#fff'; c.font = '34px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('★', 78, 92);
    }],
  };

  function sprite(kind) {
    if (cache[kind]) return cache[kind];
    const d = DRAW[kind];
    if (!d) return null;
    const cv = mk(d[0] * K, d[1] * K), c = cv.getContext('2d');
    c.scale(K, K);
    d[2](c);
    return (cache[kind] = cv);
  }

  // ── 바닥 ──
  function pathStroke(c, pts, w, color) {
    c.beginPath();
    pts.forEach(([x, y], i) => {
      if (!i) c.moveTo(x, y);
      else if (i < pts.length - 1) { const [nx, ny] = pts[i + 1]; c.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2); } else c.lineTo(x, y);
    });
    c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
  }
  function outdoor(c, map) {
    const g = map.ground, R = M.rng(map.w + (g.type === 'forest' ? 7 : 3)), forest = g.type === 'forest';
    c.fillStyle = lg(c, 0, 0, 0, map.h, forest ? '#7fcf62' : '#a4e070', forest ? '#56b257' : '#7ecb5c'); c.fillRect(0, 0, map.w, map.h);
    // 풀밭 얼룩
    for (let i = 0; i < 150; i++) {
      const x = R() * map.w, y = R() * map.h, r = 50 + R() * 130;
      const gr = c.createRadialGradient(x, y, 0, x, y, r), light = R() < 0.5;
      gr.addColorStop(0, light ? 'rgba(210,245,130,.28)' : 'rgba(40,130,60,.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // 길
    (g.paths || []).forEach((p) => pathStroke(c, p.pts, p.w + 22, forest ? '#5ea24c' : '#8fca5c'));
    (g.paths || []).forEach((p) => pathStroke(c, p.pts, p.w + 8, '#d9b77c'));
    (g.paths || []).forEach((p) => pathStroke(c, p.pts, p.w - 6, '#f3dba6'));
    (g.plazas || []).forEach((p) => {
      if (p.soft) {
        const gr = c.createRadialGradient(p.x, p.y, p.r * 0.2, p.x, p.y, p.r); gr.addColorStop(0, 'rgba(240,250,150,.75)'); gr.addColorStop(1, 'rgba(240,250,150,0)');
        c.fillStyle = gr; c.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
        return;
      }
      oval(c, p.x, p.y, p.r + 8, (p.r + 8) * 0.8, '#d9b77c', 0); oval(c, p.x, p.y, p.r, p.r * 0.8, '#e8e0cf', 0);
      for (let ring = 1; ring <= 5; ring++) {
        const n = ring * 9, rad = p.r * ring / 5.4;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.283 + ring;
          c.beginPath(); c.ellipse(p.x + Math.cos(a) * rad, p.y + Math.sin(a) * rad * 0.8, 15, 11, a, 0, 7);
          c.fillStyle = ['#d8cdb6', '#cfc3a8', '#e0d7c2'][(i + ring) % 3]; c.fill(); c.strokeStyle = 'rgba(120,100,70,.35)'; c.lineWidth = 2; c.stroke();
        }
      }
    });
    // 길 위의 자갈
    (g.paths || []).forEach((p) => {
      for (let i = 0; i < p.pts.length - 1; i++) {
        const [ax, ay] = p.pts[i], [bx, by] = p.pts[i + 1], L = Math.hypot(bx - ax, by - ay);
        for (let d = 0; d < L; d += 46) {
          const t = d / L, off = (R() - 0.5) * (p.w - 40);
          const x = ax + (bx - ax) * t - ((by - ay) / L) * off, y = ay + (by - ay) * t + ((bx - ax) / L) * off;
          c.beginPath(); c.ellipse(x, y, 5 + R() * 6, 4 + R() * 3, R() * 3, 0, 7); c.fillStyle = 'rgba(190,150,90,.5)'; c.fill();
        }
      }
    });
    // 물
    (g.streams || []).forEach((s) => {
      pathStroke(c, s.pts, s.w + 16, '#6aa84a'); pathStroke(c, s.pts, s.w, '#6fc3ec'); pathStroke(c, s.pts, s.w * 0.45, '#a9e2f7');
      for (let i = 0; i < s.pts.length - 1; i++) {
        const [ax, ay] = s.pts[i], [bx, by] = s.pts[i + 1];
        for (let t = 0.25; t < 1; t += 0.5) { oval(c, ax + (bx - ax) * t, ay + (by - ay) * t, 26, 17, '#c9cdd6', 3); }
      }
    });
    (g.ponds || []).forEach((p) => {
      oval(c, p.x, p.y, p.rx + 14, p.ry + 12, '#d9b77c', 0);
      c.beginPath(); c.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, 7); c.fillStyle = lg(c, 0, p.y - p.ry, 0, p.y + p.ry, '#8fd6f5', '#4d9fd9'); c.fill(); c.strokeStyle = '#3f86bd'; c.lineWidth = 5; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 4; c.beginPath(); c.ellipse(p.x - p.rx * 0.2, p.y - p.ry * 0.3, p.rx * 0.5, p.ry * 0.35, 0, 3.4, 4.6); c.stroke();
      [[-0.45, 0.3], [0.4, -0.2], [0.1, 0.5], [-0.1, -0.45]].forEach(([dx, dy], i) => {
        const x = p.x + dx * p.rx, y = p.y + dy * p.ry;
        c.beginPath(); c.moveTo(x, y); c.arc(x, y, 24, 0.5, 6); c.closePath(); c.fillStyle = '#5fbf5a'; c.fill(); c.strokeStyle = '#2f8a3c'; c.lineWidth = 3; c.stroke();
        if (i % 2) oval(c, x + 4, y - 4, 8, 8, '#ff9ac0', 2);
      });
    });
    // 풀포기
    c.lineCap = 'round';
    for (let i = 0; i < 700; i++) {
      const x = R() * map.w, y = R() * map.h;
      if ((g.paths || []).some((p) => M.distToLine(x, y, p.pts) < p.w / 2 + 6)) continue;
      c.strokeStyle = R() < 0.5 ? 'rgba(50,140,60,.55)' : 'rgba(230,255,170,.6)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x - 2, y - 9); c.moveTo(x, y); c.lineTo(x, y - 12); c.moveTo(x + 6, y); c.lineTo(x + 3, y - 9); c.stroke();
    }
    if (forest) for (let i = 0; i < 26; i++) { // 나뭇잎 사이로 드는 햇빛
      const x = R() * map.w, y = R() * map.h, r = 60 + R() * 90;
      const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,250,170,.3)'); gr.addColorStop(1, 'rgba(255,250,170,0)');
      c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // 가장자리 숲 울타리
    const b = g.border || {};
    const wall = (x0, y0, x1, y1) => {
      const cs = [];
      for (let x = x0; x <= x1; x += 74) for (let y = y0; y <= y1; y += 62) cs.push([x + (R() - 0.5) * 40, y + (R() - 0.5) * 30, 62 + R() * 26]);
      cs.sort((p, q) => p[1] - q[1]);
      clump(c, cs, forest ? '#2f8a4a' : '#3f9a4c', 4);
      c.globalAlpha = 0.5;
      cs.forEach(([x, y, r], i) => { if (i % 2) { c.beginPath(); c.arc(x - r * 0.25, y - r * 0.3, r * 0.4, 0, 7); c.fillStyle = forest ? '#4fae5c' : '#6cc45c'; c.fill(); } });
      c.globalAlpha = 1;
    };
    if (b.top) wall(-20, -20, map.w + 20, b.top - 90);
    if (b.bottom) wall(-20, b.bottom + 70, map.w + 20, map.h + 20);
    if (b.right) wall(b.right + 60, 0, map.w + 20, map.h);
  }
  function roomGround(c, map) {
    // 벽
    c.fillStyle = lg(c, 0, 0, 0, 240, '#ffe9c4', '#ffd9a0'); c.fillRect(0, 0, map.w, 240);
    c.fillStyle = 'rgba(255,255,255,.35)'; for (let x = 40; x < map.w; x += 120) { c.font = '34px serif'; c.fillText('★', x, 60 + ((x / 120) % 2) * 70); }
    box(c, 0, 196, map.w, 44, 0, '#c98a52', 3);
    // 마루
    c.fillStyle = lg(c, 0, 240, 0, map.h, '#e9b97c', '#d39a5c'); c.fillRect(0, 240, map.w, map.h - 240);
    c.strokeStyle = 'rgba(120,70,30,.35)'; c.lineWidth = 3;
    for (let y = 240, r = 0; y < map.h; y += 70, r++) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(map.w, y); c.stroke();
      for (let x = (r % 2) * 150; x < map.w; x += 300) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 70); c.stroke(); }
    }
    // 창문
    box(c, 420, 30, 250, 150, 10, lg(c, 0, 30, 0, 180, '#8fd3f4', '#d6f1fb'), 6);
    oval(c, 620, 70, 24, 24, '#ffe066', 0); line(c, [[545, 32], [545, 178]], '#fff', 6); line(c, [[422, 105], [668, 105]], '#fff', 6);
    poly(c, [[400, 20], [470, 20], [440, 190], [400, 190]], '#5b8fe0'); poly(c, [[690, 20], [620, 20], [650, 190], [690, 190]], '#5b8fe0');
    // 그림 액자
    box(c, 250, 50, 110, 110, 8, '#fff3c4', 5); c.font = '64px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🦸', 305, 108);
    // 양탄자
    oval(c, 620, 560, 250, 150, '#ff9ac0', 5); oval(c, 620, 560, 200, 116, '#ffd0e2', 0);
    c.fillStyle = '#ffd54a'; c.font = '150px serif'; c.fillText('★', 620, 568);
    // 침대
    box(c, 50, 190, 290, 250, 18, '#c98a52', 5); box(c, 62, 210, 266, 220, 12, '#fff', 4);
    box(c, 62, 290, 266, 140, 12, lg(c, 0, 290, 0, 430, '#6fa8f0', '#4a82d8'), 4);
    box(c, 90, 222, 120, 56, 18, '#fff7e6', 4);
    c.fillStyle = '#ffe066'; c.font = '30px serif'; [[110, 330], [200, 380], [280, 330], [150, 400]].forEach(([x, y]) => c.fillText('★', x, y));
    // 책장과 책상
    box(c, 720, 60, 200, 230, 8, '#b9774a', 5);
    for (let r = 0; r < 3; r++) {
      box(c, 732, 76 + r * 70, 176, 56, 4, '#8a5230', 3);
      for (let i = 0; i < 7; i++) box(c, 738 + i * 24, 84 + r * 70 + (i % 3) * 4, 18, 46 - (i % 3) * 4, 3, ['#e86a5a', '#f2c14e', '#7ec8a0', '#8fb6e8', '#d79ad6'][(i + r) % 5], 2.5);
    }
    box(c, 950, 190, 200, 100, 8, '#d9a56a', 5); box(c, 960, 130, 60, 60, 6, '#8fb6e8', 4); c.font = '50px serif'; c.fillText('✏️', 1100, 170);
    // 곰 인형
    c.font = '90px serif'; c.fillText('🧸', 120, 700);
  }
  function ground(map) {
    const cv = mk(map.w, map.h), c = cv.getContext('2d');
    if (map.ground.type === 'room') roomGround(c, map); else outdoor(c, map);
    return cv;
  }

  /** 별(얼굴 있는 금화 별) */
  function star(c, x, y, r) {
    c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.52 : r; c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
    c.closePath(); c.fillStyle = '#ffd54a'; c.fill(); c.lineWidth = Math.max(2, r * 0.14); c.strokeStyle = '#c9861a'; c.lineJoin = 'round'; c.stroke();
    c.fillStyle = '#7a4a10'; c.beginPath(); c.arc(x - r * 0.2, y, r * 0.07, 0, 7); c.arc(x + r * 0.2, y, r * 0.07, 0, 7); c.fill();
    c.beginPath(); c.arc(x, y + r * 0.1, r * 0.16, 0.2, Math.PI - 0.2); c.lineWidth = r * 0.07; c.strokeStyle = '#7a4a10'; c.stroke();
  }
  /** 빙글빙글 도는 포탈 (그림 파일이 있어도 반짝이는 덧그림에 쓴다) */
  function portal(c, x, y, h, t, onlyGlow) {
    const rx = h * 0.3, ry = h * 0.45, cy = y - ry - 8;
    const g = c.createRadialGradient(x, cy, 4, x, cy, ry * 1.5); g.addColorStop(0, 'rgba(150,200,255,.55)'); g.addColorStop(1, 'rgba(150,200,255,0)');
    c.fillStyle = g; c.fillRect(x - ry * 1.5, cy - ry * 1.5, ry * 3, ry * 3);
    if (onlyGlow) return;
    c.save(); c.translate(x, cy);
    c.beginPath(); c.ellipse(0, 0, rx + 14, ry + 14, 0, 0, 7); c.fillStyle = '#8d92a0'; c.fill(); c.lineWidth = 5; c.strokeStyle = O; c.stroke();
    c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); const gg = c.createRadialGradient(0, 0, 2, 0, 0, ry); gg.addColorStop(0, '#fff'); gg.addColorStop(0.35, '#8fd6ff'); gg.addColorStop(0.75, '#6a6ff0'); gg.addColorStop(1, '#4a2f9a'); c.fillStyle = gg; c.fill(); c.stroke();
    c.clip(); c.scale(rx / ry, 1); c.lineCap = 'round';
    for (let i = 0; i < 4; i++) { c.beginPath(); c.strokeStyle = `rgba(255,255,255,${0.55 - i * 0.1})`; c.lineWidth = 7 - i; c.arc(0, 0, ry * (0.25 + i * 0.2), t * 2.4 + i * 1.7, t * 2.4 + i * 1.7 + 2.6); c.stroke(); }
    c.restore();
  }

  /** 대화창 얼굴·장면 그림에 쓰는 주소(data URL) */
  const urls = {};
  const url = (kind) => (DRAW[kind] ? urls[kind] || (urls[kind] = sprite(kind).toDataURL()) : null);

  window.RPGArt = { sprite, ground, star, portal, url, has: (k) => !!DRAW[k] };
})();
