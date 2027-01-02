/* 계정 · 내 캐릭터 그림 — 서버(/api/*, game-api/worker.js)와 이야기하는 부분.
   회원가입·로그인, 캐릭터 저장 올리기, 그리고 아이 사진으로 주인공 그림을 주문해서
   배경을 지우고(크로마키) 알맞은 크기로 줄여 계정에 보관하는 일까지 여기서 한다.
   화면(로그인 창, 만들기 화면)은 game.js 에 있다.
   서버가 없으면(파일만 띄운 개발 서버) state 가 'none' 이 되고 게임은 손님 모드로만 돈다. */
(function () {
  'use strict';
  const st = { state: 'wait', user: null, quota: null, me: null }; // wait → in(로그인) | out(로그아웃) | none(서버 없음)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fail = (code, message, status) => Object.assign(new Error(message), { code, status });

  async function api(method, path, body, opts) {
    const init = Object.assign({ method, headers: { 'x-hero': '1' }, credentials: 'same-origin' }, opts);
    if (body instanceof Blob) { init.body = body; init.headers['content-type'] = body.type; }
    else if (body != null) { init.body = typeof body === 'string' ? body : JSON.stringify(body); init.headers['content-type'] = 'application/json'; }
    let r;
    try { r = await fetch(path, init); } catch (e) { throw fail('net', '인터넷 연결을 확인해 주세요.'); }
    if (!(r.headers.get('content-type') || '').includes('json')) throw fail('none', '서버와 연결되지 않았어요.', r.status);
    const data = await r.json().catch(() => null);
    if (!r.ok || !data) {
      if (r.status === 401 && st.state === 'in') { st.state = 'out'; st.user = null; }
      throw fail((data && data.error) || 'server', (data && data.message) || '잠시 문제가 생겼어요. 다시 해 주세요.', r.status);
    }
    return data;
  }
  function set(me) {
    st.user = me.user || null; st.quota = me.quota || null; st.state = st.user ? 'in' : 'out'; st.me = me;
    if (Account.onMe) Account.onMe(me);
    return me;
  }
  // 비밀번호는 그대로 보내지 않는다. 브라우저에서 한참 늘인(PBKDF2) 값을 보낸다.
  async function stretch(login, pw) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(`hero-game:${login}`), iterations: 150000 }, key, 256);
    return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  const enter = async (path, login, pw, more) => set(await api('POST', path, Object.assign({ login, hash: await stretch(login, pw) }, more)));

  // ── 그림 다루기 ───────────────────────────────────────────
  const loadImg = (src) => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(fail('img', '그림을 읽지 못했어요.'));
    im.src = src;
  });
  const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const sizeOf = (im) => [im.naturalWidth || im.width, im.naturalHeight || im.height];
  /** 그림을 흰 바탕 JPEG 로 줄여 서버에 보낼 꼴로 만든다 (max 는 긴 변) */
  function part(im, max, q = 0.88) {
    const [w, h] = sizeOf(im), k = Math.min(1, max / Math.max(w, h));
    const c = canvasOf(w * k, h * k), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.imageSmoothingQuality = 'high';
    x.drawImage(im, 0, 0, c.width, c.height);
    return { mime: 'image/jpeg', data: c.toDataURL('image/jpeg', q).split(',')[1] };
  }
  async function photoPart(file) {
    const url = URL.createObjectURL(file);
    try { return part(await loadImg(url), 1024); }
    catch (e) { throw fail('photo', '이 사진은 읽을 수 없어요. 다른 사진을 골라 주세요.'); }
    finally { URL.revokeObjectURL(url); }
  }
  const parts = new Map(); // 참조 그림은 여러 번 쓰니 만들어 둔 것을 기억한다
  function refPart(src, max) {
    if (!parts.has(src)) {
      if (parts.size > 16) parts.delete(parts.keys().next().value);
      parts.set(src, loadImg(src).then((im) => part(im, max)));
      parts.get(src).catch(() => parts.delete(src));
    }
    return parts.get(src);
  }

  /** 크로마키(초록·분홍) 배경을 지운다 — tools/ep1_art.py 의 cut_key 와 같은 방법.
      테두리와 이어진 배경은 확실히 지우고, 캐릭터 안쪽의 비슷한 색은 남긴다. 가장자리에 번진 배경색도 걷어 낸다. */
  function keyOut(im, key) {
    const [w, h] = sizeOf(im), n = w * h, LO = 28, HI = 90;
    const c = canvasOf(w, h), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0);
    const id = x.getImageData(0, 0, w, h), d = id.data;
    const K = new Int16Array(n), A = new Uint8Array(n), mark = new Uint8Array(n), stack = new Int32Array(n);
    for (let i = 0, p = 0; i < n; i++, p += 4) K[i] = key === 'green' ? d[p + 1] - Math.max(d[p], d[p + 2]) : Math.min(d[p], d[p + 2]) - d[p + 1];
    // 테두리에서 번져 들어가며 배경을 찾는다
    let sp = 0;
    const push = (i) => { if (!mark[i] && K[i] > LO) { mark[i] = 1; stack[sp++] = i; } };
    const flood = () => {
      while (sp) {
        const i = stack[--sp], cx = i % w;
        if (cx > 0) push(i - 1);
        if (cx < w - 1) push(i + 1);
        if (i >= w) push(i - w);
        if (i < n - w) push(i + w);
      }
    };
    for (let i = 0; i < w; i++) { push(i); push(n - w + i); }
    for (let i = 0; i < h; i++) { push(i * w); push(i * w + w - 1); }
    flood();
    for (let i = 0, p = 0; i < n; i++, p += 4) {
      const k = K[i];
      A[i] = mark[i] || k > HI ? Math.round(clamp((HI - k) / (HI - LO), 0, 1) * 255) : 255;
      if (k > 0) { // 배경색 번짐 걷기
        if (key === 'green') d[p + 1] = Math.min(d[p + 1], Math.max(d[p], d[p + 2]) + 6);
        else { d[p] = Math.min(d[p], d[p + 1] + 6); d[p + 2] = Math.min(d[p + 2], d[p + 1] + 6); }
      }
    }
    // 외곽 1px 을 깎아 남은 테두리 색을 없앤다
    const solid = (i) => A[i] > 127;
    for (let i = 0, p = 3; i < n; i++, p += 4) {
      const cx = i % w;
      const inner = solid(i) && cx > 0 && solid(i - 1) && cx < w - 1 && solid(i + 1) && i >= w && solid(i - w) && i < n - w && solid(i + w);
      d[p] = inner ? A[i] : Math.round(A[i] * 0.55);
    }
    // 떨어진 작은 조각(잡티) 지우기
    const sizes = [0], lab = new Int32Array(n);
    const grow = (i, l) => { if (!lab[i] && d[i * 4 + 3] > 40) { lab[i] = l; stack[sp++] = i; sizes[l]++; } };
    for (let s = 0; s < n; s++) {
      if (lab[s] || d[s * 4 + 3] <= 40) continue;
      const l = sizes.length;
      sizes.push(0); grow(s, l);
      while (sp) {
        const i = stack[--sp], cx = i % w;
        if (cx > 0) grow(i - 1, l);
        if (cx < w - 1) grow(i + 1, l);
        if (i >= w) grow(i - w, l);
        if (i < n - w) grow(i + w, l);
      }
    }
    const min = Math.max(60, sizes.reduce((a, v) => Math.max(a, v), 0) * 0.004);
    for (let i = 0; i < n; i++) if (!lab[i] || sizes[lab[i]] < min) d[i * 4 + 3] = 0;
    x.putImageData(id, 0, 0);
    return { c, d, w, h };
  }
  /** 그림에서 x0~x1 사이에 실제로 그려진 부분의 테두리 상자 */
  function bbox(k, x0 = 0, x1 = k.w) {
    let l = x1, r = x0 - 1, t = k.h, b = -1;
    for (let y = 0; y < k.h; y++) {
      for (let x = x0; x < x1; x++) {
        if (k.d[(y * k.w + x) * 4 + 3] > 40) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
      }
    }
    return r < l ? null : { x: l, y: t, w: r - l + 1, h: b - t + 1 };
  }
  /** 나란히 선 n 명을 한 명씩 가른다 (사이의 빈 세로줄로) */
  function split(k, n) {
    const col = new Int32Array(k.w);
    for (let y = 0; y < k.h; y++) for (let x = 0; x < k.w; x++) if (k.d[(y * k.w + x) * 4 + 3] > 40) col[x]++;
    let runs = [];
    for (let x = 0, s = -1; x <= k.w; x++) {
      const on = x < k.w && col[x] > 1;
      if (on && s < 0) s = x;
      if (!on && s >= 0) { let m = 0; for (let i = s; i < x; i++) m += col[i]; runs.push({ x0: s, x1: x, m }); s = -1; }
    }
    const top = Math.max(0, ...runs.map((r) => r.m));
    runs = runs.filter((r) => r.m >= top * 0.15);
    // 서로 닿아 버렸으면 가장 넓은 덩어리의 가장 가는 곳을 가른다
    while (runs.length && runs.length < n) {
      const big = runs.reduce((a, r) => (r.x1 - r.x0 > a.x1 - a.x0 ? r : a)), span = big.x1 - big.x0;
      let cut = -1;
      for (let x = big.x0 + Math.round(span * 0.25); x < big.x1 - Math.round(span * 0.25); x++) if (cut < 0 || col[x] < col[cut]) cut = x;
      if (cut < 0 || col[cut] > k.h * 0.12) throw fail('split', '그림이 잘못 그려졌어요. 다시 그려 볼게요.');
      runs.splice(runs.indexOf(big), 1, { x0: big.x0, x1: cut, m: 1 }, { x0: cut + 1, x1: big.x1, m: 1 });
      runs.sort((a, b) => a.x0 - b.x0);
    }
    if (runs.length !== n) throw fail('split', '그림이 잘못 그려졌어요. 다시 그려 볼게요.');
    return runs.map((r) => bbox(k, r.x0, r.x1));
  }
  /** 그림의 한 부분을 높이 H 로 줄인(늘인) 새 캔버스 */
  function fit(src, box, H, maxUp = 1.6) {
    const s = Math.min(H / box.h, maxUp), c = canvasOf(box.w * s, box.h * s), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(src, box.x, box.y, box.w, box.h, 0, 0, c.width, c.height);
    return c;
  }
  const blobOf = (c, type, q) => new Promise((res) => c.toBlob(res, type, q));
  /** webp 로 (못 만드는 브라우저는 투명 그림은 png, 아니면 jpeg) */
  async function encode(c, alpha, q) {
    let b = await blobOf(c, 'image/webp', q);
    if (!b || b.type !== 'image/webp') b = await blobOf(c, alpha ? 'image/png' : 'image/jpeg', 0.88);
    if (!b) throw fail('img', '그림을 만들지 못했어요.');
    return b;
  }
  async function store(hero, id, c, alpha, q = 0.9) {
    const { v } = await api('PUT', `/api/art/${hero}/${id}`, await encode(c, alpha, q));
    return { src: `/api/art/${hero}/${id}?v=${v}`, w: c.width, h: c.height };
  }

  // 그림 종류마다 함께 보내는 참조 그림 (순서는 game-api/worker.js 의 order() 와 맞춘다)
  //   sheet: 이 캐릭터의 기준 그림 / own:<id>: 이 캐릭터의 다른 그림 / stock:<id>: 게임에 든 그림 / pal: 단짝 / suit: 이 캐릭터가 그 옷을 입은 앞모습
  const STAND = ['sheet', 'own:hero_down_0'];
  const REFS = {
    walk_down: STAND, walk_side: ['sheet', 'own:hero_side_0'], walk_up: ['sheet', 'own:hero_up_0'], cheer: STAND, suit: STAND, suit_turn: ['sheet', 'suit'],
    cut_wake1: ['sheet'], cut_wake2: ['sheet', 'own:cut_wake1'], cut_dress: ['sheet', 'own:cut_wake1'],
    cut_portal: ['sheet', 'pal', 'own:cut_wake1'], cut_jump: ['sheet', 'pal'],
    cut_rabbit_hurt: ['sheet', 'stock:npc_rabbit_hurt', 'pal'], cut_pharmacy: ['sheet', 'stock:npc_turtle', 'pal'],
    cut_rabbit_happy: ['sheet', 'stock:npc_rabbit', 'pal'], cut_night: ['sheet', 'stock:npc_rabbit', 'own:cut_wake1'],
  };
  const MAGENTA = ['dino', 'hanbok']; // 초록 옷은 분홍 배경으로 그린다
  const SPRITE_H = 600, TALL_H = 660;

  /** 그림 한 번 주문 → 다듬어 계정에 올리고 { 그림 id: { src, w, h } } 를 돌려준다.
      o = { photo(사진 파일, sheet 일 때), art(이 캐릭터의 그림들), stock(id → 게임 그림 주소), pal, suit, ids(올릴 이름), before(올리기 직전에 할 일) } */
  async function gen(hero, kind, o) {
    const images = kind === 'sheet' ? [await photoPart(o.photo)] : await Promise.all(REFS[kind].map((r) => {
      const [type, id] = r.split(':');
      const own = type === 'suit' ? `hero_suit_${o.suit}` : id;
      const src = type === 'sheet' ? o.art.sheet && o.art.sheet.src : type === 'own' || type === 'suit' ? o.art[own] && o.art[own].src : o.stock(type === 'pal' ? `npc_${o.pal}` : id);
      if (!src) throw fail('ref', '먼저 그려야 하는 그림이 없어요.');
      return refPart(src, type === 'stock' || type === 'pal' ? 768 : 1024);
    }));
    const res = await api('POST', '/api/art', { hero, kind, pal: o.pal, suit: o.suit, images });
    if (st.quota) { st.quota.day++; st.quota.total++; }
    const got = ((((res.candidates || [])[0] || {}).content || {}).parts || []).map((p) => p.inlineData || p.inline_data).find((p) => p && p.data);
    if (!got) throw fail('blank', '그림을 그리지 못했어요. 다른 사진으로 해 보세요.');
    const im = await loadImg(`data:${got.mimeType || got.mime_type || 'image/png'};base64,${got.data}`);
    const out = {};
    if (kind.startsWith('cut_')) {
      const [w, h] = sizeOf(im);
      out[o.ids[0]] = await store(hero, o.ids[0], fit(im, { x: 0, y: 0, w, h }, Math.min(h, Math.round(1600 * h / w)), 1), false, 0.84);
      return out;
    }
    const k = keyOut(im, kind.startsWith('suit') && MAGENTA.includes(o.suit) ? 'magenta' : 'green');
    if (kind === 'sheet') {
      const [front, side, back] = split(k, 3);
      if (o.before) await o.before();
      const head = bbox({ d: k.d, w: k.w, h: front.y + Math.round(front.h * 0.47) }, front.x, front.x + front.w);
      const white = canvasOf(k.w, k.h), x = white.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, k.w, k.h); x.drawImage(k.c, 0, 0);
      const all = { x: 0, y: 0, w: k.w, h: k.h };
      const done = await Promise.all([
        store(hero, 'hero_down_0', fit(k.c, front, SPRITE_H), true), store(hero, 'hero_side_0', fit(k.c, side, SPRITE_H), true),
        store(hero, 'hero_up_0', fit(k.c, back, SPRITE_H), true), store(hero, 'hero_face', fit(k.c, head, 360), true),
        store(hero, 'sheet', fit(white, all, Math.round(1280 * k.h / k.w), 1), false, 0.9),
      ]);
      ['hero_down_0', 'hero_side_0', 'hero_up_0', 'hero_face', 'sheet'].forEach((id, i) => { out[id] = done[i]; });
      if (st.user) st.user.sheets = (st.user.sheets || 0) + 1; // 무료 회원은 사진 캐릭터를 한 명까지 (서버가 센다)
      return out;
    }
    const boxes = o.ids.length > 1 ? split(k, o.ids.length) : [bbox(k)];
    if (!boxes[0]) throw fail('blank', '그림을 그리지 못했어요.');
    const H = kind.startsWith('walk_') ? SPRITE_H : TALL_H;
    const done = await Promise.all(o.ids.map((id, i) => store(hero, id, fit(k.c, boxes[i], H), true)));
    o.ids.forEach((id, i) => { out[id] = done[i]; });
    return out;
  }

  let social = null; // 켜져 있는 간편 로그인 (한 번만 묻는다)
  // ── 앱 안 간편 로그인: 브라우저에서 돌아온 kr.co.todayhero.game://login?code=…&why=… 을 받아 세션으로 바꾼다 ──
  const APP_V = 'hero-app-login';
  const appPlugins = () => (window.HERO_APP && window.Capacitor && window.Capacitor.Plugins) || null;
  (function appLogin() {
    const P = appPlugins();
    if (!P || !P.App) return;
    let busy = false;
    const take = async (url) => {
      const m = /^kr\.co\.todayhero\.game:\/\/login\?(.*)$/.exec(String(url || ''));
      if (!m || busy) return;
      busy = true;
      try { if (P.Browser) P.Browser.close().catch(() => {}); } catch (e) { /* 안드로이드는 닫을 창이 없다 */ }
      const q = new URLSearchParams(m[1]), code = q.get('code') || '';
      let why = /^[a-z]{2,8}$/.test(q.get('why') || '') ? q.get('why') : 'fail';
      if (code) {
        let v = ''; try { v = localStorage.getItem(APP_V) || ''; } catch (e) { /* 무시 */ }
        try { await api('POST', '/api/social/app-finish', { code, v }); } catch (e) { why = 'fail'; }
        try { localStorage.removeItem(APP_V); } catch (e) { /* 무시 */ }
      }
      location.href = `/?social=${encodeURIComponent(why)}`;
    };
    try { P.App.addListener('appUrlOpen', (e) => take(e && e.url)); } catch (e) { /* 옛 앱 */ }
    try { if (P.App.getLaunchUrl) P.App.getLaunchUrl().then((r) => r && take(r.url)).catch(() => {}); } catch (e) { /* 옛 앱 */ }
  })();

  const Account = {
    get state() { return st.state; },
    get user() { return st.user; },
    get quota() { return st.quota; },
    get me() { return st.me; }, // 마지막으로 받은 /api/me 대답
    onMe: null, // game.js 가 넣는다: 로그인 상태·서버의 캐릭터를 받았을 때
    signup: (login, pw, agree, gift) => enter('/api/signup', login, pw, gift ? { agree, gift } : { agree }),
    gift: (code) => api('POST', '/api/gift', { code }), // 어린이집 번호로 이야기 이용권 받기
    login: (login, pw) => enter('/api/login', login, pw),
    // 계정 삭제: 아이디 계정은 비밀번호를, 간편가입 계정은 방금 로그인했는지를 서버가 본다. confirm 은 "삭제" 그대로.
    deleteAccount: async (pw, confirm) => { await api('POST', '/api/account/delete', st.user.nopw ? { confirm } : { confirm, hash: await stretch(st.user.login, pw) }); st.state = 'out'; st.user = null; st.quota = null; st.me = null; parts.clear(); },
    async logout() { await api('POST', '/api/logout').catch(() => {}); st.state = 'out'; st.user = null; st.quota = null; st.me = null; parts.clear(); },
    refresh: () => api('GET', '/api/me').then(set),
    // 충전한 별 쓰기. 같은 key 로 다시 보내면 서버가 또 빼지 않는다. 대답에 남은 충전 별이 온다.
    spendStars: (amount, key, what) => api('POST', '/api/stars/spend', { amount, key, what }).then((r) => { if (st.user) st.user.paid = r.paid; return r; }, async (e) => {
      if (e.code === 'short') { const r = await api('GET', '/api/stars').catch(() => null); if (r && st.user) st.user.paid = r.paid; } // 다른 기기에서 이미 쓴 때
      throw e;
    }),
    // 보호자 관리번호(숫자 4자리) 만들기·바꾸기 — 이용 시간 한도를 정하고 늘릴 때 쓴다. 계정 비밀번호를 다시 적어야 한다.
    // 간편가입 계정(nopw)은 계정 비밀번호가 없어서, 방금(15분 안에) 로그인한 때에만 서버가 받아 준다.
    setPin: async (pin, pw) => { const r = await api('POST', '/api/pin', st.user.nopw ? { pin } : { pin, hash: await stretch(st.user.login, pw) }); if (st.user) st.user.pin = true; return r; },
    // 보호자 이용 시간: 오늘 상태 / 1분마다 놀았던 초 보고 / 하루 한도(분, 0 = 제한 없음) 정하기 / 오늘만 시간 더 주기. 뒤의 둘은 관리번호가 맞아야 한다.
    // 대답은 { limit(분), used(초), extra(초), left(남은 초, 제한 없으면 null), day }.
    timeGet: () => api('GET', '/api/time'),
    timeTick: (sec) => api('POST', '/api/time/tick', { sec }),
    timeLimit: (min, pin) => api('POST', '/api/time/limit', { min, pin }),
    timeExtra: (min, pin) => api('POST', '/api/time/extra', { min, pin }),
    // 간편가입(구글·카카오): 켜져 있는 것을 묻고, 시작하면 이 창이 로그인 화면으로 넘어갔다가 /?social=… 로 돌아온다.
    providers: () => (social || (social = api('GET', '/api/social/providers').catch(() => { social = null; return { google: false, kakao: false }; }))),
    // 앱(웹뷰)에서는 구글이 로그인을 막으므로 휴대폰 브라우저(Custom Tabs)로 열고, 끝나면 한 번 쓰는 번호를 들고 앱으로 돌아온다(아래 appLogin).
    async socialStart(provider, agree, gift) {
      const base = `/api/social/start?provider=${encodeURIComponent(provider)}${agree ? '&agree=1' : ''}${gift ? `&gift=${encodeURIComponent(gift)}` : ''}`;
      const P = appPlugins();
      if (P && P.Browser && P.App) {
        const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
        const v = hex(crypto.getRandomValues(new Uint8Array(32)));
        try { localStorage.setItem(APP_V, v); } catch (e) { /* 무시 */ }
        const ch = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
        await P.Browser.open({ url: `${location.origin}${base}&app=${ch}`, presentationStyle: 'popover' });
        return;
      }
      location.href = base;
    },
    appLogin: () => !!(appPlugins() && appPlugins().Browser),
    // 아이디·비밀번호 계정에 간편 로그인을 잇는다. 계정 비밀번호를 다시 적어야 하고, 대답으로 넘어갈 주소가 온다.
    linkStart: async (provider, pw) => api('POST', '/api/social/link', { provider, hash: await stretch(st.user.login, pw) }),
    // 본인인증: 켜져 있는지·인증 창에 쓸 값 / 인증 창이 준 번호를 서버에 확인받기
    identityConfig: () => api('GET', '/api/identity/config'),
    identityVerify: async (impUid) => { const r = await api('POST', '/api/identity/verify', { impUid }); await Account.refresh().catch(() => null); return r; },
    // 결제 시작: 서버가 보호자 비밀번호를 확인하고 결제창에 보낼 값을 돌려준다 ({ action, fields })
    // method: 보호자가 고른 결제수단 (CARD·KAKAOPAY·BANK·MOBILE·VACCOUNT)
    // 결제 전 보호자 확인(덧셈 문제): gate 로 문제를 받고, 답과 토큰을 start 에 함께 보낸다
    payGate: () => api('GET', '/api/pay/gate'),
    payStart: (item, gate, type, method) => api('POST', '/api/pay/start', { item, gate, type, method }),
    payHistory: () => api('GET', '/api/pay/history'),
    // 앱 결제(구글 플레이 · 애플): 켜져 있는지 · 주문 시작(보호자 확인) · 스토어 결제 확인 → 지급
    storeConfig: () => api('GET', '/api/pay/store/config'),
    storeStart: (item, gate, store) => api('POST', '/api/pay/store/start', { item, gate, store }),
    storeVerify: (store, product, token, order) => api('POST', '/api/pay/store/verify', { store, product, token, order }),
    // 이용권으로만 열리는 이야기에 들어갔다고 알린다 (환불 기준에 쓰인다). 실패해도 놀이는 그대로 한다.
    /** 측정 표시 (방문 · 잠긴 이야기 · 가게 · 가입). 실패해도 놀이는 그대로 한다. */
    track: (ev, src) => api('POST', '/api/track', { ev, src }).catch(() => null),
    passUse: () => api('POST', '/api/pass/use').catch(() => null),
    // 우편함 (mail.js): 결제한 별 우편 받기·청약철회, 친구 우편. unread 를 user.mail 에 맞춰 둔다(상단 우편 단추의 숫자).
    mail: () => api('GET', '/api/mail'),
    mailCount: () => api('GET', '/api/mail/count'),
    mailRead: (id) => api('POST', '/api/mail/read', { id }).then((r) => { if (st.user) st.user.mail = r.unread; return r; }),
    mailClaim: (id) => api('POST', '/api/mail/claim', { id }).then((r) => { if (st.user) { st.user.paid = r.paid; st.user.mail = r.unread; } return r; }),
    mailWithdraw: (id, gate) => api('POST', '/api/mail/withdraw', { id, gate }).then((r) => { if (st.user) st.user.mail = r.unread; return r; }),
    mailNick: (nick) => api('POST', '/api/mail/nick', { nick }),
    mailFriend: (nick, op) => api('POST', '/api/mail/friend', { nick, op }),
    mailSend: (to, sticker, body) => api('POST', '/api/mail/send', { to, sticker, body }),
    mailDelete: (id) => api('POST', '/api/mail/delete', { id }).then((r) => { if (st.user) st.user.mail = r.unread; return r; }),
    mailOff: (off) => api('POST', '/api/mail/off', { off }),
    mailReport: (id, reason) => api('POST', '/api/mail/report', { id, reason }).then((r) => { if (st.user) st.user.mail = r.unread; return r; }),
    artReport: (hero, reason) => api('POST', '/api/art/report', { hero, reason }), // AI 가 그린 내 캐릭터 그림 신고
    // 사진은 올리지 않는다 (서버도 받지 않는다)
    // 보호자 내역: 올리기(링크를 받는다) · 설정 읽기 · 이메일로 보내기(보호자 이메일·매주 받기 저장)
    putReport: (id, name, html) => api('PUT', `/api/report/${id}`, { name, html }),
    reportInfo: (id) => api('GET', `/api/report/${id}`),
    reportMail: (id, email, weekly) => api('POST', '/api/report/mail', { hero: id, email, weekly: !!weekly }),
    putHero: (id, s, keepalive) => api('PUT', `/api/hero/${id}`, JSON.stringify(s, (k, v) => (k === 'photo' ? undefined : v)), keepalive ? { keepalive: true } : null),
    delHero: (id) => api('DELETE', `/api/hero/${id}`),
    clearArt: (id) => api('DELETE', `/api/art/${id}`),
    guest: () => api('GET', '/api/guest'), // 게스트로 둘러볼 때 쓰는 캐릭터 그림(로그인 없이)
    gen,
  };
  window.Account = Account;
  // 시작할 때 누가 로그인해 있는지 묻는다. 대답이 늦으면(4초) 기다리지 않고 게임을 시작한다.
  const asked = api('GET', '/api/me').then(set, (e) => { st.state = e.code === 'net' ? 'off' : 'none'; });
  Account.ready = Promise.race([asked, new Promise((r) => setTimeout(r, 4000))]);
})();
