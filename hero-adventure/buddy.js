/* 단짝 돌보기 — 키우는 단짝(save.pet)을 아이의 캐릭터가 걸어 다니는 집·마을에서 직접 돌본다(window.Buddy).
   · 밥·잠·씻기·기저귀/변기·놀이를 캐릭터가 몸으로 해 주고, 단짝이 자라면 해 주는 일이 달라진다.
     돌봄 단계 lv: 0 아기(유아 단계의 첫 며칠 — 걸음마 전) · 1 유아 · 2 어린이 · 3 청소년 · 4 성인  (자라는 때는 pet.js 그대로: 한 주에 한 단계)
       밥  0 안고 젖병 → 1 아기 의자에서 한 숟갈씩 → 2 식탁에서 같이 → 3 단짝이 상을 나르고 치움 → 4 가끔 단짝이 차려 둠
       잠  0 안고 가서 요람 흔들기 → 1 손잡고 가서 이불·토닥 → 2 제 침대, 그림책 읽어 주기 → 3 번갈아 읽기 → 4 잘 자 인사
   · 아이가 본을 보인 습관(인사·정리·양치·차례·나눔·고마워)이 쌓이면(LEARN 번) 단짝이 스스로 한다 → save.town.bd.tr / own
   · 추억 앨범: 처음 한 일을 id 와 날짜로만 적는다(save.town.bd.al) — 나중에 동화책 재료로 쓸 수 있게
   · 독립 = 이웃 되기: 성인이 되고 사흘 뒤 마을 빈터에 제 집을 짓는다(이삿날 → 집들이). save.petGone[i] 에 { lot, look, job, moved } 를 더한다.
     그 뒤 아침 인사·놀자는 약속·놀러 가기·자고 가기·편지를 하고, 새 단짝에게는 손위 형제가 된다. 예전에 떠난 단짝도 돌아와 집을 짓는다.
   · 벌은 없다: 돌봄은 모두 공짜, 오래 안 와도 아프거나 삐지거나 떠나지 않고 반겨 줄 뿐이다. 값과 보상은 pet.js 그대로.
   장면은 World.ride(내 캐릭터) + World.palCtl(단짝) + 손에 든 것(props)으로 그린다. 아이 얼굴 그림은 새로 만들지 않는다.
   말(L·PT·NT·TR)은 '친구'·'단짝'으로 부르고 tools/dump_lines.js 가 녹음 목록으로 읽어 간다. */
(function () {
  'use strict';
  const DAY = 86400000, WALK_DAY = 3, WALK_AUTO = 5, LEARN = 3;
  const LV = ['아기', '유아', '어린이', '청소년', '성인'];
  const TALLK = [0, 74, 90, 106, 132];
  // 집 안의 자리(home.js 의 방 좌표)
  const K = { fridge: [1310, 462], sink: [1130, 458], chair: [1010, 652], table: [1180, 640], bedA: [610, 486], bedB: [2140, 1092], tub: [1950, 540], potty: [1690, 668], toilet: [1905, 418], mat: [1210, 1250], album: [1050, 1052], basin: [1740, 460], bath: [2150, 500], towel: [1850, 446] };
  // 마을의 빈터(이웃이 된 단짝의 집) — 다리를 안 고쳐도 갈 수 있는 곳
  const NL = [[1190, 1052], [1610, 664], [2046, 664], [2836, 1048]];
  // 마을 빈터가 다 차면 '단짝 마을'(nbtown.js — 마을 북쪽 꽃 아치 너머 이웃 동네)에 집을 짓는다
  const NB2 = [[520, 640], [980, 640], [1440, 640], [1900, 640], [520, 1280], [980, 1280], [1440, 1280], [1900, 1280]], NB_IN = [260, 980];
  const LOTN = NL.length + NB2.length;
  const lotPos = (i) => (i < NL.length ? NL[i] : NB2[i - NL.length]);
  const lotArea = (i) => (i < NL.length ? 'village' : 'nbtown');
  // 이웃 단짝의 집 모양: 앞의 셋은 처음부터, 나머지는 별로 한 번 사면 어느 단짝 집에나 쓸 수 있다
  const LOOKS = ['bd_house_a', 'bd_house_b', 'bd_house_c', 'bd_house_d', 'bd_house_e', 'bd_house_f', 'bd_house_g', 'bd_house_h'];
  const LOOKN = [['버섯 지붕 집', 0], ['파란 지붕 집', 0], ['풀잎 지붕 집', 0], ['작은 한옥', 150], ['나무 위 오두막', 200], ['동그란 흙집', 150], ['등대 집', 250], ['케이크 집', 200]];
  // 단짝 옷 · 장신구: 별로 사서(한 번 사면 계속) 머리 · 목 · 등에 하나씩 입힌다. 돌보기 · 놀이 장면에서도 입고 있다
  const WEAR = [
    { id: 'ribbon', slot: 'head', name: '리본 머리핀', icon: '🎀', star: 40, sc: 0.7, dx: 0.14, tip: '리본 머리핀을 꽂았어요. 참 귀여워요!' },
    { id: 'party', slot: 'head', name: '고깔모자', icon: '🥳', star: 60, sc: 1.1, tip: '고깔모자를 썼어요. 오늘은 신나는 날이에요!' },
    { id: 'straw', slot: 'head', name: '밀짚모자', icon: '👒', star: 80, tip: '햇볕이 뜨거운 날에는 모자를 써서 머리를 지켜요.' },
    { id: 'beanie', slot: 'head', name: '털모자', icon: '🧶', star: 80, tip: '추운 날에는 털모자로 머리를 따뜻하게 해요.' },
    { id: 'flower', slot: 'head', name: '꽃 화관', icon: '🌼', star: 100, sc: 0.8, dy: -0.04, tip: '꽃 화관을 썼어요. 꽃은 꺾지 않고 떨어진 꽃잎으로 만들었대요.' },
    { id: 'helmet', slot: 'head', name: '자전거 안전모', icon: '⛑️', star: 120, tip: '자전거나 킥보드를 탈 때는 꼭 안전모를 써요.' },
    { id: 'bowtie', slot: 'neck', name: '나비넥타이', icon: '🎗️', star: 50, tip: '나비넥타이를 맸어요. 멋진 날에 어울려요.' },
    { id: 'bell', slot: 'neck', name: '방울 목걸이', icon: '🔔', star: 60, tip: '딸랑딸랑! 어디 있는지 소리로 알 수 있어요.' },
    { id: 'scarf', slot: 'neck', name: '목도리', icon: '🧣', star: 80, tip: '목도리로 목을 감싸면 감기에 덜 걸려요.' },
    { id: 'cape', slot: 'back', name: '망토', icon: '🦸', star: 150, tip: '망토를 둘렀어요. 남을 돕는 마음이 진짜 힘이에요.' },
    { id: 'bag', slot: 'back', name: '꼬마 가방', icon: '🎒', star: 100, tip: '꼬마 가방을 멨어요. 소풍 갈 준비 끝!' },
    { id: 'wings', slot: 'back', name: '나비 날개', icon: '🦋', star: 200, tip: '나비 날개를 달았어요. 진짜 나비는 날개를 만지면 다치니까 눈으로만 봐요.' },
  ];
  const WR = Object.fromEntries(WEAR.map((w) => [w.id, w]));
  const SLOTN = { head: '머리', neck: '목', back: '등' };
  // 본을 보인 습관 → 단짝이 스스로 하는 일. job: 이웃이 되어 맡는 일 [이름, 일하는 곳(world_data LOTS), 하는 말]
  const TR = {
    greet: { icon: '👋', name: '먼저 인사하기', learn: '단짝이 친구를 보고 먼저 인사하는 법을 배웠어요!', own: '단짝이 주민에게 먼저 인사했어요.', job: ['편지 배달 도우미', 'post', '나는 요즘 우체국에서 편지를 날라. 만나는 이웃마다 먼저 인사해!'] },
    tidy: { icon: '🧸', name: '스스로 정리하기', learn: '단짝이 친구를 보고 정리하는 법을 배웠어요!', own: '단짝이 스스로 장난감을 정리했어요! 친구가 하는 걸 보고 배웠대요.', job: ['마을 정리 도우미', 'works', '나는 요즘 마을 길을 쓸고 정리해. 정리는 친구한테 배웠지!'] },
    teeth: { icon: '🪥', name: '밥 먹고 양치하기', learn: '단짝이 친구를 보고 이 닦는 법을 배웠어요!', own: '단짝이 밥을 먹고 스스로 이를 닦으러 가요.', job: ['건강 알림이', 'podium', '나는 요즘 광장에서 손 씻기와 양치를 알려 줘. 친구가 보여 준 그대로!'] },
    turn: { icon: '🧍', name: '차례 지키기', learn: '단짝이 친구를 보고 차례 지키는 법을 배웠어요!', own: '단짝이 줄을 서서 차례를 기다려요. 친구들이 칭찬해요!', job: ['놀이터 지킴이', 'pgGate', '나는 요즘 놀이터에서 동생들 차례를 봐 줘. 차례 지키기는 친구한테 배웠어!'] },
    share: { icon: '🍪', name: '나누어 주기', learn: '단짝이 친구를 보고 나누는 마음을 배웠어요!', own: '단짝이 제 간식을 반으로 나누어 주었어요.', job: ['나눔 가게 도우미', 'market', '나는 요즘 시장에서 나눔 바구니를 챙겨. 나누면 더 맛있다는 걸 친구가 알려 줬어!'] },
    thanks: { icon: '💛', name: '고마워 · 미안해 말하기', learn: '단짝이 친구를 보고 고마워, 미안해 하고 말하는 법을 배웠어요!', own: '단짝이 고맙다고 먼저 말했어요.', job: ['지혜 나무 도우미', 'wisetree', '나는 요즘 지혜 나무 아래에서 고마운 마음을 전하는 일을 해. 친구한테 배운 말이야!'] },
  };
  const TRK = Object.keys(TR);
  const TRN = ['어머, 단짝이 먼저 인사하네요! 누구한테 배웠을까요?', '단짝이 인사를 참 잘하네요. 친구를 보고 배웠나 봐요.', '허허, 인사 잘하는 단짝이구나. 기특하다!'];
  // 추억 앨범: [아이콘, 제목]
  const ALB = {
    met: ['🐣', '처음 만난 날'], walk: ['👣', '첫 걸음마를 뗀 날'], spoon: ['🥄', '처음 숟가락으로 먹은 날'], meal: ['🍚', '처음 식탁에서 같이 먹은 날'], book: ['📖', '처음 그림책을 읽어 준 밤'],
    stroll: ['🌳', '처음 같이 산책한 날'], park: ['🛝', '놀이터에 처음 같이 간 날'], forest: ['🌰', '숲에 처음 같이 간 날'], harvest: ['🥕', '처음 같이 거둔 날'], friend: ['👋', '주민과 친구가 된 날'], learn: ['🌟', '본 대로 스스로 해낸 날'],
    s2: ['🎒', '어린이가 된 날'], s3: ['🚲', '청소년이 된 날'], s4: ['🎓', '다 자란 날'], move: ['📦', '이사하는 날'], warm: ['🏡', '집들이 한 날'], back: ['💌', '다시 돌아온 날'],
    visit: ['🍽️', '단짝의 집에 처음 놀러 간 날'], meet: ['🎈', '밖에서 만나 같이 논 날'], over: ['🌙', '우리 집에서 같이 잔 밤'], sib: ['🧸', '동생을 같이 돌본 날'], letter: ['✉️', '첫 편지를 받은 날'], look: ['🏠', '집 모양을 같이 고른 날'], dress: ['👗', '처음 옷을 입혀 준 날'],
  };
  const KEEPS = [['pebble', '🪨', '반들반들 조약돌'], ['clover', '🍀', '네 잎 클로버'], ['acorn', '🌰', '도토리 목걸이'], ['shell', '🐚', '예쁜 조개'], ['feather', '🪶', '고운 깃털'], ['leaf', '🍁', '빨간 단풍잎'], ['ring', '💍', '꽃반지'], ['draw', '🖼️', '단짝이 그린 그림']];
  const NLET = ['친구야, 잘 지내? 오늘 일을 하다가 친구 생각이 났어. 나를 키워 줘서 고마워.', '오늘은 하늘이 참 예뻤어. 다음에 같이 구름 구경 하자!', '친구가 가르쳐 준 대로 했더니 모두가 칭찬해 줬어. 다 친구 덕분이야.', '내 집 창가에 꽃을 심었어. 꽃이 피면 꼭 보러 와!',
    '어제 재워 줘서 고마웠어. 친구네 집은 참 포근해.', '보고 싶어서 편지를 써. 내일 아침에 또 인사하러 갈게!'];
  // 해설이 읽는 말
  const L = {
    wrMenu: '단짝에게 어떤 옷을 입혀 줄까요? 머리, 목, 등에 하나씩 입힐 수 있어요.', wrShop: '단짝 옷가게예요! 단짝에게 어울리는 옷을 골라 봐요.', wrOff: '옷을 벗어서 옷장에 잘 넣어 두었어요.', wrShort: '별이 조금 모자라요. 마을 일을 하고 다시 와요.',
    wrThink: '사기 전에 생각해요. 꼭 필요한 건가요, 갖고 싶은 건가요? 둘 다 괜찮아요. 별이 얼마 남는지도 살펴봐요.',
    lookAsk: '단짝이 사는 집이니까 단짝이 좋아하는 모양으로 같이 골라요.', lookSame: '지금 사는 집 모양이에요.', lookDone: '집 모양이 바뀌었어요! 목수 아저씨들이 뚝딱뚝딱 고쳐 주었어요.', visitGo: '단짝네 집으로 가요.',
    menu: '단짝이랑 무엇을 할까요?', asleep: '쉿, 단짝이 코 자고 있어요. 잠자리에 가면 깨워 줄 수 있어요.', full: '단짝은 지금 배가 불러요. 조금 뒤에 먹어요.', notSleepy: '단짝은 아직 안 졸린가 봐요. 조금 더 놀아 줄까요?', tired: '단짝이 너무 졸려요. 먼저 재워 줄까요?',
    goHome: '집에 가서 해 줘요.', noPal: '아직 키우는 단짝이 없어요. 알을 골라 볼까요?', egg: '알이 친구를 기다리고 있어요. 톡톡 두드려 깨워 줘요.',
    follow: '알에서 깨어난 아기 단짝이 친구를 따라와요! 머리에 알 껍데기를 쓴 아기예요. 단짝을 누르면 밥 주기, 놀기 같은 할 일이 열려요.',
    stayOn: '단짝이 집에서 쉬어요. 우리 집에 가면 만날 수 있고, 단짝을 눌러 같이 다니기를 고르면 다시 따라와요.', stayOff: '단짝이 다시 친구를 따라다녀요!',
    welcome: '단짝이 달려와요! 보고 싶었대요. 다시 와 줘서 정말 기뻐해요.',
    foodAsk: '단짝에게 무엇을 줄까요?',
    fd0a: '냉장고에서 우유를 꺼내 따뜻하게 데워요.', fd0b: '아기를 살며시 안고 젖병을 물려 줘요.', fd0c: '다 먹었어요! 등을 토닥토닥 해 주면 트림을 해요.', fd0d: '꺼억! 아기가 배부르게 잘 먹었어요.',
    fd1a: '부드러운 죽을 그릇에 담아요.', fd1b: '손을 잡고 아기 의자로 가요.', fd1c: '한 숟갈씩 떠서 먹여 줘요. 아 하고 입을 벌려요!', fd1d: '입가를 닦아 주니 방긋 웃어요. 참 잘 먹였어요!',
    fd2a: '밥과 반찬을 쟁반에 담아 식탁으로 가져가요.', fd2b: '단짝이랑 마주 앉아요. 잘 먹겠습니다!', fd2c: '잘 먹었습니다! 같이 먹으니 더 맛있어요.',
    fd3a: '단짝이 쟁반을 들어 주고, 친구는 숟가락을 놓아요.', fd3c: '단짝이 먹은 그릇을 스스로 개수대에 가져다 놓아요.',
    fd4a: '어머, 단짝이 벌써 밥상을 차려 놓았어요!', fd4c: '차려 줘서 고마워 하고 말해 줘요.',
    sl0a: '아기를 살며시 안고 요람으로 가요.', sl0b: '요람에 눕히고 살살 흔들어 줘요.', sl1a: '손을 잡고 요람까지 같이 걸어가요.', sl1b: '이불을 덮어 주고 토닥토닥 해 줘요.',
    sl2a: '단짝이 제 침대에 쏙 들어가요. 그림책을 읽어 줄까요?', sl3a: '오늘은 한 장씩 번갈아 읽어요.', sl4a: '단짝은 이제 혼자서도 잘 자요. 잘 자 하고 인사해 줘요.',
    slDone: '쉿, 단짝이 새근새근 잠들었어요. 참 잘 재워 주었어요.', wake: '잘 잤나요? 단짝이 기지개를 켜요.',
    ws0a: '아기를 안고 작은 욕조로 가요. 물이 따뜻한지 먼저 만져 봐요.', ws0b: '거품을 내서 살살 씻겨 줘요.', ws0c: '수건으로 폭 감싸서 닦아 줘요. 뽀송뽀송해졌어요!',
    ws1a: '손을 잡고 욕조로 가요.', ws1b: '이는 이렇게 닦는 거야. 치카치카 보여 줘요.', ws2a: '세면대 앞에 나란히 서요. 같이 손을 씻고 이를 닦아요.', ws2b: '나란히 서서 깨끗이 씻었어요!',
    ws3a: '단짝은 이제 혼자서도 씻어요. 수건을 건네줄까요?', ws3b: '혼자서도 깨끗이 씻었어요. 수건을 받고 고마워해요.',
    dp0: '기저귀가 젖었어요. 눕히고 새 기저귀로 갈아 줘요.', dp0b: '뽀송뽀송! 아기가 기분이 좋아졌어요.', pt1: '쉬가 마려운가 봐요. 손을 잡고 변기로 가요.', pt1b: '변기에서 성공했어요! 손뼉을 쳐 줘요.', pt1c: '물을 내리고 세면대에서 손을 씻어요. 화장실에 다녀오면 꼭 손을 씻어요!', pt2: '단짝이 혼자서 화장실에 다녀왔어요.',
    mq: '앗, 모기가 단짝을 괴롭혀요! 쫓아 줘요.', mqDone: '모기를 다 쫓았어요! 단짝이 고마워해요.', hurt: '단짝이 넘어져서 아파해요. 호 불어 주고 꼭 안아 줘요.', hurtGo: '약과 밴드는 글자를 써서 발라 줘요. 같이 가 볼까요?',
    playAsk: '단짝이랑 무엇을 하고 놀까요?', playDone: '단짝이 깔깔 웃어요. 참 재미있게 놀아 주었어요!',
    walk0: '단짝이 일어서려고 해요! 두 손을 잡고 걸음마를 도와줘요.', walk1: '한 발, 또 한 발! 단짝이 처음으로 걸었어요!', walkAuto: '단짝이 혼자서 걸음마를 뗐어요!',
    stroll: '손을 잡고 마을을 산책해요. 만나는 이웃에게 인사해 볼까요?', strollHi: '안녕하세요 하고 같이 인사했어요.', strollEnd: '바람이 시원해요. 같이 걸으니 참 좋지요?',
    park: '놀이터 모래밭에서 같이 놀아요.', parkEnd: '같이 모래성을 쌓았어요!', forest: '단짝이 킁킁 냄새를 맡더니 앞장서요. 따라가 볼까요?', forestEnd: '숲에서 도토리를 주웠어요. 단짝이 목에 걸고 좋아해요.',
    grow2: '단짝이 어린이가 되었어요! 이제 식탁에서 같이 먹고, 제 침대에서 그림책을 들으며 자요.', grow3: '단짝이 청소년이 되었어요! 이제 상 차리기를 돕고, 책도 번갈아 읽어요.', grow4: '단짝이 다 자랐어요! 가끔은 단짝이 밥상을 차려 줘요. 사흘 뒤에는 마을에 제 집을 지어요.',
    moveAsk: '단짝이 다 자라서 마을에 제 집을 짓기로 했어요. 바로 옆에 사는 이웃이 돼요. 이사를 도와줄까요?', moveGo: '이삿짐 상자를 들고 새 집터로 같이 가요.', moveBuild: '영차영차! 같이 집을 지어요.', moveBox: '상자를 하나씩 집 안으로 날라요.',
    moveWarm: '집들이를 해요! 같이 나누어 먹으면 더 맛있어요.', moveDone: '단짝이 마을의 이웃이 되었어요! 내일 아침에 인사하러 온대요. 새 알을 골라 또 키울 수 있어요.',
    back: '예전에 떠났던 단짝이 돌아왔어요! 마을에 집을 짓고 친구의 이웃이 되었대요.',
    visitKnock: '똑똑, 문을 두드려요.', visitEat: '단짝이 상을 차려 줬어요. 같이 먹어요!', visitDone: '잘 먹었습니다! 초대해 줘서 고마워 하고 인사했어요.', visitNight: '밤이라 단짝이 자고 있어요. 내일 낮에 놀러 와요.',
    overAsk: '오늘 밤 우리 집에서 같이 자기로 했어요. 집에 가면 단짝이 와 있어요.', overBed: '이불을 나란히 펴 줘요.', overDone: '나란히 누워 도란도란 이야기하다 잠들었어요.',
    meetTag: '잡기 놀이를 해요! 단짝을 잡으러 가요.', meetNut: '숲에서 같이 열매를 찾아요.', meetStone: '개울에서 물수제비를 떠요.', meetDone: '같이 놀아서 정말 즐거웠어요. 다음에 또 만나요!',
    sib: '이웃이 된 단짝이 동생을 보러 왔어요. 같이 그림책을 읽어 줘요.', sibDone: '형처럼 언니처럼 동생을 돌봐 줘요. 참 든든하지요?',
    letter: '단짝의 편지예요.', keep: '작은 선물이 들어 있었어요. 추억 앨범에 넣어 둘게요.', reply: '고마워 하고 답장을 보냈어요. 단짝이 기뻐할 거예요.',
    album: '단짝과 함께한 날들이에요.', albumNone: '아직 추억이 없어요. 단짝과 처음 한 일이 여기에 모여요.',
  };
  // 키우는 단짝이 하는 말(말풍선에는 단짝 이름이 뜬다)
  const PT = { thanks: '고마워!', yum: '제일 좋아하는 거야!', night: '잘 자, 친구! 내일 또 놀자.', morning: '잘 잤다! 좋은 아침!', table: '오늘은 내가 차렸어! 같이 먹자.', hi: '안녕하세요!', share: '이거 반 나눠 줄게!', miss: '보고 싶었어!', help: '내가 도와줄게!', self: '나 혼자서도 할 수 있어!' };
  // 이웃이 된 단짝이 하는 말
  const NT = {
    look: '와, 새 집이 정말 마음에 들어! 같이 골라 줘서 고마워.',
    hi: ['좋은 아침! 인사하러 왔어.', '친구야, 안녕! 오늘도 반가워.', '잘 잤어? 얼굴 보러 왔지!'], miss: '오랜만이야! 정말 보고 싶었어. 와 줘서 기뻐!', baby: '동생은 잘 잤어? 내가 많이 도와줄게.',
    inv: { playground: '오늘 같이 놀이터에 갈래?', trail: '오늘 같이 숲에 갈래?', river: '오늘 같이 개울에 갈래?' }, invYes: '좋아! 먼저 가서 기다릴게.', invNo: '괜찮아! 다음에 같이 놀자.',
    meet: '와 줬구나! 기다리고 있었어.', bye: '오늘 정말 재미있었어! 또 놀자.', home: '어서 와! 우리 집에 놀러 와 줘서 고마워.', eat: '많이 먹어! 내가 차렸어.', over: '우와, 신난다! 저녁에 갈게.', overHi: '초대해 줘서 고마워! 같이 자자.',
    sleep: '잘 자, 친구. 오늘도 고마웠어.', talk: '친구가 놀러 오니까 참 좋아.', move1: '여기가 내 집이 될 자리야. 친구네 집이랑 가깝지?', move2: '이제 바로 옆에 살 거야. 내일 아침에 인사하러 갈게!',
  };

  const $ = (q) => document.querySelector(q);
  let C = null, want = null, sessMove = false, enterAt = 0;
  const W = () => C.W(), Pet = () => window.Pet, HM = () => window.HomeLife;
  const ART = () => window.VILLAGE_ART || {};
  const src = (id) => (ART()[id] ? C.vsrc(id) : '');
  const P = () => { const p = C && C.api.save().pet; return p && p.born ? p : null; };
  const pname = () => (P() ? Pet().name() : '단짝');
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const lvOf = (p) => (!p ? -1 : p.stage >= 2 ? p.stage : p.walked || (Date.now() - p.born) / DAY >= WALK_AUTO ? 1 : 0);
  const lv = () => lvOf(P());
  const petSrc = (kind, stage) => C.esrc(`pet_${kind}_${stage}`);
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  const part = () => C.sky0().part;
  function bd() {
    const t = C.T();
    if (!t.bd) t.bd = {};
    const b = t.bd;
    ['tr', 'own', 'keep', 'n'].forEach((k) => { if (!b[k]) b[k] = {}; });
    if (!b.al) b.al = []; if (!b.mail) b.mail = [];
    if (!b.day || b.day.d !== C.today()) b.day = { d: C.today(), saw: {}, did: {} };
    return b;
  }
  const count = (k) => { const b = bd(); b.n[k] = (b.n[k] || 0) + 1; };
  const did = (k) => { bd().day.did[k] = 1; count(k); C.api.persist(); };
  const learned = (k) => (bd().tr[k] || 0) >= LEARN;
  const gone = () => C.api.save().petGone || [];
  const nbs = () => gone().filter((g) => g.lot != null && g.lot >= 0);
  const nbOf = (id) => gone().find((g) => g.born === id);

  // ── 추억 앨범 ──
  function album(k, who) {
    const b = bd(), p = who || P();
    if (!ALB[k] || !p) return false;
    if (b.al.some((a) => a.k === k && a.b === p.born)) return false;
    b.al.push({ k, d: C.today(), b: p.born, kd: p.kind, st: p.stage == null ? 4 : p.stage, n: who ? who.name : pname() });
    if (b.al.length > 120) b.al.shift();
    C.api.persist();
    return true;
  }
  const albCard = (a) => `<span class="bd-card"><i class="bd-card-pic">${a.kd ? `<img src="${petSrc(a.kd, a.st || 1)}" alt="" draggable="false">` : ''}<u>${ALB[a.k][0]}</u></i><b>${ALB[a.k][1]}</b><small>${esc(a.n || '단짝')} · ${String(a.d || '').slice(5).replace('-', '월 ')}일</small></span>`;
  function albumHtml() {
    const b = bd(), keeps = KEEPS.filter((k) => b.keep[k[0]]);
    return `${b.al.length ? `<div class="bd-cards">${b.al.slice().reverse().map(albCard).join('')}</div>` : `<p>${L.albumNone}</p>`}${keeps.length ? `<p class="vl-sub">🎁 단짝에게 받은 것</p><div class="hm-cells">${keeps.map((k) => `<span class="hm-cell"><i>${k[1]}</i><b>${k[2]}</b><em>${b.keep[k[0]]}</em></span>`).join('')}</div>` : ''}`;
  }
  function albumOpen() { C.sfx('tap'); C.overlay(`<h2>📔 추억 앨범</h2>${albumHtml()}`); C.later(300, () => C.say(bd().al.length ? L.album : L.albumNone)); }

  // ── 본을 보인 습관 ──
  /** 아이가 한 일을 단짝이 곁에서 보았다(하루에 습관마다 한 번만 센다) */
  function saw(k) {
    if (!C) return;
    const p = P();
    if (!p || p.asleep) return;
    if (k === 'harvest') { if (album('harvest')) C.later(900, () => W().float(W().pal().x, W().pal().y - 120, '🥕 ♥', '#ffe08a')); return; }
    if (!TR[k]) return;
    const b = bd();
    if (b.day.saw[k]) return;
    b.day.saw[k] = 1; b.tr[k] = (b.tr[k] || 0) + 1; C.api.persist();
    const q = W().pal();
    if (W().on) W().float(q.x, q.y - 124, '👀', '#fff');
    if (b.tr[k] === LEARN) C.later(1800, () => { C.sfx('fanfare'); C.tell(TR[k].learn); });
  }
  function own(k) { const b = bd(); b.own[k] = (b.own[k] || 0) + 1; C.api.persist(); if (album('learn')) C.later(1500, () => C.sfx('good')); }
  /** 주민 곁을 지날 때(world.js 의 hello): 인사를 배운 단짝은 먼저 인사한다 */
  function hello(e) {
    const p = P();
    if (!p || p.asleep || A.on || !e.id || !e.id.startsWith('npc_') || !learned('greet')) return;
    const b = bd(), n = C.NPCS[e.id.slice(4)];
    if (b.day.did[`g_${e.id}`] || !n) return;
    b.day.did[`g_${e.id}`] = 1; own('greet'); album('friend');
    const q = W().pal(); W().float(q.x, q.y - 124, PT.hi, '#ffe08a'); q.hopT = 1;
    C.later(1100, () => C.tell(TRN[b.own.greet % TRN.length], n.name));
  }

  // ── 장면: 내 캐릭터와 단짝이 함께 움직인다 ──
  const STOP = { stop: 1 };
  const A = { on: false, t: 0, tw: [], h: null, q: null, props: [], tap: null, fast: 1 };
  function tw(o, to, dur, ease) {
    return new Promise((res, rej) => {
      if (!A.on) return rej(STOP);
      const from = {}; Object.keys(to).forEach((k) => { from[k] = o[k] || 0; });
      A.tw.push({ o, from, to, t: 0, dur: Math.max(0.01, dur), res, rej, ease });
    });
  }
  const wait = (s) => tw({}, { _: 1 }, s);
  const bg = (pr) => { pr.catch(() => {}); };
  function step(dt) {
    if (!A.on) return;
    dt *= A.fast; A.t += dt;
    for (let i = A.tw.length - 1; i >= 0; i--) {
      const w = A.tw[i]; w.t += dt;
      const k = Math.min(1, w.t / w.dur), e = w.ease ? k * k * (3 - 2 * k) : k;
      Object.keys(w.to).forEach((key) => { w.o[key] = w.from[key] + (w.to[key] - w.from[key]) * e; });
      if (k >= 1) { A.tw.splice(i, 1); w.res(); }
    }
    const h = W().hero(); h.x = A.h.x; h.y = A.h.y; // 화면이 따라온다
  }
  function flush() { const l = A.tw; A.tw = []; l.forEach((w) => w.rej(STOP)); if (A.tap) { const t = A.tap; A.tap = null; t.rej(STOP); } }
  function palPose(dt) {
    const q = A.q, h = A.h, o = { lift: q.lift, rot: q.rot, sc: q.sc, hide: q.hide, sleep: q.sleep, mv: q.mv, face: q.face, z: q.z, air: q.lift > 6 };
    if (q.mode === 'carry') { // 품에 안았다
      const s = h.dir === 'left' ? -1 : h.dir === 'right' ? 1 : 0;
      q.x = h.x + (s ? s * 26 : 18); q.y = h.y + 1;
      o.lift = 20 + Math.sin(A.t * 3) * 2 + q.lift + h.lift; o.rot = Math.sin(A.t * (q.rock ? 3.4 : 1.6)) * (q.rock ? 0.15 : 0.04); o.sc = 0.86; o.z = h.y + 2; o.air = 1; o.mv = 0; o.face = s || q.face; o.noName = 1;
    } else if (q.mode === 'hand') { // 손을 잡고 나란히
      const tx = h.dir === 'left' ? h.x + 56 : h.dir === 'right' ? h.x - 56 : h.x + 54, ty = h.y + (h.dir === 'up' ? 8 : h.dir === 'down' ? -6 : 3);
      q.x += (tx - q.x) * 0.22; q.y += (ty - q.y) * 0.22;
      o.mv = h.mv; o.bob = 9; if (h.dir === 'left') q.face = -1; else if (h.dir === 'right') q.face = 1; o.face = q.face;
    }
    else if (q.mode === 'follow') { // 뒤따라온다
      const bk = h.dir === 'left' ? [70, 8] : h.dir === 'right' ? [-70, 8] : h.dir === 'up' ? [46, 50] : [-56, -34], tx = h.x + bk[0], ty = h.y + bk[1], pd = Math.hypot(tx - q.x, ty - q.y);
      o.mv = pd > 26;
      if (o.mv) { const v = Math.min(pd, (pd > 240 ? 520 : 310) * (dt || 0.016) * A.fast); q.x += ((tx - q.x) / pd) * v; q.y += ((ty - q.y) / pd) * v; q.face = tx < q.x ? -1 : 1; }
      o.face = q.face;
    }
    o.x = q.x; o.y = q.y;
    return o;
  }
  function begin() {
    const h = W().hero(), q = W().pal();
    A.on = true; A.t = 0; A.tw = []; A.props = []; A.area = C.area();
    A.h = { x: h.x, y: h.y, dir: h.dir, mv: 0, rot: 0, lift: 0, sy: 1, z: null };
    A.q = { mode: 'follow', x: q.x, y: q.y, face: q.face || 1, lift: 0, rot: 0, sc: 1, hide: 0, sleep: 0, mv: 0, z: null, rock: 0 };
    W().palStay(null);
    W()._s.ents.forEach((e) => { e.badge = null; }); // 알림 동그라미도 잠깐 지운다(끝나면 다시 세운다)
    $('#townWorld').classList.add('bd-scene'); // 장면 동안에는 위쪽 단추를 치워 둘이 잘 보이게 한다
    W().ride(() => { const a = A.h; return { x: a.x, y: a.y - a.lift, dir: a.dir, f: a.mv ? [1, 0, 2, 0][Math.floor(A.t * 8) % 4] : 0, rot: a.rot, sy: a.sy, z: a.z != null ? a.z : a.y, air: a.lift > 6 }; });
    W().palCtl(palPose);
  }
  function finish() {
    const a = A.h, q = W().pal();
    W().closer(false);
    A.on = false; A.tw = []; A.props = []; if (A.tap) A.tap.stop(); A.tap = null;
    const tw0 = $('#townWorld'); if (tw0) tw0.classList.remove('bd-scene');
    const same = A.area === C.area() && !!W()._s.ride; // 그사이 다른 곳으로 갔으면 자리는 건드리지 않는다
    if (same) W().off(a.x, a.y, a.dir === 'up' ? 'down' : a.dir);
    W().palCtl(null); if (same) { q.x = A.q.x; q.y = A.q.y; q.face = A.q.face; }
    stayFix();
  }
  /** 장면 하나를 처음부터 끝까지 돌린다. ← 를 누르면 그 자리에서 그만둔다(잃는 것 없음) */
  async function scene(fn, wide) {
    if (A.on || W().busy) return false;
    begin(); W().closer(!wide); // wide: 넓게 뛰어다니거나 집을 짓는 장면은 가까이 비추지 않는다
    let ok = false;
    try { await fn(); ok = true; } catch (e) { if (e !== STOP) console.error(e); }
    finish();
    C.refresh();
    return ok;
  }
  async function hgo(x, y, sp) {
    const a = A.h, path = W().path(x, y, { x: a.x, y: a.y }) || [[x, y]];
    a.mv = 1;
    for (let i = 0; i < path.length; i++) {
      const px = path[i][0], py = path[i][1], d = Math.hypot(px - a.x, py - a.y);
      if (d < 2) continue;
      a.dir = Math.abs(px - a.x) > Math.abs(py - a.y) ? (px < a.x ? 'left' : 'right') : (py < a.y ? 'up' : 'down');
      await tw(a, { x: px, y: py }, d / (sp || 300));
    }
    a.mv = 0;
  }
  async function pgo(x, y, sp) {
    const q = A.q; q.mode = 'free';
    const d = Math.hypot(x - q.x, y - q.y);
    if (d < 3) return;
    q.face = x < q.x ? -1 : 1; q.mv = 1;
    await tw(q, { x, y }, d / (sp || 250));
    q.mv = 0;
  }
  async function hop(o, hgt, t) { await tw(o, { lift: hgt || 26 }, (t || 0.34) / 2, 1); await tw(o, { lift: 0 }, (t || 0.34) / 2, 1); }
  const ft = (o, txt, col) => W().float(o.x, o.y - (o === A.h ? 168 : 112) - (o.lift || 0), txt, col || '#fff');
  const hearts = (o) => W().burst(o.x, o.y - 70, 10, ['#ff8fb4', '#ffd0e4', '#fff']);
  function prop(o) { const p = Object.assign({ h: 44, dx: 0, dy: 0, rot: 0 }, o); if (p.id) p.src = src(p.id); A.props.push(p); return p; }
  const drop = (p) => { const i = A.props.indexOf(p); if (i >= 0) A.props.splice(i, 1); };
  /** 단짝 곁으로 걸어간다 */
  async function toPal() { const q = A.q, a = A.h, s = a.x <= q.x ? -1 : 1; q.mode = 'free'; await hgo(q.x + s * 62, q.y); a.dir = s < 0 ? 'right' : 'left'; }
  /** 단짝과 마주 본다(단짝이 d 만큼 떨어진 옆으로 온다). 단짝이 선 쪽(1 오른쪽 · -1 왼쪽)을 돌려준다 */
  async function facePal(d) {
    const a = A.h; d = d || 112;
    const ok = (x, y, s) => !W().blocked(x, y) && !W().blocked(x + s * d, y) && !W().blocked(x + (s * d) / 2, y) && !W().blocked(x + s * (d + 30), y) && !W().blocked(x - s * 40, y);
    let at = null; // 둘이 마주 설 만큼 트인 자리를 가까운 데서 찾는다
    for (let r = 0; r <= 400 && !at; r += 80) for (let k = 0; k < (r ? 8 : 1) && !at; k++) { const x = a.x + Math.cos(k * 0.785) * r, y = a.y + Math.sin(k * 0.785) * r * 0.7; [1, -1].forEach((s) => { if (!at && ok(x, y, s) && (!r || W().path(x, y, a))) at = [x, y, s]; }); }
    if (!at) at = [a.x, a.y, 1];
    const s = at[2];
    if (Math.hypot(at[0] - a.x, at[1] - a.y) > 4) await hgo(at[0], at[1]);
    await pgo(a.x + s * d, a.y + 2, 300);
    a.dir = s > 0 ? 'right' : 'left'; A.q.face = -s;
    return s;
  }
  // ── 손으로 직접 하기(touch.js): 마을 자리를 화면 자리로 ──
  /** 장면 속 물건이 마을 어디에 그려지나(발밑 자리) */
  function propAt(o) {
    const q = W().pal(); let x = o.x || 0, y = o.y || 0;
    if (o.on === 'h') { const s = A.h.dir === 'left' ? -1 : 1; x = A.h.x + (o.hand ? s * 46 : 0); y = A.h.y - A.h.lift - (o.hand ? 40 : 0); } else if (o.on === 'q') { x = q.x; y = q.y - ((q.pose && q.pose.lift) || 0); }
    return [x + (o.dx || 0), y + (o.dy || 0)];
  }
  function onScreen(x, y, r) { const v = W().view(), c = $('#townWorld .vw-canvas').getBoundingClientRect(); return { x: c.left + (x - v.cx) * v.scale, y: c.top + (y - v.cy) * v.scale, r: r * v.scale }; }
  const palY = (k, r) => () => { const q = W().pal(), t = TALLK[Math.max(1, Math.min(4, lv()))]; return onScreen(q.x, q.y - ((q.pose && q.pose.lift) || 0) - t * k, Math.max(34, t * r)); };
  const SPOT = {
    mouth: palY(0.55, 0.32), head: palY(0.8, 0.32), belly: palY(0.36, 0.32), feet: palY(0.08, 0.28), pal: palY(0.5, 0.52),
    me: () => onScreen(A.h.x, A.h.y - A.h.lift - 70, 58), myface: () => onScreen(A.h.x, A.h.y - A.h.lift - 104, 40), hand: () => Object.assign(onScreen(A.h.x + (A.h.dir === 'left' ? -1 : 1) * 50, A.h.y - A.h.lift - 64, 34), { h: 76 }),
  };
  /** 이름 · [마을 x, y, 반지름] · 장면 물건 · 마을 사람(ent) → 화면 좌표 */
  function spotOf(q) {
    if (typeof q === 'string') return SPOT[q]();
    if (Array.isArray(q)) return onScreen(q[0], q[1], q[2] || 50);
    const [x, y] = A.props.includes(q) ? propAt(q) : [q.x, q.y], h = q.h || 60, v = W().view();
    return Object.assign(onScreen(x, y - h / 2, Math.max(30, h * 0.6)), { h: h * v.scale });
  }
  function itemOf(q) {
    const own = A.props.includes(q), im = own ? q.src : q.id && src(q.id), one = { html: im ? window.Hands.img(im) : window.Hands.emo(q.emo || ''), size: q.size || (own ? 0 : 76) };
    return own ? Object.assign(one, { at: () => spotOf(q), show: (on) => { q.off = !on; } }) : one;
  }
  const G = window.Hands ? window.Hands.kit({ item: itemOf, spot: spotOf }) : null;
  /** 아이가 손으로 직접 하는 순간: 몸짓 g 를 n 번 하면 끝난다. 할 때마다 each(i) 가 몸짓을 보여 준다. tip 은 아래에 뜨는 짧은 안내 */
  function tapN(tip, n, each, g) {
    return new Promise((res, rej) => {
      if (!A.on) return rej(STOP);
      const h = window.Hands.start({ host: $('#townWorld'), n, tip, bar: 1, g: g || G.tap('pal'), sfx: (k) => C.sfx(k), step: (i, info) => (each ? each(i, info) : null), done: () => { A.tap = null; res(); } });
      A.tap = { rej: (e) => { h.stop(); rej(e); }, hit: h.hit, stop: h.stop };
    });
  }
  /** 고르는 판(장면을 시작하기 전에 쓴다) */
  function choose(title, opts, say) {
    return new Promise((res) => {
      C.overlay(`<h2>${title}</h2><div class="vl-seeds bd-pick">${opts.map((o, i) => `<button class="vl-seed${o.hot ? ' hot' : ''}" data-bdo="${i}"><i>${o.pic}</i><b>${o.name}</b>${o.sub ? `<em>${o.sub}</em>` : ''}</button>`).join('')}</div>`, (e) => {
        const b = e.target.closest('[data-bdo]'); if (!b) return;
        C.sfx('tap'); C.closeOverlay(); res(opts[+b.dataset.bdo]);
      });
      if (say) C.later(300, () => C.say(say));
    });
  }
  const pic = (id, emo) => C.pic(ART()[id] ? id : '', emo);

  // ── 잠자리에 머무는 단짝 ──
  const bedAt = (l) => (l >= 2 && C.level() >= 3 ? K.bedB : K.bedA);
  const bedLift = (l) => (l <= 1 ? 46 : 34);
  function sleepPose() { const l = lv(), B = bedAt(l); return { x: B[0], y: B[1] - 2, lift: bedLift(l), sleep: 1, z: B[1] + 1, air: 1, noName: 1, face: 1 }; }
  function stayFix() {
    if (A.on || !C) return;
    const p = P();
    if (p && p.asleep && C.area() === 'home') { W().palStay(null); W().palCtl(sleepPose); } else W().palCtl(null);
  }
  /** 마을 그림에 서는 단짝. 집에서 자는 동안에는 밖에 따라 나오지 않는다 */
  function pal() {
    const k = C.api.pal(), p = P();
    if (!k || !p) return k;
    if (p.asleep && C.area() !== 'home') return null;
    if (bd().stay && C.area() !== 'home') return null; // 집에서 쉬게 했다
    // 이름표는 지어 준 이름만(걸음마 전 아기는 🐣 표시). 모습은 pet.js lookStage 규칙대로 — 걸음마를 뗀 뒤에는 껍데기를 벗은 그림
    const id = `pal_${p.kind}_${p.stage}_sleep`;
    if (ART()[id]) k.sleep = C.vsrc(id);
    k.wear = wearList(wr().on);
    return k;
  }

  // ── 밥 ──
  const FREE = [{ id: 'milk0', name: '우유', art: 'bd_bottle', icon: '🍼' }, { id: 'porridge', name: '죽', art: 'bd_bowl', icon: '🥣' }, { id: 'rice', name: '밥', art: 'bd_tray', icon: '🍚' }];
  async function feedStart() {
    const p = P(), l = lv();
    if (!p) return noPal();
    if (p.asleep) return C.tell(L.asleep);
    if (p.st.food >= 95) { C.sfx('pop'); return C.tell(L.full); }
    let food = FREE[Math.min(l, 2)];
    const set = l === 4 && C.hash(`${C.today()}|set|${p.born}`) % 2 === 0 && !bd().day.did.set; // 다 자라면 가끔 단짝이 차려 둔다
    if (l >= 1 && !set) {
      const stock = (HM().foods ? HM().foods() : []).slice(0, 7).map((f) => { const g = HM().good(f.id); return { id: f.id, name: g.name, pic: C.pic(g.art, g.icon), sub: `${f.n}개 있어요`, icon: g.icon, art: g.art, stock: 1 }; });
      food = await choose(`🍽️ ${L.foodAsk}`, [{ id: food.id, name: food.name, pic: pic(food.art, food.icon), sub: '언제나 있어요', icon: food.icon, art: food.art }].concat(stock), L.foodAsk);
    }
    scene(() => feedScene(food, l, set));
  }
  async function feedScene(food, l, set) {
    const a = A.h, q = A.q, nm = pname();
    let item = null;
    const fetch = async (line) => { await hgo(K.fridge[0], K.fridge[1]); a.dir = 'up'; C.sfx('pop'); C.tell(line); await wait(0.7); item = prop({ id: ART()[food.art] ? food.art : '', emo: food.icon, on: 'h', hand: 1, h: l >= 2 ? 50 : 44 }); a.dir = 'down'; await wait(0.5); };
    if (l === 0) {
      await fetch(L.fd0a);
      await toPal(); q.mode = 'carry'; hearts(q); C.tell(L.fd0b);
      await hgo(K.chair[0] - 120, K.chair[1] + 64); a.dir = 'down';
      item.on = 'q'; item.hand = 0; item.dx = 24; item.dy = -50; item.rot = -0.9;
      await tapN('🍼 젖병을 잡아 입에 대 줘요', 3, async (i) => { C.sfx('good'); ft(q, ['꿀꺽', '꿀꺽꿀꺽', '쪽쪽'][i], '#fff'); await tw(item, { rot: -1.25 }, 0.25, 1); await tw(item, { rot: -0.9 }, 0.3, 1); }, G.drag(item, 'mouth', { dwell: 900, from: 'hand' }));
      drop(item); C.tell(L.fd0c);
      q.rock = 1;
      await tapN('🤲 등을 토닥토닥 두드려요', 2, async () => { ft(q, '토닥', '#ffe08a'); await hop(q, 6, 0.3); }, G.tap('pal'));
      q.rock = 0; ft(q, '꺼억!', '#fff'); C.sfx('pop'); await wait(0.6);
      q.mode = 'free'; await tw(q, { x: a.x + 70, y: a.y + 4 }, 0.4, 1);
      C.tell(L.fd0d);
    } else if (l === 1) {
      await fetch(L.fd1a);
      await toPal(); q.mode = 'hand'; ft(q, '♥', '#ff8fb4'); C.tell(L.fd1b);
      await hgo(K.chair[0] + 92, K.chair[1] + 36); a.dir = 'left';
      q.mode = 'free'; q.z = K.chair[1] + 1; q.face = 1;
      await tw(q, { x: K.chair[0] - 4, y: K.chair[1] - 2, lift: 46 }, 0.5, 1);
      item.on = null; item.hand = 0; item.x = K.chair[0] + 30; item.y = K.chair[1] - 62; item.h = 32;
      const spoon = prop({ id: 'bd_spoon', emo: '🥄', h: 26, x: a.x - 40, y: a.y - 86, flip: 1 });
      C.tell(L.fd1c);
      await tapN('🥄 숟가락으로 떠서 입에 넣어 줘요', 4, async (i) => {
        C.sfx('good'); ft(q, ['아~', '냠냠', '오물오물', '맛있어!'][i], '#fff'); await hop(q, 54, 0.3); q.lift = 46; await wait(0.3);
      }, G.drag(spoon, 'mouth', { via: item, stay: 1, load: 1 }));
      drop(spoon); drop(item);
      await tapN('🧻 휴지로 입을 쓱쓱 닦아 줘요', 1, async () => { ft(q, '방긋', '#ffe08a'); hearts(q); await wait(0.4); }, G.rub('mouth', { emo: '🧻' }));
      q.z = null; await tw(q, { x: K.chair[0] + 40, y: K.chair[1] + 44, lift: 0 }, 0.5, 1);
      C.tell(L.fd1d);
      album('spoon');
    } else {
      const hx = K.table[0] - 118, px = K.table[0] + 118, y = K.table[1] + 46;
      if (set) { // 단짝이 차려 두었다
        did('set'); q.mode = 'free'; q.x = px; q.y = y; q.face = -1;
        prop({ id: 'bd_tray', emo: '🍱', h: 46, x: K.table[0], y: K.table[1] - 58 });
        C.tell(L.fd4a); await wait(0.8); C.tell(PT.table, nm);
        await hgo(hx, y); a.dir = 'right';
      } else {
        if (l >= 3) { C.tell(L.fd3a); await hgo(K.fridge[0], K.fridge[1]); a.dir = 'up'; await pgo(K.fridge[0] + 70, K.fridge[1] + 8, 320); item = prop({ id: 'bd_tray', emo: food.icon, on: 'q', dx: 0, dy: -TALLK[Math.min(4, l)] * 0.5, h: 44 }); ft(q, PT.help, '#ffe08a'); a.dir = 'down'; await wait(0.5); }
        else await fetch(L.fd2a);
        await Promise.all([pgo(px, y, 300), hgo(hx, y)]); a.dir = 'right'; q.face = -1;
        item.on = null; item.hand = 0; item.dx = 0; item.dy = 0; item.x = K.table[0]; item.y = K.table[1] - 58; item.h = 46;
        if (!ART()[food.art] || food.stock) prop({ id: 'bd_tray', h: 46, x: K.table[0], y: K.table[1] - 58 });
      }
      a.sy = 0.94; C.tell(L.fd2b);
      await tapN('🍚 밥을 떠서 단짝 한 입, 나 한 입', 3, async (i) => { C.sfx('good'); ft(a, '냠냠', '#fff'); ft(q, ['냠냠', '오물오물', '맛있다!'][i], '#fff'); bg(hop(q, 12, 0.3)); await hop(a, 8, 0.3); }, (i) => G.drag({ id: 'bd_spoon', emo: '🥄' }, i % 2 ? 'myface' : 'mouth', { via: [K.table[0], K.table[1] - 80, 50], from: 'hand', load: 1 }));
      a.sy = 1;
      if (set) { C.tell(L.fd4c); await tapN('💛 머리를 쓰다듬으며 고마워!', 1, async () => { ft(a, '고마워!', '#ffe08a'); hearts(q); await wait(0.5); }, G.rub('head', null, { bits: ['💛'] })); saw('thanks'); }
      C.tell(L.fd2c); await wait(0.9);
      if (l >= 3) { A.props.forEach((o) => { o.on = 'q'; o.x = 0; o.y = 0; o.dy = -TALLK[l] * 0.5; }); C.tell(L.fd3c); await pgo(K.sink[0] + 40, K.sink[1] + 10); A.props = []; ft(q, PT.self, '#ffe08a'); await wait(0.5); }
      album('meal');
    }
    const r = Pet().fed(food.id) || {};
    if (food.stock && HM().useFood) HM().useFood(food.id);
    const hmd = C.T().home && C.T().home.day; if (hmd) hmd.feed = (hmd.feed || 0) + 1;
    did('feed'); C.sfx('fanfare'); hearts(q); bg(hop(q, 22, 0.4));
    if (r.fav) { await wait(0.5); C.tell(PT.yum, nm); }
    if (l >= 1 && learned('thanks')) { await wait(0.9); ft(q, PT.thanks, '#ffe08a'); own('thanks'); C.tell(TR.thanks.own); }
    if (l >= 2 && learned('teeth')) { await wait(1.2); C.tell(TR.teeth.own); await pgo(K.basin[0] + 50, K.basin[1] + 12); const b = prop({ id: 'bd_brush', emo: '🪥', on: 'q', dx: 18, dy: -TALLK[l] * 0.62, h: 28 }); ft(q, '치카치카', '#cfeaff'); await wait(1.1); drop(b); own('teeth'); }
    await wait(0.4);
    C.later(900, checkGrow);
  }

  // ── 잠 ──
  function sleepStart() {
    const p = P();
    if (!p) return noPal();
    if (p.asleep) return wakeUp();
    if (p.st.rest >= 95 && part() < 2) { C.sfx('pop'); return C.tell(L.notSleepy); }
    scene(sleepScene);
  }
  function words() {
    const mine = Object.keys((C.T().stat || {}).words || {});
    return (mine.length >= 3 ? mine : mine.concat(['별', '달', '꿈', '집', '꽃'])).filter((w, i, x) => x.indexOf(w) === i).sort(() => Math.random() - 0.5).slice(0, 3);
  }
  async function lay(B, lift) { const q = A.q; q.mode = 'free'; q.z = B[1] + 1; q.face = 1; await tw(q, { x: B[0], y: B[1] - 2, lift }, 0.55, 1); }
  async function sleepScene() {
    const p = P(), l = lvOf(p), B = bedAt(l), a = A.h, q = A.q, lift = bedLift(l), nm = pname();
    const cover = () => prop({ id: 'bd_blanket', emo: '', h: l <= 1 ? 40 : 46, x: B[0] + 4, y: B[1] - lift + 22 });
    const side = [B[0] - 100, B[1] + 40];
    if (l === 0) {
      await toPal(); q.mode = 'carry'; hearts(q); C.tell(L.sl0a);
      await hgo(side[0], side[1]); a.dir = 'right'; await lay(B, lift); cover(); C.tell(L.sl0b);
      await tapN('🎵 요람을 좌우로 살살 흔들어요', 4, async (i) => {
        C.sfx('letter'); ft(q, ['자장', '자장', '우리', '아기'][i], '#cfe3ff');
        const e = W().ent('bd_bed'); if (!e) return wait(0.5);
        await tw(e, { rot: 0.06 }, 0.25, 1); await tw(e, { rot: -0.06 }, 0.45, 1); await tw(e, { rot: 0 }, 0.25, 1);
      }, G.shake('pal', null, { bits: ['🎵'] }));
    } else if (l === 1) {
      await toPal(); q.mode = 'hand'; ft(q, '♥', '#ff8fb4'); C.tell(L.sl1a);
      await hgo(side[0], side[1]); a.dir = 'right'; await tw(q, { lift: 60 }, 0.3, 1); await lay(B, lift); C.tell(L.sl1b);
      await tapN('🛏️ 이불을 끌어다 덮어 줘요', 1, async () => { cover(); C.sfx('good'); await wait(0.4); }, G.drag({ id: 'bd_blanket', emo: '🛏️' }, 'pal'));
      await tapN('🤲 단짝을 토닥토닥 두드려요', 3, async (i) => { C.sfx('letter'); ft(q, ['토닥', '토닥토닥', '자장자장'][i], '#cfe3ff'); await hop(a, 5, 0.4); }, G.tap('pal'));
    } else if (l <= 3) {
      C.tell(l === 2 ? L.sl2a : L.sl3a);
      await Promise.all([pgo(B[0] - 30, B[1] + 40, 300).then(() => lay(B, lift)), hgo(side[0], side[1])]); a.dir = 'right'; cover();
      const wd = words(), book = prop({ id: 'bd_book', emo: '📖', on: 'h', hand: 1, h: 40 });
      await tapN('📖 책장을 옆으로 쓱 넘겨요', 3, async (i) => { const who = l === 3 && i % 2 ? q : a; ft(who, wd[i], '#ffe08a'); C.say(wd[i]); await tw(book, { rot: -0.2 }, 0.2, 1); await tw(book, { rot: 0 }, 0.3, 1); await wait(0.5); }, G.swipe('h', book));
      drop(book); album('book');
    } else {
      C.tell(L.sl4a);
      await Promise.all([pgo(B[0] - 30, B[1] + 40, 300).then(() => lay(B, lift)), hgo(side[0], side[1])]); a.dir = 'right'; cover();
      await tapN('👋 손을 흔들며 잘 자!', 1, async () => { ft(a, '잘 자!', '#ffe08a'); await hop(a, 14, 0.3); C.tell(PT.night, nm); await wait(1.4); }, G.shake('hand', { emo: '👋' }));
    }
    q.sleep = 1; ft(q, 'z z', '#fff'); C.sfx('magic');
    Pet().sleep(); did('sleep');
    await wait(0.9); C.tell(L.slDone); await wait(0.6);
  }
  function wakeUp() {
    const p = P();
    if (!p || !p.asleep) return;
    Pet().wake(); bd().day.did.woke = 1; stayFix();
    const q = W().pal(); q.hopT = 1.2; C.sfx('good'); W().burst(q.x, q.y - 60, 8, ['#fff6c9', '#ffd95a']);
    C.tell(L.wake); C.later(1500, () => C.tell(PT.morning, pname())); C.refresh();
  }

  // ── 씻기 · 기저귀 · 변기 · 아플 때 ──
  function washStart() {
    const p = P();
    if (!p) return noPal();
    if (p.asleep) return C.tell(L.asleep);
    scene(washScene);
  }
  const foam = (o) => W().burst(o.x + (Math.random() - 0.5) * 50, o.y - 40 - (o.lift || 0) - Math.random() * 40, 7, ['#ffffff', '#dff4ff', '#bfe8ff']);
  async function showTeeth() {
    const a = A.h, q = A.q, l = lv();
    const b1 = prop({ id: 'bd_brush', emo: '🪥', on: 'h', hand: 1, h: 30 });
    await new Promise((res, rej) => { // 입이 크게 커지고 이를 하나하나 닦는다(teeth.js)
      if (!A.on) return rej(STOP);
      const h = window.Teeth.open({ host: $('#town'), src: C.api.heroSrc && C.api.heroSrc(), kind: 'hero', quick: 1, sfx: (k) => C.sfx(k), say: (t) => C.say(t), done: () => { A.tap = null; res(); }, close: () => { C.api.hush(); flush(); } });
      A.tap = { rej: (e) => { h.stop(); rej(e); }, hit: h.hit, stop: h.stop };
    });
    const b2 = prop({ id: 'bd_brush', emo: '🪥', on: 'q', dx: 18, dy: -TALLK[Math.max(1, l)] * 0.6 - (q.lift || 0) * 0, h: 26 });
    ft(q, '치카치카', '#cfeaff'); await wait(0.9); drop(b1); drop(b2);
    saw('teeth');
  }
  async function washScene() {
    const l = lv(), a = A.h, q = A.q;
    if (l <= 1) {
      await toPal(); q.mode = l ? 'hand' : 'carry'; hearts(q); C.tell(l ? L.ws1a : L.ws0a);
      await hgo(K.tub[0] - 96, K.tub[1] + 30); a.dir = 'right';
      q.mode = 'free'; q.z = K.tub[1] + 1; q.face = -1; await tw(q, { x: K.tub[0], y: K.tub[1] - 2, lift: 36 }, 0.5, 1);
      const suds = prop({ id: 'bd_tub', h: 96, x: K.tub[0], y: K.tub[1], clip: 0.56 }); // 욕조 앞쪽을 한 번 더 그려 몸이 물에 잠겨 보이게 한다
      C.tell(L.ws0b);
      await tapN('🧽 거품으로 살살 문질러 씻겨요', 4, async (i) => { C.sfx('blip'); foam(q); foam(q); ft(q, ['보글', '보글보글', '쓱쓱', '반짝!'][i], '#fff'); await hop(a, 5, 0.3); }, G.rub('pal', { emo: '🧽' }, { bits: ['🫧'] }));
      drop(suds); q.z = null; await tw(q, { x: K.tub[0] - 40, y: K.tub[1] + 34, lift: 0 }, 0.45, 1);
      const tw1 = prop({ id: 'bd_towel', emo: '🧺', on: 'q', dx: 0, dy: 4, h: TALLK[1] * 0.9 });
      await tapN('🧺 수건으로 뽀송뽀송 문질러요', 1, async () => { C.sfx('good'); ft(q, '뽀송뽀송', '#ffe08a'); await wait(0.6); }, G.rub('pal', null, { bits: ['✨'] }));
      drop(tw1); C.tell(L.ws0c);
      if (l === 1) { await wait(0.8); C.tell(L.ws1b); await showTeeth(); }
    } else if (l === 2) {
      C.tell(L.ws2a); await Promise.all([pgo(K.basin[0] + 56, K.basin[1] + 14, 300), hgo(K.basin[0] - 44, K.basin[1] + 14)]); a.dir = 'up'; q.face = -1;
      await tapN('🧼 비누로 두 손을 문질러요', 2, async () => { C.sfx('blip'); foam(a); foam(q); await hop(a, 5, 0.3); }, G.rub([K.basin[0], K.basin[1] - 40, 60], { emo: '🧼' }, { bits: ['🫧'] }));
      a.dir = 'right'; await showTeeth(); C.tell(L.ws2b);
    } else {
      C.tell(L.ws3a); await pgo(K.bath[0], K.bath[1] + 10); for (let i = 0; i < 4; i++) { foam(q); await wait(0.3); }
      await hgo(K.bath[0] - 100, K.bath[1] + 26); a.dir = 'right';
      const t1 = prop({ id: 'bd_towel', emo: '🧺', on: 'h', hand: 1, h: 46 });
      await tapN('🧺 수건을 단짝에게 건네줘요', 1, async () => { t1.on = 'q'; t1.hand = 0; t1.dy = 2; t1.h = TALLK[l] * 0.7; C.sfx('good'); await wait(0.5); }, G.drag(t1, 'pal'));
      ft(q, PT.thanks, '#ffe08a'); await wait(0.7); drop(t1); C.tell(L.ws3b);
    }
    Pet().washed(); did('wash'); C.sfx('fanfare'); hearts(q); await wait(0.6);
  }
  function pottyStart() {
    const p = P(), l = lv();
    if (!p || !p.poop) return;
    if (p.asleep) return C.tell(L.asleep);
    if (l >= 2) { Pet().swept(); C.tell(L.pt2); return C.refresh(); }
    scene(async () => {
      const a = A.h, q = A.q;
      if (l === 0) {
        await toPal(); C.tell(L.dp0); q.mode = 'free'; await tw(q, { rot: 1.35, lift: 14 }, 0.3, 1);
        const d = prop({ id: 'bd_diaper', emo: '🧷', on: 'h', hand: 1, h: 34 });
        await tapN('🧷 헌 기저귀는 쓱 빼고, 새것을 채워요', 2, async (i) => { C.sfx('blip'); ft(q, ['영차', '뽀송!'][i], '#fff'); await hop(a, 5, 0.3); }, (i) => (i ? G.drag(d, 'pal') : G.swipe('h', 'pal')));
        drop(d); await tw(q, { rot: 0, lift: 0 }, 0.3, 1); C.tell(L.dp0b);
      } else { // 손을 잡고 욕실 변기로 → 앉아서 쉬 → 물 내리기 → 세면대에서 손 씻기
        const T = K.toilet;
        await toPal(); q.mode = 'hand'; C.tell(L.pt1); await hgo(T[0] + 96, T[1] + 44); a.dir = 'left';
        q.mode = 'free'; q.z = T[1] + 1; q.face = 1; await tw(q, { x: T[0], y: T[1] - 2, lift: 44 }, 0.4, 1);
        await tapN('👏 손뼉을 짝짝 두드려 응원해요', 2, async (i) => { C.sfx('good'); ft(q, ['쉬~', '성공!'][i], '#fff'); await hop(a, 14, 0.3); }, G.tap('me'));
        q.z = null; await tw(q, { x: T[0] + 50, y: T[1] + 44, lift: 0 }, 0.4, 1); C.tell(L.pt1b);
        await tapN('🚽 손잡이를 아래로 쓱 내려요', 1, async () => { C.sfx('whoosh'); W().burst(T[0], T[1] - 40, 10, ['#bfe8ff', '#8fd0f0', '#fff']); ft(a, '쏴아~', '#bfe8ff'); await wait(0.6); }, G.swipe('down', [T[0] + 20, T[1] - 90, 50]));
        C.tell(L.pt1c); await Promise.all([pgo(K.basin[0] + 56, K.basin[1] + 14, 300), hgo(K.basin[0] - 44, K.basin[1] + 14)]); a.dir = 'up'; q.face = -1;
        await tapN('🧼 비누로 두 손을 문질러요', 2, async () => { C.sfx('blip'); foam(a); foam(q); await hop(a, 5, 0.3); }, G.rub([K.basin[0], K.basin[1] - 40, 60], { emo: '🧼' }, { bits: ['🫧'] }));
        saw('teeth'); a.dir = 'right';
      }
      Pet().swept(); did('potty'); C.sfx('fanfare'); hearts(q); await wait(0.6);
    });
  }
  function sickStart() {
    const p = P();
    if (!p || !p.ev) return;
    if (p.ev.type === 'mosq') return scene(async () => {
      const a = A.h, q = A.q;
      await toPal(); C.tell(L.mq);
      const m = prop({ emo: '🦟', on: 'q', dx: 30, dy: -110, h: 26 });
      await tapN('🪰 모기를 손으로 탁!', 3, async (i) => { C.sfx('hit'); m.dx = [-34, 26, -10][i]; ft(q, '훠이!', '#fff'); await hop(a, 16, 0.3); }, G.tap(m));
      drop(m);
      const n = Pet().shooed(); did('mosq');
      if (n) { W().float(q.x, q.y - 150, `⭐ +${n}`, '#ffe08a'); C.sfx('coin'); C.hud(); }
      hearts(q); C.tell(L.mqDone); await wait(0.6);
    });
    scene(async () => {
      const a = A.h, q = A.q;
      await toPal(); C.tell(L.hurt);
      await tapN('🤗 꾹 누르고 있으면 호~ 불어요', 2, async (i) => { C.sfx('good'); ft(a, '호~', '#fff'); if (i) hearts(q); await hop(a, 6, 0.4); }, G.hold('pal', 800, { bits: ['💨'] }));
      did('comfort');
    }).then((ok) => { if (ok) C.overlay(`<h2>🩹 약 발라 주기</h2><p>${L.hurtGo}</p><div class="vl-row center"><button class="big-btn small ghost" data-x>조금 이따가</button><button class="big-btn small go" data-bdgo>약 바르러 가기 ▶</button></div>`, (e) => { if (e.target.closest('[data-bdgo]')) { C.closeOverlay(); C.api.go('pet'); } }); if (ok) C.say(L.hurtGo); });
  }

  // ── 놀아 주기: 내 캐릭터가 몸으로 같이 논다 ──
  const PLAYS = [
    { id: 'peek', icon: '🙈', name: '까꿍 놀이', lv: [0, 1] },
    { id: 'rattle', icon: '🎵', name: '딸랑이 흔들기', lv: [0, 1], art: 'bd_rattle' },
    { id: 'fly', icon: '✈️', name: '비행기 태우기', lv: [0, 1] },
    { id: 'step', icon: '👣', name: '걸음마 연습', lv: [0, 0], ok: (p) => !p.walked && (Date.now() - p.born) / DAY >= WALK_DAY },
    { id: 'roll', icon: '⚽', name: '공 굴리기', lv: [0, 1], art: 'home_toy_ball' },
    { id: 'ball', icon: '⚽', name: '공 주고받기', lv: [2, 4], art: 'home_toy_ball' },
    { id: 'blocks', icon: '🧱', name: '블록 쌓기', lv: [1, 4], art: 'prop_blocks' },
    { id: 'bubble', icon: '🫧', name: '비눗방울 불기', lv: [1, 4], art: 'bd_wand' },
    { id: 'book', icon: '📖', name: '그림책 읽어 주기', lv: [0, 4], art: 'bd_book' },
    { id: 'dance', icon: '💃', name: '노래에 맞춰 춤추기', lv: [0, 4] },
    { id: 'tag', icon: '🏃', name: '술래잡기', lv: [2, 4] },
    { id: 'hide', icon: '🫣', name: '숨바꼭질', lv: [2, 4] },
    { id: 'rope', icon: '🪢', name: '줄다리기', lv: [2, 4] },
    { id: 'stroll', icon: '🌳', name: '마을 산책', lv: [1, 4], at: 'village' },
    { id: 'park', icon: '🛝', name: '놀이터에서 같이 놀기', lv: [1, 4], at: 'playground' },
    { id: 'forest', icon: '🌰', name: '숲길 같이 걷기', lv: [1, 4], at: 'trail' },
  ];
  const playsHere = () => { const p = P(), l = lv(), ar = C.area(); return PLAYS.filter((x) => !x.room && l >= x.lv[0] && l <= x.lv[1] && (!x.at || x.at === ar) && (!x.ok || x.ok(p))); }; // room: 단짝 방에서만(petneeds.js)
  async function playMenu() {
    const p = P();
    if (!p) return noPal();
    if (p.asleep) return C.tell(L.asleep);
    if (p.st.rest < 15) { C.sfx('pop'); return C.tell(L.tired); }
    const list = playsHere(), far = PLAYS.filter((x) => x.at && x.at !== C.area() && lv() >= x.lv[0]);
    const x = await choose(`🧸 ${L.playAsk}`, list.map((o) => ({ id: o.id, name: o.name, pic: pic(o.art, o.icon), hot: o.id === 'step' })).concat(far.map((o) => ({ id: o.id, name: o.name, pic: `<span class="vl-emo">${o.icon}</span>`, sub: `${{ village: '마을', playground: '놀이터', trail: '숲길' }[o.at]}에서 해요`, far: 1 }))), L.playAsk);
    if (x.far) { C.sfx('pop'); return C.tell(`${x.name}${C.batchim(x.name) ? '은' : '는'} ${{ stroll: '마을', park: '놀이터', forest: '숲길' }[x.id]}에 가면 할 수 있어요.`); }
    play(x.id);
  }
  function play(id) {
    return scene(async () => {
      const q = A.q;
      await PLAY[id]();
      Pet().played(); did('play'); bd().day.did[`p_${id}`] = 1; count(`p_${id}`);
      C.sfx('fanfare'); hearts(q); bg(hop(q, 24, 0.4)); C.tell(L.playDone); await wait(0.7);
      if (window.PalQuiz) { const p = P(), info = Pet().info(); const shown = await window.PalQuiz.maybe({ store: bd(), persist: () => C.api.persist(), speak: (t) => C.api.speakBy(t, p.kind), sfx: (n) => C.sfx(n), src: info.src, name: info.name }); if (shown) { C.api.hush(); hearts(q); bg(hop(q, 24, 0.4)); } } // 가끔 단짝이 퀴즈를 낸다(palquiz.js)
    }, id === 'tag' || id === 'hide' || id === 'stroll');
  }
  const PLAY = {
    async peek() {
      const a = A.h, q = A.q; await toPal(); const s = a.dir === 'right' ? 1 : -1, back = s > 0 ? 'left' : 'right', front = a.dir;
      await tapN('🙈 나를 꾹 눌러 숨었다가, 손을 떼면 까꿍!', 3, async (i) => { a.dir = back; ft(a, i ? '어디 갔게?' : '없다~', '#fff'); await wait(0.55); a.dir = front; C.sfx('good'); ft(a, '까꿍!', '#ffe08a'); bg(hop(a, 20, 0.3)); await wait(0.15); ft(q, ['꺄르르', '까르르!', '또! 또!'][i], '#ffd0e4'); await hop(q, 22, 0.34); }, G.press('me', { down: () => { a.dir = back; }, undo: () => { a.dir = front; } }));
    },
    async rattle() {
      const a = A.h, q = A.q; await toPal();
      const r = prop({ id: 'bd_rattle', emo: '🪇', on: 'h', hand: 1, h: 40 });
      await tapN('🎵 딸랑이를 잡고 흔들어요', 3, async (i) => { C.sfx('letter'); ft(a, '딸랑딸랑', '#ffe08a'); await tw(r, { rot: 0.5 }, 0.12); await tw(r, { rot: -0.5 }, 0.2); await tw(r, { rot: 0 }, 0.12); ft(q, ['?', '와!', '꺄아'][i], '#fff'); await hop(q, 16, 0.3); }, G.shake('hand', r));
      r.on = 'q'; r.hand = 0; r.dx = 22; r.dy = -40; ft(q, '♥', '#ff8fb4'); await wait(0.6); void a;
    },
    async fly() {
      const a = A.h, q = A.q; await toPal(); q.mode = 'carry'; a.dir = 'down';
      await tapN('✈️ 단짝을 위로 쑥 들어 올려요', 3, async (i) => { C.sfx('jump'); ft(a, '슝~', '#fff'); await tw(q, { lift: 74 }, 0.35, 1); ft(q, ['꺄아!', '또!', '더 높이!'][i], '#ffd0e4'); await wait(0.25); await tw(q, { lift: 0 }, 0.35, 1); }, G.swipe('up', 'pal'));
      q.mode = 'free'; await tw(q, { x: a.x + 64, y: a.y + 4 }, 0.3, 1);
    },
    async step() {
      const a = A.h, q = A.q, p = P(); C.tell(L.walk0); const s = await facePal(74);
      a.dir = s > 0 ? 'right' : 'left';
      await tapN('👣 단짝을 내 쪽으로 이끌어 줘요', 4, async (i) => {
        a.mv = 1; bg(tw(a, { x: a.x - s * 38 }, 0.5)); q.mv = 1; q.bob = 6;
        await tw(q, { rot: 0.12 }, 0.18, 1); await tw(q, { rot: -0.12, x: q.x - s * 38 }, 0.4, 1); await tw(q, { rot: 0 }, 0.14, 1);
        a.mv = 0; q.mv = 0; C.sfx('good'); ft(q, ['아장', '아장아장', '뒤뚱', '걸었다!'][i], '#ffe08a');
      }, G.swipe(s > 0 ? 'left' : 'right', 'pal'));
      p.walked = Date.now(); album('walk'); C.api.confetti(30); q.mode = 'carry'; hearts(q); C.tell(L.walk1); await wait(1.6); q.mode = 'free'; await tw(q, { x: a.x + s * 60, y: a.y + 4 }, 0.3, 1);
    },
    async roll() { return PLAY.ball(true); },
    async ball(roll) {
      const a = A.h, q = A.q, s = await facePal(170);
      const b = prop({ id: 'home_toy_ball', emo: '⚽', h: 30, x: a.x + s * 36, y: a.y - 4 });
      await tapN(roll === true ? '⚽ 공을 밀어 데굴데굴 굴려요' : '⚽ 공을 잡아 휙 던져요', 4, async (i) => {
        C.sfx('jump');
        if (roll === true) await tw(b, { x: q.x - s * 30, rot: s * 6 }, 0.6);
        else { bg(tw(b, { dy: -90 }, 0.25, 1).then(() => tw(b, { dy: 0 }, 0.25, 1))); await tw(b, { x: q.x - s * 30 }, 0.5); }
        C.sfx('pop'); ft(q, ['잡았다!', '에잇!', '한 번 더!', '신난다!'][i], '#fff'); bg(hop(q, 18, 0.3));
        if (roll === true) await tw(b, { x: a.x + s * 36, rot: 0 }, 0.6);
        else { bg(tw(b, { dy: -90 }, 0.25, 1).then(() => tw(b, { dy: 0 }, 0.25, 1))); await tw(b, { x: a.x + s * 36 }, 0.5); }
        bg(hop(a, 8, 0.24));
      }, G.flick(b, 'pal'));
    },
    async blocks() {
      const a = A.h, q = A.q, s = await facePal(150), mx = a.x + s * 75, num = ['하나', '둘', '셋', '넷'], col = ['🟥', '🟦', '🟨', '🟩'], st = [];
      await tapN('🧱 블록을 잡아 위에 쌓아요', 4, async (i) => { const who = i % 2 && lv() >= 2 ? q : a; const b = prop({ emo: col[i], h: 30, x: who.x, y: who.y - 60 }); st.push(b); await tw(b, { x: mx, y: a.y - 2 - i * 25 }, 0.35, 1); C.sfx('pop'); ft({ x: mx, y: a.y - i * 25 + 60 }, num[i], '#ffe08a'); C.say(num[i]); bg(hop(q, 12, 0.3)); await wait(0.35); }, (i) => G.drag({ emo: col[i], size: 70 }, [mx, a.y - 16 - i * 25, 44]));
      if (lv() === 1) { ft(q, '에잇!', '#fff'); await pgo(mx + s * 30, a.y + 2, 320); C.sfx('bump'); await Promise.all(st.map((b, i) => tw(b, { x: mx + (i - 1.5) * 34, y: a.y - 2, rot: (i - 1.5) * 0.8 }, 0.3, 1))); ft(a, '와르르! 괜찮아, 또 쌓자', '#fff'); await wait(0.9); } else { ft(q, '우와, 높다!', '#fff'); await wait(0.7); }
    },
    async bubble() {
      const a = A.h, q = A.q, s = await facePal(150);
      prop({ id: 'bd_wand', emo: '🫧', on: 'h', hand: 1, h: 42 });
      await tapN('🫧 꾹 누르고 있으면 후~ 불어요', 3, async (i) => {
        C.sfx('blip'); ft(a, '후~', '#fff'); const bx = a.x + s * (70 + i * 26), by = a.y - 110 - i * 12, bs = [0, 1, 2].map((k) => prop({ emo: '🫧', h: 26 + k * 6, x: a.x + s * 50, y: a.y - 70 }));
        await Promise.all(bs.map((b, k) => tw(b, { x: bx + (k - 1) * 34, y: by - k * 16 }, 0.6, 1)));
        await pgo(bx, a.y + 2, 300); bg(hop(q, 40, 0.36)); await wait(0.18); bs.forEach(drop); C.sfx('pop'); W().burst(bx, by, 9, ['#fff', '#cfeaff', '#ffd0e4']); ft(q, ['톡!', '톡톡!', '다 터뜨렸다!'][i], '#fff'); await wait(0.3);
      }, G.hold('hand', 700, { bits: ['🫧'] }));
    },
    async book() {
      const a = A.h, q = A.q; await toPal(); if (lv() === 0) q.mode = 'carry'; else { q.mode = 'hand'; await wait(0.4); }
      a.dir = 'down'; a.sy = 0.94; const wd = words(), b = prop({ id: 'bd_book', emo: '📖', on: 'h', dx: 0, dy: -34, h: 44 });
      await tapN('📖 책장을 옆으로 쓱 넘겨요', 3, async (i) => { ft(a, wd[i], '#ffe08a'); C.say(wd[i]); await tw(b, { rot: -0.16 }, 0.2, 1); await tw(b, { rot: 0 }, 0.25, 1); ft(q, ['우와', '또 읽어 줘', '재밌다!'][i], '#fff'); await wait(0.5); }, G.swipe('h', b));
      a.sy = 1; drop(b); if (lv() === 0) { q.mode = 'free'; await tw(q, { x: a.x + 64, y: a.y + 4 }, 0.3, 1); }
    },
    async dance() {
      const a = A.h, q = A.q; await facePal(120); a.dir = 'down';
      await tapN('💃 나 한 번, 단짝 한 번 톡톡!', 4, async (i) => { C.sfx(['letter', 'pop', 'good', 'magic'][i]); ft(i % 2 ? q : a, '♪ ♫', '#ffe08a'); bg(tw(q, { rot: i % 2 ? 0.2 : -0.2 }, 0.18, 1).then(() => tw(q, { rot: 0 }, 0.18, 1))); bg(hop(q, 22, 0.36)); await tw(a, { rot: i % 2 ? -0.12 : 0.12 }, 0.15, 1); await hop(a, 20, 0.3); await tw(a, { rot: 0 }, 0.12, 1); }, (i) => G.tap(i % 2 ? 'pal' : 'me'));
    },
    async tag() {
      const a = A.h, q = A.q;
      const spot = (o, d) => { for (let i = 0; i < 12; i++) { const an = Math.random() * 6.28, x = o.x + Math.cos(an) * d, y = o.y + Math.sin(an) * d * 0.6; if (!W().blocked(x, y) && (W().path(x, y, o) || []).length <= 2) return [x, y]; } return [o.x, o.y]; };
      ft(q, '나 잡아 봐라~', '#fff');
      await tapN('🏃 도망가는 단짝을 톡 잡아요', 3, async (i) => { const [x, y] = spot(a, 230); await pgo(x, y, 380); await hgo(x + (a.x < x ? -56 : 56), y, 340); C.sfx('good'); ft(a, '잡았다!', '#ffe08a'); ft(q, ['꺄하하', '한 번 더!', '잘한다!'][i], '#fff'); await hop(q, 18, 0.3); }, G.tap('pal'));
      ft(q, '이번엔 내가 술래!', '#fff'); const [x, y] = spot(a, 200); await hgo(x, y, 340); await pgo(x + 56, y, 380); ft(q, '잡았다!', '#ffe08a'); await hop(a, 16, 0.3);
    },
    async hide() {
      const a = A.h, q = A.q, ok = Math.floor(Math.random() * 3);
      await facePal(170); // 트인 자리에서 시작한다
      const can = (x, y) => !W().blocked(x, y) && !W().blocked(x - 60, y) && !!W().path(x, y, a);
      const sp = [-200, 0, 200].map((d) => { for (const k of [1, 0.7, 0.45]) for (const dy of [-110, 110, -60, 60]) if (can(a.x + d * k, a.y + dy)) return [a.x + d * k, a.y + dy]; return [a.x + d * 0.3, a.y]; });
      ft(a, '하나, 둘, 셋… 찾는다!', '#fff'); a.dir = 'down'; await pgo(sp[ok][0], sp[ok][1], 420); q.hide = 1;
      let marks = sp.map(([x, y], i) => prop({ emo: '❓', h: 46, x, y: y - 20, i }));
      await tapN('❓ 어디 숨었을까? 톡 눌러 찾아요', 1, async (n, o) => {
        const m = o.pick.p; await hgo(sp[m.i][0] - 60, sp[m.i][1], 340); a.dir = 'right';
        if (m.i === ok) return 'done';
        C.sfx('pop'); ft(a, '여기는 없네?', '#fff'); drop(m); marks = marks.filter((x) => x !== m); await wait(0.3); return 'again';
      }, () => G.any(marks));
      marks.forEach(drop); q.hide = 0; C.sfx('good'); ft(a, '찾았다!', '#ffe08a'); ft(q, '들켰다! 히히', '#fff'); await hop(q, 26, 0.36);
    },
    async rope() {
      const a = A.h, q = A.q, s = await facePal(190), mid = () => spotOf([(a.x + q.x) / 2, a.y - 58, 60]); prop({ line: 1 });
      ft(a, '영차!', '#fff');
      await tapN('💪 줄을 내 쪽으로 쭉 당겨요', 4, async (i) => { C.sfx('bump'); ft(i % 2 ? q : a, '영차!', '#ffe08a'); await Promise.all([tw(a, { x: a.x - s * 22, rot: -s * 0.14 }, 0.22, 1), tw(q, { x: q.x - s * 22 }, 0.22, 1)]); await Promise.all([tw(a, { x: a.x + s * 10, rot: 0 }, 0.25, 1), tw(q, { x: q.x + s * 10, rot: s * 0.14 }, 0.25, 1)]); q.rot = 0; }, G.swipe(s > 0 ? 'left' : 'right', () => mid()));
      A.props = []; await Promise.all([tw(a, { rot: -s * 0.5 }, 0.2, 1), tw(q, { rot: s * 0.5 }, 0.2, 1)]); C.sfx('pop'); ft(a, '아하하!', '#fff'); ft(q, '아하하!', '#fff'); await wait(0.5); await Promise.all([tw(a, { rot: 0 }, 0.2, 1), tw(q, { rot: 0 }, 0.2, 1)]);
    },
    async stroll() {
      const a = A.h, q = A.q; await toPal(); q.mode = 'hand'; ft(q, '♥', '#ff8fb4'); C.tell(L.stroll);
      const n = W()._s.ents.filter((e) => e.id && e.id.startsWith('npc_')).sort((x, y) => Math.hypot(x.x - a.x, x.y - a.y) - Math.hypot(y.x - a.x, y.y - a.y))[0];
      if (n) {
        await hgo(n.x - 90, n.y + 30); a.dir = 'right'; n.face = -1;
        await tapN('👋 손을 흔들며 인사해요', 1, async () => { ft(a, '안녕하세요!', '#ffe08a'); await hop(a, 12, 0.3); ft(q, '안녕!', '#fff'); await hop(q, 14, 0.3); W().float(n.x, n.y - n.h - 16, '안녕, 반가워!', '#fff'); }, G.shake('hand', { emo: '👋' }));
        saw('greet'); C.tell(L.strollHi); await wait(0.9);
      }
      const tx = Math.max(300, Math.min(3300, a.x + (a.x < 1800 ? 420 : -420))); await hgo(tx, a.y + 40, 240);
      W().burst(a.x, a.y - 100, 8, ['#ffd0e4', '#fff', '#c9f0c0']); C.tell(L.strollEnd); album('stroll'); await wait(0.9);
    },
    async park() {
      const a = A.h, q = A.q, S = C.PG.sand; await toPal(); q.mode = 'hand'; C.tell(L.park);
      await hgo(S[0] - 60, S[1] + 40, 280); q.mode = 'free'; await pgo(S[0] + 70, S[1] + 44); a.dir = 'right'; q.face = -1;
      const cs = [];
      await tapN('🏰 삽으로 모래를 떠서 성에 올려요', 3, async (i) => { C.sfx('pop'); const who = i % 2 ? q : a; ft(who, ['토닥토닥', '꾹꾹', '완성!'][i], '#fff'); cs.forEach(drop); cs.push(prop({ emo: '🏰', h: 30 + i * 16, x: S[0] + 6, y: S[1] + 52 })); bg(hop(q, 10, 0.3)); await hop(a, 8, 0.3); }, G.drag({ emo: '🥄' }, [S[0] + 6, S[1] + 36, 46], { via: [S[0] - 40, S[1] + 60, 40], from: 'hand' }));
      C.tell(L.parkEnd); album('park'); await wait(0.8);
    },
    async forest() {
      const a = A.h, q = A.q; C.tell(L.forest);
      const tx = a.x + (W().blocked(a.x + 240, a.y - 60) ? -240 : 240), ty = a.y - 60;
      ft(q, '킁킁', '#fff'); await pgo(tx, ty, 300); ft(q, '여기야!', '#ffe08a'); await hgo(tx - 70, ty, 280); a.dir = 'right';
      const nut = prop({ emo: '🌰', h: 30, x: tx + 20, y: ty - 6 });
      await tapN('🌰 도토리를 주워 단짝에게 줘요', 2, async (i) => { C.sfx('pop'); ft(i ? q : a, ['하나!', '둘!'][i], '#ffe08a'); await hop(i ? q : a, 12, 0.3); }, G.drag({ emo: '🌰', size: 66 }, 'pal', { from: [tx + 20, ty - 20, 40] }));
      nut.on = 'q'; nut.x = 0; nut.y = 0; nut.dy = -TALLK[Math.max(1, lv())] * 0.45; nut.h = 22;
      const b = bd(); b.keep.acorn = (b.keep.acorn || 0) + 1; C.tell(L.forestEnd); album('forest'); await wait(1);
    },
  };

  // ── 자라기 ──
  function grew(p) { if (!C) return; if (p.stage === 2 && !p.walked) p.walked = p.stageAt; album(`s${p.stage}`, null); }
  function checkGrow() {
    const p = P();
    if (!p || A.on || !Pet().canGrow() || document.querySelector('#town .vl-over') || !W().on) return;
    Pet().growNow();
    const st = p.stage, nm = pname();
    C.sfx('levelup'); C.api.confetti(50); const q = W().pal(); q.hopT = 1.4;
    C.overlay(`<h2>🎉 ${esc(nm)}${C.batchim(nm) ? '이' : '가'} ${LV[st]}${C.batchim(LV[st]) ? '이' : '가'} 되었어요!</h2><span class="bd-big"><img src="${petSrc(p.kind, st)}" alt="" draggable="false"></span><p>${L[`grow${st}`]}</p><div class="vl-row center"><button class="big-btn small go" data-x>좋아요!</button></div>`);
    C.say(L[`grow${st}`]);
    C.refresh();
  }

  // ── 독립 = 이웃 되기 ──
  const freeLot = () => { const used = nbs().map((g) => g.lot); for (let i = 0; i < LOTN; i++) if (!used.includes(i)) return i; return null; };
  const lookOf = (g) => LOOKS[(g.look == null ? C.hash(String(g.born)) % 3 : g.look) % LOOKS.length];
  const topTrait = () => { const b = bd(); return TRK.slice().sort((x, y) => (b.tr[y] || 0) + (b.own[y] || 0) * 2 - (b.tr[x] || 0) - (b.own[x] || 0) * 2)[0]; };
  /** 예전 방식으로 떠났던 단짝이 돌아와 집을 짓는다(잃는 것 없이 옮긴다) */
  function migrate() {
    const b = bd(), list = gone().filter((g) => g.lot == null);
    if (!list.length) return false;
    list.forEach((g) => { g.lot = -1; }); // 일단 모두 '옆 마을'로 적고, 가까운 차례대로 빈터에 집을 짓는다
    list.slice(-LOTN).reverse().forEach((g) => { const f = freeLot(); if (f == null) return; g.lot = f; g.look = C.hash(String(g.born)) % 3; g.job = TRK[C.hash(`${g.kind}${g.born}`) % TRK.length]; g.moved = C.today(); album('back', { born: g.born, kind: g.kind, stage: 4, name: g.name }); });
    b.day.did.back = 1; C.api.persist();
    return true;
  }
  function moveOffer(force) {
    const p = P();
    if (!p || !Pet().leaving() || A.on) return;
    if (!force && sessMove) return;
    sessMove = true;
    if (freeLot() == null) { // 빈터가 없으면 가장 먼저 이웃이 된 단짝이 옆 마을로 옮겨 가며 자리를 내준다(편지는 계속 온다)
      const old = nbs().sort((x, y) => x.left - y.left)[0]; if (old) old.lot = -1;
    }
    const nm = pname();
    C.overlay(`<h2>📦 ${esc(nm)}의 이사하는 날</h2><span class="bd-big"><img src="${petSrc(p.kind, 4)}" alt="" draggable="false"></span><p>${L.moveAsk}</p><div class="vl-row center"><button class="big-btn small ghost" data-x>조금 이따가</button><button class="big-btn small go" data-bdmv>도와줄게! ▶</button></div>`, (e) => {
      if (!e.target.closest('[data-bdmv]')) return;
      C.closeOverlay(); C.sfx('good');
      const ar = lotArea(freeLot());
      if (C.area() !== ar) C.travel(ar, null, () => scene(moveScene, 1)); else scene(moveScene, 1);
    });
    C.later(300, () => C.say(L.moveAsk));
  }
  async function moveScene() {
    const p = P(), a = A.h, q = A.q, lot = freeLot(), N = lotPos(lot), H = C.LOTS.house, nm = pname(), look = C.hash(String(p.born)) % 3;
    const S0 = lotArea(lot) === 'village' ? [H[0] + 20, H[1] + 110] : NB_IN;
    await hgo(S0[0], S0[1]); a.dir = 'down'; await pgo(a.x + 70, a.y + 4);
    const b1 = prop({ id: 'bd_box', emo: '📦', on: 'h', hand: 1, h: 44 }), b2 = prop({ id: 'bd_box', emo: '📦', on: 'q', dx: 0, dy: -70, h: 40 });
    C.tell(L.moveGo); await wait(0.8); q.mode = 'hand';
    await hgo(N[0] - 150, N[1] + 96, 320); a.dir = 'right'; q.mode = 'free'; await pgo(N[0] + 150, N[1] + 96); q.face = -1;
    drop(b1); drop(b2); const boxes = [prop({ id: 'bd_box', emo: '📦', h: 44, x: N[0] - 90, y: N[1] + 100 }), prop({ id: 'bd_box', emo: '📦', h: 44, x: N[0] + 96, y: N[1] + 100 })];
    const site = prop({ id: 'bd_site', emo: '🏗️', h: 170, x: N[0], y: N[1] });
    C.tell(NT.move1, nm); await wait(1.6); C.tell(L.moveBuild);
    await tapN('🔨 망치로 집을 뚝딱뚝딱!', 4, async (i) => { C.sfx('bump'); ft(i % 2 ? q : a, ['뚝딱', '뚝딱뚝딱', '영차', '다 됐다!'][i], '#ffe08a'); W().burst(N[0] + (i % 2 ? 60 : -60), N[1] - 60 - i * 20, 6, ['#e0b070', '#fff', '#c98f4a']); bg(hop(q, 10, 0.3)); await hop(a, 10, 0.3); }, (i) => G.tap([N[0] + (i % 2 ? 60 : -60), N[1] - 60 - i * 20, 46], { item: { html: window.Hands.emo('🔨'), size: 74 } }));
    drop(site); const house = prop({ id: LOOKS[look], emo: '🏠', h: 236, x: N[0], y: N[1] }); C.sfx('fanfare'); W().burst(N[0], N[1] - 120, 18); C.api.confetti(40);
    await wait(0.8); C.tell(L.moveBox);
    await tapN('📦 상자를 끌어다 집 안에 넣어요', 2, async (i, o) => { const b = o.pick.p; b.x = N[0]; b.y = N[1] + 20; await tw(b, { a: 0.2, h: 20 }, 0.3, 1); drop(b); C.sfx('pop'); ft(i ? q : a, '영차!', '#fff'); }, G.any(boxes, [N[0], N[1] - 40, 70]));
    album('move');
    prop({ id: 'bd_table', emo: '🍰', h: 86, x: N[0], y: N[1] + 150 }); await hgo(N[0] - 110, N[1] + 150); a.dir = 'right'; await pgo(N[0] + 110, N[1] + 150); q.face = -1;
    C.tell(L.moveWarm);
    await tapN('🍰 케이크를 단짝 한 입, 나 한 입', 2, async (i) => { C.sfx('good'); ft(a, '냠냠', '#fff'); ft(q, ['냠냠', '맛있다!'][i], '#fff'); bg(hop(q, 10, 0.3)); await hop(a, 8, 0.3); }, (i) => G.drag({ emo: '🍰' }, i % 2 ? 'myface' : 'mouth', { from: [N[0], N[1] + 90, 50] }));
    saw('share'); album('warm');
    C.tell(NT.move2, nm); await wait(2.2);
    void house;
    const kind = p.kind, job = topTrait();
    const wear = Object.assign({}, wr().on); wr().on = {}; // 입던 옷은 그대로 입고 이사 간다(산 옷은 옷장에 남아 다음 단짝에게도 입힐 수 있다)
    Pet().depart({ lot, look, job, moved: C.today(), wear });
    A.q.hide = 1; // 이제 단짝은 제 집에 산다(그 자리에 이웃으로 선다)
    bd().day.hi = 1; C.api.persist();
    C.later(600, () => { C.overlay(`<h2>🏡 ${esc(nm)}${C.batchim(nm) ? '이' : '가'} 이웃이 되었어요!</h2><span class="bd-big"><img src="${petSrc(kind, 4)}" alt="" draggable="false"></span><p>${L.moveDone}</p><p class="vl-sub">맡은 일: ${TR[job].icon} ${TR[job].job[0]} — 친구가 본을 보여 준 '${TR[job].name}'${C.batchim(TR[job].name) ? '을' : '를'} 살려요.</p><div class="vl-row center"><button class="big-btn small ghost" data-x>마을에 있을래요</button><button class="big-btn small go" data-bdegg>🥚 새 알 고르기</button></div>`, (e) => { if (e.target.closest('[data-bdegg]')) { C.closeOverlay(); C.api.go('pet'); } }); C.say(L.moveDone); });
  }

  // ── 이웃이 된 단짝과 지내기 ──
  const todayNb = () => { const l = nbs(); return l.length ? l[C.hash(`${C.today()}|nb`) % l.length] : null; };
  const invPlaces = () => ['playground'].concat(C.level() >= C.GATES.forest ? ['trail'] : []).concat(C.level() >= C.GATES.river ? ['river'] : []);
  const MEET = { playground: () => C.PG.pal, trail: () => [1280, 4040], river: () => [460, 700] };
  const PLACE = { playground: '놀이터', trail: '숲길', river: '개울' };
  function invite(g, by) {
    const b = bd(), to = by || invPlaces()[C.hash(`${C.today()}|inv`) % invPlaces().length];
    const yes = () => { b.day.inv = { id: g.born, to, st: 1 }; C.api.persist(); C.sfx('fanfare'); C.tell(NT.invYes, g.name); C.refresh(); };
    if (by) return yes();
    C.overlay(`<h2>💌 ${esc(g.name)}의 초대</h2><span class="bd-big"><img src="${petSrc(g.kind, 4)}" alt="" draggable="false"></span><p>${NT.inv[to]}</p><div class="vl-row center"><button class="big-btn small ghost" data-bdn>다음에 놀자</button><button class="big-btn small go" data-bdy>좋아! 같이 가자 ▶</button></div>`, (e) => {
      if (e.target.closest('[data-bdy]')) { C.closeOverlay(); yes(); } else if (e.target.closest('[data-bdn]')) { C.closeOverlay(); b.day.inv = { id: g.born, to, st: 0 }; C.api.persist(); C.sfx('pop'); C.tell(NT.invNo, g.name); }
    });
    C.say(NT.inv[to]);
  }
  /** 아침 인사: 이웃이 된 단짝이 우리 집 문 앞에 와 있다가 달려와 인사한다 */
  function morningHi(g, e) {
    const b = bd();
    if (b.day.hi) return;
    b.day.hi = 1;
    const away = b.last && C.dayNo(C.today()) - C.dayNo(b.last) >= 3;
    b.last = C.today(); C.api.persist();
    C.sfx('good'); W().burst(e.x, e.y - 90, 10, ['#ffd0e4', '#fff', '#ffe08a']); e.hop = 0.4; W().cheer(1);
    C.tell(away ? NT.miss : P() && lv() <= 1 ? [NT.hi[C.hash(C.today()) % 3], NT.baby] : NT.hi[C.hash(C.today()) % 3], g.name);
    if (!b.day.inv) C.later(3400, () => { if (!A.on && !W().busy && !document.querySelector('#town .vl-over') && C.area() === 'village') invite(g); });
  }
  function nbMenu(g) {
    const b = bd(), j = TR[g.job] || TR.greet, night = part() === 3;
    C.sfx('tap');
    const opts = [`<button class="vl-opt" data-bdm="hi"><i>👋</i><b>인사하기</b></button>`];
    if (!b.day.inv || b.day.inv.st !== 1) opts.push('<button class="vl-opt" data-bdm="play"><i>🎈</i><b>놀이터에서 만나자</b></button>');
    if (!night) opts.push('<button class="vl-opt" data-bdm="visit"><i>🍽️</i><b>집에 놀러 가기</b></button>');
    if (!b.day.over) opts.push('<button class="vl-opt" data-bdm="over"><i>🌙</i><b>우리 집에서 자고 가</b></button>');
    if (!night) opts.push('<button class="vl-opt" data-bdm="look"><i>🏠</i><b>집 모양 같이 고르기</b></button>');
    C.overlay(`<h2>${esc(g.name)}</h2><span class="bd-big sm"><img src="${petSrc(g.kind, 4)}" alt="" draggable="false"></span><p>${j.job[2]}</p><p class="vl-sub">${j.icon} ${j.job[0]}</p><div class="vl-opts">${opts.join('')}</div>`, (e) => {
      const k = (e.target.closest('[data-bdm]') || { dataset: {} }).dataset.bdm; if (!k) return;
      C.closeOverlay();
      if (k === 'hi') { C.sfx('good'); saw('greet'); g.hi = (g.hi || 0) + 1; C.api.persist(); return C.tell([NT.hi[g.hi % 3], NT.talk], g.name); }
      if (k === 'play') return invite(g, 'playground');
      if (k === 'visit') return visit(g);
      if (k === 'look') return houseLook(g);
      if (k === 'over') { b.day.over = { id: g.born }; C.api.persist(); C.sfx('fanfare'); C.tell(NT.over, g.name); C.later(2600, () => C.tell(L.overAsk)); }
    });
    C.later(300, () => C.say(j.job[2]));
  }
  /** 놀러 가기: 문을 두드리면 단짝이 나와 상을 차려 준다 */
  function visit(g) {
    if (part() === 3) { C.sfx('pop'); return C.tell(L.visitNight); }
    const ar = lotArea(g.lot);
    if (C.area() !== ar) { C.tell(L.visitGo); return C.travel(ar, null, () => C.later(900, () => visit(g))); }
    const N = lotPos(g.lot), e = W().ent(`bd_nb_${g.born}`);
    scene(async () => {
      const a = A.h, q = A.q;
      await hgo(N[0] - 40, N[1] + 70); a.dir = 'up'; C.tell(L.visitKnock);
      await tapN('🚪 문을 똑똑 두드려요', 2, async () => { C.sfx('bump'); ft(a, '똑똑', '#fff'); await hop(a, 6, 0.24); }, G.tap([N[0], N[1] - 40, 60]));
      if (e) { await tw(e, { x: N[0] + 70, y: N[1] + 80 }, 0.5, 1); e.hop = 0.4; e.face = -1; }
      C.tell(NT.home, g.name); await wait(1.5);
      prop({ id: 'bd_table', emo: '🍰', h: 86, x: N[0], y: N[1] + 170 });
      if (e) bg(tw(e, { x: N[0] + 112, y: N[1] + 168 }, 0.6, 1)); await hgo(N[0] - 112, N[1] + 168); a.dir = 'right';
      if (P()) { A.q.mode = 'free'; bg(pgo(N[0] - 30, N[1] + 214)); }
      C.tell(L.visitEat); await wait(0.5); C.tell(NT.eat, g.name);
      await tapN('🍽️ 케이크를 잡아 입으로 가져가요', 3, async (i) => { C.sfx('good'); ft(a, '냠냠', '#fff'); if (e) { W().float(e.x, e.y - e.h - 10, ['냠냠', '많이 먹어', '맛있지?'][i], '#fff'); e.hop = 0.4; } await hop(a, 8, 0.3); }, G.drag({ emo: '🍰' }, 'myface', { from: [N[0], N[1] + 110, 50] }));
      if (P() && learned('share')) { ft(q, PT.share, '#ffe08a'); own('share'); await hop(q, 14, 0.3); C.tell(TR.share.own); await wait(1); }
      await tapN('💛 손을 흔들며 잘 먹었습니다!', 1, async () => { ft(a, '고마워!', '#ffe08a'); await hop(a, 12, 0.3); }, G.shake('hand', { emo: '👋' }));
      saw('thanks'); g.vis = (g.vis || 0) + 1; did('visit'); album('visit', { born: g.born, kind: g.kind, stage: 4, name: g.name });
      C.sfx('fanfare'); C.tell(L.visitDone); await wait(0.8);
    });
  }
  /** 약속한 곳에서 만나 같이 논다 */
  function meet(g) {
    const b = bd(), to = b.day.inv.to, e = W().ent('bd_meet');
    if (!e) return;
    scene(async () => {
      const a = A.h;
      await hgo(e.x - 80, e.y + 6); a.dir = 'right'; e.face = -1; C.tell(NT.meet, g.name); await wait(1.3);
      if (to === 'playground') {
        C.tell(L.meetTag);
        await tapN('🏃 도망가는 친구를 톡 잡아요', 3, async (i) => { const an = Math.random() * 6.28; let x = e.x + Math.cos(an) * 220, y = e.y + Math.sin(an) * 120; if (W().blocked(x, y)) { x = e.x; y = e.y; } e.face = x < e.x ? -1 : 1; await tw(e, { x, y }, 0.5); await hgo(x + (a.x < x ? -60 : 60), y, 340); C.sfx('good'); ft(a, '잡았다!', '#ffe08a'); W().float(e.x, e.y - e.h - 10, ['꺄하하', '한 번 더!', '역시 빠르다!'][i], '#fff'); e.hop = 0.4; await wait(0.3); }, G.tap(e));
      } else if (to === 'trail') {
        C.tell(L.meetNut);
        await tapN('🌰 친구가 찾은 곳을 톡 눌러요', 3, async (i) => { const x = e.x + (i % 2 ? -150 : 160), y = e.y + (i - 1) * 50; e.face = x < e.x ? -1 : 1; await tw(e, { x, y }, 0.5); W().float(e.x, e.y - e.h - 10, '여기 있다!', '#fff'); await hgo(x - 70, y, 300); C.sfx('pop'); ft(a, ['하나!', '둘!', '셋!'][i], '#ffe08a'); await hop(a, 10, 0.3); }, G.tap(e));
        b.keep.acorn = (b.keep.acorn || 0) + 1;
      } else {
        C.tell(L.meetStone);
        await tapN('🪨 돌을 잡아 물 위로 휙 던져요', 3, async (i) => { const st = prop({ emo: '🪨', h: 20, x: a.x + 30, y: a.y - 60 }); C.sfx('jump'); for (let k = 0; k < 3; k++) { await tw(st, { x: st.x + 70, y: a.y - 40 - (k % 2) * 20 }, 0.16); W().burst(st.x, st.y + 20, 4, ['#cfeaff', '#fff']); } drop(st); ft(a, ['통!', '통통!', '통통통!'][i], '#fff'); W().float(e.x, e.y - e.h - 10, ['우와!', '나도!', '멋지다!'][i], '#fff'); e.hop = 0.4; await wait(0.3); }, G.flick({ emo: '🪨', size: 66 }, [a.x + 230, a.y - 70, 60]));
        b.keep.pebble = (b.keep.pebble || 0) + 1;
      }
      if (P() && learned('turn')) { own('turn'); C.tell(TR.turn.own); await wait(1.2); }
      b.day.inv.st = 2; g.meet = (g.meet || 0) + 1; did('meet'); album('meet', { born: g.born, kind: g.kind, stage: 4, name: g.name });
      C.sfx('fanfare'); W().cheer(1.2); C.tell(NT.bye, g.name); await wait(1.4); C.tell(L.meetDone); await wait(0.6);
    }, 1);
  }
  /** 자고 가기: 집에 와 있는 단짝과 이불을 나란히 펴고 잔다 */
  function sleepover(g) {
    const e = W().ent('bd_over');
    scene(async () => {
      const a = A.h, x = 380, y = 640;
      await hgo(x - 30, y + 30); a.dir = 'down'; C.tell(NT.overHi, g.name); await wait(1.2); C.tell(L.overBed);
      const f = [];
      await tapN('🛏️ 이불을 끌어다 바닥에 펴요', 2, async (i) => { C.sfx('pop'); f.push(prop({ id: 'bd_futon', emo: '🛏️', h: 70, x: x + i * 150, y: y + 40 })); await hop(a, 6, 0.3); }, (i) => G.drag({ id: 'bd_futon', emo: '🛏️' }, [x + i * 150, y + 10, 60]));
      if (e) await tw(e, { x: x + 150, y: y + 30 }, 0.5, 1); await hgo(x, y + 30); a.dir = 'down';
      await tapN('🌙 손을 흔들며 잘 자!', 1, async () => { ft(a, '잘 자!', '#ffe08a'); C.tell(NT.sleep, g.name); await wait(1.5); }, G.shake('hand', { emo: '👋' }));
      ft(a, 'z z', '#fff'); if (e) W().float(e.x, e.y - e.h, 'z z', '#fff'); C.sfx('magic');
      const b = bd(); b.day.over.done = 1; g.over = (g.over || 0) + 1; did('over'); album('over', { born: g.born, kind: g.kind, stage: 4, name: g.name });
      b.mail.push({ id: g.born, d: tomorrow(), k: 4 });
      await wait(1.2); C.tell(L.overDone); await wait(0.8);
    });
  }
  /** 손위 형제: 이웃이 된 단짝이 집에 와서 어린 단짝을 같이 돌본다 */
  function sibling(g) {
    const e = W().ent('bd_sib'), p = P();
    if (!p || p.asleep) return C.tell(L.asleep);
    scene(async () => {
      const a = A.h, q = A.q;
      await toPal(); C.tell(L.sib); if (e) { await tw(e, { x: q.x + 80, y: q.y + 4 }, 0.6, 1); e.face = -1; }
      const b = prop({ id: 'bd_book', emo: '📖', on: 'h', dx: 0, dy: -34, h: 44 }), wd = words();
      await tapN('📖 책장을 옆으로 쓱 넘겨요', 2, async (i) => { ft(i ? { x: e ? e.x : a.x, y: e ? e.y - 30 : a.y } : a, wd[i], '#ffe08a'); C.say(wd[i]); ft(q, ['우와', '또!'][i], '#fff'); await hop(q, 14, 0.3); await wait(0.4); }, G.swipe('h', b));
      drop(b); if (e) { W().float(e.x, e.y - e.h - 10, PT.help, '#ffe08a'); e.hop = 0.4; }
      Pet().played(); g.sib = (g.sib || 0) + 1; did('sib'); album('sib'); hearts(q); C.sfx('fanfare'); C.tell(L.sibDone); await wait(0.8);
    });
  }
  const tomorrow = () => { const d = new Date(Date.now() + DAY); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  /** 편지: 이웃이 된 단짝이 이틀에 한 번쯤 편지를 넣어 둔다. 셋에 하나는 작은 선물(모으는 것)이 들어 있다 */
  function mailTick() {
    const b = bd(), l = gone().filter((g) => g.lot != null);
    if (!l.length || b.mailD === C.today()) return;
    b.mailD = C.today();
    if (C.hash(`${C.today()}|mail`) % 2) return;
    const g = l[C.hash(`${C.today()}|who`) % l.length], n = b.mailN = (b.mailN || 0) + 1;
    b.mail.push(Object.assign({ id: g.born, d: C.today(), k: n % NLET.length === 4 ? 5 : n % NLET.length }, n % 3 === 0 ? { g: KEEPS[C.hash(`${C.today()}|keep`) % KEEPS.length][0] } : null));
    while (b.mail.length > 14) b.mail.shift();
    C.api.persist();
  }
  const mailList = () => bd().mail.map((m, i) => ({ m, i, g: nbOf(m.id) })).filter((x) => x.g && C.dayNo(x.m.d) <= C.dayNo(C.today()));
  const mailNew = () => (C ? mailList().filter((x) => !x.m.r).length : 0);
  const mailHtml = () => mailList().reverse().map(({ m, i, g }) => `<button class="vl-mail${m.r ? ' read' : ''}" data-bdmail="${i}"><span class="vl-mail-pic"><img class="vl-art" src="${petSrc(g.kind, 4)}" alt="" draggable="false"></span><div><b>${esc(g.name)}${m.r ? '' : ' <u>새 편지</u>'}</b><p>${NLET[m.k]}</p>${m.g ? `<em>${m.r ? `🎁 ${KEEPS.find((k) => k[0] === m.g)[2]}` : '🎁 작은 선물이 들어 있어요'}</em>` : ''}${m.r && !m.re ? '<em class="bd-reply" data-bdre>💌 고마워! 답장 보내기</em>' : m.re ? '<em>💌 답장을 보냈어요</em>' : ''}</div></button>`).join('');
  function mailTap(e) {
    const el = e.target.closest('[data-bdmail]');
    if (!el) return false;
    const b = bd(), m = b.mail[+el.dataset.bdmail];
    if (!m) return true;
    C.sfx('tap');
    if (e.target.closest('[data-bdre]')) { m.re = 1; saw('thanks'); C.api.persist(); C.sfx('good'); C.say(L.reply); return true; }
    C.say([L.letter, NLET[m.k]].concat(m.g && !m.r ? [L.keep] : []));
    if (!m.r) { m.r = 1; if (m.g) { b.keep[m.g] = (b.keep[m.g] || 0) + 1; C.sfx('coin'); } album('letter', (() => { const g = nbOf(m.id); return { born: g.born, kind: g.kind, stage: 4, name: g.name }; })()); C.api.persist(); }
    return true;
  }

  // ── 세워 두는 것 ──
  function noPal() { const sv = C.api.save(); C.sfx('pop'); C.overlay(`<h2>🥚 단짝</h2><p>${sv.pet ? L.egg : L.noPal}</p><div class="vl-row center"><button class="big-btn small ghost" data-x>다음에</button><button class="big-btn small go" data-bdegg>${sv.pet ? '알 깨우러 가기 ▶' : '알 고르러 가기 ▶'}</button></div>`, (e) => { if (e.target.closest('[data-bdegg]')) { C.closeOverlay(); C.api.go('pet'); } }); C.say(sv.pet ? L.egg : L.noPal); }
  const need = () => { const p = P(); if (!p || p.asleep) return ''; const l = lv(); return p.ev ? '🩹' : p.poop && l <= 1 ? (l ? '🚽' : '🧷') : p.st.food < 35 ? (l ? '🍚' : '🍼') : p.st.rest < 35 ? '💤' : p.st.clean < 35 ? '🫧' : p.st.fun < 35 ? '🎈' : ''; };
  // ── 단짝 옷 · 집 모양 ──
  function wr() { const b = bd(); if (!b.wr) b.wr = {}; ['own', 'on', 'hs'].forEach((k) => { if (!b.wr[k] || typeof b.wr[k] !== 'object') b.wr[k] = {}; }); return b.wr; }
  function wearList(on) {
    if (!on || !C) return null;
    const l = ['back', 'neck', 'head'].map((s) => WR[on[s]]).filter(Boolean);
    return l.length ? l.map((w) => ({ slot: w.slot, src: C.vsrc(`wr_${w.id}`), emoji: w.icon, sc: w.sc, dx: w.dx, dy: w.dy })) : null;
  }
  /** 사기 전에 한 번 생각한다: 꼭 필요한가, 갖고 싶은가 · 사고 나면 별이 얼마 남나 */
  function think(name, star, icon, buy) {
    const left = C.stars() - star;
    C.overlay(`<h2>${icon} ${name}</h2><p>별 ⭐${star}개를 쓸까요?</p><div class="tr-safe"><div class="ok"><i>⭐</i><b>지금 별 ${C.stars()}개</b></div><div class="ok"><i>➡️</i><b>사고 나면 ${left}개</b></div></div><p class="vl-sub">${L.wrThink}</p><div class="vl-row center"><button class="big-btn small ghost" data-x>다음에 할래요</button><button class="big-btn small go" data-wrbuy>살래요 ▶</button></div>`, (e) => { if (e.target.closest('[data-wrbuy]')) buy(e.target.closest('[data-wrbuy]')); });
    C.say(L.wrThink);
  }
  function wardrobe(shop) {
    const p = P(), w = wr();
    C.sfx('tap');
    const draw = () => {
      const cards = WEAR.map((x) => { const own = w.own[x.id], worn = p && w.on[x.slot] === x.id; return `<button class="bd-wr${worn ? ' on' : ''}${own ? ' own' : ''}" data-wr="${x.id}"><span>${C.pic(`wr_${x.id}`, x.icon)}</span><b>${x.name}</b><em>${worn ? '입었어요 ✅' : own ? (p ? `${SLOTN[x.slot]}에 입히기` : '가졌어요') : `⭐ ${x.star}`}</em></button>`; }).join('');
      C.overlay(`<h2>${shop ? '👗 단짝 옷가게' : `👗 ${p ? esc(pname()) : '단짝'}의 옷장`}</h2>${p ? `<span class="bd-big sm"><img src="${petSrc(p.kind, Pet().lookStage(p))}" alt="" draggable="false"></span>` : ''}<p class="vl-sub">머리 · 목 · 등에 하나씩 입힐 수 있어요. 한 번 산 옷은 계속 입혀요. · 가진 별 ⭐${C.stars()}</p><div class="bd-wrs">${cards}</div>`, (e) => {
        const b = e.target.closest('[data-wr]'); if (!b) return;
        const x = WR[b.dataset.wr];
        if (w.own[x.id]) {
          if (!p) { C.sfx('pop'); return C.say(L.noPal); }
          if (w.on[x.slot] === x.id) { delete w.on[x.slot]; C.sfx('pop'); C.say(L.wrOff); } else { w.on[x.slot] = x.id; C.sfx('good'); C.say(x.tip); const q = W().pal(); q.hopT = 1; count('wr_on'); album('dress'); }
          C.api.persist(); return draw();
        }
        if (C.stars() < x.star) { C.sfx('nope'); C.FX().shake(b); return C.say(L.wrShort); }
        think(x.name, x.star, x.icon, (btn) => C.pay(x.star, `buddy:wear:${x.id}`, (ok) => {
          if (!ok) return C.payFail(btn);
          w.own[x.id] = 1; if (p) { w.on[x.slot] = x.id; album('dress'); } count('wr_buy'); C.api.persist(); C.hud();
          C.sfx('fanfare'); if (p) { const q = W().pal(); q.hopT = 1.4; W().burst(q.x, q.y - 70, 12, ['#ffd0e4', '#fff', '#ffe08a']); }
          draw(); C.say(p ? `${x.name}${C.batchim(x.name) ? '을' : '를'} 샀어요! ${x.tip}` : `${x.name}${C.batchim(x.name) ? '을' : '를'} 샀어요! 단짝이 생기면 입혀 줘요.`);
        }));
      });
    };
    draw();
    C.later(300, () => C.say(shop ? L.wrShop : L.wrMenu));
  }
  function houseLook(g) {
    const w = wr();
    C.sfx('tap');
    const cur = g.look == null ? C.hash(String(g.born)) % 3 : g.look;
    const draw = () => C.overlay(`<h2>🏠 ${esc(g.name)}의 집 모양</h2><p>${L.lookAsk}</p><div class="bd-wrs">${LOOKS.map((id, i) => { const own = LOOKN[i][1] === 0 || w.hs[i]; return `<button class="bd-wr${i === cur ? ' on' : ''}${own ? ' own' : ''}" data-lk="${i}"><span>${C.pic(id, '🏠')}</span><b>${LOOKN[i][0]}</b><em>${i === cur ? '지금 집 ✅' : own ? '이걸로 바꾸기' : `⭐ ${LOOKN[i][1]}`}</em></button>`; }).join('')}</div><p class="vl-sub">한 번 산 모양은 다른 단짝 집에도 쓸 수 있어요. · 가진 별 ⭐${C.stars()}</p>`, (e) => {
      const b = e.target.closest('[data-lk]'); if (!b) return;
      const i = +b.dataset.lk, nm = LOOKN[i][0];
      if (i === cur) { C.sfx('pop'); return C.say(L.lookSame); }
      const apply = () => {
        g.look = i; C.api.persist(); C.closeOverlay(); C.refresh(); C.sfx('fanfare');
        const N = lotPos(g.lot); if (C.area() === lotArea(g.lot)) W().burst(N[0], N[1] - 120, 18);
        album('look', { born: g.born, kind: g.kind, stage: 4, name: g.name }); count('look');
        C.tell([L.lookDone, NT.look], g.name);
      };
      if (LOOKN[i][1] === 0 || w.hs[i]) return apply();
      if (C.stars() < LOOKN[i][1]) { C.sfx('nope'); C.FX().shake(b); return C.say(L.wrShort); }
      think(nm, LOOKN[i][1], '🏠', (btn) => C.pay(LOOKN[i][1], `buddy:house:${LOOKS[i]}`, (ok) => { if (!ok) return C.payFail(btn); w.hs[i] = 1; C.hud(); apply(); }));
    });
    draw();
    C.later(300, () => C.say(L.lookAsk));
  }
  function homeEnts(out) {
    const p = P(), l = lv(), b = bd(), sv = C.api.save(), nt = part() >= 2;
    const B = bedAt(Math.max(0, l)), cradle = l <= 1;
    out.push(C.art(cradle ? 'bd_cradle' : 'bd_kidbed', B[0], B[1], cradle ? 132 : 118, { id: 'bd_bed', emoji: '🛏️', col: { box: [124, 34] }, noShadow: 1, name: p ? `${pname()}의 잠자리` : '단짝의 요람',
      label: !p ? (sv.pet ? '🥚 알 깨우러 가기' : '🥚 알 고르러 가기') : p.asleep ? '☀️ 깨워 주기' : '🌙 재워 주기', badge: !p ? '🥚' : p.asleep ? null : p.st.rest < 35 || (nt && !b.day.did.sleep) ? '🌙' : null, act: () => (p ? sleepStart() : noPal()) }));
    out.push(C.art('bd_album', K.album[0], K.album[1], 86, { id: 'bd_album', emoji: '📔', col: { r: 18 }, label: '📔 추억 앨범 보기', act: albumOpen }));
    out.push({ id: 'bd_fx', x: 0, y: 0, h: 10, w: 10, z: 99990, deco: 1, upd: fxUpd, draw: drawFx });
    const ov = b.day.over && !b.day.over.done ? nbOf(b.day.over.id) : null;
    if (ov) out.push({ id: 'bd_over', x: 470, y: 640, h: 132, w: 110, src: petSrc(ov.kind, 4), wear: wearList(ov.wear), name: ov.name, hi: '안녕!', badge: '🌙', label: '🌙 같이 잘 준비하기', act: () => sleepover(ov) });
    if (!p) return;
    const hungry = !p.asleep && p.st.food < 95 && (p.st.food < 35 || !b.day.did.feed);
    if (l <= 1) out.push(C.art('bd_chair', K.chair[0], K.chair[1], 128, { id: 'bd_chair', emoji: '🪑', col: { r: 22 }, label: l ? '🥣 밥 먹여 주기' : '🍼 우유 먹여 주기', badge: hungry ? (l ? '🥣' : '🍼') : null, act: feedStart }));
    else out.push(C.art('bd_tray', K.table[0] + 44, K.table[1] - 62, 30, { id: 'bd_meal', emoji: '🍚', noShadow: 1, z: K.table[1] + 0.5, reach: 170, bx: 30, label: '🍚 단짝이랑 같이 먹기', badge: hungry ? '🍚' : null, act: feedStart }));
    const dirty = !p.asleep && (p.st.clean < 35 || (nt && !b.day.did.wash));
    if (l <= 1) out.push(C.art('bd_tub', K.tub[0], K.tub[1], 96, { id: 'bd_tub', emoji: '🛁', col: { r: 40 }, label: '🫧 단짝 씻겨 주기', badge: dirty ? '🫧' : null, act: washStart }));
    else out.push(C.art('bd_towel', K.towel[0], K.towel[1], 70, { id: 'bd_wash', emoji: '🧺', noShadow: 1, col: { r: 14 }, label: l === 2 ? '🧼 단짝이랑 같이 씻기' : '🧺 단짝 수건 챙겨 주기', badge: dirty ? '🫧' : null, act: washStart }));
    // 유아의 쉬는 욕실 변기(home.js 의 hm_toilet)에서 같이 한다 — 변기를 누르면 pottyTap() 이 먼저 본다
    out.push(C.art('bd_playmat', K.mat[0], K.mat[1], 84, { id: 'bd_mat', emoji: '🧸', noShadow: 1, flat: 1, d: 84, label: '🧸 단짝이랑 놀기', badge: !p.asleep && (p.st.fun < 35 || !b.day.did.play) ? '🎈' : null, act: playMenu }));
    const sb = todayNb();
    if (sb && !ov && !b.day.did.sib && l <= 2 && part() < 3 && C.hash(`${C.today()}|sib`) % 3 !== 1) out.push({ id: 'bd_sib', x: 1010, y: 1200, h: 132, w: 110, src: petSrc(sb.kind, 4), wear: wearList(sb.wear), name: sb.name, hi: '동생 보러 왔어!', badge: '🧸', label: '🧸 같이 동생 돌보기', act: () => sibling(sb) });
  }
  function lotEnts(area, out) {
    const b = bd(), pt = part(), list = nbs(), tn = todayNb(), H = C.LOTS.house;
    out.push({ id: 'bd_fx', x: 0, y: 0, h: 10, w: 10, z: 99990, deco: 1, upd: fxUpd, draw: drawFx });
    list.forEach((g) => {
      const N = lotPos(g.lot), j = TR[g.job] || TR.greet, jl = C.LOTS[j.job[1]], home = lotArea(g.lot);
      if (home === area) out.push(C.art(lookOf(g), N[0], N[1], 236, { id: `bd_house_${g.born}`, emoji: '🏠', col: { box: [170, 50] }, name: `${g.name}의 집`, nameBg: 'rgba(255,240,246,.95)', glow: 190, glowY: 0.4, label: pt === 3 ? '🌙 자고 있어요' : '🚪 놀러 가기', act: () => visit(g) }));
      if (pt === 3) return;
      const inv = b.day.inv && b.day.inv.st === 1 && b.day.inv.id === g.born, comes = !b.day.hi && tn === g && new Date().getHours() < 12;
      if (inv) return; // 약속한 곳에 먼저 가 있다
      if ((comes || (pt === 1 && jl) ? 'village' : home) !== area) return; // 아침 인사 · 일하는 때는 마을에, 그 밖에는 제 집 앞에
      const at = comes ? [H[0] + 70, H[1] + 150] : pt === 1 && jl ? [jl[0] + 150, jl[1] + 70] : [N[0] + 100, N[1] + 86];
      const e = { id: `bd_nb_${g.born}`, x: at[0], y: at[1], h: 132, w: 110, src: petSrc(g.kind, 4), wear: wearList(g.wear), name: `${g.name}${comes ? '' : pt === 1 ? ` · ${j.job[0]}` : ''}`, hi: comes ? null : '안녕!', badge: comes ? '👋' : null, label: '💬 이야기하기', act: () => nbMenu(g) };
      if (comes) e.upd = (en, dt) => { // 나를 보면 달려와 인사한다
        if (A.on || bd().day.hi || performance.now() - enterAt < 2600) return; // 도착 인사가 끝난 뒤에
        const h = W().hero(), d = Math.hypot(h.x - en.x, h.y - en.y);
        if (d > 520) return;
        if (d > 96) { const v = 250 * dt; en.x += ((h.x - en.x) / d) * v; en.y += ((h.y - en.y) / d) * v; en.face = h.x < en.x ? -1 : 1; en.wm = 1; en.wb = (en.wb || 0) + dt * 12; } else { en.wm = 0; morningHi(g, en); }
      };
      else e.wander = 50;
      out.push(e);
    });
  }
  function meetEnts(area, out) {
    const b = bd(), inv = b.day.inv;
    out.push({ id: 'bd_fx', x: 0, y: 0, h: 10, w: 10, z: 99990, deco: 1, upd: fxUpd, draw: drawFx });
    if (!inv || inv.st !== 1 || inv.to !== area) return;
    const g = nbOf(inv.id); if (!g) return;
    const at = MEET[area]();
    out.push({ id: 'bd_meet', x: at[0], y: at[1], h: 132, w: 110, src: petSrc(g.kind, 4), wear: wearList(g.wear), name: g.name, hi: '여기야!', badge: '🎈', label: '🎈 같이 놀기', act: () => meet(g) });
  }
  /** 그곳에 세울 것을 더한다(village.js 의 buildEnts 가 부른다) */
  function ents(area, list) {
    if (!C) return list;
    const out = [];
    if (area === 'home') homeEnts(out); else if (area === 'village' || area === 'nbtown') lotEnts(area, out); else meetEnts(area, out);
    if (area === 'village' || area === 'nbtown') { const hs = nbs().filter((g) => lotArea(g.lot) === area).map((g) => lotPos(g.lot)); if (hs.length) list = list.filter((e) => !e.deco || e.glow || !hs.some((N) => Math.abs(e.x - N[0]) < 190 && e.y > N[1] - 150 && e.y < N[1] + 250)); }
    return list.concat(out);
  }
  function fxUpd(e, dt) { step(dt); const h = W().hero(); e.x = h.x; e.y = h.y; }
  function drawFx(c, e, G) {
    const q = W().pal(), p = P();
    if (A.on) {
      A.props.forEach((o) => {
        if (o.off) return; // 아이가 손에 쥐고 있다
        let x = o.x || 0, y = o.y || 0;
        if (o.line) { const s = A.h.dir === 'left' ? -1 : 1; c.strokeStyle = '#b98a58'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(A.h.x + s * 40, A.h.y - 70); c.quadraticCurveTo((A.h.x + q.x) / 2, A.h.y - 52, q.x - s * 24, q.y - 44); c.stroke(); c.strokeStyle = '#e6c9a0'; c.lineWidth = 2; c.setLineDash([6, 8]); c.stroke(); c.setLineDash([]); return; }
        [x, y] = propAt(o);
        const im = o.src && G.pic(o.src);
        if (im && o.clip) { const w = im.naturalWidth * (o.h / im.naturalHeight); c.drawImage(im, 0, im.naturalHeight * (1 - o.clip), im.naturalWidth, im.naturalHeight * o.clip, x - w / 2, y - o.h * o.clip, w, o.h * o.clip); }
        else if (im) G.sprite(im, x, y, o.h, !!o.flip, o.a == null ? 1 : o.a, o.rot || 0);
        else if (o.emo) { if (o.rot) { c.save(); c.translate(x, y - o.h / 2); c.rotate(o.rot); G.emoji(o.emo, 0, o.h / 2, o.h); c.restore(); } else G.emoji(o.emo, x, y, o.h); }
      });
      return;
    }
    if (!p || !C.api.pal()) return;
    if (p.asleep) { // 이불을 덮고 잔다
      if (C.area() !== 'home') return;
      const l = lv(), B = bedAt(l), im = G.pic(src('bd_blanket'));
      if (im) G.sprite(im, B[0] + 4, B[1] - bedLift(l) + 22, l <= 1 ? 40 : 46);
      const t = (G.T * 0.5) % 1; c.globalAlpha = 1 - t; c.font = '900 24px sans-serif'; c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText('z', B[0] + 44 + t * 14, B[1] - 120 - t * 30); c.globalAlpha = 1;
      return;
    }
    const n = need();
    if (!n || W().busy) return;
    const bx = q.x + 34, by = (q.top || q.y - 110) - 4 + Math.sin(G.T * 3) * 3; // 하고 싶은 것을 생각 풍선으로 보여 준다
    c.fillStyle = 'rgba(255,255,255,.95)'; c.strokeStyle = '#ffb7cf'; c.lineWidth = 3; c.beginPath(); c.arc(bx, by, 22, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.arc(bx - 20, by + 22, 5, 0, 7); c.fill(); c.stroke();
    G.emoji(n, bx, by + 13, 28);
  }

  // ── 하루의 흐름 · 단추 · 판 ──
  /** 길잡이 화살표(다른 할 일이 없을 때): 아침밥 → 놀기 → (저녁) 집 → 씻기 → 잠. 안 해도 아무 일 없다 */
  function todo(area, list) {
    if (!C || A.on) return null;
    const b = bd(), p = P(), f = (id) => list.find((e) => e.id === id && e.act) || null, d = b.day.did, pt = part();
    if (b.day.inv && b.day.inv.st === 1) { const m = f('bd_meet'); if (m) return m; if (area === 'village' && b.day.inv.to === 'playground') return f('toPlayground'); }
    if (area === 'village' && !b.day.hi) { const v = list.find((e) => e.badge === '👋'); if (v) return v; }
    if (!p) return null;
    const l = lv();
    if (area === 'home') {
      if (p.asleep) return pt < 2 && !d.sleep ? f('bd_bed') : null;
      if (b.day.over && !b.day.over.done && pt >= 2) return f('bd_over');
      if (p.poop && l === 1) return f('bd_potty');
      if (!d.feed && p.st.food < 95) return f('bd_chair') || f('bd_meal');
      if (!d.play && pt >= 1 && pt < 3) return f('bd_mat');
      if (pt >= 2 && !d.wash) return f('bd_tub') || f('bd_wash');
      if (pt >= 2 && !d.sleep) return f('bd_bed');
      return null;
    }
    if (area === 'village' && pt >= 2 && (!d.wash || !d.sleep)) return f('house');
    return null;
  }
  function chips() {
    if (!C) return '';
    const p = P(), b = bd(), n = need(), inv = b.day.inv;
    return `${p ? `<button class="vw-chip${Pet().leaving() ? ' hot' : ''}" data-wc="bdmenu">${Pet().leaving() ? '📦 이사하는 날' : `${n || '🐣'} ${esc(pname())}`}</button>` : ''}${inv && inv.st === 1 ? `<button class="vw-chip hot" data-wc="bdinv">🎈 ${PLACE[inv.to]}에서 만나요</button>` : ''}${b.day.over && !b.day.over.done ? '<button class="vw-chip" data-wc="bdover">🌙 오늘 같이 자요</button>' : ''}`;
  }
  function chipTap(k) {
    const b = bd();
    if (k === 'bdmenu') return Pet().leaving() ? moveOffer(true) : menu();
    if (k === 'bdinv') return C.tell(`${PLACE[b.day.inv.to]}에서 단짝이 기다리고 있어요.`);
    if (k === 'bdover') return C.tell(L.overAsk);
  }
  const NEEDS_HOME = ['feed', 'sleep', 'wash', 'potty', 'cook'];
  /** 단짝과 할 수 있는 일(단짝을 누르거나 위쪽 단추를 누르면 열린다) */
  function menu() {
    const p = P(), l = lv(), b = bd();
    if (!p || A.on || W().busy) return false;
    C.sfx('tap');
    const o = (k, i, t, hot) => `<button class="vl-opt${hot ? ' hot' : ''}" data-bdc="${k}"><i>${i}</i><b>${t}</b></button>`, n = need();
    const opts = p.asleep ? [o('sleep', '☀️', '깨워 주기')] : [o('feed', l ? '🍚' : '🍼', l >= 2 ? '같이 밥 먹기' : l ? '밥 먹여 주기' : '우유 먹여 주기', p.st.food < 35), o('play', '🧸', '놀아 주기', p.st.fun < 35), o('wash', '🫧', l >= 3 ? '씻을 때 도와주기' : l === 2 ? '같이 씻기' : '씻겨 주기', p.st.clean < 35), o('sleep', '🌙', l >= 4 ? '잘 자 인사하기' : '재워 주기', p.st.rest < 35)]
      .concat(p.poop && l <= 1 ? [o('potty', l ? '🚽' : '🧷', l ? '변기에 같이 가기' : '기저귀 갈아 주기', 1)] : []).concat(p.ev ? [o('sick', p.ev.type === 'mosq' ? '🪰' : '🩹', p.ev.type === 'mosq' ? '모기 쫓아 주기' : '아플 때 돌봐 주기', 1)] : []);
    opts.push(o('album', '📔', '추억 앨범'), o('wear', '👗', '옷 입히기'), o('stay', b.stay ? '🚶' : '🏡', b.stay ? '같이 다니기' : '집에서 쉬게 하기'));
    const trs = TRK.filter((k) => b.tr[k]).map((k) => `<span class="bd-tr${learned(k) ? ' on' : ''}">${TR[k].icon} ${TR[k].name} <b>${learned(k) ? '배웠어요' : `${b.tr[k]}/${LEARN}`}</b></span>`).join('');
    C.overlay(`<h2>${esc(pname())} <small>${LV[l]} · ${Pet().dayOf()}일째</small></h2><span class="bd-big sm"><img src="${petSrc(p.kind, Pet().lookStage(p))}" alt="" draggable="false">${n ? `<u>${n}</u>` : ''}</span>${p.stage < 4 ? `<p class="vl-sub">🍚 이번 단계에 먹은 밥 ${Math.min(p.meals || 0, Pet().MEALS[p.stage])}/${Pet().MEALS[p.stage]} · 한 주에 한 단계씩 자라요</p>` : ''}<div class="vl-opts bd-opts">${opts.join('')}</div>${trs ? `<p class="vl-sub">친구를 보고 배우는 중</p><div class="bd-trs">${trs}</div>` : ''}`, (e) => {
      const k = (e.target.closest('[data-bdc]') || { dataset: {} }).dataset.bdc; if (!k) return;
      C.closeOverlay(); care(k);
    });
    C.later(300, () => C.say(p.asleep ? L.asleep : L.menu));
    return true;
  }
  /** 단짝과 같이 요리하기 — 집 부엌의 요리 판(cook.js)을 단짝과 함께, 재료는 다 있는 것으로 연다 */
  function cookStart() { const H = window.HomeLife; if (H && H._do && H._do.cookPal) H._do.cookPal(); }
  const START = { cook: cookStart, feed: feedStart, sleep: sleepStart, wash: washStart, play: playMenu, potty: pottyStart, sick: sickStart, album: albumOpen, wear: () => wardrobe(false), move: () => moveOffer(true), stay: stayToggle };
  /** 단짝을 집에서 쉬게 하거나 다시 데리고 다닌다(따라다니는 게 불편할 때) */
  function stayToggle() { const b = bd(); b.stay = !b.stay; C.api.persist(); C.sfx(b.stay ? 'pop' : 'good'); stayFix(); C.refresh(); C.tell(b.stay ? L.stayOn : L.stayOff); }
  /** 집 욕실 변기를 눌렀을 때(home.js): 유아 단짝이 쉬가 마려우면 같이 간다. 했으면 true */
  function pottyTap() { const p = P(); if (!p || p.asleep || !p.poop || lv() !== 1 || A.on) return false; pottyStart(); return true; }
  const pottyNeed = () => { const p = P(); return !!(p && !p.asleep && p.poop && lv() === 1); };
  /** 돌보기를 시작한다. 집에서 하는 일이면 집으로 먼저 간다(pet.js 의 단추도 여기로 온다) */
  function care(k) {
    if (!C || !START[k]) return;
    if (k === 'move') { if (Pet().leaving()) return moveOffer(true); k = 'play'; }
    if (!P() && k !== 'album' && k !== 'wear') return noPal();
    if (NEEDS_HOME.includes(k) && C.area() !== 'home') { C.tell(L.goHome); return C.travel('home', null, () => START[k]()); }
    START[k]();
  }
  /** 다른 화면(단짝 방)에서 넘어왔다: 마을이 열리면 이어서 한다 */
  // 마을을 처음 열 때는 늦게 받는 파일을 내려받느라 C.later 예약이 모두 취소된다 → 마을이 다 열릴 때까지 직접 기다렸다가 한다(최대 15초)
  function ask(k) {
    want = k;
    const t0 = Date.now();
    const go = () => {
      if (want !== k) return;
      const town = document.querySelector('#town.active'), world = document.querySelector('#townWorld');
      if (!town) { want = null; return; } // 마을을 떠났다
      if (!C || !world || world.hidden || !C.area()) { if (Date.now() - t0 < 15000) setTimeout(go, 300); else want = null; return; }
      want = null; care(k);
    };
    setTimeout(go, 900);
  }
  /** 그곳에 들어섰다(village.js 의 loadArea) */
  function enter(area) {
    if (!C) return;
    if (A.on) { flush(); }
    enterAt = performance.now();
    const p = Pet().state(), b = bd();
    mailTick();
    if (p && p.born) {
      if (p.stage === 1 && !p.walked && (Date.now() - p.born) / DAY >= WALK_AUTO) { p.walked = Date.now(); album('walk'); C.later(1600, () => C.tell(L.walkAuto)); }
      album('met');
      if (p.poop && lv() >= 2) Pet().swept();
      p.seen = Date.now();
      if (area !== 'home' && !p.asleep && !b.stay && b.intro !== p.born && lvOf(p) <= 1) { b.intro = p.born; C.api.persist(); C.later(2200, () => { if (A.on || C.area() === 'home') return; const q = W().pal(); q.hopT = 1.2; W().float(q.x, q.y - 124, '🐣 나야!', '#ffe08a'); C.tell(L.follow); }); }
      if (p.missed) { p.missed = 0; C.api.persist(); C.later(1300, () => { const q = W().pal(); q.hopT = 1.6; W().burst(q.x, q.y - 60, 14, ['#ff8fb4', '#ffd0e4', '#fff']); W().float(q.x, q.y - 130, PT.miss, '#ffe08a'); C.sfx('fanfare'); C.tell(L.welcome); }); }
    }
    C.later(60, stayFix);
    if (area === 'village') {
      if (migrate()) C.later(1500, () => { C.sfx('fanfare'); C.tell(L.back); C.refresh(); });
      else if (Pet().leaving()) C.later(1400, () => moveOffer());
      if (!nbs().length || new Date().getHours() >= 12) b.last = C.today();
    }
    if (area === 'home' && p && p.born && !p.asleep) {
      C.later(1200, checkGrow);
      const hm = C.T().home, all = 15;
      if (learned('tidy') && !b.day.did.tidy && hm && hm.day && hm.day.toys !== all) C.later(2600, () => { // 정리를 배운 단짝은 스스로 장난감을 치운다
        if (A.on || C.area() !== 'home' || W().busy) return;
        const i = [0, 1, 2, 3].find((k) => !((hm.day.toys >> k) & 1)), e = W().ent(`hm_toy${i}`); if (!e) return;
        b.day.did.tidy = 1; W().palStay({ x: e.x + 30, y: e.y + 6 });
        C.later(2400, () => { W().palStay(null); stayFix(); if (C.area() !== 'home') return; hm.day.toys |= 1 << i; W().burst(e.x, e.y - 20, 8, ['#ffd95a', '#ff9fc0', '#8ac8f5']); own('tidy'); C.sfx('good'); C.tell(TR.tidy.own); C.refresh(); });
      });
    }
    if (area === 'playground' && p && p.born && !p.asleep && learned('turn') && !b.day.did.turn) C.later(3200, () => { if (A.on || C.area() !== 'playground') return; b.day.did.turn = 1; own('turn'); const q = W().pal(); W().float(q.x, q.y - 124, '내 차례 기다릴게!', '#ffe08a'); C.tell(TR.turn.own); });
  }
  /** ← : 하던 장면을 그만둔다 */
  function back() { if (!A.on) return false; flush(); return true; }
  function leave() { if (A.on) flush(); }
  /** 5초마다(village.js 의 tick): 다 자고 일어났는지 살핀다 */
  function tick() {
    if (!C || A.on || !W().on) return;
    const p = P(), was = p && p.asleep;
    Pet().state();
    if (was && !p.asleep) { stayFix(); const q = W().pal(); q.hopT = 1.2; C.tell(PT.morning, pname()); C.refresh(); }
  }

  // ── 부모 기록 ──
  function parentHtml() {
    if (!C) return '';
    const b = bd(), n = b.n, pl = PLAYS.filter((x) => n[`p_${x.id}`]).map((x) => `${x.name} ${n[`p_${x.id}`]}번`).join(' · ');
    const rows = TRK.map((k) => `<tr><th>${TR[k].icon} ${TR[k].name}</th><td>${b.tr[k] || 0}일</td><td>${learned(k) ? '배움' : `${Math.min(b.tr[k] || 0, LEARN)}/${LEARN}`}</td><td>${b.own[k] || 0}번</td></tr>`).join('');
    const ng = nbs().map((g) => `${esc(g.name)}(${(TR[g.job] || TR.greet).job[0]})`).join(', ');
    return `<section><h3>단짝 돌보기 <em>(아이의 캐릭터가 직접 해 준 일)</em></h3>
      <dl class="vp-facts"><div><dt>밥 주기</dt><dd>${n.feed || 0}번</dd></div><div><dt>재워 주기</dt><dd>${n.sleep || 0}번</dd></div><div><dt>씻기기</dt><dd>${n.wash || 0}번</dd></div><div><dt>기저귀·변기</dt><dd>${n.potty || 0}번</dd></div><div><dt>놀아 주기</dt><dd>${n.play || 0}번</dd></div><div><dt>이웃 단짝과 만남</dt><dd>${(n.visit || 0) + (n.meet || 0) + (n.over || 0)}번</dd></div></dl>
      ${pl ? `<p class="vp-note">같이 한 놀이: ${pl}</p>` : ''}
      <h3>아이가 본을 보인 것 <em>(단짝이 곁에서 보고 배웁니다)</em></h3>
      <table class="vp-table"><thead><tr><th></th><th>본을 보인 날</th><th>단짝의 배움</th><th>단짝이 스스로</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="vp-note">아이가 단짝 곁에서 인사·정리·양치·차례 지키기·나눔·고마워 말하기를 하면 하루에 한 번씩 적히고, ${LEARN}일이 쌓이면 단짝이 스스로 따라 합니다. 돌봄은 모두 무료이고, 오래 쉬어도 단짝이 아프거나 떠나지 않습니다.${ng ? ` 이웃이 된 단짝: ${ng}.` : ''}</p>
      ${n.wr_buy || n.look ? `<p class="vp-note">단짝 옷 · 장신구 ${Object.keys(wr().own).length}가지(입혀 본 횟수 ${n.wr_on || 0}번) · 이웃 단짝 집 모양 고르기 ${n.look || 0}번 — 살 때마다 '꼭 필요한가, 갖고 싶은가'와 남는 별을 함께 보여 줍니다.</p>` : ''}
      <h3>추억 앨범 <em>(${b.al.length}장)</em></h3>${b.al.length ? `<div class="bd-cards">${b.al.slice().reverse().map(albCard).join('')}</div>` : '<p class="vp-note">단짝과 처음 한 일이 여기에 모입니다.</p>'}</section>`;
  }
  function lines() {
    const out = [];
    const add = (v) => { if (typeof v === 'string') out.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(add); };
    [L, PT, NT, NLET, TRN].forEach(add);
    TRK.forEach((k) => { add(TR[k].learn); add(TR[k].own); add(TR[k].job[2]); });
    const j = (w, a, b) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b);
    WEAR.forEach((x) => { add(x.tip); add(`${x.name}${j(x.name, '을', '를')} 샀어요! ${x.tip}`); add(`${x.name}${j(x.name, '을', '를')} 샀어요! 단짝이 생기면 입혀 줘요.`); });
    ['마을 산책은 마을에 가면 할 수 있어요.', '놀이터에서 같이 놀기는 놀이터에 가면 할 수 있어요.', '숲길 같이 걷기는 숲길에 가면 할 수 있어요.'].forEach(add);
    ['쉬가 마려우면 여기로 같이 와요.', '놀이터에서 단짝이 기다리고 있어요.', '숲길에서 단짝이 기다리고 있어요.', '개울에서 단짝이 기다리고 있어요.', '하나', '둘', '셋', '넷'].forEach(add);
    return out;
  }
  function init(c) {
    C = c;
  }

  window.Buddy = {
    init, ents, enter, leave, back, tick, todo, chips, chipTap, menu, care, ask, saw, hello, grew, pal, lines, parentHtml, albumHtml, albumOpen, mailNew, mailHtml, mailTap, lvOf,
    has: () => !!(C && P()), LV, TR, PLAYS, ALB, NL, LEARN, NBLOTS: NB2, WEAR, LOOKS, LOOKN, wardrobe, houseLook,
    L, PT, did, count, album, learned, own, // 단짝 방(petroom.js)이 같은 말·같은 기록을 쓴다
    pottyTap, pottyNeed, // 집 욕실 변기(home.js)
    get busy() { return A.on; },
    _A: A, _bd: () => bd(), _tap: (e) => (A.tap ? (A.tap.hit(e), true) : false), _fast: (k) => { A.fast = k; }, _play: (id) => play(id), _scene: scene, _visit: visit, _meet: meet, _nbMenu: nbMenu, _invite: invite, _sleepover: sleepover, _sibling: sibling, _migrate: migrate, _moveOffer: moveOffer, _checkGrow: checkGrow, _mailTick: mailTick, _nbs: nbs, _need: need,
  };
})();
