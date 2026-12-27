/* 단짝 방의 돌봄 상황(약 30가지)과 놀이 더하기(14가지) — window.PetNeeds. petroom.js 의 장면 도구(_eng)로 그린다.
   · 단짝이 때때로 무언가를 바란다(save.pet.need): 가려워요(pet.js 그대로) · 물 마시고 싶어요 · 화장실 · 이 닦기 · 목욕과 머리 말리기 · 콧물 · 열나요
     · 상처(pet.js 약·밴드 그대로) · 배 아파요 · 졸려요(재우기 그대로) · 심심해요 · 무서워요 · 추워요 · 더워요 · 배고파요(밥 그대로) · 간식 · 옷 갈아입기
     · 머리 빗기 · 발톱 다듬기 · 산책 · 책 읽어 주기 · 노래 · 꼭 안아 주기 · 친구와 싸웠어요 · 재채기 · 햇빛 쬐기 · 방 정리 · 화분 물 주기 · 쓰레기 버리기 · 생일 · 비 오는 날 젖은 발.
   · 단계마다(아기·유아는 도와주고, 어린이부터는 같이 하거나 알려 준다), 때(아침·낮·저녁·밤)·날씨(비)·철(여름·겨울)에 따라 나온다.
     방에 있는 동안 몇 분에 하나씩, 하루에 같은 것은 한 번. 안 해 줘도 아프거나 삐지지 않고, 조용히 사라진다. 별은 없다.
   · 하나하나가 생활 습관·예의·배려·자연 가운데 한 가지를 가르치고(lesson), 끝나면 보호자 기록(교육 목표 표 · 단짝 돌보기)에 적힌다.
   · 그림은 모두 있는 것(assets/village 의 home_·bd_·furn_·item_ 와 이모지). 아이는 '친구'. 해설 말은 lines(), 단짝 말은 palLines(). */
(function () {
  'use strict';
  const E = () => window.PetRoom._eng;
  const B = () => window.Buddy;
  const MIN = 60000;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pickOf = (a) => a[Math.floor(Math.random() * a.length)];
  /** 지금 때: 시각(기기 시계) · 비 · 철(village.js 의 날씨) */
  function ctx(p) {
    const h = new Date().getHours(), w = (window.Village && window.Village.weather && window.Village.weather()) || {};
    return { hour: h, part: h < 11 ? 0 : h < 17 ? 1 : h < 21 ? 2 : 3, rain: !!w.rain, season: w.season || 'spring', lv: B().lvOf(p), p, day: window.Pet.dayOf() };
  }
  // 해설이 읽는 말(가르침)
  const L = {
    water: '목이 마르면 물을 마셔요. 달콤한 음료보다 물이 몸에 제일 좋아요.',
    potty: '쉬가 마려우면 참지 말고 화장실에 가요. 물을 내리고, 꼭 손을 씻어요.', pottyBig: '단짝이 혼자 화장실에 다녀왔어요. 손 씻는 것만 챙겨 줘요.',
    teeth: '밥을 먹고 나면 이를 닦아요. 위아래 구석구석 치카치카!',
    bath: '깨끗이 씻고 머리를 잘 말려야 감기에 안 걸려요.',
    nose: '콧물은 휴지로 닦고, 쓴 휴지는 쓰레기통에 버려요.',
    fever: '이마가 뜨거우면 체온을 재요. 아플 때는 꼭 어른에게 말해요.', feverEnd: '열이 조금 내렸어요. 물을 마시고 푹 쉬면 나아요.',
    tummy: '배가 아플 때는 따뜻하게 하고 쉬어요. 찬 것은 조금만 먹어요.',
    scared: '무서울 때는 꼭 안아 달라고 말해도 돼요. 불을 켜면 어둠도 괜찮아요.',
    cold: '추우면 옷을 하나 더 입고 따뜻한 것을 마셔요.', hot: '더우면 그늘에서 쉬고 물을 자주 마셔요.',
    snack: '과일은 깨끗이 씻어서 먹어요. 나눠 먹으면 더 맛있어요!',
    dress: '깨끗한 옷으로 갈아입어요. 벗은 옷은 빨래 바구니에!',
    comb: '아침에 머리를 빗으면 단정해요. 거울을 보고 살살 빗어요.',
    nails: '발톱이 길면 다칠 수 있어요. 발톱은 어른과 같이 조심조심 다듬어요.',
    walk: '마당을 한 바퀴 걸으면 몸도 마음도 가벼워져요.',
    sing: '노래를 부르면 기분이 좋아져요. 같이 불러요!',
    hug: '꼭 안아 주면 마음이 따뜻해져요. 사랑해 하고 말해 줘요.',
    fight: '친구와 싸웠을 때는 먼저 마음을 말해 봐요. 그리고 미안해 하고 사과해요.', fightEnd: '내 마음도 말하고, 미안해도 말했어요. 내일 친구와 다시 놀 수 있어요.',
    sneeze: '재채기는 팔꿈치로 가려요. 그리고 손을 씻어요.',
    sun: '햇빛을 쬐면 뼈가 튼튼해져요. 커튼을 열고 기지개!',
    tidy: '놀고 난 장난감은 제자리에 정리해요. 같이 하면 금방이에요.',
    plant: '화분도 목이 말라요. 흙이 마르면 물을 줘요.',
    trash: '쓰레기는 쓰레기통에. 종이는 종이끼리, 병은 병끼리 나눠 버려요.',
    birthday: '생일 축하해요! 태어나 줘서 고마워요.',
    wetfeet: '비 오는 날 젖은 발은 수건으로 닦아요. 그래야 감기에 안 걸려요.',
    done: '참 잘 돌봐 주었어요!', bored: '심심하대요. 무엇을 하고 놀까요?',
  };
  // 단짝이 하는 말(단짝 목소리)
  const PT = {
    water: '목말라. 물 마시고 싶어!', potty: '쉬 마려워. 화장실 가고 싶어!', teeth: '밥 먹었으니까 이 닦을래. 같이 해 줘!', bath: '끈적끈적해. 씻고 싶어!',
    nose: '훌쩍. 콧물이 나.', fever: '머리가 뜨거워. 힘이 없어.', tummy: '배가 아파. 꾸르륵.', bored: '심심해. 같이 놀자!', scared: '무서워. 깜깜해.',
    cold: '추워. 덜덜.', hot: '더워. 땀이 나.', snack: '간식 먹고 싶어!', dress: '옷 갈아입을래!', comb: '머리가 엉켰어. 빗어 줘!', nails: '발톱이 길어졌어.',
    walk: '산책 가고 싶어!', read: '책 읽어 줘!', sing: '노래 불러 줘!', hug: '안아 줘!', fight: '친구랑 싸웠어. 속상해.', sneeze: '에취! 에취!',
    sun: '햇빛 쬐고 싶어!', tidy: '방이 어질러졌어. 같이 치울래?', plant: '화분이 목말라 보여.', trash: '쓰레기가 있어. 같이 버리자!', birthday: '오늘 내 생일이야!', wetfeet: '발이 젖었어. 축축해.',
    thanks: '고마워! 기분이 좋아졌어.', sorry: '미안해. 내가 먼저 말할게.', mind: '내 장난감을 안 빌려줘서 화가 났어.', better: '이제 괜찮아!', clean: '개운하다!', yum: '맛있다!', warm: '따뜻해!', cool: '시원해!', love: '나도 사랑해!',
  };
  const NEEDS = [
    { id: 'water', icon: '💧', name: '물 주기', lv: [0, 4], goal: 'habit', w: () => 2,
      async scene(c, q) { c.prop({ id: 'home_sink', x: c.X.sink, b: 3, h: 46, z: 1 }); await c.heroTo(c.X.sink + 8); c.setFace(-1); const cup = c.prop({ emo: '🥤', on: 'hero', dx: 82, dy: 34, h: 24 }); c.float(c.el(), '물 떠 왔어'); await c.toPet(); await c.tapN('🥤 컵을 잡아 입에 대 줘요', 2, async (i) => { cup.on('pet', 70, 40); c.S().sfx('good'); c.float(q, ['꿀꺽', '꿀꺽꿀꺽'][i]); c.H().pose('eat', 700); await c.wait(0.5); cup.on('hero', 82, 34); await c.wait(0.2); }, c.G.drag(cup, 'mouth', { dwell: 1000 })); c.float(c.el(), '나도 꿀꺽'); await c.wait(0.5); cup.drop(); c.petSay(PT.thanks); } },
    { id: 'potty', icon: '🚽', name: '화장실 가기', lv: [1, 4], goal: 'habit', w: (x) => (x.lv <= 2 ? 2 : 1),
      async scene(c, q, x) {
        c.prop({ id: 'home_toilet', x: c.X.bed, b: 3, h: 50, z: 1 }); c.prop({ id: 'home_basin', x: c.X.sink, b: 3, h: 48, z: 1 });
        if (x.lv <= 2) { await c.toPet(); c.hand(true); await c.heroTo(c.X.bed - 14); c.hand(false); c.setFace(1); await c.petTo(c.X.bed, false, true); c.sit(16); await c.tapN('👏 손뼉을 짝짝 두드려 응원해요', 2, async (i) => { c.S().sfx('good'); c.float(q, ['쉬~', '성공!'][i]); c.hop(c.el(), 1); await c.wait(0.4); }, c.G.tap('me')); }
        else { c.say(L.pottyBig); await c.petTo(c.X.bed, false, true); c.sit(16); c.float(q, '쉬~'); await c.wait(1.2); }
        await c.tapN('🚽 손잡이를 아래로 쓱 내려요', 1, async () => { c.S().sfx('whoosh'); c.FX().burstAt(q, { n: 8, bits: ['💧', '🫧'], spread: 70, size: 20 }); c.float(q, '쏴아~'); await c.wait(0.5); }, c.G.swipe('down', [c.X.bed + 7, 44, 14], { ring: 1 }));
        c.sit(0); await Promise.all([c.petTo(c.X.sink + 11, false, true), c.heroTo(c.X.sink - 9)]); c.setFace(1); c.face(-1);
        await c.tapN('🧼 비누로 두 손을 문질러요', 2, async () => { c.S().sfx('blip'); c.foam(q); c.foam(c.el()); await c.wait(0.3); }, c.G.rub([c.X.sink + 1, 34, 16], { emo: '🧼' }, { bits: ['🫧'] })); c.B().saw('teeth'); c.petSay(PT.clean);
      } },
    { id: 'teeth', icon: '🪥', name: '이 닦기', lv: [1, 4], goal: 'habit', w: (x) => (x.part === 2 || x.part === 0 ? 2 : 1),
      async scene(c, q, x) { c.prop({ id: 'home_basin', x: c.X.sink, b: 3, h: 48, z: 1 }); if (x.lv <= 1) { await c.toPet(); c.hand(true); await c.heroTo(c.X.sink - 9); c.hand(false); } else await c.heroTo(c.X.sink - 9); await c.petTo(c.X.sink + 11, false, true); c.setFace(1); c.face(-1); const b1 = c.prop({ id: 'bd_brush', emo: '🪥', on: 'hero', dx: 82, dy: 44, h: 30 }), b2 = c.prop({ id: 'bd_brush', emo: '🪥', on: 'pet', dx: 80, dy: 48, h: 30 }); await c.tapN('🪥 칫솔로 이를 문질러 줘요', 3, async (i) => { c.S().sfx('blip'); c.float(c.el(), '치카치카'); c.float(q, ['위에서', '아래로', '구석구석'][i]); b1.rot(25); b2.rot(25); await c.wait(0.15); b1.rot(-20); b2.rot(-20); await c.wait(0.2); b1.rot(0); b2.rot(0); await c.wait(0.2); }, c.G.rub('mouth', b2, { bits: ['🫧'] })); b1.drop(); b2.drop(); c.foam(q); c.B().saw('teeth'); c.petSay(PT.clean); } },
    { id: 'bath', icon: '🛁', name: '목욕하기', lv: [0, 4], goal: 'habit', w: (x) => (x.part === 2 ? 2 : 1),
      async scene(c, q, x) { c.prop({ id: x.lv <= 1 ? 'bd_tub' : 'home_bath', x: c.X.tub + 4, b: 3, h: x.lv <= 1 ? 32 : 40, z: 1 }); if (x.lv <= 1) { await c.toPet(); c.carry(true); await c.heroTo(c.X.tub + 17); c.carry(false); } else await c.heroTo(c.X.tub + 18); c.setFace(-1); await c.petTo(c.X.tub + 4, false, true); c.face(1); c.sit(8); await c.tapN('🧽 거품으로 살살 문질러 씻겨요', 3, async (i) => { c.S().sfx('blip'); c.foam(q); c.float(q, ['보글', '쓱쓱', '반짝'][i]); await c.wait(0.3); }, c.G.rub('belly', { emo: '🧽' }, { bits: ['🫧'] })); c.sit(0); await c.petTo(c.X.tub + 13, false, true); const d = c.prop({ emo: '💨', on: 'hero', dx: 84, dy: 50, h: 22 }); await c.tapN('💨 바람을 머리에 이리저리 쐬어요', 2, async () => { c.S().sfx('whoosh'); c.float(q, '뽀송뽀송'); c.H().pose('wiggle', 600); await c.wait(0.5); }, c.G.rub('head', d, { bits: ['💨'] })); d.drop(); c.H().washed(); c.petSay(PT.clean); } },
    { id: 'nose', icon: '🧻', name: '콧물 닦기', lv: [0, 4], goal: 'habit', w: (x) => (x.season === 'winter' || x.rain ? 2 : 1),
      async scene(c, q, x) { await c.toPet(); const t = c.prop({ emo: '🧻', on: 'hero', dx: 82, dy: 40, h: 22 }); await c.tapN('🧻 휴지로 코를 쓱쓱 닦아 줘요', 2, async (i) => { t.on('pet', 60, 55); t.size(28); c.S().sfx('pop'); c.float(q, ['흥!', '깨끗!'][i]); await c.wait(0.45); t.on('hero', 82, 40); t.size(22); await c.wait(0.2); }, c.G.rub('mouth', t)); const bin = c.prop({ id: 'prop_bin', emo: '🗑️', x: c.X.door + 6, b: 3, h: 26, z: 1 }); await c.heroTo(c.X.door + 12); await c.tapN('🗑️ 휴지를 쓰레기통에 넣어요', 1, async () => { t.drop(); c.S().sfx('good'); c.float(c.el(), '쏙!'); await c.wait(0.4); }, c.G.drag(t, bin)); void bin; void x; } },
    { id: 'fever', icon: '🌡️', name: '열 재기', lv: [0, 4], goal: 'habit', w: (x) => (x.season === 'winter' ? 1.2 : 0.7),
      async scene(c, q) { await c.toPet(); const th = c.prop({ emo: '🌡️', on: 'hero', dx: 84, dy: 44, h: 24 }); await c.tapN('🌡️ 체온계를 이마에 대요', 1, async () => { th.on('pet', 56, 62); th.size(30); await c.wait(0.9); c.float(q, '38도', 'warn'); c.S().sfx('pop'); await c.wait(0.5); }, c.G.drag(th, 'head', { dwell: 900 })); th.drop(); c.say(L.fever); c.prop({ id: 'home_sink', x: c.X.sink, b: 3, h: 46, z: 1 }); await c.heroTo(c.X.sink + 8); const tw = c.prop({ id: 'bd_towel', emo: '🧊', on: 'hero', dx: 82, dy: 36, h: 24 }); await c.toPet(); await c.tapN('🧊 물수건을 이마에 올려 줘요', 2, async (i) => { tw.on('pet', 50, 82); tw.size(26); c.S().sfx('good'); c.float(q, ['시원해', '조금 나아'][i]); await c.wait(0.5); }, c.G.drag(tw, 'head', { dwell: 800 })); await c.wait(0.4); tw.drop(); c.say(L.feverEnd); c.H().boost('rest', 10); c.petSay(PT.better); } },
    { id: 'tummy', icon: '🤕', name: '배 아플 때', lv: [0, 4], goal: 'habit', w: () => 0.8,
      async scene(c, q) { await c.toPet(); const bl = c.prop({ id: 'bd_blanket', on: 'pet', dx: 50, dy: 10, h: 60 }); await c.tapN('🤲 배를 동글동글 쓰다듬어요', 3, async (i) => { c.S().sfx('letter'); c.float(q, ['살살', '동글동글', '따뜻해'][i]); c.H().pose('wiggle', 600); await c.wait(0.4); }, c.G.rub('belly', null, { bits: ['💗'] })); const tea = c.prop({ emo: '🍵', on: 'hero', dx: 82, dy: 36, h: 22 }); await c.tapN('🍵 컵을 잡아 입에 대 줘요', 1, async () => { tea.on('pet', 70, 40); c.S().sfx('good'); c.float(q, '호록'); await c.wait(0.6); }, c.G.drag(tea, 'mouth')); tea.drop(); bl.drop(); c.H().boost('rest', 8); c.petSay(PT.better); } },
    { id: 'bored', icon: '🎈', name: '놀아 주기', lv: [0, 4], goal: 'share', w: (x) => (x.p.st.fun < 60 ? 2 : 1), play: 1 },
    { id: 'scared', icon: '😨', name: '무서울 때', lv: [0, 4], goal: 'share', w: (x) => (x.part === 3 ? 3 : x.rain && x.part === 2 ? 2 : 0),
      async scene(c, q, x) { const lamp = c.prop({ id: 'furn_lamp', x: c.X.bed - 22, b: 3, h: 52, z: 1, cls: 'off' }); if (x.rain) { c.float(q, '우르릉!'); c.S().sfx('bump'); } await c.toPet(); c.carry(true); await c.tapN('🤗 단짝을 꼬옥 누르고 있어요', 2, async (i) => { c.S().sfx('good'); c.hearts(q); c.float(c.el(), ['괜찮아', '내가 있잖아'][i], 'good'); await c.wait(0.5); }, c.G.hold('pal', 900, { bits: ['💗'] })); c.carry(false); await c.heroTo(c.X.bed - 10); await c.tapN('💡 전등을 톡 눌러 켜요', 1, async () => { lamp.el.classList.remove('off'); c.S().sfx('magic'); c.float(q, '환하다!'); await c.wait(0.5); }, c.G.tap(lamp)); c.petSay(PT.better); } },
    { id: 'cold', icon: '🧣', name: '추울 때', lv: [0, 4], goal: 'habit', w: (x) => (x.season === 'winter' ? 3 : x.part === 0 && x.season !== 'summer' ? 1 : 0),
      async scene(c, q) { await c.toPet(); const sc = c.prop({ id: 'wr_scarf', emo: '🧣', on: 'hero', dx: 82, dy: 40, h: 24 }); await c.tapN('🧣 목도리를 잡아 목에 둘러 줘요', 1, async () => { sc.on('pet', 50, 40); sc.size(34); c.S().sfx('good'); c.float(q, '포근해'); await c.wait(0.5); }, c.G.drag(sc, 'belly')); const bl = c.prop({ id: 'bd_blanket', on: 'pet', dx: 50, dy: 6, h: 60 }); const tea = c.prop({ emo: '🍵', on: 'hero', dx: 82, dy: 36, h: 22 }); await c.tapN('🍵 코코아를 입에 가져다줘요', 1, async () => { tea.on('pet', 70, 40); c.S().sfx('good'); c.float(c.el(), '같이 마시자', 'good'); await c.wait(0.7); }, c.G.drag(tea, 'mouth')); tea.drop(); bl.drop(); sc.drop(); c.petSay(PT.warm); } },
    { id: 'hot', icon: '🪭', name: '더울 때', lv: [0, 4], goal: 'habit', w: (x) => (x.season === 'summer' ? 3 : x.part === 1 && x.season !== 'winter' ? 0.8 : 0),
      async scene(c, q) { await c.toPet(); const fan = c.prop({ id: 'item_hn_fan', emo: '🪭', on: 'hero', dx: 84, dy: 42, h: 26 }); await c.tapN('🪭 부채를 잡고 살랑살랑 흔들어요', 3, async (i) => { fan.rot(30); c.S().sfx('whoosh'); await c.wait(0.15); fan.rot(-30); await c.wait(0.15); fan.rot(0); c.float(q, ['살랑', '시원해', '고마워'][i]); await c.wait(0.3); }, c.G.shake('hand', fan, { bits: ['💨'] })); fan.drop(); const cup = c.prop({ emo: '🥤', on: 'hero', dx: 82, dy: 34, h: 22 }); await c.tapN('🥤 컵을 잡아 입에 대 줘요', 1, async () => { cup.on('pet', 70, 40); c.S().sfx('good'); c.float(q, '꿀꺽'); await c.wait(0.6); }, c.G.drag(cup, 'mouth')); cup.drop(); c.petSay(PT.cool); } },
    { id: 'snack', icon: '🍎', name: '간식 나누기', lv: [1, 4], goal: 'share', w: (x) => (x.part === 1 && x.p.st.food < 90 ? 1.5 : 0.5),
      async scene(c, q, x) { const fr = pickOf([['apple', 'item_apple', '🍎'], ['berry', 'item_berry', '🍓'], ['banana', '', '🍌']]); c.prop({ id: 'home_sink', x: c.X.sink, b: 3, h: 46, z: 1 }); await c.heroTo(c.X.sink + 8); c.setFace(-1); const f = c.prop({ id: fr[1], emo: fr[2], on: 'hero', dx: 82, dy: 36, h: 24 }); await c.tapN('🚿 과일을 물에 문질러 씻어요', 1, async () => { c.S().sfx('blip'); c.foam(c.el()); c.float(c.el(), '깨끗이'); await c.wait(0.5); }, c.G.rub([c.X.sink, 34, 16], f, { bits: ['💧', '🫧'] })); await c.toPet(); await c.tapN('🍽️ 과일을 단짝 입에 가져다줘요', 1, async () => { f.on('pet', 70, 40); c.S().sfx('good'); c.float(c.el(), '반은 너, 반은 나', 'good'); c.float(q, '냠냠'); c.H().pose('eat', 800); await c.wait(0.8); }, c.G.drag(f, 'mouth')); f.drop(); c.H().fed(fr[0]); c.B().saw('share'); c.petSay(PT.yum); void x; } },
    { id: 'dress', icon: '👕', name: '옷 갈아입기', lv: [1, 4], goal: 'habit', w: (x) => (x.part === 0 ? 2 : 0.5),
      async scene(c, q) { const chest = c.prop({ id: 'home_chest', emo: '🧺', x: c.X.door + 8, b: 3, h: 36, z: 1 }); await c.heroTo(c.X.door + 14); const sh = c.prop({ emo: pickOf(['👕', '👚', '🧥']), on: 'hero', dx: 82, dy: 40, h: 26 }); await c.toPet(); await c.tapN('👕 헌 옷은 위로 쓱, 새 옷은 입혀 줘요', 2, async (i) => { if (!i) { c.float(q, '벗고'); c.H().pose('wiggle', 600); } else { sh.on('pet', 50, 30); sh.size(36); c.S().sfx('good'); c.float(q, '입었다!'); } await c.wait(0.5); }, (i) => (i ? c.G.drag(sh, 'belly') : c.G.swipe('up', 'pal'))); const old = c.prop({ emo: '👕', on: 'hero', dx: 82, dy: 36, h: 22 }); await c.heroTo(c.X.door + 14); await c.tapN('🧺 벗은 옷을 바구니에 넣어요', 1, async () => { old.drop(); c.S().sfx('pop'); c.float(c.el(), '쏙!'); await c.wait(0.4); }, c.G.drag(old, chest)); await c.wait(0.4); sh.drop(); c.petSay(PT.thanks); } },
    { id: 'comb', icon: '🪮', name: '머리 빗기', lv: [0, 4], goal: 'habit', w: (x) => (x.part === 0 ? 2 : 0.6),
      async scene(c, q) { await c.toPet(); const cb = c.prop({ emo: '🪮', on: 'hero', dx: 84, dy: 48, h: 22 }); await c.tapN('🪮 빗으로 머리를 살살 빗어요', 3, async (i) => { cb.on('pet', 56, 80); cb.size(26); c.S().sfx('blip'); c.float(q, ['살살', '쓱쓱', '단정해'][i]); await c.wait(0.4); cb.on('hero', 84, 48); cb.size(22); await c.wait(0.15); }, c.G.rub('head', cb, { bits: ['✨'] })); cb.drop(); c.FX().burstAt(q, { n: 6, bits: ['✨'], spread: 60 }); c.petSay(PT.thanks); } },
    { id: 'nails', icon: '✂️', name: '발톱 다듬기', lv: [0, 4], goal: 'habit', w: () => 0.5,
      async scene(c, q) { await c.toPet(); c.say(L.nails); const cl = c.prop({ emo: '✂️', on: 'hero', dx: 84, dy: 40, h: 20 }); await c.tapN('✂️ 발톱에 한 번씩 갖다 대요', 4, async (i) => { cl.on('pet', [30, 70, 36, 64][i], 6); cl.size(22); c.S().sfx('pop'); c.float(q, ['똑', '똑', '똑', '다 됐다'][i]); await c.wait(0.4); cl.on('hero', 84, 40); cl.size(20); await c.wait(0.1); }, (i) => c.G.drag(cl, () => c.at('pet', [0.3, 0.7, 0.36, 0.64][i], 0.92, 0.15), { stay: 1 })); cl.drop(); c.petSay(PT.thanks); } },
    { id: 'walk', icon: '🌳', name: '마당 한 바퀴', lv: [1, 4], goal: 'nature', w: (x) => (x.rain || x.part === 3 ? 0 : 1.2),
      async scene(c, q) { await c.toPet(); c.hand(true); c.float(q, '♥'); await c.heroTo(c.X.door + 2); c.hand(false); c.float(c.el(), '마당으로!'); c.S().sfx('tap'); document.querySelector('#pet').classList.add('outside'); await c.tapN('👣 발자국을 톡 눌러 걸어가요', 3, async (i) => { c.hand(true); await c.heroTo([40, 80, c.X.door + 2][i]); c.hand(false); c.float(q, ['🌼', '🦋', '시원해'][i]); c.S().sfx('good'); await c.wait(0.3); }, (i) => c.G.tap([[40, 80, c.X.door + 8][i], 10, 14], { item: c.emo('👣') })); document.querySelector('#pet').classList.remove('outside'); c.H().boost('fun', 10); c.petSay(PT.thanks); } },
    { id: 'read', icon: '📖', name: '책 읽어 주기', lv: [0, 4], goal: 'ko', w: (x) => (x.part >= 2 ? 1.5 : 0.8), play: 'book' },
    { id: 'sing', icon: '🎵', name: '노래 불러 주기', lv: [0, 4], goal: 'share', w: () => 1,
      async scene(c, q) { await c.toPet(); const wd = ['반짝반짝', '작은 별', '아름답게', '비치네']; await c.tapN('🎵 떠 있는 음표를 톡톡!', 4, async (i) => { c.S().sfx(['letter', 'pop', 'good', 'magic'][i]); c.float(c.el(), wd[i], 'good'); c.api().speak(wd[i]); c.hop(i % 2 ? q : c.el(), 1); await c.wait(0.6); }, (i) => c.G.tap([38 + (i % 2) * 24, 62 + (i % 3) * 7, 12], { item: c.emo('🎵') })); c.hearts(q); c.petSay(PT.thanks); } },
    { id: 'hug', icon: '🤗', name: '꼭 안아 주기', lv: [0, 4], goal: 'share', w: () => 1,
      async scene(c, q) { await c.toPet(); c.carry(true); await c.tapN('🤗 단짝을 꼬옥 누르고 있어요', 2, async (i) => { c.S().sfx('good'); c.hearts(q); c.float(c.el(), ['꼭', '사랑해'][i], 'good'); await c.wait(0.6); }, c.G.hold('pal', 900, { bits: ['💗'] })); c.carry(false); c.petSay(PT.love); } },
    { id: 'fight', icon: '💬', name: '마음 들어 주기', lv: [2, 4], goal: 'manner', w: (x) => (x.part >= 1 ? 1 : 0.3),
      async scene(c, q) { await c.toPet(); c.petSay(PT.mind); await c.wait(1.6); await c.tapN('👂 머리를 쓰다듬으며 들어 줘요', 2, async (i) => { c.float(c.el(), ['그랬구나', '속상했겠다'][i], 'good'); c.hop(c.el(), 1); await c.wait(0.8); }, c.G.rub('head', null, { bits: ['💗'] })); c.say(L.fight); await c.tapN('🙏 단짝 손을 꼭 잡아 줘요', 1, async () => { c.petSay(PT.sorry); await c.wait(1.4); c.hearts(q); }, c.G.hold('belly', 900, { bits: ['💗'] })); c.B().saw('thanks'); c.say(L.fightEnd); } },
    { id: 'sneeze', icon: '🤧', name: '재채기 가리기', lv: [1, 4], goal: 'habit', w: (x) => (x.season === 'winter' || x.season === 'spring' ? 1.5 : 0.7),
      async scene(c, q) { await c.toPet(); c.float(q, '에취!'); c.S().sfx('bump'); await c.tapN('💪 팔꿈치를 입에 갖다 대요', 2, async (i) => { c.float(c.el(), i ? '이렇게!' : '팔꿈치로'); c.H().pose('tickle', 500); c.float(q, i ? '에취 (팔꿈치)' : '응?'); await c.wait(0.6); }, c.G.drag({ emo: '💪' }, 'mouth')); c.prop({ id: 'home_basin', x: c.X.sink, b: 3, h: 48, z: 1 }); await Promise.all([c.petTo(c.X.sink + 11, false, true), c.heroTo(c.X.sink - 9)]); c.setFace(1); c.face(-1); await c.tapN('🧼 비누로 두 손을 문질러요', 1, async () => { c.S().sfx('blip'); c.foam(q); c.foam(c.el()); await c.wait(0.4); }, c.G.rub([c.X.sink + 1, 34, 16], { emo: '🧼' }, { bits: ['🫧'] })); c.petSay(PT.clean); } },
    { id: 'sun', icon: '☀️', name: '햇빛 쬐기', lv: [0, 4], goal: 'nature', w: (x) => (x.part <= 1 && !x.rain ? 1 : 0),
      async scene(c, q) { const win = c.prop({ id: 'furn_window', emo: '🪟', x: 36, b: 50, h: 34, z: 1 }); await c.heroTo(30); await c.tapN('🪟 커튼을 옆으로 활짝 열어요', 1, async () => { win.el.classList.add('glow'); c.S().sfx('magic'); c.FX().burstAt(win.el, { n: 8, bits: ['☀️', '✨'], spread: 80 }); await c.wait(0.5); }, c.G.swipe('h', win)); await c.petTo(42, false, true); c.face(-1); await c.tapN('🙆 두 팔을 위로 쭈욱!', 2, async (i) => { c.hop(c.el()); c.hop(q); c.float(q, ['쭈욱', '아 좋다'][i]); c.S().sfx('good'); await c.wait(0.5); }, c.G.swipe('up', 'pal')); c.H().boost('rest', 6); c.petSay(PT.better); } },
    { id: 'tidy', icon: '🧸', name: '방 정리하기', lv: [1, 4], goal: 'habit', w: () => 1,
      async scene(c, q) { const toys = [['home_toy_bear', '🧸', 30], ['home_toy_car', '🚗', 56], ['home_toy_ball', '⚽', 70]].map(([id, emo, x]) => c.prop({ id, emo, x, b: 3, h: 12, z: 2 })); const box = c.prop({ id: 'home_toybox', emo: '🧺', x: c.X.door + 8, b: 3, h: 30, z: 1 }); await c.tapN('🧸 장난감을 끌어다 상자에 넣어요', 3, async (i, o) => { const t = o.pick.p; t.at(c.X.door + 8, 14); c.S().sfx('good'); c.hop(i % 2 ? q : c.el(), 1); c.float(box.el, ['쏙', '쏙', '다 했다!'][i], 'good'); await c.wait(0.4); t.drop(); }, c.G.any(toys, box)); c.B().saw('tidy'); c.petSay(PT.thanks); } },
    { id: 'plant', icon: '🪴', name: '화분 물 주기', lv: [1, 4], goal: 'nature', w: (x) => (x.part <= 1 ? 1 : 0.4),
      async scene(c, q) { const pot = c.prop({ id: 'home_plantpot', emo: '🪴', x: 92, b: 3, h: 30, z: 2 }); c.prop({ id: 'home_sink', x: c.X.sink, b: 3, h: 46, z: 1 }); await c.heroTo(c.X.sink + 8); const can = c.prop({ id: 'tool_can', emo: '🚿', on: 'hero', dx: 84, dy: 36, h: 26 }); await Promise.all([c.heroTo(84), c.petTo(76, false, true)]); c.setFace(1); c.face(1); await c.tapN('🚿 물뿌리개를 화분에 기울여요', 2, async (i) => { can.rot(-40); c.S().sfx('blip'); c.FX().burstAt(can.el, { n: 6, bits: ['💧'], spread: 50, size: 18 }); c.float(q, ['쪼르르', '쑥쑥 자라라'][i]); await c.wait(0.5); can.rot(0); await c.wait(0.2); }, c.G.drag(can, pot, { dwell: 900, bits: ['💧'] })); can.drop(); c.petSay(PT.thanks); } },
    { id: 'trash', icon: '🗑️', name: '쓰레기 버리기', lv: [1, 4], goal: 'nature', w: () => 0.9,
      async scene(c, q) { const bits = [['🧻', 34, '종이'], ['🧃', 52, '병·팩'], ['🍬', 66, '껍질']].map(([emo, x, n]) => Object.assign(c.prop({ emo, x, b: 3, h: 9, z: 2 }), { n })); const bin = c.prop({ id: 'prop_bin', emo: '🗑️', x: c.X.door + 8, b: 3, h: 28, z: 1 }); await c.tapN('🗑️ 쓰레기를 끌어다 통에 넣어요', 3, async (i, o) => { const t = o.pick.p; t.at(c.X.door + 8, 14); c.S().sfx('good'); c.hop(i % 2 ? q : c.el(), 1); c.float(bin.el, `${t.n} 쏙!`, 'good'); await c.wait(0.4); t.drop(); }, c.G.any(bits, bin)); c.FX().burstAt(bin.el, { n: 6, bits: ['✨'], spread: 50 }); c.petSay(PT.thanks); } },
    { id: 'birthday', icon: '🎂', name: '생일 축하', lv: [1, 4], goal: 'share', w: (x) => (x.day > 1 && x.day % 30 === 0 ? 10 : 0),
      async scene(c, q) { const cake = c.prop({ emo: '🎂', x: c.X.table, b: 24, h: 16, z: 4 }); c.prop({ id: 'bd_table', x: c.X.table, b: 3, h: 38, z: 1 }); await Promise.all([c.petTo(c.X.table + 13), c.heroTo(c.X.table - 13)]); c.setFace(1); c.face(-1); await c.tapN('🎵 떠 있는 음표를 톡톡!', 2, async (i) => { c.S().sfx('letter'); c.float(c.el(), ['생일 축하합니다', '사랑하는 단짝'][i], 'good'); c.hop(q); await c.wait(0.8); }, (i) => c.G.tap([40 + i * 20, 68, 12], { item: c.emo('🎵') })); await c.tapN('🎂 촛불을 꾹 눌러 후~ 불어요', 1, async () => { c.float(q, '후~'); c.S().sfx('magic'); c.api().confetti(30); await c.wait(0.6); }, c.G.hold(cake, 900, { bits: ['💨'] })); cake.drop(); c.hearts(q); c.petSay(PT.thanks); } },
    { id: 'wetfeet', icon: '🧺', name: '젖은 발 닦기', lv: [0, 4], goal: 'habit', w: (x) => (x.rain ? 3 : 0),
      async scene(c, q) { await c.toPet(); c.float(q, '축축'); const tw = c.prop({ id: 'bd_towel', emo: '🧺', on: 'hero', dx: 82, dy: 36, h: 26 }); await c.tapN('🧺 수건으로 발을 쓱쓱 닦아요', 2, async (i) => { tw.on('pet', [36, 64][i], 2); tw.size(30); c.S().sfx('blip'); c.float(q, ['한 발', '다른 발'][i]); await c.wait(0.5); tw.on('hero', 82, 36); tw.size(26); await c.wait(0.1); }, c.G.rub('feet', tw)); tw.drop(); c.petSay(PT.warm); } },
  ];
  const BY = Object.fromEntries(NEEDS.map((n) => [n.id, n]));
  const GOAL_N = { habit: '생활 습관', manner: '예의범절', share: '나눔과 배려', nature: '자연과 과학', ko: '한글' };

  // ── 바라는 것이 생기고 사라진다(pet.js 의 tick 이 부른다) ──
  function tick(p, active) {
    const now = Date.now();
    if (!p || !p.born || !window.PetRoom) return;
    if (p.need && (!BY[p.need.id] || now - p.need.at > 30 * MIN)) { p.need = null; p.needAt = now + rnd(3, 6) * MIN; }
    if (!p.needAt || p.needAt - now > 15 * MIN) p.needAt = now + rnd(1, 3) * MIN;
    if (p.need || now < p.needAt || p.asleep || p.ev || p.sulk) return;
    const x = ctx(p), b = B()._bd(), last = p.lastNeed;
    const pool = NEEDS.map((n) => ({ n, w: n.id !== last && x.lv >= n.lv[0] && x.lv <= n.lv[1] && !b.day.did[`n_${n.id}`] ? n.w(x) : 0 })).filter((o) => o.w > 0);
    if (!pool.length) { p.needAt = now + 10 * MIN; return; }
    let r = Math.random() * pool.reduce((s, o) => s + o.w, 0), n = pool[0].n;
    for (const o of pool) { r -= o.w; if (r <= 0) { n = o.n; break; } }
    p.need = { id: n.id, at: now }; p.needAt = now + rnd(5, 10) * MIN;
    if (active) { window.PetRoom._eng.H().talkText(PT[n.id] || PT.bored, 3600); window.PetRoom._eng.H().refresh(); }
  }
  const cur = (p) => (p && p.need && BY[p.need.id]) || null;
  /** 바라는 것을 들어준다 */
  function run() {
    const c = E(), p = c.P(), n = cur(p);
    if (!n) return false;
    if (n.play) { // 심심해요 · 책 읽어 주기 → 놀이로
      p.need = null; c.api().persist(); c.H().refresh();
      if (n.play === 'book') return c.start('play', 'book');
      c.say(L.bored); return c.start('play');
    }
    return c.scene(async () => {
      const q = c.me(), x = ctx(p);
      await n.scene(c, q, x);
      p.need = null; p.lastNeed = n.id; p.needAt = Date.now() + rnd(5, 10) * MIN;
      c.H().boost('fun', 6); c.H().care(2);
      B().did(`n_${n.id}`); goal(n.goal);
      c.S().sfx('fanfare'); c.hearts(q); c.H().joy('');
      c.say(L[n.id] && n.id !== 'fever' && n.id !== 'fight' ? L[n.id] : L.done); await c.wait(0.8);
    });
  }
  /** 보호자 기록(교육 목표 표): 한 번 들어준 것은 스스로 해낸 셈으로 적는다 */
  function goal(g) { try { const t = window.Village._t(), s = t.stat.goal; if (!s[g]) s[g] = { req: 0, ok: 0, hint: 0 }; s[g].req++; s[g].ok++; } catch (e) { /* 마을 기록이 아직 없으면 넘어간다 */ } }
  function parentHtml() {
    try {
      const n = B()._bd().n, done = NEEDS.filter((x) => n[`n_${x.id}`]);
      if (!done.length) return '';
      return `<section><h3>단짝의 바람 들어주기 <em>(단짝 방에서 내 캐릭터가 같이 한 생활 습관 · 배려)</em></h3><p class="vp-note">${done.map((x) => `${x.icon} ${x.name} ${n[`n_${x.id}`]}번(${GOAL_N[x.goal]})`).join(' · ')}</p></section>`;
    } catch (e) { return ''; }
  }

  // ── 놀이 더하기(방에서): buddy.js 의 PLAYS 에 room: 1 로 얹는다 ──
  const PLAYX = [
    { id: 'draw', icon: '🎨', name: '그림 그리기', lv: [1, 4], art: 'prop_easel' },
    { id: 'plane', icon: '✈️', name: '종이비행기', lv: [1, 4] },
    { id: 'music', icon: '🎹', name: '악기 연주', lv: [1, 4], art: 'furn_x_piano' },
    { id: 'house', icon: '🍲', name: '소꿉놀이', lv: [1, 4], art: 'bd_table' },
    { id: 'dino', icon: '🦖', name: '공룡 놀이', lv: [1, 4] },
    { id: 'treasure', icon: '🗺️', name: '보물찾기', lv: [2, 4] },
    { id: 'tickle', icon: '🤭', name: '간지럼 놀이', lv: [0, 4] },
    { id: 'shadow', icon: '🐰', name: '그림자 놀이', lv: [1, 4], art: 'furn_lamp' },
    { id: 'pillow', icon: '🛏️', name: '베개 싸움', lv: [2, 4] },
    { id: 'cards', icon: '🃏', name: '카드 짝 맞추기', lv: [2, 4] },
    { id: 'string', icon: '🪢', name: '실뜨기', lv: [2, 4] },
    { id: 'puzzle', icon: '🧩', name: '퍼즐 맞추기', lv: [1, 4] },
    { id: 'balloon', icon: '🎈', name: '풍선 치기', lv: [1, 4] },
    { id: 'doctor', icon: '🩺', name: '병원 놀이', lv: [2, 4] },
  ];
  const PLAY = {
    async draw(c, q) { const easel = c.prop({ id: 'prop_easel', emo: '🖼️', x: 60, b: 3, h: 44, z: 1 }); await Promise.all([c.heroTo(50), c.petTo(70, false, true)]); c.setFace(1); c.face(-1); const cols = ['🟥', '🟨', '🟦']; await c.tapN('🖌️ 붓으로 그림판을 쓱쓱 칠해요', 3, async (i) => { const who = i % 2 ? q : c.el(); c.S().sfx('letter'); c.prop({ emo: cols[i], x: 57 + i * 3, b: 24 + (i % 2) * 6, h: 6, z: 5 }); c.float(who, ['쓱쓱', '내 차례', '다 그렸다!'][i]); await c.wait(0.4); }, c.G.rub(easel, { emo: '🖌️' }, { bits: ['🟥', '🟨', '🟦'] })); c.FX().burstAt(q, { n: 8, bits: ['🎨', '✨'], spread: 80 }); },
    async plane(c, q) { const s = c.hero.x <= c.H().pos() ? 1 : -1; await c.heroTo(c.H().pos() - s * 20); c.setFace(s); const pl = c.prop({ emo: '✈️', on: 'hero', dx: 84, dy: 50, h: 22 }); await c.tapN('✈️ 비행기를 잡아 휙 날려요', 3, async (i) => { c.S().sfx('jump'); pl.free(c.hero.x, 46); pl.size(9); pl.at(c.hero.x + s * 40, 30); c.float(c.el(), '슝~'); await c.wait(0.45); c.petTo(c.hero.x + s * 36, true, true).catch(() => {}); await c.wait(0.5); c.float(q, ['잡았다!', '내가 던질게', '높이 날았다'][i]); pl.on('hero', 84, 50); pl.size(22); await c.wait(0.3); }, c.G.flick(pl, [Math.min(94, c.hero.x + s * 40), 44, 16])); pl.drop(); },
    async music(c, q) { c.prop({ id: 'furn_x_piano', emo: '🎹', x: 58, b: 3, h: 40, z: 1 }); await Promise.all([c.heroTo(48), c.petTo(68, false, true)]); c.setFace(1); c.face(-1); const notes = ['도', '레', '미', '파']; await c.tapN('🎹 건반을 하나씩 톡톡!', 4, async (i) => { c.S().sfx(['letter', 'pop', 'good', 'magic'][i]); c.float(c.el(), notes[i], 'good'); c.api().speak(notes[i]); c.hop(q, 1); await c.wait(0.45); }, (i) => c.G.tap([52 + i * 4, 30, 9], { item: c.emo('🎵') })); c.float(q, '♪ 신난다'); },
    async house(c, q) { c.prop({ id: 'bd_table', x: c.X.table, b: 3, h: 38, z: 1 }); await Promise.all([c.petTo(c.X.table + 13), c.heroTo(c.X.table - 13)]); c.setFace(1); c.face(-1); await c.tapN('🍲 그릇을 끌어다 상에 놓아요', 3, async (i) => { c.prop({ emo: ['🍚', '🥣', '🍵'][i], x: c.X.table - 6 + i * 6, b: 24, h: 8, z: 4 }); c.S().sfx('pop'); c.float(i % 2 ? q : c.el(), ['밥이요', '국이요', '맛있게 드세요'][i]); await c.wait(0.4); }, (i) => c.G.drag({ emo: ['🍚', '🥣', '🍵'][i], size: 76 }, [c.X.table - 6 + i * 6, 29, 15])); c.float(q, '잘 먹겠습니다!'); c.H().pose('eat', 800); },
    async dino(c, q) { await c.toPet(); await c.tapN('🦖 나를 쿵쿵 눌러 어흥!', 3, async (i) => { c.S().sfx('bump'); c.hop(c.el()); c.float(c.el(), '어흥!'); await c.wait(0.3); c.hop(q); c.float(q, ['꺅!', '나도 어흥!', '도망가자!'][i]); c.petTo(c.H().pos() + (i % 2 ? 10 : -10), true, false).catch(() => {}); await c.wait(0.5); }, c.G.tap('me')); },
    async treasure(c, q) { const SX = [30, 56, 80], hid = Math.floor(Math.random() * 3), spots = [[30, 'bd_box', '📦'], [56, 'home_toybox', '🧺'], [80, 'home_plantpot', '🪴']].map(([x, id, emo]) => c.prop({ id, emo, x, b: 3, h: 22, z: 1 })); const star = c.prop({ emo: '⭐', x: SX[hid], b: 4, h: 8, z: 0 }); c.float(q, '숨겼다! 찾아봐'); await c.tapN('🔍 수상한 곳을 톡 눌러 찾아요', 3, async (i, o) => { const k = spots.indexOf(o.pick.p); await c.heroTo(SX[k] - 8); c.setFace(1); spots[k].rot(-10); await c.wait(0.3); if (k !== hid) c.float(c.el(), '여기 없네'); else { star.el.style.zIndex = 5; star.at(SX[k], 20); c.S().sfx('good'); c.float(c.el(), '찾았다!', 'good'); } spots[k].rot(0); await c.wait(0.4); return k === hid ? 'done' : undefined; }, c.G.any(spots)); c.hop(q); c.float(q, '잘 찾았어!'); },
    async tickle(c, q) { await c.toPet(); await c.tapN('🤭 단짝을 간질간질 문질러요', 3, async (i) => { c.S().sfx('blip'); c.H().pose('tickle', 900); c.FX().burstAt(q, { n: 5, bits: ['✨', '🎵'], spread: 70 }); c.float(q, ['히히', '깔깔', '그만~ 히히'][i]); await c.wait(0.6); }, c.G.rub('belly', null, { bits: ['✨', '🎵'] })); },
    async shadow(c, q) { const lamp = c.prop({ id: 'furn_lamp', x: 30, b: 3, h: 52, z: 1 }); document.querySelector('#pet').classList.add('dim'); await c.heroTo(40); c.setFace(1); await c.petTo(64, false, true); c.face(-1); const sh = ['🐰', '🦋', '🐶']; await c.tapN('🖐️ 손을 불빛 앞에 가져가요', 3, async (i) => { const s = c.prop({ emo: sh[i], x: 56, b: 36, h: 22, z: 5, cls: 'shade' }); c.S().sfx('pop'); c.float(c.el(), '이건 뭘까?'); await c.wait(0.8); c.float(q, ['토끼!', '나비!', '강아지!'][i], 'good'); await c.wait(0.5); s.drop(); }, c.G.drag({ emo: '🖐️' }, [50, 42, 15])); document.querySelector('#pet').classList.remove('dim'); void lamp; },
    async pillow(c, q) { const s = c.hero.x <= c.H().pos() ? 1 : -1; await c.heroTo(c.H().pos() - s * 22); c.setFace(s); c.face(-s); const pw = c.prop({ emo: '🛏️', on: 'hero', dx: 84, dy: 40, h: 26 }); await c.tapN('🛏️ 베개를 잡아 휙 던져요', 4, async (i) => { c.S().sfx('jump'); pw.free(c.hero.x, 30); pw.size(10); pw.at(c.H().pos(), 24); await c.wait(0.4); c.hop(q); c.float(q, ['으악!', '내 차례!', '받아라!', '깔깔'][i]); await c.wait(0.3); pw.at(c.hero.x, 24); await c.wait(0.4); c.hop(c.el(), 1); }, c.G.flick(pw, 'pal')); pw.drop(); },
    async cards(c, q) { const em = ['🍎', '🐟', '🍎', '🐟'].sort(() => Math.random() - 0.5); const cards = em.map((e, i) => Object.assign(c.prop({ emo: '🂠', x: 36 + i * 10, b: 30, h: 12, z: 5 }), { e })); await Promise.all([c.heroTo(30), c.petTo(74, false, true)]); c.setFace(1); c.face(-1); let open = null; const show = (cd, on) => { cd.el.querySelector('.pet-emo').textContent = on ? cd.e : '🂠'; };
      await c.tapN('🃏 카드를 톡 뒤집어 짝을 찾아요', 2, async (i, o) => { const cd = o.pick.p; if (cd === open) return 'again'; show(cd, 1); c.S().sfx('pop'); if (!open) { open = cd; await c.wait(0.25); return 'again'; } const a = open; open = null; await c.wait(0.5); if (a.e === cd.e) { a.won = cd.won = 1; c.S().sfx('good'); c.float(q, '짝이다!', 'good'); c.hop(q, 1); await c.wait(0.4); return undefined; } show(a, 0); show(cd, 0); c.float(q, '다시 찾아보자'); await c.wait(0.3); return 'again'; }, () => c.G.any(cards.filter((x) => !x.won && x !== open))); c.FX().burstAt(q, { n: 6, bits: ['✨'], spread: 60 }); },
    async string(c, q) { await c.toPet(); const st = c.prop({ emo: '🪢', x: (c.hero.x + c.H().pos()) / 2, b: 36, h: 10, z: 5 }); const sh = ['다리', '강', '사다리']; await c.tapN('🪢 실을 옆으로 쭉 당겨요', 3, async (i) => { st.rot(i % 2 ? 45 : 0); c.S().sfx('letter'); c.float(i % 2 ? q : c.el(), sh[i], 'good'); await c.wait(0.6); }, c.G.swipe('h', st)); st.drop(); },
    async puzzle(c, q) { const fr = c.prop({ emo: '🟫', x: 52, b: 20, h: 16, z: 3 }); await Promise.all([c.heroTo(40), c.petTo(64, false, true)]); c.setFace(1); c.face(-1); await c.tapN('🧩 조각을 끌어다 맞춰요', 3, async (i) => { c.prop({ emo: '🧩', x: 48 + i * 4, b: 22, h: 8, z: 5 }); c.S().sfx('pop'); c.float(i % 2 ? q : c.el(), ['여기', '이건 여기', '완성!'][i]); await c.wait(0.5); }, (i) => c.G.drag({ emo: '🧩', size: 74 }, [48 + i * 4, 28, 14], { from: [i % 2 ? 74 : 30, 14] })); fr.drop(); },
    async balloon(c, q) { const s = c.hero.x <= c.H().pos() ? 1 : -1; await c.heroTo(c.H().pos() - s * 22); c.setFace(s); c.face(-s); const bl = c.prop({ emo: '🎈', x: c.hero.x + s * 6, b: 40, h: 14, z: 5 }); await c.tapN('🎈 풍선을 톡 쳐 올려요', 4, async (i) => { c.S().sfx('pop'); bl.at(i % 2 ? c.H().pos() - s * 4 : c.hero.x + s * 4, 55); c.hop(i % 2 ? c.el() : q, 1); await c.wait(0.4); bl.at(i % 2 ? c.H().pos() - s * 4 : c.hero.x + s * 4, 38); c.float(i % 2 ? q : c.el(), ['톡', '톡!', '안 떨어졌다', '잘한다!'][i]); await c.wait(0.4); }, c.G.tap(bl)); bl.drop(); },
    async doctor(c, q) { await c.toPet(); const tools = ['🩺', '💉', '🩹']; await c.tapN('🩺 도구를 단짝에게 갖다 대요', 3, async (i) => { const t = c.prop({ emo: tools[i], on: 'hero', dx: 84, dy: 44, h: 22 }); c.S().sfx('pop'); c.float(c.el(), ['숨 크게', '따끔 안 아파요', '밴드 붙이고'][i]); await c.wait(0.5); t.on('pet', 56, 50); t.size(26); c.float(q, ['후~', '하나도 안 아파', '다 나았다!'][i]); await c.wait(0.5); t.drop(); }, (i) => c.G.drag({ emo: tools[i] }, 'belly')); c.hearts(q); },
  };
  function init() {
    if (!B()) return;
    const have = new Set(B().PLAYS.map((x) => x.id));
    PLAYX.forEach((x) => { if (!have.has(x.id)) B().PLAYS.push(Object.assign({ room: 1 }, x)); });
    // petroom.js 의 놀이는 (단짝, 엔진) 차례로 부르고, 여기 놀이는 돌봄 장면처럼 (엔진, 단짝) 차례라 바꿔 잇는다
    if (window.PetRoom && window.PetRoom.addPlays && !init.done) { init.done = true; const wrapped = {}; Object.keys(PLAY).forEach((k) => { wrapped[k] = (q) => PLAY[k](E(), q); }); window.PetRoom.addPlays(wrapped); }
  }
  const lines = () => Object.values(L);
  const palLines = () => Object.values(PT);
  window.PetNeeds = { NEEDS, PLAYX, init, tick, run, cur, lines, palLines, parentHtml, icon: (p) => { const n = cur(p); return n ? n.icon : ''; }, name: (p) => { const n = cur(p); return n ? n.name : ''; } };
})();
