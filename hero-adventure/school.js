/* 마을 학교 — 놀이터 친구들이 같은 반 친구다. 요일마다 시간표가 다르고, 하루는 네 토막(등교와 1교시 → 쉬는 시간과 2교시 → 급식 → 청소와 알림장)으로 나뉜다.
   늦게 받는 파일(village.js extLoad). 수업 내용은 아이의 것에서 가져온다:
     · 둘째 시간은 보호자가 고른 교육 목표에서 날마다 돌아가며 정한다
     · 국어는 아직 배우지 않은 낱말부터, 수학은 덜 해 봤거나 도움을 많이 받은 셈부터, 영어는 영어 쪽에서 배운 낱말로
   8세부터: 학급 회의(금요일) · 학급 선거(달마다) · 마음 수업(따돌림 대처 · 다툼 중재). 숙제는 집에서 하고 다음에 선생님께 낸다(할 일 수첩의 한 가지).
   남과 견주는 점수 · 등수 · 순위는 없다. 선거 결과는 날짜로 정해지고, 누가 되든 모두에게 역할이 하나씩 있다.
   저장: save.town.sc = { days, d, day{d, done[]}, subj{과목:횟수}, pres, lunch, clean, kids{친구:횟수}, meet{k}, meetN, vote{k,ran,pick,win}, voteN, heart{id:횟수}, hw, hwA{d, subj, done, seed}, paid } */
(function () {
  'use strict';
  const D = window.VillageData, WD = window.WorldData, { C: CH, O, N, Q, K, RD, E } = D.H;
  let C = null;
  const DAY_STARS = 10, HW_STARS = 5;
  const at = (st, label, say, o) => Object.assign({ k: 'go', at: `sc_${st}`, label, say }, o);
  const mini = (st, label, say, m) => Object.assign({ k: 'go', at: `sc_${st}`, label, say, mini: m, run: (fin) => window.VWork.runMini(m, fin) });
  const ask = (step) => ({ k: 'ask', step });
  const U = (base, t1, t2) => { base.up = [t1 || t2, t2 || t1]; return base; };
  const TEACHER = { name: '담임 선생님', art: 'npc_sc_teacher', emoji: '👩‍🏫' };
  const KIDS = [['haneul', '하늘이'], ['boram', '보람이'], ['dodam', '도담이'], ['saebom', '새봄이'], ['narae', '나래'], ['hangyeol', '한결이']];
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  const SUBJ = {
    ko: { name: '국어', icon: '📖', say: '국어 시간이에요. 낱말을 잘 듣고, 읽고, 뜻을 생각해 봐요.' },
    math: { name: '수학', icon: '🔢', say: '수학 시간이에요. 천천히, 하나씩 세고 계산해 봐요.' },
    en: { name: '영어', icon: '🔤', say: '영어 시간이에요. 잘 듣고 따라 말해 봐요.' },
    manner: { name: '바른 생활', icon: '🙇', say: '바른 생활 시간이에요. 함께 지내는 예의를 생각해 봐요.' },
    nature: { name: '과학', icon: '🔬', say: '과학 시간이에요. 둘레를 살펴보고 까닭을 찾아봐요.' },
    eco: { name: '사회', icon: '🏪', say: '사회 시간이에요. 가게와 저금, 값에 대해 알아봐요.' },
    share: { name: '나눔', icon: '💛', say: '나눔 시간이에요. 함께 쓰고 서로 돕는 법을 생각해 봐요.' },
    habit: { name: '건강한 생활', icon: '🪥', say: '건강한 생활 시간이에요. 내 몸을 스스로 돌보는 법을 알아봐요.' },
  };
  const TABLE = [['habit', 'share'], ['ko', 'math'], ['en', 'manner'], ['math', 'nature'], ['ko', 'eco'], ['en', 'manner'], ['nature', 'habit']]; // 일~토
  const DAYNOTE = ['일요일은 복습하는 날이에요.', '', '', '', '', '', '토요일은 동아리 활동을 하는 날이에요.'];

  // ── 수업마다 쓰는 물음 ──────────────────────────────────────
  const PRESENT = [
    CH('발표하고 싶을 때는 어떻게 할까요?', [['🙋', '손을 들고 이름이 불릴 때까지 기다려요'], ['🗣️', '생각나면 바로 큰 소리로 말해요']], '손을 들고 차례를 기다리면 모두의 말이 잘 들려요.'),
    CH('친구가 발표하다가 틀렸어요. 어떻게 할까요?', [['👂', '끝까지 듣고, 놀리지 않아요'], ['😆', '틀렸다고 웃어요']], '틀려도 괜찮은 교실이어야 누구나 손을 들 수 있어요.'),
    U(CH('발표할 때는 어디를 보고 말할까요?', [['👀', '듣는 친구들을 보며 또박또박 말해요'], ['👟', '바닥을 보며 작게 말해요']], '듣는 사람을 보며 말하면 뜻이 더 잘 전해져요.'),
      CH('내 생각을 발표할 때 더 좋은 말은 무엇일까요?', [['💬', '저는 이렇게 생각해요. 왜냐하면… 하고 까닭을 말해요'], ['🤷', '그냥요 하고 말해요']], '생각에 까닭을 붙이면 듣는 사람이 이해하기 쉬워요.'),
      CH('친구의 발표와 내 생각이 달라요. 어떻게 말할까요?', [['🤝', '○○의 생각도 좋지만, 저는 조금 다르게 생각해요 하고 말해요'], ['🙅', '그건 틀렸어 하고 말해요'], ['🤐', '다르면 말하지 않아요']], '다른 생각을 말하는 것은 싸우는 것이 아니에요. 존중하며 말하면 돼요.')),
    CH('발표가 떨릴 때는 어떻게 하면 좋을까요?', [['🌬️', '숨을 크게 쉬고 천천히 시작해요'], ['🏃', '안 하겠다고 도망가요']], '누구나 떨려요. 천천히 시작하면 괜찮아져요.'),
  ];
  const BREAK = [
    CH('쉬는 시간에 가장 먼저 하면 좋은 것은 무엇일까요?', [['🚻', '화장실에 다녀오고 물을 마셔요'], ['🏃', '복도를 힘껏 뛰어요']], '쉬는 시간은 다음 수업을 준비하는 시간이기도 해요.'),
    CH('복도에서는 어떻게 다닐까요?', [['🚶', '오른쪽으로 걸어 다녀요'], ['🏃', '뛰어다녀요']], '복도에서 뛰면 모퉁이에서 부딪쳐 다쳐요.'),
    U(CH('혼자 앉아 있는 친구가 있어요. 어떻게 할까요?', [['🙋', '같이 놀자고 먼저 말해요'], ['🙈', '모른 척해요']], '먼저 건넨 한마디가 친구를 만들어요.'),
      CH('친구가 같이 놀기 싫다고 해요. 어떻게 할까요?', [['👌', '알겠어, 다음에 같이 놀자 하고 말해요'], ['😠', '억지로 끌고 가요']], '싫다는 말도 존중해요. 놀이는 둘 다 좋을 때 하는 거예요.')),
    CH('종이 울렸어요. 어떻게 할까요?', [['🪑', '하던 놀이를 멈추고 자리에 앉아요'], ['🎲', '한 판만 더 해요']], '약속한 시간을 지켜야 모두의 수업이 제때 시작돼요.'),
  ];
  const LINE = [
    CH('급식 줄에서는 어떻게 할까요?', [['🚶', '온 차례대로 한 줄로 서요'], ['💨', '친구 앞에 끼어들어요']], '줄은 온 차례대로 서요. 끼어들면 뒤에 선 모두가 기다려야 해요.'),
    CH('급식을 받기 전에 무엇을 할까요?', [['🧼', '손을 깨끗이 씻어요'], ['⚽', '공놀이를 해요']], '먹기 전에는 손부터 씻어요.'),
    CH('친구가 내 앞에 끼워 달라고 해요. 어떻게 할까요?', [['🙅', '뒤에 선 친구들이 있으니 뒤로 가서 서자고 해요'], ['👍', '친구니까 끼워 줘요']], '끼워 주면 뒤에 선 모든 친구가 손해를 봐요.'),
  ];
  const MEAL = [
    CH('싫어하는 반찬이 나왔어요. 어떻게 할까요?', [['🥄', '한 입이라도 먹어 봐요'], ['🗑️', '몰래 버려요']], '골고루 먹어야 튼튼해져요. 한 입부터 해 봐요.'),
    CH('밥을 먹을 때는 어떻게 할까요?', [['🪑', '자리에 앉아서 먹어요'], ['🏃', '돌아다니며 먹어요']], '돌아다니며 먹으면 목에 걸릴 수 있어요.'),
    CH('입에 음식이 있을 때 말하고 싶어요. 어떻게 할까요?', [['😋', '다 삼키고 나서 말해요'], ['🗣️', '씹으면서 말해요']], '삼키고 말하면 음식이 튀지 않아요.'),
    U(CH('밥을 받을 때 뭐라고 말할까요?', [['🙏', '감사합니다, 잘 먹겠습니다'], ['😶', '아무 말도 안 해요']], '밥을 지어 준 분들께 고마운 마음을 전해요.'),
      CH('음식을 남기지 않으려면 어떻게 할까요?', [['🍚', '먹을 만큼만 받고, 모자라면 더 받아요'], ['🏔️', '일단 많이 받아요']], '남긴 음식은 쓰레기가 돼요. 먹을 만큼만 받아요.'),
      K('mul', '우리 반 한 명이 하루에 남기는 음식이 {a}g이에요. {b}명이 남기면 모두 몇 g일까요?', { unit: 'g' })),
    CH('친구가 먹으면 안 되는 음식이 있대요. 어떻게 할까요?', [['🤝', '억지로 권하지 않고, 선생님께 알려 드려요'], ['🥜', '조금은 괜찮다고 먹여요']], '알레르기는 조금만 먹어도 크게 아플 수 있어요.'),
    CH('다 먹은 뒤에는 무엇을 할까요?', [['🧽', '식판을 정리하고 자리를 닦아요'], ['🏃', '그대로 두고 나가요']], '내가 쓴 자리는 내가 정리해요.'),
  ];
  const CLEAN = [
    { name: '창문 열고 책상 줄 맞추기', st: 'mydesk', step: CH('청소할 때 창문을 여는 까닭은 무엇일까요?', [['🌬️', '먼지가 밖으로 나가고 맑은 공기가 들어오게 하려고'], ['🐦', '새를 부르려고']], '환기를 하면 먼지가 빠져나가요.'), m: { title: '🪑 책상 줄 맞추기', art: 'sc_desk', emoji: '🪑', verb: '맞추기', steps: ['창문을 활짝 열어요', '책상을 바닥 줄에 맞춰요', '의자를 책상 밑에 넣어요', '서랍 속 쓰레기를 꺼내요'] } },
    { name: '칠판 닦기', st: 'board', step: CH('칠판은 어떻게 닦을까요?', [['⬇️', '위에서 아래로 차례차례 닦아요'], ['🌀', '아무렇게나 문질러요']], '차례를 정해 닦아야 빠진 곳이 없어요.'), m: { title: '🧽 칠판 닦기', art: 'sc_board', emoji: '🧽', verb: '닦기', steps: ['지우개로 위에서 아래로 지워요', '젖은 걸레로 한 번 닦아요', '분필 받침을 닦아요', '지우개를 털어 제자리에 둬요'] } },
    { name: '바닥 쓸기', st: 'mydesk', step: CH('바닥은 어느 쪽부터 쓸까요?', [['➡️', '안쪽에서 문 쪽으로 모아 가며 쓸어요'], ['🌀', '아무 데나 쓸어요']], '한쪽으로 모아 가며 쓸어야 먼지가 다시 흩어지지 않아요.'), m: { title: '🧹 바닥 쓸기', art: 'sc_broom', emoji: '🧹', verb: '쓸기', steps: ['안쪽 구석부터 쓸어요', '책상 밑도 쓸어요', '쓰레받기에 모아 담아요', '쓰레기통에 버려요'] } },
    { name: '쓰레기 나누어 버리기', st: 'broom', step: U(CH('다 마신 우유갑은 어떻게 버릴까요?', [['🥛', '헹궈서 펼친 다음 종이팩 통에 넣어요'], ['🗑️', '아무 통에나 넣어요']], '헹구고 펼쳐서 따로 모아야 다시 쓸 수 있어요.'),
      CH('분리배출의 네 가지 약속으로 알맞은 것은 무엇일까요?', [['♻️', '비우고, 헹구고, 떼고, 섞지 않아요'], ['🗑️', '모아서 한 봉지에 넣어요']], '내용물을 비우고, 헹구고, 딱지를 떼고, 종류별로 나눠요.')), m: { title: '♻️ 나누어 버리기', art: 'sc_broom', emoji: '♻️', verb: '나누기', steps: ['종이는 종이끼리 모아요', '플라스틱은 헹궈서 모아요', '우유갑은 펼쳐서 모아요', '나머지는 쓰레기통에 넣어요'] } },
    { name: '화분 물 주고 교실 정리하기', st: 'cubby', step: CH('함께 쓰는 교실은 누가 청소할까요?', [['🤝', '당번을 정해 모두가 돌아가며 해요'], ['🙅', '하고 싶은 사람만 해요']], '함께 쓰는 곳은 함께 돌봐요.'), m: { title: '🪴 교실 정리하기', art: 'sc_cubby', emoji: '🪴', verb: '정리하기', steps: ['화분의 흙을 만져 보고 물을 줘요', '사물함 문을 닫아요', '떨어진 물건의 주인을 찾아 줘요', '불을 끄고 문단속을 해요'] } },
  ];
  const KIDSAY = { haneul: ['그네 탈 때 생각나? 이따 놀이터에서 또 타자!', '나 오늘 일찍 일어나서 혼자 가방 쌌어.'], boram: ['이 그림 봐, 우리 반을 그렸어!', '급식에 내가 좋아하는 반찬 나오면 좋겠다.'], dodam: ['종이접기 같이 할래? 개구리 접는 법 알아.', '아까 발표 잘하더라. 멋졌어!'], saebom: ['나 어제 책 한 권 다 읽었어. 빌려줄까?', '우리 화분에 새잎이 났어. 봤어?'], narae: ['줄넘기 연습 같이 하자. 내가 세어 줄게.', '어제 넘어진 데는 이제 안 아파. 걱정해 줘서 고마워.'], hangyeol: ['수수께끼 낼게. 맞혀 봐!', '과학 시간에 본 것, 집에서도 해 봤어.'] };
  const TPL = { // 수학 시간의 셈 문제(숫자와 답은 grow.js CALC 가 만든다)
    mul: ['교실에 책상이 한 줄에 {a}개씩 {b}줄 있어요. 책상은 모두 몇 개일까요?', '개'], div: ['색종이 {a}장을 {b}명이 똑같이 나누어 가져요. 한 명이 몇 장씩 가질까요?', '장'], change: ['별 {p}개짜리 공책 {n}권을 사고 별 {pay}개를 냈어요. 거스름돈은 얼마일까요?', '개'],
    time: ['{h}시 {m}분에 수업을 시작해서 {d}분 동안 해요. 몇 시 몇 분에 끝날까요?', ''], left: ['도서실에 책이 {have}권 있어요. 1반이 {a}권, 2반이 {b}권을 빌려 갔어요. 남은 책은 몇 권일까요?', '권'], sum3: ['줄넘기를 {a}번, {b}번, {c}번 했어요. 모두 몇 번일까요?', '번'],
    elapsed: ['체육 시간은 {from}부터 {to}까지예요. 모두 몇 분일까요?', '분'], ttnext: ['지금은 {now}이에요. 학교 버스가 떠나는 시각은 {list}이에요. 다음 버스까지 몇 분 남았을까요?', '분'], votes: ['우리 반 {n}명이 투표했어요. 가 의견에 {a}표, 나 의견에 {b}표가 나왔어요. 다 의견은 몇 표일까요?', '표'],
    frac: ['우리 반 {t}명 가운데 {d}분의 {n}이 안경을 썼어요. 안경을 쓴 친구는 몇 명일까요?', '명'], pct: ['별 {p}개짜리 물감을 {r}% 싸게 팔아요. 얼마에 살 수 있을까요?', '개'], pctof: ['우리 학교 학생은 {p}명이에요. 그 가운데 {r}%가 걸어서 와요. 걸어오는 학생은 몇 명일까요?', '명'],
    avg: ['줄넘기 기록이 {a}번, {b}번, {c}번, {d}번이에요. 평균은 몇 번일까요?', '번'], ratio: ['파랑 물감 {b}숟갈에 노랑 물감 {a}숟갈을 섞어 초록을 만들어요. 파랑을 {x}숟갈 넣으면 노랑은 몇 숟갈 넣을까요?', '숟갈'], unit: ['첫째 가게는 연필 {n1}자루에 별 {p1}개, 둘째 가게는 {n2}자루에 별 {p2}개예요. 어느 가게가 더 쌀까요?', ''],
    fare: ['현장 학습에 어른 {a}명, 어린이 {c}명이 가요. 버스 요금은 어른 별 {pa}개, 어린이 별 {pc}개예요. 모두 얼마일까요?', '개'],
  };
  const KINDS = [['mul', 'div', 'change', 'time', 'left', 'sum3', 'elapsed', 'ttnext', 'votes'], ['mul', 'div', 'change', 'time', 'left', 'elapsed', 'ttnext', 'votes', 'frac', 'pct', 'pctof', 'avg', 'ratio', 'unit', 'fare']];
  const EN_BASIC = [E('apple', ['banana', 'water'], '🍎', '사과'), E('dog', ['cat', 'bird'], '🐶', '강아지'), E('red', ['blue', 'green'], '🔴', '빨강'), E('book', ['bag', 'desk'], '📕', '책'), E('sun', ['moon', 'star'], '☀️', '해'), E('hello', ['goodbye', 'thank you'], '👋', '안녕')];

  // ── 8세부터: 마음 수업(따돌림 대처 · 다툼 중재) ──────────────
  const HEART = [
    { id: 'alone', name: '혼자 남은 친구', icon: '🧍', intro: '요즘 쉬는 시간마다 한 친구만 혼자 앉아 있어요. 다른 아이들이 그 친구만 빼고 놀기로 했대요.',
      steps: [CH('여럿이 한 친구만 일부러 빼고 노는 것을 무엇이라고 할까요?', [['🚫', '따돌림이에요'], ['🎲', '그냥 놀이예요'], ['🤷', '그 친구 탓이에요']], '일부러 한 사람을 빼는 것은 따돌림이에요. 장난이 아니에요.'),
        U(CH('그 친구에게 내가 할 수 있는 일은 무엇일까요?', [['🙋', '옆에 가서 같이 놀자고 말해요'], ['😶', '나도 빠질까 봐 가만히 있어요'], ['👉', '저리 가라고 해요']], '한 명만 다가가도 그 친구는 혼자가 아니게 돼요.'), null,
          RD('"따돌리지는 않았어. 그냥 보고만 있었지." — 지켜보기만 한 민우의 말', '보고만 있는 것은 따돌림에 어떤 영향을 줄까요?', [['👥', '말리는 사람이 없으면 따돌림이 계속되기 쉬워요'], ['👌', '아무 영향도 없어요'], ['👍', '따돌림을 줄여 줘요']], '지켜보기만 하는 사람이 많을수록 따돌림은 오래가요. 한 사람의 말이 흐름을 바꿔요.')),
        CH('말렸더니 "너도 빼 버린다"고 해요. 어떻게 할까요?', [['🧑‍🏫', '혼자 맞서지 않고 선생님이나 부모님께 알려요'], ['🙊', '무서우니 다시는 말하지 않아요'], ['👊', '싸워서 이겨요']], '어른에게 알리는 것은 고자질이 아니라 모두를 지키는 일이에요.')] },
    { id: 'chat', name: '단체 대화방에서', icon: '💬', intro: '반 친구들의 단체 대화방에서 누군가 한 친구의 흉을 보기 시작했어요. 다른 아이들도 웃는 그림을 올려요.',
      steps: [CH('대화방에서 친구 흉을 보는 글이 올라왔어요. 어떻게 할까요?', [['✋', '맞장구치지 않고, 그만하자고 말해요'], ['😆', '나도 웃는 그림을 올려요'], ['📤', '다른 방에 퍼 날라요']], '웃어 주는 것도 함께 괴롭히는 것이 돼요.'),
        U(CH('화면으로 하는 말은 얼굴을 보고 하는 말과 무엇이 다를까요?', [['📱', '오래 남고 멀리 퍼져서 더 크게 아플 수 있어요'], ['🫥', '금방 사라져서 괜찮아요']], '한번 올린 글은 지워도 누군가 가지고 있을 수 있어요.'), null,
          RD('한 번 올린 글과 사진은 지워도 다른 사람이 저장했을 수 있습니다. 그래서 올리기 전에 "이 글을 그 친구가 보면 어떨까?"를 먼저 생각합니다.', '글을 올리기 전에 스스로 물어볼 것으로 알맞은 것은 무엇일까요?', [['💭', '그 친구가 보면 어떤 마음일까?'], ['👍', '좋아요를 몇 개 받을까?'], ['⏱️', '얼마나 빨리 올릴 수 있을까?']], '올리기 전의 한 번의 생각이 큰 상처를 막아요.')),
        CH('괴롭히는 글이 계속 올라와요. 무엇을 해야 할까요?', [['📸', '화면을 남겨 두고 부모님이나 선생님께 보여 드려요'], ['🗑️', '아무 말 없이 방을 나가기만 해요'], ['⚔️', '똑같이 흉보는 글로 갚아 줘요']], '남겨 둔 화면은 어른이 도울 때 꼭 필요해요.')] },
    { id: 'fight', name: '두 친구의 다툼', icon: '⚖️', intro: '하늘이와 한결이가 공을 서로 먼저 맡았다며 다투고 있어요. 둘 다 나에게 자기 편을 들어 달래요.',
      steps: [CH('다툼을 말릴 때 가장 먼저 할 일은 무엇일까요?', [['👂', '두 친구의 이야기를 차례로 끝까지 들어요'], ['👉', '더 친한 친구 편을 들어요'], ['📣', '둘 다 잘못했다고 소리쳐요']], '한쪽 말만 들으면 공평할 수 없어요. 둘 다 들어요.'),
        U(CH('화가 난 친구에게 어떻게 말해 주면 좋을까요?', [['💬', '속상했겠다, 무슨 일이 있었는지 말해 줄래? 하고 물어요'], ['😤', '별것도 아닌데 왜 화를 내 하고 말해요']], '마음을 먼저 알아주면 화가 가라앉아요.'), null,
          CH('"너는 맨날 네 마음대로야!" 대신 쓸 수 있는 말은 무엇일까요?', [['🗣️', '네가 말없이 공을 가져가서 나는 속상했어'], ['🗯️', '너는 정말 나쁜 애야'], ['🤐', '아무 말도 안 하고 참기만 해요']], '"너는…" 대신 "나는 …해서 속상했어"라고 말하면 상대가 덜 방어해요.')),
        CH('둘 다 공을 쓰고 싶어 해요. 어떤 방법이 좋을까요?', [['🤝', '차례를 정하거나 같이 하는 놀이를 함께 찾아요'], ['🏆', '힘센 친구가 가져요'], ['🚫', '아무도 못 쓰게 숨겨요']], '둘 다 받아들일 수 있는 방법을 스스로 찾게 돕는 것이 중재예요.')] },
    { id: 'me', name: '내가 힘들 때', icon: '🫂', intro: '만약 친구들이 나를 놀리거나 끼워 주지 않는다면 어떻게 해야 할까요? 오늘은 나를 지키는 법을 배워요.',
      steps: [CH('친구들이 나를 따돌려요. 그것은 누구의 잘못일까요?', [['💛', '내 잘못이 아니에요. 따돌리는 행동이 잘못이에요'], ['😢', '내가 못나서 그래요']], '어떤 까닭으로도 따돌림은 당하는 사람의 잘못이 아니에요.'),
        CH('괴롭힘을 당할 때 어떻게 말하면 좋을까요?', [['✋', '하지 마, 나는 그게 싫어 하고 또렷하게 말해요'], ['😶', '아무 말 없이 참기만 해요'], ['👊', '때려서 갚아 줘요']], '싫다는 말을 또렷하게 하는 것은 나를 지키는 첫걸음이에요.'),
        U(CH('혼자 견디기 힘들 때는 누구에게 말할까요?', [['🧑‍🏫', '부모님, 선생님처럼 믿을 수 있는 어른에게 말해요'], ['🤐', '아무에게도 말하지 않아요']], '도움을 청하는 것은 약한 것이 아니라 용기 있는 일이에요.'), null,
          RD('도움을 청할 때는 ① 언제 ② 어디서 ③ 누가 ④ 어떤 일을 했는지 적어 두면 좋습니다. 여러 번 있었다면 날짜도 함께 적습니다.', '이렇게 적어 두는 까닭은 무엇일까요?', [['📝', '어른이 정확히 알고 도울 수 있어서'], ['🏆', '누가 더 잘 쓰는지 겨루려고'], ['🗑️', '나중에 버리려고']], '정확한 기록은 어른이 빠르고 바르게 돕는 데 큰 힘이 돼요.'))] },
    { id: 'name', name: '별명 놀림', icon: '🏷️', intro: '새봄이는 친구들이 부르는 별명이 싫대요. 그런데 친구들은 "장난인데 뭐" 하고 계속 불러요.',
      steps: [CH('장난과 괴롭힘은 어떻게 다를까요?', [['🙂', '장난은 둘 다 즐겁고, 괴롭힘은 한쪽이 싫어해요'], ['🤷', '똑같아요'], ['😆', '많이 웃으면 장난이에요']], '상대가 싫어하면 그것은 장난이 아니에요.'),
        CH('친구가 그 별명이 싫다고 했어요. 어떻게 할까요?', [['🙇', '미안해, 이제 안 부를게 하고 이름을 불러요'], ['😜', '재미있으니 계속 불러요']], '싫다는 말을 들으면 바로 멈춰요.'),
        U(CH('친구의 생김새를 가지고 말해도 될까요?', [['🚫', '안 돼요. 겉모습을 놀리는 말은 오래 아파요'], ['👌', '사실이면 괜찮아요']], '사실이어도 상처가 되는 말은 하지 않아요.'), null,
          CH('다른 친구들이 계속 그 별명을 불러요. 내가 할 수 있는 말은 무엇일까요?', [['🗣️', '새봄이가 싫대. 이름으로 부르자'], ['🙊', '나만 안 부르면 되니까 가만히 있어요'], ['😆', '같이 불러요']], '한 사람이 바르게 말하면 다른 친구들도 따라오기 쉬워요.'))] },
    { id: 'sorry', name: '다툰 뒤 화해하기', icon: '🤝', intro: '어제 보람이와 말다툼을 하고 헤어졌어요. 오늘 교실에서 만났는데 서로 눈을 피하고 있어요.',
      steps: [O('진심으로 사과하는 차례예요.', [['👀', '무엇을 잘못했는지 말해요'], ['💬', '미안하다고 말해요'], ['🤝', '다음에는 어떻게 할지 약속해요']]),
        CH('"미안, 됐지?" 하고 말하면 사과가 될까요?', [['🙅', '아니요, 무엇이 미안한지 말하고 진심을 담아야 해요'], ['👌', '미안이라고 했으니 됐어요']], '사과는 말보다 마음이에요. 무엇이 미안한지 말해요.'),
        U(CH('친구가 사과했는데 아직 마음이 안 풀려요. 어떻게 할까요?', [['💬', '사과해 줘서 고마워, 조금만 시간이 필요해 하고 말해요'], ['😡', '절대 안 받아 준다고 해요']], '마음이 풀리는 데는 시간이 걸릴 수 있어요. 솔직하게 말하면 돼요.'), null,
          CH('내 잘못도 있고 친구 잘못도 있어요. 어떻게 할까요?', [['🙇', '내 잘못부터 먼저 사과해요'], ['⏳', '친구가 먼저 사과할 때까지 기다려요'], ['📊', '누가 더 잘못했는지 따져요']], '먼저 사과하는 사람이 지는 것이 아니에요.'))] },
  ];
  const AGENDA = [
    { ask: '쉬는 시간에 교실 공을 어떻게 쓸지 정해요.', opts: [['📅', '요일마다 모둠이 돌아가며 써요'], ['⏱️', '한 번에 5분씩 차례로 써요'], ['🤝', '다 같이 하는 놀이를 해요']] },
    { ask: '교실 화분에 물 주는 일을 어떻게 할지 정해요.', opts: [['👥', '짝끼리 돌아가며 당번을 해요'], ['🙋', '하고 싶은 친구가 손을 들어요'], ['📅', '번호 차례로 하루씩 해요']] },
    { ask: '봄 소풍을 어디로 갈지 정해요.', opts: [['🌳', '마을 공원'], ['🏖️', '바닷가'], ['🌲', '숲길 전망대']] },
    { ask: '우리 반 약속을 하나 더 만들어요.', opts: [['👂', '친구가 말할 때 끝까지 듣기'], ['🙋', '혼자 있는 친구에게 먼저 말 걸기'], ['🧹', '내 자리는 내가 치우기']] },
  ];
  const ROLES = ['칠판 도우미', '우유 도우미', '식물 도우미', '책 정리 도우미', '불 끄기 도우미', '줄 서기 도우미'];
  const PLEDGE = [['📚', '교실에 학급 문고를 만들어 책을 돌려 읽겠습니다'], ['🤝', '혼자 있는 친구가 없도록 놀이 모임을 열겠습니다'], ['🧹', '청소 당번표를 공평하게 다시 만들겠습니다'], ['🎵', '금요일마다 함께 부를 노래를 정하겠습니다']];
  const BAD_PLEDGE = ['🍭', '날마다 숙제를 없애고 사탕을 나눠 주겠습니다'];

  // ── 기록 ───────────────────────────────────────────────────
  function sc() {
    const t = C.T(); if (!t.sc || typeof t.sc !== 'object') t.sc = {};
    const s = t.sc;
    ['day', 'subj', 'kids', 'meet', 'vote', 'heart'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
    if (s.day.d !== C.today()) s.day = { d: C.today(), done: [] };
    if (!Array.isArray(s.day.done)) s.day.done = [];
    return s;
  }
  const tier = () => window.Grow.tier();
  const age = () => C.T().edu.age;
  const dow = () => new Date(`${C.today()}T12:00:00`).getDay();
  /** 오늘의 두 과목: 첫째는 요일 시간표, 둘째는 보호자가 고른 목표에서 날마다 돌아가며 */
  function subjects() {
    const t = C.T(), w = dow(), base = TABLE[w].slice(), goals = (t.edu.goals || []).filter((g) => SUBJ[g]);
    if (goals.length) { const n = C.dayNo(C.today()); let g = goals[n % goals.length]; if (g === base[0] && goals.length > 1) g = goals[(n + 1) % goals.length]; if (g !== base[0]) base[1] = g; }
    return base;
  }
  const meetDay = () => tier() > 0 && dow() === 5;
  /** 과목 하나의 수업 물음 n개 — 아이의 진도에서 고른다 */
  function lesson(subj, n, salt) {
    const t = C.T(), a = age(), lo = a >= 4 ? a : 0, seed = `${C.today()}|${subj}|${salt}`, h = (x) => C.hash(`${seed}|${x}`);
    if (subj === 'math') {
      if (!tier()) { const out = []; for (let i = 0; i < n; i++) { const r = h(i); if (a <= 1) { const k = 2 + (r % (a ? 6 : 4)); out.push(N('모두 몇 개일까요? 하나씩 세어 봐요.', ['🍎', '⭐', '🐥', '🌼'][r % 4], k)); } else { const x = 1 + (r % (a === 2 ? 5 : 9)), y = 1 + ((r >>> 5) % (a === 2 ? 4 : 9)); if (a === 3 && (r >>> 9) % 2) { const big = x + y; out.push(Q(`${big} 빼기 ${y}는 얼마일까요?`, x, `${big} ➖ ${y}`)); } else out.push(Q(`${x} 더하기 ${y}는 얼마일까요?`, x + y, `${x} ➕ ${y}`)); } } return out; }
      const st = (t.gw && t.gw.kind) || {}, score = (k) => { const s = st[k] || [0, 0], all = s[0] + s[1]; return all ? (s[0] / all) * 10 + Math.min(all, 10) : -1; }; // 안 해 본 것 → 도움을 많이 받은 것 → 덜 해 본 것
      return KINDS[tier() - 1].slice().sort((x, y) => score(x) - score(y) || (h(x) % 97) - (h(y) % 97)).slice(0, n).map((k) => K(k, TPL[k][0], Object.assign({ g: 'math' }, TPL[k][1] ? { unit: TPL[k][1] } : null, /graph/.test(k) ? { what: '요일별 읽은 책(쪽)' } : null)));
    }
    if (subj === 'en') {
      const r = window.EnBoot && window.EnBoot.request && window.EnBoot.request(salt === 'hw' ? 1 : 0, C.dayNo(C.today()), a);
      if (r && r.steps && r.steps.length) return r.steps.slice(0, n);
      return EN_BASIC.slice().sort((x, y) => (h(x.word) % 97) - (h(y.word) % 97)).slice(0, n);
    }
    let pool = [];
    D.REQUESTS.filter((r) => r.g === subj && r.age <= a && r.age >= lo).forEach((r) => r.steps.forEach((s) => { if (s.t !== 'gather' && s.t !== 'shape') pool.push(s); }));
    if (!pool.length) D.REQUESTS.filter((r) => r.g === subj && r.age <= 3).forEach((r) => r.steps.forEach((s) => { if (s.t !== 'gather' && s.t !== 'shape') pool.push(s); }));
    const seen = new Set(); pool = pool.filter((s) => { const k = s.word || s.ask || s.tpl; if (seen.has(k)) return false; seen.add(k); return true; });
    const known = t.stat.words || {};
    pool.sort((x, y) => (subj === 'ko' ? (x.word && known[x.word] ? 1 : 0) - (y.word && known[y.word] ? 1 : 0) : 0) || (h(x.word || x.ask || x.tpl) % 997) - (h(y.word || y.ask || y.tpl) % 997)); // 국어: 아직 안 배운 낱말이 먼저
    return pool.slice(0, n);
  }

  // ── 하루의 네 토막 ─────────────────────────────────────────
  const BLOCKS = [{ id: 'b1', name: '등교와 첫째 시간', icon: '🌅' }, { id: 'b2', name: '쉬는 시간과 둘째 시간', icon: '🔔' }, { id: 'b3', name: '급식 시간', icon: '🍱' }, { id: 'b4', name: '청소와 알림장', icon: '🧹' }];
  const pickOf = (list, salt) => list[C.hash(`${C.today()}|${salt}`) % list.length];
  const buddyToday = () => KIDS[C.dayNo(C.today()) % KIDS.length];
  const dutyToday = () => CLEAN[C.dayNo(C.today()) % CLEAN.length];
  const lessonStages = (subj, n, salt) => lesson(subj, n, salt).map((s) => ({ k: 'ask', step: Object.assign({}, s, { g: s.g || subj }), g: subj }));
  function blockDef(i) {
    const s = sc(), B = BLOCKS[i], [s1, s2] = subjects(), w = dow(), T1 = { whoName: TEACHER.name };
    let stages = [], intro = '', done = '';
    if (i === 0) {
      intro = '학교에 왔어요! 가방을 넣고, 선생님께 인사하고, 시간표를 보고 자리에 앉아요.';
      done = `${SUBJ[s1].name} 시간을 마쳤어요! 손을 들고 발표한 것, 참 멋졌어요.`;
      stages = [at('cubby', '🎒 가방 넣고 실내화 신기', '가방을 사물함에 넣고 실내화로 갈아 신었어요.'),
        at('teacher', '🙇 선생님께 인사하기', '어서 와요! 오늘도 즐겁게 배워 봐요.', T1),
        at('timetable', '📅 시간표 보기', `${WEEK[w]}요일이에요. 오늘은 ${SUBJ[s1].name}${C.batchim(SUBJ[s1].name) ? '과' : '와'} ${SUBJ[s2].name}${C.eul(SUBJ[s2].name).slice(-1)} 배워요.${DAYNOTE[w] ? ` ${DAYNOTE[w]}` : ''}`),
        at('mydesk', '🪑 내 자리에 앉기', '허리를 펴고 바르게 앉았어요. 책과 연필을 꺼내요.'),
        at('teacher', `${SUBJ[s1].icon} ${SUBJ[s1].name} 수업 듣기`, SUBJ[s1].say, T1)].concat(lessonStages(s1, 3, 'a'), [ask(pickOf(PRESENT, 'pres')),
        mini('board', '🙋 손 들고 발표하기', '또박또박 잘 말했어요. 친구들이 손뼉을 쳐요!', { title: '🙋 발표하기', art: 'sc_board', emoji: '🙋', verb: '하기', steps: ['손을 번쩍 들어요', '이름이 불리면 일어서요', '친구들을 보며 또박또박 말해요', '"제 발표를 들어 주셔서 고맙습니다" 하고 인사해요', '다음 친구의 발표도 끝까지 들어요'] })]);
    } else if (i === 1) {
      const kd = buddyToday(), line = KIDSAY[kd[0]][C.dayNo(C.today()) % 2];
      intro = '딩동댕! 쉬는 시간이에요. 화장실에 다녀오고, 친구와 이야기도 나눠요.';
      done = `${SUBJ[s2].name} 시간까지 마쳤어요! 쉬는 시간에 잘 쉬어야 수업에도 힘이 나요.`;
      stages = [ask(pickOf(BREAK, 'brk')), Object.assign(at(`kid_${kd[0]}`, `💬 ${kd[1]}${C.batchim(kd[1]) ? '과' : '와'} 이야기하기`, line, { whoName: kd[1], kid: kd[0] })),
        at('mydesk', '🪑 종이 울리면 자리에 앉기', '종이 울리자 바로 자리에 앉았어요.'),
        at('teacher', `${SUBJ[s2].icon} ${SUBJ[s2].name} 수업 듣기`, SUBJ[s2].say, T1)].concat(lessonStages(s2, 3, 'b'));
    } else if (i === 2) {
      intro = '점심시간이에요! 손을 씻고, 줄을 서서 급식을 받고, 맛있게 먹어요.';
      done = '급식을 맛있게 먹고 식판도 정리했어요! 골고루 먹으면 몸도 마음도 튼튼해져요.';
      stages = [ask(pickOf(LINE, 'line')),
        mini('lunch', '🍱 줄 서서 급식 받기', '감사합니다, 잘 먹겠습니다!', { title: '🍱 급식 받기', art: 'sc_lunch', emoji: '🍱', verb: '받기', steps: ['차례대로 줄을 서요', '식판을 두 손으로 들어요', '밥과 국을 받아요', '반찬은 먹을 만큼 받아요', '"감사합니다" 하고 인사해요'] }),
        at('ltable', '🍽️ 자리에 앉아 먹기', '친구들과 나란히 앉아 맛있게 먹어요.'), ask(pickOf(MEAL, 'm1')), ask(pickOf(MEAL.filter((x) => x !== pickOf(MEAL, 'm1')), 'm2')),
        at('lunch', '🧽 식판 정리하기', '남은 것을 한데 모으고 식판과 수저를 제자리에 놓았어요.')];
    } else {
      const d = dutyToday();
      intro = `오늘 청소 당번은 ${d.name}예요. 깨끗이 하고, 알림장을 쓰고 집에 가요.`;
      done = '청소도 하고 알림장도 썼어요! 오늘 학교생활 끝. 숙제는 집에서 하고, 다음에 선생님께 내요.';
      stages = [at('broom', '🧹 청소 도구 꺼내기', '청소 도구를 꺼냈어요. 쓰고 나면 제자리에 둬요.'), ask(d.step), mini(d.st, `🧹 ${d.name}`, '말끔해졌어요!', d.m),
        at('broom', '🧹 도구 제자리에 두기', '빗자루와 걸레를 제자리에 걸었어요.'),
        at('teacher', '📒 알림장 쓰기', `오늘의 숙제는 ${SUBJ[s1].name} 복습 세 문제예요. 집에서 하고 다음에 가져와요.`, T1)];
    }
    return { id: 'school', g: 'habit', name: `학교 · ${B.name}`, icon: '🏫', npc: null, intro, done, stages, finish: () => blockDone(i) };
  }
  function blockDone(i) {
    const s = sc(), B = BLOCKS[i], [s1, s2] = subjects(), t = C.T();
    let got = 0, all = false;
    if (!s.day.done.includes(B.id)) {
      s.day.done.push(B.id);
      if (i === 0) { s.subj[s1] = (s.subj[s1] || 0) + 1; s.pres = (s.pres || 0) + 1; }
      if (i === 1) { s.subj[s2] = (s.subj[s2] || 0) + 1; const kd = buddyToday()[0]; s.kids[kd] = (s.kids[kd] || 0) + 1; t.helped[`k_${kd}`] = (t.helped[`k_${kd}`] || 0) + 1; }
      if (i === 2) s.lunch = (s.lunch || 0) + 1;
      if (i === 3) { s.clean = (s.clean || 0) + 1; if (!s.hwA || s.hwA.done !== 1) s.hwA = { d: C.today(), subj: s1, done: 0 }; }
      if (s.day.done.length === BLOCKS.length && s.d !== C.today()) { s.d = C.today(); s.days = (s.days || 0) + 1; got = DAY_STARS; C.addCoins(got); all = true; }
    }
    C.api.persist(); C.refresh(); C.hud(); C.sfx('fanfare'); C.api.confetti(all ? 50 : 24); C.W().cheer(1.4);
    const next = BLOCKS.find((b) => !s.day.done.includes(b.id));
    C.overlay(`<h2>🏫 ${B.name}</h2><p>${blockDef(i).done}</p>${got ? `<p class="vl-prize">⭐ 오늘 학교를 다 마쳤어요! 별 ${got}개를 받았어요.</p>` : next ? `<p class="vl-sub">다음은 ${next.icon} ${next.name}이에요. 선생님께 가면 이어서 할 수 있어요.</p>` : ''}<div class="sc-dots">${BLOCKS.map((b) => `<i class="${s.day.done.includes(b.id) ? 'ok' : ''}">${b.icon}</i>`).join('')}</div><button class="big-btn go" data-x>좋아요!</button>`);
    C.say(blockDef(i).done);
    window.Grow.planCheck(true);
  }

  // ── 선생님: 오늘의 시간표와 할 수 있는 것 ───────────────────
  function teacherSheet() {
    const s = sc(), [s1, s2] = subjects(), w = dow(), tr = tier(), next = BLOCKS.findIndex((b) => !s.day.done.includes(b.id));
    const hw = s.hwA && s.hwA.done === 1, month = C.today().slice(0, 7), voted = s.vote.k === month, met = s.meet.k === C.weekKey();
    const extra = [];
    if (hw) extra.push(['hw', '✏️', '숙제 검사 받기', `⭐ ${HW_STARS}`]);
    if (tr && w === 5) extra.push(['meet', '🗳️', '학급 회의', met ? '이번 주에 했어요' : '금요일마다']);
    if (tr) extra.push(['vote', '🗳️', '학급 선거', voted ? '이번 달에 했어요' : '달마다 한 번']);
    extra.push(['study', '✏️', '기초 공부', '글자 · 숫자 익히기']);
    if (tr) extra.push(['heart', '💗', '마음 수업', `${HEART.filter((x) => s.heart[x.id]).length}/${HEART.length}`]);
    C.overlay(`<h2>🏫 ${WEEK[w]}요일 시간표</h2><div class="wk-card"><span class="vl-npc small">${C.pic(TEACHER.art, TEACHER.emoji)}</span><div><b>${SUBJ[s1].icon} ${SUBJ[s1].name} · ${SUBJ[s2].icon} ${SUBJ[s2].name}</b><em>학교에 온 날 ${s.days || 0}일${DAYNOTE[w] ? ` · ${DAYNOTE[w]}` : ''}</em></div></div>
      <div class="sc-blocks">${BLOCKS.map((b, i) => `<button class="sc-block${s.day.done.includes(b.id) ? ' done' : i === next ? ' now' : ''}" data-scb="${i}"><i>${b.icon}</i><b>${b.name}</b><em>${s.day.done.includes(b.id) ? '✅ 했어요' : i === next ? '지금 할 차례' : '조금 뒤에'}</em></button>`).join('')}</div>
      ${extra.length ? `<div class="sc-extra">${extra.map((x) => `<button class="sc-ex" data-scx="${x[0]}"><i>${x[1]}</i><b>${x[2]}</b><em>${x[3]}</em></button>`).join('')}</div>` : ''}
      <p class="vl-sub">${next < 0 ? '오늘 학교생활을 모두 마쳤어요. 내일 또 만나요!' : s.d === C.today() ? '' : `네 가지를 모두 마치면 ⭐ ${DAY_STARS}개를 받아요.`}</p>`, (e) => {
      const b = e.target.closest('[data-scb]'), x = e.target.closest('[data-scx]');
      if (x) { C.sfx('tap'); const k = x.dataset.scx; if (k === 'hw') return hwCheck(); if (k === 'meet') return meetStart(); if (k === 'study') { C.closeOverlay(); return C.api.go('study'); } if (k === 'vote') return voteStart(); return heartSheet(); }
      if (!b) return;
      const i = +b.dataset.scb;
      if (s.day.done.includes(BLOCKS[i].id)) { C.sfx('pop'); return C.say('오늘은 벌써 했어요. 내일 또 해요.'); }
      if (i !== next) { C.sfx('pop'); return C.say(`먼저 ${BLOCKS[next].name}부터 해요. 학교생활은 차례대로 해요.`); }
      C.closeOverlay(); C.startErrand(blockDef(i), 'job');
    });
    C.later(300, () => C.say(next < 0 ? '오늘 학교생활을 모두 마쳤어요. 내일 또 만나요!' : `${WEEK[w]}요일이에요. ${BLOCKS[next].name}${C.batchim(BLOCKS[next].name) ? '을' : '를'} 할 차례예요.`));
  }
  const who = () => ({ name: TEACHER.name, pic: C.pic(TEACHER.art, TEACHER.emoji), go: '네, 선생님!' });
  // ── 숙제: 집에서 하고, 다음에 선생님께 낸다 ──
  function hwOpen() {
    const s = sc(), a = s.hwA;
    if (!a) return;
    if (C.area() !== 'home') { C.sfx('pop'); return C.tell('숙제는 집에 가서 해요. 집에 들어가서 숙제 단추를 눌러요.'); }
    if (a.done === 1) { C.sfx('pop'); return C.tell('숙제를 다 했어요. 학교에 가서 선생님께 내요.'); }
    const steps = lesson(a.subj, 3, 'hw').map((x) => Object.assign({}, x));
    C.runSteps({ id: 'sc_hw', title: `✏️ ${SUBJ[a.subj].name} 숙제`, g: a.subj, who: { name: '숙제 공책', pic: C.pic('sc_bag', '🎒'), go: '숙제 시작!' }, ask: `${SUBJ[a.subj].name} 숙제 세 문제예요. 책상에 바르게 앉아 스스로 해 봐요.`, steps, end: () => {
      a.done = 1; C.api.persist(); C.sfx('fanfare'); C.api.confetti(20); C.refresh();
      C.body().innerHTML = `<div class="vl-talk"><span class="vl-step-pic">${C.pic('sc_bag', '🎒')}</span><p>숙제를 다 했어요! 공책을 가방에 넣어요.</p><p class="vl-sub">다음에 학교에 가면 선생님께 내요.</p><button class="big-btn go" data-vgo="home">가방에 넣기 ▶</button></div>`;
      C.later(300, () => C.say('숙제를 다 했어요! 미루지 않고 스스로 했어요. 다음에 학교에 가면 선생님께 내요.'));
    } });
  }
  function hwCheck() {
    const s = sc();
    if (!s.hwA || s.hwA.done !== 1) return;
    s.hwA = null; s.hw = (s.hw || 0) + 1; C.addCoins(HW_STARS); C.api.persist(); C.hud(); C.sfx('win'); C.api.confetti(24);
    C.overlay(`<h2>✏️ 숙제 검사</h2><span class="vl-step-pic">${C.pic(TEACHER.art, TEACHER.emoji)}</span><p>숙제를 스스로 해 왔네요. 참 잘했어요!</p><p class="vl-prize">⭐ 별 ${HW_STARS}개를 받았어요!</p><button class="big-btn go" data-x>고맙습니다!</button>`);
    C.say('숙제를 스스로 해 왔네요. 참 잘했어요!');
    window.Grow.planCheck(true); C.refresh();
  }
  // ── 학급 회의(금요일): 틀린 답이 없는 의견 내기 + 다수결 ──
  function meetStart() {
    const s = sc(), wkk = C.weekKey();
    if (s.meet.k === wkk) { C.sfx('pop'); return C.say('이번 주 회의는 벌써 했어요. 정한 것을 잘 지켜요.'); }
    const A = AGENDA[C.hash(`agenda|${wkk}`) % AGENDA.length];
    C.closeOverlay();
    C.runSteps({ id: 'sc_meet', title: '🗳️ 학급 회의', g: 'manner', who: who(), ask: `학급 회의를 시작할게요. 오늘의 안건이에요. ${A.ask}`, steps: [
      O('학급 회의의 차례예요.', [['📋', '오늘 정할 것을 알아요'], ['🙋', '손을 들고 의견을 말해요'], ['👂', '다른 의견을 끝까지 들어요'], ['🗳️', '다수결로 정해요'], ['🤝', '정한 것을 함께 지켜요']]),
      CH('내 생각과 다른 의견이 나왔어요. 어떻게 할까요?', [['👂', '끝까지 듣고, 좋은 점을 찾아봐요'], ['🙅', '말을 끊고 틀렸다고 해요']], '회의는 이기는 자리가 아니라 더 좋은 방법을 찾는 자리예요.'),
      K('votes', '우리 반 {n}명이 손을 들어 정했어요. 첫째 의견에 {a}명, 둘째 의견에 {b}명이 손을 들었어요. 셋째 의견에는 몇 명이 손을 들었을까요?', { unit: '명' })],
    end: () => {
      C.show('home');
      C.overlay(`<h2>🗳️ 내 의견 말하기</h2><p>${A.ask}</p><div class="vl-opts">${A.opts.map((o, i) => `<button class="vl-opt" data-scv="${i}"><i>${o[0]}</i><b>${o[1]}</b></button>`).join('')}</div><p class="vl-sub">정해진 답은 없어요. 내 생각을 말해 봐요.</p>`, (e) => {
        const b = e.target.closest('[data-scv]');
        if (!b || s.meet.k === wkk) return;
        const pick = +b.dataset.scv, win = C.hash(`meetwin|${wkk}`) % A.opts.length;
        s.meet = { k: wkk, pick, win }; s.meetN = (s.meetN || 0) + 1; C.api.persist(); C.sfx('letter');
        C.later(700, () => { C.overlay(`<h2>🗳️ 함께 정했어요</h2><span class="vl-built">${A.opts[win][0]}</span><p>가장 많은 친구가 고른 것은 <b>${A.opts[win][1]}</b>예요.</p><p class="vl-sub">${pick === win ? '내 의견과 같았어요. 정한 것을 앞장서서 지켜요.' : '내 의견과 달랐지만, 함께 정한 것은 함께 지켜요. 다음 회의에서 다시 말할 수 있어요.'}</p><button class="big-btn go" data-x>좋아요!</button>`); C.say(pick === win ? '내 의견과 같았어요. 정한 것을 앞장서서 지켜요.' : '내 의견과 달랐지만, 함께 정한 것은 함께 지켜요. 다음 회의에서 다시 말할 수 있어요.'); });
      });
      C.later(300, () => C.say(A.ask));
    } });
  }
  // ── 학급 선거(달마다): 공약 듣기 → 비밀 투표 → 결과 받아들이기 ──
  function voteStart() {
    const s = sc(), month = C.today().slice(0, 7);
    if (s.vote.k === month) { C.sfx('pop'); return C.say('이번 달 선거는 끝났어요. 뽑힌 친구도, 다른 친구도 맡은 역할을 해요.'); }
    const h = C.hash(`vote|${month}`), c = [KIDS[h % 6], KIDS[(h + 1 + ((h >>> 4) % 4)) % 6]], pl = [PLEDGE[h % 4], PLEDGE[(h + 1) % 4]];
    const begin = (ran, mine) => {
      C.closeOverlay();
      C.runSteps({ id: 'sc_vote', title: '🗳️ 학급 선거', g: 'manner', who: who(), ask: '이번 달 우리 반 회장을 뽑아요. 후보의 약속을 잘 듣고, 스스로 생각해서 투표해요.', steps: [
        CH('후보를 고를 때 무엇을 봐야 할까요?', [['📋', '약속이 우리 반에 도움이 되는지, 지킬 수 있는 약속인지'], ['🧑‍🤝‍🧑', '나와 가장 친한지'], ['🍬', '간식을 주는지']], '친한 친구가 아니라 약속과 됨됨이를 보고 뽑아요.'),
        O('투표하는 차례예요.', [['🧾', '투표 종이를 받아요'], ['🚪', '가림막 안에서 혼자 표시해요'], ['📄', '안 보이게 접어요'], ['🗳️', '투표함에 넣어요']]),
        CH('누구를 뽑았는지 비밀로 하는 까닭은 무엇일까요?', [['🔏', '눈치 보지 않고 자기 생각대로 뽑을 수 있게 하려고'], ['🎁', '깜짝 선물이라서']], '비밀 투표는 모두의 자유로운 선택을 지켜 줘요.'),
        K('votes', '모두 {n}명이 투표했어요. 첫째 후보가 {a}표, 둘째 후보가 {b}표를 받았어요. 셋째 후보는 몇 표를 받았을까요?', { unit: '표' })],
      end: () => {
        C.show('home');
        const cand = c.map((k, i) => ({ name: k[1], art: `kid_${k[0]}`, p: pl[i] })).concat(ran ? [{ name: '나', me: 1, p: mine }] : []);
        C.overlay(`<h2>🗳️ 투표하기</h2><p class="vl-sub">가림막 안이에요. 아무도 보지 않아요. 스스로 생각해서 한 명을 골라요.</p><div class="sc-cands">${cand.map((x, i) => `<button class="sc-cand" data-scc="${i}"><i>${x.me ? '🙋' : C.pic(x.art, '🧒')}</i><b>${x.name}</b><em>${x.p[1]}</em></button>`).join('')}</div>`, (e) => {
          const b = e.target.closest('[data-scc]');
          if (!b || s.vote.k === month) return;
          const win = C.hash(`votewin|${month}`) % cand.length, role = ROLES[C.hash(`role|${month}`) % ROLES.length];
          s.vote = { k: month, ran: ran ? 1 : 0, win: cand[win].me ? 'me' : cand[win].name }; s.voteN = (s.voteN || 0) + 1; C.api.persist(); C.sfx('letter');
          const msg = cand[win].me ? '친구들이 나를 믿고 뽑아 줬어요. 약속한 것을 꼭 지켜요.' : ran ? '이번에는 뽑히지 않았어요. 속상해도 뽑힌 친구를 축하해 주는 것이 멋진 모습이에요.' : '뽑힌 친구를 축하해 주고, 약속을 지키는지 함께 지켜봐요.';
          C.later(700, () => { C.overlay(`<h2>🗳️ 개표 결과</h2><p>이번 달 회장은 <b>${cand[win].me ? '나' : cand[win].name}</b>${cand[win].me ? '예요' : C.batchim(cand[win].name) ? '이에요' : '예요'}!</p><p class="vl-sub">${msg}</p><p class="vl-prize">우리 반은 모두에게 역할이 있어요. 이번 달 나는 ${role}예요.</p><button class="big-btn go" data-x>좋아요!</button>`); C.say([msg, `이번 달 나는 ${role}예요.`]); });
        });
        C.later(300, () => C.say('가림막 안이에요. 스스로 생각해서 한 명을 골라요.'));
      } });
    };
    C.overlay(`<h2>🗳️ 학급 선거</h2><p>후보로 나온 친구들의 약속이에요.</p><div class="sc-cands">${c.map((k, i) => `<div class="sc-cand"><i>${C.pic(`kid_${k[0]}`, '🧒')}</i><b>${k[1]}</b><em>${pl[i][0]} ${pl[i][1]}</em></div>`).join('')}</div><div class="sc-row"><button class="big-btn go" data-scr="0">투표하러 가요</button><button class="big-btn small ghost" data-scr="1">🙋 나도 후보로 나가요</button></div>`, (e) => {
      const b = e.target.closest('[data-scr]');
      if (!b) return;
      if (b.dataset.scr === '0') return begin(false);
      const opts = [PLEDGE[(h + 2) % 4], BAD_PLEDGE, PLEDGE[(h + 3) % 4]];
      C.overlay(`<h2>🙋 내 약속 정하기</h2><p>회장이 되면 무엇을 할지 친구들에게 약속해요.</p><div class="vl-opts">${opts.map((o, i) => `<button class="vl-opt" data-scp="${i}"><i>${o[0]}</i><b>${o[1]}</b></button>`).join('')}</div><p class="vl-whyp" hidden></p>`, (e2) => {
        const p = e2.target.closest('[data-scp]');
        if (!p) return;
        if (+p.dataset.scp === 1) { C.sfx('nope'); C.FX().shake(p); const w = document.querySelector('#town .vl-over .vl-whyp'); w.hidden = false; w.textContent = '지킬 수 없는 약속은 하지 않아요. 회장이 정할 수 없는 일이고, 선물로 표를 얻는 것도 바르지 않아요.'; return C.say(w.textContent); }
        C.sfx('good'); begin(true, opts[+p.dataset.scp]);
      });
      C.later(300, () => C.say('회장이 되면 무엇을 할지 친구들에게 약속해요. 지킬 수 있는 약속을 골라요.'));
    });
    C.later(300, () => C.say(`후보로 나온 친구들의 약속이에요. ${c[0][1]}. ${pl[0][1]}. ${c[1][1]}. ${pl[1][1]}.`));
  }
  function heartSheet() {
    const s = sc();
    C.overlay(`<h2>💗 마음 수업</h2><p class="vl-sub">친구 사이에서 생기는 어려운 일을 함께 생각해 봐요. 하나씩 차근차근 해요.</p><div class="sc-hearts">${HEART.map((x) => `<button class="sc-heart${s.heart[x.id] ? ' done' : ''}" data-sch="${x.id}"><i>${x.icon}</i><b>${x.name}</b><em>${s.heart[x.id] ? '✅ 생각해 봤어요' : '새 이야기'}</em></button>`).join('')}</div>`, (e) => {
      const b = e.target.closest('[data-sch]');
      if (!b) return;
      const x = HEART.find((y) => y.id === b.dataset.sch);
      C.closeOverlay();
      C.runSteps({ id: `sc_h_${x.id}`, title: `💗 ${x.name}`, g: 'share', who: who(), ask: x.intro, steps: x.steps, end: () => {
        const first = !s.heart[x.id]; s.heart[x.id] = (s.heart[x.id] || 0) + 1; C.api.persist(); C.sfx('fanfare'); C.api.confetti(24);
        C.body().innerHTML = `<div class="vl-talk"><span class="vl-step-pic">${x.icon}</span><p>${x.name} 이야기를 끝까지 생각해 봤어요.</p><p class="vl-sub">${first ? '정답을 외우는 것보다, 그때 어떻게 할지 미리 생각해 둔 것이 힘이 돼요.' : '다시 생각해 봐도 좋은 이야기예요.'}</p><button class="big-btn go" data-vgo="home">교실로 돌아가요 ▶</button></div>`;
        C.later(300, () => C.say('끝까지 잘 생각해 봤어요. 그때 어떻게 할지 미리 생각해 둔 것이 힘이 돼요.'));
      } });
    });
  }

  // ── 교실(걸어 다니는 곳) ────────────────────────────────────
  const RW = 2200, RH = 1120, WALL = 330;
  const ST = { board: [470, 410, 'sc_board', 220, '칠판', '🟩'], timetable: [860, 400, 'sc_timetable', 170, '시간표', '📅'], cubby: [1180, 410, 'sc_cubby', 180, '사물함', '🎒'], broom: [1440, 410, 'sc_broom', 210, '청소 도구함', '🧹'], lunch: [1880, 420, 'sc_lunch', 170, '배식대', '🍱'], ltable: [1880, 820, 'sc_ltable', 130, '급식 식탁', '🍽️'] };
  const DESKS = [[380, 720], [590, 720], [800, 720], [1010, 720], [380, 910], [800, 910]], MY = [590, 910];
  function paint(x) {
    const P = { wall: '#fdeecb', floor: ['#e3c595', '#d8b884'] };
    window.VWork.paintRoom(x, Object.assign({}, P));
    x.fillStyle = P.wall; x.fillRect(1600, 0, RW - 1600, WALL); x.fillStyle = 'rgba(255,255,255,.28)'; x.fillRect(1600, 0, RW - 1600, 70); x.fillStyle = 'rgba(60,40,30,.10)'; x.fillRect(1600, WALL - 96, RW - 1600, 96); x.fillStyle = 'rgba(60,40,30,.22)'; x.fillRect(1600, WALL - 14, RW - 1600, 14);
    x.fillStyle = '#e9eef2'; x.fillRect(1610, WALL, RW - 1610, RH - WALL); x.fillStyle = '#dbe3ea';
    for (let r = 0, y = WALL; y < RH; y += 80, r++) for (let cx = 1610 + (r % 2) * 80; cx < RW; cx += 160) x.fillRect(cx, y, 80, 80);
    x.fillStyle = '#b08a5a'; x.fillRect(1600, WALL, 12, 250); x.fillRect(1600, 860, 12, RH - 860);
    const g = x.createLinearGradient(0, WALL, 0, WALL + 90); g.addColorStop(0, 'rgba(40,30,20,.2)'); g.addColorStop(1, 'rgba(40,30,20,0)'); x.fillStyle = g; x.fillRect(1612, WALL, RW - 1612, 90);
  }
  const area = () => ({ id: 'sc', rev: '1', indoor: 1, name: '마을 학교', w: RW, h: RH, bg: '#e3c595', walk: [70, WALL + 14, RW - 70, RH - 14], ground: { base: 'meadow', paint }, blocks: [[0, 0, RW, WALL], [1596, WALL, 1616, 580], [1596, 860, 1616, RH]], exits: [{ x: 700, y: RH - 40, w: 200, h: 60, to: 'village', at: [640, 2330] }], deco: [] });
  function ents() {
    const out = [], s = sc(), busy = !!C.errand(), next = BLOCKS.find((b) => !s.day.done.includes(b.id));
    Object.keys(ST).forEach((k) => { const v = ST[k], e = C.art(v[2], v[0], v[1], v[3], { id: `sc_${k}`, name: v[4], nameSize: 17, emoji: v[5], label: `👀 ${v[4]} 보기`, act: () => { C.sfx('pop'); if (k === 'timetable') return teacherSheet(); C.tell(`${v[4]}${C.batchim(v[4]) ? '이에요' : '예요'}. 선생님께 가면 오늘 할 것을 알려 주세요.`); } }); e.col = { box: [Math.round(e.w * 0.7), Math.round(Math.min(56, e.h * 0.22))] }; out.push(e); });
    out.push(C.art('sc_tdesk', 190, 640, 140, { id: 'sc_tdesk', col: { box: [130, 40] }, deco: 1 }));
    out.push(C.art(TEACHER.art, 330, 560, 176, { id: 'sc_teacher', name: TEACHER.name, emoji: TEACHER.emoji, col: { r: 22 }, badge: busy ? null : (s.hwA && s.hwA.done === 1) ? '✏️' : next ? '📚' : null, label: '📚 선생님께 가기', act: () => { C.sfx('good'); if (C.errand()) return C.tell('하던 것을 먼저 마쳐요. 별표가 뜬 곳으로 가요.', TEACHER.name); teacherSheet(); } }));
    DESKS.forEach(([x, y], i) => { const k = KIDS[i]; out.push(C.art(`kid_${k[0]}`, x, y - 34, 118, { id: `sc_kid_${k[0]}`, name: k[1], nameSize: 16, emoji: '🧒', noShadow: 1, reach: 150, label: `💬 ${k[1]}에게 인사하기`, act: () => { C.sfx('pop'); C.W().float(x, y - 170, '안녕!', '#fff'); C.tell(KIDSAY[k[0]][(C.dayNo(C.today()) + 1) % 2], k[1]); } })); const d = C.art('sc_desk', x, y, 104, { id: `sc_desk${i}`, col: { box: [96, 34] }, deco: 1 }); out.push(d); });
    out.push(C.art('sc_desk', MY[0], MY[1], 104, { id: 'sc_mydesk', name: '내 자리', nameSize: 16, nameBg: 'rgba(255,236,170,.96)', col: { box: [96, 34] }, label: '🪑 내 자리 보기', act: () => { C.sfx('pop'); C.tell('여기가 내 자리예요. 수업 시간에는 바르게 앉아요.'); } }));
    if (tier()) out.push(C.art('sc_ballot', 1380, 900, 150, { id: 'sc_ballot', name: '투표하는 곳', nameSize: 16, emoji: '🗳️', col: { box: [110, 36] }, label: '🗳️ 학급 선거 알아보기', act: () => { C.sfx('good'); voteStart(); } }));
    out.push({ id: 'sc_door', x: 800, y: RH - 20, h: 60, w: 60, emoji: '🚪', name: '나가는 문', nameSize: 16, noShadow: 1, reach: 120, to: 'village', label: '🚪 밖으로 나가기', act: () => C.travel('village', [640, 2330]) });
    return out;
  }

  // ── village.js 와 잇기 ─────────────────────────────────────
  const areas = { sc: area }, START = { sc: [800, RH - 120] }, NAMES = { sc: '마을 학교' }, ICONS = { sc: '🏫' };
  const areaEnts = () => ents();
  function patchEnts(a, out) {
    if (a !== 'village') return out;
    const e = out.find((x) => x.id === 'school');
    if (e) Object.assign(e, { to: 'sc', label: '🏫 학교에 들어가기', badge: sc().day.done.length < BLOCKS.length && !C.errand() ? '🏫' : null, act: () => { C.sfx('good'); C.travel('sc'); } });
    return out;
  }
  const areaOf = (id) => (typeof id === 'string' && id.startsWith('sc_') ? 'sc' : null);
  function route(want, a) { if (a === 'sc') return 'sc_door'; if (want === 'sc') return a === 'village' ? 'school' : null; return null; }
  function arrived() { if (C.errand()) return; const s = sc(); C.tell(s.day.done.length >= BLOCKS.length ? '오늘 학교생활은 다 마쳤어요. 친구들과 인사해요.' : '학교에 왔어요! 선생님께 가서 오늘 할 것을 알아봐요.'); }
  const mapSpots = (a) => (a === 'sc' ? [['sc_teacher', '👩‍🏫', '선생님'], ['sc_mydesk', '🪑', '내 자리'], ['sc_timetable', '📅', '시간표'], ['sc_lunch', '🍱', '배식대'], ['sc_broom', '🧹', '청소 도구함']] : []);
  const chips = () => { const a = C.T().sc && C.T().sc.hwA; return a ? `<button class="vw-chip${a.done ? '' : ' hot'}" data-wc="xshw">✏️ ${a.done ? '숙제 다 했어요' : '숙제'}</button>` : ''; };
  function chipTap(k) { if (k !== 'xshw') return false; hwOpen(); return true; }
  const sig = () => { const s = (C.T().sc || {}); return `${(s.day && s.day.done ? s.day.done.length : 0)}${s.hwA ? s.hwA.done : ''}${tier()}`; };
  function parentHtml() {
    const s = sc(), subj = Object.keys(SUBJ).filter((k) => s.subj[k]).map((k) => `${SUBJ[k].name} ${s.subj[k]}번`).join(' · ') || '아직 없음', [a, b] = subjects();
    return `<section><h3>마을 학교</h3><dl class="vp-facts"><div><dt>학교생활을 다 마친 날</dt><dd>${s.days || 0}일</dd></div><div><dt>오늘 시간표</dt><dd>${WEEK[dow()]}요일 · ${SUBJ[a].name} · ${SUBJ[b].name}(둘째 시간은 고르신 교육 목표에서)</dd></div><div><dt>들은 수업</dt><dd>${subj}</dd></div><div><dt>발표 · 급식 · 청소 당번</dt><dd>${s.pres || 0}번 · ${s.lunch || 0}번 · ${s.clean || 0}번</dd></div><div><dt>쉬는 시간에 이야기한 친구</dt><dd>${KIDS.filter((k) => s.kids[k[0]]).map((k) => `${k[1]} ${s.kids[k[0]]}번`).join(' · ') || '아직 없음'}</dd></div><div><dt>숙제를 해 간 횟수</dt><dd>${s.hw || 0}번${s.hwA ? ` · 지금 숙제: ${s.hwA.done ? '다 함(아직 안 냄)' : '아직 안 함'}` : ''}</dd></div><div><dt>학급 회의 · 선거(8세부터)</dt><dd>${s.meetN || 0}번 · ${s.voteN || 0}번${s.vote.ran ? ' · 후보로 나가 봄' : ''}</dd></div><div><dt>마음 수업(8세부터)</dt><dd>${HEART.filter((x) => s.heart[x.id]).map((x) => x.name).join(', ') || '아직 없음'}</dd></div></dl>
      <p class="vp-note">학교의 하루는 등교와 첫째 시간 → 쉬는 시간과 둘째 시간 → 급식 → 청소와 알림장의 네 토막입니다. 네 토막을 모두 마친 날 하루 한 번 별 ${DAY_STARS}개, 숙제를 해 가면 별 ${HW_STARS}개를 받습니다. 둘째 시간의 과목은 고르신 교육 목표에서 날마다 돌아가며 정해지고, 국어는 아직 배우지 않은 낱말부터, 수학은 덜 해 봤거나 도움을 많이 받은 셈부터, 영어는 영어 쪽에서 배운 낱말로 나옵니다. 다른 아이와 견주는 점수·등수는 없습니다. 선거 결과는 날짜로 정해지며 누가 되든 모두에게 역할이 하나씩 주어집니다. 마음 수업(따돌림 대처·다툼 중재)·학급 회의·선거는 8세부터 보입니다.</p></section>`;
  }
  function lines() {
    const out = [], stp = (s) => { if (!s) return; out.push(s.ask, s.why, s.read); (s.cards || []).forEach((c) => out.push(c[1])); (s.opts || []).forEach((c) => out.push(c[1])); if (s.up) s.up.forEach(stp); };
    [PRESENT, BREAK, LINE, MEAL].forEach((l) => l.forEach(stp)); CLEAN.forEach((c) => { stp(c.step); c.m.steps.forEach((x) => out.push(x)); });
    HEART.forEach((x) => { out.push(x.intro); x.steps.forEach(stp); }); AGENDA.forEach((a) => { out.push(a.ask); a.opts.forEach((o) => out.push(o[1])); });
    Object.values(SUBJ).forEach((x) => out.push(x.say)); Object.values(KIDSAY).forEach((l) => l.forEach((x) => out.push(x))); PLEDGE.concat([BAD_PLEDGE]).forEach((p) => out.push(p[1]));
    out.push('학교에 왔어요! 가방을 넣고, 선생님께 인사하고, 시간표를 보고 자리에 앉아요.', '가방을 사물함에 넣고 실내화로 갈아 신었어요.', '어서 와요! 오늘도 즐겁게 배워 봐요.', '허리를 펴고 바르게 앉았어요. 책과 연필을 꺼내요.', '또박또박 잘 말했어요. 친구들이 손뼉을 쳐요!', '손을 번쩍 들어요', '이름이 불리면 일어서요', '친구들을 보며 또박또박 말해요', '"제 발표를 들어 주셔서 고맙습니다" 하고 인사해요', '다음 친구의 발표도 끝까지 들어요',
      '딩동댕! 쉬는 시간이에요. 화장실에 다녀오고, 친구와 이야기도 나눠요.', '종이 울리자 바로 자리에 앉았어요.', '점심시간이에요! 손을 씻고, 줄을 서서 급식을 받고, 맛있게 먹어요.', '급식을 맛있게 먹고 식판도 정리했어요! 골고루 먹으면 몸도 마음도 튼튼해져요.', '감사합니다, 잘 먹겠습니다!', '차례대로 줄을 서요', '식판을 두 손으로 들어요', '밥과 국을 받아요', '반찬은 먹을 만큼 받아요', '"감사합니다" 하고 인사해요', '친구들과 나란히 앉아 맛있게 먹어요.', '남은 것을 한데 모으고 식판과 수저를 제자리에 놓았어요.',
      '청소 도구를 꺼냈어요. 쓰고 나면 제자리에 둬요.', '말끔해졌어요!', '빗자루와 걸레를 제자리에 걸었어요.', '청소도 하고 알림장도 썼어요! 오늘 학교생활 끝. 숙제는 집에서 하고, 다음에 선생님께 내요.', '오늘 학교생활을 모두 마쳤어요. 내일 또 만나요!', '숙제는 집에 가서 해요. 집에 들어가서 숙제 단추를 눌러요.', '숙제를 다 했어요. 학교에 가서 선생님께 내요.', '숙제를 다 했어요! 미루지 않고 스스로 했어요. 다음에 학교에 가면 선생님께 내요.', '숙제를 스스로 해 왔네요. 참 잘했어요!',
      '학급 회의의 차례예요.', '내 의견과 같았어요. 정한 것을 앞장서서 지켜요.', '내 의견과 달랐지만, 함께 정한 것은 함께 지켜요. 다음 회의에서 다시 말할 수 있어요.', '이번 달 우리 반 회장을 뽑아요. 후보의 약속을 잘 듣고, 스스로 생각해서 투표해요.', '가림막 안이에요. 스스로 생각해서 한 명을 골라요.', '친구들이 나를 믿고 뽑아 줬어요. 약속한 것을 꼭 지켜요.', '이번에는 뽑히지 않았어요. 속상해도 뽑힌 친구를 축하해 주는 것이 멋진 모습이에요.', '뽑힌 친구를 축하해 주고, 약속을 지키는지 함께 지켜봐요.',
      '회장이 되면 무엇을 할지 친구들에게 약속해요. 지킬 수 있는 약속을 골라요.', '지킬 수 없는 약속은 하지 않아요. 회장이 정할 수 없는 일이고, 선물로 표를 얻는 것도 바르지 않아요.', '끝까지 잘 생각해 봤어요. 그때 어떻게 할지 미리 생각해 둔 것이 힘이 돼요.', '학교에 왔어요! 선생님께 가서 오늘 할 것을 알아봐요.', '오늘 학교생활은 다 마쳤어요. 친구들과 인사해요.', '여기가 내 자리예요. 수업 시간에는 바르게 앉아요.', '모두 몇 개일까요? 하나씩 세어 봐요.');
    return out.filter((x) => x && typeof x === 'string' && !/\{/.test(x));
  }
  function init(ctx) { C = ctx; }
  (window.VillageExt = window.VillageExt || []).push({ key: 'school', init, areas, START, NAMES, ICONS, areaEnts, patchEnts, areaOf, route, arrived, mapSpots, chips, chipTap, sig, parentHtml, lines });
  window.VSchool = { SUBJ, TABLE, BLOCKS, HEART, AGENDA, KIDS, TPL, KINDS, CLEAN, MEAL, PRESENT, BREAK, LINE, DAY_STARS, HW_STARS, subjects: () => subjects(), lesson: (s, n, k) => lesson(s, n, k), _sc: () => sc(), _teacher: teacherSheet, _block: (i) => C.startErrand(blockDef(i), 'job'), _hw: hwOpen, _meet: meetStart, _vote: voteStart, _heart: heartSheet };
})();
