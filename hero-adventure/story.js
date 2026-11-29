/* 이야기 모험 — 화(chapter)마다 장면(step)을 차례로 이어 간다. AI 가 쓴 이야기도 이 모양으로 넣으면 된다.
   step 종류
     cut     : 그림 장면 + 대사. scene 은 game.js 의 STAGES 이름, lines 는 [말하는 이, 대사]. {name} 은 주인공 이름.
     explore : 월드를 걸어 다니며 target 친구를 찾아가면 다음으로. spots 는 월드에 서 있는 친구들.
     write   : 낱말을 따라 써서 물건을 얻는다 (가방·약·밴드…).
     care    : 치료 미니게임. tools 를 차례로 상처에 끌어다 놓는다.
     end     : 마무리 보상.
   말하는 이: narr(해설), hero(주인공), byeol·buri·kkamnyang·pado·choco(단짝), 그 밖에는 step 의 npc 아이콘. */
(function () {
  const RABBIT = { npc: '토끼', icon: '🐇' };
  window.STORY = [
    {
      id: 's1', step: 1, name: '토끼를 구해라!', focus: '가방 · 약 · 밴드 쓰기', theme: 'forest', guide: 'byeol', free: true, icon: '🐰',
      reward: { item: '🐰', label: '토끼 친구', stars: 100 },
      steps: [
        { type: 'cut', scene: 'room-morning', lines: [
          ['narr', '따르릉! 아침이 밝았어요.'],
          ['narr', '{name}가 기지개를 쭉 켜며 일어났어요.'],
          ['hero', '음~ 잘 잤다! 오늘은 무슨 일이 생길까?'],
        ] },
        { type: 'cut', scene: 'room-portal', lines: [
          ['narr', '그때, 방 한쪽에서 반짝반짝 빛이 났어요!'],
          ['byeol', '{name}야, 안녕! 나는 별이야. 이건 옛날 세계로 가는 포탈이야.'],
          ['byeol', '옛날 세계 숲속에서 누가 도움을 기다리고 있대. 같이 가 볼래?'],
        ], choice: '응, 가자!' },
        { type: 'explore', theme: 'forest', name: '옛날 세계 숲속', goal: '숲속 둘러보기', target: 'bush',
          intro: '여기가 옛날 세계 숲속이야! 저기 <b>!</b> 표시가 있는 수풀에서 무슨 소리가 나. 가 볼까?',
          spots: [
            { id: 'bush', x: 62, icon: '🌿', label: '바스락 수풀' },
            { id: 'squirrel', x: 34, icon: '🐿️', label: '다람쥐', line: '숲속 깊은 곳에서 누가 우는 소리를 들었어!' },
          ] },
        { type: 'cut', scene: 'rabbit-hurt', npc: RABBIT, lines: [
          ['narr', '수풀 속에 아기 토끼가 웅크리고 있었어요.'],
          ['npc', '아야… 뛰다가 넘어져서 다리를 다쳤어. 아파서 걸을 수가 없어.'],
          ['hero', '저런! 내가 꼭 고쳐 줄게!'],
          ['byeol', '다친 다리에는 <b>약</b>을 바르고 <b>밴드</b>를 붙이면 돼. 먼저 물건을 담을 <b>가방</b>을 만들자!'],
        ] },
        { type: 'write', word: '가방', item: '🎒', npc: '별이', line: '글자를 써서 <b>가방</b>을 만들어 보자!' },
        { type: 'explore', theme: 'forest', name: '옛날 세계 숲속', goal: '약방 거북이 할머니 찾기', target: 'turtle', after: 'rabbit-wait',
          intro: '가방이 생겼어! 숲 끝에 <b>약방 거북이 할머니</b>가 계셔. 찾아가 보자!',
          spots: [
            { id: 'rabbit-wait', x: 62, icon: '🐇', label: '아기 토끼', line: '빨리 와 줘… 기다릴게!' },
            { id: 'turtle', x: 88, icon: '🐢', label: '약방 할머니' },
          ] },
        { type: 'cut', scene: 'pharmacy', npc: { npc: '거북이 할머니', icon: '🐢' }, lines: [
          ['npc', '아이고, 토끼가 다쳤다고? 약이랑 밴드를 주마.'],
          ['npc', '그런데 이 숲에서는 이름을 정확하게 써야 물건이 나타난단다. 한번 써 보렴!'],
        ] },
        { type: 'write', word: '약', item: '🧴', npc: '거북이 할머니', line: '<b>약</b>을 써 보자! 상처에 바르는 약이야.' },
        { type: 'write', word: '밴드', item: '🩹', npc: '거북이 할머니', line: '이번엔 <b>밴드</b>! 상처를 덮어 주는 밴드야.' },
        { type: 'explore', theme: 'forest', name: '옛날 세계 숲속', goal: '아기 토끼에게 돌아가기', target: 'rabbit-wait',
          intro: '약이랑 밴드를 다 얻었어! 아기 토끼에게 서둘러 가자!',
          spots: [
            { id: 'rabbit-wait', x: 62, icon: '🐇', label: '아기 토끼' },
            { id: 'turtle', x: 88, icon: '🐢', label: '약방 할머니', line: '조심해서 잘 치료해 주렴!' },
          ] },
        { type: 'care', npc: RABBIT, tools: [
          { item: '🧴', name: '약', hint: '<b>약</b>을 상처에 쓱쓱 발라 주자! 약을 끌어다 상처에 놓아 봐.', done: '시원해… 덜 아파!' },
          { item: '🩹', name: '밴드', hint: '이제 <b>밴드</b>를 붙이자! 밴드를 상처 위로 끌어다 놓아 봐.', done: '와, 하나도 안 아파!' },
        ] },
        { type: 'cut', scene: 'rabbit-happy', npc: RABBIT, lines: [
          ['npc', '다 나았어! 고마워, {name}야!'],
          ['npc', '나 {name}네 집에 놀러 가 보고 싶어. 저기 숲 입구에 집으로 가는 포탈이 있어!'],
          ['hero', '좋아! 같이 가자!'],
        ] },
        { type: 'explore', theme: 'forest', name: '옛날 세계 숲속', goal: '토끼와 함께 포탈로 가기', target: 'home', buddy: '🐇',
          intro: '아기 토끼가 따라와! 숲 입구의 <b>포탈</b>로 가면 집이야.',
          spots: [
            { id: 'home', x: 4, portal: true, label: '집으로 가는 포탈' },
            { id: 'turtle', x: 88, icon: '🐢', label: '약방 할머니', line: '토끼를 잘 부탁한다!' },
          ] },
        { type: 'cut', scene: 'room-night', npc: RABBIT, lines: [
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
