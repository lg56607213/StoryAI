/* 영어 — 배울 것(자료). 영어 쪽(english.js)이 이 자료만 보고 화면을 만든다.
   여기에 줄을 더하면 english.js 를 고치지 않고 단원이 늘어난다.

   낱말(W): id 하나에 영어·뜻·그림말·그림 설명. 그림은 tools/english_art.py 가 만든다(assets/english/w_<id>.webp).
            그림이 아직 없으면 그림말(emoji)로 보인다. 숫자·색·요일·모양은 그림 대신 글자·색·도형(g)으로 보여 준다.
   단원(UNITS): sec 기초 base · 낱말 word · 문장 talk · 읽기 read.
     kind  words 낱말 단원(듣기→고르기→글자 맞추기→따라 말하기→복습) · alpha 알파벳 · write 단어 쓰기(듣기→따라 쓰기→혼자 쓰기) · quiz 만들어 내는 문제(세기·시계·달력…)
           talk 문장·대화(듣기→차례 맞추기→대답 고르기→역할 놀이→복습) · read 읽기(읽기→물음)
     tier  권하는 나이대: 0 = 6~7세(와 더 어린 아이), 1 = 8~9세, 2 = 10~12세. 모든 단원은 누구나 열 수 있다.
   아이를 부를 때는 '친구'. 돈(원)·광고·뽑기·순위는 넣지 않는다. 값을 묻는 대화의 값은 별(stars)이다. */
(function () {
  'use strict';
  const W = {}, DUP = [];
  /** 그림이 있는 낱말: [id, 뜻, 그림말, 그림 설명(없으면 낱말 그대로), 영어(없으면 id)] */
  const A = (rows, style) => rows.map(([id, ko, em, hint, en]) => {
    if (W[id]) DUP.push(id);
    W[id] = { id, en: en || id.replace(/_/g, ' '), ko, em, art: `w_${id}`, hint: hint || '', style: style || 'thing' };
    return id;
  });
  /** 그림 대신 글자·색·도형으로 보여 주는 낱말: [id, 영어, 뜻, 보여 줄 것] */
  const G = (rows, t) => rows.map(([id, en, ko, v]) => { if (W[id]) DUP.push(id); W[id] = { id, en, ko, em: '', g: { t, v } }; return id; });

  // ── 낱말 묶음 ─────────────────────────────────────────────
  const animals = A([['dog', '개', '🐶', 'a happy puppy dog'], ['cat', '고양이', '🐱', 'a kitten'], ['rabbit', '토끼', '🐰', 'a white rabbit'], ['bird', '새', '🐦', 'a small blue bird'], ['fish', '물고기', '🐟', 'an orange fish'],
    ['lion', '사자', '🦁', 'a lion with a big mane'], ['tiger', '호랑이', '🐯', 'a tiger'], ['elephant', '코끼리', '🐘', 'an elephant'], ['monkey', '원숭이', '🐵', 'a monkey'], ['bear', '곰', '🐻', 'a brown bear'], ['pig', '돼지', '🐷', 'a pink pig'], ['cow', '소', '🐄', 'a black and white cow']], 'animal');
  const food = A([['apple', '사과', '🍎', 'a red apple'], ['banana', '바나나', '🍌', 'a yellow banana'], ['grapes', '포도', '🍇', 'a bunch of purple grapes'], ['orange', '오렌지', '🍊', 'an orange fruit with a leaf'], ['strawberry', '딸기', '🍓', 'a strawberry'], ['watermelon', '수박', '🍉', 'a slice of watermelon'],
    ['bread', '빵', '🍞', 'a loaf of bread'], ['milk', '우유', '🥛', 'a glass of milk'], ['egg', '달걀', '🥚', 'a white egg'], ['rice', '밥', '🍚', 'a bowl of white rice'], ['cheese', '치즈', '🧀', 'a wedge of yellow cheese with holes'], ['water', '물', '💧', 'a clear glass of water']]);
  const family = A([['mother', '어머니', '👩', 'a kind mother, an adult woman with an apron'], ['father', '아버지', '👨', 'a friendly father, an adult man with a tie'], ['sister', '언니·누나·여동생', '👧', 'a girl with pigtails'], ['brother', '형·오빠·남동생', '👦', 'a boy with a cap'],
    ['grandmother', '할머니', '👵', 'a grandmother with grey hair and glasses'], ['grandfather', '할아버지', '👴', 'a grandfather with white hair and a cane'], ['baby', '아기', '👶', 'a baby in a diaper holding a rattle'], ['family', '가족', '👪', 'a family of four standing together, parents and two kids'],
    ['friend', '친구', '🧑‍🤝‍🧑', 'two kids holding hands as friends'], ['uncle', '삼촌', '🧔', 'a young adult man with a short beard waving'], ['aunt', '이모·고모', '👩‍🦱', 'a young adult woman with curly hair waving']], 'person');
  const body = A([['head', '머리', '🙂', 'a round cartoon head of a teddy bear, only the head'], ['eye', '눈', '👁️', 'one big cartoon eye'], ['nose', '코', '👃', 'a cartoon nose'], ['mouth', '입', '👄', 'a smiling cartoon mouth'], ['ear', '귀', '👂', 'one cartoon ear'], ['hand', '손', '✋', 'an open hand showing five fingers'],
    ['foot', '발', '🦶', 'one bare foot'], ['arm', '팔', '💪', 'one bent arm'], ['leg', '다리', '🦵', 'one bare cartoon leg from thigh to foot, slightly bent at the knee'], ['hair', '머리카락', '💇', 'long wavy brown hair on a wig stand'], ['tooth', '이', '🦷', 'one white tooth with a sparkle']]);
  const clothes = A([['shirt', '셔츠', '👕', 'a blue t-shirt'], ['pants', '바지', '👖', 'a pair of jeans'], ['skirt', '치마', '🩳', 'a pink skirt'], ['dress', '원피스', '👗', 'a yellow dress'], ['shoes', '신발', '👟', 'a pair of sneakers'], ['socks', '양말', '🧦', 'a pair of striped socks'],
    ['hat', '모자', '👒', 'a straw hat with a ribbon'], ['coat', '외투', '🧥', 'a warm winter coat'], ['gloves', '장갑', '🧤', 'a pair of red gloves'], ['scarf', '목도리', '🧣', 'a striped scarf'], ['pajamas', '잠옷', '🩱', 'a set of star-patterned pajamas, top and bottom']]);
  const home = A([['house', '집', '🏠', 'a small house with a red roof'], ['door', '문', '🚪', 'a wooden door'], ['window', '창문', '🪟', 'a window with curtains'], ['bed', '침대', '🛏️', 'a bed with a blanket and a pillow'], ['chair', '의자', '🪑', 'a wooden chair'], ['table', '탁자', '🍽️', 'a wooden table'],
    ['lamp', '전등', '💡', 'a table lamp that is on'], ['clock', '시계', '🕰️', 'a round wall clock with hands and no numbers'], ['sofa', '소파', '🛋️', 'a green sofa'], ['kitchen', '부엌', '🍳', 'a tiny kitchen corner with a stove, a pot and a sink'], ['bathroom', '화장실', '🛁', 'a tiny bathroom corner with a bathtub and a sink'], ['key', '열쇠', '🔑', 'a golden key']]);
  const school = A([['book', '책', '📖', 'a closed thick book with a blank cover'], ['pencil', '연필', '✏️', 'a yellow pencil'], ['eraser', '지우개', '🧽', 'a pink rubber eraser'], ['ruler', '자', '📏', 'a wooden ruler with tick marks and no numbers'], ['bag', '가방', '🎒', 'a school backpack'], ['desk', '책상', '🪑', 'a school desk'],
    ['teacher', '선생님', '🧑‍🏫', 'a teacher, an adult holding a pointer next to an empty board'], ['student', '학생', '🧑‍🎓', 'a student kid with a backpack raising a hand'], ['notebook', '공책', '📓', 'a spiral notebook with a blank cover'], ['crayon', '크레용', '🖍️', 'three colorful crayons with plain blank paper wrappers and no writing'], ['scissors', '가위', '✂️', 'a pair of scissors'], ['classroom', '교실', '🏫', 'a tiny classroom corner with desks and an empty green board']]);
  const vehicles = A([['car', '자동차', '🚗', 'a red car'], ['bus', '버스', '🚌', 'a yellow bus'], ['train', '기차', '🚆', 'a train engine with one carriage'], ['bicycle', '자전거', '🚲', 'a bicycle'], ['airplane', '비행기', '✈️', 'an airplane'], ['boat', '배', '⛵', 'a small sailboat'],
    ['truck', '트럭', '🚚', 'a delivery truck'], ['taxi', '택시', '🚕', 'a yellow taxi cab with a blank roof light'], ['subway', '지하철', '🚇', 'a subway train front coming out of a tunnel'], ['helicopter', '헬리콥터', '🚁', 'a helicopter'], ['motorcycle', '오토바이', '🏍️', 'a motorcycle'], ['ambulance', '구급차', '🚑', 'a white ambulance van with a red stripe and a red light on top, with absolutely no writing on it']]);
  const jobs = A([['doctor', '의사', '🧑‍⚕️', 'a doctor in a white coat with a stethoscope'], ['nurse', '간호사', '👩‍⚕️', 'a nurse in a light blue uniform holding a clipboard'], ['cook', '요리사', '🧑‍🍳', 'a cook with a tall white chef hat and a ladle'], ['farmer', '농부', '🧑‍🌾', 'a farmer with a straw hat and a hoe'],
    ['police_officer', '경찰관', '👮', 'a friendly police officer in a blue uniform'], ['firefighter', '소방관', '🧑‍🚒', 'a firefighter with a helmet and a hose'], ['pilot', '조종사', '🧑‍✈️', 'an airplane pilot in a uniform with a cap'], ['singer', '가수', '🧑‍🎤', 'a singer holding a microphone'],
    ['baker', '제빵사', '🥖', 'a baker holding a tray of bread'], ['dentist', '치과 의사', '🦷', 'a dentist holding a big toothbrush and a small mirror'], ['driver', '운전사', '🚌', 'a bus driver sitting at a big steering wheel']], 'person').concat(['teacher']);
  const feelings = A([['happy', '기쁜', '😊', 'smiling brightly with sparkles'], ['sad', '슬픈', '😢', 'crying with a tear'], ['angry', '화난', '😠', 'frowning with puffed cheeks and a steam puff'], ['scared', '무서운', '😨', 'trembling and hiding behind its paws'], ['tired', '피곤한', '😩', 'slumping with droopy eyes and a sweat drop'],
    ['hungry', '배고픈', '🤤', 'holding its rumbling tummy and looking at an empty bowl'], ['thirsty', '목마른', '🥵', 'panting with its tongue out reaching for a water bottle'], ['sleepy', '졸린', '😴', 'yawning in a nightcap holding a pillow'], ['excited', '신난', '🤩', 'jumping with both arms up and star eyes'], ['surprised', '놀란', '😲', 'with wide eyes and an open mouth'], ['sick', '아픈', '🤒', 'lying under a blanket with a thermometer in its mouth']], 'feeling');
  const nature = A([['sun', '해', '☀️', 'a smiling sun'], ['moon', '달', '🌙', 'a crescent moon'], ['star', '별', '⭐', 'a yellow star'], ['tree', '나무', '🌳', 'a leafy green tree'], ['flower', '꽃', '🌸', 'a pink flower with a stem'], ['mountain', '산', '⛰️', 'a mountain with a snowy top'],
    ['river', '강', '🏞️', 'a winding blue river between green banks'], ['sea', '바다', '🌊', 'a patch of blue sea with waves'], ['sky', '하늘', '🌤️', 'the sky itself, not a character: a round sticker that shows nothing but bright blue daytime sky with thin wispy streaks and two tiny distant birds'], ['cloud', '구름', '☁️', 'a fluffy white cloud'], ['rain', '비', '🌧️', 'raindrops falling from a grey cloud'], ['snow', '눈', '❄️', 'snowflakes falling on a small snow pile']]);
  const actions = A([['run', '달리다', '🏃', 'running fast'], ['jump', '뛰다', '🤸', 'jumping high in the air'], ['walk', '걷다', '🚶', 'walking calmly'], ['eat', '먹다', '🍽️', 'eating a sandwich'], ['drink', '마시다', '🥤', 'drinking from a cup with a straw'], ['sleep', '자다', '😴', 'sleeping in a bed'],
    ['read', '읽다', '📖', 'reading an open book'], ['write', '쓰다', '✍️', 'writing on paper with a pencil'], ['sing', '노래하다', '🎤', 'singing with music notes floating'], ['dance', '춤추다', '💃', 'dancing happily'], ['swim', '수영하다', '🏊', 'swimming in water with goggles'], ['draw', '그리다', '🎨', 'drawing a picture on an easel with a crayon']], 'action');
  const town = A([['bakery', '빵집', '🥐', 'a bakery shop with a striped awning and bread in the window'], ['bank', '은행', '🏦', 'a small bank building with columns and a coin emblem'], ['market', '시장', '🧺', 'an outdoor market stall with fruit and vegetables'], ['farm', '농장', '🚜', 'a farm with a red barn and a field'],
    ['park', '공원', '🌳', 'a park with a bench, a tree and a path'], ['library', '도서관', '📚', 'a library building with a big open-book emblem'], ['school', '학교', '🏫', 'a school building with a bell tower'], ['hospital', '병원', '🏥', 'a hospital building with a heart emblem'],
    ['restaurant', '식당', '🍴', 'a small restaurant with outdoor tables and a fork-and-spoon emblem'], ['playground', '놀이터', '🛝', 'a playground with a slide and swings'], ['fountain', '분수', '⛲', 'a stone fountain with water'], ['shop', '가게', '🏪', 'a small corner shop with a display window']], 'place');
  const farm = A([['carrot', '당근', '🥕', 'an orange carrot with green leaves'], ['potato', '감자', '🥔', 'a brown potato'], ['tomato', '토마토', '🍅', 'a red tomato'], ['wheat', '밀', '🌾', 'a bundle of golden wheat'], ['onion', '양파', '🧅', 'an onion'], ['pumpkin', '호박', '🎃', 'an orange pumpkin without a face'],
    ['honey', '꿀', '🍯', 'a jar of golden honey with a wooden dipper'], ['jam', '잼', '🫙', 'a jar of strawberry jam with a cloth lid'], ['wool', '양털', '🧶', 'a ball of soft white wool yarn'], ['chicken', '닭', '🐔', 'a white hen'], ['sheep', '양', '🐑', 'a fluffy sheep'], ['bee', '벌', '🐝', 'a cute honey bee']]);
  const seasons = A([['spring', '봄', '🌱', 'a spring scene vignette: cherry blossoms and a sprout'], ['summer', '여름', '🏖️', 'a summer scene vignette: an empty sandy beach with a parasol, a sandcastle, blue waves and a bright sun, no people'], ['fall', '가을', '🍂', 'an autumn scene vignette: a tree with orange and red falling leaves'], ['winter', '겨울', '⛄', 'a winter scene vignette: a snowman and snowy pine trees']], 'scene');
  const weather = A([['sunny', '화창한', '☀️', 'a bright sun in a clear blue sky patch'], ['cloudy', '흐린', '☁️', 'many grey clouds covering the sky patch'], ['rainy', '비 오는', '🌧️', 'an open umbrella in heavy rain'], ['snowy', '눈 오는', '🌨️', 'a small house roof covered in thick snow while snow falls'],
    ['windy', '바람 부는', '🌬️', 'a tree bending in strong wind with swirling leaves'], ['stormy', '폭풍우 치는', '⛈️', 'a dark cloud with a lightning bolt and rain'], ['hot', '더운', '🥵', 'a melting ice pop under a blazing sun'], ['cold', '추운', '🥶', 'a shivering snowman-shaped ice cube with icicles']], 'scene');
  // 알파벳에서만 쓰는 낱말
  A([['ice_cream', '아이스크림', '🍦', 'an ice cream cone'], ['juice', '주스', '🧃', 'a glass of orange juice with a straw'], ['kite', '연', '🪁', 'a diamond kite with a tail'], ['queen', '여왕', '👑', 'a queen with a crown and a long dress', null], ['umbrella', '우산', '☂️', 'an open umbrella'],
    ['van', '승합차', '🚐', 'a plain blue minivan with no logo or badge, empty, side-front view'], ['violin', '바이올린', '🎻', 'a violin with a bow'], ['box', '상자', '📦', 'a cardboard box'], ['fox', '여우', '🦊', 'a fox'], ['yo_yo', '요요', '🪀', 'a yo-yo toy with a string', 'yo-yo'], ['zebra', '얼룩말', '🦓', 'a zebra'], ['zoo', '동물원', '🦒', 'a zoo entrance with a plain blank wooden arch, a giraffe and an elephant peeking over the fence']]);

  // ── 글자·색·도형으로 보여 주는 낱말 ────────────────────────
  const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  const TENS = ['', 'ten', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const KO_N = ['영', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열하나', '열둘', '열셋', '열넷', '열다섯', '열여섯', '열일곱', '열여덟', '열아홉', '스물'];
  const KO_T = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];
  /** 수를 영어로: 47 → forty-seven */
  const numWord = (n) => (n <= 20 ? ONES[n] : n === 100 ? 'one hundred' : TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''));
  const num1 = G([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => [`n${n}`, ONES[n], KO_N[n], String(n)]), 'num');
  const num2 = G([11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map((n) => [`n${n}`, ONES[n], KO_N[n], String(n)]), 'num');
  const num3 = ['n10', 'n20'].concat(G([30, 40, 50, 60, 70, 80, 90].map((n) => [`n${n}`, TENS[n / 10], KO_T[n / 10], String(n)]).concat([['n100', 'one hundred', '백', '100']]), 'num'));
  const colors = G([['c_red', 'red', '빨강', '#e8413c'], ['c_blue', 'blue', '파랑', '#2f7fe6'], ['c_yellow', 'yellow', '노랑', '#ffd21f'], ['c_green', 'green', '초록', '#34b356'], ['c_orange', 'orange', '주황', '#ff8a1f'], ['c_purple', 'purple', '보라', '#8d4fd8'],
    ['c_pink', 'pink', '분홍', '#ff86b7'], ['c_brown', 'brown', '갈색', '#8a5a33'], ['c_black', 'black', '검정', '#262626'], ['c_white', 'white', '하양', '#ffffff'], ['c_gray', 'gray', '회색', '#9aa0a6']], 'col');
  const days = G([['d_sun', 'Sunday', '일요일', '일'], ['d_mon', 'Monday', '월요일', '월'], ['d_tue', 'Tuesday', '화요일', '화'], ['d_wed', 'Wednesday', '수요일', '수'], ['d_thu', 'Thursday', '목요일', '목'], ['d_fri', 'Friday', '금요일', '금'], ['d_sat', 'Saturday', '토요일', '토']], 'day');
  const months = G(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m, i) => [`m${i + 1}`, m, `${i + 1}월`, `${i + 1}월`]), 'month');
  const shapes = G([['s_circle', 'circle', '동그라미', 'circle'], ['s_square', 'square', '네모', 'square'], ['s_triangle', 'triangle', '세모', 'triangle'], ['s_rectangle', 'rectangle', '긴 네모', 'rectangle'], ['s_star', 'star', '별 모양', 'star'], ['s_heart', 'heart', '하트', 'heart'], ['s_oval', 'oval', '달걀 모양', 'oval'], ['s_diamond', 'diamond', '마름모', 'diamond']], 'shape');
  const letters = G(['A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z'].map((c) => [`L_${c}`, c, `${c} 글자`, c + c.toLowerCase()]), 'letter');
  const sizes = G([['z_big', 'big', '큰', 'big'], ['z_small', 'small', '작은', 'small'], ['z_long', 'long', '긴', 'long'], ['z_short', 'short', '짧은', 'short'], ['z_tall', 'tall', '키가 큰', 'tall']], 'size');

  // ── 알파벳: 글자 · 소리(한글로 가까운 소리) · 그 글자로 시작하는 낱말 ──
  const ALPHA = [['A', '애', ['apple', 'airplane']], ['B', '브', ['banana', 'bear']], ['C', '크', ['cat', 'car']], ['D', '드', ['dog', 'door']], ['E', '에', ['egg', 'elephant']], ['F', '프', ['fish', 'flower']], ['G', '그', ['grapes', 'gloves']],
    ['H', '흐', ['hat', 'house']], ['I', '이', ['ice_cream']], ['J', '즈', ['juice', 'jump']], ['K', '크', ['key', 'kite']], ['L', '르', ['lion', 'lamp']], ['M', '므', ['monkey', 'milk']], ['N', '느', ['nose', 'nurse']],
    ['O', '오', ['orange']], ['P', '프', ['pig', 'pencil']], ['Q', '쿠', ['queen']], ['R', '르', ['rabbit', 'ruler']], ['S', '스', ['sun', 'socks']], ['T', '트', ['tiger', 'tree']], ['U', '어', ['umbrella', 'uncle']],
    ['V', '브', ['van', 'violin']], ['W', '우', ['watermelon', 'window']], ['X', '크스', ['box', 'fox']], ['Y', '이', ['yo_yo']], ['Z', '즈', ['zebra', 'zoo']]];

  // ── 문장 · 대화 ───────────────────────────────────────────
  // lines [영어, 뜻] · order 차례 맞추기에 쓸 줄 번호 · reply [묻는 말, 맞는 대답, [다른 대답들]]
  // role { npc 주민, turns: [주민 말, 뜻, 내가 할 말, [다른 말들]] }
  const TALK = [
    { id: 't_greet', name: '인사하기', icon: '👋', tier: 0, npc: 'tori',
      lines: [['Hello!', '안녕!'], ['Good morning.', '좋은 아침이에요.'], ['How are you?', '어떻게 지내요?'], ["I'm fine, thank you.", '잘 지내요, 고마워요.'], ['Nice to meet you.', '만나서 반가워요.'], ['Goodbye!', '잘 가요!'], ['See you tomorrow.', '내일 만나요.']],
      order: [3, 4, 6],
      reply: [['How are you?', "I'm fine, thank you.", ['Goodbye!', 'Good night.']], ['Nice to meet you.', 'Nice to meet you, too.', ["I'm seven.", 'See you tomorrow.']], ['Goodbye!', 'See you tomorrow.', ['Good morning.', "I'm fine, thank you."]]],
      role: { turns: [['Good morning!', '좋은 아침!', 'Good morning.', ['Good night.', 'Goodbye!']], ['How are you?', '어떻게 지내?', "I'm fine, thank you.", ['Nice to meet you.', 'See you tomorrow.']], ['Goodbye!', '잘 가!', 'See you tomorrow.', ['Hello!', 'How are you?']]] } },
    { id: 't_intro', name: '나를 소개하기', icon: '🙋', tier: 0, npc: 'owl',
      lines: [["What's your name?", '이름이 무엇인가요?'], ['My name is Sam.', '내 이름은 샘이에요.'], ['How old are you?', '몇 살인가요?'], ['I am eight years old.', '나는 여덟 살이에요.'], ['Where are you from?', '어디에서 왔나요?'], ['I am from Korea.', '나는 한국에서 왔어요.'], ['I live in a small village.', '나는 작은 마을에 살아요.']],
      order: [1, 3, 5, 6],
      reply: [["What's your name?", 'My name is Sam.', ['I am eight years old.', 'I am from Korea.']], ['How old are you?', 'I am eight years old.', ['My name is Sam.', "I'm fine, thank you."]], ['Where are you from?', 'I am from Korea.', ['I am eight years old.', 'Nice to meet you.']]],
      role: { turns: [['Hello! My name is Sam. Nice to meet you.', '안녕! 내 이름은 샘이야. 만나서 반가워.', 'Nice to meet you, too.', ['I am from Korea.', 'Goodbye!']], ['Where are you from?', '어디에서 왔니?', 'I am from Korea.', ['I am eight years old.', 'Good morning.']], ['Do you live in this village?', '이 마을에 사니?', 'Yes. I live in a small village.', ['My name is Sam.', 'Nice to meet you.']]] } },
    { id: 't_like', name: '좋아하는 것 말하기', icon: '💛', tier: 0, npc: 'baker',
      lines: [['I like apples.', '나는 사과를 좋아해요.'], ["I don't like carrots.", '나는 당근을 좋아하지 않아요.'], ['Do you like milk?', '우유를 좋아하나요?'], ['Yes, I do.', '네, 좋아해요.'], ["No, I don't.", '아니요, 좋아하지 않아요.'], ['What do you like?', '무엇을 좋아하나요?'], ['My favorite food is bread.', '내가 가장 좋아하는 음식은 빵이에요.']],
      order: [0, 2, 5, 6],
      reply: [['Do you like milk?', 'Yes, I do.', ['I am fine.', 'It is a cat.']], ['What do you like?', 'I like apples.', ['Yes, I do.', "No, I don't."]], ['Do you like carrots?', "No, I don't.", ['I like apples.', 'My name is Sam.']]],
      role: { turns: [['Do you like bread?', '빵을 좋아하니?', 'Yes, I do.', ['I am eight.', 'Goodbye!']], ['What do you like?', '무엇을 좋아하니?', 'I like apples.', ['Yes, I do.', 'Good morning.']], ['Do you like carrots?', '당근은 좋아하니?', "No, I don't.", ['I like apples.', "I'm fine."]]] } },
    { id: 't_time', name: '시간과 요일 묻기', icon: '🕒', tier: 1, npc: 'gramp',
      lines: [['What time is it?', '몇 시인가요?'], ["It's three o'clock.", '세 시예요.'], ["It's half past seven.", '일곱 시 반이에요.'], ["It's time for lunch.", '점심 먹을 시간이에요.'], ['What day is it today?', '오늘은 무슨 요일인가요?'], ["It's Monday.", '월요일이에요.'], ['I get up at seven.', '나는 일곱 시에 일어나요.']],
      order: [0, 3, 4, 6],
      reply: [['What time is it?', "It's three o'clock.", ["It's Monday.", 'I like apples.']], ['What day is it today?', "It's Monday.", ["It's three o'clock.", 'Yes, I do.']], ['What time do you get up?', 'I get up at seven.', ["It's time for lunch.", "It's Monday."]]],
      role: { turns: [['Excuse me. What time is it?', '실례해요. 몇 시니?', "It's three o'clock.", ["It's Monday.", 'I am eight.']], ['What day is it today?', '오늘은 무슨 요일이니?', "It's Monday.", ["It's half past seven.", 'Yes, I do.']], ['Oh! Is it time for lunch?', '오! 점심 먹을 시간이니?', "Yes, it's time for lunch.", ['I get up at seven.', 'Goodbye!']]] } },
    { id: 't_price', name: '값 묻기', icon: '⭐', tier: 1, npc: 'trader',
      lines: [['How much is this?', '이것은 얼마인가요?'], ["It's five stars.", '별 다섯 개예요.'], ['How many apples do you want?', '사과를 몇 개 원하나요?'], ['I want three apples.', '사과 세 개를 원해요.'], ["That's too expensive.", '너무 비싸요.'], ["That's cheap!", '싸네요!'], ["I'll take it.", '그것으로 할게요.']],
      order: [0, 2, 3],
      reply: [['How much is this?', "It's five stars.", ['I want three apples.', "It's Monday."]], ['How many apples do you want?', 'I want three apples.', ["It's five stars.", "That's cheap!"]], ["It's one star.", "That's cheap!", ["That's too expensive.", 'How old are you?']]],
      role: { turns: [['Hello! How much is this apple?', '안녕! 이 사과는 얼마니?', "It's five stars.", ["It's Monday.", 'I am fine.']], ['Hmm. How much are three apples?', '음. 사과 세 개는 얼마니?', "It's fifteen stars.", ["It's five o'clock.", 'I like apples.']], ["Good. I'll take three.", '좋아. 세 개를 살게.', 'Thank you. Here you are.', ["That's too expensive.", 'How much is this?']]] } },
    { id: 't_shop', name: '가게에서 주문하기', icon: '🧺', tier: 1, npc: 'baker',
      lines: [['Can I help you?', '도와드릴까요?'], ['Can I have some bread, please?', '빵 좀 주시겠어요?'], ['Here you are.', '여기 있어요.'], ['Thank you.', '고마워요.'], ["You're welcome.", '천만에요.'], ['Anything else?', '더 필요한 것이 있나요?'], ['No, thank you.', '아니요, 괜찮아요.']],
      order: [0, 1, 2],
      reply: [['Can I help you?', 'Can I have some bread, please?', ["You're welcome.", 'Here you are.']], ['Thank you.', "You're welcome.", ['Can I help you?', 'Anything else?']], ['Anything else?', 'No, thank you.', ['Here you are.', 'Can I help you?']]],
      role: { me: 1, turns: [['Can I have some bread, please?', '빵 좀 주겠니?', 'Here you are.', ['No, thank you.', 'Goodbye!']], ['Thank you.', '고맙구나.', "You're welcome.", ['Can I help you?', 'Here you are.']], ['Can I have some milk, too?', '우유도 줄 수 있니?', 'Yes. Here you are.', ['No, I am fine.', 'Thank you.']]] } },
    { id: 't_way', name: '길 묻고 알려 주기', icon: '🧭', tier: 2, npc: 'gran',
      lines: [['Excuse me.', '실례합니다.'], ['Where is the bakery?', '빵집이 어디에 있나요?'], ['Go straight.', '곧장 가세요.'], ['Turn left at the fountain.', '분수에서 왼쪽으로 도세요.'], ['Turn right at the bank.', '은행에서 오른쪽으로 도세요.'], ["It's next to the library.", '도서관 옆에 있어요.'], ["It's across from the park.", '공원 맞은편에 있어요.']],
      order: [1, 3, 4, 5],
      reply: [['Where is the bakery?', "It's next to the library.", ["It's three o'clock.", 'I like bread.']], ['Is the bank far from here?', "No. Go straight. It's near.", ['Yes, I do.', "It's Monday."]], ['Thank you for your help.', "You're welcome.", ['Excuse me.', 'Turn left.']]],
      role: { turns: [['Excuse me. Where is the bakery?', '실례해요. 빵집이 어디니?', 'Go straight.', ["It's five stars.", 'I am from Korea.']], ['And then?', '그다음은?', 'Turn left at the fountain.', ['Yes, I do.', "It's Monday."]], ['Is it next to the library?', '도서관 옆에 있니?', "Yes. It's next to the library.", ["No, I don't.", 'Good morning.']]] } },
    { id: 't_class', name: '교실 영어', icon: '🏫', tier: 1, npc: 'owl',
      lines: [['Stand up, please.', '일어나세요.'], ['Sit down, please.', '앉으세요.'], ['Open your book.', '책을 펴세요.'], ['Listen carefully.', '잘 들으세요.'], ['Raise your hand.', '손을 드세요.'], ['May I go to the bathroom?', '화장실에 가도 될까요?'], ['Be quiet, please.', '조용히 해 주세요.']],
      order: [2, 4, 5],
      reply: [['May I go to the bathroom?', 'Yes, you may.', ['Sit down, please.', 'I like apples.']], ['Are you ready?', "Yes, I'm ready.", ['Open your book.', "It's Monday."]], ['Do you understand?', 'Yes, I understand.', ['Be quiet, please.', 'Here you are.']]],
      role: { turns: [['Good morning, class! Sit down, please.', '좋은 아침, 여러분! 앉으세요.', 'Good morning, teacher.', ['Goodbye, teacher.', 'Here you are.']], ['Open your book. Are you ready?', '책을 펴요. 준비됐나요?', "Yes, I'm ready.", ['No, thank you.', "It's three o'clock."]], ['Do you have a question?', '물어볼 것이 있나요?', 'May I go to the bathroom?', ['Stand up, please.', 'Be quiet, please.']]] } },
    { id: 't_feel', name: '기분과 날씨 말하기', icon: '🌤️', tier: 0, npc: 'gran',
      lines: [['How do you feel?', '기분이 어때요?'], ["I'm happy.", '나는 기뻐요.'], ["I'm hungry.", '나는 배고파요.'], ["How's the weather?", '날씨가 어때요?'], ["It's sunny today.", '오늘은 화창해요.'], ["It's rainy and cold.", '비가 오고 추워요.'], ['Take your umbrella.', '우산을 가져가요.']],
      order: [0, 4, 6],
      reply: [["How's the weather?", "It's sunny today.", ["I'm happy.", 'I am eight.']], ['How do you feel?', "I'm happy.", ["It's rainy and cold.", "It's Monday."]], ["It's rainy today.", 'Take your umbrella.', ["I'm hungry.", 'Good morning.']]],
      role: { turns: [['Hello, dear. How do you feel?', '안녕, 얘야. 기분이 어떠니?', "I'm happy.", ["It's sunny today.", 'Go straight.']], ["How's the weather today?", '오늘 날씨는 어떠니?', "It's sunny today.", ["I'm hungry.", 'Yes, I do.']], ['Are you hungry?', '배고프니?', "Yes, I'm hungry.", ["It's rainy and cold.", 'See you tomorrow.']]] } },
    { id: 't_can', name: '가족과 할 수 있는 것', icon: '👪', tier: 2, npc: 'farmer',
      lines: [['This is my mother.', '이분은 우리 어머니예요.'], ['Who is he?', '그는 누구인가요?'], ['He is my brother.', '그는 내 남동생이에요.'], ['I can swim.', '나는 수영할 수 있어요.'], ["I can't fly.", '나는 날 수 없어요.'], ['Can you ride a bicycle?', '자전거를 탈 수 있나요?'], ['Yes, I can.', '네, 할 수 있어요.']],
      order: [0, 2, 5],
      reply: [['Who is he?', 'He is my brother.', ['Yes, I can.', 'I can swim.']], ['Can you ride a bicycle?', 'Yes, I can.', ['He is my brother.', 'This is my mother.']], ['Can you fly?', "No, I can't.", ['Yes, I do.', 'I am fine.']]],
      role: { turns: [['Hello! Who is she?', '안녕! 저분은 누구시니?', 'This is my mother.', ['I can swim.', "It's Monday."]], ['Can you ride a bicycle?', '자전거를 탈 수 있니?', 'Yes, I can.', ['He is my brother.', 'Go straight.']], ['Can you help me on the farm?', '농장 일을 도와줄 수 있니?', 'Yes, I can help you.', ["No, I don't like it.", 'Who is he?']]] } },
  ];

  // ── 읽기 ──────────────────────────────────────────────────
  // text [영어, 뜻] · qs: q 영어 물음, k 우리말 물음, c 보기(첫째가 정답 — 화면에서는 섞는다)
  const READ = [
    { id: 'r_cat', name: 'My Cat', ko: '내 고양이', tier: 0, pic: 'cat', text: [['I have a cat.', '나는 고양이가 있어요.'], ['My cat is white.', '내 고양이는 하얘요.'], ['My cat likes milk.', '내 고양이는 우유를 좋아해요.'], ['I love my cat.', '나는 내 고양이를 사랑해요.']],
      qs: [{ q: 'What animal is it?', k: '어떤 동물인가요?', c: ['a cat', 'a dog', 'a fish'] }, { q: 'What color is the cat?', k: '고양이는 무슨 색인가요?', c: ['white', 'black', 'brown'] }, { q: 'What does the cat like?', k: '고양이는 무엇을 좋아하나요?', c: ['milk', 'bread', 'water'] }] },
    { id: 'r_bag', name: 'My Bag', ko: '내 가방', tier: 0, pic: 'bag', text: [['This is my bag.', '이것은 내 가방이에요.'], ['It is red.', '빨간색이에요.'], ['I have two books.', '나는 책이 두 권 있어요.'], ['I have one pencil.', '나는 연필이 한 자루 있어요.']],
      qs: [{ q: 'What color is the bag?', k: '가방은 무슨 색인가요?', c: ['red', 'blue', 'green'] }, { q: 'How many books?', k: '책은 몇 권인가요?', c: ['two', 'one', 'three'] }, { q: 'How many pencils?', k: '연필은 몇 자루인가요?', c: ['one', 'two', 'five'] }] },
    { id: 'r_sun', name: 'A Sunny Day', ko: '화창한 날', tier: 0, pic: 'sunny', text: [['It is sunny today.', '오늘은 화창해요.'], ['I go to the park.', '나는 공원에 가요.'], ['I see a big tree.', '큰 나무가 보여요.'], ['A bird sings.', '새가 노래해요.'], ['I am happy.', '나는 기뻐요.']],
      qs: [{ q: 'How is the weather?', k: '날씨가 어떤가요?', c: ['sunny', 'rainy', 'snowy'] }, { q: 'Where do I go?', k: '어디에 가나요?', c: ['the park', 'the school', 'the bank'] }, { q: 'What sings?', k: '무엇이 노래하나요?', c: ['a bird', 'a tree', 'a cat'] }] },
    { id: 'r_fam', name: 'My Family', ko: '우리 가족', tier: 0, pic: 'family', text: [['This is my family.', '우리 가족이에요.'], ['My father is tall.', '아버지는 키가 커요.'], ['My mother likes flowers.', '어머니는 꽃을 좋아해요.'], ['My baby brother is small.', '아기 남동생은 작아요.'], ['We eat rice together.', '우리는 함께 밥을 먹어요.']],
      qs: [{ q: 'Who is tall?', k: '누가 키가 큰가요?', c: ['my father', 'my mother', 'my brother'] }, { q: 'What does my mother like?', k: '어머니는 무엇을 좋아하나요?', c: ['flowers', 'rice', 'milk'] }, { q: 'What do we eat?', k: '우리는 무엇을 먹나요?', c: ['rice', 'bread', 'apples'] }] },
    { id: 'r_farm', name: 'On the Farm', ko: '농장에서', tier: 1, pic: 'farm', text: [['Today I go to the farm.', '오늘 나는 농장에 가요.'], ['I see three cows and two pigs.', '소 세 마리와 돼지 두 마리가 보여요.'], ['The farmer gives me a carrot.', '농부가 나에게 당근을 줘요.'], ['I water the plants in the morning.', '나는 아침에 식물에 물을 줘요.'], ['The plants grow every day.', '식물은 날마다 자라요.'], ['I like the farm very much.', '나는 농장이 아주 좋아요.']],
      qs: [{ q: 'How many cows are there?', k: '소는 몇 마리인가요?', c: ['three', 'two', 'five'] }, { q: 'Who gives me a carrot?', k: '누가 당근을 주나요?', c: ['the farmer', 'the teacher', 'the baker'] }, { q: 'When do I water the plants?', k: '언제 물을 주나요?', c: ['in the morning', 'at night', 'on Sunday'] }] },
    { id: 'r_day', name: 'My Day', ko: '나의 하루', tier: 1, pic: 'clock', text: [['I get up at seven.', '나는 일곱 시에 일어나요.'], ['I eat bread and drink milk.', '나는 빵을 먹고 우유를 마셔요.'], ['I go to school by bus.', '나는 버스를 타고 학교에 가요.'], ['After school, I play with my friend.', '학교가 끝나면 친구와 놀아요.'], ['I read a book at night.', '밤에는 책을 읽어요.'], ['I go to bed at nine.', '나는 아홉 시에 자요.']],
      qs: [{ q: 'What time do I get up?', k: '몇 시에 일어나나요?', c: ['at seven', 'at nine', 'at six'] }, { q: 'How do I go to school?', k: '학교에 어떻게 가나요?', c: ['by bus', 'by taxi', 'by train'] }, { q: 'What do I do at night?', k: '밤에 무엇을 하나요?', c: ['read a book', 'play with my friend', 'drink milk'] }] },
    { id: 'r_mkt', name: 'At the Market', ko: '시장에서', tier: 1, pic: 'market', text: [['My mother and I go to the market.', '어머니와 나는 시장에 가요.'], ['We buy apples, eggs and bread.', '우리는 사과와 달걀과 빵을 사요.'], ['The apples are red and sweet.', '사과는 빨갛고 달아요.'], ['The baker says, "Good morning!"', '제빵사가 "좋은 아침!" 하고 말해요.'], ['I carry the bag for my mother.', '나는 어머니를 위해 가방을 들어요.'], ['She says, "Thank you."', '어머니가 "고마워." 하고 말해요.']],
      qs: [{ q: 'Where do we go?', k: '어디에 가나요?', c: ['the market', 'the park', 'the library'] }, { q: 'What do we buy?', k: '무엇을 사나요?', c: ['apples, eggs and bread', 'milk and cheese', 'books and pencils'] }, { q: 'Who carries the bag?', k: '누가 가방을 드나요?', c: ['I do', 'the baker', 'my mother'] }] },
    { id: 'r_rain', name: 'A Rainy Day', ko: '비 오는 날', tier: 1, pic: 'rainy', text: [['It is rainy today.', '오늘은 비가 와요.'], ['I cannot play at the playground.', '나는 놀이터에서 놀 수 없어요.'], ['I stay home and draw a picture.', '나는 집에서 그림을 그려요.'], ['I draw a yellow sun and a green tree.', '노란 해와 초록 나무를 그려요.'], ['My sister sings a song.', '누나가 노래를 불러요.'], ['Rainy days are fun, too.', '비 오는 날도 재미있어요.']],
      qs: [{ q: 'How is the weather?', k: '날씨가 어떤가요?', c: ['rainy', 'sunny', 'windy'] }, { q: 'What do I do at home?', k: '집에서 무엇을 하나요?', c: ['draw a picture', 'read a book', 'sleep'] }, { q: 'What color is the sun in my picture?', k: '그림 속 해는 무슨 색인가요?', c: ['yellow', 'green', 'red'] }] },
    { id: 'r_pet', name: 'Taking Care of a Pet', ko: '단짝 돌보기', tier: 2, pic: 'rabbit', text: [['I have a little rabbit at home.', '우리 집에는 작은 토끼가 있어요.'], ['Every morning, I give her fresh water and food.', '아침마다 깨끗한 물과 먹이를 줘요.'], ['She likes carrots, but she does not like onions.', '토끼는 당근을 좋아하지만 양파는 좋아하지 않아요.'], ['On Saturday, I clean her house.', '토요일에는 토끼 집을 청소해요.'], ['When she is sleepy, I am quiet.', '토끼가 졸릴 때 나는 조용히 해요.'], ['Taking care of a pet is hard work.', '동물을 돌보는 것은 힘든 일이에요.'], ['But it makes me happy.', '하지만 나는 기뻐요.']],
      qs: [{ q: 'What do I give the rabbit every morning?', k: '아침마다 토끼에게 무엇을 주나요?', c: ['fresh water and food', 'milk and bread', 'a new house'] }, { q: 'When do I clean her house?', k: '언제 집을 청소하나요?', c: ['on Saturday', 'every morning', 'on Monday'] }, { q: 'What does the rabbit not like?', k: '토끼가 좋아하지 않는 것은?', c: ['onions', 'carrots', 'water'] }] },
    { id: 'r_save', name: 'Saving My Stars', ko: '별 모으기', tier: 2, pic: 'bank', text: [['I want a new bicycle.', '나는 새 자전거를 갖고 싶어요.'], ['It costs one hundred stars.', '값은 별 백 개예요.'], ['I have only forty stars now.', '지금은 별이 마흔 개뿐이에요.'], ['So I help at the bakery every weekend.', '그래서 주말마다 빵집 일을 도와요.'], ['I put ten stars in the bank each week.', '주마다 별 열 개를 은행에 넣어요.'], ['I do not buy candy.', '나는 사탕을 사지 않아요.'], ['In six weeks, I can buy the bicycle.', '여섯 주 뒤에는 자전거를 살 수 있어요.'], ['Saving is slow, but it works.', '모으는 일은 느리지만 효과가 있어요.']],
      qs: [{ q: 'What do I want?', k: '무엇을 갖고 싶어 하나요?', c: ['a new bicycle', 'a new bag', 'some candy'] }, { q: 'How many stars do I have now?', k: '지금 별은 몇 개인가요?', c: ['forty', 'one hundred', 'ten'] }, { q: 'Where do I help every weekend?', k: '주말마다 어디에서 일을 돕나요?', c: ['at the bakery', 'at the bank', 'at the farm'] }] },
    { id: 'r_guest', name: 'A Visitor in Our Village', ko: '마을에 온 손님', tier: 2, pic: 'fountain', text: [['A visitor came to our village yesterday.', '어제 우리 마을에 손님이 왔어요.'], ['She was from Canada and spoke English.', '캐나다에서 왔고 영어로 말했어요.'], ['She asked, "Where is the library?"', '손님이 "도서관이 어디인가요?" 하고 물었어요.'], ['I said, "Go straight and turn left at the fountain."', '나는 "곧장 가서 분수에서 왼쪽으로 도세요." 하고 말했어요.'], ['She smiled and said, "Thank you very much."', '손님이 웃으며 "정말 고마워요." 하고 말했어요.'], ['I was nervous, but I did it.', '떨렸지만 나는 해냈어요.'], ['Now I want to learn more English.', '이제 영어를 더 배우고 싶어요.']],
      qs: [{ q: 'Where was the visitor from?', k: '손님은 어디에서 왔나요?', c: ['Canada', 'Korea', 'the library'] }, { q: 'What was she looking for?', k: '손님은 무엇을 찾고 있었나요?', c: ['the library', 'the fountain', 'the bakery'] }, { q: 'How did I feel at first?', k: '처음에 나는 기분이 어땠나요?', c: ['nervous', 'angry', 'sleepy'] }] },
    { id: 'r_season', name: 'Four Seasons', ko: '사계절', tier: 2, pic: 'fall', text: [['Korea has four seasons.', '한국에는 사계절이 있어요.'], ['In spring, flowers bloom and the weather is warm.', '봄에는 꽃이 피고 날씨가 따뜻해요.'], ['Summer is hot, so many people go to the sea.', '여름은 더워서 많은 사람이 바다에 가요.'], ['In fall, the leaves turn red and yellow.', '가을에는 나뭇잎이 빨갛고 노랗게 변해요.'], ['Farmers are busy because it is harvest time.', '거두는 때라서 농부들이 바빠요.'], ['Winter is cold and snowy.', '겨울은 춥고 눈이 와요.'], ['My favorite season is fall because the sky is beautiful.', '나는 하늘이 아름다워서 가을을 가장 좋아해요.']],
      qs: [{ q: 'How many seasons does Korea have?', k: '한국에는 계절이 몇 개 있나요?', c: ['four', 'two', 'three'] }, { q: 'Why are farmers busy in fall?', k: '가을에 농부들이 바쁜 까닭은?', c: ['it is harvest time', 'it is cold and snowy', 'they go to the sea'] }, { q: 'What is my favorite season?', k: '내가 가장 좋아하는 계절은?', c: ['fall', 'spring', 'winter'] }] },
  ];

  // ── 단원 ──────────────────────────────────────────────────
  const WU = (id, sec, name, icon, tier, words, desc) => ({ id, sec, kind: 'words', name, icon, tier, words, desc });
  const QU = (id, name, icon, tier, gen, desc) => ({ id, sec: 'base', kind: 'quiz', name, icon, tier, gen, desc });
  // 문장 쓰기 — [묶음 이름, [[id, 영어, 뜻, 그림 낱말]]]. 모두 원어민 녹음이 있는 문장(문장·대화, 읽기)에서 골랐다. 짧은 것부터
  const SENTS = [
    ['짧은 문장', [['red', 'It is red.', '빨간색이에요.', 'c_red'], ['happy', 'I am happy.', '나는 기뻐요.', 'happy'], ['swim', 'I can swim.', '나는 수영할 수 있어요.', 'swim'], ['fly', "I can't fly.", '나는 날 수 없어요.', 'bird'], ['thank', 'Thank you.', '고마워요.', 'flower'], ['yes', 'Yes, I can.', '네, 할 수 있어요.', 'star']]],
    ['인사하는 문장', [['how', 'How are you?', '어떻게 지내요?', 'friend'], ['morning', 'Good morning.', '좋은 아침이에요.', 'sun'], ['here', 'Here you are.', '여기 있어요.', 'box'], ['excuse', 'Excuse me.', '실례합니다.', 'door'], ['meet', 'Nice to meet you.', '만나서 반가워요.', 'hand'], ['see', 'See you tomorrow.', '내일 만나요.', 'moon']]],
    ['나를 말하는 문장', [['apples', 'I like apples.', '나는 사과를 좋아해요.', 'apple'], ['cat', 'I have a cat.', '나는 고양이가 있어요.', 'cat'], ['hungry', "I'm hungry.", '나는 배고파요.', 'hungry'], ['love', 'I love my cat.', '나는 내 고양이를 사랑해요.', 'cat'], ['books', 'I have two books.', '나는 책이 두 권 있어요.', 'book'], ['park', 'I go to the park.', '나는 공원에 가요.', 'park']]],
    ['보고 말하는 문장', [['bag', 'This is my bag.', '이것은 내 가방이에요.', 'bag'], ['bird', 'A bird sings.', '새가 노래해요.', 'bird'], ['white', 'My cat is white.', '내 고양이는 하얘요.', 'cat'], ['tree', 'I see a big tree.', '큰 나무가 보여요.', 'tree'], ['milk', 'My cat likes milk.', '내 고양이는 우유를 좋아해요.', 'milk'], ['family', 'This is my family.', '우리 가족이에요.', 'family']]],
  ];
  // 단어 쓰기: 네 줄 공책에 손으로 쓰는 낱말. 짧은 것부터(여섯 글자까지, 소문자만)
  const WRITE = [
    ['세 글자', ['cat', 'dog', 'pig', 'cow', 'bee', 'sun', 'sea', 'sky', 'car', 'bus', 'bed', 'box', 'hat', 'key', 'egg', 'jam']],
    ['네 글자', ['fish', 'bird', 'bear', 'lion', 'milk', 'rice', 'moon', 'star', 'tree', 'rain', 'snow', 'book', 'hand', 'baby', 'door', 'kite']],
    ['다섯, 여섯 글자', ['apple', 'water', 'bread', 'tiger', 'house', 'train', 'cloud', 'chair', 'banana', 'orange', 'rabbit', 'monkey', 'flower', 'friend', 'school', 'pencil']],
  ];
  const UNITS = [
    { id: 'abc', sec: 'base', kind: 'alpha', name: '알파벳', icon: 'Aa', tier: 0, desc: '듣고, 큰 글자·작은 글자 쓰고, 낱말 찾기' },
    { id: 'wrt', sec: 'base', kind: 'write', name: '단어 쓰기', icon: '✏️', tier: 0, desc: 'cat, sun, apple … 손으로 쓰기', sets: WRITE },
    { id: 'wrs', sec: 'base', kind: 'sent', name: '문장 쓰기', icon: '📝', tier: 1, desc: 'I am happy. … 손으로 쓰기', sets: SENTS },
    WU('num1', 'base', '숫자 1~10', '1', 0, num1, 'one, two, three …'),
    QU('numc', '세어서 고르기', '🍎', 0, 'count', 'How many? 몇 개일까'),
    WU('num2', 'base', '숫자 11~20', '12', 0, num2, 'eleven, twelve …'),
    WU('num3', 'base', '십 단위 10~100', '50', 1, num3, 'ten, twenty, thirty …'),
    QU('num4', '100까지의 수', '47', 1, 'hundred', 'forty-seven 같은 수 듣고 읽기'),
    QU('numl', '나이·전화번호 듣기', '📞', 1, 'listen', '잘 듣고 숫자 찾기'),
    WU('col1', 'base', '색깔', '🎨', 0, colors, 'red, blue, yellow …'),
    QU('col2', '색 섞기', '🧪', 0, 'mix', 'red + yellow = ?'),
    QU('col3', '색과 모양으로 말하기', '🔵', 1, 'describe', 'a small blue star'),
    WU('day1', 'base', '요일', '📅', 0, days, 'Monday, Tuesday …'),
    WU('day2', 'base', '열두 달', '🗓️', 1, months, 'January, February …'),
    WU('day3', 'base', '계절과 날씨', '🌦️', 0, seasons.concat(weather), 'spring, sunny, rainy …'),
    QU('day4', '오늘과 달력 읽기', '📆', 1, 'calendar', '오늘은 무슨 요일? 달력 읽기'),
    WU('shp1', 'base', '모양', '🔺', 0, shapes, 'circle, square, triangle …'),
    QU('shp2', '크기 말하기', '📏', 0, 'size', 'big, small, long, short, tall'),
    QU('time1', '시계 읽기 · 몇 시', '🕒', 1, 'oclock', "It's three o'clock."),
    QU('time2', '시계 읽기 · 반과 15분', '🕞', 2, 'half', "half past · quarter past · quarter to"),
    WU('w_animals', 'word', '동물', '🐶', 0, animals),
    WU('w_food', 'word', '과일과 음식', '🍎', 0, food),
    WU('w_family', 'word', '가족', '👪', 0, family),
    WU('w_body', 'word', '몸', '🖐️', 0, body),
    WU('w_clothes', 'word', '옷', '👕', 0, clothes),
    WU('w_home', 'word', '집', '🏠', 0, home),
    WU('w_school', 'word', '학교', '🎒', 1, school),
    WU('w_vehicles', 'word', '탈것', '🚗', 0, vehicles),
    WU('w_jobs', 'word', '직업', '🧑‍🚒', 1, jobs),
    WU('w_feelings', 'word', '기분', '😊', 1, feelings),
    WU('w_nature', 'word', '자연', '🌳', 0, nature),
    WU('w_actions', 'word', '움직임', '🏃', 1, actions),
    WU('w_farm', 'word', '농장과 시장', '🥕', 0, farm),
    WU('w_town', 'word', '우리 마을', '🏘️', 2, town),
  ].concat(TALK.map((t) => Object.assign({ sec: 'talk', kind: 'talk', desc: t.lines[0][0] }, t)))
    .concat(READ.map((r) => Object.assign({ sec: 'read', kind: 'read', icon: '📄', desc: r.ko }, r)));

  const SECTIONS = [
    { id: 'base', name: '기초', icon: '🔤', color: '#3f9fdc', desc: '알파벳 · 숫자 · 색 · 요일 · 모양 · 시계' },
    { id: 'word', name: '낱말 묶음', icon: '🧺', color: '#34b37a', desc: '동물 · 음식 · 가족 · 탈것 …' },
    { id: 'talk', name: '문장과 대화', icon: '💬', color: '#f08a3c', desc: '인사 · 주문 · 길 묻기 …' },
    { id: 'read', name: '읽기', icon: '📖', color: '#8a6fe8', desc: '짧은 글 읽고 물음에 답하기' },
    { id: 'game', name: '복습 놀이', icon: '🎲', color: '#e0607e', desc: '짝 맞추기 · 빙고 · 색칠 …' },
  ];
  // 복습 놀이 (min: 이 나이대부터 보인다)
  const GAMES = [
    { id: 'pairs', name: '짝 맞추기', icon: '🃏', min: 0, desc: '그림과 낱말 짝을 찾아요' },
    { id: 'bingo', name: '빙고', icon: '🎯', min: 0, desc: '듣고 찾아 한 줄을 만들어요' },
    { id: 'gap', name: '빠진 글자', icon: '🔡', min: 0, desc: '빈칸에 들어갈 글자는?' },
    { id: 'paint', name: '듣고 색칠하기', icon: '🖌️', min: 0, desc: 'Color the star blue!' },
    { id: 'search', name: '낱말 찾기', icon: '🔎', min: 1, desc: '글자판에 숨은 낱말을 찾아요' },
  ];
  // 마을과 잇는 것: 작물·물건(village_data.js 의 id) → 낱말, 건물(SITES id) → 낱말
  const VILLAGE = {
    items: { carrot: 'carrot', wheat: 'wheat', potato: 'potato', tomato: 'tomato', berry: 'strawberry', apple: 'apple', egg: 'egg', milk: 'milk', wool: 'wool', honey: 'honey', bread: 'bread', jam: 'jam', juice: 'juice', chicken: 'chicken', cow: 'cow', sheep: 'sheep', bee: 'bee' },
    signs: { fountain: 'fountain', park: 'park', playground: 'playground', library: 'library', bank: 'bank', market: 'market', bakery: 'bakery', toFarm: 'farm', toPlayground: 'playground', school: 'school', clinic: 'hospital', fruitshop: 'shop', bookshop: 'shop' },
    // 외국에서 온 손님(8세부터): 날마다 한 가지를 물어본다. [손님 말, 뜻, 내가 할 말, 다른 말들, 이 대화를 배우는 단원]
    visitor: [
      ['Hello! Nice to meet you.', '안녕! 만나서 반가워.', 'Nice to meet you, too.', ['Goodbye!', "I'm hungry."], 't_greet'],
      ['Where are you from?', '어디에서 왔니?', 'I am from Korea.', ['I am fine.', "It's Monday."], 't_intro'],
      ['Excuse me. Where is the bakery?', '실례해요. 빵집이 어디니?', 'Go straight.', ["It's five stars.", 'Yes, I do.'], 't_way'],
      ['How much is this apple?', '이 사과는 얼마니?', "It's five stars.", ["It's three o'clock.", 'I like apples.'], 't_price'],
      ['What time is it?', '지금 몇 시니?', "It's three o'clock.", ["It's Monday.", 'I am eight years old.'], 't_time'],
      ["How's the weather today?", '오늘 날씨는 어떠니?', "It's sunny today.", ["I'm happy.", 'Turn left.'], 't_feel'],
      ['Can I have some bread, please?', '빵 좀 줄 수 있니?', 'Here you are.', ['No, I am fine.', 'See you tomorrow.'], 't_shop'],
      ['Do you like your village?', '너희 마을을 좋아하니?', 'Yes, I do.', ['I can swim.', "It's half past seven."], 't_like'],
    ],
  };

  window.ENGLISH_DATA = { W, DUP, UNITS, SECTIONS, GAMES, ALPHA, TALK, READ, VILLAGE, numWord, ONES, TENS, KO_N,
    sets: { animals, food, family, body, clothes, home, school, vehicles, jobs, feelings, nature, actions, farm, town, seasons, weather, num1, num2, num3, colors, days, months, shapes, sizes, letters } };
})();
