/* 영어 — 처음부터 실려 있는 작은 문지기. 영어 쪽의 큰 것(english_data.js · english.js · english.css · 그림 목록)은
   아이가 영어 쪽을 누르거나(대기실의 영어 쪽), 마을에서 영어가 쓰일 때에야 받아 온다 → 첫 화면이 무거워지지 않는다.
   여기에는 저장된 기록만 보고 할 수 있는 일(대기실 카드 · 보호자 기록 · 복습할 낱말 세기)과 마을에 거는 고리만 둔다.
   save.en = { w:{낱말:{n 본 횟수, ok, miss, days[스스로 맞힌 날 둘까지], m 익힘, due 다시 볼 날, iv 1·3·7, last}},
               u:{단원:{n 끝낸 횟수, days[], m, run:{d,i,ok,all}, last}}, day, got:{오늘 별을 받은 것}, ok, all, tot:{u,w}, seen } */
(function () {
  'use strict';
  let api = null, loading = null, ready = false, failed = false;
  const FILES = ['assets/english/index.js', 'english_data.js', 'english.js'];
  const SECS = [['base', '기초', '🔤', '#3f9fdc', '알파벳 · 숫자 · 색 · 요일'], ['word', '낱말 묶음', '🧺', '#34b37a', '동물 · 음식 · 가족 …'], ['talk', '문장·대화', '💬', '#f08a3c', '인사 · 주문 · 길 묻기'], ['read', '읽기', '📖', '#8a6fe8', '짧은 글 읽기'], ['game', '복습 놀이', '🎲', '#e0607e', '짝 맞추기 · 빙고 …']];

  function state() {
    const sv = api.save();
    if (!sv.en || typeof sv.en !== 'object') sv.en = {};
    const e = sv.en;
    ['w', 'u', 'got', 'tot'].forEach((k) => { if (!e[k] || typeof e[k] !== 'object') e[k] = {}; });
    return e;
  }
  const dayNo = (d) => Math.floor(Date.parse(`${d || api.today()}T00:00:00Z`) / 86400000);
  /** 오늘 다시 볼 낱말: 다시 볼 날이 된 것 + 오래 안 본 것(익히지 못한 것은 7일, 익힌 것은 21일). 안 온 날이 있어도 쌓이기만 하고 벌은 없다 */
  function due() {
    const e = state(), t = dayNo();
    return Object.keys(e.w).filter((id) => { const w = e.w[id]; return (w.due && w.due <= t) || (!w.due && w.last && t - w.last >= (w.m ? 21 : 7)); })
      .sort((a, b) => (e.w[a].due || e.w[a].last + 99) - (e.w[b].due || e.w[b].last + 99));
  }
  const counts = () => {
    const e = state(), ws = Object.values(e.w), us = Object.values(e.u);
    return { words: ws.length, mastered: ws.filter((w) => w.m).length, units: us.filter((u) => u.n).length, umaster: us.filter((u) => u.m).length, ratio: e.all ? Math.round(((e.ok || 0) / e.all) * 100) : null };
  };

  function load() {
    if (ready) return Promise.resolve(true);
    if (loading) return loading;
    failed = false;
    if (!document.querySelector('link[data-enfile]')) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'english.css'; l.dataset.enfile = '1'; document.head.appendChild(l);
    }
    const one = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(src)); }; document.body.appendChild(s); });
    loading = FILES.reduce((p, f) => p.then(() => one(f)), Promise.resolve()).then(() => {
      window.English.init(api, { state, dayNo, due });
      ready = true; loading = null; return true;
    }).catch(() => { loading = null; failed = true; return false; });
    return loading;
  }

  // ── 대기실 ────────────────────────────────────────────────
  function cards() {
    if (!ready && !loading && !failed) load().then(() => api.lobby());
    const c = counts(), n = due().length, tot = state().tot;
    const prog = ready ? window.English.sectionProgress() : {};
    const review = n ? `<button class="mode-card en-lcard en-review" data-ensec="review" style="--mc:#ffb21f"><span class="mc-icon">🔁</span><b>오늘의 복습</b><small>다시 볼 낱말이 돌아왔어요</small><span class="mc-prog"><i style="width:100%"></i></span><em>${n > 10 ? '10개씩' : `${n}개`}</em></button>` : '';
    return review + SECS.map(([id, name, icon, color, desc]) => {
      const p = prog[id];
      return `<button class="mode-card en-lcard" data-ensec="${id}" style="--mc:${color}"><span class="mc-icon">${icon}</span><b>${name}</b><small>${desc}</small>
        <span class="mc-prog"><i style="width:${p ? (p.done / p.total) * 100 : 0}%"></i></span><em>${p ? `${p.done}/${p.total}` : failed ? '다시 눌러 주세요' : '…'}</em></button>`;
    }).join('') + (c.words ? `<p class="en-lobby-note">배운 낱말 ${c.words}${tot.w ? `/${tot.w}` : ''}개 · 익힌 낱말 ${c.mastered}개</p>` : '');
  }
  function open(sec) {
    load().then((ok) => { if (ok) window.English.open(sec); else api.lobby(); });
  }

  // ── 보호자 기록 ───────────────────────────────────────────
  function summary() {
    const c = counts(), e = state(), t = dayNo(), d = due();
    const abc = Object.keys(api.save().study.done || {}).filter((k) => k.startsWith('a:')).length;
    const name = (id) => (ready && window.ENGLISH_DATA.W[id] ? window.ENGLISH_DATA.W[id].en : id.replace(/^[a-z]_/, '').replace(/_/g, ' '));
    const soon = Object.keys(e.w).filter((id) => e.w[id].due && e.w[id].due > t).sort((a, b) => e.w[a].due - e.w[b].due);
    const next = d.slice(0, 8).map(name).concat(soon.slice(0, Math.max(0, 8 - d.length)).map((id) => `${name(id)}(${e.w[id].due - t}일 뒤)`));
    return `끝낸 단원 ${c.units}${e.tot.u ? `/${e.tot.u}` : ''} (두 날 스스로 해낸 단원 ${c.umaster}) · 알파벳 ${abc}/26 · 배운 낱말 ${c.words}개 · 익힌 낱말 ${c.mastered}개 · 스스로 맞힌 비율 ${c.ratio === null ? '기록 없음' : `${c.ratio}%`}`
      + ` · 다음에 복습할 낱말: ${next.length ? next.join(', ') : '없음'}${d.length ? ` (오늘 ${d.length}개)` : ''}`;
  }

  // ── 마을에 거는 고리 (자료를 아직 안 받았으면 아무것도 하지 않는다) ──
  const learnedWord = (id) => { const w = state().w[id]; return !!(w && w.n); };
  const VD = () => (ready ? window.ENGLISH_DATA : null);
  /** 마을에 들어갈 때: 영어를 한 적이 있거나, 보호자가 영어 목표를 골랐거나, 8세부터(외국 손님이 온다)이면 미리 받아 둔다 */
  function warm(goals, age) { if (!ready && !loading && (age >= 4 || Object.keys(state().w).length || (goals || []).includes('en'))) load().then((ok) => { if (ok && api.villageRefresh) api.villageRefresh(); }); }
  /** 시장·창고의 물건 이름 옆에 붙는 영어 이름표 — 배운 낱말만 */
  function tag(itemId) { const d = VD(), id = d && d.VILLAGE.items[itemId]; return id && learnedWord(id) ? `<i class="en-tag">${d.W[id].en}</i>` : ''; }
  /** 마을 건물 이름표에 붙는 영어 — 배운 낱말만 */
  function sign(entId) { const d = VD(), id = d && d.VILLAGE.signs[String(entId || '').replace(/^site_/, '')]; return id && learnedWord(id) ? d.W[id].en : ''; }
  const request = (slot, day, age) => (ready ? window.English.villageRequest(slot, day, age) : null);
  const visitor = () => (ready ? window.English.visitor() : null);

  window.EnBoot = { init(a) { api = a; }, load, cards, open, summary, due, counts, state, dayNo, warm, tag, sign, request, visitor,
    enter: () => ready && window.English.enter(), stop: () => ready && window.English.stop(), get ready() { return ready; } };
})();
