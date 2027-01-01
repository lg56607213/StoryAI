/* 농장 마트 — 농장 오른쪽 위에 '🏪 마트' 가 선다(village.js 의 EXT_FILES 로 늦게 받아 온다). 주인은 너구리 아저씨(NPCS.trader).
   하는 일 셋:
   1) 매입(팔기): 바구니의 달걀 · 우유 · 채소 · 과일 · 꿀 · 밀 · 표고버섯과 집 부엌 선반의 연못 물고기를 '늘 같은 값'으로 사 준다.
      값은 집 부엌에서 살 때 값(cook.js GOODS)보다 별 1개 낮다(생선은 부엌 10 → 5~9). 시장(village.js)은 날마다 값이 다르고, 단골 가게와 마트는 같은 값(village_data price)이다 —
      어디에 파는 것이 이득인지 견주어 보는 공부가 된다(마트 줄에 '시장은 오늘 ⭐n' 이 같이 보인다).
   2) 씨앗 봉지: 3개 한 봉지에 당근 · 밀 ⭐10, 감자 ⭐15, 토마토 ⭐22, 딸기 ⭐30, 사과 ⭐45(밭에서 하나씩 심는 씨앗값보다 17%쯤 싸다). 한 종류 하루 2봉지까지(오늘 들어온 만큼만).
      씨앗 주머니(save.town.mt.seeds)에 들어가고, 밭에 심을 때 주머니에 씨앗이 있으면 별 대신 씨앗 한 개를 쓴다(village.js seedSheet). 별로 바로 사는 길(기존 씨앗값)은 그대로다.
   3) 미끼 가게: fish.js 의 baitShop 을 그대로 연다(지렁이 · 떡밥 10개 ⭐3, 새우 5개 ⭐3).
   교육: 6~7세 — 같은 값과 다른 값, 세기. 8세부터 — 팔기 전에 받을 별을 먼저 계산(하루 한 번), '3개 한 봉지가 하나씩 세 번보다 얼마나 싼가?' 견주기.
   저장: save.town.mt = { seeds{}, day{d, got{}, q}, n{sold, earned, seed, fish} } */
(function () {
  'use strict';
  let C = null;
  const $ = (q, r) => (r || document).querySelector(q);
  const VER = '2';
  const tier = () => (window.Grow ? window.Grow.tier() : 0);
  const bat = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };
  const eul = (w) => w + (bat(w) ? '을' : '를');
  // ── 매입 값: 집 부엌에서 살 때(kitchen, cook.js GOODS)보다 별 1개 낮게 ──
  const BUY = [
    { id: 'egg', price: 5, kitchen: 6 }, { id: 'milk', price: 5, kitchen: 6 }, { id: 'honey', price: 7, kitchen: 8 },
    { id: 'carrot', price: 4, kitchen: 5 }, { id: 'potato', price: 4, kitchen: 5 }, { id: 'tomato', price: 5, kitchen: 6 },
    { id: 'apple', price: 6, kitchen: 7 }, { id: 'berry', price: 5, kitchen: 6 }, { id: 'wheat', price: 3 }, { id: 'mu_pyogo', price: 6, kitchen: 7 },
  ];
  const FISH = { f_bungeo: 8, f_ingeo: 9, f_megi: 9, f_mikku: 5 }; // 부엌 생선 값 10 보다 낮게
  // ── 씨앗 봉지 ──
  const SEEDS = [
    { id: 'carrot', n: 3, price: 10 }, { id: 'wheat', n: 3, price: 10 }, { id: 'potato', n: 3, price: 15 },
    { id: 'tomato', n: 3, price: 22 }, { id: 'berry', n: 3, price: 30 }, { id: 'apple', n: 3, price: 45 },
  ];
  const SEED_DAY = 2;
  const SAY = {
    hi: '어서 와요! 농장 마트예요. 달걀, 채소, 연못 물고기를 늘 같은 값으로 사 줘요. 씨앗 봉지와 낚시 미끼도 팔아요.',
    same: '마트 값은 날마다 똑같아요. 시장은 날마다 값이 달라서, 어디에 파는 게 나은지 견주어 봐요.',
    empty: '팔 것이 아직 없어요. 밭에서 거둔 것, 목장의 달걀과 우유, 연못에서 잡은 물고기를 바구니에 담아 와요.',
    sold: (name, n, got) => `${name} ${n}개를 마트에 팔아서 별 ${got}개를 받았어요.`,
    seedHi: '씨앗 봉지예요. 봉지를 사면 씨앗 주머니에 들어가고, 밭에 심을 때 별 대신 씨앗을 써요.',
    seedGot: (name, n) => `${name} 씨앗 ${n}개를 주머니에 넣었어요. 농장 밭에 심어요.`, seedOut: '오늘 들어온 씨앗은 다 팔렸어요. 내일 또 들어와요.',
    noStar: (n) => `별이 ${n}개 더 있어야 해요. 거둔 것을 팔면 별이 생겨요.`,
    calc: '팔기 전에 받을 별을 먼저 세어 봐요.', bye: '또 와요! 거둔 것은 언제든 사 줄게요.',
    div: '세 개가 든 봉지로 사면, 밭에서 하나씩 세 번 심을 때보다 별을 아껴요.',
  };
  const KEEPER = () => (C.NPCS && C.NPCS.trader ? C.NPCS.trader : { name: '너구리 아저씨', icon: '🦝' });

  // ── 저장 ──
  function mt() {
    const t = C.T();
    if (!t.mt || typeof t.mt !== 'object') t.mt = {};
    const s = t.mt;
    ['seeds', 'n'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
    if (!s.day || s.day.d !== C.today()) s.day = { d: C.today(), got: {}, q: 0 };
    return s;
  }
  const seedN = (id) => Math.max(0, (mt().seeds[id] || 0) | 0);
  const seedAll = () => SEEDS.reduce((n, x) => n + seedN(x.id), 0);
  /** 밭에 심을 때 씨앗 주머니에서 하나 쓴다(village.js seedSheet). 없으면 false */
  function useSeed(id) { const s = mt(); if (seedN(id) <= 0) return false; s.seeds[id] = seedN(id) - 1; s.n.plant = (s.n.plant || 0) + 1; return true; }
  const pantry = () => { const t = C.T(); if (!t.ck || typeof t.ck !== 'object') t.ck = {}; if (!t.ck.pantry || typeof t.ck.pantry !== 'object') t.ck.pantry = {}; return t.ck.pantry; };
  /** 지금 팔 수 있는 것: 바구니의 매입 품목 + 부엌 선반의 연못 물고기 */
  function sellable() {
    const t = C.T(), out = [];
    BUY.forEach((b) => { const c = C.item(b.id), n = t.carry[b.id] || 0; if (c && n > 0) out.push({ id: b.id, c, n, price: b.price, kitchen: b.kitchen, from: 'carry' }); });
    const p = pantry(), VF = window.VFish;
    Object.keys(FISH).forEach((id) => { const n = p[id] || 0, f = VF && VF.item(id); if (n > 0 && f) out.push({ id, c: f, n, price: FISH[id], kitchen: 10, from: 'pantry', fish: 1 }); });
    return out;
  }
  function ensureCss() { if (!$('link[data-ckcss]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `cook.css?v=${VER}`; l.dataset.ckcss = 1; document.head.appendChild(l); } }

  // ── 마트 화면 ──
  function open(tab, quiet) {
    const s = mt(), tr = tier(), k = KEEPER();
    tab = tab || 'sell';
    let body;
    if (tab === 'sell') {
      const rows = sellable().map((x) => {
        const mk = !x.fish && x.c.price ? C.todayPrice(x.c) : null;
        return `<div class="mt-row"><span class="mt-pic">${C.ipic ? C.ipic(x.c) : C.pic(x.c.art, x.c.icon)}</span><div class="mt-name"><b>${x.c.name} ${x.n}${x.fish ? '마리' : '개'}</b>${window.EnBoot && !x.fish ? window.EnBoot.tag(x.id) : ''}
          <small class="${mk && mk.price > x.price ? 'up' : ''}">한 ${x.fish ? '마리' : '개'}에 늘 ⭐ ${x.price}${tr && x.kitchen ? ` · 부엌에서 살 때 ⭐ ${x.kitchen}` : ''}${mk ? ` · 시장은 오늘 ⭐ ${mk.price}` : ''}</small></div>
          <button class="big-btn small go" data-mtsell="${x.id}" data-from="${x.from}">팔기 ⭐ ${x.price * x.n}</button></div>`;
      }).join('');
      body = `<p class="vl-sub">${SAY.same}</p>${rows ? `<div class="mt-rows">${rows}</div>` : `<div class="vl-empty"><i>🧺</i><p>${SAY.empty}</p></div>`}`;
    } else if (tab === 'seed') {
      const cards = SEEDS.map((x) => {
        const c = C.item(x.id), got = s.day.got[x.id] || 0, out = got >= SEED_DAY, can = !out && C.stars() >= x.price;
        return `<button class="vl-seed${can ? '' : ' off'}" data-mtseed="${x.id}"><i>${C.ipic ? C.ipic(c) : C.pic(c.art, c.icon)}</i><b>${c.name} 씨앗</b><small>${out ? '오늘은 다 팔렸어요' : `${x.n}개 · 주머니 ${seedN(x.id)}`}</small><em>${out ? '내일 또' : `⭐ ${x.price}`}</em></button>`;
      }).join('');
      body = `<p class="vl-sub">${SAY.seedHi} 한 종류 하루 ${SEED_DAY}봉지예요.</p><div class="vl-seeds mt-seeds">${cards}</div>${tr ? `<p class="fsh-note">${SAY.div} (밭에서 별로 바로 심으면 당근 씨앗 한 번에 별 ${(C.item('carrot') || {}).seed || 4}개예요.)</p>` : ''}`;
    }
    C.overlay(`<h2>🏪 농장 마트 <small>⭐ ${C.stars()}</small></h2>
      <div class="mt-top"><span class="mt-keeper">${C.pic(k.art, k.icon)}</span><div class="mt-tabs"><button class="mt-tab${tab === 'sell' ? ' on' : ''}" data-mttab="sell">🧺 팔기</button><button class="mt-tab${tab === 'seed' ? ' on' : ''}" data-mttab="seed">🌱 씨앗 봉지${seedAll() ? ` <b>${seedAll()}</b>` : ''}</button><button class="mt-tab" data-mttab="bait">🪱 미끼</button></div></div>
      <div class="mt-body">${body}</div>`, (e) => {
      const tb = e.target.closest('[data-mttab]');
      if (tb) { C.sfx('tap'); if (tb.dataset.mttab === 'bait') { if (window.VFish) return window.VFish.baitShop(() => open('sell', 1)); return; } return open(tb.dataset.mttab, 1); }
      const sl = e.target.closest('[data-mtsell]');
      if (sl) return sell(sl.dataset.mtsell, sl.dataset.from, sl);
      const sd = e.target.closest('[data-mtseed]');
      if (sd) return buySeed(sd.dataset.mtseed, sd);
    });
    if (!quiet) C.later(300, () => C.say(tab === 'seed' ? SAY.seedHi : sellable().length ? [SAY.hi, SAY.same] : [SAY.hi, SAY.empty]));
  }
  async function sell(id, from, btn) {
    const s = mt(), t = C.T(), x = sellable().find((o) => o.id === id && o.from === from);
    if (!x) return;
    const got = x.price * x.n;
    // 8세부터 하루 한 번: 받을 별을 먼저 센다(틀려도 판다 — 답을 알려 준다)
    if (tier() && x.n > 1 && !s.day.q) {
      s.day.q = 1; C.api.persist();
      const k = KEEPER(), wrong = [got + x.price, Math.max(1, got - x.price)];
      const r = await C.quiz({ title: '🏪 마트 계산', ask: `${x.c.name} ${x.n}${x.fish ? '마리' : '개'}를 하나에 별 ${x.price}개씩 팔아요. 받을 별은 모두 몇 개일까요?`, opts: [['⭐', `${got}개`], ['⭐', `${wrong[0]}개`], ['⭐', `${wrong[1]}개`]], ok: 0, num: 1, why: `${Array.from({ length: x.n }, () => x.price).join(' + ')} = ${got}이에요.`, good: '맞아요! 계산을 잘했어요.', who: k.name, whoPic: k.art ? C.pic(k.art, k.icon) : undefined });
      const g = C.gstat('math'); g.req++; if (r.miss) g.hint++; else g.ok++;
      if (r.skip) { open('sell', 1); return; }
      open('sell', 1); btn = $(`#town [data-mtsell="${id}"]`);
    }
    if (from === 'pantry') { const p = pantry(); delete p[id]; s.n.fish = (s.n.fish || 0) + x.n; } else delete t.carry[id];
    C.addCoins(got);
    t.stat.sold = (t.stat.sold || 0) + x.n; t.stat.earned = (t.stat.earned || 0) + got; C.mon().earned += got;
    s.n.sold = (s.n.sold || 0) + x.n; s.n.earned = (s.n.earned || 0) + got;
    C.api.persist(); C.sfx('coin');
    const pill = $('#town .star-pill'); if (btn && pill) C.FX().fly('⭐', btn, pill, { size: 34, arc: 90, dur: 600 }).then(() => { C.sfx('buy'); C.hud(); }); else C.hud();
    open('sell', 1); C.refresh();
    C.say(SAY.sold(x.c.name, x.n, got));
  }
  function buySeed(id, btn) {
    const s = mt(), x = SEEDS.find((o) => o.id === id), c = C.item(id);
    if (!x || !c) return;
    if ((s.day.got[id] || 0) >= SEED_DAY) { C.sfx('nope'); C.FX().shake(btn); return C.say(SAY.seedOut); }
    if (C.stars() < x.price) { C.sfx('nope'); C.FX().shake(btn); return C.say(SAY.noStar(x.price - C.stars())); }
    C.pay(x.price, `seedbag:${id}`, (ok) => {
      if (!ok) return C.payFail(btn);
      s.seeds[id] = seedN(id) + x.n; s.day.got[id] = (s.day.got[id] || 0) + 1; s.n.seed = (s.n.seed || 0) + 1;
      C.api.persist(); C.sfx('buy'); C.hud();
      open('seed', 1); C.refresh();
      C.say(SAY.seedGot(c.name, x.n));
    });
  }

  // ── 마을에 끼워 넣기 ──
  function patchEnts(a, out) {
    if (a !== 'farm') return out;
    const at = (window.WorldData && window.WorldData.FARM && window.WorldData.FARM.mart) || [2520, 430]; // 나무가 덮지 않게 world_data.js 의 FARM.mart 자리(둘레는 꾸밈 없음)
    out.push(C.box(C.art('fm_mart', at[0], at[1], 300, { id: 'mt_mart', name: '농장 마트', emoji: '🏪', label: '🏪 마트에 팔기', badge: sellable().length ? '⭐' : null, act: () => open() })));
    return out;
  }
  const areaOf = (id) => (typeof id === 'string' && id.startsWith('mt_') ? 'farm' : null);
  const chips = (a) => { if (a !== 'farm') return ''; const n = seedAll(); return n ? `<button class="vw-chip" data-wc="xmtseed">🌱 씨앗 주머니 ${n}</button>` : ''; };
  function chipTap(k) { if (k !== 'xmtseed') return false; C.sfx('tap'); C.tell(`씨앗 주머니에 ${SEEDS.filter((x) => seedN(x.id)).map((x) => `${C.item(x.id).name} ${seedN(x.id)}개`).join(', ')}가 있어요. 밭에 심을 때 별 대신 써요.`); return true; }
  const sig = () => `${seedAll()}|${sellable().length ? 1 : 0}`;
  function parentHtml() {
    const s = mt(), n = s.n;
    return `<section><h3>농장 마트</h3><dl class="vp-facts"><div><dt>판 것</dt><dd>${n.sold || 0}개(물고기 ${n.fish || 0}마리) · 받은 별 ${n.earned || 0}개</dd></div><div><dt>씨앗 봉지</dt><dd>산 봉지 ${n.seed || 0}개 · 주머니로 심음 ${n.plant || 0}번 · 지금 ${SEEDS.filter((x) => seedN(x.id)).map((x) => `${C.item(x.id).name} ${seedN(x.id)}`).join(' · ') || '없음'}</dd></div></dl>
      <p class="vp-note">농장 마트(너구리 아저씨)는 달걀 · 우유 · 꿀 · 채소 · 과일 · 밀 · 표고버섯과 연못 물고기를 늘 같은 값으로 삽니다. 값은 집 부엌에서 살 때보다 별 1개 낮습니다(밀 3, 당근 · 감자 4, 토마토 · 딸기 · 달걀 · 우유 5, 사과 · 표고버섯 6, 꿀 7, 붕어 8, 잉어 · 메기 9, 미꾸라지 5). 단골 가게도 같은 값입니다. 시장은 날마다 값이 달라 마트 줄에 '시장은 오늘 ⭐n' 이 같이 보여, 어디에 파는 것이 이득인지 견주게 됩니다. 씨앗 봉지는 3개가 들었고 당근 · 밀 별 10개, 감자 15개, 토마토 22개, 딸기 30개, 사과 45개이며(밭에서 하나씩 심는 것보다 조금 쌉니다) 한 종류 하루 ${SEED_DAY}봉지까지 삽니다. 주머니의 씨앗은 밭에 심을 때 별 대신 쓰입니다(별로 바로 심는 값은 그대로). 미끼 가게는 연못가와 같습니다. 8세부터는 팔기 전에 받을 별을 먼저 계산합니다(하루 한 번, 틀려도 팝니다).</p></section>`;
  }
  function lines() {
    const out = Object.values(SAY).filter((v) => typeof v === 'string');
    out.push(`${SAY.seedHi} 한 종류 하루 ${SEED_DAY}봉지예요.`, '맞아요! 계산을 잘했어요.', '씨앗 주머니에 씨앗이 있어요. 별 대신 씨앗을 써요.');
    SEEDS.forEach((x) => { const c = C && C.item ? C.item(x.id) : null; if (c) out.push(SAY.seedGot(c.name, x.n)); });
    return out;
  }
  function init(ctx) { C = ctx; ensureCss(); }
  (window.VillageExt = window.VillageExt || []).push({ key: 'mart', init, patchEnts, areaOf, chips, chipTap, sig, parentHtml, lines });
  window.VMart = { BUY, FISH, SEEDS, SEED_DAY, seedN, useSeed, _open: open, _mt: () => mt(), _sellable: sellable };
})();
