/* 탈것과 교통 — 버스 · 기차 · 배 · 자전거, 그리고 찻길을 건너는 약속.
   늦게 받는 파일(village.js extLoad, work.js 다음). 탈것마다 진짜 차례를 밟는다:
     · 버스(마을 ↔ 일터 거리 ↔ 상점 거리): 줄 서기 → 내리는 사람 먼저 → 요금 내기 → 손잡이 잡기 · 자리 양보
     · 기차(상점 거리 기차역 → 바다 마을): 시간표 읽기 → 표 사기 → 개찰구 → 노란 선 뒤에서 기다리기 → 타기
     · 배(강가 · 바닷가 · 바다 마을 나루): 구명조끼 입기 → 선장님 말씀 듣기 → 타기
     · 자전거 안전 길(바다 마을): 안전모 · 수신호 · 횡단보도에서는 내려서 끌기 · 사람 먼저
   바다 마을(새 곳): 등대 · 어시장. 어시장에서 싸게 산 바다 물건을 상점 거리 화물 창구에 팔아 남긴다(하루 5개까지) — 산 값 · 판 값 · 찻삯으로 셈을 한다.
   돌아오는 탈것은 값을 받지 않는다(어디에서도 발이 묶이지 않는다). 운 · 뽑기 · 순위는 없다.
   저장: save.town.tr = { bus{n,d}, train{n}, ferry{n}, bike{n}, yield, cross{ok,red}, safe{cross,bus,train,ferry,bike}, badge, light, cargo{id:n}, cost, fare, buy{d,n}, tradeN, profit, last{d,rev,cost,fare}, sit{id:[스스로,도움]} } */
(function () {
  'use strict';
  const D = window.VillageData, WD = window.WorldData, VW = window.VWork, { C: CH, K, RD } = D.H;
  let C = null;
  const FARE = { bus: 2, train: 6, ferry: 4 }, CAP = 5, LIGHT_STARS = 5, BADGE_STARS = 15, NEED_CROSS = 3;
  const U = (base, t1, t2) => { base.up = [t1 || t2, t2 || t1]; return base; };
  const spot = (area, x, y, art, h, name, emoji) => ({ area, x, y, art, h, name, emoji });
  const PEOPLE = { conductor: { name: '역무원 아저씨', art: 'npc_tr_conductor', emoji: '🧑‍✈️' }, seller: { name: '어시장 아주머니', art: 'npc_tr_seller', emoji: '👩‍🍳' }, captain: { name: '선장 할아버지', art: 'npc_tr_captain', emoji: '👨‍✈️' } };

  // ── 탈것에서 만나는 일(고르면 까닭을 듣는다. 맞는 것이 맨 앞) ──
  const BUS_SIT = [
    { id: 'yield', ask: '자리에 앉아 있는데 지팡이를 짚은 할머니가 타셨어요. 어떻게 할까요?', opts: [['🙋', '"여기 앉으세요" 하고 자리를 내어 드려요'], ['😴', '자는 척해요'], ['📱', '못 본 척해요']], why: '서 있기 힘든 분께 자리를 내어 드려요. 어르신, 아기를 안은 분, 다친 분이 먼저예요.', good: '할머니가 고맙다고 웃으셨어요.' },
    { id: 'hold', ask: '자리가 없어서 서서 가요. 어떻게 할까요?', opts: [['✊', '손잡이나 기둥을 꼭 잡아요'], ['🤸', '손을 놓고 균형 놀이를 해요'], ['🏃', '버스 안을 돌아다녀요']], why: '버스는 갑자기 설 수 있어요. 손잡이를 꼭 잡아야 넘어지지 않아요.', good: '손잡이를 꼭 잡았어요.' },
    { id: 'quiet', ask: '버스 안에서 친구와 이야기하고 싶어요. 어떻게 할까요?', opts: [['🤫', '작은 소리로 이야기해요'], ['📣', '큰 소리로 떠들어요'], ['🎵', '노래를 크게 틀어요']], why: '버스는 여럿이 함께 타는 곳이에요. 작은 소리로 이야기해요.', good: '작은 소리로 이야기했어요.' },
    { id: 'bell', ask: '내릴 곳이 다가와요. 어떻게 할까요?', opts: [['🔔', '벨을 누르고, 버스가 완전히 선 뒤에 일어나요'], ['🏃', '달리는 동안 문 앞으로 뛰어가요'], ['🗣️', '기사님께 세워 달라고 소리쳐요']], why: '벨을 미리 누르고, 버스가 멈춘 뒤에 일어나야 넘어지지 않아요.', good: '벨을 누르고 기다렸어요.' },
    { id: 'window', ask: '창문이 열려 있어요. 바람이 시원해요! 어떻게 할까요?', opts: [['🪟', '손과 머리를 창밖으로 내밀지 않아요'], ['✋', '손을 내밀어 바람을 잡아요'], ['🙆', '머리를 내밀고 밖을 봐요']], why: '창밖으로 몸을 내밀면 지나가는 차나 나무에 크게 다칠 수 있어요.', good: '몸을 안쪽에 두었어요.' },
    { id: 'off', ask: '버스에서 내렸어요. 길 건너편으로 가야 해요. 어떻게 할까요?', opts: [['🚏', '버스가 떠난 뒤 횡단보도로 가서 건너요'], ['🚌', '버스 바로 앞으로 뛰어 건너요'], ['🚗', '버스 뒤로 돌아 찻길을 건너요']], why: '버스 앞뒤로 건너면 다른 차가 나를 볼 수 없어요. 버스가 떠난 뒤 횡단보도로 가요.', good: '버스가 떠날 때까지 기다렸어요.' },
  ];
  const TRAIN_SIT = [
    { id: 'tseat', ask: '기차에서 내 자리에 다른 사람이 앉아 있어요. 어떻게 할까요?', opts: [['🎫', '표를 보여 드리며 "제 자리인 것 같아요" 하고 공손히 말해요'], ['😠', '비키라고 소리쳐요'], ['🧍', '아무 말 못 하고 서서 가요']], why: '표에 적힌 자리를 함께 확인하면 돼요. 공손하게 말하면 금방 풀려요.', good: '표를 함께 보고 자리를 찾았어요.' },
    { id: 'tyield', ask: '아기를 안은 아주머니가 서 계세요. 나는 자리에 앉아 있어요. 어떻게 할까요?', opts: [['🙋', '"여기 앉으세요" 하고 자리를 내어 드려요'], ['🙈', '창밖만 봐요'], ['🎮', '놀이에 빠진 척해요']], why: '아기를 안고 서 있으면 힘들고 위험해요. 자리를 내어 드려요.', good: '아주머니가 고맙다고 하셨어요.' },
    { id: 'tquiet', ask: '기차 안에서 전화가 왔어요. 어떻게 할까요?', opts: [['🚪', '작은 소리로 짧게 받거나, 칸 사이 통로에 나가서 받아요'], ['📣', '자리에서 큰 소리로 오래 통화해요'], ['🔊', '스피커로 받아요']], why: '기차 칸은 여럿이 쉬는 곳이에요. 통화는 짧고 작게, 길면 통로에서 해요.', good: '통로에 나가서 짧게 받았어요.' },
    { id: 'ttrash', ask: '기차에서 간식을 먹고 쓰레기가 남았어요. 어떻게 할까요?', opts: [['🗑️', '가지고 내려서 쓰레기통에 버려요'], ['💺', '자리 밑에 밀어 넣어요'], ['🪟', '창밖으로 던져요']], why: '내 쓰레기는 내가 가지고 내려요. 다음 사람도 깨끗한 자리에 앉을 수 있어요.', good: '쓰레기를 챙겨서 내렸어요.' },
    { id: 'tgap', ask: '기차에서 내릴 때, 기차와 타는 곳 사이에 틈이 있어요. 어떻게 할까요?', opts: [['👣', '발밑을 보고 틈을 넘어 천천히 내려요'], ['🏃', '뛰어서 내려요'], ['📱', '화면을 보면서 내려요']], why: '틈에 발이 빠지면 크게 다쳐요. 발밑을 보고 천천히 내려요.', good: '발밑을 보고 내렸어요.' },
  ];
  const FERRY_SIT = [
    { id: 'frail', ask: '배가 떠났어요! 물고기가 보일 것 같아요. 어떻게 할까요?', opts: [['🧍', '난간 안쪽에서 손잡이를 잡고 봐요'], ['🙆', '난간 밖으로 몸을 쭉 내밀어요'], ['🧗', '난간 위에 올라가요']], why: '난간에 기대거나 올라가면 물에 빠질 수 있어요. 안쪽에서 손잡이를 잡고 봐요.', good: '난간 안쪽에서 봤어요.' },
    { id: 'frun', ask: '배 바닥이 물에 젖어 미끄러워요. 어떻게 할까요?', opts: [['🚶', '뛰지 않고 천천히 걸어요'], ['🏃', '신나게 뛰어다녀요'], ['⛸️', '미끄럼을 타요']], why: '젖은 배 바닥은 아주 미끄러워요. 뛰면 넘어지거나 물에 빠질 수 있어요.', good: '천천히 걸었어요.' },
    { id: 'fvest', ask: '구명조끼가 답답해요. 어떻게 할까요?', opts: [['🦺', '배에서 내릴 때까지 벗지 않아요'], ['👕', '벗어서 옆에 둬요'], ['🔓', '버클만 풀어 둬요']], why: '구명조끼는 버클을 채우고 있어야 물에 빠졌을 때 나를 띄워 줘요.', good: '조끼를 끝까지 입고 있었어요.' },
    { id: 'fsick', ask: '배가 출렁여서 속이 울렁거려요. 어떻게 할까요?', opts: [['🌅', '자리에 앉아 먼 곳을 보고, 어른께 말해요'], ['📱', '화면을 계속 봐요'], ['🏃', '돌아다녀요']], why: '멀미가 날 때는 먼 수평선을 보면 나아져요. 참지 말고 어른께 말해요.', good: '먼 곳을 보니 괜찮아졌어요.' },
    { id: 'fhelp', ask: '누군가 물에 빠진 것을 봤어요! 어떻게 할까요?', opts: [['📣', '"사람이 빠졌어요!" 하고 크게 외쳐 어른과 선장님께 알려요'], ['🏊', '내가 뛰어들어 구해요'], ['🙈', '무서워서 못 본 척해요']], why: '물에 뛰어들면 나도 위험해요. 크게 외쳐서 어른에게 알리고, 구명 튜브를 던져 주도록 해요.', good: '크게 외쳐 알렸어요.' },
  ];
  // 자전거 안전 길: 다섯 곳마다 두 가지(탈 때마다 번갈아 나온다)
  const BIKE = [
    [CH('안전모는 어떻게 써야 할까요?', [['⛑️', '이마를 덮게 쓰고 턱끈을 딸깍 채워요'], ['🧢', '뒤로 젖혀서 걸쳐 써요'], ['🎒', '가방에 넣고 타요']], '턱끈을 채우지 않은 안전모는 넘어질 때 벗겨져요.'),
      CH('자전거를 타기 전에 무엇을 살펴볼까요?', [['🔧', '브레이크가 잘 잡히는지, 바퀴에 바람이 있는지'], ['🎨', '자전거 색깔이 예쁜지'], ['🏁', '누가 더 빠른지']], '브레이크와 바퀴는 탈 때마다 살펴요. 멈출 수 있어야 안전해요.')],
    [CH('왼쪽으로 돌 거예요. 뒤에 오는 사람에게 어떻게 알릴까요?', [['👈', '왼팔을 옆으로 쭉 펴요'], ['🙅', '아무 표시 없이 휙 돌아요'], ['👋', '두 손을 다 놓고 흔들어요']], '돌기 전에 팔로 미리 알려야 뒤에 오는 사람이 준비할 수 있어요.'),
      U(CH('멈출 거예요. 뒤에 오는 사람에게 어떻게 알릴까요?', [['✋', '한 팔을 아래로 비스듬히 내려 알리고 천천히 멈춰요'], ['🛑', '갑자기 꽉 멈춰요'], ['🔔', '종만 계속 울려요']], '갑자기 멈추면 뒤에서 부딪쳐요. 미리 알리고 천천히 멈춰요.'), null,
        RD('수신호 안내: 왼쪽으로 돌 때는 왼팔을 수평으로 편다. 오른쪽으로 돌 때는 오른팔을 수평으로 편다. 멈출 때는 팔을 45도 아래로 내린다. 신호는 돌기 30미터 전부터 한다.', '오른쪽으로 돌 때의 수신호로 알맞은 것은 무엇일까요?', [['👉', '오른팔을 수평으로 펴요'], ['👈', '왼팔을 수평으로 펴요'], ['✋', '팔을 아래로 내려요']], '안내문대로, 오른쪽으로 돌 때는 오른팔을 수평으로 펴요.'))],
    [CH('횡단보도를 건너야 해요. 자전거는 어떻게 할까요?', [['🚶', '내려서 자전거를 끌고 걸어서 건너요'], ['🚴', '탄 채로 빠르게 건너요'], ['🤸', '한 발만 올리고 타고 건너요']], '횡단보도는 걷는 사람의 길이에요. 자전거에서 내려 끌고 건너요.'),
      U(CH('빨간불이에요. 어디에서 기다릴까요?', [['🧍', '찻길에서 한 걸음 물러나 보도 위에서 기다려요'], ['🚴', '찻길에 앞바퀴를 내려놓고 기다려요'], ['🏁', '차가 안 오면 그냥 건너요']], '찻길 가까이에 서 있으면 돌아가는 차에 부딪칠 수 있어요.'), null,
        RD('횡단보도 옆에 자전거 그림이 그려진 길을 "자전거 횡단도"라고 합니다. 자전거 횡단도에서는 자전거를 타고 건널 수 있습니다. 자전거 횡단도가 없는 횡단보도에서는 내려서 끌고 건넙니다.', '자전거를 탄 채로 건널 수 있는 곳은 어디일까요?', [['🚲', '자전거 횡단도가 있는 곳'], ['🚶', '모든 횡단보도'], ['🚗', '찻길 어디든']], '자전거 횡단도가 따로 있을 때만 타고 건널 수 있어요.'))],
    [CH('앞에 걸어가는 사람들이 있어요. 어떻게 할까요?', [['🔔', '속도를 줄이고 "지나갈게요" 하고 알린 뒤 천천히 지나가요'], ['💨', '사이로 빠르게 빠져나가요'], ['📣', '비키라고 소리쳐요']], '걷는 사람이 먼저예요. 속도를 줄이고 미리 알려요.'),
      CH('길가에 서 있는 차 옆을 지나가요. 무엇을 조심할까요?', [['🚪', '문이 갑자기 열릴 수 있으니 떨어져서 천천히 지나가요'], ['🚗', '차에 바짝 붙어서 지나가요'], ['👀', '차 안을 구경하며 지나가요']], '서 있는 차의 문이 갑자기 열릴 수 있어요. 한 팔 넘게 떨어져서 지나가요.')],
    [CH('자전거를 타면서 음악을 듣고 싶어요. 어떻게 할까요?', [['👂', '탈 때는 이어폰을 빼고 둘레 소리를 들어요'], ['🎧', '두 귀에 꽂고 크게 들어요'], ['📱', '화면을 보며 타요']], '차 소리와 종소리를 들을 수 있어야 피할 수 있어요.'),
      U(CH('해가 져서 어두워졌어요. 어떻게 할까요?', [['💡', '등을 켜고 밝은 옷을 입어요. 너무 어두우면 끌고 가요'], ['🌙', '어두워도 그냥 타요'], ['💨', '빨리 가려고 더 세게 밟아요']], '어두우면 차가 나를 못 봐요. 불빛과 밝은 옷으로 나를 보이게 해요.'), null,
        CH('비가 와서 길이 젖었어요. 브레이크는 어떻게 잡을까요?', [['🌧️', '평소보다 일찍, 여러 번 나누어 살살 잡아요'], ['🛑', '멈출 곳 바로 앞에서 꽉 잡아요'], ['🚴', '젖은 날에도 똑같이 타요']], '젖은 길에서는 멈추는 데 거리가 더 필요하고, 꽉 잡으면 미끄러져요.'))],
  ];
  const BUSQ = [
    U(CH('버스 정류장에서는 어떻게 기다릴까요?', [['🧍', '온 차례대로 줄을 서서, 찻길에서 한 걸음 물러나 기다려요'], ['🏃', '찻길에 내려가서 버스가 오는지 봐요'], ['💨', '버스가 오면 먼저 뛰어가요']], '줄을 서고 찻길에서 물러나 있어야 안전해요.'),
      K('ttnext', '지금은 {now}이에요. 정류장 시간표에 버스가 {list}에 온다고 적혀 있어요. 다음 버스까지 몇 분 남았을까요?', { unit: '분' })),
    CH('버스 문이 열렸어요. 누가 먼저일까요?', [['🚪', '내리는 사람이 다 내린 뒤에 차례로 타요'], ['🏃', '타는 사람이 먼저 밀고 들어가요'], ['🤷', '아무나 먼저 가요']], '내리는 사람이 먼저 내려야 타는 사람도 편하게 탈 수 있어요.'),
    U(CH('버스를 탈 때 기사님께 뭐라고 할까요?', [['🙇', '"안녕하세요" 하고 인사하고 요금을 내요'], ['😶', '아무 말 없이 지나가요']], '인사 한마디가 버스 안을 기분 좋게 해요.'),
      K('fare', '버스에 어른 {a}명, 어린이 {c}명이 타요. 어른 요금은 별 {pa}개, 어린이 요금은 별 {pc}개예요. 요금은 모두 얼마일까요?', { unit: '개' })),
  ];
  const SEA = [{ id: 'kelp', name: '미역 다발', icon: '🌿', buy: 3, sell: 5 }, { id: 'clam', name: '조개', icon: '🐚', buy: 4, sell: 7 }, { id: 'anchovy', name: '멸치', icon: '🐟', buy: 5, sell: 8 }, { id: 'salt', name: '소금 자루', icon: '🧂', buy: 6, sell: 9 }];
  const SAFE = [['cross', '🚦', `초록불에 횡단보도 건너기 ${NEED_CROSS}번`], ['bus', '🚌', '차례를 지켜 버스 타기'], ['train', '🚆', '표를 사서 기차 타기'], ['ferry', '⛴️', '구명조끼 입고 배 타기'], ['bike', '🚲', '자전거 안전 길 한 바퀴']];
  const M_BOARD = { title: '🚌 버스 타기', art: 'wk_bus', emoji: '🚌', verb: '하기', steps: ['차례대로 줄을 서요', '버스가 완전히 설 때까지 기다려요', '내리는 사람이 먼저 내려요', '"안녕하세요" 하고 요금을 내요', '손잡이를 잡거나 자리에 앉아요'] };
  const M_BOARD2 = { title: '🚌 버스 타기', art: 'wk_bus', emoji: '🚌', verb: '하기', steps: ['줄을 서서 기다려요', '내리는 사람 다음에 타요', '요금을 내고 손잡이를 잡아요'] };
  const M_GATE = { title: '🎫 개찰구 지나기', art: 'tr_gate', emoji: '🎫', verb: '하기', steps: ['표를 꺼내요', '개찰구에 표를 대요', '문이 열리면 한 사람씩 지나가요', '표를 주머니에 잘 넣어 둬요'] };
  const M_VEST = { title: '🦺 구명조끼 입기', art: 'tr_vest', emoji: '🦺', verb: '하기', steps: ['몸에 맞는 조끼를 골라요', '두 팔을 넣어 입어요', '버클을 위에서부터 딸깍 채워요', '끈을 당겨 몸에 꼭 맞게 조여요', '호루라기가 달려 있는지 봐요'] };
  const M_HELMET = { title: '🚲 탈 준비 하기', art: 'tr_rack', emoji: '⛑️', verb: '하기', steps: ['안전모를 이마를 덮게 써요', '턱끈을 딸깍 채워요', '브레이크를 잡아 봐요', '바퀴를 눌러 바람을 봐요', '종을 따르릉 울려 봐요'] };
  const M_CLIMB = { title: '🗼 등대 오르기', art: 'tr_lighthouse', emoji: '🗼', verb: '오르기', steps: ['문을 열고 들어가요', '난간을 잡고 빙글빙글 계단을 올라요', '한 칸씩, 뛰지 않고 올라요', '꼭대기 등불 방에 닿았어요!'] };

  // ── 기록 ───────────────────────────────────────────────────
  function tr() {
    const t = C.T(); if (!t.tr || typeof t.tr !== 'object') t.tr = {};
    const s = t.tr;
    ['bus', 'train', 'ferry', 'bike', 'cross', 'safe', 'cargo', 'buy', 'sit'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
    ['bus', 'train', 'ferry', 'bike'].forEach((k) => { s[k].n = s[k].n || 0; });
    s.cross.ok = s.cross.ok || 0; s.cross.red = s.cross.red || 0; s.cost = s.cost || 0; s.fare = s.fare || 0;
    if (s.buy.d !== C.today()) s.buy = { d: C.today(), n: 0 };
    return s;
  }
  const tier = () => window.Grow.tier();
  const cargoN = () => Object.values((C.T().tr || {}).cargo || {}).reduce((a, b) => a + b, 0);
  const hprice = (g) => g.buy + ((C.hash(`${C.today()}|sea|${g.id}`) % 3) - 1); // 바다 마을 값은 날마다 하나씩 오르내린다(언제나 우리 마을 값보다 싸다)
  const stat = (g, miss) => { const s = C.gstat(g); s.req++; if (miss) s.hint++; else s.ok++; };
  /** 탈것에서 만나는 일 하나를 묻는다 */
  function sit(S, title, whoK) {
    const P = PEOPLE[whoK];
    return C.quiz({ title, ask: S.ask, opts: S.opts, ok: 0, why: S.why, good: S.good, who: P ? P.name : undefined, whoPic: P ? C.pic(P.art, P.emoji) : undefined }).then((r) => {
      if (!r.skip) { const s = tr(), e = s.sit[S.id] || (s.sit[S.id] = [0, 0]); e[r.miss ? 1 : 0]++; stat('manner', r.miss); if (/yield/.test(S.id)) s.yield = (s.yield || 0) + 1; }
      return r;
    });
  }
  function ride(o, then) {
    C.overlay(`<h2>${o.title}</h2><div class="tr-ride ${o.cls || ''}"><i class="tr-bg"></i><span class="tr-veh">${C.pic(o.art, o.emoji, 'wide')}</span></div><p>${o.text}</p><button class="big-btn go" data-trgo>${o.go || '내리기 ▶'}</button>`, (e) => { if (!e.target.closest('[data-trgo]')) return; C.sfx('tap'); C.closeOverlay(); then(); });
    C.later(300, () => C.say(o.text));
  }
  function safe(k) {
    const s = tr();
    if (!s.safe[k]) s.safe[k] = C.today();
    C.api.persist();
    if (!s.badge && SAFE.every((x) => s.safe[x[0]])) { s.badge = C.today(); C.addCoins(BADGE_STARS); C.api.persist(); badgeShow(0); }
  }
  function badgeShow(n) {
    if (document.querySelector('#town .vl-over') || C.view() !== 'home') { if (n < 12) C.later(2500, () => badgeShow(n + 1)); return; }
    C.hud(); C.sfx('fanfare'); C.api.confetti(60);
    C.overlay(`<h2>🚦 교통 안전 배지</h2><span class="vl-built">🏅</span><p>횡단보도 · 버스 · 기차 · 배 · 자전거의 약속을 모두 지켰어요!</p><p class="vl-prize">교통 안전 배지와 ⭐ 별 ${BADGE_STARS}개를 받았어요.</p><button class="big-btn go" data-x>좋아요!</button>`);
    C.say('교통 안전 배지를 받았어요! 약속을 아는 것보다, 날마다 지키는 것이 진짜 안전이에요.');
  }
  function onCross(k, mine) {
    const s = tr();
    if (k === 'ok') { s.cross.ok++; if (mine && (s.cross.ok === 1 || s.cross.ok % 5 === 0)) C.tell('초록불에 잘 건넜어요! 건널 때는 뛰지 않고, 차가 멈췄는지 살펴요.'); if (VW.data().road.ok + s.cross.ok >= NEED_CROSS) safe('cross'); }
    else { s.cross.red++; if (mine) { C.sfx('nope'); C.tell(k === 'red' ? '빨간불이에요! 멈춰서 초록불을 기다려요.' : '초록불이 깜빡여요. 곧 빨간불이 되니 다음 신호를 기다려요.', '지킴이 선생님'); } }
    C.api.persist();
  }
  function bookSheet() {
    const s = tr();
    C.overlay(`<h2>🚦 교통 안전 수첩</h2><div class="tr-safe">${SAFE.map((x) => `<div class="${s.safe[x[0]] ? 'ok' : ''}"><i>${x[1]}</i><b>${x[2]}</b><em>${s.safe[x[0]] ? '✅' : x[0] === 'cross' ? `${Math.min(s.cross.ok + VW.data().road.ok, NEED_CROSS)}/${NEED_CROSS}` : '아직'}</em></div>`).join('')}</div><p class="${s.badge ? 'vl-prize' : 'vl-sub'}">${s.badge ? '🏅 교통 안전 배지를 받았어요!' : `다섯 가지를 모두 해 보면 교통 안전 배지와 ⭐ ${BADGE_STARS}개를 받아요.`}</p><button class="big-btn go" data-x>알겠어요!</button>`);
    C.say(s.badge ? '교통 안전 배지를 받았어요!' : '다섯 가지를 모두 해 보면 교통 안전 배지를 받아요.');
  }

  // ── 버스 ───────────────────────────────────────────────────
  const STOPS = { village: { name: '마을', icon: '🏡', at: [2930, 530], arrive: [2995, 640] }, works: { name: '일터 거리', icon: '💼', at: [2780, 700], arrive: [2780, 770] }, street: { name: '상점 거리', icon: '🛍️', at: [800, 1010], arrive: [800, 940] } };
  function busSheet(from) {
    if (C.errand()) { C.sfx('pop'); return C.tell('하던 것을 먼저 마쳐요. 별표가 뜬 곳으로 가요.'); }
    const s = tr(), dest = Object.keys(STOPS).filter((k) => k !== from);
    C.overlay(`<h2>🚌 버스 정류장</h2><div class="wk-mini"><span class="wk-mini-pic">${C.pic('wk_bus', '🚌', 'wide')}</span></div><p>어디로 갈까요? 요금은 ⭐ ${FARE.bus}개예요.</p><div class="tr-dests">${dest.map((k) => `<button class="tr-dest" data-trb="${k}"><i>${STOPS[k].icon}</i><b>${STOPS[k].name}</b></button>`).join('')}</div><p class="vl-sub">걸어서 가는 길은 언제나 그대로 있어요.</p>`, (e) => {
      const b = e.target.closest('[data-trb]');
      if (!b) return;
      const to = b.dataset.trb;
      if (C.stars() < FARE.bus) { C.sfx('nope'); return C.say('별이 모자라요. 오늘은 걸어서 가요. 걷는 것도 좋은 운동이에요.'); }
      C.sfx('good'); C.closeOverlay();
      const first = s.bus.d !== C.today();
      const board = () => VW.runMini(first ? M_BOARD : M_BOARD2, () => C.pay(FARE.bus, '버스 요금', (ok) => {
        if (!ok) return C.payFail();
        C.hud();
        const S = BUS_SIT[s.bus.n % BUS_SIT.length];
        sit(S, '🚌 버스 안에서', null).then(() => ride({ title: `🚌 ${STOPS[to].name} 가는 버스`, art: 'wk_bus', emoji: '🚌', text: `부릉부릉! ${STOPS[to].name}에 다 왔어요. 벨을 누르고, 버스가 멈춘 뒤에 일어나요.` }, () => {
          s.bus.n++; s.bus.d = C.today(); safe('bus');
          C.travel(to, STOPS[to].arrive, () => C.tell(`${STOPS[to].name}에 내렸어요. "감사합니다" 하고 인사했어요.`));
        }));
      }));
      if (!first) return board();
      C.runSteps({ id: 'tr_bus', title: '🚌 버스 타기', g: 'habit', who: { name: '버스 정류장', pic: C.pic('wk_busstop', '🚏'), go: '네, 알아요!' }, ask: '버스를 타기 전에 약속을 하나 생각해 봐요.', steps: [BUSQ[s.bus.n % BUSQ.length]], end: () => { C.show('home'); board(); } });
    });
    C.later(300, () => C.say(`어디로 갈까요? 요금은 별 ${FARE.bus}개예요.`));
  }
  const stopEnt = (k) => { const S = STOPS[k]; return C.box(C.art('wk_busstop', S.at[0], S.at[1], 230, { id: 'tr_stop', name: '버스 정류장', nameSize: 17, emoji: '🚏', nameBg: 'rgba(232,240,255,.95)', label: '🚌 버스 타기', act: () => { C.sfx('good'); busSheet(k); } }), 0.7, 0.16); };

  // ── 기차역(안) ──────────────────────────────────────────────
  const RW = 1600, RH = 1120, WALL = 330, PX = 1060;
  function paintSta(x) {
    VW.paintRoom(x, { wall: '#e3edf5', floor: ['#dccfb8', '#d0c2a8'] });
    x.fillStyle = '#bfe6f7'; x.fillRect(PX, 0, RW - PX, WALL);
    x.fillStyle = '#e8f6fd'; [[1150, 70, 60], [1400, 110, 46], [1520, 60, 34]].forEach(([cx, cy, r]) => { x.beginPath(); x.ellipse(cx, cy, r * 1.6, r * 0.6, 0, 0, 7); x.fill(); });
    x.fillStyle = '#9aa0aa'; x.fillRect(PX, WALL - 44, RW - PX, 44);
    x.fillStyle = '#6b4a2e'; for (let cx = PX + 10; cx < RW; cx += 44) x.fillRect(cx, WALL - 40, 20, 34);
    x.fillStyle = '#d7dbe2'; x.fillRect(PX, WALL - 34, RW - PX, 6); x.fillRect(PX, WALL - 14, RW - PX, 6);
    x.fillStyle = '#c9ced6'; x.fillRect(PX, WALL, RW - PX, RH - WALL);
    x.fillStyle = '#bcc2cb'; for (let y = WALL; y < RH; y += 90) x.fillRect(PX, y, RW - PX, 3);
    x.fillStyle = '#f4d35e'; x.fillRect(PX, WALL + 96, RW - PX, 14);
    x.fillStyle = '#8f6a43'; x.fillRect(PX - 8, 0, 16, WALL + 40); x.fillRect(PX - 8, 0, RW - PX + 8, 18);
  }
  const sta = () => ({ id: 'sta', rev: '1', indoor: 1, name: '기차역', w: RW, h: RH, bg: '#dccfb8', walk: [70, WALL + 14, RW - 70, RH - 14], ground: { base: 'meadow', paint: paintSta }, blocks: [[0, 0, RW, WALL]], exits: [{ x: 700, y: RH - 40, w: 200, h: 60, to: 'street', at: [2700, 780] }], deco: [] });
  const SST = { board: [260, 410, 'tr_board', 200, '기차 시간표', '🕐'], ticket: [620, 410, 'tr_ticket', 220, '표 사는 곳', '🎫'], gate: [1000, 720, 'tr_gate', 120, '개찰구', '🚪'], train: [1330, 380, 'tr_train', 230, '바다 마을 가는 기차', '🚆'] };
  function staEnts() {
    const out = [], busy = !!C.errand(), P = PEOPLE.conductor;
    Object.keys(SST).forEach((k) => { const v = SST[k], e = C.art(v[2], v[0], v[1], v[3], { id: `tr_s_${k}`, name: v[4], nameSize: 17, emoji: v[5], reach: k === 'train' ? 190 : undefined, noShadow: k === 'train' ? 1 : undefined, label: `👀 ${v[4]} 보기`, act: () => { C.sfx('pop'); C.tell(k === 'train' ? '기차를 타려면 먼저 역무원 아저씨께 가서 표를 사요.' : `${v[4]}${C.batchim(v[4]) ? '이에요' : '예요'}. 역무원 아저씨께 가면 기차 타는 법을 알려 주세요.`); } }); e.col = { box: [Math.round(e.w * 0.7), Math.round(Math.min(56, e.h * 0.2))] }; out.push(e); });
    out.push(C.art(P.art, 800, 560, 176, { id: 'tr_s_man', name: P.name, emoji: P.emoji, col: { r: 22 }, badge: busy ? null : '🎫', label: '🎫 기차 타는 법 듣기', act: () => { C.sfx('good'); if (C.errand()) return C.tell('하던 것을 먼저 마쳐요. 별표가 뜬 곳으로 가요.', P.name); trainSheet(); } }));
    out.push({ id: 'tr_sdoor', x: 800, y: RH - 20, h: 60, w: 60, emoji: '🚪', name: '나가는 문', nameSize: 16, noShadow: 1, reach: 120, to: 'street', label: '🚪 밖으로 나가기', act: () => C.travel('street', [2700, 780]) });
    return out;
  }
  function trainSheet() {
    const P = PEOPLE.conductor;
    C.overlay(`<h2>🚆 바다 마을 가는 기차</h2><div class="wk-card"><span class="vl-npc small">${C.pic(P.art, P.emoji)}</span><div><b>왕복표 ⭐ ${FARE.train}개</b><em>돌아오는 기차는 표를 다시 사지 않아요</em></div></div><p>바다 마을에는 등대와 어시장이 있어요. 시간표를 보고, 표를 사고, 개찰구를 지나 기차를 타요.</p><button class="big-btn go" data-trt>기차를 탈래요</button>`, (e) => {
      if (!e.target.closest('[data-trt]')) return;
      if (C.stars() < FARE.train) { C.sfx('nope'); return C.say(`별이 모자라요. 왕복표는 별 ${FARE.train}개예요. 다음에 타요.`); }
      C.closeOverlay(); C.startErrand(trainDef(), 'job');
    });
    C.later(300, () => C.say(`바다 마을 가는 기차예요. 왕복표는 별 ${FARE.train}개예요.`));
  }
  function trainDef() {
    const P = PEOPLE.conductor, w = { whoName: P.name };
    return { id: 'tr_train', g: 'habit', name: '기차 타고 바다 마을 가기', icon: '🚆', npc: null, intro: '기차를 타려면 차례가 있어요. 시간표 보기, 표 사기, 개찰구 지나기, 노란 선 뒤에서 기다리기!', done: '',
      stages: [
        { k: 'go', at: 'tr_s_board', label: '🕐 시간표 보기', say: '시간표에는 기차가 떠나는 시각이 차례대로 적혀 있어요.' },
        { k: 'ask', step: U(CH('기차 시간표에서 무엇을 알 수 있을까요?', [['🕐', '기차가 몇 시에 떠나는지'], ['🍱', '오늘 점심이 무엇인지'], ['🌧️', '내일 비가 오는지']], '시간표를 보면 언제 떠나는지 알아서 늦지 않게 준비할 수 있어요.'),
          K('ttnext', '지금은 {now}이에요. 바다 마을 가는 기차는 {list}에 떠나요. 다음 기차까지 몇 분 남았을까요?', { unit: '분' }),
          K('elapsed', '기차가 {from}에 떠나서 {to}에 바다 마을에 닿아요. 기차를 타고 가는 시간은 몇 분일까요?', { unit: '분' })) },
        { k: 'go', at: 'tr_s_ticket', label: '🎫 표 사기', say: '"바다 마을 가는 어린이 왕복표 한 장 주세요." 표를 받았어요!', whoName: P.name, run: (fin) => C.pay(FARE.train, '기차표(왕복)', () => { C.hud(); tr().fare = FARE.train; fin(); }) },
        { k: 'ask', step: U(CH('표를 살 때 어떻게 말할까요?', [['🙇', '"바다 마을 가는 표 한 장 주세요" 하고 또렷이 말해요'], ['👉', '손가락으로 가리키기만 해요'], ['😶', '돈만 내밀어요']], '어디로 가는지, 몇 장인지 또렷이 말하면 바른 표를 받을 수 있어요.'),
          K('fare', '가족이 함께 기차를 타요. 어른 {a}명, 어린이 {c}명이에요. 어른 표는 별 {pa}개, 어린이 표는 별 {pc}개예요. 표 값은 모두 얼마일까요?', { unit: '개' })) },
        { k: 'go', at: 'tr_s_gate', label: '🚪 개찰구 지나기', say: '삑! 문이 열려서 지나왔어요. 표는 내릴 때까지 잘 넣어 둬요.', mini: M_GATE, run: (fin) => VW.runMini(M_GATE, fin) },
        { k: 'ask', step: CH('기차를 기다릴 때는 어디에 서 있을까요?', [['🟨', '노란 선 뒤에서 기다려요'], ['🛤️', '기찻길 가까이에서 기차가 오는지 봐요'], ['🏃', '타는 곳에서 뛰어놀아요']], '기차가 들어올 때 센 바람이 불어요. 노란 선 뒤에 서 있어야 안전해요.') },
        Object.assign({ k: 'go', at: 'tr_s_train', label: '🚆 기차 타기', say: '내리는 사람이 먼저예요. 다 내린 뒤에 발밑을 보고 탔어요.' }, w),
      ],
      finish: () => { const s = tr(); sit(TRAIN_SIT[s.train.n % TRAIN_SIT.length], '🚆 기차 안에서', 'conductor').then(() => ride({ title: '🚆 바다 마을 가는 기차', art: 'tr_train', emoji: '🚆', text: '칙칙폭폭! 창밖으로 들판과 바다가 지나가요. 바다 마을 역에 다 왔어요.' }, () => { s.train.n++; safe('train'); C.travel('harbor', HSTART, () => C.tell('바다 마을에 왔어요! 등대와 어시장이 있어요. 길을 건널 때는 횡단보도에서 초록불을 기다려요.')); })); } };
  }
  function trainBack() {
    if (C.errand()) { C.sfx('pop'); return C.tell('하던 것을 먼저 마쳐요. 별표가 뜬 곳으로 가요.'); }
    C.overlay(`<h2>🚆 마을로 돌아가는 기차</h2><div class="wk-mini"><span class="wk-mini-pic">${C.pic('tr_train', '🚆', 'wide')}</span></div><p>왕복표가 있으니 표를 다시 사지 않아요. 개찰구를 지나, 노란 선 뒤에서 기다렸다가 타요.</p><button class="big-btn go" data-trt>기차를 탈래요</button>`, (e) => {
      if (!e.target.closest('[data-trt]')) return;
      C.closeOverlay();
      VW.runMini(M_GATE, () => { const s = tr(); sit(TRAIN_SIT[(s.train.n + 2) % TRAIN_SIT.length], '🚆 기차 안에서', 'conductor').then(() => ride({ title: '🚆 우리 마을 가는 기차', art: 'tr_train', emoji: '🚆', text: '칙칙폭폭! 상점 거리 기차역에 다 왔어요. 두고 내리는 것이 없는지 살펴요.' }, () => C.travel('street', [2700, 780], () => C.tell(cargoN() ? '상점 거리에 돌아왔어요. 실어 온 바다 물건은 기차역 옆 화물 창구에 팔 수 있어요.' : '상점 거리에 돌아왔어요.')))); });
    });
    C.later(300, () => C.say('왕복표가 있으니 표를 다시 사지 않아요.'));
  }

  // ── 바다 마을 ──────────────────────────────────────────────
  const HW = 3000, HH = 1900, SEA_Y = 1540, HSTART = [420, 740];
  const HR = { y0: 800, y1: 960, cross: [700, 1500, 2300], cw: 150, w: HW };
  const HP = { station: [420, 640], market: [1900, 1450], light: [2740, 1460], pier: [520, 1500], rack: [1180, 1150], board: [1640, 1450] };
  function paintSea(x) {
    x.fillStyle = '#f3e2b3'; x.fillRect(0, SEA_Y - 40, HW, 50);
    const g = x.createLinearGradient(0, SEA_Y, 0, HH); g.addColorStop(0, '#7fd0ee'); g.addColorStop(1, '#3f9fd0'); x.fillStyle = g; x.fillRect(0, SEA_Y, HW, HH - SEA_Y);
    x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 5; x.lineCap = 'round';
    for (let r = 0; r < 5; r++) for (let cx = 60 + (r % 2) * 110; cx < HW; cx += 230) { const y = SEA_Y + 34 + r * 66; x.beginPath(); x.moveTo(cx, y); x.quadraticCurveTo(cx + 30, y - 12, cx + 60, y); x.stroke(); }
    x.fillStyle = 'rgba(255,255,255,.8)'; x.fillRect(0, SEA_Y - 2, HW, 6);
  }
  function harbor(st) {
    const stone = (pts, w) => ({ pts, w, type: 'stone' }), EP = WD.EP, V = WD.V;
    const a = { id: 'harbor', rev: `1${st.season || ''}`, name: '바다 마을', w: HW, h: HH, walk: [40, 330, HW - 40, SEA_Y - 44],
      ground: { base: WD.seasonal('meadow', st.season), extra: (x) => { VW.paintRoad(x, HR); paintSea(x); },
        paths: [stone([[0, 730], [HW, 730]], 112), stone([[0, 1030], [HW, 1030]], 112), stone([[200, 1450], [2860, 1450]], 100)].concat(HR.cross.map((cx) => stone([[cx, 1030], [cx, 1450]], 84)), [[420, 640], [1100, 640], [1900, 640]].map(([x, y]) => stone([[x, y + 6], [x, 730]], 84))) },
      blocks: VW.roadBlocks(HR), exits: [] };
    a.deco = [150, 760, 1500, 2300, 2880].map((x, i) => ({ x, y: 300 - (i % 2) * 14, h: 250 + (i % 3) * 20, src: EP(['prop_tree_a', 'prop_tree_b', 'prop_tree_c'][i % 3]), deco: 1 }))
      .concat([[260, 700], [1300, 700], [2100, 700], [2700, 700], [960, 1090], [1760, 1090], [2560, 1090], [300, 1400], [1400, 1400], [2400, 1400]].map(([x, y]) => ({ x, y, h: 190, src: V('prop_lamp'), col: { r: 12 }, glow: 230, glowY: 0.86, deco: 1 })))
      .concat([[900, 1280], [2080, 1240], [2560, 1300], [200, 1220]].map(([x, y], i) => ({ x, y, h: 220, src: EP(['prop_tree_b', 'prop_tree_c', 'prop_tree_a'][i % 3]), col: { r: 24 }, deco: 1 })))
      .concat([[1420, 1180], [860, 660], [1560, 660], [2500, 660], [2960, 1100], [340, 1120]].map(([x, y]) => ({ x, y, h: 54, src: EP('prop_flowers'), deco: 1 })))
      .concat([[1060, 1420], [2260, 1420]].map(([x, y]) => ({ x, y, h: 84, src: V('prop_bench'), col: { box: [80, 26] }, deco: 1 })))
      .concat([[2130, 1470], [1700, 1480]].map(([x, y]) => ({ x, y, h: 86, src: V('tr_crate'), col: { r: 22 }, deco: 1 })));
    return a;
  }
  function harborEnts(deco) {
    const out = [], s = tr(), busy = !!C.errand();
    out.push(C.box(C.art('tr_bld_sta2', HP.station[0], HP.station[1], 320, { id: 'tr_h_station', name: '바다 마을 역', emoji: '🚉', nameBg: 'rgba(232,240,255,.95)', glow: 190, glowY: 0.42, label: '🚆 마을로 가는 기차 타기', act: () => { C.sfx('good'); trainBack(); } })));
    out.push(C.box(C.art('tr_house_a', 1100, 640, 270, { id: 'tr_h_ha', deco: 1 })), C.box(C.art('tr_house_b', 1900, 640, 270, { id: 'tr_h_hb', deco: 1 })), C.box(C.art('tr_house_a', 2600, 640, 250, { id: 'tr_h_hc', deco: 1 })));
    out.push(C.box(C.art('tr_bld_fish', HP.market[0], HP.market[1], 300, { id: 'tr_h_market', name: '어시장', emoji: '🐟', nameBg: 'rgba(255,246,222,.95)', glow: 190, glowY: 0.42, badge: !busy && s.buy.n < CAP ? '🐟' : null, label: '🐟 어시장 구경하기', act: () => { C.sfx('good'); marketSheet(); } })));
    out.push(C.art(PEOPLE.seller.art, HP.market[0] + 210, HP.market[1] + 26, 170, { id: 'tr_h_seller', name: PEOPLE.seller.name, nameSize: 16, emoji: PEOPLE.seller.emoji, col: { r: 20 }, label: '🐟 어시장 구경하기', act: () => { C.sfx('good'); marketSheet(); } }));
    out.push(C.art('tr_board', HP.board[0], HP.board[1], 150, { id: 'tr_h_board', name: '두 마을 값 알림판', nameSize: 16, emoji: '📋', col: { box: [70, 24] }, label: '📋 두 마을 값 견주어 보기', act: () => { C.sfx('pop'); priceBoard(); } }));
    out.push(C.box(C.art('tr_lighthouse', HP.light[0], HP.light[1], 440, { id: 'tr_h_light', name: '등대', emoji: '🗼', nameBg: 'rgba(255,236,170,.96)', glow: 260, glowY: 0.1, badge: !busy && !s.light ? '🗼' : null, label: '🗼 등대에 올라가기', act: () => { C.sfx('good'); lighthouse(); } }), 0.5, 0.12));
    out.push(C.art('tr_rack', HP.rack[0], HP.rack[1], 130, { id: 'tr_h_rack', name: '자전거 안전 길', nameSize: 17, emoji: '🚲', col: { box: [100, 30] }, badge: !busy && !s.safe.bike ? '🚲' : null, label: '🚲 자전거 안전 길 달리기', act: () => { C.sfx('good'); bikeSheet(); } }));
    pierEnts('harbor', HP.pier[0], HP.pier[1]).forEach((e) => out.push(e));
    return out.concat(VW.roadEnts(HR, 'hb', (k) => onCross(k, 1)), deco || []);
  }
  function priceBoard() {
    C.overlay(`<h2>📋 두 마을 값 알림판</h2><table class="st-ledger wide"><thead><tr><th>바다 물건</th><th>바다 마을 값</th><th>우리 마을 값</th><th>한 개에 남는 값</th></tr></thead><tbody>${SEA.map((g) => `<tr><td>${g.icon} ${g.name}</td><td>⭐ ${hprice(g)}</td><td>⭐ ${g.sell}</td><td><b>⭐ ${g.sell - hprice(g)}</b></td></tr>`).join('')}</tbody></table><p class="vl-sub">바다에서 나는 것은 바다 마을에서 싸요. 멀리 실어 가면 찻삯이 들어서, 우리 마을에서는 더 비싸요.</p><button class="big-btn go" data-x>알겠어요!</button>`);
    C.say('바다에서 나는 것은 바다 마을에서 싸요. 멀리 실어 가면 찻삯이 들어서, 우리 마을에서는 더 비싸요.');
  }
  const numOpts = (ok, cands) => { const o = [ok]; cands.concat([ok + 2, ok + 5, ok + 3, ok + 1]).forEach((x) => { if (o.length < 3 && x > 0 && Number.isInteger(x) && !o.includes(x)) o.push(x); }); return o.map((x) => ['⭐', `${x}개`]); };
  // 어시장: 싸게 사서 싣는다(하루 5개까지)
  function marketSheet() {
    const s = tr(), P = PEOPLE.seller, pick = {};
    const draw = () => {
      const n = SEA.reduce((a, g) => a + (pick[g.id] || 0), 0), total = SEA.reduce((a, g) => a + (pick[g.id] || 0) * hprice(g), 0), left = CAP - s.buy.n;
      const expr = SEA.filter((g) => pick[g.id]).map((g) => `${hprice(g)} × ${pick[g.id]}`).join(' + ');
      C.overlay(`<h2>🐟 어시장</h2><div class="tr-rows two">${SEA.map((g) => `<div class="tr-row"><i>${g.icon}</i><b>${g.name}</b><em>여기 ⭐ ${hprice(g)} · 우리 마을 ⭐ ${g.sell}</em><span class="tr-cnt"><button data-trm="${g.id}" aria-label="${g.name} 하나 빼기">−</button><b>${pick[g.id] || 0}</b><button data-trp="${g.id}" aria-label="${g.name} 하나 더">＋</button></span></div>`).join('')}</div>
        <p class="tr-sum">${n ? `${expr} = <b>⭐ ${total}</b>` : left > 0 ? '＋를 눌러 살 것을 골라요.' : '오늘은 다섯 개를 다 실었어요. 내일 또 와요.'}</p><p class="vl-sub">오늘 더 실을 수 있는 것 ${Math.max(0, left - n)}개 · 실은 짐 ${cargoN()}개</p><button class="big-btn go" data-trbuy${n ? '' : ' disabled'}>사서 싣기</button>`, (e) => {
        const p = e.target.closest('[data-trp]'), m = e.target.closest('[data-trm]');
        if (p) { if (n >= left) { C.sfx('pop'); return C.say(left > 0 ? `오늘은 ${left}개까지 실을 수 있어요.` : '오늘은 다섯 개를 다 실었어요. 내일 또 와요.'); } C.sfx('tap'); pick[p.dataset.trp] = (pick[p.dataset.trp] || 0) + 1; return draw(); }
        if (m) { if (pick[m.dataset.trm]) { C.sfx('tap'); pick[m.dataset.trm]--; draw(); } return; }
        if (!e.target.closest('[data-trbuy]') || !n) return;
        if (C.stars() < total) { C.sfx('nope'); return C.say('별이 모자라요. 개수를 줄여 봐요.'); }
        const go = () => C.pay(total, '바다 마을 어시장', (ok) => {
          if (!ok) return C.payFail();
          SEA.forEach((g) => { if (pick[g.id]) s.cargo[g.id] = (s.cargo[g.id] || 0) + pick[g.id]; });
          s.cost += total; s.buy.n += n; C.api.persist(); C.hud(); C.refresh(); C.sfx('coin');
          C.overlay(`<h2>🧾 산 것</h2><span class="vl-npc small">${C.pic(P.art, P.emoji)}</span><p>${SEA.filter((g) => pick[g.id]).map((g) => `${g.icon} ${g.name} ${pick[g.id]}개`).join(' · ')}</p><p class="tr-sum">${expr} = <b>⭐ ${total}</b></p><p class="vl-sub">상점 거리 기차역 옆 화물 창구에 가져가면 우리 마을 값으로 팔 수 있어요.</p><button class="big-btn go" data-x>고맙습니다!</button>`);
          C.say(`모두 별 ${total}개예요. 잘 실어 가요!`);
        });
        if (!tier()) return go();
        C.closeOverlay();
        C.quiz({ title: '🐟 얼마를 낼까요?', items: `<p class="tr-sum">${SEA.filter((g) => pick[g.id]).map((g) => `${g.icon} ${g.name} ⭐ ${hprice(g)} × ${pick[g.id]}개`).join(' · ')}</p>`, ask: '모두 얼마를 내야 할까요?', opts: numOpts(total, [total + SEA.find((g) => pick[g.id]).buy, n * 5, total - 1]), ok: 0, num: 1, why: `${expr} = ${total}이에요. 값에 개수를 곱해서 더해요.`, good: '', who: P.name, whoPic: C.pic(P.art, P.emoji) }).then((r) => { if (r.skip) return draw(); stat('math', r.miss); go(); });
      });
    };
    draw();
    C.later(300, () => C.say('어서 와요! 바다에서 막 건진 것들이에요. 여기에서는 싸고, 멀리 가져가면 더 비싸게 팔 수 있어요.'));
  }
  // 화물 창구(상점 거리): 실어 온 것을 우리 마을 값으로 판다
  function cargoSheet() {
    const s = tr(), have = SEA.filter((g) => s.cargo[g.id]);
    if (!have.length) { C.sfx('pop'); return C.tell('화물 창구예요. 바다 마을 어시장에서 사 온 바다 물건을 여기에서 팔 수 있어요.'); }
    const rev = have.reduce((a, g) => a + g.sell * s.cargo[g.id], 0), cost = s.cost, fare = s.fare, profit = rev - cost - fare, n = cargoN();
    const expr = have.map((g) => `${g.sell} × ${s.cargo[g.id]}`).join(' + ');
    C.overlay(`<h2>📦 화물 창구</h2><div class="tr-rows">${have.map((g) => `<div class="tr-row"><i>${g.icon}</i><b>${g.name} ${s.cargo[g.id]}개</b><em>한 개 ⭐ ${g.sell}</em><span class="tr-cnt"><b>⭐ ${g.sell * s.cargo[g.id]}</b></span></div>`).join('')}</div><p class="tr-sum">${expr} = <b>⭐ ${rev}</b></p><button class="big-btn go" data-trsell>모두 팔기</button>`, (e) => {
      if (!e.target.closest('[data-trsell]')) return;
      const done = () => {
        C.addCoins(rev); s.cargo = {}; s.cost = 0; s.fare = 0; s.tradeN = (s.tradeN || 0) + 1; s.profit = (s.profit || 0) + profit; s.last = { d: C.today(), rev, cost, fare, n };
        C.api.persist(); C.hud(); C.refresh(); C.sfx('coin'); C.api.confetti(20);
        const msg = profit > 0 ? `찻삯까지 빼고 별 ${profit}개가 남았어요. 싸게 사서 필요한 곳에 가져다 파는 것이 장사예요.` : '이번에는 찻삯이 더 들었어요. 한 번 갈 때 여러 개를 실어 오면 남는 것이 커져요.';
        C.overlay(`<h2>📒 오늘의 장사</h2><table class="st-ledger"><tbody><tr><td>판 값</td><td><b>⭐ ${rev}</b></td></tr><tr><td>산 값</td><td>− ⭐ ${cost}</td></tr><tr><td>찻삯</td><td>− ⭐ ${fare}</td></tr><tr><td>남은 별</td><td><b>${profit >= 0 ? '⭐ ' : '− ⭐ '}${Math.abs(profit)}</b></td></tr></tbody></table><p class="vl-sub">${msg}</p><button class="big-btn go" data-x>좋아요!</button>`);
        C.say(`판 값 별 ${rev}개를 받았어요. ${msg}`);
      };
      if (!tier() || profit <= 0) return done();
      C.closeOverlay();
      C.quiz({ title: '📒 얼마가 남았을까요?', items: `<p class="tr-sum">판 값 ⭐ ${rev} · 산 값 ⭐ ${cost}${fare ? ` · 찻삯 ⭐ ${fare}` : ''}</p>`, ask: fare ? '판 값에서 산 값과 찻삯을 빼면 별이 몇 개 남을까요?' : '판 값에서 산 값을 빼면 별이 몇 개 남을까요?', opts: numOpts(profit, [rev - cost, rev - fare, profit + n].filter((x) => x !== profit)), ok: 0, num: 1, why: `${rev} − ${cost}${fare ? ` − ${fare}` : ''} = ${profit}이에요. 번 값에서 든 값을 모두 빼야 진짜 남은 값이에요.`, good: '' }).then((r) => { if (r.skip) return cargoSheet(); stat('eco', r.miss); done(); });
    });
    C.later(300, () => C.say(`실어 온 바다 물건이에요. 모두 팔면 별 ${rev}개예요.`));
  }
  function lighthouse() {
    if (C.errand()) { C.sfx('pop'); return C.tell('하던 것을 먼저 마쳐요. 별표가 뜬 곳으로 가요.'); }
    const s = tr();
    VW.runMini(M_CLIMB, () => {
      const Q = tier() ? { ask: '등대의 불빛은 등대마다 깜빡이는 간격이 달라요. 왜 그럴까요?', opts: [['🗺️', '뱃사람이 불빛만 보고도 어느 등대인지 알 수 있게 하려고'], ['🎆', '예쁘게 보이려고'], ['🔋', '전기를 아끼려고만']], why: '깜빡이는 간격이 등대의 이름표예요. 밤바다에서 내가 어디쯤 있는지 알려 줘요.' }
        : { ask: '등대는 무슨 일을 할까요?', opts: [['💡', '밤바다의 배에게 불빛으로 길을 알려 줘요'], ['🐟', '물고기를 잡아요'], ['🌧️', '비를 내리게 해요']], why: '등대는 어두운 바다에서 배가 길을 잃지 않게 불빛을 비춰 줘요.' };
      C.quiz({ title: '🗼 등대 꼭대기에서', ask: Q.ask, opts: Q.opts, ok: 0, why: Q.why, good: '' }).then((r) => {
        if (r.skip) return;
        stat('nature', r.miss);
        const first = !s.light; s.light = (s.light || 0) + 1; if (first) C.addCoins(LIGHT_STARS);
        C.api.persist(); C.hud(); C.refresh(); C.sfx('fanfare'); C.api.confetti(24);
        C.overlay(`<h2>🗼 등대 꼭대기</h2><span class="vl-built">🌊</span><p>멀리 수평선과 배들이 보여요. 등대는 밤마다 불을 밝혀 배에게 길을 알려 줘요.</p>${first ? `<p class="vl-prize">등대 도장과 ⭐ 별 ${LIGHT_STARS}개를 받았어요!</p>` : '<p class="vl-sub">다시 올라와도 바다는 참 넓어요.</p>'}<button class="big-btn go" data-x>내려갈게요</button>`);
        C.say('멀리 수평선과 배들이 보여요. 등대는 밤마다 불을 밝혀 배에게 길을 알려 줘요.');
      });
    });
  }

  // ── 배 ─────────────────────────────────────────────────────
  const PIERS = { river: { name: '강가 나루', icon: '🏞️', at: [2000, 985], arrive: [2000, 930], gate: 'river' }, beach: { name: '바닷가 나루', icon: '🏖️', at: [1700, 895], arrive: [1700, 850], gate: 'beach' }, harbor: { name: '바다 마을 나루', icon: '⚓', at: HP.pier, arrive: [520, 1440] } };
  const openTo = (k) => !PIERS[k].gate || C.level() >= WD.GATES[PIERS[k].gate];
  function pierEnts(k, x, y) {
    const P = PEOPLE.captain;
    return [C.art('tr_pier', x, y, 150, { id: 'tr_pier', name: PIERS[k].name, nameSize: 17, emoji: '⚓', nameBg: 'rgba(220,240,255,.95)', noShadow: 1, reach: 170, label: '⛴️ 배 타기', act: () => { C.sfx('good'); ferrySheet(k); } }),
      Object.assign(C.art('tr_ferry', x + 10, y + 150, 170, { id: 'tr_ferryboat', deco: 1, noShadow: 1 }), { upd: (e, dt) => { e.t0 = (e.t0 || 0) + dt; e.y = y + 150 + Math.sin(e.t0 * 1.6) * 4; } }),
      C.art(P.art, x + 130, y - 30, 172, { id: 'tr_captain', name: P.name, nameSize: 16, emoji: P.emoji, col: { r: 20 }, label: '⛴️ 배 타기', act: () => { C.sfx('good'); ferrySheet(k); } })];
  }
  function ferrySheet(from) {
    if (C.errand()) { C.sfx('pop'); return C.tell('하던 것을 먼저 마쳐요. 별표가 뜬 곳으로 가요.'); }
    const s = tr(), P = PEOPLE.captain, free = from === 'harbor';
    const dest = Object.keys(PIERS).filter((k) => k !== from && openTo(k)).map((k) => [k, PIERS[k].icon, PIERS[k].name, free ? '돌아가는 배 · 값을 받지 않아요' : `⭐ ${FARE.ferry}`]);
    if (from === 'harbor') dest.push(['cruise', '🌊', '항구 한 바퀴 유람', `⭐ ${FARE.ferry}`]);
    C.overlay(`<h2>⛴️ ${PIERS[from].name}</h2><div class="wk-card"><span class="vl-npc small">${C.pic(P.art, P.emoji)}</span><div><b>어디로 갈까요?</b><em>배를 타면 누구나 구명조끼를 입어요</em></div></div><div class="tr-dests">${dest.map((d) => `<button class="tr-dest" data-trf="${d[0]}"><i>${d[1]}</i><b>${d[2]}</b><em>${d[3]}</em></button>`).join('')}</div>`, (e) => {
      const b = e.target.closest('[data-trf]');
      if (!b) return;
      const to = b.dataset.trf, cost = to === 'cruise' || !free ? FARE.ferry : 0;
      if (C.stars() < cost) { C.sfx('nope'); return C.say('별이 모자라요. 다음에 타요.'); }
      C.sfx('good'); C.closeOverlay();
      const sail = () => { C.hud(); sit(FERRY_SIT[s.ferry.n % FERRY_SIT.length], '⛴️ 배 위에서', 'captain').then(() => ride({ title: to === 'cruise' ? '🌊 항구 한 바퀴' : `⛴️ ${PIERS[to].name} 가는 배`, art: 'tr_ferry', emoji: '⛴️', cls: 'sea', text: to === 'cruise' ? '뿌우! 등대를 돌아 항구를 한 바퀴 돌았어요. 갈매기가 따라와요.' : `뿌우! 물결을 가르며 ${PIERS[to].name}에 다 왔어요. 배가 완전히 멈춘 뒤에 내려요.` }, () => {
        s.ferry.n++; if (to === 'harbor') s.fare = FARE.ferry; safe('ferry');
        if (to === 'cruise') return C.tell('항구를 한 바퀴 돌고 돌아왔어요. 구명조끼를 벗어 제자리에 걸었어요.');
        C.travel(to, PIERS[to].arrive, () => C.tell(to === 'harbor' ? '바다 마을에 왔어요! 등대와 어시장이 있어요.' : `${PIERS[to].name}에 내렸어요. 구명조끼를 벗어 제자리에 걸었어요.`));
      })); };
      VW.runMini(M_VEST, () => (cost ? C.pay(cost, '뱃삯', (ok) => (ok ? sail() : C.payFail())) : sail()));
    });
    C.later(300, () => C.say('어디로 갈까요? 배를 타면 누구나 구명조끼를 입어요.'));
  }

  // ── 자전거 안전 길(바다 마을) ───────────────────────────────
  function bikeSheet() {
    if (C.errand()) { C.sfx('pop'); return C.tell('하던 것을 먼저 마쳐요. 별표가 뜬 곳으로 가요.'); }
    const s = tr();
    C.overlay(`<h2>🚲 자전거 안전 길</h2><div class="wk-mini"><span class="wk-mini-pic">${C.pic('tr_rack', '🚲', 'wide')}</span></div><p>빌려 타는 자전거와 안전모가 있어요. 바다 마을을 한 바퀴 돌며 길 위의 약속을 익혀요.</p><p class="vl-sub">${s.bike.n ? `${s.bike.n}번 달려 봤어요. 탈 때마다 만나는 일이 달라져요.` : '찻길은 횡단보도에서, 내려서 끌고 건너요.'}</p><button class="big-btn go" data-trk>달려 볼래요</button>`, (e) => { if (!e.target.closest('[data-trk]')) return; C.closeOverlay(); C.startErrand(bikeDef(s.bike.n % 2), 'job'); });
    C.later(300, () => C.say('빌려 타는 자전거와 안전모가 있어요. 바다 마을을 한 바퀴 돌며 길 위의 약속을 익혀요.'));
  }
  function bikeDef(v) {
    const q = (i) => ({ k: 'ask', step: BIKE[i][v], g: 'habit' }), sp = (x, y, name, emoji) => spot('harbor', x, y, 'prop_signpost', 110, name, emoji), H = { hold: 'st_bicycle', take: 1 };
    return { id: 'tr_bike', g: 'habit', name: '자전거 안전 길', icon: '🚲', npc: null, intro: '자전거 안전 길이에요. 안전모를 쓰고, 표지판마다 멈춰서 약속을 확인해요.', done: '',
      stages: [
        { k: 'go', at: 'tr_h_rack', label: '⛑️ 탈 준비 하기', say: '안전모 딸깍! 브레이크도, 바퀴도, 종도 좋아요. 출발!', hold: 'st_bicycle', mini: M_HELMET, run: (fin) => VW.runMini(M_HELMET, fin) }, q(0),
        Object.assign({ k: 'go', at: sp(1000, 1040, '돌아가는 길목', '↩️'), label: '🚲 길목까지 달리기', say: '길목에 왔어요. 돌기 전에 뒤를 살피고 손으로 알려요.' }, H), q(1),
        Object.assign({ k: 'go', at: sp(1420, 1010, '횡단보도 앞', '🚸'), label: '🚲 횡단보도 앞까지 달리기', say: '횡단보도 앞이에요. 자전거에서 내려요.' }, H), q(2),
        Object.assign({ k: 'go', at: sp(1420, 750, '길 건너편', '🚦'), label: '🚶 초록불에 끌고 건너기', say: '초록불에, 자전거를 끌고 걸어서 건넜어요!' }, H), q(3),
        Object.assign({ k: 'go', at: sp(2200, 750, '바닷바람 길', '🌬️'), label: '🚲 바닷바람 길 달리기', say: '사람이 많은 곳에서는 천천히, 종으로 미리 알렸어요.' }, H), q(4),
        { k: 'go', at: 'tr_h_rack', label: '🚲 자전거 돌려주기', say: '자전거를 제자리에 세우고 안전모를 걸었어요.' },
      ],
      finish: () => {
        const s = tr(); s.bike.n++; C.api.persist(); C.refresh(); C.hud(); C.sfx('fanfare'); C.api.confetti(30); C.W().cheer(1.4);
        C.overlay(`<h2>🚲 자전거 안전 길</h2><span class="vl-built">⛑️</span><p>한 바퀴를 안전하게 돌았어요! 안전모 · 수신호 · 횡단보도에서는 내려서 끌기 · 사람 먼저.</p><p class="vl-sub">${s.bike.n}번 달려 봤어요. 다음에는 다른 일을 만나요.</p><button class="big-btn go" data-x>좋아요!</button>`);
        C.say('한 바퀴를 안전하게 돌았어요! 안전모, 수신호, 횡단보도에서는 내려서 끌기, 사람 먼저.');
        safe('bike'); window.Grow.planCheck(true);
      } };
  }

  // ── village.js 와 잇기 ─────────────────────────────────────
  const areas = { sta, harbor }, START = { sta: [800, RH - 120], harbor: HSTART }, NAMES = { sta: '기차역', harbor: '바다 마을' }, ICONS = { sta: '🚉', harbor: '⚓' };
  const areaEnts = (a, deco) => (a === 'sta' ? staEnts() : harborEnts(deco));
  function patchArea(id, a) {
    if (id !== 'village') return a;
    const [bx, by] = STOPS.village.at;
    a.rev += 't'; a.deco = a.deco.filter((d) => !(Math.abs(d.x - bx) < 130 && d.y > by - 150 && d.y < by + 110 && !d.glow));
    return a;
  }
  function patchEnts(a, out) {
    if (STOPS[a]) out.push(stopEnt(a));
    if (a === 'street') {
      const e = out.find((x) => x.id === 'station');
      if (e) Object.assign(e, { to: 'sta', name: '기차역', label: '🚉 기차역에 들어가기', badge: !C.errand() && !tr().train.n ? '🚆' : null, act: () => { C.sfx('good'); C.travel('sta'); } });
      out.push(C.art('tr_crate', 2935, 730, 104, { id: 'tr_cargo', name: '화물 창구', nameSize: 16, emoji: '📦', col: { r: 26 }, badge: cargoN() && !C.errand() ? '📦' : null, label: '📦 바다 물건 팔기', act: () => { C.sfx('good'); cargoSheet(); } }));
    }
    if ((a === 'river' || a === 'beach') && !out.some((x) => x.id === 'tr_pier')) pierEnts(a, PIERS[a].at[0], PIERS[a].at[1]).forEach((e) => out.push(e));
    return out;
  }
  const areaOf = (id) => (typeof id !== 'string' ? null : id.startsWith('tr_s_') ? 'sta' : id.startsWith('tr_h_') ? 'harbor' : null);
  function route(want, a) { if (a === 'sta' && want !== 'sta') return 'tr_sdoor'; if (want === 'sta') return a === 'street' ? 'station' : null; return null; }
  function arrived(id) { if (C.errand()) return; if (id === 'sta') C.tell('기차역이에요. 역무원 아저씨께 가서 기차 타는 법을 들어요.'); else C.tell('바다 마을에 왔어요! 등대와 어시장이 있어요.'); }
  const mapSpots = (a) => (a === 'harbor' ? [['tr_h_station', '🚉', '바다 마을 역'], ['tr_h_market', '🐟', '어시장'], ['tr_h_light', '🗼', '등대'], ['tr_pier', '⚓', '나루'], ['tr_h_rack', '🚲', '자전거 안전 길']] : a === 'sta' ? [['tr_s_man', '🧑‍✈️', '역무원 아저씨'], ['tr_s_board', '🕐', '시간표'], ['tr_s_ticket', '🎫', '표 사는 곳']] : STOPS[a] ? [['tr_stop', '🚏', '버스 정류장']].concat(a === 'street' ? [['tr_cargo', '📦', '화물 창구']] : []) : a === 'river' || a === 'beach' ? [['tr_pier', '⚓', '나루']] : []);
  const chips = (a) => `${['works', 'harbor', 'sta'].includes(a) ? '<button class="vw-chip" data-wc="xtrbook">🚦 교통 안전 수첩</button>' : ''}${cargoN() && ['harbor', 'street', 'sta'].includes(a) ? `<button class="vw-chip" data-wc="xtrcargo">📦 실은 짐 ${cargoN()}</button>` : ''}`;
  function chipTap(k) {
    if (k === 'xtrbook') { C.sfx('tap'); bookSheet(); return true; }
    if (k === 'xtrcargo') { C.sfx('tap'); const s = tr(); C.tell(`${SEA.filter((g) => s.cargo[g.id]).map((g) => `${g.name} ${s.cargo[g.id]}개`).join(', ')}를 실었어요. 상점 거리 기차역 옆 화물 창구에서 팔아요.`); return true; }
    return false;
  }
  const sig = () => { const s = C.T().tr || {}; return `${cargoN()}${s.badge ? 1 : 0}${s.light ? 1 : 0}${(s.train || {}).n ? 1 : 0}${(s.buy || {}).n || 0}${Object.keys(s.safe || {}).length}`; };
  function parentHtml() {
    const s = tr(), w = (VW.data().road) || { ok: 0, red: 0 }, sits = Object.values(s.sit).reduce((a, e) => [a[0] + e[0], a[1] + e[1]], [0, 0]);
    return `<section><h3>탈것과 교통 안전</h3><dl class="vp-facts"><div><dt>타 본 탈것</dt><dd>버스 ${s.bus.n}번 · 기차 ${s.train.n}번 · 배 ${s.ferry.n}번 · 자전거 안전 길 ${s.bike.n}번</dd></div><div><dt>횡단보도</dt><dd>초록불에 건넘 ${w.ok + s.cross.ok}번 · 빨간불 · 깜빡일 때 멈춰 세움 ${w.red + s.cross.red}번</dd></div><div><dt>탈것에서 만난 일</dt><dd>스스로 바르게 고름 ${sits[0]}번 · 까닭을 듣고 고름 ${sits[1]}번 · 자리 양보 ${s.yield || 0}번</dd></div><div><dt>교통 안전 배지</dt><dd>${s.badge ? `받음(${s.badge})` : `${SAFE.filter((x) => s.safe[x[0]]).length}/${SAFE.length} · ${SAFE.filter((x) => !s.safe[x[0]]).map((x) => x[2]).join(', ')} 남음`}</dd></div><div><dt>바다 마을 장사</dt><dd>${s.tradeN || 0}번 · 찻삯까지 빼고 남긴 별 ${s.profit || 0}개${s.last ? ` · 마지막(${s.last.d}): 판 값 ${s.last.rev} − 산 값 ${s.last.cost} − 찻삯 ${s.last.fare}` : ''}${cargoN() ? ` · 아직 안 판 짐 ${cargoN()}개` : ''}</dd></div><div><dt>등대</dt><dd>${s.light ? `${s.light}번 올라감` : '아직'}</dd></div></dl>
      <p class="vp-note">버스(별 ${FARE.bus}개) · 기차(왕복 별 ${FARE.train}개) · 배(별 ${FARE.ferry}개)는 탈 때마다 줄 서기 · 표 사기 · 구명조끼 같은 진짜 차례를 밟고, 자리 양보 같은 일을 하나씩 만납니다. 돌아오는 탈것은 값을 받지 않고 걸어서 가는 길도 그대로여서, 별이 없어도 어디에서든 돌아올 수 있습니다. 바다 마을 어시장에서 싸게 산 바다 물건(하루 ${CAP}개까지)을 상점 거리 화물 창구에 팔면 한 번에 많아야 별 ${CAP * 4 - FARE.train}개쯤 남습니다. 8세부터는 낼 값과 남은 값을 스스로 계산하고, 시간표 읽기 · 요금 셈이 나옵니다. 찻길은 횡단보도에서 초록불일 때만 건널 수 있습니다.</p></section>`;
  }
  function lines() {
    const out = [], stp = (s) => { if (!s) return; out.push(s.ask, s.why, s.read); (s.opts || []).forEach((c) => out.push(c[1])); if (s.up) s.up.forEach(stp); };
    [BUS_SIT, TRAIN_SIT, FERRY_SIT].forEach((l) => l.forEach((S) => { out.push(S.ask, S.why, S.good); S.opts.forEach((o) => out.push(o[1])); }));
    BIKE.forEach((p) => p.forEach(stp)); BUSQ.forEach(stp);
    [M_BOARD, M_BOARD2, M_GATE, M_VEST, M_HELMET, M_CLIMB].forEach((m) => m.steps.forEach((x) => out.push(x)));
    [trainDef(), bikeDef(0)].forEach((d) => { out.push(d.intro); d.stages.forEach((st) => { if (st.k === 'go') out.push(st.say); else stp(st.step); }); });
    out.push('별이 모자라요. 오늘은 걸어서 가요. 걷는 것도 좋은 운동이에요.', '버스를 타기 전에 약속을 하나 생각해 봐요.', '초록불에 잘 건넜어요! 건널 때는 뛰지 않고, 차가 멈췄는지 살펴요.', '빨간불이에요! 멈춰서 초록불을 기다려요.', '초록불이 깜빡여요. 곧 빨간불이 되니 다음 신호를 기다려요.',
      '교통 안전 배지를 받았어요! 약속을 아는 것보다, 날마다 지키는 것이 진짜 안전이에요.', '다섯 가지를 모두 해 보면 교통 안전 배지를 받아요.', '칙칙폭폭! 창밖으로 들판과 바다가 지나가요. 바다 마을 역에 다 왔어요.', '칙칙폭폭! 상점 거리 기차역에 다 왔어요. 두고 내리는 것이 없는지 살펴요.', '바다 마을에 왔어요! 등대와 어시장이 있어요. 길을 건널 때는 횡단보도에서 초록불을 기다려요.', '바다 마을에 왔어요! 등대와 어시장이 있어요.',
      '왕복표가 있으니 표를 다시 사지 않아요.', '상점 거리에 돌아왔어요. 실어 온 바다 물건은 기차역 옆 화물 창구에 팔 수 있어요.', '상점 거리에 돌아왔어요.', '기차역이에요. 역무원 아저씨께 가서 기차 타는 법을 들어요.', '기차를 타려면 먼저 역무원 아저씨께 가서 표를 사요.', '바다에서 나는 것은 바다 마을에서 싸요. 멀리 실어 가면 찻삯이 들어서, 우리 마을에서는 더 비싸요.',
      '어서 와요! 바다에서 막 건진 것들이에요. 여기에서는 싸고, 멀리 가져가면 더 비싸게 팔 수 있어요.', '별이 모자라요. 개수를 줄여 봐요.', '오늘은 다섯 개를 다 실었어요. 내일 또 와요.', '모두 얼마를 내야 할까요?', '화물 창구예요. 바다 마을 어시장에서 사 온 바다 물건을 여기에서 팔 수 있어요.', '판 값에서 산 값과 찻삯을 빼면 별이 몇 개 남을까요?', '판 값에서 산 값을 빼면 별이 몇 개 남을까요?', '이번에는 찻삯이 더 들었어요. 한 번 갈 때 여러 개를 실어 오면 남는 것이 커져요.',
      '등대는 무슨 일을 할까요?', '밤바다의 배에게 불빛으로 길을 알려 줘요', '물고기를 잡아요', '비를 내리게 해요', '등대는 어두운 바다에서 배가 길을 잃지 않게 불빛을 비춰 줘요.', '등대의 불빛은 등대마다 깜빡이는 간격이 달라요. 왜 그럴까요?', '뱃사람이 불빛만 보고도 어느 등대인지 알 수 있게 하려고', '예쁘게 보이려고', '전기를 아끼려고만', '깜빡이는 간격이 등대의 이름표예요. 밤바다에서 내가 어디쯤 있는지 알려 줘요.', '멀리 수평선과 배들이 보여요. 등대는 밤마다 불을 밝혀 배에게 길을 알려 줘요.',
      '어디로 갈까요? 배를 타면 누구나 구명조끼를 입어요.', '별이 모자라요. 다음에 타요.', '뿌우! 등대를 돌아 항구를 한 바퀴 돌았어요. 갈매기가 따라와요.', '항구를 한 바퀴 돌고 돌아왔어요. 구명조끼를 벗어 제자리에 걸었어요.', '빌려 타는 자전거와 안전모가 있어요. 바다 마을을 한 바퀴 돌며 길 위의 약속을 익혀요.', '한 바퀴를 안전하게 돌았어요! 안전모, 수신호, 횡단보도에서는 내려서 끌기, 사람 먼저.');
    Object.values(STOPS).forEach((S) => out.push(`부릉부릉! ${S.name}에 다 왔어요. 벨을 누르고, 버스가 멈춘 뒤에 일어나요.`, `${S.name}에 내렸어요. "감사합니다" 하고 인사했어요.`));
    Object.values(PIERS).forEach((P) => out.push(`뿌우! 물결을 가르며 ${P.name}에 다 왔어요. 배가 완전히 멈춘 뒤에 내려요.`, `${P.name}에 내렸어요. 구명조끼를 벗어 제자리에 걸었어요.`));
    return out.filter((x) => x && typeof x === 'string' && !/\{/.test(x));
  }
  function init(ctx) { C = ctx; VW.setCross((k) => { const s = tr(); if (k === 'ok') { s.cross.w = (s.cross.w || 0) + 1; if (VW.data().road.ok + s.cross.ok >= NEED_CROSS) safe('cross'); } }); }
  (window.VillageExt = window.VillageExt || []).push({ key: 'transit', init, areas, START, NAMES, ICONS, areaEnts, patchArea, patchEnts, areaOf, route, arrived, mapSpots, chips, chipTap, sig, parentHtml, lines });
  window.VTransit = { FARE, CAP, SEA, SAFE, BUS_SIT, TRAIN_SIT, FERRY_SIT, BIKE, BUSQ, STOPS, PIERS, HR, hprice, data: () => tr(), _bus: busSheet, _train: trainSheet, _trainDef: trainDef, _back: trainBack, _market: marketSheet, _cargo: cargoSheet, _light: lighthouse, _ferry: ferrySheet, _bike: bikeSheet, _bikeDef: bikeDef, _book: bookSheet };
})();
