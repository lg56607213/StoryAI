/* 📮 우편함 — 화면 위쪽 우편 단추(.mail-btn)로 연다. 서버는 game-api/worker.js 의 /api/mail*.
   ① 결제한 별은 우편으로 온다. '받기'를 누르면 그때 충전 별이 되고, 받은 뒤에는 청약철회를 할 수 없다.
      받기 전(결제한 날부터 7일 안)에는 보호자가 덧셈 문제를 풀고 청약철회(결제 취소)를 할 수 있다.
   ② 친구 우편: 우편 이름(nick)으로 친구를 추가하고, 서로 추가한 친구끼리만 스티커·짧은 글을 보낸다.
      실시간 대화가 아니라 우편이다. 전화번호·주소·링크·욕은 서버가 막는다. 보호자가 보호자 화면에서 끌 수 있다.
   game.js 가 Mail.init({...}) 으로 도우미를 넘겨준다. */
(function () {
  'use strict';
  let A = null; // game.js 도우미
  let data = null, tab = 'in', draft = { to: '', sticker: '', phrase: '', text: '' };
  const PHRASES = ['안녕! 반가워', '같이 놀자!', '오늘 정말 재미있었어', '내일 어린이집에서 만나', '보고 싶어', '고마워!', '미안해', '사랑해', '생일 축하해!', '최고야!', '잘 자', '힘내!'];
  const SAY = {
    open: '우편함이에요.',
    star: '별이 우편으로 왔어요! 받기를 눌러 봐요.',
    got: '별을 받았어요!',
    nick: '친구들이 나를 찾을 우편 이름을 지어 봐요.',
    ask: '친구 하자는 우편이 왔어요!',
    friendOk: '이제 우편을 주고받을 수 있어요!',
    friendWait: '친구도 나를 추가하면 우편을 주고받을 수 있어요.',
    pick: '누구에게 보낼까요?',
    sticker: '스티커를 골라 봐요.',
    sent: '우편을 보냈어요!',
    empty: '아직 우편이 없어요.',
    off: '보호자가 친구 우편을 꺼 두었어요.',
    report: '이 우편이 싫었어요? 왜 그런지 골라 줘요.',
    reported: '알려 줘서 고마워요. 이 친구는 이제 우편을 보낼 수 없어요. 어른에게도 꼭 말해 줘요.',
  };
  const $ = (q) => document.querySelector(q);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const day = (t) => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
  const won = (v) => `${Number(v || 0).toLocaleString('ko-KR')}원`;
  const josa = (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b; };
  const say = (t) => { try { A.speak([t]); } catch (e) { /* 소리가 없어도 된다 */ } };
  const msg = (t, bad) => { const m = $('#mlMsg'); if (m) { m.textContent = t || ''; m.classList.toggle('bad', !!bad); } };
  // 스토어 앱에서는 친구 우편을 닫아 둔다(flags.js APP_FRIEND_MAIL). 결제한 별 우편은 그대로 받는다.
  const FRIENDS = !window.HERO_APP || !!(window.HERO_FLAGS && window.HERO_FLAGS.APP_FRIEND_MAIL);
  const inAcc = () => A && A.AC.state === 'in' && !!A.AC.user;

  /** 위쪽 우편 단추의 숫자 (안 읽은 우편 + 받지 않은 별 + 친구 신청) */
  function badge(n) {
    const v = n == null ? (inAcc() ? A.AC.user.mail || 0 : 0) : n;
    if (inAcc() && n != null) A.AC.user.mail = v;
    document.querySelectorAll('.mail-btn').forEach((b) => {
      b.hidden = !inAcc();
      const i = b.querySelector('.mail-n');
      if (i) { i.hidden = !v; i.textContent = v > 9 ? '9+' : String(v); }
      b.classList.toggle('has', !!v);
    });
  }
  async function poll() {
    if (!inAcc() || document.hidden) return;
    try { const r = await A.AC.mailCount(); if (FRIENDS || !r.unread) badge(r.unread); else await load(); if (typeof r.paid === 'number') { A.AC.user.paid = r.paid; A.refresh(); } } catch (e) { /* 다음에 다시 */ }
  }

  async function load() {
    data = await A.AC.mail();
    if (!FRIENDS) { data.items = data.items.filter((m) => m.kind === 'pay'); data.asks = []; }
    badge(data.items.filter((m) => !m.read || (m.kind === 'pay' && !m.claimed)).length + data.asks.length);
    return data;
  }

  // ── 그리기 ──
  function tabs() {
    if (!FRIENDS) return '';
    const n = (k) => (k === 'in' ? data.items.filter((m) => !m.read || (m.kind === 'pay' && !m.claimed)).length + data.asks.length : k === 'friends' ? data.asks.length : 0);
    return `<div class="ml-tabs">${[['in', '📬 받은 우편'], ['friends', '🧒 친구'], ['write', '✏️ 우편 쓰기']].map(([k, t]) => `<button class="ml-tab${tab === k ? ' on' : ''}" data-act="tab" data-t="${k}">${t}${n(k) ? `<i>${n(k)}</i>` : ''}</button>`).join('')}</div>`;
  }
  function payCard(m) {
    if (m.claimed) return `<div class="ml-card pay done"><span class="ml-ic">⭐</span><div class="ml-txt"><b>별 ${m.stars}개를 받았어요</b><small>${day(m.created)} · 결제한 별</small></div><button class="ml-mini" data-act="del" data-id="${m.id}" aria-label="지우기">🗑️</button></div>`;
    return `<div class="ml-card pay"><span class="ml-ic big">⭐</span><div class="ml-txt"><b>별 ${m.stars}개가 도착했어요!</b><small>${day(m.created)} · 결제한 별</small>
        <p class="ml-law">우편을 <b>받으면 청약철회(결제 취소)를 할 수 없어요.</b>${m.withdraw ? ` 받기 전에는 ${day(m.until)}까지 보호자가 청약철회할 수 있어요.` : m.busy ? ' 지금 청약철회를 처리하고 있어요.' : m.store ? ` 앱에서 결제한 것은 ${m.store === 'apple' ? '앱스토어' : '구글 플레이'}에서 환불을 신청해요.` : ''}</p></div>
      <div class="ml-acts">${m.busy ? '' : `<button class="big-btn go small" data-act="claim" data-id="${m.id}">받기</button>`}${m.withdraw ? `<button class="big-btn ghost small ml-wd" data-act="withdraw" data-id="${m.id}">청약철회</button>` : ''}</div></div>`;
  }
  function msgCard(m) {
    return `<div class="ml-card msg${m.read ? '' : ' new'}"><span class="ml-ic big">${esc(m.sticker || '💌')}</span><div class="ml-txt"><b>${esc(m.from || '친구')}${josa(m.from || '친구', '이', '')}가 보낸 우편</b><small>${day(m.created)}</small>${m.body ? `<p class="ml-body">${esc(m.body)}</p>` : ''}</div>
      <div class="ml-acts"><button class="ml-mini ml-rep" data-act="report" data-id="${m.id}" aria-label="신고">🚩</button><button class="ml-mini" data-act="hear" data-id="${m.id}" aria-label="듣기">🔊</button>${m.from ? `<button class="big-btn go small" data-act="reply" data-to="${esc(m.from)}">답장</button>` : ''}<button class="ml-mini" data-act="del" data-id="${m.id}" aria-label="지우기">🗑️</button></div></div>`;
  }
  function inHtml() {
    const asks = data.asks.map((n) => `<div class="ml-card ask"><span class="ml-ic big">💌</span><div class="ml-txt"><b>${esc(n)}${josa(n, '이', '')}가 친구 하자고 해요</b><small>친구 하기를 누르면 우편을 주고받아요</small></div>
      <div class="ml-acts"><button class="big-btn go small" data-act="accept" data-nick="${esc(n)}">친구 하기</button><button class="big-btn ghost small" data-act="decline" data-nick="${esc(n)}">괜찮아요</button></div></div>`).join('');
    const items = data.items.map((m) => (m.kind === 'pay' ? payCard(m) : msgCard(m))).join('');
    return `${data.nick || !FRIENDS ? '' : `<div class="ml-card nick"><span class="ml-ic big">🏷️</span><div class="ml-txt"><b>우편 이름을 지어요</b><small>친구들이 이 이름으로 나를 찾아요</small></div><div class="ml-acts"><button class="big-btn go small" data-act="nick">이름 짓기</button></div></div>`}
      ${asks}${items || (asks ? '' : `<p class="ml-empty">📭 ${SAY.empty}</p>`)}`;
  }
  function friendsHtml() {
    const list = data.friends.map((f) => `<div class="ml-card fr"><span class="ml-ic">${f.mutual ? '🧒' : '⏳'}</span><div class="ml-txt"><b>${esc(f.nick)}</b><small>${f.off ? '지금은 우편을 받지 않아요' : f.mutual ? '우편을 주고받을 수 있어요' : `${esc(f.nick)}도 나를 추가하면 돼요`}</small></div>
      <div class="ml-acts">${f.mutual && !f.off && !data.off ? `<button class="big-btn go small" data-act="reply" data-to="${esc(f.nick)}">우편 쓰기</button>` : ''}<button class="ml-mini" data-act="unfriend" data-nick="${esc(f.nick)}" aria-label="친구 빼기">✖️</button></div></div>`).join('');
    const asks = data.asks.length ? `<p class="ml-hint">💌 친구 신청 ${data.asks.length}개는 받은 우편에 있어요.</p>` : '';
    return `<div class="ml-me"><span>내 우편 이름</span><b>${data.nick ? esc(data.nick) : '아직 없어요'}</b><button class="big-btn ghost small" data-act="nick">${data.nick ? '바꾸기' : '이름 짓기'}</button></div>
      <p class="ml-hint">어린이집 친구에게 내 우편 이름을 알려 주세요. <b>서로 친구로 추가해야</b> 우편을 주고받을 수 있어요.</p>
      ${data.off ? `<p class="ml-hint bad">🔒 ${SAY.off}</p>` : ''}
      <div class="ml-add"><input id="mlFriend" maxlength="8" placeholder="친구 우편 이름" autocomplete="off" aria-label="친구 우편 이름"><button class="big-btn go small" data-act="add">친구 추가</button></div>
      ${asks}${list || '<p class="ml-empty">아직 친구가 없어요.</p>'}`;
  }
  function writeHtml() {
    const ok = data.friends.filter((f) => f.mutual && !f.off);
    if (data.off) return `<p class="ml-empty">🔒 ${SAY.off}</p>`;
    if (!data.nick) return `<p class="ml-empty">먼저 우편 이름을 지어요.</p><div class="btns"><button class="big-btn go" data-act="nick">이름 짓기</button></div>`;
    if (!ok.length) return `<p class="ml-empty">우편을 주고받을 친구가 아직 없어요.<br>친구 쪽에서 친구를 추가해 봐요.</p><div class="btns"><button class="big-btn go" data-act="tab" data-t="friends">친구 추가하러 가기</button></div>`;
    if (!ok.some((f) => f.nick === draft.to)) draft.to = ok.length === 1 ? ok[0].nick : '';
    const body = [draft.phrase, draft.text].filter(Boolean).join(' ');
    return `<h3 class="ml-step">1. 받는 친구</h3><div class="ml-chips">${ok.map((f) => `<button class="ml-chip${draft.to === f.nick ? ' on' : ''}" data-act="to" data-to="${esc(f.nick)}">🧒 ${esc(f.nick)}</button>`).join('')}</div>
      <h3 class="ml-step">2. 스티커</h3><div class="ml-stk">${data.stickers.map((s) => `<button class="${draft.sticker === s ? 'on' : ''}" data-act="stk" data-s="${s}">${s}</button>`).join('')}</div>
      <h3 class="ml-step">3. 하고 싶은 말</h3><div class="ml-chips">${PHRASES.map((p) => `<button class="ml-chip${draft.phrase === p ? ' on' : ''}" data-act="phrase" data-p="${esc(p)}">${esc(p)}</button>`).join('')}</div>
      <input id="mlText" class="ml-text" maxlength="40" placeholder="더 쓰고 싶은 말 (안 써도 돼요)" value="${esc(draft.text)}" autocomplete="off" aria-label="더 쓰고 싶은 말">
      <div class="ml-preview"><span>${esc(draft.sticker || '💌')}</span><p>${draft.to ? `<b>${esc(draft.to)}에게</b>` : '<b>받는 친구를 골라요</b>'}${body ? esc(body) : '…'}</p></div>
      <div class="btns"><button class="big-btn go" data-act="send"${draft.to && (draft.sticker || body) ? '' : ' disabled'}>📮 보내기</button></div>`;
  }
  function render() {
    if (tab === 'in') markRead();
    const body = tab === 'friends' ? friendsHtml() : tab === 'write' ? writeHtml() : inHtml();
    A.openModal(`<h2>📮 우편함</h2>${tabs()}<div class="ml-body-wrap">${body}</div><p class="store-note ml-msg" id="mlMsg"></p>`, H, 'has-back mail-sheet');
    const t = $('#mlText');
    if (t) t.addEventListener('input', () => { draft.text = t.value; const p = $('.ml-preview p'); const b = [draft.phrase, draft.text].filter(Boolean).join(' '); if (p) p.innerHTML = `${draft.to ? `<b>${esc(draft.to)}에게</b>` : '<b>받는 친구를 골라요</b>'}${b ? esc(b) : '…'}`; const s = $('[data-act="send"]'); if (s) s.disabled = !(draft.to && (draft.sticker || b)); });
    const f = $('#mlFriend');
    if (f) f.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); H.add(); } });
  }
  // 받은 우편 쪽을 열면 친구 우편은 읽은 것으로 한다(별 우편은 받기 전까지 숫자에 남는다)
  function markRead() {
    data.items.filter((m) => m.kind === 'msg' && !m.read).forEach((m) => { m.read = true; A.AC.mailRead(m.id).then((r) => badge(r.unread)).catch(() => {}); });
  }
  const find = (e) => data.items.find((m) => m.id === Number(e.currentTarget.dataset.id));
  const fail = (err) => { A.S.sfx('nope'); msg(err && err.message ? err.message : '잠시 문제가 생겼어요. 다시 해 주세요.', true); };
  async function again(t) { try { await load(); render(); if (t) msg(t); } catch (e) { fail(e); } }

  const H = {
    close: () => { A.closeModal(); A.refresh(); },
    tab: async (e) => { tab = e.currentTarget.dataset.t; await again(); if (tab === 'write') say(SAY.pick); }, // 친구가 그사이 나를 추가했을 수 있어 다시 읽는다
    async claim(e) {
      const m = find(e); if (!m) return;
      const btn = e.currentTarget; // 기다린 뒤에는 e.currentTarget 이 비어 있다 — 단추를 먼저 잡아 둔다
      btn.disabled = true;
      try {
        const r = await A.AC.mailClaim(m.id);
        A.S.sfx('coin'); A.confetti(36); say(SAY.got); A.refresh();
        await again(`⭐ 별 ${r.stars}개를 받았어요! 이제 충전한 별은 ${r.paid}개예요.`);
      } catch (err) { btn.disabled = false; fail(err); }
    },
    report(e) { const m = find(e); if (m) openReport(m); },
    withdraw(e) {
      const m = find(e); if (!m) return;
      A.gate(() => openWithdraw(m)); // 보호자만
    },
    async del(e) {
      const m = find(e); if (!m) return;
      try { await A.AC.mailDelete(m.id); await again(); } catch (err) { fail(err); }
    },
    hear(e) { const m = find(e); if (m) say([`${m.from || '친구'}${josa(m.from || '친구', '이', '')}가 보낸 우편이에요.`, m.body].filter(Boolean).join(' ')); },
    reply(e) { draft = { to: e.currentTarget.dataset.to, sticker: '', phrase: '', text: '' }; tab = 'write'; render(); say(SAY.sticker); },
    to(e) { draft.to = e.currentTarget.dataset.to; render(); },
    stk(e) { draft.sticker = draft.sticker === e.currentTarget.dataset.s ? '' : e.currentTarget.dataset.s; render(); },
    phrase(e) { const p = e.currentTarget.dataset.p; draft.phrase = draft.phrase === p ? '' : p; render(); if (draft.phrase) say(p); },
    async send(e) {
      const body = [draft.phrase, draft.text].filter(Boolean).join(' ').trim();
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        const r = await A.AC.mailSend(draft.to, draft.sticker, body);
        A.S.sfx('good'); A.confetti(20); say(SAY.sent);
        draft = { to: draft.to, sticker: '', phrase: '', text: '' }; tab = 'in';
        await again(`📮 ${r.to}에게 우편을 보냈어요!`);
      } catch (err) { btn.disabled = false; fail(err); }
    },
    nick: () => openNick(),
    async add() {
      const i = $('#mlFriend'), n = i ? i.value.trim() : '';
      if (!n) { msg('친구 우편 이름을 적어 주세요.', true); return; }
      if (!data.nick) { openNick(() => H.add()); return; }
      try { const r = await A.AC.mailFriend(n, 'add'); say(r.mutual ? SAY.friendOk : SAY.friendWait); await again(r.mutual ? `🧒 ${r.nick}${josa(r.nick, '과', '와')} 친구가 되었어요! 이제 우편을 주고받아요.` : `${r.nick}${josa(r.nick, '을', '를')} 추가했어요. ${r.nick}도 나를 추가하면 우편을 주고받아요.`); } catch (err) { fail(err); }
    },
    async accept(e) {
      const n = e.currentTarget.dataset.nick;
      if (!data.nick) { openNick(() => A.AC.mailFriend(n, 'add').then(() => again(`🧒 ${n}${josa(n, '과', '와')} 친구가 되었어요!`), fail)); return; }
      try { await A.AC.mailFriend(n, 'add'); A.S.sfx('good'); say(SAY.friendOk); await again(`🧒 ${n}${josa(n, '과', '와')} 친구가 되었어요!`); } catch (err) { fail(err); }
    },
    async decline(e) { try { await A.AC.mailFriend(e.currentTarget.dataset.nick, 'remove'); await again(); } catch (err) { fail(err); } },
    async unfriend(e) {
      const n = e.currentTarget.dataset.nick;
      if (!window.confirm(`${n}${josa(n, '을', '를')} 친구에서 뺄까요? 서로 우편을 주고받지 못하게 돼요.`)) return;
      try { await A.AC.mailFriend(n, 'remove'); await again(); } catch (err) { fail(err); }
    },
  };

  function openNick(after) {
    const def = data.nick || String(A.name() || '').replace(/[^가-힣a-zA-Z0-9]/g, '').slice(0, 8);
    A.openModal(`<h2>🏷️ 우편 이름</h2><p class="sub">친구들이 이 이름으로 나를 찾아요. 한글·영어·숫자 2~8자.<br>같은 이름이 있으면 뒤에 숫자를 붙여요 (예: ${esc(def || '쏘영')}2).</p>
      <input id="mlNick" class="gate-in ml-nick" maxlength="8" value="${esc(def)}" autocomplete="off" aria-label="우편 이름">
      <p class="store-note" id="mlMsg"></p>
      <div class="btns"><button class="big-btn go" data-act="ok">정하기</button><button class="big-btn ghost" data-act="close">돌아가기</button></div>`, {
      async ok() {
        const v = $('#mlNick').value.trim();
        try { const r = await A.AC.mailNick(v); data.nick = r.nick; A.S.sfx('good'); if (after) { render(); after(); } else again(`🏷️ 내 우편 이름은 ${r.nick}이에요.`); } catch (err) { fail(err); }
      },
      close: render,
    }, 'has-back');
    say(SAY.nick);
    const i = $('#mlNick'); if (i) { i.focus(); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('[data-act="ok"]').click(); } }); }
  }
  /** 청약철회 확인 (보호자 확인을 통과한 뒤) */
  // 🚩 신고: 아이가 고르기 쉬운 네 가지 이유. 신고하면 그 친구는 바로 '받지 않기'가 되고, 운영자가 관리자 화면에서 본다
  const WHY = [['bad', '😠', '나쁜 말을 했어요'], ['scary', '😨', '무섭거나 싫었어요'], ['stranger', '❓', '모르는 사람이에요'], ['other', '💬', '다른 이유가 있어요']];
  function openReport(m) {
    say(SAY.report);
    A.openModal(`<h2>🚩 신고하기</h2><p class="sub">${esc(m.from || '친구')}${josa(m.from || '친구', '이', '')}가 보낸 우편이 싫었나요? 왜 그런지 골라 줘요.</p>
      <div class="ml-why">${WHY.map(([k, ic, t]) => `<button class="big-btn ghost" data-act="pick" data-k="${k}">${ic} ${t}</button>`).join('')}</div>
      <p class="store-note">신고하면 이 친구는 더 우편을 보낼 수 없어요. 무서운 일이 있으면 어른에게 꼭 말해 줘요.</p>
      <p class="store-note" id="mlMsg"></p>
      <div class="btns"><button class="big-btn ghost" data-act="close">돌아가기</button></div>`, {
      async pick(e) {
        [...document.querySelectorAll('.ml-why button')].forEach((b) => { b.disabled = true; });
        try {
          await A.AC.mailReport(m.id, e.currentTarget.dataset.k);
          A.S.sfx('good'); say(SAY.reported); tab = 'in';
          await again('🚩 신고했어요. 알려 줘서 고마워요. 이 친구는 이제 우편을 보낼 수 없어요.');
        } catch (err) { [...document.querySelectorAll('.ml-why button')].forEach((b) => { b.disabled = false; }); fail(err); }
      },
      close: render,
    }, 'has-back');
  }
  function openWithdraw(m) {
    A.openModal(`<h2>청약철회</h2>
      <dl class="list"><dt>철회할 것</dt><dd>별 ${m.stars}개 (아직 받지 않은 우편)</dd><dt>돌려받는 돈</dt><dd><b>${won(m.won)}</b> · 결제한 수단으로 돌아가요</dd><dt>할 수 있는 날</dt><dd>${day(m.until)}까지</dd></dl>
      <p class="sub">청약철회를 하면 결제가 취소되고 이 별 우편은 사라져요. 카드사·간편결제에 따라 돈이 돌아오는 데 며칠 걸릴 수 있어요.</p>
      <p class="store-note" id="mlMsg"></p>
      <div class="btns"><button class="big-btn go" data-act="ok">청약철회하기</button><button class="big-btn ghost" data-act="close">돌아가기</button></div>`, {
      async ok(e) {
        const btn = e.currentTarget;
        btn.disabled = true; msg('결제를 취소하고 있어요…');
        try {
          const r = await A.AC.mailWithdraw(m.id, A.gateData());
          tab = 'in'; await again(`청약철회를 했어요. ${won(r.won)}이 결제한 수단으로 돌아가요.`);
        } catch (err) {
          btn.disabled = false;
          if (err.code === 'gate') { A.gateReset(); A.gate(() => openWithdraw(m)); return; }
          fail(err);
        }
      },
      close: render,
    }, 'has-back withdraw');
  }

  async function open(to) {
    if (!inAcc()) { A.openModal('<h2>📮 우편함</h2><p class="sub">로그인하면 우편함을 쓸 수 있어요.</p><div class="btns"><button class="big-btn" data-act="close">닫기</button></div>', { close: A.closeModal }); return; }
    A.hush();
    A.openModal('<h2>📮 우편함</h2><p class="sub">우편을 꺼내는 중이에요…</p><div class="btns"><button class="big-btn" data-act="close">닫기</button></div>', { close: A.closeModal }, 'has-back');
    try { await load(); } catch (e) { msg(''); A.openModal(`<h2>📮 우편함</h2><p class="sub">${esc(e.message || '우편함을 열지 못했어요.')}</p><div class="btns"><button class="big-btn" data-act="close">닫기</button></div>`, { close: A.closeModal }, 'has-back'); return; }
    if (to) { draft = { to, sticker: '', phrase: '', text: '' }; tab = 'write'; } else tab = data.items.some((m) => m.kind === 'pay' && !m.claimed) || data.asks.length || data.items.some((m) => !m.read) ? 'in' : (data.nick ? 'in' : 'friends');
    render();
    say(data.items.some((m) => m.kind === 'pay' && !m.claimed) ? SAY.star : data.asks.length ? SAY.ask : SAY.open);
  }

  /** 보호자 화면 한 칸: 친구 우편 켜기·끄기 */
  function parentHtml() {
    if (!inAcc()) return '';
    return `<h3>📮 친구 우편</h3><p class="store-note">서로 친구로 추가한 아이끼리 스티커와 짧은 글을 주고받아요. 전화번호·주소·링크·욕은 보낼 수 없어요. 하루 30통까지.</p>
      <div class="btns"><button class="big-btn ghost small" data-act="mailoff">친구 우편 끄기 · 켜기</button></div>`;
  }
  async function toggleOff(btn) {
    try { const d = await A.AC.mail(); const r = await A.AC.mailOff(!d.off); if (btn) btn.textContent = r.off ? '🔒 친구 우편이 꺼져 있어요 (누르면 켜기)' : '✅ 친구 우편이 켜져 있어요 (누르면 끄기)'; } catch (e) { if (btn) btn.textContent = e.message || '바꾸지 못했어요.'; }
  }

  function init(api) {
    A = api;
    document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.mail-btn'); if (b) { A.S.sfx('tap'); open(); } });
    setInterval(poll, 120000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
    badge();
  }
  const lines = () => Object.values(SAY).concat(PHRASES);
  window.Mail = { init, open, badge, poll, parentHtml, toggleOff, lines, PHRASES, SAY, _data: () => data };
})();
