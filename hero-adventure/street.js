/* 상점 거리 — 별을 쓰는 곳. 마을 동쪽 문으로 걸어 들어가 가게마다 들른다(가구점 · 옷가게 · 도구점 · 자전거포 · 꽃집 · 문화 교실 · 나눔 회관 · 기차역 · 내 가게).
   지킬 것: 산 것은 없어지지 않고 눈에 보인다. 배우는 단계를 건너뛰게 해 주는 물건은 없다. 뽑기·운·순위·돈(원)·광고가 없다. 편의 도구는 편할 뿐이다.
   내 가게: 물건을 들이고(농장·공방에서 가져오거나 도매로 사거나) → 값을 정하고 → 주민 손님의 주문을 읽고 거스름돈을 드리고 → 장부(매출 − 원가 = 이익)를 본다. 하루에 한 번 연다.
   저장: save.town.shop = { own{물건:개수}, placed[{k,x,y}], stall{type, price{물건:단계}, stock{물건:{n,c}}, deco{}, day, hist[{d,rev,cost,n,lost}]}, rev, cost, days, gave{기부:횟수}, gaveN, party, gifts{주민:횟수}, palGift, cls{교실:1}, read{도감:1} }
   새 물건은 CATALOG 에 한 줄. 그림은 tools/village_art.py(st_ · don_). */
(function () {
  'use strict';
  const D = window.VillageData, WD = window.WorldData, { C: CH, O, K } = D.H;
  let C = null, riding = false;
  const $ = (s) => document.querySelector(s);
  const raw = () => { const sv = C && C.api.save(); return (sv && sv.town && sv.town.shop) || {}; };
  function sh() {
    const t = C.T(); if (!t.shop || typeof t.shop !== 'object') t.shop = {};
    const s = t.shop;
    ['own', 'stall', 'gave', 'gifts', 'cls', 'read'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {}; });
    if (!Array.isArray(s.placed)) s.placed = [];
    return s;
  }
  const has = (id) => ((raw().own || {})[id] || 0) > 0; // T() 를 부르지 않는다(T 안에서도 쓰인다)
  const ownN = (id) => (raw().own || {})[id] || 0;
  const tier = () => window.Grow.tier();
  const eul = (w) => w + (C.batchim(w) ? '을' : '를');

  // ── 살 수 있는 것 ──────────────────────────────────────────
  const PLOT_PRICE = [150, 250, 350, 450];
  const CATALOG = [
    // 도구점: 편의 도구와 넓히기
    { id: 'can2', shop: 'tool', name: '큰 물뿌리개', icon: '🚿', art: 'tool_can', price: 120, desc: '물이 여덟 번 줄 만큼 담겨요.' },
    { id: 'rod2', shop: 'tool', name: '튼튼한 낚싯대', icon: '🎣', price: 150, desc: '하루에 다섯 번까지 낚시할 수 있어요.' },
    { id: 'cart', shop: 'tool', name: '손수레', icon: '🛒', art: 'st_cart', price: 200, desc: '시장에서 창고 물건을 한 번에 실어 와요.' },
    { id: 'tent', shop: 'tool', name: '캠핑 장비', icon: '⛺', art: 'st_tent', price: 250, desc: '숲에 내 텐트를 치고 캠핑을 해요.' },
    { id: 'plot', shop: 'tool', name: '밭 한 칸 넓히기', icon: '🌱', price: PLOT_PRICE, max: 4, desc: '농장에 밭이 한 칸 더 열려요.' },
    { id: 'pen', shop: 'tool', name: '목장 풀밭 넓히기', icon: '🐄', price: 300, lv: 2, desc: '넓은 풀밭에서 동물들이 하나씩 더 줘요.' },
    // 자전거포: 탈것
    { id: 'helmet', shop: 'bike', name: '안전모', icon: '⛑️', price: 60, desc: '자전거를 탈 때 꼭 써요.' },
    { id: 'bicycle', shop: 'bike', name: '자전거', icon: '🚲', art: 'st_bicycle', price: 400, need: 'helmet', desc: '안전모를 쓰고 타요. 길을 더 빨리 다녀요.' },
    { id: 'bell', shop: 'bike', name: '자전거 종', icon: '🔔', price: 40, need: 'bicycle', desc: '따르릉! 지나갈 때 미리 알려요.' },
    { id: 'boat', shop: 'bike', name: '나룻배', icon: '🛶', art: 'prop_boat', price: 300, desc: '강가에서 배를 타고 물 구경을 해요.' },
    // 가구점: 마을 꾸미기(산 것은 마을 어디든 내가 놓는다)
    { id: 'd_flower', shop: 'furn', name: '꽃 화분', icon: '🌼', ep: 'prop_flowers', h: 56, price: 40, max: 6, place: 1, desc: '길가에 꽃을 놓아요.' },
    { id: 'd_bush', shop: 'furn', name: '둥근 덤불', icon: '🌳', ep: 'prop_bush', h: 86, price: 50, max: 4, place: 1, desc: '동글동글한 덤불이에요.' },
    { id: 'd_bench', shop: 'furn', name: '나무 의자', icon: '🪑', art: 'prop_bench', h: 84, price: 80, max: 4, place: 1, desc: '누구나 쉬어 가는 의자예요.' },
    { id: 'd_jars', shop: 'furn', name: '장독대', icon: '🏺', ep: 'prop_jars', h: 96, price: 90, max: 2, place: 1, desc: '옹기종기 장독이에요.' },
    { id: 'd_parasol', shop: 'furn', name: '파라솔', icon: '⛱️', art: 'prop_parasol', h: 220, price: 90, max: 2, place: 1, desc: '그늘에서 쉬어요.' },
    { id: 'd_lamp', shop: 'furn', name: '가로등', icon: '💡', art: 'prop_lamp', h: 190, glow: 1, price: 100, max: 4, place: 1, desc: '밤길을 밝혀요.' },
    { id: 'd_tree', shop: 'furn', name: '작은 나무', icon: '🌲', ep: 'prop_tree_c', h: 210, price: 120, max: 4, place: 1, desc: '그늘을 만드는 나무예요.' },
    { id: 'd_flag', shop: 'furn', name: '잔치 깃발', icon: '🎏', art: 'prop_festival', h: 230, price: 150, max: 1, place: 1, desc: '알록달록 깃발 줄이에요.' },
    // 꽃집: 선물과 잔치
    { id: 'bouquet', shop: 'flower', name: '꽃다발 선물', icon: '💐', price: 50, use: 'gift', desc: '주민 한 분께 꽃다발을 드려요.' },
    { id: 'palgift', shop: 'flower', name: '단짝 선물 상자', icon: '🎁', price: 60, use: 'pal', desc: '단짝에게 깜짝 선물을 줘요.' },
    { id: 'party', shop: 'flower', name: '잔치 열기', icon: '🎂', art: 'st_party', price: 200, use: 'party', desc: '광장에 잔칫상을 차리고 주민을 초대해요.' },
    // 문화 교실: 체험과 배움
    { id: 'c_cook', shop: 'class', name: '요리 교실', icon: '🍳', price: 80, use: 'class', desc: '주먹밥 만들기를 배워요.' },
    { id: 'c_music', shop: 'class', name: '악기 교실', icon: '🎵', price: 80, use: 'class', desc: '박자와 계이름을 배워요.' },
    { id: 'c_art', shop: 'class', name: '그림 교실', icon: '🎨', price: 80, use: 'class', desc: '색 섞기를 배워요.' },
    { id: 'i_xylo', shop: 'class', name: '실로폰', icon: '🎼', price: 180, need: 'c_music', use: 'play', desc: '교실에서 언제든 칠 수 있어요.' },
    { id: 'i_drum', shop: 'class', name: '작은북', icon: '🥁', price: 150, need: 'c_music', use: 'play', desc: '둥둥! 박자를 쳐요.' },
    { id: 'b_star', shop: 'class', name: '별자리 도감', icon: '🌌', price: 150, use: 'book', desc: '밤하늘 별자리 여덟 가지.' },
    { id: 'b_dino', shop: 'class', name: '공룡 도감', icon: '🦕', price: 150, use: 'book', desc: '옛날 옛적 공룡 여덟 마리.' },
    // 나눔 회관: 마을에 기부(마을에 서고, 이름표가 붙고, 나눔으로 적힌다)
    { id: 'g_tree', shop: 'hall', name: '나무 한 그루 심기', icon: '🌳', art: 'don_tree', price: 100, max: 5, give: 1, desc: '마을에 나무가 한 그루 늘어요.' },
    { id: 'g_books', shop: 'hall', name: '도서관에 책 보내기', icon: '📚', art: 'don_books', price: 150, give: 1, desc: '도서관 옆에 책 수레가 놓여요.' },
    { id: 'g_kennel', shop: 'hall', name: '동물 보호소 돕기', icon: '🐶', art: 'don_kennel', price: 200, give: 1, desc: '집 없는 동물에게 포근한 집이 생겨요.' },
    { id: 'g_play', shop: 'hall', name: '놀이터에 새 기구 놓기', icon: '🛝', art: 'don_play', price: 300, give: 1, desc: '놀이터에 모두가 탈 새 기구가 생겨요.' },
    // 내 가게 꾸미기
    { id: 's_pot', shop: 'stall', name: '가게 앞 화분', icon: '🪴', price: 60, desc: '가게 앞이 환해져요.' },
    { id: 's_awn', shop: 'stall', name: '고운 차양', icon: '⛱️', price: 100, desc: '손님이 가게를 더 믿음직하게 여겨요.' },
    { id: 's_sign', shop: 'stall', name: '이름 간판', icon: '🪧', price: 150, desc: '가게에 내 이름 간판이 걸려요.' },
    { id: 's_shelf', shop: 'stall', name: '넓은 진열대', icon: '🗄️', art: 'prop_stallcrate', price: 250, desc: '하루에 손님 두 분이 더 와요.' },
  ];
  const cat = (id) => CATALOG.find((c) => c.id === id);
  const priceOf = (c) => (Array.isArray(c.price) ? c.price[Math.min(ownN(c.id), c.price.length - 1)] : c.price);
  const SHOPS = {
    furn: { name: '가구점', icon: '🪑', art: 'st_furn', at: [520, 640], h: 310, say: '마을을 꾸밀 것을 골라요. 산 것은 마을 어디든 친구가 직접 놓아요.' },
    cloth: { name: '옷가게', icon: '👕', art: 'st_cloth', at: [960, 640], h: 310, say: '옷을 갈아입어 볼까요?' },
    tool: { name: '도구점', icon: '🧰', art: 'st_tool', at: [1400, 640], h: 310, say: '일을 편하게 해 주는 도구예요. 편할 뿐, 배우는 것은 그대로예요.' },
    bike: { name: '자전거포', icon: '🚲', art: 'st_bike', at: [1840, 640], h: 310, say: '탈것을 골라요. 자전거는 안전모가 먼저예요.' },
    flower: { name: '꽃집', icon: '💐', art: 'st_flower', at: [2280, 640], h: 310, say: '고마운 마음을 선물로 전해요.' },
    hall: { name: '나눔 회관', icon: '💛', art: 'st_hall', at: [1300, 1290], h: 320, say: '모은 별로 마을에 필요한 것을 보태요. 보탠 것은 마을에 서고 이름표가 붙어요.' },
    class: { name: '문화 교실', icon: '🎨', art: 'st_class', at: [1900, 1290], h: 320, say: '새로운 것을 배워요. 교실을 마치면 배지를 받아요.' },
  };
  const STALL_AT = [700, 1290], STATION_AT = [2700, 640];
  const give = (id, n) => { const s = sh(); s.own[id] = (s.own[id] || 0) + (n || 1); };

  // ── 편의 도구가 바꾸는 것(village.js 가 물어본다) ──
  const canK = () => (has('can2') ? 2 : 1);
  const castMax = () => (has('rod2') ? 5 : 3);
  const penBonus = () => (has('pen') ? 1 : 0);
  const plotsExtra = () => Math.min(4, ownN('plot'));
  const OUTDOOR = ['village', 'farm', 'street', 'hill', 'river', 'beach', 'forest'];
  const speedK = (area) => (riding && OUTDOOR.includes(area) ? 1.6 : 1);
  const isRiding = (area) => riding && OUTDOOR.includes(area);

  // ── 가게 판 ────────────────────────────────────────────────
  function buyRow(c) {
    const n = ownN(c.id), max = c.max || 1, consum = c.use === 'gift' || c.use === 'pal' || c.use === 'party', lock = c.need && !has(c.need), lvLock = c.lv && C.level() < c.lv;
    const full = !consum && n >= max, p = priceOf(c);
    const state = lock ? `🔒 ${cat(c.need).name}부터` : lvLock ? `🔒 마을 ${c.lv}단계부터` : full ? (c.use === 'class' ? '🎓 다시 듣기' : c.use === 'play' ? '🎵 연주하기' : c.use === 'book' ? '📖 펼쳐 보기' : c.give ? '💛 보탰어요' : '✅ 샀어요') : `⭐ ${p}`;
    return `<button class="st-item${full ? ' own' : ''}${lock || lvLock ? ' lock' : ''}" data-buy="${c.id}"><i>${c.art || c.ep ? C.pic2(c) : `<span class="vl-emo">${c.icon}</span>`}</i><b>${c.name}${max > 1 && !consum ? ` <small>${n}/${max}</small>` : ''}</b><span>${c.desc}</span><em>${state}</em></button>`;
  }
  function shopSheet(id) {
    const S = SHOPS[id];
    if (id === 'cloth') { C.sfx('good'); C.say(S.say); return C.api.wardrobe && C.api.wardrobe(); }
    const draw = () => C.overlay(`<h2>${S.icon} ${S.name}</h2><p class="vl-sub">${S.say}</p><div class="st-list">${CATALOG.filter((c) => c.shop === id).map(buyRow).join('')}</div>${id === 'furn' ? '<p class="vl-sub">집 안 가구와 벽지는 우리 집의 꾸미기에서 골라요. 마을에 놓을 것은 마을에서 🪴 꾸미기를 눌러요.</p>' : ''}`, (e) => {
      const b = e.target.closest('[data-buy]');
      if (b) buy(cat(b.dataset.buy), b, draw);
    });
    draw();
    C.later(300, () => C.say(S.say));
  }
  function buy(c, btn, redraw) {
    const n = ownN(c.id), max = c.max || 1, consum = c.use === 'gift' || c.use === 'pal' || c.use === 'party';
    if (c.need && !has(c.need)) { C.sfx('pop'); return C.say(c.id === 'bicycle' ? '자전거는 안전모를 먼저 사야 탈 수 있어요. 머리를 지키는 것이 첫째예요.' : `${eul(cat(c.need).name)} 먼저 해요.`); }
    if (c.lv && C.level() < c.lv) { C.sfx('pop'); return C.say(`마을이 ${c.lv}단계가 되면 살 수 있어요.`); }
    if (!consum && n >= max) { if (c.use === 'class') return lesson(c); if (c.use === 'play') return playSheet(c); if (c.use === 'book') return bookSheet(c); C.sfx('pop'); return C.say(c.place ? '다 샀어요. 마을에서 꾸미기를 눌러 놓아 봐요.' : c.give ? '벌써 보탰어요. 마을에 가면 볼 수 있어요.' : '벌써 가지고 있어요.'); }
    if (c.id === 'plot' && C.T().plots.length >= WD.PLOTS.length) { C.sfx('pop'); return C.say('밭을 더 넓힐 자리가 없어요.'); }
    if (c.use === 'party' && sh().party && C.dayNo(C.today()) - C.dayNo(sh().party) < 3) { C.sfx('pop'); return C.say('잔치가 벌써 열리고 있어요. 광장에 가 봐요.'); }
    const p = priceOf(c);
    if (C.stars() < p) { C.sfx('nope'); C.FX().shake(btn); return C.say(`별이 ${p - C.stars()}개 더 있어야 해요. 부탁을 들어주고 농사를 지으면 별이 모여요.`); }
    C.pay(p, `shop:${c.id}`, (ok) => {
      if (!ok) return C.payFail(btn);
      const s = sh(), t = C.T();
      C.sfx('buy'); C.hud();
      if (c.give) return donate(c);
      if (c.use === 'gift') return giftSheet();
      if (c.use === 'pal') { s.palGift = (s.palGift || 0) + 1; C.api.persist(); C.closeOverlay(); C.W().cheer(1.4); C.api.confetti(20); return C.tell('단짝에게 선물을 줬어요! 단짝이 폴짝폴짝 뛰며 좋아해요.'); }
      if (c.use === 'party') { s.party = C.today(); s.gaveN = (s.gaveN || 0) + 1; t.stat.eco.shared = (t.stat.eco.shared || 0) + 1; Object.keys(WD.FOLK).forEach((k) => { t.helped[k] = (t.helped[k] || 0) + 1; }); C.api.persist(); C.closeOverlay(); C.api.confetti(40); C.refresh(); return C.tell('광장에 잔칫상을 차렸어요! 사흘 동안 주민들이 함께 즐겨요. 마을에 가 봐요.'); }
      give(c.id); C.T(); // 밭 넓히기는 T() 가 칸을 늘린다
      C.api.persist(); redraw && redraw(); C.refresh();
      if (c.use === 'class') return lesson(c);
      C.say(c.place ? `${eul(c.name)} 샀어요. 마을에서 꾸미기를 눌러 놓고 싶은 곳에 놓아요.` : c.use === 'book' ? `${eul(c.name)} 샀어요. 눌러서 펼쳐 봐요.` : `${eul(c.name)} 샀어요. ${c.desc}`);
    });
  }
  // ── 기부 ──
  const TREE_AT = [[760, 1250], [1230, 1262], [2330, 1250], [520, 1300], [2960, 1300]];
  function donate(c) {
    const s = sh(), t = C.T();
    s.gave[c.id] = (s.gave[c.id] || 0) + 1; s.gaveN = (s.gaveN || 0) + 1; s.own[c.id] = s.gave[c.id];
    t.stat.eco.shared = (t.stat.eco.shared || 0) + 1; t.stat.eco.gave = (t.stat.eco.gave || 0) + c.price;
    C.mail('owl', 0);
    C.api.persist(); C.closeOverlay(); C.sfx('fanfare'); C.api.confetti(40); C.refresh();
    C.overlay(`<h2>💛 고마워요!</h2><span class="vl-step-pic">${C.pic(c.art, c.icon, 'wide')}</span><p><b>${c.name}</b></p><p class="vl-sub">${c.id === 'g_play' ? '놀이터' : '마을'}에 가면 볼 수 있어요. 이름표에 친구 이름이 적혀 있어요.</p><button class="big-btn go" data-x>좋아요!</button>`);
    C.later(300, () => C.say('마을에 보탰어요. 나눈 것은 모두가 함께 써요. 정말 고마워요.'));
    window.Grow.planCheck(true);
  }
  // ── 선물 ──
  function giftSheet() {
    C.overlay(`<h2>💐 누구에게 드릴까요?</h2><div class="st-folk">${Object.keys(WD.FOLK).map((k) => `<button class="st-who" data-who="${k}"><i>${C.npic(k)}</i><b>${C.NPCS[k].name}</b></button>`).join('')}</div>`, (e) => {
      const b = e.target.closest('[data-who]');
      if (!b) return;
      const k = b.dataset.who, s = sh(), t = C.T();
      s.gifts[k] = (s.gifts[k] || 0) + 1; t.helped[k] = (t.helped[k] || 0) + 1; t.stat.eco.shared = (t.stat.eco.shared || 0) + 1;
      C.mail(k, 0); C.api.persist(); C.closeOverlay(); C.sfx('win'); C.api.confetti(20);
      C.tell(`${C.NPCS[k].name}께 꽃다발을 보냈어요. 내일 고맙다는 편지가 올 거예요.`);
    });
  }
  // ── 교실 ──
  const LESSON = {
    c_cook: { g: 'habit', npc: 'baker', ask: '오늘은 주먹밥을 만들어요. 요리는 깨끗한 손에서 시작해요!', steps: [O('주먹밥을 만드는 차례예요.', [['🧼', '손을 깨끗이 씻어요'], ['🍚', '밥에 참기름과 소금을 넣어 섞어요'], ['🥕', '잘게 썬 채소를 넣어요'], ['🍙', '동글동글 뭉쳐요']]), CH('뜨거운 냄비는 어떻게 다룰까요?', [['🧤', '어른께 부탁하거나 장갑을 끼고 잡아요'], ['🖐️', '맨손으로 얼른 잡아요']], '뜨거운 것은 장갑을 끼고, 불 앞에서는 어른과 함께해요.'), CH('요리를 마치면 무엇을 할까요?', [['🧽', '쓴 그릇을 씻고 자리를 닦아요'], ['🏃', '그대로 두고 놀러 가요']], '뒷정리까지가 요리예요.')] },
    c_music: { g: 'math', npc: 'owl', ask: '오늘은 박자와 계이름을 배워요. 귀를 쫑긋 세워 볼까요?', steps: [O('낮은 소리부터 높은 소리로 차례대로 눌러요.', [['🎵', '도'], ['🎵', '레'], ['🎵', '미'], ['🎵', '파'], ['🎵', '솔']]), CH('네 박자 노래에서 한 마디에 박을 몇 번 셀까요?', [['4️⃣', '넷'], ['2️⃣', '둘'], ['3️⃣', '셋']], '네 박자는 하나 둘 셋 넷, 네 번을 세어요.'), CH('여럿이 함께 연주할 때 가장 중요한 것은 무엇일까요?', [['👂', '서로의 소리를 들으며 박자를 맞춰요'], ['📢', '내 소리를 가장 크게 내요']], '함께하는 음악은 듣는 것에서 시작해요.')] },
    c_art: { g: 'nature', npc: 'gran', ask: '오늘은 색을 섞어 새 색을 만들어 봐요. 어떤 색이 나올까요?', steps: [CH('빨강과 노랑을 섞으면 무슨 색이 될까요?', [['🟠', '주황'], ['🟢', '초록'], ['🟣', '보라']], '빨강과 노랑이 만나면 주황이 돼요.'), CH('파랑과 노랑을 섞으면 무슨 색이 될까요?', [['🟢', '초록'], ['🟠', '주황'], ['🟤', '갈색']], '파랑과 노랑이 만나면 초록이 돼요.'), O('그림을 그리는 차례예요.', [['👀', '그릴 것을 잘 살펴봐요'], ['✏️', '연하게 밑그림을 그려요'], ['🎨', '넓은 곳부터 색칠해요'], ['🖌️', '작은 곳을 꼼꼼히 다듬어요']])] },
  };
  function lesson(c) {
    const L = LESSON[c.id], first = !sh().cls[c.id];
    C.closeOverlay();
    C.runSteps({ id: c.id, title: `${c.icon} ${c.name}`, g: L.g, npc: L.npc, ask: L.ask, steps: L.steps, end: () => {
      sh().cls[c.id] = 1; C.api.persist(); C.sfx('fanfare'); C.api.confetti(30);
      C.body().innerHTML = `<div class="vl-talk"><span class="vl-step-pic">${c.icon}</span><p>${c.name}${C.batchim(c.name) ? '을' : '를'} 마쳤어요!${first ? ' 교실 배지를 받았어요.' : ''}</p>${c.id === 'c_music' ? '<p class="vl-sub">이제 문화 교실에서 실로폰과 작은북을 살 수 있어요.</p>' : ''}<button class="big-btn go" data-vgo="home">거리로 돌아가요 ▶</button></div>`;
      C.later(300, () => C.say('교실을 마쳤어요! 배운 것을 집에서도 해 봐요.'));
    } });
  }
  const NOTES = [['도', 60, '#ff7a7a'], ['레', 62, '#ffa94d'], ['미', 64, '#ffd43b'], ['파', 65, '#69db7c'], ['솔', 67, '#4dabf7'], ['라', 69, '#748ffc'], ['시', 71, '#b197fc'], ['도', 72, '#ff7a7a']];
  function playSheet(c) {
    const drum = c.id === 'i_drum';
    C.overlay(`<h2>${c.icon} ${c.name}</h2><p class="vl-sub">${drum ? '둥, 둥, 따! 눌러서 박자를 쳐 봐요.' : '건반을 눌러 소리를 내 봐요. 도레미파솔라시도!'}</p><div class="st-keys${drum ? ' drum' : ''}">${drum ? ['둥', '따', '챙'].map((n, i) => `<button class="st-key" data-dr="${i}" style="--kc:${['#e8590c', '#f08c00', '#fab005'][i]}">${n}</button>`).join('') : NOTES.map((n, i) => `<button class="st-key" data-nt="${i}" style="--kc:${n[2]};--kh:${100 - i * 6}%">${n[0]}</button>`).join('')}</div>`, (e) => {
      const k = e.target.closest('[data-nt]'), d = e.target.closest('[data-dr]');
      const A = C.api.S;
      if (k && A.tone) A.tone(440 * Math.pow(2, (NOTES[+k.dataset.nt][1] - 69) / 12), 0.5, { type: 'triangle', vol: 0.22 });
      if (d && A.tone) { const i = +d.dataset.dr; A.tone([110, 220, 1400][i], [0.25, 0.12, 0.3][i], { type: i === 2 ? 'square' : 'sine', vol: i === 2 ? 0.05 : 0.3, slide: i === 0 ? 60 : undefined }); }
      if (k || d) { const b = k || d; b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 160); }
    });
  }
  const BOOKS = {
    b_star: { name: '별자리 도감', list: [['🐻', '큰곰자리', '국자 모양의 북두칠성이 들어 있어요.'], ['🧭', '작은곰자리', '꼬리 끝의 별이 북극성이에요. 늘 북쪽을 알려 줘요.'], ['🏹', '오리온자리', '겨울 밤하늘에서 가장 찾기 쉬운 사냥꾼이에요.'], ['🦂', '전갈자리', '여름 남쪽 하늘의 붉은 별 안타레스가 있어요.'], ['🦢', '백조자리', '여름 은하수 위를 나는 커다란 십자 모양이에요.'], ['🦁', '사자자리', '봄 하늘에 물음표를 뒤집은 모양으로 떠요.'], ['👑', '카시오페이아자리', '더블유(W) 모양이라 금방 찾을 수 있어요.'], ['🐂', '황소자리', '좀생이별이라 부르는 별 무리가 모여 있어요.']] },
    b_dino: { name: '공룡 도감', list: [['🦖', '티라노사우루스', '이빨이 바나나만큼 큰 육식 공룡이에요.'], ['🦕', '브라키오사우루스', '목이 길어 높은 나무의 잎을 먹었어요.'], ['🛡️', '트리케라톱스', '뿔 세 개와 목 방패로 몸을 지켰어요.'], ['⚔️', '스테고사우루스', '등에 골판이 줄지어 나 있어요.'], ['🏃', '벨로키랍토르', '칠면조만 한 크기에 깃털이 있었어요.'], ['🔨', '안킬로사우루스', '꼬리 끝의 뼈 뭉치를 망치처럼 휘둘렀어요.'], ['🦅', '프테라노돈', '하늘을 난 파충류예요. 공룡의 친척이지요.'], ['🥚', '마이아사우라', '새끼를 돌본 착한 어미 도마뱀이라는 뜻이에요.']] },
  };
  function bookSheet(c) {
    const B = BOOKS[c.id]; sh().read[c.id] = 1; C.api.persist();
    C.overlay(`<h2>${c.icon} ${B.name}</h2><div class="st-cards">${B.list.map((x) => `<button class="st-card" data-say="${x[1]}. ${x[2]}"><i>${x[0]}</i><b>${x[1]}</b><span>${x[2]}</span></button>`).join('')}</div>`, (e) => { const b = e.target.closest('[data-say]'); if (b) { C.sfx('tap'); C.say(b.dataset.say); } });
  }

  // ── 마을 꾸미기: 산 것을 내가 선 자리에 놓는다 ──
  const PLACE_MAX = 24;
  const placedN = (id) => sh().placed.filter((p) => p.k === id).length;
  function placeSheet() {
    const list = CATALOG.filter((c) => c.place && ownN(c.id) > 0);
    C.overlay(`<h2>🪴 마을 꾸미기</h2><p class="vl-sub">${list.length ? '고르면 지금 서 있는 자리 앞에 놓여요. 놓은 것을 누르면 다시 넣어 둘 수 있어요.' : '아직 꾸밀 것이 없어요. 상점 거리의 가구점에서 골라 봐요.'}</p><div class="st-list">${list.map((c) => { const left = ownN(c.id) - placedN(c.id); return `<button class="st-item${left ? '' : ' lock'}" data-put="${c.id}"><i>${C.pic2(c)}</i><b>${c.name}</b><span>${c.desc}</span><em>${left ? `놓을 수 있는 것 ${left}개` : '모두 놓았어요'}</em></button>`; }).join('')}</div>${list.length ? '' : '<button class="big-btn go" data-gost>상점 거리 가기</button>'}`, (e) => {
      if (e.target.closest('[data-gost]')) { C.closeOverlay(); return C.travel('street'); }
      const b = e.target.closest('[data-put]');
      if (!b) return;
      const c = cat(b.dataset.put), s = sh();
      if (ownN(c.id) - placedN(c.id) <= 0) { C.sfx('pop'); return C.say('모두 놓았어요. 놓은 것을 눌러 넣어 두면 다른 곳에 놓을 수 있어요.'); }
      if (s.placed.length >= PLACE_MAX) { C.sfx('pop'); return C.say('마을이 꽉 찼어요. 놓은 것을 몇 개 넣어 두고 다시 해 봐요.'); }
      const h = C.W().hero(), x = Math.round(h.x + (h.dir === 'left' ? -90 : h.dir === 'right' ? 90 : 0)), y = Math.round(h.y + (h.dir === 'up' ? -70 : h.dir === 'down' ? 80 : 30));
      if (C.W().blocked(x, y) || s.placed.some((p) => Math.hypot(p.x - x, p.y - y) < 60)) { C.sfx('nope'); return C.say('여기에는 놓을 수 없어요. 조금 옮겨서 다시 해 봐요.'); }
      s.placed.push({ k: c.id, x, y }); C.api.persist(); C.closeOverlay(); C.sfx('magic'); C.refresh(); C.W().burst(x, y - 40, 12);
      C.tell(`${eul(c.name)} 놓았어요! 마을이 더 예뻐졌어요.`);
    });
  }
  function unplace(i) {
    const s = sh(), p = s.placed[i]; if (!p) return;
    C.overlay(`<h2>🪴 ${cat(p.k).name}</h2><p class="vl-sub">다시 넣어 둘까요? 없어지지 않고, 언제든 다른 곳에 놓을 수 있어요.</p><button class="big-btn go" data-take>넣어 두기</button>`, (e) => { if (!e.target.closest('[data-take]')) return; s.placed.splice(i, 1); C.api.persist(); C.closeOverlay(); C.sfx('tap'); C.refresh(); });
  }

  // ── 내 가게 ────────────────────────────────────────────────
  const TYPES = { fruit: { name: '과일 가게', icon: '🍎', art: 'st_stall_fruit', goods: () => D.CROPS.map((c) => c.id) }, bakery: { name: '빵 가게', icon: '🥐', art: 'st_stall_bakery', goods: () => D.RECIPES.filter((r) => r.price).map((r) => r.id).concat(D.PRODUCTS.filter((p) => ['egg', 'milk', 'honey'].includes(p.id)).map((p) => p.id)) } };
  const STALL_PRICE = 300, MULT = [0.8, 1, 1.2, 1.5, 2], MULT_NAME = ['싸게', '알맞게', '조금 비싸게', '비싸게', '아주 비싸게'];
  const stall = () => { const s = sh().stall; ['price', 'stock'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; }); if (!Array.isArray(s.hist)) s.hist = []; return s; };
  const goods = () => TYPES[stall().type].goods().map((id) => C.item(id)).filter(Boolean);
  const lvOf = (id) => (tier() ? (stall().price[id] == null ? 1 : stall().price[id]) : 1);
  const sellPrice = (it) => Math.max(1, Math.round(it.price * MULT[lvOf(it.id)]));
  /** 내가 기른 것의 원가(어림): 작물은 씨앗 값을 거둔 개수로 나눈 것, 만든 것은 재료 원가를 더한 것 */
  function unitCost(id) {
    const c = D.CROPS.find((x) => x.id === id); if (c) return Math.max(1, Math.round(c.seed / c.n));
    const r = D.RECIPES.find((x) => x.id === id); if (r && r.need) return Object.keys(r.need).reduce((a, k) => a + unitCost(k) * r.need[k], 0);
    return 1;
  }
  const stockN = (id) => (stall().stock[id] || { n: 0 }).n;
  const shopName = () => { const n = C.api.name ? C.api.name() : ''; return n ? `${n}네 ${TYPES[stall().type].name}` : `내 ${TYPES[stall().type].name}`; };
  const maxGuests = () => 4 + (has('s_shelf') ? 2 : 0);
  function stallOpen() {
    const s = stall();
    if (!s.type) {
      return C.overlay(`<h2>🏪 내 가게 열기</h2><p class="vl-sub">가게 자리를 얻어 내 가게를 차려요. 물건을 들이고, 값을 정하고, 손님을 맞고, 장부를 써요. 자리 값은 ⭐ ${STALL_PRICE}이에요.</p><div class="st-folk">${Object.keys(TYPES).map((k) => `<button class="st-who" data-type="${k}"><i>${C.pic(TYPES[k].art, TYPES[k].icon)}</i><b>${TYPES[k].name}</b></button>`).join('')}</div>`, (e) => {
        const b = e.target.closest('[data-type]');
        if (!b) return;
        if (C.stars() < STALL_PRICE) { C.sfx('nope'); C.FX().shake(b); return C.say(`별이 ${STALL_PRICE - C.stars()}개 더 있어야 해요. 차곡차곡 모아서 다시 와요.`); }
        C.pay(STALL_PRICE, `shop:stall`, (ok) => { if (!ok) return C.payFail(b); s.type = b.dataset.type; give('stall'); C.api.persist(); C.sfx('fanfare'); C.api.confetti(40); C.refresh(); stallOpen(); C.say('가게를 차렸어요! 먼저 팔 물건을 들여놓아요.'); });
      });
    }
    const T = TYPES[s.type], open = s.day !== C.today(), inStock = goods().filter((it) => stockN(it.id) > 0);
    const shelf = inStock.map((it) => `<span class="st-chip">${C.ipic(it)} ${it.name} ${stockN(it.id)}개 · ⭐${sellPrice(it)}</span>`).join('') || '<span class="st-chip off">진열대가 비었어요</span>';
    C.overlay(`<h2>${T.icon} ${shopName()}</h2><div class="st-shelf">${shelf}</div>
      <div class="st-menu"><button class="st-act" data-sa="stock"><i>📦</i><b>물건 들이기</b></button>${tier() ? '<button class="st-act" data-sa="price"><i>🏷️</i><b>값 정하기</b></button>' : ''}<button class="st-act${open && inStock.length ? ' hot' : ' off'}" data-sa="open"><i>🔔</i><b>${open ? '장사 시작' : '오늘 장사 끝'}</b></button><button class="st-act" data-sa="book"><i>📒</i><b>장부</b></button><button class="st-act" data-sa="deco"><i>🪴</i><b>가게 꾸미기</b></button></div>
      <p class="vl-sub">${open ? (inStock.length ? `오늘은 손님이 ${maxGuests()}분쯤 오실 거예요.` : '먼저 팔 물건을 들여놓아요.') : '오늘 장사는 끝났어요. 내일 또 문을 열어요.'}</p>`, (e) => {
      const b = e.target.closest('[data-sa]');
      if (!b) return;
      const k = b.dataset.sa; C.sfx('tap');
      if (k === 'stock') return stockSheet();
      if (k === 'price') return priceSheet();
      if (k === 'book') return ledgerSheet();
      if (k === 'deco') return decoSheet();
      if (!open) return C.say('오늘 장사는 끝났어요. 가게도 쉬어야 내일 또 열 수 있어요.');
      if (!inStock.length) return C.say('진열대가 비었어요. 먼저 물건을 들여놓아요.');
      serveStart();
    });
  }
  function stockSheet() {
    const t = C.T(), s = stall();
    const rows = goods().map((it) => { const mine = (t.bag[it.id] || 0) + (t.carry[it.id] || 0), w = C.todayPrice(it).price; return `<div class="st-row"><i>${C.ipic(it)}</i><b>${it.name}<small>진열 ${stockN(it.id)}개</small></b><button class="st-mini${mine ? '' : ' off'}" data-in="${it.id}">내 것 넣기 <u>${mine}개</u></button><button class="st-mini buy" data-ws="${it.id}">도매로 사기 <u>⭐${w}</u></button></div>`; }).join('');
    C.overlay(`<h2>📦 물건 들이기</h2><p class="vl-sub">농장·공방에서 가져온 내 것을 넣거나, 시장 값으로 도매로 사 와요. 산 값은 원가로 장부에 적혀요.</p><div class="st-rows">${rows}</div><button class="big-btn small" data-back>◀ 가게로</button>`, (e) => {
      if (e.target.closest('[data-back]')) return stallOpen();
      const a = e.target.closest('[data-in]'), w = e.target.closest('[data-ws]');
      if (a) { const id = a.dataset.in, n = (t.bag[id] || 0) + (t.carry[id] || 0); if (!n) { C.sfx('pop'); return C.say('가진 것이 없어요. 농장에서 길러 오거나 도매로 사요.'); }
        delete t.bag[id]; delete t.carry[id]; const st = s.stock[id] || (s.stock[id] = { n: 0, c: 0 }); st.n += n; st.c += unitCost(id) * n; C.api.persist(); C.sfx('good'); stockSheet(); return C.say(`${C.item(id).name} ${n}개를 진열했어요.`); }
      if (w) { const id = w.dataset.ws, p = C.todayPrice(C.item(id)).price; if (C.stars() < p) { C.sfx('nope'); C.FX().shake(w); return C.say('별이 모자라요.'); }
        C.pay(p, `shop:stock:${id}`, (ok) => { if (!ok) return C.payFail(w); const st = s.stock[id] || (s.stock[id] = { n: 0, c: 0 }); st.n += 1; st.c += p; C.api.persist(); C.sfx('buy'); C.hud(); stockSheet(); }); }
    });
  }
  function priceSheet() {
    const s = stall();
    const rows = goods().filter((it) => stockN(it.id) > 0 || s.price[it.id] != null).map((it) => `<div class="st-row"><i>${C.ipic(it)}</i><b>${it.name}<small>보통 값 ⭐${it.price}</small></b><div class="st-lv">${MULT.map((m, i) => `<button class="st-lvb${lvOf(it.id) === i ? ' on' : ''}" data-pl="${it.id}:${i}">⭐${Math.max(1, Math.round(it.price * m))}<small>${MULT_NAME[i]}</small></button>`).join('')}</div></div>`).join('');
    C.overlay(`<h2>🏷️ 값 정하기</h2><p class="vl-sub">값이 싸면 손님이 좋아하지만 남는 것이 적고, 너무 비싸면 손님이 그냥 가요. 알맞은 값을 찾아봐요.</p><div class="st-rows">${rows || '<p class="gw-empty">먼저 물건을 들여놓아요.</p>'}</div><button class="big-btn small" data-back>◀ 가게로</button>`, (e) => {
      if (e.target.closest('[data-back]')) return stallOpen();
      const b = e.target.closest('[data-pl]');
      if (!b) return;
      const [id, i] = b.dataset.pl.split(':'); s.price[id] = +i; C.api.persist(); C.sfx('tap'); priceSheet();
    });
  }
  function decoSheet() {
    const draw = () => C.overlay(`<h2>🪴 가게 꾸미기</h2><div class="st-list">${CATALOG.filter((c) => c.shop === 'stall').map(buyRow).join('')}</div><button class="big-btn small" data-back>◀ 가게로</button>`, (e) => { if (e.target.closest('[data-back]')) return stallOpen(); const b = e.target.closest('[data-buy]'); if (b) buy(cat(b.dataset.buy), b, draw); });
    draw();
  }
  /** 오늘 올 손님들: 날짜로 정해진다(운이 아니라 값·물건·꾸밈에 따라 결과가 달라진다) */
  function guests() {
    const day = C.today(), all = goods(), folk = Object.keys(WD.FOLK), out = [];
    for (let i = 0; i < maxGuests(); i++) {
      const h = C.hash(`${day}|guest|${i}`), it = all[h % all.length];
      out.push({ npc: folk[(h >>> 4) % folk.length], id: it.id, q: 1 + ((h >>> 9) % 3), tol: [1, 1.2, 1.2, 1.5, 1, 1.2, 1.5][(h >>> 13) % 7] + (has('s_awn') ? 0.3 : 0) });
    }
    return out;
  }
  let serve = null;
  function serveStart() { serve = { list: guests(), i: 0, rev: 0, cost: 0, n: 0, sold: 0, lost: 0, miss: 0, log: [] }; stall().day = C.today(); C.api.persist(); serveNext(); }
  function serveNext() {
    const sv = serve;
    if (sv.i >= sv.list.length) return serveEnd();
    const g = sv.list[sv.i], it = C.item(g.id), s = stall(), n = stockN(g.id), who = C.NPCS[g.npc], mult = MULT[lvOf(g.id)], head = `<div class="st-guest"><span class="vl-npc small">${C.npic(g.npc)}</span><b>${who.name}</b><em>손님 ${sv.i + 1}/${sv.list.length}</em></div>`;
    const leave = (text, sayT) => { sv.lost++; sv.log.push({ npc: g.npc, lost: 1 }); sv.i++; C.overlay(`${head}<p>${text}</p><button class="big-btn go" data-nx>다음 손님</button>`, (e) => { if (e.target.closest('[data-nx]')) serveNext(); }); C.later(250, () => C.say(sayT || text)); };
    if (!n) return leave(`${it.name}${C.batchim(it.name) ? '은' : '는'} 없나요? 아쉽네요. 다음에 올게요.`);
    if (mult > g.tol + 1e-9) return leave(`${it.name} 값이 ⭐${sellPrice(it)}이라니, 조금 비싸네요. 다음에 올게요.`);
    const q = Math.min(n, g.q + (mult < 1 ? 1 : 0)), unit = sellPrice(it), total = unit * q;
    const react = mult < 1 ? '값이 착하네요! 하나 더 살게요.' : mult === 1 ? '알맞은 값이네요.' : '조금 비싸지만 물건이 좋아 보여요.';
    const order = `${it.name} ${q}개 주세요.`;
    const finish = () => {
      const st = s.stock[g.id], cost = Math.round((st.c * q) / st.n);
      st.n -= q; st.c -= cost; if (st.n <= 0) delete s.stock[g.id];
      sv.rev += total; sv.cost += cost; sv.n++; sv.sold += q; sv.log.push({ npc: g.npc, id: g.id, q, total, cost });
      C.addCoins(total); C.api.persist(); C.hud(); C.sfx('coin'); sv.i++; serveNext();
    };
    // 1) 주문 알아듣기 — 초등은 글로 읽고, 유아는 그림으로 고른다
    const others = goods().filter((x) => x.id !== it.id), o1 = others[C.hash(`${g.npc}${sv.i}a`) % others.length];
    const opts = tier() ? [[it, q], [it, q === 3 ? 2 : q + 1], [o1, q]] : [[it, q], [o1, q], [others[(others.indexOf(o1) + 1) % others.length], q]];
    const ord = opts.map((x, i) => i).sort((a, b) => C.hash(`${sv.i}|${a}`) % 7 - C.hash(`${sv.i}|${b}`) % 7);
    let miss = 0;
    C.overlay(`${head}<p class="st-order">"${order} ${react}"</p><p class="vl-sub">손님이 달라는 것을 골라요.</p><div class="st-pick">${ord.map((i) => `<button class="st-opt" data-o="${i}"><i>${C.ipic(opts[i][0])}</i><b>${tier() ? `${opts[i][0].name} ${opts[i][1]}개` : opts[i][0].name}</b></button>`).join('')}</div>`, (e) => {
      const b = e.target.closest('[data-o]');
      if (!b) return;
      if (+b.dataset.o !== 0) { miss++; sv.miss++; b.classList.add('no'); C.sfx('nope'); C.FX().shake(b); return C.say(`다시 들어 봐요. ${order}`); }
      C.sfx('letter'); const gs = C.gstat('eco'); if (miss) gs.hint++; else gs.ok++; window.Grow.mark(null, miss);
      if (!tier()) return finish();
      pay2();
    });
    C.later(250, () => C.say(`${order} ${react}`));
    // 2) 값 계산과 거스름돈(초등)
    function pay2() {
      const pay = total % 10 === 0 && C.hash(`${sv.i}pay`) % 3 === 0 ? total : Math.ceil((total + 1) / (total > 100 ? 100 : total > 40 ? 50 : 10)) * (total > 100 ? 100 : total > 40 ? 50 : 10);
      const ok = pay - total, bad = [ok + 10, ok + unit, Math.abs(ok - 5) || 5, ok + 2, pay - unit].filter((x, i, a) => x > 0 && x !== ok && a.indexOf(x) === i).slice(0, 3);
      const ch = [ok].concat(bad).sort((a, b) => C.hash(`${sv.i}c${a}`) % 9 - C.hash(`${sv.i}c${b}`) % 9);
      let m2 = 0;
      const ask = ok ? `한 개에 별 ${unit}개씩 ${q}개를 팔았어요. 손님이 별 ${pay}개를 내셨어요. 거스름돈은 몇 개일까요?` : `한 개에 별 ${unit}개씩 ${q}개를 팔았어요. 받을 별은 모두 몇 개일까요?`;
      const want = ok || total, list = ok ? ch : [total, total + unit, Math.max(1, total - unit), unit + q].filter((x, i, a) => a.indexOf(x) === i).sort((a, b) => C.hash(`${sv.i}t${a}`) % 9 - C.hash(`${sv.i}t${b}`) % 9);
      C.overlay(`${head}<p>${ask}</p><div class="vl-choices gw-ch">${list.map((x) => `<button class="vl-choice gw-v" data-v="${x}">${x}개</button>`).join('')}</div><p class="vl-whyp" hidden></p>`, (e) => {
        const b = e.target.closest('[data-v]');
        if (!b) return;
        if (+b.dataset.v !== want) { m2++; sv.miss++; b.classList.add('no'); C.sfx('nope'); C.FX().shake(b); const w = $('#town .vl-over .vl-whyp'); w.hidden = false; w.textContent = ok ? `먼저 모두 얼마인지(${unit} × ${q}) 구하고, 낸 별 ${pay}개에서 빼요.` : `${unit} × ${q}를 계산해요.`; return C.say('천천히 다시 계산해 봐요.'); }
        C.sfx('letter'); const gs = C.gstat('math'); if (m2) gs.hint++; else gs.ok++; window.Grow.mark({ kind: ok ? 'change' : 'total' }, m2);
        finish();
      });
      C.later(250, () => C.say(ask));
    }
  }
  function serveEnd() {
    const sv = serve, s = stall(), t = sh(), profit = sv.rev - sv.cost;
    s.hist.push({ d: C.today(), rev: sv.rev, cost: sv.cost, n: sv.n, lost: sv.lost, sold: sv.sold }); if (s.hist.length > 14) s.hist = s.hist.slice(-14);
    t.rev = (t.rev || 0) + sv.rev; t.cost = (t.cost || 0) + sv.cost; t.days = (t.days || 0) + 1;
    C.api.persist(); serve = null;
    const tip = sv.lost && sv.log.some((x) => x.lost) ? (sv.n ? '그냥 가신 손님이 있었어요. 물건 가짓수를 늘리거나 값을 살펴봐요.' : '손님이 모두 그냥 가셨어요. 값이 너무 비싸지 않은지, 찾는 물건이 있는지 살펴봐요.') : '찾아온 손님이 모두 사 가셨어요. 참 잘했어요!';
    C.sfx('fanfare'); C.api.confetti(30);
    C.overlay(`<h2>📒 오늘의 장부</h2><table class="st-ledger"><tbody><tr><th>판 값(매출)</th><td>⭐ ${sv.rev}</td></tr><tr><th>든 값(원가)</th><td>− ⭐ ${sv.cost}</td></tr><tr class="sum"><th>남은 것(이익)</th><td>⭐ ${profit}</td></tr>${tier() > 1 && sv.cost ? `<tr><th>이익률(이익 ÷ 원가)</th><td>${Math.round((profit / sv.cost) * 100)}%</td></tr>` : ''}<tr><th>사 가신 손님 · 그냥 가신 손님</th><td>${sv.n}분 · ${sv.lost}분</td></tr></tbody></table><p class="vl-sub">${tip}</p><button class="big-btn go" data-x>가게 문 닫기</button>`);
    C.later(300, () => C.say(`오늘 장사를 마쳤어요. 판 값은 별 ${sv.rev}개, 든 값은 별 ${sv.cost}개, 남은 것은 별 ${profit}개예요.`));
    window.Grow.planCheck(true); C.refresh();
  }
  function ledgerSheet() {
    const s = stall(), t = sh(), rows = s.hist.slice().reverse().map((h) => `<tr><td>${+h.d.slice(5, 7)}월 ${+h.d.slice(8)}일</td><td>${h.rev}</td><td>${h.cost}</td><td><b>${h.rev - h.cost}</b></td><td>${h.n}/${h.n + h.lost}</td></tr>`).join('');
    C.overlay(`<h2>📒 가게 장부</h2><table class="st-ledger wide"><thead><tr><th>날짜</th><th>매출</th><th>원가</th><th>이익</th><th>손님</th></tr></thead><tbody>${rows || '<tr><td colspan="5">아직 장사한 날이 없어요.</td></tr>'}</tbody>${rows ? `<tfoot><tr><td>모두</td><td>${t.rev || 0}</td><td>${t.cost || 0}</td><td><b>${(t.rev || 0) - (t.cost || 0)}</b></td><td>${t.days || 0}일</td></tr></tfoot>` : ''}</table><p class="vl-sub">매출에서 원가를 빼면 이익이에요. 손님 칸은 사 가신 분 / 오신 분이에요.</p><button class="big-btn small" data-back>◀ 가게로</button>`, (e) => { if (e.target.closest('[data-back]')) stallOpen(); });
  }

  // ── 땅과 세울 것 ───────────────────────────────────────────
  const AW = 3000, AH = 1560;
  function area(st) {
    const mat = (x, y, w, h, color) => ({ x, y, w, h, color, edge: 'rgba(90,70,60,.16)', r: 40 });
    const a = { id: 'street', rev: st.season || '', name: '상점 거리', w: AW, h: AH, walk: [40, 330, AW - 40, AH - 40],
      ground: { base: WD.seasonal('meadow', st.season), paths: [{ pts: [[0, 840], [AW, 840]], w: 150, type: 'stone' }, { pts: [[300, 1440], [2700, 1440]], w: 110, type: 'stone' }, { pts: [[300, 840], [300, 1440]], w: 84, type: 'stone' }, { pts: [[1600, 840], [1600, 1440]], w: 84, type: 'stone' }, { pts: [[2700, 840], [2700, 1440]], w: 84, type: 'stone' }]
          .concat(Object.values(SHOPS).concat([{ at: STALL_AT }, { at: STATION_AT }]).map((s) => ({ pts: [[s.at[0], s.at[1] + 6], [s.at[0], s.at[1] < 900 ? 840 : 1440]], w: 84, type: 'stone' }))),
        soil: [mat(STALL_AT[0] - 250, STALL_AT[1] - 120, 500, 170, '#f7e7c2')] },
      blocks: [], exits: [{ x: 0, y: 730, w: 70, h: 220, to: 'village', at: [3300, 1570] }] };
    const EP = WD.EP, V = WD.V;
    a.deco = [150, 380, 740, 1180, 1620, 2060, 2500, 2880].map((x, i) => ({ x, y: 300 - (i % 2) * 16, h: 250 + (i % 3) * 20, src: EP(['prop_tree_a', 'prop_tree_b', 'prop_tree_c'][i % 3]), deco: 1 }))
      .concat([[740, 750], [1620, 750], [2500, 750], [2900, 950], [1000, 1380], [1600, 1010], [2300, 1380], [420, 1010]].map(([x, y]) => ({ x, y, h: 190, src: V('prop_lamp'), col: { r: 12 }, glow: 230, glowY: 0.86, deco: 1 })))
      .concat([[2300, 1010], [2480, 1010]].map(([x, y]) => ({ x, y, h: 84, src: V('prop_bench'), col: { box: [80, 26] }, deco: 1 })))
      .concat([[1180, 760], [2060, 760], [200, 1010], [2400, 1100], [2850, 1250], [160, 1380], [1050, 1090], [2880, 1480], [1500, 1100]].map(([x, y]) => ({ x, y, h: 54, src: EP('prop_flowers'), deco: 1 })))
      .concat([[130, 1200], [2880, 1180], [2420, 1300]].map(([x, y], i) => ({ x, y, h: 240, src: EP(['prop_tree_b', 'prop_tree_a', 'prop_tree_c'][i]), col: { r: 24 }, deco: 1 })));
    return a;
  }
  const boxed = (e, kw, kd) => { e.col = { box: [Math.round(e.w * (kw || 0.74)), Math.round(e.h * (kd || 0.22))] }; return e; };
  const hero = () => (C.api.name ? C.api.name() : '');
  function streetEnts(deco) {
    const out = [], s = sh(), st = stall();
    Object.keys(SHOPS).forEach((k) => { const S = SHOPS[k]; out.push(boxed(C.art(S.art, S.at[0], S.at[1], S.h, { id: `shop_${k}`, name: S.name, emoji: S.icon, nameBg: 'rgba(255,246,222,.95)', label: `${S.icon} ${S.name}에 들어가기`, glow: 190, glowY: 0.42, act: () => { C.sfx('good'); shopSheet(k); } }))); });
    out.push(boxed(C.art('st_station', STATION_AT[0], STATION_AT[1], 320, { id: 'station', name: '기차역 · 준비 중', emoji: '🚉', label: '🚉 기차역 구경하기', act: () => { C.sfx('pop'); C.tell('기차역이에요. 기찻길을 놓는 중이라 아직 기차가 다니지 않아요. 이웃 마을로 가는 기차 여행은 곧 열려요.'); } })));
    const T = st.type && TYPES[st.type];
    out.push(boxed(C.art(T ? T.art : 'bld_site', STALL_AT[0], STALL_AT[1], T ? 270 : 150, { id: 'stall', name: T ? `${has('s_sign') ? '🪧 ' : ''}${shopName()}` : '내 가게 자리', nameBg: T && has('s_sign') ? 'rgba(255,224,150,.98)' : 'rgba(255,246,222,.95)', emoji: '🏪', badge: T ? (st.day !== C.today() && Object.keys(st.stock).length ? '🔔' : null) : '🏪', label: T ? '🏪 내 가게 보기' : '🏪 내 가게 열기', act: () => { C.sfx('good'); stallOpen(); } }), 0.8, 0.2));
    if (T && has('s_pot')) [[-190, 20], [190, 20]].forEach(([dx, dy]) => out.push({ x: STALL_AT[0] + dx, y: STALL_AT[1] + dy, h: 58, src: WD.EP('prop_flowers'), deco: 1 }));
    if (T && has('s_shelf')) out.push(C.art('prop_stallcrate', STALL_AT[0] + 250, STALL_AT[1] - 10, 110, { col: { r: 28 }, deco: 1 }));
    if (T && has('s_awn')) out.push(C.art('prop_parasol', STALL_AT[0] - 250, STALL_AT[1] - 20, 200, { col: { r: 12 }, deco: 1 }));
    out.push(C.art('st_gate', 150, 740, 280, { id: 'toVillage', name: '← 마을 가는 길', emoji: '🏡', col: { r: 14 }, noShadow: 1, label: '🏡 마을 가기', act: () => C.travel('village', [3300, 1570]) }));
    if (has('bicycle')) out.push(C.art('st_bicycle', SHOPS.bike.at[0] + 210, SHOPS.bike.at[1] + 40, 110, { id: 'mybike', name: `${hero()} 자전거`, col: { r: 20 }, label: riding ? '🚲 자전거 세워 두기' : '🚲 자전거 타기', act: rideToggle }));
    return out.concat(deco || []);
  }
  /** 다른 곳에 세울 것: 마을(거리 가는 문 · 놓은 꾸밈 · 기부한 것 · 잔칫상) · 놀이터(기부한 기구) · 숲(텐트) · 강가(나룻배) */
  function ents(area) {
    const out = [], s = sh(), nm = hero(), plaque = (t) => `${t}${nm ? ` · ${nm}` : ''}`;
    if (area === 'village') {
      out.push(C.art('st_gate', 3410, 1640, 250, { id: 'toStreet', name: '상점 거리 가는 길 →', emoji: '🛍️', nameBg: 'rgba(255,236,214,.96)', col: { r: 14 }, noShadow: 1, label: '🛍️ 상점 거리 가기', act: () => C.travel('street') }));
      s.placed.forEach((p, i) => { const c = cat(p.k); if (!c) return; const e = c.ep ? { x: p.x, y: p.y, h: c.h, src: C.esrc(c.ep) } : C.art(c.art, p.x, p.y, c.h, {}); Object.assign(e, { id: `stdeco${i}`, col: { r: c.h > 150 ? 14 : 20 }, label: `🪴 ${c.name}`, act: () => unplace(i) }, c.glow ? { glow: 230, glowY: 0.86 } : null); out.push(e); });
      for (let i = 0; i < Math.min(TREE_AT.length, s.gave.g_tree || 0); i++) out.push(C.art('don_tree', TREE_AT[i][0], TREE_AT[i][1], 230, { id: `gtree${i}`, name: plaque('함께 심은 나무'), nameBg: 'rgba(226,240,214,.95)', nameSize: 17, emoji: '🌳', col: { r: 18 }, label: '🌳 나무 보기', act: () => { C.sfx('magic'); C.tell('친구가 마을에 심은 나무예요. 해마다 조금씩 자라 모두의 그늘이 돼요.'); } }));
      if (s.gave.g_books) out.push(C.art('don_books', 2985, 700, 180, { id: 'gbooks', name: plaque('책 나눔 수레'), nameBg: 'rgba(255,244,214,.95)', nameSize: 17, emoji: '📚', col: { r: 30 }, label: '📚 책 수레 보기', act: () => { C.sfx('magic'); C.tell('친구가 보낸 책이에요. 마을 사람 누구나 읽을 수 있어요.'); } }));
      if (s.gave.g_kennel) out.push(C.art('don_kennel', 3340, 1310, 170, { id: 'gkennel', name: plaque('포근한 보금자리'), nameBg: 'rgba(255,244,214,.95)', nameSize: 17, emoji: '🐶', col: { r: 30 }, label: '🐶 쓰다듬기', act: () => { C.sfx('pop'); C.W().cheer(1); C.tell('친구 덕분에 집 없는 강아지와 고양이에게 포근한 집이 생겼어요.'); } }));
      if (s.party && C.dayNo(C.today()) - C.dayNo(s.party) < 3) out.push(C.art('st_party', 1640, 1480, 210, { id: 'party', name: plaque('함께하는 잔치'), nameBg: 'rgba(255,230,240,.96)', emoji: '🎂', col: { box: [150, 40] }, badge: '🎂', label: '🎂 잔치 즐기기', act: () => { C.sfx('fanfare'); C.api.confetti(30); C.W().cheer(1.4); C.tell('친구가 연 잔치예요! 함께 나누어 먹으니 더 맛있어요.'); } }));
      if (has('bicycle')) out.push(C.art('st_bicycle', WD.LOTS.house[0] - 190, WD.LOTS.house[1] + 60, 100, { id: 'mybike', name: `${nm} 자전거`, nameSize: 17, col: { r: 18 }, label: riding ? '🚲 자전거 세워 두기' : '🚲 자전거 타기', act: rideToggle }));
    }
    if (area === 'playground' && s.gave.g_play) out.push(C.art('don_play', 2250, 1570, 180, { id: 'gplay', name: plaque('함께 타는 새 기구'), nameBg: 'rgba(255,244,214,.95)', nameSize: 17, emoji: '🛝', col: { r: 40 }, label: '🛝 새 기구 보기', act: () => { C.sfx('magic'); C.W().cheer(1); C.tell('친구가 놀이터에 보탠 새 기구예요. 모두가 차례를 지키며 함께 타요.'); } }));
    if (area === 'forest' && has('tent')) out.push(C.art('st_tent', 520, 1010, 180, { id: 'mytent', name: `${nm} 텐트`, nameSize: 17, emoji: '⛺', col: { r: 50 }, glow: 150, glowY: 0.5, label: '⛺ 캠핑하기', act: camp }));
    if (area === 'river' && has('boat')) out.push(C.art('prop_boat', 1650, 760, 120, { id: 'myboat', name: `${nm} 나룻배`, nameSize: 17, emoji: '🛶', noShadow: 1, reach: 190, label: '🛶 배 타기', act: boat }));
    return out;
  }
  function rideToggle() {
    if (!has('helmet')) { C.sfx('nope'); return C.tell('안전모가 없으면 탈 수 없어요.'); }
    riding = !riding; C.sfx(riding ? 'magic' : 'tap'); C.refresh();
    if (riding && has('bell')) { const A = C.api.S; if (A.tone) { A.tone(1568, 0.25, { type: 'triangle', vol: 0.2 }); A.tone(1568, 0.3, { type: 'triangle', vol: 0.2, when: 0.18 }); } }
    C.tell(riding ? '안전모를 쓰고 자전거에 탔어요! 사람이 많은 곳에서는 천천히 가요.' : '자전거를 세워 두었어요.');
  }
  function camp() {
    const night = C.sky0 && C.sky0().part >= 2;
    C.sfx('magic');
    C.overlay(`<h2>⛺ 숲속 캠핑</h2><span class="vl-step-pic">${C.pic('st_tent', '⛺', 'wide')}</span><p>${night ? '등불을 켜고 텐트에 누웠어요. 풀벌레 소리가 들리고 별이 쏟아질 것 같아요.' : '텐트를 치고 의자에 앉았어요. 나뭇잎 사이로 햇살이 반짝여요.'}</p><p class="vl-sub">캠핑 약속: 불은 어른과 함께, 쓰레기는 되가져가기, 밤에는 조용히.</p><button class="big-btn go" data-x>잘 쉬었어요</button>`);
    C.later(300, () => C.say(night ? '등불을 켜고 텐트에 누웠어요. 풀벌레 소리가 들려요.' : '텐트를 치고 쉬어요. 나뭇잎 사이로 햇살이 반짝여요.'));
  }
  function boat() {
    C.sfx('magic');
    C.overlay(`<h2>🛶 강 구경</h2><span class="vl-step-pic">${C.pic('prop_boat', '🛶', 'wide')}</span><p>구명조끼를 입고 배에 올랐어요. 노를 저으니 물결이 찰랑찰랑, 물고기가 배 밑을 지나가요.</p><p class="vl-sub">배 약속: 구명조끼는 꼭, 배 안에서는 일어서지 않기, 어른과 함께.</p><button class="big-btn go" data-x>강 구경 끝!</button>`);
    C.later(300, () => C.say('구명조끼를 입고 배에 올랐어요. 물결이 찰랑찰랑, 물고기가 배 밑을 지나가요.'));
  }
  /** 농장: 넓힌 밭이 여덟 칸을 넘으면 동쪽에 새 밭 땅을 깐다 */
  function patchArea(id, a) {
    if (id !== 'farm' || C.T().plots.length <= 8) return a;
    a.rev += 'x'; a.ground.soil = a.ground.soil.concat([{ x: 2360, y: 176, w: 610, h: 474 }]);
    a.deco = a.deco.filter((d) => !(d.x > 2330 && d.y > 120 && d.y < 690));
    return a;
  }
  const arrived = () => C.tell('상점 거리에 왔어요. 가게마다 들러 구경해 봐요.');
  const chips = (area) => `${area === 'village' && CATALOG.some((c) => c.place && ownN(c.id) > 0) ? '<button class="vw-chip" data-wc="stput">🪴 꾸미기</button>' : ''}${has('bicycle') && OUTDOOR.includes(area) ? `<button class="vw-chip" data-wc="stride">${riding ? '🚲 내리기' : '🚲 타기'}</button>` : ''}`;
  function chipTap(k) { if (k === 'stput') return placeSheet(); if (k === 'stride') return rideToggle(); }
  const mapSpots = () => Object.keys(SHOPS).map((k) => [`shop_${k}`, SHOPS[k].icon, SHOPS[k].name]).concat([['stall', '🏪', '내 가게'], ['station', '🚉', '기차역']]);
  /** 시장에서: 손수레가 있으면 창고 물건을 한 번에 실어 온다 */
  function cartLoad() { const t = C.T(); let n = 0; Object.keys(t.bag).forEach((id) => { const it = C.item(id); if (!it || !it.price) return; t.carry[id] = (t.carry[id] || 0) + t.bag[id]; n += t.bag[id]; delete t.bag[id]; }); C.api.persist(); return n; }

  // ── 보호자 기록 · 별 경제표 ─────────────────────────────────
  /** 살 수 있는 것의 값을 모두 더한 것(가게마다) */
  function totals() {
    const by = {};
    CATALOG.forEach((c) => { if (c.use === 'gift' || c.use === 'pal' || c.use === 'party') return; const sum = Array.isArray(c.price) ? c.price.reduce((a, b) => a + b, 0) : c.price * (c.max || 1); by[c.shop] = (by[c.shop] || 0) + sum; });
    by.stall = (by.stall || 0) + STALL_PRICE;
    return by;
  }
  function parentHtml() {
    const s = sh(), st = stall(), spent = CATALOG.reduce((a, c) => a + (Array.isArray(c.price) ? c.price.slice(0, ownN(c.id)).reduce((x, y) => x + y, 0) : c.give ? 0 : c.price * Math.min(ownN(c.id), c.max || 1)), 0);
    const gave = CATALOG.filter((c) => c.give && s.gave[c.id]).map((c) => `${c.icon} ${c.name} ${s.gave[c.id]}번`).join(' · ') || '아직 없음';
    const tools = CATALOG.filter((c) => ['tool', 'bike'].includes(c.shop) && ownN(c.id)).map((c) => `${c.icon} ${c.name}${ownN(c.id) > 1 ? ` ${ownN(c.id)}` : ''}`).join(' · ') || '아직 없음';
    const last = st.hist.slice(-1)[0];
    return `<section><h3>상점 거리 · 내 가게</h3><dl class="vp-facts"><div><dt>도구 · 탈것 · 넓히기</dt><dd>${tools}</dd></div><div><dt>마을에 놓은 꾸밈</dt><dd>${s.placed.length}개</dd></div><div><dt>마을에 기부</dt><dd>${gave}</dd></div><div><dt>선물 · 잔치</dt><dd>꽃다발 ${Object.values(s.gifts).reduce((a, b) => a + b, 0)}번 · 단짝 선물 ${s.palGift || 0}번${s.party ? ` · 잔치 ${s.party}` : ''}</dd></div><div><dt>마친 교실 · 도감</dt><dd>${CATALOG.filter((c) => c.use === 'class' && s.cls[c.id]).map((c) => c.name).join(', ') || '아직 없음'} · ${CATALOG.filter((c) => c.use === 'book' && ownN(c.id)).map((c) => c.name).join(', ') || '없음'}</dd></div><div><dt>내 가게</dt><dd>${st.type ? `${TYPES[st.type].name} · 장사한 날 ${s.days || 0}일` : '아직 열지 않음'}</dd></div><div><dt>가게 매출 · 원가 · 이익(처음부터)</dt><dd>${s.rev || 0} · ${s.cost || 0} · ${(s.rev || 0) - (s.cost || 0)}</dd></div><div><dt>마지막 장사</dt><dd>${last ? `${last.d} · 손님 ${last.n}/${last.n + last.lost}분 · 이익 ${last.rev - last.cost}` : '–'}</dd></div><div><dt>상점 거리에서 쓴 별(기부 빼고)</dt><dd>${spent + (st.type ? STALL_PRICE : 0)}</dd></div></dl>
      <p class="vp-note">상점 거리의 물건은 한 번 사면 없어지지 않고 마을에서 눈에 보입니다. 뽑기나 운으로 정해지는 것은 없고, 도구는 편하게 해 줄 뿐 배우는 단계를 건너뛰게 하지 않습니다. 내 가게의 손님 수와 사는 물건은 날짜로 정해지고, 아이가 정한 값·들여놓은 물건·가게 꾸밈에 따라 결과가 달라집니다. 가게에서 번 별도 놀이 안에서만 쓰이며 돈으로 바꿀 수 없습니다. 기차 여행은 준비 중이라 팔지 않습니다.</p></section>`;
  }
  function lines() {
    const out = [];
    Object.values(SHOPS).forEach((s) => out.push(s.say));
    Object.values(LESSON).forEach((l) => { out.push(l.ask); l.steps.forEach((st) => { out.push(st.ask, st.why); (st.cards || []).forEach((c) => out.push(c[1])); }); });
    Object.values(BOOKS).forEach((b) => b.list.forEach((x) => out.push(`${x[1]}. ${x[2]}`)));
    CATALOG.forEach((c) => out.push(c.place ? `${eul0(c.name)} 샀어요. 마을에서 꾸미기를 눌러 놓고 싶은 곳에 놓아요.` : null));
    out.push('상점 거리에 왔어요. 가게마다 들러 구경해 봐요.', '자전거는 안전모를 먼저 사야 탈 수 있어요. 머리를 지키는 것이 첫째예요.', '안전모를 쓰고 자전거에 탔어요! 사람이 많은 곳에서는 천천히 가요.', '자전거를 세워 두었어요.', '안전모가 없으면 탈 수 없어요.', '마을에 보탰어요. 나눈 것은 모두가 함께 써요. 정말 고마워요.', '단짝에게 선물을 줬어요! 단짝이 폴짝폴짝 뛰며 좋아해요.',
      '광장에 잔칫상을 차렸어요! 사흘 동안 주민들이 함께 즐겨요. 마을에 가 봐요.', '가게를 차렸어요! 먼저 팔 물건을 들여놓아요.', '오늘 장사는 끝났어요. 가게도 쉬어야 내일 또 열 수 있어요.', '진열대가 비었어요. 먼저 물건을 들여놓아요.', '천천히 다시 계산해 봐요.', '교실을 마쳤어요! 배운 것을 집에서도 해 봐요.',
      '기차역이에요. 기찻길을 놓는 중이라 아직 기차가 다니지 않아요. 이웃 마을로 가는 기차 여행은 곧 열려요.', '친구가 마을에 심은 나무예요. 해마다 조금씩 자라 모두의 그늘이 돼요.', '친구가 보낸 책이에요. 마을 사람 누구나 읽을 수 있어요.', '친구 덕분에 집 없는 강아지와 고양이에게 포근한 집이 생겼어요.', '친구가 연 잔치예요! 함께 나누어 먹으니 더 맛있어요.', '친구가 놀이터에 보탠 새 기구예요. 모두가 차례를 지키며 함께 타요.',
      '등불을 켜고 텐트에 누웠어요. 풀벌레 소리가 들려요.', '텐트를 치고 쉬어요. 나뭇잎 사이로 햇살이 반짝여요.', '구명조끼를 입고 배에 올랐어요. 물결이 찰랑찰랑, 물고기가 배 밑을 지나가요.', '여기에는 놓을 수 없어요. 조금 옮겨서 다시 해 봐요.', '값이 착하네요! 하나 더 살게요.', '알맞은 값이네요.', '조금 비싸지만 물건이 좋아 보여요.');
    return out.filter(Boolean);
  }
  const eul0 = (w) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0 ? '을' : '를'); };
  function init(ctx) {
    C = ctx;
    C.pic2 = (c) => (c.ep ? `<img class="vl-art" src="${C.esrc(c.ep)}" alt="" loading="lazy" draggable="false">` : C.pic(c.art, c.icon));
  }
  function leave() { riding = false; serve = null; }

  window.Street = { init, area, patchArea, streetEnts, ents, arrived, chips, chipTap, mapSpots, parentHtml, lines, leave, has, canK, castMax, penBonus, plotsExtra, speedK, isRiding, cartLoad, totals, CATALOG, SHOPS, TYPES, MULT, STALL_PRICE, PLOT_PRICE, LESSON, BOOKS,
    _sh: () => sh(), _stall: () => stall(), _open: stallOpen, _shop: shopSheet, _guests: () => guests(), _serve: () => serve, _unit: unitCost, _price: (id) => sellPrice(C.item(id)), _place: placeSheet };
})();
