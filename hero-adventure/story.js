/* 이야기 모험 · 영어 이야기 · 수학 탐험 · 역사 탐험 · 세계 여행 — 화(chapter)마다 장면(step)을 차례로 이어 간다. AI 가 쓴 이야기도 이 모양으로 넣으면 된다.
   step 종류
     cut     : 그림 장면 + 대사. art 는 assets/ep1 의 그림 이름, scene 은 그림이 없을 때 쓰는 game.js 의 STAGES 이름.
               lines 는 [말하는 이, 대사]. {name} 은 주인공 이름, {pal} 은 아이가 고른 단짝 이름.
               그림에 단짝이 나오면 단짝마다 '<art>_<단짝>' 그림을 따로 둔다 (없으면 art 그대로).
               2화부터는 아이 얼굴을 새로 그리지 않는다: bg(주인공이 없는 배경, assets/story) 위에 actors 를 세운다.
               actors 는 [누구, 가로 %, 발 높이 %, 키 %, 움직임]. 누구 = hero · pal · 그림 이름, 움직임 = shiver · hop · float · pop(짠 하고 나타남) · dive(포탈로 빨려 듦).
               art 와 bg 가 함께 있으면(1화): 그 캐릭터의 완성 그림(art)이 있으면 그것을, 없으면 bg 위에 actors 를 세운다.
               사진 캐릭터에게 새로 그려 주는 완성 그림은 핵심 두 장면(cut_wake1 · cut_rabbit_happy)뿐이다 — 나머지는 합성이라 그림 값이 들지 않는다.
               swap 은 [몇째 대사부터, bg, actors] — 그 대사부터 합성 장면을 바꾼다. lull 은 마지막 대사에서 화면이 스르르 어두워진다.
               fly 가 있으면 bg 는 지도이고, 비행기가 from 에서 to 로(자리는 %) 날아간다. toName 은 닿는 나라 이름.
     explore : 지도(maps.js)를 상하좌우로 걸어 다니며 target 을 찾아가면 다음으로.
               map·at 은 시작하는 지도와 자리, show 는 이 장면에만 나타나는 것, follow 는 따라오는 친구,
               talk 는 이 장면에서 친구가 하는 말, intro 는 [말하는 이, 첫 안내].
     write   : 낱말을 따라 써서 물건을 얻는다 (가방·약·밴드…). who 는 첫 안내를 말하는 이(없으면 단짝).
               en: true 면 영어 낱말(word)을 쓰고 ko 가 그 뜻이다.
               got 이 있으면 물건을 가방에 넣지 않고 그 말로 마무리한다 (사진 찍기처럼 물건을 얻는 것이 아닐 때).
     care    : 치료 미니게임. tools 를 차례로 상처에 끌어다 놓는다.
     use     : 얻은 물건을 차례로 끌어다 쓴다 (불 피우기·상자 열기…). art 는 가운데 놓이는 그림, tool 의 to 는 쓰고 난 뒤의 그림.
               art·to 에 hero·pal 을 쓰면 주인공·단짝이 선다 (먹여 주기).
               안내(hint)는 해설이, 대답(done)은 who(없으면 해설)가 말한다.
     math    : 셈 문제. op 는 + - × ÷. × 는 a 개씩 b 묶음, ÷ 는 a 개를 b 칸에 똑같이 나눈다. ask 는 문제, done 은 맞혔을 때 하는 말.
     end     : 마무리 보상.
   말하는 이: narr(해설), hero(주인공), pal(아이가 고른 단짝), { npc, art, voice } 꼴의 친구, 그 밖에는 step 의 npc.
   목소리: 화면 글에는 아이 이름이 나오지만 녹음은 이름 자리를 '친구'로 읽는다 (이름마다 다시 녹음하지 않으려고).
           그래서 {name} 이 든 글에는 '친구'라는 말을 되도록 따로 쓰지 않는다. 단짝의 말은 단짝 다섯마다 따로 녹음한다. */
(function () {
  // 이야기 모험을 처음 할 때 아이가 고르는 단짝 친구 (StoryAI 의 마스코트). intro 는 고를 때 하는 자기소개.
  window.PALS = {
    byeol: { name: '별이', kind: '유니콘', intro: '안녕! 나는 유니콘 <b>별이</b>야. 반짝이는 뿔로 어두운 길도 환하게 밝혀 줄게. 무서울 땐 내가 용기를 줄게!' },
    buri: { name: '부리', kind: '아기 드래곤', intro: '아, 안녕! 나는 아기 드래곤 <b>부리</b>야. 겁은 조금 많지만, 친구를 지킬 때는 누구보다 용감해져!' },
    kkamnyang: { name: '부기', kind: '아기 부엉이', intro: '부엉부엉! 나는 아기 부엉이 <b>부기</b>야. 아는 게 아주 많아서, 모르는 건 뭐든지 알려 줄게!' },
    pado: { name: '파도', kind: '아기 돌고래', intro: '안녕, 안녕! 나는 아기 돌고래 <b>파도</b>야. 언제나 신나게 앞장서서 길을 알려 줄게!' },
    choco: { name: '초코', kind: '아기 원숭이', intro: '헤헤, 나는 아기 원숭이 <b>초코</b>야. 장난도 좋아하고, 숨은 길도 맛있는 것도 잘 찾아!' },
  };
  const RABBIT = { npc: '아기 토끼', icon: '🐇', art: 'npc_rabbit', voice: 'rabbit' };
  const TURTLE = { npc: '거북이 할머니', icon: '🐢', art: 'npc_turtle', voice: 'turtle' };
  const HEN = { npc: '꼬꼬닭', icon: '🐔', art: 'npc_hen', voice: 'hen' };
  const TIGER = { npc: '아기 호랑이', icon: '🐯', art: 'npc_tiger', voice: 'tiger' };
  const SQ = { npc: '다람쥐', icon: '🐿️', art: 'npc_squirrel', voice: 'squirrel' };
  const EGG = { npc: '알 속 아기', icon: '🥚', art: 'npc_egg_cold', voice: 'rabbit' };
  const BABY = { npc: '아기 용', icon: '🐲', art: 'npc_babydragon', voice: 'squirrel' };
  const TRICERA = { npc: '세뿔 할아버지', icon: '🦕', art: 'npc_tricera', voice: 'dog' };
  const PTERA = { npc: '아기 익룡', icon: '🦅', art: 'npc_ptera', voice: 'squirrel' };
  const OCTO = { npc: '꼬마 문어', icon: '🐙', art: 'npc_octo', voice: 'rabbit' };
  const WHALE = { npc: '아기 고래', icon: '🐳', art: 'npc_whale', voice: 'squirrel' };
  const CLAM = { npc: '조개 할머니', icon: '🦪', art: 'npc_clam_open', voice: 'turtle' };
  const CRAB = { npc: '꽃게', icon: '🦀', art: 'npc_crab', voice: 'dog' };
  const SEAHORSE = { npc: '해마', icon: '🐠', art: 'npc_seahorse', voice: 'squirrel' };
  const KING = { npc: '원숭이 임금님', icon: '🐵', art: 'npc_mking', voice: 'tiger' };
  const PARROT = { npc: '앵무새', icon: '🦜', art: 'npc_parrot', voice: 'hen' };
  const ELE = { npc: '코끼리 아저씨', icon: '🐘', art: 'npc_elephant', voice: 'dog' };
  const STAR = { npc: '아기 별', icon: '🌟', art: 'npc_star', voice: 'rabbit' };
  const MOON = { npc: '달토끼', icon: '🐇', art: 'npc_moonrabbit', voice: 'turtle' };
  const SHEEP = { npc: '구름 양', icon: '🐑', art: 'npc_cloudsheep', voice: 'rabbit' };
  const HOG = { npc: '고슴도치', icon: '🦔', art: 'npc_hedgehog', voice: 'squirrel' };
  // 글 속 그림 글자(이모지) 대신 보여 줄 그림 (assets/story)
  window.STORY_EM = { '🪵': 'item_wood', '🪨': 'item_stone', '🔥': 'item_fire', '🍞': 'item_bread', '📯': 'item_horn', '🌸': 'item_flower', '🍎': 'item_apple',
    '🗝️': 'item_key', '👑': 'item_crown', '🪜': 'item_ladder', '🌈': 'item_rainbow', '🌟': 'item_stars' };
  // 그림 장면에 세우는 인물: [누구, 가로 %, 발 높이 %, 키 %, 움직임]
  const ME = ['hero', 30, 77, 42], PAL = ['pal', 13, 60, 22];
  const ROOM = [['hero', 44, 82, 46], ['pal', 62, 56, 22]]; // 방: 포탈이 오른쪽에 있다
  const guest = (art, h = 30) => ROOM.concat([[art, 24, 82, h]]);
  const A = (art, h = 40, x = 68, y = 77, fx) => [art, x, y, h, fx];
  const HOME = '포탈을 지나자, 어느새 {name}의 방이었어요.', GOOD_DAY = '오늘도 참 멋진 하루였어요.';
  window.STORY = [
    {
      id: 's1', step: 1, name: '토끼를 구해라!', focus: '가방 · 약 · 밴드 쓰기', theme: 'forest', guide: 'byeol', free: true, icon: '🐰',
      reward: { item: '🐰', label: '토끼 친구', stars: 20 },
      steps: [
        { type: 'cut', art: 'cut_wake1', scene: 'room-morning', bg: 'bg_room', actors: [['hero', 40, 82, 46]], lines: [
          ['narr', '따르릉! 따르릉! 아침이 밝았어요.'],
        ] },
        { type: 'cut', art: 'cut_wake2', scene: 'room-morning', bg: 'bg_room', actors: [['hero', 40, 82, 46, 'hop']], lines: [
          ['narr', '{name}가 기지개를 쭉 켜며 일어났어요.'],
          ['hero', '음~ 잘 잤다! 오늘은 무슨 일이 생길까?'],
        ] },
        { type: 'cut', art: 'cut_dress', scene: 'room-ready', bg: 'bg_room', actors: [['hero', 50, 80, 50, 'pop']], lines: [
          ['narr', '{name}는 멋진 변신 옷으로 갈아입었어요.'],
          ['hero', '짜잔! 변신, 준비 끝!'],
        ] },
        { type: 'explore', map: 'room', at: [300, 570], goal: '장난감 상자까지 걸어가기', icon: '🧸', target: 'toybox',
          intro: ['narr', '화면을 누르면 {name}가 걸어가요. 반짝이는 <b>장난감 상자</b>까지 가 볼까요?'] },
        { type: 'cut', art: 'cut_portal', scene: 'room-portal', bg: 'bg_room_portal', actors: ROOM, lines: [
          ['narr', '그때, 방 한쪽에서 반짝반짝 빛이 났어요!'],
          ['pal', '짜잔! {name}야, 나야 나, {pal}! 이건 옛날 세계로 가는 포탈이야.'],
          ['pal', '옛날 세계에서 누가 도움을 기다리고 있대. 같이 가 볼래?'],
        ], choice: '응, 가자!' },
        { type: 'explore', map: 'room', goal: '포탈 안으로 들어가기', icon: '🌀', target: 'room_portal', show: { room_portal: true }, follow: ['pal'],
          intro: ['pal', '좋아! 저기 빙글빙글 도는 <b>포탈</b> 안으로 쏙 들어가자!'] },
        { type: 'cut', art: 'cut_jump', scene: 'room-portal', bg: 'bg_room_portal', actors: [['hero', 50, 80, 42, 'dive'], ['pal', 62, 58, 22, 'dive']], lines: [
          ['narr', '슈우웅~! {name}와 {pal}는 빛나는 포탈 속으로 날아갔어요.'],
        ] },
        { type: 'explore', map: 'village', at: [330, 830], goal: '숲속에서 나는 소리 찾기', icon: '👂', target: 'bush', follow: ['pal'],
          intro: ['pal', '여기가 옛날 세계 마을이야! 숲속에서 우는 소리가 들려. <b>오른쪽 숲</b>으로 가 보자!'] },
        { type: 'cut', art: 'cut_rabbit_hurt', scene: 'rabbit-hurt', npc: RABBIT, bg: 'bg_forest', actors: [ME, PAL, A('npc_rabbit_hurt', 24, 64, 80, 'shiver')], lines: [
          ['narr', '수풀 속에 아기 토끼가 웅크리고 있었어요.'],
          ['npc', '아야… 뛰다가 넘어져서 다리를 다쳤어. 너무 아파.'],
          ['hero', '저런! 내가 꼭 고쳐 줄게!'],
          ['pal', '다친 다리에는 <b>약</b>을 바르고 <b>밴드</b>를 붙이면 돼. 먼저 물건을 담을 <b>가방</b>을 만들자!'],
        ] },
        { type: 'write', word: '가방', item: '🎒', npc: 'pal', line: '글자를 써서 <b>가방</b>을 만들어 보자!' },
        { type: 'explore', map: 'forest', at: [1790, 700], goal: '마을 약방 할머니 찾아가기', icon: '🐢', target: 'turtle', show: { rabbit: 'hurt' }, follow: ['pal'],
          intro: ['pal', '가방이 생겼어! 마을 <b>약방</b>에 거북이 할머니가 계셔. 마을로 돌아가자!'] },
        { type: 'cut', art: 'cut_pharmacy', scene: 'pharmacy', npc: TURTLE, bg: 'bg_pharmacy', actors: [ME, PAL, A('npc_turtle', 44, 66, 80)], lines: [
          ['npc', '아이고, 토끼가 다쳤다고? 약이랑 밴드를 주마.'],
          ['npc', '그런데 여기서는 이름을 정확하게 써야 물건이 나타난단다. 한번 써 보렴!'],
        ] },
        { type: 'write', word: '약', item: '🧴', npc: '거북이 할머니', who: TURTLE, line: '<b>약</b>을 써 보렴! 상처에 바르는 약이란다.' },
        { type: 'write', word: '밴드', item: '🩹', npc: '거북이 할머니', who: TURTLE, line: '이번엔 <b>밴드</b>! 상처를 덮어 주는 밴드란다.' },
        { type: 'explore', map: 'village', at: [1400, 760], goal: '아기 토끼에게 돌아가기', icon: '🐇', target: 'rabbit', show: { rabbit: 'hurt' }, follow: ['pal'],
          talk: { turtle: '조심해서 잘 치료해 주렴!' },
          intro: ['pal', '약이랑 밴드를 다 얻었어! 숲속 아기 토끼에게 서둘러 가자!'] },
        { type: 'care', npc: RABBIT, tools: [
          { item: '🧴', name: '약', hint: '<b>약</b>을 상처에 쓱쓱 발라 주자! 약을 끌어다 상처에 놓아 봐.', done: '시원해… 덜 아파!' },
          { item: '🩹', name: '밴드', hint: '이제 <b>밴드</b>를 붙이자! 밴드를 상처 위로 끌어다 놓아 봐.', done: '와, 하나도 안 아파!' },
        ] },
        { type: 'cut', art: 'cut_rabbit_happy', scene: 'rabbit-happy', npc: RABBIT, bg: 'bg_forest', actors: [ME, PAL, A('npc_rabbit', 26, 54, 78, 'hop')], lines: [
          ['npc', '다 나았어! 고마워, {name}야!'],
          ['npc', '나 {name}네 집에 놀러 가 보고 싶어!'],
          ['hero', '좋아! 같이 가자!'],
          ['pal', '마을에 있는 <b>포탈</b>로 가면 집이야!'],
        ] },
        { type: 'explore', map: 'forest', at: [1770, 700], goal: '토끼와 함께 마을 포탈로 가기', icon: '🌀', target: 'village_portal', follow: ['pal', 'rabbit'],
          talk: { turtle: '토끼를 잘 부탁한다!' },
          intro: ['pal', '아기 토끼가 깡충깡충 따라와! 마을 왼쪽 끝 <b>포탈</b>까지 같이 가자.'] },
        { type: 'cut', art: 'cut_night', scene: 'room-night', npc: RABBIT, bg: 'bg_room', actors: [['hero', 44, 82, 46], ['npc_rabbit', 60, 82, 24, 'hop']], lull: true,
          swap: [2, 'bg_room_night', [['hero', 44, 82, 46], ['npc_rabbit', 60, 82, 24], ['prop_item_bag', 30, 34, 13, 'float'], ['prop_item_medicine', 44, 26, 12, 'float'], ['prop_item_bandage', 58, 34, 11, 'float']]], lines: [
          ['narr', '포탈을 지나자, 어느새 {name}의 방이었어요.'],
          ['npc', '여기가 {name}네 집이구나! 포근해~'],
          ['narr', '밤이 되자, {name}는 토끼와 함께한 하루를 떠올렸어요.'],
          ['narr', '가방을 만들고, 약을 바르고, 밴드를 붙여 주었던 일…'],
          ['narr', '{name}는 미소를 지으며 스르르 잠이 들었어요. 쿨쿨…'],
        ] },
        { type: 'end' },
      ],
    },
    {
      id: 's2', step: 2, name: '아기 용의 알', focus: '장작 · 돌 · 불 쓰기', theme: 'dino', guide: 'buri', icon: '🥚',
      reward: { item: '🐲', label: '아기 용 친구', stars: 20 },
      steps: [
        { type: 'cut', bg: 'bg_room_portal', actors: ROOM, lines: [
          ['narr', '다음 날 아침, {name}의 방에 포탈이 다시 반짝였어요.'],
          ['pal', '{name}야, 큰일이야! 공룡 골짜기에서 누가 덜덜 떨고 있대!'],
          ['hero', '덜덜 떤다고? 얼른 가 보자!'],
        ] },
        { type: 'cut', bg: 'bg_dino_valley', actors: [ME, PAL], lines: [
          ['narr', '슈우웅~! 포탈을 지나자 커다란 고사리가 가득한 공룡 골짜기가 나타났어요.'],
        ] },
        { type: 'explore', map: 'dino', goal: '골짜기 끝 둥지 찾아가기', icon: '🥚', target: 'egg', show: { egg: 'cold' }, follow: ['pal'],
          intro: ['pal', '여기가 공룡 골짜기야! 길을 따라 골짜기 끝 <b>둥지</b>까지 가 보자!'] },
        { type: 'cut', bg: 'bg_dino_nest', actors: [ME, PAL, A('npc_egg_cold', 34, 68, 76, 'shiver')], lines: [
          ['narr', '둥지 안에 커다란 알이 하나 있었어요. 알이 덜덜덜 떨고 있었어요.'],
          [EGG, '으으… 추워… 너무 추워…'],
          ['hero', '알이 추운가 봐! 따뜻하게 해 주자!'],
          ['pal', '저기 세뿔 할아버지가 계셔. 어떻게 하면 되는지 여쭤보자!'],
        ] },
        { type: 'explore', map: 'dino', goal: '세뿔 할아버지 찾아가기', icon: '🦕', target: 'tricera', show: { egg: 'cold' }, follow: ['pal'],
          intro: ['narr', '길가에 계신 <b>세뿔 할아버지</b>를 찾아가요.'] },
        { type: 'cut', bg: 'bg_dino_valley', actors: [ME, A('npc_tricera', 46, 68, 79)], lines: [
          [TRICERA, '허허, 용의 알이 춥다고? 그럼 모닥불을 피워야지.'],
          [TRICERA, '장작을 쌓고, 돌을 탁탁 부딪치면 불이 붙는단다. 이름을 또박또박 써 보렴!'],
        ] },
        { type: 'write', word: '장작', item: '🪵', npc: '세뿔 할아버지', who: TRICERA, line: '<b>장작</b>을 써 보렴! 불을 피울 나무란다.' },
        { type: 'write', word: '돌', item: '🪨', npc: '세뿔 할아버지', who: TRICERA, line: '이번엔 <b>돌</b>! 탁탁 부딪칠 돌이란다.' },
        { type: 'explore', map: 'dino', goal: '알이 있는 둥지로 돌아가기', icon: '🥚', target: 'egg', show: { egg: 'cold' }, follow: ['pal'],
          talk: { tricera: '어서 가서 불을 피워 주렴!' },
          intro: ['pal', '장작이랑 돌을 얻었어! 알이 있는 둥지로 돌아가자!'] },
        { type: 'write', word: '불', item: '🔥', npc: 'pal', line: '둥지 옆에 모닥불을 피우자! <b>불</b>을 써 봐!' },
        { type: 'use', title: '🔥 모닥불 피우기', bg: 'bg_dino_nest', art: 'prop_fire_0', tools: [
          { item: '🪵', name: '장작', hint: '<b>장작</b>을 끌어다 돌 가운데에 쌓아요.', done: '장작을 차곡차곡 쌓았어요!', to: 'prop_fire_1' },
          { item: '🪨', name: '돌', hint: '이번엔 <b>돌</b>을 끌어다 탁탁 부딪쳐요.', done: '탁탁! 불꽃이 튀었어요!' },
          { item: '🔥', name: '불', hint: '마지막으로 <b>불</b>을 장작에 옮겨요.', done: '활활! 모닥불이 타올랐어요!', to: 'prop_fire_2' },
        ] },
        { type: 'cut', bg: 'bg_dino_nest', actors: [ME, A('prop_fire_2', 28, 50, 80), A('npc_egg', 34, 70, 76, 'hop')], lines: [
          ['narr', '모닥불이 따뜻하게 타오르자, 알이 흔들흔들 움직였어요.'],
          ['narr', '쩍, 쩌억! 알에 금이 가기 시작했어요.'],
        ] },
        { type: 'cut', bg: 'bg_dino_nest', actors: [ME, PAL, A('prop_fire_2', 28, 50, 80), A('npc_babydragon', 32, 70, 77, 'hop')], lines: [
          [BABY, '뿌우! 따뜻해! 나를 깨워 줘서 고마워, {name}야!'],
          ['hero', '우와, 아기 용이다! 반가워!'],
          [BABY, '나도 {name}네 집에 가 보고 싶어. 뿌우!'],
          ['pal', '좋아! 골짜기 입구에 있는 <b>포탈</b>로 같이 가자!'],
        ] },
        { type: 'explore', map: 'dino', goal: '아기 용과 함께 포탈로 가기', icon: '🌀', target: 'dino_portal', show: { fire: true }, follow: ['pal', 'babydragon'],
          talk: { tricera: '허허, 아기 용을 잘 부탁한다!' },
          intro: ['narr', '아기 용이 뒤뚱뒤뚱 따라와요. 골짜기 입구 <b>포탈</b>까지 같이 가요.'] },
        { type: 'cut', bg: 'bg_room_portal', actors: guest('npc_babydragon'), lines: [
          ['narr', HOME],
          [BABY, '여기가 {name}네 집이구나! 따뜻하고 좋아. 뿌우!'],
          ['narr', '{name}는 장작을 쌓고, 돌을 부딪쳐 불을 피웠던 일을 떠올렸어요.'],
          ['narr', GOOD_DAY],
        ] },
        { type: 'end' },
      ],
    },
    {
      id: 's3', step: 3, name: '바닷속 진주 찾기', focus: '빵 · 뿔 · 꽃 쓰기', theme: 'sea', guide: 'pado', icon: '🦪',
      reward: { item: '🐙', label: '꼬마 문어 친구', stars: 20 },
      steps: [
        { type: 'cut', bg: 'bg_room_portal', actors: ROOM, lines: [
          ['narr', '오늘은 포탈에서 뽀글뽀글 물방울 소리가 났어요.'],
          ['pal', '{name}야, 이번에는 바닷속이야! 누가 엉엉 울고 있대.'],
          ['hero', '바닷속이라고? 신난다! 어서 가자!'],
        ] },
        { type: 'cut', bg: 'bg_sea_reef', actors: [ME, PAL], lines: [
          ['narr', '풍덩! 포탈을 지나자 알록달록한 산호가 가득한 바닷속이었어요.'],
          ['narr', '신기하게도 물속에서 숨도 쉬고 말도 할 수 있었어요.'],
        ] },
        { type: 'explore', map: 'sea', goal: '우는 친구 찾기', icon: '👂', target: 'octo', show: { octo: 'sad', whale: 'hungry', clam: true }, follow: ['pal'],
          intro: ['pal', '우와, 바닷속이다! 모래 길을 따라가서 <b>우는 친구</b>를 찾아보자!'] },
        { type: 'cut', bg: 'bg_sea_reef', actors: [ME, PAL, A('npc_octo_sad', 30)], lines: [
          [OCTO, '훌쩍… 엄마 생일 선물로 진주를 드리고 싶은데…'],
          [OCTO, '진주는 조개 할머니한테 있어. 그런데 가는 길을 아기 고래가 막고 있어.'],
          ['hero', '걱정 마! 우리가 같이 가 줄게!'],
        ] },
        { type: 'explore', map: 'sea', goal: '길을 막은 아기 고래에게 가기', icon: '🐳', target: 'whale', show: { whale: 'hungry', clam: true }, follow: ['pal', 'octo'],
          intro: ['narr', '꼬마 문어가 따라와요. 길을 막고 있는 <b>아기 고래</b>에게 가 봐요.'] },
        { type: 'cut', bg: 'bg_sea_reef', actors: [ME, PAL, A('npc_whale_hungry', 44, 70, 79)], lines: [
          [WHALE, '으앙… 배고파… 배가 너무 고파서 움직일 수가 없어…'],
          ['pal', '배가 고프구나! 폭신폭신한 <b>빵</b>을 만들어 주자!'],
        ] },
        { type: 'write', word: '빵', item: '🍞', npc: 'pal', line: '글자를 써서 <b>빵</b>을 만들어 보자!' },
        { type: 'cut', bg: 'bg_sea_reef', actors: [ME, A('npc_whale', 44, 70, 79, 'hop')], lines: [
          [WHALE, '냠냠! 정말 맛있어! 고마워!'],
          [WHALE, '조개 할머니는 깊이 잠드셨어. 소라 <b>뿔</b>을 뿌우 불어야 깨어나셔!'],
        ] },
        { type: 'write', word: '뿔', item: '📯', npc: '아기 고래', who: WHALE, line: '<b>뿔</b>을 써 봐! 뿌우 하고 부는 소라 뿔이야.' },
        { type: 'explore', map: 'sea', goal: '조개 할머니 찾아가기', icon: '🦪', target: 'clam', show: { whale: true, clam: true }, follow: ['pal', 'octo'],
          talk: { whale: '잘 다녀와! 뿌우~' },
          intro: ['pal', '뿔을 얻었어! 길 끝에 계신 <b>조개 할머니</b>께 가자!'] },
        { type: 'cut', bg: 'bg_sea_cave', actors: [['hero', 16, 80, 40], ['npc_octo', 31, 78, 22], ['pal', 86, 52, 20], A('npc_clam', 36, 52, 70)], lines: [
          ['narr', '조개 할머니는 입을 꼭 다물고 쿨쿨 자고 있었어요.'],
          [OCTO, '할머니, 할머니! 일어나 보세요!'],
          ['narr', '하지만 할머니는 꿈쩍도 하지 않았어요.'],
          ['pal', '할머니는 꽃을 아주 좋아하신대. 뿔로 깨우고 <b>꽃</b>을 선물하자!'],
        ] },
        { type: 'write', word: '꽃', item: '🌸', npc: 'pal', line: '할머니께 드릴 <b>꽃</b>을 써 보자!' },
        { type: 'use', title: '🐚 조개 할머니 깨우기', bg: 'bg_sea_cave', art: 'npc_clam', who: CLAM, tools: [
          { item: '📯', name: '뿔', hint: '<b>뿔</b>을 할머니 앞으로 끌어다 뿌우 불어요.', done: '아이고, 깜짝이야! 누가 나를 깨웠누?', to: 'npc_clam_open' },
          { item: '🌸', name: '꽃', hint: '이번엔 <b>꽃</b>을 할머니께 드려요.', done: '어머나, 예쁜 꽃이구나! 고맙다, 얘들아.' },
        ] },
        { type: 'cut', bg: 'bg_sea_cave', actors: [['hero', 16, 80, 40], ['npc_octo', 31, 78, 22, 'hop'], ['pal', 86, 52, 20], A('npc_clam_open', 36, 52, 70)], lines: [
          [CLAM, '꽃을 받았으니 나도 선물을 주마. 반짝반짝 진주란다.'],
          [OCTO, '우와, 진주다! 엄마가 정말 좋아하실 거야. 고마워, {name}야!'],
          [OCTO, '나도 {name}네 집에 놀러 가고 싶어!'],
          ['hero', '좋아! 같이 가자!'],
        ] },
        { type: 'explore', map: 'sea', goal: '꼬마 문어와 함께 포탈로 가기', icon: '🌀', target: 'sea_portal', show: { whale: true, clam: 'open' }, follow: ['pal', 'octo'],
          talk: { whale: '또 놀러 와! 뿌우~', clam: '진주를 잘 전해 주렴.' },
          intro: ['narr', '꼬마 문어와 함께 길 처음에 있는 <b>포탈</b>로 돌아가요.'] },
        { type: 'cut', bg: 'bg_room_portal', actors: guest('npc_octo', 26), lines: [
          ['narr', HOME],
          [OCTO, '여기가 {name}네 집이구나! 물 밖도 재미있어!'],
          ['narr', '{name}는 빵을 나누고, 뿔을 불고, 꽃을 선물했던 일을 떠올렸어요.'],
          ['narr', GOOD_DAY],
        ] },
        { type: 'end' },
      ],
    },
    {
      id: 's4', step: 4, name: '원숭이 임금님의 왕관', focus: '사과 · 열쇠 · 왕관 쓰기', theme: 'jungle', guide: 'choco', icon: '👑',
      reward: { item: '🍌', label: '황금 바나나', stars: 20 },
      steps: [
        { type: 'cut', bg: 'bg_room_portal', actors: ROOM, lines: [
          ['narr', '오늘은 포탈에서 쿵쿵 북소리가 들려왔어요.'],
          ['pal', '{name}야, 정글 마을 임금님이 엉엉 울고 계신대!'],
          ['hero', '임금님이 운다고? 얼른 가 보자!'],
        ] },
        { type: 'cut', bg: 'bg_jungle_village', actors: [ME, PAL], lines: [
          ['narr', '포탈을 지나자 커다란 나무와 덩굴이 가득한 정글이 나타났어요.'],
        ] },
        { type: 'explore', map: 'jungle', goal: '원숭이 임금님 찾아가기', icon: '🐵', target: 'mking', show: { mking: 'sad' }, follow: ['pal'],
          intro: ['pal', '여기는 정글이야! 길 끝에 계신 <b>원숭이 임금님</b>을 찾아가자!'] },
        { type: 'cut', bg: 'bg_jungle_village', actors: [ME, PAL, A('npc_mking_sad', 44, 70, 79)], lines: [
          [KING, '으앙! 내 왕관! 왕관이 보물 상자에 갇혀 버렸어!'],
          [KING, '상자를 열 열쇠도 잃어버렸단 말이야. 엉엉!'],
          ['hero', '울지 마세요, 임금님! 제가 찾아 드릴게요!'],
          ['pal', '앵무새는 정글 일을 뭐든지 알아. <b>앵무새</b>한테 물어보자!'],
        ] },
        { type: 'explore', map: 'jungle', goal: '앵무새 찾아가기', icon: '🦜', target: 'parrot', show: { mking: 'sad', bigchest: true }, follow: ['pal'],
          intro: ['narr', '나무 그루터기에 앉은 <b>앵무새</b>를 찾아가요.'] },
        { type: 'cut', bg: 'bg_jungle_fall', actors: [ME, A('npc_parrot', 34, 70, 78)], lines: [
          [PARROT, '꽥꽥! 열쇠? 알지, 알지! 그런데 배가 고파서 생각이 안 나!'],
          [PARROT, '빨간 <b>사과</b> 하나만 주면 알려 줄게. 꽥!'],
        ] },
        { type: 'write', word: '사과', item: '🍎', npc: '앵무새', who: PARROT, line: '<b>사과</b>를 써 봐! 아삭아삭 빨간 사과!' },
        { type: 'cut', bg: 'bg_jungle_fall', actors: [ME, A('npc_parrot', 34, 70, 78, 'hop')], lines: [
          [PARROT, '아삭아삭! 맛있다! 약속대로 알려 줄게.'],
          [PARROT, '열쇠는 이름을 또박또박 쓰면 짠 하고 나타나. 꽥꽥!'],
        ] },
        { type: 'write', word: '열쇠', item: '🗝️', npc: '앵무새', who: PARROT, line: '<b>열쇠</b>를 써 봐! 상자를 여는 황금 열쇠!' },
        { type: 'explore', map: 'jungle', goal: '보물 상자 찾아가기', icon: '🗝️', target: 'bigchest', show: { mking: 'sad', bigchest: true }, follow: ['pal'],
          talk: { parrot: '꽥! 보물 상자는 아래쪽 풀밭에 있어!' },
          intro: ['pal', '열쇠를 얻었어! 아래쪽 풀밭에 있는 <b>보물 상자</b>로 가자!'] },
        { type: 'use', title: '🗝️ 보물 상자 열기', bg: 'bg_jungle_fall', art: 'prop_bigchest', tools: [
          { item: '🗝️', name: '열쇠', hint: '<b>열쇠</b>를 끌어다 상자 자물쇠에 꽂아요.', done: '철컥! 상자가 활짝 열렸어요!', to: 'prop_bigchest_open' },
        ] },
        { type: 'cut', bg: 'bg_jungle_fall', actors: [ME, PAL, A('prop_bigchest_open', 36, 68, 80)], lines: [
          ['narr', '상자 안에서 반짝반짝 빛이 났어요. 왕관이 잠들어 있었어요.'],
          ['pal', '이름을 불러 줘야 왕관이 깨어난대. <b>왕관</b>을 써 보자!'],
        ] },
        { type: 'write', word: '왕관', item: '👑', npc: 'pal', line: '글자를 써서 <b>왕관</b>을 깨워 보자!' },
        { type: 'explore', map: 'jungle', goal: '임금님께 왕관 가져다드리기', icon: '👑', target: 'mking', show: { mking: 'sad', bigchest_open: true }, follow: ['pal'],
          talk: { parrot: '꽥꽥! 임금님이 기다리셔!' },
          intro: ['narr', '왕관을 들고 <b>원숭이 임금님</b>께 돌아가요.'] },
        { type: 'use', title: '👑 왕관 씌워 드리기', bg: 'bg_jungle_village', art: 'npc_mking_sad', who: KING, tools: [
          { item: '👑', name: '왕관', hint: '<b>왕관</b>을 끌어다 임금님 머리에 씌워 드려요.', done: '우와! 내 왕관이다! 만세, 만세!', to: 'npc_mking' },
        ] },
        { type: 'cut', bg: 'bg_jungle_village', actors: [ME, PAL, A('npc_mking', 44, 70, 79, 'hop')], lines: [
          [KING, '고맙다, {name}! 너는 정글에서 가장 용감하구나!'],
          [KING, '선물로 황금 바나나를 주마. 정글에 또 놀러 오너라!'],
          ['hero', '고맙습니다, 임금님!'],
          ['pal', '이제 길 처음에 있는 <b>포탈</b>로 돌아가자!'],
        ] },
        { type: 'explore', map: 'jungle', goal: '포탈로 돌아가기', icon: '🌀', target: 'jungle_portal', show: { mking: true, bigchest_open: true }, follow: ['pal'],
          talk: { mking: '또 놀러 오너라! 우끼끼!', parrot: '꽥꽥! 잘 가, 잘 가!' },
          intro: ['narr', '황금 바나나를 들고 <b>포탈</b>로 돌아가요.'] },
        { type: 'cut', bg: 'bg_room_portal', actors: ROOM, lines: [
          ['narr', HOME],
          ['narr', '{name}는 사과를 나누고, 열쇠로 상자를 열고, 왕관을 찾아 드렸던 일을 떠올렸어요.'],
          ['narr', GOOD_DAY],
        ] },
        { type: 'end' },
      ],
    },
    {
      id: 's5', step: 5, name: '별을 잃어버린 밤', focus: '사다리 · 무지개 · 별 쓰기', theme: 'night', guide: 'byeol', icon: '⭐',
      reward: { item: '🌟', label: '아기 별 친구', stars: 20 },
      steps: [
        { type: 'cut', bg: 'bg_room_portal', actors: ROOM, lines: [
          ['narr', '깜깜한 밤, 포탈이 은은하게 반짝였어요.'],
          ['pal', '{name}야, 별빛 언덕에 아기 별이 떨어졌대!'],
          ['hero', '아기 별이? 어서 도와주러 가자!'],
        ] },
        { type: 'cut', bg: 'bg_night_hill', actors: [ME, PAL], lines: [
          ['narr', '포탈을 지나자 별이 가득한 밤하늘 아래, 별빛 언덕이 나타났어요.'],
        ] },
        { type: 'explore', map: 'night', goal: '떨어진 아기 별 찾기', icon: '🌟', target: 'star', show: { star: 'sad' }, follow: ['pal'],
          intro: ['pal', '여기는 별빛 언덕이야! 빛나는 돌길을 따라 <b>아기 별</b>을 찾아보자!'] },
        { type: 'cut', bg: 'bg_night_hill', actors: [ME, PAL, A('npc_star_sad', 26, 68, 74)], lines: [
          [STAR, '훌쩍훌쩍… 졸다가 하늘에서 뚝 떨어졌어.'],
          [STAR, '엄마 별자리로 돌아가고 싶어… 하늘이 너무 높아.'],
          ['hero', '걱정 마! 내가 하늘까지 데려다줄게!'],
          ['pal', '달토끼는 하늘 가는 길을 알아. <b>달토끼</b>를 찾아가자!'],
        ] },
        { type: 'explore', map: 'night', goal: '달토끼 찾아가기', icon: '🐇', target: 'moonrabbit', follow: ['pal', 'star'],
          intro: ['narr', '아기 별이 동동 따라와요. 길가에 있는 <b>달토끼</b>를 찾아가요.'] },
        { type: 'cut', bg: 'bg_night_hill', actors: [ME, A('npc_star', 22, 14, 62, 'float'), A('npc_moonrabbit', 42, 70, 78)], lines: [
          [MOON, '하늘로 가려면 먼저 구름까지 올라가야 한단다.'],
          [MOON, '긴 <b>사다리</b>가 있으면 되지. 이름을 또박또박 써 보렴!'],
        ] },
        { type: 'write', word: '사다리', item: '🪜', npc: '달토끼', who: MOON, line: '<b>사다리</b>를 써 보렴! 구름까지 닿는 긴 사다리란다.' },
        { type: 'explore', map: 'night', goal: '언덕 꼭대기 사다리로 가기', icon: '🪜', target: 'ladder', show: { ladder: true }, follow: ['pal', 'star'],
          talk: { moonrabbit: '사다리는 언덕 꼭대기에 세워 두었단다.' },
          intro: ['pal', '사다리가 생겼어! 언덕 꼭대기에 선 <b>사다리</b>로 가자!'] },
        { type: 'cut', bg: 'bg_night_cloud', actors: [ME, PAL, A('npc_star_sad', 26, 66, 72)], lines: [
          ['narr', '영차, 영차! 사다리를 타고 폭신폭신한 구름 위에 올라왔어요.'],
          [STAR, '와, 엄마 별자리가 보여! 그런데 저기까지는 길이 없어…'],
          ['pal', '구름과 하늘을 잇는 <b>무지개</b> 다리를 놓자!'],
        ] },
        { type: 'write', word: '무지개', item: '🌈', npc: 'pal', line: '글자를 써서 <b>무지개</b> 다리를 놓아 보자!' },
        { type: 'cut', bg: 'bg_night_stars', actors: [ME, PAL, A('npc_star', 26, 50, 72, 'float'), A('prop_constel_0', 46, 74, 50)], lines: [
          ['narr', '짜잔! 일곱 빛깔 무지개 다리가 하늘까지 쭉 이어졌어요.'],
          ['narr', '무지개를 건너자 엄마 별자리가 바로 눈앞에 있었어요. 그런데 자리 하나가 비어 있었어요.'],
          ['pal', '저기가 아기 별의 자리야! <b>별</b>을 써서 빛을 채워 주자!'],
        ] },
        { type: 'write', word: '별', item: '🌟', npc: 'pal', line: '글자를 써서 <b>별</b>빛을 채워 보자!' },
        { type: 'use', title: '⭐ 별자리 완성하기', bg: 'bg_night_stars', art: 'prop_constel_0', tools: [
          { item: '🌟', name: '별', hint: '<b>별</b>을 끌어다 별자리의 빈자리에 놓아요.', done: '반짝! 별자리가 다시 환하게 빛났어요!', to: 'prop_constel_1' },
        ] },
        { type: 'cut', bg: 'bg_night_stars', actors: [ME, PAL, A('prop_constel_1', 46, 74, 50), A('npc_star', 26, 52, 70, 'hop')], lines: [
          [STAR, '엄마 곁으로 돌아왔어! 고마워, {name}야!'],
          [STAR, '밤마다 {name}네 창문을 반짝반짝 비춰 줄게!'],
          ['hero', '잘 가, 아기 별아! 또 만나자!'],
          ['narr', '{name}는 무지개 미끄럼틀을 타고 언덕으로 슈우웅 내려왔어요.'],
        ] },
        { type: 'explore', map: 'night', at: [1800, 640], goal: '포탈로 돌아가기', icon: '🌀', target: 'night_portal', show: { ladder: true }, follow: ['pal'],
          talk: { moonrabbit: '참 잘했구나. 고맙다!' },
          intro: ['pal', '아기 별이 집에 돌아갔어! 우리도 <b>포탈</b>로 돌아가자!'] },
        { type: 'cut', bg: 'bg_room_portal', actors: ROOM, lines: [
          ['narr', HOME],
          ['narr', '창밖에서 아기 별이 반짝반짝 인사했어요.'],
          ['narr', '{name}는 사다리를 오르고, 무지개를 건너고, 별을 돌려준 일을 떠올렸어요.'],
          ['narr', '{name}는 미소를 지으며 스르르 잠이 들었어요. 쿨쿨…'],
        ] },
        { type: 'end' },
      ],
    },
  ];

  // ── 영어 이야기: 해설은 우리말, 따라 쓰는 낱말은 영어 ──────────────
  const enWrite = (word, ko, item, who, line) => ({ type: 'write', en: true, word, ko, item, npc: who ? who.npc : 'pal', who, line });
  window.STORY_EN = [
    {
      id: 'en1', step: 1, name: '호랑이의 생일 케이크', focus: 'egg · milk · cake', theme: 'forest', guide: 'byeol', free: true, icon: '🎂',
      reward: { item: '🎂', label: '케이크 배지', stars: 20 },
      steps: [
        { type: 'cut', bg: 'bg_room_portal', actors: ROOM, lines: [
          ['narr', '오늘은 포탈에서 신기한 노래가 들려왔어요.'],
          ['pal', '{name}야, 오늘 옛날 세계는 영어 마을이 됐대! 영어로 이름을 써야 물건이 나타난대.'],
          ['hero', '영어 마을? 재미있겠다! 가 보자!'],
        ] },
        { type: 'explore', map: 'village', at: [330, 830], goal: '꼬꼬닭 찾아가기', icon: '🐔', target: 'hen', follow: ['pal'],
          intro: ['pal', '오늘은 아기 호랑이의 생일이야! 케이크를 만들자. 먼저 <b>꼬꼬닭</b>을 찾아가자!'] },
        { type: 'cut', bg: 'bg_village', actors: [ME, PAL, A('npc_hen', 30)], lines: [
          [HEN, '꼬꼬댁! 케이크를 만든다고? 그럼 달걀이 있어야지!'],
          [HEN, '달걀은 영어로 <b>egg</b>! 써 보면 달걀이 톡 나온단다.'],
        ] },
        enWrite('egg', '달걀', '🥚', HEN, '<b>egg</b>를 써 보렴! 달걀이란다.'),
        { type: 'explore', map: 'village', goal: '거북이 할머니 찾아가기', icon: '🐢', target: 'turtle', follow: ['pal'],
          intro: ['narr', '달걀을 얻었어요! 이번에는 <b>거북이 할머니</b>를 찾아가요.'] },
        { type: 'cut', bg: 'bg_village', actors: [ME, A('npc_turtle', 42)], lines: [
          [TURTLE, '어서 오렴. 케이크에는 고소한 우유도 들어간단다.'],
          [TURTLE, '우유는 영어로 <b>milk</b>! 한번 써 보렴.'],
        ] },
        enWrite('milk', '우유', '🥛', TURTLE, '<b>milk</b>를 써 보렴! 우유란다.'),
        { type: 'cut', bg: 'bg_village', actors: [ME, PAL, A('npc_turtle', 42)], lines: [
          ['pal', '달걀이랑 우유가 다 모였어! 이제 케이크를 만들자. 케이크는 영어로 <b>cake</b>!'],
        ] },
        enWrite('cake', '케이크', '🎂', null, '<b>cake</b>를 써서 케이크를 만들어 보자!'),
        { type: 'explore', map: 'village', goal: '숲속 아기 호랑이에게 가기', icon: '🐯', target: 'tiger', follow: ['pal'],
          talk: { turtle: '호랑이가 아주 좋아하겠구나!' },
          intro: ['narr', '짜잔, 케이크 완성! 숲속에 있는 <b>아기 호랑이</b>에게 가져가요.'] },
        { type: 'cut', bg: 'bg_forest', actors: [ME, PAL, A('npc_tiger', 36, 68, 78, 'hop')], lines: [
          ['hero', '생일 축하해, 호랑이야! 케이크야!'],
          [TIGER, '어흥! 내 생일 케이크라고? 정말 고마워!'],
          [TIGER, '케이크는 cake! 달걀은 egg! 우유는 milk! 나도 다 외웠어!'],
          ['narr', '모두 함께 케이크를 나누어 먹었어요. 정말 달콤한 하루였어요.'],
        ] },
        { type: 'end' },
      ],
    },
    {
      id: 'en2', step: 2, name: '바닷속 보물찾기', focus: 'map · key · star', theme: 'sea', guide: 'pado', icon: '🗺️',
      reward: { item: '🌟', label: '바다 별 배지', stars: 20 },
      steps: [
        { type: 'cut', bg: 'bg_room_portal', actors: ROOM, lines: [
          ['narr', '오늘은 포탈에서 뽀글뽀글 물방울 소리가 났어요.'],
          ['pal', '{name}야, 영어 바다에 보물이 숨어 있대! 같이 찾으러 가자!'],
          ['hero', '보물찾기? 신난다!'],
        ] },
        { type: 'explore', map: 'sea', goal: '해마 찾아가기', icon: '🐠', target: 'seahorse', show: { whale: true, clam: 'open' }, follow: ['pal'],
          intro: ['pal', '여기는 영어 바다야! 보물 지도를 가진 <b>해마</b>를 먼저 찾아가자!'] },
        { type: 'cut', bg: 'bg_sea_reef', actors: [ME, PAL, A('npc_seahorse', 30)], lines: [
          [SEAHORSE, '안녕! 보물을 찾는다고? 그럼 지도가 있어야지!'],
          [SEAHORSE, '지도는 영어로 <b>map</b>! 써 보면 지도가 짠 하고 펼쳐져.'],
        ] },
        enWrite('map', '지도', '🗺️', SEAHORSE, '<b>map</b>을 써 봐! 지도야.'),
        { type: 'explore', map: 'sea', goal: '꽃게 찾아가기', icon: '🦀', target: 'crab', show: { whale: true, clam: 'open' }, follow: ['pal'],
          intro: ['narr', '지도를 얻었어요! 지도에 그려진 <b>꽃게</b>를 찾아가요.'] },
        { type: 'cut', bg: 'bg_sea_reef', actors: [ME, A('npc_crab', 22)], lines: [
          [CRAB, '집게집게! 보물 상자는 잠겨 있어. 열쇠가 있어야 해!'],
          [CRAB, '열쇠는 영어로 <b>key</b>! 한번 써 봐.'],
        ] },
        enWrite('key', '열쇠', '🗝️', CRAB, '<b>key</b>를 써 봐! 열쇠야.'),
        { type: 'explore', map: 'sea', goal: '바다 동굴로 가기', icon: '🗝️', target: 'seacave', show: { whale: true, clam: 'open' }, follow: ['pal'],
          intro: ['narr', '열쇠를 얻었어요! 지도에 표시된 <b>바다 동굴</b>로 가요.'] },
        { type: 'cut', bg: 'bg_sea_cave', actors: [['hero', 18, 80, 40], ['pal', 86, 52, 20], A('prop_bigchest_open', 30, 51, 70)], lines: [
          ['narr', '동굴 안에 보물 상자가 있었어요. 열쇠를 꽂자, 철컥! 상자가 열렸어요.'],
          ['pal', '우와, 반짝반짝 별이야! 별은 영어로 <b>star</b>! 써서 꺼내 보자!'],
        ] },
        enWrite('star', '별', '🌟', null, '<b>star</b>를 써서 별을 꺼내 보자!'),
        { type: 'cut', bg: 'bg_sea_cave', actors: [['hero', 18, 80, 40], ['pal', 86, 52, 20], A('prop_bigchest_open', 30, 51, 70), A('item_stars', 18, 51, 40, 'float')], lines: [
          ['narr', '상자에서 나온 별이 동굴을 환하게 비추었어요.'],
          ['hero', '지도는 map! 열쇠는 key! 별은 star!'],
          ['narr', '{name}는 반짝이는 별을 꼭 안고 집으로 돌아왔어요.'],
        ] },
        { type: 'end' },
      ],
    },
    {
      id: 'en3', step: 3, name: '아기 익룡과 무지개', focus: 'rain · sun · rainbow', theme: 'dino', guide: 'buri', icon: '🌈',
      reward: { item: '🌈', label: '무지개 배지', stars: 20 },
      steps: [
        { type: 'cut', bg: 'bg_room_portal', actors: ROOM, lines: [
          ['narr', '오늘은 포탈에서 끼룩끼룩 소리가 들려왔어요.'],
          ['pal', '{name}야, 영어 골짜기의 아기 익룡한테 소원이 있대! 들어 보러 가자!'],
          ['hero', '소원? 궁금해! 어서 가자!'],
        ] },
        { type: 'explore', map: 'dino', goal: '아기 익룡 찾아가기', icon: '🦅', target: 'ptera', follow: ['pal'],
          intro: ['pal', '여기는 영어 골짜기야! 바위 위에 있는 <b>아기 익룡</b>을 찾아가자!'] },
        { type: 'cut', bg: 'bg_dino_valley', actors: [ME, PAL, A('npc_ptera', 30)], lines: [
          [PTERA, '끼룩… 나는 무지개를 한 번도 못 봤어. 무지개가 보고 싶어!'],
          ['hero', '무지개? 내가 보여 줄게!'],
          [PTERA, '세뿔 할아버지는 무지개가 언제 뜨는지 아신대!'],
        ] },
        { type: 'explore', map: 'dino', goal: '세뿔 할아버지 찾아가기', icon: '🦕', target: 'tricera', follow: ['pal'],
          intro: ['narr', '길가에 계신 <b>세뿔 할아버지</b>를 찾아가요.'] },
        { type: 'cut', bg: 'bg_dino_valley', actors: [ME, A('npc_tricera', 46, 68, 79)], lines: [
          [TRICERA, '허허, 무지개는 비가 온 뒤에 해가 뜨면 나타난단다.'],
          [TRICERA, '먼저 비! 비는 영어로 <b>rain</b>이란다.'],
        ] },
        enWrite('rain', '비', '🌧️', TRICERA, '<b>rain</b>을 써 보렴! 비란다.'),
        { type: 'cut', bg: 'bg_dino_valley', actors: [ME, A('npc_tricera', 46, 68, 79)], lines: [
          ['narr', '후두둑! 골짜기에 시원한 비가 내렸어요.'],
          [TRICERA, '이번엔 해! 해는 영어로 <b>sun</b>이란다.'],
        ] },
        enWrite('sun', '해', '☀️', TRICERA, '<b>sun</b>을 써 보렴! 해란다.'),
        { type: 'explore', map: 'dino', goal: '아기 익룡에게 돌아가기', icon: '🦅', target: 'ptera', follow: ['pal'],
          talk: { tricera: '이제 무지개를 불러 보렴!' },
          intro: ['narr', '구름 사이로 해가 방긋 나왔어요! <b>아기 익룡</b>에게 돌아가요.'] },
        { type: 'cut', bg: 'bg_dino_valley', actors: [ME, PAL, A('npc_ptera', 30)], lines: [
          ['pal', '비가 오고 해가 떴어! 이제 무지개를 부르자. 무지개는 영어로 <b>rainbow</b>!'],
        ] },
        enWrite('rainbow', '무지개', '🌈', null, '<b>rainbow</b>를 써서 무지개를 불러 보자!'),
        { type: 'cut', bg: 'bg_dino_valley', actors: [A('item_rainbow', 34, 52, 40), ME, PAL, A('npc_ptera', 30, 68, 77, 'hop')], lines: [
          ['narr', '일곱 빛깔 무지개가 하늘에 활짝 걸렸어요!'],
          [PTERA, '우와, 무지개다! rainbow! 정말 예뻐!'],
          ['narr', '아기 익룡은 무지개 위를 훨훨 날았어요. 정말 멋진 하루였어요.'],
        ] },
        { type: 'end' },
      ],
    },
  ];

  // ── 수학 탐험: 장마다 셈 하나 (덧셈·뺄셈·곱셈·나눗셈). 아무 장이나 골라서 할 수 있다 ──
  const math = (op, a, b, item, who, ask, done) => ({ type: 'math', op, a, b, item, who, ask, done });
  const walk = (map, target, icon, goal, intro, more) => Object.assign({ type: 'explore', map, target, icon, goal, follow: ['pal'], intro: ['narr', intro] }, more);
  window.STORY_MATH = [
    {
      id: 'm1', step: 1, tag: '덧셈', name: '다람쥐의 겨울 준비', focus: '더해서 10까지', theme: 'forest', guide: 'kkamnyang', free: true, icon: '➕', bg: 'bg_forest',
      reward: { item: '➕', label: '덧셈 배지', stars: 20 },
      steps: [
        { type: 'cut', bg: 'bg_forest', actors: [ME, PAL], lines: [
          ['narr', '쌀쌀한 바람이 부는 날, 숲속 친구들이 겨울 준비를 하느라 바빴어요.'],
          ['pal', '{name}야, 숲속 친구들이 물건을 세다가 헷갈린대. 우리가 도와주자!'],
          ['hero', '좋아! 내가 같이 세어 줄게!'],
        ] },
        walk('forest', 'squirrel', '🐿️', '다람쥐 찾아가기', '먼저 도토리를 모으는 <b>다람쥐</b>를 찾아가요.', { at: [330, 800], show: { rabbit: true } }),
        { type: 'cut', bg: 'bg_forest', actors: [ME, A('npc_squirrel', 26)], lines: [
          [SQ, '도토리를 모으는데, 몇 개인지 자꾸 잊어버려! 같이 세어 줄래?'],
        ] },
        math('+', 2, 1, '🌰', SQ, '도토리 두 개를 주웠어. 한 개를 더 주우면 모두 몇 개일까?', '맞아, 세 개야! 고마워!'),
        math('+', 3, 2, '🌰', SQ, '도토리 세 개가 있는데 두 개를 더 찾았어. 모두 몇 개일까?', '다섯 개! 벌써 이만큼 모았어!'),
        walk('forest', 'tiger', '🐯', '아기 호랑이 찾아가기', '이번에는 버섯을 따고 있는 <b>아기 호랑이</b>에게 가 봐요.', { show: { rabbit: true }, talk: { squirrel: '도토리 다섯 개! 잊지 않을게!' } }),
        { type: 'cut', bg: 'bg_forest', actors: [ME, A('npc_tiger', 36)], lines: [
          [TIGER, '어흥! 나는 버섯을 땄어. 그런데 모두 몇 개인지 모르겠어.'],
        ] },
        math('+', 4, 3, '🍄', TIGER, '버섯 네 개를 땄어. 세 개를 더 따면 모두 몇 개일까?', '어흥! 일곱 개구나!'),
        math('+', 5, 2, '🍄', TIGER, '이번엔 다섯 개에 두 개를 더했어. 모두 몇 개일까?', '또 일곱 개네! 신기하다!'),
        walk('forest', 'rabbit', '🐇', '아기 토끼 찾아가기', '마지막으로 당근을 뽑고 있는 <b>아기 토끼</b>에게 가 봐요.', { show: { rabbit: true } }),
        { type: 'cut', bg: 'bg_forest', actors: [ME, A('npc_rabbit', 30)], lines: [
          [RABBIT, '깡충! 당근을 잔뜩 뽑았어. 같이 세어 줘!'],
        ] },
        math('+', 4, 4, '🥕', RABBIT, '당근 네 개랑 네 개! 모두 몇 개일까?', '여덟 개! 많다, 많아!'),
        math('+', 6, 4, '🥕', RABBIT, '마지막이야! 당근 여섯 개에 네 개를 더하면 모두 몇 개일까?', '열 개! 다 세었어!'),
        { type: 'cut', bg: 'bg_forest', actors: [ME, PAL, A('npc_rabbit', 30, 68, 77, 'hop')], lines: [
          ['narr', '덕분에 숲속 친구들은 겨울 준비를 모두 마쳤어요.'],
          [RABBIT, '{name}는 덧셈 박사야! 고마워!'],
        ] },
        { type: 'end' },
      ],
    },
    {
      id: 'm2', step: 2, tag: '뺄셈', name: '아기 고래의 간식', focus: '10까지에서 빼기', theme: 'sea', guide: 'pado', icon: '➖', bg: 'bg_sea_reef',
      reward: { item: '➖', label: '뺄셈 배지', stars: 20 },
      steps: [
        { type: 'cut', bg: 'bg_sea_reef', actors: [ME, PAL], lines: [
          ['narr', '바닷속 친구들이 간식을 먹고 있었어요. 그런데 먹고 나면 몇 개가 남는지 몰라 고개를 갸웃거렸어요.'],
          ['pal', '먹고 남은 걸 세는 건 뺄셈이야! {name}야, 우리가 알려 주자!'],
        ] },
        walk('sea', 'whale', '🐳', '아기 고래 찾아가기', '먼저 빵을 먹고 있는 <b>아기 고래</b>를 찾아가요.', { show: { whale: true, clam: 'open' } }),
        { type: 'cut', bg: 'bg_sea_reef', actors: [ME, A('npc_whale', 44, 70, 79)], lines: [
          [WHALE, '뿌우! 빵이 정말 맛있어. 그런데 먹고 나면 몇 개가 남을까?'],
        ] },
        math('-', 3, 1, '🍞', WHALE, '빵 세 개가 있었는데 한 개를 먹었어. 몇 개가 남았을까?', '두 개 남았구나! 뿌우!'),
        math('-', 5, 2, '🍞', WHALE, '빵 다섯 개 중에서 두 개를 친구에게 줬어. 몇 개가 남았을까?', '세 개! 아직 많이 남았네!'),
        walk('sea', 'crab', '🦀', '꽃게 찾아가기', '이번에는 조개껍데기를 모으는 <b>꽃게</b>에게 가 봐요.', { show: { whale: true, clam: 'open' } }),
        { type: 'cut', bg: 'bg_sea_reef', actors: [ME, A('npc_crab', 22)], lines: [
          [CRAB, '집게집게! 조개껍데기를 모았는데, 파도가 자꾸 가져가!'],
        ] },
        math('-', 6, 3, '🐚', CRAB, '조개껍데기 여섯 개 중에서 세 개가 파도에 떠내려갔어. 몇 개가 남았을까?', '세 개가 남았네! 집게집게!'),
        math('-', 7, 4, '🐚', CRAB, '일곱 개를 다시 모았는데 네 개를 친구에게 줬어. 몇 개가 남았을까?', '또 세 개! 고마워!'),
        walk('sea', 'clam', '🦪', '조개 할머니 찾아가기', '마지막으로 <b>조개 할머니</b>께 가 봐요.', { show: { whale: true, clam: 'open' } }),
        { type: 'cut', bg: 'bg_sea_cave', actors: [['hero', 18, 80, 40], A('npc_clam_open', 36, 52, 70)], lines: [
          [CLAM, '어서 오렴. 내 진주를 친구들에게 나누어 주고 있단다.'],
        ] },
        math('-', 8, 5, '⚪', CLAM, '진주 여덟 개 중에서 다섯 개를 선물했단다. 몇 개가 남았을까?', '세 개가 남았구나. 잘했다!'),
        math('-', 10, 4, '⚪', CLAM, '마지막이란다. 진주 열 개 중에서 네 개를 선물하면 몇 개가 남을까?', '여섯 개! 참 똑똑하구나!'),
        { type: 'cut', bg: 'bg_sea_cave', actors: [['hero', 18, 80, 40], ['pal', 86, 52, 20], A('npc_clam_open', 36, 52, 70)], lines: [
          ['narr', '바닷속 친구들은 이제 남은 간식을 척척 셀 수 있게 되었어요.'],
          [CLAM, '{name}는 뺄셈 박사로구나! 고맙다!'],
        ] },
        { type: 'end' },
      ],
    },
    {
      id: 'm3', step: 3, tag: '곱셈', name: '임금님의 바나나 잔치', focus: '똑같은 묶음 세기', theme: 'jungle', guide: 'choco', icon: '✖️', bg: 'bg_jungle_village',
      reward: { item: '✖️', label: '곱셈 배지', stars: 20 },
      steps: [
        { type: 'cut', bg: 'bg_jungle_village', actors: [ME, PAL], lines: [
          ['narr', '오늘은 정글 마을 잔칫날이에요. 모두 잔치 준비를 하느라 바빴어요.'],
          ['pal', '똑같은 묶음을 여러 번 더하는 건 곱셈이야! {name}야, 우리가 도와주자!'],
        ] },
        walk('jungle', 'parrot', '🦜', '앵무새 찾아가기', '먼저 꽃을 꽂고 있는 <b>앵무새</b>를 찾아가요.', { show: { mking: true } }),
        { type: 'cut', bg: 'bg_jungle_fall', actors: [ME, A('npc_parrot', 34, 70, 78)], lines: [
          [PARROT, '꽥꽥! 꽃병마다 꽃을 똑같이 꽂았어. 모두 몇 송이일까?'],
        ] },
        math('×', 2, 2, '🌸', PARROT, '꽃병 두 개에 꽃을 두 송이씩 꽂았어. 꽃은 모두 몇 송이일까?', '네 송이! 꽥꽥!'),
        math('×', 2, 3, '🌸', PARROT, '이번엔 꽃병 세 개에 두 송이씩! 모두 몇 송이일까?', '여섯 송이! 예쁘다, 예쁘다!'),
        walk('jungle', 'elephant', '🐘', '코끼리 아저씨 찾아가기', '이번에는 사과를 나르는 <b>코끼리 아저씨</b>에게 가 봐요.', { show: { mking: true } }),
        { type: 'cut', bg: 'bg_jungle_village', actors: [ME, A('npc_elephant', 50, 70, 80)], lines: [
          [ELE, '뿌우! 접시마다 사과를 똑같이 담았단다. 모두 몇 개인지 세어 주겠니?'],
        ] },
        math('×', 3, 3, '🍎', ELE, '접시 세 개에 사과를 세 개씩 담았단다. 사과는 모두 몇 개일까?', '아홉 개! 잘 세었구나!'),
        math('×', 5, 2, '🍎', ELE, '큰 접시 두 개에는 다섯 개씩 담았지. 모두 몇 개일까?', '열 개! 뿌우, 고맙다!'),
        walk('jungle', 'mking', '🐵', '원숭이 임금님 찾아가기', '마지막으로 <b>원숭이 임금님</b>께 가 봐요.', { show: { mking: true } }),
        { type: 'cut', bg: 'bg_jungle_village', actors: [ME, A('npc_mking', 44, 70, 79)], lines: [
          [KING, '우끼끼! 잔치에는 바나나가 빠질 수 없지! 바구니마다 똑같이 담았다!'],
        ] },
        math('×', 2, 4, '🍌', KING, '바구니 네 개에 바나나를 두 개씩 담았다. 바나나는 모두 몇 개일까?', '여덟 개! 우끼끼!'),
        math('×', 4, 3, '🍌', KING, '마지막이다! 바구니 세 개에 네 개씩 담으면 모두 몇 개일까?', '열두 개! 잔치 준비 끝이다!'),
        { type: 'cut', bg: 'bg_jungle_village', actors: [ME, PAL, A('npc_mking', 44, 70, 79, 'hop')], lines: [
          ['narr', '맛있는 냄새가 솔솔, 정글 마을 잔치가 시작되었어요.'],
          [KING, '{name}는 곱셈 박사로구나! 많이 먹고 가거라!'],
        ] },
        { type: 'end' },
      ],
    },
    {
      id: 'm4', step: 4, tag: '나눗셈', name: '별 사탕 나누기', focus: '똑같이 나누기', theme: 'night', guide: 'byeol', icon: '➗', bg: 'bg_night_hill',
      reward: { item: '➗', label: '나눗셈 배지', stars: 20 },
      steps: [
        { type: 'cut', bg: 'bg_night_hill', actors: [ME, PAL], lines: [
          ['narr', '별빛 언덕에 별 사탕이 소복소복 내린 밤이었어요. 친구들은 사탕을 똑같이 나누고 싶었어요.'],
          ['pal', '똑같이 나누는 건 나눗셈이야! {name}야, 우리가 도와주자!'],
        ] },
        walk('night', 'cloudsheep', '🐑', '구름 양 찾아가기', '먼저 <b>구름 양</b>을 찾아가요.'),
        { type: 'cut', bg: 'bg_night_hill', actors: [ME, A('npc_cloudsheep', 32)], lines: [
          [SHEEP, '메에~ 별 사탕을 주웠어. 동생이랑 똑같이 나누어 먹고 싶어!'],
        ] },
        math('÷', 4, 2, '🍬', SHEEP, '사탕 네 개를 두 명이 똑같이 나누면, 한 명이 몇 개씩일까?', '두 개씩! 메에~ 고마워!'),
        math('÷', 6, 2, '🍬', SHEEP, '이번엔 여섯 개야! 두 명이 똑같이 나누면 몇 개씩일까?', '세 개씩! 똑같아서 좋아!'),
        walk('night', 'hedgehog', '🦔', '고슴도치 찾아가기', '이번에는 밤을 줍고 있는 <b>고슴도치</b>에게 가 봐요.'),
        { type: 'cut', bg: 'bg_night_hill', actors: [ME, A('npc_hedgehog', 24)], lines: [
          [HOG, '쉿! 밤을 주웠는데, 친구 셋이서 싸우지 않게 똑같이 나누고 싶어.'],
        ] },
        math('÷', 6, 3, '🌰', HOG, '밤 여섯 개를 세 명이 똑같이 나누면, 한 명이 몇 개씩일까?', '두 개씩! 이제 안 싸우겠다!'),
        math('÷', 9, 3, '🌰', HOG, '아홉 개를 더 주웠어! 세 명이 똑같이 나누면 몇 개씩일까?', '세 개씩! 고마워!'),
        walk('night', 'moonrabbit', '🐇', '달토끼 찾아가기', '마지막으로 떡을 만드는 <b>달토끼</b>에게 가 봐요.'),
        { type: 'cut', bg: 'bg_night_hill', actors: [ME, A('npc_moonrabbit', 42, 70, 78)], lines: [
          [MOON, '어서 오렴. 방금 찧은 떡을 접시에 똑같이 나누어 담으려고 한단다.'],
        ] },
        math('÷', 8, 4, '🍡', MOON, '떡 여덟 개를 접시 네 개에 똑같이 나누면, 한 접시에 몇 개씩일까?', '두 개씩이구나. 잘했다!'),
        math('÷', 10, 2, '🍡', MOON, '마지막이란다. 떡 열 개를 접시 두 개에 똑같이 나누면 몇 개씩일까?', '다섯 개씩! 참 똑똑하구나!'),
        { type: 'cut', bg: 'bg_night_hill', actors: [ME, PAL, A('npc_moonrabbit', 42, 70, 78)], lines: [
          ['narr', '모두 똑같이 나누어 먹으니, 별 사탕이 더 달콤했어요.'],
          [MOON, '{name}는 나눗셈 박사로구나! 고맙다!'],
        ] },
        { type: 'end' },
      ],
    },
  ];

  // ══ 역사 탐험 · 세계 여행 ══ 여러 화가 같은 말을 쓰면 녹음 하나를 같이 쓴다.
  const jo = (w, a, b) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b); // 받침에 따라 고르는 토씨
  const GO = '{name}야, 준비됐지? 출발!', WELL = '참 잘 썼어요!';
  const elder = (art) => A(art, 46, 68, 79);

  // ── 역사 탐험: 포탈을 타고 옛날로 가서, 어른께 인사하고 그 시대 사람들을 돕는다 ──
  const OLD = '오늘은 포탈이 오래된 책처럼 노랗게 빛났어요.';
  const past = (line) => ({ type: 'cut', bg: 'bg_room_portal', actors: ROOM, lines: [['narr', OLD], ['narr', line], ['pal', GO]], choice: '응, 가자!' });
  const home = (line) => ({ type: 'cut', bg: 'bg_room_portal', actors: ROOM, lines: [['narr', HOME], ['narr', line], ['narr', GOOD_DAY]] });
  const GJKID = { npc: '마을 아이', icon: '🧒', art: 'npc_gj_kid', voice: 'squirrel' };
  const CHIEF = { npc: '족장님', icon: '🧓', art: 'npc_gj_chief', voice: 'dog' };
  const DALLAE = { npc: '달래', icon: '👧', art: 'npc_gjpatient', voice: 'rabbit' };
  const HWARANG = { npc: '꼬마 화랑', icon: '🧒', art: 'npc_sl_hwarang', voice: 'tiger' };
  const STARDOC = { npc: '별 박사 할아버지', icon: '🧓', art: 'npc_sl_doctor', voice: 'dog' };
  const MONK = { npc: '동자승', icon: '🧒', art: 'npc_bk_monk', voice: 'rabbit' };
  const MASTER = { npc: '큰스님', icon: '🧓', art: 'npc_bk_master', voice: 'dog' };
  const GRKID = { npc: '꼬마 도공', icon: '🧒', art: 'npc_gr_kid', voice: 'squirrel' };
  const POTTER = { npc: '도공 할아버지', icon: '🧓', art: 'npc_gr_potter', voice: 'dog' };
  const JSKID = { npc: '한양 아이', icon: '👧', art: 'npc_js_kid', voice: 'squirrel' };
  const SEJONG = { npc: '세종대왕', icon: '👑', art: 'npc_js_king', voice: 'dog' };
  const GRANNY = { npc: '떡집 할머니', icon: '👵', art: 'npc_js_granny', voice: 'turtle' };
  const MDKID = { npc: '마을 아이', icon: '👧', art: 'npc_md_kid', voice: 'squirrel' };
  const MDELDER = { npc: '할아버지', icon: '🧓', art: 'npc_md_elder', voice: 'dog' };
  Object.assign(window.STORY_EM, { '🌿': 'item_herb', '🍵': 'item_herbmed', '🪢': 'item_rope', '🔔': 'item_bell', '🟤': 'item_clay', '🏺': 'item_celadon',
    '🖌️': 'item_brush', '🇰🇷': 'item_taegeukgi' });
  window.STORY_HIST = [
    {
      id: 'hi1', step: 1, tag: '고조선', name: '고인돌 마을의 꼬마 의사', focus: '고인돌 · 약초 · 약 쓰기', theme: 'forest', guide: 'byeol', icon: '🪨',
      reward: { item: '🌿', label: '꼬마 의사 훈장', stars: 20 },
      steps: [
        past('포탈 너머는 아주 먼 옛날, 우리나라의 첫 나라 <b>고조선</b>이에요.'),
        { type: 'cut', bg: 'bg_gj', actors: [ME, PAL, A('npc_gj_kid', 30)], lines: [
          ['narr', '포탈을 지나자, 커다란 고인돌이 있는 마을이 나타났어요.'],
          [GJKID, '어, 손님이다! 우리 마을에 오면 <b>족장님</b>께 먼저 인사하는 거야.'],
        ] },
        walk('gj', 'gj_chief', '🙇', '족장님께 인사하기', '길을 따라가서 <b>족장님</b>께 인사해요.', { show: { gjpatient: 'sick' } }),
        { type: 'cut', bg: 'bg_gj', actors: [ME, PAL, elder('npc_gj_chief')], lines: [
          ['hero', '족장님, 안녕하세요!'],
          [CHIEF, '허허, 어서 오너라. 여기는 단군 할아버지가 세운 우리나라의 첫 나라, <b>고조선</b>이란다.'],
          [CHIEF, '저 큰 돌은 <b>고인돌</b>이란다. 마을의 큰 어른이 잠든 무덤이지.'],
        ] },
        { type: 'write', word: '고인돌', item: '🪨', npc: '족장님', who: CHIEF, line: '<b>고인돌</b>을 한번 써 보겠느냐?', got: WELL },
        { type: 'cut', bg: 'bg_gj', actors: [ME, PAL, elder('npc_gj_chief')], lines: [
          [CHIEF, '그런데 걱정이 있구나. 우리 마을 아이 달래가 열이 나서 많이 아프단다.'],
          ['pal', '{name}야, 우리가 의사가 되어서 도와주자!'],
          ['hero', '네! 저희가 약을 만들어 올게요!'],
          [CHIEF, '고맙구나. 마을 끝 풀밭에 <b>약초</b>가 자란단다.'],
        ] },
        walk('gj', 'gj_herbs', '🌿', '약초 캐러 가기', '마을 끝 풀밭에서 <b>약초</b>를 찾아요.', { show: { gjpatient: 'sick' } }),
        { type: 'write', word: '약초', item: '🌿', npc: 'pal', who: 'narr', line: '<b>약초</b>를 또박또박 쓰면 약초를 캘 수 있어요.' },
        { type: 'write', word: '약', item: '🍵', npc: 'pal', who: 'narr', line: '이번엔 약초로 만들 <b>약</b>을 써요.' },
        { type: 'use', title: '🌿 약 만들기', bg: 'bg_gj', art: 'prop_mortar_0', tools: [
          { item: '🌿', name: '약초', hint: '<b>약초</b>를 끌어다 돌절구에 넣어요.', done: '약초를 돌절구에 쏙 넣었어요!', to: 'prop_mortar_1' },
          { item: '🍵', name: '약', hint: '이번엔 <b>약</b>을 끌어다 콩콩 찧어요.', done: '콩콩콩! 약이 다 됐어요!', to: 'prop_mortar_2' },
        ] },
        walk('gj', 'gjpatient', '🤒', '아픈 달래에게 가기', '약이 다 됐어요! 누워 있는 <b>달래</b>에게 가져가요.', { show: { gjpatient: 'sick' } }),
        { type: 'use', title: '🍵 약 먹여 주기', bg: 'bg_gj', art: 'npc_gjpatient_sick', tools: [
          { item: '🍵', name: '약', hint: '<b>약</b>을 끌어다 달래에게 먹여 줘요.', done: '꿀꺽! 달래가 약을 잘 먹었어요!', to: 'npc_gjpatient' },
        ] },
        { type: 'cut', bg: 'bg_gj', actors: [ME, PAL, A('npc_gjpatient', 30, 58, 77, 'hop'), A('npc_gj_chief', 46, 78, 79)], lines: [
          ['narr', '약을 먹은 달래는 금세 열이 내렸어요.'],
          [DALLAE, '와, 하나도 안 아파! 고마워, {name}야!'],
          [CHIEF, '허허, 참으로 훌륭한 꼬마 의사로구나. 고맙다!'],
        ] },
        home('{name}는 고조선과 고인돌을 오래오래 기억하기로 했어요.'),
        { type: 'end' },
      ],
    },
    {
      id: 'hi2', step: 2, tag: '삼국 시대', name: '첨성대와 별 박사', focus: '첨성대 · 나무 · 사다리 쓰기', theme: 'forest', guide: 'byeol', icon: '🔭',
      reward: { item: '🌟', label: '꼬마 목수 훈장', stars: 20 },
      steps: [
        past('포탈 너머는 고구려, 백제, 신라, 세 나라가 있던 <b>삼국 시대</b>예요.'),
        { type: 'cut', bg: 'bg_sl', actors: [ME, PAL, A('npc_sl_hwarang', 32)], lines: [
          ['narr', '포탈을 지나자, 둥근 무덤이 언덕처럼 솟은 신라의 서울이 나타났어요.'],
          [HWARANG, '나는 신라의 꼬마 화랑이야! <b>별 박사 할아버지</b>께 먼저 인사하러 가자.'],
        ] },
        walk('sl', 'sl_doctor', '🙇', '별 박사 할아버지께 인사하기', '길을 따라가서 <b>별 박사 할아버지</b>께 인사해요.'),
        { type: 'cut', bg: 'bg_sl', actors: [A('prop_cheomseong', 62, 78, 74), ME, PAL, A('npc_sl_doctor', 44, 56, 80)], lines: [
          ['hero', '할아버지, 안녕하세요!'],
          [STARDOC, '어서 오너라. 옛날 우리 땅에는 고구려, 백제, 신라, 세 나라가 있었단다. 여기는 신라지.'],
          [STARDOC, '이 탑은 <b>첨성대</b>란다. 밤하늘의 별을 살펴보는 곳이지.'],
        ] },
        { type: 'write', word: '첨성대', item: '🔭', npc: '별 박사 할아버지', who: STARDOC, line: '<b>첨성대</b>를 한번 써 보겠느냐?', got: WELL },
        { type: 'cut', bg: 'bg_sl', actors: [A('prop_cheomseong', 62, 78, 74), ME, PAL, A('npc_sl_doctor', 44, 56, 80)], lines: [
          [STARDOC, '그런데 큰일이구나. 창문으로 올라가는 사다리가 부러져서 별을 볼 수가 없단다.'],
          ['pal', '{name}야, 우리가 목수가 되어서 도와주자!'],
          ['hero', '네! 저희가 사다리를 만들어 드릴게요!'],
          [STARDOC, '고맙구나. 저쪽 나무 더미에서 <b>나무</b>를 가져오렴.'],
        ] },
        walk('sl', 'sl_wood', '🪵', '나무 가지러 가기', '나무 더미에서 <b>나무</b>를 찾아요.'),
        { type: 'write', word: '나무', item: '🪵', npc: 'pal', who: 'narr', line: '<b>나무</b>를 또박또박 쓰면 나무를 얻을 수 있어요.' },
        walk('sl', 'sl_tower', '🔭', '첨성대로 돌아가기', '나무를 얻었어요! <b>첨성대</b>로 돌아가요.'),
        { type: 'write', word: '사다리', item: '🪜', npc: 'pal', who: 'narr', line: '이번엔 나무로 만들 <b>사다리</b>를 써요.' },
        { type: 'use', title: '🪜 사다리 놓기', bg: 'bg_sl', art: 'prop_cheomseong', tools: [
          { item: '🪵', name: '나무', hint: '<b>나무</b>를 끌어다 뚝딱뚝딱 다듬어요.', done: '뚝딱뚝딱! 나무를 잘 다듬었어요!' },
          { item: '🪜', name: '사다리', hint: '이번엔 <b>사다리</b>를 끌어다 창문에 걸쳐요.', done: '영차! 사다리가 창문에 닿았어요!', to: 'prop_cheomseong_ladder' },
        ] },
        { type: 'cut', bg: 'bg_sl', actors: [A('prop_cheomseong_ladder', 62, 78, 74), ME, PAL, A('npc_sl_doctor', 44, 56, 80)], lines: [
          ['narr', '별 박사 할아버지는 사다리를 타고 올라가 밤하늘의 별을 살펴보았어요.'],
          [STARDOC, '오, 별이 잘 보이는구나! 훌륭한 꼬마 목수들, 고맙다!'],
        ] },
        home('{name}는 별을 보던 첨성대를 오래오래 기억하기로 했어요.'),
        { type: 'end' },
      ],
    },
    {
      id: 'hi3', step: 3, tag: '통일 신라', name: '불국사의 종소리', focus: '불국사 · 밧줄 · 종 쓰기', theme: 'forest', guide: 'byeol', icon: '🔔',
      reward: { item: '🔔', label: '꼬마 종지기 훈장', stars: 20 },
      steps: [
        past('포탈 너머는 신라가 세 나라를 하나로 모은 <b>통일 신라</b>예요.'),
        { type: 'cut', bg: 'bg_bk', actors: [ME, PAL, A('npc_bk_monk', 30)], lines: [
          ['narr', '포탈을 지나자, 돌계단이 아름다운 절이 나타났어요.'],
          [MONK, '안녕! 여기는 불국사야. <b>큰스님</b>께 먼저 인사드리러 가자.'],
        ] },
        walk('bk', 'bk_master', '🙇', '큰스님께 인사하기', '길을 따라가서 <b>큰스님</b>께 인사해요.'),
        { type: 'cut', bg: 'bg_bk', actors: [ME, PAL, elder('npc_bk_master')], lines: [
          ['hero', '큰스님, 안녕하세요!'],
          [MASTER, '어서 오너라. 신라가 세 나라를 하나로 모았고, 북쪽에는 발해라는 나라도 생겼단다.'],
          [MASTER, '이 절은 <b>불국사</b>란다. 신라 사람들이 돌을 다듬어 정성껏 지었지.'],
        ] },
        { type: 'write', word: '불국사', item: '🏯', npc: '큰스님', who: MASTER, line: '<b>불국사</b>를 한번 써 보겠느냐?', got: WELL },
        { type: 'cut', bg: 'bg_bk', actors: [ME, PAL, elder('npc_bk_master')], lines: [
          [MASTER, '그런데 종을 치는 밧줄이 끊어져서, 종을 칠 수가 없구나.'],
          ['pal', '{name}야, 우리가 종지기가 되어서 도와주자!'],
          ['hero', '네! 저희가 밧줄을 구해 올게요!'],
          [MASTER, '고맙구나. 저쪽 짚더미에서 <b>밧줄</b>을 꼬아 오렴.'],
        ] },
        walk('bk', 'bk_hay', '🌾', '짚더미 찾아가기', '짚더미에서 <b>밧줄</b>을 만들어요.'),
        { type: 'write', word: '밧줄', item: '🪢', npc: 'pal', who: 'narr', line: '<b>밧줄</b>을 또박또박 쓰면 밧줄을 꼴 수 있어요.' },
        walk('bk', 'bk_bell', '🔔', '종이 있는 곳으로 가기', '밧줄을 얻었어요! <b>종</b>이 있는 곳으로 가요.'),
        { type: 'use', title: '🔔 밧줄 매기', bg: 'bg_bk', art: 'prop_bell_0', tools: [
          { item: '🪢', name: '밧줄', hint: '<b>밧줄</b>을 끌어다 종 치는 나무를 매달아요.', done: '꽁꽁! 밧줄을 튼튼하게 맸어요!', to: 'prop_bell_1' },
        ] },
        { type: 'write', word: '종', item: '🔔', npc: 'pal', who: 'narr', line: '이제 종을 쳐 봐요! <b>종</b>을 써요.', got: '데엥~ 종소리가 울려 퍼졌어요!' },
        { type: 'cut', bg: 'bg_bk', actors: [A('prop_bell_1', 56, 74, 76), ME, PAL, A('npc_bk_master', 44, 50, 80)], lines: [
          ['narr', '맑은 종소리가 온 산에 멀리멀리 울려 퍼졌어요.'],
          [MASTER, '참 고운 소리로구나. 훌륭한 꼬마 종지기들, 고맙다!'],
        ] },
        home('{name}는 불국사의 종소리를 오래오래 기억하기로 했어요.'),
        { type: 'end' },
      ],
    },
    {
      id: 'hi4', step: 4, tag: '고려', name: '푸른빛 고려청자', focus: '고려 · 흙 · 청자 쓰기', theme: 'forest', guide: 'byeol', icon: '🏺',
      reward: { item: '🏺', label: '꼬마 도공 훈장', stars: 20 },
      steps: [
        past('포탈 너머는 푸른 도자기로 이름난 나라, <b>고려</b>예요.'),
        { type: 'cut', bg: 'bg_gr', actors: [ME, PAL, A('npc_gr_kid', 30)], lines: [
          ['narr', '포탈을 지나자, 가마에서 연기가 모락모락 나는 마을이 나타났어요.'],
          [GRKID, '안녕! 여긴 도자기 마을이야. <b>도공 할아버지</b>께 먼저 인사하자.'],
        ] },
        walk('gr', 'gr_potter', '🙇', '도공 할아버지께 인사하기', '길을 따라가서 <b>도공 할아버지</b>께 인사해요.'),
        { type: 'cut', bg: 'bg_gr', actors: [ME, PAL, elder('npc_gr_potter')], lines: [
          ['hero', '할아버지, 안녕하세요!'],
          [POTTER, '어서 오너라. 여기는 <b>고려</b>란다. 코리아라는 이름도 고려에서 나왔지.'],
          [POTTER, '고려 사람들은 푸른빛 도자기, <b>청자</b>를 아주 잘 만들었단다.'],
        ] },
        { type: 'write', word: '고려', item: '📜', npc: '도공 할아버지', who: POTTER, line: '<b>고려</b>를 한번 써 보겠느냐?', got: WELL },
        { type: 'cut', bg: 'bg_gr', actors: [ME, PAL, elder('npc_gr_potter')], lines: [
          [POTTER, '그런데 허리가 아파서, 임금님께 드릴 청자를 못 만들고 있구나.'],
          ['pal', '{name}야, 우리가 도공이 되어서 도와주자!'],
          ['hero', '네! 저희가 청자를 만들어 볼게요!'],
          [POTTER, '고맙구나. 저쪽 흙구덩이에서 고운 <b>흙</b>을 가져오렴.'],
        ] },
        walk('gr', 'gr_clay', '🟤', '흙 가지러 가기', '흙구덩이에서 고운 <b>흙</b>을 찾아요.'),
        { type: 'write', word: '흙', item: '🟤', npc: 'pal', who: 'narr', line: '<b>흙</b>을 또박또박 쓰면 흙을 얻을 수 있어요.' },
        walk('gr', 'gr_wheel', '🏺', '물레로 돌아가기', '흙을 얻었어요! 빙글빙글 도는 <b>물레</b>로 가요.'),
        { type: 'write', word: '청자', item: '🏺', npc: 'pal', who: 'narr', line: '이번엔 흙으로 빚을 <b>청자</b>를 써요.' },
        { type: 'use', title: '🏺 청자 만들기', bg: 'bg_gr', art: 'prop_wheel_0', tools: [
          { item: '🟤', name: '흙', hint: '<b>흙</b>을 끌어다 물레 위에 올려요.', done: '빙글빙글! 흙이 병 모양이 됐어요!', to: 'prop_wheel_1' },
          { item: '🔥', name: '불', hint: '이번엔 <b>불</b>을 끌어다 가마에서 구워요.', done: '활활! 푸른빛 청자가 나왔어요!', to: 'prop_celadon' },
        ] },
        { type: 'cut', bg: 'bg_gr', actors: [ME, PAL, A('prop_celadon', 30, 52, 82), elder('npc_gr_potter')], lines: [
          ['narr', '갓 구운 청자가 푸른빛으로 반짝반짝 빛났어요.'],
          [POTTER, '오, 참 곱구나! 훌륭한 꼬마 도공들, 고맙다!'],
        ] },
        home('{name}는 푸른빛 고려청자를 오래오래 기억하기로 했어요.'),
        { type: 'end' },
      ],
    },
    {
      id: 'hi5', step: 5, tag: '조선', name: '세종대왕과 한글', focus: '한글 · 붓 · 떡 쓰기', theme: 'forest', guide: 'byeol', icon: '📖',
      reward: { item: '🖌️', label: '한글 선생님 훈장', stars: 20 },
      steps: [
        past('포탈 너머는 세종대왕이 계신 나라, <b>조선</b>이에요.'),
        { type: 'cut', bg: 'bg_js_palace', actors: [ME, PAL, A('npc_js_kid', 30)], lines: [
          ['narr', '포탈을 지나자, 기와지붕이 멋진 커다란 궁궐이 나타났어요.'],
          [JSKID, '안녕! 여긴 조선의 궁궐이야. <b>임금님</b>께 먼저 인사드리자.'],
        ] },
        walk('js', 'js_king', '🙇', '임금님께 인사하기', '길을 따라가서 <b>임금님</b>께 인사해요.'),
        { type: 'cut', bg: 'bg_js_palace', actors: [ME, PAL, elder('npc_js_king')], lines: [
          ['hero', '임금님, 안녕하세요!'],
          [SEJONG, '어서 오너라. 나는 조선의 임금, 세종이란다.'],
          [SEJONG, '백성들이 글을 쉽게 배울 수 있도록, 내가 <b>한글</b>을 만들었단다.'],
        ] },
        { type: 'write', word: '한글', item: '📖', npc: '세종대왕', who: SEJONG, line: '<b>한글</b>을 한번 써 보겠느냐?', got: WELL },
        { type: 'cut', bg: 'bg_js_palace', actors: [ME, PAL, elder('npc_js_king')], lines: [
          [SEJONG, '그런데 장터의 떡집 할머니가 글을 몰라서, 간판을 못 쓰고 있다는구나.'],
          ['pal', '{name}야, 우리가 선생님이 되어서 도와주자!'],
          ['hero', '네! 저희가 한글을 알려 드릴게요!'],
        ] },
        { type: 'write', word: '붓', item: '🖌️', npc: '세종대왕', who: SEJONG, line: '고맙구나. 이 <b>붓</b>을 가져가거라. 붓을 써 보렴!' },
        walk('js', 'js_granny', '👵', '떡집 할머니 찾아가기', '붓을 얻었어요! 장터의 <b>떡집 할머니</b>를 찾아가요.'),
        { type: 'cut', bg: 'bg_js_market', actors: [ME, PAL, A('npc_js_granny', 40)], lines: [
          [GRANNY, '아이고, 떡집 간판에 뭐라고 써야 할지 모르겠구나.'],
          ['hero', '할머니, 저희가 한글로 써 드릴게요!'],
        ] },
        { type: 'write', word: '떡', item: '🍡', npc: 'pal', who: 'narr', line: '간판에 쓸 글자, <b>떡</b>을 써요.', got: WELL },
        { type: 'use', title: '🖌️ 간판 쓰기', bg: 'bg_js_market', art: 'prop_sign_0', tools: [
          { item: '🖌️', name: '붓', hint: '<b>붓</b>을 끌어다 간판에 글씨를 써요.', done: '쓱쓱! 간판에 떡이라고 썼어요!', to: 'prop_sign_tteok' },
        ] },
        { type: 'cut', bg: 'bg_js_market', actors: [ME, PAL, A('prop_sign_tteok', 30, 52, 62), A('npc_js_granny', 40, 74)], lines: [
          [GRANNY, '아이고, 이제 손님들이 떡집을 잘 찾아오겠구나! 고맙다, 꼬마 선생님들!'],
          ['narr', '한글은 누구나 쉽게 배울 수 있는 우리 글자예요.'],
        ] },
        home('{name}는 한글을 만든 세종대왕을 오래오래 기억하기로 했어요.'),
        { type: 'end' },
      ],
    },
    {
      id: 'hi6', step: 6, tag: '광복', name: '대한 독립 만세', focus: '광복 · 태극기 · 만세 쓰기', theme: 'forest', guide: 'byeol', icon: '🎉',
      reward: { item: '🇰🇷', label: '태극기', stars: 20 },
      steps: [
        past('포탈 너머는 우리나라를 되찾은 기쁜 날, <b>광복</b>의 날이에요.'),
        { type: 'cut', bg: 'bg_md', actors: [ME, PAL, A('npc_md_kid', 30)], lines: [
          ['narr', '포탈을 지나자, 사람들이 기뻐서 웃고 우는 마을이 나타났어요.'],
          [MDKID, '안녕! 오늘은 아주아주 기쁜 날이래. <b>할아버지</b>께 가 보자!'],
        ] },
        walk('md', 'md_elder', '🙇', '할아버지께 인사하기', '길을 따라가서 <b>할아버지</b>께 인사해요.'),
        { type: 'cut', bg: 'bg_md', actors: [ME, PAL, elder('npc_md_elder')], lines: [
          ['hero', '할아버지, 안녕하세요!'],
          [MDELDER, '어서 오너라. 오늘은 일본에 빼앗겼던 우리나라를 되찾은 날이란다.'],
          [MDELDER, '빛을 되찾았다고 해서, 이날을 <b>광복</b>이라고 하지.'],
        ] },
        { type: 'write', word: '광복', item: '🎉', npc: '할아버지', who: MDELDER, line: '<b>광복</b>을 한번 써 보겠느냐?', got: WELL },
        { type: 'cut', bg: 'bg_md', actors: [ME, PAL, elder('npc_md_elder')], lines: [
          [MDELDER, '다 같이 만세를 부르고 싶은데, 흔들 태극기가 모자라는구나.'],
          ['pal', '{name}야, 우리가 화가가 되어서 도와주자!'],
          ['hero', '네! 저희가 태극기를 그려 올게요!'],
          [MDELDER, '고맙구나. 저쪽 빨랫줄에 흰 천이 있단다.'],
        ] },
        walk('md', 'md_cloth', '🧺', '흰 천 가지러 가기', '빨랫줄에서 <b>흰 천</b>을 찾아요.'),
        { type: 'write', word: '태극기', item: '🇰🇷', npc: 'pal', who: 'narr', line: '흰 천에 그릴 <b>태극기</b>를 써요.' },
        { type: 'use', title: '🖌️ 태극기 그리기', bg: 'bg_md', art: 'prop_cloth_0', tools: [
          { item: '🖌️', name: '붓', hint: '<b>붓</b>을 끌어다 흰 천에 태극기를 그려요.', done: '쓱쓱! 멋진 태극기가 됐어요!', to: 'prop_taegeukgi' },
        ] },
        walk('md', 'md_elder', '🙌', '할아버지께 태극기 가져가기', '태극기를 다 그렸어요! <b>할아버지</b>께 가져가요.'),
        { type: 'write', word: '만세', item: '🙌', npc: '할아버지', who: MDELDER, line: '다 같이 외쳐 보자꾸나. <b>만세</b>를 써 보렴!', got: '대한 독립 만세! 만세!' },
        { type: 'cut', bg: 'bg_md', actors: [ME, PAL, A('prop_taegeukgi', 24, 50, 38, 'float'), elder('npc_md_elder')], lines: [
          ['narr', '온 마을 사람들이 태극기를 흔들며 만세를 불렀어요.'],
          [MDELDER, '훌륭한 꼬마 화가들, 고맙다! 오늘을 오래오래 기억하렴.'],
        ] },
        home('{name}는 태극기를 볼 때마다 오늘을 떠올리기로 했어요.'),
        { type: 'end' },
      ],
    },
  ];

  // ── 세계 여행: 단짝과 비행기를 타고 가서, 이름난 곳을 구경하고 그 나라 음식을 먹는다 ──
  const TRIP_DAY = '오늘은 단짝과 함께 비행기를 타고 여행을 떠나는 날이에요.', TAKEOFF = '부웅~ 비행기가 대한민국을 떠나 하늘로 날아올랐어요.';
  const WOW = '우와, 정말 멋지다!', PHOTO = '찰칵! 멋진 사진을 찍었어요!', HUNGRY = '꼬르륵… {name}야, 나 배고파!';
  const YUM = '냠냠! 정말 맛있어요!', SHARE = '이번엔 단짝에게도 하나 나눠 줘요.', YUM2 = '단짝도 냠냠! 아주 좋아해요!';
  const STAMP = '여권에 여행 도장을 꾹! 찍었어요.', BACK = '비행기를 타고 대한민국으로 돌아왔어요.';
  Object.assign(window.STORY_EM, { '📸': 'item_camera', '🥟': 'item_mandu', '🍣': 'item_sushi', '🥖': 'item_baguette', '🍕': 'item_pizza', '🥙': 'item_flatbread', '🍔': 'item_burger' });
  /* 여행 한 편. cc 나라 줄임말(지도·그림 이름), sky 하늘길 지도와 from → to 자리(%), sight 구경할 곳, spot 그 그림 이름, write 따라 쓸 낱말(없으면 sight),
     food 먹거리와 그림말 fi, guide 길잡이 동물, hello 인사, facts 구경할 곳 이야기 둘, eat 먹거리 이야기, bye 헤어지는 인사 */
  const trip = (step, o) => {
    const g = { npc: o.guide, icon: o.icon, art: `npc_${o.cc}_guide`, voice: o.voice };
    const bg = `bg_${o.cc}`, here = [ME, PAL, A(g.art, o.gh || 32)], follow = ['pal', `${o.cc}_guide`], word = o.write || o.sight;
    return {
      id: `tr${step}`, step, tag: o.land, name: o.name, focus: `${word} · ${o.food} 쓰기`, theme: 'forest', guide: 'byeol', icon: o.icon,
      reward: { item: '📸', label: `${o.land} 여행 사진`, stars: 20 },
      steps: [
        { type: 'cut', bg: 'bg_airport', actors: [ME, PAL], lines: [
          ['narr', TRIP_DAY], ['narr', `이번에 갈 나라는 <b>${o.land}</b>${jo(o.land, '이에요', '예요')}.`], ['pal', GO],
        ], choice: '응, 출발!' },
        { type: 'cut', bg: o.sky, fly: { from: o.from, to: o.to, toName: o.land }, lines: [['narr', TAKEOFF], ['narr', o.far]] },
        { type: 'cut', bg: 'bg_airport', actors: here, lines: [
          ['narr', `드디어 ${o.land}에 도착했어요!`], [g, o.hello], [g, `내가 <b>${o.sight}</b>까지 데려다줄게!`],
        ] },
        walk(o.cc, `${o.cc}_${o.spot}`, o.icon, `${o.sight} 구경 가기`, `길을 따라 <b>${o.sight}</b>까지 걸어가요.`, { follow }),
        { type: 'cut', bg, actors: here, lines: [[g, o.facts[0]], [g, o.facts[1]], ['hero', WOW]] },
        { type: 'write', word, item: '📸', npc: o.guide, who: g, line: `우리 사진 찍자! <b>${word}</b>${jo(word, '을', '를')} 써 봐!`, got: PHOTO },
        { type: 'cut', bg, actors: here, lines: [['pal', HUNGRY], [g, o.eat]] },
        walk(o.cc, `${o.cc}_stall`, o.fi, `${o.food} 가게 찾아가기`, `맛있는 냄새를 따라 <b>${o.food}</b> 가게로 가요.`, { follow }),
        { type: 'write', word: o.food, item: o.fi, npc: o.guide, who: g, line: `<b>${o.food}</b>${jo(o.food, '을', '를')} 쓰면 맛있는 ${o.food}${jo(o.food, '이', '가')} 나와!` },
        { type: 'use', title: `${o.fi} ${o.food} 먹기`, bg, art: 'hero', tools: [
          { item: o.fi, name: o.food, hint: `<b>${o.food}</b>${jo(o.food, '을', '를')} 끌어다 냠냠 먹어요.`, done: YUM, to: 'pal' },
          { item: o.fi, name: o.food, hint: SHARE, done: YUM2 },
        ] },
        { type: 'cut', bg, actors: here, lines: [[g, o.bye], ['narr', STAMP]] },
        { type: 'cut', bg: 'bg_airport', actors: [ME, PAL], lines: [['narr', BACK], ['narr', GOOD_DAY]] },
        { type: 'end' },
      ],
    };
  };
  window.STORY_TRIP = [
    trip(1, { cc: 'cn', land: '중국', name: '만리장성과 만두', icon: '🐼', sky: 'bg_map_asia', from: [52, 52], to: [22, 44],
      far: '서쪽으로 두 시간쯤 날아가면, 아주 넓은 나라 중국이에요.',
      guide: '판다 링링', voice: 'squirrel', hello: '니하오! 나는 판다 링링이야. 중국말로 "안녕"은 "니하오"야.',
      sight: '만리장성', spot: 'wall', facts: ['<b>만리장성</b>이야! 산을 따라 끝없이 이어진 아주아주 긴 성벽이지.', '옛날 사람들이 나라를 지키려고 돌을 하나하나 쌓았대.'],
      food: '만두', fi: '🥟', eat: '그럼 <b>만두</b>를 먹으러 가자! 중국에서는 설날에 온 가족이 만두를 빚어.',
      bye: '오늘 정말 즐거웠어! "짜이찌엔", 또 만나자는 뜻이야.' }),
    trip(2, { cc: 'jp', land: '일본', name: '후지산과 초밥', icon: '🗻', sky: 'bg_map_asia', from: [52, 52], to: [77, 56],
      far: '동쪽 바다를 건너 두 시간쯤 날아가면, 섬나라 일본이에요.',
      guide: '아기 사슴 모모', voice: 'rabbit', hello: '곤니치와! 나는 아기 사슴 모모야. 일본말로 "안녕"은 "곤니치와"야.',
      sight: '후지산', spot: 'fuji', facts: ['<b>후지산</b>이야! 일본에서 가장 높은 산이지.', '꼭대기에는 하얀 눈이 모자처럼 쌓여 있어.'],
      food: '초밥', fi: '🍣', eat: '그럼 <b>초밥</b>을 먹으러 가자! 밥 위에 생선을 올린 일본 음식이야.',
      bye: '오늘 정말 즐거웠어! "사요나라", 잘 가라는 뜻이야.' }),
    trip(3, { cc: 'fr', land: '프랑스', name: '에펠탑과 바게트', icon: '🗼', sky: 'bg_map_world', from: [86, 39], to: [14.5, 33],
      far: '서쪽으로 한참을 날아가면, 유럽에 있는 나라 프랑스예요.',
      guide: '수탉 코코', voice: 'hen', hello: '봉주르! 나는 수탉 코코야. 프랑스말로 "안녕"은 "봉주르"야.',
      sight: '에펠탑', spot: 'eiffel', facts: ['<b>에펠탑</b>이야! 쇠로 만든 아주 높은 탑이지.', '밤이 되면 불빛이 반짝반짝 켜져서 더 예뻐.'],
      food: '바게트', fi: '🥖', eat: '그럼 <b>바게트</b>를 먹으러 가자! 겉은 바삭하고 속은 쫄깃한 길쭉한 빵이야.',
      bye: '오늘 정말 즐거웠어! "오 르부아", 또 보자는 뜻이야.' }),
    trip(4, { cc: 'it', land: '이탈리아', name: '콜로세움과 피자', icon: '🍕', sky: 'bg_map_world', from: [86, 39], to: [21.5, 39],
      far: '서쪽으로 한참을 날아가면, 장화처럼 생긴 나라 이탈리아예요.',
      guide: '고양이 루나', voice: 'squirrel', hello: '차오! 나는 고양이 루나야. 이탈리아말로 "안녕"은 "차오"야.',
      sight: '콜로세움', spot: 'colosseum', facts: ['<b>콜로세움</b>이야! 아주 먼 옛날에 지은 둥근 경기장이지.', '수많은 사람이 모여서 경기를 구경했대.'],
      food: '피자', fi: '🍕', eat: '그럼 <b>피자</b>를 먹으러 가자! 피자는 이탈리아에서 처음 만든 음식이야.',
      bye: '오늘 정말 즐거웠어! "차오"는 헤어질 때도 쓰는 말이야. 차오!' }),
    trip(5, { cc: 'eg', land: '이집트', name: '피라미드와 빵', icon: '🐪', sky: 'bg_map_world', from: [86, 39], to: [31, 56],
      far: '서쪽으로 한참을 날아가면, 모래사막의 나라 이집트예요.',
      guide: '아기 낙타 사미', voice: 'tiger', gh: 34, hello: '마르하바! 나는 아기 낙타 사미야. 이집트말로 "안녕"은 "마르하바"야.',
      sight: '피라미드', spot: 'pyramid', facts: ['<b>피라미드</b>야! 아주 먼 옛날 임금님의 커다란 무덤이지.', '커다란 돌을 높이높이 쌓아서 만들었대.'],
      food: '빵', fi: '🥙', eat: '그럼 <b>빵</b>을 먹으러 가자! 이집트에서는 화덕에 구운 둥근 빵을 날마다 먹어.',
      bye: '오늘 정말 즐거웠어! "마앗살라마", 잘 가라는 뜻이야.' }),
    trip(6, { cc: 'us', land: '미국', name: '자유의 여신상과 햄버거', icon: '🗽', sky: 'bg_map_pacific', from: [8, 54], to: [88, 56],
      far: '동쪽으로 넓고 넓은 바다를 건너가면, 아주 큰 나라 미국이에요.',
      guide: '아기 독수리 샘', voice: 'tiger', hello: '헬로! 나는 아기 독수리 샘이야. 영어로 "안녕"은 "헬로"야.',
      sight: '자유의 여신상', spot: 'liberty', write: '자유', facts: ['<b>자유의 여신상</b>이야! 횃불을 높이 든 아주 커다란 동상이지.', '누구나 <b>자유</b>롭게 살자는 뜻이 담겨 있어.'],
      food: '햄버거', fi: '🍔', eat: '그럼 <b>햄버거</b>를 먹으러 가자! 빵 사이에 고기와 채소를 넣은 음식이야.',
      bye: '오늘 정말 즐거웠어! "굿바이", 잘 가라는 뜻이야.' }),
  ];
})();
