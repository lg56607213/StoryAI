/* 이야기 모험 — 화(chapter)마다 장면(step)을 차례로 이어 간다. AI 가 쓴 이야기도 이 모양으로 넣으면 된다.
   step 종류
     cut     : 그림 장면 + 대사. art 는 assets/ep1 의 그림 이름, scene 은 그림이 없을 때 쓰는 game.js 의 STAGES 이름.
               lines 는 [말하는 이, 대사]. {name} 은 주인공 이름.
     explore : 지도(maps.js)를 상하좌우로 걸어 다니며 target 을 찾아가면 다음으로.
               map·at 은 시작하는 지도와 자리, show 는 이 장면에만 나타나는 것, follow 는 따라오는 친구,
               talk 는 이 장면에서 친구가 하는 말, intro 는 [말하는 이, 첫 안내].
     write   : 낱말을 따라 써서 물건을 얻는다 (가방·약·밴드…). who 는 첫 안내를 말하는 이(없으면 단짝).
     care    : 치료 미니게임. tools 를 차례로 상처에 끌어다 놓는다.
     end     : 마무리 보상.
   말하는 이: narr(해설), hero(주인공), byeol·buri·kkamnyang·pado·choco(단짝), 그 밖에는 step 의 npc. */
(function () {
  const RABBIT = { npc: '아기 토끼', icon: '🐇', art: 'npc_rabbit', voice: 'rabbit' };
  const TURTLE = { npc: '거북이 할머니', icon: '🐢', art: 'npc_turtle', voice: 'turtle' };
  window.STORY = [
    {
      id: 's1', step: 1, name: '토끼를 구해라!', focus: '가방 · 약 · 밴드 쓰기', theme: 'forest', guide: 'byeol', free: true, icon: '🐰',
      reward: { item: '🐰', label: '토끼 친구', stars: 100 },
      steps: [
        { type: 'cut', art: 'cut_wake1', scene: 'room-morning', lines: [
          ['narr', '따르릉! 따르릉! 아침이 밝았어요.'],
        ] },
        { type: 'cut', art: 'cut_wake2', scene: 'room-morning', lines: [
          ['narr', '{name}가 기지개를 쭉 켜며 일어났어요.'],
          ['hero', '음~ 잘 잤다! 오늘은 무슨 일이 생길까?'],
        ] },
        { type: 'cut', art: 'cut_dress', scene: 'room-ready', lines: [
          ['narr', '{name}는 멋진 히어로 옷으로 갈아입었어요.'],
          ['hero', '짜잔! 히어로 {name}, 준비 끝!'],
        ] },
        { type: 'explore', map: 'room', at: [300, 570], goal: '장난감 상자까지 걸어가기', icon: '🧸', target: 'toybox',
          intro: ['narr', '화면을 누르면 {name}가 걸어가요. 반짝이는 <b>장난감 상자</b>까지 가 볼까요?'] },
        { type: 'cut', art: 'cut_portal', scene: 'room-portal', lines: [
          ['narr', '그때, 방 한쪽에서 반짝반짝 빛이 났어요!'],
          ['byeol', '{name}야, 안녕! 나는 별이야. 이건 옛날 세계로 가는 포탈이야.'],
          ['byeol', '옛날 세계에서 누가 도움을 기다리고 있대. 같이 가 볼래?'],
        ], choice: '응, 가자!' },
        { type: 'explore', map: 'room', goal: '포탈 안으로 들어가기', icon: '🌀', target: 'room_portal', show: { room_portal: true }, follow: ['byeol'],
          intro: ['byeol', '좋아! 저기 빙글빙글 도는 <b>포탈</b> 안으로 쏙 들어가자!'] },
        { type: 'cut', art: 'cut_jump', scene: 'room-portal', lines: [
          ['narr', '슈우웅~! {name}와 별이는 빛나는 포탈 속으로 날아갔어요.'],
        ] },
        { type: 'explore', map: 'village', at: [330, 830], goal: '숲속에서 나는 소리 찾기', icon: '👂', target: 'bush', follow: ['byeol'],
          intro: ['byeol', '여기가 옛날 세계 마을이야! 숲속에서 우는 소리가 들려. <b>오른쪽 숲</b>으로 가 보자!'] },
        { type: 'cut', art: 'cut_rabbit_hurt', scene: 'rabbit-hurt', npc: RABBIT, lines: [
          ['narr', '수풀 속에 아기 토끼가 웅크리고 있었어요.'],
          ['npc', '아야… 뛰다가 넘어져서 다리를 다쳤어. 너무 아파.'],
          ['hero', '저런! 내가 꼭 고쳐 줄게!'],
          ['byeol', '다친 다리에는 <b>약</b>을 바르고 <b>밴드</b>를 붙이면 돼. 먼저 물건을 담을 <b>가방</b>을 만들자!'],
        ] },
        { type: 'write', word: '가방', item: '🎒', npc: '별이', line: '글자를 써서 <b>가방</b>을 만들어 보자!' },
        { type: 'explore', map: 'forest', at: [1860, 840], goal: '마을 약방 할머니 찾아가기', icon: '🐢', target: 'turtle', show: { rabbit: 'hurt' }, follow: ['byeol'],
          intro: ['byeol', '가방이 생겼어! 마을 <b>약방</b>에 거북이 할머니가 계셔. 마을로 돌아가자!'] },
        { type: 'cut', art: 'cut_pharmacy', scene: 'pharmacy', npc: TURTLE, lines: [
          ['npc', '아이고, 토끼가 다쳤다고? 약이랑 밴드를 주마.'],
          ['npc', '그런데 여기서는 이름을 정확하게 써야 물건이 나타난단다. 한번 써 보렴!'],
        ] },
        { type: 'write', word: '약', item: '🧴', npc: '거북이 할머니', who: TURTLE, line: '<b>약</b>을 써 보렴! 상처에 바르는 약이란다.' },
        { type: 'write', word: '밴드', item: '🩹', npc: '거북이 할머니', who: TURTLE, line: '이번엔 <b>밴드</b>! 상처를 덮어 주는 밴드란다.' },
        { type: 'explore', map: 'village', at: [1400, 760], goal: '아기 토끼에게 돌아가기', icon: '🐇', target: 'rabbit', show: { rabbit: 'hurt' }, follow: ['byeol'],
          talk: { turtle: '조심해서 잘 치료해 주렴!' },
          intro: ['byeol', '약이랑 밴드를 다 얻었어! 숲속 아기 토끼에게 서둘러 가자!'] },
        { type: 'care', npc: RABBIT, tools: [
          { item: '🧴', name: '약', hint: '<b>약</b>을 상처에 쓱쓱 발라 주자! 약을 끌어다 상처에 놓아 봐.', done: '시원해… 덜 아파!' },
          { item: '🩹', name: '밴드', hint: '이제 <b>밴드</b>를 붙이자! 밴드를 상처 위로 끌어다 놓아 봐.', done: '와, 하나도 안 아파!' },
        ] },
        { type: 'cut', art: 'cut_rabbit_happy', scene: 'rabbit-happy', npc: RABBIT, lines: [
          ['npc', '다 나았어! 고마워, {name}야!'],
          ['npc', '나 {name}네 집에 놀러 가 보고 싶어!'],
          ['hero', '좋아! 같이 가자!'],
          ['byeol', '마을에 있는 <b>포탈</b>로 가면 집이야!'],
        ] },
        { type: 'explore', map: 'forest', at: [1840, 840], goal: '토끼와 함께 마을 포탈로 가기', icon: '🌀', target: 'village_portal', follow: ['byeol', 'rabbit'],
          talk: { turtle: '토끼를 잘 부탁한다!' },
          intro: ['byeol', '아기 토끼가 깡충깡충 따라와! 마을 왼쪽 끝 <b>포탈</b>까지 같이 가자.'] },
        { type: 'cut', art: 'cut_night', scene: 'room-night', npc: RABBIT, lines: [
          ['narr', '포탈을 지나자, 어느새 {name}의 방이었어요.'],
          ['npc', '여기가 {name}네 집이구나! 포근해~'],
          ['narr', '밤이 되자, {name}는 토끼와 함께한 하루를 떠올렸어요.'],
          ['narr', '가방을 만들고, 약을 바르고, 밴드를 붙여 주었던 일…'],
          ['narr', '{name}는 미소를 지으며 스르르 잠이 들었어요. 쿨쿨…'],
        ] },
        { type: 'end' },
      ],
    },
    { id: 's2', step: 2, name: '아기 용의 알', focus: '받침 낱말 · 불 피우기', theme: 'dino', guide: 'buri', icon: '🥚', soon: true, steps: [] },
    { id: 's3', step: 3, name: '바닷속 진주 찾기', focus: '쌍자음 낱말', theme: 'sea', guide: 'pado', icon: '🦪', soon: true, steps: [] },
  ];
})();
