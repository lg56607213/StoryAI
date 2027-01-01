/* 큰 숲(숲길) — 숲 문에서 오솔길 · 계곡과 통나무 다리 · 캠핑장을 지나 전망대까지 걸어 올라간다.
   힘(체력)도 실패도 없다. 올라갈수록 나무와 땅, 만나는 동물이 달라지고, 꼭대기에서는 우리 마을이 내려다보인다.

   · 줍고 따기: 버섯(먹는 버섯 · 독버섯 · 모르는 버섯) · 열매(산딸기 · 밤 · 도토리 · 잣) · 나물 · 다슬기. 철마다 나는 것이 다르다.
     딴 것은 바구니(t.carry) → 창고 → 시장 · 공방 · 우리 집 부엌으로 이어진다.
   · 살펴보기: 발자국을 조용히 따라가 동물 보기 · 둥지 · 가재 · 나이테 세기 · 잎 맞추기 · 별자리.
   · 가꾸기: 어린 나무 심기(날이 지나면 자란다 — 오지 않아도 시들지 않는다) · 쓰레기 줍기.
   · 숲 약속(SAFE): 틀려도 벌이 없다. 숲 지킴이 아저씨가 까닭을 알려 주고 다시 고른다. 처음에 바로 맞힌 것(스스로)을 따로 센다.
   저장: T().fr = { day:{d,..오늘 한 것}, know:{버섯·열매 이름을 배운 것}, dex:{찾은 것:번}, seen:{동물:번}, safe:{약속:[스스로,도움]}, trees:[심은 나무], n:{횟수} }
   village.js 가 init(도우미)을 넘겨 주고 ents()/area() 를 불러 쓴다. 고정 대사는 lines() 로 녹음 목록에 들어간다. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const WD = window.WorldData;
  let C = null;
  const AW = 2200, AH = 4300;
  const byId = (list, id) => list.find((x) => x.id === id);
  const ALLS = ['spring', 'summer', 'fall', 'winter'], SNAME = { spring: '봄', summer: '여름', fall: '가을', winter: '겨울' };

  // ── 길과 계곡 ──
  const TRAIL = [[1100, 4300], [1100, 3950], [600, 3650], [1300, 3350], [1700, 3050], [1700, 2650], [1100, 2650], [600, 2650], [500, 2300], [900, 2050], [800, 1700], [1300, 1450], [1600, 1150], [1100, 850], [1100, 560]];
  const SIDE = [[600, 3650], [650, 3250], [650, 2950], [600, 2650]]; // 징검다리로 건너는 샛길
  const STREAM = { pts: [[1760, 1960], [1300, 2250], [1100, 2500], [1100, 2800], [900, 3050], [400, 3150], [0, 3200]], w: 190 };
  const BRIDGE = [1100, 2650], STONES = [650, 3100];
  const ZONES = [{ id: 'path', name: '오솔길', icon: '🌳', y0: 3300, y1: AH, at: [980, 3890] }, { id: 'valley', name: '계곡', icon: '🏞️', y0: 2000, y1: 3300, at: [1830, 3040] }, { id: 'camp', name: '캠핑장', icon: '⛺', y0: 1100, y1: 2000, at: [1010, 1990] }, { id: 'top', name: '전망대', icon: '🔭', y0: 0, y1: 1100, at: [1240, 900] }];
  const segD = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)); return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
  const lineD = (pts, x, y) => Math.min(...pts.slice(1).map((b, i) => segD(x, y, pts[i][0], pts[i][1], b[0], b[1])));

  // ── 숲에서 나는 것 ── eat: 먹는 것 · unknown: 아무도 이름을 모르는 것(늘 여쭤본다) · seasons: 나는 철
  const MUSH = [
    { id: 'mu_pyogo', name: '표고버섯', icon: '🍄', eat: 1, price: 6, seasons: ['spring', 'fall'], tip: '갓이 갈색이고 거북 등처럼 갈라져 있어요. 참나무에서 자라는 먹는 버섯이에요.' },
    { id: 'mu_songi', name: '송이버섯', icon: '🍄', eat: 1, price: 8, seasons: ['fall'], tip: '소나무 아래에서 자라요. 솔 향기가 나는 귀한 먹는 버섯이에요.' },
    { id: 'mu_neutari', name: '느타리버섯', icon: '🍄', eat: 1, price: 5, seasons: ['spring', 'fall', 'winter'], tip: '나무에 부채처럼 겹겹이 붙어 자라는 먹는 버섯이에요.' },
    { id: 'mu_fly', name: '광대버섯', icon: '🍄', eat: 0, seasons: ['summer', 'fall'], tip: '빨간 갓에 하얀 점이 있어요. 예쁘지만 독이 있는 버섯이에요.' },
    { id: 'mu_white', name: '흰알광대버섯', icon: '🍄', eat: 0, seasons: ['summer', 'fall', 'spring'], tip: '하얗고 깨끗해 보여도 아주 센 독이 있는 버섯이에요.' },
    { id: 'mu_glow', name: '노란 독버섯', icon: '🍄', eat: 0, seasons: ALLS, tip: '빛깔이 고와도 독이 있는 버섯이에요.' },
    { id: 'mu_odd', name: '이름 모를 버섯', icon: '🍄', unknown: 1, seasons: ALLS, tip: '아저씨도 처음 보는 버섯이에요. 모르는 버섯은 만지지도 먹지도 않아요.' },
  ];
  const NUTS = [
    { id: 'nu_sanddalgi', name: '산딸기', icon: '🍓', eat: 1, price: 3, seasons: ['summer'], tip: '여름 숲에서 빨갛게 익는 새콤달콤한 열매예요.' },
    { id: 'nu_bam', name: '밤', icon: '🌰', eat: 1, price: 4, seasons: ['fall'], tip: '가시 돋친 밤송이 안에 들어 있어요. 가을에 익어요.' },
    { id: 'nu_dotori', name: '도토리', icon: '🌰', eat: 1, price: 2, seasons: ['fall', 'winter'], tip: '참나무의 열매예요. 다람쥐가 가장 좋아해요.' },
    { id: 'nu_jat', name: '잣', icon: '🌰', eat: 1, price: 4, seasons: ['fall', 'winter'], tip: '잣나무 솔방울 안에 든 고소한 씨앗이에요.' },
    { id: 'nu_odd', name: '이름 모를 열매', icon: '🫐', unknown: 1, seasons: ALLS, tip: '까맣게 익어 맛있어 보여도, 모르는 열매는 먹지 않아요.' },
  ];
  const HERBS = [
    { id: 'na_ssuk', name: '쑥', icon: '🌿', eat: 1, price: 3, seasons: ['spring'], tip: '봄에 돋는 향긋한 나물이에요. 떡에도 넣어요.' },
    { id: 'na_naengi', name: '냉이', icon: '🌿', eat: 1, price: 3, seasons: ['spring', 'winter'], tip: '추위를 이기고 가장 먼저 돋는 나물이에요.' },
    { id: 'na_gosari', name: '고사리', icon: '🌿', eat: 1, price: 4, seasons: ['spring', 'summer'], tip: '끝이 돌돌 말린 나물이에요. 꼭 삶아서 먹어요.' },
    { id: 'na_dallae', name: '달래', icon: '🌿', eat: 1, price: 3, seasons: ['spring'], tip: '작은 알뿌리가 달린 매콤한 봄나물이에요.' },
  ];
  const WATER = [
    { id: 'st_dasulgi', name: '다슬기', icon: '🐌', eat: 1, price: 3, seasons: ['spring', 'summer', 'fall'], tip: '맑은 계곡 돌에 붙어 사는 작은 고둥이에요.' },
    { id: 'st_gajae', name: '가재', icon: '🦞', seasons: ['spring', 'summer', 'fall'], tip: '아주 맑은 물에만 사는 가재예요. 보고 나서 돌을 제자리에 덮어 줘요.' },
    { id: 'st_fish', name: '버들치', icon: '🐟', art: 'item_fish_minnow', seasons: ALLS, tip: '맑은 계곡에 사는 작은 물고기예요. 돌 틈으로 재빠르게 숨어요.' },
  ];
  const TREES = [
    { id: 'oak', name: '참나무', art: 'tr_oak', leaf: 'item_lf_oak', at: [380, 3780], h: 330, tip: '도토리가 열리는 나무예요. 잎 가장자리가 물결 같아요.' },
    { id: 'maple', name: '단풍나무', art: 'tr_maple', leaf: 'item_lf_maple', at: [1960, 2760], h: 320, tip: '가을이면 손바닥 같은 잎이 빨갛게 물들어요.' },
    { id: 'ginkgo', name: '은행나무', art: 'tr_ginkgo', leaf: 'item_lf_ginkgo', at: [300, 2150], h: 340, tip: '부채 같은 잎이 가을에 노랗게 물들어요.' },
    { id: 'pine', name: '소나무', art: 'tr_pine', leaf: 'item_lf_pine', at: [1900, 1300], h: 330, tip: '바늘 같은 잎이 겨울에도 푸른 나무예요.' },
  ];
  const ANIMALS = [
    { id: 'squirrel', name: '다람쥐', art: 'fo_squirrel', icon: '🐿️', h: 80, track: [840, 3900], at: [520, 4010], foot: 'small', mark: '작은 발자국', rule: 'share', say: '다람쥐가 볼에 도토리를 가득 넣고 있어요. 겨울에 먹으려고 땅에 묻어 둬요.' },
    { id: 'deer', name: '사슴', art: 'fo_deer', icon: '🦌', h: 150, track: [1520, 2420], at: [1900, 2150], foot: 'hoof', mark: '두 갈래 발굽 자국', rule: 'quiet', say: '사슴이 계곡에 물을 마시러 왔어요. 귀를 쫑긋 세우고 있어요.' },
    { id: 'woodpecker', name: '딱따구리', art: 'fo_woodpecker', icon: '🐦', h: 110, track: [1620, 1620], at: [1880, 1560], foot: 'sound', mark: '딱딱딱 쪼는 소리', rule: 'quiet', say: '딱딱딱! 딱따구리가 부리로 나무를 쪼아 벌레를 찾아요.' },
    { id: 'owl', name: '부엉이', art: 'fo_owl', icon: '🦉', h: 110, track: [560, 1400], at: [300, 1460], foot: 'feather', mark: '떨어진 깃털', rule: 'feed', say: '부엉이는 낮에는 나무에서 졸고, 밤이 되면 일어나요.' },
    { id: 'rabbit', name: '산토끼', art: 'fo_rabbit', icon: '🐇', h: 84, track: [800, 980], at: [520, 780], foot: 'hop', mark: '깡충깡충 발자국', rule: 'feed', say: '산토끼가 풀을 뜯고 있어요. 긴 귀로 작은 소리도 들어요.' },
  ];
  const STARS = [ // 별자리: 점(0~1)과 잇는 차례
    { id: 'dipper', name: '북두칠성', pts: [[0.12, 0.3], [0.27, 0.24], [0.4, 0.3], [0.52, 0.4], [0.55, 0.6], [0.74, 0.66], [0.8, 0.44]], close: 3, say: '국자처럼 생긴 일곱 별, 북두칠성이에요. 북쪽을 알려 줘요.' },
    { id: 'cassio', name: '카시오페이아', pts: [[0.14, 0.34], [0.3, 0.62], [0.48, 0.4], [0.66, 0.66], [0.84, 0.36]], say: '더블유 글자처럼 생긴 카시오페이아예요.' },
    { id: 'orion', name: '오리온', pts: [[0.3, 0.16], [0.66, 0.2], [0.56, 0.48], [0.48, 0.5], [0.4, 0.52], [0.28, 0.84], [0.7, 0.8]], say: '가운데 별 세 개가 나란한 사냥꾼 오리온이에요. 겨울 밤하늘에서 잘 보여요.' },
  ];
  const GOODS = MUSH.concat(NUTS, HERBS, WATER).filter((x) => x.price).map((x) => ({ id: x.id, name: x.name, icon: x.icon, art: `item_${x.id}`, price: x.price, forest: 1 }));
  const FOUND = MUSH.concat(NUTS, HERBS, WATER);
  const artOf = (x) => x.art || `item_${x.id}`;
  const item = (id) => { const x = byId(FOUND, id); return x ? Object.assign({}, x, { art: artOf(x) }) : null; };

  // ── 숲 약속 ── g = 보호자가 고른 교육 목표에 닿는 갈래. ok = 바른 쪽, no = 다시 생각할 쪽
  const SAFE = [
    { id: 'trail', name: '길로만 다니기', icon: '🥾', g: 'habit', q: '풀숲 사이로 지름길이 보여요. 어떻게 할까요?', ok: ['🥾', '정해진 길로만 가요'], no: ['🌿', '풀숲으로 들어가요'], why: '길 밖에는 미끄러운 곳과 가시가 있어요. 풀과 작은 동물도 밟혀요. 숲에서는 정해진 길로만 다녀요.' },
    { id: 'hive', name: '벌집에서 물러서기', icon: '🐝', g: 'habit', q: '나무에 벌집이 있어요. 어떻게 할까요?', ok: ['🚶', '조용히 뒤로 물러나요'], no: ['🖐️', '손을 휘저어 쫓아요'], why: '손을 휘저으면 벌이 놀라서 쏘아요. 벌집을 보면 소리 내지 않고 천천히 뒤로 물러나요.' },
    { id: 'snake', name: '뱀을 보면 멈추기', icon: '🐍', g: 'habit', q: '바위 위에 뱀이 있어요. 어떻게 할까요?', ok: ['🛑', '멈추고 천천히 물러나요'], no: ['🪵', '막대기로 건드려요'], why: '뱀은 건드리면 놀라서 물 수 있어요. 멈추고, 천천히 물러나서 어른에게 알려요.' },
    { id: 'lost', name: '길을 잃으면 멈추기', icon: '🌫️', g: 'habit', q: '안개가 껴서 길이 안 보여요. 길을 잃은 것 같아요. 어떻게 할까요?', ok: ['📣', '그 자리에 멈춰 크게 불러요'], no: ['🏃', '혼자 이리저리 뛰어가요'], why: '돌아다니면 더 멀어져서 찾기 어려워요. 길을 잃으면 그 자리에 멈추고 큰 소리로 불러요. 어른이 찾으러 와요.' },
    { id: 'berry', name: '모르는 열매 먹지 않기', icon: '🫐', g: 'habit', q: '처음 보는 까만 열매가 있어요. 어떻게 할까요?', ok: ['🙅', '먹지 않고 아저씨께 여쭤봐요'], no: ['😋', '맛있어 보이니까 먹어 봐요'], why: '숲에는 먹으면 배가 아픈 열매가 있어요. 모르는 열매는 입에 넣지 않고 어른에게 먼저 여쭤봐요.' },
    { id: 'mush', name: '모르는 버섯 만지지 않기', icon: '🍄', g: 'habit', q: '처음 보는 버섯이에요. 어떻게 할까요?', ok: ['🧑‍🌾', '만지지 않고 아저씨께 여쭤봐요'], no: ['🧺', '바구니에 얼른 담아요'], why: '먹는 버섯과 독버섯은 아주 비슷하게 생겼어요. 모르는 버섯은 만지지 않고 숲 지킴이 아저씨께 여쭤봐요.' },
    { id: 'poison', name: '독버섯 지나치기', icon: '☠️', g: 'habit', q: '독이 있다고 배운 버섯이에요. 어떻게 할까요?', ok: ['👀', '눈으로만 보고 지나가요'], no: ['🧺', '예쁘니까 따 가요'], why: '독버섯은 만지기만 해도 손에 독이 묻을 수 있어요. 눈으로만 보고 지나가요.' },
    { id: 'raw', name: '익혀 먹기', icon: '🍳', g: 'habit', q: '먹는 버섯을 찾았어요. 어떻게 할까요?', ok: ['🧺', '바구니에 담아 집에서 익혀 먹어요'], no: ['👅', '그 자리에서 바로 먹어요'], why: '숲에서 난 것은 씻고 익혀야 배가 아프지 않아요. 바구니에 담아 가서 어른과 요리해요.' },
    { id: 'weather', name: '날씨가 나쁘면 내려오기', icon: '⛈️', g: 'habit', q: '먹구름이 몰려오고 천둥소리가 나요. 어떻게 할까요?', ok: ['⬇️', '길을 따라 내려가요'], no: ['🌳', '큰 나무 밑에 숨어요'], why: '번개는 높은 나무에 떨어지기 쉬워요. 날씨가 나빠지면 큰 나무 밑에 서지 않고 길을 따라 내려가요.' },
    { id: 'fire', name: '불은 어른과 함께', icon: '🔥', g: 'habit', q: '모닥불을 피우고 싶어요. 어떻게 할까요?', ok: ['🧑‍🌾', '아저씨와 함께 피워요'], no: ['🔥', '혼자서 불을 붙여요'], why: '불은 순식간에 숲으로 번져요. 불은 꼭 어른과 함께, 정해진 화덕에서만 피워요.' },
    { id: 'fireout', name: '불씨까지 끄기', icon: '🪣', g: 'habit', q: '모닥불 놀이를 마쳤어요. 어떻게 할까요?', ok: ['🪣', '물을 부어 불씨까지 꺼요'], no: ['🚶', '불이 작아졌으니 그냥 가요'], why: '작은 불씨도 바람이 불면 다시 살아나요. 물을 붓고 연기가 안 날 때까지 꺼요.' },
    { id: 'water', name: '물가에서는 천천히', icon: '💧', g: 'habit', q: '계곡물에 왔어요. 어떻게 할까요?', ok: ['🤝', '어른과 얕은 곳에서 천천히'], no: ['🏃', '물속으로 뛰어 들어가요'], why: '계곡 돌은 이끼가 껴서 미끄럽고, 깊은 곳은 물살이 세요. 어른과 함께 얕은 곳에서 천천히 다녀요.' },
    { id: 'feed', name: '동물에게 먹이 주지 않기', icon: '🥕', g: 'nature', q: '숲속 동물을 만났어요. 과자를 줄까요?', ok: ['👀', '주지 않고 멀리서 봐요'], no: ['🍪', '과자를 나눠 줘요'], why: '사람이 먹는 것은 동물의 배를 아프게 해요. 스스로 먹이 찾는 법도 잊어버려요. 먹이는 주지 않아요.' },
    { id: 'quiet', name: '조용히 지켜보기', icon: '🤫', g: 'nature', q: '숲속 동물을 만났어요. 어떻게 할까요?', ok: ['🤫', '멀리서 조용히 지켜봐요'], no: ['🏃', '가까이 뛰어가요'], why: '뛰어가거나 큰 소리를 내면 동물이 놀라 달아나요. 멀리서 조용히 지켜보면 오래 볼 수 있어요.' },
    { id: 'nest', name: '둥지 만지지 않기', icon: '🪺', g: 'nature', q: '나뭇가지에 알이 든 둥지가 있어요. 어떻게 할까요?', ok: ['👀', '눈으로만 봐요'], no: ['🖐️', '알을 꺼내 만져 봐요'], why: '사람 냄새가 묻으면 어미 새가 둥지를 떠날 수 있어요. 둥지와 알은 눈으로만 봐요.' },
    { id: 'share', name: '다람쥐 몫 남기기', icon: '🐿️', g: 'share', q: '열매가 많이 떨어져 있어요. 얼마나 주울까요?', ok: ['🐿️', '다람쥐 몫을 남기고 조금만'], no: ['🧺', '하나도 남김없이 모두'], why: '열매는 숲속 동물들의 겨울 밥이에요. 다람쥐 몫을 남겨 두고 먹을 만큼만 주워요.' },
    { id: 'litter', name: '쓰레기 되가져가기', icon: '🚮', g: 'nature', q: '숲길에 쓰레기가 떨어져 있어요. 어떻게 할까요?', ok: ['🛍️', '주워서 쓰레기통에 넣어요'], no: ['🙈', '내 것이 아니니 지나가요'], why: '쓰레기는 썩지 않고 동물이 먹으면 아파요. 숲에서는 쓰레기를 되가져가요.' },
    { id: 'rock', name: '돌 제자리에 두기', icon: '🪨', g: 'nature', q: '가재를 보려고 돌을 들췄어요. 다 보고 나면 어떻게 할까요?', ok: ['🪨', '돌을 제자리에 살며시 덮어요'], no: ['🦞', '가재를 집에 데려가요'], why: '돌 밑은 가재의 집이에요. 가재는 맑은 계곡에서만 살 수 있어요. 보고 나면 돌을 제자리에 덮어 줘요.' },
  ];
  const SAFEQ = {}; SAFE.forEach((s) => { SAFEQ[s.id] = s; });
  const BADGES = [[0, '🌱', '숲 새싹'], [5, '🌿', '숲 친구'], [10, '🌲', '숲 지킴이'], [SAFE.length, '🏅', '으뜸 숲 지킴이']];
  const badgeOf = (n) => BADGES.filter((b) => n >= b[0]).pop();
  const SUMMIT_STARS = 5; // 하루 한 번, 전망대까지 오른 날

  const SAYF = {
    who: '숲 지킴이 아저씨',
    enter: '숲길에 왔어요! 길을 따라 전망대까지 올라가 봐요. 힘들면 언제든 쉬어도 돼요.',
    ranger: '어서 와요, 친구! 숲에서는 길로만 다니고, 모르는 것은 아저씨에게 물어봐요.',
    rangerRain: '오늘은 비가 와서 길이 미끄러워요. 천천히 걸어요.',
    good: '맞아요! 숲을 잘 아는 친구네요.',
    board: '지금 숲에서 만날 수 있는 것이에요.',
    askMush: '아저씨, 이 버섯은 뭐예요?', askNut: '아저씨, 이 열매는 뭐예요?',
    learned: '이제 이름을 알았어요. 도감에 실었어요.',
    oddMush: '아저씨도 처음 보는 버섯이에요. 모르는 버섯은 만지지도 먹지도 않아요.',
    oddNut: '까맣게 익어 맛있어 보여도, 모르는 열매는 먹지 않아요.',
    picked: '바구니에 담았어요.', left: '눈으로만 보고 지나갔어요. 잘했어요!',
    nutTake: '다람쥐 몫을 남기고 주웠어요.',
    herb: '뿌리는 남기고 먹을 만큼만 캤어요.',
    season: '지금은 철이 아니에요.',
    track: '발자국이 있어요. 조용히 따라가 봐요.', trackSound: '딱딱딱 소리가 나요. 조용히 따라가 봐요.', trackFeather: '깃털이 떨어져 있어요. 조용히 따라가 봐요.',
    watched: '조용히 지켜보았어요. 도감에 그려 넣었어요.',
    nest: '어미 새가 알을 품으러 곧 돌아올 거예요.',
    stones: '징검다리예요. 하나씩 세면서 천천히 건너요.', stonesDone: '징검다리를 건넜어요!',
    bridge: '통나무 다리예요. 난간을 잡고 천천히 건너요.',
    fish: '돌 틈에서 작은 물고기가 재빠르게 지나갔어요. 돌을 제자리에 덮어 줘요.', rockWinter: '겨울에는 가재가 돌 밑 깊이 숨어 겨울잠을 자요. 봄에 다시 만나요.',
    gajae: '가재가 집게발을 들고 인사해요. 돌을 제자리에 덮어 주었어요.',
    dasulgi: '다슬기를 조금만 주웠어요.',
    skip: '납작한 돌을 골라 물 위로 던져요.', skipDone: '번 튀었어요!',
    rings: '나이테를 세어 봐요. 나이테 하나가 한 살이에요.', ringsDone: '맞아요! 나무의 나이를 알아냈어요.',
    leafAsk: '이 잎은 어느 나무의 잎일까요?', leafDone: '맞아요! 잎과 나무를 짝지었어요.',
    plant: '어린 나무를 심었어요. 날이 지나면 조금씩 자라요.', planted: '어린 나무가 자라고 있어요.', grown: '심은 나무가 다 자랐어요! 숲이 더 푸르러졌어요.', watered: '어린 나무에 물을 주었어요.',
    litter: '쓰레기를 주웠어요. 쓰레기통에 넣어요.', bin: '쓰레기를 쓰레기통에 넣었어요. 숲이 깨끗해졌어요!', binNone: '쓰레기통이에요. 숲길에서 쓰레기를 보면 주워 와요.',
    tent1: '바닥을 평평하게 고르고 텐트를 펴요.', tent2: '기둥을 세워요.', tent3: '줄을 당겨 말뚝에 단단히 묶어요.', tentDone: '텐트를 다 쳤어요! 들어가서 쉬어 봐요.', tentRest: '텐트 안은 아늑해요. 바람 소리와 새소리가 들려요.',
    fireOn: '아저씨가 불을 붙였어요. 불에서 한 걸음 떨어져 앉아요.', fireWarm: '모닥불이 따뜻해요. 불에서 한 걸음 떨어져 앉아 있어요.', fireOut: '치익! 물을 부어 불씨까지 다 껐어요.', fireNone: '물통이에요. 모닥불을 끌 때 써요.',
    starsAsk: '밤하늘의 별을 차례대로 눌러 이어 봐요.', starsDone: '별자리를 찾았어요!', starsMuseum: '우주 모험에서 만난 별들도 저 하늘에 있어요.',
    top: '전망대에 올랐어요! 우리 마을이 한눈에 내려다보여요.', yaho: '야호!', echo: '야호 하고 메아리가 돌아왔어요.', topStars: '전망대까지 올라서 별 다섯 개를 받았어요!',
    stamp: '숲길 도장을 찍었어요!', stampAll: '도장 네 개를 모두 모았어요! 오늘 숲길을 끝까지 올랐어요.',
    lostFound: '삐익! 호루라기 소리를 듣고 아저씨가 찾아왔어요. 멈춰서 불러 주어서 금방 찾았어요.',
    hiveOk: '조용히 물러났어요. 벌들도 놀라지 않았어요.', snakeOk: '천천히 물러나서 아저씨께 알렸어요.', trailOk: '정해진 길로 가요. 풀과 작은 동물도 지켰어요.', weatherOk: '날이 갤 때까지 길을 따라 내려가 있어요.',
    spring: '옹달샘이에요. 계곡물이 여기서 시작돼요.',
    lockTrail: '숲길은 숲에 오면 오를 수 있어요.',
  };
  const TRACK_SAY = { small: SAYF.track, hoof: SAYF.track, hop: SAYF.track, sound: SAYF.trackSound, feather: SAYF.trackFeather };

  // ── 자리 ──
  const SPOT = {
    mush: [[820, 3800], [420, 3520], [1010, 3200], [1480, 3520], [1900, 2920], [1480, 2560], [330, 2480], [720, 2200], [1150, 1880], [480, 1540], [1520, 1660], [1780, 1380]],
    nut: [[300, 3960], [1540, 3820], [1820, 3480], [300, 2720], [1900, 2330], [300, 1900], [1800, 1760], [430, 1250]],
    herb: [[1460, 4020], [300, 3320], [1990, 3230], [240, 2420], [1260, 2060], [1960, 1500]],
    litter: [[1230, 3880], [770, 3540], [1560, 3140], [1570, 2750], [770, 2560], [650, 2170], [1080, 1540], [1470, 1070]],
    rock: [[1245, 2740], [800, 3210]],
    sap: [[1440, 1790], [1600, 1860], [1760, 1780]],
  };
  const P = { ranger: [1290, 4070], board: [900, 4080], gate: [1100, 4190], rings: [1190, 3570], hive: [1740, 3700], snake: [1930, 2500], short: [1430, 2940], fog: [1450, 1340], cloud: [760, 700], oddnut: [1560, 3600],
    skip: [960, 2790], spring: [1800, 1930], tent: [560, 1650], fire: [860, 1770], bucket: [990, 1810], mat: [700, 1890], ranger2: [1010, 1690], bin: [1100, 1600], bin2: [1310, 4190], nest: [1400, 1590], deck: [1100, 470], bench: [1420, 640] };

  // ── 저장 ──
  function fr() {
    const t = C.T();
    if (!t.fr) t.fr = {};
    const f = t.fr;
    ['know', 'dex', 'seen', 'safe', 'n', 'sky', 'leaf'].forEach((k) => { if (!f[k] || typeof f[k] !== 'object') f[k] = {}; });
    if (!Array.isArray(f.trees)) f.trees = [];
    if (!f.day || f.day.d !== C.today()) f.day = { d: C.today(), got: {}, st: {}, trash: 0, bin: 0 };
    ['got', 'st'].forEach((k) => { if (!f.day[k]) f.day[k] = {}; });
    return f;
  }
  const sn = () => C.season();
  const inSeason = (x) => x.seasons.includes(sn());
  const count = (k, n) => { const f = fr(); f.n[k] = (f.n[k] || 0) + (n || 1); };
  const solo = () => SAFE.filter((s) => (fr().safe[s.id] || [0])[0] > 0).length;
  const pick = (list, n, salt) => { const h = C.hash(`fr|${salt}|${C.today()}`), out = []; for (let i = 0; out.length < Math.min(n, list.length) && i < list.length * 3; i++) { const v = list[(h + i * 7) % list.length]; if (!out.includes(v)) out.push(v); } return out; };
  const dayPick = (kind, list, n) => pick(list.map((x, i) => i), n, kind);
  let showAll = false; // 시험용: 모든 위험·동물을 한꺼번에 세운다
  const hazards = () => (showAll ? ['hive', 'snake', 'short', 'fog', 'cloud'] : pick(['hive', 'snake', 'short', 'fog'], 2, 'hz').concat(C.rain() || C.hash(`cl|${C.today()}`) % 4 === 0 ? ['cloud'] : []));
  const animalsToday = () => (showAll ? ANIMALS : pick(ANIMALS, 3, 'ani'));

  // ── 땅 ──
  let deco = null;
  function rng(seed) { return function () { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function streamBlocks() {
    const out = [], p = STREAM.pts, hw = STREAM.w / 2 - 22;
    for (let i = 0; i < p.length - 1; i++) {
      const L = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
      for (let d = 0; d <= L; d += 34) {
        const x = p[i][0] + ((p[i + 1][0] - p[i][0]) * d) / L, y = p[i][1] + ((p[i + 1][1] - p[i][1]) * d) / L;
        if (Math.abs(y - BRIDGE[1]) < 78 && Math.abs(x - BRIDGE[0]) < 140) continue;
        if (Math.abs(x - STONES[0]) < 66) continue;
        out.push([x - hw, y - hw, x + hw, y + hw]);
      }
    }
    return out;
  }
  function sprinkle() {
    const R = rng(7741), out = [], keep = [];
    Object.keys(SPOT).forEach((k) => SPOT[k].forEach((p) => keep.push(p)));
    Object.keys(P).forEach((k) => keep.push(P[k]));
    TREES.forEach((t) => keep.push(t.at)); ANIMALS.forEach((a) => { keep.push(a.track); keep.push(a.at); }); ZONES.forEach((z) => keep.push(z.at));
    const ground = (x, y, pad) => lineD(TRAIL, x, y) > 78 + pad && lineD(SIDE, x, y) > 66 + pad && lineD(STREAM.pts, x, y) > STREAM.w / 2 + 40 + pad
      && !keep.some((k) => Math.hypot(k[0] - x, k[1] - y) < 100 + pad) && !(x > 330 && x < 1230 && y > 1500 && y < 1960) && !(x > 780 && x < 1420 && y < 700);
    const free = (x, y, pad, tall) => { if (!ground(x, y, pad)) return false; if (tall) for (const dx of [-90, 0, 90]) for (const dy of [70, 150, 230]) if (!ground(x + dx, y - dy, 0)) return false; return !out.some((o) => Math.hypot(o.x - x, o.y - y) < 84 + pad * 0.5); };
    const K = { tree_a: [WD.EP('prop_tree_a'), 270, 26], tree_b: [WD.EP('prop_tree_b'), 300, 24], tree_c: [WD.EP('prop_tree_c'), 260, 26], oak: [WD.V('tr_oak'), 300, 26], maple: [WD.V('tr_maple'), 290, 24], ginkgo: [WD.V('tr_ginkgo'), 310, 22], pine: [WD.V('tr_pine'), 310, 22],
      bush: [WD.EP('prop_bush'), 86, 30], berry: [WD.EP('prop_bush_berry'), 84, 28], rock: [WD.EP('prop_rock'), 66, 28], stump: [WD.EP('prop_stump'), 58, 26], flowers: [WD.EP('prop_flowers'), 52, 0], mushroom: [WD.EP('prop_mushroom'), 46, 0], log: [WD.EP('prop_log'), 56, 26] };
    const band = (y0, y1, list) => list.forEach(([kind, n]) => {
      const k = K[kind], tall = k[1] > 200, pad = tall ? 60 : 30;
      for (let i = 0, tries = 0; i < n && tries < n * 50; tries++) {
        const x = 70 + R() * (AW - 140), y = y0 + 30 + R() * (y1 - y0 - 40);
        if (!free(x, y, pad, tall)) continue;
        out.push({ x: Math.round(x), y: Math.round(y), h: Math.round(k[1] * (0.88 + R() * 0.26)), src: k[0], col: k[2] ? { r: k[2] } : null, face: R() < 0.5 ? -1 : 1, deco: 1 }); i++;
      }
    });
    band(3300, AH - 40, [['tree_a', 9], ['tree_b', 8], ['oak', 9], ['tree_c', 5], ['bush', 10], ['berry', 5], ['flowers', 16], ['mushroom', 6], ['stump', 3], ['log', 3]]);
    band(2000, 3300, [['maple', 9], ['tree_b', 8], ['ginkgo', 5], ['oak', 4], ['bush', 9], ['rock', 14], ['flowers', 10], ['log', 4], ['mushroom', 5]]);
    band(1100, 2000, [['pine', 12], ['tree_c', 7], ['ginkgo', 3], ['bush', 6], ['rock', 8], ['stump', 5], ['log', 4], ['mushroom', 4]]);
    band(340, 1100, [['pine', 6], ['rock', 16], ['bush', 7], ['flowers', 12]]);
    return out;
  }
  /** 높이에 따라 달라지는 땅빛, 꼭대기 너머로 보이는 하늘과 우리 마을 */
  function extra(x, x0, y0, x1, y1) {
    const bands = [[2000, 3300, 'rgba(40,120,90,.16)'], [1100, 2000, 'rgba(150,120,70,.16)'], [300, 1100, 'rgba(190,190,180,.34)']];
    bands.forEach(([a, b, col]) => { if (b < y0 || a > y1) return; const g = x.createLinearGradient(0, a, 0, b); g.addColorStop(0, col); g.addColorStop(0.82, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(x0, Math.max(a, y0), x1 - x0, Math.min(b, y1) - Math.max(a, y0)); });
    if (y0 < 1100) { // 꼭대기 돌밭
      const R = rng(99);
      for (let i = 0; i < 150; i++) { const px = R() * AW, py = 320 + R() * 760, r = 6 + R() * 16; if (px + r < x0 || px - r > x1 || py + r < y0 || py - r > y1) continue; x.fillStyle = 'rgba(150,150,140,.35)'; x.beginPath(); x.ellipse(px, py, r * 1.4, r * 0.7, 0, 0, 7); x.fill(); }
    }
    if (y0 < 330) { // 벼랑 너머: 하늘, 먼 산, 내려다보이는 마을
      const g = x.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, '#9fd4f5'); g.addColorStop(1, '#e9f7ff'); x.fillStyle = g; x.fillRect(x0, 0, x1 - x0, 300);
      x.fillStyle = '#a9d6b0'; for (let i = 0; i < 7; i++) { x.beginPath(); x.ellipse(i * 380 + 60, 250, 300, 110 + (i % 3) * 30, 0, 0, 7); x.fill(); }
      x.fillStyle = '#8fcb8a'; x.fillRect(x0, 215, x1 - x0, 90);
      x.strokeStyle = '#e6cc98'; x.lineWidth = 10; x.beginPath(); x.moveTo(300, 290); x.quadraticCurveTo(900, 230, 1900, 280); x.stroke();
      const roof = C && window.HomeLife ? ((byId(window.HomeLife.EXT.roof.list, (C.T().home && C.T().home.ext && C.T().home.ext.roof) || '') || {}).c || null) : null;
      const house = (hx, hy, s, rc, mine) => { x.fillStyle = '#fff6e0'; x.fillRect(hx - 13 * s, hy - 16 * s, 26 * s, 16 * s); x.fillStyle = rc; x.beginPath(); x.moveTo(hx - 18 * s, hy - 15 * s); x.lineTo(hx, hy - 31 * s); x.lineTo(hx + 18 * s, hy - 15 * s); x.closePath(); x.fill(); if (mine) { x.fillStyle = '#ff6b6b'; x.fillRect(hx - 1, hy - 46 * s, 2, 16 * s); x.beginPath(); x.moveTo(hx + 1, hy - 46 * s); x.lineTo(hx + 12 * s, hy - 41 * s); x.lineTo(hx + 1, hy - 36 * s); x.fill(); } };
      [[520, 262, 1, '#c96a4a'], [660, 250, 0.9, '#7a8fb8'], [800, 268, 1.1, '#c9a24a'], [1250, 246, 0.9, '#b86a6a'], [1420, 262, 1, '#6f9a6a'], [1600, 252, 0.9, '#c96a4a'], [1760, 270, 1, '#8a7ab8']].forEach((h) => house(h[0], h[1], h[2], h[3]));
      house(1040, 268, 1.5, roof ? `rgb(${roof})` : '#4a4a58', 1);
      x.fillStyle = '#8d8a7c'; x.fillRect(x0, 296, x1 - x0, 22); x.fillStyle = '#a9a595'; for (let i = 0; i < 60; i++) { x.beginPath(); x.ellipse(i * 38 + 10, 300, 24, 12, 0, 0, 7); x.fill(); }
    }
  }
  function area(st) {
    const a = {
      id: 'trail', rev: `${st.season || ''}${C && C.T().home && C.T().home.ext ? C.T().home.ext.roof || '' : ''}`, name: '숲길', w: AW, h: AH, walk: [50, 340, AW - 50, AH - 30],
      ground: { base: WD.seasonal('forest', st.season), extra, rivers: [STREAM], ponds: [{ x: P.spring[0], y: P.spring[1] + 10, rx: 96, ry: 52 }], paths: [{ pts: TRAIL, w: 92 }, { pts: SIDE, w: 62 }, { pts: [[800, 1700], [560, 1760]], w: 150 }, { pts: [[800, 1700], [900, 1800]], w: 170 }] },
      blocks: streamBlocks().concat([[P.spring[0] - 90, P.spring[1] - 36, P.spring[0] + 90, P.spring[1] + 56]]),
      exits: [{ x: 1000, y: AH - 62, w: 200, h: 62, to: 'forest', at: [2380, 900] }],
    };
    if (!deco) deco = sprinkle();
    a.deco = deco;
    return a;
  }

  // ── 약속 묻기 ──
  async function ask(id) {
    const z = window.Grow.z(SAFEQ[id], SAFE, 'fr'), f = fr();
    const r = await C.quiz({ title: '🌲 숲 약속', ask: z.q, opts: z.opts || [z.ok, z.no], ok: 0, why: z.why, good: SAYF.good, who: SAYF.who, whoPic: C.pic('npc_ranger', '🧑‍🌾') });
    if (r.skip) return r;
    if (!f.safe[id]) f.safe[id] = [0, 0];
    f.safe[id][r.miss ? 1 : 0]++;
    const gs = C.gstat(z.g); if (r.miss) { gs.hint++; C.wk().hint++; } else { gs.ok++; C.wk().ok++; }
    const before = badgeOf(solo() - (r.miss || f.safe[id][0] > 1 ? 0 : 1)), now = badgeOf(solo());
    C.api.persist();
    if (!r.miss && f.safe[id][0] === 1 && now !== before && now[0] > 0) C.later(600, () => { C.sfx('fanfare'); C.api.confetti(26); C.overlay(`<h2>${now[1]} ${now[2]}</h2><span class="vl-built">${C.pic('npc_ranger', now[1])}</span><p>숲 약속을 스스로 ${solo()}가지 지켰어요!</p><button class="big-btn go" data-x>좋아요!</button>`); C.say(`${now[2]} 배지를 받았어요!`); });
    return r;
  }
  const tool = (emoji, dur, done, src, hand, tip, n) => C.W().tool({ emoji, src: src || null, h: 60, dur: dur || 1.4, swings: 2, amp: 0.3, done, hand, tip, n }); // hand · tip: 손으로 어떻게 하나(world.js 의 tool)
  const pickSrc = (x) => ((window.VILLAGE_ART || {})[artOf(x)] ? C.vsrc(artOf(x)) : '');
  const basket = (id, n) => { const t = C.T(); t.carry[id] = (t.carry[id] || 0) + n; t.stat.harvest[id] = (t.stat.harvest[id] || 0) + n; };
  const dex = (id) => { const f = fr(), first = !f.dex[id]; f.dex[id] = (f.dex[id] || 0) + 1; return first; };
  const got = (key) => { fr().day.got[key] = 1; };
  const nature = () => { const gs = C.gstat('nature'); gs.req++; C.wk().req++; C.mon().col = (C.mon().col || 0) + 1; };
  function card(x, title, sub) {
    C.sfx('fanfare'); C.api.confetti(16);
    C.overlay(`<h2>${title}</h2><span class="vl-built">${C.pic(artOf(x), x.icon)}</span><p><b>${x.name}</b></p><p class="vl-sub">${sub || x.tip}</p><button class="big-btn go" data-x>좋아요!</button>`);
    C.say([x.name, sub || x.tip]);
  }
  const done = () => { C.api.persist(); C.refresh(); };

  // ── 버섯 ──
  async function mush(key, m) {
    const f = fr();
    if (m.unknown || !f.know[m.id]) { // 모르는 버섯: 만지지 않고 여쭤본다
      const r = await ask('mush'); if (r.skip) return;
      C.tell(SAYF.askMush);
      return C.later(1700, () => { got(key); count('mush'); if (!m.unknown) f.know[m.id] = 1; dex(m.id); nature(); done(); card(m, m.unknown ? '❓ 모르는 버섯' : m.eat ? '🍄 먹는 버섯이래요' : '☠️ 독버섯이래요', m.unknown ? SAYF.oddMush : `${m.tip} ${SAYF.learned}`); });
    }
    if (!m.eat) { const r = await ask('poison'); if (r.skip) return; got(key); count('mush'); dex(m.id); done(); C.sfx('good'); return C.tell([m.name, SAYF.left]); }
    const r = await ask('raw'); if (r.skip) return;
    tool(m.icon, 1.3, () => { got(key); count('mush'); count('pick'); dex(m.id); basket(m.id, 1); nature(); done(); C.sfx('good'); const h = C.W().hero(); C.W().float(h.x, h.y - 150, `+1 ${m.name}`, '#fff'); C.tell([m.name, SAYF.picked]); }, pickSrc(m), 'pick', `${m.icon} 잡아서 바구니에 담아요`, 1);
  }
  // ── 열매 ──
  async function nut(key, x) {
    const f = fr();
    if (x.unknown) { const r = await ask('berry'); if (r.skip) return; C.tell(SAYF.askNut); return C.later(1700, () => { got(key); dex(x.id); count('nut'); nature(); done(); card(x, '❓ 모르는 열매', SAYF.oddNut); }); }
    const first = !f.know[x.id];
    const r = await ask('share'); if (r.skip) return;
    const n = 2 + (C.hash(`${key}|${C.today()}`) % 2);
    tool(x.icon, 1.4, () => { got(key); f.know[x.id] = 1; dex(x.id); count('nut'); count('pick', n); basket(x.id, n); nature(); done(); C.sfx('good'); const h = C.W().hero(); C.W().float(h.x, h.y - 150, `+${n} ${x.name}`, '#fff'); if (first) card(x, '🌰 새로 찾았어요!', `${x.tip} ${SAYF.nutTake}`); else C.tell([x.name, SAYF.nutTake]); }, pickSrc(x), 'pick', `${x.icon} 하나씩 주워 바구니에 담아요`, n);
  }
  // ── 나물 ──
  function herb(key, x) {
    const f = fr(), first = !f.know[x.id];
    C.sfx('magic');
    window.Craft.harvest({ id: 'herb', kind: 'root', n: 1, icon: x.icon, src: pickSrc(x), host: document.querySelector('#town'), sfx: (k) => C.sfx(k), say: (x) => C.say(x), close: () => C.api.hush(), done: () => { got(key); f.know[x.id] = 1; dex(x.id); count('herb'); count('pick'); basket(x.id, 1); nature(); done(); C.sfx('good'); const h = C.W().hero(); C.W().float(h.x, h.y - 150, `+1 ${x.name}`, '#fff'); if (first) card(x, '🌿 새로 찾았어요!', `${x.tip} ${SAYF.herb}`); else C.tell([x.name, SAYF.herb]); } });
  }
  // ── 동물: 발자국을 따라가 조용히 본다 ──
  function follow(a) {
    const f = fr();
    f.day.st[`f_${a.id}`] = 1; C.api.persist(); C.sfx('tap'); C.tell(TRACK_SAY[a.foot]);
    C.refresh(); C.later(500, () => C.W().walkTo(`fr_ani_${a.id}`, true));
  }
  async function watch(a) {
    const f = fr();
    const r = await ask(a.rule === 'share' ? 'quiet' : a.rule); if (r.skip) return;
    const first = !f.seen[a.id];
    f.seen[a.id] = (f.seen[a.id] || 0) + 1; got(`ani_${a.id}`); count('watch'); nature(); done();
    if (first) card(a, '🔎 숲속 동물을 만났어요!', `${a.say} ${SAYF.watched}`); else { C.sfx('good'); C.tell([a.name, a.say]); }
  }
  async function nest() { const r = await ask('nest'); if (r.skip) return; got('nest'); count('nest'); done(); C.sfx('good'); C.tell(SAYF.nest); }
  // ── 계곡 ──
  async function stones() {
    const f = fr();
    if (!f.day.st.water) { const r = await ask('water'); if (r.skip) return; f.day.st.water = 1; }
    const w = C.W(), h = w.hero(), up = h.y > STONES[1], ys = [0, 1, 2, 3, 4].map((i) => STONES[1] + (up ? 1 : -1) * (88 - i * 44));
    w.busy = true; C.api.hush(); C.tell(SAYF.stones);
    ys.concat([STONES[1] + (up ? -150 : 150)]).forEach((y, i) => C.later(1900 + i * 750, () => {
      h.x = STONES[0] + (i < 5 ? (i % 2 ? 12 : -12) : 0); h.y = y; h.hopT = 0.5; C.sfx('pop');
      if (i < 5) { w.float(h.x, y - 150, String(i + 1), '#fff'); C.say(C.NUM[i + 1]); }
      else { w.busy = false; count('stones'); const gs = C.gstat('math'); gs.ok++; C.wk().ok++; got('stones'); done(); C.sfx('fanfare'); C.tell(SAYF.stonesDone); }
    }));
  }
  async function rock(i) {
    const f = fr();
    if (!f.day.st.water) { const r = await ask('water'); if (r.skip) return; f.day.st.water = 1; }
    const hsh = C.hash(`rock${i}|${C.today()}`) % 3, gj = WATER[1], ds = WATER[0];
    tool('🪨', 1.3, async () => {
      got(`rock${i}`); count('rock');
      if (sn() === 'winter') { done(); return C.tell(SAYF.rockWinter); }
      if (hsh === 0 && inSeason(ds)) { dex(ds.id); basket(ds.id, 2); f.know[ds.id] = 1; nature(); done(); C.sfx('good'); return C.tell([ds.name, SAYF.dasulgi]); }
      if (hsh === 2) { const fs = WATER[2], ff = dex(fs.id); nature(); done(); if (ff) return card(fs, '🐟 계곡에서 만났어요!', fs.tip); C.sfx('good'); return C.tell(SAYF.fish); }
      const first = dex(gj.id); nature(); done();
      const r = await ask('rock'); if (r.skip) return;
      if (first) card(gj, '🦞 계곡에서 만났어요!', gj.tip); else { C.sfx('good'); C.tell(SAYF.gajae); }
    }, null, 'lift', '🪨 돌을 위로 살짝 들춰요', 1);
  }
  function skip() {
    C.sfx('tap'); C.tell(SAYF.skip);
    const n = 1 + (C.hash(`skip|${C.today()}|${fr().n.skip || 0}`) % 5), w = C.W(), h = w.hero();
    tool('🪨', 1.1, () => {
      w.busy = true;
      for (let i = 1; i <= n; i++) C.later(i * 520, () => { w.burst(h.x + 60 + i * 34, h.y - 20 - i * 6, 7, ['#ffffff', '#bfe8ff']); w.float(h.x + 60 + i * 34, h.y - 60, String(i), '#fff'); C.sfx('pop'); C.say(C.NUM[i]); });
      C.later(n * 520 + 800, () => { w.busy = false; count('skip'); const f = fr(); f.n.skipBest = Math.max(f.n.skipBest || 0, n); const gs = C.gstat('math'); gs.ok++; C.wk().ok++; got('skip'); done(); C.sfx('good'); C.tell(`${C.NUM[n]} ${SAYF.skipDone}`); });
    }, null, 'pull', '🪨 옆으로 휙! 돌을 던져요', 1);
  }
  // ── 나무 ──
  function ringsCanvas(n) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 260; const c = cv.getContext('2d');
    c.fillStyle = '#8a5a34'; c.beginPath(); c.arc(130, 130, 126, 0, 7); c.fill(); c.fillStyle = '#f0d6a2'; c.beginPath(); c.arc(130, 130, 114, 0, 7); c.fill();
    c.strokeStyle = '#b07a3c'; c.lineWidth = Math.max(4, 9 - n * 0.4);
    for (let i = 1; i <= n; i++) { c.beginPath(); c.ellipse(130 + (i % 2 ? 2 : -2), 130, (112 * i) / (n + 0.6), (108 * i) / (n + 0.6), 0, 0, 7); c.stroke(); }
    c.fillStyle = '#8a5a34'; c.beginPath(); c.arc(130, 130, 5, 0, 7); c.fill();
    return cv.toDataURL();
  }
  async function rings() {
    const n = 3 + (C.hash(`rings|${C.today()}`) % 6), opts = [n, n + 1, n === 3 ? n + 2 : n - 1];
    const r = await C.quiz({ title: '🪵 나이테 세기', items: `<img class="fr-rings" src="${ringsCanvas(n)}" alt="" draggable="false">`, ask: '이 나무는 몇 살일까요? 동그란 줄을 세어 봐요.', voice: [SAYF.rings], opts: opts.map((v) => [String(v), `${C.NUM[v]} 살`]), ok: 0, num: 1, why: `가운데에서 바깥으로 동그란 줄을 하나씩 세어 봐요. 모두 ${C.NUM[n]} 개예요.`, good: SAYF.ringsDone, who: SAYF.who, whoPic: C.pic('npc_ranger', '🧑‍🌾') });
    if (r.skip) return;
    const gs = C.gstat('math'); if (r.miss) { gs.hint++; C.wk().hint++; } else { gs.ok++; C.wk().ok++; }
    count('rings'); if (!r.miss) count('ringsSolo'); got('rings'); done();
  }
  async function leaf(t) {
    const f = fr(), others = TREES.filter((x) => x.id !== t.id).sort((a, b) => C.hash(a.id + C.today()) - C.hash(b.id + C.today())).slice(0, 2);
    const r = await C.quiz({ title: '🍃 잎 맞추기', items: `<span class="fr-leaf">${C.pic(t.leaf, '🍃')}</span>`, ask: SAYF.leafAsk, opts: [t].concat(others).map((x) => [C.pic(x.art, '🌳'), x.name]), ok: 0, why: t.tip, good: SAYF.leafDone, who: SAYF.who, whoPic: C.pic('npc_ranger', '🧑‍🌾') });
    if (r.skip) return;
    const gs = C.gstat('nature'); if (r.miss) { gs.hint++; C.wk().hint++; } else { gs.ok++; C.wk().ok++; }
    const first = !f.leaf[t.id]; f.leaf[t.id] = (f.leaf[t.id] || 0) + 1; count('leaf'); got(`leaf_${t.id}`); done();
    if (first) C.later(300, () => card({ name: t.name, art: t.art, icon: '🌳' }, '🌳 나무를 알았어요!', t.tip));
  }
  const treeAge = (tr) => C.dayNo(C.today()) - tr.d;
  const treeStage = (tr) => { const a = treeAge(tr); return a >= 8 ? 4 : a >= 5 ? 3 : a >= 2 ? 2 : 1; };
  function sapling(i) {
    const f = fr(), tr = f.trees.find((x) => x.i === i);
    if (!tr) {
      C.sfx('magic');
      return tool('🌱', 1.8, () => { f.trees.push({ i, d: C.dayNo(C.today()), k: TREES[(i + (f.n.plant || 0)) % TREES.length].id, w: C.today() }); count('plant'); nature(); got(`sap${i}`); done(); C.sfx('fanfare'); C.api.confetti(14); C.tell(SAYF.plant); }, null, 'put', '🌱 어린나무를 잡아 구덩이에 심어요', 1);
    }
    if (treeStage(tr) === 4) { C.sfx('good'); return C.tell(SAYF.grown); }
    if (tr.w === C.today()) { C.sfx('pop'); return C.tell(SAYF.planted); }
    C.sfx('magic');
    window.Craft.water({ src: C.vsrc('crop_sprout'), host: document.querySelector('#town'), sfx: (k) => C.sfx(k), say: (x) => C.say(x), close: () => C.api.hush(), done: () => { tr.w = C.today(); count('waterTree'); done(); C.sfx('good'); C.tell(SAYF.watered); } });
  }
  async function litter(i) {
    const f = fr();
    if (!f.day.st.litter) { const r = await ask('litter'); if (r.skip) return; f.day.st.litter = 1; }
    C.sfx('pop');
    tool('🥤', 0.6, () => { got(`lit${i}`); f.day.trash++; count('litter'); const gs = C.gstat('nature'); gs.req++; C.wk().req++; done(); C.tell(SAYF.litter); }, null, 'pick', '🧤 쓰레기를 집어 봉투에 담아요', 1);
  }
  function bin() {
    const f = fr();
    if (!f.day.trash) { C.sfx('pop'); return C.tell(SAYF.binNone); }
    tool('🛍️', 1.2, () => { f.day.bin += f.day.trash; f.day.trash = 0; count('bin'); done(); C.sfx('fanfare'); C.W().cheer(1.2); C.tell(SAYF.bin); }, null, 'put', '🛍️ 쓰레기를 잡아 쓰레기통에 쏙!', 1);
  }
  // ── 캠핑 ──
  function tent() {
    const f = fr();
    if (f.day.st.tent) { C.sfx('good'); C.W().fadeOut(() => { C.W().busy = false; C.tell(SAYF.tentRest); }); return; }
    const steps = [['🧹', SAYF.tent1, 'rub', '🧹 바닥을 쓱쓱 고르게 해요'], ['🥢', SAYF.tent2, 'lift', '🥢 기둥을 위로 번쩍 세워요'], ['🪢', SAYF.tent3, 'pull', '🪢 줄을 옆으로 쭉 당겨요']];
    let i = 0;
    const go = () => { C.tell(steps[i][1]); tool(steps[i][0], 1.7, () => { C.sfx('good'); if (++i < 3) return C.later(500, go); f.day.st.tent = 1; count('tent'); got('tent'); done(); C.sfx('fanfare'); C.api.confetti(18); C.tell(SAYF.tentDone); }, null, steps[i][2], steps[i][3]); };
    go();
  }
  async function fire() {
    const f = fr();
    if (f.day.st.fire === 1) { C.sfx('good'); return C.tell(SAYF.fireWarm); }
    const r = await ask('fire'); if (r.skip) return;
    C.W().walkTo('fr_fire', true);
    C.later(900, () => { f.day.st.fire = 1; count('fire'); got('fire'); done(); C.sfx('magic'); C.tell(SAYF.fireOn, SAYF.who); });
  }
  async function bucket() {
    const f = fr();
    if (f.day.st.fire !== 1) { C.sfx('pop'); return C.tell(SAYF.fireNone); }
    const r = await ask('fireout'); if (r.skip) return;
    tool('🪣', 1.5, () => { f.day.st.fire = 2; count('fireout'); done(); const e = C.W().ent('fr_fire'); if (e) C.W().burst(e.x, e.y - 50, 14, ['#ffffff', '#e8e8e8', '#cfd8dc']); C.sfx('good'); C.tell(SAYF.fireOut); }, null, 'pour', '🪣 물동이를 흔들어 불에 부어요');
  }
  function starsToday() { const s = sn(); return STARS[(C.dayNo(C.today()) + (s === 'winter' ? 2 : 0)) % STARS.length]; }
  function stargaze() {
    const f = fr(), st = starsToday(), order = st.pts.map((p, i) => i);
    let at = 0;
    C.sfx('magic'); C.api.hush();
    C.overlay(`<h2>✨ 별자리 찾기</h2><div class="fr-sky"><svg viewBox="0 0 100 60" preserveAspectRatio="none"></svg>${st.pts.map((p, i) => `<button class="fr-star" data-s="${i}" style="left:${p[0] * 100}%;top:${p[1] * 100}%"><b>${i + 1}</b></button>`).join('')}</div><p class="vl-sub fr-skysay">${SAYF.starsAsk}</p>`, (e) => {
      const b = e.target.closest('[data-s]'); if (!b) return;
      if (+b.dataset.s !== order[at]) { C.sfx('pop'); C.FX().shake(b); return; }
      b.classList.add('on'); C.sfx('letter'); C.say(C.NUM[at + 1] || String(at + 1));
      const svg = $('#town .fr-sky svg'), ln = (a, c) => { svg.insertAdjacentHTML('beforeend', `<line x1="${st.pts[a][0] * 100}" y1="${st.pts[a][1] * 60}" x2="${st.pts[c][0] * 100}" y2="${st.pts[c][1] * 60}"/>`); };
      if (at > 0) ln(order[at - 1], order[at]);
      if (++at < order.length) return;
      if (st.close != null) ln(order[order.length - 1], st.close);
      const first = !f.sky[st.id]; f.sky[st.id] = (f.sky[st.id] || 0) + 1; count('stars'); got('stars'); nature(); done();
      const adv = (C.api.save().done || {}); const tie = adv.s5 || adv.m4;
      C.sfx('fanfare'); C.api.confetti(20);
      $('#town .fr-skysay').innerHTML = `<b>${st.name}</b> · ${st.say}${tie ? `<br>${SAYF.starsMuseum}` : ''}`;
      C.say([first ? SAYF.starsDone : st.name, st.say].concat(tie ? [SAYF.starsMuseum] : []));
    });
    C.later(300, () => C.say(SAYF.starsAsk));
  }
  // ── 전망대 ──
  function lookout() {
    const f = fr(), first = !f.day.st.top;
    C.sfx('fanfare');
    const built = C.built();
    C.overlay(`<h2>🔭 전망대</h2><div class="fr-view"><canvas class="fr-home" width="420" height="300"></canvas><div class="fr-town">${built.map((s) => `<span>${C.spic(s)}<small>${s.name}</small></span>`).join('')}</div></div><p class="vl-sub">${SAYF.top}</p><div class="vl-row center"><button class="big-btn small go" data-yaho>📣 야호!</button></div>`, (e) => {
      if (!e.target.closest('[data-yaho]')) return;
      C.sfx('good'); C.say([SAYF.yaho, SAYF.echo]); count('yaho'); C.api.persist();
      const el = $('#town .fr-view'); if (el) { el.classList.remove('echo'); void el.offsetWidth; el.classList.add('echo'); }
    });
    const cv = $('#town .fr-home'); let tries = 0;
    const paint = () => { if (!cv || !cv.isConnected || !window.HomeLife) return; if (!window.HomeLife._drawOutside(cv) && ++tries < 30) setTimeout(paint, 200); };
    paint();
    if (first) { f.day.st.top = 1; count('top'); C.addStars(SUMMIT_STARS); C.api.persist(); C.hud(); C.later(400, () => C.say([SAYF.top, SAYF.topStars])); C.refresh(); } else C.later(400, () => C.say(SAYF.top));
  }
  function stamp(z) {
    const f = fr();
    if (f.day.st[`z_${z.id}`]) { C.sfx('pop'); return C.tell(`${z.name}${C.batchim(z.name) ? '이에요' : '예요'}.`); }
    f.day.st[`z_${z.id}`] = 1; count('stamp');
    const all = ZONES.every((q) => f.day.st[`z_${q.id}`]);
    if (all) count('climb');
    done(); C.sfx(all ? 'fanfare' : 'good'); if (all) { C.api.confetti(30); C.W().cheer(1.4); }
    C.tell(all ? [SAYF.stamp, SAYF.stampAll] : `${z.name} · ${SAYF.stamp}`);
  }
  // ── 위험한 곳 ──
  async function hazard(k) {
    const map = { hive: 'hive', snake: 'snake', short: 'trail', fog: 'lost', cloud: 'weather' }, okSay = { hive: SAYF.hiveOk, snake: SAYF.snakeOk, short: SAYF.trailOk, fog: SAYF.lostFound, cloud: SAYF.weatherOk };
    const r = await ask(map[k]); if (r.skip) return;
    got(`hz_${k}`); count('hazard'); done(); C.sfx(k === 'fog' ? 'fanfare' : 'good');
    const w = C.W(), h = w.hero();
    if (k === 'hive' || k === 'snake') { h.y += 60; h.hopT = 0.3; }
    C.tell(okSay[k], k === 'fog' ? SAYF.who : '');
  }
  function board() {
    const s = sn(), list = FOUND.filter((x) => !x.unknown && inSeason(x)), f = fr();
    C.sfx('tap');
    const cell = (x) => `<span class="hm-cell${f.dex[x.id] ? ' done' : ''}"><i>${f.know[x.id] || f.dex[x.id] ? C.pic(artOf(x), x.icon) : '❔'}</i><b>${f.know[x.id] || f.dex[x.id] ? x.name : '???'}</b></span>`;
    C.overlay(`<h2>🌲 ${SNAME[s]} 숲 알림판</h2><p>${SAYF.board}</p><div class="hm-cells">${list.map(cell).join('')}</div><p class="vl-sub">철이 바뀌면 숲에서 나는 것도 달라져요. · ${badgeOf(solo())[1]} ${badgeOf(solo())[2]} (숲 약속 ${solo()}/${SAFE.length})</p>`);
    C.later(300, () => C.say(SAYF.board));
  }

  // ── 그리기 ──
  function drawTrack(a) {
    return (c, e) => {
      const dx = a.at[0] - a.track[0], dy = a.at[1] - a.track[1], L = Math.hypot(dx, dy), n = 6, snow = sn() === 'winter';
      c.fillStyle = a.foot === 'sound' ? 'rgba(255,255,255,.9)' : snow ? 'rgba(110,140,160,.6)' : 'rgba(80,56,36,.5)';
      for (let i = 0; i < n; i++) {
        const t = (i / n) * 0.55, px = e.x + dx * t + (i % 2 ? 9 : -9) * (dy / L), py = e.y + dy * t - (i % 2 ? 9 : -9) * (dx / L);
        if (a.foot === 'sound') { c.font = '24px sans-serif'; c.textAlign = 'center'; c.fillText('♪', px, py - 30 - Math.sin(Date.now() / 300 + i) * 6); }
        else if (a.foot === 'feather') { c.save(); c.translate(px, py); c.rotate(i * 1.3); c.beginPath(); c.ellipse(0, 0, 12, 4, 0, 0, 7); c.fill(); c.restore(); }
        else if (a.foot === 'hoof') { c.beginPath(); c.ellipse(px - 4, py, 4, 8, 0, 0, 7); c.ellipse(px + 4, py, 4, 8, 0, 0, 7); c.fill(); }
        else { c.beginPath(); c.ellipse(px, py, a.foot === 'hop' ? 7 : 5, a.foot === 'hop' ? 11 : 6, Math.atan2(dy, dx) + 1.57, 0, 7); c.fill(); }
      }
    };
  }
  function drawStones(c) {
    for (let i = 0; i < 5; i++) { const x = STONES[0] + (i % 2 ? 12 : -12), y = STONES[1] + 88 - i * 44; c.fillStyle = 'rgba(40,90,120,.25)'; c.beginPath(); c.ellipse(x + 3, y + 7, 40, 17, 0, 0, 7); c.fill(); c.fillStyle = '#cfc9bb'; c.strokeStyle = '#8f897a'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, 38, 17, 0, 0, 7); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.ellipse(x - 8, y - 5, 16, 5, 0, 0, 7); c.fill(); }
  }
  function drawFog(c, e) { const t = Date.now() / 1500; c.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(e.x + Math.sin(t + i * 1.7) * 60 + (i - 2.5) * 46, e.y - 40 - (i % 3) * 26, 80, 30, 0, 0, 7); c.fill(); } }
  function drawCloud(c, e) { c.fillStyle = 'rgba(70,74,92,.85)'; [[0, 0, 70], [-60, 14, 50], [62, 12, 54], [10, 26, 60]].forEach(([dx, dy, r]) => { c.beginPath(); c.ellipse(e.x + dx, e.y - 250 + dy, r * 1.25, r * 0.7, 0, 0, 7); c.fill(); }); c.fillStyle = 'rgba(40,44,60,.16)'; c.beginPath(); c.ellipse(e.x, e.y, 120, 30, 0, 0, 7); c.fill(); if (Math.floor(Date.now() / 700) % 4 === 0) { c.strokeStyle = '#ffe36b'; c.lineWidth = 5; c.beginPath(); c.moveTo(e.x, e.y - 210); c.lineTo(e.x - 16, e.y - 150); c.lineTo(e.x + 8, e.y - 150); c.lineTo(e.x - 12, e.y - 80); c.stroke(); } }

  // ── 세울 것 ──
  function ents() {
    const f = fr(), d = f.day, out = [], A = C.art, s = sn(), W = C.W();
    void W;
    out.push(A('fo_gate', P.gate[0], P.gate[1], 330, { id: 'fr_gate', emoji: '⛩️', noShadow: 1, deco: 1, z: P.gate[1] + 40 }));
    out.push(A('npc_ranger', P.ranger[0], P.ranger[1], 170, { id: 'fr_ranger', emoji: '🧑‍🌾', name: SAYF.who, col: { r: 20 }, hi: '안녕!', label: '💬 아저씨와 이야기하기', act: () => { C.sfx('good'); C.tell(C.rain() ? [SAYF.ranger, SAYF.rangerRain] : SAYF.ranger, SAYF.who); } }));
    out.push(A('prop_board', P.board[0], P.board[1], 130, { id: 'fr_board', emoji: '📋', name: '숲 알림판', col: { box: [90, 24] }, label: '📋 지금 숲에서 나는 것', act: board }));
    out.push(A('prop_signpost', 1250, AH - 90, 120, { id: 'fr_back', emoji: '🪧', name: '← 숲 가는 길', col: { r: 14 }, label: '🌲 숲으로 내려가기', act: () => C.travel('forest', [2380, 900]) }));
    out.push(A('fo_bin', P.bin2[0], P.bin2[1], 100, { id: 'fr_bin2', emoji: '🗑️', col: { r: 24 }, badge: d.trash ? '🛍️' : null, label: '🗑️ 쓰레기 버리기', act: bin }));
    ZONES.forEach((z) => out.push(A('fo_sign', z.at[0], z.at[1], 140, { id: `fr_z_${z.id}`, emoji: '🪧', name: `${z.icon} ${z.name}`, col: { r: 14 }, badge: d.st[`z_${z.id}`] ? null : '🔖', label: '🔖 도장 찍기', act: () => stamp(z) })));
    // 버섯 · 열매 · 나물
    const ms = MUSH.filter(inSeason);
    dayPick('mu', SPOT.mush, 5).forEach((pi, i) => { const key = `mu${i}`; if (d.got[key]) return; const m = ms[(C.hash(`mu|${C.today()}`) + i * 3) % ms.length], p = SPOT.mush[pi], known = f.know[m.id] && !m.unknown; out.push(A(`item_${m.id}`, p[0], p[1], 56, { id: `fr_${key}`, emoji: '🍄', noShadow: 1, badge: known ? null : '❓', name: known ? m.name : '', label: known ? (m.eat ? '🍄 버섯 따기' : '🍄 버섯 살펴보기') : '🍄 버섯 살펴보기', act: () => mush(key, m) })); });
    const ns = NUTS.filter((x) => !x.unknown && inSeason(x));
    if (ns.length) dayPick('nu', SPOT.nut, 3).forEach((pi, i) => { const key = `nu${i}`; if (d.got[key]) return; const x = ns[(C.hash(`nu|${C.today()}`) + i) % ns.length], p = SPOT.nut[pi]; out.push(A(`item_${x.id}`, p[0], p[1], 54, { id: `fr_${key}`, emoji: x.icon, noShadow: 1, badge: f.know[x.id] ? null : '✨', name: f.know[x.id] ? x.name : '', label: '🌰 열매 줍기', act: () => nut(key, x) })); });
    if (!d.got.nuodd && (showAll || C.hash(`odd|${C.today()}`) % 2 === 0)) out.push(A('item_nu_odd', P.oddnut[0], P.oddnut[1], 56, { id: 'fr_nuodd', emoji: '🫐', noShadow: 1, badge: '❓', label: '🫐 열매 살펴보기', act: () => nut('nuodd', NUTS[4]) }));
    const hs = HERBS.filter(inSeason);
    if (hs.length) dayPick('na', SPOT.herb, 3).forEach((pi, i) => { const key = `na${i}`; if (d.got[key]) return; const x = hs[(C.hash(`na|${C.today()}`) + i) % hs.length], p = SPOT.herb[pi]; out.push(A(`item_${x.id}`, p[0], p[1], 56, { id: `fr_${key}`, emoji: '🌿', noShadow: 1, badge: f.know[x.id] ? null : '✨', name: f.know[x.id] ? x.name : '', label: '🌿 나물 캐기', act: () => herb(key, x) })); });
    // 나무
    TREES.forEach((t) => out.push(A(t.art, t.at[0], t.at[1], t.h, { id: `fr_tree_${t.id}`, emoji: '🌳', col: { r: 26 }, name: f.leaf[t.id] ? t.name : '', badge: d.got[`leaf_${t.id}`] ? null : '🍃', label: '🍃 잎 맞추기', act: () => leaf(t) })));
    out.push(A('fo_rings', P.rings[0], P.rings[1], 80, { id: 'fr_rings', emoji: '🪵', col: { r: 34 }, badge: d.got.rings ? null : '🔢', label: '🪵 나이테 세기', act: rings }));
    SPOT.sap.forEach((p, i) => {
      const tr = f.trees.find((x) => x.i === i);
      if (!tr) return out.push({ id: `fr_sap${i}`, x: p[0], y: p[1], h: 40, w: 70, noShadow: 1, badge: '🌱', label: '🌱 어린 나무 심기', act: () => sapling(i), draw: (c, e) => { c.fillStyle = '#8a6238'; c.beginPath(); c.ellipse(e.x, e.y - 6, 34, 13, 0, 0, 7); c.fill(); c.fillStyle = '#a97c4c'; c.beginPath(); c.ellipse(e.x, e.y - 9, 26, 8, 0, 0, 7); c.fill(); } });
      const st = treeStage(tr), tk = byId(TREES, tr.k) || TREES[0];
      out.push(A(st === 4 ? tk.art : `fo_sapling_${st}`, p[0], p[1], [0, 56, 110, 190, 280][st], { id: `fr_sap${i}`, emoji: '🌱', col: st > 2 ? { r: 18 } : null, noShadow: st < 3, name: st === 4 ? `내가 심은 ${tk.name}` : '', badge: st < 4 && tr.w !== C.today() ? '💧' : null, label: st === 4 ? '🌳 내가 심은 나무' : '💧 물 주기', act: () => sapling(i) }));
    });
    // 쓰레기
    dayPick('lit', SPOT.litter, 4).forEach((pi, i) => { if (d.got[`lit${i}`]) return; const p = SPOT.litter[pi]; out.push(A('fo_litter', p[0], p[1], 44, { id: `fr_lit${i}`, emoji: '🥤', noShadow: 1, badge: '✨', label: '🛍️ 쓰레기 줍기', act: () => litter(i) })); });
    // 계곡
    out.push({ id: 'fr_bridge', x: BRIDGE[0], y: BRIDGE[1] + 96, z: BRIDGE[1] - 70, h: 150, w: 336, noShadow: 1, name: '통나무 다리', src: C.vsrc('fo_logbridge'), emoji: '🌉', label: '🌉 통나무 다리', act: () => { C.sfx('good'); C.tell(SAYF.bridge); } });
    out.push({ id: 'fr_stones', x: STONES[0], y: STONES[1] + 96, z: 1, h: 200, w: 110, noShadow: 1, name: '징검다리', reach: 150, badge: d.got.stones ? null : '🔢', label: '🪨 징검다리 건너기', act: stones, draw: drawStones });
    SPOT.rock.forEach((p, i) => { if (!d.got[`rock${i}`]) out.push({ id: `fr_rock${i}`, x: p[0], y: p[1], h: 50, w: 70, src: C.esrc('prop_rock'), emoji: '🪨', noShadow: 1, badge: '🔎', label: '🪨 돌 밑 살펴보기', act: () => rock(i) }); });
    out.push({ id: 'fr_skip', x: P.skip[0], y: P.skip[1], h: 46, w: 60, emoji: '🪨', noShadow: 1, name: '물수제비', badge: d.got.skip ? null : '💦', label: '💦 물수제비 뜨기', act: skip });
    out.push({ id: 'fr_spring', x: P.spring[0], y: P.spring[1] - 40, h: 70, w: 90, src: C.esrc('prop_rock'), emoji: '⛲', name: '옹달샘', label: '💧 옹달샘', act: () => { C.sfx('good'); C.tell(SAYF.spring); } });
    // 동물
    animalsToday().forEach((a) => {
      if (d.got[`ani_${a.id}`]) return;
      if (!d.st[`f_${a.id}`]) out.push({ id: `fr_trk_${a.id}`, x: a.track[0], y: a.track[1], h: 50, w: 90, noShadow: 1, badge: a.foot === 'sound' ? '👂' : '👣', label: a.foot === 'sound' ? '👂 소리 따라가기' : '👣 발자국 따라가기', act: () => follow(a), draw: drawTrack(a) });
      else out.push(A(a.art, a.at[0], a.at[1], a.h, { id: `fr_ani_${a.id}`, emoji: a.icon, name: f.seen[a.id] ? a.name : '', reach: 150, wander: a.id === 'owl' || a.id === 'woodpecker' ? 0 : 30, speed: 14, badge: '🤫', label: '🤫 조용히 지켜보기', act: () => watch(a) }));
    });
    out.push(A('fo_nest', P.nest[0], P.nest[1], 70, { id: 'fr_nest', emoji: '🪺', noShadow: 1, badge: d.got.nest ? null : '👀', label: '🪺 둥지 살펴보기', act: nest }));
    // 캠핑장
    out.push(A('fo_tent', P.tent[0], P.tent[1], 220, { id: 'fr_tent', emoji: '⛺', col: { box: [220, 60] }, name: '텐트', badge: d.st.tent ? null : '🪢', label: d.st.tent ? '⛺ 텐트에서 쉬기' : '⛺ 텐트 치기', act: tent }));
    out.push(A(d.st.fire === 1 ? 'fo_fire' : 'fo_fire_off', P.fire[0], P.fire[1], d.st.fire === 1 ? 120 : 84, Object.assign({ id: 'fr_fire', emoji: '🔥', col: { r: 44 }, name: '모닥불', label: d.st.fire === 1 ? '🔥 불 쬐기' : '🔥 모닥불 피우기', act: fire }, d.st.fire === 1 ? { glow: 260, glowY: 0.4, fxk: 'smoke', fxx: 0 } : null)));
    out.push(A('fo_bucket', P.bucket[0], P.bucket[1], 60, { id: 'fr_bucket', emoji: '🪣', noShadow: 1, badge: d.st.fire === 1 ? '🪣' : null, label: '🪣 불 끄기', act: bucket }));
    out.push(A('fo_bench', P.mat[0], P.mat[1], 80, { id: 'fr_mat', emoji: '🪑', col: { box: [110, 26] }, name: '별 보는 자리', badge: d.got.stars ? null : '✨', label: '✨ 별자리 찾기', act: stargaze }));
    out.push(A('npc_ranger', P.ranger2[0], P.ranger2[1], 170, { id: 'fr_ranger2', emoji: '🧑‍🌾', name: SAYF.who, col: { r: 20 }, face: -1, label: '🔥 모닥불 부탁하기', act: fire }));
    out.push(A('fo_bin', P.bin[0], P.bin[1], 100, { id: 'fr_bin', emoji: '🗑️', col: { r: 24 }, badge: d.trash ? '🛍️' : null, label: '🗑️ 쓰레기 버리기', act: bin }));
    // 전망대
    out.push(A('fo_deck', P.deck[0], P.deck[1], 300, { id: 'fr_deck', emoji: '🔭', col: { box: [230, 60] }, name: '전망대', badge: d.st.top ? null : '⭐', label: '🔭 마을 내려다보기', act: lookout }));
    out.push(A('fo_bench', P.bench[0], P.bench[1], 80, { id: 'fr_bench', emoji: '🪑', col: { box: [110, 26] }, deco: 1 }));
    // 위험한 곳
    hazards().forEach((k) => {
      if (d.got[`hz_${k}`]) return;
      const p = P[k];
      if (k === 'hive') out.push(A('fo_hive', p[0], p[1], 120, { id: 'fr_hz_hive', emoji: '🐝', noShadow: 1, z: p[1] + 200, y: p[1], badge: '❗', label: '❗ 벌집이에요', reach: 170, act: () => hazard('hive') }));
      else if (k === 'snake') out.push(A('fo_snake', p[0], p[1], 90, { id: 'fr_hz_snake', emoji: '🐍', badge: '❗', label: '❗ 뱀이에요', reach: 170, act: () => hazard('snake') }));
      else if (k === 'short') out.push(A('prop_signpost', p[0], p[1], 100, { id: 'fr_hz_short', emoji: '❓', name: '풀숲 지름길?', badge: '❗', label: '❓ 지름길로 갈까요', act: () => hazard('short') }));
      else if (k === 'fog') out.push({ id: 'fr_hz_fog', x: p[0], y: p[1], z: p[1] + 300, h: 120, w: 300, noShadow: 1, name: '안개', badge: '❗', reach: 170, label: '🌫️ 길이 안 보여요', act: () => hazard('fog'), draw: drawFog });
      else out.push({ id: 'fr_hz_cloud', x: p[0], y: p[1], z: p[1] + 400, h: 200, w: 200, noShadow: 1, name: '먹구름', badge: '❗', reach: 170, label: '⛈️ 날씨가 나빠져요', act: () => hazard('cloud'), draw: drawCloud });
    });
    return out.concat(deco || []);
  }
  /** 숲(아래쪽 숲)에 서는 것: 숲길 들머리 */
  function forestEnts(out) {
    out.push(C.art('fo_gate', 2470, 960, 320, { id: 'fr_up', emoji: '⛩️', name: '🥾 숲길', noShadow: 1, reach: 190, z: 990, badge: fr().day.st.top ? null : '🥾', label: '🥾 숲길 오르기', act: () => C.travel('trail') }));
  }
  const zoneAt = (y) => ZONES.find((z) => y >= z.y0 && y < z.y1) || ZONES[0];
  function chips() { const f = fr(), n = ZONES.filter((z) => f.day.st[`z_${z.id}`]).length, b = badgeOf(solo()); return `<button class="vw-chip" data-wc="frStamp">🔖 도장 <b>${n}/4</b></button><button class="vw-chip" data-wc="frBadge">${b[1]} <b>${b[2]}</b></button>`; }
  function chipTap(k) {
    const f = fr();
    if (k === 'frStamp') { const left = ZONES.filter((z) => !f.day.st[`z_${z.id}`]).map((z) => z.name); return C.tell(left.length ? `숲길 도장이에요. ${left.join(', ')}의 푯말에서 도장을 찍어요.` : SAYF.stampAll); }
    C.bubble("", `${badgeOf(solo())[1]} ${badgeOf(solo())[2]} · 숲 약속 ${solo()}/${SAFE.length}`); return C.say('숲 약속을 스스로 지켜 봐요. 모르는 것은 아저씨에게 물어봐요.');
  }
  const mapSpots = () => [['fr_z_path', '🌳', '오솔길'], ['fr_bridge', '🌉', '통나무 다리'], ['fr_stones', '🪨', '징검다리'], ['fr_tent', '⛺', '캠핑장'], ['fr_deck', '🔭', '전망대'], ['fr_ranger', '🧑‍🌾', '숲 지킴이 아저씨']];
  function arrived() { count('visit'); C.api.persist(); C.tell(C.rain() ? [SAYF.enter, SAYF.rangerRain] : SAYF.enter); }

  // ── 도감 · 보호자 ──
  function bookHtml(cell) {
    const f = fr(), sec = (t, cells, n, all) => `<h3>${t} <em>${n}/${all}</em></h3><div class="vl-cells">${cells}</div>`;
    const grp = (title, list) => sec(title, list.map((x) => cell(f.dex[x.id], C.pic(artOf(x), x.icon), x.name, x.unknown ? '모르면 만지지 않아요' : x.eat === 0 ? '독이 있어요' : `${f.dex[x.id]}번 찾음`, x.tip)).join(''), list.filter((x) => f.dex[x.id]).length, list.length);
    return grp('🍄 숲 버섯', MUSH) + grp('🌰 숲 열매', NUTS) + grp('🌿 나물', HERBS) + grp('🏞️ 계곡', WATER)
      + sec('🌳 나무', TREES.map((t) => cell(f.leaf[t.id], C.pic(t.art, '🌳'), t.name, `잎 맞추기 ${f.leaf[t.id]}번`, t.tip)).join(''), TREES.filter((t) => f.leaf[t.id]).length, TREES.length)
      + sec('🔎 숲속 동물과 발자국', ANIMALS.map((a) => cell(f.seen[a.id], C.pic(a.art, a.icon), a.name, `${a.mark} · ${f.seen[a.id]}번`, a.say)).join(''), ANIMALS.filter((a) => f.seen[a.id]).length, ANIMALS.length)
      + sec('✨ 별자리', STARS.map((s) => cell(f.sky[s.id], '<span class="vl-emo">✨</span>', s.name, `${f.sky[s.id]}번 찾음`, s.say)).join(''), STARS.filter((s) => f.sky[s.id]).length, STARS.length)
      + sec(`숲 약속 ${badgeOf(solo())[1]} ${badgeOf(solo())[2]}`, SAFE.map((s) => cell((f.safe[s.id] || [0])[0], `<span class="vl-emo">${s.icon}</span>`, s.name, '스스로 지켰어요')).join(''), solo(), SAFE.length);
  }
  function parentHtml() {
    const f = fr(), n = f.n, b = badgeOf(solo()), fa = (a, v) => `<div><dt>${a}</dt><dd>${v}</dd></div>`;
    const row = (s) => { const v = f.safe[s.id] || [0, 0]; return `<tr class="${v[0] ? 'on' : ''}"><th>${s.icon} ${s.name}</th><td>${v[0]}</td><td>${v[1]}</td></tr>`; };
    const dexN = FOUND.filter((x) => f.dex[x.id]).length;
    return `<section><h3>숲길 <em>(${b[1]} ${b[2]} · 스스로 지킨 숲 약속 ${solo()}/${SAFE.length})</em></h3>
      <dl class="vp-facts">${fa('숲길에 온 날', `${n.visit || 0}번`)}${fa('전망대까지 오름', `${n.top || 0}번`)}${fa('도장 네 개 완주', `${n.climb || 0}번`)}${fa('버섯 살펴보기', `${n.mush || 0}번`)}${fa('열매 줍기', `${n.nut || 0}번`)}${fa('나물 캐기', `${n.herb || 0}번`)}${fa('동물 지켜보기', `${n.watch || 0}번`)}${fa('나이테 세기(스스로)', `${n.rings || 0}번 (${n.ringsSolo || 0}번)`)}${fa('잎 맞추기', `${n.leaf || 0}번`)}${fa('징검다리 세며 건너기', `${n.stones || 0}번`)}${fa('물수제비', `${n.skip || 0}번`)}${fa('심은 나무', `${f.trees.length}그루`)}${fa('주운 쓰레기', `${n.litter || 0}개`)}${fa('텐트 치기', `${n.tent || 0}번`)}${fa('모닥불(끄기까지)', `${n.fire || 0}번 (${n.fireout || 0}번)`)}${fa('별자리 찾기', `${n.stars || 0}번`)}${fa('숲 도감', `${dexN}/${FOUND.length}`)}</dl>
      <table class="vp-table pg-table"><thead><tr><th>숲 약속</th><th>스스로</th><th>도움 받고</th></tr></thead><tbody>${SAFE.map(row).join('')}</tbody></table>
      <p class="vp-note">'스스로'는 처음에 바로 바른 쪽을 고른 횟수, '도움 받고'는 숲 지킴이 아저씨의 설명을 듣고 다시 고른 횟수입니다. 틀려도 벌이나 잃는 것은 없고, 숲길에는 체력이나 실패가 없습니다. 숲에서 딴 것은 바구니에 담겨 창고·시장·공방·우리 집 부엌으로 이어집니다. 교육 목표 연결: 버섯·열매·동물·나무·별자리는 '자연과 과학', 숲 약속은 '생활 습관', 다람쥐 몫 남기기는 '나눔과 배려', 나이테·징검다리·물수제비 세기는 '수학'으로 기록됩니다. 전망대까지 오른 날은 하루 한 번 별 ${SUMMIT_STARS}개를 받습니다.</p></section>`;
  }
  function lines() {
    const out = Object.values(SAYF).concat(['숲 약속을 스스로 지켰어요!', '이 나무는 몇 살일까요? 동그란 줄을 세어 봐요.']);
    SAFE.forEach((s) => out.push(s.q, s.ok[1], s.no[1], s.why));
    FOUND.forEach((x) => out.push(x.name, x.tip)); TREES.forEach((t) => out.push(t.name, t.tip)); ANIMALS.forEach((a) => out.push(a.name, a.say)); STARS.forEach((s) => out.push(s.name, s.say));
    ZONES.forEach((z) => out.push(`${z.name} · ${SAYF.stamp}`, `${z.name}${(z.name.charCodeAt(z.name.length - 1) - 0xac00) % 28 ? '이에요' : '예요'}.`));
    BADGES.forEach((b) => out.push(`${b[2]} 배지를 받았어요!`));
    const NUMS = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
    for (let i = 1; i <= 5; i++) out.push(`${NUMS[i]} ${SAYF.skipDone}`);
    for (let i = 3; i <= 9; i++) out.push(`${NUMS[i]} 살`, `가운데에서 바깥으로 동그란 줄을 하나씩 세어 봐요. 모두 ${NUMS[i]} 개예요.`);
    out.push('숲 약속을 스스로 지켜 봐요. 모르는 것은 아저씨에게 물어봐요.');
    return out;
  }
  function init(c) { C = c; }
  window.Forest = {
    init, area, ents, forestEnts, chips, chipTap, mapSpots, arrived, bookHtml, parentHtml, lines, item, GOODS, MUSH, NUTS, HERBS, WATER, TREES, ANIMALS, STARS, SAFE, ZONES, SAYF, SPOT, P, zoneAt,
    set all(v) { showAll = !!v; },
    _fr: () => fr(), _ask: ask, _do: { mush, nut, herb, follow, watch, nest, stones, rock, skip, rings, leaf, sapling, litter, bin, tent, fire, bucket, stargaze, lookout, stamp, hazard, board }, _hazards: hazards, _animals: animalsToday,
  };
})();
