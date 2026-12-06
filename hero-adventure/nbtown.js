/* 단짝 마을 — 마을 북쪽 꽃 아치 너머의 이웃 동네(VillageExt 'nbtown').
   · 다 자라 독립한 단짝이 마을 빈터(4곳)가 다 차면 여기 빈터 8곳에 집을 짓는다(집 · 이사 · 놀러 가기는 buddy.js 가 그대로 한다).
   · 단짝 옷가게: 별로 단짝 옷 · 장신구를 사서 입힌다(buddy.js 의 옷장 — 사기 전에 '꼭 필요한가, 갖고 싶은가'와 남는 별을 함께 본다).
   · 동네 알림판: 이웃이 된 단짝들 · 집 모양 · 맡은 일을 한눈에 본다.
   벌도 없고 잃는 것도 없다. 말은 '친구'·'단짝'으로 부르고 lines() 가 녹음 목록으로 나간다. */
(function () {
  'use strict';
  let C = null;
  const NW = 2600, NH = 1700, PATHY = 960;
  const GATE = [2600, 430]; // 마을 북쪽(도서관 왼쪽 위) 꽃 아치
  const START = { nbtown: [260, 980] };
  const SHOP = [2330, 640], BOARD = [2330, 1200], OUT = [110, 900];
  const P = { tailor: { name: '옷가게 아주머니', art: 'npc_nb_tailor', emoji: '🧵' } };
  const B = () => window.Buddy;
  const SAY = {
    hello: '단짝 마을에 왔어요! 다 자란 단짝들이 집을 짓고 사는 이웃 동네예요.',
    shop: '어서 와요! 단짝에게 어울리는 옷을 골라 봐요. 한 번 산 옷은 계속 입힐 수 있어요.',
    tailor: '옷은 날씨와 하는 일에 맞게 입어요. 추운 날엔 목도리, 자전거를 탈 땐 안전모!',
    lot: '빈터예요. 다 자란 단짝이 이사 오면 여기에 집을 지어요.',
    board: '단짝 마을 알림판이에요. 이웃이 된 단짝들이 여기 적혀 있어요.',
    none: '아직 이 동네에 사는 단짝이 없어요. 단짝이 다 자라 마을 빈터가 다 차면 여기로 이사 와요.',
    out: '꽃길을 따라 우리 마을로 돌아가요.',
    gate: '꽃 아치 너머는 단짝 마을이에요. 단짝 옷가게와 이웃 단짝들의 집이 있어요.',
  };

  function paint(x) {
    // 꽃길(가운데 가로) · 집 앞 오솔길 · 울타리 둘레의 꽃
    x.fillStyle = '#e9d7a8'; x.fillRect(0, PATHY - 55, NW, 110);
    x.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < NW; i += 90) { x.beginPath(); x.ellipse(i + 40, PATHY + ((i / 90) % 2 ? 18 : -18), 26, 12, 0, 0, 7); x.fill(); }
    [520, 980, 1440, 1900].forEach((cx) => { x.fillStyle = '#ecdcb2'; x.fillRect(cx - 38, 660, 76, PATHY - 715); x.fillRect(cx - 38, PATHY + 55, 76, 1050 - PATHY - 55); });
    x.fillStyle = '#ecdcb2'; x.fillRect(SHOP[0] - 40, 660, 80, PATHY - 715);
    const col = ['#ff9fc0', '#ffd95a', '#ffffff', '#b9a4ff', '#ff8f6b'];
    for (let i = 0; i < 240; i++) { const fx = (i * 211) % NW, fy = i % 2 ? 320 + ((i * 37) % 60) : NH - 70 + ((i * 53) % 50); x.fillStyle = col[i % col.length]; x.beginPath(); x.arc(fx, fy, 7 + (i % 3) * 2, 0, 7); x.fill(); }
  }
  function area(st) {
    const EP = window.WorldData.EP, V = window.WorldData.V;
    const a = { id: 'nbtown', rev: `1${st.season || ''}`, name: '단짝 마을', w: NW, h: NH, walk: [60, 300, NW - 60, NH - 30],
      ground: { base: window.WorldData.seasonal('meadow', st.season), extra: paint }, blocks: [],
      exits: [{ x: 0, y: PATHY - 110, w: 70, h: 220, to: 'village', at: [GATE[0] - 10, GATE[1] + 110] }] };
    const trees = [];
    for (let i = 0; i < 14; i++) trees.push({ x: 120 + i * 180, y: 300, h: 200 + (i % 3) * 26, src: EP(['prop_tree_a', 'prop_tree_b', 'prop_tree_c'][i % 3]), col: { r: 22 }, deco: 1 });
    for (let i = 0; i < 14; i++) trees.push({ x: 160 + i * 180, y: NH - 40, h: 180 + (i % 3) * 22, src: EP(['prop_tree_b', 'prop_tree_c', 'prop_tree_a'][i % 3]), col: { r: 22 }, deco: 1 });
    a.deco = trees.concat(
      [[300, 860], [750, 860], [1210, 860], [1670, 860], [2130, 860], [750, 1070], [1670, 1070]].map(([x, y]) => ({ x, y, h: 190, src: V('prop_lamp'), col: { r: 12 }, glow: 230, glowY: 0.86, deco: 1 })),
      [[1210, 1100], [2130, 1100]].map(([x, y]) => ({ x, y, h: 84, src: V('prop_bench'), col: { box: [80, 26] }, deco: 1 })),
      [[300, 1180], [2560, 820], [2560, 1300]].map(([x, y]) => ({ x, y, h: 54, src: EP('prop_flowers'), deco: 1 })));
    return a;
  }
  const nbs = () => (B() && B()._nbs ? B()._nbs() : []);
  function ents() {
    const out = [], used = nbs().map((g) => g.lot), L = B() ? B().NBLOTS || [] : [];
    out.push(C.art('nb_shop', SHOP[0], SHOP[1], 270, { id: 'nb_shop', name: '단짝 옷가게', nameSize: 17, emoji: '👗', nameBg: 'rgba(255,236,246,.96)', col: { box: [220, 40] }, label: '👗 옷가게 들어가기', act: shop }));
    out.push(C.art(P.tailor.art, SHOP[0] - 190, SHOP[1] + 110, 168, { id: 'nb_tailor', name: P.tailor.name, emoji: P.tailor.emoji, col: { r: 20 }, label: '💬 옷가게 아주머니와 이야기하기', act: () => { C.sfx('good'); C.tell(SAY.tailor, P.tailor.name); C.later(2600, shop); } }));
    out.push(C.art('nb_board', BOARD[0], BOARD[1], 150, { id: 'nb_board', name: '동네 알림판', emoji: '📋', col: { box: [110, 26] }, label: '📋 알림판 보기', act: board }));
    out.push(C.art('nb_arch', OUT[0], OUT[1] + 40, 200, { id: 'nb_out', name: '우리 마을로', nameSize: 15, emoji: '🌸', noShadow: 1, label: '🏡 우리 마을로', act: () => { C.sfx('tap'); C.tell(SAY.out); C.travel('village', [GATE[0] - 10, GATE[1] + 110]); } }));
    L.forEach(([x, y], k) => {
      const i = k + 4; // 마을 빈터 4곳 다음 번호
      if (used.includes(i)) return;
      out.push(C.art('nb_lot', x, y - 40, 110, { id: `nb_lot${k}`, name: '빈터', nameSize: 14, emoji: '🪧', col: { r: 18 }, label: '🪧 빈터 살펴보기', act: () => { C.sfx('pop'); C.tell(SAY.lot); } }));
    });
    return out;
  }
  function shop() {
    if (!B() || !B().wardrobe) return;
    C.sfx('good');
    B().wardrobe(true);
  }
  function board() {
    const list = nbs(), esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    C.sfx('tap');
    const rows = list.map((g) => { const tr = (B().TR[g.job] || B().TR.greet); return `<div class="ok"><i>${tr.icon}</i><b>${esc(g.name)}</b><small>${g.lot >= 4 ? '단짝 마을' : '우리 마을'} · ${tr.job[0]}</small></div>`; }).join('');
    C.overlay(`<h2>📋 단짝 마을 알림판</h2>${list.length ? `<div class="tr-safe">${rows}</div>` : `<p>${SAY.none}</p>`}<p class="vl-sub">우리 마을 빈터 4곳이 다 차면 단짝 마을 빈터 8곳에 집을 지어요. 집 모양은 단짝에게 '이야기하기'를 눌러 같이 골라요.</p><button class="big-btn go" data-x>닫기</button>`);
    C.say(list.length ? SAY.board : SAY.none);
  }
  function patchArea(id, a) {
    if (id !== 'village') return a;
    a.rev += 'n';
    a.deco = (a.deco || []).filter((d) => d.glow || Math.hypot(d.x - GATE[0], (d.y - GATE[1]) * 1.3) > 190);
    return a;
  }
  function patchEnts(a, out) {
    if (a !== 'village') return out;
    out.push(C.art('nb_arch', GATE[0], GATE[1], 210, { id: 'nb_gate', name: '단짝 마을 가는 길 →', nameSize: 15, emoji: '🌸', nameBg: 'rgba(255,236,246,.96)', noShadow: 1, label: '🌸 단짝 마을 가기', act: () => { C.sfx('tap'); C.tell(SAY.gate); C.travel('nbtown', START.nbtown); } }));
    return out;
  }
  const areaOf = (id) => (typeof id !== 'string' ? null : id === 'nb_gate' ? 'village' : id.startsWith('nb_') ? 'nbtown' : null);
  function route(want, a) {
    if (a === 'nbtown' && want !== 'nbtown') return 'nb_out';
    if (a === 'village' && want === 'nbtown') return 'nb_gate';
    return null;
  }
  function arrived() { if (C.errand()) return; C.tell(SAY.hello); }
  const mapSpots = (a) => (a === 'nbtown' ? [['nb_shop', '👗', '옷가게'], ['nb_board', '📋', '알림판'], ['nb_out', '🏡', '우리 마을']] : a === 'village' ? [['nb_gate', '🌸', '단짝 마을']] : []);
  const sig = (a) => (a === 'nbtown' && C ? nbs().map((g) => `${g.lot}${g.look}`).join('') : '');
  function lines() { return Object.values(SAY).concat([P.tailor.name]); }
  function init(c) { C = c; }
  (window.VillageExt = window.VillageExt || []).push({ key: 'nbtown', init, areas: { nbtown: area }, START, NAMES: { nbtown: '단짝 마을' }, ICONS: { nbtown: '🌸' }, areaEnts: () => ents(), patchArea, patchEnts, areaOf, route, arrived, mapSpots, sig, lines });
})();
