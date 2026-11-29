/* 성우가 읽을 대사 목록(assets/voice/lines.json) 만들기.
   실행: node tools/dump_lines.js 상우 지우   (이야기 속 {name} 에 넣을 이름들, 기본 '상우') */
const fs = require('fs');
const path = require('path');
global.window = {};
require('../content.js');
require('../story.js');
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['상우'];
const PAIRS = { 가: '이', 는: '은', 야: '아', 를: '을', 와: '과' };
const withName = (t, n) => t.replace(/\{name\}(가|는|야|를|와)?/g, (m, j) => {
  const c = n.charCodeAt(n.length - 1) - 0xac00, bat = c >= 0 && c % 28;
  return n + (j ? (bat ? PAIRS[j] : j) : '');
});
const out = new Map();
const add = (text, speaker) => { const t = text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); if (t && !out.has(t)) out.set(t, { text: t, speaker }); };
const MASC = ['byeol', 'buri', 'kkamnyang', 'pado', 'choco'];

window.STORY.forEach((ch) => (ch.steps || []).forEach((s) => names.forEach((n) => {
  (s.lines || []).forEach(([who, text]) => add(withName(text, n), who === 'npc' ? 'npc' : MASC.includes(who) ? who : who));
  if (s.intro) add(withName(s.intro, n), ch.guide);
  (s.spots || []).forEach((p) => p.line && add(withName(p.line, n), 'npc'));
  (s.tools || []).forEach((t) => { add(t.hint, ch.guide); add(t.done, 'npc'); });
})));
window.CONTENT.modes.forEach((m) => m.worlds.forEach((w) => w.quests.forEach((q) => {
  if (m.id === 'english') { add(q.ask.replace(/<b>.*<\/b>/, '').replace(/\(.*?\)/, ''), 'npc'); add(q.word, 'en'); [...q.word.toLowerCase()].forEach((c) => /[a-z]/.test(c) && add(c, 'en')); }
  else if (q.greet && q.lang && !q.lang.startsWith('ko')) add(q.greet, 'npc');
  else add(q.ask, 'npc');
  if (q.thanks) add(q.thanks, 'npc');
  if (q.question) { add(q.question, 'narr'); add(q.fact, 'narr'); }
  if (m.id === 'hangul') [...q.word].forEach((c) => add(c, 'narr'));
})));
['고마워! 넌 진짜 히어로야!', '와, 정말 고마워!', '최고야! 고마워!', '덕분에 살았어!', '또 놀러 와 줘서 고마워!'].forEach((t) => add(t, 'npc'));
const lines = [...out.values()];
fs.writeFileSync(path.join(__dirname, '..', 'assets', 'voice', 'lines.json'), JSON.stringify(lines, null, 1));
console.log(`대사 ${lines.length}줄, 글자 ${lines.reduce((s, l) => s + l.text.length, 0)}자`);
