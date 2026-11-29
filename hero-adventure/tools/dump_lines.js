/* 성우가 읽을 대사 목록(assets/voice/lines.json) 만들기.
   실행: node tools/dump_lines.js 상우 친구     (이야기 속 {name} 에 넣을 이름들, 기본 '상우' '친구')
         '친구'는 녹음에 없는 이름일 때 대신 읽는 말(game.js 의 NAME_ALT)이라 늘 넣는다.
         node tools/dump_lines.js 상우 --all   (이야기 말고 한글·영어 놀이 대사까지)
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
if (!names.length) names.push('상우');
if (!names.includes('친구')) names.push('친구');
const PAIRS = { 가: '이', 는: '은', 야: '아', 를: '을', 와: '과' };
const withName = (t, n) => t.replace(/\{name\}(가|는|야|를|와)?/g, (m, j) => {
  const c = n.charCodeAt(n.length - 1) - 0xac00, bat = c >= 0 && c % 28;
  return n + (j ? (bat ? PAIRS[j] : j) : '');
});
const josa = (word, a, b) => { const c = word.charCodeAt(word.length - 1) - 0xac00; return c >= 0 && c % 28 ? a : b; };
// game.js 의 PRAISE, PLACE 와 같아야 한다
const PRAISE = ['참 잘했어!', '멋져!', '최고야!', '와, 반듯해!', '굉장해!', '대단해!'];
const PLACE = { room: '방', village: '마을', forest: '숲속' };

const out = new Map();
const add = (text, speaker) => { const t = text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); if (t && !out.has(t)) out.set(t, { text: t, speaker }); };
const MAPS = window.MAPS.maps;
const entOf = (id) => Object.values(MAPS).flatMap((m) => m.ents).find((e) => e.id === id);
const voiceOf = (who, s, ch) => (who === 'npc' ? (s.npc && s.npc.voice) || 'npc' : who && who.npc ? who.voice || 'npc' : who || ch.guide);

window.STORY.forEach((ch) => {
  const maps = new Set();
  (ch.steps || []).forEach((s) => names.forEach((n) => {
    (s.lines || []).forEach(([who, text]) => add(withName(text, n), voiceOf(who, s, ch)));
    if (s.type === 'explore' && Array.isArray(s.intro)) {
      add(withName(s.intro[1], n), voiceOf(s.intro[0], s, ch));
      maps.add(s.map);
      Object.entries(s.talk || {}).forEach(([id, text]) => add(withName(text, n), (entOf(id) || {}).voice || 'npc'));
    } else if (typeof s.intro === 'string') add(withName(s.intro, n), ch.guide);
    (s.spots || []).forEach((p) => p.line && add(withName(p.line, n), 'npc'));
    (s.tools || []).forEach((t) => { add(t.hint, ch.guide); add(t.done, voiceOf('npc', s, ch)); });
    if (s.type === 'write') {
      const letters = [...s.word];
      if (s.line) add(letters.length > 1 ? `${withName(s.line, n)} 먼저 ${letters[0]}!` : withName(s.line, n), voiceOf(s.who, s, ch));
      letters.forEach((c, i) => {
        if (i) add(`이번엔 ${c}! 숫자 순서대로 따라가 봐.`, ch.guide);
        add(`${c}! ${PRAISE[c.charCodeAt(0) % PRAISE.length]}`, ch.guide);
      });
      add(`${s.word}${josa(s.word, '을', '를')} 얻었어요! 가방에 쏙!`, 'narr');
    }
  }));
  if (!maps.size) return;
  // 걸어 다니는 지도에서 만나는 친구·물건, 지도마다 나오는 말
  ['room', 'village', 'forest'].forEach((id) => {
    const m = MAPS[id];
    m.ents.forEach((e) => { (e.lines || []).forEach((t) => add(t, e.voice || 'npc')); if (e.line) add(e.line, 'narr'); });
    add(`우와, ${PLACE[id]}에 있는 별을 다 모았어! 대단해!`, ch.guide);
  });
  add('아직은 집에 갈 수 없어. 친구를 먼저 도와주자!', ch.guide);
  names.forEach((n) => {
    add(withName('{name}는 진짜 히어로야! 토끼 친구가 생겼어요.', n), 'narr');
    add(withName('{name}가 주인공인 동화 속으로 들어가 볼까? 1화부터 시작해 보자!', n), ch.guide);
  });
});

if (ALL) {
  window.CONTENT.modes.forEach((m) => m.worlds.forEach((w) => w.quests.forEach((q) => {
    if (m.id === 'english') { add(q.ask.replace(/<b>.*<\/b>/, '').replace(/\(.*?\)/, ''), 'npc'); add(q.word, 'en'); [...q.word.toLowerCase()].forEach((c) => /[a-z]/.test(c) && add(c, 'en')); }
    else if (q.greet && q.lang && !q.lang.startsWith('ko')) add(q.greet, 'npc');
    else add(q.ask, 'npc');
    if (q.thanks) add(q.thanks, 'npc');
    if (q.question) { add(q.question, 'narr'); add(q.fact, 'narr'); }
    if (m.id === 'hangul') [...q.word].forEach((c) => add(c, 'narr'));
  })));
  ['고마워! 넌 진짜 히어로야!', '와, 정말 고마워!', '최고야! 고마워!', '덕분에 살았어!', '또 놀러 와 줘서 고마워!'].forEach((t) => add(t, 'npc'));
}
const lines = [...out.values()];
fs.writeFileSync(path.join(__dirname, '..', 'assets', 'voice', 'lines.json'), JSON.stringify(lines, null, 1));
const by = {};
lines.forEach((l) => { by[l.speaker] = (by[l.speaker] || 0) + l.text.length; });
console.log(`대사 ${lines.length}줄, 글자 ${lines.reduce((s, l) => s + l.text.length, 0)}자`, by);
