/* 마을 생활의 내용(자료) — 직업 체험 · 마음 이야기(도덕) · 안전과 예절 · 마을 회의 · 마을기업 · 납품 계약 · 모으기(곤충·꽃·물고기·조개) · 계절.
   여기에 줄을 더하면 village.js 를 고치지 않고 내용이 늘어난다.

   심부름(errand) = 걸어가서 하는 일의 차례. 단계는 두 가지다:
     go(어디, 단추 글, 하고 나서 하는 말, {tool, take, hold, who})  — 그곳(세워 둔 것의 id 나 spot)으로 걸어가 단추를 누른다
     ask(배우는 단계)                                              — village_data.js 의 W·N·Q·C·O 로 만든 물음(첫째 답이 좋은 선택)
   spot(곳, x, y, 그림, 키, 이름) 은 그 심부름 동안만 땅에 놓이는 것(떨어진 지갑, 쓰레기, 책 더미…).
   아이를 부를 때는 '친구'. 돈(원)·광고·뽑기·순위는 없다. 틀려도 벌이 없다. */
(function () {
  'use strict';
  const { W, N, Q, C, O } = window.VillageData.H;
  const go = (at, label, say, o) => Object.assign({ k: 'go', at, label, say }, o);
  const ask = (step) => ({ k: 'ask', step });
  const spot = (area, x, y, art, h, name, emoji) => ({ area, x, y, art, h, name, emoji });
  const CAN = { art: 'tool_can', emoji: '💧', drops: 1 }, HOE = { art: 'tool_hoe', emoji: '⛏️', dig: 1 }, HAND = { emoji: '🤲' };

  // ── 직업 체험 (사회): 일터에 가서 옷을 입고, 차례대로 일을 해 본다. 하루에 한 번 코인을 받는다 ──
  const JOBS = [
    { id: 'post', g: 'manner', name: '우체부', icon: '📮', at: 'post', npc: 'gramp', coins: 12, intro: '오늘은 우체부가 되어 볼까요? 편지를 기다리는 주민들에게 전해 줘요.',
      done: '편지를 모두 전했어요! 우체부 덕분에 마음이 멀리까지 닿아요.',
      stages: [go('post', '👜 편지 가방 메기', '편지 가방을 멨어요. 편지가 세 통 들어 있어요.', { hold: 'prop_letterbag' }),
        ask(C('편지를 전할 때는 어떻게 할까요?', [['🙇', '안녕하세요, 편지 왔어요 하고 드려요'], ['💨', '문 앞에 던져 놓고 가요']], '편지는 두 손으로 공손하게 전해요.')),
        go('npc_gran', '✉️ 편지 전하기', '아이고, 손녀 편지구나! 고마워요, 우체부님.', { who: 'gran' }),
        go('npc_baker', '✉️ 편지 전하기', '기다리던 편지예요! 고마워요, 우체부님.', { who: 'baker' }),
        ask(N('가방에 남은 편지는 몇 통일까요?', '✉️', 1)),
        go('npc_tori', '✉️ 편지 전하기', '와, 내 편지다! 고마워, 우체부님!', { who: 'tori' })] },
    { id: 'librarian', g: 'ko', name: '사서', icon: '📚', at: 'npc_owl', npc: 'owl', coins: 12, intro: '오늘은 사서가 되어 볼까요? 마을 곳곳에 두고 간 책을 모아서 정리해요.',
      done: '책이 모두 제자리로 돌아왔어요! 사서 덕분에 누구나 책을 찾을 수 있어요.',
      stages: [go(spot('village', 2010, 1060, 'prop_books', 60, '두고 간 책', '📚'), '📚 책 줍기', '의자에 두고 간 책을 찾았어요.', { take: 1, hold: 'prop_books' }),
        go(spot('village', 1560, 1420, 'prop_books', 60, '두고 간 책', '📚'), '📚 책 줍기', '여기에도 책이 있었네요.', { take: 1 }),
        ask(O('책을 가나다 차례로 꽂아요. 차례대로 눌러요.', [['📕', '가방'], ['📗', '나비'], ['📘', '다리']])),
        ask(C('책을 읽는 곳에서는 어떻게 말할까요?', [['🤫', '작은 소리로 말해요'], ['📢', '큰 소리로 불러요']], '함께 쓰는 곳에서는 다른 사람을 생각해요.')),
        go('npc_owl', '📚 책 돌려드리기', '부엉, 훌륭한 사서예요! 책들이 좋아하겠어요.', { who: 'owl' })] },
    { id: 'shop', g: 'eco', name: '가게 주인', icon: '🏪', at: 'market', npc: 'trader', coins: 12, intro: '오늘은 가게 주인이 되어 볼까요? 손님을 맞고 거스름돈을 정확하게 드려요.',
      done: '가게 문을 잘 닫았어요! 정직한 가게에는 손님이 다시 찾아와요.',
      stages: [go('market', '🧺 가게 문 열기', '가게 문을 열었어요. 첫 손님이 오셨어요!', { tool: HAND }),
        ask(C('손님이 오셨어요. 뭐라고 말할까요?', [['😊', '어서 오세요'], ['😶', '아무 말도 안 해요']], '반갑게 인사하면 손님도 기분이 좋아요.')),
        ask(Q('일곱 코인짜리 사과를 사고 열 코인을 내셨어요. 얼마를 돌려드릴까요?', 3, '🪙 10 ➖ 🪙 7')),
        ask(C('손님이 모르고 돈을 더 내셨어요. 어떻게 할까요?', [['🤲', '더 받은 돈을 돌려드려요'], ['🤫', '모른 척 가져요']], '아무도 몰라도 정직하게 돌려드려요. 믿음은 코인보다 값져요.')),
        go('npc_trader', '🧾 장사 끝 알리기', '하하, 오늘 장사 참 잘했어요! 정직한 주인이네요.', { who: 'trader' })] },
    { id: 'fire', g: 'habit', name: '소방관', icon: '🚒', at: 'fire', npc: 'gramp', coins: 12, intro: '오늘은 소방관이 되어 볼까요? 불 끄는 연습을 해요. 연습이라 안전해요.',
      done: '불 끄기 연습을 마쳤어요! 소방관은 마을을 안전하게 지켜요.',
      stages: [go('fire', '🧑‍🚒 소방 옷 입기', '소방 옷을 입었어요. 출동 준비 끝!', { tool: HAND }),
        ask(C('불이 난 것을 보면 어떻게 할까요?', [['📣', '불이야 하고 외치며 밖으로 나가요'], ['🛏️', '방 안에 숨어요']], '불이 나면 숨지 말고 밖으로 나가서 어른에게 알려요.')),
        ask(C('불이 나면 몇 번으로 전화할까요?', [['🚒', '일일구'], ['🍕', '아무 번호나']], '불이 나거나 다쳤을 때는 일일구에 전화해요.')),
        go('site_well', '🪣 물 긷기', '물을 가득 길었어요. 연습 불을 끄러 가요!', { tool: CAN, alt: spot('village', 1410, 1262, 'prop_pump', 130, '물 펌프', '🚰') }),
        go(spot('village', 2060, 1500, 'prop_firepit', 110, '연습 불', '🔥'), '💦 불 끄기', '치익! 연습 불을 껐어요.', { tool: CAN, take: 1 }),
        go('fire', '🚒 소방서로 돌아가기', '수고했어요, 소방관님!', { tool: HAND })] },
    { id: 'doctor', g: 'habit', name: '의사', icon: '🩺', at: 'clinic', npc: 'tori', coins: 12, need: 'bridge', intro: '오늘은 의사가 되어 볼까요? 무릎이 까진 토리를 치료해 줘요.',
      done: '토리의 무릎이 금방 나을 거예요! 의사는 아픈 사람을 따뜻하게 돌봐요.',
      stages: [go('clinic', '🥼 의사 옷 입기', '하얀 옷을 입었어요. 치료할 준비가 됐어요.', { tool: HAND }),
        ask(C('치료하기 전에 가장 먼저 무엇을 할까요?', [['🧼', '손을 깨끗이 씻어요'], ['🍪', '과자를 먹어요']], '손을 씻어야 나쁜 균이 옮지 않아요.')),
        go('npc_tori', '🩹 아픈 곳 살피기', '넘어져서 무릎이 까졌어. 조금 따가워.', { who: 'tori' }),
        ask(O('까진 무릎은 어떤 차례로 치료할까요? 차례대로 눌러요.', [['💧', '깨끗이 씻어요'], ['🧴', '약을 발라요'], ['🩹', '반창고를 붙여요']])),
        ask(C('토리가 무서워해요. 뭐라고 말해 줄까요?', [['🤗', '괜찮아, 금방 끝나'], ['😤', '울지 마']], '아픈 친구에게는 따뜻한 말이 약이 돼요.')),
        go('clinic', '📋 병원으로 돌아가기', '치료를 잘 마쳤어요!', { tool: HAND })] },
    { id: 'vet', g: 'share', name: '수의사', icon: '🐶', at: 'site_shelter', npc: 'gran', coins: 12, need: 'shelter', intro: '오늘은 수의사가 되어 볼까요? 보호소 동물들이 건강한지 살펴 줘요.',
      done: '동물들이 모두 건강해요! 말 못 하는 동물도 아플 때는 돌봐 주어야 해요.',
      stages: [go('site_shelter', '🩺 강아지 살펴보기', '강아지가 꼬리를 흔들어요. 배가 고픈가 봐요.', { tool: HAND }),
        ask(O('동물은 어떻게 돌볼까요? 차례대로 눌러요.', [['🥣', '밥을 줘요'], ['💧', '물을 줘요'], ['🤗', '쓰다듬어 줘요']])),
        ask(C('동물이 밥을 먹고 있을 때는 어떻게 할까요?', [['👀', '조용히 지켜봐요'], ['✋', '그릇을 빼앗아요']], '밥 먹는 동물은 건드리지 않고 지켜봐요.')),
        ask(C('동물을 만진 뒤에는 무엇을 할까요?', [['🧼', '손을 씻어요'], ['👁️', '눈을 비벼요']], '동물을 만진 뒤에는 손을 깨끗이 씻어요.')),
        go('npc_gran', '📋 할머니께 알려 드리기', '아이고, 든든한 수의사님이네요. 고마워요!', { who: 'gran' })] },
    { id: 'farmer', g: 'nature', name: '농부', icon: '🧑‍🌾', at: 'npc_farmer', npc: 'farmer', coins: 12, intro: '오늘은 농부 아주머니의 일을 도와 볼까요? 밭을 돌보는 일은 날마다 해요.',
      done: '밭이 말끔해졌어요! 농부가 날마다 돌보아서 우리가 밥을 먹어요.',
      stages: [go('scarecrow', '🧹 허수아비 바로 세우기', '기울어진 허수아비를 바로 세웠어요.', { tool: HAND }),
        ask(O('농사는 어떤 차례로 지을까요? 차례대로 눌러요.', [['⛏️', '밭을 갈아요'], ['🌰', '씨앗을 심어요'], ['💧', '물을 줘요'], ['🧺', '거두어요']])),
        go(spot('farm', 1700, 600, 'prop_bush', 60, '잡초 더미', '🌿'), '🌿 잡초 뽑기', '잡초를 뽑았어요. 채소가 더 잘 자라겠어요.', { tool: HOE, take: 1 }),
        ask(C('채소가 자라려면 무엇이 필요할까요?', [['☀️', '햇빛과 물'], ['🍭', '사탕']], '식물은 햇빛과 물을 먹고 자라요.')),
        go('npc_farmer', '👩‍🌾 일을 마쳤다고 알리기', '어머, 정말 야무지게 했네요! 고마워요.', { who: 'farmer' })] },
    { id: 'baker', g: 'share', name: '제빵사', icon: '👩‍🍳', at: 'bakery', npc: 'baker', coins: 12, lv: 3, intro: '오늘은 제빵사가 되어 볼까요? 빵을 구워 이웃과 나누어요.',
      done: '따끈한 빵을 나누었어요! 정성껏 만든 것을 나누면 기쁨이 커져요.',
      stages: [go('bakery', '🥣 앞치마 두르기', '앞치마를 둘렀어요. 빵을 구울 준비가 됐어요.', { tool: HAND }),
        ask(C('반죽을 만지기 전에 무엇을 할까요?', [['🧼', '손을 깨끗이 씻어요'], ['🤚', '그냥 만져요']], '먹을 것을 만들 때는 손부터 씻어요.')),
        ask(O('빵은 어떤 차례로 만들까요? 차례대로 눌러요.', [['🌾', '밀가루를 준비해요'], ['🥣', '반죽해요'], ['🔥', '오븐에 구워요']])),
        ask(N('다 구운 빵이 모두 몇 개일까요?', '🍞', 6)),
        go('npc_gran', '🍞 갓 구운 빵 드리기', '아이고, 따끈하네요! 잘 먹을게요.', { who: 'gran', hold: 'item_bread' }),
        go('npc_baker', '👨‍🍳 다녀왔다고 알리기', '하하, 훌륭한 제빵사예요! 고마워요.', { who: 'baker' })] },
  ];

  // ── 마음 이야기(도덕) · 안전과 예절: 하루에 하나씩 마을 어딘가에서 일어난다(💛). 끝내면 그 주민과 더 친해진다 ──
  const STORIES = [
    { id: 'elder', g: 'manner', name: '어르신 돕기', icon: '🧓', at: 'npc_gran', npc: 'gran', intro: '아이고, 시장에 장바구니를 두고 왔네요. 다리가 아파서 다시 가기가 힘들어요.',
      done: '어르신이 힘들어하실 때 먼저 도와드렸어요. 참 따뜻한 마음이에요.',
      stages: [ask(C('할머니가 힘들어하세요. 어떻게 할까요?', [['🤲', '제가 가져다드릴게요 하고 말해요'], ['🏃', '못 들은 척 가요']], '어르신이 힘들어하실 때 먼저 도와드리면 모두 기뻐요.')),
        go('market', '🧺 장바구니 찾기', '할머니의 장바구니를 찾았어요. 조심조심 들고 가요.', { hold: 'prop_groceries', tool: HAND }),
        go('npc_gran', '🧺 장바구니 전해 드리기', '아이고, 고마워요! 친구 덕분에 저녁을 지을 수 있겠어요.', { who: 'gran' })] },
    { id: 'share', g: 'share', name: '나누어 먹기', icon: '🍞', at: 'npc_baker', npc: 'baker', intro: '빵을 너무 많이 구웠어요. 친구가 이웃들과 나누어 주면 좋겠어요.',
      done: '빵을 이웃과 나누었어요. 나누면 기쁨이 두 배가 돼요.',
      stages: [go('npc_baker', '🍞 빵 받기', '여기 따끈한 빵이에요. 부탁해요!', { who: 'baker', hold: 'item_bread' }),
        ask(C('빵이 세 개 있어요. 어떻게 할까요?', [['🤝', '이웃과 하나씩 나누어요'], ['🙈', '혼자 다 먹어요']], '나누어 먹으면 더 맛있고 마음도 따뜻해져요.')),
        go('npc_tori', '🍞 빵 나누어 주기', '와, 맛있겠다! 고마워, 친구!', { who: 'tori' }),
        go('npc_gramp', '🍞 빵 나누어 드리기', '허허, 고맙구나. 마음씨가 참 곱다.', { who: 'gramp' })] },
    { id: 'sorry', g: 'manner', name: '사과하기', icon: '🙏', at: 'npc_tori', npc: 'tori', intro: '어, 지나가다가 토리가 쌓은 블록을 건드렸어요. 블록이 와르르 무너졌어요.',
      done: '실수했을 때 바로 사과하고 함께 고쳤어요. 그래서 더 친해졌어요.',
      stages: [ask(C('실수로 토리의 블록을 무너뜨렸어요. 어떻게 할까요?', [['🙏', '미안해, 같이 다시 쌓자 하고 말해요'], ['🏃', '모른 척 도망가요']], '실수했을 때는 바로 사과하면 금방 다시 친해져요.')),
        go(spot('village', 700, 1700, 'prop_blocks', 80, '무너진 블록', '🧱'), '🧱 블록 다시 쌓기', '하나, 둘, 셋! 블록을 다시 쌓았어요.', { tool: HAND, take: 1 }),
        go('npc_tori', '🤝 토리에게 가기', '괜찮아! 사과해 줘서 고마워. 우리 같이 놀자!', { who: 'tori' })] },
    { id: 'found', g: 'share', name: '주운 물건 돌려주기', icon: '👛', at: spot('village', 1960, 1420, 'prop_wallet', 44, '떨어진 지갑', '👛'), npc: 'gramp', intro: '길에 지갑이 떨어져 있어요. 누가 잃어버렸을까요?',
      done: '주운 지갑을 주인에게 돌려드렸어요. 정직한 마음은 모두를 기쁘게 해요.',
      stages: [go(spot('village', 1960, 1420, 'prop_wallet', 44, '떨어진 지갑', '👛'), '👛 지갑 줍기', '지갑을 주웠어요. 안에 코인이 들어 있어요.', { take: 1, hold: 'prop_wallet' }),
        ask(C('주운 지갑을 어떻게 할까요?', [['🔎', '주인을 찾아 돌려줘요'], ['🪙', '내가 가져요']], '주운 물건은 내 것이 아니에요. 주인을 찾아 돌려주어요.')),
        go('npc_gramp', '👛 지갑 돌려드리기', '허허, 내 지갑이구나! 한참 찾았단다. 정말 고맙다.', { who: 'gramp' })] },
    { id: 'promise', g: 'habit', name: '약속 지키기', icon: '⏰', at: 'npc_tori', npc: 'tori', intro: '친구야, 우리 분수대 앞에서 만나기로 약속하자! 내가 먼저 가 있을게.',
      done: '약속한 곳에 제때 갔어요. 약속을 지키면 서로 믿을 수 있어요.',
      stages: [ask(C('약속한 시간이 다 되었어요. 그런데 재미있는 놀이를 하던 중이에요. 어떻게 할까요?', [['🏃', '놀이를 멈추고 약속한 곳으로 가요'], ['🎮', '조금만 더 놀아요']], '기다리는 친구를 생각해요. 약속은 꼭 지켜요.')),
        go(spot('village', 1800, 1420, 'prop_signpost', 100, '약속한 곳', '📍'), '📍 약속한 곳에 서기', '약속한 곳에 왔어요. 토리가 저기서 손을 흔들어요!', { take: 1 }),
        go('npc_tori', '👋 토리 만나기', '와, 딱 맞춰 왔네! 약속 지켜 줘서 고마워.', { who: 'tori' })] },
    { id: 'honest', g: 'eco', name: '정직한 거스름돈', icon: '🪙', at: 'npc_trader', npc: 'trader', intro: '어서 와요! 다섯 코인짜리 풍선을 사러 왔군요. 여기 풍선과 거스름돈이에요.',
      done: '더 받은 거스름돈을 돌려드렸어요. 정직은 가장 값진 것이에요.',
      stages: [ask(Q('열 코인을 내고 다섯 코인짜리 풍선을 샀어요. 거스름돈은 얼마일까요?', 5, '🪙 10 ➖ 🪙 5')),
        ask(C('그런데 아저씨가 일곱 코인을 주셨어요. 어떻게 할까요?', [['🤲', '두 코인을 돌려드려요'], ['🤫', '모른 척 가져가요']], '더 받은 돈은 내 것이 아니에요. 정직하게 돌려드려요.')),
        go('npc_trader', '🪙 더 받은 돈 돌려드리기', '아이고, 내가 잘못 셌네요! 정직한 친구, 정말 고마워요.', { who: 'trader' })] },
    { id: 'nature', g: 'nature', name: '깨끗한 마을', icon: '🍃', at: spot('village', 1320, 1300, 'prop_trash', 44, '버려진 쓰레기', '🗑️'), npc: 'farmer', intro: '풀밭에 쓰레기가 버려져 있어요. 새와 벌레들이 살기 힘들겠어요.',
      done: '쓰레기를 주워 제자리에 버렸어요. 자연을 아끼면 마을이 오래오래 예뻐요.',
      stages: [go(spot('village', 1320, 1300, 'prop_trash', 44, '버려진 쓰레기', '🗑️'), '🍃 쓰레기 줍기', '쓰레기를 주웠어요. 하나 더 있어요!', { take: 1 }),
        go(spot('village', 1160, 1460, 'prop_trash', 44, '버려진 쓰레기', '🗑️'), '🍃 쓰레기 줍기', '모두 주웠어요.', { take: 1 }),
        ask(C('주운 쓰레기는 어떻게 할까요?', [['♻️', '종류대로 나누어 쓰레기통에 버려요'], ['🌊', '개울에 던져요']], '종류대로 나누어 버리면 다시 쓸 수 있어요.')),
        go(spot('village', 1490, 1000, 'prop_bin', 90, '쓰레기통', '🗑️'), '♻️ 나누어 버리기', '쓰레기통에 쏙! 마을이 깨끗해졌어요.', { tool: HAND })] },
    { id: 'queue', g: 'manner', name: '줄 서기', icon: '🚶', at: 'market', npc: 'trader', intro: '시장에 맛있는 과일이 들어왔어요. 그런데 손님들이 길게 줄을 서 있네요.',
      done: '차례를 지켜 기다렸어요. 줄을 서면 모두가 기분 좋게 살 수 있어요.',
      stages: [ask(C('사람들이 줄을 서 있어요. 어디에 설까요?', [['🚶', '맨 뒤에 서요'], ['💨', '앞으로 끼어들어요']], '먼저 온 사람이 먼저예요. 맨 뒤에 서서 차례를 기다려요.')),
        go(spot('village', 2330, 1150, 'prop_signpost', 90, '줄 맨 뒤', '🚩'), '🚶 줄 맨 뒤에 서기', '줄 맨 뒤에 섰어요. 하나, 둘, 셋… 금방 차례가 와요.', { take: 1 }),
        ask(C('기다리는 동안 어떻게 할까요?', [['😊', '앞사람을 밀지 않고 기다려요'], ['😠', '빨리빨리 하고 소리쳐요']], '기다리는 것도 서로를 생각하는 마음이에요.')),
        go('market', '🍎 내 차례에 사기', '차례가 왔어요! 기다려 줘서 고맙대요.', { tool: HAND })] },
    { id: 'cross', g: 'habit', name: '안전하게 길 건너기', icon: '🚦', at: spot('village', 2870, 1070, 'prop_light_red', 190, '신호등', '🚦'), npc: 'gramp', intro: '여기는 수레가 다니는 길이에요. 신호등이 빨간불이에요.',
      done: '초록불에 좌우를 살피고 건넜어요. 길에서는 늘 멈추고, 살피고, 건너요.',
      stages: [go(spot('village', 2870, 1070, 'prop_light_red', 190, '신호등 · 빨간불', '🚦'), '✋ 멈춰서 기다리기', '빨간불이에요. 멈춰서 기다려요. … 초록불로 바뀌었어요!', { take: 1 }),
        ask(C('초록불이 켜졌어요. 어떻게 건널까요?', [['👀', '좌우를 살피고 손을 들고 건너요'], ['🏃', '앞만 보고 뛰어요']], '초록불이어도 좌우를 살피고, 손을 들고 걸어서 건너요.')),
        go(spot('village', 3000, 1250, 'prop_light_green', 190, '건너편', '🚦'), '🚶 길 건너기', '손을 들고 안전하게 건넜어요!', { take: 1 })] },
    { id: 'needs', g: 'eco', name: '필요한 것 먼저 사기', icon: '🛒', at: 'npc_gran', npc: 'gran', intro: '친구야, 장을 좀 봐 줄래요? 코인은 스무 개뿐이라 꼭 필요한 것부터 사야 해요.',
      done: '꼭 필요한 것을 먼저 사고, 갖고 싶은 것은 다음으로 미루었어요. 현명한 장보기예요.',
      stages: [ask(C('저녁을 지어야 해요. 무엇을 먼저 살까요?', [['🍚', '쌀과 채소'], ['🧸', '장난감']], '꼭 필요한 것을 먼저 사요. 장난감은 갖고 싶은 것이에요.')),
        ask(Q('쌀이 열 코인, 채소가 여섯 코인이에요. 모두 얼마일까요?', 16, '🪙 10 ➕ 🪙 6')),
        ask(C('코인이 네 개 남았어요. 사탕은 다섯 코인이에요. 어떻게 할까요?', [['🐷', '남은 코인은 모아 두어요'], ['😭', '사 달라고 떼를 써요']], '모자랄 때는 다음을 위해 모아 두어요.')),
        go('market', '🛒 필요한 것 사기', '쌀과 채소를 샀어요. 코인 네 개가 남았어요.', { tool: HAND, hold: 'prop_groceries' }),
        go('npc_gran', '🧺 장 본 것 전해 드리기', '아이고, 알뜰하게도 봤네요! 남은 코인은 저금통에 넣어 둘게요.', { who: 'gran' })] },
  ];

  // ── 마을 회의: 한 주에 한 번, 마을에 무엇을 꾸밀지 의견을 내고 함께 정한다(틀린 답이 없다) ──
  const MEETING = { id: 'meeting', name: '마을 회의', icon: '🔔',
    ask: '이번 주에 광장을 어떻게 꾸미면 좋을까요? 친구의 생각을 말해 줘요.',
    opts: [['flower', '🌷', '꽃을 더 심어요'], ['lamp', '🏮', '등불을 달아요'], ['flag', '🎏', '깃발을 걸어요']],
    heard: '의견을 말해 줘서 고마워요. 이제 다른 주민들의 생각도 들어 볼까요?',
    same: '가장 많은 주민이 친구와 같은 생각이었어요!', diff: '내 생각과 달라도, 함께 정한 것을 따르는 것이 약속이에요.' };

  // ── 친한 정도: 주민을 도울수록 올라간다 ──
  const FRIEND = [[0, '처음 만난 사이'], [1, '아는 사이'], [3, '친한 사이'], [6, '단짝 친구'], [10, '가장 친한 친구']];

  // ── 마을기업: 코인을 모아 세우면 재료를 맡겨 두고 다음 날 만든 것을 찾아간다. 설비를 고치면 한 번에 더 만든다 ──
  // in 재료 → out 만든 것 n개. cap = 하루에 맡길 수 있는 묶음 수(설비 1단계/2단계)
  const FIRMS = [
    { id: 'juice', name: '사과 주스 회사', icon: '🧃', art: 'bld_juice', lv: 3, cost: 200, up: 250, in: { apple: 2 }, out: 'juice', n: 1, cap: [2, 4], say: '사과를 맡기면 다음 날 주스가 돼요.' },
    { id: 'mill', name: '풍차 방앗간', icon: '🌬️', art: 'bld_windmill', lv: 4, cost: 260, up: 300, in: { wheat: 3 }, out: 'flour', n: 2, cap: [2, 4], say: '밀을 맡기면 바람의 힘으로 밀가루를 빻아요.' },
    { id: 'depot', name: '마을 운송', icon: '🚚', art: 'bld_depot', lv: 4, cost: 300, up: 350, ship: 1, cap: [6, 12], say: '창고에 있는 것을 맡기면 이웃 마을에 실어다 팔아 줘요. 다음 날 코인이 와요.' },
  ];
  const GOODS = [{ id: 'flour', name: '밀가루', icon: '🌾', art: 'item_flour', price: 12 }]; // 마을기업이 만드는 새 물건
  // ── 납품 계약: 한 주에 하나, 정한 개수를 채워 가져가면 약속한 값을 받는다(못 채워도 벌이 없다) ──
  const CONTRACTS = [
    { item: 'carrot', n: 6, pay: 54, who: '이웃 마을 식당' }, { item: 'wheat', n: 8, pay: 60, who: '이웃 마을 빵집' }, { item: 'potato', n: 5, pay: 52, who: '마을 학교 급식실' },
    { item: 'egg', n: 6, pay: 45, who: '이웃 마을 빵집' }, { item: 'tomato', n: 6, pay: 80, who: '이웃 마을 식당' }, { item: 'berry', n: 8, pay: 140, who: '잔치 준비 모임' }, { item: 'milk', n: 6, pay: 45, who: '마을 학교 급식실' },
  ];

  // ── 모으기: 새 곳에서 날마다 몇 가지가 나타난다. 다가가서 잡으면 도감(박물관)에 실린다 ──
  const COLLECT = {
    bug: { name: '곤충', icon: '🐞', area: 'forest', tool: 'tool_net', label: '🦋 살짝 잡아 보기', free: '도감에 그려 넣고 다시 놓아주었어요.', list: [['bug_ladybug', '무당벌레', '🐞'], ['bug_butterfly', '나비', '🦋'], ['bug_dragonfly', '잠자리', '🪰'], ['bug_beetle', '사슴벌레', '🪲'], ['bug_grasshopper', '메뚜기', '🦗'], ['bug_cicada', '매미', '🪳']] },
    flower: { name: '꽃', icon: '🌼', area: 'forest', label: '🌼 꽃 살펴보기', free: '꺾지 않고 눈으로 보고 도감에 그려 넣었어요.', list: [['flo_dandelion', '민들레', '🌼'], ['flo_cosmos', '코스모스', '🌸'], ['flo_azalea', '진달래', '🌺'], ['flo_sunflower', '해바라기', '🌻'], ['flo_clover', '네잎클로버', '🍀'], ['flo_violet', '제비꽃', '💜']] },
    fish: { name: '물고기', icon: '🐟', area: 'river', tool: 'tool_rod', label: '🎣 낚시하기', free: '도감에 그려 넣고 물로 돌려보냈어요.', list: [['fish_carp', '잉어', '🐟'], ['fish_minnow', '피라미', '🐠'], ['fish_catfish', '메기', '🐡'], ['fish_trout', '송어', '🎏'], ['fish_crab', '민물게', '🦀'], ['fish_frog', '개구리', '🐸']] },
    sea: { name: '바닷가', icon: '🐚', area: 'beach', label: '🐚 주워 보기', free: '도감에 실었어요.', list: [['sea_shell', '소라 껍데기', '🐚'], ['sea_starfish', '불가사리', '⭐'], ['sea_clam', '조개껍데기', '🦪'], ['sea_conch', '고둥', '🐌']] },
  };
  // 박물관 전시: 모험(바다·공룡·우주)을 끝내면 전시물이 놓인다
  const EXHIBITS = [
    { id: 'fossil', name: '공룡 화석', icon: '🦴', art: 'item_fossil', ids: ['s2', 'en3'], say: '공룡 골짜기 모험에서 찾은 화석이에요. 아주 오래전에 살던 공룡의 뼈예요.' },
    { id: 'pearl', name: '바다 진주', icon: '🦪', art: 'item_pearl', ids: ['s3', 'en2', 'm2'], say: '바닷속 모험에서 만난 진주예요. 조개가 오랫동안 품어서 만들어요.' },
    { id: 'meteor', name: '별똥별 조각', icon: '☄️', art: 'item_meteor', ids: ['s5', 'm4'], say: '우주 모험에서 가져온 별똥별 조각이에요. 하늘에서 떨어진 돌이에요.' },
  ];
  // ── 계절(달로 정해진다)과 잔치 ──
  const SEASONS = [
    { id: 'spring', name: '봄', icon: '🌸', months: [3, 4, 5], say: '봄이에요. 꽃이 피고 새싹이 돋아요.' },
    { id: 'summer', name: '여름', icon: '🌞', months: [6, 7, 8], say: '여름이에요. 해가 길고 나무가 푸르러요.' },
    { id: 'fall', name: '가을', icon: '🍁', months: [9, 10, 11], say: '가을이에요. 곡식이 익고 단풍이 들어요.' },
    { id: 'winter', name: '겨울', icon: '⛄', months: [12, 1, 2], say: '겨울이에요. 눈이 내리고 모두 따뜻하게 지내요.' },
  ];
  const FESTIVALS = [ // 달마다 첫 주말(토·일)에 광장에서 열린다
    { m: [3, 4, 5], name: '봄꽃 잔치', say: '봄꽃 잔치가 열렸어요! 광장이 꽃으로 가득해요.' }, { m: [6, 7, 8], name: '여름 물놀이 잔치', say: '여름 물놀이 잔치가 열렸어요! 분수대가 시원해요.' },
    { m: [9, 10, 11], name: '가을 추수 잔치', say: '가을 추수 잔치가 열렸어요! 거둔 것을 함께 나누어요.' }, { m: [12, 1, 2], name: '겨울 등불 잔치', say: '겨울 등불 잔치가 열렸어요! 따뜻한 등불이 마을을 밝혀요.' },
  ];
  // ── 집: 방마다 자리가 따로 있다(가구는 village_data.js 의 FURN, room 으로 나눈다) ──
  const ROOMS = [
    { id: 'bed', name: '침실', icon: '🛏️', bg: 'bg_room', lv: 1 }, { id: 'living', name: '거실', icon: '🛋️', bg: 'bg_living', lv: 2 },
    { id: 'yard', name: '정원', icon: '🌻', bg: 'bg_yard', lv: 2 }, { id: 'art', name: '미술방', icon: '🎨', bg: 'bg_art', lv: 3 }, { id: 'pet', name: '단짝 방', icon: '🐾', bg: 'bg_petroom', lv: 3 },
  ];
  // 방마다 가구 자리: at = [왼쪽 %, 바닥이 닿는 높이 %, 키 %], flat = 바닥에 눕는 것(깔개·연못). 침실 자리는 village_data.js 의 SLOTS(그대로 둔다)
  const ROOM_SLOTS = {
    living: [{ id: 'l_clock', name: '벽시계', at: [7, 30, 15] }, { id: 'l_sofa', name: '소파', at: [20, 88, 38] }, { id: 'l_light', name: '등', at: [36, 82, 44] }, { id: 'l_table', name: '탁자', at: [64, 95, 22] }, { id: 'l_shelf', name: '장식장', at: [86, 84, 46] }, { id: 'l_rug', name: '깔개', at: [56, 100, 34], flat: 1 }],
    yard: [{ id: 'y_tree', name: '나무', at: [12, 62, 56] }, { id: 'y_bird', name: '새집', at: [30, 52, 30] }, { id: 'y_bench', name: '긴 의자', at: [66, 64, 24] }, { id: 'y_swing', name: '놀이', at: [88, 66, 40] }, { id: 'y_pond', name: '연못', at: [27, 92, 26], flat: 1 }, { id: 'y_gate', name: '꽃문', at: [50, 50, 34] }],
    art: [{ id: 'a_frame', name: '전시 액자', at: [12, 42, 24] }, { id: 'a_shelf', name: '물감 선반', at: [35, 47, 17] }, { id: 'a_table', name: '작업 탁자', at: [20, 93, 30] }, { id: 'a_light', name: '조명', at: [93, 87, 46] }, { id: 'a_rug', name: '깔개', at: [47, 100, 28], flat: 1 }],
    pet: [{ id: 'p_house', name: '단짝 집', at: [14, 84, 46] }, { id: 'p_bed', name: '잠자리', at: [32, 85, 20] }, { id: 'p_bowl', name: '밥그릇', at: [28, 99, 11] }, { id: 'p_toy', name: '장난감', at: [78, 98, 18] }, { id: 'p_tower', name: '놀이 탑', at: [90, 84, 54] }, { id: 'p_rug', name: '깔개', at: [63, 100, 28], flat: 1 }],
  };
  // 방 가구(침실 가구는 village_data.js 의 FURN). 기본은 코인, 꾸밈은 별(가구·벽지 50~180 · 정원 100~300 · 단짝 가구 60~150)
  const ROOM_FURN = [
    { id: 'l_clock', slot: 'l_clock', name: '뻐꾸기 시계', icon: '🕰️', art: 'furn_l_clock', coin: 50 },
    { id: 'l_sofa', slot: 'l_sofa', name: '초록 소파', icon: '🛋️', art: 'furn_l_sofa', coin: 110 }, { id: 'l_sofa_cloud', slot: 'l_sofa', name: '구름 소파', icon: '☁️', art: 'furn_l_sofa_cloud', star: 150 },
    { id: 'l_light', slot: 'l_light', name: '키 큰 등', icon: '💡', art: 'furn_l_light', coin: 55 }, { id: 'l_light_star', slot: 'l_light', name: '별빛 등', icon: '🌟', art: 'furn_l_light_star', star: 90 },
    { id: 'l_table', slot: 'l_table', name: '둥근 탁자', icon: '🍵', art: 'furn_l_table', coin: 70 },
    { id: 'l_shelf', slot: 'l_shelf', name: '장식장', icon: '🗄️', art: 'furn_l_shelf', coin: 90 }, { id: 'l_shelf_toy', slot: 'l_shelf', name: '장난감 장식장', icon: '🧸', art: 'furn_l_shelf_toy', star: 120 },
    { id: 'l_rug', slot: 'l_rug', name: '폭신한 깔개', icon: '🟤', art: 'furn_l_rug', coin: 45 }, { id: 'l_rug_flower', slot: 'l_rug', name: '꽃무늬 깔개', icon: '🌸', art: 'furn_l_rug_flower', star: 60 },
    { id: 'y_tree', slot: 'y_tree', name: '사과나무', icon: '🌳', art: 'furn_y_tree', coin: 100 }, { id: 'y_tree_cherry', slot: 'y_tree', name: '벚꽃나무', icon: '🌸', art: 'furn_y_tree_cherry', star: 150 },
    { id: 'y_bird', slot: 'y_bird', name: '새집', icon: '🐦', art: 'furn_y_bird', coin: 45 },
    { id: 'y_bench', slot: 'y_bench', name: '나무 의자', icon: '🪑', art: 'furn_y_bench', coin: 80 },
    { id: 'y_swing', slot: 'y_swing', name: '그네', icon: '🛝', art: 'furn_y_swing', star: 180 }, { id: 'y_sandbox', slot: 'y_swing', name: '모래 놀이터', icon: '🏖️', art: 'furn_y_sandbox', coin: 120 },
    { id: 'y_pond', slot: 'y_pond', name: '작은 연못', icon: '💧', art: 'furn_y_pond', star: 200 }, { id: 'y_stones', slot: 'y_pond', name: '디딤돌', icon: '🪨', art: 'furn_y_stones', coin: 60 },
    { id: 'y_gate', slot: 'y_gate', name: '장미 꽃문', icon: '🌹', art: 'furn_y_gate', star: 120 },
    { id: 'a_frame', slot: 'a_frame', name: '나무 액자', icon: '🖼️', art: 'furn_a_frame', coin: 50 }, { id: 'a_frame_gold', slot: 'a_frame', name: '금빛 액자', icon: '✨', art: 'furn_a_frame_gold', star: 100 },
    { id: 'a_shelf', slot: 'a_shelf', name: '물감 선반', icon: '🎨', art: 'furn_a_shelf', coin: 70 },
    { id: 'a_table', slot: 'a_table', name: '작업 탁자', icon: '✂️', art: 'furn_a_table', coin: 80 },
    { id: 'a_light', slot: 'a_light', name: '그림 조명', icon: '🔦', art: 'furn_a_light', star: 80 },
    { id: 'a_rug', slot: 'a_rug', name: '물감 깔개', icon: '🌈', art: 'furn_a_rug', coin: 40 },
    { id: 'p_house', slot: 'p_house', name: '나무 집', icon: '🏠', art: 'furn_p_house', star: 130 },
    { id: 'p_bed', slot: 'p_bed', name: '폭신 방석', icon: '🛏️', art: 'furn_p_bed', coin: 70 }, { id: 'p_bed_cloud', slot: 'p_bed', name: '구름 잠자리', icon: '☁️', art: 'furn_p_bed_cloud', star: 120 },
    { id: 'p_bowl', slot: 'p_bowl', name: '밥그릇', icon: '🥣', art: 'furn_p_bowl', coin: 30 },
    { id: 'p_toy', slot: 'p_toy', name: '공 바구니', icon: '🧺', art: 'furn_p_toy', coin: 50 },
    { id: 'p_tower', slot: 'p_tower', name: '놀이 탑', icon: '🗼', art: 'furn_p_tower', star: 150 },
    { id: 'p_rug', slot: 'p_rug', name: '발자국 깔개', icon: '🐾', art: 'furn_p_rug', coin: 40 }, { id: 'p_rug_star', slot: 'p_rug', name: '별 깔개', icon: '⭐', art: 'furn_p_rug_star', star: 60 },
  ];
  // 작품 이름(아이는 글을 못 쓸 수 있으니 고른다) — 두 낱말을 골라 이름을 짓는다
  const WORK_WORDS = [['행복한', '신나는', '반짝이는', '포근한', '씩씩한', '알록달록'], ['우리 집', '무지개', '단짝', '꽃밭', '바다', '우주', '공룡', '마을']];
  const WORK_ABOUT = ['가족을 생각하며 그렸어요', '단짝과 논 날을 그렸어요', '내가 좋아하는 것을 그렸어요', '꿈에서 본 것을 그렸어요', '오늘 마을에서 본 것을 그렸어요'];

  window.VillageLife = { JOBS, STORIES, MEETING, FRIEND, FIRMS, GOODS, CONTRACTS, COLLECT, EXHIBITS, SEASONS, FESTIVALS, ROOMS, ROOM_SLOTS, ROOM_FURN, WORK_WORDS, WORK_ABOUT };
})();
