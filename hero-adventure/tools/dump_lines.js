/* 성우가 읽을 대사 목록(assets/voice/lines.json) 만들기.
   실행: node tools/dump_lines.js            (이야기 속 {name} 자리는 '친구'로 읽는다 — game.js 의 NAME_ALT)
         node tools/dump_lines.js --all      (이야기 말고 한글·영어 놀이 대사까지)
   화면 글에는 아이 이름이 나오지만 목소리는 '친구'로 읽은 녹음 하나만 쓴다 (이름마다 다시 녹음하지 않는다).
   단짝(story.js 의 PALS)이 하는 말은 단짝마다 따로 녹음한다. 같은 글이라도 목소리가 달라서
   파일 이름(key)을 '단짝|글'의 해시로 짓는다. 그 밖의 대사는 글의 해시가 파일 이름이다.
   게임이 말하는 글과 한 글자라도 다르면 녹음을 못 찾으니, game.js 의 대사를 고치면 여기도 같이 고친다. */
const fs = require('fs');
const path = require('path');
global.window = {};
require('../content.js');
require('../story.js');
require('../maps.js');
const args = process.argv.slice(2);
const ALL = args.includes('--all');
const names = args.filter((a) => !a.startsWith('--'));
if (!names.length) names.push('친구');
const PALS = window.PALS;
const PAIRS = { 가: '이', 는: '은', 야: '아', 를: '을', 와: '과' };
const PAL_ALT = '단짝'; // 키우는 단짝을 데려가면 지어 준 이름 자리를 이렇게 읽는다 — game.js 의 PAL_ALT
const nameIn = (t, n, tag) => t.replace(new RegExp(`\\{${tag}\\}(가|는|야|를|와)?`, 'g'), (m, j) => {
  const c = n.charCodeAt(n.length - 1) - 0xac00, bat = c >= 0 && c % 28;
  return n + (j ? (bat ? PAIRS[j] : j) : '');
});
const withName = (t, n, p, palName) => nameIn(nameIn(t, palName || PALS[p].name, 'pal'), n, 'name');
const josa = (word, a, b) => { const c = word.charCodeAt(word.length - 1) - 0xac00; return c >= 0 && c % 28 ? a : b; };
// game.js 의 vkey, PRAISE, PLACE, MATH_HINT 와 같아야 한다
const vkey = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
const PRAISE = ['참 잘했어!', '멋져!', '최고야!', '와, 반듯해!', '굉장해!', '대단해!'];
const PLACE = { room: '방', village: '마을', forest: '숲속', dino: '공룡 골짜기', sea: '바닷속', jungle: '정글', night: '별빛 언덕' };
const MATH_HINT = ['하나씩 세어 볼까요? 모두 몇 개인지 세어 봐요.', '떠난 것은 빼고, 남은 것만 세어 봐요.', '묶음을 하나씩 차례로 세어 봐요.', '한 칸에 몇 개씩 들어 있는지 세어 봐요.'];

const out = new Map();
const clean = (text) => text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
let SEC = 1; // 녹음 차례(pri): 0 기초 한글 소리 · 1 처음 듣는 말과 마을의 핵심 · 2 이야기 모험 · 3 그 밖 — tools/gen_voices.py 가 이 차례로 녹음한다
const add = (text, speaker) => { const t = clean(text); if (t && !out.has(t)) out.set(t, { text: t, speaker, pri: SEC }); };
// 단짝 p 가 하는 말
const addPal = (text, p) => { const t = clean(text), id = `${p}|${t}`; if (t && !out.has(id)) out.set(id, { text: t, speaker: p, key: vkey(id), pri: SEC }); };
// 기초 공부(study.js)와 한글 모험의 글자 소리는 여자아이 목소리(speaker 'study')로 — 같은 글이 앞에서 다른 목소리로 들어갔어도 이 목소리로 바꾼다
const addStudy = (text) => { const t = clean(text); if (!t) return; const o = out.get(t); if (o) { o.speaker = 'study'; o.pri = Math.min(o.pri, SEC); } else out.set(t, { text: t, speaker: 'study', pri: SEC }); };
const MAPS = window.MAPS.maps;
const entOf = (id) => Object.values(MAPS).flatMap((m) => m.ents).find((e) => e.id === id);
const voiceOf = (who, s) => (who === 'npc' ? (s.npc && s.npc.voice) || 'npc' : who && who.npc ? who.voice || 'npc' : who || 'pal');

// 캐릭터를 고를 때
add('누가 모험을 떠날까요? 내 얼굴을 눌러 보세요!', 'narr');
add('오늘도 와 줘서 고마워요! 출석 선물로 별 열 개를 받았어요.', 'narr'); // game.js 의 ATTEND
add('별을 더 모으면 이 옷을 입을 수 있어요!', 'narr'); // game.js 의 SUIT_WANT
// 단짝 키우기 (pet.js 의 SAY)
require('../palquiz.js'); require('../pet.js');
Object.values(window.Pet.SAY).forEach((t) => add(t, 'narr'));
// 단짝이 방에서 직접 하는 말 (pet.js 의 TALK) — 단짝마다 자기 목소리로
Object.keys(PALS).forEach((p) => Object.values(window.Pet.TALK).forEach((t) => addPal(t, p)));
// 놀이 (play.js 의 lines) · 기초 공부 (study.js 의 lines)
require('../hangul.js'); require('../play.js'); require('../places.js'); require('../study.js');
const addEn = (text) => { const t = clean(text); if (t) out.set(t, { text: t, speaker: 'en', lang: 'en', pri: SEC }); }; // 영어 원어민 성우
SEC = 0; window.Study.sounds().forEach(addStudy); // 기초 한글: 낱자 이름 · 글자 하나하나 소리 (태블릿에 한국어 목소리가 없어도 들리게)
SEC = 3;
window.Play.lines().forEach((t) => add(t, 'narr'));
window.Study.lines().forEach(addStudy); // 한글 쓰기: 반가운 인사·칭찬 — 밝은 친구 목소리
require('../mail.js'); window.Mail.lines().forEach((t) => add(t, 'narr')); // 우편함 안내·고정 문구
// 영어 (english.js 의 lines) — 영어 글은 speaker 'en' · lang 'en' 으로 적어 둔다(원어민 목소리로 따로 녹음할 것). 우리말 안내는 narr
require('../english_data.js'); require('../english.js');
window.Study.KINDS.abc.groups.forEach((g) => g.items.forEach((it) => { const c = clean(it.say); if (c && !out.has(`en|${c}`)) out.set(`en|${c}`, { text: c, speaker: 'en', lang: 'en' }); })); // 알파벳 글자 이름
window.English.lines().forEach(([t, l]) => { if (l !== 'en') return add(t, 'narr'); const c = clean(t); if (c && !out.has(`en|${c}`)) out.set(`en|${c}`, { text: c, speaker: 'en', lang: 'en' }); });
// 마을 (village.js 의 lines) — 부탁·마을 일·지혜 이야기·주민이 하는 말
require('../village_data.js'); require('../grow_req.js'); require('../village_life.js'); require('../grow.js'); require('../world_data.js'); require('../street.js'); require('../playground.js'); require('../home.js'); require('../buddy.js'); require('../forest.js'); require('../work.js'); require('../school.js'); require('../transit.js'); require('../fishing.js'); require('../sea.js'); require('../mountain.js'); require('../heritage.js'); require('../civic.js'); require('../nbtown.js'); require('../friends.js'); require('../cook.js'); require('../fish.js'); require('../mart.js'); require('../playkit.js'); require('../pg_games.js'); require('../gym.js'); require('../arcade.js'); require('../village.js');
SEC = 1; window.Village.coreLines().forEach((t) => add(t, 'narr'));
SEC = 3; window.Village.lines().forEach((t) => add(t, 'narr'));
// 마을을 걸어 다니는 단짝 친구들(friends.js)의 인사 — 단짝마다 자기 목소리로
window.Friends.palLines().forEach(([p, t]) => addPal(t, p));
(window.VillageExt || []).forEach((m) => { if (m.palLines) m.palLines().forEach(([p, t]) => addPal(t, p)); }); // 친구 놀이(playkit · pg_games · gym · arcade · places)에서 친구 목소리로 읽는 말
if (window.Places) window.Places.palLines().forEach(([p, t]) => addPal(t, p));
if (window.PalQuiz) window.PalQuiz.palLines(Object.keys(PALS)).forEach(([p, t]) => addPal(t, p)); // 단짝 퀴즈(palquiz.js)
// 단짝을 고를 때
add('함께 모험할 단짝 친구를 골라 보세요! 친구를 누르면 자기소개를 해 줘요.', 'narr');
Object.keys(PALS).forEach((p) => addPal(PALS[p].intro, p));

// 이야기 모험 · 영어 이야기 · 수학 탐험 · 역사 탐험 · 세계 여행
SEC = 2;
MATH_HINT.forEach((t) => add(t, 'narr'));
[...window.STORY, ...(window.STORY_EN || []), ...(window.STORY_MATH || []), ...(window.STORY_HIST || []), ...(window.STORY_TRIP || [])].forEach((ch) => {
  if (!(ch.steps || []).length) return;
  Object.keys(PALS).forEach((p) => {
    const line = (text, who) => (who === 'pal' ? addPal(text, p) : add(text, who));
    const maps = new Set();
    ch.steps.forEach((s) => names.forEach((n) => {
      (s.lines || []).forEach(([who, text]) => {
        line(withName(text, n, p), voiceOf(who, s));
        if (text.includes('{pal}')) line(withName(text, n, p, PAL_ALT), voiceOf(who, s)); // 이름을 지어 준 단짝과 갈 때
      });
      if (s.type === 'explore' && Array.isArray(s.intro)) {
        line(withName(s.intro[1], n, p), voiceOf(s.intro[0], s));
        maps.add(s.map);
        Object.entries(s.talk || {}).forEach(([id, text]) => add(withName(text, n, p), (entOf(id) || {}).voice || 'npc'));
      }
      (s.tools || []).forEach((t) => {
        if (s.type === 'use') { add(t.hint, 'narr'); line(withName(t.done, n, p), s.who ? voiceOf(s.who, s) : 'narr'); } // 물건 쓰기
        else { addPal(t.hint, p); add(t.done, voiceOf('npc', s)); }
      });
      if (s.type === 'math') { line(withName(s.ask, n, p), voiceOf(s.who, s)); line(withName(s.done, n, p), voiceOf(s.who, s)); }
      if (s.type === 'write') {
        const letters = [...s.word];
        if (s.line) line(letters.length > 1 && !s.en ? `${withName(s.line, n, p)} 먼저 ${letters[0]}!` : withName(s.line, n, p), voiceOf(s.who, s));
        if (s.en) return; // 영어 글자와 낱말은 기기 목소리로 읽는다 (game.js 의 speakEn)
        letters.forEach((c, i) => {
          if (i) addPal(`이번엔 ${c}! 숫자 순서대로 따라가 봐.`, p);
          addPal(`${c}! ${PRAISE[c.charCodeAt(0) % PRAISE.length]}`, p);
        });
        add(s.got || `${s.word}${josa(s.word, '을', '를')} 얻었어요! 가방에 쏙!`, 'narr'); // got: 물건을 얻는 대신 한 일을 알려 준다
      }
    }));
    // 걸어 다니는 지도에서 만나는 친구·물건, 지도마다 나오는 말
    [...maps].forEach((id) => {
      const m = MAPS[id];
      m.ents.forEach((e) => { (e.lines || []).forEach((t) => add(t, e.voice || 'npc')); if (e.line) add(e.line, 'narr'); });
      addPal(`우와, ${PLACE[id] || '마을'}에 있는 별을 다 모았어! 대단해!`, p);
    });
    addPal('아직은 집에 갈 수 없어. 친구를 먼저 도와주자!', p);
    addPal('이 이야기는 곧 찾아올 거야! 조금만 기다려 줘.', p);
    addPal('앞 이야기를 먼저 끝내면 열려! 차례대로 해 보자.', p);
    names.forEach((n) => {
      add(withName(`{name}, 정말 멋졌어요! ${ch.reward.label}${josa(ch.reward.label, '이', '가')} 생겼어요.`, n, p), 'narr');
      addPal(withName('{name}가 주인공인 동화 속으로 들어가 볼까? 1화부터 시작해 보자!', n, p), p);
      addPal(withName('{name}야, 이야기 속에서 영어 낱말을 만나 보자! 1화부터 시작해 볼까?', n, p), p);
      addPal(withName('덧셈, 뺄셈, 곱셈, 나눗셈! {name}가 하고 싶은 것부터 골라 봐!', n, p), p);
      addPal('포탈을 타고 옛날 우리나라로 떠나 볼까? 고조선부터 차례로 가 보자!', p);
      addPal('비행기를 타고 세계 여행을 떠나 볼까? 가고 싶은 나라를 골라 봐!', p);
    });
  });
});

// 한글 모험에서 글자를 다 쓰면 그 글자 하나를 읽어 준다(game.js 의 letterDone → speak(ch)) — 기초 한글과 같은 차례로
SEC = 0; window.CONTENT.modes.filter((m) => m.id === 'hangul').forEach((m) => m.worlds.forEach((w) => w.quests.forEach((q) => [...q.word].forEach(addStudy))));
SEC = 3;
if (ALL) {
  window.CONTENT.modes.forEach((m) => m.worlds.forEach((w) => w.quests.forEach((q) => {
    if (m.id === 'english') { add(q.ask.replace(/<b>.*<\/b>/, '').replace(/\(.*?\)/, ''), 'npc'); addEn(q.word); [...q.word.toLowerCase()].forEach((c) => /[a-z]/.test(c) && addEn(c)); }
    else if (q.greet && q.lang && !q.lang.startsWith('ko')) add(q.greet, 'npc');
    else add(q.ask, 'npc');
    if (q.thanks) add(q.thanks, 'npc');
    if (q.question) { add(q.question, 'narr'); add(q.fact, 'narr'); }
    if (m.id === 'hangul') [...q.word].forEach((c) => add(c, 'narr'));
  })));
  ['고마워! 넌 정말 멋진 친구야!', '와, 정말 고마워!', '최고야! 고마워!', '덕분에 살았어!', '또 놀러 와 줘서 고마워!'].forEach((t) => add(t, 'npc'));
}
// 단짝 방에서 내 캐릭터가 같이 돌볼 때의 해설(petroom.js·petneeds.js)과 단짝이 하는 말 — 기존 줄 차례를 흩지 않게 맨 뒤에
SEC = 3; require('../petroom.js'); require('../petneeds.js');
window.PetRoom.lines().forEach((t) => add(t, 'narr'));
window.PetNeeds.lines().forEach((t) => add(t, 'narr'));
Object.keys(PALS).forEach((p) => window.PetRoom.palLines().concat(window.PetNeeds.palLines()).forEach((t) => addPal(t, p)));
const lines = [...out.values()];
const np = {}; lines.forEach((l) => { np[l.pri] = (np[l.pri] || 0) + 1; }); console.log('녹음 차례별 줄 수', np);
fs.writeFileSync(path.join(__dirname, '..', 'assets', 'voice', 'lines.json'), JSON.stringify(lines, null, 1));
const by = {};
lines.forEach((l) => { by[l.speaker] = (by[l.speaker] || 0) + l.text.length; });
console.log(`대사 ${lines.length}줄, 글자 ${lines.reduce((s, l) => s + l.text.length, 0)}자`, by);
