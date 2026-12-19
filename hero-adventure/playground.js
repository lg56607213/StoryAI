/* 놀이터 — 마을 서쪽 아래 무지개 문으로 들어가는 넓은 놀이터.
   내 캐릭터가 걸어가서 그네·미끄럼틀·시소·정글짐·구름사다리·모래밭·뺑뺑이·흔들말을 직접 타고,
   동네 친구들(그림으로만 있는 아이들 — 진짜 다른 사용자가 아니다)이 때맞춰 놀러 와서 줄을 서고, 같이 타자고 부른다.
   놀다 보면 안전 약속을 고르는 순간이 나온다. 틀려도 벌은 없고, 지킴이 선생님이 바른 방법을 알려 준 뒤 다시 고른다.
   땅과 자리는 world_data.js(PG), 걷기·그리기는 world.js, 저장·말하기·보호자 기록은 village.js 가 넘겨준 것(C)을 쓴다.
   저장: save.town.pg = { visits, rides{기구:번}, safe{약속:[스스로, 도움받고]}, moral{…}, kids{친구:{n,last,d}}, turn, wash, water, help, push, mis, coin, day{…} }
   새 기구는 EQ 에 한 줄, POSE 에 탄 모습, RIDE 에 타는 차례를 더하면 된다. 새 안전 약속은 SAFE 에 한 줄. */
(function () {
  'use strict';
  const WD = window.WorldData || {}, P = WD.PG || {};
  let C = null; // village.js 가 넘겨준 것들

  // ── 놀이 기구 ──
  const EQ = {
    swing: { name: '그네', icon: '🪢', label: '🪢 그네 타기', cap: 2, dur: 9, h: 340, sits: ['swing_sit', 'swing_pass', 'swing_stop'], g: 'habit' },
    slide: { name: '미끄럼틀', icon: '🛝', label: '🛝 미끄럼틀 타기', cap: 1, dur: 4.5, h: 320, sits: ['slide_up', 'slide_sit', 'slide_wait'], g: 'habit' },
    seesaw: { name: '시소', icon: '⚖️', label: '⚖️ 시소 타기', cap: 2, dur: 11, h: 110, sits: ['seesaw_off'], g: 'math' },
    gym: { name: '정글짐', icon: '🧗', label: '🧗 정글짐 오르기', cap: 3, dur: 9, h: 300, sits: ['jump'], g: 'habit' },
    bars: { name: '구름사다리', icon: '🐒', label: '🐒 구름사다리 건너기', cap: 1, dur: 6, h: 270, sits: ['strings'], g: 'habit' },
    sand: { name: '모래놀이', icon: '🏰', label: '🏰 모래놀이 하기', cap: 3, dur: 11, h: 300, sits: ['sand'], g: 'share' },
    spinner: { name: '뺑뺑이', icon: '🎡', label: '🎡 뺑뺑이 타기', cap: 3, dur: 8, h: 150, sits: ['spin_hold'], g: 'habit' },
    horse: { name: '흔들말', icon: '🐴', label: '🐴 흔들말 타기', cap: 1, dur: 6, h: 170, sits: [], g: 'habit' },
  };
  const EQS = Object.keys(EQ);
  // ── 놀러 오는 친구들 ──
  const KIDS = [
    { id: 'haneul', name: '하늘이', art: 'kid_haneul', icon: '👦', like: 'swing', hi: '안녕!' },
    { id: 'boram', name: '보람이', art: 'kid_boram', icon: '👧', like: 'slide', hi: '왔구나!' },
    { id: 'dodam', name: '도담이', art: 'kid_dodam', icon: '🧒', like: 'sand', hi: '안녕, 친구!' },
    { id: 'saebom', name: '새봄이', art: 'kid_saebom', icon: '👧', like: 'seesaw', hi: '같이 놀자!' },
    { id: 'narae', name: '나래', art: 'kid_narae', icon: '👧', like: 'bars', hi: '반가워!' },
    { id: 'hangyeol', name: '한결이', art: 'kid_hangyeol', icon: '👦', like: 'gym', hi: '어서 와!' },
  ];
  const KID = {}; KIDS.forEach((k) => { KID[k.id] = k; });
  // ── 안전 약속(열여섯 가지): 물음 · 바른 길 · 틀린 길 · 지킴이 선생님이 알려 주는 까닭 ──
  const SAFE = [
    { id: 'swing_sit', g: 'habit', icon: '🪑', name: '그네는 앉아서 두 손으로 잡고 타기', q: '그네는 어떻게 탈까요?', ok: ['🪑', '앉아서 두 손으로 줄을 꼭 잡아요'], no: ['🧍', '서서 한 손으로 타요'], why: '그네는 앉아서, 두 손으로 줄을 꼭 잡고 타요. 서서 타면 떨어질 수 있어요.' },
    { id: 'swing_pass', g: 'habit', icon: '🚸', name: '그네 앞뒤로 지나가지 않기', q: '친구가 그네를 타고 있어요. 그네 옆을 어떻게 지나갈까요?', ok: ['↩️', '멀리 돌아서 가요'], no: ['⚠️', '그네 바로 앞으로 지나가요'], why: '움직이는 그네에 부딪히면 다쳐요. 그네 앞뒤로는 지나가지 않고, 멀리 돌아서 가요.' },
    { id: 'swing_stop', g: 'habit', icon: '✋', name: '그네가 멈춘 뒤에 내리기', q: '그네에서 내리고 싶어요. 어떻게 할까요?', ok: ['✋', '그네가 멈출 때까지 기다렸다가 내려요'], no: ['🤸', '움직일 때 뛰어내려요'], why: '움직이는 그네에서 뛰어내리면 넘어져요. 그네가 다 멈춘 뒤에 천천히 내려요.' },
    { id: 'slide_up', g: 'habit', icon: '🪜', name: '미끄럼틀은 계단으로 올라가기', q: '미끄럼틀 위로 어떻게 올라갈까요?', ok: ['🪜', '계단으로 한 칸씩 올라가요'], no: ['🙃', '미끄럼판을 거꾸로 올라가요'], why: '미끄럼판을 거꾸로 올라가면 내려오는 친구와 부딪혀요. 계단으로 한 칸씩 올라가요.' },
    { id: 'slide_sit', g: 'habit', icon: '🦶', name: '앉아서 발부터 내려오기', q: '미끄럼틀은 어떻게 내려올까요?', ok: ['🦶', '앉아서 발부터 내려와요'], no: ['🙈', '엎드려서 머리부터 내려와요'], why: '머리부터 내려오면 머리를 다칠 수 있어요. 앉아서 발부터 내려와요.' },
    { id: 'slide_wait', g: 'manner', icon: '⏳', name: '아래에 친구가 있으면 기다리기', q: '미끄럼틀 아래에 친구가 아직 있어요. 어떻게 할까요?', ok: ['⏳', '친구가 비킬 때까지 기다려요'], no: ['💨', '그냥 바로 내려가요'], why: '아래에 친구가 있을 때 내려가면 쿵 부딪혀요. 친구가 비킨 뒤에 내려가요.' },
    { id: 'turn', g: 'manner', icon: '🧍', name: '차례 지키기 · 밀지 않기', q: '친구가 먼저 타고 있어요. 어떻게 할까요?', ok: ['🧍', '줄을 서서 내 차례를 기다려요'], no: ['😤', '친구를 밀고 먼저 타요'], why: '밀면 친구가 다쳐요. 줄을 서서 차례를 기다리면 모두 즐겁게 탈 수 있어요.' },
    { id: 'seesaw_off', g: 'manner', icon: '🤝', name: '시소에서 갑자기 내리지 않기', q: '시소에서 내리고 싶어요. 어떻게 할까요?', ok: ['🤝', '친구에게 말하고 같이 천천히 내려요'], no: ['🏃', '말없이 혼자 훌쩍 내려요'], why: '갑자기 내리면 반대쪽 친구가 쿵 떨어져요. 내린다고 말하고 같이 천천히 내려요.' },
    { id: 'jump', g: 'habit', icon: '🧗', name: '높은 곳에서 뛰어내리지 않기', q: '높은 곳에 올라왔어요. 어떻게 내려갈까요?', ok: ['🧗', '두 손으로 잡고 한 칸씩 내려가요'], no: ['🦸', '멋지게 뛰어내려요'], why: '높은 곳에서 뛰어내리면 발목을 다쳐요. 두 손으로 꼭 잡고 한 칸씩 내려가요.' },
    { id: 'strings', g: 'habit', icon: '🎒', name: '끈 달린 옷 · 가방 조심하기', q: '가방을 메고 목도리도 했어요. 놀이 기구를 타기 전에 어떻게 할까요?', ok: ['🎒', '가방과 목도리는 벗어서 의자에 두어요'], no: ['🧣', '그대로 메고 타요'], why: '가방끈이나 목도리가 기구에 걸리면 위험해요. 벗어 두고 가볍게 타요.' },
    { id: 'sand', g: 'manner', icon: '🏰', name: '모래 던지지 않기', q: '모래놀이를 해요. 모래는 어떻게 가지고 놀까요?', ok: ['🏰', '삽으로 떠서 모양을 만들어요'], no: ['🌪️', '친구 쪽으로 던지며 놀아요'], why: '모래가 눈에 들어가면 아파요. 모래는 던지지 않고, 떠서 모양을 만들어요.' },
    { id: 'spin_hold', g: 'habit', icon: '✊', name: '뺑뺑이는 꼭 잡고, 멈춘 뒤에 내리기', q: '뺑뺑이가 빙글빙글 돌아요. 어떻게 탈까요?', ok: ['✊', '손잡이를 꼭 잡고, 멈춘 뒤에 내려요'], no: ['🙌', '손을 놓고 일어서요'], why: '돌 때 손을 놓으면 넘어져요. 손잡이를 꼭 잡고, 다 멈춘 뒤에 내려요.' },
    { id: 'wet', g: 'habit', icon: '☂️', name: '비 온 날에는 젖은 기구 타지 않기', q: '비가 와서 놀이 기구가 젖었어요. 어떻게 할까요?', ok: ['☂️', '미끄러우니까 마른 날에 타요'], no: ['🌧️', '젖어도 그냥 타요'], why: '젖은 기구는 미끄러워서 손을 놓치기 쉬워요. 다 마른 날에 타요.' },
    { id: 'hurt', g: 'share', icon: '🩹', name: '다친 친구를 보면 어른에게 알리기', q: '친구가 넘어져서 무릎을 다쳤어요. 어떻게 할까요?', ok: ['🙋', '괜찮은지 묻고 선생님께 알려요'], no: ['🙈', '못 본 척하고 가요'], why: '다친 친구가 있으면 괜찮은지 묻고, 가까운 어른에게 바로 알려요.' },
    { id: 'stranger', g: 'habit', icon: '🙅', name: '모르는 어른을 따라가지 않기', q: '모르는 어른이 같이 가자고 해요. 어떻게 할까요?', ok: ['🙅', '싫어요! 하고 선생님께 알려요'], no: ['🚶', '따라가요'], why: '모르는 어른은 따라가지 않아요. 싫어요! 하고 크게 말하고, 선생님이나 엄마 아빠에게 알려요.' },
    { id: 'wash', g: 'habit', icon: '🧼', name: '놀고 나서 손 씻기', q: '신나게 놀았어요. 집에 가기 전에 무엇을 할까요?', ok: ['🧼', '비누로 손을 깨끗이 씻어요'], no: ['🍪', '그대로 간식을 먹어요'], why: '놀이터에서 놀면 손에 흙과 세균이 묻어요. 비누로 손을 깨끗이 씻어요.' },
  ];
  // ── 마음 약속: 친구와 지내는 법 ──
  const MORAL = [
    { id: 'share', g: 'share', icon: '🤝', name: '모래 장난감 나누어 쓰기', q: '친구가 삽을 빌려 달라고 해요. 어떻게 할까요?', ok: ['🤝', '그래, 같이 쓰자! 하고 빌려줘요'], no: ['🙅', '싫어, 내 거야! 해요'], why: '장난감을 나누어 쓰면 더 큰 모래성을 같이 만들 수 있어요.' },
    { id: 'include', g: 'share', icon: '👋', name: '혼자 있는 친구에게 같이 놀자고 하기', q: '혼자 서 있는 친구가 있어요. 어떻게 할까요?', ok: ['👋', '같이 놀자! 하고 말해요'], no: ['🙈', '모른 척해요'], why: '혼자 있는 친구는 같이 놀고 싶을지도 몰라요. 먼저 같이 놀자고 말해 봐요.' },
    { id: 'sorry', g: 'manner', icon: '🙇', name: '부딪혔을 때 미안하다고 말하기', q: '달리다가 친구와 쿵 부딪혔어요. 어떻게 할까요?', ok: ['🙇', '미안해, 괜찮아? 하고 말해요'], no: ['🏃', '그냥 가요'], why: '부딪혔을 때는 미안해, 괜찮아? 하고 먼저 말해요. 그러면 친구 마음도 풀려요.' },
    { id: 'tidy', g: 'habit', icon: '📦', name: '놀고 난 장난감 정리하기', q: '모래놀이가 끝났어요. 장난감은 어떻게 할까요?', ok: ['📦', '모래를 털어서 상자에 넣어요'], no: ['🏖️', '그대로 두고 가요'], why: '다 쓴 장난감을 제자리에 두면 다음 친구도 즐겁게 놀 수 있어요.' },
  ];
  const QZ = {}; SAFE.concat(MORAL).forEach((s) => { QZ[s.id] = s; });
  // 안전 지킴이 배지: 스스로(도움 없이) 지킨 약속의 가짓수로 자란다. 살 수 없다
  const BADGES = [[0, '🔰', '안전 새내기'], [3, '🌱', '새싹 지킴이'], [7, '🛡️', '든든 지킴이'], [12, '⭐', '으뜸 지킴이'], [16, '👑', '안전 대장']];
  // 오늘의 놀이터 약속: 보호자가 고른 교육 목표 쪽으로 정해진다
  const MISSIONS = {
    habit: { g: 'habit', icon: '🧼', name: '놀고 나서 손 씻기', say: '오늘의 약속은 손 씻기예요. 신나게 놀고 나서 수돗가에서 손을 씻어요.' },
    manner: { g: 'manner', icon: '🧍', name: '친구를 생각하며 타기', say: '오늘의 약속은 친구를 생각하며 타기예요. 차례를 지키고, 친구가 다치지 않게 살펴요.' },
    share: { g: 'share', icon: '🤝', name: '친구와 같이 놀기', say: '오늘의 약속은 같이 놀기예요. 친구에게 같이 놀자고 말해 봐요.' },
    math: { g: 'math', icon: '⚖️', name: '시소 균형 맞추기', say: '오늘의 약속은 시소 균형 맞추기예요. 시소에 가서 양쪽을 똑같이 맞춰 봐요.' },
  };
  const RULES = [['🪑', '그네는 앉아서 두 손으로 꼭 잡아요.'], ['🦶', '미끄럼틀은 계단으로 올라가서, 앉아서 발부터 내려와요.'], ['🧍', '차례를 지키고 친구를 밀지 않아요.'], ['🧗', '높은 곳에서는 뛰어내리지 않아요.'], ['🙋', '다치거나 무서운 일이 있으면 선생님께 알려요.']];
  const SAYP = {
    come: '놀이터에 왔어요! 타고 싶은 놀이 기구로 걸어가 봐요.', first: '여기는 놀이터예요. 먼저 놀이터 약속을 같이 읽어 볼까요?', rulesEnd: '약속을 잘 지키면 놀이터가 더 즐거워요!',
    newPg: '마을에 놀이터가 생겼어요! 우리 집 아래쪽 무지개 문으로 가 봐요.', gate: '무지개 문을 지나면 놀이터예요. 친구들이 기다려요!',
    night: '밤이 되어서 친구들은 모두 집에 갔어요. 어두울 때는 놀이터에서 놀지 않아요. 내일 낮에 또 만나요!', rain: '오늘은 비가 와서 놀이 기구가 젖었어요. 젖은 기구는 미끄러워요.', wetOk: '맞아요. 오늘은 구경만 하고, 맑은 날에 신나게 타요!',
    good: '맞아요! 안전하게 노는 멋진 친구예요.', good2: '맞아요! 친구를 생각하는 마음이 참 따뜻해요.', coin: '신나게 놀았어요! 오늘의 놀이 선물로 별 다섯 개를 받았어요.', badge: '안전 지킴이 배지가 자랐어요!', mission: '오늘의 놀이터 약속을 지켰어요! 참 잘했어요.',
    turnWait: '줄을 서서 기다려요. 곧 내 차례예요.', turnNow: '다 탔어! 이제 네 차례야.', after: '다음은 내 차례야! 기다릴게.',
    swingTip: '주황 공이 초록색에 오면 발을 굴러요! 한가운데면 더 높이 올라가요.', swingHigh: '와, 하늘까지 닿을 것 같아요!', swingStop: '그네가 천천히 멈춰요. 다 멈추면 내려요.', pushTip: '친구 뒤에서 살살 밀어 줘요. 주황 공이 초록색에 오면 밀어요!', pushDone: '고마워! 덕분에 높이 올라갔어!',
    slideClimb: '계단을 한 칸씩, 손잡이를 잡고 올라가요.', slideTop: '다 올라왔어요! 앉아서 발을 앞으로 뻗어요.', slideGo: '슈웅! 신나게 내려왔어요!', slideClear: '친구가 비켰어요. 이제 내려가도 돼요!',
    seesawNeed: '시소는 둘이 타요. 친구를 불러 볼까요?', seesawCall: '같이 시소 타자!', seesawGuard: '오늘은 선생님이 반대쪽을 눌러 줄게요.', seesawTip: '발로 땅을 살짝 굴러요. 같이 세어 볼까요?', seesawEnd: '하나, 둘, 셋! 같이 천천히 내려요.',
    seesawQ: '시소가 한쪽으로 기울었어요. 양쪽이 똑같아지려면 곰 인형을 몇 개 더 올릴까요?', seesawWhy: '양쪽의 수가 똑같으면 시소가 평평해져요. 하나씩 같이 세어 봐요.', seesawOk: '딱 맞아요! 양쪽이 똑같아서 시소가 평평해졌어요.',
    gymTip: '두 손으로 꼭 잡고 한 칸씩 올라가요.', gymTop: '야호! 꼭대기예요. 멀리까지 다 보여요!', gymDown: '내려갈 때도 한 칸씩, 천천히 내려가요.',
    barsTip: '한 칸씩 손을 옮겨요. 힘들면 매트 위로 살짝 내려와도 돼요.', barsEnd: '끝까지 건넜어요! 팔 힘이 세졌어요.',
    sandTip: '삽으로 모래를 떠서 통에 담아요.', sandShape: '성의 지붕을 만들어요. 세모 모양 틀을 골라 봐요.', sandShapeWhy: '뾰족한 지붕은 세모 모양이에요. 뾰족한 틀을 찾아봐요.', sandDone: '모래성을 다 만들었어요! 정말 멋져요!', sandMore: '모래성을 조금 더 꾸며요.', sandAsk: '나도 삽 좀 빌려줄래?', sandTidy: '장난감을 상자에 넣었어요. 깨끗해졌어요!',
    spinTip: '뺑뺑이를 밀어서 돌려요. 너무 빠르지 않게, 알맞게 돌려요.', spinOn: '손잡이를 꼭 잡아요! 빙글빙글 돌아요!', spinStop: '천천히 멈춰요. 다 멈춘 뒤에 내려요.',
    horseTip: '손잡이를 잡고 앞뒤로 흔들어요.', horseEnd: '이랴! 신나게 달렸어요!',
    fxGreat: '잘했어요!', fxOk: '좋아요!', fxMiss: '초록색에 왔을 때 눌러요!', // 집중 창 때맞추기
    water: '꿀꺽꿀꺽! 놀다가 목이 마르면 물을 마셔요.', wash: '뽀득뽀득! 비누로 손을 깨끗이 씻었어요.', washGo: '맞아요! 수돗가에 가서 손을 씻어요.', bench: '의자에 앉아 잠깐 쉬어요. 단짝도 옆에서 쉬어요.', bin: '여기는 모래 장난감 상자예요. 다 놀면 여기에 넣어요.', castle: '친구가 만든 모래성이에요!',
    none: '지금은 친구들이 아직 안 왔어요. 조금 있으면 놀러 올 거예요.',
    palPlay: '단짝이 신나게 뛰어놀아요! 단짝도 놀이터를 좋아해요.',
    kidYes: '좋아! 얼른 가자!', kidLater: '그래, 다음에 같이 놀자!', kidFirst: '나 먼저 타고 있을게!', kidBye: '나 이제 집에 갈게. 내일 또 놀자!', kidCome: '안녕! 나도 놀러 왔어!', invite: '같이 놀자!', inviteQ: '무엇을 같이 할까요?', withMe: '같이 타니까 더 재미있다!',
    hurtCry: '아야, 넘어졌어. 무릎이 아파.', hurtTell: '맞아요! 지킴이 선생님께 알리러 가요.', hurtGuard: '알려 줘서 고마워요! 이 밴드를 친구에게 가져다줄래요? 선생님도 곧 갈게요.', hurtDone: '밴드를 붙여 줘서 고마워. 이제 괜찮아!', hurtGo: '친구에게 밴드를 가져다줘요.',
    strangerSay: '얘야, 저쪽에 귀여운 강아지가 있는데 같이 보러 갈래?', strangerOk: '참 잘했어요! 모르는 어른은 따라가지 않아요. 선생님이 엄마 아빠께도 알려 드릴게요.',
    lonely: '나도 같이 놀고 싶은데.', lonelyOk: '정말? 고마워! 같이 놀자!', bump: '아얏!', sorryOk: '괜찮아! 우리 같이 놀자.',
    guard: '안녕하세요, 친구! 나는 놀이터 지킴이 선생님이에요. 도움이 필요하면 언제든 불러요.', guardAll: '친구는 놀이터 약속을 모두 잘 지켜요. 정말 든든해요!',
    sitBack: '괜찮아요. 다시 한번 생각해 봐요.',
  };
  const MEMO = {}; EQS.forEach((e) => { MEMO[e] = e === 'sand' ? '지난번에 같이 모래놀이 했지? 오늘도 같이 놀자!' : `지난번에 같이 ${EQ[e].name} 탔지? 오늘도 같이 놀자!`; });
  const TIPS = {}; SAFE.forEach((s) => { TIPS[s.id] = s.why; });

  // ── 저장 ──
  function pg() {
    const t = C.T();
    if (!t.pg || typeof t.pg !== 'object') t.pg = {};
    const d = t.pg;
    ['rides', 'safe', 'moral', 'kids'].forEach((k) => { if (!d[k] || typeof d[k] !== 'object') d[k] = {}; });
    ['visits', 'turn', 'wash', 'water', 'help', 'push', 'mis'].forEach((k) => { d[k] = d[k] || 0; });
    if (!d.day || d.day.d !== C.today()) d.day = { d: C.today(), w: {}, ev: {}, n: 0 };
    return d;
  }
  const solo = () => SAFE.filter((s) => (pg().safe[s.id] || [0, 0])[0] > 0).length; // 스스로 지킨 약속 가짓수
  const badgeOf = (n) => BADGES.filter((b) => n >= b[0]).pop();
  const fkey = (id) => `k_${id}`;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const kidsHere = () => Object.values(kids).filter((k) => k.st2 !== 'bye');
  const $ = (q) => document.querySelector(q);

  // ── 오늘의 약속 ──
  function mission() {
    const t = C.T(), goals = (t.edu.goals || []).filter((g) => MISSIONS[g]), n = C.dayNo(C.today());
    let g = goals.length ? goals[n % goals.length] : ['habit', 'manner', 'share', 'math'][n % 4];
    if ((g === 'manner' || g === 'share') && (C.rain() || !wanted(12).length)) g = 'habit'; // 친구가 못 오는 날
    if (C.rain() && g === 'math') g = 'habit';
    return MISSIONS[g];
  }
  const missionDone = () => pg().day.mis === 1;
  function missionCheck(kind) {
    const d = pg(), m = mission();
    if (d.day.mis || m.g !== kind) return;
    d.day.mis = 1; d.mis++;
    C.gstat(m.g).req++; C.wk().req++;
    const t = C.T(), w = C.weekState();
    if (!t.edu.goals.length || t.edu.goals.includes(m.g)) w.n++; // 주간 목표에도 한 가지로 센다(별은 village.js 의 부탁에서만 준다)
    C.api.persist();
    C.later(1600, () => { C.sfx('fanfare'); C.tell(SAYP.mission, '지킴이 선생님'); C.refresh(); });
  }

  // ── 누가 놀러 와 있나: 시각 · 요일 · 날씨로 정해진다 ──
  function wanted(hour) {
    const d = new Date(), h = hour != null ? hour : d.getHours() + d.getMinutes() / 60, wd = d.getDay(), end = wd === 0 || wd === 6;
    if (h < 7 || h >= 20) return [];
    let n = h < 9 ? 1 : end ? (h < 10 ? 3 : h < 17 ? 6 : h < 18 ? 4 : 2) : h < 14 ? 2 : h < 18 ? 5 : 2; // 평일에는 유치원·학교가 끝난 두 시부터 북적인다
    if (C.rain()) n = Math.min(n, 1);
    const slot = Math.floor((d.getHours() * 60 + d.getMinutes()) / 20), day = C.today();
    const order = KIDS.slice().sort((a, b) => C.hash(`${day}|${a.id}`) - C.hash(`${day}|${b.id}`));
    return order.filter((k, i) => (i + slot) % KIDS.length < n).map((k) => k.id); // 이십 분마다 한 명이 가고 한 명이 온다
  }

  // ── 놀이터 안의 지금 모습(저장하지 않는다) ──
  let on = false, kids = {}, occ = {}, hold = null, sess = null, pend = null, ev = {}, clock = 0, spinA = 0, spinW = 0, seePhi = 0.14, horseAmp = 0;
  let band = false, tickT = 0, inviteT = 9, bumpT = 6, evT = 0, wetTold = false, swAmp = [0, 0];
  const resetOcc = () => { EQS.forEach((e) => { occ[e] = Array(EQ[e].cap).fill(null); }); };

  // ── 탄 모습: 기구마다 자리(s)와 그때(q = {t, p, amp})로 발끝 자리·기울기를 정한다 ──
  const SW = [[-53, -302, 232], [64, -283, 213]]; // 그네 줄이 매달린 곳(기구 발밑에서)과 줄 길이
  const swTh = (s, t, amp) => amp * Math.sin(2.7 * t + s * 1.9);
  const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
  const POSE = {
    swing(s, q) { const [X, Y] = P.swing, [dx, dy, L] = SW[s], th = swTh(s, q.t, q.amp == null ? 0.4 : q.amp), R = L + 58; return { x: X + dx + R * Math.sin(th), y: Y + dy + R * Math.cos(th), rot: -th, z: Y + 1, air: 1 }; },
    slide(s, q) {
      const [X, Y] = P.slide, p = q.p || 0;
      if (p <= 1) return { x: lerp(X - 159, X - 112, p), y: lerp(Y - 58, Y - 226, p) - Math.abs(Math.sin(p * 15.7)) * 5, z: Y + 1, air: 1, dir: 'right' };
      const k = p - 1; return { x: lerp(X - 72, X + 140, k), y: lerp(Y - 226, Y - 20, k), rot: k > 0.02 && k < 0.97 ? -0.62 : 0, z: Y + 1, air: 1, dir: 'right' };
    },
    seesaw(s) { const [X, Y] = P.seesaw, sg = s ? 1 : -1; return { x: X + 8 + sg * 150 * Math.cos(seePhi), y: Y - 62 + sg * 150 * Math.sin(seePhi) + 50, z: Y + 1, air: 1 }; },
    gym(s, q) { const [X, Y] = P.gym, top = [205, 150, 150][s]; return { x: X + [0, -92, 92][s], y: Y - 16 - (q.p || 0) * top, z: Y + 1, air: (q.p || 0) > 0.04, dir: (q.p || 0) > 0.96 || q.down ? 'down' : 'up', f: (q.p || 0) < 0.96 ? Math.floor((q.p || 0) * 9) % 3 : 0 }; },
    bars(s, q) { const [X, Y] = P.bars; return { x: X - 140 + (q.p || 0) * 280, y: Y - 72 + Math.abs(Math.sin((q.p || 0) * 19)) * 6, rot: Math.sin(q.t * 6) * 0.13, z: Y + 1, air: 1 }; },
    sand(s, q) { const S0 = P.sand; return { x: S0[0] + [110, 220, 450][s], y: S0[1] + [210, 96, 240][s] - Math.max(0, Math.sin(q.t * 3 + s * 2)) * 7, z: null }; },
    spinner(s) { const [X, Y] = P.spinner, a = spinA + s * 2.094; return { x: X + 84 * Math.cos(a), y: Y - 74 + 27 * Math.sin(a), z: Y + 2 + Math.sin(a), air: 1 }; },
    horse(s, q) { const [X, Y] = P.horse, r = (q.amp == null ? 0.2 : q.amp) * Math.sin(q.t * 6); return { x: X + 14 + Math.sin(r) * 100, y: Y - 26, rot: r, z: Y + 1, air: 1 }; },
  };
  // 내린 뒤에 서는 곳 · 줄 서는 곳
  const OFF = { swing: (s) => [P.swing[0] + (s ? 110 : -110), P.swing[1] + 66], slide: () => [P.slide[0] + 215, P.slide[1] + 24], seesaw: (s) => [P.seesaw[0] + (s ? 190 : -190), P.seesaw[1] + 52], gym: (s) => [P.gym[0] + [0, -120, 120][s], P.gym[1] + 46],
    bars: () => [P.bars[0] + 190, P.bars[1] + 50], sand: (s) => [P.sand[0] + [110, 220, 450][s], P.sand[1] + [210, 96, 240][s]], spinner: (s) => [P.spinner[0] + [-150, 0, 150][s], P.spinner[1] + 64], horse: () => [P.horse[0] + 90, P.horse[1] + 44] };
  const QSPOT = { swing: (i) => [P.swing[0] - 250 - i * 64, P.swing[1] + 70], slide: (i) => [P.slide[0] - 250 - i * 64, P.slide[1] + 44], seesaw: (i) => [P.seesaw[0] - 260 - i * 64, P.seesaw[1] + 64], gym: (i) => [P.gym[0] - 240 - i * 64, P.gym[1] + 50],
    bars: (i) => [P.bars[0] - 250 - i * 64, P.bars[1] + 60], sand: (i) => [P.sand[0] - 60 - i * 64, P.sand[1] + 330], spinner: (i) => [P.spinner[0] - 190 - i * 64, P.spinner[1] + 80], horse: (i) => [P.horse[0] - 120 - i * 64, P.horse[1] + 60] };
  const kq = (k) => {
    const t = k.rt, d = k.dur, e = k.eq;
    if (e === 'slide') return { t, p: t < 2.4 ? t / 2.4 : t < 3.1 ? 1 : Math.min(2, 1 + (t - 3.1) / 1.2) };
    if (e === 'gym') return { t, p: d - t < 2 ? Math.max(0, (d - t) / 2) : Math.min(1, t / 2.6), down: d - t < 2 };
    if (e === 'bars') return { t, p: Math.min(1, t / Math.max(1, d - 0.3)) };
    if (e === 'swing') return { t: clock, amp: swAmp[k.slot] };
    return { t, amp: 0.2 };
  };

  // ── 친구들: 걸어와서 줄 서고, 타고, 쉬다가, 때가 되면 집에 간다 ──
  function spawn(id, fromGate) {
    const k = kids[id] = { id, def: KID[id], st: 'idle', t: rnd(0.5, 3), x: 0, y: 0, face: 1, wb: 0, rot: 0 };
    if (fromGate) { k.x = P.out[0]; k.y = P.out[1] + rnd(-30, 30); k.hiT = 2; decide(k); }
    else { const h = P.hang[Math.floor(Math.random() * P.hang.length)]; k.x = h[0] + rnd(-50, 50); k.y = h[1] + rnd(-30, 30); if (!C.rain() && Math.random() < 0.7) tryMount(k, Math.random() < 0.5 ? k.def.like : EQS[Math.floor(Math.random() * EQS.length)], true); }
    return k;
  }
  function go(k, x, y, then, speed) { // 기구를 뚫고 가지 않게, 길을 찾아 돌아서 간다
    k.st = 'go'; k.then = then; k.sp = speed || rnd(120, 160);
    let p = null; try { p = on && C.W()._s.grid ? C.W().path(x, y, { x: k.x, y: k.y }) : null; } catch (e) { p = null; }
    k.path = p && p.length ? p.slice() : [[x, y]]; k.tx = k.path[0][0]; k.ty = k.path[0][1];
  }
  const queueLen = (e) => Object.values(kids).filter((k) => k.eq === e && (k.st === 'queue' || (k.st === 'go' && k.toQ))).length;
  function tryMount(k, e, now) {
    const s = occ[e].indexOf(null);
    if (s < 0 || hold === e || (sess && sess.id === e && !sess.open)) return false;
    occ[e][s] = k.id; k.eq = e; k.slot = s; k.st = 'ride'; k.rt = now ? rnd(0, 3) : 0; k.dur = EQ[e].dur + rnd(0, 3); k.toQ = 0;
    if (e === 'swing') swAmp[s] = 0.4;
    return true;
  }
  function dismount(k) {
    const e = k.eq, [x, y] = OFF[e](k.slot);
    if (occ[e][k.slot] === k.id) occ[e][k.slot] = null;
    k.x = x; k.y = y; k.rot = 0; k.z = null; k.air = 0; k.lock = 0; k.st = 'idle'; k.t = rnd(0.8, 2.5); k.eq = null;
  }
  function hang(k) { const h = P.hang[Math.floor(Math.random() * P.hang.length)]; go(k, h[0] + rnd(-60, 60), h[1] + rnd(-30, 30), () => { k.st = 'idle'; k.t = rnd(3, 8); }); }
  function decide(k) {
    k.eq = null; k.toQ = 0;
    if (!wanted().includes(k.id)) return bye(k);
    const r = Math.random();
    const e = C.rain() ? null : r < 0.32 ? k.def.like : r < 0.8 ? EQS[Math.floor(Math.random() * EQS.length)] : null;
    if (!e || hold === e || (sess && sess.id === e) || queueLen(e) >= 2) return hang(k);
    k.eq = e; k.toQ = 1;
    const [x, y] = QSPOT[e](queueLen(e) - 1);
    go(k, x, y, () => { k.st = 'queue'; k.t = 0; k.toQ = 0; });
  }
  function bye(k) { if (k.st === 'ride') dismount(k); say3(k, SAYP.kidBye); go(k, P.out[0] - 30, P.out[1], () => { delete kids[k.id]; C.refresh(); }, 170); k.st2 = 'bye'; }
  function say3(k, text) { C.W().float(k.x, k.y - 160, text.length > 16 ? '👋' : text, '#fff'); }
  function stepKid(k, dt) {
    if (k.st === 'go') {
      const dx = k.tx - k.x, dy = k.ty - k.y, d = Math.hypot(dx, dy), v = k.sp * dt;
      if (d < 6 && k.path && k.path.length > 1) { k.path.shift(); k.tx = k.path[0][0]; k.ty = k.path[0][1]; return; }
      if (d < 6) { k.moving = false; const f = k.then; k.then = null; k.st = 'idle'; k.t = 1; if (f) f(); return; }
      const h = C.W().hero();
      if (!k.rush && C.W()._s.goal && C.W()._s.goal.id === `kid_${k.id}`) { k.moving = false; return; } // 내가 찾아가는 친구는 기다려 준다
      k.x += (dx / d) * v; k.y += (dy / d) * v; k.face = dx < 0 ? -1 : 1; k.moving = true; k.wb += dt * 9;
      if (!sess && bumpT <= 0 && h.moving && k.st2 !== 'bye' && !ev.bump && Math.hypot(h.x - k.x, h.y - k.y) < 40) bump(k);
      return;
    }
    k.moving = false;
    if (k.st === 'idle') { k.t -= dt; if (k.t <= 0 && !k.invite && !k.wait) decide(k); return; }
    if (k.st === 'queue') {
      k.t += dt;
      k.face = P[k.eq][0] < k.x ? -1 : 1;
      if (tryMount(k, k.eq)) return;
      if (k.t > 16 && !(sess && sess.id === k.eq)) decide(k);
      return;
    }
    if (k.st === 'ride') {
      k.rt += dt;
      const e = k.eq, p = POSE[e](k.slot, kq(k));
      k.x = p.x; k.y = p.y; k.rot = p.rot || 0; k.z = p.z; k.air = p.air;
      if (hold === e && !k.lock) k.dur = Math.min(k.dur, k.rt + 2.2); // 기다리는 사람이 있으면 곧 비켜 준다
      if (!k.lock && k.rt >= k.dur) { const wasHold = hold === e; dismount(k); if (wasHold) C.W().float(k.x, k.y - 150, '네 차례야!', '#fff'); }
    }
  }
  function kidEnt(k) {
    const d = k.def, ouch = k.st === 'ouch', fl = C.friendOf(fkey(k.id));
    const e = C.art(ouch ? `${d.art}_ouch` : d.art, k.x, k.y, ouch ? 96 : 134, { id: `kid_${k.id}`, emoji: d.icon, name: `${d.name}${fl ? ` ${'♥'.repeat(fl)}` : ''}`, nameSize: 18, hi: d.hi, act: () => kidTalk(k) });
    const sync = (x) => {
      x.x = k.x; x.y = k.y; x.face = k.face; x.rot = k.rot; x.z = k.z == null ? undefined : k.z; x.wm = k.moving; x.wb = k.wb; x.noShadow = !!k.air;
      x.badge = k.st === 'ouch' ? (band ? '⭐' : ev.hurt === 1 ? '🩹' : null) : k.st === 'lonely' ? '💛' : k.invite ? '💬' : null;
      x.label = k.st === 'ouch' ? (band ? '🩹 밴드 붙여 주기' : '🩹 넘어진 친구 살피기') : k.st === 'lonely' ? '💛 친구에게 말 걸기' : k.invite ? '💬 같이 놀자!' : `💬 ${d.name}${hasBat(d.name) ? '이랑' : '랑'} 이야기하기`;
    };
    sync(e);
    e.upd = (x, dt) => { stepKid(k, dt); sync(x); };
    return e;
  }
  const hasBat = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };

  // ── 때마다 돌아가는 것: 오고 가는 친구 · 같이 놀자는 친구 · 일어나는 일 ──
  function tick(dt) {
    clock += dt;
    bumpT -= dt;
    // 시소 · 뺑뺑이 · 흔들말 · 그네가 움직인다
    const so = occ.seesaw || [], both = so[0] && so[1];
    if (!(sess && sess.id === 'seesaw' && sess.v.own)) seePhi += ((both ? 0.2 * Math.sin(clock * 2.3) : so[0] ? -0.2 : so[1] ? 0.2 : 0.14) - seePhi) * Math.min(1, dt * (both ? 9 : 3));
    const sp = occ.spinner || [], kidsOn = sp.some((x) => x && x !== 'hero');
    if (!(sess && sess.id === 'spinner')) spinW += ((kidsOn ? 1.7 : 0) - spinW) * Math.min(1, dt * 0.9);
    spinA += spinW * dt;
    [0, 1].forEach((s) => { if (!occ.swing[s]) swAmp[s] += (0.035 - swAmp[s]) * Math.min(1, dt * 1.2); });
    horseAmp += (((occ.horse || [])[0] ? 0.2 : 0) - horseAmp) * Math.min(1, dt * 3);
    tickT -= dt;
    if (tickT <= 0) {
      tickT = 4;
      const want = wanted(), here = Object.keys(kids);
      const add = want.filter((id) => !kids[id]);
      if (add.length) { const k = spawn(add[0], true); C.refresh(); C.later(600, () => { if (kids[k.id]) C.W().float(k.x + 60, k.y - 150, '안녕!', '#fff'); }); }
      here.forEach((id) => { const k = kids[id]; if (!want.includes(id) && k.st2 !== 'bye' && !k.lock && k.st !== 'ouch' && !(pend && pend.kid === k) && (k.st === 'idle' || k.st === 'queue')) bye(k); });
    }
    if (sess || !on) return;
    if (pend && (pend.t -= dt) <= 0) { const k = pend.kid; pend = null; k.wait = 0; k.t = 0.5; if (kids[k.id]) C.W().float(k.x, k.y - 158, '먼저 탈게!', '#fff'); C.refresh(); }
    // 같이 놀자고 부르는 친구
    inviteT -= dt;
    Object.values(kids).forEach((k) => { if (k.invite && (k.invT -= dt) <= 0) { k.invite = null; if (k.wait) { k.wait = 0; k.t = 0.5; } } });
    if (inviteT <= 0 && !pend && !C.rain()) {
      inviteT = rnd(16, 26);
      const h = C.W().hero(), c = kidsHere().filter((k) => !k.invite && !k.lock && k.st2 !== 'bye' && (k.st === 'idle' || (k.st === 'ride' && occ[k.eq].includes(null))));
      c.sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y));
      const k = c[0];
      if (k) { k.invite = k.st === 'ride' ? k.eq : freeEq(k.def.like); k.invT = 24; if (k.st === 'idle') k.wait = 1; C.W().float(k.x, k.y - 158, SAYP.invite, '#fff3a0'); C.sfx('pop'); }
    }
    // 가끔 일어나는 일(하루에 한 번씩): 넘어진 친구 · 혼자 있는 친구 · 모르는 어른
    evT += dt;
    const d = pg();
    if (evT > 14 && !ev.hurt && !ev.lonely && !d.day.ev.hurt && d.visits >= 2 && !C.rain() && (C.hash(`hurt|${C.today()}`) % 3 === 0 || !(d.safe.hurt || [0])[0])) {
      const k = kidsHere().find((x) => x.st === 'idle' && !x.invite && x.st2 !== 'bye');
      if (k) { ev.hurt = 1; ev.hurtKid = k; k.st = 'ouch'; k.t = 1e9; C.sfx('pop'); C.W().float(k.x, k.y - 120, '아야!', '#fff'); C.refresh(); }
    }
    if (evT > 30 && !ev.lonely && ev.hurt !== 1 && !d.day.ev.lonely && kidsHere().length >= 2 && !C.rain()) {
      const k = kidsHere().find((x) => x.st === 'idle' && !x.invite && x.st2 !== 'bye');
      if (k) { ev.lonely = k; const s = P.hang[5]; go(k, s[0], s[1], () => { k.st = 'lonely'; C.refresh(); }); k.keep = 'lonely'; d.day.ev.lonely = 1; }
    }
    if (ev.stranger === 1) { const h = C.W().hero(), s = P.gate; if (Math.hypot(h.x - (s[0] + 150), h.y - (s[1] - 150)) < 250) strangerAsk(); }
  }
  const freeEq = (like) => (occ[like].includes(null) ? like : EQS.find((e) => occ[e].includes(null) && e !== 'horse' && e !== 'bars') || like);

  // ── 고르는 판: 안전 약속 · 마음 약속 · 셈 물음. 틀려도 벌은 없다 — 까닭을 듣고 다시 고른다 ──
  let quizEl = null;
  function closeQuiz(res) { const q = quizEl; if (!q) return; quizEl = null; q.el.remove(); q.done(res); }
  /** o = { title, ask, items(html), opts:[[그림, 글]], ok(번호), why, who } → Promise<{ miss, skip }> */
  function quiz(o) {
    return new Promise((done) => {
      if (quizEl) closeQuiz({ skip: 1, miss: 0 });
      C.closeOverlay(); C.api.hush();
      const order = o.opts.map((x, i) => i).sort(() => Math.random() - 0.5), el = document.createElement('div');
      let miss = 0, fin = false;
      el.className = 'vl-over pg-over';
      el.innerHTML = `<div class="vl-sheet pg-quiz"><button class="round-btn vl-x" data-pgx aria-label="돌아가기">←</button><h2>${o.title}</h2>${o.items ? `<div class="pg-items">${o.items}</div>` : ''}<p class="pg-q">${o.ask}</p>
        <div class="pg-opts${o.num ? ' num' : ''}">${order.map((i) => `<button class="pg-opt" data-o="${i}"><i>${o.opts[i][0]}</i><b>${o.opts[i][1]}</b></button>`).join('')}</div>
        <div class="pg-why" hidden><span>${o.whoPic || C.pic('npc_guard', '🧑‍🏫')}</span><p><b>${o.who || '지킴이 선생님'}</b><em></em></p></div></div>`;
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-pgx]')) { C.sfx('tap'); C.api.hush(); return closeQuiz({ skip: 1, miss }); }
        const b = e.target.closest('[data-o]');
        if (!b || fin) return;
        if (+b.dataset.o === o.ok) { fin = true; b.classList.add('ok'); C.sfx('letter'); C.api.hush(); C.say(o.good || SAYP.good); return setTimeout(() => { if (quizEl && quizEl.el === el) closeQuiz({ miss, skip: 0 }); }, o.good === '' ? 500 : 1700); }
        miss++; b.classList.add('no'); C.sfx('nope'); C.FX().shake(b);
        const w = el.querySelector('.pg-why'); w.hidden = false; w.querySelector('em').textContent = o.why;
        C.say(o.why); if (o.onMiss) o.onMiss(el);
      });
      quizEl = { el, done };
      $('#town').appendChild(el);
      setTimeout(() => { if (quizEl && quizEl.el === el) C.say(o.voice || [o.ask].concat(order.map((i) => o.opts[i][1]))); }, 300);
    });
  }
  /** 약속 하나를 묻고 적는다. 스스로 맞히면 [0], 까닭을 듣고 맞히면 [1] 이 오른다 */
  async function ask(id) {
    const isSafe = SAFE.includes(QZ[id]), z = window.Grow.z(QZ[id], isSafe ? SAFE : MORAL, 'pg'); // 초등 나이대는 더 깊은 물음이나 까닭 고르기
    const r = await quiz({ title: isSafe ? `🛡️ 안전 약속` : '💛 마음 약속', ask: z.q, opts: z.opts || [z.ok, z.no], ok: 0, why: z.why, good: isSafe ? SAYP.good : SAYP.good2 });
    if (r.skip) return r;
    const d = pg(), book = isSafe ? d.safe : d.moral, was = solo(), gs = C.gstat(z.g);
    if (!book[id]) book[id] = [0, 0];
    book[id][r.miss ? 1 : 0]++;
    if (r.miss) { gs.hint++; C.wk().hint++; } else { gs.ok++; C.wk().ok++; }
    if (id === 'turn') { d.turn++; if (window.Buddy) window.Buddy.saw('turn'); }
    if (z.g === 'manner') missionCheck('manner');
    if (id === 'share' || id === 'include' || id === 'hurt') { C.T().stat.eco.shared = (C.T().stat.eco.shared || 0) + 1; missionCheck('share'); if (window.Buddy) window.Buddy.saw('share'); }
    C.api.persist();
    const b0 = badgeOf(was), b1 = badgeOf(solo());
    if (b1[0] > b0[0]) C.later(1900, () => badgeUp(b1));
    return r;
  }
  function badgeUp(b) {
    C.sfx('fanfare'); C.api.confetti(26);
    C.overlay(`<h2>🛡️ 안전 지킴이 배지</h2><span class="vl-built pg-badge">${b[1]}</span><p><b>${b[2]}</b></p><p class="vl-sub">스스로 지킨 안전 약속 ${solo()}가지</p><button class="big-btn go" data-x>좋아요!</button>`);
    C.say([SAYP.badge, b[2]]);
    C.checkLevel();
  }
  /** 이번에 물어볼 약속: 아직 스스로 못 지킨 것부터. 다 익힌 것은 세 번에 한 번만 */
  function nextSit(list) {
    const d = pg(), s = list.map((id) => [id, (d.safe[id] || [0, 0])[0]]).sort((a, b) => a[1] - b[1])[0];
    if (!s) return null;
    return s[1] < 2 || Math.random() < 0.34 ? s[0] : null;
  }

  // ── 타는 동안 아래에 뜨는 단추 ──
  let barEl = null;
  function bar(tip, btn, dots) {
    if (sess && sess.fx) { sess.fx.tip(tip); sess.fx.btn(null); sess.fx.bar = null; if (tip) return; }
    if (!barEl) { barEl = document.createElement('div'); barEl.className = 'pg-bar'; barEl.addEventListener('click', (e) => { if (e.target.closest('[data-pgq]')) { C.sfx('tap'); quit(); } else if (e.target.closest('.pg-btn') && barEl.onTap) barEl.onTap(); }); $('#townWorld').appendChild(barEl); }
    barEl.hidden = false; barEl.onTap = null;
    barEl.innerHTML = `<p class="pg-tip">${tip}</p><div class="pg-row"><button class="pg-quit" data-pgq>그만하기</button>${btn ? `<button class="pg-btn">${btn}</button>` : ''}${dots != null ? `<span class="pg-dots">${dots}</span>` : ''}</div>`;
  }
  const barOff = () => { if (barEl) { barEl.hidden = true; barEl.onTap = null; } };
  const CANCEL = { cancel: 1 };
  const live = (s) => { if (sess !== s) throw CANCEL; };
  const sleep = (s, ms) => new Promise((res, rej) => { s.rej.push(rej); setTimeout(res, ms); }).then(() => live(s));
  /** 단추를 n 번 누른다. 누를 때마다 on(i) */
  function taps(s, o) {
    if (!o.plain) return fxTaps(s, o); // 집중 창(아래)
    return new Promise((res, rej) => {
      s.rej.push(rej);
      let i = 0;
      const dots = () => '●'.repeat(i) + '○'.repeat(o.n - i);
      bar(o.tip, o.btn, dots()); if (o.say !== false) C.say(o.tip);
      barEl.onTap = () => {
        if (o.ok && !o.ok()) { C.sfx('pop'); if (o.miss) o.miss(); return; }
        i++; C.sfx(o.sfx || 'pop'); const d = barEl.querySelector('.pg-dots'); if (d) d.textContent = dots();
        if (o.on) o.on(i);
        if (i >= o.n) { barEl.onTap = null; res(); }
      };
    }).then(() => live(s));
  }
  // ── 집중 창: 기구를 타면 큰 창이 떠서 그 기구만 크게 보인다(2026-12-20) ──
  // 아래 때맞추기 막대의 표시가 초록 구역에 왔을 때 단추를 누른다. 한가운데면 '잘했어요!' + 더 크게 움직이고,
  // 초록 안이면 '좋아요!', 빗나가면 다시 기다린다(벌 없음). 두 번 빗나가면 초록 구역이 넓어진다.
  // 그림은 놀이터 기구와 같은 값(그네 흔들림 · 시소 기울기 · 뺑뺑이 빠르기 …)을 읽어서 그린다 — 창을 닫아도 마을의 기구가 같은 모습이다.
  const FW = 1280, FH = 720;
  function fxOpen(s) {
    if (s.fx) return s.fx;
    const el = document.createElement('div'), e = EQ[s.id];
    el.className = 'pg-fx';
    el.innerHTML = `<div class="pg-fx-box"><div class="pg-fx-top"><button class="round-btn pg-fx-back" aria-label="그만하고 내리기">←</button><b>${e.icon} ${e.name}</b><span class="pg-fx-dots"></span></div>
      <canvas class="pg-fx-cv" aria-label="${e.name}"></canvas><p class="pg-fx-tip"></p><div class="pg-fx-row"><button class="pg-quit" data-pgq>그만하기</button><button class="pg-fx-btn" hidden></button></div></div>`;
    $('#townWorld').appendChild(el);
    const cv = el.querySelector('canvas'), ctx = cv.getContext('2d');
    const F = s.fx = { el, cv, ctx, alive: true, bar: null, flash: null, t: 0, parts: [] };
    el.addEventListener('click', (ev2) => { if (ev2.target.closest('[data-pgq], .pg-fx-back')) { C.sfx('tap'); quit(); } });
    const btn = el.querySelector('.pg-fx-btn');
    btn.addEventListener('pointerdown', (ev2) => { ev2.preventDefault(); if (F.press) F.press(); });
    F.tip = (t) => { el.querySelector('.pg-fx-tip').textContent = t || ''; };
    F.btn = (label) => { btn.hidden = !label; if (label) btn.textContent = label; };
    F.dots = (t) => { el.querySelector('.pg-fx-dots').textContent = t || ''; };
    let last = 0;
    const frame = (now) => {
      if (!F.alive) return;
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; F.t += dt;
      const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w && h) {
        if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
        const k = Math.min(w / FW, h / FH), ox = (w - FW * k) / 2, oy = (h - FH * k) / 2;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
        ctx.setTransform(dpr * k, 0, 0, dpr * k, ox * dpr, oy * dpr);
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, FW, FH); ctx.clip();
        try { fxDraw(ctx, s, F, dt); } catch (err) { /* 그림 하나가 틀려도 놀이는 계속 */ }
        ctx.restore();
      }
      F.raf = requestAnimationFrame(frame);
    };
    F.raf = requestAnimationFrame(frame);
    F.close = () => { if (!F.alive) return; F.alive = false; cancelAnimationFrame(F.raf); el.remove(); if (s.fx === F) s.fx = null; };
    C.api.hush();
    return F;
  }
  /** 집중 창에서 때맞춰 n 번 누르기. on(i, grade) — grade 2: 딱 맞음, 1: 초록 안 */
  function fxTaps(s, o) {
    const F = fxOpen(s);
    return new Promise((res, rej) => {
      s.rej.push(rej);
      let i = 0, miss = 0;
      const speed = o.speed || FXSPEED[s.id] || 0.55;
      const newZone = () => { const w = Math.min(0.42, 0.2 + miss * 0.07), c = 0.3 + Math.random() * 0.4; return [Math.max(0.03, c - w / 2), Math.min(0.97, c + w / 2)]; };
      const dots = () => '●'.repeat(i) + '○'.repeat(o.n - i);
      F.bar = { zone: newZone(), t0: F.t, speed }; F.dots(dots()); F.tip(o.tip); F.btn(o.btn);
      if (o.say !== false) C.say(o.tip);
      F.press = () => {
        if (!F.bar || F.lock) return;
        const pos = fxPos(F), g = fxJudge(pos, F.bar.zone);
        if (!g) { miss++; C.sfx('pop'); F.flash = { t: SAYP.fxMiss, c: '#9b876f', at: F.t }; F.bar.zone = newZone(); if (miss === 1 || miss % 3 === 0) C.say(SAYP.fxMiss); return; }
        miss = 0; i++;
        C.sfx(g === 2 ? 'good' : (o.sfx || 'pop'));
        F.flash = g === 2 ? { t: SAYP.fxGreat, c: '#ff8a3d', at: F.t } : { t: SAYP.fxOk, c: '#3f9142', at: F.t };
        if (g === 2) { C.say(SAYP.fxGreat, { rate: 1 }); fxBurst(F, 640, 300); }
        F.dots(dots());
        if (o.on) o.on(i, g);
        if (i >= o.n) { F.press = null; F.bar = null; F.btn(null); F.lock = 1; setTimeout(() => { F.lock = 0; res(); }, 650); return; }
        F.bar.zone = newZone(); F.lock = 1; setTimeout(() => { F.lock = 0; }, 260);
      };
    }).then(() => live(s));
  }
  const FXSPEED = { swing: 0.5, slide: 0.55, seesaw: 0.6, gym: 0.5, bars: 0.55, sand: 0.6, spinner: 0.55, horse: 0.6 };
  const fxPos = (F) => { const b = F.bar, ph = (F.t - b.t0) * b.speed * 2; return 0.5 - 0.5 * Math.cos(ph * Math.PI); }; // 0 → 1 → 0 왔다 갔다
  function fxJudge(pos, z) { const c = (z[0] + z[1]) / 2, hw = (z[1] - z[0]) / 2, d = Math.abs(pos - c); return d <= hw * 0.42 ? 2 : d <= hw * 1.05 ? 1 : 0; }
  function fxBurst(F, x, y) { for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, v = 140 + Math.random() * 260; F.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, life: 0, max: 0.7 + Math.random() * 0.4, c: ['#ffd54a', '#ff8fb8', '#7fd3ff', '#fff'][i % 4], s: 8 + Math.random() * 8 }); } }
  // 그림 도구
  function fxRR(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  const fxImgs = {};
  function fxImg(src) { if (!src) return null; let im = fxImgs[src]; if (!im) { im = new Image(); im.src = src; fxImgs[src] = im; } return im.complete && im.naturalWidth ? im : null; }
  /** 내 캐릭터(발 자리 x,y · 키 h · 기울기 rot) */
  function fxHero(c, x, y, h, rot, flip) {
    const im = fxImg(C.api.heroSrc ? C.api.heroSrc() : '');
    c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (flip) c.scale(-1, 1);
    if (im) { const w = im.naturalWidth * (h / im.naturalHeight); c.drawImage(im, -w / 2, -h, w, h); }
    else { c.font = `${Math.round(h * 0.7)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; c.textAlign = 'center'; c.fillText('🧒', 0, -h * 0.1); }
    c.restore();
  }
  function fxKid(c, k, x, y, h, rot) { // 같이 탄 친구(그림이 있으면 그림, 없으면 이모지)
    if (!k) return;
    const PK = window.PlayKit, im = PK && PK.artImg ? PK.artImg(k.def.art) : null;
    c.save(); c.translate(x, y); if (rot) c.rotate(rot);
    if (im) { const w = im.naturalWidth * (h / im.naturalHeight); c.drawImage(im, -w / 2, -h, w, h); }
    else { c.font = `${Math.round(h * 0.7)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; c.textAlign = 'center'; c.fillText(k.def.icon, 0, -h * 0.1); }
    c.restore();
  }
  function fxEmoji(c, t, x, y, size, rot) { c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.font = `${size}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 0, 0); c.restore(); }
  function fxText(c, t, x, y, size, color, bg) {
    c.save(); c.font = `${size}px "Jua", "Gowun Dodum", "Malgun Gothic", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (bg) { const w = c.measureText(t).width + size, h = size * 1.5; c.fillStyle = bg; fxRR(c, x - w / 2, y - h / 2, w, h, h / 2); c.fill(); }
    c.fillStyle = color; c.fillText(t, x, y); c.restore();
  }
  function fxSky(c) {
    const g = c.createLinearGradient(0, 0, 0, 520); g.addColorStop(0, '#9fd8ff'); g.addColorStop(1, '#e8f7ff'); c.fillStyle = g; c.fillRect(0, 0, FW, 520);
    c.fillStyle = 'rgba(255,255,255,.9)'; [[200, 90, 1], [700, 60, 0.8], [1100, 120, 1.1]].forEach(([x, y, k]) => { c.beginPath(); c.ellipse(x, y, 70 * k, 26 * k, 0, 0, 7); c.ellipse(x - 40 * k, y + 8, 40 * k, 20 * k, 0, 0, 7); c.ellipse(x + 44 * k, y + 6, 46 * k, 22 * k, 0, 0, 7); c.fill(); });
    c.fillStyle = '#a6db7f'; c.fillRect(0, 520, FW, 200); c.fillStyle = '#8fcf63'; for (let x = -40; x < FW; x += 170) { c.beginPath(); c.ellipse(x + 80, 528, 110, 14, 0, 0, 7); c.fill(); }
  }
  const fxShadow = (c, x, y, r) => { c.save(); c.globalAlpha = 0.18; c.fillStyle = '#243018'; c.beginPath(); c.ellipse(x, y, r, r * 0.3, 0, 0, 7); c.fill(); c.restore(); };
  const fxPole = (c, x1, y1, x2, y2, w, col) => { c.save(); c.strokeStyle = col || '#e8584f'; c.lineWidth = w || 22; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore(); };
  /** 기구마다 크게 그린다 */
  const FXDRAW = {
    swing(c, s) {
      const q = s.q || { amp: 0.05 }, th = swTh(s.slot || 0, clock, q.amp == null ? 0.05 : q.amp), px = 640, py = 110, L = 360;
      fxPole(c, 330, 600, 420, 100); fxPole(c, 510, 600, 420, 100); fxPole(c, 950, 600, 860, 100); fxPole(c, 770, 600, 860, 100); fxPole(c, 400, 104, 880, 104, 26, '#f2b134');
      const sx = px + L * Math.sin(th), sy = py + L * Math.cos(th);
      fxShadow(c, px + L * Math.sin(th) * 1.05, 610, 80);
      c.save(); c.strokeStyle = '#8a6a48'; c.lineWidth = 6; [-46, 46].forEach((d) => { c.beginPath(); c.moveTo(px + d, py); c.lineTo(sx + d * Math.cos(th), sy - d * Math.sin(th)); c.stroke(); }); c.restore();
      fxHero(c, sx, sy + 34, 230, -th);
      c.save(); c.translate(sx, sy); c.rotate(-th); c.fillStyle = '#5b9bd5'; fxRR(c, -66, -6, 132, 20, 8); c.fill(); c.restore();
      const amp = q.amp || 0; fxText(c, amp > 0.5 ? '하늘 높이!' : amp > 0.3 ? '높이높이!' : amp > 0.15 ? '슝슝!' : '살랑살랑', 1120, 170, 30, '#4a3826', 'rgba(255,255,255,.85)');
    },
    slide(c, s) {
      const q = s.q || { p: 0 }, p = q.p || 0;
      c.save(); c.strokeStyle = '#8a6a48'; c.lineWidth = 14; c.beginPath(); c.moveTo(300, 600); c.lineTo(360, 250); c.moveTo(400, 600); c.lineTo(450, 250); c.stroke(); c.lineWidth = 8; for (let r = 0; r < 6; r++) { const y = 560 - r * 58, k = (600 - y) / 350; c.beginPath(); c.moveTo(300 + 60 * k, y); c.lineTo(400 + 50 * k, y); c.stroke(); } c.restore();
      c.save(); c.fillStyle = '#ffcf3f'; c.beginPath(); c.moveTo(450, 240); c.quadraticCurveTo(760, 300, 1040, 600); c.lineTo(1100, 600); c.quadraticCurveTo(800, 250, 460, 210); c.closePath(); c.fill(); c.fillStyle = '#e8584f'; fxRR(c, 340, 205, 140, 40, 14); c.fill(); c.restore();
      let x, y, rot = 0;
      if (p <= 1) { x = 350 + p * 60; y = 600 - p * 360 - Math.abs(Math.sin(p * 15.7)) * 6; }
      else { const k = p - 1, a = 1 - k; x = a * a * 460 + 2 * a * k * 770 + k * k * 1060; y = a * a * 220 + 2 * a * k * 280 + k * k * 590; rot = k > 0.02 && k < 0.97 ? 0.55 : 0; }
      fxShadow(c, x, 610, 60); fxHero(c, x, y, 210, rot);
    },
    seesaw(c, s) {
      const ph = seePhi * 1.2, cx = 640, cy = 520;
      c.save(); c.fillStyle = '#e8584f'; c.beginPath(); c.moveTo(cx - 70, 610); c.lineTo(cx + 70, 610); c.lineTo(cx, cy); c.closePath(); c.fill(); c.restore();
      c.save(); c.translate(cx, cy); c.rotate(ph); c.fillStyle = '#f2b134'; fxRR(c, -440, -18, 880, 36, 16); c.fill(); c.fillStyle = '#5b9bd5'; [-380, 380].forEach((x) => { fxRR(c, x - 10, -80, 20, 64, 8); c.fill(); }); c.restore();
      const me = s.slot ? 1 : -1, pt = (sg) => [cx + sg * 330 * Math.cos(ph), cy + sg * 330 * Math.sin(ph) - 10];
      const [hx, hy] = pt(me); fxHero(c, hx, hy, 220, ph);
      const k = s.partner || (occ.seesaw[1 - (s.slot || 0)] && occ.seesaw[1 - (s.slot || 0)] !== 'hero' ? kids[occ.seesaw[1 - (s.slot || 0)]] : null);
      const [kx, ky] = pt(-me); if (k) fxKid(c, k, kx, ky, 210, ph); else fxText(c, '선생님이 눌러 줘요', kx, ky - 60, 22, '#4a3826', 'rgba(255,255,255,.85)');
    },
    gym(c, s) {
      const q = s.q || { p: 0 }, p = q.p || 0;
      c.save(); c.strokeStyle = '#3f9fe0'; c.lineWidth = 14; c.lineCap = 'round';
      for (let i = 0; i <= 4; i++) { const x = 420 + i * 110; c.beginPath(); c.moveTo(x, 610); c.lineTo(x, 170); c.stroke(); }
      for (let j = 0; j <= 4; j++) { const y = 610 - j * 110; c.beginPath(); c.moveTo(420, y); c.lineTo(860, y); c.stroke(); }
      c.restore();
      fxEmoji(c, '🚩', 900, 140, 60);
      fxHero(c, 640 + Math.sin(p * 18) * 10, 612 - p * 400, 210, Math.sin(p * 18) * 0.05);
      if (p > 0.96 && !q.down) fxText(c, '야호!', 640, 120, 40, '#ff8a3d', 'rgba(255,255,255,.9)');
    },
    bars(c, s) {
      const q = s.q || { p: 0 }, p = q.p || 0;
      fxPole(c, 230, 620, 250, 230, 22, '#e8584f'); fxPole(c, 1050, 620, 1030, 230, 22, '#e8584f'); fxPole(c, 240, 240, 1040, 240, 18, '#f2b134');
      c.save(); c.fillStyle = '#9adf8c'; fxRR(c, 260, 600, 760, 30, 14); c.fill(); c.restore();
      for (let i = 0; i <= 7; i++) { const x = 290 + i * 100; c.save(); c.fillStyle = i <= Math.round(p * 7) ? '#ffd23b' : '#fff'; c.beginPath(); c.arc(x, 240, 12, 0, 7); c.fill(); c.restore(); }
      const x = 290 + p * 700; fxHero(c, x, 470 + Math.abs(Math.sin(p * 22)) * 8, 230, Math.sin(clock * 6) * 0.1);
    },
    sand(c, s) {
      const n = s.v.castle || 0, dig = clock - (s.v.digT || -9);
      c.save(); c.fillStyle = '#f0d898'; c.beginPath(); c.ellipse(640, 560, 520, 120, 0, 0, 7); c.fill(); c.fillStyle = '#e6c97c'; c.beginPath(); c.ellipse(640, 575, 430, 80, 0, 0, 7); c.fill(); c.restore();
      for (let i = 0; i < n; i++) { const w = 240 - i * 60, y = 540 - i * 70; c.save(); c.fillStyle = '#e9c873'; c.fillRect(760 - w / 2, y - 70, w, 70); c.fillStyle = '#d8b25a'; for (let b = 0; b < 4; b++) c.fillRect(760 - w / 2 + b * (w / 4), y - 86, w / 8, 18); c.restore(); }
      if (n >= 3) fxEmoji(c, '🚩', 760, 290, 50);
      fxEmoji(c, '🪣', 1000, 520, 90);
      const b = dig < 0.8 ? Math.abs(Math.sin(dig * 11)) * 14 : 0;
      fxHero(c, 420, 600 - b, 230, dig < 0.8 ? Math.sin(dig * 11) * 0.07 : 0);
      fxEmoji(c, '🥄', 510, 520 - b, 60, -0.6);
    },
    spinner(c, s) {
      const cx = 640, cy = 520, R = 330;
      c.save(); c.fillStyle = '#c45a4f'; c.beginPath(); c.ellipse(cx, cy + 26, R, 96, 0, 0, 7); c.fill(); c.fillStyle = '#ffcf3f'; c.beginPath(); c.ellipse(cx, cy, R, 96, 0, 0, 7); c.fill(); c.restore();
      const segs = 6; for (let i = 0; i < segs; i++) { const a = spinA + (i / segs) * 6.283; c.save(); c.strokeStyle = i % 2 ? '#e8584f' : '#5b9bd5'; c.lineWidth = 10; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + R * 0.96 * Math.cos(a), cy + 92 * Math.sin(a)); c.stroke(); c.restore(); }
      for (let i = 0; i < 3; i++) { const a = spinA + i * 2.094; const x = cx + 230 * Math.cos(a), y = cy + 66 * Math.sin(a); fxPole(c, x, y, x, y - 130, 10, '#8a6a48'); }
      const on = s.v.spinOn;
      if (on) { const a = spinA + (s.slot || 0) * 2.094; fxHero(c, cx + 230 * Math.cos(a), cy + 66 * Math.sin(a) + 6, 210); }
      else fxHero(c, cx - R - 70, cy + 80, 220, 0.12);
      fxText(c, spinW > 2.2 ? '빙글빙글 쌩쌩!' : spinW > 1.3 ? '빙글빙글!' : spinW > 0.3 ? '살살 돌아요' : '', 1100, 170, 30, '#4a3826', spinW > 0.3 ? 'rgba(255,255,255,.85)' : null);
    },
    horse(c, s) {
      const q = s.v.q || { amp: 0.03 }, r = (q.amp || 0) * Math.sin(clock * 6), cx = 640, base = 620;
      c.save(); c.strokeStyle = '#8a8f99'; c.lineWidth = 10; c.beginPath(); for (let i = 0; i <= 8; i++) { const y = base - i * 14, x = cx + (i % 2 ? 26 : -26) + Math.sin(r) * i * 5; if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); c.fillStyle = '#6b7280'; fxRR(c, cx - 90, base - 6, 180, 20, 8); c.fill(); c.restore();
      // 흔들말: 용수철 위 몸통 · 목 · 머리 · 갈기 · 꼬리 · 손잡이. 내 캐릭터는 등에 앉는다(다리는 몸통 뒤로)
      c.save(); c.translate(cx, base - 110); c.rotate(r);
      fxHero(c, -10, -40, 200, 0);
      c.fillStyle = '#c98b4f'; c.beginPath(); c.ellipse(0, -40, 150, 52, 0, 0, 7); c.fill();
      c.fillStyle = '#b5773d'; c.beginPath(); c.moveTo(95, -70); c.lineTo(150, -170); c.lineTo(200, -150); c.lineTo(140, -40); c.closePath(); c.fill();
      c.beginPath(); c.ellipse(205, -160, 58, 34, -0.35, 0, 7); c.fill();
      c.fillStyle = '#7a4a24'; c.beginPath(); c.moveTo(150, -175); c.quadraticCurveTo(110, -150, 100, -80); c.lineTo(122, -84); c.quadraticCurveTo(130, -140, 165, -168); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(-145, -50); c.quadraticCurveTo(-210, -40, -200, 30); c.quadraticCurveTo(-175, -10, -140, -30); c.closePath(); c.fill();
      c.fillStyle = '#3b2a1a'; c.beginPath(); c.arc(222, -170, 6, 0, 7); c.fill();
      c.fillStyle = '#e8584f'; fxRR(c, 150, -150, 16, 50, 6); c.fill(); fxRR(c, 128, -132, 60, 14, 7); c.fill();
      c.fillStyle = '#5b9bd5'; fxRR(c, -40, -96, 110, 18, 8); c.fill();
      c.restore();
      fxText(c, (q.amp || 0) > 0.2 ? '이랴, 쌩쌩!' : (q.amp || 0) > 0.1 ? '따각따각!' : '흔들흔들', 1100, 170, 30, '#4a3826', 'rgba(255,255,255,.85)');
    },
  };
  function fxDraw(c, s, F, dt) {
    fxSky(c);
    (FXDRAW[s.id] || (() => 0))(c, s, F);
    // 때맞추기 막대
    if (F.bar) {
      const x = 240, y = 650, w = 800, z = F.bar.zone, pos = fxPos(F);
      c.save(); c.fillStyle = '#fff'; fxRR(c, x, y, w, 44, 22); c.fill(); c.strokeStyle = '#e2b865'; c.lineWidth = 5; c.stroke();
      c.fillStyle = '#9be38b'; fxRR(c, x + w * z[0], y + 5, w * (z[1] - z[0]), 34, 17); c.fill();
      const zc = x + w * (z[0] + z[1]) / 2, zw = w * (z[1] - z[0]) * 0.42; c.fillStyle = '#3fae45'; fxRR(c, zc - zw / 2, y + 5, zw, 34, 17); c.fill();
      c.fillStyle = '#ff8a3d'; c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.arc(x + w * pos, y + 22, 20, 0, 7); c.fill(); c.stroke();
      c.restore();
    }
    // 판정 글자
    if (F.flash) { const a = F.t - F.flash.at; if (a > 1.1) F.flash = null; else { c.save(); c.globalAlpha = a < 0.8 ? 1 : (1.1 - a) / 0.3; fxText(c, F.flash.t, 640, 230 - a * 40, 60, F.flash.c, 'rgba(255,255,255,.92)'); c.restore(); } }
    for (let i = F.parts.length - 1; i >= 0; i--) { const q = F.parts[i]; q.life += dt; q.vy += 500 * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.life > q.max) { F.parts.splice(i, 1); continue; } c.globalAlpha = 1 - q.life / q.max; c.fillStyle = q.c; c.fillRect(q.x - q.s / 2, q.y - q.s / 2, q.s, q.s); }
    c.globalAlpha = 1;
  }
  const tween = (s, ms, fn) => new Promise((res, rej) => { s.rej.push(rej); const t0 = clock; const step = () => { if (sess !== s) return; const k = Math.min(1, ((clock - t0) * 1000) / ms); fn(k); if (k >= 1) res(); else requestAnimationFrame(step); }; step(); }).then(() => live(s));

  /** 놀이 기구 앞에서 '하기' 를 눌렀다 */
  async function use(id) {
    if (sess || !on) return;
    const d = pg(), hr = new Date().getHours();
    if (hr >= 20 || hr < 7) { C.sfx('pop'); return C.tell(SAYP.night, '지킴이 선생님'); } // 어두울 때는 타지 않는다
    if (C.rain()) { // 비 오는 날: 젖은 기구는 타지 않는다
      const s0 = sess = { id, v: {}, rej: [], open: 1, pre: 1 };
      const r = await ask('wet'); if (sess !== s0) return; sess = null;
      if (!r.skip) C.tell(SAYP.wetOk, '지킴이 선생님');
      return;
    }
    const s = sess = { id, v: {}, rej: [], open: 1, pre: 1 }; // open: 친구가 옆자리에 타도 된다
    try {
      let partner = pend && pend.eq === id && kids[pend.kid.id] ? pend.kid : null;
      if (pend) { pend.kid.wait = 0; pend = null; }
      // 차례: 자리가 없으면 줄을 선다. 타던 친구는 곧 비켜 준다 — 오래 막히지 않는다
      if (!occ[id].includes(null)) {
        hold = id;
        const r = await ask('turn'); live(s);
        if (r.skip) { hold = null; sess = null; return; }
        bar(SAYP.turnWait, null); C.say(SAYP.turnWait);
        for (let n = 0; n < 60 && !occ[id].includes(null); n++) await sleep(s, 150);
        if (!occ[id].includes(null)) { const k = kids[occ[id][0]]; if (k) dismount(k); else occ[id][0] = null; }
        C.sfx('good');
      }
      hold = null;
      const slot = occ[id].indexOf(null);
      occ[id][slot] = 'hero'; s.slot = slot; s.pre = 0;
      await RIDE[id](s, partner, d);
      live(s);
      finish(s, partner);
    } catch (err) {
      if (err !== CANCEL) throw err;
    }
  }
  function release(s) {
    if (s.slot != null && occ[s.id][s.slot] === 'hero') occ[s.id][s.slot] = null;
    Object.values(kids).forEach((k) => { if (k.lock) { k.lock = 0; k.dur = Math.min(k.dur, k.rt + rnd(1.5, 4)); } });
    hold = null; barOff(); if (s.fx) s.fx.close();
    const W = C.W();
    if (W._s.ride) { const [x, y] = s.offAt || OFF[s.id](s.slot || 0); W.off(x, y, 'down'); }
    W.busy = false;
  }
  /** 다 탔다: 기록하고, 하루 한 번 작은 선물 */
  function finish(s, partner) {
    const d = pg();
    sess = null; release(s);
    d.rides[s.id] = (d.rides[s.id] || 0) + 1; d.day.n++;
    if (partner || s.partner) played(partner || s.partner, s.id);
    const W = C.W(), h = W.hero();
    W.cheer(1.1); W.burst(h.x, h.y - 90, 12); W.pal().hopT = 1.2;
    let coin = false;
    if (d.coin !== C.today()) { d.coin = C.today(); C.addCoins(5); coin = true; }
    C.api.persist(); C.refresh();
    if (coin) C.later(900, () => { C.sfx('coin'); C.tell(SAYP.coin); });
    if (s.after === 'stick' && window.PgGames && window.PgGames.stick) C.later(coin ? 3600 : 1400, () => { if (!sess && on) window.PgGames.stick(); });
    // 다음 차례를 기다리던 친구
    const q = Object.values(kids).find((k) => k.st === 'queue' && k.eq === s.id);
    if (q) C.W().float(q.x, q.y - 150, '이제 내 차례!', '#fff');
  }
  /** 중간에 그만둔다(← 단추 · 그만하기): 안전하게 내려 준다 */
  function quit() {
    const s = sess; if (!s) return false;
    sess = null;
    s.rej.forEach((r) => r(CANCEL));
    if (quizEl) closeQuiz({ skip: 1, miss: 0 });
    release(s);
    if (s.v.castle != null) C.refresh();
    return true;
  }
  function played(k, eq) {
    const d = pg(), t = C.T(), me = d.kids[k.id] || (d.kids[k.id] = { n: 0 });
    me.n++; me.last = eq; me.d = C.today();
    if (!d.day.w[k.id]) { d.day.w[k.id] = 1; t.helped[fkey(k.id)] = (t.helped[fkey(k.id)] || 0) + 1; } // 우정은 친구마다 하루에 한 번 자란다
    missionCheck('share');
    C.W().float(k.x, k.y - 160, '♥', '#ff8fb4');
  }
  /** 친구를 옆자리에 태운다(같이 타기) */
  function seat(k, e, s) {
    if (k.st === 'ride') { if (k.eq === e) { k.lock = 1; return; } dismount(k); }
    k.invite = null; k.wait = 0; k.keep = null; k.toQ = 0; k.then = null;
    const slot = s != null ? s : occ[e].indexOf(null);
    if (slot < 0) return;
    occ[e][slot] = k.id; k.eq = e; k.slot = slot; k.st = 'ride'; k.rt = 0; k.dur = 1e9; k.lock = 1;
    if (e === 'swing') swAmp[slot] = 0.3;
  }
  const mount = (s, q) => C.W().ride(() => POSE[s.id](s.slot, q));

  // ── 기구마다 타는 차례 ──
  const RIDE = {
    async swing(s, partner, d) {
      const W = C.W(), other = occ.swing[1 - s.slot];
      const sit = nextSit(other ? ['swing_pass', 'swing_sit'] : ['swing_sit']);
      if (sit) { const r = await ask(sit); live(s); if (r.skip) throw quitNow(s); }
      if (partner) seat(partner, 'swing', 1 - s.slot);
      const q = { t: 0, amp: 0.05 }; s.q = q;
      const sync = () => { q.t = clock; swAmp[s.slot] = q.amp; };
      W.ride(() => { sync(); return POSE.swing(s.slot, q); });
      const back = () => Math.sin(2.7 * clock + s.slot * 1.9) < -0.15;
      let bad = 0;
      await taps(s, { tip: SAYP.swingTip, btn: '🦵 발 구르기', n: 7, ok: () => back() || ++bad >= 2, miss: () => W.float(W.hero().x, W.hero().y - 200, '뒤로 갔을 때!', '#fff'), on: (i, g) => { bad = 0; q.amp = Math.min(0.62, q.amp + (g === 2 ? 0.11 : 0.07)); W.float(W.hero().x + rnd(-40, 40), W.hero().y - 210, '슝!', '#fff3a0'); if (partner) swAmp[1 - s.slot] = Math.min(0.55, swAmp[1 - s.slot] + 0.04); } });
      C.sfx('good'); W.pal().hopT = 1.4; bar(SAYP.swingHigh, null); C.say(SAYP.swingHigh);
      if (partner) C.later(900, () => W.float(partner.x, partner.y - 170, '더 높이!', '#fff'));
      await sleep(s, 2600);
      // 밀어 주기: 옆자리 친구가 있으면 내린 뒤에 한 번 밀어 준다
      const sit2 = nextSit(['swing_stop']);
      if (sit2) { await ask(sit2); live(s); }
      bar(SAYP.swingStop, null); C.say(SAYP.swingStop);
      const a0 = q.amp; await tween(s, 2200, (k) => { q.amp = a0 * (1 - k) + 0.02; });
      const k2 = partner || (occ.swing[1 - s.slot] && occ.swing[1 - s.slot] !== 'hero' ? kids[occ.swing[1 - s.slot]] : null);
      if (k2 && k2.st === 'ride') { // 내려서 친구를 밀어 준다
        const [X, Y] = P.swing, sl = k2.slot, px = X + SW[sl][0] - 96, py = Y + 40;
        W.ride(() => ({ x: px, y: py, dir: 'right', z: py }));
        k2.lock = 1; k2.dur = 1e9;
        let b2 = 0; const near = () => Math.sin(2.7 * clock + sl * 1.9) < -0.1;
        await taps(s, { tip: SAYP.pushTip, btn: '🤲 밀어 주기', n: 4, ok: () => near() || ++b2 >= 2, on: (i, g) => { b2 = 0; swAmp[sl] = Math.min(0.6, swAmp[sl] + (g === 2 ? 0.09 : 0.06)); W.float(k2.x, k2.y - 170, '와아!', '#fff3a0'); } });
        d.push++; s.partner = k2; C.tell(SAYP.pushDone, k2.def.name);
        s.offAt = [px, py];
      }
    },
    async slide(s, partner, d) {
      const W = C.W(), q = { t: 0, p: 0 }; s.q = q;
      const pre = nextSit(['slide_up', 'strings']);
      if (pre) { const r = await ask(pre); live(s); if (r.skip) throw quitNow(s); }
      mount(s, q);
      await taps(s, { tip: SAYP.slideClimb, btn: '🪜 한 칸 오르기', n: 5, on: (i) => { const a = q.p, b = i / 5; tween(s, 260, (k) => { q.p = a + (b - a) * k; }).catch(() => 0); } });
      await sleep(s, 320); q.p = 1;
      bar(SAYP.slideTop, null); C.say(SAYP.slideTop);
      const mid = nextSit(['slide_sit', 'slide_wait']);
      if (mid === 'slide_wait' || (!mid && partner)) { // 아래에 친구가 아직 있다
        const k = partner || kidsHere().find((x) => x.st === 'idle' && x.st2 !== 'bye');
        const [bx, by] = [P.slide[0] + 168, P.slide[1] - 4];
        if (k && k.st === 'ride') dismount(k);
        if (k) { k.wait = 1; k.t = 1e9; k.then = null; k.x = bx; k.y = by; k.st = 'idle'; k.face = -1; }
        if (mid) { await ask('slide_wait'); live(s); } else await sleep(s, 900);
        if (k) { k.wait = 0; go(k, bx + 150, by + 60, () => { k.st = 'idle'; k.t = rnd(2, 4); }, 200); }
        C.say(SAYP.slideClear); await sleep(s, 900);
      } else if (mid) { await ask(mid); live(s); }
      await taps(s, { tip: SAYP.slideTop, btn: '🛝 슈웅! 내려가기', n: 1, say: false });
      C.sfx('magic'); barOff();
      await tween(s, 1000, (k) => { q.p = 1 + k * k * (3 - 2 * k); if (Math.random() < 0.4) { const p = POSE.slide(0, q); W._s.parts.push({ x: p.x - 20, y: p.y - 40, vx: -60, vy: -10, g: 0, life: 0, max: 0.4, color: 'rgba(255,255,255,.7)', size: 6, dust: 1 }); } });
      C.tell(SAYP.slideGo);
      if (partner) { s.partner = partner; C.later(700, () => { if (kids[partner.id] && partner.st !== 'ride') tryMount(partner, 'slide'); }); }
    },
    async seesaw(s, partner, d) {
      const W = C.W();
      // 균형 맞추기(가벼운 셈): 하루에 한 번
      if (d.day.see !== 1) {
        const a = 2 + (C.hash(`see|${C.today()}`) % 3), b = 1 + (C.hash(`see2|${C.today()}`) % (a - 1)), need = a - b;
        const row = (n) => '<i>🧸</i>'.repeat(n);
        const r = await quiz({ title: '⚖️ 시소 균형 맞추기', ask: SAYP.seesawQ, num: 1, items: `<div class="pg-see"><span>${row(a)}</span><b>⚖️</b><span>${row(b)}</span></div>`, opts: [1, 2, 3].map((n) => ['', String(n)]), ok: need - 1, why: SAYP.seesawWhy, good: SAYP.seesawOk, voice: [SAYP.seesawQ],
          onMiss: (el) => { const its = [...el.querySelectorAll('.pg-see span:first-child i')]; its.forEach((x) => x.classList.remove('lit')); its.forEach((x, i) => setTimeout(() => { x.classList.add('lit'); }, 1800 + i * 600)); } });
        live(s);
        if (r.skip) throw quitNow(s);
        const gs = C.gstat('math'); if (r.miss) { gs.hint++; C.wk().hint++; } else { gs.ok++; C.wk().ok++; }
        d.day.see = 1; d.seeN = (d.seeN || 0) + 1; missionCheck('math'); C.api.persist();
      }
      // 짝: 같이 타자고 한 친구 → 시소에 앉아 기다리던 친구 → 가까운 친구 → 아무도 없으면 선생님이 눌러 준다
      const o = occ.seesaw[1 - s.slot];
      let k = partner || (o && o !== 'hero' ? kids[o] : null) || kidsHere().filter((x) => (x.st === 'idle' || x.st === 'go') && x.st2 !== 'bye' && !x.keep).sort((a, b) => Math.hypot(a.x - P.seesaw[0], a.y - P.seesaw[1]) - Math.hypot(b.x - P.seesaw[0], b.y - P.seesaw[1]))[0];
      s.v.own = 1; s.open = 0;
      const q = { t: 0 }; mount(s, q);
      let target = s.slot ? 0.2 : -0.2;
      const drive = () => { if (sess !== s) return; seePhi += (target - seePhi) * 0.14; requestAnimationFrame(drive); }; drive();
      if (k) {
        if (!(k.st === 'ride' && k.eq === 'seesaw')) { C.tell(SAYP.seesawCall); const [qx, qy] = OFF.seesaw(1 - s.slot); k.rush = 1; k.invite = null; k.wait = 0; let got = false; go(k, qx, qy, () => { got = true; }, 300); for (let n = 0; n < 30 && !got; n++) await sleep(s, 150); k.rush = 0; }
        seat(k, 'seesaw', 1 - s.slot); s.partner = k; W.float(k.x, k.y - 160, '좋아!', '#fff');
      } else { C.tell(SAYP.seesawGuard, '지킴이 선생님'); await sleep(s, 1400); }
      await taps(s, { tip: SAYP.seesawTip, btn: '🦶 발 구르기', n: 8, sfx: 'letter', on: (i, g) => { target = -(Math.sign(target) || 1) * (g === 2 ? 0.3 : 0.2); C.say(C.NUM[i], { rate: 1 }); W.float(W.hero().x, W.hero().y - 190, String(i), '#fff3a0'); if (k && i % 3 === 0) W.float(k.x, k.y - 160, '하하!', '#fff'); } });
      await sleep(s, 700);
      const post = nextSit(['seesaw_off']);
      if (post) { await ask(post); live(s); }
      bar(SAYP.seesawEnd, null); C.say(SAYP.seesawEnd);
      target = 0; await sleep(s, 1500);
    },
    async gym(s) {
      const W = C.W(), q = { t: 0, p: 0 }; s.q = q;
      mount(s, q);
      await taps(s, { tip: SAYP.gymTip, btn: '🧗 꼭 잡고 오르기', n: 5, on: (i) => { const a = q.p, b = i / 5; tween(s, 300, (k) => { q.p = a + (b - a) * k; }).catch(() => 0); } });
      await sleep(s, 360); q.p = 1;
      C.sfx('fanfare'); W.float(W.hero().x, W.hero().y - 420, '야호!', '#fff3a0'); bar(SAYP.gymTop, null); C.say(SAYP.gymTop); W.pal().hopT = 1.4;
      await sleep(s, 2400);
      const post = nextSit(['jump']);
      if (post) { await ask(post); live(s); }
      q.down = 1;
      await taps(s, { tip: SAYP.gymDown, btn: '⬇️ 한 칸 내려가기', n: 3, on: (i) => { const a = q.p, b = 1 - i / 3; tween(s, 300, (k) => { q.p = a + (b - a) * k; }).catch(() => 0); } });
      await sleep(s, 340);
    },
    async bars(s) {
      const W = C.W(), q = { t: 0, p: 0 }; s.q = q;
      const pre = nextSit(['strings']);
      if (pre) { const r = await ask(pre); live(s); if (r.skip) throw quitNow(s); }
      W.ride(() => { q.t = clock; return POSE.bars(0, q); });
      await taps(s, { tip: SAYP.barsTip, btn: '🤲 다음 칸 잡기', n: 6, on: (i) => { const a = q.p, b = i / 6; tween(s, 320, (k) => { q.p = a + (b - a) * k; }).catch(() => 0); } });
      await sleep(s, 400);
      C.tell(SAYP.barsEnd);
    },
    async sand(s, partner, d) {
      const W = C.W(), h = W.hero(), done = d.day.castle >= 3, at = [h.x, h.y];
      s.open = 1; s.v.castle = d.day.castle || 0; s.offAt = at;
      let digT = -9;
      W.ride(() => { const k = clock - digT; return { x: at[0], y: at[1] - (k < 0.8 ? Math.abs(Math.sin(k * 11)) * 12 : 0), rot: k < 0.8 ? Math.sin(k * 11) * 0.07 : 0, dir: 'down', z: at[1] }; });
      if (partner) { seat(partner, 'sand'); s.partner = partner; }
      const mate = partner || kidsHere().find((x) => x.st === 'ride' && x.eq === 'sand') || kidsHere().find((x) => x.st === 'idle' && !x.keep && !x.wait);
      const mid = mate && !d.day.ev.share && !done ? null : nextSit(['sand']); // 삽을 빌려 달라는 친구가 있는 날에는 그 물음 하나만
      if (mid) { const r = await ask(mid); live(s); if (r.skip) throw quitNow(s); }
      const dig = () => { digT = clock; s.v.digT = clock; W.float(at[0] + 46, at[1] - 70, '🥄', '#fff'); for (let i = 0; i < 7; i++) W._s.parts.push({ x: at[0] + 40, y: at[1] - 6, vx: rnd(-80, 120), vy: rnd(-190, -90), g: 520, life: 0, max: 0.5, color: '#e6cf8e', size: 6 }); };
      if (done) { await taps(s, { tip: SAYP.sandMore, btn: '🥄 모래 뜨기', n: 2, on: () => { dig(); } }); await sleep(s, 1000); return; }
      for (let st = (d.day.castle || 0) + 1; st <= 3; st++) {
        await taps(s, { tip: SAYP.sandTip, btn: '🥄 모래 뜨기', n: 2, say: st === 1, on: () => { dig(); } });
        await sleep(s, 950);
        if (st === 2) { // 지붕 틀 고르기(모양)
          const r = await quiz({ title: '🏰 모래성 만들기', ask: SAYP.sandShape, opts: [['🔺', '세모'], ['🟦', '네모'], ['🟡', '동그라미']], ok: 0, why: SAYP.sandShapeWhy, good: '맞아요!' });
          live(s);
          if (!r.skip) { const gs = C.gstat('math'); if (r.miss) { gs.hint++; C.wk().hint++; } else { gs.ok++; C.wk().ok++; } }
        }
        d.day.castle = st; s.v.castle = st; C.sfx('good');
        const ce = W.ent('pg_castle'); if (ce) W.burst(ce.x, ce.y - 40, 10, ['#f6e6b4', '#fff', '#ffd54a']);
        C.refresh(); // 모래성이 한 단 자란다
        if (st === 1) { // 삽을 빌려 달라는 친구
          const k = mate && kids[mate.id] && mate.st2 !== 'bye' ? mate : null;
          if (k && !d.day.ev.share) { d.day.ev.share = 1; if (k.st !== 'ride') seat(k, 'sand'); s.partner = k; C.tell(SAYP.sandAsk, k.def.name); await sleep(s, 1900); await ask('share'); live(s); }
        }
      }
      C.sfx('fanfare'); C.api.confetti(16); C.tell(SAYP.sandDone); s.after = 'stick'; // 다 만들면 친구들과 막대 쓰러뜨리기(pg_games.js)
      await sleep(s, 2300);
      if (!d.day.ev.tidy) { d.day.ev.tidy = 1; const r = await ask('tidy'); live(s); if (!r.skip) { C.tell(SAYP.sandTidy); await sleep(s, 1500); } }
    },
    async spinner(s, partner) {
      const W = C.W(), [X, Y] = P.spinner;
      const pre = nextSit(['spin_hold']);
      if (pre) { const r = await ask(pre); live(s); if (r.skip) throw quitNow(s); }
      if (partner) { seat(partner, 'spinner'); s.partner = partner; }
      else { const k = kidsHere().find((x) => x.st === 'ride' && x.eq === 'spinner'); if (k) { k.lock = 1; s.partner = k; } }
      // 먼저 옆에 서서 민다 → 올라탄다
      const side = { x: X - 150, y: Y + 30, dir: 'right', z: Y + 30 };
      W.ride(() => side);
      let w = spinW; const drive = () => { if (sess !== s) return; spinW += (w - spinW) * 0.1; requestAnimationFrame(drive); }; drive();
      await taps(s, { tip: SAYP.spinTip, btn: '🌀 밀기', n: 4, on: (i, g) => { w = Math.min(3, w + (g === 2 ? 0.75 : 0.45)); W.float(X, Y - 190, '빙글!', '#fff3a0'); } });
      const q = { t: 0 }; mount(s, q); s.v.spinOn = 1;
      bar(SAYP.spinOn, null); C.say(SAYP.spinOn); W.pal().hopT = 1.6;
      await sleep(s, 4200);
      bar(SAYP.spinStop, null); C.say(SAYP.spinStop);
      w = 0; await sleep(s, 2600); spinW = 0;
    },
    async horse(s) {
      const W = C.W(), q = { t: 0, amp: 0.03 };
      s.v.q = q;
      W.ride(() => { q.t = clock; horseAmp = q.amp; return POSE.horse(0, q); });
      await taps(s, { tip: SAYP.horseTip, btn: '🐴 흔들흔들', n: 6, on: (i, g) => { q.amp = Math.min(0.28, q.amp + (g === 2 ? 0.06 : 0.035)); } });
      C.tell(SAYP.horseEnd); W.pal().hopT = 1.2;
      await sleep(s, 2200);
      const a0 = q.amp; await tween(s, 900, (k) => { q.amp = a0 * (1 - k); });
    },
  };
  function quitNow(s) { sess = null; release(s); return CANCEL; }

  // ── 친구에게 말 걸기 · 같이 놀자 ──
  function kidTalk(k) {
    if (sess) return;
    const d = pg(), def = k.def, W = C.W();
    if (k.st === 'ouch') return hurtAct(k);
    if (k.st === 'lonely') return lonelyAct(k);
    const mem = d.kids[k.id], fl = C.friendOf(fkey(k.id));
    const hello = mem && mem.last && mem.d !== C.today() ? MEMO[mem.last] : mem && mem.d === C.today() ? SAYP.withMe : `${def.hi} 나는 ${def.name}${hasBat(def.name) ? '이야' : '야'}.`;
    C.sfx('pop'); W.burst(k.x, k.y - 130, 8, ['#ffd0e4', '#fff', '#ffe08a']);
    C.T().stat.greet = (C.T().stat.greet || 0) + 1;
    const opts = C.rain() ? [] : (k.invite ? [k.invite] : []).concat(['swing', 'seesaw', 'slide', 'sand', 'spinner'].filter((e) => e !== k.invite)).slice(0, 4);
    k.wait = 1; k.invT = Math.max(k.invT || 0, 30);
    C.overlay(`<h2>${def.name} ${'♥'.repeat(fl)}</h2><span class="vl-built pg-kid">${C.pic(def.art, def.icon)}</span><p>${k.invite ? `${EQ[k.invite].name === '모래놀이' ? '같이 모래놀이 하자!' : `같이 ${EQ[k.invite].name} 타자!`}` : hello}</p>
      ${opts.length ? `<p class="vl-sub">${SAYP.inviteQ}</p><div class="pg-pick">${opts.map((e) => `<button class="pg-eq" data-pgeq="${e}"><i>${EQ[e].icon}</i><b>${EQ[e].name}</b></button>`).join('')}</div>` : ''}<button class="big-btn ghost small" data-x>다음에 놀자</button>`, (ev2) => {
      const b = ev2.target.closest('[data-pgeq]');
      if (!b) return;
      const e = b.dataset.pgeq;
      C.closeOverlay(); C.sfx('good'); C.api.hush();
      together(k, e);
    });
    C.say(k.invite ? (k.invite === 'sand' ? '같이 모래놀이 하자!' : `같이 ${EQ[k.invite].name} 타자!`) : [hello, opts.length ? SAYP.inviteQ : '']);
    C.api.persist();
  }
  /** 같이 가서 탄다: 친구가 먼저 그 기구로 가고, 별표가 뜬다 */
  function together(k, e) {
    if (pend) pend.kid.wait = 0;
    pend = { kid: k, eq: e, t: 45 };
    k.invite = null; k.wait = 1; k.keep = null;
    if (k.st === 'ride' && k.eq !== e) dismount(k);
    C.tell(SAYP.kidYes, k.def.name);
    if (k.st !== 'ride') { const [x, y] = QSPOT[e](0); k.rush = 1; go(k, x + 70, y, () => { k.st = 'idle'; k.t = 1e9; k.rush = 0; }, 230); }
    C.refresh();
    C.later(1300, () => { if (pend && pend.eq === e && !sess) C.W().walkTo(`pg_${e}`, false); });
  }
  // ── 일어나는 일 ──
  async function hurtAct(k) {
    const W = C.W();
    if (band) { // 밴드를 가져왔다
      band = false; ev.hurt = 2; pg().day.ev.hurt = 1; pg().help++;
      const t = C.T(); t.helped[fkey(k.id)] = (t.helped[fkey(k.id)] || 0) + 1;
      k.st = 'idle'; k.t = 3; C.sfx('fanfare'); W.cheer(1); W.burst(k.x, k.y - 80, 14);
      C.api.persist(); C.refresh(); missionCheck('share');
      return C.tell(SAYP.hurtDone, k.def.name);
    }
    if (ev.hurt === 1 && !ev.told) {
      C.tell(SAYP.hurtCry, k.def.name);
      const s = sess = { id: 'ev', v: {}, rej: [], pre: 1 };
      await new Promise((r) => setTimeout(r, 1700)); if (sess !== s) return;
      const r = await ask('hurt'); if (sess !== s) return; sess = null;
      if (r.skip) return;
      ev.told = 1; C.refresh(); C.tell(SAYP.hurtTell);
      C.later(1500, () => W.walkTo('pg_guard', false));
    } else C.tell(SAYP.hurtTell);
  }
  async function lonelyAct(k) {
    C.tell(SAYP.lonely, k.def.name);
    const s = sess = { id: 'ev', v: {}, rej: [], pre: 1 };
    await new Promise((r) => setTimeout(r, 1500)); if (sess !== s) return;
    const r = await ask('include'); if (sess !== s) return; sess = null;
    if (r.skip) return;
    ev.lonely = null; k.keep = null; k.st = 'idle'; k.t = 1e9; k.wait = 1;
    const t = C.T(); if (!pg().day.w[k.id]) { pg().day.w[k.id] = 1; t.helped[fkey(k.id)] = (t.helped[fkey(k.id)] || 0) + 1; }
    C.api.persist(); C.sfx('good'); C.W().burst(k.x, k.y - 120, 12);
    C.tell(SAYP.lonelyOk, k.def.name);
    C.later(2200, () => { if (!sess && kids[k.id]) together(k, freeEq(k.def.like)); });
  }
  async function bump(k) {
    const d = pg(); bumpT = 40;
    if (d.day.ev.bump) return;
    d.day.ev.bump = 1; ev.bump = 1;
    const W = C.W(); W._s.path = null; W._s.goal = null;
    C.sfx('pop'); W.float(k.x, k.y - 150, SAYP.bump, '#fff'); k.st = 'idle'; k.t = 1e9; k.wait = 1;
    const s = sess = { id: 'ev', v: {}, rej: [], pre: 1 };
    await new Promise((r) => setTimeout(r, 900)); if (sess !== s) { ev.bump = 0; return; }
    const r = await ask('sorry'); ev.bump = 0; k.wait = 0; k.t = 2; if (sess !== s) return; sess = null;
    if (!r.skip) C.tell(SAYP.sorryOk, k.def.name);
  }
  async function strangerAsk() {
    if (ev.stranger !== 1 || sess) return;
    ev.stranger = 2;
    const W = C.W(); W._s.path = null; W._s.goal = null;
    C.tell(SAYP.strangerSay, '모르는 어른');
    const s = sess = { id: 'ev', v: {}, rej: [], pre: 1 };
    await new Promise((r) => setTimeout(r, 3600)); if (sess !== s) return;
    const r = await ask('stranger'); if (sess !== s) return; sess = null;
    pg().day.ev.stranger = 1; ev.stranger = 3; C.api.persist(); C.refresh();
    if (!r.skip) { C.sfx('fanfare'); C.tell(SAYP.strangerOk, '지킴이 선생님'); }
  }
  function guardTalk() {
    const d = pg(), W = C.W();
    C.sfx('pop');
    if (ev.hurt === 1 && ev.told && !band) { band = true; C.refresh(); C.tell(SAYP.hurtGuard, '지킴이 선생님'); return C.later(2600, () => { if (ev.hurtKid && kids[ev.hurtKid.id]) W.walkTo(`kid_${ev.hurtKid.id}`, false); }); }
    if (band) return C.tell(SAYP.hurtGo, '지킴이 선생님');
    C.T().stat.greet = (C.T().stat.greet || 0) + 1;
    const h = new Date().getHours();
    if (h >= 20 || h < 7) return C.tell(SAYP.night, '지킴이 선생님');
    const left = SAFE.filter((s) => !(d.safe[s.id] || [0])[0]);
    C.tell(left.length ? [d.gh ? '' : SAYP.guard, left[C.dayNo(C.today()) % left.length].why].filter(Boolean) : SAYP.guardAll, '지킴이 선생님');
    d.gh = 1;
  }

  // ── 놀이터 약속판 ──
  function signSheet(first) {
    const d = pg(), m = mission(), n = solo(), b = badgeOf(n), nx = BADGES.find((x) => x[0] > n);
    C.sfx('tap');
    C.overlay(`<h2>📋 놀이터 약속</h2><div class="pg-banner" style="background-image:url(assets/village/bg_playground.webp)"></div>
      <ul class="pg-rules">${RULES.map((r) => `<li><i>${r[0]}</i>${r[1]}</li>`).join('')}</ul>
      <p class="pg-mis${missionDone() ? ' done' : ''}">${m.icon} 오늘의 약속: <b>${m.name}</b>${missionDone() ? ' ✔' : ''}</p>
      <p class="vl-sub">${b[1]} ${b[2]} · 스스로 지킨 안전 약속 ${n}/${SAFE.length}${nx ? ` · 다음 배지까지 ${nx[0] - n}가지` : ''}</p>
      <div class="pg-safe">${SAFE.map((s) => { const v = d.safe[s.id] || [0, 0]; return `<span class="${v[0] ? 'on' : v[1] ? 'half' : ''}" title="${s.name}">${s.icon}</span>`; }).join('')}</div>
      <button class="big-btn go" data-x>${first ? '약속할게요!' : '좋아요!'}</button>`);
    C.say(first ? [SAYP.first].concat(RULES.map((r) => r[1]), [SAYP.rulesEnd]) : RULES.map((r) => r[1]).concat([m.say]));
  }

  // ── 세우기 ──
  function eqEnt(id, o) {
    const e = EQ[id], at = P[id];
    return C.art(`pg_${id}`, at[0], at[1], e.h, Object.assign({ id: `pg_${id}`, name: e.name, nameSize: 19, label: e.label, badge: pend && pend.eq === id ? '⭐' : null, act: () => use(id) }, o));
  }
  function ents() {
    const out = [], d = pg(), W = C.W(), A = C.art;
    C.sign(out, 'toVillage', 240, 700, '← 마을 가는 길', '🏡 마을 가기', () => C.travel('village', [330, 1600]));
    out.push(A('pg_gate', P.gate[0], P.gate[1] + 50, 280, { id: 'pg_arch', deco: 1, noShadow: 1 }));
    out.push(A('pg_sign', P.sign[0], P.sign[1], 210, { id: 'pg_sign', name: '놀이터 약속', col: { box: [130, 26] }, label: '📋 약속 읽기', badge: missionDone() ? null : '🎯', act: () => signSheet(false) }));
    out.push(A('npc_guard', P.guard[0], P.guard[1], 158, { id: 'pg_guard', name: '지킴이 선생님', hi: '안전하게 놀아요!', badge: ev.hurt === 1 && ev.told && !band ? '⭐' : null, label: '💬 선생님과 이야기하기', act: guardTalk, upd: (x, dt) => tick(dt) }));
    // 그네: 틀은 그림, 줄과 앉는 널은 손으로 그려서 흔든다
    out.push(eqEnt('swing', { col: { box: [350, 120] } }));
    out.push({ id: 'pg_swing_seats', x: P.swing[0], y: P.swing[1], z: P.swing[1] + 2, h: 320, w: 380, deco: 1, draw: drawSeats });
    out.push(eqEnt('slide', { col: { box: [330, 130] }, fx: -150 }));
    out.push({ id: 'pg_seesaw', x: P.seesaw[0], y: P.seesaw[1], h: EQ.seesaw.h, w: 380, name: EQ.seesaw.name, nameSize: 19, col: { r: 46 }, label: EQ.seesaw.label, badge: pend && pend.eq === 'seesaw' ? '⭐' : null, act: () => use('seesaw'), draw: drawSeesaw });
    out.push(eqEnt('gym', { col: { box: [310, 170] } }));
    out.push(eqEnt('bars', { col: { box: [330, 26] } }));
    out.push({ id: 'pg_spinner', x: P.spinner[0], y: P.spinner[1], h: EQ.spinner.h, w: 250, name: EQ.spinner.name, nameSize: 19, col: { r: 96 }, label: EQ.spinner.label, badge: pend && pend.eq === 'spinner' ? '⭐' : null, act: () => use('spinner'), draw: drawSpinner });
    out.push(eqEnt('horse', { col: { r: 30 }, upd: (x) => { x.rot = horseAmp * Math.sin(clock * 6); } }));
    const S0 = P.sand;
    out.push({ id: 'pg_sand', flat: 1, x: S0[0] + S0[2] / 2, y: S0[1] + S0[3], w: S0[2], d: S0[3], h: S0[3], reach: 150, name: null, label: EQ.sand.label, badge: pend && pend.eq === 'sand' ? '⭐' : null, act: () => use('sand') });
    const cs = d.day.castle || 0;
    out.push(A(cs ? `pg_castle_${cs}` : 'pg_toys', S0[0] + 380, S0[1] + 150, cs ? [0, 70, 96, 128][cs] : 62, { id: 'pg_castle', emoji: cs ? '🏰' : '🪣', noShadow: 1, name: cs >= 3 ? '내가 만든 모래성' : '모래밭', nameSize: 18, deco: 1 }));
    out.push(A('pg_fountain', P.fountain[0], P.fountain[1], 124, { id: 'pg_fountain', name: '물 마시는 곳', nameSize: 17, col: { r: 30 }, label: '🚰 물 마시기', act: drink }));
    out.push(A('pg_tap', P.tap[0], P.tap[1], 118, { id: 'pg_tap', name: '손 씻는 곳', nameSize: 17, col: { box: [110, 30] }, badge: ev.wash ? '⭐' : null, label: '🧼 손 씻기', act: wash }));
    out.push(A('prop_bench', P.bench[0], P.bench[1], 84, { id: 'pg_bench', col: { box: [80, 26] }, label: '🪑 쉬어 가기', act: () => { C.sfx('pop'); W.pal().hopT = 1.2; C.tell(SAYP.bench); } }));
    out.push(A('pg_bin', P.bin[0], P.bin[1], 88, { id: 'pg_bin', col: { r: 26 }, label: '📦 장난감 상자 보기', act: () => { C.sfx('pop'); C.tell(SAYP.bin); } }));
    if (C.hasBuilt('playground')) out.push(A('site_playground', P.pal[0], P.pal[1], 230, { id: 'pg_pal', name: '단짝 놀이터', col: { box: [200, 50] }, label: '🐾 단짝과 놀기', act: () => { C.sfx('good'); W.pal().hopT = 2.4; W.float(W.pal().x, W.pal().y - 120, '♥', '#ff8fb4'); C.tell(SAYP.palPlay); } }));
    if (ev.stranger === 1 || ev.stranger === 2) out.push(A('npc_stranger', P.gate[0] + 150, P.gate[1] - 150, 172, { id: 'pg_stranger', name: '모르는 어른', badge: '❓', label: '❓ 모르는 어른', act: strangerAsk }));
    Object.values(kids).forEach((k) => out.push(kidEnt(k)));
    return out;
  }
  // 손으로 그리는 것들
  function drawSeats(c, e, G) {
    const [X, Y] = P.swing;
    [0, 1].forEach((s) => {
      const [dx, dy, L] = SW[s], o = occ.swing[s], amp = o === 'hero' && sess && sess.q ? sess.q.amp : swAmp[s], th = swTh(s, clock, amp);
      const px = X + dx, py = Y + dy, sx = px + L * Math.sin(th), sy = py + L * Math.cos(th), cs = Math.cos(th), sn = Math.sin(th);
      c.lineCap = 'round';
      [-1, 1].forEach((k) => { const ax = px + k * 20, bx = sx + k * 27 * cs, by = sy - k * 27 * sn; c.strokeStyle = '#5a4636'; c.lineWidth = 6; c.beginPath(); c.moveTo(ax, py); c.lineTo(bx, by); c.stroke(); c.strokeStyle = '#c9ced6'; c.lineWidth = 3; c.setLineDash([7, 5]); c.beginPath(); c.moveTo(ax, py); c.lineTo(bx, by); c.stroke(); c.setLineDash([]); });
      c.save(); c.translate(sx, sy); c.rotate(-th);
      c.fillStyle = '#5a4636'; G.rr(c, -36, -8, 72, 18, 8); c.fill(); c.fillStyle = s ? '#ffc93c' : '#3fb7ee'; G.rr(c, -33, -6, 66, 12, 6); c.fill();
      c.restore();
    });
  }
  function drawSeesaw(c, e, G) {
    const [X, Y] = P.seesaw, base = G.pic(WD.V('pg_seesaw_base')), plank = G.pic(WD.V('pg_seesaw_plank'));
    G.shadow(X, Y, 150, 0.16);
    if (base) G.sprite(base, X, Y, 96); else G.emoji('🔺', X, Y, 80);
    c.save(); c.translate(X + 8, Y - 62); c.rotate(seePhi - 0.215);
    if (plank) { const w = 372, h = (w * plank.naturalHeight) / plank.naturalWidth; c.drawImage(plank, -w / 2, -h * 0.6, w, h); } else { c.fillStyle = '#e2503c'; G.rr(c, -170, -8, 340, 16, 8); c.fill(); }
    c.restore();
  }
  function drawSpinner(c, e, G) {
    const [X, Y] = P.spinner, im = G.pic(WD.V('pg_spinner'));
    G.shadow(X, Y - 6, 120, 0.2);
    if (im) G.sprite(im, X, Y, 150); else G.emoji('🎡', X, Y, 130);
    // 손잡이(돌아간다)
    for (let i = 0; i < 3; i++) {
      const a = spinA + i * 2.094 + 1.047, rx = X + 92 * Math.cos(a), ry = Y - 78 + 30 * Math.sin(a);
      [['#5a4636', 9], ['#f1f4f8', 5]].forEach(([col, w]) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(X, Y - 150); c.quadraticCurveTo(rx, ry - 96, rx, ry); c.stroke(); });
    }
    c.fillStyle = '#5a4636'; c.beginPath(); c.arc(X, Y - 152, 10, 0, 7); c.fill(); c.fillStyle = '#ffc93c'; c.beginPath(); c.arc(X, Y - 152, 7, 0, 7); c.fill();
  }
  function drink() {
    const d = pg();
    C.W().tool({ emoji: '🥤', h: 54, dur: 1.3, swings: 1, amp: 0.3, drops: 1, done: () => { d.water++; C.api.persist(); C.sfx('good'); C.tell(SAYP.water); } });
  }
  function wash() {
    const d = pg();
    C.W().tool({ emoji: '🧼', h: 54, dur: 1.6, swings: 4, amp: 0.4, drops: 1, done: () => { d.wash++; d.day.wash = 1; ev.wash = 0; C.api.persist(); C.sfx('good'); C.tell(SAYP.wash); missionCheck('habit'); C.refresh(); } });
  }

  // ── 들어오고 나가기 ──
  function enter() {
    const d = pg(), first = !d.visits;
    on = true; kids = {}; sess = null; pend = null; hold = null; ev = {}; band = false; clock = 0; tickT = 5; inviteT = 8; evT = 0; bumpT = 6; spinW = 0; swAmp = [0.035, 0.035]; wetTold = false;
    resetOcc();
    if (d.vd !== C.today()) { d.vd = C.today(); d.visits++; }
    wanted().forEach((id) => spawn(id, false));
    // 모르는 어른: 두 번째 날부터, 스스로 거절해 볼 때까지는 올 때마다, 그 뒤로는 가끔
    if (d.visits >= 2 && !d.day.ev.stranger && !C.rain() && (!(d.safe.stranger || [0])[0] || C.hash(`str|${C.today()}`) % 4 === 0)) ev.stranger = 1;
    C.api.persist();
    return first;
  }
  function arrived() {
    const d = pg(), h = new Date().getHours();
    if (!d.read) { d.read = 1; C.api.persist(); return signSheet(true); }
    if (h >= 20 || h < 7) return C.tell(SAYP.night, '지킴이 선생님');
    if (C.rain()) return C.tell(SAYP.rain, '지킴이 선생님');
    C.tell([SAYP.come, missionDone() ? '' : mission().say].filter(Boolean));
  }
  function leave() { if (sess) quit(); on = false; kids = {}; pend = null; ev = {}; barOff(); if (quizEl) closeQuiz({ skip: 1, miss: 0 }); }
  /** 집에 가려고 문으로 나간다: 놀았는데 손을 안 씻었으면 한 번 물어본다 */
  function leaving() {
    const d = pg();
    if (!on || sess || d.day.wash || d.day.ev.washQ || !d.day.n) return false;
    d.day.ev.washQ = 1;
    const W = C.W(), h = W.hero(); h.x = 150; W._s.path = null; W._s.goal = null; W._s.keys = {}; W._s.stick = null;
    const s = sess = { id: 'ev', v: {}, rej: [], pre: 1 };
    ask('wash').then((r) => { if (sess !== s) return; sess = null; if (r.skip) return; ev.wash = 1; C.refresh(); C.tell(SAYP.washGo); C.later(1200, () => W.walkTo('pg_tap', false)); });
    return true;
  }
  /** ← 단추: 고르는 판을 닫거나, 타던 것을 그만둔다 */
  function back() {
    if (quizEl) { closeQuiz({ skip: 1, miss: 0 }); return true; }
    if (sess && !sess.pre) return quit();
    return false;
  }

  // ── 화면 위 알림 · 지도 · 보호자 기록 · 도감 · 녹음할 글 ──
  function chips() {
    const n = solo(), b = badgeOf(n), m = mission();
    return `<button class="vw-chip${missionDone() ? '' : ' hot'}" data-wc="pgm">${missionDone() ? '✅ 오늘의 약속 끝!' : `🎯 ${m.name}`}</button><button class="vw-chip" data-wc="pgb">${b[1]} <b>${n}/${SAFE.length}</b></button><button class="vw-chip" data-wc="pgk">🧒 <b>${kidsHere().length}</b></button>`;
  }
  function chipTap(k) {
    if (k === 'pgm') return C.tell(missionDone() ? SAYP.mission : mission().say);
    if (k === 'pgb') return signSheet(false);
    const here = kidsHere(), h = new Date().getHours();
    C.tell(here.length ? `지금 놀이터에 친구 ${here.length}명이 있어요. ${here.map((x) => x.def.name).join(', ')}.` : C.rain() ? SAYP.rain : h >= 20 || h < 7 ? SAYP.night : SAYP.none);
  }
  const mapSpots = () => [['pg_sign', '📋', '놀이터 약속'], ['pg_guard', '🧑‍🏫', '지킴이 선생님']].concat(EQS.map((e) => [`pg_${e}`, EQ[e].icon, EQ[e].name]), [['pg_fountain', '🚰', '물 마시는 곳'], ['pg_tap', '🧼', '손 씻는 곳']]);
  function parentHtml() {
    const d = pg(), t = C.T(), n = solo(), b = badgeOf(n);
    const rides = EQS.map((e) => `<div><dt>${EQ[e].name}</dt><dd>${d.rides[e] || 0}번</dd></div>`).join('');
    const row = (s, book) => { const v = book[s.id] || [0, 0]; return `<tr class="${v[0] ? 'on' : ''}"><th>${s.icon} ${s.name}</th><td>${v[0]}</td><td>${v[1]}</td></tr>`; };
    const friends = KIDS.filter((k) => d.kids[k.id] || t.helped[fkey(k.id)]).map((k) => `${k.name}${(d.kids[k.id] || {}).n ? ` ${d.kids[k.id].n}번` : ''}(${C.FRIEND[C.friendOf(fkey(k.id))][1]})`).join(' · ') || '아직 없어요';
    return `<section><h3>놀이터 <em>(${b[1]} ${b[2]} · 스스로 지킨 안전 약속 ${n}/${SAFE.length})</em></h3>
      <dl class="vp-facts"><div><dt>놀러 온 날</dt><dd>${d.visits}일</dd></div><div><dt>차례 기다리기</dt><dd>${d.turn}번</dd></div><div><dt>친구 그네 밀어 주기</dt><dd>${d.push}번</dd></div><div><dt>다친 친구 돕기</dt><dd>${d.help}번</dd></div><div><dt>놀고 나서 손 씻기</dt><dd>${d.wash}번</dd></div><div><dt>물 마시기</dt><dd>${d.water}번</dd></div><div><dt>시소 균형 맞추기</dt><dd>${d.seeN || 0}번</dd></div><div><dt>지킨 오늘의 약속</dt><dd>${d.mis}번</dd></div></dl>
      <p class="vp-note"><b>같이 논 친구</b> ${friends}</p>
      <dl class="vp-facts">${rides}</dl>
      <table class="vp-table pg-table"><thead><tr><th>안전 약속</th><th>스스로</th><th>도움 받고</th></tr></thead><tbody>${SAFE.map((s) => row(s, d.safe)).join('')}</tbody>
        <thead><tr><th>마음 약속</th><th>스스로</th><th>도움 받고</th></tr></thead><tbody>${MORAL.map((s) => row(s, d.moral)).join('')}</tbody></table>
      <p class="vp-note">'스스로'는 처음에 바로 안전한 쪽을 고른 횟수, '도움 받고'는 지킴이 선생님의 설명을 듣고 다시 고른 횟수입니다. 틀려도 벌이나 잃는 것은 없습니다. 놀이터의 친구들은 게임 속 등장인물이며 다른 사용자와 연결되지 않습니다(대화·채팅 없음). 오늘의 놀이터 약속은 위에서 고른 교육 목표(생활 습관·예의범절·나눔과 배려·수학)에 맞춰 정해지고, 주간 목표에도 한 가지로 셉니다.</p></section>`;
  }
  function bookHtml(cell, sec) {
    const d = pg(), t = C.T();
    const ks = KIDS.map((k) => cell(d.kids[k.id] || t.helped[fkey(k.id)], C.pic(k.art, k.icon), k.name, `${'♥'.repeat(C.friendOf(fkey(k.id)))} ${C.FRIEND[C.friendOf(fkey(k.id))][1]}`)).join('');
    const eq = EQS.map((e) => cell(d.rides[e], C.pic(e === 'seesaw' ? 'pg_seesaw_plank' : e === 'sand' ? 'pg_castle_3' : `pg_${e}`, EQ[e].icon), EQ[e].name, `${d.rides[e]}번`)).join('');
    const sf = SAFE.map((s) => cell((d.safe[s.id] || [0])[0], s.icon, s.name, '스스로 지켰어요')).join('');
    return sec('놀이터 친구', ks, KIDS.filter((k) => d.kids[k.id] || t.helped[fkey(k.id)]).length, KIDS.length) + sec('타 본 놀이 기구', eq, EQS.filter((e) => d.rides[e]).length, EQS.length) + sec(`안전 약속 ${badgeOf(solo())[1]}`, sf, solo(), SAFE.length);
  }
  function lines() {
    const out = [];
    SAFE.concat(MORAL).forEach((s) => { out.push(s.q, s.ok[1], s.no[1], s.why); });
    Object.values(SAYP).forEach((x) => out.push(x)); Object.values(MEMO).forEach((x) => out.push(x)); Object.values(MISSIONS).forEach((m) => out.push(m.say));
    RULES.forEach((r) => out.push(r[1])); BADGES.forEach((b) => out.push(b[2]));
    KIDS.forEach((k) => out.push(`${k.hi} 나는 ${k.name}${hasBat(k.name) ? '이야' : '야'}.`));
    EQS.forEach((e) => out.push(e === 'sand' ? '같이 모래놀이 하자!' : `같이 ${EQ[e].name} 타자!`));
    out.push('세모', '네모', '동그라미', '맞아요!');
    return out;
  }

  function init(ctx) {
    C = ctx; resetOcc();
    window.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && sess && !quizEl && barEl && !barEl.hidden && barEl.onTap && !document.querySelector('#town .vl-over')) { e.preventDefault(); barEl.onTap(); } });
  }
  window.__pgfx = () => (sess && sess.fx ? { bar: sess.fx.bar, pos: () => fxPos(sess.fx) } : null); // 시험용(집중 창 막대 위치)
  window.Playground = { quiz, init, ents, enter, arrived, leave, leaving, back, chips, chipTap, mapSpots, parentHtml, bookHtml, lines, use, mission, wanted, SAFE, MORAL, KIDS, EQ, BADGES, SAYP,
    get busy() { return !!sess; }, _st: () => ({ kids, occ, sess, pend, ev, band, hold, quiz: !!quizEl }), _ask: ask, _kidTalk: (id) => kids[id] && kidTalk(kids[id]), _ev: (k, v) => { ev[k] = v; }, _pg: pg, _solo: solo, _quit: quit };
})();
