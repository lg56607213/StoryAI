/* 우리 집 부엌 — 재료를 꺼내 손수 요리한다. home.js 의 요리하기(가스레인지) · 냉장고 열기에서 넘어온다 (home.js 가 늦게 받아 온다).
   흐름: 요리 고르기 → 모자란 재료는 그 자리에서 별로 산다(5~10개, 농장·숲에서 모은 것은 공짜) → 손 씻기 · 어른과 불 켜기 약속 →
         냉장고로 걸어가 재료를 꺼내고 → 가스레인지 앞에서 요리 판이 열린다. 재료를 손에 들고 톡톡 깨고 · 붓고 · 썰고 · 뿌리고 · 섞고 · 뒤집고 · 익히고 →
         접시에 담고 설거지까지. 그릇 안 그림과 손질법은 놀이의 요리 학원(play.js 의 Play.kitchen())과 같은 엔진이라 손맛이 같다.
   만든 요리는 집의 요리 목록(HomeLife.MEALS · save.town.home.meals)에 들어가서 식탁에서 먹고, 단짝에게도 준다(buddy.js 의 밥 고르기가 HomeLife.foods() 를 본다).
   생선은 농장 연못 낚시(fish.js)로 잡은 것과 바다 낚시(sea.js)로 잡은 것을 쓴다.
   교육: 차례(레시피) 읽기 · 셈(8세부터: 재료 수 · 두 접시 · 재료값) · 생활 습관(손 씻기 · 불 조심 · 설거지) · 나눔(단짝과 나눠 먹기). 보호자 기록에 남는다.
   별: 재료 사기는 별을 쓰는 곳(5~10개). 요리를 처음 만든 때만 별 3개 — 집 안 활동은 원래 별을 주지 않아서 작게 둔다. 기존 값·보상은 바꾸지 않는다.
   저장: save.town.ck = { pantry{재료:개수}, made{요리:횟수}, first{요리:1}, bought, spent, q{ok,hint}, day{d, n} }
   새 요리는 RECIPES 에 한 줄(그림은 tools/village_art.py 의 item_meal_*), 새 살 거리는 GOODS 에 한 줄. */
(function () {
  'use strict';
  const $ = (q, r) => (r || document).querySelector(q);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const bat = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };
  const eul = (w) => w + (bat(w) ? '을' : '를');
  const ga = (w) => w + (bat(w) ? '이' : '가');
  let C = null, K = null, run = 0, panel = null;
  let pal = false; // 단짝과 같이 요리하기(단짝 방에서 왔다): 재료는 모두 있는 것으로 하고 꺼내지도 되돌리지도 않는다. 요리 판에 단짝이 같이 선다
  const HM = () => window.HomeLife;
  const palInfo = () => (window.Pet && window.Pet.info ? window.Pet.info() : { src: '', name: '' });
  const palName = () => palInfo().name || '단짝';
  const T = () => C.T();
  const tier = () => (window.Grow ? window.Grow.tier() : 0);
  const VER = '3';
  const FIRST_STAR = 3; // 처음 만든 요리에만. 바꾸면 SAY.first 도 고친다

  // ── 살 수 있는 재료(별 5~10개). farm 인 것은 농장·숲에서 모은 것을 먼저 쓰고, 없을 때만 산다. 산 것은 부엌 선반(pantry)에만 두고 팔 수는 없다 ──
  const GOODS = [
    { id: 'egg', name: '달걀', icon: '🥚', price: 7, farm: 1 }, { id: 'milk', name: '우유', icon: '🥛', price: 7, farm: 1 },
    { id: 'carrot', name: '당근', icon: '🥕', price: 5, farm: 1 }, { id: 'tomato', name: '토마토', icon: '🍅', price: 7, farm: 1 },
    { id: 'potato', name: '감자', icon: '🥔', price: 5, farm: 1 }, { id: 'apple', name: '사과', icon: '🍎', price: 8, farm: 1 },
    { id: 'berry', name: '딸기', icon: '🍓', price: 8, farm: 1 }, { id: 'honey', name: '꿀', icon: '🍯', price: 10, farm: 1 },
    { id: 'bread', name: '빵', icon: '🍞', price: 8, farm: 1 }, { id: 'mushroom', name: '버섯', icon: '🍄', price: 7, farm: 'mu_pyogo' },
    { id: 'rice', name: '쌀밥', icon: '🍚', price: 5 }, { id: 'flour', name: '밀가루', icon: '🌾', price: 5 }, { id: 'oil', name: '식용유', icon: '🫗', price: 5 },
    { id: 'salt', name: '소금', icon: '🧂', price: 5 }, { id: 'sugar', name: '설탕', icon: '🍬', price: 5 }, { id: 'butter', name: '버터', icon: '🧈', price: 7 },
    { id: 'cheese', name: '치즈', icon: '🧀', price: 8 }, { id: 'ham', name: '햄', icon: '🥓', price: 8 }, { id: 'gim', name: '김', icon: '🟩', price: 5 },
    { id: 'tteok', name: '떡', icon: '🍡', price: 7 }, { id: 'eomuk', name: '어묵', icon: '🍢', price: 7 }, { id: 'onion', name: '양파', icon: '🧅', price: 5 },
    { id: 'cucumber', name: '오이', icon: '🥒', price: 5 }, { id: 'lettuce', name: '상추', icon: '🥬', price: 5 }, { id: 'gochu', name: '고추장', icon: '🌶️', price: 5 },
    { id: 'doenjang', name: '된장', icon: '🟤', price: 5 }, { id: 'miyeok', name: '미역', icon: '🌿', price: 5 }, { id: 'curry', name: '카레', icon: '🍛', price: 7 },
    { id: 'yubu', name: '유부', icon: '🟨', price: 7 }, { id: 'garae', name: '가래떡', icon: '🤍', price: 7 }, { id: 'ricepowder', name: '쌀가루', icon: '🥡', price: 5 },
    { id: 'sesame', name: '참깨', icon: '✨', price: 5 }, { id: 'syrup', name: '시럽', icon: '🍯', price: 5 }, { id: 'choco', name: '초콜릿', icon: '🍫', price: 7 },
    { id: 'banana', name: '바나나', icon: '🍌', price: 7 }, { id: 'fish', name: '생선', icon: '🐟', price: 10, fish: 1 },
  ];
  const GOOD = {}; GOODS.forEach((g) => { GOOD[g.id] = g; });
  const POND_FISH = ['f_bungeo', 'f_ingeo', 'f_megi', 'f_mikku']; // fish.js 가 잡아 선반에 넣는 것
  const WHERE = { mushroom: '숲길에서 따요', nu_bam: '숲길에서 주워요', na_gosari: '숲길에서 뜯어요', na_ssuk: '숲길에서 뜯어요' };

  // ── 재료가 손에 들린 모습(그릇 안 그림 엔진의 ING 에 더하는 것) ──
  const SH_MORE = {
    potato: '<path d="M-9-6Q0-11 9-6Q12 0 9 6Q0 11-9 6Q-12 0-9-6Z" fill="#f3d98b" stroke="#c9a858" stroke-width="1.3"/><circle r="1.2" cx="-3" cy="-1" fill="#d9b964"/><circle r="1.2" cx="4" cy="2" fill="#d9b964"/>',
    apple: '<path d="M-9-7H9V7Q0 11-9 7Z" fill="#fff6e0" stroke="#e23b2c" stroke-width="2.4"/><circle r="1.4" cx="-2" cy="0" fill="#6b3f26"/><circle r="1.4" cx="3" cy="1" fill="#6b3f26"/>',
    berry: '<path d="M-8-6Q0-12 8-6Q10 4 0 10Q-10 4-8-6Z" fill="#e8333f" stroke="#b81f2c" stroke-width="1.3"/><circle r="4" cy="-1" fill="#fff" fill-opacity=".55"/>',
    miyeok: '<path d="M-12 0Q-6-7 0 0T12 0" fill="none" stroke="#2f6b3a" stroke-width="5" stroke-linecap="round"/>',
    fishbit: '<path d="M-10-5H8Q12 0 8 5H-10Z" fill="#f6e7d0" stroke="#c9a373" stroke-width="1.4"/><path d="M-8-2Q0 0 6-2M-8 2Q0 0 6 2" stroke="#e2c9a4" stroke-width="1" fill="none"/>',
    garae: '<ellipse rx="9" ry="6" fill="#fffaf0" stroke="#dccdb0" stroke-width="1.4" transform="rotate(-20)"/>',
    songpyeon: '<path d="M-11 4Q0-13 11 4Q0 8-11 4Z" fill="#cfe9c0" stroke="#8cc27a" stroke-width="1.5"/>',
    gimbit: '<rect x="-5" y="-5" width="10" height="10" rx="1" fill="#1d2b24"/>',
    sesame: '<ellipse rx="1.8" ry="1.1" fill="#f1e2b8" stroke="#c9b27f" stroke-width=".4"/>',
    riceball: '<circle r="13" fill="#fffdf6" stroke="#e2d9c6" stroke-width="1.6"/><rect x="-5" y="-13" width="10" height="26" rx="1" fill="#1d2b24"/><circle r="1" cx="-6" cy="-5" fill="#e07a30"/><circle r="1" cx="7" cy="4" fill="#e07a30"/>',
    skewer: '<path d="M-26 0H26" stroke="#b58150" stroke-width="2.4" stroke-linecap="round"/><rect x="-18" y="-6" width="12" height="12" rx="3" fill="#f6e7d0" stroke="#c9a373" stroke-width="1.2"/><rect x="-5" y="-6" width="10" height="12" rx="3" fill="#f6eef8" stroke="#c9a2d6" stroke-width="1.2"/><rect x="6" y="-6" width="12" height="12" rx="3" fill="#f6e7d0" stroke="#c9a373" stroke-width="1.2"/>',
  };
  const SHEET_MORE = {
    fish: () => '<path d="M-62 0Q-30-38 24-30L58-52L50-6L58 40L24 24Q-30 38-62 0Z" fill="#9fb9d6" stroke="#5f7fa6" stroke-width="3"/><path d="M-40 0Q-10-22 20-18M-40 0Q-10 22 20 18" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/><circle r="4.5" cx="-44" cy="-6" fill="#223"/><path class="sc-grill" d="M-30-14l12 28M-10-20l12 40M10-22l10 40" stroke="#8b5a2b" stroke-width="3" stroke-linecap="round" opacity="0"/>',
    yubu: () => '<g fill="#f2c56a" stroke="#c9953a" stroke-width="3"><rect x="-70" y="-24" width="40" height="48" rx="8"/><rect x="-20" y="-24" width="40" height="48" rx="8"/><rect x="30" y="-24" width="40" height="48" rx="8"/></g>',
  };
  const ING_MORE = {
    oil: { e: '🫗', n: '식용유', act: 'pour', taps: 2, look: 'liquid', c: 'rgba(255,224,110,.62)' },
    potato: { e: '🥔', n: '감자', act: 'chop', taps: 3, look: 'bits', sh: 'potato', per: 2 },
    apple: { e: '🍎', n: '사과', act: 'chop', taps: 3, look: 'bits', sh: 'apple', per: 2 },
    berry: { e: '🍓', n: '딸기', act: 'chop', taps: 3, look: 'bits', sh: 'berry', per: 2 },
    doenjang: { e: '🟤', n: '된장', act: 'scoop', taps: 2, look: 'dollop', c: '#8a5a2b', tint: '#c9a46a' },
    miyeok: { e: '🌿', n: '미역', act: 'drop', taps: 3, look: 'bits', sh: 'miyeok', per: 2, verb: '넣어요' },
    curry: { e: '🍛', n: '카레', act: 'scoop', taps: 2, look: 'dollop', c: '#d89a2b', tint: '#e0a83a' },
    fish: { e: '🐟', n: '생선', act: 'drop', taps: 1, look: 'sheet', sh: 'fish', verb: '올려요' },
    fishbit: { e: '🐟', n: '생선', act: 'chop', taps: 3, look: 'bits', sh: 'fishbit', per: 2 },
    yubu: { e: '🟨', n: '유부', act: 'drop', taps: 1, look: 'sheet', sh: 'yubu', verb: '놓아요' },
    ricepowder: { e: '🥡', n: '쌀가루', act: 'pour', taps: 3, look: 'pile', c: '#fffdf6', c2: '#e6dfd0', dots: 1 },
    garae: { e: '🤍', n: '가래떡', act: 'chop', taps: 3, look: 'bits', sh: 'garae', per: 3 },
    sesame: { e: '✨', n: '참깨', act: 'shake', taps: 3, look: 'bits', sh: 'sesame', per: 8, c: '#f1e2b8' },
    gimbit: { e: '🟩', n: '김 가루', act: 'shake', taps: 3, look: 'bits', sh: 'gimbit', per: 5, c: '#1d2b24' },
    mushroom: null, // play.js 의 것을 그대로 쓴다
  };
  // 재료 손질이 그릇 안에 보이는 법(LOOK)은 엔진에 있고, 손으로 하는 일(TAP 의 fx)에 부엌에서만 쓰는 것을 더한다
  const FX_MORE = {
    eggflip(sc) { const g = sc.svg.querySelector('.sc-bits'); if (g) g.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(.08) translateY(-30px)', offset: 0.5 }, { transform: 'scaleY(1)' }], { duration: 420, easing: 'ease-in-out' }); },
    fishflip(sc, i) { const g = sc.svg.querySelector('.sc-bits'); if (g) { g.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(.1)', offset: 0.5 }, { transform: 'scaleY(1)' }], { duration: 420 }); const gr = sc.svg.querySelector('.sc-grill'); if (gr) gr.style.opacity = Math.min(1, i * 0.5); } },
    riceball(sc, i) { sc.g('top', `<g class="sc-pop">${SH_MORE.riceball}</g>`, '', { at: [[-34, -30], [34, -30], [0, 30]][(i - 1) % 3] }); if (i === 1) { ['liq', 'mass', 'bits'].forEach((n) => { const el = sc.svg.querySelector(`.sc-${n}`); if (el) el.style.opacity = 0.25; }); } },
    halfmoon(sc, i) { sc.g('top', `<g class="sc-pop" transform="scale(1.6)">${SH_MORE.songpyeon}</g>`, '', { at: [[-40, -34], [40, -34], [-40, 34], [40, 34], [0, 0]][(i - 1) % 5] }); if (i === 1) ['liq', 'mass', 'bits'].forEach((n) => { const el = sc.svg.querySelector(`.sc-${n}`); if (el) el.style.opacity = 0.2; }); },
    pinch(sc, i) { sc.g('top', `<g class="sc-pop"><path d="M-10-7Q2-13 11-5Q14 5 4 10Q-8 12-12 3Z" fill="#fff5dc" stroke="#e2cfa6" stroke-width="2"/></g>`, '', { at: [[-30, -26], [26, -30], [-6, 6], [30, 24], [-34, 26], [0, -40]][(i - 1) % 6] }); },
    press(sc, i, n) { const g = sc.svg.querySelector('.sc-bits'); if (g) g.style.transform = `scale(${1 + (i / n) * 0.25}, ${1 - (i / n) * 0.18})`; },
    skewer(sc, i) { sc.g('top', `<g class="sc-pop" transform="rotate(-20)">${SH_MORE.skewer}</g>`, '', { at: [[0, -40], [0, -8], [0, 24], [0, 52]][(i - 1) % 4] }); if (i === 1) { const b = sc.svg.querySelector('.sc-bits'); if (b) b.style.opacity = 0.3; } },
    fill(sc, i) { const bits = sc.svg.querySelector('.sc-bits'); if (!bits) return; const x = [-50, 0, 50][(i - 1) % 3]; sc.g('top', `<g class="sc-pop"><rect x="-16" y="-18" width="32" height="20" rx="6" fill="#fffdf6" stroke="#e2d9c6" stroke-width="1.5"/></g>`, '', { at: [x, -6] }); },
    wash(sc, i, n) { sc.bubbles(Math.round(4 + i * 3), 0, sc.R * 0.9, 2, 5); if (i >= n) { ['liq', 'mass', 'bits', 'top', 'fx'].forEach((k) => { const el = sc.svg.querySelector(`.sc-${k}`); if (el) { el.style.transition = 'opacity .5s'; el.style.opacity = 0; } }); } },
    // 익히기 전에 반죽 그릇에서 팬으로 옮기는 요리(팬케이크 · 호떡)는 엔진의 cake 모습을 쓴다
  };

  // ── 요리 차례. ADD 는 재료를 손에 들고 손질(톡톡 · 붓기 · 썰기 · 뿌리기 · 올리기 · 떠 넣기), MIX 는 빙글빙글 섞기, TAP 은 손으로 하는 일, COOK 은 불 ──
  const ADD = (k, say, o) => Object.assign({ t: 'add', k, say }, o);
  const MIX = (say, short = '섞기', keep = false) => ({ t: 'mix', say, short, icon: '🥄', keep });
  const TAP = (say, short, icon, n, fx, o) => Object.assign({ t: 'tap', say, short, icon, n, fx }, o);
  const COOK = (say, short, fx, icon = '🔥') => ({ t: 'cook', say, short, icon, fx });
  const OK = (say, short, icon, tip) => ({ t: 'ok', say, short, icon, tip });
  const SERVE = (say = '접시에 예쁘게 담아요') => ({ t: 'serve', say, short: '담기', icon: '🍽️' });
  const WASH = () => TAP('쓴 그릇을 설거지해요', '설거지', '🧽', 4, 'wash');
  const WATER = (say = '물을 부어요') => ADD('water', say, { free: 1 });
  const FIRE = OK('불은 뜨거워서 어른과 함께 켜요. 순이 할머니를 불러요', '어른 부르기', '👵', '불을 켠 뒤에는 팬 손잡이와 냄비를 맨손으로 잡지 않아요.');
  const KNIFE = OK('칼은 어른이 함께 잡아 줘요. 손가락은 칼날에서 멀리!', '어른과 칼 잡기', '🔪', '썰 때는 재료를 꼭 잡고, 칼날이 가는 쪽에 손을 두지 않아요.');
  // need: 꺼내 쓰는 재료(개수) · pot: 처음 그릇(bowl 그릇 · pan 프라이팬 · pot 냄비 · board 도마 · plate 접시 · cup 컵 · tray 오븐 판) · wash: 섞으면 드는 빛깔
  // fact: 다 만들고 듣는 한 줄(영양 · 문화) · lv: 1 쉬움 · 2 보통 · 3 어려움(어린 아이도 다 할 수 있다 — 추천 순서일 뿐) · fest: 명절 음식 표시
  const RECIPES = [
    { id: 'meal_egg', name: '달걀프라이', icon: '🍳', lv: 1, pot: 'pan', need: { egg: 1, oil: 1 }, fact: '달걀에는 몸을 튼튼하게 하는 단백질이 많아요. 노른자는 해처럼 동그랗지요.',
      steps: [FIRE, ADD('oil', '프라이팬에 식용유를 쪼르르 뿌려요'), ADD('egg', '달걀을 가져와 팬 가장자리에 톡톡 깨요', { r: 37 }), COOK('지글지글 익혀요', '익히기', 'fry'), TAP('뒤집개로 살짝 뒤집어요', '뒤집기', '🍳', 1, 'eggflip'), ADD('salt', '소금을 솔솔 뿌려요', { in: [0, 0, 27] }), SERVE(), WASH()] },
    { id: 'meal_toast', name: '꿀 토스트', icon: '🍯', lv: 1, pot: 'pan', need: { bread: 1, butter: 1, honey: 1 }, fact: '빵은 밀로 만들어요. 밀은 농장에서 자라서 방앗간에서 가루가 되지요.',
      steps: [FIRE, ADD('butter', '팬에 버터를 올려 녹여요', { melts: 2, pool: 46 }), ADD('bread', '빵을 올려요'), COOK('노릇노릇 구워요', '굽기', 'pan'), TAP('휙 뒤집어요', '뒤집기', '🍞', 1, 'eggflip'), ADD('honey', '꿀을 지그재그로 뿌려요', { look: 'drizzle', act: 'pour', taps: 3, c: '#f5b21a', w: 34 }), SERVE(), WASH()] },
    { id: 'meal_shake', name: '딸기 우유', icon: '🥤', lv: 1, pot: 'cup', wash: '#ffb6c9', need: { berry: 2, milk: 1, honey: 1 }, fact: '우유에는 뼈를 튼튼하게 하는 칼슘이 들어 있어요.',
      steps: [KNIFE, ADD('berry', '딸기를 씻어서 썰어 넣어요', { sc: 1.3 }), ADD('milk', '컵에 우유를 부어요'), ADD('honey', '꿀을 한 숟가락 넣어요'), COOK('믹서로 윙 갈아요', '갈기', 'blend', '🌀'), SERVE('컵에 빨대를 꽂아요'), WASH()] },
    { id: 'meal_fruitsalad', name: '과일 샐러드', icon: '🍎', lv: 1, pot: 'bowl', need: { apple: 1, berry: 1, banana: 1, honey: 1 }, fact: '과일은 색깔마다 몸에 좋은 것이 달라요. 골고루 먹으면 더 좋아요.',
      steps: [KNIFE, ADD('apple', '사과를 씻어서 깍둑 썰어요', { sc: 1.3 }), ADD('berry', '딸기를 썰어 넣어요', { sc: 1.3 }), ADD('banana', '바나나를 썰어 넣어요', { sc: 1.3 }), ADD('honey', '꿀을 한 숟가락 떠 넣어요'), MIX('살살 섞어요', '섞기', true), SERVE(), WASH()] },
    { id: 'meal_salad', name: '채소 샐러드', icon: '🥗', lv: 1, pot: 'bowl', need: { tomato: 1, carrot: 1, lettuce: 1, oil: 1 }, fact: '채소를 날로 먹으면 비타민이 그대로 남아요. 꼭꼭 씹어 먹어요.',
      steps: [KNIFE, ADD('lettuce', '상추를 씻어서 그릇에 깔아요'), ADD('tomato', '토마토를 썰어 올려요', { sc: 1.35 }), ADD('carrot', '당근을 썰어 올려요', { in: [0, 0, 40], sc: 1.3 }), ADD('oil', '올리브유를 살짝 뿌려요', { look: 'drizzle', taps: 2, c: '#d8c95a', w: 30 }), MIX('살살 섞어요', '섞기', true), SERVE(), WASH()] },
    { id: 'meal_jumeok', name: '주먹밥', icon: '🍙', lv: 1, pot: 'bowl', wash: '#fff2d6', need: { rice: 1, carrot: 1, sesame: 1, salt: 1 }, fact: '주먹밥은 손으로 꼭꼭 뭉쳐 만들어서 소풍 갈 때 들고 가기 좋아요.',
      steps: [ADD('rice', '그릇에 밥을 담아요'), ADD('carrot', '당근을 잘게 썰어 넣어요', { sc: 1.2 }), ADD('sesame', '참깨를 솔솔 뿌려요'), ADD('salt', '소금을 조금만 뿌려요', { in: [0, 0, 27] }), MIX('골고루 섞어요'), TAP('손에 물을 묻히고 동글동글 뭉쳐요', '뭉치기', '🍙', 3, 'riceball'), SERVE(), WASH()] },
    { id: 'meal_sandwich', name: '샌드위치', icon: '🥪', lv: 1, pot: 'plate', need: { bread: 2, lettuce: 1, tomato: 1, cheese: 1, ham: 1 }, fact: '샌드위치는 빵 사이에 여러 재료를 넣어 한 손에 들고 먹을 수 있게 만든 음식이에요.',
      steps: [ADD('bread', '접시에 빵을 놓아요'), ADD('lettuce', '상추를 올려요'), KNIFE, ADD('tomato', '토마토를 썰어 올려요', { row: [-2, -27, 27], sc: 1.35 }), ADD('cheese', '치즈를 올려요'), ADD('ham', '햄을 올려요'), ADD('bread', '빵으로 덮어요', { at: [5, -5] }), TAP('반으로 잘라요', '자르기', '🔪', 2, 'half'), SERVE(), WASH()] },
    { id: 'meal_pancake', name: '팬케이크', icon: '🥞', lv: 2, pot: 'bowl', wash: '#ffeab0', need: { flour: 1, egg: 1, milk: 1, butter: 1, syrup: 1 }, fact: '반죽을 익히면 안의 공기가 부풀어서 팬케이크가 두툼해져요.',
      steps: [ADD('flour', '그릇에 밀가루를 부어요'), ADD('egg', '달걀을 톡톡 깨 넣어요', { r: 21, at: [5, -4] }), ADD('milk', '우유를 부어요'), MIX('반죽을 잘 섞어요'), FIRE, ADD('batter', '팬에 반죽을 부어요', { auto: 1, to: 'pan' }), COOK('노릇노릇 구워요', '굽기', 'pan'), TAP('휙 뒤집어요', '뒤집기', '🥞', 3, 'flip'), ADD('butter', '버터를 올려요', { melts: 1, pool: 15, at: [5, -6], verb: '올려요' }), ADD('syrup', '시럽을 뿌려요', { w: 30 }), SERVE(), WASH()] },
    { id: 'meal_gimbap', name: '김밥', icon: '🍙', lv: 2, pot: 'board', need: { gim: 1, rice: 1, carrot: 1, cucumber: 1, egg: 1 }, fact: '김밥은 소풍과 운동회 날의 음식이에요. 김은 바다에서 자라는 해조류예요.',
      steps: [ADD('gim', '김을 펴요'), ADD('rice', '밥을 얇게 펴요', { look: 'sheet', sh: 'riceflat', at: [0, -4] }), KNIFE, ADD('carrot', '당근을 길게 썰어 올려요', { sh: 'carrotL', per: 1, row: [6, -44, 44] }), ADD('cucumber', '오이를 길게 썰어 올려요', { row: [17, -44, 44] }),
        ADD('jidan', '달걀지단을 올려요', { at: [0, 29], from: 'egg' }), TAP('돌돌 말아요', '말기', '🌀', 4, 'roll'), TAP('칼로 썰어요', '썰기', '🔪', 5, 'slice'), SERVE(), WASH()] },
    { id: 'meal_soup', name: '당근 수프', icon: '🥣', lv: 2, pot: 'pot', wash: '#f4a65e', need: { carrot: 2, milk: 1, salt: 1 }, fact: '당근의 주황빛은 눈을 밝게 하는 비타민 에이가 되는 색소예요.',
      steps: [FIRE, WATER('냄비에 물을 부어요'), KNIFE, ADD('carrot', '당근을 썰어 넣어요', { sc: 1.2 }), COOK('보글보글 끓여요', '끓이기', 'boil'), ADD('milk', '우유를 부어요'), ADD('salt', '소금을 조금 뿌려요', { in: [0, 0, 30] }), MIX('잘 저어요', '젓기'), SERVE('그릇에 담아요'), WASH()] },
    { id: 'meal_mushsoup', name: '버섯 수프', icon: '🍲', lv: 2, pot: 'pot', wash: '#e9d2b2', need: { mushroom: 2, milk: 1, salt: 1 }, fact: '버섯은 식물도 동물도 아닌 균류예요. 숲의 그늘진 곳에서 자라요.',
      steps: [FIRE, WATER('냄비에 물을 부어요'), ADD('mushroom', '버섯을 썰어 넣어요'), COOK('보글보글 끓여요', '끓이기', 'boil'), ADD('milk', '우유를 부어요'), ADD('salt', '소금을 조금 뿌려요', { in: [0, 0, 30] }), MIX('잘 저어요', '젓기'), SERVE('그릇에 담아요'), WASH()] },
    { id: 'meal_jeon', name: '감자전', icon: '🥔', lv: 2, pot: 'bowl', wash: '#f5e7bd', need: { potato: 2, flour: 1, egg: 1, oil: 1 }, fact: '감자는 땅속에서 자라는 줄기예요. 비 오는 날 전을 부치는 소리는 빗소리와 닮았대요.',
      steps: [KNIFE, ADD('potato', '감자를 잘게 썰어요(강판에 갈아도 좋아요)', { sc: 1.2 }), ADD('flour', '밀가루를 부어요'), ADD('egg', '달걀을 톡톡 깨 넣어요', { r: 21 }), MIX('반죽을 섞어요'), FIRE, ADD('oil', '팬에 식용유를 뿌려요', { to: 'pan' }), ADD('batter', '반죽을 동그랗게 부어요', { auto: 1 }), COOK('노릇노릇 부쳐요', '부치기', 'pan'), TAP('뒤집개로 뒤집어요', '뒤집기', '🥞', 2, 'flip'), SERVE(), WASH()] },
    { id: 'meal_bokkeum', name: '볶음밥', icon: '🍚', lv: 2, pot: 'pan', wash: '#f0c97a', need: { rice: 1, egg: 1, carrot: 1, onion: 1, oil: 1 }, fact: '볶음밥은 남은 밥과 채소를 알뜰하게 쓰는 요리예요. 음식을 남기지 않는 지혜지요.',
      steps: [FIRE, ADD('oil', '팬에 식용유를 뿌려요'), KNIFE, ADD('onion', '양파를 썰어 넣어요'), ADD('carrot', '당근을 잘게 썰어 넣어요', { sc: 1.1 }), ADD('rice', '밥을 넣어요'), ADD('egg', '달걀을 톡톡 깨 넣어요', { r: 20 }), COOK('달달 볶아요', '볶기', 'fry', '🍳'), MIX('주걱으로 골고루 섞어요', '섞기', true), ADD('salt', '소금을 조금 뿌려요', { in: [0, 0, 30], free: 1 }), SERVE(), WASH()] },
    { id: 'meal_tteokbokki', name: '떡볶이', icon: '🍢', lv: 2, pot: 'pot', need: { tteok: 1, eomuk: 1, onion: 1, gochu: 1, egg: 1 }, fact: '떡볶이는 쫄깃한 떡을 매콤달콤한 양념에 볶은 우리나라 간식이에요.',
      steps: [FIRE, WATER('냄비에 물을 부어요'), ADD('gochu', '고추장을 풀어요', { tint: '#e4502e' }), ADD('tteok', '떡을 넣어요'), KNIFE, ADD('eomuk', '어묵을 썰어 넣어요'), ADD('onion', '양파를 썰어 넣어요'), COOK('보글보글 끓여요', '끓이기', 'boil'), ADD('boiled', '삶은 달걀을 올려요', { from: 'egg' }), SERVE(), WASH()] },
    { id: 'meal_doenjang', name: '된장국', icon: '🍲', lv: 2, pot: 'pot', need: { doenjang: 1, potato: 1, onion: 1 }, fact: '된장은 콩을 삭혀서 만들어요. 오래 두어도 상하지 않는 조상들의 지혜예요.',
      steps: [FIRE, WATER('냄비에 물을 부어요'), ADD('doenjang', '된장을 한 숟가락 풀어요'), KNIFE, ADD('potato', '감자를 썰어 넣어요', { sc: 1.1 }), ADD('onion', '양파를 썰어 넣어요'), COOK('보글보글 끓여요', '끓이기', 'boil'), SERVE('국그릇에 담아요'), WASH()] },
    { id: 'meal_miyeok', name: '미역국', icon: '🥣', lv: 2, pot: 'pot', need: { miyeok: 1, oil: 1, salt: 1 }, fact: '생일날 미역국을 먹는 건 아기를 낳은 엄마가 미역국으로 몸을 돌본 데서 왔어요.',
      steps: [FIRE, ADD('oil', '냄비에 참기름을 살짝 둘러요', { taps: 1 }), ADD('miyeok', '불린 미역을 넣어요'), WATER('물을 부어요'), COOK('보글보글 끓여요', '끓이기', 'boil'), ADD('salt', '소금으로 간을 해요', { in: [0, 0, 34] }), SERVE('국그릇에 담아요'), WASH()] },
    { id: 'meal_curry', name: '카레', icon: '🍛', lv: 3, pot: 'pot', need: { curry: 1, potato: 1, carrot: 1, onion: 1, oil: 1, rice: 1 }, fact: '카레는 인도에서 온 음식이에요. 여러 향신료를 섞어서 노란빛이 나요.',
      steps: [FIRE, ADD('oil', '냄비에 식용유를 뿌려요'), KNIFE, ADD('onion', '양파를 썰어 넣어요'), ADD('potato', '감자를 썰어 넣어요', { sc: 1.1 }), ADD('carrot', '당근을 썰어 넣어요', { sc: 1.1 }), COOK('달달 볶아요', '볶기', 'fry', '🍳'), WATER('물을 부어요'), ADD('curry', '카레를 떠 넣어 풀어요'), COOK('보글보글 끓여요', '끓이기', 'boil'), ADD('rice', '접시에 밥을 담고 카레를 끼얹어요', { auto: 1, to: 'plate' }), SERVE(), WASH()] },
    { id: 'meal_sujebi', name: '수제비', icon: '🥟', lv: 3, pot: 'bowl', wash: '#fff2d6', need: { flour: 1, potato: 1, salt: 1 }, fact: '수제비는 반죽을 손으로 뚝뚝 떼어 넣어 끓이는 음식이에요. 손 맛이 담겨요.',
      steps: [ADD('flour', '그릇에 밀가루를 부어요'), WATER('물을 조금씩 부어요'), MIX('반죽을 치대요', '치대기'), FIRE, WATER('냄비에 물을 끓여요', { to: 'pot' }), COOK('물이 끓어요', '끓이기', 'boil'), KNIFE, ADD('potato', '감자를 썰어 넣어요', { sc: 1.1 }), TAP('반죽을 뚝뚝 떼어 넣어요', '떼어 넣기', '🥟', 6, 'pinch'), ADD('salt', '소금으로 간을 해요', { in: [0, 0, 34] }), SERVE('국그릇에 담아요'), WASH()] },
    { id: 'meal_tteokguk', name: '떡국', icon: '🥣', lv: 2, pot: 'pot', fest: '설날', need: { garae: 1, egg: 1, gim: 1 }, fact: '설날에 떡국을 먹으면 한 살 더 먹는대요. 하얀 가래떡은 새해를 깨끗하게 맞는 마음이에요.',
      steps: [KNIFE, ADD('garae', '가래떡을 어슷하게 썰어요'), FIRE, WATER('냄비에 물을 부어요'), COOK('보글보글 끓여요', '끓이기', 'boil'), ADD('jidan', '달걀지단을 올려요', { from: 'egg' }), ADD('gimbit', '김 가루를 뿌려요', { from: 'gim' }), SERVE('국그릇에 담아요'), WASH()] },
    { id: 'meal_songpyeon', name: '송편', icon: '🥟', lv: 3, pot: 'pot', wash: '#f4f0e4', fest: '추석', need: { ricepowder: 1, sesame: 1, sugar: 1 }, fact: '추석에는 그해 거둔 햅쌀로 송편을 빚어요. 반달 모양은 점점 차오르는 달처럼 좋아지라는 뜻이에요.',
      steps: [ADD('ricepowder', '쌀가루를 부어요'), WATER('뜨거운 물을 조금씩 부어요'), MIX('반죽을 치대요', '치대기'), ADD('sesame', '참깨와 설탕을 섞어 소를 만들어요'), ADD('sugar', '설탕을 조금 넣어요', { in: [0, 0, 20] }), TAP('반달 모양으로 빚어요', '빚기', '🥟', 5, 'halfmoon'), FIRE, COOK('찜통에 쪄요', '찌기', 'boil', '♨️'), SERVE(), WASH()] },
    { id: 'meal_hotteok', name: '호떡', icon: '🫓', lv: 3, pot: 'bowl', wash: '#f7e3b5', need: { flour: 1, sugar: 1, oil: 1 }, fact: '호떡은 겨울 길거리의 따끈한 간식이에요. 안의 설탕이 녹아 뜨거우니 호호 불어 먹어요.',
      steps: [ADD('flour', '그릇에 밀가루를 부어요'), WATER('물을 부어요'), MIX('반죽을 섞어요'), ADD('sugar', '설탕을 넣어 소를 만들어요', { in: [0, 0, 20] }), FIRE, ADD('oil', '팬에 식용유를 뿌려요', { to: 'pan' }), ADD('batter', '반죽을 팬에 올려요', { auto: 1 }), TAP('누르개로 꾹꾹 눌러 펴요', '누르기', '👐', 3, 'press'), COOK('노릇노릇 구워요', '굽기', 'pan'), TAP('휙 뒤집어요', '뒤집기', '🫓', 2, 'flip'), SERVE(), WASH()] },
    { id: 'meal_cookie', name: '쿠키', icon: '🍪', lv: 3, pot: 'bowl', wash: '#e9c48a', need: { butter: 1, sugar: 1, egg: 1, flour: 1, choco: 1 }, fact: '쿠키는 오븐에서 구우면 반죽 속 버터가 녹아 바삭해져요.',
      steps: [ADD('butter', '그릇에 버터를 넣어요', { at: [-20, 12] }), ADD('sugar', '설탕을 부어요', { at: [17, -15] }), ADD('egg', '달걀을 톡톡 깨 넣어요', { r: 20, at: [-12, -20] }), ADD('flour', '밀가루를 부어요', { r: 0.5, at: [12, 16] }),
        MIX('반죽을 잘 섞어요'), ADD('chip', '초콜릿을 잘게 부숴 뿌려요', { from: 'choco', spread: 0.7 }), TAP('동글동글 빚어요', '빚기', '🍪', 4, 'ball', { to: 'tray' }), FIRE, COOK('오븐에 구워요', '굽기', 'oven'), SERVE(), WASH()] },
    { id: 'meal_yubu', name: '유부초밥', icon: '🍘', lv: 2, pot: 'bowl', wash: '#fff2d6', need: { rice: 1, sesame: 1, yubu: 1 }, fact: '유부는 두부를 얇게 썰어 튀긴 것이에요. 콩으로 만들어서 몸에 좋아요.',
      steps: [ADD('rice', '그릇에 밥을 담아요'), ADD('sesame', '참깨를 뿌려요'), MIX('골고루 섞어요'), ADD('yubu', '유부 주머니를 접시에 놓아요', { to: 'plate' }), TAP('밥을 유부 속에 채워요', '채우기', '🍘', 3, 'fill'), SERVE(), WASH()] },
    { id: 'meal_fishgrill', name: '생선구이', icon: '🐟', lv: 2, pot: 'pan', need: { fish: 1, oil: 1, salt: 1 }, fact: '생선에는 머리를 좋게 하는 오메가 삼이 들어 있어요. 가시는 조심해서 골라내요.',
      steps: [FIRE, ADD('oil', '팬에 식용유를 뿌려요'), ADD('fish', '손질한 생선을 올려요'), ADD('salt', '소금을 솔솔 뿌려요', { in: [0, 0, 40] }), COOK('노릇노릇 구워요', '굽기', 'fry'), TAP('뒤집개로 살짝 뒤집어요', '뒤집기', '🐟', 2, 'fishflip'), SERVE(), WASH()] },
    { id: 'meal_fishskewer', name: '생선 꼬치', icon: '🍢', lv: 2, pot: 'board', need: { fish: 1, onion: 1, oil: 1 }, fact: '꼬치는 재료를 한입 크기로 썰어 꿰어요. 꼬치 끝은 뾰족하니 조심해요.',
      steps: [KNIFE, ADD('fishbit', '생선을 한입 크기로 썰어요', { from: 'fish' }), ADD('onion', '양파를 썰어요'), TAP('꼬치에 번갈아 꿰어요', '꿰기', '🍢', 4, 'skewer'), FIRE, ADD('oil', '팬에 식용유를 뿌려요', { to: 'pan' }), COOK('노릇노릇 구워요', '굽기', 'fry'), SERVE(), WASH()] },
    { id: 'meal_maeuntang', name: '매운탕', icon: '🍲', lv: 3, pot: 'pot', min: 1, need: { fish: 1, gochu: 1, onion: 1, potato: 1 }, fact: '매운탕은 갓 잡은 물고기로 끓이는 얼큰한 국이에요. 민물고기로도 바닷물고기로도 끓여요.',
      steps: [FIRE, WATER('냄비에 물을 부어요'), ADD('gochu', '고추장을 풀어요', { tint: '#e4502e' }), KNIFE, ADD('potato', '감자를 썰어 넣어요', { sc: 1.1 }), ADD('onion', '양파를 썰어 넣어요'), ADD('fishbit', '생선을 토막 내어 넣어요', { from: 'fish' }), COOK('보글보글 끓여요', '끓이기', 'boil'), SERVE('뚝배기에 담아요'), WASH()] },
  ];
  RECIPES.forEach((m) => { m.art = `item_${m.id}`; });
  const REC = {}; RECIPES.forEach((m) => { REC[m.id] = m; });
  const ORD = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째', '여덟째', '아홉째', '열째', '열한째', '열두째', '열셋째', '열넷째'];

  const SAY = {
    ask: '무엇을 만들까요? 재료가 모자라면 그 자리에서 살 수 있어요.',
    palAsk: '단짝이랑 같이 요리해요! 재료는 다 있어요. 무엇을 만들까요?', palStop: '요리를 멈췄어요. 다음에 단짝이랑 또 해요.',
    palCheer: ['잘한다!', '나도 해 볼래!', '냄새 좋다!', '우와, 맛있겠다!', '같이 하니까 재밌어!'], fridge: '냉장고와 선반이에요. 농장에서 거둔 것과 산 재료가 있어요.',
    short: '별이 조금 모자라요. 조금 더 모아서 다시 와요.', where: (w) => `이건 살 수 없어요. ${w}.`, need: '꼭 필요한 것만 사요. 농장에서 거둔 것은 공짜예요.',
    bought: (n) => `${n}${bat(n) ? '을' : '를'} 샀어요. 선반에 두었어요.`, fetch: '냉장고에서 재료를 꺼내 와요.', got: '재료를 다 꺼냈어요! 가스레인지 앞으로 가요.',
    start: (m) => `${m.name} 만들기를 시작해요. 차례대로 해 봐요.`, step: (i, s) => `${ORD[i] || `${i + 1}번째`}, ${s.say}.`, press: '단추를 여러 번 눌러요.',
    turn: (n) => `지금은 ${n} 차례예요.`, done: (m) => `${m.name} 완성! 맛있겠다!`, first: '처음 만든 요리라 별 세 개를 받았어요!',
    wash: '설거지까지 다 했어요. 부엌이 깨끗해요!', eat: '식탁에서 먹어요.', share: '단짝과 나눠 먹어요.', keep: '냉장고에 넣어 두었어요. 식탁에서 꺼내 먹을 수 있어요.',
    qOk: '맞아요! 참 잘 셈했어요.', qTry: '다시 세어 볼까요?', hot: '뜨거워요! 냄비와 팬은 맨손으로 잡지 않아요.',
    noFish: '생선이 없어요. 농장 연못에서 낚시를 하거나 바다에서 잡아 와요. 살 수도 있어요.',
  };

  // ── 저장 ──
  function ck() {
    const t = T();
    if (!t.ck || typeof t.ck !== 'object') t.ck = {};
    const s = t.ck;
    ['pantry', 'made', 'first', 'q'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
    if (!s.day || s.day.d !== C.today()) s.day = { d: C.today(), n: 0, buy: 0 };
    return s;
  }
  const hm = () => HM()._hm();
  // ── 재료 있나: 농장 창고·바구니(공짜) → 부엌 선반(산 것) → 생선은 연못·바다에서 잡은 것 ──
  const seaCatch = () => { const t = T(); return t.sea && t.sea.catch && typeof t.sea.catch === 'object' ? t.sea.catch : null; };
  const farmId = (id) => { const g = GOOD[id]; return g && g.farm ? (g.farm === 1 ? id : g.farm) : id; };
  const farmStock = (id) => { const t = T(), f = farmId(id); return (t.bag[f] || 0) + (t.carry[f] || 0); };
  function fishList() { // [id, n, name, art, icon]
    const p = ck().pantry, out = [];
    POND_FISH.forEach((id) => { if (p[id]) out.push({ id, n: p[id], pond: 1 }); });
    const sc = seaCatch(); if (sc) Object.keys(sc).forEach((id) => { if (sc[id] > 0) out.push({ id, n: sc[id], sea: 1 }); });
    return out;
  }
  const fishStock = () => fishList().reduce((n, f) => n + f.n, 0) + (ck().pantry.fish || 0);
  const stock = (id) => (id === 'fish' ? fishStock() : farmStock(id) + (ck().pantry[id] || 0));
  function take(id, n) {
    const t = T(), p = ck().pantry;
    for (let i = 0; i < n; i++) {
      if (id === 'fish') { const f = fishList()[0]; if (f && f.pond) { p[f.id]--; if (!p[f.id]) delete p[f.id]; } else if (f && f.sea) { const sc = seaCatch(); sc[f.id]--; if (!sc[f.id]) delete sc[f.id]; } else if (p.fish) { p.fish--; if (!p.fish) delete p.fish; } continue; }
      const f = farmId(id);
      if (t.carry[f]) { t.carry[f]--; if (!t.carry[f]) delete t.carry[f]; } else if (t.bag[f]) { t.bag[f]--; if (!t.bag[f]) delete t.bag[f]; } else if (p[id]) { p[id]--; if (!p[id]) delete p[id]; }
    }
  }
  /** 재료 이름·그림: 살 거리(GOODS) → 마을 물건(village_data) → 숲의 것 → 연못·바다 물고기 */
  function good(id) {
    if (GOOD[id]) { const g = GOOD[id], it = g.farm ? C.item(farmId(id)) : null; return { id, name: g.name, icon: g.icon, art: it ? it.art : null, price: g.price }; }
    const it = C.item(id) || (window.Forest && window.Forest.item && window.Forest.item(id)) || (window.VFish && window.VFish.item(id)) || (window.VSea && window.VSea.FISH.find((f) => f.id === id));
    return it ? { id, name: it.name, icon: it.icon, art: it.art || `item_${id}` } : { id, name: id, icon: '🍽️' };
  }
  const pic = (id) => { const g = good(id); return C.pic(g.art, g.icon); };
  const missing = (m) => (pal ? [] : Object.keys(m.need).filter((k) => stock(k) < m.need[k]).map((k) => ({ id: k, n: m.need[k] - stock(k) })));
  const canBuy = (id) => !!GOOD[id];
  const cost = (list) => list.reduce((s, x) => s + (GOOD[x.id] ? GOOD[x.id].price * x.n : 0), 0);
  const madeN = (id) => ck().made[id] || 0;
  const hmMeals = () => hm().meals;

  // ── 냉장고 · 선반 · 재료 사기 ──
  function pantrySheet(from) {
    C.sfx('tap');
    const p = ck().pantry, h = hm(), cells = [];
    C.ITEMS.forEach((c) => { const n = farmStock(c.id); if (n) cells.push(`<span class="hm-cell"><i>${C.pic(c.art, c.icon)}</i><b>${c.name}</b><em>${n}</em></span>`); });
    Object.keys(p).forEach((id) => { if (!p[id] || POND_FISH.includes(id)) return; const g = good(id); cells.push(`<span class="hm-cell buy"><i>${C.pic(g.art, g.icon)}</i><b>${g.name}</b><em>${p[id]}</em></span>`); });
    fishList().forEach((f) => { const g = good(f.id); cells.push(`<span class="hm-cell fish"><i>${C.pic(g.art, g.icon)}</i><b>${g.name}</b><em>${f.n}</em><small>${f.sea ? '바다' : '연못'}</small></span>`); });
    const meals = HM().MEALS.filter((m) => h.meals[m.id]).map((m) => `<span class="hm-cell meal"><i>${C.pic(m.art, m.icon)}</i><b>${m.name}</b><em>${h.meals[m.id]}</em></span>`);
    C.overlay(`<h2>🧊 냉장고와 선반</h2>${cells.length ? `<div class="hm-cells">${cells.join('')}</div>` : '<p class="vl-sub">재료가 없어요. 농장에서 거두거나 아래에서 사요.</p>'}${meals.length ? `<p class="vl-sub">만든 요리</p><div class="hm-cells">${meals.join('')}</div>` : ''}
      <div class="vl-row center"><button class="big-btn go" data-ckshop>🛒 재료 사기</button>${from === 'cook' ? '<button class="big-btn" data-ckcook>🍳 요리하기</button>' : ''}</div><p class="vl-sub">농장 창고와 바구니에 있는 것은 공짜로 꺼내 써요. 산 재료는 선반에 두고 요리에만 써요.</p>`, (e) => {
      if (e.target.closest('[data-ckshop]')) { C.sfx('tap'); return shopSheet(null, () => pantrySheet(from)); }
      if (e.target.closest('[data-ckcook]')) { C.sfx('tap'); return menu(); }
    });
    C.later(300, () => C.say(SAY.fridge));
  }
  /** 재료 가게. want 가 있으면 모자란 것(그 요리에 필요한 것)을 먼저 보여 주고 '모두 사기'를 둔다 */
  function shopSheet(want, back) {
    const p = ck().pantry, miss = want ? missing(want) : [];
    const card = (g, n) => `<button class="vl-seed ck-good${n ? ' want' : ''}" data-ckbuy="${g.id}"><i>${C.pic(good(g.id).art, g.icon)}</i><b>${g.name}</b><small>${n ? `${n}개 모자라요` : `선반에 ${stock(g.id)}개`}</small><em>⭐ ${g.price}</em></button>`;
    const noBuy = miss.filter((x) => !canBuy(x.id));
    const wantHtml = want ? `<p>${esc(want.name)}에 ${miss.length ? '모자란 재료예요.' : '필요한 재료가 다 있어요!'}</p>${miss.length ? `<div class="vl-seeds ck-goods">${miss.filter((x) => canBuy(x.id)).map((x) => card(GOOD[x.id], x.n)).join('')}</div>` : ''}${noBuy.map((x) => `<p class="vl-sub">${esc(good(x.id).name)}: ${WHERE[x.id] || WHERE[farmId(x.id)] || '마을에서 모아 와요'}</p>`).join('')}${miss.length && !noBuy.length ? `<button class="big-btn go" data-ckbuyall>🛒 모자란 재료 모두 사기 <small>⭐ ${cost(miss)}</small></button>` : ''}<p class="vl-sub">다른 재료</p>` : '';
    C.overlay(`<h2>🛒 재료 사기</h2>${wantHtml}<div class="vl-seeds ck-goods">${GOODS.filter((g) => !want || !miss.some((x) => x.id === g.id)).map((g) => card(g, 0)).join('')}</div>
      <p class="vl-sub ck-wallet">가진 별 ⭐<b>${C.stars()}</b> · 꼭 필요한 것만 사요. 농장에서 거둔 것은 공짜예요.</p>${want ? `<button class="big-btn" data-ckdone>${miss.length ? '그만 사기' : '🍳 이제 요리하기'}</button>` : ''}`, (e) => {
      const b = e.target.closest('[data-ckbuy]'), all = e.target.closest('[data-ckbuyall]');
      if (e.target.closest('[data-ckdone]')) { C.sfx('tap'); return back ? back() : C.closeOverlay(); }
      if (all) { const list = missing(want).filter((x) => canBuy(x.id)), n = cost(list); if (!n) return; if (C.stars() < n) { C.sfx('nope'); C.FX().shake(all); return C.say(SAY.short); }
        return C.pay(n, 'cook:all', (ok) => { if (!ok) return C.payFail(all); list.forEach((x) => { p[x.id] = (p[x.id] || 0) + x.n; }); bought(n, list.length); C.say(`모자란 재료를 모두 샀어요. 별 ${n}개를 썼어요.`); shopSheet(want, back); }); }
      if (!b) return;
      const g = GOOD[b.dataset.ckbuy];
      if (C.stars() < g.price) { C.sfx('nope'); C.FX().shake(b); return C.say(SAY.short); }
      C.pay(g.price, `cook:${g.id}`, (ok) => { if (!ok) return C.payFail(b); p[g.id] = (p[g.id] || 0) + 1; bought(g.price, 1); C.say(SAY.bought(g.name)); shopSheet(want, back); });
    });
    C.later(300, () => C.say(want && miss.length ? `${want.name}에 모자란 재료가 있어요. 사거나, 모아 와요.` : SAY.need));
  }
  function bought(n, k) { const s = ck(); s.bought = (s.bought || 0) + k; s.spent = (s.spent || 0) + n; s.day.buy = (s.day.buy || 0) + n; const gs = C.gstat('eco'); gs.ok++; C.api.persist(); C.sfx('buy'); C.hud(); }

  // ── 요리 고르기 ──
  function menu() {
    C.sfx('tap');
    const tr = tier(), list = RECIPES.filter((m) => !m.min || tr >= m.min).slice().sort((a, b) => a.lv - b.lv);
    const cards = list.map((m) => { const miss = missing(m), ok = !miss.length; return `<button class="vl-rec ck-rec${ok ? ' can' : ''}" data-ckm="${m.id}"><span class="vl-rec-pic">${C.pic(m.art, m.icon)}</span><b>${m.name}${m.fest ? ` <small class="ck-fest">${m.fest}</small>` : ''}</b><div class="vl-needs">${Object.keys(m.need).map((k) => (pal ? `<span class="ok">${pic(k)} ${m.need[k]}</span>` : `<span class="${stock(k) >= m.need[k] ? 'ok' : 'no'}">${pic(k)} ${Math.min(stock(k), m.need[k])}/${m.need[k]}</span>`)).join('')}</div>${madeN(m.id) ? `<i class="ck-made">${madeN(m.id)}번</i>` : ''}<u class="ck-lv">${'★'.repeat(m.lv)}</u></button>`; }).join('');
    const head = pal ? `<h2>🐾 ${esc(palName())}${bat(palName()) ? '이' : ''}랑 무엇을 만들까요?</h2>` : '<h2>🍳 무엇을 만들까요?</h2>';
    const foot = pal ? `<p class="vl-sub">★ 은 어려운 정도예요. 단짝과 같이 할 때는 재료가 모두 있어요. 마음에 드는 요리를 골라요!</p>`
      : '<div class="vl-row center"><button class="big-btn" data-ckpan>🧊 냉장고 보기</button><button class="big-btn go" data-ckshop>🛒 재료 사기</button></div><p class="vl-sub">★ 은 어려운 정도예요. 어느 것이든 해 볼 수 있어요. 재료가 모자라면 눌러서 살 수 있어요.</p>';
    C.overlay(`${head}<div class="vl-recs ck-recs">${cards}</div>${foot}`, (e) => {
      if (e.target.closest('[data-ckpan]')) { C.sfx('tap'); return pantrySheet('cook'); }
      if (e.target.closest('[data-ckshop]')) { C.sfx('tap'); return shopSheet(null, menu); }
      const b = e.target.closest('[data-ckm]'); if (!b) return;
      const m = REC[b.dataset.ckm], miss = missing(m);
      if (miss.length) { C.sfx('pop'); if (miss.some((x) => x.id === 'fish') && !canBuy('fish')) C.say(SAY.noFish); return shopSheet(m, () => menu()); }
      C.sfx('good'); begin(m);
    });
    C.later(300, () => C.say(pal ? SAY.palAsk : SAY.ask));
  }
  /** 걸어서 그것 앞에 가는 것을 기다린다 */
  const wait = (ms) => new Promise((r) => C.later(ms, r));
  function arrive(id) {
    return new Promise((res) => {
      const W = C.W(), e = W.ent(id);
      if (!e) return res(false);
      W.walkTo(id, true);
      const t0 = Date.now();
      const poll = () => { const h = W.hero(); const ok = Math.hypot(h.x - e.x, h.y - e.y) < 230 && !h.moving && Date.now() - t0 > 350; if (ok || Date.now() - t0 > 7000) return res(ok); setTimeout(poll, 120); };
      setTimeout(poll, 200);
    });
  }
  async function begin(m) {
    const h = hm(), my = ++run;
    C.closeOverlay();
    if (!h.day.wash) { const r = await HM()._ask('before'); if (r.skip) return; C.tell(HM().SAYH.goWash); return C.later(600, () => C.W().walkTo('hm_sink', true)); }
    if (!h.day.cook && m.steps.some((s) => s.t === 'cook')) { const r = await HM()._ask('fire'); if (r.skip) return; }
    if (my !== run) return;
    C.tell(SAY.fetch);
    await arrive('hm_fridge');
    if (my !== run) return;
    if (!pal) Object.keys(m.need).forEach((k) => take(k, m.need[k]));
    C.api.persist();
    const p = C.W().hero(); C.W().burst(p.x, p.y - 120, 10, ['#ffe08a', '#fff', '#bfe8ff']); C.W().float(p.x, p.y - 170, Object.keys(m.need).map((k) => good(k).icon).join(' '), '#fff');
    C.sfx('pop'); C.tell(SAY.got);
    await wait(700);
    await arrive('hm_stove');
    if (my !== run) return;
    openPanel(m);
  }

  // ── 요리 판 ──
  function ensureCss() { if (!$('link[data-ckcss]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `cook.css?v=${VER}`; l.dataset.ckcss = 1; document.head.appendChild(l); } }
  function heroSrc() { const EP = window.EP1_ART || {}, suit = (C.api.save().suit || 'hero'); const a = (suit !== 'hero' && EP[`hero_suit_${suit}`]) || EP.hero_down_0; return a ? a.src : ''; }
  const ING = () => Object.assign({}, K.ING, Object.fromEntries(Object.entries(ING_MORE).filter(([, v]) => v)));
  function closePanel() { if (panel) { panel.remove(); panel = null; } run++; try { C.W().busy = false; } catch (e) { /* 무시 */ } C.api.hush(); }
  function openPanel(d) {
    if (!K) K = window.Play.kitchen();
    Object.assign(K.SH, SH_MORE); Object.assign(K.SHEET, SHEET_MORE);
    ensureCss(); closePanel();
    const mine = ++run, IG = ING(), town = $('#town');
    C.W().busy = true;
    const tr = tier(), steps = d.steps.slice();
    // 8세부터는 끝에 셈 물음 하나(설거지 앞)
    if (tr) steps.splice(steps.length - 1, 0, quizStep(d, tr));
    const tray = shuffle([...new Set(steps.filter((s) => s.t === 'add' && !s.auto).map((s) => s.k))].concat(extras(d, 2)));
    panel = document.createElement('div');
    panel.className = 'ckh';
    panel.innerHTML = `<button class="round-btn ckh-x" data-ckx aria-label="돌아가기">←</button>
      <div class="ck-kitchen ckh-kit">
        <div class="ck-steps"><b class="ck-name">${esc(d.name)}</b>${steps.map((s, i) => `<span class="ck-step"><i>${i + 1}</i>${s.t === 'add' ? `${IG[s.k].e} ${IG[s.k].n}` : `${s.icon} ${s.short}`}</span>`).join('')}</div>
        <div class="ck-main">
          <div class="ck-left">${pal && palInfo().src ? `<div class="ckh-pal"><img src="${palInfo().src}" alt="" draggable="false"><span class="ckh-pal-say" hidden></span></div>` : ''}<div class="ckh-hero"><img src="${heroSrc()}" alt="" draggable="false"><svg class="ckh-hat" viewBox="0 0 60 44"><path d="M9 30Q0 12 18 12Q21 2 30 6Q39 2 42 12Q60 12 51 30Z" fill="#fff" stroke="#d9d2c6" stroke-width="2.5"/><rect x="11" y="28" width="38" height="12" rx="4" fill="#fff" stroke="#d9d2c6" stroke-width="2.5"/></svg><svg class="ckh-apron" viewBox="0 0 100 160"><path d="M30 40Q50 32 70 40L74 150Q50 158 26 150Z" fill="#ff9fc0" stroke="#e46f98" stroke-width="3"/><path d="M38 40V18H62V40" fill="none" stroke="#e46f98" stroke-width="3"/><circle cx="50" cy="100" r="9" fill="#fff" fill-opacity=".7"/></svg></div>
            <div class="ck-spot"><div class="ck-pot ${d.pot}"><div class="ck-fire">🔥🔥🔥</div><svg class="ck-scene" viewBox="-100 -100 200 200"></svg><div class="ck-steam"><i></i><i></i><i></i></div>${C.pic(d.art, d.icon).replace('<img ', '<img class="ck-final" hidden ').replace('<span ', '<span class="ck-final" hidden ')}</div></div></div>
          <div class="ck-right">
            <button class="ck-say"><i class="ck-num"></i><span></span><em>🔊</em></button>
            <div class="ck-tray">${tray.map((k) => `<button class="ck-ing" data-k="${k}"><i>${IG[k].e}</i><b>${IG[k].n}</b></button>`).join('')}</div>
            <div class="ck-act" hidden></div>
          </div>
        </div></div>`;
    town.appendChild(panel);
    const box = panel, pot = $('.ck-pot', box), spot = $('.ck-spot', box), left = $('.ck-left', box), act = $('.ck-act', box), trayEl = $('.ck-tray', box), chips = box.querySelectorAll('.ck-step'), heroEl = $('.ckh-hero', box);
    const sc = K.scene(pot, d);
    Object.keys(FX_MORE).forEach((k) => { sc[k] = (i, n) => FX_MORE[k](sc, i, n); });
    const alive = () => mine === run && panel && panel.contains(pot);
    const after = (ms, fn) => setTimeout(() => { if (alive()) fn(); }, ms);
    let si = 0, miss = 0, busy = false, count = 0, stir = 0, stirAt = null, hand = null, qmiss = 0;
    const step = () => steps[si];
    const say = (t) => C.say(t);
    const tell = () => { const s = step(); say(s.t === 'q' ? s.ask : SAY.step(si, s) + (s.t === 'cook' ? ` ${SAY.press}` : '')); };
    const gauge = (k) => { const g = $('.ck-gauge i', act); if (g) g.style.width = `${Math.max(0, Math.min(1, k)) * 100}%`; };
    const mid = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const bob = () => { heroEl.classList.remove('go'); heroEl.getBoundingClientRect(); heroEl.classList.add('go'); };
    const palEl = $('.ckh-pal', box);
    let palT = 0;
    /** 단짝이 옆에서 폴짝 뛰며 한마디 한다(글로만 — 해설과 겹치지 않게) */
    const palCheer = (t) => { if (!palEl) return; const b = $('.ckh-pal-say', palEl); b.textContent = t || SAY.palCheer[Math.floor(Math.random() * SAY.palCheer.length)]; b.hidden = false; palEl.classList.remove('go'); palEl.getBoundingClientRect(); palEl.classList.add('go'); clearTimeout(palT); palT = setTimeout(() => { b.hidden = true; }, 1800); };
    box.addEventListener('click', (e) => { if (e.target.closest('[data-ckx]')) { C.sfx('tap'); closePanel(); if (pal) return C.tell(SAY.palStop); C.tell('요리를 멈췄어요. 꺼낸 재료는 냉장고에 다시 넣었어요.'); Object.keys(d.need).forEach((k) => { if (k !== 'fish') ck().pantry[k] = (ck().pantry[k] || 0) + d.need[k]; else ck().pantry.fish = (ck().pantry.fish || 0) + d.need[k]; }); C.api.persist(); } });

    function show() {
      const s = step();
      chips.forEach((c, i) => { c.classList.toggle('done', i < si); c.classList.toggle('on', i === si); });
      chips[si].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
      $('.ck-num', box).textContent = si + 1;
      $('.ck-say span', box).textContent = s.t === 'q' ? s.ask : s.say;
      if (s.to && sc.pot !== s.to) sc.swap(s.to);
      const choose = s.t === 'add' && !s.auto;
      trayEl.hidden = !choose; act.hidden = choose;
      pot.classList.toggle('stir', s.t === 'mix');
      count = 0; stir = 0; busy = false;
      act.innerHTML = '';
      if (s.t === 'mix') { act.innerHTML = '<p>👈 그릇 안을 손가락으로<br>빙글빙글 문질러요</p><div class="ck-gauge"><i></i></div>'; sc.mass(d.wash || '#f3e2c0', s.keep); }
      else if (s.t === 'tap') act.innerHTML = `<button class="ck-do"><i>${s.icon}</i><b>${s.short}</b></button><div class="ck-gauge"><i></i></div>`;
      else if (s.t === 'cook') { act.innerHTML = `<button class="ck-do"><i>${s.icon}</i><b>${s.short}</b></button><div class="ck-gauge lv"><i></i></div><small class="ck-lv">여러 번 눌러요!</small>`; sc.heat(s.fx); }
      else if (s.t === 'ok') act.innerHTML = `<button class="ck-do ckh-ok"><i>${s.icon}</i><b>${s.short}</b></button><small class="ckh-tip">${esc(s.tip || '')}</small>`;
      else if (s.t === 'serve') act.innerHTML = `<button class="ck-do ckh-ok"><i>${s.icon}</i><b>${s.short}</b></button>`;
      else if (s.t === 'q') act.innerHTML = `<p class="ckh-q">${esc(s.ask)}</p><div class="ckh-qopts">${s.opts.map((o, i) => `<button class="ckh-qopt" data-q="${i}">${esc(o)}</button>`).join('')}</div>`;
      const b = $('.ck-do', act);
      if (b) b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (s !== step() || busy) return; if (s.t === 'tap') tap(); else if (s.t === 'cook') cook(b); else if (s.t === 'ok') okStep(b); else if (s.t === 'serve') serve(b); });
      act.querySelectorAll('[data-q]').forEach((o) => o.addEventListener('click', () => quizPick(s, o)));
      tell();
      if (s.t === 'add' && s.auto) grab(null, s);
    }
    function next() {
      if (!alive()) return;
      C.sfx('good'); sc.cool(); si++;
      if (pal && si < steps.length && si % 2 === 0) palCheer();
      if (si < steps.length) { show(); return; }
      busy = true; chips.forEach((c) => { c.classList.add('done'); c.classList.remove('on'); });
      after(600, finish);
    }
    // 재료 고르기 → 손에 들기 → 눌러서 손질하기
    trayEl.addEventListener('click', (e) => {
      const b = e.target.closest('.ck-ing');
      if (!b || busy || step().t !== 'add') return;
      const k = b.dataset.k, want = step().k;
      if (k !== want) { miss++; C.sfx('nope'); C.FX().shake(b); say(SAY.turn(IG[want].n)); return; }
      busy = true; C.sfx('pop'); grab(b, step());
    });
    function grab(from, s) {
      const I = Object.assign({}, IG[s.k], s), el = document.createElement('div');
      el.className = `ck-hand h-${I.act}`;
      el.style.fontSize = `${Math.round(pot.clientWidth * 0.44)}px`;
      if (I.c) el.style.setProperty('--c', I.c);
      el.innerHTML = `<i class="ck-flow${I.act === 'shake' || I.dots ? ' dots' : ''}"></i><div class="ck-hold">${I.act === 'chop' ? '<i class="ck-cb"></i>' : ''}<span class="ck-ico">${I.e}</span>${I.act === 'chop' ? '<i class="ck-kn">🔪</i>' : I.act === 'scoop' ? `<i class="ck-sp">${K.spoon()}</i>` : ''}</div><i class="ck-tapme">👆</i>`;
      spot.appendChild(el);
      const h = hand = { I, n: I.taps, i: 0, el, lock: true, go: 0 };
      const how = K.HOW[I.act](I);
      trayEl.hidden = true; act.hidden = false;
      act.innerHTML = `<p class="ck-how">👈 ${how}</p><div class="ck-pips">${'<i></i>'.repeat(h.n)}</div>`;
      const a = from ? mid(from) : null, z = mid(el);
      el.animate([{ transform: a ? `translate(${Math.round(a[0] - z[0])}px, ${Math.round(a[1] - z[1])}px) scale(.45)` : 'scale(.3)', opacity: a ? 1 : 0 }, { transform: 'none', opacity: 1 }], { duration: 460, easing: 'cubic-bezier(.3,1.25,.5,1)' });
      after(420, () => { h.lock = false; });
      if (from) say(how);
    }
    const toss = (h, html, o) => C.FX().fly(html, mid($('.ck-hold', h.el)), mid(pot), Object.assign({ size: pot.clientWidth * 0.2, dur: 360, arc: 30 }, o));
    const bye = (h, ms) => after(ms, () => h.el.classList.add('bye'));
    const pourOut = (h, ms) => { $('.ck-flow', h.el).animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)', offset: 0.3 }, { clipPath: 'inset(0 0 0 0)', offset: 0.7 }, { clipPath: 'inset(100% 0 0 0)' }], { duration: ms }); const g = ++h.go; h.el.classList.add('go'); after(ms - 60, () => { if (h.go === g) h.el.classList.remove('go'); }); };
    const ACT = {
      crack(h, last) { C.sfx(last ? 'pop' : 'tap'); $('.ck-hold', h.el).animate([{ transform: 'none' }, { transform: 'translateY(11%) rotate(-9deg)' }, { transform: 'none' }], { duration: 190 }); h.el.dataset.c = h.i; if (!last) return [0, 0]; h.el.classList.add('open'); toss(h, '<i class="ck-rawegg"></i>', { size: pot.clientWidth * 0.3, dur: 420, arc: 0 }); bye(h, 520); return [430, 950]; },
      pour(h, last) { C.sfx('step'); pourOut(h, 620); if (last) bye(h, 700); return [300, 1000]; },
      shake(h, last) { C.sfx('step'); $('.ck-hold', h.el).animate([{ transform: 'rotate(-140deg)' }, { transform: 'rotate(-126deg) translateX(9%)' }, { transform: 'rotate(-152deg) translateX(-7%)' }, { transform: 'rotate(-140deg)' }], { duration: 260 }); pourOut(h, 460); if (last) bye(h, 520); return [260, 850]; },
      chop(h, last) { C.sfx('tap'); $('.ck-kn', h.el).animate([{ transform: 'none' }, { transform: 'translate(-34%, 34%) rotate(-36deg)', offset: 0.45 }, { transform: 'none' }], { duration: 210 }); $('.ck-ico', h.el).style.clipPath = `inset(0 ${Math.round(h.i / h.n * 100)}% 0 0)`; toss(h, `<svg class="ck-svg" viewBox="-15 -15 30 30">${K.SH[h.I.sh]}</svg>`, { arc: 36 }); if (last) bye(h, 260); return [360, 720]; },
      drop(h, last) { C.sfx('pop'); toss(h, `<span class="ck-ico">${h.I.e}</span>`, { size: pot.clientWidth * 0.44, scale1: h.n > 1 ? 0.4 : 0.7, arc: 24 }); if (last) bye(h, 0); return [350, 720]; },
      scoop(h, last) { C.sfx('pop'); $('.ck-sp', h.el).animate([{ transform: 'none' }, { transform: 'translate(-40%, 40%) rotate(-20deg)', offset: 0.5 }, { transform: 'none' }], { duration: 240 }); toss(h, K.spoon(h.I.c), { size: pot.clientWidth * 0.24, dur: 420, arc: 50 }); if (last) bye(h, 320); return [420, 820]; },
    };
    function work() {
      const h = hand;
      if (!h || h.lock || !alive()) return;
      h.lock = true; bob();
      const i = ++h.i, last = i >= h.n, tip = $('.ck-tapme', h.el), pip = act.querySelectorAll('.ck-pips i')[i - 1];
      if (tip) tip.remove();
      if (pip) pip.classList.add('on');
      const [hit, end] = ACT[h.I.act](h, last);
      after(hit, () => { if (sc.add(h.I, i, h.n)) sc.jolt(); });
      if (!last) { after(170, () => { h.lock = false; }); return; }
      after(end, () => { h.el.remove(); hand = null; next(); });
    }
    left.addEventListener('pointerdown', (e) => { if (hand) { e.preventDefault(); work(); } else if (!busy && step() && step().t === 'tap') tap(); });
    act.addEventListener('pointerdown', (e) => { if (hand && !e.target.closest('button')) work(); });
    $('.ck-say', box).addEventListener('click', () => { C.sfx('tap'); tell(); });
    // 섞기: 그릇 안을 문지른 만큼 찬다
    const mixing = () => !hand && !busy && step() && step().t === 'mix';
    const stirTo = (e) => { let sp = $('.ck-mixsp', pot); if (!sp) { sp = document.createElement('i'); sp.className = 'ck-mixsp'; sp.innerHTML = K.spoon(); pot.appendChild(sp); } const r = pot.getBoundingClientRect(); sp.style.left = `${e.clientX - r.left}px`; sp.style.top = `${e.clientY - r.top}px`; };
    pot.addEventListener('pointerdown', (e) => { if (mixing()) { stirAt = [e.clientX, e.clientY]; stirTo(e); try { pot.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ } } });
    pot.addEventListener('pointermove', (e) => {
      if (!stirAt || !mixing()) return;
      const dist = Math.hypot(e.clientX - stirAt[0], e.clientY - stirAt[1]);
      stirAt = [e.clientX, e.clientY]; stirTo(e);
      const before = stir;
      stir = Math.min(1, stir + dist / (pot.clientWidth * 4.5));
      sc.mix(stir, step().keep);
      if (Math.floor(stir * 8) !== Math.floor(before * 8)) { C.sfx('step'); bob(); }
      gauge(stir);
      if (stir >= 1) { busy = true; stirAt = null; const sp = $('.ck-mixsp', pot); if (sp) sp.remove(); next(); }
    });
    const lift = () => { stirAt = null; };
    pot.addEventListener('pointerup', lift); pot.addEventListener('pointercancel', lift);
    function tap() {
      if (busy) return;
      const s = step(); count++; bob();
      C.sfx('pop'); sc.jolt();
      if (sc[s.fx]) sc[s.fx](count, s.n);
      gauge(count / s.n);
      if (count >= s.n) { busy = true; after(650, next); }
    }
    function cook(b) {
      if (busy) return;
      const s = step(), p = ++count / K.COOK_N, lv = Math.floor(p * 3 + 0.001);
      C.sfx('step'); bob();
      b.animate([{ transform: 'scale(1)' }, { transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: 140 });
      sc.cook(s.fx, p); gauge(p);
      if (lv) $('.ck-lv', act).textContent = (K.LEVELS[s.fx] || K.LEVELS.pan)[lv - 1];
      if (count < K.COOK_N) return;
      busy = true; b.classList.add('on'); $('.ck-lv', act).classList.add('ok'); C.sfx('sparkle');
      after(800, next);
    }
    function okStep(b) { busy = true; b.classList.add('on'); C.sfx('good'); bob(); const gs = C.gstat('habit'); gs.ok++; C.wk().ok++; after(500, next); }
    function serve(b) { busy = true; b.classList.add('on'); C.sfx('sparkle'); bob(); pot.classList.add('fin'); const fin = $('.ck-final', pot); if (fin) fin.hidden = false; after(900, () => { pot.classList.remove('fin'); if (fin) fin.hidden = true; sc.swap('bowl'); next(); }); }
    function quizPick(s, o) {
      if (busy) return;
      const ok = +o.dataset.q === s.ok, gs = C.gstat('math');
      if (ok) { busy = true; o.classList.add('ok'); C.sfx('letter'); if (qmiss) { gs.hint++; C.wk().hint++; ck().q.hint = (ck().q.hint || 0) + 1; } else { gs.ok++; C.wk().ok++; ck().q.ok = (ck().q.ok || 0) + 1; } say(SAY.qOk); return after(1200, next); }
      qmiss++; o.classList.add('no'); C.sfx('nope'); C.FX().shake(o); say(`${s.why} ${SAY.qTry}`);
    }
    function finish() {
      palUntil = 0;
      const s = ck(), h = hm(), first = !s.first[d.id];
      s.made[d.id] = (s.made[d.id] || 0) + 1; s.first[d.id] = 1; s.day.n = (s.day.n || 0) + 1;
      h.meals[d.id] = (h.meals[d.id] || 0) + 1;
      h.day.cook = (h.day.cook || 0) + 1; h.n.cook = (h.n.cook || 0) + 1;
      C.mon().made = (C.mon().made || 0) + 1;
      if (first) { const sv = C.api.save(); sv.stars = (sv.stars || 0) + FIRST_STAR; T().stat.eco.got = (T().stat.eco.got || 0) + FIRST_STAR; }
      const gs = C.gstat('habit'); gs.ok++; C.wk().ok++;
      C.api.persist(); C.hud(); C.refresh();
      C.sfx('fanfare'); C.api.confetti(40);
      say([SAY.done(d), d.fact].concat(first ? [SAY.first] : []));
      const hasPal = window.Buddy && window.Buddy.has();
    if (pal) palCheer('맛있겠다! 같이 먹자!');
      $('.ck-right', box).innerHTML = `<div class="ckh-fin"><h2>${esc(d.name)} 완성!</h2><span class="ckh-dish">${C.pic(d.art, d.icon)}</span><p>${miss ? '차례대로 끝까지 잘 만들었어요.' : '한 번도 안 틀리고 만들었어요! 👑'}</p><p class="ckh-fact">${esc(d.fact)}</p>${first ? `<p class="play-prize">⭐ 처음 만든 요리! 별 ${FIRST_STAR}개</p>` : ''}
        <div class="play-btns ckh-btns">${pal && hasPal ? '<button class="big-btn go" data-ckf="share">🐾 단짝과 나눠 먹기</button><button class="big-btn" data-ckf="eat">🍽️ 식탁에서 먹기</button>' : `<button class="big-btn go" data-ckf="eat">🍽️ 식탁에서 먹기</button>${hasPal ? '<button class="big-btn" data-ckf="share">🐾 단짝과 나눠 먹기</button>' : ''}`}<button class="big-btn ghost" data-ckf="keep">🧊 넣어 두기</button></div></div>`;
      $('.ck-left', box).classList.add('fin');
      box.querySelectorAll('[data-ckf]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.ckf; C.sfx('tap'); closePanel();
        if (k === 'eat') { C.tell(SAY.eat); C.later(400, () => C.W().walkTo('hm_table', false)); }
        else if (k === 'share') { C.tell(SAY.share); const gs2 = C.gstat('share'); gs2.ok++; C.api.persist(); C.later(500, () => window.Buddy.care('feed')); }
        else C.tell(SAY.keep);
      }));
    }
    show();
    C.later(200, () => say(SAY.start(d)));
  }
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /** 헷갈리라고 섞어 두는 재료 두 가지(그 요리에 안 들어가는 것) */
  function extras(d, n) { const IG = ING(), used = new Set(d.steps.map((s) => s.k)), pool = ['apple', 'fish', 'banana', 'carrot', 'onion', 'cheese', 'tomato', 'choco', 'milk', 'egg', 'potato', 'honey'].filter((k) => !used.has(k) && IG[k]); return shuffle(pool).slice(0, n); }
  /** 8세부터 끝에 묻는 셈 하나. 8~9세: 재료 가짓수 · 두 접시. 10~12세: 재료값 더하기 */
  function quizStep(d, tr) {
    const keys = Object.keys(d.need), total = keys.reduce((s, k) => s + d.need[k], 0);
    const numOpts = (ans, lo) => { const set = new Set([ans]); let k = 1; while (set.size < 3) { const v = ans + (k % 2 ? k : -k); if (v >= (lo == null ? 0 : lo)) set.add(v); k++; } return shuffle([...set]); };
    if (tr >= 2) { const ans = keys.reduce((s, k) => s + (GOOD[k] ? GOOD[k].price * d.need[k] : 0), 0), opts = numOpts(ans, 5); return { t: 'q', icon: '🧮', short: '재료값 셈', ask: `오늘 쓴 재료를 다 사면 몇 별일까요? ${keys.map((k) => `${good(k).name} ${GOOD[k] ? GOOD[k].price : 0}별${d.need[k] > 1 ? `×${d.need[k]}` : ''}`).join(', ')}.`, opts: opts.map((v) => `⭐ ${v}`), ok: opts.indexOf(ans), why: `값을 하나씩 더해 봐요. 모두 ${ans}별이에요.` }; }
    if (C.hash(`${C.today()}|ckq|${d.id}`) % 2 === 0) { const ans = total * 2, opts = numOpts(ans, 1); return { t: 'q', icon: '🧮', short: '두 접시 셈', ask: `한 접시에 재료가 ${total}개 들었어요. 두 접시를 만들면 재료가 모두 몇 개 필요할까요?`, opts: opts.map((v) => `${v}개`), ok: opts.indexOf(ans), why: `${total} 더하기 ${total}은 ${ans}이에요.` }; }
    const ans = keys.length, opts = numOpts(ans, 1);
    return { t: 'q', icon: '🧮', short: '재료 가짓수', ask: `이 요리에 들어간 재료는 모두 몇 가지일까요?`, opts: opts.map((v) => `${v}가지`), ok: opts.indexOf(ans), why: `${keys.map((k) => good(k).name).join(', ')}. 모두 ${ans}가지예요.` };
  }

  // ── 바깥에서 부르는 것 ──
  /** home.js 의 요리하기 — 집 안을 걸어 다니는 그곳(C)을 받는다 */
  // 단짝과 요리하러 왔다가 손부터 씻으러 갔으면, 다시 가스레인지를 눌러도 단짝과 같이 하는 요리로 이어진다(10분)
  let palUntil = 0;
  function open(c, o) { init(c); if (o && o.pal) palUntil = Date.now() + 600000; pal = Date.now() < palUntil && !!(window.Buddy && window.Buddy.has()); menu(); }
  function pantry(c) { init(c); pal = false; pantrySheet('fridge'); }
  function init(c) {
    if (C) return;
    C = c;
    // 집의 요리 목록에 넣어서 식탁 · 냉장고 · 단짝 밥 주기가 그대로 알아본다
    const M = HM().MEALS;
    RECIPES.forEach((r) => { if (!M.some((m) => m.id === r.id)) M.push({ id: r.id, name: r.name, icon: r.icon, need: r.need, art: r.art }); });
  }
  /** 연못 낚시(fish.js)가 잡은 물고기를 선반에 넣는다 */
  function putFish(id, n = 1) { if (!C && window.Village) { /* 마을 C 는 집에서 받는다 — 저장만 직접 쓴다 */ } const t = (window.Village ? window.Village._t() : null); if (!t) return; if (!t.ck || typeof t.ck !== 'object') t.ck = {}; if (!t.ck.pantry) t.ck.pantry = {}; t.ck.pantry[id] = (t.ck.pantry[id] || 0) + n; }
  function parentHtml() {
    const s = (window.Village && window.Village._t().ck) || {}, made = Object.keys(s.made || {}), f = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
    return `<section><h3>부엌 요리 <em>(재료를 꺼내 손수 만든 것)</em></h3><dl class="vp-facts">${f('만든 요리', `${made.reduce((n, k) => n + s.made[k], 0)}번 · ${made.length}/${RECIPES.length}가지`)}${f('재료 사기', `${s.bought || 0}번 · 별 ${s.spent || 0}개`)}${f('요리 셈 물음(8세부터)', `스스로 ${(s.q || {}).ok || 0}번 · 까닭 듣고 ${(s.q || {}).hint || 0}번`)}</dl><p class="vp-note">재료는 농장·숲·연못에서 모은 것을 먼저 쓰고, 모자란 것만 별 5~10개로 삽니다(산 재료는 팔 수 없어요). 요리는 처음 만들 때만 별 3개를 주고, 손 씻기 · 어른과 불 켜기 · 설거지는 생활 습관으로 기록됩니다.</p></section>`;
  }
  function lines() {
    const out = Object.values(SAY).filter((v) => typeof v === 'string');
    RECIPES.forEach((d) => { out.push(SAY.start(d), SAY.done(d), d.fact); d.steps.forEach((s, i) => { out.push(SAY.step(i, s) + (s.t === 'cook' ? ` ${SAY.press}` : '')); if (s.tip) out.push(s.tip); }); });
    const IG = Object.assign({}, (window.Play && window.Play.kitchen ? window.Play.kitchen().ING : {}), Object.fromEntries(Object.entries(ING_MORE).filter(([, v]) => v)));
    const HOW = window.Play && window.Play.kitchen ? window.Play.kitchen().HOW : null;
    Object.keys(IG).forEach((k) => { const I = IG[k]; if (!I.act) return; out.push(SAY.turn(I.n)); if (HOW) out.push(HOW[I.act](I)); });
    GOODS.forEach((g) => out.push(SAY.bought(g.name)));
    out.push('요리를 멈췄어요. 꺼낸 재료는 냉장고에 다시 넣었어요.', '모자란 재료를 모두 샀어요.', '이 요리에 들어간 재료는 모두 몇 가지일까요?');
    return out;
  }
  window.Cook = { open, pantry, putFish, parentHtml, lines, RECIPES, GOODS, POND_FISH, stock: (id) => stock(id), good: (id) => good(id), _ck: () => ck(), _menu: menu, _begin: begin, _openPanel: openPanel, _panel: () => panel, _take: take, FIRST_STAR };
})();
